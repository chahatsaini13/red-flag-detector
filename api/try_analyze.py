"""python try_analyze.py ..\\samples\\demo_android.txt "Riya Sharma" """
import json
import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()
from db import get_conn  # noqa: E402

KEY = os.getenv("INTERNAL_API_KEY") or os.getenv("INTERNAL_KEY")  # match whatever try_parse.py uses
BASE = "http://127.0.0.1:8000"

with get_conn() as conn:  # FK needs a real users row; Phase 4 login will create real ones
    row = conn.execute("SELECT id FROM users WHERE email='test-a@local.test'").fetchone()
    uid = row[0] if row else conn.execute(
        "INSERT INTO users (name, email) VALUES ('Test A', 'test-a@local.test') RETURNING id").fetchone()[0]

h = {"X-Internal-Key": KEY, "X-User-Id": str(uid)}
with open(sys.argv[1], encoding="utf-8") as f:
    r = httpx.post(f"{BASE}/analyze", headers=h, timeout=600,
                   json={"text": f.read(), "you_name": sys.argv[2], "contact_label": "Demo"})
print("analyze", r.status_code)
data = r.json()
if r.status_code != 200:
    sys.exit(print(data))
rep = data["report"]
print("summary:", rep["summary"])
print("red flags:", {k: len(v) for k, v in rep["red_flags"].items()})
print("healthy:", {k: len(v) for k, v in rep["healthy"].items()})
print("stat signals:", rep["stat_signals"])
print("coverage:", rep["coverage"])

for q in ["did he ever apologize?", "did anyone cancel plans?"]:
    r = httpx.post(f"{BASE}/ask", headers=h, timeout=120, json={"analysis_id": data["analysis_id"], "question": q})
    print(f"\nQ: {q} -> {r.status_code}\n", json.dumps(r.json(), indent=2, ensure_ascii=False))

r = httpx.post(f"{BASE}/ask", headers={**h, "X-User-Id": str(uid + 999)}, timeout=60,
               json={"analysis_id": data["analysis_id"], "question": "anything?"})
print("\nother user ->", r.status_code, "(expect 404)")