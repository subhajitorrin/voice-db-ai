'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Database, Loader2, Mic, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useApp } from '@/context/app-context';
import { testRealPostgresConnection } from '@/services/database-service';
import { createId } from '@/lib/utils';

export default function HomePage() {
  const router = useRouter();
  const { addDatabase, pushToast } = useApp();
  const [connUrl, setConnUrl] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleQuickConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = connUrl.trim();
    if (!trimmed) {
      router.push('/app');
      return;
    }

    if (!trimmed.startsWith('postgres://') && !trimmed.startsWith('postgresql://')) {
      setError('Enter a valid PostgreSQL URL, e.g. postgresql://user:pass@host:5432/dbname');
      return;
    }

    setConnecting(true);
    const res = await testRealPostgresConnection(trimmed);
    setConnecting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not connect to PostgreSQL.');
      return;
    }

    setConnUrl('');
    addDatabase({
      id: createId('db'),
      name: res.database ?? 'PostgreSQL',
      host: res.host ?? 'localhost',
      port: res.port ?? 5432,
      database: res.database ?? 'postgres',
      username: res.username ?? 'postgres',
      connectionUrl: trimmed,
      sslMode: 'require',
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
    pushToast({ title: `Connected to ${res.database}`, variant: 'success' });
    router.push('/app');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#000000] text-[#FFFFFF] bg-subtle-grid">
      <header className="flex h-16 items-center justify-between border-b border-[#262626] bg-[#0A0A0A]/90 px-6 backdrop-blur-sm">
        <BrandLogo />
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#FFFFFF] transition-colors"
        >
          Open Workspace
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-2xl text-center space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#67B98B]/45 bg-[#171717] px-3 py-1 text-xs font-medium text-[#FFFFFF]">
              <Mic className="h-3.5 w-3.5 text-[#FFFFFF]" />
              VoiceDB AI
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-[#FFFFFF] sm:text-5xl">
              Your database. Your voice. Your intelligence.
            </h1>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Connect PostgreSQL and explore, query, and export your data through natural voice and
              AI conversations.
            </p>
          </div>

          <form
            onSubmit={handleQuickConnect}
            className="rounded-2xl border border-[#262626] bg-[#111111] p-5 text-left shadow-[0_4px_20px_rgba(9,41,14,0.04)] space-y-4"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#FFFFFF]">
                <Database className="h-3.5 w-3.5 text-[#FFFFFF]" />
                Connect PostgreSQL URL
              </span>
              <span className="inline-flex items-center gap-1 text-[#FFFFFF]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Stored locally in browser
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="password"
                value={connUrl}
                onChange={(e) => setConnUrl(e.target.value)}
                placeholder="postgresql://user:password@host:5432/dbname"
                className="flex-1 rounded-lg border border-[#262626] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-[#FFFFFF] placeholder-[#71717A] focus:border-[#23784F] focus:ring-2 focus:ring-[#23784F]/15 focus:outline-none"
              />
              <button
                type="submit"
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1A5F3D] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#23784F] active:bg-[#FFFFFF] disabled:opacity-60 transition-colors"
              >
                {connecting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Connecting...
                  </>
                ) : connUrl.trim() ? (
                  <>
                    Connect &amp; Launch
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {error && <p className="text-xs text-[#D03839]">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#A1A1AA]">
              <span>Connects directly to your PostgreSQL URL with zero auth setup.</span>
              <div className="flex items-center gap-4">
                <Link href="/app/connections" className="hover:text-[#FFFFFF] transition-colors">Connections</Link>
                <Link href="/app/sql-editor" className="hover:text-[#FFFFFF] transition-colors">SQL Editor</Link>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
