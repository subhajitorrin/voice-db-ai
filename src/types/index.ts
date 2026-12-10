export type ConnectionStatusType = 'connected' | 'mock' | 'connecting' | 'error' | 'disconnected';

export type SSLMode = 'disable' | 'require' | 'verify-ca' | 'verify-full';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  plan: 'Starter' | 'Pro' | 'Enterprise';
  memberCount: number;
}

export interface DatabaseConnection {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  connectionUrl?: string;
  useEnvDefault?: boolean;
  sslMode: SSLMode;
  status: ConnectionStatusType;
  latencyMs: number;
  postgresVersion: string;
  sizeLabel: string;
  tableCount: number;
  recordCount: number;
  readOnly: boolean;
  isMock: boolean;
  lastSyncedAt: string;
}

export interface ColumnDefinition {
  name: string;
  type: string;
  nullable: boolean;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  references?: {
    table: string;
    column: string;
  };
  defaultValue?: string;
  description?: string;
}

export interface IndexDefinition {
  name: string;
  columns: string[];
  unique: boolean;
  method: 'btree' | 'hash' | 'gin';
}

export interface TableSchema {
  name: string;
  schema: string;
  description: string;
  rowCount: number;
  sizeMb: number;
  columns: ColumnDefinition[];
  indexes: IndexDefinition[];
  lastAccessed: string;
}

export type QueryStatus = 'success' | 'error' | 'running' | 'pending_confirmation';
export type QueryType = 'read' | 'mutation';

export interface QueryResultSet {
  columns: { name: string; type: string }[];
  rows: Record<string, string | number | boolean | null>[];
  rowCount: number;
  executionTimeMs: number;
  affectedRows?: number;
  truncated?: boolean;
}

export interface QueryHistoryItem {
  id: string;
  name: string;
  sql: string;
  databaseId: string;
  databaseName: string;
  status: QueryStatus;
  type: QueryType;
  durationMs: number;
  rowCount: number;
  timestamp: string;
  source: 'voice' | 'chat' | 'sql_editor' | 'analytics';
  errorMessage?: string;
  sampleResults?: QueryResultSet;
}

export type ExportFormat = 'CSV' | 'XLSX' | 'JSON';

export interface ExportItem {
  id: string;
  name: string;
  format: ExportFormat;
  sourceQuery: string;
  recordCount: number;
  fileSizeLabel: string;
  createdAt: string;
  databaseName: string;
  datasetKey: string;
}

export type VoiceOrbState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'interrupted'
  | 'error';

export interface AssistantChartConfig {
  type: 'bar' | 'area' | 'line' | 'pie';
  title: string;
  xKey: string;
  yKey: string;
  yLabel?: string;
  isCurrency?: boolean;
  data: Record<string, string | number>[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  inputMode?: 'voice' | 'text';
  sql?: string;
  sqlStatus?: 'executed' | 'pending_confirmation' | 'error' | 'none';
  queryType?: QueryType;
  results?: QueryResultSet;
  previewResults?: QueryResultSet;
  chart?: AssistantChartConfig;
  insightNote?: string;
  errorMessage?: string;
}

export interface ConversationSession {
  id: string;
  title: string;
  databaseId: string;
  updatedAt: string;
  preview: string;
  messages: AssistantMessage[];
}

export interface AIInsight {
  id: string;
  severity: 'info' | 'warning' | 'positive';
  category: 'performance' | 'revenue' | 'inventory' | 'schema';
  title: string;
  description: string;
  metricLabel?: string;
  suggestedPrompt: string;
  suggestedSql: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Analyst' | 'Read-only';
  status: 'Active' | 'Invited';
  lastActive: string;
  avatarInitials: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  database: string;
  timestamp: string;
  risk: 'low' | 'medium' | 'high';
}

export interface ToastNotification {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export interface VoiceSettings {
  voiceId: 'aria' | 'orion' | 'nova' | 'atlas';
  speed: number;
  language: string;
  microphoneId: string;
  autoListen: boolean;
  allowInterruptions: boolean;
  mockMode: boolean;
}

export interface SecuritySettings {
  readOnlyMode: boolean;
  requireMutationConfirmation: boolean;
  maskSensitiveColumns: boolean;
  sessionTimeoutMinutes: number;
}

export type LiveWorkspacePhase =
  | 'idle'
  | 'thinking'
  | 'building'
  | 'executing'
  | 'completed'
  | 'error';

export type LiveWorkspaceAction =
  | 'SELECT'
  | 'CREATE'
  | 'INSERT'
  | 'UPDATE'
  | 'DELETE'
  | 'ALTER'
  | 'OTHER';

export interface LiveWorkspaceActivity {
  id: string;
  phase: LiveWorkspacePhase;
  action: LiveWorkspaceAction;
  tableName?: string;
  sql?: string;
  results?: QueryResultSet | null;
  message: string;
  updatedAt: number;
}
