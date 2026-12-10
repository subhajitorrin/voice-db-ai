'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  size = 'md',
  showText = true,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}) {
  const iconSize = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-lg border border-[#23784F]/50 bg-[#1A5F3D]/20 text-[#FFFFFF]',
          iconSize
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M5 10v4" />
          <path d="M9 6v12" />
          <path d="M13 4v16" />
          <path d="M17 8v8" />
          <path d="M21 11v2" />
        </svg>
      </div>
      {showText && (
        <span className={cn('font-semibold tracking-tight text-[#FFFFFF]', textSize)}>
          VoiceDB <span className="text-[#FFFFFF]">AI</span>
        </span>
      )}
    </div>
  );
}
