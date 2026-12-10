'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  MessageSquare,
  Mic,
  Paperclip,
  Plus,
  Search,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { ACME_SCHEMA_TABLES } from '@/data/acme-commerce';
import { generateAssistantReply } from '@/services/ai-service';
import { executeSimulatedSql } from '@/services/database-service';
import type { AssistantMessage, ConversationSession, VoiceOrbState } from '@/types';
import { cn, downloadBlob, rowsToCSV } from '@/lib/utils';
import { DatabaseSelector } from '@/components/ui/DatabaseSelector';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';

const SUGGESTED_PROMPTS = [
  'Show my highest-revenue customers.',
  'Find orders placed this week.',
  'Compare monthly sales.',
  'Which products are running low?',
  'Explain my database structure.',
];

const MOCK_TRANSCRIPTS = [
  'Show me the top 10 customers by total revenue this month.',
  'Which products are running low on stock?',
  'Compare monthly sales across 2026.',
  'Find orders placed this week.',
];

const PROCESSING_STEPS = [
  'Understanding your request...',
  'Analyzing database schema...',
  'Preparing SQL query...',
];

function AssistantWorkspaceInner() {
  const searchParams = useSearchParams();
  const initialPromptParam = searchParams.get('prompt');

  const {
    activeDatabase,
    conversations,
    setConversations,
    addQueryHistory,
    addExportItem,
    voiceSettings,
    securitySettings,
    pushToast,
  } = useApp();

  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id ?? '');
  const [searchConv, setSearchConv] = useState('');
  const [composerMode, setComposerMode] = useState<'voice' | 'text'>('voice');
  const [textInput, setTextInput] = useState('');
  const [attachedTable, setAttachedTable] = useState<string | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);

  // Voice state machine
  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [durationSec, setDurationSec] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [processingPhase, setProcessingPhase] = useState(PROCESSING_STEPS[0]);
  const [isPaused, setIsPaused] = useState(false);
  const [audioOutputEnabled, setAudioOutputEnabled] = useState(true);

  const [pendingMutationMsg, setPendingMutationMsg] = useState<AssistantMessage | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const listenTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mockPhraseIdxRef = useRef(0);
  const handledQueryParamRef = useRef<string | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? conversations[0],
    [conversations, activeConvId]
  );

  const filteredConversations = useMemo(() => {
    if (!searchConv.trim()) return conversations;
    const q = searchConv.toLowerCase();
    return conversations.filter(
      (c) => c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q)
    );
  }, [conversations, searchConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, orbState]);

  const speakText = useCallback(
    (text: string) => {
      if (!audioOutputEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        // Simulate speaking window cleanly when speechSynthesis isn't available
        setOrbState('speaking');
        setIsPaused(false);
        const timer = setTimeout(() => {
          setOrbState((curr) => (curr === 'speaking' ? 'idle' : curr));
        }, 4000);
        return () => clearTimeout(timer);
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/`/g, ''));
      utterance.rate = voiceSettings.speed;
      utterance.lang = voiceSettings.language;
      utterance.onend = () => {
        setOrbState((curr) => (curr === 'speaking' ? 'idle' : curr));
      };
      utterance.onerror = () => {
        setOrbState('idle');
      };
      setOrbState('speaking');
      setIsPaused(false);
      window.speechSynthesis.speak(utterance);
      return undefined;
    },
    [audioOutputEnabled, voiceSettings.language, voiceSettings.speed]
  );

  const submitPrompt = useCallback(
    async (rawPrompt: string, mode: 'voice' | 'text') => {
      const cleaned = rawPrompt.trim();
      if (!cleaned) return;

      const finalPrompt = attachedTable
        ? `[Context: ${attachedTable} table] ${cleaned}`
        : cleaned;

      const userMsg: AssistantMessage = {
        id: `usr-${Date.now()}`,
        role: 'user',
        content: finalPrompt,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        inputMode: mode,
      };

      const targetId = activeConversation?.id ?? conversations[0]?.id;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: 'Just now',
                preview: finalPrompt,
                messages: [...c.messages, userMsg],
              }
            : c
        )
      );

      setTextInput('');
      setAttachedTable(null);

      // Processing phases animation
      setOrbState('processing');
      setProcessingPhase(PROCESSING_STEPS[0]);
      const p1 = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[1]), 240);
      const p2 = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[2]), 500);

      const reply = await generateAssistantReply(finalPrompt, mode);
      clearTimeout(p1);
      clearTimeout(p2);

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: 'Just now',
                preview: reply.content.slice(0, 72) + '...',
                messages: [...c.messages, reply],
              }
            : c
        )
      );

      if (reply.sql) {
        addQueryHistory({
          id: `qh-${Date.now()}`,
          name: cleaned.slice(0, 46),
          sql: reply.sql,
          databaseId: activeDatabase.id,
          databaseName: activeDatabase.name,
          status: reply.sqlStatus === 'pending_confirmation' ? 'pending_confirmation' : 'success',
          type: reply.queryType ?? 'read',
          durationMs: reply.results?.executionTimeMs ?? 21,
          rowCount: reply.results?.rowCount ?? 0,
          timestamp: 'Just now',
          source: mode === 'voice' ? 'voice' : 'chat',
        });
      }

      if (mode === 'voice' || audioOutputEnabled) {
        speakText(reply.content);
      } else {
        setOrbState('idle');
      }
    },
    [
      activeConversation?.id,
      activeDatabase.id,
      activeDatabase.name,
      addQueryHistory,
      attachedTable,
      audioOutputEnabled,
      conversations,
      setConversations,
      speakText,
    ]
  );

  // Trigger initial prompt from URL if navigated from dashboard/onboarding
  useEffect(() => {
    if (initialPromptParam && handledQueryParamRef.current !== initialPromptParam) {
      handledQueryParamRef.current = initialPromptParam;
      submitPrompt(initialPromptParam, 'text');
    }
  }, [initialPromptParam, submitPrompt]);

  const stopListeningCleanup = useCallback(() => {
    if (listenTimerRef.current) {
      clearInterval(listenTimerRef.current);
      listenTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  }, []);

  const handleStartListening = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setOrbState('listening');
    setDurationSec(0);
    setLiveTranscript('');

    listenTimerRef.current = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);

    // Use Web Speech API if available and mockMode is off, or stream realistic mock transcript
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!voiceSettings.mockMode && SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.lang = voiceSettings.language;
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (event) => {
          const items = Array.from(event.results);
          const transcript = items.map((r) => r[0].transcript).join(' ');
          setLiveTranscript(transcript);
        };
        rec.onerror = () => {
          stopListeningCleanup();
          setOrbState('error');
        };
        rec.start();
        recognitionRef.current = rec;
        return;
      } catch {
        // Fallback to mock streaming below
      }
    }

    // Mock Voice Streaming simulation
    const targetPhrase = MOCK_TRANSCRIPTS[mockPhraseIdxRef.current % MOCK_TRANSCRIPTS.length];
    mockPhraseIdxRef.current += 1;
    const words = targetPhrase.split(' ');
    let idx = 0;
    const wordTimer = setInterval(() => {
      idx += 1;
      setLiveTranscript(words.slice(0, idx).join(' '));
      if (idx >= words.length) {
        clearInterval(wordTimer);
      }
    }, 180);
  };

  const handleStopListening = () => {
    stopListeningCleanup();
    const transcript =
      liveTranscript.trim() || 'Show me the top 10 customers by total revenue this month.';
    submitPrompt(transcript, 'voice');
  };

  const handleTogglePauseSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (isPaused) window.speechSynthesis.resume();
      else window.speechSynthesis.pause();
    }
    setIsPaused((p) => !p);
  };

  const handleStopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPaused(false);
    setOrbState('idle');
  };

  const handleInterrupt = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPaused(false);
    setOrbState('interrupted');
  };

  const handleNewConversation = () => {
    const newSession: ConversationSession = {
      id: `conv-${Date.now()}`,
      title: 'New Voice Session',
      databaseId: activeDatabase.id,
      updatedAt: 'Just now',
      preview: 'Ask a question via voice or text...',
      messages: [
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: `Connected to ${activeDatabase.name} (${activeDatabase.database}). Tap the microphone orb or type a question to explore your tables.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sqlStatus: 'none',
        },
      ],
    };
    setConversations((prev) => [newSession, ...prev]);
    setActiveConvId(newSession.id);
    setOrbState('idle');
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutationMsg?.sql) return;
    const res = await executeSimulatedSql(pendingMutationMsg.sql, {
      readOnly: securitySettings.readOnlyMode || activeDatabase.readOnly,
    });
    const msgId = pendingMutationMsg.id;
    setPendingMutationMsg(null);

    if (res.error) {
      pushToast({ title: 'Mutation blocked', description: res.error, variant: 'error' });
      return;
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation?.id
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      sqlStatus: 'executed',
                      results: res.result,
                      insightNote: 'Mutation confirmed and committed in simulated environment.',
                    }
                  : m
              ),
            }
          : c
      )
    );
    pushToast({ title: 'Mutation executed', description: '1 row updated safely.', variant: 'success' });
  };

  const handleExportMessage = (msg: AssistantMessage) => {
    if (!msg.results) return;
    const name = `voicedb_assistant_${Date.now()}`;
    downloadBlob(
      rowsToCSV(msg.results.columns, msg.results.rows),
      `${name}.csv`,
      'text/csv;charset=utf-8;'
    );
    addExportItem({
      id: `exp-${Date.now()}`,
      name,
      format: 'CSV',
      sourceQuery: msg.sql ?? 'AI Assistant query',
      recordCount: msg.results.rowCount,
      fileSizeLabel: '1.6 KB',
      createdAt: 'Just now',
      databaseName: activeDatabase.name,
      datasetKey: 'top_customers',
    });
    pushToast({ title: 'Exported CSV', description: `${name}.csv downloaded.`, variant: 'success' });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col lg:flex-row overflow-hidden">
      {/* Left Conversation History Sidebar */}
      <aside className="hidden xl:flex w-72 shrink-0 flex-col border-r border-[#242C3A] bg-[#0D1017]">
        <div className="space-y-3 border-b border-[#242C3A] p-3.5">
          <button
            type="button"
            onClick={handleNewConversation}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] px-3 py-2 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New conversation
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6E788B]" />
            <input
              value={searchConv}
              onChange={(e) => setSearchConv(e.target.value)}
              placeholder="Search sessions..."
              className="w-full rounded-lg border border-[#242C3A] bg-[#121722] py-1.5 pl-8 pr-3 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
            />
          </div>

          <DatabaseSelector compact />
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#647084]">
            Recent Sessions
          </p>
          {filteredConversations.map((conv) => {
            const active = conv.id === activeConversation?.id;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={cn(
                  'w-full rounded-lg border p-2.5 text-left transition-colors',
                  active
                    ? 'border-[#242C3A] bg-[#171D29] text-[#F5F7FA]'
                    : 'border-transparent text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate text-xs font-medium text-[#F5F7FA]">
                    <MessageSquare className="h-3 w-3 shrink-0 text-[#8B7CFF]" />
                    <span className="truncate">{conv.title}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-[#6E788B]">{conv.updatedAt}</span>
                </div>
                <p className="mt-1 truncate text-[11px] text-[#929BAB]">{conv.preview}</p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Assistant Stage */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#090B10]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242C3A] bg-[#0D1017]/80 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#8B7CFF]" />
              <h1 className="text-sm font-semibold text-[#F5F7FA]">AI Assistant</h1>
            </div>
            <span className="text-[#242C3A]">|</span>
            <span className="font-mono text-xs text-[#929BAB]">{activeDatabase.name}</span>
            <ConnectionStatus status={activeDatabase.status} compact />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline-flex items-center rounded-md border border-[#242C3A] bg-[#121722] px-2 py-1 text-[10px] font-medium text-[#929BAB]">
              {voiceSettings.mockMode ? 'Mock Voice Engine' : 'Browser Speech API'}
            </span>

            {/* Demo State Switcher so every voice orb state can be inspected */}
            <select
              aria-label="Preview voice orb state"
              value={orbState}
              onChange={(e) => {
                const next = e.target.value as VoiceOrbState;
                stopListeningCleanup();
                if (next === 'listening') handleStartListening();
                else if (next === 'speaking') speakText('Here are your top customers from Acme Commerce.');
                else setOrbState(next);
              }}
              className="rounded-md border border-[#242C3A] bg-[#121722] px-2 py-1 text-[11px] text-[#929BAB] focus:outline-none"
            >
              <option value="idle">Orb: Idle</option>
              <option value="listening">Orb: Listening</option>
              <option value="processing">Orb: Processing</option>
              <option value="speaking">Orb: Speaking</option>
              <option value="interrupted">Orb: Interrupted</option>
              <option value="error">Orb: Error</option>
            </select>

            <button
              type="button"
              onClick={() => setAudioOutputEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-[11px] text-[#929BAB] hover:text-[#F5F7FA]"
              title="Toggle voice output"
            >
              {audioOutputEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#32C48D]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{audioOutputEnabled ? 'Voice On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={handleNewConversation}
              className="xl:hidden inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-[11px] text-[#F5F7FA]"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
        </div>

        {/* Scrollable Workspace: Primary Voice Orb + Conversation Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-6">
            {/* Voice Interaction Stage */}
            {composerMode === 'voice' && (
              <VoiceOrb
                state={orbState}
                durationSec={durationSec}
                liveTranscript={liveTranscript}
                processingPhase={processingPhase}
                isPaused={isPaused}
                onStartListening={handleStartListening}
                onStopListening={handleStopListening}
                onTogglePauseSpeaking={handleTogglePauseSpeaking}
                onStopSpeaking={handleStopSpeaking}
                onInterrupt={handleInterrupt}
                onRetry={() => setOrbState('idle')}
              />
            )}

            {/* Suggested Prompts */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#6E788B]">Try asking:</span>
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitPrompt(prompt, composerMode)}
                  className="rounded-full border border-[#242C3A] bg-[#121722] px-3 py-1 text-xs text-[#929BAB] hover:border-[#8B7CFF]/50 hover:text-[#F5F7FA] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Conversation Messages */}
            <div className="space-y-5">
              {activeConversation?.messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onConfirmMutation={(m) => setPendingMutationMsg(m)}
                  onExportMessage={handleExportMessage}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>

        {/* Bottom Composer */}
        <div className="border-t border-[#242C3A] bg-[#0D1017] px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-2">
            {attachedTable && (
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-2.5 py-1 text-[#C7C0FF]">
                  Attached table: <span className="font-mono">{attachedTable}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedTable(null)}
                    className="ml-1 text-[#929BAB] hover:text-white"
                  >
                    ×
                  </button>
                </span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitPrompt(textInput, 'text');
              }}
              className="flex items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] p-1.5 focus-within:border-[#8B7CFF]/60"
            >
              {/* Attachment table picker */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAttachMenuOpen((o) => !o)}
                  className="rounded-lg p-2 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA] transition-colors"
                  aria-label="Attach table context"
                  title="Attach table schema context"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                {attachMenuOpen && (
                  <div className="absolute bottom-11 left-0 z-30 w-52 rounded-lg border border-[#242C3A] bg-[#121722] p-1.5 shadow-2xl">
                    <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-[#6E788B]">
                      Attach Table Context
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {ACME_SCHEMA_TABLES.map((t) => (
                        <button
                          key={t.name}
                          type="button"
                          onClick={() => {
                            setAttachedTable(t.name);
                            setAttachMenuOpen(false);
                          }}
                          className="w-full rounded-md px-2 py-1.5 text-left font-mono text-xs text-[#F5F7FA] hover:bg-[#171D29]"
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Ask anything about your database, or tap the mic to speak..."
                className="flex-1 bg-transparent px-2 py-1.5 text-sm text-[#F5F7FA] placeholder-[#6E788B] focus:outline-none"
              />

              {/* Voice/Text Mode Switch */}
              <div className="hidden sm:flex items-center rounded-lg border border-[#242C3A] bg-[#0D1017] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setComposerMode('voice')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium transition-colors',
                    composerMode === 'voice'
                      ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                      : 'text-[#929BAB] hover:text-[#F5F7FA]'
                  )}
                >
                  Voice
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode('text')}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium transition-colors',
                    composerMode === 'text'
                      ? 'bg-[#171D29] text-[#F5F7FA]'
                      : 'text-[#929BAB] hover:text-[#F5F7FA]'
                  )}
                >
                  Text
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setComposerMode('voice');
                  if (orbState === 'listening') handleStopListening();
                  else handleStartListening();
                }}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                  orbState === 'listening'
                    ? 'bg-[#F06B75] text-white'
                    : 'bg-[#171D29] text-[#8B7CFF] hover:bg-[#8B7CFF]/20'
                )}
                aria-label="Toggle microphone"
              >
                <Mic className="h-4 w-4" />
              </button>

              <button
                type="submit"
                disabled={!textInput.trim()}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-40 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(pendingMutationMsg)}
        title="Confirm SQL Mutation"
        description="VoiceDB AI paused this write operation because mutation confirmation is enabled in your security policy."
        sqlPreview={pendingMutationMsg?.sql}
        confirmLabel="Execute mutation"
        destructive
        onConfirm={handleConfirmMutation}
        onCancel={() => setPendingMutationMsg(null)}
      />
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-[#929BAB]">Loading Voice AI Assistant...</div>}>
      <AssistantWorkspaceInner />
    </Suspense>
  );
}
