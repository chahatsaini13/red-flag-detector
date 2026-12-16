"""
Local embeddings. Model loads once (lazily, thread-safe).
MiniLM truncates at 128 tokens, so each session is split into ~400-char windows,
embedded, then mean-pooled into one normalized 384-d vector.
"""
import threading

import numpy as np
from sentence_transformers import SentenceTransformer

MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
WINDOW_CHARS = 400

_model: SentenceTransformer | None = None
_lock = threading.Lock()


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                _model = SentenceTransformer(MODEL_NAME, device="cpu")
    return _model


def _windows(lines: list[str]) -> list[str]:
    out: list[str] = []
    cur = ""
    for line in lines:
        if cur and len(cur) + len(line) + 1 > WINDOW_CHARS:
            out.append(cur)
            cur = line
        else:
            cur = f"{cur}\n{line}" if cur else line
    if cur:
        out.append(cur)
    return out or [""]


def embed_sessions(session_msgs: list[list[tuple[str, str]]]) -> list[np.ndarray]:
    """session_msgs: per session, [(speaker, text)]. Timestamps are left out on purpose (noise)."""
    windows: list[str] = []
    owner: list[int] = []
    for i, msgs in enumerate(session_msgs):
        for w in _windows([f"{who}: {t}" for who, t in msgs]):
            windows.append(w)
            owner.append(i)
    vecs = get_model().encode(windows, batch_size=32, normalize_embeddings=True, show_progress_bar=False)
    owner_arr = np.array(owner)
    out: list[np.ndarray] = []
    for i in range(len(session_msgs)):
        v = vecs[owner_arr == i].mean(axis=0)
        n = np.linalg.norm(v)
        out.append((v / n if n else v).astype(np.float32))
    return out


def embed_query(q: str) -> np.ndarray:
    return get_model().encode([q], normalize_embeddings=True, show_progress_bar=False)[0].astype(np.float32)