'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  Code2,
  Database,
  Download,
  LayoutDashboard,
  Mic,
  Search,
  Settings,
  Table2,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/app-context';
import { ACME_SCHEMA_TABLES } from '@/data/acme-commerce';

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, databases, setActiveDatabaseId, pushToast } =
    useApp();
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const items = useMemo(() => {
    const navItems = [
      { id: 'nav-overview', group: 'Navigation', label: 'Go to Overview', href: '/app', icon: LayoutDashboard },
      { id: 'nav-assistant', group: 'Navigation', label: 'Open AI Voice Assistant', href: '/app/assistant', icon: Mic },
      { id: 'nav-sql', group: 'Navigation', label: 'Open SQL Editor', href: '/app/sql-editor', icon: Code2 },
      { id: 'nav-schema', group: 'Navigation', label: 'Explore Tables & Schema', href: '/app/schema', icon: Table2 },
      { id: 'nav-analytics', group: 'Navigation', label: 'View Analytics', href: '/app/analytics', icon: BarChart3 },
      { id: 'nav-history', group: 'Navigation', label: 'Query History', href: '/app/history', icon: Clock },
      { id: 'nav-exports', group: 'Navigation', label: 'Downloads & Exports', href: '/app/exports', icon: Download },
      { id: 'nav-settings', group: 'Navigation', label: 'Workspace Settings', href: '/app/settings/general', icon: Settings },
    ];

    const tableItems = ACME_SCHEMA_TABLES.map((t) => ({
      id: `tbl-${t.name}`,
      group: 'Acme Commerce Tables',
      label: `Inspect table: ${t.name} (${t.rowCount.toLocaleString()} rows)`,
      href: `/app/schema?table=${t.name}`,
      icon: Table2,
    }));

    const dbItems = databases.map((d) => ({
      id: `db-${d.id}`,
      group: 'Switch Database',
      label: `Switch active database to ${d.name}`,
      dbId: d.id,
      icon: Database,
    }));

    const all = [...navItems, ...dbItems, ...tableItems];
    if (!query.trim()) return all.slice(0, 12);
    const q = query.toLowerCase();
    return all.filter((item) => item.label.toLowerCase().includes(q));
  }, [databases, query]);

  if (!commandPaletteOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={() => setCommandPaletteOpen(false)}
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[#242C3A] bg-[#121722] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[#242C3A] px-4 py-3">
          <Search className="h-4 w-4 text-[#8B7CFF]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tables, routes, queries, or switch databases..."
            className="w-full bg-transparent text-sm text-[#F5F7FA] placeholder-[#929BAB] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="rounded p-1 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#929BAB]">
              No matching commands or tables found.
            </p>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if ('dbId' in item && item.dbId) {
                      setActiveDatabaseId(item.dbId);
                      pushToast({ title: item.label, variant: 'info' });
                    } else if ('href' in item && item.href) {
                      router.push(item.href);
                    }
                    setCommandPaletteOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-[#F5F7FA] hover:bg-[#171D29] transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#8B7CFF]" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] text-[#929BAB]">{item.group}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#242C3A] bg-[#0D1017] px-4 py-2 text-[11px] text-[#929BAB]">
          <span>Tip: Ask VoiceDB AI naturally inside the Voice Assistant</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
}
