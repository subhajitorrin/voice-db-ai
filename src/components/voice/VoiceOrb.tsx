'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import type { VoiceOrbState } from '@/types';
import type { FiveBands } from '@/context/voice-context';
import { cn, formatTimerSeconds } from '@/lib/utils';
import { FiveDotsVisualizer } from '@/components/voice/FiveDotsVisualizer';

export function VoiceOrb({
  sessionActive,
  state,
  durationSec,
  responseLatencyMs = null,
  agentBands,
  onToggleSession,
  muted = false,
  onToggleMute,
  micMuted = false,
  onToggleMicMute,
  className,
}: {
  sessionActive: boolean;
  state: VoiceOrbState;
  durationSec: number;
  responseLatencyMs?: number | null;
  agentBands: FiveBands;
  onToggleSession: () => void;
  muted?: boolean;
  onToggleMute?: () => void;
  micMuted?: boolean;
  onToggleMicMute?: () => void;
  className?: string;
}) {
  const isSpeaking = state === 'speaking';
  const [hasGreeted, setHasGreeted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!sessionActive) {
        setHasGreeted(false);
      } else if (state === 'speaking' || state === 'listening') {
        setHasGreeted(true);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [sessionActive, state]);

  const isInitializing = sessionActive && !hasGreeted && state === 'processing';

  return (
    <div className={cn('flex flex-col items-center justify-center py-6 text-center space-y-6', className)}>
      {/* Minimal Status Pill */}
      <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#111111] px-3 py-1 text-[11px] font-medium text-[#A1A1AA]">
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            !sessionActive
              ? 'bg-[#52525B]'
              : isInitializing
              ? 'bg-[#F4AE29] animate-pulse'
              : isSpeaking
              ? 'bg-[#FFFFFF] animate-pulse'
              : 'bg-[#23784F] animate-pulse'
          )}
        />
        <span>
          {!sessionActive
            ? 'Julia · Off'
            : isInitializing
            ? 'Julia · Initializing...'
            : `Julia · ${formatTimerSeconds(durationSec)}`}
        </span>
        {sessionActive && responseLatencyMs !== null && (
          <span className="ml-1 rounded-full bg-[#23784F]/20 px-2 py-0.5 text-[10px] font-medium text-[#4ADE80]">
            Latency {(responseLatencyMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>

      {/* 7-Dots Audio-Reactive Visualizer */}
      <div className="flex h-24 w-full items-center justify-center rounded-2xl border border-[#262626] bg-[#111111] px-6">
        <FiveDotsVisualizer
          bands={agentBands}
          active={sessionActive}
          speaking={isSpeaking}
          initializing={isInitializing}
          dotCount={7}
          size="md"
        />
      </div>

      {/* Simple On / Off Toggle Button + Mute Button */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={onToggleSession}
          aria-label={
            isInitializing
              ? 'Initializing voice session'
              : sessionActive
              ? 'End voice session'
              : 'Start voice session'
          }
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer',
            isInitializing
              ? 'border-[#262626] bg-[#171717] text-[#A1A1AA] hover:bg-[#262626]'
              : sessionActive
              ? 'border-[#D03839]/50 bg-[#D03839]/20 text-[#FFFFFF] hover:bg-[#D03839]/30'
              : 'border-[#262626] bg-[#171717] text-[#FFFFFF] hover:bg-[#262626]'
          )}
        >
          {isInitializing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#A1A1AA]" />
              <span>Initializing...</span>
            </>
          ) : sessionActive ? (
            <>
              <MicOff className="h-4 w-4 text-[#D03839]" />
              <span>End</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4 text-[#FFFFFF]" />
              <span>Start</span>
            </>
          )}
        </button>

        {onToggleMicMute && (
          <button
            type="button"
            onClick={onToggleMicMute}
            disabled={!sessionActive}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
            className={cn(
              'inline-flex items-center justify-center rounded-full border p-2.5 text-xs font-medium transition-colors',
              !sessionActive
                ? 'border-[#262626] bg-[#171717] text-[#52525B] opacity-50 cursor-not-allowed'
                : micMuted
                ? 'border-[#D03839]/40 bg-[#D03839]/15 text-[#D03839] hover:bg-[#D03839]/25 cursor-pointer'
                : 'border-[#262626] bg-[#171717] text-[#A1A1AA] hover:bg-[#262626] hover:text-[#FFFFFF] cursor-pointer'
            )}
          >
            {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}

        {onToggleMute && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute' : 'Mute'}
            className={cn(
              'inline-flex items-center justify-center rounded-full border p-2.5 text-xs font-medium transition-colors cursor-pointer',
              muted
                ? 'border-[#D03839]/40 bg-[#D03839]/15 text-[#D03839] hover:bg-[#D03839]/25'
                : 'border-[#262626] bg-[#171717] text-[#A1A1AA] hover:bg-[#262626] hover:text-[#FFFFFF]'
            )}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
