import {
  REVENUE_BY_CATEGORY,
  REVENUE_BY_MONTH,
  SAMPLE_CUSTOMERS,
  SAMPLE_ORDERS,
  SAMPLE_PAYMENTS,
  SAMPLE_PRODUCTS,
} from '@/data/acme-commerce';
import type { AssistantMessage } from '@/types';

export async function generateAssistantReply(
  prompt: string,
  inputMode: 'voice' | 'text' = 'text'
): Promise<AssistantMessage> {
  await new Promise((r) => setTimeout(r, 700));
  const q = prompt.toLowerCase();
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const id = `msg-${Date.now()}`;

  // Mutation safety flow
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
        'This request modifies database records. I prepared the parameterized SQL mutation below and paused execution for your confirmation.',
      sql,
      sqlStatus: 'pending_confirmation',
      queryType: 'mutation',
      insightNote: 'Estimated impact: 4 rows in products table. Read-only safety guardrail active.',
    };
  }

  if (q.includes('customer') || q.includes('highest-revenue') || q.includes('top 10')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'I joined `customers` and `orders` to rank your highest-revenue buyers in Acme Commerce. Aarav Mehta leads with ₹1,46,700 across recent orders.',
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
      chart: {
        type: 'bar',
        title: 'Top Customers by Revenue (INR)',
        xKey: 'name',
        yKey: 'revenue',
        isCurrency: true,
        data: SAMPLE_CUSTOMERS.slice(0, 6).map((c, idx) => ({
          name: c.name.split(' ')[0],
          revenue: SAMPLE_ORDERS[idx]?.total_amount ?? 24500,
        })),
      },
    };
  }

  if (q.includes('low') || q.includes('stock') || q.includes('inventory')) {
    const lowStock = SAMPLE_PRODUCTS.filter((p) => p.stock_quantity < 10);
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        '4 SKUs are below your 10-unit safety threshold. Smart Air Quality Sensor (4 units) and Aura Smart Desk Lamp (5 units) need immediate restocking.',
      sql: `SELECT id, name, price, stock_quantity\nFROM products\nWHERE stock_quantity < 10\nORDER BY stock_quantity ASC;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
        columns: [
          { name: 'id', type: 'bigint' },
          { name: 'name', type: 'varchar' },
          { name: 'price', type: 'numeric' },
          { name: 'stock_quantity', type: 'integer' },
        ],
        rows: lowStock.map(({ id: pid, name, price, stock_quantity }) => ({
          id: pid,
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
        'Monthly sales accelerated strongly in Q4, rising from ₹38,90,000 in October to ₹46,85,000 in December (+20.4% over Q4 start).',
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
      chart: {
        type: 'area',
        title: 'H2 2026 Monthly Revenue (INR)',
        xKey: 'month',
        yKey: 'revenue',
        isCurrency: true,
        data: REVENUE_BY_MONTH.slice(6).map((m) => ({
          month: m.month,
          revenue: m.revenue,
        })),
      },
    };
  }

  if (q.includes('structure') || q.includes('schema') || q.includes('tables') || q.includes('explain')) {
    return {
      id,
      role: 'assistant',
      inputMode,
      timestamp,
      content:
        'Acme Commerce uses a normalized 10-table core e-commerce schema: `customers` place `orders`, which break down into `order_items` referencing `products` and `categories`, while `payments` and `transactions` track UPI/card settlements.',
      sql: `SELECT table_name, (xpath('/row/cnt/text()', xml_count))[1]::text::int AS approx_rows\nFROM information_schema.tables\nWHERE table_schema = 'public'\nORDER BY approx_rows DESC;`,
      sqlStatus: 'executed',
      queryType: 'read',
      insightNote: 'All foreign keys are indexed; orders -> customers and payments -> orders show 99.2% buffer cache hit rate.',
      chart: {
        type: 'bar',
        title: 'Revenue by Product Category (INR)',
        xKey: 'category',
        yKey: 'revenue',
        isCurrency: true,
        data: REVENUE_BY_CATEGORY.map((c) => ({
          category: c.category.split(' ')[0],
          revenue: c.revenue,
        })),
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
        'UPI is your dominant payment rail in December, capturing ₹3,57,300 across recent settled orders with zero gateway failures in the sample window.',
      sql: `SELECT payment_method, payment_status, COUNT(*) AS tx_count, SUM(amount) AS total_inr\nFROM payments\nGROUP BY payment_method, payment_status\nORDER BY total_inr DESC;`,
      sqlStatus: 'executed',
      queryType: 'read',
      results: {
        columns: [
          { name: 'id', type: 'bigint' },
          { name: 'order_id', type: 'bigint' },
          { name: 'payment_method', type: 'varchar' },
          { name: 'payment_status', type: 'varchar' },
          { name: 'amount', type: 'numeric' },
        ],
        rows: SAMPLE_PAYMENTS.slice(0, 8),
        rowCount: 8,
        executionTimeMs: 17,
      },
    };
  }

  // Default: Orders placed this week
  return {
    id,
    role: 'assistant',
    inputMode,
    timestamp,
    content:
      'I queried the `orders` table for transactions placed in the last 7 days. There are 10 recent orders totaling ₹7,96,600, with 6 already delivered.',
    sql: `SELECT o.id, c.name AS customer, o.total_amount, o.status, o.created_at\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nWHERE o.created_at >= NOW() - INTERVAL '7 days'\nORDER BY o.created_at DESC;`,
    sqlStatus: 'executed',
    queryType: 'read',
    results: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'customer', type: 'varchar' },
        { name: 'total_amount', type: 'numeric' },
        { name: 'status', type: 'varchar' },
        { name: 'created_at', type: 'timestamptz' },
      ],
      rows: SAMPLE_ORDERS.slice(0, 8).map((o) => ({
        id: o.id,
        customer: SAMPLE_CUSTOMERS.find((c) => c.id === o.customer_id)?.name ?? 'Customer',
        total_amount: o.total_amount,
        status: o.status,
        created_at: o.created_at,
      })),
      rowCount: 8,
      executionTimeMs: 19,
    },
  };
}

export function explainSqlQuery(sql: string): string {
  const upper = sql.toUpperCase();
  if (upper.includes('JOIN') && upper.includes('SUM')) {
    return 'Joins the primary dimension table with transactional rows, aggregates monetary totals using SUM(), and sorts descending with a LIMIT clause. Composite index idx_orders_customer_created keeps execution under 25 ms.';
  }
  if (upper.includes('UPDATE') || upper.includes('DELETE')) {
    return 'Write mutation statement. VoiceDB AI validates the WHERE predicate first and enforces a confirmation dialog before committing changes.';
  }
  return 'Reads filtered records from the public schema using PostgreSQL B-tree indexes. Safe, read-only execution with predictable row limits.';
}
