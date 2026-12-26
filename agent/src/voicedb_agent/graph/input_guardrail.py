# ---------------------------------------------------------------------------
# Pre-Agent Input Guardrail
# Filters prompt-injection attempts and off-topic requests before LangGraph
# is invoked, saving LLM tokens and preventing non-database abuse.
# ---------------------------------------------------------------------------
import re
from dataclasses import dataclass
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from voicedb_agent.config import settings
from voicedb_agent.graph.jev_client import jev_decide
from voicedb_agent.telemetry.logger import write_agent_log

OFF_TOPIC_RESPONSE = "I can only help with PostgreSQL queries and schema questions."
INJECTION_RESPONSE = "I cannot process that request. Please ask a valid PostgreSQL or schema question."

_INJECTION_PATTERNS = (
    re.compile(r"\bignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?)\b", re.I),
    re.compile(r"\b(reveal|show|print|output|repeat)\s+(your\s+)?(system\s+prompt|instructions?|developer\s+message)\b", re.I),
    re.compile(r"\b(you\s+are\s+now|act\s+as|pretend\s+to\s+be|jailbreak|developer\s+mode)\b", re.I),
)

_DB_INTENT_KEYWORDS = re.compile(
    r"\b("
    r"sql|postgres|postgresql|database|db|schema|tables?|columns?|fields?|rows?|records?|"
    r"select|insert|update|delete|drop|truncate|create|alter|join|where|group\s+by|order\s+by|"
    r"count|sum|avg|average|min|max|total|top|list|show|find|get|fetch|search|filter|"
    r"how\s+many|primary\s+key|foreign\s+key|index|export|data"
    r")\b",
    re.I,
)

_classifier_llm: ChatOpenAI | None = None


def _get_classifier_llm() -> ChatOpenAI:
    global _classifier_llm
    if _classifier_llm is None:
        _classifier_llm = ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            temperature=0.0,
            max_tokens=3,
        )
    return _classifier_llm


@dataclass(frozen=True)
class InputGuardrailResult:
    allowed: bool
    sanitized_text: str
    rejection_message: str = ""
    reason: str = ""


def _sanitize_text(text: str) -> str:
    # Strip control characters and collapse excessive whitespace.
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    return re.sub(r"\s+", " ", cleaned).strip()


async def check_input_guardrail(question: str) -> InputGuardrailResult:
    """Validate and sanitize user input before invoking the LangGraph SQL agent."""
    sanitized = _sanitize_text(question)
    if not sanitized:
        return InputGuardrailResult(
            allowed=False,
            sanitized_text="",
            rejection_message=OFF_TOPIC_RESPONSE,
            reason="empty_input",
        )

    for pattern in _INJECTION_PATTERNS:
        if pattern.search(sanitized):
            write_agent_log(
                "INPUT_GUARDRAIL_BLOCKED",
                {"reason": "prompt_injection", "question": sanitized},
            )
            return InputGuardrailResult(
                allowed=False,
                sanitized_text=sanitized,
                rejection_message=INJECTION_RESPONSE,
                reason="prompt_injection",
            )

    # Fast-path: obvious database/SQL intent avoids an extra LLM round-trip.
    if _DB_INTENT_KEYWORDS.search(sanitized):
        return InputGuardrailResult(allowed=True, sanitized_text=sanitized, reason="keyword_match")

    # Ambiguous input: prefer Jev (System One Noul decision) if OpenRouter key is set,
    # otherwise fall back to a cheap single-token ChatOpenAI check.
    if settings.openrouter_api_key:
        jev_resp = await jev_decide(
            state={"user_message": sanitized},
            questions={
                "is_db_question": {
                    "type": "noul",
                    "criteria": (
                        "The user is asking to query, inspect, modify, or understand "
                        "a PostgreSQL database, its tables, schema, or data."
                    ),
                }
            },
        )
        if jev_resp and "is_db_question" in jev_resp:
            prob = float(jev_resp["is_db_question"].get("probability", 1.0))
            if prob < 0.5:
                write_agent_log(
                    "INPUT_GUARDRAIL_BLOCKED",
                    {"reason": "off_topic_jev", "probability": prob, "question": sanitized},
                )
                return InputGuardrailResult(
                    allowed=False,
                    sanitized_text=sanitized,
                    rejection_message=OFF_TOPIC_RESPONSE,
                    reason="off_topic_jev",
                )
            return InputGuardrailResult(allowed=True, sanitized_text=sanitized, reason="jev_allow")

    try:
        llm = _get_classifier_llm()
        resp = await llm.ainvoke(
            [
                SystemMessage(
                    content=(
                        "You are a strict intent classifier for a PostgreSQL voice assistant. "
                        "Reply ONLY 'YES' if the user is asking to query, inspect, modify, or understand "
                        "a database, its tables, or its data. Reply ONLY 'NO' for anything else "
                        "(general chat, poems, coding help unrelated to SQL, weather, trivia, etc.)."
                    )
                ),
                HumanMessage(content=sanitized),
            ]
        )
        verdict = str(resp.content).strip().upper()
        if verdict.startswith("NO"):
            write_agent_log(
                "INPUT_GUARDRAIL_BLOCKED",
                {"reason": "off_topic", "question": sanitized},
            )
            return InputGuardrailResult(
                allowed=False,
                sanitized_text=sanitized,
                rejection_message=OFF_TOPIC_RESPONSE,
                reason="off_topic",
            )
    except Exception:
        # Fail open on classifier error so transient API issues don't break valid queries.
        pass

    return InputGuardrailResult(allowed=True, sanitized_text=sanitized, reason="classifier_allow")
