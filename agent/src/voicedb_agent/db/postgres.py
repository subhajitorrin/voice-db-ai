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


async def execute_pg_query(
    connection_url: str,
    sql: str,
    *,
    read_only: bool = True,
    statement_timeout_ms: int = 12000,
) -> dict[str, Any]:
    """Execute a SQL statement asynchronously against PostgreSQL."""
    start = time.perf_counter()

    async with await psycopg.AsyncConnection.connect(
        connection_url,
        connect_timeout=8,
        row_factory=dict_row,
    ) as conn:
        async with conn.cursor() as cur:
            await cur.execute(f"SET LOCAL statement_timeout = {int(statement_timeout_ms)};")
            if read_only:
                await cur.execute("SET TRANSACTION READ ONLY;")

            await cur.execute(sql)

            columns = [
                {"name": desc.name, "type": str(desc.type_code)}
                for desc in (cur.description or [])
            ]
            raw_rows = await cur.fetchall() if cur.description else []
            rows = [
                {k: _serialize_value(v) for k, v in row.items()}
                for row in raw_rows[:100]
            ]

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
    return {
        "columns": columns,
        "rows": rows,
        "rowCount": len(raw_rows) if cur.description else 0,
        "executionTimeMs": elapsed_ms,
        "truncated": len(raw_rows) > 100,
    }
