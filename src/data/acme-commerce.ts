import type {
  AIInsight,
  AuditLogEntry,
  ConversationSession,
  DatabaseConnection,
  ExportItem,
  QueryHistoryItem,
  TableSchema,
  TeamMember,
  Workspace,
} from '@/types';

export const WORKSPACES: Workspace[] = [
  {
    id: 'ws-acme',
    name: 'Acme Corp',
    slug: 'acme-corp',
    plan: 'Pro',
    memberCount: 6,
  },
  {
    id: 'ws-sandbox',
    name: 'Personal Sandbox',
    slug: 'personal-sandbox',
    plan: 'Starter',
    memberCount: 1,
  },
];

export const INITIAL_DATABASES: DatabaseConnection[] = [];

// Core relational sample records with consistent foreign keys
export const SAMPLE_CATEGORIES = [
  { id: 1, name: 'Electronics & Audio' },
  { id: 2, name: 'Workstation Gear' },
  { id: 3, name: 'Smart Home' },
  { id: 4, name: 'Wearables' },
  { id: 5, name: 'Accessories' },
];

export const SAMPLE_CUSTOMERS = [
  { id: 101, name: 'Aarav Mehta', email: 'aarav.mehta@fintech.in', country: 'India', created_at: '2026-01-14' },
  { id: 102, name: 'Priya Nair', email: 'priya.nair@cloudscale.in', country: 'India', created_at: '2026-01-22' },
  { id: 103, name: 'Rohan Kulkarni', email: 'rohan@kulkarnistudio.in', country: 'India', created_at: '2026-02-05' },
  { id: 104, name: 'Ananya Sharma', email: 'ananya.s@veritaslabs.co', country: 'India', created_at: '2026-02-18' },
  { id: 105, name: 'Vikramaditya Rao', email: 'vikram@raoventures.in', country: 'India', created_at: '2026-03-03' },
  { id: 106, name: 'Meera Iyer', email: 'meera.iyer@designcraft.io', country: 'Singapore', created_at: '2026-03-19' },
  { id: 107, name: 'Kabir Malhotra', email: 'kabir@malhotraops.in', country: 'India', created_at: '2026-04-08' },
  { id: 108, name: 'Sneha Deshmukh', email: 'sneha@puneai.dev', country: 'India', created_at: '2026-05-11' },
  { id: 109, name: 'Devansh Kapoor', email: 'devansh@kapoor.org', country: 'UAE', created_at: '2026-06-02' },
  { id: 110, name: 'Ishita Banerjee', email: 'ishita@bengaltech.in', country: 'India', created_at: '2026-06-21' },
  { id: 111, name: 'Siddharth Verma', email: 'sid@vermacapital.in', country: 'India', created_at: '2026-07-15' },
  { id: 112, name: 'Neha Joshi', email: 'neha.joshi@stackpulse.io', country: 'United Kingdom', created_at: '2026-08-09' },
];

export const SAMPLE_PRODUCTS = [
  { id: 201, name: 'Studio ANC Headphones Pro', category_id: 1, price: 24500, stock_quantity: 42 },
  { id: 202, name: 'ErgoKey Mechanical Keyboard', category_id: 2, price: 14800, stock_quantity: 6 },
  { id: 203, name: 'UltraWide 34" Creator Dock', category_id: 2, price: 48900, stock_quantity: 14 },
  { id: 204, name: 'Aura Smart Desk Lamp', category_id: 3, price: 7900, stock_quantity: 5 },
  { id: 205, name: 'Pulse Titanium Watch S3', category_id: 4, price: 32500, stock_quantity: 19 },
  { id: 206, name: 'Thunderbolt 4 Hub 12-in-1', category_id: 5, price: 11200, stock_quantity: 8 },
  { id: 207, name: 'Acoustic Studio Monitor Pair', category_id: 1, price: 38400, stock_quantity: 11 },
  { id: 208, name: 'GaN 140W Travel Charger', category_id: 5, price: 5400, stock_quantity: 64 },
  { id: 209, name: 'Smart Air Quality Sensor', category_id: 3, price: 9600, stock_quantity: 4 },
  { id: 210, name: 'Carbon Laptop Stand Pro', category_id: 2, price: 6800, stock_quantity: 27 },
];

export const SAMPLE_ORDERS = [
  { id: 5001, customer_id: 101, total_amount: 146700, status: 'delivered', created_at: '2026-12-09 11:24:00' },
  { id: 5002, customer_id: 102, total_amount: 118400, status: 'delivered', created_at: '2026-12-08 16:40:00' },
  { id: 5003, customer_id: 103, total_amount: 97800, status: 'shipped', created_at: '2026-12-08 09:15:00' },
  { id: 5004, customer_id: 104, total_amount: 84200, status: 'delivered', created_at: '2026-12-07 19:05:00' },
  { id: 5005, customer_id: 105, total_amount: 76900, status: 'processing', created_at: '2026-12-07 14:12:00' },
  { id: 5006, customer_id: 106, total_amount: 68500, status: 'delivered', created_at: '2026-12-06 10:50:00' },
  { id: 5007, customer_id: 107, total_amount: 59400, status: 'delivered', created_at: '2026-12-05 18:30:00' },
  { id: 5008, customer_id: 108, total_amount: 53200, status: 'shipped', created_at: '2026-12-04 13:44:00' },
  { id: 5009, customer_id: 109, total_amount: 48900, status: 'delivered', created_at: '2026-12-03 15:20:00' },
  { id: 5010, customer_id: 110, total_amount: 42600, status: 'pending', created_at: '2026-12-02 09:05:00' },
  { id: 5011, customer_id: 111, total_amount: 32500, status: 'cancelled', created_at: '2026-12-01 20:11:00' },
  { id: 5012, customer_id: 112, total_amount: 24500, status: 'delivered', created_at: '2026-12-01 11:08:00' },
];

export const SAMPLE_ORDER_ITEMS = [
  { id: 9001, order_id: 5001, product_id: 203, quantity: 3, unit_price: 48900 },
  { id: 9002, order_id: 5002, product_id: 201, quantity: 2, unit_price: 24500 },
  { id: 9003, order_id: 5002, product_id: 207, quantity: 1, unit_price: 38400 },
  { id: 9004, order_id: 5003, product_id: 203, quantity: 2, unit_price: 48900 },
  { id: 9005, order_id: 5004, product_id: 205, quantity: 2, unit_price: 32500 },
  { id: 9006, order_id: 5005, product_id: 201, quantity: 2, unit_price: 24500 },
  { id: 9007, order_id: 5006, product_id: 202, quantity: 3, unit_price: 14800 },
  { id: 9008, order_id: 5007, product_id: 206, quantity: 4, unit_price: 11200 },
  { id: 9009, order_id: 5008, product_id: 205, quantity: 1, unit_price: 32500 },
  { id: 9010, order_id: 5009, product_id: 203, quantity: 1, unit_price: 48900 },
];

export const SAMPLE_PAYMENTS = [
  { id: 7001, order_id: 5001, payment_method: 'UPI', payment_status: 'captured', amount: 146700 },
  { id: 7002, order_id: 5002, payment_method: 'Credit Card', payment_status: 'captured', amount: 118400 },
  { id: 7003, order_id: 5003, payment_method: 'NetBanking', payment_status: 'captured', amount: 97800 },
  { id: 7004, order_id: 5004, payment_method: 'UPI', payment_status: 'captured', amount: 84200 },
  { id: 7005, order_id: 5005, payment_method: 'Credit Card', payment_status: 'authorized', amount: 76900 },
  { id: 7006, order_id: 5006, payment_method: 'UPI', payment_status: 'captured', amount: 68500 },
  { id: 7007, order_id: 5007, payment_method: 'Debit Card', payment_status: 'captured', amount: 59400 },
  { id: 7008, order_id: 5008, payment_method: 'UPI', payment_status: 'captured', amount: 53200 },
  { id: 7009, order_id: 5009, payment_method: 'Credit Card', payment_status: 'captured', amount: 48900 },
  { id: 7010, order_id: 5010, payment_method: 'UPI', payment_status: 'pending', amount: 42600 },
  { id: 7011, order_id: 5011, payment_method: 'Credit Card', payment_status: 'refunded', amount: 32500 },
  { id: 7012, order_id: 5012, payment_method: 'UPI', payment_status: 'captured', amount: 24500 },
];

export const ACME_SCHEMA_TABLES: TableSchema[] = [
  {
    name: 'customers',
    schema: 'public',
    description: 'Registered B2B and retail customer accounts with regional billing metadata.',
    rowCount: 14820,
    sizeMb: 184,
    lastAccessed: '2 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Unique customer surrogate ID' },
      { name: 'name', type: 'varchar(120)', nullable: false, description: 'Customer full name or organization' },
      { name: 'email', type: 'varchar(255)', nullable: false, description: 'Verified account email address' },
      { name: 'country', type: 'varchar(80)', nullable: false, defaultValue: "'India'", description: 'Primary shipping country' },
      { name: 'created_at', type: 'timestamptz', nullable: false, defaultValue: 'now()', description: 'Account registration timestamp' },
    ],
    indexes: [
      { name: 'customers_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_customers_email', columns: ['email'], unique: true, method: 'btree' },
      { name: 'idx_customers_country', columns: ['country'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'orders',
    schema: 'public',
    description: 'Customer purchase orders, lifecycle status, and INR settlement totals.',
    rowCount: 42310,
    sizeMb: 512,
    lastAccessed: '1 min ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Order identifier' },
      { name: 'customer_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'customers', column: 'id' }, description: 'Purchasing customer FK' },
      { name: 'total_amount', type: 'numeric(12,2)', nullable: false, description: 'Order total in INR' },
      { name: 'status', type: 'varchar(32)', nullable: false, defaultValue: "'pending'", description: 'pending, processing, shipped, delivered, cancelled' },
      { name: 'created_at', type: 'timestamptz', nullable: false, defaultValue: 'now()', description: 'Order placement timestamp' },
    ],
    indexes: [
      { name: 'orders_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_orders_customer_created', columns: ['customer_id', 'created_at'], unique: false, method: 'btree' },
      { name: 'idx_orders_status', columns: ['status'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'products',
    schema: 'public',
    description: 'Active SKU catalog with unit pricing in INR and warehouse stock counts.',
    rowCount: 1240,
    sizeMb: 28,
    lastAccessed: '6 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Product SKU ID' },
      { name: 'name', type: 'varchar(180)', nullable: false, description: 'Display product title' },
      { name: 'category_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'categories', column: 'id' }, description: 'Catalog category FK' },
      { name: 'price', type: 'numeric(10,2)', nullable: false, description: 'Unit list price in INR' },
      { name: 'stock_quantity', type: 'integer', nullable: false, defaultValue: '0', description: 'Available inventory units' },
    ],
    indexes: [
      { name: 'products_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_products_category', columns: ['category_id'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'order_items',
    schema: 'public',
    description: 'Line items linking orders to specific products with historical unit price.',
    rowCount: 54120,
    sizeMb: 460,
    lastAccessed: '8 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Line item ID' },
      { name: 'order_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'orders', column: 'id' }, description: 'Parent order FK' },
      { name: 'product_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'products', column: 'id' }, description: 'Purchased product FK' },
      { name: 'quantity', type: 'integer', nullable: false, description: 'Units ordered' },
      { name: 'unit_price', type: 'numeric(10,2)', nullable: false, description: 'Captured unit price in INR' },
    ],
    indexes: [
      { name: 'order_items_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_order_items_order', columns: ['order_id'], unique: false, method: 'btree' },
      { name: 'idx_order_items_product', columns: ['product_id'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'payments',
    schema: 'public',
    description: 'Payment gateway transactions across UPI, cards, and NetBanking.',
    rowCount: 41890,
    sizeMb: 390,
    lastAccessed: '12 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Payment attempt ID' },
      { name: 'order_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'orders', column: 'id' }, description: 'Associated order FK' },
      { name: 'payment_method', type: 'varchar(40)', nullable: false, description: 'UPI, Credit Card, Debit Card, NetBanking' },
      { name: 'payment_status', type: 'varchar(32)', nullable: false, description: 'captured, authorized, pending, refunded, failed' },
      { name: 'amount', type: 'numeric(12,2)', nullable: false, description: 'Settlement amount in INR' },
    ],
    indexes: [
      { name: 'payments_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_payments_order', columns: ['order_id'], unique: false, method: 'btree' },
      { name: 'idx_payments_status', columns: ['payment_status'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'categories',
    schema: 'public',
    description: 'Top-level merchandising categories for storefront navigation and reporting.',
    rowCount: 18,
    sizeMb: 1,
    lastAccessed: '24 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true, description: 'Category ID' },
      { name: 'name', type: 'varchar(100)', nullable: false, description: 'Category display name' },
    ],
    indexes: [{ name: 'categories_pkey', columns: ['id'], unique: true, method: 'btree' }],
  },
  {
    name: 'users',
    schema: 'public',
    description: 'Internal operators, fulfillment staff, and storefront admin accounts.',
    rowCount: 142,
    sizeMb: 4,
    lastAccessed: '1 hr ago',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true, description: 'Operator UUID' },
      { name: 'full_name', type: 'varchar(120)', nullable: false },
      { name: 'email', type: 'varchar(255)', nullable: false },
      { name: 'role', type: 'varchar(40)', nullable: false, defaultValue: "'analyst'" },
      { name: 'last_login_at', type: 'timestamptz', nullable: true },
    ],
    indexes: [
      { name: 'users_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_users_email', columns: ['email'], unique: true, method: 'btree' },
    ],
  },
  {
    name: 'inventory',
    schema: 'public',
    description: 'Warehouse-level stock snapshots, reorder thresholds, and restock ETAs.',
    rowCount: 3720,
    sizeMb: 42,
    lastAccessed: '18 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true },
      { name: 'product_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'products', column: 'id' } },
      { name: 'warehouse_code', type: 'varchar(24)', nullable: false },
      { name: 'available_units', type: 'integer', nullable: false },
      { name: 'reorder_point', type: 'integer', nullable: false, defaultValue: '10' },
    ],
    indexes: [
      { name: 'inventory_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_inventory_product', columns: ['product_id'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'subscriptions',
    schema: 'public',
    description: 'Recurring Acme Pro warranty and enterprise hardware care plans.',
    rowCount: 2890,
    sizeMb: 36,
    lastAccessed: '3 hrs ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true },
      { name: 'customer_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'customers', column: 'id' } },
      { name: 'plan_name', type: 'varchar(64)', nullable: false },
      { name: 'monthly_inr', type: 'numeric(10,2)', nullable: false },
      { name: 'status', type: 'varchar(24)', nullable: false },
    ],
    indexes: [
      { name: 'subscriptions_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_subs_customer', columns: ['customer_id'], unique: false, method: 'btree' },
    ],
  },
  {
    name: 'transactions',
    schema: 'public',
    description: 'Immutable financial ledger entries reconciled with payment settlements.',
    rowCount: 48620,
    sizeMb: 680,
    lastAccessed: '40 mins ago',
    columns: [
      { name: 'id', type: 'bigint', nullable: false, isPrimaryKey: true },
      { name: 'payment_id', type: 'bigint', nullable: false, isForeignKey: true, references: { table: 'payments', column: 'id' } },
      { name: 'entry_type', type: 'varchar(24)', nullable: false, description: 'credit, debit, fee, refund' },
      { name: 'amount_inr', type: 'numeric(12,2)', nullable: false },
      { name: 'settled_at', type: 'timestamptz', nullable: false },
    ],
    indexes: [
      { name: 'transactions_pkey', columns: ['id'], unique: true, method: 'btree' },
      { name: 'idx_transactions_payment', columns: ['payment_id'], unique: false, method: 'btree' },
    ],
  },
];

// Dashboard & Analytics time series (aligned with Acme Commerce)
export const QUERY_ACTIVITY_SERIES = [
  { day: 'Dec 01', voiceQueries: 28, sqlQueries: 16, avgLatencyMs: 38 },
  { day: 'Dec 02', voiceQueries: 34, sqlQueries: 21, avgLatencyMs: 41 },
  { day: 'Dec 03', voiceQueries: 31, sqlQueries: 19, avgLatencyMs: 35 },
  { day: 'Dec 04', voiceQueries: 46, sqlQueries: 24, avgLatencyMs: 39 },
  { day: 'Dec 05', voiceQueries: 52, sqlQueries: 29, avgLatencyMs: 34 },
  { day: 'Dec 06', voiceQueries: 39, sqlQueries: 18, avgLatencyMs: 31 },
  { day: 'Dec 07', voiceQueries: 44, sqlQueries: 22, avgLatencyMs: 33 },
  { day: 'Dec 08', voiceQueries: 58, sqlQueries: 31, avgLatencyMs: 29 },
  { day: 'Dec 09', voiceQueries: 64, sqlQueries: 36, avgLatencyMs: 27 },
  { day: 'Dec 10', voiceQueries: 71, sqlQueries: 39, avgLatencyMs: 25 },
];

export const TABLE_DISTRIBUTION_SERIES = [
  { name: 'order_items', rows: 54120, color: '#1A5F3D' },
  { name: 'transactions', rows: 48620, color: '#23784F' },
  { name: 'orders', rows: 42310, color: '#67B98B' },
  { name: 'payments', rows: 41890, color: '#164029' },
  { name: 'customers', rows: 14820, color: '#BAC4BF' },
];

export const REVENUE_BY_MONTH = [
  { month: 'Jan', revenue: 1840000, orders: 2680, newCustomers: 890 },
  { month: 'Feb', revenue: 2015000, orders: 2840, newCustomers: 940 },
  { month: 'Mar', revenue: 2390000, orders: 3120, newCustomers: 1080 },
  { month: 'Apr', revenue: 2260000, orders: 2980, newCustomers: 990 },
  { month: 'May', revenue: 2680000, orders: 3420, newCustomers: 1180 },
  { month: 'Jun', revenue: 2940000, orders: 3690, newCustomers: 1290 },
  { month: 'Jul', revenue: 2810000, orders: 3510, newCustomers: 1210 },
  { month: 'Aug', revenue: 3190000, orders: 3890, newCustomers: 1360 },
  { month: 'Sep', revenue: 3420000, orders: 4110, newCustomers: 1440 },
  { month: 'Oct', revenue: 3890000, orders: 4520, newCustomers: 1620 },
  { month: 'Nov', revenue: 4320000, orders: 4980, newCustomers: 1790 },
  { month: 'Dec', revenue: 4685000, orders: 5210, newCustomers: 1940 },
];

export const REVENUE_BY_CATEGORY = [
  { category: 'Workstation Gear', revenue: 1642000, share: 35 },
  { category: 'Electronics & Audio', revenue: 1314000, share: 28 },
  { category: 'Wearables', revenue: 843000, share: 18 },
  { category: 'Smart Home', revenue: 515000, share: 11 },
  { category: 'Accessories', revenue: 371000, share: 8 },
];

export const TOP_PRODUCTS_SERIES = [
  { name: 'UltraWide 34" Dock', revenue: 978000, units: 200 },
  { name: 'Studio ANC Headphones', revenue: 735000, units: 300 },
  { name: 'Pulse Titanium Watch', revenue: 650000, units: 200 },
  { name: 'Acoustic Monitor Pair', revenue: 537600, units: 140 },
  { name: 'ErgoKey Keyboard', revenue: 444000, units: 300 },
];

export const PAYMENT_STATUS_DISTRIBUTION = [
  { status: 'Captured', count: 36840, amount: 4120000, color: '#23784F' },
  { status: 'Authorized', count: 2410, amount: 285000, color: '#1A5F3D' },
  { status: 'Pending', count: 1420, amount: 162000, color: '#67B98B' },
  { status: 'Refunded', count: 840, amount: 89000, color: '#BAC4BF' },
  { status: 'Failed', count: 380, amount: 29000, color: '#D03839' },
];

export const INITIAL_QUERY_HISTORY: QueryHistoryItem[] = [
  {
    id: 'qh-1',
    name: 'Top 10 customers by revenue (Dec)',
    sql: `SELECT\n    c.name,\n    SUM(o.total_amount) AS revenue\nFROM customers c\nJOIN orders o\n    ON c.id = o.customer_id\nGROUP BY c.name\nORDER BY revenue DESC\nLIMIT 10;`,
    databaseId: 'db-acme-prod',
    databaseName: 'Acme Commerce',
    status: 'success',
    type: 'read',
    durationMs: 24,
    rowCount: 10,
    timestamp: '2 mins ago',
    source: 'voice',
  },
  {
    id: 'qh-2',
    name: 'Low-stock SKU alert (< 10 units)',
    sql: `SELECT p.id, p.name, c.name AS category, p.stock_quantity, p.price\nFROM products p\nJOIN categories c ON c.id = p.category_id\nWHERE p.stock_quantity < 10\nORDER BY p.stock_quantity ASC;`,
    databaseId: 'db-acme-prod',
    databaseName: 'Acme Commerce',
    status: 'success',
    type: 'read',
    durationMs: 14,
    rowCount: 4,
    timestamp: '19 mins ago',
    source: 'voice',
  },
  {
    id: 'qh-3',
    name: 'Monthly revenue & order volume',
    sql: `SELECT DATE_TRUNC('month', created_at) AS month, COUNT(*) AS orders, SUM(total_amount) AS revenue\nFROM orders\nWHERE status != 'cancelled'\nGROUP BY 1\nORDER BY 1 DESC\nLIMIT 6;`,
    databaseId: 'db-acme-analytics',
    databaseName: 'Acme Analytics Replica',
    status: 'success',
    type: 'read',
    durationMs: 62,
    rowCount: 6,
    timestamp: '1 hr ago',
    source: 'analytics',
  },
  {
    id: 'qh-4',
    name: 'UPI payment capture rate check',
    sql: `SELECT payment_method, payment_status, COUNT(*) AS tx_count, SUM(amount) AS total_inr\nFROM payments\nGROUP BY payment_method, payment_status\nORDER BY total_inr DESC;`,
    databaseId: 'db-acme-prod',
    databaseName: 'Acme Commerce',
    status: 'success',
    type: 'read',
    durationMs: 31,
    rowCount: 8,
    timestamp: '3 hrs ago',
    source: 'sql_editor',
  },
  {
    id: 'qh-5',
    name: 'Restock Aura Smart Desk Lamp',
    sql: `UPDATE products\nSET stock_quantity = stock_quantity + 50\nWHERE id = 204;`,
    databaseId: 'db-acme-staging',
    databaseName: 'Acme Staging',
    status: 'success',
    type: 'mutation',
    durationMs: 12,
    rowCount: 1,
    timestamp: '5 hrs ago',
    source: 'chat',
  },
  {
    id: 'qh-6',
    name: 'Invalid column in orders export',
    sql: `SELECT id, customer_email, total_amount FROM orders WHERE created_at >= NOW() - INTERVAL '7 days';`,
    databaseId: 'db-acme-prod',
    databaseName: 'Acme Commerce',
    status: 'error',
    type: 'read',
    durationMs: 8,
    rowCount: 0,
    timestamp: 'Yesterday',
    source: 'sql_editor',
    errorMessage: 'ERROR: column "customer_email" does not exist in table "orders" (HINT: join customers on customer_id)',
  },
];

export const INITIAL_EXPORTS: ExportItem[] = [
  {
    id: 'exp-1',
    name: 'december_top_customers_revenue',
    format: 'CSV',
    sourceQuery: 'SELECT c.name, SUM(o.total_amount) AS revenue FROM customers c JOIN orders o ...',
    recordCount: 10,
    fileSizeLabel: '1.8 KB',
    createdAt: 'Dec 10, 2026 · 14:10',
    databaseName: 'Acme Commerce',
    datasetKey: 'top_customers',
  },
  {
    id: 'exp-2',
    name: 'low_stock_inventory_audit_q4',
    format: 'XLSX',
    sourceQuery: 'SELECT p.id, p.name, c.name AS category, p.stock_quantity FROM products p ...',
    recordCount: 10,
    fileSizeLabel: '14.2 KB',
    createdAt: 'Dec 10, 2026 · 11:45',
    databaseName: 'Acme Commerce',
    datasetKey: 'low_stock',
  },
  {
    id: 'exp-3',
    name: 'upi_settlements_ledger_dec',
    format: 'JSON',
    sourceQuery: 'SELECT id, order_id, payment_method, payment_status, amount FROM payments ...',
    recordCount: 12,
    fileSizeLabel: '4.6 KB',
    createdAt: 'Dec 09, 2026 · 18:22',
    databaseName: 'Acme Commerce',
    datasetKey: 'payments',
  },
  {
    id: 'exp-4',
    name: 'monthly_revenue_summary_2026',
    format: 'CSV',
    sourceQuery: 'SELECT month, revenue, orders, new_customers FROM monthly_rollup ...',
    recordCount: 12,
    fileSizeLabel: '2.1 KB',
    createdAt: 'Dec 08, 2026 · 09:30',
    databaseName: 'Acme Analytics Replica',
    datasetKey: 'monthly_revenue',
  },
];

export const AI_INSIGHTS: AIInsight[] = [
  {
    id: 'ins-1',
    severity: 'warning',
    category: 'inventory',
    title: '4 high-velocity SKUs are below reorder threshold',
    description:
      'Smart Air Quality Sensor (4 left), Aura Smart Desk Lamp (5 left), ErgoKey Keyboard (6 left), and Thunderbolt 4 Hub (8 left) may stock out within 72 hours.',
    metricLabel: '4 SKUs < 10 units',
    suggestedPrompt: 'Which products are running low?',
    suggestedSql:
      'SELECT p.id, p.name, p.stock_quantity, p.price FROM products p WHERE p.stock_quantity < 10 ORDER BY p.stock_quantity ASC;',
  },
  {
    id: 'ins-2',
    severity: 'positive',
    category: 'revenue',
    title: 'December revenue pacing +8.4% above November',
    description:
      'Workstation Gear leads growth at ₹16,42,000 (35% share), with UPI accounting for 52% of captured order volume.',
    metricLabel: '+8.4% MoM',
    suggestedPrompt: 'Compare monthly sales across this year.',
    suggestedSql:
      "SELECT DATE_TRUNC('month', created_at) AS month, SUM(total_amount) AS revenue FROM orders GROUP BY 1 ORDER BY 1;",
  },
  {
    id: 'ins-3',
    severity: 'info',
    category: 'performance',
    title: 'Index coverage healthy at 99.2% cache hit ratio',
    description:
      'Composite index idx_orders_customer_created kept top-customer aggregations under 25 ms across 42,310 order rows.',
    metricLabel: '24 ms avg p95',
    suggestedPrompt: 'Explain my database structure and foreign keys.',
    suggestedSql:
      "SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename;",
  },
];

export const INITIAL_CONVERSATIONS: ConversationSession[] = [
  {
    id: 'conv-default',
    title: 'Live Session',
    databaseId: 'env-default',
    updatedAt: 'Now',
    preview: 'Results will appear here when you ask about your data.',
    messages: [],
  },
];

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Alex Rivera',
    email: 'alex.rivera@acme.io',
    role: 'Owner',
    status: 'Active',
    lastActive: 'Online now',
    avatarInitials: 'AR',
  },
  {
    id: 'tm-2',
    name: 'Priya Nair',
    email: 'priya.nair@acme.io',
    role: 'Admin',
    status: 'Active',
    lastActive: '12 mins ago',
    avatarInitials: 'PN',
  },
  {
    id: 'tm-3',
    name: 'Kabir Malhotra',
    email: 'kabir.m@acme.io',
    role: 'Analyst',
    status: 'Active',
    lastActive: '2 hrs ago',
    avatarInitials: 'KM',
  },
  {
    id: 'tm-4',
    name: 'Meera Iyer',
    email: 'meera.i@acme.io',
    role: 'Read-only',
    status: 'Invited',
    lastActive: 'Pending invite',
    avatarInitials: 'MI',
  },
];

export const AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    actor: 'Alex Rivera',
    action: 'Executed voice SELECT query (10 rows)',
    target: 'customers, orders',
    database: 'Acme Commerce',
    timestamp: 'Dec 10, 2026 · 14:21',
    risk: 'low',
  },
  {
    id: 'aud-2',
    actor: 'Alex Rivera',
    action: 'Confirmed UPDATE mutation (1 row)',
    target: 'products (id=204)',
    database: 'Acme Staging',
    timestamp: 'Dec 10, 2026 · 09:12',
    risk: 'medium',
  },
  {
    id: 'aud-3',
    actor: 'Priya Nair',
    action: 'Exported CSV ledger report (12 rows)',
    target: 'payments',
    database: 'Acme Commerce',
    timestamp: 'Dec 09, 2026 · 18:22',
    risk: 'low',
  },
  {
    id: 'aud-4',
    actor: 'System Guardrail',
    action: 'Blocked unconfirmed DELETE attempt',
    target: 'orders',
    database: 'Acme Commerce',
    timestamp: 'Dec 08, 2026 · 16:04',
    risk: 'high',
  },
];
