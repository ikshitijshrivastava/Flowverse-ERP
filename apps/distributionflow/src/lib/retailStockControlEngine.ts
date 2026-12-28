import type {
  AppLanguage,
  InventoryBatch,
  PhysicalCountReason,
  ProductSKU,
  RetailExpiryBucketSummary,
  RetailExpiryDamageReturn,
  RetailMissedSale,
  RetailMissedSaleSummary,
  RetailReorderSuggestion,
  RetailStockAgeingBucket,
  RetailStockAgeingRow,
  RetailStockCountLine,
  RetailStockCountMode,
  RetailStockCountSession,
  RetailSupplier,
  RetailSupplierReorderDraft,
  RetailWastageShrinkageRow,
  StockMovement,
  UserRole
} from '../types/domain';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { diffDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { buildCsvReport } from './principalBiEngine';
import { isOwnerLevelRole } from './rbac';

/**
 * Picks 10 high-priority items for the Daily 2-Minute Mini-Count:
 * Prioritises low-stock items, high-value items, and items not counted recently.
 */
export function selectDailyMiniCountItems(input: {
  products: ProductSKU[];
  batches: InventoryBatch[];
  lastCountedDateBySku?: Record<string, string>;
  limit?: number;
}): RetailStockCountLine[] {
  const maxItems = Math.max(1, Math.min(20, input.limit ?? 10));
  const qtyBySku = new Map<string, number>();
  const shelfBySku = new Map<string, string>();
  for (const b of input.batches) {
    qtyBySku.set(b.skuId, (qtyBySku.get(b.skuId) ?? 0) + b.qtyAvailable);
    if (!shelfBySku.has(b.skuId)) shelfBySku.set(b.skuId, b.warehouseId || 'RACK-A');
  }

  const scored = input.products
    .filter((p) => p.active)
    .map((p) => {
      const sysQty = roundMoney(qtyBySku.get(p.id) ?? 0);
      const lastDate = input.lastCountedDateBySku?.[p.id] ?? '2000-01-01';
      const isLow = sysQty <= p.reorderLevel ? 1 : 0;
      const valScore = sysQty * p.purchasePrice;
      return { p, sysQty, lastDate, isLow, valScore };
    })
    .sort((a, b) => b.isLow - a.isLow || a.lastDate.localeCompare(b.lastDate) || b.valScore - a.valScore)
    .slice(0, maxItems);

  return scored.map(({ p, sysQty }) => ({
    skuId: p.id,
    skuName: p.name,
    shelfCode: shelfBySku.get(p.id) || 'SHELF-1',
    systemQty: sysQty,
    physicalQty: sysQty,
    varianceQty: 0,
    unitCostINR: roundMoney(p.purchasePrice),
    varianceValueINR: 0
  }));
}

/**
 * Submits a Mini-Count (10 items) or Full Shelf Count:
 * - Requires a variance `reason` on any item with `physicalQty !== systemQty`.
 * - Owners (`retail_owner`, `distributor_owner`, `owner_accountant`) can self-approve immediately and emit append-only stock adjustment movements!
 * - Managers / staff submit as `PENDING_APPROVAL` for owner review.
 */
export function submitRetailStockCountSession(input: {
  mode: RetailStockCountMode;
  outletId: string;
  shelfFilter?: string;
  lines: RetailStockCountLine[];
  countedByUid: string;
  countedByName: string;
  countedByRole: UserRole;
  ownerSelfApprove?: boolean;
  dateIso?: string;
}):
  | {
      ok: true;
      session: RetailStockCountSession;
      adjustmentMovements: StockMovement[];
    }
  | { ok: false; error: string } {
  if (input.lines.length === 0) {
    return { ok: false, error: 'Add at least one item to submit a stock count.' };
  }

  const normalizedLines: RetailStockCountLine[] = [];
  for (const ln of input.lines) {
    const phys = Math.max(0, ln.physicalQty);
    const varQty = Math.round((phys - ln.systemQty) * 1000) / 1000;
    if (varQty !== 0 && !ln.reason) {
      return {
        ok: false,
        error: `Select a variance reason for "${ln.skuName}" (variance ${varQty > 0 ? `+${varQty}` : varQty}).`
      };
    }
    normalizedLines.push({
      ...ln,
      physicalQty: phys,
      varianceQty: varQty,
      varianceValueINR: mulMoney(ln.unitCostINR, varQty)
    });
  }

  const totalVarianceValueINR = sumMoney(normalizedLines.map((l) => l.varianceValueINR));
  const todayIso = input.dateIso ?? getIstDateIso();
  const nowIst = getIstDateTimeIso();
  const canSelfApprove = Boolean(input.ownerSelfApprove && isOwnerLevelRole(input.countedByRole));
  const sessionId = generateDocumentId('rsc');

  const session: RetailStockCountSession = {
    id: sessionId,
    mode: input.mode,
    outletId: input.outletId,
    shelfFilter: input.shelfFilter,
    date: todayIso,
    createdAt: nowIst,
    lines: normalizedLines,
    totalVarianceValueINR,
    status: canSelfApprove ? 'APPROVED' : 'PENDING_APPROVAL',
    countedByUid: input.countedByUid,
    countedByName: input.countedByName,
    ...(canSelfApprove
      ? {
          approvedByName: input.countedByName,
          approvedAt: nowIst,
          ownerSelfApproved: true
        }
      : {}),
    syncStatus: 'LOCAL_ONLY'
  };

  const adjustmentMovements: StockMovement[] = canSelfApprove
    ? normalizedLines
        .filter((l) => l.varianceQty !== 0)
        .map((ln, idx) => ({
          id: `${sessionId}_adj_${idx + 1}`,
          skuId: ln.skuId,
          batchId: `shop-${input.outletId}-${ln.skuId}`,
          warehouseId: input.outletId,
          type: ln.reason === 'DAMAGE' ? 'DAMAGE' : 'ADJUSTMENT',
          quantityDelta: ln.varianceQty,
          reason: `RetailFlow ${input.mode} Count (${ln.reason}${ln.note ? `: ${ln.note}` : ''})`,
          createdBy: input.countedByName,
          createdAt: nowIst
        }))
    : [];

  return { ok: true, session, adjustmentMovements };
}

/** Classifies stock batches into 0–30, 31–60, 61–90, and 90+ day ageing buckets with actionable dead-stock playbooks. */
export function computeRetailStockAgeing(input: {
  products: ProductSKU[];
  batches: InventoryBatch[];
  asOfDateIso?: string;
}): {
  rows: RetailStockAgeingRow[];
  bucketTotals: Record<RetailStockAgeingBucket, { count: number; qty: number; valueINR: number }>;
} {
  const today = input.asOfDateIso ?? getIstDateIso();
  const skuMap = new Map(input.products.map((p) => [p.id, p]));
  const bucketTotals: Record<RetailStockAgeingBucket, { count: number; qty: number; valueINR: number }> = {
    '0_30': { count: 0, qty: 0, valueINR: 0 },
    '31_60': { count: 0, qty: 0, valueINR: 0 },
    '61_90': { count: 0, qty: 0, valueINR: 0 },
    '90_PLUS': { count: 0, qty: 0, valueINR: 0 }
  };

  const rows: RetailStockAgeingRow[] = [];
  for (const b of input.batches) {
    if (b.qtyAvailable <= 0) continue;
    const sku = skuMap.get(b.skuId);
    const refDate = b.mfgDate || today;
    const ageDays = Math.max(0, diffDaysIst(refDate, today));
    const bucket: RetailStockAgeingBucket =
      ageDays <= 30 ? '0_30' : ageDays <= 60 ? '31_60' : ageDays <= 90 ? '61_90' : '90_PLUS';
    const unitCost = b.purchasePrice > 0 ? b.purchasePrice : (sku?.purchasePrice ?? 0);
    const val = mulMoney(unitCost, b.qtyAvailable);
    const daysToExpiry = b.expiryDate ? diffDaysIst(today, b.expiryDate) : 365;

    const suggestedAction: RetailStockAgeingRow['suggestedAction'] =
      bucket === '90_PLUS'
        ? (daysToExpiry <= 60 ? 'SUPPLIER_RETURN' : 'CLEARANCE_DISCOUNT')
        : bucket === '61_90'
          ? 'COMBO_BUNDLE'
          : 'HOLD';

    bucketTotals[bucket].count += 1;
    bucketTotals[bucket].qty += b.qtyAvailable;
    bucketTotals[bucket].valueINR = addMoney(bucketTotals[bucket].valueINR, val);

    rows.push({
      batchId: b.id,
      skuId: b.skuId,
      skuName: sku?.name ?? b.skuId,
      batchNumber: b.batchNumber,
      shelfCode: b.warehouseId || 'SHELF-1',
      qtyAvailable: b.qtyAvailable,
      ageDays,
      bucket,
      stockValueINR: val,
      suggestedAction
    });
  }

  return {
    rows: rows.sort((a, b) => b.ageDays - a.ageDays),
    bucketTotals
  };
}

/** Groups batches into Expiry Buckets (Expired, 0-30d, 31-60d, 61-90d, 90+d). */
export function computeRetailExpiryBuckets(input: {
  products: ProductSKU[];
  batches: InventoryBatch[];
  asOfDateIso?: string;
}): RetailExpiryBucketSummary[] {
  const today = input.asOfDateIso ?? getIstDateIso();
  const skuMap = new Map(input.products.map((p) => [p.id, p]));

  const defs: Array<{ bucket: RetailExpiryBucketSummary['bucket']; en: string; hi: string }> = [
    { bucket: 'EXPIRED', en: 'Expired (Remove from Shelf)', hi: 'एक्सपायर (शेल्फ से हटाएँ)' },
    { bucket: '0_30_DAYS', en: 'Expiring in 0–30 Days', hi: '0–30 दिन में एक्सपायर' },
    { bucket: '31_60_DAYS', en: 'Expiring in 31–60 Days', hi: '31–60 दिन में एक्सपायर' },
    { bucket: '61_90_DAYS', en: 'Expiring in 61–90 Days', hi: '61–90 दिन में एक्सपायर' },
    { bucket: '90_PLUS_DAYS', en: 'Safe (90+ Days)', hi: 'सुरक्षित (90+ दिन)' }
  ];

  const map = new Map<RetailExpiryBucketSummary['bucket'], RetailExpiryBucketSummary>(
    defs.map((d) => [
      d.bucket,
      {
        bucket: d.bucket,
        labelEn: d.en,
        labelHinglish: d.hi,
        batchCount: 0,
        totalQty: 0,
        totalValueINR: 0,
        batches: []
      }
    ])
  );

  for (const b of input.batches) {
    if (b.qtyAvailable <= 0 || !b.expiryDate) continue;
    const sku = skuMap.get(b.skuId);
    const daysLeft = diffDaysIst(today, b.expiryDate);
    const key: RetailExpiryBucketSummary['bucket'] =
      daysLeft < 0
        ? 'EXPIRED'
        : daysLeft <= 30
          ? '0_30_DAYS'
          : daysLeft <= 60
            ? '31_60_DAYS'
            : daysLeft <= 90
              ? '61_90_DAYS'
              : '90_PLUS_DAYS';
    const unitCost = b.purchasePrice > 0 ? b.purchasePrice : (sku?.purchasePrice ?? 0);
    const val = mulMoney(unitCost, b.qtyAvailable);
    const entry = map.get(key)!;
    entry.batchCount += 1;
    entry.totalQty += b.qtyAvailable;
    entry.totalValueINR = addMoney(entry.totalValueINR, val);
    entry.batches.push({
      batchId: b.id,
      skuId: b.skuId,
      skuName: sku?.name ?? b.skuId,
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate,
      daysLeft,
      qtyAvailable: b.qtyAvailable,
      valueINR: val
    });
  }

  return defs.map((d) => map.get(d.bucket)!);
}

/** Aggregates "Asked, But Not Available" missed sales ranked by ask frequency & quantity. */
export function analyzeRetailMissedSales(missedSales: RetailMissedSale[]): RetailMissedSaleSummary[] {
  const map = new Map<string, RetailMissedSaleSummary>();
  for (const m of missedSales) {
    const key = m.itemNameRequested.trim().toLowerCase();
    if (!key) continue;
    const cur = map.get(key) ?? {
      itemKey: key,
      itemName: m.itemNameRequested.trim(),
      askCount: 0,
      totalRequestedQty: 0,
      lastAskedDate: m.date
    };
    cur.askCount += 1;
    cur.totalRequestedQty += Math.max(1, m.requestedQty);
    if (m.date > cur.lastAskedDate) cur.lastAskedDate = m.date;
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.askCount - a.askCount || b.totalRequestedQty - a.totalRequestedQty);
}

/**
 * Generates supplier-wise reorder drafts from:
 * `targetStock = avgDailySales * (leadTimeDays + targetCoverDays)`
 * `suggestedOrderQty = max(0, ceil(targetStock - currentStock - pendingOrderQty))`
 * Includes ready-to-send 1-tap WhatsApp link + PDF builder!
 */
export function generateSupplierReorderDrafts(input: {
  shopName: string;
  products: ProductSKU[];
  suppliers: RetailSupplier[];
  batches: InventoryBatch[];
  avgDailySalesBySku: Record<string, number>;
  pendingOrderQtyBySku?: Record<string, number>;
  supplierIdBySku?: Record<string, string>;
  targetCoverDays?: number;
  lang?: AppLanguage;
}): RetailSupplierReorderDraft[] {
  const coverDays = Math.max(1, Math.floor(input.targetCoverDays ?? 7));
  const stockBySku = new Map<string, number>();
  for (const b of input.batches) {
    stockBySku.set(b.skuId, (stockBySku.get(b.skuId) ?? 0) + b.qtyAvailable);
  }

  const supMap = new Map(input.suppliers.map((s) => [s.id, s]));
  const fallbackSup: RetailSupplier = input.suppliers[0] ?? {
    id: 'sup-default',
    name: 'Primary Supplier',
    phone: '',
    creditDays: 15,
    leadTimeDays: 2,
    active: true,
    createdAt: getIstDateTimeIso()
  };

  const grouped = new Map<string, RetailReorderSuggestion[]>();

  for (const sku of input.products.filter((p) => p.active)) {
    const avgDaily = Math.max(0, input.avgDailySalesBySku[sku.id] ?? 0);
    const currentStock = Math.max(0, stockBySku.get(sku.id) ?? 0);
    const pendingQty = Math.max(0, input.pendingOrderQtyBySku?.[sku.id] ?? 0);
    const supId = input.supplierIdBySku?.[sku.id] || sku.principalId || fallbackSup.id;
    const sup = supMap.get(supId) ?? fallbackSup;

    const targetStock =
      avgDaily > 0
        ? Math.ceil(avgDaily * (sup.leadTimeDays + coverDays))
        : sku.reorderLevel;
    const needed = Math.max(0, Math.ceil(targetStock - currentStock - pendingQty));
    if (needed <= 0) continue;

    const estCost = roundMoney(sku.purchasePrice > 0 ? sku.purchasePrice : sku.sellingPrice * 0.8);
    const row: RetailReorderSuggestion = {
      skuId: sku.id,
      skuName: sku.name,
      supplierId: sup.id,
      supplierName: sup.name,
      avgDailySales: roundMoney(avgDaily),
      leadTimeDays: sup.leadTimeDays,
      currentStock,
      pendingOrderQty: pendingQty,
      suggestedOrderQty: needed,
      estimatedUnitCostINR: estCost,
      estimatedLineTotalINR: mulMoney(estCost, needed)
    };
    const arr = grouped.get(sup.id) ?? [];
    arr.push(row);
    grouped.set(sup.id, arr);
  }

  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  const drafts: RetailSupplierReorderDraft[] = [];

  for (const [supId, items] of grouped.entries()) {
    const sup = supMap.get(supId) ?? fallbackSup;
    const totalEstimatedINR = sumMoney(items.map((i) => i.estimatedLineTotalINR));
    const linesTxt = items.map((i, idx) => `${idx + 1}. ${i.skuName} — ${i.suggestedOrderQty} qty`).join('\n');
    const whatsappMessage = isHi
      ? `नमस्ते ${sup.name}, ${input.shopName} की तरफ़ से नया स्टॉक ऑर्डर:\n${linesTxt}\nअनुमानित राशि: ${formatINR(totalEstimatedINR)}`
      : `Namaste ${sup.name}, purchase order from ${input.shopName}:\n${linesTxt}\nEst. Value: ${formatINR(totalEstimatedINR)}`;
    const phone = normalizeIndianPhoneForLinks(sup.phone);
    const whatsappUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(whatsappMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

    drafts.push({
      supplierId: sup.id,
      supplierName: sup.name,
      supplierPhone: sup.phone,
      items,
      totalEstimatedINR,
      whatsappUrl,
      whatsappMessage
    });
  }

  return drafts.sort((a, b) => b.totalEstimatedINR - a.totalEstimatedINR);
}

export async function downloadSupplierReorderPdf(draft: RetailSupplierReorderDraft, shopName: string): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.text(`${shopName} — Purchase Order`, 14, 18);
  doc.setFontSize(10);
  doc.text(`Supplier: ${draft.supplierName} (${draft.supplierPhone || 'N/A'})`, 14, 26);
  doc.text(`Date: ${getIstDateIso()}`, 14, 32);

  let y = 42;
  doc.text('#   Item                                      Qty     Est. Rate    Est. Total', 14, y);
  y += 6;
  draft.items.forEach((it, idx) => {
    if (y > 275) return;
    doc.text(
      `${idx + 1}.  ${it.skuName.slice(0, 36).padEnd(38, ' ')}  ${String(it.suggestedOrderQty).padStart(4, ' ')}    ${it.estimatedUnitCostINR.toFixed(2).padStart(8, ' ')}    ${it.estimatedLineTotalINR.toFixed(2).padStart(9, ' ')}`,
      14,
      y
    );
    y += 6;
  });
  y += 4;
  doc.text(`Estimated Total: INR ${draft.totalEstimatedINR.toFixed(2)}`, 14, y);

  const filename = `PO-${draft.supplierName.replace(/[^a-zA-Z0-9]+/g, '_')}-${getIstDateIso()}.pdf`;
  if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return filename;
}

/** Summarises wastage & shrinkage losses across stock count shortages + expiry/damage supplier returns. */
export function computeWastageAndShrinkageReport(input: {
  countSessions: RetailStockCountSession[];
  expiryDamageReturns: RetailExpiryDamageReturn[];
}): {
  rows: RetailWastageShrinkageRow[];
  totalLossValueINR: number;
  csvText: string;
} {
  const map = new Map<RetailWastageShrinkageRow['reason'], RetailWastageShrinkageRow>();

  const addLoss = (reason: RetailWastageShrinkageRow['reason'], qty: number, val: number) => {
    const cur = map.get(reason) ?? { reason, incidentCount: 0, totalQtyLost: 0, totalLossValueINR: 0 };
    cur.incidentCount += 1;
    cur.totalQtyLost = roundMoney(cur.totalQtyLost + qty);
    cur.totalLossValueINR = addMoney(cur.totalLossValueINR, val);
    map.set(reason, cur);
  };

  for (const sess of input.countSessions) {
    for (const ln of sess.lines) {
      if (ln.varianceQty < 0) {
        const lossQty = Math.abs(ln.varianceQty);
        const lossVal = Math.abs(ln.varianceValueINR);
        addLoss((ln.reason ?? 'COUNTING_ERROR') as PhysicalCountReason, lossQty, lossVal);
      }
    }
  }

  for (const ret of input.expiryDamageReturns) {
    const reason: RetailWastageShrinkageRow['reason'] =
      ret.kind === 'EXPIRY' ? 'EXPIRY_RETURN' : 'DAMAGE_RETURN';
    const qty = ret.items.reduce((s, i) => s + i.qty, 0);
    // Unrecovered loss = return value minus credit note received (or full value if pending)
    const recovered = ret.creditNoteStatus === 'PENDING_CN' ? 0 : (ret.creditNoteAmountINR ?? 0);
    const netLoss = roundMoney(Math.max(0, subMoney(ret.totalReturnValueINR, recovered)));
    addLoss(reason, qty, netLoss);
  }

  const rows = Array.from(map.values()).sort((a, b) => b.totalLossValueINR - a.totalLossValueINR);
  const totalLossValueINR = sumMoney(rows.map((r) => r.totalLossValueINR));
  const csvText = buildCsvReport(
    ['Loss Reason', 'Incidents', 'Total Qty Lost', 'Loss Value (INR)'],
    rows.map((r) => [r.reason, r.incidentCount, r.totalQtyLost, r.totalLossValueINR.toFixed(2)])
  );
  return { rows, totalLossValueINR, csvText };
}
