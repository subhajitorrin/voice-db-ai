import { Client } from 'pg';
import type { SSLMode } from '@/types';

export function buildPgClient(connectionUrl: string, sslMode?: SSLMode): Client {
  const url = new URL(connectionUrl);
  const urlSsl = url.searchParams.get('sslmode');
  const effectiveSsl = sslMode ?? (urlSsl as SSLMode | null) ?? 'require';
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';

  let ssl: boolean | { rejectUnauthorized: boolean } = false;
  if (effectiveSsl !== 'disable' && (!isLocal || urlSsl === 'require' || urlSsl === 'verify-full')) {
    ssl = { rejectUnauthorized: false };
  }

  return new Client({
    connectionString: connectionUrl,
    ssl,
    connectionTimeoutMillis: 8000,
    query_timeout: 15000,
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.max(1, Math.round(mb))} MB`;
}
