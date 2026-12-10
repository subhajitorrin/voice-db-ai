'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Clock,
  Code2,
  CreditCard,
  Download,
  LayoutDashboard,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Table2,
  X,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DatabaseSelector } from '@/components/ui/DatabaseSelector';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';

const PRIMARY_NAV = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/app/assistant', label: 'AI Assistant', icon: Mic, badge: 'Voice' },
  { href: '/app/sql-editor', label: 'SQL Editor', icon: Code2 },
  { href: '/app/schema', label: 'Tables & Schema', icon: Table2 },
  { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/app/history', label: 'Query History', icon: Clock },
  { href: '/app/exports', label: 'Exports', icon: Download },
];

const BOTTOM_NAV = [
  { href: '/app/settings/usage', label: 'Usage & Billing', icon: CreditCard },
  { href: '/#documentation', label: 'Documentation', icon: BookOpen },
  { href: '/app/settings/general', label: 'Settings', icon: Settings },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const {
    workspaces,
    activeWorkspace,
    setActiveWorkspaceId,
    activeDatabase,
    user,
    pushToast,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);

  const isNavActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#0D1017] border-r border-[#242C3A]">
      {/* Top logo & collapse */}
      <div className="flex h-14 items-center justify-between border-b border-[#242C3A] px-3.5">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <BrandLogo size="sm" showText={!collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex rounded-md p-1.5 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA] transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1.5 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA]"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Workspace & Database context */}
      {!collapsed && (
        <div className="space-y-2.5 border-b border-[#242C3A] p-3">
          {/* Workspace selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setWsOpen((o) => !o)}
              className="flex w-full items-center justify-between rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-1.5 text-xs hover:border-[#344054] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#8B7CFF]/15 text-[10px] font-semibold text-[#8B7CFF]">
                  {activeWorkspace.name[0]}
                </span>
                <span className="truncate font-medium text-[#F5F7FA]">
                  {activeWorkspace.name}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded bg-[#171D29] px-1.5 py-0.5 text-[10px] text-[#929BAB]">
                  {activeWorkspace.plan}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#929BAB]" />
              </div>
            </button>

            {wsOpen && (
              <div className="absolute left-0 right-0 z-40 mt-1 rounded-lg border border-[#242C3A] bg-[#121722] p-1 shadow-xl">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setActiveWorkspaceId(ws.id);
                      setWsOpen(false);
                      pushToast({ title: `Workspace switched to ${ws.name}`, variant: 'info' });
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs',
                      ws.id === activeWorkspace.id
                        ? 'bg-[#171D29] text-[#F5F7FA]'
                        : 'text-[#929BAB] hover:bg-[#171D29]/60 hover:text-[#F5F7FA]'
                    )}
                  >
                    <span>{ws.name}</span>
                    <span className="text-[10px] text-[#8B7CFF]">{ws.plan}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <DatabaseSelector />

          <div className="flex items-center justify-between px-0.5">
            <ConnectionStatus status={activeDatabase.status} latencyMs={activeDatabase.latencyMs} />
            <span className="text-[10px] font-mono text-[#6E788B]">PG 16.4</span>
          </div>
        </div>
      )}

      {/* Primary Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
        {!collapsed && (
          <p className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#647084]">
            Workspace
          </p>
        )}
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={cn(
                'group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-[#171D29] text-[#F5F7FA] border border-[#242C3A]'
                  : 'text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA] border border-transparent'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-[#8B7CFF]' : 'text-[#7C8598] group-hover:text-[#F5F7FA]'
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && item.badge && (
                <span className="rounded-full bg-[#8B7CFF]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#8B7CFF]">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Nav & Profile */}
      <div className="border-t border-[#242C3A] p-2.5 space-y-1">
        {BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = item.href.startsWith('/app/settings')
            ? pathname.startsWith('/app/settings') &&
              (item.href.includes('usage') ? pathname.includes('usage') : !pathname.includes('usage'))
            : false;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-[#171D29] text-[#F5F7FA]'
                  : 'text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA]'
              )}
            >
              <Icon className="h-4 w-4 shrink-0 text-[#7C8598]" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        <Link
          href="/app/settings/general"
          onClick={onCloseMobile}
          className="mt-2 flex items-center gap-2.5 rounded-lg border border-[#242C3A] bg-[#121722] p-2 hover:border-[#344054] transition-colors"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#8B7CFF]/20 text-xs font-semibold text-[#8B7CFF]">
            {user.initials}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#F5F7FA]">{user.name}</p>
              <p className="truncate text-[11px] text-[#929BAB]">{user.email}</p>
            </div>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200',
          collapsed ? 'w-[68px]' : 'w-[250px]'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative z-10 w-[260px] h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
