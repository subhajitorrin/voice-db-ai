'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Code2, KeyRound, Link2, RefreshCw, Table2 } from 'lucide-react';
import { fetchTableSampleRows } from '@/services/database-service';
import { useApp } from '@/context/app-context';
import type { QueryResultSet } from '@/types';
import { SchemaTree } from '@/components/schema/SchemaTree';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/States';
import { cn, formatNumber } from '@/lib/utils';

export default function SchemaPage() {
  const router = useRouter();
  const {
    activeDatabase,
    activeSchemaTables,
    schemaLoading,
    refreshActiveSchema,
    setPendingSqlForEditor,
  } = useApp();

  const [selectedTableName, setSelectedTableName] = useState<string>('');
  const [tab, setTab] = useState<'columns' | 'records'>('columns');
  const [sampleResult, setSampleResult] = useState<QueryResultSet | null>(null);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const table =
    activeSchemaTables.find((t) => t.name === selectedTableName) ?? activeSchemaTables[0];

  useEffect(() => {
    let cancelled = false;
    if (!table || tab !== 'records') return;

    Promise.resolve().then(async () => {
      if (cancelled) return;
      setSampleLoading(true);
      setSampleError(null);
      const res = await fetchTableSampleRows(table, activeDatabase);
      if (cancelled) return;
      setSampleLoading(false);
      if (res.error) setSampleError(res.error);
      else setSampleResult(res.result ?? null);
    });

    return () => {
      cancelled = true;
    };
  }, [table, tab, activeDatabase]);

  if (schemaLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (!table) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <EmptyState
          title="No tables found"
          description={
            activeDatabase
              ? `No user tables were discovered in ${activeDatabase.name}.`
              : 'Connect a PostgreSQL database in Connections to browse tables.'
          }
          action={
            activeDatabase ? (
              <button
                type="button"
                onClick={refreshActiveSchema}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh schema
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col lg:flex-row">
      <aside className="w-full lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-[#242C3A] bg-[#0D1017]">
        <SchemaTree
          selectedTable={table.name}
          onSelectTable={(name) => setSelectedTableName(name)}
        />
      </aside>

      <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <Table2 className="h-4 w-4 text-[#8B7CFF]" />
              <h1 className="font-mono text-lg font-semibold text-[#F5F7FA]">
                {table.schema}.{table.name}
              </h1>
              <span className="rounded-full border border-[#242C3A] bg-[#121722] px-2.5 py-0.5 font-mono text-xs text-[#929BAB]">
                {formatNumber(table.rowCount)} rows
              </span>
            </div>
            <p className="mt-1 text-xs text-[#929BAB]">{table.description}</p>
          </div>

          <div className="flex items-center gap-2">
            {activeDatabase && (
              <button
                type="button"
                onClick={refreshActiveSchema}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPendingSqlForEditor(
                  `SELECT *\nFROM "${table.schema}"."${table.name}"\nLIMIT 25;`
                );
                router.push('/app/sql-editor');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50"
            >
              <Code2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
              Query table
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-[#242C3A] pb-2">
          <button
            type="button"
            onClick={() => setTab('columns')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium',
              tab === 'columns'
                ? 'border border-[#242C3A] bg-[#171D29] text-[#F5F7FA]'
                : 'text-[#929BAB] hover:text-[#F5F7FA]'
            )}
          >
            Columns ({table.columns.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('records')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium',
              tab === 'records'
                ? 'border border-[#242C3A] bg-[#171D29] text-[#F5F7FA]'
                : 'text-[#929BAB] hover:text-[#F5F7FA]'
            )}
          >
            Sample Records
          </button>
        </div>

        {tab === 'columns' ? (
          <div className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#121722]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
                  <th className="px-4 py-3 font-medium">Column</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Constraints</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242C3A]/70">
                {table.columns.map((col) => (
                  <tr key={col.name}>
                    <td className="px-4 py-3 font-mono font-medium text-[#F5F7FA]">{col.name}</td>
                    <td className="px-4 py-3 font-mono text-[#8B7CFF]">{col.type}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {col.isPrimaryKey && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#F5B84B]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#F5B84B]">
                            <KeyRound className="h-2.5 w-2.5" /> PK
                          </span>
                        )}
                        {col.isForeignKey && col.references && (
                          <button
                            type="button"
                            onClick={() => setSelectedTableName(col.references!.table)}
                            className="inline-flex items-center gap-1 rounded bg-[#32C48D]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#32C48D]"
                          >
                            <Link2 className="h-2.5 w-2.5" /> FK → {col.references.table}
                          </button>
                        )}
                        {!col.nullable && (
                          <span className="rounded bg-[#171D29] px-1.5 py-0.5 text-[10px] text-[#929BAB]">
                            NOT NULL
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : sampleLoading ? (
          <LoadingSkeleton rows={5} />
        ) : sampleError ? (
          <ErrorState message={sampleError} />
        ) : sampleResult ? (
          <QueryResultsTable result={sampleResult} pageSize={10} exportName={`${table.name}_sample`} />
        ) : null}
      </div>
    </div>
  );
}
