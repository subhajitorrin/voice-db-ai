'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { generateAssistantReply } from '@/services/ai-service';
import { executeSimulatedSql } from '@/services/database-service';
import type { AssistantMessage, ConversationSession, VoiceOrbState } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';

const SUGGESTED_PROMPTS = [
  'Who are my top customers?',
  'Which products are running low?',
  'Show orders from this week',
];

const MOCK_TRANSCRIPTS = [
  'Who are my top 10 customers by revenue this month?',
  'Which products are running low on stock?',
  'Show orders from this week',
];

const PROCESSING_STEPS = ['Listening...', 'Finding your data...', 'Preparing answer...'];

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
  }, [activeConversation?.messages.length]);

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
      const utterance = new SpeechSynthesisUtterance(text);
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
      setProcessingPhase(PROCESSING_STEPS[1]);
      const p2 = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[2]), 350);

      const reply = await generateAssistantReply(cleaned, mode);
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
      liveTranscript.trim() || 'Who are my top 10 customers by revenue this month?';
    submitPrompt(transcript, 'voice');
  };

  const handleNewChat = () => {
    const session: ConversationSession = {
      id: createId('conv'),
      title: `New chat`,
      databaseId: activeDatabase.id,
      updatedAt: 'Just now',
      preview: 'New voice session',
      messages: [
        {
          id: createId('welcome'),
          role: 'assistant',
          content: `I'm ready to help with ${activeDatabase.name}. Tap the microphone or type a question below.`,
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
      pushToast({ title: 'Update blocked', description: res.error, variant: 'error' });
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
    pushToast({ title: 'Records updated', variant: 'success' });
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

  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden bg-[#090B10]">
      {/* LEFT PANEL: Calm Fixed Voice Agent */}
      <section className="flex shrink-0 flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#242C3A] bg-[#0D1017]/60 p-5 lg:w-[340px] xl:w-[360px]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#8B7CFF]" />
            New chat
          </button>

          <button
            type="button"
            onClick={() => setAudioOutputEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-1.5 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
            title="Toggle spoken replies"
          >
            {audioOutputEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#32C48D]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{audioOutputEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
        </div>

        {/* Centered Voice Orb */}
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

        {/* Minimal Plain-English Suggestions */}
        <div className="space-y-2">
          <p className="text-[11px] text-[#6E788B]">Try asking</p>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitPrompt(prompt, 'voice')}
                className="rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-2 text-left text-xs text-[#D1D7E2] hover:border-[#8B7CFF]/50 hover:text-[#F5F7FA] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Scrollable Answers & Data + Pinned Bottom Input */}
      <section className="flex min-w-0 flex-1 flex-col bg-[#090B10] lg:overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-5">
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

        <div className="shrink-0 border-t border-[#242C3A] bg-[#0D1017] px-4 py-3 sm:px-8">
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
              placeholder="Ask a question in plain English..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#F5F7FA] placeholder-[#6E788B] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => {
                if (orbState === 'listening') handleStopListening();
                else handleStartListening();
              }}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                orbState === 'listening'
                  ? 'bg-[#F06B75] text-white'
                  : 'bg-[#171D29] text-[#8B7CFF] hover:bg-[#8B7CFF]/20'
              )}
              aria-label={orbState === 'listening' ? 'Stop listening' : 'Start voice input'}
            >
              <Mic className="h-4 w-4" />
            </button>

            <button
              type="submit"
              disabled={!textInput.trim()}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-40 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
      </section>

      <ConfirmationDialog
        open={Boolean(pendingMutationMsg)}
        title="Confirm Record Update"
        description="Please review this change before applying it to your database."
        sqlPreview={pendingMutationMsg?.sql}
        confirmLabel="Apply update"
        destructive
        onConfirm={handleConfirmMutation}
        onCancel={() => setPendingMutationMsg(null)}
      />
    </div>
  );
}
