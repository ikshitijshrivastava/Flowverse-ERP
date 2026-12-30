// PharmaDistFlow-ERP — Commercial Indian Pharmaceutical Stockist & Distributor Engine (v66.0.0 — Phase 2)
// Pure deterministic ES module: runs in Browser (/pharmadist/ & pharmadistflow-erp.pages.dev) & Node QA.
// India 2026 Law Compliance:
//  - Drugs & Cosmetics Rules 1945: Form 20B / 21B Wholesale DL, Rule 65(5) Mandatory Retail Chemist Form 20/21 DL Verification,
//    Rule 65(17) Cold-Chain 2-8°C Dispatch, Hard Expired-Batch & DPCO MRP Lock.
//  - GST 2.0 (effective 22-Sep-2025): 0% (36 life-saving drugs), 5% (allopathic/AYUSH/devices), 18% (sanitizers/cosmetics).
//  - CGST E-Way Bill Trigger (> ₹50,000 consignment value) & Chemist Expiry/Breakage Return Credit Notes.
export const PHARMADIST_VERSION = "66.0.0";
export const PHARMADIST_SHORT_VERSION = "v66.0";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function getPharmaDistTodayIstIso() {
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
  const b = isIsoDate(baseIso) ? baseIso : getPharmaDistTodayIstIso();
  const [y, m, d] = b.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + Math.round(Number(days || 0)))).toISOString().slice(0, 10);
}

function csvSafeCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ==============================================================================
// 1. STARTER STOCKIST WAREHOUSE CATALOG & CHEMIST MASTER (INDIA 2026 GST 2.0)
// ==============================================================================
export function createStarterStockistCatalog(todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaDistTodayIstIso();
  return [
    {
      id: "pd_dolo650", sku: "DOLO650", brandName: "Dolo 650 Tablet (15s)", saltComposition: "Paracetamol 650mg",
      principalCompany: "Micro Labs Ltd", hsn: "3004", gstRate: 5, schedule: "OTC", packSize: 15, coldChain: false,
      defaultScheme: "10+1",
      batches: [
        { batchNo: "DL2611M", expiryDate: addDaysIso(ref, 420), ptsPerStrip: 20.4, ptrPerStrip: 23.5, mrpPerStrip: 33.0, qtyStrips: 450 },
        { batchNo: "DL2603K", expiryDate: addDaysIso(ref, 75), ptsPerStrip: 20.4, ptrPerStrip: 23.5, mrpPerStrip: 33.0, qtyStrips: 80 }
      ]
    },
    {
      id: "pd_azee500", sku: "AZEE500", brandName: "Azee 500 Tablet (5s)", saltComposition: "Azithromycin 500mg",
      principalCompany: "Cipla Ltd", hsn: "3004", gstRate: 5, schedule: "H1", packSize: 5, coldChain: false,
      defaultScheme: "10+1",
      batches: [
        { batchNo: "AZ2610C", expiryDate: addDaysIso(ref, 360), ptsPerStrip: 74.0, ptrPerStrip: 85.0, mrpPerStrip: 119.5, qtyStrips: 240 }
      ]
    },
    {
      id: "pd_aug625", sku: "AUG625", brandName: "Augmentin 625 Duo (10s)", saltComposition: "Amoxycillin 500mg + Clavulanic Acid 125mg",
      principalCompany: "GSK Pharma", hsn: "3004", gstRate: 5, schedule: "H1", packSize: 10, coldChain: false,
      defaultScheme: "20+2",
      batches: [
        { batchNo: "AG2609G", expiryDate: addDaysIso(ref, 300), ptsPerStrip: 138.0, ptrPerStrip: 159.0, mrpPerStrip: 223.0, qtyStrips: 180 }
      ]
    },
    {
      id: "pd_lantus", sku: "LANTUS", brandName: "Lantus SoloStar Pen", saltComposition: "Insulin Glargine 100 IU/ml",
      principalCompany: "Sanofi India", hsn: "3004", gstRate: 5, schedule: "H", packSize: 1, coldChain: true,
      defaultScheme: "NET",
      batches: [
        { batchNo: "LN2612S", expiryDate: addDaysIso(ref, 270), ptsPerStrip: 465.0, ptrPerStrip: 510.0, mrpPerStrip: 650.0, qtyStrips: 65 }
      ]
    },
    {
      id: "pd_onco0", sku: "LIFE001", brandName: "Notified Life-Saving Oncology Vial", saltComposition: "36-Drug Exempt List",
      principalCompany: "Biocon Biologics", hsn: "3004", gstRate: 0, schedule: "H", packSize: 1, coldChain: true,
      defaultScheme: "NET",
      batches: [
        { batchNo: "LS2611B", expiryDate: addDaysIso(ref, 320), ptsPerStrip: 3200.0, ptrPerStrip: 3500.0, mrpPerStrip: 4200.0, qtyStrips: 24 }
      ]
    },
    {
      id: "pd_sanit", sku: "DETTOL500", brandName: "Antiseptic Hand Sanitizer 500ml", saltComposition: "Ethyl Alcohol 70% v/v",
      principalCompany: "Reckitt India", hsn: "3808", gstRate: 18, schedule: "OTC", packSize: 1, coldChain: false,
      defaultScheme: "12+1",
      batches: [
        { batchNo: "SN2608R", expiryDate: addDaysIso(ref, 450), ptsPerStrip: 162.0, ptrPerStrip: 185.0, mrpPerStrip: 250.0, qtyStrips: 150 }
      ]
    }
  ];
}

export function createStarterChemists(todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaDistTodayIstIso();
  return [
    {
      id: "ch_kaveri", shopName: "Kaveri Medico & Pharmacy", routeBeat: "South Bengaluru Beat 1",
      gstin: "29AABCK4821D1Z5", dlForm20: "KA-BLR-20-2026-4410", dlForm21: "KA-BLR-21-2026-4411",
      dlValidUntil: addDaysIso(ref, 520), phone: "9876543210", creditLimitInr: 250000, outstandingInr: 48000, isInterState: false
    },
    {
      id: "ch_apollo_local", shopName: "Sri Venkateshwara Medicals", routeBeat: "South Bengaluru Beat 1",
      gstin: "29AAACV7712H1Z8", dlForm20: "KA-BLR-20-2025-1190", dlForm21: "KA-BLR-21-2025-1191",
      dlValidUntil: addDaysIso(ref, 240), phone: "9876500001", creditLimitInr: 150000, outstandingInr: 138000, isInterState: false
    },
    {
      id: "ch_expired_dl", shopName: "Old Town Drug House (DL Expired)", routeBeat: "Central Beat 2",
      gstin: "29AAACO1234M1Z2", dlForm20: "KA-BLR-20-2020-0088", dlForm21: "KA-BLR-21-2020-0089",
      dlValidUntil: addDaysIso(ref, -20), phone: "9876500009", creditLimitInr: 100000, outstandingInr: 15000, isInterState: false
    }
  ];
}

export function selectWholesaleFefoBatch(batches = [], requiredStrips = 1, todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaDistTodayIstIso();
  const req = Math.max(1, Math.round(Number(requiredStrips || 1)));
  return (Array.isArray(batches) ? batches : [])
    .filter((b) => b && Number(b.qtyStrips || 0) >= req && isIsoDate(b.expiryDate) && diffDaysIso(ref, b.expiryDate) > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0] || null;
}

// ==============================================================================
// 2. PRINCIPAL / COMPANY INWARD PURCHASE ENGINE (PTS / PTR / BONUS / 60-DAY SHELF GATE)
// ==============================================================================
export function computePrincipalInwardPurchase({
  principalCompany = "",
  principalGstin = "",
  invoiceNo = "",
  invoiceDate = "",
  lines = []
} = {}) {
  const ref = isIsoDate(invoiceDate) ? invoiceDate : getPharmaDistTodayIstIso();
  const errors = [];
  const computedLines = [];
  let totalTaxableInr = 0;
  let totalGstItcInr = 0;
  let grandTotalInr = 0;

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l || !String(l.brandName || "").trim()) continue;
    if (!isIsoDate(l.expiryDate) || diffDaysIso(ref, l.expiryDate) <= 60) {
      errors.push(`REJECTED COMPANY LOT: "${l.brandName}" (Exp ${l.expiryDate || "?"}) has <= 60 days shelf life — unacceptable for wholesale stockist inward!`);
      continue;
    }
    const billed = Math.max(1, Math.round(Number(l.billedStrips || 1)));
    const free = Math.max(0, Math.round(Number(l.freeStrips || 0)));
    const totalStrips = billed + free;
    const pts = Math.max(0, r2(l.ptsPerStrip || 0));
    const ptr = Math.max(0, r2(l.ptrPerStrip || 0));
    const mrp = Math.max(0, r2(l.mrpPerStrip || 0));
    const gstRate = [0, 5, 18].includes(Number(l.gstRate)) ? Number(l.gstRate) : 5;
    const taxable = r2(billed * pts);
    const gstItc = r2((taxable * gstRate) / 100);
    const total = r2(taxable + gstItc);
    const effectivePts = totalStrips > 0 ? r2(taxable / totalStrips) : pts;
    const stockistMarginPct = ptr > 0 ? Math.round(((ptr - effectivePts) / ptr) * 1000) / 10 : 0;

    totalTaxableInr = r2(totalTaxableInr + taxable);
    totalGstItcInr = r2(totalGstItcInr + gstItc);
    grandTotalInr = r2(grandTotalInr + total);

    computedLines.push({
      brandName: String(l.brandName).trim(),
      saltComposition: String(l.saltComposition || "").trim(),
      hsn: String(l.hsn || "3004").trim(),
      schedule: String(l.schedule || "OTC").trim().toUpperCase(),
      coldChain: Boolean(l.coldChain),
      batchNo: String(l.batchNo || "").trim().toUpperCase(),
      expiryDate: l.expiryDate,
      billedStrips: billed,
      freeStrips: free,
      totalStripsAdded: totalStrips,
      ptsPerStrip: pts,
      effectivePtsPerStrip: effectivePts,
      ptrPerStrip: ptr,
      mrpPerStrip: mrp,
      gstRate,
      taxableInr: taxable,
      gstItcInr: gstItc,
      lineTotalInr: total,
      stockistMarginPct
    });
  }

  return {
    valid: errors.length === 0 && computedLines.length > 0,
    errors,
    principalCompany: String(principalCompany || "Pharma Principal").trim(),
    principalGstin: String(principalGstin || "").trim().toUpperCase(),
    invoiceNo: String(invoiceNo || `CMP-${ref.replace(/-/g, "")}`).trim().toUpperCase(),
    invoiceDate: ref,
    totalTaxableInr,
    totalGstItcInr,
    grandTotalInr,
    lines: computedLines
  };
}

// ==============================================================================
// 3. WHOLESALE B2B BILLING TO RETAIL CHEMISTS (RULE 65(5) DL GATE + GST 2.0 + E-WAY)
// ==============================================================================
export function computeWholesalePharmaInvoice({
  invoiceNo = "",
  invoiceDate = "",
  chemist = {},
  tradeDiscountPct = 0,
  cashDiscountPct = 0,
  lines = []
} = {}) {
  const ref = isIsoDate(invoiceDate) ? invoiceDate : getPharmaDistTodayIstIso();
  const errors = [];
  const warnings = [];
  const computedLines = [];

  // 1. Hard Drugs Rules 1945 Rule 65(5) Chemist Form 20/21 Drug License Gate!
  const dl20 = String(chemist.dlForm20 || "").trim();
  const dl21 = String(chemist.dlForm21 || "").trim();
  const dlValid = String(chemist.dlValidUntil || "").trim();
  if (!dl20 && !dl21) {
    errors.push(`RULE 65(5) DL BLOCK: Retail chemist "${chemist.shopName || "Unknown"}" has no Form 20/21 Drug License on file — wholesale medicine supply is illegal!`);
  } else if (isIsoDate(dlValid) && diffDaysIso(ref, dlValid) <= 0) {
    errors.push(`RULE 65(5) EXPIRED DL BLOCK: Chemist "${chemist.shopName || ""}" Drug License expired on ${dlValid} — renew Form 20/21 before invoicing!`);
  }

  const isInterState = Boolean(chemist.isInterState);
  const tdPct = Math.min(25, Math.max(0, Number(tradeDiscountPct || 0)));
  const cdPct = Math.min(10, Math.max(0, Number(cashDiscountPct || 0)));
  let totalTaxableInr = 0;
  let totalIgstInr = 0;
  let totalCgstInr = 0;
  let totalSgstInr = 0;
  let totalStockistCostInr = 0;
  let hasColdChain = false;
  let totalStripsDispatched = 0;

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l || !String(l.brandName || "").trim()) continue;
    if (!isIsoDate(l.expiryDate) || diffDaysIso(ref, l.expiryDate) <= 0) {
      errors.push(`EXPIRED BATCH BLOCKED: ${l.brandName} (Batch ${l.batchNo || "?"}, Exp ${l.expiryDate || "?"}) cannot be dispatched!`);
      continue;
    }
    const billed = Math.max(1, Math.round(Number(l.billedStrips || 1)));
    const free = Math.max(0, Math.round(Number(l.freeStrips || 0)));
    const totalStrips = billed + free;
    const ptr = Math.max(0, r2(l.ptrPerStrip || 0));
    const pts = Math.max(0, r2(l.ptsPerStrip || 0));
    const mrp = Math.max(0, r2(l.mrpPerStrip || 0));
    if (mrp > 0 && ptr > mrp + 0.01) {
      errors.push(`DPCO MRP VIOLATION: PTR ₹${ptr} exceeds printed MRP ₹${mrp} for ${l.brandName}!`);
      continue;
    }
    const gstRate = [0, 5, 18].includes(Number(l.gstRate)) ? Number(l.gstRate) : 5;
    const gross = r2(billed * ptr);
    const afterTd = r2(gross * (1 - tdPct / 100));
    const taxable = r2(afterTd * (1 - cdPct / 100));
    const taxAmt = r2((taxable * gstRate) / 100);
    const igst = isInterState ? taxAmt : 0;
    const cgst = isInterState ? 0 : r2(taxAmt / 2);
    const sgst = isInterState ? 0 : r2(taxAmt - cgst);
    const lineNet = r2(taxable + taxAmt);

    if (l.coldChain) hasColdChain = true;
    totalTaxableInr = r2(totalTaxableInr + taxable);
    totalIgstInr = r2(totalIgstInr + igst);
    totalCgstInr = r2(totalCgstInr + cgst);
    totalSgstInr = r2(totalSgstInr + sgst);
    totalStockistCostInr = r2(totalStockistCostInr + r2(totalStrips * pts));
    totalStripsDispatched += totalStrips;

    computedLines.push({
      medicineId: l.medicineId || l.sku || "",
      brandName: String(l.brandName).trim(),
      saltComposition: String(l.saltComposition || "").trim(),
      hsn: String(l.hsn || "3004").trim(),
      schedule: String(l.schedule || "OTC").trim().toUpperCase(),
      coldChain: Boolean(l.coldChain),
      batchNo: String(l.batchNo || "").trim().toUpperCase(),
      expiryDate: l.expiryDate,
      billedStrips: billed,
      freeStrips: free,
      totalStripsDispatched: totalStrips,
      ptrPerStrip: ptr,
      mrpPerStrip: mrp,
      gstRate,
      taxableInr: taxable,
      igstInr: igst,
      cgstInr: cgst,
      sgstInr: sgst,
      lineTotalInr: lineNet
    });
  }

  const rawGrand = r2(totalTaxableInr + totalIgstInr + totalCgstInr + totalSgstInr);
  const grandTotalInr = Math.round(rawGrand);
  const roundOffInr = r2(grandTotalInr - rawGrand);
  const ewayBillRequired = grandTotalInr > 50000;
  const projectedOutstanding = r2(Number(chemist.outstandingInr || 0) + grandTotalInr);
  const creditLimit = Math.max(0, r2(chemist.creditLimitInr || 0));
  const creditLimitExceeded = creditLimit > 0 && projectedOutstanding > creditLimit;

  if (creditLimitExceeded) {
    warnings.push(`⚠️ CREDIT LIMIT ALERT: Projected balance ₹${projectedOutstanding.toLocaleString("en-IN")} exceeds chemist credit limit ₹${creditLimit.toLocaleString("en-IN")}.`);
  }
  if (ewayBillRequired) {
    warnings.push(`🚚 E-WAY BILL MANDATORY (CGST Rule 138): Consignment exceeds ₹50,000 (₹${grandTotalInr.toLocaleString("en-IN")}).`);
  }
  if (hasColdChain) {
    warnings.push("❄️ COLD-CHAIN DISPATCH (Rule 65(17)): Pack Insulin/Vaccines in 2°C–8°C insulated thermocol box with frozen gel packs.");
  }

  return {
    valid: errors.length === 0 && computedLines.length > 0,
    errors,
    warnings,
    invoiceNo: String(invoiceNo || `PD-${ref.replace(/-/g, "")}-001`).trim(),
    invoiceDate: ref,
    chemistName: String(chemist.shopName || "Chemist").trim(),
    chemistGstin: String(chemist.gstin || "").trim().toUpperCase(),
    chemistDl20: dl20,
    chemistDl21: dl21,
    chemistPhone: String(chemist.phone || "").trim(),
    routeBeat: String(chemist.routeBeat || "Main Route").trim(),
    isInterState,
    hasColdChain,
    ewayBillRequired,
    creditLimitExceeded,
    totalStripsDispatched,
    totalTaxableInr,
    totalIgstInr,
    totalCgstInr,
    totalSgstInr,
    roundOffInr,
    grandTotalInr,
    estStockistProfitInr: r2(totalTaxableInr - totalStockistCostInr),
    lines: computedLines
  };
}

// ==============================================================================
// 4. CHEMIST EXPIRY / BREAKAGE RETURN CLAIM -> STOCKIST GST CREDIT NOTE ENGINE
// ==============================================================================
export function evaluateChemistExpiryClaim({
  claimNo = "",
  claimDate = "",
  chemistName = "",
  chemistDl = "",
  reason = "NEAR_EXPIRY",
  lines = []
} = {}) {
  const ref = isIsoDate(claimDate) ? claimDate : getPharmaDistTodayIstIso();
  let totalCreditTaxableInr = 0;
  let totalGstReversalInr = 0;
  let totalCreditNoteInr = 0;
  let rejectedCount = 0;
  const rows = [];

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l || !String(l.brandName || "").trim()) continue;
    const qty = Math.max(1, Math.round(Number(l.qtyStrips || 1)));
    const ptr = Math.max(0, r2(l.ptrPerStrip || 0));
    const gstRate = [0, 5, 18].includes(Number(l.gstRate)) ? Number(l.gstRate) : 5;
    const daysSinceExpiry = isIsoDate(l.expiryDate) ? diffDaysIso(l.expiryDate, ref) : 0; // >0 means already expired by N days
    // Standard Indian pharma trade norm: allow expiry returns up to 180 days post-expiry (or 90 days pre-expiry)
    const eligible = daysSinceExpiry <= 180;
    const taxable = eligible ? r2(qty * ptr) : 0;
    const gstRev = eligible ? r2((taxable * gstRate) / 100) : 0;
    const cnTotal = r2(taxable + gstRev);
    if (!eligible) rejectedCount += 1;

    totalCreditTaxableInr = r2(totalCreditTaxableInr + taxable);
    totalGstReversalInr = r2(totalGstReversalInr + gstRev);
    totalCreditNoteInr = r2(totalCreditNoteInr + cnTotal);

    rows.push({
      brandName: String(l.brandName).trim(),
      batchNo: String(l.batchNo || "").trim().toUpperCase(),
      expiryDate: l.expiryDate || "",
      qtyStrips: qty,
      ptrPerStrip: ptr,
      gstRate,
      taxableInr: taxable,
      gstReversalInr: gstRev,
      creditNoteInr: cnTotal,
      status: eligible ? "APPROVE_CREDIT_NOTE" : "REJECT_BEYOND_180D_WINDOW"
    });
  }

  return {
    claimNo: String(claimNo || `CN-${ref.replace(/-/g, "")}-01`).trim().toUpperCase(),
    claimDate: ref,
    chemistName: String(chemistName || "Chemist").trim(),
    chemistDl: String(chemistDl || "").trim().toUpperCase(),
    reason: String(reason || "NEAR_EXPIRY").trim().toUpperCase(),
    lineCount: rows.length,
    rejectedCount,
    totalCreditTaxableInr,
    totalGstReversalInr,
    totalCreditNoteInr,
    rows
  };
}

// ==============================================================================
// 5. ROUTE / BEAT DISPATCH MANIFEST + PRINTABLE RULE 65(5) WHOLESALE TAX INVOICE
// ==============================================================================
export function buildPharmaRouteDispatchManifest(invoices = []) {
  const byRoute = new Map();
  let totalValueInr = 0;
  let totalColdBoxes = 0;
  let totalEwayBills = 0;

  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || !inv.invoiceNo) continue;
    const route = String(inv.routeBeat || "Main Route").trim();
    const cur = byRoute.get(route) || { routeBeat: route, stopCount: 0, totalValueInr: 0, coldChainStops: 0, ewayCount: 0, invoices: [] };
    cur.stopCount += 1;
    cur.totalValueInr = r2(cur.totalValueInr + Number(inv.grandTotalInr || 0));
    if (inv.hasColdChain) { cur.coldChainStops += 1; totalColdBoxes += 1; }
    if (inv.ewayBillRequired) { cur.ewayCount += 1; totalEwayBills += 1; }
    cur.invoices.push(inv);
    byRoute.set(route, cur);
    totalValueInr = r2(totalValueInr + Number(inv.grandTotalInr || 0));
  }
  return {
    routeCount: byRoute.size,
    invoiceCount: Array.isArray(invoices) ? invoices.length : 0,
    totalValueInr,
    totalColdBoxes,
    totalEwayBills,
    routes: [...byRoute.values()]
  };
}

export function buildWholesaleInvoicePrintableHtml({ stockist = {}, invoice = {} } = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const rowsHtml = (Array.isArray(invoice.lines) ? invoice.lines : []).map((l, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${escHtml(l.brandName)}</strong>${l.coldChain ? ` <span style="font-size:9px;color:#1D4ED8;">❄️ 2-8°C</span>` : ""}<br><span style="font-size:10px;color:#475569;">${escHtml(l.saltComposition)} · HSN ${escHtml(l.hsn)}</span></td>
      <td><code>${escHtml(l.batchNo)}</code><br><span style="font-size:10px;">Exp: ${escHtml(l.expiryDate)}</span></td>
      <td>${l.billedStrips}${l.freeStrips > 0 ? ` + ${l.freeStrips} Free` : ""}</td>
      <td class="num">${inr(l.ptrPerStrip)}</td>
      <td class="num">${inr(l.mrpPerStrip)}</td>
      <td class="num">${l.gstRate}%</td>
      <td class="num"><strong>${inr(l.lineTotalInr)}</strong></td>
    </tr>
  `).join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escHtml(invoice.invoiceNo || "PharmaDistFlow Tax Invoice")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:18px;font-size:12px}
.hdr{border-bottom:3px solid #2563EB;padding-bottom:8px;margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left;vertical-align:top}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:900;font-size:13px}</style></head>
<body>
<div class="hdr">
  <div>
    <h2 style="margin:0;color:#1D4ED8;">${escHtml(stockist.companyName || "PharmaDistFlow-ERP Stockist")}</h2>
    <div style="font-size:11px;color:#334155;">${escHtml(stockist.address || "Bengaluru, Karnataka, India")}</div>
    <div style="font-size:11px;"><strong>Wholesale DL (Form 20B / 21B):</strong> ${escHtml(stockist.dlForm20B || "KA-BLR-20B-8810")} / ${escHtml(stockist.dlForm21B || "KA-BLR-21B-8811")} · <strong>GSTIN:</strong> ${escHtml(stockist.gstin || "")}</div>
  </div>
  <div style="text-align:right;">
    <div style="font-weight:900;font-size:13px;color:#F97316;">WHOLESALE PHARMA GST TAX INVOICE (RULE 65(5))</div>
    <div>Invoice No: <strong>${escHtml(invoice.invoiceNo)}</strong> · Date: <strong>${escHtml(invoice.invoiceDate)}</strong></div>
    <div>Route Beat: <strong>${escHtml(invoice.routeBeat || "")}</strong>${invoice.ewayBillRequired ? ' · <strong style="color:#B91C1C;">E-WAY REQ</strong>' : ""}</div>
  </div>
</div>
<div style="margin-bottom:8px;font-size:11.5px;">
  <strong>Billed To Chemist:</strong> ${escHtml(invoice.chemistName)} · <strong>GSTIN:</strong> ${escHtml(invoice.chemistGstin || "Unregistered")}<br>
  <strong>Retailer DL (Form 20 / 21):</strong> ${escHtml(invoice.chemistDl20 || "—")} / ${escHtml(invoice.chemistDl21 || "—")}
</div>
<table>
  <thead><tr><th>#</th><th>Medicine &amp; Salt (HSN)</th><th>Batch / Exp</th><th>Qty (+Free)</th><th class="num">PTR</th><th class="num">MRP</th><th class="num">GST</th><th class="num">Net Amt</th></tr></thead>
  <tbody>${rowsHtml}</tbody>
  <tfoot>
    <tr><td colspan="7" class="num">Taxable (${inr(invoice.totalTaxableInr)}) + ${invoice.isInterState ? `IGST (${inr(invoice.totalIgstInr)})` : `CGST (${inr(invoice.totalCgstInr)}) + SGST (${inr(invoice.totalSgstInr)})`}</td><td class="num">${inr(invoice.grandTotalInr)}</td></tr>
    <tr class="tot"><td colspan="7" class="num">GRAND TOTAL (ROUNDED)</td><td class="num">${inr(invoice.grandTotalInr)}</td></tr>
  </tfoot>
</table>
<p style="font-size:10.5px;color:#475569;">Generated via <strong>PharmaDistFlow-ERP (FlowVerse-ERP 10-App Suite)</strong> · GST 2.0 Compliant (0%/5%/18%) · Ready for 1-Tap Auto-GRN in PharmaRetailFlow-ERP.</p>
</body></html>`;
}

export function buildStockistCatalogCsv(catalog = []) {
  const hdr = ["SKU", "Brand Name", "Salt Composition", "Principal", "HSN", "GST %", "Schedule", "Cold-Chain", "Batch No", "Expiry", "PTS", "PTR", "MRP", "Scheme", "Stock Strips"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const m of Array.isArray(catalog) ? catalog : []) {
    for (const b of Array.isArray(m.batches) ? m.batches : []) {
      lines.push([
        m.sku, m.brandName, m.saltComposition, m.principalCompany, m.hsn, m.gstRate, m.schedule,
        m.coldChain ? "2-8C" : "ROOM", b.batchNo, b.expiryDate, b.ptsPerStrip, b.ptrPerStrip, b.mrpPerStrip,
        m.defaultScheme || "NET", b.qtyStrips
      ].map(csvSafeCell).join(","));
    }
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
