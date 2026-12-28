import React, { useMemo, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Database,
  IndianRupee,
  Megaphone,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  XCircle
} from 'lucide-react';
import type {
  AppLanguage,
  PlatformCommercialConfig,
  RiskyApprovalActionType,
  SaasBillingInvoice,
  TenantOrganisation,
  VendorRole,
  VendorSecondAdminApproval
} from '../types/domain';
import {
  applyTenantFairUseLimit,
  buildRenewalsCalendar,
  buildSimpleRevenueGstLedger,
  computeFairUseGuardSummary,
  createScheduledMaintenanceNotice,
  createSecondAdminApprovalRequest,
  createTargetedAnnouncementRecord,
  decideSecondAdminApproval,
  parseCustomerHelpDiagnostics,
  vText
} from '../lib/vendorRedesignEngine';
import { formatINR } from '../lib/indianFormat';
import { getIstDateIso } from '../lib/istDate';
import { VirtualList } from './VirtualList';

interface RenewalsAndLedgerProps {
  lang: AppLanguage;
  organisations: TenantOrganisation[];
  invoices: SaasBillingInvoice[];
  canViewRevenue: boolean;
  onOpenCustomer360: (tenantId: string) => void;
  onExportRevenueCsv: () => void;
}

export const VendorRenewalsAndLedgerView: React.FC<RenewalsAndLedgerProps> = ({
  lang,
  organisations,
  invoices,
  canViewRevenue,
  onOpenCustomer360,
  onExportRevenueCsv
}) => {
  const renewals = useMemo(() => buildRenewalsCalendar(organisations, undefined, lang), [organisations, lang]);
  const ledger = useMemo(() => buildSimpleRevenueGstLedger(invoices), [invoices]);

  return (
    <div className="space-y-4 text-xs">
      <div data-testid="vendor-renewals-calendar" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Calendar className="h-5 w-5 text-indigo-700" />
            <span>{vText(lang, `Renewals Calendar (${renewals.length})`, `नवीनीकरण कैलेंडर (${renewals.length})`)}</span>
          </h3>
        </div>
        <VirtualList
          testId="vendor-renewals-virtual-list"
          items={renewals}
          itemHeightPx={74}
          containerHeightPx={Math.min(300, Math.max(90, renewals.length * 74))}
          getKey={(r) => r.tenantId}
          renderItem={(r) => (
            <div className="flex h-[68px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    r.bucket === 'OVERDUE' ? 'bg-rose-100 text-rose-900' : r.bucket === 'NEXT_7_DAYS' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                  }`}>
                    {r.daysUntilRenewal < 0 ? `${Math.abs(r.daysUntilRenewal)}d overdue` : `${r.daysUntilRenewal}d left`}
                  </span>
                  <p className="truncate font-extrabold text-slate-900">{r.companyName}</p>
                </div>
                <p className="text-[11px] text-slate-600">{r.planId} • Due: {r.renewalDate}</p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenCustomer360(r.tenantId)}
                  className="min-h-[44px] rounded-xl border border-indigo-200 bg-white px-3 py-1.5 font-bold text-indigo-900"
                >
                  360°
                </button>
                <a
                  href={r.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-extrabold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                </a>
              </div>
            </div>
          )}
        />
      </div>

      {canViewRevenue && (
        <div data-testid="vendor-simple-revenue-gst-ledger" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <IndianRupee className="h-5 w-5 text-emerald-700" />
              <span>{vText(lang, 'Revenue & GST Ledger', 'राजस्व और GST बही')}</span>
            </h3>
            <button
              type="button"
              onClick={onExportRevenueCsv}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-bold text-slate-800"
            >
              {vText(lang, 'Export CSV', 'CSV डाउनलोड')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <p className="text-[11px] text-slate-500">{vText(lang, 'Taxable', 'कर योग्य')}</p>
              <p className="text-sm font-black text-slate-900">{formatINR(ledger.totalTaxableINR)}</p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-3 border border-indigo-200">
              <p className="text-[11px] text-indigo-700">{vText(lang, 'GST (18%)', 'GST (18%)')}</p>
              <p className="text-sm font-black text-indigo-900">{formatINR(ledger.totalGstINR)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200">
              <p className="text-[11px] text-emerald-700">{vText(lang, 'Collected', 'कुल प्राप्ति')}</p>
              <p className="text-sm font-black text-emerald-900">{formatINR(ledger.totalCollectedINR)}</p>
            </div>
          </div>
          {invoices.length > 0 && (
            <VirtualList
              testId="vendor-revenue-virtual-list"
              items={invoices}
              itemHeightPx={64}
              containerHeightPx={Math.min(260, Math.max(70, invoices.length * 64))}
              getKey={(inv) => inv.id}
              renderItem={(inv) => (
                <div className="flex h-[58px] items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-slate-900">{inv.invoiceNumber} • {inv.companyName}</p>
                    <p className="text-[11px] text-slate-500">{inv.paidDate} • {inv.planId} ({inv.billingCycleDays}d)</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-extrabold text-emerald-800">{formatINR(inv.totalAmountINR)}</p>
                    <p className="text-[10px] text-slate-500">GST {formatINR(inv.gstAmountINR)}</p>
                  </div>
                </div>
              )}
            />
          )}
        </div>
      )}
    </div>
  );
};

interface SupportToolsProps {
  lang: AppLanguage;
  actorName: string;
  organisations: TenantOrganisation[];
  platformConfig: PlatformCommercialConfig;
  canPublishBroadcasts: boolean;
  onSavePlatformConfig: (next: PlatformCommercialConfig) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorSupportToolsPanel: React.FC<SupportToolsProps> = ({
  lang,
  actorName,
  organisations,
  platformConfig,
  canPublishBroadcasts,
  onSavePlatformConfig,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [diagRaw, setDiagRaw] = useState('');
  const parsedDiag = useMemo(() => (diagRaw.trim() ? parseCustomerHelpDiagnostics(diagRaw) : null), [diagRaw]);

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTargetAll, setAnnTargetAll] = useState(true);
  const [annSelectedIds, setAnnSelectedIds] = useState<string[]>([]);

  const today = getIstDateIso();
  const [maintStart, setMaintStart] = useState(`${today}T23:00+05:30`);
  const [maintEnd, setMaintEnd] = useState(`${today}T23:30+05:30`);
  const [maintMsgEn, setMaintMsgEn] = useState('Brief maintenance tonight — offline billing keeps working safely.');
  const [maintMsgHi, setMaintMsgHi] = useState('आज रात छोटा मेंटेनेंस रहेगा — ऑफ़लाइन बिलिंग बिना रुके चलती रहेगी।');

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = createTargetedAnnouncementRecord({
      titleEn: annTitle,
      messageEn: annMessage,
      targetTenantIds: annTargetAll ? ['*'] : annSelectedIds,
      createdByName: actorName
    });
    if (!res.ok) { onNotify(res.error); return; }
    const nextList = [res.announcement, ...(platformConfig.targetedAnnouncements ?? [])].slice(0, 30);
    await onSavePlatformConfig({ ...platformConfig, targetedAnnouncements: nextList });
    setAnnTitle('');
    setAnnMessage('');
    onNotify(vText(lang, 'Announcement published to chosen customers.', 'चुने हुए ग्राहकों को सूचना भेज दी गई।'));
  };

  const handleScheduleMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = createScheduledMaintenanceNotice({
      startIst: maintStart,
      endIst: maintEnd,
      messageEn: maintMsgEn,
      messageHinglish: maintMsgHi,
      scheduledByName: actorName
    });
    if (!res.ok) { onNotify(res.error); return; }
    await onSavePlatformConfig({ ...platformConfig, scheduledMaintenance: res.notice });
    onNotify(vText(lang, 'Scheduled maintenance notice saved.', 'मेंटेनेंस सूचना शेड्यूल हो गई।'));
  };

  return (
    <div className="space-y-4 text-xs">
      <div data-testid="vendor-diagnostics-viewer" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <ClipboardCheck className="h-5 w-5 text-indigo-700" />
          <span>{vText(lang, 'Customer Help Diagnostics Viewer', 'ग्राहक Help डायग्नोस्टिक्स व्यूअर')}</span>
        </h3>
        <textarea
          rows={4}
          data-testid="vendor-diagnostics-paste-input"
          value={diagRaw}
          onChange={(e) => setDiagRaw(e.target.value)}
          placeholder={vText(
            lang,
            'Paste the privacy-safe diagnostics copied from the customer Help screen...',
            'ग्राहक की Help स्क्रीन से कॉपी किया गया डायग्नोस्टिक्स टेक्स्ट यहाँ पेस्ट करें...'
          )}
          className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
        />
        {parsedDiag && parsedDiag.valid && (
          <div data-testid="vendor-diagnostics-parsed-card" className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div><span className="text-slate-500">{tUi(lang, 'ui_product_465d')}</span> <strong>{parsedDiag.activeProduct}</strong></div>
              <div><span className="text-slate-500">{tUi(lang, 'ui_version_9d29')}</span> <strong className="font-mono">{parsedDiag.appVersion}</strong></div>
              <div><span className="text-slate-500">{tUi(lang, 'ui_plan_6ba4')}</span> <strong>{parsedDiag.plan}</strong></div>
              <div><span className="text-slate-500">{tUi(lang, 'ui_network_cba3')}</span> <strong>{parsedDiag.network}</strong></div>
              <div><span className="text-slate-500">{tUi(lang, 'ui_offline_queue_0bba')}</span> <strong>{parsedDiag.offlineQueueSize}</strong></div>
              <div><span className="text-slate-500">{tUi(lang, 'ui_client_7a97')}</span> <strong>{parsedDiag.client}</strong></div>
            </div>
            {(isHi ? parsedDiag.alertsHinglish : parsedDiag.alertsEn).map((al, idx) => (
              <p key={idx} className="flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {al}
              </p>
            ))}
          </div>
        )}
      </div>

      {canPublishBroadcasts && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void handlePublishAnnouncement(e)} data-testid="vendor-targeted-announcement-form" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Megaphone className="h-5 w-5 text-emerald-700" />
              <span>{vText(lang, 'Announce to Chosen Customers', 'चुने हुए ग्राहकों को सूचना भेजें')}</span>
            </h3>
            <input
              type="text"
              data-testid="vendor-announce-title-input"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder={vText(lang, 'Short title...', 'छोटा शीर्षक...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <textarea
              rows={2}
              data-testid="vendor-announce-message-input"
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder={vText(lang, 'Message for chosen customers...', 'चुने ग्राहकों के लिए संदेश...')}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-base"
            />
            <label className="flex items-center gap-2 font-bold text-slate-700">
              <input type="checkbox" checked={annTargetAll} onChange={(e) => setAnnTargetAll(e.target.checked)} />
              <span>{vText(lang, 'Send to ALL customers', 'सभी ग्राहकों को भेजें')}</span>
            </label>
            {!annTargetAll && (
              <div className="max-h-32 overflow-y-auto space-y-1 rounded-xl border border-slate-200 p-2">
                {organisations.map((o) => (
                  <label key={o.tenantId} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={annSelectedIds.includes(o.tenantId)}
                      onChange={(e) =>
                        setAnnSelectedIds((prev) =>
                          e.target.checked ? [...prev, o.tenantId] : prev.filter((id) => id !== o.tenantId)
                        )
                      }
                    />
                    <span>{o.companyName}</span>
                  </label>
                ))}
              </div>
            )}
            <button
              type="submit"
              data-testid="vendor-announce-publish-btn"
              className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
            >
              {vText(lang, 'Publish Announcement', 'सूचना भेजें')}
            </button>
          </form>

          <form onSubmit={(e) => void handleScheduleMaintenance(e)} data-testid="vendor-maintenance-schedule-form" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Wrench className="h-5 w-5 text-amber-700" />
              <span>{vText(lang, 'Schedule Maintenance Notice (IST)', 'मेंटेनेंस सूचना शेड्यूल करें (IST)')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                data-testid="vendor-maint-start-input"
                value={maintStart}
                onChange={(e) => setMaintStart(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-xs font-mono"
              />
              <input
                type="text"
                data-testid="vendor-maint-end-input"
                value={maintEnd}
                onChange={(e) => setMaintEnd(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-xs font-mono"
              />
            </div>
            <input
              type="text"
              data-testid="vendor-maint-msg-en-input"
              value={maintMsgEn}
              onChange={(e) => setMaintMsgEn(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <input
              type="text"
              value={maintMsgHi}
              onChange={(e) => setMaintMsgHi(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <button
              type="submit"
              data-testid="vendor-maint-save-btn"
              className="min-h-[44px] w-full rounded-xl bg-amber-700 px-4 py-2 font-extrabold text-white"
            >
              {vText(lang, 'Schedule Maintenance Banner', 'मेंटेनेंस बैनर शेड्यूल करें')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

interface SafetyAndFairUseProps {
  lang: AppLanguage;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  organisations: TenantOrganisation[];
  platformConfig: PlatformCommercialConfig;
  onUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorSafetyAndFairUsePanel: React.FC<SafetyAndFairUseProps> = ({
  lang,
  actorUid,
  actorName,
  actorRole,
  organisations,
  platformConfig,
  onUpdateTenant,
  onSavePlatformConfig,
  onNotify
}) => {
  const fairUse = useMemo(() => computeFairUseGuardSummary(organisations), [organisations]);
  const approvals = platformConfig.pendingSecondAdminApprovals ?? [];

  const [reqActionType, setReqActionType] = useState<RiskyApprovalActionType>('PRICE_CHANGE');
  const [reqTargetName, setReqTargetName] = useState('Growth Plan');
  const [reqSummary, setReqSummary] = useState('');
  const [reqReason, setReqReason] = useState('');

  const handleRequestApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = createSecondAdminApprovalRequest({
      actionType: reqActionType,
      title: `${reqActionType.replace('_', ' ')}: ${reqTargetName}`,
      summary: reqSummary.trim() || reqTargetName,
      targetId: reqTargetName.toLowerCase().replace(/\s+/g, '-'),
      targetName: reqTargetName,
      reason: reqReason,
      requestedByUid: actorUid,
      requestedByName: actorName,
      requestedByRole: actorRole
    });
    if (!res.ok) { onNotify(res.error); return; }
    await onSavePlatformConfig({
      ...platformConfig,
      pendingSecondAdminApprovals: [res.approval, ...approvals].slice(0, 50)
    });
    setReqSummary('');
    setReqReason('');
    onNotify(vText(lang, 'Submitted for Second Vendor-Admin Approval.', 'दूसरे Vendor Admin की मंज़ूरी के लिए भेजा गया।'));
  };

  const handleDecide = async (approval: VendorSecondAdminApproval, decision: 'APPROVED' | 'REJECTED') => {
    const res = decideSecondAdminApproval({
      approval,
      approverUid: actorUid,
      approverName: actorName,
      approverRole: actorRole,
      decision
    });
    if (!res.ok) { onNotify(res.error); return; }
    await onSavePlatformConfig({
      ...platformConfig,
      pendingSecondAdminApprovals: approvals.map((a) => (a.id === approval.id ? res.updated : a))
    });
    onNotify(vText(lang, `Second-admin approval ${decision.toLowerCase()}.`, `दूसरी एडमिन मंज़ूरी ${decision} हुई।`));
  };

  return (
    <div className="space-y-4 text-xs">
      <div data-testid="vendor-fair-use-guard-panel" className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Database className="h-5 w-5 text-indigo-700" />
            <span>{vText(lang, 'Fair-Use Guard (Firebase Spark Free Quota)', 'Fair-Use गार्ड (Spark मुफ़्त कोटा)')}</span>
          </h3>
          <span
            data-testid="fair-use-project-status-badge"
            className={`rounded-full px-3 py-1 font-extrabold ${
              fairUse.projectStatus === 'CRITICAL_90'
                ? 'bg-rose-100 text-rose-900'
                : fairUse.projectStatus === 'WARNING_70'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-900'
            }`}
          >
            Reads {fairUse.projectReadPercent}% • Writes {fairUse.projectWritePercent}%
          </span>
        </div>

        <VirtualList
          testId="vendor-fair-use-virtual-list"
          items={fairUse.rows}
          itemHeightPx={74}
          containerHeightPx={Math.min(280, Math.max(85, fairUse.rows.length * 74))}
          getKey={(r) => r.tenantId}
          renderItem={(r) => {
            const org = organisations.find((o) => o.tenantId === r.tenantId);
            return (
              <div className="flex h-[68px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-slate-900">{r.companyName}</p>
                  <p className="font-mono text-[11px] text-slate-600">
                    R: {r.readsToday}/{r.dailyReadLimit} ({r.readPercent}%) • W: {r.writesToday}/{r.dailyWriteLimit} ({r.writePercent}%)
                  </p>
                </div>
                {org && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = applyTenantFairUseLimit(org, {
                        dailyReadLimit: r.dailyReadLimit,
                        dailyWriteLimit: r.dailyWriteLimit,
                        softWarningEnabled: !r.softWarningEnabled
                      });
                      void onUpdateTenant(next);
                      onNotify(`Soft warning ${!r.softWarningEnabled ? 'enabled' : 'paused'} for ${org.companyName}.`);
                    }}
                    className={`min-h-[40px] rounded-xl border px-3 py-1 font-bold ${
                      r.softWarningEnabled ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {r.softWarningEnabled ? vText(lang, 'Soft Warn: ON', 'चेतावनी: चालू') : vText(lang, 'Soft Warn: OFF', 'चेतावनी: बंद')}
                  </button>
                )}
              </div>
            );
          }}
        />
      </div>

      <div data-testid="vendor-second-admin-approval-panel" className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <ShieldCheck className="h-5 w-5 text-indigo-700" />
          <span>{vText(lang, 'Second Vendor-Admin Approval Queue (Price Changes, Plan Deletes & Kill-Switch)', 'दूसरी Vendor Admin मंज़ूरी (मूल्य बदलाव, प्लान डिलीट व Kill-Switch)')}</span>
        </h3>

        <form onSubmit={(e) => void handleRequestApproval(e)} className="grid gap-2 sm:grid-cols-4">
          <select
            data-testid="second-admin-action-select"
            value={reqActionType}
            onChange={(e) => setReqActionType(e.target.value as RiskyApprovalActionType)}
            className="min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-xs font-bold"
          >
            <option value="PRICE_CHANGE">{tUi(lang, 'ui_price_change_2168')}</option>
            <option value="PLAN_DELETE">{tUi(lang, 'ui_plan_delete_eeee')}</option>
            <option value="KILL_SWITCH">{tUi(lang, 'ui_kill_switch_17ee')}</option>
          </select>
          <input
            type="text"
            data-testid="second-admin-target-input"
            value={reqTargetName}
            onChange={(e) => setReqTargetName(e.target.value)}
            placeholder="Target plan / feature..."
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
          />
          <input
            type="text"
            data-testid="second-admin-reason-input"
            value={reqReason}
            onChange={(e) => setReqReason(e.target.value)}
            placeholder={vText(lang, 'Reason (>=5 chars)...', 'कारण लिखें...')}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
          />
          <button
            type="submit"
            data-testid="second-admin-request-btn"
            className="min-h-[44px] rounded-xl bg-indigo-700 px-3 py-2 font-extrabold text-white"
          >
            {vText(lang, 'Request 2nd Admin', 'मंज़ूरी माँगें')}
          </button>
        </form>

        {approvals.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            {vText(lang, 'No pending high-risk approval requests.', 'कोई लंबित उच्च-जोखिम अनुरोध नहीं है।')}
          </p>
        ) : (
          <div className="space-y-2">
            {approvals.slice(0, 10).map((ap) => (
              <div key={ap.id} data-testid={`approval-row-${ap.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900">
                    <ShieldAlert className="mr-1 inline h-4 w-4 text-rose-600" />
                    {ap.title} • <span className="text-indigo-700">{ap.status}</span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    By {ap.requestedByName} • Reason: {ap.reason}
                  </p>
                </div>
                {ap.status === 'PENDING' && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      data-testid={`approval-approve-${ap.id}`}
                      onClick={() => void handleDecide(ap, 'APPROVED')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-extrabold text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" /> {tUi(lang, 'ui_approve_6f73')}
                    </button>
                    <button
                      type="button"
                      data-testid={`approval-reject-${ap.id}`}
                      onClick={() => void handleDecide(ap, 'REJECTED')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-rose-700 px-3 py-1.5 font-extrabold text-white"
                    >
                      <XCircle className="h-4 w-4" /> {tUi(lang, 'ui_reject_d98a')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
