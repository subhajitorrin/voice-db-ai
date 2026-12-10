'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Code2,
  Database,
  HardDrive,
  Layers,
  Mic,
  Sparkles,
  Table2,
  Terminal,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/context/app-context';
import {
  ACME_SCHEMA_TABLES,
  AI_INSIGHTS,
  QUERY_ACTIVITY_SERIES,
  TABLE_DISTRIBUTION_SERIES,
} from '@/data/acme-commerce';
import { StatCard } from '@/components/ui/StatCard';
import { ChartCard } from '@/components/ui/ChartCard';
import { cn, formatNumber } from '@/lib/utils';

export default function DashboardPage() {
  const { activeDatabase, queryHistory, setPendingSqlForEditor, user } = useApp();
  const router = useRouter();
  const firstName = user.name.split(' ')[0] || 'Alex';

  const openSql = (sql: string) => {
    setPendingSqlForEditor(sql);
    router.push('/app/sql-editor');
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      {/* Welcome header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            Good morning, {firstName}.
          </h1>
          <p className="mt-1 text-sm text-[#929BAB]">
            Here&apos;s what&apos;s happening with your{' '}
            <span className="font-medium text-[#F5F7FA]">{activeDatabase.name}</span> database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/app/sql-editor"
            className="inline-flex items-center gap-2 rounded-lg border border-[#242C3A] bg-[#121722] px-3.5 py-2 text-xs font-medium text-[#F5F7FA] hover:border-[#344054] hover:bg-[#171D29] transition-colors"
          >
            <Code2 className="h-3.5 w-3.5 text-[#929BAB]" />
            Open SQL Editor
          </Link>
          <Link
            href="/app/assistant"
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5] transition-colors"
          >
            <Mic className="h-3.5 w-3.5" />
            Ask Voice AI
          </Link>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total tables"
          value={String(activeDatabase.tableCount)}
          delta="10 core + 14 views"
          icon={Table2}
          hint="Public schema fully indexed"
        />
        <StatCard
          label="Total records"
          value={formatNumber(activeDatabase.recordCount)}
          delta="+4.8% this week"
          deltaType="positive"
          icon={Layers}
          hint="Across Acme Commerce relations"
        />
        <StatCard
          label="Queries this month"
          value="1,284"
          delta="+18.2% vs Nov"
          deltaType="positive"
          icon={Terminal}
          hint="64% voice · 36% SQL editor"
        />
        <StatCard
          label="Database size"
          value={activeDatabase.sizeLabel}
          delta="99.2% cache hit"
          deltaType="neutral"
          icon={HardDrive}
          hint={`${activeDatabase.postgresVersion} · ${activeDatabase.sslMode}`}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ChartCard
          title="Query activity"
          subtitle="Voice AI vs manual SQL queries over the last 10 days"
          className="lg:col-span-2"
          actions={
            <Link
              href="/app/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:underline"
            >
              Full analytics <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={QUERY_ACTIVITY_SERIES} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="voiceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B7CFF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#8B7CFF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sqlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#32C48D" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#32C48D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#929BAB" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#929BAB" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#121722',
                    borderColor: '#242C3A',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F5F7FA',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="voiceQueries"
                  name="Voice AI Queries"
                  stroke="#8B7CFF"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#voiceGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="sqlQueries"
                  name="SQL Editor Queries"
                  stroke="#32C48D"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#sqlGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Database table distribution"
          subtitle="Largest tables by row count"
          actions={
            <Link
              href="/app/schema"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:underline"
            >
              Schema <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={TABLE_DISTRIBUTION_SERIES}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
              >
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#929BAB" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  stroke="#F5F7FA"
                  fontSize={11}
                  width={84}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatNumber(Number(value)), 'Rows']}
                  contentStyle={{
                    backgroundColor: '#121722',
                    borderColor: '#242C3A',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F5F7FA',
                  }}
                />
                <Bar dataKey="rows" radius={[0, 5, 5, 0]} barSize={18}>
                  {TABLE_DISTRIBUTION_SERIES.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* AI Insights & Database Health */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-[#242C3A] bg-[#121722] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#8B7CFF]" />
              <h2 className="text-sm font-semibold text-[#F5F7FA]">AI-generated database insights</h2>
            </div>
            <Link href="/app/assistant" className="text-xs text-[#8B7CFF] hover:underline">
              Explore in Assistant
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {AI_INSIGHTS.map((insight) => {
              const badgeColor =
                insight.severity === 'warning'
                  ? 'border-[#F5B84B]/30 bg-[#F5B84B]/10 text-[#F5B84B]'
                  : insight.severity === 'positive'
                  ? 'border-[#32C48D]/30 bg-[#32C48D]/10 text-[#32C48D]'
                  : 'border-[#8B7CFF]/30 bg-[#8B7CFF]/10 text-[#8B7CFF]';

              return (
                <div
                  key={insight.id}
                  className="flex flex-col justify-between rounded-lg border border-[#242C3A] bg-[#171D29]/60 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#929BAB]">
                        {insight.category}
                      </span>
                      {insight.metricLabel && (
                        <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-medium', badgeColor)}>
                          {insight.metricLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-xs font-semibold text-[#F5F7FA] leading-snug">
                      {insight.title}
                    </h3>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#929BAB]">
                      {insight.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openSql(insight.suggestedSql)}
                      className="rounded-md border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-[11px] font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50 transition-colors"
                    >
                      Run SQL
                    </button>
                    <Link
                      href={`/app/assistant?prompt=${encodeURIComponent(insight.suggestedPrompt)}`}
                      className="text-[11px] font-medium text-[#8B7CFF] hover:underline"
                    >
                      Ask AI
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Database Health Overview */}
        <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#32C48D]" />
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Database health overview</h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#32C48D]/10 px-2 py-0.5 text-[10px] font-medium text-[#32C48D]">
              <CheckCircle2 className="h-3 w-3" /> Healthy
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            {[
              { label: 'Buffer Cache Hit Ratio', value: '99.2%', pct: 99, color: 'bg-[#32C48D]' },
              { label: 'Index Scan Efficiency', value: '96.4%', pct: 96, color: 'bg-[#8B7CFF]' },
              { label: 'Connection Pool Usage', value: '14 / 100', pct: 14, color: 'bg-[#38BDF8]' },
              { label: 'Disk Storage Used', value: '2.4 / 10 GB', pct: 24, color: 'bg-[#F5B84B]' },
            ].map((metric) => (
              <div key={metric.label} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#929BAB]">{metric.label}</span>
                  <span className="font-mono font-medium text-[#F5F7FA]">{metric.value}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#171D29]">
                  <div className={cn('h-full rounded-full', metric.color)} style={{ width: `${metric.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-[#242C3A] bg-[#0D1017] p-3 text-[11px] text-[#929BAB]">
            <div className="flex items-center justify-between">
              <span>p95 Query Latency</span>
              <span className="font-mono text-[#32C48D]">24 ms</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span>Deadlocks (24h)</span>
              <span className="font-mono text-[#F5F7FA]">0</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Queries & Recently Accessed Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Recent queries</h2>
            <Link href="/app/history" className="text-xs text-[#8B7CFF] hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-2.5">
            {queryHistory.slice(0, 5).map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#242C3A] bg-[#0D1017] p-3 hover:border-[#344054] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full shrink-0',
                        q.status === 'success' ? 'bg-[#32C48D]' : 'bg-[#F06B75]'
                      )}
                    />
                    <p className="truncate text-xs font-medium text-[#F5F7FA]">{q.name}</p>
                    <span className="rounded bg-[#171D29] px-1.5 py-0.5 text-[10px] uppercase text-[#929BAB]">
                      {q.source.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-[#929BAB]">
                    {q.sql.replace(/\s+/g, ' ')}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] text-[#929BAB]">{q.durationMs}ms</span>
                  <button
                    type="button"
                    onClick={() => openSql(q.sql)}
                    className="rounded-md border border-[#242C3A] bg-[#171D29] px-2.5 py-1 text-[11px] font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50 transition-colors"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Recently accessed tables</h2>
            <Link href="/app/schema" className="text-xs text-[#8B7CFF] hover:underline">
              Explore schema
            </Link>
          </div>
          <div className="divide-y divide-[#242C3A] rounded-lg border border-[#242C3A] bg-[#0D1017]">
            {ACME_SCHEMA_TABLES.slice(0, 5).map((tbl) => (
              <Link
                key={tbl.name}
                href={`/app/schema?table=${tbl.name}`}
                className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-[#171D29]/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#242C3A] bg-[#121722] text-[#8B7CFF]">
                    <Database className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium text-[#F5F7FA]">{tbl.name}</p>
                    <p className="truncate text-[11px] text-[#929BAB]">{tbl.description}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs text-[#F5F7FA]">{formatNumber(tbl.rowCount)} rows</p>
                  <p className="text-[10px] text-[#929BAB]">{tbl.lastAccessed}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#929BAB]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#32C48D]" />
              Auto-synced with Acme Commerce schema
            </span>
            <Link href="/onboarding" className="text-[#8B7CFF] hover:underline">
              + Connect another DB
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
