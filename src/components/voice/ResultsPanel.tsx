'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Sparkles,
  Table2,
  User,
} from 'lucide-react';
import type {
  AssistantMessage,
  DatabaseConnection,
  LiveWorkspaceActivity,
  TableSchema,
} from '@/types';
import { cn } from '@/lib/utils';
import { parseSqlForLiveView } from '@/lib/sql-preview-parser';
import { LiveActivityCard } from './LiveActivityCard';
import { VoiceGreetingAnimation } from './VoiceGreetingAnimation';
import { TableSearchAnimation } from './TableSearchAnimation';

interface ResultsPanelProps {
  messages: AssistantMessage[];
  activeDatabase: DatabaseConnection | null;
  schemaTables?: TableSchema[];
  liveActivity: LiveWorkspaceActivity | null;
  sessionActive?: boolean;
  onExportMessage: (msg: AssistantMessage) => void;
}

function AssistantMessageCard({
  msg,
  activeDatabase,
  onExportMessage,
}: {
  msg: AssistantMessage;
  activeDatabase: DatabaseConnection | null;
  onExportMessage: (msg: AssistantMessage) => void;
}) {
  const [activeTab, setActiveTab] = useState<'results' | 'summary' | 'sql'>('results');
  const [copied, setCopied] = useState(false);
  const [page, setPage] = useState(1);
  const [pagedRows, setPagedRows] = useState<Record<string, unknown>[] | null>(null);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const rowCount = msg.results?.rowCount ?? 0;
  const cols = msg.results?.columns ?? [];
  const initialRows = msg.results?.rows ?? [];
  const rows = pagedRows ?? initialRows;
  const hasStructuredData = Boolean(msg.results || msg.sql);
  const isSelectSql = Boolean(msg.sql && /^\s*(SELECT|WITH)\b/i.test(msg.sql));
  const canPaginate = isSelectSql && (Boolean(msg.results?.truncated) || rowCount > initialRows.length);
  const pageSize = 50;
  const computedTotalPages = totalPages ?? Math.max(1, Math.ceil(rowCount / pageSize));

  const loadPage = async (targetPage: number) => {
    if (!msg.sql || targetPage < 1 || targetPage > computedTotalPages) return;
    setIsLoadingPage(true);
    setPageError(null);
    try {
      const res = await fetch('/api/db/query-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectionUrl: activeDatabase?.connectionUrl,
          useEnvDefault: !activeDatabase?.connectionUrl,
          sslMode: activeDatabase?.sslMode,
          sql: msg.sql,
          page: targetPage,
          pageSize,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load page');
      }
      setPagedRows(data.rows ?? []);
      setPage(data.page ?? targetPage);
      setTotalPages(data.totalPages ?? computedTotalPages);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load page');
    } finally {
      setIsLoadingPage(false);
    }
  };

  const handleCopy = async () => {
    const textToCopy =
      activeTab === 'sql'
        ? msg.sql ?? ''
        : activeTab === 'summary'
          ? msg.content
          : JSON.stringify(rows, null, 2);
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex items-start gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#141414] text-[#67B98B]">
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 rounded-2xl border border-[#262626] bg-[#0D0D0D] shadow-[0_4px_24px_rgba(0,0,0,0.35)]">
        {hasStructuredData ? (
          <>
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
                {msg.results && (
                  <button
                    type="button"
                    onClick={() => onExportMessage(msg)}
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
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#67B98B]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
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
                              <th
                                key={col.name}
                                className="whitespace-nowrap px-3.5 py-2.5 font-medium"
                              >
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
                      {msg.errorMessage || msg.content}
                    </p>
                  )}

                  {canPaginate && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#222222] bg-[#121212] px-3.5 py-2 text-xs text-[#A1A1AA]">
                      <span>
                        {pagedRows
                          ? `Page ${page} of ${computedTotalPages} (${rowCount.toLocaleString()} total rows)`
                          : `Showing ${initialRows.length} of ${rowCount.toLocaleString()} rows`}
                      </span>
                      {pageError && <span className="text-red-400">{pageError}</span>}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isLoadingPage || (pagedRows ? page <= 1 : true)}
                          onClick={() => loadPage(page - 1)}
                          className="rounded-lg border border-[#2A2A2A] bg-[#171717] px-2.5 py-1 text-xs text-[#E4E4E7] hover:bg-[#222222] disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={isLoadingPage || (pagedRows ? page >= computedTotalPages : false)}
                          onClick={() => loadPage(pagedRows ? page + 1 : 1)}
                          className="rounded-lg border border-[#2A2A2A] bg-[#171717] px-2.5 py-1 text-xs text-[#E4E4E7] hover:bg-[#222222] disabled:opacity-40"
                        >
                          {isLoadingPage ? 'Loading...' : pagedRows ? 'Next' : 'Paginate All'}
                        </button>
                      </div>
                    </div>
                  )}

                  {msg.content && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#222222] bg-[#121212] px-3.5 py-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#67B98B]" />
                      <div className="text-xs leading-relaxed text-[#E4E4E7]">
                        <p className="font-medium text-[#FFFFFF]">{msg.content}</p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'summary' && (
                <div className="rounded-xl border border-[#222222] bg-[#121212] p-4 text-xs leading-relaxed text-[#E4E4E7]">
                  {msg.content || 'No summary available.'}
                </div>
              )}

              {activeTab === 'sql' && (
                <pre className="overflow-x-auto rounded-xl border border-[#222222] bg-[#080808] p-4 font-mono text-xs text-[#E4E4E7]">
                  {msg.sql || '-- No SQL statement recorded for this turn.'}
                </pre>
              )}
            </div>
          </>
        ) : (
          <div className="p-4 text-xs leading-relaxed text-[#E4E4E7]">
            {msg.errorMessage || msg.content}
          </div>
        )}
      </div>
    </div>
  );
}

export function ResultsPanel({
  messages,
  activeDatabase,
  schemaTables,
  liveActivity,
  sessionActive = false,
  onExportMessage,
}: ResultsPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  const isQueryActive = Boolean(
    liveActivity &&
      (liveActivity.phase === 'building' ||
        liveActivity.phase === 'executing' ||
        liveActivity.sql?.trim())
  );

  const activeTableName =
    liveActivity?.tableName ||
    parseSqlForLiveView(liveActivity?.sql).tableName ||
    schemaTables?.[0]?.name ||
    'table';

  const isLiveActive =
    liveActivity &&
    (liveActivity.phase === 'thinking' ||
      liveActivity.phase === 'building' ||
      liveActivity.phase === 'executing' ||
      liveActivity.phase === 'error');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, liveActivity?.phase, liveActivity?.updatedAt]);

  if (messages.length === 0 && sessionActive && !isQueryActive) {
    return (
      <VoiceGreetingAnimation
        databaseName={activeDatabase?.name}
        schemaTables={schemaTables}
      />
    );
  }

  if (messages.length === 0 && !isLiveActive && !isQueryActive) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#2C2C2C] bg-[#0D0D0D] p-8 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#262626] bg-[#161616] text-[#FFFFFF]">
          {activeDatabase ? <Table2 className="h-5 w-5" /> : <Database className="h-5 w-5" />}
        </div>
        <h3 className="mt-3.5 text-sm font-semibold text-[#FFFFFF]">
          {activeDatabase ? `Connected to ${activeDatabase.name}` : 'Connect a PostgreSQL database'}
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A1A1AA]">
          {activeDatabase
            ? 'Speak naturally using the Voice Agent on the left, or type a question below. Your conversation, database steps, and results will appear here.'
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
    <div className="space-y-5 pb-2">
      {messages.map((msg) =>
        msg.role === 'user' ? (
          <div key={msg.id} className="flex items-start justify-end gap-3">
            <div className="max-w-[80%] rounded-2xl border border-[#262626] bg-[#171717] px-4 py-2.5 text-xs leading-relaxed text-[#FFFFFF]">
              {msg.content}
            </div>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#1A1A1A] text-[#A1A1AA]">
              <User className="h-3.5 w-3.5" />
            </div>
          </div>
        ) : (
          <AssistantMessageCard
            key={msg.id}
            msg={msg}
            activeDatabase={activeDatabase}
            onExportMessage={onExportMessage}
          />
        )
      )}

      {isQueryActive ? (
        <TableSearchAnimation tableName={activeTableName} />
      ) : (
        isLiveActive && (
          <LiveActivityCard
            activity={liveActivity}
            databaseName={activeDatabase?.name}
            schemaTables={schemaTables}
          />
        )
      )}

      <div ref={bottomRef} />
    </div>
  );
}
