'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Database,
  Lock,
  LockOpen,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Table2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { useVoice } from '@/context/voice-context';
import type { AssistantMessage, ConversationSession } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';
import { LiveWorkspaceStage } from '@/components/voice/LiveWorkspaceStage';

const SUGGESTED_PROMPTS = [
  'What tables are in my database?',
  'Show me the top 10 records by value',
  'Summarize recent activity',
];

export default function VoiceAssistantPage() {
  const {
    activeDatabase,
    conversations,
    setConversations,
    securitySettings,
    pushToast,
  } = useApp();

  const {
    sessionActive,
    orbState,
    durationSec,
    agentBands,
    audioOutputEnabled,
    setAudioOutputEnabled,
    pendingApproval,
    setPendingApproval,
    liveActivity,
    setLiveActivity,
    activeConvId,
    setActiveConvId,
    toggleVoiceSession,
    handleTurnSubmit,
    handleToggleReadOnly,
    handleApproveDelete,
    handleCancelDelete,
  } = useVoice();

  const [textInput, setTextInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleItems.length]);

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

  const handleExportMessage = (msg: AssistantMessage) => {
    if (!msg.results) return;
    const filename = `voicedb_results_${new Date().toISOString().slice(0, 10)}.csv`;
    downloadBlob(
      rowsToCSV(msg.results.columns, msg.results.rows),
      filename,
      'text/csv;charset=utf-8;'
    );
    pushToast({ title: `Downloaded ${filename}`, variant: 'success' });
  };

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
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClearResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Clear
            </button>

            <div className="flex items-center gap-1.5">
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
                    ? 'border-[#67B98B]/50 bg-[#171717] text-[#FFFFFF]'
                    : 'border-[#F4AE29]/55 bg-[#E6E8B2]/55 text-[#F4AE29]'
                )}
              >
                {securitySettings.readOnlyMode ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <LockOpen className="h-3.5 w-3.5" />
                )}
                <span>{securitySettings.readOnlyMode ? 'Read-Only' : 'Read + Write'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !audioOutputEnabled;
                  setAudioOutputEnabled(next);
                  if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                className="inline-flex items-center justify-center rounded-lg border border-[#262626] bg-[#111111] p-1.5 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF] transition-colors"
                title={audioOutputEnabled ? 'Sound On' : 'Muted'}
                aria-label="Toggle spoken audio"
              >
                {audioOutputEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#FFFFFF]" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Fixed 5-Dots Voice Visualizer & Simple Toggle */}
        <VoiceOrb
          sessionActive={sessionActive}
          state={orbState}
          durationSec={durationSec}
          agentBands={agentBands}
          onToggleSession={toggleVoiceSession}
        />

        {/* Quick Prompts */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-[#A1A1AA]">Quick questions</p>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleTurnSubmit(prompt, 'text')}
                className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-2 text-left text-xs text-[#E4E4E7] hover:border-[#333333] hover:bg-[#171717] hover:text-[#FFFFFF] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Scrollable Visual Data Results & Typed Text Only */}
      <section className="flex min-w-0 flex-1 flex-col bg-[#000000] lg:overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-5">
            {liveActivity && (
              <LiveWorkspaceStage
                activity={liveActivity}
                databaseName={activeDatabase?.name}
              />
            )}

            {visibleItems.length === 0 && !liveActivity ? (
              <div className="flex min-h-[52vh] flex-col items-center justify-center rounded-2xl border border-dashed border-[#333333] bg-[#111111] p-8 text-center shadow-[0_2px_12px_rgba(9,41,14,0.035)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#262626] bg-[#171717] text-[#FFFFFF]">
                  {activeDatabase ? <Table2 className="h-5 w-5" /> : <Database className="h-5 w-5" />}
                </div>
                <h2 className="mt-4 text-sm font-semibold text-[#FFFFFF]">
                  {activeDatabase
                    ? `Connected to ${activeDatabase.name}`
                    : 'Connect a PostgreSQL database'}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A1A1AA]">
                  {activeDatabase
                    ? 'Speak naturally using the Voice Agent on the left, or type a question below. Your visual data tables and results will appear here.'
                    : 'Add your PostgreSQL connection link first so the AI can inspect your live tables and answer with real data.'}
                </p>
                {!activeDatabase && (
                  <Link
                    href="/app/connections"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-4 py-2 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#164029] transition-colors"
                  >
                    Connect PostgreSQL
                  </Link>
                )}
              </div>
            ) : (
              visibleItems.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onConfirmMutation={(m) =>
                    setPendingApproval({
                      source: 'http',
                      messageId: m.id,
                      sql: m.sql ?? '',
                      previewResults: m.previewResults ?? null,
                    })
                  }
                  onExportMessage={handleExportMessage}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="shrink-0 border-t border-[#262626] bg-[#0A0A0A] px-4 py-3 sm:px-8">
          <form
            onSubmit={onSubmitText}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-[#262626] bg-[#111111] p-1.5 shadow-[0_2px_12px_rgba(9,41,14,0.035)] focus-within:border-[#333333] transition-shadow"
          >
            <input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a question to display here..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#FFFFFF] placeholder-[#71717A] focus:outline-none"
            />

            <button
              type="button"
              onClick={toggleVoiceSession}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                sessionActive
                  ? 'bg-[#D03839] text-white hover:bg-[#B82D2E]'
                  : 'bg-[#171717] text-[#FFFFFF] hover:bg-[#262626]'
              )}
              aria-label={sessionActive ? 'Turn voice off' : 'Turn voice on'}
              title={sessionActive ? 'Turn voice off' : 'Turn voice on'}
            >
              {sessionActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <button
              type="submit"
              disabled={!textInput.trim()}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-4 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#164029] disabled:opacity-40 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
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
