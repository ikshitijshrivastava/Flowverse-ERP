import {
  CreditNote,
  DoorstepAdjustmentReasonCode,
  EstimateChallan,
  GSTInvoice,
  GSTLineItem
} from '../types/domain';
import { calculateGstCreditNote } from './teamCompanyEngine';
import { mulMoney, pctMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { getIstDateIso } from './istDate';

export interface DoorstepLineEdit {
  skuId: string;
  deliveredQty: number;
  adjustedRate: number;
}

export interface DoorstepChallanAdjustmentResult {
  ok: true;
  updatedChallan: EstimateChallan;
  previousTotalINR: number;
  newTotalINR: number;
  reductionTaxableINR: number;
  reductionTotalINR: number;
  shortQtyBySku: Record<string, number>;
  autoCreditNote: CreditNote | null;
}

export function mapDoorstepReasonToCreditNoteReason(
  code: DoorstepAdjustmentReasonCode
): CreditNote['reason'] {
  if (code === 'DAMAGED_AT_DOOR') return 'DAMAGE_CLAIM';
  if (code === 'RATE_DIFFERENCE') return 'RATE_DIFFERENCE';
  return 'SALES_RETURN';
}

/**
 * Applies a doorstep rate and/or quantity adjustment on a Delivery Challan (short delivery or damage at door).
 * When a linked GST Invoice exists and the total drops, automatically generates a GST-proportional Credit Note!
 */
export function applyChallanDoorstepAdjustment(input: {
  challan: EstimateChallan;
  edits: DoorstepLineEdit[];
  reasonCode: DoorstepAdjustmentReasonCode;
  notes: string;
  actorName: string;
  linkedInvoice?: GSTInvoice | null;
  creditNoteNumber: string;
  date?: string;
}): DoorstepChallanAdjustmentResult | { ok: false; error: string } {
  const today = input.date ?? getIstDateIso();
  const editMap = new Map(input.edits.map((e) => [e.skuId, e]));
  const isIntra = input.challan.sellerStateCode === input.challan.buyerStateCode;

  const shortQtyBySku: Record<string, number> = {};
  const newLines: GSTLineItem[] = input.challan.lines.map((orig) => {
    const ed = editMap.get(orig.skuId);
    const nextQty = ed ? Math.max(0, Math.floor(ed.deliveredQty)) : orig.qty;
    const nextRate = ed ? roundMoney(Math.max(0, ed.adjustedRate)) : orig.unitPrice;
    const shortQty = Math.max(0, orig.qty - nextQty);
    if (shortQty > 0) {
      shortQtyBySku[orig.skuId] = (shortQtyBySku[orig.skuId] ?? 0) + shortQty;
    }

    const gross = mulMoney(nextRate, nextQty);
    const discAmt = pctMoney(gross, orig.discountPercent);
    const taxableValue = subMoney(gross, discAmt);
    const cgstAmount = isIntra ? pctMoney(taxableValue, orig.gstRate / 2) : 0;
    const sgstAmount = isIntra ? pctMoney(taxableValue, orig.gstRate / 2) : 0;
    const igstAmount = !isIntra ? pctMoney(taxableValue, orig.gstRate) : 0;
    const cessAmount = pctMoney(taxableValue, orig.cessRate);
    const lineTotal = sumMoney([taxableValue, cgstAmount, sgstAmount, igstAmount, cessAmount]);

    return {
      ...orig,
      qty: nextQty,
      unitPrice: nextRate,
      discountAmount: discAmt,
      taxableValue,
      cgstAmount,
      sgstAmount,
      igstAmount,
      cessAmount,
      lineTotal
    };
  });

  const totalTaxableValue = sumMoney(newLines.map((l) => l.taxableValue));
  const totalCgst = sumMoney(newLines.map((l) => l.cgstAmount));
  const totalSgst = sumMoney(newLines.map((l) => l.sgstAmount));
  const totalIgst = sumMoney(newLines.map((l) => l.igstAmount));
  const totalCess = sumMoney(newLines.map((l) => l.cessAmount));
  const exactTotal = sumMoney([totalTaxableValue, totalCgst, totalSgst, totalIgst, totalCess]);
  const newTotalINR = Math.round(exactTotal);
  const roundOff = subMoney(newTotalINR, exactTotal);

  const reductionTaxableINR = Math.max(0, subMoney(input.challan.totalTaxableValue, totalTaxableValue));
  const reductionTotalINR = Math.max(0, subMoney(input.challan.grandTotal, newTotalINR));

  if (toPaise(reductionTotalINR) <= 0 && Object.keys(shortQtyBySku).length === 0 && newTotalINR === input.challan.grandTotal) {
    return { ok: false, error: 'No quantity or rate change detected on the delivery challan.' };
  }

  let autoCreditNote: CreditNote | null = null;
  if (input.linkedInvoice && input.linkedInvoice.status !== 'CANCELLED' && toPaise(reductionTaxableINR) > 0) {
    const cnReason = mapDoorstepReasonToCreditNoteReason(input.reasonCode);
    const cnNotes = `Doorstep ${input.reasonCode.replace(/_/g, ' ')} on Challan ${input.challan.estimateNumber}: ${input.notes.trim() || 'Short/damaged at delivery'}`;
    autoCreditNote = calculateGstCreditNote(
      input.linkedInvoice,
      Math.min(input.linkedInvoice.totalTaxableValue, reductionTaxableINR),
      cnReason,
      input.creditNoteNumber,
      today,
      cnNotes
    );
  }

  const nowIso = new Date().toISOString();
  const updatedChallan: EstimateChallan = {
    ...input.challan,
    lines: newLines,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    totalIgst,
    totalCess,
    roundOff,
    grandTotal: newTotalINR,
    doorstepAdjustedAt: nowIso,
    doorstepAdjustedBy: input.actorName,
    doorstepAdjustmentReason: `${input.reasonCode}: ${input.notes.trim() || 'Adjusted at delivery door'}`,
    ...(autoCreditNote ? { linkedCreditNoteNumber: autoCreditNote.creditNoteNumber } : {})
  };

  return {
    ok: true,
    updatedChallan,
    previousTotalINR: input.challan.grandTotal,
    newTotalINR,
    reductionTaxableINR,
    reductionTotalINR,
    shortQtyBySku,
    autoCreditNote
  };
}
