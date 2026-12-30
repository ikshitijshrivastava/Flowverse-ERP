// PharmaDistFlow-ERP Interactive Controller (v65.0.0 — Zero-TDZ Top-Declared State + Boot Last!)
import { escapeHtml, formatInr, buildWhatsAppUrl } from "/firebase-config.js";
import {
  getPharmaDistTodayIstIso,
  createStarterStockistCatalog,
  createStarterChemists,
  selectWholesaleFefoBatch,
  computePrincipalInwardPurchase,
  computeWholesalePharmaInvoice,
  evaluateChemistExpiryClaim,
  buildPharmaRouteDispatchManifest,
  buildWholesaleInvoicePrintableHtml,
  buildStockistCatalogCsv
} from "./pharmadist-engine.js";

const $ = (id) => document.getElementById(id);

// ---- Top-Level State (ALWAYS declared at top — Zero Boot TDZ!) ----
let activeWsUid = "local";
let catalog = [];
let chemists = [];
let orderLines = [];
let wholesaleInvoices = [];
let stockistProfile = {
  companyName: "Kaveri Pharma Distributors",
  address: "Peenya Pharma Hub, Bengaluru",
  dlForm20B: "KA-BLR-20B-8810",
  dlForm21B: "KA-BLR-21B-8811",
  gstin: "29AABCK4821D1Z5"
};
let lastInvoice = null;

function storeKey(suf) { return `fv_pharmadist_v65_${activeWsUid}_${suf}`; }

function showToast(msg) {
  const el = $("pd-toast");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.style.display = "none"; }, 3200);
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

function printHtmlViaHiddenIframe(html) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
  document.body.appendChild(iframe);
  const idoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!idoc) { iframe.remove(); return; }
  idoc.open();
  idoc.write(html);
  idoc.close();
  setTimeout(() => {
    try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
    setTimeout(() => iframe.remove(), 2200);
  }, 260);
}

function loadState() {
  try {
    const sc = JSON.parse(localStorage.getItem(storeKey("cat")) || "null");
    catalog = Array.isArray(sc) && sc.length ? sc : createStarterStockistCatalog();
    const ch = JSON.parse(localStorage.getItem(storeKey("chem")) || "null");
    chemists = Array.isArray(ch) && ch.length ? ch : createStarterChemists();
    wholesaleInvoices = JSON.parse(localStorage.getItem(storeKey("invs")) || "[]");
    const sp = JSON.parse(localStorage.getItem(storeKey("prof")) || "null");
    if (sp && typeof sp === "object") stockistProfile = { ...stockistProfile, ...sp };
  } catch {
    catalog = createStarterStockistCatalog();
    chemists = createStarterChemists();
  }
}

function saveState() {
  try {
    localStorage.setItem(storeKey("cat"), JSON.stringify(catalog));
    localStorage.setItem(storeKey("chem"), JSON.stringify(chemists));
    localStorage.setItem(storeKey("invs"), JSON.stringify(wholesaleInvoices.slice(0, 200)));
    localStorage.setItem(storeKey("prof"), JSON.stringify(stockistProfile));
  } catch {}
}

function switchTab(tabKey) {
  document.querySelectorAll(".pd-tab").forEach((b) => b.classList.toggle("active", b.getAttribute("data-pd-tab") === tabKey));
  document.querySelectorAll(".pd-pane").forEach((p) => p.classList.toggle("hidden", p.id !== `pdpane-${tabKey}`));
  if (tabKey === "catalog") renderCatalog();
  else if (tabKey === "dispatch") renderDispatch();
  else if (tabKey === "claims") hydrateProfileFields();
}
document.querySelectorAll("[data-pd-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.getAttribute("data-pd-tab")));
});

function populateSelects() {
  const cSel = $("pd-sale-chemist");
  if (cSel) {
    cSel.innerHTML = chemists.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.shopName)} (DL Exp: ${escapeHtml(c.dlValidUntil)} · ${escapeHtml(c.routeBeat)})</option>`).join("");
  }
  const mSel = $("pd-sale-med");
  if (mSel) {
    mSel.innerHTML = catalog.map((m) => {
      const b = selectWholesaleFefoBatch(m.batches, 1);
      const info = b ? `FEFO ${b.batchNo} · PTR ₹${b.ptrPerStrip} · ${b.qtyStrips} str` : "OUT OF STOCK";
      return `<option value="${escapeHtml(m.id)}">${escapeHtml(m.brandName)} [${m.gstRate}% · ${escapeHtml(m.defaultScheme || "NET")}] — ${escapeHtml(info)}</option>`;
    }).join("");
  }
}

function getSelectedChemist() {
  return chemists.find((c) => c.id === $("pd-sale-chemist")?.value) || chemists[0] || {};
}

function renderOrderPreview() {
  const cartEl = $("pd-cart-list");
  if (cartEl) {
    cartEl.innerHTML = orderLines.length
      ? orderLines.map((l, idx) => `
        <div class="pd-row">
          <span><strong>${escapeHtml(l.brandName)}</strong> · ${l.billedStrips}${l.freeStrips > 0 ? `+${l.freeStrips} Free` : ""} Strips · Batch <code>${escapeHtml(l.batchNo)}</code> (Exp ${escapeHtml(l.expiryDate)}) · PTR ₹${l.ptrPerStrip}</span>
          <button type="button" class="pd-btn" data-pd-rm="${idx}" style="padding:4px 9px;min-height:30px;">✕</button>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">Order is empty — pick a DL-verified chemist &amp; medicine above and tap <strong>Add Wholesale Line</strong>.</div>';
    cartEl.querySelectorAll("[data-pd-rm]").forEach((b) => {
      b.addEventListener("click", () => { orderLines.splice(Number(b.getAttribute("data-pd-rm")), 1); renderOrderPreview(); });
    });
  }
  const preview = computeWholesalePharmaInvoice({
    invoiceNo: `PD-${getPharmaDistTodayIstIso().replace(/-/g, "")}-${String(wholesaleInvoices.length + 1).padStart(3, "0")}`,
    chemist: getSelectedChemist(),
    tradeDiscountPct: $("pd-sale-td")?.value || 0,
    cashDiscountPct: $("pd-sale-cd")?.value || 0,
    lines: orderLines
  });
  if ($("pd-bill-kpis")) {
    $("pd-bill-kpis").innerHTML = `
      <div class="pd-kpi"><small>Taxable Value</small><strong>${formatInr(preview.totalTaxableInr)}</strong></div>
      <div class="pd-kpi"><small>GST 2.0 Tax</small><strong style="color:#7C3AED;">${formatInr(preview.totalIgstInr + preview.totalCgstInr + preview.totalSgstInr)}</strong></div>
      <div class="pd-kpi"><small>Invoice Grand Total</small><strong style="color:#1D4ED8;">${formatInr(preview.grandTotalInr)}</strong></div>
      <div class="pd-kpi"><small>Est. Stockist Margin</small><strong style="color:#15803D;">${formatInr(preview.estStockistProfitInr)}</strong></div>
    `;
  }
  if ($("pd-bill-alerts")) {
    const msgs = [...preview.errors.map((e) => `<div style="padding:6px 10px;border-radius:8px;background:#FEE2E2;color:#991B1B;font-size:12px;font-weight:700;margin-bottom:5px;">🚫 ${escapeHtml(e)}</div>`),
                  ...preview.warnings.map((w) => `<div style="padding:6px 10px;border-radius:8px;background:#FFF7ED;color:#9A3412;font-size:12px;font-weight:700;margin-bottom:5px;">${escapeHtml(w)}</div>`)];
    $("pd-bill-alerts").innerHTML = msgs.join("");
  }
}

$("pd-sale-chemist")?.addEventListener("change", renderOrderPreview);
$("pd-sale-td")?.addEventListener("input", renderOrderPreview);
$("pd-sale-cd")?.addEventListener("input", renderOrderPreview);

$("pd-btn-add-line")?.addEventListener("click", () => {
  const med = catalog.find((m) => m.id === $("pd-sale-med")?.value);
  if (!med) return;
  const billed = Math.max(1, Math.round(Number($("pd-sale-qty")?.value || 1)));
  const free = Math.max(0, Math.round(Number($("pd-sale-free")?.value || 0)));
  const b = selectWholesaleFefoBatch(med.batches, billed + free);
  if (!b) { showToast(`Insufficient valid FEFO stock for ${billed + free} strips of ${med.brandName}!`); return; }
  orderLines.push({
    medicineId: med.id, sku: med.sku, brandName: med.brandName, saltComposition: med.saltComposition,
    hsn: med.hsn, gstRate: med.gstRate, schedule: med.schedule, coldChain: med.coldChain,
    batchNo: b.batchNo, expiryDate: b.expiryDate, ptsPerStrip: b.ptsPerStrip, ptrPerStrip: b.ptrPerStrip, mrpPerStrip: b.mrpPerStrip,
    billedStrips: billed, freeStrips: free
  });
  renderOrderPreview();
  showToast(`Added ${billed}+${free} strips of ${med.brandName} (FEFO ${b.batchNo})`);
});

$("pd-btn-clear-lines")?.addEventListener("click", () => { orderLines = []; renderOrderPreview(); });

$("pd-btn-generate-inv")?.addEventListener("click", () => {
  if (!orderLines.length) { showToast("Add at least 1 medicine line first."); return; }
  const chem = getSelectedChemist();
  const inv = computeWholesalePharmaInvoice({
    invoiceNo: `PD-${getPharmaDistTodayIstIso().replace(/-/g, "")}-${String(wholesaleInvoices.length + 1).padStart(3, "0")}`,
    chemist: chem,
    tradeDiscountPct: $("pd-sale-td")?.value || 0,
    cashDiscountPct: $("pd-sale-cd")?.value || 0,
    lines: orderLines
  });
  if (!inv.valid) { showToast(inv.errors[0] || "Blocked by Rule 65(5) compliance!"); return; }
  for (const ln of inv.lines) {
    const m = catalog.find((x) => x.id === ln.medicineId);
    const b = m?.batches?.find((x) => x.batchNo === ln.batchNo);
    if (b) b.qtyStrips = Math.max(0, Number(b.qtyStrips || 0) - ln.totalStripsDispatched);
  }
  chem.outstandingInr = Math.round((Number(chem.outstandingInr || 0) + inv.grandTotalInr) * 100) / 100;
  wholesaleInvoices.unshift(inv);
  lastInvoice = inv;
  orderLines = [];
  saveState();
  populateSelects();
  renderOrderPreview();
  const waBtn = $("pd-btn-wa-inv");
  if (waBtn) {
    const txt = `*${stockistProfile.companyName}* — Wholesale Pharma Invoice *${inv.invoiceNo}*\nChemist: ${inv.chemistName}\nTotal Strips: ${inv.totalStripsDispatched} · Grand Total: *${formatInr(inv.grandTotalInr)}*${inv.hasColdChain ? "\n❄️ Includes 2-8°C Cold-Chain Box" : ""}`;
    waBtn.href = buildWhatsAppUrl(inv.chemistPhone, txt);
    waBtn.style.display = "inline-flex";
  }
  showToast(`Generated Wholesale Invoice ${inv.invoiceNo} (${formatInr(inv.grandTotalInr)})!`);
});

$("pd-btn-print-inv")?.addEventListener("click", () => {
  const inv = lastInvoice || wholesaleInvoices[0];
  if (!inv) { showToast("Generate a wholesale invoice first."); return; }
  printHtmlViaHiddenIframe(buildWholesaleInvoicePrintableHtml({ stockist: stockistProfile, invoice: inv }));
});

$("pd-btn-post-inward")?.addEventListener("click", () => {
  const res = computePrincipalInwardPurchase({
    principalCompany: $("pd-inw-comp")?.value || "",
    principalGstin: $("pd-inw-gstin")?.value || "",
    invoiceNo: $("pd-inw-inv")?.value || "",
    lines: [{
      brandName: $("pd-inw-brand")?.value || "",
      saltComposition: $("pd-inw-salt")?.value || "",
      batchNo: $("pd-inw-batch")?.value || "",
      expiryDate: $("pd-inw-exp")?.value || "",
      billedStrips: Number($("pd-inw-qty")?.value || 1),
      freeStrips: Number($("pd-inw-free")?.value || 0),
      ptsPerStrip: Number($("pd-inw-pts")?.value || 0),
      ptrPerStrip: Number($("pd-inw-ptr")?.value || 0),
      mrpPerStrip: Number($("pd-inw-mrp")?.value || 0),
      gstRate: Number($("pd-inw-gst")?.value ?? 5),
      coldChain: $("pd-inw-cold")?.value === "1"
    }]
  });
  if (!res.valid) {
    if ($("pd-inw-badge")) { $("pd-inw-badge").className = "pd-badge err"; $("pd-inw-badge").textContent = "Rejected"; }
    showToast(res.errors[0] || "Invalid company inward lot.");
    return;
  }
  const ln = res.lines[0];
  let med = catalog.find((m) => m.brandName.toLowerCase() === ln.brandName.toLowerCase());
  if (!med) {
    med = { id: `pd_${Date.now()}`, sku: ln.brandName.slice(0, 8).toUpperCase().replace(/\s+/g, ""), brandName: ln.brandName, saltComposition: ln.saltComposition, principalCompany: res.principalCompany, hsn: ln.hsn, gstRate: ln.gstRate, schedule: ln.schedule, packSize: 10, coldChain: ln.coldChain, defaultScheme: `${ln.billedStrips}+${ln.freeStrips}`, batches: [] };
    catalog.unshift(med);
  }
  med.batches.push({ batchNo: ln.batchNo, expiryDate: ln.expiryDate, ptsPerStrip: ln.effectivePtsPerStrip, ptrPerStrip: ln.ptrPerStrip, mrpPerStrip: ln.mrpPerStrip, qtyStrips: ln.totalStripsAdded });
  saveState();
  populateSelects();
  if ($("pd-inw-badge")) { $("pd-inw-badge").className = "pd-badge ok"; $("pd-inw-badge").textContent = `+${ln.totalStripsAdded} Str · Margin ${ln.stockistMarginPct}%`; }
  if ($("pd-inw-result")) {
    $("pd-inw-result").innerHTML = `<div class="pd-row"><span><strong>${escapeHtml(ln.brandName)}</strong> · ${ln.billedStrips}+${ln.freeStrips} = <strong>${ln.totalStripsAdded} Strips</strong> · Eff PTS ${formatInr(ln.effectivePtsPerStrip)} → PTR ${formatInr(ln.ptrPerStrip)} · ITC ${formatInr(ln.gstItcInr)}</span><span class="pd-badge ok">Stockist Margin ${ln.stockistMarginPct}%</span></div>`;
  }
  showToast(`Posted ${ln.totalStripsAdded} strips into warehouse FEFO stock!`);
});

function renderCatalog() {
  if (!$("pd-cat-list")) return;
  $("pd-cat-list").innerHTML = catalog.map((m) => {
    const totalStr = (m.batches || []).reduce((s, batch) => s + Number(batch.qtyStrips || 0), 0);
    const b = selectWholesaleFefoBatch(m.batches, 1);
    return `<div class="pd-row"><span><strong>${escapeHtml(m.brandName)}</strong> (${escapeHtml(m.saltComposition)} · ${escapeHtml(m.principalCompany)}) · ${m.gstRate}% GST · Scheme <strong>${escapeHtml(m.defaultScheme || "NET")}</strong> ${m.coldChain ? '<span class="pd-badge">❄️ 2–8°C</span>' : ""}</span><span><strong>${totalStr} str</strong> · PTR ${b ? formatInr(b.ptrPerStrip) : "—"}</span></div>`;
  }).join("");
}

$("pd-btn-cat-csv")?.addEventListener("click", () => {
  downloadCsv(`PharmaDistFlow-B2B-Catalog-${getPharmaDistTodayIstIso()}.csv`, buildStockistCatalogCsv(catalog));
  showToast("Exported Live B2B Stockist Price Sheet CSV!");
});

function renderDispatch() {
  const m = buildPharmaRouteDispatchManifest(wholesaleInvoices);
  if ($("pd-disp-badge")) $("pd-disp-badge").textContent = `${m.invoiceCount} Invoice(s) · ${m.routeCount} Route(s)`;
  if ($("pd-disp-kpis")) {
    $("pd-disp-kpis").innerHTML = `
      <div class="pd-kpi"><small>Dispatched Invoices</small><strong>${m.invoiceCount}</strong></div>
      <div class="pd-kpi"><small>Total Dispatch Value</small><strong style="color:#1D4ED8;">${formatInr(m.totalValueInr)}</strong></div>
      <div class="pd-kpi"><small>Cold-Chain Gel Boxes</small><strong style="color:#7C3AED;">${m.totalColdBoxes}</strong></div>
      <div class="pd-kpi"><small>E-Way Bills (&gt;₹50k)</small><strong style="color:#C2410C;">${m.totalEwayBills}</strong></div>
    `;
  }
  if ($("pd-disp-list")) {
    $("pd-disp-list").innerHTML = m.routes.length
      ? m.routes.map((r) => `<div class="pd-row"><span><strong>${escapeHtml(r.routeBeat)}</strong> · ${r.stopCount} Chemist Stops · Cold Boxes: ${r.coldChainStops} · E-Way: ${r.ewayCount}</span><strong>${formatInr(r.totalValueInr)}</strong></div>`).join("")
      : '<div style="font-size:12px;color:#64748B;">Generate a wholesale invoice in Tab 1 to populate route dispatch manifests.</div>';
  }
}

$("pd-btn-eval-claim")?.addEventListener("click", () => {
  const clm = evaluateChemistExpiryClaim({
    chemistName: $("pd-clm-chem")?.value || "Chemist",
    lines: [{
      brandName: $("pd-clm-brand")?.value || "",
      batchNo: $("pd-clm-batch")?.value || "",
      expiryDate: $("pd-clm-exp")?.value || "",
      qtyStrips: Number($("pd-clm-qty")?.value || 1),
      ptrPerStrip: Number($("pd-clm-ptr")?.value || 0),
      gstRate: Number($("pd-clm-gst")?.value ?? 5)
    }]
  });
  if ($("pd-clm-badge")) {
    $("pd-clm-badge").className = `pd-badge ${clm.rejectedCount > 0 ? "err" : "ok"}`;
    $("pd-clm-badge").textContent = clm.rejectedCount > 0 ? "Rejected (>180d)" : `CN ${formatInr(clm.totalCreditNoteInr)}`;
  }
  if ($("pd-clm-result")) {
    $("pd-clm-result").innerHTML = clm.rows.map((r) => `<div class="pd-row"><span><code>${escapeHtml(clm.claimNo)}</code> · <strong>${escapeHtml(r.brandName)}</strong> (${escapeHtml(r.batchNo)}, ${r.qtyStrips} str) · GST Reversal ${formatInr(r.gstReversalInr)}</span><span class="pd-badge ${r.status === "APPROVE_CREDIT_NOTE" ? "ok" : "err"}">${escapeHtml(r.status)} (${formatInr(r.creditNoteInr)})</span></div>`).join("");
  }
});

function hydrateProfileFields() {
  if ($("pd-st-name")) $("pd-st-name").value = stockistProfile.companyName || "";
  if ($("pd-st-addr")) $("pd-st-addr").value = stockistProfile.address || "";
  if ($("pd-st-20b")) $("pd-st-20b").value = stockistProfile.dlForm20B || "";
  if ($("pd-st-21b")) $("pd-st-21b").value = stockistProfile.dlForm21B || "";
  if ($("pd-st-gstin")) $("pd-st-gstin").value = stockistProfile.gstin || "";
}

$("pd-btn-save-st")?.addEventListener("click", () => {
  stockistProfile = {
    companyName: ($("pd-st-name")?.value || "PharmaDistFlow Stockist").trim(),
    address: ($("pd-st-addr")?.value || "").trim(),
    dlForm20B: ($("pd-st-20b")?.value || "").trim().toUpperCase(),
    dlForm21B: ($("pd-st-21b")?.value || "").trim().toUpperCase(),
    gstin: ($("pd-st-gstin")?.value || "").trim().toUpperCase()
  };
  saveState();
  showToast("Saved Form 20B/21B Wholesale Stockist Profile!");
});

// ---- Boot & FlowVerseBridge SSO Hook (ALWAYS LAST — Zero Cross-Function TDZ!) ----
function applyBridge(br) {
  if (!br) return;
  activeWsUid = br.workspaceUid || br.uid || "local";
  if (br.companyName) {
    if ($("pd-org-title")) $("pd-org-title").textContent = `· ${String(br.companyName).trim()}`;
    if (!localStorage.getItem(storeKey("prof"))) stockistProfile.companyName = String(br.companyName).trim();
  }
  loadState();
  populateSelects();
  renderOrderPreview();
  renderCatalog();
  renderDispatch();
  hydrateProfileFields();
}

window.addEventListener("flowverse:ready", (ev) => applyBridge(ev?.detail || window.FlowVerseBridge));
if (window.FlowVerseBridge) applyBridge(window.FlowVerseBridge);
else applyBridge({ workspaceUid: "local" });
