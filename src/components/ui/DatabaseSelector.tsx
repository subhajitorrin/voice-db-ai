'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Database, Lock, Plus } from 'lucide-react';
import Link from 'next/link';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';

export function DatabaseSelector({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { databases, activeDatabase, setActiveDatabaseId, pushToast } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-2 text-left text-xs shadow-card transition-colors hover:border-[#333333] hover:bg-[#171717]',
          compact && 'py-1.5 px-2.5'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Database className="h-3.5 w-3.5 shrink-0 text-[#FFFFFF]" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-[#FFFFFF]">
                {activeDatabase ? activeDatabase.name : 'No DB connected'}
              </span>
              {activeDatabase?.readOnly && (
                <Lock className="h-3 w-3 text-[#A1A1AA] shrink-0" aria-label="Read-only" />
              )}
            </div>
            {!compact && activeDatabase && (
              <p className="truncate text-[11px] font-mono text-[#A1A1AA]">
                {activeDatabase.database}
              </p>
            )}
          </div>
        </div>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 min-w-[210px] rounded-lg border border-[#262626] bg-[#111111] p-1.5 shadow-soft">
          <div className="space-y-0.5">
            {databases.map((db) => {
              const selected = db.id === activeDatabase?.id;
              return (
                <button
                  key={db.id}
                  type="button"
                  onClick={() => {
                    setActiveDatabaseId(db.id);
                    setOpen(false);
                    pushToast({
                      title: `Switched to ${db.name}`,
                      variant: 'info',
                    });
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                    selected
                      ? 'bg-[#171717] text-[#FFFFFF]'
                      : 'text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#23784F]" />
                      <span className="truncate font-medium text-[#FFFFFF]">{db.name}</span>
                    </div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#FFFFFF]" />}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 border-t border-[#DDDDDF] pt-1.5">
            <Link
              href="/app/connections"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Manage connections
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
