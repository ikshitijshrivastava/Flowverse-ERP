import {
  DayCloseRecord,
  ExceptionRecord,
  GSTInvoice,
  OperatingExpense,
  PaymentReceipt,
  UserProfile
} from '../types/domain';
import { addMoney, roundMoney, subMoney } from './moneyMath';

export interface DayCloseSummary {
  date: string;
  cashReceiptsINR: number;
  cashExpensesINR: number;
  systemCashINR: number;
  upiTotalINR: number;
  bankChequeTotalINR: number;
  creditGivenINR: number;
  totalSalesINR: number;
  invoiceCount: number;
  pendingExceptionsCount: number;
  pendingExceptions: ExceptionRecord[];
}

/**
 * Computes the complete end-of-day financial & governance summary for a given YYYY-MM-DD date.
 */
export function computeDayCloseSummary(input: {
  date: string;
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  expenses: OperatingExpense[];
  exceptions: ExceptionRecord[];
}): DayCloseSummary {
  const targetDate = input.date.slice(0, 10);

  let totalSalesINR = 0;
  let creditGivenINR = 0;
  let invoiceCount = 0;

  for (const inv of input.invoices) {
    if (inv.status === 'CANCELLED') continue;
    if (inv.invoiceDate.slice(0, 10) !== targetDate) continue;
    invoiceCount += 1;
    totalSalesINR = addMoney(totalSalesINR, inv.grandTotal);
    if (inv.balanceDue > 0) {
      creditGivenINR = addMoney(creditGivenINR, inv.balanceDue);
    }
  }

  let cashReceiptsINR = 0;
  let upiTotalINR = 0;
  let bankChequeTotalINR = 0;

  for (const p of input.payments) {
    if (p.reconciliationStatus === 'REVERSED' || p.chequeStatus === 'BOUNCED') continue;
    if (p.reconciliationStatus === 'PENDING_RECONCILIATION') continue;
    if (p.date.slice(0, 10) !== targetDate) continue;
    if (p.mode === 'CASH') cashReceiptsINR = addMoney(cashReceiptsINR, p.amount);
    else if (p.mode === 'UPI') upiTotalINR = addMoney(upiTotalINR, p.amount);
    else bankChequeTotalINR = addMoney(bankChequeTotalINR, p.amount);
  }

  let cashExpensesINR = 0;
  for (const ex of input.expenses) {
    if (ex.date.slice(0, 10) !== targetDate) continue;
    if (ex.mode === 'CASH') {
      cashExpensesINR = addMoney(cashExpensesINR, ex.amount);
    }
  }

  const systemCashINR = subMoney(cashReceiptsINR, cashExpensesINR);
  const pendingExceptions = input.exceptions.filter((e) => !e.resolved);

  return {
    date: targetDate,
    cashReceiptsINR,
    cashExpensesINR,
    systemCashINR,
    upiTotalINR,
    bankChequeTotalINR,
    creditGivenINR,
    totalSalesINR,
    invoiceCount,
    pendingExceptionsCount: pendingExceptions.length,
    pendingExceptions
  };
}

export function buildDayCloseRecord(input: {
  summary: DayCloseSummary;
  cashInHandINR: number;
  ownerNote: string;
  user: UserProfile;
  nowIso?: string;
}): DayCloseRecord {
  const cleanHand = roundMoney(Math.max(0, input.cashInHandINR));
  const variance = subMoney(cleanHand, input.summary.systemCashINR);
  const nowIso = input.nowIso ?? new Date().toISOString();

  return {
    id: `dayclose-${input.summary.date}`,
    date: input.summary.date,
    systemCashINR: input.summary.systemCashINR,
    cashInHandINR: cleanHand,
    cashVarianceINR: variance,
    upiTotalINR: input.summary.upiTotalINR,
    bankChequeTotalINR: input.summary.bankChequeTotalINR,
    creditGivenINR: input.summary.creditGivenINR,
    totalSalesINR: input.summary.totalSalesINR,
    invoiceCount: input.summary.invoiceCount,
    pendingExceptionsCount: input.summary.pendingExceptionsCount,
    locked: true,
    lockedAt: nowIso,
    lockedBy: input.user.displayName,
    lockedByUid: input.user.uid,
    ownerNote: input.ownerNote.trim() || 'Day closed and verified'
  };
}

export function isDateLockedByDayClose(dayCloses: DayCloseRecord[], dateIso: string): DayCloseRecord | undefined {
  const clean = dateIso.slice(0, 10);
  return dayCloses.find((d) => d.locked && d.date === clean);
}
