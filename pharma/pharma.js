// PharmaFlow-ERP Interactive Controller (v67.0.0 — Zero-TDZ Top-Declared State + Boot Last!)
import { escapeHtml, formatInr, buildWhatsAppUrl } from "/firebase-config.js";
import {
  getPharmaTodayIstIso,
  addDaysIso,
  createStarterPharmaCatalog,
  selectBestFefoBatch,
  classifyPharmaExpiryStock,
  findSaltSubstitutes,
  computePharmaSaleBill,
  computePharmaPurchaseEntry,
  buildPharmaInvoicePrintableHtml,
  buildScheduleH1RegisterCsv,
  buildPharmaRefillWhatsAppText
} from "./pharma-engine.js";
import {
  PHARMA_B2B_SHARED_STORAGE_KEY,
  createStarterPharmaB2bNetwork,
  compareMultiStockistCatalog,
  splitMultiStockistPharmaCart,
  receiveDispatchedOrderIntoRetailerStock,
  computePharmaB2bLedgerReconciliation,
  buildPharmaB2bLedgerCsv
} from "/pharma-b2b/pharma-b2b-engine.js";
import {
  PHARMA_PHASE4_SHARED_KEY,
  parsePharmaGs1OrBarcode,
  matchScannedCodeToCatalog,
  startNativeCameraBarcodeScan,
  validateAndBuildRxAttachment,
  createPharmaBranchTransfer,
  receivePharmaBranchTransfer,
  buildRule55ChallanPrintableHtml,
  enqueueOfflinePharmaTxn,
  markOfflineQueueSynced,
  summarizeOfflineSyncQueue,
  saveOfflineQueueToIdb,
  buildNearExpiryB2bReturnClaim
} from "/pharma-b2b/pharma-phase4-engine.js";

const $ = (id) => document.getElementById(id);

// ---- Top-Level State (ALWAYS declared at top — Zero Boot TDZ!) ----
let activeWsUid = "local";
let activeCompanyName = "Kaveri Medico & Pharmacy";
let medicines = [];
let cartLines = [];
let salesHistory = [];
let h1Register = [];
let coldChainLogs = [];
let storeProfile = {
  shopName: "Kaveri Medico & Pharmacy",
  address: "Jayanagar 4th Block, Bengaluru",
  dlForm20: "KA-BLR-20-2026-4410",
  dlForm21: "KA-BLR-21-2026-4411",
  hasForm20F: false,
  pharmacistName: "Ananya Rao, B.Pharm",
  pharmacistRegNo: "KSPC-54821",
  gstin: "29AABCK4821D1Z5",
  isCompositionDealer: false
};
let lastCompletedBill = null;
let b2bNet = null;
let b2bCart = [];
let branchTransfers = [];
let offlineQueue = [];
let pendingRxAttachment = null;
let activeCamHandle = null;

function storeKey(suffix) {
  return `fv_pharma_v64_${activeWsUid}_${suffix}`;
}

function showToast(msg) {
  const el = $("ph-toast");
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
    const savedMeds = JSON.parse(localStorage.getItem(storeKey("meds")) || "null");
    medicines = Array.isArray(savedMeds) && savedMeds.length ? savedMeds : createStarterPharmaCatalog();
    salesHistory = JSON.parse(localStorage.getItem(storeKey("sales")) || "[]");
    h1Register = JSON.parse(localStorage.getItem(storeKey("h1")) || "[]");
    coldChainLogs = JSON.parse(localStorage.getItem(storeKey("cold")) || "[]");
    const savedProf = JSON.parse(localStorage.getItem(storeKey("profile")) || "null");
    if (savedProf && typeof savedProf === "object") storeProfile = { ...storeProfile, ...savedProf };
  } catch {
    medicines = createStarterPharmaCatalog();
  }
}

function saveState() {
  try {
    localStorage.setItem(storeKey("meds"), JSON.stringify(medicines));
    localStorage.setItem(storeKey("sales"), JSON.stringify(salesHistory.slice(0, 200)));
    localStorage.setItem(storeKey("h1"), JSON.stringify(h1Register.slice(0, 500)));
    localStorage.setItem(storeKey("cold"), JSON.stringify(coldChainLogs.slice(0, 200)));
    localStorage.setItem(storeKey("profile"), JSON.stringify(storeProfile));
  } catch {}
}

function switchTab(tabKey) {
  document.querySelectorAll(".ph-tab").forEach((b) => b.classList.toggle("active", b.getAttribute("data-ph-tab") === tabKey));
  document.querySelectorAll(".ph-pane").forEach((p) => p.classList.toggle("hidden", p.id !== `phpane-${tabKey}`));
  if (tabKey === "inventory") renderInventory();
  else if (tabKey === "statutory") renderStatutory();
  else if (tabKey === "refills") renderRefillsAndDayClose();
  else if (tabKey === "b2b") renderRetailB2bMarket();
  else if (tabKey === "chain") renderPhase4ChainAndOffline();
}
document.querySelectorAll("[data-ph-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.getAttribute("data-ph-tab")));
});

function populateMedicineSelect(filterQ = "") {
  const sel = $("ph-sale-med");
  if (!sel) return;
  const q = String(filterQ || "").trim().toLowerCase();
  const list = medicines.filter((m) => !q || m.brandName.toLowerCase().includes(q) || (m.saltComposition || "").toLowerCase().includes(q) || (m.sku || "").toLowerCase().includes(q));
  sel.innerHTML = list.map((m) => {
    const best = selectBestFefoBatch(m.batches, 1);
    const stockTag = best ? `FEFO ${best.batchNo} · Exp ${best.expiryDate} · ₹${best.mrpPerStrip}` : "OUT OF VALID STOCK";
    return `<option value="${escapeHtml(m.id)}">${escapeHtml(m.brandName)} [${escapeHtml(m.schedule)} · ${m.gstRate}%] — ${escapeHtml(stockTag)}</option>`;
  }).join("") || '<option value="">No matching medicine</option>';
}

function renderCartAndTotals() {
  const cartEl = $("ph-cart-list");
  if (cartEl) {
    cartEl.innerHTML = cartLines.length
      ? cartLines.map((l, idx) => `
        <div class="ph-row">
          <span><strong>${escapeHtml(l.brandName)}</strong> (${escapeHtml(l.sellMode === "LOOSE" ? `${l.qty} Loose` : `${l.qty} Strip`)}) · Batch <code>${escapeHtml(l.batchNo)}</code> (Exp ${escapeHtml(l.expiryDate)}) · <span class="ph-badge ${l.schedule === "H1" || l.schedule === "X" ? "err" : "ok"}">Sch ${escapeHtml(l.schedule)}</span> ${l.coldChain ? '<span class="ph-badge">❄️ 2–8°C</span>' : ""}</span>
          <button type="button" class="ph-btn" data-ph-rm="${idx}" style="padding:4px 9px;min-height:30px;">✕</button>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">Cart is empty — select any medicine above and tap <strong>Add to Bill (Auto-FEFO)</strong>.</div>';
    cartEl.querySelectorAll("[data-ph-rm]").forEach((b) => {
      b.addEventListener("click", () => {
        cartLines.splice(Number(b.getAttribute("data-ph-rm")), 1);
        renderCartAndTotals();
      });
    });
  }
  const preview = computePharmaSaleBill({
    billNo: `PH-${getPharmaTodayIstIso().replace(/-/g, "")}-${String(salesHistory.length + 1).padStart(3, "0")}`,
    tillId: $("ph-till-select")?.value || "TILL-1",
    patientName: $("ph-sale-patient")?.value || "Walk-in Patient",
    patientPhone: $("ph-sale-phone")?.value || "",
    patientAddress: $("ph-sale-addr")?.value || "",
    doctorName: $("ph-sale-doctor")?.value || "",
    pharmacistName: storeProfile.pharmacistName,
    pharmacistRegNo: storeProfile.pharmacistRegNo,
    hasForm20F: storeProfile.hasForm20F,
    isCompositionDealer: storeProfile.isCompositionDealer,
    discountPct: $("ph-sale-disc")?.value || 0,
    lines: cartLines
  });
  if ($("ph-bill-summary")) {
    $("ph-bill-summary").innerHTML = `
      <div class="ph-kpi"><small>Items in Bill</small><strong>${cartLines.length}</strong></div>
      <div class="ph-kpi"><small>Taxable Value</small><strong>${formatInr(preview.totalTaxableInr)}</strong></div>
      <div class="ph-kpi"><small>GST 2.0 (CGST+SGST)</small><strong style="color:#7C3AED;">${formatInr(preview.totalCgstInr + preview.totalSgstInr)}</strong></div>
      <div class="ph-kpi"><small>Net Payable</small><strong style="color:#1D4ED8;">${formatInr(preview.grandTotalInr)}</strong></div>
    `;
  }
}

$("ph-sale-search")?.addEventListener("input", (e) => populateMedicineSelect(e.target?.value || ""));
$("ph-sale-disc")?.addEventListener("input", renderCartAndTotals);

$("ph-btn-add-cart")?.addEventListener("click", () => {
  const medId = $("ph-sale-med")?.value;
  const med = medicines.find((m) => m.id === medId);
  if (!med) { showToast("Select a medicine first."); return; }
  const mode = $("ph-sale-mode")?.value || "STRIP";
  const qty = Math.max(1, Math.round(Number($("ph-sale-qty")?.value || 1)));
  const neededUnits = mode === "LOOSE" ? qty : qty * Math.max(1, med.packSize || 1);
  const best = selectBestFefoBatch(med.batches, neededUnits);
  if (!best) {
    showToast(`No valid non-expired FEFO batch with ${neededUnits} units available for ${med.brandName}!`);
    return;
  }
  cartLines.push({
    medicineId: med.id,
    sku: med.sku,
    brandName: med.brandName,
    saltComposition: med.saltComposition,
    manufacturer: med.manufacturer,
    hsn: med.hsn,
    gstRate: med.gstRate,
    schedule: med.schedule,
    coldChain: med.coldChain,
    packSize: med.packSize,
    unitLabel: med.unitLabel,
    batchNo: best.batchNo,
    expiryDate: best.expiryDate,
    mrpPerStrip: best.mrpPerStrip,
    sellMode: mode,
    qty
  });
  renderCartAndTotals();
  if (med.schedule === "H1" || med.schedule === "X") {
    showToast(`Added ${med.brandName} (Schedule ${med.schedule}) — enter Doctor & Patient Name before checkout.`);
  } else {
    showToast(`Added ${med.brandName} (FEFO Batch ${best.batchNo})`);
  }
});

$("ph-btn-find-salt")?.addEventListener("click", () => {
  const med = medicines.find((m) => m.id === $("ph-sale-med")?.value);
  const box = $("ph-salt-box");
  if (!med || !box) return;
  const res = findSaltSubstitutes(medicines, med);
  box.style.display = "block";
  box.innerHTML = `<strong>Same-Salt Substitutes for ${escapeHtml(med.brandName)} (${escapeHtml(med.saltComposition)}):</strong><br>`
    + `<div style="color:#9A3412;font-weight:700;margin:3px 0;">${escapeHtml(res.rule6511aWarning)}</div>`
    + (res.substitutes.length
      ? res.substitutes.map((s) => `• <strong>${escapeHtml(s.brandName)}</strong> (${escapeHtml(s.manufacturer)}) · ₹${s.mrpPerStrip}/strip · Batch <code>${escapeHtml(s.bestBatchNo)}</code> (${s.availableUnits} u)`).join("<br>")
      : "No alternate brands with identical salt currently in stock.");
});

$("ph-btn-clear-cart")?.addEventListener("click", () => {
  cartLines = [];
  renderCartAndTotals();
  showToast("Cleared billing cart.");
});

$("ph-btn-complete-sale")?.addEventListener("click", () => {
  if (!cartLines.length) { showToast("Add at least 1 medicine to the bill."); return; }
  const bill = computePharmaSaleBill({
    billNo: `PH-${getPharmaTodayIstIso().replace(/-/g, "")}-${String(salesHistory.length + 1).padStart(3, "0")}`,
    tillId: $("ph-till-select")?.value || "TILL-1",
    patientName: $("ph-sale-patient")?.value || "Walk-in Patient",
    patientPhone: $("ph-sale-phone")?.value || "",
    patientAddress: $("ph-sale-addr")?.value || "",
    doctorName: $("ph-sale-doctor")?.value || "",
    pharmacistName: storeProfile.pharmacistName,
    pharmacistRegNo: storeProfile.pharmacistRegNo,
    hasForm20F: storeProfile.hasForm20F,
    isCompositionDealer: storeProfile.isCompositionDealer,
    discountPct: $("ph-sale-disc")?.value || 0,
    lines: cartLines
  });
  if (!bill.valid) {
    showToast(bill.errors[0] || "Cannot complete bill — check statutory requirements.");
    return;
  }
  // Deduct FEFO units from batches
  for (const line of bill.lines) {
    const med = medicines.find((m) => m.id === line.medicineId);
    const batch = med?.batches?.find((b) => b.batchNo === line.batchNo);
    if (batch) batch.qtyUnits = Math.max(0, Number(batch.qtyUnits || 0) - line.totalUnitsDeducted);
  }
  bill.paymentMode = $("ph-sale-paymode")?.value || "UPI";
  if (pendingRxAttachment) { bill.rxAttachment = { ...pendingRxAttachment, billNo: bill.billNo }; pendingRxAttachment = null; if ($("ph-rx-photo-status")) { $("ph-rx-photo-status").className = "ph-badge"; $("ph-rx-photo-status").textContent = "No Rx Photo"; } }
  const qRes = enqueueOfflinePharmaTxn(offlineQueue, { idempotencyKey: bill.billNo, appId: "pharma", tillId: bill.tillId, txnType: "SALE_BILL", amountInr: bill.grandTotalInr, payloadSummary: `${bill.billNo} · ${bill.patientName}` });
  offlineQueue = qRes.queue;
  saveOfflineQueueToIdb(storeKey("offline_q"), offlineQueue);
  salesHistory.unshift(bill);
  if (bill.scheduleH1Entries.length) h1Register.unshift(...bill.scheduleH1Entries);
  lastCompletedBill = bill;
  cartLines = [];
  saveState();
  populateMedicineSelect($("ph-sale-search")?.value || "");
  renderCartAndTotals();
  const waBtn = $("ph-btn-wa-bill");
  if (waBtn) {
    const txt = `*${storeProfile.shopName}* — Pharmacy Bill *${bill.billNo}*\nPatient: ${bill.patientName}\nItems: ${bill.lineCount} · Net Payable: *${formatInr(bill.grandTotalInr)}* (${bill.paymentMode})\nDL: ${storeProfile.dlForm20} / ${storeProfile.dlForm21}`;
    waBtn.href = buildWhatsAppUrl(bill.patientPhone, txt);
    waBtn.style.display = "inline-flex";
  }
  showToast(`Saved ${bill.billNo} (${formatInr(bill.grandTotalInr)}) & updated FEFO stock${bill.scheduleH1Entries.length ? " + Schedule H1 Register" : ""}!`);
});

$("ph-btn-print-last")?.addEventListener("click", () => {
  const bill = lastCompletedBill || salesHistory[0];
  if (!bill) { showToast("Complete a bill first to print Rule 65(4) Cash Memo."); return; }
  printHtmlViaHiddenIframe(buildPharmaInvoicePrintableHtml({ store: storeProfile, bill }));
});

// ---- Tab 2: Intelligent Stockist Purchase Entry ----
$("ph-btn-post-purchase")?.addEventListener("click", () => {
  const res = computePharmaPurchaseEntry({
    supplierName: $("ph-pur-sup")?.value || "",
    supplierGstin: $("ph-pur-gstin")?.value || "",
    supplierDlNo: $("ph-pur-dl")?.value || "",
    invoiceNo: $("ph-pur-inv")?.value || "",
    lines: [{
      brandName: $("ph-pur-brand")?.value || "",
      saltComposition: $("ph-pur-salt")?.value || "",
      batchNo: $("ph-pur-batch")?.value || "",
      expiryDate: $("ph-pur-exp")?.value || "",
      packSize: Number($("ph-pur-pack")?.value || 10),
      billedStrips: Number($("ph-pur-qty")?.value || 1),
      freeStrips: Number($("ph-pur-free")?.value || 0),
      ptrPerStrip: Number($("ph-pur-ptr")?.value || 0),
      mrpPerStrip: Number($("ph-pur-mrp")?.value || 0),
      gstRate: Number($("ph-pur-gst")?.value ?? 5),
      schedule: $("ph-pur-sched")?.value || "OTC",
      coldChain: $("ph-pur-cold")?.value === "1"
    }]
  });
  if (!res.valid) {
    if ($("ph-pur-badge")) { $("ph-pur-badge").className = "ph-badge err"; $("ph-pur-badge").textContent = "Rejected"; }
    showToast(res.errors[0] || "Check purchase fields.");
    return;
  }
  const ln = res.lines[0];
  let med = medicines.find((m) => m.brandName.toLowerCase() === ln.brandName.toLowerCase());
  if (!med) {
    med = {
      id: `med_${Date.now()}`, sku: ln.brandName.slice(0, 8).toUpperCase().replace(/\s+/g, ""),
      brandName: ln.brandName, saltComposition: ln.saltComposition, manufacturer: res.supplierName,
      hsn: ln.hsn, gstRate: ln.gstRate, schedule: ln.schedule, packSize: ln.packSize, unitLabel: "Tabs",
      coldChain: ln.coldChain, rackNo: "NEW", batches: []
    };
    medicines.unshift(med);
  }
  med.batches.push({ batchNo: ln.batchNo, expiryDate: ln.expiryDate, mrpPerStrip: ln.mrpPerStrip, ptrPerStrip: ln.ptrPerStrip, qtyUnits: ln.totalUnitsAdded });
  saveState();
  populateMedicineSelect("");
  if ($("ph-pur-badge")) { $("ph-pur-badge").className = "ph-badge ok"; $("ph-pur-badge").textContent = `Received +${ln.totalUnitsAdded} u · Margin ${ln.retailMarginPct}%`; }
  if ($("ph-pur-result")) {
    $("ph-pur-result").innerHTML = `<div class="ph-row"><span><strong>${escapeHtml(ln.brandName)}</strong> · ${ln.billedStrips}+${ln.freeStrips} Free = <strong>${ln.totalStripsReceived} Strips (${ln.totalUnitsAdded} u)</strong> · True Landed Cost <strong>${formatInr(ln.effectiveCostPerStrip)}/strip</strong> · GST ITC <strong>${formatInr(ln.gstItcInr)}</strong></span><span class="ph-badge ok">Margin ${ln.retailMarginPct}%</span></div>`;
  }
  showToast(`Received ${ln.totalStripsReceived} strips of ${ln.brandName} into FEFO inventory!`);
});

// ---- Tab 3: FEFO Inventory & Expiry Quarantine ----
function renderInventory() {
  const rep = classifyPharmaExpiryStock(medicines);
  if ($("ph-inv-badge")) {
    $("ph-inv-badge").className = `ph-badge ${rep.expiredCount > 0 ? "err" : rep.critical30dCount > 0 ? "warn" : "ok"}`;
    $("ph-inv-badge").textContent = `${rep.expiredCount} Expired · ${rep.critical30dCount} <30d`;
  }
  if ($("ph-inv-kpis")) {
    $("ph-inv-kpis").innerHTML = `
      <div class="ph-kpi"><small>Total Stock Value (PTR)</small><strong>${formatInr(rep.totalStockValueInr)}</strong></div>
      <div class="ph-kpi"><small>Quarantined Expired</small><strong style="color:#B91C1C;">${rep.expiredCount} (${formatInr(rep.expiredValueInr)})</strong></div>
      <div class="ph-kpi"><small>Critical 0–30d</small><strong style="color:#C2410C;">${rep.critical30dCount} batches</strong></div>
      <div class="ph-kpi"><small>Return Window 31–90d</small><strong style="color:#7C3AED;">${rep.returnWindow90dCount} batches</strong></div>
    `;
  }
  const all = [
    ...rep.expired.map((x) => ({ ...x, tag: "EXPIRED — BLOCKED", cls: "err" })),
    ...rep.critical30d.map((x) => ({ ...x, tag: `${x.daysLeft}d CRITICAL`, cls: "warn" })),
    ...rep.returnWindow90d.map((x) => ({ ...x, tag: `${x.daysLeft}d RETURN`, cls: "purple" })),
    ...rep.safe.map((x) => ({ ...x, tag: `${x.daysLeft}d SAFE`, cls: "ok" }))
  ];
  if ($("ph-inv-list")) {
    $("ph-inv-list").innerHTML = all.map((r) => `
      <div class="ph-row">
        <span><strong>${escapeHtml(r.brandName)}</strong> (${escapeHtml(r.saltComposition)}) · Batch <code>${escapeHtml(r.batchNo)}</code> · Exp ${escapeHtml(r.expiryDate)} · Qty <strong>${escapeHtml(r.stripsLabel)}</strong> ${r.coldChain ? '<span class="ph-badge">❄️ 2–8°C</span>' : ""}</span>
        <span class="ph-badge ${r.cls}">${escapeHtml(r.tag)}</span>
      </div>
    `).join("");
  }
}

// ---- Tab 4: Schedule H1 & Cold-Chain Logs ----
function renderStatutory() {
  if ($("ph-h1-badge")) $("ph-h1-badge").textContent = `${h1Register.length} H1 Record(s)`;
  if ($("ph-h1-list")) {
    $("ph-h1-list").innerHTML = h1Register.length
      ? h1Register.map((e) => `
        <div class="ph-row">
          <span><strong>${escapeHtml(e.billDate)}</strong> · <code>${escapeHtml(e.billNo)}</code> · <strong>${escapeHtml(e.drugName)}</strong> (Batch ${escapeHtml(e.batchNo)}, ${escapeHtml(e.qtySupplied)}) · Patient: ${escapeHtml(e.patientName)} · Dr: ${escapeHtml(e.doctorName)}</span>
          <span class="ph-badge err">Sch H1</span>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No Schedule H1 bills recorded yet — bill <strong>Azee 500</strong> or <strong>Augmentin 625</strong> in Tab 1 to auto-populate!</div>';
  }
  if ($("ph-cc-list")) {
    $("ph-cc-list").innerHTML = coldChainLogs.length
      ? coldChainLogs.slice(0, 10).map((c) => `
        <div class="ph-row">
          <span><strong>${escapeHtml(c.unit)}</strong> · ${escapeHtml(c.loggedAt)} · By ${escapeHtml(c.checkedBy)}</span>
          <span class="ph-badge ${c.inRange ? "ok" : "err"}">${c.tempC}°C ${c.inRange ? "SAFE ✔" : "EXCURSION ALERT!"}</span>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">Log morning &amp; evening 2°C–8°C temperature checks above.</div>';
  }
}

$("ph-btn-h1-csv")?.addEventListener("click", () => {
  downloadCsv(`PharmaFlow-Schedule-H1-Register-${getPharmaTodayIstIso()}.csv`, buildScheduleH1RegisterCsv(h1Register));
  showToast("Exported Schedule H1 Register CSV (3-Year Drug Inspector Format)!");
});

$("ph-btn-cc-log")?.addEventListener("click", () => {
  const tempC = Number($("ph-cc-temp")?.value ?? 4.5);
  const inRange = tempC >= 2 && tempC <= 8;
  coldChainLogs.unshift({
    unit: ($("ph-cc-unit")?.value || "Fridge 1").trim(),
    tempC,
    inRange,
    checkedBy: ($("ph-cc-by")?.value || "Pharmacist").trim(),
    loggedAt: new Date().toLocaleString("en-IN")
  });
  saveState();
  if ($("ph-cc-badge")) {
    $("ph-cc-badge").className = `ph-badge ${inRange ? "ok" : "err"}`;
    $("ph-cc-badge").textContent = inRange ? `${tempC}°C Safe` : `${tempC}°C ALERT!`;
  }
  renderStatutory();
  showToast(inRange ? `Logged safe cold-chain reading (${tempC}°C).` : `⚠️ Cold-chain excursion logged (${tempC}°C) — inspect insulin/vaccines!`);
});

// ---- Tab 5: Chronic Refills, Day-Close & Drug License Setup ----
function renderRefillsAndDayClose() {
  const today = getPharmaTodayIstIso();
  const todayBills = salesHistory.filter((b) => b.billDate === today);
  const todaySales = todayBills.reduce((s, b) => s + Number(b.grandTotalInr || 0), 0);
  const todayTax = todayBills.reduce((s, b) => s + Number(b.totalCgstInr || 0) + Number(b.totalSgstInr || 0), 0);
  if ($("ph-day-kpis")) {
    $("ph-day-kpis").innerHTML = `
      <div class="ph-kpi"><small>Today's Bills</small><strong>${todayBills.length}</strong></div>
      <div class="ph-kpi"><small>Today's Sales</small><strong style="color:#1D4ED8;">${formatInr(todaySales)}</strong></div>
      <div class="ph-kpi"><small>GST 2.0 Collected</small><strong style="color:#7C3AED;">${formatInr(todayTax)}</strong></div>
      <div class="ph-kpi"><small>Sch H1 Entries</small><strong style="color:#B91C1C;">${h1Register.length}</strong></div>
    `;
  }
  const sampleRefills = [
    { patientName: "Suresh Hegde", phone: "9876543210", meds: "Lantus SoloStar + Telma 40", due: addDaysIso(today, 2) },
    { patientName: "Meenakshi Iyer", phone: "9876500001", meds: "Thyronorm 50mcg + Pan 40", due: addDaysIso(today, 4) }
  ];
  if ($("ph-refill-list")) {
    $("ph-refill-list").innerHTML = sampleRefills.map((r) => {
      const wa = buildWhatsAppUrl(r.phone, buildPharmaRefillWhatsAppText({ shopName: storeProfile.shopName, patientName: r.patientName, medicineList: r.meds, nextDueDate: r.due }));
      return `<div class="ph-row"><span><strong>${escapeHtml(r.patientName)}</strong> · ${escapeHtml(r.meds)} · Due <strong>${escapeHtml(r.due)}</strong></span><a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="ph-btn" style="padding:5px 10px;min-height:32px;">💬 WA Refill</a></div>`;
    }).join("");
  }
  if ($("ph-dl-shop")) $("ph-dl-shop").value = storeProfile.shopName || "";
  if ($("ph-dl-addr")) $("ph-dl-addr").value = storeProfile.address || "";
  if ($("ph-dl-20")) $("ph-dl-20").value = storeProfile.dlForm20 || "";
  if ($("ph-dl-21")) $("ph-dl-21").value = storeProfile.dlForm21 || "";
  if ($("ph-dl-20f")) $("ph-dl-20f").value = storeProfile.hasForm20F ? "1" : "0";
  if ($("ph-dl-pharm")) $("ph-dl-pharm").value = storeProfile.pharmacistName || "";
  if ($("ph-dl-reg")) $("ph-dl-reg").value = storeProfile.pharmacistRegNo || "";
  if ($("ph-dl-gstin")) $("ph-dl-gstin").value = storeProfile.gstin || "";
  if ($("ph-dl-comp")) $("ph-dl-comp").value = storeProfile.isCompositionDealer ? "1" : "0";
}

$("ph-btn-save-dl")?.addEventListener("click", () => {
  storeProfile = {
    shopName: ($("ph-dl-shop")?.value || "PharmaFlow Pharmacy").trim(),
    address: ($("ph-dl-addr")?.value || "").trim(),
    dlForm20: ($("ph-dl-20")?.value || "").trim().toUpperCase(),
    dlForm21: ($("ph-dl-21")?.value || "").trim().toUpperCase(),
    hasForm20F: $("ph-dl-20f")?.value === "1",
    pharmacistName: ($("ph-dl-pharm")?.value || "").trim(),
    pharmacistRegNo: ($("ph-dl-reg")?.value || "").trim().toUpperCase(),
    gstin: ($("ph-dl-gstin")?.value || "").trim().toUpperCase(),
    isCompositionDealer: $("ph-dl-comp")?.value === "1"
  };
  saveState();
  renderCartAndTotals();
  showToast("Saved Pharmacy Drug License & Pharmacist Profile (printed on all bills)!");
});


// ---- Tab 6: Multi-Stockist B2B Marketplace & 1-Tap Auto-GRN (v66.0) ----
function loadSharedB2bState() {
  try {
    const raw = JSON.parse(localStorage.getItem(PHARMA_B2B_SHARED_STORAGE_KEY) || "null");
    if (raw && Array.isArray(raw.distributors) && Array.isArray(raw.listings)) {
      b2bNet = raw;
      return;
    }
  } catch {}
  b2bNet = createStarterPharmaB2bNetwork();
  saveSharedB2bState();
}

function saveSharedB2bState() {
  try {
    if (b2bNet) localStorage.setItem(PHARMA_B2B_SHARED_STORAGE_KEY, JSON.stringify(b2bNet));
  } catch {}
}

function renderRetailB2bMarket() {
  loadSharedB2bState();
  const q = $("ph-b2b-search")?.value || "";
  const cmp = compareMultiStockistCatalog({ listings: b2bNet.listings, query: q });
  const listEl = $("ph-b2b-compare-list");
  if (listEl) {
    listEl.innerHTML = cmp.results.length
      ? cmp.results.map((r) => `
        <div class="ph-row">
          <span>
            <strong>${escapeHtml(r.brandName)}</strong> (${escapeHtml(r.saltComposition)}) · <strong>${escapeHtml(r.distributorName)}</strong><br>
            <span style="font-size:11.5px;color:#475569;">PTR ${formatInr(r.ptrPerStrip)} · Scheme <strong>${escapeHtml(r.schemeLabel)}</strong> · Eff Landed <strong>${formatInr(r.effectiveNetLandedPerStrip)}/str</strong> · Exp ${escapeHtml(r.expiryDate)} (${r.daysToExpiry}d) · Margin ${r.retailerMarginPct}%</span>
            ${r.isBestRate ? '<span class="ph-badge ok">🏆 Best Rate</span>' : ""}
            ${r.isLongestExpiry ? '<span class="ph-badge purple">📅 Longest Expiry</span>' : ""}
            ${r.coldChain ? '<span class="ph-badge">❄️ 2–8°C</span>' : ""}
          </span>
          <button type="button" class="ph-btn primary" data-ph-b2b-add="${escapeHtml(r.listingId)}" style="padding:5px 10px;min-height:34px;">➕ Add</button>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No matching stockist listings found.</div>';
    listEl.querySelectorAll("[data-ph-b2b-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lid = btn.getAttribute("data-ph-b2b-add");
        const lst = b2bNet.listings.find((x) => x.listingId === lid);
        if (!lst) return;
        const qty = Math.max(1, Math.round(Number($("ph-b2b-qty")?.value || 10)));
        b2bCart.push({ ...lst, billedStrips: qty });
        renderRetailB2bMarket();
        showToast(`Added ${qty} strips of ${lst.brandName} from ${lst.distributorName} to Split-Cart!`);
      });
    });
  }

  if ($("ph-b2b-cart-badge")) $("ph-b2b-cart-badge").textContent = `${b2bCart.length} item(s)`;
  if ($("ph-b2b-cart-list")) {
    $("ph-b2b-cart-list").innerHTML = b2bCart.length
      ? b2bCart.map((c, idx) => `<div class="ph-row"><span><strong>${escapeHtml(c.brandName)}</strong> · ${c.billedStrips} str from <strong>${escapeHtml(c.distributorName)}</strong> (PTR ${formatInr(c.ptrPerStrip)})</span><button type="button" class="ph-btn" data-ph-b2b-rm="${idx}" style="padding:3px 8px;min-height:28px;">✕</button></div>`).join("")
      : '<div style="font-size:12px;color:#64748B;">Tap <strong>➕ Add</strong> on medicines from 1 or more stockists above to create a unified multi-stockist checkout.</div>';
    $("ph-b2b-cart-list").querySelectorAll("[data-ph-b2b-rm]").forEach((b) => {
      b.addEventListener("click", () => { b2bCart.splice(Number(b.getAttribute("data-ph-b2b-rm")), 1); renderRetailB2bMarket(); });
    });
  }

  const ords = Array.isArray(b2bNet.orders) ? b2bNet.orders : [];
  if ($("ph-b2b-ord-badge")) $("ph-b2b-ord-badge").textContent = `${ords.length} PO(s)`;
  if ($("ph-b2b-orders-list")) {
    $("ph-b2b-orders-list").innerHTML = ords.length
      ? ords.map((o) => `
        <div class="ph-row">
          <span>
            <code>${escapeHtml(o.id)}</code> · <strong>${escapeHtml(o.distributorName)}</strong> · ${o.totalStrips} Strips · <strong>${formatInr(o.grandTotalInr)}</strong>
            ${o.dispatchedInvoiceNo ? `· Inv <code>${escapeHtml(o.dispatchedInvoiceNo)}</code>` : ""}
            <span class="ph-badge ${o.status === "RECEIVED_GRN" ? "ok" : o.status === "DISPATCHED" ? "purple" : "warn"}">${escapeHtml(o.status)}</span>
          </span>
          ${o.status === "DISPATCHED" && !o.grnPosted
            ? `<button type="button" class="ph-btn orange" data-ph-b2b-grn="${escapeHtml(o.id)}" style="padding:5px 10px;min-height:34px;">📥 1-Tap Auto-GRN</button>`
            : `<span style="font-size:11.5px;color:#64748B;">${o.status === "PLACED" ? "Awaiting Stockist Dispatch in PharmaDistFlow-ERP" : "Posted to FEFO Stock ✔"}</span>`}
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No B2B Purchase Orders placed yet. Place a split PO above — it appears live in PharmaDistFlow-ERP Tab 6!</div>';
    $("ph-b2b-orders-list").querySelectorAll("[data-ph-b2b-grn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const oid = btn.getAttribute("data-ph-b2b-grn");
        const ordIdx = b2bNet.orders.findIndex((x) => x.id === oid);
        if (ordIdx < 0) return;
        const grn = receiveDispatchedOrderIntoRetailerStock({ order: b2bNet.orders[ordIdx], existingMedicines: medicines });
        if (!grn.valid) { showToast(grn.errors[0] || "Auto-GRN failed."); return; }
        medicines = grn.updatedMedicines;
        b2bNet.orders[ordIdx] = grn.receivedOrder;
        saveState();
        saveSharedB2bState();
        populateMedicineSelect($("ph-sale-search")?.value || "");
        renderInventory();
        renderRetailB2bMarket();
        showToast(`✔ 1-Tap Auto-GRN complete! Added ${grn.unitsAddedTotal} retail units & booked ${formatInr(grn.totalGstItcBookedInr)} GST ITC!`);
      });
    });
  }

  const recon = computePharmaB2bLedgerReconciliation({
    distributors: b2bNet.distributors, orders: ords, payments: b2bNet.payments, creditNotes: b2bNet.creditNotes
  });
  if ($("ph-b2b-ledger-list")) {
    $("ph-b2b-ledger-list").innerHTML = recon.rows.map((r) => `
      <div class="ph-row">
        <span><strong>${escapeHtml(r.distributorName)}</strong> · Billed ${formatInr(r.billedInr)} · Paid ${formatInr(r.paidInr)} · Limit ${formatInr(r.creditLimitInr)} (${r.utilizationPct}%)</span>
        <span><strong>Net Payable: ${formatInr(r.netBalanceInr)}</strong> <span class="ph-badge ${r.status === "RECONCILED_OK" ? "ok" : "warn"}">${escapeHtml(r.status)}</span></span>
      </div>
    `).join("");
  }
}

$("ph-b2b-search")?.addEventListener("input", renderRetailB2bMarket);
$("ph-b2b-btn-clear-cart")?.addEventListener("click", () => { b2bCart = []; renderRetailB2bMarket(); });
$("ph-b2b-btn-place-pos")?.addEventListener("click", () => {
  loadSharedB2bState();
  const retProfile = {
    ...b2bNet.retailer,
    shopName: storeProfile.shopName,
    dlForm20: storeProfile.dlForm20,
    dlForm21: storeProfile.dlForm21,
    gstin: storeProfile.gstin
  };
  const split = splitMultiStockistPharmaCart({
    retailer: retProfile,
    distributors: b2bNet.distributors,
    cartItems: b2bCart,
    orderSeqStart: (b2bNet.orders?.length || 0) + 1
  });
  if (!split.valid) { showToast(split.errors[0] || "Cannot place B2B PO."); return; }
  b2bNet.orders = [...split.orders, ...(b2bNet.orders || [])];
  b2bCart = [];
  saveSharedB2bState();
  renderRetailB2bMarket();
  showToast(`🚀 Placed ${split.distributorCount} split PO(s) totaling ${formatInr(split.grandCheckoutTotalInr)} — open PharmaDistFlow-ERP Tab 6 to dispatch!`);
});
$("ph-b2b-btn-ledger-csv")?.addEventListener("click", () => {
  loadSharedB2bState();
  const recon = computePharmaB2bLedgerReconciliation({ distributors: b2bNet.distributors, orders: b2bNet.orders, payments: b2bNet.payments, creditNotes: b2bNet.creditNotes });
  downloadCsv(`PharmaRetailFlow-B2B-Ledger-${getPharmaTodayIstIso()}.csv`, buildPharmaB2bLedgerCsv(recon));
  showToast("Exported Shared Multi-Stockist B2B Ledger CSV!");
});


// ---- Phase 4: Rx Photo Compression, GS1 Scanner, Rule 55 Branch Transfers & Offline Queue (v67.0) ----
function loadPhase4LocalState() {
  try {
    branchTransfers = JSON.parse(localStorage.getItem(storeKey("branch_tr")) || "[]");
    offlineQueue = JSON.parse(localStorage.getItem(storeKey("offline_q")) || "[]");
  } catch { branchTransfers = []; offlineQueue = []; }
}

function savePhase4LocalState() {
  try { localStorage.setItem(storeKey("branch_tr"), JSON.stringify(branchTransfers.slice(0, 100))); } catch {}
  saveOfflineQueueToIdb(storeKey("offline_q"), offlineQueue);
}

$("ph-rx-photo-input")?.addEventListener("change", (ev) => {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxW = 720;
      const scale = Math.min(1, maxW / (img.width || maxW));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressedUrl = canvas.toDataURL("image/jpeg", 0.62);
      const chk = validateAndBuildRxAttachment({
        fileName: file.name,
        mimeType: "image/jpeg",
        sizeBytes: Math.round((compressedUrl.length * 3) / 4),
        dataUrl: compressedUrl,
        doctorName: $("ph-sale-doctor")?.value || "",
        patientName: $("ph-sale-patient")?.value || ""
      });
      if (!chk.valid) { showToast(chk.errors[0]); return; }
      pendingRxAttachment = chk.attachment;
      if ($("ph-rx-photo-status")) {
        $("ph-rx-photo-status").className = "ph-badge ok";
        $("ph-rx-photo-status").textContent = `Rx Attached (${Math.round(chk.attachment.sizeBytes / 1024)} KB · ${chk.attachment.rxHash})`;
      }
      showToast(`Attached compressed Rx photo (${Math.round(chk.attachment.sizeBytes / 1024)} KB)!`);
    };
    img.src = String(reader.result || "");
  };
  reader.readAsDataURL(file);
});

function handleParsedGs1Retail(rawCode) {
  const parsed = parsePharmaGs1OrBarcode(rawCode);
  const match = matchScannedCodeToCatalog(parsed, medicines);
  const out = $("ph-gs1-output");
  if (!parsed.valid) { showToast(parsed.error || "Unrecognized code."); return; }
  if (out) {
    out.innerHTML = `<div class="ph-row"><span>Format: <strong>${escapeHtml(parsed.format)}</strong> · GTIN <code>${escapeHtml(parsed.gtin || "—")}</code> · Batch <code>${escapeHtml(parsed.batchNo || "—")}</code> · Exp <strong>${escapeHtml(parsed.expiryDate || "—")}</strong> ${match.matched ? `· Matched: <strong>${escapeHtml(match.medicine.brandName)}</strong>` : "· Ready for Purchase Entry"}</span><span class="ph-badge ${match.expiredWarning ? "err" : "ok"}">${match.expiredWarning ? "EXPIRED BLOCK!" : "PARSED ✔"}</span></div>`;
  }
  if (parsed.batchNo && $("ph-pur-batch")) $("ph-pur-batch").value = parsed.batchNo;
  if (parsed.expiryDate && $("ph-pur-exp")) $("ph-pur-exp").value = parsed.expiryDate;
  if (match.matched && $("ph-sale-med")) $("ph-sale-med").value = match.medicine.id;
  showToast(match.matched ? `Scanned ${match.medicine.brandName} (Batch ${parsed.batchNo || "FEFO"})!` : `Parsed GS1 Batch ${parsed.batchNo || parsed.sku} — pre-filled Purchase!`);
}

$("ph-btn-parse-gs1")?.addEventListener("click", () => handleParsedGs1Retail($("ph-gs1-input")?.value || ""));
$("ph-btn-cam-scan")?.addEventListener("click", async () => {
  const vid = $("ph-scan-video");
  if (vid) vid.style.display = "block";
  if ($("ph-btn-cam-stop")) $("ph-btn-cam-stop").style.display = "inline-flex";
  activeCamHandle = await startNativeCameraBarcodeScan({
    videoEl: vid,
    onDetected: (raw) => {
      if ($("ph-gs1-input")) $("ph-gs1-input").value = raw;
      if (vid) vid.style.display = "none";
      if ($("ph-btn-cam-stop")) $("ph-btn-cam-stop").style.display = "none";
      handleParsedGs1Retail(raw);
    },
    onStatus: (msg) => { if ($("ph-gs1-output")) $("ph-gs1-output").textContent = msg; }
  });
});
$("ph-btn-cam-stop")?.addEventListener("click", () => {
  activeCamHandle?.stop?.();
  if ($("ph-scan-video")) $("ph-scan-video").style.display = "none";
  if ($("ph-btn-cam-stop")) $("ph-btn-cam-stop").style.display = "none";
});

function renderPhase4ChainAndOffline() {
  loadPhase4LocalState();
  const trSel = $("ph-tr-med");
  if (trSel) {
    trSel.innerHTML = medicines.map((m) => {
      const best = selectBestFefoBatch(m.batches, 1);
      return `<option value="${escapeHtml(m.id)}">${escapeHtml(m.brandName)} — ${best ? `Batch ${best.batchNo} (Exp ${best.expiryDate})` : "NO VALID STOCK"}</option>`;
    }).join("");
  }
  if ($("ph-tr-badge")) $("ph-tr-badge").textContent = `${branchTransfers.length} Transfer(s)`;
  if ($("ph-tr-list")) {
    $("ph-tr-list").innerHTML = branchTransfers.length
      ? branchTransfers.map((tr) => `
        <div class="ph-row">
          <span><code>${escapeHtml(tr.id)}</code> · ${escapeHtml(tr.fromBranch)} → <strong>${escapeHtml(tr.toBranch)}</strong> · ${tr.totalUnits} u · <strong>${formatInr(tr.grandTotalInr)}</strong> <span class="ph-badge ${tr.status === "TRANSFER_RECEIVED" ? "ok" : "warn"}">${escapeHtml(tr.status)}</span></span>
          <span style="display:flex;gap:5px;">
            <button type="button" class="ph-btn" data-ph-tr-print="${escapeHtml(tr.id)}" style="padding:4px 8px;min-height:30px;">🖨️ Rule 55</button>
            ${tr.status === "TRANSFER_DISPATCHED" ? `<button type="button" class="ph-btn primary" data-ph-tr-rcv="${escapeHtml(tr.id)}" style="padding:4px 8px;min-height:30px;">📥 Receive</button>` : ""}
          </span>
        </div>
      `).join("")
      : '<div style="font-size:12px;color:#64748B;">No inter-branch Rule 55 stock transfers yet.</div>';
    $("ph-tr-list").querySelectorAll("[data-ph-tr-print]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tr = branchTransfers.find((x) => x.id === btn.getAttribute("data-ph-tr-print"));
        if (tr) printHtmlViaHiddenIframe(buildRule55ChallanPrintableHtml({ transfer: tr }));
      });
    });
    $("ph-tr-list").querySelectorAll("[data-ph-tr-rcv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.getAttribute("data-ph-tr-rcv");
        const idx = branchTransfers.findIndex((x) => x.id === tid);
        if (idx < 0) return;
        const r = receivePharmaBranchTransfer({ transfer: branchTransfers[idx] });
        if (!r.valid) { showToast(r.errors[0]); return; }
        branchTransfers[idx] = r.receivedTransfer;
        savePhase4LocalState();
        renderPhase4ChainAndOffline();
        showToast(`✔ Branch transfer ${tid} received & reconciled!`);
      });
    });
  }

  const sum = summarizeOfflineSyncQueue(offlineQueue);
  if ($("ph-off-badge")) {
    $("ph-off-badge").className = `ph-badge ${sum.pendingCount > 0 ? "warn" : "ok"}`;
    $("ph-off-badge").textContent = `${navigator.onLine ? "Online" : "Offline"} · ${sum.pendingCount} Pending`;
  }
  if ($("ph-off-kpis")) {
    $("ph-off-kpis").innerHTML = `
      <div class="ph-kpi"><small>Pending Offline Queue</small><strong style="color:#C2410C;">${sum.pendingCount}</strong></div>
      <div class="ph-kpi"><small>Synced Transactions</small><strong style="color:#15803D;">${sum.syncedCount}</strong></div>
      <div class="ph-kpi"><small>Pending Value</small><strong>${formatInr(sum.pendingValueInr)}</strong></div>
      <div class="ph-kpi"><small>Active Tills Queued</small><strong>${sum.activeTillCount}</strong></div>
    `;
  }
  if ($("ph-off-list")) {
    $("ph-off-list").innerHTML = offlineQueue.slice(0, 8).map((q) => `
      <div class="ph-row"><span><code>${escapeHtml(q.idempotencyKey)}</code> · ${escapeHtml(q.tillId)} · ${escapeHtml(q.payloadSummary)} · ${formatInr(q.amountInr)}</span><span class="ph-badge ${q.status === "SYNCED" ? "ok" : "warn"}">${escapeHtml(q.status)}</span></div>
    `).join("") || '<div style="font-size:12px;color:#64748B;">Complete a sale bill in Tab 1 to see idempotent IndexedDB multi-till sync logs here.</div>';
  }
}

$("ph-btn-create-tr")?.addEventListener("click", () => {
  const med = medicines.find((m) => m.id === $("ph-tr-med")?.value);
  if (!med) return;
  const qty = Math.max(1, Math.round(Number($("ph-tr-qty")?.value || 1)));
  const best = selectBestFefoBatch(med.batches, qty * Math.max(1, med.packSize || 1));
  if (!best) { showToast("Insufficient valid FEFO stock for branch transfer."); return; }
  const res = createPharmaBranchTransfer({
    transferNo: `R55-${getPharmaTodayIstIso().replace(/-/g, "")}-${String(branchTransfers.length + 1).padStart(2, "0")}`,
    fromBranch: $("ph-tr-from")?.value || "Main Store",
    toBranch: $("ph-tr-to")?.value || "Branch 2",
    fromGstin: storeProfile.gstin,
    isInterGstin: $("ph-tr-gstmode")?.value === "1",
    lines: [{
      sku: med.sku, brandName: med.brandName, saltComposition: med.saltComposition, hsn: med.hsn,
      schedule: med.schedule, coldChain: med.coldChain, batchNo: best.batchNo, expiryDate: best.expiryDate,
      packSize: med.packSize, qtyStrips: qty, ptrPerStrip: best.ptrPerStrip, mrpPerStrip: best.mrpPerStrip, gstRate: med.gstRate
    }]
  });
  if (!res.valid) { showToast(res.errors[0]); return; }
  best.qtyUnits = Math.max(0, Number(best.qtyUnits || 0) - qty * Math.max(1, med.packSize || 1));
  branchTransfers.unshift(res.transfer);
  saveState();
  savePhase4LocalState();
  renderPhase4ChainAndOffline();
  showToast(`🚚 Dispatched Rule 55 Challan ${res.transfer.id} (${formatInr(res.transfer.grandTotalInr)})!`);
});

$("ph-btn-push-exp-claim")?.addEventListener("click", () => {
  const rep = classifyPharmaExpiryStock(medicines);
  const candidates = [...rep.expired, ...rep.critical30d, ...rep.returnWindow90d];
  const res = buildNearExpiryB2bReturnClaim({
    retailerName: storeProfile.shopName,
    retailerDl: storeProfile.dlForm20,
    entries: candidates
  });
  if (!res.valid) { showToast(res.errors[0]); return; }
  try {
    const shared = JSON.parse(localStorage.getItem(PHARMA_PHASE4_SHARED_KEY) || '{"expiryClaims":[]}');
    shared.expiryClaims = [res.claim, ...(Array.isArray(shared.expiryClaims) ? shared.expiryClaims : [])].slice(0, 50);
    localStorage.setItem(PHARMA_PHASE4_SHARED_KEY, JSON.stringify(shared));
  } catch {}
  showToast(`↩️ Submitted Expiry Claim ${res.claim.id} (${res.claim.batchCount} batches · ${formatInr(res.claim.totalEstimatedCreditInr)}) to PharmaDistFlow-ERP!`);
});

$("ph-btn-off-sync")?.addEventListener("click", () => {
  const res = markOfflineQueueSynced(offlineQueue);
  offlineQueue = res.queue;
  savePhase4LocalState();
  renderPhase4ChainAndOffline();
  showToast(res.syncedCount > 0 ? `✔ Synced ${res.syncedCount} offline multi-till transaction(s) cleanly!` : "All till transactions are already synced.");
});

// ---- Boot & FlowVerseBridge SSO Hook (ALWAYS LAST — Zero Cross-Function TDZ!) ----
function applyBridge(br) {
  if (!br) return;
  activeWsUid = br.workspaceUid || br.uid || "local";
  if (br.companyName) {
    activeCompanyName = String(br.companyName).trim();
    if ($("ph-org-title")) $("ph-org-title").textContent = `· ${activeCompanyName}`;
    if (!localStorage.getItem(storeKey("profile"))) storeProfile.shopName = activeCompanyName;
  }
  loadState();
  populateMedicineSelect("");
  renderCartAndTotals();
  renderInventory();
  renderStatutory();
  renderRefillsAndDayClose();
  renderRetailB2bMarket();
  renderPhase4ChainAndOffline();
}

window.addEventListener("flowverse:ready", (ev) => applyBridge(ev?.detail || window.FlowVerseBridge));
if (window.FlowVerseBridge) applyBridge(window.FlowVerseBridge);
else applyBridge({ workspaceUid: "local" });
