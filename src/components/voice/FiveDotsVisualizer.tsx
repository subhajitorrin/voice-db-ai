'use client';

import React from 'react';
import type { FiveBands } from '@/context/voice-context';
import { cn } from '@/lib/utils';

export function FiveDotsVisualizer({
  bands,
  active,
  speaking,
  initializing = false,
  dotCount = 5,
  size = 'md',
  className,
}: {
  bands: FiveBands;
  active: boolean;
  speaking: boolean;
  initializing?: boolean;
  dotCount?: 5 | 7;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const baseSize = size === 'sm' ? 6 : 10;
  const maxExtra = size === 'sm' ? 16 : 32;
  const gap = size === 'sm' ? 'gap-1.5' : 'gap-2.5';
  const containerH = size === 'sm' ? 'h-8' : 'h-16';

  const displayBands =
    dotCount === 7
      ? [
          bands[0],
          (bands[0] + bands[1]) / 2,
          bands[1],
          bands[2],
          bands[3],
          (bands[3] + bands[4]) / 2,
          bands[4],
        ]
      : bands;

  return (
    <div
      className={cn('flex items-center justify-center', gap, containerH, className)}
      aria-label="AI voice visualizer"
    >
      {displayBands.map((amp, idx) => {
        const clamped = Math.max(0, Math.min(1, amp));
        const activeHeight = initializing
          ? baseSize
          : speaking || clamped > 0.04
          ? baseSize + clamped * maxExtra
          : active
          ? baseSize + 2
          : baseSize;

        return (
          <span
            key={idx}
            className={cn(
              'rounded-full will-change-[height,transform] transition-[height,opacity,background-color] duration-[45ms] ease-out',
              size === 'sm' ? 'w-1.5' : 'w-2.5',
              initializing
                ? 'bg-[#A1A1AA] animate-[voice-dot-wave_1.2s_cubic-bezier(0.45,0.05,0.55,0.95)_infinite]'
                : speaking || clamped > 0.06
                ? 'bg-[#FFFFFF]'
                : active
                ? 'bg-[#A1A1AA]'
                : 'bg-[#52525B]'
            )}
            style={{
              height: `${activeHeight.toFixed(1)}px`,
              opacity: initializing
                ? 0.85
                : speaking || clamped > 0.06
                ? 0.85 + clamped * 0.15
                : active
                ? 0.75
                : 0.45,
              animationDelay: initializing ? `${idx * 90}ms` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
