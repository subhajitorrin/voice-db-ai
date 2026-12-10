'use client';

import React, { useMemo, useState } from 'react';
import { Code2, Download, Mic, ShieldCheck, Sparkles, User } from 'lucide-react';
import type { AssistantMessage } from '@/types';
import { formatINR } from '@/lib/utils';
import { SQLCodeBlock } from '@/components/ui/SQLCodeBlock';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';

const MONEY_COL_HINT = /(amount|revenue|price|total|inr)/i;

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

  const highlights = useMemo(() => {
    if (!message.results || message.results.rows.length === 0) return null;
    const { columns, rows } = message.results;
    const firstRow = rows[0];
    const labelCol = columns.find((c) => c.type === 'varchar')?.name ?? columns[0]?.name;
    const moneyCol = columns.find((c) => MONEY_COL_HINT.test(c.name))?.name;
    const numCol =
      moneyCol ?? columns.find((c) => c.type === 'integer' || c.type === 'bigint')?.name;

    const topLabel = labelCol ? String(firstRow[labelCol] ?? '') : '';
    const topVal = numCol && typeof firstRow[numCol] === 'number' ? Number(firstRow[numCol]) : null;

    const items: { label: string; value: string }[] = [];
    if (topLabel) items.push({ label: 'Top Result', value: topLabel });
    if (topVal !== null) {
      items.push({
        label: moneyCol ? 'Highest Amount' : 'Top Value',
        value: moneyCol ? formatINR(topVal) : topVal.toLocaleString('en-IN'),
      });
    }
    items.push({ label: 'Records Found', value: `${rows.length}` });
    return items;
  }, [message.results]);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-xl items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-sm border border-[#8B7CFF]/30 bg-[#8B7CFF]/12 px-4 py-2.5 text-sm text-[#F5F7FA]">
            <p className="leading-relaxed">{message.content}</p>
            {message.inputMode === 'voice' && (
              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#C7C0FF]">
                <Mic className="h-2.5 w-2.5" /> Voice
              </div>
            )}
          </div>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#242C3A] bg-[#171D29] text-[#F5F7FA]">
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    );
  }

  const isVoiceResultCard = message.inputMode === 'voice';

  return (
    <div className="flex items-start gap-3">
      {!isVoiceResultCard && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#8B7CFF]">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
      )}

      <div
        className={`min-w-0 flex-1 space-y-4 rounded-2xl border border-[#242C3A] bg-[#121722] p-4 sm:p-5 ${
          isVoiceResultCard ? '' : 'rounded-tl-sm'
        }`}
      >
        {/* Plain-English Summary */}
        <div className="space-y-1.5">
          <p className="text-sm leading-relaxed text-[#F5F7FA]">{message.content}</p>
          {message.insightNote && (
            <p className="text-xs text-[#929BAB]">{message.insightNote}</p>
          )}
        </div>

        {/* Non-Technical Key Highlights */}
        {highlights && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-xl border border-[#242C3A] bg-[#0D1017] px-3.5 py-2.5"
              >
                <p className="text-[11px] text-[#929BAB]">{h.label}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-[#F5F7FA]">{h.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Mutation Safety Prompt */}
        {message.sqlStatus === 'pending_confirmation' && onConfirmMutation && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F5B84B]/30 bg-[#F5B84B]/8 p-3.5">
            <div className="flex items-center gap-2 text-xs text-[#F5B84B]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Please confirm before updating your records.</span>
            </div>
            <button
              type="button"
              onClick={() => onConfirmMutation(message)}
              className="rounded-lg bg-[#F5B84B] px-3.5 py-1.5 text-xs font-semibold text-[#090B10] hover:bg-[#e5a83b]"
            >
              Confirm update
            </button>
          </div>
        )}

        {/* Clean Visual Results Table */}
        {message.results && (
          <QueryResultsTable result={message.results} compact pageSize={5} showExports={false} />
        )}

        {/* Minimal Footer Actions */}
        {(message.results || message.sql) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div>
              {message.results && onExportMessage && (
                <button
                  type="button"
                  onClick={() => onExportMessage(message)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-2.5 py-1 text-[11px] font-medium text-[#D1D7E2] hover:border-[#8B7CFF]/40 hover:text-[#F5F7FA] transition-colors"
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
                className="inline-flex items-center gap-1.5 text-[11px] text-[#929BAB] hover:text-[#F5F7FA] transition-colors"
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
