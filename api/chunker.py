"""
Session chunker.

1. Keep only the most recent 6 months (measured back from the LAST message, not today).
2. New session when the gap between two messages is over 4 hours.
3. Split any session over ~1,500 tokens (rough count: chars / 4). Split parts are marked
   continuation=True so stats don't count them as new conversations.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta

from parser import Message

GAP = timedelta(hours=4)
CAP = timedelta(days=183)
MAX_TOKENS = 1500


def est_tokens(s: str) -> int:
    return len(s) // 4


def format_line(m: Message) -> str:
    return f"[{m.ts:%Y-%m-%d %H:%M}] {m.sender}: {m.text}"


@dataclass
class Session:
    messages: list[Message]
    continuation: bool = False
    text: str = field(init=False)

    def __post_init__(self):
        self.text = "\n".join(format_line(m) for m in self.messages)

    @property
    def start_ts(self):
        return self.messages[0].ts

    @property
    def end_ts(self):
        return self.messages[-1].ts

    @property
    def msg_count(self):
        return len(self.messages)

    def to_dict(self) -> dict:
        return {
            "start_ts": self.start_ts.isoformat(),
            "end_ts": self.end_ts.isoformat(),
            "msg_count": self.msg_count,
            "continuation": self.continuation,
            "text": self.text,
        }


def cap_recent(messages: list[Message]) -> list[Message]:
    if not messages:
        return []
    cutoff = messages[-1].ts - CAP
    return [m for m in messages if m.ts >= cutoff]


def _split_by_gap(messages: list[Message]) -> list[list[Message]]:
    groups: list[list[Message]] = []
    for m in messages:
        if groups and m.ts - groups[-1][-1].ts <= GAP:
            groups[-1].append(m)
        else:
            groups.append([m])
    return groups


def _split_by_size(group: list[Message]) -> list[Session]:
    sessions: list[Session] = []
    buf: list[Message] = []
    size = 0
    for m in group:
        t = est_tokens(format_line(m)) + 1
        if buf and size + t > MAX_TOKENS:
            sessions.append(Session(buf, continuation=bool(sessions)))
            buf, size = [], 0
        buf.append(m)
        size += t
    if buf:
        sessions.append(Session(buf, continuation=bool(sessions)))
    return sessions


def chunk(messages: list[Message]) -> list[Session]:
    """messages must be sorted by ts (WhatsApp exports already are)."""
    out: list[Session] = []
    for group in _split_by_gap(cap_recent(messages)):
        out.extend(_split_by_size(group))
    return out
