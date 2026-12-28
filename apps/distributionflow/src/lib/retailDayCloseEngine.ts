import type {
  AppLanguage,
  ExpenseCategory,
  JournalEntry,
  RetailCashDenomination,
  RetailDayCloseRecord,
  RetailQuickExpense,
  UserRole
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { isOwnerLevelRole } from './rbac';

export const INDIAN_DENOMINATIONS: readonly RetailCashDenomination['denomination'][] = [
  500, 200, 100, 50, 20, 10, 5, 2, 1
] as const;

export function buildEmptyDenominations(): RetailCashDenomination[] {
  return INDIAN_DENOMINATIONS.map((d) => ({ denomination: d, count: 0 }));
}

export function computeDenominationTotal(denominations: RetailCashDenomination[]): number {
  return sumMoney(
    denominations.map((d) => mulMoney(d.denomination, Math.max(0, Math.floor(d.count || 0))))
  );
}

export function calculateExpectedDrawerCash(input: {
  openingFloatINR: number;
  cashSalesINR: number;
  cashCollectionsINR: number;
  cashExpensesINR: number;
  supplierCashPaymentsINR: number;
  ownerDrawingsINR: number;
  bankDepositsINR: number;
  cashWithDeliveryBoysINR: number;
}): number {
  const inflows = sumMoney([
    Math.max(0, input.openingFloatINR),
    Math.max(0, input.cashSalesINR),
    Math.max(0, input.cashCollectionsINR)
  ]);
  const outflows = sumMoney([
    Math.max(0, input.cashExpensesINR),
    Math.max(0, input.supplierCashPaymentsINR),
    Math.max(0, input.ownerDrawingsINR),
    Math.max(0, input.bankDepositsINR),
    Math.max(0, input.cashWithDeliveryBoysINR)
  ]);
  return roundMoney(subMoney(inflows, outflows));
}

export function compareUpiAndCardWithPos(input: {
  posUpiTotalINR: number;
  soundboxUpiTotalINR: number;
  posCardTotalINR: number;
  edcSlipCardTotalINR: number;
}): {
  upiVarianceINR: number;
  cardVarianceINR: number;
  upiMatched: boolean;
  cardMatched: boolean;
} {
  const upiVarianceINR = roundMoney(subMoney(input.soundboxUpiTotalINR, input.posUpiTotalINR));
  const cardVarianceINR = roundMoney(subMoney(input.edcSlipCardTotalINR, input.posCardTotalINR));
  return {
    upiVarianceINR,
    cardVarianceINR,
    upiMatched: Math.abs(upiVarianceINR) <= 1,
    cardMatched: Math.abs(cardVarianceINR) <= 1
  };
}

export function createRetailQuickExpense(input: {
  outletId: string;
  category: ExpenseCategory;
  description: string;
  amountINR: number;
  mode: 'CASH' | 'UPI';
  recordedBy: string;
  dateIso?: string;
}):
  | { ok: true; expense: RetailQuickExpense; journalEntry: JournalEntry }
  | { ok: false; error: string } {
  const amt = roundMoney(Math.max(0, input.amountINR));
  if (amt <= 0) return { ok: false, error: 'Expense amount must be greater than ₹0.' };
  const desc = input.description.trim();
  if (desc.length < 2) return { ok: false, error: 'Enter a brief expense description.' };

  const dateIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const expId = generateDocumentId('rexp');

  const expense: RetailQuickExpense = {
    id: expId,
    outletId: input.outletId,
    date: dateIso,
    category: input.category,
    description: desc,
    amountINR: amt,
    mode: input.mode,
    recordedBy: input.recordedBy,
    createdAt: nowIst
  };

  const creditAcc = input.mode === 'CASH' ? '1000' : '1010';
  const creditName = input.mode === 'CASH' ? 'Cash in Hand' : 'Bank & UPI Accounts';
  const journalEntry: JournalEntry = {
    id: `${expId}_jv`,
    voucherNumber: `RF-EXP-${expId.slice(-6).toUpperCase()}`,
    date: dateIso,
    sourceType: 'OPERATING_EXPENSE',
    sourceId: expId,
    narration: `Shop Quick Expense (${input.category}): ${desc}`,
    lines: [
      { accountCode: '5100', accountName: 'Operating Expenses', accountType: 'EXPENSE', debit: amt, credit: 0 },
      { accountCode: creditAcc, accountName: creditName, accountType: 'ASSET', debit: 0, credit: amt }
    ],
    totalDebit: amt,
    totalCredit: amt,
    createdBy: input.recordedBy
  };

  return { ok: true, expense, journalEntry };
}

export function lockRetailDayClose(input: {
  outletId: string;
  tillId: string;
  shiftId?: string;
  dateIso?: string;
  openingFloatINR: number;
  cashSalesINR: number;
  cashCollectionsINR: number;
  cashExpensesINR: number;
  supplierCashPaymentsINR: number;
  ownerDrawingsINR: number;
  bankDepositsINR: number;
  cashWithDeliveryBoysINR: number;
  denominations: RetailCashDenomination[];
  varianceReason?: string;
  posUpiTotalINR: number;
  soundboxUpiTotalINR: number;
  posCardTotalINR: number;
  edcSlipCardTotalINR: number;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  existingLockedDates?: string[];
}): { ok: true; record: RetailDayCloseRecord } | { ok: false; error: string } {
  const dateIso = input.dateIso ?? getIstDateIso();
  if (input.existingLockedDates?.includes(`${input.outletId}_${dateIso}`)) {
    return { ok: false, error: `Day Close for ${dateIso} is already locked.` };
  }

  const expectedCashINR = calculateExpectedDrawerCash({
    openingFloatINR: input.openingFloatINR,
    cashSalesINR: input.cashSalesINR,
    cashCollectionsINR: input.cashCollectionsINR,
    cashExpensesINR: input.cashExpensesINR,
    supplierCashPaymentsINR: input.supplierCashPaymentsINR,
    ownerDrawingsINR: input.ownerDrawingsINR,
    bankDepositsINR: input.bankDepositsINR,
    cashWithDeliveryBoysINR: input.cashWithDeliveryBoysINR
  });

  const countedCashINR = computeDenominationTotal(input.denominations);
  const cashVarianceINR = roundMoney(subMoney(countedCashINR, expectedCashINR));

  if (cashVarianceINR !== 0 && (input.varianceReason || '').trim().length < 5) {
    return {
      ok: false,
      error: `Cash variance of ${formatINR(cashVarianceINR)} requires a reason (at least 5 characters) before locking the day.`
    };
  }

  const isOwner = isOwnerLevelRole(input.actorRole);
  if (cashVarianceINR !== 0 && !isOwner) {
    return { ok: false, error: 'Cash variance requires Owner self-approval to lock Day Close.' };
  }

  const digitalCmp = compareUpiAndCardWithPos({
    posUpiTotalINR: input.posUpiTotalINR,
    soundboxUpiTotalINR: input.soundboxUpiTotalINR,
    posCardTotalINR: input.posCardTotalINR,
    edcSlipCardTotalINR: input.edcSlipCardTotalINR
  });

  const record: RetailDayCloseRecord = {
    id: `rdayclose_${input.outletId}_${dateIso}`,
    outletId: input.outletId,
    tillId: input.tillId,
    shiftId: input.shiftId,
    date: dateIso,
    openingFloatINR: roundMoney(input.openingFloatINR),
    cashSalesINR: roundMoney(input.cashSalesINR),
    cashCollectionsINR: roundMoney(input.cashCollectionsINR),
    cashExpensesINR: roundMoney(input.cashExpensesINR),
    supplierCashPaymentsINR: roundMoney(input.supplierCashPaymentsINR),
    ownerDrawingsINR: roundMoney(input.ownerDrawingsINR),
    bankDepositsINR: roundMoney(input.bankDepositsINR),
    cashWithDeliveryBoysINR: roundMoney(input.cashWithDeliveryBoysINR),
    expectedCashINR,
    denominations: input.denominations.map((d) => ({ denomination: d.denomination, count: Math.max(0, Math.floor(d.count || 0)) })),
    countedCashINR,
    cashVarianceINR,
    ...(input.varianceReason?.trim() ? { varianceReason: input.varianceReason.trim() } : {}),
    posUpiTotalINR: roundMoney(input.posUpiTotalINR),
    soundboxUpiTotalINR: roundMoney(input.soundboxUpiTotalINR),
    upiVarianceINR: digitalCmp.upiVarianceINR,
    posCardTotalINR: roundMoney(input.posCardTotalINR),
    edcSlipCardTotalINR: roundMoney(input.edcSlipCardTotalINR),
    cardVarianceINR: digitalCmp.cardVarianceINR,
    locked: true,
    ownerSelfApproved: isOwner,
    approvedByUid: input.actorUid,
    approvedByName: input.actorName,
    lockedAt: getIstDateTimeIso(),
    syncStatus: 'LOCAL_ONLY'
  };

  return { ok: true, record };
}

export function buildOwnerWhatsAppDaySummary(input: {
  record: RetailDayCloseRecord;
  shopName: string;
  ownerPhone?: string;
  lang?: AppLanguage;
}): { url: string; messageText: string } {
  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  const r = input.record;
  const totalSales = addMoney(addMoney(r.cashSalesINR, r.posUpiTotalINR), r.posCardTotalINR);
  const messageText = isHi
    ? `${input.shopName} — Day Close (${r.date})\nकुल बिक्री: ${formatINR(totalSales)}\nकैश: गिनती ${formatINR(r.countedCashINR)} (अपेक्षित ${formatINR(r.expectedCashINR)}, अंतर ${formatINR(r.cashVarianceINR)})\nUPI Soundbox: ${formatINR(r.soundboxUpiTotalINR)} (POS ${formatINR(r.posUpiTotalINR)})\nCard Slip: ${formatINR(r.edcSlipCardTotalINR)} (POS ${formatINR(r.posCardTotalINR)})\nखर्च: ${formatINR(r.cashExpensesINR)} • डिलीवरी कैश: ${formatINR(r.cashWithDeliveryBoysINR)}\nलॉक किया: ${r.approvedByName}`
    : `${input.shopName} — Day Close (${r.date})\nTotal Sales: ${formatINR(totalSales)}\nCash: Counted ${formatINR(r.countedCashINR)} vs Expected ${formatINR(r.expectedCashINR)} (Var ${formatINR(r.cashVarianceINR)})\nUPI Soundbox: ${formatINR(r.soundboxUpiTotalINR)} vs POS ${formatINR(r.posUpiTotalINR)}\nCard Slip: ${formatINR(r.edcSlipCardTotalINR)} vs POS ${formatINR(r.posCardTotalINR)}\nExpenses: ${formatINR(r.cashExpensesINR)} • Delivery Boy Cash: ${formatINR(r.cashWithDeliveryBoysINR)}\nLocked by: ${r.approvedByName}`;

  const phone = input.ownerPhone ? normalizeIndianPhoneForLinks(input.ownerPhone) : '';
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/?text=${encodeURIComponent(messageText)}`;
  return { url, messageText };
}
