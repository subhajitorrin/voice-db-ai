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
flowchart TD
    User["1. User Speaks\n(Next.js 16 Browser)"] -->|"WebRTC Audio"| LK["2. LiveKit Server\n(Real-Time Transport)"]
    LK -->|"Audio Stream"| VAD["3. Silero VAD\n(Detects Speech End)"]
    VAD -->|"Speech Audio"| STT["4. Deepgram STT (nova-3)\n(Speech-to-Text)"]
    STT -->|"Text Question"| InputGuard["4a. Pre-Agent Input Guardrail\n(Prompt-Injection & Jev Noul Topic Gate)"]
    InputGuard -->|"Off-topic / Injection"| TTS
    InputGuard -->|"Valid DB Question"| AI["5. LangGraph + LangChain\n(OpenRouter: openai/gpt-4o-mini)"]
    AI -->|"Needs schema? (optional)"| SchemaTools["5a. LangChain Tools\n(get_schema_tables,\nget_table_fields_tool,\nrun_sql_query)"]
    SchemaTools -->|"Table & FK Metadata"| AI
    AI -->|"Generates SQL & calls"| RunTool["6. run_sql_query Tool"]
    RunTool -->|"Parses SQL"| AST["7. sqlglot AST Guardrail\n(Blocks injections, enforces Read-Only)"]
    AST -->|"Safe Query (SELECT, etc.)"| DB[("8. PostgreSQL\n(psycopg3)")]
    AST -->|"Destructive (DELETE / DROP / TRUNCATE)"| Approve["7a. Waits for Human Approval\n(via LiveKit Data Channel)"]
    Approve -->|"User Approves"| DB
    DB -->|"Query Results"| AI
    AI -->|"Summary Text"| Verify["8a. Jev Result Verification\n(typesafe/jev-1.14 Noul Check)"]
    Verify -->|"Verified Summary"| TTS["9. Local Piper TTS\n(Text-to-Speech)"]
    TTS -->|"Voice Answer"| LK
    AI -->|"JSON Data (Table/Charts)"| LK
    LK -->|"Audio + UI Results"| User
```

### End-to-End Request Flow (Interview Walkthrough)

1. **Voice / Text Input (Browser → LiveKit):**
   * The user speaks or types in the **Next.js 16 + React 19** UI (`livekit-client`). Audio streams over **WebRTC** to the **LiveKit Server**.
2. **Speech-to-Text (LiveKit → Python Agent):**
   * The **Python LiveKit Agents** worker uses **Silero VAD** to detect speech endpoints and **Deepgram STT** to transcribe speech into text.
3. **Agent Reasoning (LangGraph + LangChain + OpenAI):**
   * The question enters a **LangGraph** `StateGraph` (`SqlAgentState`), which runs a ReAct tool-calling loop with **OpenAI `gpt-4o-mini`** (`langchain-openai` `ChatOpenAI`) and **LangChain** `@tool` functions (`get_schema_tables`, `get_table_fields_tool`, `run_sql_query`).
4. **SQL Guardrails & Execution (`sqlglot` + `psycopg3`):**
   * Every generated SQL query is parsed into an AST using **`sqlglot`** to block multi-statement injections and privileged commands, and to enforce `SET TRANSACTION READ ONLY` when Read-Only mode is on.
   * Safe queries execute against **PostgreSQL** via **`psycopg3`** connection pooling with `statement_timeout`.
   * Destructive queries (`DELETE`, `DROP`, `TRUNCATE`) pause, run a `SELECT ... LIMIT 25` preview + foreign-key check, and wait for explicit UI confirmation over the LiveKit Data Channel.
5. **Response & Voice Output (Piper TTS + UI):**
   * Query results (capped at 100 rows for low latency) are sent back to the browser over the **LiveKit Data Channel** to render tables, **Recharts** visualizations, **Monaco Editor** SQL, and **`@xyflow/react`** schema graphs.
   * Simultaneously, the agent's spoken summary is synthesized locally with **Piper TTS** and streamed back to the user over WebRTC.
6. **Large Data & Exports (Next.js API → PostgreSQL):**
   * Browsing large result sets uses **Next.js API Routes** (`pg` Pool) for server-side `LIMIT`/`OFFSET` pagination (`/api/db/query-page`) and constant-memory `ReadableStream` CSV exports (`/api/db/export-csv`).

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

## Engineering Trade-offs & Architecture Decisions

| Decision | Why This Approach | Trade-off Accepted |
| :--- | :--- | :--- |
| **`sqlglot` AST Parsing + `SET TRANSACTION READ ONLY` over Regexes** | Regex-based SQL filters are easily bypassed by comments, CTEs, or nested statements. Parsing every query into a PostgreSQL AST with `sqlglot` reliably blocks multi-statement injections, `GRANT`/DDL when disallowed, and enforces `LIMIT` on unbounded `SELECT`s—backed by database-level `SET TRANSACTION READ ONLY` and `statement_timeout`. | Slight CPU overhead per query for AST parsing (sub-millisecond in practice) and dependency on `sqlglot` supporting target Postgres syntax. |
| **Local Piper TTS + Pre-Cached Fillers over Cloud TTS** | Cloud TTS adds network round-trip latency on every turn. Running **Piper TTS** (`en_US-kristin-medium.onnx`) locally in the Python worker eliminates external TTS network hops, while pre-cached filler audio masks LLM/DB thinking time so voice responses feel immediate. | Higher memory footprint in the Python worker container (~100–200 MB for the ONNX model) compared to a stateless cloud API call. |
| **100-Row LiveKit Data Channel Cap + `/api/db/export-csv` Streaming** | WebRTC Data Channels are optimized for low-latency control/preview messages, not multi-megabyte result sets. Capping voice/UI previews at 100 rows keeps voice latency sub-second, while `/api/db/query-page` (50-row pagination) and `/api/db/export-csv` (`ReadableStream` in 1,000-row batches) handle 100k+ rows in constant memory. | Full dataset exports require a secondary HTTP request to Next.js rather than arriving over the same WebRTC channel. |

---

## Technologies Used & Why

### Real-Time Voice & AI Pipeline
| Technology | Why It Is Used |
| :--- | :--- |
| **LiveKit** | WebRTC real-time audio streaming and low-latency Data Channel events between the browser and the Python voice worker. |
| **Silero VAD** | Local Voice Activity Detection to detect when the user starts/stops speaking and avoid sending silence to STT. |
| **Deepgram** | Fast, accurate Speech-to-Text (STT) transcription of user voice commands. |
| **OpenAI `gpt-4o-mini`** | The reasoning engine that converts natural language into SQL, selects tools, and summarizes results. |
| **Piper TTS** | Local Text-to-Speech (`en_US-kristin-medium.onnx`)—eliminates cloud TTS network latency and pairs with pre-cached filler audio. |
| **LangChain** | Wraps database operations (`@tool`) so the LLM can invoke structured SQL and schema tools. |
| **LangGraph** | Controls the stateful multi-step AI workflow (tool calling, retries, and human-in-the-loop approval). |

### Database & SQL Safety
| Technology | Why It Is Used |
| :--- | :--- |
| **PostgreSQL** | Target relational database for user data, schema introspection, and transactional safety. |
| **SQLGlot** | Parses generated SQL into an Abstract Syntax Tree (AST) to block multi-statement injections, `GRANT`/DDL when disallowed, and enforce `LIMIT`s. |
| **Psycopg3** | High-performance async/sync PostgreSQL driver and connection pool for the Python voice agent. |
| **`node-postgres` (`pg`)** | PostgreSQL driver and connection pool for Next.js API routes (paginated queries and streaming CSV exports). |

### Frontend, Visualization & Infrastructure
| Technology | Why It Is Used |
| :--- | :--- |
| **Next.js 16** | Full-stack React framework (App Router, Turbopack) powering both the UI and HTTP API routes (`/api/db/*`, `/api/livekit/token`). |
| **React 19** | Component-based UI for the live voice workspace, results panel, and state management. |
| **TypeScript** | End-to-end type safety across UI components, contexts, and API payloads. |
| **Tailwind CSS 4** | Utility-first styling for the dark-mode workspace UI. |
| **React Flow (`@xyflow/react`)** | Interactive node-and-edge graph for visualizing PostgreSQL tables and foreign-key relationships. |
| **Monaco Editor** | VS Code-grade SQL editor for writing, inspecting, and running custom queries. |
| **Recharts** | Data visualization for rendering query results as charts. |
| **Docker & Docker Compose** | Containerizes and orchestrates `livekit`, `agent`, and `web` so the full stack runs consistently anywhere. |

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
