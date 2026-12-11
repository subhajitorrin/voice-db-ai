# VoiceDB AI — Voice-Powered PostgreSQL Assistant

Full-stack monorepo combining a **Next.js 16** frontend workspace with a **Python LiveKit + LangGraph** real-time voice agent.

## Project Structure

```text
sql-voice-ai-agent/
├── src/                        # Next.js 16 Frontend & API Routes
│   ├── app/
│   │   ├── page.tsx            # Quick-connect entry
│   │   ├── app/
│   │   │   ├── page.tsx        # Split-pane Voice AI Assistant (Read-Only toggle + Delete Approval)
│   │   │   ├── sql-editor/     # Monaco SQL Editor + Schema sidebar
│   │   │   ├── schema/         # Live PostgreSQL schema & sample records
│   │   │   └── connections/    # localStorage PostgreSQL connections & guardrails
│   │   └── api/
│   │       ├── ai/ask/         # OpenAI gpt-4o-mini NL-to-SQL + summarization
│   │       ├── db/             # PostgreSQL default, test, schema, and query endpoints (pg)
│   │       ├── livekit/token/  # LiveKit room JWT minting endpoint
│   │       └── logs/           # Structured client telemetry log endpoint
│   ├── components/             # VoiceOrb, ChatMessage, QueryResultsTable, ConfirmationDialog
│   ├── context/                # localStorage-backed AppProvider
│   └── services/               # Client database & AI service layer
├── agent/                      # Production Python Voice AI Agent
│   ├── pyproject.toml
│   ├── Dockerfile
│   ├── tests/
│   └── src/voicedb_agent/
│       ├── main.py             # LiveKit Worker (Silero VAD + Deepgram STT + gpt-4o-mini + Cartesia TTS)
│       ├── config.py           # Pydantic BaseSettings + .env loader
│       ├── db/                 # psycopg3 runner, schema discovery, sqlglot AST guardrails
│       ├── tools/              # LangChain @tool wrappers (get_schema_tables, get_table_fields_tool, run_sql_query)
│       ├── graph/              # LangGraph StateGraph SQL reasoning workflow
│       ├── telemetry/          # Timestamped JSON-line session logger (logs/voicedb-agent.log)
│       └── voice/              # Prompts & LiveKit Data Channel event publisher
└── logs/                       # Runtime timestamped logs (voicedb-agent.log & voicedb-web.log)
```

---

## Run with Docker (Recommended — Linux, macOS, Windows)

No Node.js, Python, `pnpm`, or `livekit-server` installation is required—only **Docker**.

1. Create a `.env` file in the project root with your keys:
   ```env
   OPENAI_API_KEY=sk-...
   DEEPGRAM_API_KEY=...
   ```
2. Start all services (`livekit`, `agent`, and `web`):
   ```bash
   docker compose up --build
   ```
3. Open **`http://localhost:3000/app`**.

---

## Run Locally (3 Terminals)

### Terminal 1 — LiveKit Server
```powershell
livekit-server --dev
```
*(Starts local LiveKit WebRTC server on `ws://localhost:7880` with `devkey` / `secret`.)*

### Terminal 2 — Python Voice Agent Worker
```powershell
cd agent
.\.venv\Scripts\python.exe -m voicedb_agent.main dev
```
*(macOS/Linux: `cd agent && .venv/bin/python -m voicedb_agent.main dev`)*

### Terminal 3 — Next.js Frontend
```powershell
pnpm run dev
```
Then open **`http://localhost:3000/app`**.

---

## Safety Controls (Read-Only & Delete Approval)
- **Read-Only Toggle** (top-left of the Voice Assistant panel, **ON by default**):
  - **ON (`Read-Only`)**: Only `SELECT` / read queries are permitted.
  - **OFF (`Read + Write`)**: Allows creating tables (`CREATE TABLE`), altering tables, inserting, and updating records.
  - **Deletions (`DELETE` / `DROP` / `TRUNCATE`)**: Always pauses, previews the matching database records on screen, and requires explicit human approval (`Approve & Delete`) before executing.

## Run Tests
```powershell
# Python unit tests
cd agent
.\.venv\Scripts\python.exe -m pytest -v

# Frontend lint, typecheck & build
pnpm run lint && pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm exec next build --webpack
```
