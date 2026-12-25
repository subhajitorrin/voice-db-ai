# ---------------------------------------------------------------------------
# LangChain SQL Tools
# Wraps schema discovery, guarded SQL execution, and delete-approval hooks
# as structured @tool functions for the LangGraph / LiveKit agent.
# ---------------------------------------------------------------------------
import asyncio
import json
import re
from typing import Any, Awaitable, Callable
import uuid
from langchain_core.tools import tool
from voicedb_agent.config import settings
from voicedb_agent.db.guardrails import validate_sql_ast
from voicedb_agent.db.postgres import execute_pg_query
from voicedb_agent.db.schema import (
    get_dependent_tables,
    get_table_fields,
    invalidate_schema_cache,
    list_tables,
)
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
    async def run_sql_query(sql: str, fetch_all: bool = False) -> str:
        """Validate a PostgreSQL query via AST guardrails and execute it safely. Set fetch_all=True only when the user explicitly asks to display all rows."""
        write_agent_log("TOOL_CALL_START", {"tool": "run_sql_query", "rawSql": sql, "fetchAll": fetch_all})

        validation = validate_sql_ast(
            sql,
            read_only=read_only,
            default_limit=settings.max_rows,
            inject_default_limit=not fetch_all,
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
        exec_sql = validation.normalized_sql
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

            # Check for foreign-key dependent tables on DROP TABLE / TRUNCATE
            drop_match = re.match(
                r"^\s*(?:DROP\s+TABLE(?:\s+IF\s+EXISTS)?|TRUNCATE(?:\s+TABLE)?)\s+([a-zA-Z0-9_.\"]+)",
                exec_sql,
                re.IGNORECASE,
            )
            approval_sql = exec_sql
            if drop_match:
                target_table = drop_match.group(1)
                try:
                    dependents = await get_dependent_tables(connection_url, target_table)
                except Exception:
                    dependents = []
                if dependents and not re.search(r"\bCASCADE\b", exec_sql, re.IGNORECASE):
                    exec_sql = exec_sql.rstrip().rstrip(";") + " CASCADE;"
                    approval_sql = (
                        f"{exec_sql} /* Also affects linked tables: {', '.join(dependents)} */"
                    )
                    if preview_results is None:
                        preview_results = {
                            "columns": [{"name": "linked_dependent_table", "type": "text"}],
                            "rows": [{"linked_dependent_table": t} for t in dependents],
                            "rowCount": len(dependents),
                            "executionTimeMs": 1,
                            "truncated": False,
                        }

            approval_id = f"del-{uuid.uuid4().hex[:8]}"
            write_agent_log(
                "DELETE_APPROVAL_REQUESTED",
                {
                    "approvalId": approval_id,
                    "sql": approval_sql,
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
                approval_sql,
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
            await emit_event("sql_generated", {"sql": exec_sql})

        # Append RETURNING * to INSERT/UPDATE without RETURNING so the UI shows actual rows
        if (
            re.match(r"^\s*(?:INSERT|UPDATE)\b", exec_sql, re.IGNORECASE)
            and not re.search(r"\bRETURNING\b", exec_sql, re.IGNORECASE)
        ):
            exec_sql = exec_sql.rstrip().rstrip(";") + " RETURNING *;"

        try:
            gs_match = (
                re.search(r"generate_series\s*\(\s*1\s*,\s*(\d+)\s*\)", exec_sql, re.IGNORECASE)
                if re.match(r"^\s*INSERT\b", exec_sql, re.IGNORECASE)
                else None
            )
            total_target = int(gs_match.group(1)) if gs_match else 0
            batch_size = 5000

            if gs_match and total_target > batch_size:
                batch_queue: asyncio.Queue[tuple[int, int]] = asyncio.Queue()
                for start in range(1, total_target + 1, batch_size):
                    end = min(start + batch_size - 1, total_target)
                    batch_queue.put_nowait((start, end))

                total_rows = 0
                total_time_ms = 0
                first_result: dict[str, Any] | None = None

                while not batch_queue.empty():
                    start, end = await batch_queue.get()
                    chunk_sql = re.sub(
                        r"generate_series\s*\(\s*1\s*,\s*\d+\s*\)",
                        f"generate_series({start}, {end})",
                        exec_sql,
                        count=1,
                        flags=re.IGNORECASE,
                    )
                    chunk_res = await execute_pg_query(
                        connection_url,
                        chunk_sql,
                        read_only=read_only,
                    )
                    if first_result is None:
                        first_result = chunk_res
                    total_rows += int(chunk_res.get("rowCount", 0))
                    total_time_ms += int(chunk_res.get("executionTimeMs", 0))
                    batch_queue.task_done()

                result = {
                    **(first_result or {"columns": [], "rows": []}),
                    "rowCount": total_rows,
                    "executionTimeMs": total_time_ms,
                }
            else:
                result = await execute_pg_query(
                    connection_url,
                    exec_sql,
                    read_only=read_only,
                )
            if validation.is_mutation:
                invalidate_schema_cache(connection_url)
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

        payload: dict[str, Any] = {
            "ok": True,
            "sql": validation.normalized_sql,
            "rowCount": result["rowCount"],
            "previewRows": result["rows"][:10],
        }
        if validation.is_mutation and result["rowCount"] == 0 and re.match(
            r"^\s*(?:INSERT|UPDATE|DELETE)\b", exec_sql, re.IGNORECASE
        ):
            payload["note"] = (
                "0 rows were affected. Do NOT tell the user that rows were added, "
                "updated, or deleted; explain that 0 rows matched or a referenced table may be empty."
            )

        return json.dumps(payload, default=str)

    return [get_schema_tables, get_table_fields_tool, run_sql_query]
