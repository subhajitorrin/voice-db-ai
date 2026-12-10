import json
from typing import Any, Awaitable, Callable
from langchain_core.tools import tool
from voicedb_agent.config import settings
from voicedb_agent.db.guardrails import validate_sql_ast
from voicedb_agent.db.postgres import execute_pg_query
from voicedb_agent.db.schema import get_table_fields, list_tables


EventEmitter = Callable[[str, dict[str, Any]], Awaitable[None]]


def build_sql_tools(
    connection_url: str,
    *,
    read_only: bool = True,
    emit_event: EventEmitter | None = None,
):
    """Create session-scoped LangChain tools bound to the user's PostgreSQL URL."""

    @tool
    async def get_schema_tables() -> str:
        """List all available PostgreSQL tables and their approximate row counts."""
        tables = await list_tables(connection_url)
        return json.dumps(tables, default=str)

    @tool
    async def get_table_fields_tool(table_names: list[str]) -> str:
        """Get column names, data types, and foreign-key relationships for specific tables."""
        fields = await get_table_fields(connection_url, table_names)
        return json.dumps(fields, default=str)

    @tool
    async def run_sql_query(sql: str) -> str:
        """Validate a PostgreSQL query via AST guardrails and execute it safely."""
        validation = validate_sql_ast(
            sql,
            read_only=read_only,
            default_limit=settings.max_rows,
        )
        if not validation.allowed:
            if emit_event:
                await emit_event(
                    "mutation_blocked" if validation.is_mutation else "sql_error",
                    {"sql": sql, "reason": validation.reason},
                )
            return json.dumps({"ok": False, "error": validation.reason})

        if emit_event:
            await emit_event("sql_generated", {"sql": validation.normalized_sql})

        result = await execute_pg_query(
            connection_url,
            validation.normalized_sql,
            read_only=read_only,
        )

        if emit_event:
            await emit_event(
                "query_results",
                {"sql": validation.normalized_sql, "results": result},
            )

        return json.dumps(
            {
                "ok": True,
                "sql": validation.normalized_sql,
                "rowCount": result["rowCount"],
                "previewRows": result["rows"][:10],
            },
            default=str,
        )

    return [get_schema_tables, get_table_fields_tool, run_sql_query]
