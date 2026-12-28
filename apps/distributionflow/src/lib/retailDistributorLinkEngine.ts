import type {
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  RetailDistributorLinkRecord,
  RetailLinkedDistributorOrder,
  RetailLinkedOrderStage,
  RetailOutletTransfer,
  SalesOrder,
  StockMovement
} from '../types/domain';
import { mulMoney, roundMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { generateCryptoRandomToken } from './secureCodeGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { createInterOutletTransfer } from './retailMultiOutletEngine';

export function createDistributorLinkInviteCode(distributorCodePrefix: string = 'DF'): string {
  const prefix = distributorCodePrefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'DF';
  return `${prefix}-LINK-${generateCryptoRandomToken(6)}`;
}

export function acceptDistributorLinkInvite(input: {
  inviteCode: string;
  retailTenantId: string;
  retailShopName: string;
  distributorTenantId: string;
  distributorName: string;
  distributorPhone?: string;
}): { ok: true; link: RetailDistributorLinkRecord } | { ok: false; error: string } {
  const cleanCode = input.inviteCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,4}-LINK-[A-Z0-9]{4,16}$/.test(cleanCode)) {
    return { ok: false, error: 'Invalid distributor link invite code format (expected e.g. DF-LINK-XXXXXX).' };
  }
  return {
    ok: true,
    link: {
      id: generateDocumentId('rdlnk'),
      mode: 'SEPARATE_DISTRIBUTOR_INVITE',
      inviteCode: cleanCode,
      retailTenantId: input.retailTenantId,
      retailShopName: input.retailShopName,
      distributorTenantId: input.distributorTenantId,
      distributorName: input.distributorName,
      distributorPhone: input.distributorPhone,
      linkedAt: getIstDateTimeIso(),
      active: true
    }
  };
}

export function buildShopToOwnWarehouseAutoTransfer(input: {
  transferSeq: number;
  warehouse: BranchWarehouse;
  shopOutlet: BranchWarehouse;
  products: ProductSKU[];
  batches: InventoryBatch[];
  createdBy: string;
  dateIso?: string;
}):
  | { ok: true; transfer: RetailOutletTransfer; outMovements: StockMovement[] }
  | { ok: false; error: string } {
  const shopQtyBySku = new Map<string, number>();
  const whQtyBySku = new Map<string, number>();
  for (const b of input.batches) {
    if (b.qtyAvailable <= 0) continue;
    if (b.warehouseId === input.shopOutlet.id) {
      shopQtyBySku.set(b.skuId, (shopQtyBySku.get(b.skuId) ?? 0) + b.qtyAvailable);
    } else if (b.warehouseId === input.warehouse.id) {
      whQtyBySku.set(b.skuId, (whQtyBySku.get(b.skuId) ?? 0) + b.qtyAvailable);
    }
  }

  const lines = input.products
    .filter((p) => p.active)
    .map((p) => {
      const shopQty = shopQtyBySku.get(p.id) ?? 0;
      const whQty = whQtyBySku.get(p.id) ?? 0;
      const shortage = Math.max(0, p.reorderLevel - shopQty);
      const sendQty = Math.min(whQty, shortage);
      return {
        skuId: p.id,
        skuName: p.name,
        sentQty: sendQty,
        unitCostINR: roundMoney(p.purchasePrice)
      };
    })
    .filter((l) => l.sentQty > 0);

  if (lines.length === 0) {
    return { ok: false, error: 'Shop stock is healthy or no spare stock available in own warehouse.' };
  }

  return createInterOutletTransfer({
    transferSeq: input.transferSeq,
    fromOutlet: input.warehouse,
    toOutlet: input.shopOutlet,
    lines,
    createdBy: input.createdBy,
    isWarehouseToShop: true,
    dateIso: input.dateIso
  });
}

export function createLinkedB2BReorderSalesOrder(input: {
  link: RetailDistributorLinkRecord;
  orderSeq: number;
  items: Array<{ sku: ProductSKU; qty: number }>;
  createdBy: string;
  dateIso?: string;
}):
  | { ok: true; salesOrder: SalesOrder; tracker: RetailLinkedDistributorOrder }
  | { ok: false; error: string } {
  const valid = input.items.filter((i) => i.qty > 0);
  if (valid.length === 0) {
    return { ok: false, error: 'Select at least one item to send to the linked distributor.' };
  }
  const dateIso = input.dateIso ?? getIstDateIso();
  const soId = generateDocumentId('so-rf');
  const orderNumber = `RF-B2B-${String(input.orderSeq).padStart(5, '0')}`;

  const lines = valid.map(({ sku, qty }) => {
    const rate = roundMoney(sku.purchasePrice > 0 ? sku.purchasePrice : sku.sellingPrice);
    return { skuId: sku.id, qty, unitPrice: rate, discountPercent: 0 };
  });
  const estimatedTotal = sumMoney(lines.map((l) => mulMoney(l.unitPrice, l.qty)));

  const salesOrder: SalesOrder = {
    id: soId,
    orderNumber,
    retailerId: input.link.retailTenantId,
    retailerName: input.link.retailShopName,
    warehouseId: 'wh-primary',
    orderDate: dateIso,
    status: 'DRAFT',
    source: 'B2B_PORTAL',
    createdBy: input.createdBy,
    lines,
    estimatedTotal,
    notes: `RetailFlow Linked Reorder via ${input.link.inviteCode || 'BOTH-MODE'}`
  };

  const tracker: RetailLinkedDistributorOrder = {
    id: generateDocumentId('rlo'),
    linkId: input.link.id,
    salesOrderId: soId,
    orderNumber,
    date: dateIso,
    distributorName: input.link.distributorName,
    itemCount: lines.length,
    totalAmountINR: estimatedTotal,
    stage: 'ORDERED'
  };

  return { ok: true, salesOrder, tracker };
}

export function advanceLinkedOrderStage(
  tracker: RetailLinkedDistributorOrder,
  nextStage: RetailLinkedOrderStage,
  billedInvoiceNumber?: string
): RetailLinkedDistributorOrder {
  const nowIst = getIstDateTimeIso();
  return {
    ...tracker,
    stage: nextStage,
    ...(nextStage === 'DELIVERED' ? { deliveredAt: nowIst } : {}),
    ...(nextStage === 'BILLED' ? { billedInvoiceNumber: billedInvoiceNumber || tracker.billedInvoiceNumber || `INV-${tracker.orderNumber}` } : {}),
    ...(nextStage === 'PAID' ? { paidAt: nowIst } : {})
  };
}
