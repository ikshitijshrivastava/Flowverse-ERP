import type {
  B2bBusinessConnection,
  B2bCheckoutBatch,
  B2bCheckoutBatchEntry,
  B2bCheckoutBatchLineSnapshot,
  B2bDataMode,
  B2bPriceList,
  B2bSharedOrder,
  PaymentMode
} from '../types/domain';
import { createAndSubmitB2bOrder } from './b2bOrdersFulfilmentEngine';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { generateDocumentId } from './idGenerator';

const LIVE_BATCH_KEY_PREFIX = 'distflow_b2b_checkout_batch_live_v87_';
const DEMO_BATCH_KEY_PREFIX = 'distflow_b2b_checkout_batch_demo_v87_';

const memBatches = new Map<string, B2bCheckoutBatch>();

function storageKey(mode: B2bDataMode, retailerTenantId: string): string {
  return `${mode === 'LIVE' ? LIVE_BATCH_KEY_PREFIX : DEMO_BATCH_KEY_PREFIX}${retailerTenantId}`;
}

export function loadActiveB2bCheckoutBatch(
  mode: B2bDataMode,
  retailerTenantId: string
): B2bCheckoutBatch | null {
  const key = storageKey(mode, retailerTenantId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as B2bCheckoutBatch;
        if (parsed && parsed.batchId && parsed.dataMode === mode && parsed.retailerTenantId === retailerTenantId) {
          memBatches.set(key, parsed);
          return parsed;
        }
      }
    }
  } catch {
    // Fallback to memory store
  }
  return memBatches.get(key) ?? null;
}

export function saveActiveB2bCheckoutBatch(mode: B2bDataMode, batch: B2bCheckoutBatch): void {
  const key = storageKey(mode, batch.retailerTenantId);
  memBatches.set(key, batch);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(batch));
    }
  } catch {
    // Keep in-memory copy
  }
}

export function clearActiveB2bCheckoutBatch(mode: B2bDataMode, retailerTenantId: string): void {
  const key = storageKey(mode, retailerTenantId);
  memBatches.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function computeCheckoutBatchOverallStatus(
  entries: readonly B2bCheckoutBatchEntry[]
): B2bCheckoutBatch['overallStatus'] {
  if (entries.length === 0) return 'CANCELLED';
  const activeEntries = entries.filter((e) => e.status !== 'CANCELLED');
  if (activeEntries.length === 0) return 'CANCELLED';
  const confirmedCount = activeEntries.filter((e) => e.status === 'CONFIRMED').length;
  const pendingCount = activeEntries.filter((e) => e.status === 'PENDING').length;
  const failedCount = activeEntries.filter((e) => e.status === 'FAILED_RETRYABLE' || e.status === 'FAILED_FINAL').length;
  if (confirmedCount === activeEntries.length) return 'COMPLETED_ALL';
  if (pendingCount > 0 && failedCount === 0) return 'IN_PROGRESS';
  if (confirmedCount > 0 && failedCount > 0) return 'PARTIAL_FAILURE';
  if (failedCount === activeEntries.length) return 'FAILED_ALL';
  return 'IN_PROGRESS';
}

export function classifyCheckoutCloudFailure(errorMessage: string): 'FAILED_RETRYABLE' | 'FAILED_FINAL' {
  const msg = (errorMessage || '').toLowerCase();
  if (
    msg.includes('permission') ||
    msg.includes('denied') ||
    msg.includes('suspended') ||
    msg.includes('terminated') ||
    msg.includes('invalid') ||
    msg.includes('minimum order') ||
    msg.includes('not enabled') ||
    msg.includes('credit limit')
  ) {
    return 'FAILED_FINAL';
  }
  return 'FAILED_RETRYABLE';
}

function makeBatchPoRef(distCode: string, seqIndex: number, stamp: string): string {
  const cleanCode = distCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'DIST';
  return `PO-${cleanCode}-${stamp}-${String(seqIndex + 1).padStart(2, '0')}`;
}

/**
 * Generates and persists ONE unique checkout-batch reference and all distributor-specific
 * order IDs / idempotency keys BEFORE submitting any order to the cloud.
 * If an unresolved batch already exists for the same retailer, reuses exact pre-generated IDs!
 */
export function prepareOrResumeB2bCheckoutBatch(input: {
  retailerTenantId: string;
  dataMode: B2bDataMode;
  targetGroups: Array<{
    connection: B2bBusinessConnection;
    items: B2bCheckoutBatchLineSnapshot[];
    paymentMode: PaymentMode;
    isCreditOrder: boolean;
  }>;
  existingBatch?: B2bCheckoutBatch | null;
  nowIst?: string;
}): B2bCheckoutBatch {
  const nowIst = input.nowIst || getIstDateTimeIso();
  const dateStamp = getIstDateIso().replace(/-/g, '').slice(2);
  const loaded = input.existingBatch ?? loadActiveB2bCheckoutBatch(input.dataMode, input.retailerTenantId);

  const canResume =
    loaded &&
    loaded.overallStatus !== 'COMPLETED_ALL' &&
    loaded.overallStatus !== 'CANCELLED';

  if (canResume && loaded) {
    // Reuse exact existing batch & IDs for any already-registered distributor; append newly added distributors if any
    const existingByDist = new Map(loaded.entries.map((e) => [e.distributorTenantId, e]));
    const nextEntries: B2bCheckoutBatchEntry[] = loaded.entries.map((e) => ({ ...e }));

    input.targetGroups.forEach((grp, idx) => {
      const prev = existingByDist.get(grp.connection.distributorTenantId);
      if (prev) {
        // NEVER overwrite a CONFIRMED entry; for FAILED_RETRYABLE / PENDING update snapshot only while keeping EXACT same IDs!
        if (prev.status !== 'CONFIRMED') {
          const subtotal = grp.items.reduce((s, cl) => s + cl.catalogItem.baseSellingPrice * cl.qty, 0);
          const estTax = grp.items.reduce(
            (s, cl) => s + (cl.catalogItem.baseSellingPrice * cl.qty * (cl.catalogItem.gstRate || 0)) / 100,
            0
          );
          const targetIdx = nextEntries.findIndex((e) => e.distributorTenantId === prev.distributorTenantId);
          if (targetIdx >= 0) {
            nextEntries[targetIdx] = {
              ...prev,
              paymentMode: grp.paymentMode,
              isCreditOrder: grp.isCreditOrder,
              itemsSnapshot: grp.items,
              estimatedGrandTotalINR: Math.round((subtotal + estTax) * 100) / 100
            };
          }
        }
      } else {
        const orderId = generateDocumentId('b2bord');
        const txRef = `B2B-TX-${dateStamp}-${orderId.slice(-6).toUpperCase()}`;
        const poNum = makeBatchPoRef(grp.connection.distributorBusinessName, nextEntries.length + idx, dateStamp);
        const subtotal = grp.items.reduce((s, cl) => s + cl.catalogItem.baseSellingPrice * cl.qty, 0);
        const estTax = grp.items.reduce(
          (s, cl) => s + (cl.catalogItem.baseSellingPrice * cl.qty * (cl.catalogItem.gstRate || 0)) / 100,
          0
        );
        nextEntries.push({
          distributorTenantId: grp.connection.distributorTenantId,
          distributorBusinessName: grp.connection.distributorBusinessName,
          preGeneratedOrderId: orderId,
          idempotencyKey: orderId,
          transactionRef: txRef,
          retailerPoNumber: poNum,
          estimatedGrandTotalINR: Math.round((subtotal + estTax) * 100) / 100,
          paymentTermsDays: grp.connection.terms.paymentTermsDays,
          paymentMode: grp.paymentMode,
          isCreditOrder: grp.isCreditOrder,
          itemsSnapshot: grp.items,
          status: 'PENDING',
          attemptCount: 0
        });
      }
    });

    const resumed: B2bCheckoutBatch = {
      ...loaded,
      updatedAtIst: nowIst,
      entries: nextEntries,
      overallStatus: computeCheckoutBatchOverallStatus(nextEntries)
    };
    saveActiveB2bCheckoutBatch(input.dataMode, resumed);
    return resumed;
  }

  const batchId = generateDocumentId('b2bchk');
  const batchRef = `CHK-${dateStamp}-${batchId.slice(-6).toUpperCase()}`;
  const entries: B2bCheckoutBatchEntry[] = input.targetGroups.map((grp, idx) => {
    const orderId = generateDocumentId('b2bord');
    const txRef = `B2B-TX-${dateStamp}-${orderId.slice(-6).toUpperCase()}`;
    const poNum = makeBatchPoRef(grp.connection.distributorBusinessName, idx, dateStamp);
    const subtotal = grp.items.reduce((s, cl) => s + cl.catalogItem.baseSellingPrice * cl.qty, 0);
    const estTax = grp.items.reduce(
      (s, cl) => s + (cl.catalogItem.baseSellingPrice * cl.qty * (cl.catalogItem.gstRate || 0)) / 100,
      0
    );
    return {
      distributorTenantId: grp.connection.distributorTenantId,
      distributorBusinessName: grp.connection.distributorBusinessName,
      preGeneratedOrderId: orderId,
      idempotencyKey: orderId,
      transactionRef: txRef,
      retailerPoNumber: poNum,
      estimatedGrandTotalINR: Math.round((subtotal + estTax) * 100) / 100,
      paymentTermsDays: grp.connection.terms.paymentTermsDays,
      paymentMode: grp.paymentMode,
      isCreditOrder: grp.isCreditOrder,
      itemsSnapshot: grp.items,
      status: 'PENDING',
      attemptCount: 0
    };
  });

  const freshBatch: B2bCheckoutBatch = {
    batchId,
    batchRef,
    retailerTenantId: input.retailerTenantId,
    dataMode: input.dataMode,
    createdAtIst: nowIst,
    updatedAtIst: nowIst,
    entries,
    overallStatus: computeCheckoutBatchOverallStatus(entries)
  };
  // Persist BEFORE submitting ANY order to cloud!
  saveActiveB2bCheckoutBatch(input.dataMode, freshBatch);
  return freshBatch;
}

export interface B2bCheckoutCloudSubmitResult {
  ok: boolean;
  duplicateAlreadyProcessed?: boolean;
  error?: string;
}

/**
 * Executes or retries a durable multi-distributor checkout batch.
 * - Never recreates a CONFIRMED order.
 * - Persists every distributor's status independently immediately after each attempt.
 * - Reuses exact preGeneratedOrderId & idempotencyKey on every retry.
 */
export async function executeDurableB2bCheckoutBatch(input: {
  batch: B2bCheckoutBatch;
  connections: readonly B2bBusinessConnection[];
  priceLists: readonly B2bPriceList[];
  existingOrders: readonly B2bSharedOrder[];
  createdByUid: string;
  createdByName: string;
  onlyDistributorId?: string;
  submitOrderToCloud?: (order: B2bSharedOrder) => Promise<B2bCheckoutCloudSubmitResult>;
  onProgress?: (updatedBatch: B2bCheckoutBatch) => void;
}): Promise<{
  batch: B2bCheckoutBatch;
  confirmedOrders: B2bSharedOrder[];
  confirmedDistributorIds: string[];
  unresolvedDistributorIds: string[];
}> {
  let workingEntries = input.batch.entries.map((e) => ({ ...e }));
  let runningOrders = [...input.existingOrders];
  const newlyConfirmedOrders: B2bSharedOrder[] = [];

  for (let idx = 0; idx < workingEntries.length; idx++) {
    const entry = workingEntries[idx];
    if (input.onlyDistributorId && entry.distributorTenantId !== input.onlyDistributorId) continue;
    // STRICT IDEMPOTENCY: Never recreate or re-submit CONFIRMED, FAILED_FINAL, or CANCELLED orders!
    if (entry.status === 'CONFIRMED' || entry.status === 'CANCELLED') continue;
    if (entry.status === 'FAILED_FINAL' && !input.onlyDistributorId) continue;

    const conn = input.connections.find((c) => c.distributorTenantId === entry.distributorTenantId);
    if (!conn || conn.status !== 'ACTIVE') {
      workingEntries[idx] = {
        ...entry,
        status: 'FAILED_FINAL',
        attemptCount: entry.attemptCount + 1,
        lastError: conn
          ? `Connection with ${entry.distributorBusinessName} is ${conn.status}.`
          : `Active distributor connection not found for ${entry.distributorBusinessName}.`
      };
      const snap: B2bCheckoutBatch = {
        ...input.batch,
        updatedAtIst: getIstDateTimeIso(),
        entries: workingEntries,
        overallStatus: computeCheckoutBatchOverallStatus(workingEntries)
      };
      saveActiveB2bCheckoutBatch(input.batch.dataMode, snap);
      input.onProgress?.(snap);
      continue;
    }

    const built = entry.orderSnapshot
      ? { ok: true as const, order: entry.orderSnapshot }
      : createAndSubmitB2bOrder({
          connection: conn,
          items: entry.itemsSnapshot,
          priceLists: input.priceLists,
          paymentMode: entry.paymentMode,
          isCreditOrder: entry.isCreditOrder,
          idempotencyKey: entry.preGeneratedOrderId,
          preGeneratedTransactionRef: entry.transactionRef,
          preGeneratedPoNumber: entry.retailerPoNumber,
          existingOrders: runningOrders,
          createdByUid: input.createdByUid,
          createdByName: input.createdByName
        });

    if (!built.ok) {
      workingEntries[idx] = {
        ...entry,
        status: 'FAILED_FINAL',
        attemptCount: entry.attemptCount + 1,
        lastError: built.error
      };
      const snap: B2bCheckoutBatch = {
        ...input.batch,
        updatedAtIst: getIstDateTimeIso(),
        entries: workingEntries,
        overallStatus: computeCheckoutBatchOverallStatus(workingEntries)
      };
      saveActiveB2bCheckoutBatch(input.batch.dataMode, snap);
      input.onProgress?.(snap);
      continue;
    }

    const deterministicOrder: B2bSharedOrder = {
      ...built.order,
      id: entry.preGeneratedOrderId,
      idempotencyKey: entry.idempotencyKey,
      transactionRef: entry.transactionRef,
      retailerPoNumber: entry.retailerPoNumber
    };

    if (input.batch.dataMode === 'LIVE') {
      const submitFn = input.submitOrderToCloud;
      if (!submitFn) {
        workingEntries[idx] = {
          ...entry,
          orderSnapshot: deterministicOrder,
          status: 'FAILED_RETRYABLE',
          attemptCount: entry.attemptCount + 1,
          lastError: 'Live cloud submit handler unavailable — retry when online.'
        };
      } else {
        let cloudRes: B2bCheckoutCloudSubmitResult;
        try {
          cloudRes = await submitFn(deterministicOrder);
        } catch (err: unknown) {
          cloudRes = {
            ok: false,
            error: err instanceof Error ? err.message : 'Network timeout while confirming order in cloud.'
          };
        }

        if (cloudRes.ok) {
          const confirmedOrder: B2bSharedOrder = {
            ...deterministicOrder,
            cloudSyncStatus: 'CLOUD_SYNCHRONISED'
          };
          workingEntries[idx] = {
            ...entry,
            orderSnapshot: confirmedOrder,
            estimatedGrandTotalINR: confirmedOrder.grandTotalINR,
            status: 'CONFIRMED',
            attemptCount: entry.attemptCount + 1,
            lastError: undefined,
            confirmedAtIst: getIstDateTimeIso(),
            cloudOutcome: cloudRes.duplicateAlreadyProcessed ? 'DUPLICATE_ALREADY_PROCESSED' : 'CREATED'
          };
          runningOrders = [confirmedOrder, ...runningOrders.filter((o) => o.id !== confirmedOrder.id)];
          newlyConfirmedOrders.push(confirmedOrder);
        } else {
          const failState = classifyCheckoutCloudFailure(cloudRes.error || '');
          workingEntries[idx] = {
            ...entry,
            orderSnapshot: deterministicOrder,
            estimatedGrandTotalINR: deterministicOrder.grandTotalINR,
            status: failState,
            attemptCount: entry.attemptCount + 1,
            lastError: cloudRes.error || 'Could not confirm order in cloud — safe to retry.'
          };
        }
      }
    } else {
      workingEntries[idx] = {
        ...entry,
        orderSnapshot: deterministicOrder,
        estimatedGrandTotalINR: deterministicOrder.grandTotalINR,
        status: 'CONFIRMED',
        attemptCount: entry.attemptCount + 1,
        lastError: undefined,
        confirmedAtIst: getIstDateTimeIso(),
        cloudOutcome: 'DEMO_SAVED'
      };
      runningOrders = [deterministicOrder, ...runningOrders.filter((o) => o.id !== deterministicOrder.id)];
      newlyConfirmedOrders.push(deterministicOrder);
    }

    // Persist immediately after EVERY distributor attempt so app close / crash recovers exact state!
    const snap: B2bCheckoutBatch = {
      ...input.batch,
      updatedAtIst: getIstDateTimeIso(),
      entries: workingEntries,
      overallStatus: computeCheckoutBatchOverallStatus(workingEntries)
    };
    saveActiveB2bCheckoutBatch(input.batch.dataMode, snap);
    input.onProgress?.(snap);
  }

  const finalBatch: B2bCheckoutBatch = {
    ...input.batch,
    updatedAtIst: getIstDateTimeIso(),
    entries: workingEntries,
    overallStatus: computeCheckoutBatchOverallStatus(workingEntries)
  };
  saveActiveB2bCheckoutBatch(input.batch.dataMode, finalBatch);

  const confirmedDistributorIds = finalBatch.entries
    .filter((e) => e.status === 'CONFIRMED')
    .map((e) => e.distributorTenantId);
  const unresolvedDistributorIds = finalBatch.entries
    .filter((e) => e.status === 'PENDING' || e.status === 'FAILED_RETRYABLE' || e.status === 'FAILED_FINAL')
    .map((e) => e.distributorTenantId);

  return {
    batch: finalBatch,
    confirmedOrders: newlyConfirmedOrders,
    confirmedDistributorIds,
    unresolvedDistributorIds
  };
}

export function cancelCheckoutBatchEntry(
  batch: B2bCheckoutBatch,
  distributorTenantId: string
): B2bCheckoutBatch {
  const nextEntries = batch.entries.map((e) =>
    e.distributorTenantId === distributorTenantId && e.status !== 'CONFIRMED'
      ? { ...e, status: 'CANCELLED' as const, lastError: undefined }
      : e
  );
  const next: B2bCheckoutBatch = {
    ...batch,
    updatedAtIst: getIstDateTimeIso(),
    entries: nextEntries,
    overallStatus: computeCheckoutBatchOverallStatus(nextEntries)
  };
  saveActiveB2bCheckoutBatch(batch.dataMode, next);
  return next;
}

/**
 * Synchronous execution path strictly for DEMO_SANDBOX (practice mode — zero cloud writes).
 * Guarantees instant deterministic persistence without breaking LIVE async cloud confirmation.
 */
export function executeDemoB2bCheckoutBatchSync(input: {
  batch: B2bCheckoutBatch;
  connections: readonly B2bBusinessConnection[];
  priceLists: readonly B2bPriceList[];
  existingOrders: readonly B2bSharedOrder[];
  createdByUid: string;
  createdByName: string;
  onlyDistributorId?: string;
}): {
  batch: B2bCheckoutBatch;
  confirmedOrders: B2bSharedOrder[];
  confirmedDistributorIds: string[];
  unresolvedDistributorIds: string[];
} {
  if (input.batch.dataMode !== 'DEMO_SANDBOX') {
    throw new Error('executeDemoB2bCheckoutBatchSync may only be used in DEMO_SANDBOX mode.');
  }
  const workingEntries = input.batch.entries.map((e) => ({ ...e }));
  let runningOrders = [...input.existingOrders];
  const newlyConfirmedOrders: B2bSharedOrder[] = [];

  for (let idx = 0; idx < workingEntries.length; idx++) {
    const entry = workingEntries[idx];
    if (input.onlyDistributorId && entry.distributorTenantId !== input.onlyDistributorId) continue;
    if (entry.status === 'CONFIRMED' || entry.status === 'CANCELLED') continue;
    if (entry.status === 'FAILED_FINAL' && !input.onlyDistributorId) continue;

    const conn = input.connections.find((c) => c.distributorTenantId === entry.distributorTenantId);
    if (!conn || conn.status !== 'ACTIVE') {
      workingEntries[idx] = {
        ...entry,
        status: 'FAILED_FINAL',
        attemptCount: entry.attemptCount + 1,
        lastError: conn
          ? `Connection with ${entry.distributorBusinessName} is ${conn.status}.`
          : `Active distributor connection not found for ${entry.distributorBusinessName}.`
      };
      continue;
    }

    const built = entry.orderSnapshot
      ? { ok: true as const, order: entry.orderSnapshot }
      : createAndSubmitB2bOrder({
          connection: conn,
          items: entry.itemsSnapshot,
          priceLists: input.priceLists,
          paymentMode: entry.paymentMode,
          isCreditOrder: entry.isCreditOrder,
          idempotencyKey: entry.preGeneratedOrderId,
          preGeneratedTransactionRef: entry.transactionRef,
          preGeneratedPoNumber: entry.retailerPoNumber,
          existingOrders: runningOrders,
          createdByUid: input.createdByUid,
          createdByName: input.createdByName
        });

    if (!built.ok) {
      workingEntries[idx] = {
        ...entry,
        status: 'FAILED_FINAL',
        attemptCount: entry.attemptCount + 1,
        lastError: built.error
      };
      continue;
    }

    const deterministicOrder: B2bSharedOrder = {
      ...built.order,
      id: entry.preGeneratedOrderId,
      idempotencyKey: entry.idempotencyKey,
      transactionRef: entry.transactionRef,
      retailerPoNumber: entry.retailerPoNumber
    };
    workingEntries[idx] = {
      ...entry,
      orderSnapshot: deterministicOrder,
      estimatedGrandTotalINR: deterministicOrder.grandTotalINR,
      status: 'CONFIRMED',
      attemptCount: entry.attemptCount + 1,
      lastError: undefined,
      confirmedAtIst: getIstDateTimeIso(),
      cloudOutcome: 'DEMO_SAVED'
    };
    runningOrders = [deterministicOrder, ...runningOrders.filter((o) => o.id !== deterministicOrder.id)];
    newlyConfirmedOrders.push(deterministicOrder);
  }

  const finalBatch: B2bCheckoutBatch = {
    ...input.batch,
    updatedAtIst: getIstDateTimeIso(),
    entries: workingEntries,
    overallStatus: computeCheckoutBatchOverallStatus(workingEntries)
  };
  saveActiveB2bCheckoutBatch(input.batch.dataMode, finalBatch);

  return {
    batch: finalBatch,
    confirmedOrders: newlyConfirmedOrders,
    confirmedDistributorIds: finalBatch.entries.filter((e) => e.status === 'CONFIRMED').map((e) => e.distributorTenantId),
    unresolvedDistributorIds: finalBatch.entries
      .filter((e) => e.status === 'PENDING' || e.status === 'FAILED_RETRYABLE' || e.status === 'FAILED_FINAL')
      .map((e) => e.distributorTenantId)
  };
}
