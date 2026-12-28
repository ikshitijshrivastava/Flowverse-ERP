import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  FileText,
  MessageCircle,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Lock,
  SlidersHorizontal,
  Truck,
  XCircle
} from 'lucide-react';
import type {
  AppLanguage,
  B2bDataMode,
  B2bSharedOrder,
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  SalesOrder,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  allocateB2bOrderMultiWarehouse,
  bulkAcceptB2bOrders,
  confirmB2bOrderDeliveryPod,
  dispatchB2bOrder,
  distributorReviewB2bOrder,
  loadLocalB2bOrdersStore,
  saveLocalB2bOrdersStore,
  type B2bWarehouseStockPool
} from '../../lib/b2bOrdersFulfilmentEngine';
import { formatINR } from '../../lib/indianFormat';
import { buildB2bDispatchWhatsappUrl, downloadB2bDeliveryChallanPdf } from '../../lib/b2bDocumentsAndWhatsappEngine';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { classifyB2bOrderCommercialStage, computeOverallStockVsMultiSourceDemand, type B2bCommercialLifecycleStage } from '../../lib/b2bWorkflowEnhancementsEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  salesOrders?: readonly SalesOrder[];
  demoMode?: boolean;
  ordersOverride?: readonly B2bSharedOrder[];
  onNotify: (msg: string) => void;
}

export const DistributorB2bOrdersPanel: React.FC<Props> = ({
  user,
  lang,
  branches,
  products,
  batches,
  salesOrders = [],
  demoMode = false,
  ordersOverride,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [orders, setOrders] = useState<B2bSharedOrder[]>(() =>
    ordersOverride ? [...ordersOverride] : loadLocalB2bOrdersStore(dataMode).orders
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [retailerFilter, setRetailerFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [allocatingOrderId, setAllocatingOrderId] = useState<string | null>(null);
  const [orderInlineAlerts, setOrderInlineAlerts] = useState<Record<string, { message: string; allowDirectFallback?: boolean }>>({});
  const [allowPartialBackorder, setAllowPartialBackorder] = useState<boolean>(true);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Practice orders isolated from LIVE.' : 'Connected to live B2B order cloud.', messageHinglish: demoMode ? 'अभ्यास ऑर्डर असली लाइव डेटा से अलग हैं।' : 'लाइव B2B ऑर्डर क्लाउड से जुड़ा है।' }));

  // Reject / Modify / Dispatch modal state
  const [rejectTarget, setRejectTarget] = useState<B2bSharedOrder | null>(null);
  const [editQtyOrderId, setEditQtyOrderId] = useState<string | null>(null);
  const [editQtyMap, setEditQtyMap] = useState<Record<string, number>>({});
  const [editQtyReason, setEditQtyReason] = useState('');
  const [stageFilter, setStageFilter] = useState<B2bCommercialLifecycleStage | 'ALL'>('ALL');
  const [rejectReason, setRejectReason] = useState('');
  const [dispatchTarget, setDispatchTarget] = useState<B2bSharedOrder | null>(null);
  const [vehicleNo, setVehicleNo] = useState('KA-01-AB-4321');
  const [transporter, setTransporter] = useState('Own Delivery Van');
  const [freightINR, setFreightINR] = useState<number>(0);
  const [expectedDelIso, setExpectedDelIso] = useState<string>(() => addDaysIst(getIstDateIso(), 1));

  useEffect(() => {
    if (ordersOverride) setOrders([...ordersOverride]);
  }, [ordersOverride]);

  useEffect(() => {
    if (dataMode !== 'LIVE' || ordersOverride) return;
    let unsub: (() => void) | null = null;
    let active = true;
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      unsub = mod.subscribeB2bOrdersForTenant(
        user.tenantId,
        'DISTRIBUTOR',
        (cloudRows) => {
          const next = [...cloudRows].sort((a, b) => (b.createdAtIst || '').localeCompare(a.createdAtIst || ''));
          setOrders(next);
          saveLocalB2bOrdersStore(dataMode, { orders: next });
          setCloudBanner({
            status: 'CLOUD_SYNCHRONISED',
            isStale: false,
            lastConfirmedAtIst: getIstDateTimeIso(),
            messageEn: `${next.length} live order(s) synced.`,
            messageHinglish: `${next.length} लाइव ऑर्डर सिंक हुए।`
          });
        },
        (err) => {
          setCloudBanner((prev) => ({
            ...prev,
            status: 'SYNC_FAILED',
            isStale: true,
            messageEn: `Live orders sync failed: ${err.message}`,
            messageHinglish: `लाइव ऑर्डर सिंक विफल: ${err.message}`
          }));
        }
      );
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [dataMode, user.tenantId, ordersOverride]);

  const persistOrders = (next: B2bSharedOrder[]) => {
    setOrders(next);
    saveLocalB2bOrdersStore(dataMode, { orders: next });
  };

  const myOrders = useMemo(
    () => orders.filter((o) => o.distributorTenantId === user.tenantId),
    [orders, user.tenantId]
  );

  const distinctRetailers = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of myOrders) map.set(o.retailerTenantId, o.retailerBusinessName);
    return Array.from(map.entries());
  }, [myOrders]);

  const visibleOrders = useMemo(
    () =>
      myOrders.filter(
        (o) =>
          (statusFilter === 'ALL' || o.status === statusFilter) &&
          (retailerFilter === 'ALL' || o.retailerTenantId === retailerFilter)
      ),
    [myOrders, statusFilter, retailerFilter]
  );

  const submittedOrders = useMemo(() => myOrders.filter((o) => o.status === 'SUBMITTED'), [myOrders]);
  const multiSourceDemand = useMemo(() => {
    const skuMap = new Map<string, string>();
    for (const p of products) skuMap.set(p.id, p.skuCode);
    return computeOverallStockVsMultiSourceDemand({
      batches,
      skuCodeBySkuId: skuMap,
      salesOrders,
      b2bOrders: myOrders
    });
  }, [batches, products, salesOrders, myOrders]);

  const openEditQtyForOrder = (ord: B2bSharedOrder) => {
    const init: Record<string, number> = {};
    for (const ln of ord.lines) init[ln.skuCode] = ln.orderedQty;
    setEditQtyMap(init);
    setEditQtyReason('');
    setEditQtyOrderId(ord.id);
    setErrorMsg(null);
  };

  const handleProposeQtyRevision = async (ord: B2bSharedOrder) => {
    setErrorMsg(null);
    const proposedLines = ord.lines.map((ln) => ({
      skuCode: ln.skuCode,
      proposedQty: Math.max(0, Math.round(editQtyMap[ln.skuCode] ?? ln.orderedQty)),
      proposedUnitPriceExclGstINR: ln.priceLock.agreedUnitPriceExclGstINR
    }));
    const res = distributorReviewB2bOrder({
      order: ord,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      decision: 'PROPOSE_MODIFICATION',
      reason: editQtyReason.trim() || 'Adjusted quantity as per current stock availability',
      proposedLines
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Propose Qty Revision (${ord.distributorSoNumber})`,
        actionLabelHinglish: `मात्रा संशोधन प्रस्ताव (${ord.distributorSoNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleProposeQtyRevision(ord); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, { expectedVersion: ord.version })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistOrders(orders.map((o) => (o.id === ord.id ? res.updatedOrder : o)));
    setEditQtyOrderId(null);
    setEditQtyReason('');
    onNotify(
      b2bText(
        lang,
        `Sent revised quantities on ${ord.distributorSoNumber} to ${ord.retailerBusinessName} for approval.`,
        `${ord.distributorSoNumber} की बदली हुई मात्रा ${ord.retailerBusinessName} को मंज़ूरी के लिए भेज दी गई।`
      )
    );
  };

  const warehousePools = useMemo<B2bWarehouseStockPool[]>(() => {
    const skuCodeById = new Map(products.map((p) => [p.id, p.skuCode.toUpperCase()]));
    const activeBranches = branches.length > 0 ? branches : [{ id: 'wh-main', name: 'Main Warehouse', code: 'WH1', type: 'warehouse' as const, city: 'India', stateCode: '29', active: true }];
    return activeBranches.map((br) => {
      const qtyBySkuCode: Record<string, number> = {};
      for (const b of batches) {
        if (b.warehouseId !== br.id || b.qtyAvailable <= 0) continue;
        const code = skuCodeById.get(b.skuId) || b.skuId.toUpperCase();
        qtyBySkuCode[code] = (qtyBySkuCode[code] ?? 0) + b.qtyAvailable;
      }
      return { warehouseId: br.id, warehouseName: br.name, qtyBySkuCode };
    });
  }, [branches, products, batches]);

  const handleAccept = async (ord: B2bSharedOrder) => {
    setErrorMsg(null);
    const res = distributorReviewB2bOrder({ order: ord, actorTenantId: user.tenantId, actorName: user.displayName, decision: 'ACCEPT' });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode, actionLabelEn: `Approve ${ord.distributorSoNumber}`, actionLabelHinglish: `ऑर्डर मंज़ूरी ${ord.distributorSoNumber}`,
        onBannerChange: setCloudBanner,
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, { expectedVersion: ord.version })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistOrders(orders.map((o) => (o.id === ord.id ? res.updatedOrder : o)));
    onNotify(b2bText(lang, `Accepted ${ord.distributorSoNumber} — Price Protection locked.`, `${ord.distributorSoNumber} मंज़ूर — प्राइस प्रोटेक्शन लॉक हो गया।`));
  };

  const handleBulkAccept = async () => {
    if (submittedOrders.length === 0) return;
    setErrorMsg(null);
    const res = bulkAcceptB2bOrders({
      orders,
      targetOrderIds: submittedOrders.map((o) => o.id),
      actorTenantId: user.tenantId,
      actorName: user.displayName
    });
    if (dataMode === 'LIVE') {
      const toCommit = res.updatedOrders.filter((x) => submittedOrders.some((s) => s.id === x.id));
      const expectedVersions = Object.fromEntries(submittedOrders.map((s) => [s.id, s.version]));
      let committedIds: string[] = [];
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Bulk Approve (${toCommit.length} orders)`,
        actionLabelHinglish: `${toCommit.length} ऑर्डर एक साथ मंज़ूरी`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleBulkAccept(); },
        runCloudWrite: async () => {
          const out = await (await import('../../lib/storageB2bCommerceService')).saveB2bOrdersBulkInFirestore(toCommit, expectedVersions);
          committedIds = out.committedIds;
          return out;
        }
      });
      if (!cloudRes.ok) {
        if (committedIds.length > 0) {
          const okSet = new Set(committedIds);
          persistOrders(orders.map((o) => (okSet.has(o.id) ? res.updatedOrders.find((u) => u.id === o.id)! : o)));
        }
        setErrorMsg(cloudRes.error);
        return;
      }
    }
    persistOrders(res.updatedOrders);
    onNotify(b2bText(lang, `Bulk approved ${res.acceptedCount} incoming order(s).`, `${res.acceptedCount} ऑर्डर एक साथ मंज़ूर हो गए।`));
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setErrorMsg(null);
    const res = distributorReviewB2bOrder({
      order: rejectTarget,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      decision: 'REJECT',
      reason: rejectReason
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Reject ${rejectTarget.distributorSoNumber}`,
        actionLabelHinglish: `ऑर्डर अस्वीकार ${rejectTarget.distributorSoNumber}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, { expectedVersion: rejectTarget.version })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistOrders(orders.map((o) => (o.id === rejectTarget.id ? res.updatedOrder : o)));
    setRejectTarget(null);
    setRejectReason('');
    onNotify(b2bText(lang, `Rejected order ${res.updatedOrder.distributorSoNumber}.`, `ऑर्डर ${res.updatedOrder.distributorSoNumber} अस्वीकार किया गया।`));
  };

  const handleAllocate = async (ord: B2bSharedOrder, useDirectCatalogFallback = false) => {
    setErrorMsg(null);
    setOrderInlineAlerts((prev) => {
      const copy = { ...prev };
      delete copy[ord.id];
      return copy;
    });
    setAllocatingOrderId(ord.id);
    try {
      const hasAnyMatchingWarehouseStock = warehousePools.some((w) =>
        ord.lines.some((ln) => (w.qtyBySkuCode[ln.skuCode.toUpperCase()] ?? 0) > 0)
      );
      const poolsToUse: B2bWarehouseStockPool[] =
        !useDirectCatalogFallback && warehousePools.some((w) => Object.keys(w.qtyBySkuCode).length > 0)
          ? warehousePools
          : [
              {
                warehouseId: branches[0]?.id || 'wh-main',
                warehouseName: useDirectCatalogFallback
                  ? `${branches[0]?.name || 'Main Warehouse'} (Direct Catalog Stock)`
                  : (branches[0]?.name || 'Main Warehouse'),
                qtyBySkuCode: Object.fromEntries(ord.lines.map((l) => [l.skuCode.toUpperCase(), l.acceptedQty]))
              }
            ];

      const res = allocateB2bOrderMultiWarehouse({
        order: ord,
        warehouses: poolsToUse,
        allowPartialFulfilment: allowPartialBackorder,
        createBackorderForShortage: allowPartialBackorder,
        actorTenantId: user.tenantId,
        actorName: user.displayName
      });
      if (!res.ok) {
        const shortageNames = ord.lines.map((l) => `${l.name} (need ${l.acceptedQty})`).join(', ');
        const friendlyMsg = !hasAnyMatchingWarehouseStock
          ? b2bText(
              lang,
              `0 warehouse batch stock found for ${shortageNames}. Receive stock via Purchase/GRN or tap "Allocate Using Direct Catalog Stock" below.`,
              `${shortageNames} के लिए गोदाम बैच स्टॉक 0 है। Purchase/GRN से स्टॉक दर्ज करें या नीचे "डायरेक्ट कैटलॉग स्टॉक से आवंटित करें" दबाएँ।`
            )
          : res.error;
        setErrorMsg(friendlyMsg);
        setOrderInlineAlerts((prev) => ({
          ...prev,
          [ord.id]: { message: friendlyMsg, allowDirectFallback: true }
        }));
        onNotify(friendlyMsg);
        return;
      }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Allocate Stock (${ord.distributorSoNumber})`,
        actionLabelHinglish: `स्टॉक आवंटन (${ord.distributorSoNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleAllocate(ord); },
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, {
            expectedVersion: ord.version,
            backorder: res.backorder,
            decrementCatalogStock: true
          })
      });
      if (!cloudRes.ok) {
        setErrorMsg(cloudRes.error);
        setOrderInlineAlerts((prev) => ({ ...prev, [ord.id]: { message: cloudRes.error } }));
        onNotify(cloudRes.error);
        return;
      }
    }
    persistOrders([
      ...(res.backorder ? [res.backorder] : []),
      ...orders.map((o) => (o.id === ord.id ? res.updatedOrder : o))
    ]);
    onNotify(
      res.backorder
        ? b2bText(lang, `Allocated partial stock for ${ord.distributorSoNumber} + created Backorder ${res.backorder.distributorSoNumber}.`, `${ord.distributorSoNumber} का आंशिक स्टॉक आवंटित + बैकऑर्डर ${res.backorder.distributorSoNumber} बना।`)
        : b2bText(lang, `Allocated full warehouse stock for ${ord.distributorSoNumber}.`, `${ord.distributorSoNumber} का पूरा स्टॉक आवंटित हो गया।`)
    );
    } finally {
      setAllocatingOrderId(null);
    }
  };

  const handleConfirmDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTarget) return;
    setErrorMsg(null);
    const res = dispatchB2bOrder({
      order: dispatchTarget,
      actorTenantId: user.tenantId,
      actorName: user.displayName,
      vehicleNumber: vehicleNo,
      transporterName: transporter,
      expectedDeliveryIso: expectedDelIso,
      freightChargesINR: freightINR
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Dispatch ${dispatchTarget.distributorSoNumber}`,
        actionLabelHinglish: `डिस्पैच ${dispatchTarget.distributorSoNumber}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, { expectedVersion: dispatchTarget.version })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistOrders(orders.map((o) => (o.id === dispatchTarget.id ? res.updatedOrder : o)));
    setDispatchTarget(null);
    onNotify(b2bText(lang, `Dispatched ${res.updatedOrder.distributorSoNumber} (${res.updatedOrder.dispatch?.challanNumber}).`, `${res.updatedOrder.distributorSoNumber} डिस्पैच हो गया।`));
  };

  const handleMarkDelivered = async (ord: B2bSharedOrder) => {
    setErrorMsg(null);
    const res = confirmB2bOrderDeliveryPod({
      order: ord,
      actorTenantId: user.tenantId,
      actorUid: user.uid,
      actorName: user.displayName,
      receiverNote: 'Delivered & confirmed by dispatch team'
    });
    if (!res.ok) { setErrorMsg(res.error); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Delivery POD (${ord.distributorSoNumber})`,
        actionLabelHinglish: `डिलीवरी पुष्टि (${ord.distributorSoNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleMarkDelivered(ord); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(res.updatedOrder, { expectedVersion: ord.version })
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistOrders(orders.map((o) => (o.id === ord.id ? res.updatedOrder : o)));
    onNotify(b2bText(lang, `Delivery confirmed for ${ord.distributorSoNumber} (${res.updatedOrder.deliveryPod?.podRef}).`, `${ord.distributorSoNumber} की डिलीवरी पुष्टि हो गई।`));
  };

  return (
    <div data-testid="b2b-distributor-orders-panel" className="space-y-4 text-xs">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-indigo-300 bg-indigo-50/70 p-4 shadow-sm">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-white">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {b2bText(lang, 'Incoming B2B Retailer Orders — Approve, Allocate & Dispatch', 'आने वाले B2B रिटेलर ऑर्डर — मंज़ूरी, स्टॉक और डिस्पैच')}
            </h3>
            <p className="text-[11px] font-semibold text-slate-700">
              {b2bText(
                lang,
                `${submittedOrders.length} awaiting approval • ${myOrders.length} total B2B order(s) • Price Protection locked on Accept`,
                `${submittedOrders.length} मंज़ूरी के लिए बाकी • कुल ${myOrders.length} ऑर्डर • मंज़ूरी पर दाम लॉक`
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-800">
            <input
              type="checkbox"
              checked={allowPartialBackorder}
              onChange={(e) => setAllowPartialBackorder(e.target.checked)}
              className="h-4 w-4 accent-indigo-700"
            />
            <span>{b2bText(lang, 'Allow Partial + Backorder', 'आंशिक पूर्ति + बैकऑर्डर')}</span>
          </label>
          {submittedOrders.length > 0 && (
            <button
              type="button"
              data-testid="b2b-bulk-approve-btn"
              onClick={() => void handleBulkAccept()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
            >
              <CheckCheck className="h-4 w-4" />
              <span>{b2bText(lang, `Bulk Approve (${submittedOrders.length})`, `सभी मंज़ूर करें (${submittedOrders.length})`)}</span>
            </button>
          )}
        </div>
      </div>

      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />

      {distinctRetailers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-600">{b2bText(lang, 'Filter Retailer:', 'रिटेलर चुनें:')}</span>
          <select
            data-testid="b2b-dist-orders-retailer-filter"
            value={retailerFilter}
            onChange={(e) => setRetailerFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-bold"
          >
            <option value="ALL">{b2bText(lang, `All Connected Retailers (${distinctRetailers.length})`, `सभी रिटेलर (${distinctRetailers.length})`)}</option>
            {distinctRetailers.map(([tid, name]) => (
              <option key={tid} value={tid}>{name}</option>
            ))}
          </select>
        </div>
      )}
      <div data-testid="b2b-dist-stage-pills" className="flex flex-wrap gap-1.5">
        {([
          ['ALL', 'All Stages', 'सभी चरण'],
          ['AWAITING_RETAILER_APPROVAL', 'Qty Sent to Retailer', 'रिटेलर मंज़ूरी बाकी'],
          ['ACCEPTED', 'Accepted', 'स्वीकृत'],
          ['DISPATCHED', 'Dispatched', 'डिस्पैच'],
          ['DELIVERED', 'Delivered', 'डिलीवर'],
          ['PAYMENT_PENDING', 'Payment Pending', 'भुगतान बाकी'],
          ['PAYMENT_RECEIVED', 'Received Payment', 'भुगतान प्राप्त']
        ] as const).map(([id, en, hi]) => (
          <button
            key={id}
            type="button"
            data-testid={`b2b-dist-stage-${id}`}
            onClick={() => setStageFilter(id)}
            className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
              stageFilter === id ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {b2bText(lang, en, hi)} ({id === 'ALL' ? myOrders.length : myOrders.filter((o) => classifyB2bOrderCommercialStage(o) === id).length})
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'SUBMITTED', 'ACCEPTED', 'ALLOCATED', 'DISPATCHED', 'DELIVERED', 'REJECTED', 'CANCELLED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[40px] rounded-xl border px-3 py-1.5 font-extrabold ${
              statusFilter === st ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {st} ({st === 'ALL' ? myOrders.length : myOrders.filter((o) => o.status === st).length})
          </button>
        ))}
      </div>

      {errorMsg && (
        <p role="alert" data-testid="b2b-dist-order-error" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* Orders List */}
      {visibleOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center font-semibold text-slate-500">
          {b2bText(lang, 'No incoming B2B retailer orders in this view yet.', 'इस श्रेणी में अभी कोई B2B रिटेलर ऑर्डर नहीं है।')}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((ord) => (
            <div key={ord.id} data-testid={`b2b-dist-order-${ord.id}`} className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-black text-slate-900">{ord.distributorSoNumber}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">{ord.transactionRef}</span>
                    {ord.priceLocked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-900">
                        <Lock className="h-3 w-3" />
                        <span>{b2bText(lang, 'PRICE LOCKED', 'दाम लॉक')}</span>
                      </span>
                    )}
                    {ord.parentOrderId && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-950">
                        {b2bText(lang, 'BACKORDER', 'बैकऑर्डर')}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-extrabold text-indigo-900">
                    {ord.retailerBusinessName} • {ord.deliveryTerritory} • {ord.isCreditOrder ? `${ord.paymentTermsDays}d` : ord.paymentMode}
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-950">{ord.status}</span>
                  <p className="mt-1 text-base font-black text-slate-900">{formatINR(ord.grandTotalINR)}</p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1 text-[11px]">
                {ord.lines.map((ln) => {
                  const dem = multiSourceDemand.get(ln.skuCode.toUpperCase());
                  const isEditingThis = editQtyOrderId === ord.id;
                  const draftQty = editQtyMap[ln.skuCode] ?? ln.orderedQty;
                  return (
                    <div key={ln.skuCode} className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900">
                          {ln.name} ({ln.orderedQty}{ln.freeQty > 0 ? ` + ${ln.freeQty}` : ''} {ln.uom})
                        </span>
                        {dem && (
                          <p data-testid={`b2b-stock-demand-${ord.id}-${ln.skuCode}`} className={`text-[10px] font-bold ${dem.status === 'SHORTFALL' ? 'text-rose-700' : dem.status === 'TIGHT' ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {b2bText(
                              lang,
                              `Stock: ${dem.totalWarehouseStockQty} • SFA Orders: ${dem.pendingSfaOrdersQty} • B2B Orders: ${dem.pendingB2bOrdersQty} • Net Free: ${dem.netFreeStockQty}`,
                              `स्टॉक: ${dem.totalWarehouseStockQty} • SFA ऑर्डर: ${dem.pendingSfaOrdersQty} • B2B ऑर्डर: ${dem.pendingB2bOrdersQty} • शेष: ${dem.netFreeStockQty}`
                            )}
                          </p>
                        )}
                      </div>
                      {isEditingThis ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid={`b2b-edit-dec-${ln.skuCode}`}
                            onClick={() => setEditQtyMap((p) => ({ ...p, [ln.skuCode]: Math.max(0, (p[ln.skuCode] ?? ln.orderedQty) - 1) }))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white font-black"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            data-testid={`b2b-edit-qty-input-${ln.skuCode}`}
                            value={draftQty}
                            onChange={(e) => setEditQtyMap((p) => ({ ...p, [ln.skuCode]: Math.max(0, Number(e.target.value) || 0) }))}
                            className="h-8 w-16 rounded-lg border border-indigo-400 bg-white text-center font-black text-indigo-950"
                          />
                          <button
                            type="button"
                            data-testid={`b2b-edit-inc-${ln.skuCode}`}
                            onClick={() => setEditQtyMap((p) => ({ ...p, [ln.skuCode]: (p[ln.skuCode] ?? ln.orderedQty) + 1 }))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 font-black text-white"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-slate-700">
                          {formatINR(ln.priceLock.agreedUnitPriceExclGstINR)} + {ln.priceLock.gstRate}% GST = <strong>{formatINR(ln.lineTotalINR)}</strong>
                          {ln.allocatedQty > 0 ? ` • Alloc: ${ln.allocatedQty}` : ''}
                          {ln.backorderQty > 0 ? ` • BO: ${ln.backorderQty}` : ''}
                        </span>
                      )}
                    </div>
                  );
                })}
                {ord.modificationProposal?.status === 'PENDING_RETAILER' && (
                  <p data-testid={`b2b-mod-pending-badge-${ord.id}`} className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-950">
                    {b2bText(
                      lang,
                      `Quantity revision sent to ${ord.retailerBusinessName} for approval (${ord.modificationProposal.reason}).`,
                      `बदली हुई मात्रा ${ord.retailerBusinessName} को मंज़ूरी के लिए भेजी गई (${ord.modificationProposal.reason})।`
                    )}
                  </p>
                )}
                {editQtyOrderId === ord.id && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2">
                    <input
                      type="text"
                      data-testid={`b2b-edit-qty-reason-${ord.id}`}
                      value={editQtyReason}
                      onChange={(e) => setEditQtyReason(e.target.value)}
                      placeholder={b2bText(lang, 'Reason (e.g. Stock limited to 10 pcs)', 'कारण (जैसे स्टॉक केवल 10 पीस है)')}
                      className="min-h-[40px] flex-1 rounded-xl border border-indigo-300 bg-white px-3"
                    />
                    <button
                      type="button"
                      data-testid={`b2b-send-qty-approval-${ord.id}`}
                      onClick={() => void handleProposeQtyRevision(ord)}
                      className="min-h-[40px] rounded-xl bg-indigo-700 px-4 font-extrabold text-white"
                    >
                      {b2bText(lang, 'Send Revised Qty to Retailer', 'रिटेलर को मंज़ूरी के लिए भेजें')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditQtyOrderId(null)}
                      className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-bold text-slate-700"
                    >
                      {b2bText(lang, 'Cancel', 'रद्द')}
                    </button>
                  </div>
                )}
              </div>

              {/* Action Buttons by Lifecycle State */}
              <div className="flex flex-wrap gap-2">
                {ord.status === 'SUBMITTED' && (
                  <>
                    <button
                      type="button"
                      data-testid={`b2b-accept-order-${ord.id}`}
                      onClick={() => void handleAccept(ord)}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{b2bText(lang, 'Approve & Lock Price', 'मंज़ूर करें व दाम लॉक करें')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`b2b-edit-qty-btn-${ord.id}`}
                      onClick={() => openEditQtyForOrder(ord)}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-indigo-300 bg-indigo-50 px-4 py-2 font-extrabold text-indigo-900 hover:bg-indigo-100"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>{b2bText(lang, 'Edit Qty → Retailer Approval', 'मात्रा बदलें → रिटेलर मंज़ूरी')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`b2b-reject-order-${ord.id}`}
                      onClick={() => { setRejectTarget(ord); setRejectReason(''); }}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 font-bold text-rose-800"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{b2bText(lang, 'Reject', 'अस्वीकार करें')}</span>
                    </button>
                  </>
                )}

                {ord.status === 'ACCEPTED' && (
                  <div className="w-full space-y-2">
                    <button
                      type="button"
                      data-testid={`b2b-allocate-order-${ord.id}`}
                      disabled={allocatingOrderId === ord.id}
                      onClick={() => void handleAllocate(ord, false)}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white hover:bg-indigo-800 disabled:opacity-60"
                    >
                      <Boxes className="h-4 w-4" />
                      <span>
                        {allocatingOrderId === ord.id
                          ? b2bText(lang, 'Allocating stock...', 'स्टॉक आवंटित हो रहा है...')
                          : b2bText(lang, 'Allocate Warehouse Stock', 'गोदाम स्टॉक आवंटित करें')}
                      </span>
                    </button>
                    {orderInlineAlerts[ord.id] && (
                      <div
                        role="alert"
                        data-testid={`b2b-allocate-inline-alert-${ord.id}`}
                        className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 text-[11px] font-bold text-amber-950 space-y-2"
                      >
                        <p>{orderInlineAlerts[ord.id].message}</p>
                        {orderInlineAlerts[ord.id].allowDirectFallback && (
                          <button
                            type="button"
                            data-testid={`b2b-allocate-direct-fallback-${ord.id}`}
                            disabled={allocatingOrderId === ord.id}
                            onClick={() => void handleAllocate(ord, true)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <Boxes className="h-4 w-4" />
                            <span>
                              {b2bText(
                                lang,
                                'Allocate Using Direct Catalog Stock',
                                'डायरेक्ट कैटलॉग स्टॉक से आवंटित करें'
                              )}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {ord.status === 'ALLOCATED' && (
                  <button
                    type="button"
                    data-testid={`b2b-dispatch-order-${ord.id}`}
                    onClick={() => setDispatchTarget(ord)}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 font-extrabold text-white hover:bg-amber-700"
                  >
                    <Truck className="h-4 w-4" />
                    <span>{b2bText(lang, 'Pack & Dispatch Goods', 'पैक और डिस्पैच करें')}</span>
                  </button>
                )}

                {ord.status === 'DISPATCHED' && (
                  <button
                    type="button"
                    data-testid={`b2b-pod-order-${ord.id}`}
                    onClick={() => void handleMarkDelivered(ord)}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>{b2bText(lang, 'Confirm Delivery (POD)', 'डिलीवरी पुष्टि (POD)')}</span>
                  </button>
                )}
                {['ALLOCATED', 'DISPATCHED', 'DELIVERED', 'INVOICED', 'PARTIALLY_PAID', 'PAID', 'CLOSED'].includes(ord.status) && (
                  <>
                    <button
                      type="button"
                      data-testid={`b2b-challan-pdf-btn-${ord.id}`}
                      onClick={() => void downloadB2bDeliveryChallanPdf(ord).then((r) => onNotify(r.ok ? b2bText(lang, `Downloaded ${r.filename}`, `${r.filename} डाउनलोड हुआ`) : (r.error || 'PDF error')))}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 font-bold text-slate-800"
                    >
                      <FileText className="h-4 w-4" />
                      <span>{b2bText(lang, 'Challan PDF', 'चालान PDF')}</span>
                    </button>
                    <a
                      href={buildB2bDispatchWhatsappUrl(ord, lang)}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`b2b-dispatch-wa-link-${ord.id}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-900"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{b2bText(lang, 'WhatsApp Dispatch', 'WhatsApp डिस्पैच')}</span>
                    </a>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={(e) => void handleConfirmReject(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-rose-900">
              {b2bText(lang, `Reject ${rejectTarget.distributorSoNumber}?`, `${rejectTarget.distributorSoNumber} अस्वीकार करें?`)}
            </h4>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={b2bText(lang, 'Mandatory rejection reason (min 5 chars)...', 'अस्वीकार का कारण लिखें (कम से कम 5 अक्षर)...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="min-h-[48px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" className="min-h-[48px] rounded-xl bg-rose-700 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Confirm Reject', 'अस्वीकार पुष्टि')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={(e) => void handleConfirmDispatch(e)} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h4 className="text-base font-extrabold text-slate-900">
              {b2bText(lang, `Dispatch ${dispatchTarget.distributorSoNumber}`, `${dispatchTarget.distributorSoNumber} डिस्पैच विवरण`)}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder={b2bText(lang, 'Vehicle No.', 'गाड़ी नंबर')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
              <input type="text" value={transporter} onChange={(e) => setTransporter(e.target.value)} placeholder={b2bText(lang, 'Transporter', 'ट्रांसपोर्टर')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0} value={freightINR} onChange={(e) => setFreightINR(Math.max(0, Number(e.target.value) || 0))} placeholder={b2bText(lang, 'Freight ₹', 'भाड़ा ₹')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
              <input type="date" value={expectedDelIso} onChange={(e) => setExpectedDelIso(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDispatchTarget(null)} className="min-h-[48px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700">
                {b2bText(lang, 'Cancel', 'रद्द करें')}
              </button>
              <button type="submit" data-testid="b2b-confirm-dispatch-btn" className="min-h-[48px] rounded-xl bg-amber-600 px-4 py-2 font-extrabold text-white">
                {b2bText(lang, 'Confirm Dispatch', 'डिस्पैच पुष्टि करें')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
