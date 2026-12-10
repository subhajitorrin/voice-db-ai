'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CreditCard, Database, Mic, Settings, Shield, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const SETTINGS_TABS = [
  { href: '/app/settings/general', label: 'General', icon: Settings },
  { href: '/app/settings/connections', label: 'Connections', icon: Database },
  { href: '/app/settings/voice', label: 'Voice', icon: Mic },
  { href: '/app/settings/security', label: 'Security', icon: Shield },
  { href: '/app/settings/usage', label: 'Usage & Billing', icon: CreditCard },
  { href: '/app/settings/team', label: 'Team', icon: Users },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FA]">Workspace Settings</h1>
        <p className="mt-1 text-xs text-[#929BAB]">
          Configure databases, AI voice preferences, security guardrails, billing, and team roles.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-[#242C3A] pb-3">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'border-[#8B7CFF]/40 bg-[#8B7CFF]/15 text-[#F5F7FA]'
                  : 'border-transparent text-[#929BAB] hover:bg-[#121722] hover:text-[#F5F7FA]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </div>

      <div>{children}</div>
    </div>
  );
}
