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
      dot: 'bg-[#23784F]',
      text: 'text-[#FFFFFF]',
      bg: 'bg-[#1A5F3D]/20 border-[#23784F]/45',
    },
    mock: {
      label: 'Sample Mode',
      dot: 'bg-[#23784F]',
      text: 'text-[#FFFFFF]',
      bg: 'bg-[#1A5F3D]/20 border-[#23784F]/45',
    },
    connecting: {
      label: 'Connecting',
      dot: 'bg-[#F4AE29] animate-pulse',
      text: 'text-[#F4AE29]',
      bg: 'bg-[#F4AE29]/15 border-[#F4AE29]/40',
    },
    error: {
      label: 'Error',
      dot: 'bg-[#D03839]',
      text: 'text-[#E0ACA7]',
      bg: 'bg-[#D03839]/20 border-[#D03839]/40',
    },
    disconnected: {
      label: 'Disconnected',
      dot: 'bg-[#71717A]',
      text: 'text-[#A1A1AA]',
      bg: 'bg-[#171717] border-[#262626]',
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
        <span className="text-[#7E8881] font-mono">· {latencyMs}ms</span>
      )}
    </span>
  );
}
