import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  IndianRupee,
  Layers,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import type {
  AppLanguage,
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  VendorSupportTicket
} from '../types/domain';
import {
  buildVendorCommercialMisCsv,
  computeVendorCommercialCommandSnapshot,
  type CommercialActionKind
} from '../lib/vendorCommercialCommandEngine';
import { vText } from '../lib/vendorRedesignEngine';
import { formatINR } from '../lib/indianFormat';
import { getIstDateIso } from '../lib/istDate';

interface Props {
  lang: AppLanguage;
  organisations: readonly TenantOrganisation[];
  invoices: readonly SaasBillingInvoice[];
  tickets: readonly VendorSupportTicket[];
  platformConfig?: PlatformCommercialConfig | null;
  effectivePlans?: Partial<Record<SubscriptionPlanId, SubscriptionPlan>>;
  canViewRevenue: boolean;
  onOpenCustomer360: (tenantId: string) => void;
  onJumpToSection: (
    section: 'customers' | 'plans_revenue' | 'support_tools' | 'settings_safety',
    filter?: 'ALL' | 'ATTENTION' | 'TRIALS'
  ) => void;
}

export const VendorCommercialCommandPanel: React.FC<Props> = ({
  lang,
  organisations,
  invoices,
  tickets,
  platformConfig,
  effectivePlans,
  canViewRevenue,
  onOpenCustomer360,
  onJumpToSection
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [actionFilter, setActionFilter] = useState<'ALL' | CommercialActionKind>('ALL');

  const snapshot = useMemo(
    () =>
      computeVendorCommercialCommandSnapshot({
        organisations,
        invoices,
        tickets,
        platformConfig,
        effectivePlans
      }),
    [organisations, invoices, tickets, platformConfig, effectivePlans]
  );

  const visibleActions = useMemo(
    () =>
      actionFilter === 'ALL'
        ? snapshot.actionQueue
        : snapshot.actionQueue.filter((a) => a.kind === actionFilter),
    [snapshot.actionQueue, actionFilter]
  );

  const handleExportMisCsv = () => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const csv = buildVendorCommercialMisCsv(snapshot);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendor-commercial-mis-${getIstDateIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const kindBadgeLabel = (kind: CommercialActionKind): string => {
    if (kind === 'RENEWAL_DUE') return vText(lang, 'Renewal Due', 'रिन्यूअल बाकी');
    if (kind === 'TRIAL_ENDING') return vText(lang, 'Trial Ending', 'ट्रायल समाप्त');
    if (kind === 'REACTIVATE_SUSPENDED') return vText(lang, 'Suspended', 'रुका हुआ');
    return vText(lang, 'Cross-Sell Suite', 'क्रॉस-सेल अवसर');
  };

  const kindBadgeTone = (kind: CommercialActionKind): string => {
    if (kind === 'REACTIVATE_SUSPENDED') return 'bg-rose-100 text-rose-900';
    if (kind === 'RENEWAL_DUE') return 'bg-amber-100 text-amber-950';
    if (kind === 'TRIAL_ENDING') return 'bg-indigo-100 text-indigo-900';
    return 'bg-emerald-100 text-emerald-900';
  };

  return (
    <div
      data-testid="vendor-commercial-command-panel"
      className="rounded-2xl border-2 border-indigo-200 bg-white p-3.5 sm:p-4 shadow-sm space-y-4 text-xs"
    >
      {/* Header + Executive MIS CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-white">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-slate-900">
              {vText(lang, 'Commercial Command Center & Governance', 'कॉमर्शियल कमांड सेंटर और नियंत्रण')}
            </h3>
            <p className="text-[11px] font-semibold text-slate-600">
              {vText(
                lang,
                'Live MRR/ARR, conversion rate, revenue at risk, cross-sell pipeline & free Spark capacity.',
                'लाइव MRR/ARR, ट्रायल रूपांतरण, जोखिम में आय, क्रॉस-सेल अवसर व Spark मुफ़्त क्षमता।'
              )}
            </p>
          </div>
        </div>
        {canViewRevenue && (
          <button
            type="button"
            data-testid="vendor-export-mis-csv-btn"
            onClick={handleExportMisCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-950 hover:bg-indigo-100"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{vText(lang, 'Export Commercial MIS CSV', 'कॉमर्शियल MIS CSV डाउनलोड')}</span>
          </button>
        )}
      </div>

      {/* 1. Executive Unit Economics Strip (2 cols phone -> 4 cols tablet/laptop) */}
      {canViewRevenue && (
        <div data-testid="vendor-commercial-kpi-grid" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-emerald-900">
              <IndianRupee className="h-3 w-3 shrink-0" />
              <span>{vText(lang, 'Live MRR / ARR', 'लाइव MRR / ARR')}</span>
            </p>
            <p data-testid="vendor-kpi-mrr" className="text-lg font-black text-emerald-950">
              {formatINR(snapshot.mrrINR)}
            </p>
            <p className="text-[10px] font-bold text-emerald-800">
              {vText(lang, `ARR ${formatINR(snapshot.projectedArrINR)} • ARPU ${formatINR(snapshot.arpuINR)}`, `ARR ${formatINR(snapshot.projectedArrINR)} • ARPU ${formatINR(snapshot.arpuINR)}`)}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-indigo-900">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>{vText(lang, 'Trial Conversion', 'ट्रायल से भुगतान')}</span>
            </p>
            <p data-testid="vendor-kpi-conversion" className="text-lg font-black text-indigo-950">
              {`${snapshot.trialConversionRatePct}%`}
            </p>
            <p className="text-[10px] font-bold text-indigo-800">
              {vText(
                lang,
                `${snapshot.activePaidCount} Paid • ${snapshot.activeTrialCount} Trial • ${snapshot.suspendedCount} Paused`,
                `${snapshot.activePaidCount} पेड • ${snapshot.activeTrialCount} ट्रायल • ${snapshot.suspendedCount} रुके`
              )}
            </p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-rose-900">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>{vText(lang, 'Revenue At Risk', 'जोखिम में आय')}</span>
            </p>
            <p data-testid="vendor-kpi-at-risk" className="text-lg font-black text-rose-950">
              {formatINR(snapshot.revenueAtRiskINR)}
            </p>
            <p className="text-[10px] font-bold text-rose-800">
              {vText(lang, 'Renewals <=15d + suspended', '15 दिन में रिन्यूअल + रुके खाते')}
            </p>
          </div>

          <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-cyan-900">
              <Layers className="h-3 w-3 shrink-0" />
              <span>{vText(lang, 'Cross-Sell Pipeline', 'क्रॉस-सेल अवसर')}</span>
            </p>
            <p data-testid="vendor-kpi-cross-sell" className="text-lg font-black text-cyan-950">
              {formatINR(snapshot.crossSellOpportunityINR)}
            </p>
            <p className="text-[10px] font-bold text-cyan-800">
              {vText(
                lang,
                `${snapshot.suiteMix.dualSuite} Dual Suite • ${snapshot.suiteMix.distributionOnly} Dist • ${snapshot.suiteMix.retailOnly} Retail`,
                `${snapshot.suiteMix.dualSuite} दोनों • ${snapshot.suiteMix.distributionOnly} डिस्ट • ${snapshot.suiteMix.retailOnly} रिटेल`
              )}
            </p>
          </div>
        </div>
      )}

      {/* 2. Control & Governance Posture Strip (1-tap jump to Settings & Support) */}
      <div
        data-testid="vendor-governance-posture-strip"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-2 font-bold text-slate-800">
          <span className="inline-flex items-center gap-1 text-indigo-900">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{vText(lang, 'Controls:', 'नियंत्रण:')}</span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${snapshot.governancePosture.allowPublicSignups ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}`}>
            {snapshot.governancePosture.allowPublicSignups
              ? vText(lang, 'Signups ON', 'साइनअप चालू')
              : vText(lang, 'Signups Invite-Only', 'साइनअप बंद')}
          </span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
            {vText(
              lang,
              `Kill-Switches: ${snapshot.governancePosture.activeKillSwitchesCount}`,
              `किल-स्विच: ${snapshot.governancePosture.activeKillSwitchesCount}`
            )}
          </span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-900">
            {vText(
              lang,
              `Module Requests: ${snapshot.governancePosture.pendingModuleRequestsCount}`,
              `मॉड्यूल अनुरोध: ${snapshot.governancePosture.pendingModuleRequestsCount}`
            )}
          </span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
            {vText(
              lang,
              `Free Spark Headroom: ~${snapshot.sparkHeadroom.estimatedFreeSlotsLeft} tenants`,
              `Spark मुफ़्त क्षमता: ~${snapshot.sparkHeadroom.estimatedFreeSlotsLeft} ग्राहक`
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => onJumpToSection('settings_safety')}
            className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-800 hover:bg-slate-100"
          >
            {vText(lang, 'Manage Controls', 'नियंत्रण बदलें')}
          </button>
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => onJumpToSection('plans_revenue')}
            className="min-h-[34px] rounded-lg bg-indigo-700 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-indigo-800"
          >
            {vText(lang, 'Plans & Keys', 'प्लान व कीज़')}
          </button>
        </div>
      </div>

      {/* 3. Prioritized Commercial Action Queue (Renewals, Trial Conversions & Cross-Sell) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold text-slate-900">
            {vText(
              lang,
              `Priority Commercial Actions (${visibleActions.length})`,
              `प्राथमिक कॉमर्शियल एक्शन (${visibleActions.length})`
            )}
          </p>
          <div className="flex gap-1 overflow-x-auto pb-0.5">
            {([
              ['ALL', 'All', 'सभी'],
              ['RENEWAL_DUE', 'Renewals', 'रिन्यूअल'],
              ['TRIAL_ENDING', 'Trials', 'ट्रायल'],
              ['CROSS_SELL_SUITE', 'Cross-Sell', 'क्रॉस-सेल'],
              ['REACTIVATE_SUSPENDED', 'Suspended', 'रुके']
            ] as const).map(([fid, en, hi]) => (
              <button
                key={fid}
                type="button"
                data-compact-touch="true"
                data-testid={`vendor-cmd-filter-${fid}`}
                onClick={() => setActionFilter(fid)}
                className={`min-h-[32px] shrink-0 rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${
                  actionFilter === fid
                    ? 'border-indigo-700 bg-indigo-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {vText(lang, en, hi)}
              </button>
            ))}
          </div>
        </div>

        {visibleActions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 p-3 text-center font-bold text-emerald-800">
            {vText(lang, 'No pending commercial actions in this view.', 'इस श्रेणी में अभी कोई कॉमर्शियल एक्शन बाकी नहीं है।')}
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto rf-independent-scroll pr-0.5">
            {visibleActions.slice(0, 12).map((act) => (
              <div
                key={act.id}
                data-testid={`vendor-cmd-action-${act.tenantId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${kindBadgeTone(act.kind)}`}>
                      {kindBadgeLabel(act.kind)}
                    </span>
                    <span className="truncate font-extrabold text-slate-900">{act.companyName}</span>
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {act.planId}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {isHi ? act.summaryHinglish : act.summaryEn}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`vendor-cmd-360-${act.tenantId}`}
                    onClick={() => onOpenCustomer360(act.tenantId)}
                    className="min-h-[38px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-extrabold text-indigo-900 hover:bg-indigo-100"
                  >
                    {vText(lang, '360°', '360°')}
                  </button>
                  <a
                    href={isHi ? act.whatsappUrlHinglish : act.whatsappUrlEn}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid={`vendor-cmd-wa-${act.tenantId}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-800"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{vText(lang, 'WhatsApp', 'WhatsApp')}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
