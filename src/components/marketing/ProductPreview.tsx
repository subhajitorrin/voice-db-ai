'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Mic, Sparkles } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { AudioWaveform } from '@/components/voice/AudioWaveform';
import { cn, formatINR } from '@/lib/utils';

const PREVIEW_SCENARIOS = [
  {
    id: 'revenue',
    label: 'Top Customers',
    voiceQuery: '"Show me the top 5 customers by total revenue this month."',
    aiSummary: 'Analyzed customers & orders (24 ms). Aarav Mehta leads December at ₹1,46,700.',
    sql: `SELECT c.name, SUM(o.total_amount) AS revenue
FROM customers c
JOIN orders o ON c.id = o.customer_id
GROUP BY c.name
ORDER BY revenue DESC
LIMIT 5;`,
    rows: [
      { name: 'Aarav Mehta', value: 146700, tag: 'India' },
      { name: 'Priya Nair', value: 118400, tag: 'India' },
      { name: 'Rohan Kulkarni', value: 97800, tag: 'India' },
      { name: 'Ananya Sharma', value: 84200, tag: 'India' },
    ],
    chart: [
      { k: 'Aarav', v: 146700 },
      { k: 'Priya', v: 118400 },
      { k: 'Rohan', v: 97800 },
      { k: 'Ananya', v: 84200 },
    ],
  },
  {
    id: 'stock',
    label: 'Low Inventory',
    voiceQuery: '"Which products are running low below 10 units?"',
    aiSummary: 'Found 4 SKUs below reorder threshold in Acme Commerce.',
    sql: `SELECT name, stock_quantity, price
FROM products
WHERE stock_quantity < 10
ORDER BY stock_quantity ASC;`,
    rows: [
      { name: 'Smart Air Quality Sensor', value: 9600, tag: '4 left' },
      { name: 'Aura Smart Desk Lamp', value: 7900, tag: '5 left' },
      { name: 'ErgoKey Keyboard', value: 14800, tag: '6 left' },
      { name: 'Thunderbolt 4 Hub', value: 11200, tag: '8 left' },
    ],
    chart: [
      { k: 'Sensor', v: 4 },
      { k: 'Lamp', v: 5 },
      { k: 'ErgoKey', v: 6 },
      { k: 'TB4 Hub', v: 8 },
    ],
  },
  {
    id: 'monthly',
    label: 'Monthly Sales',
    voiceQuery: '"Compare Q4 monthly sales across orders."',
    aiSummary: 'December is pacing +8.4% above November at ₹46,85,000.',
    sql: `SELECT TO_CHAR(created_at, 'Mon') AS month, SUM(total_amount) AS revenue
FROM orders
WHERE created_at >= '2026-09-01'
GROUP BY 1 ORDER BY MIN(created_at);`,
    rows: [
      { name: 'September', value: 3420000, tag: '4,110 orders' },
      { name: 'October', value: 3890000, tag: '4,520 orders' },
      { name: 'November', value: 4320000, tag: '4,980 orders' },
      { name: 'December', value: 4685000, tag: '5,210 orders' },
    ],
    chart: [
      { k: 'Sep', v: 3420000 },
      { k: 'Oct', v: 3890000 },
      { k: 'Nov', v: 4320000 },
      { k: 'Dec', v: 4685000 },
    ],
  },
];

export function ProductPreview() {
  const [activeId, setActiveId] = useState(PREVIEW_SCENARIOS[0].id);
  const scenario = PREVIEW_SCENARIOS.find((s) => s.id === activeId) ?? PREVIEW_SCENARIOS[0];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#242C3A] bg-[#0D1017] shadow-2xl">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242C3A] bg-[#121722] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#242C3A]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#242C3A]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#242C3A]" />
          </div>
          <span className="font-mono text-xs text-[#929BAB]">
            voicedb.ai / acme_commerce_prod
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PREVIEW_SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                item.id === activeId
                  ? 'bg-[#8B7CFF]/20 text-[#C7C0FF] border border-[#8B7CFF]/40'
                  : 'text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Voice Waveform + Conversation */}
        <div className="border-b lg:border-b-0 lg:border-r border-[#242C3A] p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#8B7CFF]">
              <Mic className="h-3 w-3" /> Voice Session Active
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#32C48D]">
              <CheckCircle2 className="h-3 w-3" /> PostgreSQL 16.4
            </span>
          </div>

          <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-4 text-center">
            <AudioWaveform active color="#8B7CFF" bars={14} />
            <p className="mt-2 text-xs font-medium text-[#F5F7FA]">{scenario.voiceQuery}</p>
          </div>

          <div className="rounded-xl border border-[#242C3A] bg-[#121722]/70 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F7FA]">
              <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
              VoiceDB AI
            </div>
            <p className="text-xs leading-relaxed text-[#D1D7E2]">{scenario.aiSummary}</p>
          </div>

          <Link
            href="/app/assistant"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#8B7CFF] hover:underline"
          >
            Try this in the live Voice Assistant <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Right: Generated SQL + Results + Mini Analytics */}
        <div className="p-5 lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-[#242C3A] bg-[#090B10] p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#929BAB]">
              <span>Generated PostgreSQL</span>
              <span className="font-mono text-[#32C48D]">Executed · 24ms</span>
            </div>
            <pre className="overflow-x-auto font-mono text-xs leading-5 text-[#E2E6EF]">
              {scenario.sql}
            </pre>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Results Preview */}
            <div className="rounded-xl border border-[#242C3A] bg-[#121722] overflow-hidden">
              <div className="border-b border-[#242C3A] px-3 py-2 text-[11px] font-medium text-[#929BAB]">
                Query Results
              </div>
              <div className="divide-y divide-[#242C3A]/70 text-xs">
                {scenario.rows.map((r) => (
                  <div key={r.name} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <p className="font-medium text-[#F5F7FA]">{r.name}</p>
                      <p className="text-[10px] text-[#929BAB]">{r.tag}</p>
                    </div>
                    <span className="font-mono text-[#F5F7FA]">{formatINR(r.value)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mini Analytics Visualization */}
            <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-3 flex flex-col">
              <p className="text-[11px] font-medium text-[#929BAB] mb-2">Instant Visualization</p>
              <div className="flex-1 min-h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scenario.chart} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                    <XAxis dataKey="k" stroke="#929BAB" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D1017',
                        borderColor: '#242C3A',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                    />
                    <Bar dataKey="v" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
