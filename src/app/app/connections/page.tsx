'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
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
import { EmptyState } from '@/components/ui/States';
import { cn, createId } from '@/lib/utils';

export default function ConnectionsPage() {
  const {
    databases,
    activeDatabase,
    setActiveDatabaseId,
    addDatabase,
    removeDatabase,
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
      msg: `Connected to ${displayName} (${res.latencyMs}ms · ${res.tableCount} tables). Saved in localStorage.`,
    });
    pushToast({ title: `Connected to ${displayName}`, variant: 'success' });
  };

  const handleRetest = async (db: DatabaseConnection) => {
    if (!db.connectionUrl) {
      pushToast({
        title: `${db.name} connected via server .env`,
        variant: 'info',
      });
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
      <form
        onSubmit={handleAddConnection}
        className="rounded-xl border border-[#262626] bg-[#111111] p-5 shadow-[0_2px_12px_rgba(9,41,14,0.035)] space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#FFFFFF]">Connect PostgreSQL Database</h2>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Paste your PostgreSQL URL to test and query your live database. Saved locally in your
            browser (`localStorage`).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={connName}
            onChange={(e) => setConnName(e.target.value)}
            placeholder="Label (e.g. Production DB)"
            className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-[#FFFFFF] placeholder-[#71717A] focus:border-[#23784F] focus:ring-2 focus:ring-[#23784F]/15 focus:outline-none"
          />
          <input
            required
            type="password"
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="postgresql://user:password@host:5432/dbname"
            className="sm:col-span-2 rounded-lg border border-[#262626] bg-[#111111] px-3 py-2 font-mono text-xs text-[#FFFFFF] placeholder-[#71717A] focus:border-[#23784F] focus:ring-2 focus:ring-[#23784F]/15 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={sslMode}
            onChange={(e) => setSslMode(e.target.value as SSLMode)}
            className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#23784F] focus:ring-2 focus:ring-[#23784F]/15 focus:outline-none"
          >
            <option value="require">SSL: require (Cloud / Neon / Supabase)</option>
            <option value="verify-full">SSL: verify-full</option>
            <option value="disable">SSL: disable (Localhost)</option>
          </select>

          <button
            type="submit"
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-4 py-2 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#FFFFFF] disabled:opacity-60 transition-colors"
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
                ? 'border-[#67B98B]/45 bg-[#171717] text-[#FFFFFF]'
                : 'border-[#D03839]/35 bg-[#E0ACA7]/20 text-[#D03839]'
            )}
          >
            {testFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#FFFFFF]" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#D03839]" />
            )}
            <span>{testFeedback.msg}</span>
          </div>
        )}
      </form>

      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
          Connected Databases
        </h3>
        {databases.length === 0 ? (
          <EmptyState
            title="No PostgreSQL database connected"
            description="Paste your PostgreSQL URL above to connect."
          />
        ) : (
          databases.map((db) => {
            const isCurrent = db.id === activeDatabase?.id;
            return (
              <div
                key={db.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 shadow-[0_2px_12px_rgba(9,41,14,0.035)] transition-colors',
                  isCurrent ? 'border-[#23784F] bg-[#111111]' : 'border-[#262626] bg-[#111111]'
                )}
              >
                <div className="flex items-center gap-3">
                  <Database className="h-4 w-4 text-[#FFFFFF]" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[#FFFFFF]">{db.name}</span>
                      <ConnectionStatus status={db.status} latencyMs={db.latencyMs} />
                      {isCurrent && (
                        <span className="rounded bg-[#171717] px-2 py-0.5 text-[10px] font-medium text-[#FFFFFF]">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#A1A1AA]">
                      {db.host}:{db.port}/{db.database} · {db.tableCount} tables · {db.sizeLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {db.connectionUrl && (
                    <button
                      type="button"
                      disabled={retestingId === db.id}
                      onClick={() => handleRetest(db)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#262626] bg-[#111111] px-2.5 py-1.5 text-xs text-[#FFFFFF] hover:bg-[#171717] transition-colors"
                    >
                      {retestingId === db.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3 text-[#A1A1AA]" />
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
                      className="rounded-lg border border-[#262626] bg-[#111111] px-3 py-1.5 text-xs text-[#FFFFFF] hover:bg-[#171717] transition-colors"
                    >
                      Use
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeDatabase(db.id)}
                    className="rounded-lg border border-[#262626] bg-[#111111] p-1.5 text-[#A1A1AA] hover:bg-[#E0ACA7]/20 hover:text-[#D03839] transition-colors"
                    aria-label="Remove database"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="rounded-xl border border-[#262626] bg-[#111111] px-5 shadow-[0_2px_12px_rgba(9,41,14,0.035)]">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#FFFFFF]" />
            <div>
              <p className="text-xs font-medium text-[#FFFFFF]">Read-Only Guardrail</p>
              <p className="text-[11px] text-[#A1A1AA]">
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
              securitySettings.readOnlyMode ? 'bg-[#23784F]' : 'bg-[#333333]'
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
      </div>
    </div>
  );
}
