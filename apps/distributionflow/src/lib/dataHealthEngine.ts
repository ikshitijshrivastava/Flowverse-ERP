import {
  AppLanguage,
  CreditNote,
  GSTInvoice,
  InventoryBatch,
  PaymentReceipt,
  PrincipalClaim,
  Retailer,
  StockMovement
} from '../types/domain';
import { addMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { formatINR } from './indianFormat';
import { getIstDateTimeIso } from './istDate';

export type DataHealthCheckId =
  | 'INVOICE_VS_RETAILER_LEDGER'
  | 'STOCK_MOVEMENTS_VS_BATCHES'
  | 'PAYMENTS_VS_OUTSTANDING'
  | 'CLAIMS_VS_STATUS'
  | 'GST_TOTALS_VS_INVOICES';

export type DataHealthFixAction =
  | {
      kind: 'SYNC_RETAILER_OUTSTANDING';
      retailerId: string;
      expectedBalance: number;
    }
  | {
      kind: 'SYNC_BATCH_QTY';
      batchId: string;
      expectedQty: number;
    }
  | {
      kind: 'FIX_INVOICE_BALANCE_PARITY';
      invoiceId: string;
      expectedBalanceDue: number;
      expectedStatus: GSTInvoice['status'];
    }
  | {
      kind: 'FIX_PAYMENT_UNALLOCATED';
      paymentId: string;
      expectedUnallocated: number;
    }
  | {
      kind: 'NORMALIZE_CLAIM_SETTLEMENT';
      claimId: string;
      expectedSettledAmount: number | undefined;
    }
  | {
      kind: 'RECALC_INVOICE_GST_TOTALS';
      invoiceId: string;
      totalTaxableValue: number;
      totalCgst: number;
      totalSgst: number;
      totalIgst: number;
      totalCess: number;
      grandTotal: number;
      balanceDue: number;
      status: GSTInvoice['status'];
    };

export interface DataHealthMismatch {
  id: string;
  checkId: DataHealthCheckId;
  severity: 'HIGH' | 'MEDIUM';
  entityType: 'retailer' | 'inventory_batch' | 'invoice' | 'payment' | 'principal_claim';
  entityId: string;
  entityLabel: string;
  expectedLabel: string;
  actualLabel: string;
  differenceLabel: string;
  summary: string;
  explanation: string;
  fixable: boolean;
  fixLabel?: string;
  fixAction?: DataHealthFixAction;
}

export interface DataHealthCheckSummary {
  checkId: DataHealthCheckId;
  title: string;
  subtitle: string;
  checkedCount: number;
  mismatchCount: number;
  status: 'PASS' | 'WARN';
}

export interface DataHealthReport {
  checkedAtIst: string;
  healthScorePct: number;
  totalChecks: number;
  passedChecks: number;
  totalMismatches: number;
  checks: DataHealthCheckSummary[];
  mismatches: DataHealthMismatch[];
  claimTotals: {
    totalClaimed: number;
    settledTotal: number;
    pendingTotal: number;
    rejectedTotal: number;
  };
}

export interface DataHealthInput {
  retailers: Retailer[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  batches: InventoryBatch[];
  stockMovements: StockMovement[];
  claims: PrincipalClaim[];
}

function dhText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

const TOLERANCE_PAISE = 5;

export function runDataHealthCheck(input: DataHealthInput, lang: AppLanguage = 'en'): DataHealthReport {
  const mismatches: DataHealthMismatch[] = [];

  // CHECK 1: Invoice totals vs Retailer ledger
  const activeInvoicesByRetailer = new Map<string, number>();
  for (const inv of input.invoices) {
    if (inv.status === 'CANCELLED') continue;
    const prev = activeInvoicesByRetailer.get(inv.retailerId) ?? 0;
    activeInvoicesByRetailer.set(inv.retailerId, addMoney(prev, Math.max(0, inv.balanceDue)));
  }

  const unallocatedAdvanceByRetailer = new Map<string, number>();
  for (const p of input.payments) {
    if (p.reconciliationStatus !== 'RECONCILED') continue;
    const unalloc = Math.max(0, p.unallocatedAmount ?? 0);
    if (unalloc > 0) {
      unallocatedAdvanceByRetailer.set(
        p.retailerId,
        addMoney(unallocatedAdvanceByRetailer.get(p.retailerId) ?? 0, unalloc)
      );
    }
  }

  let check1Mismatches = 0;
  for (const ret of input.retailers) {
    const openInvSum = activeInvoicesByRetailer.get(ret.id) ?? 0;
    const unallocAdv = unallocatedAdvanceByRetailer.get(ret.id) ?? 0;
    const expectedBalance = roundMoney(Math.max(0, subMoney(openInvSum, unallocAdv)));
    const actualBalance = roundMoney(ret.outstandingBalance);
    const diffPaise = Math.abs(toPaise(expectedBalance) - toPaise(actualBalance));

    if (diffPaise > TOLERANCE_PAISE) {
      check1Mismatches += 1;
      const diffINR = roundMoney(actualBalance - expectedBalance);
      mismatches.push({
        id: `chk1_${ret.id}`,
        checkId: 'INVOICE_VS_RETAILER_LEDGER',
        severity: 'HIGH',
        entityType: 'retailer',
        entityId: ret.id,
        entityLabel: ret.name,
        expectedLabel: formatINR(expectedBalance),
        actualLabel: formatINR(actualBalance),
        differenceLabel: `${diffINR >= 0 ? '+' : ''}${formatINR(diffINR)}`,
        summary: dhText(
          lang,
          `${ret.name}: Ledger shows ${formatINR(actualBalance)}, but open bills minus advances equal ${formatINR(expectedBalance)}.`,
          `${ret.name}: Ledger में ${formatINR(actualBalance)} दिख रहा है, जबकि बकाया bills (एडवांस घटाकर) ${formatINR(expectedBalance)} हैं।`
        ),
        explanation: dhText(
          lang,
          `Open non-cancelled invoice balances total ${formatINR(openInvSum)} minus ${formatINR(unallocAdv)} unallocated advance = ${formatINR(expectedBalance)}. Tapping "Fix" recalculates and saves this retailer's outstanding balance cleanly.`,
          `सभी सक्रिय bills का बकाया ${formatINR(openInvSum)} है (एडवांस ${formatINR(unallocAdv)} घटाकर = ${formatINR(expectedBalance)})। "ठीक करें" दबाने पर इस retailer का बकाया सही होकर सेव हो जाएगा।`
        ),
        fixable: true,
        fixLabel: dhText(lang, 'Fix Balance', 'बकाया ठीक करें'),
        fixAction: {
          kind: 'SYNC_RETAILER_OUTSTANDING',
          retailerId: ret.id,
          expectedBalance
        }
      });
    }
  }

  // CHECK 2: Stock movements vs Batch balances
  const movementSumByBatch = new Map<string, number>();
  const movementCountByBatch = new Map<string, number>();
  for (const mv of input.stockMovements) {
    movementSumByBatch.set(mv.batchId, (movementSumByBatch.get(mv.batchId) ?? 0) + mv.quantityDelta);
    movementCountByBatch.set(mv.batchId, (movementCountByBatch.get(mv.batchId) ?? 0) + 1);
  }

  let check2Mismatches = 0;
  for (const batch of input.batches) {
    const mvCount = movementCountByBatch.get(batch.id) ?? 0;
    if (mvCount > 0) {
      const expectedQty = movementSumByBatch.get(batch.id) ?? 0;
      if (expectedQty !== batch.qtyAvailable) {
        check2Mismatches += 1;
        const diff = batch.qtyAvailable - expectedQty;
        const canAutoFix = expectedQty >= 0;
        mismatches.push({
          id: `chk2_${batch.id}`,
          checkId: 'STOCK_MOVEMENTS_VS_BATCHES',
          severity: 'HIGH',
          entityType: 'inventory_batch',
          entityId: batch.id,
          entityLabel: `${batch.batchNumber} (${batch.skuId})`,
          expectedLabel: `${expectedQty} units`,
          actualLabel: `${batch.qtyAvailable} units`,
          differenceLabel: `${diff >= 0 ? '+' : ''}${diff} units`,
          summary: dhText(
            lang,
            `Batch ${batch.batchNumber}: Current stock is ${batch.qtyAvailable}, but ${mvCount} stock movement(s) sum to ${expectedQty}.`,
            `Batch ${batch.batchNumber}: अभी stock ${batch.qtyAvailable} है, जबकि ${mvCount} stock movements का जोड़ ${expectedQty} है।`
          ),
          explanation: dhText(
            lang,
            `Sum of all IN/OUT stock movement entries for batch ${batch.batchNumber} is ${expectedQty} units vs batch balance ${batch.qtyAvailable}. ${canAutoFix ? 'Tapping "Fix" syncs the batch quantity to match the movement ledger.' : 'Because the movement total is negative, record the missing GRN or run a Physical Stock Count instead.'}`,
            `Batch ${batch.batchNumber} के सभी stock movements का जोड़ ${expectedQty} है, जबकि बैच बैलेंस ${batch.qtyAvailable} है। ${canAutoFix ? '"ठीक करें" दबाने पर बैच बैलेंस सही हो जाएगा।' : 'जोड़ नेगेटिव है — कृपया GRN दर्ज करें या Stock गिनती करें।'}`
          ),
          fixable: canAutoFix,
          fixLabel: canAutoFix ? dhText(lang, 'Sync Stock Qty', 'Stock ठीक करें') : undefined,
          fixAction: canAutoFix
            ? { kind: 'SYNC_BATCH_QTY', batchId: batch.id, expectedQty }
            : undefined
        });
      }
    } else if (batch.qtyAvailable < 0) {
      check2Mismatches += 1;
      mismatches.push({
        id: `chk2_neg_${batch.id}`,
        checkId: 'STOCK_MOVEMENTS_VS_BATCHES',
        severity: 'MEDIUM',
        entityType: 'inventory_batch',
        entityId: batch.id,
        entityLabel: `${batch.batchNumber} (${batch.skuId})`,
        expectedLabel: '>= 0 units',
        actualLabel: `${batch.qtyAvailable} units`,
        differenceLabel: `${batch.qtyAvailable} units`,
        summary: dhText(
          lang,
          `Batch ${batch.batchNumber} has negative stock (${batch.qtyAvailable} units) from an exception sale.`,
          `Batch ${batch.batchNumber} में नेगेटिव stock (${batch.qtyAvailable} यूनिट) है।`
        ),
        explanation: dhText(
          lang,
          'Negative stock means goods were billed before the supplier purchase bill (GRN) was entered. Record the purchase bill to clear negative stock automatically.',
          'नेगेटिव stock का अर्थ है कि खरीद बिल (GRN) चढ़ाने से पहले माल बेचा गया। नया खरीद बिल दर्ज करते ही यह अपने आप ठीक हो जाएगा।'
        ),
        fixable: false
      });
    }
  }

  // CHECK 3: Payments vs Outstanding
  let check3Mismatches = 0;
  for (const inv of input.invoices) {
    if (inv.status === 'CANCELLED') continue;
    const expectedBalanceDue = roundMoney(Math.max(0, subMoney(inv.grandTotal, inv.amountPaid)));
    const expectedStatus: GSTInvoice['status'] =
      toPaise(expectedBalanceDue) === 0
        ? 'PAID'
        : toPaise(inv.amountPaid) > 0
          ? 'PARTIAL'
          : 'UNPAID';
    const balanceDrift = Math.abs(toPaise(inv.balanceDue) - toPaise(expectedBalanceDue)) > TOLERANCE_PAISE;
    const statusDrift = inv.status !== expectedStatus;

    if (balanceDrift || statusDrift) {
      check3Mismatches += 1;
      const diffINR = roundMoney(inv.balanceDue - expectedBalanceDue);
      mismatches.push({
        id: `chk3_inv_${inv.id}`,
        checkId: 'PAYMENTS_VS_OUTSTANDING',
        severity: 'HIGH',
        entityType: 'invoice',
        entityId: inv.id,
        entityLabel: `${inv.invoiceNumber} (${inv.retailerName})`,
        expectedLabel: `${formatINR(expectedBalanceDue)} (${expectedStatus})`,
        actualLabel: `${formatINR(inv.balanceDue)} (${inv.status})`,
        differenceLabel: balanceDrift ? `${diffINR >= 0 ? '+' : ''}${formatINR(diffINR)}` : `Status: ${inv.status} → ${expectedStatus}`,
        summary: dhText(
          lang,
          `Invoice ${inv.invoiceNumber}: Grand Total ${formatINR(inv.grandTotal)} − Paid ${formatINR(inv.amountPaid)} should leave ${formatINR(expectedBalanceDue)} (${expectedStatus}), not ${formatINR(inv.balanceDue)} (${inv.status}).`,
          `Bill ${inv.invoiceNumber}: कुल ${formatINR(inv.grandTotal)} − जमा ${formatINR(inv.amountPaid)} = बकाया ${formatINR(expectedBalanceDue)} (${expectedStatus}) होना चाहिए, पर ${formatINR(inv.balanceDue)} (${inv.status}) है।`
        ),
        explanation: dhText(
          lang,
          'Every open invoice must satisfy Balance Due = Grand Total − Amount Paid, with status PAID when ₹0 is left, PARTIAL when partly paid, and UNPAID when ₹0 is paid. Tapping "Fix" restores exact parity.',
          'हर bill में बकाया = कुल राशि − जमा राशि होना चाहिए। "ठीक करें" दबाने पर bill का बकाया व स्टेटस बिल्कुल सही हो जाएगा।'
        ),
        fixable: true,
        fixLabel: dhText(lang, 'Fix Bill Parity', 'Bill बैलेंस ठीक करें'),
        fixAction: {
          kind: 'FIX_INVOICE_BALANCE_PARITY',
          invoiceId: inv.id,
          expectedBalanceDue,
          expectedStatus
        }
      });
    }
  }

  for (const pay of input.payments) {
    if (pay.reconciliationStatus === 'REVERSED') continue;
    const unalloc = pay.unallocatedAmount ?? 0;
    if (unalloc < 0 || toPaise(unalloc) > toPaise(pay.amount)) {
      check3Mismatches += 1;
      const clamped = roundMoney(Math.max(0, Math.min(pay.amount, unalloc)));
      mismatches.push({
        id: `chk3_pay_${pay.id}`,
        checkId: 'PAYMENTS_VS_OUTSTANDING',
        severity: 'MEDIUM',
        entityType: 'payment',
        entityId: pay.id,
        entityLabel: `Receipt ${pay.referenceNo || pay.id}`,
        expectedLabel: `₹0.00 – ${formatINR(pay.amount)}`,
        actualLabel: formatINR(unalloc),
        differenceLabel: formatINR(roundMoney(unalloc - clamped)),
        summary: dhText(
          lang,
          `Payment ${pay.referenceNo}: Unallocated advance (${formatINR(unalloc)}) is outside receipt amount (${formatINR(pay.amount)}).`,
          `Payment ${pay.referenceNo}: Unallocated राशि (${formatINR(unalloc)}) रसीद राशि (${formatINR(pay.amount)}) की सीमा से बाहर है।`
        ),
        explanation: dhText(
          lang,
          'Unallocated advance on a receipt cannot be negative or higher than the amount collected. Tapping "Fix" clamps it cleanly within valid bounds.',
          'रसीद पर बचा एडवांस नेगेटिव या प्राप्त राशि से अधिक नहीं हो सकता। "ठीक करें" दबाने पर यह सही सीमा में सेट हो जाएगा।'
        ),
        fixable: true,
        fixLabel: dhText(lang, 'Fix Receipt', 'रसीद ठीक करें'),
        fixAction: {
          kind: 'FIX_PAYMENT_UNALLOCATED',
          paymentId: pay.id,
          expectedUnallocated: clamped
        }
      });
    }
  }

  // CHECK 4: Claim totals vs Claim status
  let check4Mismatches = 0;
  let totalClaimed = 0;
  let settledTotal = 0;
  let pendingTotal = 0;
  let rejectedTotal = 0;

  for (const clm of input.claims) {
    totalClaimed = addMoney(totalClaimed, Math.max(0, clm.amount));
    if (clm.status === 'SETTLED') settledTotal = addMoney(settledTotal, clm.settledAmount ?? clm.amount);
    else if (clm.status === 'REJECTED') rejectedTotal = addMoney(rejectedTotal, clm.amount);
    else pendingTotal = addMoney(pendingTotal, clm.amount);

    if (clm.status === 'SETTLED') {
      const settled = clm.settledAmount;
      if (settled === undefined || settled <= 0 || toPaise(settled) > toPaise(clm.amount)) {
        check4Mismatches += 1;
        const expectedSettled = roundMoney(Math.max(0, Math.min(clm.amount, settled && settled > 0 ? settled : clm.amount)));
        mismatches.push({
          id: `chk4_set_${clm.id}`,
          checkId: 'CLAIMS_VS_STATUS',
          severity: 'MEDIUM',
          entityType: 'principal_claim',
          entityId: clm.id,
          entityLabel: clm.claimNumber,
          expectedLabel: formatINR(expectedSettled),
          actualLabel: settled === undefined ? 'Missing' : formatINR(settled),
          differenceLabel: formatINR(roundMoney((settled ?? 0) - expectedSettled)),
          summary: dhText(
            lang,
            `Claim ${clm.claimNumber} is SETTLED, but settled amount (${settled === undefined ? 'missing' : formatINR(settled)}) does not match claim amount (${formatINR(clm.amount)}).`,
            `Claim ${clm.claimNumber} SETTLED है, पर settled राशि (${settled === undefined ? 'खाली' : formatINR(settled)}) मान्य सीमा (${formatINR(clm.amount)}) में नहीं है।`
          ),
          explanation: dhText(
            lang,
            'A SETTLED principal claim must have a settledAmount between ₹0.01 and the claimed amount so Principal Net Position reports stay accurate. Tapping "Fix" sets settledAmount safely.',
            'SETTLED Claim में settled राशि ₹0.01 और Claim राशि के बीच होनी चाहिए ताकि Principal रिपोर्ट सही दिखे। "ठीक करें" दबाकर इसे सही करें।'
          ),
          fixable: true,
          fixLabel: dhText(lang, 'Fix Claim Amount', 'Claim राशि ठीक करें'),
          fixAction: {
            kind: 'NORMALIZE_CLAIM_SETTLEMENT',
            claimId: clm.id,
            expectedSettledAmount: expectedSettled
          }
        });
      }
    } else if (clm.settledAmount !== undefined && clm.settledAmount > 0) {
      check4Mismatches += 1;
      mismatches.push({
        id: `chk4_open_${clm.id}`,
        checkId: 'CLAIMS_VS_STATUS',
        severity: 'MEDIUM',
        entityType: 'principal_claim',
        entityId: clm.id,
        entityLabel: clm.claimNumber,
        expectedLabel: '₹0.00 (Not Settled)',
        actualLabel: formatINR(clm.settledAmount),
        differenceLabel: `+${formatINR(clm.settledAmount)}`,
        summary: dhText(
          lang,
          `Claim ${clm.claimNumber} has status ${clm.status}, yet carries settled amount ${formatINR(clm.settledAmount)}.`,
          `Claim ${clm.claimNumber} का स्टेटस ${clm.status} है, फिर भी उसमें ${formatINR(clm.settledAmount)} settled राशि दर्ज है।`
        ),
        explanation: dhText(
          lang,
          'Only SETTLED claims should carry a settledAmount; open or rejected claims with a settled value inflate recovery reports. Tapping "Fix" clears settledAmount on this non-settled claim.',
          'सिर्फ़ SETTLED claims में ही settled राशि होनी चाहिए। "ठीक करें" दबाने पर इस गैर-settled claim की अतिरिक्त settled राशि हट जाएगी।'
        ),
        fixable: true,
        fixLabel: dhText(lang, 'Clear Settled Value', 'अतिरिक्त राशि हटाएँ'),
        fixAction: {
          kind: 'NORMALIZE_CLAIM_SETTLEMENT',
          claimId: clm.id,
          expectedSettledAmount: undefined
        }
      });
    }
  }

  // CHECK 5: GST totals vs Invoices
  let check5Mismatches = 0;
  for (const inv of input.invoices) {
    if (inv.status === 'CANCELLED') continue;
    const hasLines = Array.isArray(inv.lines) && inv.lines.length > 0;
    const expTaxable = hasLines ? sumMoney(inv.lines.map((l) => l.taxableValue)) : roundMoney(inv.totalTaxableValue);
    const expCgst = hasLines ? sumMoney(inv.lines.map((l) => l.cgstAmount)) : roundMoney(inv.totalCgst);
    const expSgst = hasLines ? sumMoney(inv.lines.map((l) => l.sgstAmount)) : roundMoney(inv.totalSgst);
    const expIgst = hasLines ? sumMoney(inv.lines.map((l) => l.igstAmount)) : roundMoney(inv.totalIgst);
    const expCess = hasLines ? sumMoney(inv.lines.map((l) => l.cessAmount ?? 0)) : roundMoney(inv.totalCess);
    const expGrand = roundMoney(sumMoney([expTaxable, expCgst, expSgst, expIgst, expCess, inv.roundOff ?? 0]));

    const lineTaxDrift =
      Math.abs(toPaise(expTaxable) - toPaise(inv.totalTaxableValue)) > TOLERANCE_PAISE ||
      Math.abs(toPaise(expCgst) - toPaise(inv.totalCgst)) > TOLERANCE_PAISE ||
      Math.abs(toPaise(expSgst) - toPaise(inv.totalSgst)) > TOLERANCE_PAISE ||
      Math.abs(toPaise(expIgst) - toPaise(inv.totalIgst)) > TOLERANCE_PAISE ||
      Math.abs(toPaise(expCess) - toPaise(inv.totalCess)) > TOLERANCE_PAISE;
    const grandDrift = Math.abs(toPaise(expGrand) - toPaise(inv.grandTotal)) > TOLERANCE_PAISE;
    const mixedIntraInter = (toPaise(inv.totalCgst) > 0 || toPaise(inv.totalSgst) > 0) && toPaise(inv.totalIgst) > 0;

    if (lineTaxDrift || grandDrift || mixedIntraInter) {
      check5Mismatches += 1;
      const diffINR = roundMoney(inv.grandTotal - expGrand);
      const nextBal = roundMoney(Math.max(0, subMoney(expGrand, inv.amountPaid)));
      const nextStatus: GSTInvoice['status'] =
        toPaise(nextBal) === 0 ? 'PAID' : toPaise(inv.amountPaid) > 0 ? 'PARTIAL' : 'UNPAID';

      mismatches.push({
        id: `chk5_${inv.id}`,
        checkId: 'GST_TOTALS_VS_INVOICES',
        severity: 'HIGH',
        entityType: 'invoice',
        entityId: inv.id,
        entityLabel: `${inv.invoiceNumber} (${inv.retailerName})`,
        expectedLabel: formatINR(expGrand),
        actualLabel: formatINR(inv.grandTotal),
        differenceLabel: mixedIntraInter ? 'CGST/SGST + IGST mixed' : `${diffINR >= 0 ? '+' : ''}${formatINR(diffINR)}`,
        summary: dhText(
          lang,
          `Invoice ${inv.invoiceNumber}: GST breakdown totals ${formatINR(expGrand)}, but invoice header shows ${formatINR(inv.grandTotal)}.`,
          `Bill ${inv.invoiceNumber}: GST लाइन कुल ${formatINR(expGrand)} है, पर bill के मुख्य कुल में ${formatINR(inv.grandTotal)} दिख रहा है।`
        ),
        explanation: dhText(
          lang,
          `Line items sum to Taxable ${formatINR(expTaxable)} + CGST ${formatINR(expCgst)} + SGST ${formatINR(expSgst)} + IGST ${formatINR(expIgst)} + Cess ${formatINR(expCess)} + Round-off ${formatINR(inv.roundOff ?? 0)} = ${formatINR(expGrand)}. ${mixedIntraInter ? 'An invoice cannot charge both CGST/SGST and IGST simultaneously under Indian GST rules.' : 'Tapping "Fix" aligns the invoice GST header totals with its line items.'}`,
          `आइटम के अनुसार कुल Taxable ${formatINR(expTaxable)} + Tax = ${formatINR(expGrand)} बनता है। ${mixedIntraInter ? 'एक ही GST bill में CGST/SGST और IGST एक साथ नहीं लग सकते।' : '"ठीक करें" दबाने पर bill का GST कुल लाइनों से बिल्कुल मेल खा जाएगा।'}`
        ),
        fixable: !mixedIntraInter,
        fixLabel: !mixedIntraInter ? dhText(lang, 'Recalculate GST Header', 'GST कुल ठीक करें') : undefined,
        fixAction: !mixedIntraInter
          ? {
              kind: 'RECALC_INVOICE_GST_TOTALS',
              invoiceId: inv.id,
              totalTaxableValue: expTaxable,
              totalCgst: expCgst,
              totalSgst: expSgst,
              totalIgst: expIgst,
              totalCess: expCess,
              grandTotal: expGrand,
              balanceDue: nextBal,
              status: nextStatus
            }
          : undefined
      });
    }
  }

  const checks: DataHealthCheckSummary[] = [
    {
      checkId: 'INVOICE_VS_RETAILER_LEDGER',
      title: dhText(lang, 'Invoice Totals vs Retailer Ledger', 'Bill कुल बनाम Retailer Ledger'),
      subtitle: dhText(lang, 'Open invoices minus advances match each party outstanding', 'बकाया bills और ग्राहक का लेजर मेल खाता है'),
      checkedCount: input.retailers.length,
      mismatchCount: check1Mismatches,
      status: check1Mismatches === 0 ? 'PASS' : 'WARN'
    },
    {
      checkId: 'STOCK_MOVEMENTS_VS_BATCHES',
      title: dhText(lang, 'Stock Movements vs Batch Balances', 'Stock मूवमेंट बनाम Batch बैलेंस'),
      subtitle: dhText(lang, 'IN/OUT ledger entries match current batch quantities', 'Stock IN/OUT जोड़ और मौजूदा batch बराबर हैं'),
      checkedCount: input.batches.length,
      mismatchCount: check2Mismatches,
      status: check2Mismatches === 0 ? 'PASS' : 'WARN'
    },
    {
      checkId: 'PAYMENTS_VS_OUTSTANDING',
      title: dhText(lang, 'Payments vs Outstanding', 'Payments बनाम बकाया राशि'),
      subtitle: dhText(lang, 'Grand Total − Paid = Balance Due & valid advance bounds', 'कुल − जमा = बकाया और एडवांस सही है'),
      checkedCount: input.invoices.length + input.payments.length,
      mismatchCount: check3Mismatches,
      status: check3Mismatches === 0 ? 'PASS' : 'WARN'
    },
    {
      checkId: 'CLAIMS_VS_STATUS',
      title: dhText(lang, 'Claim Totals vs Claim Status', 'Claim राशि बनाम Claim स्टेटस'),
      subtitle: dhText(lang, 'Settled amounts match SETTLED status & claimed caps', 'Settled राशि और Claim स्टेटस मेल खाते हैं'),
      checkedCount: input.claims.length,
      mismatchCount: check4Mismatches,
      status: check4Mismatches === 0 ? 'PASS' : 'WARN'
    },
    {
      checkId: 'GST_TOTALS_VS_INVOICES',
      title: dhText(lang, 'GST Totals vs Invoices', 'GST कुल बनाम Bills'),
      subtitle: dhText(lang, 'Line taxable + CGST/SGST/IGST + Round-Off = Grand Total', 'Taxable + GST + Round-Off = बिल का कुल'),
      checkedCount: input.invoices.length,
      mismatchCount: check5Mismatches,
      status: check5Mismatches === 0 ? 'PASS' : 'WARN'
    }
  ];

  const passedChecks = checks.filter((c) => c.status === 'PASS').length;
  const healthScorePct = Math.round((passedChecks / checks.length) * 100);

  return {
    checkedAtIst: getIstDateTimeIso(),
    healthScorePct,
    totalChecks: checks.length,
    passedChecks,
    totalMismatches: mismatches.length,
    checks,
    mismatches,
    claimTotals: {
      totalClaimed,
      settledTotal,
      pendingTotal,
      rejectedTotal
    }
  };
}
