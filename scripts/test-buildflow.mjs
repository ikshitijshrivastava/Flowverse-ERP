#!/usr/bin/env node
/**
 * FlowVerse BuildFlow-ERP Automated Construction ERP, Costing, RBAC & Integration QA Suite (v27.0.0)
 * Verifies all 12 mandatory commercial construction ERP requirements + Firestore rules!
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
const bf = await import(new URL("../build/build-engine.js", import.meta.url));
const sf = await import(new URL("../stock/stock-engine.js", import.meta.url));
const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");

console.log("=== FlowVerse v27 Automated BuildFlow-ERP QA Suite ===");

// 1. Project Creation & Budgeting
await test("1. Project creation & head-wise budget validation", () => {
  const bad = bf.validateProjectBudget({ code: "P", name: "X", contractValueInr: 100000 });
  assert.equal(bad.valid, false);
  const ok = bf.validateProjectBudget({
    code: "prj-01", name: "Greenview Tower", contractValueInr: 5000000,
    budgetMaterialInr: 2200000, budgetLabourInr: 900000, budgetSubcontractInr: 700000, budgetOverheadInr: 300000
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.code, "PRJ-01");
  assert.equal(ok.totalBudgetInr, 4100000);
  assert.equal(ok.plannedMarginInr, 900000);
  assert.equal(ok.plannedMarginPct, 18);
});

// 2. BOQ & Variations
await test("2. BOQ totals, approved variations & weighted completion %", () => {
  const m = bf.computeBoqLineMetrics({ boqQty: 100, variationQty: 20, unitRate: 5000, executedQty: 60 });
  assert.equal(m.revisedQty, 120);
  assert.equal(m.budgetedAmt, 600000);
  assert.equal(m.executedAmt, 300000);
  assert.equal(m.completionPct, 50);
  assert.equal(m.overExecuted, false);
});

// 3 & 12. Material Requisitions Maker-Checker Approval Workflow & RBAC
await test("3 & 12. Requisition Approval Workflow: site_engineer blocked from self-approving; unapproved blocked from issue", () => {
  // Site supervisor CANNOT approve own requisition
  const selfApp = bf.validateRequisitionTransition({ currentStatus: "PENDING", nextStatus: "APPROVED", actorCanApprove: false });
  assert.equal(selfApp.valid, false);
  // Manager CAN approve
  assert.equal(bf.validateRequisitionTransition({ currentStatus: "PENDING", nextStatus: "APPROVED", actorCanApprove: true }).valid, true);
  // Cannot jump PENDING -> ISSUED directly
  assert.equal(bf.validateRequisitionTransition({ currentStatus: "PENDING", nextStatus: "ISSUED", actorCanIssue: true }).valid, false);
  // Approved -> Issued allowed for Manager / Storekeeper
  assert.equal(bf.validateRequisitionTransition({ currentStatus: "APPROVED", nextStatus: "ISSUED", actorCanIssue: true }).valid, true);
  // Duplicate issue blocked
  assert.equal(bf.validateRequisitionTransition({ currentStatus: "ISSUED", nextStatus: "ISSUED", actorCanIssue: true }).valid, false);
});

// 4, 7 & 11. StockFlow Issue -> Site Receipt -> Site Consumption -> Negative Site Stock Block & Ledger Accuracy
await test("4, 7 & 11. Integrated StockFlow Deduction, Site Consumption, Negative Block & Ledger Verification", () => {
  // StockFlow warehouse has 50 bags @ ₹360
  const sfItem = { id: "it1", name: "OPC 53 Cement", unit: "Bag", trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", warehouseStock: { "WH-MAIN": 50 }, avgUnitCost: 360 };
  // Issue 20 bags to BuildFlow Project
  const sfOut = sf.applyStockMovementToItem({ item: sfItem, warehouseId: "WH-MAIN", txnType: "BUILDFLOW_ISSUE", qty: 20, allowNegativeStock: false });
  assert.equal(sfOut.ok, true);
  assert.equal(sfOut.nextWhQty, 30);
  assert.equal(sfOut.cogsInr, 7200);

  // Site receives 20 bags
  const sIn = bf.applySiteStockMovement({ currentQty: 0, avgUnitCost: 0, direction: "IN", qty: 20, unitCost: 360 });
  assert.equal(sIn.ok, true);
  assert.equal(sIn.nextQty, 20);

  // Attempt to consume 25 bags (negative site stock -> MUST BLOCK!)
  const badOut = bf.applySiteStockMovement({ currentQty: sIn.nextQty, avgUnitCost: sIn.nextAvgCost, direction: "OUT", qty: 25 });
  assert.equal(badOut.ok, false);
  assert.match(badOut.error, /Negative site stock is prohibited/);

  // Valid consumption of 12 bags -> 8 remaining on site, ₹4,320 consumed
  const sOut = bf.applySiteStockMovement({ currentQty: sIn.nextQty, avgUnitCost: sIn.nextAvgCost, direction: "OUT", qty: 12 });
  assert.equal(sOut.ok, true);
  assert.equal(sOut.nextQty, 8);
  assert.equal(sOut.costConsumedInr, 4320);

  // Conservation of inventory: 30 (StockFlow WH) + 8 (Site) + 12 (Consumed) = 50!
  assert.equal(sfOut.nextWhQty + sOut.nextQty + 12, 50);

  const check = bf.verifySiteStockIntegrity(
    [{ id: bf.buildSiteStockDocId("p1", "it1"), projectId: "p1", itemId: "it1", qtyOnSite: 8 }],
    [
      { projectId: "p1", itemId: "it1", qtyIn: 20, qtyOut: 0 },
      { projectId: "p1", itemId: "it1", qtyIn: 0, qtyOut: 12 }
    ]
  );
  assert.equal(check.reconciled, true);
});

// 5 & 8. Contractor RA Bill (GST + Retention + Sec 194C TDS)
await test("5 & 8. Contractor RA Bill: GST (18%) + Retention (5%) + TDS (2%) Net Payable", () => {
  const ra = bf.computeContractorRaBill({ workValueInr: 100000, gstRate: 18, retentionPct: 5, tdsPct: 2 });
  assert.equal(ra.valid, true);
  assert.equal(ra.gstAmtInr, 18000);
  assert.equal(ra.retentionInr, 5000);
  assert.equal(ra.tdsInr, 2000);
  assert.equal(ra.netPayableInr, 111000); // 100000 + 18000 - 5000 - 2000
});

// 6. Labour Attendance & Overtime Wage Calculation
await test("6. Labour Attendance (Present/Half-Day/Absent) & Overtime Wage Sheet", () => {
  const sheet = bf.computeLabourWageSheet([
    { trade: "Mason", workerCount: 4, attendance: "PRESENT", dailyRateInr: 800, otHours: 2 }, // 4*800 + 4*2*100 = 4000
    { trade: "Helper", workerCount: 2, attendance: "HALF_DAY", dailyRateInr: 500, otHours: 0 }, // 1*500 = 500
    { trade: "Painter", workerCount: 1, attendance: "ABSENT", dailyRateInr: 700, otHours: 3 } // 0
  ]);
  assert.equal(sheet.totalManDays, 5);
  assert.equal(sheet.totalWageInr, 4500);
});

// 9 & 10. Budget vs Actual (BVA), Over-Budget Alerts & Project Profitability
await test("9-10. Budget vs Actual (BVA), Over-Budget Detection & Completion-Weighted Profitability", () => {
  const project = {
    id: "p1", code: "PRJ-01", name: "Tower A", contractValueInr: 1000000,
    budgetMaterialInr: 400000, budgetLabourInr: 200000, budgetSubcontractInr: 150000, budgetOverheadInr: 50000
  };
  const bva = bf.computeProjectBvaAndProfitability({
    project,
    boqItems: [{ projectId: "p1", boqQty: 100, variationQty: 0, unitRate: 10000, executedQty: 50 }], // 50% complete
    materialIssues: [
      { projectId: "p1", status: "ISSUED", totalCostInr: 250000 },
      { projectId: "p1", status: "REVERSED", totalCostInr: 999999 } // Reversed MUST be excluded!
    ],
    labourLogs: [{ projectId: "p1", status: "POSTED", totalWageInr: 100000 }],
    raBills: [{ projectId: "p1", status: "POSTED", workValueInr: 100000 }],
    expenses: [{ projectId: "p1", status: "POSTED", amountInr: 60000 }] // Overheads budget 50k -> over-budget!
  });
  assert.equal(bva.completionPct, 50);
  assert.equal(bva.totalBudgetInr, 800000);
  assert.equal(bva.totalActualCostInr, 510000);
  assert.equal(bva.budgetVarianceInr, 290000);
  assert.equal(bva.overBudgetHeads.includes("Site Overhead"), true);
  assert.equal(bva.projectedFinalProfitInr, 200000);
  assert.equal(bva.projectedMarginPct, 20);
});

// 12. Role-Based Permissions & Immutable Firestore Rules
await test("12. BuildFlow RBAC Matrix & Immutable Firestore Rules Enforcement", () => {
  assert.equal(fc.hasBuildFlowPermission("manager", "approveRequisition"), true);
  assert.equal(fc.hasBuildFlowPermission("site_engineer", "createRequisition"), true);
  assert.equal(fc.hasBuildFlowPermission("site_engineer", "approveRequisition"), false);
  assert.equal(fc.hasBuildFlowPermission("site_engineer", "reconcileSiteStock"), false);
  assert.equal(fc.hasBuildFlowPermission("storekeeper", "issueFromStockFlow"), true);
  assert.equal(fc.hasBuildFlowPermission("ca_auditor", "viewReports"), true);
  assert.equal(fc.hasBuildFlowPermission("ca_auditor", "postPayments"), false);

  assert.ok(rules.includes("function isBfManager(orgId)"));
  assert.ok(rules.includes("function isBfSiteOp(orgId)"));
  assert.ok(rules.includes("immCol in ['audit_logs', 'site_ledger', 'payment_ledger']"));
  assert.ok(rules.includes("match /material_issues/{issueId}"));
  assert.ok(rules.includes("match /requisitions/{reqId}"));
  const bfSeg = rules.split("match /bf_orgs/{orgId}")[1].split("match /sf_orgs/{orgId}")[0];
  assert.ok(bfSeg.includes("allow delete: if false;"), "material_issues must never be deletable!");
});

console.log(`\nBuildFlow QA Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
