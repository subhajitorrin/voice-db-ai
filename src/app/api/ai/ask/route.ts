import { NextResponse } from 'next/server';
import { buildPgClient } from '@/lib/pg-server';
import { writeServerLog } from '@/lib/server-logger';
import type { QueryResultSet, SSLMode, TableSchema } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;
const DESTRUCTIVE_KEYWORDS = /^\s*(DELETE|DROP|TRUNCATE)\b/i;

interface OpenAiSqlPlan {
  sql: string | null;
  answer: string;
  insight?: string;
  isMutation?: boolean;
}

function formatSchemaForPrompt(tables: TableSchema[]): string {
  if (!tables.length) return 'No user tables discovered yet.';
  return tables
    .slice(0, 40)
    .map((t) => {
      const cols = t.columns
        .map((c) => {
          const flags = [
            c.isPrimaryKey ? 'PK' : '',
            c.isForeignKey && c.references ? `FK->${c.references.table}.${c.references.column}` : '',
          ]
            .filter(Boolean)
            .join(',');
          return `${c.name}:${c.type}${flags ? `(${flags})` : ''}`;
        })
        .join(', ');
      return `- ${t.schema}.${t.name} (~${t.rowCount} rows): ${cols}`;
    })
    .join('\n');
}

function normalizeRows(
  rows: Record<string, unknown>[]
): Record<string, string | number | boolean | null>[] {
  return rows.slice(0, 100).map((r) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(r)) {
      if (v === null || v === undefined) out[k] = null;
      else if (v instanceof Date) out[k] = v.toISOString().slice(0, 19).replace('T', ' ');
      else if (typeof v === 'object') out[k] = JSON.stringify(v);
      else if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && v.length <= 12) {
        out[k] = Number(v);
      } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        out[k] = v;
      } else {
        out[k] = String(v);
      }
    }
    return out;
  });
}

function buildDeletePreviewSql(sql: string): string | null {
  const delMatch = sql.match(/^\s*DELETE\s+FROM\s+([^\s;]+)(?:\s+WHERE\s+([^;]+))?/i);
  if (delMatch) {
    const table = delMatch[1];
    const where = delMatch[2] ? ` WHERE ${delMatch[2]}` : '';
    return `SELECT * FROM ${table}${where} LIMIT 25`;
  }
  const dropMatch = sql.match(/^\s*DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([^\s;]+)/i);
  if (dropMatch) {
    return `SELECT * FROM ${dropMatch[1]} LIMIT 25`;
  }
  return null;
}

async function callGpt4oMini(
  apiKey: string,
  messages: { role: 'system' | 'user'; content: string }[],
  jsonMode = true,
  temperature = 0.3
): Promise<string> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content ?? '';
}

export async function POST(req: Request) {
  let client;
  try {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      await writeServerLog('AI_CONFIG_ERROR', { error: 'OPENROUTER_API_KEY missing in .env' });
      return NextResponse.json(
        { error: 'OPENROUTER_API_KEY is not configured in .env' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      prompt?: string;
      inputMode?: 'voice' | 'text';
      databaseName?: string;
      connectionUrl?: string;
      useEnvDefault?: boolean;
      sslMode?: SSLMode;
      readOnly?: boolean;
      schemaTables?: TableSchema[];
    };

    const prompt = body.prompt?.trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    const readOnly = body.readOnly ?? true;
    const effectiveConnectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');

    await writeServerLog('AI_REQUEST_RECEIVED', {
      inputMode: body.inputMode ?? 'text',
      prompt,
      readOnly,
      databaseName: body.databaseName ?? 'PostgreSQL',
      hasDatabase: Boolean(effectiveConnectionUrl),
    });

    if (!effectiveConnectionUrl) {
      return NextResponse.json(
        { error: 'No PostgreSQL database connected. Add your connection URL in Connections.' },
        { status: 400 }
      );
    }

    const schemaText = formatSchemaForPrompt(body.schemaTables ?? []);
    const modePrompt = readOnly
      ? 'MODE: READ-ONLY IS ON. Only SELECT/read queries are permitted. If user asks to create, insert, update, or delete, set "sql": null and tell them Read-Only Mode is currently enabled on screen.'
      : 'MODE: READ + WRITE ENABLED (Read-Only is OFF). You CAN generate CREATE TABLE, ALTER TABLE, INSERT, UPDATE, and DELETE statements.';

    const planRaw = await callGpt4oMini(
      apiKey,
      [
        {
          role: 'system',
          content: `You are Julia, a natural, helpful PostgreSQL assistant.
${modePrompt}

Given the PostgreSQL schema below, respond with strict JSON:
{
  "sql": string | null,
  "answer": string,
  "insight": string,
  "isMutation": boolean
}
Rules:
- If the user is greeting without asking for database action, set "sql": null and reply naturally in "answer".
- For SELECT queries, add LIMIT 25 unless aggregating.
- Set "isMutation": true for CREATE, ALTER, INSERT, UPDATE, DELETE, DROP, TRUNCATE.
- Keep "answer" and "insight" plain English.
- REALISTIC DATA FOR INSERT / UPDATE: Whenever generating INSERT or UPDATE statements (unless the user specifies exact values), NEVER use generic placeholders like "Student 1", "User 1", "Test", "Sample", "student1@example.com", or "defaultpassword". Always generate realistic, diverse, domain-appropriate data:
  - Names: Use varied, realistic full names (e.g. "Aarav Sharma", "Maya Lin", "Liam O'Connor", "Sofia Rodriguez").
  - Emails: Match the person's name with realistic domains (e.g. "aarav.sharma@gmail.com", "maya.lin@outlook.com"), never "@example.com" or numbered emails.
  - Passwords/Tokens: Use varied, realistic-looking strings (e.g. "K9#mP2xL8q", "vR4$nT7wZ1p"), never "defaultpassword" or "password123".
  - Numbers/Dates/Text: Use natural, varied, realistic values appropriate to each column's name and type, and ensure every row in a multi-row INSERT is distinct.
  - Constraints: Respect column types, NOT NULL, UNIQUE, and foreign key relationships. Omit serial/identity/auto-increment primary key columns so PostgreSQL generates them automatically unless the user explicitly provides IDs.

Database: ${body.databaseName ?? 'PostgreSQL'}
Schema:
${schemaText}`,
        },
        { role: 'user', content: prompt },
      ],
      true
    );

    const plan = JSON.parse(planRaw) as OpenAiSqlPlan;
    await writeServerLog('AI_THINKING_PLAN', {
      prompt,
      readOnly,
      sql: plan.sql,
      isMutation: Boolean(plan.isMutation),
      plannedAnswer: plan.answer,
    });

    if (!plan.sql) {
      await writeServerLog('AI_SPOKEN_SUMMARY', { prompt, spokenText: plan.answer, hasVisualData: false });
      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: null,
        sqlStatus: 'none',
        queryType: 'read',
        content: plan.answer,
        hasVisualData: false,
      });
    }

    const isMutation = Boolean(plan.isMutation) || WRITE_KEYWORDS.test(plan.sql);
    const isDestructive = DESTRUCTIVE_KEYWORDS.test(plan.sql);

    if (readOnly && isMutation) {
      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: plan.sql,
        sqlStatus: 'error',
        queryType: 'mutation',
        content:
          'Blocked because Read-Only Mode is ON. Turn off Read-Only in the Voice Assistant to create, update, or delete.',
        hasVisualData: true,
      });
    }

    client = buildPgClient(effectiveConnectionUrl, body.sslMode);
    await client.connect();

    // Destructive query (DELETE / DROP / TRUNCATE) -> preview what will be deleted & ask approval!
    if (isDestructive) {
      let previewResults: QueryResultSet | undefined;
      const previewSql = buildDeletePreviewSql(plan.sql);
      if (previewSql) {
        try {
          const pRes = await client.query(previewSql);
          previewResults = {
            columns: pRes.fields?.map((f) => ({ name: f.name, type: 'text' })) ?? [],
            rows: normalizeRows(pRes.rows ?? []),
            rowCount: pRes.rows?.length ?? 0,
            executionTimeMs: 10,
          };
        } catch {
          // Preview optional if table doesn't exist
        }
      }

      await writeServerLog('DELETE_APPROVAL_REQUESTED', {
        sql: plan.sql,
        previewRowCount: previewResults?.rowCount ?? 0,
      });

      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: plan.sql,
        sqlStatus: 'pending_confirmation',
        queryType: 'mutation',
        isDestructive: true,
        previewResults,
        content:
          'Please review what will be deleted below and confirm before I remove anything from your database.',
        insightNote: plan.insight,
        hasVisualData: true,
      });
    }

    // Execute SELECT or non-destructive CREATE/ALTER/INSERT/UPDATE directly when Read-Only is OFF
    const start = Date.now();
    const pgRes = await client.query(plan.sql);
    const executionTimeMs = Math.max(1, Date.now() - start);

    const hasFields = pgRes.fields && pgRes.fields.length > 0;
    const columns = hasFields
      ? pgRes.fields.map((f) => ({ name: f.name, type: 'text' }))
      : [
          { name: 'action', type: 'text' },
          { name: 'status', type: 'text' },
          { name: 'affected_rows', type: 'integer' },
        ];
    const rows = hasFields
      ? normalizeRows(pgRes.rows ?? [])
      : [
          {
            action: (pgRes.command || 'OK').toUpperCase(),
            status: pgRes.command || 'OK',
            affected_rows: pgRes.rowCount ?? 0,
          },
        ];

    const results: QueryResultSet = {
      columns,
      rows,
      rowCount: hasFields ? (pgRes.rows?.length ?? 0) : 1,
      executionTimeMs,
      truncated: (pgRes.rows?.length ?? 0) > 100,
    };

    await writeServerLog('SQL_EXECUTION_RESULT', {
      sql: plan.sql,
      rowCount: results.rowCount,
      executionTimeMs,
      rowsPreview: rows.slice(0, 10),
    });

    const summary = await callGpt4oMini(
      apiKey,
      [
        {
          role: 'system',
          content:
            'You are Julia, a friendly voice assistant summarizing a PostgreSQL result for a non-technical user. Reply in 1 to 2 natural spoken sentences (no SQL terms, no markdown backticks).',
        },
        {
          role: 'user',
          content: `Question: ${prompt}\nResult: ${JSON.stringify(rows.slice(0, 10))}`,
        },
      ],
      false
    );

    const finalContent = summary.trim() || plan.answer;
    await writeServerLog('AI_SPOKEN_SUMMARY', {
      prompt,
      spokenText: finalContent,
      hasVisualData: true,
    });

    return NextResponse.json({
      model: 'gpt-4o-mini',
      sql: plan.sql,
      sqlStatus: 'executed',
      queryType: isMutation ? 'mutation' : 'read',
      content: finalContent,
      insightNote: plan.insight,
      results,
      hasVisualData: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    await writeServerLog('AI_ERROR', { error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
