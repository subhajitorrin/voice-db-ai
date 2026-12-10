'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  delta,
  deltaType = 'neutral',
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaType?: 'positive' | 'negative' | 'warning' | 'neutral';
  icon: LucideIcon;
  hint?: string;
  className?: string;
}) {
  const deltaColor =
    deltaType === 'positive'
      ? 'text-[#32C48D] bg-[#32C48D]/10 border-[#32C48D]/20'
      : deltaType === 'negative'
      ? 'text-[#F06B75] bg-[#F06B75]/10 border-[#F06B75]/20'
      : deltaType === 'warning'
      ? 'text-[#F5B84B] bg-[#F5B84B]/10 border-[#F5B84B]/20'
      : 'text-[#929BAB] bg-[#171D29] border-[#242C3A]';

  return (
    <div
      className={cn(
        'rounded-xl border border-[#242C3A] bg-[#121722] p-5 transition-colors hover:border-[#313C4E]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#929BAB]">{label}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#242C3A] bg-[#171D29] text-[#8B7CFF]">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">{value}</span>
        {delta && (
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 text-[11px] font-medium',
              deltaColor
            )}
          >
            {delta}
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-[#929BAB]">{hint}</p>}
    </div>
  );
}
