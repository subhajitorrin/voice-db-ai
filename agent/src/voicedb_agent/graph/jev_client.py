# ---------------------------------------------------------------------------
# Jev (TypeSafe System One) OpenRouter Decisions API Client
# Provides fast, typed Noul/Choice/Score decisions for input gating & result
# verification without generating prose.
# ---------------------------------------------------------------------------
from typing import Any
import httpx

from voicedb_agent.config import settings
from voicedb_agent.telemetry.logger import write_agent_log

OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/v1/decisions"


async def jev_decide(
    state: Any,
    questions: dict[str, dict[str, Any]],
    *,
    timeout_s: float = 5.0,
) -> dict[str, Any] | None:
    """Call OpenRouter Decisions API with Jev. Returns None if unconfigured or on error."""
    if not settings.openrouter_api_key:
        return None

    payload = {
        "model": settings.jev_model,
        "state": state,
        "questions": questions,
    }
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.post(OPENROUTER_DECISIONS_URL, json=payload, headers=headers)
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        write_agent_log("JEV_API_ERROR", {"error": str(exc)})
        return None
