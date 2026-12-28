import React, { useMemo, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  History,
  Inbox,
  Layers,
  PowerOff,
  Rocket,
  Smartphone,
  Sparkles,
  Tablet,
  XCircle
} from 'lucide-react';
import {
  AppLanguage,
  CustomPlanRecord,
  ReleaseChannel,
  SaasFeatureFlag,
  SuiteModuleId,
  SuiteProductId,
  TenantOrganisation,
  UserProfile,
  UserRole,
  VendorChangeLog,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import {
  ALL_SUITE_MODULE_IDS,
  getSuiteSwitchLabel,
  PRODUCT_CATALOGUE
} from '../lib/productCatalogue';
import { isFlagEntitled, isProductEntitled } from '../lib/entitlementsEngine';
import {
  applyInstantKillSwitch,
  applyProductReleaseChannel,
  applySuiteSwitchWithDates,
  approveCustomerModuleRequest,
  buildEffectiveAccessPreview,
  canVendorPerformSuiteAction,
  computeCustomerProductHealth,
  computeSuiteUpsellOpportunities,
  declineCustomerModuleRequest,
  grantOneTapCrossProductTrial,
  MAX_SUPPORT_TRIAL_DAYS
} from '../lib/vendorSuiteEngine';
import {
  buildVendorChangeHistoryCsv,
  extractModuleEnableRequests,
  formatQuotaLimit,
  previewBulkTenantChanges,
  vText
} from '../lib/vendorUpgradeEngine';
import { ROLE_LABELS } from '../lib/rbac';
import { getIstDateIso } from '../lib/istDate';
import { formatINR } from '../lib/indianFormat';
import { buildVendorSiteTelemetryRows } from '../lib/vendorSiteTelemetry';
import { VendorPanStorageBillingPanel } from './VendorPanStorageBillingPanel';

interface Props {
  user: UserProfile;
  vendorRole: VendorRole;
  lang: AppLanguage;
  organisations: TenantOrganisation[];
  planCatalog: CustomPlanRecord[];
  vendorTickets: VendorSupportTicket[];
  changeLogs: VendorChangeLog[];
  onUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onSaveVendorTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onRecordChangeLog: (log: VendorChangeLog) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

type SuiteHubTab = 'TREE_PREVIEW' | 'BULK' | 'REQUESTS' | 'UPSELL' | 'HEALTH' | 'SITES' | 'PAN_BILLING' | 'HISTORY';

export const VendorSuiteControlsPanel: React.FC<Props> = ({
  user,
  vendorRole,
  lang,
  organisations,
  planCatalog,
  vendorTickets,
  changeLogs,
  onUpdateTenant,
  onSaveVendorTicket,
  onRecordChangeLog,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [subTab, setSubTab] = useState<SuiteHubTab>('TREE_PREVIEW');
  const [selectedTenantId, setSelectedTenantId] = useState<string>(organisations[0]?.tenantId ?? '');

  const [switchStartDate, setSwitchStartDate] = useState<string>(getIstDateIso());
  const [switchExpiryDate, setSwitchExpiryDate] = useState<string>('');
  const [switchReason, setSwitchReason] = useState<string>('');
  const [treeError, setTreeError] = useState<string | null>(null);

  const [previewRole, setPreviewRole] = useState<UserRole>('distributor_owner');
  const [previewViewport, setPreviewViewport] = useState<'PHONE' | 'TABLET'>('PHONE');

  const [bulkTenantIds, setBulkTenantIds] = useState<string[]>([]);
  const [bulkFlag, setBulkFlag] = useState<SaasFeatureFlag>('RETAIL_CORE_BILLING');
  const [bulkEnabled, setBulkEnabled] = useState<boolean>(true);
  const [bulkExpiry, setBulkExpiry] = useState<string>('');
  const [bulkChannel, setBulkChannel] = useState<'' | ReleaseChannel>('');
  const [bulkReason, setBulkReason] = useState<string>('');

  const [reqExpiries, setReqExpiries] = useState<Record<string, string>>({});
  const [reqReplies, setReqReplies] = useState<Record<string, string>>({});
  const [upsellTrialDays, setUpsellTrialDays] = useState<number>(14);

  const selectedOrg = organisations.find((o) => o.tenantId === selectedTenantId) ?? organisations[0] ?? null;

  const canToggleModules = canVendorPerformSuiteAction(vendorRole, 'TOGGLE_CUSTOMER_MODULES').allowed;
  const canKillSwitch = canVendorPerformSuiteAction(vendorRole, 'KILL_SWITCH_MODULE').allowed;
  const canBulkApply = canVendorPerformSuiteAction(vendorRole, 'BULK_APPLY_CHANGES').allowed;
  const canGrantShortTrial = canVendorPerformSuiteAction(vendorRole, 'GRANT_SHORT_TRIAL', MAX_SUPPORT_TRIAL_DAYS).allowed;

  const moduleRequests = useMemo(() => extractModuleEnableRequests(vendorTickets), [vendorTickets]);
  const upsellOpps = useMemo(() => computeSuiteUpsellOpportunities(organisations), [organisations]);
  const healthRows = useMemo(
    () => computeCustomerProductHealth(organisations, lang, planCatalog),
    [organisations, lang, planCatalog]
  );
  const siteTelemetryRows = useMemo(
    () => buildVendorSiteTelemetryRows(organisations),
    [organisations]
  );

  const accessPreview = useMemo(() => {
    if (!selectedOrg) return null;
    return buildEffectiveAccessPreview({
      org: selectedOrg,
      role: previewRole,
      viewport: previewViewport,
      lang,
      planCatalog
    });
  }, [selectedOrg, previewRole, previewViewport, lang, planCatalog]);

  const bulkPreviewRows = useMemo(
    () =>
      previewBulkTenantChanges(organisations, {
        tenantIds: bulkTenantIds,
        moduleFlag: bulkFlag,
        moduleEnabled: bulkEnabled,
        expiryDate: bulkExpiry || undefined,
        releaseChannel: bulkChannel || undefined,
        reason: bulkReason
      }),
    [organisations, bulkTenantIds, bulkFlag, bulkEnabled, bulkExpiry, bulkChannel, bulkReason]
  );

  const handleToggleSwitch = async (flag: SaasFeatureFlag, nextVal: boolean) => {
    if (!selectedOrg) return;
    setTreeError(null);
    const res = applySuiteSwitchWithDates({
      org: selectedOrg,
      flag,
      enabled: nextVal,
      reason: switchReason,
      startDate: switchStartDate || undefined,
      expiryDate: switchExpiryDate || undefined,
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      lang
    });
    if (!res.ok) {
      setTreeError(res.error);
      return;
    }
    await onUpdateTenant(res.updatedOrg);
    await onRecordChangeLog(res.changeLog);
    setSwitchReason('');
    onNotify(
      vText(
        lang,
        `Updated ${getSuiteSwitchLabel(flag, 'en')} -> ${nextVal ? 'ON' : 'OFF'} for ${selectedOrg.companyName}.`,
        `${selectedOrg.companyName} के लिए ${getSuiteSwitchLabel(flag, 'hinglish')} ${nextVal ? 'चालू' : 'बंद'} कर दिया गया।`
      )
    );
  };

  const handleKillModule = async (modId: SuiteModuleId) => {
    if (!selectedOrg) return;
    setTreeError(null);
    const res = applyInstantKillSwitch({
      org: selectedOrg,
      moduleId: modId,
      reason: switchReason || 'Emergency vendor kill switch activated',
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      lang
    });
    if (!res.ok) {
      setTreeError(res.error);
      return;
    }
    await onUpdateTenant(res.updatedOrg);
    await onRecordChangeLog(res.changeLog);
    setSwitchReason('');
    onNotify(`Kill switch activated for ${modId} on ${selectedOrg.companyName}.`);
  };

  const handleProductChannelChange = async (productId: SuiteProductId, channel: ReleaseChannel) => {
    if (!selectedOrg) return;
    setTreeError(null);
    const res = applyProductReleaseChannel({
      org: selectedOrg,
      productId,
      channel,
      reason: switchReason || `Set ${productId} release channel to ${channel}`,
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole
    });
    if (!res.ok) {
      setTreeError(res.error);
      return;
    }
    await onUpdateTenant(res.updatedOrg);
    await onRecordChangeLog(res.changeLog);
    onNotify(`Set ${productId} channel to ${channel} for ${selectedOrg.companyName}.`);
  };

  const handleExecuteBulkApply = async () => {
    if (!canBulkApply || bulkTenantIds.length === 0) return;
    if (bulkReason.trim().length < 5) {
      setTreeError(vText(lang, 'Enter a reason (>= 5 chars) before bulk apply.', 'Bulk apply के लिए कम से कम 5 अक्षरों का कारण लिखें।'));
      return;
    }
    let applied = 0;
    for (const tid of bulkTenantIds) {
      const org = organisations.find((o) => o.tenantId === tid);
      if (!org) continue;
      const res = applySuiteSwitchWithDates({
        org,
        flag: bulkFlag,
        enabled: bulkEnabled,
        reason: `[BULK] ${bulkReason.trim()}`,
        expiryDate: bulkExpiry || undefined,
        actorUid: user.uid,
        actorName: user.displayName,
        actorRole: vendorRole,
        lang
      });
      if (res.ok) {
        const finalOrg = bulkChannel
          ? { ...res.updatedOrg, releaseChannel: bulkChannel }
          : res.updatedOrg;
        await onUpdateTenant(finalOrg);
        await onRecordChangeLog({ ...res.changeLog, targetType: 'BULK_APPLY' });
        applied += 1;
      }
    }
    setBulkReason('');
    onNotify(`Bulk applied ${bulkFlag} (${bulkEnabled ? 'ON' : 'OFF'}) to ${applied} customer(s).`);
  };

  const handleExportLogsCsv = () => {
    const csv = buildVendorChangeHistoryCsv(changeLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suite-vendor-change-history-${getIstDateIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(vText(lang, 'Exported Vendor Change History CSV.', 'Change History CSV डाउनलोड हो गई।'));
  };

  const pendingReqCount = moduleRequests.filter((r) => (r.approvalStatus ?? 'PENDING') === 'PENDING').length;

  return (
    <div data-testid="vendor-suite-controls-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['TREE_PREVIEW', vText(lang, 'Switch Tree & Preview', 'स्विच ट्री व प्रीव्यू'), Layers],
          ['BULK', vText(lang, 'Bulk Apply', 'एक साथ बदलें'), Rocket],
          ['REQUESTS', `${vText(lang, 'Requests', 'अनुरोध')} (${pendingReqCount})`, Inbox],
          ['UPSELL', `${vText(lang, 'Upsell Trials', 'अपसेल ट्रायल')} (${upsellOpps.length})`, Sparkles],
          ['HEALTH', vText(lang, 'Usage & Health', 'उपयोग व हेल्थ'), Activity],
          ['SITES', vText(lang, 'Sites & Versions', 'साइट व वर्ज़न'), Smartphone],
          ['PAN_BILLING', vText(lang, 'PAN Cap, Cloud Space & Billing', 'PAN सीमा, क्लाउड स्पेस और बिलिंग'), Building2],
          ['HISTORY', `${vText(lang, 'Change History', 'बदलाव लॉग')} (${changeLogs.length})`, History]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`suite-hub-tab-${id}`}
            onClick={() => { setSubTab(id); setTreeError(null); }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              subTab === id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {treeError && (
        <div role="alert" data-testid="suite-controls-error-banner" className="flex items-center gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{treeError}</span>
        </div>
      )}

      {subTab === 'TREE_PREVIEW' && selectedOrg && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {vText(lang, 'Customer Workspace', 'ग्राहक वर्कस्पेस चुनें')}
                  </label>
                  <select
                    data-testid="suite-tree-tenant-select"
                    value={selectedOrg.tenantId}
                    onChange={(e) => setSelectedTenantId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-bold"
                  >
                    {organisations.map((o) => (
                      <option key={o.tenantId} value={o.tenantId}>{o.companyName} ({o.planId})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {vText(lang, 'Mandatory Reason Note (>= 5 chars)', 'बदलाव का कारण (ज़रूरी)')}
                  </label>
                  <input
                    type="text"
                    data-testid="suite-tree-reason-input"
                    value={switchReason}
                    onChange={(e) => setSwitchReason(e.target.value)}
                    placeholder={vText(lang, 'e.g. Trial RetailFlow until 31 Jan', 'जैसे: 31 Jan तक RetailFlow ट्रायल')}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {vText(lang, 'Switch Start Date (IST)', 'शुरू तारीख़ (Start Date)')}
                  </label>
                  <input
                    type="date"
                    data-testid="suite-tree-start-date"
                    value={switchStartDate}
                    onChange={(e) => setSwitchStartDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {vText(lang, 'Optional Expiry Date (for trials)', 'समाप्ति तारीख़ (Trial Expiry)')}
                  </label>
                  <input
                    type="date"
                    data-testid="suite-tree-expiry-date"
                    value={switchExpiryDate}
                    onChange={(e) => setSwitchExpiryDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
                  />
                </div>
              </div>
            </div>

            {PRODUCT_CATALOGUE.map((prod) => {
              const prodOn = isProductEntitled(selectedOrg, prod.id);
              const prodChannel = selectedOrg.productReleaseChannels?.[prod.id] ?? selectedOrg.releaseChannel ?? 'STABLE';
              return (
                <div
                  key={prod.id}
                  data-testid={`suite-tree-product-${prod.id}`}
                  className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {isHi ? prod.nameHinglish : prod.nameEn}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">{prod.masterSwitch}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Release channel for ${prod.nameEn}`}
                        data-testid={`suite-channel-select-${prod.id}`}
                        value={prodChannel}
                        disabled={!canToggleModules}
                        onChange={(e) => void handleProductChannelChange(prod.id, e.target.value as ReleaseChannel)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold"
                      >
                        <option value="STABLE">{tUi(lang, 'ui_stable_fa3a')}</option>
                        <option value="EARLY_ACCESS">{tUi(lang, 'ui_early_access_02ab')}</option>
                        <option value="BETA">{tUi(lang, 'ui_beta_0b87')}</option>
                      </select>
                      <button
                        type="button"
                        data-testid={`suite-tree-toggle-${prod.masterSwitch}`}
                        disabled={!canToggleModules && !canGrantShortTrial}
                        onClick={() => void handleToggleSwitch(prod.masterSwitch, !prodOn)}
                        className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-extrabold ${
                          prodOn ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {prodOn ? vText(lang, 'Product ON', 'चालू (ON)') : vText(lang, 'Product OFF', 'बंद (OFF)')}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {prod.modules.map((mod) => {
                      const modOn = isFlagEntitled(selectedOrg, mod.id);
                      const modExp = selectedOrg.featureOverrideExpiries?.[mod.id];
                      return (
                        <div
                          key={mod.id}
                          data-testid={`suite-tree-mod-${mod.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-bold text-slate-900">
                              {isHi ? mod.labelHinglish : mod.labelEn}
                              {modExp && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">until {modExp}</span>}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {mod.features.map((f) => (isHi ? f.labelHinglish : f.labelEn)).join(' • ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`suite-tree-toggle-${mod.id}`}
                              disabled={!canToggleModules && !canGrantShortTrial}
                              onClick={() => void handleToggleSwitch(mod.id, !modOn)}
                              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold ${
                                modOn ? 'bg-indigo-600 text-white' : 'border border-slate-300 bg-white text-slate-700'
                              }`}
                            >
                              {modOn ? 'ON' : 'OFF'}
                            </button>
                            {modOn && canKillSwitch && (
                              <button
                                type="button"
                                data-testid={`suite-kill-switch-${mod.id}`}
                                title="Instant Kill Switch"
                                onClick={() => void handleKillModule(mod.id)}
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              >
                                <PowerOff className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {accessPreview && (
            <div data-testid="effective-access-preview-panel" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-indigo-600" />
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {vText(lang, 'Effective Access Preview', 'ग्राहक को क्या दिखेगा (Preview)')}
                  </h4>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    data-testid="preview-viewport-PHONE"
                    onClick={() => setPreviewViewport('PHONE')}
                    className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      previewViewport === 'PHONE' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" /> {tUi(lang, 'ui_phone_bcc2')}
                  </button>
                  <button
                    type="button"
                    data-testid="preview-viewport-TABLET"
                    onClick={() => setPreviewViewport('TABLET')}
                    className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      previewViewport === 'TABLET' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Tablet className="h-3.5 w-3.5" /> {tUi(lang, 'ui_tablet_3638')}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  {vText(lang, 'Simulate User Role', 'यूज़र रोल चुनें')}
                </label>
                <select
                  data-testid="preview-role-select"
                  value={previewRole}
                  onChange={(e) => setPreviewRole(e.target.value as UserRole)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
              </div>

              <div
                data-testid="preview-device-frame"
                className={`mx-auto rounded-2xl border-2 border-slate-800 bg-slate-50 p-3 text-xs space-y-3 ${
                  previewViewport === 'PHONE' ? 'max-w-[320px]' : 'w-full'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="font-extrabold text-slate-900">{accessPreview.companyName}</span>
                  <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                    {previewViewport} • {accessPreview.roleLabel}
                  </span>
                </div>

                <div>
                  <p className="mb-1 font-bold text-emerald-800">
                    {vText(lang, `Visible Screens (${accessPreview.visibleTabs.length})`, `दिखने वाली Screens (${accessPreview.visibleTabs.length})`)}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {accessPreview.visibleTabs.map((tb) => (
                      <span key={tb.id} className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                        {tb.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1 font-bold text-rose-800">
                    {vText(lang, `Blocked Screens (${accessPreview.blockedTabs.length})`, `बंद / लॉक Screens (${accessPreview.blockedTabs.length})`)}
                  </p>
                  {accessPreview.blockedTabs.length === 0 ? (
                    <p className="text-[11px] text-slate-500">{vText(lang, 'None blocked for this role.', 'कोई स्क्रीन लॉक नहीं है।')}</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] text-rose-900">
                      {accessPreview.blockedTabs.map((bt) => (
                        <li key={bt.id} className="rounded-lg bg-rose-50 px-2 py-1">
                          <strong>{bt.id}</strong> — {bt.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'BULK' && (
        <div data-testid="suite-bulk-apply-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <h4 className="text-sm font-extrabold text-slate-900">
            {vText(lang, 'Bulk Apply Suite Switches (With Preview)', 'कई ग्राहकों पर एक साथ बदलाव (Preview सहित)')}
          </h4>
          {!canBulkApply ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
              {vText(lang, 'Bulk apply requires Commercial or Super-Admin role.', 'यह सुविधा सिर्फ़ Commercial या Super-Admin के लिए है।')}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {organisations.map((o) => {
                  const checked = bulkTenantIds.includes(o.tenantId);
                  return (
                    <button
                      key={o.tenantId}
                      type="button"
                      data-testid={`bulk-select-tenant-${o.tenantId}`}
                      onClick={() =>
                        setBulkTenantIds((prev) =>
                          prev.includes(o.tenantId) ? prev.filter((x) => x !== o.tenantId) : [...prev, o.tenantId]
                        )
                      }
                      className={`min-h-[44px] rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                        checked ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}{o.companyName}
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <select
                  data-testid="bulk-flag-select"
                  value={bulkFlag}
                  onChange={(e) => setBulkFlag(e.target.value as SaasFeatureFlag)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                >
                  <option value="PRODUCT_DISTRIBUTIONFLOW">{tUi(lang, 'ui_product_distributionflow_7232')}</option>
                  <option value="PRODUCT_RETAILFLOW">{tUi(lang, 'ui_product_retailflow_9f14')}</option>
                  {ALL_SUITE_MODULE_IDS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select
                  value={bulkEnabled ? 'ON' : 'OFF'}
                  onChange={(e) => setBulkEnabled(e.target.value === 'ON')}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                >
                  <option value="ON">{tUi(lang, 'ui_turn_on_26be')}</option>
                  <option value="OFF">{tUi(lang, 'ui_turn_off_5e48')}</option>
                </select>
                <input
                  type="date"
                  value={bulkExpiry}
                  onChange={(e) => setBulkExpiry(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                />
                <select
                  value={bulkChannel}
                  onChange={(e) => setBulkChannel(e.target.value as '' | ReleaseChannel)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                >
                  <option value="">{tUi(lang, 'ui_keep_release_channel_78b1')}</option>
                  <option value="STABLE">STABLE</option>
                  <option value="EARLY_ACCESS">EARLY_ACCESS</option>
                  <option value="BETA">BETA</option>
                </select>
              </div>

              <input
                type="text"
                data-testid="bulk-reason-input"
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder={vText(lang, 'Mandatory bulk change reason...', 'बदलाव का कारण लिखें...')}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base"
              />

              {bulkPreviewRows.length > 0 && (
                <div data-testid="bulk-preview-table" className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="p-2.5">{tUi(lang, 'ui_customer_ce26')}</th>
                        <th className="p-2.5">{tUi(lang, 'ui_change_f4ec')}</th>
                        <th className="p-2.5">{tUi(lang, 'ui_old_c726')}</th>
                        <th className="p-2.5">{tUi(lang, 'ui_new_03c2')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkPreviewRows.map((r, i) => (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="p-2.5 font-bold">{r.companyName}</td>
                          <td className="p-2.5 font-mono">{r.changeSummary}</td>
                          <td className="p-2.5 text-slate-500">{r.oldValue}</td>
                          <td className="p-2.5 font-bold text-indigo-700">{r.newValue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                data-testid="bulk-apply-execute-btn"
                disabled={bulkTenantIds.length === 0}
                onClick={() => void handleExecuteBulkApply()}
                className="min-h-[48px] rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {vText(lang, `Apply to ${bulkTenantIds.length} Customer(s)`, `${bulkTenantIds.length} ग्राहकों पर लागू करें`)}
              </button>
            </>
          )}
        </div>
      )}

      {subTab === 'REQUESTS' && (
        <div data-testid="suite-requests-queue" className="space-y-3">
          {moduleRequests.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
              {vText(lang, 'No pending "Ask vendor to enable" requests right now.', 'अभी कोई नया मॉड्यूल अनुरोध नहीं है।')}
            </p>
          ) : (
            moduleRequests.map((req) => {
              const targetOrg = organisations.find((o) => o.tenantId === req.tenantId);
              const expVal = reqExpiries[req.id] ?? '';
              const replyVal = reqReplies[req.id] ?? '';
              return (
                <div
                  key={req.id}
                  data-testid={`suite-request-card-${req.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-slate-900">{req.companyName} • {req.requestedModuleTitle || req.requestedFeature}</p>
                      <p className="text-[11px] text-slate-500">{req.subject} • {req.reporterName}</p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                      {req.approvalStatus ?? 'PENDING'}
                    </span>
                  </div>

                  {(req.approvalStatus ?? 'PENDING') === 'PENDING' && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="date"
                        aria-label="Approval trial expiry date"
                        data-testid={`req-expiry-input-${req.id}`}
                        value={expVal}
                        onChange={(e) => setReqExpiries((p) => ({ ...p, [req.id]: e.target.value }))}
                        className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                      />
                      <input
                        type="text"
                        data-testid={`req-reply-input-${req.id}`}
                        value={replyVal}
                        onChange={(e) => setReqReplies((p) => ({ ...p, [req.id]: e.target.value }))}
                        placeholder={vText(lang, 'Reply note to customer...', 'ग्राहक को जवाब लिखें...')}
                        className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base"
                      />
                    </div>
                  )}

                  {(req.approvalStatus ?? 'PENDING') === 'PENDING' && targetOrg && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid={`suite-approve-req-${req.id}`}
                        onClick={async () => {
                          setTreeError(null);
                          const res = approveCustomerModuleRequest({
                            org: targetOrg,
                            ticket: req,
                            expiryDate: expVal || undefined,
                            replyNote: replyVal,
                            actorUid: user.uid,
                            actorName: user.displayName,
                            actorRole: vendorRole
                          });
                          if (!res.ok) { setTreeError(res.error); return; }
                          await onUpdateTenant(res.updatedOrg);
                          await onSaveVendorTicket(res.updatedTicket);
                          await onRecordChangeLog(res.changeLog);
                          onNotify(`Approved ${req.requestedFeature} for ${req.companyName}.`);
                        }}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{vText(lang, 'Approve (With Expiry)', 'मंज़ूर करें (Approve)')}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`suite-decline-req-${req.id}`}
                        onClick={async () => {
                          setTreeError(null);
                          const res = declineCustomerModuleRequest({
                            ticket: req,
                            replyNote: replyVal || 'Declined — please upgrade plan to activate this module.',
                            actorUid: user.uid,
                            actorName: user.displayName,
                            actorRole: vendorRole
                          });
                          if (!res.ok) { setTreeError(res.error); return; }
                          await onSaveVendorTicket(res.updatedTicket);
                          await onRecordChangeLog(res.changeLog);
                          onNotify(`Declined request ${req.ticketNumber}.`);
                        }}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>{vText(lang, 'Decline & Reply', 'अस्वीकार करें (Decline)')}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'UPSELL' && (
        <div data-testid="suite-upsell-panel" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
            <span className="font-extrabold text-indigo-950">
              {vText(lang, 'Cross-Product Upsell Opportunities', 'क्रॉस-प्रोडक्ट अपसेल (1-टैप ट्रायल)')}
            </span>
            <div className="flex items-center gap-2">
              <label className="font-bold text-indigo-900">{vText(lang, 'Trial Days:', 'ट्रायल दिन:')}</label>
              <select
                data-testid="upsell-trial-days-select"
                value={upsellTrialDays}
                onChange={(e) => setUpsellTrialDays(Number(e.target.value))}
                className="min-h-[40px] rounded-xl border border-indigo-200 bg-white px-3 py-1 text-xs font-bold"
              >
                <option value={7}>{tUi(lang, 'ui_7_days_3746')}</option>
                <option value={14}>{tUi(lang, 'ui_14_days_support_sales_max_43b2')}</option>
                <option value={30}>{tUi(lang, 'ui_30_days_commercial_super_admin_721b')}</option>
              </select>
            </div>
          </div>

          {upsellOpps.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
              {vText(lang, 'All active customers already have both products enabled.', 'सभी सक्रिय ग्राहकों के पास दोनों प्रोडक्ट चालू हैं।')}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {upsellOpps.map((opp) => {
                const org = organisations.find((o) => o.tenantId === opp.tenantId)!;
                return (
                  <div
                    key={opp.tenantId}
                    data-testid={`upsell-card-${opp.tenantId}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-extrabold text-slate-900">{opp.companyName}</p>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                          +{formatINR(opp.estimatedAddMrrINR)}/mo
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{isHi ? opp.reasonHinglish : opp.reasonEn}</p>
                    </div>
                    <button
                      type="button"
                      data-testid={`upsell-grant-trial-btn-${opp.tenantId}`}
                      onClick={async () => {
                        setTreeError(null);
                        const res = grantOneTapCrossProductTrial({
                          org,
                          targetProduct: opp.targetProduct,
                          trialDays: upsellTrialDays,
                          actorUid: user.uid,
                          actorName: user.displayName,
                          actorRole: vendorRole
                        });
                        if (!res.ok) { setTreeError(res.error); return; }
                        await onUpdateTenant(res.updatedOrg);
                        await onRecordChangeLog(res.changeLog);
                        onNotify(`Granted ${upsellTrialDays}-day ${opp.targetProduct} trial to ${opp.companyName} (until ${res.expiryDate}).`);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {vText(
                          lang,
                          `1-Tap Grant ${upsellTrialDays}d ${opp.targetProduct === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow'} Trial`,
                          `1-टैप ${upsellTrialDays} दिन का ट्रायल दें`
                        )}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'HEALTH' && (
        <div data-testid="suite-usage-health-panel" className="space-y-3">
          {healthRows.map((row) => (
            <div
              key={row.tenantId}
              data-testid={`suite-health-card-${row.tenantId}`}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-extrabold text-slate-900">{row.companyName}</p>
                  <p className="text-[11px] text-slate-500">
                    Products: {row.enabledProducts.join(' + ') || 'None'} • Last Sync: {row.lastSyncAt}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                    row.healthStatus === 'CRITICAL'
                      ? 'bg-rose-100 text-rose-800'
                      : row.healthStatus === 'WATCH'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {row.healthStatus} • Max Quota {row.maxQuotaPercent}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] text-slate-500">{tUi(lang, 'ui_distflow_bills_mo_ec6a')}</p>
                  <p className="font-extrabold text-slate-900">{row.distributionBillsThisMonth}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] text-slate-500">{tUi(lang, 'ui_retailflow_bills_mo_7598')}</p>
                  <p className="font-extrabold text-emerald-700">{row.retailBillsThisMonth}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] text-slate-500">{tUi(lang, 'ui_purchase_scans_09db')}</p>
                  <p className="font-extrabold text-indigo-700">{row.scansUsedThisMonth}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[10px] text-slate-500">{tUi(lang, 'ui_unsynced_bills_c24d')}</p>
                  <p className={`font-extrabold ${row.unsyncedBillsCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                    {row.unsyncedBillsCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {row.tillVersions.map((tv) => (
                  <span key={tv.tillId} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[10px] text-slate-700">
                    {tv.label}: v{tv.appVersion} ({tv.unsyncedBills} unsynced)
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {row.quotas.map((q) => (
                  <span
                    key={q.key}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      q.status === 'LIMIT_100'
                        ? 'bg-rose-100 text-rose-800'
                        : q.status === 'WARN_80'
                          ? 'bg-amber-100 text-amber-900'
                          : q.status === 'UNLIMITED'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {q.label}: {q.used}/{formatQuotaLimit(q.limit, lang)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}


      {subTab === 'SITES' && (
        <div data-testid="vendor-site-telemetry-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {vText(lang, 'Customer Sites, Tills & App Versions (Dual-Site Telemetry)', 'ग्राहक वेबसाइट, Tills और ऐप वर्ज़न')}
              </h4>
              <p className="text-[11px] text-slate-500">
                {vText(lang, 'Tracks which site (distributionflow-erp.pages.dev vs retailflow-erp.pages.dev) each customer user & till last used, plus app version per site.', 'हर ग्राहक के यूज़र और Till ने आख़िरी बार कौन सी वेबसाइट और वर्ज़न इस्तेमाल किया।')}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {siteTelemetryRows.map((row) => (
              <div key={row.tenantId} data-testid={`vendor-site-row-${row.tenantId}`} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-slate-900">{row.companyName}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-indigo-900">
                      DF Site: {row.distributionFlowVersion}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-emerald-900">
                      RF Site: {row.retailFlowVersion}
                    </span>
                    {row.crossSiteTillConflictsCount > 0 && (
                      <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950">
                        ⚠ {row.crossSiteTillConflictsCount} Cross-Site Till Warning
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1">
                    <p className="text-[11px] font-extrabold text-slate-700">Users Last Site ({row.users.length})</p>
                    {row.users.slice(0, 5).map((u) => (
                      <div key={u.uid} className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-800">{u.displayName} ({u.role})</span>
                        <span className="font-mono text-slate-600">{u.lastSiteId} • {u.lastAppVersion}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1">
                    <p className="text-[11px] font-extrabold text-slate-700">Tills Last Site ({row.tills.length})</p>
                    {row.tills.length === 0 ? (
                      <p className="text-[11px] text-slate-500">{tUi(lang, 'ui_no_tills_reported_yet_ba61')}</p>
                    ) : (
                      row.tills.slice(0, 5).map((t) => (
                        <div key={t.tillId} className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-800">{t.tillName} ({t.seriesPrefix})</span>
                          <span className={`font-mono ${t.crossSiteConflict ? 'font-extrabold text-amber-800' : 'text-slate-600'}`}>
                            {t.lastSiteId} • {t.lastAppVersion}{t.crossSiteConflict ? ' ⚠' : ''}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'PAN_BILLING' && (
        <VendorPanStorageBillingPanel
          tenants={organisations}
          lang={lang}
          onUpdateTenant={(tenantId, patch, reason) => {
            const target = organisations.find((t) => t.tenantId === tenantId);
            if (!target) return;
            void onUpdateTenant({ ...target, ...patch, lastOverrideReason: reason });
            onNotify(reason);
          }}
          onNotify={onNotify}
        />
      )}

      {subTab === 'HISTORY' && (
        <div data-testid="suite-change-history-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-slate-900">
              {vText(lang, `Full Immutable Change History (${changeLogs.length})`, `पूरा बदलाव इतिहास (${changeLogs.length})`)}
            </h4>
            <button
              type="button"
              data-testid="suite-export-history-csv-btn"
              onClick={handleExportLogsCsv}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              <span>{vText(lang, 'Export CSV', 'CSV डाउनलोड')}</span>
            </button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {changeLogs.map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="font-extrabold text-slate-900">
                    {l.actorName} ({l.actorRole}) → {l.targetName}
                  </span>
                  <span className="font-mono text-slate-500">{l.timestamp.slice(0, 16).replace('T', ' ')}</span>
                </div>
                <p className="font-mono text-[11px] text-indigo-800">
                  [{l.targetType}] {l.field}: {l.oldValue} → <strong>{l.newValue}</strong>
                  {l.expiryDate ? ` (until ${l.expiryDate})` : ''}
                </p>
                <p className="text-[11px] text-slate-600">{l.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
