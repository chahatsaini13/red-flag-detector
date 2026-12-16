"""
Manual test for POST /parse. Run from /api with uvicorn already running on :8000.
  python try_parse.py ..\\samples\\demo_android.txt "Riya Sharma"
Reads INTERNAL_API_KEY from api/.env. Prints stats + first 2 sessions.
"""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path


def env_key() -> str:
    for line in Path(__file__).with_name(".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("INTERNAL_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    sys.exit("INTERNAL_API_KEY not found in api/.env")


sys.stdout.reconfigure(encoding="utf-8")
path, you = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
body = json.dumps({"text": Path(path).read_text(encoding="utf-8-sig"), "you_name": you}).encode()
req = urllib.request.Request(
    "http://127.0.0.1:8000/parse", data=body, method="POST",
    headers={"Content-Type": "application/json", "X-Internal-Key": env_key()},
)
try:
    with urllib.request.urlopen(req) as r:
        out = json.load(r)
except urllib.error.HTTPError as e:
    print(e.code, e.read().decode())
    sys.exit(1)

print(json.dumps(out["stats"], indent=2))
print("dropped:", out["dropped"], "| sessions:", len(out["sessions"]))
for s in out["sessions"][:2]:
    print("\n---", s["start_ts"], f"({s['msg_count']} msgs)")
    print(s["text"])
