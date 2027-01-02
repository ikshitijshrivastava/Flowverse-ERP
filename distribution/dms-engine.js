// FlowVerse DistributionFlow-ERP Commercial FMCG Distribution Management Engine (v28.0.0)
// Pure zero-CDN ESM module — runs identically in Browser & Node.js 24 automated + live Firestore tests!

export const BEAT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const RETAILER_CHANNELS = ["Kirana / General Trade", "Supermarket / Modern Trade", "Pharmacy / Chemist", "HoReCa / Institutional", "Sub-Distributor / Wholesale"];
export const RETURN_TYPES = ["SALEABLE", "EXPIRED", "DAMAGED_TRANSIT"];

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function round4(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 10000) / 10000;
}

export function normalizeCode(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._/-]/g, "");
}

export function buildDeterministicDmsKey(prefix, rawRef) {
  const clean = String(rawRef || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 52);
  if (!clean) throw new Error("Reference key is required to build a deterministic DMS document ID.");
  return `${prefix}_${clean}`;
}

export function evaluateOrderLineWithSchemes({
  item,
  qty,
  unitRate,
  extraDiscountPct = 0,
  maxAllowedExtraDiscountPct = 100,
  schemes = [],
  todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10),
  isInterState = false
}) {
  const q = round4(Number(qty || 0));
  if (!Number.isFinite(q) || q <= 0) {
    return { valid: false, error: `Order quantity for "${item?.name || "item"}" must be greater than 0.` };
  }
  const rate = Math.max(0, round2(unitRate ?? item?.saleRate ?? 0));
  const extraPct = Math.max(0, round2(extraDiscountPct || 0));
  const maxExtra = Math.max(0, round2(maxAllowedExtraDiscountPct ?? 0));

  if (extraPct > maxExtra) {
    return {
      valid: false,
      error: `Unauthorized discount (${extraPct}%): your role allows max ${maxExtra}% extra discount beyond approved schemes. Manager approval required.`
    };
  }

  let freeQty = 0;
  let schemeDiscPct = 0;
  let schemeFlatInr = 0;
  let appliedSchemeName = "";

  const activeSchemes = (schemes || []).filter((s) => {
    if (s.active === false) return false;
    if (s.validFrom && todayIso < s.validFrom) return false;
    if (s.validUntil && todayIso > s.validUntil) return false;
    const skuMatch = !s.sku || s.sku === "ALL" || normalizeCode(s.sku) === normalizeCode(item?.sku || "");
    const minMet = q >= Number(s.minQty || 0);
    return skuMatch && minMet;
  });

  for (const s of activeSchemes) {
    const stype = String(s.schemeType || "SLAB_PCT").toUpperCase();
    if (stype === "BUY_X_GET_Y") {
      const buyX = Math.max(1, Number(s.buyQty || 10));
      const getY = Math.max(0, Number(s.freeQty || 1));
      const earnedFree = Math.floor(q / buyX) * getY;
      if (earnedFree > freeQty) {
        freeQty = earnedFree;
        appliedSchemeName = s.name || `Buy ${buyX} Get ${getY} Free`;
      }
    } else if (stype === "SLAB_PCT") {
      const pct = Math.min(50, Math.max(0, Number(s.discountPct || 0)));
      if (pct > schemeDiscPct) {
        schemeDiscPct = pct;
        appliedSchemeName = s.name || `${pct}% Slab Scheme`;
      }
    } else if (stype === "FLAT_INR") {
      const flat = Math.max(0, round2(s.flatDiscountInr || 0));
      if (flat > schemeFlatInr) {
        schemeFlatInr = flat;
        appliedSchemeName = s.name || `₹${flat} Flat Scheme`;
      }
    }
  }

  const grossInr = round2(q * rate);
  const schemePctAmt = round2((grossInr * schemeDiscPct) / 100);
  const extraPctAmt = round2((grossInr * extraPct) / 100);
  const totalDiscountInr = round2(Math.min(grossInr, schemePctAmt + schemeFlatInr + extraPctAmt));
  const schemeValueInr = round2(schemePctAmt + schemeFlatInr + freeQty * rate);
  const taxableInr = round2(Math.max(0, grossInr - totalDiscountInr));
  const gstRate = Math.max(0, Number(item?.gstRate ?? 18));
  const totalGst = round2((taxableInr * gstRate) / 100);
  const igstInr = isInterState ? totalGst : 0;
  const cgstInr = isInterState ? 0 : round2(totalGst / 2);
  const sgstInr = isInterState ? 0 : round2(totalGst - cgstInr);
  const rawTotal = round2(taxableInr + totalGst);
  const grandTotalInr = Math.round(rawTotal);
  const roundOffInr = round2(grandTotalInr - rawTotal);

  return {
    valid: true,
    error: "",
    itemId: item?.id || "",
    sku: item?.sku || item?.id || "",
    name: item?.name || "",
    unit: item?.unit || "Pcs",
    hsn: item?.hsn || "",
    billedQty: q,
    freeQty,
    totalStockOutQty: round4(q + freeQty),
    unitRate: rate,
    grossInr,
    schemeDiscPct,
    schemeFlatInr,
    extraDiscountPct: extraPct,
    totalDiscountInr,
    schemeValueInr,
    appliedSchemeName,
    taxableInr,
    gstRate,
    cgstInr,
    sgstInr,
    igstInr,
    totalGstInr: totalGst,
    roundOffInr,
    grandTotalInr
  };
}

export function validateRetailerCreditLimit(retailer, newInvoiceInr, allowOverride = false) {
  if (!retailer) return { allowed: true, warning: "", projectedOutstandingInr: round2(newInvoiceInr) };
  const limit = Math.max(0, round2(retailer.creditLimitInr || 0));
  const currentAr = Math.max(0, round2(retailer.outstandingArInr || 0));
  const projected = round2(currentAr + Math.max(0, Number(newInvoiceInr || 0)));

  if (limit > 0 && projected > limit) {
    const excess = round2(projected - limit);
    if (!allowOverride) {
      return {
        allowed: false,
        warning: `Credit limit exceeded for "${retailer.name}": limit ₹${limit}, current due ₹${currentAr}, new bill ₹${newInvoiceInr} (excess ₹${excess}). Collect overdue payment or get Manager override.`,
        projectedOutstandingInr: projected
      };
    }
    return {
      allowed: true,
      warning: `Manager Override: Credit limit exceeded by ₹${excess} (new due ₹${projected}).`,
      projectedOutstandingInr: projected
    };
  }
  return { allowed: true, warning: "", projectedOutstandingInr: projected };
}

export function validateCollectionReconciliation({ retailer, amountInr, targetOrder = null }) {
  if (!retailer) return { valid: false, error: "Select a valid retailer." };
  const amt = Math.round(Number(amountInr || 0));
  if (amt <= 0) return { valid: false, error: "Collection amount must be greater than ₹0." };

  const currentAr = Math.max(0, round2(retailer.outstandingArInr || 0));
  if (targetOrder) {
    const ordDue = Math.max(0, round2(targetOrder.balanceDueInr ?? (Number(targetOrder.grandTotalInr || 0) - Number(targetOrder.paidAmountInr || 0))));
    if (ordDue <= 0) return { valid: false, error: `Invoice ${targetOrder.docNo} is already fully settled.` };
    if (amt > ordDue) {
      return { valid: false, error: `Collection (₹${amt}) exceeds Invoice ${targetOrder.docNo} balance due (₹${ordDue}).` };
    }
    const nextOrderPaid = round2(Number(targetOrder.paidAmountInr || 0) + amt);
    const nextOrderDue = round2(Math.max(0, Number(targetOrder.grandTotalInr || 0) - nextOrderPaid));
    return {
      valid: true,
      error: "",
      amountInr: amt,
      nextRetailerArInr: round2(Math.max(0, currentAr - amt)),
      nextOrderPaidInr: nextOrderPaid,
      nextOrderDueInr: nextOrderDue,
      nextPaymentStatus: nextOrderDue === 0 ? "PAID" : "PARTIALLY_PAID"
    };
  }

  if (currentAr > 0 && amt > currentAr) {
    return { valid: false, error: `Collection (₹${amt}) exceeds retailer's total outstanding balance (₹${currentAr}).` };
  }
  return {
    valid: true,
    error: "",
    amountInr: amt,
    nextRetailerArInr: round2(Math.max(0, currentAr - amt)),
    nextOrderPaidInr: 0,
    nextOrderDueInr: 0,
    nextPaymentStatus: "ON_ACCOUNT"
  };
}

export function computeSalesReturnAndClaim({ item, qty, unitRate, returnType = "SALEABLE" }) {
  const q = round4(Number(qty || 0));
  if (q <= 0) return { valid: false, error: "Return quantity must be greater than 0." };
  const rType = RETURN_TYPES.includes(String(returnType).toUpperCase()) ? String(returnType).toUpperCase() : "SALEABLE";
  const rate = Math.max(0, round2(unitRate ?? item?.saleRate ?? 0));
  const gstRate = Math.max(0, Number(item?.gstRate ?? 18));
  const taxableInr = round2(q * rate);
  const gstInr = round2((taxableInr * gstRate) / 100);
  const creditNoteInr = Math.round(taxableInr + gstInr);
  const restockToSaleable = rType === "SALEABLE";
  const autoCreatePrincipalClaim = rType === "EXPIRED" || rType === "DAMAGED_TRANSIT";
  const claimCostInr = round2(q * Number(item?.avgUnitCost ?? item?.purchaseRate ?? rate * 0.85));

  return {
    valid: true,
    error: "",
    returnType: rType,
    qty: q,
    taxableInr,
    gstInr,
    creditNoteInr,
    restockToSaleable,
    autoCreatePrincipalClaim,
    claimCostInr
  };
}

export function computeReplenishmentSuggestions({ items = [], secondaryOrders = [] }) {
  const soldQtyByItem = {};
  for (const o of secondaryOrders || []) {
    if (["REVERSED", "CANCELLED"].includes(String(o.status || "").toUpperCase())) continue;
    for (const ln of o.lines || []) {
      soldQtyByItem[ln.itemId] = round4((soldQtyByItem[ln.itemId] || 0) + Number(ln.totalStockOutQty ?? ln.billedQty ?? ln.qty ?? 0));
    }
  }

  return (items || [])
    .map((it) => {
      const onHand = round4(Number(it.totalStockQty || 0));
      const minStock = Math.max(0, Number(it.minStock || 20));
      const soldQty = round4(soldQtyByItem[it.id] || 0);
      const targetStock = Math.max(minStock * 2, Math.ceil(soldQty * 1.25));
      const suggestedOrderQty = onHand <= minStock ? Math.max(minStock, Math.ceil(targetStock - onHand)) : 0;
      const daysOfCover = soldQty > 0 ? Math.round((onHand / (soldQty / 30)) * 10) / 10 : onHand > 0 ? 99 : 0;
      return {
        itemId: it.id,
        sku: it.sku || it.id,
        name: it.name || "",
        unit: it.unit || "Pcs",
        principalId: it.principalId || "",
        onHand,
        minStock,
        soldQty,
        suggestedOrderQty,
        estPurchaseValueInr: round2(suggestedOrderQty * Number(it.purchaseRate ?? it.avgUnitCost ?? 0)),
        daysOfCover,
        needsReorder: suggestedOrderQty > 0
      };
    })
    .filter((x) => x.needsReorder)
    .sort((a, b) => a.daysOfCover - b.daysOfCover);
}

export function computeSalesmanPerformance({ salesmanTargets = [], secondaryOrders = [], beatVisits = [] }) {
  const map = {};
  for (const t of salesmanTargets || []) {
    const key = String(t.salesmanEmail || t.salesmanName || t.id).trim().toLowerCase();
    map[key] = {
      id: t.id,
      salesmanName: t.salesmanName || t.salesmanEmail || "Salesman",
      salesmanEmail: t.salesmanEmail || "",
      month: t.month || "",
      targetSalesInr: Math.max(0, round2(t.targetSalesInr || 0)),
      targetCalls: Math.max(1, Number(t.targetCalls || 20)),
      incentiveRatePct: Math.max(0, Number(t.incentiveRatePct ?? 1.5)),
      achievedSalesInr: 0,
      orderCount: 0,
      totalLines: 0,
      visitedCalls: 0,
      productiveCalls: 0
    };
  }

  for (const o of secondaryOrders || []) {
    if (["REVERSED", "CANCELLED"].includes(String(o.status || "").toUpperCase())) continue;
    const key = String(o.salesmanEmail || o.salesmanName || "").trim().toLowerCase();
    if (!key) continue;
    if (!map[key]) {
      map[key] = {
        id: key, salesmanName: o.salesmanName || o.salesmanEmail, salesmanEmail: o.salesmanEmail || "",
        month: "", targetSalesInr: 0, targetCalls: 20, incentiveRatePct: 1.5,
        achievedSalesInr: 0, orderCount: 0, totalLines: 0, visitedCalls: 0, productiveCalls: 0
      };
    }
    map[key].achievedSalesInr = round2(map[key].achievedSalesInr + Number(o.grandTotalInr || 0));
    map[key].orderCount += 1;
    map[key].totalLines += (o.lines || []).length || 1;
  }

  for (const v of beatVisits || []) {
    const key = String(v.salesmanEmail || v.salesmanName || "").trim().toLowerCase();
    if (!key || !map[key]) continue;
    map[key].visitedCalls += 1;
    if (v.productive === true) map[key].productiveCalls += 1;
  }

  return Object.values(map)
    .map((s) => {
      const attainmentPct = s.targetSalesInr > 0 ? round2((s.achievedSalesInr / s.targetSalesInr) * 100) : 0;
      const strikeRatePct = s.visitedCalls > 0 ? round2((s.productiveCalls / s.visitedCalls) * 100) : s.orderCount > 0 ? 100 : 0;
      const linesPerCall = s.orderCount > 0 ? round2(s.totalLines / s.orderCount) : 0;
      const incentiveInr =
        attainmentPct >= 100
          ? round2((s.achievedSalesInr * s.incentiveRatePct) / 100)
          : attainmentPct >= 80
          ? round2((s.achievedSalesInr * (s.incentiveRatePct * 0.5)) / 100)
          : 0;
      return { ...s, attainmentPct, strikeRatePct, linesPerCall, incentiveInr };
    })
    .sort((a, b) => b.achievedSalesInr - a.achievedSalesInr);
}

export function computePrincipalDashboard({
  principals = [],
  primaryOrders = [],
  secondaryOrders = [],
  retailers = [],
  items = [],
  claims = []
}) {
  const validPrimary = (primaryOrders || []).filter((p) => String(p.status || "").toUpperCase() === "RECEIVED_GRN");
  const validSecondary = (secondaryOrders || []).filter((s) => ["FULFILLED", "BOOKED"].includes(String(s.status || "").toUpperCase()));
  const fulfilledSecondary = validSecondary.filter((s) => String(s.status || "").toUpperCase() === "FULFILLED");

  const primarySalesInr = round2(validPrimary.reduce((s, o) => s + Number(o.grandTotalInr || 0), 0));
  const secondarySalesInr = round2(fulfilledSecondary.reduce((s, o) => s + Number(o.grandTotalInr || 0), 0));
  const bookedPipelineInr = round2(validSecondary.filter((s) => s.status === "BOOKED").reduce((s, o) => s + Number(o.grandTotalInr || 0), 0));
  const totalSchemeSpendInr = round2(fulfilledSecondary.reduce((s, o) => s + Number(o.schemeValueInr || 0), 0));
  const distributorStockValueInr = round2((items || []).reduce((s, i) => s + Number(i.stockValueInr ?? Number(i.totalStockQty || 0) * Number(i.avgUnitCost ?? i.purchaseRate ?? 0)), 0));
  const totalRetailerArInr = round2((retailers || []).reduce((s, r) => s + Math.max(0, Number(r.outstandingArInr || 0)), 0));
  const pendingClaimsInr = round2((claims || []).filter((c) => ["OPEN", "SUBMITTED"].includes(String(c.status || "").toUpperCase())).reduce((s, c) => s + Number(c.claimAmountInr || 0), 0));
  const settledClaimsInr = round2((claims || []).filter((c) => String(c.status || "").toUpperCase() === "SETTLED").reduce((s, c) => s + Number(c.claimAmountInr || 0), 0));

  const byPrincipal = (principals || []).map((p) => {
    const pPrim = round2(validPrimary.filter((o) => o.principalId === p.id).reduce((s, o) => s + Number(o.grandTotalInr || 0), 0));
    const pClaims = round2((claims || []).filter((c) => c.principalId === p.id && ["OPEN", "SUBMITTED"].includes(c.status)).reduce((s, c) => s + Number(c.claimAmountInr || 0), 0));
    const pAp = round2(Number(p.outstandingApInr || 0));
    return {
      principalId: p.id,
      name: p.name,
      brand: p.brand || p.name,
      primarySalesInr: pPrim,
      pendingClaimsInr: pClaims,
      outstandingApInr: pAp
    };
  });

  const activeBilledRetailers = new Set(fulfilledSecondary.map((o) => o.retailerId).filter(Boolean)).size;
  const retailerCoveragePct = retailers.length > 0 ? round2((activeBilledRetailers / retailers.length) * 100) : 0;

  return {
    primarySalesInr,
    secondarySalesInr,
    bookedPipelineInr,
    totalSchemeSpendInr,
    distributorStockValueInr,
    totalRetailerArInr,
    pendingClaimsInr,
    settledClaimsInr,
    totalRetailers: retailers.length,
    activeBilledRetailers,
    retailerCoveragePct,
    byPrincipal
  };
}
