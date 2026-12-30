// AccountsFlow-ERP Pure Financial, Statutory & Treasury Engine (v67.0.0)
// Pure deterministic ES module — zero DOM/Firebase side effects; runs identically in Browser (/accounts/) & Node QA.
export const ACCOUNTS_VERSION = "67.0.0";
export const ACCOUNTS_SHORT_VERSION = "v67.0";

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
      notes: "Sec 393 IT Act 2025 (formerly 194C/194J/194I/194Q) & Salary TDS deposit (Rule 218)."
    },
    {
      id: `gstr1_${cleanMonth}`,
      law: "GST",
      title: qrmpEnabled ? "GSTR-1 / IFF Outward Return (QRMP)" : "GSTR-1 Outward Supplies Return",
      dueDate: qrmpEnabled ? `${nmStr}-13` : `${nmStr}-11`,
      notes: qrmpEnabled ? "Monthly IFF or quarterly GSTR-1 by 13th (₹10Cr+ must upload E-Invoice IRN within 30 days)." : "Monthly GSTR-1 by 11th (Table 12 B2B/B2C split; ₹10Cr+ 30-day IRN rule)."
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
      notes: "Complete mandatory GST IMS (Accept/Reject/Pending) before 14th GSTR-2B freeze, then file GSTR-3B (Rule 88A)."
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
    // Under Income-tax Act 2025 Sec 37(2)(g) (formerly Sec 43B(h) IT Act 1961), mandatory 15d/45d rule applies strictly to MICRO & SMALL manufacturers/services (NOT Medium or pure Traders)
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

// ===== v53.0 PHASE 59: GSTR-3B RULE 88A ITC SET-OFF, ADVANCE TAX ESTIMATOR & BG/LC EXPIRY REGISTER =====
export const BGLC_REGISTER_KEY_PREFIX = "fv_af_bglc_v53_";

// ---- Phase 59A: 1-Tap GSTR-3B Auto-Liability & ITC Set-Off Optimizer (CGST Rule 88A) ----
export function computeGstr3bItcSetOffRule88A({
  outIgstInr = 0,
  outCgstInr = 0,
  outSgstInr = 0,
  itcIgstInr = 0,
  itcCgstInr = 0,
  itcSgstInr = 0
} = {}) {
  let remOutI = Math.max(0, r2(outIgstInr));
  let remOutC = Math.max(0, r2(outCgstInr));
  let remOutS = Math.max(0, r2(outSgstInr));
  let remItcI = Math.max(0, r2(itcIgstInr));
  let remItcC = Math.max(0, r2(itcCgstInr));
  let remItcS = Math.max(0, r2(itcSgstInr));

  const origOutTotal = r2(remOutI + remOutC + remOutS);
  const origItcTotal = r2(remItcI + remItcC + remItcS);

  // Step 1 (Rule 88A mandatory): Exhaust IGST ITC first -> IGST output, then CGST output, then SGST output
  const igstToIgst = Math.min(remItcI, remOutI);
  remItcI = r2(remItcI - igstToIgst); remOutI = r2(remOutI - igstToIgst);

  const igstToCgst = Math.min(remItcI, remOutC);
  remItcI = r2(remItcI - igstToCgst); remOutC = r2(remOutC - igstToCgst);

  const igstToSgst = Math.min(remItcI, remOutS);
  remItcI = r2(remItcI - igstToSgst); remOutS = r2(remOutS - igstToSgst);

  // Step 2: CGST ITC -> CGST output, then remaining IGST output (NEVER SGST!)
  const cgstToCgst = Math.min(remItcC, remOutC);
  remItcC = r2(remItcC - cgstToCgst); remOutC = r2(remOutC - cgstToCgst);

  const cgstToIgst = Math.min(remItcC, remOutI);
  remItcC = r2(remItcC - cgstToIgst); remOutI = r2(remOutI - cgstToIgst);

  // Step 3: SGST ITC -> SGST output, then remaining IGST output (NEVER CGST!)
  const sgstToSgst = Math.min(remItcS, remOutS);
  remItcS = r2(remItcS - sgstToSgst); remOutS = r2(remOutS - sgstToSgst);

  const sgstToIgst = Math.min(remItcS, remOutI);
  remItcS = r2(remItcS - sgstToIgst); remOutI = r2(remOutI - sgstToIgst);

  const totalItcUtilizedInr = r2(igstToIgst + igstToCgst + igstToSgst + cgstToCgst + cgstToIgst + sgstToSgst + sgstToIgst);
  const netCashPayableInr = r2(remOutI + remOutC + remOutS);
  const closingItcBalanceInr = r2(remItcI + remItcC + remItcS);

  return {
    totalOutputTaxInr: origOutTotal,
    totalAvailableItcInr: origItcTotal,
    totalItcUtilizedInr,
    netCashIgstInr: remOutI,
    netCashCgstInr: remOutC,
    netCashSgstInr: remOutS,
    netCashPayableInr,
    closingItcIgstInr: remItcI,
    closingItcCgstInr: remItcC,
    closingItcSgstInr: remItcS,
    closingItcBalanceInr,
    allocation: {
      igstToIgst, igstToCgst, igstToSgst,
      cgstToCgst, cgstToIgst,
      sgstToSgst, sgstToIgst
    },
    ruleNote: "CGST Rule 88A applied: IGST ITC exhausted first; CGST and SGST ITC never cross-utilized."
  };
}

export function buildGstr3bSetOffCsv(res = {}) {
  const a = res.allocation || {};
  const rows = [
    ["Metric / Tax Head", "Amount (INR)"],
    ["Total Output GST Liability", Number(res.totalOutputTaxInr || 0).toFixed(2)],
    ["Total Available ITC", Number(res.totalAvailableItcInr || 0).toFixed(2)],
    ["IGST ITC -> IGST Output", Number(a.igstToIgst || 0).toFixed(2)],
    ["IGST ITC -> CGST Output", Number(a.igstToCgst || 0).toFixed(2)],
    ["IGST ITC -> SGST Output", Number(a.igstToSgst || 0).toFixed(2)],
    ["CGST ITC -> CGST Output", Number(a.cgstToCgst || 0).toFixed(2)],
    ["CGST ITC -> IGST Output", Number(a.cgstToIgst || 0).toFixed(2)],
    ["SGST ITC -> SGST Output", Number(a.sgstToSgst || 0).toFixed(2)],
    ["SGST ITC -> IGST Output", Number(a.sgstToIgst || 0).toFixed(2)],
    ["Net Cash IGST Payable", Number(res.netCashIgstInr || 0).toFixed(2)],
    ["Net Cash CGST Payable", Number(res.netCashCgstInr || 0).toFixed(2)],
    ["Net Cash SGST Payable", Number(res.netCashSgstInr || 0).toFixed(2)],
    ["TOTAL NET CASH PAYABLE (PMT-06)", Number(res.netCashPayableInr || 0).toFixed(2)],
    ["Closing ITC Carry-Forward", Number(res.closingItcBalanceInr || 0).toFixed(2)]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ---- Phase 59B: Automated Advance-Tax & Self-Assessment Tax Estimator ----
export function computeAdvanceTaxEstimate({
  fyLabel = "FY 2026-27",
  estimatedTaxableProfitInr = 0,
  effectiveTaxRatePct = 25.17,
  tdsTcsCreditsInr = 0,
  advanceTaxPaidInr = 0
} = {}) {
  const profit = Math.max(0, r2(estimatedTaxableProfitInr));
  const rate = Math.min(45, Math.max(0, Number(effectiveTaxRatePct ?? 25.17)));
  const grossTaxInr = r2((profit * rate) / 100);
  const creditsInr = Math.max(0, r2(tdsTcsCreditsInr));
  const netAnnualTaxPayableInr = Math.max(0, r2(grossTaxInr - creditsInr));
  const paidSoFarInr = Math.max(0, r2(advanceTaxPaidInr));
  const balanceSelfAssessmentInr = Math.max(0, r2(netAnnualTaxPayableInr - paidSoFarInr));
  const sec208Mandatory = netAnnualTaxPayableInr >= 10000;

  const slabs = [
    { quarter: "Q1 (Jun 15)", cumulativePct: 15 },
    { quarter: "Q2 (Sep 15)", cumulativePct: 45 },
    { quarter: "Q3 (Dec 15)", cumulativePct: 75 },
    { quarter: "Q4 (Mar 15)", cumulativePct: 100 }
  ];
  const installments = slabs.map((s) => {
    const cumDue = sec208Mandatory ? r2((netAnnualTaxPayableInr * s.cumulativePct) / 100) : 0;
    const shortfall = Math.max(0, r2(cumDue - paidSoFarInr));
    return {
      quarter: s.quarter,
      cumulativePct: s.cumulativePct,
      cumulativeDueInr: cumDue,
      shortfallInr: shortfall,
      status: !sec208Mandatory ? "EXEMPT (<₹10k)" : shortfall === 0 ? "COVERED ✔" : "PAYABLE"
    };
  });

  // Sec 234B watch: < 90% of assessed tax paid by Mar 31 attracts 1%/month interest
  const paidPct = netAnnualTaxPayableInr > 0 ? Math.round((paidSoFarInr / netAnnualTaxPayableInr) * 1000) / 10 : 100;
  const sec234bRisk = sec208Mandatory && paidPct < 90;

  return {
    fyLabel: String(fyLabel || "FY 2026-27").trim(),
    estimatedTaxableProfitInr: profit,
    effectiveTaxRatePct: rate,
    grossTaxInr,
    tdsTcsCreditsInr: creditsInr,
    netAnnualTaxPayableInr,
    advanceTaxPaidInr: paidSoFarInr,
    balanceSelfAssessmentInr,
    paidPct,
    sec208Mandatory,
    sec234bRisk,
    installments
  };
}

export function buildAdvanceTaxCsv(est = {}) {
  const hdr = ["FY", "Installment", "Cumulative %", "Cumulative Due (INR)", "Paid So Far (INR)", "Shortfall (INR)", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const row of Array.isArray(est.installments) ? est.installments : []) {
    lines.push([
      est.fyLabel || "", row.quarter, row.cumulativePct, Number(row.cumulativeDueInr).toFixed(2),
      Number(est.advanceTaxPaidInr || 0).toFixed(2), Number(row.shortfallInr).toFixed(2), row.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 59C: Smart Bank-Guarantee / Letter-of-Credit (BG / LC) Expiry & Margin Register ----
export function evaluateBgLcExpiryRegister(instruments = [], todayIso = "") {
  const refToday = isIsoDate(todayIso) ? todayIso : getAccountsTodayIstIso();
  let activeExposureInr = 0;
  let totalMarginBlockedInr = 0;
  let expiring30dCount = 0;
  let expiredCount = 0;
  const rows = [];

  for (const it of Array.isArray(instruments) ? instruments : []) {
    if (!it || !String(it.referenceNo || "").trim()) continue;
    const type = String(it.type || "BG").toUpperCase() === "LC" ? "LC" : "BG";
    const direction = String(it.direction || "ISSUED").toUpperCase() === "RECEIVED" ? "RECEIVED" : "ISSUED";
    const amountInr = Math.max(0, r2(it.amountInr ?? 0));
    const marginPct = Math.min(100, Math.max(0, Number(it.marginPct ?? 25)));
    const marginBlockedInr = r2((amountInr * marginPct) / 100);
    const expiryDate = isIsoDate(it.expiryDate) ? it.expiryDate : refToday;
    const claimExpiryDate = isIsoDate(it.claimExpiryDate) ? it.claimExpiryDate : expiryDate;
    const statusRaw = String(it.status || "ACTIVE").toUpperCase();
    const daysToExpiry = diffDays(refToday, expiryDate);
    const daysToClaimEnd = diffDays(refToday, claimExpiryDate);

    let stage = "ACTIVE";
    let tone = "ok";
    if (statusRaw === "CLOSED" || statusRaw === "RELEASED") {
      stage = "CLOSED";
      tone = "info";
    } else if (daysToExpiry < 0 && daysToClaimEnd >= 0) {
      stage = "CLAIM_PERIOD_ACTIVE";
      tone = "warn";
      activeExposureInr = r2(activeExposureInr + amountInr);
      totalMarginBlockedInr = r2(totalMarginBlockedInr + marginBlockedInr);
    } else if (daysToExpiry < 0) {
      stage = "EXPIRED_RELEASE_FD";
      tone = "error";
      expiredCount += 1;
      totalMarginBlockedInr = r2(totalMarginBlockedInr + marginBlockedInr);
    } else if (daysToExpiry <= 30) {
      stage = "EXPIRING_30D";
      tone = "warn";
      expiring30dCount += 1;
      activeExposureInr = r2(activeExposureInr + amountInr);
      totalMarginBlockedInr = r2(totalMarginBlockedInr + marginBlockedInr);
    } else {
      activeExposureInr = r2(activeExposureInr + amountInr);
      totalMarginBlockedInr = r2(totalMarginBlockedInr + marginBlockedInr);
    }

    rows.push({
      id: String(it.id || `bglc_${rows.length + 1}`),
      type,
      direction,
      referenceNo: String(it.referenceNo).trim().toUpperCase(),
      partyName: String(it.partyName || "Beneficiary").trim(),
      bankName: String(it.bankName || "Bank").trim(),
      amountInr,
      marginPct,
      marginBlockedInr,
      expiryDate,
      claimExpiryDate,
      daysToExpiry,
      stage,
      tone
    });
  }

  const rank = { EXPIRING_30D: 0, EXPIRED_RELEASE_FD: 1, CLAIM_PERIOD_ACTIVE: 2, ACTIVE: 3, CLOSED: 4 };
  rows.sort((a, b) => (rank[a.stage] ?? 9) - (rank[b.stage] ?? 9) || a.daysToExpiry - b.daysToExpiry);

  return {
    totalCount: rows.length,
    activeExposureInr,
    totalMarginBlockedInr,
    expiring30dCount,
    expiredCount,
    rows
  };
}

export function buildBgLcRegisterCsv(res = {}) {
  const hdr = ["Type", "Direction", "Ref No", "Party", "Bank", "Amount (INR)", "Margin %", "FD Margin Blocked (INR)", "Expiry Date", "Claim End Date", "Stage"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.type, r.direction, r.referenceNo, r.partyName, r.bankName,
      Number(r.amountInr).toFixed(2), r.marginPct, Number(r.marginBlockedInr).toFixed(2),
      r.expiryDate, r.claimExpiryDate, r.stage
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v54.0 PHASE 62: RCM SELF-INVOICE GENERATOR, MULTI-BANK SWEEP DASHBOARD & VENDOR BALANCE CONFIRMATION =====
export const RCM_LEDGER_KEY_PREFIX = "fv_af_rcm_v54_";
export const MULTIBANK_ACCOUNTS_KEY_PREFIX = "fv_af_multibank_v54_";

// ---- Phase 62A: 1-Tap RCM (Reverse Charge Mechanism) Liability & Self-Invoice Generator ----
export const RCM_SERVICE_CATEGORIES = {
  GTA_5:       { code: "GTA_5",       label: "Goods Transport Agency (GTA — 5% RCM)",       sacCode: "996511", defaultRatePct: 5,  secRef: "CGST Sec 9(3) / Notif. 13/2017" },
  GTA_12:      { code: "GTA_12",      label: "GTA Option (12% RCM)",                        sacCode: "996511", defaultRatePct: 12, secRef: "CGST Sec 9(3)" },
  LEGAL_18:    { code: "LEGAL_18",    label: "Advocate / Legal Services (18% RCM)",         sacCode: "998211", defaultRatePct: 18, secRef: "CGST Sec 9(3) / Notif. 13/2017" },
  IMPORT_18:   { code: "IMPORT_18",   label: "Import of Services — Overseas (18% IGST)",    sacCode: "998314", defaultRatePct: 18, secRef: "IGST Sec 5(3)" },
  SECURITY_18: { code: "SECURITY_18", label: "Security Services by Non-Body Corp (18%)",    sacCode: "998525", defaultRatePct: 18, secRef: "CGST Sec 9(3) / Notif. 29/2018" },
  DIRECTOR_18: { code: "DIRECTOR_18", label: "Director Sitting Fees (18% RCM)",             sacCode: "998311", defaultRatePct: 18, secRef: "CGST Sec 9(3)" }
};

export function computeRcmSelfInvoice({
  recipientCompany = "FlowVerse Business",
  recipientGstin = "",
  recipientStateCode = "29",
  supplierName = "Unregistered Service Provider",
  supplierStateCode = "29",
  categoryKey = "GTA_5",
  selfInvoiceNo = "",
  invoiceDate = "",
  taxableValueInr = 0,
  description = "",
  itcEligible = true
} = {}) {
  const cat = RCM_SERVICE_CATEGORIES[String(categoryKey || "GTA_5").toUpperCase()] || RCM_SERVICE_CATEGORIES.GTA_5;
  const cleanDate = isIsoDate(invoiceDate) ? invoiceDate : getAccountsTodayIstIso();
  const rState = String(recipientStateCode || "29").replace(/\D/g, "").slice(0, 2).padStart(2, "0");
  const sState = cat.code === "IMPORT_18" ? "96" : String(supplierStateCode || rState).replace(/\D/g, "").slice(0, 2).padStart(2, "0");
  const isInterState = cat.code === "IMPORT_18" || rState !== sState;
  const taxable = Math.max(0, r2(taxableValueInr));
  const rate = cat.defaultRatePct;
  const totalRcmTax = r2((taxable * rate) / 100);
  const igstInr = isInterState ? totalRcmTax : 0;
  const cgstInr = isInterState ? 0 : r2(totalRcmTax / 2);
  const sgstInr = isInterState ? 0 : r2(totalRcmTax - cgstInr);
  const invNo = String(selfInvoiceNo || `RCM-${cleanDate.replace(/-/g, "").slice(2)}-01`).trim().toUpperCase();

  return {
    selfInvoiceNo: invNo,
    invoiceDate: cleanDate,
    recipientCompany: String(recipientCompany || "FlowVerse Business").trim(),
    recipientGstin: String(recipientGstin || "").trim().toUpperCase(),
    recipientStateCode: rState,
    supplierName: String(supplierName || "Supplier").trim(),
    supplierStateCode: sState,
    categoryKey: cat.code,
    categoryLabel: cat.label,
    sacCode: cat.sacCode,
    secRef: cat.secRef,
    description: String(description || cat.label).trim(),
    isInterState,
    taxableValueInr: taxable,
    gstRatePct: rate,
    igstInr,
    cgstInr,
    sgstInr,
    totalRcmTaxInr: totalRcmTax,
    cashPayableGstr3bInr: totalRcmTax, // RCM tax MUST be discharged in cash via Electronic Cash Ledger (GSTR-3B Table 3.1(d))
    itcClaimableInr: itcEligible ? totalRcmTax : 0,
    itcEligible: Boolean(itcEligible),
    complianceNote: "Under CGST Sec 31(3)(f), recipient must issue a Self-Invoice & Payment Voucher, discharge RCM tax in Cash (Table 3.1(d)), and claim eligible ITC in Table 4(A)(3)."
  };
}

export function buildRcmSelfInvoicePrintableHtml(rcm = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>RCM Self-Invoice ${escHtmlLocal(rcm.selfInvoiceNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1D4ED8;padding-bottom:10px;margin-bottom:14px}
.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;margin-bottom:12px;font-size:12px}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:800}</style></head>
<body>
<div class="hdr">
  <div><h2 style="margin:0;">TAX SELF-INVOICE (REVERSE CHARGE — SEC 31(3)(f))</h2><div style="font-size:12px;color:#475569;">${escHtmlLocal(rcm.recipientCompany || "")}${rcm.recipientGstin ? ` · GSTIN: ${escHtmlLocal(rcm.recipientGstin)}` : ""}</div></div>
  <div style="text-align:right;font-size:12px;">Self-Invoice No: <strong>${escHtmlLocal(rcm.selfInvoiceNo || "")}</strong><br>Date: <strong>${escHtmlLocal(rcm.invoiceDate || "")}</strong><br>Section: <strong>${escHtmlLocal(rcm.secRef || "")}</strong></div>
</div>
<div class="box"><strong>Supplier (Unregistered / RCM Notified):</strong> ${escHtmlLocal(rcm.supplierName || "")} (State Code: ${escHtmlLocal(rcm.supplierStateCode || "")}) &nbsp;|&nbsp; <strong>Recipient (Tax Liable under RCM):</strong> ${escHtmlLocal(rcm.recipientCompany || "")} (State ${escHtmlLocal(rcm.recipientStateCode || "")})</div>
<table>
  <thead><tr><th>Service Description</th><th>SAC</th><th class="num">Taxable (₹)</th><th class="num">Rate %</th><th class="num">IGST (₹)</th><th class="num">CGST (₹)</th><th class="num">SGST (₹)</th></tr></thead>
  <tbody>
    <tr><td>${escHtmlLocal(rcm.description || "")}</td><td>${escHtmlLocal(rcm.sacCode || "")}</td><td class="num">${inr(rcm.taxableValueInr)}</td><td class="num">${rcm.gstRatePct || 0}%</td><td class="num">${inr(rcm.igstInr)}</td><td class="num">${inr(rcm.cgstInr)}</td><td class="num">${inr(rcm.sgstInr)}</td></tr>
    <tr class="tot"><td colspan="4">TOTAL RCM TAX PAYABLE IN CASH (GSTR-3B TABLE 3.1(d))</td><td colspan="3" class="num">${inr(rcm.cashPayableGstr3bInr)} (ITC Eligible: ${inr(rcm.itcClaimableInr)})</td></tr>
  </tbody>
</table>
<div class="box"><strong>Statutory Note:</strong> ${escHtmlLocal(rcm.complianceNote || "")}</div>
</body></html>`;
}

export function buildRcmLedgerCsv(items = []) {
  const hdr = ["Self-Invoice No", "Date", "Category", "SAC", "Supplier", "Taxable (INR)", "Rate %", "IGST", "CGST", "SGST", "Cash RCM Tax (INR)", "ITC Eligible (INR)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(items) ? items : []) {
    lines.push([
      r.selfInvoiceNo, r.invoiceDate, r.categoryKey, r.sacCode, r.supplierName,
      Number(r.taxableValueInr || 0).toFixed(2), r.gstRatePct, Number(r.igstInr || 0).toFixed(2),
      Number(r.cgstInr || 0).toFixed(2), Number(r.sgstInr || 0).toFixed(2),
      Number(r.cashPayableGstr3bInr || 0).toFixed(2), Number(r.itcClaimableInr || 0).toFixed(2)
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 62B: Automated Multi-Bank Consolidated Cash-Position & Sweep Dashboard ----
export function evaluateMultiBankCashPosition(accounts = [], minOperatingBufferInr = 100000, fdAnnualYieldPct = 6.75) {
  const minBuf = Math.max(0, r2(minOperatingBufferInr ?? 100000));
  const yieldPct = Math.min(15, Math.max(0, Number(fdAnnualYieldPct ?? 6.75)));

  let totalCurrentCashInr = 0;
  let totalFdBalanceInr = 0;
  let totalOdDrawnInr = 0;
  let totalOdAvailableInr = 0;
  let totalSweepableInr = 0;
  const rows = [];

  for (const acc of Array.isArray(accounts) ? accounts : []) {
    if (!acc || !String(acc.bankName || "").trim()) continue;
    const type = ["CURRENT", "OD_CC", "FD_SWEEP", "UPI_SETTLEMENT"].includes(String(acc.accountType || "CURRENT").toUpperCase())
      ? String(acc.accountType || "CURRENT").toUpperCase()
      : "CURRENT";
    const balance = r2(acc.balanceInr ?? 0);
    const odLimit = Math.max(0, r2(acc.odLimitInr ?? 0));
    const buf = acc.minBufferInr !== undefined && acc.minBufferInr !== "" ? Math.max(0, r2(acc.minBufferInr)) : minBuf;

    let sweepableInr = 0;
    let action = "HEALTHY";
    if (type === "FD_SWEEP") {
      totalFdBalanceInr = r2(totalFdBalanceInr + Math.max(0, balance));
      action = "EARNING_FD";
    } else if (type === "OD_CC") {
      const drawn = balance < 0 ? Math.abs(balance) : 0;
      const avail = Math.max(0, r2(odLimit - drawn + (balance > 0 ? balance : 0)));
      totalOdDrawnInr = r2(totalOdDrawnInr + drawn);
      totalOdAvailableInr = r2(totalOdAvailableInr + avail);
      if (balance > buf) {
        sweepableInr = r2(balance - buf);
        totalSweepableInr = r2(totalSweepableInr + sweepableInr);
        action = "SWEEP_EXCESS";
      } else if (odLimit > 0 && drawn / odLimit >= 0.85) {
        action = "OD_HIGH_UTIL";
      }
    } else {
      totalCurrentCashInr = r2(totalCurrentCashInr + balance);
      if (balance > buf) {
        sweepableInr = r2(balance - buf);
        totalSweepableInr = r2(totalSweepableInr + sweepableInr);
        action = "SWEEP_TO_FD_OR_OD";
      } else if (balance < buf * 0.25) {
        action = "LOW_BUFFER_ALERT";
      }
    }

    rows.push({
      id: String(acc.id || `bk_${rows.length + 1}`),
      bankName: String(acc.bankName).trim(),
      accountLabel: String(acc.accountLabel || acc.bankName).trim(),
      accountType: type,
      balanceInr: balance,
      odLimitInr: odLimit,
      minBufferInr: buf,
      sweepableInr,
      action
    });
  }

  const netLiquidPositionInr = r2(totalCurrentCashInr - totalOdDrawnInr);
  const totalTreasuryInr = r2(totalCurrentCashInr + totalFdBalanceInr - totalOdDrawnInr);
  const estimatedAnnualExtraInterestInr = r2((totalSweepableInr * yieldPct) / 100);
  const sweepRecommendation = totalOdDrawnInr > 0 && totalSweepableInr > 0
    ? `Transfer ₹${Math.min(totalSweepableInr, totalOdDrawnInr).toLocaleString("en-IN")} from idle Current balances into OD/CC first to save ~10–12% interest, then auto-sweep remaining excess to FD.`
    : totalSweepableInr > 0
    ? `Auto-sweep ₹${totalSweepableInr.toLocaleString("en-IN")} idle cash into short-term FD (~₹${Math.round(estimatedAnnualExtraInterestInr).toLocaleString("en-IN")}/yr extra yield @ ${yieldPct}%).`
    : "Cash balances are aligned with operating buffers — no idle sweep needed.";

  return {
    accountCount: rows.length,
    totalCurrentCashInr,
    totalFdBalanceInr,
    totalOdDrawnInr,
    totalOdAvailableInr,
    netLiquidPositionInr,
    totalTreasuryInr,
    totalSweepableInr,
    estimatedAnnualExtraInterestInr,
    sweepRecommendation,
    rows
  };
}

export function buildMultiBankCashCsv(res = {}) {
  const hdr = ["Bank", "Account Label", "Type", "Balance (INR)", "OD Limit", "Min Buffer", "Idle Sweepable (INR)", "Action"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.bankName, r.accountLabel, r.accountType, Number(r.balanceInr).toFixed(2),
      Number(r.odLimitInr).toFixed(2), Number(r.minBufferInr).toFixed(2), Number(r.sweepableInr).toFixed(2), r.action
    ].map(csvSafeCell).join(","));
  }
  lines.push(["CONSOLIDATED", "NET TREASURY", "", Number(res.totalTreasuryInr || 0).toFixed(2), "", "", Number(res.totalSweepableInr || 0).toFixed(2), ""].map(csvSafeCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 62C: Smart Vendor Balance-Confirmation Statement (PDF / WhatsApp) ----
export function buildVendorBalanceConfirmation({
  companyName = "FlowVerse Business",
  companyGstin = "",
  vendorName = "Supplier Name",
  vendorGstin = "",
  asOfDate = "",
  openingPayableInr = 0,
  periodBillsInr = 0,
  periodPaymentsInr = 0,
  debitNotesTdsInr = 0
} = {}) {
  const dt = isIsoDate(asOfDate) ? asOfDate : getAccountsTodayIstIso();
  const open = r2(openingPayableInr);
  const bills = Math.max(0, r2(periodBillsInr));
  const paid = Math.max(0, r2(periodPaymentsInr));
  const dnTds = Math.max(0, r2(debitNotesTdsInr));
  const closingPayableInr = r2(open + bills - paid - dnTds);
  const balanceDirection = closingPayableInr > 0 ? "CREDIT_PAYABLE_TO_VENDOR" : closingPayableInr < 0 ? "DEBIT_ADVANCE_TO_VENDOR" : "NIL_SETTLED";

  return {
    companyName: String(companyName || "FlowVerse Business").trim(),
    companyGstin: String(companyGstin || "").trim().toUpperCase(),
    vendorName: String(vendorName || "Supplier").trim(),
    vendorGstin: String(vendorGstin || "").trim().toUpperCase(),
    asOfDate: dt,
    openingPayableInr: open,
    periodBillsInr: bills,
    periodPaymentsInr: paid,
    debitNotesTdsInr: dnTds,
    closingPayableInr,
    absClosingInr: Math.abs(closingPayableInr),
    balanceDirection
  };
}

export function buildVendorConfirmationPrintableHtml(conf = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Balance Confirmation — ${escHtmlLocal(conf.vendorName || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:24px;background:#fff}
.hdr{border-bottom:3px solid #0B1120;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center}
table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:900}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:30px;font-size:12px}.sigbox{border-top:1px solid #64748b;padding-top:8px}</style></head>
<body>
<div class="hdr">
  <div><h2 style="margin:0;">STATEMENT OF BALANCE CONFIRMATION</h2><div style="font-size:12px;color:#475569;">${escHtmlLocal(conf.companyName || "")}${conf.companyGstin ? ` · GSTIN: ${escHtmlLocal(conf.companyGstin)}` : ""}</div></div>
  <div style="text-align:right;font-size:12px;">As of Date: <strong>${escHtmlLocal(conf.asOfDate || "")}</strong></div>
</div>
<p style="font-size:13px;">To,<br><strong>${escHtmlLocal(conf.vendorName || "")}</strong>${conf.vendorGstin ? ` (GSTIN: ${escHtmlLocal(conf.vendorGstin)})` : ""}<br>Subject: Confirmation of Ledger Balance as on <strong>${escHtmlLocal(conf.asOfDate || "")}</strong> for Statutory Audit &amp; Reconciliation.</p>
<table>
  <thead><tr><th>Particulars</th><th class="num">Amount (₹)</th></tr></thead>
  <tbody>
    <tr><td>Opening Balance Payable (Cr.)</td><td class="num">${inr(conf.openingPayableInr)}</td></tr>
    <tr><td>Add: Purchase Invoices / Bills Booked during Period</td><td class="num">${inr(conf.periodBillsInr)}</td></tr>
    <tr><td>Less: Bank / UPI / Cheque Payments Made</td><td class="num">(${inr(conf.periodPaymentsInr)})</td></tr>
    <tr><td>Less: Debit Notes, Returns &amp; TDS Deducted</td><td class="num">(${inr(conf.debitNotesTdsInr)})</td></tr>
    <tr class="tot"><td>CLOSING LEDGER BALANCE AS ON ${escHtmlLocal(conf.asOfDate || "")} (${escHtmlLocal(conf.balanceDirection || "")})</td><td class="num">${inr(conf.closingPayableInr)}</td></tr>
  </tbody>
</table>
<p style="font-size:12px;color:#475569;">Kindly verify the above closing balance against your books of accounts and return a signed/stamped copy (or reply via WhatsApp/Email) within 7 days. In case of any discrepancy, please attach your ledger extract.</p>
<div class="sig">
  <div class="sigbox"><strong>For ${escHtmlLocal(conf.companyName || "")}</strong><br>Authorised Signatory / Accounts</div>
  <div class="sigbox"><strong>Confirmed Correct — For ${escHtmlLocal(conf.vendorName || "")}</strong><br>Signature, Stamp &amp; Date</div>
</div>
</body></html>`;
}

export function buildVendorConfirmationWhatsAppText(conf = {}) {
  const amt = `₹${Number(conf.closingPayableInr || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    `Namaste ${conf.vendorName || "Partner"},`,
    `*Audit Balance Confirmation Request* from *${conf.companyName || "Business"}*:`,
    `• As on Date: *${conf.asOfDate || ""}*`,
    `• Opening: ₹${Number(conf.openingPayableInr || 0).toLocaleString("en-IN")} + Bills: ₹${Number(conf.periodBillsInr || 0).toLocaleString("en-IN")} − Paid: ₹${Number(conf.periodPaymentsInr || 0).toLocaleString("en-IN")} − DN/TDS: ₹${Number(conf.debitNotesTdsInr || 0).toLocaleString("en-IN")}`,
    `• *Closing Balance in Our Books: ${amt}*`,
    `Kindly reply *CONFIRMED* if this matches your ledger, or share any variance for quick reconciliation. Thank you!`
  ].join("\n");
}

// ===== v55.0 PHASE 65: VENDOR ITC-HOLD BLOCKER, BRANCH COST-CENTER P&L & PARTNER CAPITAL LEDGER =====
export const PARTNER_CAPITAL_KEY_PREFIX = "fv_af_partner_cap_v55_";

// ---- Phase 65A: 1-Tap GSTR-2A/2B vs Books Vendor ITC-Hold Payment Blocker (Sec 16(2)(aa)) ----
export function evaluateVendorItcHoldBlocker(bills = []) {
  let totalGrossBillInr = 0;
  let totalSafeReleaseInr = 0;
  let totalGstHeldInr = 0;
  let blockedCount = 0;
  const rows = [];

  for (const b of Array.isArray(bills) ? bills : []) {
    if (!b || !String(b.vendorName || "").trim()) continue;
    const taxable = Math.max(0, r2(b.taxableInr ?? 0));
    const booksGst = Math.max(0, r2(b.booksGstInr ?? b.gstInr ?? 0));
    const gstr2bGst = b.inGstr2b === false ? 0 : Math.min(booksGst, Math.max(0, r2(b.gstr2bGstInr ?? (b.inGstr2b ? booksGst : 0))));
    const gross = r2(taxable + booksGst);
    const gstHeld = Math.max(0, r2(booksGst - gstr2bGst));
    const safeRelease = r2(taxable + gstr2bGst);

    let status = "RELEASE_FULL";
    let tone = "ok";
    if (gstHeld > 1) {
      status = gstr2bGst === 0 ? "HOLD_FULL_GST_NOT_IN_2B" : "HOLD_PARTIAL_GST_SHORT_IN_2B";
      tone = "error";
      blockedCount += 1;
    }

    totalGrossBillInr = r2(totalGrossBillInr + gross);
    totalSafeReleaseInr = r2(totalSafeReleaseInr + safeRelease);
    totalGstHeldInr = r2(totalGstHeldInr + gstHeld);

    rows.push({
      vendorName: String(b.vendorName).trim(),
      vendorPhone: String(b.vendorPhone || "").trim(),
      invoiceNo: String(b.invoiceNo || "INV").trim(),
      taxableInr: taxable,
      booksGstInr: booksGst,
      gstr2bGstInr: gstr2bGst,
      grossBillInr: gross,
      safeReleaseInr: safeRelease,
      gstHeldInr: gstHeld,
      status,
      tone
    });
  }

  rows.sort((a, b) => b.gstHeldInr - a.gstHeldInr);
  return {
    billCount: rows.length,
    blockedCount,
    totalGrossBillInr,
    totalSafeReleaseInr,
    totalGstHeldInr,
    rows
  };
}

export function buildItcHoldWhatsAppText({ companyName = "FlowVerse Business", row = {} } = {}) {
  const held = `₹${Number(row.gstHeldInr || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const rel = `₹${Number(row.safeReleaseInr || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    `Namaste ${row.vendorName || "Supplier"},`,
    `*GSTR-2B ITC Hold Notice* from *${companyName}*:`,
    `• Invoice: *${row.invoiceNo || ""}* (Gross ₹${Number(row.grossBillInr || 0).toLocaleString("en-IN")})`,
    `• Released Now (Base + Matched 2B GST): *${rel}*`,
    `• GST Portion Held Pending GSTR-1 Filing: *${held}*`,
    `Kindly file this invoice in your GSTR-1 so we can Accept it in GST IMS & reflect it in GSTR-2B (Sec 16(2)(aa)); held GST will be released immediately upon reflection. Thank you!`
  ].join("\n");
}

export function buildItcHoldBlockerCsv(res = {}) {
  const hdr = ["Vendor", "Invoice No", "Taxable (INR)", "Books GST", "GSTR-2B GST", "Safe Release (INR)", "GST Held (INR)", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.vendorName, r.invoiceNo, Number(r.taxableInr).toFixed(2), Number(r.booksGstInr).toFixed(2),
      Number(r.gstr2bGstInr).toFixed(2), Number(r.safeReleaseInr).toFixed(2), Number(r.gstHeldInr).toFixed(2), r.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 65B: Automated Branch-Wise Profitability & Cost-Center Allocation P&L ----
export function computeBranchCostCenterPnl({
  hoOverheadInr = 0,
  allocationBasis = "REVENUE",
  branches = []
} = {}) {
  const hoTotal = Math.max(0, r2(hoOverheadInr));
  const basis = ["REVENUE", "HEADCOUNT", "EQUAL"].includes(String(allocationBasis || "REVENUE").toUpperCase())
    ? String(allocationBasis || "REVENUE").toUpperCase()
    : "REVENUE";

  const clean = (Array.isArray(branches) ? branches : [])
    .filter((b) => b && String(b.branchName || "").trim())
    .map((b) => ({
      branchName: String(b.branchName).trim(),
      revenueInr: Math.max(0, r2(b.revenueInr ?? 0)),
      directCogsInr: Math.max(0, r2(b.directCogsInr ?? 0)),
      directOpexInr: Math.max(0, r2(b.directOpexInr ?? 0)),
      headcount: Math.max(1, Math.round(Number(b.headcount ?? 1)))
    }));

  const totalDriver = clean.reduce((s, b) => s + (basis === "HEADCOUNT" ? b.headcount : basis === "EQUAL" ? 1 : b.revenueInr), 0);
  let allocatedRunning = 0;
  const rows = clean.map((b, idx) => {
    const driver = basis === "HEADCOUNT" ? b.headcount : basis === "EQUAL" ? 1 : b.revenueInr;
    const allocHo = idx === clean.length - 1
      ? Math.max(0, r2(hoTotal - allocatedRunning))
      : (totalDriver > 0 ? r2((hoTotal * driver) / totalDriver) : 0);
    allocatedRunning = r2(allocatedRunning + allocHo);

    const grossProfitInr = r2(b.revenueInr - b.directCogsInr);
    const branchContributionInr = r2(grossProfitInr - b.directOpexInr);
    const netProfitInr = r2(branchContributionInr - allocHo);
    const netMarginPct = b.revenueInr > 0 ? Math.round((netProfitInr / b.revenueInr) * 1000) / 10 : 0;

    return {
      ...b,
      grossProfitInr,
      branchContributionInr,
      allocatedHoInr: allocHo,
      netProfitInr,
      netMarginPct,
      status: netProfitInr > 0 ? "PROFITABLE" : netProfitInr === 0 ? "BREAK_EVEN" : "LOSS_MAKING"
    };
  });

  rows.sort((a, b) => b.netProfitInr - a.netProfitInr);
  const totalRevenueInr = rows.reduce((s, x) => r2(s + x.revenueInr), 0);
  const totalNetProfitInr = rows.reduce((s, x) => r2(s + x.netProfitInr), 0);

  return {
    branchCount: rows.length,
    allocationBasis: basis,
    hoOverheadInr: hoTotal,
    totalRevenueInr,
    totalNetProfitInr,
    consolidatedMarginPct: totalRevenueInr > 0 ? Math.round((totalNetProfitInr / totalRevenueInr) * 1000) / 10 : 0,
    topBranch: rows[0]?.branchName || "",
    lossMakingCount: rows.filter((r) => r.netProfitInr < 0).length,
    rows
  };
}

export function buildBranchCostCenterCsv(res = {}) {
  const hdr = ["Branch / Cost Center", "Revenue (INR)", "Direct COGS", "Direct OpEx", "Branch Contribution", "Allocated HO", "Net Profit (INR)", "Net Margin %", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.branchName, Number(r.revenueInr).toFixed(2), Number(r.directCogsInr).toFixed(2), Number(r.directOpexInr).toFixed(2),
      Number(r.branchContributionInr).toFixed(2), Number(r.allocatedHoInr).toFixed(2), Number(r.netProfitInr).toFixed(2), r.netMarginPct, r.status
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 65C: Smart Capital-Account / Partner Drawings & Interest-on-Capital Ledger (Sec 40(b) 12% Cap) ----
export function computePartnerCapitalLedger({
  firmNetProfitBeforeInterestInr = 0,
  deedInterestRatePct = 12,
  partners = []
} = {}) {
  const deedRate = Math.min(24, Math.max(0, Number(deedInterestRatePct ?? 12)));
  const sec40bAllowedRatePct = Math.min(12, deedRate);
  const sec40bCapExceeded = deedRate > 12;
  const grossFirmProfit = r2(firmNetProfitBeforeInterestInr);

  const prelim = (Array.isArray(partners) ? partners : [])
    .filter((p) => p && String(p.partnerName || "").trim())
    .map((p) => {
      const open = r2(p.openingCapitalInr ?? 0);
      const intro = Math.max(0, r2(p.capitalIntroducedInr ?? 0));
      const draw = Math.max(0, r2(p.drawingsInr ?? 0));
      const sharePct = Math.max(0, Number(p.profitSharePct ?? 0));
      const interestBasis = Math.max(0, r2(open + intro * 0.5 - draw * 0.5));
      const allowedInterestInr = r2((interestBasis * sec40bAllowedRatePct) / 100);
      const disallowedInterestInr = sec40bCapExceeded ? r2((interestBasis * (deedRate - 12)) / 100) : 0;
      return {
        partnerName: String(p.partnerName).trim(),
        openingCapitalInr: open,
        capitalIntroducedInr: intro,
        drawingsInr: draw,
        profitSharePct: sharePct,
        allowedInterestInr,
        disallowedInterestInr
      };
    });

  const totalAllowedInterestInr = prelim.reduce((s, p) => r2(s + p.allowedInterestInr), 0);
  const totalDisallowedInterestInr = prelim.reduce((s, p) => r2(s + p.disallowedInterestInr), 0);
  const distributableProfitInr = r2(grossFirmProfit - totalAllowedInterestInr);
  const totalSharePct = prelim.reduce((s, p) => s + p.profitSharePct, 0) || 100;

  let totalClosingCapitalInr = 0;
  let totalDrawingsInr = 0;
  const rows = prelim.map((p) => {
    const shareInr = r2((distributableProfitInr * p.profitSharePct) / totalSharePct);
    const closingCapitalInr = r2(p.openingCapitalInr + p.capitalIntroducedInr + p.allowedInterestInr + shareInr - p.drawingsInr);
    totalClosingCapitalInr = r2(totalClosingCapitalInr + closingCapitalInr);
    totalDrawingsInr = r2(totalDrawingsInr + p.drawingsInr);
    return {
      ...p,
      profitShareInr: shareInr,
      closingCapitalInr,
      overdrawnFlag: closingCapitalInr < 0
    };
  });

  return {
    partnerCount: rows.length,
    deedInterestRatePct: deedRate,
    sec40bAllowedRatePct,
    sec40bCapExceeded,
    totalAllowedInterestInr,
    totalDisallowedInterestInr,
    distributableProfitInr,
    totalDrawingsInr,
    totalClosingCapitalInr,
    rows
  };
}

export function buildPartnerCapitalCsv(res = {}) {
  const hdr = ["Partner", "Opening Capital", "Introduced", "Drawings", "Allowed Int (Sec 40(b))", "Profit Share %", "Profit Share (INR)", "Closing Capital (INR)"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.partnerName, Number(r.openingCapitalInr).toFixed(2), Number(r.capitalIntroducedInr).toFixed(2),
      Number(r.drawingsInr).toFixed(2), Number(r.allowedInterestInr).toFixed(2), r.profitSharePct,
      Number(r.profitShareInr).toFixed(2), Number(r.closingCapitalInr).toFixed(2)
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v56.0 PHASE 68: GSTR-1 TABLE 12 HSN VALIDATOR, INTER-BRANCH CONTRA RECON & 194Q vs 206C(1H) CHECKER =====

// ---- Phase 68A: 1-Tap GSTR-1 Table 12 HSN Summary Validator (4/6-digit AATO + B2B/B2C Split) ----
export function validateGstr1Table12Hsn({ aatoAbove5Cr = false, lines = [] } = {}) {
  const minDigits = aatoAbove5Cr ? 6 : 4;
  let b2bTaxableInr = 0;
  let b2cTaxableInr = 0;
  let totalTaxInr = 0;
  let invalidCount = 0;
  const rows = [];

  for (const l of Array.isArray(lines) ? lines : []) {
    if (!l) continue;
    const hsn = String(l.hsnCode || "").replace(/\D/g, "");
    const supplyType = String(l.supplyType || "B2B").trim().toUpperCase() === "B2C" ? "B2C" : "B2B";
    const uqc = String(l.uqc || "NOS").trim().toUpperCase();
    const qty = Math.max(0, r2(l.qty ?? 0));
    const taxable = Math.max(0, r2(l.taxableInr ?? 0));
    const igst = Math.max(0, r2(l.igstInr ?? 0));
    const cgst = Math.max(0, r2(l.cgstInr ?? 0));
    const sgst = Math.max(0, r2(l.sgstInr ?? 0));
    const rowTax = r2(igst + cgst + sgst);

    const issues = [];
    if (hsn.length < minDigits || hsn.length > 8) {
      issues.push(`HSN "${hsn || "EMPTY"}" must be ${minDigits}–8 digits (${aatoAbove5Cr ? ">₹5Cr AATO" : "≤₹5Cr AATO"})`);
    }
    const isSacService = hsn.startsWith("99");
    if (isSacService) {
      if (uqc !== "NA" && !/^[A-Z]{3}$/.test(uqc)) issues.push(`Invalid SAC Service UQC "${uqc}" (use NA)`);
    } else if (!/^[A-Z]{3}$/.test(uqc)) {
      issues.push(`Invalid 3-letter Goods UQC "${uqc}"`);
    }
    if (igst > 0 && (cgst > 0 || sgst > 0)) issues.push("Cannot mix IGST with CGST/SGST on same HSN row");
    if (Math.abs(cgst - sgst) > 1) issues.push("CGST & SGST mismatch (>₹1)");

    const valid = issues.length === 0;
    if (!valid) invalidCount += 1;
    if (supplyType === "B2B") b2bTaxableInr = r2(b2bTaxableInr + taxable);
    else b2cTaxableInr = r2(b2cTaxableInr + taxable);
    totalTaxInr = r2(totalTaxInr + rowTax);

    rows.push({
      tableSection: supplyType === "B2B" ? "Table 12A (B2B)" : "Table 12B (B2C)",
      supplyType,
      hsnCode: hsn,
      uqc,
      qty,
      taxableInr: taxable,
      igstInr: igst,
      cgstInr: cgst,
      sgstInr: sgst,
      valid,
      issues
    });
  }

  return {
    aatoAbove5Cr: Boolean(aatoAbove5Cr),
    minRequiredDigits: minDigits,
    rowCount: rows.length,
    invalidCount,
    b2bTaxableInr,
    b2cTaxableInr,
    totalTaxableInr: r2(b2bTaxableInr + b2cTaxableInr),
    totalTaxInr,
    status: invalidCount === 0 && rows.length > 0 ? "TABLE_12_VALID" : "FIX_HSN_ERRORS",
    rows
  };
}

export function buildGstr1Table12Csv(res = {}) {
  const hdr = ["Section", "HSN/SAC", "UQC", "Qty", "Taxable (INR)", "IGST", "CGST", "SGST", "Validation"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.tableSection, r.hsnCode, r.uqc, r.qty, Number(r.taxableInr).toFixed(2),
      Number(r.igstInr).toFixed(2), Number(r.cgstInr).toFixed(2), Number(r.sgstInr).toFixed(2),
      r.valid ? "VALID" : r.issues.join("; ")
    ].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 68B: Automated Inter-Company / Inter-Branch Contra Reconciliation ----
export function reconcileInterBranchContras(entries = []) {
  const groups = new Map();
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || !String(e.refNo || "").trim()) continue;
    const ref = String(e.refNo).trim().toUpperCase();
    const cur = groups.get(ref) || { refNo: ref, fromBranch: "", toBranch: "", senderAmt: 0, receiverAmt: 0, senderSeen: false, receiverSeen: false };
    const side = String(e.side || "SENDER").trim().toUpperCase() === "RECEIVER" ? "RECEIVER" : "SENDER";
    const amt = Math.max(0, r2(e.amountInr ?? 0));
    if (side === "SENDER") {
      cur.senderAmt = r2(cur.senderAmt + amt);
      cur.senderSeen = true;
      cur.fromBranch = cur.fromBranch || String(e.fromBranch || "HO").trim();
      cur.toBranch = cur.toBranch || String(e.toBranch || "Branch").trim();
    } else {
      cur.receiverAmt = r2(cur.receiverAmt + amt);
      cur.receiverSeen = true;
      cur.fromBranch = cur.fromBranch || String(e.fromBranch || "HO").trim();
      cur.toBranch = cur.toBranch || String(e.toBranch || "Branch").trim();
    }
    groups.set(ref, cur);
  }

  let matchedCount = 0;
  let inTransitCount = 0;
  let mismatchCount = 0;
  let netUnreconciledInr = 0;
  const rows = [];

  for (const g of groups.values()) {
    const diff = r2(g.senderAmt - g.receiverAmt);
    let status = "MATCHED_ELIMINATED";
    let tone = "ok";
    if (g.senderSeen && !g.receiverSeen) {
      status = "IN_TRANSIT_UNBOOKED_BY_RECEIVER";
      tone = "warn";
      inTransitCount += 1;
      netUnreconciledInr = r2(netUnreconciledInr + Math.abs(diff));
    } else if (!g.senderSeen && g.receiverSeen) {
      status = "MISSING_SENDER_ENTRY";
      tone = "error";
      mismatchCount += 1;
      netUnreconciledInr = r2(netUnreconciledInr + Math.abs(diff));
    } else if (Math.abs(diff) > 1) {
      status = "AMOUNT_MISMATCH";
      tone = "error";
      mismatchCount += 1;
      netUnreconciledInr = r2(netUnreconciledInr + Math.abs(diff));
    } else {
      matchedCount += 1;
    }
    rows.push({ ...g, varianceInr: diff, status, tone });
  }

  return {
    refCount: rows.length,
    matchedCount,
    inTransitCount,
    mismatchCount,
    netUnreconciledInr,
    groupEliminationClean: inTransitCount === 0 && mismatchCount === 0,
    rows
  };
}

export function buildInterBranchContraCsv(res = {}) {
  const hdr = ["Ref No", "From Branch", "To Branch", "Sender Booked (INR)", "Receiver Booked (INR)", "Variance", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.refNo, r.fromBranch, r.toBranch, Number(r.senderAmt).toFixed(2), Number(r.receiverAmt).toFixed(2), Number(r.varianceInr).toFixed(2), r.status].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 68C: Smart Section 194Q (TDS) vs 206C(1H) (TCS) Overlap Checker ----
export function evaluateSec194qVs206c1h({
  buyerPrevFyTurnoverCr = 0,
  sellerPrevFyTurnoverCr = 0,
  fyTradeValueInr = 0,
  sellerHasValidPan = true,
  fyRegime = "POST_APR_2025" // Finance Act 2025: Sec 206C(1H) inapplicable from 01-Apr-2025; pass "PRE_APR_2025_AUDIT" for FY <= 2024-25 audits
} = {}) {
  const THRESHOLD_50L = 5000000;
  const isHistoricalPreApr2025 = String(fyRegime || "POST_APR_2025").toUpperCase() === "PRE_APR_2025_AUDIT";
  const buyerCr = Math.max(0, Number(buyerPrevFyTurnoverCr || 0));
  const sellerCr = Math.max(0, Number(sellerPrevFyTurnoverCr || 0));
  const tradeInr = Math.max(0, r2(fyTradeValueInr));
  const taxableExcessInr = Math.max(0, r2(tradeInr - THRESHOLD_50L));

  const buyerEligible194q = buyerCr > 10 && taxableExcessInr > 0;
  const sellerEligible206c1h = sellerCr > 10 && taxableExcessInr > 0;

  let applicableSection = "NEITHER_BELOW_THRESHOLD";
  let responsibleParty = "NONE";
  let ratePct = 0;
  let taxAmountInr = 0;
  let rulingNote = "Trade value with this party is ≤ ₹50 Lakh (or neither party exceeded ₹10 Cr turnover in previous FY) — no 194Q TDS applies.";

  if (buyerEligible194q) {
    applicableSection = "SEC_194Q_TDS";
    responsibleParty = "BUYER_DEDUCTS_TDS";
    ratePct = sellerHasValidPan ? 0.1 : 5; // Sec 206AA overrides 194Q to 5% when seller PAN missing
    taxAmountInr = r2((taxableExcessInr * ratePct) / 100);
    rulingNote = isHistoricalPreApr2025 && sellerEligible206c1h
      ? `Historical Audit (FY ≤ 2024-25): Both qualify — Sec 194Q PREVAILS over Sec 206C(1H). Buyer deducts ${ratePct}% TDS on excess above ₹50L; Seller MUST NOT charge 206C(1H) TCS.`
      : `Current Law (FY 2025-26 / 2026-27): Buyer turnover >₹10Cr & purchases >₹50L — Buyer deducts ${ratePct}% TDS under Sec 194Q (Sec 393(1) IT Act 2025) on ₹${taxableExcessInr.toLocaleString("en-IN")}. Sec 206C(1H) TCS is inapplicable from 01-Apr-2025.`;
  } else if (sellerEligible206c1h) {
    if (isHistoricalPreApr2025) {
      applicableSection = "SEC_206C1H_TCS";
      responsibleParty = "SELLER_COLLECTS_TCS";
      ratePct = sellerHasValidPan ? 0.1 : 1; // Sec 206CC: 1% if buyer PAN missing
      taxAmountInr = r2((taxableExcessInr * ratePct) / 100);
      rulingNote = `Historical Audit (FY ≤ 2024-25): Buyer ≤₹10Cr while Seller >₹10Cr — Seller collected ${ratePct}% TCS under Sec 206C(1H) on receipts exceeding ₹50L.`;
    } else {
      applicableSection = "SEC_206C1H_ABOLISHED_APR2025";
      responsibleParty = "NONE";
      ratePct = 0;
      taxAmountInr = 0;
      rulingNote = "Finance Act 2025 Update: Section 206C(1H) TCS on sale of goods was made INAPPLICABLE from 01-Apr-2025. Since Buyer turnover ≤₹10Cr (no Sec 194Q), ₹0 TDS/TCS applies on standard goods trade (other specific TCS like Scrap 1% / Motor Vehicles >₹10L remain separate).";
    }
  }

  return {
    fyRegime: isHistoricalPreApr2025 ? "PRE_APR_2025_AUDIT" : "POST_APR_2025",
    buyerPrevFyTurnoverCr: buyerCr,
    sellerPrevFyTurnoverCr: sellerCr,
    fyTradeValueInr: tradeInr,
    thresholdInr: THRESHOLD_50L,
    taxableExcessInr,
    applicableSection,
    responsibleParty,
    ratePct,
    taxAmountInr,
    overlapResolved: buyerEligible194q && sellerEligible206c1h,
    rulingNote
  };
}

// ===== v57.0 PHASE 71: AS 11 FOREX REVALUATION, INDIRECT CASH-FLOW STATEMENT & BANK CMA DATA PACK =====

// ---- Phase 71A: 1-Tap Multi-Currency Forex Gain / Loss Revaluation Sheet (AS 11) ----
export function evaluateForexAs11Revaluation({ asOfDate = "", closingRates = {}, items = [] } = {}) {
  const dt = isIsoDate(asOfDate) ? asOfDate : getAccountsTodayIstIso();
  const ratesMap = { USD: 84.5, EUR: 91.2, GBP: 107.0, AED: 23.0, SGD: 63.0, ...closingRates };
  let totalBookedInr = 0;
  let totalRevaluedInr = 0;
  let totalUnrealizedGainInr = 0;
  let totalUnrealizedLossInr = 0;
  const rows = [];

  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !String(it.partyName || it.invoiceNo || "").trim()) continue;
    const type = String(it.type || "RECEIVABLE").trim().toUpperCase() === "PAYABLE" ? "PAYABLE" : "RECEIVABLE";
    const ccy = String(it.currency || "USD").trim().toUpperCase();
    const fcAmt = Math.max(0, r2(it.foreignAmount ?? 0));
    const bookRate = Math.max(0, Number(it.bookingRate ?? 0));
    const closeRate = Number(it.closingRate) > 0 ? Number(it.closingRate) : Number(ratesMap[ccy] ?? bookRate);
    if (!(fcAmt > 0) || !(bookRate > 0)) continue;

    const bookedInr = r2(fcAmt * bookRate);
    const revaluedInr = r2(fcAmt * closeRate);
    // AS 11: Receivable gains when INR weakens (closeRate > bookRate); Payable gains when INR strengthens (closeRate < bookRate)
    const gainLossInr = type === "RECEIVABLE" ? r2(revaluedInr - bookedInr) : r2(bookedInr - revaluedInr);

    totalBookedInr = r2(totalBookedInr + bookedInr);
    totalRevaluedInr = r2(totalRevaluedInr + revaluedInr);
    if (gainLossInr >= 0) totalUnrealizedGainInr = r2(totalUnrealizedGainInr + gainLossInr);
    else totalUnrealizedLossInr = r2(totalUnrealizedLossInr + Math.abs(gainLossInr));

    rows.push({
      invoiceNo: String(it.invoiceNo || `FX-${rows.length + 1}`).trim().toUpperCase(),
      partyName: String(it.partyName || "Foreign Party").trim(),
      type,
      currency: ccy,
      foreignAmount: fcAmt,
      bookingRate: bookRate,
      closingRate: closeRate,
      bookedInr,
      revaluedInr,
      gainLossInr,
      status: gainLossInr > 0 ? "UNREALIZED_GAIN" : gainLossInr < 0 ? "UNREALIZED_LOSS" : "FLAT"
    });
  }

  const netForexImpactInr = r2(totalUnrealizedGainInr - totalUnrealizedLossInr);
  return {
    asOfDate: dt,
    itemCount: rows.length,
    totalBookedInr,
    totalRevaluedInr,
    totalUnrealizedGainInr,
    totalUnrealizedLossInr,
    netForexImpactInr,
    pnlDirection: netForexImpactInr >= 0 ? "NET_FOREX_GAIN_CR_PNL" : "NET_FOREX_LOSS_DR_PNL",
    rows
  };
}

export function buildForexRevalCsv(res = {}) {
  const hdr = ["As Of", "Doc No", "Party", "Type", "CCY", "Foreign Amt", "Booking Rate", "Closing Rate", "Booked INR", "Revalued INR", "AS 11 Gain/(Loss) INR", "Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      res.asOfDate || "", r.invoiceNo, r.partyName, r.type, r.currency, Number(r.foreignAmount).toFixed(2),
      r.bookingRate, r.closingRate, Number(r.bookedInr).toFixed(2), Number(r.revaluedInr).toFixed(2),
      Number(r.gainLossInr).toFixed(2), r.status
    ].map(csvSafeCell).join(","));
  }
  lines.push([res.asOfDate || "", "NET AS 11 IMPACT", "", "", "", "", "", "", Number(res.totalBookedInr || 0).toFixed(2), Number(res.totalRevaluedInr || 0).toFixed(2), Number(res.netForexImpactInr || 0).toFixed(2), res.pnlDirection || ""].map(csvSafeCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 71B: Automated Indirect Cash-Flow Statement Builder (AS 3 — Operating / Investing / Financing) ----
export function buildIndirectCashFlowStatement({
  periodLabel = "FY 2026-27",
  openingCashBankInr = 0,
  netProfitBeforeTaxInr = 0,
  depreciationNonCashInr = 0,
  incomeTaxPaidInr = 0,
  changeReceivablesInr = 0,   // Positive = Receivables increased (cash outflow!)
  changeInventoryInr = 0,     // Positive = Inventory increased (cash outflow!)
  changePayablesInr = 0,      // Positive = Payables increased (cash inflow!)
  capexPurchaseInr = 0,
  assetSaleProceedsInr = 0,
  loansRaisedInr = 0,
  loansRepaidInr = 0,
  drawingsOrDividendsInr = 0,
  actualClosingCashBankInr = null
} = {}) {
  const openCash = r2(openingCashBankInr);
  const npbt = r2(netProfitBeforeTaxInr);
  const dep = Math.max(0, r2(depreciationNonCashInr));
  const taxPaid = Math.max(0, r2(incomeTaxPaidInr));
  const dRecv = r2(changeReceivablesInr);
  const dInv = r2(changeInventoryInr);
  const dPay = r2(changePayablesInr);

  const operatingBeforeWcInr = r2(npbt + dep);
  const workingCapitalImpactInr = r2(-dRecv - dInv + dPay);
  const cashFromOperatingInr = r2(operatingBeforeWcInr + workingCapitalImpactInr - taxPaid);

  const capex = Math.max(0, r2(capexPurchaseInr));
  const assetSales = Math.max(0, r2(assetSaleProceedsInr));
  const cashFromInvestingInr = r2(assetSales - capex);

  const raised = Math.max(0, r2(loansRaisedInr));
  const repaid = Math.max(0, r2(loansRepaidInr));
  const drawings = Math.max(0, r2(drawingsOrDividendsInr));
  const cashFromFinancingInr = r2(raised - repaid - drawings);

  const netCashChangeInr = r2(cashFromOperatingInr + cashFromInvestingInr + cashFromFinancingInr);
  const computedClosingCashInr = r2(openCash + netCashChangeInr);
  const hasActual = actualClosingCashBankInr !== null && actualClosingCashBankInr !== "" && Number.isFinite(Number(actualClosingCashBankInr));
  const reconDiffInr = hasActual ? r2(Number(actualClosingCashBankInr) - computedClosingCashInr) : 0;

  return {
    periodLabel: String(periodLabel || "FY 2026-27").trim(),
    openingCashBankInr: openCash,
    operatingBeforeWcInr,
    workingCapitalImpactInr,
    cashFromOperatingInr,
    cashFromInvestingInr,
    cashFromFinancingInr,
    netCashChangeInr,
    computedClosingCashInr,
    reconDiffInr,
    reconciled: !hasActual || Math.abs(reconDiffInr) < 1
  };
}

export function buildIndirectCashFlowCsv(cf = {}) {
  const rows = [
    ["AS 3 Cash-Flow Section", "Amount (INR)"],
    ["Operating Profit Before Working Capital", Number(cf.operatingBeforeWcInr || 0).toFixed(2)],
    ["Working Capital Adjustments", Number(cf.workingCapitalImpactInr || 0).toFixed(2)],
    ["A. Net Cash from Operating Activities", Number(cf.cashFromOperatingInr || 0).toFixed(2)],
    ["B. Net Cash from Investing Activities", Number(cf.cashFromInvestingInr || 0).toFixed(2)],
    ["C. Net Cash from Financing Activities", Number(cf.cashFromFinancingInr || 0).toFixed(2)],
    ["Net Increase / (Decrease) in Cash (A+B+C)", Number(cf.netCashChangeInr || 0).toFixed(2)],
    ["Opening Cash & Bank Equivalents", Number(cf.openingCashBankInr || 0).toFixed(2)],
    ["Closing Cash & Bank Equivalents", Number(cf.computedClosingCashInr || 0).toFixed(2)]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ---- Phase 71C: Smart Bank CMA-Data Working-Capital Assessment Pack (MPBF / DSCR / TOL-TNW) ----
export function evaluateBankCmaWorkingCapital({
  annualTurnoverInr = 0,
  patInr = 0,
  depreciationInr = 0,
  annualInterestInr = 0,
  annualPrincipalRepaymentInr = 0,
  currentAssetsInr = 0,
  otherCurrentLiabilitiesInr = 0, // Excluding bank CC/OD
  existingBankWcInr = 0,
  totalOutsideLiabilitiesInr = 0,
  tangibleNetWorthInr = 0
} = {}) {
  const sales = Math.max(0, r2(annualTurnoverInr));
  const pat = r2(patInr);
  const dep = Math.max(0, r2(depreciationInr));
  const intr = Math.max(0, r2(annualInterestInr));
  const prin = Math.max(0, r2(annualPrincipalRepaymentInr));
  const ca = Math.max(0, r2(currentAssetsInr));
  const ocl = Math.max(0, r2(otherCurrentLiabilitiesInr));
  const bankWc = Math.max(0, r2(existingBankWcInr));
  const tol = Math.max(0, r2(totalOutsideLiabilitiesInr));
  const tnw = Math.max(1, r2(tangibleNetWorthInr || 1));

  const totalCurrentLiabilitiesInr = r2(ocl + bankWc);
  const workingCapitalGapInr = Math.max(0, r2(ca - ocl));
  // Tandon Committee Method 2: Borrower must bring 25% of Current Assets as NWC; MPBF = 0.75*CA - OCL (capped at WCG)
  const minRequiredNwcInr = r2(ca * 0.25);
  const mpbfMethod2Inr = Math.max(0, r2(ca * 0.75 - ocl));
  // Nayak Committee Turnover Method (MSMEs up to ₹5 Cr): 20% of projected annual turnover
  const nayakTurnoverLimitInr = r2(sales * 0.20);

  const currentRatio = totalCurrentLiabilitiesInr > 0 ? Math.round((ca / totalCurrentLiabilitiesInr) * 100) / 100 : 0;
  const debtServiceDenom = r2(intr + prin);
  const dscr = debtServiceDenom > 0 ? Math.round(((pat + dep + intr) / debtServiceDenom) * 100) / 100 : 9.99;
  const tolToTnw = Math.round((tol / tnw) * 100) / 100;

  const flags = [];
  if (currentRatio < 1.33) flags.push(`Current Ratio ${currentRatio} is below Indian bank norm of 1.33.`);
  if (dscr < 1.25) flags.push(`DSCR ${dscr} is below bank minimum benchmark of 1.25.`);
  if (tolToTnw > 3.0) flags.push(`TOL/TNW leverage ${tolToTnw} exceeds standard 3.0x cap.`);

  return {
    workingCapitalGapInr,
    minRequiredNwcInr,
    mpbfMethod2Inr,
    nayakTurnoverLimitInr,
    recommendedWcLimitInr: sales > 0 && sales <= 50000000 ? Math.max(mpbfMethod2Inr, nayakTurnoverLimitInr) : mpbfMethod2Inr,
    currentRatio,
    dscr,
    tolToTnw,
    bankabilityStatus: flags.length === 0 ? "BANK_READY_STRONG" : flags.length === 1 ? "CONDITIONAL_REVIEW" : "RESTRUCTURE_REQUIRED",
    flags
  };
}

export function buildBankCmaCsv(cma = {}) {
  const rows = [
    ["CMA Ratio / Assessment Metric", "Value / Amount (INR)"],
    ["Working Capital Gap (CA - OCL)", Number(cma.workingCapitalGapInr || 0).toFixed(2)],
    ["Min 25% Borrower NWC Margin", Number(cma.minRequiredNwcInr || 0).toFixed(2)],
    ["Tandon Method-2 MPBF", Number(cma.mpbfMethod2Inr || 0).toFixed(2)],
    ["Nayak Turnover Method (20% Sales)", Number(cma.nayakTurnoverLimitInr || 0).toFixed(2)],
    ["Recommended Working Capital Limit", Number(cma.recommendedWcLimitInr || 0).toFixed(2)],
    ["Current Ratio (Norm >= 1.33)", cma.currentRatio],
    ["DSCR (Norm >= 1.25)", cma.dscr],
    ["TOL / TNW Leverage (Norm <= 3.0)", cma.tolToTnw],
    ["Bankability Verdict", cma.bankabilityStatus || ""]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafeCell).join(",")).join("\r\n") + "\r\n";
}

// ===== v58.0 PHASE 75A & 75B: FORM 3CD CLAUSE 44 TAX AUDIT & PHYSICAL FIXED-ASSET TAG QR AUDIT =====

// ---- Phase 75A: 1-Tap Form 3CD Clause 44 GST Expense Breakup Generator (Indian Tax Audit) ----
export function computeForm3cdClause44Breakup(expenses = []) {
  let totalExpenditureInr = 0;
  let registeredNormalInr = 0;
  let registeredExemptInr = 0;
  let compositionSchemeInr = 0;
  let unregisteredEntityInr = 0;
  const byHead = new Map();

  for (const e of Array.isArray(expenses) ? expenses : []) {
    if (!e || !String(e.expenseHead || e.vendorName || "").trim()) continue;
    const amt = Math.max(0, r2(e.amountInr ?? 0));
    if (!(amt > 0)) continue;
    const gstType = String(e.gstRegistrationType || "REGISTERED").trim().toUpperCase();
    const head = String(e.expenseHead || "General Expenses").trim();

    totalExpenditureInr = r2(totalExpenditureInr + amt);
    const cur = byHead.get(head) || { expenseHead: head, totalInr: 0, exemptInr: 0, compositionInr: 0, otherRegisteredInr: 0, unregisteredInr: 0 };
    cur.totalInr = r2(cur.totalInr + amt);

    if (gstType === "EXEMPT" || gstType === "NIL_RATED") {
      registeredExemptInr = r2(registeredExemptInr + amt);
      cur.exemptInr = r2(cur.exemptInr + amt);
    } else if (gstType === "COMPOSITION") {
      compositionSchemeInr = r2(compositionSchemeInr + amt);
      cur.compositionInr = r2(cur.compositionInr + amt);
    } else if (gstType === "UNREGISTERED") {
      unregisteredEntityInr = r2(unregisteredEntityInr + amt);
      cur.unregisteredInr = r2(cur.unregisteredInr + amt);
    } else {
      registeredNormalInr = r2(registeredNormalInr + amt);
      cur.otherRegisteredInr = r2(cur.otherRegisteredInr + amt);
    }
    byHead.set(head, cur);
  }

  const totalRegisteredInr = r2(registeredExemptInr + compositionSchemeInr + registeredNormalInr);
  const reconciled = Math.abs(totalExpenditureInr - (totalRegisteredInr + unregisteredEntityInr)) < 0.05;
  const unregisteredSharePct = totalExpenditureInr > 0 ? Math.round((unregisteredEntityInr / totalExpenditureInr) * 1000) / 10 : 0;

  return {
    lineCount: Array.isArray(expenses) ? expenses.length : 0,
    totalExpenditureInr,
    registeredExemptInr,
    compositionSchemeInr,
    registeredNormalInr,
    totalRegisteredInr,
    unregisteredEntityInr,
    unregisteredSharePct,
    reconciled,
    rows: [...byHead.values()].sort((a, b) => b.totalInr - a.totalInr)
  };
}

export function buildForm3cdClause44Csv(res = {}) {
  const hdr = [
    "Expense Head",
    "Col 2: Total Expenditure (INR)",
    "Col 3: Exempt Goods/Services (Reg)",
    "Col 4: Composition Entities (Reg)",
    "Col 5: Other Registered Entities",
    "Col 6: Total Registered (3+4+5)",
    "Col 7: Unregistered Entities"
  ];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    const totReg = r2(r.exemptInr + r.compositionInr + r.otherRegisteredInr);
    lines.push([
      r.expenseHead, Number(r.totalInr).toFixed(2), Number(r.exemptInr).toFixed(2),
      Number(r.compositionInr).toFixed(2), Number(r.otherRegisteredInr).toFixed(2),
      Number(totReg).toFixed(2), Number(r.unregisteredInr).toFixed(2)
    ].map(csvSafeCell).join(","));
  }
  lines.push([
    "GRAND TOTAL (FORM 3CD CLAUSE 44)",
    Number(res.totalExpenditureInr || 0).toFixed(2),
    Number(res.registeredExemptInr || 0).toFixed(2),
    Number(res.compositionSchemeInr || 0).toFixed(2),
    Number(res.registeredNormalInr || 0).toFixed(2),
    Number(res.totalRegisteredInr || 0).toFixed(2),
    Number(res.unregisteredEntityInr || 0).toFixed(2)
  ].map(csvSafeCell).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 75B: Automated Physical Fixed-Asset Tag QR Sheet & Verification Audit ----
export function evaluatePhysicalAssetVerification(assets = []) {
  let verifiedCount = 0;
  let missingCount = 0;
  let damagedCount = 0;
  let totalBookValueInr = 0;
  let missingValueInr = 0;
  const rows = [];

  for (const a of Array.isArray(assets) ? assets : []) {
    if (!a || !String(a.assetTag || a.assetName || "").trim()) continue;
    const tag = String(a.assetTag || `FA-${String(rows.length + 1).padStart(3, "0")}`).trim().toUpperCase();
    const bookVal = Math.max(0, r2(a.bookValueInr ?? 0));
    const st = String(a.verificationStatus || "VERIFIED").trim().toUpperCase();
    const status = ["VERIFIED", "MISSING", "DAMAGED", "PENDING"].includes(st) ? st : "PENDING";

    totalBookValueInr = r2(totalBookValueInr + bookVal);
    if (status === "VERIFIED") verifiedCount += 1;
    else if (status === "MISSING") { missingCount += 1; missingValueInr = r2(missingValueInr + bookVal); }
    else if (status === "DAMAGED") damagedCount += 1;

    rows.push({
      assetTag: tag,
      assetName: String(a.assetName || tag).trim(),
      location: String(a.location || "HQ").trim(),
      custodian: String(a.custodian || "Admin").trim(),
      bookValueInr: bookVal,
      verificationStatus: status,
      qrPayload: `FV-ASSET|${tag}|${String(a.assetName || "").slice(0, 24)}|${String(a.location || "HQ").slice(0, 16)}`
    });
  }

  const verifiedPct = rows.length > 0 ? Math.round((verifiedCount / rows.length) * 1000) / 10 : 0;
  return {
    assetCount: rows.length,
    verifiedCount,
    missingCount,
    damagedCount,
    verifiedPct,
    totalBookValueInr,
    missingValueInr,
    auditStatus: missingCount > 0 ? "MISSING_ASSETS_INVESTIGATE" : verifiedPct === 100 && rows.length > 0 ? "PHYSICAL_AUDIT_CLEAN" : "VERIFICATION_IN_PROGRESS",
    rows
  };
}

function buildMiniAssetMatrixSvg(seed = "") {
  const s = String(seed || "FA001");
  const cells = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const finder = (row < 3 && col < 3) || (row < 3 && col > 3) || (row > 3 && col < 3);
      const hashBit = ((s.charCodeAt((row * 7 + col) % s.length) + row * 13 + col * 7) % 2) === 0;
      if (finder || hashBit) {
        cells.push(`<rect x="${col * 6 + 2}" y="${row * 6 + 2}" width="5" height="5" fill="#0B1120"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 46 46">${cells.join("")}</svg>`;
}

export function buildAssetQrTagsPrintableHtml({ companyName = "FlowVerse Business", audit = {} } = {}) {
  const cards = (Array.isArray(audit.rows) ? audit.rows : []).map((r) => `
    <div class="tag">
      <div class="qr">${buildMiniAssetMatrixSvg(r.assetTag)}</div>
      <div class="info">
        <div class="co">${escHtmlLocal(companyName)}</div>
        <div class="id">${escHtmlLocal(r.assetTag)}</div>
        <div class="nm">${escHtmlLocal(r.assetName)}</div>
        <div class="sub">${escHtmlLocal(r.location)} · ${escHtmlLocal(r.custodian)}</div>
      </div>
    </div>
  `).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fixed-Asset Tag QR Sheet — ${escHtmlLocal(companyName)}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:14px;color:#0B1120}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.tag{display:flex;gap:8px;align-items:center;border:1.5px solid #0B1120;border-radius:8px;padding:7px;page-break-inside:avoid}
.co{font-size:8.5px;font-weight:800;color:#475569;text-transform:uppercase}.id{font-size:12px;font-weight:900;color:#1D4ED8}.nm{font-size:10.5px;font-weight:700}.sub{font-size:9px;color:#475569}</style></head>
<body><h3 style="margin:0 0 10px;">Fixed-Asset Physical Tag QR Sheet — ${escHtmlLocal(companyName)}</h3><div class="grid">${cards || "<p>No assets listed.</p>"}</div></body></html>`;
}

export function buildAssetVerificationCsv(res = {}) {
  const hdr = ["Asset Tag", "Asset Name", "Location", "Custodian", "Book Value (INR)", "Verification Status"];
  const lines = [hdr.map(csvSafeCell).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.assetTag, r.assetName, r.location, r.custodian, Number(r.bookValueInr).toFixed(2), r.verificationStatus].map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
