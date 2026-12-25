'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  MousePointer2,
  Search,
  Sparkles,
  Table2,
} from 'lucide-react';
import type { LiveWorkspaceActivity, TableSchema } from '@/types';
import { cn } from '@/lib/utils';
import { parseSqlForLiveView } from '@/lib/sql-preview-parser';

interface LiveActivityCardProps {
  activity: LiveWorkspaceActivity;
  databaseName?: string;
  schemaTables?: TableSchema[];
}

const CURSOR_WAYPOINTS = [
  { x: 14, y: 26, clicking: true },  // Click Database icon
  { x: 46, y: 28, clicking: true },  // Click Target Table
  { x: 52, y: 66, clicking: false }, // Hover over searching table
  { x: 72, y: 78, clicking: true },  // Draw / inspect rows
];

export function LiveActivityCard({
  activity,
  databaseName,
  schemaTables = [],
}: LiveActivityCardProps) {
  const [thinkingStep, setThinkingStep] = useState(0);
  const [drawnRows, setDrawnRows] = useState(0);
  const [cursorIdx, setCursorIdx] = useState(0);

  const parsedSql = useMemo(() => parseSqlForLiveView(activity.sql), [activity.sql]);
  const fullSql = useMemo(() => activity.sql?.trim() || '', [activity.sql]);
  const targetTable = activity.tableName || parsedSql.tableName;

  const isBusy =
    activity.phase === 'thinking' ||
    activity.phase === 'building' ||
    activity.phase === 'executing';
  const isError = activity.phase === 'error';

  // 0: Click DB icon -> 1: Tables appear & select target -> 2: Magnifier search on table skeleton
  const stage = useMemo(() => {
    if (activity.phase === 'building' || activity.phase === 'executing' || fullSql) {
      return 2;
    }
    return thinkingStep;
  }, [activity.phase, fullSql, thinkingStep]);

  useEffect(() => {
    if (activity.phase !== 'thinking') return;
    const t0 = setTimeout(() => setThinkingStep(0), 0);
    const t1 = setTimeout(() => setThinkingStep((prev) => Math.max(prev, 1)), 400);
    const t2 = setTimeout(() => setThinkingStep((prev) => Math.max(prev, 2)), 950);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activity.phase, activity.id]);

  // Animate table rows drawing in
  useEffect(() => {
    if (stage < 2 || !isBusy) {
      const t0 = setTimeout(() => setDrawnRows(0), 0);
      return () => clearTimeout(t0);
    }
    const t0 = setTimeout(() => setDrawnRows(1), 0);
    const timer = setInterval(() => {
      setDrawnRows((prev) => (prev < 4 ? prev + 1 : prev));
    }, 260);
    return () => {
      clearTimeout(t0);
      clearInterval(timer);
    };
  }, [stage, isBusy]);

  // Smooth Julia cursor movement
  useEffect(() => {
    if (!isBusy) return;
    const timer = setInterval(() => {
      setCursorIdx((prev) => (prev + 1) % CURSOR_WAYPOINTS.length);
    }, 650);
    return () => clearInterval(timer);
  }, [isBusy]);

  if (!isBusy && !isError) {
    return null;
  }

  const dbLabel = databaseName || 'PostgreSQL';
  const realTableNames = schemaTables.map((t) => t.name);
  const tablesToShow = targetTable
    ? [targetTable, ...realTableNames.filter((t) => t !== targetTable).slice(0, 4)]
    : realTableNames.slice(0, 5);

  const matchedSchemaTable = targetTable
    ? schemaTables.find((t) => t.name.toLowerCase() === targetTable.toLowerCase())
    : undefined;
  const previewColumns =
    activity.results?.columns?.slice(0, 4).map((c) => c.name) ??
    matchedSchemaTable?.columns?.slice(0, 4).map((c) => c.name) ??
    ['id', 'name', 'status'];

  const cursor = CURSOR_WAYPOINTS[cursorIdx] ?? CURSOR_WAYPOINTS[0];

  const statusText =
    stage === 0
      ? `Opening ${dbLabel}...`
      : stage === 1
        ? targetTable
          ? `Selecting ${targetTable}...`
          : `Inspecting tables in ${dbLabel}...`
        : activity.action === 'UPDATE'
          ? `Updating ${targetTable ?? 'table'}...`
          : activity.action === 'DELETE'
            ? `Finding rows to delete in ${targetTable ?? 'table'}...`
            : activity.action === 'INSERT'
              ? `Inserting into ${targetTable ?? 'table'}...`
              : activity.action === 'CREATE'
                ? `Creating ${targetTable ?? 'table'}...`
                : `Searching ${targetTable ?? 'database'}...`;

  return (
    <div className="flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#141414] text-[#67B98B]">
        {isError ? (
          <AlertCircle className="h-3.5 w-3.5 text-[#D03839]" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 animate-pulse" />
        )}
      </div>

      <div className="relative flex-1 overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.35)]">
        {/* Floating Julia Cursor */}
        {isBusy && (
          <div
            className="pointer-events-none absolute z-20 transition-all duration-500 ease-out"
            style={{ left: `${cursor.x}%`, top: `${cursor.y}%` }}
          >
            <div className="relative flex items-center">
              <MousePointer2
                className={cn(
                  'h-4 w-4 text-[#67B98B] drop-shadow-[0_2px_6px_rgba(103,185,139,0.5)] transition-transform duration-150',
                  cursor.clicking && 'scale-90'
                )}
                fill="#67B98B"
              />
              {cursor.clicking && (
                <span className="absolute -left-1 -top-1 h-6 w-6 animate-ping rounded-full bg-[#67B98B]/30" />
              )}
              <span className="ml-1.5 rounded-md border border-[#67B98B]/40 bg-[#14291E] px-1.5 py-0.5 text-[10px] font-medium text-[#67B98B] shadow-sm">
                Julia
              </span>
            </div>
          </div>
        )}

        {/* Header status */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isError ? (
              <span className="text-xs font-medium text-[#FCA5A5]">
                {activity.message || 'Could not complete request'}
              </span>
            ) : (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#67B98B]" />
                <span className="text-xs font-medium text-[#E4E4E7]">{statusText}</span>
              </>
            )}
          </div>
          <span className="text-[10px] uppercase tracking-wider text-[#71717A]">
            {isError ? 'Error' : 'Live'}
          </span>
        </div>

        {!isError && (
          <div className="mt-3 space-y-3 border-t border-[#1C1C1C] pt-3">
            {/* Visual Stage 1: Database Icon -> Tables Appearing */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all duration-300',
                  stage === 0
                    ? 'border-[#67B98B]/60 bg-[#1A5F3D]/20 text-[#FFFFFF] scale-[1.02]'
                    : 'border-[#262626] bg-[#141414] text-[#D4D4D8]'
                )}
              >
                <Database className="h-4 w-4 text-[#67B98B]" />
                <span>{dbLabel}</span>
                {stage >= 1 && <CheckCircle2 className="h-3.5 w-3.5 text-[#67B98B]" />}
              </div>

              {stage >= 1 && tablesToShow.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 animate-in fade-in slide-in-from-left-2 duration-300">
                  {tablesToShow.map((tbl) => {
                    const isSelected = targetTable && tbl === targetTable;
                    return (
                      <div
                        key={tbl}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-all duration-300',
                          isSelected
                            ? 'border-[#67B98B] bg-[#1A5F3D]/25 text-[#67B98B] shadow-[0_0_12px_rgba(103,185,139,0.15)]'
                            : 'border-[#262626] bg-[#121212] text-[#A1A1AA]'
                        )}
                      >
                        <Table2 className="h-3 w-3" />
                        <span>{tbl}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Visual Stage 2: Table Header + Skeleton Loader + Magnifying Glass */}
            {stage >= 2 && (
              <div className="relative overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#0A0A0A] animate-in fade-in zoom-in-[0.99] duration-300">
                {/* Table Header with Table Name & Magnifier */}
                <div className="flex items-center justify-between border-b border-[#222222] bg-[#121212] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Table2 className="h-3.5 w-3.5 text-[#67B98B]" />
                    <span className="font-mono text-xs font-medium text-[#FFFFFF]">
                      {targetTable || 'table'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#1A5F3D]/20 px-2 py-0.5 text-[10px] font-medium text-[#67B98B]">
                    <Search className="h-3 w-3 animate-bounce" />
                    <span>Searching...</span>
                  </span>
                </div>

                {/* Real Column Headers */}
                <div
                  className="grid border-b border-[#1E1E1E] bg-[#0E0E0E] px-3 py-2 text-[10px] font-medium uppercase tracking-wider text-[#71717A]"
                  style={{
                    gridTemplateColumns: `repeat(${previewColumns.length}, minmax(0, 1fr))`,
                  }}
                >
                  {previewColumns.map((col) => (
                    <span key={col} className="truncate pr-2">
                      {col}
                    </span>
                  ))}
                </div>

                {/* Skeleton Rows Drawing In */}
                <div className="divide-y divide-[#181818]">
                  {Array.from({ length: drawnRows }).map((_, idx) => (
                    <div
                      key={idx}
                      className="grid items-center gap-3 px-3 py-2.5 animate-in fade-in slide-in-from-left-2 duration-300"
                      style={{
                        gridTemplateColumns: `repeat(${previewColumns.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {previewColumns.map((col, cIdx) => (
                        <div
                          key={col}
                          className={cn(
                            'h-2.5 animate-pulse rounded',
                            cIdx === 0
                              ? 'w-10 bg-[#1F1F1F]'
                              : cIdx === previewColumns.length - 1
                                ? 'w-14 bg-[#1A5F3D]/40'
                                : 'w-20 bg-[#262626]'
                          )}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
