import type {
  JournalEntry,
  PaymentMode,
  ProductSKU,
  RecordExceptionFlag,
  RetailBill,
  RetailBillLine,
  RetailCreditNote,
  RetailGstStatus,
  RetailPinCredential,
  RetailPriceTier,
  RetailShift,
  RetailTill,
  StockMovement
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { resolveRetailDocumentType } from './retailFlowConfig';
import { verifyManagerPinOverride } from './retailPinAuth';
import { skuSupportsChannel } from './entitlementsEngine';

// Built-in English <-> Devanagari Hindi <-> Common Kirana Nicknames dictionary for instant counter search!
const LOCAL_NICKNAME_SYNONYMS: ReadonlyArray<readonly string[]> = [
  ['sugar', 'चीनी', 'शक्कर', 'chini', 'shakkar'],
  ['oil', 'तेल', 'tel', 'sunflower', 'mustard', 'सरसों'],
  ['flour', 'atta', 'आटा', 'गेहूँ', 'wheat'],
  ['rice', 'चावल', 'chawal', 'basmati', 'बासमती'],
  ['soap', 'साबुन', 'sabun', 'detergent', 'सर्फ़'],
  ['tea', 'चाय', 'chai', 'patti', 'पत्ती'],
  ['milk', 'दूध', 'doodh', 'curd', 'दही'],
  ['salt', 'नमक', 'namak'],
  ['lentil', 'dal', 'दाल', 'toor', 'तूर', 'moong', 'मूँग'],
  ['biscuit', 'बिस्कुट', 'cookies'],
  ['toothpaste', 'मंजन', 'पेस्ट', 'colgate'],
  ['shampoo', 'शैम्पू'],
  ['wire', 'तार', 'cable', 'केबल'],
  ['bulb', 'बल्ब', 'led', 'एलईडी'],
  ['shirt', 'शर्ट', 'कमीज़', 'kurta', 'कुर्ता'],
  ['shoe', 'जूता', 'जूते', 'chappal', 'चप्पल', 'footwear']
];

export function searchRetailCatalogue(
  products: ProductSKU[],
  rawQuery: string,
  includeAllChannelsIfNoRetailTagged: boolean = true
): ProductSKU[] {
  const active = products.filter((p) => p.active);
  const retailTagged = active.filter((p) => skuSupportsChannel(p, 'retail'));
  const pool = retailTagged.length > 0 || !includeAllChannelsIfNoRetailTagged ? retailTagged : active;

  const q = rawQuery.trim().toLowerCase();
  if (!q) return pool;

  // Expand query terms with built-in English/Hindi/nickname synonyms
  const expandedTerms = new Set<string>([q]);
  for (const group of LOCAL_NICKNAME_SYNONYMS) {
    if (group.some((syn) => syn.toLowerCase().includes(q) || q.includes(syn.toLowerCase()))) {
      for (const syn of group) expandedTerms.add(syn.toLowerCase());
    }
  }

  // Exact barcode / SKU code hits come first for instant USB/camera scanning!
  const exact: ProductSKU[] = [];
  const partial: ProductSKU[] = [];

  for (const sku of pool) {
    const bc = (sku.barcode || '').trim().toLowerCase();
    const code = (sku.skuCode || '').trim().toLowerCase();
    if (bc === q || code === q) {
      exact.push(sku);
      continue;
    }
    const hay = [
      sku.name,
      sku.brand,
      sku.category,
      sku.skuCode,
      sku.barcode,
      ...(sku.localNicknames ?? [])
    ]
      .join(' ')
      .toLowerCase();

    let matched = false;
    for (const term of expandedTerms) {
      if (hay.includes(term)) {
        matched = true;
        break;
      }
    }
    if (matched) partial.push(sku);
  }

  return [...exact, ...partial];
}

/** Computes loose/weighed item quantity (in KG or LTR) from a rupee amount (e.g. ₹50 of ₹48/kg sugar -> 1.042 kg). */
export function computeLooseQtyFromRupeeAmount(rupeeAmount: number, ratePerUnit: number): number {
  if (rupeeAmount <= 0 || ratePerUnit <= 0) return 0;
  return Math.round((rupeeAmount / ratePerUnit) * 1000) / 1000;
}

/** Converts grams/millilitres into KG/LTR cleanly. */
export function convertGramsToKg(grams: number): number {
  if (grams <= 0) return 0;
  return Math.round((grams / 1000) * 1000) / 1000;
}

/** Resolves highest applicable quantity slab discount percent for a SKU & quantity. */
export function resolveQuantitySlabDiscount(sku: ProductSKU, qty: number): number {
  const slabs = sku.quantitySlabs ?? [];
  if (slabs.length === 0 || qty <= 0) return 0;
  let best = 0;
  for (const s of slabs) {
    if (qty >= s.minQty && s.discountPercent > best) {
      best = s.discountPercent;
    }
  }
  return Math.min(100, Math.max(0, best));
}

/** Resolves shelf MRP-inclusive unit price for a SKU under the active Customer Price Tier. */
export function resolveRetailTierUnitPrice(sku: ProductSKU, tier: RetailPriceTier): number {
  const explicit = sku.tierPrices?.[tier];
  if (typeof explicit === 'number' && explicit > 0) return roundMoney(explicit);
  if (tier === 'WHOLESALE_BULK') {
    return roundMoney(Math.min(sku.mrp, sku.sellingPrice > 0 ? sku.sellingPrice : sku.mrp * 0.92));
  }
  if (tier === 'VIP_REGULAR') {
    const base = sku.sellingPrice > 0 ? Math.min(sku.mrp, sku.sellingPrice) : sku.mrp;
    return roundMoney(base * 0.97);
  }
  // RETAIL_STANDARD defaults to sellingPrice capped at printed MRP
  return roundMoney(sku.sellingPrice > 0 ? Math.min(sku.mrp, sku.sellingPrice) : sku.mrp);
}

export interface RetailCartInputLine {
  sku: ProductSKU;
  qty: number;
  customUnitPriceInclusive?: number;
  mrpOverrideReason?: string;
  weightGrams?: number;
}

/**
 * Computes MRP-inclusive line totals, slab discounts, exact paise GST split (REGULAR vs COMPOSITION/UNREGISTERED),
 * strict printed MRP guard (blocks selling packaged items above printed MRP unless mrpOverrideReason >= 5 chars),
 * and automatic ₹1 round-off!
 */
export function calculateRetailBillTotals(input: {
  items: RetailCartInputLine[];
  gstStatus: RetailGstStatus;
  priceTier: RetailPriceTier;
  isInterState?: boolean;
  extraBillDiscountPercent?: number;
}):
  | {
      ok: true;
      lines: RetailBillLine[];
      subtotalInclusive: number;
      totalDiscountINR: number;
      totalTaxableValue: number;
      totalCgst: number;
      totalSgst: number;
      totalIgst: number;
      rawTotal: number;
      roundOff: number;
      grandTotal: number;
      mrpOverrideUsed: boolean;
      mrpOverrideReasons: string[];
    }
  | { ok: false; error: string; blockedSkuId?: string } {
  if (input.items.length === 0) {
    return { ok: false, error: 'Add at least one item to create a bill.' };
  }

  const lines: RetailBillLine[] = [];
  const mrpOverrideReasons: string[] = [];

  for (const item of input.items) {
    if (item.qty <= 0 || !Number.isFinite(item.qty)) {
      return { ok: false, error: `Invalid quantity for ${item.sku.name}.`, blockedSkuId: item.sku.id };
    }

    const baseUnitPrice =
      typeof item.customUnitPriceInclusive === 'number' && item.customUnitPriceInclusive >= 0
        ? roundMoney(item.customUnitPriceInclusive)
        : resolveRetailTierUnitPrice(item.sku, input.priceTier);

    // STRICT MRP GUARD: Never sell a packaged item above printed MRP without a recorded exception reason!
    const isPackaged = !item.sku.isLooseItem;
    const printedMrp = roundMoney(item.sku.mrp);
    if (isPackaged && printedMrp > 0 && toPaise(baseUnitPrice) > toPaise(printedMrp)) {
      const cleanReason = (item.mrpOverrideReason || '').trim();
      if (cleanReason.length < 5) {
        return {
          ok: false,
          blockedSkuId: item.sku.id,
          error: `MRP Guard: Cannot sell packaged item "${item.sku.name}" at ₹${baseUnitPrice.toFixed(2)} above printed MRP ₹${printedMrp.toFixed(2)} without a recorded exception reason (min 5 chars).`
        };
      }
      mrpOverrideReasons.push(`${item.sku.name}: ${cleanReason}`);
    }

    const slabPct = resolveQuantitySlabDiscount(item.sku, item.qty);
    const extraPct = Math.min(25, Math.max(0, Number.isFinite(input.extraBillDiscountPercent) ? Number(input.extraBillDiscountPercent) : 0));
    const effectiveDiscPct = Math.min(50, slabPct + extraPct);
    const grossInclusive = mulMoney(baseUnitPrice, item.qty);
    const lineDiscountINR = effectiveDiscPct > 0 ? roundMoney((grossInclusive * effectiveDiscPct) / 100) : 0;
    const netInclusive = roundMoney(Math.max(0, subMoney(grossInclusive, lineDiscountINR)));

    let taxableValue = netInclusive;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;
    const effectiveGstRate = input.gstStatus === 'REGULAR' ? Math.max(0, item.sku.gstRate) : 0;

    if (effectiveGstRate > 0 && netInclusive > 0) {
      // Exact MRP-inclusive back-calculation with paise reconciliation so taxable + tax === netInclusive!
      taxableValue = roundMoney((netInclusive * 100) / (100 + effectiveGstRate));
      const totalTax = roundMoney(subMoney(netInclusive, taxableValue));
      if (input.isInterState) {
        igstAmount = totalTax;
      } else {
        cgstAmount = roundMoney(totalTax / 2);
        sgstAmount = roundMoney(subMoney(totalTax, cgstAmount)); // avoids 1-paise split rounding drift!
      }
    }

    lines.push({
      skuId: item.sku.id,
      skuCode: item.sku.skuCode,
      barcode: item.sku.barcode,
      skuName: item.sku.name,
      hsnCode: item.sku.hsnCode,
      qty: item.qty,
      uom: item.sku.isLooseItem ? (item.sku.looseUnit ?? 'KG') : item.sku.uom,
      isLooseItem: item.sku.isLooseItem,
      weightGrams: item.weightGrams,
      mrp: printedMrp,
      unitPriceInclusive: baseUnitPrice,
      slabDiscountPercent: slabPct,
      lineDiscountINR,
      taxableValue,
      gstRate: effectiveGstRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      lineTotal: netInclusive,
      ...(item.mrpOverrideReason?.trim() ? { mrpOverrideReason: item.mrpOverrideReason.trim() } : {})
    });
  }

  const subtotalInclusive = sumMoney(lines.map((l) => addMoney(l.lineTotal, l.lineDiscountINR)));
  const totalDiscountINR = sumMoney(lines.map((l) => l.lineDiscountINR));
  const totalTaxableValue = sumMoney(lines.map((l) => l.taxableValue));
  const totalCgst = sumMoney(lines.map((l) => l.cgstAmount));
  const totalSgst = sumMoney(lines.map((l) => l.sgstAmount));
  const totalIgst = sumMoney(lines.map((l) => l.igstAmount));
  const rawTotal = sumMoney(lines.map((l) => l.lineTotal));
  const grandTotal = Math.round(rawTotal);
  const roundOff = roundMoney(grandTotal - rawTotal);

  return {
    ok: true,
    lines,
    subtotalInclusive,
    totalDiscountINR,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    totalIgst,
    rawTotal,
    roundOff,
    grandTotal,
    mrpOverrideUsed: mrpOverrideReasons.length > 0,
    mrpOverrideReasons
  };
}

/** Deterministic tamper-detection hash chaining every bill to the previous bill on the till. */
export function computeRetailBillHash(bill: {
  billNumber: string;
  tillId: string;
  billDate: string;
  grandTotal: number;
  totalTaxableValue: number;
  lineCount: number;
  previousBillHash: string;
}): string {
  const canonical = [
    bill.billNumber,
    bill.tillId,
    bill.billDate,
    toPaise(bill.grandTotal),
    toPaise(bill.totalTaxableValue),
    bill.lineCount,
    bill.previousBillHash || 'GENESIS'
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `RFH-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyRetailBillHashChain(
  billsInOrder: RetailBill[]
): { valid: boolean; brokenBillNumber?: string; checkedCount: number } {
  const sorted = [...billsInOrder].sort((a, b) => a.billSeq - b.billSeq);
  let expectedPrev = 'GENESIS';
  for (const b of sorted) {
    if (b.previousBillHash !== expectedPrev) {
      return { valid: false, brokenBillNumber: b.billNumber, checkedCount: sorted.length };
    }
    const recomputed = computeRetailBillHash({
      billNumber: b.billNumber,
      tillId: b.tillId,
      billDate: b.billDate,
      grandTotal: b.grandTotal,
      totalTaxableValue: b.totalTaxableValue,
      lineCount: b.lines.length,
      previousBillHash: b.previousBillHash
    });
    if (recomputed !== b.billHash) {
      return { valid: false, brokenBillNumber: b.billNumber, checkedCount: sorted.length };
    }
    expectedPrev = b.billHash;
  }
  return { valid: true, checkedCount: sorted.length };
}

/**
 * Creates an offline-first RetailBill with:
 * - Never-repeating per-till bill sequence (`RF-T1-00001`)
 * - Deterministic tamper-detection hash linked to previous bill
 * - Idempotency key for safe offline retries
 * - Append-only StockMovement entries for the shared core stock ledger
 * - Balanced Double-Entry JournalEntry for the shared core accounting engine
 * Billing NEVER fails due to low/zero stock or offline status!
 */
export function createRetailPosBill(input: {
  till: RetailTill;
  shiftId: string;
  gstStatus: RetailGstStatus;
  priceTier: RetailPriceTier;
  items: RetailCartInputLine[];
  paymentMode: PaymentMode;
  amountTendered?: number;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  cashierUid: string;
  cashierName: string;
  exchangeCreditNote?: RetailCreditNote | null;
  billDateIso?: string;
  extraBillDiscountPercent?: number;
  splitCashINR?: number;
  isCreditSale?: boolean;
}):
  | {
      ok: true;
      bill: RetailBill;
      updatedTill: RetailTill;
      stockMovements: StockMovement[];
      journalEntry: JournalEntry;
    }
  | { ok: false; error: string } {
  const calc = calculateRetailBillTotals({
    items: input.items,
    gstStatus: input.gstStatus,
    priceTier: input.priceTier,
    extraBillDiscountPercent: input.extraBillDiscountPercent
  });
  if (!calc.ok) return { ok: false, error: calc.error };

  const billDate = input.billDateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const nextSeq = Math.max(0, Math.floor(input.till.lastBillSeq)) + 1;
  const billNumber = `${input.till.seriesPrefix}-${String(nextSeq).padStart(5, '0')}`;
  const previousBillHash = input.till.lastBillHash || 'GENESIS';

  const exchangeCreditApplied = input.exchangeCreditNote
    ? roundMoney(Math.min(calc.grandTotal, Math.max(0, input.exchangeCreditNote.totalCreditINR)))
    : 0;
  const netPayable = roundMoney(Math.max(0, subMoney(calc.grandTotal, exchangeCreditApplied)));
  const tendered = typeof input.amountTendered === 'number' ? roundMoney(input.amountTendered) : netPayable;
  const changeReturned = roundMoney(Math.max(0, subMoney(tendered, netPayable)));

  const billHash = computeRetailBillHash({
    billNumber,
    tillId: input.till.id,
    billDate,
    grandTotal: calc.grandTotal,
    totalTaxableValue: calc.totalTaxableValue,
    lineCount: calc.lines.length,
    previousBillHash
  });

  const billId = generateDocumentId('rbill');
  const idempotencyKey = `rf_${input.till.id}_${nextSeq}_${billHash}`;

  const exceptionOverride: RecordExceptionFlag | undefined = calc.mrpOverrideUsed
    ? {
        exceptionId: generateDocumentId('exc-mrp'),
        type: 'BELOW_COST_RATE',
        reason: `MRP Override: ${calc.mrpOverrideReasons.join('; ')}`.slice(0, 240),
        status: 'APPROVED',
        requestedBy: input.cashierName,
        requestedByUid: input.cashierUid,
        approvedBy: input.cashierName,
        approvedByUid: input.cashierUid,
        createdAt: nowIst
      }
    : undefined;

  const bill: RetailBill = {
    id: billId,
    idempotencyKey,
    billNumber,
    billSeq: nextSeq,
    outletId: input.till.outletId,
    tillId: input.till.id,
    shiftId: input.shiftId,
    documentType: resolveRetailDocumentType(input.gstStatus),
    gstStatus: input.gstStatus,
    billDate,
    createdAt: nowIst,
    cashierUid: input.cashierUid,
    cashierName: input.cashierName,
    customerId: input.customerId,
    customerName: input.customerName?.trim() || 'Walk-In Customer',
    customerPhone: input.customerPhone?.trim() || undefined,
    priceTier: input.priceTier,
    lines: calc.lines,
    subtotalInclusive: calc.subtotalInclusive,
    totalDiscountINR: calc.totalDiscountINR,
    totalTaxableValue: calc.totalTaxableValue,
    totalCgst: calc.totalCgst,
    totalSgst: calc.totalSgst,
    totalIgst: calc.totalIgst,
    roundOff: calc.roundOff,
    grandTotal: calc.grandTotal,
    paymentMode: input.paymentMode,
    ...(typeof input.splitCashINR === 'number' && input.splitCashINR > 0 && input.splitCashINR < calc.grandTotal
      ? {
          splitCashINR: roundMoney(input.splitCashINR),
          splitUpiINR: roundMoney(subMoney(calc.grandTotal, roundMoney(input.splitCashINR)))
        }
      : {}),
    ...(input.isCreditSale ? { isCreditSale: true } : {}),
    amountTendered: tendered,
    changeReturned,
    previousBillHash,
    billHash,
    status: 'ACTIVE',
    ...(input.exchangeCreditNote
      ? {
          exchangeCreditNoteId: input.exchangeCreditNote.id,
          exchangeCreditAppliedINR: exchangeCreditApplied
        }
      : {}),
    ...(exceptionOverride ? { exceptionOverride } : {}),
    syncStatus: 'LOCAL_ONLY'
  };

  const updatedTill: RetailTill = {
    ...input.till,
    lastBillSeq: nextSeq,
    lastBillHash: billHash
  };

  // Append-only shared stock ledger movements
  const stockMovements: StockMovement[] = calc.lines.map((ln, idx) => ({
    id: `${billId}_mv_${idx + 1}`,
    skuId: ln.skuId,
    batchId: `shop-${input.till.outletId}-${ln.skuId}`,
    warehouseId: input.till.outletId,
    type: 'SALES_OUT',
    quantityDelta: -ln.qty,
    reason: `RetailFlow Bill ${billNumber}`,
    createdBy: input.cashierName,
    createdAt: nowIst
  }));

  // Balanced Double-Entry Accounting Journal for the shared core accounts
  const totalGst = roundMoney(addMoney(addMoney(calc.totalCgst, calc.totalSgst), calc.totalIgst));
  const salesRevCredit = roundMoney(subMoney(calc.grandTotal, totalGst));
  const isSplitTender =
    !input.isCreditSale &&
    typeof input.splitCashINR === 'number' &&
    input.splitCashINR > 0 &&
    input.splitCashINR < calc.grandTotal;
  const splitCashAmt = isSplitTender ? roundMoney(input.splitCashINR!) : 0;
  const splitUpiAmt = isSplitTender ? roundMoney(subMoney(calc.grandTotal, splitCashAmt)) : 0;

  const debitLines: JournalEntry['lines'] = input.isCreditSale
    ? [
        {
          accountCode: '1200',
          accountName: 'Accounts Receivable (Customer Khata)',
          accountType: 'ASSET',
          debit: calc.grandTotal,
          credit: 0
        }
      ]
    : isSplitTender
      ? [
          {
            accountCode: '1000',
            accountName: 'Cash in Hand',
            accountType: 'ASSET',
            debit: splitCashAmt,
            credit: 0
          },
          {
            accountCode: '1010',
            accountName: 'Bank & UPI Accounts',
            accountType: 'ASSET',
            debit: splitUpiAmt,
            credit: 0
          }
        ]
      : [
          {
            accountCode: input.paymentMode === 'CASH' ? '1000' : '1010',
            accountName: input.paymentMode === 'CASH' ? 'Cash in Hand' : 'Bank & UPI Accounts',
            accountType: 'ASSET',
            debit: calc.grandTotal,
            credit: 0
          }
        ];

  const journalLines: JournalEntry['lines'] = [
    ...debitLines,
    {
      accountCode: '4000',
      accountName: 'Sales Revenue (RetailFlow)',
      accountType: 'REVENUE',
      debit: 0,
      credit: salesRevCredit
    }
  ];
  if (totalGst > 0) {
    journalLines.push({
      accountCode: '2100',
      accountName: 'Output GST Payable',
      accountType: 'LIABILITY',
      debit: 0,
      credit: totalGst
    });
  }

  const journalEntry: JournalEntry = {
    id: `${billId}_jrnl`,
    voucherNumber: `RF-JV-${billNumber}`,
    date: billDate,
    sourceType: 'GST_INVOICE',
    sourceId: bill.id,
    narration: `RetailFlow ${bill.documentType} ${billNumber} (${bill.paymentMode})`,
    lines: journalLines,
    totalDebit: calc.grandTotal,
    totalCredit: calc.grandTotal,
    createdBy: input.cashierName
  };

  return { ok: true, bill, updatedTill, stockMovements, journalEntry };
}

/**
 * Processes a Retail Return, Exchange, or Void:
 * - Strictly requires reason (>= 5 chars) AND verified Owner/Manager PIN.
 * - NEVER deletes the original bill — marks VOIDED / RETURNED / PARTIAL_RETURN and issues an immutable RetailCreditNote + append-only return stock movements + reversing journal entry!
 */
export function processRetailReturnOrVoid(input: {
  originalBill: RetailBill;
  kind: 'RETURN' | 'EXCHANGE' | 'VOID';
  returnLineQuantities?: Record<string, number>; // skuId -> qty to return (full bill if VOID or omitted)
  reason: string;
  managerPin: string;
  credentials: RetailPinCredential[];
  creditNoteSeq: number;
  nowMs?: number;
}):
  | {
      ok: true;
      updatedBill: RetailBill;
      creditNote: RetailCreditNote;
      returnMovements: StockMovement[];
      reversingJournal: JournalEntry;
    }
  | { ok: false; error: string } {
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'A mandatory reason (at least 5 characters) is required for returns, exchanges, or voids.' };
  }
  if (input.originalBill.status === 'VOIDED') {
    return { ok: false, error: 'This bill is already voided.' };
  }
  if (input.originalBill.status === 'RETURNED') {
    return { ok: false, error: 'This bill is already fully returned — duplicate return blocked.' };
  }
  if (input.kind === 'VOID' && input.originalBill.status === 'PARTIAL_RETURN') {
    return { ok: false, error: 'Cannot void a bill after a partial return — return the remaining items instead.' };
  }

  const pinCheck = verifyManagerPinOverride({
    pin: input.managerPin,
    credentials: input.credentials,
    nowMs: input.nowMs
  });
  if (!pinCheck.ok) {
    return { ok: false, error: pinCheck.error };
  }

  const prevReturnedMap: Record<string, number> = { ...(input.originalBill.returnedQtyBySkuId ?? {}) };
  const nextReturnedMap: Record<string, number> = { ...prevReturnedMap };
  const returnedLines: RetailBillLine[] = [];
  for (const ln of input.originalBill.lines) {
    const alreadyReturned = Math.max(0, Number(prevReturnedMap[ln.skuId] ?? 0));
    const remainingQty = Math.max(0, Math.round((ln.qty - alreadyReturned) * 1000) / 1000);
    if (remainingQty <= 0) continue;
    let reqQty: number;
    if (input.kind === 'VOID' || !input.returnLineQuantities) {
      reqQty = remainingQty;
    } else {
      const requestedRaw = Math.max(0, Number(input.returnLineQuantities[ln.skuId] ?? 0));
      if (requestedRaw > remainingQty + 0.0005) {
        return {
          ok: false,
          error: `Over-return blocked for "${ln.skuName}": requested ${requestedRaw}, remaining returnable quantity is ${remainingQty}.`
        };
      }
      reqQty = Math.min(remainingQty, requestedRaw);
    }
    if (reqQty <= 0) continue;
    nextReturnedMap[ln.skuId] = Math.round((alreadyReturned + reqQty) * 1000) / 1000;
    const ratio = ln.qty > 0 ? reqQty / ln.qty : 0;
    returnedLines.push({
      ...ln,
      qty: reqQty,
      taxableValue: roundMoney(ln.taxableValue * ratio),
      cgstAmount: roundMoney(ln.cgstAmount * ratio),
      sgstAmount: roundMoney(ln.sgstAmount * ratio),
      igstAmount: roundMoney(ln.igstAmount * ratio),
      lineTotal: roundMoney(ln.lineTotal * ratio)
    });
  }

  if (returnedLines.length === 0) {
    return { ok: false, error: 'Select at least one item quantity to return or void.' };
  }

  const nowIst = getIstDateTimeIso();
  const todayIso = getIstDateIso();
  const taxableRefund = sumMoney(returnedLines.map((l) => l.taxableValue));
  const gstRefund = sumMoney(returnedLines.map((l) => addMoney(addMoney(l.cgstAmount, l.sgstAmount), l.igstAmount)));
  const totalCreditINR =
    input.kind === 'VOID'
      ? input.originalBill.grandTotal
      : roundMoney(sumMoney(returnedLines.map((l) => l.lineTotal)));

  const cnNumber = `RF-CN-${String(input.creditNoteSeq).padStart(5, '0')}`;
  const creditNote: RetailCreditNote = {
    id: generateDocumentId('rcn'),
    creditNoteNumber: cnNumber,
    originalBillId: input.originalBill.id,
    originalBillNumber: input.originalBill.billNumber,
    outletId: input.originalBill.outletId,
    tillId: input.originalBill.tillId,
    kind: input.kind,
    date: todayIso,
    createdAt: nowIst,
    reason: cleanReason,
    approvedByManagerUid: pinCheck.manager.uid,
    approvedByManagerName: pinCheck.manager.displayName,
    returnedLines,
    taxableRefund,
    gstRefund,
    totalCreditINR,
    syncStatus: 'LOCAL_ONLY'
  };

  const isFullReturn = input.originalBill.lines.every(
    (ln) => (nextReturnedMap[ln.skuId] ?? 0) >= ln.qty - 0.0005
  );

  const nextStatus: RetailBill['status'] =
    input.kind === 'VOID' ? 'VOIDED' : isFullReturn ? 'RETURNED' : 'PARTIAL_RETURN';

  const updatedBill: RetailBill = {
    ...input.originalBill,
    status: nextStatus,
    returnedQtyBySkuId: nextReturnedMap,
    linkedCreditNoteIds: [...(input.originalBill.linkedCreditNoteIds ?? []), creditNote.id],
    ...(input.kind === 'VOID'
      ? {
          voidReason: cleanReason,
          voidedByManager: pinCheck.manager.displayName,
          voidedAt: nowIst
        }
      : {})
  };

  const returnMovements: StockMovement[] = returnedLines.map((ln, idx) => ({
    id: `${creditNote.id}_rmv_${idx + 1}`,
    skuId: ln.skuId,
    batchId: `shop-${input.originalBill.outletId}-${ln.skuId}`,
    warehouseId: input.originalBill.outletId,
    type: 'SALES_RETURN_IN',
    quantityDelta: ln.qty,
    reason: `RetailFlow ${input.kind} ${cnNumber} (${input.originalBill.billNumber})`,
    createdBy: pinCheck.manager.displayName,
    createdAt: nowIst
  }));

  const revCreditCode = input.originalBill.isCreditSale ? '1200' : input.originalBill.paymentMode === 'CASH' ? '1000' : '1010';
  const revCreditName = input.originalBill.isCreditSale
    ? 'Accounts Receivable (Customer Khata)'
    : input.originalBill.paymentMode === 'CASH'
      ? 'Cash in Hand'
      : 'Bank & UPI Accounts';
  const revLines: JournalEntry['lines'] = [
    {
      accountCode: '4100',
      accountName: 'Sales Returns & Credit Notes',
      accountType: 'REVENUE',
      debit: roundMoney(subMoney(totalCreditINR, gstRefund)),
      credit: 0
    },
    {
      accountCode: revCreditCode,
      accountName: revCreditName,
      accountType: 'ASSET',
      debit: 0,
      credit: totalCreditINR
    }
  ];
  if (gstRefund > 0) {
    revLines.splice(1, 0, {
      accountCode: '2100',
      accountName: 'Output GST Payable (Reversed)',
      accountType: 'LIABILITY',
      debit: gstRefund,
      credit: 0
    });
  }

  const reversingJournal: JournalEntry = {
    id: `${creditNote.id}_rjrnl`,
    voucherNumber: `RF-CNJV-${cnNumber}`,
    date: todayIso,
    sourceType: 'CREDIT_NOTE',
    sourceId: creditNote.id,
    narration: `RetailFlow ${input.kind} ${cnNumber} against ${input.originalBill.billNumber}: ${cleanReason}`,
    lines: revLines,
    totalDebit: totalCreditINR,
    totalCredit: totalCreditINR,
    createdBy: pinCheck.manager.displayName
  };

  return { ok: true, updatedBill, creditNote, returnMovements, reversingJournal };
}

export function applyBillToShift(
  shift: RetailShift,
  bill: RetailBill,
  options?: { splitCashINR?: number; isCreditSale?: boolean }
): RetailShift {
  if (options?.isCreditSale || bill.paymentMode === 'CHEQUE') {
    return {
      ...shift,
      billsCount: shift.billsCount + 1,
      creditSalesINR: addMoney(shift.creditSalesINR, bill.grandTotal)
    };
  }
  if (typeof options?.splitCashINR === 'number' && options.splitCashINR > 0 && options.splitCashINR < bill.grandTotal) {
    const cashPart = roundMoney(options.splitCashINR);
    const upiPart = roundMoney(subMoney(bill.grandTotal, cashPart));
    return {
      ...shift,
      billsCount: shift.billsCount + 1,
      cashSalesINR: addMoney(shift.cashSalesINR, cashPart),
      upiSalesINR: addMoney(shift.upiSalesINR, upiPart)
    };
  }
  return {
    ...shift,
    billsCount: shift.billsCount + 1,
    cashSalesINR: bill.paymentMode === 'CASH' ? addMoney(shift.cashSalesINR, bill.grandTotal) : shift.cashSalesINR,
    upiSalesINR: bill.paymentMode === 'UPI' ? addMoney(shift.upiSalesINR, bill.grandTotal) : shift.upiSalesINR,
    cardSalesINR: bill.paymentMode === 'BANK_TRANSFER' ? addMoney(shift.cardSalesINR, bill.grandTotal) : shift.cardSalesINR,
    creditSalesINR: shift.creditSalesINR
  };
}
