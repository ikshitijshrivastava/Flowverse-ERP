// AccountsFlow-ERP Pure Financial, Statutory & Treasury Engine (v51.0.0)
// Pure deterministic ES module — zero DOM/Firebase side effects; runs identically in Browser (/accounts/) & Node QA.
export const ACCOUNTS_VERSION = "51.0.0";
export const ACCOUNTS_SHORT_VERSION = "v51.0";

export const CASHFLOW_PLAN_KEY_PREFIX = "fv_af_cashflow_v51_";
export const PETTY_CASH_KEY_PREFIX = "fv_af_pettycash_v51_";
export const STATUTORY_FILED_KEY_PREFIX = "fv_af_stat_filed_v51_";
export const YEAREND_CHECKLIST_KEY_PREFIX = "fv_af_yearend_v51_";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function csvSafeCell(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function getAccountsTodayIstIso() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
  const [y, m, d] = String(s).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function diffDays(aIso, bIso) {
  if (!isIsoDate(aIso) || !isIsoDate(bIso)) return 0;
  const [y1, m1, d1] = aIso.split("-").map(Number);
  const [y2, m2, d2] = bIso.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// ==============================================================================
// PHASE 53A: 1-Tap Cashflow Runway & 90-Day Working Capital Forecast
// ==============================================================================
export function computeCashflowRunway90d({
  openingCashInr = 0,
  receivablesDue30dInr = 0,
  payablesDue30dInr = 0,
  monthlyExpectedSalesInr = 0,
  collectionRatePct = 80,
  monthlyVariableCogsPct = 65,
  monthlyFixedOpexInr = 0,
  monthlyEmiInr = 0
} = {}) {
  const openCash = r2(openingCashInr);
  const recv30 = Math.max(0, r2(receivablesDue30dInr));
  const pay30 = Math.max(0, r2(payablesDue30dInr));
  const salesMo = Math.max(0, r2(monthlyExpectedSalesInr));
  const collPct = Math.min(100, Math.max(0, Number(collectionRatePct ?? 80)));
  const cogsPct = Math.min(100, Math.max(0, Number(monthlyVariableCogsPct ?? 65)));
  const fixedMo = Math.max(0, r2(monthlyFixedOpexInr));
  const emiMo = Math.max(0, r2(monthlyEmiInr));

  const monthlyCashInflowInr = r2((salesMo * collPct) / 100);
  const monthlyCogsOutflowInr = r2((salesMo * cogsPct) / 100);
  const monthlyRecurringOutflowInr = r2(monthlyCogsOutflowInr + fixedMo + emiMo);
  const monthlyNetOperatingFlowInr = r2(monthlyCashInflowInr - monthlyRecurringOutflowInr);

  // 30d includes existing receivables/payables settlement; 60d and 90d roll forward recurring net operating cashflow
  const cashDay30Inr = r2(openCash + recv30 - pay30 + monthlyNetOperatingFlowInr);
  const cashDay60Inr = r2(cashDay30Inr + monthlyNetOperatingFlowInr);
  const cashDay90Inr = r2(cashDay60Inr + monthlyNetOperatingFlowInr);

  const netWorkingCapitalGapInr = r2(recv30 - pay30);
  const selfSustaining = monthlyNetOperatingFlowInr >= 0 && cashDay30Inr >= 0;
  const monthlyBurnInr = monthlyNetOperatingFlowInr < 0 ? Math.abs(monthlyNetOperatingFlowInr) : 0;
  const runwayMonths = monthlyBurnInr > 0
    ? Math.max(0, Math.round((Math.max(0, openCash + netWorkingCapitalGapInr) / monthlyBurnInr) * 10) / 10)
    : null;

  let riskStatus = "HEALTHY";
  let tone = "ok";
  let advice = "Cashflow runway is healthy — operating inflows cover monthly OpEx & EMIs.";
  if (cashDay30Inr < 0 || cashDay90Inr < 0 || (runwayMonths !== null && runwayMonths < 2)) {
    riskStatus = "CRITICAL_RUNWAY";
    tone = "error";
    advice = "Projected cash deficit within 90 days — accelerate receivables collection or draw OD/CC buffer.";
  } else if (runwayMonths !== null && runwayMonths < 4) {
    riskStatus = "WATCH";
    tone = "warn";
    advice = "Tight runway (< 4 months) — tighten credit days and trim discretionary spend.";
  }

  return {
    openingCashInr: openCash,
    receivablesDue30dInr: recv30,
    payablesDue30dInr: pay30,
    netWorkingCapitalGapInr,
    monthlyCashInflowInr,
    monthlyRecurringOutflowInr,
    monthlyNetOperatingFlowInr,
    monthlyBurnInr,
    selfSustaining,
    runwayMonths,
    cashDay30Inr,
    cashDay60Inr,
    cashDay90Inr,
    riskStatus,
    tone,
    advice,
    horizons: [
      { label: "Day 30", projectedCashInr: cashDay30Inr, netDeltaInr: r2(cashDay30Inr - openCash) },
      { label: "Day 60", projectedCashInr: cashDay60Inr, netDeltaInr: r2(cashDay60Inr - cashDay30Inr) },
      { label: "Day 90", projectedCashInr: cashDay90Inr, netDeltaInr: r2(cashDay90Inr - cashDay60Inr) }
    ]
  };
}

export function buildCashflowRunwayCsv(plan = {}) {
  const rows = [
    ["Metric", "Amount (INR) / Value"],
    ["Opening Cash & Bank", Number(plan.openingCashInr || 0).toFixed(2)],
    ["Receivables Due (30d)", Number(plan.receivablesDue30dInr || 0).toFixed(2)],
    ["Payables Due (30d)", Number(plan.payablesDue30dInr || 0).toFixed(2)],
    ["Monthly Operating Cash Inflow", Number(plan.monthlyCashInflowInr || 0).toFixed(2)],
    ["Monthly Recurring Outflow (COGS+OpEx+EMI)", Number(plan.monthlyRecurringOutflowInr || 0).toFixed(2)],
    ["Monthly Net Operating Cashflow", Number(plan.monthlyNetOperatingFlowInr || 0).toFixed(2)],
    ["Projected Cash — Day 30", Number(plan.cashDay30Inr || 0).toFixed(2)],
    ["Projected Cash — Day 60", Number(plan.cashDay60Inr || 0).toFixed(2)],
    ["Projected Cash — Day 90", Number(plan.cashDay90Inr || 0).toFixed(2)],
    ["Runway Status", plan.selfSustaining ? "SELF_SUSTAINING" : `${plan.runwayMonths ?? 0} months (${plan.riskStatus || ""})`]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 54A: 1-Tap Petty-Cash & Branch Imprest Voucher Register
// ==============================================================================
export function evaluatePettyCashImprest({
  imprestLimitInr = 15000,
  vouchers = [],
  cashLimitSec40A3Inr = 10000
} = {}) {
  const limitInr = Math.max(0, r2(imprestLimitInr));
  const secLimit = Math.max(1000, r2(cashLimitSec40A3Inr || 10000));

  let totalTopupsInr = 0;
  let totalSpentInr = 0;
  let sec40A3Alerts = 0;
  const byCategory = {};
  const rows = [];

  for (const v of Array.isArray(vouchers) ? vouchers : []) {
    if (!v || typeof v !== "object") continue;
    const type = String(v.type || "EXPENSE").toUpperCase() === "TOPUP" ? "TOPUP" : "EXPENSE";
    const amt = Math.max(0, r2(v.amountInr ?? v.amount ?? 0));
    if (!(amt > 0)) continue;
    const cat = String(v.category || (type === "TOPUP" ? "Imprest Top-Up" : "Misc")).trim();
    const sec40A3Flag = type === "EXPENSE" && amt > secLimit;
    if (type === "TOPUP") {
      totalTopupsInr = r2(totalTopupsInr + amt);
    } else {
      totalSpentInr = r2(totalSpentInr + amt);
      byCategory[cat] = r2((byCategory[cat] || 0) + amt);
      if (sec40A3Flag) sec40A3Alerts += 1;
    }
    rows.push({
      id: String(v.id || `pc_${rows.length + 1}`),
      voucherNo: String(v.voucherNo || `PCV-${String(rows.length + 1).padStart(3, "0")}`).trim().toUpperCase(),
      voucherDate: isIsoDate(v.voucherDate) ? v.voucherDate : getAccountsTodayIstIso(),
      branchName: String(v.branchName || "Main Branch").trim(),
      type,
      category: cat,
      paidTo: String(v.paidTo || "Cash").trim(),
      notes: String(v.notes || "").trim(),
      amountInr: amt,
      sec40A3Flag
    });
  }

  const cashInHandInr = r2(limitInr + totalTopupsInr - totalSpentInr);
  const replenishmentNeededInr = cashInHandInr < limitInr ? r2(limitInr - cashInHandInr) : 0;

  return {
    imprestLimitInr: limitInr,
    voucherCount: rows.length,
    totalTopupsInr,
    totalSpentInr,
    cashInHandInr,
    replenishmentNeededInr,
    sec40A3Alerts,
    byCategory,
    rows
  };
}

export function buildPettyCashCsv(reg = {}) {
  const hdr = ["Voucher No", "Date", "Branch", "Type", "Category", "Paid To", "Amount (INR)", "Sec 40A(3) >₹10k Flag", "Notes"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(reg.rows) ? reg.rows : []) {
    lines.push([
      r.voucherNo, r.voucherDate, r.branchName, r.type, r.category, r.paidTo,
      Number(r.amountInr).toFixed(2), r.sec40A3Flag ? "ALERT (>10000 CASH)" : "OK", r.notes
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 55A: 1-Tap Statutory Compliance Calendar (GST / TDS / PF / ESIC / PT)
// ==============================================================================
export function buildStatutoryComplianceCalendar({
  monthStr = "",
  qrmpEnabled = false,
  hasPfEsic = true,
  filedIds = [],
  todayIso = ""
} = {}) {
  const refToday = isIsoDate(todayIso) ? todayIso : getAccountsTodayIstIso();
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : refToday.slice(0, 7);
  const [yr, mo] = cleanMonth.split("-").map(Number);
  const nextY = mo === 12 ? yr + 1 : yr;
  const nextM = mo === 12 ? 1 : mo + 1;
  const nmStr = `${nextY}-${String(nextM).padStart(2, "0")}`;
  const filedSet = new Set(Array.isArray(filedIds) ? filedIds : []);

  const rawItems = [
    {
      id: `tds281_${cleanMonth}`,
      law: "Income Tax",
      title: "TDS / TCS Deposit (Challan 281)",
      dueDate: mo === 3 ? `${yr}-04-30` : `${nmStr}-07`,
      notes: "194C / 194J / 194I / Salary TDS deposit for the period."
    },
    {
      id: `gstr1_${cleanMonth}`,
      law: "GST",
      title: qrmpEnabled ? "GSTR-1 / IFF Outward Return (QRMP)" : "GSTR-1 Outward Supplies Return",
      dueDate: qrmpEnabled ? `${nmStr}-13` : `${nmStr}-11`,
      notes: qrmpEnabled ? "Monthly IFF or quarterly GSTR-1 by 13th." : "Monthly GSTR-1 filing by 11th of following month."
    },
    ...(hasPfEsic ? [{
      id: `pf_esic_${cleanMonth}`,
      law: "Labour / Payroll",
      title: "EPF & ESIC Monthly ECR Remittance",
      dueDate: `${nmStr}-15`,
      notes: "Monthly PF ECR & ESIC contribution due by 15th."
    }] : []),
    {
      id: `gstr3b_${cleanMonth}`,
      law: "GST",
      title: qrmpEnabled ? "GSTR-3B / PMT-06 Tax Payment (QRMP)" : "GSTR-3B Monthly Summary & Tax Payment",
      dueDate: qrmpEnabled ? `${nmStr}-22` : `${nmStr}-20`,
      notes: "Self-assessed GST liability & ITC offset."
    },
    {
      id: `pt_${cleanMonth}`,
      law: "State PT",
      title: "Professional Tax (PT) Monthly Return",
      dueDate: `${nmStr}-20`,
      notes: "Applicable in KA / MH / WB / TN / GJ / AP / TS (verify state due date)."
    }
  ];

  // Add quarterly Advance Tax reminder for Jun, Sep, Dec, Mar
  if ([6, 9, 12, 3].includes(mo)) {
    const pct = mo === 6 ? "15%" : mo === 9 ? "45%" : mo === 12 ? "75%" : "100%";
    rawItems.push({
      id: `advtax_${cleanMonth}`,
      law: "Income Tax",
      title: `Quarterly Advance Tax Installment (${pct} cumulative)`,
      dueDate: `${yr}-${String(mo).padStart(2, "0")}-15`,
      notes: "Applicable if estimated annual tax liability exceeds ₹10,000."
    });
  }

  let overdueCount = 0;
  let dueSoonCount = 0;
  let filedCount = 0;
  const items = rawItems.map((it) => {
    const isFiled = filedSet.has(it.id);
    const daysLeft = diffDays(refToday, it.dueDate);
    let status = "UPCOMING";
    let tone = "info";
    if (isFiled) {
      status = "FILED";
      tone = "ok";
      filedCount += 1;
    } else if (daysLeft < 0) {
      status = "OVERDUE";
      tone = "error";
      overdueCount += 1;
    } else if (daysLeft <= 5) {
      status = "DUE_SOON";
      tone = "warn";
      dueSoonCount += 1;
    }
    return { ...it, daysLeft, status, tone, isFiled };
  });

  items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return {
    monthStr: cleanMonth,
    totalCount: items.length,
    overdueCount,
    dueSoonCount,
    filedCount,
    items
  };
}

export function buildStatutoryCalendarCsv(cal = {}) {
  const hdr = ["Period", "Law", "Compliance Filing", "Due Date", "Days Left", "Status", "Notes"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const it of Array.isArray(cal.items) ? cal.items : []) {
    lines.push([cal.monthStr || "", it.law, it.title, it.dueDate, it.daysLeft, it.status, it.notes].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 55C: Smart Year-End Books Closing Checklist (Indian CA Audit Pack)
// ==============================================================================
export const YEAR_END_CLOSING_ITEMS = [
  { id: "ye_stock",     area: "Inventory",  title: "Physical Stock Count & Closing Valuation (WAC / FIFO)", critical: true },
  { id: "ye_gstr13b",   area: "GST",        title: "Annual GSTR-1 vs GSTR-3B Outward Tax Reconciliation",  critical: true },
  { id: "ye_gstr2b",    area: "GST",        title: "GSTR-2B Purchase ITC Match & Ineligible ITC Reversal", critical: true },
  { id: "ye_tds",       area: "Income Tax", title: "TDS Challan 281 & Form 26Q / 24Q Reconciliation",      critical: true },
  { id: "ye_43bh",      area: "MSME",       title: "Section 43B(h) Micro & Small Supplier 45-Day Dues Check", critical: true },
  { id: "ye_bank",      area: "Banking",    title: "All Bank Accounts & UPI Statement Closing Recon",      critical: true },
  { id: "ye_dep",       area: "Assets",     title: "Fixed-Asset Register & WDV / SLM Depreciation Entry",  critical: false },
  { id: "ye_petty",     area: "Cash",       title: "Branch Petty-Cash Imprest Count & Sec 40A(3) Review",  critical: false },
  { id: "ye_pdc",       area: "Banking",    title: "Uncleared PDCs / Stale Cheques (>90d) Cut-Off Review", critical: false },
  { id: "ye_loans",     area: "Treasury",   title: "Loan Principal vs Interest Certificate Matching",      critical: false },
  { id: "ye_cn_cutoff", area: "Sales",      title: "Year-End Credit Notes, Sales Returns & Accruals Cut-Off", critical: false },
  { id: "ye_mca_audit", area: "Governance", title: "MCA Rule 3(1) Edit-Log Export & Full JSON Backup",     critical: true }
];

export function evaluateYearEndClosingChecklist({ fyLabel = "FY 2026-27", completedIds = [] } = {}) {
  const doneSet = new Set(Array.isArray(completedIds) ? completedIds : []);
  let doneCount = 0;
  let criticalPendingCount = 0;
  const items = YEAR_END_CLOSING_ITEMS.map((it) => {
    const done = doneSet.has(it.id);
    if (done) doneCount += 1;
    else if (it.critical) criticalPendingCount += 1;
    return { ...it, done };
  });
  const totalCount = items.length;
  const completionPct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const readiness = completionPct === 100 ? "AUDIT_READY" : criticalPendingCount > 0 ? "CRITICAL_ITEMS_PENDING" : "IN_PROGRESS";
  return {
    fyLabel: String(fyLabel || "FY 2026-27").trim(),
    totalCount,
    doneCount,
    criticalPendingCount,
    completionPct,
    readiness,
    items
  };
}

export function buildYearEndChecklistCsv(res = {}) {
  const hdr = ["FY", "Area", "Checklist Task", "Priority", "Completed"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const it of Array.isArray(res.items) ? res.items : []) {
    lines.push([res.fyLabel || "", it.area, it.title, it.critical ? "CRITICAL" : "STANDARD", it.done ? "DONE" : "PENDING"].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
