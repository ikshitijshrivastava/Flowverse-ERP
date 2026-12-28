import type {
  B2bBusinessConnection,
  B2bCatalogItem,
  B2bDataMode,
  B2bPriceChangeDiff,
  B2bPriceList,
  B2bRetailerOfferComparisonRow,
  B2bSchemeProfitabilityBreakdown,
  B2bSchemeType,
  B2bStockAvailabilityStatus,
  B2bTradeScheme,
  B2bVolumeSlabTier
} from '../types/domain';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';

const LIVE_B2B_CATALOG_KEY = 'distflow_b2b_catalog_live_v75';
const DEMO_B2B_CATALOG_KEY = 'distflow_b2b_catalog_demo_v75';

export interface B2bLocalCatalogStore {
  catalogItems: B2bCatalogItem[];
  priceLists: B2bPriceList[];
  schemes: B2bTradeScheme[];
}

const memLiveCatalog: B2bLocalCatalogStore = { catalogItems: [], priceLists: [], schemes: [] };
const memDemoCatalog: B2bLocalCatalogStore = { catalogItems: [], priceLists: [], schemes: [] };

function cleanSeg(raw: string, fallback: string): string {
  return (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || fallback;
}

export function buildB2bCatalogItemId(distributorTenantId: string, skuCode: string): string {
  return `${cleanSeg(distributorTenantId, 'dist')}__${cleanSeg(skuCode.toUpperCase(), 'SKU')}`;
}

export function deriveB2bStockStatus(availableQty: number, moq: number): B2bStockAvailabilityStatus {
  if (availableQty <= 0) return 'OUT_OF_STOCK';
  if (availableQty < Math.max(10, moq * 2)) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export function validateB2bOrderQuantity(
  item: Pick<B2bCatalogItem, 'name' | 'moq' | 'orderMultiple' | 'isDiscontinued'>,
  requestedQty: number
): { ok: true; validQty: number } | { ok: false; error: string; suggestedQty: number } {
  if (item.isDiscontinued) {
    return { ok: false, error: `"${item.name}" is discontinued and cannot be ordered.`, suggestedQty: 0 };
  }
  const moq = Math.max(1, Math.round(item.moq || 1));
  const multiple = Math.max(1, Math.round(item.orderMultiple || 1));
  const qty = Math.round(requestedQty);
  if (!Number.isFinite(qty) || qty < moq) {
    const suggested = Math.ceil(moq / multiple) * multiple;
    return {
      ok: false,
      error: `Minimum order quantity for "${item.name}" is ${moq} (order multiples of ${multiple}).`,
      suggestedQty: suggested
    };
  }
  if (qty % multiple !== 0) {
    const suggested = Math.ceil(qty / multiple) * multiple;
    return {
      ok: false,
      error: `"${item.name}" must be ordered in multiples of ${multiple} (nearest valid quantity: ${suggested}).`,
      suggestedQty: suggested
    };
  }
  return { ok: true, validQty: qty };
}

/** Sample CSV template for Excel/CSV catalogue upload by Indian distributors. */
export function buildSampleB2bCatalogCsv(): string {
  const header = [
    'skuCode', 'barcode', 'name', 'brand', 'category', 'hsnCode', 'gstRate', 'uom',
    'mrp', 'baseSellingPrice', 'distributorCostPrice', 'moq', 'packSize', 'orderMultiple',
    'availableQty', 'expectedReplenishmentIso', 'isNewLaunch', 'isDiscontinued', 'description', 'photoUrl'
  ].join(',');
  const rows = [
    'ATT-5K,8901725121112,"Aashirvaad Chakki Atta 5kg",Aashirvaad,Staples,1101,5,PCS,265,228,205,5,5,5,120,,YES,NO,"Whole wheat chakki atta 5kg trade pack",',
    'OIL-1L,8901491101813,"Fortune Sunflower Oil 1L",Fortune,"Edible Oil",1512,5,LTR,155,132,119,10,10,5,240,,NO,NO,"Refined sunflower oil 1L pouch carton",',
    'SOP-100,8901030865213,"Lux Bath Soap 100g",Lux,"Personal Care",3401,18,PCS,42,32,27,12,12,6,360,,NO,NO,"Standard 100g trade pack of 12",',
    'TEA-250,8901030705113,"Red Label Tea 250g",Brooke Bond,Beverages,0902,5,PCS,155,128,112,6,6,6,0,2026-12-28,NO,NO,"Assam blend 250g pack",'
  ];
  return [header, ...rows].join('\n');
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

/** Parses Distributor Excel/CSV catalogue upload into validated B2bCatalogItem records. */
export function parseB2bCatalogCsv(input: {
  csvText: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  actorName: string;
  dataMode?: B2bDataMode;
}): { items: B2bCatalogItem[]; errors: string[] } {
  const lines = (input.csvText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { items: [], errors: ['CSV must include a header row and at least one product row.'] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIdx = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const idxSku = colIdx(['skucode', 'sku', 'itemcode']);
  const idxBar = colIdx(['barcode', 'ean', 'ean13']);
  const idxName = colIdx(['name', 'productname', 'itemname']);
  const idxBrand = colIdx(['brand']);
  const idxCat = colIdx(['category']);
  const idxHsn = colIdx(['hsncode', 'hsn']);
  const idxGst = colIdx(['gstrate', 'gst', 'gstpercent']);
  const idxUom = colIdx(['uom', 'unit']);
  const idxMrp = colIdx(['mrp']);
  const idxSell = colIdx(['basesellingprice', 'sellingprice', 'ptr', 'rate', 'price']);
  const idxCost = colIdx(['distributorcostprice', 'costprice', 'cost', 'purchaseprice']);
  const idxMoq = colIdx(['moq', 'minorderqty']);
  const idxPack = colIdx(['packsize', 'pack']);
  const idxMult = colIdx(['ordermultiple', 'multiple']);
  const idxQty = colIdx(['availableqty', 'stockqty', 'stock', 'qty']);
  const idxRepl = colIdx(['expectedreplenishmentiso', 'replenishmentdate', 'restockdate']);
  const idxNew = colIdx(['isnewlaunch', 'newlaunch']);
  const idxDisc = colIdx(['isdiscontinued', 'discontinued']);
  const idxDesc = colIdx(['description', 'desc']);
  const idxPhoto = colIdx(['photourl', 'photo', 'imageurl']);

  if (idxName < 0 || idxMrp < 0 || idxSell < 0) {
    return { items: [], errors: ['CSV header must include at least name, mrp, and baseSellingPrice columns.'] };
  }

  const nowIst = getIstDateTimeIso();
  const items: B2bCatalogItem[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const get = (i: number) => (i >= 0 && i < cols.length ? cols[i].trim() : '');
    const name = get(idxName);
    const mrp = Number(get(idxMrp));
    const sell = Number(get(idxSell));
    if (!name) {
      errors.push(`Row ${r + 1}: missing product name.`);
      continue;
    }
    if (!Number.isFinite(mrp) || mrp <= 0 || !Number.isFinite(sell) || sell <= 0) {
      errors.push(`Row ${r + 1} (${name}): invalid MRP or selling price.`);
      continue;
    }
    if (sell > mrp) {
      errors.push(`Row ${r + 1} (${name}): trade selling price ₹${sell} cannot exceed MRP ₹${mrp}.`);
      continue;
    }
    const skuCode = (get(idxSku) || `SKU-${r}`).toUpperCase();
    const gstRate = Number(get(idxGst)) || 0;
    const costRaw = Number(get(idxCost));
    const moq = Math.max(1, Math.round(Number(get(idxMoq)) || 1));
    const packSize = Math.max(1, Math.round(Number(get(idxPack)) || 1));
    const orderMultiple = Math.max(1, Math.round(Number(get(idxMult)) || 1));
    const availableQty = Math.max(0, Number(get(idxQty)) || 0);
    const isNewLaunch = /^(yes|true|1)$/i.test(get(idxNew));
    const isDiscontinued = /^(yes|true|1)$/i.test(get(idxDisc));

    items.push({
      id: buildB2bCatalogItemId(input.distributorTenantId, skuCode),
      distributorTenantId: input.distributorTenantId,
      distributorBusinessName: input.distributorBusinessName,
      skuId: skuCode.toLowerCase(),
      skuCode,
      barcode: get(idxBar) || skuCode,
      name,
      brand: get(idxBrand) || 'General',
      category: get(idxCat) || 'General Trade',
      description: get(idxDesc) || undefined,
      photoUrl: get(idxPhoto) || undefined,
      hsnCode: get(idxHsn) || '2106',
      gstRate: Math.max(0, Math.min(28, gstRate)),
      uom: (get(idxUom) || 'PCS').toUpperCase(),
      mrp: round2(mrp),
      baseSellingPrice: round2(sell),
      priceIncludesGst: false,
      distributorCostPrice: Number.isFinite(costRaw) && costRaw > 0 ? round2(costRaw) : undefined,
      moq,
      packSize,
      orderMultiple,
      stockStatus: deriveB2bStockStatus(availableQty, moq),
      availableQty,
      expectedReplenishmentIso: get(idxRepl) || undefined,
      isNewLaunch,
      isDiscontinued,
      published: true,
      updatedAtIst: nowIst,
      updatedBy: input.actorName || 'Distributor Owner',
      dataMode: input.dataMode ?? 'LIVE'
    });
  }

  return { items, errors };
}

/** Creates or updates a versioned B2B Price List (General or Retailer-Specific) with full change history for Price Protection. */
export function createOrUpdateB2bPriceList(input: {
  existing?: B2bPriceList | null;
  distributorTenantId: string;
  name: string;
  scope: 'GENERAL' | 'RETAILER_SPECIFIC';
  targetRetailerTenantId?: string;
  targetRetailerName?: string;
  pricesBySkuCode: Record<string, number>;
  effectiveFromIso?: string;
  effectiveToIso?: string;
  actorName: string;
  changeReason: string;
  dataMode?: B2bDataMode;
}): { ok: true; priceList: B2bPriceList } | { ok: false; error: string } {
  const cleanName = (input.name || '').trim();
  if (cleanName.length < 2) return { ok: false, error: 'Enter a price list name (at least 2 characters).' };
  if (input.scope === 'RETAILER_SPECIFIC' && !input.targetRetailerTenantId?.trim()) {
    return { ok: false, error: 'Select a target retailer for a retailer-specific price list.' };
  }
  const cleanReason = (input.changeReason || '').trim();
  if (cleanReason.length < 3) {
    return { ok: false, error: 'Provide a short reason for this price list creation/change.' };
  }

  const normalizedPrices: Record<string, number> = {};
  for (const [sku, price] of Object.entries(input.pricesBySkuCode)) {
    const val = Number(price);
    if (!Number.isFinite(val) || val <= 0) {
      return { ok: false, error: `Invalid price for SKU ${sku}: must be greater than ₹0.` };
    }
    normalizedPrices[sku.trim().toUpperCase()] = round2(val);
  }
  if (Object.keys(normalizedPrices).length === 0) {
    return { ok: false, error: 'Add at least one SKU price to the price list.' };
  }

  const nowIst = getIstDateTimeIso();
  const prevPrices = input.existing?.pricesBySkuCode ?? {};
  const changes: B2bPriceChangeDiff[] = [];
  for (const [skuCode, newPriceINR] of Object.entries(normalizedPrices)) {
    const oldPriceINR = prevPrices[skuCode] ?? 0;
    if (oldPriceINR !== newPriceINR) {
      changes.push({ skuCode, oldPriceINR, newPriceINR });
    }
  }
  const nextVersion = (input.existing?.version ?? 0) + 1;

  const priceList: B2bPriceList = {
    id: input.existing?.id ?? generateDocumentId('b2bpl'),
    distributorTenantId: input.distributorTenantId,
    name: cleanName,
    scope: input.scope,
    targetRetailerTenantId: input.scope === 'RETAILER_SPECIFIC' ? input.targetRetailerTenantId?.trim() : undefined,
    targetRetailerName: input.scope === 'RETAILER_SPECIFIC' ? input.targetRetailerName?.trim() : undefined,
    version: nextVersion,
    active: true,
    effectiveFromIso: input.effectiveFromIso || input.existing?.effectiveFromIso || getIstDateIso(),
    effectiveToIso: input.effectiveToIso || input.existing?.effectiveToIso,
    pricesBySkuCode: normalizedPrices,
    versionHistory: [
      ...(input.existing?.versionHistory ?? []),
      {
        version: nextVersion,
        changedAtIst: nowIst,
        changedBy: input.actorName || 'Distributor Owner',
        reason: cleanReason,
        changes
      }
    ],
    updatedAtIst: nowIst,
    updatedBy: input.actorName || 'Distributor Owner',
    dataMode: input.dataMode ?? input.existing?.dataMode ?? 'LIVE'
  };

  return { ok: true, priceList };
}

/** Creates a validated B2B trade scheme (Percent Discount, Flat Discount, BOGO / Free Qty, or Volume Slab). */
export function createB2bTradeScheme(input: {
  distributorTenantId: string;
  name: string;
  type: B2bSchemeType;
  scope: 'ALL_RETAILERS' | 'RETAILER_SPECIFIC';
  targetRetailerTenantId?: string;
  skuCodes?: string[];
  minQty?: number;
  discountPercent?: number;
  flatDiscountINR?: number;
  buyQty?: number;
  freeQty?: number;
  slabTiers?: B2bVolumeSlabTier[];
  startDateIso?: string;
  endDateIso: string;
  createdBy: string;
  dataMode?: B2bDataMode;
}): { ok: true; scheme: B2bTradeScheme } | { ok: false; error: string } {
  const cleanName = (input.name || '').trim();
  if (cleanName.length < 3) return { ok: false, error: 'Enter a scheme name (min 3 chars).' };
  if (input.scope === 'RETAILER_SPECIFIC' && !input.targetRetailerTenantId?.trim()) {
    return { ok: false, error: 'Select a target retailer for a retailer-specific scheme.' };
  }
  const startDateIso = input.startDateIso || getIstDateIso();
  if (!input.endDateIso || input.endDateIso < startDateIso) {
    return { ok: false, error: 'Scheme end date must be on or after the start date.' };
  }

  if (input.type === 'BOGO_FREE_QTY') {
    if (!input.buyQty || input.buyQty <= 0 || !input.freeQty || input.freeQty <= 0) {
      return { ok: false, error: 'BOGO / Free Quantity scheme requires Buy Qty > 0 and Free Qty > 0.' };
    }
  } else if (input.type === 'PERCENT_DISCOUNT') {
    if (!input.discountPercent || input.discountPercent <= 0 || input.discountPercent > 50) {
      return { ok: false, error: 'Percent discount must be between 0.1% and 50%.' };
    }
  } else if (input.type === 'FLAT_DISCOUNT') {
    if (!input.flatDiscountINR || input.flatDiscountINR <= 0) {
      return { ok: false, error: 'Flat discount amount must be greater than ₹0.' };
    }
  } else if (input.type === 'VOLUME_SLAB') {
    if (!input.slabTiers || input.slabTiers.length === 0) {
      return { ok: false, error: 'Volume slab scheme requires at least one slab tier.' };
    }
  }

  const scheme: B2bTradeScheme = {
    id: generateDocumentId('b2bsch'),
    distributorTenantId: input.distributorTenantId,
    name: cleanName,
    type: input.type,
    scope: input.scope,
    targetRetailerTenantId: input.scope === 'RETAILER_SPECIFIC' ? input.targetRetailerTenantId?.trim() : undefined,
    skuCodes: (input.skuCodes ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean),
    minQty: Math.max(1, Math.round(input.minQty ?? input.buyQty ?? 1)),
    discountPercent: input.discountPercent,
    flatDiscountINR: input.flatDiscountINR,
    buyQty: input.buyQty,
    freeQty: input.freeQty,
    slabTiers: input.slabTiers ? [...input.slabTiers].sort((a, b) => a.minQty - b.minQty) : undefined,
    startDateIso,
    endDateIso: input.endDateIso,
    active: true,
    version: 1,
    createdAtIst: getIstDateTimeIso(),
    createdBy: input.createdBy || 'Distributor Owner',
    dataMode: input.dataMode ?? 'LIVE'
  };

  return { ok: true, scheme };
}

/** Resolves the exact price list and trade rate for a given retailer (retailer-specific overrides general). */
export function resolveEffectiveB2bPriceForRetailer(input: {
  catalogItem: B2bCatalogItem;
  retailerTenantId: string;
  priceLists: readonly B2bPriceList[];
  asOfDateIso?: string;
}): { unitPriceExclGstINR: number; priceListId: string; priceListName: string; priceListVersion: number } {
  const asOf = input.asOfDateIso || getIstDateIso();
  const skuKey = input.catalogItem.skuCode.toUpperCase();
  const eligible = input.priceLists.filter(
    (pl) =>
      pl.active &&
      pl.distributorTenantId === input.catalogItem.distributorTenantId &&
      pl.effectiveFromIso <= asOf &&
      (!pl.effectiveToIso || pl.effectiveToIso >= asOf) &&
      typeof pl.pricesBySkuCode[skuKey] === 'number'
  );

  // 1. Retailer-specific price list takes strict precedence
  const specific = eligible
    .filter((pl) => pl.scope === 'RETAILER_SPECIFIC' && pl.targetRetailerTenantId === input.retailerTenantId)
    .sort((a, b) => b.version - a.version)[0];
  if (specific) {
    return {
      unitPriceExclGstINR: round2(specific.pricesBySkuCode[skuKey]),
      priceListId: specific.id,
      priceListName: specific.name,
      priceListVersion: specific.version
    };
  }

  // 2. General distributor price list
  const general = eligible
    .filter((pl) => pl.scope === 'GENERAL')
    .sort((a, b) => b.version - a.version)[0];
  if (general) {
    return {
      unitPriceExclGstINR: round2(general.pricesBySkuCode[skuKey]),
      priceListId: general.id,
      priceListName: general.name,
      priceListVersion: general.version
    };
  }

  // 3. Fallback to catalogue base trade selling price
  return {
    unitPriceExclGstINR: round2(input.catalogItem.baseSellingPrice),
    priceListId: 'CATALOG-BASE',
    priceListName: 'Standard Catalogue Rate',
    priceListVersion: 1
  };
}

/**
 * Requirement 7B: Scheme Profitability Calculator.
 * Accurately computes Buy-X-Get-Y-Free, Percent/Flat & Volume-Slab schemes, effective per-unit purchase cost,
 * CGST Section 15(3)(a) trade-discount GST treatment (never inflating GST on free goods!),
 * retailer savings & margin at MRP, and distributor gross margin impact when cost data is available.
 */
export function calculateB2bSchemeProfitability(input: {
  catalogItem: Pick<B2bCatalogItem, 'skuCode' | 'name' | 'mrp' | 'baseSellingPrice' | 'gstRate' | 'distributorCostPrice'>;
  orderQty: number;
  agreedUnitPriceExclGstINR?: number;
  scheme?: B2bTradeScheme | null;
  asOfDateIso?: string;
  includeDistributorMargin?: boolean;
}): B2bSchemeProfitabilityBreakdown {
  const qty = Math.max(1, Math.round(input.orderQty));
  const asOf = input.asOfDateIso || getIstDateIso();
  const skuKey = input.catalogItem.skuCode.toUpperCase();
  const unitPrice = round2(input.agreedUnitPriceExclGstINR ?? input.catalogItem.baseSellingPrice);
  const grossTaxable = round2(unitPrice * qty);

  let freeQty = 0;
  let schemeDiscountINR = 0;
  let appliedScheme: B2bTradeScheme | undefined;

  const sch = input.scheme;
  const schemeMatches =
    Boolean(sch && sch.active) &&
    sch!.startDateIso <= asOf &&
    sch!.endDateIso >= asOf &&
    (sch!.skuCodes.length === 0 || sch!.skuCodes.includes(skuKey)) &&
    qty >= sch!.minQty;

  if (schemeMatches && sch) {
    appliedScheme = sch;
    if (sch.type === 'BOGO_FREE_QTY' && sch.buyQty && sch.freeQty) {
      const sets = Math.floor(qty / sch.buyQty);
      freeQty = sets * sch.freeQty;
    } else if (sch.type === 'PERCENT_DISCOUNT' && sch.discountPercent) {
      schemeDiscountINR = round2((grossTaxable * sch.discountPercent) / 100);
    } else if (sch.type === 'FLAT_DISCOUNT' && sch.flatDiscountINR) {
      schemeDiscountINR = round2(Math.min(grossTaxable, sch.flatDiscountINR));
    } else if (sch.type === 'VOLUME_SLAB' && sch.slabTiers && sch.slabTiers.length > 0) {
      const bestTier = [...sch.slabTiers].filter((t) => qty >= t.minQty).sort((a, b) => b.minQty - a.minQty)[0];
      if (bestTier) {
        if (bestTier.discountPercent) {
          schemeDiscountINR = round2((grossTaxable * bestTier.discountPercent) / 100);
        }
        if (bestTier.freeQty) {
          freeQty = bestTier.freeQty;
        }
      }
    }
  }

  // Indian GST rule (CGST Sec 15(3)(a)): known invoice trade discount reduces taxable value BEFORE GST; free goods carry ₹0 taxable value!
  const taxableAmountINR = round2(Math.max(0, grossTaxable - schemeDiscountINR));
  const gstRate = Math.max(0, input.catalogItem.gstRate || 0);
  const gstAmountINR = round2((taxableAmountINR * gstRate) / 100);
  const totalInvoicePayableINR = round2(taxableAmountINR + gstAmountINR);

  const totalSaleableUnits = qty + freeQty;
  const effectiveUnitCostExclGstINR = round2(taxableAmountINR / Math.max(1, totalSaleableUnits));
  const effectiveUnitCostInclGstINR = round2(totalInvoicePayableINR / Math.max(1, totalSaleableUnits));

  // Total retailer savings = price-list savings + scheme discount + trade value of free units
  const baseCatalogValueAllUnits = round2(input.catalogItem.baseSellingPrice * totalSaleableUnits);
  const retailerSavingsINR = round2(Math.max(0, baseCatalogValueAllUnits - taxableAmountINR));
  const mrp = Math.max(0.01, input.catalogItem.mrp);
  const retailerMarginAtMrpPercent = round2(((mrp - effectiveUnitCostInclGstINR) / mrp) * 100);

  let distributorCostPerUnitINR: number | undefined;
  let distributorGrossMarginINR: number | undefined;
  let distributorGrossMarginPercent: number | undefined;
  let distributorMarginImpactINR: number | undefined;

  if (input.includeDistributorMargin && typeof input.catalogItem.distributorCostPrice === 'number' && input.catalogItem.distributorCostPrice > 0) {
    distributorCostPerUnitINR = round2(input.catalogItem.distributorCostPrice);
    const totalCostAllShippedUnits = round2(distributorCostPerUnitINR * totalSaleableUnits);
    distributorGrossMarginINR = round2(taxableAmountINR - totalCostAllShippedUnits);
    distributorGrossMarginPercent = taxableAmountINR > 0 ? round2((distributorGrossMarginINR / taxableAmountINR) * 100) : 0;
    const baseMarginNoScheme = round2(grossTaxable - distributorCostPerUnitINR * qty);
    distributorMarginImpactINR = round2(distributorGrossMarginINR - baseMarginNoScheme); // Negative value shows exact scheme cost to distributor
  }

  const gstTreatmentNote =
    freeQty > 0
      ? `GST (${gstRate}%) is applied strictly on taxable invoiced value (${taxableAmountINR.toFixed(2)}); ${freeQty} free unit(s) carry ₹0 taxable value and reduce effective unit cost across all ${totalSaleableUnits} saleable units.`
      : `GST (${gstRate}%) is computed on net taxable value after invoice trade discount (CGST Sec 15(3)(a)).`;

  return {
    skuCode: input.catalogItem.skuCode,
    skuName: input.catalogItem.name,
    orderQty: qty,
    freeQty,
    totalSaleableUnits,
    mrpPerUnitINR: input.catalogItem.mrp,
    distributorSellingPriceINR: unitPrice,
    retailerBasePurchasePriceINR: unitPrice,
    schemeId: appliedScheme?.id,
    schemeName: appliedScheme?.name,
    schemeDiscountINR,
    taxableAmountINR,
    gstRate,
    gstAmountINR,
    totalInvoicePayableINR,
    effectiveUnitCostExclGstINR,
    effectiveUnitCostInclGstINR,
    retailerSavingsINR,
    retailerMarginAtMrpPercent,
    distributorCostPerUnitINR,
    distributorGrossMarginINR,
    distributorGrossMarginPercent,
    distributorMarginImpactINR,
    gstTreatmentNote
  };
}

/**
 * Retailer Discovery & Multi-Distributor Price/Scheme Comparison Engine.
 * Strictly scopes to ACTIVE connected distributors, strips confidential distributorCostPrice,
 * evaluates best scheme per distributor, and flags Best Price per barcode/SKU!
 */
export function compareConnectedDistributorOffersForRetailer(input: {
  retailerTenantId: string;
  connections: readonly B2bBusinessConnection[];
  catalogItems: readonly B2bCatalogItem[];
  priceLists: readonly B2bPriceList[];
  schemes: readonly B2bTradeScheme[];
  searchQuery?: string;
  categoryFilter?: string;
  brandFilter?: string;
  onlyNewLaunches?: boolean;
  onlyWithSchemes?: boolean;
  compareQty?: number;
  asOfDateIso?: string;
}): B2bRetailerOfferComparisonRow[] {
  const asOf = input.asOfDateIso || getIstDateIso();
  const activeConns = input.connections.filter(
    (c) => c.retailerTenantId === input.retailerTenantId && c.status === 'ACTIVE'
  );
  const connByDist = new Map(activeConns.map((c) => [c.distributorTenantId, c]));
  const q = (input.searchQuery || '').trim().toLowerCase();

  const rawRows: B2bRetailerOfferComparisonRow[] = [];

  for (const item of input.catalogItems) {
    const conn = connByDist.get(item.distributorTenantId);
    if (!conn) continue; // Strict tenant isolation: unconnected distributors NEVER visible!
    if (!item.published || item.isDiscontinued) continue;
    if (input.onlyNewLaunches && !item.isNewLaunch) continue;
    if (input.categoryFilter && input.categoryFilter !== 'ALL' && item.category !== input.categoryFilter) continue;
    if (input.brandFilter && input.brandFilter !== 'ALL' && item.brand !== input.brandFilter) continue;
    if (q) {
      const hay = `${item.name} ${item.brand} ${item.category} ${item.skuCode} ${item.barcode} ${conn.distributorBusinessName}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const resolvedPrice = resolveEffectiveB2bPriceForRetailer({
      catalogItem: item,
      retailerTenantId: input.retailerTenantId,
      priceLists: input.priceLists,
      asOfDateIso: asOf
    });

    const evalQty = Math.max(item.moq || 1, Math.round(input.compareQty ?? item.moq ?? 10));
    const eligibleSchemes = input.schemes.filter(
      (s) =>
        s.active &&
        s.distributorTenantId === item.distributorTenantId &&
        s.startDateIso <= asOf &&
        s.endDateIso >= asOf &&
        (s.scope === 'ALL_RETAILERS' || s.targetRetailerTenantId === input.retailerTenantId) &&
        (s.skuCodes.length === 0 || s.skuCodes.includes(item.skuCode.toUpperCase()))
    );

    // Pick scheme delivering lowest effective unit cost for retailer
    let bestScheme: B2bTradeScheme | undefined;
    let bestBreakdown = calculateB2bSchemeProfitability({
      catalogItem: item,
      orderQty: evalQty,
      agreedUnitPriceExclGstINR: resolvedPrice.unitPriceExclGstINR,
      scheme: null,
      asOfDateIso: asOf,
      includeDistributorMargin: false
    });

    for (const sch of eligibleSchemes) {
      const cand = calculateB2bSchemeProfitability({
        catalogItem: item,
        orderQty: evalQty,
        agreedUnitPriceExclGstINR: resolvedPrice.unitPriceExclGstINR,
        scheme: sch,
        asOfDateIso: asOf,
        includeDistributorMargin: false
      });
      if (cand.effectiveUnitCostInclGstINR < bestBreakdown.effectiveUnitCostInclGstINR) {
        bestBreakdown = cand;
        bestScheme = sch;
      }
    }

    if (input.onlyWithSchemes && !bestScheme) continue;

    // Strip confidential distributorCostPrice before returning to Retailer!
    const { distributorCostPrice: _secretCost, ...retailerSafeItem } = item;
    void _secretCost;

    rawRows.push({
      catalogItem: retailerSafeItem,
      connectionId: conn.id,
      distributorTenantId: conn.distributorTenantId,
      distributorBusinessName: conn.distributorBusinessName,
      deliveryTerritory: conn.terms.deliveryTerritory,
      paymentTermsDays: conn.terms.paymentTermsDays,
      creditLimitINR: conn.terms.creditLimitINR,
      appliedPriceListName: resolvedPrice.priceListName,
      appliedPriceListVersion: resolvedPrice.priceListVersion,
      appliedScheme: bestScheme,
      profitability: bestBreakdown,
      isBestPrice: false
    });
  }

  // Flag Best Price per barcode (or skuCode) across connected distributors!
  const bestPriceByBarcode = new Map<string, number>();
  for (const row of rawRows) {
    const key = (row.catalogItem.barcode || row.catalogItem.skuCode).toUpperCase();
    const prev = bestPriceByBarcode.get(key);
    if (prev === undefined || row.profitability.effectiveUnitCostInclGstINR < prev) {
      bestPriceByBarcode.set(key, row.profitability.effectiveUnitCostInclGstINR);
    }
  }

  return rawRows
    .map((row) => {
      const key = (row.catalogItem.barcode || row.catalogItem.skuCode).toUpperCase();
      return {
        ...row,
        isBestPrice: Math.abs(row.profitability.effectiveUnitCostInclGstINR - (bestPriceByBarcode.get(key) ?? 0)) <= 0.01
      };
    })
    .sort((a, b) => a.profitability.effectiveUnitCostInclGstINR - b.profitability.effectiveUnitCostInclGstINR);
}

// ===== ISOLATED LOCAL STORAGE (STRICT LIVE VS DEMO_SANDBOX SEPARATION!) =====

function catKey(mode: B2bDataMode): string {
  return mode === 'DEMO_SANDBOX' ? DEMO_B2B_CATALOG_KEY : LIVE_B2B_CATALOG_KEY;
}

function catMem(mode: B2bDataMode): B2bLocalCatalogStore {
  return mode === 'DEMO_SANDBOX' ? memDemoCatalog : memLiveCatalog;
}

export function loadLocalB2bCatalogStore(mode: B2bDataMode = 'LIVE'): B2bLocalCatalogStore {
  const mem = catMem(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(catKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<B2bLocalCatalogStore>;
        return {
          catalogItems: Array.isArray(parsed.catalogItems) ? parsed.catalogItems : [],
          priceLists: Array.isArray(parsed.priceLists) ? parsed.priceLists : [],
          schemes: Array.isArray(parsed.schemes) ? parsed.schemes : []
        };
      }
    }
  } catch { /* fallback */ }
  return {
    catalogItems: [...mem.catalogItems],
    priceLists: [...mem.priceLists],
    schemes: [...mem.schemes]
  };
}

export function saveLocalB2bCatalogStore(mode: B2bDataMode, store: B2bLocalCatalogStore): void {
  const mem = catMem(mode);
  mem.catalogItems = [...store.catalogItems];
  mem.priceLists = [...store.priceLists];
  mem.schemes = [...store.schemes];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(catKey(mode), JSON.stringify(store));
    }
  } catch { /* ignore */ }
}

export function clearLocalB2bCatalogStore(mode: 'ALL' | B2bDataMode = 'ALL'): void {
  const modes: B2bDataMode[] = mode === 'ALL' ? ['LIVE', 'DEMO_SANDBOX'] : [mode];
  for (const m of modes) {
    const mem = catMem(m);
    mem.catalogItems = [];
    mem.priceLists = [];
    mem.schemes = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(catKey(m));
      }
    } catch { /* ignore */ }
  }
}
