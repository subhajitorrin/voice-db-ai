'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  LineChart as LineIcon,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  PAYMENT_STATUS_DISTRIBUTION,
  REVENUE_BY_CATEGORY,
  REVENUE_BY_MONTH,
  TOP_PRODUCTS_SERIES,
} from '@/data/acme-commerce';
import { useApp } from '@/context/app-context';
import { ChartCard } from '@/components/ui/ChartCard';
import { DateRangePicker } from '@/components/ui/FilterControls';
import { cn, downloadBlob, formatINR, formatNumber, rowsToCSV } from '@/lib/utils';

type ChartKind = 'area' | 'bar' | 'line';

interface GeneratedChart {
  id: string;
  title: string;
  subtitle: string;
  data: { label: string; value: number }[];
  isCurrency: boolean;
}

export default function AnalyticsPage() {
  const { activeDatabase, addExportItem, pushToast } = useApp();
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | '12m'>('12m');
  const [chartType, setChartType] = useState<ChartKind>('area');
  const [nlPrompt, setNlPrompt] = useState('');
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [customCharts, setCustomCharts] = useState<GeneratedChart[]>([]);

  const monthlySlice = useMemo(() => {
    if (dateRange === '7d') return REVENUE_BY_MONTH.slice(-3);
    if (dateRange === '30d') return REVENUE_BY_MONTH.slice(-4);
    if (dateRange === '90d') return REVENUE_BY_MONTH.slice(-6);
    return REVENUE_BY_MONTH;
  }, [dateRange]);

  const handleGenerateChart = (e: React.FormEvent) => {
    e.preventDefault();
    const q = nlPrompt.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    let newChart: GeneratedChart;

    if (lower.includes('country') || lower.includes('region')) {
      newChart = {
        id: `gen-${Date.now()}`,
        title: 'Revenue by Country (Generated)',
        subtitle: `Prompt: "${q}"`,
        isCurrency: true,
        data: [
          { label: 'India', value: 3820000 },
          { label: 'Singapore', value: 485000 },
          { label: 'UAE', value: 245000 },
          { label: 'UK', value: 135000 },
        ],
      };
    } else if (lower.includes('payment') || lower.includes('upi')) {
      newChart = {
        id: `gen-${Date.now()}`,
        title: 'Settlement Volume by Method (Generated)',
        subtitle: `Prompt: "${q}"`,
        isCurrency: true,
        data: [
          { label: 'UPI', value: 2435000 },
          { label: 'Credit Card', value: 1410000 },
          { label: 'NetBanking', value: 520000 },
          { label: 'Debit Card', value: 320000 },
        ],
      };
    } else {
      newChart = {
        id: `gen-${Date.now()}`,
        title: `Custom Metric: ${q.slice(0, 42)}`,
        subtitle: `AI-generated from Acme Commerce (${dateRange})`,
        isCurrency: true,
        data: REVENUE_BY_CATEGORY.map((c) => ({
          label: c.category.split(' ')[0],
          value: c.revenue,
        })),
      };
    }

    setCustomCharts((prev) => [newChart, ...prev]);
    setNlPrompt('');
    pushToast({
      title: 'Generated chart from natural language',
      description: newChart.title,
      variant: 'success',
    });
  };

  const handleExportAnalytics = () => {
    const cols = [
      { name: 'month' },
      { name: 'revenue' },
      { name: 'orders' },
      { name: 'newCustomers' },
    ];
    downloadBlob(
      rowsToCSV(cols, monthlySlice),
      `acme_analytics_${dateRange}.csv`,
      'text/csv;charset=utf-8;'
    );
    addExportItem({
      id: `exp-${Date.now()}`,
      name: `acme_analytics_${dateRange}`,
      format: 'CSV',
      sourceQuery: `Monthly analytics rollup (${dateRange})`,
      recordCount: monthlySlice.length,
      fileSizeLabel: '1.9 KB',
      createdAt: 'Just now',
      databaseName: activeDatabase.name,
      datasetKey: 'monthly_revenue',
    });
    pushToast({
      title: 'Analytics dataset exported',
      description: `acme_analytics_${dateRange}.csv saved.`,
      variant: 'success',
    });
  };

  const handleExplainTrends = () => {
    setAiExplanation(
      'Revenue in Acme Commerce grew +154% across 2026, rising from ₹18,40,000 in January to ₹46,85,000 in December. Workstation Gear (₹16,42,000) and Electronics & Audio (₹13,14,000) generate 63% of total revenue, while UPI and Credit Cards maintain an 88% instant capture rate.'
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F5F7FA]">
            Database Analytics
          </h1>
          <p className="mt-1 text-xs text-[#929BAB]">
            Live business metrics derived from <span className="text-[#F5F7FA]">{activeDatabase.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker value={dateRange} onChange={setDateRange} />

          <div className="inline-flex rounded-lg border border-[#242C3A] bg-[#121722] p-1 text-xs">
            {(
              [
                { id: 'area', label: 'Area', icon: TrendingUp },
                { id: 'bar', label: 'Bar', icon: BarChart3 },
                { id: 'line', label: 'Line', icon: LineIcon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChartType(opt.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
                    chartType === opt.id
                      ? 'bg-[#171D29] text-[#F5F7FA]'
                      : 'text-[#929BAB] hover:text-[#F5F7FA]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExplainTrends}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B7CFF]/40 bg-[#8B7CFF]/12 px-3 py-1.5 text-xs font-medium text-[#C7C0FF] hover:bg-[#8B7CFF]/20 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI to explain trends
          </button>

          <button
            type="button"
            onClick={handleExportAnalytics}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
          >
            <Download className="h-3.5 w-3.5 text-[#929BAB]" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Generate chart from natural language */}
      <form
        onSubmit={handleGenerateChart}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-[#242C3A] bg-[#121722] p-2.5"
      >
        <div className="flex flex-1 items-center gap-2.5 px-2">
          <Wand2 className="h-4 w-4 shrink-0 text-[#8B7CFF]" />
          <input
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder="Generate chart from natural language (e.g. 'Show revenue by country' or 'Compare UPI vs Credit Card settlements')"
            className="w-full bg-transparent text-xs text-[#F5F7FA] placeholder-[#6E788B] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!nlPrompt.trim()}
          className="rounded-lg bg-[#8B7CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#7968F5] disabled:opacity-40 transition-colors"
        >
          Generate chart
        </button>
      </form>

      {aiExplanation && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/8 p-4 text-xs text-[#E2E6EF]">
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[#8B7CFF] mt-0.5" />
            <div>
              <p className="font-semibold text-[#F5F7FA]">AI Trend Synthesis</p>
              <p className="mt-1 leading-relaxed text-[#D1D7E2]">{aiExplanation}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAiExplanation(null)}
            className="text-[#929BAB] hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Custom NL-Generated Charts */}
      {customCharts.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {customCharts.map((c) => (
            <ChartCard key={c.id} title={c.title} subtitle={c.subtitle}>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={c.data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#929BAB" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#929BAB"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                    />
                    <Tooltip
                      formatter={(val) => formatINR(Number(val))}
                      contentStyle={{
                        backgroundColor: '#121722',
                        borderColor: '#242C3A',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          ))}
        </div>
      )}

      {/* 6 Core Analytics Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Revenue over time */}
        <ChartCard title="Revenue over time" subtitle="Gross settled revenue in INR">
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' ? (
                <BarChart data={monthlySlice} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" stroke="#929BAB" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#929BAB"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                  />
                  <Tooltip
                    formatter={(val) => [formatINR(Number(val)), 'Revenue']}
                    contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : chartType === 'line' ? (
                <LineChart data={monthlySlice} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" stroke="#929BAB" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#929BAB"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                  />
                  <Tooltip
                    formatter={(val) => [formatINR(Number(val)), 'Revenue']}
                    contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Line type="monotone" dataKey="revenue" stroke="#8B7CFF" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              ) : (
                <AreaChart data={monthlySlice} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B7CFF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B7CFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" stroke="#929BAB" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#929BAB"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                  />
                  <Tooltip
                    formatter={(val) => [formatINR(Number(val)), 'Revenue']}
                    contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#8B7CFF" strokeWidth={2} fill="url(#revArea)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* 2. Orders by month */}
        <ChartCard title="Orders by month" subtitle="Completed and shipped order volume">
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySlice} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#929BAB" fontSize={11} tickLine={false} />
                <YAxis stroke="#929BAB" fontSize={11} tickLine={false} />
                <Tooltip
                  formatter={(val) => [formatNumber(Number(val)), 'Orders']}
                  contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="orders" fill="#32C48D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* 3. Customer acquisition */}
        <ChartCard title="Customer acquisition" subtitle="Newly registered customer accounts">
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySlice} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="custArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#929BAB" fontSize={11} tickLine={false} />
                <YAxis stroke="#929BAB" fontSize={11} tickLine={false} />
                <Tooltip
                  formatter={(val) => [formatNumber(Number(val)), 'New Customers']}
                  contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="newCustomers" stroke="#38BDF8" strokeWidth={2} fill="url(#custArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* 4. Top products */}
        <ChartCard title="Top products" subtitle="Highest-grossing SKUs (INR)">
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={TOP_PRODUCTS_SERIES}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 0 }}
              >
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#929BAB"
                  fontSize={11}
                  tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                />
                <YAxis dataKey="name" type="category" stroke="#F5F7FA" fontSize={11} width={118} />
                <Tooltip
                  formatter={(val) => [formatINR(Number(val)), 'Revenue']}
                  contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="revenue" fill="#8B7CFF" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* 5. Revenue by category */}
        <ChartCard title="Revenue by category" subtitle="Share of gross revenue across categories">
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={REVENUE_BY_CATEGORY} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="category" stroke="#929BAB" fontSize={10} tickLine={false} />
                <YAxis
                  stroke="#929BAB"
                  fontSize={11}
                  tickFormatter={(v) => `₹${Math.round(v / 100000)}L`}
                />
                <Tooltip
                  formatter={(val) => [formatINR(Number(val)), 'Revenue']}
                  contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="revenue" fill="#F5B84B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* 6. Payment status distribution */}
        <ChartCard title="Payment status distribution" subtitle="Gateway settlement breakdown">
          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={PAYMENT_STATUS_DISTRIBUTION}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {PAYMENT_STATUS_DISTRIBUTION.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val) => [formatNumber(Number(val)), 'Transactions']}
                  contentStyle={{ backgroundColor: '#121722', borderColor: '#242C3A', borderRadius: '8px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="space-y-2.5 text-xs">
              {PAYMENT_STATUS_DISTRIBUTION.map((item) => (
                <div key={item.status} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-[#F5F7FA]">{item.status}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-[#929BAB]">{formatNumber(item.count)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
