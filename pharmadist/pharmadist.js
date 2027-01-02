// PharmaDistFlow-ERP Interactive Controller (v67.0.0 — Zero-TDZ Top-Declared State + Boot Last!)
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
import {
  PHARMA_B2B_SHARED_STORAGE_KEY,
  createStarterPharmaB2bNetwork,
  allocateAndDispatchB2bOrder,
  classifyExpiredReturnGstRoute,
  computePharmaB2bLedgerReconciliation,
  buildPharmaB2bLedgerCsv
} from "/pharma-b2b/pharma-b2b-engine.js";
import {
  PHARMA_PHASE4_SHARED_KEY,
  parsePharmaGs1OrBarcode,
  startNativeCameraBarcodeScan,
  createPharmaBranchTransfer,
  receivePharmaBranchTransfer,
  buildRule55ChallanPrintableHtml,
  enqueueOfflinePharmaTxn,
  markOfflineQueueSynced,
  saveOfflineQueueToIdb
} from "/pharma-b2b/pharma-phase4-engine.js";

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
let b2bNet = null;
let whTransfers = [];
let pdOfflineQueue = [];
let pdCamHandle = null;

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
  else if (tabKey === "b2b") renderStockistB2bOrders();
  else if (tabKey === "ops4") renderStockistPhase4Ops();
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
  const pq = enqueueOfflinePharmaTxn(pdOfflineQueue, { idempotencyKey: inv.invoiceNo, appId: "pharmadist", tillId: "WH-DESK-1", txnType: "WHOLESALE_INV", amountInr: inv.grandTotalInr, payloadSummary: `${inv.invoiceNo} · ${inv.chemistName}` });
  pdOfflineQueue = pq.queue;
  saveOfflineQueueToIdb(storeKey("pd_off_q"), pdOfflineQueue);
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


// ---- Tab 6: Incoming Chemist B2B Orders & 1-Tap FEFO Dispatch (v66.0) ----
function loadSharedB2bState() {
  try {
    const raw = JSON.parse(localStorage.getItem(PHARMA_B2B_SHARED_STORAGE_KEY) || "null");
    if (raw && Array.isArray(raw.distributors) && Array.isArray(raw.listings)) { b2bNet = raw; return; }
  } catch {}
  b2bNet = createStarterPharmaB2bNetwork();
  saveSharedB2bState();
}

function saveSharedB2bState() {
  try {
    if (b2bNet) localStorage.setItem(PHARMA_B2B_SHARED_STORAGE_KEY, JSON.stringify(b2bNet));
  } catch {}
}

function renderStockistB2bOrders() {
  loadSharedB2bState();
  const ords = Array.isArray(b2bNet.orders) ? b2bNet.orders : [];
  if ($("pd-b2b-ord-badge")) $("pd-b2b-ord-badge").textContent = `${ords.length} B2B PO(s)`;
  if ($("pd-b2b-orders-list")) {
    $("pd-b2b-orders-list").innerHTML = ords.length
      ? ords.map((o) => `
        <div class="pd-row">
          <span>
            <code>${escapeHtml(o.id)}</code> · Chemist: <strong>${escapeHtml(o.retailerName)}</strong> (DL ${escapeHtml(o.retailerDl20 || o.retailerDl21 || "Verified")}) → <strong>${escapeHtml(o.distributorName)}</strong><br>
            <span style="font-size:11.5px;color:#475569;">${o.totalStrips} Strips · <strong>${formatInr(o.grandTotalInr)}</strong> ${o.hasColdChain ? "· ❄️ 2–8°C Cold Box" : ""} ${o.ewayBillRequired ? "· 🚚 E-Way Req" : ""}</span>
            <span class="pd-badge ${o.status === "RECEIVED_GRN" ? "ok" : o.status === "DISPATCHED" ? "purple" : "warn"}">${escapeHtml(o.status)}</span>
          </span>
          ${o.status === "PLACED"
            ? `<button type="button" class="pd-btn orange" data-pd-b2b-disp="${escapeHtml(o.id)}" style="padding:5px 10px;min-height:34px;">✅ 1-Tap FEFO Dispatch</button>`
            : `<span style="font-size:11.5px;color:#475569;">Inv <code>${escapeHtml(o.dispatchedInvoiceNo || "—")}</code></span>`}
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No incoming B2B POs yet — place a split PO in PharmaRetailFlow-ERP Tab 6 and tap <strong>↻ Sync B2B Orders</strong>!</div>';
    $("pd-b2b-orders-list").querySelectorAll("[data-pd-b2b-disp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const oid = btn.getAttribute("data-pd-b2b-disp");
        const idx = b2bNet.orders.findIndex((x) => x.id === oid);
        if (idx < 0) return;
        const res = allocateAndDispatchB2bOrder({ order: b2bNet.orders[idx] });
        if (!res.valid) { showToast(res.errors[0] || "Dispatch blocked."); return; }
        b2bNet.orders[idx] = res.dispatchedOrder;
        saveSharedB2bState();
        renderStockistB2bOrders();
        showToast(`✅ Dispatched ${res.dispatchedOrder.dispatchedInvoiceNo} — chemist can now 1-Tap Auto-GRN in PharmaRetailFlow-ERP!`);
      });
    });
  }

  const recon = computePharmaB2bLedgerReconciliation({
    distributors: b2bNet.distributors, orders: ords, payments: b2bNet.payments, creditNotes: b2bNet.creditNotes
  });
  if ($("pd-b2b-ledger-list")) {
    $("pd-b2b-ledger-list").innerHTML = recon.rows.map((r) => `
      <div class="pd-row">
        <span><strong>${escapeHtml(r.distributorName)}</strong> · Dispatched ${formatInr(r.billedInr)} · Collected ${formatInr(r.paidInr)} · Util ${r.utilizationPct}%</span>
        <span><strong>Receivable: ${formatInr(r.netBalanceInr)}</strong> <span class="pd-badge ${r.status === "RECONCILED_OK" ? "ok" : "warn"}">${escapeHtml(r.status)}</span></span>
      </div>
    `).join("");
  }
}

$("pd-b2b-btn-refresh")?.addEventListener("click", () => { renderStockistB2bOrders(); showToast("Synced live B2B Chemist Orders!"); });
$("pd-btn-check-sec34")?.addEventListener("click", () => {
  const r = classifyExpiredReturnGstRoute({
    originalInvoiceDate: $("pd-sec34-orig")?.value || "",
    returnDate: $("pd-sec34-ret")?.value || ""
  });
  if ($("pd-b2b-sec34-badge")) {
    $("pd-b2b-sec34-badge").className = `pd-badge ${r.taxAdjustmentAllowedOnCreditNote ? "ok" : "warn"}`;
    $("pd-b2b-sec34-badge").textContent = r.taxAdjustmentAllowedOnCreditNote ? "Route B Credit Note ✔" : "Use Route A Invoice";
  }
  if ($("pd-b2b-sec34-out")) {
    $("pd-b2b-sec34-out").innerHTML = `<div class="pd-row"><span><strong>${escapeHtml(r.recommendedRoute)}</strong> (Cutoff: ${escapeHtml(r.sec34CutoffIso)}) — ${escapeHtml(r.advisory)}</span></div>`;
  }
});
$("pd-b2b-btn-ledger-csv")?.addEventListener("click", () => {
  loadSharedB2bState();
  const recon = computePharmaB2bLedgerReconciliation({ distributors: b2bNet.distributors, orders: b2bNet.orders, payments: b2bNet.payments, creditNotes: b2bNet.creditNotes });
  downloadCsv(`PharmaDistFlow-B2B-Receivables-${getPharmaDistTodayIstIso()}.csv`, buildPharmaB2bLedgerCsv(recon));
  showToast("Exported B2B Stockist Receivables CSV!");
});


// ---- Phase 4: GS1 Shipper Scan, Multi-WH Rule 55 Transfer, B2B Expiry Claims & Offline Queue (v67.0) ----
function loadPdPhase4State() {
  try {
    whTransfers = JSON.parse(localStorage.getItem(storeKey("wh_tr")) || "[]");
    pdOfflineQueue = JSON.parse(localStorage.getItem(storeKey("pd_off_q")) || "[]");
  } catch { whTransfers = []; pdOfflineQueue = []; }
}

function savePdPhase4State() {
  try { localStorage.setItem(storeKey("wh_tr"), JSON.stringify(whTransfers.slice(0, 100))); } catch {}
  saveOfflineQueueToIdb(storeKey("pd_off_q"), pdOfflineQueue);
}

function handleParsedGs1Stockist(raw) {
  const p = parsePharmaGs1OrBarcode(raw);
  if (!p.valid) { showToast(p.error || "Invalid GS1 code."); return; }
  if (p.batchNo && $("pd-inw-batch")) $("pd-inw-batch").value = p.batchNo;
  if (p.expiryDate && $("pd-inw-exp")) $("pd-inw-exp").value = p.expiryDate;
  if ($("pd-gs1-output")) {
    $("pd-gs1-output").innerHTML = `<div class="pd-row"><span><strong>${escapeHtml(p.format)}</strong> · GTIN <code>${escapeHtml(p.gtin || "—")}</code> · Batch <code>${escapeHtml(p.batchNo || "—")}</code> · Exp <strong>${escapeHtml(p.expiryDate || "—")}</strong></span><span class="pd-badge ok">Pre-filled Tab 2 Inward ✔</span></div>`;
  }
  showToast(`Parsed GS1 carton Batch ${p.batchNo || p.sku} into Company Inward!`);
}

$("pd-btn-parse-gs1")?.addEventListener("click", () => handleParsedGs1Stockist($("pd-gs1-input")?.value || ""));
$("pd-btn-cam-scan")?.addEventListener("click", async () => {
  const vid = $("pd-scan-video");
  if (vid) vid.style.display = "block";
  if ($("pd-btn-cam-stop")) $("pd-btn-cam-stop").style.display = "inline-flex";
  pdCamHandle = await startNativeCameraBarcodeScan({
    videoEl: vid,
    onDetected: (raw) => {
      if ($("pd-gs1-input")) $("pd-gs1-input").value = raw;
      if (vid) vid.style.display = "none";
      if ($("pd-btn-cam-stop")) $("pd-btn-cam-stop").style.display = "none";
      handleParsedGs1Stockist(raw);
    },
    onStatus: (msg) => { if ($("pd-gs1-output")) $("pd-gs1-output").textContent = msg; }
  });
});
$("pd-btn-cam-stop")?.addEventListener("click", () => {
  pdCamHandle?.stop?.();
  if ($("pd-scan-video")) $("pd-scan-video").style.display = "none";
  if ($("pd-btn-cam-stop")) $("pd-btn-cam-stop").style.display = "none";
});

function renderStockistPhase4Ops() {
  loadPdPhase4State();
  if ($("pd-wh-badge")) $("pd-wh-badge").textContent = `${whTransfers.length} Transfer(s)`;
  if ($("pd-wh-list")) {
    $("pd-wh-list").innerHTML = whTransfers.length
      ? whTransfers.map((tr) => `
        <div class="pd-row">
          <span><code>${escapeHtml(tr.id)}</code> · ${escapeHtml(tr.fromBranch)} → <strong>${escapeHtml(tr.toBranch)}</strong> · ${formatInr(tr.grandTotalInr)} <span class="pd-badge ${tr.status === "TRANSFER_RECEIVED" ? "ok" : "warn"}">${escapeHtml(tr.status)}</span></span>
          <span style="display:flex;gap:5px;">
            <button type="button" class="pd-btn" data-pd-tr-print="${escapeHtml(tr.id)}" style="padding:4px 8px;min-height:30px;">🖨️ Rule 55</button>
            ${tr.status === "TRANSFER_DISPATCHED" ? `<button type="button" class="pd-btn primary" data-pd-tr-rcv="${escapeHtml(tr.id)}" style="padding:4px 8px;min-height:30px;">📥 Receive</button>` : ""}
          </span>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No multi-warehouse Rule 55 transfers dispatched yet.</div>';
    $("pd-wh-list").querySelectorAll("[data-pd-tr-print]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tr = whTransfers.find((x) => x.id === btn.getAttribute("data-pd-tr-print"));
        if (tr) printHtmlViaHiddenIframe(buildRule55ChallanPrintableHtml({ transfer: tr }));
      });
    });
    $("pd-wh-list").querySelectorAll("[data-pd-tr-rcv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.getAttribute("data-pd-tr-rcv");
        const idx = whTransfers.findIndex((x) => x.id === tid);
        if (idx < 0) return;
        const r = receivePharmaBranchTransfer({ transfer: whTransfers[idx] });
        if (!r.valid) { showToast(r.errors[0]); return; }
        whTransfers[idx] = r.receivedTransfer;
        savePdPhase4State();
        renderStockistPhase4Ops();
        showToast(`✔ Warehouse transfer ${tid} received!`);
      });
    });
  }

  let incomingClaims = [];
  try { incomingClaims = JSON.parse(localStorage.getItem(PHARMA_PHASE4_SHARED_KEY) || '{"expiryClaims":[]}').expiryClaims || []; } catch {}
  if ($("pd-incoming-claims-list")) {
    $("pd-incoming-claims-list").innerHTML = incomingClaims.length
      ? incomingClaims.map((cl) => `<div class="pd-row"><span><strong>Chemist Expiry Claim <code>${escapeHtml(cl.id)}</code></strong> · ${escapeHtml(cl.retailerName)} · ${cl.batchCount} batch(es) · Est Credit <strong>${formatInr(cl.totalEstimatedCreditInr)}</strong></span><span class="pd-badge warn">${escapeHtml(cl.status)}</span></div>`).join("")
      : '<div style="font-size:12px;color:#64748B;">No incoming chemist expiry claims yet — send one from PharmaRetailFlow-ERP Tab 7!</div>';
  }

  if ($("pd-off-list")) {
    $("pd-off-list").innerHTML = pdOfflineQueue.slice(0, 8).map((q) => `
      <div class="pd-row"><span><code>${escapeHtml(q.idempotencyKey)}</code> · ${escapeHtml(q.payloadSummary)} · ${formatInr(q.amountInr)}</span><span class="pd-badge ${q.status === "SYNCED" ? "ok" : "warn"}">${escapeHtml(q.status)}</span></div>
    `).join("") || '<div style="font-size:12px;color:#64748B;">Generate a wholesale invoice in Tab 1 to populate offline sync tracking.</div>';
  }
}

$("pd-btn-wh-transfer")?.addEventListener("click", () => {
  const med = catalog[0];
  const b = med ? selectWholesaleFefoBatch(med.batches, 1) : null;
  if (!med || !b) { showToast("No valid warehouse batch available."); return; }
  const qty = Math.max(1, Math.round(Number($("pd-wh-qty")?.value || 25)));
  const res = createPharmaBranchTransfer({
    transferNo: `W55-${getPharmaDistTodayIstIso().replace(/-/g, "")}-${String(whTransfers.length + 1).padStart(2, "0")}`,
    fromBranch: $("pd-wh-from")?.value || "Peenya Hub",
    toBranch: $("pd-wh-to")?.value || "South Depot",
    fromGstin: stockistProfile.gstin,
    isInterGstin: false,
    lines: [{ sku: med.sku, brandName: med.brandName, hsn: med.hsn, coldChain: med.coldChain, batchNo: b.batchNo, expiryDate: b.expiryDate, packSize: med.packSize || 10, qtyStrips: qty, ptrPerStrip: b.ptrPerStrip, mrpPerStrip: b.mrpPerStrip, gstRate: med.gstRate }]
  });
  if (!res.valid) { showToast(res.errors[0]); return; }
  whTransfers.unshift(res.transfer);
  savePdPhase4State();
  renderStockistPhase4Ops();
  showToast(`🚚 Dispatched Warehouse Rule 55 Transfer ${res.transfer.id}!`);
});
$("pd-btn-sync-claims")?.addEventListener("click", () => { renderStockistPhase4Ops(); showToast("Synced incoming chemist expiry claims!"); });
$("pd-btn-off-sync")?.addEventListener("click", () => {
  const res = markOfflineQueueSynced(pdOfflineQueue);
  pdOfflineQueue = res.queue;
  savePdPhase4State();
  renderStockistPhase4Ops();
  showToast(res.syncedCount > 0 ? `✔ Synced ${res.syncedCount} offline wholesale invoice(s)!` : "All warehouse records are synced.");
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
  renderStockistB2bOrders();
  renderStockistPhase4Ops();
}

window.addEventListener("flowverse:ready", (ev) => applyBridge(ev?.detail || window.FlowVerseBridge));
if (window.FlowVerseBridge) applyBridge(window.FlowVerseBridge);
else applyBridge({ workspaceUid: "local" });
