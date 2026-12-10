'use client';

import React, { useState } from 'react';
import { Check, Moon } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';

export default function GeneralSettingsPage() {
  const { activeWorkspace, user, updateUserProfile, pushToast } = useApp();
  const [workspaceName, setWorkspaceName] = useState(activeWorkspace.name);
  const [fullName, setFullName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [theme, setTheme] = useState<'charcoal' | 'midnight' | 'contrast'>('charcoal');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({ name: fullName, email });
    pushToast({
      title: 'General settings updated',
      description: 'Workspace and profile preferences saved.',
      variant: 'success',
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Workspace details</h2>
          <p className="text-xs text-[#929BAB]">Identify your organization across shared queries and exports.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#D1D7E2]">Workspace name</label>
            <input
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#D1D7E2]">Workspace slug</label>
            <input
              disabled
              value={activeWorkspace.slug}
              className="w-full rounded-lg border border-[#242C3A] bg-[#090B10] px-3 py-2 font-mono text-xs text-[#6E788B]"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Profile details</h2>
          <p className="text-xs text-[#929BAB]">Personalize your greeting and audit attribution.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#D1D7E2]">Full name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#D1D7E2]">Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Interface theme</h2>
          <p className="text-xs text-[#929BAB]">Dark-first palettes calibrated for long SQL and analytics sessions.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { id: 'charcoal', label: 'Linear Charcoal', desc: 'Default #090B10 surface' },
            { id: 'midnight', label: 'Obsidian Night', desc: 'Deeper muted borders' },
            { id: 'contrast', label: 'High Contrast Dark', desc: 'Sharper focus rings' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id as 'charcoal' | 'midnight' | 'contrast')}
              className={cn(
                'flex items-start justify-between rounded-xl border p-3.5 text-left transition-colors',
                theme === t.id
                  ? 'border-[#8B7CFF] bg-[#8B7CFF]/10'
                  : 'border-[#242C3A] bg-[#0D1017] hover:border-[#344054]'
              )}
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#F5F7FA]">
                  <Moon className="h-3.5 w-3.5 text-[#8B7CFF]" />
                  {t.label}
                </div>
                <p className="mt-1 text-[11px] text-[#929BAB]">{t.desc}</p>
              </div>
              {theme === t.id && <Check className="h-4 w-4 text-[#8B7CFF]" />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-lg bg-[#8B7CFF] px-5 py-2 text-xs font-medium text-white hover:bg-[#7968F5]"
        >
          Save changes
        </button>
      </div>
    </form>
  );
}
