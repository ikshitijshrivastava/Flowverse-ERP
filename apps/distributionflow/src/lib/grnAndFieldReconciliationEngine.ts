import {
  ActiveScreenSession,
  GSTInvoice,
  GrnLineInput,
  InventoryBatch,
  OperatingExpense,
  PaymentMode,
  PaymentReceipt,
  ProductSKU,
  PurchaseOrder,
  Retailer,
  StockMovement,
  UserProfile
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { applyPaymentToInvoices, buildPaymentIdempotencyKey } from './orderToCashEngine';
import { subMoney } from './moneyMath';
import { round2 } from './gstEngine';
import { addDaysIst, getIstDateIso } from './istDate';

// ===== 1. INVOICE CANCELLATION FEFO RESTOCKING =====

export interface CancelledInvoiceRestockResult {
  updatedBatches: InventoryBatch[];
  changedBatches: InventoryBatch[];
  movements: StockMovement[];
  totalUnitsRestocked: number;
}

/**
 * Restocks deducted SKU quantities (billed + free qty) back into inventory when an UNPAID GST Invoice is cancelled,
 * generating immutable SALES_RETURN_IN stock movements.
 */
export function restockCancelledInvoiceBatches(
  batches: InventoryBatch[],
  invoice: GSTInvoice,
  warehouseId: string,
  actorName: string,
  reason: string
): CancelledInvoiceRestockResult {
  let working = batches.map((b) => ({ ...b }));
  const changedMap = new Map<string, InventoryBatch>();
  const movements: StockMovement[] = [];
  let totalUnitsRestocked = 0;
  const nowIso = new Date().toISOString();
  const baseTs = Date.now();

  invoice.lines.forEach((line, idx) => {
    const qtyToReturn = Math.max(0, Math.floor(line.qty + line.freeQty));
    if (qtyToReturn <= 0) return;
    totalUnitsRestocked += qtyToReturn;

    // Prefer latest-expiring active batch for this SKU in the target warehouse
    const candidates = working
      .filter((b) => b.skuId === line.skuId && b.warehouseId === warehouseId)
      .sort((a, b) => b.expiryDate.localeCompare(a.expiryDate));

    let targetBatch: InventoryBatch;
    if (candidates.length > 0) {
      targetBatch = {
        ...candidates[0],
        qtyAvailable: candidates[0].qtyAvailable + qtyToReturn
      };
      working = working.map((b) => (b.id === targetBatch.id ? targetBatch : b));
    } else {
      const nextYear = addDaysIst(getIstDateIso(), 365);
      targetBatch = {
        id: `bat-ret-${baseTs}-${idx}`,
        skuId: line.skuId,
        warehouseId,
        batchNumber: `CAN-${invoice.invoiceNumber.replace(/[^A-Z0-9]/gi, '').slice(-6)}`,
        mfgDate: nowIso.slice(0, 10),
        expiryDate: nextYear,
        qtyAvailable: qtyToReturn,
        mrp: round2(line.unitPrice * 1.15),
        purchasePrice: round2(line.unitPrice * 0.85),
        sellingPrice: line.unitPrice
      };
      working = [targetBatch, ...working];
    }

    changedMap.set(targetBatch.id, targetBatch);
    movements.push({
      id: `mov-can-${baseTs}-${idx}`,
      skuId: line.skuId,
      batchId: targetBatch.id,
      warehouseId,
      type: 'SALES_RETURN_IN',
      quantityDelta: qtyToReturn,
      reason: `Restock from cancelled invoice ${invoice.invoiceNumber}: ${reason}`,
      createdBy: actorName,
      createdAt: nowIso
    });
  });

  return {
    updatedBatches: working,
    changedBatches: Array.from(changedMap.values()),
    movements,
    totalUnitsRestocked
  };
}

// ===== 2. TWO-STEP FIELD COLLECTION & PRIVILEGED RECONCILIATION =====

export function canDirectlyReconcileCollections(user: UserProfile): boolean {
  return (
    user.role === 'distributor_owner' ||
    user.role === 'owner_accountant' ||
    user.role === 'accountant' ||
    user.role === 'sales_manager'
  );
}

export function buildFieldCollectionReceipt(input: {
  receiptNumber: string;
  retailerId: string;
  invoiceId?: string;
  allocatedInvoiceIds?: string[];
  amount: number;
  mode: PaymentMode;
  referenceNo: string;
  collectedBy: string;
  collectedByUid?: string;
  directReconcile: boolean;
  date?: string;
}): PaymentReceipt {
  const nowIso = new Date().toISOString();
  const dateStr = input.date ?? nowIso.slice(0, 10);
  const cleanAmt = round2(Math.max(0, input.amount));
  return {
    id: generateDocumentId('rcpt'),
    receiptNumber: input.receiptNumber,
    retailerId: input.retailerId,
    invoiceId: input.invoiceId,
    allocatedInvoiceIds: input.allocatedInvoiceIds,
    amount: cleanAmt,
    mode: input.mode,
    referenceNo: input.referenceNo.trim(),
    date: dateStr,
    collectedBy: input.collectedBy,
    collectedByUid: input.collectedByUid,
    idempotencyKey: buildPaymentIdempotencyKey(input.retailerId, cleanAmt, input.referenceNo, dateStr),
    reconciliationStatus: input.directReconcile ? 'RECONCILED' : 'PENDING_RECONCILIATION',
    reconciledBy: input.directReconcile ? input.collectedBy : undefined,
    reconciledAt: input.directReconcile ? nowIso : undefined
  };
}

export function reconcilePendingFieldReceipt(
  receipt: PaymentReceipt,
  invoices: GSTInvoice[],
  retailers: Retailer[],
  reconciledBy: string
): {
  reconciledReceipt: PaymentReceipt;
  updatedInvoices: GSTInvoice[];
  updatedRetailer: Retailer | null;
} {
  const { updatedInvoices, allocatedInvoiceIds } = applyPaymentToInvoices(
    invoices.filter((i) => i.status !== 'CANCELLED'),
    receipt.retailerId,
    receipt.amount,
    receipt.invoiceId
  );

  const reconciledReceipt: PaymentReceipt = {
    ...receipt,
    allocatedInvoiceIds,
    reconciliationStatus: 'RECONCILED',
    reconciledBy,
    reconciledAt: new Date().toISOString()
  };

  // Merge cancelled invoices back untouched
  const cancelledMap = new Map(
    invoices.filter((i) => i.status === 'CANCELLED').map((i) => [i.id, i])
  );
  const mergedInvoices = invoices.map((orig) => {
    if (cancelledMap.has(orig.id)) return orig;
    return updatedInvoices.find((u) => u.id === orig.id) ?? orig;
  });

  const targetRetailer = retailers.find((r) => r.id === receipt.retailerId) ?? null;
  const updatedRetailer = targetRetailer
    ? {
        ...targetRetailer,
        outstandingBalance: Math.max(0, subMoney(targetRetailer.outstandingBalance, receipt.amount))
      }
    : null;

  return {
    reconciledReceipt,
    updatedInvoices: mergedInvoices,
    updatedRetailer
  };
}

// ===== 3. LIVE BI AGGREGATION & DATE-RANGE FILTERS =====

export function filterInvoicesByDateRange(
  invoices: GSTInvoice[],
  fromDate?: string,
  toDate?: string
): GSTInvoice[] {
  return invoices.filter((inv) => {
    if (inv.status === 'CANCELLED') return false;
    if (fromDate && inv.invoiceDate < fromDate) return false;
    if (toDate && inv.invoiceDate > toDate) return false;
    return true;
  });
}

export function filterExpensesByDateRange(
  expenses: OperatingExpense[],
  fromDate?: string,
  toDate?: string
): OperatingExpense[] {
  return expenses.filter((exp) => {
    if (fromDate && exp.date < fromDate) return false;
    if (toDate && exp.date > toDate) return false;
    return true;
  });
}

/**
 * Aggregates real billed SKU quantities from active (non-cancelled) tenant invoices.
 */
export function aggregateSalesQtyBySku(
  invoices: GSTInvoice[],
  fromDate?: string,
  toDate?: string
): Record<string, number> {
  const filtered = filterInvoicesByDateRange(invoices, fromDate, toDate);
  const totals: Record<string, number> = {};
  for (const inv of filtered) {
    for (const line of inv.lines) {
      totals[line.skuId] = (totals[line.skuId] ?? 0) + line.qty;
    }
  }
  return totals;
}

// ===== 4. GRN REAL BATCH & EXPIRY VALIDATION =====

export function validateGrnBatchEntries(entries: GrnLineInput[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;

  if (entries.length === 0) {
    errors.push('At least one GRN batch line is required.');
  }

  entries.forEach((e, idx) => {
    const row = idx + 1;
    if (!e.batchNumber.trim()) errors.push(`Line ${row}: Batch Number is required.`);
    if (!isoRe.test(e.mfgDate)) errors.push(`Line ${row}: Invalid Mfg Date (use YYYY-MM-DD).`);
    if (!isoRe.test(e.expiryDate)) errors.push(`Line ${row}: Invalid Expiry Date (use YYYY-MM-DD).`);
    if (isoRe.test(e.mfgDate) && isoRe.test(e.expiryDate) && e.expiryDate <= e.mfgDate) {
      errors.push(`Line ${row}: Expiry Date (${e.expiryDate}) must be after Mfg Date (${e.mfgDate}).`);
    }
    if (e.qtyReceived <= 0) errors.push(`Line ${row}: Received Qty must be greater than 0.`);
  });

  return { valid: errors.length === 0, errors };
}

export function buildBatchesFromGrn(
  po: PurchaseOrder,
  entries: GrnLineInput[],
  products: ProductSKU[]
): InventoryBatch[] {
  const stamp = Date.now();
  return entries.map((entry, idx) => {
    const sku = products.find((p) => p.id === entry.skuId);
    return {
      id: `bat-grn-${stamp}-${idx}`,
      skuId: entry.skuId,
      warehouseId: po.warehouseId,
      batchNumber: entry.batchNumber.trim().toUpperCase(),
      mfgDate: entry.mfgDate,
      expiryDate: entry.expiryDate,
      qtyAvailable: Math.max(1, Math.floor(entry.qtyReceived)),
      mrp: sku?.mrp ?? round2(entry.purchasePrice * 1.25),
      purchasePrice: entry.purchasePrice,
      sellingPrice: sku?.sellingPrice ?? round2(entry.purchasePrice * 1.15)
    };
  });
}

// ===== 5. CROSS-DEVICE ACTIVE SCREEN SESSION COUNTER =====

export const CROSS_DEVICE_SESSION_STALE_MS = 5 * 60 * 1000; // 5 minutes

export function countFreshActiveSessions(
  sessions: ActiveScreenSession[],
  nowMs: number = Date.now(),
  staleWindowMs: number = CROSS_DEVICE_SESSION_STALE_MS
): { activeCount: number; freshSessions: ActiveScreenSession[] } {
  const freshSessions = sessions.filter(
    (s) => s && typeof s.lastSeenMs === 'number' && nowMs - s.lastSeenMs <= staleWindowMs
  );
  return {
    activeCount: Math.max(1, freshSessions.length),
    freshSessions
  };
}
