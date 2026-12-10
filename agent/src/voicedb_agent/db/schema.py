import time
from typing import Any
from voicedb_agent.db.postgres import execute_pg_query

_SCHEMA_CACHE_TTL_SECONDS = 300.0
_tables_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_fields_cache: dict[tuple[str, tuple[str, ...]], tuple[float, list[dict[str, Any]]]] = {}


async def list_tables(connection_url: str) -> list[dict[str, Any]]:
    """Return all user table names and approximate row counts (cached)."""
    now = time.monotonic()
    cached = _tables_cache.get(connection_url)
    if cached is not None and (now - cached[0]) < _SCHEMA_CACHE_TTL_SECONDS:
        return cached[1]

    sql = """
    SELECT
        t.table_schema AS schema,
        t.table_name AS name,
        COALESCE(c.reltuples, 0)::bigint AS approx_rows
    FROM information_schema.tables t
    LEFT JOIN pg_namespace n ON n.nspname = t.table_schema
    LEFT JOIN pg_class c ON c.relname = t.table_name AND c.relnamespace = n.oid
    WHERE t.table_schema NOT IN ('pg_catalog', 'information_schema')
      AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_schema, t.table_name;
    """
    res = await execute_pg_query(connection_url, sql, read_only=True)
    _tables_cache[connection_url] = (now, res["rows"])
    return res["rows"]


async def get_table_fields(connection_url: str, table_names: list[str]) -> list[dict[str, Any]]:
    """Return columns, types, and foreign-key relations for specific tables in a single query (cached)."""
    if not table_names:
        return []

    normalized_names = tuple(sorted({name.split(".")[-1] for name in table_names[:10]}))
    cache_key = (connection_url, normalized_names)
    now = time.monotonic()
    cached = _fields_cache.get(cache_key)
    if cached is not None and (now - cached[0]) < _SCHEMA_CACHE_TTL_SECONDS:
        return cached[1]

    safe_names = ", ".join("'" + name.replace("'", "''") + "'" for name in normalized_names)

    combined_sql = f"""
    WITH fk AS (
        SELECT
            tc.table_schema,
            tc.table_name,
            kcu.column_name,
            ccu.table_name AS references_table,
            ccu.column_name AS references_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = tc.constraint_name
         AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_name IN ({safe_names})
    )
    SELECT
        c.table_schema,
        c.table_name,
        c.column_name,
        c.data_type,
        c.is_nullable,
        fk.references_table,
        fk.references_column
    FROM information_schema.columns c
    LEFT JOIN fk
      ON fk.table_schema = c.table_schema
     AND fk.table_name = c.table_name
     AND fk.column_name = c.column_name
    WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
      AND c.table_name IN ({safe_names})
    ORDER BY c.table_schema, c.table_name, c.ordinal_position;
    """

    res = await execute_pg_query(connection_url, combined_sql, read_only=True)

    grouped: dict[str, dict[str, Any]] = {}
    for col in res["rows"]:
        tkey = f"{col['table_schema']}.{col['table_name']}"
        entry = grouped.setdefault(
            tkey,
            {"schema": col["table_schema"], "table": col["table_name"], "columns": []},
        )
        col_info: dict[str, Any] = {
            "name": col["column_name"],
            "type": col["data_type"],
            "nullable": col["is_nullable"] == "YES",
        }
        if col.get("references_table") and col.get("references_column"):
            col_info["foreign_key"] = f"{col['references_table']}.{col['references_column']}"
        entry["columns"].append(col_info)

    result = list(grouped.values())
    _fields_cache[cache_key] = (now, result)
    return result


def invalidate_schema_cache(connection_url: str) -> None:
    """Clear cached table and field metadata for a connection after DDL changes."""
    _tables_cache.pop(connection_url, None)
    for key in [k for k in _fields_cache if k[0] == connection_url]:
        _fields_cache.pop(key, None)


async def get_dependent_tables(connection_url: str, table_name: str) -> list[str]:
    """Return tables that have foreign-key constraints referencing `table_name`."""
    clean_name = table_name.strip().strip('"').split(".")[-1].replace("'", "''")
    if not clean_name:
        return []

    sql = f"""
    SELECT DISTINCT tc.table_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
     AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND ccu.table_name = '{clean_name}'
      AND tc.table_name <> '{clean_name}'
    ORDER BY tc.table_name;
    """
    res = await execute_pg_query(connection_url, sql, read_only=True)
    return [row["table_name"] for row in res["rows"] if row.get("table_name")]
