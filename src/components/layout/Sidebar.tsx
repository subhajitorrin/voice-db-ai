'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Code2, Database, Mic, Table2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DatabaseSelector } from '@/components/ui/DatabaseSelector';
import { ServiceStatusDots } from '@/components/ServiceStatusDots';

const NAV_ITEMS = [
  { href: '/app', label: 'Voice Assistant', icon: Mic, exact: true },
  { href: '/app/sql-editor', label: 'SQL Editor', icon: Code2 },
  { href: '/app/schema', label: 'Tables', icon: Table2 },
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

  const isNavActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const body = (
    <div className="flex h-full flex-col border-r border-[#262626] bg-[#0A0A0A]">
      <div className="flex h-14 items-center justify-between border-b border-[#262626] px-4">
        <Link href="/">
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF]"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-[#262626] p-3">
        <DatabaseSelector compact />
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
                  ? 'border-[#2E2E2E] bg-[#171717] text-[#FFFFFF]'
                  : 'border-transparent text-[#A1A1AA] hover:bg-[#111111] hover:text-[#FFFFFF]'
              )}
            >
              <Icon className={cn('h-4 w-4', active ? 'text-[#FFFFFF]' : 'text-[#A1A1AA]')} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <div className="pt-3">
          <ServiceStatusDots />
        </div>
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[220px] shrink-0">
        <div className="sticky top-0 h-screen">{body}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-[1px]" onClick={onCloseMobile} />
          <div className="relative z-10 h-full w-[236px] shadow-soft">{body}</div>
        </div>
      )}
    </>
  );
}
