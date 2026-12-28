import React from 'react';
import { BarChart3 } from 'lucide-react';
import { AgeingBuckets } from '../lib/orderToCashEngine';
import { Gstr3bSummary } from '../lib/payablesAndGstr3bEngine';
import { formatINR } from '../lib/indianFormat';

interface Props {
  ageing: AgeingBuckets;
  gstr3b: Gstr3bSummary;
  totalBilled: number;
  totalCollected: number;
}

export const VisualChartsWidget: React.FC<Props> = ({
  ageing,
  gstr3b,
  totalBilled,
  totalCollected
}) => {
  const ageingBars = [
    { label: '0–30 Days', value: ageing.bucket0to30, color: '#4f46e5' },
    { label: '31–60 Days', value: ageing.bucket31to60, color: '#d97706' },
    { label: '61–90 Days', value: ageing.bucket61to90, color: '#ea580c' },
    { label: '90+ Days', value: ageing.bucket90Plus, color: '#e11d48' }
  ];
  const maxAgeing = Math.max(1, ...ageingBars.map((b) => b.value));

  const financeBars = [
    { label: 'Sales Billed', value: totalBilled, color: '#4f46e5' },
    { label: 'Collections', value: totalCollected, color: '#10b981' },
    { label: 'Output GST', value: gstr3b.netOutputTax, color: '#f59e0b' },
    { label: 'Eligible ITC', value: gstr3b.netEligibleItc, color: '#06b6d4' }
  ];
  const maxFin = Math.max(1, ...financeBars.map((b) => b.value));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Chart 1: Receivables Ageing Distribution */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <BarChart3 className="h-4 w-4 text-indigo-600" /> Receivables Ageing Breakdown
        </h2>
        <div className="space-y-2.5 text-xs">
          {ageingBars.map((bar) => {
            const pct = Math.round((bar.value / maxAgeing) * 100);
            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>{bar.label}</span>
                  <span className="font-semibold text-slate-900">{formatINR(bar.value)}</span>
                </div>
                <svg className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100" viewBox="0 0 100 10" preserveAspectRatio="none">
                  <rect x="0" y="0" width={Math.max(bar.value > 0 ? 4 : 0, pct)} height="10" rx="4" fill={bar.color} />
                </svg>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 2: Cash Flow & GSTR-3B Tax Position */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <BarChart3 className="h-4 w-4 text-emerald-600" /> Cash Flow &amp; GSTR-3B Tax Overview
        </h2>
        <div className="space-y-2.5 text-xs">
          {financeBars.map((bar) => {
            const pct = Math.round((bar.value / maxFin) * 100);
            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>{bar.label}</span>
                  <span className="font-semibold text-slate-900">{formatINR(bar.value)}</span>
                </div>
                <svg className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100" viewBox="0 0 100 10" preserveAspectRatio="none">
                  <rect x="0" y="0" width={Math.max(bar.value > 0 ? 4 : 0, pct)} height="10" rx="4" fill={bar.color} />
                </svg>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
