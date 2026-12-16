FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ENVIRONMENT=production

WORKDIR /app
COPY pyproject.toml .
COPY src ./src
RUN python -m pip install --upgrade pip && \
    python -m pip install --no-cache-dir .

EXPOSE 8000
USER nobody
CMD ["python", "-m", "privagate_processing.main"]
