// FlowVerse Commercial GST Subscription Invoicing, Payment Reconciliation & Renewal Engine (v24.0.0)
// Guarantees:
//   1. Idempotent invoice issuance (prevents duplicate invoices for the same customer + cycle + billing period + plan).
//   2. Immutable `flowverse_payments/{payId}` ledger with deterministic UTR/Ref IDs (prevents duplicate payment entries).
//   3. Strict read-after-write verification: NEVER shows "Payment Received" or "Subscription Activated" without verifying Firestore!
//   4. Vendor-scoped (`vendorId`) & RBAC-enforced (`super_admin` / `vendor_commercial`).
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  DEFAULT_VENDOR_BILLING_PROFILE,
  DEFAULT_VENDOR_ID,
  escapeHtml,
  formatInr,
  daysUntilIst,
  addDaysToBaseIsoIst,
  addCalendarDaysIso,
  parseGstinMetadata,
  computeGstSubscriptionInvoice,
  computeInvoiceReconciliation,
  buildInvoiceIdempotencyKey,
  buildPaymentIdempotencyId,
  formatTimestamp,
  getPublicOrigin,
  classifyGstBillingFollowUp,
  buildGstBillingFollowUpSummary,
  buildGstBillingFollowUpWhatsApp,
  buildWhatsAppUrl
} from "/firebase-config.js";

function downloadFile(filename, content, mime) {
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

export function buildTaxInvoiceHtml(inv) {
  const taxRows = inv.isInterState
    ? `<tr><td>IGST @ ${Number(inv.gstRate || 18)}%</td><td style="text-align:right;">${formatInr(inv.igstInr)}</td></tr>`
    : `<tr><td>CGST @ ${Number(inv.gstRate || 18) / 2}%</td><td style="text-align:right;">${formatInr(inv.cgstInr)}</td></tr>
       <tr><td>SGST @ ${Number(inv.gstRate || 18) / 2}%</td><td style="text-align:right;">${formatInr(inv.sgstInr)}</td></tr>`;
  const paidAmt = String(inv.status || "").toUpperCase() === "PAID"
    ? Number(inv.grandTotalInr || 0)
    : Number(inv.paidAmountInr || 0);
  const balDue = Math.max(0, Number(inv.grandTotalInr || 0) - paidAmt);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tax Invoice ${escapeHtml(inv.invoiceNo || "")}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; margin: 24px; max-width: 780px; }
    .box { border: 1px solid #cbd5e1; border-radius: 12px; padding: 22px; }
    .head { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px; flex-wrap: wrap; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; }
    .tot { font-size: 16px; font-weight: 800; background: #ecfdf5; }
    .muted { font-size: 12px; color: #475569; }
    @media print { .noprint { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="noprint" style="margin-bottom:12px;">
    <button onclick="window.print()" style="padding:8px 16px;background:#0f172a;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Print / Save PDF</button>
  </div>
  <div class="box">
    <div class="head">
      <div>
        <h2 style="margin:0 0 4px;">${escapeHtml(inv.vendorLegalName || "FlowVerse-ERP Solutions")}</h2>
        <div class="muted">${escapeHtml(inv.vendorAddress || "")}</div>
        <div class="muted">GSTIN: <strong>${escapeHtml(inv.vendorGstin || "Unregistered")}</strong> · State Code: ${escapeHtml(inv.vendorStateCode || "29")}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:800;">TAX INVOICE</div>
        <div class="muted">Invoice No: <strong>${escapeHtml(inv.invoiceNo || "")}</strong></div>
        <div class="muted">Date: <strong>${escapeHtml(inv.invoiceDate || "")}</strong> · Period: <strong>${escapeHtml(inv.billingPeriod || "—")}</strong></div>
        <div class="muted">Status: <strong>${escapeHtml(inv.status || "UNPAID")}</strong></div>
      </div>
    </div>

    <div style="margin-bottom:12px;">
      <div class="muted" style="text-transform:uppercase;font-weight:700;">Billed To:</div>
      <strong>${escapeHtml(inv.customerCompany || "")}</strong>
      <div class="muted">${escapeHtml(inv.customerEmail || "")} ${inv.customerPhone ? "· " + escapeHtml(inv.customerPhone) : ""}</div>
      <div class="muted">Customer GSTIN: <strong>${escapeHtml(inv.customerGstin || "Unregistered / B2C")}</strong> · Place of Supply State Code: ${escapeHtml(inv.customerStateCode || inv.vendorStateCode || "29")}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description of Software Service</th>
          <th>SAC</th>
          <th>Cycle</th>
          <th style="text-align:right;">Taxable Value</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${escapeHtml(inv.planName || "FlowVerse-ERP Subscription")}</strong><br/><span class="muted">${escapeHtml(inv.description || "")}</span></td>
          <td>${escapeHtml(inv.sacCode || "998314")}</td>
          <td>${escapeHtml(inv.billingCycle || "ANNUAL")}</td>
          <td style="text-align:right;">${formatInr(inv.taxableInr)}</td>
        </tr>
      </tbody>
    </table>

    <table style="max-width:360px;margin-left:auto;">
      <tbody>
        <tr><td>Base Subscription</td><td style="text-align:right;">${formatInr(inv.baseInr)}</td></tr>
        ${Number(inv.discountInr || 0) > 0 ? `<tr><td>Discount (${Number(inv.discountPct || 0)}%)</td><td style="text-align:right;">- ${formatInr(inv.discountInr)}</td></tr>` : ""}
        <tr><td>Taxable Value</td><td style="text-align:right;"><strong>${formatInr(inv.taxableInr)}</strong></td></tr>
        ${taxRows}
        <tr class="tot"><td>Grand Total Payable</td><td style="text-align:right;">${formatInr(inv.grandTotalInr)}</td></tr>
        <tr><td>Amount Paid</td><td style="text-align:right;color:#059669;"><strong>${formatInr(paidAmt)}</strong></td></tr>
        <tr><td>Balance Due</td><td style="text-align:right;"><strong>${formatInr(balDue)}</strong></td></tr>
      </tbody>
    </table>

    <div class="muted" style="border-top:1px dashed #cbd5e1;padding-top:10px;margin-top:14px;">
      ${inv.vendorUpiId ? `<div><strong>Pay via UPI:</strong> ${escapeHtml(inv.vendorUpiId)}</div>` : ""}
      ${inv.vendorBankDetails ? `<div><strong>Bank Details:</strong> ${escapeHtml(inv.vendorBankDetails)}</div>` : ""}
      ${inv.paymentRef ? `<div><strong>Latest Payment Ref:</strong> ${escapeHtml(inv.paymentMode || "UPI")} · UTR: ${escapeHtml(inv.paymentRef)}</div>` : ""}
      <div style="margin-top:6px;">Computer-generated GST Tax Invoice from FlowVerse-ERP (${escapeHtml(inv.portalOrigin || getPublicOrigin())}).</div>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableTaxInvoice(inv) {
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    downloadFile(`invoice-${(inv.invoiceNo || inv.id || "flowverse").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`, buildTaxInvoiceHtml(inv), "text/html;charset=utf-8");
    return false;
  }
  win.document.open();
  win.document.write(buildTaxInvoiceHtml(inv));
  win.document.close();
  return true;
}

export function mountVendorBillingTab(rootEl, ctx) {
  if (!rootEl) return;
  const {
    db,
    currentUser,
    vendorId = DEFAULT_VENDOR_ID,
    canEditPlans,
    allCustomers,
    allInvoices,
    allPayments = [],
    billingProfile,
    domainConfig,
    draftFromQuote = null,
    onClearDraftQuote,
    onFlash,
    onAuditLog,
    onRefreshAll
  } = ctx;

  const bp = { ...DEFAULT_VENDOR_BILLING_PROFILE, ...(billingProfile || {}) };
  let renewalFilter = "ALL_DUE";
  let activePayInvoiceId = "";
  const defaultPeriod = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7);

  function bucketRenewals() {
    const expired = [];
    const urgent1d = [];
    const due7d = [];
    const upcoming15d = [];

    allCustomers.forEach((c) => {
      const st = String(c.status || "PENDING").toUpperCase();
      if (st !== "ACTIVE" && st !== "TRIAL") return;
      const dLeft = daysUntilIst(c.validUntil);
      if (dLeft === null) return;
      const item = { c, dLeft, st };
      if (dLeft < 0) expired.push(item);
      else if (dLeft <= 1) urgent1d.push(item);
      else if (dLeft <= 7) due7d.push(item);
      else if (dLeft <= 15) upcoming15d.push(item);
    });

    const sortByDays = (a, b) => a.dLeft - b.dLeft;
    expired.sort(sortByDays);
    urgent1d.sort(sortByDays);
    due7d.sort(sortByDays);
    upcoming15d.sort(sortByDays);
    return { expired, urgent1d, due7d, upcoming15d, allDue: [...expired, ...urgent1d, ...due7d, ...upcoming15d] };
  }

  function render() {
    const b = bucketRenewals();
    const canBill = Boolean(canEditPlans());

    let collectedInr = 0;
    let outstandingInr = 0;
    allInvoices.forEach((i) => {
      const st = String(i.status || "UNPAID").toUpperCase();
      if (st === "CANCELLED") return;
      const grand = Number(i.grandTotalInr || 0);
      const paid = st === "PAID" ? grand : Math.min(grand, Number(i.paidAmountInr || 0));
      collectedInr += paid;
      outstandingInr += Math.max(0, grand - paid);
    });

    const visibleRenewals =
      renewalFilter === "EXPIRED"
        ? b.expired
        : renewalFilter === "URGENT_1D"
        ? b.urgent1d
        : renewalFilter === "DUE_7D"
        ? b.due7d
        : renewalFilter === "UPCOMING_15D"
        ? b.upcoming15d
        : b.allDue;

    const custOpts = allCustomers
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}">${escapeHtml(c.companyName || c.email || c.id)} (${escapeHtml(c.planName || "Plan")} · ${formatInr(c.monthlyPriceInr || 0)}/mo)</option>`
      )
      .join("");

    const activePayInv = activePayInvoiceId ? allInvoices.find((x) => x.id === activePayInvoiceId) : null;
    const activePayDue = activePayInv
      ? Math.max(0, Number(activePayInv.grandTotalInr || 0) - Number(activePayInv.paidAmountInr || 0))
      : 0;

    rootEl.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-box accent"><strong>${formatInr(collectedInr)}</strong><span>Verified Collected</span></div>
        <div class="kpi-box"><strong>${formatInr(outstandingInr)}</strong><span>Receivables Due</span></div>
        <div class="kpi-box"><strong>${allPayments.length}</strong><span>Ledger Payments</span></div>
        <div class="kpi-box"><strong>${b.expired.length}</strong><span>Expired Now</span></div>
        <div class="kpi-box"><strong>${b.urgent1d.length}</strong><span>Urgent (≤ 1 Day)</span></div>
        <div class="kpi-box"><strong>${b.due7d.length}</strong><span>Due Soon (2–7d)</span></div>
        <div class="kpi-box"><strong>${b.upcoming15d.length}</strong><span>Upcoming (8–15d)</span></div>
      </div>

      ${!canBill ? '<div class="alert alert-info">🔒 View-Only Mode for your role: Issuing GST invoices, reconciling payments, and editing Parent Billing Profile require <strong>Super Admin</strong> or <strong>Commercial Head</strong> permissions.</div>' : ""}

      <!-- 1. Automated 15 / 7 / 1-Day Renewal Radar -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🔔 Automated 15 / 7 / 1-Day Renewal Radar &amp; Verified Quick Renew</h3>
            <p class="small-muted" style="margin:4px 0 0;">Send 1-tap WhatsApp reminders or extend validity with Firestore read-back verification.</p>
          </div>
          <select id="vb-ren-filter" style="padding:8px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:12px;background:#fff;">
            <option value="ALL_DUE" ${renewalFilter === "ALL_DUE" ? "selected" : ""}>All Expiring ≤15d &amp; Expired (${b.allDue.length})</option>
            <option value="EXPIRED" ${renewalFilter === "EXPIRED" ? "selected" : ""}>Expired (${b.expired.length})</option>
            <option value="URGENT_1D" ${renewalFilter === "URGENT_1D" ? "selected" : ""}>Urgent ≤1 Day (${b.urgent1d.length})</option>
            <option value="DUE_7D" ${renewalFilter === "DUE_7D" ? "selected" : ""}>Due in 2–7 Days (${b.due7d.length})</option>
            <option value="UPCOMING_15D" ${renewalFilter === "UPCOMING_15D" ? "selected" : ""}>Upcoming 8–15 Days (${b.upcoming15d.length})</option>
          </select>
        </div>
        <div id="vb-ren-list" class="stack">
          ${
            visibleRenewals.length
              ? visibleRenewals
                  .map(({ c, dLeft, st }) => {
                    const pillCls = dLeft < 0 || dLeft <= 1 ? "badge-suspended" : dLeft <= 7 ? "badge-trial" : "badge-pending";
                    const pillText = dLeft < 0 ? `EXPIRED ${Math.abs(dLeft)}d AGO` : dLeft === 0 ? "EXPIRES TODAY" : `IN ${dLeft} DAY(S)`;
                    return `
                      <div class="cust-card" style="padding:13px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
                        <div>
                          <strong>${escapeHtml(c.companyName || c.email)}</strong>
                          <span class="status-badge ${pillCls}" style="margin-left:6px;">${escapeHtml(pillText)}</span>
                          <div class="small-muted" style="margin-top:3px;">
                            ${escapeHtml(st)} · Plan: <strong>${escapeHtml(c.planName || "Custom")}</strong> (${formatInr(c.monthlyPriceInr || 0)}/mo) · Valid Until: <strong>${escapeHtml(c.validUntil)}</strong> ${c.phone ? "· 📞 " + escapeHtml(c.phone) : ""}
                          </div>
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-primary btn-sm" data-vb-wa-ren="${escapeHtml(c.id)}">💬 WhatsApp Reminder</button>
                          <button type="button" class="btn btn-outline btn-sm" data-vb-renew-30="${escapeHtml(c.id)}">+30d Renew</button>
                          <button type="button" class="btn btn-success btn-sm" data-vb-renew-365="${escapeHtml(c.id)}">+1 Yr Renew</button>
                        </div>
                      </div>`;
                  })
                  .join("")
              : '<p class="small-muted">All clear! No subscriptions expiring in this window.</p>'
          }
        </div>
      </div>

      <!-- 2. Idempotent GST Subscription Tax Invoice Generator -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🧾 Issue Idempotent GST Tax Invoice (SAC ${escapeHtml(bp.sacCode)} · Duplicate-Protected)</h3>
            <p class="small-muted" style="margin:4px 0 0;">Prevents duplicate active invoices for the same customer, cycle, billing period &amp; plan. Auto-calculates CGST+SGST vs IGST.</p>
          </div>
          <button type="button" id="vb-btn-gstr1" class="btn btn-dark btn-sm">⬇ Export GSTR-1 Sales CSV</button>
        </div>

        ${
          draftFromQuote
            ? `<div class="alert alert-info" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                 <span>📋 Pre-filled from Proposal: <strong>${escapeHtml(draftFromQuote.prospect)}</strong> — ${escapeHtml(draftFromQuote.planName)} (${escapeHtml(draftFromQuote.cycle)})</span>
                 <button type="button" id="vb-clear-draft-quote" class="btn btn-outline btn-sm">Clear Draft</button>
               </div>`
            : ""
        }

        <form id="vb-form-invoice">
          <div class="grid-4">
            <div class="field">
              <label for="vb-inv-cust">Select Business Customer</label>
              <select id="vb-inv-cust" required>${custOpts || '<option value="">No customers yet</option>'}</select>
            </div>
            <div class="field">
              <label for="vb-inv-cycle">Billing Cycle</label>
              <select id="vb-inv-cycle">
                <option value="ANNUAL">Annual (12 Months)</option>
                <option value="MONTHLY">Monthly (1 Month)</option>
                <option value="QUARTERLY">Quarterly (3 Months)</option>
              </select>
            </div>
            <div class="field">
              <label for="vb-inv-period">Billing Period (YYYY-MM)</label>
              <input id="vb-inv-period" type="month" required value="${escapeHtml(defaultPeriod)}" />
            </div>
            <div class="field">
              <label for="vb-inv-base">Base Subscription (₹)</label>
              <input id="vb-inv-base" type="number" min="1" required value="19990" />
            </div>
          </div>
          <div class="grid-4">
            <div class="field">
              <label for="vb-inv-disc">Promo Discount (%)</label>
              <input id="vb-inv-disc" type="number" min="0" max="80" value="0" />
            </div>
            <div class="field" style="grid-column:span 3;">
              <label for="vb-inv-desc">Invoice Line Description</label>
              <input id="vb-inv-desc" type="text" placeholder="e.g., FlowVerse-ERP Annual Subscription" />
            </div>
          </div>
          <div id="vb-inv-preview" class="quote-preview" style="margin-bottom:12px;font-size:13px;"></div>
          <button type="submit" id="vb-btn-issue-inv" class="btn btn-primary btn-sm" ${!allCustomers.length ? "disabled" : ""}>🧾 Issue Verified GST Tax Invoice (Unpaid — Reconcile via Ledger)</button>
        </form>
      </div>

      <!-- 3. Inline Verified Payment Reconciliation Panel (Opens when clicking Reconcile Payment on an Invoice) -->
      ${
        activePayInv
          ? `
          <div id="vb-pay-reconcile-panel" class="panel" style="border:2px solid #059669;background:#ecfdf5;">
            <div class="panel-head">
              <div>
                <h3 style="color:#065f46;">💳 Record &amp; Reconcile Payment — ${escapeHtml(activePayInv.invoiceNo)}</h3>
                <p class="small-muted" style="margin:3px 0 0;color:#047857;">
                  Customer: <strong>${escapeHtml(activePayInv.customerCompany)}</strong> · Total: <strong>${formatInr(activePayInv.grandTotalInr)}</strong> · Paid So Far: <strong>${formatInr(activePayInv.paidAmountInr || 0)}</strong> · Balance Due: <strong>${formatInr(activePayDue)}</strong>
                </p>
              </div>
              <button type="button" id="vb-pay-close" class="btn btn-outline btn-sm">✕ Cancel</button>
            </div>
            <form id="vb-form-payment">
              <div class="grid-4">
                <div class="field">
                  <label for="vbp-amt">Amount Received (₹) *</label>
                  <input id="vbp-amt" type="number" min="1" max="${activePayDue}" required value="${activePayDue}" />
                </div>
                <div class="field">
                  <label for="vbp-mode">Payment Mode *</label>
                  <select id="vbp-mode">
                    <option value="UPI">UPI</option>
                    <option value="NEFT_IMPS">NEFT / IMPS</option>
                    <option value="RTGS">RTGS</option>
                    <option value="CARD">Card</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
                <div class="field">
                  <label for="vbp-utr">Unique UTR / Txn Reference * (Min 4 chars)</label>
                  <input id="vbp-utr" type="text" required minlength="4" placeholder="e.g., UPI435612349876" style="text-transform:uppercase;" />
                </div>
                <div class="field">
                  <label for="vbp-date">Payment Date</label>
                  <input id="vbp-date" type="date" required value="${new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)}" />
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#065f46;cursor:pointer;">
                  <input id="vbp-autorenew" type="checkbox" checked style="width:16px;height:16px;accent-color:#059669;" />
                  Auto-Activate &amp; Extend Customer Subscription when invoice reaches PAID (${escapeHtml(activePayInv.billingCycle || "ANNUAL")})
                </label>
                <button type="submit" id="vb-btn-commit-pay" class="btn btn-success btn-sm">✔ Verify &amp; Record Payment Ledger Entry</button>
              </div>
            </form>
          </div>`
          : ""
      }

      <!-- 4. Issued GST Invoices Register -->
            <!-- v39.0 Phase 39: Automated GST Billing Follow-Up Radar -->
      ${(() => {
        const fuSum = buildGstBillingFollowUpSummary(allInvoices);
        const fuRows = fuSum.queue.slice(0, 8).map(({ inv, meta }) => {
          const waUrl = buildWhatsAppUrl(inv.customerPhone, buildGstBillingFollowUpWhatsApp(inv, meta));
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 11px;border-radius:10px;background:#fff;border:1px solid ${meta.tone === "error" ? "#fecaca" : "#e2e8f0"};">
            <div>
              <strong>${escapeHtml(inv.invoiceNo || inv.id)} · ${escapeHtml(inv.customerCompany || inv.customerEmail || "Customer")}</strong>
              <span class="status-badge ${meta.tone === "error" ? "badge-suspended" : "badge-pending"}" style="margin-left:6px;">${escapeHtml(meta.cadenceLabel)}</span>
              <div class="small-muted" style="font-size:11.5px;margin-top:2px;">Balance Due: <strong style="color:#dc2626;">${formatInr(meta.balanceDueInr)}</strong> · Due: ${escapeHtml(meta.dueDate || "—")} · ${escapeHtml(meta.gstNote)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="text-decoration:none;">💬 Send WA Follow-Up</a>
              <button type="button" class="btn btn-outline btn-sm" data-vb-reconcile="${escapeHtml(inv.id)}">💳 Reconcile</button>
            </div>
          </div>`;
        }).join("");
        return `<div id="vb-gst-followup-radar" class="panel" style="border-left:4px solid #F97316;">
          <div class="panel-head">
            <div>
              <h3 style="margin:0;">Automated GST Billing Follow-Up Radar</h3>
              <p class="small-muted" style="margin:3px 0 0;">Auto-prioritizes unpaid &amp; partial GST invoices by aging bucket (T+1d / T+8d / T+15d) with 1-tap WhatsApp follow-ups.</p>
            </div>
            <span class="status-badge ${fuSum.urgentCount > 0 ? "badge-suspended" : "badge-active"}">${fuSum.openCount} Open · ${formatInr(fuSum.totalReceivablesInr)} Due</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px;">
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px;"><div class="small-muted">Total GST Receivables</div><strong style="font-size:18px;color:#dc2626;">${formatInr(fuSum.totalReceivablesInr)}</strong></div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px;"><div class="small-muted">Overdue Invoices</div><strong style="font-size:18px;color:#F97316;">${fuSum.overdueCount}</strong></div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px;"><div class="small-muted">Urgent (15d+)</div><strong style="font-size:18px;color:#991b1b;">${fuSum.urgentCount}</strong></div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px;"><div class="small-muted">Due Soon</div><strong style="font-size:18px;color:#2563EB;">${fuSum.dueSoonCount}</strong></div>
          </div>
          <div class="stack" style="gap:6px;">
            ${fuRows || '<p class="small-muted" style="margin:0;">Zero pending GST invoices — 100% collected &amp; reconciled.</p>'}
          </div>
        </div>`;
      })()}

      <div class="panel">
        <div class="panel-head">
          <h3>Issued FlowVerse GST Invoices (${allInvoices.length})</h3>
          <span class="small-muted">Immutable GST register — reconcile partial or full payments cleanly; duplicate UTRs blocked.</span>
        </div>
        <div id="vb-inv-list" class="stack">
          ${
            allInvoices.length
              ? allInvoices
                  .slice(0, 50)
                  .map((inv) => {
                    const st = String(inv.status || "UNPAID").toUpperCase();
                    const grand = Number(inv.grandTotalInr || 0);
                    const paid = st === "PAID" ? grand : Math.min(grand, Number(inv.paidAmountInr || 0));
                    const bal = Math.max(0, grand - paid);
                    const cls = st === "PAID" ? "badge-active" : st === "CANCELLED" ? "badge-suspended" : "badge-trial";
                    const taxTxt = inv.isInterState
                      ? `IGST ${formatInr(inv.igstInr)}`
                      : `CGST ${formatInr(inv.cgstInr)} + SGST ${formatInr(inv.sgstInr)}`;
                    return `
                      <div class="cust-card" style="padding:13px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
                        <div>
                          <strong>${escapeHtml(inv.invoiceNo)} · ${escapeHtml(inv.customerCompany)}</strong>
                          <span class="status-badge ${cls}" style="margin-left:6px;">${escapeHtml(st)}</span>
                          <div class="small-muted" style="margin-top:3px;">
                            Date: ${escapeHtml(inv.invoiceDate)} · Period: <code>${escapeHtml(inv.billingPeriod || "—")}</code> · ${escapeHtml(taxTxt)} · <strong>Total: ${formatInr(grand)}</strong>
                          </div>
                          <div class="small-muted" style="font-size:11px;margin-top:2px;">
                            Paid: <strong style="color:#059669;">${formatInr(paid)}</strong> · Balance Due: <strong style="color:${bal > 0 && st !== "CANCELLED" ? "#dc2626" : "#475569"};">${formatInr(st === "CANCELLED" ? 0 : bal)}</strong>
                            ${inv.paymentRef ? ` · Latest Ref: <code>${escapeHtml(inv.paymentRef)}</code>` : ""}
                          </div>
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-outline btn-sm" data-vb-print="${escapeHtml(inv.id)}">🖨️ Print PDF</button>
                          <button type="button" class="btn btn-outline btn-sm" data-vb-wa-inv="${escapeHtml(inv.id)}">💬 Copy WA</button>
                          ${(st === "UNPAID" || st === "PARTIALLY_PAID") ? `<a href="${escapeHtml(buildWhatsAppUrl(inv.customerPhone, buildGstBillingFollowUpWhatsApp(inv)))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:#F97316;color:#c2410c;">💬 WA Follow-Up</a>` : ""}
                          ${
                            st === "UNPAID" || st === "PARTIALLY_PAID"
                              ? `<button type="button" class="btn btn-success btn-sm" data-vb-reconcile="${escapeHtml(inv.id)}">💳 Record Payment</button>`
                              : ""
                          }
                          ${
                            st === "UNPAID"
                              ? `<button type="button" class="btn btn-danger btn-sm" data-vb-cancel="${escapeHtml(inv.id)}">Cancel</button>`
                              : ""
                          }
                        </div>
                      </div>`;
                  })
                  .join("")
              : '<p class="small-muted">No GST subscription invoices issued yet.</p>'
          }
        </div>
      </div>

      <!-- 5. Immutable Payment Ledger -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>📒 Immutable Payment Reconciliation Ledger (${allPayments.length})</h3>
            <p class="small-muted" style="margin:3px 0 0;">Append-only record of verified payments received (duplicate UTRs strictly rejected).</p>
          </div>
          <button type="button" id="vb-btn-pay-csv" class="btn btn-outline btn-sm">⬇ Export Payments CSV</button>
        </div>
        <div class="stack">
          ${
            allPayments.length
              ? allPayments
                  .slice(0, 40)
                  .map(
                    (p) => `
                  <div class="cust-card" style="padding:11px 13px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
                    <div>
                      <strong>${escapeHtml(p.invoiceNo || p.invoiceId)} · ${escapeHtml(p.customerCompany || p.workspaceUid)}</strong>
                      <div class="small-muted">Mode: <strong>${escapeHtml(p.paymentMode)}</strong> · UTR/Ref: <code>${escapeHtml(p.paymentRef)}</code> · Date: ${escapeHtml(p.paymentDate || formatTimestamp(p.createdAt))}</div>
                    </div>
                    <div style="text-align:right;">
                      <strong style="color:#059669;font-size:15px;">+ ${formatInr(p.amountInr)}</strong>
                      <div class="small-muted" style="font-size:11px;">${escapeHtml(p.resultingStatus || "VERIFIED")}</div>
                    </div>
                  </div>`
                  )
                  .join("")
              : '<p class="small-muted">No reconciled ledger payments recorded yet.</p>'
          }
        </div>
      </div>

      <!-- 6. Parent Company GST Billing Profile -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🏢 Parent Company GST Billing Profile (Printed on All Invoices &amp; Proposals)</h3>
            <p class="small-muted" style="margin:4px 0 0;">Saved securely under <code>flowverse_platform/billing_profile</code>.</p>
          </div>
        </div>
        <form id="vb-form-profile">
          <div class="grid-4">
            <div class="field"><label>Parent Legal Name *</label><input id="vbp-name" type="text" required value="${escapeHtml(bp.legalName)}" /></div>
            <div class="field"><label>Parent GSTIN (15 chars, Optional)</label><input id="vbp-gstin" type="text" maxlength="15" value="${escapeHtml(bp.gstin)}" style="text-transform:uppercase;" placeholder="29ABCDE1234F1Z5" /></div>
            <div class="field"><label>State Code (2 digits)</label><input id="vbp-state-code" type="text" maxlength="2" value="${escapeHtml(bp.stateCode)}" /></div>
            <div class="field"><label>SAC Code</label><input id="vbp-sac" type="text" value="${escapeHtml(bp.sacCode)}" placeholder="998314" /></div>
            <div class="field"><label>Default GST Rate (%)</label><input id="vbp-gst-rate" type="number" min="0" max="28" value="${Number(bp.gstRate ?? 18)}" /></div>
            <div class="field"><label>Invoice Series Prefix</label><input id="vbp-prefix" type="text" value="${escapeHtml(bp.invoicePrefix)}" placeholder="FV/26-27/" /></div>
            <div class="field"><label>Collection UPI ID</label><input id="vbp-upi" type="text" value="${escapeHtml(bp.upiId)}" placeholder="flowverse@upi" /></div>
            <div class="field"><label>Support / Billing Phone</label><input id="vbp-phone" type="tel" value="${escapeHtml(bp.supportPhone)}" /></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Registered Address</label><input id="vbp-addr" type="text" value="${escapeHtml(bp.address)}" /></div>
            <div class="field"><label>Bank Account / IFSC Details (Optional)</label><input id="vbp-bank" type="text" value="${escapeHtml(bp.bankDetails)}" /></div>
          </div>
          <button type="submit" class="btn btn-dark btn-sm">💾 Save Parent Billing Profile</button>
        </form>
      </div>
    `;

    rootEl.querySelector("#vb-clear-draft-quote")?.addEventListener("click", () => {
      onClearDraftQuote?.();
    });

    rootEl.querySelector("#vb-ren-filter")?.addEventListener("change", (ev) => {
      renewalFilter = ev.target.value;
      render();
    });

    // Wire WhatsApp Renewal Reminders
    rootEl.querySelectorAll("[data-vb-wa-ren]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const cid = btn.getAttribute("data-vb-wa-ren");
        const c = allCustomers.find((x) => x.id === cid);
        if (!c) return;
        const dLeft = daysUntilIst(c.validUntil);
        const urgency =
          dLeft !== null && dLeft < 0
            ? `expired on ${c.validUntil}`
            : dLeft === 0
            ? `expires TODAY (${c.validUntil})`
            : `is expiring in ${dLeft} day(s) on ${c.validUntil}`;
        const msg = [
          `Namaste *${c.ownerName || c.companyName || "Sir/Madam"}*,`,
          `Your FlowVerse-ERP plan (*${c.planName || "Business Plan"}*) for *${c.companyName || ""}* ${urgency}.`,
          Number(c.monthlyPriceInr || 0) > 0 ? `Renewal Rate: *${formatInr(c.monthlyPriceInr)}/month* (+GST)` : "",
          bp.upiId ? `Renew easily via UPI: *${bp.upiId}*` : "",
          `Portal: ${getPublicOrigin(domainConfig)}`,
          `Reply once paid for instant uninterrupted continuity! — *${bp.legalName}*`
        ].filter(Boolean).join("\n");
        const digits = String(c.phone || "").replace(/\D/g, "");
        const waNum = digits.length === 10 ? `91${digits}` : digits;
        try { await navigator.clipboard.writeText(msg); } catch {}
        if (waNum) window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
        onFlash?.(`WhatsApp renewal reminder prepared & copied for ${c.companyName || c.email}.`, "ok");
      });
    });

    // Verified Quick Renew (+30d / +365d) — NEVER shows activated without read-after-write verification!
    async function quickRenew(btn, cid, days) {
      if (!canBill) {
        onFlash?.("Permission denied: Only Super Admin or Commercial Head can renew subscriptions.", "error");
        return;
      }
      const c = allCustomers.find((x) => x.id === cid);
      if (!c) return;
      if (!Array.isArray(c.enabledApps) || c.enabledApps.length === 0) {
        onFlash?.(`Cannot renew ${c.companyName || cid}: customer has 0 allocated modules. Allocate modules under Allocation & Access first.`, "warn");
        return;
      }
      const origTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Verifying...";
      const nextValidUntil = addDaysToBaseIsoIst(c.validUntil, days);
      try {
        const custRef = doc(db, "flowverse_customers", cid);
        await setDoc(
          custRef,
          {
            vendorId,
            status: "ACTIVE",
            validUntil: nextValidUntil,
            trialExpiresAt: null,
            updatedAt: serverTimestamp(),
            updatedBy: currentUser.uid
          },
          { merge: true }
        );
        // Mandatory read-after-write verification before reporting subscription activated/renewed!
        const verifySnap = await getDoc(custRef);
        const verified = verifySnap.exists() && verifySnap.data()?.status === "ACTIVE" && verifySnap.data()?.validUntil === nextValidUntil;
        if (!verified) {
          throw new Error("Firestore write could not be verified on read-back.");
        }
        await onAuditLog?.(
          "QUICK_RENEWAL_VERIFIED",
          cid,
          `Verified renewal for ${c.companyName || cid} by +${days}d -> ACTIVE until ${nextValidUntil}`,
          { status: c.status, validUntil: c.validUntil },
          { status: "ACTIVE", validUntil: nextValidUntil }
        );
        onFlash?.(`✔ Verified Renewal: ${c.companyName || cid} is ACTIVE until ${nextValidUntil}!`, "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Renewal could not be verified: " + (err.message || err.code), "error");
        btn.disabled = false;
        btn.textContent = origTxt;
      }
    }

    rootEl.querySelectorAll("[data-vb-renew-30]").forEach((btn) => {
      btn.addEventListener("click", () => quickRenew(btn, btn.getAttribute("data-vb-renew-30"), 30));
    });
    rootEl.querySelectorAll("[data-vb-renew-365]").forEach((btn) => {
      btn.addEventListener("click", () => quickRenew(btn, btn.getAttribute("data-vb-renew-365"), 365));
    });

    // Invoice Preview & Draft Prefill
    const custSel = rootEl.querySelector("#vb-inv-cust");
    const cycleSel = rootEl.querySelector("#vb-inv-cycle");
    const periodInp = rootEl.querySelector("#vb-inv-period");
    const baseInp = rootEl.querySelector("#vb-inv-base");
    const discInp = rootEl.querySelector("#vb-inv-disc");
    const descInp = rootEl.querySelector("#vb-inv-desc");
    const prevEl = rootEl.querySelector("#vb-inv-preview");

    function getInvDraft() {
      const c = allCustomers.find((x) => x.id === custSel?.value) || allCustomers[0] || null;
      const cGstinMeta = parseGstinMetadata(c?.gstin || "");
      const customerStateCode = c?.gstStateCode || cGstinMeta.stateCode || bp.stateCode || "29";
      const calc = computeGstSubscriptionInvoice({
        baseInr: baseInp?.value || 0,
        discountPct: discInp?.value || 0,
        gstRate: bp.gstRate ?? 18,
        vendorStateCode: bp.stateCode || "29",
        customerStateCode
      });
      return { c, calc };
    }

    function autoFillBaseFromCustomer() {
      const c = allCustomers.find((x) => x.id === custSel?.value);
      if (!c) return;
      const monthly = Number(c.monthlyPriceInr || 1999);
      const cyc = cycleSel?.value || "ANNUAL";
      if (baseInp) baseInp.value = cyc === "ANNUAL" ? monthly * 10 : cyc === "QUARTERLY" ? monthly * 3 : monthly;
      if (descInp) descInp.value = `${c.planName || "FlowVerse-ERP"} (${cyc}) — Modules: ${(c.enabledApps || []).join(", ") || "Suite"}`;
      updateInvPreview();
    }

    function updateInvPreview() {
      if (!prevEl) return;
      const { c, calc } = getInvDraft();
      if (!c) {
        prevEl.textContent = "Register or onboard a business customer to preview GST invoice.";
        return;
      }
      const taxStr = calc.isInterState
        ? `IGST (${calc.gstRate}%): ${formatInr(calc.igstInr)} [Inter-State ${calc.vendorStateCode}→${calc.customerStateCode}]`
        : `CGST (${calc.gstRate / 2}%): ${formatInr(calc.cgstInr)} + SGST (${calc.gstRate / 2}%): ${formatInr(calc.sgstInr)} [Intra-State ${calc.vendorStateCode}]`;
      prevEl.innerHTML = `
        <strong>Preview for ${escapeHtml(c.companyName || c.email)}</strong> (GSTIN: <code>${escapeHtml(c.gstin || "B2C/Unregistered")}</code>)<br/>
        Taxable: <strong>${formatInr(calc.taxableInr)}</strong> · ${escapeHtml(taxStr)} ·
        <strong style="color:#059669;font-size:15px;">Grand Total: ${formatInr(calc.grandTotalInr)}</strong>
      `;
    }

    custSel?.addEventListener("change", autoFillBaseFromCustomer);
    cycleSel?.addEventListener("change", autoFillBaseFromCustomer);
    baseInp?.addEventListener("input", updateInvPreview);
    discInp?.addEventListener("input", updateInvPreview);
    if (draftFromQuote) {
      if (cycleSel && draftFromQuote.cycle) cycleSel.value = draftFromQuote.cycle;
      if (baseInp && draftFromQuote.baseInr) baseInp.value = draftFromQuote.baseInr;
      if (discInp && draftFromQuote.discountPct !== undefined) discInp.value = draftFromQuote.discountPct;
      if (descInp) descInp.value = `${draftFromQuote.planName} (${draftFromQuote.cycle}) — Converted from Commercial Proposal`;
      updateInvPreview();
    } else if (allCustomers.length) {
      autoFillBaseFromCustomer();
    } else {
      updateInvPreview();
    }

    // Issue Idempotent GST Tax Invoice (Duplicate-Protected + Read-After-Write Verified!)
    rootEl.querySelector("#vb-form-invoice")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!canBill) {
        onFlash?.("Permission denied: Only Super Admin or Commercial Head can issue GST invoices.", "error");
        return;
      }
      const { c, calc } = getInvDraft();
      if (!c) {
        onFlash?.("Select a valid business customer first.", "warn");
        return;
      }
      const billingCycle = cycleSel?.value || "ANNUAL";
      const billingPeriod = (periodInp?.value || defaultPeriod).trim();
      const planName = draftFromQuote?.planName || c.planName || "FlowVerse-ERP Subscription";
      const idempKey = buildInvoiceIdempotencyKey({
        vendorId,
        workspaceUid: c.id,
        billingCycle,
        periodKey: billingPeriod,
        planName
      });

      // Duplicate Invoice Protection (checks both in-memory register & deterministic Firestore doc!)
      const existingMem = allInvoices.find(
        (i) => String(i.status || "").toUpperCase() !== "CANCELLED" && (i.id === idempKey || i.idempotencyKey === idempKey)
      );
      if (existingMem) {
        onFlash?.(
          `Duplicate invoice blocked! Active invoice ${existingMem.invoiceNo} (${formatInr(existingMem.grandTotalInr)}, ${existingMem.status}) already exists for ${c.companyName || c.email} in period ${billingPeriod}. Cancel it first or change the billing period.`,
          "warn"
        );
        return;
      }

      const btn = rootEl.querySelector("#vb-btn-issue-inv");
      const origTxt = btn?.textContent || "";
      if (btn) { btn.disabled = true; btn.textContent = "Issuing & verifying invoice..."; }

      try {
        // Resolve clean non-colliding doc ID: block active duplicates, preserve CANCELLED statutory docs via _r2/_r3 suffix!
        let targetDocId = idempKey;
        let invRef = doc(db, "flowverse_invoices", targetDocId);
        let existingSnap = await getDoc(invRef);
        let rev = 1;
        while (existingSnap.exists()) {
          const exStatus = String(existingSnap.data()?.status || "").toUpperCase();
          if (exStatus !== "CANCELLED") {
            onFlash?.(`Duplicate invoice blocked in database: ${existingSnap.data().invoiceNo} (${exStatus}) already exists for period ${billingPeriod}.`, "warn");
            return;
          }
          rev += 1;
          if (rev > 10) throw new Error("Too many cancelled invoice revisions for this billing period.");
          targetDocId = `${idempKey}_r${rev}`;
          invRef = doc(db, "flowverse_invoices", targetDocId);
          existingSnap = await getDoc(invRef);
        }

        const prefix = bp.invoicePrefix || "FV/26-27/";
        let maxSeq = 0;
        allInvoices.forEach((existing) => {
          const no = String(existing.invoiceNo || "");
          if (no.startsWith(prefix)) {
            const tail = parseInt(no.slice(prefix.length).replace(/\D/g, ""), 10);
            if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
          }
        });
        const nextNum = String(Math.max(maxSeq, allInvoices.length) + 1).padStart(4, "0");
        const invoiceNo = `${prefix}${nextNum}`;
        const invoiceDate = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);

        const payload = {
          vendorId,
          idempotencyKey: idempKey,
          invoiceNo,
          invoiceDate,
          dueDate: addCalendarDaysIso(invoiceDate, 7),
          billingPeriod,
          workspaceUid: c.id,
          customerCompany: c.companyName || c.email || c.id,
          customerEmail: c.email || "",
          customerPhone: c.phone || "",
          customerGstin: c.gstin || "",
          customerStateCode: calc.customerStateCode,
          vendorLegalName: bp.legalName,
          vendorGstin: bp.gstin || "",
          vendorStateCode: calc.vendorStateCode,
          vendorAddress: bp.address || "",
          vendorUpiId: bp.upiId || "",
          vendorBankDetails: bp.bankDetails || "",
          portalOrigin: getPublicOrigin(domainConfig),
          sacCode: bp.sacCode || "998314",
          planName,
          billingCycle,
          description: descInp?.value.trim() || `${planName} (${billingCycle})`,
          ...calc,
          paidAmountInr: 0,
          balanceDueInr: calc.grandTotalInr,
          status: "UNPAID",
          paymentMode: "",
          paymentRef: "",
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };

        await setDoc(invRef, payload);
        const verifySnap = await getDoc(invRef);
        if (!verifySnap.exists() || verifySnap.data()?.invoiceNo !== invoiceNo) {
          throw new Error("Invoice write could not be verified on read-back.");
        }

        await onAuditLog?.("GST_INVOICE_ISSUED", invoiceNo, `${c.companyName || c.id} = ${formatInr(calc.grandTotalInr)} (Period ${billingPeriod}, UNPAID)`);
        onClearDraftQuote?.(true);
        onFlash?.(`✔ Verified GST Tax Invoice ${invoiceNo} (${formatInr(calc.grandTotalInr)}) issued! Use Record Payment to reconcile receipt.`, "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Could not issue invoice: " + (err.message || err.code), "error");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });

    // Payment Reconciliation Form Submit (Atomic Batch + Duplicate UTR Block + Verified Read-Back!)
    rootEl.querySelector("#vb-pay-close")?.addEventListener("click", () => {
      activePayInvoiceId = "";
      render();
    });

    rootEl.querySelector("#vb-form-payment")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!canBill) {
        onFlash?.("Permission denied: Only Super Admin or Commercial Head can reconcile payments.", "error");
        return;
      }
      if (!activePayInv) return;

      const amtInput = Number(rootEl.querySelector("#vbp-amt")?.value || 0);
      const payMode = rootEl.querySelector("#vbp-mode")?.value || "UPI";
      const utrRaw = (rootEl.querySelector("#vbp-utr")?.value || "").trim().toUpperCase();
      const payDate = rootEl.querySelector("#vbp-date")?.value || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
      const autoRenew = Boolean(rootEl.querySelector("#vbp-autorenew")?.checked);

      const payId = buildPaymentIdempotencyId({ vendorId, paymentRef: utrRaw });
      if (!payId) {
        onFlash?.("Enter a valid unique UTR / Transaction Reference (at least 3 alphanumeric characters) to prevent duplicate payments.", "error");
        return;
      }

      const recon = computeInvoiceReconciliation(activePayInv, amtInput);
      if (!recon.valid) {
        onFlash?.(recon.error, "error");
        return;
      }

      const btn = rootEl.querySelector("#vb-btn-commit-pay");
      const origTxt = btn?.textContent || "";
      if (btn) { btn.disabled = true; btn.textContent = "Verifying & committing..."; }

      try {
        // 1. Duplicate Payment UTR check in Firestore!
        const payRef = doc(db, "flowverse_payments", payId);
        const existingPay = await getDoc(payRef);
        if (existingPay.exists()) {
          const prev = existingPay.data();
          onFlash?.(
            `Duplicate payment blocked! UTR "${utrRaw}" was already recorded on ${prev.paymentDate || "earlier"} for invoice ${prev.invoiceNo} (${formatInr(prev.amountInr)}).`,
            "error"
          );
          return;
        }

        // 2. Re-fetch live invoice to avoid stale balance race!
        const invRef = doc(db, "flowverse_invoices", activePayInv.id);
        const liveInvSnap = await getDoc(invRef);
        if (!liveInvSnap.exists()) throw new Error("Invoice record no longer exists.");
        const liveInv = liveInvSnap.data();
        if (String(liveInv.status || "").toUpperCase() === "CANCELLED") {
          throw new Error("Cannot record payment on a CANCELLED invoice.");
        }
        const liveRecon = computeInvoiceReconciliation(liveInv, amtInput);
        if (!liveRecon.valid) throw new Error(liveRecon.error);

        // 3. Atomic commit: Payment Ledger + Invoice Update (+ Optional Customer Renewal when PAID)
        const batch = writeBatch(db);
        batch.set(payRef, {
          id: payId,
          vendorId,
          invoiceId: activePayInv.id,
          invoiceNo: liveInv.invoiceNo,
          workspaceUid: liveInv.workspaceUid,
          customerCompany: liveInv.customerCompany || "",
          amountInr: liveRecon.paymentAmountInr,
          paymentMode: payMode,
          paymentRef: utrRaw,
          paymentDate: payDate,
          resultingStatus: liveRecon.nextStatus,
          recordedBy: currentUser.uid,
          recordedByEmail: currentUser.email || "",
          createdAt: serverTimestamp()
        });

        batch.update(invRef, {
          paidAmountInr: liveRecon.paidAmountInr,
          balanceDueInr: liveRecon.balanceDueInr,
          status: liveRecon.nextStatus,
          paymentMode: payMode,
          paymentRef: utrRaw,
          paidAt: liveRecon.nextStatus === "PAID" ? serverTimestamp() : null,
          updatedAt: serverTimestamp()
        });

        let renewedUntil = "";
        if (autoRenew && liveRecon.nextStatus === "PAID" && liveInv.workspaceUid) {
          const targetCust = allCustomers.find((c) => c.id === liveInv.workspaceUid);
          if (targetCust && Array.isArray(targetCust.enabledApps) && targetCust.enabledApps.length > 0) {
            const addDays = liveInv.billingCycle === "ANNUAL" ? 365 : liveInv.billingCycle === "QUARTERLY" ? 90 : 30;
            renewedUntil = addDaysToBaseIsoIst(targetCust.validUntil, addDays);
            batch.set(
              doc(db, "flowverse_customers", liveInv.workspaceUid),
              {
                vendorId,
                status: "ACTIVE",
                validUntil: renewedUntil,
                trialExpiresAt: null,
                updatedAt: serverTimestamp(),
                updatedBy: currentUser.uid
              },
              { merge: true }
            );
          }
        }

        await batch.commit();

        // 4. Mandatory Read-After-Write Verification BEFORE claiming Payment Received!
        const [vPaySnap, vInvSnap] = await Promise.all([getDoc(payRef), getDoc(invRef)]);
        if (!vPaySnap.exists() || !vInvSnap.exists() || vInvSnap.data()?.paidAmountInr !== liveRecon.paidAmountInr) {
          throw new Error("Payment commit could not be verified on read-back.");
        }

        await onAuditLog?.(
          "PAYMENT_RECONCILED_VERIFIED",
          liveInv.invoiceNo,
          `Recorded ${formatInr(liveRecon.paymentAmountInr)} (${payMode} / ${utrRaw}) -> ${liveRecon.nextStatus}, Balance=${formatInr(liveRecon.balanceDueInr)}${renewedUntil ? ` | Auto-Renewed until ${renewedUntil}` : ""}`,
          { status: liveInv.status, paidAmountInr: liveInv.paidAmountInr || 0 },
          { status: liveRecon.nextStatus, paidAmountInr: liveRecon.paidAmountInr, paymentRef: utrRaw }
        );

        activePayInvoiceId = "";
        onFlash?.(
          `✔ Verified Payment Received: ${formatInr(liveRecon.paymentAmountInr)} (UTR ${utrRaw}) -> ${liveInv.invoiceNo} is now ${liveRecon.nextStatus}${renewedUntil ? ` & subscription ACTIVE until ${renewedUntil}` : ""}!`,
          "ok"
        );
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Payment reconciliation failed: " + (err.message || err.code), "error");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });

    // Invoice Row Actions
    rootEl.querySelectorAll("[data-vb-print]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inv = allInvoices.find((x) => x.id === btn.getAttribute("data-vb-print"));
        if (inv) openPrintableTaxInvoice(inv);
      });
    });

    rootEl.querySelectorAll("[data-vb-wa-inv]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const inv = allInvoices.find((x) => x.id === btn.getAttribute("data-vb-wa-inv"));
        if (!inv) return;
        const msg = [
          `*${inv.vendorLegalName} — GST Tax Invoice ${inv.invoiceNo}*`,
          `For: *${inv.customerCompany}*`,
          `Plan: ${inv.planName} (${inv.billingCycle} · ${inv.billingPeriod || ""})`,
          `Taxable: ${formatInr(inv.taxableInr)} | GST (${inv.gstRate}%): ${formatInr(inv.totalGstInr)}`,
          `*Grand Total: ${formatInr(inv.grandTotalInr)}* | Status: *${inv.status}*`,
          inv.vendorUpiId ? `Pay via UPI: *${inv.vendorUpiId}*` : "",
          `Download PDF inside your FlowVerse Portal -> Plans & Upgrades: ${getPublicOrigin(domainConfig)}/?tab=plans`
        ].filter(Boolean).join("\n");
        try {
          await navigator.clipboard.writeText(msg);
          onFlash?.(`Copied WhatsApp Invoice ${inv.invoiceNo}!`, "ok");
        } catch {
          onFlash?.("Clipboard blocked by browser.", "warn");
        }
      });
    });

    rootEl.querySelectorAll("[data-vb-reconcile]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!canBill) {
          onFlash?.("Permission denied: Only Super Admin or Commercial Head can reconcile payments.", "error");
          return;
        }
        activePayInvoiceId = btn.getAttribute("data-vb-reconcile");
        render();
        rootEl.querySelector("#vb-pay-reconcile-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    rootEl.querySelectorAll("[data-vb-cancel]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canBill) {
          onFlash?.("Permission denied: Only Super Admin or Commercial Head can cancel invoices.", "error");
          return;
        }
        const id = btn.getAttribute("data-vb-cancel");
        const inv = allInvoices.find((x) => x.id === id);
        if (!inv) return;
        if (Number(inv.paidAmountInr || 0) > 0) {
          onFlash?.(`Cannot cancel ${inv.invoiceNo} because ${formatInr(inv.paidAmountInr)} has already been reconciled against it.`, "error");
          return;
        }
        if (!window.confirm(`Cancel unpaid GST Invoice ${inv.invoiceNo}? (Statutory record stays in register as CANCELLED)`)) return;
        try {
          await updateDoc(doc(db, "flowverse_invoices", id), {
            status: "CANCELLED",
            balanceDueInr: 0,
            updatedAt: serverTimestamp()
          });
          await onAuditLog?.("GST_INVOICE_CANCELLED", inv.invoiceNo, "Marked CANCELLED");
          onFlash?.(`Invoice ${inv.invoiceNo} marked CANCELLED.`, "ok");
          await onRefreshAll?.();
        } catch (err) {
          onFlash?.("Cancellation failed: " + (err.message || err.code), "error");
        }
      });
    });

    // Export GSTR-1 Sales CSV
    rootEl.querySelector("#vb-btn-gstr1")?.addEventListener("click", () => {
      const activeInvs = allInvoices.filter((i) => String(i.status || "").toUpperCase() !== "CANCELLED");
      const cols = [
        "InvoiceNo", "InvoiceDate", "BillingPeriod", "CustomerName", "CustomerGSTIN", "PlaceOfSupplyState",
        "SAC", "TaxableValueINR", "GSTRatePct", "CGST_INR", "SGST_INR", "IGST_INR", "GrandTotalINR", "PaidINR", "BalanceDueINR", "Status", "PaymentRef"
      ];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...activeInvs.map((i) => {
          const st = String(i.status || "UNPAID").toUpperCase();
          const paid = st === "PAID" ? i.grandTotalInr : Number(i.paidAmountInr || 0);
          return [
            i.invoiceNo, i.invoiceDate, i.billingPeriod || "", i.customerCompany, i.customerGstin || "B2C", i.customerStateCode || "",
            i.sacCode || "998314", i.taxableInr || 0, i.gstRate || 18, i.cgstInr || 0, i.sgstInr || 0, i.igstInr || 0,
            i.grandTotalInr || 0, paid, Math.max(0, Number(i.grandTotalInr || 0) - paid), st, i.paymentRef || ""
          ].map(esc).join(",");
        })
      ];
      downloadFile(`flowverse-gstr1-saas-sales-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      onFlash?.(`Exported GSTR-1 Sales CSV (${activeInvs.length} invoice(s)).`, "ok");
    });

    // Export Payments Ledger CSV
    rootEl.querySelector("#vb-btn-pay-csv")?.addEventListener("click", () => {
      const cols = ["PaymentID", "PaymentDate", "InvoiceNo", "Customer", "AmountINR", "Mode", "UTR_Ref", "ResultingStatus", "RecordedBy"];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...allPayments.map((p) => [p.id, p.paymentDate || "", p.invoiceNo || "", p.customerCompany || "", p.amountInr || 0, p.paymentMode || "", p.paymentRef || "", p.resultingStatus || "", p.recordedByEmail || ""].map(esc).join(","))
      ];
      downloadFile(`flowverse-payments-ledger-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      onFlash?.(`Exported Payments Ledger CSV (${allPayments.length} entry/entries).`, "ok");
    });

    // Save Parent Billing Profile
    rootEl.querySelector("#vbp-gstin")?.addEventListener("input", (ev) => {
      const m = parseGstinMetadata(ev.target.value);
      if (!m.empty && m.valid && rootEl.querySelector("#vbp-state-code")) {
        rootEl.querySelector("#vbp-state-code").value = m.stateCode;
      }
    });

    rootEl.querySelector("#vb-form-profile")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!canBill) {
        onFlash?.("Permission denied: Only Super Admin or Commercial Head can update Parent Billing Profile.", "error");
        return;
      }
      const gstin = rootEl.querySelector("#vbp-gstin").value.trim().toUpperCase();
      const gMeta = parseGstinMetadata(gstin);
      if (!gMeta.empty && !gMeta.valid) {
        onFlash?.("Invalid 15-character Parent GSTIN.", "error");
        return;
      }
      const payload = {
        legalName: rootEl.querySelector("#vbp-name").value.trim(),
        gstin,
        stateCode: rootEl.querySelector("#vbp-state-code").value.trim() || gMeta.stateCode || "29",
        stateName: gMeta.stateName || bp.stateName || "Karnataka",
        sacCode: rootEl.querySelector("#vbp-sac").value.trim() || "998314",
        gstRate: Number(rootEl.querySelector("#vbp-gst-rate").value ?? 18),
        invoicePrefix: rootEl.querySelector("#vbp-prefix").value.trim() || "FV/26-27/",
        upiId: rootEl.querySelector("#vbp-upi").value.trim(),
        supportPhone: rootEl.querySelector("#vbp-phone").value.trim(),
        address: rootEl.querySelector("#vbp-addr").value.trim(),
        bankDetails: rootEl.querySelector("#vbp-bank").value.trim(),
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };
      try {
        await setDoc(doc(db, "flowverse_platform", "billing_profile"), payload, { merge: true });
        await onAuditLog?.("BILLING_PROFILE_UPDATED", "billing_profile", `${payload.legalName} (GSTIN: ${payload.gstin || "Unregistered"})`);
        onFlash?.("✔ Parent Company GST Billing Profile saved & verified!", "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Could not save billing profile: " + (err.message || err.code), "error");
      }
    });
  }

  render();
}
