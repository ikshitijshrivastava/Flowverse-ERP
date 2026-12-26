// FlowVerse 1-Tap Practice & Training Sandbox (v14.0.0)
// STRICT ISOLATION: Uses ONLY localStorage key `fv_practice_sandbox_v14` — ZERO Firestore writes!
// Lets any MSME owner, cashier, billing operator, or prospect practice GST Billing,
// Payment/Khata Receipts, Low-Stock Reorders, and Enterprise Governance safely in < 2 minutes.
import { escapeHtml, formatInr } from "/firebase-config.js";

const SANDBOX_STORAGE_KEY = "fv_practice_sandbox_v14";

function buildDefaultSandboxState() {
  return {
    business: {
      name: "Shree Balaji Traders (SAMPLE)",
      gstin: "29AABCB1234F1Z5",
      stateCode: "29",
      stateName: "Karnataka",
      upiId: "balajitraders@upi"
    },
    governance: {
      approvalThresholdInr: 25000,
      periodLockDate: "2026-03-31"
    },
    parties: [
      { id: "p1", name: "Sri Lakshmi Kirana Store", phone: "9845011122", stateCode: "29", city: "Bengaluru", balanceInr: 14500 },
      { id: "p2", name: "Deccan Infra Builders", phone: "9880022233", stateCode: "27", city: "Pune (Inter-State)", balanceInr: 42000 },
      { id: "p3", name: "Annapurna Family Restaurant", phone: "9740033344", stateCode: "29", city: "Mysuru", balanceInr: 6800 }
    ],
    items: [
      { id: "i1", name: "Fortune Sunflower Oil 1L", hsn: "1512", rate: 145, gst: 5, stock: 48, minStock: 15, unit: "Pcs" },
      { id: "i2", name: "Tata Salt 1kg Pack", hsn: "2501", rate: 28, gst: 0, stock: 9, minStock: 20, unit: "Pcs" },
      { id: "i3", name: "OPC 53 Grade Cement 50kg", hsn: "2523", rate: 390, gst: 28, stock: 120, minStock: 40, unit: "Bags" },
      { id: "i4", name: "Premium Basmati Rice 25kg", hsn: "1006", rate: 2450, gst: 5, stock: 6, minStock: 10, unit: "Bags" }
    ],
    bills: [],
    receipts: [],
    auditEvents: [
      { ts: "Sample Init", action: "SANDBOX_LOADED", detail: "Loaded 3 sample Indian MSME parties & 4 GST SKUs. Live books are 100% isolated." }
    ]
  };
}

function loadSandboxState() {
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.parties) && Array.isArray(parsed.items)) return parsed;
    }
  } catch {
    // ignore corrupted local storage
  }
  return buildDefaultSandboxState();
}

function saveSandboxState(st) {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore quota errors
  }
}

export function computeSampleGstInvoice({ party, item, qty, discountPct, businessStateCode }) {
  const safeQty = Math.max(1, Number(qty || 1));
  const safeDisc = Math.min(50, Math.max(0, Number(discountPct || 0)));
  const gross = Math.round(Number(item.rate || 0) * safeQty);
  const discAmt = Math.round((gross * safeDisc) / 100);
  const taxable = Math.max(0, gross - discAmt);
  const gstRate = Number(item.gst || 0);
  const totalTax = Math.round((taxable * gstRate) / 100);
  const isInterState = String(party.stateCode || "29") !== String(businessStateCode || "29");
  const cgst = isInterState ? 0 : Math.floor(totalTax / 2);
  const sgst = isInterState ? 0 : totalTax - cgst;
  const igst = isInterState ? totalTax : 0;
  const grandTotal = taxable + totalTax;
  return { safeQty, safeDisc, gross, discAmt, taxable, gstRate, totalTax, isInterState, cgst, sgst, igst, grandTotal };
}

export function mountPracticeSandbox(rootEl, { onFlash, onExit, companyName, upiId, governance }) {
  if (!rootEl) return;
  let state = loadSandboxState();
  if (companyName) state.business.name = `${companyName} (PRACTICE)`;
  if (upiId) state.business.upiId = upiId;
  if (governance && Number(governance.approvalThresholdInr) > 0) {
    state.governance.approvalThresholdInr = Number(governance.approvalThresholdInr);
  }
  if (governance && governance.periodLockDate) {
    state.governance.periodLockDate = governance.periodLockDate;
  }

  let activeSim = "bill"; // bill | khata | stock | gov

  function addSandboxAudit(action, detail) {
    state.auditEvents.unshift({
      ts: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      action,
      detail
    });
    state.auditEvents = state.auditEvents.slice(0, 20);
    saveSandboxState(state);
  }

  function render() {
    const lowStockCount = state.items.filter((i) => i.stock <= i.minStock).length;
    const totalDue = state.parties.reduce((s, p) => s + Number(p.balanceInr || 0), 0);

    rootEl.innerHTML = `
      <div class="sandbox-banner">
        <div>
          <strong>🧪 PRACTICE SANDBOX MODE — SAMPLE DATA ONLY</strong>
          <div style="font-size:12px;opacity:0.95;margin-top:2px;">
            Try billing, khata receipts, stock reorders &amp; Enterprise locks freely. <strong>Your live business books are 100% untouched.</strong>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="sbx-btn-reset" class="btn btn-outline btn-sm">🔄 Reset Sample Data</button>
          <button type="button" id="sbx-btn-exit" class="btn btn-dark btn-sm">✕ Exit Sandbox</button>
        </div>
      </div>

      <div class="sandbox-kpi-row">
        <div class="sandbox-kpi"><strong>${state.bills.length}</strong><span>Practice Bills</span></div>
        <div class="sandbox-kpi"><strong>${formatInr(totalDue)}</strong><span>Sample Party Due</span></div>
        <div class="sandbox-kpi"><strong>${lowStockCount}</strong><span>Low Stock Alerts</span></div>
        <div class="sandbox-kpi"><strong>${state.auditEvents.length}</strong><span>Practice Audit Logs</span></div>
      </div>

      <div class="nav-tabs" style="margin-bottom:14px;">
        <button type="button" class="nav-tab ${activeSim === "bill" ? "active" : ""}" data-sbx-tab="bill">🧾 1. Practice GST Bill</button>
        <button type="button" class="nav-tab ${activeSim === "khata" ? "active" : ""}" data-sbx-tab="khata">💰 2. Payment &amp; Khata</button>
        <button type="button" class="nav-tab ${activeSim === "stock" ? "active" : ""}" data-sbx-tab="stock">📦 3. Stock &amp; Reorder</button>
        <button type="button" class="nav-tab ${activeSim === "gov" ? "active" : ""}" data-sbx-tab="gov">🛡️ 4. Enterprise Locks</button>
      </div>

      <div id="sbx-stage"></div>
    `;

    rootEl.querySelector("#sbx-btn-reset")?.addEventListener("click", () => {
      state = buildDefaultSandboxState();
      saveSandboxState(state);
      onFlash?.("Practice sandbox reset to fresh sample Indian MSME data.", "ok");
      render();
    });

    rootEl.querySelector("#sbx-btn-exit")?.addEventListener("click", () => {
      onExit?.();
    });

    rootEl.querySelectorAll("[data-sbx-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSim = btn.getAttribute("data-sbx-tab");
        render();
      });
    });

    const stage = rootEl.querySelector("#sbx-stage");
    if (activeSim === "bill") renderBillSim(stage);
    else if (activeSim === "khata") renderKhataSim(stage);
    else if (activeSim === "stock") renderStockSim(stage);
    else renderGovSim(stage);
  }

  function renderBillSim(stage) {
    const partyOpts = state.parties
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.city)} · State ${escapeHtml(p.stateCode)})</option>`)
      .join("");
    const itemOpts = state.items
      .map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.name)} — ${formatInr(i.rate)} (${i.gst}% GST · Stock: ${i.stock})</option>`)
      .join("");

    stage.innerHTML = `
      <div class="panel" style="margin-bottom:12px;">
        <h3 style="margin:0 0 6px;">🧾 Practice GST Bill (Auto CGST/SGST vs IGST)</h3>
        <p class="small-muted" style="margin:0 0 12px;">Pick Pune (State 27) to see automatic IGST, or Bengaluru/Mysuru (State 29) for CGST + SGST.</p>
        <form id="sbx-form-bill">
          <div class="field-grid">
            <div class="field"><label>Customer Party</label><select id="sbx-bill-party">${partyOpts}</select></div>
            <div class="field"><label>Product / SKU</label><select id="sbx-bill-item">${itemOpts}</select></div>
            <div class="field"><label>Quantity</label><input id="sbx-bill-qty" type="number" min="1" value="5" required /></div>
            <div class="field"><label>Discount (%)</label><input id="sbx-bill-disc" type="number" min="0" max="50" value="0" /></div>
          </div>
          <div id="sbx-bill-preview" class="audit-diff" style="margin:0 0 12px;font-size:12px;"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary btn-sm">✔ Create Sample GST Bill</button>
            <button type="button" id="sbx-btn-copy-bill" class="btn btn-outline btn-sm">📋 Copy WhatsApp Bill</button>
          </div>
        </form>
      </div>
      <div class="panel">
        <h4 style="margin:0 0 8px;">Recent Practice Bills (${state.bills.length})</h4>
        <div class="list-stack">
          ${
            state.bills.length
              ? state.bills
                  .slice(0, 6)
                  .map(
                    (b) => `
                <div class="item-card">
                  <div>
                    <strong>${escapeHtml(b.invNo)} · ${escapeHtml(b.partyName)}</strong>
                    <div class="small-muted">${escapeHtml(b.itemName)} × ${b.qty} · ${b.isInterState ? `IGST ${formatInr(b.igst)}` : `CGST ${formatInr(b.cgst)} + SGST ${formatInr(b.sgst)}`}</div>
                  </div>
                  <strong style="color:#059669;">${formatInr(b.grandTotal)}</strong>
                </div>`
                  )
                  .join("")
              : '<p class="small-muted">Create your first practice bill above — takes 10 seconds!</p>'
          }
        </div>
      </div>
    `;

    function getCurrentCalc() {
      const party = state.parties.find((p) => p.id === stage.querySelector("#sbx-bill-party").value) || state.parties[0];
      const item = state.items.find((i) => i.id === stage.querySelector("#sbx-bill-item").value) || state.items[0];
      const qty = stage.querySelector("#sbx-bill-qty").value;
      const disc = stage.querySelector("#sbx-bill-disc").value;
      return { party, item, calc: computeSampleGstInvoice({ party, item, qty, discountPct: disc, businessStateCode: state.business.stateCode }) };
    }

    function updatePreview() {
      const { party, item, calc } = getCurrentCalc();
      const taxLine = calc.isInterState
        ? `IGST (${calc.gstRate}%): ${formatInr(calc.igst)} [Inter-State]`
        : `CGST (${calc.gstRate / 2}%): ${formatInr(calc.cgst)} + SGST (${calc.gstRate / 2}%): ${formatInr(calc.sgst)} [Intra-State]`;
      const govFlag = calc.grandTotal > state.governance.approvalThresholdInr
        ? ` · 🟣 Above Enterprise Approval Limit (${formatInr(state.governance.approvalThresholdInr)})`
        : "";
      stage.querySelector("#sbx-bill-preview").textContent =
        `Taxable: ${formatInr(calc.taxable)} | ${taxLine} | Grand Total: ${formatInr(calc.grandTotal)} | UPI: ${state.business.upiId}${govFlag}`;
    }

    ["#sbx-bill-party", "#sbx-bill-item", "#sbx-bill-qty", "#sbx-bill-disc"].forEach((sel) => {
      stage.querySelector(sel)?.addEventListener("input", updatePreview);
      stage.querySelector(sel)?.addEventListener("change", updatePreview);
    });
    updatePreview();

    stage.querySelector("#sbx-btn-copy-bill")?.addEventListener("click", async () => {
      const { party, item, calc } = getCurrentCalc();
      const text = `*${state.business.name} — Sample GST Bill*\nCustomer: ${party.name}\nItem: ${item.name} × ${calc.safeQty}\nTaxable: ${formatInr(calc.taxable)}\nGST (${calc.gstRate}%): ${formatInr(calc.totalTax)}\n*Total Payable: ${formatInr(calc.grandTotal)}*\nPay via UPI: ${state.business.upiId}`;
      try {
        await navigator.clipboard.writeText(text);
        onFlash?.("Sample WhatsApp GST bill copied!", "ok");
      } catch {
        onFlash?.("Clipboard blocked; preview shown above.", "warn");
      }
    });

    stage.querySelector("#sbx-form-bill")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const { party, item, calc } = getCurrentCalc();
      const invNo = `DEMO/26-27/${String(state.bills.length + 1).padStart(3, "0")}`;
      item.stock = Math.max(0, item.stock - calc.safeQty);
      party.balanceInr = Number(party.balanceInr || 0) + calc.grandTotal;
      state.bills.unshift({
        invNo,
        partyName: party.name,
        itemName: item.name,
        qty: calc.safeQty,
        isInterState: calc.isInterState,
        cgst: calc.cgst,
        sgst: calc.sgst,
        igst: calc.igst,
        grandTotal: calc.grandTotal
      });
      addSandboxAudit("PRACTICE_BILL_CREATED", `${invNo} for ${party.name} = ${formatInr(calc.grandTotal)}`);
      onFlash?.(`Practice GST Bill ${invNo} (${formatInr(calc.grandTotal)}) created! Stock & party khata updated in sandbox.`, "ok");
      render();
    });
  }

  function renderKhataSim(stage) {
    stage.innerHTML = `
      <div class="panel">
        <h3 style="margin:0 0 6px;">💰 Practice Party Khata &amp; Payment Collection</h3>
        <p class="small-muted" style="margin:0 0 12px;">Tap Receive ₹2,000 to practice instant ledger settlement, or Copy Reminder to see how WhatsApp collections work.</p>
        <div class="list-stack">
          ${state.parties
            .map(
              (p) => `
              <div class="item-card">
                <div>
                  <strong>${escapeHtml(p.name)}</strong>
                  <div class="small-muted">${escapeHtml(p.city)} · Phone: ${escapeHtml(p.phone)}</div>
                  <div style="margin-top:4px;font-weight:800;color:${p.balanceInr > 0 ? "#b45309" : "#059669"};">
                    Pending Khata: ${formatInr(p.balanceInr)}
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-success btn-sm" data-sbx-pay="${escapeHtml(p.id)}" ${p.balanceInr <= 0 ? "disabled" : ""}>✔ Receive ₹2,000 (UPI)</button>
                  <button type="button" class="btn btn-outline btn-sm" data-sbx-rem="${escapeHtml(p.id)}">💬 Copy Reminder</button>
                </div>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    stage.querySelectorAll("[data-sbx-pay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = state.parties.find((x) => x.id === btn.getAttribute("data-sbx-pay"));
        if (!p || p.balanceInr <= 0) return;
        const paid = Math.min(2000, p.balanceInr);
        p.balanceInr -= paid;
        state.receipts.unshift({ partyName: p.name, amount: paid, mode: "UPI" });
        addSandboxAudit("PRACTICE_RECEIPT", `Received ${formatInr(paid)} (UPI) from ${p.name}; new due=${formatInr(p.balanceInr)}`);
        onFlash?.(`Recorded sample UPI receipt of ${formatInr(paid)} from ${p.name}.`, "ok");
        render();
      });
    });

    stage.querySelectorAll("[data-sbx-rem]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const p = state.parties.find((x) => x.id === btn.getAttribute("data-sbx-rem"));
        if (!p) return;
        const txt = `Namaste ${p.name}, gentle payment reminder from *${state.business.name}*. Current outstanding balance is *${formatInr(p.balanceInr)}*. Pay easily via UPI: ${state.business.upiId}. Dhanyavaad!`;
        try {
          await navigator.clipboard.writeText(txt);
          onFlash?.("Polite WhatsApp payment reminder copied!", "ok");
        } catch {
          onFlash?.(txt, "info");
        }
      });
    });
  }

  function renderStockSim(stage) {
    stage.innerHTML = `
      <div class="panel">
        <h3 style="margin:0 0 6px;">📦 Practice Stock Control &amp; Low-Stock Reorder</h3>
        <p class="small-muted" style="margin:0 0 12px;">Items below Minimum Stock automatically highlight in amber. Tap +25 Inward GRN to restock safely.</p>
        <div class="list-stack">
          ${state.items
            .map((it) => {
              const low = it.stock <= it.minStock;
              return `
                <div class="item-card">
                  <div>
                    <strong>${escapeHtml(it.name)}</strong> <span class="small-muted">(HSN ${escapeHtml(it.hsn)} · ${it.gst}% GST)</span>
                    <div class="small-muted">Rate: ${formatInr(it.rate)}/${escapeHtml(it.unit)} · Min Stock: ${it.minStock}</div>
                  </div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <span class="status-badge ${low ? "badge-trial" : "badge-active"}">${low ? "LOW: " : "OK: "}${it.stock} ${escapeHtml(it.unit)}</span>
                    <button type="button" class="btn btn-primary btn-sm" data-sbx-grn="${escapeHtml(it.id)}">+25 Inward GRN</button>
                  </div>
                </div>`;
            })
            .join("")}
        </div>
      </div>
    `;

    stage.querySelectorAll("[data-sbx-grn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = state.items.find((x) => x.id === btn.getAttribute("data-sbx-grn"));
        if (!it) return;
        it.stock += 25;
        addSandboxAudit("PRACTICE_GRN_INWARD", `Added +25 ${it.unit} of ${it.name}; closing stock=${it.stock}`);
        onFlash?.(`Inward GRN posted: ${it.name} stock is now ${it.stock} ${it.unit}.`, "ok");
        render();
      });
    });
  }

  function renderGovSim(stage) {
    stage.innerHTML = `
      <div class="panel" style="margin-bottom:12px;">
        <h3 style="margin:0 0 6px;">🛡️ Practice Enterprise Governance Controls (Maker-Checker &amp; Period Lock)</h3>
        <p class="small-muted" style="margin:0 0 12px;">See how FlowVerse protects bigger businesses: bills above <strong>${formatInr(state.governance.approvalThresholdInr)}</strong> require Owner/Manager approval, and dates on or before <strong>${escapeHtml(state.governance.periodLockDate)}</strong> are locked.</p>
        <form id="sbx-form-gov">
          <div class="field-grid">
            <div class="field"><label>Test Entry Date</label><input id="sbx-gov-date" type="date" value="2026-03-15" required /></div>
            <div class="field"><label>Test Voucher Amount (₹)</label><input id="sbx-gov-amt" type="number" min="1" value="35000" required /></div>
          </div>
          <button type="submit" class="btn btn-dark btn-sm">Run Governance Policy Check</button>
        </form>
        <div id="sbx-gov-result" style="margin-top:12px;"></div>
      </div>
      <div class="panel">
        <h4 style="margin:0 0 8px;">Practice Immutable Audit Log Preview</h4>
        <div class="list-stack">
          ${state.auditEvents
            .slice(0, 8)
            .map(
              (ev) => `
              <div class="item-card" style="padding:10px 12px;">
                <div><strong>${escapeHtml(ev.action)}</strong><div class="small-muted">${escapeHtml(ev.detail)}</div></div>
                <span class="small-muted">${escapeHtml(ev.ts)}</span>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    stage.querySelector("#sbx-form-gov")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const dt = stage.querySelector("#sbx-gov-date").value;
      const amt = Number(stage.querySelector("#sbx-gov-amt").value || 0);
      const msgs = [];
      if (state.governance.periodLockDate && dt <= state.governance.periodLockDate) {
        msgs.push(`🔒 BLOCKED BY PERIOD LOCK: Entry date (${dt}) is on or before locked books date (${state.governance.periodLockDate}).`);
      }
      if (amt > state.governance.approvalThresholdInr) {
        msgs.push(`🛡️ MAKER-CHECKER TRIGGERED: Amount (${formatInr(amt)}) exceeds approval threshold (${formatInr(state.governance.approvalThresholdInr)}) — routed to Owner/Manager queue.`);
      }
      const resEl = stage.querySelector("#sbx-gov-result");
      if (msgs.length) {
        resEl.innerHTML = `<div class="alert alert-warn" style="margin:0;">${msgs.map((m) => `<div>${escapeHtml(m)}</div>`).join("")}</div>`;
        addSandboxAudit("PRACTICE_GOV_GUARD", msgs.join(" | "));
      } else {
        resEl.innerHTML = `<div class="alert alert-ok" style="margin:0;">✔ APPROVED INSTANTLY: Date is in open FY &amp; amount is within auto-approval limit.</div>`;
        addSandboxAudit("PRACTICE_GOV_PASS", `Entry ${dt} for ${formatInr(amt)} cleared all policies`);
      }
    });
  }

  render();
}
