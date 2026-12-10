'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Database,
  Download,
  Lock,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ProductPreview } from '@/components/marketing/ProductPreview';
import { cn, formatINR } from '@/lib/utils';

const FAQS = [
  {
    q: 'Does VoiceDB AI store my PostgreSQL rows?',
    a: 'No. VoiceDB AI indexes only table names, column types, and foreign-key relationships to generate accurate SQL. Query results stream directly to your browser and are never used to train external models.',
  },
  {
    q: 'How do you prevent destructive voice commands like DELETE or DROP?',
    a: 'Every connection supports Read-Only Mode at the database role and UI layer. When write access is enabled, mutations pause for an explicit human confirmation dialog showing the exact SQL and affected rows.',
  },
  {
    q: 'Can I use VoiceDB AI without configuring LiveKit credentials?',
    a: 'Yes. VoiceDB AI ships with a built-in Mock Voice Engine and optional browser Speech API support so teams can test voice workflows, waveforms, and SQL generation immediately.',
  },
  {
    q: 'Which export formats and PostgreSQL versions are supported?',
    a: 'VoiceDB AI supports PostgreSQL 12 through 17 (including RDS, Cloud SQL, Supabase, and Neon) with one-click exports to CSV, Excel (XLSX), and JSON.',
  },
];

export default function MarketingLandingPage() {
  const [annual, setAnnual] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F5F7FA]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#242C3A] bg-[#090B10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#929BAB]">
            <a href="#product" className="hover:text-[#F5F7FA] transition-colors">Product</a>
            <a href="#features" className="hover:text-[#F5F7FA] transition-colors">Features</a>
            <a href="#security" className="hover:text-[#F5F7FA] transition-colors">Security</a>
            <a href="#pricing" className="hover:text-[#F5F7FA] transition-colors">Pricing</a>
            <a href="#documentation" className="hover:text-[#F5F7FA] transition-colors">Documentation</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#929BAB] hover:text-[#F5F7FA] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#242C3A] bg-subtle-grid py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3.5 py-1 text-xs font-medium text-[#C7C0FF]">
              <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
              Talk to your database. Understand everything. Take action.
            </div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-[#F5F7FA] sm:text-6xl">
              Your database. Your voice. Your intelligence.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#929BAB] sm:text-lg">
              Connect PostgreSQL and explore, analyze and manage your data through natural
              conversations with AI.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-[#8B7CFF] px-6 py-3 text-sm font-medium text-white hover:bg-[#7968F5] transition-colors"
              >
                Start for free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/app/assistant"
                className="inline-flex items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] px-6 py-3 text-sm font-medium text-[#F5F7FA] hover:border-[#344054] hover:bg-[#171D29] transition-colors"
              >
                <Play className="h-4 w-4 text-[#8B7CFF]" />
                Explore live demo
              </Link>
            </div>
          </div>

          {/* Interactive Product Preview */}
          <div id="product" className="mt-14">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* 1. How it works */}
      <section className="border-b border-[#242C3A] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B7CFF]">
              How it works
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              From connection string to voice intelligence in 60 seconds.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                step: '01',
                icon: Database,
                title: 'Connect PostgreSQL',
                desc: 'Paste a connection URL or host credentials over TLS. VoiceDB AI maps your tables, foreign keys, and indexes automatically.',
              },
              {
                step: '02',
                icon: Mic,
                title: 'Speak or type naturally',
                desc: 'Ask complex business questions in plain English. Interrupt, follow up, or switch seamlessly to the Monaco SQL Editor.',
              },
              {
                step: '03',
                icon: BarChart3,
                title: 'Visualize & export safely',
                desc: 'Inspect generated SQL, verify mutations before execution, chart results instantly, and export to CSV, Excel, or JSON.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#242C3A] bg-[#121722] p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#242C3A] bg-[#171D29] text-[#8B7CFF]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-xs text-[#6E788B]">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#F5F7FA]">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#929BAB]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Core Features */}
      <section id="features" className="border-b border-[#242C3A] py-20 bg-[#0D1017]/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B7CFF]">
              Core capabilities
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Built for engineering precision and executive speed.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Mic,
                title: 'Hands-free Voice Orb',
                desc: 'Real-time waveform, live transcription, barge-in interruptions, and neural voice responses.',
              },
              {
                icon: Code2,
                title: 'Monaco SQL Workbench',
                desc: 'Syntax highlighting, schema tree autocomplete, query explanation, and instant formatting.',
              },
              {
                icon: Terminal,
                title: 'Interactive ER Diagrams',
                desc: 'Explore primary keys, foreign keys, indexes, and sample rows across your entire schema.',
              },
              {
                icon: BarChart3,
                title: 'Natural Language Charts',
                desc: 'Generate revenue, cohort, and inventory charts on demand with one-click trend analysis.',
              },
              {
                icon: Download,
                title: 'Multi-Format Exports',
                desc: 'Download any query result or dashboard dataset directly in CSV, Excel, or JSON.',
              },
              {
                icon: Zap,
                title: 'AI Health & Diagnostics',
                desc: 'Surface low-stock alerts, slow query patterns, and cache hit diagnostics automatically.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-[#242C3A] bg-[#121722] p-5 hover:border-[#344054] transition-colors"
                >
                  <Icon className="h-4 w-4 text-[#8B7CFF]" />
                  <h3 className="mt-3 text-sm font-semibold text-[#F5F7FA]">{feat.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#929BAB]">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3, 4, 5. Deep-Dive Showcase (Voice + SQL + Analytics) */}
      <section className="border-b border-[#242C3A] py-20">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6">
          {/* 3. Voice-powered interaction */}
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 rounded-2xl border border-[#242C3A] bg-[#121722] p-8">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8B7CFF]">
                01 · Voice-powered database interaction
              </span>
              <h3 className="mt-2 text-2xl font-semibold text-[#F5F7FA]">
                Conversations that understand your schema.
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-[#929BAB]">
                Unlike generic chatbots, VoiceDB AI tracks listening, processing, speaking, and
                interruption states—speaking concise summaries aloud while presenting verifiable SQL
                and tables on screen.
              </p>
              <Link
                href="/app/assistant"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B7CFF] hover:underline"
              >
                Open AI Voice Assistant <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-xl border border-[#242C3A] bg-[#090B10] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#929BAB]">
                <span>Voice State: Speaking</span>
                <span className="font-mono text-[#32C48D]">00:04</span>
              </div>
              <div className="rounded-lg border border-[#242C3A] bg-[#121722] p-3 text-xs text-[#F5F7FA]">
                &ldquo;Top 3 customers generated ₹3,62,900 this month. Would you like me to export
                their order history to CSV?&rdquo;
              </div>
            </div>
          </div>

          {/* 4. Intelligent SQL generation + 5. Database analytics */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#242C3A] bg-[#121722] p-7 space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#32C48D]">
                02 · Intelligent SQL generation
              </span>
              <h3 className="text-xl font-semibold text-[#F5F7FA]">
                Inspectable, index-aware PostgreSQL every time.
              </h3>
              <p className="text-xs leading-relaxed text-[#929BAB]">
                Every answer ships with formatted PostgreSQL you can review, copy, explain, or edit
                inside our full Monaco SQL Editor.
              </p>
              <pre className="overflow-x-auto rounded-xl border border-[#242C3A] bg-[#090B10] p-4 font-mono text-xs text-[#D1D7E2]">
{`SELECT c.name, SUM(o.total_amount) AS revenue
FROM customers c
JOIN orders o ON c.id = o.customer_id
GROUP BY c.name
ORDER BY revenue DESC LIMIT 10;`}
              </pre>
            </div>

            <div className="rounded-2xl border border-[#242C3A] bg-[#121722] p-7 space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#F5B84B]">
                03 · Database analytics
              </span>
              <h3 className="text-xl font-semibold text-[#F5F7FA]">
                Turn raw tables into executive dashboards.
              </h3>
              <p className="text-xs leading-relaxed text-[#929BAB]">
                Switch chart types, filter date ranges, ask AI to explain anomalies, or generate new
                charts from a single sentence.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl border border-[#242C3A] bg-[#090B10] p-4">
                  <p className="text-[11px] text-[#929BAB]">December Revenue</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-[#F5F7FA]">
                    {formatINR(4685000)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#32C48D]">+8.4% vs November</p>
                </div>
                <div className="rounded-xl border border-[#242C3A] bg-[#090B10] p-4">
                  <p className="text-[11px] text-[#929BAB]">p95 Query Speed</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-[#F5F7FA]">24 ms</p>
                  <p className="mt-1 text-[11px] text-[#8B7CFF]">99.2% cache hit</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Enterprise-grade Security */}
      <section id="security" className="border-b border-[#242C3A] py-20 bg-[#0D1017]/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#32C48D]">
                Enterprise-grade security
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F5F7FA]">
                Built with database safety guardrails first.
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#929BAB]">
                VoiceDB AI enforces strict isolation, encrypted credentials, read-only toggles, and
                human-in-the-loop mutation confirmations.
              </p>
            </div>

            <div className="lg:col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                {
                  icon: Lock,
                  title: 'Zero Plaintext Credentials',
                  desc: 'Connection passwords are encrypted immediately and never rendered back in the UI.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Mutation Confirmation',
                  desc: 'INSERT, UPDATE, and DELETE queries require explicit confirmation before execution.',
                },
                {
                  icon: Database,
                  title: 'Read-Only Role Enforcement',
                  desc: 'Lock production databases to read-only analytics with one switch in Settings.',
                },
                {
                  icon: BookOpen,
                  title: 'Full Audit Trail',
                  desc: 'Every AI-generated query, export, and write confirmation is logged with timestamps.',
                },
              ].map((sec) => {
                const Icon = sec.icon;
                return (
                  <div key={sec.title} className="rounded-xl border border-[#242C3A] bg-[#121722] p-5">
                    <Icon className="h-4 w-4 text-[#32C48D]" />
                    <h3 className="mt-2.5 text-sm font-semibold text-[#F5F7FA]">{sec.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#929BAB]">{sec.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Pricing */}
      <section id="pricing" className="border-b border-[#242C3A] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-center text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B7CFF]">Pricing</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Simple, predictable plans for data teams.
            </h2>

            <div className="mt-5 inline-flex items-center rounded-lg border border-[#242C3A] bg-[#121722] p-1 text-xs">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={cn(
                  'rounded-md px-3 py-1.5 font-medium transition-colors',
                  !annual ? 'bg-[#171D29] text-[#F5F7FA]' : 'text-[#929BAB]'
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={cn(
                  'rounded-md px-3 py-1.5 font-medium transition-colors',
                  annual ? 'bg-[#8B7CFF] text-white' : 'text-[#929BAB]'
                )}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                name: 'Starter',
                price: 0,
                desc: 'For solo builders exploring PostgreSQL with voice.',
                features: ['1 PostgreSQL connection', '60 voice mins / month', 'Monaco SQL Editor', 'CSV & JSON exports'],
                cta: 'Start for free',
                href: '/signup',
                featured: false,
              },
              {
                name: 'Pro',
                price: annual ? 3350 : 4190,
                desc: 'For product & analytics teams shipping fast.',
                features: [
                  'Up to 10 PostgreSQL databases',
                  '500 voice mins / month',
                  'Interactive ER Diagrams',
                  'Natural language chart builder',
                  'CSV, XLSX & JSON exports',
                ],
                cta: 'Start Pro trial',
                href: '/signup',
                featured: true,
              },
              {
                name: 'Enterprise',
                price: annual ? 14900 : 18500,
                desc: 'Dedicated VPC, SSO, and custom LiveKit voice agents.',
                features: [
                  'Unlimited databases & seats',
                  'Private VPC / SSH tunneling',
                  'SAML SSO & granular RBAC',
                  'Dedicated LiveKit voice cluster',
                  'Full compliance audit logs',
                ],
                cta: 'Open live demo',
                href: '/app',
                featured: false,
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={cn(
                  'flex flex-col justify-between rounded-2xl border p-6',
                  tier.featured
                    ? 'border-[#8B7CFF] bg-[#121722]'
                    : 'border-[#242C3A] bg-[#121722]/70'
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-[#F5F7FA]">{tier.name}</h3>
                    {tier.featured && (
                      <span className="rounded-full bg-[#8B7CFF]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#8B7CFF]">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-[#929BAB]">{tier.desc}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-[#F5F7FA]">
                      {tier.price === 0 ? '₹0' : formatINR(tier.price)}
                    </span>
                    <span className="text-xs text-[#929BAB]">/ month</span>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-xs text-[#D1D7E2]">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[#32C48D] shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={tier.href}
                  className={cn(
                    'mt-7 block rounded-lg py-2.5 text-center text-xs font-medium transition-colors',
                    tier.featured
                      ? 'bg-[#8B7CFF] text-white hover:bg-[#7968F5]'
                      : 'border border-[#242C3A] bg-[#171D29] text-[#F5F7FA] hover:border-[#344054]'
                  )}
                >
                  {tier.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FAQ & Documentation Anchor */}
      <section id="documentation" className="border-b border-[#242C3A] py-20 bg-[#0D1017]/50">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B7CFF]">
              FAQ &amp; Architecture Notes
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F5F7FA]">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[#242C3A] bg-[#121722] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-[#F5F7FA]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-[#929BAB] transition-transform',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#242C3A] px-5 py-3.5 text-xs leading-relaxed text-[#929BAB]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Final CTA */}
      <section className="border-b border-[#242C3A] py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-[#F5F7FA] sm:text-4xl">
            Ready to talk to your PostgreSQL data?
          </h2>
          <p className="mt-3 text-sm text-[#929BAB]">
            Launch the Acme Commerce interactive workspace or connect your own database in seconds.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-[#8B7CFF] px-6 py-3 text-sm font-medium text-white hover:bg-[#7968F5]"
            >
              Connect PostgreSQL
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] px-6 py-3 text-sm font-medium text-[#F5F7FA] hover:border-[#344054]"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Professional Footer */}
      <footer className="bg-[#090B10] py-12">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-[#929BAB]">
              Talk to your database. Understand everything. Take action.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-[#929BAB]">
            <Link href="/app" className="hover:text-[#F5F7FA]">Dashboard</Link>
            <Link href="/app/assistant" className="hover:text-[#F5F7FA]">Voice AI</Link>
            <Link href="/app/sql-editor" className="hover:text-[#F5F7FA]">SQL Editor</Link>
            <Link href="/app/schema" className="hover:text-[#F5F7FA]">Schema</Link>
            <Link href="/onboarding" className="hover:text-[#F5F7FA]">Onboarding</Link>
            <Link href="/login" className="hover:text-[#F5F7FA]">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
