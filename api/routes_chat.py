"""Stored chat viewer and date-range questions. Every query filters by user_id."""
import re
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from db import get_conn
from extract import _messages, _norm
from llm import LLMError, complete
from quota import release, reserve
from routes_analyze import _Q_SCRUB, ASK_SYSTEM
from search import MAX_CHARS

router = APIRouter()

_LINE = re.compile(r"^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})\] (You|Them): ", re.M)


class AskRangeIn(BaseModel):
    analysis_id: UUID
    question: str = Field(min_length=3, max_length=500)
    start: datetime
    end: datetime


def _split(text: str) -> list[dict]:
    marks = list(_LINE.finditer(text))
    out = []
    for i, m in enumerate(marks):
        stop = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        out.append({"ts": m.group(1), "who": m.group(2), "text": text[m.end():stop].strip()})
    return out


def _owned_sessions(analysis_id: UUID, uid: int):
    with get_conn() as conn:
        owned = conn.execute(
            "SELECT 1 FROM analyses WHERE id=%s AND user_id=%s AND status='done'", (analysis_id, uid)
        ).fetchone()
        if not owned:
            raise HTTPException(404, "Analysis not found")
        return conn.execute(
            "SELECT id, start_ts, text FROM chat_sessions WHERE user_id=%s AND analysis_id=%s ORDER BY start_ts",
            (uid, analysis_id),
        ).fetchall()


@router.get("/analyses/{analysis_id}/chat")
def chat(analysis_id: UUID, x_user_id: int = Header(...)):
    rows = _owned_sessions(analysis_id, x_user_id)
    return {"messages": [m for r in rows for m in _split(r[2])]}


@router.post("/ask-range")
def ask_range(body: AskRangeIn, x_user_id: int = Header(...)):
    uid = x_user_id
    start = body.start.replace(tzinfo=None)
    end = body.end.replace(tzinfo=None)
    if start > end:
        raise HTTPException(400, "The start time is after the end time.")

    labeled, blocks = {}, []
    for r in _owned_sessions(body.analysis_id, uid):
        lines = [m for m in _split(r[2]) if start <= datetime.strptime(m["ts"], "%Y-%m-%d %H:%M") <= end]
        if not lines:
            continue
        label = f"S{len(labeled) + 1}"
        text = "\n".join(f"[{m['ts']}] {m['who']}: {m['text']}" for m in lines)
        labeled[label] = (r[0], r[1], text)
        blocks.append(f'<session id="{label}" date="{lines[0]["ts"][:10]}">\n{text}\n</session>')

    # Reject before reserving, so a bad range never costs quota.
    if not blocks:
        raise HTTPException(400, "No messages in that time range.")
    joined = "\n\n".join(blocks)
    if len(joined) > MAX_CHARS:
        raise HTTPException(400, "That range is too long. Pick a shorter one.")

    q = body.question.strip()
    for rx, rep in _Q_SCRUB:
        q = rx.sub(rep, q)

    reserved = reserve(uid, "questions")
    note = f"Note: you only see messages from {start} to {end}. Answer about this period only.\n\n"
    try:
        out = complete(f"{note}{joined}\n\nQuestion: {q}", system=ASK_SYSTEM)
    except LLMError:
        if reserved:
            release(uid, "questions")
        raise HTTPException(502, "AI provider busy. Try again in a minute.")

    evidence, dropped = [], 0
    for ev in out.get("evidence", []) if isinstance(out.get("evidence"), list) else []:
        r = labeled.get(ev.get("session")) if isinstance(ev, dict) else None
        quote = _norm(str(ev.get("quote", ""))).strip("\"'") if r else ""
        who = ev.get("who") if r else None
        if r and who in ("You", "Them") and len(quote) >= 4 and any(
            quote in t for w, t in _messages(r[2]) if w == who
        ):
            evidence.append({"who": who, "quote": quote, "date": f"{r[1]:%Y-%m-%d}", "session_id": str(r[0])})
        else:
            dropped += 1
    return {"answer": str(out.get("answer", "")).strip(), "evidence": evidence, "unverified_dropped": dropped}
