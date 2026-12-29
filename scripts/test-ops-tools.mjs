#!/usr/bin/env node
/**
 * FlowVerse-ERP Lazy Ops Engines Automated QA Suite (v56.0.0 — Track T1 + Phases 69 & 70)
 * Validates console/tools/ops-engines.js pure deterministic logic in Node!
 */
import assert from "node:assert/strict";
import * as ops from "../console/tools/ops-engines.js";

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

console.log("=== FlowVerse v56.0 Lazy Ops Engines Automated QA Suite ===");

await test("Phase 69A Retail Cashier Shift-Handover & Blind Till Auditor detects exact cash shortage & balanced till", () => {
  const shortTill = ops.auditRetailCashierShiftTill({
    cashierName: "Raju", openingFloatInr: 5000, posCashSalesInr: 15000, posCashRefundsInr: 500,
    posUpiCardExpectedInr: 10000, actualUpiCardSlipsInr: 10000,
    denominations: { 500: 30, 200: 15, 100: 10, coinsInr: 0 } // 15000+3000+1000 = 19000 vs expected 19500 -> -500!
  });
  assert.equal(shortTill.expectedCashInDrawerInr, 19500);
  assert.equal(shortTill.physicalCashCountedInr, 19000);
  assert.equal(shortTill.cashVarianceInr, -500);
  assert.equal(shortTill.status, "CASH_SHORTAGE_ALERT");
  assert.ok(ops.buildCashierTillCsv(shortTill).includes("-500.00"));
});

await test("Phase 69B Swiggy / Zomato Aggregator Payout Reconciler calculates commission+18% GST, TCS, 194-O & disputes", () => {
  const res = ops.reconcileAggregatorPayouts([
    { platform: "Swiggy", grossOrderValueInr: 110000, restaurantDiscountInr: 10000, commissionPct: 20, adSpendInr: 2000, bankCreditedInr: 70000 }
  ]);
  // Base=100k; Comm=20k + 3.6k GST = 23.6k; Ads=2k; TCS=1k + 194O=1k = 2k -> Ded=27.6k -> Exp=72.4k vs Bank 70k -> Short 2400
  assert.equal(res.rows[0].netOrderBaseInr, 100000);
  assert.equal(res.rows[0].expectedPayoutInr, 72400);
  assert.equal(res.rows[0].varianceInr, 2400);
  assert.equal(res.rows[0].status, "SHORT_PAYOUT_DISPUTE");
  assert.ok(ops.buildAggregatorReconCsv(res).includes("SHORT_PAYOUT_DISPUTE"));
});

await test("Phase 69C Batch-Recall & Lot-Traceability Finder isolates market exposure, godown quarantine & WA notice", () => {
  const res = ops.traceBatchRecallImpact({
    targetBatchNo: "B10",
    movements: [
      { direction: "IN", batchNo: "B10", sku: "M1", partyName: "Plant", docNo: "GRN-1", qty: 500 },
      { direction: "OUT", batchNo: "B10", sku: "M1", partyName: "Mart A", phone: "9876543210", docNo: "INV-1", qty: 200 },
      { direction: "RETURN", batchNo: "B10", sku: "M1", partyName: "Mart A", docNo: "CN-1", qty: 50 }
    ]
  });
  assert.equal(res.netExposedInMarketQty, 150);
  assert.equal(res.quarantineInGodownQty, 350);
  assert.equal(res.recallSeverity, "URGENT_MARKET_RECALL");
  assert.ok(ops.buildBatchRecallWhatsAppNotice({ companyName: "Apex", batchNo: "B10", buyer: res.affectedBuyers[0] }).includes("B10"));
  assert.ok(ops.buildBatchRecallCsv(res).includes("OUTWARD_BUYER"));
});

await test("Phase 70A Construction BBS Steel Weight Estimator uses IS 2502 d^2/162 kg/m + wastage MT", () => {
  const res = ops.computeBbsSteelWeight({
    wastagePct: 5, steelRatePerMtInr: 60000,
    bars: [{ barMark: "B1", element: "Beam", diameterMm: 18, cuttingLengthM: 10, barsPerMember: 10, memberCount: 5 }]
  });
  // 18^2 / 162 = 2.000 kg/m exact! Total len = 500m -> Net = 1000 kg -> +5% = 1050 kg = 1.05 MT -> ₹63,000
  assert.equal(res.rows[0].unitWeightKgPerM, 2);
  assert.equal(res.totalNetKg, 1000);
  assert.equal(res.grossKgWithWastage, 1050);
  assert.equal(res.grossMt, 1.05);
  assert.equal(res.estimatedCostInr, 63000);
  assert.ok(ops.buildBbsSteelCsv(res).includes("1.05 MT"));
});

await test("Phase 70B Distributor Principal Claims Ledger tracks pending CN, >45d escalations & recovery %", () => {
  const res = ops.evaluatePrincipalClaimsLedger([
    { claimNo: "C1", principalName: "BrandA", claimType: "SCHEME", claimedAmountInr: 50000, creditNoteReceivedInr: 0, ageDays: 55 },
    { claimNo: "C2", principalName: "BrandB", claimType: "DAMAGE", claimedAmountInr: 50000, creditNoteReceivedInr: 50000, ageDays: 20 }
  ]);
  assert.equal(res.totalPendingInr, 50000);
  assert.equal(res.overdue45dCount, 1);
  assert.equal(res.recoveryPct, 50);
  assert.equal(res.rows[0].status, "OVERDUE_ESCALATE_ASM");
  assert.ok(ops.buildPrincipalClaimsCsv(res).includes("OVERDUE_ESCALATE_ASM"));
});

await test("Phase 70C Employee Loan / Salary-Advance EMI Schedule amortizes to ₹0 & checks 40% salary cap", () => {
  const adv = ops.computeEmployeeLoanRecoverySchedule({
    employeeName: "Kiran", loanType: "Salary Advance", principalInr: 30000, annualInterestPct: 0, tenureMonths: 6, monthlyGrossSalaryInr: 25000
  });
  assert.equal(adv.monthlyDeductionInr, 5000);
  assert.equal(adv.schedule[5].closingBalanceInr, 0);
  assert.equal(adv.salaryDeductionPct, 20);
  assert.equal(adv.exceeds40PctCap, false);

  const high = ops.computeEmployeeLoanRecoverySchedule({
    employeeName: "Amit", principalInr: 30000, annualInterestPct: 0, tenureMonths: 2, monthlyGrossSalaryInr: 25000
  });
  assert.equal(high.exceeds40PctCap, true);
  assert.ok(ops.buildEmployeeLoanScheduleCsv(adv).includes("Kiran"));
});

console.log(`\nLazy Ops QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
