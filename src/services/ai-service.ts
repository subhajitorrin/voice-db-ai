import {
  REVENUE_BY_MONTH,
  SAMPLE_CUSTOMERS,
  SAMPLE_ORDERS,
  SAMPLE_PAYMENTS,
  SAMPLE_PRODUCTS,
} from '@/data/acme-commerce';
import { executeDatabaseSql } from '@/services/database-service';
import type { AssistantMessage, DatabaseConnection, QueryResultSet, TableSchema } from '@/types';
import { createId } from '@/lib/utils';

function getLocalSampleResultsForPrompt(prompt: string): QueryResultSet | undefined {
  const q = prompt.toLowerCase();
  if (q.includes('customer') || q.includes('highest') || q.includes('top')) {
    return {
      columns: [
        { name: 'name', type: 'varchar' },
        { name: 'country', type: 'varchar' },
        { name: 'revenue', type: 'numeric' },
      ],
      rows: SAMPLE_CUSTOMERS.slice(0, 10).map((c, idx) => ({
        name: c.name,
        country: c.country,
        revenue: SAMPLE_ORDERS[idx]?.total_amount ?? 24500,
      })),
      rowCount: 10,
      executionTimeMs: 22,
    };
  }
  if (q.includes('low') || q.includes('stock') || q.includes('inventory') || q.includes('product')) {
    const lowStock = SAMPLE_PRODUCTS.filter((p) => p.stock_quantity < 10);
    return {
      columns: [
        { name: 'name', type: 'varchar' },
        { name: 'price', type: 'numeric' },
        { name: 'stock_quantity', type: 'integer' },
      ],
      rows: lowStock.map(({ name, price, stock_quantity }) => ({
        name,
        price,
        stock_quantity,
      })),
      rowCount: lowStock.length,
      executionTimeMs: 14,
    };
  }
  if (q.includes('monthly') || q.includes('compare') || q.includes('sales') || q.includes('revenue')) {
    return {
      columns: [
        { name: 'month', type: 'varchar' },
        { name: 'orders', type: 'integer' },
        { name: 'revenue', type: 'numeric' },
      ],
      rows: REVENUE_BY_MONTH.slice(6).map((m) => ({
        month: m.month,
        orders: m.orders,
        revenue: m.revenue,
      })),
      rowCount: 6,
      executionTimeMs: 36,
    };
  }
  if (q.includes('payment') || q.includes('upi')) {
    return {
      columns: [
        { name: 'payment_method', type: 'varchar' },
        { name: 'payment_status', type: 'varchar' },
        { name: 'amount', type: 'numeric' },
      ],
      rows: SAMPLE_PAYMENTS.slice(0, 8).map(({ payment_method, payment_status, amount }) => ({
        payment_method,
        payment_status,
        amount,
      })),
      rowCount: 8,
      executionTimeMs: 17,
    };
  }
  if (q.includes('order') || q.includes('week')) {
    return {
      columns: [
        { name: 'customer', type: 'varchar' },
        { name: 'total_amount', type: 'numeric' },
        { name: 'status', type: 'varchar' },
        { name: 'created_at', type: 'timestamptz' },
      ],
      rows: SAMPLE_ORDERS.slice(0, 8).map((o) => ({
        customer: SAMPLE_CUSTOMERS.find((c) => c.id === o.customer_id)?.name ?? 'Customer',
        total_amount: o.total_amount,
        status: o.status,
        created_at: o.created_at.split(' ')[0],
      })),
      rowCount: 8,
      executionTimeMs: 19,
    };
  }
  return undefined;
}

export async function generateAssistantReply(
  prompt: string,
  inputMode: 'voice' | 'text' = 'text',
  options?: {
    database?: DatabaseConnection;
    schemaTables?: TableSchema[];
    readOnly?: boolean;
  }
): Promise<AssistantMessage> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const id = createId('msg');

  // 1. Try OpenAI gpt-4o-mini endpoint (/api/ai/ask)
  try {
    const res = await fetch('/api/ai/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        databaseName: options?.database?.name,
        connectionUrl: options?.database?.connectionUrl,
        sslMode: options?.database?.sslMode,
        isMock: options?.database?.isMock ?? true,
        readOnly: options?.readOnly ?? false,
        schemaTables: options?.schemaTables ?? [],
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        content?: string;
        insightNote?: string;
        sql?: string | null;
        sqlStatus?: AssistantMessage['sqlStatus'];
        queryType?: AssistantMessage['queryType'];
        results?: QueryResultSet;
        useSampleExecution?: boolean;
      };

      let results = data.results;
      if (!results && data.useSampleExecution && data.sql) {
        const sampleRes = await executeDatabaseSql({
          sql: data.sql,
          database: options!.database!,
          readOnly: options?.readOnly,
        });
        results = sampleRes.result ?? getLocalSampleResultsForPrompt(prompt);
      }

      return {
        id,
        role: 'assistant',
        inputMode,
        timestamp,
        content: data.content ?? 'Here is what I found in your database.',
        insightNote: data.insightNote,
        sql: data.sql ?? undefined,
        sqlStatus: data.sqlStatus ?? 'executed',
        queryType: data.queryType ?? 'read',
        results,
      };
    }
  } catch {
    // Fall through to deterministic local fallback if /api/ai/ask is unavailable
  }

  // 2. Deterministic offline fallback
  await new Promise((r) => setTimeout(r, 450));
  const q = prompt.toLowerCase();

  if (q.includes('delete') || q.includes('update') || q.includes('insert') || q.includes('drop')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content: 'This action changes saved records. Please confirm before applying it.',
      sql: `UPDATE products\nSET stock_quantity = stock_quantity + 25\nWHERE stock_quantity < 10;`,
      sqlStatus: 'pending_confirmation',
      queryType: 'mutation',
    };
  }

  const results = getLocalSampleResultsForPrompt(prompt) ?? getLocalSampleResultsForPrompt('orders');
  return {
    id,
    role: 'assistant',
    inputMode,
    timestamp,
    content: 'Here are the matching records from your database.',
    sql: `SELECT * FROM orders LIMIT 10;`,
    sqlStatus: 'executed',
    queryType: 'read',
    results,
  };
}

export function explainSqlQuery(sql: string): string {
  const upper = sql.toUpperCase();
  if (upper.includes('JOIN') && upper.includes('SUM')) {
    return 'Combines customer profiles with their orders, totals each customer’s spending, and shows the top spenders first.';
  }
  if (upper.includes('UPDATE') || upper.includes('DELETE')) {
    return 'Updates or removes matching records. VoiceDB asks for your confirmation before making changes.';
  }
  return 'Reads matching records safely without modifying your database.';
}
