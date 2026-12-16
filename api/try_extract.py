"""python try_extract.py ..\\samples\\demo_android.txt "Riya Sharma" """
import sys

from dotenv import load_dotenv

load_dotenv()

from extract import extract_findings, make_batches  # noqa: E402
from routes_parse import run_pipeline  # noqa: E402

with open(sys.argv[1], encoding="utf-8") as f:
    sessions = run_pipeline(f.read(), sys.argv[2])["_sessions"]

print(f"{len(sessions)} sessions -> {len(make_batches(sessions))} batches")
findings, st = extract_findings(sessions)
for f in sorted(findings, key=lambda x: (x["pattern"], x["session_idx"])):
    print(f"\n{f['pattern']:<26} who={f['who']:<4} sev={f['severity']:<6} session={f['session_idx']}")
    for q in f["quotes"]:
        print("   >", q.replace("\n", " / "))
    print("   ", f["explanation"])
print("\nrun stats:", st)