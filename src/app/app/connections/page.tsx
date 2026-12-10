'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  Mic,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { testPostgresConnection } from '@/services/database-service';
import type { SSLMode } from '@/types';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';
import { cn, createId } from '@/lib/utils';

export default function ConnectionsPage() {
  const {
    databases,
    activeDatabase,
    setActiveDatabaseId,
    addDatabase,
    removeDatabase,
    voiceSettings,
    updateVoiceSettings,
    securitySettings,
    updateSecuritySettings,
    pushToast,
  } = useApp();

  const [connName, setConnName] = useState('');
  const [connUrl, setConnUrl] = useState('');
  const [sslMode, setSslMode] = useState<SSLMode>('require');
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const parseUrl = (raw: string) => {
    const parsed = new URL(raw);
    return {
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port) || 5432,
      database: parsed.pathname.length > 1 ? parsed.pathname.slice(1) : 'postgres',
      username: parsed.username ? decodeURIComponent(parsed.username) : 'postgres',
    };
  };

  const handleAddConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestFeedback(null);

    let params;
    try {
      params = parseUrl(connUrl.trim());
    } catch {
      setTestFeedback({
        ok: false,
        msg: 'Enter a valid PostgreSQL URL (postgresql://user:pass@host:5432/dbname)',
      });
      return;
    }

    setTesting(true);
    const res = await testPostgresConnection({ ...params, sslMode });
    setTesting(false);

    if (!res.ok) {
      setTestFeedback({ ok: false, msg: res.error ?? 'Connection failed.' });
      return;
    }

    // Clear URL immediately so password is never retained in visible UI
    setConnUrl('');
    const displayName = connName.trim() || params.database;
    setConnName('');

    addDatabase({
      id: createId('db'),
      name: displayName,
      ...params,
      sslMode,
      status: 'mock',
      latencyMs: res.latencyMs,
      postgresVersion: 'PostgreSQL 16.4',
      sizeLabel: '1.2 GB',
      tableCount: 10,
      recordCount: 128450,
      readOnly: true,
      isMock: true,
      lastSyncedAt: 'Just now',
    });

    setTestFeedback({
      ok: true,
      msg: `Connected to ${displayName} (${res.latencyMs}ms). Credentials sealed.`,
    });
    pushToast({ title: `Added ${displayName}`, variant: 'success' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      {/* Add PostgreSQL Connection */}
      <form
        onSubmit={handleAddConnection}
        className="rounded-xl border border-[#242C3A] bg-[#121722] p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Connect PostgreSQL Database</h2>
          <p className="mt-0.5 text-xs text-[#929BAB]">
            Paste your PostgreSQL connection string. Credentials are never displayed after saving.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={connName}
            onChange={(e) => setConnName(e.target.value)}
            placeholder="Label (e.g. Prod Replica)"
            className="rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
          <input
            required
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="postgresql://user:pass@host:5432/db"
            className="sm:col-span-2 rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={sslMode}
            onChange={(e) => setSslMode(e.target.value as SSLMode)}
            className="rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-1.5 text-xs text-[#F5F7FA]"
          >
            <option value="verify-full">SSL: verify-full</option>
            <option value="require">SSL: require</option>
            <option value="disable">SSL: disable</option>
          </select>

          <button
            type="submit"
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Test &amp; Connect
          </button>
        </div>

        {testFeedback && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
              testFeedback.ok
                ? 'border-[#32C48D]/30 bg-[#32C48D]/10 text-[#32C48D]'
                : 'border-[#F06B75]/30 bg-[#F06B75]/10 text-[#F06B75]'
            )}
          >
            {testFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{testFeedback.msg}</span>
          </div>
        )}
      </form>

      {/* Active Connections */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#929BAB]">
          Saved Databases
        </h3>
        {databases.map((db) => {
          const isCurrent = db.id === activeDatabase.id;
          return (
            <div
              key={db.id}
              className={cn(
                'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition-colors',
                isCurrent ? 'border-[#8B7CFF]/50 bg-[#121722]' : 'border-[#242C3A] bg-[#121722]/60'
              )}
            >
              <div className="flex items-center gap-3">
                <Database className="h-4 w-4 text-[#8B7CFF]" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#F5F7FA]">{db.name}</span>
                    <ConnectionStatus status={db.status} latencyMs={db.latencyMs} />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#929BAB]">
                    {db.host}:{db.port}/{db.database}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => setActiveDatabaseId(db.id)}
                    className="rounded-lg border border-[#242C3A] bg-[#171D29] px-3 py-1.5 text-xs text-[#F5F7FA] hover:border-[#8B7CFF]/40"
                  >
                    Use
                  </button>
                )}
                <button
                  type="button"
                  disabled={databases.length <= 1}
                  onClick={() => removeDatabase(db.id)}
                  className="rounded-lg border border-[#242C3A] bg-[#171D29] p-1.5 text-[#929BAB] hover:text-[#F06B75] disabled:opacity-40"
                  aria-label="Remove database"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Essential MVP Guardrails */}
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] divide-y divide-[#242C3A] px-5">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#32C48D]" />
            <div>
              <p className="text-xs font-medium text-[#F5F7FA]">Read-Only Guardrail</p>
              <p className="text-[11px] text-[#929BAB]">
                Block INSERT, UPDATE, DELETE, and DDL commands across all sessions.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={securitySettings.readOnlyMode}
            onClick={() =>
              updateSecuritySettings({ readOnlyMode: !securitySettings.readOnlyMode })
            }
            className={cn(
              'h-5 w-9 rounded-full transition-colors',
              securitySettings.readOnlyMode ? 'bg-[#32C48D]' : 'bg-[#242C3A]'
            )}
          >
            <span
              className={cn(
                'block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                securitySettings.readOnlyMode ? 'translate-x-4.5' : 'translate-x-1'
              )}
            />
          </button>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <Mic className="h-4 w-4 text-[#8B7CFF]" />
            <div>
              <p className="text-xs font-medium text-[#F5F7FA]">Mock Voice Mode</p>
              <p className="text-[11px] text-[#929BAB]">
                Simulate voice transcription locally when LiveKit isn&apos;t configured.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={voiceSettings.mockMode}
            onClick={() => updateVoiceSettings({ mockMode: !voiceSettings.mockMode })}
            className={cn(
              'h-5 w-9 rounded-full transition-colors',
              voiceSettings.mockMode ? 'bg-[#8B7CFF]' : 'bg-[#242C3A]'
            )}
          >
            <span
              className={cn(
                'block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                voiceSettings.mockMode ? 'translate-x-4.5' : 'translate-x-1'
              )}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
