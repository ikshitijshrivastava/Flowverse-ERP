import {
  CompanySettings,
  CreditNote,
  GSTInvoice,
  InventoryBatch,
  Retailer,
  StockMovement
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { round2, summarizeHSN } from './gstEngine';
import { buildCsvReport } from './principalBiEngine';
import { formatINR, isValidGSTIN, normalizeIndianPhoneForLinks } from './indianFormat';
import { diffDaysIst, getIstDateIso } from './istDate';

export interface WarehouseTransferResult {
  ok: boolean;
  error?: string;
  updatedBatches: InventoryBatch[];
  changedBatches: InventoryBatch[];
  movements: StockMovement[];
}

/**
 * Executes an atomic inter-warehouse FEFO batch transfer.
 * Deducts from source batch and merges into matching destination batch (or creates a new batch).
 */
export function executeWarehouseTransfer(
  batches: InventoryBatch[],
  sourceBatchId: string,
  targetWarehouseId: string,
  transferQty: number,
  actorName: string,
  reason: string = 'Inter-warehouse stock transfer'
): WarehouseTransferResult {
  const qty = Math.floor(transferQty);
  if (qty <= 0) {
    return { ok: false, error: 'Transfer quantity must be at least 1.', updatedBatches: batches, changedBatches: [], movements: [] };
  }

  const source = batches.find((b) => b.id === sourceBatchId);
  if (!source) {
    return { ok: false, error: 'Source batch not found.', updatedBatches: batches, changedBatches: [], movements: [] };
  }
  if (source.warehouseId === targetWarehouseId) {
    return { ok: false, error: 'Target warehouse must be different from source warehouse.', updatedBatches: batches, changedBatches: [], movements: [] };
  }
  if (qty > source.qtyAvailable) {
    return {
      ok: false,
      error: `Insufficient quantity in batch ${source.batchNumber} (available: ${source.qtyAvailable}).`,
      updatedBatches: batches,
      changedBatches: [],
      movements: []
    };
  }

  const nowIso = new Date().toISOString();
  const updatedSource: InventoryBatch = {
    ...source,
    qtyAvailable: source.qtyAvailable - qty
  };

  const existingDest = batches.find(
    (b) =>
      b.warehouseId === targetWarehouseId &&
      b.skuId === source.skuId &&
      b.batchNumber === source.batchNumber &&
      b.expiryDate === source.expiryDate
  );

  let updatedDest: InventoryBatch;
  let updatedBatches: InventoryBatch[];

  if (existingDest) {
    updatedDest = {
      ...existingDest,
      qtyAvailable: existingDest.qtyAvailable + qty
    };
    updatedBatches = batches.map((b) => {
      if (b.id === updatedSource.id) return updatedSource;
      if (b.id === updatedDest.id) return updatedDest;
      return b;
    });
  } else {
    updatedDest = {
      ...source,
      id: generateDocumentId('bat-tr'),
      warehouseId: targetWarehouseId,
      qtyAvailable: qty
    };
    updatedBatches = [
      updatedDest,
      ...batches.map((b) => (b.id === updatedSource.id ? updatedSource : b))
    ];
  }

  const stamp = Date.now();
  const movements: StockMovement[] = [
    {
      id: `mov-out-${stamp}`,
      skuId: source.skuId,
      batchId: updatedSource.id,
      warehouseId: source.warehouseId,
      targetWarehouseId,
      type: 'TRANSFER_OUT',
      quantityDelta: -qty,
      reason,
      createdBy: actorName,
      createdAt: nowIso
    },
    {
      id: `mov-in-${stamp + 1}`,
      skuId: source.skuId,
      batchId: updatedDest.id,
      warehouseId: targetWarehouseId,
      targetWarehouseId: source.warehouseId,
      type: 'TRANSFER_IN',
      quantityDelta: qty,
      reason,
      createdBy: actorName,
      createdAt: nowIso
    }
  ];

  return {
    ok: true,
    updatedBatches,
    changedBatches: [updatedSource, updatedDest],
    movements
  };
}

export interface Gstr1Summary {
  b2bInvoices: GSTInvoice[];
  b2csInvoices: GSTInvoice[];
  cdnrCreditNotes: CreditNote[];
  b2bTaxableTotal: number;
  b2csTaxableTotal: number;
  cdnrCreditTotal: number;
  totalOutputTax: number;
}

/**
 * Classifies invoices into Indian GSTR-1 sections:
 * - B2B: Registered GSTIN buyers
 * - B2CS: Unregistered (URP) buyers
 * - CDNR: GST Credit Notes issued
 */
export function buildGstr1Summary(
  invoices: GSTInvoice[],
  creditNotes: CreditNote[]
): Gstr1Summary {
  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
  const b2bInvoices = activeInvoices.filter((i) => Boolean(i.retailerGstin && isValidGSTIN(i.retailerGstin)));
  const b2csInvoices = activeInvoices.filter((i) => !i.retailerGstin || !isValidGSTIN(i.retailerGstin));

  const b2bTaxableTotal = round2(b2bInvoices.reduce((s, i) => s + i.totalTaxableValue, 0));
  const b2csTaxableTotal = round2(b2csInvoices.reduce((s, i) => s + i.totalTaxableValue, 0));
  const cdnrCreditTotal = round2(creditNotes.reduce((s, c) => s + c.totalCredit, 0));

  const grossTax = activeInvoices.reduce((s, i) => s + i.totalCgst + i.totalSgst + i.totalIgst + i.totalCess, 0);
  const reversedTax = creditNotes.reduce((s, c) => s + c.cgstAmount + c.sgstAmount + c.igstAmount, 0);
  const totalOutputTax = round2(Math.max(0, grossTax - reversedTax));

  return {
    b2bInvoices,
    b2csInvoices,
    cdnrCreditNotes: creditNotes,
    b2bTaxableTotal,
    b2csTaxableTotal,
    cdnrCreditTotal,
    totalOutputTax
  };
}

export function buildGstr1B2BCsv(invoices: GSTInvoice[]): string {
  const b2b = invoices.filter((i) => i.status !== 'CANCELLED' && Boolean(i.retailerGstin && isValidGSTIN(i.retailerGstin)));
  return buildCsvReport(
    [
      'GSTIN/UIN of Recipient',
      'Receiver Name',
      'Invoice Number',
      'Invoice Date',
      'Invoice Value',
      'Place Of Supply',
      'Supply Type',
      'Taxable Value',
      'CGST Amount',
      'SGST Amount',
      'IGST Amount',
      'Cess Amount'
    ],
    b2b.map((inv) => [
      inv.retailerGstin ?? '',
      inv.retailerName,
      inv.invoiceNumber,
      inv.invoiceDate,
      inv.grandTotal,
      inv.buyerStateCode,
      inv.supplyType,
      inv.totalTaxableValue,
      inv.totalCgst,
      inv.totalSgst,
      inv.totalIgst,
      inv.totalCess
    ])
  );
}

export function buildGstr1CDNRCsv(creditNotes: CreditNote[]): string {
  return buildCsvReport(
    [
      'Note Number',
      'Note Date',
      'Original Invoice',
      'Receiver Name',
      'Reason',
      'Taxable Value',
      'CGST Reversal',
      'SGST Reversal',
      'IGST Reversal',
      'Total Credit Value'
    ],
    creditNotes.map((cn) => [
      cn.creditNoteNumber,
      cn.date,
      cn.invoiceNumber ?? cn.invoiceId,
      cn.retailerName ?? cn.retailerId,
      cn.reason,
      cn.taxableAmount,
      cn.cgstAmount,
      cn.sgstAmount,
      cn.igstAmount,
      cn.totalCredit
    ])
  );
}

export function buildGstr1HsnCsv(invoices: GSTInvoice[]): string {
  const allLines = invoices.filter((i) => i.status !== 'CANCELLED').flatMap((i) => i.lines);
  const hsnRows = summarizeHSN(allLines);
  return buildCsvReport(
    ['HSN Code', 'GST Rate (%)', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Cess', 'Total Tax'],
    hsnRows.map((r) => [
      r.hsnCode,
      r.gstRate,
      r.taxableValue,
      r.cgstAmount,
      r.sgstAmount,
      r.igstAmount,
      r.cessAmount,
      r.totalTax
    ])
  );
}

export function buildGstr1Json(
  company: CompanySettings,
  filingPeriodMMYYYY: string,
  invoices: GSTInvoice[],
  creditNotes: CreditNote[]
): Record<string, unknown> {
  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
  const summary = buildGstr1Summary(activeInvoices, creditNotes);
  const allLines = activeInvoices.flatMap((i) => i.lines);
  return {
    gstin: company.gstin || 'UNREGISTERED',
    legalName: company.legalName,
    fp: filingPeriodMMYYYY,
    generatedAt: new Date().toISOString(),
    b2bCount: summary.b2bInvoices.length,
    b2csCount: summary.b2csInvoices.length,
    cdnrCount: summary.cdnrCreditNotes.length,
    netOutputTaxINR: summary.totalOutputTax,
    b2b: summary.b2bInvoices.map((i) => ({
      ctin: i.retailerGstin,
      inum: i.invoiceNumber,
      idt: i.invoiceDate,
      val: i.grandTotal,
      pos: i.buyerStateCode,
      txval: i.totalTaxableValue,
      camt: i.totalCgst,
      samt: i.totalSgst,
      iamt: i.totalIgst
    })),
    b2cs: summary.b2csInvoices.map((i) => ({
      inum: i.invoiceNumber,
      pos: i.buyerStateCode,
      txval: i.totalTaxableValue,
      val: i.grandTotal
    })),
    cdnr: summary.cdnrCreditNotes.map((c) => ({
      nt_num: c.creditNoteNumber,
      nt_dt: c.date,
      inum: c.invoiceNumber ?? c.invoiceId,
      rsn: c.reason,
      txval: c.taxableAmount,
      val: c.totalCredit
    })),
    hsn: summarizeHSN(allLines)
  };
}

/**
 * Generates an NPCI-standard UPI payment deep link.
 */
export function buildUpiPaymentLink(
  upiId: string,
  payeeName: string,
  amountINR: number,
  note: string
): string {
  const pa = upiId.trim();
  if (!pa) return '';
  const params = new URLSearchParams({
    pa,
    pn: payeeName.trim() || 'Distributor',
    am: Math.max(0, round2(amountINR)).toFixed(2),
    cu: 'INR',
    tn: note.trim().slice(0, 60)
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Builds a pre-filled WhatsApp share URL (zero API cost) for GST Invoice summary.
 */
export function buildWhatsAppInvoiceUrl(
  phone: string,
  invoice: GSTInvoice,
  company: CompanySettings
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(phone);
  const lines = [
    `*Tax Invoice: ${invoice.invoiceNumber}*`,
    `From: ${company.legalName}${company.gstin ? ` (GSTIN: ${company.gstin})` : ''}`,
    `To: ${invoice.retailerName}`,
    `Date: ${invoice.invoiceDate} | Due: ${invoice.dueDate}`,
    `Total Amount: *${formatINR(invoice.grandTotal)}*`,
    `Balance Due: *${formatINR(invoice.balanceDue)}*`
  ];
  if (company.upiId) {
    lines.push(`Pay via UPI: ${company.upiId}`);
    const payAmt = invoice.balanceDue > 0 ? invoice.balanceDue : invoice.grandTotal;
    if (payAmt > 0) {
      const upiUrl = buildUpiPaymentLink(company.upiId, company.legalName, payAmt, `Invoice ${invoice.invoiceNumber}`);
      if (upiUrl) {
        lines.push(`UPI Pay Link: ${upiUrl}`);
      }
    }
  }
  lines.push('Thank you for your business!');
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

/**
 * Builds a pre-filled WhatsApp payment reminder URL for overdue retailer balances.
 */
export function buildWhatsAppPaymentReminderUrl(
  phone: string,
  retailerName: string,
  outstandingINR: number,
  company: CompanySettings,
  overdueDays?: number
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(phone);
  const lines = [
    `Namaste ${retailerName},`,
    `Gentle payment reminder from *${company.legalName}*.`,
    overdueDays && overdueDays > 0
      ? `Overdue balance (${overdueDays} day(s) past due): *${formatINR(outstandingINR)}*.`
      : `Current outstanding balance: *${formatINR(outstandingINR)}*.`
  ];
  if (company.upiId) {
    lines.push(`You can pay conveniently via UPI ID: ${company.upiId}`);
    if (outstandingINR > 0) {
      const upiUrl = buildUpiPaymentLink(
        company.upiId,
        company.legalName,
        outstandingINR,
        `Balance ${retailerName.slice(0, 30)}`
      );
      if (upiUrl) {
        lines.push(`UPI Pay Link: ${upiUrl}`);
      }
    }
  }
  lines.push('Please share the UTR/screenshot once paid. Thank you!');
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildWhatsAppInvoicePdfShareUrl(
  phone: string,
  invoice: GSTInvoice,
  company: CompanySettings,
  pdfFilename: string
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(phone);
  const docLabel = invoice.documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'Tax Invoice';
  const lines = [
    `*${docLabel}: ${invoice.invoiceNumber}*`,
    `From: ${company.legalName}${company.gstin ? ` (GSTIN: ${company.gstin})` : ''}`,
    `To: ${invoice.retailerName}`,
    `Date: ${invoice.invoiceDate} | Due: ${invoice.dueDate}`,
    `Total Amount: *${formatINR(invoice.grandTotal)}*`,
    `Balance Due: *${formatINR(invoice.balanceDue)}*`,
    `PDF File: ${pdfFilename} (attached)`
  ];
  if (company.upiId) {
    lines.push(`Pay via UPI: ${company.upiId}`);
    const payAmt = invoice.balanceDue > 0 ? invoice.balanceDue : invoice.grandTotal;
    if (payAmt > 0) {
      const upiUrl = buildUpiPaymentLink(company.upiId, company.legalName, payAmt, `Invoice ${invoice.invoiceNumber}`);
      if (upiUrl) {
        lines.push(`UPI Pay Link: ${upiUrl}`);
      }
    }
  }
  lines.push('Thank you for your business!');
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export interface OverduePartySummary {
  retailer: Retailer;
  overdueAmount: number;
  totalOutstanding: number;
  overdueInvoiceCount: number;
  maxDaysOverdue: number;
  oldestDueDate: string | null;
}

export function computeOverdueParties(
  retailers: Retailer[],
  invoices: GSTInvoice[],
  todayIso: string = getIstDateIso()
): OverduePartySummary[] {
  const todayClean = todayIso.slice(0, 10);
  const byRetailer = new Map<string, GSTInvoice[]>();

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED' || inv.balanceDue <= 0) continue;
    const list = byRetailer.get(inv.retailerId) ?? [];
    list.push(inv);
    byRetailer.set(inv.retailerId, list);
  }

  const results: OverduePartySummary[] = [];
  for (const ret of retailers) {
    const openInvs = byRetailer.get(ret.id) ?? [];
    let overdueAmount = 0;
    let overdueInvoiceCount = 0;
    let maxDaysOverdue = 0;
    let oldestDueDate: string | null = null;

    for (const inv of openInvs) {
      const dueStr = (inv.dueDate || inv.invoiceDate).slice(0, 10);
      const daysPast = /^\d{4}-\d{2}-\d{2}$/.test(dueStr) ? diffDaysIst(dueStr, todayClean) : 0;
      if (daysPast > 0) {
        overdueAmount = round2(overdueAmount + inv.balanceDue);
        overdueInvoiceCount += 1;
        if (daysPast > maxDaysOverdue) {
          maxDaysOverdue = daysPast;
          oldestDueDate = dueStr;
        }
      }
    }

    const totalOutstanding = round2(Math.max(ret.outstandingBalance, overdueAmount));
    if (overdueAmount > 0 || totalOutstanding > 0) {
      results.push({
        retailer: ret,
        overdueAmount: overdueAmount > 0 ? overdueAmount : totalOutstanding,
        totalOutstanding,
        overdueInvoiceCount,
        maxDaysOverdue,
        oldestDueDate
      });
    }
  }

  return results.sort((a, b) => {
    if (b.maxDaysOverdue !== a.maxDaysOverdue) return b.maxDaysOverdue - a.maxDaysOverdue;
    return b.overdueAmount - a.overdueAmount;
  });
}
