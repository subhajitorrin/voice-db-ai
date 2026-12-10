'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/context/app-context';
import { testRealPostgresConnection } from '@/services/database-service';
import type { DatabaseConnection, SSLMode } from '@/types';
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
  const [retestingId, setRetestingId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleAddConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestFeedback(null);

    const rawUrl = connUrl.trim();
    if (!rawUrl.startsWith('postgres://') && !rawUrl.startsWith('postgresql://')) {
      setTestFeedback({
        ok: false,
        msg: 'Enter a valid PostgreSQL URL (postgresql://user:pass@host:5432/dbname)',
      });
      return;
    }

    setTesting(true);
    const res = await testRealPostgresConnection(rawUrl, sslMode);
    setTesting(false);

    if (!res.ok) {
      setTestFeedback({ ok: false, msg: res.error ?? 'Connection failed.' });
      return;
    }

    const displayName = connName.trim() || res.database || 'PostgreSQL';
    // Clear input immediately so password is never displayed in the UI
    setConnUrl('');
    setConnName('');

    addDatabase({
      id: createId('db'),
      name: displayName,
      host: res.host ?? 'localhost',
      port: res.port ?? 5432,
      database: res.database ?? 'postgres',
      username: res.username ?? 'postgres',
      connectionUrl: rawUrl,
      sslMode,
      status: 'connected',
      latencyMs: res.latencyMs,
      postgresVersion: res.version ?? 'PostgreSQL',
      sizeLabel: res.sizeLabel ?? '—',
      tableCount: res.tableCount ?? 0,
      recordCount: 0,
      readOnly: false,
      isMock: false,
      lastSyncedAt: 'Just now',
    });

    setTestFeedback({
      ok: true,
      msg: `Connected to ${displayName} (${res.latencyMs}ms · ${res.tableCount} tables). Saved to browser storage.`,
    });
    pushToast({ title: `Connected to ${displayName}`, variant: 'success' });
  };

  const handleRetest = async (db: DatabaseConnection) => {
    if (db.isMock || !db.connectionUrl) {
      pushToast({ title: 'Built-in sample database is active', variant: 'info' });
      return;
    }
    setRetestingId(db.id);
    const res = await testRealPostgresConnection(db.connectionUrl, db.sslMode);
    setRetestingId(null);
    if (res.ok) {
      pushToast({
        title: `${db.name} reachable (${res.latencyMs}ms)`,
        description: `${res.tableCount} tables · ${res.sizeLabel}`,
        variant: 'success',
      });
    } else {
      pushToast({ title: 'Connection failed', description: res.error, variant: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      {/* Add Real PostgreSQL Connection */}
      <form
        onSubmit={handleAddConnection}
        className="rounded-xl border border-[#242C3A] bg-[#121722] p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Connect PostgreSQL Database</h2>
          <p className="mt-0.5 text-xs text-[#929BAB]">
            Paste your PostgreSQL URL to test and query your live database. Saved locally in your
            browser (`localStorage`).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={connName}
            onChange={(e) => setConnName(e.target.value)}
            placeholder="Label (e.g. My Postgres DB)"
            className="rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
          <input
            required
            type="password"
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="postgresql://user:password@host:5432/dbname"
            className="sm:col-span-2 rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={sslMode}
            onChange={(e) => setSslMode(e.target.value as SSLMode)}
            className="rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-1.5 text-xs text-[#F5F7FA]"
          >
            <option value="require">SSL: require (Cloud / Neon / Supabase)</option>
            <option value="verify-full">SSL: verify-full</option>
            <option value="disable">SSL: disable (Localhost)</option>
          </select>

          <button
            type="submit"
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {testing ? 'Testing PostgreSQL...' : 'Test & Connect'}
          </button>
        </div>

        {testFeedback && (
          <div
            className={cn(
              'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs',
              testFeedback.ok
                ? 'border-[#32C48D]/30 bg-[#32C48D]/10 text-[#32C48D]'
                : 'border-[#F06B75]/30 bg-[#F06B75]/10 text-[#F06B75]'
            )}
          >
            {testFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{testFeedback.msg}</span>
          </div>
        )}
      </form>

      {/* Saved Connections */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#929BAB]">
          Saved Connections (Local Storage)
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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#F5F7FA]">{db.name}</span>
                    <ConnectionStatus status={db.status} latencyMs={db.latencyMs} />
                    {isCurrent && (
                      <span className="rounded bg-[#8B7CFF]/15 px-2 py-0.5 text-[10px] font-medium text-[#C7C0FF]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#929BAB]">
                    {db.host}:{db.port}/{db.database} · {db.tableCount} tables · {db.sizeLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!db.isMock && (
                  <button
                    type="button"
                    disabled={retestingId === db.id}
                    onClick={() => handleRetest(db)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#242C3A] bg-[#171D29] px-2.5 py-1.5 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
                  >
                    {retestingId === db.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    Test
                  </button>
                )}
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDatabaseId(db.id);
                      pushToast({ title: `Switched to ${db.name}`, variant: 'info' });
                    }}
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

      {/* Guardrails */}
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
              <p className="text-xs font-medium text-[#F5F7FA]">Force Mock Voice Mode</p>
              <p className="text-[11px] text-[#929BAB]">
                Use simulated voice turns instead of your live microphone.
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
