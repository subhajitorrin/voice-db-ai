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
import type { QueryResultSet } from '@/types';
import { cn, downloadBlob, formatINR, rowsToCSV } from '@/lib/utils';
import { useApp } from '@/context/app-context';

const MONEY_COLUMN_HINT = /(amount|revenue|price|total|inr|cost|spend|monthly_inr)/i;

const FRIENDLY_LABELS: Record<string, string> = {
  name: 'Name',
  country: 'Country',
  orders: 'Orders',
  revenue: 'Total Spent',
  total_amount: 'Order Total',
  stock_quantity: 'Stock Left',
  price: 'Price',
  payment_method: 'Payment Method',
  payment_status: 'Status',
  created_at: 'Date',
  customer: 'Customer',
  month: 'Month',
  area: 'Area',
  what_it_tracks: 'What It Tracks',
  records: 'Total Records',
};

function formatColumnLabel(col: string): string {
  if (FRIENDLY_LABELS[col]) return FRIENDLY_LABELS[col];
  return col
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function QueryResultsTable({
  result,
  pageSize = 6,
  compact = false,
  exportName = 'voicedb_results',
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
  const { pushToast } = useApp();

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

  const handleExport = (format: 'CSV' | 'JSON') => {
    if (format === 'CSV') {
      downloadBlob(
        rowsToCSV(result.columns, result.rows),
        `${exportName}.csv`,
        'text/csv;charset=utf-8;'
      );
    } else {
      downloadBlob(JSON.stringify(result.rows, null, 2), `${exportName}.json`, 'application/json');
    }
    pushToast({
      title: `Downloaded ${exportName}.${format.toLowerCase()}`,
      variant: 'success',
    });
  };

  return (
    <div className={cn('overflow-hidden rounded-xl border border-[#242C3A] bg-[#0D1017]', className)}>
      {showExports && (
        <div className="flex items-center justify-between gap-2 border-b border-[#242C3A] bg-[#121722] px-4 py-2.5">
          <span className="text-xs text-[#929BAB]">
            Showing <span className="font-medium text-[#F5F7FA]">{result.rowCount}</span> results
          </span>
          <div className="flex items-center gap-1.5">
            {(['CSV', 'JSON'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2.5 py-1 text-[11px] font-medium text-[#D1D7E2] hover:border-[#8B7CFF]/40 hover:text-[#F5F7FA] transition-colors"
              >
                <Download className="h-3 w-3" />
                {fmt}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#242C3A] bg-[#121722]/70">
              {result.columns.map((col) => (
                <th
                  key={col.name}
                  className={cn(
                    'whitespace-nowrap font-medium text-[#929BAB]',
                    compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.name)}
                    className="inline-flex items-center gap-1.5 hover:text-[#F5F7FA] transition-colors"
                  >
                    <span>{formatColumnLabel(col.name)}</span>
                    {sortCol === col.name ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#8B7CFF]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#8B7CFF]" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-35" />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#242C3A]/60">
            {pagedRows.map((row, idx) => (
              <tr key={idx} className="transition-colors hover:bg-[#171D29]/45">
                {result.columns.map((col) => {
                  const raw = row[col.name];
                  const isMoney =
                    typeof raw === 'number' &&
                    MONEY_COLUMN_HINT.test(col.name) &&
                    !col.name.includes('id');

                  let display: React.ReactNode =
                    raw === null || raw === undefined ? '—' : String(raw);

                  if (isMoney && typeof raw === 'number') {
                    display = (
                      <span className="font-medium tabular-nums text-[#F5F7FA]">
                        {formatINR(raw)}
                      </span>
                    );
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
                  } else if (col.name === 'stock_quantity' && typeof raw === 'number') {
                    display = (
                      <span
                        className={cn(
                          'font-medium tabular-nums',
                          raw < 10 ? 'text-[#F5B84B]' : 'text-[#F5F7FA]'
                        )}
                      >
                        {raw} left
                      </span>
                    );
                  } else if (typeof raw === 'number') {
                    display = (
                      <span className="tabular-nums text-[#F5F7FA]">
                        {raw.toLocaleString('en-IN')}
                      </span>
                    );
                  }

                  return (
                    <td
                      key={col.name}
                      className={cn(
                        'whitespace-nowrap text-[#E2E6EF]',
                        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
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
        <div className="flex items-center justify-between border-t border-[#242C3A] bg-[#121722]/60 px-3.5 py-2 text-xs text-[#929BAB]">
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
