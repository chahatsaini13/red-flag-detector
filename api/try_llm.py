"""
Manual test for Phase 3 step 1-2.
  python try_llm.py                                  -> smoke test only
  python try_llm.py ..\\samples\\demo_android.txt "Riya Sharma" [start_idx]
"""
import json
import sys

from dotenv import load_dotenv

load_dotenv()

from llm import complete  # noqa: E402  (import after env is loaded)
from prompts import EXTRACTION_SYSTEM, build_extraction_prompt  # noqa: E402


def smoke():
    out = complete('Reply with this JSON object exactly: {"ok": true}')
    print("smoke:", out)
    assert out.get("ok") is True


def rubric(path: str, you_name: str, start: int):
    from routes_parse import run_pipeline

    with open(path, encoding="utf-8") as f:
        res = run_pipeline(f.read(), you_name)
    sessions = res["_sessions"][start : start + 3]
    batch = [(f"S{i+1}", s.text, bool(getattr(s, "continuation", False))) for i, s in enumerate(sessions)]
    prompt = build_extraction_prompt(batch)
    print(f"~{(len(EXTRACTION_SYSTEM) + len(prompt)) // 4} input tokens")

    out = complete(prompt, system=EXTRACTION_SYSTEM)
    by_label = {label: text for label, text, _ in batch}
    for f in out.get("findings", []):
        text = by_label.get(f.get("session"), "")
        ok = all(q in text for q in f.get("quotes", []))
        print(f"[{'OK ' if ok else 'BAD'}] {f.get('session')} {f.get('pattern')} who={f.get('who')} sev={f.get('severity')}")
        for q in f.get("quotes", []):
            print("      >", q)
        print("      ", f.get("explanation"))
    print(f"{len(out.get('findings', []))} findings")


if __name__ == "__main__":
    smoke()
    if len(sys.argv) >= 3:
        rubric(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0)