'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const BASE_WEIGHTS = [0.35, 0.6, 0.85, 0.5, 1, 0.72, 0.95, 0.65, 0.88, 0.52, 0.78, 0.42];

export function AudioWaveform({
  active = false,
  paused = false,
  level = 0.65,
  color = '#1A5F3D',
  bars = 12,
  className,
}: {
  active?: boolean;
  paused?: boolean;
  level?: number;
  color?: string;
  bars?: number;
  className?: string;
}) {
  const weights = BASE_WEIGHTS.slice(0, bars);
  const clampedLevel = Math.max(0.18, Math.min(1, level));

  return (
    <div
      className={cn('flex h-10 items-center justify-center gap-1', className)}
      aria-hidden="true"
    >
      {weights.map((w, idx) => {
        const targetPeak = Math.max(8, Math.round(40 * w * clampedLevel));
        return (
          <motion.span
            key={idx}
            className="w-1 rounded-full"
            style={{ backgroundColor: color }}
            animate={
              active && !paused
                ? {
                    height: [6, targetPeak, 9, Math.max(8, Math.round(targetPeak * 0.7)), 6],
                    opacity: [0.55, 1, 0.7, 1, 0.55],
                  }
                : {
                    height: 5,
                    opacity: 0.35,
                  }
            }
            transition={
              active && !paused
                ? {
                    duration: 0.75 + (idx % 4) * 0.12,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: idx * 0.04,
                  }
                : { duration: 0.2 }
            }
          />
        );
      })}
    </div>
  );
}
