'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Table2,
} from 'lucide-react';
import type { AssistantMessage, DatabaseConnection } from '@/types';
import { cn } from '@/lib/utils';

interface ResultsPanelProps {
  messages: AssistantMessage[];
  activeDatabase: DatabaseConnection | null;
  onExportMessage: (msg: AssistantMessage) => void;
}

export function ResultsPanel({
  messages,
  activeDatabase,
  onExportMessage,
}: ResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<'results' | 'summary' | 'sql'>('results');
  const [copied, setCopied] = useState(false);

  const latestResultMsg = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.role === 'assistant' && (m.results || m.sql || m.errorMessage || m.content)) {
        return m;
      }
    }
    return null;
  }, [messages]);

  const rowCount = latestResultMsg?.results?.rowCount ?? 0;
  const cols = latestResultMsg?.results?.columns ?? [];
  const rows = latestResultMsg?.results?.rows ?? [];

  const handleCopy = async () => {
    if (!latestResultMsg) return;
    const textToCopy =
      activeTab === 'sql'
        ? latestResultMsg.sql ?? ''
        : activeTab === 'summary'
          ? latestResultMsg.content
          : JSON.stringify(rows, null, 2);
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!latestResultMsg) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#2C2C2C] bg-[#0D0D0D] p-8 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#262626] bg-[#161616] text-[#FFFFFF]">
          {activeDatabase ? <Table2 className="h-5 w-5" /> : <Database className="h-5 w-5" />}
        </div>
        <h3 className="mt-3.5 text-sm font-semibold text-[#FFFFFF]">
          {activeDatabase ? `Connected to ${activeDatabase.name}` : 'Connect a PostgreSQL database'}
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A1A1AA]">
          {activeDatabase
            ? 'Speak naturally using the Voice Agent on the left, or type a question below. Your tabular results and summary will appear here.'
            : 'Add your PostgreSQL connection link first so the AI can inspect your live tables and answer with real data.'}
        </p>
        {!activeDatabase && (
          <Link
            href="/app/connections"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-4 py-2 text-xs font-medium text-white hover:bg-[#23784F] transition-colors"
          >
            Connect PostgreSQL
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-2xl border border-[#262626] bg-[#0D0D0D] shadow-[0_4px_24px_rgba(0,0,0,0.35)]">
      {/* Tabs + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222222] bg-[#121212] px-4 py-2.5 rounded-t-2xl">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'results'
                ? 'bg-[#1F1F1F] text-[#FFFFFF]'
                : 'text-[#A1A1AA] hover:text-[#FFFFFF]'
            )}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>Results ({rowCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'summary'
                ? 'bg-[#1F1F1F] text-[#FFFFFF]'
                : 'text-[#A1A1AA] hover:text-[#FFFFFF]'
            )}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Summary</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'sql'
                ? 'bg-[#1F1F1F] text-[#FFFFFF]'
                : 'text-[#A1A1AA] hover:text-[#FFFFFF]'
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>SQL</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {latestResultMsg.results && (
            <button
              type="button"
              onClick={() => onExportMessage(latestResultMsg)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A2A] bg-[#171717] px-2.5 py-1.5 text-xs font-medium text-[#E4E4E7] hover:bg-[#222222] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A2A] bg-[#171717] px-2.5 py-1.5 text-xs font-medium text-[#E4E4E7] hover:bg-[#222222] transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#67B98B]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 space-y-3">
        {activeTab === 'results' && (
          <>
            {cols.length > 0 && rows.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-[#222222]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222222] bg-[#121212] text-[11px] text-[#A1A1AA]">
                      {cols.map((col) => (
                        <th key={col.name} className="whitespace-nowrap px-3.5 py-2.5 font-medium">
                          {col.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A1A1A]">
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#141414] transition-colors">
                        {cols.map((col) => {
                          const val = row[col.name];
                          return (
                            <td
                              key={col.name}
                              className="max-w-[240px] truncate whitespace-nowrap px-3.5 py-2.5 text-[#E4E4E7]"
                            >
                              {val === null || val === undefined ? (
                                <span className="italic text-[#52525B]">null</span>
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[#A1A1AA]">
                {latestResultMsg.errorMessage || latestResultMsg.content}
              </p>
            )}

            {/* Summary Banner below table */}
            {latestResultMsg.content && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#222222] bg-[#121212] px-3.5 py-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#67B98B]" />
                <div className="text-xs leading-relaxed text-[#E4E4E7]">
                  <p className="font-medium text-[#FFFFFF]">{latestResultMsg.content}</p>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'summary' && (
          <div className="rounded-xl border border-[#222222] bg-[#121212] p-4 text-xs leading-relaxed text-[#E4E4E7]">
            {latestResultMsg.content || 'No summary available.'}
          </div>
        )}

        {activeTab === 'sql' && (
          <pre className="overflow-x-auto rounded-xl border border-[#222222] bg-[#080808] p-4 font-mono text-xs text-[#E4E4E7]">
            {latestResultMsg.sql || '-- No SQL statement recorded for this turn.'}
          </pre>
        )}
      </div>
    </div>
  );
}
