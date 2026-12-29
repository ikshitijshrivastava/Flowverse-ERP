// FlowVerse-ERP Lazy-Loaded Non-Accounting Operations Engines (v56.0.0 — Track T1)
// Pure deterministic ES module: loaded on demand in browser (/tools/ops-engines.js) & tested directly in Node QA.
export const OPS_ENGINES_VERSION = "56.0.0";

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
