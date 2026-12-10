'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Overview',
  '/app/assistant': 'AI Voice Assistant',
  '/app/sql-editor': 'SQL Editor',
  '/app/schema': 'Tables & Schema',
  '/app/analytics': 'Analytics',
  '/app/history': 'Query History',
  '/app/exports': 'Exports',
  '/app/settings/general': 'Settings · General',
  '/app/settings/connections': 'Settings · Connections',
  '/app/settings/voice': 'Settings · Voice',
  '/app/settings/security': 'Settings · Security',
  '/app/settings/usage': 'Settings · Usage & Billing',
  '/app/settings/team': 'Settings · Team',
};

export function Header({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const { activeDatabase, setCommandPaletteOpen, user } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node))
        setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const currentLabel = ROUTE_TITLES[pathname] ?? 'Workspace';

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#242C3A] bg-[#090B10]/90 px-4 backdrop-blur-md lg:px-6">
      {/* Left: Mobile trigger + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden rounded-lg border border-[#242C3A] bg-[#121722] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <Link href="/app" className="hidden sm:inline text-[#929BAB] hover:text-[#F5F7FA]">
            {activeDatabase.name}
          </Link>
          <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-[#515B6E]" />
          <span className="truncate font-medium text-[#F5F7FA]">{currentLabel}</span>
        </nav>

        <div className="hidden md:block">
          <ConnectionStatus
            status={activeDatabase.status}
            latencyMs={activeDatabase.latencyMs}
            compact
          />
        </div>
      </div>

      {/* Right: Global Search + Notifications + User */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs text-[#929BAB] hover:border-[#344054] hover:text-[#F5F7FA] transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search tables, queries...</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-[#242C3A] bg-[#171D29] px-1.5 py-0.5 font-mono text-[10px] text-[#929BAB]">
            ⌘K
          </kbd>
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#242C3A] bg-[#121722] text-[#929BAB] hover:text-[#F5F7FA] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8B7CFF]" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#242C3A] bg-[#121722] p-3 shadow-2xl">
              <div className="flex items-center justify-between pb-2 border-b border-[#242C3A]">
                <span className="text-xs font-semibold text-[#F5F7FA]">AI & Database Alerts</span>
                <span className="rounded-full bg-[#8B7CFF]/15 px-2 py-0.5 text-[10px] font-medium text-[#8B7CFF]">
                  2 new
                </span>
              </div>
              <div className="mt-2 space-y-2 text-xs">
                <Link
                  href="/app/assistant"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-lg border border-[#242C3A] bg-[#171D29]/70 p-2.5 hover:border-[#8B7CFF]/40 transition-colors"
                >
                  <p className="font-medium text-[#F5F7FA]">Low stock threshold reached</p>
                  <p className="mt-0.5 text-[11px] text-[#929BAB]">
                    4 SKUs in Acme Commerce fell below 10 units.
                  </p>
                </Link>
                <Link
                  href="/app/schema"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-lg border border-[#242C3A] bg-[#171D29]/70 p-2.5 hover:border-[#8B7CFF]/40 transition-colors"
                >
                  <p className="font-medium text-[#F5F7FA]">Schema sync completed</p>
                  <p className="mt-0.5 text-[11px] text-[#929BAB]">
                    24 tables &amp; 128,450 rows indexed cleanly.
                  </p>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Avatar Menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#8B7CFF]/40 bg-[#8B7CFF]/20 text-xs font-semibold text-[#F5F7FA] hover:bg-[#8B7CFF]/30 transition-colors"
            aria-label="User menu"
          >
            {user.initials}
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#242C3A] bg-[#121722] p-1.5 shadow-2xl">
              <div className="border-b border-[#242C3A] px-2.5 py-2">
                <p className="text-xs font-medium text-[#F5F7FA]">{user.name}</p>
                <p className="text-[11px] text-[#929BAB] truncate">{user.email}</p>
              </div>
              <div className="mt-1 space-y-0.5 text-xs">
                <Link
                  href="/app/assistant"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#F5F7FA] hover:bg-[#171D29]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
                  AI Voice Assistant
                </Link>
                <Link
                  href="/app/settings/general"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#F5F7FA] hover:bg-[#171D29]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#929BAB]" />
                  Settings
                </Link>
                <Link
                  href="/login"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[#F06B75] hover:bg-[#F06B75]/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
