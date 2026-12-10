# VoiceDB AI — Python LiveKit + LangGraph Voice Agent

Real-time voice AI worker for **VoiceDB AI** built with:
- **LiveKit Agents** (WebRTC + Silero VAD + Data Channel event streaming)
- **Deepgram** (Streaming STT)
- **Piper TTS** (Local, CPU-optimized ONNX TTS — default `en_US-kristin-medium`)
- **OpenAI `gpt-4o-mini`** (Conversational + SQL reasoning brain)
- **LangChain & LangGraph** (`get_schema_tables`, `get_table_fields_tool`, `run_sql_query`)
- **sqlglot + psycopg3** (AST-level read-only guardrails & async PostgreSQL execution)

## Quick Start

```bash
cd agent
uv venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
uv pip install -e ".[dev]"
cp .env.example .env
python -m voicedb_agent.main dev
```

## Run Tests

```bash
pytest
```
