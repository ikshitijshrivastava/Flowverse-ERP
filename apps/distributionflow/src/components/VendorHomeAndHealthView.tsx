import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Headphones,
  IndianRupee,
  MessageCircle,
  PhoneCall,
  ShieldAlert,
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
  buildWhoToCallThisWeekList,
  computeFairUseGuardSummary,
  computeCustomerHealthScore,
  computeVendorHomeFourTiles,
  vText
} from '../lib/vendorRedesignEngine';
import { formatINR } from '../lib/indianFormat';
import { VirtualList } from './VirtualList';
import { VendorCommercialCommandPanel } from './VendorCommercialCommandPanel';

interface Props {
  lang: AppLanguage;
  organisations: TenantOrganisation[];
  tickets: VendorSupportTicket[];
  invoices: SaasBillingInvoice[];
  canViewRevenue: boolean;
  latestAppVersion?: string;
  platformConfig?: PlatformCommercialConfig | null;
  effectivePlans?: Partial<Record<SubscriptionPlanId, SubscriptionPlan>>;
  onJumpToSection: (section: 'customers' | 'plans_revenue' | 'support_tools' | 'settings_safety', filter?: 'ALL' | 'ATTENTION' | 'TRIALS') => void;
  onOpenCustomer360: (tenantId: string) => void;
}

export const VendorHomeAndHealthView: React.FC<Props> = ({
  lang,
  organisations,
  tickets,
  invoices,
  canViewRevenue,
  latestAppVersion,
  platformConfig,
  effectivePlans,
  onJumpToSection,
  onOpenCustomer360
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const tiles = useMemo(
    () => computeVendorHomeFourTiles({ organisations, tickets, invoices, latestAppVersion }),
    [organisations, tickets, invoices, latestAppVersion]
  );
  const whoToCall = useMemo(
    () => buildWhoToCallThisWeekList(organisations, latestAppVersion, invoices),
    [organisations, latestAppVersion, invoices]
  );
  const fairUse = useMemo(
    () => computeFairUseGuardSummary(organisations),
    [organisations]
  );

  return (
    <div data-testid="vendor-home-screen" className="space-y-5 text-xs">
      {fairUse.projectStatus !== 'SAFE' && (
        <div
          data-testid="vendor-home-fair-use-alert"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 font-bold ${
            fairUse.projectStatus === 'CRITICAL_90'
              ? 'border-rose-400 bg-rose-50 text-rose-950'
              : 'border-amber-400 bg-amber-50 text-amber-950'
          }`}
        >
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>
              {vText(
                lang,
                `Spark Free Quota Alert: Project at ${fairUse.projectReadPercent}% reads (${fairUse.totalReadsToday.toLocaleString('en-IN')} / 50,000) & ${fairUse.projectWritePercent}% writes (${fairUse.totalWritesToday.toLocaleString('en-IN')} / 20,000).`,
                `Spark मुफ़्त कोटा चेतावनी: आज ${fairUse.projectReadPercent}% रीड्स और ${fairUse.projectWritePercent}% राइट्स उपयोग हो चुके हैं।`
              )}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onJumpToSection('settings_safety')}
            className="min-h-[44px] rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white"
          >
            {vText(lang, 'Open Fair-Use Guard', 'Fair-Use गार्ड खोलें')}
          </button>
        </div>
      )}

      <div data-testid="vendor-home-four-tiles" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          data-testid="vendor-tile-attention"
          onClick={() => onJumpToSection('customers', 'ATTENTION')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border-2 border-rose-200 bg-white p-4 text-left shadow-sm transition hover:border-rose-400 hover:bg-rose-50/40"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-extrabold text-slate-900">
              {vText(lang, 'Customers needing attention', 'ध्यान देने वाले ग्राहक')}
            </span>
            <AlertTriangle className="h-5 w-5 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-700">{tiles.customersNeedingAttentionCount}</p>
          <p className="text-[11px] font-semibold text-slate-600">
            {vText(lang, 'Low health, sync errors or suspended', 'कम हेल्थ, sync एरर या सस्पेंडेड')}
          </p>
        </button>

        <button
          type="button"
          data-testid="vendor-tile-trials"
          onClick={() => onJumpToSection('customers', 'TRIALS')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border-2 border-amber-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:bg-amber-50/40"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-extrabold text-slate-900">
              {vText(lang, 'Trials ending', 'समाप्त होने वाले ट्रायल')}
            </span>
            <CalendarClock className="h-5 w-5 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-700">{tiles.trialsEndingCount}</p>
          <p className="text-[11px] font-semibold text-slate-600">
            {vText(lang, 'Ending within 7 days — tap to follow up', '7 दिनों में समाप्त — संपर्क करें')}
          </p>
        </button>

        <button
          type="button"
          data-testid="vendor-tile-requests"
          onClick={() => onJumpToSection('support_tools')}
          className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border-2 border-indigo-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-400 hover:bg-indigo-50/40"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-extrabold text-slate-900">
              {vText(lang, 'Requests to answer', 'जवाब देने वाले अनुरोध')}
            </span>
            <Headphones className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-indigo-700">{tiles.requestsToAnswerCount}</p>
          <p className="text-[11px] font-semibold text-slate-600">
            {vText(lang, 'Open support & module enable requests', 'सपोर्ट व मॉड्यूल चालू करने के अनुरोध')}
          </p>
        </button>

        {canViewRevenue ? (
          <button
            type="button"
            data-testid="vendor-tile-revenue"
            onClick={() => onJumpToSection('plans_revenue')}
            className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border-2 border-emerald-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <div className="flex w-full items-center justify-between">
              <span className="font-extrabold text-slate-900">
                {vText(lang, 'Revenue this month', 'इस महीने की आय')}
              </span>
              <IndianRupee className="h-5 w-5 text-emerald-700" />
            </div>
            <p className="text-2xl font-black text-emerald-700">{formatINR(tiles.revenueThisMonthINR)}</p>
            <p className="text-[11px] font-semibold text-slate-600">
              {vText(
                lang,
                `${tiles.invoicesThisMonthCount} receipt(s) • GST ${formatINR(tiles.gstThisMonthINR)}`,
                `${tiles.invoicesThisMonthCount} रसीद • GST ${formatINR(tiles.gstThisMonthINR)}`
              )}
            </p>
          </button>
        ) : (
          <button
            type="button"
            data-testid="vendor-tile-health-overview"
            onClick={() => onJumpToSection('customers', 'ALL')}
            className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border-2 border-emerald-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-400"
          >
            <div className="flex w-full items-center justify-between">
              <span className="font-extrabold text-slate-900">
                {vText(lang, 'Active customers', 'सक्रिय ग्राहक')}
              </span>
              <TrendingUp className="h-5 w-5 text-emerald-700" />
            </div>
            <p className="text-2xl font-black text-emerald-700">{organisations.length}</p>
            <p className="text-[11px] font-semibold text-slate-600">
              {vText(lang, 'Tap to open Customer 360 directory', 'Customer 360 सूची खोलें')}
            </p>
          </button>
        )}
      </div>

      <VendorCommercialCommandPanel
        lang={lang}
        organisations={organisations}
        invoices={invoices}
        tickets={tickets}
        platformConfig={platformConfig}
        effectivePlans={effectivePlans}
        canViewRevenue={canViewRevenue}
        onOpenCustomer360={onOpenCustomer360}
        onJumpToSection={onJumpToSection}
      />

      <div data-testid="vendor-who-to-call-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PhoneCall className="h-5 w-5 text-indigo-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, `Who to Call This Week (${whoToCall.length})`, `इस सप्ताह किन ग्राहकों को कॉल करें (${whoToCall.length})`)}
              </h3>
              <p className="text-[11px] text-slate-500">
                {vText(
                  lang,
                  'Ranked by Customer Health Score (usage, sync errors, app version age & payment status).',
                  'उपयोग, sync एरर, ऐप वर्ज़न और पेमेंट स्थिति से हेल्थ स्कोर के अनुसार।'
                )}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
            {vText(lang, `Spark Quota: ${fairUse.projectReadPercent}% R / ${fairUse.projectWritePercent}% W`, `Spark कोटा: ${fairUse.projectReadPercent}% R / ${fairUse.projectWritePercent}% W`)}
          </span>
        </div>

        {whoToCall.length === 0 ? (
          <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 p-4 text-center font-bold text-emerald-800">
            {vText(lang, 'All customers are healthy right now — no urgent calls needed!', 'अभी सभी ग्राहक स्वस्थ हैं — कोई ज़रूरी कॉल बाकी नहीं!')}
          </p>
        ) : (
          <VirtualList
            testId="vendor-who-to-call-virtual-list"
            items={whoToCall}
            itemHeightPx={88}
            containerHeightPx={Math.min(360, Math.max(100, whoToCall.length * 88))}
            getKey={(item) => item.org.tenantId}
            renderItem={(item) => {
              const reason = isHi ? item.health.reasonsHinglish[0] : item.health.reasonsEn[0];
              const badgeTone =
                item.health.status === 'AT_RISK'
                  ? 'bg-rose-100 text-rose-900'
                  : 'bg-amber-100 text-amber-900';
              return (
                <div className="flex h-[82px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeTone}`}>
                        {item.health.score}/100
                      </span>
                      <p className="truncate font-extrabold text-slate-900">{item.org.companyName}</p>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-600">{reason}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`who-to-call-360-${item.org.tenantId}`}
                      onClick={() => onOpenCustomer360(item.org.tenantId)}
                      className="min-h-[44px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-900 hover:bg-indigo-100"
                    >
                      360°
                    </button>
                    <a
                      href={isHi ? item.whatsappUrlHinglish : item.whatsappUrlEn}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`who-to-call-wa-${item.org.tenantId}`}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-800"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            }}
          />
        )}
      </div>
    </div>
  );
};


interface VirtualCustomersProps {
  lang: AppLanguage;
  organisations: TenantOrganisation[];
  invoices: SaasBillingInvoice[];
  latestAppVersion?: string;
  onOpenCustomer360: (tenantId: string) => void;
}

export const VendorVirtualCustomersCard: React.FC<VirtualCustomersProps> = ({
  lang,
  organisations: filteredDirectoryOrgs,
  invoices: saasBillingInvoices,
  latestAppVersion,
  onOpenCustomer360: setCustomer360TenantId
}) => {
  const platformConfig = { latestAppVersion };
  return (
            <div data-testid="vendor-virtual-customers-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
              <p className="font-extrabold text-slate-900">
                {vText(lang, 'Fast Virtual Customer List — Tap any customer for Customer 360° & Wizards', 'तेज़ वर्चुअल ग्राहक सूची — Customer 360° व विज़ार्ड के लिए टैप करें')}
              </p>
              <VirtualList
                testId="vendor-customers-virtual-list"
                items={filteredDirectoryOrgs}
                itemHeightPx={84}
                containerHeightPx={Math.min(360, Math.max(92, filteredDirectoryOrgs.length * 84))}
                getKey={(o) => o.tenantId}
                renderItem={(o) => {
                  const h = computeCustomerHealthScore(o, platformConfig.latestAppVersion, saasBillingInvoices);
                  return (
                    <div className="flex h-[78px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            h.status === 'HEALTHY' ? 'bg-emerald-100 text-emerald-900' : h.status === 'WATCH' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'
                          }`}>
                            {h.score}/100
                          </span>
                          <p className="truncate font-extrabold text-slate-900">{o.companyName}</p>
                        </div>
                        <p className="truncate text-[11px] text-slate-600">
                          {o.planId} • {o.status} • {o.customerType || 'DISTRIBUTOR'} • {o.activeUsersCount} users
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          data-testid={`open-c360-btn-${o.tenantId}`}
                          onClick={() => setCustomer360TenantId(o.tenantId)}
                          className="min-h-[44px] rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-indigo-800"
                        >
                          {vText(lang, 'Customer 360°', '360° खोलें')}
                        </button>
                      </div>
                    </div>
                  );
                }}
              />
            </div>
  );
};
