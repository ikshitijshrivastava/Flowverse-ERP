import {
  CompanySettings,
  ExceptionRecord,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  Retailer,
  StockMovement
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { AppTabId } from './helpIndex';
import { isValidGSTIN } from './indianFormat';
import { diffDaysIst, getIstDateIso, getIstMonthIso } from './istDate';

// ===== 1. NEGATIVE-STOCK SELF-HEALING ON PURCHASE BILL / GRN =====

export interface NegativeStockClearanceItem {
  skuId: string;
  skuName: string;
  warehouseId: string;
  negativeBatchId: string;
  negativeBatchNumber: string;
  sourceBatchId: string;
  sourceBatchNumber: string;
  deficitUnits: number;
  clearableUnits: number;
  remainingSourceQty: number;
}

export interface NegativeStockClearanceOffer {
  billNumber: string;
  items: NegativeStockClearanceItem[];
  totalClearableUnits: number;
  headline: string;
}

/**
 * Scans newly received purchase/GRN batches against existing warehouse batches with negative stock.
 * Returns a plain-English clearance offer if any purchased SKU currently has negative stock.
 */
export function detectNegativeStockClearanceCandidates(input: {
  newBatches: InventoryBatch[];
  existingBatches: InventoryBatch[];
  products: ProductSKU[];
  billNumber: string;
}): NegativeStockClearanceOffer | null {
  const newBatchIds = new Set(input.newBatches.map((b) => b.id));
  const items: NegativeStockClearanceItem[] = [];

  // Track remaining qty on each new batch in case multiple negative batches share one SKU
  const remainingByNewBatch = new Map<string, number>();
  for (const nb of input.newBatches) {
    remainingByNewBatch.set(nb.id, Math.max(0, nb.qtyAvailable));
  }

  for (const nb of input.newBatches) {
    const sku = input.products.find((p) => p.id === nb.skuId);
    const skuName = sku?.name ?? nb.skuId;

    // Prefer negative batches in the same warehouse first, then any warehouse for this SKU
    const negBatches = input.existingBatches
      .filter((eb) => !newBatchIds.has(eb.id) && eb.skuId === nb.skuId && eb.qtyAvailable < 0)
      .sort((a, b) => {
        const aSame = a.warehouseId === nb.warehouseId ? 0 : 1;
        const bSame = b.warehouseId === nb.warehouseId ? 0 : 1;
        return aSame - bSame;
      });

    for (const neg of negBatches) {
      const avail = remainingByNewBatch.get(nb.id) ?? 0;
      if (avail <= 0) break;
      const deficitUnits = Math.abs(neg.qtyAvailable);
      const clearableUnits = Math.min(avail, deficitUnits);
      if (clearableUnits <= 0) continue;

      const remainingSourceQty = avail - clearableUnits;
      remainingByNewBatch.set(nb.id, remainingSourceQty);

      items.push({
        skuId: nb.skuId,
        skuName,
        warehouseId: neg.warehouseId,
        negativeBatchId: neg.id,
        negativeBatchNumber: neg.batchNumber,
        sourceBatchId: nb.id,
        sourceBatchNumber: nb.batchNumber,
        deficitUnits,
        clearableUnits,
        remainingSourceQty
      });
    }
  }

  if (items.length === 0) return null;

  const totalClearableUnits = items.reduce((s, i) => s + i.clearableUnits, 0);
  const first = items[0];
  const headline =
    items.length === 1
      ? `Clear negative stock for ${first.skuName} (${first.clearableUnits} units) from this purchase`
      : `Clear negative stock for ${items.length} items (${totalClearableUnits} units total) from this purchase`;

  return {
    billNumber: input.billNumber,
    items,
    totalClearableUnits,
    headline
  };
}

export interface NegativeStockClearanceResult {
  updatedBatches: InventoryBatch[];
  changedBatches: InventoryBatch[];
  movements: StockMovement[];
  updatedExceptions: ExceptionRecord[];
  resolvedExceptions: ExceptionRecord[];
  clearedUnitsTotal: number;
}

/**
 * Executes one-tap negative-stock clearance:
 * 1. Transfers clearableUnits from the newly received batch into the negative batch (zeroing or reducing deficit).
 * 2. Logs audit StockMovements referencing the supplier bill number.
 * 3. Marks all matching unresolved NEGATIVE_STOCK exceptions as Resolved with the bill number in reviewNote.
 */
export function applyNegativeStockClearance(input: {
  offer: NegativeStockClearanceOffer;
  batches: InventoryBatch[];
  exceptions: ExceptionRecord[];
  actorName: string;
  actorUid: string;
  nowIso?: string;
}): NegativeStockClearanceResult {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const stamp = Date.now();
  const batchMap = new Map<string, InventoryBatch>(
    input.batches.map((b) => [b.id, { ...b }])
  );
  const changedIds = new Set<string>();
  const movements: StockMovement[] = [];
  const clearedSkuNames = new Set<string>();
  const clearedSkuIds = new Set<string>();
  let clearedUnitsTotal = 0;

  input.offer.items.forEach((item, idx) => {
    const negBatch = batchMap.get(item.negativeBatchId);
    const srcBatch = batchMap.get(item.sourceBatchId);
    if (!negBatch || !srcBatch) return;

    const actualClear = Math.min(Math.max(0, srcBatch.qtyAvailable), Math.abs(Math.min(0, negBatch.qtyAvailable)));
    if (actualClear <= 0) return;

    negBatch.qtyAvailable = negBatch.qtyAvailable + actualClear;
    srcBatch.qtyAvailable = srcBatch.qtyAvailable - actualClear;
    changedIds.add(negBatch.id);
    changedIds.add(srcBatch.id);
    clearedUnitsTotal += actualClear;
    clearedSkuIds.add(item.skuId);
    clearedSkuNames.add(item.skuName.toLowerCase());

    movements.push(
      {
        id: generateDocumentId('mov-heal-in'),
        skuId: item.skuId,
        batchId: negBatch.id,
        warehouseId: negBatch.warehouseId,
        type: 'ADJUSTMENT',
        quantityDelta: actualClear,
        reason: `Self-healed negative stock from Purchase Bill ${input.offer.billNumber} (Batch ${srcBatch.batchNumber})`,
        createdBy: input.actorName,
        createdAt: nowIso
      },
      {
        id: generateDocumentId('mov-heal-out'),
        skuId: item.skuId,
        batchId: srcBatch.id,
        warehouseId: srcBatch.warehouseId,
        type: 'ADJUSTMENT',
        quantityDelta: -actualClear,
        reason: `Allocated ${actualClear} unit(s) to clear negative stock on Batch ${negBatch.batchNumber} (Bill ${input.offer.billNumber})`,
        createdBy: input.actorName,
        createdAt: nowIso
      }
    );
  });

  // Mark matching unresolved NEGATIVE_STOCK exceptions as Resolved with the bill number
  const resolvedExceptions: ExceptionRecord[] = [];
  const updatedExceptions = input.exceptions.map((exc) => {
    if (exc.resolved || exc.type !== 'NEGATIVE_STOCK') return exc;
    const hay = `${exc.problemSummary} ${exc.title} ${exc.entityId} ${exc.entityReference ?? ''}`.toLowerCase();
    const matchesSku =
      Array.from(clearedSkuNames).some((name) => name.length >= 3 && hay.includes(name)) ||
      Array.from(clearedSkuIds).some((id) => hay.includes(id.toLowerCase()));
    if (!matchesSku) return exc;

    const resolvedRec: ExceptionRecord = {
      ...exc,
      status: exc.status === 'PENDING_APPROVAL' ? 'APPROVED' : exc.status,
      resolved: true,
      approvedBy: exc.approvedBy ?? input.actorName,
      approvedByUid: exc.approvedByUid ?? input.actorUid,
      reviewedAt: nowIso,
      reviewNote: `Auto-resolved via Purchase Bill ${input.offer.billNumber} (${clearedUnitsTotal} units cleared)`
    };
    resolvedExceptions.push(resolvedRec);
    return resolvedRec;
  });

  const updatedBatches = input.batches.map((b) => batchMap.get(b.id) ?? b);
  const changedBatches = updatedBatches.filter((b) => changedIds.has(b.id));

  return {
    updatedBatches,
    changedBatches,
    movements,
    updatedExceptions,
    resolvedExceptions,
    clearedUnitsTotal
  };
}

// ===== 2. DASHBOARD "TO FIX" ACTION CARD =====

export type ToFixCategory =
  | 'NEGATIVE_STOCK'
  | 'MISSING_GSTIN_BILLS'
  | 'PENDING_PARTY_DETAILS'
  | 'AGED_EXCEPTIONS';

export interface ToFixActionItem {
  id: ToFixCategory;
  title: string;
  count: number;
  subtitle: string;
  severity: 'HIGH' | 'MEDIUM';
  targetTab: AppTabId;
  fixLabel: string;
  firstRetailerToEdit?: Retailer;
}

export function computeDashboardToFixItems(input: {
  batches: InventoryBatch[];
  products: ProductSKU[];
  invoices: GSTInvoice[];
  retailers: Retailer[];
  exceptions: ExceptionRecord[];
  companySettings?: CompanySettings;
  todayIso?: string;
}): ToFixActionItem[] {
  const today = input.todayIso ?? getIstDateIso();
  const items: ToFixActionItem[] = [];

  // 1. Negative-stock batches
  const negBatches = input.batches.filter((b) => b.qtyAvailable < 0);
  if (negBatches.length > 0) {
    const firstSku = input.products.find((p) => p.id === negBatches[0].skuId)?.name ?? negBatches[0].skuId;
    const totalDeficit = negBatches.reduce((s, b) => s + Math.abs(b.qtyAvailable), 0);
    items.push({
      id: 'NEGATIVE_STOCK',
      title: 'Negative-Stock Items',
      count: negBatches.length,
      subtitle: `${firstSku} (${negBatches[0].qtyAvailable})${negBatches.length > 1 ? ` + ${negBatches.length - 1} more` : ''} • ${totalDeficit} units short`,
      severity: 'HIGH',
      targetTab: 'procurement',
      fixLabel: 'Fix now'
    });
  }

  // 2. Bills with missing GSTIN (active non-Bill-of-Supply GST invoices without valid seller GSTIN or flagged MISSING_GSTIN)
  const companyGstinOk = Boolean(input.companySettings?.gstin && isValidGSTIN(input.companySettings.gstin));
  const missingGstinBills = input.invoices.filter((inv) => {
    if (inv.status === 'CANCELLED' || inv.documentType === 'BILL_OF_SUPPLY') return false;
    if (inv.exceptionOverride?.type === 'MISSING_GSTIN') return true;
    const invSellerGstin = inv.sellerGstin ?? (companyGstinOk ? input.companySettings?.gstin : '');
    return !invSellerGstin || !isValidGSTIN(invSellerGstin);
  });
  if (missingGstinBills.length > 0) {
    items.push({
      id: 'MISSING_GSTIN_BILLS',
      title: 'Bills with Missing GSTIN',
      count: missingGstinBills.length,
      subtitle: `${missingGstinBills[0].invoiceNumber}${missingGstinBills.length > 1 ? ` + ${missingGstinBills.length - 1} more` : ''} — update GSTIN in Company Settings`,
      severity: 'MEDIUM',
      targetTab: 'settings',
      fixLabel: 'Fix now'
    });
  }

  // 3. Parties with pending details
  const pendingParties = input.retailers.filter((r) => Boolean(r.detailsPending));
  if (pendingParties.length > 0) {
    items.push({
      id: 'PENDING_PARTY_DETAILS',
      title: 'Parties with Pending Details',
      count: pendingParties.length,
      subtitle: `${pendingParties[0].name}${pendingParties.length > 1 ? ` + ${pendingParties.length - 1} more` : ''} — add GSTIN & address`,
      severity: 'MEDIUM',
      targetTab: 'masters',
      fixLabel: 'Fix now',
      firstRetailerToEdit: pendingParties[0]
    });
  }

  // 4. Unresolved exceptions older than 3 days
  const agedExceptions = input.exceptions.filter((exc) => {
    if (exc.resolved) return false;
    if (!/^\d{4}-\d{2}-\d{2}/.test(exc.date)) return false;
    const ageDays = diffDaysIst(exc.date.slice(0, 10), today);
    return ageDays > 3;
  });
  if (agedExceptions.length > 0) {
    items.push({
      id: 'AGED_EXCEPTIONS',
      title: 'Unresolved Exceptions (> 3 Days)',
      count: agedExceptions.length,
      subtitle: `Oldest from ${agedExceptions[agedExceptions.length - 1].date} — review & resolve in Exceptions Register`,
      severity: 'HIGH',
      targetTab: 'exceptions',
      fixLabel: 'Fix now'
    });
  }

  return items;
}

// ===== 3. MONTHLY OWNER SUMMARY (TOP 5 REASONS & TOP 5 USERS) =====

export interface RankedReasonSummary {
  reason: string;
  count: number;
  percent: number;
}

export interface RankedUserSummary {
  userName: string;
  role: string;
  count: number;
  unresolvedCount: number;
}

export interface MonthlyOwnerExceptionSummary {
  month: string; // YYYY-MM
  totalCount: number;
  unresolvedCount: number;
  resolvedCount: number;
  topReasons: RankedReasonSummary[];
  topUsers: RankedUserSummary[];
}

export function computeMonthlyOwnerExceptionSummary(
  exceptions: ExceptionRecord[],
  monthIso: string = getIstMonthIso()
): MonthlyOwnerExceptionSummary {
  const month = monthIso.slice(0, 7);
  const scoped = exceptions.filter((e) => e.date.startsWith(month));
  const totalCount = scoped.length;
  const unresolvedCount = scoped.filter((e) => !e.resolved).length;
  const resolvedCount = totalCount - unresolvedCount;

  const reasonMap = new Map<string, { label: string; count: number }>();
  const userMap = new Map<string, RankedUserSummary>();

  for (const e of scoped) {
    const cleanReason = e.reason.trim() || 'No reason specified';
    const rKey = cleanReason.toLowerCase();
    const rEntry = reasonMap.get(rKey);
    if (rEntry) rEntry.count += 1;
    else reasonMap.set(rKey, { label: cleanReason, count: 1 });

    const uKey = e.requestedByUid || e.requestedBy.toLowerCase();
    const uEntry = userMap.get(uKey);
    if (uEntry) {
      uEntry.count += 1;
      if (!e.resolved) uEntry.unresolvedCount += 1;
    } else {
      userMap.set(uKey, {
        userName: e.requestedBy,
        role: e.requestedByRole,
        count: 1,
        unresolvedCount: e.resolved ? 0 : 1
      });
    }
  }

  const topReasons: RankedReasonSummary[] = Array.from(reasonMap.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map((r) => ({
      reason: r.label,
      count: r.count,
      percent: totalCount > 0 ? Math.round((r.count / totalCount) * 100) : 0
    }));

  const topUsers: RankedUserSummary[] = Array.from(userMap.values())
    .sort((a, b) => b.count - a.count || a.userName.localeCompare(b.userName))
    .slice(0, 5);

  return {
    month,
    totalCount,
    unresolvedCount,
    resolvedCount,
    topReasons,
    topUsers
  };
}
