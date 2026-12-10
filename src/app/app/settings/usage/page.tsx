'use client';

import React from 'react';
import { Cpu, Mic, Terminal, Wallet } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatCard } from '@/components/ui/StatCard';
import { ChartCard } from '@/components/ui/ChartCard';
import { formatINR } from '@/lib/utils';

const USAGE_SERIES = [
  { day: 'Dec 01', voiceMins: 14, tokensK: 42 },
  { day: 'Dec 03', voiceMins: 22, tokensK: 68 },
  { day: 'Dec 05', voiceMins: 31, tokensK: 94 },
  { day: 'Dec 07', voiceMins: 28, tokensK: 82 },
  { day: 'Dec 09', voiceMins: 41, tokensK: 118 },
  { day: 'Dec 10', voiceMins: 46, tokensK: 134 },
];

export default function UsageSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Voice minutes"
          value="182 / 500"
          delta="36% used"
          icon={Mic}
          hint="LiveKit + neural TTS minutes"
        />
        <StatCard
          label="AI tokens"
          value="1.42M"
          delta="Pro tier"
          icon={Cpu}
          hint="Schema indexing + SQL generation"
        />
        <StatCard
          label="Query usage"
          value="1,284"
          delta="+18% vs Nov"
          deltaType="positive"
          icon={Terminal}
          hint="Unlimited read & safe write queries"
        />
        <StatCard
          label="Monthly cost estimate"
          value={formatINR(4190)}
          delta="Pro Plan"
          icon={Wallet}
          hint="Next invoice on Jan 01, 2027"
        />
      </div>

      <ChartCard
        title="Voice minutes & AI token consumption"
        subtitle="Daily usage across Acme Corp workspace"
      >
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={USAGE_SERIES} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="usageGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B7CFF" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8B7CFF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#242C3A" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" stroke="#929BAB" fontSize={11} tickLine={false} />
              <YAxis stroke="#929BAB" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121722',
                  borderColor: '#242C3A',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="tokensK"
                name="AI Tokens (k)"
                stroke="#8B7CFF"
                fill="url(#usageGrad)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="voiceMins"
                name="Voice Minutes"
                stroke="#32C48D"
                fill="#32C48D"
                fillOpacity={0.12}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
