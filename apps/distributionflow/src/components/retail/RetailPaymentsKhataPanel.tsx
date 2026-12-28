import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Trash2,
  Wallet
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  JournalEntry,
  RetailKhataBillItem,
  RetailKhataCustomer,
  RetailKhataLedgerEntry,
  RetailPaymentRecord,
  RetailTenderLine,
  RetailTenderMode,
  UserProfile
} from '../../types/domain';
import {
  allocateRetailKhataPayment,
  buildKhataWhatsAppReminder,
  buildRetailUpiLinks,
  buildWhoToCallTodayList,
  validateAndBuildSplitTenderPayment
} from '../../lib/retailPaymentsEngine';
import { rText } from '../../lib/retailFlowConfig';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { formatINR } from '../../lib/indianFormat';
import { generateDocumentId } from '../../lib/idGenerator';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  outletId: string;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

type PaySubTab = 'SPLIT_TENDER' | 'KHATA' | 'CALL_TODAY';

const KHATA_STORAGE_PREFIX = 'distflow_retail_khata_v53_';

interface StoredKhataState {
  customers: RetailKhataCustomer[];
  openBillsByCustomer: Record<string, RetailKhataBillItem[]>;
  ledgerEntries: RetailKhataLedgerEntry[];
  payments: RetailPaymentRecord[];
}

function loadKhataState(tenantId: string): StoredKhataState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${KHATA_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredKhataState>;
        if (Array.isArray(parsed.customers)) {
          return {
            customers: parsed.customers,
            openBillsByCustomer: parsed.openBillsByCustomer ?? {},
            ledgerEntries: Array.isArray(parsed.ledgerEntries) ? parsed.ledgerEntries : [],
            payments: Array.isArray(parsed.payments) ? parsed.payments : []
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  const isDemoOrTestTenant = /demo|practice|test|^t-/i.test(tenantId || '');
  if (!isDemoOrTestTenant) {
    return { customers: [], openBillsByCustomer: {}, ledgerEntries: [], payments: [] };
  }
  const today = getIstDateIso();
  const sampleCust: RetailKhataCustomer = {
    id: 'kh-9845099999',
    mobile: '9845099999',
    name: 'Suresh Verma (Monthly Account)',
    accountType: 'MONTHLY_PAY_LATER',
    billingDayOfMonth: 5,
    creditLimitINR: 5000,
    currentBalanceINR: 1850,
    unallocatedAdvanceINR: 0,
    oldestUnpaidDueDate: addDaysIst(today, -12),
    active: true,
    createdAt: getIstDateTimeIso()
  };
  return {
    customers: [sampleCust],
    openBillsByCustomer: {
      [sampleCust.id]: [
        {
          billId: 'rb-old-1',
          billNumber: 'RF-T1-00011',
          date: addDaysIst(today, -20),
          dueDate: addDaysIst(today, -12),
          originalAmountINR: 1000,
          paidAmountINR: 0,
          balanceDueINR: 1000,
          status: 'UNPAID'
        },
        {
          billId: 'rb-old-2',
          billNumber: 'RF-T1-00018',
          date: addDaysIst(today, -5),
          dueDate: addDaysIst(today, 5),
          originalAmountINR: 850,
          paidAmountINR: 0,
          balanceDueINR: 850,
          status: 'UNPAID'
        }
      ]
    },
    ledgerEntries: [],
    payments: []
  };
}

export const RetailPaymentsKhataPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  outletId,
  onPostSharedJournal,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<PaySubTab>('SPLIT_TENDER');
  const [state, setState] = useState<StoredKhataState>(() => loadKhataState(user.tenantId));

  // Split Tender Builder state
  const [billAmount, setBillAmount] = useState<number>(500);
  const [tenders, setTenders] = useState<RetailTenderLine[]>([
    { id: 't-1', mode: 'CASH', amountINR: 300, cashTenderedINR: 300 },
    { id: 't-2', mode: 'UPI', amountINR: 200, upiType: 'BILL_QR', upiCashierConfirmed: true, bankMatchStatus: 'UNCONFIRMED' }
  ]);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [selectedKhataId, setSelectedKhataId] = useState<string>(state.customers[0]?.id ?? '');

  // Khata Part-Payment / Settlement Discount / Write-Off form state
  const [khPayAmount, setKhPayAmount] = useState<number>(500);
  const [khPayMode, setKhPayMode] = useState<RetailTenderMode>('UPI');
  const [khDiscAmount, setKhDiscAmount] = useState<number>(0);
  const [khWriteOffAmount, setKhWriteOffAmount] = useState<number>(0);
  const [khExceptionNote, setKhExceptionNote] = useState<string>('');
  const [khError, setKhError] = useState<string | null>(null);

  const persist = (next: StoredKhataState) => {
    setState(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${KHATA_STORAGE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const shopUpi = buildRetailUpiLinks({
    upiId: companySettings.upiId || 'shop@upi',
    shopName: companySettings.legalName
  });
  const billUpi = buildRetailUpiLinks({
    upiId: companySettings.upiId || 'shop@upi',
    shopName: companySettings.legalName,
    amountINR: billAmount,
    billNumber: `RF-PAY-${String(state.payments.length + 1).padStart(4, '0')}`
  });

  const whoToCall = useMemo(
    () =>
      buildWhoToCallTodayList({
        customers: state.customers,
        shopName: companySettings.legalName,
        upiId: companySettings.upiId,
        lang
      }),
    [state.customers, companySettings.legalName, companySettings.upiId, lang]
  );

  const activeKhataCustomer = state.customers.find((c) => c.id === selectedKhataId) ?? state.customers[0] ?? null;

  const handleRecordSplitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setSplitError(null);
    const res = validateAndBuildSplitTenderPayment({
      outletId,
      tillId: 'till-01',
      totalBillAmountINR: billAmount,
      tenders,
      customerName: activeKhataCustomer?.name || 'Walk-In Customer',
      customerMobile: activeKhataCustomer?.mobile,
      khataCustomer: activeKhataCustomer,
      cashierUid: user.uid,
      cashierName: user.displayName
    });
    if (!res.ok) {
      setSplitError(res.error);
      return;
    }

    let nextCustomers = state.customers;
    if (res.khataCreditAddedINR > 0 && activeKhataCustomer) {
      nextCustomers = state.customers.map((c) =>
        c.id === activeKhataCustomer.id
          ? { ...c, currentBalanceINR: c.currentBalanceINR + res.khataCreditAddedINR }
          : c
      );
    }

    persist({
      ...state,
      customers: nextCustomers,
      payments: [res.paymentRecord, ...state.payments]
    });
    onPostSharedJournal?.(res.journalEntry);
    onNotify(
      rText(
        lang,
        `Recorded Split Payment ${formatINR(res.paymentRecord.totalBillAmountINR)} (Change ${formatINR(res.cashChangeReturnedINR)}). Posted to shared ledger.`,
        `Split Payment ${formatINR(res.paymentRecord.totalBillAmountINR)} दर्ज हुआ और साझा खाते में पोस्ट हुआ।`
      )
    );
  };

  const handleRecordKhataAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKhataCustomer) return;
    setKhError(null);
    const bills = state.openBillsByCustomer[activeKhataCustomer.id] ?? [];
    const res = allocateRetailKhataPayment({
      customer: activeKhataCustomer,
      openBills: bills,
      paymentAmountINR: khPayAmount,
      paymentMode: khPayMode,
      settlementDiscountINR: khDiscAmount,
      writeOffAmountINR: khWriteOffAmount,
      exceptionNote: khExceptionNote,
      recordedBy: user.displayName
    });
    if (!res.ok) {
      setKhError(res.error);
      return;
    }
    persist({
      ...state,
      customers: state.customers.map((c) => (c.id === res.updatedCustomer.id ? res.updatedCustomer : c)),
      openBillsByCustomer: {
        ...state.openBillsByCustomer,
        [activeKhataCustomer.id]: res.updatedBills
      },
      ledgerEntries: [res.ledgerEntry, ...state.ledgerEntries]
    });
    onPostSharedJournal?.(res.journalEntry);
    setKhDiscAmount(0);
    setKhWriteOffAmount(0);
    setKhExceptionNote('');
    onNotify(
      rText(
        lang,
        `Allocated to ${res.allocatedBillIds.length} oldest bill(s)${res.unallocatedAmountINR > 0 ? ` + ${formatINR(res.unallocatedAmountINR)} advance` : ''}.`,
        `${res.allocatedBillIds.length} पुराने बिल पर भुगतान मिलान हुआ।`
      )
    );
  };

  return (
    <div data-testid="retail-payments-khata-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['SPLIT_TENDER', rText(lang, 'Split Tender & UPI QR', 'Split Payment व UPI QR'), CreditCard],
          ['KHATA', `${rText(lang, 'Customer Khata & Pay-Later', 'ग्राहक खाता व मासिक उधार')} (${state.customers.length})`, BookOpen],
          ['CALL_TODAY', `${rText(lang, 'Who to Call Today', 'आज किसे कॉल करें')} (${whoToCall.length})`, Phone]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`payments-subtab-${id}`}
            onClick={() => setSubTab(id)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              subTab === id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: SPLIT TENDER + FREE HOSTED UPI PAY PAGE */}
      {subTab === 'SPLIT_TENDER' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <form onSubmit={handleRecordSplitPayment} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Split Tender Payment Builder', 'Split Tender भुगतान (Cash + UPI + Card + खाता)')}
              </h3>
              <button
                type="button"
                data-testid="add-tender-line-btn"
                onClick={() =>
                  setTenders((p) => [
                    ...p,
                    { id: generateDocumentId('tnd'), mode: 'CARD', amountINR: 100, cardApprovalCode: 'APP123', cardLast4Digits: '4242' }
                  ])
                }
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800"
              >
                <Plus className="h-3.5 w-3.5" /> {tUi(lang, 'ui_add_tender_41cf')}
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_bill_total_4d0b')}</label>
                <input
                  type="number"
                  min={1}
                  data-testid="split-bill-total-input"
                  value={billAmount}
                  onChange={(e) => setBillAmount(Number(e.target.value) || 0)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">{rText(lang, 'Khata Customer (if Khata used)', 'खाता ग्राहक चुनें')}</label>
                <select
                  value={selectedKhataId}
                  onChange={(e) => setSelectedKhataId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({formatINR(c.currentBalanceINR)})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              {tenders.map((t, idx) => (
                <div key={t.id} data-testid={`tender-line-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={t.mode}
                      onChange={(e) => {
                        const mode = e.target.value as RetailTenderMode;
                        setTenders((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, mode, bankMatchStatus: mode === 'UPI' ? 'UNCONFIRMED' : undefined } : x))
                        );
                      }}
                      className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="CASH">{tUi(lang, 'ui_cash_with_change_c25d')}</option>
                      <option value="UPI">{tUi(lang, 'ui_upi_unconfirmed_until_bank_match_31c5')}</option>
                      <option value="CARD">{tUi(lang, 'ui_card_shop_edc_last_4_only_e523')}</option>
                      <option value="WALLET">{tUi(lang, 'ui_wallet_156e')}</option>
                      <option value="VOUCHER">{tUi(lang, 'ui_voucher_store_credit_3a43')}</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="ADVANCE">{tUi(lang, 'ui_advance_booking_1082')}</option>
                      <option value="KHATA">{rText(lang, 'Customer Credit (Khata)', 'ग्राहक उधार (खाता)')}</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={t.amountINR}
                      onChange={(e) =>
                        setTenders((prev) => prev.map((x, i) => (i === idx ? { ...x, amountINR: Number(e.target.value) || 0 } : x)))
                      }
                      className="min-h-[40px] w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm font-bold"
                    />
                    {tenders.length > 1 && (
                      <button type="button" onClick={() => setTenders((p) => p.filter((_, i) => i !== idx))} className="ml-auto flex h-10 w-10 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {t.mode === 'CARD' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Approval Code"
                        value={t.cardApprovalCode ?? ''}
                        onChange={(e) =>
                          setTenders((prev) => prev.map((x, i) => (i === idx ? { ...x, cardApprovalCode: e.target.value } : x)))
                        }
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                      />
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="Last 4 digits ONLY"
                        value={t.cardLast4Digits ?? ''}
                        onChange={(e) =>
                          setTenders((prev) => prev.map((x, i) => (i === idx ? { ...x, cardLast4Digits: e.target.value.replace(/\D/g, '').slice(0, 4) } : x)))
                        }
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
                      />
                    </div>
                  )}

                  {t.mode === 'UPI' && (
                    <p className="text-[11px] font-semibold text-amber-800">
                      {rText(lang, 'Cashier taps Received → marked UNCONFIRMED until matched with bank statement.', 'कैशियर Received दबाएँ — बैंक मिलान होने तक UNCONFIRMED रहेगा।')}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {splitError && (
              <p role="alert" data-testid="split-tender-error" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{splitError}</span>
              </p>
            )}

            <button
              type="submit"
              data-testid="record-split-payment-btn"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{rText(lang, 'Confirm Received & Post to Shared Ledger', 'भुगतान कन्फर्म करें और खाते में पोस्ट करें')}</span>
            </button>
          </form>

          {/* Free UPI QR & Hosted Pay Page Card */}
          <div data-testid="retail-upi-qr-card" className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-5">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-700" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Free Shop UPI QR & Bill Pay Link', 'मुफ़्त UPI QR और पेमेंट लिंक')}
              </h3>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-3 space-y-1.5">
              <p className="font-bold text-emerald-950">Bill-Amount QR ({formatINR(billAmount)})</p>
              <a
                data-testid="retail-bill-upi-link"
                href={billUpi.upiUri}
                className="block truncate font-mono text-[11px] text-indigo-700 underline"
              >
                {billUpi.upiUri}
              </a>
              <a
                data-testid="retail-hosted-pay-page-link"
                href={billUpi.hostedPayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white"
              >
                <Wallet className="h-4 w-4" />
                <span>{tUi(lang, 'ui_open_free_hosted_pay_html_page_9740')}</span>
              </a>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 space-y-1">
              <p className="font-bold text-slate-800">{tUi(lang, 'ui_static_shop_qr_any_amount_81f4')}</p>
              <p className="truncate font-mono text-[10px] text-slate-600">{shopUpi.hostedPayUrl}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KHATA & MONTHLY PAY-LATER ALLOCATION */}
      {subTab === 'KHATA' && activeKhataCustomer && (
        <div data-testid="retail-khata-section" className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {state.customers.map((c) => {
              const rem = buildKhataWhatsAppReminder({ customer: c, shopName: companySettings.legalName, upiId: companySettings.upiId, lang });
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedKhataId(c.id)}
                  className={`cursor-pointer rounded-2xl border-2 bg-white p-4 text-xs shadow-sm space-y-2 ${
                    activeKhataCustomer.id === c.id ? 'border-indigo-600' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {c.mobile} • {c.accountType === 'MONTHLY_PAY_LATER' ? `Monthly Pay-Later (Day ${c.billingDayOfMonth ?? 1})` : rText(lang, 'Standard Khata', 'सामान्य खाता')}
                      </p>
                    </div>
                    <span className="font-extrabold text-rose-700">{formatINR(c.currentBalanceINR)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>Limit: {formatINR(c.creditLimitINR)}</span>
                    <span>Advance: {formatINR(c.unallocatedAdvanceINR)}</span>
                  </div>
                  <a
                    href={rem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{rText(lang, 'WhatsApp Reminder', 'WhatsApp रिमाइंडर')}</span>
                  </a>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleRecordKhataAllocation} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-7">
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, `Part Payment (Oldest Bills FIFO), Discount or Write-Off — ${activeKhataCustomer.name}`, `${activeKhataCustomer.name} — भुगतान व बिल मिलान (FIFO)`)}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_payment_c459')}</label>
                <input type="number" min={0} data-testid="khata-pay-amount-input" value={khPayAmount} onChange={(e) => setKhPayAmount(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base font-bold" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_mode_650b')}</label>
                <select value={khPayMode} onChange={(e) => setKhPayMode(e.target.value as RetailTenderMode)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_settlement_discount_d4c3')}</label>
                <input type="number" min={0} value={khDiscAmount} onChange={(e) => setKhDiscAmount(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base" />
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_write_off_exception_note_required_87f9')}</label>
                <input type="number" min={0} value={khWriteOffAmount} onChange={(e) => setKhWriteOffAmount(Number(e.target.value) || 0)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">{tUi(lang, 'ui_exception_note_da69')}</label>
                <input type="text" data-testid="khata-exception-note-input" value={khExceptionNote} onChange={(e) => setKhExceptionNote(e.target.value)} placeholder="Mandatory for discount / write-off" className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base" />
              </div>
            </div>
            {khError && <p className="text-xs font-bold text-rose-700">{khError}</p>}
            <button type="submit" data-testid="khata-allocate-submit-btn" className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white">
              <IndianRupee className="h-4 w-4" />
              <span>{rText(lang, 'Allocate to Oldest Bills & Post Ledger', 'पुराने बिलों में मिलान करें')}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: WHO TO CALL TODAY */}
      {subTab === 'CALL_TODAY' && (
        <div data-testid="retail-who-to-call-list" className="space-y-3">
          {whoToCall.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              {rText(lang, 'No overdue khata calls pending today!', 'आज कोई बकाया कॉल पेंडिंग नहीं है!')}
            </p>
          ) : (
            whoToCall.map((item) => (
              <div key={item.customerId} data-testid={`call-today-row-${item.customerId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${item.priority === 'HIGH' ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900'}`}>
                      {item.priority}
                    </span>
                    <p className="font-extrabold text-slate-900">{item.name}</p>
                  </div>
                  <p className="text-[11px] text-slate-600">{lang === 'hinglish' || lang === 'hi' ? item.reasonHinglish : item.reasonEn}</p>
                </div>
                <div className="flex gap-2">
                  <a href={item.callHref} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white">
                    <Phone className="h-4 w-4" /> {tUi(lang, 'ui_call_c375')}
                  </a>
                  <a href={item.whatsappHref} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white">
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
