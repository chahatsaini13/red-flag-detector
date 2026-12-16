"""
WhatsApp .txt export parser (Android + iOS).

Output: list of Message(ts, sender, text), in export order.
- Multi-line messages: lines without a timestamp append to the previous message.
- Drops system lines (encryption notice, etc.), media placeholders, deleted messages.
- Auto-detects format (Android vs iOS) and date order (dd/mm vs mm/dd).

CLI test:  python parser.py ..\\samples\\your_chat.txt
"""
from __future__ import annotations

import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime

INVISIBLE = re.compile(r"[‎‏‪-‮⁦-⁩﻿]")
NBSP = re.compile(r"[   ]")

_DATE = r"(?P<date>\d{1,2}[./-]\d{1,2}[./-]\d{2,4})"
_TIME = r"(?P<time>\d{1,2}:\d{2}(?::\d{2})?(?:\s?[apAP]\.?\s?[mM]\.?)?)"

ANDROID = re.compile(rf"^{_DATE},\s{_TIME}\s-\s(?P<rest>.*)$")
IOS = re.compile(rf"^\[{_DATE},\s{_TIME}\]\s(?P<rest>.*)$")

SKIP_EXACT = {
    "<media omitted>", "this message was deleted", "this message was deleted.",
    "you deleted this message", "you deleted this message.", "null",
    "missed voice call", "missed video call", "voice call", "video call",
    "waiting for this message", "waiting for this message. this may take a while.",
}
SKIP_CONTAINS = ("end-to-end encrypted",)
EDITED_SUFFIX = re.compile(r"\s*<this message was edited>\s*$", re.IGNORECASE)


@dataclass
class Message:
    ts: datetime
    sender: str
    text: str


@dataclass
class ParseResult:
    messages: list[Message]
    fmt: str
    day_first: bool
    dropped: Counter = field(default_factory=Counter)


class ParseError(ValueError):
    pass


def _clean_line(raw: str) -> str:
    return NBSP.sub(" ", INVISIBLE.sub("", raw))


def _detect_format(lines: list[str]) -> re.Pattern:
    sample = lines[:500]
    a = sum(1 for l in sample if ANDROID.match(l))
    i = sum(1 for l in sample if IOS.match(l))
    if a == 0 and i == 0:
        raise ParseError("No WhatsApp timestamps found. Is this a WhatsApp .txt export?")
    return ANDROID if a >= i else IOS


def _split_date(date_str: str) -> tuple[int, int, int]:
    a, b, y = (int(p) for p in re.split(r"[./-]", date_str))
    if y < 100:
        y += 2000
    return a, b, y


def _detect_day_first(dates: list[str]) -> bool:
    for d in dates:
        a, b, _ = _split_date(d)
        if a > 12:
            return True
        if b > 12:
            return False
    return True


def _parse_time(t: str) -> tuple[int, int, int]:
    t = t.replace(".", "").replace(" ", "").upper()
    is_pm, is_am = t.endswith("PM"), t.endswith("AM")
    core = t[:-2] if (is_pm or is_am) else t
    parts = [int(x) for x in core.split(":")]
    h, m = parts[0], parts[1]
    s = parts[2] if len(parts) > 2 else 0
    if is_am or is_pm:
        if h == 12:
            h = 0
        if is_pm:
            h += 12
    return h, m, s


def _clean_body(body: str) -> str:
    body = EDITED_SUFFIX.sub("", body)
    lines = [l for l in body.split("\n") if not l.strip().lower().endswith("(file attached)")]
    return "\n".join(lines).strip()


def _skip_reason(body: str) -> str | None:
    low = body.lower().strip()
    if not low:
        return "media_or_empty"
    if low in SKIP_EXACT:
        return "placeholder"
    if any(s in low for s in SKIP_CONTAINS):
        return "system"
    if low.endswith(" omitted") or low.startswith("<attached:"):
        return "media_or_empty"
    return None


def parse_chat(text: str) -> ParseResult:
    lines = [_clean_line(l) for l in text.splitlines()]
    rx = _detect_format(lines)
    fmt = "android" if rx is ANDROID else "ios"
    dropped: Counter = Counter()

    records: list[list] = []
    current: list | None = None
    for line in lines:
        m = rx.match(line)
        if m:
            rest = m["rest"]
            if ": " in rest:
                sender, body = rest.split(": ", 1)
                current = [m["date"], m["time"], sender.strip(), [body]]
                records.append(current)
            else:
                dropped["system"] += 1
                current = None
        elif current is not None:
            current[3].append(line)
        elif line.strip():
            dropped["orphan_line"] += 1

    day_first = _detect_day_first([r[0] for r in records])
    messages: list[Message] = []
    for date_s, time_s, sender, body_lines in records:
        body = _clean_body("\n".join(body_lines))
        reason = _skip_reason(body)
        if reason:
            dropped[reason] += 1
            continue
        try:
            a, b, y = _split_date(date_s)
            d, mo = (a, b) if day_first else (b, a)
            h, mi, s = _parse_time(time_s)
            ts = datetime(y, mo, d, h, mi, s)
        except (ValueError, IndexError):
            dropped["bad_timestamp"] += 1
            continue
        messages.append(Message(ts=ts, sender=sender, text=body))

    if not messages:
        raise ParseError("Parsed 0 messages after filtering.")
    return ParseResult(messages=messages, fmt=fmt, day_first=day_first, dropped=dropped)


def participants(messages: list[Message]) -> Counter:
    return Counter(m.sender for m in messages)


def assert_one_on_one(messages: list[Message]) -> list[str]:
    people = participants(messages)
    if len(people) != 2:
        raise ParseError(f"Expected a 1-on-1 chat with 2 people, found {len(people)}.")
    return list(people)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) != 2:
        print("usage: python parser.py <path-to-export.txt>")
        sys.exit(1)
    with open(sys.argv[1], encoding="utf-8-sig") as f:
        res = parse_chat(f.read())
    msgs = res.messages
    print(f"format={res.fmt}  day_first={res.day_first}  messages={len(msgs)}")
    print(f"range: {msgs[0].ts}  ->  {msgs[-1].ts}")
    print(f"senders: {dict(participants(msgs))}")
    print(f"dropped: {dict(res.dropped)}")
    print(f"multi-line messages: {sum(1 for m in msgs if chr(10) in m.text)}")
    print("\nfirst 3:")
    for m in msgs[:3]:
        print(f"  {m.ts} | {m.sender} | {m.text[:80]!r}")
    print("last 3:")
    for m in msgs[-3:]:
        print(f"  {m.ts} | {m.sender} | {m.text[:80]!r}")