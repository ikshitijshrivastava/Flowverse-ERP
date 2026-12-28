import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  Landmark, Plus, Download, Printer, FileCode2, TrendingUp, TrendingDown
} from 'lucide-react';
import {
  CompanySettings,
  CreditNote,
  ExpenseCategory,
  GSTInvoice,
  OperatingExpense,
  PaymentMode,
  PaymentReceipt,
  ProductSKU,
  Retailer,
  SupplierPayment,
  UserProfile
} from '../types/domain';
import {
  buildCashbookCsv,
  buildCashbookLedger,
  computeProfitAndLoss,
  EXPENSE_CATEGORY_LABELS,
  generateTallyPaymentVouchersXml
} from '../lib/cashbookAndStockAuditEngine';
import { formatINR } from '../lib/indianFormat';
import { hasPermission } from '../lib/rbac';
import { filterExpensesByDateRange, filterInvoicesByDateRange } from '../lib/grnAndFieldReconciliationEngine';
import { NumericInput } from './NumericInput';
import { getIstDateIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  companySettings: CompanySettings;
  retailers: Retailer[];
  products: ProductSKU[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  supplierPayments: SupplierPayment[];
  expenses: OperatingExpense[];
  onRecordExpense: (expense: OperatingExpense) => void;
  onNotify: (msg: string) => void;
}

export const CashbookPnlPanel: React.FC<Props> = ({
  user,
  companySettings,
  retailers,
  products,
  invoices,
  creditNotes,
  payments,
  supplierPayments,
  expenses,
  onRecordExpense,
  onNotify
}) => {
  const [bucketFilter, setBucketFilter] = useState<'ALL' | 'CASH' | 'BANK'>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('FUEL_FREIGHT');
  const [payeeName, setPayeeName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<number>(1500);
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [referenceNo, setReferenceNo] = useState<string>('');

  const canRecordExpense = hasPermission(user, 'manage_erp_integrations');
  const scopedInvoices = filterInvoicesByDateRange(invoices, fromDate || undefined, toDate || undefined);
  const scopedExpenses = filterExpensesByDateRange(expenses, fromDate || undefined, toDate || undefined);
  const scopedPayments = payments.filter((p) => (!fromDate || p.date >= fromDate) && (!toDate || p.date <= toDate));
  const scopedSupPay = supplierPayments.filter((p) => (!fromDate || p.date >= fromDate) && (!toDate || p.date <= toDate));
  const scopedCns = creditNotes.filter((c) => (!fromDate || c.date >= fromDate) && (!toDate || c.date <= toDate));
  const cashbook = buildCashbookLedger(scopedPayments, scopedSupPay, scopedExpenses, retailers, bucketFilter);
  const pnl = computeProfitAndLoss(scopedInvoices, scopedCns, products, scopedExpenses);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payeeName.trim() || !description.trim() || amount <= 0) {
      onNotify('Enter Payee Name, Description, and an Amount greater than 0.');
      return;
    }

    const exp: OperatingExpense = {
      id: generateDocumentId('exp'),
      voucherNumber: `EXP/26-27/${String(expenses.length + 1).padStart(3, '0')}`,
      category,
      description: description.trim(),
      payeeName: payeeName.trim(),
      amount: Number(amount),
      mode,
      referenceNo: referenceNo.trim() || `${mode}-${String(Date.now()).slice(-5)}`,
      date: getIstDateIso(),
      recordedBy: user.displayName
    };

    onRecordExpense(exp);
    setPayeeName('');
    setDescription('');
    setReferenceNo('');
    onNotify(`Expense ${exp.voucherNumber} (${formatINR(exp.amount)}) recorded in Cashbook & P&L.`);
  };

  const handleExportCashbookCsv = () => {
    downloadFile(`cashbook-${bucketFilter.toLowerCase()}.csv`, buildCashbookCsv(cashbook), 'text/csv;charset=utf-8;');
    onNotify('Exported Daily Cashbook CSV.');
  };

  const handleExportTallyPayments = () => {
    const xml = generateTallyPaymentVouchersXml(expenses, supplierPayments, companySettings.legalName);
    downloadFile('tallyprime-payment-expense-vouchers.xml', xml, 'application/xml;charset=utf-8;');
    onNotify(`Exported ${expenses.length + supplierPayments.length} Payment/Expense Voucher(s) for TallyPrime.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-xs shadow-sm print:hidden">
        <span className="font-semibold text-slate-700">Cashbook &amp; P&amp;L Period Filter</span>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="P&L From Date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1" />
          <span className="text-slate-400">to</span>
          <input type="date" aria-label="P&L To Date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1" />
          {(fromDate || toDate) && (
            <button onClick={() => { setFromDate(''); setToDate(''); }} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">Clear</button>
          )}
        </div>
      </div>
      {/* Live P&L Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Net Taxable Sales</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatINR(pnl.netTaxableSales)}</p>
          <p className="text-[11px] text-slate-500">Returns: -{formatINR(pnl.salesReturnsTaxable)}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="text-xs text-indigo-700">Gross Profit (Margin)</p>
          <p className="mt-1 text-xl font-bold text-indigo-900">{formatINR(pnl.grossProfit)}</p>
          <p className="text-[11px] text-indigo-700">{pnl.grossMarginPercent}% of Net Sales</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="text-xs text-amber-700">Operating Expenses</p>
          <p className="mt-1 text-xl font-bold text-amber-900">{formatINR(pnl.totalOperatingExpenses)}</p>
          <p className="text-[11px] text-amber-700">{expenses.length} Voucher(s)</p>
        </div>
        <div className={`rounded-2xl p-4 shadow-sm ${pnl.netProfit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
          <p className={`flex items-center gap-1 text-xs ${pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {pnl.netProfit >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            Net Profit (P&amp;L)
          </p>
          <p className={`mt-1 text-xl font-bold ${pnl.netProfit >= 0 ? 'text-emerald-900' : 'text-rose-900'}`}>
            {formatINR(pnl.netProfit)}
          </p>
          <p className={`text-[11px] ${pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            Net Margin: {pnl.netMarginPercent}%
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left 2 cols: Record Expense Form + P&L Breakdown */}
        <div className="space-y-4 lg:col-span-2 print:hidden">
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <Plus className="h-4 w-4 text-indigo-600" /> Record Operating Expense
            </h2>
            {!canRecordExpense ? (
              <p className="text-xs text-rose-600">Recording expenses requires Owner or Accountant role.</p>
            ) : (
              <form onSubmit={handleAddExpense} className="space-y-2.5 text-xs">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-medium"
                >
                  {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>{EXPENSE_CATEGORY_LABELS[cat]}</option>
                  ))}
                </select>
                <input
                  required
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  placeholder="Vendor / Payee Name (e.g. HP Fuel Pump) *"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Expense Description (e.g. Delivery Van Diesel) *"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    min={1}
                    allowDecimal
                    value={amount}
                    onChange={setAmount}
                    placeholder="Amount ₹"
                    className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  />
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as PaymentMode)}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank (NEFT/IMPS)</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
                <input
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Bill / Receipt / UTR Ref (Optional)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save Expense Voucher
                </button>
              </form>
            )}
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5 text-xs">
            <h3 className="font-semibold text-slate-900">Operating Expenses by Category</h3>
            {pnl.expensesByCategory.length === 0 ? (
              <p className="text-slate-500">No expenses recorded yet.</p>
            ) : (
              pnl.expensesByCategory.map((row) => (
                <div key={row.category} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span className="text-slate-700">{row.label}</span>
                  <span className="font-bold text-slate-900">{formatINR(row.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right 3 cols: Daily Cashbook & Bank Daybook */}
        <div className="print-only-container rounded-2xl bg-white p-5 shadow-sm space-y-4 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="font-semibold text-slate-900">Daily Cashbook &amp; Bank Daybook</h2>
                <p className="text-[11px] text-slate-500">
                  Cash-in-Hand: <strong>{formatINR(cashbook.cashBalance)}</strong> • Bank/UPI: <strong>{formatINR(cashbook.bankBalance)}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 print:hidden">
              <button
                onClick={handleExportTallyPayments}
                className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <FileCode2 className="h-3.5 w-3.5" /> Tally XML
              </button>
              <button
                onClick={handleExportCashbookCsv}
                className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>

          <div className="flex gap-1.5 print:hidden text-xs">
            {(['ALL', 'CASH', 'BANK'] as const).map((b) => (
              <button
                key={b}
                onClick={() => setBucketFilter(b)}
                className={`rounded-lg px-3 py-1 font-semibold ${
                  bucketFilter === b ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {b === 'ALL' ? 'All Accounts' : b === 'CASH' ? 'Cash Book' : 'Bank & UPI Book'}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-200 text-left text-xs">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="border border-slate-200 p-2">Date</th>
                  <th className="border border-slate-200 p-2">Voucher / Party</th>
                  <th className="border border-slate-200 p-2 text-right">Inflow (₹)</th>
                  <th className="border border-slate-200 p-2 text-right">Outflow (₹)</th>
                  <th className="border border-slate-200 p-2 text-right">Balance (₹)</th>
                </tr>
              </thead>
              <tbody>
                {cashbook.entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border border-slate-200 p-5 text-center text-slate-400">
                      No cash or bank transactions in this account filter yet.
                    </td>
                  </tr>
                ) : (
                  cashbook.entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="border border-slate-200 p-2 whitespace-nowrap">{entry.date}</td>
                      <td className="border border-slate-200 p-2">
                        <p className="font-semibold text-slate-900">
                          <span className="font-mono">{entry.voucherNumber}</span> • {entry.partyOrPayee}
                        </p>
                        <p className="text-[11px] text-slate-500">{entry.description}</p>
                      </td>
                      <td className="border border-slate-200 p-2 text-right font-semibold text-emerald-700">
                        {entry.inflow > 0 ? formatINR(entry.inflow) : '—'}
                      </td>
                      <td className="border border-slate-200 p-2 text-right font-semibold text-rose-700">
                        {entry.outflow > 0 ? formatINR(entry.outflow) : '—'}
                      </td>
                      <td className="border border-slate-200 p-2 text-right font-bold text-slate-900">
                        {formatINR(entry.runningBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
