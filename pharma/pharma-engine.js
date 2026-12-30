// PharmaFlow-ERP — Commercial Indian Pharmaceutical Retail Engine (v64.1.0 — Phase 1)
// Pure deterministic ES module: runs in Browser (/pharma/ & pharmaflow-erp.pages.dev) & Node QA.
// Law Compliance (India 2026):
//  - GST 2.0 (effective 22-Sep-2025, 56th GST Council): 0% (36 life-saving drugs), 5% (allopathic/AYUSH/devices), 18% (sanitizers/cosmetics). Old 12% slab retired!
//  - Drugs & Cosmetics Act 1940 & Rules 1945: Rule 65(2) Registered Pharmacist, Rule 65(4) Cash Memo DL 20/21,
//    Schedule H/H1 (3-Year Register) & Schedule X (Form 20F), Rule 65(11A) No Unauthorized Substitution, Rule 65(17) Cold-Chain 2–8°C.
//  - DPCO 2013 Ceiling Price / MRP Lock: Strictly blocks billing above MRP.
export const PHARMA_VERSION = "66.1.0";
export const PHARMA_SHORT_VERSION = "v66.1";

export const PHARMA_GST_2026_SLABS = Object.freeze([
  { rate: 0,  label: "0% NIL (36 Notified Life-Saving / Blood / Contraceptives)" },
  { rate: 5,  label: "5% Merit (Allopathic, AYUSH, Surgical, Kits & Devices — GST 2.0)" },
  { rate: 18, label: "18% Standard (Sanitizers, Disinfectants, Cosmetics & Nicotine Gum)" }
]);

export const PHARMA_SCHEDULES = Object.freeze(["OTC", "H", "H1", "X", "NRX"]);

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function getPharmaTodayIstIso() {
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
  const b = isIsoDate(baseIso) ? baseIso : getPharmaTodayIstIso();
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
// 1. DEFAULT STARTER MEDICINE CATALOGUE (INDIA 2026 GST 2.0 RATES — 0% / 5% / 18%)
// ==============================================================================
export function createStarterPharmaCatalog(todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaTodayIstIso();
  return [
    {
      id: "med_dolo650", sku: "DOLO650", brandName: "Dolo 650 Tablet", saltComposition: "Paracetamol 650mg",
      manufacturer: "Micro Labs", hsn: "3004", gstRate: 5, schedule: "OTC", packSize: 15, unitLabel: "Tabs",
      coldChain: false, rackNo: "A-01",
      batches: [
        { batchNo: "DL2609A", expiryDate: addDaysIso(ref, 240), mrpPerStrip: 33.0, ptrPerStrip: 23.5, qtyUnits: 450 },
        { batchNo: "DL2602Z", expiryDate: addDaysIso(ref, 22), mrpPerStrip: 33.0, ptrPerStrip: 23.5, qtyUnits: 45 }
      ]
    },
    {
      id: "med_crocin650", sku: "CROC650", brandName: "Crocin Advance 650", saltComposition: "Paracetamol 650mg",
      manufacturer: "Haleon India", hsn: "3004", gstRate: 5, schedule: "OTC", packSize: 15, unitLabel: "Tabs",
      coldChain: false, rackNo: "A-02",
      batches: [
        { batchNo: "CR2611B", expiryDate: addDaysIso(ref, 310), mrpPerStrip: 32.0, ptrPerStrip: 22.8, qtyUnits: 300 }
      ]
    },
    {
      id: "med_azith500", sku: "AZEE500", brandName: "Azee 500 Tablet", saltComposition: "Azithromycin 500mg",
      manufacturer: "Cipla", hsn: "3004", gstRate: 5, schedule: "H1", packSize: 5, unitLabel: "Tabs",
      coldChain: false, rackNo: "H1-04",
      batches: [
        { batchNo: "AZ2608C", expiryDate: addDaysIso(ref, 190), mrpPerStrip: 119.5, ptrPerStrip: 85.0, qtyUnits: 120 }
      ]
    },
    {
      id: "med_aug625", sku: "AUG625", brandName: "Augmentin 625 Duo", saltComposition: "Amoxycillin 500mg + Clavulanic Acid 125mg",
      manufacturer: "GSK", hsn: "3004", gstRate: 5, schedule: "H1", packSize: 10, unitLabel: "Tabs",
      coldChain: false, rackNo: "H1-02",
      batches: [
        { batchNo: "AG2607K", expiryDate: addDaysIso(ref, 165), mrpPerStrip: 223.0, ptrPerStrip: 159.0, qtyUnits: 140 }
      ]
    },
    {
      id: "med_pan40", sku: "PAN40", brandName: "Pan 40 Tablet", saltComposition: "Pantoprazole 40mg",
      manufacturer: "Alkem", hsn: "3004", gstRate: 5, schedule: "H", packSize: 15, unitLabel: "Tabs",
      coldChain: false, rackNo: "B-03",
      batches: [
        { batchNo: "PN2604M", expiryDate: addDaysIso(ref, 65), mrpPerStrip: 165.0, ptrPerStrip: 118.0, qtyUnits: 150 }
      ]
    },
    {
      id: "med_lantus", sku: "LANTUS", brandName: "Lantus SoloStar Pen", saltComposition: "Insulin Glargine 100 IU/ml",
      manufacturer: "Sanofi", hsn: "3004", gstRate: 5, schedule: "H", packSize: 1, unitLabel: "Pen",
      coldChain: true, rackNo: "FRIDGE-1",
      batches: [
        { batchNo: "LN2610F", expiryDate: addDaysIso(ref, 210), mrpPerStrip: 650.0, ptrPerStrip: 510.0, qtyUnits: 18 }
      ]
    },
    {
      id: "med_trastuz", sku: "LIFE001", brandName: "Notified Life-Saving Oncology Vial", saltComposition: "Notified 36-Drug Exempt List",
      manufacturer: "Biocon", hsn: "3004", gstRate: 0, schedule: "H", packSize: 1, unitLabel: "Vial",
      coldChain: true, rackNo: "FRIDGE-2",
      batches: [
        { batchNo: "LS2611X", expiryDate: addDaysIso(ref, 280), mrpPerStrip: 4200.0, ptrPerStrip: 3500.0, qtyUnits: 6 }
      ]
    },
    {
      id: "med_sanit", sku: "DETTOL500", brandName: "Antiseptic Hand Sanitizer 500ml", saltComposition: "Ethyl Alcohol 70% v/v",
      manufacturer: "Reckitt", hsn: "3808", gstRate: 18, schedule: "OTC", packSize: 1, unitLabel: "Bottle",
      coldChain: false, rackNo: "OTC-08",
      batches: [
        { batchNo: "SN2605P", expiryDate: addDaysIso(ref, 400), mrpPerStrip: 250.0, ptrPerStrip: 185.0, qtyUnits: 32 },
        { batchNo: "SN2501E", expiryDate: addDaysIso(ref, -15), mrpPerStrip: 250.0, ptrPerStrip: 185.0, qtyUnits: 4 }
      ]
    }
  ];
}

// ==============================================================================
// 2. FEFO BATCH PICKER & EXPIRY QUARANTINE ENGINE (HARD EXPIRED-STOCK BLOCK!)
// ==============================================================================
export function selectBestFefoBatch(batches = [], requiredUnits = 1, todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaTodayIstIso();
  const req = Math.max(1, Math.round(Number(requiredUnits || 1)));
  const candidates = (Array.isArray(batches) ? batches : [])
    .filter((b) => b && Number(b.qtyUnits || 0) >= req && isIsoDate(b.expiryDate) && diffDaysIso(ref, b.expiryDate) > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  return candidates[0] || null;
}

export function classifyPharmaExpiryStock(medicines = [], todayIso = "") {
  const ref = isIsoDate(todayIso) ? todayIso : getPharmaTodayIstIso();
  const expired = [];
  const critical30d = [];
  const returnWindow90d = [];
  const safe = [];
  let expiredValueInr = 0;
  let nearExpiryValueInr = 0;
  let totalStockValueInr = 0;

  for (const m of Array.isArray(medicines) ? medicines : []) {
    if (!m) continue;
    const pack = Math.max(1, Math.round(Number(m.packSize || 1)));
    for (const b of Array.isArray(m.batches) ? m.batches : []) {
      const units = Math.max(0, Math.round(Number(b?.qtyUnits || 0)));
      if (units <= 0) continue;
      const daysLeft = diffDaysIso(ref, b.expiryDate);
      const ptrPerUnit = Number(b.ptrPerStrip || 0) / pack;
      const valInr = r2(units * ptrPerUnit);
      totalStockValueInr = r2(totalStockValueInr + valInr);
      const entry = {
        medicineId: m.id || m.sku,
        brandName: m.brandName,
        saltComposition: m.saltComposition || "",
        schedule: m.schedule || "OTC",
        coldChain: Boolean(m.coldChain),
        batchNo: b.batchNo,
        expiryDate: b.expiryDate,
        daysLeft,
        qtyUnits: units,
        stripsLabel: pack > 1 ? `${Math.floor(units / pack)} str + ${units % pack} ${m.unitLabel || "u"}` : `${units} ${m.unitLabel || "u"}`,
        stockValueInr: valInr
      };
      if (daysLeft <= 0) {
        expired.push(entry);
        expiredValueInr = r2(expiredValueInr + valInr);
      } else if (daysLeft <= 30) {
        critical30d.push(entry);
        nearExpiryValueInr = r2(nearExpiryValueInr + valInr);
      } else if (daysLeft <= 90) {
        returnWindow90d.push(entry);
        nearExpiryValueInr = r2(nearExpiryValueInr + valInr);
      } else {
        safe.push(entry);
      }
    }
  }
  expired.sort((a, b) => a.daysLeft - b.daysLeft);
  critical30d.sort((a, b) => a.daysLeft - b.daysLeft);
  return {
    asOfDate: ref,
    expiredCount: expired.length,
    critical30dCount: critical30d.length,
    returnWindow90dCount: returnWindow90d.length,
    safeCount: safe.length,
    expiredValueInr,
    nearExpiryValueInr,
    totalStockValueInr,
    expired,
    critical30d,
    returnWindow90d,
    safe
  };
}

// ==============================================================================
// 3. SMART SALT / GENERIC SUBSTITUTE FINDER (WITH RULE 65(11A) STATUTORY GUARD!)
// ==============================================================================
export function findSaltSubstitutes(medicines = [], targetMedicine = null, todayIso = "") {
  if (!targetMedicine || !targetMedicine.saltComposition) return { substitutes: [], rule6511aWarning: "" };
  const normSalt = String(targetMedicine.saltComposition).trim().toLowerCase();
  const isRxRestricted = ["H", "H1", "X", "NRX"].includes(String(targetMedicine.schedule || "OTC").toUpperCase());
  const substitutes = [];
  for (const m of Array.isArray(medicines) ? medicines : []) {
    if (!m || m.id === targetMedicine.id) continue;
    if (String(m.saltComposition || "").trim().toLowerCase() !== normSalt) continue;
    const best = selectBestFefoBatch(m.batches, 1, todayIso);
    if (!best) continue;
    substitutes.push({
      id: m.id,
      brandName: m.brandName,
      manufacturer: m.manufacturer || "",
      mrpPerStrip: best.mrpPerStrip,
      packSize: m.packSize || 1,
      availableUnits: best.qtyUnits,
      bestBatchNo: best.batchNo,
      expiryDate: best.expiryDate
    });
  }
  return {
    substitutes,
    rule6511aWarning: isRxRestricted
      ? "Drugs Rules 1945 Rule 65(11A): Do NOT substitute Schedule H/H1/X brands without the Prescribing Doctor's explicit consent."
      : "Same salt composition available in stock."
  };
}

// ==============================================================================
// 4. INTELLIGENT SALES BILLING ENGINE (STRIP <-> LOOSE TABLETS, MRP LOCK, GST 2.0, SCH H1/X!)
// ==============================================================================
export function computePharmaSaleBill({
  billNo = "",
  billDate = "",
  tillId = "TILL-1",
  patientName = "Walk-in Patient",
  patientPhone = "",
  patientAddress = "",
  doctorName = "",
  pharmacistName = "",
  pharmacistRegNo = "",
  hasForm20F = false,
  isCompositionDealer = false,
  discountPct = 0,
  lines = []
} = {}) {
  const refDate = isIsoDate(billDate) ? billDate : getPharmaTodayIstIso();
  const discPct = Math.min(30, Math.max(0, Number(discountPct || 0)));
  const errors = [];
  const warnings = [];
  const computedLines = [];
  const scheduleH1Entries = [];
  const scheduleXEntries = [];
  let hasColdChainItem = false;
  let requiresRxDoctor = false;

  let totalMrpGrossInr = 0;
  let totalDiscountInr = 0;
  let totalTaxableInr = 0;
  let totalCgstInr = 0;
  let totalSgstInr = 0;
  let grandTotalInr = 0;
  const gstSlabSummary = { 0: { taxable: 0, tax: 0 }, 5: { taxable: 0, tax: 0 }, 18: { taxable: 0, tax: 0 } };

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l || !String(l.brandName || "").trim()) continue;
    const pack = Math.max(1, Math.round(Number(l.packSize || 1)));
    const mode = String(l.sellMode || "STRIP").toUpperCase(); // STRIP or LOOSE
    const qtyInput = Math.max(1, Math.round(Number(l.qty || 1)));
    const totalUnits = mode === "LOOSE" ? qtyInput : qtyInput * pack;

    // 1. Hard Expired-Medicine Block (Drugs & Cosmetics Act compliance!)
    if (!isIsoDate(l.expiryDate) || diffDaysIso(refDate, l.expiryDate) <= 0) {
      errors.push(`BLOCKED EXPIRED BATCH: ${l.brandName} (Batch ${l.batchNo || "?"}, Exp ${l.expiryDate || "?"}) cannot be sold!`);
      continue;
    }

    // 2. Hard DPCO 2013 MRP Ceiling Guard
    const mrpPerStrip = Math.max(0, r2(l.mrpPerStrip || 0));
    const mrpPerUnit = mrpPerStrip / pack;
    const sellRatePerStrip = l.sellRatePerStrip !== undefined && l.sellRatePerStrip !== ""
      ? Math.max(0, r2(l.sellRatePerStrip))
      : mrpPerStrip;
    if (sellRatePerStrip > mrpPerStrip + 0.01) {
      errors.push(`DPCO MRP VIOLATION: ${l.brandName} selling price ₹${sellRatePerStrip} exceeds printed MRP ₹${mrpPerStrip}!`);
      continue;
    }

    // 3. Schedule H / H1 / X Statutory Checks
    const sched = String(l.schedule || "OTC").trim().toUpperCase();
    if (sched === "H" || sched === "H1" || sched === "X" || sched === "NRX") {
      requiresRxDoctor = true;
    }
    if (sched === "X" && !hasForm20F) {
      errors.push(`FORM 20F REQUIRED: Schedule X drug "${l.brandName}" cannot be billed without an active Form 20F License!`);
      continue;
    }
    if ((sched === "H1" || sched === "X") && (!String(doctorName || "").trim() || !String(patientName || "").trim() || String(patientName).trim().toLowerCase() === "walk-in patient")) {
      errors.push(`SCHEDULE ${sched} MANDATORY FIELDS: Enter Prescriber Doctor Name & Patient Name before billing "${l.brandName}".`);
      continue;
    }
    if (l.coldChain) {
      hasColdChainItem = true;
      warnings.push(`❄️ Cold-Chain (Rule 65(17)): Hand over "${l.brandName}" with 2°C–8°C gel pack & storage advice.`);
    }

    // 4. GST 2.0 Tax Back-Calculation from MRP-Inclusive Selling Price (0% / 5% / 18%)
    const gstRate = isCompositionDealer ? 0 : [0, 5, 18].includes(Number(l.gstRate)) ? Number(l.gstRate) : 5;
    const grossLine = r2((sellRatePerStrip / pack) * totalUnits);
    const lineDiscPct = l.lineDiscountPct !== undefined ? Math.min(30, Math.max(0, Number(l.lineDiscountPct))) : discPct;
    const discAmt = r2((grossLine * lineDiscPct) / 100);
    const netInclusive = r2(grossLine - discAmt);
    const taxable = gstRate > 0 ? r2(netInclusive / (1 + gstRate / 100)) : netInclusive;
    const taxTotal = r2(netInclusive - taxable);
    const cgst = r2(taxTotal / 2);
    const sgst = r2(taxTotal - cgst);

    totalMrpGrossInr = r2(totalMrpGrossInr + r2(mrpPerUnit * totalUnits));
    totalDiscountInr = r2(totalDiscountInr + discAmt);
    totalTaxableInr = r2(totalTaxableInr + taxable);
    totalCgstInr = r2(totalCgstInr + cgst);
    totalSgstInr = r2(totalSgstInr + sgst);
    grandTotalInr = r2(grandTotalInr + netInclusive);

    if (gstSlabSummary[gstRate]) {
      gstSlabSummary[gstRate].taxable = r2(gstSlabSummary[gstRate].taxable + taxable);
      gstSlabSummary[gstRate].tax = r2(gstSlabSummary[gstRate].tax + taxTotal);
    }

    const row = {
      medicineId: l.medicineId || l.sku || "",
      brandName: String(l.brandName).trim(),
      saltComposition: String(l.saltComposition || "").trim(),
      manufacturer: String(l.manufacturer || "").trim(),
      hsn: String(l.hsn || "3004").trim(),
      schedule: sched,
      coldChain: Boolean(l.coldChain),
      batchNo: String(l.batchNo || "").trim().toUpperCase(),
      expiryDate: l.expiryDate,
      packSize: pack,
      sellMode: mode,
      qtyInput,
      totalUnitsDeducted: totalUnits,
      qtyDisplay: mode === "LOOSE" ? `${qtyInput} ${l.unitLabel || "Tabs"} (Loose)` : `${qtyInput} Strip${qtyInput > 1 ? "s" : ""} (${totalUnits} ${l.unitLabel || "u"})`,
      mrpPerStrip,
      gstRate,
      taxableInr: taxable,
      cgstInr: cgst,
      sgstInr: sgst,
      netTotalInr: netInclusive
    };
    computedLines.push(row);

    if (sched === "H1") {
      scheduleH1Entries.push({
        billNo, billDate: refDate, doctorName: String(doctorName).trim(),
        patientName: String(patientName).trim(), patientAddress: String(patientAddress || "").trim(),
        drugName: row.brandName, salt: row.saltComposition, batchNo: row.batchNo,
        expiryDate: row.expiryDate, qtySupplied: row.qtyDisplay, totalUnits
      });
    } else if (sched === "X") {
      scheduleXEntries.push({
        billNo, billDate: refDate, doctorName: String(doctorName).trim(),
        patientName: String(patientName).trim(), patientAddress: String(patientAddress || "").trim(),
        drugName: row.brandName, batchNo: row.batchNo, expiryDate: row.expiryDate,
        qtySupplied: row.qtyDisplay, totalUnits
      });
    }
  }

  const roundedGrandTotalInr = Math.round(grandTotalInr);
  const roundOffInr = r2(roundedGrandTotalInr - grandTotalInr);

  return {
    valid: errors.length === 0 && computedLines.length > 0,
    errors,
    warnings,
    billNo: String(billNo || `PH-${refDate.replace(/-/g, "")}-001`).trim(),
    billDate: refDate,
    tillId: String(tillId || "TILL-1").trim(),
    patientName: String(patientName || "Walk-in Patient").trim(),
    patientPhone: String(patientPhone || "").trim(),
    patientAddress: String(patientAddress || "").trim(),
    doctorName: String(doctorName || "").trim(),
    pharmacistName: String(pharmacistName || "").trim(),
    pharmacistRegNo: String(pharmacistRegNo || "").trim(),
    isCompositionDealer: Boolean(isCompositionDealer),
    requiresRxDoctor,
    hasColdChainItem,
    lineCount: computedLines.length,
    totalMrpGrossInr,
    totalDiscountInr,
    totalTaxableInr,
    totalCgstInr,
    totalSgstInr,
    roundOffInr,
    grandTotalInr: roundedGrandTotalInr,
    gstSlabSummary,
    lines: computedLines,
    scheduleH1Entries,
    scheduleXEntries
  };
}

// ==============================================================================
// 5. INTELLIGENT STOCKIST PURCHASE ENTRY (FREE-SCHEME 10+1 LANDED COST & EXPIRY CHECK)
// ==============================================================================
export function computePharmaPurchaseEntry({
  supplierName = "",
  supplierGstin = "",
  supplierDlNo = "",
  invoiceNo = "",
  invoiceDate = "",
  lines = []
} = {}) {
  const refDate = isIsoDate(invoiceDate) ? invoiceDate : getPharmaTodayIstIso();
  const errors = [];
  const computedLines = [];
  let totalTaxableInr = 0;
  let totalGstItcInr = 0;
  let grandTotalInr = 0;

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l || !String(l.brandName || "").trim()) continue;
    if (!isIsoDate(l.expiryDate) || diffDaysIso(refDate, l.expiryDate) <= 30) {
      errors.push(`REJECTED STOCKIST BATCH: "${l.brandName}" (Exp ${l.expiryDate || "?"}) is expired or has <= 30 days shelf life!`);
      continue;
    }
    const pack = Math.max(1, Math.round(Number(l.packSize || 1)));
    const billedStrips = Math.max(1, Math.round(Number(l.billedStrips || 1)));
    const freeStrips = Math.max(0, Math.round(Number(l.freeStrips || 0)));
    const totalStripsReceived = billedStrips + freeStrips;
    const totalUnitsAdded = totalStripsReceived * pack;

    const ptrPerStrip = Math.max(0, r2(l.ptrPerStrip || 0));
    const mrpPerStrip = Math.max(0, r2(l.mrpPerStrip || 0));
    const schemeDiscPct = Math.min(50, Math.max(0, Number(l.discountPct || 0)));
    const gstRate = [0, 5, 18].includes(Number(l.gstRate)) ? Number(l.gstRate) : 5;

    const grossPtr = r2(billedStrips * ptrPerStrip);
    const discAmt = r2((grossPtr * schemeDiscPct) / 100);
    const taxable = r2(grossPtr - discAmt);
    const gstAmt = r2((taxable * gstRate) / 100);
    const lineTotal = r2(taxable + gstAmt);
    const effectiveCostPerStrip = totalStripsReceived > 0 ? r2(lineTotal / totalStripsReceived) : 0;
    const effectiveCostPerUnit = totalUnitsAdded > 0 ? r2(lineTotal / totalUnitsAdded) : 0;
    const retailMarginPct = mrpPerStrip > 0 ? Math.round(((mrpPerStrip - effectiveCostPerStrip) / mrpPerStrip) * 1000) / 10 : 0;

    totalTaxableInr = r2(totalTaxableInr + taxable);
    totalGstItcInr = r2(totalGstItcInr + gstAmt);
    grandTotalInr = r2(grandTotalInr + lineTotal);

    computedLines.push({
      brandName: String(l.brandName).trim(),
      saltComposition: String(l.saltComposition || "").trim(),
      manufacturer: String(l.manufacturer || "").trim(),
      hsn: String(l.hsn || "3004").trim(),
      schedule: String(l.schedule || "OTC").trim().toUpperCase(),
      coldChain: Boolean(l.coldChain),
      batchNo: String(l.batchNo || "").trim().toUpperCase(),
      expiryDate: l.expiryDate,
      packSize: pack,
      billedStrips,
      freeStrips,
      totalStripsReceived,
      totalUnitsAdded,
      ptrPerStrip,
      mrpPerStrip,
      gstRate,
      taxableInr: taxable,
      gstItcInr: gstAmt,
      lineTotalInr: lineTotal,
      effectiveCostPerStrip,
      effectiveCostPerUnit,
      retailMarginPct
    });
  }

  return {
    valid: errors.length === 0 && computedLines.length > 0,
    errors,
    supplierName: String(supplierName || "Stockist").trim(),
    supplierGstin: String(supplierGstin || "").trim().toUpperCase(),
    supplierDlNo: String(supplierDlNo || "").trim().toUpperCase(),
    invoiceNo: String(invoiceNo || `PUR-${refDate.replace(/-/g, "")}`).trim().toUpperCase(),
    invoiceDate: refDate,
    totalTaxableInr,
    totalGstItcInr,
    grandTotalInr,
    lines: computedLines
  };
}

// ==============================================================================
// 6. RULE 65(4) CASH MEMO / TAX INVOICE HTML + SCHEDULE H1 CSV + REFILL WHATSAPP
// ==============================================================================
export function buildPharmaInvoicePrintableHtml({ store = {}, bill = {} } = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const docTitle = bill.isCompositionDealer ? "BILL OF SUPPLY / RULE 65(4) CASH MEMO" : "GST TAX INVOICE / RULE 65(4) CASH MEMO";
  const rowsHtml = (Array.isArray(bill.lines) ? bill.lines : []).map((l, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${escHtml(l.brandName)}</strong>${l.schedule !== "OTC" ? ` <span style="font-size:9px;padding:1px 4px;border-radius:4px;background:#fee2e2;color:#991b1b;font-weight:800;">Sch ${escHtml(l.schedule)}</span>` : ""}${l.coldChain ? ` <span style="font-size:9px;color:#1d4ed8;">❄️ 2-8°C</span>` : ""}<br><span style="font-size:10px;color:#475569;">${escHtml(l.saltComposition)} · HSN ${escHtml(l.hsn)}</span></td>
      <td><code>${escHtml(l.batchNo)}</code><br><span style="font-size:10px;">Exp: ${escHtml(l.expiryDate)}</span></td>
      <td>${escHtml(l.qtyDisplay)}</td>
      <td class="num">${inr(l.mrpPerStrip)}</td>
      <td class="num">${l.gstRate}%</td>
      <td class="num"><strong>${inr(l.netTotalInr)}</strong></td>
    </tr>
  `).join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escHtml(bill.billNo || "PharmaFlow Bill")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:18px;font-size:12px}
.hdr{border-bottom:3px solid #2563EB;padding-bottom:8px;margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left;vertical-align:top}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:900;font-size:13px}</style></head>
<body>
<div class="hdr">
  <div>
    <h2 style="margin:0;color:#1D4ED8;">${escHtml(store.shopName || "PharmaFlow-ERP Medical Store")}</h2>
    <div style="font-size:11px;color:#334155;">${escHtml(store.address || "Bengaluru, Karnataka, India")}</div>
    <div style="font-size:11px;"><strong>DL No (Form 20 / 21):</strong> ${escHtml(store.dlForm20 || "KA-BLR-20-0001")} / ${escHtml(store.dlForm21 || "KA-BLR-21-0001")} · <strong>GSTIN:</strong> ${escHtml(store.gstin || "Unregistered")}</div>
    <div style="font-size:11px;"><strong>Reg. Pharmacist:</strong> ${escHtml(store.pharmacistName || bill.pharmacistName || "Registered Pharmacist")} (${escHtml(store.pharmacistRegNo || bill.pharmacistRegNo || "KSPC-REG")})</div>
  </div>
  <div style="text-align:right;">
    <div style="font-weight:900;font-size:13px;color:#F97316;">${docTitle}</div>
    <div>Bill No: <strong>${escHtml(bill.billNo)}</strong> · ${escHtml(bill.tillId || "TILL-1")}</div>
    <div>Date: <strong>${escHtml(bill.billDate)}</strong></div>
  </div>
</div>
<div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:8px;font-size:11.5px;">
  <div><strong>Patient:</strong> ${escHtml(bill.patientName)} ${bill.patientPhone ? `(${escHtml(bill.patientPhone)})` : ""}</div>
  <div><strong>Prescribing Doctor:</strong> ${escHtml(bill.doctorName || "Self / OTC")}</div>
</div>
<table>
  <thead><tr><th>#</th><th>Medicine &amp; Salt (HSN)</th><th>Batch / Exp</th><th>Qty</th><th class="num">MRP/Str</th><th class="num">GST</th><th class="num">Amount</th></tr></thead>
  <tbody>${rowsHtml}</tbody>
  <tfoot>
    <tr><td colspan="6" class="num">Taxable Value (${inr(bill.totalTaxableInr)}) + CGST (${inr(bill.totalCgstInr)}) + SGST (${inr(bill.totalSgstInr)}) · Discount: -${inr(bill.totalDiscountInr)}</td><td class="num">${inr(bill.grandTotalInr)}</td></tr>
    <tr class="tot"><td colspan="6" class="num">NET PAYABLE (ROUNDED)</td><td class="num">${inr(bill.grandTotalInr)}</td></tr>
  </tfoot>
</table>
<p style="font-size:10.5px;color:#475569;margin-top:10px;">Generated via <strong>PharmaRetailFlow-ERP (FlowVerse-ERP Suite)</strong> · GST 2.0 Compliant (0%/5%/18%) · Goods once sold &amp; opened/cold-chain items cannot be returned. Verify batch &amp; expiry at counter.</p>
</body></html>`;
}

export function buildScheduleH1RegisterCsv(entries = []) {
  const hdr = ["Date", "Bill No", "Prescriber Doctor", "Patient Name", "Patient Address", "Drug Name", "Salt Composition", "Batch No", "Expiry Date", "Qty Supplied"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const e of Array.isArray(entries) ? entries : []) {
    lines.push([
      e.billDate || "", e.billNo || "", e.doctorName || "", e.patientName || "",
      e.patientAddress || "", e.drugName || "", e.salt || "", e.batchNo || "",
      e.expiryDate || "", e.qtySupplied || ""
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

export function buildPharmaRefillWhatsAppText({ shopName = "PharmaFlow Pharmacy", patientName = "Patient", medicineList = "", nextDueDate = "" } = {}) {
  return [
    `Namaste ${patientName}, gentle medicine refill reminder from *${shopName}*:`,
    `• Regular Prescription: *${medicineList || "Monthly Refill"}*`,
    `• Next Refill Due: *${nextDueDate || "This Week"}*`,
    `Reply *REFILL* to keep your fresh FEFO batch packed & ready for quick pickup or local delivery!`
  ].join("\n");
}
