import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-server';
import type { SSLMode } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;
const BATCH_SIZE = 1000;
const MAX_EXPORT_ROWS = 100_000;

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str =
    val instanceof Date
      ? val.toISOString()
      : typeof val === 'object'
        ? JSON.stringify(val)
        : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
      sql?: string;
      filename?: string;
    };

    const connectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');
    const rawSql = body.sql?.trim().replace(/;+\s*$/, '');
    const safeFilename = (body.filename || 'voicedb-export.csv').replace(/[^a-zA-Z0-9._-]/g, '_');

    if (!connectionUrl) {
      return NextResponse.json({ error: 'Connection URL is required.' }, { status: 400 });
    }
    if (!rawSql) {
      return NextResponse.json({ error: 'SQL query is required.' }, { status: 400 });
    }
    if (WRITE_KEYWORDS.test(rawSql)) {
      return NextResponse.json(
        { error: 'CSV export is only supported for read-only SELECT queries.' },
        { status: 400 }
      );
    }

    const pool = getPgPool(connectionUrl, body.sslMode);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let offset = 0;
          let headerWritten = false;

          while (offset < MAX_EXPORT_ROWS) {
            const batchLimit = Math.min(BATCH_SIZE, MAX_EXPORT_ROWS - offset);
            const res = await pool.query(
              `SELECT * FROM (${rawSql}) AS _voicedb_export LIMIT $1 OFFSET $2`,
              [batchLimit, offset]
            );

            if (!headerWritten) {
              const cols = res.fields?.map((f) => f.name) ?? [];
              if (cols.length > 0) {
                controller.enqueue(encoder.encode(cols.map(escapeCsvCell).join(',') + '\n'));
              }
              headerWritten = true;
            }

            if (!res.rows || res.rows.length === 0) {
              break;
            }

            const lines = res.rows.map((row) =>
              Object.values(row).map(escapeCsvCell).join(',')
            );
            controller.enqueue(encoder.encode(lines.join('\n') + '\n'));

            if (res.rows.length < batchLimit) {
              break;
            }
            offset += res.rows.length;
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CSV export failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
