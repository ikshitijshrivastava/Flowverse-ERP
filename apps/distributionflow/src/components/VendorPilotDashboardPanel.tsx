import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Clock,
  HelpCircle,
  Receipt,
  RefreshCw,
  Star
} from 'lucide-react';
import type {
  AppLanguage,
  PilotFeedbackEntry,
  PilotTelemetryEvent
} from '../types/domain';
import {
  buildDemoThreeShopPilotData,
  computeVendorPilotDashboardMetrics,
  loadLocalPilotFeedback,
  loadLocalPilotTelemetry,
  pText
} from '../lib/pilotTelemetryEngine';
import { PilotChecklistAndBackupPanel } from './PilotChecklistAndBackupPanel';
import { VendorPilotOpsMonitorPanel } from './VendorPilotOpsMonitorPanel';

interface Props {
  lang: AppLanguage;
  demoMode: boolean;
  feedbackOverride?: PilotFeedbackEntry[];
  telemetryOverride?: PilotTelemetryEvent[];
}

export const VendorPilotDashboardPanel: React.FC<Props> = ({
  lang,
  demoMode,
  feedbackOverride,
  telemetryOverride
}) => {
  const [cloudFeedback, setCloudFeedback] = useState<PilotFeedbackEntry[]>([]);
  const [cloudTelemetry, setCloudTelemetry] = useState<PilotTelemetryEvent[]>([]);

  useEffect(() => {
    if (demoMode || feedbackOverride || telemetryOverride) return;
    let active = true;
    let unsubFb: (() => void) | null = null;
    let unsubTel: (() => void) | null = null;
    void import('../lib/storageVendorRetailService').then((mod) => {
      if (!active) return;
      unsubFb = mod.subscribePilotFeedback(setCloudFeedback);
      unsubTel = mod.subscribePilotTelemetry(setCloudTelemetry);
    });
    return () => {
      active = false;
      unsubFb?.();
      unsubTel?.();
    };
  }, [demoMode, feedbackOverride, telemetryOverride]);

  const demoSeed = useMemo(() => buildDemoThreeShopPilotData(), []);
  const feedbackRows = useMemo(() => {
    if (feedbackOverride) return feedbackOverride;
    const localFb = loadLocalPilotFeedback();
    if (demoMode) return [...localFb, ...demoSeed.feedback];
    return cloudFeedback.length > 0 ? cloudFeedback : localFb;
  }, [feedbackOverride, demoMode, demoSeed.feedback, cloudFeedback]);

  const telemetryRows = useMemo(() => {
    if (telemetryOverride) return telemetryOverride;
    const localTel = loadLocalPilotTelemetry();
    if (demoMode) return [...localTel, ...demoSeed.telemetry];
    return cloudTelemetry.length > 0 ? cloudTelemetry : localTel;
  }, [telemetryOverride, demoMode, demoSeed.telemetry, cloudTelemetry]);

  const metrics = useMemo(
    () => computeVendorPilotDashboardMetrics({ feedback: feedbackRows, telemetry: telemetryRows }),
    [feedbackRows, telemetryRows]
  );

  return (
    <div data-testid="vendor-pilot-dashboard" className="space-y-4 text-xs">
      <VendorPilotOpsMonitorPanel lang={lang} demoMode={demoMode} />
      {/* Header + Top KPI Strip */}
      <div className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {pText(lang, '3-Shop Pilot Dashboard (Anonymous Telemetry)', '3-दुकान पायलट डैशबोर्ड (गोपनीय टेलीमेट्री)')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {pText(
                lang,
                'Sessions/day, bills/till, errors, sync failures, slowest actions & top 5 confusing screens (zero personal data).',
                'दैनिक सेशन, प्रति Till बिल, एरर, sync विफलताएँ, धीमे काम और शीर्ष 5 उलझन वाली स्क्रीन (कोई निजी डेटा नहीं)।'
              )}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-extrabold text-amber-950">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            <span>{metrics.avgFeedbackRating} / 5 ({metrics.totalFeedbackCount})</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div data-testid="pilot-kpi-sessions" className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-indigo-800">
              <Activity className="h-3.5 w-3.5" /> {pText(lang, 'Sessions / Day', 'दैनिक सेशन')}
            </p>
            <p className="mt-1 text-xl font-black text-indigo-950">{metrics.avgSessionsPerDay}</p>
            <p className="text-[10px] text-indigo-700">{pText(lang, `Total: ${metrics.totalSessions}`, `कुल: ${metrics.totalSessions}`)}</p>
          </div>

          <div data-testid="pilot-kpi-bills" className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-800">
              <Receipt className="h-3.5 w-3.5" /> {pText(lang, 'Bills Across Tills', 'कुल Till Bills')}
            </p>
            <p className="mt-1 text-xl font-black text-emerald-950">{metrics.totalBills}</p>
            <p className="text-[10px] text-emerald-700">{pText(lang, `${metrics.billsPerTill.length} active till(s)`, `${metrics.billsPerTill.length} सक्रिय Till`)}</p>
          </div>

          <div data-testid="pilot-kpi-errors" className="rounded-xl border border-rose-200 bg-rose-50/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-rose-800">
              <AlertOctagon className="h-3.5 w-3.5" /> {pText(lang, 'App Errors', 'ऐप एरर')}
            </p>
            <p className="mt-1 text-xl font-black text-rose-950">{metrics.totalErrors}</p>
            <p className="text-[10px] text-rose-700">{pText(lang, 'Across pilot shops', 'तीनों दुकानों में')}</p>
          </div>

          <div data-testid="pilot-kpi-sync-failures" className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-amber-800">
              <RefreshCw className="h-3.5 w-3.5" /> {pText(lang, 'Sync Failures', 'Sync विफलताएँ')}
            </p>
            <p className="mt-1 text-xl font-black text-amber-950">{metrics.totalSyncFailures}</p>
            <p className="text-[10px] text-amber-700">{pText(lang, 'Target: 0 failures', 'लक्ष्य: 0 विफलता')}</p>
          </div>
        </div>
      </div>

      {/* Bills per Till & Slowest Actions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div data-testid="pilot-bills-per-till-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Receipt className="h-4 w-4 text-emerald-700" />
            <span>{pText(lang, 'Bills per Till', 'प्रति Till बिल संख्या')}</span>
          </h4>
          {metrics.billsPerTill.length === 0 ? (
            <p className="text-slate-500">{pText(lang, 'No till bill counts recorded yet.', 'अभी कोई Till बिल दर्ज नहीं हुआ।')}</p>
          ) : (
            <div className="space-y-1.5">
              {metrics.billsPerTill.map((row) => (
                <div key={row.tillKey} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                  <span className="font-bold text-slate-900">{row.tillKey}</span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono font-extrabold text-emerald-900">
                    {row.billsCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div data-testid="pilot-slowest-actions-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Clock className="h-4 w-4 text-amber-700" />
            <span>{pText(lang, 'Slowest Actions (ms)', 'सबसे धीमे काम (ms)')}</span>
          </h4>
          {metrics.slowestActions.length === 0 ? (
            <p className="text-slate-500">{pText(lang, 'No slow action timings logged yet.', 'अभी कोई धीमा काम दर्ज नहीं हुआ।')}</p>
          ) : (
            <div className="space-y-1.5">
              {metrics.slowestActions.map((act) => (
                <div key={`${act.screen}-${act.actionName}`} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{act.actionName}</p>
                    <p className="text-[10px] text-slate-500">{act.screen}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono font-extrabold ${
                    act.maxMs >= 1000 ? 'bg-rose-100 text-rose-900' : 'bg-amber-100 text-amber-900'
                  }`}>
                    {act.maxMs} ms
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top 5 Confusing Screens (Anonymous "What Confused You?" Reports) */}
      <div data-testid="pilot-top-confusing-screens-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <HelpCircle className="h-4 w-4 text-rose-700" />
          <span>{pText(lang, 'Top 5 Confusing Screens (Anonymous Shop Feedback)', 'शीर्ष 5 उलझन वाली स्क्रीन (गोपनीय फ़ीडबैक)')}</span>
        </h4>
        {metrics.topConfusingScreens.length === 0 ? (
          <p className="text-slate-500">{pText(lang, 'No confusion reports yet — shops are cruising!', 'अभी कोई उलझन रिपोर्ट नहीं आई।')}</p>
        ) : (
          <div className="space-y-2">
            {metrics.topConfusingScreens.map((sc, idx) => (
              <div key={sc.screen} data-testid={`pilot-confusing-screen-${idx + 1}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-slate-900">#{idx + 1} {sc.screen}</span>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-900">
                    {sc.reportsCount} • ★ {sc.avgRating}/5
                  </span>
                </div>
                {sc.sampleNotes.map((note, ni) => (
                  <p key={ni} className="text-[11px] font-medium text-slate-700">“{note}”</p>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Vendor Pilot Checklist, Rollback Plan & Backup Reminder */}
      <PilotChecklistAndBackupPanel lang={lang} defaultAudience="VENDOR" />
    </div>
  );
};
