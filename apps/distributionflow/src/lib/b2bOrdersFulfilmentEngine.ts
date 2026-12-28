import type {
  B2bBusinessConnection,
  B2bCatalogItem,
  B2bDataMode,
  B2bDispatchRecord,
  B2bOrderLineItem,
  B2bPriceList,
  B2bRepeatOrderPriceAlert,
  B2bSharedOrder,
  B2bTradeScheme,
  B2bWarehouseAllocationLine,
  PaymentMode
} from '../types/domain';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import {
  calculateB2bSchemeProfitability,
  resolveEffectiveB2bPriceForRetailer,
  validateB2bOrderQuantity
} from './b2bCatalogPricingEngine';

const LIVE_B2B_ORDERS_KEY = 'distflow_b2b_orders_live_v76';
const DEMO_B2B_ORDERS_KEY = 'distflow_b2b_orders_demo_v76';

export interface B2bLocalOrdersStore {
  orders: B2bSharedOrder[];
}

const memLiveOrders: B2bLocalOrdersStore = { orders: [] };
const memDemoOrders: B2bLocalOrdersStore = { orders: [] };

export interface B2bOrderCartLineInput {
  catalogItem: B2bCatalogItem;
  qty: number;
  scheme?: B2bTradeScheme | null;
}

export interface B2bWarehouseStockPool {
  warehouseId: string;
  warehouseName: string;
  qtyBySkuCode: Record<string, number>;
}

function recalcOrderTotals(lines: B2bOrderLineItem[], freightChargesINR: number) {
  const subtotalTaxableINR = round2(lines.reduce((s, l) => s + l.taxableAmountINR, 0));
  const totalSchemeDiscountINR = round2(lines.reduce((s, l) => s + l.priceLock.schemeDiscountINR, 0));
  const totalGstINR = round2(lines.reduce((s, l) => s + l.gstAmountINR, 0));
  const freight = round2(Math.max(0, freightChargesINR || 0));
  const grandTotalINR = round2(subtotalTaxableINR + totalGstINR + freight);
  return { subtotalTaxableINR, totalSchemeDiscountINR, totalGstINR, freightChargesINR: freight, grandTotalINR };
}

function buildLineFromInputs(input: {
  catalogItem: B2bCatalogItem;
  qty: number;
  agreedUnitPriceExclGstINR: number;
  priceListId: string;
  priceListName: string;
  priceListVersion: number;
  scheme?: B2bTradeScheme | null;
  actorName: string;
  asOfDateIso: string;
  nowIst: string;
}): B2bOrderLineItem {
  const calc = calculateB2bSchemeProfitability({
    catalogItem: input.catalogItem,
    orderQty: input.qty,
    agreedUnitPriceExclGstINR: input.agreedUnitPriceExclGstINR,
    scheme: input.scheme,
    asOfDateIso: input.asOfDateIso,
    includeDistributorMargin: false
  });
  return {
    skuCode: input.catalogItem.skuCode,
    skuId: input.catalogItem.skuId,
    barcode: input.catalogItem.barcode,
    name: input.catalogItem.name,
    brand: input.catalogItem.brand,
    hsnCode: input.catalogItem.hsnCode,
    uom: input.catalogItem.uom,
    mrp: input.catalogItem.mrp,
    orderedQty: calc.orderQty,
    acceptedQty: calc.orderQty,
    allocatedQty: 0,
    dispatchedQty: 0,
    deliveredQty: 0,
    shortQty: 0,
    damagedQty: 0,
    backorderQty: 0,
    freeQty: calc.freeQty,
    priceLock: {
      agreedUnitPriceExclGstINR: calc.retailerBasePurchasePriceINR,
      priceListId: input.priceListId,
      priceListName: input.priceListName,
      priceListVersion: input.priceListVersion,
      schemeId: calc.schemeId,
      schemeName: calc.schemeName,
      schemeVersion: input.scheme?.version,
      freeQty: calc.freeQty,
      schemeDiscountINR: calc.schemeDiscountINR,
      gstRate: calc.gstRate,
      lockedAtIst: input.nowIst,
      lockedBy: input.actorName
    },
    allocations: [],
    taxableAmountINR: calc.taxableAmountINR,
    gstAmountINR: calc.gstAmountINR,
    lineTotalINR: calc.totalInvoicePayableINR
  };
}

/**
 * Step 1 (Retailer Places Order):
 * Validates active B2B connection, MOQ/multiples, min order value, credit limit,
 * enforces idempotencyKey (zero duplicate orders on retries), and creates a shared B2bSharedOrder
 * with common transactionRef + Retailer PO + Distributor SO + Price Protection snapshots!
 */
export function createAndSubmitB2bOrder(input: {
  connection: B2bBusinessConnection;
  items: B2bOrderCartLineInput[];
  priceLists: readonly B2bPriceList[];
  paymentMode: PaymentMode;
  isCreditOrder: boolean;
  currentOutstandingWithDistributorINR?: number;
  notes?: string;
  submitImmediately?: boolean;
  idempotencyKey?: string;
  preGeneratedTransactionRef?: string;
  preGeneratedPoNumber?: string;
  existingOrders?: readonly B2bSharedOrder[];
  createdByUid: string;
  createdByName: string;
  orderDateIso?: string;
}):
  | { ok: true; order: B2bSharedOrder; duplicateSkipped: boolean }
  | { ok: false; error: string } {
  const { connection } = input;
  if (connection.status !== 'ACTIVE') {
    return { ok: false, error: `Cannot place order: business connection with ${connection.distributorBusinessName} is ${connection.status}.` };
  }
  if (input.items.length === 0) {
    return { ok: false, error: 'Add at least one product to the cart before placing an order.' };
  }
  if (!connection.terms.allowedPaymentModes.includes(input.paymentMode)) {
    return { ok: false, error: `Payment mode ${input.paymentMode} is not enabled on this distributor connection.` };
  }

  // Idempotency guard: if an order with the same idempotencyKey already exists, return it without duplicating!
  const idempKey = (input.idempotencyKey || generateDocumentId('b2bord')).trim();
  const existingDup = (input.existingOrders ?? []).find((o) => o.idempotencyKey === idempKey || o.id === idempKey);
  if (existingDup) {
    return { ok: true, order: existingDup, duplicateSkipped: true };
  }

  const orderDateIso = input.orderDateIso || getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const lines: B2bOrderLineItem[] = [];

  for (const row of input.items) {
    if (row.catalogItem.distributorTenantId !== connection.distributorTenantId) {
      return { ok: false, error: `Item "${row.catalogItem.name}" belongs to a different distributor.` };
    }
    const qtyCheck = validateB2bOrderQuantity(row.catalogItem, row.qty);
    if (!qtyCheck.ok) {
      return { ok: false, error: qtyCheck.error };
    }
    const resolvedPrice = resolveEffectiveB2bPriceForRetailer({
      catalogItem: row.catalogItem,
      retailerTenantId: connection.retailerTenantId,
      priceLists: input.priceLists,
      asOfDateIso: orderDateIso
    });
    lines.push(
      buildLineFromInputs({
        catalogItem: row.catalogItem,
        qty: qtyCheck.validQty,
        agreedUnitPriceExclGstINR: resolvedPrice.unitPriceExclGstINR,
        priceListId: resolvedPrice.priceListId,
        priceListName: resolvedPrice.priceListName,
        priceListVersion: resolvedPrice.priceListVersion,
        scheme: row.scheme,
        actorName: input.createdByName,
        asOfDateIso: orderDateIso,
        nowIst
      })
    );
  }

  const totals = recalcOrderTotals(lines, 0);
  if (connection.terms.minOrderValueINR > 0 && totals.grandTotalINR < connection.terms.minOrderValueINR) {
    return {
      ok: false,
      error: `Minimum order value for ${connection.distributorBusinessName} is ₹${connection.terms.minOrderValueINR.toFixed(0)} (current cart: ₹${totals.grandTotalINR.toFixed(2)}).`
    };
  }

  if (input.isCreditOrder) {
    const existingDue = Math.max(0, Number(input.currentOutstandingWithDistributorINR || 0));
    if (existingDue + totals.grandTotalINR > connection.terms.creditLimitINR + 0.01) {
      return {
        ok: false,
        error: `Credit limit exceeded with ${connection.distributorBusinessName}: limit ₹${connection.terms.creditLimitINR.toFixed(0)}, current due ₹${existingDue.toFixed(0)}, order ₹${totals.grandTotalINR.toFixed(0)}. Choose UPI/Cash or lower quantity.`
      };
    }
  }

  const seq = String((input.existingOrders?.length ?? 0) + 1).padStart(5, '0');
  const dateCompact = orderDateIso.replace(/-/g, '');
  const transactionRef = (input.preGeneratedTransactionRef || `B2B-TX-${dateCompact}-${seq}`).trim();
  const retailerPoNumber = (input.preGeneratedPoNumber || `PO-${dateCompact.slice(2)}-${seq}`).trim();
  const distributorSoNumber = `SO-${dateCompact.slice(2)}-${seq}`;
  const initialState = input.submitImmediately === false ? 'DRAFT' : 'SUBMITTED';

  const order: B2bSharedOrder = {
    id: idempKey,
    idempotencyKey: idempKey,
    transactionRef,
    retailerPoNumber,
    distributorSoNumber,
    connectionId: connection.id,
    distributorTenantId: connection.distributorTenantId,
    distributorBusinessName: connection.distributorBusinessName,
    retailerTenantId: connection.retailerTenantId,
    retailerBusinessName: connection.retailerBusinessName,
    retailerCity: connection.retailerCity,
    deliveryTerritory: connection.terms.deliveryTerritory,
    orderDateIso,
    paymentMode: input.paymentMode,
    paymentTermsDays: input.isCreditOrder ? connection.terms.paymentTermsDays : 0,
    isCreditOrder: input.isCreditOrder,
    status: initialState,
    priceLocked: false,
    lines,
    ...totals,
    isPartialFulfilment: false,
    backorderIds: [],
    notes: input.notes?.trim() || undefined,
    timeline: [
      {
        id: generateDocumentId('b2btl'),
        timestampIst: nowIst,
        state: initialState,
        actorTenantId: connection.retailerTenantId,
        actorName: input.createdByName,
        summary:
          initialState === 'SUBMITTED'
            ? `${connection.retailerBusinessName} submitted order ${retailerPoNumber} (${lines.length} SKU(s), ₹${totals.grandTotalINR.toFixed(2)})`
            : `${connection.retailerBusinessName} saved draft ${retailerPoNumber}`
      }
    ],
    createdAtIst: nowIst,
    updatedAtIst: nowIst,
    createdByUid: input.createdByUid,
    createdByName: input.createdByName,
    dataMode: connection.dataMode
  };

  return { ok: true, order, duplicateSkipped: false };
}

/**
 * One-Tap Repeat Order + Pre-Confirmation Price Protection Alert (Requirement 4 & 7A):
 * Rebuilds a cart from any previous order and explicitly flags every SKU whose price or scheme changed since that order!
 */
export function prepareRepeatB2bOrderWithPriceCheck(input: {
  previousOrder: B2bSharedOrder;
  currentCatalogItems: readonly B2bCatalogItem[];
  currentPriceLists: readonly B2bPriceList[];
  currentSchemes: readonly B2bTradeScheme[];
  asOfDateIso?: string;
}): {
  cartLines: B2bOrderCartLineInput[];
  priceAlerts: B2bRepeatOrderPriceAlert[];
  unavailableSkus: string[];
} {
  const asOf = input.asOfDateIso || getIstDateIso();
  const catBySku = new Map(
    input.currentCatalogItems
      .filter((i) => i.distributorTenantId === input.previousOrder.distributorTenantId)
      .map((i) => [i.skuCode.toUpperCase(), i])
  );

  const cartLines: B2bOrderCartLineInput[] = [];
  const priceAlerts: B2bRepeatOrderPriceAlert[] = [];
  const unavailableSkus: string[] = [];

  for (const prevLine of input.previousOrder.lines) {
    const item = catBySku.get(prevLine.skuCode.toUpperCase());
    if (!item || !item.published || item.isDiscontinued) {
      unavailableSkus.push(prevLine.name);
      continue;
    }

    const currPrice = resolveEffectiveB2bPriceForRetailer({
      catalogItem: item,
      retailerTenantId: input.previousOrder.retailerTenantId,
      priceLists: input.currentPriceLists,
      asOfDateIso: asOf
    });
    const currScheme =
      input.currentSchemes.find(
        (s) =>
          s.active &&
          s.distributorTenantId === item.distributorTenantId &&
          s.startDateIso <= asOf &&
          s.endDateIso >= asOf &&
          (s.scope === 'ALL_RETAILERS' || s.targetRetailerTenantId === input.previousOrder.retailerTenantId) &&
          (s.skuCodes.length === 0 || s.skuCodes.includes(item.skuCode.toUpperCase()))
      ) ?? null;

    const deltaINR = round2(currPrice.unitPriceExclGstINR - prevLine.priceLock.agreedUnitPriceExclGstINR);
    const schemeChanged = (currScheme?.name || '') !== (prevLine.priceLock.schemeName || '');
    if (Math.abs(deltaINR) > 0.01 || schemeChanged) {
      priceAlerts.push({
        skuCode: item.skuCode,
        skuName: item.name,
        previousUnitPriceINR: prevLine.priceLock.agreedUnitPriceExclGstINR,
        currentUnitPriceINR: currPrice.unitPriceExclGstINR,
        deltaINR,
        previousSchemeName: prevLine.priceLock.schemeName,
        currentSchemeName: currScheme?.name
      });
    }

    cartLines.push({ catalogItem: item, qty: prevLine.orderedQty, scheme: currScheme });
  }

  return { cartLines, priceAlerts, unavailableSkus };
}

/**
 * Step 2 (Distributor Incoming Orders Review — Approve / Reject / Propose Modification):
 * Accepting an order locks Price Protection (`priceLocked = true`) so later price-list edits NEVER silently alter it!
 */
export function distributorReviewB2bOrder(input: {
  order: B2bSharedOrder;
  actorTenantId: string;
  actorName: string;
  decision: 'ACCEPT' | 'REJECT' | 'PROPOSE_MODIFICATION';
  reason?: string;
  proposedLines?: Array<{ skuCode: string; proposedQty: number; proposedUnitPriceExclGstINR: number }>;
}): { ok: true; updatedOrder: B2bSharedOrder } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.distributorTenantId) {
    return { ok: false, error: 'Only the receiving Distributor can accept, modify, or reject this order.' };
  }
  if (order.status !== 'SUBMITTED') {
    return { ok: false, error: `Order ${order.distributorSoNumber} is in state ${order.status} and cannot be reviewed again.` };
  }

  const nowIst = getIstDateTimeIso();

  if (input.decision === 'REJECT') {
    const cleanReason = (input.reason || '').trim();
    if (cleanReason.length < 5) {
      return { ok: false, error: 'Provide a clear rejection reason (at least 5 characters).' };
    }
    return {
      ok: true,
      updatedOrder: {
        ...order,
        status: 'REJECTED',
        rejectionReason: cleanReason,
        updatedAtIst: nowIst,
        timeline: [
          ...order.timeline,
          {
            id: generateDocumentId('b2btl'),
            timestampIst: nowIst,
            state: 'REJECTED',
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            summary: `${order.distributorBusinessName} rejected order ${order.distributorSoNumber}`,
            reason: cleanReason
          }
        ]
      }
    };
  }

  if (input.decision === 'PROPOSE_MODIFICATION') {
    const cleanReason = (input.reason || '').trim();
    if (cleanReason.length < 5) {
      return { ok: false, error: 'Provide a reason for the proposed order modification (at least 5 characters).' };
    }
    if (!input.proposedLines || input.proposedLines.length === 0) {
      return { ok: false, error: 'Include at least one line change in the modification proposal.' };
    }
    return {
      ok: true,
      updatedOrder: {
        ...order,
        modificationProposal: {
          id: generateDocumentId('b2bmod'),
          proposedAtIst: nowIst,
          proposedByTenantId: input.actorTenantId,
          proposedByName: input.actorName,
          reason: cleanReason,
          lineChanges: input.proposedLines,
          status: 'PENDING_RETAILER'
        },
        updatedAtIst: nowIst,
        timeline: [
          ...order.timeline,
          {
            id: generateDocumentId('b2btl'),
            timestampIst: nowIst,
            state: 'SUBMITTED',
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            summary: `${order.distributorBusinessName} proposed order modification — awaiting retailer approval`,
            reason: cleanReason
          }
        ]
      }
    };
  }

  // ACCEPT -> Lock agreed Price Protection snapshot immutably!
  const lockedLines = order.lines.map((ln) => ({
    ...ln,
    acceptedQty: ln.orderedQty,
    priceLock: {
      ...ln.priceLock,
      lockedAtIst: nowIst,
      lockedBy: input.actorName
    }
  }));

  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'ACCEPTED',
      priceLocked: true,
      lines: lockedLines,
      updatedAtIst: nowIst,
      timeline: [
        ...order.timeline,
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'ACCEPTED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `${order.distributorBusinessName} accepted ${order.distributorSoNumber} — prices & schemes locked (Price Protection ON)`
        }
      ]
    }
  };
}

/** Two-Party Renegotiation Approval: Retailer approves or rejects distributor's proposed qty/price modification. */
export function retailerRespondToOrderModification(input: {
  order: B2bSharedOrder;
  actorTenantId: string;
  actorName: string;
  decision: 'APPROVE' | 'REJECT';
  note?: string;
}): { ok: true; updatedOrder: B2bSharedOrder } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.retailerTenantId) {
    return { ok: false, error: 'Only the ordering Retailer can approve or reject a distributor modification proposal.' };
  }
  const prop = order.modificationProposal;
  if (!prop || prop.status !== 'PENDING_RETAILER') {
    return { ok: false, error: 'No pending modification proposal exists on this order.' };
  }

  const nowIst = getIstDateTimeIso();
  if (input.decision === 'REJECT') {
    return {
      ok: true,
      updatedOrder: {
        ...order,
        modificationProposal: {
          ...prop,
          status: 'REJECTED',
          decidedAtIst: nowIst,
          decidedBy: input.actorName,
          decisionNote: input.note?.trim() || 'Declined by retailer'
        },
        updatedAtIst: nowIst,
        timeline: [
          ...order.timeline,
          {
            id: generateDocumentId('b2btl'),
            timestampIst: nowIst,
            state: order.status,
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            summary: `${order.retailerBusinessName} declined proposed modification`,
            reason: input.note?.trim()
          }
        ]
      }
    };
  }

  // Retailer approves -> apply modified qty/rates, recalculate GST & lock Price Protection!
  const changeMap = new Map(prop.lineChanges.map((c) => [c.skuCode.toUpperCase(), c]));
  const updatedLines: B2bOrderLineItem[] = order.lines.map((ln) => {
    const ch = changeMap.get(ln.skuCode.toUpperCase());
    if (!ch) return ln;
    const newQty = Math.max(1, Math.round(ch.proposedQty));
    const newRate = round2(Math.max(0.01, ch.proposedUnitPriceExclGstINR));
    const grossTaxable = round2(newQty * newRate);
    const discRatio = ln.orderedQty > 0 ? newQty / ln.orderedQty : 1;
    const newDisc = round2(ln.priceLock.schemeDiscountINR * discRatio);
    const taxableAmountINR = round2(Math.max(0, grossTaxable - newDisc));
    const gstAmountINR = round2((taxableAmountINR * ln.priceLock.gstRate) / 100);
    return {
      ...ln,
      orderedQty: newQty,
      acceptedQty: newQty,
      priceLock: {
        ...ln.priceLock,
        agreedUnitPriceExclGstINR: newRate,
        schemeDiscountINR: newDisc,
        lockedAtIst: nowIst,
        lockedBy: `${prop.proposedByName} & ${input.actorName}`
      },
      taxableAmountINR,
      gstAmountINR,
      lineTotalINR: round2(taxableAmountINR + gstAmountINR)
    };
  });
  const totals = recalcOrderTotals(updatedLines, order.freightChargesINR);

  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'ACCEPTED',
      priceLocked: true,
      lines: updatedLines,
      ...totals,
      modificationProposal: {
        ...prop,
        status: 'APPROVED',
        decidedAtIst: nowIst,
        decidedBy: input.actorName,
        decisionNote: input.note?.trim() || 'Approved renegotiated terms'
      },
      updatedAtIst: nowIst,
      timeline: [
        ...order.timeline,
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'ACCEPTED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `${order.retailerBusinessName} approved renegotiated modification — order ACCEPTED & locked`
        }
      ]
    }
  };
}

/** Bulk Approve multiple submitted incoming B2B orders in 1 tap. */
export function bulkAcceptB2bOrders(input: {
  orders: readonly B2bSharedOrder[];
  targetOrderIds: readonly string[];
  actorTenantId: string;
  actorName: string;
}): { updatedOrders: B2bSharedOrder[]; acceptedCount: number; skippedCount: number } {
  const idSet = new Set(input.targetOrderIds);
  let acceptedCount = 0;
  let skippedCount = 0;
  const updatedOrders = input.orders.map((ord) => {
    if (!idSet.has(ord.id)) return ord;
    const res = distributorReviewB2bOrder({
      order: ord,
      actorTenantId: input.actorTenantId,
      actorName: input.actorName,
      decision: 'ACCEPT'
    });
    if (res.ok) {
      acceptedCount += 1;
      return res.updatedOrder;
    }
    skippedCount += 1;
    return ord;
  });
  return { updatedOrders, acceptedCount, skippedCount };
}

/**
 * Step 3 (Multi-Warehouse Stock Allocation + Partial Fulfilment & Automatic Backorder):
 * Allocates accepted quantities across warehouses in order; if stock is short and `allowPartialFulfilment` is true,
 * allocates available stock and optionally spawns a linked Backorder preserving locked prices!
 */
export function allocateB2bOrderMultiWarehouse(input: {
  order: B2bSharedOrder;
  warehouses: readonly B2bWarehouseStockPool[];
  allowPartialFulfilment: boolean;
  createBackorderForShortage?: boolean;
  actorTenantId: string;
  actorName: string;
}):
  | {
      ok: true;
      updatedOrder: B2bSharedOrder;
      backorder?: B2bSharedOrder;
      remainingWarehousePools: B2bWarehouseStockPool[];
    }
  | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.distributorTenantId) {
    return { ok: false, error: 'Only the Distributor can allocate warehouse stock.' };
  }
  if (order.status !== 'ACCEPTED') {
    return { ok: false, error: `Order must be ACCEPTED before stock allocation (current: ${order.status}).` };
  }

  // Deep copy warehouse stock pools
  const pools: B2bWarehouseStockPool[] = input.warehouses.map((w) => ({
    warehouseId: w.warehouseId,
    warehouseName: w.warehouseName,
    qtyBySkuCode: { ...w.qtyBySkuCode }
  }));

  const nowIst = getIstDateTimeIso();
  const allocatedLines: B2bOrderLineItem[] = [];
  const backorderLines: B2bOrderLineItem[] = [];
  let hasAnyShortage = false;
  let totalAllocatedAcrossOrder = 0;

  for (const ln of order.lines) {
    const skuKey = ln.skuCode.toUpperCase();
    let remainingToAllocate = ln.acceptedQty;
    const allocs: B2bWarehouseAllocationLine[] = [];

    for (const wh of pools) {
      if (remainingToAllocate <= 0) break;
      const avail = Math.max(0, Number(wh.qtyBySkuCode[skuKey] ?? 0));
      if (avail <= 0) continue;
      const take = Math.min(avail, remainingToAllocate);
      wh.qtyBySkuCode[skuKey] = Math.max(0, avail - take);
      remainingToAllocate -= take;
      allocs.push({ warehouseId: wh.warehouseId, warehouseName: wh.warehouseName, allocatedQty: take });
    }

    const allocatedQty = ln.acceptedQty - remainingToAllocate;
    totalAllocatedAcrossOrder += allocatedQty;

    if (remainingToAllocate > 0) {
      hasAnyShortage = true;
      if (!input.allowPartialFulfilment) {
        return {
          ok: false,
          error: `Insufficient multi-warehouse stock for "${ln.name}": needed ${ln.acceptedQty}, available ${allocatedQty} (partial fulfilment disabled).`
        };
      }
    }

    // Recompute line monetary amounts proportionally for allocated qty (preserving locked Price Protection rate!)
    const ratio = ln.acceptedQty > 0 ? allocatedQty / ln.acceptedQty : 0;
    const allocTaxable = round2(ln.taxableAmountINR * ratio);
    const allocGst = round2((allocTaxable * ln.priceLock.gstRate) / 100);
    const allocFree = Math.floor(ln.freeQty * ratio);

    allocatedLines.push({
      ...ln,
      allocatedQty,
      backorderQty: remainingToAllocate,
      freeQty: allocFree,
      allocations: allocs,
      taxableAmountINR: allocTaxable,
      gstAmountINR: allocGst,
      lineTotalINR: round2(allocTaxable + allocGst)
    });

    if (remainingToAllocate > 0 && input.createBackorderForShortage) {
      const boTaxable = round2(ln.priceLock.agreedUnitPriceExclGstINR * remainingToAllocate);
      const boGst = round2((boTaxable * ln.priceLock.gstRate) / 100);
      backorderLines.push({
        ...ln,
        orderedQty: remainingToAllocate,
        acceptedQty: remainingToAllocate,
        allocatedQty: 0,
        dispatchedQty: 0,
        deliveredQty: 0,
        shortQty: 0,
        damagedQty: 0,
        backorderQty: 0,
        freeQty: 0,
        allocations: [],
        taxableAmountINR: boTaxable,
        gstAmountINR: boGst,
        lineTotalINR: round2(boTaxable + boGst)
      });
    }
  }

  if (totalAllocatedAcrossOrder <= 0) {
    return { ok: false, error: 'Zero stock available across all warehouses for every item in this order.' };
  }

  let backorder: B2bSharedOrder | undefined;
  const backorderIds = [...order.backorderIds];
  if (backorderLines.length > 0) {
    const boId = generateDocumentId('b2bbo');
    const boTotals = recalcOrderTotals(backorderLines, 0);
    backorder = {
      ...order,
      id: boId,
      idempotencyKey: boId,
      transactionRef: `${order.transactionRef}-BO1`,
      retailerPoNumber: `${order.retailerPoNumber}-BO`,
      distributorSoNumber: `${order.distributorSoNumber}-BO`,
      status: 'ACCEPTED',
      priceLocked: true,
      lines: backorderLines,
      ...boTotals,
      isPartialFulfilment: false,
      parentOrderId: order.id,
      backorderIds: [],
      timeline: [
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'ACCEPTED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `Auto-generated Backorder from ${order.distributorSoNumber} for ${backorderLines.length} short SKU(s) with Price Protection preserved`
        }
      ],
      createdAtIst: nowIst,
      updatedAtIst: nowIst
    };
    backorderIds.push(boId);
  }

  const updatedTotals = recalcOrderTotals(allocatedLines, order.freightChargesINR);
  const updatedOrder: B2bSharedOrder = {
    ...order,
    status: 'ALLOCATED',
    lines: allocatedLines,
    ...updatedTotals,
    isPartialFulfilment: hasAnyShortage,
    backorderIds,
    updatedAtIst: nowIst,
    timeline: [
      ...order.timeline,
      {
        id: generateDocumentId('b2btl'),
        timestampIst: nowIst,
        state: 'ALLOCATED',
        actorTenantId: input.actorTenantId,
        actorName: input.actorName,
        summary: hasAnyShortage
          ? `Allocated partial multi-warehouse stock (${totalAllocatedAcrossOrder} units)${backorder ? ` + created Backorder ${backorder.distributorSoNumber}` : ''}`
          : `Allocated full multi-warehouse stock (${totalAllocatedAcrossOrder} units)`
      }
    ]
  };

  return { ok: true, updatedOrder, backorder, remainingWarehousePools: pools };
}

/** Step 4 (Packing & Dispatch): Moves ALLOCATED -> DISPATCHED with challan, vehicle, freight & expected delivery date. */
export function dispatchB2bOrder(input: {
  order: B2bSharedOrder;
  actorTenantId: string;
  actorName: string;
  challanNumber?: string;
  vehicleNumber?: string;
  transporterName?: string;
  expectedDeliveryIso?: string;
  freightChargesINR?: number;
  notes?: string;
}): { ok: true; updatedOrder: B2bSharedOrder } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.distributorTenantId) {
    return { ok: false, error: 'Only the Distributor can dispatch this order.' };
  }
  if (order.status !== 'ALLOCATED') {
    return { ok: false, error: `Order must be ALLOCATED before dispatch (current: ${order.status}).` };
  }

  const nowIst = getIstDateTimeIso();
  const freight = round2(Math.max(0, Number(input.freightChargesINR || 0)));
  const dispatchRec: B2bDispatchRecord = {
    dispatchNumber: `DSP-${order.distributorSoNumber}`,
    challanNumber: (input.challanNumber || `DC-${order.distributorSoNumber}`).trim(),
    vehicleNumber: input.vehicleNumber?.trim() || undefined,
    transporterName: input.transporterName?.trim() || undefined,
    dispatchedAtIst: nowIst,
    expectedDeliveryIso: input.expectedDeliveryIso || addDaysIst(getIstDateIso(), 1),
    dispatchedBy: input.actorName,
    freightChargesINR: freight,
    notes: input.notes?.trim() || undefined
  };

  const dispatchedLines = order.lines.map((ln) => ({ ...ln, dispatchedQty: ln.allocatedQty }));
  const totals = recalcOrderTotals(dispatchedLines, freight);

  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'DISPATCHED',
      lines: dispatchedLines,
      ...totals,
      dispatch: dispatchRec,
      updatedAtIst: nowIst,
      timeline: [
        ...order.timeline,
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'DISPATCHED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `Dispatched via ${dispatchRec.challanNumber}${dispatchRec.vehicleNumber ? ` (${dispatchRec.vehicleNumber})` : ''} — ETA ${dispatchRec.expectedDeliveryIso}`
        }
      ]
    }
  };
}

/**
 * Step 5 (Delivery Confirmation & Proof of Delivery):
 * Moves DISPATCHED -> DELIVERED with verified received/short/damaged quantities per SKU (ready for Phase E invoicing & GRN!).
 */
export function confirmB2bOrderDeliveryPod(input: {
  order: B2bSharedOrder;
  actorTenantId: string;
  actorUid: string;
  actorName: string;
  receivedLines?: Record<string, { deliveredQty: number; damagedQty?: number }>;
  receiverNote?: string;
}): { ok: true; updatedOrder: B2bSharedOrder } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.retailerTenantId && input.actorTenantId !== order.distributorTenantId) {
    return { ok: false, error: 'Only the connected Retailer or Distributor can confirm delivery.' };
  }
  if (order.status !== 'DISPATCHED') {
    return { ok: false, error: `Order must be DISPATCHED before delivery confirmation (current: ${order.status}).` };
  }

  const nowIst = getIstDateTimeIso();
  let hasShortageOrDamage = false;

  const deliveredLines = order.lines.map((ln) => {
    const rec = input.receivedLines?.[ln.skuCode.toUpperCase()] ?? input.receivedLines?.[ln.skuCode];
    const delQty = rec ? Math.min(ln.dispatchedQty, Math.max(0, Math.round(rec.deliveredQty))) : ln.dispatchedQty;
    const dmgQty = rec ? Math.min(delQty, Math.max(0, Math.round(rec.damagedQty ?? 0))) : 0;
    const shortQty = Math.max(0, ln.dispatchedQty - delQty);
    if (shortQty > 0 || dmgQty > 0) hasShortageOrDamage = true;
    return {
      ...ln,
      deliveredQty: delQty,
      damagedQty: dmgQty,
      shortQty
    };
  });

  const podRef = `POD-${order.transactionRef}`;

  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'DELIVERED',
      lines: deliveredLines,
      deliveryPod: {
        deliveredAtIst: nowIst,
        confirmedByUid: input.actorUid,
        confirmedByName: input.actorName,
        podRef,
        receiverNote: input.receiverNote?.trim() || undefined,
        hasShortageOrDamage
      },
      updatedAtIst: nowIst,
      timeline: [
        ...order.timeline,
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'DELIVERED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: hasShortageOrDamage
            ? `Delivery confirmed (${podRef}) with shortage/damage flagged for reconciliation`
            : `Full delivery verified & confirmed (${podRef})`
        }
      ]
    }
  };
}

/** Controlled Order Cancellation — strictly blocked once goods are DISPATCHED or DELIVERED! */
export function cancelB2bOrder(input: {
  order: B2bSharedOrder;
  actorTenantId: string;
  actorName: string;
  reason: string;
}): { ok: true; updatedOrder: B2bSharedOrder } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.retailerTenantId && input.actorTenantId !== order.distributorTenantId) {
    return { ok: false, error: 'Unauthorized: only the connected Retailer or Distributor can cancel this order.' };
  }
  if (!['DRAFT', 'SUBMITTED', 'ACCEPTED', 'ALLOCATED'].includes(order.status)) {
    return { ok: false, error: `Cannot cancel order in state ${order.status} — use a Return/Claim workflow instead.` };
  }
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Provide a mandatory cancellation reason (at least 5 characters).' };
  }

  const nowIst = getIstDateTimeIso();
  return {
    ok: true,
    updatedOrder: {
      ...order,
      status: 'CANCELLED',
      cancellationReason: cleanReason,
      updatedAtIst: nowIst,
      timeline: [
        ...order.timeline,
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'CANCELLED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `Order ${order.transactionRef} cancelled before dispatch`,
          reason: cleanReason
        }
      ]
    }
  };
}

// ===== ISOLATED LOCAL STORAGE (LIVE VS DEMO_SANDBOX!) =====

function ordKey(mode: B2bDataMode): string {
  return mode === 'DEMO_SANDBOX' ? DEMO_B2B_ORDERS_KEY : LIVE_B2B_ORDERS_KEY;
}

function ordMem(mode: B2bDataMode): B2bLocalOrdersStore {
  return mode === 'DEMO_SANDBOX' ? memDemoOrders : memLiveOrders;
}

export function loadLocalB2bOrdersStore(mode: B2bDataMode = 'LIVE'): B2bLocalOrdersStore {
  const mem = ordMem(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ordKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<B2bLocalOrdersStore>;
        return { orders: Array.isArray(parsed.orders) ? parsed.orders : [] };
      }
    }
  } catch { /* fallback */ }
  return { orders: [...mem.orders] };
}

export function saveLocalB2bOrdersStore(mode: B2bDataMode, store: B2bLocalOrdersStore): void {
  const mem = ordMem(mode);
  mem.orders = [...store.orders];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ordKey(mode), JSON.stringify(store));
    }
  } catch { /* ignore */ }
}

export function clearLocalB2bOrdersStore(mode: 'ALL' | B2bDataMode = 'ALL'): void {
  const modes: B2bDataMode[] = mode === 'ALL' ? ['LIVE', 'DEMO_SANDBOX'] : [mode];
  for (const m of modes) {
    ordMem(m).orders = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(ordKey(m));
      }
    } catch { /* ignore */ }
  }
}
