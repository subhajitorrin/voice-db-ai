'use client';

import React from 'react';
import type { FiveBands } from '@/context/voice-context';
import { cn } from '@/lib/utils';

export function FiveDotsVisualizer({
  bands,
  active,
  speaking,
  size = 'md',
  className,
}: {
  bands: FiveBands;
  active: boolean;
  speaking: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const baseSize = size === 'sm' ? 6 : 10;
  const maxExtra = size === 'sm' ? 22 : 46;
  const gap = size === 'sm' ? 'gap-1.5' : 'gap-2.5';
  const containerH = size === 'sm' ? 'h-8' : 'h-16';

  return (
    <div
      className={cn('flex items-center justify-center', gap, containerH, className)}
      aria-label="AI voice visualizer"
    >
      {bands.map((amp, idx) => {
        const clamped = Math.max(0, Math.min(1, amp));
        const activeHeight = speaking || clamped > 0.04
          ? baseSize + clamped * maxExtra
          : active
          ? baseSize + 2
          : baseSize;

        return (
          <span
            key={idx}
            className={cn(
              'rounded-full transition-[height,opacity,background-color] duration-75 ease-out',
              size === 'sm' ? 'w-1.5' : 'w-2.5',
              speaking || clamped > 0.06
                ? 'bg-[#FFFFFF]'
                : active
                ? 'bg-[#A1A1AA]'
                : 'bg-[#52525B]'
            )}
            style={{
              height: `${Math.round(activeHeight)}px`,
              opacity: speaking || clamped > 0.06 ? 0.85 + clamped * 0.15 : active ? 0.75 : 0.45,
            }}
          />
        );
      })}
    </div>
  );
}
