import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-server';
import type { ColumnDefinition, SSLMode, TableSchema } from '@/types';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
    };
    const connectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');

    if (!connectionUrl) {
      return NextResponse.json({ error: 'Connection URL is required.' }, { status: 400 });
    }

    const pool = getPgPool(connectionUrl, body.sslMode);

    const [tablesRes, colsRes, pkRes, fkRes] = await Promise.all([
      pool.query<{
        table_schema: string;
        table_name: string;
        approx_rows: string;
        size_mb: string;
      }>(`
        SELECT
          t.table_schema,
          t.table_name,
          COALESCE(c.reltuples, 0)::bigint::text AS approx_rows,
          ROUND(COALESCE(pg_total_relation_size(c.oid), 0) / 1048576.0, 2)::text AS size_mb
        FROM information_schema.tables t
        LEFT JOIN pg_namespace n ON n.nspname = t.table_schema
        LEFT JOIN pg_class c ON c.relname = t.table_name AND c.relnamespace = n.oid
        WHERE t.table_schema NOT IN ('pg_catalog', 'information_schema')
          AND t.table_type = 'BASE TABLE'
        ORDER BY t.table_schema, t.table_name
      `),
      pool.query<{
        table_schema: string;
        table_name: string;
        column_name: string;
        data_type: string;
        is_nullable: string;
        column_default: string | null;
      }>(`
        SELECT
          table_schema,
          table_name,
          column_name,
          data_type,
          is_nullable,
          column_default
        FROM information_schema.columns
        WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY table_schema, table_name, ordinal_position
      `),
      pool.query<{
        table_schema: string;
        table_name: string;
        column_name: string;
      }>(`
        SELECT
          tc.table_schema,
          tc.table_name,
          kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema NOT IN ('pg_catalog', 'information_schema')
      `),
      pool.query<{
        table_schema: string;
        table_name: string;
        column_name: string;
        ref_table: string;
        ref_column: string;
      }>(`
        SELECT
          tc.table_schema,
          tc.table_name,
          kcu.column_name,
          ccu.table_name AS ref_table,
          ccu.column_name AS ref_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = tc.constraint_name
         AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_schema NOT IN ('pg_catalog', 'information_schema')
      `),
    ]);

    const pkSet = new Set(pkRes.rows.map((r) => `${r.table_schema}.${r.table_name}.${r.column_name}`));
    const fkMap = new Map<string, { table: string; column: string }>();
    fkRes.rows.forEach((r) => {
      fkMap.set(`${r.table_schema}.${r.table_name}.${r.column_name}`, {
        table: r.ref_table,
        column: r.ref_column,
      });
    });

    const colsByTable = new Map<string, ColumnDefinition[]>();
    colsRes.rows.forEach((c) => {
      const key = `${c.table_schema}.${c.table_name}`;
      const colKey = `${key}.${c.column_name}`;
      const fk = fkMap.get(colKey);
      const list = colsByTable.get(key) ?? [];
      list.push({
        name: c.column_name,
        type: c.data_type,
        nullable: c.is_nullable === 'YES',
        isPrimaryKey: pkSet.has(colKey),
        isForeignKey: Boolean(fk),
        references: fk,
        defaultValue: c.column_default ?? undefined,
      });
      colsByTable.set(key, list);
    });

    const tables: TableSchema[] = tablesRes.rows.map((t) => {
      const key = `${t.table_schema}.${t.table_name}`;
      return {
        name: t.table_name,
        schema: t.table_schema,
        description: `PostgreSQL table in ${t.table_schema} schema`,
        rowCount: Math.max(0, Number(t.approx_rows) || 0),
        sizeMb: Number(t.size_mb) || 0,
        columns: colsByTable.get(key) ?? [],
        indexes: [],
        lastAccessed: 'Live',
      };
    });

    return NextResponse.json({ tables });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load PostgreSQL schema.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
