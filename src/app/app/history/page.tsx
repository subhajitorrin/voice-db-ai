'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Copy,
  Eye,
  Play,
  Search,
  Table2,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { executeSimulatedSql } from '@/services/database-service';
import type { QueryHistoryItem, QueryResultSet } from '@/types';
import { cn } from '@/lib/utils';
import { SQLCodeBlock } from '@/components/ui/SQLCodeBlock';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { EmptyState } from '@/components/ui/States';

export default function QueryHistoryPage() {
  const { queryHistory, setPendingSqlForEditor, pushToast } = useApp();
  const router = useRouter();

  const [filter, setFilter] = useState<'all' | 'success' | 'error' | 'read' | 'mutation'>('all');
  const [search, setSearch] = useState('');
  const [inspectedQuery, setInspectedQuery] = useState<QueryHistoryItem | null>(null);
  const [inspectedResults, setInspectedResults] = useState<QueryResultSet | null>(null);

  const filtered = useMemo(() => {
    return queryHistory.filter((item) => {
      if (filter === 'success' && item.status !== 'success') return false;
      if (filter === 'error' && item.status !== 'error') return false;
      if (filter === 'read' && item.type !== 'read') return false;
      if (filter === 'mutation' && item.type !== 'mutation') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.sql.toLowerCase().includes(q) ||
          item.databaseName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [queryHistory, filter, search]);

  const handleCopy = async (sql: string) => {
    await navigator.clipboard.writeText(sql);
    pushToast({ title: 'SQL copied to clipboard', variant: 'success' });
  };

  const handleRunAgain = (sql: string) => {
    setPendingSqlForEditor(sql);
    router.push('/app/sql-editor');
  };

  const handleViewResults = async (item: QueryHistoryItem) => {
    setInspectedQuery(item);
    const res = await executeSimulatedSql(item.sql);
    setInspectedResults(res.result ?? null);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FA]">Query History</h1>
          <p className="mt-1 text-xs text-[#929BAB]">
            Audit every voice-generated and manually executed PostgreSQL query.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#6E788B]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search queries or SQL..."
            className="w-full rounded-lg border border-[#242C3A] bg-[#121722] py-2 pl-9 pr-3 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All queries' },
            { id: 'success', label: 'Successful' },
            { id: 'error', label: 'Failed' },
            { id: 'read', label: 'Read-only' },
            { id: 'mutation', label: 'Mutations' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              filter === tab.id
                ? 'border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#F5F7FA]'
                : 'border-[#242C3A] bg-[#121722] text-[#929BAB] hover:text-[#F5F7FA]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching queries"
          description="Try clearing your search filter or run a query in the Voice Assistant or SQL Editor."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#121722]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
                <th className="px-4 py-3 font-medium">Query name</th>
                <th className="px-4 py-3 font-medium">SQL preview</th>
                <th className="px-4 py-3 font-medium">Database</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242C3A]/70">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#171D29]/50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#F5F7FA]">{item.name}</p>
                    <span className="text-[10px] uppercase text-[#6E788B]">
                      {item.type} · {item.source.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="truncate font-mono text-[11px] text-[#929BAB]">
                      {item.sql.replace(/\s+/g, ' ')}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#D1D7E2]">
                    {item.databaseName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {item.status === 'success' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#32C48D]/25 bg-[#32C48D]/10 px-2 py-0.5 text-[10px] font-medium text-[#32C48D]">
                        <CheckCircle2 className="h-3 w-3" /> Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#F06B75]/25 bg-[#F06B75]/10 px-2 py-0.5 text-[10px] font-medium text-[#F06B75]">
                        <XCircle className="h-3 w-3" /> Failed
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[#929BAB]">
                    {item.durationMs} ms
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#929BAB]">{item.timestamp}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleViewResults(item)}
                        className="rounded-md border border-[#242C3A] bg-[#171D29] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
                        title="View query & results"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.sql)}
                        className="rounded-md border border-[#242C3A] bg-[#171D29] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
                        title="Copy SQL"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRunAgain(item.sql)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2 py-1 text-[11px] font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50"
                        title="Run again in SQL Editor"
                      >
                        <Play className="h-3 w-3 text-[#8B7CFF]" />
                        Run
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspect Modal */}
      {inspectedQuery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => {
              setInspectedQuery(null);
              setInspectedResults(null);
            }}
          />
          <div className="relative z-10 max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#242C3A] bg-[#121722] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#F5F7FA]">{inspectedQuery.name}</h2>
                <p className="text-xs text-[#929BAB]">
                  {inspectedQuery.databaseName} · {inspectedQuery.timestamp} ·{' '}
                  {inspectedQuery.durationMs}ms
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectedQuery(null);
                  setInspectedResults(null);
                }}
                className="rounded p-1 text-[#929BAB] hover:bg-[#171D29] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <SQLCodeBlock sql={inspectedQuery.sql} title="Executed SQL" />

            {inspectedQuery.errorMessage ? (
              <div className="rounded-lg border border-[#F06B75]/30 bg-[#F06B75]/10 p-3 font-mono text-xs text-[#F06B75]">
                {inspectedQuery.errorMessage}
              </div>
            ) : inspectedResults ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#F5F7FA]">
                  <Table2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
                  Results Preview
                </div>
                <QueryResultsTable result={inspectedResults} compact pageSize={5} />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
