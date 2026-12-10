'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { useApp } from '@/context/app-context';
import { generateAssistantReply } from '@/services/ai-service';
import { executeDatabaseSql } from '@/services/database-service';
import type { AssistantMessage, ConversationSession, QueryResultSet, VoiceOrbState } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';

const SUGGESTED_PROMPTS = [
  'Tell me top performing customers of the month',
  'Which products are running low?',
  'Show orders from this week',
];

const MOCK_CONVERSATION_TURNS = [
  'Tell me top performing customers of the month',
  'Which products are running low on stock?',
  'Show me orders from this week',
];

const PROCESSING_STEPS = ['Listening...', 'Finding your data...', 'Answering...'];

export default function VoiceAssistantPage() {
  const {
    activeDatabase,
    activeSchemaTables,
    conversations,
    setConversations,
    voiceSettings,
    securitySettings,
    pushToast,
  } = useApp();

  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id ?? '');
  const [textInput, setTextInput] = useState('');

  // Live voice session state
  const [sessionActive, setSessionActive] = useState(false);
  const [livekitConnected, setLivekitConnected] = useState(false);
  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [durationSec, setDurationSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0.2);
  const [vadSpeakingDetected, setVadSpeakingDetected] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [aiCaption, setAiCaption] = useState('');
  const [processingPhase, setProcessingPhase] = useState(PROCESSING_STEPS[0]);
  const [audioOutputEnabled, setAudioOutputEnabled] = useState(true);
  const [pendingMutationMsg, setPendingMutationMsg] = useState<AssistantMessage | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Refs for LiveKit + Browser VAD fallback lifecycle
  const sessionActiveRef = useRef(false);
  const orbStateRef = useRef<VoiceOrbState>('idle');
  const transcriptRef = useRef('');
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mockTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mockIntervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechDetectedRef = useRef(false);
  const mockTurnIdxRef = useRef(0);

  // LiveKit Room & attached remote audio refs
  const livekitRoomRef = useRef<Room | null>(null);
  const remoteAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const pendingLivekitSqlRef = useRef<string | null>(null);
  const pendingLivekitResultsRef = useRef<QueryResultSet | null>(null);
  const activeConvIdRef = useRef(activeConvId);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? conversations[0],
    [conversations, activeConvId]
  );

  useEffect(() => {
    activeConvIdRef.current = activeConversation?.id ?? '';
  }, [activeConversation?.id]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length]);

  useEffect(() => {
    remoteAudioElsRef.current.forEach((el) => {
      el.muted = !audioOutputEnabled;
    });
  }, [audioOutputEnabled]);

  const clearTurnTimers = useCallback(() => {
    mockTimersRef.current.forEach(clearTimeout);
    mockTimersRef.current = [];
    mockIntervalsRef.current.forEach(clearInterval);
    mockIntervalsRef.current = [];
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
  }, []);

  const stopVoiceHardware = useCallback(() => {
    clearTurnTimers();
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
    if (vadRafRef.current) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (livekitRoomRef.current) {
      livekitRoomRef.current.disconnect().catch(() => {});
      livekitRoomRef.current = null;
    }
    remoteAudioElsRef.current.forEach((el) => {
      el.srcObject = null;
      el.remove();
    });
    remoteAudioElsRef.current = [];

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [clearTurnTimers]);

  useEffect(() => {
    return () => {
      sessionActiveRef.current = false;
      stopVoiceHardware();
    };
  }, [stopVoiceHardware]);

  const stopLiveSession = useCallback(() => {
    sessionActiveRef.current = false;
    setSessionActive(false);
    setLivekitConnected(false);
    setOrbState('idle');
    setVadSpeakingDetected(false);
    setAudioLevel(0.2);
    setLiveTranscript('');
    setAiCaption('');
    transcriptRef.current = '';
    speechDetectedRef.current = false;
    pendingLivekitSqlRef.current = null;
    pendingLivekitResultsRef.current = null;
    stopVoiceHardware();
  }, [stopVoiceHardware]);

  const appendMessageToActiveConv = useCallback(
    (msg: AssistantMessage) => {
      const targetId = activeConvIdRef.current || conversations[0]?.id;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: 'Just now',
                preview: msg.content.slice(0, 64),
                messages: [...c.messages, msg],
              }
            : c
        )
      );
    },
    [conversations, setConversations]
  );

  // Ref for recursive Browser VAD turn loop (fallback when LiveKit server isn't running)
  const beginListeningTurnRef = useRef<() => void>(() => {});

  const speakResponseInRealTime = useCallback(
    (text: string) => {
      if (!sessionActiveRef.current) {
        setOrbState('idle');
        return;
      }

      setOrbState('speaking');
      setVadSpeakingDetected(false);
      setAiCaption('');

      const words = text.split(' ');
      let wIdx = 0;
      const captionTimer = setInterval(() => {
        if (!sessionActiveRef.current || orbStateRef.current !== 'speaking') {
          clearInterval(captionTimer);
          return;
        }
        wIdx += 1;
        setAiCaption(words.slice(0, wIdx).join(' '));
        setAudioLevel(0.45 + ((wIdx % 5) * 0.1));
        if (wIdx >= words.length) clearInterval(captionTimer);
      }, 145);
      mockIntervalsRef.current.push(captionTimer);

      const finishSpeaking = () => {
        clearInterval(captionTimer);
        if (!sessionActiveRef.current) {
          setOrbState('idle');
          return;
        }
        setAiCaption('');
        const nextTurnTimer = setTimeout(() => {
          if (sessionActiveRef.current && !livekitRoomRef.current) {
            beginListeningTurnRef.current();
          }
        }, 450);
        mockTimersRef.current.push(nextTurnTimer);
      };

      if (audioOutputEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = voiceSettings.speed;
        utterance.lang = voiceSettings.language;
        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;
        window.speechSynthesis.speak(utterance);
      } else {
        const estimatedMs = Math.max(2400, words.length * 165);
        const doneTimer = setTimeout(finishSpeaking, estimatedMs);
        mockTimersRef.current.push(doneTimer);
      }
    },
    [audioOutputEnabled, voiceSettings.language, voiceSettings.speed]
  );

  const handleTurnSubmit = useCallback(
    async (rawPrompt: string, mode: 'voice' | 'text') => {
      const cleaned = rawPrompt.trim();
      if (!cleaned) return;

      // If connected to LiveKit Room, forward text input directly to the Python agent
      if (livekitRoomRef.current && mode === 'text') {
        try {
          const payload = new TextEncoder().encode(
            JSON.stringify({ type: 'user_text', text: cleaned })
          );
          await livekitRoomRef.current.localParticipant.publishData(payload, {
            reliable: true,
            topic: 'voicedb.commands',
          });
          setTextInput('');
          return;
        } catch {
          // Fall through to HTTP /api/ai/ask if data publish fails
        }
      }

      clearTurnTimers();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      appendMessageToActiveConv({
        id: createId('usr'),
        role: 'user',
        content: cleaned,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        inputMode: mode,
      });

      setTextInput('');
      setLiveTranscript('');
      transcriptRef.current = '';
      speechDetectedRef.current = false;
      setVadSpeakingDetected(false);

      setOrbState('processing');
      setProcessingPhase(PROCESSING_STEPS[1]);
      const pTimer = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[2]), 350);
      mockTimersRef.current.push(pTimer);

      const reply = await generateAssistantReply(cleaned, mode, {
        database: activeDatabase,
        schemaTables: activeSchemaTables,
        readOnly: securitySettings.readOnlyMode || activeDatabase.readOnly,
      });
      clearTimeout(pTimer);

      appendMessageToActiveConv(reply);

      if (sessionActiveRef.current) {
        speakResponseInRealTime(reply.content);
      } else {
        setOrbState('idle');
      }
    },
    [
      activeDatabase,
      activeSchemaTables,
      appendMessageToActiveConv,
      clearTurnTimers,
      securitySettings.readOnlyMode,
      speakResponseInRealTime,
    ]
  );

  const startMockVadTurn = useCallback(() => {
    const phrase =
      MOCK_CONVERSATION_TURNS[mockTurnIdxRef.current % MOCK_CONVERSATION_TURNS.length];
    mockTurnIdxRef.current += 1;
    const words = phrase.split(' ');
    let idx = 0;

    const startDelay = setTimeout(() => {
      if (!sessionActiveRef.current || orbStateRef.current !== 'listening') return;
      setVadSpeakingDetected(true);

      const wordStream = setInterval(() => {
        if (!sessionActiveRef.current || orbStateRef.current !== 'listening') {
          clearInterval(wordStream);
          return;
        }
        idx += 1;
        const partial = words.slice(0, idx).join(' ');
        transcriptRef.current = partial;
        setLiveTranscript(partial);
        setAudioLevel(0.45 + ((idx % 4) * 0.14));

        if (idx >= words.length) {
          clearInterval(wordStream);
          setVadSpeakingDetected(false);
          setAudioLevel(0.2);

          silenceTimeoutRef.current = setTimeout(() => {
            if (sessionActiveRef.current && orbStateRef.current === 'listening') {
              handleTurnSubmit(transcriptRef.current, 'voice');
            }
          }, 900);
        }
      }, 175);
      mockIntervalsRef.current.push(wordStream);
    }, 650);

    mockTimersRef.current.push(startDelay);
  }, [handleTurnSubmit]);

  const startLiveSpeechRecognition = useCallback(() => {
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
    if (!SpeechRecognition) return false;

    try {
      const rec = new SpeechRecognition();
      rec.lang = voiceSettings.language;
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (event) => {
        const items = Array.from(event.results);
        const text = items.map((r) => r[0].transcript).join(' ').trim();
        if (!text) return;

        transcriptRef.current = text;
        setLiveTranscript(text);
        speechDetectedRef.current = true;
        setVadSpeakingDetected(true);

        if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
        silenceTimeoutRef.current = setTimeout(() => {
          if (sessionActiveRef.current && transcriptRef.current.trim()) {
            handleTurnSubmit(transcriptRef.current, 'voice');
          }
        }, 1100);
      };
      rec.onerror = () => {};
      rec.start();
      recognitionRef.current = rec;
      return true;
    } catch {
      return false;
    }
  }, [handleTurnSubmit, voiceSettings.language]);

  const beginListeningTurn = useCallback(() => {
    if (!sessionActiveRef.current || livekitRoomRef.current) return;
    clearTurnTimers();
    setOrbState('listening');
    setLiveTranscript('');
    transcriptRef.current = '';
    speechDetectedRef.current = false;
    setVadSpeakingDetected(false);

    if (!voiceSettings.mockMode && mediaStreamRef.current) {
      const startedRec = startLiveSpeechRecognition();
      if (!startedRec) startMockVadTurn();
    } else {
      startMockVadTurn();
    }
  }, [clearTurnTimers, startLiveSpeechRecognition, startMockVadTurn, voiceSettings.mockMode]);

  useEffect(() => {
    beginListeningTurnRef.current = beginListeningTurn;
  }, [beginListeningTurn]);

  const startBrowserVadFallback = useCallback(async () => {
    setLivekitConnected(false);
    setOrbState('listening');

    if (!voiceSettings.mockMode && typeof navigator !== 'undefined' && navigator.mediaDevices) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!sessionActiveRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const monitorVad = () => {
          if (!sessionActiveRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length / 255;
          setAudioLevel(avg);

          if (avg > 0.14) {
            if (orbStateRef.current === 'speaking') {
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
              beginListeningTurnRef.current();
            } else if (orbStateRef.current === 'listening') {
              setVadSpeakingDetected(true);
            }
          }
          vadRafRef.current = requestAnimationFrame(monitorVad);
        };
        vadRafRef.current = requestAnimationFrame(monitorVad);
      } catch {
        // fallback cleanly to Mock VAD
      }
    }

    beginListeningTurn();
  }, [beginListeningTurn, voiceSettings.mockMode]);

  const tryConnectLiveKit = useCallback(async (): Promise<boolean> => {
    if (voiceSettings.mockMode) return false;
    try {
      const res = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectionUrl: activeDatabase.connectionUrl ?? '',
          readOnly: securitySettings.readOnlyMode || activeDatabase.readOnly,
        }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        url?: string;
        token?: string;
      };

      if (!res.ok || !data.configured || !data.url || !data.token) {
        return false;
      }

      const room = new Room();
      livekitRoomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach() as HTMLAudioElement;
          el.autoplay = true;
          el.muted = !audioOutputEnabled;
          document.body.appendChild(el);
          remoteAudioElsRef.current.push(el);
        }
      });

      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const speakingNow = speakers.length > 0;
        setVadSpeakingDetected(speakingNow);
        setAudioLevel(speakingNow ? 0.78 : 0.22);
      });

      room.on(RoomEvent.DataReceived, (payload: Uint8Array, _p, _kind, topic?: string) => {
        if (topic && topic !== 'voicedb.events') return;
        try {
          const ev = JSON.parse(new TextDecoder().decode(payload)) as {
            type: string;
            text?: string;
            isFinal?: boolean;
            state?: string;
            phase?: string;
            role?: 'user' | 'assistant';
            sql?: string;
            results?: QueryResultSet;
            reason?: string;
          };

          if (ev.type === 'user_transcript') {
            setLiveTranscript(ev.text ?? '');
            setVadSpeakingDetected(!ev.isFinal);
          } else if (ev.type === 'agent_state') {
            if (ev.state === 'speaking') setOrbState('speaking');
            else if (ev.state === 'processing') {
              setOrbState('processing');
              if (ev.phase) setProcessingPhase(ev.phase);
            } else {
              setOrbState('listening');
              setAiCaption('');
            }
          } else if (ev.type === 'sql_generated' && ev.sql) {
            pendingLivekitSqlRef.current = ev.sql;
          } else if (ev.type === 'query_results' && ev.results) {
            pendingLivekitResultsRef.current = ev.results;
            if (ev.sql) pendingLivekitSqlRef.current = ev.sql;
          } else if (ev.type === 'mutation_blocked') {
            pushToast({
              title: 'Blocked by safety guardrail',
              description: ev.reason,
              variant: 'warning',
            });
          } else if (ev.type === 'conversation_message' && ev.text && ev.role) {
            const msg: AssistantMessage = {
              id: createId(ev.role === 'user' ? 'usr' : 'msg'),
              role: ev.role,
              content: ev.text,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              inputMode: 'voice',
              ...(ev.role === 'assistant'
                ? {
                    sql: pendingLivekitSqlRef.current ?? undefined,
                    results: pendingLivekitResultsRef.current ?? undefined,
                    sqlStatus: pendingLivekitSqlRef.current ? 'executed' : 'none',
                  }
                : {}),
            };
            if (ev.role === 'assistant') {
              setAiCaption(ev.text);
              pendingLivekitSqlRef.current = null;
              pendingLivekitResultsRef.current = null;
            } else {
              setLiveTranscript('');
            }
            appendMessageToActiveConv(msg);
          }
        } catch {
          // Ignore non-JSON packets
        }
      });

      room.on(RoomEvent.Disconnected, () => {
        if (sessionActiveRef.current) {
          stopLiveSession();
        }
      });

      await room.connect(data.url, data.token);
      await room.localParticipant.setMicrophoneEnabled(true);

      setLivekitConnected(true);
      setOrbState('listening');
      pushToast({
        title: 'Connected to LiveKit Voice Agent',
        description: 'Deepgram + Cartesia + gpt-4o-mini active.',
        variant: 'success',
      });
      return true;
    } catch {
      if (livekitRoomRef.current) {
        livekitRoomRef.current.disconnect().catch(() => {});
        livekitRoomRef.current = null;
      }
      return false;
    }
  }, [
    activeDatabase.connectionUrl,
    activeDatabase.readOnly,
    appendMessageToActiveConv,
    audioOutputEnabled,
    pushToast,
    securitySettings.readOnlyMode,
    stopLiveSession,
    voiceSettings.mockMode,
  ]);

  const startLiveSession = useCallback(async () => {
    if (sessionActiveRef.current) return;
    sessionActiveRef.current = true;
    setSessionActive(true);
    setDurationSec(0);
    setOrbState('processing');
    setProcessingPhase('Connecting voice...');

    sessionTimerRef.current = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);

    const connectedToLiveKit = await tryConnectLiveKit();
    if (!sessionActiveRef.current) return;

    if (!connectedToLiveKit) {
      if (!voiceSettings.mockMode) {
        pushToast({
          title: 'Using Browser VAD Mode',
          description: 'Start livekit-server --dev & Python agent for LiveKit WebRTC.',
          variant: 'info',
        });
      }
      await startBrowserVadFallback();
    }
  }, [pushToast, startBrowserVadFallback, tryConnectLiveKit, voiceSettings.mockMode]);

  const toggleVoiceSession = useCallback(() => {
    if (sessionActiveRef.current) {
      stopLiveSession();
    } else {
      startLiveSession();
    }
  }, [startLiveSession, stopLiveSession]);

  const handleNewChat = () => {
    const session: ConversationSession = {
      id: createId('conv'),
      title: 'New chat',
      databaseId: activeDatabase.id,
      updatedAt: 'Just now',
      preview: 'New voice session',
      messages: [
        {
          id: createId('welcome'),
          role: 'assistant',
          content: `I'm ready to help with ${activeDatabase.name}. Tap the microphone once to start talking hands-free, or type below.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sqlStatus: 'none',
        },
      ],
    };
    setConversations((prev) => [session, ...prev]);
    setActiveConvId(session.id);
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutationMsg?.sql) return;
    const res = await executeDatabaseSql({
      sql: pendingMutationMsg.sql,
      database: activeDatabase,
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
      {/* LEFT PANEL: Fixed Hands-Free Voice AI Agent */}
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
            onClick={() => {
              const next = !audioOutputEnabled;
              setAudioOutputEnabled(next);
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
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

        {/* Fixed Real-Time VAD / LiveKit Voice Orb */}
        <VoiceOrb
          sessionActive={sessionActive}
          livekitConnected={livekitConnected}
          state={orbState}
          durationSec={durationSec}
          audioLevel={audioLevel}
          liveTranscript={liveTranscript}
          aiCaption={aiCaption}
          processingPhase={processingPhase}
          vadSpeakingDetected={vadSpeakingDetected}
          onToggleSession={toggleVoiceSession}
          onRetry={stopLiveSession}
        />

        {/* Quick Prompts */}
        <div className="space-y-2">
          <p className="text-[11px] text-[#6E788B]">Try asking</p>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleTurnSubmit(prompt, livekitRoomRef.current ? 'text' : 'voice')}
                className="rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-2 text-left text-xs text-[#D1D7E2] hover:border-[#8B7CFF]/50 hover:text-[#F5F7FA] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Scrollable Visual Results + Pinned Bottom Composer */}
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
              handleTurnSubmit(textInput, 'text');
            }}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] p-1.5 focus-within:border-[#8B7CFF]/60"
          >
            <input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Ask in plain English, or click mic to talk hands-free..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#F5F7FA] placeholder-[#6E788B] focus:outline-none"
            />

            <button
              type="button"
              onClick={toggleVoiceSession}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                sessionActive
                  ? 'bg-[#F06B75] text-white hover:bg-[#e15560]'
                  : 'bg-[#171D29] text-[#8B7CFF] hover:bg-[#8B7CFF]/20'
              )}
              aria-label={sessionActive ? 'Stop voice conversation' : 'Start voice conversation'}
              title={sessionActive ? 'Click to stop voice session' : 'Click to start voice session'}
            >
              {sessionActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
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
