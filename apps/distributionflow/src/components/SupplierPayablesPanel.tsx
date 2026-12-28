import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { Wallet, RotateCcw, IndianRupee, X, FileCheck2, Plus } from 'lucide-react';
import {
  CreditNote,
  DebitNote,
  ExceptionPolicyMap,
  ExceptionRecord,
  RecordExceptionFlag,
  GSTInvoice,
  PaymentMode,
  PrincipalCompany,
  PurchaseInvoice,
  SupplierPayment,
  UserProfile
} from '../types/domain';
import {
  applySupplierPaymentToBills,
  calculateGstDebitNote,
  computeGstr3bSummary
} from '../lib/payablesAndGstr3bEngine';
import { formatINR } from '../lib/indianFormat';
import { reconcileBalanceDue, roundMoney, subMoney, toPaise } from '../lib/moneyMath';
import { hasPermission } from '../lib/rbac';
import { NumericInput } from './NumericInput';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  DetectedExceptionPrompt,
  detectDirectSupplierBillExceptions,
  evaluateExceptionAccess,
  EXCEPTION_META
} from '../lib/exceptionEngine';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  principals: PrincipalCompany[];
  salesInvoices: GSTInvoice[];
  creditNotes: CreditNote[];
  purchaseInvoices: PurchaseInvoice[];
  debitNotes: DebitNote[];
  supplierPayments: SupplierPayment[];
  onCreateDebitNote: (dn: DebitNote, updatedBill: PurchaseInvoice) => void;
  onRecordSupplierPayment: (payment: SupplierPayment, updatedBills: PurchaseInvoice[]) => void;
  onCreateDirectPurchaseBill?: (bill: PurchaseInvoice) => void;
  exceptionPolicies?: ExceptionPolicyMap;
  onRecordException?: (record: ExceptionRecord) => void;
  onNotify: (msg: string) => void;
}

export const SupplierPayablesPanel: React.FC<Props> = ({
  user,
  principals,
  salesInvoices,
  creditNotes,
  purchaseInvoices,
  debitNotes,
  supplierPayments,
  onCreateDebitNote,
  onRecordSupplierPayment,
  onCreateDirectPurchaseBill,
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onRecordException,
  onNotify
}) => {
  const [payPrincipalId, setPayPrincipalId] = useState<string>(principals[0]?.id ?? '');
  const [payAmount, setPayAmount] = useState<number>(5000);
  const [payMode, setPayMode] = useState<PaymentMode>('BANK_TRANSFER');
  const [payRef, setPayRef] = useState<string>('NEFT-90482173');

  // Debit Note Modal state
  const [dnTargetBill, setDnTargetBill] = useState<PurchaseInvoice | null>(null);
  const [dnReason, setDnReason] = useState<DebitNote['reason']>('PURCHASE_RETURN');
  const [dnTaxable, setDnTaxable] = useState<number>(0);
  const [dnNotes, setDnNotes] = useState<string>('');
  const [showDirectBillForm, setShowDirectBillForm] = useState<boolean>(false);
  const [dirBillNo, setDirBillNo] = useState<string>('');
  const [dirPrincipalId, setDirPrincipalId] = useState<string>(principals[0]?.id ?? '');
  const [dirBillDate, setDirBillDate] = useState<string>(() => getIstDateIso());
  const [dirBillTotal, setDirBillTotal] = useState<number>(10000);
  const [pendingBillException, setPendingBillException] = useState<DetectedExceptionPrompt | null>(null);
  const [pendingBillId, setPendingBillId] = useState<string>('');

  const canManageAP = hasPermission(user, 'manage_purchases');
  const gstr3b = computeGstr3bSummary(salesInvoices, creditNotes, purchaseInvoices, debitNotes);
  const totalPayables = purchaseInvoices.reduce((s, b) => s + b.balanceDue, 0);

  const openDebitNoteModal = (bill: PurchaseInvoice) => {
    setDnTargetBill(bill);
    setDnReason('PURCHASE_RETURN');
    setDnTaxable(Math.min(bill.taxableValue, Math.round(bill.taxableValue * 0.2) || bill.taxableValue));
    setDnNotes('');
  };

  const dnPreview = dnTargetBill
    ? calculateGstDebitNote(
        dnTargetBill,
        dnTaxable,
        dnReason,
        `DN/26-27/${String(debitNotes.length + 1).padStart(3, '0')}`,
        getIstDateIso(),
        dnNotes
      )
    : null;

  const handleConfirmDebitNote = () => {
    if (!dnTargetBill || !dnPreview || dnPreview.totalDebit <= 0) return;
    const nextDue = Math.max(0, subMoney(dnTargetBill.balanceDue, dnPreview.totalDebit));
    const nextPaid = reconcileBalanceDue(dnTargetBill.grandTotal, nextDue);
    const updatedBill: PurchaseInvoice = {
      ...dnTargetBill,
      balanceDue: nextDue,
      amountPaid: nextPaid,
      status: toPaise(nextDue) <= 0 ? 'PAID' : 'PARTIAL'
    };
    onCreateDebitNote(dnPreview, updatedBill);
    setDnTargetBill(null);
    onNotify(`GST Debit Note ${dnPreview.debitNoteNumber} (${formatINR(dnPreview.totalDebit)}) issued against ${dnTargetBill.supplierInvoiceNo}.`);
  };

  const finalizeDirectSupplierBill = (billId: string, exceptionFlag: RecordExceptionFlag) => {
    if (!onCreateDirectPurchaseBill) return;
    const pId = dirPrincipalId || principals[0]?.id || '';
    const principal = principals.find((p) => p.id === pId);
    if (!principal) return;
    const taxable = roundMoney(dirBillTotal / 1.18);
    const totalTax = subMoney(dirBillTotal, taxable);
    const halfTax = roundMoney(totalTax / 2);
    const dueDate = addDaysIst(dirBillDate, principal.paymentTermsDays || 21);

    const newBill: PurchaseInvoice = {
      id: billId,
      supplierInvoiceNo: dirBillNo.trim(),
      poId: 'DIRECT-NO-PO',
      poNumber: 'DIRECT (NO PO)',
      principalId: principal.id,
      principalName: principal.name,
      principalGstin: principal.gstin,
      supplyType: 'INTRA_STATE',
      invoiceDate: dirBillDate,
      dueDate,
      taxableValue: taxable,
      cgstAmount: halfTax,
      sgstAmount: subMoney(totalTax, halfTax),
      igstAmount: 0,
      grandTotal: dirBillTotal,
      amountPaid: 0,
      balanceDue: dirBillTotal,
      status: 'UNPAID',
      exceptionOverride: exceptionFlag
    };
    onCreateDirectPurchaseBill(newBill);
    setDirBillNo('');
    setShowDirectBillForm(false);
    onNotify(`Recorded Direct Supplier Bill ${newBill.supplierInvoiceNo} (${formatINR(newBill.grandTotal)}) with Exception.`);
  };

  const handleRequestDirectSupplierBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateDirectPurchaseBill || !dirBillNo.trim() || dirBillTotal <= 0) return;
    const pId = dirPrincipalId || principals[0]?.id || '';
    const principal = principals.find((p) => p.id === pId);
    if (!principal) return;

    const billId = `pinv-dir-${Date.now()}`;
    const prompt = detectDirectSupplierBillExceptions({
      billId,
      supplierInvoiceNo: dirBillNo.trim(),
      principalName: principal.name,
      invoiceDate: dirBillDate,
      grandTotal: dirBillTotal,
      existingBills: purchaseInvoices
    });
    setPendingBillId(billId);
    setPendingBillException(prompt);
  };

  const handleConfirmDirectBillException = (reason: string) => {
    if (!pendingBillException) return;
    const decision = evaluateExceptionAccess(user.role, pendingBillException.type, exceptionPolicies);
    const { record, flag } = buildExceptionRecordAndFlag({
      prompt: pendingBillException,
      reason,
      user,
      decision
    });
    const billId = pendingBillId;
    setPendingBillException(null);
    onRecordException?.(record);
    finalizeDirectSupplierBill(billId, flag);
  };

  const handleSubmitDirectBillExceptionForApproval = (reason: string) => {
    if (!pendingBillException) return;
    const decision = evaluateExceptionAccess(user.role, pendingBillException.type, exceptionPolicies);
    const { record } = buildExceptionRecordAndFlag({
      prompt: pendingBillException,
      reason,
      user,
      decision
    });
    onRecordException?.(record);
    setPendingBillException(null);
    onNotify(`Sent "${EXCEPTION_META[record.type].shortLabel}" request to Owner for 1-tap approval in Exceptions Register.`);
  };

  const handlePaySupplier = () => {
    const activePrincipalId = payPrincipalId || principals[0]?.id;
    if (!activePrincipalId || payAmount <= 0) return;
    const todayIso = getIstDateIso();
    const dup = supplierPayments.find(
      (p) =>
        p.principalId === activePrincipalId &&
        p.amount === payAmount &&
        p.referenceNo.trim().toUpperCase() === payRef.trim().toUpperCase() &&
        p.date === todayIso
    );
    if (dup) {
      onNotify(`Duplicate supplier payout blocked: ${dup.voucherNumber} already recorded today with ref ${payRef}.`);
      return;
    }
    const principal = principals.find((p) => p.id === activePrincipalId);
    const { updatedBills } = applySupplierPaymentToBills(purchaseInvoices, activePrincipalId, payAmount);
    const payment: SupplierPayment = {
      id: generateDocumentId('spay'),
      voucherNumber: `PAY/26-27/${String(supplierPayments.length + 1).padStart(3, '0')}`,
      principalId: activePrincipalId,
      principalName: principal?.name ?? activePrincipalId,
      amount: payAmount,
      mode: payMode,
      referenceNo: payRef,
      date: getIstDateIso(),
      paidBy: user.displayName
    };
    onRecordSupplierPayment(payment, updatedBills);
    onNotify(`Recorded supplier payment ${payment.voucherNumber} of ${formatINR(payAmount)} to ${payment.principalName}.`);
  };

  return (
    <div className="space-y-6">
      {/* Indian GSTR-3B Monthly Tax Liability Summary */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="font-semibold text-slate-900">Indian GSTR-3B Net GST &amp; ITC Reconciliation</h2>
            <p className="text-xs text-slate-500">
              Net Output GST (Sales − Credit Notes) vs. Eligible Input Tax Credit (Purchases − Debit Notes)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs">
          <div className="rounded-xl bg-rose-50 p-3.5">
            <p className="text-rose-700">Net Output GST (3.1)</p>
            <p className="mt-1 text-lg font-bold text-rose-900">{formatINR(gstr3b.netOutputTax)}</p>
            <p className="text-[11px] text-rose-600">CN Reversal: -{formatINR(gstr3b.creditNoteTaxReversal)}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3.5">
            <p className="text-emerald-700">Eligible ITC (4A)</p>
            <p className="mt-1 text-lg font-bold text-emerald-900">{formatINR(gstr3b.netEligibleItc)}</p>
            <p className="text-[11px] text-emerald-600">DN Reversal: -{formatINR(gstr3b.debitNoteItcReversal)}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-3.5">
            <p className="text-indigo-700">Net Cash GST Payable</p>
            <p className="mt-1 text-lg font-bold text-indigo-900">{formatINR(gstr3b.netCashGstPayable)}</p>
            <p className="text-[11px] text-indigo-600">Carry-Fwd ITC: {formatINR(gstr3b.carryForwardItcCredit)}</p>
          </div>
          <div className="rounded-xl bg-slate-100 p-3.5">
            <p className="text-slate-600">Total Supplier Payables</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{formatINR(totalPayables)}</p>
            <p className="text-[11px] text-slate-500">{purchaseInvoices.length} Supplier Bill(s)</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left 3 cols: Supplier Purchase Bills & Debit Notes */}
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                <Wallet className="h-4 w-4 text-indigo-600" /> Principal Supplier Bills (ITC Ledger)
              </h2>
              {canManageAP && onCreateDirectPurchaseBill && (
                <button
                  type="button"
                  onClick={() => setShowDirectBillForm((v) => !v)}
                  className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Direct Bill (No PO)
                </button>
              )}
            </div>
            {showDirectBillForm && canManageAP && onCreateDirectPurchaseBill && (
              <form onSubmit={handleRequestDirectSupplierBill} className="grid gap-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs sm:grid-cols-2">
                <select
                  value={dirPrincipalId || principals[0]?.id || ''}
                  onChange={(e) => setDirPrincipalId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                >
                  {principals.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <input
                  required
                  type="text"
                  value={dirBillNo}
                  onChange={(e) => setDirBillNo(e.target.value)}
                  placeholder="Supplier Bill No *"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                />
                <input
                  type="date"
                  value={dirBillDate}
                  onChange={(e) => setDirBillDate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                />
                <NumericInput
                  min={1}
                  allowDecimal
                  value={dirBillTotal}
                  onChange={setDirBillTotal}
                  placeholder="Total Bill INR"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 rounded-lg bg-amber-600 py-2 font-semibold text-white hover:bg-amber-700"
                >
                  Record Direct Bill (Triggers Exception Check)
                </button>
              </form>
            )}
            {purchaseInvoices.length === 0 ? (
              <p className="text-xs text-slate-500">Receive a GRN under Purchase &amp; GRN to auto-record supplier purchase bills &amp; Input Tax Credit.</p>
            ) : (
              purchaseInvoices.map((bill) => (
                <div key={bill.id} className="rounded-xl border border-slate-100 p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {bill.supplierInvoiceNo} — {bill.principalName}
                      {(bill.einvoiceQrVerified || bill.irn) && (
                        <span
                          title={bill.irn ? `IRN: ${bill.irn}` : 'Imported from GST e-Invoice QR'}
                          className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-800"
                        >
                          e-Invoice QR
                        </span>
                      )}
                    </span>
                    <span>{formatINR(bill.grandTotal)}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      Date: {bill.invoiceDate} • Due: {bill.dueDate} • {bill.supplyType} • ITC: {formatINR(bill.cgstAmount + bill.sgstAmount + bill.igstAmount)}
                    </span>
                    <span className={bill.status === 'PAID' ? 'font-bold text-emerald-600' : 'font-bold text-amber-700'}>
                      {bill.status} (Due: {formatINR(bill.balanceDue)})
                    </span>
                  </div>
                  {canManageAP && (
                    <button
                      onClick={() => openDebitNoteModal(bill)}
                      className="flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Issue GST Debit Note (Purchase Return / Expiry)
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
            <h2 className="font-semibold text-slate-900">Issued GST Debit Notes ({debitNotes.length})</h2>
            {debitNotes.length === 0 ? (
              <p className="text-xs text-slate-500">No supplier purchase returns or debit notes recorded yet.</p>
            ) : (
              debitNotes.map((dn) => (
                <div key={dn.id} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>{dn.debitNoteNumber} — {dn.principalName}</span>
                    <span className="text-emerald-700">-{formatINR(dn.totalDebit)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Against {dn.supplierInvoiceNo ?? dn.purchaseInvoiceId} • {dn.reason} • ITC Reversed: {formatINR(dn.cgstAmount + dn.sgstAmount + dn.igstAmount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right 2 cols: Record Supplier Payout */}
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <IndianRupee className="h-4 w-4 text-emerald-600" /> Record Supplier Payment (AP)
          </h2>
          {!canManageAP ? (
            <p className="text-xs text-rose-600">Supplier payouts require Owner or Accountant role.</p>
          ) : principals.length === 0 ? (
            <p className="text-xs text-slate-500">Add Principal Suppliers in Masters first.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <select
                value={payPrincipalId || principals[0]?.id || ''}
                onChange={(e) => setPayPrincipalId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
              >
                {principals.map((pr) => (
                  <option key={pr.id} value={pr.id}>{pr.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <NumericInput
                  min={1}
                  allowDecimal
                  value={payAmount}
                  onChange={setPayAmount}
                  placeholder="Amount (INR)"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 font-semibold"
                />
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                  className="rounded-xl border border-slate-200 px-3 py-2.5"
                >
                  <option value="BANK_TRANSFER">NEFT / RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UTR / Cheque / Ref No"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
              />
              <button
                type="button"
                onClick={handlePaySupplier}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Record &amp; Reconcile Supplier Payout
              </button>
            </div>
          )}

          {supplierPayments.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs font-semibold text-slate-700">Recent Payout Vouchers</p>
              {supplierPayments.slice(0, 5).map((sp) => (
                <div key={sp.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
                  <div>
                    <p className="font-semibold text-slate-900">{sp.voucherNumber} • {sp.principalName}</p>
                    <p className="text-slate-500">{sp.date} • {sp.mode} ({sp.referenceNo})</p>
                  </div>
                  <span className="font-bold text-emerald-700">{formatINR(sp.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* GST Debit Note Modal */}
      {dnTargetBill && dnPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setDnTargetBill(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Issue GST Debit Note (Purchase Return)</h3>
              <button onClick={() => setDnTargetBill(null)} className="rounded-lg p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-slate-600">
              Supplier Bill: <strong>{dnTargetBill.supplierInvoiceNo}</strong> ({dnTargetBill.principalName}) • Max Taxable: <strong>{formatINR(dnTargetBill.taxableValue)}</strong>
            </p>
            <div className="space-y-3">
              <select
                value={dnReason}
                onChange={(e) => setDnReason(e.target.value as DebitNote['reason'])}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="PURCHASE_RETURN">Purchase Return (Unsold / Defective)</option>
                <option value="EXPIRY_CLAIM">Near-Expiry / Expired Stock Claim</option>
                <option value="RATE_DIFFERENCE">Supplier Rate / Scheme Claim</option>
              </select>
              <NumericInput
                min={1}
                max={dnTargetBill.taxableValue}
                allowDecimal
                value={dnTaxable}
                onChange={setDnTaxable}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
              />
              <input
                value={dnNotes}
                onChange={(e) => setDnNotes(e.target.value)}
                placeholder="Remarks (e.g., 12 expired boxes returned)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="rounded-xl bg-amber-50 p-3 space-y-1">
                <div className="flex justify-between"><span>Taxable Return:</span><span>{formatINR(dnPreview.taxableAmount)}</span></div>
                <div className="flex justify-between"><span>ITC Reversal (CGST+SGST/IGST):</span><span>{formatINR(dnPreview.cgstAmount + dnPreview.sgstAmount + dnPreview.igstAmount)}</span></div>
                <div className="flex justify-between border-t border-amber-200 pt-1 text-sm font-bold text-slate-900">
                  <span>Total Debit Note:</span><span>{formatINR(dnPreview.totalDebit)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmDebitNote}
                className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Confirm &amp; Issue Debit Note ({dnPreview.debitNoteNumber})
              </button>
            </div>
          </div>
        </div>
      )}
      <ExceptionOverrideDialog
        prompt={pendingBillException}
        user={user}
        policies={exceptionPolicies}
        onConfirmProceed={handleConfirmDirectBillException}
        onSubmitForApproval={handleSubmitDirectBillExceptionForApproval}
        onClose={() => setPendingBillException(null)}
      />
    </div>
  );
};
