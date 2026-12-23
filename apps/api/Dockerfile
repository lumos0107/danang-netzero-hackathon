FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends libsndfile1 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY pyproject.toml ./
RUN mkdir ecolisten_api && touch ecolisten_api/__init__.py && pip install -e ".[dev]"
COPY . .

EXPOSE 8000
CMD ["uvicorn", "ecolisten_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
