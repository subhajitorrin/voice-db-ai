import json
from typing import Any, Awaitable, Callable
import uuid
from langchain_core.tools import tool
from voicedb_agent.config import settings
from voicedb_agent.db.guardrails import validate_sql_ast
from voicedb_agent.db.postgres import execute_pg_query
from voicedb_agent.db.schema import get_table_fields, list_tables
from voicedb_agent.telemetry.logger import write_agent_log


EventEmitter = Callable[[str, dict[str, Any]], Awaitable[None]]
ApprovalRequester = Callable[[str, str, dict[str, Any] | None], Awaitable[bool]]


def build_sql_tools(
    connection_url: str,
    *,
    read_only: bool = True,
    emit_event: EventEmitter | None = None,
    request_delete_approval: ApprovalRequester | None = None,
):
    """Create session-scoped LangChain tools bound to the user's PostgreSQL URL."""

    @tool
    async def get_schema_tables() -> str:
        """List all available PostgreSQL tables and their approximate row counts."""
        write_agent_log("TOOL_CALL_START", {"tool": "get_schema_tables"})
        try:
            tables = await list_tables(connection_url)
            write_agent_log(
                "TOOL_CALL_RESULT",
                {
                    "tool": "get_schema_tables",
                    "tableCount": len(tables),
                    "tables": [f"{t.get('schema')}.{t.get('name')}" for t in tables],
                },
            )
            return json.dumps(tables, default=str)
        except Exception as exc:
            write_agent_log("TOOL_CALL_ERROR", {"tool": "get_schema_tables", "error": str(exc)})
            return json.dumps({"ok": False, "error": str(exc)})

    @tool
    async def get_table_fields_tool(table_names: list[str]) -> str:
        """Get column names, data types, and foreign-key relationships for specific tables."""
        write_agent_log(
            "TOOL_CALL_START", {"tool": "get_table_fields_tool", "table_names": table_names}
        )
        try:
            fields = await get_table_fields(connection_url, table_names)
            write_agent_log(
                "TOOL_CALL_RESULT",
                {"tool": "get_table_fields_tool", "tableCount": len(fields), "fields": fields},
            )
            return json.dumps(fields, default=str)
        except Exception as exc:
            write_agent_log(
                "TOOL_CALL_ERROR", {"tool": "get_table_fields_tool", "error": str(exc)}
            )
            return json.dumps({"ok": False, "error": str(exc)})

    @tool
    async def run_sql_query(sql: str) -> str:
        """Validate a PostgreSQL query via AST guardrails and execute it safely."""
        write_agent_log("TOOL_CALL_START", {"tool": "run_sql_query", "rawSql": sql})

        validation = validate_sql_ast(
            sql,
            read_only=read_only,
            default_limit=settings.max_rows,
        )
        write_agent_log(
            "SQL_VALIDATION",
            {
                "allowed": validation.allowed,
                "isMutation": validation.is_mutation,
                "isDestructive": validation.is_destructive,
                "normalizedSql": validation.normalized_sql,
                "previewSql": validation.preview_sql,
                "reason": validation.reason,
            },
        )

        if not validation.allowed:
            if emit_event:
                await emit_event(
                    "mutation_blocked" if validation.is_mutation else "sql_error",
                    {"sql": sql, "reason": validation.reason},
                )
            return json.dumps({"ok": False, "error": validation.reason})

        # Destructive operation (DELETE / DROP / TRUNCATE) -> preview & require human approval
        if validation.is_destructive:
            preview_results: dict[str, Any] | None = None
            if validation.preview_sql:
                try:
                    preview_results = await execute_pg_query(
                        connection_url,
                        validation.preview_sql,
                        read_only=True,
                    )
                except Exception as exc:
                    write_agent_log(
                        "DELETE_PREVIEW_ERROR",
                        {"previewSql": validation.preview_sql, "error": str(exc)},
                    )

            approval_id = f"del-{uuid.uuid4().hex[:8]}"
            write_agent_log(
                "DELETE_APPROVAL_REQUESTED",
                {
                    "approvalId": approval_id,
                    "sql": validation.normalized_sql,
                    "previewRowCount": (preview_results or {}).get("rowCount", 0),
                },
            )

            if request_delete_approval is None:
                return json.dumps(
                    {
                        "ok": False,
                        "error": "Deletion requires interactive human approval on the UI.",
                    }
                )

            approved = await request_delete_approval(
                approval_id,
                validation.normalized_sql,
                preview_results,
            )
            if not approved:
                write_agent_log(
                    "DELETE_REJECTED",
                    {"approvalId": approval_id, "sql": validation.normalized_sql},
                )
                return json.dumps(
                    {
                        "ok": False,
                        "error": "The user cancelled the deletion in the approval prompt.",
                    }
                )

            write_agent_log(
                "DELETE_APPROVED",
                {"approvalId": approval_id, "sql": validation.normalized_sql},
            )

        if emit_event:
            await emit_event("sql_generated", {"sql": validation.normalized_sql})

        try:
            result = await execute_pg_query(
                connection_url,
                validation.normalized_sql,
                read_only=read_only,
            )
        except Exception as exc:
            write_agent_log(
                "TOOL_CALL_ERROR",
                {"tool": "run_sql_query", "sql": validation.normalized_sql, "error": str(exc)},
            )
            if emit_event:
                await emit_event(
                    "sql_error", {"sql": validation.normalized_sql, "reason": str(exc)}
                )
            return json.dumps({"ok": False, "error": str(exc)})

        write_agent_log(
            "TOOL_CALL_RESULT",
            {
                "tool": "run_sql_query",
                "sql": validation.normalized_sql,
                "rowCount": result["rowCount"],
                "executionTimeMs": result["executionTimeMs"],
                "columns": result["columns"],
                "rowsPreview": result["rows"][:10],
            },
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
