import {
  InventoryBatch,
  PhysicalCountReason,
  ProductSKU,
  StockAuditVariance,
  StockMovement,
  StockMovementType
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { mulMoney } from './moneyMath';
import { addDaysIst, diffDaysIst, getIstDateIso } from './istDate';

export interface PhysicalCountReasonMeta {
  code: PhysicalCountReason;
  label: string;
  movementType: StockMovementType;
  quickReasonText: string;
}

export const PHYSICAL_COUNT_REASONS: readonly PhysicalCountReasonMeta[] = [
  { code: 'DAMAGE', label: 'Damage', movementType: 'DAMAGE', quickReasonText: 'Physical count: Damage' },
  { code: 'THEFT', label: 'Theft', movementType: 'ADJUSTMENT', quickReasonText: 'Physical count: Theft / shrinkage' },
  { code: 'COUNTING_ERROR', label: 'Counting error', movementType: 'ADJUSTMENT', quickReasonText: 'Physical count: Counting error' },
  { code: 'UNRECORDED_PURCHASE', label: 'Unrecorded purchase', movementType: 'PURCHASE_IN', quickReasonText: 'Physical count: Unrecorded purchase' },
  { code: 'UNRECORDED_SALE', label: 'Unrecorded sale', movementType: 'SALES_OUT', quickReasonText: 'Physical count: Unrecorded sale' }
] as const;

export const PHYSICAL_COUNT_REASON_LABELS: readonly string[] = PHYSICAL_COUNT_REASONS.map(
  (r) => r.quickReasonText
);

export function getPhysicalCountReasonMeta(code: PhysicalCountReason): PhysicalCountReasonMeta {
  return PHYSICAL_COUNT_REASONS.find((r) => r.code === code) ?? PHYSICAL_COUNT_REASONS[2];
}

export interface RackGroup {
  rackName: string;
  batches: InventoryBatch[];
  totalUnits: number;
}

export function resolveBatchRackLocation(
  batch: InventoryBatch,
  product?: ProductSKU
): string {
  const raw = (batch.rackLocation || product?.rackLocation || '').trim();
  return raw || 'Unassigned Rack';
}

export function buildRackGroups(
  batches: InventoryBatch[],
  products: ProductSKU[],
  warehouseFilter: string = 'ALL'
): RackGroup[] {
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const map = new Map<string, InventoryBatch[]>();

  for (const b of batches) {
    if (warehouseFilter !== 'ALL' && b.warehouseId !== warehouseFilter) continue;
    const rack = resolveBatchRackLocation(b, prodMap.get(b.skuId));
    const list = map.get(rack) ?? [];
    list.push(b);
    map.set(rack, list);
  }

  return Array.from(map.entries())
    .map(([rackName, list]) => ({
      rackName,
      batches: list,
      totalUnits: list.reduce((s, b) => s + b.qtyAvailable, 0)
    }))
    .sort((a, b) => {
      if (a.rackName === 'Unassigned Rack') return 1;
      if (b.rackName === 'Unassigned Rack') return -1;
      return a.rackName.localeCompare(b.rackName);
    });
}

export interface SingleBatchCountAdjustment {
  varianceUnits: number;
  varianceValueINR: number;
  updatedBatch: InventoryBatch;
  movement: StockMovement;
  auditVariance: StockAuditVariance;
}

export function computeSingleBatchPhysicalAdjustment(input: {
  batch: InventoryBatch;
  product: ProductSKU | undefined;
  countedQty: number;
  reasonCode: PhysicalCountReason;
  reasonText: string;
  actorName: string;
  nowIso?: string;
}): SingleBatchCountAdjustment {
  const safeCounted = Math.max(0, Math.floor(input.countedQty));
  const varianceUnits = safeCounted - input.batch.qtyAvailable;
  const varianceValueINR = mulMoney(input.batch.purchasePrice, varianceUnits);
  const meta = getPhysicalCountReasonMeta(input.reasonCode);
  const nowIso = input.nowIso ?? new Date().toISOString();

  const updatedBatch: InventoryBatch = {
    ...input.batch,
    qtyAvailable: safeCounted
  };

  const movement: StockMovement = {
    id: generateDocumentId('mov-pc'),
    skuId: input.batch.skuId,
    batchId: input.batch.id,
    warehouseId: input.batch.warehouseId,
    type: meta.movementType,
    quantityDelta: varianceUnits,
    reason: `${meta.label}: ${input.reasonText.trim() || meta.quickReasonText}`,
    createdBy: input.actorName,
    createdAt: nowIso
  };

  const auditVariance: StockAuditVariance = {
    batchId: input.batch.id,
    skuId: input.batch.skuId,
    skuCode: input.product?.skuCode ?? input.batch.skuId,
    skuName: input.product?.name ?? input.batch.skuId,
    batchNumber: input.batch.batchNumber,
    warehouseId: input.batch.warehouseId,
    systemQty: input.batch.qtyAvailable,
    physicalQty: safeCounted,
    varianceQty: varianceUnits,
    unitCost: input.batch.purchasePrice,
    varianceValueINR
  };

  return {
    varianceUnits,
    varianceValueINR,
    updatedBatch,
    movement,
    auditVariance
  };
}

export const WEEKLY_STOCK_COUNT_INTERVAL_DAYS = 7;
const LAST_COUNT_PREFIX = 'distflow_last_stock_count_v1_';
const SNOOZE_PREFIX = 'distflow_snooze_stock_count_v1_';
const memoryLastCount = new Map<string, string>();
const memorySnooze = new Map<string, string>();

export interface WeeklyCountReminderState {
  lastCountDate: string | null;
  daysSinceLastCount: number | null;
  snoozedUntilDate: string | null;
  isDue: boolean;
  message: string;
}

function readLocalStr(key: string, mem: Map<string, string>): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const v = window.localStorage.getItem(key);
      if (v) return v;
    }
  } catch {
    // fallback
  }
  return mem.get(key) ?? null;
}

function writeLocalStr(key: string, val: string, mem: Map<string, string>): void {
  mem.set(key, val);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // ignore
  }
}

export function recordPhysicalStockCountCompleted(
  tenantId: string,
  dateIso: string = getIstDateIso()
): void {
  writeLocalStr(`${LAST_COUNT_PREFIX}${tenantId}`, dateIso.slice(0, 10), memoryLastCount);
}

export function snoozeWeeklyStockCountReminder(
  tenantId: string,
  days: number = 7,
  referenceDate: string = getIstDateIso()
): string {
  const snoozeUntil = addDaysIst(referenceDate.slice(0, 10), Math.max(1, days));
  writeLocalStr(`${SNOOZE_PREFIX}${tenantId}`, snoozeUntil, memorySnooze);
  return snoozeUntil;
}

export function getWeeklyStockCountReminder(
  tenantId: string,
  referenceDate: string = getIstDateIso()
): WeeklyCountReminderState {
  const today = referenceDate.slice(0, 10);
  const lastCountDate = readLocalStr(`${LAST_COUNT_PREFIX}${tenantId}`, memoryLastCount);
  const snoozedUntilDate = readLocalStr(`${SNOOZE_PREFIX}${tenantId}`, memorySnooze);

  const isSnoozed = Boolean(snoozedUntilDate && snoozedUntilDate > today);

  if (!lastCountDate) {
    return {
      lastCountDate: null,
      daysSinceLastCount: null,
      snoozedUntilDate,
      isDue: !isSnoozed,
      message: 'Weekly Physical Stock Count Reminder: No physical stock count recorded yet this week.'
    };
  }

  const daysSinceLastCount = Math.max(0, diffDaysIst(lastCountDate, today));
  const isDue = !isSnoozed && daysSinceLastCount >= WEEKLY_STOCK_COUNT_INTERVAL_DAYS;

  return {
    lastCountDate,
    daysSinceLastCount,
    snoozedUntilDate,
    isDue,
    message: isDue
      ? `Weekly Physical Stock Count Due: Last stock count was ${daysSinceLastCount} day(s) ago (${lastCountDate}).`
      : `Last physical stock count completed ${daysSinceLastCount === 0 ? 'today' : `${daysSinceLastCount} day(s) ago`} (${lastCountDate}).`
  };
}

export function resetWeeklyStockCountReminderStore(): void {
  memoryLastCount.clear();
  memorySnooze.clear();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rm: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(LAST_COUNT_PREFIX) || k.startsWith(SNOOZE_PREFIX))) {
          rm.push(k);
        }
      }
      rm.forEach((k) => window.localStorage.removeItem(k));
    }
  } catch {
    // ignore
  }
}
