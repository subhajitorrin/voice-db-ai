import asyncio
import json
import logging
from typing import Any

from livekit import rtc
from livekit.agents import (
    Agent,
    AgentSession,
    JobContext,
    RunContext,
    WorkerOptions,
    cli,
    function_tool,
)
from livekit.plugins import cartesia, deepgram, openai, silero

# Import config first so .env / ../.env are loaded into os.environ before plugin init
from voicedb_agent.config import settings
from voicedb_agent.graph.sql_agent import run_sql_question
from voicedb_agent.voice.events import publish_ui_event
from voicedb_agent.voice.prompts import VOICE_AGENT_INSTRUCTIONS

logger = logging.getLogger("voicedb.agent")


class VoiceDBAssistant(Agent):
    """Real-time LiveKit voice agent delegating SQL tasks to LangGraph."""

    def __init__(self, room: rtc.Room, connection_url: str, read_only: bool) -> None:
        super().__init__(instructions=VOICE_AGENT_INSTRUCTIONS)
        self._room = room
        self.connection_url = connection_url
        self.read_only = read_only

    @function_tool()
    async def query_database(self, context: RunContext, question: str) -> str:
        """Query the user's connected PostgreSQL database using natural language."""
        if not self.connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."

        async def emit(event_type: str, payload: dict[str, Any]) -> None:
            await publish_ui_event(self._room, event_type, payload)

        await emit("agent_state", {"state": "processing", "phase": "Checking database..."})
        return await run_sql_question(
            question,
            self.connection_url,
            read_only=self.read_only,
            emit_event=emit,
        )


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


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    participant = await ctx.wait_for_participant()
    connection_url, read_only = _extract_participant_config(participant)

    assistant = VoiceDBAssistant(
        room=ctx.room,
        connection_url=connection_url,
        read_only=read_only,
    )

    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(model=settings.deepgram_model),
        llm=openai.LLM(model=settings.openai_model),
        tts=cartesia.TTS(
            model=settings.cartesia_model,
            voice=settings.cartesia_voice_id,
        ),
        allow_interruptions=True,
    )

    @session.on("user_input_transcribed")
    def _on_user_transcribed(ev: Any) -> None:
        asyncio.create_task(
            publish_ui_event(
                ctx.room,
                "user_transcript",
                {
                    "text": getattr(ev, "transcript", ""),
                    "isFinal": bool(getattr(ev, "is_final", False)),
                },
            )
        )

    @session.on("agent_state_changed")
    def _on_agent_state(ev: Any) -> None:
        new_state = str(getattr(ev, "new_state", "listening"))
        mapped = "processing" if new_state == "thinking" else new_state
        asyncio.create_task(
            publish_ui_event(ctx.room, "agent_state", {"state": mapped})
        )

    @session.on("conversation_item_added")
    def _on_item_added(ev: Any) -> None:
        item = getattr(ev, "item", None)
        if not item:
            return
        role = str(getattr(item, "role", ""))
        text = getattr(item, "text_content", None) or ""
        if role in ("user", "assistant") and text.strip():
            asyncio.create_task(
                publish_ui_event(
                    ctx.room,
                    "conversation_message",
                    {"role": role, "text": text.strip()},
                )
            )

    @ctx.room.on("data_received")
    def _on_data_received(packet: rtc.DataPacket) -> None:
        if packet.topic != "voicedb.commands":
            return
        try:
            msg = json.loads(packet.data.decode("utf-8"))
        except Exception:
            return

        if msg.get("type") == "user_text" and msg.get("text"):
            asyncio.create_task(session.generate_reply(user_input=str(msg["text"])))
        elif msg.get("type") == "set_config":
            if msg.get("connectionUrl"):
                assistant.connection_url = str(msg["connectionUrl"])
            if "readOnly" in msg:
                assistant.read_only = bool(msg["readOnly"])

    await session.start(room=ctx.room, agent=assistant)

    await session.generate_reply(
        instructions="Greet the user briefly in one friendly sentence and let them know you are ready to answer questions about their PostgreSQL database."
    )


def run_worker() -> None:
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))


if __name__ == "__main__":
    run_worker()
