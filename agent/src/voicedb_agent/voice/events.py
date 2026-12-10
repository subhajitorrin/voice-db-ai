import json
from typing import Any


async def publish_ui_event(room: Any, event_type: str, payload: dict[str, Any]) -> None:
    """Send structured SQL and query result payloads over the LiveKit Data Channel."""
    if room is None or getattr(room, "local_participant", None) is None:
        return

    envelope = json.dumps({"type": event_type, **payload}, default=str).encode("utf-8")
    await room.local_participant.publish_data(
        envelope,
        reliable=True,
        topic="voicedb.events",
    )
