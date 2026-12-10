'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, KeyRound, Link2, Search, Table2 } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { cn, formatNumber } from '@/lib/utils';

export function SchemaTree({
  selectedTable,
  onSelectTable,
  onInsertSnippet,
  compact = false,
  className,
}: {
  selectedTable?: string;
  onSelectTable: (tableName: string) => void;
  onInsertSnippet?: (snippet: string) => void;
  compact?: boolean;
  className?: string;
}) {
  const { activeSchemaTables, schemaLoading } = useApp();
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    if (!search.trim()) return activeSchemaTables;
    const q = search.toLowerCase();
    return activeSchemaTables.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [activeSchemaTables, search]);

  const toggleExpand = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div className={cn('flex h-full flex-col bg-[#0A0A0A]', className)}>
      <div className="border-b border-[#262626] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#71717A]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tables or columns..."
            className="w-full rounded-lg border border-[#262626] bg-[#111111] py-1.5 pl-8 pr-3 text-xs text-[#FFFFFF] placeholder-[#71717A] focus:border-[#23784F] focus:outline-none focus:ring-2 focus:ring-[#23784F]/15"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          {schemaLoading ? 'Loading schema...' : `${filtered.length} tables`}
        </div>

        {!schemaLoading && filtered.length === 0 && (
          <p className="px-2 py-4 text-xs text-[#A1A1AA]">No tables found.</p>
        )}

        {filtered.map((tbl) => {
          const isExpanded = Boolean(expanded[tbl.name]);
          const isSelected = selectedTable === tbl.name;

          return (
            <div key={`${tbl.schema}.${tbl.name}`}>
              <div
                className={cn(
                  'group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer',
                  isSelected
                    ? 'border border-[#262626] bg-[#171717] text-[#FFFFFF]'
                    : 'border border-transparent text-[#E4E4E7] hover:bg-[#171717]/60 hover:text-[#FFFFFF]'
                )}
                onClick={() => {
                  onSelectTable(tbl.name);
                  toggleExpand(tbl.name);
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                  )}
                  <Table2 className="h-3.5 w-3.5 shrink-0 text-[#FFFFFF]" />
                  <span className="truncate font-mono font-medium text-[#FFFFFF]">
                    {tbl.name}
                  </span>
                </div>
                {!compact && tbl.rowCount > 0 && (
                  <span className="text-[10px] font-mono text-[#A1A1AA]">
                    {formatNumber(tbl.rowCount)}
                  </span>
                )}
              </div>

              {isExpanded && (
                <div className="ml-5 mt-0.5 space-y-0.5 border-l border-[#262626] pl-2.5 py-0.5">
                  {tbl.columns.map((col) => (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => onInsertSnippet?.(`${tbl.name}.${col.name}`)}
                      className="flex w-full items-center justify-between rounded px-1.5 py-1 text-left text-[11px] text-[#A1A1AA] hover:bg-[#171717]/60 hover:text-[#FFFFFF]"
                    >
                      <span className="flex items-center gap-1.5 truncate font-mono">
                        {col.isPrimaryKey ? (
                          <KeyRound className="h-2.5 w-2.5 shrink-0 text-[#F4AE29]" />
                        ) : col.isForeignKey ? (
                          <Link2 className="h-2.5 w-2.5 shrink-0 text-[#FFFFFF]" />
                        ) : (
                          <span className="h-1 w-1 rounded-full bg-[#BAC4BF] ml-1 mr-0.5" />
                        )}
                        <span className="truncate">{col.name}</span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-[#71717A]">
                        {col.type.split('(')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
