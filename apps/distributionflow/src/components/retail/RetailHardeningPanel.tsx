import React, { useEffect, useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSearch,
  Gauge,
  Lock,
  ShieldCheck,
  Trash2,
  UserCheck
} from 'lucide-react';
import type {
  AppLanguage,
  RetailAuditEntry,
  RetailBackupDryRunReport,
  RetailBill,
  RetailKhataCustomer,
  RetailLoyaltyAccount,
  UserProfile
} from '../../types/domain';
import {
  applyRetailBackupRestore,
  buildVerifiedRetailBackupJson,
  deleteCustomerPersonalDataOnRequest,
  dryRunRetailBackupRestore,
  evaluateUnsyncedBillsGuard,
  exportCustomerPersonalData,
  loadRetailAuditEntries
} from '../../lib/retailHardeningEngine';
import { getSparkQuotaMonitorReport } from '../../lib/sparkQuotaEngine';
import { buildKiranaDemoKhataCustomers } from '../../lib/retailKiranaDemoData';
import { rText } from '../../lib/retailFlowConfig';
import { flushRetailAuditQueueToFirestore, mergeLocalAndCloudRetailAudits } from '../../lib/retailAuditSyncEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  unsyncedBillsCount?: number;
  bills?: RetailBill[];
  khataCustomers?: RetailKhataCustomer[];
  loyaltyAccounts?: RetailLoyaltyAccount[];
  onNotify: (msg: string) => void;
}

const EMPTY_BILLS: RetailBill[] = [];
const EMPTY_LOYALTY: RetailLoyaltyAccount[] = [];

export const RetailHardeningPanel: React.FC<Props> = ({
  user,
  lang,
  unsyncedBillsCount = 0,
  bills = EMPTY_BILLS,
  khataCustomers,
  loyaltyAccounts = EMPTY_LOYALTY,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [auditEntries, setAuditEntries] = useState<RetailAuditEntry[]>(() => loadRetailAuditEntries(user.tenantId));

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    void import('../../lib/storageService').then(({ subscribeRetailAuditLogs }) => {
      if (cancelled) return;
      unsub = subscribeRetailAuditLogs(user.tenantId, (cloudEntries) => {
        setAuditEntries(mergeLocalAndCloudRetailAudits(user.tenantId, cloudEntries));
      });
    });
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [user.tenantId]);
  const [khataList, setKhataList] = useState<RetailKhataCustomer[]>(
    () => khataCustomers ?? buildKiranaDemoKhataCustomers()
  );
  const [loyaltyList, setLoyaltyList] = useState<RetailLoyaltyAccount[]>(loyaltyAccounts);
  const [billList, setBillList] = useState<RetailBill[]>(bills);
  const [privacyMobile, setPrivacyMobile] = useState('9845022334');
  const [privacyStatus, setPrivacyStatus] = useState<string | null>(null);
  const [confirmEraseOpen, setConfirmEraseOpen] = useState(false);

  const [restoreText, setRestoreText] = useState('');
  const [dryRunReport, setDryRunReport] = useState<RetailBackupDryRunReport | null>(null);
  const [clearBlockedMsg, setClearBlockedMsg] = useState<string | null>(null);

  const quota = useMemo(() => getSparkQuotaMonitorReport(user.tenantId), [user.tenantId]);
  const unsyncedGuard = useMemo(() => evaluateUnsyncedBillsGuard(unsyncedBillsCount), [unsyncedBillsCount]);

  const handleDownloadHardenedBackup = async () => {
    const res = await buildVerifiedRetailBackupJson(user.tenantId);
    setRestoreText(res.jsonText);
    if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([res.jsonText], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
    onNotify(rText(lang, `Downloaded checksum-verified backup (${res.billCount} bill(s), ${res.checksum}).`, `बैकअप डाउनलोड हो गया (${res.billCount} बिल, ${res.checksum})।`));
  };

  const handleRunDryRun = async () => {
    const rep = await dryRunRetailBackupRestore({ tenantId: user.tenantId, rawJsonText: restoreText });
    setDryRunReport(rep);
  };

  const handleApplyRestore = async () => {
    const res = await applyRetailBackupRestore({ tenantId: user.tenantId, rawJsonText: restoreText });
    setDryRunReport(res.report);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    onNotify(rText(lang, `Restore complete: added ${res.addedBills} bill(s) & ${res.addedTills} till(s) safely.`, `रिस्टोर पूरा: ${res.addedBills} नए बिल और ${res.addedTills} Till जुड़ गए।`));
  };

  const handleExportCustomer = () => {
    const res = exportCustomerPersonalData({ mobile: privacyMobile, loyaltyAccounts: loyaltyList, khataCustomers: khataList, bills: billList });
    if (!res.ok) {
      setPrivacyStatus(res.error);
      return;
    }
    if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([res.jsonText], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
    setPrivacyStatus(`Exported customer privacy data (${res.filename}).`);
  };

  const handleDeleteCustomerData = () => {
    const res = deleteCustomerPersonalDataOnRequest({ mobile: privacyMobile, loyaltyAccounts: loyaltyList, khataCustomers: khataList, bills: billList });
    if (!res.ok) {
      setPrivacyStatus(res.error);
      return;
    }
    setLoyaltyList(res.updatedLoyaltyAccounts);
    setKhataList(res.updatedKhataCustomers);
    setBillList(res.updatedBills);
    setPrivacyStatus(rText(lang, `Deleted/anonymized customer mobile & personal details across ${res.redactedCount} record(s); financial totals preserved.`, `ग्राहक का मोबाइल व निजी डेटा ${res.redactedCount} रिकॉर्ड से हटा दिया गया; वित्तीय बिल सुरक्षित हैं।`));
  };

  const handleAttemptClearLocalData = () => {
    if (unsyncedGuard.blockClearData) {
      setClearBlockedMsg(isHi ? unsyncedGuard.clearBlockedReasonHinglish : unsyncedGuard.clearBlockedReasonEn);
      return;
    }
    setClearBlockedMsg(null);
    onNotify(rText(lang, 'All bills are synced — local cache is safe to refresh.', 'सभी बिल सिंक हैं — लोकल कैश सुरक्षित है।'));
  };

  return (
    <div data-testid="retail-hardening-panel" className="space-y-4 text-xs">
      <div
        data-testid="spark-quota-monitor-card"
        className={`rounded-2xl border-2 p-4 shadow-sm space-y-3 ${
          quota.severity === 'NEAR_LIMIT' ? 'border-rose-300 bg-rose-50' : quota.severity === 'WARN_80' ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Gauge className="h-5 w-5 text-indigo-600" />
            <span>{rText(lang, 'Free Cloud Quota Monitor (Firestore Reads & Writes)', 'मुफ़्त क्लाउड कोटा मॉनिटर (Firestore रीड व राइट)')}</span>
          </h3>
          <span className="rounded-full bg-slate-900 px-3 py-1 font-mono text-[10px] font-extrabold text-white">Peak: {quota.highestPercentUsed}%</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
            <div className="flex justify-between font-bold text-slate-700">
              <span>{tUi(lang, 'ui_daily_reads_50_000_free_26c0')}</span>
              <span data-testid="quota-reads-value">{quota.reads.reads} / {quota.reads.limit} ({quota.reads.percentUsed}%)</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div className={`h-full rounded-full ${quota.reads.percentUsed >= 80 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${quota.reads.percentUsed}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
            <div className="flex justify-between font-bold text-slate-700">
              <span>{tUi(lang, 'ui_daily_writes_20_000_free_55bf')}</span>
              <span data-testid="quota-writes-value">{quota.writes.writes} / {quota.writes.limit} ({quota.writes.percentUsed}%)</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div className={`h-full rounded-full ${quota.writes.percentUsed >= 80 ? 'bg-amber-500' : 'bg-indigo-600'}`} style={{ width: `${quota.writes.percentUsed}%` }} />
            </div>
          </div>
        </div>

        <p data-testid="quota-plain-message" className="font-semibold text-slate-800">{isHi ? quota.plainMessageHinglish : quota.plainMessageEn}</p>
      </div>

      <div data-testid="unsynced-bills-guard-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-700" />
            <p className="text-sm font-extrabold text-slate-900">
              {rText(lang, `Unsynced Bills Protection (${unsyncedGuard.unsyncedBillsCount} pending)`, `अनसिंक्ड बिल सुरक्षा (${unsyncedGuard.unsyncedBillsCount} बाकी)`)}
            </p>
          </div>
          <button type="button" data-testid="attempt-clear-local-data-btn" onClick={handleAttemptClearLocalData} className="min-h-[44px] rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-800">
            {rText(lang, 'Clear Local Cache', 'लोकल कैश साफ़ करें')}
          </button>
        </div>
        <p className="text-slate-600">{isHi ? unsyncedGuard.logoutWarningHinglish : unsyncedGuard.logoutWarningEn}</p>
        {clearBlockedMsg && (
          <p role="alert" data-testid="clear-local-data-blocked-alert" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{clearBlockedMsg}</span>
          </p>
        )}
      </div>

      <div data-testid="retail-dry-run-backup-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Database className="h-4 w-4 text-emerald-700" />
            <span>{rText(lang, 'Backup & Restore (With Dry-Run Check)', 'बैकअप और ड्राई-रन रिस्टोर')}</span>
          </h4>
          <button type="button" data-testid="hardening-download-backup-btn" onClick={() => void handleDownloadHardenedBackup()} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-bold text-white">
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Download Verified Backup', 'सत्यापित बैकअप डाउनलोड करें')}</span>
          </button>
        </div>

        <textarea
          rows={3}
          data-testid="hardening-restore-json-input"
          value={restoreText}
          onChange={(e) => { setRestoreText(e.target.value); setDryRunReport(null); }}
          placeholder={rText(lang, 'Paste RetailFlow backup JSON here to run Dry-Run Check...', 'ड्राई-रन जाँच के लिए बैकअप JSON यहाँ पेस्ट करें...')}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
        />

        <div className="flex flex-wrap gap-2">
          <button type="button" data-testid="hardening-dry-run-btn" disabled={!restoreText.trim()} onClick={() => void handleRunDryRun()} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-extrabold text-white disabled:opacity-40">
            <FileSearch className="h-4 w-4" />
            <span>{rText(lang, 'Run Dry-Run Check', 'ड्राई-रन जाँच चलाएँ')}</span>
          </button>
          <button type="button" data-testid="hardening-apply-restore-btn" disabled={!dryRunReport?.canApply} onClick={() => void handleApplyRestore()} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-extrabold text-white disabled:opacity-40">
            <CheckCircle2 className="h-4 w-4" />
            <span>{rText(lang, 'Apply Verified Restore', 'रिस्टोर लागू करें')}</span>
          </button>
        </div>

        {dryRunReport && (
          <div data-testid="hardening-dry-run-result" className={`rounded-xl border p-3 space-y-1 ${dryRunReport.canApply ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'}`}>
            <p className="font-extrabold text-slate-900">
              Dry-Run: {dryRunReport.canApply ? 'SAFE TO RESTORE' : 'BLOCKED'} • Checksum: {dryRunReport.checksumValid ? 'OK' : 'INVALID'}
            </p>
            <p className="text-slate-700">
              Bills in backup: {dryRunReport.billsInBackup} (New to add: {dryRunReport.billsToAdd}, Already present: {dryRunReport.billsAlreadyPresent}) • New Tills: {dryRunReport.tillsToAdd}
            </p>
            {dryRunReport.errors.map((e, i) => <p key={i} className="font-bold text-rose-800">• {e}</p>)}
            {dryRunReport.warnings.map((w, i) => <p key={i} className="font-semibold text-amber-900">• {w}</p>)}
          </div>
        )}
      </div>

      <div data-testid="customer-privacy-controls-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-indigo-600" />
          <h4 className="text-sm font-extrabold text-slate-900">{rText(lang, 'Customer Mobile Consent, Export & Delete on Request', 'ग्राहक मोबाइल सहमति, एक्सपोर्ट और डिलीट')}</h4>
        </div>
        <p className="text-[11px] text-slate-500">
          {rText(lang, 'Zero card numbers are ever stored. Export or erase any customer mobile & personal info on request while preserving tax bills.', 'कोई कार्ड नंबर सेव नहीं होता। ग्राहक के अनुरोध पर मोबाइल व निजी डेटा एक्सपोर्ट या डिलीट करें।')}
        </p>
        <div className="flex flex-wrap gap-2">
          <input type="tel" data-testid="privacy-mobile-input" value={privacyMobile} onChange={(e) => setPrivacyMobile(e.target.value)} placeholder="10-digit customer mobile" className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-base" />
          <button type="button" data-testid="privacy-export-btn" onClick={handleExportCustomer} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white">
            <Download className="h-4 w-4" /> {tUi(lang, 'ui_export_data_2f1f')}
          </button>
          <button type="button" data-testid="privacy-delete-btn" onClick={() => setConfirmEraseOpen(true)} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 font-bold text-white">
            <Trash2 className="h-4 w-4" /> {tUi(lang, 'ui_delete_mobile_pii_08ad')}
          </button>
        </div>
        {confirmEraseOpen && (
          <div data-testid="privacy-delete-confirm-box" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 p-3 font-bold text-rose-950">
            <span>
              {rText(
                lang,
                `Erase personal mobile details for "${privacyMobile}"? Tax bills & amounts stay preserved.`,
                `"${privacyMobile}" का मोबाइल व निजी डेटा हटाएँ? GST बिल व राशि सुरक्षित रहेंगे।`
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="privacy-delete-cancel-btn"
                onClick={() => setConfirmEraseOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-slate-800"
              >
                {rText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button
                type="button"
                data-testid="privacy-delete-confirm-btn"
                onClick={() => { setConfirmEraseOpen(false); handleDeleteCustomerData(); }}
                className="min-h-[44px] rounded-xl bg-rose-700 px-3.5 py-1.5 text-white"
              >
                {rText(lang, 'Confirm Erase', 'हटाने की पुष्टि करें')}
              </button>
            </div>
          </div>
        )}
        {privacyStatus && (
          <p data-testid="privacy-status-msg" className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-bold text-slate-800">{privacyStatus}</p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <span>{rText(lang, `Retail Security Audit Trail Across All Tills (${auditEntries.length})`, `सभी Tills का रिटेल ऑडिट लॉग (${auditEntries.length})`)}</span>
          <button
            type="button"
            data-testid="sync-retail-audits-btn"
            onClick={() => {
              void import('../../lib/storageService').then(({ commitRetailAtomicBillBatchInFirestore }) =>
                flushRetailAuditQueueToFirestore({
                  tenantId: user.tenantId,
                  isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
                  commitAtomicBatch: (ops) => commitRetailAtomicBillBatchInFirestore(user.tenantId, ops)
                }).then((r) => {
                  setAuditEntries(mergeLocalAndCloudRetailAudits(user.tenantId, []));
                  onNotify(`Synced ${r.syncedCount} retail audit entry(ies) (${r.remainingPendingCount} pending).`);
                })
              );
            }}
            className="ml-auto min-h-[36px] rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900"
          >
            {tUi(lang, 'ui_sync_audits_72c4')}
          </button>
        </p>
        {auditEntries.length === 0 ? (
          <p className="text-slate-500">
            {rText(lang, 'Discounts, voids, returns, price changes, stock adjustments, till open/close, PIN failures & exceptions log here automatically.', 'छूट, Void, वापसी, रेट बदलाव, स्टॉक एडजस्टमेंट, Till ओपन/क्लोज़, PIN विफलता और एक्सेप्शन यहाँ ऑटोमैटिक दर्ज होते हैं।')}
          </p>
        ) : (
          auditEntries.slice(0, 10).map((a) => (
            <div key={a.id} className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="font-bold text-slate-900">{a.action} • {a.reason}</span>
              <span className="font-mono text-[10px] text-slate-500">{a.tillId || 'till-01'} • {a.actorName} • {a.syncStatus || 'LOCAL_ONLY'}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
