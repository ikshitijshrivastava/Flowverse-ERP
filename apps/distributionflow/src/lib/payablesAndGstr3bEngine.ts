import {
  CreditNote,
  DebitNote,
  GSTInvoice,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  Retailer,
  SalesOrder,
  TradeScheme
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { calculateGSTInvoice, round2 } from './gstEngine';
import { addMoney, mulMoney, pctMoney, reconcileBalanceDue, subMoney, sumMoney, toPaise } from './moneyMath';
import { addDaysIst, getIstDateIso } from './istDate';

// ===== 1. B2B SALES ORDER PIPELINE =====

export function buildSalesOrderDraft(
  orderNumber: string,
  retailer: Retailer,
  warehouseId: string,
  sellerStateCode: string,
  items: Array<{ sku: ProductSKU; qty: number; manualDiscountPercent?: number }>,
  schemes: TradeScheme[],
  source: SalesOrder['source'],
  createdBy: string,
  notes?: string
): SalesOrder {
  const calc = calculateGSTInvoice(items, sellerStateCode, retailer.stateCode, schemes);
  return {
    id: generateDocumentId('so'),
    orderNumber,
    retailerId: retailer.id,
    retailerName: retailer.name,
    warehouseId,
    orderDate: getIstDateIso(),
    status: 'DRAFT',
    source,
    createdBy,
    notes: notes?.trim() || undefined,
    lines: calc.lines.map((l) => ({
      skuId: l.skuId,
      qty: l.qty,
      unitPrice: l.unitPrice,
      discountPercent: l.discountPercent
    })),
    estimatedTotal: calc.grandTotal
  };
}

// ===== 2. SUPPLIER PURCHASE BILLS (ITC), DEBIT NOTES & AP RECONCILIATION =====

export function createPurchaseInvoiceFromPO(
  po: PurchaseOrder,
  principal: PrincipalCompany | undefined,
  sellerStateCode: string,
  supplierInvoiceNo?: string,
  invoiceDate?: string
): PurchaseInvoice {
  const buyerState = sellerStateCode || '29';
  const supplierState = principal?.stateCode || buyerState;
  const isIntra = supplierState === buyerState;

  let taxableValue = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  for (const line of po.lines) {
    const lineTaxable = mulMoney(line.purchasePrice, line.qtyOrdered);
    taxableValue = addMoney(taxableValue, lineTaxable);
    if (isIntra) {
      cgstAmount = addMoney(cgstAmount, pctMoney(lineTaxable, line.gstRate / 2));
      sgstAmount = addMoney(sgstAmount, pctMoney(lineTaxable, line.gstRate / 2));
    } else {
      igstAmount = addMoney(igstAmount, pctMoney(lineTaxable, line.gstRate));
    }
  }

  const grandTotal = Math.round(sumMoney([taxableValue, cgstAmount, sgstAmount, igstAmount]));
  const baseDateStr = invoiceDate ?? getIstDateIso();
  const terms = principal?.paymentTermsDays ?? 21;
  const dueDateStr = addDaysIst(baseDateStr, terms);

  return {
    id: generateDocumentId('pinv'),
    supplierInvoiceNo: supplierInvoiceNo?.trim() || `SUP/${po.poNumber.replace(/^PO\//, '')}`,
    poId: po.id,
    poNumber: po.poNumber,
    principalId: po.principalId,
    principalName: principal?.name ?? po.principalId,
    principalGstin: principal?.gstin,
    supplyType: isIntra ? 'INTRA_STATE' : 'INTER_STATE',
    invoiceDate: baseDateStr,
    dueDate: dueDateStr,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal,
    amountPaid: 0,
    balanceDue: grandTotal,
    status: 'UNPAID'
  };
}

export function calculateGstDebitNote(
  bill: PurchaseInvoice,
  requestedTaxableReturn: number,
  reason: DebitNote['reason'],
  debitNoteNumber: string,
  date: string = getIstDateIso(),
  notes?: string
): DebitNote {
  const maxTaxable = Math.max(0, bill.taxableValue);
  const taxableAmount = round2(Math.min(Math.max(0, requestedTaxableReturn), maxTaxable));
  const ratio = maxTaxable > 0 ? taxableAmount / maxTaxable : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (bill.supplyType === 'INTRA_STATE') {
    cgstAmount = round2(bill.cgstAmount * ratio);
    sgstAmount = round2(bill.sgstAmount * ratio);
  } else {
    igstAmount = round2(bill.igstAmount * ratio);
  }

  const totalDebit = Math.min(
    round2(taxableAmount + cgstAmount + sgstAmount + igstAmount),
    bill.grandTotal
  );

  return {
    id: generateDocumentId('dn'),
    debitNoteNumber,
    purchaseInvoiceId: bill.id,
    supplierInvoiceNo: bill.supplierInvoiceNo,
    principalId: bill.principalId,
    principalName: bill.principalName,
    supplyType: bill.supplyType,
    reason,
    date,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalDebit,
    notes: notes?.trim() || undefined
  };
}

export function applySupplierPaymentToBills(
  bills: PurchaseInvoice[],
  principalId: string,
  paymentAmount: number
): { updatedBills: PurchaseInvoice[]; unallocatedAdvance: number } {
  let remaining = round2(Math.max(0, paymentAmount));
  const openIds = bills
    .filter((b) => b.principalId === principalId && b.balanceDue > 0)
    .sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate))
    .map((b) => b.id);

  const alloc = new Map<string, number>();
  for (const id of openIds) {
    if (toPaise(remaining) <= 0) break;
    const bill = bills.find((b) => b.id === id)!;
    const pay = Math.min(bill.balanceDue, remaining);
    if (toPaise(pay) > 0) {
      alloc.set(id, round2(pay));
      remaining = subMoney(remaining, pay);
    }
  }

  const updatedBills = bills.map((bill) => {
    const paidNow = alloc.get(bill.id);
    if (!paidNow) return bill;
    const newPaid = Math.min(bill.grandTotal, addMoney(bill.amountPaid, paidNow));
    const newDue = reconcileBalanceDue(bill.grandTotal, newPaid);
    return {
      ...bill,
      amountPaid: newPaid,
      balanceDue: newDue,
      status: toPaise(newDue) <= 0 ? ('PAID' as const) : ('PARTIAL' as const)
    };
  });

  return { updatedBills, unallocatedAdvance: remaining };
}

// ===== 3. INDIAN GSTR-3B NET GST LIABILITY ENGINE =====

export interface Gstr3bSummary {
  grossOutputCgst: number;
  grossOutputSgst: number;
  grossOutputIgst: number;
  grossOutputCess: number;
  creditNoteTaxReversal: number;
  netOutputTax: number;

  grossInputCgst: number;
  grossInputSgst: number;
  grossInputIgst: number;
  debitNoteItcReversal: number;
  netEligibleItc: number;

  netCashGstPayable: number;
  carryForwardItcCredit: number;
}

export function computeGstr3bSummary(
  salesInvoices: GSTInvoice[],
  creditNotes: CreditNote[],
  purchaseInvoices: PurchaseInvoice[],
  debitNotes: DebitNote[]
): Gstr3bSummary {
  const activeSales = salesInvoices.filter((i) => i.status !== 'CANCELLED');
  const grossOutputCgst = sumMoney(activeSales.map((i) => i.totalCgst));
  const grossOutputSgst = sumMoney(activeSales.map((i) => i.totalSgst));
  const grossOutputIgst = sumMoney(activeSales.map((i) => i.totalIgst));
  const grossOutputCess = sumMoney(activeSales.map((i) => i.totalCess));
  const creditNoteTaxReversal = round2(
    creditNotes.reduce((s, c) => s + c.cgstAmount + c.sgstAmount + c.igstAmount, 0)
  );
  const netOutputTax = round2(
    Math.max(0, grossOutputCgst + grossOutputSgst + grossOutputIgst + grossOutputCess - creditNoteTaxReversal)
  );

  const grossInputCgst = round2(purchaseInvoices.reduce((s, p) => s + p.cgstAmount, 0));
  const grossInputSgst = round2(purchaseInvoices.reduce((s, p) => s + p.sgstAmount, 0));
  const grossInputIgst = round2(purchaseInvoices.reduce((s, p) => s + p.igstAmount, 0));
  const debitNoteItcReversal = round2(
    debitNotes.reduce((s, d) => s + d.cgstAmount + d.sgstAmount + d.igstAmount, 0)
  );
  const netEligibleItc = round2(
    Math.max(0, grossInputCgst + grossInputSgst + grossInputIgst - debitNoteItcReversal)
  );

  const netCashGstPayable = round2(Math.max(0, netOutputTax - netEligibleItc));
  const carryForwardItcCredit = round2(Math.max(0, netEligibleItc - netOutputTax));

  return {
    grossOutputCgst,
    grossOutputSgst,
    grossOutputIgst,
    grossOutputCess,
    creditNoteTaxReversal,
    netOutputTax,
    grossInputCgst,
    grossInputSgst,
    grossInputIgst,
    debitNoteItcReversal,
    netEligibleItc,
    netCashGstPayable,
    carryForwardItcCredit
  };
}

// ===== 4. TENANT JSON BACKUP VALIDATOR & RESTORE PARSER =====

export interface ParsedTenantBackup {
  valid: boolean;
  error?: string;
  schemaVersion?: string;
  exportedAt?: string;
  sourceTenantId?: string;
  recordCounts: Record<string, number>;
  data: Record<string, unknown[]>;
}

const RESTORABLE_KEYS = [
  'companySettings',
  'branches',
  'principals',
  'retailers',
  'products',
  'batches',
  'schemes',
  'stockMovements',
  'purchaseOrders',
  'salesOrders',
  'invoices',
  'creditNotes',
  'payments',
  'purchaseInvoices',
  'debitNotes',
  'supplierPayments',
  'expenses',
  'journalEntries',
  'bankReconciliations',
  'stockAdjustments',
  'targets',
  'visits',
  'deliveries',
  'claims',
  'auditLogs'
];

export function validateAndParseTenantBackup(rawJson: string): ParsedTenantBackup {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return { valid: false, error: 'Invalid backup file: missing root "data" object.', recordCounts: {}, data: {} };
    }

    const rawData = parsed.data as Record<string, unknown>;
    const cleanData: Record<string, unknown[]> = {};
    const recordCounts: Record<string, number> = {};
    let totalRecords = 0;

    for (const key of RESTORABLE_KEYS) {
      const val = rawData[key];
      if (Array.isArray(val)) {
        cleanData[key] = val;
        recordCounts[key] = val.length;
        totalRecords += val.length;
      }
    }

    if (totalRecords === 0) {
      return {
        valid: false,
        error: 'Backup file contains 0 recognized DistributionFlow-ERP records.',
        recordCounts: {},
        data: {}
      };
    }

    return {
      valid: true,
      schemaVersion: typeof parsed.schemaVersion === 'string' ? parsed.schemaVersion : 'unknown',
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
      sourceTenantId: typeof parsed.tenantId === 'string' ? parsed.tenantId : undefined,
      recordCounts,
      data: cleanData
    };
  } catch {
    return { valid: false, error: 'Malformed JSON file. Please select a valid DistributionFlow-ERP backup.', recordCounts: {}, data: {} };
  }
}
