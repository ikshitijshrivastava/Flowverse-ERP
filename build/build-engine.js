// FlowVerse BuildFlow-ERP Commercial Construction Costing, BOQ, Requisition, Labour, RA Bill & BVA Engine (v27.0.0)
// Pure zero-CDN ESM module — executes identically in Browser & Node.js 24 automated + live Firestore tests!

export const PROJECT_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"];
export const BOQ_CATEGORIES = ["Civil & Earthwork", "Structural / RCC", "Masonry & Plaster", "Electrical", "Plumbing & Sanitary", "Flooring & Finishing", "External / Infra", "Other"];
export const LABOUR_TRADES = ["Mason", "Helper / Mazdoor", "Bar Bender", "Carpenter", "Electrician", "Plumber", "Painter", "Welder", "Site Supervisor"];
export const EXPENSE_HEADS = ["Machinery Hire", "Fuel & Diesel", "Transport & Freight", "Approvals & Permits", "Site Utilities", "Safety & PPE", "Site Overhead"];

export function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function round4(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 10000) / 10000;
}

export function normalizeCode(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._/-]/g, "");
}

export function buildDeterministicKey(prefix, rawRef) {
  const clean = String(rawRef || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 52);
  if (!clean) throw new Error("Reference key is required to build a deterministic record ID.");
  return `${prefix}_${clean}`;
}

export function buildSiteStockDocId(projectId, itemId) {
  const p = String(projectId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const i = String(itemId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  return `ss_${p}__${i}`;
}

/**
 * Validates Project Budget Creation & Computes Total Planned Budget.
 */
export function validateProjectBudget({ code, name, contractValueInr, budgetMaterialInr = 0, budgetLabourInr = 0, budgetSubcontractInr = 0, budgetOverheadInr = 0 }) {
  const cleanCode = normalizeCode(code);
  const cleanName = String(name || "").trim();
  if (!cleanCode || cleanCode.length < 2) return { valid: false, error: "Project Code must be at least 2 characters (e.g., PRJ-01)." };
  if (!cleanName || cleanName.length < 2) return { valid: false, error: "Project Name is required." };

  const contract = Math.max(0, round2(contractValueInr));
  const bMat = Math.max(0, round2(budgetMaterialInr));
  const bLab = Math.max(0, round2(budgetLabourInr));
  const bSub = Math.max(0, round2(budgetSubcontractInr));
  const bOvh = Math.max(0, round2(budgetOverheadInr));
  const totalBudgetInr = round2(bMat + bLab + bSub + bOvh);

  if (totalBudgetInr <= 0) {
    return { valid: false, error: "Total Project Budget must be greater than ₹0 across Material, Labour, Subcontract, or Overhead." };
  }
  const plannedMarginInr = round2(contract - totalBudgetInr);
  const plannedMarginPct = contract > 0 ? round2((plannedMarginInr / contract) * 100) : 0;

  return {
    valid: true,
    error: "",
    code: cleanCode,
    name: cleanName,
    contractValueInr: contract,
    budgetMaterialInr: bMat,
    budgetLabourInr: bLab,
    budgetSubcontractInr: bSub,
    budgetOverheadInr: bOvh,
    totalBudgetInr,
    plannedMarginInr,
    plannedMarginPct
  };
}

/**
 * Computes BOQ Item Totals including Approved Variations & Physical Completion %.
 */
export function computeBoqLineMetrics(boqItem) {
  const baseQty = Math.max(0, round4(boqItem.boqQty || 0));
  const varQty = round4(boqItem.variationQty || 0);
  const revisedQty = Math.max(0, round4(baseQty + varQty));
  const unitRate = Math.max(0, round2(boqItem.unitRate || 0));
  const executedQty = Math.max(0, round4(boqItem.executedQty || 0));
  const budgetedAmt = round2(revisedQty * unitRate);
  const executedAmt = round2(executedQty * unitRate);
  const completionPct = revisedQty > 0 ? Math.min(100, round2((executedQty / revisedQty) * 100)) : 0;
  const overExecuted = executedQty > revisedQty;

  return {
    baseQty,
    variationQty: varQty,
    revisedQty,
    unitRate,
    executedQty,
    budgetedAmt,
    executedAmt,
    completionPct,
    overExecuted
  };
}

/**
 * Validates Material Requisition Status Transitions (Enforces Maker-Checker Approval Workflow!).
 */
export function validateRequisitionTransition({ currentStatus, nextStatus, actorCanApprove = false, actorCanIssue = false }) {
  const cur = String(currentStatus || "PENDING").toUpperCase();
  const nxt = String(nextStatus || "").toUpperCase();

  if (cur === "PENDING" && (nxt === "APPROVED" || nxt === "REJECTED")) {
    if (!actorCanApprove) {
      return { valid: false, error: "Only Project Manager or Business Owner can approve or reject material requisitions." };
    }
    return { valid: true, error: "" };
  }
  if (cur === "APPROVED" && nxt === "ISSUED") {
    if (!actorCanIssue) {
      return { valid: false, error: "Only Manager, Owner, or Storekeeper can issue approved requisitions from StockFlow." };
    }
    return { valid: true, error: "" };
  }
  if (cur === "ISSUED") {
    return { valid: false, error: "This requisition has already been issued from StockFlow (duplicate issue blocked)." };
  }
  if (cur === "REJECTED") {
    return { valid: false, error: "Cannot issue a rejected requisition. Raise a new requisition instead." };
  }
  return { valid: false, error: `Invalid requisition transition: ${cur} → ${nxt}. Requisitions must be APPROVED before ISSUED.` };
}

/**
 * Validates Site Material Movement (Receipt, Consumption, Return to StockFlow, Physical Reconciliation).
 * Strictly prevents negative site stock!
 */
export function applySiteStockMovement({ currentQty = 0, avgUnitCost = 0, direction, qty, unitCost = 0 }) {
  const cur = round4(Number(currentQty || 0));
  const q = round4(Number(qty || 0));
  if (!Number.isFinite(q) || q <= 0) {
    return { ok: false, error: "Quantity must be greater than 0." };
  }
  const curCost = round4(Number(avgUnitCost || 0));

  if (direction === "IN") {
    const inCost = unitCost > 0 ? round4(unitCost) : curCost;
    const nextQty = round4(cur + q);
    const nextAvg = nextQty > 0 ? round4((cur * curCost + q * inCost) / nextQty) : inCost;
    return {
      ok: true,
      error: "",
      nextQty,
      nextAvgCost: nextAvg,
      valueDeltaInr: round2(q * inCost),
      stockValueInr: round2(nextQty * nextAvg)
    };
  }

  if (direction === "OUT") {
    if (cur < q) {
      return { ok: false, error: `Insufficient site stock: available ${cur}, requested ${q}. Negative site stock is prohibited.` };
    }
    const nextQty = round4(cur - q);
    const costConsumedInr = round2(q * curCost);
    return {
      ok: true,
      error: "",
      nextQty,
      nextAvgCost: curCost,
      costConsumedInr,
      valueDeltaInr: round2(-costConsumedInr),
      stockValueInr: round2(nextQty * curCost)
    };
  }

  return { ok: false, error: `Unsupported site stock direction "${direction}".` };
}

/**
 * Computes Indian Construction Labour Daily Wages (Present=1.0, Half-Day=0.5, Absent=0 + Overtime Hours).
 */
export function computeLabourWageSheet(entries = []) {
  let totalWorkers = 0;
  let totalManDays = 0;
  let totalOtHours = 0;
  let totalWageInr = 0;

  const computed = (entries || []).map((e) => {
    const workers = Math.max(0, Math.round(Number(e.workerCount ?? 1)));
    const status = String(e.attendance || "PRESENT").toUpperCase();
    const dayFactor = status === "PRESENT" ? 1 : status === "HALF_DAY" ? 0.5 : 0;
    const dailyRate = Math.max(0, round2(e.dailyRateInr || 0));
    const otHours = status === "ABSENT" ? 0 : Math.max(0, round2(e.otHours || 0));
    const hourlyOtRate = e.otRatePerHr !== undefined && Number(e.otRatePerHr) > 0
      ? round2(e.otRatePerHr)
      : round2(dailyRate / 8);

    const manDays = round2(workers * dayFactor);
    const baseWageInr = round2(manDays * dailyRate);
    const otWageInr = round2(workers * otHours * hourlyOtRate);
    const lineWageInr = round2(baseWageInr + otWageInr);

    totalWorkers += workers;
    totalManDays = round2(totalManDays + manDays);
    totalOtHours = round2(totalOtHours + workers * otHours);
    totalWageInr = round2(totalWageInr + lineWageInr);

    return {
      ...e,
      workerCount: workers,
      attendance: status,
      dailyRateInr: dailyRate,
      otHours,
      manDays,
      baseWageInr,
      otWageInr,
      lineWageInr
    };
  });

  return {
    entries: computed,
    totalWorkers,
    totalManDays,
    totalOtHours,
    totalWageInr
  };
}

/**
 * Computes Contractor Running Account (RA) Bill with Indian GST, Retention Money & Section 194C TDS!
 * Standard Indian Construction Practice:
 *   - Gross Certified Work = workValueInr
 *   - GST = workValueInr * gstRate%
 *   - Retention Held = workValueInr * retentionPct% (typically 5%)
 *   - TDS (Sec 194C: 1% Ind/HUF or 2% Company) = workValueInr * tdsPct%
 *   - Net Payable Now = Gross + GST - Retention - TDS
 */
export function computeContractorRaBill({ workValueInr, gstRate = 18, retentionPct = 5, tdsPct = 2 }) {
  const gross = Math.max(0, round2(workValueInr));
  if (gross <= 0) return { valid: false, error: "Certified work value must be greater than ₹0." };

  const safeGst = Math.min(28, Math.max(0, Number(gstRate || 0)));
  const safeRet = Math.min(25, Math.max(0, Number(retentionPct || 0)));
  const safeTds = Math.min(10, Math.max(0, Number(tdsPct || 0)));

  const gstAmtInr = round2((gross * safeGst) / 100);
  const retentionInr = round2((gross * safeRet) / 100);
  const tdsInr = round2((gross * safeTds) / 100);
  const grossWithGstInr = round2(gross + gstAmtInr);
  const netPayableInr = Math.round(Math.max(0, grossWithGstInr - retentionInr - tdsInr));

  return {
    valid: true,
    error: "",
    workValueInr: gross,
    gstRate: safeGst,
    gstAmtInr,
    grossWithGstInr,
    retentionPct: safeRet,
    retentionInr,
    tdsPct: safeTds,
    tdsInr,
    netPayableInr
  };
}

/**
 * Verifies Site Stock Ledger Integrity (replays immutable site_ledger vs live site_stock docs).
 */
export function verifySiteStockIntegrity(siteStocks = [], siteLedger = []) {
  const expected = {};
  for (const e of siteLedger) {
    const key = buildSiteStockDocId(e.projectId, e.itemId);
    expected[key] = round4((expected[key] || 0) + Number(e.qtyIn || 0) - Number(e.qtyOut || 0));
  }
  const discrepancies = [];
  const seenKeys = new Set();
  for (const s of siteStocks) {
    const key = s.id || buildSiteStockDocId(s.projectId, s.itemId);
    seenKeys.add(key);
    const live = round4(Number(s.qtyOnSite || 0));
    const led = round4(Number(expected[key] || 0));
    if (Math.abs(live - led) > 0.001) {
      discrepancies.push({ key, projectId: s.projectId, itemName: s.itemName || s.itemId, liveQty: live, ledgerQty: led, variance: round4(live - led) });
    }
  }
  for (const [key, led] of Object.entries(expected)) {
    if (!seenKeys.has(key) && Math.abs(led) > 0.001) {
      discrepancies.push({ key, liveQty: 0, ledgerQty: led, variance: round4(-led) });
    }
  }
  return { reconciled: discrepancies.length === 0, discrepancyCount: discrepancies.length, discrepancies };
}

/**
 * Comprehensive Project-Wise Budget vs Actual (BVA), Completion % & Profitability Analyzer.
 */
export function computeProjectBvaAndProfitability({
  project,
  boqItems = [],
  materialIssues = [],
  labourLogs = [],
  expenses = [],
  raBills = []
}) {
  const pid = project.id;
  const pBoq = boqItems.filter((b) => b.projectId === pid);
  const pNameLow = String(project.name || "").trim().toLowerCase();
  const pCodeLow = String(project.code || "").trim().toLowerCase();
  const pMat = materialIssues.filter((m) => {
    if (String(m.status || "").toUpperCase() === "REVERSED") return false;
    if (m.projectId === pid) return true;
    const mn = String(m.projectName || "").trim().toLowerCase();
    return Boolean(mn && (mn === pNameLow || mn === pCodeLow));
  });
  const pLab = labourLogs.filter((l) => l.projectId === pid && String(l.status || "").toUpperCase() !== "REVERSED");
  const pExp = expenses.filter((e) => e.projectId === pid && String(e.status || "").toUpperCase() !== "REVERSED");
  const pRa = raBills.filter((r) => r.projectId === pid && String(r.status || "").toUpperCase() !== "REVERSED");

  // Physical Completion % weighted by BOQ value
  let boqTotalValue = 0;
  let boqExecutedValue = 0;
  for (const b of pBoq) {
    const m = computeBoqLineMetrics(b);
    boqTotalValue = round2(boqTotalValue + m.budgetedAmt);
    boqExecutedValue = round2(boqExecutedValue + m.executedAmt);
  }
  const completionPct = boqTotalValue > 0 ? Math.min(100, round2((boqExecutedValue / boqTotalValue) * 100)) : Number(project.manualCompletionPct || 0);

  // Actual Costs by Head (excluding reversed records!)
  const actualMaterialInr = round2(pMat.reduce((s, m) => s + Number(m.totalCostInr || 0), 0));
  const actualLabourInr = round2(pLab.reduce((s, l) => s + Number(l.totalWageInr || 0), 0));
  const actualSubcontractInr = round2(pRa.reduce((s, r) => s + Number(r.workValueInr || 0), 0));
  const actualOverheadInr = round2(pExp.reduce((s, e) => s + Number(e.amountInr || 0), 0));
  const totalActualCostInr = round2(actualMaterialInr + actualLabourInr + actualSubcontractInr + actualOverheadInr);

  const budgetMaterialInr = round2(project.budgetMaterialInr || 0);
  const budgetLabourInr = round2(project.budgetLabourInr || 0);
  const budgetSubcontractInr = round2(project.budgetSubcontractInr || 0);
  const budgetOverheadInr = round2(project.budgetOverheadInr || 0);
  const totalBudgetInr = round2(budgetMaterialInr + budgetLabourInr + budgetSubcontractInr + budgetOverheadInr);
  const contractValueInr = round2(project.contractValueInr || 0);

  const heads = [
    { head: "Material", budget: budgetMaterialInr, actual: actualMaterialInr },
    { head: "Labour", budget: budgetLabourInr, actual: actualLabourInr },
    { head: "Subcontract / RA", budget: budgetSubcontractInr, actual: actualSubcontractInr },
    { head: "Site Overhead", budget: budgetOverheadInr, actual: actualOverheadInr }
  ].map((h) => {
    const variance = round2(h.budget - h.actual); // positive = under budget (savings), negative = overrun
    const utilPct = h.budget > 0 ? round2((h.actual / h.budget) * 100) : h.actual > 0 ? 100 : 0;
    return { ...h, variance, utilPct, overBudget: h.actual > h.budget };
  });

  const budgetVarianceInr = round2(totalBudgetInr - totalActualCostInr);
  const budgetUtilPct = totalBudgetInr > 0 ? round2((totalActualCostInr / totalBudgetInr) * 100) : 0;

  // Earned Value (Revenue earned at current completion %) & Projected Profitability
  const earnedRevenueInr = boqExecutedValue > 0
    ? boqExecutedValue
    : round2((contractValueInr * completionPct) / 100);
  const currentProfitInr = round2(earnedRevenueInr - totalActualCostInr);
  const projectedFinalProfitInr = round2(contractValueInr - Math.max(totalBudgetInr, totalActualCostInr));
  const projectedMarginPct = contractValueInr > 0 ? round2((projectedFinalProfitInr / contractValueInr) * 100) : 0;

  const overBudgetHeads = heads.filter((h) => h.overBudget).map((h) => h.head);

  return {
    projectId: pid,
    code: project.code || pid,
    name: project.name || "",
    status: project.status || "ACTIVE",
    contractValueInr,
    boqTotalValue,
    boqExecutedValue,
    completionPct,
    totalBudgetInr,
    totalActualCostInr,
    budgetVarianceInr,
    budgetUtilPct,
    isOverBudget: totalActualCostInr > totalBudgetInr,
    overBudgetHeads,
    earnedRevenueInr,
    currentProfitInr,
    projectedFinalProfitInr,
    projectedMarginPct,
    heads
  };
}
