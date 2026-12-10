'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Sparkles,
  Table2,
} from 'lucide-react';
import type { LiveWorkspaceActivity, QueryResultSet } from '@/types';
import { cn } from '@/lib/utils';
import { parseSqlForLiveView } from '@/lib/sql-preview-parser';

interface LiveWorkspaceStageProps {
  activity: LiveWorkspaceActivity | null;
  databaseName?: string;
}

interface CursorCoords {
  x: number;
  y: number;
  visible: boolean;
  clicking: boolean;
}

function isStatusSummaryOnly(results?: QueryResultSet | null): boolean {
  if (!results || results.columns.length === 0) return true;
  const colNames = results.columns.map((c) => c.name.toLowerCase());
  return (
    results.rows.length <= 1 &&
    colNames.includes('action') &&
    colNames.includes('status') &&
    colNames.includes('affected_rows')
  );
}

export function LiveWorkspaceStage({
  activity,
  databaseName,
}: LiveWorkspaceStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<CursorCoords>({
    x: 24,
    y: 24,
    visible: false,
    clicking: false,
  });
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null);
  const [revealedRows, setRevealedRows] = useState<number>(0);

  const parsedSql = useMemo(
    () => parseSqlForLiveView(activity?.sql),
    [activity?.sql]
  );

  // Show tabular format only when there is meaningful tabular data
  const displayResults: QueryResultSet | null = useMemo(() => {
    if (!activity) return null;
    if (activity.results && !isStatusSummaryOnly(activity.results)) {
      return activity.results;
    }
    if (parsedSql.syntheticResults) {
      return parsedSql.syntheticResults;
    }
    return null;
  }, [activity, parsedSql.syntheticResults]);

  const displayRows = useMemo(
    () => (displayResults?.rows ?? []).slice(0, 12),
    [displayResults]
  );

  const displayCols = useMemo(
    () => (displayResults?.columns ?? []).slice(0, 8),
    [displayResults]
  );

  const activityId = activity?.id;
  const activityUpdatedAt = activity?.updatedAt;
  const activityPhase = activity?.phase;

  // Compute lightweight cursor waypoints across headers & rows whenever activity updates
  useEffect(() => {
    if (!activityId || !activityPhase || activityPhase === 'idle') {
      return;
    }

    const rowCount = displayRows.length;
    const colCount = displayCols.length;
    const targets: string[] = [];

    if (colCount > 0 && rowCount > 0) {
      targets.push('col-0');
      if (colCount > 1) targets.push(`col-${Math.min(1, colCount - 1)}`);
      const maxSteps = Math.min(rowCount, 5);
      for (let r = 0; r < maxSteps; r += 1) {
        const c = r % colCount;
        targets.push(`cell-${r}-${c}`);
      }
    } else {
      targets.push('status-badge');
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    const moveToTarget = (targetId: string, stepIndex: number) => {
      if (cancelled || !stageRef.current) return;
      const stageRect = stageRef.current.getBoundingClientRect();
      const el = stageRef.current.querySelector<HTMLElement>(
        `[data-live-cell="${targetId}"]`
      );
      if (el) {
        const elRect = el.getBoundingClientRect();
        const x = Math.max(
          12,
          Math.min(stageRect.width - 28, elRect.left - stageRect.left + elRect.width * 0.45)
        );
        const y = Math.max(
          12,
          Math.min(stageRect.height - 24, elRect.top - stageRect.top + elRect.height * 0.55)
        );
        setCursor({ x, y, visible: true, clicking: true });
        setActiveTargetId(targetId);

        timers.push(
          setTimeout(() => {
            if (!cancelled) {
              setCursor((prev) => ({ ...prev, clicking: false }));
            }
          }, 220)
        );
      }

      if (rowCount > 0) {
        const nextVisible =
          stepIndex >= targets.length - 1
            ? rowCount
            : Math.min(rowCount, Math.max(1, stepIndex + 1));
        setRevealedRows(nextVisible);
      }
    };

    // Initial glide right away, then step gently (~480ms per step)
    targets.forEach((targetId, idx) => {
      timers.push(
        setTimeout(() => {
          moveToTarget(targetId, idx);
        }, 80 + idx * 480)
      );
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [activityId, activityUpdatedAt, activityPhase, displayRows.length, displayCols.length]);

  if (!activity || activity.phase === 'idle') {
    return null;
  }

  const isBusy =
    activity.phase === 'thinking' ||
    activity.phase === 'building' ||
    activity.phase === 'executing';
  const isError = activity.phase === 'error';
  const tableLabel = activity.tableName || parsedSql.tableName;

  return (
    <div
      ref={stageRef}
      className="relative overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D] shadow-[0_4px_24px_rgba(0,0,0,0.45)]"
    >
      {/* Top live activity bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222222] bg-[#121212] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border',
              isError
                ? 'border-[#D03839]/40 bg-[#D03839]/15 text-[#F87171]'
                : isBusy
                  ? 'border-[#67B98B]/40 bg-[#1A5F3D]/25 text-[#67B98B]'
                  : 'border-[#67B98B]/50 bg-[#1A5F3D]/30 text-[#67B98B]'
            )}
          >
            {isError ? (
              <AlertCircle className="h-3.5 w-3.5" />
            ) : isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#FFFFFF]">
                Julia • Live Workspace
              </span>
              {tableLabel && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#2A2A2A] bg-[#1A1A1A] px-1.5 py-0.5 text-[10px] font-medium text-[#67B98B]">
                  <Table2 className="h-2.5 w-2.5" />
                  {tableLabel}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#A1A1AA]">{activity.message}</p>
          </div>
        </div>

        <div
          data-live-cell="status-badge"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider',
            isError
              ? 'border-[#D03839]/40 bg-[#D03839]/10 text-[#F87171]'
              : isBusy
                ? 'border-[#67B98B]/40 bg-[#1A5F3D]/20 text-[#67B98B]'
                : 'border-[#2D2D2D] bg-[#181818] text-[#D4D4D8]'
          )}
        >
          <Sparkles className="h-2.5 w-2.5" />
          <span>{activity.action}</span>
        </div>
      </div>

      {/* Body: Tabular data ONLY when tabular data exists; otherwise compact live status */}
      {displayResults && displayCols.length > 0 ? (
        <div className="overflow-x-auto px-3 py-3">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#242424] text-[11px] text-[#A1A1AA]">
                {displayCols.map((col, colIdx) => {
                  const id = `col-${colIdx}`;
                  const highlighted = activeTargetId === id;
                  return (
                    <th
                      key={col.name}
                      data-live-cell={id}
                      className={cn(
                        'whitespace-nowrap px-3 py-2 font-medium transition-colors duration-300',
                        highlighted && 'bg-[#1A5F3D]/25 text-[#FFFFFF]'
                      )}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{col.name}</span>
                        <span className="text-[10px] text-[#52525B]">{col.type}</span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B1B1B]">
              {displayRows.map((row, rowIdx) => {
                const isRevealed = rowIdx < revealedRows || !isBusy;
                return (
                  <tr
                    key={rowIdx}
                    className={cn(
                      'transition-all duration-300',
                      isRevealed ? 'opacity-100 translate-y-0' : 'opacity-20 translate-y-1'
                    )}
                  >
                    {displayCols.map((col, colIdx) => {
                      const cellId = `cell-${rowIdx}-${colIdx}`;
                      const isTarget = activeTargetId === cellId;
                      const val = row[col.name];
                      return (
                        <td
                          key={col.name}
                          data-live-cell={cellId}
                          className={cn(
                            'max-w-[200px] truncate whitespace-nowrap px-3 py-2 text-[#E4E4E7] transition-colors duration-300',
                            isTarget &&
                              'rounded bg-[#1A5F3D]/30 text-[#FFFFFF] ring-1 ring-[#67B98B]/60'
                          )}
                        >
                          {val === null || val === undefined ? (
                            <span className="text-[#52525B] italic">null</span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {displayResults.rowCount > displayRows.length && (
            <p className="mt-2 px-3 text-[11px] text-[#71717A]">
              Showing {displayRows.length} of {displayResults.rowCount} rows in live view
            </p>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 px-4 py-4 text-xs text-[#A1A1AA]">
          <Database className="h-4 w-4 shrink-0 text-[#67B98B]" />
          <span>
            {databaseName ? `${databaseName}: ` : ''}
            {activity.message}
          </span>
        </div>
      )}

      {/* GPU-composited animated AI cursor (zero heavy JS animation loop) */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-0 top-0 z-20 transition-all duration-500 ease-out',
          cursor.visible ? 'opacity-100' : 'opacity-0'
        )}
        style={{
          transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
        }}
      >
        {cursor.clicking && (
          <span className="absolute -left-2 -top-2 h-5 w-5 rounded-full bg-[#67B98B]/40 animate-ping" />
        )}
        <svg
          width="18"
          height="18"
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
        <span className="ml-3 -mt-1 inline-block rounded-full border border-[#67B98B]/50 bg-[#0A0A0A]/95 px-2 py-0.5 text-[10px] font-medium text-[#67B98B] shadow-sm">
          Julia
        </span>
      </div>
    </div>
  );
}
