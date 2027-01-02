// FlowVerse StockFlow-ERP Commercial Inventory, Valuation, Batch/Serial, AR/AP & Reconciliation Engine (v26.0.0)
// Pure zero-CDN ESM module — executes identically in Browser POS & Node.js 24 automated + live Firestore tests!

export const TXN_TYPES = {
  PURCHASE: { label: "Purchase (GRN)", dir: "IN", affectsAp: true },
  SALES: { label: "Sales / Dispatch", dir: "OUT", affectsAr: true },
  TRANSFER: { label: "Warehouse Transfer", dir: "MOVE" },
  DAMAGE: { label: "Damage / Scrap", dir: "OUT" },
  SALES_RETURN: { label: "Sales Return (Credit Note)", dir: "IN", affectsAr: true },
  PURCHASE_RETURN: { label: "Purchase Return (Debit Note)", dir: "OUT", affectsAp: true },
  CLAIM: { label: "Supplier / Transit Claim", dir: "OUT", affectsAp: true },
  ADJUSTMENT: { label: "Controlled Stock Adjustment", dir: "ADJ" },
  BUILDFLOW_ISSUE: { label: "BuildFlow Site Material Issue", dir: "OUT" },
  DIST_SYNC: { label: "DistributionFlow B2B Dispatch Sync", dir: "OUT", affectsAr: true },
  RETAIL_SYNC: { label: "RetailFlow POS Sales Sync", dir: "OUT" },
  REVERSAL: { label: "Controlled Transaction Reversal", dir: "REV" }
};

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function round4(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 10000) / 10000;
}

export function normalizeSku(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._/-]/g, "");
}

export function parseSerialList(raw) {
  if (Array.isArray(raw)) {
    return [...new Set(raw.map((s) => String(s || "").trim().toUpperCase()).filter(Boolean))];
  }
  return [
    ...new Set(
      String(raw || "")
        .split(/[\n,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
  ];
}

export function buildDeterministicTxnId(type, refKey) {
  const t = String(type || "TXN").trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  const cleanRef = String(refKey || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  if (!cleanRef) throw new Error("Reference key is required to build a deterministic transaction ID.");
  return `txn_${t.toLowerCase()}_${cleanRef}`;
}

export function buildBatchDocId(itemId, warehouseId, batchNo) {
  const b = String(batchNo || "DEFAULT")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "_")
    .slice(0, 36);
  return `bat_${String(itemId).replace(/[^a-zA-Z0-9_-]/g, "_")}_${String(warehouseId).replace(/[^a-zA-Z0-9_-]/g, "_")}_${b}`;
}

export function isBatchExpired(expiryDateIso, todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)) {
  if (!expiryDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDateIso)) return false;
  return expiryDateIso < todayIso;
}

export function daysUntilExpiry(expiryDateIso, todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)) {
  if (!expiryDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDateIso)) return null;
  const a = new Date(todayIso + "T00:00:00Z").getTime();
  const b = new Date(expiryDateIso + "T00:00:00Z").getTime();
  return Math.round((b - a) / 86400000);
}

/**
 * Pure GST Line & Transaction Financial Calculator (supports Intra-state CGST+SGST vs Inter-state IGST).
 */
export function computeStockTransactionTotals(lines = [], isInterState = false) {
  let subtotalInr = 0;
  let totalDiscountInr = 0;
  let taxableInr = 0;
  let cgstInr = 0;
  let sgstInr = 0;
  let igstInr = 0;

  const normalizedLines = (lines || []).map((ln) => {
    const qty = Math.abs(Number(ln.qty || 0));
    const unitRate = Math.max(0, round2(ln.unitRate ?? ln.rate ?? 0));
    const discPct = Math.min(100, Math.max(0, Number(ln.discountPct || 0)));
    const gstRate = Math.max(0, Number(ln.gstRate ?? 0));
    const gross = round2(qty * unitRate);
    const disc = round2((gross * discPct) / 100);
    const taxable = round2(Math.max(0, gross - disc));
    const tax = round2((taxable * gstRate) / 100);
    const lIgst = isInterState ? tax : 0;
    const lCgst = isInterState ? 0 : round2(tax / 2);
    const lSgst = isInterState ? 0 : round2(tax - lCgst);
    const lineTotal = round2(taxable + lIgst + lCgst + lSgst);

    subtotalInr = round2(subtotalInr + gross);
    totalDiscountInr = round2(totalDiscountInr + disc);
    taxableInr = round2(taxableInr + taxable);
    cgstInr = round2(cgstInr + lCgst);
    sgstInr = round2(sgstInr + lSgst);
    igstInr = round2(igstInr + lIgst);

    return {
      ...ln,
      qty,
      unitRate,
      discountPct: discPct,
      gstRate,
      taxableInr: taxable,
      cgstInr: lCgst,
      sgstInr: lSgst,
      igstInr: lIgst,
      lineTotalInr: lineTotal
    };
  });

  const totalGstInr = round2(cgstInr + sgstInr + igstInr);
  const rawGrand = round2(taxableInr + totalGstInr);
  const grandTotalInr = Math.round(rawGrand);
  const roundOffInr = round2(grandTotalInr - rawGrand);

  return {
    lines: normalizedLines,
    subtotalInr,
    totalDiscountInr,
    taxableInr,
    cgstInr,
    sgstInr,
    igstInr,
    totalGstInr,
    roundOffInr,
    grandTotalInr
  };
}

/**
 * Computes new Weighted Average Cost (WAC) or FIFO layer stack & exact COGS/Profit on stock movement.
 * Enforces negative stock protection (`allowNegativeStock: false`), batch/expiry validation & serial uniqueness!
 */
export function applyStockMovementToItem({
  item,
  warehouseId,
  destWarehouseId = "",
  txnType,
  qty,
  unitCost = 0,
  saleRate = 0,
  batch = null,
  batchNo = "",
  expiryDate = "",
  serialNumbers = [],
  allowNegativeStock = false,
  blockExpiredSale = true,
  directionOverride = "" // for ADJUSTMENT / REVERSAL ("IN" | "OUT")
}) {
  if (!item) return { ok: false, error: "Item record not found." };
  const q = Number(qty || 0);
  if (!Number.isFinite(q) || q <= 0) {
    return { ok: false, error: `Quantity for "${item.name}" must be greater than 0.` };
  }
  if (!warehouseId) {
    return { ok: false, error: "Source warehouse is required." };
  }

  const tracking = String(item.trackingMode || "NONE").toUpperCase();
  const serials = parseSerialList(serialNumbers);
  const tMeta = TXN_TYPES[txnType];
  if (!tMeta) return { ok: false, error: `Unknown transaction type "${txnType}".` };

  const dir = directionOverride || tMeta.dir;
  if (dir === "MOVE" && (!destWarehouseId || destWarehouseId === warehouseId)) {
    return { ok: false, error: "Destination warehouse must be different from source warehouse for a stock transfer." };
  }

  // Tracking validation
  if (tracking === "BATCH_EXPIRY") {
    if (!String(batchNo || batch?.batchNo || "").trim()) {
      return { ok: false, error: `"${item.name}" requires Batch Number tracking.` };
    }
    if (dir === "IN" && expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      return { ok: false, error: `Invalid expiry date "${expiryDate}" for "${item.name}". Use YYYY-MM-DD.` };
    }
    if ((dir === "OUT" || dir === "MOVE") && blockExpiredSale && batch?.expiryDate && isBatchExpired(batch.expiryDate)) {
      return { ok: false, error: `Batch "${batch.batchNo}" of "${item.name}" expired on ${batch.expiryDate}. Write it off under Damage/Expiry instead of selling.` };
    }
  } else if (tracking === "SERIAL") {
    if (!Number.isInteger(q)) {
      return { ok: false, error: `Serial-tracked item "${item.name}" requires whole integer quantity.` };
    }
    if (serials.length !== q) {
      return { ok: false, error: `"${item.name}" requires exactly ${q} unique serial number(s) (received ${serials.length}).` };
    }
  }

  const whStock = { ...(item.warehouseStock || {}) };
  const currentWhQty = round4(Number(whStock[warehouseId] || 0));
  const currentTotalQty = round4(
    Object.values(whStock).reduce((s, v) => s + Number(v || 0), 0)
  );
  const currentAvgCost = round4(Number(item.avgUnitCost ?? item.purchaseRate ?? 0));
  const valMethod = String(item.valuationMethod || "WEIGHTED_AVG").toUpperCase();
  const fifoLayers = Array.isArray(item.fifoLayers)
    ? item.fifoLayers.map((l) => ({ ...l }))
    : currentTotalQty > 0
    ? [{ whId: warehouseId, qty: currentTotalQty, unitCost: currentAvgCost }]
    : [];

  // Batch & Serial checks
  const batchQty = batch ? round4(Number(batch.qtyOnHand || 0)) : 0;
  const batchSerials = new Set(Array.isArray(batch?.serialNumbers) ? batch.serialNumbers : []);
  const itemActiveSerials = new Set(Array.isArray(item.activeSerials) ? item.activeSerials : []);

  let nextWhQty = currentWhQty;
  let nextDestQty = destWarehouseId ? round4(Number(whStock[destWarehouseId] || 0)) : 0;
  let nextAvgCost = currentAvgCost;
  let cogsInr = 0;
  let valueDeltaInr = 0;
  let nextBatchQty = batchQty;

  if (dir === "IN") {
    const inCost = unitCost > 0 ? round4(unitCost) : currentAvgCost;
    if (tracking === "SERIAL") {
      const dupSerial = serials.find((s) => itemActiveSerials.has(s));
      if (dupSerial) {
        return { ok: false, error: `Duplicate serial number "${dupSerial}" already exists in active inventory for "${item.name}".` };
      }
      serials.forEach((s) => {
        itemActiveSerials.add(s);
        batchSerials.add(s);
      });
    }
    nextWhQty = round4(currentWhQty + q);
    whStock[warehouseId] = nextWhQty;

    const prevVal = Math.max(0, currentTotalQty) * currentAvgCost;
    const inVal = q * inCost;
    const nextTot = round4(currentTotalQty + q);
    nextAvgCost = nextTot > 0 ? round4((prevVal + inVal) / nextTot) : inCost;
    fifoLayers.push({ whId: warehouseId, qty: q, unitCost: inCost, batchNo: batchNo || "" });
    valueDeltaInr = round2(inVal);
    nextBatchQty = round4(batchQty + q);
  } else if (dir === "OUT") {
    if (!allowNegativeStock && currentWhQty < q) {
      return {
        ok: false,
        error: `Insufficient stock for "${item.name}" in warehouse ${warehouseId}: available ${currentWhQty} ${item.unit || "Pcs"}, requested ${q}. Negative stock is prohibited.`
      };
    }
    if (tracking === "BATCH_EXPIRY" && !allowNegativeStock && batch && batchQty < q) {
      return {
        ok: false,
        error: `Insufficient batch "${batch.batchNo}" stock for "${item.name}": available ${batchQty}, requested ${q}.`
      };
    }
    if (tracking === "SERIAL") {
      const missingSerial = serials.find((s) => !itemActiveSerials.has(s) || (batch && !batchSerials.has(s)));
      if (missingSerial) {
        return { ok: false, error: `Serial number "${missingSerial}" is not available in warehouse ${warehouseId} for "${item.name}".` };
      }
      serials.forEach((s) => {
        itemActiveSerials.delete(s);
        batchSerials.delete(s);
      });
    }

    nextWhQty = round4(currentWhQty - q);
    whStock[warehouseId] = nextWhQty;
    nextBatchQty = round4(batchQty - q);

    if (valMethod === "FIFO") {
      let rem = q;
      let consumedCost = 0;
      for (const layer of fifoLayers) {
        if (rem <= 0) break;
        if (layer.whId && layer.whId !== warehouseId) continue;
        const take = Math.min(layer.qty, rem);
        if (take > 0) {
          consumedCost += take * Number(layer.unitCost || currentAvgCost);
          layer.qty = round4(layer.qty - take);
          rem = round4(rem - take);
        }
      }
      if (rem > 0) consumedCost += rem * currentAvgCost;
      cogsInr = round2(consumedCost);
    } else {
      cogsInr = round2(q * currentAvgCost);
    }
    valueDeltaInr = round2(-cogsInr);
  } else if (dir === "MOVE") {
    if (!allowNegativeStock && currentWhQty < q) {
      return {
        ok: false,
        error: `Insufficient stock in source warehouse ${warehouseId} for transfer of "${item.name}": available ${currentWhQty}, requested ${q}.`
      };
    }
    if (tracking === "BATCH_EXPIRY" && !allowNegativeStock && batch && batchQty < q) {
      return { ok: false, error: `Insufficient batch "${batch.batchNo}" qty (${batchQty}) in ${warehouseId} for transfer.` };
    }
    if (tracking === "SERIAL") {
      const missingSerial = serials.find((s) => !batchSerials.has(s));
      if (missingSerial) {
        return { ok: false, error: `Serial "${missingSerial}" not found in source warehouse ${warehouseId}.` };
      }
      serials.forEach((s) => batchSerials.delete(s));
    }
    nextWhQty = round4(currentWhQty - q);
    nextDestQty = round4(nextDestQty + q);
    whStock[warehouseId] = nextWhQty;
    whStock[destWarehouseId] = nextDestQty;
    nextBatchQty = round4(batchQty - q);
    valueDeltaInr = 0;
    // Move FIFO layers cleanly
    let rem = q;
    const movedLayers = [];
    for (const layer of fifoLayers) {
      if (rem <= 0) break;
      if (layer.whId !== warehouseId) continue;
      const take = Math.min(layer.qty, rem);
      if (take > 0) {
        layer.qty = round4(layer.qty - take);
        movedLayers.push({ whId: destWarehouseId, qty: take, unitCost: layer.unitCost, batchNo: layer.batchNo || "" });
        rem = round4(rem - take);
      }
    }
    fifoLayers.push(...movedLayers);
  }

  const prunedLayers = fifoLayers.filter((l) => Number(l.qty || 0) > 0).slice(-60);
  const nextTotalQty = round4(Object.values(whStock).reduce((s, v) => s + Number(v || 0), 0));
  const stockValueInr =
    valMethod === "FIFO" && prunedLayers.length
      ? round2(prunedLayers.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitCost || 0), 0))
      : round2(Math.max(0, nextTotalQty) * nextAvgCost);

  const revenueInr = dir === "OUT" && saleRate > 0 ? round2(q * saleRate) : 0;
  const grossProfitInr = revenueInr > 0 ? round2(revenueInr - cogsInr) : 0;

  return {
    ok: true,
    error: "",
    dir,
    qty: q,
    nextWhQty,
    nextDestQty,
    nextTotalQty,
    nextAvgCost,
    stockValueInr,
    cogsInr,
    revenueInr,
    grossProfitInr,
    valueDeltaInr,
    warehouseStock: whStock,
    fifoLayers: prunedLayers,
    activeSerials: [...itemActiveSerials],
    nextBatchQty,
    nextBatchSerials: [...batchSerials],
    movedSerials: serials
  };
}

/**
 * Replays immutable stock_ledger entries and verifies exact reconciliation against live items[].warehouseStock!
 */
export function verifyStockLedgerIntegrity(items = [], ledgerEntries = []) {
  const expected = {};
  for (const e of ledgerEntries) {
    const key = `${e.itemId}::${e.warehouseId}`;
    expected[key] = round4((expected[key] || 0) + Number(e.qtyIn || 0) - Number(e.qtyOut || 0));
  }

  const discrepancies = [];
  for (const it of items) {
    const whMap = it.warehouseStock || {};
    const whIds = new Set([
      ...Object.keys(whMap),
      ...Object.keys(expected)
        .filter((k) => k.startsWith(`${it.id}::`))
        .map((k) => k.split("::")[1])
    ]);
    for (const whId of whIds) {
      const liveQty = round4(Number(whMap[whId] || 0));
      const ledQty = round4(Number(expected[`${it.id}::${whId}`] || 0));
      if (Math.abs(liveQty - ledQty) > 0.001) {
        discrepancies.push({
          itemId: it.id,
          sku: it.sku || "",
          name: it.name || "",
          warehouseId: whId,
          liveQty,
          ledgerQty: ledQty,
          variance: round4(liveQty - ledQty)
        });
      }
    }
  }

  return {
    reconciled: discrepancies.length === 0,
    discrepancyCount: discrepancies.length,
    discrepancies
  };
}

/**
 * Computes Inventory Valuation, Profitability & AR/AP Summary across items, transactions & parties.
 */
export function computeInventoryValuationAndProfit({ items = [], transactions = [], parties = [] }) {
  let totalStockUnits = 0;
  let totalValuationInr = 0;
  let lowStockCount = 0;

  const itemBreakdown = items.map((it) => {
    const qty = round4(
      Object.values(it.warehouseStock || {}).reduce((s, v) => s + Number(v || 0), 0)
    );
    const val = round2(Number(it.stockValueInr ?? qty * Number(it.avgUnitCost ?? it.purchaseRate ?? 0)));
    const isLow = Number(it.minStock || 0) > 0 && qty <= Number(it.minStock || 0);
    if (isLow) lowStockCount += 1;
    totalStockUnits = round4(totalStockUnits + qty);
    totalValuationInr = round2(totalValuationInr + val);
    return {
      id: it.id,
      sku: it.sku || "",
      name: it.name || "",
      unit: it.unit || "Pcs",
      qty,
      avgUnitCost: round2(it.avgUnitCost ?? it.purchaseRate ?? 0),
      saleRate: round2(it.saleRate ?? 0),
      valuationInr: val,
      valuationMethod: it.valuationMethod || "WEIGHTED_AVG",
      isLow
    };
  });

  let totalSalesRevenueInr = 0;
  let totalCogsInr = 0;
  let totalPurchaseInr = 0;
  let totalDamageLossInr = 0;

  for (const t of transactions) {
    if (String(t.status || "").toUpperCase() === "REVERSED") continue;
    if (t.txnType === "SALES" || t.txnType === "DIST_SYNC" || t.txnType === "RETAIL_SYNC") {
      totalSalesRevenueInr = round2(totalSalesRevenueInr + Number(t.taxableInr || 0));
      totalCogsInr = round2(totalCogsInr + Number(t.cogsInr || 0));
    } else if (t.txnType === "SALES_RETURN") {
      totalSalesRevenueInr = round2(totalSalesRevenueInr - Number(t.taxableInr || 0));
      totalCogsInr = round2(totalCogsInr - Number(t.cogsInr || 0));
    } else if (t.txnType === "PURCHASE") {
      totalPurchaseInr = round2(totalPurchaseInr + Number(t.grandTotalInr || 0));
    } else if (t.txnType === "DAMAGE") {
      totalDamageLossInr = round2(totalDamageLossInr + Number(t.cogsInr || 0));
    }
  }

  const grossProfitInr = round2(totalSalesRevenueInr - totalCogsInr);
  const grossMarginPct = totalSalesRevenueInr > 0 ? round2((grossProfitInr / totalSalesRevenueInr) * 100) : 0;

  let totalReceivablesInr = 0;
  let totalPayablesInr = 0;
  for (const p of parties) {
    totalReceivablesInr = round2(totalReceivablesInr + Math.max(0, Number(p.outstandingReceivable || 0)));
    totalPayablesInr = round2(totalPayablesInr + Math.max(0, Number(p.outstandingPayable || 0)));
  }

  return {
    totalSkus: items.length,
    totalStockUnits,
    totalValuationInr,
    lowStockCount,
    totalPurchaseInr,
    totalSalesRevenueInr,
    totalCogsInr,
    totalDamageLossInr,
    grossProfitInr,
    grossMarginPct,
    totalReceivablesInr,
    totalPayablesInr,
    itemBreakdown: itemBreakdown.sort((a, b) => b.valuationInr - a.valuationInr)
  };
}
