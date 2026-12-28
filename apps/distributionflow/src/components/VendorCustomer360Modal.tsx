import React, { useMemo, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Globe,
  MessageCircle,
  Plus,
  Shield,
  Sliders,
  X
} from 'lucide-react';
import type {
  AppLanguage,
  SaasBillingInvoice,
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  VendorChangeLog,
  VendorRole
} from '../types/domain';
import {
  applyTenantFairUseLimit,
  buildVendorCallWhatsAppUrl,
  computeCustomerHealthScore,
  computeFairUseGuardSummary,
  vText
} from '../lib/vendorRedesignEngine';
import { getEnabledProductsForTenant, resolveTenantEntitlements } from '../lib/entitlementsEngine';
import { buildVendorSiteTelemetryRows } from '../lib/vendorSiteTelemetry';
import { ALL_FEATURE_FLAGS, hasEffectiveFeature } from '../lib/ownerConsoleEngine';
import { getIstDateTimeIso } from '../lib/istDate';
import { generateDocumentId } from '../lib/idGenerator';
import { VirtualList } from './VirtualList';

export type CustomerWizardKind = 'GRANT_PRODUCT_TRIAL' | 'CHANGE_PLAN' | 'SUSPEND_REACTIVATE';

interface Props {
  org: TenantOrganisation;
  allOrganisations: TenantOrganisation[];
  lang: AppLanguage;
  actorName: string;
  actorRole: VendorRole;
  canManagePlans: boolean;
  canSuspend: boolean;
  effectivePlans: Record<SubscriptionPlanId, SubscriptionPlan>;
  invoices: SaasBillingInvoice[];
  changeLogs: VendorChangeLog[];
  onClose: () => void;
  onLaunchWizard: (kind: CustomerWizardKind, org: TenantOrganisation) => void;
  onUpdateTenant: (nextOrg: TenantOrganisation, undoLabelEn: string, undoLabelHi: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorCustomer360Modal: React.FC<Props> = ({
  org,
  allOrganisations,
  lang,
  actorName,
  actorRole,
  canManagePlans,
  canSuspend,
  effectivePlans,
  invoices,
  changeLogs,
  onClose,
  onLaunchWizard,
  onUpdateTenant,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const health = useMemo(() => computeCustomerHealthScore(org, undefined, invoices), [org, invoices]);
  const ent = useMemo(() => resolveTenantEntitlements(org, effectivePlans), [org, effectivePlans]);
  const enabledProducts = useMemo(() => getEnabledProductsForTenant(org), [org]);
  const telemetry = useMemo(() => buildVendorSiteTelemetryRows([org])[0], [org]);
  const fairUseRow = useMemo(
    () => computeFairUseGuardSummary(allOrganisations).rows.find((r) => r.tenantId === org.tenantId),
    [allOrganisations, org.tenantId]
  );

  const [readLimitDraft, setReadLimitDraft] = useState<number>(fairUseRow?.dailyReadLimit ?? 5000);
  const [writeLimitDraft, setWriteLimitDraft] = useState<number>(fairUseRow?.dailyWriteLimit ?? 2000);
  const [softWarnDraft, setSoftWarnDraft] = useState<boolean>(fairUseRow?.softWarningEnabled ?? true);

  const tenantLogs = useMemo(
    () => changeLogs.filter((l) => l.targetId === org.tenantId),
    [changeLogs, org.tenantId]
  );

  const plan = effectivePlans[org.planId];
  const enabledModuleEntries = ent ? Object.entries(ent.modules).filter(([, on]) => Boolean(on)) : [];
  const totalModulesCount = ent ? Object.keys(ent.modules).length : 0;

  const quotas = [
    {
      label: vText(lang, 'Active Users', 'सक्रिय यूज़र'),
      used: org.activeUsersCount,
      max: org.customMaxUsers ?? ent?.quotas.maxUsers ?? plan?.maxUsers ?? 5
    },
    {
      label: vText(lang, 'Warehouses / Shops', 'गोदाम / दुकानें'),
      used: org.warehousesCount,
      max: org.customMaxWarehouses ?? ent?.quotas.maxWarehouses ?? plan?.maxWarehouses ?? 1
    },
    {
      label: vText(lang, 'Monthly Bills', 'मासिक bills'),
      used: org.monthlyInvoicesCount,
      max: org.customMaxMonthlyInvoices ?? ent?.quotas.maxMonthlyInvoices ?? plan?.maxMonthlyInvoices ?? 500
    },
    {
      label: vText(lang, 'Daily Reads (Fair-Use)', 'दैनिक रीड्स (Fair-Use)'),
      used: fairUseRow?.readsToday ?? 0,
      max: fairUseRow?.dailyReadLimit ?? 5000
    }
  ];

  const handleAddSupportNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = noteInput.trim();
    if (clean.length < 3) return;
    const nextNotes = [
      {
        id: generateDocumentId('snote'),
        text: clean,
        authorName: actorName,
        authorRole: actorRole,
        createdAt: getIstDateTimeIso()
      },
      ...(org.supportNotes ?? [])
    ].slice(0, 50);
    await onUpdateTenant(
      { ...org, supportNotes: nextNotes },
      `Added support note for ${org.companyName}`,
      `${org.companyName} के लिए सपोर्ट नोट जोड़ा गया`
    );
    setNoteInput('');
  };

  const handleSaveFairUse = async () => {
    const nextOrg = applyTenantFairUseLimit(org, {
      dailyReadLimit: readLimitDraft,
      dailyWriteLimit: writeLimitDraft,
      softWarningEnabled: softWarnDraft
    });
    await onUpdateTenant(
      nextOrg,
      `Updated Fair-Use limit for ${org.companyName}`,
      `${org.companyName} की Fair-Use सीमा अपडेट हुई`
    );
    onNotify(vText(lang, `Saved daily fair-use limits for ${org.companyName}.`, `${org.companyName} की दैनिक सीमा सेव हुई।`));
  };

  const handleToggleAdvancedOverride = async (flag: SaasFeatureFlag) => {
    const cur = hasEffectiveFeature(org, flag);
    const nextOrg: TenantOrganisation = {
      ...org,
      featureOverrides: { ...(org.featureOverrides ?? {}), [flag]: !cur },
      lastOverrideReason: `Advanced switch toggled by ${actorName}`
    };
    await onUpdateTenant(
      nextOrg,
      `Toggled ${flag} on ${org.companyName}`,
      `${org.companyName} पर ${flag} बदला गया`
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="vendor-customer-360-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl space-y-4 text-xs sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-900">
                {tUi(lang, 'ui_customer_360_9697')}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                health.status === 'HEALTHY' ? 'bg-emerald-100 text-emerald-900' : health.status === 'WATCH' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'
              }`}>
                {vText(lang, `Health ${health.score}/100`, `हेल्थ ${health.score}/100`)}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                {org.planId} • {org.status}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">{org.companyName}</h3>
            <p className="text-[11px] text-slate-500">
              {org.ownerEmail} {org.ownerPhone ? `• ${org.ownerPhone}` : ''} • GSTIN: {org.gstin}
            </p>
          </div>
          <button
            type="button"
            data-testid="customer-360-close-btn"
            onClick={onClose}
            aria-label="Close Customer 360"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManagePlans && (
            <>
              <button
                type="button"
                data-testid="c360-wizard-grant-btn"
                onClick={() => onLaunchWizard('GRANT_PRODUCT_TRIAL', org)}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-3.5 py-2 font-extrabold text-white hover:bg-emerald-800"
              >
                {vText(lang, 'Grant Product / Trial', 'प्रोडक्ट / ट्रायल दें')}
              </button>
              <button
                type="button"
                data-testid="c360-wizard-plan-btn"
                onClick={() => onLaunchWizard('CHANGE_PLAN', org)}
                className="min-h-[44px] rounded-xl bg-indigo-700 px-3.5 py-2 font-extrabold text-white hover:bg-indigo-800"
              >
                {vText(lang, 'Change Plan', 'प्लान बदलें')}
              </button>
            </>
          )}
          {canSuspend && (
            <button
              type="button"
              data-testid="c360-wizard-suspend-btn"
              onClick={() => onLaunchWizard('SUSPEND_REACTIVATE', org)}
              className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 font-extrabold ${
                org.status === 'SUSPENDED'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              {org.status === 'SUSPENDED'
                ? vText(lang, 'Reactivate Account', 'खाता दोबारा चालू करें')
                : vText(lang, 'Suspend Account', 'खाता निलंबित करें')}
            </button>
          )}
          <a
            href={buildVendorCallWhatsAppUrl(org, isHi ? health.reasonsHinglish[0] : health.reasonsEn[0], lang)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 font-extrabold text-emerald-900"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <p className="font-extrabold text-slate-900">
              {vText(lang, 'Plan, Products & Modules', 'प्लान, प्रोडक्ट और मॉड्यूल')}
            </p>
            <p>
              <strong>{vText(lang, 'Products:', 'प्रोडक्ट:')}</strong>{' '}
              {enabledProducts.length > 0 ? enabledProducts.join(', ') : 'None'}
            </p>
            <p>
              <strong>{vText(lang, 'Active Modules:', 'चालू मॉड्यूल:')}</strong>{' '}
              {enabledModuleEntries.length} / {totalModulesCount}
            </p>
            <p className="text-[11px] text-slate-600">
              {vText(lang, 'Expiry:', 'समाप्ति:')} {org.trialEndsAt || org.licenseExpiresAt || '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <Globe className="h-4 w-4 text-indigo-700" />
              <span>{vText(lang, 'Sites, App Versions & Sync Health', 'वेबसाइट वर्ज़न और Sync स्थिति')}</span>
            </p>
            <p>
              <strong>DistributionFlow:</strong> {telemetry?.distributionFlowVersion} ({telemetry?.distributionFlowLastSeen})
            </p>
            <p>
              <strong>RetailFlow:</strong> {telemetry?.retailFlowVersion} ({telemetry?.retailFlowLastSeen})
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span data-testid="c360-sync-errors" className={`rounded-lg px-2 py-1 font-bold ${(org.syncErrorCount ?? 0) > 0 ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900'}`}>
                {vText(lang, `Sync Errors: ${org.syncErrorCount ?? 0}`, `Sync एरर: ${org.syncErrorCount ?? 0}`)}
              </span>
              <span data-testid="c360-unsynced-bills" className={`rounded-lg px-2 py-1 font-bold ${(org.unsyncedBillsCount ?? 0) > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                {vText(lang, `Unsynced Bills: ${org.unsyncedBillsCount ?? 0}`, `अनसिंक्ड bills: ${org.unsyncedBillsCount ?? 0}`)}
              </span>
            </div>
          </div>
        </div>

        <div data-testid="c360-quota-bars" className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
            <Activity className="h-4 w-4 text-emerald-700" />
            <span>{vText(lang, 'Quotas & Fair-Use Usage Bars', 'कोटा और उपयोग बार')}</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {quotas.map((q) => {
              const pct = Math.min(100, Math.round((q.used / Math.max(1, q.max)) * 100));
              const barColor = pct >= 90 ? 'bg-rose-600' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-600';
              return (
                <div key={q.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>{q.label}</span>
                    <span className="font-mono">{q.used.toLocaleString('en-IN')} / {q.max.toLocaleString('en-IN')} ({pct}%)</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {canManagePlans && (
            <div className="mt-2 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-2.5">
              <label className="space-y-1">
                <span className="block text-[11px] font-bold text-slate-600">{vText(lang, 'Daily Read Limit', 'दैनिक रीड सीमा')}</span>
                <input
                  type="number"
                  data-testid="c360-fair-use-reads-input"
                  value={readLimitDraft}
                  onChange={(e) => setReadLimitDraft(Number(e.target.value) || 1000)}
                  className="min-h-[44px] w-32 rounded-xl border border-slate-300 px-3 text-base"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-bold text-slate-600">{vText(lang, 'Daily Write Limit', 'दैनिक राइट सीमा')}</span>
                <input
                  type="number"
                  data-testid="c360-fair-use-writes-input"
                  value={writeLimitDraft}
                  onChange={(e) => setWriteLimitDraft(Number(e.target.value) || 500)}
                  className="min-h-[44px] w-32 rounded-xl border border-slate-300 px-3 text-base"
                />
              </label>
              <label className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3">
                <input
                  type="checkbox"
                  checked={softWarnDraft}
                  onChange={(e) => setSoftWarnDraft(e.target.checked)}
                />
                <span className="font-bold text-slate-700">{vText(lang, 'Soft warning', 'सॉफ़्ट चेतावनी')}</span>
              </label>
              <button
                type="button"
                data-testid="c360-save-fair-use-btn"
                onClick={() => void handleSaveFairUse()}
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 font-extrabold text-white"
              >
                {vText(lang, 'Save Limit', 'सीमा सेव करें')}
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
            <p className="font-extrabold text-slate-900">
              {vText(lang, `Support Notes (${(org.supportNotes ?? []).length})`, `सपोर्ट नोट्स (${(org.supportNotes ?? []).length})`)}
            </p>
            <form onSubmit={(e) => void handleAddSupportNote(e)} className="flex gap-1.5">
              <input
                type="text"
                data-testid="c360-support-note-input"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={vText(lang, 'Add call or support note...', 'कॉल या सपोर्ट नोट लिखें...')}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-base"
              />
              <button
                type="submit"
                data-testid="c360-support-note-add-btn"
                className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-700 px-3 py-2 font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
            {(org.supportNotes ?? []).length === 0 ? (
              <p className="text-[11px] text-slate-500">{vText(lang, 'No support notes yet.', 'अभी कोई सपोर्ट नोट नहीं है।')}</p>
            ) : (
              <VirtualList
                items={org.supportNotes ?? []}
                itemHeightPx={56}
                containerHeightPx={Math.min(180, (org.supportNotes ?? []).length * 56)}
                getKey={(n) => n.id}
                renderItem={(n) => (
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
                    <p className="truncate font-bold text-slate-900">{n.text}</p>
                    <p className="text-[10px] text-slate-500">{n.authorName} • {n.createdAt.slice(0, 16).replace('T', ' ')}</p>
                  </div>
                )}
              />
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
            <p className="font-extrabold text-slate-900">
              {vText(lang, `Recent Changes (${tenantLogs.length})`, `हाल के बदलाव (${tenantLogs.length})`)}
            </p>
            {tenantLogs.length === 0 ? (
              <p className="text-[11px] text-slate-500">{vText(lang, 'No recent changes recorded for this customer.', 'इस ग्राहक के हाल के कोई बदलाव दर्ज नहीं हैं।')}</p>
            ) : (
              <VirtualList
                items={tenantLogs}
                itemHeightPx={58}
                containerHeightPx={Math.min(180, tenantLogs.length * 58)}
                getKey={(l) => l.id}
                renderItem={(l) => (
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
                    <p className="truncate font-bold text-slate-900">{l.field}: {l.oldValue} → {l.newValue}</p>
                    <p className="truncate text-[10px] text-slate-500">{l.reason} • {l.actorName}</p>
                  </div>
                )}
              />
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70">
          <button
            type="button"
            data-testid="customer-360-advanced-toggle"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 font-extrabold text-slate-900"
          >
            <span className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-slate-600" />
              <span>{vText(lang, 'Advanced (Module Override Switches & Technical IDs)', 'एडवांस्ड (मॉड्यूल स्विच और तकनीकी विवरण)')}</span>
            </span>
            {showAdvanced ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>

          {showAdvanced && (
            <div data-testid="customer-360-advanced-panel" className="border-t border-slate-200 p-4 space-y-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {vText(
                    lang,
                    'Use the Wizards above for normal changes. Toggle raw module overrides below only for special cases.',
                    'सामान्य बदलावों के लिए ऊपर दिए विज़ार्ड उपयोग करें। नीचे के स्विच सिर्फ़ विशेष स्थिति के लिए हैं।'
                  )}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {ALL_FEATURE_FLAGS.slice(0, 18).map((flagItem) => {
                  const enabled = hasEffectiveFeature(org, flagItem.id);
                  return (
                    <button
                      key={flagItem.id}
                      type="button"
                      disabled={!canManagePlans}
                      data-testid={`c360-adv-flag-${flagItem.id}`}
                      onClick={() => void handleToggleAdvancedOverride(flagItem.id)}
                      className={`min-h-[44px] rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold ${
                        enabled ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className="truncate">{flagItem.label}</span>
                        <Shield className={`h-3.5 w-3.5 shrink-0 ${enabled ? 'text-emerald-700' : 'text-slate-400'}`} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
