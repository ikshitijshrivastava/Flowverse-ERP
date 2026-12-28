import type {
  AppLanguage,
  JournalEntry,
  RetailDelivery,
  RetailDeliveryAreaRule,
  RetailDeliveryCashHandover,
  RetailDeliveryLineOutcome,
  RetailDeliveryTimeSlot,
  RetailOrder,
  StockMovement
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney, toPaise } from './moneyMath';
import { buildRetailUpiLinks } from './retailPaymentsEngine';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';

export const DEFAULT_DELIVERY_AREA_RULES: RetailDeliveryAreaRule[] = [
  { id: 'area-local', areaName: 'Local (Within 2 km)', minOrderINR: 150, chargeINR: 20, freeDeliveryAboveINR: 500 },
  { id: 'area-mid', areaName: 'Nearby Sector (2–5 km)', minOrderINR: 300, chargeINR: 40, freeDeliveryAboveINR: 1000 },
  { id: 'area-outer', areaName: 'Outer Zone (5–8 km)', minOrderINR: 500, chargeINR: 60, freeDeliveryAboveINR: 1500 }
];

export const DEFAULT_DELIVERY_TIME_SLOTS: RetailDeliveryTimeSlot[] = [
  { id: 'slot-morn', label: 'Morning (9 AM – 12 PM)', startHHMM: '09:00', endHHMM: '12:00' },
  { id: 'slot-aft', label: 'Afternoon (12 PM – 4 PM)', startHHMM: '12:00', endHHMM: '16:00' },
  { id: 'slot-eve', label: 'Evening (4 PM – 8 PM)', startHHMM: '16:00', endHHMM: '20:00' }
];

/** Evaluates minimum order eligibility & delivery charge by area and order subtotal. */
export function calculateDeliveryChargeAndEligibility(input: {
  orderSubtotalINR: number;
  areaName: string;
  areaRules?: RetailDeliveryAreaRule[];
}): {
  eligible: boolean;
  deliveryChargeINR: number;
  minOrderINR: number;
  freeDeliveryAboveINR: number;
  reason?: string;
} {
  const rules = input.areaRules && input.areaRules.length > 0 ? input.areaRules : DEFAULT_DELIVERY_AREA_RULES;
  const matched =
    rules.find((r) => r.areaName.toLowerCase() === input.areaName.trim().toLowerCase()) ?? rules[0];

  const sub = roundMoney(Math.max(0, input.orderSubtotalINR));
  if (sub < matched.minOrderINR) {
    return {
      eligible: false,
      deliveryChargeINR: matched.chargeINR,
      minOrderINR: matched.minOrderINR,
      freeDeliveryAboveINR: matched.freeDeliveryAboveINR,
      reason: `Minimum order for ${matched.areaName} is ${formatINR(matched.minOrderINR)} (short by ${formatINR(subMoney(matched.minOrderINR, sub))}).`
    };
  }
  const deliveryChargeINR =
    matched.freeDeliveryAboveINR > 0 && sub >= matched.freeDeliveryAboveINR ? 0 : roundMoney(matched.chargeINR);

  return {
    eligible: true,
    deliveryChargeINR,
    minOrderINR: matched.minOrderINR,
    freeDeliveryAboveINR: matched.freeDeliveryAboveINR
  };
}

/** Builds 1-tap Call (`tel:`) and Google Maps navigation links for the delivery boy phone view. */
export function buildDeliveryLinks(input: {
  customerPhone: string;
  deliveryAddress: string;
}): { callUrl: string; mapUrl: string } {
  const phone = normalizeIndianPhoneForLinks(input.customerPhone);
  const callUrl = phone ? `tel:+${phone}` : '';
  const mapUrl = input.deliveryAddress.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(input.deliveryAddress.trim())}`
    : '';
  return { callUrl, mapUrl };
}

/**
 * Generates 1-tap WhatsApp messages for:
 * 1. RECEIVED
 * 2. OUT_FOR_DELIVERY
 * 3. BILL_WITH_PAY_LINK (includes free hosted `/pay.html` UPI pay link!)
 */
export function buildOrderWhatsAppNotification(input: {
  kind: 'RECEIVED' | 'OUT_FOR_DELIVERY' | 'BILL_WITH_PAY_LINK';
  shopName: string;
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  billNumber?: string;
  amountINR: number;
  timeSlot?: string;
  deliveryBoyName?: string;
  upiId?: string;
  lang?: AppLanguage;
}): { url: string; messageText: string } {
  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  let msg = '';

  if (input.kind === 'RECEIVED') {
    msg = isHi
      ? `नमस्ते ${input.customerName} जी, ${input.shopName} को आपका ऑर्डर ${input.orderNumber} (${formatINR(input.amountINR)}) मिल गया है।${input.timeSlot ? ` स्लॉट: ${input.timeSlot}` : ''}`
      : `Namaste ${input.customerName}, ${input.shopName} has received your order ${input.orderNumber} (${formatINR(input.amountINR)}).${input.timeSlot ? ` Slot: ${input.timeSlot}` : ''}`;
  } else if (input.kind === 'OUT_FOR_DELIVERY') {
    msg = isHi
      ? `नमस्ते ${input.customerName} जी, आपका ऑर्डर ${input.orderNumber} (${formatINR(input.amountINR)}) डिलीवरी के लिए निकल चुका है।${input.deliveryBoyName ? ` डिलीवरी: ${input.deliveryBoyName}` : ''}`
      : `Namaste ${input.customerName}, your order ${input.orderNumber} (${formatINR(input.amountINR)}) is Out for Delivery!${input.deliveryBoyName ? ` Delivery partner: ${input.deliveryBoyName}` : ''}`;
  } else {
    const payUrl = input.upiId
      ? buildRetailUpiLinks({
          upiId: input.upiId,
          shopName: input.shopName,
          amountINR: input.amountINR,
          billNumber: input.billNumber || input.orderNumber
        }).hostedPayUrl
      : '';
    msg = isHi
      ? `नमस्ते ${input.customerName} जी, ${input.shopName} का बिल ${input.billNumber || input.orderNumber} — कुल राशि ${formatINR(input.amountINR)}।${payUrl ? ` तुरंत UPI से भुगतान करें: ${payUrl}` : ''}`
      : `Namaste ${input.customerName}, your bill ${input.billNumber || input.orderNumber} from ${input.shopName} is ${formatINR(input.amountINR)}.${payUrl ? ` Pay easily via UPI: ${payUrl}` : ''}`;
  }

  const phone = normalizeIndianPhoneForLinks(input.customerPhone);
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  return { url, messageText: msg };
}

/** Creates a Delivery matched strictly to its Order & Bill (`billId` + `billNumber`). */
export function createDeliveryFromOrderAndBill(input: {
  order: RetailOrder;
  billId: string;
  billNumber: string;
  deliverySeq: number;
  assignedBoyUid: string;
  assignedBoyName: string;
  timeSlot?: string;
  areaName?: string;
  dateIso?: string;
}): RetailDelivery {
  const activeLines = input.order.lines.filter((l) => l.status !== 'OUT_OF_STOCK');
  const lines: RetailDeliveryLineOutcome[] = activeLines.map((l) => ({
    skuId: l.status === 'SUBSTITUTED' && l.substituteSkuId ? l.substituteSkuId : l.skuId,
    skuName: l.status === 'SUBSTITUTED' && l.substituteSkuName ? l.substituteSkuName : l.skuName,
    orderedQty: l.qty,
    deliveredQty: l.qty,
    rejectedQty: 0,
    unitPriceINR: l.status === 'SUBSTITUTED' && l.substituteUnitPriceINR ? l.substituteUnitPriceINR : l.unitPriceINR
  }));

  return {
    id: generateDocumentId('rdel'),
    deliveryNumber: `DEL-${String(input.deliverySeq).padStart(5, '0')}`,
    outletId: input.order.outletId,
    orderId: input.order.id,
    orderNumber: input.order.orderNumber,
    billId: input.billId,
    billNumber: input.billNumber,
    sequenceNo: input.deliverySeq,
    date: input.dateIso ?? getIstDateIso(),
    timeSlot: input.timeSlot || input.order.timeSlot || DEFAULT_DELIVERY_TIME_SLOTS[0].label,
    areaName: input.areaName || input.order.areaName || DEFAULT_DELIVERY_AREA_RULES[0].areaName,
    customerName: input.order.customerName,
    customerPhone: input.order.customerPhone,
    deliveryAddress: input.order.deliveryAddress || 'Local Shop Delivery',
    assignedBoyUid: input.assignedBoyUid,
    assignedBoyName: input.assignedBoyName,
    lines,
    originalBillAmountINR: input.order.grandTotalINR,
    deliveryChargeINR: input.order.deliveryChargeINR,
    adjustedPayableINR: input.order.grandTotalINR,
    collectedAmountINR: 0,
    status: 'OUT_FOR_DELIVERY',
    reconciliationStatus: 'PENDING',
    updatedAt: getIstDateTimeIso(),
    syncStatus: 'LOCAL_ONLY'
  };
}

/**
 * Completes a Home Delivery (Full or Partial with Rejected Items):
 * - Validates rejection reasons for any rejected quantities.
 * - Recalculates exact `adjustedPayableINR` based on delivered items + delivery charge.
 * - Records Cash or UPI (marking UPI `UNCONFIRMED` until bank match), links `paymentId`, and captures Photo or Signature POD.
 * - Matches delivery with bill & payment (`MATCHED_BILL_AND_PAYMENT` vs `SHORT_PAID`) and emits append-only `SALES_RETURN_IN` stock movements for rejected items!
 */
export function completeDeliveryWithPartialItems(input: {
  delivery: RetailDelivery;
  lineOutcomes: RetailDeliveryLineOutcome[];
  collectedAmountINR: number;
  paymentMode: 'CASH' | 'UPI' | 'KHATA';
  paymentId?: string;
  podPhotoDataUrl?: string;
  podSignatureDataUrl?: string;
}):
  | {
      ok: true;
      updatedDelivery: RetailDelivery;
      rejectedReturnMovements: StockMovement[];
      rejectedValueINR: number;
    }
  | { ok: false; error: string } {
  let hasRejection = false;
  let deliveredSubtotal = 0;
  let rejectedValue = 0;
  const normalizedLines: RetailDeliveryLineOutcome[] = [];
  const rejectedReturnMovements: StockMovement[] = [];
  const nowIst = getIstDateTimeIso();

  for (const ln of input.lineOutcomes) {
    const delQty = Math.max(0, Math.min(ln.orderedQty, ln.deliveredQty));
    const rejQty = roundMoney(Math.max(0, subMoney(ln.orderedQty, delQty)));
    if (rejQty > 0) {
      hasRejection = true;
      if ((ln.rejectionReason || '').trim().length < 3) {
        return { ok: false, error: `Please enter a short rejection reason for "${ln.skuName}".` };
      }
      rejectedValue = addMoney(rejectedValue, mulMoney(ln.unitPriceINR, rejQty));
      rejectedReturnMovements.push({
        id: `${input.delivery.id}_rej_${ln.skuId}`,
        skuId: ln.skuId,
        batchId: `shop-${input.delivery.outletId}-${ln.skuId}`,
        warehouseId: input.delivery.outletId,
        type: 'SALES_RETURN_IN',
        quantityDelta: rejQty,
        reason: `Doorstep Rejected (${input.delivery.deliveryNumber}): ${ln.rejectionReason?.trim()}`,
        createdBy: input.delivery.assignedBoyName,
        createdAt: nowIst
      });
    }
    deliveredSubtotal = addMoney(deliveredSubtotal, mulMoney(ln.unitPriceINR, delQty));
    normalizedLines.push({
      ...ln,
      deliveredQty: delQty,
      rejectedQty: rejQty
    });
  }

  const allRejected = normalizedLines.every((l) => l.deliveredQty <= 0);
  const adjustedPayableINR = allRejected
    ? 0
    : roundMoney(addMoney(deliveredSubtotal, input.delivery.deliveryChargeINR));
  const collected = roundMoney(Math.max(0, input.collectedAmountINR));

  if (input.podPhotoDataUrl && input.podPhotoDataUrl.length > 360_000) {
    return { ok: false, error: 'POD photo exceeds 350 KB size limit.' };
  }

  const paymentId = input.paymentId || generateDocumentId('rpay-del');
  const nextStatus: RetailDelivery['status'] = allRejected
    ? 'FAILED'
    : hasRejection
      ? 'PARTIAL_DELIVERED'
      : 'DELIVERED';

  const reconStatus: RetailDelivery['reconciliationStatus'] =
    allRejected
      ? 'MATCHED_BILL_AND_PAYMENT'
      : toPaise(collected) >= toPaise(adjustedPayableINR) || input.paymentMode === 'KHATA'
        ? 'MATCHED_BILL_AND_PAYMENT'
        : 'SHORT_PAID';

  const updatedDelivery: RetailDelivery = {
    ...input.delivery,
    lines: normalizedLines,
    adjustedPayableINR,
    collectedAmountINR: collected,
    paymentMode: input.paymentMode,
    paymentId,
    upiBankMatchStatus: input.paymentMode === 'UPI' ? 'UNCONFIRMED' : undefined,
    status: nextStatus,
    reconciliationStatus: reconStatus,
    ...(input.podPhotoDataUrl ? { podPhotoDataUrl: input.podPhotoDataUrl } : {}),
    ...(input.podSignatureDataUrl ? { podSignatureDataUrl: input.podSignatureDataUrl } : {}),
    ...(allRejected ? { failureReason: 'All items rejected at doorstep' } : {}),
    updatedAt: nowIst
  };

  return {
    ok: true,
    updatedDelivery,
    rejectedReturnMovements,
    rejectedValueINR: roundMoney(rejectedValue)
  };
}

// ===== RUNNING CASH BALANCE PER DELIVERY BOY & HANDOVER CLEARANCE =====

export interface DeliveryBoyCashSummary {
  deliveryBoyUid: string;
  deliveryBoyName: string;
  pendingDeliveryIds: string[];
  pendingCashBalanceINR: number;
  upiCollectedUnconfirmedINR: number;
  deliveredStopsCount: number;
}

export function computeDeliveryBoyRunningCashBalances(
  deliveries: RetailDelivery[]
): DeliveryBoyCashSummary[] {
  const map = new Map<string, DeliveryBoyCashSummary>();
  for (const d of deliveries) {
    const cur = map.get(d.assignedBoyUid) ?? {
      deliveryBoyUid: d.assignedBoyUid,
      deliveryBoyName: d.assignedBoyName,
      pendingDeliveryIds: [],
      pendingCashBalanceINR: 0,
      upiCollectedUnconfirmedINR: 0,
      deliveredStopsCount: 0
    };
    if (d.status === 'DELIVERED' || d.status === 'PARTIAL_DELIVERED') {
      cur.deliveredStopsCount += 1;
      if (d.paymentMode === 'CASH' && d.collectedAmountINR > 0 && !d.handoverId) {
        cur.pendingDeliveryIds.push(d.id);
        cur.pendingCashBalanceINR = addMoney(cur.pendingCashBalanceINR, d.collectedAmountINR);
      }
      if (d.paymentMode === 'UPI' && d.collectedAmountINR > 0 && d.upiBankMatchStatus === 'UNCONFIRMED') {
        cur.upiCollectedUnconfirmedINR = addMoney(cur.upiCollectedUnconfirmedINR, d.collectedAmountINR);
      }
    }
    map.set(d.assignedBoyUid, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.pendingCashBalanceINR - a.pendingCashBalanceINR);
}

/**
 * Clears the delivery boy's running cash balance at shop handover:
 * - Marks all included cash deliveries `CASH_HANDED_OVER` with `handoverId` (reducing running balance to ₹0).
 * - Calculates exact variance (`handedOverCashINR - expectedCashINR`), requiring a note if variance != 0.
 * - Posts a balanced shared accounting JournalEntry (`1000 Cash in Hand Dr` vs `1100 Delivery COD Clearing Cr`).
 */
export function settleDeliveryBoyCashHandover(input: {
  deliveryBoyUid: string;
  deliveryBoyName: string;
  deliveries: RetailDelivery[];
  handedOverCashINR: number;
  receivedByManager: string;
  note?: string;
  dateIso?: string;
}):
  | {
      ok: true;
      handover: RetailDeliveryCashHandover;
      updatedDeliveries: RetailDelivery[];
      journalEntry: JournalEntry;
    }
  | { ok: false; error: string } {
  const pendingCashDeliveries = input.deliveries.filter(
    (d) =>
      d.assignedBoyUid === input.deliveryBoyUid &&
      (d.status === 'DELIVERED' || d.status === 'PARTIAL_DELIVERED') &&
      d.paymentMode === 'CASH' &&
      d.collectedAmountINR > 0 &&
      !d.handoverId
  );

  if (pendingCashDeliveries.length === 0) {
    return { ok: false, error: `No pending cash balance to hand over for ${input.deliveryBoyName}.` };
  }

  const expectedCashINR = sumMoney(pendingCashDeliveries.map((d) => d.collectedAmountINR));
  const handedOver = roundMoney(Math.max(0, input.handedOverCashINR));
  const varianceINR = roundMoney(subMoney(handedOver, expectedCashINR));

  if (varianceINR !== 0 && (input.note || '').trim().length < 5) {
    return {
      ok: false,
      error: `Cash handover variance of ${formatINR(varianceINR)} requires an explanation note (min 5 chars).`
    };
  }

  const todayIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const handoverId = generateDocumentId('rdh');
  const deliveryIds = pendingCashDeliveries.map((d) => d.id);
  const idSet = new Set(deliveryIds);

  const handover: RetailDeliveryCashHandover = {
    id: handoverId,
    date: todayIso,
    createdAt: nowIst,
    deliveryBoyUid: input.deliveryBoyUid,
    deliveryBoyName: input.deliveryBoyName,
    deliveryIds,
    expectedCashINR,
    handedOverCashINR: handedOver,
    varianceINR,
    receivedByManager: input.receivedByManager,
    note: input.note?.trim() || undefined,
    syncStatus: 'LOCAL_ONLY'
  };

  const updatedDeliveries: RetailDelivery[] = input.deliveries.map((d) =>
    idSet.has(d.id)
      ? {
          ...d,
          handoverId,
          reconciliationStatus: 'CASH_HANDED_OVER',
          updatedAt: nowIst
        }
      : d
  );

  const journalEntry: JournalEntry = {
    id: `${handoverId}_jv`,
    voucherNumber: `RF-HO-${handoverId.slice(-6).toUpperCase()}`,
    date: todayIso,
    sourceType: 'RETAILER_PAYMENT',
    sourceId: handoverId,
    narration: `Home Delivery Cash Handover — ${input.deliveryBoyName} (${deliveryIds.length} stops, ${formatINR(handedOver)})`,
    lines: [
      {
        accountCode: '1000',
        accountName: 'Cash in Hand (Shop Drawer)',
        accountType: 'ASSET',
        debit: handedOver,
        credit: 0
      },
      {
        accountCode: '1100',
        accountName: `Delivery COD Clearing (${input.deliveryBoyName})`,
        accountType: 'ASSET',
        debit: 0,
        credit: handedOver
      }
    ],
    totalDebit: handedOver,
    totalCredit: handedOver,
    createdBy: input.receivedByManager
  };

  return { ok: true, handover, updatedDeliveries, journalEntry };
}
