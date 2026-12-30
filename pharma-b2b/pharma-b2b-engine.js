// FlowVerse Pharma B2B Marketplace Engine (v66.0.0 — Phase 3)
// Shared Pure Deterministic ES Module imported by BOTH PharmaRetailFlow-ERP (/pharma/)
// and PharmaDistFlow-ERP (/pharmadist/) + Node Automated QA.
// India 2026 Law Compliance:
//  - Drugs & Cosmetics Rules 1945 Rule 65(5)(1) & Rule 65(3): Mutual Form 20/21 <-> Form 20B/21B DL KYC Gate
//  - CBIC Circular 92/11/2019-GST: 10+1 / 20+2 Free Scheme on same invoice (no ITC reversal on free units)
//  - GST 2.0 (0%/5%/18%) Intra-State CGST+SGST & Inter-State IGST + CGST Rule 138 E-Way (> ₹50,000)
//  - CBIC Circular 72/46/2018-GST + Sec 34 + Finance Act 2025: 30-Nov Statutory Credit-Note Cutoff vs Route A Return
export const PHARMA_B2B_VERSION = "66.0.0";
export const PHARMA_B2B_SHORT_VERSION = "v66.0";
export const PHARMA_B2B_SHARED_STORAGE_KEY = "fv_pharma_b2b_shared_v66_state";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function getB2bTodayIstIso() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

export function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
  const [y, m, d] = String(s).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function diffDaysIso(fromIso, toIso) {
  if (!isIsoDate(fromIso) || !isIsoDate(toIso)) return 0;
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function addDaysIso(baseIso, days) {
  const b = isIsoDate(baseIso) ? baseIso : getB2bTodayIstIso();
  const [y, m, d] = b.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + Math.round(Number(days || 0)))).toISOString().slice(0, 10);
}

function csvSafeCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ==============================================================================
// 1. MUTUAL DRUG LICENSE (DL) KYC GATE (FORM 20/21 <-> FORM 20B/21B — RULE 65(5))
// ==============================================================================
export function validateMutualPharmaDlKyc({ retailer = {}, distributor = {}, todayIso = "" } = {}) {
  const ref = isIsoDate(todayIso) ? todayIso : getB2bTodayIstIso();
  const errors = [];
  const warnings = [];

  const rDl20 = String(retailer.dlForm20 || "").trim();
  const rDl21 = String(retailer.dlForm21 || "").trim();
  const rExp = String(retailer.dlValidUntil || "").trim();
  if (!rDl20 && !rDl21) {
    errors.push(`RETAILER DL MISSING (Rule 65(5)): "${retailer.shopName || "Chemist"}" must submit valid Form 20 / Form 21 Drug License.`);
  } else if (isIsoDate(rExp) && diffDaysIso(ref, rExp) <= 0) {
    errors.push(`RETAILER DL EXPIRED (Rule 65(5)): "${retailer.shopName || "Chemist"}" Form 20/21 expired on ${rExp}.`);
  } else if (isIsoDate(rExp) && diffDaysIso(ref, rExp) <= 45) {
    warnings.push(`Retailer DL expires in ${diffDaysIso(ref, rExp)} days (${rExp}) — renew early.`);
  }

  const dDl20b = String(distributor.dlForm20B || "").trim();
  const dDl21b = String(distributor.dlForm21B || "").trim();
  const dExp = String(distributor.dlValidUntil || "").trim();
  if (!dDl20b && !dDl21b) {
    errors.push(`STOCKIST DL MISSING (Rule 65(3)): "${distributor.companyName || "Stockist"}" must submit valid Form 20B / Form 21B Wholesale License.`);
  } else if (isIsoDate(dExp) && diffDaysIso(ref, dExp) <= 0) {
    errors.push(`STOCKIST DL EXPIRED (Rule 65(3)): "${distributor.companyName || "Stockist"}" Form 20B/21B expired on ${dExp}.`);
  } else if (isIsoDate(dExp) && diffDaysIso(ref, dExp) <= 45) {
    warnings.push(`Stockist DL expires in ${diffDaysIso(ref, dExp)} days (${dExp}) — renew early.`);
  }

  return {
    verified: errors.length === 0,
    errors,
    warnings,
    checkedDate: ref
  };
}

// ==============================================================================
// 2. STARTER MULTI-STOCKIST MARKETPLACE NETWORK (3 VERIFIED STOCKISTS + 1 EXPIRED-DL GUARD)
// ==============================================================================
export function createStarterPharmaB2bNetwork(todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getB2bTodayIstIso();
  const retailer = {
    orgId: "ret_kaveri",
    shopName: "Kaveri Medico & Pharmacy",
    gstin: "29AABCK4821D1Z5",
    stateCode: "29",
    dlForm20: "KA-BLR-20-2026-4410",
    dlForm21: "KA-BLR-21-2026-4411",
    dlValidUntil: addDaysIso(ref, 480),
    phone: "9876543210"
  };

  const distributors = [
    {
      orgId: "dist_kaveri",
      companyName: "Kaveri Pharma Distributors",
      city: "Bengaluru",
      gstin: "29AABCK4821D1Z5",
      stateCode: "29",
      dlForm20B: "KA-BLR-20B-8810",
      dlForm21B: "KA-BLR-21B-8811",
      dlValidUntil: addDaysIso(ref, 520),
      phone: "9880011223",
      deliveryHours: "Same-Day (4 hrs)",
      creditLimitInr: 250000,
      outstandingInr: 42000,
      creditDays: 21,
      tradeDiscountPct: 2,
      status: "ACTIVE"
    },
    {
      orgId: "dist_deccan",
      companyName: "Deccan Medico Stockists",
      city: "Bengaluru",
      gstin: "29AAACD9941M1Z3",
      stateCode: "29",
      dlForm20B: "KA-BLR-20B-5540",
      dlForm21B: "KA-BLR-21B-5541",
      dlValidUntil: addDaysIso(ref, 390),
      phone: "9880044556",
      deliveryHours: "Next Morning (8 AM)",
      creditLimitInr: 180000,
      outstandingInr: 28000,
      creditDays: 14,
      tradeDiscountPct: 3,
      status: "ACTIVE"
    },
    {
      orgId: "dist_south_cf",
      companyName: "South India LifeCare C&F (TN)",
      city: "Hosur (Inter-State)",
      gstin: "33AAACS3102H1Z7",
      stateCode: "33",
      dlForm20B: "TN-HSR-20B-7721",
      dlForm21B: "TN-HSR-21B-7722",
      dlValidUntil: addDaysIso(ref, 610),
      phone: "9444011998",
      deliveryHours: "24 hrs Cold-Chain Van",
      creditLimitInr: 300000,
      outstandingInr: 0,
      creditDays: 30,
      tradeDiscountPct: 1,
      status: "ACTIVE"
    }
  ];

  const listings = [
    {
      listingId: "lst_k_dolo", distributorOrgId: "dist_kaveri", distributorName: "Kaveri Pharma Distributors",
      sku: "DOLO650", brandName: "Dolo 650 Tablet (15s)", saltComposition: "Paracetamol 650mg", manufacturer: "Micro Labs",
      hsn: "3004", gstRate: 5, schedule: "OTC", packSize: 15, unitLabel: "Tabs", coldChain: false,
      batchNo: "DL2611M", expiryDate: addDaysIso(ref, 420), ptrPerStrip: 23.5, mrpPerStrip: 33.0,
      schemeBilled: 10, schemeFree: 1, tradeDiscountPct: 2, availableStrips: 450
    },
    {
      listingId: "lst_d_dolo", distributorOrgId: "dist_deccan", distributorName: "Deccan Medico Stockists",
      sku: "DOLO650", brandName: "Dolo 650 Tablet (15s)", saltComposition: "Paracetamol 650mg", manufacturer: "Micro Labs",
      hsn: "3004", gstRate: 5, schedule: "OTC", packSize: 15, unitLabel: "Tabs", coldChain: false,
      batchNo: "DL2701D", expiryDate: addDaysIso(ref, 510), ptrPerStrip: 23.4, mrpPerStrip: 33.0,
      schemeBilled: 10, schemeFree: 2, tradeDiscountPct: 3, availableStrips: 300
    },
    {
      listingId: "lst_k_azee", distributorOrgId: "dist_kaveri", distributorName: "Kaveri Pharma Distributors",
      sku: "AZEE500", brandName: "Azee 500 Tablet (5s)", saltComposition: "Azithromycin 500mg", manufacturer: "Cipla",
      hsn: "3004", gstRate: 5, schedule: "H1", packSize: 5, unitLabel: "Tabs", coldChain: false,
      batchNo: "AZ2610C", expiryDate: addDaysIso(ref, 360), ptrPerStrip: 85.0, mrpPerStrip: 119.5,
      schemeBilled: 10, schemeFree: 1, tradeDiscountPct: 2, availableStrips: 240
    },
    {
      listingId: "lst_d_azee", distributorOrgId: "dist_deccan", distributorName: "Deccan Medico Stockists",
      sku: "AZEE500", brandName: "Azee 500 Tablet (5s)", saltComposition: "Azithromycin 500mg", manufacturer: "Cipla",
      hsn: "3004", gstRate: 5, schedule: "H1", packSize: 5, unitLabel: "Tabs", coldChain: false,
      batchNo: "AZ2606X", expiryDate: addDaysIso(ref, 190), ptrPerStrip: 84.0, mrpPerStrip: 119.5,
      schemeBilled: 10, schemeFree: 1, tradeDiscountPct: 3, availableStrips: 120
    },
    {
      listingId: "lst_k_aug", distributorOrgId: "dist_kaveri", distributorName: "Kaveri Pharma Distributors",
      sku: "AUG625", brandName: "Augmentin 625 Duo (10s)", saltComposition: "Amoxycillin 500mg + Clavulanic Acid 125mg", manufacturer: "GSK",
      hsn: "3004", gstRate: 5, schedule: "H1", packSize: 10, unitLabel: "Tabs", coldChain: false,
      batchNo: "AG2609G", expiryDate: addDaysIso(ref, 300), ptrPerStrip: 159.0, mrpPerStrip: 223.0,
      schemeBilled: 20, schemeFree: 2, tradeDiscountPct: 2, availableStrips: 180
    },
    {
      listingId: "lst_s_lantus", distributorOrgId: "dist_south_cf", distributorName: "South India LifeCare C&F (TN)",
      sku: "LANTUS", brandName: "Lantus SoloStar Pen", saltComposition: "Insulin Glargine 100 IU/ml", manufacturer: "Sanofi",
      hsn: "3004", gstRate: 5, schedule: "H", packSize: 1, unitLabel: "Pen", coldChain: true,
      batchNo: "LN2612S", expiryDate: addDaysIso(ref, 340), ptrPerStrip: 498.0, mrpPerStrip: 650.0,
      schemeBilled: 10, schemeFree: 0, tradeDiscountPct: 1, availableStrips: 90
    },
    {
      listingId: "lst_k_lantus", distributorOrgId: "dist_kaveri", distributorName: "Kaveri Pharma Distributors",
      sku: "LANTUS", brandName: "Lantus SoloStar Pen", saltComposition: "Insulin Glargine 100 IU/ml", manufacturer: "Sanofi",
      hsn: "3004", gstRate: 5, schedule: "H", packSize: 1, unitLabel: "Pen", coldChain: true,
      batchNo: "LN2610F", expiryDate: addDaysIso(ref, 240), ptrPerStrip: 510.0, mrpPerStrip: 650.0,
      schemeBilled: 10, schemeFree: 0, tradeDiscountPct: 2, availableStrips: 45
    }
  ];

  return {
    retailer,
    distributors,
    listings,
    orders: [],
    payments: [
      { id: "pay_seed_1", date: addDaysIso(ref, -5), retailerOrgId: "ret_kaveri", distributorOrgId: "dist_kaveri", mode: "UPI", refNo: "UTR635901122", amountInr: 18000 }
    ],
    creditNotes: []
  };
}

// ==============================================================================
// 3. MULTI-STOCKIST BRAND / SALT PRICE & EXPIRY COMPARATOR (PTR + 10+1 SCHEME + GST 2.0)
// ==============================================================================
export function compareMultiStockistCatalog({ listings = [], query = "", todayIso = "" } = {}) {
  const ref = isIsoDate(todayIso) ? todayIso : getB2bTodayIstIso();
  const q = String(query || "").trim().toLowerCase();

  const scored = (Array.isArray(listings) ? listings : [])
    .filter((x) => {
      if (!x || Number(x.availableStrips || 0) <= 0) return false;
      if (!isIsoDate(x.expiryDate) || diffDaysIso(ref, x.expiryDate) <= 30) return false;
      if (!q) return true;
      return String(x.brandName || "").toLowerCase().includes(q)
        || String(x.saltComposition || "").toLowerCase().includes(q)
        || String(x.sku || "").toLowerCase().includes(q)
        || String(x.distributorName || "").toLowerCase().includes(q);
    })
    .map((x) => {
      const sb = Math.max(1, Math.round(Number(x.schemeBilled || 10)));
      const sf = Math.max(0, Math.round(Number(x.schemeFree || 0)));
      const ptr = Math.max(0, r2(x.ptrPerStrip || 0));
      const td = Math.min(25, Math.max(0, Number(x.tradeDiscountPct || 0)));
      const gst = [0, 5, 18].includes(Number(x.gstRate)) ? Number(x.gstRate) : 5;
      // CBIC Circular 92/11/2019: GST applies only on billed quantity after on-invoice trade discount
      const billedTaxable = r2(sb * ptr * (1 - td / 100));
      const billedGrossInclGst = r2(billedTaxable * (1 + gst / 100));
      const effectiveNetLandedPerStrip = r2(billedGrossInclGst / (sb + sf));
      const daysToExpiry = diffDaysIso(ref, x.expiryDate);
      const mrp = Math.max(0, r2(x.mrpPerStrip || 0));
      const retailerMarginPct = mrp > 0 ? Math.round(((mrp - effectiveNetLandedPerStrip) / mrp) * 1000) / 10 : 0;

      return {
        ...x,
        schemeLabel: sf > 0 ? `${sb}+${sf} Free` : "Net",
        effectiveNetLandedPerStrip,
        daysToExpiry,
        retailerMarginPct,
        isBestRate: false,
        isLongestExpiry: false
      };
    });

  // Group by SKU/salt to mark Best Rate & Longest Expiry badges per medicine!
  const bySku = new Map();
  for (const row of scored) {
    const k = String(row.sku || row.brandName).toUpperCase();
    if (!bySku.has(k)) bySku.set(k, []);
    bySku.get(k).push(row);
  }
  for (const grp of bySku.values()) {
    if (!grp.length) continue;
    const minRate = Math.min(...grp.map((r) => r.effectiveNetLandedPerStrip));
    const maxExp = Math.max(...grp.map((r) => r.daysToExpiry));
    for (const r of grp) {
      if (r.effectiveNetLandedPerStrip === minRate) r.isBestRate = true;
      if (r.daysToExpiry === maxExp) r.isLongestExpiry = true;
    }
  }

  scored.sort((a, b) => a.effectiveNetLandedPerStrip - b.effectiveNetLandedPerStrip);
  return { query: q, count: scored.length, results: scored };
}

// ==============================================================================
// 4. MULTI-STOCKIST SPLIT-CART CHECKOUT (ONE CART -> SEPARATE IDEMPOTENT PO PER STOCKIST)
// ==============================================================================
export function splitMultiStockistPharmaCart({
  retailer = {},
  distributors = [],
  cartItems = [],
  orderDate = "",
  orderSeqStart = 1
} = {}) {
  const ref = isIsoDate(orderDate) ? orderDate : getB2bTodayIstIso();
  const distMap = new Map((Array.isArray(distributors) ? distributors : []).map((d) => [d.orgId, d]));
  const grouped = new Map();
  const errors = [];

  for (const ci of Array.isArray(cartItems) ? cartItems : []) {
    if (!ci || !ci.distributorOrgId) continue;
    const list = grouped.get(ci.distributorOrgId) || [];
    list.push(ci);
    grouped.set(ci.distributorOrgId, list);
  }

  if (grouped.size === 0) {
    return { valid: false, errors: ["Cart is empty — add medicines from one or more stockists first."], orders: [], grandCheckoutTotalInr: 0 };
  }

  const orders = [];
  let grandCheckoutTotalInr = 0;
  let seq = Math.max(1, Math.round(Number(orderSeqStart || 1)));

  for (const [distId, items] of grouped.entries()) {
    const dist = distMap.get(distId);
    if (!dist) {
      errors.push(`Unknown stockist "${distId}" — reconnect before ordering.`);
      continue;
    }
    if (dist.status && dist.status !== "ACTIVE") {
      errors.push(`Stockist "${dist.companyName}" connection is ${dist.status} — cannot place PO.`);
      continue;
    }

    // Hard Mutual DL KYC Verification Gate!
    const kyc = validateMutualPharmaDlKyc({ retailer, distributor: dist, todayIso: ref });
    if (!kyc.verified) {
      errors.push(...kyc.errors);
      continue;
    }

    const isInterState = Boolean(retailer.stateCode && dist.stateCode && String(retailer.stateCode) !== String(dist.stateCode));
    let totalTaxableInr = 0;
    let totalIgstInr = 0;
    let totalCgstInr = 0;
    let totalSgstInr = 0;
    let hasColdChain = false;
    let totalStrips = 0;
    const poLines = [];

    for (const it of items) {
      const billed = Math.max(1, Math.round(Number(it.billedStrips || 1)));
      const sb = Math.max(1, Math.round(Number(it.schemeBilled || 10)));
      const sf = Math.max(0, Math.round(Number(it.schemeFree || 0)));
      const free = sf > 0 ? Math.floor(billed / sb) * sf : 0;
      const ptr = Math.max(0, r2(it.ptrPerStrip || 0));
      const td = Math.min(25, Math.max(0, Number(it.tradeDiscountPct ?? dist.tradeDiscountPct ?? 0)));
      const gstRate = [0, 5, 18].includes(Number(it.gstRate)) ? Number(it.gstRate) : 5;
      const taxable = r2(billed * ptr * (1 - td / 100));
      const tax = r2((taxable * gstRate) / 100);
      const igst = isInterState ? tax : 0;
      const cgst = isInterState ? 0 : r2(tax / 2);
      const sgst = isInterState ? 0 : r2(tax - cgst);
      const lineTotal = r2(taxable + tax);

      if (it.coldChain) hasColdChain = true;
      totalTaxableInr = r2(totalTaxableInr + taxable);
      totalIgstInr = r2(totalIgstInr + igst);
      totalCgstInr = r2(totalCgstInr + cgst);
      totalSgstInr = r2(totalSgstInr + sgst);
      totalStrips += billed + free;

      poLines.push({
        listingId: it.listingId || "",
        sku: it.sku || "",
        brandName: it.brandName,
        saltComposition: it.saltComposition || "",
        manufacturer: it.manufacturer || "",
        hsn: it.hsn || "3004",
        gstRate,
        schedule: it.schedule || "OTC",
        packSize: Math.max(1, Math.round(Number(it.packSize || 10))),
        unitLabel: it.unitLabel || "Tabs",
        coldChain: Boolean(it.coldChain),
        batchNo: it.batchNo || "",
        expiryDate: it.expiryDate || "",
        billedStrips: billed,
        freeStrips: free,
        totalStrips: billed + free,
        ptrPerStrip: ptr,
        mrpPerStrip: r2(it.mrpPerStrip || 0),
        tradeDiscountPct: td,
        taxableInr: taxable,
        igstInr: igst,
        cgstInr: cgst,
        sgstInr: sgst,
        lineTotalInr: lineTotal
      });
    }

    const grandTotalInr = Math.round(totalTaxableInr + totalIgstInr + totalCgstInr + totalSgstInr);
    const projectedBalance = r2(Number(dist.outstandingInr || 0) + grandTotalInr);
    const creditLimit = Math.max(0, r2(dist.creditLimitInr || 0));
    const creditLimitExceeded = creditLimit > 0 && projectedBalance > creditLimit;

    const orderId = `PBO-${ref.replace(/-/g, "")}-${String(seq).padStart(3, "0")}`;
    seq += 1;
    grandCheckoutTotalInr = r2(grandCheckoutTotalInr + grandTotalInr);

    orders.push({
      id: orderId,
      idempotencyKey: orderId,
      orderDate: ref,
      status: "PLACED",
      retailerOrgId: retailer.orgId || "ret_local",
      retailerName: retailer.shopName || "Chemist",
      retailerDl20: retailer.dlForm20 || "",
      retailerDl21: retailer.dlForm21 || "",
      retailerGstin: retailer.gstin || "",
      distributorOrgId: dist.orgId,
      distributorName: dist.companyName,
      distributorDl20B: dist.dlForm20B || "",
      distributorDl21B: dist.dlForm21B || "",
      distributorGstin: dist.gstin || "",
      isInterState,
      hasColdChain,
      ewayBillRequired: grandTotalInr > 50000,
      creditLimitExceeded,
      totalStrips,
      totalTaxableInr,
      totalIgstInr,
      totalCgstInr,
      totalSgstInr,
      grandTotalInr,
      grnPosted: false,
      dispatchedInvoiceNo: "",
      dispatchedAt: "",
      lines: poLines
    });
  }

  return {
    valid: errors.length === 0 && orders.length > 0,
    errors,
    distributorCount: orders.length,
    grandCheckoutTotalInr,
    orders
  };
}

// ==============================================================================
// 5. STOCKIST 1-TAP ORDER ACCEPTANCE, FEFO ALLOCATION & RULE 65(5) B2B DISPATCH
// ==============================================================================
export function allocateAndDispatchB2bOrder({ order = null, invoiceNo = "", dispatchDate = "", competentPerson = "Competent Person" } = {}) {
  if (!order || !Array.isArray(order.lines) || !order.lines.length) {
    return { valid: false, errors: ["Order not found or empty."], dispatchedOrder: null };
  }
  if (order.status === "DISPATCHED" || order.status === "RECEIVED_GRN") {
    return { valid: false, errors: [`Order ${order.id} is already ${order.status}.`], dispatchedOrder: order };
  }
  const ref = isIsoDate(dispatchDate) ? dispatchDate : getB2bTodayIstIso();
  const errors = [];
  for (const l of order.lines) {
    if (!isIsoDate(l.expiryDate) || diffDaysIso(ref, l.expiryDate) <= 30) {
      errors.push(`BATCH EXPIRY BLOCK: ${l.brandName} (${l.batchNo}, Exp ${l.expiryDate}) has <= 30 days shelf life!`);
    }
  }
  if (errors.length) return { valid: false, errors, dispatchedOrder: null };

  const invNo = String(invoiceNo || `PDI-${ref.replace(/-/g, "")}-${String(order.id).slice(-3)}`).trim().toUpperCase();
  const dispatchedOrder = {
    ...order,
    status: "DISPATCHED",
    dispatchedInvoiceNo: invNo,
    dispatchedAt: ref,
    competentPerson: String(competentPerson || "Competent Person").trim(),
    coldChainBoxTag: order.hasColdChain ? "2°C–8°C INSULATED GEL BOX" : "AMBIENT"
  };
  return { valid: true, errors: [], dispatchedOrder };
}

// ==============================================================================
// 6. RETAILER 1-TAP AUTO-GRN INTO FEFO INVENTORY (ZERO MANUAL RE-TYPING + IDEMPOTENT!)
// ==============================================================================
export function receiveDispatchedOrderIntoRetailerStock({ order = null, existingMedicines = [], receiveDate = "" } = {}) {
  if (!order || order.status !== "DISPATCHED") {
    return { valid: false, errors: ["Only DISPATCHED stockist orders can be received into FEFO stock."], updatedMedicines: existingMedicines, unitsAddedTotal: 0 };
  }
  if (order.grnPosted) {
    return { valid: false, errors: [`DUPLICATE GRN BLOCKED: Invoice ${order.dispatchedInvoiceNo} was already posted to FEFO stock!`], updatedMedicines: existingMedicines, unitsAddedTotal: 0 };
  }
  const ref = isIsoDate(receiveDate) ? receiveDate : getB2bTodayIstIso();
  const medsCopy = (Array.isArray(existingMedicines) ? existingMedicines : []).map((m) => ({
    ...m,
    batches: (Array.isArray(m.batches) ? m.batches : []).map((b) => ({ ...b }))
  }));

  let unitsAddedTotal = 0;
  let batchesUpdated = 0;
  let totalGstItcBookedInr = r2(Number(order.totalIgstInr || 0) + Number(order.totalCgstInr || 0) + Number(order.totalSgstInr || 0));

  for (const ln of order.lines) {
    if (!isIsoDate(ln.expiryDate) || diffDaysIso(ref, ln.expiryDate) <= 30) {
      return { valid: false, errors: [`EXPIRED DELIVERY REJECTED AT GRN: ${ln.brandName} (${ln.batchNo}, Exp ${ln.expiryDate}).`], updatedMedicines: existingMedicines, unitsAddedTotal: 0 };
    }
    const pack = Math.max(1, Math.round(Number(ln.packSize || 10)));
    const totalStrips = Math.max(1, Math.round(Number(ln.totalStrips || (ln.billedStrips + (ln.freeStrips || 0)))));
    const unitsToAdd = totalStrips * pack;
    const effPtrPerStrip = r2(Number(ln.taxableInr || 0) / totalStrips);

    let med = medsCopy.find((m) => (ln.sku && m.sku === ln.sku) || m.brandName.toLowerCase() === String(ln.brandName || "").toLowerCase());
    if (!med) {
      med = {
        id: `med_b2b_${String(ln.sku || Date.now()).toLowerCase()}`,
        sku: ln.sku || String(ln.brandName).slice(0, 8).toUpperCase().replace(/\s+/g, ""),
        brandName: ln.brandName,
        saltComposition: ln.saltComposition || "",
        manufacturer: ln.manufacturer || order.distributorName,
        hsn: ln.hsn || "3004",
        gstRate: ln.gstRate ?? 5,
        schedule: ln.schedule || "OTC",
        packSize: pack,
        unitLabel: ln.unitLabel || "Tabs",
        coldChain: Boolean(ln.coldChain),
        rackNo: ln.coldChain ? "FRIDGE-1" : "B2B-IN",
        batches: []
      };
      medsCopy.unshift(med);
    }
    const existingBatch = med.batches.find((b) => b.batchNo === ln.batchNo && b.expiryDate === ln.expiryDate);
    if (existingBatch) {
      existingBatch.qtyUnits = Math.round(Number(existingBatch.qtyUnits || 0) + unitsToAdd);
    } else {
      med.batches.push({
        batchNo: ln.batchNo,
        expiryDate: ln.expiryDate,
        mrpPerStrip: r2(ln.mrpPerStrip || 0),
        ptrPerStrip: effPtrPerStrip,
        qtyUnits: unitsToAdd
      });
    }
    unitsAddedTotal += unitsToAdd;
    batchesUpdated += 1;
  }

  const receivedOrder = { ...order, status: "RECEIVED_GRN", grnPosted: true, grnReceivedAt: ref };
  return {
    valid: true,
    errors: [],
    unitsAddedTotal,
    batchesUpdated,
    totalGstItcBookedInr,
    receivedOrder,
    updatedMedicines: medsCopy
  };
}

// ==============================================================================
// 7. CBIC CIRCULAR 72/46/2018 + SEC 34 30-NOV CREDIT NOTE CUTOFF CLASSIFIER
// ==============================================================================
export function classifyExpiredReturnGstRoute({ originalInvoiceDate = "", returnDate = "" } = {}) {
  const orig = isIsoDate(originalInvoiceDate) ? originalInvoiceDate : getB2bTodayIstIso();
  const ret = isIsoDate(returnDate) ? returnDate : getB2bTodayIstIso();
  const [y, m] = orig.split("-").map(Number);
  // Indian Financial Year: Apr (4)..Mar (3). FY ends in year `fyEndYear`; Sec 34 cutoff is 30-Nov of `fyEndYear`!
  const fyEndYear = m >= 4 ? y + 1 : y;
  const sec34CutoffIso = `${fyEndYear}-11-30`;
  const withinSec34Window = ret <= sec34CutoffIso;
  return {
    originalInvoiceDate: orig,
    returnDate: ret,
    sec34CutoffIso,
    recommendedRoute: withinSec34Window ? "ROUTE_B_GST_CREDIT_NOTE" : "ROUTE_A_FRESH_RETURN_INVOICE",
    taxAdjustmentAllowedOnCreditNote: withinSec34Window,
    advisory: withinSec34Window
      ? `Within CGST Sec 34 window (cutoff ${sec34CutoffIso}): Stockist may issue Route B GST Credit Note (collect Buyer ITC reversal confirmation).`
      : `Past CGST Sec 34 cutoff (${sec34CutoffIso}): Route B Credit Note carries NO tax reduction — use Route A (Chemist issues Fresh Return Tax Invoice) to preserve GST ITC.`
  };
}

// ==============================================================================
// 8. SHARED B2B PAYMENTS & LEDGER RECONCILIATION (MULTI-STOCKIST <-> RETAILER)
// ==============================================================================
export function computePharmaB2bLedgerReconciliation({
  distributors = [],
  orders = [],
  payments = [],
  creditNotes = []
} = {}) {
  const rows = [];
  let totalInvoicedInr = 0;
  let totalPaidInr = 0;
  let totalCreditNotesInr = 0;
  let totalNetPayableInr = 0;

  for (const d of Array.isArray(distributors) ? distributors : []) {
    const dInvs = (Array.isArray(orders) ? orders : []).filter((o) => o.distributorOrgId === d.orgId && (o.status === "DISPATCHED" || o.status === "RECEIVED_GRN"));
    const dPays = (Array.isArray(payments) ? payments : []).filter((p) => p.distributorOrgId === d.orgId);
    const dCns = (Array.isArray(creditNotes) ? creditNotes : []).filter((c) => c.distributorOrgId === d.orgId);

    const openingInr = r2(d.outstandingInr || 0);
    const billedInr = r2(dInvs.reduce((s, x) => s + Number(x.grandTotalInr || 0), 0));
    const paidInr = r2(dPays.reduce((s, x) => s + Number(x.amountInr || 0), 0));
    const cnInr = r2(dCns.reduce((s, x) => s + Number(x.amountInr || 0), 0));
    const netBalanceInr = r2(Math.max(0, openingInr + billedInr - paidInr - cnInr));
    const creditLimitInr = r2(d.creditLimitInr || 0);
    const utilizationPct = creditLimitInr > 0 ? Math.round((netBalanceInr / creditLimitInr) * 1000) / 10 : 0;

    totalInvoicedInr = r2(totalInvoicedInr + billedInr);
    totalPaidInr = r2(totalPaidInr + paidInr);
    totalCreditNotesInr = r2(totalCreditNotesInr + cnInr);
    totalNetPayableInr = r2(totalNetPayableInr + netBalanceInr);

    rows.push({
      distributorOrgId: d.orgId,
      distributorName: d.companyName,
      openingInr,
      billedInr,
      paidInr,
      creditNotesInr: cnInr,
      netBalanceInr,
      creditLimitInr,
      utilizationPct,
      status: utilizationPct >= 95 ? "CREDIT_LIMIT_ALERT" : "RECONCILED_OK"
    });
  }

  return {
    distributorCount: rows.length,
    totalInvoicedInr,
    totalPaidInr,
    totalCreditNotesInr,
    totalNetPayableInr,
    rows
  };
}

export function buildPharmaB2bLedgerCsv(recon = {}) {
  const hdr = ["Stockist", "Opening Bal (INR)", "B2B Dispatched (INR)", "Payments Made (INR)", "Expiry Credit Notes (INR)", "Net Payable (INR)", "Credit Limit (INR)", "Utilization %", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(recon.rows) ? recon.rows : []) {
    lines.push([r.distributorName, r.openingInr, r.billedInr, r.paidInr, r.creditNotesInr, r.netBalanceInr, r.creditLimitInr, r.utilizationPct, r.status].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
