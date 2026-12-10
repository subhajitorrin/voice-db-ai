'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Download,
  Mic,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import type { AssistantMessage, QueryResultSet } from '@/types';
import { formatMoney } from '@/lib/utils';
import { SQLCodeBlock } from '@/components/ui/SQLCodeBlock';
import {
  formatCellValue,
  formatColumnLabel,
  MONEY_COLUMN_HINT,
  QueryResultsTable,
} from '@/components/ui/QueryResultsTable';

function parseWriteActionSummary(
  results: QueryResultSet | undefined
): { label: string; detail: string } | null {
  if (!results || results.rows.length !== 1) return null;
  const row = results.rows[0];
  const colNames = new Set(results.columns.map((c) => c.name));
  if (!colNames.has('affected_rows') && !colNames.has('action')) return null;

  const rawStatus = String(row.status ?? row.action ?? '');
  const cmd = String(row.action ?? rawStatus.split(' ')[0] ?? '').toUpperCase();
  const count = typeof row.affected_rows === 'number' ? row.affected_rows : 0;

  if (cmd === 'INSERT') {
    return {
      label: `Added ${count} ${count === 1 ? 'record' : 'records'}`,
      detail: 'New data was saved to your PostgreSQL database.',
    };
  }
  if (cmd === 'CREATE') {
    return {
      label: 'Table created',
      detail: 'Your new table is ready in PostgreSQL.',
    };
  }
  if (cmd === 'UPDATE') {
    return {
      label: `Updated ${count} ${count === 1 ? 'record' : 'records'}`,
      detail: 'Matching rows were updated.',
    };
  }
  if (cmd === 'DELETE') {
    return {
      label: `Deleted ${count} ${count === 1 ? 'record' : 'records'}`,
      detail: 'Approved records were removed.',
    };
  }
  if (cmd === 'DROP') {
    return {
      label: 'Table removed',
      detail: 'The selected table was dropped.',
    };
  }
  if (cmd === 'ALTER') {
    return {
      label: 'Table updated',
      detail: 'Schema changes were applied.',
    };
  }
  return {
    label: 'Action completed',
    detail: rawStatus || 'Completed successfully.',
  };
}

export function ChatMessage({
  message,
  onConfirmMutation,
  onExportMessage,
}: {
  message: AssistantMessage;
  onConfirmMutation?: (msg: AssistantMessage) => void;
  onExportMessage?: (msg: AssistantMessage) => void;
}) {
  const [showSql, setShowSql] = useState(false);

  const writeSummary = useMemo(
    () => parseWriteActionSummary(message.results),
    [message.results]
  );

  const highlights = useMemo(() => {
    if (writeSummary || !message.results || message.results.rows.length <= 1) return null;
    const { columns, rows } = message.results;
    const firstRow = rows[0];

    const labelCol =
      columns.find(
        (c) =>
          !/(^id$|_id$|uuid)/i.test(c.name) &&
          typeof firstRow[c.name] === 'string' &&
          !/@/.test(String(firstRow[c.name]))
      )?.name ??
      columns.find((c) => !/(^id$|_id$|uuid)/i.test(c.name) && typeof firstRow[c.name] === 'string')
        ?.name;

    const moneyCol = columns.find(
      (c) => MONEY_COLUMN_HINT.test(c.name) && !/(^id$|_id$)/i.test(c.name)
    )?.name;
    const numCol =
      moneyCol ??
      columns.find(
        (c) => !/(^id$|_id$)/i.test(c.name) && typeof firstRow[c.name] === 'number'
      )?.name;

    const topLabel = labelCol ? String(firstRow[labelCol] ?? '') : '';
    const topVal = numCol && typeof firstRow[numCol] === 'number' ? Number(firstRow[numCol]) : null;

    const items: { label: string; value: string }[] = [];
    if (topLabel) items.push({ label: '#1 Top Match', value: topLabel });
    if (topVal !== null) {
      items.push({
        label: moneyCol ? formatColumnLabel(moneyCol) : 'Top Value',
        value: moneyCol
          ? formatMoney(topVal)
          : topVal.toLocaleString('en-US', { maximumFractionDigits: 2 }),
      });
    }
    items.push({ label: 'Total Results', value: `${rows.length} rows` });
    return items;
  }, [message.results, writeSummary]);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-xl items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-sm border border-[#67B98B]/40 bg-[#171717] px-4 py-2.5 text-sm text-[#09290E] shadow-card">
            <p className="leading-relaxed">{message.content}</p>
            {message.inputMode === 'voice' && (
              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#FFFFFF]">
                <Mic className="h-2.5 w-2.5" /> Voice
              </div>
            )}
          </div>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#262626] bg-[#111111] text-[#FFFFFF]">
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    );
  }

  const isVoiceResultCard = message.inputMode === 'voice';
  const isSingleRecord =
    !writeSummary && message.results && message.results.rows.length === 1;
  const singleRow = isSingleRecord ? message.results!.rows[0] : null;
  const singleDisplayCols = isSingleRecord
    ? message.results!.columns.filter(
        (c) => !/(^id$|_id$)/i.test(c.name) || message.results!.columns.length === 1
      )
    : [];

  return (
    <div className="flex items-start gap-3">
      {!isVoiceResultCard && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#67B98B]/45 bg-[#171717] text-[#FFFFFF]">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
      )}

      <div
        className={`min-w-0 flex-1 space-y-4 rounded-2xl border border-[#262626] bg-[#111111] p-4 shadow-card sm:p-5 ${
          isVoiceResultCard ? '' : 'rounded-tl-sm'
        }`}
      >
        {/* 1. Write Action Success Card */}
        {writeSummary ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#67B98B]/45 bg-[#171717] p-3.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#FFFFFF]" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#09290E]">{writeSummary.label}</p>
              <p className="text-xs text-[#E4E4E7]">
                {message.content || writeSummary.detail}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-sm leading-relaxed text-[#FFFFFF]">{message.content}</p>
            {message.insightNote && (
              <p className="text-xs text-[#A1A1AA]">{message.insightNote}</p>
            )}
          </div>
        )}

        {/* 2. Single-Record Spotlight Card */}
        {isSingleRecord && singleRow && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {singleDisplayCols.map((col) => {
              const raw = singleRow[col.name];
              const isMoney = MONEY_COLUMN_HINT.test(col.name);
              return (
                <div
                  key={col.name}
                  className="rounded-xl border border-[#262626] bg-[#0A0A0A] px-3.5 py-2.5"
                >
                  <p className="text-[11px] text-[#A1A1AA]">{formatColumnLabel(col.name)}</p>
                  <p
                    className={`mt-0.5 truncate text-sm font-semibold ${
                      isMoney ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'
                    }`}
                  >
                    {formatCellValue(col.name, raw)}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* 3. Multi-Row Highlights + Ranked Visual Table */}
        {highlights && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-xl border border-[#262626] bg-[#0A0A0A] px-3.5 py-2.5"
              >
                <p className="text-[11px] text-[#A1A1AA]">{h.label}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-[#FFFFFF]">{h.value}</p>
              </div>
            ))}
          </div>
        )}

        {!writeSummary && !isSingleRecord && message.results && (
          <QueryResultsTable result={message.results} compact pageSize={6} showExports={false} />
        )}

        {/* Mutation Safety Prompt */}
        {message.sqlStatus === 'pending_confirmation' && onConfirmMutation && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F4AE29]/55 bg-[#E6E8B2]/45 p-3.5">
            <div className="flex items-center gap-2 text-xs text-[#F4AE29]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#F4AE29]" />
              <span>Please confirm before applying this deletion.</span>
            </div>
            <button
              type="button"
              onClick={() => onConfirmMutation(message)}
              className="rounded-lg bg-[#D03839] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B82D2E]"
            >
              Review &amp; Approve
            </button>
          </div>
        )}

        {/* Minimal Footer Actions */}
        {(message.results || message.sql) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div>
              {!writeSummary && message.results && onExportMessage && (
                <button
                  type="button"
                  onClick={() => onExportMessage(message)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
                >
                  <Download className="h-3 w-3" />
                  Download CSV
                </button>
              )}
            </div>

            {message.sql && (
              <button
                type="button"
                onClick={() => setShowSql((s) => !s)}
                className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA] hover:text-[#FFFFFF] transition-colors"
              >
                <Code2 className="h-3 w-3" />
                {showSql ? 'Hide SQL' : 'View SQL'}
              </button>
            )}
          </div>
        )}

        {showSql && message.sql && <SQLCodeBlock sql={message.sql} title="Query Details" />}
      </div>
    </div>
  );
}
