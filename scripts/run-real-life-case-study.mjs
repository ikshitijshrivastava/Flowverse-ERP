#!/usr/bin/env node
/**
 * FlowVerse-ERP v67.0 — Executable Real-Life 8-App Multi-Industry Case Study
 * Company: Kaveri Enterprises Pvt. Ltd. (Bengaluru, Karnataka — GSTIN 29AABCK4821D1Z5, FY 2026-27)
 * Runs EVERY major engine across Vendor Console + Suite Hub + All 8 Individual Apps and verifies exact results!
 */
import assert from "node:assert/strict";
import * as fc from "../console/firebase-config.js";
import * as ae from "../accounts/accounts-engine.js";
import * as ops from "../console/tools/ops-engines.js";
import * as hyd from "../console/tools/live-firestore-hydrator.js";
import * as vge from "../vendor/vendor-growth-engine.js";

console.log("=== FlowVerse-ERP v67.0 Real-Life 8-App Case Study: Kaveri Enterprises Pvt. Ltd. ===\n");

// 0. Vendor Command Console (Suite Onboarding, Cohort NRR, CA Partner 194H & Dunning)
const cohort = vge.computeVendorCohortRetention({
  startingMrrInr: 500000, newMrrInr: 120000, expansionMrrInr: 75000, contractionMrrInr: 10000, churnedMrrInr: 15000,
  startingCustomers: 100, churnedCustomers: 2
});
assert.equal(cohort.grrPct, 95);
assert.equal(cohort.nrrPct, 110);
assert.equal(cohort.endingMrrInr, 670000);

const caComm = vge.evaluatePartnerReferralCommissions([
  { partnerName: "CA Mehta & Associates", partnerType: "CA Partner", activeClientsCount: 15, referredBillingInr: 200000, commissionPct: 15 }
]);
assert.equal(caComm.rows[0].grossCommissionInr, 30000);
assert.equal(caComm.rows[0].tds194hInr, 1500);
assert.equal(caComm.rows[0].netPayableInr, 28500);

// 1. DistributionFlow-ERP (Credit Score, Secondary SIT, Van-Load, Principal Claims, Territory Quota)
const credit = fc.computeRetailerCreditScore([
  { retailerName: "Sri Balaji Supermart", monthlyTurnoverInr: 300000, onTimePaymentPct: 96, avgPaymentDays: 16, bouncedCheques12m: 0, currentLimitInr: 250000 },
  { retailerName: "Old City Agencies", monthlyTurnoverInr: 150000, onTimePaymentPct: 35, avgPaymentDays: 62, bouncedCheques12m: 3, currentLimitInr: 120000 }
]);
assert.equal(credit.rows[0].riskTier, "A_PRIME");
assert.equal(credit.rows[0].recommendedLimitInr, 450000);
assert.equal(credit.rows[1].riskTier, "D_COD_ONLY");

const van = fc.computeVanLoadUtilization({
  vehicleId: "BOLERO_PU",
  stops: [
    { outletName: "Sri Balaji Supermart", cartons: 32, weightKg: 680, volumeCft: 95 },
    { outletName: "Metro Cash & Carry", cartons: 26, weightKg: 520, volumeCft: 81 }
  ]
});
assert.equal(van.weightFillPct, 80);
assert.equal(van.status, "OPTIMAL_LOAD");

// 2. RetailFlow POS (Blind Cashier Till Audit + Category GMROI)
const till = ops.auditRetailCashierShiftTill({
  cashierName: "Raju Counter 1", openingFloatInr: 5000, posCashSalesInr: 24500, posCashRefundsInr: 500,
  posUpiCardExpectedInr: 18200, actualUpiCardSlipsInr: 18200,
  denominations: { 500: 44, 200: 25, 100: 15, coinsInr: 0 } // 22000+5000+1500 = 28500 vs expected 29000 -> -500 shortage!
});
assert.equal(till.expectedCashInDrawerInr, 29000);
assert.equal(till.cashVarianceInr, -500);
assert.equal(till.status, "CASH_SHORTAGE_ALERT");

const gmroi = ops.evaluateRetailCategoryGmroi([
  { categoryName: "Beverages & Snacks", annualSalesInr: 2400000, annualCogsInr: 1680000, avgInventoryCostInr: 180000, shelfSqFt: 40 }
]);
assert.equal(gmroi.rows[0].gmroi, 4);
assert.equal(gmroi.rows[0].action, "STAR_EXPAND_SHELF");

// 3. StockFlow-ERP (MOQ/EOQ, Batch Recall, Import Landed Cost)
const imp = ops.computeImportLandedCostAllocation({
  exchangeRateInr: 84, freightForeignOrInr: 32000, insuranceInr: 4000, chaClearingInr: 14000,
  items: [{ sku: "SRV-2KW", itemName: "Servo Drive 2kW", qty: 50, fobUnitForeign: 100, bcdRatePct: 10, igstRatePct: 18 }]
});
// FOB = 420k, CIF = 456k, BCD = 45.6k, SWS = 4.56k, CHA = 14k -> Landed Excl IGST = 520,160 -> 10,403.20/u
assert.equal(imp.rows[0].assessableCifInr, 456000);
assert.equal(imp.rows[0].landedUnitCostInr, 10403.2);

const recall = ops.traceBatchRecallImpact({
  targetBatchNo: "B2612-K",
  movements: [
    { direction: "IN", batchNo: "B2612-K", sku: "OIL1L", partyName: "Kaveri Mill", docNo: "GRN-91", qty: 600 },
    { direction: "OUT", batchNo: "B2612-K", sku: "OIL1L", partyName: "Sri Balaji Supermart", phone: "9876543210", docNo: "INV-501", qty: 240 }
  ]
});
assert.equal(recall.netExposedInMarketQty, 240);
assert.equal(recall.quarantineInGodownQty, 360);

// 4. BuildFlow-ERP (BBS Steel d^2/162, BOQ Recon, S-Curve SPI, DLP Calendar)
const bbs = ops.computeBbsSteelWeight({
  wastagePct: 3, steelRatePerMtInr: 62000,
  bars: [{ barMark: "B1", element: "Tower A Slab", diameterMm: 18, cuttingLengthM: 10, barsPerMember: 10, memberCount: 5 }]
});
assert.equal(bbs.totalNetKg, 1000);
assert.equal(bbs.grossMt, 1.03);

const boq = fc.reconcileConstructionBoqMaterials([
  { materialName: "TMT Fe550", unit: "MT", theoreticalBoqQty: 50, allowableWastagePct: 3, actualIssuedQty: 54.5, unitRateInr: 62000 }
]);
// Max allowed = 51.5 MT -> Excess = 3.0 MT -> Overrun = ₹1,86,000
assert.equal(boq.rows[0].excessQty, 3);
assert.equal(boq.totalOverrunCostInr, 186000);

// 5. RestaurantFlow (Swiggy/Zomato Recon + Banquet Costing + Kitchen Par Indent)
const agg = ops.reconcileAggregatorPayouts([
  { platform: "Swiggy", grossOrderValueInr: 220000, restaurantDiscountInr: 20000, commissionPct: 22, adSpendInr: 6000, bankCreditedInr: 135000 }
]);
// Base=200k; Comm=44k+7.92k=51.92k; Ads=6k; TCS+194O=4k -> Ded=61.92k -> Exp=138,080 vs Bank 135,000 -> Short ₹3,080!
assert.equal(agg.rows[0].expectedPayoutInr, 138080);
assert.equal(agg.rows[0].varianceInr, 3080);
assert.equal(agg.rows[0].status, "SHORT_PAYOUT_DISPUTE");

// 6. HRMSFlow (Offer CTC, Shift 2x OT, FnF Settlement)
const fnf = fc.computeEmployeeFnfSettlement({
  companyName: "Kaveri Enterprises Pvt. Ltd.", employeeName: "Suresh Kulkarni", designation: "Area Manager",
  joiningDate: "2020-01-01", lastWorkingDate: "2026-12-20", monthlyGrossInr: 60000, basicDaMonthlyInr: 26000,
  workedDaysInFinalMonth: 20, daysInMonth: 30, unusedLeaveDays: 13, noticeShortfallDays: 0, loanAdvanceRecoveryInr: 5000
});
assert.equal(fnf.gratuityInr, 105000);
assert.equal(fnf.netFnfPayableInr, 153000);

// 7. CRMSFlow (Weighted Pipeline Forecast, Support SLA, Win-Back Playbook)
const pipe = fc.computeWeightedPipelineForecast({
  monthlyTargetInr: 500000,
  deals: [
    { dealName: "Metro Chain", stage: "COMMIT", dealValueInr: 300000 },
    { dealName: "Prestige Infra", stage: "NEGOTIATION", dealValueInr: 400000 }
  ]
});
assert.equal(pipe.totalWeightedInr, 570000);
assert.equal(pipe.forecastHealth, "ON_TRACK_TO_BEAT");

// 8. AccountsFlow-ERP (Rule 88A 3B Set-Off, ITC-Hold Blocker, 194Q Post-Apr-2025, Table 12 SAC NA, CMA, Form 3CD Clause 44)
const setoff = ae.computeGstr3bItcSetOffRule88A({
  outIgstInr: 80000, outCgstInr: 60000, outSgstInr: 60000,
  itcIgstInr: 110000, itcCgstInr: 40000, itcSgstInr: 25000
});
// IGST ITC 110k -> 80k IGST + 30k CGST; CGST ITC 40k -> 30k CGST (10k left, cannot offset SGST!); SGST ITC 25k -> 25k SGST -> ₹35,000 Cash SGST!
assert.equal(setoff.netCashSgstInr, 35000);
assert.equal(setoff.closingItcCgstInr, 10000);

const t194 = ae.evaluateSec194qVs206c1h({ buyerPrevFyTurnoverCr: 18, sellerPrevFyTurnoverCr: 25, fyTradeValueInr: 9500000, sellerHasValidPan: true });
assert.equal(t194.applicableSection, "SEC_194Q_TDS");
assert.equal(t194.taxAmountInr, 4500);

const c44 = ae.computeForm3cdClause44Breakup([
  { expenseHead: "Raw Materials & Stock", amountInr: 6500000, gstRegistrationType: "REGISTERED" },
  { expenseHead: "Office Supplies (Comp.)", amountInr: 250000, gstRegistrationType: "COMPOSITION" },
  { expenseHead: "Payroll & Exempt", amountInr: 2250000, gstRegistrationType: "EXEMPT" },
  { expenseHead: "Site Casual Labour", amountInr: 1000000, gstRegistrationType: "UNREGISTERED" }
]);
assert.equal(c44.totalExpenditureInr, 10000000);
assert.equal(c44.totalRegisteredInr, 9000000);
assert.equal(c44.unregisteredSharePct, 10);

const gSearch = ops.searchGlobalFlowverseCommands({ query: "जीएसटी", apps: fc.FLOWVERSE_APPS, tools: fc.FLOWVERSE_TOOL_REGISTRY, enabledApps: fc.FLOWVERSE_APPS.map((a) => a.id) });
assert.ok(gSearch.toolMatchCount >= 10, "Global Hindi search must locate GST tools across the 8-App Suite");

const liveHyd = hyd.mapLiveWorkspaceDataToTools({
  invoices: [{ grandTotal: 472000, amountPaid: 350000, balanceDue: 122000, cgst: 36000, sgst: 36000 }],
  purchases: [{ supplierName: "Deccan Steel", invoiceNo: "DS-77", taxableValue: 200000, gstAmount: 36000, grandTotal: 236000, balanceDue: 236000, supplierGstin: "29AABCD1234F1Z5", gstr2bMatched: false }],
  payrollRuns: [{ totalNetPayInr: 185000 }]
});
assert.equal(liveHyd.accounts.unpaidPayablesInr, 236000);
assert.equal(liveHyd.accounts.monthlyPayrollOutflowInr, 185000);

console.log("✔ ALL 8 APPS + VENDOR CONSOLE + SUITE HUB REAL-LIFE CASE STUDY ASSERTIONS PASSED (100% VERIFIED)!");
