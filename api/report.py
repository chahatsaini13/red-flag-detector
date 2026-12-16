"""Reduce step: stats + verified findings -> report JSON."""
import logging
from collections import Counter

from llm import LLMError, complete
from prompts import HEALTHY, RED_FLAGS

log = logging.getLogger("report")


def _side(stats: dict, name: str) -> dict | None:
    container = stats.get("per_side") if isinstance(stats.get("per_side"), dict) else stats
    for k in (name, name.lower()):
        if isinstance(container.get(k), dict):
            return container[k]
    return None


def _pct(v) -> float | None:
    if v is None:
        return None
    v = float(v)
    return v * 100 if v <= 1 else v


def stat_signals(stats: dict) -> list[dict]:
    """Deterministic patterns from stats.py numbers (no LLM)."""
    you, them = _side(stats, "You"), _side(stats, "Them")
    if not you or not them:
        log.warning("stats has no You/Them sides; keys=%s", list(stats.keys()))
        return []
    out: list[dict] = []

    yi, ti = _pct(you.get("initiated_pct")), _pct(them.get("initiated_pct"))
    if yi is not None and ti is not None:
        top, hi_who, lo_who = (yi, "You", "Them") if yi >= ti else (ti, "Them", "You")
        if top >= 70:
            out.append({
                "pattern": "effort_imbalance", "who": lo_who,
                "severity": "high" if top >= 80 else "medium",
                "evidence": f"{hi_who} started {top:.0f}% of conversations",
                "explanation": f"{hi_who} started most conversations; {lo_who} rarely started one.",
            })

    yq, tq = you.get("questions") or 0, them.get("questions") or 0
    if max(yq, tq) >= 5 and max(yq, tq) >= 3 * max(min(yq, tq), 1):
        hi_who, lo_who = ("You", "Them") if yq > tq else ("Them", "You")
        out.append({
            "pattern": "effort_imbalance", "who": lo_who, "severity": "low",
            "evidence": f"{hi_who} asked {max(yq, tq)} questions, {lo_who} asked {min(yq, tq)}",
            "explanation": f"{hi_who} asked far more questions than {lo_who}.",
        })
    return out


SUMMARY_SYSTEM = """You write a short, neutral summary of communication patterns found in a chat between "You" and "Them".
3-4 sentences. Describe what was observed for BOTH people, including healthy signals.
No verdicts about anyone's character, no labels (toxic, manipulative, narcissist, red flag), no advice, no predictions.
Return ONLY JSON: {"summary": "<text>"}"""


def summarize(findings: list[dict], signals: list[dict]) -> str | None:
    if not findings and not signals:
        return None
    counts = Counter((f["pattern"], f["who"]) for f in findings)
    lines = [f"- {p} by {w}: {n} instance(s)" for (p, w), n in counts.most_common()]
    lines += [f"- {s['pattern']} ({s['evidence']})" for s in signals]
    examples = [f"- {f['pattern']} ({f['who']}): {f['explanation']}" for f in findings[:12]]
    prompt = "Pattern counts:\n" + "\n".join(lines) + "\n\nExamples:\n" + "\n".join(examples)
    try:
        out = complete(prompt, system=SUMMARY_SYSTEM, temperature=0.3)
        s = out.get("summary")
        return s.strip() if isinstance(s, str) and s.strip() else None
    except LLMError as e:
        log.error("summary failed: %s", e)
        return None  # summary is optional: report still works without it


def build_report(stats: dict, findings: list[dict], run_stats: dict, n_sessions: int) -> dict:
    signals = stat_signals(stats)
    red: dict[str, list] = {p: [] for p in RED_FLAGS}
    healthy: dict[str, list] = {p: [] for p in HEALTHY}
    for f in findings:
        item = {k: f[k] for k in ("who", "severity", "quotes", "explanation", "session_id", "date")}
        (healthy if f["pattern"] in HEALTHY else red)[f["pattern"]].append(item)
    return {
        "summary": summarize(findings, signals),
        "stats": stats,
        "stat_signals": signals,
        "red_flags": {k: v for k, v in red.items() if v},
        "healthy": {k: v for k, v in healthy.items() if v},
        "coverage": {"sessions": n_sessions, **run_stats},
    }