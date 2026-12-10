import {
  ACME_SCHEMA_TABLES,
  REVENUE_BY_MONTH,
  SAMPLE_CATEGORIES,
  SAMPLE_CUSTOMERS,
  SAMPLE_ORDER_ITEMS,
  SAMPLE_ORDERS,
  SAMPLE_PAYMENTS,
  SAMPLE_PRODUCTS,
} from '@/data/acme-commerce';
import type { ExportFormat, QueryResultSet, QueryType, SSLMode } from '@/types';
import { rowsToCSV, rowsToExcelXML } from '@/lib/utils';

export function detectQueryType(sql: string): QueryType {
  const normalized = sql.trim().toUpperCase();
  if (
    normalized.startsWith('INSERT') ||
    normalized.startsWith('UPDATE') ||
    normalized.startsWith('DELETE') ||
    normalized.startsWith('DROP') ||
    normalized.startsWith('ALTER') ||
    normalized.startsWith('TRUNCATE')
  ) {
    return 'mutation';
  }
  return 'read';
}

export function getSampleRowsForTable(tableName: string): QueryResultSet {
  const map: Record<string, { columns: { name: string; type: string }[]; rows: Record<string, string | number | boolean | null>[] }> = {
    customers: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'name', type: 'varchar' },
        { name: 'email', type: 'varchar' },
        { name: 'country', type: 'varchar' },
        { name: 'created_at', type: 'timestamptz' },
      ],
      rows: SAMPLE_CUSTOMERS,
    },
    orders: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'customer_id', type: 'bigint' },
        { name: 'total_amount', type: 'numeric' },
        { name: 'status', type: 'varchar' },
        { name: 'created_at', type: 'timestamptz' },
      ],
      rows: SAMPLE_ORDERS,
    },
    products: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'name', type: 'varchar' },
        { name: 'category_id', type: 'bigint' },
        { name: 'price', type: 'numeric' },
        { name: 'stock_quantity', type: 'integer' },
      ],
      rows: SAMPLE_PRODUCTS,
    },
    order_items: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'order_id', type: 'bigint' },
        { name: 'product_id', type: 'bigint' },
        { name: 'quantity', type: 'integer' },
        { name: 'unit_price', type: 'numeric' },
      ],
      rows: SAMPLE_ORDER_ITEMS,
    },
    payments: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'order_id', type: 'bigint' },
        { name: 'payment_method', type: 'varchar' },
        { name: 'payment_status', type: 'varchar' },
        { name: 'amount', type: 'numeric' },
      ],
      rows: SAMPLE_PAYMENTS,
    },
    categories: {
      columns: [
        { name: 'id', type: 'bigint' },
        { name: 'name', type: 'varchar' },
      ],
      rows: SAMPLE_CATEGORIES,
    },
  };

  const found = map[tableName];
  if (found) {
    return {
      ...found,
      rowCount: found.rows.length,
      executionTimeMs: 14,
    };
  }

  const schema = ACME_SCHEMA_TABLES.find((t) => t.name === tableName);
  const cols = schema
    ? schema.columns.map((c) => ({ name: c.name, type: c.type }))
    : [{ name: 'id', type: 'bigint' }];

  const syntheticRows = Array.from({ length: 6 }, (_, idx) => {
    const row: Record<string, string | number | boolean | null> = {};
    cols.forEach((col) => {
      if (col.name === 'id') row[col.name] = 1001 + idx;
      else if (col.name.includes('email')) row[col.name] = `operator${idx + 1}@acme.io`;
      else if (col.name.includes('name')) row[col.name] = `${tableName.replace('_', ' ')} record #${idx + 1}`;
      else if (col.name.includes('amount') || col.name.includes('inr')) row[col.name] = 4500 * (idx + 1);
      else if (col.name.includes('status')) row[col.name] = idx % 2 === 0 ? 'active' : 'settled';
      else if (col.name.includes('role')) row[col.name] = idx === 0 ? 'admin' : 'analyst';
      else if (col.name.includes('warehouse')) row[col.name] = idx % 2 === 0 ? 'BLR-01' : 'MUM-02';
      else if (col.name.includes('units') || col.name.includes('point')) row[col.name] = 12 + idx * 5;
      else if (col.name.includes('_at')) row[col.name] = `2026-12-0${idx + 1} 10:15:00`;
      else if (col.type.includes('int')) row[col.name] = 200 + idx;
      else row[col.name] = `sample_${idx + 1}`;
    });
    return row;
  });

  return {
    columns: cols,
    rows: syntheticRows,
    rowCount: syntheticRows.length,
    executionTimeMs: 18,
  };
}

export async function executeSimulatedSql(
  sql: string,
  options?: { readOnly?: boolean }
): Promise<{ result?: QueryResultSet; error?: string; queryType: QueryType }> {
  const trimmed = sql.trim();
  const queryType = detectQueryType(trimmed);

  await new Promise((r) => setTimeout(r, 320));

  if (!trimmed) {
    return { error: 'SQL editor is empty. Enter a valid PostgreSQL statement.', queryType };
  }

  if (queryType === 'mutation' && options?.readOnly) {
    return {
      error: 'Blocked by Read-Only Mode: INSERT, UPDATE, DELETE, and DDL statements are disabled for this database.',
      queryType,
    };
  }

  const upper = trimmed.toUpperCase();

  if (upper.includes('CUSTOMER_EMAIL') && upper.includes('FROM ORDERS')) {
    return {
      error: 'ERROR: column "customer_email" does not exist in relation "orders". Did you mean to JOIN "customers"?',
      queryType,
    };
  }

  if (!upper.startsWith('SELECT') && !upper.startsWith('WITH') && !upper.startsWith('EXPLAIN') && queryType === 'read') {
    return {
      error: `ERROR: syntax error near "${trimmed.split(/\s+/)[0]}". Expected SELECT, WITH, INSERT, UPDATE, or DELETE.`,
      queryType,
    };
  }

  if (queryType === 'mutation') {
    return {
      queryType,
      result: {
        columns: [
          { name: 'status', type: 'text' },
          { name: 'affected_rows', type: 'integer' },
          { name: 'statement', type: 'text' },
        ],
        rows: [
          {
            status: 'COMMITTED (Simulated)',
            affected_rows: 1,
            statement: trimmed.split('\n')[0].slice(0, 72),
          },
        ],
        rowCount: 1,
        affectedRows: 1,
        executionTimeMs: 19,
      },
    };
  }

  // Intelligent pattern matching against Acme Commerce dataset
  if (upper.includes('CUSTOMERS') && upper.includes('ORDERS') && upper.includes('SUM')) {
    const joined = SAMPLE_CUSTOMERS.slice(0, 10).map((c, idx) => ({
      name: c.name,
      country: c.country,
      revenue: SAMPLE_ORDERS[idx]?.total_amount ?? 24500,
    }));
    return {
      queryType,
      result: {
        columns: [
          { name: 'name', type: 'varchar' },
          { name: 'country', type: 'varchar' },
          { name: 'revenue', type: 'numeric' },
        ],
        rows: joined,
        rowCount: joined.length,
        executionTimeMs: 24,
      },
    };
  }

  if (upper.includes('PRODUCTS') && (upper.includes('STOCK_QUANTITY') || upper.includes('LOW'))) {
    const low = SAMPLE_PRODUCTS.filter((p) => p.stock_quantity < 15).map((p) => ({
      id: p.id,
      name: p.name,
      category: SAMPLE_CATEGORIES.find((c) => c.id === p.category_id)?.name ?? 'General',
      price: p.price,
      stock_quantity: p.stock_quantity,
    }));
    return {
      queryType,
      result: {
        columns: [
          { name: 'id', type: 'bigint' },
          { name: 'name', type: 'varchar' },
          { name: 'category', type: 'varchar' },
          { name: 'price', type: 'numeric' },
          { name: 'stock_quantity', type: 'integer' },
        ],
        rows: low,
        rowCount: low.length,
        executionTimeMs: 15,
      },
    };
  }

  if (upper.includes('PAYMENTS')) {
    return { queryType, result: getSampleRowsForTable('payments') };
  }
  if (upper.includes('ORDER_ITEMS')) {
    return { queryType, result: getSampleRowsForTable('order_items') };
  }
  if (upper.includes('PRODUCTS')) {
    return { queryType, result: getSampleRowsForTable('products') };
  }
  if (upper.includes('ORDERS')) {
    return { queryType, result: getSampleRowsForTable('orders') };
  }
  if (upper.includes('CATEGORIES')) {
    return { queryType, result: getSampleRowsForTable('categories') };
  }

  return { queryType, result: getSampleRowsForTable('customers') };
}

export async function testPostgresConnection(params: {
  host: string;
  port: number;
  database: string;
  username: string;
  sslMode: SSLMode;
}): Promise<{ ok: boolean; latencyMs: number; version?: string; error?: string }> {
  await new Promise((r) => setTimeout(r, 850));
  if (!params.host.trim() || !params.database.trim() || !params.username.trim()) {
    return {
      ok: false,
      latencyMs: 0,
      error: 'Host, database name, and username are required to establish a PostgreSQL handshake.',
    };
  }
  if (params.host.includes('invalid') || params.host.includes('fail')) {
    return {
      ok: false,
      latencyMs: 0,
      error: `FATAL: could not resolve host "${params.host}" on port ${params.port}. Verify firewall and SSL mode (${params.sslMode}).`,
    };
  }
  return {
    ok: true,
    latencyMs: 19,
    version: 'PostgreSQL 16.4 (TLS 1.3 Verified)',
  };
}

export function buildExportPayload(datasetKey: string, format: ExportFormat): {
  content: string;
  filename: string;
  mimeType: string;
} {
  let result: QueryResultSet;
  if (datasetKey === 'top_customers') {
    result = {
      columns: [
        { name: 'name', type: 'varchar' },
        { name: 'country', type: 'varchar' },
        { name: 'revenue_inr', type: 'numeric' },
      ],
      rows: SAMPLE_CUSTOMERS.slice(0, 10).map((c, idx) => ({
        name: c.name,
        country: c.country,
        revenue_inr: SAMPLE_ORDERS[idx]?.total_amount ?? 24500,
      })),
      rowCount: 10,
      executionTimeMs: 20,
    };
  } else if (datasetKey === 'low_stock') {
    result = getSampleRowsForTable('products');
  } else if (datasetKey === 'payments') {
    result = getSampleRowsForTable('payments');
  } else if (datasetKey === 'monthly_revenue') {
    result = {
      columns: [
        { name: 'month', type: 'varchar' },
        { name: 'revenue_inr', type: 'numeric' },
        { name: 'orders', type: 'integer' },
        { name: 'new_customers', type: 'integer' },
      ],
      rows: REVENUE_BY_MONTH,
      rowCount: REVENUE_BY_MONTH.length,
      executionTimeMs: 18,
    };
  } else {
    result = getSampleRowsForTable('orders');
  }

  if (format === 'CSV') {
    return {
      content: rowsToCSV(result.columns, result.rows),
      filename: `${datasetKey}.csv`,
      mimeType: 'text/csv;charset=utf-8;',
    };
  }
  if (format === 'XLSX') {
    return {
      content: rowsToExcelXML(result.columns, result.rows, datasetKey),
      filename: `${datasetKey}.xls`,
      mimeType: 'application/vnd.ms-excel',
    };
  }
  return {
    content: JSON.stringify(result.rows, null, 2),
    filename: `${datasetKey}.json`,
    mimeType: 'application/json',
  };
}
