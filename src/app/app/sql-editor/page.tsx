'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BookmarkPlus,
  CheckCircle2,
  Loader2,
  Play,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { SAMPLE_CUSTOMERS, SAMPLE_ORDERS } from '@/data/acme-commerce';
import { executeSimulatedSql } from '@/services/database-service';
import { explainSqlQuery } from '@/services/ai-service';
import type { QueryResultSet } from '@/types';
import { DatabaseSelector } from '@/components/ui/DatabaseSelector';
import { SchemaTree } from '@/components/schema/SchemaTree';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ErrorState } from '@/components/ui/States';
import { cn } from '@/lib/utils';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-[#090B10] font-mono text-xs text-[#929BAB]">
      Loading SQL editor...
    </div>
  ),
});

const DEFAULT_SQL = `SELECT
    c.name,
    SUM(o.total_amount) AS revenue
FROM customers c
JOIN orders o
    ON c.id = o.customer_id
GROUP BY c.name
ORDER BY revenue DESC
LIMIT 10;`;

const INITIAL_SQL_RESULT: QueryResultSet = {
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
  executionTimeMs: 24,
};

export default function SqlEditorPage() {
  const {
    activeDatabase,
    pendingSqlForEditor,
    setPendingSqlForEditor,
    addQueryHistory,
    securitySettings,
    pushToast,
  } = useApp();

  const [sql, setSql] = useState(() => pendingSqlForEditor ?? DEFAULT_SQL);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<QueryResultSet | null>(INITIAL_SQL_RESULT);
  const [error, setError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'results' | 'columns'>('results');
  const [confirmMutationOpen, setConfirmMutationOpen] = useState(false);

  const runQuery = useCallback(
    async (forceMutation = false) => {
      setError(null);
      setRunning(true);

      const upper = sql.trim().toUpperCase();
      const isMutation =
        upper.startsWith('INSERT') ||
        upper.startsWith('UPDATE') ||
        upper.startsWith('DELETE') ||
        upper.startsWith('DROP') ||
        upper.startsWith('ALTER');

      if (
        isMutation &&
        securitySettings.requireMutationConfirmation &&
        !forceMutation &&
        !securitySettings.readOnlyMode &&
        !activeDatabase.readOnly
      ) {
        setRunning(false);
        setConfirmMutationOpen(true);
        return;
      }

      const res = await executeSimulatedSql(sql, {
        readOnly: securitySettings.readOnlyMode || activeDatabase.readOnly,
      });

      setRunning(false);
      if (res.error) {
        setError(res.error);
        setResult(null);
        addQueryHistory({
          id: `qh-${Date.now()}`,
          name: sql.trim().split('\n')[0].slice(0, 46),
          sql,
          databaseId: activeDatabase.id,
          databaseName: activeDatabase.name,
          status: 'error',
          type: res.queryType,
          durationMs: 9,
          rowCount: 0,
          timestamp: 'Just now',
          source: 'sql_editor',
          errorMessage: res.error,
        });
      } else if (res.result) {
        setResult(res.result);
        setBottomTab('results');
        addQueryHistory({
          id: `qh-${Date.now()}`,
          name: sql.trim().split('\n')[0].slice(0, 46),
          sql,
          databaseId: activeDatabase.id,
          databaseName: activeDatabase.name,
          status: 'success',
          type: res.queryType,
          durationMs: res.result.executionTimeMs,
          rowCount: res.result.rowCount,
          timestamp: 'Just now',
          source: 'sql_editor',
        });
      }
    },
    [
      activeDatabase.id,
      activeDatabase.name,
      activeDatabase.readOnly,
      addQueryHistory,
      securitySettings.readOnlyMode,
      securitySettings.requireMutationConfirmation,
      sql,
    ]
  );

  // Clear pending SQL handoff after initialization
  useEffect(() => {
    if (pendingSqlForEditor) {
      setPendingSqlForEditor(null);
    }
  }, [pendingSqlForEditor, setPendingSqlForEditor]);

  const handleFormatSql = () => {
    const formatted = sql
      .replace(/\s+/g, ' ')
      .replace(/\b(SELECT|FROM|JOIN|LEFT JOIN|INNER JOIN|WHERE|GROUP BY|ORDER BY|LIMIT|ON)\b/gi, (m) => `\n${m.toUpperCase()}`)
      .trim();
    setSql(formatted);
    pushToast({ title: 'SQL formatted', variant: 'info' });
  };

  const handleExplain = () => {
    setExplanation(explainSqlQuery(sql));
  };

  const handleSaveQuery = () => {
    addQueryHistory({
      id: `qh-saved-${Date.now()}`,
      name: `Saved: ${sql.trim().split('\n')[0].slice(0, 36)}`,
      sql,
      databaseId: activeDatabase.id,
      databaseName: activeDatabase.name,
      status: 'success',
      type: 'read',
      durationMs: result?.executionTimeMs ?? 20,
      rowCount: result?.rowCount ?? 0,
      timestamp: 'Saved just now',
      source: 'sql_editor',
    });
    pushToast({
      title: 'Query saved to History',
      description: 'Accessible anytime from Query History.',
      variant: 'success',
    });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col lg:flex-row overflow-hidden">
      {/* Left Schema Explorer */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-[#242C3A] bg-[#0D1017]">
        <div className="border-b border-[#242C3A] p-3">
          <DatabaseSelector compact />
        </div>
        <SchemaTree
          compact
          onSelectTable={(tbl) => {
            pushToast({ title: `Selected ${tbl}`, description: 'Click a column to insert.', variant: 'info' });
          }}
          onInsertSnippet={(snippet) => setSql((prev) => `${prev}\n-- ${snippet}`)}
        />
      </aside>

      {/* Main Editor & Results Split */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#090B10]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242C3A] bg-[#0D1017] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => runQuery(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60 transition-colors"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              Run query
            </button>

            <button
              type="button"
              onClick={handleFormatSql}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
            >
              <Wand2 className="h-3.5 w-3.5 text-[#929BAB]" />
              Format SQL
            </button>

            <button
              type="button"
              onClick={handleExplain}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/40"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
              Explain query
            </button>

            <button
              type="button"
              onClick={handleSaveQuery}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#929BAB]" />
              Save query
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {running ? (
              <span className="text-[#F5B84B]">Executing...</span>
            ) : error ? (
              <span className="text-[#F06B75]">Failed</span>
            ) : result ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#32C48D]/25 bg-[#32C48D]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#32C48D]">
                <CheckCircle2 className="h-3 w-3" />
                {result.rowCount} rows · {result.executionTimeMs} ms
              </span>
            ) : null}
          </div>
        </div>

        {/* AI Query Explanation Banner */}
        {explanation && (
          <div className="flex items-start justify-between gap-3 border-b border-[#8B7CFF]/25 bg-[#8B7CFF]/8 px-4 py-2.5 text-xs text-[#E2E6EF]">
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[#8B7CFF] mt-0.5" />
              <span>{explanation}</span>
            </div>
            <button
              type="button"
              onClick={() => setExplanation(null)}
              className="text-[#929BAB] hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Monaco SQL Editor */}
        <div className="h-[46%] min-h-[220px] border-b border-[#242C3A]">
          <MonacoEditor
            height="100%"
            defaultLanguage="sql"
            value={sql}
            onChange={(val) => setSql(val ?? '')}
            beforeMount={(monaco) => {
              monaco.editor.defineTheme('voicedb-dark', {
                base: 'vs-dark',
                inherit: true,
                rules: [
                  { token: 'keyword', foreground: '8B7CFF', fontStyle: 'bold' },
                  { token: 'string', foreground: '32C48D' },
                  { token: 'number', foreground: 'F5B84B' },
                  { token: 'comment', foreground: '647084' },
                ],
                colors: {
                  'editor.background': '#090B10',
                  'editor.foreground': '#F5F7FA',
                  'editorLineNumber.foreground': '#4E596B',
                  'editorLineNumber.activeForeground': '#929BAB',
                  'editor.lineHighlightBackground': '#121722',
                  'editorCursor.foreground': '#8B7CFF',
                  'editor.selectionBackground': '#8B7CFF33',
                },
              });
            }}
            theme="voicedb-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              lineHeight: 22,
              fontFamily: 'var(--font-jetbrains), monospace',
              padding: { top: 14, bottom: 14 },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
            }}
          />
        </div>

        {/* Bottom Results Panel */}
        <div className="flex flex-1 flex-col overflow-hidden bg-[#0D1017]">
          <div className="flex items-center justify-between border-b border-[#242C3A] px-4 py-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBottomTab('results')}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  bottomTab === 'results'
                    ? 'bg-[#171D29] text-[#F5F7FA]'
                    : 'text-[#929BAB] hover:text-[#F5F7FA]'
                )}
              >
                Results {result ? `(${result.rowCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('columns')}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  bottomTab === 'columns'
                    ? 'bg-[#171D29] text-[#F5F7FA]'
                    : 'text-[#929BAB] hover:text-[#F5F7FA]'
                )}
              >
                Columns &amp; Types {result ? `(${result.columns.length})` : ''}
              </button>
            </div>
            <span className="text-[11px] font-mono text-[#6E788B]">
              {activeDatabase.database}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {error ? (
              <ErrorState title="PostgreSQL Error" message={error} onRetry={() => runQuery(false)} />
            ) : !result ? (
              <p className="text-xs text-[#929BAB]">Run a query to inspect results.</p>
            ) : bottomTab === 'results' ? (
              <QueryResultsTable
                result={result}
                pageSize={8}
                exportName="voicedb_sql_export"
              />
            ) : (
              <div className="overflow-hidden rounded-lg border border-[#242C3A] bg-[#121722]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#242C3A] text-[#929BAB]">
                      <th className="px-4 py-2.5 font-medium">Column Name</th>
                      <th className="px-4 py-2.5 font-medium">PostgreSQL Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#242C3A]/70">
                    {result.columns.map((c) => (
                      <tr key={c.name}>
                        <td className="px-4 py-2.5 font-mono text-[#F5F7FA]">{c.name}</td>
                        <td className="px-4 py-2.5 font-mono text-[#8B7CFF]">{c.type}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmMutationOpen}
        title="Confirm Database Mutation"
        description="You are about to execute a write statement in the SQL Editor. Confirm to simulate execution."
        sqlPreview={sql}
        confirmLabel="Execute statement"
        destructive
        onConfirm={() => {
          setConfirmMutationOpen(false);
          runQuery(true);
        }}
        onCancel={() => setConfirmMutationOpen(false)}
      />
    </div>
  );
}
