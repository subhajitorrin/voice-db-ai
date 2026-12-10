import {
  REVENUE_BY_MONTH,
  SAMPLE_CUSTOMERS,
  SAMPLE_ORDERS,
  SAMPLE_PAYMENTS,
  SAMPLE_PRODUCTS,
} from '@/data/acme-commerce';
import { executeDatabaseSql } from '@/services/database-service';
import type { AssistantMessage, DatabaseConnection, TableSchema } from '@/types';
import { createId } from '@/lib/utils';

function buildSqlFromLiveSchema(prompt: string, tables: TableSchema[]): {
  sql: string;
  summaryPrefix: string;
  isSchemaQuery?: boolean;
} {
  const q = prompt.toLowerCase();

  if (
    q.includes('structure') ||
    q.includes('schema') ||
    q.includes('tables') ||
    q.includes('what data') ||
    q.includes('explain')
  ) {
    return {
      isSchemaQuery: true,
      sql: `SELECT table_schema, table_name\nFROM information_schema.tables\nWHERE table_schema NOT IN ('pg_catalog', 'information_schema')\nORDER BY table_name;`,
      summaryPrefix: `Your connected database has ${tables.length} tables`,
    };
  }

  // Pick best matching table from real schema
  let matched = tables.find((t) => q.includes(t.name.toLowerCase()));
  if (!matched && (q.includes('customer') || q.includes('user') || q.includes('buyer'))) {
    matched = tables.find((t) => /customer|user|client|account/i.test(t.name));
  }
  if (!matched && (q.includes('order') || q.includes('sale') || q.includes('revenue'))) {
    matched = tables.find((t) => /order|sale|invoice|payment|transaction/i.test(t.name));
  }
  if (!matched && (q.includes('product') || q.includes('stock') || q.includes('item'))) {
    matched = tables.find((t) => /product|item|inventory|catalog/i.test(t.name));
  }
  if (!matched) {
    matched = tables[0];
  }

  if (!matched) {
    return {
      sql: `SELECT current_database() AS database, version();`,
      summaryPrefix: 'Connected to PostgreSQL',
    };
  }

  const schemaQ = `"${matched.schema.replace(/"/g, '""')}"`;
  const tableQ = `"${matched.name.replace(/"/g, '""')}"`;

  // Check if user asks for "top" and table has a numeric amount/total/price/count column
  const metricCol = matched.columns.find((c) =>
    /(amount|revenue|total|price|balance|score|qty|quantity|count)/i.test(c.name)
  );
  const dateCol = matched.columns.find((c) => /(created_at|updated_at|date|timestamp)/i.test(c.name));

  if ((q.includes('top') || q.includes('highest')) && metricCol) {
    return {
      sql: `SELECT *\nFROM ${schemaQ}.${tableQ}\nORDER BY "${metricCol.name}" DESC NULLS LAST\nLIMIT 10;`,
      summaryPrefix: `Here are the top records from ${matched.name} sorted by ${metricCol.name}`,
    };
  }

  if ((q.includes('low') || q.includes('smallest')) && metricCol) {
    return {
      sql: `SELECT *\nFROM ${schemaQ}.${tableQ}\nORDER BY "${metricCol.name}" ASC NULLS LAST\nLIMIT 10;`,
      summaryPrefix: `Here are the lowest ${metricCol.name} records in ${matched.name}`,
    };
  }

  if ((q.includes('recent') || q.includes('latest') || q.includes('week') || q.includes('today')) && dateCol) {
    return {
      sql: `SELECT *\nFROM ${schemaQ}.${tableQ}\nORDER BY "${dateCol.name}" DESC NULLS LAST\nLIMIT 15;`,
      summaryPrefix: `Here are the most recent records from ${matched.name}`,
    };
  }

  return {
    sql: `SELECT *\nFROM ${schemaQ}.${tableQ}\nLIMIT 15;`,
    summaryPrefix: `Here are the records from ${matched.name}`,
  };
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
  const q = prompt.toLowerCase();
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const id = createId('msg');

  // If connected to a REAL PostgreSQL database, execute against it directly!
  if (options?.database && !options.database.isMock && options.database.connectionUrl) {
    const tables = options.schemaTables ?? [];

    if (
      q.includes('delete') ||
      q.includes('update') ||
      q.includes('insert') ||
      q.includes('drop')
    ) {
      return {
        id,
        role: 'assistant',
        inputMode,
        timestamp,
        content:
          'For safety, write operations aren’t run automatically from voice. Open the SQL Editor to review and execute changes explicitly.',
        sqlStatus: 'none',
        queryType: 'mutation',
      };
    }

    const plan = buildSqlFromLiveSchema(prompt, tables);
    const exec = await executeDatabaseSql({
      sql: plan.sql,
      database: options.database,
      readOnly: options.readOnly,
    });

    if (exec.error) {
      return {
        id,
        role: 'assistant',
        inputMode,
        timestamp,
        content: `I ran a query on ${options.database.name}, and PostgreSQL returned: ${exec.error}`,
        sql: plan.sql,
        sqlStatus: 'error',
        errorMessage: exec.error,
      };
    }

    const rowCount = exec.result?.rowCount ?? 0;
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content: `${plan.summaryPrefix}. Found ${rowCount} ${rowCount === 1 ? 'record' : 'records'} in ${options.database.name}.`,
      insightNote: `Live result from ${options.database.host} (${exec.result?.executionTimeMs ?? 0} ms).`,
      sql: plan.sql,
      sqlStatus: 'executed',
      queryType: 'read',
      results: exec.result,
    };
  }

  // Built-in Acme Commerce sample fallback
  await new Promise((r) => setTimeout(r, 600));

  if (q.includes('delete') || q.includes('update') || q.includes('insert') || q.includes('restock') || q.includes('drop')) {
    const sql = q.includes('delete')
      ? `DELETE FROM orders\nWHERE status = 'cancelled'\n  AND created_at < '2026-11-01';`
      : `UPDATE products\nSET stock_quantity = stock_quantity + 25\nWHERE stock_quantity < 10;`;
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'This action changes your saved records. Please review and confirm before I apply the update.',
      sql,
      sqlStatus: 'pending_confirmation',
      queryType: 'mutation',
      insightNote: '4 low-stock products will be restocked by 25 units each.',
    };
  }

  if (q.includes('customer') || q.includes('highest') || q.includes('top')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'Aarav Mehta is your #1 customer this month with ₹1,46,700 in orders, followed by Priya Nair (₹1,18,400) and Rohan Kulkarni (₹97,800).',
      insightNote: 'Top 3 buyers make up 43% of total sales in this list.',
      sql: `SELECT\n    c.name,\n    c.country,\n    SUM(o.total_amount) AS revenue\nFROM customers c\nJOIN orders o ON c.id = o.customer_id\nWHERE o.status != 'cancelled'\nGROUP BY c.id, c.name, c.country\nORDER BY revenue DESC\nLIMIT 10;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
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
      },
    };
  }

  if (q.includes('low') || q.includes('stock') || q.includes('inventory') || q.includes('product')) {
    const lowStock = SAMPLE_PRODUCTS.filter((p) => p.stock_quantity < 10);
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        '4 products are running low on stock (under 10 units left). Smart Air Quality Sensor has only 4 units remaining and should be restocked soon.',
      insightNote: 'Restocking these 4 items prevents potential order delays.',
      sql: `SELECT name, price, stock_quantity\nFROM products\nWHERE stock_quantity < 10\nORDER BY stock_quantity ASC;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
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
      },
    };
  }

  if (q.includes('monthly') || q.includes('compare') || q.includes('sales') || q.includes('revenue')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'Your store sales grew steadily every month in late 2026 — reaching ₹46,85,000 across 5,210 orders in December.',
      insightNote: 'December sales are +8.4% higher than November.',
      sql: `SELECT\n    TO_CHAR(created_at, 'Mon') AS month,\n    COUNT(*) AS orders,\n    SUM(total_amount) AS revenue\nFROM orders\nWHERE status != 'cancelled'\nGROUP BY 1, DATE_TRUNC('month', created_at)\nORDER BY DATE_TRUNC('month', created_at);`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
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
      },
    };
  }

  if (q.includes('structure') || q.includes('schema') || q.includes('tables') || q.includes('explain') || q.includes('store')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'Your Acme Commerce database organizes your business into clear connected areas: Customers place Orders, Orders include Products across Categories, and Payments track UPI or Card settlements.',
      insightNote: 'You can ask about any of these in plain English — no SQL needed.',
      sql: `SELECT table_name\nFROM information_schema.tables\nWHERE table_schema = 'public'\nORDER BY table_name;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
        columns: [
          { name: 'area', type: 'varchar' },
          { name: 'what_it_tracks', type: 'varchar' },
          { name: 'records', type: 'integer' },
        ],
        rows: [
          { area: 'Customers', what_it_tracks: 'Buyer profiles & countries', records: 14820 },
          { area: 'Orders', what_it_tracks: 'Purchases, totals & delivery status', records: 42310 },
          { area: 'Products', what_it_tracks: 'Catalog prices & stock left', records: 1240 },
          { area: 'Payments', what_it_tracks: 'UPI, card & refund status', records: 41890 },
        ],
        rowCount: 4,
        executionTimeMs: 12,
      },
    };
  }

  if (q.includes('payment') || q.includes('upi')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'Most customers paid using UPI and Credit Cards, with ₹3,57,300 settled smoothly across recent orders.',
      sql: `SELECT payment_method, payment_status, amount\nFROM payments\nORDER BY id DESC\nLIMIT 8;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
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
      },
    };
  }

  return {
    id,
    role: 'assistant',
    inputMode,
    timestamp,
    content:
      'Here are your recent orders from this week. 6 orders are already delivered and 2 are on the way.',
    insightNote: 'Recent orders total ₹7,96,600.',
    sql: `SELECT c.name AS customer, o.total_amount, o.status, o.created_at\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nWHERE o.created_at >= NOW() - INTERVAL '7 days'\nORDER BY o.created_at DESC;`,
    sqlStatus: 'executed',
    queryType: 'read',
    results: {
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
    },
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
