import {
  AccountCode,
  AccountType,
  BankReconciliationRecord,
  CreditNote,
  DebitNote,
  GSTInvoice,
  JournalEntry,
  JournalLine,
  OperatingExpense,
  PaymentReceipt,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  Retailer,
  SupplierPayment
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { round2 } from './gstEngine';
import { buildCashbookLedger, CashbookEntry } from './cashbookAndStockAuditEngine';
import { buildCsvReport } from './principalBiEngine';
import { getIstDateIso } from './istDate';

export interface AccountDefinition {
  code: AccountCode;
  name: string;
  type: AccountType;
  normalSide: 'DEBIT' | 'CREDIT';
}

export const CHART_OF_ACCOUNTS: Record<AccountCode, AccountDefinition> = {
  '1000': { code: '1000', name: 'Cash in Hand', type: 'ASSET', normalSide: 'DEBIT' },
  '1010': { code: '1010', name: 'Bank & UPI Accounts', type: 'ASSET', normalSide: 'DEBIT' },
  '1100': { code: '1100', name: 'Accounts Receivable (Retailers)', type: 'ASSET', normalSide: 'DEBIT' },
  '1200': { code: '1200', name: 'Merchandise Inventory', type: 'ASSET', normalSide: 'DEBIT' },
  '1300': { code: '1300', name: 'Input GST Receivable (ITC)', type: 'ASSET', normalSide: 'DEBIT' },
  '2000': { code: '2000', name: 'Accounts Payable (Principals)', type: 'LIABILITY', normalSide: 'CREDIT' },
  '2100': { code: '2100', name: 'Output GST Payable', type: 'LIABILITY', normalSide: 'CREDIT' },
  '3000': { code: '3000', name: 'Owner Capital & Opening Equity', type: 'EQUITY', normalSide: 'CREDIT' },
  '4000': { code: '4000', name: 'Sales Revenue (Taxable)', type: 'REVENUE', normalSide: 'CREDIT' },
  '4100': { code: '4100', name: 'Sales Returns & Credit Notes', type: 'REVENUE', normalSide: 'DEBIT' },
  '5000': { code: '5000', name: 'Cost of Goods Sold (COGS)', type: 'EXPENSE', normalSide: 'DEBIT' },
  '5100': { code: '5100', name: 'Operating Expenses', type: 'EXPENSE', normalSide: 'DEBIT' }
};

function makeLine(code: AccountCode, debit: number, credit: number): JournalLine {
  const def = CHART_OF_ACCOUNTS[code];
  return {
    accountCode: code,
    accountName: def.name,
    accountType: def.type,
    debit: round2(Math.max(0, debit)),
    credit: round2(Math.max(0, credit))
  };
}

function makeEntry(
  id: string,
  voucherNumber: string,
  date: string,
  sourceType: JournalEntry['sourceType'],
  sourceId: string,
  narration: string,
  rawLines: JournalLine[],
  createdBy?: string
): JournalEntry | null {
  const lines = rawLines.filter((l) => l.debit > 0 || l.credit > 0);
  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
  if (lines.length < 2 || totalDebit <= 0) return null;

  // Absorb <= ₹1 statutory Indian GST round-off cleanly so every voucher balances to the paise
  const diff = round2(totalDebit - totalCredit);
  if (Math.abs(diff) > 0 && Math.abs(diff) <= 1.0) {
    if (diff > 0) {
      lines.push(makeLine('4000', 0, diff));
    } else {
      lines.push(makeLine('5100', Math.abs(diff), 0));
    }
  }

  const finalDr = round2(lines.reduce((s, l) => s + l.debit, 0));
  const finalCr = round2(lines.reduce((s, l) => s + l.credit, 0));

  return {
    id,
    voucherNumber,
    date,
    sourceType,
    sourceId,
    narration,
    lines,
    totalDebit: finalDr,
    totalCredit: finalCr,
    createdBy
  };
}

export function validateManualJournalEntry(
  lines: Array<{ accountCode: AccountCode; debit: number; credit: number }>
): { valid: boolean; totalDebit: number; totalCredit: number; error?: string } {
  const nonZero = lines.filter((l) => l.debit > 0 || l.credit > 0);
  if (nonZero.length < 2) {
    return { valid: false, totalDebit: 0, totalCredit: 0, error: 'A double-entry journal requires at least 2 non-zero lines.' };
  }
  for (const l of nonZero) {
    if (l.debit < 0 || l.credit < 0) {
      return { valid: false, totalDebit: 0, totalCredit: 0, error: 'Debit and Credit amounts must be non-negative.' };
    }
    if (l.debit > 0 && l.credit > 0) {
      return { valid: false, totalDebit: 0, totalCredit: 0, error: 'Each journal line must have either a Debit or a Credit, not both.' };
    }
    if (!CHART_OF_ACCOUNTS[l.accountCode]) {
      return { valid: false, totalDebit: 0, totalCredit: 0, error: `Unknown account code: ${l.accountCode}` };
    }
  }
  const totalDebit = round2(nonZero.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(nonZero.reduce((s, l) => s + l.credit, 0));
  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    return {
      valid: false,
      totalDebit,
      totalCredit,
      error: `Journal is out of balance (Dr ${totalDebit.toFixed(2)} != Cr ${totalCredit.toFixed(2)}).`
    };
  }
  return { valid: true, totalDebit, totalCredit };
}

export function createManualJournalEntry(input: {
  voucherNumber: string;
  date: string;
  narration: string;
  lines: Array<{ accountCode: AccountCode; debit: number; credit: number }>;
  createdBy: string;
}): { ok: boolean; entry?: JournalEntry; error?: string } {
  const check = validateManualJournalEntry(input.lines);
  if (!check.valid) {
    return { ok: false, error: check.error };
  }
  const builtLines = input.lines
    .filter((l) => l.debit > 0 || l.credit > 0)
    .map((l) => makeLine(l.accountCode, l.debit, l.credit));

  return {
    ok: true,
    entry: {
      id: generateDocumentId('jrn'),
      voucherNumber: input.voucherNumber,
      date: input.date,
      sourceType: 'MANUAL_JOURNAL',
      sourceId: `manual-${Date.now()}`,
      narration: input.narration.trim() || 'Manual Journal Voucher',
      lines: builtLines,
      totalDebit: check.totalDebit,
      totalCredit: check.totalCredit,
      createdBy: input.createdBy
    }
  };
}

/**
 * Creates a balanced Reversal Journal Entry (swapping Debits & Credits) instead of deleting posted financial history.
 */
export function createReversalJournalEntry(
  original: JournalEntry,
  voucherNumber: string,
  reason: string,
  createdBy: string,
  date: string = getIstDateIso()
): JournalEntry {
  const reversedLines: JournalLine[] = original.lines.map((l) => ({
    ...l,
    debit: l.credit,
    credit: l.debit
  }));
  const totalDebit = round2(reversedLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(reversedLines.reduce((s, l) => s + l.credit, 0));

  return {
    id: generateDocumentId('jrn-rev'),
    voucherNumber,
    date,
    sourceType: 'REVERSAL_JOURNAL',
    sourceId: original.id,
    reversedEntryId: original.id,
    narration: `Reversal of ${original.voucherNumber}: ${reason.trim() || 'Accounting correction'}`,
    lines: reversedLines,
    totalDebit,
    totalCredit,
    createdBy
  };
}

/**
 * Generates a complete, balanced Double-Entry Journal Ledger derived from active (non-cancelled) operational vouchers
 * plus all persisted manual and reversal journal vouchers.
 */
export function buildDoubleEntryLedger(input: {
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  purchaseInvoices: PurchaseInvoice[];
  debitNotes: DebitNote[];
  supplierPayments: SupplierPayment[];
  expenses: OperatingExpense[];
  products: ProductSKU[];
  manualJournals?: JournalEntry[];
  openingInventoryCost?: number;
}): JournalEntry[] {
  const entries: JournalEntry[] = [];

  if (input.openingInventoryCost && input.openingInventoryCost > 0) {
    const openE = makeEntry(
      'je-opening-stock',
      'OB/001',
      '2026-04-01',
      'OPENING_STOCK',
      'opening',
      'Opening Merchandise Inventory Capital',
      [makeLine('1200', input.openingInventoryCost, 0), makeLine('3000', 0, input.openingInventoryCost)]
    );
    if (openE) entries.push(openE);
  }

  // 1. Active (non-cancelled) Sales Invoices -> Dr AR, Cr Sales, Cr Output GST + Dr COGS, Cr Inventory
  for (const inv of input.invoices) {
    if (inv.status === 'CANCELLED') continue;
    const gstTotal = round2(inv.totalCgst + inv.totalSgst + inv.totalIgst + inv.totalCess);
    let cogs = 0;
    if (inv.lines.length > 0) {
      for (const l of inv.lines) {
        const sku = input.products.find((p) => p.id === l.skuId);
        const unitCost = sku ? sku.purchasePrice : round2(l.unitPrice * 0.85);
        cogs = round2(cogs + unitCost * (l.qty + l.freeQty));
      }
    } else {
      cogs = round2(inv.totalTaxableValue * 0.85);
    }

    const lines: JournalLine[] = [
      makeLine('1100', inv.grandTotal, 0),
      makeLine('4000', 0, inv.totalTaxableValue),
      makeLine('2100', 0, gstTotal)
    ];
    if (cogs > 0) {
      lines.push(makeLine('5000', cogs, 0), makeLine('1200', 0, cogs));
    }

    const je = makeEntry(
      `je-inv-${inv.id}`,
      inv.invoiceNumber,
      inv.invoiceDate,
      'GST_INVOICE',
      inv.id,
      `GST Sales Invoice to ${inv.retailerName}`,
      lines
    );
    if (je) entries.push(je);
  }

  // 2. Credit Notes -> Dr Sales Returns, Dr Output GST, Cr AR
  for (const cn of input.creditNotes) {
    const gstRev = round2(cn.cgstAmount + cn.sgstAmount + cn.igstAmount);
    const je = makeEntry(
      `je-cn-${cn.id}`,
      cn.creditNoteNumber,
      cn.date,
      'CREDIT_NOTE',
      cn.id,
      `Credit Note (${cn.reason}) for ${cn.retailerName ?? cn.retailerId}`,
      [
        makeLine('4100', cn.taxableAmount, 0),
        makeLine('2100', gstRev, 0),
        makeLine('1100', 0, cn.totalCredit)
      ]
    );
    if (je) entries.push(je);
  }

  // 3. Confirmed Retailer Payments -> Dr Cash / Bank, Cr AR (skip unconfirmed field receipts)
  for (const pay of input.payments) {
    if (pay.reconciliationStatus === 'PENDING_RECONCILIATION' || pay.reconciliationStatus === 'REVERSED') continue;
    const cashAcc: AccountCode = pay.mode === 'CASH' ? '1000' : '1010';
    const je = makeEntry(
      `je-rcpt-${pay.id}`,
      pay.receiptNumber,
      pay.date,
      'RETAILER_PAYMENT',
      pay.id,
      `Retailer Collection via ${pay.mode} (${pay.referenceNo})`,
      [makeLine(cashAcc, pay.amount, 0), makeLine('1100', 0, pay.amount)]
    );
    if (je) entries.push(je);
  }

  // 4. Purchase Invoices -> Dr Inventory, Dr Input GST (ITC), Cr AP
  for (const bill of input.purchaseInvoices) {
    const itc = round2(bill.cgstAmount + bill.sgstAmount + bill.igstAmount);
    const je = makeEntry(
      `je-pinv-${bill.id}`,
      bill.supplierInvoiceNo,
      bill.invoiceDate,
      'PURCHASE_BILL',
      bill.id,
      `Purchase Bill from ${bill.principalName}`,
      [
        makeLine('1200', bill.taxableValue, 0),
        makeLine('1300', itc, 0),
        makeLine('2000', 0, bill.grandTotal)
      ]
    );
    if (je) entries.push(je);
  }

  // 5. Debit Notes -> Dr AP, Cr Inventory, Cr Input GST
  for (const dn of input.debitNotes) {
    const itcRev = round2(dn.cgstAmount + dn.sgstAmount + dn.igstAmount);
    const je = makeEntry(
      `je-dn-${dn.id}`,
      dn.debitNoteNumber,
      dn.date,
      'DEBIT_NOTE',
      dn.id,
      `Debit Note (${dn.reason}) to ${dn.principalName}`,
      [
        makeLine('2000', dn.totalDebit, 0),
        makeLine('1200', 0, dn.taxableAmount),
        makeLine('1300', 0, itcRev)
      ]
    );
    if (je) entries.push(je);
  }

  // 6. Supplier Payments -> Dr AP, Cr Cash / Bank
  for (const sp of input.supplierPayments) {
    const cashAcc: AccountCode = sp.mode === 'CASH' ? '1000' : '1010';
    const je = makeEntry(
      `je-spay-${sp.id}`,
      sp.voucherNumber,
      sp.date,
      'SUPPLIER_PAYMENT',
      sp.id,
      `Supplier Payout to ${sp.principalName} (${sp.mode} ${sp.referenceNo})`,
      [makeLine('2000', sp.amount, 0), makeLine(cashAcc, 0, sp.amount)]
    );
    if (je) entries.push(je);
  }

  // 7. Operating Expenses -> Dr Operating Expenses, Cr Cash / Bank
  for (const exp of input.expenses) {
    const cashAcc: AccountCode = exp.mode === 'CASH' ? '1000' : '1010';
    const je = makeEntry(
      `je-exp-${exp.id}`,
      exp.voucherNumber,
      exp.date,
      'OPERATING_EXPENSE',
      exp.id,
      `${exp.payeeName}: ${exp.description}`,
      [makeLine('5100', exp.amount, 0), makeLine(cashAcc, 0, exp.amount)]
    );
    if (je) entries.push(je);
  }

  // 8. Persisted Manual & Reversal Journal Entries
  if (input.manualJournals) {
    for (const mj of input.manualJournals) {
      if (round2(mj.totalDebit) === round2(mj.totalCredit) && mj.totalDebit > 0) {
        entries.push(mj);
      }
    }
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export interface TrialBalanceRow {
  accountCode: AccountCode;
  accountName: string;
  accountType: AccountType;
  debitTotal: number;
  creditTotal: number;
  netDebit: number;
  netCredit: number;
}

export interface TrialBalanceReport {
  rows: TrialBalanceRow[];
  totalDebits: number;
  totalCredits: number;
  imbalance: number;
  isBalanced: boolean;
}

export function computeTrialBalance(entries: JournalEntry[]): TrialBalanceReport {
  const totals = new Map<AccountCode, { dr: number; cr: number }>();

  for (const je of entries) {
    for (const line of je.lines) {
      const cur = totals.get(line.accountCode) ?? { dr: 0, cr: 0 };
      cur.dr = round2(cur.dr + line.debit);
      cur.cr = round2(cur.cr + line.credit);
      totals.set(line.accountCode, cur);
    }
  }

  const rows: TrialBalanceRow[] = [];
  let totalDebits = 0;
  let totalCredits = 0;

  for (const code of Object.keys(CHART_OF_ACCOUNTS) as AccountCode[]) {
    const t = totals.get(code);
    if (!t || (t.dr === 0 && t.cr === 0)) continue;
    const def = CHART_OF_ACCOUNTS[code];
    const diff = round2(t.dr - t.cr);
    const netDebit = diff > 0 ? diff : 0;
    const netCredit = diff < 0 ? Math.abs(diff) : 0;
    totalDebits = round2(totalDebits + netDebit);
    totalCredits = round2(totalCredits + netCredit);

    rows.push({
      accountCode: code,
      accountName: def.name,
      accountType: def.type,
      debitTotal: t.dr,
      creditTotal: t.cr,
      netDebit,
      netCredit
    });
  }

  const imbalance = round2(Math.abs(totalDebits - totalCredits));
  return {
    rows,
    totalDebits,
    totalCredits,
    imbalance,
    isBalanced: imbalance <= 0.01
  };
}

export interface BalanceSheetSectionItem {
  accountCode: string;
  accountName: string;
  balance: number;
}

export interface BalanceSheetReport {
  assets: BalanceSheetSectionItem[];
  liabilities: BalanceSheetSectionItem[];
  equity: BalanceSheetSectionItem[];
  totalAssets: number;
  totalLiabilities: number;
  retainedEarnings: number;
  totalEquity: number;
  isBalanced: boolean;
}

export function computeBalanceSheet(trialBalance: TrialBalanceReport): BalanceSheetReport {
  const assets: BalanceSheetSectionItem[] = [];
  const liabilities: BalanceSheetSectionItem[] = [];
  const equity: BalanceSheetSectionItem[] = [];

  let totalAssets = 0;
  let totalLiabilities = 0;
  let baseEquity = 0;
  let revenueNet = 0;
  let expenseNet = 0;

  for (const row of trialBalance.rows) {
    const signedDr = round2(row.netDebit - row.netCredit);
    const signedCr = round2(row.netCredit - row.netDebit);

    if (row.accountType === 'ASSET') {
      assets.push({ accountCode: row.accountCode, accountName: row.accountName, balance: signedDr });
      totalAssets = round2(totalAssets + signedDr);
    } else if (row.accountType === 'LIABILITY') {
      liabilities.push({ accountCode: row.accountCode, accountName: row.accountName, balance: signedCr });
      totalLiabilities = round2(totalLiabilities + signedCr);
    } else if (row.accountType === 'EQUITY') {
      equity.push({ accountCode: row.accountCode, accountName: row.accountName, balance: signedCr });
      baseEquity = round2(baseEquity + signedCr);
    } else if (row.accountType === 'REVENUE') {
      revenueNet = round2(revenueNet + signedCr);
    } else if (row.accountType === 'EXPENSE') {
      expenseNet = round2(expenseNet + signedDr);
    }
  }

  const retainedEarnings = round2(revenueNet - expenseNet);
  equity.push({
    accountCode: '3900',
    accountName: 'Current Period Net Profit / (Loss)',
    balance: retainedEarnings
  });
  const totalEquity = round2(baseEquity + retainedEarnings);
  const diff = round2(Math.abs(totalAssets - (totalLiabilities + totalEquity)));

  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    retainedEarnings,
    totalEquity,
    isBalanced: diff <= 0.01
  };
}

export interface CashFlowSummary {
  operatingCashInflows: number;
  supplierOutflows: number;
  expenseOutflows: number;
  netOperatingCashFlow: number;
}

export function computeCashFlowSummary(
  payments: PaymentReceipt[],
  supplierPayments: SupplierPayment[],
  expenses: OperatingExpense[]
): CashFlowSummary {
  const operatingCashInflows = round2(payments.filter((p) => p.reconciliationStatus !== 'PENDING_RECONCILIATION' && p.reconciliationStatus !== 'REVERSED').reduce((s, p) => s + p.amount, 0));
  const supplierOutflows = round2(supplierPayments.reduce((s, p) => s + p.amount, 0));
  const expenseOutflows = round2(expenses.reduce((s, e) => s + e.amount, 0));
  const netOperatingCashFlow = round2(operatingCashInflows - supplierOutflows - expenseOutflows);
  return {
    operatingCashInflows,
    supplierOutflows,
    expenseOutflows,
    netOperatingCashFlow
  };
}

export interface SupplierLedgerEntry {
  id: string;
  date: string;
  voucherType: 'PURCHASE_BILL' | 'DEBIT_NOTE' | 'SUPPLIER_PAYMENT';
  voucherNumber: string;
  particulars: string;
  debit: number;
  credit: number;
  runningPayable: number;
}

export interface SupplierLedgerSummary {
  principalId: string;
  principalName: string;
  entries: SupplierLedgerEntry[];
  totalBilledCredit: number;
  totalSettledDebit: number;
  closingPayable: number;
}

export function buildSupplierLedger(
  principal: PrincipalCompany,
  purchaseInvoices: PurchaseInvoice[],
  debitNotes: DebitNote[],
  supplierPayments: SupplierPayment[]
): SupplierLedgerSummary {
  interface RawRow {
    id: string;
    date: string;
    rank: number;
    voucherType: SupplierLedgerEntry['voucherType'];
    voucherNumber: string;
    particulars: string;
    debit: number;
    credit: number;
  }

  const rows: RawRow[] = [];
  for (const bill of purchaseInvoices) {
    if (bill.principalId !== principal.id) continue;
    rows.push({
      id: `sl-bill-${bill.id}`,
      date: bill.invoiceDate,
      rank: 1,
      voucherType: 'PURCHASE_BILL',
      voucherNumber: bill.supplierInvoiceNo,
      particulars: `Purchase Invoice (${bill.supplyType}, PO: ${bill.poNumber ?? '-'})`,
      debit: 0,
      credit: round2(bill.grandTotal)
    });
  }
  for (const dn of debitNotes) {
    if (dn.principalId !== principal.id) continue;
    rows.push({
      id: `sl-dn-${dn.id}`,
      date: dn.date,
      rank: 2,
      voucherType: 'DEBIT_NOTE',
      voucherNumber: dn.debitNoteNumber,
      particulars: `Debit Note (${dn.reason}) vs ${dn.supplierInvoiceNo ?? dn.purchaseInvoiceId}`,
      debit: round2(dn.totalDebit),
      credit: 0
    });
  }
  for (const sp of supplierPayments) {
    if (sp.principalId !== principal.id) continue;
    rows.push({
      id: `sl-pay-${sp.id}`,
      date: sp.date,
      rank: 3,
      voucherType: 'SUPPLIER_PAYMENT',
      voucherNumber: sp.voucherNumber,
      particulars: `Payout via ${sp.mode} (Ref: ${sp.referenceNo})`,
      debit: round2(sp.amount),
      credit: 0
    });
  }

  rows.sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    return d !== 0 ? d : a.rank - b.rank;
  });

  let runningPayable = 0;
  let totalBilledCredit = 0;
  let totalSettledDebit = 0;
  const entries: SupplierLedgerEntry[] = rows.map((r) => {
    runningPayable = round2(runningPayable + r.credit - r.debit);
    totalBilledCredit = round2(totalBilledCredit + r.credit);
    totalSettledDebit = round2(totalSettledDebit + r.debit);
    return {
      id: r.id,
      date: r.date,
      voucherType: r.voucherType,
      voucherNumber: r.voucherNumber,
      particulars: r.particulars,
      debit: r.debit,
      credit: r.credit,
      runningPayable
    };
  });

  return {
    principalId: principal.id,
    principalName: principal.name,
    entries,
    totalBilledCredit,
    totalSettledDebit,
    closingPayable: runningPayable
  };
}

export function buildSupplierLedgerCsv(summary: SupplierLedgerSummary): string {
  return buildCsvReport(
    ['Date', 'Voucher Type', 'Voucher No', 'Particulars', 'Debit (Settled INR)', 'Credit (Billed INR)', 'Closing Payable (INR)'],
    summary.entries.map((e) => [
      e.date,
      e.voucherType,
      e.voucherNumber,
      e.particulars,
      e.debit,
      e.credit,
      e.runningPayable
    ])
  );
}

export interface BankReconciliationSummary {
  bankEntries: Array<CashbookEntry & { cleared: boolean; bankStatementDate?: string; bankRemarks?: string }>;
  bookBankBalance: number;
  clearedBankBalance: number;
  unclearedDeposits: number;
  unclearedPayments: number;
  reconciledCount: number;
  pendingCount: number;
}

export function computeBankReconciliation(
  payments: PaymentReceipt[],
  supplierPayments: SupplierPayment[],
  expenses: OperatingExpense[],
  retailers: Retailer[],
  records: BankReconciliationRecord[]
): BankReconciliationSummary {
  const bankCashbook = buildCashbookLedger(payments, supplierPayments, expenses, retailers, 'BANK');
  const recMap = new Map(records.map((r) => [r.id, r]));

  let clearedBankBalance = 0;
  let unclearedDeposits = 0;
  let unclearedPayments = 0;
  let reconciledCount = 0;
  let pendingCount = 0;

  const bankEntries = bankCashbook.entries.map((entry) => {
    const rec = recMap.get(entry.id);
    const cleared = Boolean(rec?.cleared);
    if (cleared) {
      reconciledCount += 1;
      clearedBankBalance = round2(clearedBankBalance + entry.inflow - entry.outflow);
    } else {
      pendingCount += 1;
      unclearedDeposits = round2(unclearedDeposits + entry.inflow);
      unclearedPayments = round2(unclearedPayments + entry.outflow);
    }
    return {
      ...entry,
      cleared,
      bankStatementDate: rec?.bankStatementDate,
      bankRemarks: rec?.bankRemarks
    };
  });

  return {
    bankEntries,
    bookBankBalance: bankCashbook.bankBalance,
    clearedBankBalance,
    unclearedDeposits,
    unclearedPayments,
    reconciledCount,
    pendingCount
  };
}
