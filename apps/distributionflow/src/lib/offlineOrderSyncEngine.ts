import {
  InventoryBatch,
  OfflineOrderItem,
  ProductSKU,
  Retailer,
  SalesOrder
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { allocateStockFEFO } from './fefoEngine';
import { mulMoney } from './moneyMath';
import { getIstDateIso } from './istDate';

/**
 * Generates a collision-resistant unique idempotency ID for an offline order.
 * Stored on both the local queue item and the resulting SalesOrder so retries never duplicate orders.
 */
export function generateOfflineOrderIdempotencyId(userUid: string): string {
  const uidPart = (userUid || 'usr').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'usr';
  const tsPart = Date.now().toString(36);
  let randPart = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      randPart = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
    }
  } catch {
    // Fallback below
  }
  if (!randPart) {
    randPart = generateDocumentId('off').slice(4, 16);
  }
  return `off-${uidPart}-${tsPart}-${randPart}`;
}

export function getOfflineOrderIdempotencyId(item: OfflineOrderItem): string {
  return (item.idempotencyId && item.idempotencyId.trim()) || item.id;
}

export function buildDeterministicOfflineSalesOrderId(idempotencyId: string): string {
  const safe = idempotencyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `so-off-${safe}`;
}

export function createReliableOfflineOrder(input: {
  retailer: Retailer;
  sku: ProductSKU;
  qty: number;
  warehouseId: string;
  userUid: string;
  idempotencyId?: string;
  createdAt?: string;
}): OfflineOrderItem {
  const cleanQty = Math.max(1, Math.floor(input.qty));
  const idempotencyId = input.idempotencyId?.trim() || generateOfflineOrderIdempotencyId(input.userUid);
  return {
    id: idempotencyId,
    idempotencyId,
    retailerId: input.retailer.id,
    retailerName: input.retailer.name,
    skuId: input.sku.id,
    skuName: input.sku.name,
    warehouseId: input.warehouseId,
    qty: cleanQty,
    estimatedTotal: mulMoney(input.sku.sellingPrice, cleanQty),
    createdAt: input.createdAt ?? new Date().toISOString(),
    synced: false,
    syncStatus: 'PENDING'
  };
}

/**
 * Enqueues an offline order with strict deduplication on BOTH `id` and `idempotencyId`.
 */
export function enqueueOfflineOrderIdempotent(
  queue: OfflineOrderItem[],
  item: OfflineOrderItem
): { queue: OfflineOrderItem[]; added: boolean } {
  const key = getOfflineOrderIdempotencyId(item);
  const exists = queue.some(
    (q) => q.id === item.id || getOfflineOrderIdempotencyId(q) === key
  );
  if (exists) {
    return { queue, added: false };
  }
  const normalized: OfflineOrderItem = {
    ...item,
    idempotencyId: key,
    syncStatus: item.synced ? 'SYNCED' : (item.syncStatus ?? 'PENDING')
  };
  return { queue: [normalized, ...queue], added: true };
}

export function getEffectiveSyncStatus(item: OfflineOrderItem): 'PENDING' | 'SYNCED' | 'CONFLICT' {
  if (item.syncStatus) return item.syncStatus;
  return item.synced ? 'SYNCED' : 'PENDING';
}

export interface OfflineQueueCounts {
  pendingCount: number;
  conflictCount: number;
  syncedCount: number;
  unsyncedTotal: number;
}

export function countOfflineOrderQueue(queue: OfflineOrderItem[]): OfflineQueueCounts {
  let pendingCount = 0;
  let conflictCount = 0;
  let syncedCount = 0;
  for (const item of queue) {
    const st = getEffectiveSyncStatus(item);
    if (st === 'SYNCED') syncedCount += 1;
    else if (st === 'CONFLICT') conflictCount += 1;
    else pendingCount += 1;
  }
  return {
    pendingCount,
    conflictCount,
    syncedCount,
    unsyncedTotal: pendingCount + conflictCount
  };
}

export interface OfflineOrderSyncInput {
  queue: OfflineOrderItem[];
  batches: InventoryBatch[];
  products: ProductSKU[];
  retailers: Retailer[];
  existingSalesOrders: SalesOrder[];
  defaultWarehouseId: string;
  actorName: string;
  includeConflicts?: boolean;
  referenceDate?: string;
}

export interface OfflineOrderSyncResult {
  updatedQueue: OfflineOrderItem[];
  createdSalesOrders: SalesOrder[];
  syncedCount: number;
  conflictCount: number;
  skippedDuplicateCount: number;
}

/**
 * Synchronises pending offline orders when connectivity returns:
 * 1. Enforces idempotency against existing SalesOrders (never submits the same offline order twice).
 * 2. Re-checks live non-expired FEFO warehouse stock at sync time (sequentially across queued orders).
 * 3. Moves conflicting orders (insufficient stock / missing SKU / missing retailer) into CONFLICT ("Needs Attention").
 */
export function syncOfflineOrdersWithStockCheck(
  input: OfflineOrderSyncInput
): OfflineOrderSyncResult {
  const {
    queue,
    batches,
    products,
    retailers,
    existingSalesOrders,
    defaultWarehouseId,
    actorName,
    includeConflicts = false,
    referenceDate = getIstDateIso()
  } = input;

  const nowIso = new Date().toISOString();
  const existingByIdem = new Map<string, SalesOrder>();
  for (const so of existingSalesOrders) {
    if (so.idempotencyId) existingByIdem.set(so.idempotencyId, so);
    existingByIdem.set(so.id, so);
  }

  // Clone live batches so multiple pending orders for the same SKU reserve stock sequentially
  let workingBatches = batches.map((b) => ({ ...b }));
  const createdSalesOrders: SalesOrder[] = [];
  let syncedCount = 0;
  let conflictCount = 0;
  let skippedDuplicateCount = 0;

  // Queue is stored newest-first for UI; reverse first so equal-millisecond timestamps preserve true FIFO insertion order
  const chronologicalIds = [...queue]
    .reverse()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((q) => q.id);

  const resultMap = new Map<string, OfflineOrderItem>();

  for (const id of chronologicalIds) {
    const item = queue.find((q) => q.id === id);
    if (!item) continue;

    const status = getEffectiveSyncStatus(item);
    if (status === 'SYNCED') {
      resultMap.set(item.id, { ...item, synced: true, syncStatus: 'SYNCED' });
      continue;
    }
    if (status === 'CONFLICT' && !includeConflicts) {
      resultMap.set(item.id, item);
      continue;
    }

    const idemId = getOfflineOrderIdempotencyId(item);
    const deterministicSoId = buildDeterministicOfflineSalesOrderId(idemId);

    // 1. Idempotency check: if already submitted earlier, mark SYNCED without duplicating!
    const existingSo = existingByIdem.get(idemId) ?? existingByIdem.get(deterministicSoId);
    if (existingSo) {
      skippedDuplicateCount += 1;
      resultMap.set(item.id, {
        ...item,
        idempotencyId: idemId,
        synced: true,
        syncStatus: 'SYNCED',
        conflictReason: undefined,
        availableQtyAtSync: undefined,
        syncedSalesOrderId: existingSo.id,
        syncedAt: item.syncedAt ?? nowIso,
        lastAttemptAt: nowIso
      });
      continue;
    }

    // 2. Validate Retailer & Product SKU still exist
    const retailer = retailers.find((r) => r.id === item.retailerId);
    if (!retailer) {
      conflictCount += 1;
      resultMap.set(item.id, {
        ...item,
        idempotencyId: idemId,
        synced: false,
        syncStatus: 'CONFLICT',
        conflictReason: `Retailer "${item.retailerName}" no longer exists in Masters.`,
        availableQtyAtSync: 0,
        lastAttemptAt: nowIso
      });
      continue;
    }

    const sku = products.find((p) => p.id === item.skuId);
    if (!sku) {
      conflictCount += 1;
      resultMap.set(item.id, {
        ...item,
        idempotencyId: idemId,
        synced: false,
        syncStatus: 'CONFLICT',
        conflictReason: `Product "${item.skuName}" is no longer in the active catalog.`,
        availableQtyAtSync: 0,
        lastAttemptAt: nowIso
      });
      continue;
    }

    // 3. Re-check LIVE non-expired FEFO stock at sync time!
    const targetWarehouse = item.warehouseId || defaultWarehouseId;
    const fefo = allocateStockFEFO(
      workingBatches,
      item.skuId,
      targetWarehouse,
      item.qty,
      referenceDate
    );

    if (!fefo.fulfilled) {
      conflictCount += 1;
      resultMap.set(item.id, {
        ...item,
        idempotencyId: idemId,
        synced: false,
        syncStatus: 'CONFLICT',
        availableQtyAtSync: fefo.allocatedQty,
        conflictReason:
          fefo.allocatedQty === 0
            ? `Out of non-expired stock at sync time (ordered ${item.qty}, available 0).`
            : `Insufficient stock at sync time: ordered ${item.qty}, only ${fefo.allocatedQty} non-expired unit(s) available.`,
        lastAttemptAt: nowIso
      });
      continue;
    }

    // Reserve allocated stock in workingBatches so the next queued order sees updated remaining stock
    const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
    workingBatches = workingBatches.map((b) =>
      deductMap.has(b.id)
        ? { ...b, qtyAvailable: Math.max(0, b.qtyAvailable - (deductMap.get(b.id) ?? 0)) }
        : b
    );

    // 4. Create real DRAFT SalesOrder with deterministic idempotency ID
    const orderNumSeq = existingSalesOrders.length + createdSalesOrders.length + 1;
    const newSalesOrder: SalesOrder = {
      id: deterministicSoId,
      idempotencyId: idemId,
      orderNumber: `SO/OFF/${String(orderNumSeq).padStart(3, '0')}`,
      retailerId: retailer.id,
      retailerName: retailer.name,
      warehouseId: targetWarehouse,
      orderDate: item.createdAt.slice(0, 10) || referenceDate,
      status: 'DRAFT',
      source: 'SFA_FIELD',
      createdBy: actorName,
      notes: `Synced offline field order (${idemId})`,
      lines: [
        {
          skuId: sku.id,
          qty: item.qty,
          unitPrice: sku.sellingPrice,
          discountPercent: 0
        }
      ],
      estimatedTotal: mulMoney(sku.sellingPrice, item.qty)
    };

    createdSalesOrders.push(newSalesOrder);
    existingByIdem.set(idemId, newSalesOrder);
    existingByIdem.set(deterministicSoId, newSalesOrder);
    syncedCount += 1;

    resultMap.set(item.id, {
      ...item,
      idempotencyId: idemId,
      synced: true,
      syncStatus: 'SYNCED',
      conflictReason: undefined,
      availableQtyAtSync: undefined,
      syncedSalesOrderId: newSalesOrder.id,
      syncedAt: nowIso,
      lastAttemptAt: nowIso
    });
  }

  const updatedQueue = queue.map((q) => resultMap.get(q.id) ?? q);
  return {
    updatedQueue,
    createdSalesOrders,
    syncedCount,
    conflictCount,
    skippedDuplicateCount
  };
}

/**
 * Updates a conflicted offline order's quantity to the available stock and resets it to PENDING for immediate sync.
 */
export function adjustConflictOrderQty(
  queue: OfflineOrderItem[],
  itemId: string,
  newQty: number,
  unitPrice: number
): OfflineOrderItem[] {
  const safeQty = Math.max(1, Math.floor(newQty));
  return queue.map((item) =>
    item.id === itemId
      ? {
          ...item,
          qty: safeQty,
          estimatedTotal: mulMoney(unitPrice, safeQty),
          synced: false,
          syncStatus: 'PENDING',
          conflictReason: undefined
        }
      : item
  );
}

export function removeOfflineOrderItem(
  queue: OfflineOrderItem[],
  itemId: string
): OfflineOrderItem[] {
  return queue.filter((item) => item.id !== itemId);
}
