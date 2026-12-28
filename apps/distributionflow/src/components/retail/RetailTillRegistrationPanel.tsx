import React, { useEffect, useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  HardDrive,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Tablet
} from 'lucide-react';
import type {
  AppLanguage,
  BranchWarehouse,
  RetailAtomicSyncBundle,
  RetailInMemorySummary,
  RetailStorageHealth,
  RetailTill,
  UserProfile
} from '../../types/domain';
import {
  canRoleRegisterTill,
  deactivateTillSafely,
  registerNewTabletTill,
  suggestNextUniqueSeriesPrefix,
  verifyDeviceAuthorizedForTill
} from '../../lib/retailTillRegistryEngine';
import {
  computeInMemorySummaryFromRecords,
  exportRetailIdbBackupJson,
  getAllAtomicSyncBundles,
  getAllRetailBillsFromIdb,
  loadRetailIdbMetadata,
  migrateLegacyLocalStorageToIdb,
  putAtomicSyncBundle,
  requestPersistentRetailStorage,
  rollbackIdbMigrationToLocalStorage,
  saveRetailIdbMetadata
} from '../../lib/retailIndexedDbStore';
import {
  orderSyncQueueDeterministic,
  recoverInterruptedSyncOnBoot,
  runRetailAtomicSyncCycle
} from '../../lib/retailAtomicSyncEngine';
import { getOrCreateLocalDeviceFingerprint } from '../../lib/retailPinAuth';
import { commitRetailAtomicBillBatchInFirestore } from '../../lib/storageService';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { detectCrossSiteTillConflict, getCurrentSiteOrigin } from '../../lib/siteConfig';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  outletId: string;
  outlets: BranchWarehouse[];
  isOnline?: boolean;
  onTillRegistered?: (till: RetailTill) => void;
  onNotify: (msg: string) => void;
}

export const RetailTillRegistrationPanel: React.FC<Props> = ({
  user,
  lang,
  outletId,
  outlets,
  isOnline = true,
  onTillRegistered,
  onNotify
}) => {
  const deviceFp = useMemo(() => getOrCreateLocalDeviceFingerprint(), []);
  const canManageTills = canRoleRegisterTill(user.role);

  const [tills, setTills] = useState<RetailTill[]>([]);
  const [claimedSeries, setClaimedSeries] = useState<string[]>([]);
  const [bundles, setBundles] = useState<RetailAtomicSyncBundle[]>([]);
  const [summary, setSummary] = useState<RetailInMemorySummary | null>(null);
  const [storageHealth, setStorageHealth] = useState<RetailStorageHealth | null>(null);
  const [migratedAt, setMigratedAt] = useState<string | undefined>(undefined);

  const [tillName, setTillName] = useState('');
  const [selectedOutletId, setSelectedOutletId] = useState(outletId);
  const [seriesInput, setSeriesInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);

  const refreshFromIdb = async () => {
    await migrateLegacyLocalStorageToIdb(user.tenantId);
    const meta = await loadRetailIdbMetadata(user.tenantId);
    const bills = await getAllRetailBillsFromIdb(user.tenantId);
    const rawBundles = await getAllAtomicSyncBundles(user.tenantId);
    const { recoveredBundles } = recoverInterruptedSyncOnBoot(rawBundles);

    const nextTills = meta?.tills ?? [];
    const nextClaimed = meta?.claimedSeriesPrefixes ?? nextTills.map((t) => t.seriesPrefix);
    setTills(nextTills);
    setClaimedSeries(nextClaimed);
    setMigratedAt(meta?.migratedFromLocalStorageAt);
    setBundles(orderSyncQueueDeterministic(recoveredBundles));
    setSummary(computeInMemorySummaryFromRecords(bills, recoveredBundles));
    const health = await requestPersistentRetailStorage(bills.length);
    setStorageHealth(health);
    setSeriesInput((cur) => cur || suggestNextUniqueSeriesPrefix(nextTills, nextClaimed));
  };

  useEffect(() => {
    void refreshFromIdb();
  }, [user.tenantId]);

  const deviceAuth = useMemo(
    () => verifyDeviceAuthorizedForTill({ tills, currentDeviceFingerprint: deviceFp }),
    [tills, deviceFp]
  );

  const handleRegisterTill = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = registerNewTabletTill({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: user.role,
      outletId: selectedOutletId,
      tillName,
      deviceFingerprint: deviceFp,
      requestedSeriesPrefix: seriesInput,
      existingTills: tills,
      claimedSeriesPrefixes: claimedSeries
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    const nextTills = [...tills, res.till];
    const nextClaimed = Array.from(new Set([...claimedSeries, res.seriesRegistryEntry.seriesPrefix]));
    const existingMeta = await loadRetailIdbMetadata(user.tenantId);
    await saveRetailIdbMetadata(user.tenantId, {
      tills: nextTills,
      activeTillId: res.till.id,
      claimedSeriesPrefixes: nextClaimed,
      shifts: existingMeta?.shifts ?? [],
      credentials: existingMeta?.credentials ?? [],
      heldBills: existingMeta?.heldBills ?? [],
      creditNotes: existingMeta?.creditNotes ?? [],
      missedSales: existingMeta?.missedSales ?? [],
      lockedDayCloseDates: existingMeta?.lockedDayCloseDates ?? [],
      lastSyncedAt: existingMeta?.lastSyncedAt,
      migratedFromLocalStorageAt: existingMeta?.migratedFromLocalStorageAt
    });

    setTills(nextTills);
    setClaimedSeries(nextClaimed);
    setTillName('');
    setSeriesInput(suggestNextUniqueSeriesPrefix(nextTills, nextClaimed));
    onTillRegistered?.(res.till);
    onNotify(
      rText(
        lang,
        `Registered tablet as "${res.till.name}" with unique series ${res.till.seriesPrefix}.`,
        `टैबलेट "${res.till.name}" (${res.till.seriesPrefix}) के रूप में रजिस्टर हो गया।`
      )
    );
  };

  const handleRetrySyncNow = async () => {
    setSyncingNow(true);
    setErrorMsg(null);
    try {
      const res = await runRetailAtomicSyncCycle({
        bundles,
        isOnline,
        forceRetryNow: true,
        commitAtomicBatch: (ops) => commitRetailAtomicBillBatchInFirestore(user.tenantId, ops),
        onBundleStateChange: (updated) => putAtomicSyncBundle(user.tenantId, updated)
      });
      setBundles(res.updatedBundles);
      const bills = await getAllRetailBillsFromIdb(user.tenantId);
      setSummary(computeInMemorySummaryFromRecords(bills, res.updatedBundles));
      onNotify(
        rText(
          lang,
          `Atomic sync complete: ${res.syncedCount} synced, ${res.failedCount} failed, ${res.remainingPendingCount} remaining.`,
          `सिंक पूरा: ${res.syncedCount} सिंक हुए, ${res.failedCount} फेल, ${res.remainingPendingCount} बाकी।`
        )
      );
    } finally {
      setSyncingNow(false);
    }
  };

  const handleExportOfflineBackup = async () => {
    const exp = await exportRetailIdbBackupJson(user.tenantId);
    if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([exp.jsonText], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exp.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
    onNotify(rText(lang, `Exported ${exp.billCount} bill(s) to ${exp.filename}.`, `${exp.billCount} बिल बैकअप डाउनलोड हो गए।`));
  };

  const handleRollbackMigration = () => {
    const rb = rollbackIdbMigrationToLocalStorage(user.tenantId);
    if (!rb.ok) {
      setErrorMsg(rb.error || 'Rollback unavailable');
      return;
    }
    onNotify(rText(lang, 'Restored pre-migration localStorage backup safely.', 'पुराना localStorage बैकअप सुरक्षित वापस आ गया।'));
  };

  return (
    <div data-testid="retail-till-registration-panel" className="space-y-4 text-xs">
      <div
        data-testid="device-till-auth-status"
        className={`rounded-2xl border-2 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 ${
          deviceAuth.ok ? 'border-emerald-300 bg-emerald-50/70' : 'border-amber-400 bg-amber-50'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {deviceAuth.ok ? (
            <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <Lock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-extrabold text-slate-900">
              {deviceAuth.ok
                ? rText(lang, `Authorized Till: ${deviceAuth.till.name} (${deviceAuth.till.seriesPrefix})`, `रजिस्टर्ड Till: ${deviceAuth.till.name} (${deviceAuth.till.seriesPrefix})`)
                : rText(lang, 'Unregistered Device — Billing Locked', 'अनरजिस्टर्ड डिवाइस — बिलिंग बंद है')}
            </p>
            <p className="text-[11px] font-mono text-slate-600 mt-0.5">Device ID: {deviceFp} • Site: {getCurrentSiteOrigin().replace(/^https?:\/\//, '')}</p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 font-extrabold ${deviceAuth.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-200 text-amber-950'}`}>
          {deviceAuth.ok ? 'READY TO BILL' : 'REGISTRATION REQUIRED'}
        </span>
      </div>

      <form onSubmit={handleRegisterTill} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Tablet className="h-5 w-5 text-indigo-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {rText(lang, 'Register New Tablet as Till (Owner / Manager Only)', 'नया टैबलेट Till के रूप में रजिस्टर करें (Owner / Manager)')}
          </h3>
        </div>

        {!canManageTills ? (
          <p data-testid="till-register-role-blocked" className="rounded-xl bg-amber-50 border border-amber-200 p-3 font-bold text-amber-950">
            {rText(lang, 'Only the Shop Owner or Manager can register a new till or assign a bill series.', 'केवल Owner या Manager नया Till रजिस्टर कर सकते हैं।')}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="text-[11px] font-bold text-slate-700">
              {rText(lang, 'Till Name', 'Till का नाम')}
              <input type="text" data-testid="register-till-name-input" value={tillName} onChange={(e) => setTillName(e.target.value)} placeholder="Counter Till 2" className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              {rText(lang, 'Unique Bill Series (Never Reused)', 'अनोखी बिल सीरीज़ (RF-T2)')}
              <input type="text" data-testid="register-till-series-input" value={seriesInput} onChange={(e) => setSeriesInput(e.target.value.toUpperCase())} placeholder="RF-T2" className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-base uppercase" />
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              {rText(lang, 'Outlet / Shop', 'दुकान / आउटलेट')}
              <select value={selectedOutletId} onChange={(e) => setSelectedOutletId(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-bold">
                {outlets.length === 0 ? (
                  <option value={outletId}>{outletId}</option>
                ) : (
                  outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)
                )}
              </select>
            </label>
          </div>
        )}

        {errorMsg && (
          <p role="alert" data-testid="till-register-error" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}

        {canManageTills && (
          <button type="submit" data-testid="register-till-submit-btn" className="flex min-h-[48px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{rText(lang, 'Register This Device as Till', 'इस डिवाइस को Till रजिस्टर करें')}</span>
          </button>
        )}
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <p className="text-sm font-extrabold text-slate-900">
          {rText(lang, `Registered Tills (${tills.length})`, `रजिस्टर्ड Tills (${tills.length})`)}
        </p>
        {tills.length === 0 ? (
          <p className="text-slate-500">{rText(lang, 'No tills registered on this device yet.', 'अभी कोई Till रजिस्टर नहीं है।')}</p>
        ) : (
          tills.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <p className="font-extrabold text-slate-900">
                  {t.name} • <span className="font-mono text-indigo-800">{t.seriesPrefix}</span> • {t.active ? 'ACTIVE' : 'INACTIVE'}
                </p>
                <p className="text-[11px] font-mono text-slate-500">
                  Device: {t.deviceFingerprint} • Last Bill Seq: {t.lastBillSeq}{t.boundSiteOrigin ? ` • Site: ${t.boundSiteOrigin.replace(/^https?:\/\//, '')}` : ''}{detectCrossSiteTillConflict(t) ? ' • ⚠ OTHER SITE' : ''}
                </p>
              </div>
              {canManageTills && t.active && (
                <button
                  type="button"
                  onClick={async () => {
                    const dec = deactivateTillSafely(tills, t.id, user.role);
                    if (!dec.ok) return;
                    setTills(dec.tills);
                    const meta = await loadRetailIdbMetadata(user.tenantId);
                    if (meta) await saveRetailIdbMetadata(user.tenantId, { ...meta, tills: dec.tills });
                    onNotify(`Deactivated ${t.name} (series ${t.seriesPrefix} remains permanently retired).`);
                  }}
                  className="min-h-[40px] rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-800"
                >
                  {tUi(lang, 'ui_deactivate_109f')}
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div data-testid="retail-idb-storage-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <HardDrive className="h-4 w-4 text-emerald-700" />
              <span>{rText(lang, 'IndexedDB Offline Store & Backup', 'IndexedDB ऑफ़लाइन स्टोरेज व बैकअप')}</span>
            </h4>
            {storageHealth && (
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${storageHealth.warningLevel === 'OK' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                {storageHealth.engine} • {storageHealth.persisted ? 'Persisted' : 'Standard'} ({storageHealth.usagePercent}%)
              </span>
            )}
          </div>

          {summary && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-200">
                <p className="text-[10px] font-bold text-slate-500">{tUi(lang, 'ui_bills_on_device_61d3')}</p>
                <p className="text-base font-extrabold text-slate-900">{summary.totalBillsCount}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-200">
                <p className="text-[10px] font-bold text-slate-500">{tUi(lang, 'ui_today_sales_in_memory_6b30')}</p>
                <p className="text-base font-extrabold text-emerald-800">{formatINR(summary.todaySalesINR)}</p>
              </div>
            </div>
          )}

          {storageHealth?.warningMessage && (
            <p className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 font-bold text-amber-900">{storageHealth.warningMessage}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" data-testid="idb-export-backup-btn" onClick={() => void handleExportOfflineBackup()} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-bold text-white">
              <Download className="h-4 w-4" />
              <span>{rText(lang, 'One-Tap Offline Export (JSON)', '1-टैप ऑफ़लाइन बैकअप एक्सपोर्ट')}</span>
            </button>
            {migratedAt && (
              <button type="button" data-testid="idb-rollback-btn" onClick={handleRollbackMigration} className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800">
                <RotateCcw className="h-4 w-4" />
                <span>{rText(lang, 'Restore Legacy Backup', 'पुराना बैकअप वापस लाएँ')}</span>
              </button>
            )}
          </div>
        </div>

        <div data-testid="retail-atomic-sync-queue-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Database className="h-4 w-4 text-indigo-600" />
              <span>{rText(lang, 'Atomic Cloud Sync Queue (Batches of 20)', 'Atomic Cloud Sync कतार (20 का बैच)')}</span>
            </h4>
            <button type="button" data-testid="atomic-sync-retry-now-btn" disabled={!isOnline || syncingNow} onClick={() => void handleRetrySyncNow()} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-extrabold text-white disabled:opacity-40">
              {syncingNow ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
              <span>{rText(lang, 'Retry Now', 'अभी सिंक करें')}</span>
            </button>
          </div>

          {summary && (
            <p className="text-[11px] font-bold text-slate-600">
              Pending: {summary.pendingSyncCount} • Syncing: {summary.syncingCount} • Failed: {summary.failedSyncCount} • Synced: {summary.syncedBillsCount}
            </p>
          )}

          <div className="max-h-48 overflow-y-auto space-y-1.5">
            {bundles.slice(0, 12).map((b) => (
              <div key={b.idempotencyKey} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div>
                  <p className="font-mono font-extrabold text-slate-900">
                    {b.bill.billNumber} {b.checkpointDoc ? '• Checkpoint' : ''}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {b.bill.billDate} • {formatINR(b.bill.grandTotal)}
                    {b.bill.rolledFromClosedDay ? ` • Rolled from ${b.bill.originalOfflineBillDate}` : ''}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  b.status === 'SYNCED' ? 'bg-emerald-100 text-emerald-900' : b.status === 'FAILED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'
                }`}>
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
