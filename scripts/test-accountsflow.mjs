#!/usr/bin/env node
/**
 * AccountsFlow-ERP Automated Pure Engine QA Suite (v51.0.0)
 * Validates Phase 53A (Cashflow Runway), Phase 54A (Petty-Cash Imprest),
 * Phase 55A (Statutory Compliance Radar) & Phase 55C (Year-End Books Close).
 */
import assert from "node:assert/strict";
import * as ae from "../accounts/accounts-engine.js";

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

console.log("=== AccountsFlow-ERP v51.0 Automated Engine QA Suite ===");

await test("Phase 53A 90-Day Cashflow Runway computes surplus & critical deficit horizons cleanly", () => {
  const healthy = ae.computeCashflowRunway90d({
    openingCashInr: 400000, receivablesDue30dInr: 200000, payablesDue30dInr: 100000,
    monthlyExpectedSalesInr: 500000, collectionRatePct: 90, monthlyVariableCogsPct: 60,
    monthlyFixedOpexInr: 80000, monthlyEmiInr: 20000
  });
  assert.equal(healthy.monthlyNetOperatingFlowInr, 50000);
  assert.equal(healthy.cashDay30Inr, 550000);
  assert.equal(healthy.cashDay60Inr, 600000);
  assert.equal(healthy.cashDay90Inr, 650000);
  assert.equal(healthy.selfSustaining, true);
  assert.equal(healthy.riskStatus, "HEALTHY");

  const deficit = ae.computeCashflowRunway90d({
    openingCashInr: 100000, receivablesDue30dInr: 0, payablesDue30dInr: 50000,
    monthlyExpectedSalesInr: 100000, collectionRatePct: 80, monthlyVariableCogsPct: 70,
    monthlyFixedOpexInr: 90000, monthlyEmiInr: 20000
  });
  assert.equal(deficit.selfSustaining, false);
  assert.equal(deficit.riskStatus, "CRITICAL_RUNWAY");
  const csv = ae.buildCashflowRunwayCsv(healthy);
  assert.ok(csv.includes("Projected Cash — Day 90") && csv.includes("650000.00"));
});

await test("Phase 54A Petty-Cash & Branch Imprest Register tracks replenishment & Sec 40A(3) >₹10k cash alert", () => {
  const reg = ae.evaluatePettyCashImprest({
    imprestLimitInr: 15000,
    vouchers: [
      { id: "1", type: "EXPENSE", category: "Courier", amountInr: 1200 },
      { id: "2", type: "EXPENSE", category: "Repairs", amountInr: 11500 },
      { id: "3", type: "TOPUP", amountInr: 2000 }
    ]
  });
  assert.equal(reg.totalSpentInr, 12700);
  assert.equal(reg.cashInHandInr, 4300);
  assert.equal(reg.replenishmentNeededInr, 10700);
  assert.equal(reg.sec40A3Alerts, 1);
  const csv = ae.buildPettyCashCsv(reg);
  assert.ok(csv.includes("ALERT (>10000 CASH)"));
});

await test("Phase 55A Statutory Compliance Calendar generates GST/TDS/PF/PT/Advance Tax deadlines & marks filed", () => {
  const cal = ae.buildStatutoryComplianceCalendar({
    monthStr: "2026-12", qrmpEnabled: false, hasPfEsic: true,
    filedIds: ["advtax_2026-12"], todayIso: "2027-01-05"
  });
  assert.equal(cal.totalCount, 6);
  assert.equal(cal.filedCount, 1);
  assert.ok(cal.items.some((i) => i.id === "tds281_2026-12" && i.dueDate === "2027-01-07" && i.status === "DUE_SOON"));
  assert.ok(cal.items.some((i) => i.id === "gstr1_2026-12" && i.dueDate === "2027-01-11"));
  const csv = ae.buildStatutoryCalendarCsv(cal);
  assert.ok(csv.includes("Challan 281") && csv.includes("FILED"));
});

await test("Phase 55C Year-End Books Closing Checklist calculates readiness %, critical pending & CA CSV", () => {
  const partial = ae.evaluateYearEndClosingChecklist({ fyLabel: "FY 2026-27", completedIds: ["ye_stock", "ye_gstr13b", "ye_tds"] });
  assert.equal(partial.totalCount, 12);
  assert.equal(partial.doneCount, 3);
  assert.equal(partial.completionPct, 25);
  assert.equal(partial.readiness, "CRITICAL_ITEMS_PENDING");

  const full = ae.evaluateYearEndClosingChecklist({ completedIds: ae.YEAR_END_CLOSING_ITEMS.map((x) => x.id) });
  assert.equal(full.completionPct, 100);
  assert.equal(full.readiness, "AUDIT_READY");
  const csv = ae.buildYearEndChecklistCsv(full);
  assert.ok(csv.includes("MCA Rule 3(1)") && csv.includes("DONE"));
});

console.log(`\nAccountsFlow QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
