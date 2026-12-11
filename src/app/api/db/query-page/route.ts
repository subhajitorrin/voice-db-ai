import { NextResponse } from 'next/server';
import { getPgPool, normalizePgRows, pgDataTypeName } from '@/lib/pg-server';
import type { SSLMode } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
      sql?: string;
      page?: number;
      pageSize?: number;
    };

    const connectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');
    const rawSql = body.sql?.trim().replace(/;+\s*$/, '');
    const page = Math.max(1, Number(body.page ?? 1));
    const pageSize = Math.min(200, Math.max(10, Number(body.pageSize ?? 50)));
    const offset = (page - 1) * pageSize;

    if (!connectionUrl) {
      return NextResponse.json({ error: 'Connection URL is required.' }, { status: 400 });
    }
    if (!rawSql) {
      return NextResponse.json({ error: 'SQL query is required.' }, { status: 400 });
    }
    if (WRITE_KEYWORDS.test(rawSql)) {
      return NextResponse.json(
        { error: 'Pagination is only supported for read-only SELECT queries.' },
        { status: 400 }
      );
    }

    const pool = getPgPool(connectionUrl, body.sslMode);
    const start = Date.now();

    const [countRes, pageRes] = await Promise.all([
      pool.query(`SELECT COUNT(*)::bigint AS total FROM (${rawSql}) AS _voicedb_count`),
      pool.query(
        `SELECT * FROM (${rawSql}) AS _voicedb_page LIMIT $1 OFFSET $2`,
        [pageSize, offset]
      ),
    ]);

    const totalRows = Number(countRes.rows[0]?.total ?? pageRes.rows.length);
    const executionTimeMs = Math.max(1, Date.now() - start);
    const columns =
      pageRes.fields?.map((f) => ({
        name: f.name,
        type: pgDataTypeName(f.dataTypeID),
      })) ?? [];
    const rows = normalizePgRows(pageRes.rows ?? []);

    return NextResponse.json({
      columns,
      rows,
      page,
      pageSize,
      totalRows,
      totalPages: Math.max(1, Math.ceil(totalRows / pageSize)),
      executionTimeMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Paginated query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
