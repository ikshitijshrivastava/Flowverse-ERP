import type {
  B2bConfigurableTaxRules,
  B2bDataMode,
  B2bGstRateBreakupRow,
  B2bLinkedInvoice,
  B2bLinkedInvoiceLine,
  B2bPaymentSettlement,
  B2bReconciliationMismatch,
  B2bSharedOrder,
  B2bSharedReconciliationRecord,
  JournalEntry,
  PaymentMode,
  StockMovement
} from '../types/domain';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';

const LIVE_B2B_FINANCE_KEY = 'distflow_b2b_finance_live_v77';
const DEMO_B2B_FINANCE_KEY = 'distflow_b2b_finance_demo_v77';

export interface B2bLocalFinanceStore {
  invoices: B2bLinkedInvoice[];
  payments: B2bPaymentSettlement[];
  journals: JournalEntry[];
  stockMovements: StockMovement[];
}

const memLiveFin: B2bLocalFinanceStore = { invoices: [], payments: [], journals: [], stockMovements: [] };
const memDemoFin: B2bLocalFinanceStore = { invoices: [], payments: [], journals: [], stockMovements: [] };

/** Configurable tax rules (zero hardcoded statutory mandates — owners/CAs can adjust thresholds anytime). */
export const DEFAULT_CONFIGURABLE_B2B_TAX_RULES: B2bConfigurableTaxRules = {
  tcsEnabled: false,
  tcsRatePercent: 0.1,
  tcsThresholdINR: 5000000,
  tdsEnabled: false,
  tdsRatePercent: 0.1,
  tdsThresholdINR: 5000000,
  ewayBillThresholdINR: 50000,
  eInvoiceEnabled: true
};

/** Validates Indian 15-character GSTIN format and extracts 2-digit state code. */
export function validateIndianGstin(rawGstin?: string): {
  valid: boolean;
  normalized: string;
  stateCode: string;
  error?: string;
} {
  const clean = (rawGstin || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, normalized: '', stateCode: '', error: 'GSTIN is empty.' };
  }
  const gstinRegex = /^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  if (!gstinRegex.test(clean)) {
    return { valid: false, normalized: clean, stateCode: clean.slice(0, 2), error: `Invalid Indian GSTIN format: "${clean}".` };
  }
  const stNum = Number(clean.slice(0, 2));
  if (stNum < 1 || stNum > 38) {
    return { valid: false, normalized: clean, stateCode: clean.slice(0, 2), error: `Invalid GST state code "${clean.slice(0, 2)}".` };
  }
  return { valid: true, normalized: clean, stateCode: clean.slice(0, 2) };
}

function buildDistributorSalesJournal(inv: B2bLinkedInvoice): JournalEntry {
  const revAmount = round2(inv.subtotalTaxableINR + inv.freightChargesINR + inv.roundOffINR);
  const lines: JournalEntry['lines'] = [
    {
      accountCode: '1100',
      accountName: `Accounts Receivable — ${inv.retailerBusinessName}`,
      accountType: 'ASSET',
      debit: inv.grandTotalINR,
      credit: 0
    },
    {
      accountCode: '4000',
      accountName: 'B2B Sales Revenue (Taxable)',
      accountType: 'REVENUE',
      debit: 0,
      credit: revAmount
    }
  ];
  if (inv.totalGstINR > 0) {
    lines.push({
      accountCode: '2100',
      accountName: inv.isInterState ? 'Output IGST Payable' : 'Output CGST + SGST Payable',
      accountType: 'LIABILITY',
      debit: 0,
      credit: inv.totalGstINR
    });
  }
  if (inv.tcsAmountINR > 0) {
    lines.push({
      accountCode: '2100',
      accountName: `TCS Payable (${inv.tcsRatePercent}%)`,
      accountType: 'LIABILITY',
      debit: 0,
      credit: inv.tcsAmountINR
    });
  }
  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
  return {
    id: `jrnl_dist_${inv.id}`,
    voucherNumber: inv.distributorJournalVoucher,
    date: inv.invoiceDateIso,
    sourceType: 'GST_INVOICE',
    sourceId: inv.id,
    narration: `B2B Sales Invoice ${inv.salesInvoiceNumber} (${inv.transactionRef}) to ${inv.retailerBusinessName}`,
    lines,
    totalDebit,
    totalCredit,
    createdBy: inv.createdBy
  };
}

function buildRetailerPurchaseJournal(inv: B2bLinkedInvoice): JournalEntry {
  const invCostAmount = round2(inv.subtotalTaxableINR + inv.freightChargesINR + inv.roundOffINR);
  const lines: JournalEntry['lines'] = [
    {
      accountCode: '1200',
      accountName: 'Merchandise Inventory (B2B Purchase)',
      accountType: 'ASSET',
      debit: invCostAmount,
      credit: 0
    },
    {
      accountCode: '2000',
      accountName: `Accounts Payable — ${inv.distributorBusinessName}`,
      accountType: 'LIABILITY',
      debit: 0,
      credit: inv.grandTotalINR
    }
  ];
  if (inv.totalGstINR > 0) {
    lines.splice(1, 0, {
      accountCode: '1300',
      accountName: inv.isInterState ? 'Input IGST Receivable (ITC)' : 'Input CGST + SGST Receivable (ITC)',
      accountType: 'ASSET',
      debit: inv.totalGstINR,
      credit: 0
    });
  }
  if (inv.tcsAmountINR > 0) {
    lines.splice(lines.length - 1, 0, {
      accountCode: '1300',
      accountName: `TCS Receivable (${inv.tcsRatePercent}%)`,
      accountType: 'ASSET',
      debit: inv.tcsAmountINR,
      credit: 0
    });
  }
  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
  return {
    id: `jrnl_ret_${inv.id}`,
    voucherNumber: inv.retailerJournalVoucher,
    date: inv.invoiceDateIso,
    sourceType: 'PURCHASE_BILL',
    sourceId: inv.id,
    narration: `B2B Purchase Invoice ${inv.purchaseInvoiceNumber} (${inv.transactionRef}) from ${inv.distributorBusinessName}`,
    lines,
    totalDebit,
    totalCredit,
    createdBy: inv.createdBy
  };
}

function buildDistributorOutwardMovements(order: B2bSharedOrder, inv: B2bLinkedInvoice, nowIst: string): StockMovement[] {
  const movements: StockMovement[] = [];
  for (const ln of order.lines) {
    const totalOut = ln.dispatchedQty + ln.freeQty;
    if (totalOut <= 0) continue;
    if (ln.allocations.length > 0) {
      ln.allocations.forEach((al, idx) => {
        const extraFree = idx === 0 ? ln.freeQty : 0;
        const delta = -(al.allocatedQty + extraFree);
        movements.push({
          id: `${inv.id}_dist_out_${ln.skuCode}_${idx + 1}`,
          skuId: ln.skuId,
          batchId: al.batchId || `dist-${al.warehouseId}-${ln.skuCode}`,
          warehouseId: al.warehouseId,
          type: 'SALES_OUT',
          quantityDelta: delta,
          reason: `B2B Invoice ${inv.salesInvoiceNumber} (${inv.transactionRef})${extraFree > 0 ? ` incl. ${extraFree} free` : ''}`,
          createdBy: inv.createdBy,
          createdAt: nowIst
        });
      });
    } else {
      movements.push({
        id: `${inv.id}_dist_out_${ln.skuCode}_1`,
        skuId: ln.skuId,
        batchId: `dist-main-${ln.skuCode}`,
        warehouseId: 'wh-primary',
        type: 'SALES_OUT',
        quantityDelta: -totalOut,
        reason: `B2B Invoice ${inv.salesInvoiceNumber} (${inv.transactionRef})`,
        createdBy: inv.createdBy,
        createdAt: nowIst
      });
    }
  }
  return movements;
}

function buildRetailerVerifiedGrnMovements(
  order: B2bSharedOrder,
  inv: B2bLinkedInvoice,
  retailerOutletId: string,
  verifiedBy: string,
  nowIst: string
): StockMovement[] {
  const movements: StockMovement[] = [];
  for (const ln of order.lines) {
    const netGoodIn = Math.max(0, ln.deliveredQty - ln.damagedQty) + ln.freeQty;
    if (netGoodIn > 0) {
      movements.push({
        id: `${inv.id}_ret_grn_in_${ln.skuCode}`,
        skuId: ln.skuId,
        batchId: `ret-${retailerOutletId}-${ln.skuCode}`,
        warehouseId: retailerOutletId,
        type: 'PURCHASE_IN',
        quantityDelta: netGoodIn,
        reason: `B2B Verified GRN ${inv.purchaseInvoiceNumber} (${inv.transactionRef})${ln.freeQty > 0 ? ` incl. ${ln.freeQty} free` : ''}`,
        createdBy: verifiedBy,
        createdAt: nowIst
      });
    }
    if (ln.damagedQty > 0) {
      movements.push({
        id: `${inv.id}_ret_grn_dmg_${ln.skuCode}`,
        skuId: ln.skuId,
        batchId: `ret-${retailerOutletId}-${ln.skuCode}`,
        warehouseId: retailerOutletId,
        type: 'DAMAGE',
        quantityDelta: 0, // Quarantined damage logged without inflating saleable stock
        reason: `B2B Transit Damage (${ln.damagedQty} ${ln.uom}) on ${inv.transactionRef}`,
        createdBy: verifiedBy,
        createdAt: nowIst
      });
    }
  }
  return movements;
}

/**
 * Generates linked Distributor GST Sales Invoice + Retailer Purchase Invoice + Balanced Double-Entry Journals
 * + Stock Movements from a confirmed B2B order.
 * NEVER finalizes accounting on DRAFT, SUBMITTED, ACCEPTED, REJECTED, or CANCELLED orders!
 * Enforces idempotency so retries never create duplicate invoices, journals, or stock movements.
 */
export function generateLinkedB2bInvoiceAndPostAccounting(input: {
  order: B2bSharedOrder;
  distributorGstin?: string;
  distributorStateCode?: string;
  retailerGstin?: string;
  retailerStateCode?: string;
  retailerOutletId?: string;
  taxRules?: Partial<B2bConfigurableTaxRules>;
  allowInvoiceOnDispatched?: boolean;
  existingInvoices?: readonly B2bLinkedInvoice[];
  actorName: string;
  invoiceDateIso?: string;
}):
  | {
      ok: true;
      invoice: B2bLinkedInvoice;
      updatedOrder: B2bSharedOrder;
      distributorJournal: JournalEntry;
      retailerJournal: JournalEntry;
      distributorStockMovements: StockMovement[];
      retailerStockMovements: StockMovement[];
      duplicateSkipped: boolean;
    }
  | { ok: false; error: string } {
  const { order } = input;

  // CRITICAL ACCOUNTING GUARD: Never silently post accounting for rejected, cancelled, or unconfirmed orders!
  const allowedStates = input.allowInvoiceOnDispatched ? ['DISPATCHED', 'DELIVERED'] : ['DELIVERED'];
  if (!allowedStates.includes(order.status)) {
    return {
      ok: false,
      error: `Cannot generate final invoice & accounting entries while order ${order.transactionRef} is ${order.status}. Confirm delivery first.`
    };
  }

  const invoiceId = `b2binv_${order.id}`;
  const existing = (input.existingInvoices ?? []).find((i) => i.id === invoiceId || i.orderId === order.id);
  if (existing) {
    return {
      ok: true,
      invoice: existing,
      updatedOrder: order,
      distributorJournal: buildDistributorSalesJournal(existing),
      retailerJournal: buildRetailerPurchaseJournal(existing),
      distributorStockMovements: [],
      retailerStockMovements: [],
      duplicateSkipped: true
    };
  }

  const rules: B2bConfigurableTaxRules = {
    ...DEFAULT_CONFIGURABLE_B2B_TAX_RULES,
    ...(input.taxRules ?? {})
  };

  // Validate GSTINs if provided and derive intra-state (CGST+SGST) vs inter-state (IGST)
  let distState = (input.distributorStateCode || '').trim();
  let retState = (input.retailerStateCode || '').trim();
  if (input.distributorGstin?.trim()) {
    const check = validateIndianGstin(input.distributorGstin);
    if (!check.valid) return { ok: false, error: `Distributor ${check.error}` };
    distState = distState || check.stateCode;
  }
  if (input.retailerGstin?.trim()) {
    const check = validateIndianGstin(input.retailerGstin);
    if (!check.valid) return { ok: false, error: `Retailer ${check.error}` };
    retState = retState || check.stateCode;
  }
  distState = distState || '29';
  retState = retState || distState;
  const isInterState = distState !== retState;

  const invoiceDateIso = input.invoiceDateIso || getIstDateIso();
  const dueDateIso = addDaysIst(invoiceDateIso, order.isCreditOrder ? order.paymentTermsDays : 0);
  const nowIst = getIstDateTimeIso();

  // Compute exact multi-GST-rate lines strictly from price-locked order lines (free goods carry ₹0 taxable value!)
  const invLines: B2bLinkedInvoiceLine[] = [];
  const rateBucket = new Map<number, B2bGstRateBreakupRow>();

  for (const ln of order.lines) {
    const billedQty = order.status === 'DELIVERED' ? ln.deliveredQty : ln.dispatchedQty;
    if (billedQty <= 0 && ln.freeQty <= 0) continue;
    const baseQty = Math.max(1, ln.dispatchedQty || ln.allocatedQty || ln.orderedQty);
    const ratio = billedQty / baseQty;
    const taxableAmountINR = round2(ln.taxableAmountINR * ratio);
    const schemeDiscountINR = round2(ln.priceLock.schemeDiscountINR * ratio);
    const gstRate = ln.priceLock.gstRate;
    const totalLineTax = round2((taxableAmountINR * gstRate) / 100);
    const igstAmountINR = isInterState ? totalLineTax : 0;
    const cgstAmountINR = isInterState ? 0 : round2(totalLineTax / 2);
    const sgstAmountINR = isInterState ? 0 : round2(totalLineTax - cgstAmountINR); // Zero 1-paise split drift!
    const lineTotalINR = round2(taxableAmountINR + cgstAmountINR + sgstAmountINR + igstAmountINR);

    invLines.push({
      skuCode: ln.skuCode,
      skuId: ln.skuId,
      name: ln.name,
      hsnCode: ln.hsnCode,
      uom: ln.uom,
      billedQty,
      freeQty: ln.freeQty,
      deliveredQty: ln.deliveredQty,
      shortQty: ln.shortQty,
      damagedQty: ln.damagedQty,
      agreedUnitPriceExclGstINR: ln.priceLock.agreedUnitPriceExclGstINR,
      schemeDiscountINR,
      taxableAmountINR,
      gstRate,
      cgstAmountINR,
      sgstAmountINR,
      igstAmountINR,
      lineTotalINR
    });

    const prevB = rateBucket.get(gstRate) ?? {
      gstRate,
      taxableAmountINR: 0,
      cgstAmountINR: 0,
      sgstAmountINR: 0,
      igstAmountINR: 0,
      totalTaxINR: 0
    };
    rateBucket.set(gstRate, {
      gstRate,
      taxableAmountINR: round2(prevB.taxableAmountINR + taxableAmountINR),
      cgstAmountINR: round2(prevB.cgstAmountINR + cgstAmountINR),
      sgstAmountINR: round2(prevB.sgstAmountINR + sgstAmountINR),
      igstAmountINR: round2(prevB.igstAmountINR + igstAmountINR),
      totalTaxINR: round2(prevB.totalTaxINR + totalLineTax)
    });
  }

  if (invLines.length === 0) {
    return { ok: false, error: 'Cannot generate invoice with 0 delivered/dispatched billable units.' };
  }

  const subtotalTaxableINR = round2(invLines.reduce((s, l) => s + l.taxableAmountINR, 0));
  const totalSchemeDiscountINR = round2(invLines.reduce((s, l) => s + l.schemeDiscountINR, 0));
  const totalCgstINR = round2(invLines.reduce((s, l) => s + l.cgstAmountINR, 0));
  const totalSgstINR = round2(invLines.reduce((s, l) => s + l.sgstAmountINR, 0));
  const totalIgstINR = round2(invLines.reduce((s, l) => s + l.igstAmountINR, 0));
  const totalGstINR = round2(totalCgstINR + totalSgstINR + totalIgstINR);
  const freightChargesINR = round2(order.freightChargesINR || 0);
  const preTcsTotal = round2(subtotalTaxableINR + totalGstINR + freightChargesINR);

  const applyTcs = rules.tcsEnabled && preTcsTotal >= rules.tcsThresholdINR && rules.tcsRatePercent > 0;
  const tcsRatePercent = applyTcs ? rules.tcsRatePercent : 0;
  const tcsAmountINR = applyTcs ? round2((preTcsTotal * rules.tcsRatePercent) / 100) : 0;
  const rawGrand = round2(preTcsTotal + tcsAmountINR);
  const grandTotalINR = Math.round(rawGrand);
  const roundOffINR = round2(grandTotalINR - rawGrand);

  const suffix = order.transactionRef.replace(/^B2B-TX-/, '');
  const salesInvoiceNumber = `B2B-SINV-${suffix}`;
  const purchaseInvoiceNumber = `B2B-PINV-${suffix}`;
  const grnVerified = order.status === 'DELIVERED';

  const invoice: B2bLinkedInvoice = {
    id: invoiceId,
    idempotencyKey: invoiceId,
    orderId: order.id,
    transactionRef: order.transactionRef,
    salesInvoiceNumber,
    purchaseInvoiceNumber,
    connectionId: order.connectionId,
    distributorTenantId: order.distributorTenantId,
    distributorBusinessName: order.distributorBusinessName,
    distributorGstin: input.distributorGstin?.trim().toUpperCase() || undefined,
    distributorStateCode: distState,
    retailerTenantId: order.retailerTenantId,
    retailerBusinessName: order.retailerBusinessName,
    retailerGstin: input.retailerGstin?.trim().toUpperCase() || undefined,
    retailerStateCode: retState,
    isInterState,
    invoiceDateIso,
    dueDateIso,
    lines: invLines,
    gstBreakup: Array.from(rateBucket.values()).sort((a, b) => a.gstRate - b.gstRate),
    subtotalTaxableINR,
    totalSchemeDiscountINR,
    freightChargesINR,
    totalCgstINR,
    totalSgstINR,
    totalIgstINR,
    totalGstINR,
    tcsRatePercent,
    tcsAmountINR,
    roundOffINR,
    grandTotalINR,
    eInvoiceReady: Boolean(rules.eInvoiceEnabled && input.distributorGstin && input.retailerGstin),
    eWayBillRequired: grandTotalINR >= rules.ewayBillThresholdINR,
    eWayBillThresholdUsedINR: rules.ewayBillThresholdINR,
    grnVerified,
    ...(grnVerified ? { grnVerifiedAtIst: nowIst, grnVerifiedBy: order.deliveryPod?.confirmedByName || input.actorName } : {}),
    distributorStockPosted: true,
    retailerStockPosted: grnVerified,
    amountPaidINR: 0,
    tdsDeductedINR: 0,
    creditNotesAdjustedINR: 0,
    balanceDueINR: grandTotalINR,
    paymentStatus: 'UNPAID',
    distributorJournalVoucher: `JV-DIST-${suffix}`,
    retailerJournalVoucher: `JV-RET-${suffix}`,
    createdAtIst: nowIst,
    updatedAtIst: nowIst,
    createdBy: input.actorName,
    dataMode: order.dataMode
  };

  const distributorJournal = buildDistributorSalesJournal(invoice);
  const retailerJournal = buildRetailerPurchaseJournal(invoice);
  const distributorStockMovements = buildDistributorOutwardMovements(order, invoice, nowIst);
  const retailerStockMovements = grnVerified
    ? buildRetailerVerifiedGrnMovements(order, invoice, input.retailerOutletId || 'shop-main-01', input.actorName, nowIst)
    : [];

  const updatedOrder: B2bSharedOrder = {
    ...order,
    status: 'INVOICED',
    linkedSalesInvoiceId: invoice.id,
    linkedPurchaseBillId: invoice.id,
    updatedAtIst: nowIst,
    timeline: [
      ...order.timeline,
      {
        id: generateDocumentId('b2btl'),
        timestampIst: nowIst,
        state: 'INVOICED',
        actorTenantId: order.distributorTenantId,
        actorName: input.actorName,
        summary: `Generated linked Sales Invoice ${salesInvoiceNumber} & Purchase Invoice ${purchaseInvoiceNumber} (${isInterState ? 'IGST' : 'CGST+SGST'}, ₹${grandTotalINR.toFixed(2)})`
      }
    ]
  };

  return {
    ok: true,
    invoice,
    updatedOrder,
    distributorJournal,
    retailerJournal,
    distributorStockMovements,
    retailerStockMovements,
    duplicateSkipped: false
  };
}

/** Verifies GRN on an already-invoiced order (if invoiced on dispatch) and posts Retailer inward stock idempotently. */
export function verifyB2bGrnAndPostRetailerInventory(input: {
  order: B2bSharedOrder;
  invoice: B2bLinkedInvoice;
  retailerOutletId: string;
  actorName: string;
}):
  | { ok: true; updatedInvoice: B2bLinkedInvoice; retailerStockMovements: StockMovement[]; alreadyPosted: boolean }
  | { ok: false; error: string } {
  if (input.invoice.grnVerified && input.invoice.retailerStockPosted) {
    return { ok: true, updatedInvoice: input.invoice, retailerStockMovements: [], alreadyPosted: true };
  }
  const nowIst = getIstDateTimeIso();
  const movements = buildRetailerVerifiedGrnMovements(
    input.order,
    input.invoice,
    input.retailerOutletId || 'shop-main-01',
    input.actorName,
    nowIst
  );
  const isNowClosed = input.invoice.balanceDueINR <= 0.01;
  const updatedInvoice: B2bLinkedInvoice = {
    ...input.invoice,
    grnVerified: true,
    grnVerifiedAtIst: nowIst,
    grnVerifiedBy: input.actorName,
    retailerStockPosted: true,
    paymentStatus: isNowClosed ? 'CLOSED' : input.invoice.paymentStatus,
    updatedAtIst: nowIst
  };
  return { ok: true, updatedInvoice, retailerStockMovements: movements, alreadyPosted: false };
}

/**
 * Records an idempotent B2B Payment Settlement (Cash, UPI, Bank Transfer, Cheque, Partial or Full + optional TDS)
 * and updates BOTH Distributor Receivable & Retailer Payable journals + Order/Invoice statuses!
 */
export function recordB2bPaymentSettlement(input: {
  invoice: B2bLinkedInvoice;
  order: B2bSharedOrder;
  amountPaidINR: number;
  paymentMode: PaymentMode;
  tdsRatePercent?: number;
  referenceNo?: string;
  note?: string;
  actorTenantId: string;
  actorName: string;
  paymentIdempotencyKey?: string;
  existingPayments?: readonly B2bPaymentSettlement[];
  paymentDateIso?: string;
}):
  | {
      ok: true;
      payment: B2bPaymentSettlement;
      updatedInvoice: B2bLinkedInvoice;
      updatedOrder: B2bSharedOrder;
      distributorReceiptJournal: JournalEntry;
      retailerPaymentJournal: JournalEntry;
      duplicateSkipped: boolean;
    }
  | { ok: false; error: string } {
  const { invoice, order } = input;
  if (input.actorTenantId !== invoice.distributorTenantId && input.actorTenantId !== invoice.retailerTenantId) {
    return { ok: false, error: 'Unauthorized: only the connected Distributor or Retailer can record a payment.' };
  }

  const payId = (input.paymentIdempotencyKey || generateDocumentId('b2bpay')).trim();
  const dup = (input.existingPayments ?? []).find((p) => p.id === payId || p.idempotencyKey === payId);
  if (dup) {
    const emptyJ: JournalEntry = {
      id: `jrnl_dup_${payId}`, voucherNumber: 'DUP', date: dup.paymentDateIso, sourceType: 'RETAILER_PAYMENT',
      sourceId: dup.id, narration: 'Duplicate payment skipped', lines: [], totalDebit: 0, totalCredit: 0
    };
    return {
      ok: true, payment: dup, updatedInvoice: invoice, updatedOrder: order,
      distributorReceiptJournal: emptyJ, retailerPaymentJournal: emptyJ, duplicateSkipped: true
    };
  }

  const payAmt = round2(Number(input.amountPaidINR));
  if (!Number.isFinite(payAmt) || payAmt <= 0) {
    return { ok: false, error: 'Payment amount must be greater than ₹0.' };
  }
  const tdsPct = Math.max(0, Math.min(10, Number(input.tdsRatePercent || 0)));
  const tdsAmt = tdsPct > 0 ? round2((invoice.subtotalTaxableINR * tdsPct) / 100) : 0;
  const totalSettledINR = round2(payAmt + tdsAmt);

  if (totalSettledINR > invoice.balanceDueINR + 0.05) {
    return {
      ok: false,
      error: `Settlement ₹${totalSettledINR.toFixed(2)} exceeds remaining balance due ₹${invoice.balanceDueINR.toFixed(2)}.`
    };
  }

  const paymentDateIso = input.paymentDateIso || getIstDateIso();
  const nowIst = getIstDateTimeIso();

  const payment: B2bPaymentSettlement = {
    id: payId,
    idempotencyKey: payId,
    invoiceId: invoice.id,
    orderId: order.id,
    transactionRef: invoice.transactionRef,
    distributorTenantId: invoice.distributorTenantId,
    retailerTenantId: invoice.retailerTenantId,
    paymentDateIso,
    paymentMode: input.paymentMode,
    amountPaidINR: payAmt,
    tdsRatePercent: tdsPct,
    tdsDeductedINR: tdsAmt,
    totalSettledINR,
    referenceNo: input.referenceNo?.trim() || undefined,
    note: input.note?.trim() || undefined,
    recordedByTenantId: input.actorTenantId,
    recordedByName: input.actorName,
    createdAtIst: nowIst,
    dataMode: invoice.dataMode
  };

  const nextPaid = round2(invoice.amountPaidINR + payAmt);
  const nextTds = round2(invoice.tdsDeductedINR + tdsAmt);
  const nextBalance = round2(Math.max(0, invoice.grandTotalINR - nextPaid - nextTds - invoice.creditNotesAdjustedINR));
  const nextPayStatus: B2bLinkedInvoice['paymentStatus'] =
    nextBalance <= 0.01 ? (invoice.grnVerified ? 'CLOSED' : 'PAID') : 'PARTIALLY_PAID';
  const nextOrderStatus = nextPayStatus === 'CLOSED' ? 'CLOSED' : nextPayStatus === 'PAID' ? 'PAID' : 'PARTIALLY_PAID';

  const updatedInvoice: B2bLinkedInvoice = {
    ...invoice,
    amountPaidINR: nextPaid,
    tdsDeductedINR: nextTds,
    balanceDueINR: nextBalance,
    paymentStatus: nextPayStatus,
    updatedAtIst: nowIst
  };

  const updatedOrder: B2bSharedOrder = {
    ...order,
    status: nextOrderStatus,
    updatedAtIst: nowIst,
    timeline: [
      ...order.timeline,
      {
        id: generateDocumentId('b2btl'),
        timestampIst: nowIst,
        state: nextOrderStatus,
        actorTenantId: input.actorTenantId,
        actorName: input.actorName,
        summary: `Recorded ${input.paymentMode} payment ₹${payAmt.toFixed(2)}${tdsAmt > 0 ? ` + TDS ₹${tdsAmt.toFixed(2)}` : ''} — Balance due ₹${nextBalance.toFixed(2)}`
      }
    ]
  };

  const cashOrBankCode = input.paymentMode === 'CASH' ? '1000' : '1010';
  const cashOrBankName = input.paymentMode === 'CASH' ? 'Cash in Hand' : 'Bank & UPI Accounts';

  // Distributor Receipt Journal: Dr Cash/Bank (+ Dr TDS Receivable) = Cr Accounts Receivable (1100)
  const distLines: JournalEntry['lines'] = [
    { accountCode: cashOrBankCode, accountName: cashOrBankName, accountType: 'ASSET', debit: payAmt, credit: 0 },
    { accountCode: '1100', accountName: `Accounts Receivable — ${invoice.retailerBusinessName}`, accountType: 'ASSET', debit: 0, credit: totalSettledINR }
  ];
  if (tdsAmt > 0) {
    distLines.splice(1, 0, { accountCode: '1300', accountName: `TDS Receivable (${tdsPct}%)`, accountType: 'ASSET', debit: tdsAmt, credit: 0 });
  }
  const distributorReceiptJournal: JournalEntry = {
    id: `jrnl_dpay_${payId}`,
    voucherNumber: `RCPT-${payId.slice(-6).toUpperCase()}`,
    date: paymentDateIso,
    sourceType: 'RETAILER_PAYMENT',
    sourceId: payId,
    narration: `B2B Receipt against ${invoice.salesInvoiceNumber} (${invoice.transactionRef})`,
    lines: distLines,
    totalDebit: totalSettledINR,
    totalCredit: totalSettledINR,
    createdBy: input.actorName
  };

  // Retailer Payment Journal: Dr Accounts Payable (2000) = Cr Cash/Bank (+ Cr TDS Payable)
  const retLines: JournalEntry['lines'] = [
    { accountCode: '2000', accountName: `Accounts Payable — ${invoice.distributorBusinessName}`, accountType: 'LIABILITY', debit: totalSettledINR, credit: 0 },
    { accountCode: cashOrBankCode, accountName: cashOrBankName, accountType: 'ASSET', debit: 0, credit: payAmt }
  ];
  if (tdsAmt > 0) {
    retLines.push({ accountCode: '2100', accountName: `TDS Payable (${tdsPct}%)`, accountType: 'LIABILITY', debit: 0, credit: tdsAmt });
  }
  const retailerPaymentJournal: JournalEntry = {
    id: `jrnl_rpay_${payId}`,
    voucherNumber: `SPAY-${payId.slice(-6).toUpperCase()}`,
    date: paymentDateIso,
    sourceType: 'SUPPLIER_PAYMENT',
    sourceId: payId,
    narration: `B2B Supplier Payment against ${invoice.purchaseInvoiceNumber} (${invoice.transactionRef})`,
    lines: retLines,
    totalDebit: totalSettledINR,
    totalCredit: totalSettledINR,
    createdBy: input.actorName
  };

  return {
    ok: true,
    payment,
    updatedInvoice,
    updatedOrder,
    distributorReceiptJournal,
    retailerPaymentJournal,
    duplicateSkipped: false
  };
}

/** Computes exact Distributor Customer Receivable & Retailer Supplier Payable summary for a pair or tenant. */
export function computeB2bPartyLedgerSummary(input: {
  tenantId: string;
  role: 'DISTRIBUTOR' | 'RETAILER';
  invoices: readonly B2bLinkedInvoice[];
  payments: readonly B2bPaymentSettlement[];
  todayIso?: string;
}): {
  totalInvoicedINR: number;
  totalPaidINR: number;
  totalTdsINR: number;
  totalCreditNotesINR: number;
  totalOutstandingINR: number;
  overdueCount: number;
  overdueAmountINR: number;
} {
  const today = input.todayIso || getIstDateIso();
  const scoped = input.invoices.filter((inv) =>
    input.role === 'DISTRIBUTOR'
      ? inv.distributorTenantId === input.tenantId
      : inv.retailerTenantId === input.tenantId
  );
  const totalInvoicedINR = round2(scoped.reduce((s, i) => s + i.grandTotalINR, 0));
  const totalPaidINR = round2(scoped.reduce((s, i) => s + i.amountPaidINR, 0));
  const totalTdsINR = round2(scoped.reduce((s, i) => s + i.tdsDeductedINR, 0));
  const totalCreditNotesINR = round2(scoped.reduce((s, i) => s + i.creditNotesAdjustedINR, 0));
  const totalOutstandingINR = round2(scoped.reduce((s, i) => s + i.balanceDueINR, 0));
  const overdue = scoped.filter((i) => i.balanceDueINR > 0.01 && i.dueDateIso < today);
  const overdueAmountINR = round2(overdue.reduce((s, i) => s + i.balanceDueINR, 0));
  return {
    totalInvoicedINR,
    totalPaidINR,
    totalTdsINR,
    totalCreditNotesINR,
    totalOutstandingINR,
    overdueCount: overdue.length,
    overdueAmountINR
  };
}

/**
 * Shared Transaction Reconciliation Engine (Requirement 7E):
 * Matches PO, SO, Dispatch, GRN, Sales Invoice, Purchase Invoice, Payments & Outstanding Balances
 * across BOTH Distributor and Retailer using the common `transactionRef` and highlights mismatches automatically!
 */
export function computeSharedB2bReconciliation(input: {
  orders: readonly B2bSharedOrder[];
  invoices: readonly B2bLinkedInvoice[];
  payments: readonly B2bPaymentSettlement[];
  tenantId: string;
  todayIso?: string;
}): B2bSharedReconciliationRecord[] {
  const today = input.todayIso || getIstDateIso();
  const invByOrder = new Map(input.invoices.map((i) => [i.orderId, i]));

  return input.orders
    .filter((o) => o.distributorTenantId === input.tenantId || o.retailerTenantId === input.tenantId)
    .map((ord) => {
      const inv = invByOrder.get(ord.id);
      const ordPays = input.payments.filter((p) => p.orderId === ord.id);
      const sumPayAmt = round2(ordPays.reduce((s, p) => s + p.amountPaidINR, 0));
      const sumTdsAmt = round2(ordPays.reduce((s, p) => s + p.tdsDeductedINR, 0));
      const mismatches: B2bReconciliationMismatch[] = [];

      if (ord.status === 'DELIVERED' && !inv) {
        mismatches.push({
          code: 'ORDER_NOT_INVOICED',
          severity: 'WARNING',
          messageEn: 'Goods delivered but linked GST invoice has not been generated yet.',
          messageHinglish: 'माल डिलीवर हो चुका है लेकिन लिंक GST इनवॉइस अभी नहीं बना है।'
        });
      }
      if (inv && !inv.grnVerified) {
        mismatches.push({
          code: 'GRN_PENDING',
          severity: 'WARNING',
          messageEn: 'Invoice generated — awaiting Retailer Goods Receipt (GRN) verification to post shop inventory.',
          messageHinglish: 'इनवॉइस बन गया है — दुकान का स्टॉक अपडेट करने के लिए रिटेलर GRN पुष्टि बाकी है।'
        });
      }
      if (ord.lines.some((l) => l.shortQty > 0 || l.damagedQty > 0)) {
        mismatches.push({
          code: 'QTY_SHORTAGE_OR_DAMAGE',
          severity: 'CRITICAL',
          messageEn: 'Shortage or transit damage reported on delivery — raise/settle credit note or replacement claim.',
          messageHinglish: 'डिलीवरी में कम मात्रा या टूट-फूट दर्ज हुई — क्रेडिट नोट या क्लेम निपटाएँ।'
        });
      }
      if (inv) {
        const expectedBal = round2(Math.max(0, inv.grandTotalINR - sumPayAmt - sumTdsAmt - inv.creditNotesAdjustedINR));
        if (Math.abs(expectedBal - inv.balanceDueINR) > 0.05) {
          mismatches.push({
            code: 'BALANCE_MATH_MISMATCH',
            severity: 'CRITICAL',
            messageEn: `Outstanding balance mismatch: invoice shows ₹${inv.balanceDueINR.toFixed(2)}, payments sum gives ₹${expectedBal.toFixed(2)}.`,
            messageHinglish: `बकाया मिलान अंतर: इनवॉइस ₹${inv.balanceDueINR.toFixed(2)} दिखा रहा है जबकि भुगतान हिसाब ₹${expectedBal.toFixed(2)} है।`
          });
        }
        if (inv.balanceDueINR > 0.01 && inv.dueDateIso < today) {
          mismatches.push({
            code: 'OVERDUE_PAYMENT',
            severity: 'WARNING',
            messageEn: `Payment overdue since ${inv.dueDateIso} (₹${inv.balanceDueINR.toFixed(2)} pending).`,
            messageHinglish: `${inv.dueDateIso} से भुगतान बकाया है (₹${inv.balanceDueINR.toFixed(2)})।`
          });
        }
      }

      return {
        transactionRef: ord.transactionRef,
        orderId: ord.id,
        distributorTenantId: ord.distributorTenantId,
        distributorBusinessName: ord.distributorBusinessName,
        retailerTenantId: ord.retailerTenantId,
        retailerBusinessName: ord.retailerBusinessName,
        retailerPoNumber: ord.retailerPoNumber,
        distributorSoNumber: ord.distributorSoNumber,
        dispatchChallanNumber: ord.dispatch?.challanNumber,
        deliveryPodRef: ord.deliveryPod?.podRef,
        salesInvoiceNumber: inv?.salesInvoiceNumber,
        purchaseInvoiceNumber: inv?.purchaseInvoiceNumber,
        orderStatus: ord.status,
        orderedTotalINR: ord.grandTotalINR,
        invoicedTotalINR: inv?.grandTotalINR ?? 0,
        totalPaidINR: inv?.amountPaidINR ?? sumPayAmt,
        tdsDeductedINR: inv?.tdsDeductedINR ?? sumTdsAmt,
        creditNotesAdjustedINR: inv?.creditNotesAdjustedINR ?? 0,
        outstandingBalanceINR: inv?.balanceDueINR ?? 0,
        grnVerified: Boolean(inv?.grnVerified),
        reconciled: mismatches.filter((m) => m.severity === 'CRITICAL').length === 0,
        mismatches,
        updatedAtIst: inv?.updatedAtIst || ord.updatedAtIst,
        dataMode: ord.dataMode
      };
    });
}

// ===== ISOLATED LOCAL STORAGE (LIVE VS DEMO_SANDBOX!) =====

function finKey(mode: B2bDataMode): string {
  return mode === 'DEMO_SANDBOX' ? DEMO_B2B_FINANCE_KEY : LIVE_B2B_FINANCE_KEY;
}

function finMem(mode: B2bDataMode): B2bLocalFinanceStore {
  return mode === 'DEMO_SANDBOX' ? memDemoFin : memLiveFin;
}

export function loadLocalB2bFinanceStore(mode: B2bDataMode = 'LIVE'): B2bLocalFinanceStore {
  const mem = finMem(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(finKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<B2bLocalFinanceStore>;
        return {
          invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          journals: Array.isArray(parsed.journals) ? parsed.journals : [],
          stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : []
        };
      }
    }
  } catch { /* fallback */ }
  return {
    invoices: [...mem.invoices],
    payments: [...mem.payments],
    journals: [...mem.journals],
    stockMovements: [...mem.stockMovements]
  };
}

export function saveLocalB2bFinanceStore(mode: B2bDataMode, store: B2bLocalFinanceStore): void {
  const mem = finMem(mode);
  mem.invoices = [...store.invoices];
  mem.payments = [...store.payments];
  mem.journals = [...store.journals];
  mem.stockMovements = [...store.stockMovements];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(finKey(mode), JSON.stringify(store));
    }
  } catch { /* ignore */ }
}

export function clearLocalB2bFinanceStore(mode: 'ALL' | B2bDataMode = 'ALL'): void {
  const modes: B2bDataMode[] = mode === 'ALL' ? ['LIVE', 'DEMO_SANDBOX'] : [mode];
  for (const m of modes) {
    const mem = finMem(m);
    mem.invoices = [];
    mem.payments = [];
    mem.journals = [];
    mem.stockMovements = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(finKey(m));
      }
    } catch { /* ignore */ }
  }
}
