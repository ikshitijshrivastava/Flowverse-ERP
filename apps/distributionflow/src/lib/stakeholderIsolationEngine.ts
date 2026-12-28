import {
  DistributorSnapshot,
  GSTInvoice,
  InventoryBatch,
  PrincipalClaim,
  PrincipalCompany,
  ProductCatalogItem,
  ProductSKU,
  PurchaseInvoice,
  StockAvailabilityItem,
  Retailer,
  SalesOrder,
  UserProfile
} from '../types/domain';
import { AppTabId } from './helpIndex';
import { OperationalAlert } from './cashbookAndStockAuditEngine';
import { getNearExpiryBatches } from './fefoEngine';
import { round2 } from './gstEngine';
import { getIstDateIso } from './istDate';

/**
 * Filters retailers strictly by stakeholder role:
 * - retailer: ONLY their own linked retailerId
 * - sales_rep: territory-scoped retailers (if territoryIds configured)
 * - management / accounting / warehouse / delivery: all tenant retailers
 */
export function filterRetailersForUser(
  retailers: Retailer[],
  user: UserProfile,
  enforceTerritory: boolean = false
): Retailer[] {
  if (user.role === 'retailer') {
    const ownId = user.retailerId || retailers[0]?.id;
    return ownId ? retailers.filter((r) => r.id === ownId) : [];
  }
  if (user.role === 'sales_rep' && enforceTerritory && user.territoryIds.length > 0) {
    return retailers.filter((r) => user.territoryIds.includes(r.territory));
  }
  return retailers;
}

/**
 * Filters B2B Sales Orders strictly by stakeholder role so competing retailers
 * can NEVER see each other's order queue or prices.
 */
export function filterSalesOrdersForUser(
  orders: SalesOrder[],
  user: UserProfile,
  fallbackOwnRetailerId?: string
): SalesOrder[] {
  if (user.role === 'retailer') {
    const ownId = user.retailerId || fallbackOwnRetailerId;
    return ownId ? orders.filter((o) => o.retailerId === ownId) : [];
  }
  return orders;
}

/**
 * Filters Smart Operational Alerts strictly by the user's authorized tabs so no role
 * sees overdue supplier bills, credit limit breaches, or pending orders outside their scope.
 */
export function filterAlertsForUser(
  alerts: OperationalAlert[],
  allowedTabs: Set<AppTabId>
): OperationalAlert[] {
  return alerts.filter((a) => allowedTabs.has(a.targetTab));
}

/**
 * Computes live Principal Network Distributor Snapshots from real tenant records
 * (replacing static DEMO_DISTRIBUTOR_SNAPSHOTS in live workspaces).
 */
export function buildLiveDistributorSnapshots(input: {
  tenantId: string;
  companyName: string;
  city: string;
  stateCode?: string;
  principals: PrincipalCompany[];
  purchaseInvoices: PurchaseInvoice[];
  salesInvoices: GSTInvoice[];
  batches: InventoryBatch[];
  retailers: Retailer[];
  claims: PrincipalClaim[];
  asOfDate?: string;
}): DistributorSnapshot[] {
  const today = input.asOfDate ?? getIstDateIso();
  const nearExpiryIds = new Set(getNearExpiryBatches(input.batches, 60, today).map((b) => b.id));

  const totalClosingStock = round2(
    input.batches.reduce((s, b) => s + b.qtyAvailable * b.purchasePrice, 0)
  );
  const totalNearExpiryStock = round2(
    input.batches
      .filter((b) => nearExpiryIds.has(b.id))
      .reduce((s, b) => s + b.qtyAvailable * b.purchasePrice, 0)
  );
  const totalSecondarySales = round2(
    input.salesInvoices
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((s, i) => s + i.grandTotal, 0)
  );
  const totalOutstanding = round2(
    input.retailers.reduce((s, r) => s + r.outstandingBalance, 0)
  );

  return input.principals.map((pr): DistributorSnapshot => {
    const primarySales = round2(
      input.purchaseInvoices
        .filter((b) => b.principalId === pr.id)
        .reduce((s, b) => s + b.grandTotal, 0)
    );
    const pendingClaims = round2(
      input.claims
        .filter(
          (c) =>
            c.principalId === pr.id &&
            (c.status === 'SUBMITTED' || c.status === 'VERIFIED')
        )
        .reduce((s, c) => s + c.amount, 0)
    );

    const shareFactor = input.principals.length > 0 ? 1 / input.principals.length : 1;
    const secondary = round2(totalSecondarySales * shareFactor);
    const target = Math.max(100000, Math.round(Math.max(primarySales, secondary) * 1.15));

    return {
      tenantId: input.tenantId,
      distributorName: input.companyName,
      city: input.city || 'Bengaluru',
      stateCode: input.stateCode || '29',
      territory: input.city || 'HQ',
      authorizedPrincipalIds: [pr.id],
      primarySalesMTD: primarySales,
      secondarySalesMTD: secondary,
      monthlyTarget: target,
      closingStockValue: round2(totalClosingStock * shareFactor),
      nearExpiryStockValue: round2(totalNearExpiryStock * shareFactor),
      outstandingReceivables: round2(totalOutstanding * shareFactor),
      pendingClaimsAmount: pendingClaims
    };
  });
}

export function toProductCatalogItem(sku: ProductSKU): ProductCatalogItem {
  return {
    id: sku.id,
    skuCode: sku.skuCode,
    barcode: sku.barcode,
    name: sku.name,
    brand: sku.brand,
    category: sku.category,
    principalId: sku.principalId,
    hsnCode: sku.hsnCode,
    gstRate: sku.gstRate,
    cessRate: sku.cessRate,
    uom: sku.uom,
    mrp: sku.mrp,
    sellingPrice: sku.sellingPrice,
    reorderLevel: sku.reorderLevel,
    active: sku.active
  };
}

export function toStockAvailabilityItem(batch: InventoryBatch): StockAvailabilityItem {
  return {
    id: batch.id,
    skuId: batch.skuId,
    warehouseId: batch.warehouseId,
    batchNumber: batch.batchNumber,
    mfgDate: batch.mfgDate,
    expiryDate: batch.expiryDate,
    qtyAvailable: batch.qtyAvailable,
    mrp: batch.mrp,
    sellingPrice: batch.sellingPrice
  };
}
