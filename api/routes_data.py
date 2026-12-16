"""List / get / delete-all for a user's analyses. Every query filters by user_id."""
import os
from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Path
from psycopg.rows import dict_row

router = APIRouter()


def _conn() -> psycopg.Connection:
    # prepare_threshold=None: required behind Neon's pgbouncer pooler
    return psycopg.connect(
        os.environ["DATABASE_URL"], prepare_threshold=None, row_factory=dict_row
    )


def current_user(x_user_id: Annotated[int, Header(gt=0)]) -> int:
    # Set by the Next.js proxy from the verified Auth.js session.
    # Only reachable with X-Internal-Key (global middleware).
    return x_user_id


@router.get("/analyses")
def list_analyses(user_id: int = Depends(current_user)):
    with _conn() as conn:
        rows = conn.execute(
            """
            SELECT id, contact_label, status, created_at
            FROM analyses
            WHERE user_id = %s
            ORDER BY created_at DESC
            LIMIT 50
            """,
            (user_id,),
        ).fetchall()
    return {"analyses": rows}


@router.get("/analyses/{analysis_id}")
def get_analysis(
    analysis_id: Annotated[str, Path(min_length=1, max_length=64)],
    user_id: int = Depends(current_user),
):
    with _conn() as conn:
        # id::text works whether analyses.id is SERIAL or UUID; a bad id is a 404, not a 500
        row = conn.execute(
            """
            SELECT id, contact_label, status, created_at, stats_json, report_json
            FROM analyses
            WHERE user_id = %s AND id::text = %s
            """,
            (user_id, analysis_id),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="analysis not found")
    return row


@router.post("/delete-all")
def delete_all(user_id: int = Depends(current_user)):
    # One transaction (psycopg commits when the with-block exits cleanly).
    # Children deleted explicitly so this doesn't depend on ON DELETE CASCADE.
    # usage rows are kept on purpose: deleting them would reset the daily quota.
    with _conn() as conn:
        findings = conn.execute(
            "DELETE FROM findings WHERE user_id = %s", (user_id,)
        ).rowcount
        sessions = conn.execute(
            "DELETE FROM chat_sessions WHERE user_id = %s", (user_id,)
        ).rowcount
        analyses = conn.execute(
            "DELETE FROM analyses WHERE user_id = %s", (user_id,)
        ).rowcount
    return {
        "deleted": {
            "analyses": analyses,
            "chat_sessions": sessions,
            "findings": findings,
        }
    }
