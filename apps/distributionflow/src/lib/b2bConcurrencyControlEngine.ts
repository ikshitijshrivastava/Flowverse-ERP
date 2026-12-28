import type {
  AppLanguage,
  B2bCloudSyncRecordState,
  B2bDataMode,
  B2bLinkedInvoice,
  B2bPaymentSettlement,
  B2bSharedOrder
} from '../types/domain';
import {
  allocateB2bOrderMultiWarehouse,
  distributorReviewB2bOrder,
  type B2bWarehouseStockPool
} from './b2bOrdersFulfilmentEngine';
import {
  generateLinkedB2bInvoiceAndPostAccounting,
  recordB2bPaymentSettlement
} from './b2bInvoicingAccountingEngine';

export interface B2bCloudBannerState {
  status: 'IDLE' | 'CONNECTING' | 'OFFLINE' | 'PENDING_CLOUD' | 'CLOUD_SYNCHRONISED' | 'SYNC_FAILED' | 'DEMO_SANDBOX';
  messageEn: string;
  messageHinglish: string;
  lastConfirmedAtIst?: string;
  isStale?: boolean;
  conflictDetected?: boolean;
}

export interface OptimisticVersionCheckResult {
  ok: boolean;
  nextVersion: number;
  conflictErrorEn?: string;
  conflictErrorHinglish?: string;
}

export function verifyOptimisticRecordVersion(input: {
  currentServerVersion?: number;
  expectedClientVersion?: number;
  recordLabel: string;
}): OptimisticVersionCheckResult {
  const serverVer = Math.max(0, Number(input.currentServerVersion ?? 0));
  const expectedVer = Math.max(0, Number(input.expectedClientVersion ?? serverVer));
  if (serverVer > 0 && expectedVer !== serverVer) {
    return {
      ok: false,
      nextVersion: serverVer,
      conflictErrorEn: `Conflict detected on ${input.recordLabel}: another user updated it (version ${serverVer} vs your version ${expectedVer}). Reload latest details before saving.`,
      conflictErrorHinglish: `${input.recordLabel} पर डेटा टकराव मिला: किसी अन्य डिवाइस ने इसे अभी अपडेट किया है (वर्ज़न ${serverVer} बनाम ${expectedVer})। सेव करने से पहले ताज़ा जानकारी लोड करें।`
    };
  }
  return { ok: true, nextVersion: serverVer + 1 };
}

export function describeB2bSyncStatus(
  state: B2bCloudSyncRecordState | B2bCloudBannerState['status'],
  dataMode: B2bDataMode,
  lang: AppLanguage = 'en'
): { label: string; tone: 'good' | 'warn' | 'bad' | 'demo' } {
  const isHi = lang === 'hinglish' || lang === 'hi';
  if (dataMode === 'DEMO_SANDBOX' || state === 'DEMO_SANDBOX') {
    return { label: isHi ? 'डेमो सैंडबॉक्स (स्थानीय)' : 'Demo Sandbox (Local Only)', tone: 'demo' };
  }
  if (state === 'CLOUD_SYNCHRONISED') {
    return { label: isHi ? 'क्लाउड में सिंक व सुरक्षित' : 'Confirmed & Synchronised in Cloud', tone: 'good' };
  }
  if (state === 'PENDING_CLOUD') {
    return { label: isHi ? 'क्लाउड पुष्टि प्रतीक्षारत...' : 'Saving to Cloud (Pending Confirmation)...', tone: 'warn' };
  }
  if (state === 'SYNC_FAILED') {
    return { label: isHi ? 'क्लाउड सेव विफल — फिर प्रयास करें' : 'Cloud Save Failed — Retry Required', tone: 'bad' };
  }
  if (state === 'OFFLINE') {
    return { label: isHi ? 'ऑफ़लाइन — डेटा पुराना हो सकता है' : 'Offline — Data May Be Stale', tone: 'bad' };
  }
  if (state === 'CONNECTING') {
    return { label: isHi ? 'क्लाउड से जुड़ रहा है...' : 'Connecting to Live Cloud...', tone: 'warn' };
  }
  if (state === 'SAVED_LOCAL') {
    return { label: isHi ? 'केवल डिवाइस पर सेव (सिंक बाकी)' : 'Saved on Device Only (Not Yet Synced)', tone: 'warn' };
  }
  return { label: isHi ? 'क्लाउड कनेक्टेड (लाइव)' : 'Live Cloud Ready', tone: 'good' };
}

export interface ConcurrentSimulationReport {
  simultaneousUsers: number;
  attemptedAllocations: number;
  succeededAllocations: number;
  rejectedAllocations: number;
  backordersCreated: number;
  initialStockQty: number;
  totalAllocatedQty: number;
  finalRemainingStockQty: number;
  negativeStockOccurred: boolean;
  duplicateInvoicesBlocked: number;
  duplicatePaymentsBlocked: number;
  versionConflictsDetected: number;
  allInvariantsHeld: boolean;
}

export function simulateSimultaneousB2bUsers(input: {
  simultaneousUsers: number;
  orders: readonly B2bSharedOrder[];
  skuCode: string;
  initialStockQty: number;
  distributorTenantId: string;
  distributorName: string;
  allowPartialFulfilment: boolean;
}): ConcurrentSimulationReport {
  const users = Math.max(2, Math.min(input.simultaneousUsers, input.orders.length));
  const targetOrders = input.orders.slice(0, users);
  let sharedPools: B2bWarehouseStockPool[] = [
    {
      warehouseId: 'wh-concurrent-1',
      warehouseName: 'Central Hub',
      qtyBySkuCode: { [input.skuCode.toUpperCase()]: input.initialStockQty }
    }
  ];

  let succeededAllocations = 0;
  let rejectedAllocations = 0;
  let backordersCreated = 0;
  let totalAllocatedQty = 0;
  const allocatedOrders: B2bSharedOrder[] = [];

  for (let i = 0; i < targetOrders.length; i++) {
    const ord = targetOrders[i];
    const acceptedOrd =
      ord.status === 'SUBMITTED'
        ? (() => {
            const r = distributorReviewB2bOrder({
              order: ord,
              actorTenantId: input.distributorTenantId,
              actorName: `${input.distributorName} User ${i + 1}`,
              decision: 'ACCEPT'
            });
            return r.ok ? r.updatedOrder : ord;
          })()
        : ord;

    const alloc = allocateB2bOrderMultiWarehouse({
      order: acceptedOrd,
      warehouses: sharedPools,
      allowPartialFulfilment: input.allowPartialFulfilment,
      createBackorderForShortage: input.allowPartialFulfilment,
      actorTenantId: input.distributorTenantId,
      actorName: `${input.distributorName} User ${i + 1}`
    });

    if (alloc.ok) {
      succeededAllocations += 1;
      sharedPools = alloc.remainingWarehousePools;
      totalAllocatedQty += alloc.updatedOrder.lines.reduce((s, l) => s + l.allocatedQty, 0);
      allocatedOrders.push(alloc.updatedOrder);
      if (alloc.backorder) backordersCreated += 1;
    } else {
      rejectedAllocations += 1;
    }
  }

  const finalRemainingStockQty = Number(sharedPools[0].qtyBySkuCode[input.skuCode.toUpperCase()] ?? 0);
  const negativeStockOccurred = finalRemainingStockQty < 0;

  let versionConflictsDetected = 0;
  let serverOrderVersion = 1;
  for (let u = 0; u < users; u++) {
    const check = verifyOptimisticRecordVersion({
      currentServerVersion: serverOrderVersion,
      expectedClientVersion: 1,
      recordLabel: 'B2B Order'
    });
    if (check.ok) serverOrderVersion = check.nextVersion;
    else versionConflictsDetected += 1;
  }

  let duplicateInvoicesBlocked = 0;
  let duplicatePaymentsBlocked = 0;
  if (allocatedOrders.length > 0) {
    const deliveredMock: B2bSharedOrder = {
      ...allocatedOrders[0],
      status: 'DELIVERED',
      lines: allocatedOrders[0].lines.map((l) => ({ ...l, dispatchedQty: l.allocatedQty, deliveredQty: l.allocatedQty }))
    };
    const postedInvoices: B2bLinkedInvoice[] = [];
    for (let u = 0; u < users; u++) {
      const invTry = generateLinkedB2bInvoiceAndPostAccounting({
        order: deliveredMock,
        existingInvoices: postedInvoices,
        actorName: `Concurrent User ${u + 1}`
      });
      if (invTry.ok) {
        if (invTry.duplicateSkipped) duplicateInvoicesBlocked += 1;
        else postedInvoices.push(invTry.invoice);
      }
    }

    if (postedInvoices.length === 1) {
      let curInv = postedInvoices[0];
      const curOrd = { ...deliveredMock, status: 'INVOICED' as const };
      const postedPays: B2bPaymentSettlement[] = [];
      const sharedIdemp = `concurrent-pay-${curInv.id}`;
      for (let u = 0; u < users; u++) {
        const payTry = recordB2bPaymentSettlement({
          invoice: curInv,
          order: curOrd,
          amountPaidINR: curInv.grandTotalINR,
          paymentMode: 'UPI',
          actorTenantId: curInv.retailerTenantId,
          actorName: `Concurrent Cashier ${u + 1}`,
          paymentIdempotencyKey: sharedIdemp,
          existingPayments: postedPays
        });
        if (payTry.ok) {
          if (payTry.duplicateSkipped) duplicatePaymentsBlocked += 1;
          else {
            postedPays.push(payTry.payment);
            curInv = payTry.updatedInvoice;
          }
        }
      }
    }
  }

  const allInvariantsHeld =
    !negativeStockOccurred &&
    totalAllocatedQty + finalRemainingStockQty === input.initialStockQty &&
    versionConflictsDetected === users - 1 &&
    (allocatedOrders.length === 0 || (duplicateInvoicesBlocked === users - 1 && duplicatePaymentsBlocked === users - 1));

  return {
    simultaneousUsers: users,
    attemptedAllocations: targetOrders.length,
    succeededAllocations,
    rejectedAllocations,
    backordersCreated,
    initialStockQty: input.initialStockQty,
    totalAllocatedQty,
    finalRemainingStockQty,
    negativeStockOccurred,
    duplicateInvoicesBlocked,
    duplicatePaymentsBlocked,
    versionConflictsDetected,
    allInvariantsHeld
  };
}

export interface MultiQueryReconciler<T extends { id: string }> {
  applySnapshot: (queryKey: string, docs: readonly T[]) => T[];
  getMerged: () => T[];
  clearQuery: (queryKey: string) => T[];
}

export function createMultiQueryReconciler<T extends { id: string }>(
  sortFn?: (a: T, b: T) => number
): MultiQueryReconciler<T> {
  const buckets = new Map<string, Map<string, T>>();

  const mergeAll = (): T[] => {
    const merged = new Map<string, T>();
    for (const bucket of buckets.values()) {
      for (const [id, item] of bucket.entries()) {
        merged.set(id, item);
      }
    }
    const list = Array.from(merged.values());
    return sortFn ? list.sort(sortFn) : list;
  };

  return {
    applySnapshot: (queryKey, docs) => {
      const nextBucket = new Map<string, T>();
      for (const d of docs) {
        if (d && d.id) nextBucket.set(d.id, d);
      }
      buckets.set(queryKey, nextBucket);
      return mergeAll();
    },
    getMerged: () => mergeAll(),
    clearQuery: (queryKey) => {
      buckets.delete(queryKey);
      return mergeAll();
    }
  };
}
