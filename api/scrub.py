"""
PII scrub. Runs BEFORE anything leaves the server (LLM calls, embeddings stored in DB).

- Senders become "You" / "Them".
- Inside message text: URLs -> [LINK], emails -> [EMAIL], phone numbers -> [PHONE],
  both people's names (full name + each name part) -> You / Them.
"""
from __future__ import annotations

import re
from dataclasses import replace

from parser import Message

URL_RX = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
EMAIL_RX = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
# Candidate: optional +, then digits with optional spaces/dashes/brackets. Checked for >= 10 digits.
PHONE_RX = re.compile(r"(?<![\w])\+?\(?\d[\d\s\-()]{8,}\d(?![\w])")

MIN_NAME_PART = 3  # skip tiny parts like "A" or "Jo" to avoid mangling normal words


def _phone_sub(m: re.Match) -> str:
    digits = sum(c.isdigit() for c in m.group(0))
    return "[PHONE]" if 10 <= digits <= 15 else m.group(0)


def _name_patterns(full_name: str, label: str) -> list[tuple[re.Pattern, str]]:
    # Strip emoji/symbols from saved contact names, e.g. "Riya 🌸"
    clean = re.sub(r"[^\w\s.'-]", " ", full_name).strip()
    parts = [p for p in re.split(r"\s+", clean) if len(p) >= MIN_NAME_PART]
    variants = sorted({clean, *parts}, key=len, reverse=True)  # longest first
    return [
        (re.compile(rf"(?<!\w){re.escape(v)}(?!\w)", re.IGNORECASE), label)
        for v in variants if v
    ]


def scrub_text(text: str, name_patterns: list[tuple[re.Pattern, str]]) -> str:
    text = URL_RX.sub("[LINK]", text)
    text = EMAIL_RX.sub("[EMAIL]", text)
    text = PHONE_RX.sub(_phone_sub, text)
    for rx, label in name_patterns:
        text = rx.sub(label, text)
    return text


def scrub_messages(messages: list[Message], you_name: str, them_name: str) -> list[Message]:
    patterns = _name_patterns(you_name, "You") + _name_patterns(them_name, "Them")
    # Longest names first across both people, so "Riya Sharma" wins over "Riya"
    patterns.sort(key=lambda p: len(p[0].pattern), reverse=True)
    out = []
    for m in messages:
        sender = "You" if m.sender == you_name else "Them"
        out.append(replace(m, sender=sender, text=scrub_text(m.text, patterns)))
    return out
