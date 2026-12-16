"""
Map step: sessions -> verified findings.
- Batches sessions by token budget (Groq free tier is TPM-limited)
- Validates each finding with Pydantic (one bad finding doesn't kill the batch)
- Keeps a quote only if it appears verbatim in a message sent by `who` in that session
- Drops a finding if none of its quotes survive
"""
import logging
import os
import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, field_validator

from llm import LLMError, complete
from prompts import EXTRACTION_SYSTEM, HEALTHY, LLM_PATTERNS, build_extraction_prompt

log = logging.getLogger("extract")

BATCH_TOKEN_BUDGET = int(os.getenv("BATCH_TOKEN_BUDGET", "3000"))  # session text tokens per call
MAX_SESSIONS_PER_BATCH = 4
MIN_QUOTE_CHARS = 4

_LINE = re.compile(r"^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\] (You|Them): ?(.*)$")
_CHAR_MAP = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
    "\u00a0": " ", "\u202f": " ", "\ufe0f": None,  # emoji variation selector: models often drop it
})


class Finding(BaseModel):
    session: str
    pattern: str
    who: Literal["You", "Them"]
    severity: Literal["low", "medium", "high"]
    quotes: list[str] = Field(min_length=1)
    explanation: str = Field(min_length=5, max_length=400)

    @field_validator("pattern")
    @classmethod
    def known_pattern(cls, v: str) -> str:
        if v not in LLM_PATTERNS:
            raise ValueError(f"unknown pattern {v}")
        return v

    @field_validator("quotes", mode="before")
    @classmethod
    def cap_quotes(cls, v):
        return v[:3] if isinstance(v, list) else v


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s).translate(_CHAR_MAP)
    return re.sub(r"\s+", " ", s).strip()


def _messages(session_text: str) -> list[tuple[str, str]]:
    """Session.text -> [(speaker, normalized message)], joining multi-line messages."""
    msgs: list[list[str]] = []
    for line in session_text.split("\n"):
        m = _LINE.match(line)
        if m:
            msgs.append([m.group(1), m.group(2)])
        elif msgs:
            msgs[-1][1] += "\n" + line
    return [(who, _norm(text)) for who, text in msgs]


def make_batches(sessions) -> list[list[int]]:
    batches: list[list[int]] = []
    cur: list[int] = []
    cur_tok = 0
    for i, s in enumerate(sessions):
        tok = len(s.text) // 4
        if cur and (cur_tok + tok > BATCH_TOKEN_BUDGET or len(cur) >= MAX_SESSIONS_PER_BATCH):
            batches.append(cur)
            cur, cur_tok = [], 0
        cur.append(i)
        cur_tok += tok
    if cur:
        batches.append(cur)
    return batches


def extract_findings(sessions) -> tuple[list[dict], dict]:
    """Returns (findings, run_stats). Each finding has session_idx = index into `sessions`."""
    msgs_cache = [_messages(s.text) for s in sessions]
    findings: list[dict] = []
    seen_quotes: set[str] = set()
    st = {"batches": 0, "failed_batches": 0, "raw": 0, "invalid": 0,
          "quotes_dropped": 0, "findings_dropped": 0, "kept": 0}

    for batch in make_batches(sessions):
        st["batches"] += 1
        labels = {f"S{j + 1}": idx for j, idx in enumerate(batch)}
        prompt = build_extraction_prompt(
            [(f"S{j + 1}", sessions[idx].text, bool(getattr(sessions[idx], "continuation", False)))
             for j, idx in enumerate(batch)]
        )
        try:
            out = complete(prompt, system=EXTRACTION_SYSTEM)
        except LLMError as e:
            st["failed_batches"] += 1
            log.error("batch %s failed: %s", batch, e)
            continue

        raw_list = out.get("findings", [])
        if not isinstance(raw_list, list):
            raw_list = []
        for raw in raw_list:
            st["raw"] += 1
            try:
                f = Finding.model_validate(raw)
            except ValidationError:
                st["invalid"] += 1
                continue
            idx = labels.get(f.session)
            if idx is None:
                st["invalid"] += 1
                continue

            speaker_msgs = [t for who, t in msgs_cache[idx] if who == f.who]
            good: list[str] = []
            for q in f.quotes:
                nq = _norm(q).strip("\"'")
                if (len(nq) >= MIN_QUOTE_CHARS and nq not in seen_quotes
                        and any(nq in m for m in speaker_msgs)):
                    good.append(nq)
                    seen_quotes.add(nq)
                else:
                    st["quotes_dropped"] += 1
            if not good:
                st["findings_dropped"] += 1
                continue

            findings.append({
                "session_idx": idx,
                "pattern": f.pattern,
                "who": f.who,
                "severity": "low" if f.pattern in HEALTHY else f.severity,
                "quotes": good,
                "explanation": f.explanation.strip(),
            })
            st["kept"] += 1

    log.info("extraction stats: %s", st)
    return findings, st