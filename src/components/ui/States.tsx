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
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#242C3A] bg-[#121722]/50 px-6 py-12 text-center',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#242C3A] bg-[#171D29] text-[#8B7CFF]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[#F5F7FA]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#929BAB]">{description}</p>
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
          className="h-10 w-full animate-pulse rounded-lg border border-[#242C3A] bg-[#121722]"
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
        'flex flex-col items-start gap-3 rounded-xl border border-[#F06B75]/30 bg-[#F06B75]/5 p-4',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#F06B75] mt-0.5" />
        <div>
          <h4 className="text-xs font-semibold text-[#F5F7FA]">{title}</h4>
          <p className="mt-1 font-mono text-xs text-[#F06B75]/90 leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#242C3A] bg-[#171D29] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:bg-[#1E2534] transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
