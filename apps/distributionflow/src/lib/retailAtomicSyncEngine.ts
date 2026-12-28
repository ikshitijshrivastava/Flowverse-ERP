import type {
  JournalEntry,
  ProductSKU,
  RetailAtomicSyncBundle,
  RetailBill,
  RetailConsolidatedStockMovementDoc,
  RetailTill,
  RetailTillCheckpoint
} from '../types/domain';
import { addMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';

export const SYNC_BATCH_SIZE = 20;
export const TILL_CHECKPOINT_INTERVAL = 10;
export const BASE_BACKOFF_MS = 2_000;
export const MAX_BACKOFF_MS = 300_000;

export function sanitizeFirestoreDocId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 110);
}

export function acceptOfflineBillAgainstDayCloseLocks(input: {
  bill: RetailBill;
  lockedDayCloseDates: ReadonlySet<string> | readonly string[];
  actorName?: string;
  actorUid?: string;
}): {
  bill: RetailBill;
  rolledToNextOpenDay: boolean;
  originalDate: string;
  acceptedDate: string;
} {
  const lockedSet =
    input.lockedDayCloseDates instanceof Set
      ? input.lockedDayCloseDates
      : new Set(input.lockedDayCloseDates);

  const origDate = input.bill.billDate;
  if (!lockedSet.has(origDate)) {
    return { bill: input.bill, rolledToNextOpenDay: false, originalDate: origDate, acceptedDate: origDate };
  }

  let candidate = addDaysIst(origDate, 1);
  let guard = 0;
  while (lockedSet.has(candidate) && guard < 31) {
    candidate = addDaysIst(candidate, 1);
    guard += 1;
  }

  const reason = `Offline bill from closed day ${origDate} accepted into next open day ${candidate}`;
  const updatedBill: RetailBill = {
    ...input.bill,
    billDate: candidate,
    originalOfflineBillDate: origDate,
    rolledFromClosedDay: true,
    exceptionOverride: {
      exceptionId: `exc_cdlb_${sanitizeFirestoreDocId(input.bill.idempotencyKey)}`,
      type: 'CLOSED_DAY_LATE_BILL',
      reason,
      status: 'APPROVED',
      requestedBy: input.actorName || input.bill.cashierName || 'Owner',
      requestedByUid: input.actorUid || input.bill.cashierUid || 'owner',
      approvedBy: input.actorName || input.bill.cashierName || 'Owner',
      approvedByUid: input.actorUid || input.bill.cashierUid || 'owner',
      createdAt: getIstDateTimeIso()
    }
  };

  return { bill: updatedBill, rolledToNextOpenDay: true, originalDate: origDate, acceptedDate: candidate };
}

export function buildAtomicBillSyncBundle(input: {
  bill: RetailBill;
  till: RetailTill;
  billSeq: number;
  productsById?: Map<string, ProductSKU>;
  isShiftClose?: boolean;
  cumulativeTillBillsSynced?: number;
  cumulativeTillSalesSyncedINR?: number;
  lockedDayCloseDates?: ReadonlySet<string> | readonly string[];
}): RetailAtomicSyncBundle {
  const dayChecked = input.lockedDayCloseDates
    ? acceptOfflineBillAgainstDayCloseLocks({
        bill: input.bill,
        lockedDayCloseDates: input.lockedDayCloseDates
      }).bill
    : input.bill;

  const docKey = sanitizeFirestoreDocId(dayChecked.idempotencyKey);
  const nowIst = getIstDateTimeIso();

  const stockLines = dayChecked.lines.map((ln) => {
    const sku = input.productsById?.get(ln.skuId);
    const unitCost = roundMoney(sku?.purchasePrice ?? 0);
    return {
      skuId: ln.skuId,
      skuName: ln.skuName,
      batchId: `shop-${dayChecked.outletId}-${ln.skuId}`,
      quantityDelta: -Math.abs(ln.qty),
      unitCostINR: unitCost
    };
  });
  const totalQtyDelta = roundMoney(stockLines.reduce((s, l) => s + l.quantityDelta, 0));

  const stockBatchDoc: RetailConsolidatedStockMovementDoc = {
    id: `${docKey}_stk`,
    idempotencyKey: dayChecked.idempotencyKey,
    billId: dayChecked.id,
    billNumber: dayChecked.billNumber,
    outletId: dayChecked.outletId,
    tillId: dayChecked.tillId,
    date: dayChecked.billDate,
    type: 'SALES_OUT',
    lines: stockLines,
    totalQtyDelta,
    createdBy: dayChecked.cashierName,
    createdAt: dayChecked.createdAt || nowIst
  };

  const grandTotal = roundMoney(dayChecked.grandTotal);
  const totalTax = roundMoney(sumMoney([dayChecked.totalCgst, dayChecked.totalSgst, dayChecked.totalIgst]));
  const salesRevenue = roundMoney(Math.max(0, subMoney(grandTotal, totalTax)));

  const debitAccCode: JournalEntry['lines'][number]['accountCode'] =
    dayChecked.paymentMode === 'CASH' ? '1000' : '1010';
  const debitAccName =
    dayChecked.paymentMode === 'CASH'
      ? 'Cash in Hand (Counter Till)'
      : 'Bank & UPI / Card Clearing';

  const jLines: JournalEntry['lines'] = [];
  if (grandTotal > 0) {
    jLines.push({ accountCode: debitAccCode, accountName: debitAccName, accountType: 'ASSET', debit: grandTotal, credit: 0 });
  }
  if (salesRevenue > 0) {
    jLines.push({ accountCode: '4000', accountName: 'Retail Counter Sales', accountType: 'REVENUE', debit: 0, credit: salesRevenue });
  }
  if (totalTax > 0) {
    jLines.push({ accountCode: '2100', accountName: 'Output GST Payable', accountType: 'LIABILITY', debit: 0, credit: totalTax });
  }
  if (jLines.length === 0) {
    jLines.push(
      { accountCode: '1000', accountName: 'Cash in Hand', accountType: 'ASSET', debit: 0, credit: 0 },
      { accountCode: '4000', accountName: 'Retail Counter Sales', accountType: 'REVENUE', debit: 0, credit: 0 }
    );
  }

  const journalEntry: JournalEntry = {
    id: `${docKey}_jv`,
    voucherNumber: dayChecked.billNumber,
    date: dayChecked.billDate,
    sourceType: 'GST_INVOICE',
    sourceId: dayChecked.id,
    narration: `RetailFlow POS ${dayChecked.billNumber} (${dayChecked.paymentMode}, Till ${input.till.seriesPrefix})`,
    lines: jLines,
    totalDebit: grandTotal,
    totalCredit: grandTotal,
    createdBy: dayChecked.cashierName
  };

  const shouldCheckpoint =
    Boolean(input.isShiftClose) || (input.billSeq > 0 && input.billSeq % TILL_CHECKPOINT_INTERVAL === 0);

  const checkpointDoc: RetailTillCheckpoint | undefined = shouldCheckpoint
    ? {
        id: input.till.id,
        tillId: input.till.id,
        outletId: input.till.outletId,
        seriesPrefix: input.till.seriesPrefix,
        deviceFingerprint: input.till.deviceFingerprint,
        lastBillSeq: input.billSeq,
        lastBillNumber: dayChecked.billNumber,
        lastBillDate: dayChecked.billDate,
        totalBillsSynced: input.cumulativeTillBillsSynced ?? input.billSeq,
        totalSalesSyncedINR: roundMoney(input.cumulativeTillSalesSyncedINR ?? grandTotal),
        reason: input.isShiftClose ? 'SHIFT_CLOSE' : 'EVERY_10_BILLS',
        updatedBy: dayChecked.cashierName,
        updatedAt: nowIst
      }
    : undefined;

  return {
    idempotencyKey: dayChecked.idempotencyKey,
    tillId: input.till.id,
    outletId: dayChecked.outletId,
    billSeq: input.billSeq,
    billDocId: docKey,
    bill: { ...dayChecked, syncStatus: 'LOCAL_ONLY' },
    stockBatchDocId: stockBatchDoc.id,
    stockBatchDoc,
    journalDocId: journalEntry.id,
    journalEntry,
    ...(checkpointDoc ? { checkpointDoc } : {}),
    status: 'LOCAL_ONLY',
    attempts: 0,
    nextRetryAtMs: 0,
    createdAt: dayChecked.createdAt || nowIst
  };
}

export interface AtomicWriteOp {
  collection: 'retail_bills' | 'retail_stock_batches' | 'retail_journals' | 'retail_till_checkpoints' | 'retail_audit_logs';
  docId: string;
  data: Record<string, unknown>;
  merge?: boolean;
}

export function bundleToAtomicWrites(bundle: RetailAtomicSyncBundle): AtomicWriteOp[] {
  const ops: AtomicWriteOp[] = [
    {
      collection: 'retail_bills',
      docId: bundle.billDocId,
      data: { ...bundle.bill, syncStatus: 'SYNCED' } as unknown as Record<string, unknown>
    },
    {
      collection: 'retail_stock_batches',
      docId: bundle.stockBatchDocId,
      data: bundle.stockBatchDoc as unknown as Record<string, unknown>
    },
    {
      collection: 'retail_journals',
      docId: bundle.journalDocId,
      data: bundle.journalEntry as unknown as Record<string, unknown>
    }
  ];

  if (bundle.checkpointDoc) {
    ops.push({
      collection: 'retail_till_checkpoints',
      docId: bundle.checkpointDoc.id,
      data: bundle.checkpointDoc as unknown as Record<string, unknown>,
      merge: true
    });
  }

  return ops;
}

export function recoverInterruptedSyncOnBoot(
  bundles: RetailAtomicSyncBundle[]
): { recoveredBundles: RetailAtomicSyncBundle[]; recoveredCount: number } {
  let recoveredCount = 0;
  const recoveredBundles = bundles.map((b) => {
    if (b.status === 'SYNCING') {
      recoveredCount += 1;
      return {
        ...b,
        status: 'LOCAL_ONLY' as const,
        nextRetryAtMs: 0,
        bill: { ...b.bill, syncStatus: 'LOCAL_ONLY' as const }
      };
    }
    return b;
  });
  return { recoveredBundles, recoveredCount };
}

export function orderSyncQueueDeterministic(bundles: RetailAtomicSyncBundle[]): RetailAtomicSyncBundle[] {
  return [...bundles].sort(
    (a, b) => a.tillId.localeCompare(b.tillId) || a.billSeq - b.billSeq
  );
}

export function computeBackoffDelayMs(attemptNumber: number): number {
  const exp = Math.max(0, Math.min(10, attemptNumber - 1));
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, exp));
}

export async function runRetailAtomicSyncCycle(input: {
  bundles: RetailAtomicSyncBundle[];
  isOnline: boolean;
  commitAtomicBatch: (ops: AtomicWriteOp[], bundle: RetailAtomicSyncBundle) => Promise<{ ok: boolean; alreadyExists?: boolean; error?: string }>;
  batchSize?: number;
  forceRetryNow?: boolean;
  nowMs?: number;
  onBundleStateChange?: (updated: RetailAtomicSyncBundle) => Promise<void> | void;
}): Promise<{
  updatedBundles: RetailAtomicSyncBundle[];
  attemptedCount: number;
  syncedCount: number;
  failedCount: number;
  remainingPendingCount: number;
}> {
  const nowMs = input.nowMs ?? Date.now();
  const ordered = orderSyncQueueDeterministic(input.bundles);

  if (!input.isOnline) {
    const remaining = ordered.filter((b) => b.status !== 'SYNCED').length;
    return { updatedBundles: ordered, attemptedCount: 0, syncedCount: 0, failedCount: 0, remainingPendingCount: remaining };
  }

  const limit = Math.max(1, Math.min(SYNC_BATCH_SIZE, input.batchSize ?? SYNC_BATCH_SIZE));
  const due = ordered
    .filter((b) => {
      if (b.status === 'SYNCED' || b.status === 'SYNCING') return false;
      if (input.forceRetryNow) return true;
      return b.nextRetryAtMs <= nowMs;
    })
    .slice(0, limit);

  const byKey = new Map(ordered.map((b) => [b.idempotencyKey, b]));
  const failedTillsInCycle = new Set<string>();
  let syncedCount = 0;
  let failedCount = 0;
  let attemptedCount = 0;

  for (const item of due) {
    if (failedTillsInCycle.has(item.tillId)) continue;
    attemptedCount += 1;
    const syncingState: RetailAtomicSyncBundle = {
      ...item,
      status: 'SYNCING',
      bill: { ...item.bill, syncStatus: 'SYNCING' }
    };
    byKey.set(item.idempotencyKey, syncingState);
    await input.onBundleStateChange?.(syncingState);

    const ops = bundleToAtomicWrites(item);
    let result: { ok: boolean; alreadyExists?: boolean; error?: string };
    try {
      result = await input.commitAtomicBatch(ops, item);
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : 'Network error during atomic sync' };
    }

    if (result.ok || result.alreadyExists) {
      const syncedAt = getIstDateTimeIso();
      const doneState: RetailAtomicSyncBundle = {
        ...item,
        status: 'SYNCED',
        syncedAt,
        lastError: undefined,
        bill: { ...item.bill, syncStatus: 'SYNCED', syncedAt, syncError: undefined }
      };
      byKey.set(item.idempotencyKey, doneState);
      await input.onBundleStateChange?.(doneState);
      syncedCount += 1;
    } else {
      const nextAttempts = item.attempts + 1;
      const delay = computeBackoffDelayMs(nextAttempts);
      const nextRetryAtMs = nowMs + delay;
      const errMsg = result.error || 'Sync failed — will retry automatically';
      const failedState: RetailAtomicSyncBundle = {
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAtMs,
        lastError: errMsg,
        bill: {
          ...item.bill,
          syncStatus: 'SYNC_ERROR',
          syncError: errMsg,
          syncAttempts: nextAttempts,
          nextSyncRetryAtMs: nextRetryAtMs
        }
      };
      byKey.set(item.idempotencyKey, failedState);
      await input.onBundleStateChange?.(failedState);
      failedTillsInCycle.add(item.tillId);
      failedCount += 1;
    }
  }

  const finalList = orderSyncQueueDeterministic(Array.from(byKey.values()));
  const remainingPendingCount = finalList.filter((b) => b.status !== 'SYNCED').length;

  return {
    updatedBundles: finalList,
    attemptedCount,
    syncedCount,
    failedCount,
    remainingPendingCount
  };
}

export function reconcileSyncedBundlesTotals(bundles: RetailAtomicSyncBundle[]): {
  totalBills: number;
  uniqueBillNumbers: number;
  grandTotalSalesINR: number;
  totalJournalDebitINR: number;
  totalJournalCreditINR: number;
  totalStockUnitsDeducted: number;
  salesByDateINR: Record<string, number>;
  salesByTillINR: Record<string, number>;
  rolledClosedDayBillsCount: number;
} {
  const billNums = new Set<string>();
  let grandTotalSalesINR = 0;
  let totalJournalDebitINR = 0;
  let totalJournalCreditINR = 0;
  let totalStockUnitsDeducted = 0;
  const salesByDateINR: Record<string, number> = {};
  const salesByTillINR: Record<string, number> = {};
  let rolledClosedDayBillsCount = 0;

  for (const b of bundles) {
    billNums.add(b.bill.billNumber);
    grandTotalSalesINR = addMoney(grandTotalSalesINR, b.bill.grandTotal);
    totalJournalDebitINR = addMoney(totalJournalDebitINR, b.journalEntry.totalDebit);
    totalJournalCreditINR = addMoney(totalJournalCreditINR, b.journalEntry.totalCredit);
    totalStockUnitsDeducted = roundMoney(totalStockUnitsDeducted + Math.abs(b.stockBatchDoc.totalQtyDelta));
    salesByDateINR[b.bill.billDate] = addMoney(salesByDateINR[b.bill.billDate] ?? 0, b.bill.grandTotal);
    salesByTillINR[b.tillId] = addMoney(salesByTillINR[b.tillId] ?? 0, b.bill.grandTotal);
    if (b.bill.rolledFromClosedDay) rolledClosedDayBillsCount += 1;
  }

  return {
    totalBills: bundles.length,
    uniqueBillNumbers: billNums.size,
    grandTotalSalesINR,
    totalJournalDebitINR,
    totalJournalCreditINR,
    totalStockUnitsDeducted,
    salesByDateINR,
    salesByTillINR,
    rolledClosedDayBillsCount
  };
}

export function buildShiftCloseCheckpoint(input: {
  till: RetailTill;
  lastBillNumber: string;
  totalBillsSynced: number;
  totalSalesSyncedINR: number;
  updatedBy: string;
  dateIso?: string;
}): RetailTillCheckpoint {
  return {
    id: input.till.id,
    tillId: input.till.id,
    outletId: input.till.outletId,
    seriesPrefix: input.till.seriesPrefix,
    deviceFingerprint: input.till.deviceFingerprint,
    lastBillSeq: input.till.lastBillSeq,
    lastBillNumber: input.lastBillNumber,
    lastBillDate: input.dateIso ?? getIstDateIso(),
    totalBillsSynced: input.totalBillsSynced,
    totalSalesSyncedINR: roundMoney(input.totalSalesSyncedINR),
    reason: 'SHIFT_CLOSE',
    updatedBy: input.updatedBy,
    updatedAt: getIstDateTimeIso()
  };
}
