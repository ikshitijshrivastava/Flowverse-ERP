import {
  CreditNote,
  DeliveryAssignment,
  ExpenseCategory,
  GSTInvoice,
  InventoryBatch,
  OperatingExpense,
  PaymentMode,
  PaymentReceipt,
  ProductSKU,
  PurchaseInvoice,
  Retailer,
  SalesOrder,
  StockAuditVariance,
  StockMovement,
  SupplierPayment
} from '../types/domain';
import { round2 } from './gstEngine';
import { getNearExpiryBatches, getReorderSuggestions } from './fefoEngine';
import { escapeXml, formatTallyDate } from './erpIntegrationEngine';
import { buildCsvReport } from './principalBiEngine';
import { AppTabId } from './helpIndex';
import { formatINR } from './indianFormat';
import { getIstDateIso } from './istDate';

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  FUEL_FREIGHT: 'Van Fuel & Local Freight',
  WAREHOUSE_RENT: 'Warehouse Rent & Lease',
  STAFF_SALARY: 'Staff Salary & Incentives',
  UTILITIES: 'Electricity, Internet & Phone',
  LOADING_HANDLING: 'Loading / Unloading (Hamali)',
  MARKETING_PROMO: 'Trade Marketing & Displays',
  MISC_ADMIN: 'Misc. Admin & Stationery'
};

// ===== 1. DAILY CASHBOOK / BANK DAYBOOK ENGINE =====

export interface CashbookEntry {
  id: string;
  date: string;
  voucherNumber: string;
  entryType: 'RETAILER_RECEIPT' | 'SUPPLIER_PAYOUT' | 'OPERATING_EXPENSE';
  partyOrPayee: string;
  description: string;
  mode: PaymentMode;
  accountBucket: 'CASH' | 'BANK';
  inflow: number;
  outflow: number;
  runningBalance: number;
}

export interface CashbookSummary {
  entries: CashbookEntry[];
  totalInflow: number;
  totalOutflow: number;
  netCashFlow: number;
  cashBalance: number;
  bankBalance: number;
}

export function buildCashbookLedger(
  payments: PaymentReceipt[],
  supplierPayments: SupplierPayment[],
  expenses: OperatingExpense[],
  retailers: Retailer[],
  bucketFilter: 'ALL' | 'CASH' | 'BANK' = 'ALL'
): CashbookSummary {
  interface RawCashRow {
    id: string;
    date: string;
    rank: number;
    voucherNumber: string;
    entryType: CashbookEntry['entryType'];
    partyOrPayee: string;
    description: string;
    mode: PaymentMode;
    accountBucket: 'CASH' | 'BANK';
    inflow: number;
    outflow: number;
  }

  const raw: RawCashRow[] = [];

  for (const p of payments) {
    if (p.reconciliationStatus === 'PENDING_RECONCILIATION' || p.reconciliationStatus === 'REVERSED') continue;
    const ret = retailers.find((r) => r.id === p.retailerId);
    const bucket = p.mode === 'CASH' ? 'CASH' : 'BANK';
    raw.push({
      id: `cb-in-${p.id}`,
      date: p.date,
      rank: 1,
      voucherNumber: p.receiptNumber,
      entryType: 'RETAILER_RECEIPT',
      partyOrPayee: ret?.name ?? p.retailerId,
      description: `Collection (${p.mode} • ${p.referenceNo})`,
      mode: p.mode,
      accountBucket: bucket,
      inflow: round2(p.amount),
      outflow: 0
    });
  }

  for (const sp of supplierPayments) {
    const bucket = sp.mode === 'CASH' ? 'CASH' : 'BANK';
    raw.push({
      id: `cb-sp-${sp.id}`,
      date: sp.date,
      rank: 2,
      voucherNumber: sp.voucherNumber,
      entryType: 'SUPPLIER_PAYOUT',
      partyOrPayee: sp.principalName,
      description: `Supplier Payout (${sp.mode} • ${sp.referenceNo})`,
      mode: sp.mode,
      accountBucket: bucket,
      inflow: 0,
      outflow: round2(sp.amount)
    });
  }

  for (const exp of expenses) {
    const bucket = exp.mode === 'CASH' ? 'CASH' : 'BANK';
    raw.push({
      id: `cb-exp-${exp.id}`,
      date: exp.date,
      rank: 3,
      voucherNumber: exp.voucherNumber,
      entryType: 'OPERATING_EXPENSE',
      partyOrPayee: exp.payeeName,
      description: `${EXPENSE_CATEGORY_LABELS[exp.category]}: ${exp.description}`,
      mode: exp.mode,
      accountBucket: bucket,
      inflow: 0,
      outflow: round2(exp.amount)
    });
  }

  raw.sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    return d !== 0 ? d : a.rank - b.rank;
  });

  let cashBalance = 0;
  let bankBalance = 0;
  for (const r of raw) {
    const delta = round2(r.inflow - r.outflow);
    if (r.accountBucket === 'CASH') cashBalance = round2(cashBalance + delta);
    else bankBalance = round2(bankBalance + delta);
  }

  const filtered = bucketFilter === 'ALL' ? raw : raw.filter((r) => r.accountBucket === bucketFilter);

  let running = 0;
  let totalInflow = 0;
  let totalOutflow = 0;
  const entries: CashbookEntry[] = filtered.map((r) => {
    running = round2(running + r.inflow - r.outflow);
    totalInflow = round2(totalInflow + r.inflow);
    totalOutflow = round2(totalOutflow + r.outflow);
    return {
      id: r.id,
      date: r.date,
      voucherNumber: r.voucherNumber,
      entryType: r.entryType,
      partyOrPayee: r.partyOrPayee,
      description: r.description,
      mode: r.mode,
      accountBucket: r.accountBucket,
      inflow: r.inflow,
      outflow: r.outflow,
      runningBalance: running
    };
  });

  return {
    entries,
    totalInflow,
    totalOutflow,
    netCashFlow: round2(totalInflow - totalOutflow),
    cashBalance,
    bankBalance
  };
}

export function buildCashbookCsv(summary: CashbookSummary): string {
  return buildCsvReport(
    ['Date', 'Voucher No', 'Type', 'Party / Payee', 'Description', 'Mode', 'Account', 'Inflow (INR)', 'Outflow (INR)', 'Running Balance (INR)'],
    summary.entries.map((e) => [
      e.date,
      e.voucherNumber,
      e.entryType,
      e.partyOrPayee,
      e.description,
      e.mode,
      e.accountBucket,
      e.inflow,
      e.outflow,
      e.runningBalance
    ])
  );
}

// ===== 2. PROFIT & LOSS (P&L) STATEMENT ENGINE =====

export interface ProfitAndLossSummary {
  grossTaxableSales: number;
  salesReturnsTaxable: number;
  netTaxableSales: number;
  estimatedCogs: number;
  grossProfit: number;
  grossMarginPercent: number;
  totalOperatingExpenses: number;
  expensesByCategory: Array<{ category: ExpenseCategory; label: string; amount: number }>;
  netProfit: number;
  netMarginPercent: number;
}

/**
 * Computes Distributor Profit & Loss (excluding GST pass-through taxes):
 * - Net Taxable Sales = Sum(Invoice Taxable) - Sum(CreditNote Taxable)
 * - COGS = Exact SKU purchasePrice * (billedQty + freeQty) for line-item invoices,
 *          or 85% conservative fallback for opening summary invoices without lines.
 */
export function computeProfitAndLoss(
  invoices: GSTInvoice[],
  creditNotes: CreditNote[],
  products: ProductSKU[],
  expenses: OperatingExpense[]
): ProfitAndLossSummary {
  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
  const grossTaxableSales = round2(activeInvoices.reduce((s, i) => s + i.totalTaxableValue, 0));
  const salesReturnsTaxable = round2(creditNotes.reduce((s, c) => s + c.taxableAmount, 0));
  const netTaxableSales = round2(Math.max(0, grossTaxableSales - salesReturnsTaxable));

  let rawCogs = 0;
  for (const inv of activeInvoices) {
    if (inv.lines.length > 0) {
      for (const l of inv.lines) {
        const sku = products.find((p) => p.id === l.skuId);
        const unitCost = sku ? sku.purchasePrice : round2(l.unitPrice * 0.85);
        rawCogs = round2(rawCogs + unitCost * (l.qty + l.freeQty));
      }
    } else {
      rawCogs = round2(rawCogs + inv.totalTaxableValue * 0.85);
    }
  }

  // Adjust COGS proportionally for sales return credit notes
  const cogsRatio = grossTaxableSales > 0 ? rawCogs / grossTaxableSales : 0.85;
  const returnedCogs = round2(salesReturnsTaxable * cogsRatio);
  const estimatedCogs = round2(Math.max(0, rawCogs - returnedCogs));

  const grossProfit = round2(netTaxableSales - estimatedCogs);
  const grossMarginPercent = netTaxableSales > 0 ? round2((grossProfit / netTaxableSales) * 100) : 0;

  const catMap = new Map<ExpenseCategory, number>();
  let totalOperatingExpenses = 0;
  for (const exp of expenses) {
    totalOperatingExpenses = round2(totalOperatingExpenses + exp.amount);
    catMap.set(exp.category, round2((catMap.get(exp.category) ?? 0) + exp.amount));
  }

  const expensesByCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      label: EXPENSE_CATEGORY_LABELS[category],
      amount
    }))
    .sort((a, b) => b.amount - a.amount);

  const netProfit = round2(grossProfit - totalOperatingExpenses);
  const netMarginPercent = netTaxableSales > 0 ? round2((netProfit / netTaxableSales) * 100) : 0;

  return {
    grossTaxableSales,
    salesReturnsTaxable,
    netTaxableSales,
    estimatedCogs,
    grossProfit,
    grossMarginPercent,
    totalOperatingExpenses,
    expensesByCategory,
    netProfit,
    netMarginPercent
  };
}

/**
 * Generates TallyPrime Payment Vouchers XML for Operating Expenses & Supplier Payouts.
 */
export function generateTallyPaymentVouchersXml(
  expenses: OperatingExpense[],
  supplierPayments: SupplierPayment[],
  companyName: string = 'Sharma Distributors'
): string {
  const expenseMessages = expenses.map((e) => {
    const bankLedger = e.mode === 'CASH' ? 'Cash' : 'Bank Account';
    const expLedger = escapeXml(EXPENSE_CATEGORY_LABELS[e.category]);
    return `
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Payment" ACTION="Create">
            <DATE>${formatTallyDate(e.date)}</DATE>
            <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escapeXml(e.voucherNumber)}</VOUCHERNUMBER>
            <NARRATION>${escapeXml(`${e.payeeName} - ${e.description} (${e.referenceNo})`)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${expLedger}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${e.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${bankLedger}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${e.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
  });

  const supplierMessages = supplierPayments.map((sp) => {
    const bankLedger = sp.mode === 'CASH' ? 'Cash' : 'Bank Account';
    const party = escapeXml(sp.principalName);
    return `
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Payment" ACTION="Create">
            <DATE>${formatTallyDate(sp.date)}</DATE>
            <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escapeXml(sp.voucherNumber)}</VOUCHERNUMBER>
            <NARRATION>${escapeXml(`Supplier Payment ${sp.mode} Ref: ${sp.referenceNo}`)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${party}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${sp.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${bankLedger}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${sp.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
  });

  const body = [...expenseMessages, ...supplierMessages].join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES><SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${body}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

// ===== 3. WAREHOUSE VALUATION & PHYSICAL STOCK AUDIT ENGINE =====

export interface WarehouseValuationSummary {
  totalUnits: number;
  activeBatchCount: number;
  purchaseCostValue: number;
  wholesaleSellingValue: number;
  mrpValue: number;
}

export function computeWarehouseValuation(
  batches: InventoryBatch[],
  warehouseFilter: string = 'ALL'
): WarehouseValuationSummary {
  const scoped = batches.filter(
    (b) => b.qtyAvailable > 0 && (warehouseFilter === 'ALL' || b.warehouseId === warehouseFilter)
  );
  let totalUnits = 0;
  let purchaseCostValue = 0;
  let wholesaleSellingValue = 0;
  let mrpValue = 0;

  for (const b of scoped) {
    totalUnits += b.qtyAvailable;
    purchaseCostValue = round2(purchaseCostValue + b.qtyAvailable * b.purchasePrice);
    wholesaleSellingValue = round2(wholesaleSellingValue + b.qtyAvailable * b.sellingPrice);
    mrpValue = round2(mrpValue + b.qtyAvailable * b.mrp);
  }

  return {
    totalUnits,
    activeBatchCount: scoped.length,
    purchaseCostValue,
    wholesaleSellingValue,
    mrpValue
  };
}

export function computeStockAuditVariances(
  batches: InventoryBatch[],
  products: ProductSKU[],
  physicalCounts: Record<string, number>
): {
  variances: StockAuditVariance[];
  netVarianceUnits: number;
  netVarianceValueINR: number;
} {
  const variances: StockAuditVariance[] = [];
  let netVarianceUnits = 0;
  let netVarianceValueINR = 0;

  for (const b of batches) {
    if (!(b.id in physicalCounts)) continue;
    const physicalQty = Math.max(0, Math.floor(physicalCounts[b.id]));
    const varianceQty = physicalQty - b.qtyAvailable;
    if (varianceQty === 0) continue;

    const sku = products.find((p) => p.id === b.skuId);
    const varianceValueINR = round2(varianceQty * b.purchasePrice);
    netVarianceUnits += varianceQty;
    netVarianceValueINR = round2(netVarianceValueINR + varianceValueINR);

    variances.push({
      batchId: b.id,
      skuId: b.skuId,
      skuCode: sku?.skuCode ?? b.skuId,
      skuName: sku?.name ?? b.skuId,
      warehouseId: b.warehouseId,
      batchNumber: b.batchNumber,
      systemQty: b.qtyAvailable,
      physicalQty,
      varianceQty,
      unitCost: b.purchasePrice,
      varianceValueINR
    });
  }

  return { variances, netVarianceUnits, netVarianceValueINR };
}

export function applyStockAuditAdjustments(
  batches: InventoryBatch[],
  variances: StockAuditVariance[],
  actorName: string,
  auditNote: string = 'Physical cycle count reconciliation'
): {
  updatedBatches: InventoryBatch[];
  changedBatches: InventoryBatch[];
  movements: StockMovement[];
} {
  const varMap = new Map(variances.map((v) => [v.batchId, v]));
  const changedBatches: InventoryBatch[] = [];
  const movements: StockMovement[] = [];
  const nowIso = new Date().toISOString();
  const baseTs = Date.now();

  const updatedBatches = batches.map((b, idx) => {
    const v = varMap.get(b.id);
    if (!v) return b;
    const next: InventoryBatch = { ...b, qtyAvailable: v.physicalQty };
    changedBatches.push(next);
    movements.push({
      id: `mov-aud-${baseTs}-${idx}`,
      skuId: b.skuId,
      batchId: b.id,
      warehouseId: b.warehouseId,
      type: 'ADJUSTMENT',
      quantityDelta: v.varianceQty,
      reason: `${auditNote} (Sys ${v.systemQty} -> Phys ${v.physicalQty})`,
      createdBy: actorName,
      createdAt: nowIso
    });
    return next;
  });

  return { updatedBatches, changedBatches, movements };
}

// ===== 4. SMART OPERATIONAL ALERTS ENGINE =====

export interface OperationalAlert {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  category: 'EXPIRY' | 'REORDER' | 'CREDIT' | 'ORDERS' | 'DISPATCH' | 'PAYABLES' | 'SYNC';
  title: string;
  detail: string;
  targetTab: AppTabId;
}

export function buildOperationalAlerts(input: {
  batches: InventoryBatch[];
  products: ProductSKU[];
  retailers: Retailer[];
  salesOrders: SalesOrder[];
  invoices: GSTInvoice[];
  deliveries: DeliveryAssignment[];
  purchaseInvoices: PurchaseInvoice[];
  pendingSyncCount: number;
  asOfDate?: string;
}): OperationalAlert[] {
  const alerts: OperationalAlert[] = [];
  const today = input.asOfDate ?? getIstDateIso();

  // 1. Cloud Sync Failures
  if (input.pendingSyncCount > 0) {
    alerts.push({
      id: 'al-sync',
      severity: 'CRITICAL',
      category: 'SYNC',
      title: `${input.pendingSyncCount} Pending Cloud Sync Record(s)`,
      detail: 'Some offline or rejected writes are waiting to retry to Firestore.',
      targetTab: 'dashboard'
    });
  }

  // 2. Credit Limit Breaches
  const overCredit = input.retailers.filter((r) => r.creditLimit > 0 && r.outstandingBalance > r.creditLimit);
  for (const r of overCredit) {
    alerts.push({
      id: `al-cred-${r.id}`,
      severity: 'CRITICAL',
      category: 'CREDIT',
      title: `Credit Limit Breached: ${r.name}`,
      detail: `Outstanding ${formatINR(r.outstandingBalance)} exceeds limit ${formatINR(r.creditLimit)}.`,
      targetTab: 'collections'
    });
  }

  // 3. Near-Expiry Batches (within 60 days)
  const nearExp = getNearExpiryBatches(input.batches, 60, today);
  if (nearExp.length > 0) {
    alerts.push({
      id: 'al-expiry',
      severity: 'CRITICAL',
      category: 'EXPIRY',
      title: `${nearExp.length} Batch(es) Expiring Within 60 Days`,
      detail: `Prioritize FEFO billing or supplier return claim for batches: ${nearExp.slice(0, 3).map((b) => b.batchNumber).join(', ')}.`,
      targetTab: 'inventory'
    });
  }

  // 4. Low-Stock Reorder Suggestions
  const reorders = getReorderSuggestions(input.products, input.batches, today);
  if (reorders.length > 0) {
    alerts.push({
      id: 'al-reorder',
      severity: 'WARNING',
      category: 'REORDER',
      title: `${reorders.length} Product SKU(s) Below Reorder Level`,
      detail: `Raise Principal POs for: ${reorders.slice(0, 3).map((r) => r.sku.skuCode).join(', ')}.`,
      targetTab: 'procurement'
    });
  }

  // 5. Pending B2B Sales Orders awaiting approval / billing
  const pendingOrders = input.salesOrders.filter((o) => o.status === 'DRAFT' || o.status === 'APPROVED');
  if (pendingOrders.length > 0) {
    alerts.push({
      id: 'al-orders',
      severity: 'WARNING',
      category: 'ORDERS',
      title: `${pendingOrders.length} B2B Sales Order(s) Awaiting Conversion`,
      detail: 'Review and convert approved B2B orders into GST Tax Invoices.',
      targetTab: 'orders'
    });
  }

  // 6. Unassigned Invoices awaiting Van Dispatch
  const dispatchedIds = new Set(input.deliveries.map((d) => d.invoiceId));
  const unassigned = input.invoices.filter((i) => !dispatchedIds.has(i.id));
  if (unassigned.length > 0) {
    alerts.push({
      id: 'al-dispatch',
      severity: 'INFO',
      category: 'DISPATCH',
      title: `${unassigned.length} GST Invoice(s) Not Yet Dispatched`,
      detail: 'Assign pending invoices onto a delivery van route and print the Pick Sheet.',
      targetTab: 'delivery'
    });
  }

  // 7. Overdue Supplier Bills
  const overdueBills = input.purchaseInvoices.filter((b) => b.balanceDue > 0 && b.dueDate < today);
  if (overdueBills.length > 0) {
    alerts.push({
      id: 'al-payables',
      severity: 'WARNING',
      category: 'PAYABLES',
      title: `${overdueBills.length} Overdue Principal Supplier Bill(s)`,
      detail: `Total overdue: ${formatINR(overdueBills.reduce((s, b) => s + b.balanceDue, 0))}.`,
      targetTab: 'payables'
    });
  }

  const sevRank: Record<OperationalAlert['severity'], number> = { CRITICAL: 1, WARNING: 2, INFO: 3 };
  return alerts.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);
}
