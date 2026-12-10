# VoiceDB AI — Voice-Powered PostgreSQL Assistant

Full-stack monorepo combining a **Next.js 16** frontend workspace with a **Python LiveKit + LangGraph** real-time voice agent.

## Project Structure

```text
sql-voice-ai-agent/
├── src/                        # Next.js 16 Frontend & API Routes
│   ├── app/
│   │   ├── page.tsx            # Quick-connect / Demo entry
│   │   ├── app/
│   │   │   ├── page.tsx        # Split-pane Voice AI Assistant (fixed Voice Orb + scrollable results)
│   │   │   ├── sql-editor/     # Monaco SQL Editor + Schema sidebar
│   │   │   ├── schema/         # Live PostgreSQL schema & sample records
│   │   │   └── connections/    # localStorage PostgreSQL connections & guardrails
│   │   └── api/
│   │       ├── ai/ask/         # OpenAI gpt-4o-mini NL-to-SQL + summarization
│   │       ├── db/             # PostgreSQL test, schema, and query endpoints (pg)
│   │       └── livekit/token/  # LiveKit room JWT minting endpoint
│   ├── components/             # Reusable VoiceOrb, ChatMessage, QueryResultsTable, SchemaTree
│   ├── context/                # localStorage-backed AppProvider
│   └── services/               # Client database & AI service layer
└── agent/                      # Production Python Voice AI Agent
    ├── pyproject.toml
    ├── Dockerfile
    ├── tests/
    └── src/voicedb_agent/
        ├── main.py             # LiveKit Worker (Silero VAD + Deepgram STT + gpt-4o-mini + Cartesia TTS)
        ├── config.py           # Pydantic BaseSettings
        ├── db/                 # async psycopg3 runner, schema discovery, sqlglot AST guardrails
        ├── tools/              # LangChain @tool wrappers (get_schema_tables, get_table_fields_tool, run_sql_query)
        ├── graph/              # LangGraph StateGraph SQL reasoning workflow
        └── voice/              # Prompts & LiveKit Data Channel event publisher
```

## Run Frontend

```bash
pnpm install
pnpm run dev
```

## Run Python LiveKit Agent

```bash
cd agent
uv venv
uv pip install -e ".[dev]"
python -m voicedb_agent.main dev
```
