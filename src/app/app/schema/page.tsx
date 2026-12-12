'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Code2, RefreshCw, Table2, Trash2 } from 'lucide-react';
import { fetchTablePage } from '@/services/database-service';
import { useApp } from '@/context/app-context';
import type { QueryResultSet } from '@/types';
import { SchemaTree } from '@/components/schema/SchemaTree';
import { DropTablesModal } from '@/components/schema/DropTablesModal';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/States';
import { formatNumber } from '@/lib/utils';

interface CachedTablePage {
  result: QueryResultSet;
  hasNextPage: boolean;
}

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
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(15);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [pageData, setPageData] = useState<QueryResultSet | null>(null);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [dropModalOpen, setDropModalOpen] = useState<boolean>(false);

  const pageCacheRef = useRef<Map<string, CachedTablePage>>(new Map());

  const table =
    activeSchemaTables.find((t) => t.name === selectedTableName) ?? activeSchemaTables[0];

  const handleSelectTable = (name: string) => {
    setSelectedTableName(name);
    setPage(1);
  };

  const handleRefreshTable = () => {
    if (table) {
      for (const k of Array.from(pageCacheRef.current.keys())) {
        if (k.startsWith(`${activeDatabase?.id ?? 'none'}:${table.schema}.${table.name}:`)) {
          pageCacheRef.current.delete(k);
        }
      }
    }
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    let cancelled = false;
    if (!table) return;

    const cacheKey = `${activeDatabase?.id ?? 'none'}:${table.schema}.${table.name}:${page}:${pageSize}`;
    const cached = pageCacheRef.current.get(cacheKey);
    if (cached) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setPageData(cached.result);
        setHasNextPage(cached.hasNextPage);
        setError(null);
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve().then(async () => {
      if (cancelled) return;
      setLoading(true);
      setError(null);
      const res = await fetchTablePage({
        table,
        database: activeDatabase,
        page,
        pageSize,
      });
      if (cancelled) return;
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else if (res.result) {
        pageCacheRef.current.set(cacheKey, {
          result: res.result,
          hasNextPage: res.hasNextPage,
        });
        setPageData(res.result);
        setHasNextPage(res.hasNextPage);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [table, activeDatabase, page, pageSize, reloadTick]);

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
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-4 py-2 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#164029] transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh tables
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const rowStart = (page - 1) * pageSize + 1;
  const rowEnd = (page - 1) * pageSize + (pageData?.rows.length ?? 0);

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col lg:flex-row bg-[#000000]">
      <aside className="w-full lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-[#262626] bg-[#0A0A0A]">
        <SchemaTree selectedTable={table.name} onSelectTable={handleSelectTable} />
      </aside>

      <div className="min-w-0 flex-1 space-y-4 bg-[#000000] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <Table2 className="h-4 w-4 text-[#FFFFFF]" />
              <h1 className="font-mono text-lg font-semibold text-[#FFFFFF]">
                {table.schema}.{table.name}
              </h1>
              <span className="rounded-full border border-[#262626] bg-[#111111] px-2.5 py-0.5 font-mono text-xs text-[#A1A1AA]">
                ~{formatNumber(table.rowCount)} rows
              </span>
            </div>
            {table.description && (
              <p className="mt-1 text-xs text-[#A1A1AA]">{table.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1.5 text-xs text-[#FFFFFF] focus:outline-none"
            >
              <option value={10}>10 rows / page</option>
              <option value={15}>15 rows / page</option>
              <option value={25}>25 rows / page</option>
              <option value={50}>50 rows / page</option>
            </select>

            {activeDatabase && (
              <button
                type="button"
                onClick={handleRefreshTable}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] hover:bg-[#171717] transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#A1A1AA] ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
            {activeDatabase && activeSchemaTables.length > 0 && (
              <button
                type="button"
                onClick={() => setDropModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/50 bg-[#111111] px-3 py-1.5 text-xs font-medium text-red-400 hover:border-red-800/70 hover:bg-red-950/40 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Drop tables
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <Code2 className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Query table
            </button>
          </div>
        </div>

        {loading && !pageData ? (
          <LoadingSkeleton rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={handleRefreshTable} />
        ) : pageData ? (
          <div className="space-y-3">
            <QueryResultsTable
              result={pageData}
              pageSize={pageSize}
              exportName={`${table.name}_page_${page}`}
            />

            {/* Server-side Pagination Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#262626] bg-[#111111] px-4 py-2.5 text-xs text-[#A1A1AA]">
              <span>
                {pageData.rows.length > 0
                  ? `Showing rows ${rowStart}–${rowEnd}`
                  : 'No rows on this page'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#262626] bg-[#171717] px-3 py-1 text-xs font-medium text-[#FFFFFF] hover:bg-[#262626] disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <span className="px-2 font-mono text-xs text-[#FFFFFF]">Page {page}</span>
                <button
                  type="button"
                  disabled={!hasNextPage || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#262626] bg-[#171717] px-3 py-1 text-xs font-medium text-[#FFFFFF] hover:bg-[#262626] disabled:opacity-40 transition-colors"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <DropTablesModal
        isOpen={dropModalOpen}
        onClose={() => setDropModalOpen(false)}
        tables={activeSchemaTables}
        database={activeDatabase}
        onDropped={async (droppedNames) => {
          for (const k of Array.from(pageCacheRef.current.keys())) {
            if (droppedNames.some((name) => k.includes(`.${name}:`))) {
              pageCacheRef.current.delete(k);
            }
          }
          if (droppedNames.includes(table.name)) {
            setSelectedTableName('');
            setPage(1);
            setPageData(null);
          }
          await refreshActiveSchema();
        }}
      />
    </div>
  );
}
