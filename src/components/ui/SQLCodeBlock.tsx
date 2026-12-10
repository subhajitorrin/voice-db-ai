'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Code2, Copy, Play } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';

const SQL_KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'ON',
  'GROUP',
  'BY',
  'ORDER',
  'DESC',
  'ASC',
  'LIMIT',
  'AS',
  'AND',
  'OR',
  'NOT',
  'IN',
  'SUM',
  'COUNT',
  'AVG',
  'MAX',
  'MIN',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'TO_CHAR',
  'DATE_TRUNC',
  'NOW',
  'INTERVAL',
]);

function highlightSqlLine(line: string) {
  const parts = line.split(/(\s+|,|\(|\)|'[^']*')/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("'") && part.endsWith("'")) {
      return (
        <span key={idx} className="text-[#32C48D]">
          {part}
        </span>
      );
    }
    if (/^\d+(\.\d+)?$/.test(part)) {
      return (
        <span key={idx} className="text-[#F5B84B]">
          {part}
        </span>
      );
    }
    if (SQL_KEYWORDS.has(part.toUpperCase())) {
      return (
        <span key={idx} className="font-medium text-[#8B7CFF]">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function SQLCodeBlock({
  sql,
  collapsible = false,
  defaultCollapsed = false,
  title = 'Generated PostgreSQL',
  showOpenInEditor = true,
  className,
}: {
  sql: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  title?: string;
  showOpenInEditor?: boolean;
  className?: string;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copied, setCopied] = useState(false);
  const { setPendingSqlForEditor, pushToast } = useApp();
  const router = useRouter();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      pushToast({ title: 'SQL copied to clipboard', variant: 'success' });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ title: 'Could not access clipboard', variant: 'error' });
    }
  };

  const handleOpenEditor = () => {
    setPendingSqlForEditor(sql);
    router.push('/app/sql-editor');
  };

  const lines = sql.split('\n');

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-[#242C3A] bg-[#0D1017]',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-[#242C3A] bg-[#121722]/80 px-3 py-2">
        <button
          type="button"
          onClick={() => collapsible && setCollapsed((c) => !c)}
          className={cn(
            'flex items-center gap-2 text-xs font-medium text-[#929BAB]',
            collapsible && 'hover:text-[#F5F7FA] cursor-pointer'
          )}
        >
          {collapsible ? (
            collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )
          ) : (
            <Code2 className="h-3.5 w-3.5 text-[#8B7CFF]" />
          )}
          <span>{title}</span>
          <span className="rounded bg-[#171D29] px-1.5 py-0.5 font-mono text-[10px] text-[#929BAB]">
            PostgreSQL
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {showOpenInEditor && (
            <button
              type="button"
              onClick={handleOpenEditor}
              className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2 py-1 text-[11px] font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50 hover:text-[#8B7CFF] transition-colors"
            >
              <Play className="h-3 w-3" />
              Open in Editor
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-[#242C3A] bg-[#171D29] px-2 py-1 text-[11px] font-medium text-[#929BAB] hover:text-[#F5F7FA] transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-[#32C48D]" />
                <span className="text-[#32C48D]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-6 text-[#F5F7FA]">
          <code>
            {lines.map((line, i) => (
              <div key={i} className="table-row">
                <span className="table-cell select-none pr-4 text-right text-[11px] text-[#4E596B]">
                  {i + 1}
                </span>
                <span className="table-cell">{highlightSqlLine(line)}</span>
              </div>
            ))}
          </code>
        </pre>
      )}
    </div>
  );
}
