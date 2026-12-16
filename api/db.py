import os
from contextlib import contextmanager

import psycopg
from pgvector.psycopg import register_vector


def _url() -> str:
    url = os.getenv("DATABASE_URL")  # rename here if your .env uses a different name
    if not url:
        raise RuntimeError("DATABASE_URL not set")
    return url


@contextmanager
def get_conn():
    # prepare_threshold=None: Neon's pooler (PgBouncer, transaction mode) breaks server-side prepared statements
    conn = psycopg.connect(_url(), prepare_threshold=None)
    try:
        register_vector(conn)
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()