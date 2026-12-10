import { NextResponse } from 'next/server';
import { buildPgClient } from '@/lib/pg-server';
import type { QueryResultSet, SSLMode, TableSchema } from '@/types';

const WRITE_KEYWORDS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b/i;

interface OpenAiSqlPlan {
  sql: string | null;
  answer: string;
  insight?: string;
  isMutation?: boolean;
}

function formatSchemaForPrompt(tables: TableSchema[]): string {
  if (!tables.length) return 'No user tables found.';
  return tables
    .slice(0, 30)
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

function normalizeRows(rows: Record<string, unknown>[]): Record<string, string | number | boolean | null>[] {
  return rows.slice(0, 100).map((r) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(r)) {
      if (v === null || v === undefined) out[k] = null;
      else if (v instanceof Date) out[k] = v.toISOString().slice(0, 19).replace('T', ' ');
      else if (typeof v === 'object') out[k] = JSON.stringify(v);
      else if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && v.length <= 12) out[k] = Number(v);
      else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[k] = v;
      else out[k] = String(v);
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
      return NextResponse.json(
        { error: 'OPENAI_API_KEY is not configured in .env', fallback: true },
        { status: 501 }
      );
    }

    const body = (await req.json()) as {
      prompt?: string;
      databaseName?: string;
      connectionUrl?: string;
      sslMode?: SSLMode;
      isMock?: boolean;
      readOnly?: boolean;
      schemaTables?: TableSchema[];
    };

    const prompt = body.prompt?.trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    const schemaText = formatSchemaForPrompt(body.schemaTables ?? []);

    // Step 1: Ask gpt-4o-mini to generate safe PostgreSQL SQL from schema
    const planRaw = await callGpt4oMini(
      apiKey,
      [
        {
          role: 'system',
          content: `You are VoiceDB AI, a helpful PostgreSQL assistant speaking to non-technical users.
Given the PostgreSQL schema below, respond with strict JSON:
{
  "sql": string | null,
  "answer": string,
  "insight": string,
  "isMutation": boolean
}
Rules:
- Use valid PostgreSQL syntax referencing only tables and columns present in the schema.
- Always qualify tables carefully and add LIMIT 25 unless aggregating.
- If the request modifies data (INSERT, UPDATE, DELETE, DROP, ALTER), set "isMutation": true.
- Keep "answer" short, friendly, and completely free of SQL jargon.

Database: ${body.databaseName ?? 'PostgreSQL'}
Schema:
${schemaText}`,
        },
        { role: 'user', content: prompt },
      ],
      true
    );

    const plan = JSON.parse(planRaw) as OpenAiSqlPlan;

    // Mutation guardrail: return pending confirmation without executing
    if (plan.sql && (plan.isMutation || WRITE_KEYWORDS.test(plan.sql))) {
      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: plan.sql,
        sqlStatus: 'pending_confirmation',
        queryType: 'mutation',
        content:
          plan.answer ||
          'This action updates your database. Please review and confirm before I apply it.',
        insightNote: plan.insight,
      });
    }

    // Step 2: If connected to a real PostgreSQL URL, execute SQL and summarize actual rows
    if (!body.isMock && body.connectionUrl && plan.sql) {
      client = buildPgClient(body.connectionUrl, body.sslMode);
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

      // Step 3: Summarize real returned rows in plain English using gpt-4o-mini
      const summary = await callGpt4oMini(
        apiKey,
        [
          {
            role: 'system',
            content:
              'You are a friendly voice assistant summarizing database results for a non-technical user. Reply in 1 to 2 short spoken sentences using plain English (no SQL terms, no markdown backticks). Mention key names and totals cleanly.',
          },
          {
            role: 'user',
            content: `Question: ${prompt}\nRows returned (${results.rowCount}): ${JSON.stringify(
              rows.slice(0, 8)
            )}`,
          },
        ],
        false
      );

      return NextResponse.json({
        model: 'gpt-4o-mini',
        sql: plan.sql,
        sqlStatus: 'executed',
        queryType: 'read',
        content: summary.trim() || plan.answer,
        insightNote: plan.insight,
        results,
      });
    }

    // Demo/Sample mode: return gpt-4o-mini plan so client can attach sample results if needed
    return NextResponse.json({
      model: 'gpt-4o-mini',
      sql: plan.sql,
      sqlStatus: plan.sql ? 'executed' : 'none',
      queryType: 'read',
      content: plan.answer,
      insightNote: plan.insight,
      useSampleExecution: Boolean(body.isMock && plan.sql),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
