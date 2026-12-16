"""
Stats layer. Pure counting, no AI.

Per side (You / Them):
- messages: messages sent
- initiated_pct: % of conversations they started (first message after a 4h+ gap)
- median_reply_min: median minutes to reply when the turn passes to them
- avg_msg_len: average characters per message
- questions: messages containing "?"
Plus messages_per_week: {week_start_date: {"You": n, "Them": n}}
"""
from __future__ import annotations

from collections import defaultdict
from datetime import timedelta
from statistics import median

from chunker import Session

SIDES = ("You", "Them")


def compute_stats(sessions: list[Session]) -> dict:
    msgs = [m for s in sessions for m in s.messages]
    conversations = [s for s in sessions if not s.continuation]

    sent = {k: 0 for k in SIDES}
    chars = {k: 0 for k in SIDES}
    questions = {k: 0 for k in SIDES}
    initiated = {k: 0 for k in SIDES}
    replies: dict[str, list[float]] = {k: [] for k in SIDES}
    weekly: dict[str, dict[str, int]] = defaultdict(lambda: {k: 0 for k in SIDES})

    for m in msgs:
        sent[m.sender] += 1
        chars[m.sender] += len(m.text)
        if "?" in m.text:
            questions[m.sender] += 1
        week = (m.ts - timedelta(days=m.ts.weekday())).date().isoformat()
        weekly[week][m.sender] += 1

    for s in conversations:
        initiated[s.messages[0].sender] += 1

    # Reply time = gap when the sender switches (across sessions too: a 3-day silence IS a reply time)
    for prev, cur in zip(msgs, msgs[1:]):
        if cur.sender != prev.sender:
            replies[cur.sender].append((cur.ts - prev.ts).total_seconds() / 60)

    n_conv = len(conversations) or 1
    per_side = {
        k: {
            "messages": sent[k],
            "initiated_pct": round(100 * initiated[k] / n_conv, 1),
            "median_reply_min": round(median(replies[k]), 1) if replies[k] else None,
            "avg_msg_len": round(chars[k] / sent[k], 1) if sent[k] else 0,
            "questions": questions[k],
        }
        for k in SIDES
    }
    return {
        "total_messages": len(msgs),
        "conversations": len(conversations),
        "sessions": len(sessions),
        "first_ts": msgs[0].ts.isoformat() if msgs else None,
        "last_ts": msgs[-1].ts.isoformat() if msgs else None,
        "per_side": per_side,
        "messages_per_week": dict(sorted(weekly.items())),
    }
