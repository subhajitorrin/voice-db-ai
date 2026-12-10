'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Database, Loader2, Mic, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useApp } from '@/context/app-context';
import { testPostgresConnection } from '@/services/database-service';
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

    let host = 'localhost';
    let port = 5432;
    let database = 'postgres';
    let username = 'postgres';

    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname) host = parsed.hostname;
      if (parsed.port) port = Number(parsed.port) || 5432;
      if (parsed.pathname.length > 1) database = parsed.pathname.slice(1);
      if (parsed.username) username = decodeURIComponent(parsed.username);
    } catch {
      setError('Enter a valid PostgreSQL URL, e.g. postgresql://user:pass@host:5432/dbname');
      return;
    }

    setConnecting(true);
    const res = await testPostgresConnection({
      host,
      port,
      database,
      username,
      sslMode: 'require',
    });
    setConnecting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not connect to PostgreSQL.');
      return;
    }

    setConnUrl('');
    addDatabase({
      id: createId('db'),
      name: database,
      host,
      port,
      database,
      username,
      sslMode: 'require',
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
    pushToast({ title: `Connected to ${database}`, variant: 'success' });
    router.push('/app');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#090B10] text-[#F5F7FA] bg-subtle-grid">
      <header className="flex h-16 items-center justify-between border-b border-[#242C3A] px-6">
        <BrandLogo />
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors"
        >
          Open Workspace
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-2xl text-center space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3 py-1 text-xs font-medium text-[#C7C0FF]">
              <Mic className="h-3.5 w-3.5 text-[#8B7CFF]" />
              VoiceDB AI · Minimal MVP
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-[#F5F7FA] sm:text-5xl">
              Your database. Your voice. Your intelligence.
            </h1>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#929BAB] sm:text-base">
              Connect PostgreSQL and explore, query, and export your data through natural voice and
              AI conversations.
            </p>
          </div>

          {/* Quick Connect Card */}
          <form
            onSubmit={handleQuickConnect}
            className="rounded-2xl border border-[#242C3A] bg-[#121722] p-5 text-left shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F7FA]">
                <Database className="h-3.5 w-3.5 text-[#8B7CFF]" />
                Connect PostgreSQL URL (optional)
              </span>
              <span className="inline-flex items-center gap-1 text-[#32C48D]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Credentials never exposed
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                value={connUrl}
                onChange={(e) => setConnUrl(e.target.value)}
                placeholder="postgresql://user:password@host:5432/acme_commerce"
                className="flex-1 rounded-lg border border-[#242C3A] bg-[#0D1017] px-3.5 py-2.5 font-mono text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:border-[#8B7CFF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B7CFF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60 transition-colors"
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
                    Try Acme Demo
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {error && <p className="text-xs text-[#F06B75]">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#929BAB]">
              <span>Includes Acme Commerce sample PostgreSQL dataset in INR (₹).</span>
              <div className="flex items-center gap-4">
                <Link href="/app/sql-editor" className="hover:text-[#F5F7FA]">SQL Editor</Link>
                <Link href="/app/schema" className="hover:text-[#F5F7FA]">Schema</Link>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
