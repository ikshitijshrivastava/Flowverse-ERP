import {
  ChequeStatus,
  GSTInvoice,
  PaymentMode,
  PaymentReceipt,
  PaymentReceiptType,
  RecordExceptionFlag,
  Retailer
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { addMoney, reconcileBalanceDue, roundMoney, subMoney, toPaise } from './moneyMath';
import { applyPaymentToInvoices, buildPaymentIdempotencyKey, reversePaymentReceipt } from './orderToCashEngine';
import { getIstDateIso } from './istDate';

export function detectInitialChequeStatus(
  mode: PaymentMode,
  chequeDate?: string,
  requestedStatus?: ChequeStatus,
  todayIso: string = getIstDateIso()
): ChequeStatus | undefined {
  if (mode !== 'CHEQUE') return undefined;
  if (requestedStatus) return requestedStatus;
  if (chequeDate && chequeDate > todayIso) return 'POST_DATED';
  return 'CLEARED';
}

export interface EnhancedPaymentInput {
  receiptNumber: string;
  retailerId: string;
  invoices: GSTInvoice[];
  retailers: Retailer[];
  amount: number;
  settlementDiscount?: number;
  receiptType: PaymentReceiptType;
  mode: PaymentMode;
  referenceNo: string;
  date: string;
  chequeDate?: string;
  chequeBankName?: string;
  chequeStatus?: ChequeStatus;
  notes?: string;
  collectedBy: string;
  collectedByUid: string;
  directReconcile: boolean;
  todayIso?: string;
  exceptionOverride?: RecordExceptionFlag;
}

export interface EnhancedPaymentResult {
  receipt: PaymentReceipt;
  updatedInvoices: GSTInvoice[];
  changedInvoices: GSTInvoice[];
  updatedRetailer: Retailer | null;
  totalCreditApplied: number;
}

/**
 * Evaluates a payment receipt with full Indian distribution support:
 * - Advance & On-Account receipts (tracks unallocated advance credit cleanly)
 * - Part payments & Settlement Discount (amount + discount applied FIFO against oldest open invoices)
 * - Cheque tracking (POST_DATED / DEPOSITED held pending until Cleared; CLEARED reconciles immediately)
 * - Backdated entries carry mandatory exceptionOverride reason
 */
export function buildEnhancedPaymentSettlement(input: EnhancedPaymentInput): EnhancedPaymentResult {
  const todayIso = input.todayIso ?? getIstDateIso();
  const cleanAmount = roundMoney(Math.max(0, input.amount));
  const cleanDiscount = roundMoney(Math.max(0, input.settlementDiscount ?? 0));
  const totalCredit = addMoney(cleanAmount, cleanDiscount);
  const chequeStatus = detectInitialChequeStatus(input.mode, input.chequeDate, input.chequeStatus, todayIso);
  const isUnclearedCheque =
    input.mode === 'CHEQUE' && (chequeStatus === 'POST_DATED' || chequeStatus === 'DEPOSITED');
  const nowIso = new Date().toISOString();
  const idemKey = buildPaymentIdempotencyKey(input.retailerId, cleanAmount, input.referenceNo, input.date);
  const receiptId = generateDocumentId('rcpt');

  // Case 1: Field collection OR Post-Dated / Deposited cheque -> hold PENDING until cleared/confirmed
  if (!input.directReconcile || isUnclearedCheque) {
    const receipt: PaymentReceipt = {
      id: receiptId,
      receiptNumber: input.receiptNumber,
      retailerId: input.retailerId,
      amount: cleanAmount,
      mode: input.mode,
      referenceNo: input.referenceNo.trim(),
      date: input.date,
      collectedBy: input.collectedBy,
      collectedByUid: input.collectedByUid,
      idempotencyKey: idemKey,
      reconciliationStatus: 'PENDING_RECONCILIATION',
      receiptType: input.receiptType,
      ...(cleanDiscount > 0 ? { settlementDiscount: cleanDiscount } : {}),
      unallocatedAmount: totalCredit,
      ...(input.chequeDate ? { chequeDate: input.chequeDate } : {}),
      ...(input.chequeBankName?.trim() ? { chequeBankName: input.chequeBankName.trim() } : {}),
      ...(chequeStatus ? { chequeStatus } : {}),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {})
    };
    return {
      receipt,
      updatedInvoices: input.invoices,
      changedInvoices: [],
      updatedRetailer: null,
      totalCreditApplied: 0
    };
  }

  // Case 2: Explicit ADVANCE receipt -> store as unallocated advance credit (reduces due balance if any, tracks unallocatedAmount)
  if (input.receiptType === 'ADVANCE') {
    const targetRet = input.retailers.find((r) => r.id === input.retailerId) ?? null;
    const updatedRetailer = targetRet
      ? { ...targetRet, outstandingBalance: Math.max(0, subMoney(targetRet.outstandingBalance, totalCredit)) }
      : null;

    const receipt: PaymentReceipt = {
      id: receiptId,
      receiptNumber: input.receiptNumber,
      retailerId: input.retailerId,
      allocatedInvoiceIds: [],
      amount: cleanAmount,
      mode: input.mode,
      referenceNo: input.referenceNo.trim(),
      date: input.date,
      collectedBy: input.collectedBy,
      collectedByUid: input.collectedByUid,
      idempotencyKey: idemKey,
      reconciliationStatus: 'RECONCILED',
      reconciledBy: input.collectedBy,
      reconciledAt: nowIso,
      receiptType: 'ADVANCE',
      ...(cleanDiscount > 0 ? { settlementDiscount: cleanDiscount } : {}),
      unallocatedAmount: totalCredit,
      ...(input.chequeDate ? { chequeDate: input.chequeDate } : {}),
      ...(input.chequeBankName?.trim() ? { chequeBankName: input.chequeBankName.trim() } : {}),
      ...(chequeStatus ? { chequeStatus } : {}),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {})
    };

    return {
      receipt,
      updatedInvoices: input.invoices,
      changedInvoices: [],
      updatedRetailer,
      totalCreditApplied: totalCredit
    };
  }

  // Case 3: INVOICE_SETTLEMENT or ON_ACCOUNT -> Auto-adjust FIFO against oldest open invoices; any surplus stays as unallocatedAmount!
  const { updatedInvoices, allocatedInvoiceIds, unallocatedAmount } = applyPaymentToInvoices(
    input.invoices,
    input.retailerId,
    totalCredit
  );
  const allocSet = new Set(allocatedInvoiceIds);
  const changedInvoices = updatedInvoices.filter((i) => allocSet.has(i.id));

  const targetRet = input.retailers.find((r) => r.id === input.retailerId) ?? null;
  const updatedRetailer = targetRet
    ? { ...targetRet, outstandingBalance: Math.max(0, subMoney(targetRet.outstandingBalance, totalCredit)) }
    : null;

  const receipt: PaymentReceipt = {
    id: receiptId,
    receiptNumber: input.receiptNumber,
    retailerId: input.retailerId,
    invoiceId: allocatedInvoiceIds[0],
    allocatedInvoiceIds,
    amount: cleanAmount,
    mode: input.mode,
    referenceNo: input.referenceNo.trim(),
    date: input.date,
    collectedBy: input.collectedBy,
    collectedByUid: input.collectedByUid,
    idempotencyKey: idemKey,
    reconciliationStatus: 'RECONCILED',
    reconciledBy: input.collectedBy,
    reconciledAt: nowIso,
    receiptType: input.receiptType,
    ...(cleanDiscount > 0 ? { settlementDiscount: cleanDiscount } : {}),
    ...(toPaise(unallocatedAmount) > 0 ? { unallocatedAmount } : { unallocatedAmount: 0 }),
    ...(input.chequeDate ? { chequeDate: input.chequeDate } : {}),
    ...(input.chequeBankName?.trim() ? { chequeBankName: input.chequeBankName.trim() } : {}),
    ...(chequeStatus ? { chequeStatus } : {}),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {})
  };

  return {
    receipt,
    updatedInvoices,
    changedInvoices,
    updatedRetailer,
    totalCreditApplied: totalCredit
  };
}

/**
 * Marks a POST_DATED or DEPOSITED cheque as CLEARED and auto-adjusts (amount + settlementDiscount)
 * against oldest open invoices (FIFO).
 */
export function markChequeAsCleared(input: {
  receipt: PaymentReceipt;
  invoices: GSTInvoice[];
  retailers: Retailer[];
  clearedBy: string;
}): EnhancedPaymentResult {
  const totalCredit = addMoney(input.receipt.amount, input.receipt.settlementDiscount ?? 0);
  const nowIso = new Date().toISOString();

  const isAdvanceOnly = input.receipt.receiptType === 'ADVANCE';
  let updatedInvoices = input.invoices;
  let changedInvoices: GSTInvoice[] = [];
  let allocatedInvoiceIds: string[] = [];
  let unallocatedAmount = totalCredit;

  if (!isAdvanceOnly) {
    const res = applyPaymentToInvoices(input.invoices, input.receipt.retailerId, totalCredit, input.receipt.invoiceId);
    updatedInvoices = res.updatedInvoices;
    allocatedInvoiceIds = res.allocatedInvoiceIds;
    unallocatedAmount = res.unallocatedAmount;
    const allocSet = new Set(allocatedInvoiceIds);
    changedInvoices = updatedInvoices.filter((i) => allocSet.has(i.id));
  }

  const targetRet = input.retailers.find((r) => r.id === input.receipt.retailerId) ?? null;
  const updatedRetailer = targetRet
    ? { ...targetRet, outstandingBalance: Math.max(0, subMoney(targetRet.outstandingBalance, totalCredit)) }
    : null;

  const clearedReceipt: PaymentReceipt = {
    ...input.receipt,
    chequeStatus: 'CLEARED',
    reconciliationStatus: 'RECONCILED',
    reconciledBy: input.clearedBy,
    reconciledAt: nowIso,
    allocatedInvoiceIds,
    unallocatedAmount
  };

  return {
    receipt: clearedReceipt,
    updatedInvoices,
    changedInvoices,
    updatedRetailer,
    totalCreditApplied: totalCredit
  };
}

/**
 * Marks a cheque as BOUNCED:
 * - If pending/post-dated: simply marks BOUNCED + REVERSED without touching invoice balances.
 * - If already reconciled/cleared: reverses invoice allocations & restores retailer balance (+ optional bounce charges).
 */
export function markChequeAsBounced(input: {
  receipt: PaymentReceipt;
  invoices: GSTInvoice[];
  retailers: Retailer[];
  actorName: string;
  bounceReason: string;
  bounceCharges?: number;
}): {
  bouncedReceipt: PaymentReceipt;
  updatedInvoices: GSTInvoice[];
  changedInvoices: GSTInvoice[];
  updatedRetailer: Retailer | null;
} {
  const cleanReason = input.bounceReason.trim() || 'Cheque bounced by bank';
  const charges = roundMoney(Math.max(0, input.bounceCharges ?? 0));
  const nowIso = new Date().toISOString();

  if (input.receipt.reconciliationStatus !== 'RECONCILED') {
    const targetRet = input.retailers.find((r) => r.id === input.receipt.retailerId) ?? null;
    const updatedRetailer =
      targetRet && charges > 0
        ? { ...targetRet, outstandingBalance: addMoney(targetRet.outstandingBalance, charges) }
        : null;

    return {
      bouncedReceipt: {
        ...input.receipt,
        chequeStatus: 'BOUNCED',
        reconciliationStatus: 'REVERSED',
        reversedBy: input.actorName,
        reversedAt: nowIso,
        reversalReason: cleanReason,
        bounceReason: cleanReason,
        ...(charges > 0 ? { bounceCharges: charges } : {})
      },
      updatedInvoices: input.invoices,
      changedInvoices: [],
      updatedRetailer
    };
  }

  // Already reconciled: undo total credit (amount + settlementDiscount) from invoices & retailer balance
  const totalCredit = addMoney(input.receipt.amount, input.receipt.settlementDiscount ?? 0);
  const rev = reversePaymentReceipt(
    { ...input.receipt, amount: totalCredit },
    input.invoices,
    input.retailers,
    input.actorName,
    cleanReason
  );

  const updatedRetailer = rev.updatedRetailer
    ? {
        ...rev.updatedRetailer,
        outstandingBalance: addMoney(rev.updatedRetailer.outstandingBalance, charges)
      }
    : null;

  return {
    bouncedReceipt: {
      ...rev.reversedReceipt,
      amount: input.receipt.amount,
      chequeStatus: 'BOUNCED',
      bounceReason: cleanReason,
      ...(charges > 0 ? { bounceCharges: charges } : {})
    },
    updatedInvoices: rev.updatedInvoices,
    changedInvoices: rev.changedInvoices,
    updatedRetailer
  };
}

/**
 * Applies remaining unallocated advance / on-account credit from an existing receipt
 * to oldest open invoices (FIFO).
 */
export function applyAdvanceReceiptToOldestInvoices(input: {
  receipt: PaymentReceipt;
  invoices: GSTInvoice[];
}): {
  updatedReceipt: PaymentReceipt;
  updatedInvoices: GSTInvoice[];
  changedInvoices: GSTInvoice[];
  allocatedNow: number;
} {
  const available = roundMoney(Math.max(0, input.receipt.unallocatedAmount ?? 0));
  if (toPaise(available) <= 0) {
    return {
      updatedReceipt: input.receipt,
      updatedInvoices: input.invoices,
      changedInvoices: [],
      allocatedNow: 0
    };
  }

  const { updatedInvoices, allocatedInvoiceIds, unallocatedAmount } = applyPaymentToInvoices(
    input.invoices,
    input.receipt.retailerId,
    available
  );
  const allocatedNow = subMoney(available, unallocatedAmount);
  const allocSet = new Set(allocatedInvoiceIds);
  const changedInvoices = updatedInvoices.filter((i) => allocSet.has(i.id));

  const mergedIds = Array.from(new Set([...(input.receipt.allocatedInvoiceIds ?? []), ...allocatedInvoiceIds]));
  const updatedReceipt: PaymentReceipt = {
    ...input.receipt,
    allocatedInvoiceIds: mergedIds,
    unallocatedAmount
  };

  return { updatedReceipt, updatedInvoices, changedInvoices, allocatedNow };
}

export function getRetailerAdvanceCredit(payments: PaymentReceipt[], retailerId: string): number {
  let total = 0;
  for (const p of payments) {
    if (
      p.retailerId === retailerId &&
      p.reconciliationStatus === 'RECONCILED' &&
      p.chequeStatus !== 'BOUNCED' &&
      toPaise(p.unallocatedAmount ?? 0) > 0
    ) {
      total = addMoney(total, p.unallocatedAmount ?? 0);
    }
  }
  return total;
}

export { reconcileBalanceDue };

export function markChequeAsDeposited(input: {
  receipt: PaymentReceipt;
  depositedBy: string;
  depositedDate?: string;
}): PaymentReceipt {
  const depDate = input.depositedDate ?? getIstDateIso();
  const noteSuffix = `Deposited on ${depDate} by ${input.depositedBy}`;
  return {
    ...input.receipt,
    chequeStatus: 'DEPOSITED',
    notes: input.receipt.notes ? `${input.receipt.notes} | ${noteSuffix}` : noteSuffix
  };
}

export interface ChequeRegisterSummary {
  cheques: PaymentReceipt[];
  postDatedCount: number;
  depositedCount: number;
  clearedCount: number;
  bouncedCount: number;
  totalPendingValue: number;
  totalClearedValue: number;
  totalBounceCharges: number;
}

export function buildChequeRegisterSummary(
  payments: PaymentReceipt[],
  statusFilter: ChequeStatus | 'ALL' = 'ALL'
): ChequeRegisterSummary {
  const allCheques = payments.filter((p) => p.mode === 'CHEQUE');
  let postDatedCount = 0;
  let depositedCount = 0;
  let clearedCount = 0;
  let bouncedCount = 0;
  let totalPendingValue = 0;
  let totalClearedValue = 0;
  let totalBounceCharges = 0;

  for (const c of allCheques) {
    const st: ChequeStatus =
      c.chequeStatus ??
      (c.reconciliationStatus === 'REVERSED'
        ? 'BOUNCED'
        : c.reconciliationStatus === 'PENDING_RECONCILIATION'
          ? 'DEPOSITED'
          : 'CLEARED');
    if (st === 'POST_DATED') {
      postDatedCount += 1;
      totalPendingValue = addMoney(totalPendingValue, c.amount);
    } else if (st === 'DEPOSITED') {
      depositedCount += 1;
      totalPendingValue = addMoney(totalPendingValue, c.amount);
    } else if (st === 'CLEARED') {
      clearedCount += 1;
      totalClearedValue = addMoney(totalClearedValue, c.amount);
    } else if (st === 'BOUNCED') {
      bouncedCount += 1;
      totalBounceCharges = addMoney(totalBounceCharges, c.bounceCharges ?? 0);
    }
  }

  const cheques =
    statusFilter === 'ALL'
      ? allCheques
      : allCheques.filter((c) => {
          const st: ChequeStatus =
            c.chequeStatus ??
            (c.reconciliationStatus === 'REVERSED'
              ? 'BOUNCED'
              : c.reconciliationStatus === 'PENDING_RECONCILIATION'
                ? 'DEPOSITED'
                : 'CLEARED');
          return st === statusFilter;
        });

  return {
    cheques,
    postDatedCount,
    depositedCount,
    clearedCount,
    bouncedCount,
    totalPendingValue,
    totalClearedValue,
    totalBounceCharges
  };
}
