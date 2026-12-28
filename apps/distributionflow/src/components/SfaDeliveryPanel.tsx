import React, { useEffect, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  AlertTriangle, MapPin, Wifi, WifiOff, RefreshCw, Truck, CheckCircle2, XCircle, Clock, Phone, MessageCircle, ClipboardList, Printer, Plus, Trash2, X
} from 'lucide-react';
import {
  AppLanguage, BeatPlan, DeliveryAssignment, FieldVisit, FosAttendanceRecord, GSTInvoice, InventoryBatch, OfflineOrderItem,
  ProductSKU, Retailer, SalesTarget, UserProfile
} from '../types/domain';
import { formatINR, normalizeIndianPhoneForLinks } from '../lib/indianFormat';
import {
  isValidPodSignatureDataUrl,
  reconcileDeliveryRun
} from '../lib/sfaDeliveryEngine';
import {
  adjustConflictOrderQty,
  countOfflineOrderQueue,
  createReliableOfflineOrder,
  enqueueOfflineOrderIdempotent,
  getEffectiveSyncStatus,
  getOfflineOrderIdempotencyId,
  removeOfflineOrderItem,
  syncOfflineOrdersWithStockCheck
} from '../lib/offlineOrderSyncEngine';
import { loadOfflineOrderQueue, saveOfflineOrderQueue } from '../lib/storageService';
import { hasPermission } from '../lib/rbac';
import { SignaturePad } from './SignaturePad';
import { NumericInput } from './NumericInput';
import { buildVanLoadSheet } from '../lib/bulkOpsEngine';
import {
  enqueueOfflineVisit,
  loadOfflineVisitQueue,
  saveOfflineVisitQueue
} from '../lib/fieldForceEngine';
import {
  BeatRoutePlanCard,
  EnhancedVisitLogCard,
  FosAttendanceCard,
  MonthlyFosTargetsCard
} from './FieldForceProductivityModules';
import { getIstDateIso } from '../lib/istDate';

interface Props {
  mode: 'sfa' | 'delivery';
  user: UserProfile;
  lang?: AppLanguage;
  beats?: BeatPlan[];
  onSaveBeat?: (beat: BeatPlan) => void;
  onDeleteBeat?: (beat: BeatPlan) => void;
  attendance?: FosAttendanceRecord[];
  onSaveAttendance?: (record: FosAttendanceRecord) => void;
  onLogVisitAndUpdateRetailer?: (visit: FieldVisit) => void;
  retailers: Retailer[];
  products: ProductSKU[];
  batches?: InventoryBatch[];
  sellerBranchId?: string;
  isOnline?: boolean;
  hiddenTestOfflineUnlocked?: boolean;
  testOfflineOverride?: boolean;
  onToggleTestOffline?: (val: boolean) => void;
  offlineQueue?: OfflineOrderItem[];
  onCaptureOfflineOrder?: (item: OfflineOrderItem) => void;
  onSyncOfflineOrders?: (includeConflicts?: boolean) => void;
  onAdjustConflictQty?: (itemId: string, newQty: number, unitPrice: number) => void;
  onDismissConflictOrder?: (itemId: string) => void;
  visits: FieldVisit[];
  setVisits: React.Dispatch<React.SetStateAction<FieldVisit[]>>;
  targets: SalesTarget[];
  onSaveTarget?: (target: SalesTarget) => void;
  teamMembers?: UserProfile[];
  invoices?: GSTInvoice[];
  deliveries: DeliveryAssignment[];
  setDeliveries: React.Dispatch<React.SetStateAction<DeliveryAssignment[]>>;
  onSyncVisit?: (visit: FieldVisit) => void;
  onSyncDelivery?: (delivery: DeliveryAssignment) => void;
  onDeliveryCashCollected?: (delivery: DeliveryAssignment, amount: number) => void;
  onAudit: (action: string, entityType: string, entityId: string, summary: string) => void;
  onNotify: (msg: string) => void;
}

const EMPTY_BEATS: BeatPlan[] = [];
const EMPTY_ATTENDANCE: FosAttendanceRecord[] = [];

export const SfaDeliveryPanel: React.FC<Props> = ({
  mode, user, lang = 'en', beats = EMPTY_BEATS, onSaveBeat, onDeleteBeat, attendance = EMPTY_ATTENDANCE, onSaveAttendance, onLogVisitAndUpdateRetailer, retailers, products, batches = [], sellerBranchId = 'br-blr-01',
  isOnline = true, hiddenTestOfflineUnlocked = false, testOfflineOverride = false, onToggleTestOffline,
  offlineQueue: externalOfflineQueue, onCaptureOfflineOrder, onSyncOfflineOrders, onAdjustConflictQty, onDismissConflictOrder,
  visits, setVisits, targets, onSaveTarget, teamMembers = [], invoices = [], deliveries, setDeliveries,
  onSyncVisit, onSyncDelivery, onDeliveryCashCollected, onAudit, onNotify
}) => {
  const [attendanceMarked, setAttendanceMarked] = useState(false);
  const [gpsConsent, setGpsConsent] = useState(true);
  const [localOfflineQueue, setLocalOfflineQueue] = useState<OfflineOrderItem[]>(() =>
    loadOfflineOrderQueue(user.tenantId)
  );
  const activeOfflineQueue = externalOfflineQueue ?? localOfflineQueue;
  const [quickRetailerId, setQuickRetailerId] = useState(retailers[0]?.id ?? '');
  const [quickSkuId, setQuickSkuId] = useState(products[0]?.id ?? '');
  const [quickQty, setQuickQty] = useState(5);
  const [podName, setPodName] = useState('Store Manager');
  const [podCash, setPodCash] = useState(14800);
  const [podSignature, setPodSignature] = useState<string | undefined>(undefined);
  const [dispatchInvoiceId, setDispatchInvoiceId] = useState<string>('');
  const [dispatchRoute, setDispatchRoute] = useState<string>('Indiranagar Morning Van');
  const [dispatchExec, setDispatchExec] = useState<string>('Ramesh (Delivery Exec)');
  const [dispatchExecUid, setDispatchExecUid] = useState<string>(teamMembers.find((m) => m.active && m.role === 'delivery_exec')?.uid ?? 'demo-delivery_exec');
  const [onlyMyTerritory, setOnlyMyTerritory] = useState<boolean>(user.role === 'sales_rep');
  const [onlyMyDeliveries, setOnlyMyDeliveries] = useState<boolean>(user.role === 'delivery_exec');
  const [newVisitRetailerId, setNewVisitRetailerId] = useState<string>(retailers[0]?.id ?? '');
  const [activeBeatForVisit, setActiveBeatForVisit] = useState<BeatPlan | null>(null);
  const [offlineVisitQueue, setOfflineVisitQueue] = useState<FieldVisit[]>(() =>
    loadOfflineVisitQueue(user.tenantId)
  );
  const [localBeats, setLocalBeats] = useState<BeatPlan[]>(beats);
  const [localAttendance, setLocalAttendance] = useState<FosAttendanceRecord[]>(attendance);

  useEffect(() => { setLocalBeats((prev) => (prev === beats ? prev : beats)); }, [beats]);
  useEffect(() => { setLocalAttendance((prev) => (prev === attendance ? prev : attendance)); }, [attendance]);
  useEffect(() => { saveOfflineVisitQueue(user.tenantId, offlineVisitQueue); }, [user.tenantId, offlineVisitQueue]);

  const handleLogEnhancedVisit = (visit: FieldVisit) => {
    setVisits((prev) => [visit, ...prev]);
    if (!isOnline) {
      setOfflineVisitQueue((prev) => enqueueOfflineVisit(prev, visit));
    } else {
      if (onLogVisitAndUpdateRetailer) onLogVisitAndUpdateRetailer(visit);
      else onSyncVisit?.(visit);
    }
    onAudit('SFA_VISIT_LOGGED', 'visit', visit.id, `${visit.retailerName} (${visit.outcome ?? visit.status})${!isOnline ? ' [Offline]' : ''}`);
  };

  const handleSyncOfflineVisitsNow = () => {
    if (!isOnline || offlineVisitQueue.length === 0) return;
    const syncedAt = new Date().toISOString();
    const toSync = offlineVisitQueue.map((v) => ({ ...v, offlineQueued: false, syncedAt }));
    toSync.forEach((v) => {
      if (onLogVisitAndUpdateRetailer) onLogVisitAndUpdateRetailer(v);
      else onSyncVisit?.(v);
    });
    const syncedMap = new Map(toSync.map((v) => [v.id, v]));
    setVisits((prev) => prev.map((v) => syncedMap.get(v.id) ?? v));
    setOfflineVisitQueue([]);
    onNotify(`Synced ${toSync.length} offline visit log(s) cleanly.`);
  };

  useEffect(() => {
    if (isOnline && offlineVisitQueue.length > 0) {
      handleSyncOfflineVisitsNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  const handleSaveBeatUnified = (beat: BeatPlan) => {
    if (onSaveBeat) onSaveBeat(beat);
    else setLocalBeats((prev) => [beat, ...prev.filter((b) => b.id !== beat.id)]);
  };
  const handleDeleteBeatUnified = (beat: BeatPlan) => {
    if (onDeleteBeat) onDeleteBeat(beat);
    else setLocalBeats((prev) => prev.filter((b) => b.id !== beat.id));
  };
  const handleSaveAttendanceUnified = (rec: FosAttendanceRecord) => {
    if (onSaveAttendance) onSaveAttendance(rec);
    else setLocalAttendance((prev) => [rec, ...prev.filter((a) => a.id !== rec.id)]);
  };
  const [showPickSheet, setShowPickSheet] = useState<boolean>(false);
  const [pickSheetRoute, setPickSheetRoute] = useState<string>('ALL');

  useEffect(() => {
    if (!externalOfflineQueue) {
      saveOfflineOrderQueue(user.tenantId, localOfflineQueue);
    }
  }, [user.tenantId, externalOfflineQueue, localOfflineQueue]);

  const canManageTeamPlans = user.role === 'distributor_owner' || user.role === 'sales_manager';

  const handleAssignBeatVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const ret = retailers.find((r) => r.id === (newVisitRetailerId || retailers[0]?.id));
    if (!ret) return;
    const visit: FieldVisit = {
      id: generateDocumentId('vis'),
      retailerId: ret.id,
      retailerName: ret.name,
      territory: ret.territory,
      salespersonUid: user.uid,
      date: getIstDateIso(),
      status: 'PLANNED',
      gpsConsent: true
    };
    setVisits((prev) => [visit, ...prev]);
    onSyncVisit?.(visit);
    onAudit('BEAT_VISIT_ASSIGNED', 'visit', visit.id, `Scheduled beat visit for ${ret.name} (${ret.territory})`);
    onNotify(`Scheduled beat visit for ${ret.name}.`);
  };


  const handleCheckIn = (visit: FieldVisit) => {
    const completeCheckIn = (lat?: number, lng?: number) => {
      const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const updated: FieldVisit = {
        ...visit,
        status: 'CHECKED_IN',
        gpsConsent,
        lat,
        lng,
        checkInTime: now
      };
      setVisits((prev) => prev.map((v) => (v.id === visit.id ? updated : v)));
      onSyncVisit?.(updated);
      onAudit(
        'SFA_VISIT_CHECKIN',
        'visit',
        visit.id,
        `Checked in at ${visit.retailerName}${lat ? ` (GPS ${lat.toFixed(4)}, ${lng?.toFixed(4)})` : ' (No GPS)'}`
      );
      onNotify(`Checked in at ${visit.retailerName} at ${now}.`);
    };

    if (gpsConsent && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => completeCheckIn(pos.coords.latitude, pos.coords.longitude),
        () => completeCheckIn(undefined, undefined),
        { timeout: 4000 }
      );
    } else {
      completeCheckIn(undefined, undefined);
    }
  };

  const handleCaptureFieldOrder = () => {
    const ret = retailers.find((r) => r.id === (quickRetailerId || retailers[0]?.id));
    const sku = products.find((p) => p.id === (quickSkuId || products[0]?.id));
    if (!ret || !sku) return;

    const item = createReliableOfflineOrder({
      retailer: ret,
      sku,
      qty: Math.max(1, quickQty),
      warehouseId: sellerBranchId,
      userUid: user.uid
    });

    if (onCaptureOfflineOrder) {
      onCaptureOfflineOrder(item);
      return;
    }

    const { queue: nextQueue } = enqueueOfflineOrderIdempotent(localOfflineQueue, item);
    if (isOnline) {
      const res = syncOfflineOrdersWithStockCheck({
        queue: nextQueue,
        batches,
        products,
        retailers,
        existingSalesOrders: [],
        defaultWarehouseId: sellerBranchId,
        actorName: user.displayName
      });
      setLocalOfflineQueue(res.updatedQueue);
      if (res.conflictCount > 0) {
        onNotify(`Order for ${ret.name} needs attention: stock conflict detected.`);
      } else {
        onNotify(`Field order booked & synced for ${ret.name} (${formatINR(item.estimatedTotal)}).`);
      }
    } else {
      setLocalOfflineQueue(nextQueue);
      onAudit(
        'OFFLINE_ORDER_QUEUED',
        'sales_order',
        item.id,
        `${ret.name}: ${item.qty} x ${sku.skuCode} (${formatINR(item.estimatedTotal)}) [${getOfflineOrderIdempotencyId(item)}]`
      );
      onNotify(`Saved offline order for ${ret.name} (ID: ${getOfflineOrderIdempotencyId(item)}). Will auto-sync when online.`);
    }
  };

  const handleSyncQueue = (includeConflicts: boolean = true) => {
    if (!isOnline) {
      onNotify('Device is currently offline. Orders will auto-sync automatically as soon as connection returns.');
      return;
    }
    if (onSyncOfflineOrders) {
      onSyncOfflineOrders(includeConflicts);
      return;
    }
    const res = syncOfflineOrdersWithStockCheck({
      queue: localOfflineQueue,
      batches,
      products,
      retailers,
      existingSalesOrders: [],
      defaultWarehouseId: sellerBranchId,
      actorName: user.displayName,
      includeConflicts
    });
    setLocalOfflineQueue(res.updatedQueue);
    if (res.conflictCount > 0) {
      onNotify(`Synced ${res.syncedCount} order(s). ${res.conflictCount} order(s) need attention due to stock conflicts.`);
    } else if (res.syncedCount > 0) {
      onNotify(`Synchronised ${res.syncedCount} offline order(s) after verifying live stock.`);
    } else {
      onNotify('All field orders are already synced.');
    }
  };

  const handleAdjustConflict = (item: OfflineOrderItem) => {
    const avail = item.availableQtyAtSync ?? 0;
    if (avail <= 0) return;
    const sku = products.find((p) => p.id === item.skuId);
    const unitPrice = sku?.sellingPrice ?? Math.round(item.estimatedTotal / Math.max(1, item.qty));
    if (onAdjustConflictQty) {
      onAdjustConflictQty(item.id, avail, unitPrice);
      return;
    }
    const adjusted = adjustConflictOrderQty(localOfflineQueue, item.id, avail, unitPrice);
    setLocalOfflineQueue(adjusted);
  };

  const handleDismissConflict = (itemId: string) => {
    if (onDismissConflictOrder) {
      onDismissConflictOrder(itemId);
      return;
    }
    setLocalOfflineQueue((prev) => removeOfflineOrderItem(prev, itemId));
  };

  const handleDeliveryUpdate = (
    delivery: DeliveryAssignment,
    status: 'DELIVERED' | 'PARTIAL' | 'FAILED',
    reason?: string
  ) => {
    if (delivery.status !== 'DISPATCHED') {
      onNotify('Only DISPATCHED deliveries can be updated with POD.');
      return;
    }
    if (user.role === 'delivery_exec' && delivery.assignedUid !== user.uid) {
      onNotify('Access Denied: You can only update deliveries explicitly assigned to your account.');
      return;
    }
    if (status !== 'FAILED' && podName.trim().length < 2) {
      onNotify('Enter Receiver Name (minimum 2 characters) before confirming POD delivery.');
      return;
    }
    if (status === 'FAILED' && (!reason || reason.trim().length < 3)) {
      onNotify('A failure reason (minimum 3 characters) is required.');
      return;
    }
    if (status !== 'FAILED' && !isValidPodSignatureDataUrl(podSignature)) {
      onNotify('Invalid POD signature image format or size. Clear and capture a fresh signature.');
      return;
    }
    const collected = status === 'FAILED' ? 0 : Math.max(0, podCash);
    if (collected > delivery.invoiceAmount) {
      onNotify(`Cash collected (${formatINR(collected)}) cannot exceed invoice amount (${formatINR(delivery.invoiceAmount)}).`);
      return;
    }
    const updated: DeliveryAssignment = {
      ...delivery,
      status,
      podReceiverName: status === 'FAILED' ? undefined : podName.trim(),
      podSignatureDataUrl: status === 'FAILED' ? undefined : podSignature,
      failureReason: status === 'FAILED' ? reason?.trim() : undefined,
      cashCollected: collected,
      updatedAt: new Date().toISOString()
    };
    setDeliveries((prev) => prev.map((d) => (d.id === delivery.id ? updated : d)));
    onSyncDelivery?.(updated);
    if (collected > 0 && status !== 'FAILED') {
      onDeliveryCashCollected?.(updated, collected);
    }
    onAudit(
      `DELIVERY_${status}`,
      'delivery',
      delivery.id,
      `${delivery.invoiceNumber} (${delivery.retailerName}) marked ${status}. Collected: ${formatINR(collected)}`
    );
    onNotify(
      `${delivery.invoiceNumber} marked ${status}${collected > 0 ? ` — ${formatINR(collected)} queued as Pending Reconciliation` : ''}.`
    );
  };

  if (mode === 'sfa') {
    const queueCounts = countOfflineOrderQueue(activeOfflineQueue);
    const conflictOrders = activeOfflineQueue.filter((q) => getEffectiveSyncStatus(q) === 'CONFLICT');
    const visibleVisits = onlyMyTerritory && user.territoryIds.length > 0
      ? visits.filter((v) => user.territoryIds.includes(v.territory))
      : visits;
    return (
      <div className="space-y-6">
        {/* Field Attendance & Live Network Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setAttendanceMarked(true);
                onAudit('SFA_ATTENDANCE', 'user', user.uid, `Field attendance marked by ${user.displayName}`);
                onNotify('Daily field attendance marked.');
              }}
              disabled={attendanceMarked}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                attendanceMarked ? 'bg-emerald-600' : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              <Clock className="h-4 w-4" />
              {attendanceMarked ? 'Attendance Marked (Present)' : 'Mark Day-Start Attendance'}
            </button>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={gpsConsent}
                onChange={(e) => setGpsConsent(e.target.checked)}
                className="rounded"
              />
              GPS Visit Consent
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-300 bg-amber-100 text-amber-900'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Online (Auto-Sync Ready)' : 'Offline (Queued Locally)'}
              {queueCounts.pendingCount > 0 && (
                <span className="ml-1 rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">
                  {queueCounts.pendingCount} pending
                </span>
              )}
            </span>

            {hiddenTestOfflineUnlocked && onToggleTestOffline && (
              <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={testOfflineOverride}
                  onChange={(e) => onToggleTestOffline(e.target.checked)}
                />
                QA Test: Force Offline
              </label>
            )}
          </div>
        </div>

        {/* Dedicated "Needs Attention" Conflict Resolution List */}
        {conflictOrders.length > 0 && (
          <div
            data-testid="offline-needs-attention-list"
            className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-bold">
                  Needs Attention — {conflictOrders.length} Offline Order Conflict(s)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleSyncQueue(true)}
                className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Re-Check Stock &amp; Retry All
              </button>
            </div>
            <p className="text-[11px] text-rose-700">
              Live warehouse stock changed while you were offline. Adjust quantities to available stock, retry after receiving GRN, or remove the order.
            </p>
            <div className="space-y-2">
              {conflictOrders.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white p-3.5"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">
                      {c.retailerName} — {c.skuName} ({c.qty} units)
                    </p>
                    <p className="font-medium text-rose-700">
                      {c.conflictReason || 'Stock conflict at sync time.'}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      Idempotency ID: {getOfflineOrderIdempotencyId(c)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {typeof c.availableQtyAtSync === 'number' && c.availableQtyAtSync > 0 && (
                      <button
                        type="button"
                        onClick={() => handleAdjustConflict(c)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                      >
                        Adjust to {c.availableQtyAtSync} &amp; Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSyncQueue(true)}
                      className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissConflict(c.id)}
                      className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <FosAttendanceCard
          user={user}
          lang={lang}
          isOnline={isOnline}
          attendance={localAttendance}
          onSaveAttendance={handleSaveAttendanceUnified}
          onNotify={onNotify}
        />

        <BeatRoutePlanCard
          user={user}
          lang={lang}
          beats={localBeats}
          retailers={retailers}
          teamMembers={teamMembers}
          canManageBeats={canManageTeamPlans}
          onSaveBeat={handleSaveBeatUnified}
          onDeleteBeat={handleDeleteBeatUnified}
          onSelectRetailerForVisit={(rid, beat) => {
            setNewVisitRetailerId(rid);
            setActiveBeatForVisit(beat ?? null);
          }}
          onNotify={onNotify}
        />

        <EnhancedVisitLogCard
          user={user}
          lang={lang}
          isOnline={isOnline}
          retailers={retailers}
          selectedRetailerId={newVisitRetailerId}
          setSelectedRetailerId={setNewVisitRetailerId}
          activeBeat={activeBeatForVisit}
          visits={visibleVisits}
          offlineVisitsCount={offlineVisitQueue.length}
          onLogVisit={handleLogEnhancedVisit}
          onSyncOfflineVisits={handleSyncOfflineVisitsNow}
          onNotify={onNotify}
        />

        <div className="grid gap-6 md:grid-cols-2">
          {/* Daily Beat Plan */}
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Today&apos;s Beat Plan &amp; Visits</h2>
              {user.territoryIds.length > 0 && (
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-700">
                  <input
                    type="checkbox"
                    checked={onlyMyTerritory}
                    onChange={(e) => setOnlyMyTerritory(e.target.checked)}
                  />
                  My Territory Only ({user.territoryIds.join(', ')})
                </label>
              )}
            </div>
            {canManageTeamPlans && retailers.length > 0 && (
              <form onSubmit={handleAssignBeatVisit} className="flex gap-2 text-xs">
                <select
                  value={newVisitRetailerId || retailers[0]?.id || ''}
                  onChange={(e) => setNewVisitRetailerId(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5"
                >
                  {retailers.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.territory})</option>
                  ))}
                </select>
                <button type="submit" className="rounded-xl bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
                  + Add Visit
                </button>
              </form>
            )}
            {visits
              .filter((v) => !onlyMyTerritory || user.territoryIds.length === 0 || user.territoryIds.includes(v.territory))
              .map((v) => {
              const ret = retailers.find((r) => r.id === v.retailerId);
              const waPhone = ret ? normalizeIndianPhoneForLinks(ret.phone) : '';
              return (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
                  <div>
                    <p className="font-medium text-slate-900">{v.retailerName}</p>
                    <p className="text-xs text-slate-500">
                      {v.territory} • Status: <strong>{v.status}</strong>
                      {v.checkInTime ? ` (${v.checkInTime})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {ret && (
                      <>
                        <a
                          href={`tel:+${waPhone}`}
                          className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-slate-200"
                          title={`Call ${ret.name}`}
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={`https://wa.me/${waPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
                          title={`WhatsApp ${ret.name}`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      </>
                    )}
                    {hasPermission(user, 'manage_sfa_visits') && v.status === 'PLANNED' && (
                      <button
                        onClick={() => handleCheckIn(v)}
                        className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Check In
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Field Order Capture (Persisted Offline Queue) */}
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900">Field Order Booking (Idempotent Offline Sync)</h2>
                <p className="text-[11px] text-slate-500">
                  Every order gets a unique ID and auto-syncs with live stock re-check when online.
                </p>
              </div>
              {queueCounts.unsyncedTotal > 0 && (
                <button
                  type="button"
                  data-testid="sfa-sync-now-btn"
                  onClick={() => handleSyncQueue(true)}
                  className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Sync Now ({queueCounts.unsyncedTotal})
                </button>
              )}
            </div>
            <select
              value={quickRetailerId || retailers[0]?.id || ''}
              onChange={(e) => setQuickRetailerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={quickSkuId || products[0]?.id || ''}
                onChange={(e) => setQuickSkuId(e.target.value)}
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <NumericInput
                min={1}
                value={quickQty}
                onChange={setQuickQty}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <button
              type="button"
              data-testid="sfa-capture-offline-order-btn"
              onClick={handleCaptureFieldOrder}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {isOnline ? 'Book Field Order (Live Stock Check)' : 'Save Order Offline (Auto-Sync on Reconnect)'}
            </button>
            {activeOfflineQueue.length > 0 && (
              <div className="space-y-1.5 pt-2 text-xs">
                {activeOfflineQueue.slice(0, 6).map((q) => {
                  const st = getEffectiveSyncStatus(q);
                  return (
                    <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">
                          {q.retailerName} — {q.skuName} ({q.qty} units)
                        </p>
                        <p className="truncate font-mono text-[10px] text-slate-400">
                          ID: {getOfflineOrderIdempotencyId(q)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          st === 'SYNCED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : st === 'CONFLICT'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {st === 'SYNCED' ? 'Synced' : st === 'CONFLICT' ? 'Needs Attention' : 'Pending Sync'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <MonthlyFosTargetsCard
          lang={lang}
          targets={targets}
          teamMembers={teamMembers}
          canManageTargets={canManageTeamPlans}
          onSaveTarget={onSaveTarget}
          onNotify={onNotify}
        />
      </div>
    );
  }

  // Delivery & POD Mode
  const summary = reconcileDeliveryRun(deliveries);
  const dispatchedIds = new Set(deliveries.map((d) => d.invoiceId));
  const unassignedInvoices = invoices.filter((inv) => !dispatchedIds.has(inv.id));
  const routeNames = Array.from(new Set(deliveries.map((d) => d.routeName)));
  const vanLoadSheet = buildVanLoadSheet(pickSheetRoute, deliveries, invoices, products);

  const handleDispatchInvoice = () => {
    const inv = unassignedInvoices.find((i) => i.id === (dispatchInvoiceId || unassignedInvoices[0]?.id));
    if (!inv) {
      onNotify('No unassigned GST invoices available to dispatch.');
      return;
    }
    const deliveryStaff = teamMembers.filter((m) => m.active && m.role === 'delivery_exec');
    const resolvedUid = dispatchExecUid || deliveryStaff[0]?.uid || 'demo-delivery_exec';
    const resolvedName =
      deliveryStaff.find((m) => m.uid === resolvedUid)?.displayName ||
      dispatchExec.trim() ||
      'Delivery Executive';

    const assignment: DeliveryAssignment = {
      id: generateDocumentId('del'),
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      retailerId: inv.retailerId,
      retailerName: inv.retailerName,
      routeName: dispatchRoute.trim() || 'Main Delivery Route',
      assignedTo: resolvedName,
      assignedUid: resolvedUid,
      invoiceAmount: inv.grandTotal,
      status: 'DISPATCHED',
      cashCollected: 0,
      updatedAt: new Date().toISOString()
    };
    setDeliveries((prev) => [assignment, ...prev]);
    onSyncDelivery?.(assignment);
    onAudit(
      'INVOICE_DISPATCHED',
      'delivery',
      assignment.id,
      `Dispatched ${inv.invoiceNumber} (${inv.retailerName}) on ${assignment.routeName}`
    );
    onNotify(`Dispatched ${inv.invoiceNumber} onto route "${assignment.routeName}".`);
  };
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Assigned Stops</p>
          <p className="mt-1 text-2xl font-bold">{summary.totalAssigned}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
          <p className="text-xs text-emerald-700">Delivered (POD)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{summary.deliveredCount}</p>
        </div>
        <div className="rounded-2xl bg-rose-50 p-4 shadow-sm">
          <p className="text-xs text-rose-700">Partial / Failed</p>
          <p className="mt-1 text-2xl font-bold text-rose-800">{summary.partialCount + summary.failedCount}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="text-xs text-indigo-700">Cash/UPI Collected</p>
          <p className="mt-1 text-xl font-bold text-indigo-900">{formatINR(summary.totalCashCollected)}</p>
        </div>
      </div>

      {/* Dispatch Unassigned GST Invoices to Delivery Route */}
      {hasPermission(user, 'manage_deliveries') && user.role !== 'delivery_exec' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <Plus className="h-4 w-4 text-indigo-600" /> Dispatch GST Invoice to Route ({unassignedInvoices.length} Pending)
            </h2>
            <button
              type="button"
              onClick={() => setShowPickSheet(true)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <ClipboardList className="h-3.5 w-3.5" /> Van Load / Pick Sheet
            </button>
          </div>
          {unassignedInvoices.length === 0 ? (
            <p className="text-xs text-slate-500">All GST invoices are already assigned to delivery routes.</p>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-4 text-xs">
              <select
                value={dispatchInvoiceId || unassignedInvoices[0]?.id || ''}
                onChange={(e) => setDispatchInvoiceId(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 md:col-span-2"
              >
                {unassignedInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.retailerName} ({formatINR(inv.grandTotal)})
                  </option>
                ))}
              </select>
              <input
                value={dispatchRoute}
                onChange={(e) => setDispatchRoute(e.target.value)}
                placeholder="Route / Van Name"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="flex gap-2">
                {(() => {
                  const execs = teamMembers.filter((m) => m.active && m.role === 'delivery_exec');
                  if (execs.length > 0) {
                    return (
                      <select
                        value={dispatchExecUid}
                        onChange={(e) => {
                          const uid = e.target.value;
                          setDispatchExecUid(uid);
                          const matched = execs.find((x) => x.uid === uid);
                          if (matched) setDispatchExec(matched.displayName);
                        }}
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 px-2 py-2"
                      >
                        <option value="">Any Delivery Exec</option>
                        {execs.map((ex) => (
                          <option key={ex.uid} value={ex.uid}>{ex.displayName}</option>
                        ))}
                      </select>
                    );
                  }
                  return (
                    <input
                      value={dispatchExec}
                      onChange={(e) => setDispatchExec(e.target.value)}
                      placeholder="Driver / Exec"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 px-2.5 py-2"
                    />
                  );
                })()}
                <button
                  type="button"
                  onClick={handleDispatchInvoice}
                  className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  Dispatch
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Van Load / SKU Pick Sheet Modal */}
      {showPickSheet && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/70 p-4 print:static print:bg-white print:p-0"
          onClick={() => setShowPickSheet(false)}
        >
          <div
            className="print-only-container w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 print:hidden">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">Van Load / Warehouse Pick Sheet</span>
                <select
                  value={pickSheetRoute}
                  onChange={(e) => setPickSheetRoute(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                >
                  <option value="ALL">All Routes</option>
                  {routeNames.map((rn) => (
                    <option key={rn} value={rn}>{rn}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Pick Sheet
                </button>
                <button onClick={() => setShowPickSheet(false)} className="rounded-lg p-1 text-slate-500">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="border-b-2 border-slate-900 pb-2">
              <p className="text-[11px] font-bold uppercase text-indigo-700">WAREHOUSE LOADING &amp; PICK MANIFEST</p>
              <h3 className="text-base font-bold text-slate-900">{vanLoadSheet.routeName}</h3>
              <p className="text-slate-600">
                Stops: <strong>{vanLoadSheet.stopCount}</strong> • Total Pick Units: <strong>{vanLoadSheet.totalPickUnits}</strong> • Manifest Value: <strong>{formatINR(vanLoadSheet.totalInvoiceValue)}</strong>
              </p>
            </div>

            <div>
              <p className="mb-1.5 font-bold uppercase text-slate-600">1. Consolidated SKU Pick List (Load into Van)</p>
              <div className="overflow-x-auto"><table className="w-full border-collapse border border-slate-300 text-left text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 p-2">SKU Code</th>
                    <th className="border border-slate-300 p-2">Product Name</th>
                    <th className="border border-slate-300 p-2 text-right">Billed</th>
                    <th className="border border-slate-300 p-2 text-right">Free</th>
                    <th className="border border-slate-300 p-2 text-right">Total Pick</th>
                  </tr>
                </thead>
                <tbody>
                  {vanLoadSheet.skuRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-300 p-3 text-center text-slate-400">
                        Dispatch newly created multi-line GST invoices to see consolidated SKU pick quantities.
                      </td>
                    </tr>
                  ) : (
                    vanLoadSheet.skuRows.map((row) => (
                      <tr key={row.skuId}>
                        <td className="border border-slate-300 p-2 font-mono">{row.skuCode}</td>
                        <td className="border border-slate-300 p-2 font-medium">{row.skuName}</td>
                        <td className="border border-slate-300 p-2 text-right">{row.billedQty}</td>
                        <td className="border border-slate-300 p-2 text-right">{row.freeQty}</td>
                        <td className="border border-slate-300 p-2 text-right font-bold">{row.totalPickQty} {row.uom}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table></div>
            </div>

            <div>
              <p className="mb-1.5 font-bold uppercase text-slate-600">2. Stop-by-Stop Delivery Manifest</p>
              <div className="space-y-1.5">
                {vanLoadSheet.stops.map((st, idx) => (
                  <div key={st.id} className="flex justify-between rounded border border-slate-200 px-3 py-1.5 text-[11px]">
                    <span><strong>#{idx + 1}</strong> {st.invoiceNumber} — {st.retailerName} ({st.assignedTo})</span>
                    <span className="font-semibold">{formatINR(st.invoiceAmount)} • {st.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Truck className="h-4 w-4 text-indigo-600" /> Delivery Route &amp; Digital Signature POD
          </h2>
          {user.role === 'delivery_exec' && (
            <label className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
              <input
                type="checkbox"
                checked={onlyMyDeliveries}
                onChange={(e) => setOnlyMyDeliveries(e.target.checked)}
              />
              My Assigned Deliveries Only
            </label>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={podName}
            onChange={(e) => setPodName(e.target.value)}
            placeholder="Receiver Name (POD)"
            className="rounded-xl border border-slate-200 px-3 py-2"
          />
          <NumericInput
            min={0}
            allowDecimal
            value={podCash}
            onChange={setPodCash}
            placeholder="Cash/UPI Collected (INR)"
            className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
          />
        </div>
        <SignaturePad onChange={setPodSignature} />
        <div className="space-y-3">
          {deliveries.filter((d) => (user.role === 'delivery_exec' ? d.assignedUid === user.uid : (!onlyMyDeliveries || d.assignedUid === user.uid))).map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">{d.invoiceNumber} — {d.retailerName}</p>
                <p className="text-xs text-slate-500">
                  Route: {d.routeName} • Exec: {d.assignedTo} • Value: {formatINR(d.invoiceAmount)}
                </p>
                <p className="text-xs font-medium text-slate-700">
                  Status: <strong>{d.status}</strong>
                  {d.podReceiverName ? ` • Received by ${d.podReceiverName}` : ''}
                  {d.failureReason ? ` • Reason: ${d.failureReason}` : ''}
                </p>
                {d.podSignatureDataUrl && (
                  <img
                    src={d.podSignatureDataUrl}
                    alt="Retailer POD Signature"
                    className="mt-1 h-12 rounded border border-slate-200 bg-white p-1"
                  />
                )}
              </div>
              {hasPermission(user, 'manage_deliveries') && d.status === 'DISPATCHED' && (user.role !== 'delivery_exec' || d.assignedUid === user.uid) && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDeliveryUpdate(d, 'DELIVERED')}
                    className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Delivered
                  </button>
                  <button
                    onClick={() => handleDeliveryUpdate(d, 'FAILED', 'Shop Closed')}
                    className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Failed
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
