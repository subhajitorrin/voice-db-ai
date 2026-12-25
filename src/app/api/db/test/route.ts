import { NextResponse } from 'next/server';
import { buildPgClient, formatBytes } from '@/lib/pg-server';
import type { SSLMode } from '@/types';

export async function POST(req: Request) {
  let client;
  try {
    const body = (await req.json()) as { connectionUrl?: string; sslMode?: SSLMode };
    const connectionUrl = body.connectionUrl?.trim();

    if (!connectionUrl) {
      return NextResponse.json(
        { ok: false, error: 'PostgreSQL connection URL is required.' },
        { status: 400 }
      );
    }

    const parsed = new URL(connectionUrl);
    if (!parsed.protocol.startsWith('postgres')) {
      return NextResponse.json(
        { ok: false, error: 'URL must start with postgresql:// or postgres://' },
        { status: 400 }
      );
    }

    const start = Date.now();
    client = buildPgClient(connectionUrl, body.sslMode);
    await client.connect();

    const infoRes = await client.query<{
      version: string;
      db: string;
      size_bytes: string;
    }>(`
      SELECT
        version() AS version,
        current_database() AS db,
        pg_database_size(current_database())::text AS size_bytes
    `);

    const countRes = await client.query<{ table_count: string }>(`
      SELECT COUNT(*)::text AS table_count
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        AND table_type = 'BASE TABLE'
    `);

    const latencyMs = Math.max(1, Date.now() - start);
    const row = infoRes.rows[0];
    const tableCount = Number(countRes.rows[0]?.table_count ?? 0);
    const sizeLabel = formatBytes(Number(row?.size_bytes ?? 0));
    const versionShort = (row?.version ?? 'PostgreSQL').split(',')[0];

    return NextResponse.json({
      ok: true,
      latencyMs,
      version: versionShort,
      database: row?.db || parsed.pathname.slice(1) || 'postgres',
      host: parsed.hostname,
      port: Number(parsed.port) || 5432,
      username: decodeURIComponent(parsed.username || 'postgres'),
      tableCount,
      sizeLabel,
    });
  } catch (err) {
    let message = err instanceof Error ? err.message : '';
    if (!message && err && typeof err === 'object' && 'errors' in err && Array.isArray((err as { errors: unknown[] }).errors)) {
      const first = (err as { errors: unknown[] }).errors[0];
      if (first instanceof Error && first.message) {
        message = first.message;
      }
    }
    return NextResponse.json(
      { ok: false, error: message || 'Failed to connect to PostgreSQL.' },
      { status: 400 }
    );
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
