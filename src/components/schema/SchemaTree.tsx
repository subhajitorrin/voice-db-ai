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
    <div className={cn('flex h-full flex-col bg-[#0D1017]', className)}>
      <div className="border-b border-[#242C3A] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6E788B]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tables or columns..."
            className="w-full rounded-lg border border-[#242C3A] bg-[#121722] py-1.5 pl-8 pr-3 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#647084]">
          {schemaLoading ? 'Loading schema...' : `${filtered.length} tables`}
        </div>

        {!schemaLoading && filtered.length === 0 && (
          <p className="px-2 py-4 text-xs text-[#929BAB]">No tables found.</p>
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
                    ? 'bg-[#171D29] text-[#F5F7FA] border border-[#242C3A]'
                    : 'text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA] border border-transparent'
                )}
                onClick={() => {
                  onSelectTable(tbl.name);
                  toggleExpand(tbl.name);
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6E788B]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#6E788B]" />
                  )}
                  <Table2 className="h-3.5 w-3.5 shrink-0 text-[#8B7CFF]" />
                  <span className="truncate font-mono text-[#F5F7FA]">{tbl.name}</span>
                </div>
                {!compact && tbl.rowCount > 0 && (
                  <span className="text-[10px] font-mono text-[#6E788B]">
                    {formatNumber(tbl.rowCount)}
                  </span>
                )}
              </div>

              {isExpanded && (
                <div className="ml-5 mt-0.5 space-y-0.5 border-l border-[#242C3A] pl-2.5 py-0.5">
                  {tbl.columns.map((col) => (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => onInsertSnippet?.(`${tbl.name}.${col.name}`)}
                      className="flex w-full items-center justify-between rounded px-1.5 py-1 text-left text-[11px] text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA]"
                    >
                      <span className="flex items-center gap-1.5 truncate font-mono">
                        {col.isPrimaryKey ? (
                          <KeyRound className="h-2.5 w-2.5 shrink-0 text-[#F5B84B]" />
                        ) : col.isForeignKey ? (
                          <Link2 className="h-2.5 w-2.5 shrink-0 text-[#32C48D]" />
                        ) : (
                          <span className="h-1 w-1 rounded-full bg-[#4E596B] ml-1 mr-0.5" />
                        )}
                        <span className="truncate">{col.name}</span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-[#647084]">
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
