'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { CheckCircle2, Loader2, Play, Sparkles, Wand2 } from 'lucide-react';
import { useApp } from '@/context/app-context';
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
    <div className="flex h-full items-center justify-center bg-[#111111] font-mono text-xs text-[#A1A1AA]">
      Loading SQL editor...
    </div>
  ),
});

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
    if (activeSchemaTables[0]) {
      return `SELECT *\nFROM "${activeSchemaTables[0].schema}"."${activeSchemaTables[0].name}"\nLIMIT 25;`;
    }
    return 'SELECT current_database() AS database, version();';
  });
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<QueryResultSet | null>(null);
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
        !activeDatabase?.readOnly
      ) {
        setRunning(false);
        setConfirmMutationOpen(true);
        return;
      }

      const res = await executeDatabaseSql({
        sql,
        database: activeDatabase,
        readOnly: securitySettings.readOnlyMode || activeDatabase?.readOnly,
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
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[#262626] bg-[#0A0A0A]">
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

      <div className="flex min-w-0 flex-1 flex-col bg-[#0A0A0A]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#0A0A0A] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={running}
              onClick={() => runQuery(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#FFFFFF] disabled:opacity-60 transition-colors"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <Wand2 className="h-3.5 w-3.5 text-[#A1A1AA]" />
              Format
            </button>

            <button
              type="button"
              onClick={() => setExplanation(explainSqlQuery(sql))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Explain
            </button>
          </div>

          {result && !error && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#67B98B]/45 bg-[#171717] px-2.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]">
              <CheckCircle2 className="h-3 w-3 text-[#FFFFFF]" />
              {result.rowCount} rows · {result.executionTimeMs} ms
            </span>
          )}
        </div>

        {explanation && (
          <div className="flex items-start justify-between gap-3 border-b border-[#262626] bg-[#171717]/70 px-4 py-2.5 text-xs text-[#09290E]">
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[#FFFFFF] mt-0.5" />
              <span>{explanation}</span>
            </div>
            <button
              type="button"
              onClick={() => setExplanation(null)}
              className="text-[#A1A1AA] hover:text-[#FFFFFF]"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="h-[46%] min-h-[220px] border-b border-[#262626] bg-[#111111]">
          <MonacoEditor
            height="100%"
            defaultLanguage="sql"
            value={sql}
            onChange={(val) => setSql(val ?? '')}
            beforeMount={(monaco) => {
              monaco.editor.defineTheme('voicedb-emerald', {
                base: 'vs-dark',
                inherit: true,
                rules: [
                  { token: 'keyword', foreground: '67B98B', fontStyle: 'bold' },
                  { token: 'string', foreground: '32C48D' },
                  { token: 'number', foreground: 'F4AE29' },
                  { token: 'comment', foreground: '71717A' },
                ],
                colors: {
                  'editor.background': '#000000',
                  'editor.foreground': '#FFFFFF',
                  'editorLineNumber.foreground': '#71717A',
                  'editorLineNumber.activeForeground': '#67B98B',
                  'editor.lineHighlightBackground': '#111111',
                  'editorCursor.foreground': '#67B98B',
                  'editor.selectionBackground': '#1A5F3D55',
                },
              });
            }}
            theme="voicedb-emerald"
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

        <div className="flex-1 overflow-y-auto bg-[#0A0A0A] p-4">
          {error ? (
            <ErrorState title="PostgreSQL Error" message={error} onRetry={() => runQuery(false)} />
          ) : result ? (
            <QueryResultsTable result={result} pageSize={8} exportName="voicedb_sql_export" />
          ) : (
            <p className="text-xs text-[#A1A1AA]">
              {activeDatabase
                ? `Click Run query to execute SQL against ${activeDatabase.name}.`
                : 'Connect a PostgreSQL database in Connections to run SQL queries.'}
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
