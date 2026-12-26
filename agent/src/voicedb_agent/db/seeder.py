# ---------------------------------------------------------------------------
# Background Bulk Data Seeder (PostgreSQL / psycopg3)
# Generates realistic rows in batches, respects CHECK constraints and
# existing MAX(id), avoids duplicate emails/keys with numeric suffixes,
# and reports live progress back to the LiveKit room.
# ---------------------------------------------------------------------------
import asyncio
from datetime import date, timedelta
import json
import random
import re
from typing import Any, Awaitable, Callable

from openai import AsyncOpenAI

import psycopg

from voicedb_agent.config import settings
from voicedb_agent.db.postgres import _acquire_connection, _release_connection
from voicedb_agent.telemetry.logger import write_agent_log

FIRST_NAMES = [
    "Aarav", "Maya", "Liam", "Sofia", "Sophie", "Noah", "Elena", "Rohan",
    "Olivia", "Ethan", "Ananya", "Lucas", "Chloe", "Vivaan", "Isabella", "Arjun",
]
LAST_NAMES = [
    "Sharma", "Lin", "O'Connor", "Rodriguez", "Mueller", "Patel", "Kim", "Chen",
    "Garcia", "Singh", "Brown", "Taylor", "Wilson", "Gupta", "Martinez", "Lee",
]
COMPANIES = [
    "Tech Innovations", "Green Solutions", "Global Corp", "Apex Systems",
    "CloudScale Labs", "Vertex Analytics", "BrightPath AI", "Summit Ventures",
]
COUNTRIES = ["India", "USA", "Canada", "Germany", "UK", "Singapore", "Australia", "Mexico"]
DOMAINS = ["gmail.com", "outlook.com", "company.io", "techmail.org", "work.net"]


def _parse_check_allowed_values(constraint_def: str) -> dict[str, list[str]]:
    """Extract allowed string values from CHECK (col = ANY (ARRAY[...])) or IN (...)."""
    allowed: dict[str, list[str]] = {}
    # Match: col = ANY (ARRAY['a'::text, 'b'::text]) or col IN ('a', 'b')
    m = re.search(r"\(\((\w+)\s*=\s*ANY\s*\(ARRAY\[(.*?)\]\)\)", constraint_def, re.IGNORECASE)
    if not m:
        m = re.search(r"\((\w+)\s+IN\s*\((.*?)\)\)", constraint_def, re.IGNORECASE)
    if m:
        col = m.group(1)
        vals = re.findall(r"'([^']+)'", m.group(2))
        if vals:
            allowed[col] = vals
    return allowed


def _generate_value(
    col_name: str,
    data_type: str,
    row_idx: int,
    allowed_checks: dict[str, list[str]],
    llm_pools: dict[str, list[str]] | None = None,
    max_len: int | None = None,
    fk_pools: dict[str, list[Any]] | None = None,
) -> Any:
    """Generate a realistic value for a column, appending row_idx to avoid duplicates."""
    if fk_pools and col_name in fk_pools and fk_pools[col_name]:
        return fk_pools[col_name][row_idx % len(fk_pools[col_name])]
    if col_name in allowed_checks:
        return random.choice(allowed_checks[col_name])

    low = col_name.lower()
    if llm_pools and col_name in llm_pools and llm_pools[col_name]:
        val = str(llm_pools[col_name][row_idx % len(llm_pools[col_name])])
        if "email" in low and "@" in val:
            local, dom = val.split("@", 1)
            val = f"{local}{row_idx}@{dom}"
        return val[:max_len] if max_len else val
    if "email" in low:
        fn = FIRST_NAMES[row_idx % len(FIRST_NAMES)].lower()
        ln = LAST_NAMES[(row_idx // len(FIRST_NAMES)) % len(LAST_NAMES)].lower().replace("'", "")
        dom = DOMAINS[row_idx % len(DOMAINS)]
        return f"{fn}.{ln}{row_idx}@{dom}"
    if "name" in low and "company" not in low:
        fn = FIRST_NAMES[row_idx % len(FIRST_NAMES)]
        ln = LAST_NAMES[(row_idx // len(FIRST_NAMES)) % len(LAST_NAMES)]
        return f"{fn} {ln}"
    if "company" in low or "org" in low:
        return COMPANIES[row_idx % len(COMPANIES)]
    if "country" in low:
        return COUNTRIES[row_idx % len(COUNTRIES)]
    if "phone" in low:
        return f"+1-555-{1000000 + (row_idx % 8999999)}"
    if "date" in data_type or "timestamp" in data_type or "date" in low:
        return date.today() - timedelta(days=row_idx % 730)
    if "bool" in data_type:
        return row_idx % 2 == 0
    if any(t in data_type for t in ("int", "numeric", "double", "real", "decimal")):
        return (row_idx % 1000) + 1
    return f"{col_name}_{row_idx}"


async def seed_table_in_batches(
    connection_url: str,
    table_name: str,
    count: int,
    *,
    batch_size: int = 25,
    on_progress: Callable[[int, int], Awaitable[None]] | None = None,
    cancel_event: asyncio.Event | None = None,
) -> int:
    """Insert `count` realistic rows into `table_name` in batches without blocking."""
    safe_table = re.sub(r"[^a-zA-Z0-9_]", "", table_name)

    def _inspect_and_seed() -> tuple[list[dict[str, Any]], dict[str, list[str]], dict[str, list[Any]], int]:
        conn = _acquire_connection(connection_url)
        try:
            with conn.cursor() as cur:
                # 1. Inspect columns
                cur.execute(
                    """
                    SELECT column_name, data_type, is_nullable, column_default, character_maximum_length
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = %s
                    ORDER BY ordinal_position
                    """,
                    (safe_table,),
                )
                cols = []
                for r in cur.fetchall():
                    vals = list(r.values()) if isinstance(r, dict) else r
                    cols.append(
                        {
                            "name": vals[0],
                            "type": vals[1],
                            "nullable": vals[2] == "YES",
                            "default": vals[3],
                            "max_len": vals[4],
                        }
                    )

                # 2. Inspect CHECK constraints (e.g. customers_tier_check)
                cur.execute(
                    """
                    SELECT pg_get_constraintdef(c.oid)
                    FROM pg_constraint c
                    JOIN pg_class t ON c.conrelid = t.oid
                    WHERE t.relname = %s AND c.contype = 'c'
                    """,
                    (safe_table,),
                )
                allowed_checks: dict[str, list[str]] = {}
                for r in cur.fetchall():
                    cdef = list(r.values())[0] if isinstance(r, dict) else r[0]
                    allowed_checks.update(_parse_check_allowed_values(cdef))

                # 3. Inspect FOREIGN KEY constraints and fetch real parent IDs
                cur.execute(
                    """
                    SELECT a.attname AS col_name, ft.relname AS ref_table, fa.attname AS ref_col
                    FROM pg_constraint c
                    JOIN pg_class t ON c.conrelid = t.oid
                    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
                    JOIN pg_class ft ON c.confrelid = ft.oid
                    JOIN pg_attribute fa ON fa.attrelid = ft.oid AND fa.attnum = ANY(c.confkey)
                    WHERE t.relname = %s AND c.contype = 'f'
                    """,
                    (safe_table,),
                )
                fk_pools: dict[str, list[Any]] = {}
                for r in cur.fetchall():
                    vals = list(r.values()) if isinstance(r, dict) else r
                    if len(vals) < 3:
                        continue
                    col_n, ref_tbl, ref_col = vals[0], vals[1], vals[2]
                    cur.execute(f"SELECT {ref_col} FROM {ref_tbl} LIMIT 500")
                    ids = [list(x.values())[0] if isinstance(x, dict) else x[0] for x in cur.fetchall()]
                    if not ids:
                        raise ValueError(
                            f"Table '{safe_table}' depends on '{ref_tbl}' ({col_n} -> {ref_tbl}.{ref_col}), which currently has 0 rows. Please seed '{ref_tbl}' first."
                        )
                    fk_pools[col_n] = ids

                # 4. Find current MAX(id) if an 'id' column exists
                start_id = 1
                if any(c["name"] == "id" for c in cols):
                    cur.execute(f"SELECT COALESCE(MAX(id), 0) + 1 FROM {safe_table}")
                    row = cur.fetchone()
                    start_id = int(list(row.values())[0] if isinstance(row, dict) else row[0])

                return cols, allowed_checks, fk_pools, start_id
        finally:
            _release_connection(connection_url, conn)

    write_agent_log("SEED_STEP", {"stage": "inspect_start", "table": safe_table, "count": count})
    cols, allowed_checks, fk_pools, start_id = await asyncio.to_thread(_inspect_and_seed)
    write_agent_log("SEED_STEP", {"stage": "inspect_done", "table": safe_table, "cols": len(cols), "start_id": start_id})
    if not cols:
        raise ValueError(f"Table '{safe_table}' not found in public schema.")

    insert_cols = [c for c in cols if not (c["default"] and "nextval" in str(c["default"]))]

    # Ask gpt-4o-mini once for ~15 realistic sample values per text column for ANY table
    llm_pools: dict[str, list[str]] = {}
    text_cols = [
        c["name"]
        for c in insert_cols
        if c["name"] != "id"
        and c["name"] not in allowed_checks
        and any(t in c["type"] for t in ("char", "text", "varchar"))
    ]
    if text_cols and settings.openrouter_api_key:
        try:
            client = AsyncOpenAI(
                api_key=settings.openrouter_api_key,
                base_url=settings.openrouter_base_url,
                timeout=8.0,
            )
            resp = await client.chat.completions.create(
                model=settings.openai_model,
                response_format={"type": "json_object"},
                temperature=0.7,
                messages=[
                    {
                        "role": "system",
                        "content": "Return a JSON object mapping each column name to an array of 15 realistic, diverse sample string values for the given PostgreSQL table.",
                    },
                    {
                        "role": "user",
                        "content": f"Table: {safe_table}\nColumns: {', '.join(text_cols)}",
                    },
                ],
            )
            parsed = json.loads(resp.choices[0].message.content or "{}")
            if isinstance(parsed, dict):
                llm_pools = {k: v for k, v in parsed.items() if isinstance(v, list) and v}
        except Exception:
            llm_pools = {}

    col_names = ", ".join(c["name"] for c in insert_cols)
    copy_sql = f"COPY {safe_table} ({col_names}) FROM STDIN"

    inserted = 0
    conn = await asyncio.to_thread(_acquire_connection, connection_url)
    try:
        while inserted < count:
            if cancel_event and cancel_event.is_set():
                # Revert rows inserted by this cancelled job
                def _revert() -> None:
                    with conn.cursor() as cur:
                        if any(c["name"] == "id" for c in cols):
                            cur.execute(f"DELETE FROM {safe_table} WHERE id >= %s", (start_id,))
                    conn.commit()
                await asyncio.to_thread(_revert)
                return inserted
            current_batch = min(batch_size, count - inserted)
            rows = []
            for i in range(current_batch):
                idx = start_id + inserted + i
                row = []
                for c in insert_cols:
                    if c["name"] == "id":
                        row.append(idx)
                    else:
                        val = _generate_value(c["name"], c["type"], idx, allowed_checks, llm_pools, c.get("max_len"), fk_pools)
                        if isinstance(val, str) and c.get("max_len"):
                            val = val[: c["max_len"]]
                        row.append(val)
                rows.append(tuple(row))

            def _exec_batch(batch_rows: list[tuple[Any, ...]]) -> None:
                try:
                    with conn.cursor() as cur:
                        with cur.copy(copy_sql) as copy:
                            for r in batch_rows:
                                copy.write_row(r)
                    conn.commit()
                except psycopg.errors.UniqueViolation:
                    conn.rollback()
                    with conn.cursor() as cur:
                        next_id = 1
                        if any(c["name"] == "id" for c in cols):
                            cur.execute(f"SELECT COALESCE(MAX(id), 0) + 1 FROM {safe_table}")
                            row = cur.fetchone()
                            next_id = int(list(row.values())[0] if isinstance(row, dict) else row[0])
                        healed_rows = []
                        for offset in range(len(batch_rows)):
                            new_idx = next_id + offset
                            healed_row = []
                            for c in insert_cols:
                                if c["name"] == "id":
                                    healed_row.append(new_idx)
                                else:
                                    val = _generate_value(c["name"], c["type"], new_idx, allowed_checks, llm_pools, c.get("max_len"), fk_pools)
                                    if isinstance(val, str) and c.get("max_len"):
                                        val = val[: c["max_len"]]
                                    healed_row.append(val)
                            healed_rows.append(tuple(healed_row))
                        with cur.copy(copy_sql) as copy:
                            for r in healed_rows:
                                copy.write_row(r)
                    conn.commit()

            await asyncio.to_thread(_exec_batch, rows)
            inserted += current_batch
            write_agent_log("SEED_STEP", {"stage": "batch_done", "table": safe_table, "inserted": inserted, "total": count})
            if on_progress:
                await on_progress(inserted, count)
    finally:
        await asyncio.to_thread(_release_connection, connection_url, conn)

    write_agent_log("SEED_COMPLETE", {"table": safe_table, "inserted": inserted})
    return inserted
