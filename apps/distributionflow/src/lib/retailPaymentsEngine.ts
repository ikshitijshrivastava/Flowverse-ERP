import type {
  AppLanguage,
  JournalEntry,
  RetailKhataBillItem,
  RetailKhataCustomer,
  RetailKhataLedgerEntry,
  RetailPaymentRecord,
  RetailTenderLine,
  RetailTenderMode
} from '../types/domain';
import { addMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { buildUpiPaymentLink } from './commercialGrowthEngine';
import { addDaysIst, diffDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { generateDocumentId } from './idGenerator';
import { getRetailPublicOrigin } from './siteConfig';

/** Builds BOTH the direct `upi://pay?...` intent link AND the free hosted `/pay.html?...` link. */
export function buildRetailUpiLinks(input: {
  upiId: string;
  shopName: string;
  amountINR?: number; // Omit for static Shop QR; provide for Bill-Amount QR
  billNumber?: string;
  hostedOrigin?: string;
}): { upiUri: string; hostedPayUrl: string; mode: 'SHOP_QR' | 'BILL_QR' } {
  const mode: 'SHOP_QR' | 'BILL_QR' = typeof input.amountINR === 'number' && input.amountINR > 0 ? 'BILL_QR' : 'SHOP_QR';
  const note = input.billNumber ? `Bill ${input.billNumber}` : `${input.shopName} UPI`;
  const upiUri = buildUpiPaymentLink({
    upiId: input.upiId,
    payeeName: input.shopName,
    amountINR: mode === 'BILL_QR' ? input.amountINR : undefined,
    note,
    referenceId: input.billNumber
  });

  const params = new URLSearchParams();
  params.set('pa', input.upiId.trim());
  params.set('pn', input.shopName.trim() || 'RetailFlow Shop');
  if (mode === 'BILL_QR' && input.amountINR) {
    params.set('am', roundMoney(input.amountINR).toFixed(2));
  }
  if (note) params.set('tn', note);
  if (input.billNumber) params.set('tr', input.billNumber);

  const origin = getRetailPublicOrigin(input.hostedOrigin);
  const hostedPayUrl = `${origin.replace(/\/$/, '')}/pay.html?${params.toString()}`;
  return { upiUri, hostedPayUrl, mode };
}

/**
 * Validates a Split Tender settlement across Cash, UPI, Card, Wallet, Voucher, Cheque, Advance & Khata:
 * - Card tender MUST ONLY contain approval code & last 4 digits (strictly rejects >4 digits / full card numbers!).
 * - UPI tender confirmed by cashier is ALWAYS stamped `bankMatchStatus: 'UNCONFIRMED'` until matched against bank data!
 * - Cash overpayment returns exact `cashChangeReturnedINR`.
 * - Enforces Khata credit limit unless explicit `creditLimitOverrideReason` (>= 5 chars) is provided.
 */
export function validateAndBuildSplitTenderPayment(input: {
  billId?: string;
  billNumber?: string;
  outletId: string;
  tillId: string;
  totalBillAmountINR: number;
  tenders: RetailTenderLine[];
  customerName: string;
  customerMobile?: string;
  khataCustomer?: RetailKhataCustomer | null;
  creditLimitOverrideReason?: string;
  cashierUid: string;
  cashierName: string;
  dateIso?: string;
}):
  | {
      ok: true;
      paymentRecord: RetailPaymentRecord;
      journalEntry: JournalEntry;
      khataCreditAddedINR: number;
      cashChangeReturnedINR: number;
    }
  | { ok: false; error: string } {
  const billTotal = roundMoney(Math.max(0, input.totalBillAmountINR));
  if (input.tenders.length === 0) {
    return { ok: false, error: 'Add at least one payment tender line.' };
  }

  const normalizedTenders: RetailTenderLine[] = [];
  let cashSum = 0;
  let nonCashSum = 0;
  let khataSum = 0;

  for (const t of input.tenders) {
    const amt = roundMoney(t.amountINR);
    if (!Number.isFinite(amt) || amt <= 0) {
      return { ok: false, error: `Tender amount for ${t.mode} must be greater than ₹0.` };
    }

    if (t.mode === 'CARD') {
      const last4 = (t.cardLast4Digits || '').trim();
      const approval = (t.cardApprovalCode || '').trim();
      if (!/^\d{4}$/.test(last4)) {
        return { ok: false, error: 'Card tender must record ONLY the last 4 digits (never full card number).' };
      }
      if (approval.length < 3) {
        return { ok: false, error: 'Card tender requires the EDC machine approval code.' };
      }
      normalizedTenders.push({
        ...t,
        amountINR: amt,
        cardLast4Digits: last4,
        cardApprovalCode: approval
      });
      nonCashSum = addMoney(nonCashSum, amt);
    } else if (t.mode === 'UPI') {
      // Cashier "Received" confirmation marks UPI as UNCONFIRMED until matched with bank data!
      normalizedTenders.push({
        ...t,
        amountINR: amt,
        upiType: t.upiType ?? 'BILL_QR',
        upiCashierConfirmed: t.upiCashierConfirmed !== false,
        bankMatchStatus: 'UNCONFIRMED'
      });
      nonCashSum = addMoney(nonCashSum, amt);
    } else if (t.mode === 'CASH') {
      const tendered = typeof t.cashTenderedINR === 'number' && t.cashTenderedINR >= amt ? roundMoney(t.cashTenderedINR) : amt;
      normalizedTenders.push({
        ...t,
        amountINR: amt,
        cashTenderedINR: tendered,
        cashChangeINR: roundMoney(subMoney(tendered, amt))
      });
      cashSum = addMoney(cashSum, amt);
    } else if (t.mode === 'KHATA') {
      khataSum = addMoney(khataSum, amt);
      normalizedTenders.push({ ...t, amountINR: amt });
      nonCashSum = addMoney(nonCashSum, amt);
    } else if (t.mode === 'CHEQUE') {
      if (!(t.chequeNumber || '').trim()) {
        return { ok: false, error: 'Cheque tender requires a cheque number.' };
      }
      normalizedTenders.push({
        ...t,
        amountINR: amt,
        chequeStatus: t.chequeStatus ?? 'POST_DATED'
      });
      nonCashSum = addMoney(nonCashSum, amt);
    } else {
      normalizedTenders.push({ ...t, amountINR: amt });
      nonCashSum = addMoney(nonCashSum, amt);
    }
  }

  const totalCovered = addMoney(cashSum, nonCashSum);
  if (toPaise(totalCovered) < toPaise(billTotal)) {
    const short = roundMoney(subMoney(billTotal, totalCovered));
    return {
      ok: false,
      error: `Split tender is short by ${formatINR(short)} (covered ${formatINR(totalCovered)} of ${formatINR(billTotal)}).`
    };
  }
  if (toPaise(nonCashSum) > toPaise(billTotal)) {
    return {
      ok: false,
      error: `Non-cash tenders (${formatINR(nonCashSum)}) cannot exceed bill total (${formatINR(billTotal)}).`
    };
  }

  // Enforce Khata Credit Limit!
  if (khataSum > 0 && input.khataCustomer) {
    const projectedBalance = addMoney(input.khataCustomer.currentBalanceINR, khataSum);
    if (input.khataCustomer.creditLimitINR > 0 && projectedBalance > input.khataCustomer.creditLimitINR) {
      const overrideReason = (input.creditLimitOverrideReason || '').trim();
      if (overrideReason.length < 5) {
        return {
          ok: false,
          error: `Khata credit limit exceeded for ${input.khataCustomer.name} (new balance ${formatINR(projectedBalance)} > limit ${formatINR(input.khataCustomer.creditLimitINR)}). Enter an override reason (>= 5 chars) to proceed.`
        };
      }
    }
  }

  // Compute exact cash change (cash overpayment + individual cash tendered change)
  const excessCash = roundMoney(Math.max(0, subMoney(totalCovered, billTotal)));
  const cashAppliedToBill = roundMoney(Math.max(0, subMoney(cashSum, excessCash)));
  const extraCashTenderedChange = sumMoney(
    normalizedTenders.filter((t) => t.mode === 'CASH').map((t) => t.cashChangeINR ?? 0)
  );
  const cashChangeReturnedINR = addMoney(excessCash, extraCashTenderedChange);

  const dateIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const payId = generateDocumentId('rpay');

  const paymentRecord: RetailPaymentRecord = {
    id: payId,
    billId: input.billId,
    billNumber: input.billNumber,
    outletId: input.outletId,
    tillId: input.tillId,
    date: dateIso,
    createdAt: nowIst,
    customerMobile: input.customerMobile,
    customerName: input.customerName || 'Walk-In Customer',
    totalBillAmountINR: billTotal,
    tenders: normalizedTenders,
    totalPaidNowINR: roundMoney(subMoney(billTotal, khataSum)),
    khataCreditAddedINR: khataSum,
    cashChangeReturnedINR,
    cashierUid: input.cashierUid,
    cashierName: input.cashierName,
    syncStatus: 'LOCAL_ONLY'
  };

  // Build balanced Double-Entry Journal posting EVERY tender cleanly into the shared accounting ledger!
  const bankUpiCardWalletSum = sumMoney(
    normalizedTenders
      .filter((t) => t.mode === 'UPI' || t.mode === 'CARD' || t.mode === 'WALLET' || t.mode === 'CHEQUE')
      .map((t) => t.amountINR)
  );
  const voucherAdvanceSum = sumMoney(
    normalizedTenders
      .filter((t) => t.mode === 'VOUCHER' || t.mode === 'ADVANCE')
      .map((t) => t.amountINR)
  );

  const jLines: JournalEntry['lines'] = [];
  if (cashAppliedToBill > 0) {
    jLines.push({ accountCode: '1000', accountName: 'Cash in Hand', accountType: 'ASSET', debit: cashAppliedToBill, credit: 0 });
  }
  if (bankUpiCardWalletSum > 0) {
    jLines.push({ accountCode: '1010', accountName: 'Bank & UPI Accounts', accountType: 'ASSET', debit: bankUpiCardWalletSum, credit: 0 });
  }
  if (khataSum > 0) {
    jLines.push({ accountCode: '1100', accountName: 'Accounts Receivable (Consumer Khata)', accountType: 'ASSET', debit: khataSum, credit: 0 });
  }
  if (voucherAdvanceSum > 0) {
    jLines.push({ accountCode: '2000', accountName: 'Voucher / Customer Advance Redeemed', accountType: 'LIABILITY', debit: voucherAdvanceSum, credit: 0 });
  }
  jLines.push({
    accountCode: '4000',
    accountName: 'Sales Revenue (RetailFlow Split Tender)',
    accountType: 'REVENUE',
    debit: 0,
    credit: billTotal
  });

  const journalEntry: JournalEntry = {
    id: `${payId}_jv`,
    voucherNumber: `RF-PAY-${payId.slice(-6).toUpperCase()}`,
    date: dateIso,
    sourceType: 'RETAILER_PAYMENT',
    sourceId: payId,
    narration: `RetailFlow Split Payment ${input.billNumber || payId} (${normalizedTenders.map((t) => `${t.mode} ${formatINR(t.amountINR)}`).join(' + ')})`,
    lines: jLines,
    totalDebit: billTotal,
    totalCredit: billTotal,
    createdBy: input.cashierName
  };

  return {
    ok: true,
    paymentRecord,
    journalEntry,
    khataCreditAddedINR: khataSum,
    cashChangeReturnedINR
  };
}

/**
 * Allocates a Khata Part Payment to the OLDEST unpaid bills first (FIFO):
 * - Supports Settlement Discount & Write-Off (strictly requiring exceptionNote >= 5 chars for write-offs or settlement discounts).
 * - Any leftover amount above open bills is stored safely as `unallocatedAdvanceINR`!
 * - Posts a balanced JournalEntry into the shared accounting ledger.
 */
export function allocateRetailKhataPayment(input: {
  customer: RetailKhataCustomer;
  openBills: RetailKhataBillItem[];
  paymentAmountINR: number;
  paymentMode: RetailTenderMode;
  referenceNo?: string;
  settlementDiscountINR?: number;
  writeOffAmountINR?: number;
  exceptionNote?: string;
  recordedBy: string;
  dateIso?: string;
}):
  | {
      ok: true;
      updatedCustomer: RetailKhataCustomer;
      updatedBills: RetailKhataBillItem[];
      ledgerEntry: RetailKhataLedgerEntry;
      allocatedBillIds: string[];
      unallocatedAmountINR: number;
      journalEntry: JournalEntry;
    }
  | { ok: false; error: string } {
  const payAmt = roundMoney(Math.max(0, input.paymentAmountINR));
  const discAmt = roundMoney(Math.max(0, input.settlementDiscountINR ?? 0));
  const writeOffAmt = roundMoney(Math.max(0, input.writeOffAmountINR ?? 0));
  const totalRelief = sumMoney([payAmt, discAmt, writeOffAmt]);

  if (totalRelief <= 0) {
    return { ok: false, error: 'Enter a payment, settlement discount, or write-off amount greater than ₹0.' };
  }
  if ((writeOffAmt > 0 || discAmt > 0) && (input.exceptionNote || '').trim().length < 5) {
    return {
      ok: false,
      error: 'Settlement discount and write-off strictly require an exception note (at least 5 characters).'
    };
  }

  const todayIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();

  // Sort oldest bills first (FIFO by date, then billNumber)
  const sortedBills = [...input.openBills].sort(
    (a, b) => a.date.localeCompare(b.date) || a.billNumber.localeCompare(b.billNumber)
  );

  let pool = totalRelief;
  const allocatedBillIds: string[] = [];
  const updatedBills: RetailKhataBillItem[] = sortedBills.map((b) => {
    if (b.balanceDueINR <= 0 || b.status === 'PAID' || b.status === 'WRITTEN_OFF' || pool <= 0) {
      return b;
    }
    const applyAmt = roundMoney(Math.min(b.balanceDueINR, pool));
    pool = roundMoney(subMoney(pool, applyAmt));
    const nextPaid = addMoney(b.paidAmountINR, applyAmt);
    const nextBal = roundMoney(subMoney(b.balanceDueINR, applyAmt));
    allocatedBillIds.push(b.billId);
    const nextStatus: RetailKhataBillItem['status'] =
      nextBal <= 0
        ? (writeOffAmt > 0 && payAmt === 0 ? 'WRITTEN_OFF' : 'PAID')
        : 'PARTIAL';
    return {
      ...b,
      paidAmountINR: nextPaid,
      balanceDueINR: nextBal,
      status: nextStatus
    };
  });

  const unallocatedAmountINR = roundMoney(Math.max(0, pool));
  const remainingOpenSum = sumMoney(
    updatedBills.filter((b) => b.status !== 'PAID' && b.status !== 'WRITTEN_OFF').map((b) => b.balanceDueINR)
  );
  const nextBalanceINR =
    sortedBills.length > 0
      ? remainingOpenSum
      : roundMoney(Math.max(0, subMoney(input.customer.currentBalanceINR, totalRelief)));
  const nextAdvanceINR = addMoney(input.customer.unallocatedAdvanceINR, unallocatedAmountINR);

  const oldestUnpaid = updatedBills.find((b) => b.balanceDueINR > 0);
  const updatedCustomer: RetailKhataCustomer = {
    ...input.customer,
    currentBalanceINR: nextBalanceINR,
    unallocatedAdvanceINR: nextAdvanceINR,
    lastPaymentDate: todayIso,
    oldestUnpaidDueDate: oldestUnpaid?.dueDate
  };

  const entryKind: RetailKhataLedgerEntry['kind'] =
    writeOffAmt > 0 && payAmt === 0
      ? 'WRITE_OFF'
      : discAmt > 0 && payAmt === 0
        ? 'SETTLEMENT_DISCOUNT'
        : unallocatedAmountINR > 0 && allocatedBillIds.length === 0
          ? 'ADVANCE_BOOKING'
          : 'PAYMENT';

  const entryId = generateDocumentId('rkh');
  const ledgerEntry: RetailKhataLedgerEntry = {
    id: entryId,
    customerId: input.customer.id,
    customerName: input.customer.name,
    customerMobile: input.customer.mobile,
    date: todayIso,
    createdAt: nowIst,
    kind: entryKind,
    amountINR: payAmt > 0 ? payAmt : totalRelief,
    paymentMode: input.paymentMode,
    referenceNo: input.referenceNo?.trim() || undefined,
    allocatedBillIds,
    unallocatedAmountINR,
    settlementDiscountINR: discAmt > 0 ? discAmt : undefined,
    exceptionNote: input.exceptionNote?.trim() || undefined,
    runningBalanceINR: nextBalanceINR,
    recordedBy: input.recordedBy,
    syncStatus: 'LOCAL_ONLY'
  };

  // Balanced shared accounting JournalEntry
  const jLines: JournalEntry['lines'] = [];
  if (payAmt > 0) {
    const debitAcc = input.paymentMode === 'CASH' ? '1000' : '1010';
    const debitName = input.paymentMode === 'CASH' ? 'Cash in Hand' : 'Bank & UPI Accounts';
    jLines.push({ accountCode: debitAcc, accountName: debitName, accountType: 'ASSET', debit: payAmt, credit: 0 });
  }
  const expensePart = addMoney(discAmt, writeOffAmt);
  if (expensePart > 0) {
    jLines.push({
      accountCode: '5100',
      accountName: writeOffAmt > 0 ? 'Bad Debt Write-Off / Settlement Discount' : 'Settlement Discount Allowed',
      accountType: 'EXPENSE',
      debit: expensePart,
      credit: 0
    });
  }
  const creditToAr = roundMoney(subMoney(totalRelief, unallocatedAmountINR));
  if (creditToAr > 0) {
    jLines.push({
      accountCode: '1100',
      accountName: 'Accounts Receivable (Consumer Khata)',
      accountType: 'ASSET',
      debit: 0,
      credit: creditToAr
    });
  }
  if (unallocatedAmountINR > 0) {
    jLines.push({
      accountCode: '2000',
      accountName: 'Customer Unallocated Advance',
      accountType: 'LIABILITY',
      debit: 0,
      credit: unallocatedAmountINR
    });
  }

  const journalEntry: JournalEntry = {
    id: `${entryId}_jv`,
    voucherNumber: `RF-KH-${entryId.slice(-6).toUpperCase()}`,
    date: todayIso,
    sourceType: 'RETAILER_PAYMENT',
    sourceId: entryId,
    narration: `Khata ${entryKind} — ${input.customer.name} (${formatINR(totalRelief)})${input.exceptionNote ? ` • ${input.exceptionNote.trim()}` : ''}`,
    lines: jLines,
    totalDebit: totalRelief,
    totalCredit: totalRelief,
    createdBy: input.recordedBy
  };

  return {
    ok: true,
    updatedCustomer,
    updatedBills,
    ledgerEntry,
    allocatedBillIds,
    unallocatedAmountINR,
    journalEntry
  };
}

export interface WhoToCallItem {
  customerId: string;
  name: string;
  mobile: string;
  accountType: RetailKhataCustomer['accountType'];
  balanceDueINR: number;
  creditLimitINR: number;
  daysOverdue: number;
  priority: 'HIGH' | 'MEDIUM';
  reasonEn: string;
  reasonHinglish: string;
  callHref: string;
  whatsappHref: string;
}

export function buildWhoToCallTodayList(input: {
  customers: RetailKhataCustomer[];
  shopName: string;
  upiId?: string;
  asOfDateIso?: string;
  lang?: AppLanguage;
}): WhoToCallItem[] {
  const today = input.asOfDateIso ?? getIstDateIso();
  const dayOfMonth = Number.parseInt(today.slice(8, 10), 10) || 1;
  const out: WhoToCallItem[] = [];

  for (const c of input.customers) {
    if (!c.active || c.currentBalanceINR <= 0) continue;
    const daysOverdue = c.oldestUnpaidDueDate ? Math.max(0, diffDaysIst(c.oldestUnpaidDueDate, today)) : 0;
    const utilPct = c.creditLimitINR > 0 ? Math.round((c.currentBalanceINR / c.creditLimitINR) * 100) : 0;
    const isMonthlyDue = c.accountType === 'MONTHLY_PAY_LATER' && dayOfMonth >= (c.billingDayOfMonth ?? 1);

    if (daysOverdue > 0 || utilPct >= 80 || isMonthlyDue) {
      const priority: WhoToCallItem['priority'] = daysOverdue >= 15 || utilPct >= 95 ? 'HIGH' : 'MEDIUM';
      const reasonEn =
        daysOverdue > 0
          ? `Overdue by ${daysOverdue} day(s) • Balance ${formatINR(c.currentBalanceINR)}`
          : isMonthlyDue
            ? `Monthly Pay-Later bill due (day ${c.billingDayOfMonth ?? 1})`
            : `Credit limit ${utilPct}% used`;
      const reasonHinglish =
        daysOverdue > 0
          ? `${daysOverdue} दिन से Overdue • बकाया ${formatINR(c.currentBalanceINR)}`
          : isMonthlyDue
            ? `मासिक खाता देय है (तारीख़ ${c.billingDayOfMonth ?? 1})`
            : `क्रेडिट लिमिट ${utilPct}% उपयोग हो चुकी है`;

      const { url } = buildKhataWhatsAppReminder({
        customer: c,
        shopName: input.shopName,
        upiId: input.upiId,
        lang: input.lang
      });
      const phone = normalizeIndianPhoneForLinks(c.mobile);

      out.push({
        customerId: c.id,
        name: c.name,
        mobile: c.mobile,
        accountType: c.accountType,
        balanceDueINR: c.currentBalanceINR,
        creditLimitINR: c.creditLimitINR,
        daysOverdue,
        priority,
        reasonEn,
        reasonHinglish,
        callHref: `tel:+${phone}`,
        whatsappHref: url
      });
    }
  }

  return out.sort((a, b) => b.daysOverdue - a.daysOverdue || b.balanceDueINR - a.balanceDueINR);
}

export function buildKhataWhatsAppReminder(input: {
  customer: RetailKhataCustomer;
  shopName: string;
  upiId?: string;
  lang?: AppLanguage;
}): { url: string; messageText: string } {
  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  const payLink = input.upiId
    ? buildRetailUpiLinks({
        upiId: input.upiId,
        shopName: input.shopName,
        amountINR: input.customer.currentBalanceINR,
        billNumber: `KHATA-${input.customer.mobile.slice(-4)}`
      }).hostedPayUrl
    : '';

  const messageText = isHi
    ? `नमस्ते ${input.customer.name} जी, ${input.shopName} में आपका बकाया खाता ${formatINR(input.customer.currentBalanceINR)} है।${payLink ? ` तुरंत UPI से भुगतान करें: ${payLink}` : ''}`
    : `Namaste ${input.customer.name}, gentle reminder for your pending khata balance of ${formatINR(input.customer.currentBalanceINR)} with ${input.shopName}.${payLink ? ` Pay via UPI: ${payLink}` : ''}`;

  const phone = normalizeIndianPhoneForLinks(input.customer.mobile);
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/?text=${encodeURIComponent(messageText)}`;
  return { url, messageText };
}

export function computeNextMonthlyDueDate(asOfDateIso: string = getIstDateIso(), billingDay: number = 5): string {
  const cleanDay = Math.max(1, Math.min(28, Math.floor(billingDay)));
  const nextMonthApprox = addDaysIst(`${asOfDateIso.slice(0, 7)}-01`, 32);
  return `${nextMonthApprox.slice(0, 7)}-${String(cleanDay).padStart(2, '0')}`;
}
