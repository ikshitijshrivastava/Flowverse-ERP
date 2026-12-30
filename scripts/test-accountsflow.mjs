#!/usr/bin/env node
/**
 * AccountsFlow-ERP Automated Pure Engine QA Suite (v64.0.0)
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

console.log("=== AccountsFlow-ERP v64.0 Automated Engine QA Suite ===");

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

await test("Phase 56A CA Audit Working-Paper Binder validates Trial Balance equality, Suspense flag & printable HTML", () => {
  const rows = ae.parseTrialBalanceLines([
    "Ledger, Group, Debit, Credit",
    "Cash & Bank, Assets, 500000, 0",
    "Suspense Account, Misc, 10000, 0",
    "Capital, Equity, 0, 510000"
  ].join("\n"));
  const b = ae.buildCaAuditWorkingPaperBinder({ companyName: "Apex Dist", trialBalanceRows: rows, mcaEditLogCount: 15, tdsPendingInr: 2000 });
  assert.equal(b.isBalanced, true);
  assert.equal(b.totalDebitInr, 510000);
  assert.equal(b.totalCreditInr, 510000);
  assert.ok(b.scrutinyFlags.some((f) => f.includes("Suspense")));
  assert.ok(b.scrutinyFlags.some((f) => f.includes("TDS")));
  assert.ok(ae.buildCaAuditBinderPrintableHtml(b).includes("CA AUDIT WORKING-PAPER BINDER"));
  assert.ok(ae.buildCaAuditBinderCsv(b).includes("510000.00"));
});

await test("Phase 56B Bank Cheque-Printing & Payment Advice converts Indian Rupees in words (Lakhs/Crores)", () => {
  assert.equal(ae.numberToIndianRupeesWords(147000), "Rupees One Lakh Forty Seven Thousand Only");
  assert.equal(ae.numberToIndianRupeesWords(10250050.5), "Rupees One Crore Two Lakh Fifty Thousand Fifty and Fifty Paise Only");
  const adv = ae.buildBankChequeAndAdvice({
    payerCompany: "Apex Dist", payeeName: "Bharat Steel", bankName: "HDFC Bank",
    chequeNo: "402910", chequeDate: "2026-12-29", amountInr: 147000, tdsDeductedInr: 3000, invoiceRef: "INV-884"
  });
  assert.equal(adv.grossSettledInr, 150000);
  assert.equal(adv.chequeDateDigits, "29122026");
  assert.ok(ae.buildChequeAdvicePrintableHtml(adv).includes("A/C PAYEE ONLY"));
  assert.ok(ae.buildPaymentAdviceWhatsAppText(adv).includes("402910"));
});

await test("Phase 56C MSME Udyam / 43B(h) Vendor Tracker enforces Micro/Small 15d/45d limit & excludes Medium", () => {
  assert.equal(ae.isValidUdyamNumber("UDYAM-KA-03-0041291"), true);
  assert.equal(ae.isValidUdyamNumber("BAD-UDYAM"), false);
  const ev = ae.evaluateMsmeUdyamVendorTracker([
    { id: "1", vendorName: "Micro Box", msmeTier: "MICRO", udyamNo: "UDYAM-KA-03-0041291", unpaidAmountInr: 50000, oldestBillDate: "2026-11-01", hasWrittenAgreement: true },
    { id: "2", vendorName: "Medium Plastics", msmeTier: "MEDIUM", udyamNo: "UDYAM-GJ-01-0011223", unpaidAmountInr: 90000, oldestBillDate: "2026-10-01", hasWrittenAgreement: false },
    { id: "3", vendorName: "Pending Vendor", msmeTier: "DECLARATION_PENDING", udyamNo: "", unpaidAmountInr: 20000, oldestBillDate: "2026-12-20" }
  ], "2026-12-29");
  assert.equal(ev.microSmallCount, 1);
  assert.equal(ev.sec43bhOverdueCount, 1);
  assert.equal(ev.sec43bhExposureInr, 50000, "Only Micro/Small overdue counts toward 43B(h) exposure, NOT Medium!");
  assert.equal(ev.declarationMissingCount, 1);
  assert.ok(ae.buildMsmeUdyamCsv(ev).includes("SEC_43BH_OVERDUE"));
});

await test("Phase 59A GSTR-3B Rule 88A ITC Set-Off exhausts IGST first & never cross-sets CGST<->SGST", () => {
  const res = ae.computeGstr3bItcSetOffRule88A({
    outIgstInr: 40000, outCgstInr: 30000, outSgstInr: 30000,
    itcIgstInr: 55000, itcCgstInr: 20000, itcSgstInr: 10000
  });
  // IGST ITC 55k -> 40k IGST + 15k CGST (0 left). Remaining: CGST out 15k, SGST out 30k.
  // CGST ITC 20k -> 15k CGST (5k CGST ITC left, CANNOT pay SGST!). SGST ITC 10k -> 10k SGST (20k cash SGST payable!).
  assert.equal(res.allocation.igstToIgst, 40000);
  assert.equal(res.allocation.igstToCgst, 15000);
  assert.equal(res.allocation.cgstToCgst, 15000);
  assert.equal(res.netCashIgstInr, 0);
  assert.equal(res.netCashCgstInr, 0);
  assert.equal(res.netCashSgstInr, 20000);
  assert.equal(res.closingItcCgstInr, 5000);
  assert.ok(ae.buildGstr3bSetOffCsv(res).includes("TOTAL NET CASH PAYABLE"));
});

await test("Phase 59B Advance-Tax Estimator computes 15%/45%/75%/100% slabs & Sec 208 exemption", () => {
  const est = ae.computeAdvanceTaxEstimate({
    estimatedTaxableProfitInr: 1000000, effectiveTaxRatePct: 25, tdsTcsCreditsInr: 50000, advanceTaxPaidInr: 90000
  });
  // Gross=250k, Net=200k. Q1=30k(0 shortfall), Q2=90k(0 shortfall), Q3=150k(60k shortfall), Q4=200k(110k shortfall)
  assert.equal(est.netAnnualTaxPayableInr, 200000);
  assert.equal(est.installments[0].shortfallInr, 0);
  assert.equal(est.installments[1].shortfallInr, 0);
  assert.equal(est.installments[2].shortfallInr, 60000);
  assert.equal(est.installments[3].shortfallInr, 110000);
  assert.equal(est.sec234bRisk, true);
  assert.ok(ae.buildAdvanceTaxCsv(est).includes("Q3 (Dec 15)"));
});

await test("Phase 59C BG / LC Expiry Register tracks expiring <=30d, expired FD release & margin blocked", () => {
  const ev = ae.evaluateBgLcExpiryRegister([
    { id: "1", type: "BG", referenceNo: "BG-1", amountInr: 1000000, marginPct: 25, expiryDate: "2027-01-15", claimExpiryDate: "2027-02-15" },
    { id: "2", type: "LC", referenceNo: "LC-2", amountInr: 400000, marginPct: 20, expiryDate: "2026-11-01", claimExpiryDate: "2026-11-30" }
  ], "2026-12-29");
  assert.equal(ev.expiring30dCount, 1);
  assert.equal(ev.expiredCount, 1);
  assert.equal(ev.activeExposureInr, 1000000);
  assert.equal(ev.totalMarginBlockedInr, 330000);
  assert.ok(ae.buildBgLcRegisterCsv(ev).includes("EXPIRED_RELEASE_FD"));
});

await test("Phase 62A RCM Self-Invoice Generator computes GTA 5% intra-state & Import 18% IGST + printable HTML", () => {
  const gta = ae.computeRcmSelfInvoice({
    recipientCompany: "Apex Dist", recipientStateCode: "29", supplierName: "Ganesh GTA", supplierStateCode: "29",
    categoryKey: "GTA_5", taxableValueInr: 40000, invoiceDate: "2026-12-29"
  });
  assert.equal(gta.isInterState, false);
  assert.equal(gta.cgstInr, 1000);
  assert.equal(gta.sgstInr, 1000);
  assert.equal(gta.cashPayableGstr3bInr, 2000);
  assert.equal(gta.itcClaimableInr, 2000);
  assert.ok(ae.buildRcmSelfInvoicePrintableHtml(gta).includes("SEC 31(3)(f)"));

  const imp = ae.computeRcmSelfInvoice({ categoryKey: "IMPORT_18", taxableValueInr: 100000 });
  assert.equal(imp.isInterState, true);
  assert.equal(imp.igstInr, 18000);
  assert.ok(ae.buildRcmLedgerCsv([gta, imp]).includes("GTA_5"));
});

await test("Phase 62B Multi-Bank Consolidated Cash-Position & Sweep Dashboard calculates liquidity & idle sweep", () => {
  const res = ae.evaluateMultiBankCashPosition([
    { bankName: "HDFC", accountType: "CURRENT", balanceInr: 600000, minBufferInr: 150000 },
    { bankName: "SBI OD", accountType: "OD_CC", balanceInr: -200000, odLimitInr: 1000000 },
    { bankName: "ICICI FD", accountType: "FD_SWEEP", balanceInr: 400000 }
  ], 100000, 7);
  assert.equal(res.totalCurrentCashInr, 600000);
  assert.equal(res.totalOdDrawnInr, 200000);
  assert.equal(res.totalFdBalanceInr, 400000);
  assert.equal(res.netLiquidPositionInr, 400000);
  assert.equal(res.totalTreasuryInr, 800000);
  assert.equal(res.totalSweepableInr, 450000);
  assert.ok(ae.buildMultiBankCashCsv(res).includes("CONSOLIDATED"));
});

await test("Phase 62C Vendor Balance-Confirmation Statement computes Closing Payable + PDF HTML & WA text", () => {
  const conf = ae.buildVendorBalanceConfirmation({
    companyName: "Apex Dist", vendorName: "Deccan Supply", asOfDate: "2026-12-29",
    openingPayableInr: 100000, periodBillsInr: 300000, periodPaymentsInr: 250000, debitNotesTdsInr: 15000
  });
  assert.equal(conf.closingPayableInr, 135000);
  assert.equal(conf.balanceDirection, "CREDIT_PAYABLE_TO_VENDOR");
  assert.ok(ae.buildVendorConfirmationPrintableHtml(conf).includes("STATEMENT OF BALANCE CONFIRMATION"));
  assert.ok(ae.buildVendorConfirmationWhatsAppText(conf).includes("CONFIRMED"));
});

await test("Phase 65A Vendor ITC-Hold Payment Blocker holds unreflected GSTR-2B GST & generates WA notice", () => {
  const res = ae.evaluateVendorItcHoldBlocker([
    { vendorName: "NoFile Co", vendorPhone: "9876543210", invoiceNo: "I-1", taxableInr: 100000, booksGstInr: 18000, gstr2bGstInr: 0 },
    { vendorName: "Clean Co", invoiceNo: "I-2", taxableInr: 50000, booksGstInr: 9000, gstr2bGstInr: 9000 }
  ]);
  assert.equal(res.blockedCount, 1);
  assert.equal(res.totalSafeReleaseInr, 159000);
  assert.equal(res.totalGstHeldInr, 18000);
  assert.ok(ae.buildItcHoldWhatsAppText({ companyName: "Apex", row: res.rows[0] }).includes("Sec 16(2)(aa)"));
  assert.ok(ae.buildItcHoldBlockerCsv(res).includes("HOLD_FULL_GST_NOT_IN_2B"));
});

await test("Phase 65B Branch-Wise Cost-Center P&L allocates exact HO overhead & ranks net branch profit", () => {
  const res = ae.computeBranchCostCenterPnl({
    hoOverheadInr: 100000, allocationBasis: "REVENUE",
    branches: [
      { branchName: "HQ", revenueInr: 600000, directCogsInr: 360000, directOpexInr: 80000, headcount: 6 },
      { branchName: "Depot", revenueInr: 400000, directCogsInr: 280000, directOpexInr: 90000, headcount: 4 }
    ]
  });
  // HQ gets 60k HO -> 600-360-80-60 = 100k; Depot gets 40k HO -> 400-280-90-40 = -10k
  assert.equal(res.rows[0].branchName, "HQ");
  assert.equal(res.rows[0].netProfitInr, 100000);
  assert.equal(res.rows[1].netProfitInr, -10000);
  assert.equal(res.lossMakingCount, 1);
  assert.ok(ae.buildBranchCostCenterCsv(res).includes("LOSS_MAKING"));
});

await test("Phase 65C Partner Capital & Drawings Ledger enforces Income Tax Sec 40(b) 12% interest cap", () => {
  const res = ae.computePartnerCapitalLedger({
    firmNetProfitBeforeInterestInr: 500000, deedInterestRatePct: 15,
    partners: [
      { partnerName: "A", openingCapitalInr: 1000000, capitalIntroducedInr: 0, drawingsInr: 100000, profitSharePct: 50 },
      { partnerName: "B", openingCapitalInr: 1000000, capitalIntroducedInr: 0, drawingsInr: 100000, profitSharePct: 50 }
    ]
  });
  assert.equal(res.sec40bCapExceeded, true);
  assert.equal(res.sec40bAllowedRatePct, 12);
  // Basis = 1,000,000 - 50,000 = 950,000 each -> 12% = 114,000 each; total int = 228,000; dist = 272,000 -> 136,000 each
  assert.equal(res.rows[0].allowedInterestInr, 114000);
  assert.equal(res.rows[0].profitShareInr, 136000);
  assert.equal(res.rows[0].closingCapitalInr, 1150000);
  assert.ok(ae.buildPartnerCapitalCsv(res).includes("1150000.00"));
});

await test("Phase 68A GSTR-1 Table 12 HSN Validator enforces 4/6-digit AATO rules & Table 12A/12B split", () => {
  const res = ae.validateGstr1Table12Hsn({
    aatoAbove5Cr: true,
    lines: [
      { supplyType: "B2B", hsnCode: "721420", uqc: "MTS", qty: 10, taxableInr: 600000, igstInr: 0, cgstInr: 54000, sgstInr: 54000 },
      { supplyType: "B2C", hsnCode: "2523", uqc: "BAG", qty: 100, taxableInr: 40000, igstInr: 0, cgstInr: 5600, sgstInr: 5600 }
    ]
  });
  assert.equal(res.minRequiredDigits, 6);
  assert.equal(res.invalidCount, 1, "4-digit HSN must fail when AATO > ₹5 Cr");
  assert.equal(res.b2bTaxableInr, 600000);
  assert.equal(res.b2cTaxableInr, 40000);
  assert.ok(ae.buildGstr1Table12Csv(res).includes("Table 12A (B2B)"));
});

await test("Phase 68B Inter-Branch Contra Recon catches In-Transit & Amount Mismatch transfers", () => {
  const res = ae.reconcileInterBranchContras([
    { refNo: "T1", side: "SENDER", fromBranch: "HO", toBranch: "B1", amountInr: 100000 },
    { refNo: "T1", side: "RECEIVER", fromBranch: "HO", toBranch: "B1", amountInr: 100000 },
    { refNo: "T2", side: "SENDER", fromBranch: "HO", toBranch: "B2", amountInr: 50000 },
    { refNo: "T3", side: "SENDER", fromBranch: "B1", toBranch: "HO", amountInr: 40000 },
    { refNo: "T3", side: "RECEIVER", fromBranch: "B1", toBranch: "HO", amountInr: 38000 }
  ]);
  assert.equal(res.matchedCount, 1);
  assert.equal(res.inTransitCount, 1);
  assert.equal(res.mismatchCount, 1);
  assert.equal(res.netUnreconciledInr, 52000);
  assert.ok(ae.buildInterBranchContraCsv(res).includes("IN_TRANSIT_UNBOOKED_BY_RECEIVER"));
});

await test("Phase 68C Sec 194Q vs 206C(1H) reflects Finance Act 2025 (206C(1H) removed Apr 2025) & supports historical FY <= 2024-25 audits", () => {
  const cur194q = ae.evaluateSec194qVs206c1h({ buyerPrevFyTurnoverCr: 15, sellerPrevFyTurnoverCr: 20, fyTradeValueInr: 8000000, sellerHasValidPan: true });
  assert.equal(cur194q.applicableSection, "SEC_194Q_TDS");
  assert.equal(cur194q.taxableExcessInr, 3000000);
  assert.equal(cur194q.taxAmountInr, 3000, "0.1% of 30L = 3,000");

  const curSellerOnly = ae.evaluateSec194qVs206c1h({ buyerPrevFyTurnoverCr: 6, sellerPrevFyTurnoverCr: 15, fyTradeValueInr: 7000000, sellerHasValidPan: true });
  assert.equal(curSellerOnly.applicableSection, "SEC_206C1H_ABOLISHED_APR2025");
  assert.equal(curSellerOnly.taxAmountInr, 0, "Sec 206C(1H) TCS is 0 from 01-Apr-2025");

  const histTcs = ae.evaluateSec194qVs206c1h({ buyerPrevFyTurnoverCr: 6, sellerPrevFyTurnoverCr: 15, fyTradeValueInr: 7000000, sellerHasValidPan: true, fyRegime: "PRE_APR_2025_AUDIT" });
  assert.equal(histTcs.applicableSection, "SEC_206C1H_TCS");
  assert.equal(histTcs.taxAmountInr, 2000);
});

await test("Phase 71A AS 11 Multi-Currency Forex Revaluation computes receivable gain & payable loss cleanly", () => {
  const res = ae.evaluateForexAs11Revaluation({
    asOfDate: "2026-12-31",
    items: [
      { invoiceNo: "E1", partyName: "US Buyer", type: "RECEIVABLE", currency: "USD", foreignAmount: 10000, bookingRate: 83, closingRate: 84.5 },
      { invoiceNo: "I1", partyName: "EU Vendor", type: "PAYABLE", currency: "EUR", foreignAmount: 5000, bookingRate: 90, closingRate: 91 }
    ]
  });
  // Recv gain = 10000 * 1.5 = +15,000; Payable loss = 5000 * (90 - 91) = -5,000 -> Net = +10,000
  assert.equal(res.totalUnrealizedGainInr, 15000);
  assert.equal(res.totalUnrealizedLossInr, 5000);
  assert.equal(res.netForexImpactInr, 10000);
  assert.equal(res.pnlDirection, "NET_FOREX_GAIN_CR_PNL");
  assert.ok(ae.buildForexRevalCsv(res).includes("10000.00"));
});

await test("Phase 71B AS 3 Indirect Cash-Flow Statement reconciles Operating + Investing + Financing to Closing Cash", () => {
  const cf = ae.buildIndirectCashFlowStatement({
    openingCashBankInr: 400000, netProfitBeforeTaxInr: 1000000, depreciationNonCashInr: 200000,
    incomeTaxPaidInr: 250000, changeReceivablesInr: 100000, changeInventoryInr: 50000, changePayablesInr: 100000,
    capexPurchaseInr: 300000, loansRaisedInr: 100000, loansRepaidInr: 200000, actualClosingCashBankInr: 900000
  });
  // Op = (1000+200) + (-100-50+100) - 250 = 900k; Inv = -300k; Fin = -100k; Net = +500k -> Closing = 400+500 = 900k
  assert.equal(cf.cashFromOperatingInr, 900000);
  assert.equal(cf.cashFromInvestingInr, -300000);
  assert.equal(cf.cashFromFinancingInr, -100000);
  assert.equal(cf.computedClosingCashInr, 900000);
  assert.equal(cf.reconciled, true);
  assert.ok(ae.buildIndirectCashFlowCsv(cf).includes("900000.00"));
});

await test("Phase 71C Bank CMA Working-Capital Pack computes Tandon MPBF, Current Ratio, DSCR & TOL/TNW", () => {
  const cma = ae.evaluateBankCmaWorkingCapital({
    annualTurnoverInr: 40000000, patInr: 2000000, depreciationInr: 400000, annualInterestInr: 600000,
    annualPrincipalRepaymentInr: 1000000, currentAssetsInr: 10000000, otherCurrentLiabilitiesInr: 2500000,
    existingBankWcInr: 4000000, totalOutsideLiabilitiesInr: 9000000, tangibleNetWorthInr: 5000000
  });
  // MPBF = 0.75*10M - 2.5M = 5M; CR = 10/6.5 = 1.54; DSCR = 3M/1.6M = 1.88; TOL/TNW = 9/5 = 1.8
  assert.equal(cma.mpbfMethod2Inr, 5000000);
  assert.equal(cma.currentRatio, 1.54);
  assert.equal(cma.dscr, 1.88);
  assert.equal(cma.tolToTnw, 1.8);
  assert.equal(cma.bankabilityStatus, "BANK_READY_STRONG");
  assert.ok(ae.buildBankCmaCsv(cma).includes("BANK_READY_STRONG"));
});

await test("Phase 75A Form 3CD Clause 44 splits expenditure into Exempt, Composition, Registered & Unregistered", () => {
  const res = ae.computeForm3cdClause44Breakup([
    { expenseHead: "Freight", amountInr: 400000, gstRegistrationType: "REGISTERED" },
    { expenseHead: "Pantry", amountInr: 100000, gstRegistrationType: "COMPOSITION" },
    { expenseHead: "Agri", amountInr: 200000, gstRegistrationType: "EXEMPT" },
    { expenseHead: "Labour", amountInr: 300000, gstRegistrationType: "UNREGISTERED" }
  ]);
  assert.equal(res.totalExpenditureInr, 1000000);
  assert.equal(res.totalRegisteredInr, 700000);
  assert.equal(res.unregisteredEntityInr, 300000);
  assert.equal(res.unregisteredSharePct, 30);
  assert.equal(res.reconciled, true);
  assert.ok(ae.buildForm3cdClause44Csv(res).includes("FORM 3CD CLAUSE 44"));
});

await test("Phase 75B Physical Fixed-Asset Tag QR Sheet & Verification Audit tracks missing value & QR HTML", () => {
  const res = ae.evaluatePhysicalAssetVerification([
    { assetTag: "FA-001", assetName: "Tab P12", location: "HQ", custodian: "Admin", bookValueInr: 30000, verificationStatus: "VERIFIED" },
    { assetTag: "FA-002", assetName: "Scale", location: "Depot", custodian: "Ops", bookValueInr: 10000, verificationStatus: "MISSING" }
  ]);
  assert.equal(res.verifiedPct, 50);
  assert.equal(res.missingCount, 1);
  assert.equal(res.missingValueInr, 10000);
  assert.equal(res.auditStatus, "MISSING_ASSETS_INVESTIGATE");
  assert.ok(ae.buildAssetQrTagsPrintableHtml({ companyName: "Apex", audit: res }).includes("FA-001"));
  assert.ok(ae.buildAssetVerificationCsv(res).includes("MISSING"));
});

await test("v64.0 GSTR-1 Table 12 accepts NA UQC for SAC Service codes (99xxxx) per 2025-26 GSTN rules", () => {
  const res = ae.validateGstr1Table12Hsn({
    aatoAbove5Cr: true,
    lines: [{ supplyType: "B2B", hsnCode: "998314", uqc: "NA", qty: 0, taxableInr: 250000, igstInr: 45000, cgstInr: 0, sgstInr: 0 }]
  });
  assert.equal(res.invalidCount, 0, "Valid 6-digit SAC service with UQC=NA must pass Table 12 validation");
  assert.equal(res.status, "TABLE_12_VALID");
});

console.log(`\nAccountsFlow QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
