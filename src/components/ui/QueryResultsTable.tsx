'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import type { ExportFormat, QueryResultSet } from '@/types';
import { cn, createId, downloadBlob, formatINR, rowsToCSV, rowsToExcelXML } from '@/lib/utils';
import { useApp } from '@/context/app-context';

const MONEY_COLUMN_HINT = /(amount|revenue|price|total|inr|cost|spend|monthly_inr)/i;

export function QueryResultsTable({
  result,
  pageSize = 6,
  compact = false,
  exportName = 'voicedb_query_results',
  showExports = true,
  className,
}: {
  result: QueryResultSet;
  pageSize?: number;
  compact?: boolean;
  exportName?: string;
  showExports?: boolean;
  className?: string;
}) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const { addExportItem, activeDatabase, pushToast } = useApp();

  const sortedRows = useMemo(() => {
    if (!sortCol) return result.rows;
    return [...result.rows].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [result.rows, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (colName: string) => {
    if (sortCol === colName) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colName);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleExport = (format: ExportFormat) => {
    if (format === 'CSV') {
      downloadBlob(rowsToCSV(result.columns, result.rows), `${exportName}.csv`, 'text/csv;charset=utf-8;');
    } else if (format === 'XLSX') {
      downloadBlob(
        rowsToExcelXML(result.columns, result.rows, exportName),
        `${exportName}.xls`,
        'application/vnd.ms-excel'
      );
    } else {
      downloadBlob(JSON.stringify(result.rows, null, 2), `${exportName}.json`, 'application/json');
    }
    addExportItem({
      id: createId('exp'),
      name: exportName,
      format,
      sourceQuery: `Returned ${result.rowCount} rows`,
      recordCount: result.rowCount,
      fileSizeLabel: `${Math.max(1.2, (result.rowCount * 0.24)).toFixed(1)} KB`,
      createdAt: 'Just now',
      databaseName: activeDatabase.name,
      datasetKey: 'top_customers',
    });
    pushToast({
      title: `Exported ${format} file`,
      description: `${exportName} (${result.rowCount} rows) saved to Downloads & Exports.`,
      variant: 'success',
    });
  };

  return (
    <div className={cn('overflow-hidden rounded-lg border border-[#242C3A] bg-[#0D1017]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242C3A] bg-[#121722] px-3 py-2">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-medium text-[#F5F7FA]">{result.rowCount} rows</span>
          <span className="text-[#929BAB] font-mono">{result.executionTimeMs} ms</span>
        </div>

        {showExports && (
          <div className="flex items-center gap-1.5">
            {(['CSV', 'XLSX', 'JSON'] as ExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2 py-1 text-[11px] font-medium text-[#929BAB] hover:border-[#8B7CFF]/40 hover:text-[#F5F7FA] transition-colors"
              >
                <Download className="h-3 w-3" />
                {fmt}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#242C3A] bg-[#121722]/60">
              {result.columns.map((col) => (
                <th
                  key={col.name}
                  className={cn(
                    'whitespace-nowrap font-medium text-[#929BAB]',
                    compact ? 'px-3 py-2' : 'px-4 py-2.5'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.name)}
                    className="inline-flex items-center gap-1.5 hover:text-[#F5F7FA] transition-colors"
                  >
                    <span className="font-mono text-[#F5F7FA]">{col.name}</span>
                    <span className="text-[10px] text-[#647084]">{col.type}</span>
                    {sortCol === col.name ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#8B7CFF]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#8B7CFF]" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-40" />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#242C3A]/70">
            {pagedRows.map((row, idx) => (
              <tr
                key={idx}
                className="transition-colors hover:bg-[#171D29]/55"
              >
                {result.columns.map((col) => {
                  const raw = row[col.name];
                  const isMoney =
                    typeof raw === 'number' &&
                    MONEY_COLUMN_HINT.test(col.name) &&
                    !col.name.includes('id');

                  let display: React.ReactNode = raw === null || raw === undefined ? 'NULL' : String(raw);
                  if (isMoney && typeof raw === 'number') {
                    display = <span className="font-mono text-[#F5F7FA]">{formatINR(raw)}</span>;
                  } else if (col.name.includes('status')) {
                    const statusVal = String(raw).toLowerCase();
                    const pillClass =
                      statusVal === 'delivered' || statusVal === 'captured' || statusVal === 'active'
                        ? 'bg-[#32C48D]/12 text-[#32C48D] border-[#32C48D]/25'
                        : statusVal === 'cancelled' || statusVal === 'failed'
                        ? 'bg-[#F06B75]/12 text-[#F06B75] border-[#F06B75]/25'
                        : 'bg-[#F5B84B]/12 text-[#F5B84B] border-[#F5B84B]/25';
                    display = (
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize',
                          pillClass
                        )}
                      >
                        {String(raw)}
                      </span>
                    );
                  } else if (typeof raw === 'number') {
                    display = <span className="font-mono text-[#F5F7FA]">{raw}</span>;
                  }

                  return (
                    <td
                      key={col.name}
                      className={cn(
                        'whitespace-nowrap text-[#D1D7E2]',
                        compact ? 'px-3 py-2' : 'px-4 py-2.5'
                      )}
                    >
                      {display}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#242C3A] bg-[#121722]/60 px-3 py-2 text-xs text-[#929BAB]">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#242C3A] bg-[#171D29] p-1 text-[#F5F7FA] disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[#242C3A] bg-[#171D29] p-1 text-[#F5F7FA] disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
