import React, { useState } from 'react';
import {
  BookOpen, Scale, Landmark, CheckCircle2, AlertTriangle, Plus, Download, Building, ShieldCheck, RotateCcw
} from 'lucide-react';
import {
  AccountCode,
  AppLanguage,
  BankReconciliationRecord,
  CreditNote,
  DebitNote,
  GSTInvoice,
  JournalEntry,
  OperatingExpense,
  PaymentReceipt,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  Retailer,
  SupplierPayment,
  UserProfile
} from '../types/domain';
import {
  buildDoubleEntryLedger,
  buildSupplierLedger,
  buildSupplierLedgerCsv,
  CHART_OF_ACCOUNTS,
  computeBalanceSheet,
  computeBankReconciliation,
  computeCashFlowSummary,
  computeTrialBalance,
  createManualJournalEntry,
  createReversalJournalEntry
} from '../lib/accountingEngine';
import { formatINR } from '../lib/indianFormat';
import { InlineReasonModal } from './InlineReasonModal';
import { hasPermission } from '../lib/rbac';
import { NumericInput } from './NumericInput';
import { getIstDateIso } from '../lib/istDate';

type SubView = 'trial_balance' | 'balance_sheet' | 'supplier_ledger' | 'bank_recon' | 'journal';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  principals: PrincipalCompany[];
  retailers: Retailer[];
  products: ProductSKU[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  purchaseInvoices: PurchaseInvoice[];
  debitNotes: DebitNote[];
  supplierPayments: SupplierPayment[];
  expenses: OperatingExpense[];
  manualJournals: JournalEntry[];
  bankReconciliations: BankReconciliationRecord[];
  onAddManualJournal: (entry: JournalEntry) => void;
  onToggleBankCleared: (record: BankReconciliationRecord) => void;
  onNotify: (msg: string) => void;
}

export const AccountingPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  principals,
  retailers,
  products,
  invoices,
  creditNotes,
  payments,
  purchaseInvoices,
  debitNotes,
  supplierPayments,
  expenses,
  manualJournals,
  bankReconciliations,
  onAddManualJournal,
  onToggleBankCleared,
  onNotify
}) => {
  const [subView, setSubView] = useState<SubView>('trial_balance');
  const [selectedPrincipalId, setSelectedPrincipalId] = useState<string>(principals[0]?.id ?? '');

  const [jDate, setJDate] = useState<string>(getIstDateIso());
  const [jNarration, setJNarration] = useState<string>('');
  const [reverseJournalTarget, setReverseJournalTarget] = useState<JournalEntry | null>(null);
  const [jDebitAcc, setJDebitAcc] = useState<AccountCode>('1010');
  const [jCreditAcc, setJCreditAcc] = useState<AccountCode>('3000');
  const [jAmount, setJAmount] = useState<number>(50000);
  const [jError, setJError] = useState<string | null>(null);

  if (!hasPermission(user, 'manage_erp_integrations')) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-rose-600 shadow-sm">
        Access Denied: Double-Entry Accounting &amp; Bank Reconciliation require <strong>Owner / Admin</strong> or <strong>Accountant</strong> role.
      </div>
    );
  }

  const journalEntries = buildDoubleEntryLedger({
    invoices,
    creditNotes,
    payments,
    purchaseInvoices,
    debitNotes,
    supplierPayments,
    expenses,
    products,
    manualJournals
  });

  const trialBalance = computeTrialBalance(journalEntries);
  const balanceSheet = computeBalanceSheet(trialBalance);
  const cashFlow = computeCashFlowSummary(payments, supplierPayments, expenses);
  const bankRecon = computeBankReconciliation(
    payments,
    supplierPayments,
    expenses,
    retailers,
    bankReconciliations
  );

  const selectedPrincipal =
    principals.find((p) => p.id === (selectedPrincipalId || principals[0]?.id)) ?? principals[0];
  const supplierLedger = selectedPrincipal
    ? buildSupplierLedger(selectedPrincipal, purchaseInvoices, debitNotes, supplierPayments)
    : null;

  const reversedIds = new Set(
    manualJournals
      .filter((j) => j.sourceType === 'REVERSAL_JOURNAL' && j.reversedEntryId)
      .map((j) => j.reversedEntryId as string)
  );

  const handleSaveManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    setJError(null);
    if (jDebitAcc === jCreditAcc) {
      setJError('Debit Account and Credit Account must be different.');
      return;
    }
    const res = createManualJournalEntry({
      voucherNumber: `JV/26-27/${String(manualJournals.length + 1).padStart(3, '0')}`,
      date: jDate,
      narration: jNarration || 'Manual Double-Entry Journal Voucher',
      lines: [
        { accountCode: jDebitAcc, debit: Number(jAmount), credit: 0 },
        { accountCode: jCreditAcc, debit: 0, credit: Number(jAmount) }
      ],
      createdBy: user.displayName
    });
    if (!res.ok || !res.entry) {
      setJError(res.error || 'Invalid journal entry.');
      return;
    }
    onAddManualJournal(res.entry);
    setJNarration('');
    onNotify(`Posted balanced Journal Voucher ${res.entry.voucherNumber} (${formatINR(res.entry.totalDebit)}).`);
  };

  const handleReverseJournal = (original: JournalEntry) => {
    if (reversedIds.has(original.id)) return;
    setReverseJournalTarget(original);
  };

  const handleConfirmReverseJournal = (reason: string) => {
    if (!reverseJournalTarget) return;
    const rev = createReversalJournalEntry(
      reverseJournalTarget,
      `REV/26-27/${String(manualJournals.length + 1).padStart(3, '0')}`,
      reason,
      user.displayName
    );
    onAddManualJournal(rev);
    onNotify(`Posted Reversal Journal ${rev.voucherNumber} offsetting ${reverseJournalTarget.voucherNumber}.`);
    setReverseJournalTarget(null);
  };

  const handleExportSupplierCsv = () => {
    if (!supplierLedger || !selectedPrincipal) return;
    const csv = buildSupplierLedgerCsv(supplierLedger);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `supplier-ledger-${selectedPrincipal.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported Supplier Ledger CSV for ${selectedPrincipal.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <div>
          <p className="font-bold">Validated Management Double-Entry Accounting Foundation</p>
          <p className="text-indigo-800">
            Operational vouchers and manual journals strictly enforce Debit = Credit parity and immutable history (corrections use Reversal Journals). For statutory tax audit, ITR/ROC filing, and automated bank feeds, export TallyPrime XML and review with your Chartered Accountant.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ['trial_balance', 'Trial Balance', Scale],
          ['balance_sheet', 'Balance Sheet & Cash Flow', BookOpen],
          ['supplier_ledger', 'Supplier Party Ledger', Building],
          ['bank_recon', 'Bank Reconciliation', Landmark],
          ['journal', 'Manual & Reversal Journals', Plus]
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setSubView(id)}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              subView === id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {subView === 'trial_balance' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">Trial Balance ({journalEntries.length} Journal Vouchers)</h2>
              <p className="text-xs text-slate-500">Auto-reconciled across all posted sales, purchases, payments, expenses, manual &amp; reversal journals</p>
            </div>
            <span
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                trialBalance.isBalanced ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {trialBalance.isBalanced ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              {trialBalance.isBalanced ? 'Balanced (Dr = Cr)' : `Imbalance: ${formatINR(trialBalance.imbalance)}`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-200 text-left text-xs">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="border border-slate-200 p-2.5">Code</th>
                  <th className="border border-slate-200 p-2.5">Account Head</th>
                  <th className="border border-slate-200 p-2.5">Class</th>
                  <th className="border border-slate-200 p-2.5 text-right">Net Debit (₹)</th>
                  <th className="border border-slate-200 p-2.5 text-right">Net Credit (₹)</th>
                </tr>
              </thead>
              <tbody>
                {trialBalance.rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border border-slate-200 p-5 text-center text-slate-400">
                      No accounting transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  trialBalance.rows.map((r) => (
                    <tr key={r.accountCode} className="hover:bg-slate-50">
                      <td className="border border-slate-200 p-2.5 font-mono font-semibold">{r.accountCode}</td>
                      <td className="border border-slate-200 p-2.5 font-medium text-slate-900">{r.accountName}</td>
                      <td className="border border-slate-200 p-2.5 text-[11px] text-slate-500">{r.accountType}</td>
                      <td className="border border-slate-200 p-2.5 text-right font-semibold text-slate-800">
                        {r.netDebit > 0 ? formatINR(r.netDebit) : '—'}
                      </td>
                      <td className="border border-slate-200 p-2.5 text-right font-semibold text-slate-800">
                        {r.netCredit > 0 ? formatINR(r.netCredit) : '—'}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="bg-indigo-50 font-bold text-slate-900">
                  <td colSpan={3} className="border border-slate-200 p-2.5 text-right">Trial Balance Totals</td>
                  <td className="border border-slate-200 p-2.5 text-right">{formatINR(trialBalance.totalDebits)}</td>
                  <td className="border border-slate-200 p-2.5 text-right">{formatINR(trialBalance.totalCredits)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'balance_sheet' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Statement of Financial Position (Balance Sheet)</h2>
              <span
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  balanceSheet.isBalanced ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {balanceSheet.isBalanced ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                {balanceSheet.isBalanced ? 'Equation Verified (Assets = Liabilities + Equity)' : 'Check Journal Balance'}
              </span>
            </div>

            <div className="grid gap-6 md:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h3 className="font-bold uppercase tracking-wider text-indigo-700">Assets</h3>
                {balanceSheet.assets.map((a) => (
                  <div key={a.accountCode} className="flex justify-between border-b border-slate-100 py-1.5">
                    <span>{a.accountCode} • {a.accountName}</span>
                    <span className="font-semibold">{formatINR(a.balance)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold text-slate-900">
                  <span>Total Assets</span>
                  <span>{formatINR(balanceSheet.totalAssets)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="space-y-2">
                  <h3 className="font-bold uppercase tracking-wider text-amber-700">Liabilities</h3>
                  {balanceSheet.liabilities.length === 0 ? (
                    <p className="text-slate-400">No outstanding liabilities</p>
                  ) : (
                    balanceSheet.liabilities.map((l) => (
                      <div key={l.accountCode} className="flex justify-between border-b border-slate-100 py-1.5">
                        <span>{l.accountCode} • {l.accountName}</span>
                        <span className="font-semibold">{formatINR(l.balance)}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2 border-t border-slate-200 pt-2">
                  <h3 className="font-bold uppercase tracking-wider text-emerald-700">Equity &amp; Earnings</h3>
                  {balanceSheet.equity.map((eq) => (
                    <div key={eq.accountCode} className="flex justify-between border-b border-slate-100 py-1.5">
                      <span>{eq.accountCode} • {eq.accountName}</span>
                      <span className="font-semibold">{formatINR(eq.balance)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between border-t border-slate-900 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Liabilities + Equity</span>
                  <span>{formatINR(balanceSheet.totalLiabilities + balanceSheet.totalEquity)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Operating Cash Flow Summary</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs">
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-emerald-700">Retailer Cash/UPI Inflows</p>
                <p className="mt-1 text-base font-bold text-emerald-900">{formatINR(cashFlow.operatingCashInflows)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-rose-700">Principal Supplier Payouts</p>
                <p className="mt-1 text-base font-bold text-rose-900">-{formatINR(cashFlow.supplierOutflows)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-amber-700">Operating Expenses Paid</p>
                <p className="mt-1 text-base font-bold text-amber-900">-{formatINR(cashFlow.expenseOutflows)}</p>
              </div>
              <div className="rounded-xl bg-indigo-50 p-3">
                <p className="text-indigo-700">Net Operating Cash Flow</p>
                <p className="mt-1 text-base font-bold text-indigo-900">{formatINR(cashFlow.netOperatingCashFlow)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {subView === 'supplier_ledger' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Principal / Supplier Party Ledger</h2>
              <p className="text-slate-500">Chronological Purchase Bills (Cr), Debit Notes (Dr), and Supplier Payouts (Dr)</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {principals.length > 0 && (
                <select
                  value={selectedPrincipal?.id ?? ''}
                  onChange={(e) => setSelectedPrincipalId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-medium"
                >
                  {principals.map((pr) => (
                    <option key={pr.id} value={pr.id}>{pr.name}</option>
                  ))}
                </select>
              )}
              {supplierLedger && (
                <button
                  onClick={handleExportSupplierCsv}
                  className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              )}
            </div>
          </div>

          {!supplierLedger ? (
            <p className="text-slate-500">Add a Principal Supplier in Masters first.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Total Purchase Bills (Cr)</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900">{formatINR(supplierLedger.totalBilledCredit)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-emerald-700">Total Paid / Debit Notes (Dr)</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-900">{formatINR(supplierLedger.totalSettledDebit)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-amber-700">Closing Payable Balance</p>
                  <p className="mt-0.5 text-base font-bold text-amber-900">{formatINR(supplierLedger.closingPayable)}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-200 text-left">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="border border-slate-200 p-2">Date</th>
                      <th className="border border-slate-200 p-2">Voucher No</th>
                      <th className="border border-slate-200 p-2">Particulars</th>
                      <th className="border border-slate-200 p-2 text-right">Debit (Paid/DN)</th>
                      <th className="border border-slate-200 p-2 text-right">Credit (Billed)</th>
                      <th className="border border-slate-200 p-2 text-right">Payable Bal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierLedger.entries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="border border-slate-200 p-5 text-center text-slate-400">
                          No purchase bills, debit notes, or payouts recorded for this supplier.
                        </td>
                      </tr>
                    ) : (
                      supplierLedger.entries.map((e) => (
                        <tr key={e.id} className="hover:bg-slate-50">
                          <td className="border border-slate-200 p-2">{e.date}</td>
                          <td className="border border-slate-200 p-2 font-mono font-semibold">{e.voucherNumber}</td>
                          <td className="border border-slate-200 p-2">{e.particulars}</td>
                          <td className="border border-slate-200 p-2 text-right text-emerald-700">{e.debit > 0 ? formatINR(e.debit) : '—'}</td>
                          <td className="border border-slate-200 p-2 text-right text-rose-700">{e.credit > 0 ? formatINR(e.credit) : '—'}</td>
                          <td className="border border-slate-200 p-2 text-right font-bold">{formatINR(e.runningPayable)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {subView === 'bank_recon' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bank &amp; UPI Statement Reconciliation</h2>
            <p className="text-slate-500">Mark non-cash UPI, NEFT, IMPS, and Cheque entries as Cleared once verified on your bank statement</p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-slate-500">Book Bank/UPI Balance</p>
              <p className="mt-1 text-base font-bold text-slate-900">{formatINR(bankRecon.bookBankBalance)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-emerald-700">Cleared Statement Balance</p>
              <p className="mt-1 text-base font-bold text-emerald-900">{formatINR(bankRecon.clearedBankBalance)}</p>
              <p className="text-[11px] text-emerald-600">{bankRecon.reconciledCount} Cleared</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-amber-700">Uncleared Deposits</p>
              <p className="mt-1 text-base font-bold text-amber-900">{formatINR(bankRecon.unclearedDeposits)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="text-rose-700">Uncleared Payments</p>
              <p className="mt-1 text-base font-bold text-rose-900">{formatINR(bankRecon.unclearedPayments)}</p>
              <p className="text-[11px] text-rose-600">{bankRecon.pendingCount} Pending</p>
            </div>
          </div>

          <div className="space-y-2">
            {bankRecon.bankEntries.length === 0 ? (
              <p className="text-slate-400">No Bank/UPI/Cheque entries recorded yet.</p>
            ) : (
              bankRecon.bankEntries.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {entry.date} • <span className="font-mono">{entry.voucherNumber}</span> • {entry.partyOrPayee}
                    </p>
                    <p className="text-[11px] text-slate-500">{entry.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={entry.inflow > 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                      {entry.inflow > 0 ? `+${formatINR(entry.inflow)}` : `-${formatINR(entry.outflow)}`}
                    </span>
                    <button
                      onClick={() =>
                        onToggleBankCleared({
                          id: entry.id,
                          voucherNumber: entry.voucherNumber,
                          date: entry.date,
                          cleared: !entry.cleared,
                          bankStatementDate: !entry.cleared ? getIstDateIso() : '',
                          reconciledBy: user.displayName,
                          updatedAt: new Date().toISOString()
                        })
                      }
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        entry.cleared
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {entry.cleared ? '✓ Cleared' : 'Mark Cleared'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subView === 'journal' && (
        <div className="grid gap-6 md:grid-cols-2 text-xs">
          <form onSubmit={handleSaveManualJournal} className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Post Balanced Manual Journal Voucher</h2>
            <p className="text-slate-500">Posted entries are immutable. Use Reversal Entries below for corrections.</p>
            {jError && <p className="rounded-lg bg-rose-50 p-2.5 font-semibold text-rose-700">{jError}</p>}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block font-medium text-slate-600">Voucher Date</label>
                <input type="date" value={jDate} onChange={(e) => setJDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Amount (INR)</label>
                <NumericInput min={1} allowDecimal value={jAmount} onChange={setJAmount} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold" />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Debit Account (Dr)</label>
              <select value={jDebitAcc} onChange={(e) => setJDebitAcc(e.target.value as AccountCode)} className="w-full rounded-xl border border-slate-200 px-3 py-2">
                {(Object.keys(CHART_OF_ACCOUNTS) as AccountCode[]).map((c) => (
                  <option key={c} value={c}>{c} — {CHART_OF_ACCOUNTS[c].name} ({CHART_OF_ACCOUNTS[c].type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Credit Account (Cr)</label>
              <select value={jCreditAcc} onChange={(e) => setJCreditAcc(e.target.value as AccountCode)} className="w-full rounded-xl border border-slate-200 px-3 py-2">
                {(Object.keys(CHART_OF_ACCOUNTS) as AccountCode[]).map((c) => (
                  <option key={c} value={c}>{c} — {CHART_OF_ACCOUNTS[c].name} ({CHART_OF_ACCOUNTS[c].type})</option>
                ))}
              </select>
            </div>
            <input
              required
              value={jNarration}
              onChange={(e) => setJNarration(e.target.value)}
              placeholder="Narration (e.g. Owner working capital deposited to HDFC Bank) *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
            <button type="submit" className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
              Post Balanced Journal Entry
            </button>
          </form>

          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-900">Posted Manual &amp; Reversal Journals ({manualJournals.length})</h2>
            {manualJournals.length === 0 ? (
              <p className="text-slate-500">No manual journal vouchers posted yet.</p>
            ) : (
              manualJournals.map((mj) => {
                const alreadyReversed = reversedIds.has(mj.id) || mj.sourceType === 'REVERSAL_JOURNAL';
                return (
                  <div key={mj.id} className="rounded-xl border border-slate-100 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                      <span className="font-mono">
                        {mj.voucherNumber} • {mj.date}
                        {mj.sourceType === 'REVERSAL_JOURNAL' && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">REVERSAL</span>
                        )}
                      </span>
                      <span>{formatINR(mj.totalDebit)}</span>
                    </div>
                    <p className="text-slate-600">{mj.narration}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div>
                        {mj.lines.map((l, idx) => (
                          <span key={idx} className="mr-3">
                            {l.debit > 0 ? `Dr ${l.accountName}` : `Cr ${l.accountName}`}
                          </span>
                        ))}
                      </div>
                      {!alreadyReversed && (
                        <button
                          type="button"
                          onClick={() => handleReverseJournal(mj)}
                          className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <RotateCcw className="h-3 w-3" /> Reverse
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
      <InlineReasonModal
        open={Boolean(reverseJournalTarget)}
        lang={lang}
        testId="accounting-reverse-journal-modal"
        titleEn={`Reverse Journal ${reverseJournalTarget?.voucherNumber ?? ''}`}
        titleHinglish={`जर्नल ${reverseJournalTarget?.voucherNumber ?? ''} रिवर्स करें`}
        descriptionEn="Posted journals are never deleted; an offsetting reversal entry will be posted."
        descriptionHinglish="पोस्ट किए गए जर्नल डिलीट नहीं होते; इसके बजाय एक रिवर्सल प्रविष्टि दर्ज होगी।"
        defaultReason="Correction entry"
        minLength={3}
        tone="danger"
        confirmLabelEn="Post Reversal"
        confirmLabelHinglish="रिवर्सल पोस्ट करें"
        onConfirm={handleConfirmReverseJournal}
        onCancel={() => setReverseJournalTarget(null)}
      />
    </div>
  );
};
