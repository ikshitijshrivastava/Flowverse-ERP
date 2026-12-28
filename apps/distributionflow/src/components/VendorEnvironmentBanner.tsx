import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Crown,
  ExternalLink,
  FlaskConical,
  Headphones,
  Home,
  IndianRupee,
  Layers,
  ShieldCheck,
  Users
} from 'lucide-react';
import type { AppLanguage, VendorRole } from '../types/domain';
import { tUi } from '../lib/uiTextDictionary';
import { formatINR } from '../lib/indianFormat';
import { VENDOR_ROLE_LABELS } from '../lib/vendorConsoleEngine';
import type { computeSaasRevenueMetrics } from '../lib/ownerConsoleEngine';
import type { VendorSectionId } from '../lib/vendorConsoleEngine';
import { vText } from '../lib/vendorRedesignEngine';
import { buildVendorEnvironmentMeta } from '../lib/vendorSystemHealthEngine';

interface BannerProps {
  demoMode: boolean;
  lang: AppLanguage;
  healthStatus?: 'HEALTHY' | 'ATTENTION' | 'CRITICAL';
  onOpenSystemHealth?: () => void;
}

export const VendorEnvironmentBanner: React.FC<BannerProps> = ({
  demoMode,
  lang,
  healthStatus = 'HEALTHY',
  onOpenSystemHealth
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [detailsOpenMobile, setDetailsOpenMobile] = useState(false);
  const meta = buildVendorEnvironmentMeta(demoMode);
  const isDemo = meta.mode === 'DEMO';

  const healthLabel =
    healthStatus === 'CRITICAL'
      ? vText(lang, 'System Health: Action Needed', 'सिस्टम हेल्थ: तुरंत जाँचें')
      : healthStatus === 'ATTENTION'
        ? vText(lang, 'System Health: Attention', 'सिस्टम हेल्थ: ध्यान दें')
        : vText(lang, 'System Health: All Green', 'सिस्टम हेल्थ: सब ठीक');

  const healthPillCls =
    healthStatus === 'CRITICAL'
      ? 'bg-rose-600 text-white'
      : healthStatus === 'ATTENTION'
        ? 'bg-amber-600 text-white'
        : 'bg-emerald-700 text-white';

  return (
    <div
      role="status"
      data-testid="vendor-environment-banner"
      data-env-mode={meta.mode}
      className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 rounded-2xl border-2 px-3 py-2.5 sm:px-4 sm:py-3 text-xs shadow-sm ${
        isDemo
          ? 'border-amber-400 bg-amber-50 text-amber-950'
          : 'border-emerald-400 bg-emerald-50 text-emerald-950'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div
          className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${
            isDemo ? 'bg-amber-500 text-slate-950' : 'bg-emerald-700 text-white'
          }`}
        >
          {isDemo ? <FlaskConical className="h-4 w-4 sm:h-5 sm:w-5" /> : <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span
              data-testid="vendor-environment-badge"
              className={`inline-flex w-fit whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide ${
                isDemo ? 'bg-amber-500 text-slate-950' : 'bg-emerald-700 text-white'
              }`}
            >
              {isHi ? meta.badgeHinglish : meta.badgeEn}
            </span>
            <p className="font-extrabold text-slate-900 leading-snug">
              {isHi ? meta.titleHinglish : meta.titleEn}
            </p>
            <button
              type="button"
              data-compact-touch="true"
              data-testid="vendor-env-details-toggle"
              onClick={() => setDetailsOpenMobile((v) => !v)}
              className="ml-auto inline-flex min-h-[28px] items-center gap-0.5 rounded-lg border border-slate-300/80 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 sm:hidden"
            >
              <span>{detailsOpenMobile ? vText(lang, 'Hide', 'छिपाएँ') : vText(lang, 'Info', 'विवरण')}</span>
              {detailsOpenMobile ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
          <p className={`${detailsOpenMobile ? 'block' : 'hidden'} sm:block text-[11px] font-semibold opacity-90 leading-relaxed`}>
            {isHi ? meta.descriptionHinglish : meta.descriptionEn}
          </p>
        </div>
      </div>

      {onOpenSystemHealth && (
        <button
          type="button"
          data-compact-touch="true"
          data-testid="vendor-env-health-jump-btn"
          onClick={onOpenSystemHealth}
          className={`inline-flex min-h-[38px] sm:min-h-[44px] w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 sm:py-2 text-xs font-extrabold shadow-sm ${healthPillCls}`}
        >
          <Activity className="h-4 w-4 shrink-0" />
          <span className="truncate">{healthLabel}</span>
        </button>
      )}
    </div>
  );
};

interface QuickNavProps {
  lang: AppLanguage;
  activeSection: VendorSectionId;
  allowedSections: VendorSectionId[];
  canViewRevenue: boolean;
  onSelectSection: (sec: VendorSectionId) => void;
}

export const VendorTabletQuickNav: React.FC<QuickNavProps> = ({
  lang,
  activeSection,
  allowedSections,
  canViewRevenue,
  onSelectSection
}) => {
  const items: Array<{
    id: VendorSectionId;
    labelEn: string;
    labelHi: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', labelEn: 'Home', labelHi: 'होम', Icon: Home },
    { id: 'customers', labelEn: 'Customers', labelHi: 'ग्राहक', Icon: Users },
    {
      id: 'plans_revenue',
      labelEn: canViewRevenue ? 'Revenue' : 'Plans',
      labelHi: canViewRevenue ? 'आय' : 'प्लान',
      Icon: canViewRevenue ? IndianRupee : Layers
    },
    { id: 'support_tools', labelEn: 'Support', labelHi: 'सपोर्ट', Icon: Headphones },
    { id: 'settings_safety', labelEn: 'Health', labelHi: 'हेल्थ', Icon: Activity }
  ];

  const visible = items.filter((it) => allowedSections.includes(it.id));
  if (visible.length === 0) return null;

  return (
    <nav
      aria-label={vText(lang, 'Vendor Quick Navigation', 'वेंडर त्वरित नेविगेशन')}
      data-testid="vendor-tablet-quick-nav"
      className="fixed bottom-0 left-0 right-0 z-30 mx-auto flex w-full items-center justify-around gap-1 border-t border-slate-300 bg-white/95 px-1.5 py-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur safe-area-bottom md:sticky md:bottom-2 md:rounded-2xl md:border md:shadow-lg lg:hidden print:hidden"
    >
      {visible.map(({ id, labelEn, labelHi, Icon }) => {
        const active = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            data-testid={`vendor-quick-nav-${id}`}
            onClick={() => onSelectSection(id)}
            className={`flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10px] sm:text-[11px] font-extrabold transition ${
              active
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate max-w-full">{vText(lang, labelEn, labelHi)}</span>
          </button>
        );
      })}
    </nav>
  );
};


interface ExecutiveHeaderProps {
  lang: AppLanguage;
  demoMode: boolean;
  activeVendorRole: VendorRole;
  canViewRevenue: boolean;
  canLaunchDemo: boolean;
  metrics: ReturnType<typeof computeSaasRevenueMetrics>;
  receiptCount: number;
  onSwitchDemoVendorRole?: (role: VendorRole) => void;
  onLaunchCustomerDemo?: () => void;
}

export const VendorExecutiveHeader: React.FC<ExecutiveHeaderProps> = ({
  lang,
  demoMode,
  activeVendorRole,
  canViewRevenue,
  canLaunchDemo,
  metrics,
  receiptCount,
  onSwitchDemoVendorRole,
  onLaunchCustomerDemo
}) => {
  const [mobileKpisOpen, setMobileKpisOpen] = useState(false);
  const saasBillingInvoices = { length: receiptCount };
  return (
      <div className="rounded-2xl bg-slate-900 p-3.5 sm:p-5 text-white shadow-sm space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500">
              <Crown className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="truncate text-sm sm:text-base font-bold">{tUi(lang, 'ui_parent_company_vendor_console_a308')}</h2>
                <span className="inline-flex whitespace-nowrap rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-300">
                  {VENDOR_ROLE_LABELS[activeVendorRole]}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-300">
                {vText(
                  lang,
                  `Exclusive Software Vendor Operations — Customers, Subscriptions, Revenue, Support & System Health${demoMode ? ' • Vendor Demo Mode' : ' • Live Firestore Verified'}`,
                  `सॉफ़्टवेयर Vendor संचालन — ग्राहक, सदस्यता, राजस्व, सपोर्ट और सिस्टम हेल्थ${demoMode ? ' • डेमो मोड' : ' • लाइव Firestore सत्यापित'}`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <button
              type="button"
              data-compact-touch="true"
              data-testid="vendor-exec-kpis-toggle"
              onClick={() => setMobileKpisOpen((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 md:hidden"
            >
              <span>{mobileKpisOpen ? vText(lang, 'Hide KPIs', 'KPI छिपाएँ') : vText(lang, 'Show KPIs', 'KPI दिखाएँ')}</span>
              {mobileKpisOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {/* Demo Mode 5-Role Vendor Organization Switcher */}
            {demoMode && onSwitchDemoVendorRole && (
              <select
                aria-label="Switch Vendor Organization Role"
                value={activeVendorRole}
                onChange={(e) => onSwitchDemoVendorRole(e.target.value as VendorRole)}
                className="min-h-[36px] rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white"
              >
                {(Object.keys(VENDOR_ROLE_LABELS) as VendorRole[]).map((r) => (
                  <option key={r} value={r}>{VENDOR_ROLE_LABELS[r]}</option>
                ))}
              </select>
            )}

            {/* ONE-WAY VENDOR -> DISTRIBUTOR DEMO LAUNCHER (Sales Pitch Mode) */}
            {canLaunchDemo && onLaunchCustomerDemo && (
              <button
                type="button"
                data-compact-touch="true"
                onClick={onLaunchCustomerDemo}
                className="flex min-h-[34px] sm:min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1 text-[11px] sm:text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tUi(lang, 'ui_launch_distributor_demo_pitch_46f7')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Role-Aware Executive KPI Strip (Collapsible on mobile phones, always visible on tablets/laptops!) */}
        <div
          data-testid="vendor-exec-kpi-strip"
          className={`${mobileKpisOpen ? 'grid' : 'hidden'} md:grid grid-cols-2 gap-2.5 sm:gap-3 text-xs ${canViewRevenue ? 'md:grid-cols-5' : 'md:grid-cols-3'}`}
        >
          {canViewRevenue && (
            <div className="rounded-xl bg-white/10 p-2.5 sm:p-3">
              <p className="text-slate-300">{tUi(lang, 'ui_monthly_recurring_mrr_ad79')}</p>
              <p className="mt-1 text-base sm:text-lg font-bold">{formatINR(metrics.mrrINR)}</p>
              <p className="text-[11px] text-indigo-300">ARR: {formatINR(metrics.arrINR)}</p>
            </div>
          )}
          <div className="rounded-xl bg-white/10 p-2.5 sm:p-3">
            <p className="text-slate-300">{tUi(lang, 'ui_paid_active_tenants_865a')}</p>
            <p className="mt-1 text-base sm:text-lg font-bold text-emerald-300">{metrics.activePaidTenants}</p>
            <p className="text-[11px] text-slate-300">Total Orgs: {metrics.totalTenants}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-2.5 sm:p-3">
            <p className="text-slate-300">{tUi(lang, 'ui_trial_suspended_9c8b')}</p>
            <p className="mt-1 text-base sm:text-lg font-bold text-amber-300">{metrics.trialTenants} / {metrics.suspendedTenants}</p>
            <p className="text-[11px] text-slate-300">{tUi(lang, 'ui_conversion_pipeline_d4c4')}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-2.5 sm:p-3">
            <p className="text-slate-300">{tUi(lang, 'ui_active_platform_users_375f')}</p>
            <p className="mt-1 text-base sm:text-lg font-bold">{metrics.totalActiveUsers}</p>
            <p className="text-[11px] text-slate-300">Spark Load: {metrics.sparkCapacityUsedPercent}%</p>
          </div>
          {canViewRevenue && (
            <div className="rounded-xl bg-white/10 p-2.5 sm:p-3">
              <p className="text-slate-300">{tUi(lang, 'ui_collected_saas_revenue_bb2a')}</p>
              <p className="mt-1 text-base sm:text-lg font-bold text-emerald-300">{formatINR(metrics.collectedRevenueINR)}</p>
              <p className="text-[11px] text-slate-300">{saasBillingInvoices.length} Receipt(s)</p>
            </div>
          )}
        </div>
      </div>
  );
};
