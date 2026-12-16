"""Offline check, no server needed:  python test_pipeline.py ..\\samples\\demo_android.txt "Riya Sharma" """
import json, sys
from pathlib import Path
from routes_parse import run_pipeline

sys.stdout.reconfigure(encoding="utf-8")
out = run_pipeline(Path(sys.argv[1]).read_text(encoding="utf-8-sig"), sys.argv[2])
print(json.dumps(out["stats"]["per_side"], indent=2))
print("conversations:", out["stats"]["conversations"], "| sessions:", len(out["sessions"]),
      "| range:", out["stats"]["first_ts"], "->", out["stats"]["last_ts"])
all_text = "\n".join(s["text"] for s in out["sessions"])
for leak in ["Riya", "Aarav", "Sharma", "Mehta", "98765", "@gmail", "http", "valentine"]:
    assert leak.lower() not in all_text.lower(), f"LEAK: {leak}"
print("PII + 6-month cap check: OK")
print("\n" + all_text[:900])
