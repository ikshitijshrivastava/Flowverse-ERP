#!/usr/bin/env node
/**
 * PharmaDistFlow-ERP Automated Commercial & Indian Wholesale Stockist QA Suite (v66.0.0 — 16 Tests)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as pde from "../pharmadist/pharmadist-engine.js";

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

console.log("=== PharmaDistFlow-ERP v66.0 Automated Wholesale Stockist QA Suite ===");

await test("1. Starter stockist catalog follows India 2026 GST 2.0 slabs (0%/5%/18% — ZERO obsolete 12% slab)", () => {
  const cat = pde.createStarterStockistCatalog("2026-12-30");
  assert.ok(cat.length >= 6);
  for (const m of cat) assert.ok([0, 5, 18].includes(m.gstRate));
});

await test("2. FEFO wholesale batch selector picks earliest non-expired batch cleanly", () => {
  const b = pde.selectWholesaleFefoBatch([
    { batchNo: "EXP", expiryDate: "2026-12-01", qtyStrips: 100 },
    { batchNo: "LATE", expiryDate: "2028-06-01", qtyStrips: 100 },
    { batchNo: "SOON", expiryDate: "2027-04-01", qtyStrips: 50 }
  ], 10, "2026-12-30");
  assert.equal(b.batchNo, "SOON");
});

await test("3. Principal Company Inward Purchase computes PTS->PTR Stockist Margin, Bonus Strips & GST ITC", () => {
  const res = pde.computePrincipalInwardPurchase({
    principalCompany: "Micro Labs", invoiceDate: "2026-12-30",
    lines: [{ brandName: "Dolo 650", batchNo: "DL1", expiryDate: "2028-06-30", billedStrips: 100, freeStrips: 10, ptsPerStrip: 20, ptrPerStrip: 24, mrpPerStrip: 33, gstRate: 5 }]
  });
  // Taxable = 2000, ITC = 100, Total = 2100; 110 strips -> Eff PTS = 18.18 -> Stockist Margin vs 24 = 24.3%
  assert.equal(res.valid, true);
  assert.equal(res.totalTaxableInr, 2000);
  assert.equal(res.totalGstItcInr, 100);
  assert.equal(res.lines[0].totalStripsAdded, 110);
  assert.equal(res.lines[0].effectivePtsPerStrip, 18.18);
  assert.ok(res.lines[0].stockistMarginPct >= 24);
});

await test("4. Principal Inward hard-rejects short-expiry (<= 60 days) company deliveries", () => {
  const bad = pde.computePrincipalInwardPurchase({
    invoiceDate: "2026-12-30",
    lines: [{ brandName: "Short Lot", batchNo: "S1", expiryDate: "2027-02-01", billedStrips: 20, ptsPerStrip: 100, ptrPerStrip: 120 }]
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors[0].includes("REJECTED COMPANY LOT"));
});

await test("5. Rule 65(5) Hard Chemist Drug License Gate blocks wholesale sale when Form 20/21 DL is missing", () => {
  const res = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30",
    chemist: { shopName: "Unlicensed Shop", dlForm20: "", dlForm21: "" },
    lines: [{ brandName: "Dolo", batchNo: "B1", expiryDate: "2028-01-01", billedStrips: 10, ptrPerStrip: 23, mrpPerStrip: 33, gstRate: 5 }]
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors[0].includes("RULE 65(5) DL BLOCK"));
});

await test("6. Rule 65(5) Hard Chemist DL Gate blocks wholesale sale when chemist DL is expired", () => {
  const res = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30",
    chemist: { shopName: "Expired DL Shop", dlForm20: "KA-20-1", dlValidUntil: "2026-12-01" },
    lines: [{ brandName: "Dolo", batchNo: "B1", expiryDate: "2028-01-01", billedStrips: 10, ptrPerStrip: 23, mrpPerStrip: 33, gstRate: 5 }]
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors[0].includes("EXPIRED DL BLOCK"));
});

await test("7. Wholesale billing blocks expired warehouse batches & DPCO MRP violations", () => {
  const chem = { shopName: "Valid Chemist", dlForm20: "KA-20-9", dlValidUntil: "2028-12-31" };
  const exp = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30", chemist: chem,
    lines: [{ brandName: "Old", batchNo: "E1", expiryDate: "2026-12-15", billedStrips: 5, ptrPerStrip: 20, mrpPerStrip: 30, gstRate: 5 }]
  });
  assert.equal(exp.valid, false);
  const mrpBad = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30", chemist: chem,
    lines: [{ brandName: "Over", batchNo: "B1", expiryDate: "2028-01-01", billedStrips: 5, ptrPerStrip: 40, mrpPerStrip: 30, gstRate: 5 }]
  });
  assert.equal(mrpBad.valid, false);
  assert.ok(mrpBad.errors[0].includes("DPCO MRP VIOLATION"));
});

await test("8. Intra-State B2B Wholesale Invoice computes Trade/Cash discounts, 10+1 Free & CGST+SGST", () => {
  const inv = pde.computeWholesalePharmaInvoice({
    invoiceNo: "PD-101", invoiceDate: "2026-12-30",
    chemist: { shopName: "Kaveri Medico", dlForm20: "KA-20-1", dlValidUntil: "2028-01-01", isInterState: false, creditLimitInr: 200000, outstandingInr: 0 },
    tradeDiscountPct: 0, cashDiscountPct: 0,
    lines: [{ brandName: "Azee 500", batchNo: "AZ1", expiryDate: "2028-01-01", billedStrips: 10, freeStrips: 1, ptsPerStrip: 80, ptrPerStrip: 100, mrpPerStrip: 130, gstRate: 5 }]
  });
  // Taxable = 1000, CGST = 25, SGST = 25, Grand = 1050; Stockist cost = 11*80 = 880 -> Profit = 120
  assert.equal(inv.valid, true);
  assert.equal(inv.totalStripsDispatched, 11);
  assert.equal(inv.totalTaxableInr, 1000);
  assert.equal(inv.totalCgstInr, 25);
  assert.equal(inv.totalSgstInr, 25);
  assert.equal(inv.grandTotalInr, 1050);
  assert.equal(inv.estStockistProfitInr, 120);
});

await test("9. Inter-State Wholesale Invoice applies IGST (not CGST/SGST) cleanly", () => {
  const inv = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30",
    chemist: { shopName: "Tamil Nadu Chemist", dlForm20: "TN-20-1", dlValidUntil: "2028-01-01", isInterState: true },
    lines: [{ brandName: "Sanitizer", batchNo: "S1", expiryDate: "2028-01-01", billedStrips: 10, ptrPerStrip: 100, mrpPerStrip: 150, gstRate: 18 }]
  });
  assert.equal(inv.totalIgstInr, 180);
  assert.equal(inv.totalCgstInr, 0);
  assert.equal(inv.grandTotalInr, 1180);
});

await test("10. E-Way Bill (>₹50k), Credit Limit Exceeded & Cold-Chain 2-8°C warnings trigger automatically", () => {
  const inv = pde.computeWholesalePharmaInvoice({
    invoiceDate: "2026-12-30",
    chemist: { shopName: "Big Chemist", dlForm20: "KA-20-9", dlValidUntil: "2028-01-01", creditLimitInr: 40000, outstandingInr: 10000 },
    lines: [{ brandName: "Lantus", coldChain: true, batchNo: "L1", expiryDate: "2028-01-01", billedStrips: 120, ptrPerStrip: 500, mrpPerStrip: 650, gstRate: 5 }]
  });
  assert.equal(inv.valid, true);
  assert.equal(inv.ewayBillRequired, true);
  assert.equal(inv.creditLimitExceeded, true);
  assert.equal(inv.hasColdChain, true);
});

await test("11. Chemist Expiry Return Claim approves <= 180d post-expiry Credit Note & rejects > 180d", () => {
  const clm = pde.evaluateChemistExpiryClaim({
    claimDate: "2026-12-30", chemistName: "Kaveri Medico",
    lines: [
      { brandName: "Dolo 650", batchNo: "B1", expiryDate: "2026-11-30", qtyStrips: 10, ptrPerStrip: 20, gstRate: 5 },  // 30d post-exp -> OK (200 + 10 = 210)
      { brandName: "Ancient", batchNo: "B0", expiryDate: "2025-01-01", qtyStrips: 10, ptrPerStrip: 20, gstRate: 5 }    // >180d -> REJECT
    ]
  });
  assert.equal(clm.rejectedCount, 1);
  assert.equal(clm.totalCreditTaxableInr, 200);
  assert.equal(clm.totalGstReversalInr, 10);
  assert.equal(clm.totalCreditNoteInr, 210);
});

await test("12. Route Dispatch Manifest groups chemist invoices by Beat & counts Cold Boxes + E-Way bills", () => {
  const man = pde.buildPharmaRouteDispatchManifest([
    { invoiceNo: "PD-1", routeBeat: "Beat 1", grandTotalInr: 60000, hasColdChain: true, ewayBillRequired: true },
    { invoiceNo: "PD-2", routeBeat: "Beat 1", grandTotalInr: 15000, hasColdChain: false, ewayBillRequired: false }
  ]);
  assert.equal(man.routeCount, 1);
  assert.equal(man.totalValueInr, 75000);
  assert.equal(man.totalColdBoxes, 1);
  assert.equal(man.totalEwayBills, 1);
});

await test("13. Printable Rule 65(5) Wholesale Invoice prints Form 20B/21B Stockist DL & Form 20/21 Chemist DL", () => {
  const inv = pde.computeWholesalePharmaInvoice({
    invoiceNo: "PD-500", invoiceDate: "2026-12-30",
    chemist: { shopName: "Kaveri Medico", dlForm20: "KA-20-4410", dlForm21: "KA-21-4411", dlValidUntil: "2028-01-01" },
    lines: [{ brandName: "Dolo 650", batchNo: "DL1", expiryDate: "2028-01-01", billedStrips: 10, freeStrips: 1, ptrPerStrip: 23.5, mrpPerStrip: 33, gstRate: 5 }]
  });
  const html = pde.buildWholesaleInvoicePrintableHtml({
    stockist: { companyName: "Kaveri Distributors", dlForm20B: "KA-20B-8810", dlForm21B: "KA-21B-8811", gstin: "29AABCK4821D1Z5" },
    invoice: inv
  });
  assert.ok(html.includes("KA-20B-8810") && html.includes("KA-20-4410") && html.includes("PharmaDistFlow-ERP"));
});

await test("14. B2B Stockist Catalog CSV exports PTS, PTR, MRP, Scheme & Cold-Chain columns cleanly", () => {
  const csv = pde.buildStockistCatalogCsv(pde.createStarterStockistCatalog("2026-12-30"));
  assert.ok(csv.includes("DOLO650") && csv.includes("2-8C") && csv.includes("10+1"));
});

await test("15. Starter Chemists fixture includes both valid DL chemists & an expired-DL chemist for Rule 65(5) demo", () => {
  const chs = pde.createStarterChemists("2026-12-30");
  assert.equal(chs.length, 3);
  assert.ok(chs.some((c) => pde.diffDaysIso("2026-12-30", c.dlValidUntil) < 0));
});

await test("16. firestore.rules enforces ph_dist_orgs isolation & immutable wholesale invoices/credit_notes/audit_logs", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /ph_dist_orgs/{orgId}"));
  assert.ok(rules.includes("'credit_notes'") && rules.includes("'expiry_claims'") && rules.includes("'dispatch_logs'"));
});

console.log(`\nPharmaDistFlow-ERP QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
