'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  Table2,
  XCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ACME_SCHEMA_TABLES } from '@/data/acme-commerce';
import { testPostgresConnection } from '@/services/database-service';
import { useApp } from '@/context/app-context';
import type { SSLMode } from '@/types';
import { cn, formatNumber } from '@/lib/utils';

const TOTAL_STEPS = 6;

const DISCOVERY_PHASES = [
  'Reading information_schema.tables & pg_catalog',
  'Mapping primary keys and foreign key constraints',
  'Profiling B-tree indexes & column cardinality',
  'Building semantic context graph for Voice AI',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { addDatabase, pushToast } = useApp();

  const [step, setStep] = useState(1);
  const [inputMode, setInputMode] = useState<'fields' | 'url'>('fields');

  // Connection form state (password cleared upon submit so never exposed)
  const [connName, setConnName] = useState('Acme Commerce Production');
  const [host, setHost] = useState('pg-prod-in-south-1.acme.internal');
  const [port, setPort] = useState('5432');
  const [database, setDatabase] = useState('acme_commerce_prod');
  const [username, setUsername] = useState('voicedb_reader');
  const [password, setPassword] = useState('••••••••••••••••');
  const [showPass, setShowPass] = useState(false);
  const [connectionUrl, setConnectionUrl] = useState(
    'postgresql://voicedb_reader:secret@pg-prod-in-south-1.acme.internal:5432/acme_commerce_prod?sslmode=verify-full'
  );
  const [sslMode, setSslMode] = useState<SSLMode>('verify-full');

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    version?: string;
    error?: string;
  } | null>(null);

  const [discoveryIdx, setDiscoveryIdx] = useState(0);
  const [selectedPreviewTable, setSelectedPreviewTable] = useState(ACME_SCHEMA_TABLES[0].name);
  const [firstPrompt, setFirstPrompt] = useState(
    'Show me the top 10 customers by total revenue this month.'
  );

  // Parse connection URL into fields when toggled
  const handleUrlParse = (raw: string) => {
    setConnectionUrl(raw);
    try {
      const parsed = new URL(raw);
      if (parsed.hostname) setHost(parsed.hostname);
      if (parsed.port) setPort(parsed.port);
      if (parsed.pathname && parsed.pathname.length > 1) setDatabase(parsed.pathname.slice(1));
      if (parsed.username) setUsername(decodeURIComponent(parsed.username));
      const ssl = parsed.searchParams.get('sslmode') as SSLMode | null;
      if (ssl && ['disable', 'require', 'verify-ca', 'verify-full'].includes(ssl)) {
        setSslMode(ssl);
      }
    } catch {
      // Ignore partial URL edits
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testPostgresConnection({
      host,
      port: Number(port) || 5432,
      database,
      username,
      sslMode,
    });
    setTesting(false);
    setTestResult(res);
  };

  const handleSubmitConnection = async () => {
    setTesting(true);
    const res = await testPostgresConnection({
      host,
      port: Number(port) || 5432,
      database,
      username,
      sslMode,
    });
    setTesting(false);
    setTestResult(res);
    if (!res.ok) return;

    // Immediately clear raw password from state so credentials are never exposed in UI
    setPassword('');
    setConnectionUrl('');

    addDatabase({
      id: `db-${Date.now()}`,
      name: connName.trim() || database,
      host,
      port: Number(port) || 5432,
      database,
      username,
      sslMode,
      status: 'mock',
      latencyMs: res.latencyMs,
      postgresVersion: 'PostgreSQL 16.4',
      sizeLabel: '2.4 GB',
      tableCount: 24,
      recordCount: 128450,
      readOnly: true,
      isMock: true,
      lastSyncedAt: 'Just now',
    });

    setStep(3);
  };

  // Discovery timer for Step 4
  useEffect(() => {
    if (step !== 4) return;
    const interval = setInterval(() => {
      setDiscoveryIdx((prev) => {
        if (prev >= DISCOVERY_PHASES.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => clearInterval(interval);
  }, [step]);

  useEffect(() => {
    if (step === 4 && discoveryIdx >= DISCOVERY_PHASES.length) {
      const t = setTimeout(() => setStep(5), 550);
      return () => clearTimeout(t);
    }
  }, [step, discoveryIdx]);

  const previewTable =
    ACME_SCHEMA_TABLES.find((t) => t.name === selectedPreviewTable) ?? ACME_SCHEMA_TABLES[0];

  const handleStartAssistant = () => {
    pushToast({
      title: 'Onboarding complete',
      description: 'Launching VoiceDB AI Assistant with Acme Commerce context.',
      variant: 'success',
    });
    router.push(`/app/assistant?prompt=${encodeURIComponent(firstPrompt)}`);
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F5F7FA] flex flex-col">
      {/* Top Bar */}
      <header className="flex h-16 items-center justify-between border-b border-[#242C3A] px-6">
        <Link href="/">
          <BrandLogo />
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => {
              const s = i + 1;
              return (
                <div
                  key={s}
                  className={cn(
                    'h-1.5 w-7 rounded-full transition-colors',
                    s < step
                      ? 'bg-[#32C48D]'
                      : s === step
                      ? 'bg-[#8B7CFF]'
                      : 'bg-[#242C3A]'
                  )}
                />
              );
            })}
          </div>
          <span className="text-xs font-mono text-[#929BAB]">
            Step {step} of {TOTAL_STEPS}
          </span>
          <Link
            href="/app"
            className="ml-2 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
          >
            Skip to app
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-3xl">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-8 sm:p-10"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3 py-1 text-xs font-medium text-[#8B7CFF]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Welcome to VoiceDB AI
                </div>
                <h1 className="mt-5 text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F7FA]">
                  Talk to your PostgreSQL database in under a minute.
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[#929BAB]">
                  We&apos;ll connect your PostgreSQL instance over TLS, index your tables and
                  foreign-key relationships without storing raw rows, and launch your Voice AI
                  workspace.
                </p>

                <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      icon: ShieldCheck,
                      title: 'Zero-credential exposure',
                      desc: 'Passwords are encrypted at rest and never displayed after submission.',
                    },
                    {
                      icon: Table2,
                      title: 'Schema-aware SQL',
                      desc: 'Understands joins, enums, and INR metrics automatically.',
                    },
                    {
                      icon: Mic,
                      title: 'Voice-first control',
                      desc: 'Ask complex analytical questions hands-free with safe guardrails.',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="rounded-xl border border-[#242C3A] bg-[#0D1017] p-4"
                      >
                        <Icon className="h-4 w-4 text-[#8B7CFF]" />
                        <h3 className="mt-2.5 text-xs font-semibold text-[#F5F7FA]">{item.title}</h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#929BAB]">
                          {item.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-8 flex items-center justify-between">
                  <span className="text-xs text-[#929BAB]">
                    No live Postgres handy? Keep the prefilled Acme Commerce sample settings.
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors"
                  >
                    Connect database
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F5F7FA]">
                      Connect your PostgreSQL database
                    </h2>
                    <p className="mt-1 text-xs text-[#929BAB]">
                      Credentials are validated via TLS handshake and never shown again in plaintext.
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-[#242C3A] bg-[#0D1017] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setInputMode('fields')}
                      className={cn(
                        'rounded-md px-3 py-1 font-medium transition-colors',
                        inputMode === 'fields'
                          ? 'bg-[#171D29] text-[#F5F7FA]'
                          : 'text-[#929BAB] hover:text-[#F5F7FA]'
                      )}
                    >
                      Parameters
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode('url')}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                        inputMode === 'url'
                          ? 'bg-[#171D29] text-[#F5F7FA]'
                          : 'text-[#929BAB] hover:text-[#F5F7FA]'
                      )}
                    >
                      <Link2 className="h-3 w-3" />
                      Connection URL
                    </button>
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#D1D7E2]">Connection name</label>
                    <input
                      value={connName}
                      onChange={(e) => setConnName(e.target.value)}
                      placeholder="e.g. Acme Commerce Production"
                      className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                    />
                  </div>

                  {inputMode === 'url' ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#D1D7E2]">
                        PostgreSQL Connection URI
                      </label>
                      <input
                        value={connectionUrl}
                        onChange={(e) => handleUrlParse(e.target.value)}
                        placeholder="postgresql://user:password@host:5432/database?sslmode=require"
                        className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#929BAB]">
                        Automatically extracts host, port, database, username, and SSL mode.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">Database host</label>
                          <input
                            value={host}
                            onChange={(e) => setHost(e.target.value)}
                            className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">Port</label>
                          <input
                            value={port}
                            onChange={(e) => setPort(e.target.value)}
                            className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">Database name</label>
                          <input
                            value={database}
                            onChange={(e) => setDatabase(e.target.value)}
                            className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">SSL mode</label>
                          <select
                            value={sslMode}
                            onChange={(e) => setSslMode(e.target.value as SSLMode)}
                            className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                          >
                            <option value="verify-full">verify-full (Recommended)</option>
                            <option value="verify-ca">verify-ca</option>
                            <option value="require">require</option>
                            <option value="disable">disable</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">Username</label>
                          <input
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#D1D7E2]">Password</label>
                          <div className="relative">
                            <input
                              type={showPass ? 'text' : 'password'}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] py-2 pl-3 pr-9 font-mono text-xs text-[#F5F7FA] focus:border-[#8B7CFF] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPass((s) => !s)}
                              className="absolute right-2.5 top-2 text-[#929BAB] hover:text-[#F5F7FA]"
                              aria-label="Toggle password visibility"
                            >
                              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {testResult && (
                    <div
                      className={cn(
                        'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs',
                        testResult.ok
                          ? 'border-[#32C48D]/30 bg-[#32C48D]/10 text-[#32C48D]'
                          : 'border-[#F06B75]/30 bg-[#F06B75]/10 text-[#F06B75]'
                      )}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-medium">
                          {testResult.ok
                            ? `Connection verified (${testResult.latencyMs}ms · ${testResult.version})`
                            : 'Connection failed'}
                        </p>
                        {testResult.error && (
                          <p className="mt-0.5 font-mono text-[11px]">{testResult.error}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#242C3A] pt-5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={testing}
                      onClick={handleTestConnection}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#242C3A] bg-[#171D29] px-4 py-2 text-xs font-medium text-[#F5F7FA] hover:border-[#344054] disabled:opacity-60"
                    >
                      {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Test connection
                    </button>
                    <button
                      type="button"
                      disabled={testing}
                      onClick={handleSubmitConnection}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-60"
                    >
                      Save &amp; continue
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-8 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#32C48D]/30 bg-[#32C48D]/15 text-[#32C48D]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-semibold text-[#F5F7FA]">
                  PostgreSQL connection established
                </h2>
                <p className="mt-1.5 text-xs text-[#929BAB]">
                  Credentials sealed and stored in encrypted vault. No secrets are displayed in the UI.
                </p>

                <div className="mx-auto mt-6 max-w-md rounded-xl border border-[#242C3A] bg-[#0D1017] p-4 text-left text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#929BAB]">Connection</span>
                    <span className="font-medium text-[#F5F7FA]">{connName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#929BAB]">Host</span>
                    <span className="font-mono text-[#F5F7FA]">{host}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#929BAB]">Database</span>
                    <span className="font-mono text-[#F5F7FA]">{database}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#929BAB]">Credentials</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[#32C48D]">
                      <KeyRound className="h-3 w-3" /> Encrypted · Hidden
                    </span>
                  </div>
                </div>

                <div className="mt-7 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscoveryIdx(0);
                      setStep(4);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5]"
                  >
                    Discover database schema
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-8"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 text-[#8B7CFF]">
                    <Database className="h-5 w-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#F5F7FA]">
                      Discovering database schema...
                    </h2>
                    <p className="text-xs text-[#929BAB]">
                      Inspecting tables, foreign keys, and statistical cardinality in {database}.
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  {DISCOVERY_PHASES.map((label, idx) => {
                    const done = idx < discoveryIdx;
                    const active = idx === discoveryIdx;
                    return (
                      <div
                        key={label}
                        className={cn(
                          'flex items-center justify-between rounded-lg border px-4 py-3 text-xs transition-colors',
                          done
                            ? 'border-[#32C48D]/25 bg-[#32C48D]/5 text-[#F5F7FA]'
                            : active
                            ? 'border-[#8B7CFF]/40 bg-[#171D29] text-[#F5F7FA]'
                            : 'border-[#242C3A] bg-[#0D1017] text-[#6E788B]'
                        )}
                      >
                        <span>{label}</span>
                        {done ? (
                          <Check className="h-4 w-4 text-[#32C48D]" />
                        ) : active ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#8B7CFF]" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-[#242C3A]" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div
                key="step-5"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F5F7FA]">
                      Discovered 10 core tables &amp; 8 relationships
                    </h2>
                    <p className="mt-1 text-xs text-[#929BAB]">
                      Review the indexed tables and foreign keys VoiceDB AI will use to write SQL.
                    </p>
                  </div>
                  <span className="rounded-full border border-[#32C48D]/30 bg-[#32C48D]/10 px-3 py-1 text-xs font-medium text-[#32C48D]">
                    128,450 total records
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-1 rounded-xl border border-[#242C3A] bg-[#0D1017] p-2 max-h-64 overflow-y-auto">
                    {ACME_SCHEMA_TABLES.map((t) => (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() => setSelectedPreviewTable(t.name)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                          t.name === previewTable.name
                            ? 'bg-[#171D29] text-[#F5F7FA] border border-[#242C3A]'
                            : 'text-[#929BAB] hover:bg-[#171D29]/50 hover:text-[#F5F7FA]'
                        )}
                      >
                        <span className="font-mono">{t.name}</span>
                        <span className="text-[10px] text-[#6E788B]">
                          {formatNumber(t.rowCount)}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="md:col-span-2 rounded-xl border border-[#242C3A] bg-[#0D1017] p-4">
                    <div className="flex items-center justify-between border-b border-[#242C3A] pb-3">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#F5F7FA]">
                          public.{previewTable.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#929BAB]">
                          {previewTable.description}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#8B7CFF]">
                        {previewTable.columns.length} cols
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {previewTable.columns.map((col) => (
                        <div
                          key={col.name}
                          className="flex items-center justify-between rounded-md bg-[#121722] px-3 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[#F5F7FA]">{col.name}</span>
                            {col.isPrimaryKey && (
                              <span className="rounded bg-[#8B7CFF]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#8B7CFF]">
                                PK
                              </span>
                            )}
                            {col.isForeignKey && (
                              <span className="rounded bg-[#32C48D]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#32C48D]">
                                FK → {col.references?.table}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-[#929BAB]">{col.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5]"
                  >
                    Continue to AI Assistant
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 6 && (
              <motion.div
                key="step-6"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-[#242C3A] bg-[#121722] p-8"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[#32C48D]/30 bg-[#32C48D]/10 px-3 py-1 text-xs font-medium text-[#32C48D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ready to query
                </div>
                <h2 className="mt-4 text-2xl font-semibold text-[#F5F7FA]">
                  Start your first AI conversation
                </h2>
                <p className="mt-1.5 text-xs text-[#929BAB]">
                  Pick a starter question or ask anything in natural language or voice.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    'Show me the top 10 customers by total revenue this month.',
                    'Which products are running low on stock?',
                    'Compare monthly sales across 2026.',
                    'Explain my database structure and relationships.',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setFirstPrompt(prompt)}
                      className={cn(
                        'rounded-xl border p-3.5 text-left text-xs transition-colors',
                        firstPrompt === prompt
                          ? 'border-[#8B7CFF] bg-[#8B7CFF]/10 text-[#F5F7FA]'
                          : 'border-[#242C3A] bg-[#0D1017] text-[#929BAB] hover:text-[#F5F7FA]'
                      )}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <div className="mt-7 flex items-center justify-between">
                  <Link href="/app" className="text-xs text-[#929BAB] hover:text-[#F5F7FA]">
                    Go to overview dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleStartAssistant}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#7968F5]"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Launch Voice AI Assistant
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
