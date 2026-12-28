import React, { useEffect, useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import { AlertTriangle, CheckCircle2, Coins, Lock, MessageCircle, Plus, Receipt } from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  ExpenseCategory,
  JournalEntry,
  RetailCashDenomination,
  RetailDayCloseRecord,
  RetailQuickExpense,
  UserProfile
} from '../../types/domain';
import {
  buildEmptyDenominations,
  buildOwnerWhatsAppDaySummary,
  calculateExpectedDrawerCash,
  compareUpiAndCardWithPos,
  computeDenominationTotal,
  createRetailQuickExpense,
  lockRetailDayClose
} from '../../lib/retailDayCloseEngine';
import { rText } from '../../lib/retailFlowConfig';
import { toFriendlyOneSentenceError } from '../../lib/friendlyErrorEngine';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { clearRetailDayCloseCrashDraft, loadRetailDayCloseCrashDraft, saveRetailDayCloseCrashDraft } from '../../lib/retailHardeningEngine';
import { recordAndQueueRetailAudit } from '../../lib/retailAuditSyncEngine';
import { loadRetailLocalState } from '../../lib/retailOfflineStore';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  outletId: string;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

const DAY_CLOSE_PREFIX = 'distflow_retail_dayclose_v56_';

interface StoredDayCloseState {
  records: RetailDayCloseRecord[];
  expenses: RetailQuickExpense[];
}

function loadDayCloseState(tenantId: string): StoredDayCloseState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${DAY_CLOSE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredDayCloseState>;
        return {
          records: Array.isArray(parsed.records) ? parsed.records : [],
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : []
        };
      }
    }
  } catch {
    // ignore
  }
  return { records: [], expenses: [] };
}

export const RetailDayClosePanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  outletId,
  onPostSharedJournal,
  onNotify
}) => {
  const [state, setState] = useState<StoredDayCloseState>(() => loadDayCloseState(user.tenantId));
  const computeTodayPosSums = (targetDate: string) => {
    const posState = loadRetailLocalState(user.tenantId, outletId, user.displayName);
    const activeBills = posState.bills.filter(
      (b) => b.status !== 'VOIDED' && b.billDate === targetDate && b.outletId === outletId
    );
    let cashSum = 0;
    let upiSum = 0;
    let cardSum = 0;
    for (const b of activeBills) {
      if (b.isCreditSale || b.paymentMode === 'CHEQUE') continue;
      if (typeof b.splitCashINR === 'number' && b.splitCashINR > 0 && typeof b.splitUpiINR === 'number') {
        cashSum += b.splitCashINR;
        upiSum += b.splitUpiINR;
      } else if (b.paymentMode === 'CASH') {
        cashSum += b.grandTotal;
      } else if (b.paymentMode === 'UPI') {
        upiSum += b.grandTotal;
      } else if (b.paymentMode === 'BANK_TRANSFER') {
        cardSum += b.grandTotal;
      }
    }
    const billById = new Map(posState.bills.map((b) => [b.id, b]));
    const cashRefunds = posState.creditNotes
      .filter((cn) => cn.outletId === outletId && cn.date === targetDate && cn.kind === 'RETURN')
      .reduce((s, cn) => {
        const orig = billById.get(cn.originalBillId);
        return !orig?.isCreditSale && orig?.paymentMode === 'CASH' ? s + cn.totalCreditINR : s;
      }, 0);
    return {
      cashSum: Math.max(0, Math.round((cashSum - cashRefunds) * 100) / 100),
      upiSum: Math.round(upiSum * 100) / 100,
      cardSum: Math.round(cardSum * 100) / 100,
      billCount: activeBills.length
    };
  };

  const [closeDate, setCloseDate] = useState(getIstDateIso());
  const initialPos = useMemo(() => computeTodayPosSums(getIstDateIso()), [user.tenantId, outletId, user.displayName]);
  const [openingFloat, setOpeningFloat] = useState(2000);
  const [cashSales, setCashSales] = useState(initialPos.cashSum);
  const [cashCollections, setCashCollections] = useState(0);
  const [supplierCashPay, setSupplierCashPay] = useState(0);
  const [drawings, setDrawings] = useState(0);
  const [deposits, setDeposits] = useState(0);
  const [deliveryCash, setDeliveryCash] = useState(0);

  const [posUpi, setPosUpi] = useState(initialPos.upiSum);
  const [soundboxUpi, setSoundboxUpi] = useState(initialPos.upiSum);
  const [posCard, setPosCard] = useState(initialPos.cardSum);
  const [edcCard, setEdcCard] = useState(initialPos.cardSum);

  const [denoms, setDenoms] = useState<RetailCashDenomination[]>(() => buildEmptyDenominations());
  const [varianceReason, setVarianceReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [crashDraft, setCrashDraft] = useState(() => loadRetailDayCloseCrashDraft(user.tenantId));

  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState(150);
  const [expCat, setExpCat] = useState<ExpenseCategory>('UTILITIES');

  const persist = (next: StoredDayCloseState) => {
    setState(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${DAY_CLOSE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const todayCashExpenses = useMemo(
    () => state.expenses.filter((e) => e.date === closeDate && e.mode === 'CASH').reduce((s, e) => s + e.amountINR, 0),
    [state.expenses, closeDate]
  );

  const expectedCash = useMemo(
    () =>
      calculateExpectedDrawerCash({
        openingFloatINR: openingFloat,
        cashSalesINR: cashSales,
        cashCollectionsINR: cashCollections,
        cashExpensesINR: todayCashExpenses,
        supplierCashPaymentsINR: supplierCashPay,
        ownerDrawingsINR: drawings,
        bankDepositsINR: deposits,
        cashWithDeliveryBoysINR: deliveryCash
      }),
    [openingFloat, cashSales, cashCollections, todayCashExpenses, supplierCashPay, drawings, deposits, deliveryCash]
  );

  const countedCash = useMemo(() => computeDenominationTotal(denoms), [denoms]);

  useEffect(() => {
    if (countedCash > 0 || varianceReason.trim().length > 0) {
      saveRetailDayCloseCrashDraft(user.tenantId, {
        outletId, closeDate, openingFloat, cashSales, cashCollections, supplierCashPay,
        drawings, deposits, deliveryCash, posUpi, soundboxUpi, posCard, edcCard,
        denominations: denoms, varianceReason, savedAtIst: getIstDateTimeIso()
      });
    }
  }, [countedCash, varianceReason, outletId, closeDate, openingFloat, cashSales, cashCollections, supplierCashPay, drawings, deposits, deliveryCash, posUpi, soundboxUpi, posCard, edcCard, denoms, user.tenantId]);
  const cashVariance = Math.round((countedCash - expectedCash) * 100) / 100;
  const digitalCmp = useMemo(
    () => compareUpiAndCardWithPos({ posUpiTotalINR: posUpi, soundboxUpiTotalINR: soundboxUpi, posCardTotalINR: posCard, edcSlipCardTotalINR: edcCard }),
    [posUpi, soundboxUpi, posCard, edcCard]
  );

  const handleAddQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = createRetailQuickExpense({
      outletId, category: expCat, description: expDesc, amountINR: expAmt, mode: 'CASH', recordedBy: user.displayName, dateIso: closeDate
    });
    if (!res.ok) { setErrorMsg(toFriendlyOneSentenceError(res.error, lang).text); return; }
    persist({ ...state, expenses: [res.expense, ...state.expenses] });
    onPostSharedJournal?.(res.journalEntry);
    setExpDesc('');
    onNotify(rText(lang, `Added cash expense ${formatINR(res.expense.amountINR)}.`, `नकद खर्च ${formatINR(res.expense.amountINR)} दर्ज हुआ।`));
  };

  const handleLockDay = () => {
    setErrorMsg(null);
    const res = lockRetailDayClose({
      outletId, tillId: 'till-01', dateIso: closeDate, openingFloatINR: openingFloat, cashSalesINR: cashSales,
      cashCollectionsINR: cashCollections, cashExpensesINR: todayCashExpenses, supplierCashPaymentsINR: supplierCashPay,
      ownerDrawingsINR: drawings, bankDepositsINR: deposits, cashWithDeliveryBoysINR: deliveryCash,
      denominations: denoms, varianceReason, posUpiTotalINR: posUpi, soundboxUpiTotalINR: soundboxUpi,
      posCardTotalINR: posCard, edcSlipCardTotalINR: edcCard, actorUid: user.uid, actorName: user.displayName,
      actorRole: user.role, existingLockedDates: state.records.map((r) => `${r.outletId}_${r.date}`)
    });
    if (!res.ok) { setErrorMsg(toFriendlyOneSentenceError(res.error, lang).text); return; }
    persist({ ...state, records: [res.record, ...state.records] });
    clearRetailDayCloseCrashDraft(user.tenantId);
    recordAndQueueRetailAudit({
      tenantId: user.tenantId, outletId, tillId: 'till-01',
      action: 'RETAIL_TILL_CLOSE', entityType: 'retail_day_close', entityId: res.record.id,
      actorUid: user.uid, actorName: user.displayName, actorRole: user.role,
      reason: varianceReason.trim() || `Locked Day Close ${res.record.date}`,
      amountINR: res.record.countedCashINR
    });
    if (res.record.cashVarianceINR !== 0 && varianceReason.trim().length >= 5) {
      recordAndQueueRetailAudit({
        tenantId: user.tenantId, outletId, tillId: 'till-01',
        action: 'RETAIL_EXCEPTION', entityType: 'retail_day_close', entityId: res.record.id,
        actorUid: user.uid, actorName: user.displayName, actorRole: user.role,
        reason: varianceReason.trim(), amountINR: Math.abs(res.record.cashVarianceINR)
      });
    }
    setCrashDraft(null);
    setVarianceReason('');
    onNotify(rText(lang, `Day Close ${res.record.date} locked cleanly!`, `${res.record.date} का Day Close लॉक हो गया!`));
  };

  const latestRecord = state.records[0] ?? null;
  const waSummary = latestRecord
    ? buildOwnerWhatsAppDaySummary({ record: latestRecord, shopName: companySettings.legalName, ownerPhone: companySettings.phone, lang })
    : null;

  return (
    <div data-testid="retail-day-close-panel" className="space-y-4">
      {crashDraft && (
        <div data-testid="retail-dayclose-crash-recovery-banner" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950">
          <span>{rText(lang, `Recovered half-finished Day Close (${crashDraft.closeDate}) from before reload.`, `अधूरा Day Close मिला (${crashDraft.closeDate}) — वापस लाएँ?`)}</span>
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="restore-crash-dayclose-btn"
              onClick={() => {
                setCloseDate(crashDraft.closeDate); setOpeningFloat(crashDraft.openingFloat); setCashSales(crashDraft.cashSales);
                setCashCollections(crashDraft.cashCollections); setSupplierCashPay(crashDraft.supplierCashPay); setDrawings(crashDraft.drawings);
                setDeposits(crashDraft.deposits); setDeliveryCash(crashDraft.deliveryCash); setPosUpi(crashDraft.posUpi);
                setSoundboxUpi(crashDraft.soundboxUpi); setPosCard(crashDraft.posCard); setEdcCard(crashDraft.edcCard);
                setDenoms(crashDraft.denominations); setVarianceReason(crashDraft.varianceReason); setCrashDraft(null);
              }}
              className="min-h-[40px] rounded-xl bg-amber-700 px-3 py-1.5 font-extrabold text-white"
            >
              {rText(lang, 'Restore Day Close', 'Day Close वापस लाएँ')}
            </button>
            <button type="button" onClick={() => { clearRetailDayCloseCrashDraft(user.tenantId); setCrashDraft(null); }} className="min-h-[40px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-950">
              {tUi(lang, 'ui_discard_d94b')}
            </button>
          </div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'RetailFlow Day Close & Expected Cash', 'दुकान Day Close और अपेक्षित कैश')}
              </h3>
              <input type="date" value={closeDate} onChange={(e) => setCloseDate(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs font-bold" />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([
                ['Opening Float (+)', openingFloat, setOpeningFloat],
                ['Cash Sales (+)', cashSales, setCashSales],
                ['Cash Collections (+)', cashCollections, setCashCollections],
                ['Supplier Cash (−)', supplierCashPay, setSupplierCashPay],
                ['Owner Drawings (−)', drawings, setDrawings],
                ['Bank Deposits (−)', deposits, setDeposits],
                ['With Delivery Boys (−)', deliveryCash, setDeliveryCash]
              ] as Array<[string, number, (v: number) => void]>).map(([lbl, val, setter]) => (
                <label key={lbl} className="text-[10px] font-bold text-slate-600">
                  {lbl}
                  <input type="number" min={0} value={val} onChange={(e) => setter(Number(e.target.value) || 0)} className="mt-0.5 min-h-[40px] w-full rounded-xl border border-slate-300 px-2.5 text-sm font-bold text-slate-900" />
                </label>
              ))}
              <div className="rounded-xl bg-amber-50 p-2 border border-amber-200">
                <p className="text-[10px] font-bold text-amber-800">{tUi(lang, 'ui_quick_expenses_5815')}</p>
                <p className="mt-1 text-sm font-extrabold text-amber-950">{formatINR(todayCashExpenses)}</p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
              <div className="space-y-1.5">
                <p className="font-extrabold text-indigo-950">{tUi(lang, 'ui_upi_soundbox_vs_pos_b8f6')}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" value={posUpi} onChange={(e) => setPosUpi(Number(e.target.value) || 0)} placeholder="POS UPI" className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                  <input type="number" data-testid="dayclose-soundbox-upi" value={soundboxUpi} onChange={(e) => setSoundboxUpi(Number(e.target.value) || 0)} placeholder="Soundbox" className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                </div>
                <p className={`text-[11px] font-bold ${digitalCmp.upiMatched ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {digitalCmp.upiMatched ? '✓ UPI Matches Soundbox' : `Variance: ${formatINR(digitalCmp.upiVarianceINR)}`}
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-extrabold text-indigo-950">{tUi(lang, 'ui_card_edc_slip_vs_pos_498f')}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" value={posCard} onChange={(e) => setPosCard(Number(e.target.value) || 0)} placeholder="POS Card" className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                  <input type="number" data-testid="dayclose-edc-card" value={edcCard} onChange={(e) => setEdcCard(Number(e.target.value) || 0)} placeholder="EDC Slip" className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold" />
                </div>
                <p className={`text-[11px] font-bold ${digitalCmp.cardMatched ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {digitalCmp.cardMatched ? '✓ Card Matches EDC Slip' : `Variance: ${formatINR(digitalCmp.cardVarianceINR)}`}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleAddQuickExpense} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5 text-xs">
            <h4 className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <Receipt className="h-4 w-4 text-amber-600" />
              <span>{rText(lang, 'Quick Shop Cash Expense', 'त्वरित नकद खर्च जोड़ें')}</span>
            </h4>
            <div className="grid gap-2 sm:grid-cols-4">
              <select value={expCat} onChange={(e) => setExpCat(e.target.value as ExpenseCategory)} className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs font-bold">
                <option value="UTILITIES">{tUi(lang, 'ui_tea_electricity_682f')}</option>
                <option value="LOADING_HANDLING">{tUi(lang, 'ui_hamali_loading_695e')}</option>
                <option value="FUEL_FREIGHT">{tUi(lang, 'ui_delivery_fuel_55fe')}</option>
                <option value="MISC_ADMIN">{tUi(lang, 'ui_misc_shop_expense_5620')}</option>
              </select>
              <input type="text" data-testid="dayclose-exp-desc" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Description" className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm" />
              <input type="number" min={1} value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value) || 0)} className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm font-bold" />
              <button type="submit" data-testid="dayclose-add-exp-btn" className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 font-bold text-white">
                <Plus className="h-4 w-4" /> {tUi(lang, 'ui_add_ec21')}
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3 text-xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-emerald-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Cash Drawer Denomination Count', 'नोट और सिक्के गिनती')}
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {denoms.map((d, idx) => (
              <label key={d.denomination} className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-[11px] font-bold text-slate-700">
                ₹{d.denomination} ×
                <input
                  type="number"
                  min={0}
                  data-testid={`denom-input-${d.denomination}`}
                  value={d.count}
                  onChange={(e) => setDenoms((p) => p.map((x, i) => (i === idx ? { ...x, count: Math.max(0, Number(e.target.value) || 0) } : x)))}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-sm font-bold"
                />
              </label>
            ))}
          </div>

          <div className="rounded-xl bg-slate-900 p-3 text-white space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">{tUi(lang, 'ui_expected_cash_f95c')}</span>
              <span data-testid="dayclose-expected-cash" className="font-extrabold">{formatINR(expectedCash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-300">{tUi(lang, 'ui_counted_cash_00a7')}</span>
              <span data-testid="dayclose-counted-cash" className="font-extrabold text-emerald-300">{formatINR(countedCash)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-700 pt-1 text-sm font-extrabold">
              <span>{tUi(lang, 'ui_variance_700b')}</span>
              <span className={cashVariance === 0 ? 'text-emerald-300' : 'text-amber-300'}>{formatINR(cashVariance)}</span>
            </div>
          </div>

          {cashVariance !== 0 && (
            <input type="text" data-testid="dayclose-variance-reason" value={varianceReason} onChange={(e) => setVarianceReason(e.target.value)} placeholder={rText(lang, 'Mandatory variance reason (>= 5 chars)...', 'अंतर का कारण लिखें (ज़रूरी)...')} className="min-h-[44px] w-full rounded-xl border-2 border-amber-300 px-3 py-2 text-sm" />
          )}

          {errorMsg && (
            <p role="alert" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 font-bold text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </p>
          )}

          <button type="button" data-testid="dayclose-lock-btn" onClick={handleLockDay} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-700">
            <Lock className="h-4 w-4" />
            <span>{rText(lang, 'Owner Self-Approve & Lock Day', 'Day Close लॉक करें')}</span>
          </button>

          {waSummary && (
            <a data-testid="dayclose-wa-owner-btn" href={waSummary.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-950">
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              <span>{rText(lang, 'Send WhatsApp Day Summary to Owner', 'मालिक को WhatsApp सारांश भेजें')}</span>
            </a>
          )}
        </div>
      </div>

      {state.records.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs space-y-2">
          <p className="font-extrabold text-slate-900">Locked Day Close History ({state.records.length})</p>
          {state.records.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {r.date} • Counted {formatINR(r.countedCashINR)} (Var {formatINR(r.cashVarianceINR)})
              </span>
              <span className="text-[11px] text-slate-500">Locked by {r.approvedByName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
