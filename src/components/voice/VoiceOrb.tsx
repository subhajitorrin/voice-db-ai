'use client';

import React from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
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

  return (
    <div className={cn('flex flex-col items-center justify-center py-6 text-center space-y-6', className)}>
      {/* Minimal Status Pill */}
      <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#111111] px-3 py-1 text-[11px] font-medium text-[#A1A1AA]">
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            !sessionActive
              ? 'bg-[#52525B]'
              : isSpeaking
              ? 'bg-[#FFFFFF] animate-pulse'
              : 'bg-[#23784F] animate-pulse'
          )}
        />
        <span>{sessionActive ? `Julia · ${formatTimerSeconds(durationSec)}` : 'Julia · Off'}</span>
      </div>

      {/* 5-Dots Audio-Reactive Visualizer */}
      <div className="relative flex h-24 w-full items-center justify-center rounded-2xl border border-[#262626] bg-[#111111] px-6">
        {sessionActive && responseLatencyMs !== null && (
          <span
            title="Last response latency"
            className="absolute right-2.5 top-2 rounded-full border border-[#262626] bg-[#171717] px-2 py-0.5 text-[10px] font-mono text-[#A1A1AA]"
          >
            {responseLatencyMs >= 1000
              ? `${(responseLatencyMs / 1000).toFixed(1)}s`
              : `${responseLatencyMs}ms`}
          </span>
        )}
        <FiveDotsVisualizer
          bands={agentBands}
          active={sessionActive}
          speaking={isSpeaking}
          size="md"
        />
      </div>

      {/* Simple On / Off Toggle Button + Mute Button */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={onToggleSession}
          aria-label={sessionActive ? 'End voice session' : 'Start voice session'}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer',
            sessionActive
              ? 'border-[#D03839]/50 bg-[#D03839]/20 text-[#FFFFFF] hover:bg-[#D03839]/30'
              : 'border-[#262626] bg-[#171717] text-[#FFFFFF] hover:bg-[#262626]'
          )}
        >
          {sessionActive ? (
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
