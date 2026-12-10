'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Monitor,
  Search,
  Table2,
  Terminal,
} from 'lucide-react';
import type { LiveWorkspaceActivity } from '@/types';
import { cn } from '@/lib/utils';
import { parseSqlForLiveView } from '@/lib/sql-preview-parser';

interface LiveWorkspaceStageProps {
  activity: LiveWorkspaceActivity | null;
  databaseName?: string;
}

const SAMPLE_TABLES = ['students', 'subjects', 'roles', 'marksheet'];

export function LiveWorkspaceStage({
  activity,
  databaseName,
}: LiveWorkspaceStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'sql' | 'logs'>('sql');
  const [typedLength, setTypedLength] = useState(0);
  const [scanIndex, setScanIndex] = useState(0);
  const [dbSelected, setDbSelected] = useState(false);
  const [cursor, setCursor] = useState({ x: 36, y: 36, visible: false, clicking: false });

  const parsedSql = useMemo(
    () => parseSqlForLiveView(activity?.sql),
    [activity?.sql]
  );

  const fullSql = useMemo(() => {
    const raw = activity?.sql?.trim();
    return raw || '';
  }, [activity?.sql]);

  const isBusy =
    activity?.phase === 'thinking' ||
    activity?.phase === 'building' ||
    activity?.phase === 'executing';
  const isError = activity?.phase === 'error';
  const tableLabel = activity?.tableName || parsedSql.tableName;

  // Realistic typing animation whenever new SQL arrives
  useEffect(() => {
    if (!fullSql) {
      return;
    }
    let idx = 0;
    const step = Math.max(2, Math.ceil(fullSql.length / 28));
    const timer = setInterval(() => {
      idx = Math.min(fullSql.length, idx + step);
      setTypedLength(idx);
      if (idx >= fullSql.length) {
        clearInterval(timer);
      }
    }, 28);

    return () => clearInterval(timer);
  }, [fullSql, activity?.id, activity?.updatedAt]);

  // Realistic database-select -> table-scanning animation while thinking/searching
  useEffect(() => {
    if (activity?.phase !== 'thinking') return;
    const selectTimer = setTimeout(() => setDbSelected(true), 420);
    const scanTimer = setInterval(() => {
      setScanIndex((prev) => (prev + 1) % SAMPLE_TABLES.length);
    }, 450);
    return () => {
      clearTimeout(selectTimer);
      clearInterval(scanTimer);
    };
  }, [activity?.phase, activity?.id, activity?.updatedAt]);

  // Smooth GPU-composited Julia cursor movement
  useEffect(() => {
    if (!activity || activity.phase === 'idle') return;

    const waypoints =
      activity.phase === 'thinking'
        ? [
            { x: 64, y: 78 },
            { x: 168, y: 78 },
            { x: 272, y: 78 },
            { x: 120, y: 126 },
          ]
        : [
            { x: 56, y: 72 },
            { x: 175, y: 96 },
            { x: 240, y: 124 },
            { x: 140, y: 146 },
          ];

    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    waypoints.forEach((pt, idx) => {
      timers.push(
        setTimeout(() => {
          if (cancelled || !stageRef.current) return;
          const rect = stageRef.current.getBoundingClientRect();
          const x = Math.min(Math.max(16, pt.x), Math.max(24, rect.width - 44));
          const y = Math.min(Math.max(16, pt.y), Math.max(24, rect.height - 28));
          setCursor({ x, y, visible: true, clicking: true });
          timers.push(
            setTimeout(() => {
              if (!cancelled) setCursor((prev) => ({ ...prev, clicking: false }));
            }, 200)
          );
        }, 80 + idx * 500)
      );
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [activity?.id, activity?.updatedAt, activity?.phase]);

  const visibleSql = fullSql ? fullSql.slice(0, typedLength || fullSql.length) : '';
  const sqlLines = visibleSql ? visibleSql.split('\n') : [];
  const isTyping = Boolean(fullSql && typedLength < fullSql.length);

  return (
    <div
      ref={stageRef}
      className="relative shrink-0 overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D] shadow-[0_4px_24px_rgba(0,0,0,0.45)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#222222] bg-[#121212] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#171717] text-[#E4E4E7]">
            <Monitor className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold text-[#FFFFFF]">Live Workspace</h2>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium',
                  isError
                    ? 'border-[#D03839]/40 bg-[#D03839]/15 text-[#F87171]'
                    : isBusy
                      ? 'border-[#67B98B]/40 bg-[#1A5F3D]/25 text-[#67B98B]'
                      : 'border-[#2A2A2A] bg-[#171717] text-[#A1A1AA]'
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isError
                      ? 'bg-[#F87171]'
                      : isBusy
                        ? 'bg-[#67B98B] animate-pulse'
                        : 'bg-[#71717A]'
                  )}
                />
                {isError ? 'Error' : isBusy ? 'Live' : 'Ready'}
              </span>
              {tableLabel && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#2A2A2A] bg-[#1A1A1A] px-1.5 py-0.5 text-[10px] font-medium text-[#67B98B]">
                  <Table2 className="h-2.5 w-2.5" />
                  {tableLabel}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#71717A]">
              {activity?.message ?? 'Watch Julia type, search tables, and run queries in real time'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={cn(
              'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
              activeTab === 'sql'
                ? 'bg-[#1F1F1F] text-[#FFFFFF]'
                : 'text-[#71717A] hover:text-[#D4D4D8]'
            )}
          >
            SQL Editor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={cn(
              'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
              activeTab === 'logs'
                ? 'bg-[#1F1F1F] text-[#FFFFFF]'
                : 'text-[#71717A] hover:text-[#D4D4D8]'
            )}
          >
            Activity
          </button>
        </div>
      </div>

      {/* Main Live Stage */}
      <div className="relative min-h-[156px] bg-[#080808] p-3.5 font-mono text-xs">
        {activeTab === 'logs' ? (
          <div className="flex items-start gap-2 text-[#A1A1AA]">
            <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#67B98B]" />
            <span>
              {activity?.message ?? 'Ready. Ask Julia anything about your database.'}
            </span>
          </div>
        ) : activity?.phase === 'thinking' && !fullSql ? (
          /* Realistic Database Select -> Table Scanning Animation */
          <div className="space-y-3 font-sans">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all duration-300',
                  dbSelected
                    ? 'border-[#67B98B]/60 bg-[#1A5F3D]/25 text-[#FFFFFF]'
                    : 'border-[#2A2A2A] bg-[#141414] text-[#D4D4D8] scale-[1.03]'
                )}
              >
                <Database className="h-3.5 w-3.5 text-[#67B98B]" />
                <span>{databaseName || 'PostgreSQL'}</span>
              </div>
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-[#242424] bg-[#111111] px-3 py-1.5 text-xs text-[#A1A1AA]">
                <Search className="h-3.5 w-3.5 text-[#67B98B] animate-pulse" />
                <span>
                  {dbSelected
                    ? `Scanning ${databaseName || 'PostgreSQL'} tables...`
                    : 'Selecting database...'}
                </span>
              </div>
            </div>
            <div
              className={cn(
                'flex flex-wrap gap-2 transition-all duration-300',
                dbSelected ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
              )}
            >
              {SAMPLE_TABLES.map((tbl, idx) => (
                <div
                  key={tbl}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] transition-all duration-300',
                    idx === scanIndex
                      ? 'border-[#67B98B]/60 bg-[#1A5F3D]/25 text-[#FFFFFF] scale-[1.03]'
                      : 'border-[#222222] bg-[#111111] text-[#71717A]'
                  )}
                >
                  <Table2 className="h-3 w-3 text-[#67B98B]" />
                  <span>{tbl}</span>
                </div>
              ))}
            </div>
          </div>
        ) : sqlLines.length > 0 ? (
          /* Live Typing SQL Animation */
          <div className="space-y-0.5">
            {sqlLines.map((line, i) => {
              const isLastLine = i === sqlLines.length - 1;
              return (
                <div key={i} className="flex gap-3">
                  <span className="w-4 shrink-0 select-none text-right text-[#52525B]">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre-wrap break-all text-[#E4E4E7]">
                    {line}
                    {isLastLine && (isTyping || isBusy) && (
                      <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-[#67B98B] animate-pulse" />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-[120px] items-center justify-center font-sans text-xs text-[#52525B]">
            Ask Julia a question to watch her work on your database in real time.
          </div>
        )}

        {/* Bottom-right live status pill */}
        {activity && activity.phase !== 'idle' && (
          <div className="pointer-events-none absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#121212]/95 px-2.5 py-1 font-sans text-[11px] text-[#D4D4D8] shadow">
            {isError ? (
              <AlertCircle className="h-3 w-3 text-[#F87171]" />
            ) : isBusy ? (
              <Database className="h-3 w-3 text-[#67B98B] animate-pulse" />
            ) : (
              <CheckCircle2 className="h-3 w-3 text-[#67B98B]" />
            )}
            <span>
              {isError
                ? 'Query error'
                : activity.phase === 'thinking'
                  ? 'Searching database...'
                  : isBusy
                    ? 'Running query...'
                    : 'Done'}
            </span>
          </div>
        )}
      </div>

      {/* Animated Julia Cursor */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-0 top-0 z-20 transition-all duration-500 ease-out',
          cursor.visible && activity && activity.phase !== 'idle'
            ? 'opacity-100'
            : 'opacity-0'
        )}
        style={{
          transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
        }}
      >
        {cursor.clicking && (
          <span className="absolute -left-2 -top-2 h-5 w-5 rounded-full bg-[#67B98B]/40 animate-ping" />
        )}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          className={cn(
            'drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] transition-transform duration-150',
            cursor.clicking && 'scale-90'
          )}
        >
          <path
            d="M4 3L19 10.5L12.2 12.6L9.5 19.5L4 3Z"
            fill="#67B98B"
            stroke="#0A0A0A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        <span className="ml-3 -mt-1 inline-block rounded-full border border-[#67B98B]/50 bg-[#0A0A0A]/95 px-1.5 py-0.5 text-[9px] font-medium text-[#67B98B]">
          Julia
        </span>
      </div>
    </div>
  );
}
