'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FilterDropdown({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const selectedLabel = options.find((o) => o.value === value)?.label ?? label;

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054] hover:bg-[#171D29] transition-colors"
      >
        <Filter className="h-3.5 w-3.5 text-[#929BAB]" />
        <span className="text-[#929BAB]">{label}:</span>
        <span>{selectedLabel}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#929BAB]" />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-1.5 min-w-[170px] rounded-lg border border-[#242C3A] bg-[#121722] p-1 shadow-xl">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-[#F5F7FA] hover:bg-[#171D29]"
            >
              <span>{opt.label}</span>
              {opt.value === value && <Check className="h-3.5 w-3.5 text-[#8B7CFF]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DateRangePicker({
  value,
  onChange,
  className,
}: {
  value: '7d' | '30d' | '90d' | '12m';
  onChange: (range: '7d' | '30d' | '90d' | '12m') => void;
  className?: string;
}) {
  const ranges: { value: '7d' | '30d' | '90d' | '12m'; label: string }[] = [
    { value: '7d', label: '7D' },
    { value: '30d', label: '30D' },
    { value: '90d', label: '90D' },
    { value: '12m', label: '12M' },
  ];

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-[#242C3A] bg-[#121722] p-1',
        className
      )}
    >
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-[#929BAB]" />
      {ranges.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onChange(r.value)}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
            value === r.value
              ? 'bg-[#8B7CFF] text-white'
              : 'text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA]'
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}
