'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { useApp } from '@/context/app-context';
import { generateAssistantReply, logClientEvent } from '@/services/ai-service';
import { executeDatabaseSql } from '@/services/database-service';
import type { AssistantMessage, ConversationSession, QueryResultSet, VoiceOrbState } from '@/types';
import { cn, createId, downloadBlob, rowsToCSV } from '@/lib/utils';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { VoiceOrb } from '@/components/voice/VoiceOrb';
import { ChatMessage } from '@/components/voice/ChatMessage';

const SUGGESTED_PROMPTS = [
  'What tables are in my database?',
  'Show me the top 10 records by value',
  'Summarize recent activity',
];

const PROCESSING_STEPS = ['Listening...', 'Querying database...', 'Preparing visual results...'];

interface PendingApprovalState {
  source: 'livekit' | 'http';
  approvalId?: string;
  messageId?: string;
  sql: string;
  previewResults?: QueryResultSet | null;
}

export default function VoiceAssistantPage() {
  const {
    activeDatabase,
    activeSchemaTables,
    refreshActiveSchema,
    conversations,
    setConversations,
    voiceSettings,
    securitySettings,
    updateSecuritySettings,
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
  const [pendingApproval, setPendingApproval] = useState<PendingApprovalState | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Lifecycle refs
  const sessionActiveRef = useRef(false);
  const orbStateRef = useRef<VoiceOrbState>('idle');
  const transcriptRef = useRef('');
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // LiveKit Room & pending data refs
  const livekitRoomRef = useRef<Room | null>(null);
  const remoteAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const pendingLivekitSqlRef = useRef<string | null>(null);
  const pendingLivekitResultsRef = useRef<QueryResultSet | null>(null);
  const activeConvIdRef = useRef(activeConvId);

  const effectiveReadOnly = securitySettings.readOnlyMode || Boolean(activeDatabase?.readOnly);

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
    activeConvIdRef.current = activeConversation?.id ?? '';
  }, [activeConversation?.id]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleItems.length]);

  useEffect(() => {
    remoteAudioElsRef.current.forEach((el) => {
      el.muted = !audioOutputEnabled;
    });
  }, [audioOutputEnabled]);

  const handleToggleReadOnly = async () => {
    const nextReadOnly = !securitySettings.readOnlyMode;
    updateSecuritySettings({ readOnlyMode: nextReadOnly });
    logClientEvent('READ_ONLY_TOGGLED', { readOnly: nextReadOnly });

    if (livekitRoomRef.current) {
      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({
            type: 'set_config',
            readOnly: nextReadOnly || Boolean(activeDatabase?.readOnly),
            connectionUrl: activeDatabase?.connectionUrl ?? '',
          })
        );
        await livekitRoomRef.current.localParticipant.publishData(payload, {
          reliable: true,
          topic: 'voicedb.commands',
        });
      } catch {
        // ignore transient data channel publish errors
      }
    }

    pushToast({
      title: nextReadOnly ? 'Read-Only Mode Enabled' : 'Read + Write Enabled',
      description: nextReadOnly
        ? 'Only SELECT queries are permitted.'
        : 'AI can create & update tables. Deletions require your approval.',
      variant: nextReadOnly ? 'info' : 'warning',
    });
  };

  const clearTurnTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    intervalsRef.current.forEach(clearInterval);
    intervalsRef.current = [];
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
    if (sessionActiveRef.current) {
      logClientEvent('VOICE_SESSION_ENDED', { mode: livekitRoomRef.current ? 'livekit' : 'browser' });
    }
    sessionActiveRef.current = false;
    setSessionActive(false);
    setLivekitConnected(false);
    setOrbState('idle');
    setVadSpeakingDetected(false);
    setAudioLevel(0.2);
    setLiveTranscript('');
    setAiCaption('');
    transcriptRef.current = '';
    pendingLivekitSqlRef.current = null;
    pendingLivekitResultsRef.current = null;
    stopVoiceHardware();
  }, [stopVoiceHardware]);

  const appendVisibleItem = useCallback(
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
      logClientEvent('BROWSER_AI_SPEAK_START', { text });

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
      intervalsRef.current.push(captionTimer);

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
        timersRef.current.push(nextTurnTimer);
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
        const estimatedMs = Math.max(2200, words.length * 160);
        const doneTimer = setTimeout(finishSpeaking, estimatedMs);
        timersRef.current.push(doneTimer);
      }
    },
    [audioOutputEnabled, voiceSettings.language, voiceSettings.speed]
  );

  const handleTurnSubmit = useCallback(
    async (rawPrompt: string, mode: 'voice' | 'text') => {
      const cleaned = rawPrompt.trim();
      if (!cleaned) return;

      if (mode === 'text') {
        appendVisibleItem({
          id: createId('usr'),
          role: 'user',
          content: cleaned,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          inputMode: 'text',
        });
      }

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
          // Fall through to HTTP /api/ai/ask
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

      setTextInput('');
      setLiveTranscript('');
      transcriptRef.current = '';
      setVadSpeakingDetected(false);

      setOrbState('processing');
      setProcessingPhase(PROCESSING_STEPS[1]);
      const pTimer = setTimeout(() => setProcessingPhase(PROCESSING_STEPS[2]), 350);
      timersRef.current.push(pTimer);

      const reply = await generateAssistantReply(cleaned, mode, {
        database: activeDatabase,
        schemaTables: activeSchemaTables,
        readOnly: effectiveReadOnly,
      });
      clearTimeout(pTimer);

      // If AI prepared a destructive delete/drop, open the Delete Approval dialog with preview!
      if (reply.sqlStatus === 'pending_confirmation' && reply.sql) {
        appendVisibleItem(reply);
        setPendingApproval({
          source: 'http',
          messageId: reply.id,
          sql: reply.sql,
          previewResults: reply.previewResults ?? null,
        });
      } else {
        const shouldDisplayCard =
          mode === 'text' ||
          Boolean(reply.hasVisualData || reply.results || reply.sql || reply.errorMessage);
        if (shouldDisplayCard) {
          appendVisibleItem(reply);
        }
        if (reply.sql && /\b(CREATE|ALTER|DROP)\b/i.test(reply.sql)) {
          refreshActiveSchema();
        }
      }

      if (sessionActiveRef.current) {
        speakResponseInRealTime(reply.content);
      } else {
        setOrbState('idle');
      }
    },
    [
      activeDatabase,
      activeSchemaTables,
      appendVisibleItem,
      clearTurnTimers,
      effectiveReadOnly,
      refreshActiveSchema,
      speakResponseInRealTime,
    ]
  );

  const startLiveSpeechRecognition = useCallback(() => {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: (ev: { error?: string }) => void;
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
        setVadSpeakingDetected(true);

        if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
        silenceTimeoutRef.current = setTimeout(() => {
          if (sessionActiveRef.current && transcriptRef.current.trim()) {
            logClientEvent('BROWSER_USER_SPOKE', { text: transcriptRef.current });
            handleTurnSubmit(transcriptRef.current, 'voice');
          }
        }, 1100);
      };
      rec.onerror = (ev) => {
        logClientEvent('BROWSER_SPEECH_ERROR', { error: ev?.error ?? 'unknown' });
      };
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
    setVadSpeakingDetected(false);

    const startedRec = startLiveSpeechRecognition();
    if (!startedRec) {
      setOrbState('error');
      pushToast({
        title: 'Speech recognition unavailable',
        description: 'Run livekit-server --dev + Python agent or use Chrome/Edge.',
        variant: 'error',
      });
    }
  }, [clearTurnTimers, pushToast, startLiveSpeechRecognition]);

  useEffect(() => {
    beginListeningTurnRef.current = beginListeningTurn;
  }, [beginListeningTurn]);

  const startBrowserVadFallback = useCallback(async () => {
    setLivekitConnected(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setOrbState('error');
      return;
    }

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
      beginListeningTurn();
    } catch {
      logClientEvent('MICROPHONE_PERMISSION_DENIED');
      setOrbState('error');
      pushToast({
        title: 'Microphone access denied',
        description: 'Allow microphone permission in your browser to talk with the agent.',
        variant: 'error',
      });
    }
  }, [beginListeningTurn, pushToast]);

  const tryConnectLiveKit = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectionUrl: activeDatabase?.connectionUrl ?? '',
          readOnly: effectiveReadOnly,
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
            previewResults?: QueryResultSet | null;
            approvalId?: string;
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
          } else if (ev.type === 'delete_approval_required' && ev.approvalId && ev.sql) {
            setPendingApproval({
              source: 'livekit',
              approvalId: ev.approvalId,
              sql: ev.sql,
              previewResults: ev.previewResults ?? null,
            });
          } else if (ev.type === 'sql_generated' && ev.sql) {
            pendingLivekitSqlRef.current = ev.sql;
            if (/\b(CREATE|ALTER|DROP)\b/i.test(ev.sql)) {
              refreshActiveSchema();
            }
          } else if (ev.type === 'query_results' && ev.results) {
            pendingLivekitResultsRef.current = ev.results;
            if (ev.sql) pendingLivekitSqlRef.current = ev.sql;
          } else if (ev.type === 'sql_error' || ev.type === 'mutation_blocked') {
            appendVisibleItem({
              id: createId('err'),
              role: 'assistant',
              inputMode: 'voice',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              content: ev.reason ?? 'Could not execute that request.',
              sql: ev.sql,
              sqlStatus: 'error',
              errorMessage: ev.reason,
            });
          } else if (ev.type === 'conversation_message' && ev.text && ev.role) {
            if (ev.role === 'user') {
              setLiveTranscript('');
              return;
            }

            setAiCaption(ev.text);
            const hasVisualPayload = Boolean(
              pendingLivekitResultsRef.current || pendingLivekitSqlRef.current
            );

            if (hasVisualPayload) {
              appendVisibleItem({
                id: createId('msg'),
                role: 'assistant',
                content: ev.text,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                inputMode: 'voice',
                sql: pendingLivekitSqlRef.current ?? undefined,
                results: pendingLivekitResultsRef.current ?? undefined,
                sqlStatus: 'executed',
              });
              pendingLivekitSqlRef.current = null;
              pendingLivekitResultsRef.current = null;
            }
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
      logClientEvent('VOICE_SESSION_STARTED', { mode: 'livekit', room: room.name });
      pushToast({
        title: 'LiveKit Voice Connected',
        description: effectiveReadOnly ? 'Read-Only Mode active.' : 'Read + Write Mode active.',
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
    activeDatabase,
    appendVisibleItem,
    audioOutputEnabled,
    effectiveReadOnly,
    pushToast,
    refreshActiveSchema,
    stopLiveSession,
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
      logClientEvent('VOICE_SESSION_STARTED', { mode: 'browser-vad' });
      await startBrowserVadFallback();
    }
  }, [startBrowserVadFallback, tryConnectLiveKit]);

  const toggleVoiceSession = useCallback(() => {
    if (sessionActiveRef.current) {
      stopLiveSession();
    } else {
      startLiveSession();
    }
  }, [startLiveSession, stopLiveSession]);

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
  };

  const handleApproveDelete = async () => {
    if (!pendingApproval) return;
    const approval = pendingApproval;
    setPendingApproval(null);

    if (approval.source === 'livekit' && livekitRoomRef.current && approval.approvalId) {
      const payload = new TextEncoder().encode(
        JSON.stringify({
          type: 'delete_approval_response',
          approvalId: approval.approvalId,
          approved: true,
        })
      );
      await livekitRoomRef.current.localParticipant.publishData(payload, {
        reliable: true,
        topic: 'voicedb.commands',
      });
      pushToast({ title: 'Deletion approved', variant: 'info' });
      return;
    }

    const res = await executeDatabaseSql({
      sql: approval.sql,
      database: activeDatabase,
      readOnly: effectiveReadOnly,
    });

    if (res.error) {
      pushToast({ title: 'Deletion blocked', description: res.error, variant: 'error' });
      return;
    }

    if (approval.messageId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation?.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === approval.messageId
                    ? {
                        ...m,
                        content: 'Deletion confirmed and completed.',
                        sqlStatus: 'executed',
                        results: res.result,
                      }
                    : m
                ),
              }
            : c
        )
      );
    }
    if (/\bDROP\b/i.test(approval.sql)) {
      refreshActiveSchema();
    }
    pushToast({ title: 'Deleted successfully', variant: 'success' });
  };

  const handleCancelDelete = async () => {
    if (!pendingApproval) return;
    const approval = pendingApproval;
    setPendingApproval(null);

    if (approval.source === 'livekit' && livekitRoomRef.current && approval.approvalId) {
      const payload = new TextEncoder().encode(
        JSON.stringify({
          type: 'delete_approval_response',
          approvalId: approval.approvalId,
          approved: false,
        })
      );
      await livekitRoomRef.current.localParticipant.publishData(payload, {
        reliable: true,
        topic: 'voicedb.commands',
      });
    } else if (approval.messageId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation?.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === approval.messageId
                    ? { ...m, content: 'Deletion cancelled. No records were changed.', sqlStatus: 'none' }
                    : m
                ),
              }
            : c
        )
      );
    }

    pushToast({ title: 'Deletion cancelled', variant: 'info' });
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
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClearResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#8B7CFF]" />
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
                    ? 'border-[#32C48D]/40 bg-[#32C48D]/12 text-[#32C48D]'
                    : 'border-[#F5B84B]/40 bg-[#F5B84B]/12 text-[#F5B84B]'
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
                className="inline-flex items-center justify-center rounded-lg border border-[#242C3A] bg-[#121722] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
                title={audioOutputEnabled ? 'Sound On' : 'Muted'}
                aria-label="Toggle spoken audio"
              >
                {audioOutputEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#32C48D]" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Fixed Real-Time Voice Orb */}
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
          <p className="text-[11px] text-[#6E788B]">Quick questions</p>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleTurnSubmit(prompt, 'text')}
                className="rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-2 text-left text-xs text-[#D1D7E2] hover:border-[#8B7CFF]/50 hover:text-[#F5F7FA] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Scrollable Visual Data Results & Typed Text Only */}
      <section className="flex min-w-0 flex-1 flex-col bg-[#090B10] lg:overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-5">
            {visibleItems.length === 0 ? (
              <div className="flex min-h-[52vh] flex-col items-center justify-center rounded-2xl border border-dashed border-[#242C3A] bg-[#121722]/40 p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#242C3A] bg-[#171D29] text-[#8B7CFF]">
                  {activeDatabase ? <Table2 className="h-5 w-5" /> : <Database className="h-5 w-5" />}
                </div>
                <h2 className="mt-4 text-sm font-semibold text-[#F5F7FA]">
                  {activeDatabase
                    ? `Connected to ${activeDatabase.name}`
                    : 'Connect a PostgreSQL database'}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#929BAB]">
                  {activeDatabase
                    ? 'Speak naturally using the Voice Agent on the left, or type a question below. Your visual data tables and results will appear here.'
                    : 'Add your PostgreSQL connection link first so the AI can inspect your live tables and answer with real data.'}
                </p>
                {!activeDatabase && (
                  <Link
                    href="/app/connections"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5]"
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
              placeholder="Type a question to display here, or click mic to talk..."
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
