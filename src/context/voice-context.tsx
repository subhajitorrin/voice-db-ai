// ---------------------------------------------------------------------------
// Voice Context (Browser LiveKit WebRTC + Data Channel Hub)
// Manages microphone audio, LiveKit room connection, live UI activity state,
// typed text queries, and human-in-the-loop delete approvals.
// ---------------------------------------------------------------------------
'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { useApp } from '@/context/app-context';
import { generateAssistantReply, logClientEvent } from '@/services/ai-service';
import { executeDatabaseSql } from '@/services/database-service';
import type {
  AssistantMessage,
  LiveWorkspaceActivity,
  QueryResultSet,
  VoiceOrbState,
} from '@/types';
import { parseSqlForLiveView } from '@/lib/sql-preview-parser';
import { createId } from '@/lib/utils';

export type FiveBands = [number, number, number, number, number];
const ZERO_BANDS: FiveBands = [0, 0, 0, 0, 0];

export interface PendingApprovalState {
  source: 'livekit' | 'http';
  approvalId?: string;
  messageId?: string;
  sql: string;
  previewResults?: QueryResultSet | null;
}

export interface BackgroundJob {
  id: number;
  table: string;
  status: 'running' | 'completed' | 'failed';
  done: number;
  total: number;
  pct: number;
  error?: string;
}

interface VoiceContextValue {
  sessionActive: boolean;
  livekitConnected: boolean;
  orbState: VoiceOrbState;
  durationSec: number;
  responseLatencyMs: number | null;
  agentBands: FiveBands;
  audioOutputEnabled: boolean;
  setAudioOutputEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  micMuted: boolean;
  toggleMicMute: () => Promise<void>;
  pendingApproval: PendingApprovalState | null;
  setPendingApproval: React.Dispatch<React.SetStateAction<PendingApprovalState | null>>;
  liveActivity: LiveWorkspaceActivity | null;
  setLiveActivity: React.Dispatch<React.SetStateAction<LiveWorkspaceActivity | null>>;
  backgroundJobs: BackgroundJob[];
  audioInputs: MediaDeviceInfo[];
  selectedMicId: string;
  selectMic: (deviceId: string) => Promise<void>;
  activeConvId: string;
  setActiveConvId: React.Dispatch<React.SetStateAction<string>>;
  toggleVoiceSession: () => void;
  stopLiveSession: () => void;
  handleTurnSubmit: (rawPrompt: string, mode: 'voice' | 'text') => Promise<void>;
  handleToggleReadOnly: () => Promise<void>;
  handleApproveDelete: () => Promise<void>;
  handleCancelDelete: () => Promise<void>;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export function VoiceProvider({ children }: { children: React.ReactNode }) {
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
  const [sessionActive, setSessionActive] = useState(false);
  const [livekitConnected, setLivekitConnected] = useState(false);
  const [backgroundJobs, setBackgroundJobs] = useState<BackgroundJob[]>([]);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const dismissedJobIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    const loadDevices = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const mics = devices.filter((d) => d.kind === 'audioinput');
        setAudioInputs(mics);
        if (mics.length > 0 && !selectedMicId) {
          setSelectedMicId(mics[0].deviceId);
        }
      } catch {
        // ignore permission/device errors
      }
    };
    loadDevices();
    navigator.mediaDevices.addEventListener('devicechange', loadDevices);
    return () => navigator.mediaDevices.removeEventListener('devicechange', loadDevices);
  }, [selectedMicId]);

  const selectMic = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    if (livekitRoomRef.current) {
      await livekitRoomRef.current.switchActiveDevice('audioinput', deviceId).catch(() => {});
    }
  };
  const [orbState, setOrbState] = useState<VoiceOrbState>('idle');
  const [durationSec, setDurationSec] = useState(0);
  const [responseLatencyMs, setResponseLatencyMs] = useState<number | null>(null);
  const latencySamplesRef = useRef<number[]>([]);
  const [agentBands, setAgentBands] = useState<FiveBands>(ZERO_BANDS);
  const thinkingStartRef = useRef<number | null>(null);
  const [audioOutputEnabled, setAudioOutputEnabled] = useState(true);
  const [pendingApproval, setPendingApproval] = useState<PendingApprovalState | null>(null);
  const [liveActivity, setLiveActivity] = useState<LiveWorkspaceActivity | null>(null);

  const sessionActiveRef = useRef(false);
  const orbStateRef = useRef<VoiceOrbState>('idle');
  const transcriptRef = useRef('');
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const agentAudioCtxRef = useRef<AudioContext | null>(null);
  const agentAnalyserRef = useRef<AnalyserNode | null>(null);
  const bandsRafRef = useRef<number | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechEnvelopeRef = useRef(0);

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

  useEffect(() => {
    activeConvIdRef.current = activeConversation?.id ?? '';
  }, [activeConversation?.id]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    remoteAudioElsRef.current.forEach((el) => {
      el.muted = !audioOutputEnabled;
    });
  }, [audioOutputEnabled]);

  // 60fps audio-reactive 5-band sampler for the AI agent's voice
  useEffect(() => {
    if (!sessionActive) return;

    let cancelled = false;
    const freqData = new Uint8Array(64);
    const smoothed: FiveBands = [0, 0, 0, 0, 0];
    const bandRanges: [number, number][] = [
      [2, 5],
      [5, 10],
      [10, 17],
      [17, 28],
      [28, 48],
    ];

    const tick = (now: number) => {
      if (cancelled) return;
      const analyser = agentAnalyserRef.current;

      if (analyser) {
        analyser.getByteFrequencyData(freqData);
        const next = bandRanges.map(([start, end], idx) => {
          let sum = 0;
          for (let i = start; i < end; i += 1) {
            sum += freqData[i] ?? 0;
          }
          const avg = sum / Math.max(1, end - start) / 255;
          const gated = avg < 0.03 ? 0 : (avg - 0.03) / 0.97;
          const target = Math.min(1, Math.pow(gated * 2.4, 0.75));
          const factor = target > smoothed[idx] ? 0.9 : 0.72;
          smoothed[idx] = smoothed[idx] + (target - smoothed[idx]) * factor;
          return smoothed[idx];
        }) as FiveBands;
        setAgentBands(next);
      } else if (orbStateRef.current === 'speaking') {
        // Expressive syllabic envelope for browser SpeechSynthesis fallback
        speechEnvelopeRef.current = Math.max(0.25, speechEnvelopeRef.current * 0.92);
        const base = speechEnvelopeRef.current;
        const t = now * 0.024;
        const next: FiveBands = [
          Math.min(1, base * (0.65 + 0.35 * Math.abs(Math.sin(t * 1.1)))),
          Math.min(1, base * (0.75 + 0.3 * Math.abs(Math.sin(t * 1.6 + 0.8)))),
          Math.min(1, base * (0.85 + 0.25 * Math.abs(Math.sin(t * 2.1 + 1.6)))),
          Math.min(1, base * (0.7 + 0.32 * Math.abs(Math.sin(t * 1.5 + 2.4)))),
          Math.min(1, base * (0.6 + 0.35 * Math.abs(Math.sin(t * 1.2 + 3.1)))),
        ];
        setAgentBands(next);
      } else {
        setAgentBands(ZERO_BANDS);
      }

      bandsRafRef.current = requestAnimationFrame(tick);
    };

    bandsRafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (bandsRafRef.current) {
        cancelAnimationFrame(bandsRafRef.current);
        bandsRafRef.current = null;
      }
    };
  }, [sessionActive]);

  const clearTurnTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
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
    if (micAudioCtxRef.current) {
      micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    if (agentAudioCtxRef.current) {
      agentAudioCtxRef.current.close().catch(() => {});
      agentAudioCtxRef.current = null;
    }
    agentAnalyserRef.current = null;
    if (livekitRoomRef.current) {
      livekitRoomRef.current.removeAllListeners();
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
    setAgentBands(ZERO_BANDS);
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
      speechEnvelopeRef.current = 0.85;
      logClientEvent('BROWSER_AI_SPEAK_START', { text });

      const finishSpeaking = () => {
        speechEnvelopeRef.current = 0;
        if (!sessionActiveRef.current) {
          setOrbState('idle');
          return;
        }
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
        utterance.onboundary = () => {
          speechEnvelopeRef.current = 0.72 + Math.random() * 0.28;
        };
        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;
        window.speechSynthesis.speak(utterance);
      } else {
        const estimatedMs = Math.max(2000, text.split(' ').length * 160);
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

      transcriptRef.current = '';
      setOrbState('processing');
      setLiveActivity({
        id: createId('live'),
        phase: 'thinking',
        action: 'OTHER',
        message: 'Analyzing your request...',
        updatedAt: Date.now(),
      });

      const reply = await generateAssistantReply(cleaned, mode, {
        database: activeDatabase,
        schemaTables: activeSchemaTables,
        readOnly: effectiveReadOnly,
      });

      if (reply.sql || reply.results || reply.errorMessage) {
        const parsed = parseSqlForLiveView(reply.sql);
        setLiveActivity({
          id: createId('live'),
          phase: reply.errorMessage ? 'error' : 'completed',
          action: parsed.action,
          tableName: parsed.tableName,
          sql: reply.sql,
          results: reply.results ?? null,
          message: reply.errorMessage
            ? reply.errorMessage
            : parsed.tableName
              ? `Updated live view for ${parsed.tableName}`
              : 'Task completed',
          updatedAt: Date.now(),
        });
      }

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
    transcriptRef.current = '';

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
      micAudioCtxRef.current = ctx;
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

        if (avg > 0.14 && orbStateRef.current === 'speaking') {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          beginListeningTurnRef.current();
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

  const attachRemoteAgentAnalyser = useCallback((track: RemoteTrack) => {
    if (!track.mediaStreamTrack) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const stream = new MediaStream([track.mediaStreamTrack]);
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.5;
      src.connect(analyser);
      agentAudioCtxRef.current = ctx;
      agentAnalyserRef.current = analyser;
    } catch {
      // ignore WebAudio attachment errors
    }
  }, []);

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
        missingKeys?: string[];
        message?: string;
        url?: string;
        token?: string;
      };

      if (data.missingKeys && data.missingKeys.length > 0) {
        pushToast({
          title: 'Missing keys in root .env file',
          description: `Please add ${data.missingKeys.join(', ')} to your root .env file and restart.`,
          variant: 'error',
        });
      }

      if (!res.ok || !data.configured || !data.url || !data.token) {
        return false;
      }

      if (livekitRoomRef.current) {
        livekitRoomRef.current.removeAllListeners();
        await livekitRoomRef.current.disconnect().catch(() => {});
        livekitRoomRef.current = null;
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
          attachRemoteAgentAnalyser(track);
        }
      });

      room.on(RoomEvent.DataReceived, (payload: Uint8Array, _p, _kind, topic?: string) => {
        if (topic && topic !== 'voicedb.events') return;
        try {
          const ev = JSON.parse(new TextDecoder().decode(payload)) as {
            type: string;
            text?: string;
            state?: string;
            role?: 'user' | 'assistant';
            sql?: string;
            results?: QueryResultSet;
            previewResults?: QueryResultSet | null;
            approvalId?: string;
            reason?: string;
          };

          if (ev.type === 'export_csv') {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('voicedb:export-csv', {
                  detail: { filename: (ev as { filename?: string }).filename },
                })
              );
            }
          } else if (ev.type === 'refresh_schema') {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('voicedb:refresh-schema'));
            }
          } else if (ev.type === 'background_jobs') {
            const jobs = (ev as unknown as { jobs?: BackgroundJob[] }).jobs;
            if (Array.isArray(jobs)) {
              const visibleJobs = jobs.filter((j) => !dismissedJobIdsRef.current.has(j.id));
              setBackgroundJobs(visibleJobs);
              for (const job of visibleJobs) {
                if (job.status === 'completed' || job.status === 'failed') {
                  const delay = job.status === 'completed' ? 3000 : 5000;
                  dismissedJobIdsRef.current.add(job.id);
                  setTimeout(() => {
                    setBackgroundJobs((prev) => prev.filter((p) => p.id !== job.id));
                  }, delay);
                }
              }
            }
          } else if (ev.type === 'agent_state') {
            if (ev.state === 'speaking') {
              if (thinkingStartRef.current !== null) {
                const sample = Math.round(performance.now() - thinkingStartRef.current);
                latencySamplesRef.current.push(sample);
                const avg = Math.round(
                  latencySamplesRef.current.reduce((a, b) => a + b, 0) /
                    latencySamplesRef.current.length
                );
                setResponseLatencyMs(avg);
                thinkingStartRef.current = null;
              }
              setOrbState('speaking');
            } else if (ev.state === 'processing') {
              if (thinkingStartRef.current === null) {
                thinkingStartRef.current = performance.now();
              }
              setOrbState('processing');
              setLiveActivity({
                id: createId('live'),
                phase: 'thinking',
                action: 'OTHER',
                tableName: undefined,
                sql: undefined,
                results: null,
                message: 'Opening database & checking tables...',
                updatedAt: Date.now(),
              });
            } else {
              setOrbState('listening');
              setLiveActivity((prev) =>
                prev && (prev.phase === 'thinking' || prev.phase === 'completed')
                  ? null
                  : prev
              );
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
            const parsed = parseSqlForLiveView(ev.sql);
            setLiveActivity({
              id: createId('live'),
              phase: parsed.action === 'CREATE' ? 'building' : 'executing',
              action: parsed.action,
              tableName: parsed.tableName,
              sql: ev.sql,
              results: null,
              message: parsed.tableName
                ? `${parsed.action === 'CREATE' ? 'Building' : 'Working on'} ${parsed.tableName}...`
                : 'Executing SQL statement...',
              updatedAt: Date.now(),
            });
            if (/\b(CREATE|ALTER|DROP)\b/i.test(ev.sql)) {
              refreshActiveSchema();
            }
          } else if (ev.type === 'query_results' && ev.results) {
            const sqlStr = ev.sql ?? pendingLivekitSqlRef.current ?? undefined;
            const parsed = parseSqlForLiveView(sqlStr);
            setLiveActivity({
              id: createId('live'),
              phase: 'completed',
              action: parsed.action,
              tableName: parsed.tableName,
              sql: sqlStr,
              results: ev.results,
              message: parsed.tableName
                ? `Completed ${parsed.action} on ${parsed.tableName}`
                : `Completed (${ev.results.rowCount} rows)`,
              updatedAt: Date.now(),
            });
            appendVisibleItem({
              id: createId('msg'),
              role: 'assistant',
              content: parsed.tableName
                ? `Completed ${parsed.action} on ${parsed.tableName}`
                : `Query returned ${ev.results.rowCount} rows.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              inputMode: 'voice',
              sql: sqlStr,
              results: ev.results,
              sqlStatus: 'executed',
            });
            pendingLivekitSqlRef.current = null;
            pendingLivekitResultsRef.current = null;
            if (sqlStr && /\b(CREATE|ALTER|DROP)\b/i.test(sqlStr)) {
              refreshActiveSchema();
            }
          } else if (ev.type === 'sql_error' || ev.type === 'mutation_blocked') {
            setLiveActivity({
              id: createId('live'),
              phase: 'error',
              action: parseSqlForLiveView(ev.sql).action,
              tableName: parseSqlForLiveView(ev.sql).tableName,
              sql: ev.sql,
              results: null,
              message: ev.reason ?? 'Could not execute that request.',
              updatedAt: Date.now(),
            });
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
            if (ev.role === 'user') return;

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
        if (livekitRoomRef.current === room && sessionActiveRef.current) {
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
    attachRemoteAgentAnalyser,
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

  const [micMuted, setMicMuted] = useState(false);

  const toggleMicMute = async () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (livekitRoomRef.current) {
      try {
        await livekitRoomRef.current.localParticipant.setMicrophoneEnabled(!nextMuted);
      } catch {
        // ignore transient mic toggle errors
      }
    }
  };

  const value: VoiceContextValue = {
    sessionActive,
    livekitConnected,
    orbState,
    durationSec,
    responseLatencyMs,
    agentBands: sessionActive ? agentBands : ZERO_BANDS,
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
    stopLiveSession,
    handleTurnSubmit,
    handleToggleReadOnly,
    handleApproveDelete,
    handleCancelDelete,
  };

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used inside VoiceProvider');
  return ctx;
}
