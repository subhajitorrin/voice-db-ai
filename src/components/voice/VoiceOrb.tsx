'use client';

import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import type { VoiceOrbState } from '@/types';
import type { FiveBands } from '@/context/voice-context';
import { cn, formatTimerSeconds } from '@/lib/utils';
import { FiveDotsVisualizer } from '@/components/voice/FiveDotsVisualizer';

export function VoiceOrb({
  sessionActive,
  state,
  durationSec,
  agentBands,
  onToggleSession,
  className,
}: {
  sessionActive: boolean;
  state: VoiceOrbState;
  durationSec: number;
  agentBands: FiveBands;
  onToggleSession: () => void;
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
      <div className="flex h-24 w-full items-center justify-center rounded-2xl border border-[#262626] bg-[#111111] px-6">
        <FiveDotsVisualizer
          bands={agentBands}
          active={sessionActive}
          speaking={isSpeaking}
          size="md"
        />
      </div>

      {/* Simple On / Off Toggle Button */}
      <button
        type="button"
        onClick={onToggleSession}
        aria-label={sessionActive ? 'Turn voice off' : 'Turn voice on'}
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer',
          sessionActive
            ? 'border-[#D03839]/40 bg-[#D03839]/15 text-[#FFFFFF] hover:bg-[#D03839]/25'
            : 'border-[#262626] bg-[#171717] text-[#FFFFFF] hover:bg-[#262626]'
        )}
      >
        {sessionActive ? (
          <>
            <MicOff className="h-4 w-4 text-[#D03839]" />
            <span>Turn Off</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4 text-[#FFFFFF]" />
            <span>Turn On</span>
          </>
        )}
      </button>
    </div>
  );
}
