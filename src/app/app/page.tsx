// ---------------------------------------------------------------------------
// Main VoiceDB Workspace Page (/app)
// Split-pane UI: Voice Orb & chat on the left, live Schema Visualizer and
// paginated Query Results / CSV export on the right.
// ---------------------------------------------------------------------------
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Lock,
  LockOpen,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { useVoice } from '@/context/voice-context';
import type { AssistantMessage, ConversationSession } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { SchemaVisualizer } from '@/components/schema/SchemaVisualizer';
import { ResultsPanel } from '@/components/voice/ResultsPanel';

const SUGGESTED_PROMPTS = [
  'What tables are in my database?',
  'Show me the top 10 records by value',
  'Summarize recent activity',
];

export default function VoiceAssistantPage() {
  const {
    activeDatabase,
    activeSchemaTables,
    schemaLoading,
    refreshActiveSchema,
    conversations,
    setConversations,
    securitySettings,
    pushToast,
  } = useApp();

  useEffect(() => {
    fetch('/api/logs/reset', { method: 'POST' }).catch(() => {});
  }, []);

  const {
    sessionActive,
    orbState,
    durationSec,
    responseLatencyMs,
    agentBands,
    audioOutputEnabled,
    setAudioOutputEnabled,
    micMuted,
    toggleMicMute,
    pendingApproval,
    setPendingApproval,
    liveActivity,
    setLiveActivity,
    backgroundJobs,
    audioInputs,
    selectedMicId,
    selectMic,
    activeConvId,
    setActiveConvId,
    toggleVoiceSession,
    handleTurnSubmit,
    handleToggleReadOnly,
    handleApproveDelete,
    handleCancelDelete,
  } = useVoice();

  const [textInput, setTextInput] = useState('');
  const [rightView, setRightView] = useState<'schema' | 'data'>('schema');
  const [dataPage, setDataPage] = useState(1);
  const pageSize = 15;

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? conversations[0],
    [conversations, activeConvId]
  );

  // Only show visual data cards & typed text messages on the right panel
  const visibleItems = useMemo(() => {
    const list = activeConversation?.messages ?? [];
    return list.filter((m) => {
      if (m.role === 'user') return m.inputMode === 'text';
      return Boolean(
        m.inputMode === 'text' ||
        m.results ||
        m.sql ||
        m.errorMessage ||
        m.sqlStatus === 'pending_confirmation'
      );
    });
  }, [activeConversation?.messages]);

  const handleClearResults = () => {
    const session: ConversationSession = {
      id: createId('conv'),
      title: 'Live Session',
      databaseId: activeDatabase?.id ?? '',
      updatedAt: 'Now',
      preview: 'Cleared',
      messages: [],
    };
    setConversations([session]);
    setActiveConvId(session.id);
    setLiveActivity(null);
  };

  const latestResultMsg = useMemo(() => {
    for (let i = visibleItems.length - 1; i >= 0; i -= 1) {
      const m = visibleItems[i];
      if (m.role === 'assistant' && m.results && m.results.rows.length > 0) {
        return m;
      }
    }
    return null;
  }, [visibleItems]);

  const activeResults = useMemo(() => {
    if (liveActivity?.results && liveActivity.results.rows.length > 0) {
      return liveActivity.results;
    }
    return latestResultMsg?.results ?? null;
  }, [liveActivity, latestResultMsg]);

  const lastSwitchedResultRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const hasLive = Boolean(liveActivity?.results && liveActivity.results.rows.length > 0);
    const key = hasLive
      ? `live-${liveActivity?.updatedAt}`
      : latestResultMsg?.id
      ? `msg-${latestResultMsg.id}`
      : null;

    if (key && key !== lastSwitchedResultRef.current) {
      lastSwitchedResultRef.current = key;
      const activeSql = hasLive ? liveActivity?.sql : latestResultMsg?.sql;
      const timer = setTimeout(() => {
        if (activeSql && /^\s*(CREATE|ALTER|DROP)\b/i.test(activeSql)) {
          setRightView('schema');
        } else {
          setRightView('data');
          setDataPage(1);
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [latestResultMsg?.id, latestResultMsg?.sql, liveActivity?.results, liveActivity?.sql, liveActivity?.updatedAt]);

  const handleExportMessage = useCallback(async (msg: AssistantMessage) => {
    if (!msg.results) return;
    const filename = `voicedb_results_${new Date().toISOString().slice(0, 10)}.csv`;
    const isSelect = Boolean(msg.sql && /^\s*(SELECT|WITH)\b/i.test(msg.sql));
    const needsFullExport =
      isSelect && (msg.results.truncated || msg.results.rowCount > msg.results.rows.length);

    if (needsFullExport && msg.sql) {
      try {
        pushToast({ title: 'Streaming full CSV export...', variant: 'info' });
        const res = await fetch('/api/db/export-csv', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            connectionUrl: activeDatabase?.connectionUrl,
            useEnvDefault: !activeDatabase?.connectionUrl,
            sslMode: activeDatabase?.sslMode,
            sql: msg.sql,
            filename,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed to stream CSV export');
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        pushToast({ title: `Downloaded ${filename}`, variant: 'success' });
        return;
      } catch {
        pushToast({ title: 'Full export failed; downloading preview rows', variant: 'warning' });
      }
    }

    downloadBlob(
      rowsToCSV(msg.results.columns, msg.results.rows),
      filename,
      'text/csv;charset=utf-8;'
    );
    pushToast({ title: `Downloaded ${filename}`, variant: 'success' });
  }, [activeDatabase, pushToast]);

  React.useEffect(() => {
    const onExportCsv = () => {
      if (latestResultMsg) {
        handleExportMessage(latestResultMsg);
      }
    };
    const onRefreshSchema = () => {
      refreshActiveSchema();
    };
    window.addEventListener('voicedb:export-csv', onExportCsv);
    window.addEventListener('voicedb:refresh-schema', onRefreshSchema);
    return () => {
      window.removeEventListener('voicedb:export-csv', onExportCsv);
      window.removeEventListener('voicedb:refresh-schema', onRefreshSchema);
    };
  }, [latestResultMsg, handleExportMessage, refreshActiveSchema]);

  const onSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const prompt = textInput;
    setTextInput('');
    handleTurnSubmit(prompt, 'text');
  };

  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden bg-[#000000]">
      {/* LEFT PANEL: Fixed Hands-Free Voice AI Agent */}
      <section className="flex shrink-0 flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#262626] bg-[#0A0A0A] p-5 lg:w-[340px] xl:w-[360px]">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={handleClearResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Clear
            </button>

            <div className="flex flex-col items-end gap-1.5">
              {/* Read-Only Toggle Button */}
              <button
                type="button"
                role="switch"
                aria-checked={securitySettings.readOnlyMode}
                onClick={handleToggleReadOnly}
                title={
                  securitySettings.readOnlyMode
                    ? 'Read-Only ON (Click to allow creating & updating)'
                    : 'Read + Write ON (Deletions ask approval)'
                }
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                  securitySettings.readOnlyMode
                    ? 'border-[#262626] bg-[#171717] text-[#E4E4E7] hover:bg-[#1F1F1F]'
                    : 'border-[#23784F]/50 bg-[#23784F]/15 text-[#67B98B] hover:bg-[#23784F]/25'
                )}
              >
                {securitySettings.readOnlyMode ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <LockOpen className="h-3.5 w-3.5" />
                )}
                <span>{securitySettings.readOnlyMode ? 'Read-Only' : 'Read + Write'}</span>
              </button>
            </div>
          </div>
        </div>
        {backgroundJobs.length > 0 && (
          <div className="w-full space-y-1.5 pt-2">
            {backgroundJobs.map((job) => (
              <div
                key={job.id}
                className="w-full rounded-lg border border-[#262626] bg-[#111111] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-medium text-white">
                    Background Job {job.id}: {job.table}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-medium',
                      job.status === 'running' && 'bg-blue-500/15 text-blue-400',
                      job.status === 'completed' && 'bg-emerald-500/15 text-emerald-400',
                      job.status === 'failed' && 'bg-red-500/15 text-red-400'
                    )}
                  >
                    {job.status === 'running'
                      ? `${job.done.toLocaleString()}/${job.total.toLocaleString()} (${job.pct}%)`
                      : job.status === 'completed'
                      ? `Done (${job.done.toLocaleString()})`
                      : 'Failed'}
                  </span>
                </div>
                {job.status === 'running' && (
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#262626]">
                    <div
                      className="h-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${job.pct}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Fixed 5-Dots Voice Visualizer & Simple Toggle */}
        <div className="flex flex-1 flex-col items-center justify-center">
          <VoiceOrb
            sessionActive={sessionActive}
            state={orbState}
            durationSec={durationSec}
            responseLatencyMs={responseLatencyMs}
            agentBands={agentBands}
            onToggleSession={toggleVoiceSession}
            micMuted={micMuted}
            onToggleMicMute={toggleMicMute}
            muted={!audioOutputEnabled}
            onToggleMute={() => setAudioOutputEnabled(!audioOutputEnabled)}
            className="w-full"
          />
          {audioInputs.length > 0 && (
            <div className="mt-2 flex items-center justify-center">
              <select
                value={selectedMicId}
                onChange={(e) => selectMic(e.target.value)}
                aria-label="Select microphone"
                className="max-w-[240px] truncate rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1 text-[11px] text-[#A1A1AA] focus:border-[#404040] focus:outline-none"
              >
                {audioInputs.map((mic, i) => (
                  <option key={mic.deviceId || i} value={mic.deviceId}>
                    {mic.label || `Microphone ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Chat Input Box */}
        <div className="pt-2">
          <form
            onSubmit={onSubmitText}
            className="flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] p-1 focus-within:border-[#333333] transition-shadow"
          >
            <input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a question..."
              className="min-w-0 flex-1 bg-transparent px-2.5 py-1 text-xs text-[#FFFFFF] placeholder-[#71717A] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!textInput.trim()}
              className="flex h-8 items-center gap-1 rounded-md bg-[#1A5F3D] px-3 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#164029] disabled:opacity-40 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </section>

      {/* RIGHT PANEL: Schema Visualizer & Query Data View */}
      <section className="relative hidden lg:flex flex-1 flex-col bg-[#000000] overflow-hidden">
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => refreshActiveSchema()}
            disabled={schemaLoading}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#111111]/90 px-3 py-1.5 text-[11px] font-medium text-[#E4E4E7] hover:bg-[#171717] hover:text-[#FFFFFF] backdrop-blur transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh live schema & row counts"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-[#67B98B]', schemaLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
          {activeResults && rightView === 'data' && (
            <button
              type="button"
              onClick={() =>
                handleExportMessage(
                  latestResultMsg ?? {
                    id: 'live-export',
                    role: 'assistant',
                    content: '',
                    results: activeResults,
                    timestamp: new Date().toISOString(),
                  }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#111111]/90 px-3 py-1.5 text-[11px] font-medium text-[#E4E4E7] hover:bg-[#171717] hover:text-[#FFFFFF] backdrop-blur transition-colors cursor-pointer"
              title="Export results to CSV"
            >
              <Download className="h-3.5 w-3.5 text-[#67B98B]" />
              <span>Export CSV</span>
            </button>
          )}
          {activeResults && (
            <div className="inline-flex items-center rounded-full border border-[#262626] bg-[#111111]/90 p-0.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={() => setRightView('schema')}
                className={cn(
                  'rounded-full px-3 py-1 font-medium transition-colors cursor-pointer',
                  rightView === 'schema'
                    ? 'bg-[#262626] text-[#FFFFFF]'
                    : 'text-[#A1A1AA] hover:text-[#FFFFFF]'
                )}
              >
                Schema
              </button>
              <button
                type="button"
                onClick={() => setRightView('data')}
                className={cn(
                  'rounded-full px-3 py-1 font-medium transition-colors cursor-pointer',
                  rightView === 'data'
                    ? 'bg-[#23784F]/25 text-[#67B98B]'
                    : 'text-[#A1A1AA] hover:text-[#FFFFFF]'
                )}
              >
                Data ({activeResults.rowCount ?? activeResults.rows.length})
              </button>
            </div>
          )}
        </div>

        {rightView === 'data' && activeResults ? (
          (() => {
            const totalRows = activeResults.rows.length;
            const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
            const safePage = Math.min(dataPage, totalPages);
            const startIdx = (safePage - 1) * pageSize;
            const pageRows = activeResults.rows.slice(startIdx, startIdx + pageSize);

            return (
              <div className="flex h-full flex-col overflow-hidden p-5 pt-14">
                <div className="flex-1 overflow-auto rounded-xl border border-[#262626] bg-[#0A0A0A]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 bg-[#111111] text-[#A1A1AA]">
                      <tr>
                        {activeResults.columns.map((col) => (
                          <th
                            key={col.name}
                            className="border-b border-[#262626] px-3.5 py-2.5 font-medium whitespace-nowrap"
                          >
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A1A1A] text-[#E4E4E7]">
                      {pageRows.map((row, idx) => (
                        <tr key={startIdx + idx} className="hover:bg-[#111111]/70">
                          {activeResults.columns.map((col) => {
                            const val = row[col.name];
                            return (
                              <td key={col.name} className="px-3.5 py-2 whitespace-nowrap max-w-[280px] truncate">
                                {val === null || val === undefined ? (
                                  <span className="text-[#52525B]">NULL</span>
                                ) : typeof val === 'object' ? (
                                  JSON.stringify(val)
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

                {totalPages > 1 && (
                  <div className="mt-3 flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>
                      Showing {startIdx + 1}–{Math.min(startIdx + pageSize, totalRows)} of {totalRows}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDataPage((p) => Math.max(1, p - 1))}
                        disabled={safePage <= 1}
                        className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-1 text-[#E4E4E7] hover:bg-[#171717] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Previous
                      </button>
                      <span className="font-mono text-[11px]">
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDataPage((p) => Math.min(totalPages, p + 1))}
                        disabled={safePage >= totalPages}
                        className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-1 text-[#E4E4E7] hover:bg-[#171717] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <SchemaVisualizer
            tables={activeSchemaTables}
            databaseName={activeDatabase?.name}
          />
        )}
      </section>

      <ConfirmationDialog
        open={Boolean(pendingApproval)}
        title="Approve Database Deletion"
        description="Review the statement and affected records below before deleting from your PostgreSQL database."
        sqlPreview={pendingApproval?.sql}
        previewResults={pendingApproval?.previewResults}
        confirmLabel="Approve & Delete"
        destructive
        onConfirm={handleApproveDelete}
        onCancel={handleCancelDelete}
      />
    </div>
  );
}
