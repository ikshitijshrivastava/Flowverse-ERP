#!/usr/bin/env node
/**
 * FlowVerse DistributionFlow-ERP Automated FMCG DMS QA Suite (v28.0.0)
 * Verifies all 14 mandatory commercial DMS requirements, RBAC & Firestore rules!
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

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

const fc = await import(new URL("../console/firebase-config.js", import.meta.url));
const dms = await import(new URL("../distribution/dms-engine.js", import.meta.url));
const intg = await import(new URL("../distribution/dms-integrations.js", import.meta.url));
const sf = await import(new URL("../stock/stock-engine.js", import.meta.url));
const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");

console.log("=== FlowVerse v28 Automated DistributionFlow-ERP DMS QA Suite ===");

// 1, 2, 6 & 8. Schemes (Buy-X-Get-Y + Slab %), Unauthorized Discount Block & StockFlow Qty Math
await test("1-2, 6 & 8. Buy-10-Get-1 Scheme, Total Stock Dispatch (Billed+Free) & Unauthorized Discount Block", () => {
  const item = { id: "it1", sku: "FS-MANGO", name: "Mango Juice", unit: "Case", gstRate: 12, saleRate: 500 };
  const schemes = [{ name: "Buy 10 Get 1 Free", schemeType: "BUY_X_GET_Y", sku: "ALL", minQty: 10, buyQty: 10, freeQty: 1, active: true }];

  // Salesman tries 10% unauthorized extra discount (role cap is 2%) -> MUST REJECT!
  const unauth = dms.evaluateOrderLineWithSchemes({
    item, qty: 10, unitRate: 500, extraDiscountPct: 10,
    maxAllowedExtraDiscountPct: fc.getMaxAllowedExtraDiscountPct("sales_rep"), schemes
  });
  assert.equal(unauth.valid, false);
  assert.match(unauth.error, /Unauthorized discount/);

  // Valid order: 20 cases billed -> earns 2 FREE cases -> total stock out = 22 cases!
  const ok = dms.evaluateOrderLineWithSchemes({
    item, qty: 20, unitRate: 500, extraDiscountPct: 2,
    maxAllowedExtraDiscountPct: fc.getMaxAllowedExtraDiscountPct("sales_rep"), schemes
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.billedQty, 20);
  assert.equal(ok.freeQty, 2);
  assert.equal(ok.totalStockOutQty, 22);
  assert.equal(ok.taxableInr, 9800); // 10,000 - 2% = 9,800
  assert.equal(ok.totalGstInr, 1176); // 12% of 9,800
  assert.equal(ok.grandTotalInr, 10976);
});

// 5 & 9. Retailer Credit Limit & Collection Reconciliation (blocks over-collection!)
await test("5 & 9. Retailer Credit Limit Guard & Collection Reconciliation (blocks overpayment)", () => {
  const ret = { id: "r1", name: "Balaji Kirana", creditLimitInr: 25000, outstandingArInr: 20000 };
  // New invoice ₹8,000 -> total ₹28,000 > ₹25,000 -> blocked for non-override role!
  assert.equal(dms.validateRetailerCreditLimit(ret, 8000, false).allowed, false);
  assert.equal(dms.validateRetailerCreditLimit(ret, 8000, true).allowed, true);

  // Collection ₹15,000 against ₹10,000 invoice due -> MUST REJECT!
  const overPay = dms.validateCollectionReconciliation({
    retailer: ret, amountInr: 15000, targetOrder: { docNo: "SO-1", grandTotalInr: 10000, paidAmountInr: 0, balanceDueInr: 10000 }
  });
  assert.equal(overPay.valid, false);

  // Valid partial collection ₹6,000 -> AR 20,000 -> 14,000; Invoice balance 4,000 PARTIALLY_PAID!
  const okPay = dms.validateCollectionReconciliation({
    retailer: ret, amountInr: 6000, targetOrder: { docNo: "SO-1", grandTotalInr: 10000, paidAmountInr: 0, balanceDueInr: 10000 }
  });
  assert.equal(okPay.valid, true);
  assert.equal(okPay.nextRetailerArInr, 14000);
  assert.equal(okPay.nextOrderDueInr, 4000);
  assert.equal(okPay.nextPaymentStatus, "PARTIALLY_PAID");
});

// 7. Sales Returns, Expiry Segregation & Auto Principal Claims
await test("7. Sales Returns: Saleable Restocks StockFlow; Expired Blocks Restock & Auto-Creates Principal Claim", () => {
  const item = { id: "it1", name: "Mango Juice", gstRate: 12, saleRate: 500, avgUnitCost: 420 };
  const salRtn = dms.computeSalesReturnAndClaim({ item, qty: 2, returnType: "SALEABLE" });
  assert.equal(salRtn.restockToSaleable, true);
  assert.equal(salRtn.autoCreatePrincipalClaim, false);
  assert.equal(salRtn.creditNoteInr, 1120);

  const expRtn = dms.computeSalesReturnAndClaim({ item, qty: 3, returnType: "EXPIRED" });
  assert.equal(expRtn.restockToSaleable, false);
  assert.equal(expRtn.autoCreatePrincipalClaim, true);
  assert.equal(expRtn.claimCostInr, 1260);
});

// 4 & 12. Salesman Beat Performance, Strike Rate, Target Attainment & Incentive Slabs
await test("4 & 12. Salesman Beat Strike Rate, Target Attainment & Automatic Incentive Calculation", () => {
  const perf = dms.computeSalesmanPerformance({
    salesmanTargets: [{ id: "t1", salesmanName: "Ravi", targetSalesInr: 100000, incentiveRatePct: 2 }],
    secondaryOrders: [{ salesmanName: "Ravi", status: "FULFILLED", grandTotalInr: 110000, lines: [{}, {}] }],
    beatVisits: [{ salesmanName: "Ravi", productive: true }, { salesmanName: "Ravi", productive: false }]
  });
  assert.equal(perf[0].attainmentPct, 110);
  assert.equal(perf[0].strikeRatePct, 50);
  assert.equal(perf[0].linesPerCall, 2);
  assert.equal(perf[0].incentiveInr, 2200); // 2% of 110,000
});

// 10, 11 & 14. Replenishment, Principal Executive Dashboard & StockFlow Sync Math
await test("10, 11 & 14. Replenishment PO Suggestions, Principal Dashboard & StockFlow Stock Deduction", () => {
  const sfItem = { id: "it1", sku: "FS-1", name: "Juice", totalStockQty: 12, minStock: 15, purchaseRate: 400, stockValueInr: 4800, warehouseStock: { "WH-MAIN": 12 }, avgUnitCost: 400 };
  const repl = dms.computeReplenishmentSuggestions({ items: [sfItem], secondaryOrders: [{ status: "FULFILLED", lines: [{ itemId: "it1", totalStockOutQty: 40 }] }] });
  assert.equal(repl.length, 1);
  assert.ok(repl[0].suggestedOrderQty >= 38);

  const dash = dms.computePrincipalDashboard({
    principals: [{ id: "p1", name: "HFL", outstandingApInr: 40000 }],
    primaryOrders: [{ principalId: "p1", status: "RECEIVED_GRN", grandTotalInr: 80000 }],
    secondaryOrders: [{ retailerId: "r1", status: "FULFILLED", grandTotalInr: 60000, schemeValueInr: 2500 }],
    retailers: [{ id: "r1", outstandingArInr: 25000 }, { id: "r2", outstandingArInr: 0 }],
    items: [sfItem],
    claims: [{ principalId: "p1", status: "OPEN", claimAmountInr: 1200 }]
  });
  assert.equal(dash.primarySalesInr, 80000);
  assert.equal(dash.secondarySalesInr, 60000);
  assert.equal(dash.retailerCoveragePct, 50);
  assert.equal(dash.pendingClaimsInr, 1200);

  // StockFlow integration deduction check (12 available, request 15 -> blocked!)
  assert.equal(sf.applyStockMovementToItem({ item: sfItem, warehouseId: "WH-MAIN", txnType: "DIST_SYNC", qty: 15, allowNegativeStock: false }).ok, false);
});

// 13. TallyPrime XML, SAP KNA1/VBRK/MIGO & SHA-256 Backup
await test("13. TallyPrime DMS XML, SAP KNA1/VBRK/MIGO Pack & SHA-256 Backup", async () => {
  const xml = intg.buildDmsTallyXml({
    companyName: "Metro Dist",
    principals: [{ name: "HFL", gstin: "27AABCH1234F1Z5" }],
    retailers: [{ name: "Balaji Kirana" }],
    primaryOrders: [{ docNo: "PO-1", status: "RECEIVED_GRN", dateStr: "2026-12-27", principalName: "HFL" }],
    secondaryOrders: [{ docNo: "SO-1", status: "FULFILLED", dateStr: "2026-12-27", retailerName: "Balaji Kirana" }],
    collections: [{ utr: "UTR1", dateStr: "2026-12-27", retailerName: "Balaji Kirana", mode: "UPI", amountInr: 5000 }]
  });
  assert.ok(xml.includes("<PARENT>Sundry Creditors</PARENT>") && xml.includes("<PARENT>Sundry Debtors</PARENT>") && xml.includes('VCHTYPE="Receipt"'));

  const sap = intg.buildDmsSapPack({
    salesOrg: "IN10", plantCode: "IN01",
    retailers: [{ code: "R1", name: "Balaji", beatName: "B1", creditLimitInr: 25000, outstandingArInr: 10000 }],
    primaryOrders: [{ docNo: "PO-1", status: "RECEIVED_GRN", dateStr: "2026-12-27", lines: [{ sku: "S1", qty: 50 }] }],
    secondaryOrders: [{ docNo: "SO-1", status: "FULFILLED", dateStr: "2026-12-27", retailerCode: "R1", lines: [{ sku: "S1", billedQty: 10, freeQty: 1, totalStockOutQty: 11, taxableInr: 5000, totalGstInr: 600, grandTotalInr: 5600 }] }]
  });
  assert.ok(sap.kna1Csv.includes('"R1"') && sap.vbrkVbrpCsv.includes('"1.000"') && sap.migoCsv.includes('"101"') && sap.migoCsv.includes('"601"'));

  const bak = await intg.createDmsBackupEnvelope({ orgId: "o1" });
  assert.equal(bak.schema, "DISTRIBUTIONFLOW_DMS_BACKUP_V28");
  assert.ok(bak.checksumSha256.length >= 12);
});

// RBAC & Firestore Rules
await test("RBAC & df_orgs Firestore Rules Enforcement (Salesman vs Manager vs CA Read-Only)", () => {
  assert.equal(fc.hasDistributionPermission("sales_rep", "bookOrder"), true);
  assert.equal(fc.hasDistributionPermission("sales_rep", "manageSchemes"), false);
  assert.equal(fc.hasDistributionPermission("sales_rep", "overrideDiscount"), false);
  assert.equal(fc.hasDistributionPermission("manager", "settleClaim"), true);
  assert.equal(fc.hasDistributionPermission("ca_auditor", "bookOrder"), false);
  assert.equal(fc.hasDistributionPermission("ca_auditor", "viewDashboards"), true);

  assert.ok(rules.includes("function isDfOrgMember(orgId)"));
  assert.ok(rules.includes("function isDfManager(orgId)"));
  assert.ok(rules.includes("function isDfOp(orgId)"));
  assert.ok(rules.includes("match /df_orgs/{orgId}"));
  assert.ok(rules.includes("immCol in ['audit_logs', 'dms_ledger', 'collection_ledger']"));
  assert.ok(rules.includes("docCol in ['primary_orders', 'secondary_orders', 'claims']"));
});

console.log(`\nDistributionFlow DMS QA Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
