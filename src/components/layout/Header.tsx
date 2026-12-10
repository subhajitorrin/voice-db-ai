'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Plus } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Voice Assistant',
  '/app/sql-editor': 'SQL Editor',
  '/app/schema': 'Schema Explorer',
  '/app/connections': 'Connections & Safety',
};

export function Header({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const { activeDatabase } = useApp();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#242C3A] bg-[#090B10]/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden rounded-lg border border-[#242C3A] bg-[#121722] p-1.5 text-[#929BAB] hover:text-[#F5F7FA]"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <h1 className="text-sm font-semibold text-[#F5F7FA]">
          {ROUTE_TITLES[pathname] ?? 'VoiceDB AI'}
        </h1>

        <span className="hidden sm:inline text-xs font-mono text-[#929BAB]">
          · {activeDatabase.database}
        </span>

        <div className="hidden md:block">
          <ConnectionStatus status={activeDatabase.status} compact />
        </div>
      </div>

      <Link
        href="/app/connections"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
      >
        <Plus className="h-3.5 w-3.5 text-[#8B7CFF]" />
        Connect DB
      </Link>
    </header>
  );
}
