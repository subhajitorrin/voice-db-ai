'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import type { QueryResultSet } from '@/types';
import { cn, downloadBlob, formatMoney, rowsToCSV } from '@/lib/utils';
import { useApp } from '@/context/app-context';

export const MONEY_COLUMN_HINT = /(amount|revenue|price|total|inr|usd|cost|spend|sales|balance|salary)/i;

const FRIENDLY_LABELS: Record<string, string> = {
  id: 'ID',
  name: 'Name',
  country: 'Country',
  orders: 'Orders',
  revenue: 'Total Revenue',
  total_revenue: 'Total Revenue',
  total_amount: 'Order Total',
  stock_quantity: 'Stock Left',
  price: 'Price',
  payment_method: 'Payment Method',
  payment_status: 'Status',
  created_at: 'Date',
  customer: 'Customer',
  table_name: 'Table',
  table_schema: 'Schema',
  approx_rows: 'Rows',
  email: 'Email',
};

export function formatColumnLabel(col: string): string {
  if (FRIENDLY_LABELS[col]) return FRIENDLY_LABELS[col];
  return col
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatCellValue(colName: string, raw: unknown): string {
  if (raw === null || raw === undefined) return '—';
  if (typeof raw === 'number') {
    if (MONEY_COLUMN_HINT.test(colName) && !/(^id$|_id$)/i.test(colName)) {
      return formatMoney(raw);
    }
    if (colName === 'stock_quantity') return `${raw} left`;
    if (/(^id$|_id$)/i.test(colName)) return String(raw);
    return raw.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  return String(raw);
}

export function QueryResultsTable({
  result,
  pageSize = 8,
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

  const primaryMetric = useMemo(() => {
    const moneyCol = result.columns.find(
      (c) => MONEY_COLUMN_HINT.test(c.name) && !/(^id$|_id$)/i.test(c.name)
    )?.name;
    const candidate =
      moneyCol ??
      result.columns.find(
        (c) =>
          !/(^id$|_id$)/i.test(c.name) &&
          result.rows.some((r) => typeof r[c.name] === 'number')
      )?.name;

    if (!candidate || result.rows.length < 2) return null;
    const vals = result.rows
      .map((r) => (typeof r[candidate] === 'number' ? Number(r[candidate]) : 0))
      .filter((n) => n > 0);
    const max = Math.max(0, ...vals);
    return max > 0 ? { col: candidate, max } : null;
  }, [result.columns, result.rows]);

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
  const startOffset = (safePage - 1) * pageSize;
  const pagedRows = sortedRows.slice(startOffset, startOffset + pageSize);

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
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-[#262626] bg-[#111111] shadow-card',
        className
      )}
    >
      {showExports && (
        <div className="flex items-center justify-between gap-2 border-b border-[#262626] bg-[#0A0A0A] px-4 py-2.5">
          <span className="text-xs text-[#A1A1AA]">
            Showing <span className="font-medium text-[#FFFFFF]">{result.rowCount}</span> results
          </span>
          <div className="flex items-center gap-1.5">
            {(['CSV', 'JSON'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1 rounded-md border border-[#262626] bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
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
            <tr className="border-b border-[#262626] bg-[#171717]">
              {result.rows.length > 1 && (
                <th className="w-10 px-3 py-2.5 text-[11px] font-medium text-[#A1A1AA]">#</th>
              )}
              {result.columns.map((col) => (
                <th
                  key={col.name}
                  className={cn(
                    'whitespace-nowrap font-medium text-[#A1A1AA]',
                    compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.name)}
                    className="group inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors"
                  >
                    <span>{formatColumnLabel(col.name)}</span>
                    {sortCol === col.name &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#FFFFFF]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#FFFFFF]" />
                      ))}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262626]">
            {pagedRows.map((row, idx) => (
              <tr key={idx} className="transition-colors hover:bg-[#171717]/40">
                {result.rows.length > 1 && (
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#71717A]">
                    {startOffset + idx + 1}
                  </td>
                )}
                {result.columns.map((col) => {
                  const raw = row[col.name];
                  const formatted = formatCellValue(col.name, raw);
                  const isMetric = primaryMetric?.col === col.name && typeof raw === 'number';
                  const barPct =
                    isMetric && primaryMetric
                      ? Math.max(6, Math.min(100, Math.round((Number(raw) / primaryMetric.max) * 100)))
                      : 0;

                  let display: React.ReactNode = formatted;

                  if (col.name.includes('status')) {
                    const statusVal = String(raw).toLowerCase();
                    const pillClass =
                      statusVal === 'delivered' ||
                      statusVal === 'captured' ||
                      statusVal === 'active' ||
                      statusVal === 'completed'
                        ? 'bg-[#171717] text-[#FFFFFF] border-[#67B98B]/45'
                        : statusVal === 'cancelled' || statusVal === 'failed'
                        ? 'bg-[#E0ACA7]/25 text-[#D03839] border-[#D03839]/35'
                        : 'bg-[#E6E8B2]/55 text-[#F4AE29] border-[#F4AE29]/50';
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
                  } else if (isMetric) {
                    display = (
                      <div className="min-w-[110px] space-y-1">
                        <span className="font-semibold tabular-nums text-[#FFFFFF]">
                          {formatted}
                        </span>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-[#171717]">
                          <div
                            className="h-full rounded-full bg-[#1A5F3D]"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  } else if (typeof raw === 'number') {
                    display = (
                      <span className="tabular-nums text-[#E4E4E7]">{formatted}</span>
                    );
                  }

                  return (
                    <td
                      key={col.name}
                      className={cn(
                        'whitespace-nowrap text-[#E4E4E7]',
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
        <div className="flex items-center justify-between border-t border-[#262626] bg-[#0A0A0A] px-3.5 py-2 text-xs text-[#A1A1AA]">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#262626] bg-[#111111] p-1 text-[#FFFFFF] hover:bg-[#171717] disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[#262626] bg-[#111111] p-1 text-[#FFFFFF] hover:bg-[#171717] disabled:opacity-40"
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
