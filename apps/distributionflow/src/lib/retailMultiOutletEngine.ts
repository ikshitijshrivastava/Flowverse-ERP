import type {
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  RetailBill,
  RetailOutletPriceOverride,
  RetailOutletTransfer,
  RetailOutletTransferLine,
  StockMovement,
  UserProfile
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { isOwnerLevelRole } from './rbac';

export function getAllowedOutletsForUser(
  user: UserProfile,
  branches: BranchWarehouse[]
): BranchWarehouse[] {
  const active = branches.filter((b) => b.active);
  if (isOwnerLevelRole(user.role) || user.branchIds.includes('*')) return active;
  const allowedSet = new Set(user.branchIds);
  return active.filter((b) => allowedSet.has(b.id));
}

export function canUserAccessOutlet(user: UserProfile, outletId: string): boolean {
  if (isOwnerLevelRole(user.role) || user.branchIds.includes('*')) return true;
  return user.branchIds.includes(outletId);
}

export function resolveEffectiveOutletPrice(input: {
  sku: ProductSKU;
  outletId: string;
  overrides: RetailOutletPriceOverride[];
}): { priceINR: number; isOverridden: boolean } {
  const hit = input.overrides.find((o) => o.outletId === input.outletId && o.skuId === input.sku.id);
  const central = roundMoney(input.sku.sellingPrice > 0 ? Math.min(input.sku.mrp, input.sku.sellingPrice) : input.sku.mrp);
  if (hit && hit.overrideSellingPriceINR > 0) {
    const capped = input.sku.mrp > 0 ? Math.min(input.sku.mrp, hit.overrideSellingPriceINR) : hit.overrideSellingPriceINR;
    return { priceINR: roundMoney(capped), isOverridden: true };
  }
  return { priceINR: central, isOverridden: false };
}

export function computeOutletStockMatrix(input: {
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
}): Array<{
  outletId: string;
  outletName: string;
  skuCountInStock: number;
  totalUnits: number;
  stockValueINR: number;
  qtyBySkuId: Record<string, number>;
}> {
  const skuCostMap = new Map(input.products.map((p) => [p.id, p.purchasePrice]));
  return input.outlets.map((o) => {
    const qtyBySkuId: Record<string, number> = {};
    let totalUnits = 0;
    let stockValueINR = 0;
    for (const b of input.batches) {
      if (b.warehouseId !== o.id || b.qtyAvailable <= 0) continue;
      qtyBySkuId[b.skuId] = (qtyBySkuId[b.skuId] ?? 0) + b.qtyAvailable;
      totalUnits += b.qtyAvailable;
      const cost = b.purchasePrice > 0 ? b.purchasePrice : (skuCostMap.get(b.skuId) ?? 0);
      stockValueINR = addMoney(stockValueINR, mulMoney(cost, b.qtyAvailable));
    }
    return {
      outletId: o.id,
      outletName: o.name,
      skuCountInStock: Object.keys(qtyBySkuId).length,
      totalUnits: roundMoney(totalUnits),
      stockValueINR,
      qtyBySkuId
    };
  });
}

export function createInterOutletTransfer(input: {
  transferSeq: number;
  fromOutlet: BranchWarehouse;
  toOutlet: BranchWarehouse;
  lines: RetailOutletTransferLine[];
  createdBy: string;
  isWarehouseToShop?: boolean;
  dateIso?: string;
}):
  | { ok: true; transfer: RetailOutletTransfer; outMovements: StockMovement[] }
  | { ok: false; error: string } {
  if (input.fromOutlet.id === input.toOutlet.id) {
    return { ok: false, error: 'Source and destination outlets must be different.' };
  }
  const validLines = input.lines.filter((l) => l.sentQty > 0);
  if (validLines.length === 0) {
    return { ok: false, error: 'Add at least one item with quantity > 0 to transfer.' };
  }

  const dateIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const trId = generateDocumentId('rtrf');
  const trNum = `TRF-${String(input.transferSeq).padStart(5, '0')}`;
  const totalValueINR = sumMoney(validLines.map((l) => mulMoney(l.unitCostINR, l.sentQty)));

  const transfer: RetailOutletTransfer = {
    id: trId,
    transferNumber: trNum,
    fromOutletId: input.fromOutlet.id,
    fromOutletName: input.fromOutlet.name,
    toOutletId: input.toOutlet.id,
    toOutletName: input.toOutlet.name,
    date: dateIso,
    lines: validLines,
    totalValueINR,
    status: 'IN_TRANSIT',
    createdBy: input.createdBy,
    createdAt: nowIst,
    isWarehouseToShop: input.isWarehouseToShop,
    syncStatus: 'LOCAL_ONLY'
  };

  const outMovements: StockMovement[] = validLines.map((ln, idx) => ({
    id: `${trId}_out_${idx + 1}`,
    skuId: ln.skuId,
    batchId: `shop-${input.fromOutlet.id}-${ln.skuId}`,
    warehouseId: input.fromOutlet.id,
    targetWarehouseId: input.toOutlet.id,
    type: 'TRANSFER_OUT',
    quantityDelta: -ln.sentQty,
    reason: `Transfer ${trNum} -> ${input.toOutlet.name} (In-Transit)`,
    createdBy: input.createdBy,
    createdAt: nowIst
  }));

  return { ok: true, transfer, outMovements };
}

export function confirmInterOutletTransferReceipt(input: {
  transfer: RetailOutletTransfer;
  receivedQtyBySkuId?: Record<string, number>;
  discrepancyNote?: string;
  confirmedBy: string;
}):
  | { ok: true; updatedTransfer: RetailOutletTransfer; inMovements: StockMovement[]; shortQtyTotal: number }
  | { ok: false; error: string } {
  if (input.transfer.status !== 'IN_TRANSIT') {
    return { ok: false, error: `Transfer ${input.transfer.transferNumber} is already ${input.transfer.status}.` };
  }
  const nowIst = getIstDateTimeIso();
  let shortQtyTotal = 0;

  const updatedLines: RetailOutletTransferLine[] = input.transfer.lines.map((ln) => {
    const recQty =
      input.receivedQtyBySkuId && typeof input.receivedQtyBySkuId[ln.skuId] === 'number'
        ? Math.max(0, Math.min(ln.sentQty, input.receivedQtyBySkuId[ln.skuId]))
        : ln.sentQty;
    shortQtyTotal += Math.max(0, ln.sentQty - recQty);
    return { ...ln, receivedQty: recQty };
  });

  if (shortQtyTotal > 0 && (input.discrepancyNote || '').trim().length < 5) {
    return { ok: false, error: 'Short receipt requires a discrepancy note (at least 5 characters).' };
  }

  const updatedTransfer: RetailOutletTransfer = {
    ...input.transfer,
    lines: updatedLines,
    status: 'RECEIVED',
    confirmedBy: input.confirmedBy,
    confirmedAt: nowIst,
    ...(input.discrepancyNote?.trim() ? { discrepancyNote: input.discrepancyNote.trim() } : {})
  };

  const inMovements: StockMovement[] = updatedLines
    .filter((l) => (l.receivedQty ?? 0) > 0)
    .map((ln, idx) => ({
      id: `${input.transfer.id}_in_${idx + 1}`,
      skuId: ln.skuId,
      batchId: `shop-${input.transfer.toOutletId}-${ln.skuId}`,
      warehouseId: input.transfer.toOutletId,
      type: 'TRANSFER_IN',
      quantityDelta: ln.receivedQty ?? ln.sentQty,
      reason: `Transfer Receipt ${input.transfer.transferNumber} from ${input.transfer.fromOutletName}`,
      createdBy: input.confirmedBy,
      createdAt: nowIst
    }));

  return { ok: true, updatedTransfer, inMovements, shortQtyTotal };
}

export function computeHeadOfficeOutletDashboard(input: {
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  bills: RetailBill[];
  transfers: RetailOutletTransfer[];
}): {
  rows: Array<{
    outletId: string;
    outletName: string;
    billsCount: number;
    salesINR: number;
    stockValueINR: number;
    inTransitInboundCount: number;
  }>;
  totalSalesINR: number;
  totalStockValueINR: number;
  totalInTransitTransfers: number;
} {
  const stockMatrix = computeOutletStockMatrix({
    outlets: input.outlets,
    products: input.products,
    batches: input.batches
  });
  const stockByOutlet = new Map(stockMatrix.map((s) => [s.outletId, s.stockValueINR]));

  const rows = input.outlets.map((o) => {
    const oBills = input.bills.filter((b) => b.outletId === o.id && b.status !== 'VOIDED');
    const salesINR = sumMoney(oBills.map((b) => b.grandTotal));
    const inTransitInboundCount = input.transfers.filter((t) => t.toOutletId === o.id && t.status === 'IN_TRANSIT').length;
    return {
      outletId: o.id,
      outletName: o.name,
      billsCount: oBills.length,
      salesINR,
      stockValueINR: stockByOutlet.get(o.id) ?? 0,
      inTransitInboundCount
    };
  });

  return {
    rows: rows.sort((a, b) => b.salesINR - a.salesINR),
    totalSalesINR: sumMoney(rows.map((r) => r.salesINR)),
    totalStockValueINR: sumMoney(rows.map((r) => r.stockValueINR)),
    totalInTransitTransfers: input.transfers.filter((t) => t.status === 'IN_TRANSIT').length
  };
}
