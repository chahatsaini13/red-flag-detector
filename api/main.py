import os
import secrets

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

load_dotenv()

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY")
if not INTERNAL_API_KEY:
    # Fail closed: never boot without the key configured.
    raise RuntimeError("INTERNAL_API_KEY is not set")

# Docs disabled: every route is internal-only anyway.
app = FastAPI(
    title="Red Flag Detector API",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

from quota import QuotaExceeded
from routes_analyze import router as analyze_router
from routes_data import router as data_router
from routes_parse import router as parse_router

app.include_router(parse_router)
app.include_router(analyze_router)
app.include_router(data_router)


@app.exception_handler(QuotaExceeded)
async def quota_exceeded(request: Request, exc: QuotaExceeded):
    # Both keys so the UI shows it whether it reads `detail` or `error`.
    return JSONResponse({"detail": exc.message, "error": exc.message}, status_code=429)


@app.middleware("http")
async def require_internal_key(request: Request, call_next):
    provided = request.headers.get("x-internal-key", "")
    # Constant-time compare so the key can't be guessed via timing.
    if not secrets.compare_digest(provided.encode(), INTERNAL_API_KEY.encode()):
        return JSONResponse({"detail": "unauthorized"}, status_code=401)
    return await call_next(request)


@app.get("/health")
def health():
    return {"status": "ok"}
from routes_chat import router as chat_router
app.include_router(chat_router)
