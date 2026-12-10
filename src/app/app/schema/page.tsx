'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Code2,
  GitFork,
  KeyRound,
  Link2,
  ListTree,
  Mic,
  Table2,
} from 'lucide-react';
import { ACME_SCHEMA_TABLES } from '@/data/acme-commerce';
import { getSampleRowsForTable } from '@/services/database-service';
import { useApp } from '@/context/app-context';
import { SchemaTree } from '@/components/schema/SchemaTree';
import { ERDiagram } from '@/components/schema/ERDiagram';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { cn, formatNumber } from '@/lib/utils';

function SchemaExplorerInner() {
  const searchParams = useSearchParams();
  const tableParam = searchParams.get('table');
  const router = useRouter();
  const { setPendingSqlForEditor } = useApp();

  const [overrideTable, setOverrideTable] = useState<string | null>(null);
  const selectedTableName =
    overrideTable ??
    (tableParam && ACME_SCHEMA_TABLES.some((t) => t.name === tableParam)
      ? tableParam
      : 'customers');
  const [viewMode, setViewMode] = useState<'details' | 'er'>('details');
  const [detailTab, setDetailTab] = useState<'columns' | 'indexes' | 'records'>('columns');

  const table =
    ACME_SCHEMA_TABLES.find((t) => t.name === selectedTableName) ?? ACME_SCHEMA_TABLES[0];
  const sampleResult = getSampleRowsForTable(table.name);

  const openTableInEditor = () => {
    setPendingSqlForEditor(`SELECT *\nFROM ${table.name}\nLIMIT 25;`);
    router.push('/app/sql-editor');
  };

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col lg:flex-row">
      {/* Left searchable table sidebar */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#242C3A] bg-[#0D1017]">
        <SchemaTree
          selectedTable={selectedTableName}
          onSelectTable={(name) => setOverrideTable(name)}
        />
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
        {/* Top Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Table2 className="h-5 w-5 text-[#8B7CFF]" />
              <h1 className="font-mono text-xl font-semibold text-[#F5F7FA]">
                {table.schema}.{table.name}
              </h1>
              <span className="rounded-full border border-[#242C3A] bg-[#121722] px-2.5 py-0.5 font-mono text-xs text-[#929BAB]">
                {formatNumber(table.rowCount)} rows · {table.sizeMb} MB
              </span>
            </div>
            <p className="mt-1 text-xs text-[#929BAB]">{table.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#242C3A] bg-[#121722] p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('details')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                  viewMode === 'details'
                    ? 'bg-[#171D29] text-[#F5F7FA]'
                    : 'text-[#929BAB] hover:text-[#F5F7FA]'
                )}
              >
                <ListTree className="h-3.5 w-3.5" />
                Table Details
              </button>
              <button
                type="button"
                onClick={() => setViewMode('er')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                  viewMode === 'er'
                    ? 'bg-[#171D29] text-[#F5F7FA]'
                    : 'text-[#929BAB] hover:text-[#F5F7FA]'
                )}
              >
                <GitFork className="h-3.5 w-3.5" />
                ER Diagram
              </button>
            </div>

            <button
              type="button"
              onClick={openTableInEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#929BAB]" />
              Query table
            </button>

            <button
              type="button"
              onClick={() =>
                router.push(
                  `/app/assistant?prompt=${encodeURIComponent(
                    `Summarize key trends and anomalies in the ${table.name} table.`
                  )}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5]"
            >
              <Mic className="h-3.5 w-3.5" />
              Ask AI
            </button>
          </div>
        </div>

        {viewMode === 'er' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#929BAB]">
              <span>
                Interactive Entity-Relationship graph for Acme Commerce. Click any table node to
                highlight its foreign keys.
              </span>
              <span className="font-mono text-[#8B7CFF]">Selected: {selectedTableName}</span>
            </div>
            <ERDiagram
              selectedTable={selectedTableName}
              onSelectTable={(name) => setOverrideTable(name)}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Sub-tabs */}
            <div className="flex items-center gap-2 border-b border-[#242C3A] pb-2">
              {[
                { id: 'columns', label: `Columns (${table.columns.length})` },
                { id: 'indexes', label: `Indexes (${table.indexes.length})` },
                { id: 'records', label: `Sample Records (${sampleResult.rowCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id as 'columns' | 'indexes' | 'records')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                    detailTab === tab.id
                      ? 'bg-[#171D29] text-[#F5F7FA] border border-[#242C3A]'
                      : 'text-[#929BAB] hover:text-[#F5F7FA]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {detailTab === 'columns' && (
              <div className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#121722]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
                      <th className="px-4 py-3 font-medium">Column</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Constraints</th>
                      <th className="px-4 py-3 font-medium">Default</th>
                      <th className="px-4 py-3 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#242C3A]/70">
                    {table.columns.map((col) => (
                      <tr key={col.name} className="hover:bg-[#171D29]/50">
                        <td className="px-4 py-3 font-mono font-medium text-[#F5F7FA]">
                          {col.name}
                        </td>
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
                                onClick={() => setOverrideTable(col.references!.table)}
                                className="inline-flex items-center gap-1 rounded bg-[#32C48D]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#32C48D] hover:bg-[#32C48D]/25"
                              >
                                <Link2 className="h-2.5 w-2.5" /> FK → {col.references.table}.
                                {col.references.column}
                              </button>
                            )}
                            {!col.nullable && (
                              <span className="rounded bg-[#171D29] px-1.5 py-0.5 text-[10px] text-[#929BAB]">
                                NOT NULL
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#929BAB]">
                          {col.defaultValue ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-[#929BAB]">{col.description ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'indexes' && (
              <div className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#121722]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
                      <th className="px-4 py-3 font-medium">Index Name</th>
                      <th className="px-4 py-3 font-medium">Columns</th>
                      <th className="px-4 py-3 font-medium">Method</th>
                      <th className="px-4 py-3 font-medium">Unique</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#242C3A]/70">
                    {table.indexes.map((idx) => (
                      <tr key={idx.name}>
                        <td className="px-4 py-3 font-mono text-[#F5F7FA]">{idx.name}</td>
                        <td className="px-4 py-3 font-mono text-[#8B7CFF]">
                          ({idx.columns.join(', ')})
                        </td>
                        <td className="px-4 py-3 font-mono uppercase text-[#929BAB]">
                          {idx.method}
                        </td>
                        <td className="px-4 py-3">
                          {idx.unique ? (
                            <span className="text-[#32C48D]">Unique</span>
                          ) : (
                            <span className="text-[#929BAB]">Non-unique</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'records' && (
              <QueryResultsTable
                result={sampleResult}
                pageSize={10}
                exportName={`${table.name}_sample`}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SchemaPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-[#929BAB]">Loading Schema Explorer...</div>}>
      <SchemaExplorerInner />
    </Suspense>
  );
}
