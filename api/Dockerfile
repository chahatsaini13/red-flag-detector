FROM python:3.11-slim

RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r requirements.txt

USER user
ENV HF_HOME=/home/user/.cache/huggingface

COPY --chown=user embed.py .
RUN python -c "from embed import MODEL_NAME; from sentence_transformers import SentenceTransformer; SentenceTransformer(MODEL_NAME, device='cpu')"

COPY --chown=user . .

EXPOSE 7860
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
