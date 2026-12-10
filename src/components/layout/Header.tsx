'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { useApp } from '@/context/app-context';

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Voice Assistant',
  '/app/sql-editor': 'SQL Editor',
  '/app/schema': 'Data Tables',
  '/app/connections': 'Connections',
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
      </div>

      <div className="inline-flex items-center gap-2 rounded-full border border-[#242C3A] bg-[#121722] px-3 py-1 text-xs text-[#D1D7E2]">
        <span
          className={`h-2 w-2 rounded-full ${
            activeDatabase ? 'bg-[#32C48D]' : 'bg-[#F5B84B]'
          }`}
        />
        <span>{activeDatabase ? activeDatabase.name : 'Not connected'}</span>
      </div>
    </header>
  );
}
