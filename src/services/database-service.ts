import type {
  DatabaseConnection,
  QueryResultSet,
  QueryType,
  SSLMode,
  TableSchema,
} from '@/types';

export function detectQueryType(sql: string): QueryType {
  const normalized = sql.trim().toUpperCase();
  if (
    normalized.startsWith('INSERT') ||
    normalized.startsWith('UPDATE') ||
    normalized.startsWith('DELETE') ||
    normalized.startsWith('DROP') ||
    normalized.startsWith('ALTER') ||
    normalized.startsWith('TRUNCATE') ||
    normalized.startsWith('CREATE')
  ) {
    return 'mutation';
  }
  return 'read';
}

export async function executeDatabaseSql(params: {
  sql: string;
  database: DatabaseConnection | null;
  readOnly?: boolean;
}): Promise<{ result?: QueryResultSet; error?: string; queryType: QueryType }> {
  const queryType = detectQueryType(params.sql);

  if (!params.database || (!params.database.connectionUrl && !params.database.useEnvDefault)) {
    return {
      error: 'No PostgreSQL database connected. Add your connection URL in Connections.',
      queryType,
    };
  }

  try {
    const res = await fetch('/api/db/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        connectionUrl: params.database.connectionUrl,
        useEnvDefault: params.database.useEnvDefault,
        sslMode: params.database.sslMode,
        sql: params.sql,
        readOnly: params.readOnly,
      }),
    });
    const data = (await res.json()) as { result?: QueryResultSet; error?: string };
    if (!res.ok || data.error) {
      return { error: data.error ?? 'PostgreSQL query failed.', queryType };
    }
    return { result: data.result, queryType };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Network error reaching PostgreSQL endpoint.',
      queryType,
    };
  }
}

export async function fetchTableSampleRows(
  table: TableSchema,
  database: DatabaseConnection | null
): Promise<{ result?: QueryResultSet; error?: string }> {
  const safeSchema = table.schema.replace(/"/g, '""');
  const safeTable = table.name.replace(/"/g, '""');
  const res = await executeDatabaseSql({
    sql: `SELECT * FROM "${safeSchema}"."${safeTable}" LIMIT 25;`,
    database,
    readOnly: true,
  });
  return { result: res.result, error: res.error };
}

export async function testRealPostgresConnection(
  connectionUrl: string,
  sslMode: SSLMode = 'require'
): Promise<{
  ok: boolean;
  latencyMs: number;
  version?: string;
  database?: string;
  host?: string;
  port?: number;
  username?: string;
  tableCount?: number;
  sizeLabel?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/db/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionUrl, sslMode }),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    return {
      ok: false,
      latencyMs: 0,
      error: err instanceof Error ? err.message : 'Failed to test PostgreSQL connection.',
    };
  }
}
