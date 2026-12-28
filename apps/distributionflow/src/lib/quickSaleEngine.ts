import {
  CompanySettings,
  EstimateChallan,
  GSTInvoice,
  GSTLineItem,
  InventoryBatch,
  InvoiceEditHistoryEntry,
  ProductSKU,
  QuickSaleDocumentType,
  RecordExceptionFlag,
  Retailer,
  StockMovement,
  TradeScheme
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { allocateStockFEFO } from './fefoEngine';
import { evaluateTradeSchemes } from './gstEngine';
import { addMoney, mulMoney, pctMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { isValidGSTIN } from './indianFormat';
import {
  convertToBaseUnits,
  convertUnitPriceToBaseUnitPrice,
  hasUnitConversion
} from './unitConversionEngine';
import { addDaysIst, getIstDateIso } from './istDate';

export const WALKIN_RETAILER_ID = 'ret-walkin-cash';

export function createWalkInCashRetailer(defaultStateCode: string = '29'): Retailer {
  return {
    id: WALKIN_RETAILER_ID,
    name: 'Walk-in / Cash Party',
    phone: '9999999999',
    address: 'Counter Cash Sale',
    city: '',
    stateCode: defaultStateCode || '29',
    territory: 'Counter',
    segment: 'B_REGULAR',
    creditLimit: 0,
    outstandingBalance: 0,
    active: true
  };
}

export interface QuickSaleLineInput {
  sku: ProductSKU;
  qty: number;
  selectedUom?: ProductSKU['uom'];
  customRate?: number;
  discountPercent?: number;
}

export interface BelowCostAlert {
  skuId: string;
  skuName: string;
  enteredRate: number;
  purchasePrice: number;
}

export interface QuickSaleTotals {
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  isTaxExemptDocument: boolean;
  lines: GSTLineItem[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  exactTotal: number;
  roundOff: number;
  grandTotal: number;
  belowCostAlerts: BelowCostAlert[];
}

/**
 * Calculates Quick Sale totals supporting:
 * - TAX_INVOICE (full CGST+SGST or IGST)
 * - BILL_OF_SUPPLY (0% tax for composition/unregistered sellers)
 * - ESTIMATE_CHALLAN (provisional estimate/challan with optional tax preview or 0% if composition/unregistered)
 * - Custom per-line rate edit (detects below-cost items for mandatory exception reason)
 * - Auto or manual round-off override
 */
export function calculateQuickSaleTotals(input: {
  items: QuickSaleLineInput[];
  documentType: QuickSaleDocumentType;
  sellerStateCode: string;
  buyerStateCode: string;
  schemes?: TradeScheme[];
  manualRoundOff?: number | null;
  includeGstOnEstimate?: boolean;
}): QuickSaleTotals {
  const isIntraState = input.sellerStateCode === input.buyerStateCode;
  const supplyType = isIntraState ? 'INTRA_STATE' : 'INTER_STATE';
  const isTaxExemptDocument =
    input.documentType === 'BILL_OF_SUPPLY' ||
    (input.documentType === 'ESTIMATE_CHALLAN' && !input.includeGstOnEstimate);
  const schemes = input.schemes ?? [];
  const belowCostAlerts: BelowCostAlert[] = [];

  const lines: GSTLineItem[] = input.items.map(({ sku, qty, selectedUom, customRate, discountPercent: manualDisc }) => {
    const enteredQty = Math.max(1, Math.floor(qty));
    const activeUom = selectedUom ?? sku.uom;
    const isPackUnit = hasUnitConversion(sku) && activeUom === sku.purchaseUom;
    const cleanQty = convertToBaseUnits(enteredQty, activeUom, sku);
    const enteredRate = customRate !== undefined ? customRate : sku.sellingPrice;
    const rate = isPackUnit
      ? convertUnitPriceToBaseUnitPrice(enteredRate, activeUom, sku)
      : roundMoney(Math.max(0, enteredRate));
    const scheme = evaluateTradeSchemes(sku.id, cleanQty, schemes);
    const discountPercent = Math.max(manualDisc ?? 0, scheme.discountPercent);
    const gross = isPackUnit ? mulMoney(roundMoney(Math.max(0, enteredRate)), enteredQty) : mulMoney(rate, cleanQty);
    const discountAmount = pctMoney(gross, discountPercent);
    const taxableValue = subMoney(gross, discountAmount);

    const effectiveNetRate = cleanQty > 0 ? taxableValue / cleanQty : rate;
    if (sku.purchasePrice > 0 && effectiveNetRate < sku.purchasePrice - 0.01) {
      belowCostAlerts.push({
        skuId: sku.id,
        skuName: sku.name,
        enteredRate: roundMoney(effectiveNetRate),
        purchasePrice: sku.purchasePrice
      });
    }

    const effectiveGstRate = isTaxExemptDocument ? 0 : sku.gstRate;
    const effectiveCessRate = isTaxExemptDocument ? 0 : sku.cessRate;

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (!isTaxExemptDocument) {
      if (isIntraState) {
        cgstAmount = pctMoney(taxableValue, effectiveGstRate / 2);
        sgstAmount = pctMoney(taxableValue, effectiveGstRate / 2);
      } else {
        igstAmount = pctMoney(taxableValue, effectiveGstRate);
      }
    }
    const cessAmount = isTaxExemptDocument ? 0 : pctMoney(taxableValue, effectiveCessRate);
    const lineTotal = sumMoney([taxableValue, cgstAmount, sgstAmount, igstAmount, cessAmount]);

    return {
      skuId: sku.id,
      skuName: sku.name,
      hsnCode: sku.hsnCode,
      qty: cleanQty,
      freeQty: scheme.freeQty,
      unitPrice: rate,
      discountPercent,
      discountAmount,
      taxableValue,
      gstRate: effectiveGstRate,
      cessRate: effectiveCessRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      cessAmount,
      lineTotal,
      ...(isPackUnit ? { soldUom: activeUom, soldQtyInUom: enteredQty } : {})
    };
  });

  const totalTaxableValue = sumMoney(lines.map((l) => l.taxableValue));
  const totalCgst = sumMoney(lines.map((l) => l.cgstAmount));
  const totalSgst = sumMoney(lines.map((l) => l.sgstAmount));
  const totalIgst = sumMoney(lines.map((l) => l.igstAmount));
  const totalCess = sumMoney(lines.map((l) => l.cessAmount));
  const exactTotal = sumMoney([totalTaxableValue, totalCgst, totalSgst, totalIgst, totalCess]);

  let roundOff: number;
  let grandTotal: number;
  if (typeof input.manualRoundOff === 'number' && Number.isFinite(input.manualRoundOff)) {
    roundOff = roundMoney(input.manualRoundOff);
    grandTotal = Math.max(0, addMoney(exactTotal, roundOff));
  } else {
    grandTotal = Math.round(exactTotal);
    roundOff = subMoney(grandTotal, exactTotal);
  }

  return {
    supplyType,
    isTaxExemptDocument,
    lines,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    totalIgst,
    totalCess,
    exactTotal,
    roundOff,
    grandTotal,
    belowCostAlerts
  };
}

export function buildEstimateChallanRecord(input: {
  estimateNumber: string;
  documentLabel: 'ESTIMATE' | 'DELIVERY_CHALLAN';
  retailer: Retailer;
  sellerStateCode: string;
  warehouseId: string;
  date: string;
  totals: QuickSaleTotals;
  createdBy: string;
  notes?: string;
  exceptionOverride?: RecordExceptionFlag;
}): EstimateChallan {
  return {
    id: generateDocumentId('est'),
    estimateNumber: input.estimateNumber,
    documentLabel: input.documentLabel,
    retailerId: input.retailer.id,
    retailerName: input.retailer.name,
    retailerPhone: input.retailer.phone,
    retailerGstin: input.retailer.gstin,
    sellerStateCode: input.sellerStateCode,
    buyerStateCode: input.retailer.stateCode || input.sellerStateCode,
    warehouseId: input.warehouseId,
    date: input.date,
    lines: input.totals.lines,
    totalTaxableValue: input.totals.totalTaxableValue,
    totalCgst: input.totals.totalCgst,
    totalSgst: input.totals.totalSgst,
    totalIgst: input.totals.totalIgst,
    totalCess: input.totals.totalCess,
    roundOff: input.totals.roundOff,
    grandTotal: input.totals.grandTotal,
    notes: input.notes?.trim() || undefined,
    status: 'OPEN',
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
    ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {})
  };
}

/**
 * Converts an OPEN Estimate/Challan into a GST Tax Invoice or Bill of Supply draft in 1 tap.
 * Automatically picks BILL_OF_SUPPLY if company GSTIN is missing/unregistered, or TAX_INVOICE if registered.
 */
export function convertEstimateToInvoiceDraft(input: {
  estimate: EstimateChallan;
  companySettings: CompanySettings;
  products: ProductSKU[];
  schemes?: TradeScheme[];
  targetDocType?: 'TAX_INVOICE' | 'BILL_OF_SUPPLY';
  invoiceDate?: string;
}): Omit<GSTInvoice, 'invoiceNumber'> {
  const effectiveDate = input.invoiceDate ?? getIstDateIso();
  const hasValidSellerGstin = Boolean(input.companySettings.gstin && isValidGSTIN(input.companySettings.gstin));
  const docType: 'TAX_INVOICE' | 'BILL_OF_SUPPLY' =
    input.targetDocType ?? (hasValidSellerGstin ? 'TAX_INVOICE' : 'BILL_OF_SUPPLY');

  // Recompute lines with proper GST rates if converting to TAX_INVOICE, or 0% for BILL_OF_SUPPLY
  const lineInputs: QuickSaleLineInput[] = input.estimate.lines.map((l) => {
    const sku = input.products.find((p) => p.id === l.skuId) ?? {
      id: l.skuId,
      skuCode: l.skuId,
      barcode: '',
      name: l.skuName,
      brand: 'General',
      category: 'General',
      principalId: 'pr-direct',
      hsnCode: l.hsnCode,
      gstRate: l.gstRate,
      cessRate: l.cessRate,
      uom: 'PCS' as const,
      mrp: l.unitPrice,
      purchasePrice: 0,
      sellingPrice: l.unitPrice,
      reorderLevel: 0,
      active: true
    };
    return {
      sku,
      qty: l.qty,
      customRate: l.unitPrice,
      discountPercent: l.discountPercent
    };
  });

  const totals = calculateQuickSaleTotals({
    items: lineInputs,
    documentType: docType,
    sellerStateCode: input.estimate.sellerStateCode || input.companySettings.stateCode || '29',
    buyerStateCode: input.estimate.buyerStateCode || input.estimate.sellerStateCode || '29',
    schemes: input.schemes ?? []
  });

  const dueDate = addDaysIst(effectiveDate, 15);

  return {
    id: generateDocumentId('inv-est'),
    salesOrderId: input.estimate.id,
    documentType: docType,
    retailerId: input.estimate.retailerId,
    retailerName: input.estimate.retailerName,
    retailerGstin: input.estimate.retailerGstin,
    sellerName: input.companySettings.legalName,
    sellerGstin: input.companySettings.gstin || '',
    sellerStateCode: input.estimate.sellerStateCode,
    buyerStateCode: input.estimate.buyerStateCode,
    supplyType: totals.supplyType,
    invoiceDate: effectiveDate,
    dueDate,
    lines: totals.lines,
    totalTaxableValue: totals.totalTaxableValue,
    totalCgst: totals.totalCgst,
    totalSgst: totals.totalSgst,
    totalIgst: totals.totalIgst,
    totalCess: totals.totalCess,
    roundOff: totals.roundOff,
    grandTotal: totals.grandTotal,
    amountPaid: 0,
    balanceDue: totals.grandTotal,
    status: 'UNPAID'
  };
}

// ===== SAME-DAY EDIT & CANCEL OF UNPAID INVOICE (WITH FULL HISTORY; CREDIT NOTE AFTER SAME DAY) =====

export function canSameDayEditOrCancelInvoice(
  invoice: GSTInvoice,
  todayIso: string = getIstDateIso()
): {
  allowed: boolean;
  useCreditNote: boolean;
  reason?: string;
} {
  if (invoice.status === 'CANCELLED') {
    return { allowed: false, useCreditNote: false, reason: 'This invoice is already cancelled.' };
  }
  if (invoice.status !== 'UNPAID' || toPaise(invoice.amountPaid) > 0) {
    return {
      allowed: false,
      useCreditNote: true,
      reason: 'Paid or partially paid invoices cannot be edited or cancelled directly. Issue a GST Credit Note instead.'
    };
  }
  if (invoice.invoiceDate !== todayIso) {
    return {
      allowed: false,
      useCreditNote: true,
      reason: `Same-day edit/cancel window closed (invoice date: ${invoice.invoiceDate}, today: ${todayIso}). Issue a GST Credit Note instead.`
    };
  }
  return { allowed: true, useCreditNote: false };
}

export function applySameDayInvoiceEdit(input: {
  invoice: GSTInvoice;
  editedItems: Array<{ sku: ProductSKU; qty: number; customRate: number; discountPercent: number }>;
  manualRoundOff?: number | null;
  reason: string;
  editedBy: string;
  batches: InventoryBatch[];
  retailers: Retailer[];
  warehouseId: string;
  schemes?: TradeScheme[];
  todayIso?: string;
  exceptionOverride?: RecordExceptionFlag;
}):
  | {
      ok: true;
      updatedInvoice: GSTInvoice;
      updatedBatches: InventoryBatch[];
      changedBatches: InventoryBatch[];
      movements: StockMovement[];
      updatedRetailer: Retailer | null;
    }
  | { ok: false; error: string } {
  const today = input.todayIso ?? getIstDateIso();
  const eligibility = canSameDayEditOrCancelInvoice(input.invoice, today);
  if (!eligibility.allowed) {
    return { ok: false, error: eligibility.reason || 'Invoice cannot be edited.' };
  }
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'A mandatory edit reason (at least 5 characters) is required.' };
  }
  if (input.editedItems.length === 0) {
    return { ok: false, error: 'Invoice must have at least one line item. Use Cancel Invoice instead.' };
  }

  const docType: QuickSaleDocumentType =
    input.invoice.documentType === 'BILL_OF_SUPPLY' ? 'BILL_OF_SUPPLY' : 'TAX_INVOICE';

  const recalculated = calculateQuickSaleTotals({
    items: input.editedItems,
    documentType: docType,
    sellerStateCode: input.invoice.sellerStateCode,
    buyerStateCode: input.invoice.buyerStateCode,
    schemes: input.schemes ?? [],
    manualRoundOff: input.manualRoundOff
  });

  // Compute net stock delta per SKU: positive delta = need MORE stock from warehouse; negative = return stock to warehouse
  const oldQtyBySku = new Map<string, number>();
  for (const l of input.invoice.lines) {
    oldQtyBySku.set(l.skuId, (oldQtyBySku.get(l.skuId) ?? 0) + l.qty + l.freeQty);
  }
  const newQtyBySku = new Map<string, number>();
  for (const l of recalculated.lines) {
    newQtyBySku.set(l.skuId, (newQtyBySku.get(l.skuId) ?? 0) + l.qty + l.freeQty);
  }

  const allSkuIds = new Set([...oldQtyBySku.keys(), ...newQtyBySku.keys()]);
  let workingBatches = input.batches.map((b) => ({ ...b }));
  const beforeQty = new Map(workingBatches.map((b) => [b.id, b.qtyAvailable]));
  const allowNegative = input.exceptionOverride?.type === 'NEGATIVE_STOCK';

  for (const skuId of allSkuIds) {
    const oldQ = oldQtyBySku.get(skuId) ?? 0;
    const newQ = newQtyBySku.get(skuId) ?? 0;
    const extraNeeded = newQ - oldQ;

    if (extraNeeded > 0) {
      const fefo = allocateStockFEFO(workingBatches, skuId, input.warehouseId, extraNeeded, today);
      if (!fefo.fulfilled && !allowNegative) {
        return {
          ok: false,
          error: `Insufficient live stock to increase quantity for SKU ${skuId} by +${extraNeeded} (available: ${fefo.allocatedQty}).`
        };
      }
      const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
      workingBatches = workingBatches.map((b) =>
        deductMap.has(b.id) ? { ...b, qtyAvailable: b.qtyAvailable - (deductMap.get(b.id) ?? 0) } : b
      );
      if (!fefo.fulfilled && allowNegative) {
        const target =
          workingBatches.find((b) => b.skuId === skuId && b.warehouseId === input.warehouseId) ??
          workingBatches.find((b) => b.skuId === skuId);
        if (target) {
          workingBatches = workingBatches.map((b) =>
            b.id === target.id
              ? { ...b, qtyAvailable: b.qtyAvailable - fefo.shortfallQty, exceptionOverride: input.exceptionOverride }
              : b
          );
        }
      }
    } else if (extraNeeded < 0) {
      // Return reduced quantity back to the latest warehouse batch of that SKU
      const returnQty = Math.abs(extraNeeded);
      const target =
        workingBatches.find((b) => b.skuId === skuId && b.warehouseId === input.warehouseId) ??
        workingBatches.find((b) => b.skuId === skuId);
      if (target) {
        workingBatches = workingBatches.map((b) =>
          b.id === target.id ? { ...b, qtyAvailable: b.qtyAvailable + returnQty } : b
        );
      }
    }
  }

  const nowIso = new Date().toISOString();
  const stamp = Date.now();
  const changedBatches = workingBatches.filter(
    (b) => (beforeQty.get(b.id) ?? b.qtyAvailable) !== b.qtyAvailable
  );
  const movements: StockMovement[] = changedBatches.map((b, idx) => ({
    id: generateDocumentId('mov-edit'),
    skuId: b.skuId,
    batchId: b.id,
    warehouseId: b.warehouseId,
    type: 'ADJUSTMENT',
    quantityDelta: b.qtyAvailable - (beforeQty.get(b.id) ?? b.qtyAvailable),
    reason: `Same-day edit on ${input.invoice.invoiceNumber}: ${cleanReason}`,
    createdBy: input.editedBy,
    createdAt: nowIso
  }));

  const historyEntry: InvoiceEditHistoryEntry = {
    editedAt: nowIso,
    editedBy: input.editedBy,
    reason: cleanReason,
    previousGrandTotal: input.invoice.grandTotal,
    newGrandTotal: recalculated.grandTotal,
    previousLineCount: input.invoice.lines.length,
    newLineCount: recalculated.lines.length,
    previousLines: input.invoice.lines
  };

  const updatedInvoice: GSTInvoice = {
    ...input.invoice,
    lines: recalculated.lines,
    totalTaxableValue: recalculated.totalTaxableValue,
    totalCgst: recalculated.totalCgst,
    totalSgst: recalculated.totalSgst,
    totalIgst: recalculated.totalIgst,
    totalCess: recalculated.totalCess,
    roundOff: recalculated.roundOff,
    grandTotal: recalculated.grandTotal,
    amountPaid: 0,
    balanceDue: recalculated.grandTotal,
    status: 'UNPAID',
    editHistory: [historyEntry, ...(input.invoice.editHistory ?? [])],
    lastEditedAt: nowIso,
    lastEditedBy: input.editedBy,
    lastEditReason: cleanReason,
    ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {})
  };

  const balanceDelta = subMoney(recalculated.grandTotal, input.invoice.grandTotal);
  const targetRetailer = input.retailers.find((r) => r.id === input.invoice.retailerId) ?? null;
  const updatedRetailer = targetRetailer
    ? {
        ...targetRetailer,
        outstandingBalance: Math.max(0, addMoney(targetRetailer.outstandingBalance, balanceDelta))
      }
    : null;

  return {
    ok: true,
    updatedInvoice,
    updatedBatches: workingBatches,
    changedBatches,
    movements,
    updatedRetailer
  };
}
