'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { useApp } from '@/context/app-context';

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Voice Assistant',
  '/app/sql-editor': 'SQL Editor',
  '/app/schema': 'Tables',
  '/app/connections': 'Connections',
};

export function Header({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const { activeDatabase } = useApp();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#262626] bg-[#0A0A0A]/95 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden rounded-lg border border-[#262626] bg-[#111111] p-1.5 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF]"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <h1 className="text-sm font-semibold text-[#FFFFFF]">
          {ROUTE_TITLES[pathname] ?? 'VoiceDB AI'}
        </h1>
      </div>

      <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#111111] px-3 py-1 text-xs font-medium text-[#E4E4E7] shadow-card">
        {activeDatabase ? (
          <>
            <span className="text-[#A1A1AA]">Database connected</span>
            <span className="h-2 w-2 rounded-full bg-[#23784F]" />
            <span>{activeDatabase.name}</span>
          </>
        ) : (
          <>
            <span className="h-2 w-2 rounded-full bg-[#F4AE29]" />
            <span>Not connected</span>
          </>
        )}
      </div>
    </header>
  );
}
