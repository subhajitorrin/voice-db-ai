'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Database,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  Mic,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useApp } from '@/context/app-context';
import { testRealPostgresConnection } from '@/services/database-service';
import { createId } from '@/lib/utils';

const GITHUB_URL = 'https://github.com/subhajitorrin/voice-db-ai';
const DEMO_VIDEO_URL = 'https://pub-54b53270ca084c3cb6121e9adb5858a1.r2.dev/demo2.mp4';

function GitHubIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

const CAPABILITIES = [
  {
    icon: Mic,
    title: 'Sub-Second Voice Engine',
    description:
      'Powered by Silero VAD, Deepgram STT, OpenAI gpt-4o-mini, and local Piper TTS with pre-cached filler audio to mask LLM and database latency.',
    tag: 'LiveKit WebRTC',
  },
  {
    icon: ShieldCheck,
    title: 'AST-Level SQL Guardrails',
    description:
      'Every generated query is parsed into an Abstract Syntax Tree via sqlglot before execution—blocking multi-statement injections and enforcing READ ONLY mode.',
    tag: 'sqlglot',
  },
  {
    icon: ShieldAlert,
    title: 'Human-in-the-Loop Approvals',
    description:
      'DELETE, DROP, and TRUNCATE queries automatically pause, preview up to 25 affected rows, check foreign-key dependents, and wait for explicit UI approval.',
    tag: 'Zero Accidental Loss',
  },
  {
    icon: FileSpreadsheet,
    title: '100k+ Row Pagination & CSV',
    description:
      'Server-side pagination fetches 50-row pages on demand, while constant-memory ReadableStream exports stream up to 100,000 rows in 1,000-row batches.',
    tag: 'Streaming I/O',
  },
  {
    icon: Workflow,
    title: 'Live Schema Visualizer',
    description:
      'Interactive @xyflow/react entity-relationship graph with foreign-key edges, in-memory schema caching (300s TTL), and one-click live refresh.',
    tag: 'Interactive ER',
  },
  {
    icon: Code2,
    title: 'Built-in Monaco SQL IDE',
    description:
      'Inspect generated SQL, tweak queries in a full Monaco Editor, and execute directly against your PostgreSQL or NeonDB instance.',
    tag: 'Developer Ready',
  },
];

const USE_CASES = [
  {
    role: 'Founders & Product Managers',
    quote: '"What were our top 10 products by revenue this month?"',
    detail: 'Get instant answers from production or staging databases without waiting on engineering or writing a single line of SQL.',
  },
  {
    role: 'Data & Operations Teams',
    quote: '"Export all active enterprise accounts from Q4 to CSV."',
    detail: 'Explore live schemas, paginate through tens of thousands of records, and stream 100,000+ row CSV exports in one click.',
  },
  {
    role: 'Software Engineers & DBAs',
    quote: '"Show foreign-key dependents before deleting stale rows."',
    detail: 'Inspect schema relationships visually, test queries in Monaco, and rely on AST-level guardrails to prevent accidental data loss.',
  },
  {
    role: 'Support & Sales Ops',
    quote: '"Look up the latest order status for acme@company.com."',
    detail: 'Query customer and order records hands-free while on a live call with zero context switching.',
  },
];

const TECH_STACK = [
  {
    layer: 'Frontend',
    items: ['Next.js 16 (Turbopack)', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Monaco Editor', '@xyflow/react', 'Recharts'],
  },
  {
    layer: 'Voice & AI Agent',
    items: ['Python 3.11+', 'LiveKit Agents SDK', 'Silero VAD', 'Deepgram STT', 'OpenAI gpt-4o-mini', 'Local Piper TTS', 'LangGraph'],
  },
  {
    layer: 'Database & Safety',
    items: ['PostgreSQL / NeonDB', 'psycopg3 Pool', 'node-postgres (pg)', 'sqlglot AST Parser', 'SET TRANSACTION READ ONLY', 'statement_timeout'],
  },
  {
    layer: 'Infrastructure',
    items: ['Docker', 'Docker Compose', 'LiveKit WebRTC Server', 'Standalone Next.js Build', 'Horizontal Worker Scaling'],
  },
];

export default function HomePage() {
  const router = useRouter();
  const { addDatabase, pushToast } = useApp();
  const [connUrl, setConnUrl] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleQuickConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = connUrl.trim();
    if (!trimmed) {
      window.open(GITHUB_URL, '_blank', 'noopener,noreferrer');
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

  const handleCopyDocker = () => {
    const cmd = `git clone ${GITHUB_URL}.git && cd voice-db-ai && docker compose up --build`;
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#000000] text-[#FFFFFF] selection:bg-[#1A5F3D] selection:text-white">
      {/* Hero + Transparent Navbar Wrapper */}
      <div className="relative flex min-h-screen flex-col overflow-hidden">
        {/* Background Image */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/hero_back2.webp')" }}
        />
        {/* Subtle bottom fade into #000000 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#000000] to-transparent"
        />

        {/* Top Navigation */}
        <header className="relative z-50 mx-auto flex h-16 w-full max-w-6xl items-center justify-between bg-transparent px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <BrandLogo />
            <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#A1A1AA]">
              <a href="#demo" className="hover:text-[#FFFFFF] transition-colors">
                Live Demo
              </a>
              <a href="#capabilities" className="hover:text-[#FFFFFF] transition-colors">
                Capabilities
              </a>
              <a href="#architecture" className="hover:text-[#FFFFFF] transition-colors">
                Architecture
              </a>
              <a href="#use-cases" className="hover:text-[#FFFFFF] transition-colors">
                Use Cases
              </a>
              <a href="#tech-stack" className="hover:text-[#FFFFFF] transition-colors">
                Self-Host
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#111111]/80 px-3 py-2 text-xs font-medium text-[#E4E4E7] backdrop-blur-sm hover:border-[#333333] hover:bg-[#171717] hover:text-white transition-colors"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Star on GitHub</span>
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A5F3D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#23784F] transition-colors"
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </header>

        {/* Hero Content */}
        <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#67B98B]/30 bg-[#0A0A0A]/70 px-3.5 py-1 text-xs font-medium text-[#67B98B] backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Open Source Voice-to-SQL Workspace
              </span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight text-[#FFFFFF] sm:text-5xl lg:text-6xl">
              Your database. Your voice.
              <span className="block text-[#3ECF8E]">Zero SQL bottlenecks.</span>
            </h1>

            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              VoiceDB AI combines a <strong className="text-[#E4E4E7] font-medium">Next.js 16</strong> workspace
              with a <strong className="text-[#E4E4E7] font-medium">Python LiveKit + LangGraph</strong> voice
              agent to query PostgreSQL by voice — with real-time, safe, and scalable access.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href="#demo"
                className="inline-flex items-center gap-2 rounded-full bg-[#3ECF8E] px-6 py-2.5 text-xs font-semibold text-[#052E16] shadow-[0_0_24px_rgba(62,207,142,0.4)] hover:bg-[#52D99C] transition-all"
              >
                <Play className="h-3.5 w-3.5" />
                Watch Live Demo
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#0A0A0A]/80 px-6 py-2.5 text-xs font-medium text-[#FFFFFF] backdrop-blur-sm hover:border-[#333333] hover:bg-[#171717] transition-colors"
              >
                <GitHubIcon className="h-3.5 w-3.5" />
                View Source on GitHub
              </a>
            </div>
          </div>

          {/* Scroll to explore */}
          <a
            href="#demo"
            className="mt-12 inline-flex flex-col items-center gap-1.5 text-[11px] text-[#A1A1AA] hover:text-[#FFFFFF] transition-colors"
          >
            <span>Scroll to explore</span>
            <ChevronDown className="h-4 w-4 text-[#3ECF8E] animate-bounce" />
          </a>
        </section>
      </div>

      <main className="flex-1 bg-[#000000]">
        {/* Quick Connect & Metrics */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <form
              onSubmit={handleQuickConnect}
              className="rounded-2xl border border-[#1F1F1F] bg-[#080808] p-5 text-left space-y-3.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#E4E4E7]">
                  <Database className="h-3.5 w-3.5 text-[#3ECF8E]" />
                  Quick Connect PostgreSQL
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A]">
                  <Lock className="h-3 w-3 text-[#3ECF8E]" />
                  Stored locally in browser
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  value={connUrl}
                  onChange={(e) => setConnUrl(e.target.value)}
                  placeholder="postgresql://user:password@host:5432/dbname"
                  className="flex-1 rounded-lg border border-[#1F1F1F] bg-[#030303] px-3.5 py-2.5 font-mono text-xs text-[#FFFFFF] placeholder-[#52525B] focus:border-[#3ECF8E]/60 focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={connecting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1A5F3D] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#23784F] disabled:opacity-60 transition-colors cursor-pointer"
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#71717A]">
                <span>Direct PostgreSQL or NeonDB connection. Zero auth setup.</span>
                <div className="flex items-center gap-4">
                  <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#E4E4E7] transition-colors">
                    Connections
                  </a>
                  <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#E4E4E7] transition-colors">
                    SQL Editor
                  </a>
                </div>
              </div>
            </form>
          </div>

          {/* Typographic Metrics Strip */}
          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 divide-y divide-[#1F1F1F] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
            {[
              { value: 'Sub-Second', label: 'Voice Latency', sub: 'Silero VAD + Piper TTS' },
              { value: '100% AST', label: 'SQL Guardrails', sub: 'sqlglot + Read-Only' },
              { value: '100k+ Rows', label: 'Streaming Export', sub: 'Server Paging & CSV' },
              { value: '1 Command', label: 'Self-Hostable', sub: 'Docker Compose' },
            ].map((stat) => (
              <div key={stat.label} className="px-6 py-4 text-center">
                <div className="text-xl font-semibold tracking-tight text-[#FFFFFF]">{stat.value}</div>
                <div className="mt-1 text-xs font-medium text-[#3ECF8E]">{stat.label}</div>
                <div className="mt-0.5 text-[11px] text-[#71717A]">{stat.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Demo Video */}
        <section id="demo" className="py-20 sm:py-28">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="mb-10 flex flex-col items-center text-center space-y-2.5">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                Live Walkthrough
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-4xl">
                See VoiceDB AI in action
              </h2>
              <p className="max-w-lg text-xs sm:text-sm text-[#A1A1AA]">
                Real-time voice querying, interactive schema graphs, AST-guarded execution, and streaming CSV exports.
              </p>
            </div>

            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-3xl bg-[#3ECF8E]/5 blur-2xl"
              />
              <div className="relative overflow-hidden rounded-2xl border border-[#1F1F1F] bg-[#080808] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
                <div className="flex items-center justify-between border-b border-[#1F1F1F] bg-[#050505] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#262626]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#262626]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#262626]" />
                  </div>
                  <span className="font-mono text-[11px] text-[#71717A]">voicedb-ai — demo.mp4</span>
                  <span className="font-mono text-[10px] text-[#3ECF8E]">1080p</span>
                </div>
                <div className="relative aspect-video w-full bg-[#000000]">
                  <video
                    src={DEMO_VIDEO_URL}
                    controls
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-contain"
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities — Hairline Bento Grid */}
        <section id="capabilities" className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 max-w-2xl space-y-2.5">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                Capabilities
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-4xl">
                Engineered for speed, safety, and scale
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Not a fragile text-to-SQL wrapper. Built with WebRTC audio, deterministic AST parsing,
                and constant-memory data streaming.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[#1F1F1F] bg-[#1F1F1F] md:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="bg-[#060606] p-6 sm:p-7 hover:bg-[#0B0B0B] transition-colors"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <Icon className="h-4 w-4 text-[#3ECF8E]" />
                      <span className="font-mono text-[10px] text-[#71717A]">{cap.tag}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">{cap.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">{cap.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* System Architecture — 3-Plane Pipeline */}
        <section id="architecture" className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 max-w-2xl space-y-2.5">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                System Architecture
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-4xl">
                Dual-plane voice &amp; data pipeline
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Voice streams over LiveKit WebRTC for sub-second latency, while large result sets paginate
                and stream directly over Next.js API routes.
              </p>
            </div>

            <div className="grid gap-px overflow-hidden rounded-2xl border border-[#1F1F1F] bg-[#1F1F1F] lg:grid-cols-3">
              {/* Plane 1 */}
              <div className="bg-[#060606] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#71717A]">01 / CLIENT &amp; WEBRTC</span>
                  <Layers className="h-4 w-4 text-[#71717A]" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">Next.js 16 Workspace</h3>
                  <p className="mt-1 text-xs text-[#71717A]">Browser UI &amp; LiveKit Data Channel</p>
                </div>
                <ul className="space-y-2.5 text-xs text-[#A1A1AA]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>WebRTC Audio + Data Channel via LiveKit Client</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>Initial query previews capped at 100 rows for instant voice response</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>Interactive @xyflow/react Schema Graph &amp; Monaco SQL IDE</span>
                  </li>
                </ul>
              </div>

              {/* Plane 2 */}
              <div className="bg-[#090D0B] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#3ECF8E]">02 / VOICE &amp; AI WORKER</span>
                  <Cpu className="h-4 w-4 text-[#3ECF8E]" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">Python LiveKit + LangGraph</h3>
                  <p className="mt-1 text-xs text-[#71717A]">Reasoning, STT/TTS &amp; AST Guardrails</p>
                </div>
                <ul className="space-y-2.5 text-xs text-[#A1A1AA]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>Silero VAD + Deepgram STT → OpenAI gpt-4o-mini → Local Piper TTS</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>sqlglot AST Guardrails block multi-statement injections &amp; GRANTs</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>psycopg3 Connection Pool with statement_timeout protection</span>
                  </li>
                </ul>
              </div>

              {/* Plane 3 */}
              <div className="bg-[#060606] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#71717A]">03 / DATA &amp; STREAMING</span>
                  <Database className="h-4 w-4 text-[#71717A]" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">PostgreSQL / NeonDB</h3>
                  <p className="mt-1 text-xs text-[#71717A]">Paginated Queries &amp; Streaming CSV</p>
                </div>
                <ul className="space-y-2.5 text-xs text-[#A1A1AA]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>/api/db/query-page fetches 50-row pages on demand (100k+ rows)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>/api/db/export-csv streams 1,000-row batches via ReadableStream</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[#3ECF8E] shrink-0" />
                    <span>300s TTL in-memory schema cache with auto-invalidation on DDL</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Use Cases — Hairline 2x2 Grid */}
        <section id="use-cases" className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 max-w-2xl space-y-2.5">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                Use Cases
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-4xl">
                Built for every team touching data
              </h2>
            </div>

            <div className="grid gap-px overflow-hidden rounded-2xl border border-[#1F1F1F] bg-[#1F1F1F] sm:grid-cols-2">
              {USE_CASES.map((item) => (
                <div
                  key={item.role}
                  className="bg-[#060606] p-6 sm:p-8 space-y-3 hover:bg-[#0B0B0B] transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-[#3ECF8E]">
                    <Users className="h-3.5 w-3.5" />
                    {item.role}
                  </div>
                  <p className="font-mono text-xs text-[#E4E4E7] bg-[#020202] border border-[#1A1A1A] rounded-lg px-3.5 py-2.5">
                    {item.quote}
                  </p>
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tech Stack & Self-Hosting */}
        <section id="tech-stack" className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
              {/* Tech Stack */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                    Tech Stack
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-3xl">
                    Open-source from top to bottom
                  </h2>
                </div>

                <div className="divide-y divide-[#1F1F1F] rounded-2xl border border-[#1F1F1F] bg-[#060606]">
                  {TECH_STACK.map((group) => (
                    <div key={group.layer} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="w-36 shrink-0 text-xs font-medium text-[#FFFFFF]">
                        {group.layer}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {group.items.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-md border border-[#1F1F1F] bg-[#0C0C0C] px-2 py-0.5 font-mono text-[11px] text-[#A1A1AA]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Start Docker */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#3ECF8E]">
                    Self-Host in 60 Seconds
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-3xl">
                    Deploy with Docker Compose
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    No Node.js, Python, or LiveKit installation required—only Docker.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#1F1F1F] bg-[#060606] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#1F1F1F] bg-[#0A0A0A] px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                      <Terminal className="h-3.5 w-3.5 text-[#3ECF8E]" />
                      bash
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyDocker}
                      className="inline-flex items-center gap-1 rounded-md border border-[#1F1F1F] bg-[#111111] px-2.5 py-1 text-[11px] text-[#E4E4E7] hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="h-3 w-3 text-[#3ECF8E]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-[#E4E4E7]">
                    <code>{`git clone ${GITHUB_URL}.git
cd voice-db-ai
# Add OPENAI_API_KEY and DEEPGRAM_API_KEY to .env
docker compose up --build`}</code>
                  </pre>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#1A5F3D] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#23784F] transition-colors"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Explore Repository
                  </a>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#1F1F1F] bg-[#080808] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#111111] transition-colors"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#3ECF8E]" />
                    Launch Workspace
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#141414] bg-[#000000] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="text-xs text-[#71717A]">
              Open-source real-time voice-to-SQL for PostgreSQL.
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#A1A1AA]">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#FFFFFF] transition-colors"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              GitHub
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              Workspace
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              Connections
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              SQL Editor
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
