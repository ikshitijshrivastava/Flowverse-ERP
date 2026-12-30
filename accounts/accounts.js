// AccountsFlow-ERP Main Controller (v65.0.0)
import {
  FLOWVERSE_TOOL_REGISTRY,
  FIXED_ASSETS_KEY_PREFIX,
  TDS_LEDGER_KEY_PREFIX,
  PDC_REGISTRY_KEY_PREFIX,
  computeFixedAssetRegister,
  evaluateTdsDeductionEntries,
  evaluatePdcMaturityTracker,
  FLOWVERSE_FIREBASE_CONFIG,
  escapeHtml,
  formatInr
} from "/firebase-config.js";
import {
  PETTY_CASH_KEY_PREFIX,
  STATUTORY_FILED_KEY_PREFIX,
  YEAREND_CHECKLIST_KEY_PREFIX,
  getAccountsTodayIstIso,
  computeCashflowRunway90d,
  buildCashflowRunwayCsv,
  evaluatePettyCashImprest,
  buildPettyCashCsv,
  buildStatutoryComplianceCalendar,
  buildStatutoryCalendarCsv,
  evaluateYearEndClosingChecklist,
  buildYearEndChecklistCsv,
  MSME_UDYAM_KEY_PREFIX,
  parseTrialBalanceLines,
  buildCaAuditWorkingPaperBinder,
  buildCaAuditBinderPrintableHtml,
  buildCaAuditBinderCsv,
  buildBankChequeAndAdvice,
  buildChequeAdvicePrintableHtml,
  buildPaymentAdviceWhatsAppText,
  evaluateMsmeUdyamVendorTracker,
  buildMsmeUdyamCsv,
  BGLC_REGISTER_KEY_PREFIX,
  computeGstr3bItcSetOffRule88A,
  buildGstr3bSetOffCsv,
  computeAdvanceTaxEstimate,
  buildAdvanceTaxCsv,
  evaluateBgLcExpiryRegister,
  buildBgLcRegisterCsv,
  RCM_LEDGER_KEY_PREFIX,
  MULTIBANK_ACCOUNTS_KEY_PREFIX,
  computeRcmSelfInvoice,
  buildRcmSelfInvoicePrintableHtml,
  buildRcmLedgerCsv,
  evaluateMultiBankCashPosition,
  buildMultiBankCashCsv,
  buildVendorBalanceConfirmation,
  buildVendorConfirmationPrintableHtml,
  buildVendorConfirmationWhatsAppText,
  evaluateVendorItcHoldBlocker,
  buildItcHoldWhatsAppText,
  buildItcHoldBlockerCsv,
  computeBranchCostCenterPnl,
  buildBranchCostCenterCsv,
  computePartnerCapitalLedger,
  buildPartnerCapitalCsv,
  validateGstr1Table12Hsn,
  buildGstr1Table12Csv,
  reconcileInterBranchContras,
  buildInterBranchContraCsv,
  evaluateSec194qVs206c1h,
  evaluateForexAs11Revaluation,
  buildForexRevalCsv,
  buildIndirectCashFlowStatement,
  buildIndirectCashFlowCsv,
  evaluateBankCmaWorkingCapital,
  buildBankCmaCsv,
  computeForm3cdClause44Breakup,
  buildForm3cdClause44Csv,
  evaluatePhysicalAssetVerification,
  buildAssetQrTagsPrintableHtml,
  buildAssetVerificationCsv
} from "./accounts-engine.js";

const $ = (id) => document.getElementById(id);
let activeWsUid = "local";
let activeCompanyName = "FlowVerse Business";
let lastRunway = null;
let lastStatCal = null;
let lastPettyReg = null;
let lastYearEnd = null;
let lastCaBinder = null;
let lastChequeAdv = null;
let lastMsmeEval = null;
let last3bSetOff = null;
let lastAdvTax = null;
let lastBgLcEval = null;
let lastRcmInvoice = null;
let lastMultiBank = null;
let lastVendorConf = null;
let lastItcHold = null;
let lastBranchPnl = null;
let lastPartnerCap = null;
let lastTable12 = null;
let lastContraRecon = null;
let lastForexReval = null;
let lastIndirectCf = null;
let lastCmaPack = null;
let last3cdBreakup = null;
let lastAssetQrAudit = null;

function showToast(msg) {
  const el = $("af-toast");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.style.display = "none"; }, 2800);
}

function downloadCsv(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function switchTab(tabKey) {
  document.querySelectorAll(".af-tab").forEach((b) => {
    const isAct = b.getAttribute("data-af-tab") === tabKey;
    b.classList.toggle("active", isAct);
    if (isAct && typeof b.scrollIntoView === "function") {
      try { b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch {}
    }
  });
  document.querySelectorAll(".af-pane").forEach((p) => p.classList.toggle("hidden", p.id !== `apane-${tabKey}`));
  if ($("af-tab-jump") && $("af-tab-jump").value !== tabKey) $("af-tab-jump").value = tabKey;
}
$("af-tab-jump")?.addEventListener("change", (e) => {
  if (e.target?.value) switchTab(e.target.value);
});

document.querySelectorAll("[data-af-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.getAttribute("data-af-tab")));
});

$("af-btn-toggle-topbar")?.addEventListener("click", () => {
  const hdr = $("af-topbar");
  if (!hdr) return;
  const col = hdr.classList.toggle("is-collapsed");
  $("af-btn-toggle-topbar").textContent = col ? "▾" : "▴";
  $("af-btn-toggle-topbar").setAttribute("aria-expanded", String(!col));
});
$("af-btn-print")?.addEventListener("click", () => window.print());

// ---- Tab 1: 90-Day Cashflow Runway & Quick Tools ----
function renderRunway() {
  const plan = computeCashflowRunway90d({
    openingCashInr: $("af-cf-open")?.value || 0,
    receivablesDue30dInr: $("af-cf-recv")?.value || 0,
    payablesDue30dInr: $("af-cf-pay")?.value || 0,
    monthlyExpectedSalesInr: $("af-cf-sales")?.value || 0,
    collectionRatePct: $("af-cf-coll")?.value ?? 80,
    monthlyVariableCogsPct: $("af-cf-cogs")?.value ?? 65,
    monthlyFixedOpexInr: $("af-cf-opex")?.value || 0,
    monthlyEmiInr: $("af-cf-emi")?.value || 0
  });
  lastRunway = plan;
  const badge = $("af-cf-badge");
  if (badge) {
    badge.className = `af-badge ${plan.tone === "error" ? "err" : plan.tone === "warn" ? "warn" : "ok"}`;
    badge.textContent = plan.selfSustaining ? "SELF-SUSTAINING ✔" : `RUNWAY: ${plan.runwayMonths} MO`;
  }
  const kpiEl = $("af-cf-kpis");
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="af-kpi"><small>Day 30 Projected Cash</small><strong style="color:${plan.cashDay30Inr < 0 ? "#B91C1C" : "#1D4ED8"};">${formatInr(plan.cashDay30Inr)}</strong></div>
      <div class="af-kpi"><small>Day 60 Projected Cash</small><strong style="color:${plan.cashDay60Inr < 0 ? "#B91C1C" : "#0F172A"};">${formatInr(plan.cashDay60Inr)}</strong></div>
      <div class="af-kpi"><small>Day 90 Projected Cash</small><strong style="color:${plan.cashDay90Inr < 0 ? "#B91C1C" : "#15803D"};">${formatInr(plan.cashDay90Inr)}</strong></div>
      <div class="af-kpi"><small>Monthly Net Cashflow</small><strong>${formatInr(plan.monthlyNetOperatingFlowInr)}</strong></div>
    `;
  }
  if ($("af-cf-advice")) $("af-cf-advice").textContent = plan.advice;
}

function renderAccountsQuickTools() {
  const host = $("af-quick-tools-grid");
  if (!host) return;
  const accTools = FLOWVERSE_TOOL_REGISTRY.filter((t) => t.ownerApp === "accounts");
  host.innerHTML = accTools.map((t) => {
    if (t.accountsTab) {
      return `<button type="button" class="af-btn" data-jump-aftab="${escapeHtml(t.accountsTab)}">${escapeHtml(t.title)}</button>`;
    }
    return `<a href="/?openTool=${encodeURIComponent(t.panelId)}" class="af-btn">${escapeHtml(t.title)} ↗</a>`;
  }).join("");
  host.querySelectorAll("[data-jump-aftab]").forEach((b) => {
    b.addEventListener("click", () => switchTab(b.getAttribute("data-jump-aftab")));
  });
}

$("af-btn-cf-calc")?.addEventListener("click", () => { renderRunway(); showToast("Updated 90-Day Cashflow Runway forecast!"); });
$("af-btn-cf-csv")?.addEventListener("click", () => {
  if (!lastRunway) renderRunway();
  downloadCsv(`AccountsFlow-Cashflow-Runway-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildCashflowRunwayCsv(lastRunway));
  showToast("Downloaded 90-Day Cashflow Runway CSV!");
});

// ---- Tab 2: Statutory Compliance Calendar ----
if ($("af-stat-month") && !$("af-stat-month").value) $("af-stat-month").value = getAccountsTodayIstIso().slice(0, 7);
function loadFiledIds() {
  try { return JSON.parse(localStorage.getItem(STATUTORY_FILED_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveFiledIds(arr) {
  try { localStorage.setItem(STATUTORY_FILED_KEY_PREFIX + activeWsUid, JSON.stringify(arr)); } catch {}
}

function renderStatutoryCalendar() {
  const cal = buildStatutoryComplianceCalendar({
    monthStr: $("af-stat-month")?.value || getAccountsTodayIstIso().slice(0, 7),
    qrmpEnabled: $("af-stat-qrmp")?.value === "1",
    hasPfEsic: $("af-stat-pf")?.value !== "0",
    filedIds: loadFiledIds()
  });
  lastStatCal = cal;
  if ($("af-stat-badge")) {
    $("af-stat-badge").className = `af-badge ${cal.overdueCount > 0 ? "err" : cal.dueSoonCount > 0 ? "warn" : "ok"}`;
    $("af-stat-badge").textContent = `${cal.filedCount}/${cal.totalCount} Filed · ${cal.overdueCount} Overdue`;
  }
  if ($("af-stat-kpis")) {
    $("af-stat-kpis").innerHTML = `
      <div class="af-kpi"><small>Filings This Period</small><strong>${cal.totalCount}</strong></div>
      <div class="af-kpi"><small>Overdue</small><strong style="color:#B91C1C;">${cal.overdueCount}</strong></div>
      <div class="af-kpi"><small>Due ≤ 5 Days</small><strong style="color:#C2410C;">${cal.dueSoonCount}</strong></div>
      <div class="af-kpi"><small>Filed ✔</small><strong style="color:#15803D;">${cal.filedCount}</strong></div>
    `;
  }
  const listEl = $("af-stat-list");
  if (!listEl) return;
  listEl.innerHTML = cal.items.map((it) => `
    <div class="af-row">
      <div>
        <strong>${escapeHtml(it.title)}</strong> <span class="af-badge ${it.tone === "error" ? "err" : it.tone === "warn" ? "warn" : it.tone === "ok" ? "ok" : ""}">${escapeHtml(it.status)}</span>
        <div style="font-size:11.5px;color:#475569;">${escapeHtml(it.law)} · Due: <strong>${escapeHtml(it.dueDate)}</strong> (${it.daysLeft >= 0 ? `in ${it.daysLeft}d` : `${Math.abs(it.daysLeft)}d past`}) · ${escapeHtml(it.notes)}</div>
      </div>
      <button type="button" class="af-btn" data-toggle-filed="${escapeHtml(it.id)}">${it.isFiled ? "↩ Reopen" : "✔ Mark Filed"}</button>
    </div>
  `).join("");
  listEl.querySelectorAll("[data-toggle-filed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-toggle-filed");
      const cur = new Set(loadFiledIds());
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      saveFiledIds([...cur]);
      renderStatutoryCalendar();
      showToast("Updated statutory filing status!");
    });
  });
}

$("af-btn-stat-refresh")?.addEventListener("click", renderStatutoryCalendar);
$("af-stat-month")?.addEventListener("change", renderStatutoryCalendar);
$("af-stat-qrmp")?.addEventListener("change", renderStatutoryCalendar);
$("af-stat-pf")?.addEventListener("change", renderStatutoryCalendar);
$("af-btn-stat-csv")?.addEventListener("click", () => {
  if (!lastStatCal) renderStatutoryCalendar();
  downloadCsv(`AccountsFlow-Statutory-Calendar-${lastStatCal.monthStr}.csv`, buildStatutoryCalendarCsv(lastStatCal));
  showToast("Downloaded Statutory Compliance CSV!");
});

// ---- Tab 3: Live Cross-Register Snapshot (TDS, Fixed Assets, PDCs) ----
function renderLedgersSnapshot() {
  const host = $("af-ledgers-kpis");
  if (!host) return;
  let assets = [];
  let tds = [];
  let pdcs = [];
  try { assets = JSON.parse(localStorage.getItem(FIXED_ASSETS_KEY_PREFIX + activeWsUid) || "[]"); } catch {}
  try { tds = JSON.parse(localStorage.getItem(TDS_LEDGER_KEY_PREFIX + activeWsUid) || "[]"); } catch {}
  try { pdcs = JSON.parse(localStorage.getItem(PDC_REGISTRY_KEY_PREFIX + activeWsUid) || "[]"); } catch {}

  const faRes = computeFixedAssetRegister({ assets });
  const tdsRes = evaluateTdsDeductionEntries(tds);
  const pdcRes = evaluatePdcMaturityTracker(pdcs);
  host.innerHTML = `
    <div class="af-kpi"><small>Pending TDS Challan 281</small><strong style="color:#B91C1C;">${formatInr(tdsRes.totalPendingInr)}</strong></div>
    <div class="af-kpi"><small>Fixed Assets Closing WDV</small><strong style="color:#1D4ED8;">${formatInr(faRes.totalClosingWdvInr)}</strong></div>
    <div class="af-kpi"><small>Inward PDCs Pending</small><strong style="color:#15803D;">${formatInr(pdcRes.inwardPendingInr)}</strong></div>
    <div class="af-kpi"><small>Outward PDCs Pending</small><strong style="color:#C2410C;">${formatInr(pdcRes.outwardPendingInr)}</strong></div>
  `;
}
$("af-btn-sync-ledgers")?.addEventListener("click", () => { renderLedgersSnapshot(); showToast("Synced workspace ledgers!"); });

// ---- Tab 4: Petty-Cash & Branch Imprest Register (Phase 54A) ----
function loadPettyVouchers() {
  try { return JSON.parse(localStorage.getItem(PETTY_CASH_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function savePettyVouchers(list) {
  try { localStorage.setItem(PETTY_CASH_KEY_PREFIX + activeWsUid, JSON.stringify(list.slice(0, 200))); } catch {}
}

function renderPettyCash() {
  const reg = evaluatePettyCashImprest({
    imprestLimitInr: $("af-pc-limit")?.value || 15000,
    vouchers: loadPettyVouchers()
  });
  lastPettyReg = reg;
  if ($("af-pc-badge")) {
    $("af-pc-badge").className = `af-badge ${reg.sec40A3Alerts > 0 ? "err" : reg.replenishmentNeededInr > 0 ? "warn" : "ok"}`;
    $("af-pc-badge").textContent = `Cash In Hand: ${formatInr(reg.cashInHandInr)}`;
  }
  if ($("af-pc-kpis")) {
    $("af-pc-kpis").innerHTML = `
      <div class="af-kpi"><small>Imprest Float</small><strong>${formatInr(reg.imprestLimitInr)}</strong></div>
      <div class="af-kpi"><small>Total Spent</small><strong style="color:#C2410C;">${formatInr(reg.totalSpentInr)}</strong></div>
      <div class="af-kpi"><small>Cash In Hand</small><strong style="color:#15803D;">${formatInr(reg.cashInHandInr)}</strong></div>
      <div class="af-kpi"><small>Replenishment Needed</small><strong style="color:#1D4ED8;">${formatInr(reg.replenishmentNeededInr)}</strong></div>
    `;
  }
  const listEl = $("af-pc-list");
  if (!listEl) return;
  if (!reg.rows.length) {
    listEl.innerHTML = '<div style="font-size:12px;color:#475569;">No petty-cash vouchers logged yet. Record a cash expense above or tap <strong>Load Sample Vouchers</strong>.</div>';
    return;
  }
  listEl.innerHTML = reg.rows.slice(0, 15).map((r) => `
    <div class="af-row">
      <div>
        <strong>${escapeHtml(r.voucherNo)}</strong> · ${escapeHtml(r.category)} (${escapeHtml(r.branchName)})
        ${r.sec40A3Flag ? '<span class="af-badge err">Sec 40A(3) &gt;₹10k Cash!</span>' : `<span class="af-badge ${r.type === "TOPUP" ? "ok" : ""}">${escapeHtml(r.type)}</span>`}
        <div style="font-size:11.5px;color:#475569;">${escapeHtml(r.voucherDate)} · ${escapeHtml(r.paidTo)}</div>
      </div>
      <strong>${r.type === "TOPUP" ? "+" : "-"}${formatInr(r.amountInr)}</strong>
    </div>
  `).join("");
}

$("af-btn-pc-add")?.addEventListener("click", () => {
  const amt = Math.max(1, Number($("af-pc-amt")?.value || 0));
  const list = loadPettyVouchers();
  list.unshift({
    id: `pc_${Date.now().toString(36)}`,
    voucherNo: `PCV-${String(list.length + 101)}`,
    voucherDate: getAccountsTodayIstIso(),
    type: $("af-pc-type")?.value || "EXPENSE",
    branchName: ($("af-pc-branch")?.value || "Main Branch").trim(),
    category: $("af-pc-cat")?.value || "Misc Cash",
    paidTo: ($("af-pc-to")?.value || "Cash").trim(),
    amountInr: amt
  });
  savePettyVouchers(list);
  if ($("af-pc-to")) $("af-pc-to").value = "";
  renderPettyCash();
  showToast(`Recorded petty-cash voucher (${formatInr(amt)})!`);
});
$("af-btn-pc-sample")?.addEventListener("click", () => {
  const t = getAccountsTodayIstIso();
  savePettyVouchers([
    { id: "pc_s1", voucherNo: "PCV-101", voucherDate: t, type: "EXPENSE", branchName: "Bengaluru HQ", category: "Courier & Postage", paidTo: "DTDC Express", amountInr: 850 },
    { id: "pc_s2", voucherNo: "PCV-102", voucherDate: t, type: "EXPENSE", branchName: "Bengaluru HQ", category: "Tea & Pantry", paidTo: "Staff Pantry", amountInr: 1450 },
    { id: "pc_s3", voucherNo: "PCV-103", voucherDate: t, type: "EXPENSE", branchName: "Godown 2", category: "Site / Shop Repairs", paidTo: "Shutter Welder (Cash)", amountInr: 11500 }
  ]);
  renderPettyCash();
  showToast("Loaded 3 sample Petty-Cash vouchers (includes Sec 40A(3) >₹10k alert)!");
});
$("af-btn-pc-csv")?.addEventListener("click", () => {
  if (!lastPettyReg) renderPettyCash();
  downloadCsv(`AccountsFlow-PettyCash-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildPettyCashCsv(lastPettyReg));
  showToast("Downloaded Petty-Cash Imprest CSV!");
});

// ---- Tab 5: Year-End Books Closing Checklist (Phase 55C) ----
function loadYearEndDone() {
  try { return JSON.parse(localStorage.getItem(YEAREND_CHECKLIST_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveYearEndDone(arr) {
  try { localStorage.setItem(YEAREND_CHECKLIST_KEY_PREFIX + activeWsUid, JSON.stringify(arr)); } catch {}
}

function renderYearEndChecklist() {
  const res = evaluateYearEndClosingChecklist({ completedIds: loadYearEndDone() });
  lastYearEnd = res;
  if ($("af-ye-badge")) {
    $("af-ye-badge").className = `af-badge ${res.readiness === "AUDIT_READY" ? "ok" : res.criticalPendingCount > 0 ? "warn" : ""}`;
    $("af-ye-badge").textContent = `${res.completionPct}% Closed (${res.doneCount}/${res.totalCount})`;
  }
  if ($("af-ye-kpis")) {
    $("af-ye-kpis").innerHTML = `
      <div class="af-kpi"><small>Completion Progress</small><strong style="color:#1D4ED8;">${res.completionPct}%</strong></div>
      <div class="af-kpi"><small>Tasks Completed</small><strong style="color:#15803D;">${res.doneCount} / ${res.totalCount}</strong></div>
      <div class="af-kpi"><small>Critical Pending</small><strong style="color:#B91C1C;">${res.criticalPendingCount}</strong></div>
    `;
  }
  const listEl = $("af-ye-list");
  if (!listEl) return;
  listEl.innerHTML = res.items.map((it) => `
    <div class="af-row">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;">
        <input type="checkbox" data-ye-chk="${escapeHtml(it.id)}" ${it.done ? "checked" : ""} style="width:18px;height:18px;" />
        <span><strong>${escapeHtml(it.title)}</strong> <span class="af-badge ${it.critical ? "warn" : ""}">${escapeHtml(it.area)}</span></span>
      </label>
      <span class="af-badge ${it.done ? "ok" : ""}">${it.done ? "DONE ✔" : "PENDING"}</span>
    </div>
  `).join("");
  listEl.querySelectorAll("[data-ye-chk]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-ye-chk");
      const cur = new Set(loadYearEndDone());
      if (cb.checked) cur.add(id);
      else cur.delete(id);
      saveYearEndDone([...cur]);
      renderYearEndChecklist();
    });
  });
}

$("af-btn-ye-csv")?.addEventListener("click", () => {
  if (!lastYearEnd) renderYearEndChecklist();
  downloadCsv(`AccountsFlow-YearEnd-Close-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildYearEndChecklistCsv(lastYearEnd));
  showToast("Downloaded Year-End CA Sign-Off CSV!");
});

// ---- Tab 6: Phase 56 CA Audit Binder, Cheque-Printing & MSME Udyam 43B(h) ----
function printHtmlDoc(htmlStr) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(f);
  f.contentDocument.open();
  f.contentDocument.write(htmlStr);
  f.contentDocument.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch {} setTimeout(() => f.remove(), 1200); }, 180);
}

function runCaBinder() {
  const rows = parseTrialBalanceLines($("af-ca-tb-input")?.value || "");
  const binder = buildCaAuditWorkingPaperBinder({
    companyName: activeCompanyName || "FlowVerse Business",
    trialBalanceRows: rows,
    mcaEditLogCount: 24
  });
  lastCaBinder = binder;
  if ($("af-ca-badge")) {
    $("af-ca-badge").className = `af-badge ${binder.isBalanced && binder.scrutinyFlagCount === 0 ? "ok" : "warn"}`;
    $("af-ca-badge").textContent = binder.isBalanced ? "BALANCED ✔" : `DIFF ${formatInr(binder.differenceInr)}`;
  }
  if ($("af-ca-kpis")) {
    $("af-ca-kpis").innerHTML = `
      <div class="af-kpi"><small>Total Debit</small><strong>${formatInr(binder.totalDebitInr)}</strong></div>
      <div class="af-kpi"><small>Total Credit</small><strong>${formatInr(binder.totalCreditInr)}</strong></div>
      <div class="af-kpi"><small>Difference</small><strong style="color:${binder.isBalanced ? "#15803D" : "#B91C1C"};">${formatInr(binder.differenceInr)}</strong></div>
      <div class="af-kpi"><small>Scrutiny Flags</small><strong>${binder.scrutinyFlagCount}</strong></div>
    `;
  }
  if ($("af-ca-flags")) {
    $("af-ca-flags").innerHTML = binder.scrutinyFlags.length
      ? binder.scrutinyFlags.map((f) => `<div class="af-row" style="border-color:#FED7AA;background:#FFF7ED;"><span>⚠️ ${escapeHtml(f)}</span></div>`).join("")
      : '<div class="af-row" style="border-color:#BBF7D0;background:#F0FDF4;"><span>✔ Trial Balance balanced with 0 scrutiny flags.</span></div>';
  }
}
$("af-btn-ca-run")?.addEventListener("click", () => { runCaBinder(); showToast("Built CA Audit Working-Paper Binder!"); });
$("af-btn-ca-sample")?.addEventListener("click", () => {
  if ($("af-ca-tb-input")) {
    $("af-ca-tb-input").value = [
      "Ledger, Group, Debit, Credit",
      "Cash & Bank, Current Assets, 450000, 0",
      "Trade Receivables, Current Assets, 320000, 0",
      "Closing Inventory, Current Assets, 280000, 0",
      "Capital & Reserves, Equity, 0, 700000",
      "Trade Payables, Current Liabilities, 0, 210000",
      "Net Profit Retained, Reserves, 0, 140000"
    ].join("\n");
  }
  runCaBinder();
});
$("af-btn-ca-print")?.addEventListener("click", () => { if (!lastCaBinder) runCaBinder(); printHtmlDoc(buildCaAuditBinderPrintableHtml(lastCaBinder)); });
$("af-btn-ca-csv")?.addEventListener("click", () => { if (!lastCaBinder) runCaBinder(); downloadCsv(`AccountsFlow-CA-Audit-Binder-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildCaAuditBinderCsv(lastCaBinder)); });

if ($("af-chq-date") && !$("af-chq-date").value) $("af-chq-date").value = getAccountsTodayIstIso();
function renderChequeAdvice() {
  const adv = buildBankChequeAndAdvice({
    payerCompany: activeCompanyName || "FlowVerse Business",
    payeeName: $("af-chq-payee")?.value || "Payee",
    bankName: $("af-chq-bank")?.value || "Bank",
    chequeNo: $("af-chq-no")?.value || "000101",
    chequeDate: $("af-chq-date")?.value || getAccountsTodayIstIso(),
    amountInr: $("af-chq-amt")?.value || 0,
    tdsDeductedInr: $("af-chq-tds")?.value || 0,
    invoiceRef: $("af-chq-ref")?.value || ""
  });
  lastChequeAdv = adv;
  if ($("af-chq-badge")) $("af-chq-badge").textContent = `${formatInr(adv.amountInr)} · #${adv.chequeNo}`;
  if ($("af-chq-preview-box")) {
    $("af-chq-preview-box").innerHTML = `<strong>A/C PAYEE ONLY</strong> · Pay <strong>${escapeHtml(adv.payeeName)}</strong> · <strong>${escapeHtml(adv.amountInWords)}</strong> (${formatInr(adv.amountInr)} net · Gross settled ${formatInr(adv.grossSettledInr)})`;
  }
  if ($("af-btn-chq-wa")) {
    $("af-btn-chq-wa").href = `https://wa.me/?text=${encodeURIComponent(buildPaymentAdviceWhatsAppText(adv))}`;
  }
}
$("af-btn-chq-preview")?.addEventListener("click", () => { renderChequeAdvice(); showToast("Updated Cheque & Payment Advice preview!"); });
$("af-btn-chq-print")?.addEventListener("click", () => { if (!lastChequeAdv) renderChequeAdvice(); printHtmlDoc(buildChequeAdvicePrintableHtml(lastChequeAdv)); });

if ($("af-msme-billdate") && !$("af-msme-billdate").value) $("af-msme-billdate").value = getAccountsTodayIstIso();
function loadMsmeVendors() {
  try { return JSON.parse(localStorage.getItem(MSME_UDYAM_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveMsmeVendors(list) {
  try { localStorage.setItem(MSME_UDYAM_KEY_PREFIX + activeWsUid, JSON.stringify(list.slice(0, 200))); } catch {}
}
function renderMsmeTracker() {
  const ev = evaluateMsmeUdyamVendorTracker(loadMsmeVendors());
  lastMsmeEval = ev;
  if ($("af-msme-badge")) {
    $("af-msme-badge").className = `af-badge ${ev.sec43bhOverdueCount > 0 ? "err" : ev.declarationMissingCount > 0 ? "warn" : "ok"}`;
    $("af-msme-badge").textContent = `${ev.vendorCount} Vendors · ${ev.sec43bhOverdueCount} 43B(h) Overdue`;
  }
  if ($("af-msme-kpis")) {
    $("af-msme-kpis").innerHTML = `
      <div class="af-kpi"><small>Micro / Small (43B(h))</small><strong>${ev.microSmallCount}</strong></div>
      <div class="af-kpi"><small>Pending Declarations</small><strong style="color:#C2410C;">${ev.declarationMissingCount}</strong></div>
      <div class="af-kpi"><small>43B(h) Disallowance Risk</small><strong style="color:#B91C1C;">${formatInr(ev.sec43bhExposureInr)}</strong></div>
    `;
  }
  const listEl = $("af-msme-list");
  if (!listEl) return;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div style="font-size:12px;color:#475569;">No vendor Udyam declarations logged yet. Add a vendor above or tap <strong>Load Sample Vendors</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.map((r) => `
    <div class="af-row">
      <div><strong>${escapeHtml(r.vendorName)}</strong> · <code>${escapeHtml(r.udyamNo)}</code> <span class="af-badge ${r.tone === "error" ? "err" : r.tone === "warn" ? "warn" : "ok"}">${escapeHtml(r.status)}</span>
      <div style="font-size:11.5px;color:#475569;">Tier: ${escapeHtml(r.msmeTier)} · Limit: ${r.maxCreditDays}d · Bill Age: ${r.ageDays}d</div></div>
      <strong>${formatInr(r.unpaidAmountInr)}</strong>
    </div>
  `).join("");
}
$("af-btn-msme-add")?.addEventListener("click", () => {
  const vendorName = ($("af-msme-name")?.value || "").trim();
  if (!vendorName) { showToast("Enter Vendor Name first."); return; }
  const list = loadMsmeVendors();
  list.unshift({
    id: `msme_${Date.now().toString(36)}`,
    vendorName,
    msmeTier: $("af-msme-tier")?.value || "SMALL",
    udyamNo: ($("af-msme-udyam")?.value || "").trim().toUpperCase(),
    unpaidAmountInr: Number($("af-msme-unpaid")?.value || 0),
    oldestBillDate: $("af-msme-billdate")?.value || getAccountsTodayIstIso(),
    hasWrittenAgreement: $("af-msme-agree")?.value === "1"
  });
  saveMsmeVendors(list);
  if ($("af-msme-name")) $("af-msme-name").value = "";
  renderMsmeTracker();
  showToast(`Saved MSME declaration for ${vendorName}!`);
});
$("af-btn-msme-sample")?.addEventListener("click", () => {
  saveMsmeVendors([
    { id: "m1", vendorName: "Kaveri Corrugated Boxes", msmeTier: "MICRO", udyamNo: "UDYAM-KA-03-0041291", unpaidAmountInr: 62000, oldestBillDate: "2026-11-01", hasWrittenAgreement: true },
    { id: "m2", vendorName: "Deccan Labels & Print", msmeTier: "SMALL", udyamNo: "UDYAM-MH-18-0098120", unpaidAmountInr: 28000, oldestBillDate: "2026-12-20", hasWrittenAgreement: false },
    { id: "m3", vendorName: "Apex Industrial Plastics", msmeTier: "MEDIUM", udyamNo: "UDYAM-GJ-01-0011223", unpaidAmountInr: 145000, oldestBillDate: "2026-10-15", hasWrittenAgreement: true },
    { id: "m4", vendorName: "Shree Transport Corp", msmeTier: "DECLARATION_PENDING", udyamNo: "", unpaidAmountInr: 34000, oldestBillDate: "2026-12-01", hasWrittenAgreement: false }
  ]);
  renderMsmeTracker();
  showToast("Loaded 4 sample MSME Udyam vendors (Micro Overdue, Small Compliant, Medium Exempt & Pending)!");
});
$("af-btn-msme-csv")?.addEventListener("click", () => {
  if (!lastMsmeEval) renderMsmeTracker();
  downloadCsv(`AccountsFlow-MSME-43Bh-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildMsmeUdyamCsv(lastMsmeEval));
});

// ---- Tab 7: Phase 59 GSTR-3B Rule 88A ITC Set-Off, Advance Tax & BG/LC Register ----
function render3bSetOff() {
  const res = computeGstr3bItcSetOffRule88A({
    outIgstInr: $("af-3b-out-i")?.value || 0,
    outCgstInr: $("af-3b-out-c")?.value || 0,
    outSgstInr: $("af-3b-out-s")?.value || 0,
    itcIgstInr: $("af-3b-itc-i")?.value || 0,
    itcCgstInr: $("af-3b-itc-c")?.value || 0,
    itcSgstInr: $("af-3b-itc-s")?.value || 0
  });
  last3bSetOff = res;
  if ($("af-3b-badge")) {
    $("af-3b-badge").className = `af-badge ${res.netCashPayableInr === 0 ? "ok" : "warn"}`;
    $("af-3b-badge").textContent = `Cash Payable: ${formatInr(res.netCashPayableInr)}`;
  }
  if ($("af-3b-kpis")) {
    $("af-3b-kpis").innerHTML = `
      <div class="af-kpi"><small>ITC Utilized (Rule 88A)</small><strong style="color:#15803D;">${formatInr(res.totalItcUtilizedInr)}</strong></div>
      <div class="af-kpi"><small>Net Cash IGST / CGST / SGST</small><strong style="color:#B91C1C;">${formatInr(res.netCashIgstInr)} / ${formatInr(res.netCashCgstInr)} / ${formatInr(res.netCashSgstInr)}</strong></div>
      <div class="af-kpi"><small>Total PMT-06 Cash</small><strong style="color:#1D4ED8;">${formatInr(res.netCashPayableInr)}</strong></div>
      <div class="af-kpi"><small>Closing ITC Carry-Fwd</small><strong>${formatInr(res.closingItcBalanceInr)}</strong></div>
    `;
  }
}
$("af-btn-3b-calc")?.addEventListener("click", () => { render3bSetOff(); showToast("Computed Rule 88A GSTR-3B ITC Set-Off!"); });
$("af-btn-3b-csv")?.addEventListener("click", () => { if (!last3bSetOff) render3bSetOff(); downloadCsv(`AccountsFlow-GSTR3B-Rule88A-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildGstr3bSetOffCsv(last3bSetOff)); });

function renderAdvanceTax() {
  const est = computeAdvanceTaxEstimate({
    estimatedTaxableProfitInr: $("af-adv-profit")?.value || 0,
    effectiveTaxRatePct: $("af-adv-rate")?.value ?? 25.17,
    tdsTcsCreditsInr: $("af-adv-tds")?.value || 0,
    advanceTaxPaidInr: $("af-adv-paid")?.value || 0
  });
  lastAdvTax = est;
  if ($("af-adv-badge")) {
    $("af-adv-badge").className = `af-badge ${est.sec234bRisk ? "warn" : "ok"}`;
    $("af-adv-badge").textContent = est.sec208Mandatory ? `Net Tax: ${formatInr(est.netAnnualTaxPayableInr)} (${est.paidPct}% Paid)` : "Sec 208 Exempt (<₹10k)";
  }
  if ($("af-adv-kpis")) {
    $("af-adv-kpis").innerHTML = `
      <div class="af-kpi"><small>Gross Estimated Tax</small><strong>${formatInr(est.grossTaxInr)}</strong></div>
      <div class="af-kpi"><small>Net Annual Payable</small><strong style="color:#1D4ED8;">${formatInr(est.netAnnualTaxPayableInr)}</strong></div>
      <div class="af-kpi"><small>Balance Self-Assessment</small><strong style="color:#C2410C;">${formatInr(est.balanceSelfAssessmentInr)}</strong></div>
    `;
  }
  if ($("af-adv-list")) {
    $("af-adv-list").innerHTML = est.installments.map((q) => `
      <div class="af-row">
        <span><strong>${escapeHtml(q.quarter)}</strong> (${q.cumulativePct}% cumulative) · Due: ${formatInr(q.cumulativeDueInr)}</span>
        <span>Shortfall: <strong>${formatInr(q.shortfallInr)}</strong> <span class="af-badge ${q.shortfallInr === 0 ? "ok" : "warn"}">${escapeHtml(q.status)}</span></span>
      </div>
    `).join("");
  }
}
$("af-btn-adv-calc")?.addEventListener("click", () => { renderAdvanceTax(); showToast("Updated Advance-Tax schedule!"); });
$("af-btn-adv-csv")?.addEventListener("click", () => { if (!lastAdvTax) renderAdvanceTax(); downloadCsv(`AccountsFlow-Advance-Tax-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildAdvanceTaxCsv(lastAdvTax)); });

if ($("af-bglc-exp") && !$("af-bglc-exp").value) $("af-bglc-exp").value = getAccountsTodayIstIso();
function loadBgLcList() {
  try { return JSON.parse(localStorage.getItem(BGLC_REGISTER_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveBgLcList(list) {
  try { localStorage.setItem(BGLC_REGISTER_KEY_PREFIX + activeWsUid, JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderBgLcRegister() {
  const ev = evaluateBgLcExpiryRegister(loadBgLcList());
  lastBgLcEval = ev;
  if ($("af-bglc-badge")) {
    $("af-bglc-badge").className = `af-badge ${ev.expiredCount > 0 ? "err" : ev.expiring30dCount > 0 ? "warn" : "ok"}`;
    $("af-bglc-badge").textContent = `${ev.totalCount} Instruments · ${ev.expiring30dCount} Expiring ≤30d`;
  }
  if ($("af-bglc-kpis")) {
    $("af-bglc-kpis").innerHTML = `
      <div class="af-kpi"><small>Active BG/LC Exposure</small><strong style="color:#1D4ED8;">${formatInr(ev.activeExposureInr)}</strong></div>
      <div class="af-kpi"><small>FD Margin Money Blocked</small><strong style="color:#C2410C;">${formatInr(ev.totalMarginBlockedInr)}</strong></div>
      <div class="af-kpi"><small>Expiring ≤30d / Expired</small><strong style="color:#B91C1C;">${ev.expiring30dCount} / ${ev.expiredCount}</strong></div>
    `;
  }
  const listEl = $("af-bglc-list");
  if (!listEl) return;
  if (!ev.rows.length) {
    listEl.innerHTML = '<div style="font-size:12px;color:#475569;">No Bank Guarantees or Letters of Credit logged yet. Add one above or tap <strong>Load Sample BG/LCs</strong>.</div>';
    return;
  }
  listEl.innerHTML = ev.rows.map((r) => `
    <div class="af-row">
      <div><strong>${escapeHtml(r.type)} · ${escapeHtml(r.referenceNo)}</strong> (${escapeHtml(r.partyName)} · ${escapeHtml(r.bankName)}) <span class="af-badge ${r.tone === "error" ? "err" : r.tone === "warn" ? "warn" : "ok"}">${escapeHtml(r.stage)}</span>
      <div style="font-size:11.5px;color:#475569;">Expiry: ${escapeHtml(r.expiryDate)} · Margin Blocked (${r.marginPct}%): <strong>${formatInr(r.marginBlockedInr)}</strong></div></div>
      <strong>${formatInr(r.amountInr)}</strong>
    </div>
  `).join("");
}
$("af-btn-bglc-add")?.addEventListener("click", () => {
  const referenceNo = ($("af-bglc-ref")?.value || "").trim().toUpperCase();
  if (!referenceNo) { showToast("Enter BG / LC Reference No."); return; }
  const list = loadBgLcList();
  list.unshift({
    id: `bglc_${Date.now().toString(36)}`,
    type: $("af-bglc-type")?.value || "BG",
    referenceNo,
    partyName: ($("af-bglc-party")?.value || "Beneficiary").trim(),
    bankName: ($("af-bglc-bank")?.value || "Bank").trim(),
    amountInr: Number($("af-bglc-amt")?.value || 0),
    marginPct: Number($("af-bglc-margin")?.value ?? 25),
    expiryDate: $("af-bglc-exp")?.value || getAccountsTodayIstIso()
  });
  saveBgLcList(list);
  if ($("af-bglc-ref")) $("af-bglc-ref").value = "";
  renderBgLcRegister();
  showToast(`Logged ${referenceNo} into BG/LC Register!`);
});
$("af-btn-bglc-sample")?.addEventListener("click", () => {
  saveBgLcList([
    { id: "bg1", type: "BG", direction: "ISSUED", referenceNo: "BG-HDFC-26-091", partyName: "BMRCL Metro Project", bankName: "HDFC Bank", amountInr: 1200000, marginPct: 25, expiryDate: "2027-01-18", claimExpiryDate: "2027-02-18" },
    { id: "lc1", type: "LC", direction: "ISSUED", referenceNo: "LC-ICICI-26-442", partyName: "Jindal Steel Works", bankName: "ICICI Bank", amountInr: 850000, marginPct: 20, expiryDate: "2027-03-30", claimExpiryDate: "2027-04-15" },
    { id: "bg2", type: "BG", direction: "ISSUED", referenceNo: "BG-SBI-25-110", partyName: "Old PWD Tender", bankName: "SBI", amountInr: 300000, marginPct: 25, expiryDate: "2026-10-01", claimExpiryDate: "2026-11-01" }
  ]);
  renderBgLcRegister();
  showToast("Loaded 3 sample BG/LC instruments!");
});
$("af-btn-bglc-csv")?.addEventListener("click", () => { if (!lastBgLcEval) renderBgLcRegister(); downloadCsv(`AccountsFlow-BGLC-Register-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildBgLcRegisterCsv(lastBgLcEval)); });

// ---- Tab 8: Phase 62 RCM Self-Invoice, Multi-Bank Cash Sweep & Vendor Balance Confirmation ----
if ($("af-rcm-date") && !$("af-rcm-date").value) $("af-rcm-date").value = getAccountsTodayIstIso();
if ($("af-vc-date") && !$("af-vc-date").value) $("af-vc-date").value = getAccountsTodayIstIso();

function loadRcmList() {
  try { return JSON.parse(localStorage.getItem(RCM_LEDGER_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveRcmList(list) {
  try { localStorage.setItem(RCM_LEDGER_KEY_PREFIX + activeWsUid, JSON.stringify(list.slice(0, 150))); } catch {}
}
function renderRcmSection(addNew = false) {
  const rec = computeRcmSelfInvoice({
    recipientCompany: activeCompanyName || "FlowVerse Business",
    supplierName: $("af-rcm-sup")?.value || "Unregistered Supplier",
    supplierStateCode: $("af-rcm-sstate")?.value || "29",
    categoryKey: $("af-rcm-cat")?.value || "GTA_5",
    invoiceDate: $("af-rcm-date")?.value || getAccountsTodayIstIso(),
    taxableValueInr: $("af-rcm-val")?.value || 0
  });
  lastRcmInvoice = rec;
  if (addNew && rec.taxableValueInr > 0) {
    const list = loadRcmList();
    list.unshift({ ...rec, selfInvoiceNo: `RCM-${rec.invoiceDate.replace(/-/g, "").slice(2)}-${String(list.length + 1).padStart(2, "0")}` });
    lastRcmInvoice = list[0];
    saveRcmList(list);
  }
  const saved = loadRcmList();
  const totalCashRcm = saved.reduce((s, x) => s + Number(x.cashPayableGstr3bInr || 0), 0);
  if ($("af-rcm-badge")) $("af-rcm-badge").textContent = `${saved.length} RCM Inv · Cash ${formatInr(totalCashRcm)}`;
  if ($("af-rcm-preview")) {
    $("af-rcm-preview").innerHTML = `<strong>${escapeHtml(lastRcmInvoice.selfInvoiceNo)}</strong> · ${escapeHtml(lastRcmInvoice.categoryLabel)} (SAC ${escapeHtml(lastRcmInvoice.sacCode)}) · Cash RCM Tax: <strong>${formatInr(lastRcmInvoice.cashPayableGstr3bInr)}</strong> (IGST ${formatInr(lastRcmInvoice.igstInr)} / CGST ${formatInr(lastRcmInvoice.cgstInr)} / SGST ${formatInr(lastRcmInvoice.sgstInr)})`;
  }
  if ($("af-rcm-list")) {
    $("af-rcm-list").innerHTML = saved.slice(0, 6).map((x) => `
      <div class="af-row"><span><strong>${escapeHtml(x.selfInvoiceNo)}</strong> · ${escapeHtml(x.supplierName)} (${escapeHtml(x.categoryKey)})</span><strong>RCM ${formatInr(x.cashPayableGstr3bInr)}</strong></div>
    `).join("");
  }
}
$("af-btn-rcm-gen")?.addEventListener("click", () => { renderRcmSection(true); showToast("Generated & logged RCM Self-Invoice!"); });
$("af-btn-rcm-print")?.addEventListener("click", () => { if (!lastRcmInvoice) renderRcmSection(false); printHtmlDoc(buildRcmSelfInvoicePrintableHtml(lastRcmInvoice)); });
$("af-btn-rcm-csv")?.addEventListener("click", () => { downloadCsv(`AccountsFlow-RCM-Register-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildRcmLedgerCsv(loadRcmList())); });

function loadMultiBanks() {
  try { return JSON.parse(localStorage.getItem(MULTIBANK_ACCOUNTS_KEY_PREFIX + activeWsUid) || "[]"); } catch { return []; }
}
function saveMultiBanks(list) {
  try { localStorage.setItem(MULTIBANK_ACCOUNTS_KEY_PREFIX + activeWsUid, JSON.stringify(list.slice(0, 50))); } catch {}
}
function renderMultiBankCash() {
  const res = evaluateMultiBankCashPosition(loadMultiBanks());
  lastMultiBank = res;
  if ($("af-mb-badge")) $("af-mb-badge").textContent = `Treasury ${formatInr(res.totalTreasuryInr)} · Sweep ${formatInr(res.totalSweepableInr)}`;
  if ($("af-mb-kpis")) {
    $("af-mb-kpis").innerHTML = `
      <div class="af-kpi"><small>Current Bank Cash</small><strong style="color:#15803D;">${formatInr(res.totalCurrentCashInr)}</strong></div>
      <div class="af-kpi"><small>OD / CC Drawn</small><strong style="color:#B91C1C;">${formatInr(res.totalOdDrawnInr)}</strong></div>
      <div class="af-kpi"><small>FD / Sweep Reserve</small><strong style="color:#1D4ED8;">${formatInr(res.totalFdBalanceInr)}</strong></div>
      <div class="af-kpi"><small>Idle Sweepable Excess</small><strong style="color:#C2410C;">${formatInr(res.totalSweepableInr)}</strong></div>
    `;
  }
  if ($("af-mb-advice")) $("af-mb-advice").textContent = res.sweepRecommendation;
  if ($("af-mb-list")) {
    $("af-mb-list").innerHTML = res.rows.length
      ? res.rows.map((r) => `<div class="af-row"><span><strong>${escapeHtml(r.bankName)}</strong> <span class="af-badge">${escapeHtml(r.accountType)}</span> · Action: ${escapeHtml(r.action)}</span><strong>${formatInr(r.balanceInr)}</strong></div>`).join("")
      : '<div style="font-size:12px;color:#475569;">No bank accounts added yet — add accounts above or tap <strong>Load Sample 3 Banks</strong>.</div>';
  }
}
$("af-btn-mb-add")?.addEventListener("click", () => {
  const bankName = ($("af-mb-bank")?.value || "").trim();
  if (!bankName) { showToast("Enter Bank Name first."); return; }
  const list = loadMultiBanks();
  list.unshift({ id: `bk_${Date.now().toString(36)}`, bankName, accountType: $("af-mb-type")?.value || "CURRENT", balanceInr: Number($("af-mb-bal")?.value || 0), odLimitInr: Number($("af-mb-od")?.value || 0) });
  saveMultiBanks(list);
  if ($("af-mb-bank")) $("af-mb-bank").value = "";
  renderMultiBankCash();
});
$("af-btn-mb-sample")?.addEventListener("click", () => {
  saveMultiBanks([
    { id: "b1", bankName: "HDFC Main Current", accountType: "CURRENT", balanceInr: 680000, minBufferInr: 150000 },
    { id: "b2", bankName: "SBI Working Capital OD", accountType: "OD_CC", balanceInr: -240000, odLimitInr: 1000000 },
    { id: "b3", bankName: "ICICI Auto-Sweep FD", accountType: "FD_SWEEP", balanceInr: 500000 }
  ]);
  renderMultiBankCash();
  showToast("Loaded 3 sample multi-bank accounts!");
});
$("af-btn-mb-csv")?.addEventListener("click", () => { if (!lastMultiBank) renderMultiBankCash(); downloadCsv(`AccountsFlow-MultiBank-Cash-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildMultiBankCashCsv(lastMultiBank)); });

function renderVendorConfirmation() {
  const conf = buildVendorBalanceConfirmation({
    companyName: activeCompanyName || "FlowVerse Business",
    vendorName: $("af-vc-vendor")?.value || "Supplier",
    asOfDate: $("af-vc-date")?.value || getAccountsTodayIstIso(),
    openingPayableInr: $("af-vc-open")?.value || 0,
    periodBillsInr: $("af-vc-bills")?.value || 0,
    periodPaymentsInr: $("af-vc-paid")?.value || 0,
    debitNotesTdsInr: $("af-vc-dn")?.value || 0
  });
  lastVendorConf = conf;
  if ($("af-vc-badge")) $("af-vc-badge").textContent = `Closing: ${formatInr(conf.closingPayableInr)}`;
  if ($("af-vc-summary")) {
    $("af-vc-summary").innerHTML = `Closing Ledger Balance for <strong>${escapeHtml(conf.vendorName)}</strong> as on <strong>${escapeHtml(conf.asOfDate)}</strong>: <strong>${formatInr(conf.closingPayableInr)}</strong> (${escapeHtml(conf.balanceDirection)})`;
  }
  if ($("af-btn-vc-wa")) $("af-btn-vc-wa").href = `https://wa.me/?text=${encodeURIComponent(buildVendorConfirmationWhatsAppText(conf))}`;
}
$("af-btn-vc-prev")?.addEventListener("click", () => { renderVendorConfirmation(); showToast("Updated Vendor Balance Confirmation!"); });
$("af-btn-vc-print")?.addEventListener("click", () => { if (!lastVendorConf) renderVendorConfirmation(); printHtmlDoc(buildVendorConfirmationPrintableHtml(lastVendorConf)); });

// ---- Tab 9: Phase 65 Vendor ITC-Hold Blocker, Branch Cost-Center P&L & Partner Capital Ledger ----
function runItcHoldBlocker() {
  const lines = ($("af-itch-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bills = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "vendor").map((c) => ({
    vendorName: c[0], vendorPhone: c[1], invoiceNo: c[2], taxableInr: Number(c[3] || 0), booksGstInr: Number(c[4] || 0), gstr2bGstInr: Number(c[5] || 0)
  }));
  const res = evaluateVendorItcHoldBlocker(bills);
  lastItcHold = res;
  if ($("af-itch-badge")) {
    $("af-itch-badge").className = `af-badge ${res.totalGstHeldInr > 0 ? "err" : "ok"}`;
    $("af-itch-badge").textContent = `Held GST: ${formatInr(res.totalGstHeldInr)} (${res.blockedCount} Bills)`;
  }
  if ($("af-itch-kpis")) {
    $("af-itch-kpis").innerHTML = `
      <div class="af-kpi"><small>Total Supplier Bills</small><strong>${formatInr(res.totalGrossBillInr)}</strong></div>
      <div class="af-kpi"><small>Safe to Release Now</small><strong style="color:#15803D;">${formatInr(res.totalSafeReleaseInr)}</strong></div>
      <div class="af-kpi"><small>GST Held (Sec 16(2)(aa))</small><strong style="color:#B91C1C;">${formatInr(res.totalGstHeldInr)}</strong></div>
    `;
  }
  if ($("af-itch-list")) {
    $("af-itch-list").innerHTML = res.rows.map((r) => {
      const wa = `https://wa.me/${r.vendorPhone ? "91" + r.vendorPhone.replace(/\D/g, "").slice(-10) : ""}?text=${encodeURIComponent(buildItcHoldWhatsAppText({ companyName: activeCompanyName || "FlowVerse Business", row: r }))}`;
      return `<div class="af-row">
        <div><strong>${escapeHtml(r.vendorName)}</strong> · <code>${escapeHtml(r.invoiceNo)}</code> <span class="af-badge ${r.tone === "error" ? "err" : "ok"}">${escapeHtml(r.status)}</span>
        <div style="font-size:11.5px;color:#475569;">Release: <strong>${formatInr(r.safeReleaseInr)}</strong> · Hold GST: <strong style="color:#B91C1C;">${formatInr(r.gstHeldInr)}</strong></div></div>
        ${r.gstHeldInr > 0 ? `<a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="af-btn">💬 WA Hold Notice</a>` : '<span class="af-badge ok">2B Matched ✔</span>'}
      </div>`;
    }).join("") || '<div style="font-size:12px;color:#475569;">Paste supplier bills above or tap <strong>Load Sample Bills</strong>.</div>';
  }
}
$("af-btn-itch-run")?.addEventListener("click", () => { runItcHoldBlocker(); showToast("Computed GSTR-2B Vendor ITC Hold!"); });
$("af-btn-itch-sample")?.addEventListener("click", () => {
  if ($("af-itch-input")) {
    $("af-itch-input").value = "Bharat Traders, 9876543210, INV-401, 100000, 18000, 0\nKaveri Plastics, 9876500001, KP-88, 60000, 10800, 10800\nDeccan Packaging, 9876500002, DP-19, 50000, 9000, 4500";
  }
  runItcHoldBlocker();
});
$("af-btn-itch-csv")?.addEventListener("click", () => { if (!lastItcHold) runItcHoldBlocker(); downloadCsv(`AccountsFlow-ITC-Hold-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildItcHoldBlockerCsv(lastItcHold)); });

function runBranchPnl() {
  const lines = ($("af-bpnl-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const branches = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "branchname").map((c) => ({
    branchName: c[0], revenueInr: Number(c[1] || 0), directCogsInr: Number(c[2] || 0), directOpexInr: Number(c[3] || 0), headcount: Number(c[4] || 1)
  }));
  const res = computeBranchCostCenterPnl({ hoOverheadInr: $("af-bpnl-ho")?.value || 0, allocationBasis: $("af-bpnl-basis")?.value || "REVENUE", branches });
  lastBranchPnl = res;
  if ($("af-bpnl-badge")) $("af-bpnl-badge").textContent = `Net Profit: ${formatInr(res.totalNetProfitInr)} (${res.consolidatedMarginPct}%)`;
  if ($("af-bpnl-list")) {
    $("af-bpnl-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><strong>${escapeHtml(r.branchName)}</strong> · Rev ${formatInr(r.revenueInr)} · HO Alloc ${formatInr(r.allocatedHoInr)} <span class="af-badge ${r.netProfitInr < 0 ? "err" : "ok"}">${r.netMarginPct}%</span></span><strong>${formatInr(r.netProfitInr)}</strong></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste branch rows above or tap <strong>Load 3 Branches</strong>.</div>';
  }
}
$("af-btn-bpnl-run")?.addEventListener("click", () => { runBranchPnl(); showToast("Computed Branch-Wise Cost-Center P&L!"); });
$("af-btn-bpnl-sample")?.addEventListener("click", () => {
  if ($("af-bpnl-input")) $("af-bpnl-input").value = "Bengaluru HQ, 1200000, 760000, 140000, 10\nMysuru Depot, 650000, 440000, 95000, 6\nHubli Branch, 350000, 260000, 85000, 4";
  runBranchPnl();
});
$("af-btn-bpnl-csv")?.addEventListener("click", () => { if (!lastBranchPnl) runBranchPnl(); downloadCsv(`AccountsFlow-Branch-PnL-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildBranchCostCenterCsv(lastBranchPnl)); });

function runPartnerCapital() {
  const lines = ($("af-pcap-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const partners = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "partnername").map((c) => ({
    partnerName: c[0], openingCapitalInr: Number(c[1] || 0), capitalIntroducedInr: Number(c[2] || 0), drawingsInr: Number(c[3] || 0), profitSharePct: Number(c[4] || 0)
  }));
  const res = computePartnerCapitalLedger({ firmNetProfitBeforeInterestInr: $("af-pcap-profit")?.value || 0, deedInterestRatePct: $("af-pcap-rate")?.value ?? 12, partners });
  lastPartnerCap = res;
  if ($("af-pcap-badge")) {
    $("af-pcap-badge").className = `af-badge ${res.sec40bCapExceeded ? "warn" : "ok"}`;
    $("af-pcap-badge").textContent = `Closing Capital: ${formatInr(res.totalClosingCapitalInr)}${res.sec40bCapExceeded ? " · Sec 40(b) 12% Cap!" : ""}`;
  }
  if ($("af-pcap-list")) {
    $("af-pcap-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><strong>${escapeHtml(r.partnerName)}</strong> (${r.profitSharePct}%) · Int ${formatInr(r.allowedInterestInr)} · Share ${formatInr(r.profitShareInr)} · Draw ${formatInr(r.drawingsInr)}</span><strong>Closing ${formatInr(r.closingCapitalInr)}</strong></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste partner rows above or tap <strong>Load Sample Partners</strong>.</div>';
  }
}
$("af-btn-pcap-run")?.addEventListener("click", () => { runPartnerCapital(); showToast("Computed Partner Capital Ledger!"); });
$("af-btn-pcap-sample")?.addEventListener("click", () => {
  if ($("af-pcap-input")) $("af-pcap-input").value = "Partner A (Managing), 1500000, 200000, 360000, 60\nPartner B (Ops), 1000000, 0, 240000, 40";
  runPartnerCapital();
});
$("af-btn-pcap-csv")?.addEventListener("click", () => { if (!lastPartnerCap) runPartnerCapital(); downloadCsv(`AccountsFlow-Partner-Capital-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildPartnerCapitalCsv(lastPartnerCap)); });

// ---- Tab 10: Phase 68 GSTR-1 Table 12 HSN Validator, Inter-Branch Contra & 194Q vs 206C(1H) ----
function runTable12Validator() {
  const linesRaw = ($("af-t12-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lines = linesRaw.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 8 && c[0].toLowerCase() !== "type").map((c) => ({
    supplyType: c[0], hsnCode: c[1], uqc: c[2], qty: Number(c[3] || 0), taxableInr: Number(c[4] || 0), igstInr: Number(c[5] || 0), cgstInr: Number(c[6] || 0), sgstInr: Number(c[7] || 0)
  }));
  const res = validateGstr1Table12Hsn({ aatoAbove5Cr: $("af-t12-aato")?.value === "1", lines });
  lastTable12 = res;
  if ($("af-t12-badge")) {
    $("af-t12-badge").className = `af-badge ${res.invalidCount > 0 ? "err" : "ok"}`;
    $("af-t12-badge").textContent = res.invalidCount > 0 ? `${res.invalidCount} HSN Error(s)` : `Table 12 Valid (${res.rowCount} rows)`;
  }
  if ($("af-t12-list")) {
    $("af-t12-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><strong>${escapeHtml(r.tableSection)}</strong> · HSN <code>${escapeHtml(r.hsnCode)}</code> (${escapeHtml(r.uqc)}) · Taxable ${formatInr(r.taxableInr)}</span>
      <span class="af-badge ${r.valid ? "ok" : "err"}">${r.valid ? "VALID ✔" : escapeHtml(r.issues[0])}</span></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste HSN rows above or tap <strong>Load Sample HSN</strong>.</div>';
  }
}
$("af-btn-t12-run")?.addEventListener("click", () => { runTable12Validator(); showToast("Validated GSTR-1 Table 12 HSN!"); });
$("af-btn-t12-sample")?.addEventListener("click", () => {
  if ($("af-t12-input")) $("af-t12-input").value = "B2B, 721420, MTS, 25, 1550000, 0, 139500, 139500\nB2C, 2523, BAG, 400, 154000, 0, 21560, 21560\nB2B, 99, NOS, 10, 50000, 9000, 0, 0";
  runTable12Validator();
});
$("af-btn-t12-csv")?.addEventListener("click", () => { if (!lastTable12) runTable12Validator(); downloadCsv(`AccountsFlow-GSTR1-Table12-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildGstr1Table12Csv(lastTable12)); });

function runContraRecon() {
  const linesRaw = ($("af-ibc-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const entries = linesRaw.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "refno").map((c) => ({
    refNo: c[0], side: c[1], fromBranch: c[2], toBranch: c[3], amountInr: Number(c[4] || 0)
  }));
  const res = reconcileInterBranchContras(entries);
  lastContraRecon = res;
  if ($("af-ibc-badge")) {
    $("af-ibc-badge").className = `af-badge ${res.groupEliminationClean ? "ok" : "warn"}`;
    $("af-ibc-badge").textContent = `${res.matchedCount}/${res.refCount} Matched · Unreconciled ${formatInr(res.netUnreconciledInr)}`;
  }
  if ($("af-ibc-list")) {
    $("af-ibc-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><strong>${escapeHtml(r.refNo)}</strong> (${escapeHtml(r.fromBranch)} → ${escapeHtml(r.toBranch)}) · Sent ${formatInr(r.senderAmt)} vs Recv ${formatInr(r.receiverAmt)}</span>
      <span class="af-badge ${r.tone === "ok" ? "ok" : r.tone === "error" ? "err" : "warn"}">${escapeHtml(r.status)}</span></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste mirror branch entries or tap <strong>Load Sample Contras</strong>.</div>';
  }
}
$("af-btn-ibc-run")?.addEventListener("click", () => { runContraRecon(); showToast("Reconciled Inter-Branch Contras!"); });
$("af-btn-ibc-sample")?.addEventListener("click", () => {
  if ($("af-ibc-input")) $("af-ibc-input").value = "TR-101, SENDER, HO-BLR, Mysuru, 150000\nTR-101, RECEIVER, HO-BLR, Mysuru, 150000\nTR-102, SENDER, HO-BLR, Hubli, 85000\nTR-103, SENDER, Mysuru, HO-BLR, 60000\nTR-103, RECEIVER, Mysuru, HO-BLR, 58000";
  runContraRecon();
});
$("af-btn-ibc-csv")?.addEventListener("click", () => { if (!lastContraRecon) runContraRecon(); downloadCsv(`AccountsFlow-Contra-Recon-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildInterBranchContraCsv(lastContraRecon)); });

function run194qChecker() {
  const res = evaluateSec194qVs206c1h({
    buyerPrevFyTurnoverCr: $("af-194q-bto")?.value || 0,
    sellerPrevFyTurnoverCr: $("af-194q-sto")?.value || 0,
    fyTradeValueInr: $("af-194q-val")?.value || 0,
    sellerHasValidPan: $("af-194q-pan")?.value !== "0",
    fyRegime: $("af-194q-fy")?.value || "POST_APR_2025"
  });
  if ($("af-194q-badge")) $("af-194q-badge").textContent = `${res.applicableSection} · ${formatInr(res.taxAmountInr)}`;
  if ($("af-194q-result")) {
    $("af-194q-result").innerHTML = `<strong>${escapeHtml(res.applicableSection)}</strong> (${res.ratePct}% on excess ${formatInr(res.taxableExcessInr)} = <strong>${formatInr(res.taxAmountInr)}</strong>)<br><span style="font-size:11.5px;color:#7C2D12;">${escapeHtml(res.rulingNote)}</span>`;
  }
}
$("af-btn-194q-run")?.addEventListener("click", () => { run194qChecker(); showToast("Checked Sec 194Q vs 206C(1H) overlap!"); });

// ---- Tab 11: Phase 71 AS 11 Forex Revaluation, Indirect Cash-Flow & Bank CMA Data Pack ----
function runForexReval() {
  const raw = ($("af-fx-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = raw.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "docno").map((c) => ({
    invoiceNo: c[0], partyName: c[1], type: c[2], currency: c[3], foreignAmount: Number(c[4] || 0), bookingRate: Number(c[5] || 0), closingRate: Number(c[6] || 0)
  }));
  const res = evaluateForexAs11Revaluation({ items });
  lastForexReval = res;
  if ($("af-fx-badge")) {
    $("af-fx-badge").className = `af-badge ${res.netForexImpactInr >= 0 ? "ok" : "err"}`;
    $("af-fx-badge").textContent = `Net AS 11: ${formatInr(res.netForexImpactInr)}`;
  }
  if ($("af-fx-list")) {
    $("af-fx-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><code>${escapeHtml(r.invoiceNo)}</code> <strong>${escapeHtml(r.partyName)}</strong> (${escapeHtml(r.type)} · ${escapeHtml(r.currency)} ${r.foreignAmount} @ ${r.bookingRate}→${r.closingRate})</span>
      <strong style="color:${r.gainLossInr >= 0 ? "#15803D" : "#B91C1C"};">${r.gainLossInr >= 0 ? "+" : ""}${formatInr(r.gainLossInr)}</strong></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste open foreign currency invoices or tap <strong>Load Sample Forex</strong>.</div>';
  }
}
$("af-btn-fx-run")?.addEventListener("click", () => { runForexReval(); showToast("Computed AS 11 Forex Revaluation!"); });
$("af-btn-fx-sample")?.addEventListener("click", () => {
  if ($("af-fx-input")) $("af-fx-input").value = "EXP-01, Acme USA, RECEIVABLE, USD, 12000, 83.20, 84.50\nIMP-09, EuroTech GmbH, PAYABLE, EUR, 6000, 90.00, 91.50\nEXP-14, Gulf Traders, RECEIVABLE, AED, 25000, 22.60, 23.00";
  runForexReval();
});
$("af-btn-fx-csv")?.addEventListener("click", () => { if (!lastForexReval) runForexReval(); downloadCsv(`AccountsFlow-AS11-Forex-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildForexRevalCsv(lastForexReval)); });

function runIndirectCf() {
  const cf = buildIndirectCashFlowStatement({
    openingCashBankInr: $("af-icf-open")?.value || 0,
    netProfitBeforeTaxInr: $("af-icf-npbt")?.value || 0,
    depreciationNonCashInr: $("af-icf-dep")?.value || 0,
    incomeTaxPaidInr: $("af-icf-tax")?.value || 0,
    changeReceivablesInr: $("af-icf-drecv")?.value || 0,
    changeInventoryInr: $("af-icf-dinv")?.value || 0,
    changePayablesInr: $("af-icf-dpay")?.value || 0,
    capexPurchaseInr: $("af-icf-capex")?.value || 0,
    loansRaisedInr: $("af-icf-loan")?.value || 0,
    loansRepaidInr: $("af-icf-draw")?.value || 0
  });
  lastIndirectCf = cf;
  if ($("af-icf-badge")) $("af-icf-badge").textContent = `Closing Cash: ${formatInr(cf.computedClosingCashInr)}`;
  if ($("af-icf-kpis")) {
    $("af-icf-kpis").innerHTML = `
      <div class="af-kpi"><small>Operating Cash Flow</small><strong style="color:#15803D;">${formatInr(cf.cashFromOperatingInr)}</strong></div>
      <div class="af-kpi"><small>Investing Cash Flow</small><strong style="color:#C2410C;">${formatInr(cf.cashFromInvestingInr)}</strong></div>
      <div class="af-kpi"><small>Financing Cash Flow</small><strong>${formatInr(cf.cashFromFinancingInr)}</strong></div>
      <div class="af-kpi"><small>Closing Cash &amp; Bank</small><strong style="color:#1D4ED8;">${formatInr(cf.computedClosingCashInr)}</strong></div>
    `;
  }
}
$("af-btn-icf-run")?.addEventListener("click", () => { runIndirectCf(); showToast("Built AS 3 Indirect Cash-Flow Statement!"); });
$("af-btn-icf-csv")?.addEventListener("click", () => { if (!lastIndirectCf) runIndirectCf(); downloadCsv(`AccountsFlow-CashFlow-AS3-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildIndirectCashFlowCsv(lastIndirectCf)); });

function runCmaPack() {
  const cma = evaluateBankCmaWorkingCapital({
    annualTurnoverInr: $("af-cma-sales")?.value || 0,
    patInr: $("af-cma-pat")?.value || 0,
    depreciationInr: $("af-cma-dep")?.value || 0,
    annualInterestInr: $("af-cma-int")?.value || 0,
    annualPrincipalRepaymentInr: $("af-cma-prin")?.value || 0,
    currentAssetsInr: $("af-cma-ca")?.value || 0,
    otherCurrentLiabilitiesInr: $("af-cma-ocl")?.value || 0,
    existingBankWcInr: $("af-cma-bwc")?.value || 0,
    totalOutsideLiabilitiesInr: $("af-cma-tol")?.value || 0,
    tangibleNetWorthInr: $("af-cma-tnw")?.value || 1
  });
  lastCmaPack = cma;
  if ($("af-cma-badge")) {
    $("af-cma-badge").className = `af-badge ${cma.bankabilityStatus === "BANK_READY_STRONG" ? "ok" : "warn"}`;
    $("af-cma-badge").textContent = `${cma.bankabilityStatus} · Limit ${formatInr(cma.recommendedWcLimitInr)}`;
  }
  if ($("af-cma-kpis")) {
    $("af-cma-kpis").innerHTML = `
      <div class="af-kpi"><small>MPBF (Tandon M2)</small><strong style="color:#1D4ED8;">${formatInr(cma.mpbfMethod2Inr)}</strong></div>
      <div class="af-kpi"><small>Current Ratio (≥1.33)</small><strong>${cma.currentRatio}x</strong></div>
      <div class="af-kpi"><small>DSCR (≥1.25)</small><strong style="color:#15803D;">${cma.dscr}x</strong></div>
      <div class="af-kpi"><small>TOL / TNW (≤3.0)</small><strong>${cma.tolToTnw}x</strong></div>
    `;
  }
}
$("af-btn-cma-run")?.addEventListener("click", () => { runCmaPack(); showToast("Computed Bank CMA Assessment Pack!"); });
$("af-btn-cma-csv")?.addEventListener("click", () => { if (!lastCmaPack) runCmaPack(); downloadCsv(`AccountsFlow-Bank-CMA-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildBankCmaCsv(lastCmaPack)); });

// ---- Tab 12: Phase 75A Form 3CD Clause 44 & Phase 75B Physical Asset QR Audit ----
function runForm3cdClause44() {
  const raw = ($("af-3cd-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const exps = raw.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 3 && c[0].toLowerCase() !== "expensehead").map((c) => ({
    expenseHead: c[0], amountInr: Number(c[1] || 0), gstRegistrationType: c[2] || "REGISTERED"
  }));
  const res = computeForm3cdClause44Breakup(exps);
  last3cdBreakup = res;
  if ($("af-3cd-badge")) {
    $("af-3cd-badge").className = `af-badge ${res.reconciled ? "ok" : "warn"}`;
    $("af-3cd-badge").textContent = `Total ${formatInr(res.totalExpenditureInr)} · Unreg ${res.unregisteredSharePct}%`;
  }
  if ($("af-3cd-kpis")) {
    $("af-3cd-kpis").innerHTML = `
      <div class="af-kpi"><small>Total Registered (Col 6)</small><strong style="color:#15803D;">${formatInr(res.totalRegisteredInr)}</strong></div>
      <div class="af-kpi"><small>Composition (Col 4)</small><strong>${formatInr(res.compositionSchemeInr)}</strong></div>
      <div class="af-kpi"><small>Exempt (Col 3)</small><strong>${formatInr(res.registeredExemptInr)}</strong></div>
      <div class="af-kpi"><small>Unregistered (Col 7)</small><strong style="color:#C2410C;">${formatInr(res.unregisteredEntityInr)}</strong></div>
    `;
  }
  if ($("af-3cd-list")) {
    $("af-3cd-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><strong>${escapeHtml(r.expenseHead)}</strong> · Reg ${formatInr(r.otherRegisteredInr + r.compositionInr + r.exemptInr)} · Unreg ${formatInr(r.unregisteredInr)}</span><strong>${formatInr(r.totalInr)}</strong></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste annual expense rows or tap <strong>Load Sample Audit</strong>.</div>';
  }
}
$("af-btn-3cd-run")?.addEventListener("click", () => { runForm3cdClause44(); showToast("Generated Form 3CD Clause 44 Breakup!"); });
$("af-btn-3cd-sample")?.addEventListener("click", () => {
  if ($("af-3cd-input")) $("af-3cd-input").value = "Logistics & Freight, 420000, REGISTERED\nOffice Pantry & Tea, 85000, COMPOSITION\nAgricultural Produce, 190000, EXEMPT\nLocal Casual Labour, 145000, UNREGISTERED";
  runForm3cdClause44();
});
$("af-btn-3cd-csv")?.addEventListener("click", () => { if (!last3cdBreakup) runForm3cdClause44(); downloadCsv(`AccountsFlow-Form3CD-Clause44-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildForm3cdClause44Csv(last3cdBreakup)); });

function runAssetQrAudit() {
  const raw = ($("af-aqr-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const assets = raw.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 6 && c[0].toLowerCase() !== "assettag").map((c) => ({
    assetTag: c[0], assetName: c[1], location: c[2], custodian: c[3], bookValueInr: Number(c[4] || 0), verificationStatus: c[5]
  }));
  const res = evaluatePhysicalAssetVerification(assets);
  lastAssetQrAudit = res;
  if ($("af-aqr-badge")) {
    $("af-aqr-badge").className = `af-badge ${res.missingCount > 0 ? "err" : "ok"}`;
    $("af-aqr-badge").textContent = `${res.verifiedPct}% Verified · ${res.missingCount} Missing`;
  }
  if ($("af-aqr-list")) {
    $("af-aqr-list").innerHTML = res.rows.map((r) => `
      <div class="af-row"><span><code>${escapeHtml(r.assetTag)}</code> <strong>${escapeHtml(r.assetName)}</strong> (${escapeHtml(r.location)} · ${escapeHtml(r.custodian)})</span>
      <span class="af-badge ${r.verificationStatus === "VERIFIED" ? "ok" : r.verificationStatus === "MISSING" ? "err" : "warn"}">${escapeHtml(r.verificationStatus)}</span></div>
    `).join("") || '<div style="font-size:12px;color:#475569;">Paste assets above or tap <strong>Load Sample Assets</strong>.</div>';
  }
}
$("af-btn-aqr-run")?.addEventListener("click", () => { runAssetQrAudit(); showToast("Audited Physical Fixed Assets!"); });
$("af-btn-aqr-sample")?.addEventListener("click", () => {
  if ($("af-aqr-input")) $("af-aqr-input").value = "FA-001, Lenovo Tab P12, Bengaluru HQ, Admin, 28000, VERIFIED\nFA-002, Thermal Barcode Printer, Godown 1, Stores, 18500, VERIFIED\nFA-003, Weighing Scale 50kg, Depot 2, Ops, 9200, MISSING";
  runAssetQrAudit();
});
$("af-btn-aqr-print")?.addEventListener("click", () => { if (!lastAssetQrAudit) runAssetQrAudit(); printHtmlDoc(buildAssetQrTagsPrintableHtml({ companyName: activeCompanyName || "FlowVerse Business", audit: lastAssetQrAudit })); });
$("af-btn-aqr-csv")?.addEventListener("click", () => { if (!lastAssetQrAudit) runAssetQrAudit(); downloadCsv(`AccountsFlow-Asset-Verification-${getAccountsTodayIstIso().slice(0, 7)}.csv`, buildAssetVerificationCsv(lastAssetQrAudit)); });

// ---- Track T3 (v59.0): Read-Only Live Firestore Workspace Hydration (Zero New Rules!) ----
async function pullLiveFirestoreIntoAccountsFlow() {
  const btn = $("af-btn-pull-live");
  if (!activeWsUid || activeWsUid === "local") {
    showToast("Sign in via FlowVerse Console to pull live workspace records.");
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "↻ Pulling..."; }
  try {
    const [fbApp, fbFs, hyd] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js"),
      import("/tools/live-firestore-hydrator.js")
    ]);
    const appInst = fbApp.getApps().length ? fbApp.getApps()[0] : fbApp.initializeApp(FLOWVERSE_FIREBASE_CONFIG);
    const dbInst = fbFs.getFirestore(appInst);
    const snap = await hyd.fetchLiveWorkspaceSnapshot({
      db: dbInst,
      getDocs: fbFs.getDocs,
      collection: fbFs.collection,
      query: fbFs.query,
      limit: fbFs.limit,
      workspaceUid: activeWsUid
    });
    const a = snap.accounts || {};
    if (a.monthlyInflowInr > 0 && $("af-cf-sales")) $("af-cf-sales").value = String(Math.round(a.monthlyInflowInr));
    if (a.monthlyPayrollOutflowInr > 0 && $("af-cf-opex")) $("af-cf-opex").value = String(Math.round(a.monthlyPayrollOutflowInr));
    if (a.overdueReceivablesInr > 0 && $("af-cf-recv")) $("af-cf-recv").value = String(Math.round(a.overdueReceivablesInr));
    if (a.unpaidPayablesInr > 0 && $("af-cf-pay")) $("af-cf-pay").value = String(Math.round(a.unpaidPayablesInr));
    if ((a.outIgstInr + a.outCgstInr + a.outSgstInr) > 0) {
      if ($("af-3b-out-i")) $("af-3b-out-i").value = String(Math.round(a.outIgstInr));
      if ($("af-3b-out-c")) $("af-3b-out-c").value = String(Math.round(a.outCgstInr));
      if ($("af-3b-out-s")) $("af-3b-out-s").value = String(Math.round(a.outSgstInr));
    }
    if ((a.itcIgstInr + a.itcCgstInr + a.itcSgstInr) > 0) {
      if ($("af-3b-itc-i")) $("af-3b-itc-i").value = String(Math.round(a.itcIgstInr));
      if ($("af-3b-itc-c")) $("af-3b-itc-c").value = String(Math.round(a.itcCgstInr));
      if ($("af-3b-itc-s")) $("af-3b-itc-s").value = String(Math.round(a.itcSgstInr));
    }
    if (a.itcHoldText && $("af-itch-input")) $("af-itch-input").value = a.itcHoldText;
    if (a.clause44Text && $("af-3cd-input")) $("af-3cd-input").value = a.clause44Text;

    renderRunway();
    render3bSetOff();
    if (a.itcHoldText) runItcHoldBlocker();
    if (a.clause44Text) runForm3cdClause44();
    showToast(snap.totalDocsPulled > 0
      ? `Pulled ${snap.totalDocsPulled} live records (${snap.counts.invoices} inv, ${snap.counts.purchases} purch, ${snap.counts.employees} staff) into AccountsFlow!`
      : "Connected to Firestore — 0 live bills found yet; Sample buttons remain ready.");
  } catch (err) {
    showToast("Live pull skipped (offline or not signed in): " + (err?.message || "check connection"));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "↻ Pull Live Data"; }
  }
}
$("af-btn-pull-live")?.addEventListener("click", pullLiveFirestoreIntoAccountsFlow);

// ---- Boot & FlowVerseBridge SSO Hook (ALWAYS LAST — Zero Cross-Function TDZ!) ----
function applyBridge(br) {
  if (!br) return;
  activeWsUid = br.workspaceUid || br.uid || "local";
  if (br.companyName) {
    activeCompanyName = String(br.companyName).trim() || "FlowVerse Business";
    if ($("af-org-title")) $("af-org-title").textContent = activeCompanyName ? `· ${activeCompanyName}` : "";
  }
  if ($("af-role-pill") && br.role) $("af-role-pill").textContent = String(br.role).toUpperCase().replace(/_/g, " ");
  renderRunway();
  renderAccountsQuickTools();
  renderStatutoryCalendar();
  renderLedgersSnapshot();
  renderPettyCash();
  renderYearEndChecklist();
  renderChequeAdvice();
  renderMsmeTracker();
  render3bSetOff();
  renderAdvanceTax();
  renderBgLcRegister();
  renderRcmSection(false);
  renderMultiBankCash();
  renderVendorConfirmation();
  run194qChecker();
  runIndirectCf();
  runCmaPack();
}

const initTab = new URLSearchParams(window.location.search).get("tab");
if (initTab && ["runway", "statutory", "tds-assets", "petty", "yearend", "audit-bank", "tax-bglc", "rcm-treasury", "itc-capital", "hsn-194q", "forex-cma", "audit-3cd"].includes(initTab)) {
  switchTab(initTab);
}
if (window.FlowVerseBridge) {
  applyBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => applyBridge(ev.detail || window.FlowVerseBridge), { once: true });
  applyBridge({ workspaceUid: "local" });
}
