'use client';

import React, { useState } from 'react';
import { Laptop, ShieldCheck } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { AUDIT_LOGS } from '@/data/acme-commerce';
import { cn } from '@/lib/utils';

export default function SecuritySettingsPage() {
  const { securitySettings, updateSecuritySettings, pushToast } = useApp();
  const [sessions, setSessions] = useState([
    { id: 's1', device: 'Windows Workstation · Chrome 131', location: 'Bengaluru, IN', current: true },
    { id: 's2', device: 'MacBook Pro · Antigravity Desktop', location: 'Mumbai, IN', current: false },
  ]);

  const revokeSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    pushToast({ title: 'Session revoked', variant: 'info' });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#32C48D]" />
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Database Execution Guardrails</h2>
        </div>

        <div className="divide-y divide-[#242C3A]">
          {[
            {
              key: 'readOnlyMode' as const,
              title: 'Global Read-Only Mode',
              desc: 'Blocks all INSERT, UPDATE, DELETE, and DDL statements across every workspace database.',
            },
            {
              key: 'requireMutationConfirmation' as const,
              title: 'Require Mutation Confirmation',
              desc: 'Pauses write queries in the AI Assistant and SQL Editor until explicitly confirmed.',
            },
            {
              key: 'maskSensitiveColumns' as const,
              title: 'Mask PII & Credential Columns',
              desc: 'Automatically redacts passwords, tokens, and payment secrets from AI context.',
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-xs font-medium text-[#F5F7FA]">{item.title}</p>
                <p className="mt-0.5 text-[11px] text-[#929BAB]">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={securitySettings[item.key]}
                onClick={() => {
                  updateSecuritySettings({ [item.key]: !securitySettings[item.key] });
                  pushToast({ title: 'Security policy updated', variant: 'success' });
                }}
                className={cn(
                  'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                  securitySettings[item.key] ? 'bg-[#32C48D]' : 'bg-[#242C3A]'
                )}
              >
                <span
                  className={cn(
                    'block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                    securitySettings[item.key] ? 'translate-x-4.5' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Active Sessions */}
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Session Management</h2>
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#242C3A] bg-[#0D1017] p-3.5 text-xs"
            >
              <div className="flex items-center gap-3">
                <Laptop className="h-4 w-4 text-[#8B7CFF]" />
                <div>
                  <p className="font-medium text-[#F5F7FA]">{s.device}</p>
                  <p className="text-[11px] text-[#929BAB]">{s.location}</p>
                </div>
              </div>
              {s.current ? (
                <span className="rounded-full bg-[#32C48D]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#32C48D]">
                  Current session
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => revokeSession(s.id)}
                  className="rounded-lg border border-[#242C3A] bg-[#171D29] px-3 py-1 text-[11px] text-[#F06B75] hover:bg-[#F06B75]/10"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Security Audit Logs</h2>
        <div className="overflow-x-auto rounded-lg border border-[#242C3A]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
                <th className="px-4 py-2.5 font-medium">Actor</th>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">Target</th>
                <th className="px-4 py-2.5 font-medium">Database</th>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242C3A]/70">
              {AUDIT_LOGS.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 font-medium text-[#F5F7FA]">{log.actor}</td>
                  <td className="px-4 py-2.5 text-[#D1D7E2]">{log.action}</td>
                  <td className="px-4 py-2.5 font-mono text-[#8B7CFF]">{log.target}</td>
                  <td className="px-4 py-2.5 text-[#929BAB]">{log.database}</td>
                  <td className="px-4 py-2.5 text-[#929BAB]">{log.timestamp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
