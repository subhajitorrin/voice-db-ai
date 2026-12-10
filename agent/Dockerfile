FROM python:3.11-slim

WORKDIR /app

RUN pip install --no-cache-dir uv

COPY pyproject.toml README.md ./
COPY src ./src

RUN uv pip install --system --no-cache .

ENV PYTHONUNBUFFERED=1

CMD ["python", "-m", "voicedb_agent.main", "start"]
