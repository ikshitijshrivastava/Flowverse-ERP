// FlowVerse-ERP Lazy-Loaded Non-Accounting Operations Engines (v65.0.0 — Track T1)
// Pure deterministic ES module: loaded on demand in browser (/tools/ops-engines.js) & tested directly in Node QA.
export const OPS_ENGINES_VERSION = "65.0.0";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function csvSafeCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ==============================================================================
// PHASE 69A: 1-Tap Retail Cashier Shift-Handover & Blind Till-Variance Auditor
// ==============================================================================
export function auditRetailCashierShiftTill({
  cashierName = "Cashier",
  shiftLabel = "Morning Shift",
  openingFloatInr = 0,
  posCashSalesInr = 0,
  posCashRefundsInr = 0,
  posCashPayoutsInr = 0,
  posUpiCardExpectedInr = 0,
  actualUpiCardSlipsInr = 0,
  denominations = {}
} = {}) {
  const denomValues = [500, 200, 100, 50, 20, 10, 5, 2, 1];
  let physicalCashCountedInr = 0;
  const denomBreakdown = [];
  for (const d of denomValues) {
    const cnt = Math.max(0, Math.round(Number(denominations[d] ?? denominations[`n${d}`] ?? 0)));
    const amt = r2(cnt * d);
    physicalCashCountedInr = r2(physicalCashCountedInr + amt);
    if (cnt > 0) denomBreakdown.push({ denomination: d, count: cnt, amountInr: amt });
  }
  const extraCoins = Math.max(0, r2(denominations.coinsInr ?? 0));
  if (extraCoins > 0) physicalCashCountedInr = r2(physicalCashCountedInr + extraCoins);

  const openFloat = Math.max(0, r2(openingFloatInr));
  const cashSales = Math.max(0, r2(posCashSalesInr));
  const cashRefunds = Math.max(0, r2(posCashRefundsInr));
  const cashPayouts = Math.max(0, r2(posCashPayoutsInr));
  const expectedCashInDrawerInr = r2(openFloat + cashSales - cashRefunds - cashPayouts);
  const cashVarianceInr = r2(physicalCashCountedInr - expectedCashInDrawerInr); // Negative = Shortage

  const expDigital = Math.max(0, r2(posUpiCardExpectedInr));
  const actDigital = Math.max(0, r2(actualUpiCardSlipsInr));
  const digitalVarianceInr = r2(actDigital - expDigital);
  const totalVarianceInr = r2(cashVarianceInr + digitalVarianceInr);

  let status = "TILL_BALANCED";
  let tone = "ok";
  if (cashVarianceInr < -10 || digitalVarianceInr < -10) {
    status = "CASH_SHORTAGE_ALERT";
    tone = "error";
  } else if (cashVarianceInr > 10 || digitalVarianceInr > 10) {
    status = "CASH_EXCESS_CHECK";
    tone = "warn";
  }

  return {
    cashierName: String(cashierName || "Cashier").trim(),
    shiftLabel: String(shiftLabel || "Shift").trim(),
    openingFloatInr: openFloat,
    expectedCashInDrawerInr,
    physicalCashCountedInr,
    cashVarianceInr,
    expectedDigitalInr: expDigital,
    actualDigitalInr: actDigital,
    digitalVarianceInr,
    totalVarianceInr,
    cashToDepositInr: Math.max(0, r2(physicalCashCountedInr - openFloat)),
    status,
    tone,
    denomBreakdown
  };
}

export function buildCashierTillCsv(res = {}) {
  const rows = [
    ["Metric", "Amount (INR) / Value"],
    ["Cashier / Shift", `${res.cashierName || ""} (${res.shiftLabel || ""})`],
    ["Opening Float", Number(res.openingFloatInr || 0).toFixed(2)],
    ["Expected Cash in Drawer", Number(res.expectedCashInDrawerInr || 0).toFixed(2)],
    ["Physical Cash Counted", Number(res.physicalCashCountedInr || 0).toFixed(2)],
    ["Cash Variance (Physical - Expected)", Number(res.cashVarianceInr || 0).toFixed(2)],
    ["Expected UPI / Card", Number(res.expectedDigitalInr || 0).toFixed(2)],
    ["Actual UPI / Card Slips", Number(res.actualDigitalInr || 0).toFixed(2)],
    ["Digital Variance", Number(res.digitalVarianceInr || 0).toFixed(2)],
    ["Net Cash to Deposit (Excl. Float)", Number(res.cashToDepositInr || 0).toFixed(2)],
    ["Audit Verdict", res.status || ""]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 69B: Automated Swiggy / Zomato Aggregator Payout & Commission Reconciler
// ==============================================================================
export function reconcileAggregatorPayouts(batches = []) {
  let totalGrossOrdersInr = 0;
  let totalDeductionsInr = 0;
  let totalExpectedPayoutInr = 0;
  let totalBankReceivedInr = 0;
  let totalShortSettlementInr = 0;
  const rows = [];

  for (const b of Array.isArray(batches) ? batches : []) {
    if (!b || !String(b.platform || "").trim()) continue;
    const gross = Math.max(0, r2(b.grossOrderValueInr ?? 0));
    const packaging = Math.max(0, r2(b.packagingInr ?? 0));
    const restDisc = Math.max(0, r2(b.restaurantDiscountInr ?? 0));
    const netOrderBase = Math.max(0, r2(gross + packaging - restDisc));

    const commPct = Math.min(45, Math.max(0, Number(b.commissionPct ?? 22)));
    const commBase = r2((netOrderBase * commPct) / 100);
    const commGst = r2(commBase * 0.18); // 18% GST on aggregator platform commission
    const adSpend = Math.max(0, r2(b.adSpendInr ?? 0));
    const gstTcs1Pct = r2(netOrderBase * 0.01); // CGST Sec 52 e-commerce TCS 1%
    const tds194o1Pct = r2(netOrderBase * 0.01); // Income Tax Sec 194-O TDS 1%
    const deductions = r2(commBase + commGst + adSpend + gstTcs1Pct + tds194o1Pct);
    const expectedPayout = Math.max(0, r2(netOrderBase - deductions));
    const bankCredited = Math.max(0, r2(b.bankCreditedInr ?? 0));
    const shortPaid = r2(expectedPayout - bankCredited); // Positive => aggregator paid LESS than expected
    const effectiveTakeRatePct = netOrderBase > 0 ? Math.round((deductions / netOrderBase) * 1000) / 10 : 0;

    let status = "MATCHED";
    let tone = "ok";
    if (shortPaid > 25) {
      status = "SHORT_PAYOUT_DISPUTE";
      tone = "error";
      totalShortSettlementInr = r2(totalShortSettlementInr + shortPaid);
    } else if (shortPaid < -25) {
      status = "EXCESS_SETTLED";
      tone = "info";
    }

    totalGrossOrdersInr = r2(totalGrossOrdersInr + netOrderBase);
    totalDeductionsInr = r2(totalDeductionsInr + deductions);
    totalExpectedPayoutInr = r2(totalExpectedPayoutInr + expectedPayout);
    totalBankReceivedInr = r2(totalBankReceivedInr + bankCredited);

    rows.push({
      platform: String(b.platform).trim(),
      periodLabel: String(b.periodLabel || "Weekly Cycle").trim(),
      netOrderBaseInr: netOrderBase,
      commissionPct: commPct,
      commissionInclGstInr: r2(commBase + commGst),
      adSpendInr: adSpend,
      tcsTdsInr: r2(gstTcs1Pct + tds194o1Pct),
      totalDeductionsInr: deductions,
      effectiveTakeRatePct,
      expectedPayoutInr: expectedPayout,
      bankCreditedInr: bankCredited,
      varianceInr: shortPaid,
      status,
      tone
    });
  }

  return {
    batchCount: rows.length,
    totalGrossOrdersInr,
    totalDeductionsInr,
    totalExpectedPayoutInr,
    totalBankReceivedInr,
    totalShortSettlementInr,
    blendedTakeRatePct: totalGrossOrdersInr > 0 ? Math.round((totalDeductionsInr / totalGrossOrdersInr) * 1000) / 10 : 0,
    rows
  };
}

export function buildAggregatorReconCsv(res = {}) {
  const hdr = ["Platform", "Cycle", "Net Order Base", "Comm + 18% GST", "Ads", "TCS + 194O TDS", "Expected Payout", "Bank Received", "Short / Variance", "Take Rate %", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.platform, r.periodLabel, Number(r.netOrderBaseInr).toFixed(2), Number(r.commissionInclGstInr).toFixed(2),
      Number(r.adSpendInr).toFixed(2), Number(r.tcsTdsInr).toFixed(2), Number(r.expectedPayoutInr).toFixed(2),
      Number(r.bankCreditedInr).toFixed(2), Number(r.varianceInr).toFixed(2), r.effectiveTakeRatePct, r.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 69C: Smart Batch-Recall & Lot-Traceability Impact Finder
// ==============================================================================
export function traceBatchRecallImpact({ targetBatchNo = "", movements = [] } = {}) {
  const target = String(targetBatchNo || "").trim().toUpperCase();
  let totalReceivedQty = 0;
  let totalDispatchedQty = 0;
  let totalReturnedQty = 0;
  const inwardLots = [];
  const affectedBuyers = [];

  for (const m of Array.isArray(movements) ? movements : []) {
    if (!m) continue;
    const bNo = String(m.batchNo || "").trim().toUpperCase();
    if (target && bNo !== target) continue;
    const dir = String(m.direction || "OUT").trim().toUpperCase();
    const qty = Math.max(0, r2(m.qty ?? 0));
    if (!(qty > 0)) continue;

    if (dir === "IN" || dir === "GRN") {
      totalReceivedQty = r2(totalReceivedQty + qty);
      inwardLots.push({
        batchNo: bNo,
        sku: String(m.sku || "").trim().toUpperCase(),
        supplierName: String(m.partyName || "Supplier").trim(),
        docNo: String(m.docNo || "GRN").trim(),
        docDate: String(m.docDate || "").trim(),
        qty
      });
    } else if (dir === "RETURN") {
      totalReturnedQty = r2(totalReturnedQty + qty);
    } else {
      totalDispatchedQty = r2(totalDispatchedQty + qty);
      affectedBuyers.push({
        batchNo: bNo,
        sku: String(m.sku || "").trim().toUpperCase(),
        customerName: String(m.partyName || "Buyer").trim(),
        phone: String(m.phone || "").trim(),
        invoiceNo: String(m.docNo || "INV").trim(),
        invoiceDate: String(m.docDate || "").trim(),
        qty
      });
    }
  }

  const netExposedInMarketQty = Math.max(0, r2(totalDispatchedQty - totalReturnedQty));
  const quarantineInGodownQty = Math.max(0, r2(totalReceivedQty - netExposedInMarketQty));
  const recallSeverity = netExposedInMarketQty > 0 ? "URGENT_MARKET_RECALL" : quarantineInGodownQty > 0 ? "CONTAINED_IN_GODOWN" : "NO_MATCH";

  return {
    targetBatchNo: target,
    inwardCount: inwardLots.length,
    affectedBuyerCount: affectedBuyers.length,
    totalReceivedQty,
    totalDispatchedQty,
    totalReturnedQty,
    netExposedInMarketQty,
    quarantineInGodownQty,
    recallSeverity,
    inwardLots,
    affectedBuyers
  };
}

export function buildBatchRecallWhatsAppNotice({ companyName = "FlowVerse Business", batchNo = "", buyer = {} } = {}) {
  return [
    `⚠️ *URGENT QUALITY RECALL NOTICE* — *${companyName}*`,
    `Dear ${buyer.customerName || "Partner"},`,
    `Please immediately hold & quarantine stock from Batch *${batchNo || buyer.batchNo || ""}* (SKU: ${buyer.sku || "—"}, Invoice: *${buyer.invoiceNo || ""}*, Qty: *${buyer.qty || 0}*).`,
    `Our team will arrange immediate replacement / credit note pickup. Kindly reply with remaining unsold units.`
  ].join("\n");
}

export function buildBatchRecallCsv(res = {}) {
  const hdr = ["Direction", "Batch No", "SKU", "Party Name", "Phone", "Document No", "Date", "Qty"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.inwardLots) ? res.inwardLots : []) {
    lines.push(["INWARD_SOURCE", r.batchNo, r.sku, r.supplierName, "", r.docNo, r.docDate, r.qty].map(csvSafeCell).join(","));
  }
  for (const b of Array.isArray(res.affectedBuyers) ? res.affectedBuyers : []) {
    lines.push(["OUTWARD_BUYER", b.batchNo, b.sku, b.customerName, b.phone, b.invoiceNo, b.invoiceDate, b.qty].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 70A: 1-Tap Construction Bar-Bending Schedule (BBS) Steel Weight Estimator
// ==============================================================================
export function computeBbsSteelWeight({ wastagePct = 3, steelRatePerMtInr = 62000, bars = [] } = {}) {
  const waste = Math.min(20, Math.max(0, Number(wastagePct ?? 3)));
  const rateMt = Math.max(0, r2(steelRatePerMtInr ?? 62000));
  let totalNetKg = 0;
  const byDiaKg = {};
  const rows = [];

  for (const b of Array.isArray(bars) ? bars : []) {
    if (!b || !String(b.barMark || b.element || "").trim()) continue;
    const dia = Math.max(6, Math.min(40, Number(b.diameterMm ?? 12)));
    const cutLenM = Math.max(0.1, Number(b.cuttingLengthM ?? 1));
    const barsPerMem = Math.max(1, Math.round(Number(b.barsPerMember ?? 1)));
    const members = Math.max(1, Math.round(Number(b.memberCount ?? 1)));
    // IS 2502 standard formula: unit weight = d^2 / 162 kg per meter
    const unitWeightKgPerM = Math.round(((dia * dia) / 162) * 1000) / 1000;
    const totalLengthM = r2(cutLenM * barsPerMem * members);
    const weightKg = r2(totalLengthM * unitWeightKgPerM);

    totalNetKg = r2(totalNetKg + weightKg);
    byDiaKg[dia] = r2((byDiaKg[dia] || 0) + weightKg);

    rows.push({
      barMark: String(b.barMark || `B${rows.length + 1}`).trim().toUpperCase(),
      element: String(b.element || "Slab/Beam").trim(),
      diameterMm: dia,
      cuttingLengthM: cutLenM,
      barsPerMember: barsPerMem,
      memberCount: members,
      totalLengthM,
      unitWeightKgPerM,
      weightKg
    });
  }

  const grossKgWithWastage = r2(totalNetKg * (1 + waste / 100));
  const grossMt = Math.round((grossKgWithWastage / 1000) * 1000) / 1000;
  const estimatedCostInr = r2(grossMt * rateMt);

  return {
    lineCount: rows.length,
    wastagePct: waste,
    steelRatePerMtInr: rateMt,
    totalNetKg,
    grossKgWithWastage,
    grossMt,
    estimatedCostInr,
    byDiaKg,
    rows
  };
}

export function buildBbsSteelCsv(res = {}) {
  const hdr = ["Bar Mark", "Element", "Dia (mm)", "Cut Len (m)", "Bars/Mem", "Members", "Total Len (m)", "Unit Wt (kg/m)", "Weight (kg)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.barMark, r.element, r.diameterMm, r.cuttingLengthM, r.barsPerMember, r.memberCount, r.totalLengthM, r.unitWeightKgPerM, Number(r.weightKg).toFixed(2)].map(csvSafeCell).join(","));
  }
  lines.push(["TOTAL GROSS (INCL WASTE)", "", "", "", "", "", "", `${res.grossMt || 0} MT`, Number(res.grossKgWithWastage || 0).toFixed(2)].map(csvSafeCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 70B: Automated Distributor Principal Claims & Damage-Reimbursement Ledger
// ==============================================================================
export function evaluatePrincipalClaimsLedger(claims = []) {
  let totalClaimedInr = 0;
  let totalReceivedCnInr = 0;
  let totalPendingInr = 0;
  let totalShortWriteOffInr = 0;
  let overdue45dCount = 0;
  const rows = [];

  for (const c of Array.isArray(claims) ? claims : []) {
    if (!c || !String(c.principalName || c.claimNo || "").trim()) continue;
    const claimed = Math.max(0, r2(c.claimedAmountInr ?? 0));
    const approved = c.approvedAmountInr !== undefined && c.approvedAmountInr !== "" ? Math.min(claimed, Math.max(0, r2(c.approvedAmountInr))) : claimed;
    const received = Math.min(approved, Math.max(0, r2(c.creditNoteReceivedInr ?? 0)));
    const ageDays = Math.max(0, Math.round(Number(c.ageDays ?? 0)));
    const shortDisallowed = r2(claimed - approved);
    const pending = Math.max(0, r2(approved - received));

    let status = "SETTLED";
    let tone = "ok";
    if (pending > 0) {
      if (ageDays > 45) {
        status = "OVERDUE_ESCALATE_ASM";
        tone = "error";
        overdue45dCount += 1;
      } else {
        status = "PENDING_CREDIT_NOTE";
        tone = "warn";
      }
    } else if (shortDisallowed > 0) {
      status = "SETTLED_WITH_SHORTFALL";
      tone = "warn";
    }

    totalClaimedInr = r2(totalClaimedInr + claimed);
    totalReceivedCnInr = r2(totalReceivedCnInr + received);
    totalPendingInr = r2(totalPendingInr + pending);
    totalShortWriteOffInr = r2(totalShortWriteOffInr + shortDisallowed);

    rows.push({
      claimNo: String(c.claimNo || `CLM-${rows.length + 1}`).trim().toUpperCase(),
      principalName: String(c.principalName || "Brand Principal").trim(),
      claimType: String(c.claimType || "SCHEME").trim().toUpperCase(),
      claimedAmountInr: claimed,
      approvedAmountInr: approved,
      creditNoteReceivedInr: received,
      pendingRecoveryInr: pending,
      shortDisallowedInr: shortDisallowed,
      ageDays,
      status,
      tone
    });
  }

  rows.sort((a, b) => b.pendingRecoveryInr - a.pendingRecoveryInr || b.ageDays - a.ageDays);
  const recoveryPct = totalClaimedInr > 0 ? Math.round((totalReceivedCnInr / totalClaimedInr) * 1000) / 10 : 100;
  return {
    claimCount: rows.length,
    totalClaimedInr,
    totalReceivedCnInr,
    totalPendingInr,
    totalShortWriteOffInr,
    overdue45dCount,
    recoveryPct,
    rows
  };
}

export function buildPrincipalClaimsCsv(res = {}) {
  const hdr = ["Claim No", "Principal", "Type", "Claimed (INR)", "Approved", "CN Received", "Pending Recovery", "Disallowed", "Age Days", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.claimNo, r.principalName, r.claimType, Number(r.claimedAmountInr).toFixed(2), Number(r.approvedAmountInr).toFixed(2),
      Number(r.creditNoteReceivedInr).toFixed(2), Number(r.pendingRecoveryInr).toFixed(2), Number(r.shortDisallowedInr).toFixed(2),
      r.ageDays, r.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 70C: Smart Employee Loan / Salary-Advance EMI Recovery Schedule
// ==============================================================================
export function computeEmployeeLoanRecoverySchedule({
  employeeName = "Employee",
  loanType = "Salary Advance",
  principalInr = 0,
  annualInterestPct = 0,
  tenureMonths = 6,
  monthlyGrossSalaryInr = 30000
} = {}) {
  const P = Math.max(0, r2(principalInr));
  const ratePct = Math.min(24, Math.max(0, Number(annualInterestPct || 0)));
  const n = Math.max(1, Math.min(60, Math.round(Number(tenureMonths || 6))));
  const grossSal = Math.max(0, r2(monthlyGrossSalaryInr));
  const r = ratePct / 12 / 100;

  let monthlyDeductionInr = 0;
  if (P > 0) {
    if (r === 0) monthlyDeductionInr = r2(P / n);
    else {
      const f = Math.pow(1 + r, n);
      monthlyDeductionInr = r2((P * r * f) / (f - 1));
    }
  }

  let bal = P;
  let totalInterestInr = 0;
  let totalRecoveryInr = 0;
  const schedule = [];
  for (let m = 1; m <= n && P > 0; m++) {
    const interest = r2(bal * r);
    const prinPart = m === n ? r2(bal) : r2(Math.min(bal, monthlyDeductionInr - interest));
    const emi = r2(prinPart + interest);
    bal = Math.max(0, r2(bal - prinPart));
    totalInterestInr = r2(totalInterestInr + interest);
    totalRecoveryInr = r2(totalRecoveryInr + emi);
    schedule.push({ installmentNo: m, deductionInr: emi, principalInr: prinPart, interestInr: interest, closingBalanceInr: bal });
  }

  const salaryDeductionPct = grossSal > 0 ? Math.round((monthlyDeductionInr / grossSal) * 1000) / 10 : 0;
  const exceeds40PctCap = salaryDeductionPct > 40;

  return {
    employeeName: String(employeeName || "Employee").trim(),
    loanType: String(loanType || "Salary Advance").trim(),
    principalInr: P,
    annualInterestPct: ratePct,
    tenureMonths: n,
    monthlyDeductionInr,
    totalInterestInr,
    totalRecoveryInr,
    salaryDeductionPct,
    exceeds40PctCap,
    policyStatus: exceeds40PctCap ? "EXCEEDS_40PCT_SALARY_CAP" : "POLICY_COMPLIANT",
    schedule
  };
}

export function buildEmployeeLoanScheduleCsv(res = {}) {
  const hdr = ["Employee", "Loan Type", "Installment #", "Payroll Deduction (INR)", "Principal", "Interest", "Closing Balance"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const s of Array.isArray(res.schedule) ? res.schedule : []) {
    lines.push([
      res.employeeName || "", res.loanType || "", s.installmentNo, Number(s.deductionInr).toFixed(2),
      Number(s.principalInr).toFixed(2), Number(s.interestInr).toFixed(2), Number(s.closingBalanceInr).toFixed(2)
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

function escHtmlOps(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function addDaysOpsIso(isoDate, daysToAdd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return "";
  const [y, m, d] = String(isoDate).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.round(Number(daysToAdd || 0))));
  return dt.toISOString().slice(0, 10);
}

function diffDaysOpsIso(aIso, bIso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(aIso || "")) || !/^\d{4}-\d{2}-\d{2}$/.test(String(bIso || ""))) return 0;
  const [y1, m1, d1] = String(aIso).split("-").map(Number);
  const [y2, m2, d2] = String(bIso).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// ==============================================================================
// PHASE 72A: 1-Tap Customer Win-Back & Dormant-Account Reactivation Playbook
// ==============================================================================
export function evaluateCustomerWinBackPlaybook(accounts = [], expectedReactivationPct = 25) {
  const reactRate = Math.min(100, Math.max(1, Number(expectedReactivationPct ?? 25)));
  let totalAtRiskRevenueInr = 0;
  let projectedRecoveryInr = 0;
  let vipWinBackCount = 0;
  const rows = [];

  for (const a of Array.isArray(accounts) ? accounts : []) {
    if (!a || !String(a.customerName || "").trim()) continue;
    const idleDays = Math.max(0, Math.round(Number(a.daysSinceLastOrder ?? 0)));
    const avgOrder = Math.max(0, r2(a.avgOrderValueInr ?? 0));
    const histAnnual = Math.max(avgOrder, r2(a.historicalAnnualInr ?? avgOrder * 6));
    if (idleDays < 45) continue;

    let tier = "WARM_NUDGE_60D";
    let offerDiscPct = 5;
    let tone = "info";
    if (idleDays > 180) {
      tier = "VIP_WINBACK_180D";
      offerDiscPct = 15;
      tone = "error";
      vipWinBackCount += 1;
    } else if (idleDays > 90) {
      tier = "REENGAGE_90D";
      offerDiscPct = 10;
      tone = "warn";
    }

    const estOrderRecovery = r2(avgOrder * (1 - offerDiscPct / 100));
    totalAtRiskRevenueInr = r2(totalAtRiskRevenueInr + histAnnual);
    projectedRecoveryInr = r2(projectedRecoveryInr + estOrderRecovery * (reactRate / 100));

    rows.push({
      customerName: String(a.customerName).trim(),
      phone: String(a.phone || "").trim(),
      daysSinceLastOrder: idleDays,
      avgOrderValueInr: avgOrder,
      historicalAnnualInr: histAnnual,
      tier,
      offerDiscPct,
      tone
    });
  }

  rows.sort((a, b) => b.historicalAnnualInr - a.historicalAnnualInr || b.daysSinceLastOrder - a.daysSinceLastOrder);
  return {
    dormantCount: rows.length,
    vipWinBackCount,
    totalAtRiskRevenueInr,
    projectedRecoveryInr: r2(projectedRecoveryInr),
    rows
  };
}

export function buildWinBackWhatsAppText({ companyName = "FlowVerse Business", row = {} } = {}) {
  return [
    `Namaste ${row.customerName || "Valued Partner"}, we missed serving you at *${companyName}*!`,
    `It has been *${row.daysSinceLastOrder || 60}+ days* since your last order. As a special welcome-back offer, enjoy *${row.offerDiscPct || 5}% OFF* on your next order this week.`,
    `Reply *YES* and we will share our latest catalog & priority dispatch slot!`
  ].join("\n");
}

export function buildWinBackCsv(res = {}) {
  const hdr = ["Tier", "Customer", "Phone", "Idle Days", "Avg Order (INR)", "Annual At-Risk (INR)", "Suggested Offer %"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.tier, r.customerName, r.phone, r.daysSinceLastOrder, Number(r.avgOrderValueInr).toFixed(2), Number(r.historicalAnnualInr).toFixed(2), r.offerDiscPct].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 72B: Automated Retail Category GMROI & Shelf-Productivity Analyzer
// ==============================================================================
export function evaluateRetailCategoryGmroi(categories = []) {
  let totalSalesInr = 0;
  let totalMarginInr = 0;
  let totalAvgInvInr = 0;
  let totalShelfSqFt = 0;
  let expandCount = 0;
  let cashTrapCount = 0;
  const rows = [];

  for (const c of Array.isArray(categories) ? categories : []) {
    if (!c || !String(c.categoryName || "").trim()) continue;
    const sales = Math.max(0, r2(c.annualSalesInr ?? 0));
    const cogs = Math.max(0, r2(c.annualCogsInr ?? 0));
    const avgInv = Math.max(1, r2(c.avgInventoryCostInr ?? 1));
    const sqFt = Math.max(1, r2(c.shelfSqFt ?? 1));
    const grossMarginInr = r2(sales - cogs);
    const grossMarginPct = sales > 0 ? Math.round((grossMarginInr / sales) * 1000) / 10 : 0;
    const gmroi = Math.round((grossMarginInr / avgInv) * 100) / 100;
    const salesPerSqFt = r2(sales / sqFt);

    let action = "MAINTAIN_SPACE";
    let tone = "info";
    if (gmroi >= 3.0) { action = "STAR_EXPAND_SHELF"; tone = "ok"; expandCount += 1; }
    else if (gmroi < 1.5) { action = "CASH_TRAP_REDUCE_STOCK"; tone = "error"; cashTrapCount += 1; }

    totalSalesInr = r2(totalSalesInr + sales);
    totalMarginInr = r2(totalMarginInr + grossMarginInr);
    totalAvgInvInr = r2(totalAvgInvInr + avgInv);
    totalShelfSqFt = r2(totalShelfSqFt + sqFt);

    rows.push({
      categoryName: String(c.categoryName).trim(),
      annualSalesInr: sales,
      grossMarginInr,
      grossMarginPct,
      avgInventoryCostInr: avgInv,
      gmroi,
      shelfSqFt: sqFt,
      salesPerSqFt,
      action,
      tone
    });
  }

  rows.sort((a, b) => b.gmroi - a.gmroi);
  return {
    categoryCount: rows.length,
    totalSalesInr,
    totalMarginInr,
    blendedGmroi: totalAvgInvInr > 0 ? Math.round((totalMarginInr / totalAvgInvInr) * 100) / 100 : 0,
    blendedSalesPerSqFt: totalShelfSqFt > 0 ? r2(totalSalesInr / totalShelfSqFt) : 0,
    expandCount,
    cashTrapCount,
    rows
  };
}

export function buildCategoryGmroiCsv(res = {}) {
  const hdr = ["Category", "Annual Sales", "Gross Margin", "GM %", "Avg Inv Cost", "GMROI", "Shelf SqFt", "Sales/SqFt", "Action"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.categoryName, Number(r.annualSalesInr).toFixed(2), Number(r.grossMarginInr).toFixed(2), r.grossMarginPct, Number(r.avgInventoryCostInr).toFixed(2), r.gmroi, r.shelfSqFt, Number(r.salesPerSqFt).toFixed(2), r.action].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 72C: Smart Territory Quota Attainment & Tiered Incentive Simulator
// ==============================================================================
export function simulateTerritoryQuotaIncentive(reps = []) {
  let totalQuotaInr = 0;
  let totalActualInr = 0;
  let totalIncentivePayoutInr = 0;
  let superAchieverCount = 0;
  const rows = [];

  for (const rep of Array.isArray(reps) ? reps : []) {
    if (!rep || !String(rep.repName || "").trim()) continue;
    const quota = Math.max(1, r2(rep.quotaInr ?? 1));
    const actual = Math.max(0, r2(rep.actualSalesInr ?? 0));
    const attPct = Math.round((actual / quota) * 1000) / 10;

    let slabLabel = "BELOW_80_NO_PAYOUT";
    let ratePct = 0;
    let tone = "error";
    if (attPct >= 120) {
      slabLabel = "SUPER_ACCELERATOR_3PCT";
      ratePct = 3;
      tone = "ok";
      superAchieverCount += 1;
    } else if (attPct >= 100) {
      slabLabel = "QUOTA_ACHIEVED_2PCT";
      ratePct = 2;
      tone = "ok";
    } else if (attPct >= 80) {
      slabLabel = "THRESHOLD_1PCT";
      ratePct = 1;
      tone = "warn";
    }

    const incentiveInr = r2((actual * ratePct) / 100);
    totalQuotaInr = r2(totalQuotaInr + quota);
    totalActualInr = r2(totalActualInr + actual);
    totalIncentivePayoutInr = r2(totalIncentivePayoutInr + incentiveInr);

    rows.push({
      repName: String(rep.repName).trim(),
      territory: String(rep.territory || "Zone").trim(),
      quotaInr: quota,
      actualSalesInr: actual,
      attainmentPct: attPct,
      ratePct,
      incentiveInr,
      slabLabel,
      tone
    });
  }

  rows.sort((a, b) => b.attainmentPct - a.attainmentPct);
  return {
    repCount: rows.length,
    totalQuotaInr,
    totalActualInr,
    overallAttainmentPct: totalQuotaInr > 0 ? Math.round((totalActualInr / totalQuotaInr) * 1000) / 10 : 0,
    totalIncentivePayoutInr,
    effectiveIncentivePct: totalActualInr > 0 ? Math.round((totalIncentivePayoutInr / totalActualInr) * 1000) / 10 : 0,
    superAchieverCount,
    rows
  };
}

export function buildTerritoryIncentiveCsv(res = {}) {
  const hdr = ["Rep", "Territory", "Quota (INR)", "Actual Sales", "Attainment %", "Slab", "Rate %", "Incentive Payout (INR)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.repName, r.territory, Number(r.quotaInr).toFixed(2), Number(r.actualSalesInr).toFixed(2), r.attainmentPct, r.slabLabel, r.ratePct, Number(r.incentiveInr).toFixed(2)].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 73A: 1-Tap Construction Defect-Liability-Period (DLP) & Retention Calendar
// ==============================================================================
export function evaluateConstructionDlpCalendar(projects = [], todayIso = "") {
  const refToday = /^\d{4}-\d{2}-\d{2}$/.test(String(todayIso || ""))
    ? todayIso
    : new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  let totalRetentionBlockedInr = 0;
  let releaseReadyInr = 0;
  let dueWithin30dCount = 0;
  const rows = [];

  for (const p of Array.isArray(projects) ? projects : []) {
    if (!p || !String(p.projectName || "").trim()) continue;
    const compDate = /^\d{4}-\d{2}-\d{2}$/.test(String(p.completionDate || "")) ? p.completionDate : refToday;
    const dlpMonths = Math.max(1, Math.min(60, Math.round(Number(p.dlpMonths ?? 12))));
    const dlpEndDate = addDaysOpsIso(compDate, Math.round(dlpMonths * 30.4375));
    const retInr = Math.max(0, r2(p.retentionHeldInr ?? 0));
    const bgInr = Math.max(0, r2(p.bgHeldInr ?? 0));
    const openSnags = Math.max(0, Math.round(Number(p.openSnagsCount ?? 0)));
    const daysLeft = diffDaysOpsIso(refToday, dlpEndDate);

    let stage = "IN_DLP_PERIOD";
    let tone = "info";
    if (daysLeft <= 0 && openSnags === 0) {
      stage = "RELEASE_READY_CLAIM_NOW";
      tone = "ok";
      releaseReadyInr = r2(releaseReadyInr + retInr + bgInr);
    } else if (daysLeft <= 0 && openSnags > 0) {
      stage = "HOLD_CLOSE_SNAGS_FIRST";
      tone = "error";
    } else if (daysLeft <= 30) {
      stage = "DUE_WITHIN_30D";
      tone = "warn";
      dueWithin30dCount += 1;
    }

    totalRetentionBlockedInr = r2(totalRetentionBlockedInr + retInr + bgInr);
    rows.push({
      projectName: String(p.projectName).trim(),
      clientName: String(p.clientName || "Client").trim(),
      completionDate: compDate,
      dlpMonths,
      dlpEndDate,
      daysLeft,
      retentionHeldInr: retInr,
      bgHeldInr: bgInr,
      openSnagsCount: openSnags,
      stage,
      tone
    });
  }

  rows.sort((a, b) => a.daysLeft - b.daysLeft);
  return { projectCount: rows.length, totalRetentionBlockedInr, releaseReadyInr, dueWithin30dCount, rows };
}

export function buildDlpCalendarCsv(res = {}) {
  const hdr = ["Project", "Client", "Completion Date", "DLP Months", "DLP End Date", "Days Left", "Retention Held", "BG Held", "Open Snags", "Stage"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.projectName, r.clientName, r.completionDate, r.dlpMonths, r.dlpEndDate, r.daysLeft, Number(r.retentionHeldInr).toFixed(2), Number(r.bgHeldInr).toFixed(2), r.openSnagsCount, r.stage].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 73B: Automated Banquet / Catering Event Costing & Advance Deposit Tracker
// ==============================================================================
export function computeBanquetCateringEvent({
  eventName = "Banquet Event",
  guestCount = 100,
  quotedRatePerPaxInr = 0,
  foodCostPerPaxInr = 0,
  decorVenueOverheadInr = 0,
  staffServiceCostInr = 0,
  gstRatePct = 5,
  advanceReceivedInr = 0
} = {}) {
  const pax = Math.max(1, Math.round(Number(guestCount || 1)));
  const qRate = Math.max(0, r2(quotedRatePerPaxInr));
  const fCost = Math.max(0, r2(foodCostPerPaxInr));
  const decor = Math.max(0, r2(decorVenueOverheadInr));
  const staff = Math.max(0, r2(staffServiceCostInr));
  const gstPct = Math.min(28, Math.max(0, Number(gstRatePct ?? 5)));
  const adv = Math.max(0, r2(advanceReceivedInr));

  const subtotalQuotedInr = r2(pax * qRate);
  const gstAmountInr = r2((subtotalQuotedInr * gstPct) / 100);
  const grandTotalBillableInr = r2(subtotalQuotedInr + gstAmountInr);
  const totalEventCostInr = r2(pax * fCost + decor + staff);
  const netProfitInr = r2(subtotalQuotedInr - totalEventCostInr);
  const profitMarginPct = subtotalQuotedInr > 0 ? Math.round((netProfitInr / subtotalQuotedInr) * 1000) / 10 : 0;
  const balanceDueInr = Math.max(0, r2(grandTotalBillableInr - adv));
  const advancePct = grandTotalBillableInr > 0 ? Math.round((adv / grandTotalBillableInr) * 1000) / 10 : 0;

  return {
    eventName: String(eventName || "Banquet Event").trim(),
    guestCount: pax,
    subtotalQuotedInr,
    gstRatePct: gstPct,
    gstAmountInr,
    grandTotalBillableInr,
    totalEventCostInr,
    netProfitInr,
    profitMarginPct,
    advanceReceivedInr: adv,
    advancePct,
    balanceDueInr,
    depositStatus: advancePct >= 50 ? "DEPOSIT_SECURED" : "COLLECT_50PCT_ADVANCE"
  };
}

export function buildBanquetEventCsv(ev = {}) {
  const rows = [
    ["Metric", "Amount (INR) / Value"],
    ["Event / Guests", `${ev.eventName || ""} (${ev.guestCount || 0} pax)`],
    ["Subtotal Quoted (Excl. GST)", Number(ev.subtotalQuotedInr || 0).toFixed(2)],
    [`GST @ ${ev.gstRatePct || 5}%`, Number(ev.gstAmountInr || 0).toFixed(2)],
    ["Grand Total Billable", Number(ev.grandTotalBillableInr || 0).toFixed(2)],
    ["Total Event Cost (Food+Decor+Staff)", Number(ev.totalEventCostInr || 0).toFixed(2)],
    ["Net Event Profit", `${Number(ev.netProfitInr || 0).toFixed(2)} (${ev.profitMarginPct || 0}%)`],
    ["Advance Received", `${Number(ev.advanceReceivedInr || 0).toFixed(2)} (${ev.advancePct || 0}%)`],
    ["Balance Due Before Event", Number(ev.balanceDueInr || 0).toFixed(2)]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 73C: Smart Recruitment Offer-Letter, CTC Breakup & Probation Tracker
// ==============================================================================
export function buildOfferLetterCtcAndProbation({
  companyName = "FlowVerse Business",
  candidateName = "Candidate",
  designation = "Executive",
  annualCtcInr = 600000,
  joiningDate = "2027-01-15",
  probationMonths = 6,
  pfCappedAt1800 = true
} = {}) {
  const ctc = Math.max(0, r2(annualCtcInr));
  const basicAnnualInr = r2(ctc * 0.40);
  const hraAnnualInr = r2(basicAnnualInr * 0.50); // 20% of CTC
  const employerPfMonthly = pfCappedAt1800 ? Math.min(1800, r2((basicAnnualInr / 12) * 0.12)) : r2((basicAnnualInr / 12) * 0.12);
  const employerPfAnnualInr = r2(employerPfMonthly * 12);
  const gratuityAnnualInr = r2(basicAnnualInr * 0.0481);
  const specialAllowanceAnnualInr = Math.max(0, r2(ctc - basicAnnualInr - hraAnnualInr - employerPfAnnualInr - gratuityAnnualInr));

  const monthlyGrossInr = r2((basicAnnualInr + hraAnnualInr + specialAllowanceAnnualInr) / 12);
  const employeePfMonthlyInr = employerPfMonthly;
  const ptMonthlyInr = monthlyGrossInr >= 25000 ? 200 : 0;
  const estMonthlyInHandInr = Math.max(0, r2(monthlyGrossInr - employeePfMonthlyInr - ptMonthlyInr));

  const joinIso = /^\d{4}-\d{2}-\d{2}$/.test(String(joiningDate || "")) ? joiningDate : "2027-01-15";
  const probMo = Math.max(1, Math.min(24, Math.round(Number(probationMonths ?? 6))));
  const probationEndDate = addDaysOpsIso(joinIso, Math.round(probMo * 30.4375));

  return {
    companyName: String(companyName || "FlowVerse Business").trim(),
    candidateName: String(candidateName || "Candidate").trim(),
    designation: String(designation || "Executive").trim(),
    joiningDate: joinIso,
    probationMonths: probMo,
    probationEndDate,
    annualCtcInr: ctc,
    basicAnnualInr,
    hraAnnualInr,
    specialAllowanceAnnualInr,
    employerPfAnnualInr,
    gratuityAnnualInr,
    monthlyGrossInr,
    employeePfMonthlyInr,
    ptMonthlyInr,
    estMonthlyInHandInr
  };
}

export function buildOfferLetterPrintableHtml(off = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Offer Letter &amp; CTC — ${escHtmlOps(off.candidateName || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:24px;background:#fff;line-height:1.55}
.hdr{border-bottom:3px solid #1D4ED8;padding-bottom:10px;margin-bottom:14px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:900}</style></head>
<body>
<div class="hdr"><h2 style="margin:0;">OFFER OF EMPLOYMENT &amp; CTC ANNEXURE</h2><div style="font-size:12px;color:#475569;">${escHtmlOps(off.companyName || "")} · HRMSFlow</div></div>
<p style="font-size:13px;">Dear <strong>${escHtmlOps(off.candidateName || "")}</strong>,</p>
<p style="font-size:13px;">We are delighted to offer you the position of <strong>${escHtmlOps(off.designation || "")}</strong> at <strong>${escHtmlOps(off.companyName || "")}</strong> with a joining date of <strong>${escHtmlOps(off.joiningDate || "")}</strong>. You will undergo a probation period of <strong>${off.probationMonths || 6} months</strong> (confirmation review on <strong>${escHtmlOps(off.probationEndDate || "")}</strong>).</p>
<table>
  <thead><tr><th>CTC Component</th><th class="num">Monthly (₹)</th><th class="num">Annual (₹)</th></tr></thead>
  <tbody>
    <tr><td>Basic Salary (40% of CTC)</td><td class="num">${inr((off.basicAnnualInr || 0) / 12)}</td><td class="num">${inr(off.basicAnnualInr)}</td></tr>
    <tr><td>House Rent Allowance (HRA)</td><td class="num">${inr((off.hraAnnualInr || 0) / 12)}</td><td class="num">${inr(off.hraAnnualInr)}</td></tr>
    <tr><td>Special / Flexible Allowance</td><td class="num">${inr((off.specialAllowanceAnnualInr || 0) / 12)}</td><td class="num">${inr(off.specialAllowanceAnnualInr)}</td></tr>
    <tr><td>Employer EPF Contribution</td><td class="num">${inr((off.employerPfAnnualInr || 0) / 12)}</td><td class="num">${inr(off.employerPfAnnualInr)}</td></tr>
    <tr><td>Statutory Gratuity Accrual (4.81%)</td><td class="num">${inr((off.gratuityAnnualInr || 0) / 12)}</td><td class="num">${inr(off.gratuityAnnualInr)}</td></tr>
    <tr class="tot"><td>TOTAL ANNUAL COST TO COMPANY (CTC)</td><td class="num">${inr((off.annualCtcInr || 0) / 12)}</td><td class="num">${inr(off.annualCtcInr)}</td></tr>
    <tr><td colspan="2">Estimated Monthly Net In-Hand (after Employee PF &amp; PT, pre-TDS)</td><td class="num"><strong>${inr(off.estMonthlyInHandInr)}</strong></td></tr>
  </tbody>
</table>
<p style="font-size:12px;margin-top:26px;"><strong>For ${escHtmlOps(off.companyName || "")}</strong> &nbsp;&nbsp;|&nbsp;&nbsp; Accepted by: <strong>${escHtmlOps(off.candidateName || "")}</strong></p>
</body></html>`;
}

// ==============================================================================
// PHASE 75C: Smart Import Landed-Cost Allocator (Customs / BCD / SWS / IGST / Freight / CHA)
// ==============================================================================
export function computeImportLandedCostAllocation({
  exchangeRateInr = 84.5,
  freightForeignOrInr = 0,
  freightIsForeign = false,
  insuranceInr = 0,
  chaClearingInr = 0,
  items = []
} = {}) {
  const fx = Math.max(1, Number(exchangeRateInr || 84.5));
  const freightInr = freightIsForeign ? r2(Number(freightForeignOrInr || 0) * fx) : Math.max(0, r2(freightForeignOrInr));
  const insInr = Math.max(0, r2(insuranceInr));
  const chaInr = Math.max(0, r2(chaClearingInr));

  const clean = (Array.isArray(items) ? items : [])
    .filter((it) => it && String(it.sku || it.itemName || "").trim())
    .map((it) => {
      const qty = Math.max(1, r2(it.qty ?? 1));
      const fobForeign = Math.max(0, r2(it.fobUnitForeign ?? 0));
      const fobTotalInr = r2(qty * fobForeign * fx);
      return {
        sku: String(it.sku || "IMP").trim().toUpperCase(),
        itemName: String(it.itemName || it.sku).trim(),
        qty,
        fobUnitForeign: fobForeign,
        fobTotalInr,
        bcdRatePct: Math.min(100, Math.max(0, Number(it.bcdRatePct ?? 10))),
        igstRatePct: Math.min(28, Math.max(0, Number(it.igstRatePct ?? 18)))
      };
    });

  const totalFobInr = clean.reduce((s, x) => r2(s + x.fobTotalInr), 0);
  let totalCustomsDutyInr = 0;
  let totalImportIgstInr = 0;
  let totalLandedCostExclIgstInr = 0;
  let totalCashOutflowInclIgstInr = 0;

  const rows = clean.map((it) => {
    const share = totalFobInr > 0 ? it.fobTotalInr / totalFobInr : (clean.length ? 1 / clean.length : 0);
    const allocFreight = r2(freightInr * share);
    const allocIns = r2(insInr * share);
    const allocCha = r2(chaInr * share);
    const assessableCifInr = r2(it.fobTotalInr + allocFreight + allocIns);
    const bcdInr = r2((assessableCifInr * it.bcdRatePct) / 100);
    const swsInr = r2(bcdInr * 0.10); // Indian Social Welfare Surcharge = 10% of BCD
    const igstBaseInr = r2(assessableCifInr + bcdInr + swsInr);
    const importIgstInr = r2((igstBaseInr * it.igstRatePct) / 100); // Recoverable ITC!
    const landedTotalExclIgstInr = r2(assessableCifInr + bcdInr + swsInr + allocCha);
    const landedUnitCostInr = r2(landedTotalExclIgstInr / it.qty);
    const totalOutflowInr = r2(landedTotalExclIgstInr + importIgstInr);

    totalCustomsDutyInr = r2(totalCustomsDutyInr + bcdInr + swsInr);
    totalImportIgstInr = r2(totalImportIgstInr + importIgstInr);
    totalLandedCostExclIgstInr = r2(totalLandedCostExclIgstInr + landedTotalExclIgstInr);
    totalCashOutflowInclIgstInr = r2(totalCashOutflowInclIgstInr + totalOutflowInr);

    return {
      ...it,
      assessableCifInr,
      bcdInr,
      swsInr,
      allocChaInr: allocCha,
      importIgstInr,
      landedTotalExclIgstInr,
      landedUnitCostInr,
      totalOutflowInr
    };
  });

  return {
    exchangeRateInr: fx,
    skuCount: rows.length,
    totalFobInr,
    totalCustomsDutyInr,
    totalImportIgstInr,
    totalLandedCostExclIgstInr,
    totalCashOutflowInclIgstInr,
    rows
  };
}

export function buildImportLandedCostCsv(res = {}) {
  const hdr = ["SKU", "Item", "Qty", "FOB (INR)", "Assessable CIF", "BCD", "SWS (10% BCD)", "CHA Alloc", "Landed Cost Excl IGST", "Unit Landed Cost", "Import IGST (ITC)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.sku, r.itemName, r.qty, Number(r.fobTotalInr).toFixed(2), Number(r.assessableCifInr).toFixed(2),
      Number(r.bcdInr).toFixed(2), Number(r.swsInr).toFixed(2), Number(r.allocChaInr).toFixed(2),
      Number(r.landedTotalExclIgstInr).toFixed(2), Number(r.landedUnitCostInr).toFixed(2), Number(r.importIgstInr).toFixed(2)
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 76A: 1-Tap Unified Cross-App Global Command Search (EN / हिंदी — All 8 Apps & 109+ Tools)
// ==============================================================================
const HINDI_COMMAND_SYNONYMS = {
  "जीएसटी": ["gst", "gstr", "hsn", "3b", "rcm", "e-invoice"],
  "टैक्स": ["tax", "tds", "194q", "advance", "3cd"],
  "स्टॉक": ["stock", "inventory", "eoq", "godown", "fefo", "shrinkage", "batch"],
  "बैंक": ["bank", "cheque", "cma", "upi", "bg", "lc", "loan"],
  "वेतन": ["payroll", "salary", "fnf", "gratuity", "overtime", "loan", "offer"],
  "स्टील": ["steel", "bbs", "boq", "cement", "build"],
  "गल्ला": ["till", "cashier", "cashbook", "petty"],
  "ग्राहक": ["customer", "win-back", "rfm", "loyalty", "nps", "credit"],
  "रेस्टोरेंट": ["restaurant", "menu", "recipe", "kitchen", "banquet", "swiggy", "zomato"],
  "कैशफ्लो": ["cashflow", "runway", "cash-flow"]
};

export function searchGlobalFlowverseCommands({ query = "", apps = [], tools = [], enabledApps = [] } = {}) {
  const rawQ = String(query || "").trim().toLowerCase();
  const activeSet = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  const expandedTokens = new Set(rawQ ? rawQ.split(/\s+/).filter(Boolean) : []);
  for (const [hi, syns] of Object.entries(HINDI_COMMAND_SYNONYMS)) {
    if (rawQ.includes(hi)) syns.forEach((s) => expandedTokens.add(s));
  }
  const tokens = [...expandedTokens];

  const appResults = (Array.isArray(apps) ? apps : [])
    .filter((a) => {
      if (!tokens.length) return true;
      const hay = `${a.id} ${a.name} ${a.badge || ""} ${a.segment || ""} ${a.description || ""}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    })
    .map((a) => ({
      kind: "APP",
      id: a.id,
      title: a.name,
      subtitle: a.badge || a.segment || "",
      href: a.path,
      unlocked: activeSet.size === 0 || activeSet.has(a.id)
    }));

  const toolResults = (Array.isArray(tools) ? tools : [])
    .filter((t) => {
      if (!tokens.length) return true;
      const hay = `${t.panelId} ${t.title} ${t.ownerApp} ${(t.requiredApps || []).join(" ")}`.toLowerCase();
      return tokens.some((tk) => hay.includes(tk));
    })
    .map((t) => {
      const req = Array.isArray(t.requiredApps) ? t.requiredApps : [];
      const unlocked = req.length === 0 || activeSet.size === 0 || req.some((id) => activeSet.has(id));
      return {
        kind: "TOOL",
        id: t.panelId,
        title: t.title,
        ownerApp: t.ownerApp,
        accountsTab: t.accountsTab || "",
        unlocked
      };
    });

  return {
    query: rawQ,
    appMatchCount: appResults.length,
    toolMatchCount: toolResults.length,
    totalMatches: appResults.length + toolResults.length,
    apps: appResults,
    tools: toolResults.slice(0, 25)
  };
}

// ==============================================================================
// PHASE 76B: Role-Specific Executive Briefing Presets (Owner 9 PM / CA Weekly / Branch Ops)
// ==============================================================================
export function buildExecutiveBriefingPreset({
  presetKey = "OWNER_9PM",
  companyName = "FlowVerse Business",
  todaySalesInr = 0,
  cashUpiCollectedInr = 0,
  overdueReceivablesInr = 0,
  pendingGstTdsInr = 0,
  lowStockSkuCount = 0,
  openSupportTickets = 0
} = {}) {
  const key = ["OWNER_9PM", "CA_WEEKLY", "BRANCH_OPS"].includes(String(presetKey || "OWNER_9PM").toUpperCase())
    ? String(presetKey || "OWNER_9PM").toUpperCase()
    : "OWNER_9PM";
  const inr = (v) => `₹${Math.round(Number(v || 0)).toLocaleString("en-IN")}`;
  const presets = {
    OWNER_9PM: {
      title: "Owner 9 PM Daily Pulse Briefing",
      audience: "Founder / Managing Director",
      bullets: [
        `Today's Consolidated Sales: ${inr(todaySalesInr)} (Cash/UPI Collected: ${inr(cashUpiCollectedInr)})`,
        `Overdue Party Receivables to Follow Up: ${inr(overdueReceivablesInr)}`,
        `Low-Stock / Reorder SKUs Flagged: ${Math.round(Number(lowStockSkuCount || 0))}`,
        `Upcoming Statutory GST/TDS Reserve: ${inr(pendingGstTdsInr)}`
      ]
    },
    CA_WEEKLY: {
      title: "CA Weekly Statutory & Audit Pack Brief",
      audience: "Chartered Accountant / Tax Advisor",
      bullets: [
        `Pending Statutory GST / TDS Challan Reserve: ${inr(pendingGstTdsInr)}`,
        `Run GSTR-2B ITC-Hold Blocker, Table 12 HSN Validator & Sec 194Q/206C(1H) Checks in AccountsFlow-ERP`,
        `Verify Form 3CD Clause 44 & MSME Sec 43B(h) 15d/45d supplier ageing before month close`,
        `Download MCA Rule 3(1) Edit-Log & CA Working-Paper Binder`
      ]
    },
    BRANCH_OPS: {
      title: "Branch Manager Daily Operations Brief",
      audience: "Branch / Depot / Store Manager",
      bullets: [
        `Branch Sales & Collections Today: ${inr(todaySalesInr)} / ${inr(cashUpiCollectedInr)}`,
        `Low-Stock SKUs Requiring Godown Transfer / PO: ${Math.round(Number(lowStockSkuCount || 0))}`,
        `Open Customer Support / Service Tickets: ${Math.round(Number(openSupportTickets || 0))}`,
        `Complete Blind Shift Till Audit & Van-Load Utilization check before dispatch`
      ]
    }
  };
  const chosen = presets[key];
  const whatsappText = [
    `📊 *${chosen.title}* — *${companyName}*`,
    `Audience: ${chosen.audience}`,
    ...chosen.bullets.map((b) => `• ${b}`),
    `— Generated via FlowVerse-ERP 8-App Suite`
  ].join("\n");

  return { presetKey: key, companyName, ...chosen, whatsappText };
}

// ==============================================================================
// PHASE 76C: One-Tap Guided Demo Sandbox Tour Pack (All 8 Integrated Apps)
// ==============================================================================
export const GUIDED_DEMO_TOUR_TRACKS = Object.freeze([
  { appId: "accounts",     appName: "AccountsFlow-ERP",     path: "/accounts/",     minutes: 3, steps: ["Run 90-Day Cashflow Runway (Tab 1)", "Test CGST Rule 88A Set-Off (Tab 7)", "Generate Form 3CD Clause 44 & Asset QR Sheet (Tab 12)"] },
  { appId: "distribution", appName: "DistributionFlow-ERP", path: "/distribution/", minutes: 3, steps: ["Create GST Invoice & E-Way Slip", "Score Beat Coverage & Retailer Credit Limits", "Audit Principal Claims & Secondary SIT"] },
  { appId: "retail",       appName: "RetailFlow POS",       path: "/retail/",       minutes: 2, steps: ["Bill fast counter invoice with UPI QR", "Run Blind Cashier Shift Till Audit", "Review Category GMROI & Loyalty Wallet"] },
  { appId: "stock",        appName: "StockFlow-ERP",        path: "/stock/",        minutes: 3, steps: ["Run Multi-Godown Transfer Optimizer", "Check MOQ/EOQ & Batch-Recall Impact", "Allocate Import Landed Cost (BCD/SWS/CHA)"] },
  { appId: "build",        appName: "BuildFlow-ERP",        path: "/build/",        minutes: 3, steps: ["Estimate BBS Steel Tonnage (d²/162)", "Reconcile BOQ Steel/Cement Wastage", "Track S-Curve Milestones, RA Retention & DLP"] },
  { appId: "restaurant",   appName: "RestaurantFlow",       path: "/restaurant/",   minutes: 2, steps: ["Generate Kitchen Par-Level Daily Indent", "Reconcile Swiggy/Zomato Payouts", "Review Menu Engineering Stars & Banquet Costing"] },
  { appId: "hrms",         appName: "HRMSFlow",             path: "/hrms/",         minutes: 2, steps: ["Print Offer Letter & Indian CTC Breakup", "Run Shift 2x OT & Employee Loan EMI Schedule", "Compute Gratuity & Full-and-Final Settlement"] },
  { appId: "crm",          appName: "CRMSFlow",             path: "/crm/",          minutes: 2, steps: ["Forecast Weighted Stage Pipeline", "Audit Support SLA Escalations & Lead CAC ROI", "Launch Dormant Customer Win-Back Playbook"] },
  { appId: "pharma",       appName: "PharmaRetailFlow-ERP", path: "/pharma/",       minutes: 3, steps: ["Bill Strip & Loose Tablets with Auto-FEFO & GST 2.0 (0%/5%/18%)", "Receive 10+1 Stockist Purchase with Expiry Guard", "Export 3-Year Schedule H1 Register & Cold-Chain Log"] },
  { appId: "pharmadist",   appName: "PharmaDistFlow-ERP",   path: "/pharmadist/",   minutes: 3, steps: ["Bill Retail Chemists with Rule 65(5) Form 20/21 DL Gate & 10+1 Schemes", "Post Principal Company PTS/PTR Inward with 60-Day Expiry Guard", "Track Route Dispatch Cold-Chain Boxes & Chemist Expiry Credit Notes"] }
]);

export function buildGuidedDemoTourPack({ selectedAppId = "all" } = {}) {
  const key = String(selectedAppId || "all").trim().toLowerCase();
  const tracks = key === "all" ? [...GUIDED_DEMO_TOUR_TRACKS] : GUIDED_DEMO_TOUR_TRACKS.filter((t) => t.appId === key);
  const totalMinutes = tracks.reduce((s, t) => s + t.minutes, 0);
  return { selectedAppId: key, trackCount: tracks.length, totalMinutes, tracks };
}
