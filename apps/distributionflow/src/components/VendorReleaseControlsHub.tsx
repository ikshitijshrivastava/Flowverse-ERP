import React, { useMemo, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  History,
  Inbox,
  PowerOff,
  Rocket,
  ShieldAlert,
  Users,
  X,
  XCircle
} from 'lucide-react';
import {
  AppLanguage,
  CustomPlanRecord,
  PlatformCommercialConfig,
  ReleaseChannel,
  SaasFeatureFlag,
  TenantOrganisation,
  UserProfile,
  VendorChangeLog,
  VendorChangeTargetType,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import { ALL_FEATURE_FLAGS, getFeatureLabel, hasEffectiveFeature } from '../lib/ownerConsoleEngine';
import { APP_VERSION_INFO } from '../lib/appVersion';
import {
  applyTenantModuleOverride,
  buildVendorChangeHistoryCsv,
  createVendorChangeLog,
  extractModuleEnableRequests,
  isTenantAppOutdated,
  previewBulkTenantChanges,
  resolveCustomerEffectivePrice,
  vText
} from '../lib/vendorUpgradeEngine';
import { formatINR } from '../lib/indianFormat';
import { getIstDateIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  vendorRole: VendorRole;
  lang: AppLanguage;
  canManageReleases: boolean;
  organisations: TenantOrganisation[];
  planCatalog: CustomPlanRecord[];
  platformConfig: PlatformCommercialConfig;
  vendorTickets: VendorSupportTicket[];
  changeLogs: VendorChangeLog[];
  onUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onSaveVendorTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onRecordChangeLog: (log: VendorChangeLog) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

type HubSection = 'HEALTH' | 'OVERRIDES' | 'BULK' | 'REQUESTS' | 'HISTORY';

export const VendorReleaseControlsHub: React.FC<Props> = ({
  user,
  vendorRole,
  lang,
  canManageReleases,
  organisations,
  planCatalog,
  platformConfig,
  vendorTickets,
  changeLogs,
  onUpdateTenant,
  onSavePlatformConfig,
  onSaveVendorTicket,
  onRecordChangeLog,
  onNotify
}) => {
  const [section, setSection] = useState<HubSection>('HEALTH');

  const [onlyOutdated, setOnlyOutdated] = useState(false);
  const [channelFilter, setChannelFilter] = useState<'ALL' | ReleaseChannel>('ALL');

  const [targetTenantId, setTargetTenantId] = useState<string>(organisations[0]?.tenantId ?? '');
  const [overrideFlag, setOverrideFlag] = useState<SaasFeatureFlag>('CUSTOM_REPORT_BUILDER');
  const [overrideEnabled, setOverrideEnabled] = useState<boolean>(true);
  const [overrideExpiry, setOverrideExpiry] = useState<string>('');
  const [overrideReason, setOverrideReason] = useState<string>('');

  const [rolloutFlag, setRolloutFlag] = useState<SaasFeatureFlag>('VOICE_SEARCH');

  const [bulkTenantIds, setBulkTenantIds] = useState<string[]>([]);
  const [bulkModuleFlag, setBulkModuleFlag] = useState<SaasFeatureFlag | ''>('REPORTS_HUB');
  const [bulkModuleEnabled, setBulkModuleEnabled] = useState<boolean>(true);
  const [bulkExpiry, setBulkExpiry] = useState<string>('');
  const [bulkChannel, setBulkChannel] = useState<ReleaseChannel | ''>('');
  const [bulkReason, setBulkReason] = useState<string>('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [expiryDrafts, setExpiryDrafts] = useState<Record<string, string>>({});

  const [historyTypeFilter, setHistoryTypeFilter] = useState<'ALL' | VendorChangeTargetType>('ALL');
  const [historySearch, setHistorySearch] = useState('');

  const [consentTargetOrg, setConsentTargetOrg] = useState<TenantOrganisation | null>(null);
  const [consentNote, setConsentNote] = useState('');
  const [previewingOrg, setPreviewingOrg] = useState<TenantOrganisation | null>(null);

  const latestVersion = platformConfig.latestAppVersion || APP_VERSION_INFO.version;
  const moduleRequests = useMemo(() => extractModuleEnableRequests(vendorTickets), [vendorTickets]);
  const pendingReqCount = moduleRequests.filter((r) => (r.approvalStatus ?? 'PENDING') === 'PENDING').length;

  const filteredHealthOrgs = useMemo(
    () =>
      organisations.filter((o) => {
        if (onlyOutdated && !isTenantAppOutdated(o, latestVersion)) return false;
        if (channelFilter !== 'ALL' && (o.releaseChannel ?? 'STABLE') !== channelFilter) return false;
        return true;
      }),
    [organisations, onlyOutdated, channelFilter, latestVersion]
  );

  const bulkPreviewRows = useMemo(
    () =>
      previewBulkTenantChanges(organisations, {
        tenantIds: bulkTenantIds,
        moduleFlag: bulkModuleFlag || undefined,
        moduleEnabled: bulkModuleFlag ? bulkModuleEnabled : undefined,
        expiryDate: bulkExpiry || undefined,
        releaseChannel: bulkChannel || undefined,
        reason: bulkReason
      }),
    [organisations, bulkTenantIds, bulkModuleFlag, bulkModuleEnabled, bulkExpiry, bulkChannel, bulkReason]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return changeLogs.filter((l) => {
      if (historyTypeFilter !== 'ALL' && l.targetType !== historyTypeFilter) return false;
      if (q && !`${l.targetName} ${l.field} ${l.reason} ${l.actorName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [changeLogs, historyTypeFilter, historySearch]);

  const activeOverrideOrg = organisations.find((o) => o.tenantId === targetTenantId) ?? organisations[0];

  const handleApplySingleOverride = async (forceKill = false) => {
    if (!canManageReleases || !activeOverrideOrg) return;
    if (overrideReason.trim().length < 5) {
      onNotify(vText(lang, 'Enter a mandatory reason note (at least 5 characters).', 'कृपया कम से कम 5 अक्षरों का कारण (Reason) लिखें।'));
      return;
    }
    const nextState = forceKill ? false : overrideEnabled;
    const prevState = hasEffectiveFeature(activeOverrideOrg, overrideFlag);
    const updated = applyTenantModuleOverride(
      activeOverrideOrg,
      overrideFlag,
      nextState,
      overrideReason,
      forceKill ? undefined : overrideExpiry || undefined
    );
    await onUpdateTenant(updated);
    const log = createVendorChangeLog({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      targetType: 'TENANT_MODULE',
      targetId: updated.tenantId,
      targetName: updated.companyName,
      field: forceKill ? `KILL_SWITCH:${overrideFlag}` : overrideFlag,
      oldValue: prevState ? 'ON' : 'OFF',
      newValue: nextState ? 'ON' : 'OFF',
      expiryDate: forceKill ? undefined : overrideExpiry || undefined,
      reason: overrideReason
    });
    await onRecordChangeLog(log);
    setOverrideReason('');
    onNotify(
      forceKill
        ? vText(lang, `Kill switch executed: ${overrideFlag} disabled instantly for ${updated.companyName}.`, `Kill Switch: ${updated.companyName} के लिए ${overrideFlag} तुरंत बंद हो गया।`)
        : vText(lang, `Saved ${overrideFlag} = ${nextState ? 'ON' : 'OFF'} for ${updated.companyName}.`, `${updated.companyName} के लिए ${overrideFlag} अपडेट हो गया।`)
    );
  };

  const handleToggleRolloutTenant = async (tenantId: string) => {
    if (!canManageReleases) return;
    const curList = platformConfig.moduleRolloutLists?.[rolloutFlag] ?? [];
    const exists = curList.includes(tenantId);
    const nextList = exists ? curList.filter((id) => id !== tenantId) : [...curList, tenantId];
    const org = organisations.find((o) => o.tenantId === tenantId);
    await onSavePlatformConfig({
      ...platformConfig,
      moduleRolloutLists: {
        ...(platformConfig.moduleRolloutLists ?? {}),
        [rolloutFlag]: nextList
      }
    });
    if (org) {
      const updatedOrg = applyTenantModuleOverride(org, rolloutFlag, !exists, `Rollout list update for ${rolloutFlag}`);
      await onUpdateTenant(updatedOrg);
      await onRecordChangeLog(
        createVendorChangeLog({
          actorUid: user.uid,
          actorName: user.displayName,
          actorRole: vendorRole,
          targetType: 'ROLLOUT_LIST',
          targetId: org.tenantId,
          targetName: org.companyName,
          field: rolloutFlag,
          oldValue: exists ? 'IN_ROLLOUT' : 'NOT_IN_ROLLOUT',
          newValue: !exists ? 'IN_ROLLOUT' : 'NOT_IN_ROLLOUT',
          reason: `Gradual rollout toggle for ${rolloutFlag}`
        })
      );
    }
  };

  const handleExecuteBulkApply = async () => {
    if (!canManageReleases || bulkTenantIds.length === 0) return;
    if (bulkReason.trim().length < 5) {
      onNotify(vText(lang, 'Enter a mandatory reason note (>= 5 chars) before bulk apply.', 'Bulk Apply से पहले कम से कम 5 अक्षरों का कारण लिखें।'));
      return;
    }
    const targetSet = new Set(bulkTenantIds);
    for (const org of organisations) {
      if (!targetSet.has(org.tenantId)) continue;
      let nextOrg = { ...org };
      if (bulkModuleFlag) {
        nextOrg = applyTenantModuleOverride(nextOrg, bulkModuleFlag, bulkModuleEnabled, bulkReason, bulkExpiry || undefined);
      }
      if (bulkChannel) {
        nextOrg = { ...nextOrg, releaseChannel: bulkChannel };
      }
      await onUpdateTenant(nextOrg);
    }
    await onRecordChangeLog(
      createVendorChangeLog({
        actorUid: user.uid,
        actorName: user.displayName,
        actorRole: vendorRole,
        targetType: 'BULK_APPLY',
        targetId: bulkTenantIds.join(','),
        targetName: `${bulkTenantIds.length} customer(s)`,
        field: [bulkModuleFlag ? `${bulkModuleFlag}=${bulkModuleEnabled ? 'ON' : 'OFF'}` : '', bulkChannel ? `channel=${bulkChannel}` : ''].filter(Boolean).join(' + ') || 'bulk',
        oldValue: 'Mixed',
        newValue: `${bulkPreviewRows.length} change(s) applied`,
        expiryDate: bulkExpiry || undefined,
        reason: bulkReason
      })
    );
    setBulkReason('');
    setBulkTenantIds([]);
    onNotify(vText(lang, `Bulk applied changes to ${targetSet.size} customer(s) cleanly.`, `${targetSet.size} ग्राहकों पर बदलाव लागू हो गए।`));
  };

  const handleReviewModuleRequest = async (req: VendorSupportTicket, decision: 'APPROVED' | 'DECLINED') => {
    if (!canManageReleases) return;
    const reply = (replyDrafts[req.id] || '').trim() || (decision === 'APPROVED' ? 'Module enabled as requested.' : 'Declined for current plan.');
    const expiry = (expiryDrafts[req.id] || '').trim() || undefined;
    const now = new Date().toISOString();
    const updatedTicket: VendorSupportTicket = {
      ...req,
      status: 'RESOLVED',
      approvalStatus: decision,
      approvedExpiryDate: decision === 'APPROVED' ? expiry : undefined,
      vendorReplyMessage: reply,
      resolutionNote: reply,
      updatedAt: now
    };
    await onSaveVendorTicket(updatedTicket);

    const org = organisations.find((o) => o.tenantId === req.tenantId);
    if (decision === 'APPROVED' && org && req.requestedFeature) {
      const updatedOrg = applyTenantModuleOverride(org, req.requestedFeature, true, `Approved request ${req.ticketNumber}: ${reply}`, expiry);
      await onUpdateTenant(updatedOrg);
    }
    await onRecordChangeLog(
      createVendorChangeLog({
        actorUid: user.uid,
        actorName: user.displayName,
        actorRole: vendorRole,
        targetType: 'MODULE_REQUEST',
        targetId: req.tenantId,
        targetName: req.companyName,
        field: req.requestedFeature ?? req.subject,
        oldValue: 'PENDING',
        newValue: decision,
        expiryDate: decision === 'APPROVED' ? expiry : undefined,
        reason: reply
      })
    );
    onNotify(vText(lang, `Request ${req.ticketNumber} marked ${decision}.`, `अनुरोध ${req.ticketNumber} को ${decision} किया गया।`));
  };

  const handleStartReadOnlyPreview = async () => {
    if (!consentTargetOrg || consentNote.trim().length < 5) {
      onNotify(vText(lang, 'Log customer consent details (>= 5 chars) before opening read-only preview.', 'प्रीव्यू से पहले ग्राहक की सहमति (Consent) कम से कम 5 अक्षरों में दर्ज करें।'));
      return;
    }
    await onRecordChangeLog(
      createVendorChangeLog({
        actorUid: user.uid,
        actorName: user.displayName,
        actorRole: vendorRole,
        targetType: 'SUPPORT_PREVIEW',
        targetId: consentTargetOrg.tenantId,
        targetName: consentTargetOrg.companyName,
        field: 'READ_ONLY_SUPPORT_PREVIEW',
        oldValue: 'CLOSED',
        newValue: 'OPENED_WITH_CONSENT',
        reason: consentNote.trim()
      })
    );
    setPreviewingOrg(consentTargetOrg);
    setConsentTargetOrg(null);
    setConsentNote('');
  };

  const handleExportHistoryCsv = () => {
    const csv = buildVendorChangeHistoryCsv(filteredHistory);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendor-change-history-${getIstDateIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(vText(lang, 'Exported Vendor Change History CSV.', 'Change History CSV डाउनलोड हो गई।'));
  };

  const sectionTabs: Array<{ id: HubSection; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'HEALTH', label: vText(lang, 'Version & Health', 'Version और Health'), Icon: Activity },
    { id: 'OVERRIDES', label: vText(lang, 'Release & Kill Switch', 'Release व Kill Switch'), Icon: Rocket },
    { id: 'BULK', label: vText(lang, 'Bulk Apply', 'Bulk Apply'), Icon: Users },
    { id: 'REQUESTS', label: vText(lang, `Customer Requests (${pendingReqCount})`, `ग्राहक अनुरोध (${pendingReqCount})`), Icon: Inbox },
    { id: 'HISTORY', label: vText(lang, `Change History (${changeLogs.length})`, `बदलाव इतिहास (${changeLogs.length})`), Icon: History }
  ];

  return (
    <div data-testid="vendor-release-controls-hub" className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {sectionTabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={`release-hub-tab-${id}`}
            onClick={() => setSection(id)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              section === id
                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {section === 'HEALTH' && (
        <div data-testid="vendor-health-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, 'Customer Version, Sync Health & Release Channels', 'ग्राहक App Version, Sync Health और Release Channel')}
              </h3>
              <p className="text-xs text-slate-500">
                {vText(lang, `Latest release: ${latestVersion}`, `नया Version: ${latestVersion}`)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="filter-outdated-versions-btn"
                onClick={() => setOnlyOutdated((v) => !v)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-bold ${
                  onlyOutdated ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {onlyOutdated ? vText(lang, 'Showing Outdated Only', 'सिर्फ़ पुराने Version') : vText(lang, 'Filter Outdated Versions', 'पुराने Version छांटें')}
              </button>
              <select
                data-testid="filter-release-channel-select"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as 'ALL' | ReleaseChannel)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              >
                <option value="ALL">{vText(lang, 'All Channels', 'सभी Channels')}</option>
                <option value="STABLE">{tUi(lang, 'ui_stable_fa3a')}</option>
                <option value="EARLY_ACCESS">{tUi(lang, 'ui_early_access_e4c8')}</option>
                <option value="BETA">{tUi(lang, 'ui_beta_0b87')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredHealthOrgs.map((org) => {
              const outdated = isTenantAppOutdated(org, latestVersion);
              const pricing = resolveCustomerEffectivePrice(org, planCatalog);
              return (
                <div
                  key={org.tenantId}
                  data-testid={`health-org-row-${org.tenantId}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-slate-900">{org.companyName}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${outdated ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {org.appVersion || 'Unknown'} {outdated ? '• Outdated' : '• Current'}
                      </span>
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                        {org.releaseChannel ?? 'STABLE'}
                      </span>
                      {pricing.isGrandfathered && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          Locked {formatINR(pricing.monthlyINR)}/mo ({pricing.versionLabel})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {tUi(lang, 'ui_last_active_87d3')} <strong>{org.lastActiveAt ? org.lastActiveAt.slice(0, 16).replace('T', ' ') : '—'}</strong>
                      {' • '}Last Sync: <strong>{org.lastSyncAt ? org.lastSyncAt.slice(0, 16).replace('T', ' ') : '—'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManageReleases && (
                      <select
                        aria-label={`Release channel for ${org.companyName}`}
                        value={org.releaseChannel ?? 'STABLE'}
                        onChange={(e) => {
                          const nextCh = e.target.value as ReleaseChannel;
                          const prevCh = org.releaseChannel ?? 'STABLE';
                          void onUpdateTenant({ ...org, releaseChannel: nextCh });
                          void onRecordChangeLog(
                            createVendorChangeLog({
                              actorUid: user.uid,
                              actorName: user.displayName,
                              actorRole: vendorRole,
                              targetType: 'RELEASE_CHANNEL',
                              targetId: org.tenantId,
                              targetName: org.companyName,
                              field: 'releaseChannel',
                              oldValue: prevCh,
                              newValue: nextCh,
                              reason: `Switched release channel to ${nextCh}`
                            })
                          );
                        }}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                      >
                        <option value="STABLE">{tUi(lang, 'ui_stable_fa3a')}</option>
                        <option value="EARLY_ACCESS">{tUi(lang, 'ui_early_access_e4c8')}</option>
                        <option value="BETA">{tUi(lang, 'ui_beta_0b87')}</option>
                      </select>
                    )}
                    <button
                      type="button"
                      data-testid={`preview-as-customer-btn-${org.tenantId}`}
                      onClick={() => {
                        setConsentTargetOrg(org);
                        setConsentNote('');
                      }}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      <Eye className="h-4 w-4" /> {vText(lang, 'Preview as Customer', 'ग्राहक प्रीव्यू (Read-Only)')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {section === 'OVERRIDES' && (
        <div data-testid="vendor-overrides-panel" className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {vText(lang, 'Customer Module Override & Instant Kill Switch', 'ग्राहक मॉड्यूल Override और Instant Kill Switch')}
            </h3>
            <div className="space-y-2.5">
              <select
                data-testid="override-tenant-select"
                value={targetTenantId}
                onChange={(e) => setTargetTenantId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold"
              >
                {organisations.map((o) => (
                  <option key={o.tenantId} value={o.tenantId}>{o.companyName} ({o.planId})</option>
                ))}
              </select>
              <select
                data-testid="override-module-select"
                value={overrideFlag}
                onChange={(e) => setOverrideFlag(e.target.value as SaasFeatureFlag)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {ALL_FEATURE_FLAGS.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  data-testid="override-state-select"
                  value={overrideEnabled ? 'ON' : 'OFF'}
                  onChange={(e) => setOverrideEnabled(e.target.value === 'ON')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold"
                >
                  <option value="ON">{vText(lang, 'Enable Module (ON)', 'चालू करें (ON)')}</option>
                  <option value="OFF">{vText(lang, 'Disable Module (OFF)', 'बंद करें (OFF)')}</option>
                </select>
                <div>
                  <input
                    type="date"
                    data-testid="override-expiry-input"
                    aria-label="Optional trial expiry date"
                    value={overrideExpiry}
                    onChange={(e) => setOverrideExpiry(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
                  />
                </div>
              </div>
              <input
                type="text"
                data-testid="override-reason-input"
                aria-label="Mandatory override reason"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder={vText(lang, 'Mandatory reason note (e.g. Trial module until 15 Jan) *', 'अनिवार्य कारण लिखें (जैसे: 15 जनवरी तक ट्रायल) *')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="apply-override-btn"
                  disabled={!canManageReleases}
                  onClick={() => void handleApplySingleOverride(false)}
                  className="min-h-[48px] rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {vText(lang, 'Save Override + Log', 'Override सेव करें')}
                </button>
                <button
                  type="button"
                  data-testid="kill-switch-btn"
                  disabled={!canManageReleases}
                  onClick={() => void handleApplySingleOverride(true)}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-3 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <PowerOff className="h-4 w-4" /> {vText(lang, 'Disable Instantly (Kill Switch)', 'तुरंत बंद करें (Kill Switch)')}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {vText(lang, 'Gradual Module Rollout List', 'चुने हुए ग्राहकों के लिए Rollout List')}
            </h3>
            <select
              data-testid="rollout-module-select"
              value={rolloutFlag}
              onChange={(e) => setRolloutFlag(e.target.value as SaasFeatureFlag)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold"
            >
              {ALL_FEATURE_FLAGS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {organisations.map((org) => {
                const inList = (platformConfig.moduleRolloutLists?.[rolloutFlag] ?? []).includes(org.tenantId);
                return (
                  <label
                    key={org.tenantId}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                  >
                    <span className="truncate">{org.companyName} ({org.releaseChannel ?? 'STABLE'})</span>
                    <input
                      type="checkbox"
                      disabled={!canManageReleases}
                      data-testid={`rollout-toggle-${org.tenantId}`}
                      checked={inList}
                      onChange={() => void handleToggleRolloutTenant(org.tenantId)}
                      className="h-4 w-4 accent-indigo-600"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {section === 'BULK' && (
        <div data-testid="vendor-bulk-apply-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 sm:p-5">
          <h3 className="text-sm font-extrabold text-slate-900">
            {vText(lang, 'Bulk Apply to Several Customers (With Live Preview)', 'एक साथ कई ग्राहकों पर लागू करें (Preview के साथ)')}
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700">{vText(lang, `Select Customers (${bulkTenantIds.length})`, `ग्राहक चुनें (${bulkTenantIds.length})`)}</p>
                <button
                  type="button"
                  data-testid="bulk-select-all-btn"
                  onClick={() =>
                    setBulkTenantIds((prev) =>
                      prev.length === organisations.length ? [] : organisations.map((o) => o.tenantId)
                    )
                  }
                  className="text-xs font-bold text-indigo-700 underline"
                >
                  {bulkTenantIds.length === organisations.length ? vText(lang, 'Clear All', 'सभी हटाएँ') : vText(lang, 'Select All', 'सभी चुनें')}
                </button>
              </div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {organisations.map((org) => {
                  const checked = bulkTenantIds.includes(org.tenantId);
                  return (
                    <label key={org.tenantId} className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold">
                      <input
                        type="checkbox"
                        data-testid={`bulk-check-${org.tenantId}`}
                        checked={checked}
                        onChange={() =>
                          setBulkTenantIds((prev) =>
                            checked ? prev.filter((id) => id !== org.tenantId) : [...prev, org.tenantId]
                          )
                        }
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="truncate">{org.companyName}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <select
                data-testid="bulk-module-select"
                value={bulkModuleFlag}
                onChange={(e) => setBulkModuleFlag(e.target.value as SaasFeatureFlag | '')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              >
                <option value="">{vText(lang, 'No module change', 'मॉड्यूल न बदलें')}</option>
                {ALL_FEATURE_FLAGS.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bulkModuleEnabled ? 'ON' : 'OFF'}
                  onChange={(e) => setBulkModuleEnabled(e.target.value === 'ON')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold"
                >
                  <option value="ON">ON</option>
                  <option value="OFF">OFF</option>
                </select>
                <input
                  type="date"
                  value={bulkExpiry}
                  onChange={(e) => setBulkExpiry(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
                />
              </div>
              <select
                value={bulkChannel}
                onChange={(e) => setBulkChannel(e.target.value as ReleaseChannel | '')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              >
                <option value="">{vText(lang, 'Keep current release channel', 'Release Channel न बदलें')}</option>
                <option value="STABLE">{tUi(lang, 'ui_stable_fa3a')}</option>
                <option value="EARLY_ACCESS">{tUi(lang, 'ui_early_access_e4c8')}</option>
                <option value="BETA">{tUi(lang, 'ui_beta_0b87')}</option>
              </select>
              <input
                type="text"
                data-testid="bulk-reason-input"
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder={vText(lang, 'Mandatory reason note for bulk apply *', 'Bulk Apply का अनिवार्य कारण *')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              />
            </div>
          </div>

          {bulkPreviewRows.length > 0 && (
            <div data-testid="bulk-preview-table" className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2 text-xs">
              <p className="font-extrabold text-indigo-950">
                {vText(lang, `Preview of Changes (${bulkPreviewRows.length} change(s))`, `बदलाव का प्रीव्यू (${bulkPreviewRows.length})`)}
              </p>
              {bulkPreviewRows.map((r, i) => (
                <div key={`${r.tenantId}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                  <span className="font-bold text-slate-900">{r.companyName} • {r.changeSummary}</span>
                  <span className="font-mono font-bold text-indigo-700">{r.oldValue} → {r.newValue}</span>
                </div>
              ))}
              <button
                type="button"
                data-testid="bulk-execute-btn"
                disabled={!canManageReleases}
                onClick={() => void handleExecuteBulkApply()}
                className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
              >
                {vText(lang, `Apply to ${bulkTenantIds.length} Selected Customer(s)`, `${bulkTenantIds.length} ग्राहकों पर लागू करें`)}
              </button>
            </div>
          )}
        </div>
      )}

      {section === 'REQUESTS' && (
        <div data-testid="vendor-module-requests-queue" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
          <h3 className="text-sm font-extrabold text-slate-900">
            {vText(lang, `Customer Module Activation Requests (${moduleRequests.length})`, `ग्राहक मॉड्यूल चालू करने के अनुरोध (${moduleRequests.length})`)}
          </h3>
          {moduleRequests.length === 0 ? (
            <p className="text-xs text-slate-500">
              {vText(lang, 'No pending "Ask vendor to enable" requests right now.', 'अभी कोई मॉड्यूल चालू करने का अनुरोध पेंडिंग नहीं है।')}
            </p>
          ) : (
            <div className="space-y-3">
              {moduleRequests.map((req) => {
                const status = req.approvalStatus ?? (req.status === 'RESOLVED' ? 'APPROVED' : 'PENDING');
                return (
                  <div key={req.id} data-testid={`module-request-row-${req.id}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-slate-900">
                          {req.ticketNumber} • {req.companyName}
                        </p>
                        <p className="text-slate-600">
                          {req.subject} {req.requestedFeature ? `(${getFeatureLabel(req.requestedFeature)})` : ''}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : status === 'DECLINED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>
                        {status}
                      </span>
                    </div>

                    {status === 'PENDING' && canManageReleases ? (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            data-testid={`req-reply-input-${req.id}`}
                            value={replyDrafts[req.id] ?? ''}
                            onChange={(e) => setReplyDrafts((p) => ({ ...p, [req.id]: e.target.value }))}
                            placeholder={vText(lang, 'Reply message to customer...', 'ग्राहक को जवाब लिखें...')}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
                          />
                          <input
                            type="date"
                            data-testid={`req-expiry-input-${req.id}`}
                            aria-label="Optional trial expiry"
                            value={expiryDrafts[req.id] ?? ''}
                            onChange={(e) => setExpiryDrafts((p) => ({ ...p, [req.id]: e.target.value }))}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            data-testid={`approve-req-btn-${req.id}`}
                            onClick={() => void handleReviewModuleRequest(req, 'APPROVED')}
                            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                          >
                            <CheckCircle2 className="h-4 w-4" /> {vText(lang, 'Approve (Enable Module)', 'मंज़ूर करें (Approve)')}
                          </button>
                          <button
                            type="button"
                            data-testid={`decline-req-btn-${req.id}`}
                            onClick={() => void handleReviewModuleRequest(req, 'DECLINED')}
                            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                          >
                            <XCircle className="h-4 w-4" /> {vText(lang, 'Decline', 'अस्वीकार करें')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      req.vendorReplyMessage && (
                        <p className="text-[11px] font-semibold text-slate-700">
                          Reply: {req.vendorReplyMessage} {req.approvedExpiryDate ? `(until ${req.approvedExpiryDate})` : ''}
                        </p>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'HISTORY' && (
        <div data-testid="vendor-change-history-panel" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              {vText(lang, `Change History (${filteredHistory.length})`, `बदलाव इतिहास (${filteredHistory.length})`)}
            </h3>
            <button
              type="button"
              data-testid="export-change-history-csv-btn"
              onClick={handleExportHistoryCsv}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
            >
              <Download className="h-4 w-4" /> {vText(lang, 'Export CSV', 'CSV Export')}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              data-testid="history-search-input"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder={vText(lang, 'Filter by customer, module, actor or reason...', 'ग्राहक, मॉड्यूल या कारण से खोजें...')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base"
            />
            <select
              data-testid="history-type-filter"
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value as 'ALL' | VendorChangeTargetType)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
            >
              <option value="ALL">{vText(lang, 'All Change Types', 'सभी प्रकार')}</option>
              <option value="PLAN">{tUi(lang, 'ui_plan_edits_701f')}</option>
              <option value="ADDON">{tUi(lang, 'ui_add_on_packs_3560')}</option>
              <option value="TENANT_MODULE">{tUi(lang, 'ui_module_overrides_kill_switch_a6ce')}</option>
              <option value="TENANT_QUOTA">{tUi(lang, 'ui_quota_overrides_e085')}</option>
              <option value="RELEASE_CHANNEL">{tUi(lang, 'ui_release_channels_00d7')}</option>
              <option value="BULK_APPLY">{tUi(lang, 'ui_bulk_apply_65b1')}</option>
              <option value="MODULE_REQUEST">{tUi(lang, 'ui_customer_requests_7368')}</option>
              <option value="SUPPORT_PREVIEW">{tUi(lang, 'ui_support_preview_consent_4606')}</option>
            </select>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredHistory.map((l) => (
              <div key={l.id} data-testid={`change-log-row-${l.id}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    [{l.targetType}] {l.targetName} — {l.field}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3 w-3" /> {l.timestamp.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-indigo-800">
                  {l.oldValue} → {l.newValue}{l.expiryDate ? ` (expires ${l.expiryDate})` : ''}
                </p>
                <p className="text-slate-600">
                  By <strong>{l.actorName}</strong> • Reason: {l.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {consentTargetOrg && (
        <div role="dialog" aria-modal="true" data-testid="support-preview-consent-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rf-independent-scroll rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo-700 font-extrabold text-sm">
                <ShieldAlert className="h-5 w-5" />
                {vText(lang, 'Customer Consent Required (Read-Only)', 'ग्राहक की सहमति दर्ज करें (Read-Only)')}
              </div>
              <button type="button" onClick={() => setConsentTargetOrg(null)} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {vText(
                lang,
                `Opening Read-Only Support Preview for ${consentTargetOrg.companyName}. Enter how customer consent was obtained — this is permanently logged in Change History.`,
                `${consentTargetOrg.companyName} का Read-Only Support प्रीव्यू खोलने से पहले सहमति का विवरण लिखें (यह Change History में सेव होगा)।`
              )}
            </p>
            <input
              type="text"
              data-testid="support-consent-input"
              value={consentNote}
              onChange={(e) => setConsentNote(e.target.value)}
              placeholder={vText(lang, 'e.g. Owner approved on WhatsApp call #SUP-002 *', 'जैसे: मालिक ने कॉल/WhatsApp पर सहमति दी *')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base"
            />
            <button
              type="button"
              data-testid="confirm-support-preview-btn"
              onClick={() => void handleStartReadOnlyPreview()}
              className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white"
            >
              {vText(lang, 'Log Consent & Open Read-Only View', 'सहमति लॉग करें और Read-Only प्रीव्यू खोलें')}
            </button>
          </div>
        </div>
      )}

      {previewingOrg && (
        <div role="dialog" aria-modal="true" data-testid="readonly-customer-preview-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                {vText(lang, 'READ-ONLY SUPPORT PREVIEW — All customer edits disabled • Consent logged', 'READ-ONLY SUPPORT प्रीव्यू — कोई बदलाव संभव नहीं • सहमति लॉग हो चुकी है')}
              </span>
              <button
                type="button"
                data-testid="close-readonly-preview-btn"
                onClick={() => setPreviewingOrg(null)}
                className="min-h-[38px] rounded-lg bg-slate-900 px-3 py-1 text-white"
              >
                {vText(lang, 'Exit Preview', 'बंद करें')}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-slate-500">{tUi(lang, 'ui_workspace_03a2')}</p>
                <p className="font-extrabold text-slate-900">{previewingOrg.companyName}</p>
                <p className="font-mono text-[11px] text-slate-500">{previewingOrg.gstin}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-slate-500">Plan &amp; Channel</p>
                <p className="font-extrabold text-indigo-700">{previewingOrg.planId} • {previewingOrg.releaseChannel ?? 'STABLE'}</p>
                <p className="text-[11px] text-slate-600">Status: {previewingOrg.status}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-slate-500">App Version &amp; Sync</p>
                <p className="font-extrabold text-slate-900">{previewingOrg.appVersion || 'Unknown'}</p>
                <p className="text-[11px] text-slate-600">Users: {previewingOrg.activeUsersCount} • Bills: {previewingOrg.monthlyInvoicesCount}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-800">{vText(lang, 'Effective Modules (Read-Only)', 'सक्रिय मॉड्यूल (Read-Only)')}</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {ALL_FEATURE_FLAGS.map((f) => {
                  const on = hasEffectiveFeature(previewingOrg, f.id);
                  const exp = previewingOrg.featureOverrideExpiries?.[f.id];
                  return (
                    <div key={f.id} className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${on ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-400'}`}>
                      {f.label} — {on ? 'ON' : 'OFF'}{exp ? ` (${exp})` : ''}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
