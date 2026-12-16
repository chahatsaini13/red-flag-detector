"""
The only module that talks to LLM providers.
complete(prompt, json=True) -> dict (or str if json=False)
Order: Groq -> (retry once) -> Gemini -> (retry once) -> LLMError.
Gemini is skipped entirely if GEMINI_API_KEY is not set.
"""
import json as _json
import logging
import os
import re
import time

import httpx

log = logging.getLogger("llm")

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
TIMEOUT = 60.0
MAX_WAIT = 20.0  # if a provider asks us to wait longer than this, fall back instead


class LLMError(Exception):
    """Final failure: every provider failed."""


class _Retryable(Exception):
    def __init__(self, msg: str, wait: float = 2.0):
        super().__init__(msg)
        self.wait = wait


class _Fatal(Exception):
    """Provider-level failure that retrying won't fix (bad key, bad model, bad request)."""


def _retry_after(r: httpx.Response, default: float = 2.0) -> float:
    try:
        return float(r.headers.get("retry-after", default))
    except ValueError:
        return default


def _groq(prompt: str, system: str | None, json_mode: bool, temperature: float) -> str:
    key = os.getenv("GROQ_API_KEY")
    if not key:
        raise _Fatal("GROQ_API_KEY not set")
    model = os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL)
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    body: dict = {"model": model, "messages": messages, "temperature": temperature}
    if "gpt-oss" in model:
        body["reasoning_effort"] = "low"  # reasoning tokens eat TPM; rubric work doesn't need deep thinking
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    try:
        r = httpx.post(GROQ_URL, headers={"Authorization": f"Bearer {key}"}, json=body, timeout=TIMEOUT)
    except httpx.HTTPError as e:
        raise _Retryable(f"groq network: {e}")
    if r.status_code == 429 or r.status_code >= 500:
        raise _Retryable(f"groq {r.status_code}: {r.text[:200]}", _retry_after(r))
    if r.status_code == 400 and "json_validate_failed" in r.text:
        raise _Retryable("groq produced invalid JSON")
    if r.status_code != 200:
        raise _Fatal(f"groq {r.status_code}: {r.text[:300]}")
    content = r.json()["choices"][0]["message"].get("content") or ""
    if not content.strip():
        raise _Retryable("groq returned empty content")
    return content


def _gemini(prompt: str, system: str | None, json_mode: bool, temperature: float) -> str:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise _Fatal("GEMINI_API_KEY not set")
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    body: dict = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": temperature},
    }
    if system:
        body["systemInstruction"] = {"parts": [{"text": system}]}
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"
    try:
        # key in header, not query string, so it never lands in URL logs
        r = httpx.post(GEMINI_URL.format(model=model), headers={"x-goog-api-key": key}, json=body, timeout=TIMEOUT)
    except httpx.HTTPError as e:
        raise _Retryable(f"gemini network: {e}")
    if r.status_code == 429 or r.status_code >= 500:
        raise _Retryable(f"gemini {r.status_code}: {r.text[:200]}", _retry_after(r))
    if r.status_code != 200:
        raise _Fatal(f"gemini {r.status_code}: {r.text[:300]}")
    data = r.json()
    try:
        parts = data["candidates"][0]["content"]["parts"]
    except (KeyError, IndexError):
        raise _Fatal(f"gemini returned no content (blocked?): {str(data)[:300]}")
    return "".join(p.get("text", "") for p in parts if not p.get("thought"))


def _parse_json(raw: str) -> dict:
    s = raw.strip()
    s = re.sub(r"^```(?:json)?\s*|\s*```$", "", s)  # strip markdown fences if a model adds them
    try:
        out = _json.loads(s)
    except _json.JSONDecodeError:
        raise _Retryable("response was not valid JSON")
    if not isinstance(out, dict):
        raise _Retryable("JSON top level is not an object")
    return out


def complete(prompt: str, json: bool = True, system: str | None = None, temperature: float = 0.2):
    providers = [("groq", _groq)]
    if os.getenv("GEMINI_API_KEY"):
        providers.append(("gemini", _gemini))

    errors: list[str] = []
    for name, fn in providers:
        for attempt in range(2):
            try:
                raw = fn(prompt, system, json, temperature)
                result = _parse_json(raw) if json else raw
                log.info("llm ok provider=%s attempt=%d", name, attempt + 1)
                return result
            except _Retryable as e:
                errors.append(f"{name}#{attempt + 1}: {e}")
                log.warning("llm retryable provider=%s: %s", name, e)
                if attempt == 0:
                    if e.wait > MAX_WAIT:  # daily cap or long cooldown: don't block, fall back
                        break
                    time.sleep(e.wait * 1.5)
            except _Fatal as e:
                errors.append(f"{name}: {e}")
                log.error("llm fatal provider=%s: %s", name, e)
                break
    raise LLMError("all providers failed | " + " | ".join(errors))