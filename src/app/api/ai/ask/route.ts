import { NextResponse } from 'next/server';
import { buildPgClient } from '@/lib/pg-server';
import { writeServerLog } from '@/lib/server-logger';
import type { QueryResultSet, SSLMode, TableSchema } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;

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

async function callGpt4oMini(
  apiKey: string,
  messages: { role: 'system' | 'user'; content: string }[],
  jsonMode = true
): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.1,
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
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      await writeServerLog('AI_CONFIG_ERROR', { error: 'OPENAI_API_KEY missing in .env' });
      return NextResponse.json(
        { error: 'OPENAI_API_KEY is not configured in .env' },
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

    const effectiveConnectionUrl =
      body.connectionUrl?.trim() || (body.useEnvDefault ? process.env.DATABASE_URL?.trim() : '');

    await writeServerLog('AI_REQUEST_RECEIVED', {
      inputMode: body.inputMode ?? 'text',
      prompt,
      databaseName: body.databaseName ?? 'PostgreSQL',
      hasDatabase: Boolean(effectiveConnectionUrl),
    });

    if (!effectiveConnectionUrl) {
      return NextResponse.json(
        {
          error: 'No PostgreSQL database connected. Add your connection URL in Connections.',
        },
        { status: 400 }
      );
    }

    const schemaText = formatSchemaForPrompt(body.schemaTables ?? []);

    // Step 1: gpt-4o-mini generates SQL or conversational answer
    const planRaw = await callGpt4oMini(
      apiKey,
      [
        {
          role: 'system',
          content: `You are VoiceDB AI, a natural, helpful PostgreSQL voice assistant talking to a person.
Given the PostgreSQL schema below, respond with strict JSON:
{
  "sql": string | null,
  "answer": string,
  "insight": string,
  "isMutation": boolean
}
Rules:
- If the user is greeting or having casual conversation (e.g. "hi", "thanks") without asking for data, set "sql": null and reply naturally in "answer".
- Whenever the user asks about data, customers, orders, products, metrics, or tables, generate valid PostgreSQL SQL using ONLY tables and columns from the schema below.
- Add LIMIT 25 unless aggregating.
- If the request modifies data (INSERT, UPDATE, DELETE, DROP, ALTER), set "isMutation": true.
- Keep "answer" and "insight" plain English with zero SQL jargon.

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
      sql: plan.sql,
      isMutation: Boolean(plan.isMutation),
      plannedAnswer: plan.answer,
      insight: plan.insight,
    });

    // Casual chitchat (no SQL needed) -> return speech text only (no visual data card)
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

    // Mutation guardrail
    if (plan.isMutation || WRITE_KEYWORDS.test(plan.sql)) {
      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: plan.sql,
        sqlStatus: 'pending_confirmation',
        queryType: 'mutation',
        content:
          plan.answer ||
          'This action updates your database. Please review and confirm before I apply it.',
        insightNote: plan.insight,
        hasVisualData: true,
      });
    }

    // Step 2: Execute SQL against real PostgreSQL
    client = buildPgClient(effectiveConnectionUrl, body.sslMode);
    await client.connect();

    const start = Date.now();
    const pgRes = await client.query(plan.sql);
    const executionTimeMs = Math.max(1, Date.now() - start);

    const columns =
      pgRes.fields?.map((f) => ({
        name: f.name,
        type: 'text',
      })) ?? [];
    const rows = normalizeRows(pgRes.rows ?? []);

    const results: QueryResultSet = {
      columns,
      rows,
      rowCount: pgRes.rows?.length ?? 0,
      executionTimeMs,
      truncated: (pgRes.rows?.length ?? 0) > 100,
    };

    await writeServerLog('SQL_EXECUTION_RESULT', {
      sql: plan.sql,
      rowCount: results.rowCount,
      executionTimeMs,
      rowsPreview: rows.slice(0, 10),
    });

    // Step 3: Plain-English spoken summary from real returned rows
    const summary = await callGpt4oMini(
      apiKey,
      [
        {
          role: 'system',
          content:
            'You are a friendly voice assistant summarizing real PostgreSQL query results for a non-technical user. Reply in 1 to 2 natural spoken sentences (no SQL terms, no markdown backticks). Mention key names and values cleanly.',
        },
        {
          role: 'user',
          content: `Question: ${prompt}\nRows returned (${results.rowCount}): ${JSON.stringify(
            rows.slice(0, 10)
          )}`,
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
      queryType: 'read',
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
