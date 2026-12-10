import { NextResponse } from 'next/server';
import { buildPgClient } from '@/lib/pg-server';
import { writeServerLog } from '@/lib/server-logger';
import type { SSLMode } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;

function pgDataTypeName(dataTypeID: number): string {
  const oidMap: Record<number, string> = {
    16: 'boolean',
    20: 'bigint',
    21: 'smallint',
    23: 'integer',
    25: 'text',
    700: 'real',
    701: 'double precision',
    1043: 'varchar',
    1082: 'date',
    1114: 'timestamp',
    1184: 'timestamptz',
    1700: 'numeric',
    2950: 'uuid',
    3802: 'jsonb',
  };
  return oidMap[dataTypeID] ?? 'text';
}

export async function POST(req: Request) {
  let client;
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

    client = buildPgClient(connectionUrl, body.sslMode);
    await client.connect();

    const start = Date.now();
    const pgRes = await client.query(sql);
    const executionTimeMs = Math.max(1, Date.now() - start);
    await writeServerLog('SQL_DIRECT_EXECUTED', {
      sql,
      executionTimeMs,
      rowCount: pgRes.rows?.length ?? pgRes.rowCount ?? 0,
    });

    const columns =
      pgRes.fields?.map((f) => ({
        name: f.name,
        type: pgDataTypeName(f.dataTypeID),
      })) ?? [];

    const rows = (pgRes.rows ?? []).slice(0, 200).map((r) => {
      const normalized: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(r)) {
        if (v === null || v === undefined) {
          normalized[k] = null;
        } else if (v instanceof Date) {
          normalized[k] = v.toISOString().slice(0, 19).replace('T', ' ');
        } else if (typeof v === 'object') {
          normalized[k] = JSON.stringify(v);
        } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          // Convert numeric strings from PG `numeric` / `bigint` when appropriate? Keep strings if big, or parse safe numeric
          if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && v.length <= 12) {
            normalized[k] = Number(v);
          } else {
            normalized[k] = v;
          }
        } else {
          normalized[k] = String(v);
        }
      }
      return normalized;
    });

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
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
