// AccountsFlow-ERP Pure Financial, Statutory & Treasury Engine (v52.1.0)
// Pure deterministic ES module — zero DOM/Firebase side effects; runs identically in Browser (/accounts/) & Node QA.
export const ACCOUNTS_VERSION = "52.1.0";
export const ACCOUNTS_SHORT_VERSION = "v52.1";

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

// ===== v52.0 PHASE 56: CA AUDIT WORKING-PAPER BINDER, BANK CHEQUE & PAYMENT ADVICE, MSME UDYAM 43B(h) =====
export const MSME_UDYAM_KEY_PREFIX = "fv_af_msme_udyam_v52_";

function escHtmlLocal(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---- Phase 56A: 1-Tap CA Audit Working-Paper Binder ----
export function parseTrialBalanceLines(rawText = "") {
  const txt = String(rawText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const num = (v) => {
    const n = Number(String(v || "0").replace(/[₹,\s]/g, ""));
    return Number.isFinite(n) ? r2(n) : 0;
  };
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && low.includes("ledger") && (low.includes("debit") || low.includes("credit"))) continue;
    const c = lines[i].split(",").map((s) => s.trim());
    if (c.length < 3) continue;
    const ledgerName = c[0];
    if (!ledgerName) continue;
    const group = c.length >= 4 ? (c[1] || "General") : "General";
    const debitInr = Math.max(0, num(c.length >= 4 ? c[2] : c[1]));
    const creditInr = Math.max(0, num(c.length >= 4 ? c[3] : c[2]));
    out.push({ ledgerName, group, debitInr, creditInr });
  }
  return out;
}

export function buildCaAuditWorkingPaperBinder({
  companyName = "FlowVerse Business",
  fyLabel = "FY 2026-27",
  trialBalanceRows = [],
  mcaEditLogCount = 0,
  gstAnnualVarianceInr = 0,
  tdsPendingInr = 0
} = {}) {
  let totalDebitInr = 0;
  let totalCreditInr = 0;
  const rows = [];
  const scrutinyFlags = [];

  for (const row of Array.isArray(trialBalanceRows) ? trialBalanceRows : []) {
    if (!row || !String(row.ledgerName || "").trim()) continue;
    const dr = Math.max(0, r2(row.debitInr ?? 0));
    const cr = Math.max(0, r2(row.creditInr ?? 0));
    totalDebitInr = r2(totalDebitInr + dr);
    totalCreditInr = r2(totalCreditInr + cr);
    const name = String(row.ledgerName).trim();
    const grp = String(row.group || "General").trim();
    if (dr > 0 && cr > 0) {
      scrutinyFlags.push(`Ledger "${name}" carries both Debit & Credit closing balances — verify net balance.`);
    }
    if (/suspense/i.test(name) && (dr > 0 || cr > 0)) {
      scrutinyFlags.push(`Suspense ledger "${name}" is non-zero (₹${(dr || cr).toLocaleString("en-IN")}) — clear before audit sign-off.`);
    }
    rows.push({ ledgerName: name, group: grp, debitInr: dr, creditInr: cr });
  }

  const differenceInr = r2(totalDebitInr - totalCreditInr);
  const isBalanced = rows.length > 0 && Math.abs(differenceInr) < 0.01;
  if (!isBalanced && rows.length > 0) {
    scrutinyFlags.unshift(`Trial Balance mismatch of ₹${Math.abs(differenceInr).toFixed(2)} (${differenceInr > 0 ? "Debit excess" : "Credit excess"}).`);
  }
  const gstVar = r2(gstAnnualVarianceInr || 0);
  if (Math.abs(gstVar) > 10) {
    scrutinyFlags.push(`GSTR-1 vs GSTR-3B variance of ₹${Math.abs(gstVar).toFixed(2)} requires reconciliation / DRC-03 check.`);
  }
  const tdsPend = Math.max(0, r2(tdsPendingInr || 0));
  if (tdsPend > 0) {
    scrutinyFlags.push(`Pending TDS Challan 281 liability of ₹${tdsPend.toFixed(2)} must be deposited before Form 26Q filing.`);
  }

  const mcaCount = Math.max(0, Math.round(Number(mcaEditLogCount || 0)));
  const auditReadiness = isBalanced && scrutinyFlags.length === 0 ? "READY_FOR_CA_SIGN_OFF" : "SCRUTINY_ITEMS_OPEN";

  return {
    companyName: String(companyName || "FlowVerse Business").trim(),
    fyLabel: String(fyLabel || "FY 2026-27").trim(),
    ledgerCount: rows.length,
    totalDebitInr,
    totalCreditInr,
    differenceInr,
    isBalanced,
    mcaEditLogCount: mcaCount,
    gstAnnualVarianceInr: gstVar,
    tdsPendingInr: tdsPend,
    scrutinyFlagCount: scrutinyFlags.length,
    scrutinyFlags,
    auditReadiness,
    rows
  };
}

export function buildCaAuditBinderPrintableHtml(binder = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const trRows = (Array.isArray(binder.rows) ? binder.rows : [])
    .map((r) => `<tr><td>${escHtmlLocal(r.ledgerName)}</td><td>${escHtmlLocal(r.group)}</td><td class="num">${r.debitInr ? inr(r.debitInr) : "—"}</td><td class="num">${r.creditInr ? inr(r.creditInr) : "—"}</td></tr>`)
    .join("");
  const flagsHtml = (Array.isArray(binder.scrutinyFlags) && binder.scrutinyFlags.length)
    ? `<ul>${binder.scrutinyFlags.map((f) => `<li>${escHtmlLocal(f)}</li>`).join("")}</ul>`
    : `<p style="color:#15803d;font-weight:700;">Zero scrutiny exceptions — Trial Balance &amp; statutory checks balanced.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CA Audit Working-Paper Binder — ${escHtmlLocal(binder.companyName || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1D4ED8;padding-bottom:10px;margin-bottom:14px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:800}
.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;margin-top:12px;font-size:12px}</style></head>
<body>
<div class="hdr">
  <div><h2 style="margin:0;">CA AUDIT WORKING-PAPER BINDER</h2><div style="font-size:12px;color:#475569;">${escHtmlLocal(binder.companyName || "")} · ${escHtmlLocal(binder.fyLabel || "")} · AccountsFlow-ERP</div></div>
  <div style="text-align:right;font-size:12px;">Status: <strong>${escHtmlLocal(binder.auditReadiness || "")}</strong><br>MCA Rule 3(1) Edit Logs: <strong>${binder.mcaEditLogCount || 0}</strong></div>
</div>
<table>
  <thead><tr><th>Ledger Account</th><th>Group</th><th class="num">Closing Debit (₹)</th><th class="num">Closing Credit (₹)</th></tr></thead>
  <tbody>
    ${trRows || '<tr><td colspan="4">No trial balance ledgers supplied.</td></tr>'}
    <tr class="tot"><td colspan="2">TRIAL BALANCE TOTAL (${binder.isBalanced ? "BALANCED ✔" : "DIFF: " + inr(binder.differenceInr)})</td><td class="num">${inr(binder.totalDebitInr)}</td><td class="num">${inr(binder.totalCreditInr)}</td></tr>
  </tbody>
</table>
<div class="box"><strong>Scrutiny &amp; Statutory Notes:</strong>${flagsHtml}</div>
</body></html>`;
}

export function buildCaAuditBinderCsv(binder = {}) {
  const hdr = ["FY", "Ledger Account", "Group", "Closing Debit (INR)", "Closing Credit (INR)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(binder.rows) ? binder.rows : []) {
    lines.push([binder.fyLabel || "", r.ledgerName, r.group, Number(r.debitInr).toFixed(2), Number(r.creditInr).toFixed(2)].map(csvSafeCell).join(","));
  }
  lines.push([binder.fyLabel || "", "TOTAL", binder.isBalanced ? "BALANCED" : "MISMATCH", Number(binder.totalDebitInr || 0).toFixed(2), Number(binder.totalCreditInr || 0).toFixed(2)].map(csvSafeCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 56B: Automated Bank Cheque-Printing & Payment Advice Generator ----
export function numberToIndianRupeesWords(amountInr = 0) {
  const val = Math.max(0, r2(amountInr));
  const rupees = Math.floor(val);
  const paise = Math.round((val - rupees) * 100);
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (n) => {
    if (n < 20) return ones[n];
    const t = Math.floor(n / 10);
    const o = n % 10;
    return tens[t] + (o ? " " + ones[o] : "");
  };
  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return (h ? ones[h] + " Hundred" : "") + (h && rem ? " " : "") + (rem ? twoDigits(rem) : "");
  };
  const intToIndianWords = (num) => {
    if (num === 0) return "Zero";
    const parts = [];
    const crore = Math.floor(num / 10000000);
    const lakh = Math.floor((num % 10000000) / 100000);
    const thousand = Math.floor((num % 100000) / 1000);
    const rest = num % 1000;
    if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest) parts.push(threeDigits(rest));
    return parts.join(" ");
  };

  let str = `Rupees ${intToIndianWords(rupees)}`;
  if (paise > 0) str += ` and ${twoDigits(paise)} Paise`;
  return `${str} Only`;
}

export function buildBankChequeAndAdvice({
  payerCompany = "FlowVerse Business",
  payeeName = "Vendor Name",
  bankName = "HDFC Bank",
  accountNoLast4 = "1234",
  chequeNo = "000101",
  chequeDate = "",
  amountInr = 0,
  invoiceRef = "",
  tdsDeductedInr = 0,
  accountPayeeOnly = true
} = {}) {
  const amt = Math.max(0, r2(amountInr));
  const tds = Math.max(0, r2(tdsDeductedInr));
  const grossSettledInr = r2(amt + tds);
  const dt = isIsoDate(chequeDate) ? chequeDate : getAccountsTodayIstIso();
  const [yyyy, mm, dd] = dt.split("-");
  return {
    payerCompany: String(payerCompany || "FlowVerse Business").trim(),
    payeeName: String(payeeName || "Payee").trim(),
    bankName: String(bankName || "Bank").trim(),
    accountNoLast4: String(accountNoLast4 || "XXXX").replace(/[^0-9X]/g, "").slice(-4) || "XXXX",
    chequeNo: String(chequeNo || "000101").replace(/[^0-9A-Za-z-]/g, "").slice(0, 12),
    chequeDate: dt,
    chequeDateDigits: `${dd}${mm}${yyyy}`,
    amountInr: amt,
    tdsDeductedInr: tds,
    grossSettledInr,
    amountInWords: numberToIndianRupeesWords(amt),
    invoiceRef: String(invoiceRef || "").trim(),
    accountPayeeOnly: Boolean(accountPayeeOnly)
  };
}

export function buildChequeAdvicePrintableHtml(adv = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cheque &amp; Payment Advice — ${escHtmlLocal(adv.chequeNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.chq{border:2px dashed #1D4ED8;border-radius:12px;padding:18px 20px;background:#f8fafc;position:relative;margin-bottom:20px}
.ac{position:absolute;top:10px;left:12px;border-top:2px solid #0B1120;border-bottom:2px solid #0B1120;font-size:10px;font-weight:900;padding:2px 6px;transform:rotate(-14deg)}
.adv{border:1px solid #cbd5e1;border-radius:12px;padding:16px 18px}
table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}</style></head>
<body>
<div class="chq">
  ${adv.accountPayeeOnly ? '<div class="ac">A/C PAYEE ONLY</div>' : ""}
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
    <strong style="margin-left:90px;">${escHtmlLocal(adv.bankName || "")} (A/c •••• ${escHtmlLocal(adv.accountNoLast4 || "XXXX")})</strong>
    <div style="font-family:monospace;font-size:14px;letter-spacing:3px;border:1px solid #94a3b8;padding:4px 8px;background:#fff;">${escHtmlLocal(adv.chequeDateDigits || "")}</div>
  </div>
  <div style="margin:8px 0;font-size:13.5px;"><strong>PAY:</strong> ${escHtmlLocal(adv.payeeName || "")}</div>
  <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;margin:10px 0;">
    <div style="font-size:13px;flex:1;"><strong>RUPEES:</strong> ${escHtmlLocal(adv.amountInWords || "")}</div>
    <div style="border:2px solid #0B1120;padding:6px 12px;font-size:16px;font-weight:900;background:#fff;">${inr(adv.amountInr)} /-</div>
  </div>
  <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#475569;margin-top:18px;">
    <span>Cheque No: <strong>#${escHtmlLocal(adv.chequeNo || "")}</strong></span>
    <span>For <strong>${escHtmlLocal(adv.payerCompany || "")}</strong> · Authorised Signatory</span>
  </div>
</div>
<div class="adv">
  <h3 style="margin:0 0 6px;">REMITTANCE / PAYMENT ADVICE</h3>
  <div style="font-size:12px;color:#475569;">Issued by <strong>${escHtmlLocal(adv.payerCompany || "")}</strong> to <strong>${escHtmlLocal(adv.payeeName || "")}</strong> on ${escHtmlLocal(adv.chequeDate || "")}</div>
  <table>
    <thead><tr><th>Invoice / Bill Reference</th><th class="num">Gross Bill (₹)</th><th class="num">TDS Deducted (₹)</th><th class="num">Net Cheque Paid (₹)</th></tr></thead>
    <tbody><tr><td>${escHtmlLocal(adv.invoiceRef || "On Account Settlement")}</td><td class="num">${inr(adv.grossSettledInr)}</td><td class="num">${inr(adv.tdsDeductedInr)}</td><td class="num"><strong>${inr(adv.amountInr)}</strong></td></tr></tbody>
  </table>
</div>
</body></html>`;
}

export function buildPaymentAdviceWhatsAppText(adv = {}) {
  const amt = `₹${Number(adv.amountInr || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    `Namaste ${adv.payeeName || "Partner"},`,
    `*Payment Advice* from *${adv.payerCompany || "Business"}*:`,
    `• Cheque No: *#${adv.chequeNo || ""}* (${adv.bankName || "Bank"}) dated *${adv.chequeDate || ""}*`,
    `• Net Paid: *${amt}*${adv.tdsDeductedInr > 0 ? ` (after ₹${Number(adv.tdsDeductedInr).toLocaleString("en-IN")} TDS)` : ""}`,
    adv.invoiceRef ? `• Bill Ref: *${adv.invoiceRef}*` : "",
    `Kindly acknowledge receipt. Thank you!`
  ].filter(Boolean).join("\n");
}

// ---- Phase 56C: Smart MSME Udyam / 43B(h) Vendor Declaration Tracker ----
export function isValidUdyamNumber(raw = "") {
  const s = String(raw || "").trim().toUpperCase();
  return /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(s);
}

export function evaluateMsmeUdyamVendorTracker(vendors = [], todayIso = "") {
  const refToday = isIsoDate(todayIso) ? todayIso : getAccountsTodayIstIso();
  let microSmallCount = 0;
  let declarationMissingCount = 0;
  let sec43bhOverdueCount = 0;
  let sec43bhExposureInr = 0;
  const rows = [];

  for (const v of Array.isArray(vendors) ? vendors : []) {
    if (!v || !String(v.vendorName || "").trim()) continue;
    const udyamNo = String(v.udyamNo || "").trim().toUpperCase();
    const udyamValid = isValidUdyamNumber(udyamNo);
    const tierRaw = String(v.msmeTier || "DECLARATION_PENDING").trim().toUpperCase();
    const msmeTier = ["MICRO", "SMALL", "MEDIUM", "NON_MSME", "DECLARATION_PENDING"].includes(tierRaw) ? tierRaw : "DECLARATION_PENDING";
    // Under Income Tax Sec 43B(h), mandatory 15d/45d rule applies strictly to MICRO & SMALL enterprises (NOT Medium or Non-MSME)
    const sec43bhApplicable = msmeTier === "MICRO" || msmeTier === "SMALL";
    if (sec43bhApplicable) microSmallCount += 1;
    if (msmeTier === "DECLARATION_PENDING") declarationMissingCount += 1;

    const hasWrittenAgreement = Boolean(v.hasWrittenAgreement);
    const maxCreditDays = sec43bhApplicable ? (hasWrittenAgreement ? 45 : 15) : 90;
    const unpaidInr = Math.max(0, r2(v.unpaidAmountInr ?? 0));
    const oldestBillDate = isIsoDate(v.oldestBillDate) ? v.oldestBillDate : refToday;
    const ageDays = unpaidInr > 0 ? Math.max(0, diffDays(oldestBillDate, refToday)) : 0;

    let status = "COMPLIANT";
    let tone = "ok";
    if (sec43bhApplicable && unpaidInr > 0 && ageDays > maxCreditDays) {
      status = "SEC_43BH_OVERDUE";
      tone = "error";
      sec43bhOverdueCount += 1;
      sec43bhExposureInr = r2(sec43bhExposureInr + unpaidInr);
    } else if (msmeTier === "DECLARATION_PENDING") {
      status = "DECLARATION_REQUIRED";
      tone = "warn";
    } else if (sec43bhApplicable && !udyamValid) {
      status = "VERIFY_UDYAM_NO";
      tone = "warn";
    } else if (sec43bhApplicable && unpaidInr > 0 && ageDays >= maxCreditDays - 5) {
      status = "DUE_SOON_43BH";
      tone = "warn";
    }

    rows.push({
      id: String(v.id || `msme_${rows.length + 1}`),
      vendorName: String(v.vendorName).trim(),
      vendorPhone: String(v.vendorPhone || "").trim(),
      udyamNo: udyamNo || "PENDING",
      udyamValid,
      msmeTier,
      sec43bhApplicable,
      hasWrittenAgreement,
      maxCreditDays,
      unpaidAmountInr: unpaidInr,
      oldestBillDate,
      ageDays,
      status,
      tone
    });
  }

  const rank = { SEC_43BH_OVERDUE: 0, DUE_SOON_43BH: 1, DECLARATION_REQUIRED: 2, VERIFY_UDYAM_NO: 3, COMPLIANT: 4 };
  rows.sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || b.unpaidAmountInr - a.unpaidAmountInr);

  return {
    vendorCount: rows.length,
    microSmallCount,
    declarationMissingCount,
    sec43bhOverdueCount,
    sec43bhExposureInr,
    rows
  };
}

export function buildMsmeUdyamCsv(res = {}) {
  const hdr = ["Vendor Name", "MSME Tier", "Udyam Reg No", "Valid Format", "43B(h) Applicable", "Limit Days", "Oldest Bill", "Age Days", "Unpaid (INR)", "Compliance Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.vendorName, r.msmeTier, r.udyamNo, r.udyamValid ? "YES" : "NO",
      r.sec43bhApplicable ? "YES" : "NO", r.maxCreditDays, r.oldestBillDate, r.ageDays,
      Number(r.unpaidAmountInr).toFixed(2), r.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
