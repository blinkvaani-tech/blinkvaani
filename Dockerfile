FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY cloud-requirements.txt .
RUN pip install --upgrade pip && pip install -r cloud-requirements.txt

COPY blinkvaani ./blinkvaani
COPY frontend/public ./frontend/public
COPY assets ./assets
COPY sample ./sample

RUN useradd -m -u 10001 appuser && mkdir -p /app/runtime && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000
CMD ["sh", "-c", "uvicorn blinkvaani.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
