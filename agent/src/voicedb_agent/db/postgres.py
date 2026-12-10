import asyncio
from datetime import date, datetime
from decimal import Decimal
import time
from typing import Any
import psycopg
from psycopg.rows import dict_row


def _serialize_value(val: Any) -> Any:
    if isinstance(val, (datetime, date)):
        return val.isoformat()
    if isinstance(val, Decimal):
        return float(val)
    if isinstance(val, (bytes, bytearray)):
        return val.decode("utf-8", errors="replace")
    return val


def _execute_sync(
    connection_url: str,
    sql: str,
    *,
    read_only: bool,
    statement_timeout_ms: int,
) -> dict[str, Any]:
    start = time.perf_counter()

    with psycopg.connect(
        connection_url,
        connect_timeout=8,
        row_factory=dict_row,
    ) as conn:
        with conn.cursor() as cur:
            cur.execute(f"SET LOCAL statement_timeout = {int(statement_timeout_ms)};")
            if read_only:
                cur.execute("SET TRANSACTION READ ONLY;")

            cur.execute(sql)

            has_rows = cur.description is not None
            columns = (
                [{"name": desc.name, "type": str(desc.type_code)} for desc in cur.description]
                if has_rows and cur.description
                else [
                    {"name": "status", "type": "text"},
                    {"name": "affected_rows", "type": "integer"},
                ]
            )

            if has_rows:
                raw_rows = cur.fetchall()
                rows = [
                    {k: _serialize_value(v) for k, v in row.items()}
                    for row in raw_rows[:100]
                ]
                row_count = len(raw_rows)
                truncated = len(raw_rows) > 100
            else:
                affected = cur.rowcount if cur.rowcount is not None and cur.rowcount >= 0 else 0
                raw_status = (cur.statusmessage or "OK").strip()
                cmd = raw_status.split()[0].upper() if raw_status else "OK"
                rows = [
                    {
                        "action": cmd,
                        "status": raw_status,
                        "affected_rows": affected,
                    }
                ]
                columns = [
                    {"name": "action", "type": "text"},
                    {"name": "status", "type": "text"},
                    {"name": "affected_rows", "type": "integer"},
                ]
                row_count = 1
                truncated = False

        conn.commit()

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
    return {
        "columns": columns,
        "rows": rows,
        "rowCount": row_count,
        "executionTimeMs": elapsed_ms,
        "truncated": truncated,
    }


async def execute_pg_query(
    connection_url: str,
    sql: str,
    *,
    read_only: bool = True,
    statement_timeout_ms: int = 12000,
) -> dict[str, Any]:
    """Execute a SQL statement in a worker thread (compatible with Windows ProactorEventLoop)."""
    return await asyncio.to_thread(
        _execute_sync,
        connection_url,
        sql,
        read_only=read_only,
        statement_timeout_ms=statement_timeout_ms,
    )
