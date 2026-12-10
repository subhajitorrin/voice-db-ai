'use client';

import React, { useState } from 'react';
import { Mail, Plus, Shield, UserPlus } from 'lucide-react';
import { TEAM_MEMBERS } from '@/data/acme-commerce';
import { useApp } from '@/context/app-context';
import type { TeamMember } from '@/types';

export default function TeamSettingsPage() {
  const { pushToast } = useApp();
  const [members, setMembers] = useState<TeamMember[]>(TEAM_MEMBERS);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('Analyst');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes('@')) return;
    const namePart = inviteEmail.split('@')[0].replace(/[._]/g, ' ');
    const initials = namePart
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? 'U')
      .join('');
    setMembers((prev) => [
      ...prev,
      {
        id: `tm-${Date.now()}`,
        name: namePart,
        email: inviteEmail,
        role: inviteRole,
        status: 'Invited',
        lastActive: 'Pending invite',
        avatarInitials: initials || 'U',
      },
    ]);
    pushToast({
      title: 'Invitation sent',
      description: `${inviteEmail} invited as ${inviteRole}.`,
      variant: 'success',
    });
    setInviteEmail('');
  };

  const updateRole = (id: string, role: TeamMember['role']) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)));
    pushToast({ title: 'Member role updated', variant: 'info' });
  };

  return (
    <div className="space-y-6">
      {/* Invite form */}
      <form
        onSubmit={handleInvite}
        className="rounded-xl border border-[#242C3A] bg-[#121722] p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[#8B7CFF]" />
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Invite team member</h2>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Mail className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#6E788B]" />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@acme.io"
              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] py-2 pl-9 pr-3 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
            />
          </div>
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
            className="rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA]"
          >
            <option value="Admin">Admin</option>
            <option value="Analyst">Analyst</option>
            <option value="Read-only">Read-only</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5]"
          >
            <Plus className="h-3.5 w-3.5" />
            Send invite
          </button>
        </div>
      </form>

      {/* Members Table */}
      <div className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#121722]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#242C3A] bg-[#0D1017] text-[#929BAB]">
              <th className="px-4 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Role &amp; Permissions</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#242C3A]/70">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#8B7CFF]/15 text-xs font-semibold text-[#8B7CFF]">
                      {m.avatarInitials}
                    </div>
                    <div>
                      <p className="font-medium text-[#F5F7FA]">{m.name}</p>
                      <p className="text-[11px] text-[#929BAB]">{m.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="inline-flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-[#8B7CFF]" />
                    <select
                      value={m.role}
                      disabled={m.role === 'Owner'}
                      onChange={(e) => updateRole(m.id, e.target.value as TeamMember['role'])}
                      className="rounded-md border border-[#242C3A] bg-[#0D1017] px-2 py-1 text-xs text-[#F5F7FA] disabled:opacity-70"
                    >
                      <option value="Owner">Owner (Full access)</option>
                      <option value="Admin">Admin (Manage DBs)</option>
                      <option value="Analyst">Analyst (Read + AI)</option>
                      <option value="Read-only">Read-only (View only)</option>
                    </select>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={
                      m.status === 'Active'
                        ? 'rounded-full bg-[#32C48D]/10 px-2 py-0.5 text-[10px] font-medium text-[#32C48D]'
                        : 'rounded-full bg-[#F5B84B]/10 px-2 py-0.5 text-[10px] font-medium text-[#F5B84B]'
                    }
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#929BAB]">{m.lastActive}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
