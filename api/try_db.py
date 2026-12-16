from dotenv import load_dotenv

load_dotenv()
from db import get_conn  # noqa: E402
from embed import embed_query  # noqa: E402

v = embed_query("did he ever apologize?")
print("embedding shape:", v.shape)  # expect (384,)

with get_conn() as conn:
    print("pgvector version:", conn.execute("SELECT extversion FROM pg_extension WHERE extname='vector'").fetchone()[0])
    print("chat_sessions rows:", conn.execute("SELECT count(*) FROM chat_sessions").fetchone()[0])