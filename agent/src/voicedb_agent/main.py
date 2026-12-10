import json
import logging
from typing import Any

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

from voicedb_agent.config import settings
from voicedb_agent.graph.sql_agent import run_sql_question
from voicedb_agent.voice.events import publish_ui_event
from voicedb_agent.voice.prompts import VOICE_AGENT_INSTRUCTIONS

logger = logging.getLogger("voicedb.agent")


class VoiceDBAssistant(Agent):
    """Real-time LiveKit voice agent delegating SQL tasks to LangGraph."""

    def __init__(self, room: Any, connection_url: str, read_only: bool) -> None:
        super().__init__(instructions=VOICE_AGENT_INSTRUCTIONS)
        self._room = room
        self._connection_url = connection_url
        self._read_only = read_only

    @function_tool()
    async def query_database(self, context: RunContext, question: str) -> str:
        """Query the user's connected PostgreSQL database using natural language."""
        if not self._connection_url:
            return "No PostgreSQL connection URL is configured yet. Ask the user to connect one."

        async def emit(event_type: str, payload: dict[str, Any]) -> None:
            await publish_ui_event(self._room, event_type, payload)

        await emit("status", {"message": "Analyzing schema and running SQL..."})
        return await run_sql_question(
            question,
            self._connection_url,
            read_only=self._read_only,
            emit_event=emit,
        )


def _extract_room_config(ctx: JobContext) -> tuple[str, bool]:
    connection_url = settings.database_url
    read_only = settings.read_only_mode

    for participant in ctx.room.remote_participants.values():
        if participant.metadata:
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
    connection_url, read_only = _extract_room_config(ctx)

    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(model=settings.deepgram_model),
        llm=openai.LLM(model=settings.openai_model),
        tts=cartesia.TTS(voice=settings.cartesia_voice_id),
    )

    await session.start(
        room=ctx.room,
        agent=VoiceDBAssistant(
            room=ctx.room,
            connection_url=connection_url,
            read_only=read_only,
        ),
    )

    await session.generate_reply(
        instructions="Greet the user briefly and let them know you are ready to answer questions about their PostgreSQL database."
    )


def run_worker() -> None:
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))


if __name__ == "__main__":
    run_worker()
