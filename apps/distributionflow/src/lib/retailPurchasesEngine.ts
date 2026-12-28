import type {
  JournalEntry,
  ProductSKU,
  PurchaseBillExtractorSource,
  RetailExpiryDamageReturn,
  RetailPurchaseBill,
  RetailPurchaseDebitNote,
  RetailPurchaseLine,
  RetailSupplier,
  RetailSupplierPayment,
  RetailSupplierPriceHistoryPoint,
  StockMovement
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import { isValidGSTINWithChecksum, normalizeIndianPhoneForLinks } from './indianFormat';

export interface RetailPurchaseLineInput {
  sku: ProductSKU;
  billedQty: number;
  freeQty?: number;
  shortQty?: number;
  damagedQty?: number;
  unitRate: number;
  tradeDiscountPercent?: number;
  gstRate?: number;
  mrp?: number;
  batchNumber?: string;
  expiryDate?: string;
  shelfCode?: string;
}

export function createInlineRetailSupplier(input: {
  name: string;
  phone?: string;
  gstin?: string;
  stateCode?: string;
  creditDays?: number;
  leadTimeDays?: number;
  address?: string;
}): { ok: true; supplier: RetailSupplier } | { ok: false; error: string } {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: 'Supplier name must be at least 2 characters.' };
  }
  const cleanGstin = (input.gstin || '').trim().toUpperCase();
  if (cleanGstin && !isValidGSTINWithChecksum(cleanGstin)) {
    return { ok: false, error: `Invalid supplier GSTIN checksum: ${cleanGstin}.` };
  }
  const stateCode = cleanGstin ? cleanGstin.slice(0, 2) : (input.stateCode || '29').trim();
  return {
    ok: true,
    supplier: {
      id: generateDocumentId('rsup'),
      name: cleanName,
      phone: (input.phone || '').trim(),
      ...(cleanGstin ? { gstin: cleanGstin } : {}),
      stateCode,
      creditDays: Math.max(0, Math.floor(input.creditDays ?? 15)),
      leadTimeDays: Math.max(1, Math.floor(input.leadTimeDays ?? 2)),
      address: input.address?.trim() || undefined,
      active: true,
      createdAt: getIstDateTimeIso()
    }
  };
}

/** Finds the latest purchase bill from a supplier to power 1-tap "Same as Last Purchase". */
export function findLastPurchaseBillForSupplier(
  bills: RetailPurchaseBill[],
  supplierId: string
): RetailPurchaseBill | null {
  const matching = bills
    .filter((b) => b.supplierId === supplierId)
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.createdAt.localeCompare(a.createdAt));
  return matching[0] ?? null;
}

export function findLastPurchaseLineForSku(
  bills: RetailPurchaseBill[],
  skuId: string,
  supplierId?: string
): { unitRate: number; mrp: number; date: string } | null {
  const sorted = [...bills]
    .filter((b) => !supplierId || b.supplierId === supplierId)
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.createdAt.localeCompare(a.createdAt));

  for (const b of sorted) {
    const ln = b.lines.find((l) => l.skuId === skuId);
    if (ln) return { unitRate: ln.unitRate, mrp: ln.mrp, date: b.invoiceDate };
  }
  return null;
}

/**
 * Evaluates a single purchase line with:
 * - Free goods & schemes (`freeQty`)
 * - Trade discount (`tradeDiscountPercent`) & GST (intra/inter-state)
 * - Rate change vs last purchase, margin on current selling price, MRP change & suggested new selling price (capped at new MRP!)
 * - Short & damaged receiving check quantities
 */
export function evaluateRetailPurchaseLine(input: {
  line: RetailPurchaseLineInput;
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  previousPurchaseRate?: number;
  previousMrp?: number;
  targetMarginPercent?: number;
}): RetailPurchaseLine {
  const billedQty = Math.max(0, input.line.billedQty);
  const freeQty = Math.max(0, input.line.freeQty ?? 0);
  const totalInvoicedQty = billedQty + freeQty;
  const shortQty = Math.max(0, Math.min(totalInvoicedQty, input.line.shortQty ?? 0));
  const damagedQty = Math.max(0, Math.min(totalInvoicedQty - shortQty, input.line.damagedQty ?? 0));
  const receivedGoodQty = Math.max(0, Math.round((totalInvoicedQty - shortQty - damagedQty) * 1000) / 1000);

  const unitRate = roundMoney(Math.max(0, input.line.unitRate));
  const tradeDiscPct = Math.min(100, Math.max(0, input.line.tradeDiscountPercent ?? 0));
  const gstRate = Math.max(0, input.line.gstRate ?? input.line.sku.gstRate);

  const grossBilled = mulMoney(unitRate, billedQty);
  const discAmt = tradeDiscPct > 0 ? roundMoney((grossBilled * tradeDiscPct) / 100) : 0;
  const taxableValue = roundMoney(Math.max(0, subMoney(grossBilled, discAmt)));
  const totalGst = gstRate > 0 ? roundMoney((taxableValue * gstRate) / 100) : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  if (input.supplyType === 'INTER_STATE') {
    igstAmount = totalGst;
  } else {
    cgstAmount = roundMoney(totalGst / 2);
    sgstAmount = roundMoney(subMoney(totalGst, cgstAmount));
  }
  const lineTotal = roundMoney(addMoney(taxableValue, totalGst));

  // Effective landed cost per usable piece (factors in free goods & GST!)
  const effectiveLandedUnitCost =
    billedQty + freeQty > 0 ? roundMoney(lineTotal / (billedQty + freeQty)) : unitRate;

  const newMrp = roundMoney(input.line.mrp && input.line.mrp > 0 ? input.line.mrp : input.line.sku.mrp);
  const prevRate = input.previousPurchaseRate ?? (input.line.sku.purchasePrice > 0 ? input.line.sku.purchasePrice : undefined);
  const rateChangeINR = typeof prevRate === 'number' ? roundMoney(subMoney(unitRate, prevRate)) : undefined;
  const rateChangePercent =
    typeof prevRate === 'number' && prevRate > 0
      ? roundMoney(((unitRate - prevRate) / prevRate) * 100)
      : undefined;

  const prevMrp = input.previousMrp ?? (input.line.sku.mrp > 0 ? input.line.sku.mrp : undefined);
  const mrpChanged = typeof prevMrp === 'number' && Math.abs(newMrp - prevMrp) >= 0.01;

  const curSell = roundMoney(
    input.line.sku.sellingPrice > 0 ? input.line.sku.sellingPrice : newMrp
  );
  const marginOnCurrentPricePercent =
    curSell > 0 ? roundMoney(((curSell - effectiveLandedUnitCost) / curSell) * 100) : 0;

  // Suggest new selling price preserving prior or target margin (default 15%), strictly capped at printed new MRP!
  const targetMargin =
    typeof input.targetMarginPercent === 'number'
      ? input.targetMarginPercent
      : prevRate && curSell > prevRate
        ? Math.min(40, Math.max(8, roundMoney(((curSell - prevRate) / curSell) * 100)))
        : 15;
  const rawSuggested = targetMargin < 90 ? roundMoney(effectiveLandedUnitCost / (1 - targetMargin / 100)) : newMrp;
  const suggestedNewSellingPrice = roundMoney(Math.min(newMrp, Math.max(effectiveLandedUnitCost, rawSuggested)));

  return {
    skuId: input.line.sku.id,
    skuName: input.line.sku.name,
    hsnCode: input.line.sku.hsnCode,
    billedQty,
    freeQty,
    receivedGoodQty,
    shortQty,
    damagedQty,
    unitRate,
    tradeDiscountPercent: tradeDiscPct,
    gstRate,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    lineTotal,
    mrp: newMrp,
    previousPurchaseRate: prevRate,
    rateChangeINR,
    rateChangePercent,
    previousMrp: prevMrp,
    mrpChanged,
    currentSellingPrice: curSell,
    marginOnCurrentPricePercent,
    suggestedNewSellingPrice,
    batchNumber: input.line.batchNumber?.trim() || undefined,
    expiryDate: input.line.expiryDate?.trim() || undefined,
    shelfCode: input.line.shelfCode?.trim() || undefined
  };
}

/**
 * Records a Quick Purchase Bill (No PO required!) with:
 * - Automatic short/damaged Debit Note generation when shortQty or damagedQty > 0
 * - Append-only StockMovement entries for actual `receivedGoodQty` into the shared stock ledger
 * - Balanced Double-Entry Accounting JournalEntry (`1200 Inventory Dr` + `1300 ITC Dr` vs `2000 Accounts Payable Cr`)
 */
export function createRetailQuickPurchaseBill(input: {
  supplierInvoiceNo: string;
  supplier: RetailSupplier;
  outletId: string;
  shopStateCode: string;
  invoiceDate?: string;
  lines: RetailPurchaseLineInput[];
  historicalBills?: RetailPurchaseBill[];
  scanVerified?: boolean;
  scanSource?: PurchaseBillExtractorSource;
  irn?: string;
  notes?: string;
  createdBy: string;
  debitNoteSeq?: number;
}):
  | {
      ok: true;
      bill: RetailPurchaseBill;
      debitNote?: RetailPurchaseDebitNote;
      stockMovements: StockMovement[];
      journalEntry: JournalEntry;
    }
  | { ok: false; error: string } {
  const invNo = input.supplierInvoiceNo.trim();
  if (invNo.length < 2) return { ok: false, error: 'Enter a supplier invoice number.' };
  if (input.lines.length === 0) return { ok: false, error: 'Add at least one item line to save the purchase bill.' };

  const invoiceDate = input.invoiceDate ?? getIstDateIso();
  const dueDate = addDaysIst(invoiceDate, Math.max(0, input.supplier.creditDays));
  const supplyType: 'INTRA_STATE' | 'INTER_STATE' =
    input.supplier.stateCode && input.supplier.stateCode !== input.shopStateCode
      ? 'INTER_STATE'
      : 'INTRA_STATE';

  const evaluatedLines = input.lines.map((ln) => {
    const prev = findLastPurchaseLineForSku(input.historicalBills ?? [], ln.sku.id, input.supplier.id);
    return evaluateRetailPurchaseLine({
      line: ln,
      supplyType,
      previousPurchaseRate: prev?.unitRate,
      previousMrp: prev?.mrp
    });
  });

  const taxableValue = sumMoney(evaluatedLines.map((l) => l.taxableValue));
  const cgstAmount = sumMoney(evaluatedLines.map((l) => l.cgstAmount));
  const sgstAmount = sumMoney(evaluatedLines.map((l) => l.sgstAmount));
  const igstAmount = sumMoney(evaluatedLines.map((l) => l.igstAmount));
  const grandTotal = roundMoney(addMoney(taxableValue, sumMoney([cgstAmount, sgstAmount, igstAmount])));

  const billId = generateDocumentId('rpur');
  const nowIst = getIstDateTimeIso();

  // Auto-generate Debit Note for any short or damaged items found during Receiving Check!
  const discrepancyItems: RetailPurchaseDebitNote['items'] = [];
  for (const ln of evaluatedLines) {
    const claimQty = ln.shortQty + ln.damagedQty;
    if (claimQty <= 0) continue;
    const netUnitAfterDisc = roundMoney(ln.unitRate * (1 - ln.tradeDiscountPercent / 100));
    const taxab = mulMoney(netUnitAfterDisc, claimQty);
    const gst = ln.gstRate > 0 ? roundMoney((taxab * ln.gstRate) / 100) : 0;
    discrepancyItems.push({
      skuId: ln.skuId,
      skuName: ln.skuName,
      shortQty: ln.shortQty,
      damagedQty: ln.damagedQty,
      unitRate: netUnitAfterDisc,
      taxableAmount: taxab,
      gstAmount: gst,
      totalAmount: roundMoney(addMoney(taxab, gst))
    });
  }

  let debitNote: RetailPurchaseDebitNote | undefined;
  let debitNoteDeductionINR = 0;
  if (discrepancyItems.length > 0) {
    debitNoteDeductionINR = sumMoney(discrepancyItems.map((d) => d.totalAmount));
    const hasShort = discrepancyItems.some((d) => d.shortQty > 0);
    debitNote = {
      id: generateDocumentId('rpdn'),
      debitNoteNumber: `RF-DN-${String(input.debitNoteSeq ?? 1).padStart(5, '0')}`,
      purchaseBillId: billId,
      supplierInvoiceNo: invNo,
      supplierId: input.supplier.id,
      supplierName: input.supplier.name,
      date: invoiceDate,
      reason: hasShort ? 'SHORT_RECEIPT' : 'DAMAGED_ON_ARRIVAL',
      items: discrepancyItems,
      totalDebitINR: debitNoteDeductionINR,
      notes: 'Auto-generated during RetailFlow receiving check',
      createdBy: input.createdBy,
      createdAt: nowIst,
      syncStatus: 'LOCAL_ONLY'
    };
  }

  const netPayableINR = roundMoney(Math.max(0, subMoney(grandTotal, debitNoteDeductionINR)));

  const bill: RetailPurchaseBill = {
    id: billId,
    supplierInvoiceNo: invNo,
    supplierId: input.supplier.id,
    supplierName: input.supplier.name,
    supplierGstin: input.supplier.gstin,
    outletId: input.outletId,
    invoiceDate,
    dueDate,
    supplyType,
    lines: evaluatedLines,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal,
    debitNoteDeductionINR,
    netPayableINR,
    amountPaidINR: 0,
    balanceDueINR: netPayableINR,
    status: netPayableINR === 0 ? 'PAID' : 'UNPAID',
    ...(input.scanVerified ? { scanVerified: true, scanSource: input.scanSource } : {}),
    ...(input.irn ? { irn: input.irn } : {}),
    ...(debitNote ? { linkedDebitNoteId: debitNote.id } : {}),
    notes: input.notes?.trim() || undefined,
    createdBy: input.createdBy,
    createdAt: nowIst,
    syncStatus: 'LOCAL_ONLY'
  };

  // Append-only StockMovement entries for actual usable received qty (`receivedGoodQty`)!
  const stockMovements: StockMovement[] = evaluatedLines
    .filter((l) => l.receivedGoodQty > 0)
    .map((ln, idx) => ({
      id: `${billId}_pmv_${idx + 1}`,
      skuId: ln.skuId,
      batchId: ln.batchNumber ? `batch-${ln.skuId}-${ln.batchNumber}` : `shop-${input.outletId}-${ln.skuId}`,
      warehouseId: input.outletId,
      type: 'PURCHASE_IN',
      quantityDelta: ln.receivedGoodQty,
      reason: `RetailFlow Purchase ${invNo} (${input.supplier.name})${ln.freeQty > 0 ? ` incl. ${ln.freeQty} free` : ''}`,
      createdBy: input.createdBy,
      createdAt: nowIst
    }));

  // Balanced Double-Entry JournalEntry for net received purchase
  const totalItc = sumMoney([cgstAmount, sgstAmount, igstAmount]);
  const debitItcAdj = debitNote ? sumMoney(debitNote.items.map((d) => d.gstAmount)) : 0;
  const netItc = roundMoney(Math.max(0, subMoney(totalItc, debitItcAdj)));
  const netInventory = roundMoney(Math.max(0, subMoney(netPayableINR, netItc)));

  const jLines: JournalEntry['lines'] = [];
  if (netInventory > 0) {
    jLines.push({ accountCode: '1200', accountName: 'Merchandise Inventory (RetailFlow)', accountType: 'ASSET', debit: netInventory, credit: 0 });
  }
  if (netItc > 0) {
    jLines.push({ accountCode: '1300', accountName: 'Input GST Receivable (ITC)', accountType: 'ASSET', debit: netItc, credit: 0 });
  }
  jLines.push({
    accountCode: '2000',
    accountName: `Accounts Payable (${input.supplier.name})`,
    accountType: 'LIABILITY',
    debit: 0,
    credit: netPayableINR
  });

  const journalEntry: JournalEntry = {
    id: `${billId}_jv`,
    voucherNumber: `RF-PUR-${invNo.replace(/[^A-Za-z0-9]/g, '').slice(-6) || billId.slice(-6)}`,
    date: invoiceDate,
    sourceType: 'PURCHASE_BILL',
    sourceId: billId,
    narration: `RetailFlow Purchase ${invNo} — ${input.supplier.name}${debitNote ? ` (less ${debitNote.debitNoteNumber})` : ''}`,
    lines: jLines,
    totalDebit: netPayableINR,
    totalCredit: netPayableINR,
    createdBy: input.createdBy
  };

  return { ok: true, bill, debitNote, stockMovements, journalEntry };
}

/** Creates an Expiry / Damage Return to supplier with Credit-Note tracker & append-only stock deduction. */
export function createRetailExpiryDamageReturn(input: {
  returnSeq: number;
  supplier: RetailSupplier;
  outletId: string;
  kind: 'EXPIRY' | 'DAMAGE';
  items: Array<{
    sku: ProductSKU;
    qty: number;
    unitCostINR?: number;
    batchNumber?: string;
    expiryDate?: string;
  }>;
  createdBy: string;
  dateIso?: string;
}): {
  returnDoc: RetailExpiryDamageReturn;
  stockMovements: StockMovement[];
} {
  const dateIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const retId = generateDocumentId('rexp');
  const retNum = `RF-RET-${String(input.returnSeq).padStart(5, '0')}`;

  const lines = input.items
    .filter((i) => i.qty > 0)
    .map((i) => {
      const cost = roundMoney(i.unitCostINR && i.unitCostINR > 0 ? i.unitCostINR : i.sku.purchasePrice);
      return {
        skuId: i.sku.id,
        skuName: i.sku.name,
        batchNumber: i.batchNumber,
        expiryDate: i.expiryDate,
        qty: i.qty,
        unitCostINR: cost,
        totalValueINR: mulMoney(cost, i.qty)
      };
    });

  const totalReturnValueINR = sumMoney(lines.map((l) => l.totalValueINR));
  const returnDoc: RetailExpiryDamageReturn = {
    id: retId,
    returnNumber: retNum,
    supplierId: input.supplier.id,
    supplierName: input.supplier.name,
    outletId: input.outletId,
    date: dateIso,
    kind: input.kind,
    items: lines,
    totalReturnValueINR,
    creditNoteStatus: 'PENDING_CN',
    createdBy: input.createdBy,
    createdAt: nowIst,
    syncStatus: 'LOCAL_ONLY'
  };

  const stockMovements: StockMovement[] = lines.map((ln, idx) => ({
    id: `${retId}_rmv_${idx + 1}`,
    skuId: ln.skuId,
    batchId: ln.batchNumber ? `batch-${ln.skuId}-${ln.batchNumber}` : `shop-${input.outletId}-${ln.skuId}`,
    warehouseId: input.outletId,
    type: input.kind === 'EXPIRY' ? 'EXPIRY_WRITE_OFF' : 'DAMAGE',
    quantityDelta: -ln.qty,
    reason: `Supplier ${input.kind} Return ${retNum} (${input.supplier.name})`,
    createdBy: input.createdBy,
    createdAt: nowIst
  }));

  return { returnDoc, stockMovements };
}

export function updateExpiryReturnCreditNoteStatus(
  retDoc: RetailExpiryDamageReturn,
  status: RetailExpiryDamageReturn['creditNoteStatus'],
  supplierCreditNoteNo?: string,
  creditNoteAmountINR?: number,
  receivedDate?: string
): RetailExpiryDamageReturn {
  return {
    ...retDoc,
    creditNoteStatus: status,
    supplierCreditNoteNo: supplierCreditNoteNo?.trim() || retDoc.supplierCreditNoteNo,
    creditNoteAmountINR: typeof creditNoteAmountINR === 'number' ? roundMoney(creditNoteAmountINR) : retDoc.creditNoteAmountINR,
    receivedDate: receivedDate || (status !== 'PENDING_CN' ? getIstDateIso() : retDoc.receivedDate)
  };
}

/** Matches a Cash / UPI / Cheque supplier payment to unpaid bills (explicit billIds or FIFO oldest due first) & posts balanced JournalEntry. */
export function recordRetailSupplierPayment(input: {
  paymentSeq: number;
  supplier: RetailSupplier;
  bills: RetailPurchaseBill[];
  amountINR: number;
  mode: 'CASH' | 'UPI' | 'CHEQUE';
  referenceNo?: string;
  chequeNumber?: string;
  chequeDate?: string;
  preferredBillIds?: string[];
  recordedBy: string;
  dateIso?: string;
}):
  | {
      ok: true;
      payment: RetailSupplierPayment;
      updatedBills: RetailPurchaseBill[];
      journalEntry: JournalEntry;
    }
  | { ok: false; error: string } {
  const amt = roundMoney(Math.max(0, input.amountINR));
  if (amt <= 0) return { ok: false, error: 'Enter a supplier payment amount greater than ₹0.' };
  if (input.mode === 'CHEQUE' && !(input.chequeNumber || '').trim()) {
    return { ok: false, error: 'Cheque payment requires a cheque number.' };
  }

  const todayIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const prefSet = new Set(input.preferredBillIds ?? []);

  const supplierBills = input.bills
    .filter((b) => b.supplierId === input.supplier.id && b.balanceDueINR > 0)
    .sort((a, b) => {
      const aPref = prefSet.has(a.id) ? 0 : 1;
      const bPref = prefSet.has(b.id) ? 0 : 1;
      return aPref - bPref || a.dueDate.localeCompare(b.dueDate) || a.invoiceDate.localeCompare(b.invoiceDate);
    });

  let remaining = amt;
  const matchedBillIds: string[] = [];
  const billUpdates = new Map<string, RetailPurchaseBill>();

  for (const b of supplierBills) {
    if (remaining <= 0) break;
    const apply = roundMoney(Math.min(b.balanceDueINR, remaining));
    remaining = roundMoney(subMoney(remaining, apply));
    const nextPaid = addMoney(b.amountPaidINR, apply);
    const nextBal = roundMoney(subMoney(b.balanceDueINR, apply));
    matchedBillIds.push(b.id);
    billUpdates.set(b.id, {
      ...b,
      amountPaidINR: nextPaid,
      balanceDueINR: nextBal,
      status: nextBal <= 0 ? 'PAID' : 'PARTIAL'
    });
  }

  const updatedBills = input.bills.map((b) => billUpdates.get(b.id) ?? b);
  const payId = generateDocumentId('rspay');
  const voucherNumber = `RF-SPAY-${String(input.paymentSeq).padStart(5, '0')}`;

  const payment: RetailSupplierPayment = {
    id: payId,
    voucherNumber,
    supplierId: input.supplier.id,
    supplierName: input.supplier.name,
    date: todayIso,
    amountINR: amt,
    mode: input.mode,
    referenceNo: input.referenceNo?.trim() || undefined,
    chequeNumber: input.chequeNumber?.trim() || undefined,
    chequeDate: input.chequeDate?.trim() || undefined,
    matchedBillIds,
    unallocatedINR: remaining,
    recordedBy: input.recordedBy,
    createdAt: nowIst,
    syncStatus: 'LOCAL_ONLY'
  };

  const creditAcc = input.mode === 'CASH' ? '1000' : '1010';
  const creditName = input.mode === 'CASH' ? 'Cash in Hand' : 'Bank & UPI Accounts';
  const journalEntry: JournalEntry = {
    id: `${payId}_jv`,
    voucherNumber,
    date: todayIso,
    sourceType: 'SUPPLIER_PAYMENT',
    sourceId: payId,
    narration: `Supplier Payment ${voucherNumber} to ${input.supplier.name} (${input.mode}${input.chequeNumber ? ` #${input.chequeNumber}` : ''})`,
    lines: [
      { accountCode: '2000', accountName: `Accounts Payable (${input.supplier.name})`, accountType: 'LIABILITY', debit: amt, credit: 0 },
      { accountCode: creditAcc, accountName: creditName, accountType: 'ASSET', debit: 0, credit: amt }
    ],
    totalDebit: amt,
    totalCredit: amt,
    createdBy: input.recordedBy
  };

  return { ok: true, payment, updatedBills, journalEntry };
}

/** Builds chronological Supplier Price History per SKU (or across all SKUs). */
export function buildSupplierPriceHistory(
  bills: RetailPurchaseBill[],
  skuId?: string
): RetailSupplierPriceHistoryPoint[] {
  const pts: RetailSupplierPriceHistoryPoint[] = [];
  for (const b of bills) {
    for (const ln of b.lines) {
      if (skuId && ln.skuId !== skuId) continue;
      const totalQty = ln.billedQty + ln.freeQty;
      const effCost = totalQty > 0 ? roundMoney(ln.lineTotal / totalQty) : ln.unitRate;
      pts.push({
        date: b.invoiceDate,
        supplierId: b.supplierId,
        supplierName: b.supplierName,
        invoiceNo: b.supplierInvoiceNo,
        skuId: ln.skuId,
        skuName: ln.skuName,
        unitRate: ln.unitRate,
        tradeDiscountPercent: ln.tradeDiscountPercent,
        effectiveUnitCost: effCost,
        mrp: ln.mrp
      });
    }
  }
  return pts.sort((a, b) => b.date.localeCompare(a.date));
}

export function buildSupplierPayableSummary(
  suppliers: RetailSupplier[],
  bills: RetailPurchaseBill[],
  asOfDateIso: string = getIstDateIso()
): Array<{
  supplierId: string;
  supplierName: string;
  phone: string;
  creditDays: number;
  unpaidBillsCount: number;
  totalBalanceDueINR: number;
  overdueAmountINR: number;
  whatsappHref: string;
}> {
  return suppliers.map((s) => {
    const open = bills.filter((b) => b.supplierId === s.id && b.balanceDueINR > 0);
    const totalBalanceDueINR = sumMoney(open.map((b) => b.balanceDueINR));
    const overdueAmountINR = sumMoney(open.filter((b) => b.dueDate < asOfDateIso).map((b) => b.balanceDueINR));
    const phone = normalizeIndianPhoneForLinks(s.phone);
    return {
      supplierId: s.id,
      supplierName: s.name,
      phone: s.phone,
      creditDays: s.creditDays,
      unpaidBillsCount: open.length,
      totalBalanceDueINR,
      overdueAmountINR,
      whatsappHref: phone ? `https://wa.me/${phone}` : ''
    };
  });
}
