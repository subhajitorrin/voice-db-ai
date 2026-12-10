'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { CheckCircle2, Loader2, Play, Sparkles, Wand2 } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { SAMPLE_CUSTOMERS, SAMPLE_ORDERS } from '@/data/acme-commerce';
import { executeDatabaseSql } from '@/services/database-service';
import { explainSqlQuery } from '@/services/ai-service';
import type { QueryResultSet } from '@/types';
import { SchemaTree } from '@/components/schema/SchemaTree';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ErrorState } from '@/components/ui/States';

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
    activeSchemaTables,
    pendingSqlForEditor,
    setPendingSqlForEditor,
    securitySettings,
    pushToast,
  } = useApp();

  const [sql, setSql] = useState(() => {
    if (pendingSqlForEditor) return pendingSqlForEditor;
    if (!activeDatabase.isMock && activeSchemaTables[0]) {
      return `SELECT *\nFROM "${activeSchemaTables[0].schema}"."${activeSchemaTables[0].name}"\nLIMIT 25;`;
    }
    return DEFAULT_SQL;
  });
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<QueryResultSet | null>(() =>
    activeDatabase.isMock ? INITIAL_SQL_RESULT : null
  );
  const [error, setError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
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

      const res = await executeDatabaseSql({
        sql,
        database: activeDatabase,
        readOnly: securitySettings.readOnlyMode || activeDatabase.readOnly,
      });

      setRunning(false);
      if (res.error) {
        setError(res.error);
        setResult(null);
      } else if (res.result) {
        setResult(res.result);
      }
    },
    [
      activeDatabase,
      securitySettings.readOnlyMode,
      securitySettings.requireMutationConfirmation,
      sql,
    ]
  );

  useEffect(() => {
    if (pendingSqlForEditor) {
      setPendingSqlForEditor(null);
    }
  }, [pendingSqlForEditor, setPendingSqlForEditor]);

  const handleFormatSql = () => {
    const formatted = sql
      .replace(/\s+/g, ' ')
      .replace(
        /\b(SELECT|FROM|JOIN|LEFT JOIN|INNER JOIN|WHERE|GROUP BY|ORDER BY|LIMIT|ON)\b/gi,
        (m) => `\n${m.toUpperCase()}`
      )
      .trim();
    setSql(formatted);
    pushToast({ title: 'SQL formatted', variant: 'info' });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col lg:flex-row overflow-hidden">
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[#242C3A] bg-[#0D1017]">
        <SchemaTree
          compact
          onSelectTable={(tbl) => {
            const match = activeSchemaTables.find((t) => t.name === tbl);
            if (match) {
              setSql(`SELECT *\nFROM "${match.schema}"."${match.name}"\nLIMIT 25;`);
            }
          }}
          onInsertSnippet={(snippet) => setSql((prev) => `${prev}\n-- ${snippet}`)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[#090B10]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242C3A] bg-[#0D1017] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => runQuery(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60"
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
              Format
            </button>

            <button
              type="button"
              onClick={() => setExplanation(explainSqlQuery(sql))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/40"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
              Explain
            </button>
          </div>

          {result && !error && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#32C48D]/25 bg-[#32C48D]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#32C48D]">
              <CheckCircle2 className="h-3 w-3" />
              {result.rowCount} rows · {result.executionTimeMs} ms
            </span>
          )}
        </div>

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
                  'editor.lineHighlightBackground': '#121722',
                  'editorCursor.foreground': '#8B7CFF',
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
            }}
          />
        </div>

        <div className="flex-1 overflow-y-auto bg-[#0D1017] p-4">
          {error ? (
            <ErrorState title="PostgreSQL Error" message={error} onRetry={() => runQuery(false)} />
          ) : result ? (
            <QueryResultsTable result={result} pageSize={8} exportName="voicedb_sql_export" />
          ) : (
            <p className="text-xs text-[#929BAB]">
              Click <span className="text-[#F5F7FA]">Run query</span> to execute SQL against{' '}
              <span className="font-mono text-[#F5F7FA]">{activeDatabase.name}</span>.
            </p>
          )}
        </div>
      </div>

      <ConfirmationDialog
        open={confirmMutationOpen}
        title="Confirm Database Mutation"
        description="Confirm execution of this write statement."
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
