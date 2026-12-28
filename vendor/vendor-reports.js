// FlowVerse Commercial SaaS Reports & Analytics Engine (v24.0.0)
// Lazy-loaded on demand (zero initial boot cost!).
import {
  FLOWVERSE_APPS,
  escapeHtml,
  getAppBrandIconHtml,
  formatInr,
  daysUntilIst,
  isSubscriptionExpired
} from "/firebase-config.js";

function downloadText(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function computeVendorSaaSMetrics({ customers = [], invoices = [], payments = [] }) {
  const activeCust = [];
  const trialCust = [];
  const pendingCust = [];
  const suspendedCust = [];
  const expiredCust = [];
  let totalMrr = 0;
  let revenueAtRisk30d = 0;

  const byCustomer = {};
  const byPlan = {};
  const byModule = {};
  FLOWVERSE_APPS.forEach((a) => {
    byModule[a.id] = { id: a.id, name: a.name, icon: a.icon, active: 0, trial: 0, mrrInr: 0 };
  });

  customers.forEach((c) => {
    const st = String(c.status || "PENDING").toUpperCase();
    const exp = isSubscriptionExpired(c);
    const mrr = st === "ACTIVE" && !exp ? Math.max(0, Number(c.monthlyPriceInr || 0)) : 0;
    const dLeft = daysUntilIst(c.validUntil);

    if (exp && (st === "ACTIVE" || st === "TRIAL")) expiredCust.push(c);
    else if (st === "ACTIVE") activeCust.push(c);
    else if (st === "TRIAL") trialCust.push(c);
    else if (st === "SUSPENDED") suspendedCust.push(c);
    else pendingCust.push(c);

    totalMrr += mrr;
    if (st === "ACTIVE" && dLeft !== null && dLeft <= 30) revenueAtRisk30d += mrr;

    const planKey = c.planName || "Unassigned / Custom";
    if (!byPlan[planKey]) {
      byPlan[planKey] = { planName: planKey, active: 0, trial: 0, pending: 0, suspended: 0, mrrInr: 0 };
    }
    if (st === "ACTIVE" && !exp) { byPlan[planKey].active += 1; byPlan[planKey].mrrInr += mrr; }
    else if (st === "TRIAL" && !exp) byPlan[planKey].trial += 1;
    else if (st === "SUSPENDED") byPlan[planKey].suspended += 1;
    else byPlan[planKey].pending += 1;

    const apps = Array.isArray(c.enabledApps) ? c.enabledApps : [];
    const perModMrr = apps.length > 0 ? Math.round(mrr / apps.length) : 0;
    apps.forEach((appId) => {
      if (!byModule[appId]) return;
      if (st === "ACTIVE" && !exp) { byModule[appId].active += 1; byModule[appId].mrrInr += perModMrr; }
      else if (st === "TRIAL" && !exp) byModule[appId].trial += 1;
    });

    byCustomer[c.id] = {
      uid: c.id,
      companyName: c.companyName || c.email || c.id,
      ownerName: c.ownerName || "",
      email: c.email || "",
      gstin: c.gstin || "",
      status: exp && (st === "ACTIVE" || st === "TRIAL") ? "EXPIRED" : st,
      planName: planKey,
      modules: apps,
      validUntil: c.validUntil || "—",
      daysLeft: dLeft,
      mrrInr: mrr,
      billedInr: 0,
      paidInr: 0,
      balanceDueInr: 0,
      invoiceCount: 0,
      paymentCount: 0
    };
  });

  let totalBilledInr = 0;
  let totalPaidInr = 0;
  let totalOutstandingInr = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  invoices.forEach((inv) => {
    const st = String(inv.status || "UNPAID").toUpperCase();
    if (st === "CANCELLED") return;
    const grand = Math.max(0, Number(inv.grandTotalInr || 0));
    const paid = st === "PAID" ? grand : Math.min(grand, Math.max(0, Number(inv.paidAmountInr || 0)));
    const due = Math.max(0, grand - paid);

    totalBilledInr += grand;
    totalPaidInr += paid;
    totalOutstandingInr += due;
    totalCgst += Number(inv.cgstInr || 0);
    totalSgst += Number(inv.sgstInr || 0);
    totalIgst += Number(inv.igstInr || 0);

    const rec = byCustomer[inv.workspaceUid];
    if (rec) {
      rec.billedInr += grand;
      rec.paidInr += paid;
      rec.balanceDueInr += due;
      rec.invoiceCount += 1;
    }
  });

  payments.forEach((p) => {
    const rec = byCustomer[p.workspaceUid];
    if (rec) rec.paymentCount += 1;
  });

  const customerRows = Object.values(byCustomer).sort((a, b) => b.billedInr - a.billedInr || b.mrrInr - a.mrrInr);
  const planRows = Object.values(byPlan).sort((a, b) => b.mrrInr - a.mrrInr || b.active - a.active);
  const moduleRows = Object.values(byModule).sort((a, b) => b.active - a.active);
  const conversionPct = activeCust.length + trialCust.length > 0
    ? Math.round((activeCust.length / (activeCust.length + trialCust.length)) * 100)
    : 0;

  return {
    totalCustomers: customers.length,
    activeCount: activeCust.length,
    trialCount: trialCust.length,
    pendingCount: pendingCust.length,
    suspendedCount: suspendedCust.length,
    expiredCount: expiredCust.length,
    totalMrr,
    totalArr: totalMrr * 12,
    revenueAtRisk30d,
    conversionPct,
    totalBilledInr,
    totalPaidInr,
    totalOutstandingInr,
    totalCgst,
    totalSgst,
    totalIgst,
    totalGst: totalCgst + totalSgst + totalIgst,
    customerRows,
    planRows,
    moduleRows
  };
}

export function mountVendorReportsTab(rootEl, ctx) {
  if (!rootEl) return;
  const { allCustomers, allInvoices, allPayments, vendorId, onFlash } = ctx;
  let search = "";
  let statusFilter = "ALL";
  let onlyWithBalance = false;

  function render() {
    const m = computeVendorSaaSMetrics({
      customers: allCustomers,
      invoices: allInvoices,
      payments: allPayments
    });

    const q = search.trim().toLowerCase();
    const filteredCust = m.customerRows.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (onlyWithBalance && r.balanceDueInr <= 0) return false;
      if (!q) return true;
      return `${r.companyName} ${r.email} ${r.planName} ${r.gstin} ${r.uid}`.toLowerCase().includes(q);
    });

    rootEl.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-box accent"><strong>${formatInr(m.totalMrr)}</strong><span>Active MRR</span></div>
        <div class="kpi-box"><strong>${formatInr(m.totalArr)}</strong><span>Projected ARR</span></div>
        <div class="kpi-box"><strong>${formatInr(m.totalBilledInr)}</strong><span>Total Billed (Incl. GST)</span></div>
        <div class="kpi-box"><strong>${formatInr(m.totalPaidInr)}</strong><span>Verified Collected</span></div>
        <div class="kpi-box"><strong>${formatInr(m.totalOutstandingInr)}</strong><span>Receivables Due</span></div>
        <div class="kpi-box"><strong>${formatInr(m.totalGst)}</strong><span>GST Tax Liability</span></div>
        <div class="kpi-box"><strong>${m.conversionPct}%</strong><span>Paid vs Trial Ratio</span></div>
        <div class="kpi-box"><strong>${formatInr(m.revenueAtRisk30d)}</strong><span>30d Renewal Risk</span></div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>📦 Subscription-Wise Performance</h3>
              <p class="small-muted" style="margin:3px 0 0;">Active subscribers, trials, and monthly recurring revenue per commercial plan.</p>
            </div>
            <button type="button" id="vr-btn-sub-csv" class="btn btn-outline btn-sm">⬇ Plan CSV</button>
          </div>
          <div class="stack">
            ${
              m.planRows.length
                ? m.planRows
                    .map(
                      (p) => `
                  <div class="cust-card" style="padding:11px 13px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
                    <div>
                      <strong>${escapeHtml(p.planName)}</strong>
                      <div class="small-muted">Active: <strong>${p.active}</strong> · Trial: <strong>${p.trial}</strong> · Pending: ${p.pending} · Suspended: ${p.suspended}</div>
                    </div>
                    <strong style="color:#059669;">${formatInr(p.mrrInr)}/mo</strong>
                  </div>`
                    )
                    .join("")
                : '<p class="small-muted">No subscription data available yet.</p>'
            }
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3> Module-Wise Adoption &amp; GST Summary</h3>
              <p class="small-muted" style="margin:3px 0 0;">Vendor Tenant Scope: <code>${escapeHtml(vendorId || "primary")}</code></p>
            </div>
          </div>
          <div class="stack" style="margin-bottom:12px;">
            ${m.moduleRows
              .map(
                (mod) => `
              <div class="cust-card" style="padding:10px 12px;display:flex;justify-content:space-between;gap:10px;align-items:center;">
                <div>
                  <strong style="display:inline-flex;align-items:center;gap:6px;">${getAppBrandIconHtml(mod.id, 16)} ${escapeHtml(mod.name)}</strong>
                  <div class="small-muted">Active Paid: <strong>${mod.active}</strong> · Active Trial: <strong>${mod.trial}</strong></div>
                </div>
                <strong style="font-size:13px;">~${formatInr(mod.mrrInr)}/mo</strong>
              </div>`
              )
              .join("")}
          </div>
          <div class="cust-card" style="padding:11px 13px;background:#eef2ff;border-color:#c7d2fe;">
            <strong style="font-size:13px;">GST Summary Across Active Invoices</strong>
            <div class="small-muted" style="margin-top:3px;color:#312e81;">
              CGST: <strong>${formatInr(m.totalCgst)}</strong> · SGST: <strong>${formatInr(m.totalSgst)}</strong> · IGST: <strong>${formatInr(m.totalIgst)}</strong> · Total Tax: <strong>${formatInr(m.totalGst)}</strong>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🏢 Customer-Wise Financial &amp; Subscription Ledger (${filteredCust.length})</h3>
            <p class="small-muted" style="margin:3px 0 0;">Reconciled per-customer view of active modules, billed GST totals, verified payments received, and outstanding balance.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="vr-btn-cust-csv" class="btn btn-dark btn-sm">⬇ Export Customer Report CSV</button>
            <button type="button" id="vr-btn-print" class="btn btn-outline btn-sm">🖨️ Print / Save PDF</button>
          </div>
        </div>

        <div class="filter-bar no-print">
          <input id="vr-search" type="search" value="${escapeHtml(search)}" placeholder="Search company, email, GSTIN, plan, or UID..." />
          <select id="vr-status">
            <option value="ALL" ${statusFilter === "ALL" ? "selected" : ""}>All Statuses</option>
            <option value="ACTIVE" ${statusFilter === "ACTIVE" ? "selected" : ""}>Active</option>
            <option value="TRIAL" ${statusFilter === "TRIAL" ? "selected" : ""}>Trial</option>
            <option value="EXPIRED" ${statusFilter === "EXPIRED" ? "selected" : ""}>Expired</option>
            <option value="PENDING" ${statusFilter === "PENDING" ? "selected" : ""}>Pending</option>
            <option value="SUSPENDED" ${statusFilter === "SUSPENDED" ? "selected" : ""}>Suspended</option>
          </select>
          <label style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;font-size:12px;font-weight:700;cursor:pointer;">
            <input id="vr-due-only" type="checkbox" ${onlyWithBalance ? "checked" : ""} /> Outstanding Due Only
          </label>
        </div>

        <div class="stack">
          ${
            filteredCust.length
              ? filteredCust
                  .map((r) => {
                    const bCls = r.status === "ACTIVE" ? "badge-active" : r.status === "TRIAL" ? "badge-trial" : r.status === "PENDING" ? "badge-pending" : "badge-suspended";
                    return `
                      <div class="cust-card" style="padding:12px 14px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
                        <div>
                          <strong>${escapeHtml(r.companyName)}</strong>
                          <span class="status-badge ${bCls}" style="margin-left:6px;">${escapeHtml(r.status)}</span>
                          <div class="small-muted" style="margin-top:3px;">
                            Plan: <strong>${escapeHtml(r.planName)}</strong> · Modules: <code>${escapeHtml(r.modules.join(", ") || "None")}</code> · Valid Until: <strong>${escapeHtml(r.validUntil)}</strong>
                          </div>
                          <div class="small-muted" style="font-size:11px;margin-top:2px;">
                            ${escapeHtml(r.email)} ${r.gstin ? "· GSTIN: " + escapeHtml(r.gstin) : ""} · Invoices: ${r.invoiceCount} · Payments: ${r.paymentCount}
                          </div>
                        </div>
                        <div style="text-align:right;font-size:12px;line-height:1.5;">
                          <div>MRR: <strong>${formatInr(r.mrrInr)}</strong></div>
                          <div>Billed: <strong>${formatInr(r.billedInr)}</strong> · Paid: <strong style="color:#059669;">${formatInr(r.paidInr)}</strong></div>
                          <div style="color:${r.balanceDueInr > 0 ? "#dc2626" : "#475569"};font-weight:800;">Balance Due: ${formatInr(r.balanceDueInr)}</div>
                        </div>
                      </div>`;
                  })
                  .join("")
              : '<p class="small-muted">No customers match this report filter.</p>'
          }
        </div>
      </div>
    `;

    rootEl.querySelector("#vr-search")?.addEventListener("input", (ev) => {
      search = ev.target.value;
      render();
      const inp = rootEl.querySelector("#vr-search");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    rootEl.querySelector("#vr-status")?.addEventListener("change", (ev) => {
      statusFilter = ev.target.value;
      render();
    });
    rootEl.querySelector("#vr-due-only")?.addEventListener("change", (ev) => {
      onlyWithBalance = ev.target.checked;
      render();
    });

    rootEl.querySelector("#vr-btn-sub-csv")?.addEventListener("click", () => {
      const cols = ["PlanName", "ActiveSubscribers", "TrialSubscribers", "Pending", "Suspended", "MRR_INR", "ARR_INR"];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...m.planRows.map((p) => [p.planName, p.active, p.trial, p.pending, p.suspended, p.mrrInr, p.mrrInr * 12].map(esc).join(","))
      ];
      downloadText(`flowverse-subscription-report-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      onFlash?.(`Exported Subscription-Wise Report CSV (${m.planRows.length} plan groups).`, "ok");
    });

    rootEl.querySelector("#vr-btn-cust-csv")?.addEventListener("click", () => {
      const cols = [
        "UID", "CompanyName", "OwnerName", "Email", "GSTIN", "Status", "PlanName",
        "EnabledModules", "ValidUntil", "MRR_INR", "TotalBilledINR", "TotalPaidINR", "BalanceDueINR", "Invoices", "Payments"
      ];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...filteredCust.map((r) =>
          [
            r.uid, r.companyName, r.ownerName, r.email, r.gstin, r.status, r.planName,
            r.modules.join("|"), r.validUntil, r.mrrInr, r.billedInr, r.paidInr, r.balanceDueInr, r.invoiceCount, r.paymentCount
          ].map(esc).join(",")
        )
      ];
      downloadText(`flowverse-customer-ledger-report-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      onFlash?.(`Exported Customer-Wise Financial Report CSV (${filteredCust.length} business(es)).`, "ok");
    });

    rootEl.querySelector("#vr-btn-print")?.addEventListener("click", () => window.print());
  }

  render();
}
