'use client';

import React, { useEffect, useState } from 'react';
import { Database, MousePointer2 } from 'lucide-react';
import type { TableSchema } from '@/types';
import { cn } from '@/lib/utils';

export type AnimationStepId = 'database_click' | 'show_tables' | 'paused';

interface VoiceGreetingAnimationProps {
  databaseName?: string;
  schemaTables?: TableSchema[];
  /** Ordered queue of animation steps to run in sequence */
  queue?: AnimationStepId[];
}

const DEFAULT_QUEUE: AnimationStepId[] = ['database_click', 'show_tables', 'paused'];

/**
 * Demo table image asset (replace with your custom image asset later).
 */
function DemoTableImage() {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-12 w-16 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="4"
        width="60"
        height="40"
        rx="6"
        fill="#141414"
        stroke="#2E2E2E"
        strokeWidth="2"
      />
      <path d="M2 15H62" stroke="#2E2E2E" strokeWidth="2" />
      <rect x="4" y="6" width="56" height="8" rx="3" fill="#1A5F3D" fillOpacity="0.35" />
      <path d="M22 15V44" stroke="#262626" strokeWidth="1.5" />
      <path d="M42 15V44" stroke="#262626" strokeWidth="1.5" />
      <path d="M2 25H62" stroke="#222222" strokeWidth="1.5" />
      <path d="M2 34H62" stroke="#222222" strokeWidth="1.5" />
      <rect x="7" y="18" width="11" height="4" rx="1.5" fill="#67B98B" fillOpacity="0.6" />
      <rect x="26" y="18" width="12" height="4" rx="1.5" fill="#A1A1AA" fillOpacity="0.35" />
      <rect x="46" y="18" width="11" height="4" rx="1.5" fill="#A1A1AA" fillOpacity="0.35" />
      <rect x="7" y="28" width="10" height="3.5" rx="1.5" fill="#A1A1AA" fillOpacity="0.25" />
      <rect x="26" y="28" width="10" height="3.5" rx="1.5" fill="#A1A1AA" fillOpacity="0.25" />
      <rect x="46" y="28" width="9" height="3.5" rx="1.5" fill="#A1A1AA" fillOpacity="0.25" />
    </svg>
  );
}

export function VoiceGreetingAnimation({
  databaseName,
  schemaTables = [],
  queue = DEFAULT_QUEUE,
}: VoiceGreetingAnimationProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [cursorArrived, setCursorArrived] = useState(false);
  const [cursorClicking, setCursorClicking] = useState(false);

  const currentStep = queue[stepIndex] ?? 'paused';

  useEffect(() => {
    const t = setTimeout(() => {
      setStepIndex(0);
      setCursorArrived(false);
      setCursorClicking(false);
    }, 0);
    return () => clearTimeout(t);
  }, [queue]);

  useEffect(() => {
    if (currentStep === 'database_click') {
      const arriveTimer = setTimeout(() => setCursorArrived(true), 120);
      const clickTimer = setTimeout(() => setCursorClicking(true), 820);
      const nextTimer = setTimeout(() => {
        setCursorClicking(false);
        setStepIndex((prev) => Math.min(prev + 1, queue.length - 1));
      }, 1350);

      return () => {
        clearTimeout(arriveTimer);
        clearTimeout(clickTimer);
        clearTimeout(nextTimer);
      };
    }

    if (currentStep === 'show_tables') {
      const pauseTimer = setTimeout(() => {
        setStepIndex((prev) => Math.min(prev + 1, queue.length - 1));
      }, 500);
      return () => clearTimeout(pauseTimer);
    }

    // 'paused' — stay here until user asks to do anything next
    return undefined;
  }, [currentStep, queue.length]);

  const showTables = currentStep === 'show_tables' || currentStep === 'paused';

  return (
    <div className="relative flex min-h-[360px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D] p-8">
      {!showTables ? (
        <div className="relative flex flex-col items-center justify-center py-8">
          {/* Big Demo Database Icon (replace with your custom asset later) */}
          <div
            className={cn(
              'relative flex h-32 w-32 items-center justify-center rounded-3xl border border-[#2C2C2C] bg-[#141414] text-[#67B98B] shadow-[0_0_40px_rgba(103,185,139,0.12)] transition-transform duration-200 ease-out',
              cursorClicking && 'scale-90 border-[#67B98B]/60'
            )}
          >
            <Database className="h-16 w-16" strokeWidth={1.6} />

            {cursorClicking && (
              <span className="pointer-events-none absolute inset-0 animate-ping rounded-3xl border border-[#67B98B]/50" />
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-[#A1A1AA]">
            {databaseName || 'Database'}
          </p>

          {/* Julia Cursor smoothly moving onto the database icon and clicking */}
          <div
            className={cn(
              'pointer-events-none absolute z-20 flex items-center gap-1 transition-all duration-700 ease-out',
              cursorArrived
                ? 'translate-x-4 translate-y-2 opacity-100'
                : 'translate-x-28 translate-y-20 opacity-0',
              cursorClicking && 'scale-90'
            )}
          >
            <MousePointer2
              className="h-6 w-6 fill-[#67B98B] text-[#0A0A0A] drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]"
              strokeWidth={1.8}
            />
            <span className="rounded-full border border-[#67B98B]/40 bg-[#0A0A0A]/90 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#67B98B] shadow-sm">
              Julia
            </span>
          </div>
        </div>
      ) : (
        <div className="w-full space-y-5 transition-opacity duration-500 ease-out">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#A1A1AA]">
            <Database className="h-4 w-4 text-[#67B98B]" />
            <span>{databaseName || 'Database'}</span>
          </div>

          {schemaTables.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {schemaTables.map((table) => (
                <div
                  key={table.name}
                  className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-[#242424] bg-[#121212] p-4 text-center transition-colors hover:border-[#333333]"
                >
                  <DemoTableImage />
                  <span className="w-full truncate text-xs font-medium text-[#E4E4E7]">
                    {table.name}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-xs text-[#71717A]">
              No tables found in this database.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
