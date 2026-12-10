'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Download, Mic, ShieldCheck, Sparkles, User } from 'lucide-react';
import type { AssistantMessage } from '@/types';
import { SQLCodeBlock } from '@/components/ui/SQLCodeBlock';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';

export function ChatMessage({
  message,
  onConfirmMutation,
  onExportMessage,
}: {
  message: AssistantMessage;
  onConfirmMutation?: (msg: AssistantMessage) => void;
  onExportMessage?: (msg: AssistantMessage) => void;
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-xl items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-sm border border-[#8B7CFF]/30 bg-[#8B7CFF]/12 px-4 py-2.5 text-sm text-[#F5F7FA]">
            <p className="leading-relaxed">{message.content}</p>
            <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-[#929BAB]">
              {message.inputMode === 'voice' && (
                <span className="inline-flex items-center gap-1 text-[#8B7CFF]">
                  <Mic className="h-2.5 w-2.5" /> Voice
                </span>
              )}
              <span>{message.timestamp}</span>
            </div>
          </div>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#242C3A] bg-[#171D29] text-[#F5F7FA]">
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#8B7CFF]">
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-sm border border-[#242C3A] bg-[#121722] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#F5F7FA]">VoiceDB AI</span>
            <span className="text-[11px] text-[#6E788B]">{message.timestamp}</span>
          </div>

          <div className="flex items-center gap-2">
            {message.sqlStatus === 'executed' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#32C48D]/30 bg-[#32C48D]/10 px-2 py-0.5 text-[10px] font-medium text-[#32C48D]">
                <CheckCircle2 className="h-3 w-3" />
                Executed {message.results ? `· ${message.results.executionTimeMs}ms` : ''}
              </span>
            )}
            {message.sqlStatus === 'pending_confirmation' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#F5B84B]/30 bg-[#F5B84B]/10 px-2 py-0.5 text-[10px] font-medium text-[#F5B84B]">
                <AlertTriangle className="h-3 w-3" />
                Confirm Mutation
              </span>
            )}
            {message.results && onExportMessage && (
              <button
                type="button"
                onClick={() => onExportMessage(message)}
                className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2 py-1 text-[11px] text-[#929BAB] hover:text-[#F5F7FA]"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
            )}
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#E2E6EF]">{message.content}</p>

        {message.sql && (
          <SQLCodeBlock
            sql={message.sql}
            collapsible
            defaultCollapsed={false}
            title="Generated SQL"
          />
        )}

        {message.sqlStatus === 'pending_confirmation' && onConfirmMutation && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F5B84B]/30 bg-[#F5B84B]/5 p-3">
            <div className="flex items-center gap-2 text-xs text-[#F5B84B]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Review this write statement before applying changes.</span>
            </div>
            <button
              type="button"
              onClick={() => onConfirmMutation(message)}
              className="rounded-lg bg-[#F5B84B] px-3 py-1.5 text-xs font-semibold text-[#090B10] hover:bg-[#e5a83b]"
            >
              Review &amp; Execute
            </button>
          </div>
        )}

        {message.results && (
          <QueryResultsTable result={message.results} compact pageSize={5} showExports={false} />
        )}
      </div>
    </div>
  );
}
