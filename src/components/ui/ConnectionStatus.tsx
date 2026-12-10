'use client';

import React from 'react';
import type { ConnectionStatusType } from '@/types';
import { cn } from '@/lib/utils';

export function ConnectionStatus({
  status,
  latencyMs,
  compact = false,
  className,
}: {
  status: ConnectionStatusType;
  latencyMs?: number;
  compact?: boolean;
  className?: string;
}) {
  const config: Record<
    ConnectionStatusType,
    { label: string; dot: string; text: string; bg: string }
  > = {
    connected: {
      label: 'Connected',
      dot: 'bg-[#32C48D]',
      text: 'text-[#32C48D]',
      bg: 'bg-[#32C48D]/10 border-[#32C48D]/25',
    },
    mock: {
      label: 'Sample Mode',
      dot: 'bg-[#32C48D]',
      text: 'text-[#32C48D]',
      bg: 'bg-[#32C48D]/10 border-[#32C48D]/25',
    },
    connecting: {
      label: 'Connecting',
      dot: 'bg-[#F5B84B] animate-pulse',
      text: 'text-[#F5B84B]',
      bg: 'bg-[#F5B84B]/10 border-[#F5B84B]/25',
    },
    error: {
      label: 'Error',
      dot: 'bg-[#F06B75]',
      text: 'text-[#F06B75]',
      bg: 'bg-[#F06B75]/10 border-[#F06B75]/25',
    },
    disconnected: {
      label: 'Disconnected',
      dot: 'bg-[#929BAB]',
      text: 'text-[#929BAB]',
      bg: 'bg-[#171D29] border-[#242C3A]',
    },
  };

  const current = config[status];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        current.bg,
        current.text,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', current.dot)} />
      <span>{current.label}</span>
      {!compact && typeof latencyMs === 'number' && latencyMs > 0 && (
        <span className="text-[#929BAB] font-mono">· {latencyMs}ms</span>
      )}
    </span>
  );
}
