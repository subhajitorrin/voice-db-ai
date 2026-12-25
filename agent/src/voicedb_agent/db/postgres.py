# ---------------------------------------------------------------------------
# PostgreSQL Runner (Python / psycopg3)
# Executes AST-validated SQL with connection pooling, statement_timeout,
# and SET TRANSACTION READ ONLY enforcement.
# ---------------------------------------------------------------------------
import asyncio
from datetime import date, datetime
from decimal import Decimal
from queue import Empty, Full, LifoQueue
import threading
import time
from typing import Any
import psycopg
from psycopg.rows import dict_row

_POOL_MAX_SIZE = 4
_pools_lock = threading.Lock()
_pools: dict[str, LifoQueue[psycopg.Connection[Any]]] = {}


def _get_pool(connection_url: str) -> LifoQueue[psycopg.Connection[Any]]:
    with _pools_lock:
        pool = _pools.get(connection_url)
        if pool is None:
            pool = LifoQueue(maxsize=_POOL_MAX_SIZE)
            _pools[connection_url] = pool
        return pool


def _acquire_connection(connection_url: str) -> psycopg.Connection[Any]:
    pool = _get_pool(connection_url)
    while True:
        try:
            conn = pool.get_nowait()
        except Empty:
            return psycopg.connect(
                connection_url,
                connect_timeout=8,
                row_factory=dict_row,
            )

        if conn.closed:
            continue
        try:
            # Ensure clean idle state before reusing
            if conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE:
                conn.rollback()
            return conn
        except Exception:
            try:
                conn.close()
            except Exception:
                pass


def _release_connection(connection_url: str, conn: psycopg.Connection[Any]) -> None:
    if conn.closed:
        return
    try:
        if conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE:
            conn.rollback()
        _get_pool(connection_url).put_nowait(conn)
    except Full:
        try:
            conn.close()
        except Exception:
            pass
    except Exception:
        try:
            conn.close()
        except Exception:
            pass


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

    conn = _acquire_connection(connection_url)
    try:
        with conn.cursor() as cur:
            cur.execute(f"SET LOCAL statement_timeout = {int(statement_timeout_ms)};")
            if read_only:
                cur.execute("SET TRANSACTION READ ONLY;")

            cur.execute(sql)

            _PG_OID_TYPES = {
                16: "boolean",
                20: "bigint",
                21: "smallint",
                23: "integer",
                25: "text",
                114: "json",
                700: "real",
                701: "double precision",
                1042: "char",
                1043: "varchar",
                1082: "date",
                1083: "time",
                1114: "timestamp",
                1184: "timestamptz",
                1700: "numeric",
                2950: "uuid",
                3802: "jsonb",
            }
            has_rows = cur.description is not None
            columns = (
                [
                    {
                        "name": desc.name,
                        "type": _PG_OID_TYPES.get(desc.type_code, str(desc.type_code)),
                    }
                    for desc in cur.description
                ]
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
    except Exception:
        try:
            conn.rollback()
        except Exception:
            pass
        raise
    finally:
        _release_connection(connection_url, conn)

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
