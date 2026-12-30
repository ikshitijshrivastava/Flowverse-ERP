#!/usr/bin/env node
/**
 * FlowVerse-ERP Lazy Ops Engines Automated QA Suite (v66.1.0 — Track T1 + Phases 69 & 70)
 * Validates console/tools/ops-engines.js pure deterministic logic in Node!
 */
import assert from "node:assert/strict";
import * as ops from "../console/tools/ops-engines.js";
import * as hyd from "../console/tools/live-firestore-hydrator.js";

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

console.log("=== FlowVerse v66.1 Lazy Ops Engines Automated QA Suite ===");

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

await test("Phase 72A Customer Win-Back Playbook tiers 60d/90d/180d dormant buyers & builds WA script", () => {
  const res = ops.evaluateCustomerWinBackPlaybook([
    { customerName: "VIP Old", phone: "9876543210", daysSinceLastOrder: 200, avgOrderValueInr: 40000, historicalAnnualInr: 300000 },
    { customerName: "Mid Idle", daysSinceLastOrder: 110, avgOrderValueInr: 20000, historicalAnnualInr: 120000 },
    { customerName: "Active Buyer", daysSinceLastOrder: 10, avgOrderValueInr: 50000, historicalAnnualInr: 500000 }
  ], 50);
  assert.equal(res.dormantCount, 2, "Active buyer <45d excluded");
  assert.equal(res.vipWinBackCount, 1);
  assert.equal(res.rows[0].offerDiscPct, 15);
  assert.ok(ops.buildWinBackWhatsAppText({ companyName: "Apex", row: res.rows[0] }).includes("15% OFF"));
  assert.ok(ops.buildWinBackCsv(res).includes("VIP_WINBACK_180D"));
});

await test("Phase 72B Retail Category GMROI & Shelf-Productivity flags Stars vs Cash Traps cleanly", () => {
  const res = ops.evaluateRetailCategoryGmroi([
    { categoryName: "Snacks", annualSalesInr: 1000000, annualCogsInr: 600000, avgInventoryCostInr: 100000, shelfSqFt: 20 },
    { categoryName: "Slow", annualSalesInr: 400000, annualCogsInr: 300000, avgInventoryCostInr: 100000, shelfSqFt: 50 }
  ]);
  // Snacks GM=400k -> GMROI=4.0 -> STAR; Slow GM=100k -> GMROI=1.0 -> CASH_TRAP
  assert.equal(res.rows[0].gmroi, 4);
  assert.equal(res.rows[0].action, "STAR_EXPAND_SHELF");
  assert.equal(res.rows[1].action, "CASH_TRAP_REDUCE_STOCK");
  assert.equal(res.expandCount, 1);
  assert.equal(res.cashTrapCount, 1);
});

await test("Phase 72C Territory Quota Attainment & Tiered Incentive Simulator computes 0%/1%/2%/3% slabs", () => {
  const res = ops.simulateTerritoryQuotaIncentive([
    { repName: "Star", territory: "South", quotaInr: 1000000, actualSalesInr: 1200000 },   // 120% -> 3% = 36,000
    { repName: "Miss", territory: "North", quotaInr: 1000000, actualSalesInr: 700000 }     // 70% -> 0% = 0
  ]);
  assert.equal(res.rows[0].incentiveInr, 36000);
  assert.equal(res.rows[1].incentiveInr, 0);
  assert.equal(res.superAchieverCount, 1);
  assert.ok(ops.buildTerritoryIncentiveCsv(res).includes("SUPER_ACCELERATOR_3PCT"));
});

await test("Phase 73A Construction DLP & Retention Calendar flags Release Ready vs Open Snag Hold", () => {
  const res = ops.evaluateConstructionDlpCalendar([
    { projectName: "Clean Tower", completionDate: "2025-11-01", dlpMonths: 12, retentionHeldInr: 400000, bgHeldInr: 100000, openSnagsCount: 0 },
    { projectName: "Snag Mall", completionDate: "2025-11-01", dlpMonths: 12, retentionHeldInr: 300000, bgHeldInr: 0, openSnagsCount: 2 }
  ], "2026-12-30");
  assert.equal(res.releaseReadyInr, 500000);
  assert.ok(res.rows.some((r) => r.stage === "RELEASE_READY_CLAIM_NOW"));
  assert.ok(res.rows.some((r) => r.stage === "HOLD_CLOSE_SNAGS_FIRST"));
  assert.ok(ops.buildDlpCalendarCsv(res).includes("RELEASE_READY_CLAIM_NOW"));
});

await test("Phase 73B Banquet / Catering Event Costing calculates net profit, GST & balance due", () => {
  const ev = ops.computeBanquetCateringEvent({
    eventName: "Wedding", guestCount: 200, quotedRatePerPaxInr: 1000, foodCostPerPaxInr: 400,
    decorVenueOverheadInr: 30000, staffServiceCostInr: 10000, gstRatePct: 5, advanceReceivedInr: 110000
  });
  // Sub = 200k, GST = 10k, Grand = 210k; Cost = 80k+30k+10k = 120k -> Profit = 80k (40%); Bal = 100k; Adv = 52.4%
  assert.equal(ev.grandTotalBillableInr, 210000);
  assert.equal(ev.netProfitInr, 80000);
  assert.equal(ev.profitMarginPct, 40);
  assert.equal(ev.balanceDueInr, 100000);
  assert.equal(ev.depositStatus, "DEPOSIT_SECURED");
  assert.ok(ops.buildBanquetEventCsv(ev).includes("210000.00"));
});

await test("Phase 73C Recruitment Offer-Letter, CTC Breakup & Probation Tracker prints Offer HTML", () => {
  const off = ops.buildOfferLetterCtcAndProbation({
    companyName: "Apex Dist", candidateName: "Ananya", designation: "Executive",
    annualCtcInr: 600000, joiningDate: "2027-01-15", probationMonths: 6, pfCappedAt1800: true
  });
  assert.equal(off.basicAnnualInr, 240000);
  assert.equal(off.hraAnnualInr, 120000);
  assert.equal(off.employerPfAnnualInr, 21600);
  assert.ok(off.estMonthlyInHandInr > 40000);
  assert.ok(ops.buildOfferLetterPrintableHtml(off).includes("OFFER OF EMPLOYMENT &amp; CTC ANNEXURE"));
});

await test("Phase 75C Import Landed-Cost Allocator computes Assessable CIF, BCD, 10% SWS, IGST ITC & Unit Cost", () => {
  const res = ops.computeImportLandedCostAllocation({
    exchangeRateInr: 80, freightForeignOrInr: 20000, insuranceInr: 0, chaClearingInr: 10000,
    items: [{ sku: "M1", itemName: "Motor", qty: 100, fobUnitForeign: 10, bcdRatePct: 10, igstRatePct: 18 }]
  });
  // FOB = 100*10*80 = 80k; CIF = 80k+20k = 100k; BCD = 10k; SWS = 1k; CHA = 10k -> Landed Excl IGST = 121k -> 1210/u; IGST = 18% of 111k = 19,980
  assert.equal(res.rows[0].assessableCifInr, 100000);
  assert.equal(res.rows[0].bcdInr, 10000);
  assert.equal(res.rows[0].swsInr, 1000);
  assert.equal(res.rows[0].importIgstInr, 19980);
  assert.equal(res.rows[0].landedUnitCostInr, 1210);
  assert.ok(ops.buildImportLandedCostCsv(res).includes("1210.00"));
});

await test("Phase 76A Unified Cross-App Global Command Search expands Hindi synonyms across Apps & Tools", () => {
  const res = ops.searchGlobalFlowverseCommands({
    query: "जीएसटी",
    apps: [{ id: "accounts", name: "AccountsFlow-ERP", badge: "GST & TDS", path: "/accounts/" }],
    tools: [{ panelId: "panel-gstr3b-setoff-88a", title: "GSTR-3B Rule 88A", ownerApp: "accounts", requiredApps: ["accounts"] }],
    enabledApps: ["accounts"]
  });
  assert.equal(res.appMatchCount, 1);
  assert.equal(res.toolMatchCount, 1);
  assert.equal(res.tools[0].unlocked, true);
});

await test("Phase 76B Role-Specific Executive Briefing Presets builds Owner 9 PM, CA Weekly & Branch Ops WA scripts", () => {
  const own = ops.buildExecutiveBriefingPreset({ presetKey: "OWNER_9PM", companyName: "Apex", todaySalesInr: 200000, cashUpiCollectedInr: 150000 });
  const ca = ops.buildExecutiveBriefingPreset({ presetKey: "CA_WEEKLY", companyName: "Apex", pendingGstTdsInr: 50000 });
  assert.ok(own.whatsappText.includes("Owner 9 PM") && own.whatsappText.includes("2,00,000"));
  assert.ok(ca.whatsappText.includes("CA Weekly") && ca.whatsappText.includes("Form 3CD Clause 44"));
});

await test("Phase 76C One-Tap Guided Demo Sandbox Tour Pack covers all 8 integrated apps", () => {
  const all8 = ops.buildGuidedDemoTourPack({ selectedAppId: "all" });
  assert.equal(all8.trackCount, 10);
  assert.ok(all8.totalMinutes >= 15);
  const accOnly = ops.buildGuidedDemoTourPack({ selectedAppId: "accounts" });
  assert.equal(accOnly.trackCount, 1);
});

await test("Track T3 Live Firestore Hydrator maps authorized Invoices, Purchases, Stock, Payroll & CRM into AccountsFlow & Hub", () => {
  const mapped = hyd.mapLiveWorkspaceDataToTools({
    invoices: [{ grandTotal: 118000, amountPaid: 80000, balanceDue: 38000, cgst: 9000, sgst: 9000 }],
    purchases: [{ supplierName: "Bharat Steel", phone: "9876543210", invoiceNo: "BS-1", taxableValue: 50000, gstAmount: 9000, cgst: 4500, sgst: 4500, grandTotal: 59000, supplierGstin: "29AABCB1234F1Z5", gstr2bMatched: false }],
    stockItems: [{ sku: "S1", name: "Oil 1L", currentStock: 5, reorderLevel: 20, purchasePrice: 140 }],
    employees: [{ name: "Ramesh", basicSalary: 22000, yearsOfService: 6, leaveBalance: 14 }],
    payrollRuns: [{ totalNetPayInr: 45000 }],
    crmLeads: [{ companyName: "Metro Chain", ownerName: "Arjun", stage: "COMMIT", dealValueInr: 200000 }],
    crmTickets: [{ ticketNo: "TK-9", customerName: "Apex", priority: "HIGH", elapsedHours: 12, status: "OPEN" }]
  });
  assert.equal(mapped.totalDocsPulled, 7);
  assert.equal(mapped.accounts.monthlyInflowInr, 118000);
  assert.equal(mapped.accounts.monthlyOutflowInr, 104000);
  assert.equal(mapped.accounts.outCgstInr, 9000);
  assert.equal(mapped.accounts.itcCgstInr, 4500);
  assert.ok(mapped.accounts.itcHoldText.includes("Bharat Steel"));
  assert.ok(mapped.accounts.clause44Text.includes("Employee Payroll"));
  assert.equal(mapped.hub.lowStockSkuCount, 1);
  assert.equal(mapped.hub.openSupportTickets, 1);
  assert.ok(mapped.hub.eoqText.includes("S1") && mapped.hub.pipelineText.includes("Metro Chain"));
});

await test("Track T3 Live Firestore Hydrator safely handles empty/offline workspaces without throwing", async () => {
  const empty = await hyd.fetchLiveWorkspaceSnapshot({ db: null, workspaceUid: "local" });
  assert.equal(empty.totalDocsPulled, 0);
  assert.equal(empty.accounts.monthlyInflowInr, 0);
});

console.log(`\nLazy Ops QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
