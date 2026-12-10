'use client';

import React, { useEffect, useState } from 'react';
import { Search, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TableSearchAnimationProps {
  tableName?: string | null;
}

const MAGNIFIER_POSITIONS = [
  'translate-x-6 translate-y-4',
  'translate-x-44 translate-y-8',
  'translate-x-28 translate-y-24',
  'translate-x-56 translate-y-20',
  'translate-x-12 translate-y-16',
];

export function TableSearchAnimation({ tableName }: TableSearchAnimationProps) {
  const [posIdx, setPosIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPosIdx((prev) => (prev + 1) % MAGNIFIER_POSITIONS.length);
    }, 900);
    return () => clearInterval(timer);
  }, []);

  const displayTable = tableName || 'table';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.35)]">
      {/* Table Name Header at Top */}
      <div className="mb-4 flex items-center gap-2 border-b border-[#222222] pb-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#2A2A2A] bg-[#161616] text-[#67B98B]">
          <Table2 className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-[#FFFFFF]">
          {displayTable}
        </span>
      </div>

      {/* Skeleton Table (no data shown) */}
      <div className="relative overflow-hidden rounded-xl border border-[#222222] bg-[#111111]">
        {/* Skeleton Header Row */}
        <div className="grid grid-cols-4 gap-3 border-b border-[#222222] bg-[#161616] px-4 py-3">
          <div className="h-3 w-16 animate-pulse rounded bg-[#2A2A2A]" />
          <div className="h-3 w-20 animate-pulse rounded bg-[#2A2A2A]" />
          <div className="h-3 w-14 animate-pulse rounded bg-[#2A2A2A]" />
          <div className="h-3 w-16 animate-pulse rounded bg-[#2A2A2A]" />
        </div>

        {/* Skeleton Body Rows */}
        <div className="divide-y divide-[#1C1C1C]">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="grid grid-cols-4 gap-3 px-4 py-3.5">
              <div className="h-3 w-20 animate-pulse rounded bg-[#1F1F1F]" />
              <div className="h-3 w-24 animate-pulse rounded bg-[#1F1F1F]" />
              <div className="h-3 w-16 animate-pulse rounded bg-[#1F1F1F]" />
              <div className="h-3 w-14 animate-pulse rounded bg-[#1F1F1F]" />
            </div>
          ))}
        </div>

        {/* Big Magnifying Glass Moving Over the Skeleton Table */}
        <div
          className={cn(
            'pointer-events-none absolute left-0 top-0 z-20 flex h-20 w-20 items-center justify-center rounded-full border border-[#67B98B]/40 bg-[#67B98B]/10 shadow-[0_0_28px_rgba(103,185,139,0.2)] backdrop-blur-[1px] transition-transform duration-700 ease-in-out',
            MAGNIFIER_POSITIONS[posIdx]
          )}
        >
          <Search
            className="h-11 w-11 text-[#67B98B] drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
            strokeWidth={2}
          />
        </div>
      </div>
    </div>
  );
}
