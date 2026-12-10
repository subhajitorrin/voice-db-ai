from typing import Any
from voicedb_agent.db.postgres import execute_pg_query


async def list_tables(connection_url: str) -> list[dict[str, Any]]:
    """Return all user table names and approximate row counts."""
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
    return res["rows"]


async def get_table_fields(connection_url: str, table_names: list[str]) -> list[dict[str, Any]]:
    """Return columns, types, and foreign-key relations for specific tables."""
    if not table_names:
        return []

    safe_names = ", ".join(
        "'" + name.replace("'", "''").split(".")[-1] + "'" for name in table_names[:10]
    )

    cols_sql = f"""
    SELECT
        c.table_schema,
        c.table_name,
        c.column_name,
        c.data_type,
        c.is_nullable
    FROM information_schema.columns c
    WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
      AND c.table_name IN ({safe_names})
    ORDER BY c.table_schema, c.table_name, c.ordinal_position;
    """

    fk_sql = f"""
    SELECT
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
      AND tc.table_name IN ({safe_names});
    """

    cols_res = await execute_pg_query(connection_url, cols_sql, read_only=True)
    fk_res = await execute_pg_query(connection_url, fk_sql, read_only=True)

    fk_lookup = {
        (fk["table_name"], fk["column_name"]): f"{fk['references_table']}.{fk['references_column']}"
        for fk in fk_res["rows"]
    }

    grouped: dict[str, dict[str, Any]] = {}
    for col in cols_res["rows"]:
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
        fk_target = fk_lookup.get((col["table_name"], col["column_name"]))
        if fk_target:
            col_info["foreign_key"] = fk_target
        entry["columns"].append(col_info)

    return list(grouped.values())
