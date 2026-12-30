#!/usr/bin/env node
/**
 * FlowVerse Pharma B2B Marketplace Automated Commercial & Statutory QA Suite (v66.1.0 — 16 Tests)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as b2b from "../pharma-b2b/pharma-b2b-engine.js";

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

console.log("=== FlowVerse Pharma B2B Marketplace v66.1 Automated QA Suite ===");

await test("1. Mutual DL KYC Gate passes when Retailer Form 20/21 & Stockist Form 20B/21B are valid", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const res = b2b.validateMutualPharmaDlKyc({ retailer: net.retailer, distributor: net.distributors[0], todayIso: "2026-12-30" });
  assert.equal(res.verified, true);
  assert.equal(res.errors.length, 0);
});

await test("2. Mutual DL KYC Gate hard-blocks missing or expired Retailer Form 20/21 DL (Rule 65(5))", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const bad1 = b2b.validateMutualPharmaDlKyc({ retailer: { shopName: "NoDL" }, distributor: net.distributors[0], todayIso: "2026-12-30" });
  assert.equal(bad1.verified, false);
  assert.ok(bad1.errors[0].includes("RETAILER DL MISSING"));
  const bad2 = b2b.validateMutualPharmaDlKyc({ retailer: { ...net.retailer, dlValidUntil: "2026-12-01" }, distributor: net.distributors[0], todayIso: "2026-12-30" });
  assert.equal(bad2.verified, false);
  assert.ok(bad2.errors[0].includes("RETAILER DL EXPIRED"));
});

await test("3. Mutual DL KYC Gate hard-blocks missing or expired Stockist Form 20B/21B DL (Rule 65(3))", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const bad = b2b.validateMutualPharmaDlKyc({ retailer: net.retailer, distributor: { ...net.distributors[0], dlValidUntil: "2026-11-15" }, todayIso: "2026-12-30" });
  assert.equal(bad.verified, false);
  assert.ok(bad.errors[0].includes("STOCKIST DL EXPIRED"));
});

await test("4. Multi-Stockist Price Comparator ranks effective landed rate after 10+2 scheme & flags Best Rate + Longest Expiry", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const cmp = b2b.compareMultiStockistCatalog({ listings: net.listings, query: "Paracetamol 650mg", todayIso: "2026-12-30" });
  assert.equal(cmp.count, 2);
  assert.equal(cmp.results[0].distributorOrgId, "dist_deccan");
  assert.equal(cmp.results[0].isBestRate, true);
  assert.equal(cmp.results[0].isLongestExpiry, true);
  assert.ok(cmp.results[0].effectiveNetLandedPerStrip < cmp.results[1].effectiveNetLandedPerStrip);
});

await test("5. Multi-Stockist Price Comparator filters out expired or <=30d near-expiry stockist batches", () => {
  const cmp = b2b.compareMultiStockistCatalog({
    todayIso: "2026-12-30",
    listings: [{ listingId: "x", sku: "X1", brandName: "NearExp", expiryDate: "2027-01-10", availableStrips: 50, ptrPerStrip: 20 }]
  });
  assert.equal(cmp.count, 0);
});

await test("6. Split-Cart Multi-Stockist Checkout splits 1 cart across 3 stockists into 3 idempotent POs", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const cart = [
    { ...net.listings.find((x) => x.listingId === "lst_k_azee"), billedStrips: 10 },
    { ...net.listings.find((x) => x.listingId === "lst_d_dolo"), billedStrips: 20 },
    { ...net.listings.find((x) => x.listingId === "lst_s_lantus"), billedStrips: 5 }
  ];
  const res = b2b.splitMultiStockistPharmaCart({ retailer: net.retailer, distributors: net.distributors, cartItems: cart, orderDate: "2026-12-30", orderSeqStart: 1 });
  assert.equal(res.valid, true);
  assert.equal(res.distributorCount, 3);
  assert.equal(res.orders[0].id, res.orders[0].idempotencyKey);
});

await test("7. Split-Cart applies CGST+SGST for Intra-State (KA->KA) & IGST for Inter-State (TN->KA) cleanly", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const res = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer, distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [
      { ...net.listings.find((x) => x.listingId === "lst_k_azee"), billedStrips: 10 },
      { ...net.listings.find((x) => x.listingId === "lst_s_lantus"), billedStrips: 5 }
    ]
  });
  const kaPo = res.orders.find((o) => o.distributorOrgId === "dist_kaveri");
  const tnPo = res.orders.find((o) => o.distributorOrgId === "dist_south_cf");
  assert.equal(kaPo.isInterState, false);
  assert.ok(kaPo.totalCgstInr > 0 && kaPo.totalSgstInr > 0 && kaPo.totalIgstInr === 0);
  assert.equal(tnPo.isInterState, true);
  assert.ok(tnPo.totalIgstInr > 0 && tnPo.totalCgstInr === 0 && tnPo.hasColdChain === true);
});

await test("8. Split-Cart computes CBIC Circular 92/11/2019 free scheme strips (20 billed on 10+2 = 4 free = 24 total)", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const res = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer, distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [{ ...net.listings.find((x) => x.listingId === "lst_d_dolo"), billedStrips: 20 }]
  });
  assert.equal(res.orders[0].lines[0].freeStrips, 4);
  assert.equal(res.orders[0].totalStrips, 24);
});

await test("9. Split-Cart blocks checkout if Mutual DL is expired", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const res = b2b.splitMultiStockistPharmaCart({
    retailer: { ...net.retailer, dlValidUntil: "2026-01-01" },
    distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [{ ...net.listings[0], billedStrips: 10 }]
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors[0].includes("RETAILER DL EXPIRED"));
});

await test("10. Stockist 1-Tap FEFO Dispatch attaches invoice number & 2-8°C Cold-Chain box tag", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const split = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer, distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [{ ...net.listings.find((x) => x.listingId === "lst_s_lantus"), billedStrips: 10 }]
  });
  const disp = b2b.allocateAndDispatchB2bOrder({ order: split.orders[0], dispatchDate: "2026-12-30" });
  assert.equal(disp.valid, true);
  assert.equal(disp.dispatchedOrder.status, "DISPATCHED");
  assert.equal(disp.dispatchedOrder.coldChainBoxTag, "2°C–8°C INSULATED GEL BOX");
});

await test("11. Retailer 1-Tap Auto-GRN converts 11 strips (10+1) x 15 tabs = 165 retail units & books GST ITC", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const split = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer, distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [{ ...net.listings.find((x) => x.listingId === "lst_k_dolo"), billedStrips: 10 }]
  });
  const disp = b2b.allocateAndDispatchB2bOrder({ order: split.orders[0], dispatchDate: "2026-12-30" });
  const grn = b2b.receiveDispatchedOrderIntoRetailerStock({ order: disp.dispatchedOrder, existingMedicines: [], receiveDate: "2026-12-30" });
  assert.equal(grn.valid, true);
  assert.equal(grn.unitsAddedTotal, 165);
  assert.equal(grn.receivedOrder.grnPosted, true);
  assert.ok(grn.totalGstItcBookedInr > 0);
  assert.equal(grn.updatedMedicines[0].batches[0].qtyUnits, 165);
});

await test("12. Retailer Auto-GRN hard-blocks duplicate posting on already-received invoice (Idempotent!)", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const split = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer, distributors: net.distributors, orderDate: "2026-12-30",
    cartItems: [{ ...net.listings[0], billedStrips: 10 }]
  });
  const disp = b2b.allocateAndDispatchB2bOrder({ order: split.orders[0], dispatchDate: "2026-12-30" });
  const dup = b2b.receiveDispatchedOrderIntoRetailerStock({
    order: { ...disp.dispatchedOrder, grnPosted: true },
    existingMedicines: [], receiveDate: "2026-12-30"
  });
  assert.equal(dup.valid, false);
  assert.ok(dup.errors[0].includes("DUPLICATE GRN BLOCKED"));
});

await test("13. CBIC Circular 72/46/2018 & Sec 34 (30-Nov) Classifier: FY25-26 supply returned Dec 2026 -> Route A Fresh Invoice", () => {
  const pastCutoff = b2b.classifyExpiredReturnGstRoute({ originalInvoiceDate: "2026-02-15", returnDate: "2026-12-30" });
  assert.equal(pastCutoff.sec34CutoffIso, "2026-11-30");
  assert.equal(pastCutoff.recommendedRoute, "ROUTE_A_FRESH_RETURN_INVOICE");
  assert.equal(pastCutoff.taxAdjustmentAllowedOnCreditNote, false);

  const withinCutoff = b2b.classifyExpiredReturnGstRoute({ originalInvoiceDate: "2026-05-15", returnDate: "2026-12-30" });
  assert.equal(withinCutoff.sec34CutoffIso, "2027-11-30");
  assert.equal(withinCutoff.recommendedRoute, "ROUTE_B_GST_CREDIT_NOTE");
  assert.equal(withinCutoff.taxAdjustmentAllowedOnCreditNote, true);
});

await test("14. Shared B2B Ledger Reconciliation computes Opening + Dispatched - Payments - Credit Notes accurately", () => {
  const recon = b2b.computePharmaB2bLedgerReconciliation({
    distributors: [{ orgId: "d1", companyName: "Kaveri Dist", outstandingInr: 40000, creditLimitInr: 200000 }],
    orders: [{ distributorOrgId: "d1", status: "DISPATCHED", grandTotalInr: 25000 }],
    payments: [{ distributorOrgId: "d1", amountInr: 15000 }],
    creditNotes: [{ distributorOrgId: "d1", amountInr: 5000 }]
  });
  assert.equal(recon.totalNetPayableInr, 45000);
  assert.equal(recon.rows[0].utilizationPct, 22.5);
  assert.ok(b2b.buildPharmaB2bLedgerCsv(recon).includes("Kaveri Dist"));
});

await test("15. Credit Limit Exceeded & E-Way (>₹50k) flags trigger cleanly on large B2B orders", () => {
  const net = b2b.createStarterPharmaB2bNetwork("2026-12-30");
  const res = b2b.splitMultiStockistPharmaCart({
    retailer: net.retailer,
    distributors: [{ ...net.distributors[2], creditLimitInr: 40000, outstandingInr: 0 }],
    orderDate: "2026-12-30",
    cartItems: [{ ...net.listings.find((x) => x.listingId === "lst_s_lantus"), billedStrips: 120 }]
  });
  assert.equal(res.valid, true);
  assert.equal(res.orders[0].ewayBillRequired, true);
  assert.equal(res.orders[0].creditLimitExceeded, true);
});

await test("16. firestore.rules enforces ph_b2b multi-party isolation & immutable dispatches_invoices/payments_ledger", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /ph_b2b/hub/{col}/{docId}"));
  assert.ok(rules.includes("isPharmaB2bParticipant") && rules.includes("'dispatches_invoices'") && rules.includes("'payments_ledger'"));
});

console.log(`\nPharma B2B Marketplace QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
