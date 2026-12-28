import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, IndianRupee, Lock, ShieldAlert, Smartphone, Wallet
} from 'lucide-react';
import {
  AppLanguage,
  DayCloseRecord,
  ExceptionRecord,
  GSTInvoice,
  OperatingExpense,
  PaymentReceipt,
  UserProfile
} from '../types/domain';
import {
  buildDayCloseRecord,
  computeDayCloseSummary,
  isDateLockedByDayClose
} from '../lib/dayCloseEngine';
import { formatINR } from '../lib/indianFormat';
import { subMoney } from '../lib/moneyMath';
import { isOwnerLevelRole } from '../lib/rbac';
import { NumericInput } from './NumericInput';
import { getIstDateIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  expenses: OperatingExpense[];
  exceptions: ExceptionRecord[];
  dayCloses: DayCloseRecord[];
  onLockDayClose: (record: DayCloseRecord) => void;
  onGoToExceptions?: () => void;
  onNotify: (msg: string) => void;
}

export const DayClosePanel: React.FC<Props> = ({
  user,
  lang: _lang = 'en',
  invoices,
  payments,
  expenses,
  exceptions,
  dayCloses,
  onLockDayClose,
  onGoToExceptions,
  onNotify
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => getIstDateIso());
  const summary = computeDayCloseSummary({
    date: selectedDate,
    invoices,
    payments,
    expenses,
    exceptions
  });
  const lockedRecord = isDateLockedByDayClose(dayCloses, selectedDate);
  const [cashInHand, setCashInHand] = useState<number>(Math.max(0, summary.systemCashINR));
  const [ownerNote, setOwnerNote] = useState<string>('');

  useEffect(() => {
    setCashInHand(Math.max(0, summary.systemCashINR));
  }, [selectedDate, summary.systemCashINR]);

  const canLock = isOwnerLevelRole(user.role) || user.role === 'accountant';
  const cashVariance = subMoney(cashInHand, summary.systemCashINR);

  const handleLock = () => {
    if (!canLock || lockedRecord) return;
    const rec = buildDayCloseRecord({
      summary,
      cashInHandINR: cashInHand,
      ownerNote,
      user
    });
    onLockDayClose(rec);
    setOwnerNote('');
    onNotify(`Locked Day Close for ${rec.date} (Cash Variance: ${formatINR(rec.cashVarianceINR)}).`);
  };

  return (
    <div data-testid="day-close-panel" className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">Day Close &amp; Cash Tally</h2>
          <p className="text-[11px] text-slate-500">
            Verify physical cash in drawer vs system cash, UPI total, credit given &amp; pending exceptions, then lock the day.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="font-semibold text-slate-600">Date:</label>
          <input
            type="date"
            aria-label="Day Close Date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"
          />
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1 text-slate-500"><Wallet className="h-3.5 w-3.5 text-emerald-600" /> System Cash</p>
          <p data-testid="dayclose-system-cash" className="mt-1 text-xl font-bold text-slate-900">
            {formatINR(summary.systemCashINR)}
          </p>
          <p className="text-[10px] text-slate-400">
            In {formatINR(summary.cashReceiptsINR)} − Exp {formatINR(summary.cashExpensesINR)}
          </p>
        </div>

        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="flex items-center gap-1 text-indigo-700"><Smartphone className="h-3.5 w-3.5" /> UPI Total</p>
          <p data-testid="dayclose-upi-total" className="mt-1 text-xl font-bold text-indigo-900">
            {formatINR(summary.upiTotalINR)}
          </p>
          <p className="text-[10px] text-indigo-700">Bank/Chq: {formatINR(summary.bankChequeTotalINR)}</p>
        </div>

        <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="flex items-center gap-1 text-amber-800"><IndianRupee className="h-3.5 w-3.5" /> Credit Given</p>
          <p data-testid="dayclose-credit-given" className="mt-1 text-xl font-bold text-amber-900">
            {formatINR(summary.creditGivenINR)}
          </p>
          <p className="text-[10px] text-amber-800">
            {summary.invoiceCount} bill(s) • Total {formatINR(summary.totalSalesINR)}
          </p>
        </div>

        <div className={`rounded-2xl p-4 shadow-sm ${summary.pendingExceptionsCount > 0 ? 'bg-rose-50' : 'bg-emerald-50'}`}>
          <p className={`flex items-center gap-1 ${summary.pendingExceptionsCount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            <ShieldAlert className="h-3.5 w-3.5" /> Pending Exceptions
          </p>
          <p data-testid="dayclose-pending-exc" className={`mt-1 text-xl font-bold ${summary.pendingExceptionsCount > 0 ? 'text-rose-800' : 'text-emerald-800'}`}>
            {summary.pendingExceptionsCount}
          </p>
          {summary.pendingExceptionsCount > 0 && onGoToExceptions && (
            <button
              type="button"
              data-compact-touch="true"
              onClick={onGoToExceptions}
              className="mt-0.5 text-[10px] font-bold text-rose-700 underline"
            >
              Review Exceptions →
            </button>
          )}
        </div>
      </div>

      {/* Cash in Hand Reconciliation & Lock Card */}
      {lockedRecord ? (
        <div
          data-testid="dayclose-locked-banner"
          className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5 shadow-sm space-y-2"
        >
          <div className="flex items-center gap-2 text-emerald-900">
            <Lock className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-bold">Day Locked ({lockedRecord.date})</h3>
          </div>
          <p className="text-emerald-900">
            Cash in Hand: <strong>{formatINR(lockedRecord.cashInHandINR)}</strong> vs System Cash:{' '}
            <strong>{formatINR(lockedRecord.systemCashINR)}</strong> • Variance:{' '}
            <strong>{formatINR(lockedRecord.cashVarianceINR)}</strong>
          </p>
          <p className="text-emerald-800">
            Owner Note: &ldquo;{lockedRecord.ownerNote}&rdquo; • Locked by <strong>{lockedRecord.lockedBy}</strong>
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Verify Cash in Drawer &amp; Lock Day</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Physical Cash in Hand (INR) *</label>
              <NumericInput
                min={0}
                allowDecimal
                value={cashInHand}
                onChange={setCashInHand}
                ariaLabel="Cash in Hand"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Cash Variance (Hand − System)</label>
              <div
                data-testid="dayclose-variance-box"
                className={`flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-extrabold ${
                  cashVariance === 0
                    ? 'bg-emerald-50 text-emerald-800'
                    : cashVariance > 0
                      ? 'bg-sky-50 text-sky-800'
                      : 'bg-rose-50 text-rose-700'
                }`}
              >
                {cashVariance === 0
                  ? '₹0.00 (Exact Match ✓)'
                  : `${cashVariance > 0 ? '+' : ''}${formatINR(cashVariance)} (${cashVariance > 0 ? 'Excess' : 'Short'})`}
              </div>
            </div>
          </div>

          {summary.pendingExceptionsCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                You have <strong>{summary.pendingExceptionsCount}</strong> unresolved exception(s). You can still lock the day and mention a note below.
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Owner Closing Note</label>
            <input
              type="text"
              aria-label="Owner Closing Note"
              value={ownerNote}
              onChange={(e) => setOwnerNote(e.target.value)}
              placeholder="e.g. Cash deposited to safe; ₹500 kept as opening float"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          </div>

          {canLock ? (
            <button
              type="button"
              data-testid="lock-day-close-btn"
              onClick={handleLock}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow hover:bg-slate-800"
            >
              <Lock className="h-4 w-4" /> Lock Day ({selectedDate}) with Owner Note
            </button>
          ) : (
            <p className="text-slate-500">Only Owner, Owner-Accountant, or Accountant can lock Day Close.</p>
          )}
        </div>
      )}

      {/* Locked Day Close History */}
      {dayCloses.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Locked Day Close History ({dayCloses.length})</h3>
          {dayCloses.slice(0, 10).map((dc) => (
            <div key={dc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
              <div>
                <p className="flex items-center gap-1.5 font-bold text-slate-900">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {dc.date} • Locked by {dc.lockedBy}
                </p>
                <p className="text-[11px] text-slate-600">
                  Cash: {formatINR(dc.cashInHandINR)} (Var: {formatINR(dc.cashVarianceINR)}) • UPI: {formatINR(dc.upiTotalINR)} • Credit: {formatINR(dc.creditGivenINR)}
                </p>
                <p className="text-[11px] italic text-slate-500">&ldquo;{dc.ownerNote}&rdquo;</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                LOCKED
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
