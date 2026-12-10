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
          'flex w-full items-center justify-between gap-2 rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-2 text-left text-xs transition-colors hover:border-[#344054] hover:bg-[#171D29]',
          compact && 'py-1.5 px-2.5'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#171D29] text-[#8B7CFF] border border-[#242C3A]">
            <Database className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-[#F5F7FA]">{activeDatabase.name}</span>
              {activeDatabase.readOnly && (
                <Lock className="h-3 w-3 text-[#929BAB] shrink-0" aria-label="Read-only" />
              )}
            </div>
            {!compact && (
              <p className="truncate text-[11px] font-mono text-[#929BAB]">
                {activeDatabase.database}
              </p>
            )}
          </div>
        </div>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[#929BAB] transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 min-w-[230px] rounded-lg border border-[#242C3A] bg-[#121722] p-1.5 shadow-2xl">
          <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#929BAB]">
            Connected Databases
          </div>
          <div className="mt-0.5 space-y-0.5">
            {databases.map((db) => {
              const selected = db.id === activeDatabase.id;
              return (
                <button
                  key={db.id}
                  type="button"
                  onClick={() => {
                    setActiveDatabaseId(db.id);
                    setOpen(false);
                    pushToast({
                      title: `Switched to ${db.name}`,
                      description: `${db.database} (${db.postgresVersion})`,
                      variant: 'info',
                    });
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                    selected
                      ? 'bg-[#171D29] text-[#F5F7FA]'
                      : 'text-[#929BAB] hover:bg-[#171D29]/70 hover:text-[#F5F7FA]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#32C48D]" />
                      <span className="truncate font-medium text-[#F5F7FA]">{db.name}</span>
                      {db.readOnly && <Lock className="h-2.5 w-2.5 text-[#929BAB]" />}
                    </div>
                    <p className="truncate pl-3 text-[10px] font-mono text-[#929BAB]">
                      {db.host}
                    </p>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#8B7CFF]" />}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 border-t border-[#242C3A] pt-1.5">
            <Link
              href="/onboarding"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-[#8B7CFF] hover:bg-[#8B7CFF]/10 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Connect new database
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
