// FlowVerse Commercial GST Subscription Invoicing & Renewal Automation Engine (v16.0.0)
// Powers `/vendor/` -> 🧾 Billing & Renewals tab:
//   1. Automated 15 / 7 / 1-Day Renewal Radar + 1-Tap WhatsApp Reminders + Quick Renew (+30d / +365d)
//   2. Parent Company GST Billing Profile (`flowverse_platform/billing_profile`)
//   3. Immutable GST Subscription Tax Invoice Generator (`flowverse_invoices`, SAC 998314, CGST+SGST vs IGST)
//   4. Print / Save Tax Invoice PDF, WhatsApp Invoice Share & GSTR-1 B2B Sales CSV Export
import {
  doc,
  setDoc,
  addDoc,
  updateDoc,
  collection,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  DEFAULT_VENDOR_BILLING_PROFILE,
  escapeHtml,
  formatInr,
  daysUntilIst,
  addDaysToBaseIsoIst,
  parseGstinMetadata,
  computeGstSubscriptionInvoice,
  formatTimestamp,
  getPublicOrigin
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
        <h2 style="margin:0 0 4px;">${escapeHtml(inv.vendorLegalName || "FlowVerse ERP Solutions")}</h2>
        <div class="muted">${escapeHtml(inv.vendorAddress || "")}</div>
        <div class="muted">GSTIN: <strong>${escapeHtml(inv.vendorGstin || "Unregistered")}</strong> · State Code: ${escapeHtml(inv.vendorStateCode || "29")}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:800;">TAX INVOICE</div>
        <div class="muted">Invoice No: <strong>${escapeHtml(inv.invoiceNo || "")}</strong></div>
        <div class="muted">Date: <strong>${escapeHtml(inv.invoiceDate || "")}</strong> · Status: <strong>${escapeHtml(inv.status || "UNPAID")}</strong></div>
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
          <td><strong>${escapeHtml(inv.planName || "FlowVerse ERP Subscription")}</strong><br/><span class="muted">${escapeHtml(inv.description || "")}</span></td>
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
      </tbody>
    </table>

    <div class="muted" style="border-top:1px dashed #cbd5e1;padding-top:10px;margin-top:14px;">
      ${inv.vendorUpiId ? `<div><strong>Pay via UPI:</strong> ${escapeHtml(inv.vendorUpiId)}</div>` : ""}
      ${inv.vendorBankDetails ? `<div><strong>Bank Details:</strong> ${escapeHtml(inv.vendorBankDetails)}</div>` : ""}
      ${inv.paymentRef ? `<div><strong>Payment Recorded:</strong> ${escapeHtml(inv.paymentMode || "UPI")} · Ref/UTR: ${escapeHtml(inv.paymentRef)}</div>` : ""}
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
    canEditPlans,
    allCustomers,
    allInvoices,
    billingProfile,
    domainConfig,
    onFlash,
    onAuditLog,
    onRefreshAll
  } = ctx;

  const bp = { ...DEFAULT_VENDOR_BILLING_PROFILE, ...(billingProfile || {}) };
  let renewalFilter = "ALL_DUE"; // ALL_DUE | EXPIRED | URGENT_1D | DUE_7D | UPCOMING_15D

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
    const unpaidInr = allInvoices
      .filter((i) => String(i.status || "").toUpperCase() === "UNPAID")
      .reduce((s, i) => s + Number(i.grandTotalInr || 0), 0);
    const paidInr = allInvoices
      .filter((i) => String(i.status || "").toUpperCase() === "PAID")
      .reduce((s, i) => s + Number(i.grandTotalInr || 0), 0);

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

    rootEl.innerHTML = `
      <!-- KPI Strip -->
      <div class="kpi-grid">
        <div class="kpi-box accent"><strong>${formatInr(paidInr)}</strong><span>Collected (Paid GST)</span></div>
        <div class="kpi-box"><strong>${formatInr(unpaidInr)}</strong><span>Unpaid Invoices</span></div>
        <div class="kpi-box"><strong>${b.expired.length}</strong><span>Expired Now</span></div>
        <div class="kpi-box"><strong>${b.urgent1d.length}</strong><span>Urgent (≤ 1 Day)</span></div>
        <div class="kpi-box"><strong>${b.due7d.length}</strong><span>Due Soon (2–7d)</span></div>
        <div class="kpi-box"><strong>${b.upcoming15d.length}</strong><span>Upcoming (8–15d)</span></div>
      </div>

      <!-- 1. Automated 15 / 7 / 1-Day Renewal Radar -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🔔 Automated 15 / 7 / 1-Day Renewal Radar &amp; WhatsApp Reminders</h3>
            <p class="small-muted" style="margin:4px 0 0;">Send polite 1-tap WhatsApp renewal reminders with your UPI ID or extend validity instantly.</p>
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
                    const pillCls = dLeft < 0 ? "badge-suspended" : dLeft <= 1 ? "badge-suspended" : dLeft <= 7 ? "badge-trial" : "badge-pending";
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

      <!-- 2. GST Subscription Tax Invoice Generator -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🧾 Generate GST Subscription Tax Invoice (SAC ${escapeHtml(bp.sacCode)})</h3>
            <p class="small-muted" style="margin:4px 0 0;">Auto-computes CGST+SGST (intra-state) vs IGST (inter-state) from your Vendor GSTIN and Customer GSTIN. Visible to customers in their portal.</p>
          </div>
          <button type="button" id="vb-btn-gstr1" class="btn btn-dark btn-sm">⬇ Export GSTR-1 Sales CSV</button>
        </div>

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
              <label for="vb-inv-base">Base Subscription (₹)</label>
              <input id="vb-inv-base" type="number" min="1" required value="19990" />
            </div>
            <div class="field">
              <label for="vb-inv-disc">Promo Discount (%)</label>
              <input id="vb-inv-disc" type="number" min="0" max="80" value="0" />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="vb-inv-desc">Invoice Line Description</label>
              <input id="vb-inv-desc" type="text" placeholder="e.g., FlowVerse ERP Annual Subscription (Modules: Distribution + Retail)" />
            </div>
            <div class="field">
              <label for="vb-inv-status">Initial Payment Status</label>
              <select id="vb-inv-status">
                <option value="UNPAID">UNPAID (Send Payment Link)</option>
                <option value="PAID">PAID (Receipt Already Received)</option>
              </select>
            </div>
          </div>
          <div id="vb-inv-preview" class="quote-preview" style="margin-bottom:12px;font-size:13px;"></div>
          <button type="submit" class="btn btn-primary btn-sm" ${!allCustomers.length ? "disabled" : ""}>🧾 Issue GST Tax Invoice</button>
        </form>
      </div>

      <!-- 3. Issued GST Invoices Register -->
      <div class="panel">
        <div class="panel-head">
          <h3>Issued FlowVerse GST Invoices (${allInvoices.length})</h3>
          <span class="small-muted">Immutable GST register — invoices can be marked Paid or Cancelled, never deleted.</span>
        </div>
        <div id="vb-inv-list" class="stack">
          ${
            allInvoices.length
              ? allInvoices
                  .slice(0, 40)
                  .map((inv) => {
                    const st = String(inv.status || "UNPAID").toUpperCase();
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
                            Date: ${escapeHtml(inv.invoiceDate)} · Taxable: ${formatInr(inv.taxableInr)} · ${escapeHtml(taxTxt)} · <strong>Total: ${formatInr(inv.grandTotalInr)}</strong>
                            ${inv.paymentRef ? ` · Ref: <code>${escapeHtml(inv.paymentRef)}</code>` : ""}
                          </div>
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-outline btn-sm" data-vb-print="${escapeHtml(inv.id)}">🖨️ Print PDF</button>
                          <button type="button" class="btn btn-outline btn-sm" data-vb-wa-inv="${escapeHtml(inv.id)}">💬 Copy WA</button>
                          ${
                            st === "UNPAID"
                              ? `<button type="button" class="btn btn-success btn-sm" data-vb-mark-paid="${escapeHtml(inv.id)}">✔ Mark Paid</button>
                                 <button type="button" class="btn btn-danger btn-sm" data-vb-cancel="${escapeHtml(inv.id)}">Cancel</button>`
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

      <!-- 4. Parent Company GST Billing Profile -->
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>🏢 Parent Company GST Billing Profile (Printed on All Invoices)</h3>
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

    // Wire Renewal Filter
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
          `Your FlowVerse ERP plan (*${c.planName || "Business Plan"}*) for *${c.companyName || ""}* ${urgency}.`,
          Number(c.monthlyPriceInr || 0) > 0 ? `Renewal Rate: *${formatInr(c.monthlyPriceInr)}/month* (+GST)` : "",
          bp.upiId ? `Renew easily via UPI: *${bp.upiId}*` : "",
          `Portal: ${getPublicOrigin(domainConfig)}`,
          `Reply once paid for instant uninterrupted continuity! — *${bp.legalName}*`
        ]
          .filter(Boolean)
          .join("\n");
        const digits = String(c.phone || "").replace(/\D/g, "");
        const waNum = digits.length === 10 ? `91${digits}` : digits;
        try {
          await navigator.clipboard.writeText(msg);
        } catch {}
        if (waNum) {
          window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
        }
        onFlash?.(`WhatsApp renewal reminder prepared & copied for ${c.companyName || c.email}.`, "ok");
      });
    });

    // Wire Quick Renew (+30d / +365d)
    async function quickRenew(cid, days) {
      const c = allCustomers.find((x) => x.id === cid);
      if (!c) return;
      const nextValidUntil = addDaysToBaseIsoIst(c.validUntil, days);
      try {
        await setDoc(
          doc(db, "flowverse_customers", cid),
          {
            status: "ACTIVE",
            validUntil: nextValidUntil,
            trialExpiresAt: null,
            updatedAt: serverTimestamp(),
            updatedBy: currentUser.uid
          },
          { merge: true }
        );
        await onAuditLog?.("QUICK_RENEWAL_APPLIED", cid, `Renewed ${c.companyName || cid} by +${days}d -> validUntil=${nextValidUntil}`);
        onFlash?.(`Renewed ${c.companyName || cid} until ${nextValidUntil}!`, "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Renewal failed: " + (err.message || err.code), "error");
      }
    }

    rootEl.querySelectorAll("[data-vb-renew-30]").forEach((btn) => {
      btn.addEventListener("click", () => quickRenew(btn.getAttribute("data-vb-renew-30"), 30));
    });
    rootEl.querySelectorAll("[data-vb-renew-365]").forEach((btn) => {
      btn.addEventListener("click", () => quickRenew(btn.getAttribute("data-vb-renew-365"), 365));
    });

    // Wire GST Invoice Live Preview & Prefill
    const custSel = rootEl.querySelector("#vb-inv-cust");
    const cycleSel = rootEl.querySelector("#vb-inv-cycle");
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
      if (descInp) {
        descInp.value = `${c.planName || "FlowVerse ERP"} (${cyc}) — Modules: ${(c.enabledApps || []).join(", ") || "Suite"}`;
      }
      updateInvPreview();
    }

    function updateInvPreview() {
      if (!prevEl) return;
      const { c, calc } = getInvDraft();
      if (!c) {
        prevEl.textContent = "Register or select a business customer to preview GST invoice.";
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
    if (allCustomers.length) autoFillBaseFromCustomer();
    else updateInvPreview();

    // Submit GST Tax Invoice
    rootEl.querySelector("#vb-form-invoice")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!canEditPlans()) {
        onFlash?.("Only Super Admin or Commercial Head can issue GST invoices.", "error");
        return;
      }
      const { c, calc } = getInvDraft();
      if (!c) return;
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
      const status = rootEl.querySelector("#vb-inv-status")?.value || "UNPAID";

      const payload = {
        invoiceNo,
        invoiceDate,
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
        planName: c.planName || "FlowVerse ERP Subscription",
        billingCycle: cycleSel?.value || "ANNUAL",
        description: descInp?.value.trim() || "FlowVerse ERP Subscription",
        ...calc,
        status,
        paymentMode: status === "PAID" ? "UPI" : "",
        paymentRef: "",
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      try {
        await addDoc(collection(db, "flowverse_invoices"), payload);
        await onAuditLog?.("GST_INVOICE_ISSUED", invoiceNo, `${c.companyName || c.id} = ${formatInr(calc.grandTotalInr)} (${status})`);
        onFlash?.(`Issued GST Tax Invoice ${invoiceNo} (${formatInr(calc.grandTotalInr)})! Customer can now view it in their portal.`, "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Could not issue invoice: " + (err.message || err.code), "error");
      }
    });

    // Invoice Row Actions: Print, Copy WA, Mark Paid, Cancel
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
          `Plan: ${inv.planName} (${inv.billingCycle})`,
          `Taxable: ${formatInr(inv.taxableInr)} | GST (${inv.gstRate}%): ${formatInr(inv.totalGstInr)}`,
          `*Total Payable: ${formatInr(inv.grandTotalInr)}* (${inv.status})`,
          inv.vendorUpiId ? `Pay via UPI: *${inv.vendorUpiId}*` : "",
          `Download PDF inside your FlowVerse Portal -> Plans & Upgrades: ${getPublicOrigin(domainConfig)}/?tab=plans`
        ]
          .filter(Boolean)
          .join("\n");
        try {
          await navigator.clipboard.writeText(msg);
          onFlash?.(`Copied WhatsApp Invoice ${inv.invoiceNo}!`, "ok");
        } catch {
          onFlash?.("Clipboard blocked by browser.", "warn");
        }
      });
    });

    rootEl.querySelectorAll("[data-vb-mark-paid]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canEditPlans()) {
          onFlash?.("Only Super Admin or Commercial Head can mark invoices Paid.", "error");
          return;
        }
        const id = btn.getAttribute("data-vb-mark-paid");
        const inv = allInvoices.find((x) => x.id === id);
        if (!inv) return;
        const ref = window.prompt("Enter Payment Mode & UTR/Reference (e.g., UPI 435612349876):", "UPI") ?? "";
        try {
          await updateDoc(doc(db, "flowverse_invoices", id), {
            status: "PAID",
            paymentMode: "UPI/BANK",
            paymentRef: ref.trim() || "RECORDED",
            paidAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          await onAuditLog?.("GST_INVOICE_PAID", inv.invoiceNo, `Marked PAID (${formatInr(inv.grandTotalInr)}) ref=${ref.trim()}`);
          onFlash?.(`Invoice ${inv.invoiceNo} marked PAID!`, "ok");
          await onRefreshAll?.();
        } catch (err) {
          onFlash?.("Failed: " + err.message, "error");
        }
      });
    });

    rootEl.querySelectorAll("[data-vb-cancel]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canEditPlans()) {
          onFlash?.("Only Super Admin or Commercial Head can cancel invoices.", "error");
          return;
        }
        const id = btn.getAttribute("data-vb-cancel");
        const inv = allInvoices.find((x) => x.id === id);
        if (!inv || !window.confirm(`Cancel GST Invoice ${inv.invoiceNo}? (Statutory record stays in register as CANCELLED)`)) return;
        try {
          await updateDoc(doc(db, "flowverse_invoices", id), {
            status: "CANCELLED",
            updatedAt: serverTimestamp()
          });
          await onAuditLog?.("GST_INVOICE_CANCELLED", inv.invoiceNo, "Marked CANCELLED");
          onFlash?.(`Invoice ${inv.invoiceNo} marked CANCELLED.`, "ok");
          await onRefreshAll?.();
        } catch (err) {
          onFlash?.("Failed: " + err.message, "error");
        }
      });
    });

    // Export GSTR-1 B2B Sales CSV
    rootEl.querySelector("#vb-btn-gstr1")?.addEventListener("click", () => {
      const activeInvs = allInvoices.filter((i) => String(i.status || "").toUpperCase() !== "CANCELLED");
      const cols = [
        "InvoiceNo", "InvoiceDate", "CustomerName", "CustomerGSTIN", "PlaceOfSupplyState",
        "SAC", "TaxableValueINR", "GSTRatePct", "CGST_INR", "SGST_INR", "IGST_INR", "GrandTotalINR", "Status", "PaymentRef"
      ];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...activeInvs.map((i) =>
          [
            i.invoiceNo, i.invoiceDate, i.customerCompany, i.customerGstin || "B2C", i.customerStateCode || "",
            i.sacCode || "998314", i.taxableInr || 0, i.gstRate || 18, i.cgstInr || 0, i.sgstInr || 0, i.igstInr || 0,
            i.grandTotalInr || 0, i.status || "UNPAID", i.paymentRef || ""
          ]
            .map(esc)
            .join(",")
        )
      ];
      downloadFile(`flowverse-gstr1-saas-sales-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      onFlash?.(`Exported GSTR-1 Sales CSV (${activeInvs.length} invoice(s)).`, "ok");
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
      if (!canEditPlans()) {
        onFlash?.("Only Super Admin or Commercial Head can update Parent Billing Profile.", "error");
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
        onFlash?.("Parent Company GST Billing Profile saved!", "ok");
        await onRefreshAll?.();
      } catch (err) {
        onFlash?.("Could not save billing profile: " + (err.message || err.code), "error");
      }
    });
  }

  render();
}
