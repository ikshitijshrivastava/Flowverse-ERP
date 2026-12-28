import React, { useState } from 'react';
import { Plus, CheckCircle2, MessageCircle, Clock, RotateCcw, History, QrCode, Zap, AlertTriangle, Landmark } from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  ChequeStatus,
  CompanySettings,
  ExceptionPolicyMap,
  ExceptionRecord,
  GSTInvoice,
  InventoryBatch,
  GrnLineInput,
  PaymentMode,
  PaymentReceipt,
  PaymentReceiptType,
  RecordExceptionFlag,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  StockMovement,
  Retailer,
  UserProfile
} from '../types/domain';
import { AgeingBuckets } from '../lib/orderToCashEngine';
import { canDirectlyReconcileCollections } from '../lib/grnAndFieldReconciliationEngine';
import { buildWhatsAppPaymentReminderUrl, computeOverdueParties } from '../lib/enterpriseOpsEngine';
import { formatINR } from '../lib/indianFormat';
import { hasPermission, isOwnerLevelRole } from '../lib/rbac';
import { t } from '../lib/i18n';
import { NumericInput } from './NumericInput';
import { formatHistoryWindowLabel, formatLoadOlderButtonLabel } from '../lib/sparkQuotaEngine';
import { ReceiveGrnModal } from './ReceiveGrnModal';
import { QuickPurchaseBillPanel } from './QuickPurchaseBillPanel';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';
import { InlineReasonModal } from './InlineReasonModal';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  DetectedExceptionPrompt,
  evaluateExceptionAccess,
  EXCEPTION_META
} from '../lib/exceptionEngine';
import { buildChequeRegisterSummary, detectInitialChequeStatus, getRetailerAdvanceCredit } from '../lib/enhancedPaymentsEngine';
import { getIstDateIso } from '../lib/istDate';

interface ProcurementProps {
  user: UserProfile;
  lang?: AppLanguage;
  companySettings?: CompanySettings;
  branches?: BranchWarehouse[];
  principals: PrincipalCompany[];
  products: ProductSKU[];
  purchaseOrders: PurchaseOrder[];
  purchaseInvoices?: PurchaseInvoice[];
  exceptionPolicies?: ExceptionPolicyMap;
  onOpenCreatePO: () => void;
  onConfirmGrn: (po: PurchaseOrder, supplierInvoiceNo: string, lines: GrnLineInput[]) => Promise<boolean> | boolean | void;
  onSaveQuickPurchaseBill?: (payload: {
    purchaseInvoice: PurchaseInvoice;
    newBatches: InventoryBatch[];
    stockMovements: StockMovement[];
    inlineSupplier?: PrincipalCompany;
    inlineProducts?: ProductSKU[];
  }) => void;
  onRecordException?: (record: ExceptionRecord) => void;
  onNotify?: (msg: string) => void;
}

export const ProcurementPanel: React.FC<ProcurementProps> = ({
  user,
  lang = 'en',
  companySettings,
  branches = [],
  principals,
  products,
  purchaseOrders,
  purchaseInvoices = [],
  exceptionPolicies,
  onOpenCreatePO,
  onConfirmGrn,
  onSaveQuickPurchaseBill,
  onRecordException,
  onNotify
}) => {
  const [grnPo, setGrnPo] = useState<PurchaseOrder | null>(null);
  const [procMode, setProcMode] = useState<'PO_GRN' | 'QUICK_BILL'>('PO_GRN');
  const [autoOpenEInvoice, setAutoOpenEInvoice] = useState<boolean>(false);

  return (
    <div className="space-y-4">
      {hasPermission(user, 'manage_purchases') && onSaveQuickPurchaseBill && companySettings && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setProcMode('PO_GRN')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              procMode === 'PO_GRN'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Purchase Orders &amp; GRN ({purchaseOrders.length})
          </button>
          <button
            type="button"
            data-testid="tab-quick-purchase-bill"
            onClick={() => {
              setAutoOpenEInvoice(false);
              setProcMode('QUICK_BILL');
            }}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              procMode === 'QUICK_BILL'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-amber-800 hover:bg-amber-50'
            }`}
          >
            <Zap className="h-3.5 w-3.5" /> Quick Purchase Bill (No PO)
          </button>
          <button
            type="button"
            data-testid="shortcut-scan-einvoice-qr"
            onClick={() => {
              setAutoOpenEInvoice(true);
              setProcMode('QUICK_BILL');
            }}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            <QrCode className="h-3.5 w-3.5" /> Scan e-Invoice QR
          </button>
        </div>
      )}

      {procMode === 'QUICK_BILL' && onSaveQuickPurchaseBill && companySettings ? (
        <QuickPurchaseBillPanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          branches={branches}
          principals={principals}
          products={products}
          purchaseInvoices={purchaseInvoices}
          exceptionPolicies={exceptionPolicies}
          initialOpenEInvoiceScanner={autoOpenEInvoice}
          onSaveQuickPurchaseBill={onSaveQuickPurchaseBill}
          onRecordException={onRecordException}
          onNotify={(msg) => onNotify?.(msg)}
        />
      ) : (
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">{t(lang, 'procurementTitle')}</h2>
          <p className="text-xs text-slate-500">{t(lang, 'procurementHint')}</p>
        </div>
        {hasPermission(user, 'manage_purchases') && (
          <button
            onClick={onOpenCreatePO}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> {t(lang, 'createPoBtn')}
          </button>
        )}
      </div>

      {purchaseOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500 space-y-2">
          <p>{t(lang, 'noPoYet')}</p>
          {hasPermission(user, 'manage_purchases') && (
            <button
              onClick={onOpenCreatePO}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
            >
              + {t(lang, 'createPoBtn')}
            </button>
          )}
        </div>
      ) : (
        purchaseOrders.map((po) => {
          const principal = principals.find((p) => p.id === po.principalId);
          return (
            <div key={po.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
              <div>
                <p className="font-semibold text-slate-900">
                  {po.poNumber} — {principal?.name ?? po.principalId}
                </p>
                <p className="text-xs text-slate-500">
                  {po.orderDate} • {formatINR(po.totalAmount)} • <strong>{po.status}</strong>
                </p>
              </div>
              {po.status !== 'RECEIVED' && hasPermission(user, 'manage_purchases') ? (
                <button
                  onClick={() => setGrnPo(po)}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" /> {t(lang, 'receiveGrnBtn')}
                </button>
              ) : (
                <span className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {t(lang, 'stockReceivedBadge')}
                </span>
              )}
            </div>
          );
        })
      )}

      {grnPo && (
        <ReceiveGrnModal
          po={grnPo}
          principalName={principals.find((p) => p.id === grnPo.principalId)?.name ?? grnPo.principalId}
          products={products}
          onClose={() => setGrnPo(null)}
          onConfirmGrn={onConfirmGrn}
        />
      )}
      </div>
      )}
    </div>
  );
};

interface CollectionsProps {
  user: UserProfile;
  lang?: AppLanguage;
  companySettings: CompanySettings;
  retailers: Retailer[];
  invoices?: GSTInvoice[];
  payments: PaymentReceipt[];
  ageing: AgeingBuckets;
  payRetailerId: string;
  setPayRetailerId: (id: string) => void;
  payAmount: number;
  setPayAmount: (amt: number) => void;
  payMode: PaymentMode;
  setPayMode: (mode: PaymentMode) => void;
  payRef: string;
  setPayRef: (ref: string) => void;
  onRecordPayment: () => Promise<void> | void;
  onReconcilePendingReceipt: (receipt: PaymentReceipt) => Promise<void> | void;
  onReversePayment?: (receipt: PaymentReceipt, reason: string) => void;
  historyWindowDays?: number | null;
  onLoadOlderHistory?: () => void;
  exceptionPolicies?: ExceptionPolicyMap;
  onRecordEnhancedPayment?: (payload: {
    retailerId: string;
    amount: number;
    settlementDiscount: number;
    receiptType: PaymentReceiptType;
    mode: PaymentMode;
    referenceNo: string;
    date: string;
    chequeDate?: string;
    chequeBankName?: string;
    chequeStatus?: ChequeStatus;
    notes?: string;
    exceptionOverride?: RecordExceptionFlag;
  }) => Promise<void> | void;
  onMarkChequeDeposited?: (receipt: PaymentReceipt) => void;
  onMarkChequeCleared?: (receipt: PaymentReceipt) => void;
  onMarkChequeBounced?: (receipt: PaymentReceipt, reason: string, charges: number) => void;
  onApplyAdvanceToInvoices?: (receipt: PaymentReceipt) => void;
  onRecordException?: (record: ExceptionRecord) => void;
  onNotify?: (msg: string) => void;
}

export const CollectionsPanel: React.FC<CollectionsProps> = ({
  user,
  lang = 'en',
  companySettings,
  retailers,
  invoices = [],
  payments,
  ageing,
  payRetailerId,
  setPayRetailerId,
  payAmount,
  setPayAmount,
  payMode,
  setPayMode,
  payRef,
  setPayRef,
  onRecordPayment,
  onReconcilePendingReceipt,
  onReversePayment,
  historyWindowDays = 90,
  onLoadOlderHistory,
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onRecordEnhancedPayment,
  onMarkChequeDeposited,
  onMarkChequeCleared,
  onMarkChequeBounced,
  onApplyAdvanceToInvoices,
  onRecordException,
  onNotify
}) => {
  const todayIso = getIstDateIso();
  const [receiptType, setReceiptType] = useState<PaymentReceiptType>('INVOICE_SETTLEMENT');
  const [payDate, setPayDate] = useState<string>(todayIso);
  const [settlementDiscount, setSettlementDiscount] = useState<number>(0);
  const [chequeDate, setChequeDate] = useState<string>(todayIso);
  const [chequeBankName, setChequeBankName] = useState<string>('');
  const [chequeStatus, setChequeStatus] = useState<ChequeStatus>('CLEARED');
  const [chequeRegFilter, setChequeRegFilter] = useState<ChequeStatus | 'ALL'>('ALL');
  const [payNotes, setPayNotes] = useState<string>('');
  const [pendingBackdateException, setPendingBackdateException] = useState<DetectedExceptionPrompt | null>(null);
  const canDirectReconcile = canDirectlyReconcileCollections(user);
  const canReversePayment =
    Boolean(onReversePayment) &&
    (isOwnerLevelRole(user.role) || user.role === 'accountant');
  const [reverseReceiptTarget, setReverseReceiptTarget] = useState<PaymentReceipt | null>(null);
  const [bounceChequeTarget, setBounceChequeTarget] = useState<PaymentReceipt | null>(null);
  const pendingReceipts = payments.filter((p) => p.reconciliationStatus === 'PENDING_RECONCILIATION');
  const reconciledOrReversed = payments.filter((p) => p.reconciliationStatus !== 'PENDING_RECONCILIATION');

  const handleRequestReversal = (rcpt: PaymentReceipt) => {
    if (!onReversePayment || rcpt.reconciliationStatus === 'REVERSED') return;
    setReverseReceiptTarget(rcpt);
  };

  const submitEnhanced = async (exceptionFlag?: RecordExceptionFlag) => {
    const activeRetailerId = payRetailerId || retailers[0]?.id || '';
    if (!activeRetailerId || payAmount <= 0) return;

    if (!onRecordEnhancedPayment) {
      await onRecordPayment();
      return;
    }

    const effectiveChequeStatus =
      payMode === 'CHEQUE'
        ? detectInitialChequeStatus(payMode, chequeDate, chequeStatus, todayIso)
        : undefined;

    await onRecordEnhancedPayment({
      retailerId: activeRetailerId,
      amount: payAmount,
      settlementDiscount,
      receiptType,
      mode: payMode,
      referenceNo: payRef,
      date: payDate || todayIso,
      chequeDate: payMode === 'CHEQUE' ? chequeDate : undefined,
      chequeBankName: payMode === 'CHEQUE' ? chequeBankName : undefined,
      chequeStatus: effectiveChequeStatus,
      notes: payNotes,
      exceptionOverride: exceptionFlag
    });
    setSettlementDiscount(0);
    setPayNotes('');
  };

  const handlePrimaryRecordClick = async () => {
    const activeRetailerId = payRetailerId || retailers[0]?.id || '';
    if (!activeRetailerId || payAmount <= 0) return;
    if (onRecordEnhancedPayment && payDate && payDate < todayIso) {
      const retName = retailers.find((r) => r.id === activeRetailerId)?.name ?? activeRetailerId;
      setPendingBackdateException({
        type: 'BACKDATED_ENTRY',
        title: 'Backdated Payment Receipt',
        problemSummary: `Receipt date (${payDate}) for ${retName} (${formatINR(payAmount)}) is earlier than today (${todayIso}).`,
        entityType: 'payment',
        entityId: `rcpt-bd-${Date.now()}`,
        entityReference: `${retName} (${formatINR(payAmount)})`,
        amountINR: payAmount
      });
      return;
    }
    await submitEnhanced();
  };

  const handleConfirmBackdateException = async (reason: string) => {
    if (!pendingBackdateException) return;
    const decision = evaluateExceptionAccess(user.role, pendingBackdateException.type, exceptionPolicies);
    const { record, flag } = buildExceptionRecordAndFlag({
      prompt: pendingBackdateException,
      reason,
      user,
      decision
    });
    setPendingBackdateException(null);
    onRecordException?.(record);
    await submitEnhanced(flag);
  };

  const handleSubmitBackdateForApproval = (reason: string) => {
    if (!pendingBackdateException) return;
    const decision = evaluateExceptionAccess(user.role, pendingBackdateException.type, exceptionPolicies);
    const { record } = buildExceptionRecordAndFlag({
      prompt: pendingBackdateException,
      reason,
      user,
      decision
    });
    onRecordException?.(record);
    setPendingBackdateException(null);
    onNotify?.(`Sent "${EXCEPTION_META[record.type].shortLabel}" request to Owner for 1-tap approval in Exceptions Register.`);
  };

  const handlePromptChequeBounce = (rcpt: PaymentReceipt) => {
    if (!onMarkChequeBounced) return;
    setBounceChequeTarget(rcpt);
  };

  const pendingCheques = payments.filter(
    (p) =>
      p.mode === 'CHEQUE' &&
      p.reconciliationStatus === 'PENDING_RECONCILIATION' &&
      (p.chequeStatus === 'POST_DATED' || p.chequeStatus === 'DEPOSITED')
  );
  const activeRetailerAdvance = getRetailerAdvanceCredit(payments, payRetailerId || retailers[0]?.id || '');
  const overdueParties = computeOverdueParties(retailers, invoices, todayIso);
  const chequeRegister = buildChequeRegisterSummary(payments, chequeRegFilter);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
          <div>
            <h2 className="font-semibold text-slate-900">{t(lang, 'recordCollectionTitle')}</h2>
            {!canDirectReconcile && (
              <p className="mt-0.5 text-[11px] text-amber-700">
                {t(lang, 'fieldReceiptPendingHint')}
              </p>
            )}
          </div>
          <select
            value={payRetailerId || retailers[0]?.id || ''}
            onChange={(e) => setPayRetailerId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            {retailers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (Due: {formatINR(r.outstandingBalance)})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumericInput
              min={1}
              allowDecimal
              value={payAmount}
              onChange={setPayAmount}
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold"
              placeholder={t(lang, 'amountInrPlaceholder')}
              ariaLabel="Collection Amount"
            />
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as PaymentMode)}
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank (NEFT/IMPS)</option>
              <option value="CHEQUE">Cheque</option>
            </select>
          </div>
          {/* Receipt Type: Invoice Settlement (FIFO) | Advance | On-Account */}
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {([
              ['INVOICE_SETTLEMENT', 'Settle Oldest Bills'],
              ['ADVANCE', 'Advance Receipt'],
              ['ON_ACCOUNT', 'On-Account']
            ] as const).map(([rt, lbl]) => (
              <button
                key={rt}
                type="button"
                data-testid={`pay-receipt-type-${rt}`}
                onClick={() => setReceiptType(rt)}
                className={`rounded-xl border py-2 font-bold transition ${
                  receiptType === rt
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {activeRetailerAdvance > 0 && (
            <p className="rounded-lg bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-800">
              Unallocated Advance Credit on Party: {formatINR(activeRetailerAdvance)}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Receipt Date {payDate < todayIso && <span className="font-bold text-amber-700">(Backdated)</span>}
              </label>
              <input
                type="date"
                aria-label="Payment Date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Settlement Discount (INR)
              </label>
              <NumericInput
                min={0}
                allowDecimal
                value={settlementDiscount}
                onChange={setSettlementDiscount}
                ariaLabel="Settlement Discount"
                placeholder="0"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              />
            </div>
          </div>

          {payMode === 'CHEQUE' && (
            <div
              data-testid="cheque-details-box"
              className="grid gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 text-xs sm:grid-cols-3"
            >
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-indigo-900">Cheque Date</label>
                <input
                  type="date"
                  aria-label="Cheque Date"
                  value={chequeDate}
                  onChange={(e) => {
                    const nextDt = e.target.value;
                    setChequeDate(nextDt);
                    if (nextDt > todayIso) setChequeStatus('POST_DATED');
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-indigo-900">Cheque Status</label>
                <select
                  aria-label="Cheque Status"
                  value={chequeStatus}
                  onChange={(e) => setChequeStatus(e.target.value as ChequeStatus)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="CLEARED">Cleared (Immediate)</option>
                  <option value="POST_DATED">Post-Dated (PDC)</option>
                  <option value="DEPOSITED">Deposited (Pending)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-indigo-900">Bank Name</label>
                <input
                  type="text"
                  aria-label="Cheque Bank Name"
                  value={chequeBankName}
                  onChange={(e) => setChequeBankName(e.target.value)}
                  placeholder="e.g. HDFC / SBI"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          <input
            type="text"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            placeholder={payMode === 'CHEQUE' ? 'Cheque Number *' : t(lang, 'utrPlaceholder')}
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              data-testid="record-payment-submit-btn"
              onClick={() => void handlePrimaryRecordClick()}
              className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {canDirectReconcile ? t(lang, 'reconcilePayBtn') : t(lang, 'submitFieldPayBtn')}
            </button>
            {(() => {
              const targetRet = retailers.find((r) => r.id === (payRetailerId || retailers[0]?.id));
              if (!targetRet) return null;
              return (
                <a
                  href={buildWhatsAppPaymentReminderUrl(
                    targetRet.phone,
                    targetRet.name,
                    targetRet.outstandingBalance,
                    companySettings
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" /> {t(lang, 'whatsappReminderBtn')}
                </a>
              );
            })()}
          </div>
        </div>

        {canDirectReconcile ? (
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
            <h2 className="font-semibold text-slate-900">{t(lang, 'ageingReportTitle')}</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">0–30 Days</p>
                <p className="mt-1 text-base font-bold">{formatINR(ageing.bucket0to30)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-amber-700">31–60 Days</p>
                <p className="mt-1 text-base font-bold text-amber-800">{formatINR(ageing.bucket31to60)}</p>
              </div>
              <div className="rounded-xl bg-orange-50 p-3">
                <p className="text-orange-700">61–90 Days</p>
                <p className="mt-1 text-base font-bold text-orange-800">{formatINR(ageing.bucket61to90)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-rose-700">90+ Days</p>
                <p className="mt-1 text-base font-bold text-rose-800">{formatINR(ageing.bucket90Plus)}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">My Submitted Field Collections</h2>
            {payments.filter((p) => p.collectedByUid === user.uid || p.collectedBy === user.displayName).length === 0 ? (
              <p className="text-slate-500">Receipts you collect on beat or delivery appear here with reconciliation status.</p>
            ) : (
              payments
                .filter((p) => p.collectedByUid === user.uid || p.collectedBy === user.displayName)
                .slice(0, 6)
                .map((p) => (
                  <div key={p.id} className="flex justify-between rounded-xl border border-slate-100 p-3">
                    <div>
                      <p className="font-semibold text-slate-900">{p.receiptNumber} • {p.mode}</p>
                      <p className="text-[11px] text-slate-500">{p.date} • Ref: {p.referenceNo}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-700">{formatINR(p.amount)}</p>
                      <p className="text-[10px] font-semibold text-slate-500">{p.reconciliationStatus ?? 'RECONCILED'}</p>
                    </div>
                  </div>
                ))
            )}
          </div>
        )}
      </div>

      {/* Overdue Parties — 1-Tap Payment Reminder on WhatsApp (Balance + Direct UPI Pay Link) */}
      {canDirectReconcile && overdueParties.length > 0 && (
        <div
          data-testid="overdue-whatsapp-reminders-card"
          className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                {t(lang, 'overdueRemindersTitle')} ({overdueParties.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Each reminder pre-fills the party’s balance and direct UPI pay link ({companySettings.upiId || 'set UPI ID in Company Settings'}).
              </p>
            </div>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {overdueParties.map((ov) => (
              <div
                key={ov.retailer.id}
                data-testid={`overdue-party-row-${ov.retailer.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{ov.retailer.name}</p>
                  <p className="text-[11px] text-slate-600">
                    Due: <strong className="text-rose-700">{formatINR(ov.overdueAmount)}</strong>
                    {ov.maxDaysOverdue > 0 ? (
                      <span className="ml-1.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {ov.maxDaysOverdue}d overdue
                      </span>
                    ) : (
                      <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Outstanding
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Ph: {ov.retailer.phone || 'No phone'}
                    {ov.overdueInvoiceCount > 0 ? ` • ${ov.overdueInvoiceCount} overdue bill(s)` : ''}
                  </p>
                </div>
                <a
                  data-testid={`overdue-wa-link-${ov.retailer.id}`}
                  href={buildWhatsAppPaymentReminderUrl(
                    ov.retailer.phone,
                    ov.retailer.name,
                    ov.overdueAmount,
                    companySettings,
                    ov.maxDaysOverdue > 0 ? ov.maxDaysOverdue : undefined
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" /> {t(lang, 'sendWhatsappReminderBtn')}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Cheque Register (Post-Dated, Deposited, Cleared, Bounced + Bounce Charges) */}
      {(pendingCheques.length > 0 || chequeRegister.postDatedCount + chequeRegister.depositedCount + chequeRegister.clearedCount + chequeRegister.bouncedCount > 0) && (
        <div
          data-testid="pending-cheques-section"
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-3.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <Landmark className="h-4 w-4 text-indigo-600" /> Cheque Register
              </h2>
              <p className="text-[11px] text-slate-500">
                Pending: <strong>{formatINR(chequeRegister.totalPendingValue)}</strong> • Cleared: <strong>{formatINR(chequeRegister.totalClearedValue)}</strong>
                {chequeRegister.totalBounceCharges > 0 ? ` • Bounce Charges: ${formatINR(chequeRegister.totalBounceCharges)}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['ALL', `All (${chequeRegister.postDatedCount + chequeRegister.depositedCount + chequeRegister.clearedCount + chequeRegister.bouncedCount})`],
                ['POST_DATED', `Post-Dated (${chequeRegister.postDatedCount})`],
                ['DEPOSITED', `Deposited (${chequeRegister.depositedCount})`],
                ['CLEARED', `Cleared (${chequeRegister.clearedCount})`],
                ['BOUNCED', `Bounced (${chequeRegister.bouncedCount})`]
              ] as Array<[ChequeStatus | 'ALL', string]>).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  data-compact-touch="true"
                  data-testid={`cheque-filter-${st}`}
                  onClick={() => setChequeRegFilter(st)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    chequeRegFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {chequeRegister.cheques.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-slate-500">No cheques in this status.</p>
          ) : (
            <div className="space-y-2">
              {chequeRegister.cheques.map((chq) => {
                const ret = retailers.find((r) => r.id === chq.retailerId);
                const effStatus: ChequeStatus =
                  chq.chequeStatus ??
                  (chq.reconciliationStatus === 'REVERSED'
                    ? 'BOUNCED'
                    : chq.reconciliationStatus === 'PENDING_RECONCILIATION'
                      ? 'DEPOSITED'
                      : 'CLEARED');
                const isPending = chq.reconciliationStatus === 'PENDING_RECONCILIATION';
                return (
                  <div
                    key={chq.id}
                    data-testid={`cheque-row-${chq.id}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      effStatus === 'BOUNCED'
                        ? 'border-rose-200 bg-rose-50/40'
                        : effStatus === 'CLEARED'
                          ? 'border-emerald-100 bg-emerald-50/30'
                          : 'border-indigo-100 bg-indigo-50/40'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {chq.receiptNumber} — {ret?.name ?? chq.retailerId} ({formatINR(chq.amount)})
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            effStatus === 'BOUNCED'
                              ? 'bg-rose-100 text-rose-700'
                              : effStatus === 'CLEARED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : effStatus === 'DEPOSITED'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {effStatus}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Cheque #{chq.referenceNo} • Cheque Date: <strong>{chq.chequeDate ?? chq.date}</strong>
                        {chq.chequeBankName ? ` • ${chq.chequeBankName}` : ''}
                        {chq.settlementDiscount ? ` • Disc: ${formatINR(chq.settlementDiscount)}` : ''}
                        {chq.bounceCharges ? ` • Bounce Charges: ${formatINR(chq.bounceCharges)}` : ''}
                        {chq.bounceReason ? ` • Reason: ${chq.bounceReason}` : ''}
                      </p>
                    </div>
                    {canDirectReconcile && effStatus !== 'BOUNCED' && (
                      <div className="flex flex-wrap gap-1.5">
                        {isPending && effStatus === 'POST_DATED' && onMarkChequeDeposited && (
                          <button
                            type="button"
                            data-testid={`mark-cheque-deposited-${chq.id}`}
                            onClick={() => onMarkChequeDeposited(chq)}
                            className="flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-2 font-bold text-white hover:bg-sky-700"
                          >
                            <Landmark className="h-3.5 w-3.5" /> Mark Deposited
                          </button>
                        )}
                        {isPending && onMarkChequeCleared && (
                          <button
                            type="button"
                            data-testid={`mark-cheque-cleared-${chq.id}`}
                            onClick={() => onMarkChequeCleared(chq)}
                            className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Cleared (FIFO)
                          </button>
                        )}
                        {onMarkChequeBounced && (
                          <button
                            type="button"
                            data-testid={`mark-cheque-bounced-${chq.id}`}
                            onClick={() => handlePromptChequeBounce(chq)}
                            className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 font-bold text-white hover:bg-rose-700"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" /> Mark Bounced
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {pendingReceipts.filter((p) => !(p.mode === 'CHEQUE' && (p.chequeStatus === 'POST_DATED' || p.chequeStatus === 'DEPOSITED'))).length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <Clock className="h-4 w-4 text-amber-600" /> Pending Field Collections ({pendingReceipts.length})
            </h2>
            <span className="text-[11px] text-slate-500">Submitted by Sales Reps &amp; Delivery Execs</span>
          </div>
          {pendingReceipts.map((rcpt) => {
            const ret = retailers.find((r) => r.id === rcpt.retailerId);
            return (
              <div key={rcpt.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                <div>
                  <p className="font-semibold text-slate-900">
                    {rcpt.receiptNumber} — {ret?.name ?? rcpt.retailerId} ({formatINR(rcpt.amount)})
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {rcpt.date} • {rcpt.mode} ({rcpt.referenceNo}) • Collected by {rcpt.collectedBy}
                  </p>
                </div>
                {canDirectReconcile ? (
                  <button
                    onClick={() => void onReconcilePendingReceipt(rcpt)}
                    className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm &amp; Reconcile FIFO
                  </button>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800">
                    Awaiting Accounts Confirmation
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canDirectReconcile && reconciledOrReversed.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Posted Collection Receipts ({reconciledOrReversed.length})
              </h2>
              <p className="text-[11px] text-slate-500">Window: {formatHistoryWindowLabel(historyWindowDays)}</p>
            </div>
            {onLoadOlderHistory && formatLoadOlderButtonLabel(historyWindowDays) && (
              <button
                type="button"
                onClick={onLoadOlderHistory}
                className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <History className="h-3.5 w-3.5" /> {formatLoadOlderButtonLabel(historyWindowDays)}
              </button>
            )}
          </div>
          {reconciledOrReversed.slice(0, 12).map((rcpt) => {
            const ret = retailers.find((r) => r.id === rcpt.retailerId);
            const isReversed = rcpt.reconciliationStatus === 'REVERSED';
            return (
              <div key={rcpt.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${isReversed ? 'border-rose-200 bg-rose-50/40' : 'border-slate-100'}`}>
                <div>
                  <p className="font-semibold text-slate-900">
                    <span className="font-mono">{rcpt.receiptNumber}</span> — {ret?.name ?? rcpt.retailerId}
                    {rcpt.receiptType === 'ADVANCE' && (
                      <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                        ADVANCE
                      </span>
                    )}
                    {rcpt.receiptType === 'ON_ACCOUNT' && (
                      <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        ON-ACCOUNT
                      </span>
                    )}
                    {rcpt.chequeStatus && (
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rcpt.chequeStatus === 'BOUNCED'
                            ? 'bg-rose-100 text-rose-700'
                            : rcpt.chequeStatus === 'CLEARED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        CHEQUE: {rcpt.chequeStatus}
                      </span>
                    )}
                    {isReversed && (
                      <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        REVERSED
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {rcpt.date} • {rcpt.mode} ({rcpt.referenceNo}) • By {rcpt.collectedBy}
                    {rcpt.settlementDiscount ? ` • Settlement Disc: ${formatINR(rcpt.settlementDiscount)}` : ''}
                    {rcpt.unallocatedAmount && rcpt.unallocatedAmount > 0 ? ` • Unallocated: ${formatINR(rcpt.unallocatedAmount)}` : ''}
                    {rcpt.chequeDate ? ` • Chq Dt: ${rcpt.chequeDate}` : ''}
                    {rcpt.bounceReason ? ` • Bounce: ${rcpt.bounceReason}` : ''}
                    {rcpt.reversalReason && !rcpt.bounceReason ? ` • Reversal: ${rcpt.reversalReason}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${isReversed ? 'text-rose-600 line-through' : 'text-emerald-700'}`}>
                    {formatINR(rcpt.amount)}
                  </span>
                  {onApplyAdvanceToInvoices && !isReversed && (rcpt.unallocatedAmount ?? 0) > 0 && (
                    <button
                      type="button"
                      data-testid={`apply-advance-btn-${rcpt.id}`}
                      onClick={() => onApplyAdvanceToInvoices(rcpt)}
                      className="rounded-lg bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Auto-Adjust ({formatINR(rcpt.unallocatedAmount ?? 0)})
                    </button>
                  )}
                  {onMarkChequeBounced && !isReversed && rcpt.mode === 'CHEQUE' && rcpt.chequeStatus !== 'BOUNCED' && (
                    <button
                      type="button"
                      onClick={() => handlePromptChequeBounce(rcpt)}
                      className="rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Mark Bounced
                    </button>
                  )}
                  {canReversePayment && !isReversed && (
                    <button
                      type="button"
                      onClick={() => handleRequestReversal(rcpt)}
                      className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <RotateCcw className="h-3 w-3" /> {t(lang, 'reverseBtn')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ExceptionOverrideDialog
        prompt={pendingBackdateException}
        user={user}
        policies={exceptionPolicies}
        onConfirmProceed={handleConfirmBackdateException}
        onSubmitForApproval={handleSubmitBackdateForApproval}
        onClose={() => setPendingBackdateException(null)}
      />
      <InlineReasonModal
        open={Boolean(reverseReceiptTarget)}
        lang={lang}
        testId="collections-reverse-receipt-modal"
        titleEn={`Reverse Receipt ${reverseReceiptTarget?.receiptNumber ?? ''}`}
        titleHinglish={`रसीद ${reverseReceiptTarget?.receiptNumber ?? ''} रिवर्स करें`}
        descriptionEn="Payment history is preserved for audit trail."
        descriptionHinglish="ऑडिट रिकॉर्ड के लिए भुगतान का इतिहास सुरक्षित रहेगा।"
        defaultReason="Wrong amount / Cheque bounced"
        minLength={3}
        tone="danger"
        confirmLabelEn="Reverse Receipt"
        confirmLabelHinglish="रसीद रिवर्स करें"
        onConfirm={(reason) => {
          if (reverseReceiptTarget && onReversePayment) {
            onReversePayment(reverseReceiptTarget, reason);
          }
          setReverseReceiptTarget(null);
        }}
        onCancel={() => setReverseReceiptTarget(null)}
      />
      <InlineReasonModal
        open={Boolean(bounceChequeTarget)}
        lang={lang}
        testId="collections-cheque-bounce-modal"
        titleEn={`Record Cheque Bounce (${bounceChequeTarget?.receiptNumber ?? ''})`}
        titleHinglish={`चेक बाउंस दर्ज करें (${bounceChequeTarget?.receiptNumber ?? ''})`}
        defaultReason="Insufficient funds"
        minLength={3}
        tone="danger"
        numericField={{
          labelEn: 'Bank bounce charges to debit party (INR, 0 if none)',
          labelHinglish: 'बैंक बाउंस चार्ज (₹, यदि न हो तो 0)',
          defaultValue: 250,
          min: 0
        }}
        confirmLabelEn="Mark Cheque Bounced"
        confirmLabelHinglish="चेक बाउंस सेव करें"
        onConfirm={(reason, charges) => {
          if (bounceChequeTarget && onMarkChequeBounced) {
            onMarkChequeBounced(bounceChequeTarget, reason, charges ?? 0);
          }
          setBounceChequeTarget(null);
        }}
        onCancel={() => setBounceChequeTarget(null)}
      />
    </div>
  );
};
