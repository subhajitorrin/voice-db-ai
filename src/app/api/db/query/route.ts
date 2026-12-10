import { NextResponse } from 'next/server';
import { getPgPool, normalizePgRows, pgDataTypeName } from '@/lib/pg-server';
import { writeServerLog } from '@/lib/server-logger';
import type { SSLMode } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
      sql?: string;
      readOnly?: boolean;
    };

    const connectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');
    const sql = body.sql?.trim();

    if (!connectionUrl) {
      return NextResponse.json({ error: 'Connection URL is required.' }, { status: 400 });
    }
    if (!sql) {
      return NextResponse.json({ error: 'SQL query is empty.' }, { status: 400 });
    }

    const isMutation = WRITE_KEYWORDS.test(sql);
    if (isMutation && body.readOnly) {
      return NextResponse.json(
        { error: 'Blocked by Read-Only Guardrail: write queries are disabled.' },
        { status: 403 }
      );
    }

    const pool = getPgPool(connectionUrl, body.sslMode);
    const start = Date.now();
    const pgRes = await pool.query(sql);
    const executionTimeMs = Math.max(1, Date.now() - start);
    void writeServerLog('SQL_DIRECT_EXECUTED', {
      sql,
      executionTimeMs,
      rowCount: pgRes.rows?.length ?? pgRes.rowCount ?? 0,
    });

    const columns =
      pgRes.fields?.map((f) => ({
        name: f.name,
        type: pgDataTypeName(f.dataTypeID),
      })) ?? [];

    const rows = normalizePgRows((pgRes.rows ?? []).slice(0, 200));

    return NextResponse.json({
      result: {
        columns:
          columns.length > 0
            ? columns
            : [
                { name: 'action', type: 'text' },
                { name: 'status', type: 'text' },
                { name: 'affected_rows', type: 'integer' },
              ],
        rows:
          columns.length > 0
            ? rows
            : [
                {
                  action: (pgRes.command || 'OK').toUpperCase(),
                  status: pgRes.command || 'OK',
                  affected_rows: pgRes.rowCount ?? 0,
                },
              ],
        rowCount: columns.length > 0 ? pgRes.rows.length : 1,
        affectedRows: pgRes.rowCount ?? 0,
        executionTimeMs,
        truncated: (pgRes.rows?.length ?? 0) > 200,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PostgreSQL query failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
