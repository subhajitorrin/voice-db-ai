// ---------------------------------------------------------------------------
// PostgreSQL Server Pool (Next.js / node-postgres)
// Manages reusable pg.Pool connections for paginated table queries and
// constant-memory streaming CSV exports.
// ---------------------------------------------------------------------------
import { Client, Pool } from 'pg';
import type { SSLMode } from '@/types';

const globalForPg = globalThis as unknown as {
  __voicedbPools?: Map<string, Pool>;
};

const poolMap = globalForPg.__voicedbPools ?? new Map<string, Pool>();
if (!globalForPg.__voicedbPools) {
  globalForPg.__voicedbPools = poolMap;
}

function resolveSslOption(connectionUrl: string, sslMode?: SSLMode): boolean | { rejectUnauthorized: boolean } {
  const url = new URL(connectionUrl);
  const urlSsl = url.searchParams.get('sslmode');
  const effectiveSsl = sslMode ?? (urlSsl as SSLMode | null) ?? 'require';
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';

  if (effectiveSsl !== 'disable' && (!isLocal || urlSsl === 'require' || urlSsl === 'verify-full')) {
    return { rejectUnauthorized: false };
  }
  return false;
}

export function buildPgClient(connectionUrl: string, sslMode?: SSLMode): Client {
  return new Client({
    connectionString: connectionUrl,
    ssl: resolveSslOption(connectionUrl, sslMode),
    connectionTimeoutMillis: 8000,
    query_timeout: 15000,
  });
}

export function getPgPool(connectionUrl: string, sslMode?: SSLMode): Pool {
  const key = `${connectionUrl}::${sslMode ?? 'auto'}`;
  const existing = poolMap.get(key);
  if (existing) return existing;

  const pool = new Pool({
    connectionString: connectionUrl,
    ssl: resolveSslOption(connectionUrl, sslMode),
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
    query_timeout: 15000,
  });

  pool.on('error', () => {
    poolMap.delete(key);
  });

  poolMap.set(key, pool);
  return pool;
}

export function pgDataTypeName(dataTypeID: number): string {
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

export function normalizePgRows(
  rawRows: Record<string, unknown>[]
): Record<string, string | number | boolean | null>[] {
  return rawRows.map((r) => {
    const normalized: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(r)) {
      if (v === null || v === undefined) {
        normalized[k] = null;
      } else if (v instanceof Date) {
        normalized[k] = v.toISOString().slice(0, 19).replace('T', ' ');
      } else if (typeof v === 'object') {
        normalized[k] = JSON.stringify(v);
      } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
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
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.max(1, Math.round(mb))} MB`;
}
