import { NextResponse } from 'next/server';
import { getPgPool, normalizePgRows, pgDataTypeName } from '@/lib/pg-server';
import type { SSLMode } from '@/types';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
      schema?: string;
      table?: string;
      page?: number;
      pageSize?: number;
    };

    const connectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');

    if (!connectionUrl) {
      return NextResponse.json({ error: 'Connection URL is required.' }, { status: 400 });
    }
    if (!body.schema || !body.table) {
      return NextResponse.json({ error: 'Schema and table name are required.' }, { status: 400 });
    }

    const page = Math.max(1, Math.floor(Number(body.page) || 1));
    const pageSize = Math.min(50, Math.max(5, Math.floor(Number(body.pageSize) || 15)));
    const offset = (page - 1) * pageSize;

    const safeSchema = body.schema.replace(/"/g, '""');
    const safeTable = body.table.replace(/"/g, '""');

    const pool = getPgPool(connectionUrl, body.sslMode);
    const start = Date.now();
    const pgRes = await pool.query(
      `SELECT * FROM "${safeSchema}"."${safeTable}" LIMIT $1 OFFSET $2`,
      [pageSize + 1, offset]
    );
    const executionTimeMs = Math.max(1, Date.now() - start);

    const hasNextPage = pgRes.rows.length > pageSize;
    const slicedRows = hasNextPage ? pgRes.rows.slice(0, pageSize) : pgRes.rows;

    const columns =
      pgRes.fields?.map((f) => ({
        name: f.name,
        type: pgDataTypeName(f.dataTypeID),
      })) ?? [];

    return NextResponse.json({
      result: {
        columns,
        rows: normalizePgRows(slicedRows),
        rowCount: slicedRows.length,
        executionTimeMs,
      },
      page,
      pageSize,
      hasNextPage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load table data.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
