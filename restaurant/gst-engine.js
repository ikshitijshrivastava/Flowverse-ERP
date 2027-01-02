// FlowVerse RestaurantFlow Authoritative GST, Payment Reconciliation, Refund & GSTN GSTR-1 Engine (v25.0.0)
// Pure zero-CDN ESM module — imported directly by both browser POS and automated Node 24 QA tests!
// Self-contained 37-state Indian GSTIN parser (zero external imports — runs identically in Browser & Node.js 24!)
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

function parseGstinMetadata(raw) {
  const clean = String(raw || "").trim().toUpperCase();
  if (!clean) return { empty: true, valid: false, stateCode: "", stateName: "", pan: "" };
  const validFormat = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(clean);
  const stateCode = clean.slice(0, 2);
  const stateName = INDIAN_GST_STATES[stateCode] || "";
  return {
    empty: false,
    valid: validFormat && Boolean(stateName),
    stateCode,
    stateName,
    pan: validFormat ? clean.slice(2, 12) : ""
  };
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function formatGstnDate(isoDate) {
  if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [y, m, d] = isoDate.split("-");
  const mIdx = parseInt(m, 10) - 1;
  if (mIdx < 0 || mIdx > 11) return "";
  return `${d}-${MONTHS_SHORT[mIdx]}-${y}`;
}

export function buildDeterministicQrOrderId(tableNo, items, nowMs = Date.now()) {
  const tbl = String(tableNo || "TBL").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const sig = (items || [])
    .map((i) => `${String(i.dishId || "")}:${Number(i.qty || 0)}:${String(i.note || "").trim().toLowerCase()}`)
    .sort()
    .join("|");
  let hash = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    hash ^= sig.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // 2-minute idempotency window stops accidental double-taps / retries while allowing a legitimate reorder 2+ min later
  const bucket = Math.floor(Number(nowMs) / 120000);
  return `qro_${tbl}_${(hash >>> 0).toString(36)}_${bucket}`;
}

export function buildDeterministicBillId(orderSessionId) {
  const clean = String(orderSessionId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!clean) throw new Error("Missing orderSessionId for deterministic bill ID.");
  return `bill_${clean}`;
}

/**
 * Authoritatively re-prices QR guest items against the restaurant's live menu catalog.
 * Rejects unknown dishIds, unavailable (86'd) dishes, non-integer/out-of-range quantities,
 * and flags any guest price manipulation cleanly.
 */
export function resolveAuthoritativeOrderItems(rawItems, menuItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { valid: false, error: "Order contains no items.", items: [], priceMismatchDetected: false };
  }
  if (rawItems.length > 25) {
    return { valid: false, error: "Order exceeds maximum 25 line items per submission.", items: [], priceMismatchDetected: false };
  }

  const menuById = new Map((menuItems || []).map((m) => [String(m.id), m]));
  const resolved = [];
  let priceMismatchDetected = false;

  for (const raw of rawItems) {
    const dishId = String(raw?.dishId || "").trim();
    const qty = Number(raw?.qty);
    if (!dishId || !menuById.has(dishId)) {
      return { valid: false, error: `Unknown menu item "${raw?.name || dishId}" — item does not exist in restaurant menu.`, items: [], priceMismatchDetected };
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return { valid: false, error: `Invalid quantity (${raw?.qty}) for "${menuById.get(dishId).name}". Allowed: 1 to 20.`, items: [], priceMismatchDetected };
    }
    const authDish = menuById.get(dishId);
    if (authDish.available === false) {
      return { valid: false, error: `"${authDish.name}" is currently marked Out of Stock (86).`, items: [], priceMismatchDetected };
    }
    const authPrice = round2(authDish.price);
    if (raw?.price !== undefined && round2(raw.price) !== authPrice) {
      priceMismatchDetected = true;
    }
    resolved.push({
      dishId: authDish.id,
      name: authDish.name,
      price: authPrice,
      qty,
      station: authDish.station || "Main Kitchen",
      diet: authDish.diet || "VEG",
      note: String(raw?.note || "").trim().slice(0, 120)
    });
  }

  return { valid: true, error: "", items: resolved, priceMismatchDetected };
}

/**
 * Paise-accurate Indian Restaurant GST Invoice Calculator.
 * Supports % or flat discount, packaging, optional service charge,
 * Intra-State CGST+SGST vs Inter-State IGST, and exact ₹1 round-off.
 */
export function computeRestaurantBillTotals({
  items = [],
  discountPct = 0,
  flatDiscountInr = 0,
  gstRate = 5,
  packagingCharge = 0,
  serviceCharge = 0,
  isInterState = false
}) {
  const subtotal = round2(
    (items || []).reduce((s, it) => s + round2(Number(it.price || 0) * Math.max(0, Number(it.qty || 0))), 0)
  );
  const safePct = Math.min(50, Math.max(0, Number(discountPct || 0)));
  const pctDisc = round2((subtotal * safePct) / 100);
  const flatDisc = Math.max(0, round2(flatDiscountInr || 0));
  const discountAmt = round2(Math.min(subtotal, pctDisc + flatDisc));
  const pack = Math.max(0, round2(packagingCharge || 0));
  const svc = Math.max(0, round2(serviceCharge || 0));
  const taxable = round2(Math.max(0, subtotal - discountAmt + pack + svc));
  const rate = [0, 5, 12, 18].includes(Number(gstRate)) ? Number(gstRate) : Math.max(0, Number(gstRate || 0));
  const totalTax = round2((taxable * rate) / 100);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (isInterState) {
    igst = totalTax;
  } else {
    cgst = round2(totalTax / 2);
    sgst = round2(totalTax - cgst);
  }

  const rawTotal = round2(taxable + cgst + sgst + igst);
  const grandTotal = Math.round(rawTotal);
  const roundOff = round2(grandTotal - rawTotal);

  return {
    subtotal,
    discountPct: safePct,
    flatDiscountInr: flatDisc,
    discountAmt,
    packagingCharge: pack,
    serviceCharge: svc,
    taxable,
    gstRate: rate,
    isInterState: Boolean(isInterState),
    cgst,
    sgst,
    igst,
    totalTax,
    rawTotal,
    roundOff,
    grandTotal
  };
}

/**
 * Validates payment breakdown for CASH / UPI / CARD / SPLIT.
 * For SPLIT payments, exact sum of cash + upi + card MUST equal grandTotal (zero unexplained variance!).
 */
export function validatePaymentBreakdown({ paymentMode, grandTotal, splitCash = 0, splitUpi = 0, splitCard = 0 }) {
  const mode = String(paymentMode || "UPI").toUpperCase();
  const total = Math.max(0, Math.round(Number(grandTotal || 0)));

  if (!["CASH", "UPI", "CARD", "SPLIT"].includes(mode)) {
    return { valid: false, error: `Unsupported payment mode "${mode}".` };
  }
  if (total <= 0) {
    return { valid: true, error: "", breakdown: { cash: 0, upi: 0, card: 0 }, splitNote: "" };
  }
  if (mode === "CASH") return { valid: true, error: "", breakdown: { cash: total, upi: 0, card: 0 }, splitNote: "" };
  if (mode === "UPI") return { valid: true, error: "", breakdown: { cash: 0, upi: total, card: 0 }, splitNote: "" };
  if (mode === "CARD") return { valid: true, error: "", breakdown: { cash: 0, upi: 0, card: total }, splitNote: "" };

  const c = Math.max(0, Math.round(Number(splitCash || 0)));
  const u = Math.max(0, Math.round(Number(splitUpi || 0)));
  const k = Math.max(0, Math.round(Number(splitCard || 0)));
  const sum = c + u + k;
  const nonZeroModes = [c > 0, u > 0, k > 0].filter(Boolean).length;
  if (nonZeroModes < 2) {
    return { valid: false, error: "Split payment requires at least two non-zero modes (Cash, UPI, or Card)." };
  }
  if (sum !== total) {
    return { valid: false, error: `Split payment total (₹${sum}) must exactly match Grand Total (₹${total}). Difference: ₹${total - sum}.` };
  }
  const parts = [];
  if (c > 0) parts.push(`Cash ₹${c}`);
  if (u > 0) parts.push(`UPI ₹${u}`);
  if (k > 0) parts.push(`Card ₹${k}`);
  return { valid: true, error: "", breakdown: { cash: c, upi: u, card: k }, splitNote: parts.join(" + ") };
}

/**
 * Validates full or partial refund against a settled bill and computes proportional GST reversal.
 */
export function computeBillRefund(bill, refundAmountInr) {
  if (!bill) return { valid: false, error: "Bill not found." };
  const st = String(bill.status || "").toUpperCase();
  if (st === "VOIDED") return { valid: false, error: "Cannot refund an already VOIDED bill." };
  if (st === "REFUNDED") return { valid: false, error: "Bill has already been fully refunded." };

  const grand = Math.max(0, Math.round(Number(bill.grandTotal || 0)));
  const prevRefund = Math.max(0, Math.round(Number(bill.refundedAmountInr || 0)));
  const refundableLeft = Math.max(0, grand - prevRefund);
  const reqAmt = Math.max(0, Math.round(Number(refundAmountInr || 0)));

  if (reqAmt <= 0) return { valid: false, error: "Refund amount must be greater than ₹0." };
  if (reqAmt > refundableLeft) {
    return { valid: false, error: `Refund (₹${reqAmt}) exceeds remaining refundable amount (₹${refundableLeft}).` };
  }

  const ratio = grand > 0 ? reqAmt / grand : 0;
  const taxReversed = round2(Number(bill.totalTax ?? (Number(bill.cgst || 0) + Number(bill.sgst || 0) + Number(bill.igst || 0))) * ratio);
  const taxableReversed = round2(reqAmt - taxReversed);
  const nextRefundedTotal = prevRefund + reqAmt;
  const nextStatus = nextRefundedTotal >= grand ? "REFUNDED" : "PARTIALLY_REFUNDED";

  return {
    valid: true,
    error: "",
    refundAmountInr: reqAmt,
    taxableReversed,
    taxReversed,
    totalRefundedInr: nextRefundedTotal,
    netCollectedInr: Math.max(0, grand - nextRefundedTotal),
    nextStatus
  };
}

/**
 * Accurate Day-Close & Period Sales Reconciliation (deducting voids & refunds, splitting SPLIT payments accurately).
 */
export function computeAccurateSalesReport(bills = [], dateFilter = "") {
  const scope = dateFilter ? bills.filter((b) => b.dateStr === dateFilter) : bills;
  let billCount = 0;
  let voidCount = 0;
  let refundCount = 0;
  let grossSubtotal = 0;
  let totalDiscounts = 0;
  let grossGrand = 0;
  let totalRefunded = 0;
  let netTaxable = 0;
  let netCgst = 0;
  let netSgst = 0;
  let netIgst = 0;
  let cashInr = 0;
  let upiInr = 0;
  let cardInr = 0;

  for (const b of scope) {
    const st = String(b.status || "SETTLED").toUpperCase();
    if (st === "VOIDED") {
      voidCount += 1;
      continue;
    }
    billCount += 1;
    const grand = Number(b.grandTotal || 0);
    const refAmt = Math.min(grand, Math.max(0, Number(b.refundedAmountInr || 0)));
    if (refAmt > 0) refundCount += 1;
    const keepRatio = grand > 0 ? (grand - refAmt) / grand : 1;

    grossSubtotal += Number(b.subtotal || 0);
    totalDiscounts += Number(b.discountAmt || 0);
    grossGrand += grand;
    totalRefunded += refAmt;

    netTaxable += round2(Number(b.taxable || 0) * keepRatio);
    netCgst += round2(Number(b.cgst || 0) * keepRatio);
    netSgst += round2(Number(b.sgst || 0) * keepRatio);
    netIgst += round2(Number(b.igst || 0) * keepRatio);

    const pb = b.paymentBreakdown || null;
    if (pb && (pb.cash || pb.upi || pb.card)) {
      cashInr += round2(Number(pb.cash || 0) * keepRatio);
      upiInr += round2(Number(pb.upi || 0) * keepRatio);
      cardInr += round2(Number(pb.card || 0) * keepRatio);
    } else {
      const netAmt = Math.max(0, grand - refAmt);
      if (b.paymentMode === "CASH") cashInr += netAmt;
      else if (b.paymentMode === "CARD") cardInr += netAmt;
      else upiInr += netAmt;
    }
  }

  const netSales = round2(Math.max(0, grossGrand - totalRefunded));
  const netGst = round2(netCgst + netSgst + netIgst);
  const avgBill = billCount > 0 ? Math.round(netSales / billCount) : 0;

  return {
    billCount,
    voidCount,
    refundCount,
    grossSubtotal: round2(grossSubtotal),
    totalDiscounts: round2(totalDiscounts),
    grossGrand: round2(grossGrand),
    totalRefunded: round2(totalRefunded),
    netSales,
    netTaxable: round2(netTaxable),
    netCgst: round2(netCgst),
    netSgst: round2(netSgst),
    netIgst: round2(netIgst),
    netGst,
    cashInr: round2(cashInr),
    upiInr: round2(upiInr),
    cardInr: round2(cardInr),
    avgBill
  };
}

/**
 * Genuine GSTN GSTR-1 Offline Utility Export Validator & Builder (Requirement 11).
 * Strictly refuses to produce a GSTN file unless ALL mandatory GSTN statutory fields are valid!
 * Outputs:
 *   - B2CS CSV (Table 7: Type=OE, Place Of Supply="29-Karnataka", Rate, Taxable Value, Cess Amount)
 *   - B2B CSV (Table 4A: GSTIN/UIN of Recipient, Invoice Number, Invoice date DD-MMM-YYYY, Invoice Value, Place Of Supply, Reverse Charge=N, Invoice Type=Regular, Rate, Taxable Value, Cess Amount)
 *   - HSN/SAC Summary CSV (Table 12: HSN=996331, Description, UQC=OTH-OTHERS, Total Quantity, Total Value, Taxable Value, Integrated/Central/State Tax)
 */
export function buildGenuineGstnExports(bills = [], settings = {}) {
  const errors = [];
  const restGstinMeta = parseGstinMetadata(settings?.gstin || "");
  if (restGstinMeta.empty || !restGstinMeta.valid) {
    errors.push("Valid 15-character Restaurant GSTIN is mandatory in Settings for GSTN GSTR-1 export (unregistered/composition outlets should use the Accounting Sales Register CSV instead).");
  }
  const sacCode = String(settings?.sacCode || "996331").trim();
  if (!/^\d{6}$/.test(sacCode)) {
    errors.push("Valid 6-digit Restaurant SAC Code (e.g., 996331) is mandatory for GSTN HSN Summary.");
  }

  const activeBills = (bills || []).filter((b) => String(b.status || "").toUpperCase() !== "VOIDED");
  if (!activeBills.length) {
    errors.push("No non-voided settled bills found to include in GSTR-1 export.");
  }

  const invalidDateBills = activeBills.filter((b) => !formatGstnDate(b.dateStr));
  if (invalidDateBills.length) {
    errors.push(`${invalidDateBills.length} bill(s) have invalid ISO dates (cannot convert to GSTN DD-MMM-YYYY format).`);
  }

  if (errors.length) {
    return { ready: false, errors, b2csCsv: "", b2bCsv: "", hsnCsv: "", summary: null };
  }

  const supplierPos = `${restGstinMeta.stateCode}-${restGstinMeta.stateName}`;
  const b2csBuckets = {};
  const b2bRows = [];
  let hsnQty = 0;
  let hsnTotalVal = 0;
  let hsnTaxable = 0;
  let hsnIgst = 0;
  let hsnCgst = 0;
  let hsnSgst = 0;

  for (const b of activeBills) {
    const grand = Number(b.grandTotal || 0);
    const refAmt = Math.min(grand, Math.max(0, Number(b.refundedAmountInr || 0)));
    const netGrand = round2(grand - refAmt);
    if (netGrand <= 0) continue;

    const keepRatio = grand > 0 ? netGrand / grand : 1;
    const netTaxable = round2(Number(b.taxable || 0) * keepRatio);
    const netCgst = round2(Number(b.cgst || 0) * keepRatio);
    const netSgst = round2(Number(b.sgst || 0) * keepRatio);
    const netIgst = round2(Number(b.igst || 0) * keepRatio);
    const rate = Number(b.gstRate || 0);
    const itemQty = (b.items || []).reduce((s, it) => s + Number(it.qty || 1), 0);

    hsnQty += itemQty;
    hsnTotalVal = round2(hsnTotalVal + netGrand);
    hsnTaxable = round2(hsnTaxable + netTaxable);
    hsnCgst = round2(hsnCgst + netCgst);
    hsnSgst = round2(hsnSgst + netSgst);
    hsnIgst = round2(hsnIgst + netIgst);

    const custGstinMeta = parseGstinMetadata(b.customerGstin || "");
    if (!custGstinMeta.empty && custGstinMeta.valid) {
      const custPos = `${custGstinMeta.stateCode}-${INDIAN_GST_STATES[custGstinMeta.stateCode] || restGstinMeta.stateName}`;
      b2bRows.push([
        String(b.customerGstin).trim().toUpperCase(),
        b.customerName || "Registered Diner",
        b.billNo,
        formatGstnDate(b.dateStr),
        netGrand.toFixed(2),
        custPos,
        "N",
        "",
        "Regular",
        "",
        rate,
        netTaxable.toFixed(2),
        "0.00"
      ]);
    } else {
      const key = `${supplierPos}|${rate}`;
      if (!b2csBuckets[key]) {
        b2csBuckets[key] = { pos: supplierPos, rate, taxable: 0 };
      }
      b2csBuckets[key].taxable = round2(b2csBuckets[key].taxable + netTaxable);
    }
  }

  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const b2csHeader = ["Type", "Place Of Supply", "Applicable % of Tax Rate", "Rate", "Taxable Value", "Cess Amount", "E-Commerce GSTIN"];
  const b2csCsv = [
    b2csHeader.join(","),
    ...Object.values(b2csBuckets).map((bk) => ["OE", bk.pos, "", bk.rate, bk.taxable.toFixed(2), "0.00", ""].map(esc).join(","))
  ].join("\n");

  const b2bHeader = [
    "GSTIN/UIN of Recipient", "Receiver Name", "Invoice Number", "Invoice date",
    "Invoice Value", "Place Of Supply", "Reverse Charge", "Applicable % of Tax Rate",
    "Invoice Type", "E-Commerce GSTIN", "Rate", "Taxable Value", "Cess Amount"
  ];
  const b2bCsv = [
    b2bHeader.join(","),
    ...b2bRows.map((r) => r.map(esc).join(","))
  ].join("\n");

  const hsnHeader = [
    "HSN", "Description", "UQC", "Total Quantity", "Total Value",
    "Taxable Value", "Integrated Tax Amount", "Central Tax Amount", "State/UT Tax Amount", "Cess Amount"
  ];
  const hsnCsv = [
    hsnHeader.join(","),
    [
      sacCode,
      "Restaurant Food & Beverage Services",
      "OTH-OTHERS",
      hsnQty,
      hsnTotalVal.toFixed(2),
      hsnTaxable.toFixed(2),
      hsnIgst.toFixed(2),
      hsnCgst.toFixed(2),
      hsnSgst.toFixed(2),
      "0.00"
    ].map(esc).join(",")
  ].join("\n");

  return {
    ready: true,
    errors: [],
    b2csCsv,
    b2bCsv,
    hsnCsv,
    summary: {
      supplierGstin: String(settings.gstin).trim().toUpperCase(),
      supplierPos,
      sacCode,
      b2csBucketCount: Object.keys(b2csBuckets).length,
      b2bCount: b2bRows.length,
      totalValue: hsnTotalVal,
      totalTaxable: hsnTaxable,
      totalTax: round2(hsnCgst + hsnSgst + hsnIgst)
    }
  };
}
