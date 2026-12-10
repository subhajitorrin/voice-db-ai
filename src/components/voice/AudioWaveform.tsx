'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const BAR_HEIGHTS = [14, 24, 34, 20, 42, 28, 46, 32, 38, 22, 40, 26, 36, 18, 30, 16];

export function AudioWaveform({
  active = false,
  paused = false,
  color = '#8B7CFF',
  bars = 16,
  className,
}: {
  active?: boolean;
  paused?: boolean;
  color?: string;
  bars?: number;
  className?: string;
}) {
  const slice = BAR_HEIGHTS.slice(0, bars);

  return (
    <div
      className={cn('flex items-center justify-center gap-1 h-12', className)}
      aria-hidden="true"
    >
      {slice.map((peak, idx) => (
        <motion.span
          key={idx}
          className="w-1 rounded-full"
          style={{ backgroundColor: color }}
          animate={
            active && !paused
              ? {
                  height: [6, peak, 10, Math.max(12, peak * 0.75), 6],
                  opacity: [0.55, 1, 0.7, 1, 0.55],
                }
              : {
                  height: 6,
                  opacity: 0.35,
                }
          }
          transition={
            active && !paused
              ? {
                  duration: 0.95 + (idx % 4) * 0.14,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: idx * 0.05,
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </div>
  );
}
