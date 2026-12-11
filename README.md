# VoiceDB AI — Real-Time Voice-Powered PostgreSQL Assistant

**Talk to your PostgreSQL database in natural language, see live results, visualize schemas, and execute safe queries—all in real time.**

VoiceDB AI combines a **Next.js 16** interactive workspace with a **Python LiveKit + LangGraph** real-time voice agent. It is built for speed, safety, and scale: every query is parsed at the AST level before touching your database, destructive operations require explicit human approval with a live data preview, and large datasets paginate and stream to CSV effortlessly.


## Live Demo

https://github.com/user-attachments/assets/b56f4030-a3bb-4218-a3df-22759f7dc0fd



---

## Why VoiceDB AI?

Non-technical teams wait hours or days for simple SQL reports, while engineers lose flow switching between BI tools, SQL clients, and dashboards. **VoiceDB AI** turns any PostgreSQL database into an instant, conversational, and safe workspace—by voice or text.

### Target Customers & Use Cases
* **Founders & Product Managers:** Ask *"What were our top 10 products by revenue this month?"* or *"How many new customers signed up today?"* without writing SQL.
* **Data & Operations Teams:** Explore live schemas, paginate through thousands of records, and stream **100,000+ row CSV exports** in one click or voice command.
* **Software Engineers & DBAs:** Inspect foreign-key relationships visually, test queries in a built-in Monaco SQL Editor, and rely on AST-level guardrails to prevent accidental data loss.
* **Customer Support & Sales Ops:** Look up customer or order records hands-free while on a call.

---

## Key Capabilities

* **Real-Time Voice Conversation:** Sub-second voice interaction powered by **Silero VAD**, **Deepgram STT**, **OpenAI `gpt-4o-mini`**, and **local Piper TTS** with pre-cached filler audio to mask LLM/DB latency.
* **AST-Level SQL Guardrails (`sqlglot`):** Every generated query is parsed into an Abstract Syntax Tree before execution—blocking multi-statement injections, privileged commands (`GRANT`), and enforcing `SET TRANSACTION READ ONLY` when Read-Only mode is enabled.
* **Human-in-the-Loop Delete Approval:** `DELETE`, `DROP`, and `TRUNCATE` queries automatically pause, run a `SELECT ... LIMIT 25` preview of affected rows, check foreign-key dependents, and wait for explicit UI confirmation (`Approve & Delete`).
* **Server-Side Pagination & Streaming CSV:** Handles large datasets (10k–100k+ rows) smoothly with on-demand PostgreSQL pagination (`/api/db/query-page`) and constant-memory streaming CSV downloads (`/api/db/export-csv`).
* **Live Schema Visualizer & SQL IDE:** Interactive `@xyflow/react` schema graph with one-click live **Refresh**, plus a built-in Monaco SQL Editor.

---

## Performance & Scaling

* **Large Datasets (10k–100k+ Rows):**
  * **Voice/UI Payload Protection:** Initial query previews are capped at 100 rows over the LiveKit Data Channel to keep voice latency sub-second.
  * **On-Demand Server-Side Pagination:** `/api/db/query-page` fetches 50-row pages directly from PostgreSQL (`LIMIT` / `OFFSET`), allowing smooth browsing of **100,000+ rows** without browser lag.
  * **Constant-Memory Streaming CSV:** `/api/db/export-csv` streams up to **100,000 rows** in 1,000-row batches via `ReadableStream`, keeping Node.js and browser memory usage flat.
* **Database & Schema Optimization:**
  * **Connection Pooling:** Reuses PostgreSQL connections in both Next.js (`pg` Pool) and Python (`psycopg3` connection pool) with `statement_timeout` protection.
  * **Schema Caching:** Table and foreign-key metadata is cached in memory (300s TTL) and invalidated automatically on DDL changes or manual **Refresh**.
* **Horizontal Scaling:**
  * **Stateless Frontend & LiveKit Workers:** Both the Next.js app (`output: "standalone"`) and Python LiveKit workers can scale horizontally behind a load balancer and LiveKit Cloud/Cluster.
  * **Multi-Tenant Ready Path:** Add PgBouncer in front of target databases and Redis for shared schema caching when scaling to hundreds of concurrent users.

---

## System Architecture

```mermaid
flowchart LR
    User["Browser (Next.js 16 UI)"] <-->|"WebRTC Audio + Data Channel"| LK["LiveKit Server"]
    LK <-->|"Audio Stream"| Agent["Python Voice Agent (LiveKit Worker)"]
    Agent -->|"STT"| DG["Deepgram"]
    Agent -->|"Reasoning & SQL"| LLM["OpenAI gpt-4o-mini"]
    Agent -->|"Local TTS"| Piper["Piper TTS"]
    Agent -->|"AST Guardrails + psycopg3"| PG[("PostgreSQL / NeonDB")]
    User <-->|"HTTP: Paginated Query & Streaming CSV"| NextAPI["Next.js API Routes (pg Pool)"]
    NextAPI <-->|"SQL / Schema"| PG
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Monaco Editor, `@xyflow/react`, Recharts, Framer Motion |
| **Voice & AI Agent** | Python 3.11+, LiveKit Agents SDK, Silero VAD, Deepgram STT, OpenAI `gpt-4o-mini`, Local Piper TTS, LangChain & LangGraph |
| **Database & Safety** | PostgreSQL (`psycopg3` in Python, `pg` Pool in Node.js), `sqlglot` AST parser, `SET TRANSACTION READ ONLY`, `statement_timeout` |
| **Infrastructure** | Docker, Docker Compose, LiveKit Server (`livekit/livekit-server`) |

---

## Quick Start with Docker (Recommended — Windows, macOS, Linux)

No Node.js, Python, `pnpm`, `uv`, or `livekit-server` installation is required—only **Docker**.

### 1. Configure Environment Variables
Create a `.env` file in the project root:
```env
OPENAI_API_KEY=sk-...
DEEPGRAM_API_KEY=...
```

### 2. Build & Start All Services
```bash
docker compose up --build
```
To rebuild and restart all services cleanly after code changes:
```bash
docker compose down && docker compose up --build
```
This starts:
* `livekit` — LiveKit WebRTC server (`ws://localhost:7880`)
* `agent` — Python Voice AI Worker
* `web` — Next.js 16 Frontend (`http://localhost:3000`)

Open **`http://localhost:3000/app`** and connect your PostgreSQL database in the UI.

### Useful Docker Commands
```bash
# Run in the background (detached mode)
docker compose up -d --build

# View live logs from all services
docker compose logs -f

# Stop all containers (recommended when done on battery/laptop)
docker compose down
```

---

## Run Locally Without Docker (3 Terminals)

### Terminal 1 — LiveKit Server
```powershell
livekit-server --dev
```

### Terminal 2 — Python Voice Agent Worker
```powershell
cd agent
.\.venv\Scripts\python.exe -m voicedb_agent.main dev
```
*(macOS/Linux: `cd agent && .venv/bin/python -m voicedb_agent.main dev`)*

### Terminal 3 — Next.js Frontend
```powershell
pnpm install
pnpm run dev
```
Then open **`http://localhost:3000/app`**.

---

## Testing & Verification

```powershell
# Python unit tests (guardrails, fillers, Piper TTS, telemetry)
cd agent
.\.venv\Scripts\python.exe -m pytest -v

# Frontend lint, typecheck & production build
pnpm run lint && pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm exec next build --webpack
```

---

## Project Structure

```text
sql-voice-ai-agent/
├── Dockerfile                  # Multi-stage Next.js 16 standalone image
├── docker-compose.yml          # Full-stack orchestration (livekit + agent + web)
├── src/                        # Next.js 16 Frontend & API Routes
│   ├── app/
│   │   ├── app/
│   │   │   ├── page.tsx        # Split-pane Voice AI Assistant + Schema/Data View
│   │   │   ├── sql-editor/     # Monaco SQL Editor + Schema sidebar
│   │   │   ├── schema/         # Live PostgreSQL schema & paginated table browser
│   │   │   └── connections/    # PostgreSQL connections & guardrails
│   │   └── api/
│   │       ├── ai/ask/         # OpenAI gpt-4o-mini NL-to-SQL
│   │       ├── db/             # PostgreSQL query, query-page, export-csv, schema
│   │       └── livekit/token/  # LiveKit room JWT minting
│   ├── components/             # VoiceOrb, ResultsPanel, SchemaVisualizer, QueryResultsTable
│   └── lib/                    # pg-server pooling, sql-preview-parser, utils
└── agent/                      # Production Python Voice AI Agent
    ├── Dockerfile
    ├── tests/                  # Pytest suite
    └── src/voicedb_agent/
        ├── main.py             # LiveKit Worker (Silero VAD + Deepgram + gpt-4o-mini + Piper TTS)
        ├── db/                 # psycopg3 runner, schema cache, sqlglot AST guardrails
        ├── tools/              # LangChain @tool wrappers
        ├── graph/              # LangGraph StateGraph SQL workflow
        └── voice/              # Prompts, filler audio cache, LiveKit Data Channel events
```
