import asyncio
import json
import logging
import os
from typing import Any

from livekit import rtc
from livekit.agents import (
    APIConnectOptions,
    Agent,
    AgentSession,
    JobContext,
    RunContext,
    WorkerOptions,
    cli,
    function_tool,
)
from livekit.agents.voice.agent_session import SessionConnectOptions
from livekit.plugins import deepgram, openai, silero

# Import config first so .env / ../.env are loaded into os.environ before plugin init
from voicedb_agent.config import settings
if settings.openrouter_api_key and not os.environ.get("OPENAI_API_KEY"):
    os.environ["OPENAI_API_KEY"] = settings.openrouter_api_key
    os.environ.setdefault("OPENAI_BASE_URL", settings.openrouter_base_url)
from voicedb_agent.db.schema import list_tables
from voicedb_agent.db.seeder import seed_table_in_batches
from voicedb_agent.db.schema import list_tables
from voicedb_agent.telemetry.logger import write_agent_log
from voicedb_agent.tools.sql_tools import build_sql_tools
from voicedb_agent.voice.events import publish_ui_event
from voicedb_agent.voice.fillers import (
    FillerAudioCache,
    SpeechCooldown,
    describe_sql_milestone,
    pick_ack_phrase,
    pick_wait_phrase,
)
from voicedb_agent.voice.piper_tts import PiperTTS
from voicedb_agent.voice.prompts import VOICE_AGENT_INSTRUCTIONS

logger = logging.getLogger("voicedb.agent")


# ---------------------------------------------------------------------------
# 1. AI Assistant & Database Tools
# Defines the LLM's persona and the 4 tools it can call (list tables, inspect
# columns, run guarded SQL, and trigger CSV exports), plus non-blocking filler audio.
# ---------------------------------------------------------------------------
class VoiceDBAssistant(Agent):
    """Real-time LiveKit voice agent delegating SQL tasks to LangGraph."""

    def __init__(
        self,
        room: rtc.Room,
        connection_url: str,
        read_only: bool,
        filler_cache: FillerAudioCache | None = None,
    ) -> None:
        super().__init__(instructions=VOICE_AGENT_INSTRUCTIONS)
        self._room = room
        self.connection_url = connection_url
        self.read_only = read_only
        self._seed_jobs: dict[str, dict[str, Any]] = {}
        self._seed_cancel_events: dict[str, asyncio.Event] = {}
        self._seed_tasks: dict[str, asyncio.Task[None]] = {}
        self.pending_approvals: dict[str, asyncio.Future[bool]] = {}
        self._approval_lock = asyncio.Lock()
        self._filler_cache = filler_cache
        self._speech_cooldown = SpeechCooldown(min_interval_sec=3.2)

    # Play filler audio without blocking the main LLM/DB turn
    def _say_nonblocking(self, session: AgentSession, text: str) -> Any:
        """Speak a short natural update without adding it to chat history."""
        audio_iter = self._filler_cache.get_audio_iter(text) if self._filler_cache else None
        if audio_iter is not None:
            return session.say(text, audio=audio_iter, add_to_chat_ctx=False, allow_interruptions=True)
        return session.say(text, add_to_chat_ctx=False, allow_interruptions=True)

    # Package DB URL, read-only flag, and LiveKit room for tool execution
    def _build_tool_runtime(self, context: RunContext):
        async def emit(event_type: str, payload: dict[str, Any]) -> None:
            await publish_ui_event(self._room, event_type, payload)
            if event_type in ("query_results", "sql_generated"):
                milestone = describe_sql_milestone(event_type, payload)
                if milestone and self._speech_cooldown.try_acquire(min_interval_sec=3.5):
                    try:
                        self._say_nonblocking(context.session, milestone)
                    except Exception as exc:
                        logger.debug("Skipping milestone speech: %s", exc)

        async def request_delete_approval(
            approval_id: str,
            sql: str,
            preview_results: dict[str, Any] | None,
        ) -> bool:
            async with self._approval_lock:
                loop = asyncio.get_running_loop()
                fut: asyncio.Future[bool] = loop.create_future()
                self.pending_approvals[approval_id] = fut

                await emit(
                    "delete_approval_required",
                    {
                        "approvalId": approval_id,
                        "sql": sql,
                        "previewResults": preview_results,
                    },
                )
                try:
                    return await asyncio.wait_for(fut, timeout=90.0)
                except asyncio.TimeoutError:
                    write_agent_log("DELETE_APPROVAL_TIMEOUT", {"approvalId": approval_id})
                    return False
                finally:
                    self.pending_approvals.pop(approval_id, None)

        def _filler_source(step: int) -> Any:
            min_gap = 2.5 if step == 0 else 4.5
            if not self._speech_cooldown.try_acquire(min_interval_sec=min_gap):
                return None
            phrase = pick_ack_phrase() if step == 0 else pick_wait_phrase()
            return self._say_nonblocking(context.session, phrase)

        tools = build_sql_tools(
            self.connection_url,
            read_only=self.read_only,
            emit_event=emit,
            request_delete_approval=request_delete_approval,
        )
        tool_map = {t.name: t for t in tools}
        return emit, _filler_source, tool_map

    @function_tool()
    # Tool 1: List all tables in the connected PostgreSQL database
    async def get_schema_tables(self, context: RunContext) -> str:
        """List all available PostgreSQL tables and their approximate row counts."""
        if not self.connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."
        _, _, tool_map = self._build_tool_runtime(context)
        return await tool_map["get_schema_tables"].ainvoke({})

    @function_tool()
    # Tool 2: Inspect columns and types for selected tables
    async def get_table_fields_tool(self, context: RunContext, table_names: list[str]) -> str:
        """Get column names, data types, and foreign-key relationships for specific PostgreSQL tables."""
        if not self.connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."
        _, filler_source, tool_map = self._build_tool_runtime(context)
        async with context.with_filler(filler_source, delay=0.5, interval=5.0, max_steps=2):
            return await tool_map["get_table_fields_tool"].ainvoke({"table_names": table_names})

    @function_tool()
    # Tool 3: Trigger a CSV download on the Next.js frontend
    async def export_csv(self, context: RunContext, filename: str = "query-results.csv") -> str:
        """Download the latest query results as a CSV file on the user's screen."""
        write_agent_log("AGENT_FUNCTION_CALL", {"function": "export_csv", "filename": filename})
        await publish_ui_event(self._room, "export_csv", {"filename": filename})
        return "Triggered CSV download for the latest query results on the user's screen."

    @function_tool()
    # Tool 4: Validate SQL via sqlglot guardrails and execute on PostgreSQL
    async def run_sql_query(self, context: RunContext, sql: str, fetch_all: bool = False) -> str:
        """Validate a PostgreSQL query via AST guardrails and execute it safely. Keep fetch_all=False for general browsing/SELECT * (server-side pagination handles large tables)."""
        write_agent_log(
            "AGENT_FUNCTION_CALL",
            {"function": "run_sql_query", "sql": sql, "readOnly": self.read_only, "fetchAll": fetch_all},
        )
        if not self.connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."
        emit, filler_source, tool_map = self._build_tool_runtime(context)
        await emit("agent_state", {"state": "processing", "phase": "Running SQL query..."})
        is_destructive = sql.lstrip().upper().startswith(("DELETE", "DROP", "TRUNCATE"))
        job_key = f"op-{len(self._seed_jobs) + 1}" if is_destructive else None
        if job_key:
            job_id = len(self._seed_jobs) + 1
            self._seed_jobs[job_key] = {"id": job_id, "table": sql.split()[0].upper(), "status": "running", "done": 0, "total": 1, "pct": 0}
            await publish_ui_event(self._room, "background_jobs", {"jobs": list(self._seed_jobs.values())})

        async with context.with_filler(filler_source, delay=0.35, interval=5.0, max_steps=3):
            result = await tool_map["run_sql_query"].ainvoke({"sql": sql, "fetch_all": fetch_all})

        if job_key:
            self._seed_jobs[job_key]["status"] = "completed"
            self._seed_jobs[job_key]["done"] = 1
            self._seed_jobs[job_key]["pct"] = 100
            await publish_ui_event(self._room, "background_jobs", {"jobs": list(self._seed_jobs.values())})

        if sql.lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE", "CREATE", "ALTER", "DROP", "TRUNCATE")):
            await publish_ui_event(self._room, "refresh_schema", {})

        return result

    @function_tool()
    # Tool 5: Background bulk seeder for realistic test data (e.g. 100,000 rows)
    async def seed_table_data(self, context: RunContext, table_name: str, count: int) -> str:
        """Use this tool whenever the user asks to insert, add, populate, generate, or seed multiple realistic/dummy/test rows (e.g., 10 to 100,000+ rows like 'insert 1 lakh customers' or 'add 500 books') into ANY PostgreSQL table. Runs in the background with live progress updates."""
        write_agent_log("AGENT_FUNCTION_CALL", {"function": "seed_table_data", "table": table_name, "count": count})
        if not self.connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."
        if self.read_only:
            return "Read-Only mode is enabled. Please turn off Read-Only mode in the UI to seed data."

        room = self._room
        session = context.session
        conn_url = self.connection_url

        # If a job is already running for this table, cancel & revert it before starting the new one
        prev_task = self._seed_tasks.get(table_name)
        if prev_task and not prev_task.done():
            if table_name in self._seed_cancel_events:
                self._seed_cancel_events[table_name].set()
            try:
                await asyncio.wait_for(prev_task, timeout=5.0)
            except Exception:
                prev_task.cancel()

        cancel_event = asyncio.Event()
        self._seed_cancel_events[table_name] = cancel_event

        async def _background_seed() -> None:
            job_id = len(self._seed_jobs) + 1
            self._seed_jobs[table_name] = {"id": job_id, "table": table_name, "status": "running", "done": 0, "total": count, "pct": 0}
            await publish_ui_event(room, "background_jobs", {"jobs": list(self._seed_jobs.values())})

            async def _on_progress(done: int, total: int) -> None:
                pct = int((done / total) * 100) if total else 100
                self._seed_jobs[table_name] = {"id": job_id, "table": table_name, "status": "running", "done": done, "total": total, "pct": pct}
                await publish_ui_event(room, "background_jobs", {"jobs": list(self._seed_jobs.values())})

            try:
                inserted = await seed_table_in_batches(
                    conn_url, table_name, count, on_progress=_on_progress, cancel_event=cancel_event
                )
                if cancel_event.is_set():
                    return
                self._seed_jobs[table_name] = {"id": job_id, "table": table_name, "status": "completed", "done": inserted, "total": count, "pct": 100}
                await publish_ui_event(room, "background_jobs", {"jobs": list(self._seed_jobs.values())})
                await publish_ui_event(room, "refresh_schema", {})
                self._say_nonblocking(session, f"Finished seeding {inserted:,} realistic rows into {table_name}.")
            except Exception as exc:
                import traceback
                self._seed_jobs[table_name] = {"id": job_id, "table": table_name, "status": "failed", "done": 0, "total": count, "pct": 0, "error": str(exc)}
                write_agent_log("SEED_ERROR", {"table": table_name, "error": str(exc), "trace": traceback.format_exc()})
                await publish_ui_event(room, "background_jobs", {"jobs": list(self._seed_jobs.values())})
                self._say_nonblocking(session, f"Background seeding into {table_name} failed: {exc}")

        self._seed_tasks[table_name] = asyncio.create_task(_background_seed())
        return f"Started seeding {count:,} realistic rows into {table_name} in the background. I'll notify you as soon as it finishes."

    @function_tool()
    # Tool 6: Check real-time progress of background seeding jobs
    async def get_background_job_status(self, context: RunContext, table_name: str = "") -> str:
        """Check the real-time progress of any running or completed background data seeding jobs."""
        if not self._seed_jobs:
            return "No background seeding jobs have been started in this session."
        if table_name and table_name in self._seed_jobs:
            j = self._seed_jobs[table_name]
            return f"Table '{table_name}': status={j['status']}, inserted={j['done']:,}/{j['total']:,} ({j['pct']}%)."
        return "; ".join(
            f"Table '{t}': status={j['status']}, inserted={j['done']:,}/{j['total']:,} ({j['pct']}%)"
            for t, j in self._seed_jobs.items()
        )


# ---------------------------------------------------------------------------
# 2. Participant Metadata Helper
# Reads the active PostgreSQL URL and Read-Only flag from the browser's LiveKit metadata.
# ---------------------------------------------------------------------------
def _extract_participant_config(participant: rtc.RemoteParticipant | None) -> tuple[str, bool]:
    connection_url = settings.database_url
    read_only = settings.read_only_mode

    if participant and participant.metadata:
        try:
            meta = json.loads(participant.metadata)
            if meta.get("connectionUrl"):
                connection_url = meta["connectionUrl"]
            if "readOnly" in meta:
                read_only = bool(meta["readOnly"])
        except json.JSONDecodeError:
            logger.warning("Failed to parse participant metadata JSON")

    return connection_url, read_only


# ---------------------------------------------------------------------------
# 3. LiveKit Room Entrypoint
# Runs when a user joins a room: starts Silero VAD + Deepgram STT + GPT-4o-mini
# + local Piper TTS, and hooks up room events & UI Data Channel commands.
# ---------------------------------------------------------------------------
async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    participant = await ctx.wait_for_participant()
    connection_url, read_only = _extract_participant_config(participant)

    if connection_url:
        async def _prewarm_db() -> None:
            try:
                await list_tables(connection_url)
            except Exception as exc:
                logger.debug("DB prewarm skipped: %s", exc)

        asyncio.create_task(_prewarm_db())

    write_agent_log(
        "SESSION_START",
        {
            "room": ctx.room.name,
            "participant": getattr(participant, "identity", "unknown"),
            "hasDatabaseUrl": bool(connection_url),
            "readOnly": read_only,
            "model": settings.openai_model,
        },
    )

    piper_tts = PiperTTS(
        voice=settings.piper_voice,
        models_dir=settings.piper_models_dir,
        num_threads=settings.piper_num_threads,
        length_scale=settings.piper_length_scale,
    )
    filler_cache = FillerAudioCache()
    filler_cache.start_warming(piper_tts)

    assistant = VoiceDBAssistant(
        room=ctx.room,
        connection_url=connection_url,
        read_only=read_only,
        filler_cache=filler_cache,
    )

    # Pre-warm PostgreSQL connection pool & schema cache in the background on room join
    if connection_url:
        asyncio.create_task(asyncio.to_thread(list_tables, connection_url))

    # Wire up the real-time voice pipeline: VAD -> STT -> LLM -> Local TTS
    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(
            model=settings.deepgram_model,
            language="en-IN",
            interim_results=True,
            punctuate=True,
            smart_format=True,
            endpointing_ms=1000,
        ),
        llm=openai.LLM(
            model=settings.openai_model,
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            timeout=60.0,
            max_retries=2,
        ),
        tts=piper_tts,
        allow_interruptions=True,
        min_interruption_duration=0.25,
        min_interruption_words=1,
        resume_false_interruption=False,
        min_endpointing_delay=1.0,
        conn_options=SessionConnectOptions(
            stt_conn_options=APIConnectOptions(max_retry=5, retry_interval=1.0, timeout=15.0),
        ),
    )

    @session.on("user_input_transcribed")
    # Log user speech transcripts
    def _on_user_transcribed(ev: Any) -> None:
        transcript = getattr(ev, "transcript", "")
        is_final = bool(getattr(ev, "is_final", False))
        if transcript:
            write_agent_log(
                "USER_TRANSCRIPT_FINAL" if is_final else "USER_TRANSCRIPT_INTERIM",
                {"text": transcript, "isFinal": is_final},
            )
        asyncio.create_task(
            publish_ui_event(
                ctx.room,
                "user_transcript",
                {"text": transcript, "isFinal": is_final},
            )
        )

    @session.on("agent_state_changed")
    # Broadcast agent state (listening/thinking/speaking) to the UI Voice Orb
    def _on_agent_state(ev: Any) -> None:
        old_state = str(getattr(ev, "old_state", ""))
        new_state = str(getattr(ev, "new_state", "listening"))
        write_agent_log("AGENT_STATE", {"oldState": old_state, "newState": new_state})
        mapped = "processing" if new_state == "thinking" else new_state
        asyncio.create_task(
            publish_ui_event(ctx.room, "agent_state", {"state": mapped})
        )

    @session.on("conversation_item_added")
    # Sync conversation items to telemetry
    def _on_item_added(ev: Any) -> None:
        item = getattr(ev, "item", None)
        if not item:
            return
        role = str(getattr(item, "role", ""))
        text = getattr(item, "text_content", None) or ""
        if role in ("user", "assistant") and text.strip():
            write_agent_log(
                "USER_SPOKE" if role == "user" else "AI_SPOKE",
                {"role": role, "text": text.strip()},
            )
            asyncio.create_task(
                publish_ui_event(
                    ctx.room,
                    "conversation_message",
                    {"role": role, "text": text.strip()},
                )
            )

    @session.on("function_tools_executed")
    # Log executed tool calls
    def _on_tools_executed(ev: Any) -> None:
        calls = getattr(ev, "function_calls", []) or []
        outputs = getattr(ev, "function_call_outputs", []) or []
        write_agent_log(
            "AGENT_TOOLS_EXECUTED",
            {
                "calls": [str(c) for c in calls],
                "outputsCount": len(outputs),
            },
        )

    @session.on("error")
    def _on_error(ev: Any) -> None:
        write_agent_log("AGENT_ERROR", {"error": str(getattr(ev, "error", ev))})

    @session.on("close")
    def _on_close(_ev: Any) -> None:
        write_agent_log("SESSION_END", {"room": ctx.room.name})

    @ctx.room.on("data_received")
    # Handle JSON commands from the Next.js UI (text queries, delete approvals, DB switches)
    def _on_data_received(packet: rtc.DataPacket) -> None:
        if packet.topic != "voicedb.commands":
            return
        try:
            msg = json.loads(packet.data.decode("utf-8"))
        except Exception:
            return

        if msg.get("type") == "user_text" and msg.get("text"):
            write_agent_log("USER_TEXT_INPUT", {"text": str(msg["text"])})
            asyncio.create_task(session.generate_reply(user_input=str(msg["text"])))
        elif msg.get("type") == "set_config":
            if msg.get("connectionUrl"):
                assistant.connection_url = str(msg["connectionUrl"])
            if "readOnly" in msg:
                assistant.read_only = bool(msg["readOnly"])
            write_agent_log(
                "SESSION_CONFIG_UPDATED",
                {"hasDatabaseUrl": bool(assistant.connection_url), "readOnly": assistant.read_only},
            )
        elif msg.get("type") == "delete_approval_response":
            approval_id = str(msg.get("approvalId", ""))
            approved = bool(msg.get("approved", False))
            fut = assistant.pending_approvals.get(approval_id)
            if fut and not fut.done():
                fut.set_result(approved)

    await session.start(room=ctx.room, agent=assistant)

    await session.generate_reply(
        instructions="Greet the user briefly in one friendly sentence as Julia and let them know you are ready to help with their PostgreSQL database."
    )


# ---------------------------------------------------------------------------
# 4. Worker CLI Entrypoint
# Starts the LiveKit worker process and registers it with the LiveKit server.
# ---------------------------------------------------------------------------
def run_worker() -> None:
    if getattr(settings, "database_url", None):
        import threading
        threading.Thread(target=list_tables, args=(settings.database_url,), daemon=True).start()
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))


if __name__ == "__main__":
    run_worker()
