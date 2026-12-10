'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Code2, LayoutDashboard, Mic, Table2 } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { cn } from '@/lib/utils';

const MOBILE_TABS = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/app/assistant', label: 'Voice AI', icon: Mic },
  { href: '/app/sql-editor', label: 'SQL', icon: Code2 },
  { href: '/app/schema', label: 'Schema', icon: Table2 },
  { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
];

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-[#090B10] text-[#F5F7FA]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 pb-20 lg:pb-8">{children}</main>
      </div>

      {/* Mobile bottom bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#242C3A] bg-[#0D1017]/95 py-1.5 backdrop-blur-md lg:hidden">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium',
                active ? 'text-[#8B7CFF]' : 'text-[#929BAB]'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette />
    </div>
  );
}
