'use client';

import React from 'react';
import { AlertTriangle, Inbox, LucideIcon, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#333333] bg-[#111111] px-6 py-12 text-center shadow-card',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#262626] bg-[#171717] text-[#FFFFFF]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[#FFFFFF]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#A1A1AA]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full animate-pulse rounded-lg border border-[#262626] bg-[#171717]"
        />
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to execute request',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-xl border border-[#D03839]/35 bg-[#E0ACA7]/20 p-4',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#D03839] mt-0.5" />
        <div>
          <h4 className="text-xs font-semibold text-[#FFFFFF]">{title}</h4>
          <p className="mt-1 font-mono text-xs text-[#D03839] leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
