import logging
import os

from db import get_conn

log = logging.getLogger("quota")

# Column names come ONLY from this whitelist, never from user input (they're f-stringed into SQL).
_COLS = {"analyses": "analyses_count", "questions": "questions_count"}
_LIMIT_ENV = {"analyses": ("DAILY_ANALYSES", "2"), "questions": ("DAILY_QUESTIONS", "20")}


class QuotaExceeded(Exception):
    def __init__(self, kind: str, limit: int):
        self.message = f"Daily limit reached ({limit} {kind} per day). Resets at 5:30 am IST."
        super().__init__(self.message)


def _limit(kind: str) -> int:
    name, default = _LIMIT_ENV[kind]
    return int(os.getenv(name, default))


def _admins() -> set[str]:
    return {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}


def is_admin(uid: int) -> bool:
    admins = _admins()
    if not admins:
        return False
    with get_conn() as conn:
        row = conn.execute("SELECT email FROM users WHERE id=%s", (uid,)).fetchone()
    return bool(row and row[0] and row[0].lower() in admins)


def reserve(uid: int, kind: str) -> bool:
    """Atomically check + increment today's counter. Raises QuotaExceeded if at limit.
    Returns True if a unit was reserved (so the caller can release it on failure), False for admins."""
    if is_admin(uid):
        return False
    col, limit = _COLS[kind], _limit(kind)
    # Single statement = race-safe: two parallel requests can't both pass the check.
    # CURRENT_DATE is UTC on Neon -> resets 5:30 am IST.
    with get_conn() as conn:
        row = conn.execute(
            f"""INSERT INTO usage (user_id, day, analyses_count, questions_count)
                VALUES (%s, CURRENT_DATE, %s, %s)
                ON CONFLICT (user_id, day) DO UPDATE SET {col} = usage.{col} + 1
                WHERE usage.{col} < %s
                RETURNING {col}""",
            (uid, int(kind == "analyses"), int(kind == "questions"), limit),
        ).fetchone()
    if row is None:
        raise QuotaExceeded(kind, limit)
    return True


def release(uid: int, kind: str) -> None:
    """Refund one unit when the request failed on our/provider side (not the user's fault)."""
    col = _COLS[kind]
    try:
        with get_conn() as conn:
            conn.execute(
                f"UPDATE usage SET {col} = GREATEST({col} - 1, 0) WHERE user_id=%s AND day=CURRENT_DATE",
                (uid,),
            )
    except Exception:
        log.exception("could not release %s quota for user %s", kind, uid)