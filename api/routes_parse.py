"""
POST /parse  — upload text -> scrubbed sessions + stats. No AI, no DB.

Body (JSON): {"text": "<full export>", "you_name": "<exact sender name>"}
- you_name missing or wrong -> 400 with the participant list, so the UI can ask "which one is you?"
Protected by the X-Internal-Key middleware in main.py like every other route.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from chunker import chunk
from parser import ParseError, assert_one_on_one, parse_chat
from scrub import scrub_messages
from stats import compute_stats

MAX_CHARS = 2_000_000  # ~2 MB export

router = APIRouter()


class ParseIn(BaseModel):
    text: str = Field(..., max_length=MAX_CHARS)
    you_name: str | None = None


def run_pipeline(text: str, you_name: str | None) -> dict:
    """Shared with /analyze in Phase 3."""
    try:
        res = parse_chat(text)
        people = assert_one_on_one(res.messages)
    except ParseError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if you_name not in people:
        raise HTTPException(
            status_code=400,
            detail={"error": "you_name must be one of the participants", "participants": people},
        )
    them_name = people[0] if people[1] == you_name else people[1]

    clean = scrub_messages(res.messages, you_name, them_name)
    sessions = chunk(clean)
    return {
        "format": res.fmt,
        "day_first": res.day_first,
        "dropped": dict(res.dropped),
        "sessions": [s.to_dict() for s in sessions],
        "stats": compute_stats(sessions),
        "_sessions": sessions,  # internal objects, stripped before returning
    }


@router.post("/parse")
def parse_endpoint(body: ParseIn):
    out = run_pipeline(body.text, body.you_name)
    out.pop("_sessions")
    return out
