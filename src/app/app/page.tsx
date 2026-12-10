'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Plus, Send, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { generateAssistantReply } from '@/services/ai-service';
import { executeSimulatedSql } from '@/services/database-service';
import type { AssistantMessage, ConversationSession, VoiceOrbState } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';

const SUGGESTED_PROMPTS = [
  'Show my highest-revenue customers.',
  'Which products are running low?',
  'Find orders placed this week.',
  'Explain my database structure.',
];

const MOCK_TRANSCRIPTS = [
  'Show me the top 10 customers by total revenue this month.',
  'Which products are running low on stock?',
  'Find orders placed this week.',
];

const PROCESSING_STEPS = [
  'Understanding your request...',
  'Analyzing database schema...',
  'Preparing SQL query...',
];

export default function VoiceAssistantPage() {
  const {
    activeDatabase,
    conversations,
    setConversations,
    voiceSettings,
    securitySettings,
    pushToast,
  } = useApp();

  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id ?? '');
  const [composerMode, setComposerMode] = useState<'voice' | 'text'>('voice');
  const [textInput, setTextInput] = useState('');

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

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? conversations[0],
    [conversations, activeConvId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, orbState]);

  const speakText = useCallback(
    (text: string) => {
      if (!audioOutputEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setOrbState('speaking');
        setIsPaused(false);
        setTimeout(() => {
          setOrbState((curr) => (curr === 'speaking' ? 'idle' : curr));
        }, 3500);
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/`/g, ''));
      utterance.rate = voiceSettings.speed;
      utterance.lang = voiceSettings.language;
      utterance.onend = () => setOrbState((curr) => (curr === 'speaking' ? 'idle' : curr));
      utterance.onerror = () => setOrbState('idle');
      setOrbState('speaking');
      setIsPaused(false);
      window.speechSynthesis.speak(utterance);
    },
    [audioOutputEnabled, voiceSettings.language, voiceSettings.speed]
  );

  const submitPrompt = useCallback(
    async (rawPrompt: string, mode: 'voice' | 'text') => {
      const cleaned = rawPrompt.trim();
      if (!cleaned) return;

      const userMsg: AssistantMessage = {
        id: createId('usr'),
        role: 'user',
        content: cleaned,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        inputMode: mode,
      };

      const targetId = activeConversation?.id ?? conversations[0]?.id;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? { ...c, updatedAt: 'Just now', preview: cleaned, messages: [...c.messages, userMsg] }
            : c
        )
      );
      setTextInput('');

      setOrbState('processing');
      setProcessingPhase(PROCESSING_STEPS[0]);
      const p1 = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[1]), 240);
      const p2 = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[2]), 500);

      const reply = await generateAssistantReply(cleaned, mode);
      clearTimeout(p1);
      clearTimeout(p2);

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: 'Just now',
                preview: reply.content.slice(0, 64),
                messages: [...c.messages, reply],
              }
            : c
        )
      );

      if (mode === 'voice' || audioOutputEnabled) {
        speakText(reply.content);
      } else {
        setOrbState('idle');
      }
    },
    [activeConversation?.id, audioOutputEnabled, conversations, setConversations, speakText]
  );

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
          setLiveTranscript(items.map((r) => r[0].transcript).join(' '));
        };
        rec.onerror = () => {
          stopListeningCleanup();
          setOrbState('error');
        };
        rec.start();
        recognitionRef.current = rec;
        return;
      } catch {
        // fallback to mock streaming
      }
    }

    const targetPhrase = MOCK_TRANSCRIPTS[mockPhraseIdxRef.current % MOCK_TRANSCRIPTS.length];
    mockPhraseIdxRef.current += 1;
    const words = targetPhrase.split(' ');
    let idx = 0;
    const wordTimer = setInterval(() => {
      idx += 1;
      setLiveTranscript(words.slice(0, idx).join(' '));
      if (idx >= words.length) clearInterval(wordTimer);
    }, 170);
  };

  const handleStopListening = () => {
    stopListeningCleanup();
    const transcript =
      liveTranscript.trim() || 'Show me the top 10 customers by total revenue this month.';
    submitPrompt(transcript, 'voice');
  };

  const handleNewChat = () => {
    const session: ConversationSession = {
      id: createId('conv'),
      title: `Session ${conversations.length + 1}`,
      databaseId: activeDatabase.id,
      updatedAt: 'Just now',
      preview: 'New voice session',
      messages: [
        {
          id: createId('welcome'),
          role: 'assistant',
          content: `Connected to ${activeDatabase.name}. Ask anything via voice or text.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sqlStatus: 'none',
        },
      ],
    };
    setConversations((prev) => [session, ...prev]);
    setActiveConvId(session.id);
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
                m.id === msgId ? { ...m, sqlStatus: 'executed', results: res.result } : m
              ),
            }
          : c
      )
    );
    pushToast({ title: 'Mutation executed', variant: 'success' });
  };

  const handleExportMessage = (msg: AssistantMessage) => {
    if (!msg.results) return;
    const filename = `voicedb_export_${new Date().toISOString().slice(0, 10)}.csv`;
    downloadBlob(rowsToCSV(msg.results.columns, msg.results.rows), filename, 'text/csv;charset=utf-8;');
    pushToast({ title: `Downloaded ${filename}`, variant: 'success' });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-[#090B10]">
      {/* Compact Session Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242C3A] bg-[#0D1017]/60 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2">
          <select
            aria-label="Select conversation"
            value={activeConversation?.id}
            onChange={(e) => setActiveConvId(e.target.value)}
            className="rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-xs text-[#F5F7FA] focus:outline-none"
          >
            {conversations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-xs text-[#F5F7FA] hover:border-[#344054]"
          >
            <Plus className="h-3.5 w-3.5 text-[#8B7CFF]" />
            New
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAudioOutputEnabled((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
        >
          {audioOutputEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-[#32C48D]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
          {audioOutputEnabled ? 'Voice On' : 'Muted'}
        </button>
      </div>

      {/* Main Scrollable Stage */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {composerMode === 'voice' && (
            <VoiceOrb
              state={orbState}
              durationSec={durationSec}
              liveTranscript={liveTranscript}
              processingPhase={processingPhase}
              isPaused={isPaused}
              onStartListening={handleStartListening}
              onStopListening={handleStopListening}
              onTogglePauseSpeaking={() => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  if (isPaused) window.speechSynthesis.resume();
                  else window.speechSynthesis.pause();
                }
                setIsPaused((p) => !p);
              }}
              onStopSpeaking={() => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setIsPaused(false);
                setOrbState('idle');
              }}
              onInterrupt={() => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setIsPaused(false);
                setOrbState('interrupted');
              }}
              onRetry={() => setOrbState('idle')}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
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

          <div className="space-y-4">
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt(textInput, 'text');
          }}
          className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] p-1.5 focus-within:border-[#8B7CFF]/60"
        >
          <input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Ask a question or tap the mic to speak..."
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#F5F7FA] placeholder-[#6E788B] focus:outline-none"
          />

          <div className="hidden sm:flex items-center rounded-lg border border-[#242C3A] bg-[#0D1017] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setComposerMode('voice')}
              className={cn(
                'rounded-md px-2.5 py-1 font-medium',
                composerMode === 'voice' ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]' : 'text-[#929BAB]'
              )}
            >
              Voice
            </button>
            <button
              type="button"
              onClick={() => setComposerMode('text')}
              className={cn(
                'rounded-md px-2.5 py-1 font-medium',
                composerMode === 'text' ? 'bg-[#171D29] text-[#F5F7FA]' : 'text-[#929BAB]'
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
            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      <ConfirmationDialog
        open={Boolean(pendingMutationMsg)}
        title="Confirm SQL Mutation"
        description="Review this write statement before applying changes."
        sqlPreview={pendingMutationMsg?.sql}
        confirmLabel="Execute mutation"
        destructive
        onConfirm={handleConfirmMutation}
        onCancel={() => setPendingMutationMsg(null)}
      />
    </div>
  );
}
