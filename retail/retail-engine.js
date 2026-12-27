// FlowVerse RetailFlow Commercial POS, Barcode, GST, Promotions, Loyalty, Exchange, Z-Report & Accounting Engine (v29.0.0)
// Pure zero-CDN ESM module — executes identically in Browser POS & Node.js 24 automated + live Firestore tests!

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const INDIAN_GST_STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan",
  "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
  "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar", "36": "Telangana", "37": "Andhra Pradesh",
  "38": "Ladakh", "97": "Other Territory"
};

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function round4(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 10000) / 10000;
}

export function normalizeBarcode(raw) {
  return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
}

export function buildDeterministicRetailId(prefix, rawKey) {
  const clean = String(rawKey || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 52);
  if (!clean) throw new Error("Reference key is required to build a deterministic RetailFlow ID.");
  return `${prefix}_${clean}`;
}

export function parseRetailGstin(raw) {
  const clean = String(raw || "").trim().toUpperCase();
  if (!clean) return { empty: true, valid: false, stateCode: "", stateName: "" };
  const okFmt = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(clean);
  const sc = clean.slice(0, 2);
  return { empty: false, valid: okFmt && Boolean(INDIAN_GST_STATES[sc]), stateCode: sc, stateName: INDIAN_GST_STATES[sc] || "" };
}

/**
 * Fast Barcode / EAN-13 / UPC-A / SKU Lookup (tolerates EAN-13 leading zero vs 12-digit UPC-A cleanly!).
 */
export function findItemByBarcodeOrSku(query, items = []) {
  const q = normalizeBarcode(query);
  if (!q) return null;
  const qNoZero = q.replace(/^0+/, "");

  // 1. Exact barcode match
  for (const it of items) {
    const bc = normalizeBarcode(it.barcode || "");
    if (bc && (bc === q || (qNoZero.length >= 8 && bc.replace(/^0+/, "") === qNoZero))) {
      return it;
    }
  }
  // 2. Exact SKU match
  for (const it of items) {
    if (normalizeBarcode(it.sku || "") === q) return it;
  }
  return null;
}

/**
 * Complete Retail POS Cart Calculator:
 *   - Supports Tax-Inclusive MRP (standard Indian retail!) AND Tax-Exclusive GST modes
 *   - Evaluates active Retail Promotions (BUY_X_GET_Y, PCT_OFF, FLAT_INR)
 *   - Enforces Role-Based Extra Discount Cap (prevents unauthorized cashier discounts!)
 *   - Applies Loyalty Point Redemption (1 pt = ₹1, strictly capped at customer's balance & cart total)
 *   - Splits CGST+SGST (intra-state) vs IGST (inter-state) + exact ₹1 round-off
 */
export function computeRetailCartTotals({
  cartLines = [],
  promotions = [],
  extraDiscountPct = 0,
  maxAllowedExtraDiscountPct = 50,
  loyaltyRedeemPts = 0,
  availableLoyaltyPts = 0,
  taxInclusive = true,
  isInterState = false,
  todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
}) {
  if (!Array.isArray(cartLines) || cartLines.length === 0) {
    return { valid: false, error: "Cart is empty.", lines: [], grandTotal: 0 };
  }

  const extraPct = Math.max(0, round2(extraDiscountPct || 0));
  const maxExtra = Math.max(0, round2(maxAllowedExtraDiscountPct ?? 0));
  if (extraPct > maxExtra) {
    return {
      valid: false,
      error: `Unauthorized extra discount (${extraPct}%): your role allows max ${maxExtra}%. Manager override required.`
    };
  }

  const reqRedeem = Math.max(0, Math.floor(Number(loyaltyRedeemPts || 0)));
  const availPts = Math.max(0, Math.floor(Number(availableLoyaltyPts || 0)));
  if (reqRedeem > availPts) {
    return { valid: false, error: `Cannot redeem ${reqRedeem} loyalty pts — customer only has ${availPts} pts available.` };
  }

  const activePromos = (promotions || []).filter((p) => {
    if (p.active === false) return false;
    if (p.validFrom && todayIso < p.validFrom) return false;
    if (p.validUntil && todayIso > p.validUntil) return false;
    return true;
  });

  let grossMrpTotal = 0;
  let promoDiscountTotal = 0;
  let extraDiscountTotal = 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let totalCogs = 0;
  let totalFreeQty = 0;

  const computedLines = [];

  for (const raw of cartLines) {
    const qty = round4(Number(raw.qty || 0));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { valid: false, error: `Invalid quantity (${raw.qty}) for "${raw.name || raw.sku}".` };
    }
    const unitPrice = Math.max(0, round2(raw.unitPrice ?? raw.saleRate ?? raw.price ?? 0));
    const unitCost = Math.max(0, round2(raw.avgUnitCost ?? raw.purchaseRate ?? 0));
    const gstRate = Math.max(0, Number(raw.gstRate ?? 0));

    // Evaluate best matching active promotion for this SKU
    let freeQty = 0;
    let promoPct = 0;
    let promoFlat = 0;
    let promoName = "";
    const skuNorm = normalizeBarcode(raw.sku || "");

    for (const pr of activePromos) {
      const targetSku = normalizeBarcode(pr.sku || "ALL");
      if (targetSku !== "ALL" && targetSku !== skuNorm) continue;
      if (qty < Number(pr.minQty || 1)) continue;
      const pType = String(pr.promoType || "PCT_OFF").toUpperCase();
      if (pType === "BUY_X_GET_Y") {
        const bx = Math.max(1, Number(pr.buyQty || 2));
        const gy = Math.max(0, Number(pr.freeQty || 1));
        const earned = Math.floor(qty / bx) * gy;
        if (earned > freeQty) { freeQty = earned; promoName = pr.name || `Buy ${bx} Get ${gy} Free`; }
      } else if (pType === "PCT_OFF") {
        const pct = Math.min(50, Math.max(0, Number(pr.discountPct || 0)));
        if (pct > promoPct) { promoPct = pct; promoName = pr.name || `${pct}% Off`; }
      } else if (pType === "FLAT_INR") {
        const fl = Math.max(0, round2(pr.flatDiscountInr || 0));
        if (fl > promoFlat) { promoFlat = fl; promoName = pr.name || `₹${fl} Off`; }
      }
    }

    const lineGross = round2(qty * unitPrice);
    const pDisc = round2(Math.min(lineGross, round2((lineGross * promoPct) / 100) + promoFlat));
    const afterPromo = round2(Math.max(0, lineGross - pDisc));
    const eDisc = round2((afterPromo * extraPct) / 100);
    const netPriceAfterDisc = round2(Math.max(0, afterPromo - eDisc));

    let taxable = 0;
    let lineGst = 0;
    if (taxInclusive && gstRate > 0) {
      taxable = round2(netPriceAfterDisc / (1 + gstRate / 100));
      lineGst = round2(netPriceAfterDisc - taxable);
    } else {
      taxable = netPriceAfterDisc;
      lineGst = round2((taxable * gstRate) / 100);
    }

    const igst = isInterState ? lineGst : 0;
    const cgst = isInterState ? 0 : round2(lineGst / 2);
    const sgst = isInterState ? 0 : round2(lineGst - cgst);
    const lineTotal = round2(taxable + igst + cgst + sgst);
    const stockOutQty = round4(qty + freeQty);
    const lineCogs = round2(stockOutQty * unitCost);

    grossMrpTotal = round2(grossMrpTotal + lineGross);
    promoDiscountTotal = round2(promoDiscountTotal + pDisc);
    extraDiscountTotal = round2(extraDiscountTotal + eDisc);
    totalTaxable = round2(totalTaxable + taxable);
    totalCgst = round2(totalCgst + cgst);
    totalSgst = round2(totalSgst + sgst);
    totalIgst = round2(totalIgst + igst);
    totalCogs = round2(totalCogs + lineCogs);
    totalFreeQty = round4(totalFreeQty + freeQty);

    computedLines.push({
      itemId: raw.itemId || raw.id,
      sku: raw.sku || raw.itemId || "",
      barcode: raw.barcode || "",
      name: raw.name || "",
      hsn: raw.hsn || "",
      unit: raw.unit || "Pcs",
      qty,
      freeQty,
      stockOutQty,
      unitPrice,
      unitCost,
      gstRate,
      promoName,
      promoDiscountInr: pDisc,
      extraDiscountInr: eDisc,
      taxableInr: taxable,
      cgstInr: cgst,
      sgstInr: sgst,
      igstInr: igst,
      lineTotalInr: lineTotal,
      cogsInr: lineCogs
    });
  }

  const preLoyaltyTotal = round2(totalTaxable + totalCgst + totalSgst + totalIgst);
  const loyaltyDiscountInr = Math.min(reqRedeem, Math.floor(preLoyaltyTotal));
  const rawGrand = round2(Math.max(0, preLoyaltyTotal - loyaltyDiscountInr));
  const grandTotal = Math.round(rawGrand);
  const roundOff = round2(grandTotal - rawGrand);
  const totalGst = round2(totalCgst + totalSgst + totalIgst);
  const grossProfitInr = round2(totalTaxable - loyaltyDiscountInr - totalCogs);
  // Earn 1 loyalty point per ₹100 spent (net grand total)
  const loyaltyPointsEarned = Math.floor(grandTotal / 100);

  return {
    valid: true,
    error: "",
    taxInclusive: Boolean(taxInclusive),
    isInterState: Boolean(isInterState),
    lines: computedLines,
    grossMrpTotal,
    promoDiscountTotal,
    extraDiscountPct: extraPct,
    extraDiscountTotal,
    loyaltyPointsRedeemed: loyaltyDiscountInr,
    loyaltyDiscountInr,
    loyaltyPointsEarned,
    totalDiscountInr: round2(promoDiscountTotal + extraDiscountTotal + loyaltyDiscountInr),
    taxableInr: totalTaxable,
    cgstInr: totalCgst,
    sgstInr: totalSgst,
    igstInr: totalIgst,
    totalGstInr: totalGst,
    roundOff,
    grandTotal,
    cogsInr: totalCogs,
    grossProfitInr,
    totalFreeQty
  };
}

/**
 * Validates Cash (with Change Due), UPI, Card & exact SPLIT Payment Reconciliation!
 */
export function validateRetailPayment({ paymentMode, grandTotal, cashTendered = 0, splitCash = 0, splitUpi = 0, splitCard = 0, paymentRef = "" }) {
  const mode = String(paymentMode || "CASH").toUpperCase();
  const total = Math.max(0, Math.round(Number(grandTotal || 0)));
  if (!["CASH", "UPI", "CARD", "SPLIT"].includes(mode)) {
    return { valid: false, error: `Unsupported payment mode "${mode}".` };
  }
  if (total === 0) {
    return { valid: true, error: "", mode, breakdown: { cash: 0, upi: 0, card: 0 }, changeDueInr: 0, splitNote: "" };
  }
  if (mode === "CASH") {
    const tend = Math.round(Number(cashTendered || total));
    if (tend < total) {
      return { valid: false, error: `Cash tendered (₹${tend}) is less than Grand Total (₹${total}). Short by ₹${total - tend}.` };
    }
    return { valid: true, error: "", mode, breakdown: { cash: total, upi: 0, card: 0 }, changeDueInr: tend - total, splitNote: "" };
  }
  if (mode === "UPI") {
    return { valid: true, error: "", mode, breakdown: { cash: 0, upi: total, card: 0 }, changeDueInr: 0, splitNote: paymentRef ? `UPI Ref ${paymentRef}` : "" };
  }
  if (mode === "CARD") {
    return { valid: true, error: "", mode, breakdown: { cash: 0, upi: 0, card: total }, changeDueInr: 0, splitNote: paymentRef ? `Card Ref ${paymentRef}` : "" };
  }

  // SPLIT
  const c = Math.max(0, Math.round(Number(splitCash || 0)));
  const u = Math.max(0, Math.round(Number(splitUpi || 0)));
  const k = Math.max(0, Math.round(Number(splitCard || 0)));
  const nonZero = [c > 0, u > 0, k > 0].filter(Boolean).length;
  if (nonZero < 2) {
    return { valid: false, error: "Split payment requires at least 2 non-zero payment modes (Cash, UPI, or Card)." };
  }
  if (c + u + k !== total) {
    return { valid: false, error: `Split payment sum (₹${c + u + k}) must exactly equal Grand Total (₹${total}). Difference: ₹${total - (c + u + k)}.` };
  }
  const parts = [];
  if (c > 0) parts.push(`Cash ₹${c}`);
  if (u > 0) parts.push(`UPI ₹${u}`);
  if (k > 0) parts.push(`Card ₹${k}`);
  return { valid: true, error: "", mode, breakdown: { cash: c, upi: u, card: k }, changeDueInr: 0, splitNote: parts.join(" + ") };
}

/**
 * Computes Retail Sales Return OR Item Exchange (blocks returning more than billed qty!).
 */
export function computeRetailReturnOrExchange({ originalBill, returnItemId, returnQty, alreadyReturnedQty = 0, condition = "SALEABLE", exchangeItem = null, exchangeQty = 0 }) {
  if (!originalBill || String(originalBill.status || "").toUpperCase() === "VOIDED") {
    return { valid: false, error: "Original bill not found or already voided." };
  }
  const origLine = (originalBill.lines || []).find((l) => l.itemId === returnItemId);
  if (!origLine) return { valid: false, error: "Selected item was not on the original bill." };

  const rQty = round4(Number(returnQty || 0));
  const maxReturnable = round4(Math.max(0, Number(origLine.qty || 0) - Number(alreadyReturnedQty || 0)));
  if (rQty <= 0) return { valid: false, error: "Return quantity must be greater than 0." };
  if (rQty > maxReturnable) {
    return { valid: false, error: `Cannot return ${rQty} unit(s) — only ${maxReturnable} remaining returnable from Bill ${originalBill.billNo}.` };
  }

  const unitEffective = origLine.qty > 0 ? round2(Number(origLine.lineTotalInr || 0) / Number(origLine.qty)) : Number(origLine.unitPrice || 0);
  const returnCreditInr = Math.round(rQty * unitEffective);
  const restockReturned = String(condition || "SALEABLE").toUpperCase() === "SALEABLE";

  let exchangeTotalInr = 0;
  let exQty = 0;
  if (exchangeItem && Number(exchangeQty || 0) > 0) {
    exQty = round4(Number(exchangeQty));
    exchangeTotalInr = Math.round(exQty * Number(exchangeItem.saleRate || 0));
  }

  // netSettlementInr > 0 => Customer pays extra difference; < 0 => Store refunds customer!
  const netSettlementInr = exchangeTotalInr - returnCreditInr;

  return {
    valid: true,
    error: "",
    isExchange: Boolean(exchangeItem && exQty > 0),
    returnItemId,
    returnItemName: origLine.name,
    returnQty: rQty,
    returnCreditInr,
    restockReturned,
    exchangeItemId: exchangeItem?.id || "",
    exchangeItemName: exchangeItem?.name || "",
    exchangeQty: exQty,
    exchangeTotalInr,
    netSettlementInr,
    refundToCustomerInr: netSettlementInr < 0 ? Math.abs(netSettlementInr) : 0,
    collectFromCustomerInr: netSettlementInr > 0 ? netSettlementInr : 0
  };
}

/**
 * Daily Cash Closing / Z-Report Calculator for a Store & Date.
 */
export function computeDailyCashClose({ storeId, dateStr, openingFloatInr = 0, countedCashInr = 0, bills = [], returns = [] }) {
  const scopeBills = (bills || []).filter(
    (b) => b.dateStr === dateStr && (!storeId || b.storeId === storeId) && String(b.status || "").toUpperCase() !== "VOIDED"
  );
  const scopeReturns = (returns || []).filter((r) => r.dateStr === dateStr && (!storeId || r.storeId === storeId));

  let cashSalesInr = 0;
  let upiSalesInr = 0;
  let cardSalesInr = 0;
  let grossSalesInr = 0;
  let totalTaxInr = 0;

  for (const b of scopeBills) {
    grossSalesInr = round2(grossSalesInr + Number(b.grandTotal || 0));
    totalTaxInr = round2(totalTaxInr + Number(b.totalGstInr || 0));
    const pb = b.paymentBreakdown || {};
    cashSalesInr = round2(cashSalesInr + Number(pb.cash || 0));
    upiSalesInr = round2(upiSalesInr + Number(pb.upi || 0));
    cardSalesInr = round2(cardSalesInr + Number(pb.card || 0));
  }

  let cashRefundsInr = 0;
  let upiRefundsInr = 0;
  let exchangeExtraCashInr = 0;
  for (const r of scopeReturns) {
    const mode = String(r.refundMode || "CASH").toUpperCase();
    if (Number(r.refundToCustomerInr || 0) > 0) {
      if (mode === "CASH") cashRefundsInr = round2(cashRefundsInr + Number(r.refundToCustomerInr));
      else if (mode === "UPI") upiRefundsInr = round2(upiRefundsInr + Number(r.refundToCustomerInr));
    }
    if (Number(r.collectFromCustomerInr || 0) > 0 && mode === "CASH") {
      exchangeExtraCashInr = round2(exchangeExtraCashInr + Number(r.collectFromCustomerInr));
    }
  }

  const opening = Math.max(0, round2(openingFloatInr));
  const counted = Math.max(0, round2(countedCashInr));
  const expectedDrawerCashInr = round2(opening + cashSalesInr + exchangeExtraCashInr - cashRefundsInr);
  const varianceInr = round2(counted - expectedDrawerCashInr); // >0 OVER, <0 SHORT, 0 EXACT!

  return {
    storeId,
    dateStr,
    billCount: scopeBills.length,
    returnCount: scopeReturns.length,
    grossSalesInr,
    totalTaxInr,
    openingFloatInr: opening,
    cashSalesInr,
    upiSalesInr,
    cardSalesInr,
    cashRefundsInr,
    upiRefundsInr,
    expectedDrawerCashInr,
    countedCashInr: counted,
    varianceInr,
    varianceStatus: varianceInr === 0 ? "EXACT_MATCH" : varianceInr > 0 ? "CASH_OVER" : "CASH_SHORT"
  };
}

/**
 * Store-Wise Replenishment & Purchase Suggestions based on Store Stock vs Min Stock & POS Velocity.
 */
export function computeRetailReplenishment({ storeId, items = [], bills = [] }) {
  const soldByItem = {};
  for (const b of bills || []) {
    if (String(b.status || "").toUpperCase() === "VOIDED") continue;
    if (storeId && b.storeId !== storeId) continue;
    for (const l of b.lines || []) {
      soldByItem[l.itemId] = round4((soldByItem[l.itemId] || 0) + Number(l.stockOutQty ?? l.qty ?? 0));
    }
  }

  return (items || [])
    .map((it) => {
      const storeQty = round4(storeId ? Number(it.warehouseStock?.[storeId] || 0) : Number(it.totalStockQty || 0));
      const minStock = Math.max(0, Number(it.minStock || 10));
      const sold = round4(soldByItem[it.id] || 0);
      const target = Math.max(minStock * 2, Math.ceil(sold * 1.3));
      const suggestedQty = storeQty <= minStock ? Math.max(minStock, Math.ceil(target - storeQty)) : 0;
      return {
        itemId: it.id,
        sku: it.sku || it.id,
        barcode: it.barcode || "",
        name: it.name || "",
        unit: it.unit || "Pcs",
        storeQty,
        minStock,
        soldQty: sold,
        suggestedQty,
        estCostInr: round2(suggestedQty * Number(it.purchaseRate ?? it.avgUnitCost ?? 0)),
        needsReorder: suggestedQty > 0
      };
    })
    .filter((x) => x.needsReorder)
    .sort((a, b) => a.storeQty - b.storeQty);
}

/**
 * Retail Profitability, Payment Reconciliation & Fast-Moving SKU Analytics.
 */
export function computeRetailProfitabilityReport({ bills = [], returns = [], items = [], storeId = "" }) {
  const activeBills = (bills || []).filter((b) => String(b.status || "").toUpperCase() !== "VOIDED" && (!storeId || b.storeId === storeId));
  const scopeReturns = (returns || []).filter((r) => !storeId || r.storeId === storeId);

  let grossRevenue = 0;
  let totalTaxable = 0;
  let totalGst = 0;
  let totalCogs = 0;
  let totalDiscounts = 0;
  let cashInr = 0;
  let upiInr = 0;
  let cardInr = 0;
  const skuStats = {};

  for (const b of activeBills) {
    grossRevenue = round2(grossRevenue + Number(b.grandTotal || 0));
    totalTaxable = round2(totalTaxable + Number(b.taxableInr || 0));
    totalGst = round2(totalGst + Number(b.totalGstInr || 0));
    totalCogs = round2(totalCogs + Number(b.cogsInr || 0));
    totalDiscounts = round2(totalDiscounts + Number(b.totalDiscountInr || 0));
    cashInr = round2(cashInr + Number(b.paymentBreakdown?.cash || 0));
    upiInr = round2(upiInr + Number(b.paymentBreakdown?.upi || 0));
    cardInr = round2(cardInr + Number(b.paymentBreakdown?.card || 0));
    for (const l of b.lines || []) {
      if (!skuStats[l.itemId]) skuStats[l.itemId] = { itemId: l.itemId, sku: l.sku, name: l.name, qtySold: 0, revenueInr: 0, profitInr: 0 };
      skuStats[l.itemId].qtySold = round4(skuStats[l.itemId].qtySold + Number(l.qty || 0));
      skuStats[l.itemId].revenueInr = round2(skuStats[l.itemId].revenueInr + Number(l.lineTotalInr || 0));
      skuStats[l.itemId].profitInr = round2(skuStats[l.itemId].profitInr + (Number(l.taxableInr || 0) - Number(l.cogsInr || 0)));
    }
  }

  const totalReturnsInr = round2(scopeReturns.reduce((s, r) => s + Number(r.returnCreditInr || 0), 0));
  const netSalesInr = round2(Math.max(0, grossRevenue - totalReturnsInr));
  const realizedMarginRatio = totalTaxable > 0 ? Math.max(0, (totalTaxable - totalCogs) / totalTaxable) : 0;
  const grossProfitInr = round2(totalTaxable - totalCogs - round2(totalReturnsInr * realizedMarginRatio));
  const grossMarginPct = totalTaxable > 0 ? round2((grossProfitInr / totalTaxable) * 100) : 0;
  const stockValueInr = round2(
    (items || []).reduce((s, i) => {
      const q = storeId ? Number(i.warehouseStock?.[storeId] || 0) : Number(i.totalStockQty || 0);
      return s + q * Number(i.avgUnitCost ?? i.purchaseRate ?? 0);
    }, 0)
  );

  return {
    billCount: activeBills.length,
    returnCount: scopeReturns.length,
    grossRevenue,
    totalReturnsInr,
    netSalesInr,
    totalTaxable,
    totalGst,
    totalCogs,
    totalDiscounts,
    grossProfitInr,
    grossMarginPct,
    cashInr,
    upiInr,
    cardInr,
    stockValueInr,
    topSkus: Object.values(skuStats).sort((a, b) => b.revenueInr - a.revenueInr).slice(0, 10)
  };
}

function fmtGstnDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return "";
  const [y, m, d] = iso.split("-");
  return `${d}-${MONTHS_SHORT[parseInt(m, 10) - 1] || "Jan"}-${y}`;
}

export function buildRetailGstnExports(bills = [], storeGstin = "") {
  const meta = parseRetailGstin(storeGstin);
  if (meta.empty || !meta.valid) {
    return { ready: false, error: "Valid 15-character Store GSTIN is required in FlowVerse Business Profile for genuine GSTN GSTR-1 export." };
  }
  const active = (bills || []).filter((b) => String(b.status || "").toUpperCase() !== "VOIDED");
  if (!active.length) return { ready: false, error: "No settled retail GST bills available to export." };

  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const pos = `${meta.stateCode}-${meta.stateName}`;
  const b2csBuckets = {};
  const b2bRows = [];

  for (const b of active) {
    const cg = parseRetailGstin(b.customerGstin || "");
    for (const l of b.lines || []) {
      const rate = Number(l.gstRate || 0);
      if (!cg.empty && cg.valid) {
        const cPos = `${cg.stateCode}-${cg.stateName}`;
        b2bRows.push([String(b.customerGstin).toUpperCase(), b.customerName || "Retail B2B", b.billNo, fmtGstnDate(b.dateStr), Number(b.grandTotal || 0).toFixed(2), cPos, "N", "", "Regular", "", rate, Number(l.taxableInr || 0).toFixed(2), "0.00"].map(esc).join(","));
      } else {
        const key = `${pos}|${rate}`;
        if (!b2csBuckets[key]) b2csBuckets[key] = { pos, rate, taxable: 0 };
        b2csBuckets[key].taxable = round2(b2csBuckets[key].taxable + Number(l.taxableInr || 0));
      }
    }
  }

  const b2csCsv = [
    "Type,Place Of Supply,Applicable % of Tax Rate,Rate,Taxable Value,Cess Amount,E-Commerce GSTIN",
    ...Object.values(b2csBuckets).map((bk) => ["OE", bk.pos, "", bk.rate, bk.taxable.toFixed(2), "0.00", ""].map(esc).join(","))
  ].join("\n");

  const b2bCsv = [
    "GSTIN/UIN of Recipient,Receiver Name,Invoice Number,Invoice date,Invoice Value,Place Of Supply,Reverse Charge,Applicable % of Tax Rate,Invoice Type,E-Commerce GSTIN,Rate,Taxable Value,Cess Amount",
    ...b2bRows
  ].join("\n");

  return { ready: true, error: "", b2csCsv, b2bCsv, b2csCount: Object.keys(b2csBuckets).length, b2bCount: b2bRows.length };
}

export function buildRetailTallyXml({ companyName = "FlowVerse Retail", bills = [], purchases = [] }) {
  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const tDate = (iso) => String(iso || "2026-12-27").replace(/-/g, "").slice(0, 8);
  const vch = [
    ...(bills || []).filter((b) => b.status !== "VOIDED").slice(0, 100).map(
      (b) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="Sales" ACTION="Create"><DATE>${tDate(b.dateStr)}</DATE><VOUCHERTYPENAME>Sales</VOUCHERTYPENAME><VOUCHERNUMBER>${esc(b.billNo)}</VOUCHERNUMBER><PARTYLEDGERNAME>${esc(b.customerName || "Cash Sales")}</PARTYLEDGERNAME><NARRATION>${esc(`Retail POS ${b.billNo} | ${b.paymentMode} | Total ${b.grandTotal}`)}</NARRATION></VOUCHER></TALLYMESSAGE>`
    ),
    ...(purchases || []).slice(0, 60).map(
      (p) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="Purchase" ACTION="Create"><DATE>${tDate(p.dateStr)}</DATE><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME><VOUCHERNUMBER>${esc(p.docNo)}</VOUCHERNUMBER><PARTYLEDGERNAME>${esc(p.supplierName || "Supplier")}</PARTYLEDGERNAME><NARRATION>${esc(`Retail GRN ${p.docNo} | Total ${p.grandTotalInr}`)}</NARRATION></VOUCHER></TALLYMESSAGE>`
    )
  ].join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${esc(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>\n${vch}\n</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
}
