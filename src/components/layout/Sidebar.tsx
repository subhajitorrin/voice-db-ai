'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Code2, Database, Mic, Table2, X } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DatabaseSelector } from '@/components/ui/DatabaseSelector';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';

const NAV_ITEMS = [
  { href: '/app', label: 'Voice Assistant', icon: Mic, exact: true },
  { href: '/app/sql-editor', label: 'SQL Editor', icon: Code2 },
  { href: '/app/schema', label: 'Schema', icon: Table2 },
  { href: '/app/connections', label: 'Connections', icon: Database },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const { activeDatabase } = useApp();

  const isNavActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const body = (
    <div className="flex h-full flex-col border-r border-[#242C3A] bg-[#0D1017]">
      <div className="flex h-14 items-center justify-between border-b border-[#242C3A] px-4">
        <Link href="/">
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1 text-[#929BAB] hover:text-[#F5F7FA]"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2 border-b border-[#242C3A] p-3">
        <DatabaseSelector />
        <div className="flex items-center justify-between px-0.5">
          <ConnectionStatus status={activeDatabase.status} latencyMs={activeDatabase.latencyMs} />
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors',
                active
                  ? 'border-[#242C3A] bg-[#171D29] text-[#F5F7FA]'
                  : 'border-transparent text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA]'
              )}
            >
              <Icon className={cn('h-4 w-4', active ? 'text-[#8B7CFF]' : 'text-[#7C8598]')} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[228px] shrink-0">
        <div className="sticky top-0 h-screen">{body}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative z-10 h-full w-[240px]">{body}</div>
        </div>
      )}
    </>
  );
}
