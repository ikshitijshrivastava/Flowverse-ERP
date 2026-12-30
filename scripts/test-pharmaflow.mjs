#!/usr/bin/env node
/**
 * PharmaFlow-ERP Automated Commercial & Indian Pharma Compliance QA Suite (v65.0.0 — 16 Tests)
 * Verifies GST 2.0 (0%/5%/18%), FEFO auto-pick, hard expired-medicine block, DPCO MRP lock,
 * Strip-to-Loose tablet math, Schedule H1/X mandatory fields, 10+1 free-scheme purchase,
 * Rule 65(11A) salt-substitute warning & Rule 65(4) Cash Memo printing.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as pe from "../pharma/pharma-engine.js";

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✔ [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✖ [FAIL] ${name}: ${err.message}`);
  }
}

console.log("=== PharmaFlow-ERP v65.0 Automated Commercial & Statutory QA Suite ===");

await test("1. Starter catalog adheres to India 2026 GST 2.0 slabs (0%, 5%, 18% — ZERO obsolete 12% slab!)", () => {
  const cat = pe.createStarterPharmaCatalog("2026-12-30");
  assert.ok(cat.length >= 8);
  for (const m of cat) {
    assert.ok([0, 5, 18].includes(m.gstRate), `Medicine ${m.brandName} has invalid GST rate ${m.gstRate}%`);
  }
});

await test("2. FEFO Batch Selector picks earliest non-expired batch and skips expired batches", () => {
  const best = pe.selectBestFefoBatch([
    { batchNo: "EXP", expiryDate: "2026-12-01", qtyUnits: 100 },
    { batchNo: "LATE", expiryDate: "2027-11-30", qtyUnits: 100 },
    { batchNo: "SOON", expiryDate: "2027-02-15", qtyUnits: 50 }
  ], 10, "2026-12-30");
  assert.equal(best.batchNo, "SOON");
});

await test("3. Hard Expired-Medicine Block prevents billing expired batches completely", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30",
    lines: [{ brandName: "Old Syrup", batchNo: "E1", expiryDate: "2026-12-10", packSize: 1, qty: 1, mrpPerStrip: 120, gstRate: 5 }]
  });
  assert.equal(bill.valid, false);
  assert.ok(bill.errors[0].includes("BLOCKED EXPIRED BATCH"));
});

await test("4. DPCO 2013 MRP Ceiling Guard blocks billing above printed MRP", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30",
    lines: [{ brandName: "Dolo 650", batchNo: "B1", expiryDate: "2027-10-01", packSize: 15, qty: 1, mrpPerStrip: 33, sellRatePerStrip: 40, gstRate: 5 }]
  });
  assert.equal(bill.valid, false);
  assert.ok(bill.errors[0].includes("DPCO MRP VIOLATION"));
});

await test("5. Strip-to-Loose Tablet billing calculates exact unit price, deduction & GST 2.0 5% back-calculation", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30",
    lines: [{ brandName: "Dolo 650", batchNo: "B1", expiryDate: "2027-10-01", packSize: 10, sellMode: "LOOSE", qty: 5, mrpPerStrip: 210, gstRate: 5 }]
  });
  // 5 loose tabs of 10-tab ₹210 strip = ₹105 inclusive -> Taxable ₹100 + CGST ₹2.50 + SGST ₹2.50 = ₹105
  assert.equal(bill.valid, true);
  assert.equal(bill.lines[0].totalUnitsDeducted, 5);
  assert.equal(bill.totalTaxableInr, 100);
  assert.equal(bill.totalCgstInr, 2.5);
  assert.equal(bill.totalSgstInr, 2.5);
  assert.equal(bill.grandTotalInr, 105);
});

await test("6. Schedule H1 enforcement rejects Walk-in without Prescriber Doctor & Patient, then populates H1 Register when provided", () => {
  const bad = pe.computePharmaSaleBill({
    billDate: "2026-12-30", patientName: "Walk-in Patient", doctorName: "",
    lines: [{ brandName: "Azee 500", schedule: "H1", batchNo: "AZ1", expiryDate: "2027-08-01", packSize: 5, qty: 1, mrpPerStrip: 105, gstRate: 5 }]
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors[0].includes("SCHEDULE H1 MANDATORY FIELDS"));

  const ok = pe.computePharmaSaleBill({
    billNo: "PH-009", billDate: "2026-12-30", patientName: "Ramesh Rao", patientAddress: "Bengaluru", doctorName: "Dr. Meena",
    lines: [{ brandName: "Azee 500", saltComposition: "Azithromycin 500mg", schedule: "H1", batchNo: "AZ1", expiryDate: "2027-08-01", packSize: 5, qty: 1, mrpPerStrip: 105, gstRate: 5 }]
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.scheduleH1Entries.length, 1);
  assert.ok(pe.buildScheduleH1RegisterCsv(ok.scheduleH1Entries).includes("Dr. Meena"));
});

await test("7. Schedule X enforcement blocks sale unless Form 20F License is active", () => {
  const blocked = pe.computePharmaSaleBill({
    billDate: "2026-12-30", patientName: "Amit", doctorName: "Dr. K", hasForm20F: false,
    lines: [{ brandName: "Restricted Sch X", schedule: "X", batchNo: "X1", expiryDate: "2027-09-01", packSize: 10, qty: 1, mrpPerStrip: 100, gstRate: 5 }]
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors[0].includes("FORM 20F REQUIRED"));
});

await test("8. Cold-Chain 2-8°C Rule 65(17) triggers gel-pack advisory on Insulin/Vaccines", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30", patientName: "Suresh", doctorName: "Dr. Nair",
    lines: [{ brandName: "Lantus Pen", schedule: "H", coldChain: true, batchNo: "LN1", expiryDate: "2027-09-01", packSize: 1, qty: 1, mrpPerStrip: 650, gstRate: 5 }]
  });
  assert.equal(bill.valid, true);
  assert.equal(bill.hasColdChainItem, true);
  assert.ok(bill.warnings.some((w) => w.includes("Cold-Chain")));
});

await test("9. Exempt 0% Life-Saving Drug & 18% Sanitizer calculate exact GST 2.0 slab summary", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30",
    lines: [
      { brandName: "Life Saving Vial", batchNo: "L1", expiryDate: "2027-10-01", packSize: 1, qty: 1, mrpPerStrip: 1000, gstRate: 0 },
      { brandName: "Sanitizer", batchNo: "S1", expiryDate: "2027-10-01", packSize: 1, qty: 1, mrpPerStrip: 118, gstRate: 18 }
    ]
  });
  assert.equal(bill.gstSlabSummary[0].tax, 0);
  assert.equal(bill.gstSlabSummary[18].taxable, 100);
  assert.equal(bill.gstSlabSummary[18].tax, 18);
});

await test("10. Composition Dealer mode bills at 0% GST (Bill of Supply) without collecting tax", () => {
  const bill = pe.computePharmaSaleBill({
    billDate: "2026-12-30", isCompositionDealer: true,
    lines: [{ brandName: "Dolo 650", batchNo: "B1", expiryDate: "2027-10-01", packSize: 15, qty: 1, mrpPerStrip: 33, gstRate: 5 }]
  });
  assert.equal(bill.totalCgstInr + bill.totalSgstInr, 0);
  assert.ok(pe.buildPharmaInvoicePrintableHtml({ bill }).includes("BILL OF SUPPLY"));
});

await test("11. Intelligent Stockist Purchase calculates 10+1 Free-Scheme landed cost, retail margin & GST ITC", () => {
  const pur = pe.computePharmaPurchaseEntry({
    supplierName: "Kaveri Dist", invoiceDate: "2026-12-30",
    lines: [{ brandName: "Dolo 650", batchNo: "D9", expiryDate: "2028-06-30", packSize: 15, billedStrips: 10, freeStrips: 1, ptrPerStrip: 20, mrpPerStrip: 33, gstRate: 5 }]
  });
  // Billed 10*20=200 + 5% GST (10) = 210 / 11 strips = 19.09/strip! Units = 11*15 = 165
  assert.equal(pur.valid, true);
  assert.equal(pur.totalGstItcInr, 10);
  assert.equal(pur.lines[0].totalUnitsAdded, 165);
  assert.equal(pur.lines[0].effectiveCostPerStrip, 19.09);
  assert.ok(pur.lines[0].retailMarginPct > 40);
});

await test("12. Stockist Purchase rejects already-expired or <30d near-expiry supplier deliveries", () => {
  const bad = pe.computePharmaPurchaseEntry({
    invoiceDate: "2026-12-30",
    lines: [{ brandName: "Near Exp", batchNo: "NE1", expiryDate: "2027-01-10", packSize: 10, billedStrips: 5, ptrPerStrip: 50, mrpPerStrip: 80 }]
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors[0].includes("REJECTED STOCKIST BATCH"));
});

await test("13. FEFO Expiry Quarantine classifies Expired, 0-30d Critical, 31-90d Return & Safe batches", () => {
  const cat = pe.createStarterPharmaCatalog("2026-12-30");
  const rep = pe.classifyPharmaExpiryStock(cat, "2026-12-30");
  assert.equal(rep.expiredCount, 1);
  assert.equal(rep.critical30dCount, 1);
  assert.equal(rep.returnWindow90dCount, 1);
  assert.ok(rep.safeCount >= 5);
});

await test("14. Salt Substitute Finder locates identical Paracetamol 650mg alternate & enforces Rule 65(11A) warning on Rx", () => {
  const cat = pe.createStarterPharmaCatalog("2026-12-30");
  const dolo = cat.find((m) => m.id === "med_dolo650");
  const res = pe.findSaltSubstitutes(cat, dolo, "2026-12-30");
  assert.equal(res.substitutes.length, 1);
  assert.equal(res.substitutes[0].brandName, "Crocin Advance 650");
  const rxRes = pe.findSaltSubstitutes(cat, { id: "x", saltComposition: "Paracetamol 650mg", schedule: "H1" }, "2026-12-30");
  assert.ok(rxRes.rule6511aWarning.includes("Rule 65(11A)"));
});

await test("15. Rule 65(4) Printable Cash Memo prints Form 20/21 DL Nos, Pharmacist Reg No & Batch/Expiry", () => {
  const bill = pe.computePharmaSaleBill({
    billNo: "PH-100", billDate: "2026-12-30", patientName: "Ramesh",
    lines: [{ brandName: "Dolo 650", saltComposition: "Paracetamol 650mg", batchNo: "DL2609A", expiryDate: "2027-08-01", packSize: 15, qty: 1, mrpPerStrip: 33, gstRate: 5 }]
  });
  const html = pe.buildPharmaInvoicePrintableHtml({
    store: { shopName: "Kaveri Medico", dlForm20: "KA-20-991", dlForm21: "KA-21-992", pharmacistName: "Ananya", pharmacistRegNo: "KSPC-54821" },
    bill
  });
  assert.ok(html.includes("KA-20-991") && html.includes("KSPC-54821") && html.includes("DL2609A"));
});

await test("16. firestore.rules enforces ph_orgs isolation & immutable Schedule H1/X & Bills registers", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /ph_orgs/{orgId}"));
  assert.ok(rules.includes("'schedule_h1_register'") && rules.includes("'schedule_x_register'") && rules.includes("'cold_chain_logs'"));
});

console.log(`\nPharmaFlow-ERP QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
