import { GSTInvoice, PaymentReceipt, Retailer } from '../types/domain';
import { addMoney, reconcileBalanceDue, roundMoney, subMoney, toPaise } from './moneyMath';
import { diffDaysIst, getIstDateIso } from './istDate';

export interface CreditCheckResult {
  allowed: boolean;
  creditLimit: number;
  currentOutstanding: number;
  projectedOutstanding: number;
  excessAmount: number;
}

export function checkRetailerCreditLimit(
  retailer: Retailer,
  newOrderAmount: number
): CreditCheckResult {
  const projectedOutstanding = addMoney(retailer.outstandingBalance, newOrderAmount);
  const excessAmount = Math.max(0, subMoney(projectedOutstanding, retailer.creditLimit));
  return {
    allowed: toPaise(projectedOutstanding) <= toPaise(retailer.creditLimit),
    creditLimit: retailer.creditLimit,
    currentOutstanding: retailer.outstandingBalance,
    projectedOutstanding,
    excessAmount
  };
}

export interface AgeingBuckets {
  bucket0to30: number;
  bucket31to60: number;
  bucket61to90: number;
  bucket90Plus: number;
  totalOutstanding: number;
}

export function calculateAgeingBuckets(
  invoices: GSTInvoice[],
  asOfDate: string = getIstDateIso()
): AgeingBuckets {
  const buckets: AgeingBuckets = {
    bucket0to30: 0,
    bucket31to60: 0,
    bucket61to90: 0,
    bucket90Plus: 0,
    totalOutstanding: 0
  };

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED' || toPaise(inv.balanceDue) <= 0) continue;
    const ageDays = Math.max(0, diffDaysIst(inv.invoiceDate, asOfDate));

    if (ageDays <= 30) buckets.bucket0to30 = addMoney(buckets.bucket0to30, inv.balanceDue);
    else if (ageDays <= 60) buckets.bucket31to60 = addMoney(buckets.bucket31to60, inv.balanceDue);
    else if (ageDays <= 90) buckets.bucket61to90 = addMoney(buckets.bucket61to90, inv.balanceDue);
    else buckets.bucket90Plus = addMoney(buckets.bucket90Plus, inv.balanceDue);

    buckets.totalOutstanding = addMoney(buckets.totalOutstanding, inv.balanceDue);
  }

  return buckets;
}

export function buildPaymentIdempotencyKey(
  retailerId: string,
  amount: number,
  referenceNo: string,
  date: string
): string {
  const normRef = referenceNo.trim().toUpperCase().replace(/\s+/g, '');
  return `${retailerId}__${toPaise(amount)}__${normRef}__${date}`;
}

export function applyPaymentToInvoices(
  invoices: GSTInvoice[],
  retailerId: string,
  paymentAmount: number,
  preferredInvoiceId?: string
): {
  updatedInvoices: GSTInvoice[];
  allocatedInvoiceIds: string[];
  unallocatedAmount: number;
} {
  let remaining = roundMoney(Math.max(0, paymentAmount));
  const openInvoices = invoices
    .filter((i) => i.retailerId === retailerId && i.status !== 'CANCELLED' && toPaise(i.balanceDue) > 0)
    .sort((a, b) => {
      if (preferredInvoiceId && a.id === preferredInvoiceId) return -1;
      if (preferredInvoiceId && b.id === preferredInvoiceId) return 1;
      return a.invoiceDate.localeCompare(b.invoiceDate);
    });

  const allocationMap = new Map<string, number>();
  for (const inv of openInvoices) {
    if (toPaise(remaining) <= 0) break;
    const pay = Math.min(inv.balanceDue, remaining);
    if (toPaise(pay) > 0) {
      allocationMap.set(inv.id, roundMoney(pay));
      remaining = subMoney(remaining, pay);
    }
  }

  const updatedInvoices = invoices.map((inv) => {
    const paidNow = allocationMap.get(inv.id);
    if (!paidNow) return inv;
    const newAmountPaid = Math.min(inv.grandTotal, addMoney(inv.amountPaid, paidNow));
    const newBalanceDue = reconcileBalanceDue(inv.grandTotal, newAmountPaid);
    return {
      ...inv,
      amountPaid: newAmountPaid,
      balanceDue: newBalanceDue,
      status: toPaise(newBalanceDue) <= 0 ? ('PAID' as const) : ('PARTIAL' as const)
    };
  });

  return {
    updatedInvoices,
    allocatedInvoiceIds: Array.from(allocationMap.keys()),
    unallocatedAmount: remaining
  };
}

/**
 * Reverses a reconciled payment receipt without deleting financial history:
 * rolls back invoice amountPaid/balanceDue/status (newest allocated invoice first)
 * and restores the retailer's outstanding balance cleanly in integer paise.
 */
export function reversePaymentReceipt(
  receipt: PaymentReceipt,
  invoices: GSTInvoice[],
  retailers: Retailer[],
  reversedBy: string,
  reason: string
): {
  reversedReceipt: PaymentReceipt;
  updatedInvoices: GSTInvoice[];
  changedInvoices: GSTInvoice[];
  updatedRetailer: Retailer | null;
} {
  const reversedReceipt: PaymentReceipt = {
    ...receipt,
    reconciliationStatus: 'REVERSED',
    reversedBy,
    reversedAt: new Date().toISOString(),
    reversalReason: reason.trim() || 'Payment entry reversed'
  };

  let remainingToUndo = roundMoney(Math.max(0, receipt.amount));
  const preferredSet = new Set(receipt.allocatedInvoiceIds ?? (receipt.invoiceId ? [receipt.invoiceId] : []));

  const candidates = invoices
    .filter((i) => i.retailerId === receipt.retailerId && i.status !== 'CANCELLED' && toPaise(i.amountPaid) > 0)
    .sort((a, b) => {
      const aPref = preferredSet.has(a.id) ? 0 : 1;
      const bPref = preferredSet.has(b.id) ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
      return b.invoiceDate.localeCompare(a.invoiceDate);
    });

  const undoMap = new Map<string, number>();
  for (const inv of candidates) {
    if (toPaise(remainingToUndo) <= 0) break;
    const undo = Math.min(inv.amountPaid, remainingToUndo);
    if (toPaise(undo) > 0) {
      undoMap.set(inv.id, roundMoney(undo));
      remainingToUndo = subMoney(remainingToUndo, undo);
    }
  }

  const changedInvoices: GSTInvoice[] = [];
  const updatedInvoices = invoices.map((inv) => {
    const undo = undoMap.get(inv.id);
    if (!undo) return inv;
    const newAmountPaid = Math.max(0, subMoney(inv.amountPaid, undo));
    const newBalanceDue = reconcileBalanceDue(inv.grandTotal, newAmountPaid);
    const nextStatus =
      toPaise(newAmountPaid) <= 0
        ? ('UNPAID' as const)
        : toPaise(newBalanceDue) <= 0
          ? ('PAID' as const)
          : ('PARTIAL' as const);
    const nextInv: GSTInvoice = {
      ...inv,
      amountPaid: newAmountPaid,
      balanceDue: newBalanceDue,
      status: nextStatus
    };
    changedInvoices.push(nextInv);
    return nextInv;
  });

  const targetRetailer = retailers.find((r) => r.id === receipt.retailerId) ?? null;
  const updatedRetailer = targetRetailer
    ? {
        ...targetRetailer,
        outstandingBalance: addMoney(targetRetailer.outstandingBalance, receipt.amount)
      }
    : null;

  return {
    reversedReceipt,
    updatedInvoices,
    changedInvoices,
    updatedRetailer
  };
}
