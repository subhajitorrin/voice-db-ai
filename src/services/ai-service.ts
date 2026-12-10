import type { AssistantMessage, DatabaseConnection, QueryResultSet, TableSchema } from '@/types';
import { createId } from '@/lib/utils';

export async function generateAssistantReply(
  prompt: string,
  inputMode: 'voice' | 'text' = 'text',
  options?: {
    database?: DatabaseConnection | null;
    schemaTables?: TableSchema[];
    readOnly?: boolean;
  }
): Promise<AssistantMessage & { hasVisualData?: boolean; previewResults?: QueryResultSet }> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const id = createId('msg');

  const res = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      inputMode,
      databaseName: options?.database?.name,
      connectionUrl: options?.database?.connectionUrl,
      useEnvDefault: options?.database?.useEnvDefault,
      sslMode: options?.database?.sslMode,
      readOnly: options?.readOnly ?? true,
      schemaTables: options?.schemaTables ?? [],
    }),
  });

  const data = (await res.json()) as {
    content?: string;
    insightNote?: string;
    sql?: string | null;
    sqlStatus?: AssistantMessage['sqlStatus'];
    queryType?: AssistantMessage['queryType'];
    results?: QueryResultSet;
    previewResults?: QueryResultSet;
    hasVisualData?: boolean;
    error?: string;
  };

  if (!res.ok || data.error) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content: data.error ?? 'Unable to query PostgreSQL right now.',
      sqlStatus: 'error',
      errorMessage: data.error,
      hasVisualData: true,
    };
  }

  return {
    id,
    role: 'assistant',
    inputMode,
    timestamp,
    content: data.content ?? '',
    insightNote: data.insightNote,
    sql: data.sql ?? undefined,
    sqlStatus: data.sqlStatus ?? 'none',
    queryType: data.queryType ?? 'read',
    results: data.results,
    previewResults: data.previewResults,
    hasVisualData: Boolean(data.hasVisualData || data.results || data.sql),
  };
}

export function explainSqlQuery(sql: string): string {
  const upper = sql.toUpperCase();
  if (upper.includes('JOIN') && upper.includes('SUM')) {
    return 'Combines related tables, sums values per group, and orders top rows first.';
  }
  if (upper.includes('UPDATE') || upper.includes('DELETE')) {
    return 'Updates or deletes matching records. VoiceDB asks for confirmation first.';
  }
  return 'Reads matching records safely without modifying your database.';
}

export async function logClientEvent(event: string, data: Record<string, unknown> = {}) {
  try {
    await fetch('/api/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, data }),
    });
  } catch {
    // ignore logging network errors
  }
}
