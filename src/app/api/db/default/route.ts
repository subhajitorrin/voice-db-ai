import { NextResponse } from 'next/server';
import { buildPgClient, formatBytes } from '@/lib/pg-server';

export async function GET() {
  const envUrl = process.env.DATABASE_URL?.trim();
  if (!envUrl) {
    return NextResponse.json({ configured: false });
  }

  let client;
  try {
    const parsed = new URL(envUrl);
    const start = Date.now();
    client = buildPgClient(envUrl);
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

    return NextResponse.json({
      configured: true,
      connection: {
        id: 'env-default',
        name: row?.db || parsed.pathname.slice(1) || 'Primary PostgreSQL',
        host: parsed.hostname,
        port: Number(parsed.port) || 5432,
        database: row?.db || parsed.pathname.slice(1) || 'postgres',
        username: decodeURIComponent(parsed.username || 'postgres'),
        sslMode: (parsed.searchParams.get('sslmode') as 'require' | 'disable' | 'verify-full') || 'require',
        status: 'connected',
        latencyMs,
        postgresVersion: (row?.version ?? 'PostgreSQL').split(',')[0],
        sizeLabel: formatBytes(Number(row?.size_bytes ?? 0)),
        tableCount: Number(countRes.rows[0]?.table_count ?? 0),
        recordCount: 0,
        readOnly: false,
        isMock: false,
        lastSyncedAt: 'Connected via .env',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to connect to .env DATABASE_URL';
    return NextResponse.json({ configured: true, error: message }, { status: 500 });
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
