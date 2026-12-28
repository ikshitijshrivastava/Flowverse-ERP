// FlowVerse RetailFlow Commercial Fast POS, Barcode, Loyalty, Exchange & Multi-Store StockFlow Client (v29.0.0)
// Guarantees:
//   - Hydrates directly from FlowVerseBridge SSO (zero second login, zero anonymous auth clobber!)
//   - 3-mode Barcode Scanning: USB/BT Keyboard Wedge, Android Chrome Camera BarcodeDetector & Instant Tile Tap
//   - Every POS Bill, Return, Exchange, Purchase GRN & Store Transfer runs inside atomic Firestore `runTransaction`
//   - Synchronized in real time with StockFlow (`sf_orgs/{orgId}`): prevents negative stock & duplicate bills
//   - Cash/UPI/Card/Split Reconciliation, Role Discount Caps, Loyalty Points, Daily Cash Close Z-Report, Android Thermal/RawBT Print
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  collection,
  getDocs,
  writeBatch,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_VERSION,
  WORKSPACE_STAFF_ROLES,
  hasRetailFlowPermission,
  getMaxAllowedRetailDiscountPct,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
import {
  round2,
  round4,
  normalizeBarcode,
  buildDeterministicRetailId,
  parseRetailGstin,
  findItemByBarcodeOrSku,
  computeRetailCartTotals,
  validateRetailPayment,
  computeRetailReturnOrExchange,
  computeDailyCashClose,
  computeRetailReplenishment,
  computeRetailProfitabilityReport,
  buildRetailGstnExports,
  buildRetailTallyXml
} from "/retail/retail-engine.js";
import {
  playScanBeep,
  createAndroidCameraScanner,
  printRetailThermalReceipt
} from "/retail/barcode-scanner.js";
import { generateQrSvg } from "/restaurant/qr-svg.js";
import { buildUpiUri } from "/restaurant/thermal-print.js";
import {
  isLikelyOfflineError,
  enqueueOfflineOp,
  listOfflineOps,
  removeOfflineOp,
  mountOfflineQueuePill
} from "/flowverse-offline-queue.js";
import {
  applyStockMovementToItem,
  buildBatchDocId,
  isBatchExpired
} from "/stock/stock-engine.js";

const app = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

let bridge = null;
let orgId = "";
let staffRole = "workspace_owner";
let isAdmin = false;
let isReadOnly = false;
let activeTab = "pos";
let activeStoreId = "WH-MAIN";
let selectedPayMode = "CASH";

let storeCfg = {
  name: "FlowVerse Retail",
  gstin: "",
  stateCode: "29",
  upiId: "",
  address: "",
  footer: "Thank you for shopping with us! Visit again."
};

// Runtime State
let sfStores = [];
let sfItems = [];
let sfBatches = [];
let bills = [];
let returnsList = [];
let purchases = [];
let promotions = [];
let customers = [];
let dayCloses = [];
let auditLogs = [];

// POS Cart State
let cart = [];
let cartSessionId = makeId("cart");
let heldCart = null;
let activeCustomer = null;
let cameraScanner = null;
let offlineQueueCtrl = null;

function can(permKey) {
  return hasRetailFlowPermission(staffRole, permKey, isAdmin);
}

function maxExtraDiscPct() {
  return getMaxAllowedRetailDiscountPct(staffRole, isAdmin);
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function todayIsoIst() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function showToast(msg, type = "info") {
  const stack = $("rt-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  t.className = `rt-toast rt-toast-${safe}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safe === "error" ? 7500 : 4800);
}

function flash(msg, type = "info") {
  const el = $("rt-alert");
  if (el) {
    el.className = `rt-alert rt-alert-${type}`;
    el.textContent = msg;
    show("rt-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => { if (el.textContent === msg) hide("rt-alert"); }, 5000);
    }
  }
  showToast(msg, type);
}

async function withRtButton(btn, busyText, fn) {
  if (btn && btn.dataset.rtBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.rtBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const friendly = code.includes("permission")
      ? "Permission denied by server security rules for your role or subscription."
      : code.includes("unavailable") || navigator.onLine === false
      ? "Network offline or unreachable. Reconnect and retry."
      : (err?.message || err?.code || "Unexpected error");
    flash(`Operation failed: ${friendly}`, "error");
  } finally {
    if (btn) {
      delete btn.dataset.rtBusy;
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
}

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

function escCsv(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

async function writeRetailAudit(action, target, summary) {
  if (isReadOnly || !orgId || !bridge) return;
  const entry = {
    action,
    target: String(target || ""),
    summary: String(summary || ""),
    storeId: activeStoreId,
    actorUid: bridge.uid || "",
    actorEmail: bridge.email || "",
    actorRole: staffRole,
    createdAtMs: Date.now(),
    immutableStandard: "MCA_RULE_3_1"
  };
  auditLogs.unshift({ id: makeId("aud"), ...entry });
  try {
    await addDoc(collection(db, "rt_orgs", orgId, "audit_logs"), { ...entry, createdAt: serverTimestamp() });
  } catch (err) {
    console.warn("[RetailFlow Audit]", err);
  }
}

// ===== LOAD RETAILFLOW + LIVE STOCKFLOW COLLECTIONS =====
async function loadCloudData() {
  if (!orgId) return { ok: false, error: "No orgId" };
  try {
    const [
      orgSnap, billSnap, retSnap, purSnap, proSnap, cusSnap, clSnap, audSnap,
      sfWhSnap, sfItSnap, sfBatSnap
    ] = await Promise.all([
      getDoc(doc(db, "rt_orgs", orgId)),
      getDocs(collection(db, "rt_orgs", orgId, "bills")),
      getDocs(collection(db, "rt_orgs", orgId, "returns")),
      getDocs(collection(db, "rt_orgs", orgId, "purchases")),
      getDocs(collection(db, "rt_orgs", orgId, "promotions")),
      getDocs(collection(db, "rt_orgs", orgId, "customers")),
      getDocs(collection(db, "rt_orgs", orgId, "day_closes")),
      getDocs(collection(db, "rt_orgs", orgId, "audit_logs")),
      getDocs(collection(db, "sf_orgs", orgId, "warehouses")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "items")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "batches")).catch(() => null)
    ]);

    if (!orgSnap.exists() && can("manageItems")) {
      await setDoc(doc(db, "rt_orgs", orgId), {
        id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId,
        name: storeCfg.name, gstin: storeCfg.gstin, version: FLOWVERSE_VERSION,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      }, { merge: true });
    }

    bills = billSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    returnsList = retSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    purchases = purSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    promotions = proSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    customers = cusSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.pointsBalance || 0) - (a.pointsBalance || 0));
    dayCloses = clSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    auditLogs = audSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    sfStores = (sfWhSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.code || "").localeCompare(b.code || ""));
    if (!sfStores.length) {
      sfStores = [{ id: "WH-MAIN", code: "WH-MAIN", name: "Main Retail Store", isDefault: true }];
    }
    if (!sfStores.some((s) => s.id === activeStoreId)) activeStoreId = sfStores[0].id;

    sfItems = (sfItSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    sfBatches = (sfBatSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.expiryDate || "9999").localeCompare(b.expiryDate || "9999"));

    populateSelectors();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[RetailFlow Load]", err);
    return { ok: false, error: err?.message || err?.code || "Load failed" };
  }
}

function applyRoleControls() {
  const roleMeta = WORKSPACE_STAFF_ROLES[staffRole] || { label: staffRole };
  $("rt-role-pill").textContent = isAdmin ? "SUPER ADMIN" : (roleMeta.label || staffRole).split(" ")[0].toUpperCase();
  $("rt-disc-cap-lbl").textContent = `Max ${maxExtraDiscPct()}%`;
  $("rt-brand-name").textContent = `${storeCfg.name} — RetailFlow POS`;
  if (isReadOnly) show("rt-ro-banner");

  if (!can("posBilling")) {
    if ($("rt-btn-checkout")) $("rt-btn-checkout").disabled = true;
  }
  if (!can("returnExchange")) {
    $("rt-form-return")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("purchaseGrn")) {
    $("rt-form-grn")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageItems")) {
    $("rt-form-sku")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    if ($("rt-btn-seed-retail")) $("rt-btn-seed-retail").disabled = true;
  }
  if (!can("transferStore")) {
    $("rt-form-store-trf")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("managePromos")) {
    $("rt-form-promo")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("dailyCashClose")) {
    $("rt-form-close")?.querySelectorAll("input, button").forEach((el) => { el.disabled = true; });
  }
}

function populateSelectors() {
  const setSel = (id, html) => {
    const el = $(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = html;
    if (prev && Array.from(el.options).some((o) => o.value === prev)) el.value = prev;
  };

  const stOpts = sfStores.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === activeStoreId ? "selected" : ""}>🏪 ${escapeHtml(s.code || s.id)} — ${escapeHtml(s.name || s.id)}</option>`).join("");
  setSel("rt-store-select", stOpts);
  setSel("rt-trf-src", stOpts);
  setSel("rt-trf-dst", stOpts);
  if ($("rt-trf-dst") && sfStores.length >= 2 && $("rt-trf-dst").value === $("rt-trf-src")?.value) {
    $("rt-trf-dst").value = sfStores[1].id;
  }

  const itOpts = sfItems.length
    ? sfItems.map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.sku || i.id)} · ${escapeHtml(i.name)} (Store: ${Number(i.warehouseStock?.[activeStoreId] || 0)} ${escapeHtml(i.unit || "Pcs")})</option>`).join("")
    : '<option value="">No SKUs yet — tap ⚡ Seed Sample SKUs</option>';
  setSel("rt-grn-item", itOpts);
  setSel("rt-trf-item", itOpts);
  setSel("rt-ex-item", '<option value="">-- Refund Only (No Exchange) --</option>' + itOpts);

  const activeBills = bills.filter((b) => b.status !== "VOIDED");
  setSel("rt-ret-bill", activeBills.length
    ? activeBills.slice(0, 50).map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.billNo)} · ${formatInr(b.grandTotal)} (${escapeHtml(b.dateStr)})</option>`).join("")
    : '<option value="">No settled bills yet</option>');

  if ($("rt-cl-date") && !$("rt-cl-date").value) $("rt-cl-date").value = todayIsoIst();
  populateReturnBillItems();
}

$("rt-store-select")?.addEventListener("change", (ev) => {
  activeStoreId = ev.target.value;
  populateSelectors();
  renderActiveTab();
  flash(`Switched active counter to ${activeStoreId}.`, "info");
});

function switchTab(tab) {
  activeTab = tab;
  ["pos", "bills", "purchase", "stores", "promos", "close", "reports"].forEach((t) => {
    $("ptab-" + t)?.classList.toggle("active", t === tab);
    $("ppane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  renderActiveTab();
}

function renderActiveTab() {
  if (activeTab === "pos") renderPosTab();
  else if (activeTab === "bills") renderBillsAndReturnsTab();
  else if (activeTab === "purchase") renderPurchaseTab();
  else if (activeTab === "stores") renderStoresTab();
  else if (activeTab === "promos") renderPromosTab();
  else if (activeTab === "close") renderDailyCloseTab();
  else if (activeTab === "reports") renderReportsTab();
}

["pos", "bills", "purchase", "stores", "promos", "close", "reports"].forEach((t) => {
  $("ptab-" + t)?.addEventListener("click", () => switchTab(t));
});

// ===== TAB 1: FAST POS & BARCODE SCANNING =====
function addItemToCart(item, qtyToAdd = 1) {
  if (!can("posBilling") || !item) return;
  const storeQty = Number(item.warehouseStock?.[activeStoreId] || 0);
  const existing = cart.find((c) => c.itemId === item.id);
  const nextQty = (existing ? existing.qty : 0) + qtyToAdd;
  if (nextQty > storeQty) {
    playScanBeep(false);
    flash(`Insufficient stock in ${activeStoreId} for "${item.name}": available ${storeQty} ${item.unit || "Pcs"}.`, "error");
    return;
  }
  if (existing) {
    existing.qty = nextQty;
  } else {
    cart.push({
      itemId: item.id,
      sku: item.sku || item.id,
      barcode: item.barcode || "",
      name: item.name,
      hsn: item.hsn || "",
      unit: item.unit || "Pcs",
      gstRate: Number(item.gstRate ?? 5),
      unitPrice: Number(item.saleRate ?? item.purchaseRate ?? 0),
      avgUnitCost: Number(item.avgUnitCost ?? item.purchaseRate ?? 0),
      qty: qtyToAdd
    });
  }
  playScanBeep(true);
  renderCartAndSummary();
}

function handleBarcodeOrSearchSubmit(rawVal) {
  const q = String(rawVal || "").trim();
  if (!q) return;
  const exact = findItemByBarcodeOrSku(q, sfItems);
  if (exact) {
    addItemToCart(exact, 1);
    if ($("rt-scan-input")) $("rt-scan-input").value = "";
    renderProductTiles();
    return;
  }
  playScanBeep(false);
  flash(`Barcode / SKU "${q}" not found in store catalog. Add it under 🏪 Stores & StockFlow.`, "warn");
}

$("rt-scan-input")?.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") {
    ev.preventDefault();
    handleBarcodeOrSearchSubmit(ev.target.value);
  }
});
$("rt-scan-input")?.addEventListener("input", renderProductTiles);

// Android Live Camera Barcode Scanner Modal
$("rt-btn-cam-scan")?.addEventListener("click", async () => {
  show("rt-camera-modal");
  $("rt-cam-status").textContent = "Starting Android camera barcode scanner...";
  if (!cameraScanner) {
    cameraScanner = createAndroidCameraScanner({
      videoEl: $("rt-camera-video"),
      onDetect: (code, fmt) => {
        $("rt-cam-status").textContent = `✔ Scanned (${fmt}): ${code}`;
        handleBarcodeOrSearchSubmit(code);
      },
      onError: (msg) => {
        $("rt-cam-status").textContent = "⚠ " + msg;
      }
    });
  }
  const res = await cameraScanner.start();
  if (res.ok && res.mode === "ANDROID_BARCODE_DETECTOR") {
    $("rt-cam-status").textContent = "🟢 Live Android BarcodeDetector active — hold barcode in frame!";
  }
});

function closeCameraModal() {
  cameraScanner?.stop();
  hide("rt-camera-modal");
}
$("rt-cam-close")?.addEventListener("click", closeCameraModal);
$("rt-camera-modal")?.addEventListener("click", (ev) => {
  if (ev.target === $("rt-camera-modal")) closeCameraModal();
});

function renderProductTiles() {
  const q = ($("rt-scan-input")?.value || "").trim().toLowerCase();
  const filtered = sfItems.filter((i) => !q || `${i.sku || ""} ${i.barcode || ""} ${i.name || ""}`.toLowerCase().includes(q));
  $("rt-catalog-meta").textContent = `Store: ${activeStoreId} · ${filtered.length} product(s) · Tap tile or scan barcode`;

  const grid = $("rt-tile-grid");
  if (!sfItems.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:18px;text-align:center;" class="small-muted">No retail SKUs yet. Tap <strong>⚡ Seed Sample SKUs</strong> above to test instant barcode &amp; POS checkout in 5 seconds!</div>';
    return;
  }
  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:14px;" class="small-muted">No matching products.</div>';
    return;
  }

  grid.innerHTML = filtered.slice(0, 60).map((it) => {
    const qty = Number(it.warehouseStock?.[activeStoreId] || 0);
    const oos = qty <= 0;
    return `
      <div class="sku-tile ${oos ? "oos" : ""}" data-tile-id="${escapeHtml(it.id)}">
        <div>
          <div style="display:flex;justify-content:space-between;gap:4px;font-size:10px;" class="small-muted">
            <span>${escapeHtml(it.sku || "")}</span>
            <span class="badge ${oos ? "b-err" : qty <= Number(it.minStock || 5) ? "b-warn" : "b-ok"}">${oos ? "OUT" : qty}</span>
          </div>
          <strong style="display:block;font-size:13px;margin-top:4px;line-height:1.25;">${escapeHtml(it.name)}</strong>
          ${it.barcode ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">▮▮ ${escapeHtml(it.barcode)}</div>` : ""}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
          <strong style="color:#047857;font-size:14px;">${formatInr(it.saleRate || 0)}</strong>
          <span style="font-size:10px;color:#475569;">${Number(it.gstRate || 0)}% GST</span>
        </div>
      </div>`;
  }).join("");

  grid.querySelectorAll("[data-tile-id]").forEach((tile) => {
    tile.addEventListener("click", () => {
      const it = sfItems.find((x) => x.id === tile.getAttribute("data-tile-id"));
      if (it) addItemToCart(it, 1);
    });
  });
}

function getCurrentCartEval() {
  const cg = parseRetailGstin($("rt-cust-gstin")?.value || "");
  const isInter = Boolean(!cg.empty && cg.valid && storeCfg.stateCode && cg.stateCode !== storeCfg.stateCode);
  return computeRetailCartTotals({
    cartLines: cart,
    promotions,
    extraDiscountPct: Number($("rt-extra-disc")?.value || 0),
    maxAllowedExtraDiscountPct: maxExtraDiscPct(),
    loyaltyRedeemPts: Number($("rt-redeem-pts")?.value || 0),
    availableLoyaltyPts: Number(activeCustomer?.pointsBalance || 0),
    taxInclusive: Boolean($("rt-chk-tax-inc")?.checked),
    isInterState: isInter
  });
}

function renderCartAndSummary() {
  const listEl = $("rt-cart-list");
  if (!cart.length) {
    listEl.innerHTML = '<p class="small-muted" style="text-align:center;padding:12px;">Scan a barcode or tap any product tile to start billing.</p>';
  } else {
    listEl.innerHTML = cart.map((c, idx) => `
      <div class="row-card" style="padding:7px 9px;">
        <div style="flex:1;min-width:110px;">
          <strong style="font-size:12.5px;">${escapeHtml(c.name)}</strong>
          <div class="small-muted" style="font-size:11px;">${formatInr(c.unitPrice)} × ${c.qty} = <strong>${formatInr(c.unitPrice * c.qty)}</strong></div>
        </div>
        <div style="display:flex;gap:4px;align-items:center;">
          <button type="button" class="btn btn-outline btn-sm" data-c-dec="${idx}">−</button>
          <strong style="min-width:18px;text-align:center;">${c.qty}</strong>
          <button type="button" class="btn btn-outline btn-sm" data-c-inc="${idx}">+</button>
        </div>
      </div>`).join("");

    listEl.querySelectorAll("[data-c-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const c = cart[Number(b.getAttribute("data-c-inc"))];
        const it = sfItems.find((x) => x.id === c?.itemId);
        if (it) addItemToCart(it, 1);
      });
    });
    listEl.querySelectorAll("[data-c-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-c-dec"));
        if (!cart[idx]) return;
        cart[idx].qty -= 1;
        if (cart[idx].qty <= 0) cart.splice(idx, 1);
        renderCartAndSummary();
      });
    });
  }

  const ev = getCurrentCartEval();
  const sumEl = $("rt-cart-summary");
  const stEl = $("rt-pay-status");

  if (!cart.length) {
    sumEl.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;"><span>Grand Total</span><span>₹0</span></div>';
    $("rt-change-due").textContent = "₹0";
    $("rt-btn-checkout").disabled = true;
    hide("rt-pay-status");
    return;
  }

  if (!ev.valid) {
    sumEl.innerHTML = `<div style="color:#dc2626;font-weight:700;">⛔ ${escapeHtml(ev.error)}</div>`;
    $("rt-btn-checkout").disabled = true;
    return;
  }

  const stockShortage = ev.lines.find((ln) => {
    const it = sfItems.find((x) => x.id === ln.itemId);
    return it && ln.stockOutQty > Number(it.warehouseStock?.[activeStoreId] || 0);
  });
  if (stockShortage) {
    const avail = Number(sfItems.find((x) => x.id === stockShortage.itemId)?.warehouseStock?.[activeStoreId] || 0);
    sumEl.innerHTML = `<div style="color:#dc2626;font-weight:700;">⛔ Insufficient store stock for "${escapeHtml(stockShortage.name)}": need ${stockShortage.stockOutQty} (incl. ${stockShortage.freeQty} promo free), available ${avail} in ${escapeHtml(activeStoreId)}.</div>`;
    $("rt-btn-checkout").disabled = true;
    return;
  }

  const payChk = validateRetailPayment({
    paymentMode: selectedPayMode,
    grandTotal: ev.grandTotal,
    cashTendered: $("rt-cash-tend")?.value ? Number($("rt-cash-tend").value) : ev.grandTotal,
    splitCash: $("rt-sp-cash")?.value || 0,
    splitUpi: $("rt-sp-upi")?.value || 0,
    splitCard: $("rt-sp-card")?.value || 0,
    paymentRef: $("rt-pay-ref")?.value || ""
  });

  $("rt-change-due").textContent = formatInr(payChk.valid ? payChk.changeDueInr : 0);
  if (selectedPayMode === "SPLIT" || !payChk.valid) {
    stEl.classList.remove("hidden");
    stEl.style.color = payChk.valid ? "#059669" : "#dc2626";
    stEl.textContent = payChk.valid ? `✔ Reconciled: ${payChk.splitNote}` : `⚠ ${payChk.error}`;
  } else {
    hide("rt-pay-status");
  }

  sumEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;"><span>Taxable Value</span><span>${formatInr(ev.taxableInr)}</span></div>
    <div style="display:flex;justify-content:space-between;"><span>${ev.isInterState ? "IGST" : "CGST + SGST"}</span><span>${formatInr(ev.totalGstInr)}</span></div>
    ${ev.totalDiscountInr > 0 ? `<div style="display:flex;justify-content:space-between;color:#059669;"><span>Promo / Disc / Loyalty</span><span>- ${formatInr(ev.totalDiscountInr)}</span></div>` : ""}
    ${ev.totalFreeQty > 0 ? `<div style="display:flex;justify-content:space-between;color:#059669;"><span>🎁 Free Promo Units</span><strong>+${ev.totalFreeQty}</strong></div>` : ""}
    <div style="display:flex;justify-content:space-between;font-size:18px;font-weight:800;margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;color:#064e3b;">
      <span>GRAND TOTAL</span><span>${formatInr(ev.grandTotal)}</span>
    </div>
    ${ev.loyaltyPointsEarned > 0 ? `<div class="small-muted" style="font-size:11px;margin-top:3px;">⭐ Earns ${ev.loyaltyPointsEarned} Loyalty Point(s)</div>` : ""}
  `;

  $("rt-btn-checkout").disabled = !can("posBilling") || !payChk.valid;
  hide("rt-upi-qr-box");
}

function renderPosTab() {
  renderProductTiles();
  renderCartAndSummary();
  $("rt-btn-recall")?.classList.toggle("hidden", !heldCart);
}

// Customer Mobile Loyalty Lookup
$("rt-cust-phone")?.addEventListener("input", () => {
  const rawDigits = ($("rt-cust-phone").value || "").replace(/\D/g, "");
  const phone10 = rawDigits.length >= 10 ? rawDigits.slice(-10) : "";
  activeCustomer = phone10 ? customers.find((c) => String(c.phone || "").replace(/\D/g, "").slice(-10) === phone10) || null : null;
  if (activeCustomer) {
    $("rt-cust-name").value = activeCustomer.name || "";
    $("rt-loyalty-info").innerHTML = `⭐ <strong>${escapeHtml(activeCustomer.name)}</strong> · Available Points: <strong>${Number(activeCustomer.pointsBalance || 0)}</strong>`;
    $("rt-redeem-pts").max = String(Number(activeCustomer.pointsBalance || 0));
    show("rt-loyalty-bar");
  } else {
    $("rt-redeem-pts").value = "0";
    hide("rt-loyalty-bar");
  }
  renderCartAndSummary();
});

["rt-chk-tax-inc", "rt-extra-disc", "rt-cust-gstin", "rt-redeem-pts", "rt-cash-tend", "rt-sp-cash", "rt-sp-upi", "rt-sp-card", "rt-pay-ref"].forEach((id) => {
  $(id)?.addEventListener("input", renderCartAndSummary);
  $(id)?.addEventListener("change", renderCartAndSummary);
});

document.querySelectorAll("[data-pay-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedPayMode = btn.getAttribute("data-pay-mode");
    document.querySelectorAll("[data-pay-mode]").forEach((b) => b.classList.toggle("active", b === btn));
    $("rt-cash-box")?.classList.toggle("hidden", selectedPayMode !== "CASH");
    $("rt-ref-box")?.classList.toggle("hidden", !["UPI", "CARD"].includes(selectedPayMode));
    $("rt-split-box")?.classList.toggle("hidden", selectedPayMode !== "SPLIT");
    renderCartAndSummary();
  });
});

$("rt-btn-hold")?.addEventListener("click", () => {
  if (!cart.length) { flash("Cart is empty.", "info"); return; }
  heldCart = { items: cart.map((x) => ({ ...x })), phone: $("rt-cust-phone").value, name: $("rt-cust-name").value };
  cart = [];
  cartSessionId = makeId("cart");
  $("rt-btn-recall")?.classList.remove("hidden");
  renderCartAndSummary();
  flash("Bill placed on HOLD. Tap ▶ Recall to resume anytime.", "info");
});

$("rt-btn-recall")?.addEventListener("click", () => {
  if (!heldCart) return;
  cart = heldCart.items;
  $("rt-cust-phone").value = heldCart.phone || "";
  $("rt-cust-name").value = heldCart.name || "";
  heldCart = null;
  hide("rt-btn-recall");
  renderCartAndSummary();
  flash("Recalled held bill!", "ok");
});

$("rt-btn-clear-cart")?.addEventListener("click", () => {
  cart = [];
  cartSessionId = makeId("cart");
  $("rt-extra-disc").value = "0";
  $("rt-redeem-pts").value = "0";
  $("rt-cash-tend").value = "";
  renderCartAndSummary();
});

$("rt-btn-upi-qr")?.addEventListener("click", () => {
  if (!storeCfg.upiId) { flash("Set your Business UPI ID in FlowVerse Console → Business Setup first.", "warn"); return; }
  const ev = getCurrentCartEval();
  if (!ev.valid || ev.grandTotal <= 0) { flash("Add items to cart first.", "warn"); return; }
  const uri = buildUpiUri(storeCfg.upiId, storeCfg.name, ev.grandTotal, `Retail POS ${activeStoreId}`);
  $("rt-upi-qr-box").innerHTML = `<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Scan &amp; Pay ${formatInr(ev.grandTotal)}</div>${generateQrSvg(uri, 155)}<div class="small-muted">${escapeHtml(storeCfg.upiId)}</div>`;
  show("rt-upi-qr-box");
});

// ATOMIC RETAIL POS CHECKOUT -> STOCKFLOW DEDUCTION + LOYALTY + PAYMENT LEDGER + THERMAL PRINT!
$("rt-btn-checkout")?.addEventListener("click", async (evClick) => {
  if (!can("posBilling") || !cart.length) return;
  const ev = getCurrentCartEval();
  if (!ev.valid) { flash(ev.error, "error"); return; }

  const custGstin = ($("rt-cust-gstin")?.value || "").trim().toUpperCase();
  const gm = parseRetailGstin(custGstin);
  if (!gm.empty && !gm.valid) { flash("Invalid 15-character Customer GSTIN.", "error"); return; }

  const payChk = validateRetailPayment({
    paymentMode: selectedPayMode,
    grandTotal: ev.grandTotal,
    cashTendered: $("rt-cash-tend")?.value ? Number($("rt-cash-tend").value) : ev.grandTotal,
    splitCash: $("rt-sp-cash")?.value || 0,
    splitUpi: $("rt-sp-upi")?.value || 0,
    splitCard: $("rt-sp-card")?.value || 0,
    paymentRef: $("rt-pay-ref")?.value || ""
  });
  if (!payChk.valid) { flash(payChk.error, "error"); return; }

  await withRtButton(evClick.currentTarget, "Settling Bill...", async () => {
    const billId = buildDeterministicRetailId("rtb", cartSessionId);
    const billRef = doc(db, "rt_orgs", orgId, "bills", billId);
    const seqRef = doc(db, "rt_orgs", orgId, "counters", "sequences");
    const rawPhone = ($("rt-cust-phone")?.value || "").replace(/\D/g, "");
    const custPhone = rawPhone.length >= 10 ? rawPhone.slice(-10) : rawPhone;
    const custName = ($("rt-cust-name")?.value || "").trim() || (custPhone ? `Customer ${custPhone.slice(-4)}` : "Walk-in");
    const custRef = custPhone.length >= 10 ? doc(db, "rt_orgs", orgId, "customers", `cus_${custPhone}`) : null;

    // Pre-match FEFO batches for any BATCH_EXPIRY items in cart
    const batchRefsByItem = {};
    for (const ln of ev.lines) {
      const cached = sfItems.find((x) => x.id === ln.itemId);
      if (cached?.trackingMode === "BATCH_EXPIRY") {
        const b = sfBatches.find((x) => x.itemId === ln.itemId && x.warehouseId === activeStoreId && Number(x.qtyOnHand || 0) >= ln.stockOutQty && !isBatchExpired(x.expiryDate));
        if (!b) { flash(`No non-expired StockFlow batch has ${ln.stockOutQty} of "${ln.name}" in ${activeStoreId}.`, "error"); return; }
        batchRefsByItem[ln.itemId] = doc(db, "sf_orgs", orgId, "batches", b.id);
      }
    }

    try {
      const settledBill = await runTransaction(db, async (tx) => {
        const itemRefs = ev.lines.map((l) => doc(db, "sf_orgs", orgId, "items", l.itemId));
        const batRefs = ev.lines.map((l) => batchRefsByItem[l.itemId] || null);
        const [exBill, seqSnap, custSnap, ...restSnaps] = await Promise.all([
          tx.get(billRef),
          tx.get(seqRef),
          custRef ? tx.get(custRef) : Promise.resolve(null),
          ...itemRefs.map((r) => tx.get(r)),
          ...batRefs.map((r) => (r ? tx.get(r) : Promise.resolve(null)))
        ]);

        if (exBill.exists()) throw new Error(`Duplicate bill blocked! Bill ${exBill.data().billNo} already settled.`);

        const itemSnaps = restSnaps.slice(0, ev.lines.length);
        const batSnaps = restSnaps.slice(ev.lines.length);
        const dateStr = todayIsoIst();
        const nextSeq = Number(seqSnap.exists() ? seqSnap.data().billSeq || 0 : bills.length) + 1;
        const billNo = `RT-${dateStr.slice(2, 7).replace("-", "")}-${String(nextSeq).padStart(4, "0")}`;

        // Validate & deduct EVERY cart line atomically from StockFlow (cumulative across duplicate SKU lines)!
        const stockUpdates = [];
        const liveItemMap = new Map();
        const liveBatMap = new Map();
        for (let i = 0; i < ev.lines.length; i++) {
          const ln = ev.lines[i];
          const iSnap = itemSnaps[i];
          const bSnap = batSnaps[i];
          if (!iSnap.exists()) throw new Error(`SKU "${ln.name}" missing from StockFlow inventory.`);
          const liveItem = liveItemMap.get(iSnap.id) || { id: iSnap.id, ...iSnap.data() };
          const batKey = bSnap && bSnap.exists() ? bSnap.id : "";
          const liveBat = batKey ? (liveBatMap.get(batKey) || { id: batKey, ...bSnap.data() }) : null;
          const mov = applyStockMovementToItem({
            item: liveItem,
            warehouseId: activeStoreId,
            txnType: "RETAIL_SYNC",
            qty: ln.stockOutQty,
            saleRate: ln.taxableInr / ln.stockOutQty,
            batch: liveBat,
            batchNo: liveBat?.batchNo || "",
            allowNegativeStock: false
          });
          if (!mov.ok) throw new Error(mov.error);
          liveItemMap.set(iSnap.id, {
            ...liveItem,
            warehouseStock: mov.warehouseStock,
            totalStockQty: mov.nextTotalQty,
            avgUnitCost: mov.nextAvgCost,
            stockValueInr: mov.stockValueInr,
            fifoLayers: mov.fifoLayers
          });
          if (liveBat && batKey) {
            liveBatMap.set(batKey, { ...liveBat, qtyOnHand: mov.nextBatchQty });
          }
          stockUpdates.push({ ref: itemRefs[i], batRef: batRefs[i], liveBat, mov, ln });
        }

        const billDoc = {
          id: billId, idempotencyKey: billId, billNo, storeId: activeStoreId, dateStr, status: "SETTLED",
          customerName: custName, customerPhone: custPhone, customerGstin: custGstin,
          ...ev,
          paymentMode: payChk.mode,
          paymentBreakdown: payChk.breakdown,
          changeDueInr: payChk.changeDueInr,
          splitNote: payChk.splitNote,
          paymentRef: ($("rt-pay-ref")?.value || "").trim().toUpperCase(),
          cashierEmail: bridge?.email || "",
          createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        };

        tx.set(seqRef, { billSeq: nextSeq, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(billRef, billDoc);
        tx.set(doc(db, "rt_orgs", orgId, "payment_ledger", `pay_${billId}`), {
          id: `pay_${billId}`, billId, billNo, storeId: activeStoreId, dateStr,
          amountInr: ev.grandTotal, paymentMode: payChk.mode, paymentBreakdown: payChk.breakdown,
          paymentRef: billDoc.paymentRef, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });

        // Commit StockFlow inventory deductions + immutable stock_ledger!
        for (let i = 0; i < stockUpdates.length; i++) {
          const u = stockUpdates[i];
          tx.set(u.ref, { warehouseStock: u.mov.warehouseStock, totalStockQty: u.mov.nextTotalQty, stockValueInr: u.mov.stockValueInr, fifoLayers: u.mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
          if (u.batRef && u.liveBat) tx.set(u.batRef, { qtyOnHand: u.mov.nextBatchQty, updatedAt: serverTimestamp() }, { merge: true });
          tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${billId}_${i}`), {
            id: `sl_${billId}_${i}`, txnId: billId, docNo: billNo, txnType: "RETAIL_SYNC", dateStr,
            itemId: u.ln.itemId, sku: u.ln.sku, itemName: u.ln.name, warehouseId: activeStoreId,
            qtyIn: 0, qtyOut: u.ln.stockOutQty, balanceAfter: u.mov.nextWhQty,
            unitCost: u.mov.nextAvgCost, valueDeltaInr: round2(-u.mov.cogsInr),
            notes: `Retail POS ${billNo}`, actorUid: bridge?.uid || "", createdAtMs: Date.now() + i, createdAt: serverTimestamp()
          });
        }

        // Update Customer Loyalty Points atomically
        if (custRef) {
          const curPts = custSnap && custSnap.exists() ? Number(custSnap.data().pointsBalance || 0) : 0;
          const nextPts = Math.max(0, curPts - ev.loyaltyPointsRedeemed + ev.loyaltyPointsEarned);
          tx.set(custRef, {
            id: custRef.id, phone: custPhone, name: custName,
            pointsBalance: nextPts,
            totalSpendInr: round2((custSnap && custSnap.exists() ? Number(custSnap.data().totalSpendInr || 0) : 0) + ev.grandTotal),
            visitCount: (custSnap && custSnap.exists() ? Number(custSnap.data().visitCount || 0) : 0) + 1,
            updatedAt: serverTimestamp()
          }, { merge: true });
        }

        return billDoc;
      });

      // Read-after-write verification!
      const vSnap = await getDoc(billRef);
      if (!vSnap.exists()) throw new Error("Bill verification read-back failed.");

      await writeRetailAudit("POS_BILL_SETTLED", settledBill.billNo, `Store ${activeStoreId} | ${formatInr(settledBill.grandTotal)} via ${payChk.mode} (${settledBill.lines.length} SKU(s))`);

      const printPref = $("rt-print-pref")?.value || "58mm";
      if (printPref !== "NONE") {
        printRetailThermalReceipt(settledBill, storeCfg, printPref === "80mm" ? "80mm" : "58mm", printPref === "RAWBT");
      }

      cart = [];
      cartSessionId = makeId("cart");
      activeCustomer = null;
      $("rt-cust-phone").value = "";
      $("rt-cust-name").value = "";
      $("rt-cust-gstin").value = "";
      $("rt-extra-disc").value = "0";
      $("rt-redeem-pts").value = "0";
      $("rt-cash-tend").value = "";
      $("rt-pay-ref").value = "";
      $("rt-sp-cash").value = "0";
      $("rt-sp-upi").value = "0";
      $("rt-sp-card").value = "0";
      hide("rt-loyalty-bar");

      await loadCloudData();
      renderPosTab();
      flash(`✔ Verified Bill ${settledBill.billNo} (${formatInr(settledBill.grandTotal)}) settled & synced with StockFlow!${payChk.changeDueInr > 0 ? ` Return Change: ${formatInr(payChk.changeDueInr)}` : ""}`, "ok");
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        const dateStr = todayIsoIst();
        const offBillNo = `OFF-RT-${Date.now().toString(36).slice(-5).toUpperCase()}`;
        const offlineBill = {
          id: billId, idempotencyKey: billId, billNo: offBillNo, storeId: activeStoreId, dateStr, status: "SETTLED",
          customerName: custName, customerPhone: custPhone, customerGstin: custGstin,
          ...ev,
          paymentMode: payChk.mode, paymentBreakdown: payChk.breakdown, changeDueInr: payChk.changeDueInr,
          splitNote: payChk.splitNote, paymentRef: ($("rt-pay-ref")?.value || "").trim().toUpperCase(),
          cashierEmail: bridge?.email || "", createdAtMs: Date.now(), queuedOffline: true
        };
        enqueueOfflineOp(`retail_${orgId}`, billId, offlineBill);
        offlineQueueCtrl?.refresh();
        const printPref = $("rt-print-pref")?.value || "58mm";
        if (printPref !== "NONE") {
          printRetailThermalReceipt(offlineBill, storeCfg, printPref === "80mm" ? "80mm" : "58mm", printPref === "RAWBT");
        }
        cart = [];
        cartSessionId = makeId("cart");
        activeCustomer = null;
        $("rt-cust-phone").value = "";
        $("rt-cust-name").value = "";
        $("rt-cust-gstin").value = "";
        $("rt-extra-disc").value = "0";
        $("rt-redeem-pts").value = "0";
        $("rt-cash-tend").value = "";
        hide("rt-loyalty-bar");
        renderPosTab();
        flash(`📶 Internet offline: Bill ${offBillNo} (${formatInr(offlineBill.grandTotal)}) saved safely on device! It will auto-sync when internet returns.`, "warn");
        return;
      }
      playScanBeep(false);
      flash("Checkout blocked: " + (err.message || err.code), "error");
    }
  });
});

// Sample Retail Barcode SKUs + Promo Seeder
$("rt-btn-seed-retail")?.addEventListener("click", async (ev) => {
  if (!can("manageItems")) return;
  await withRtButton(ev.currentTarget, "Seeding Retail SKUs...", async () => {
    const sfBatch = writeBatch(db);
    sfBatch.set(doc(db, "sf_orgs", orgId), { id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId, companyName: storeCfg.name, allowNegativeStock: false, updatedAt: serverTimestamp() }, { merge: true });
    sfBatch.set(doc(db, "sf_orgs", orgId, "warehouses", "WH-MAIN"), { id: "WH-MAIN", code: "WH-MAIN", name: "Main Retail Store", city: "Bengaluru", active: true, isDefault: true, updatedAt: serverTimestamp() }, { merge: true });
    sfBatch.set(doc(db, "sf_orgs", orgId, "warehouses", "ST-BLR2"), { id: "ST-BLR2", code: "ST-BLR2", name: "Branch Counter 2", city: "Bengaluru", active: true, updatedAt: serverTimestamp() }, { merge: true });

    const sampleSkus = [
      { id: "it_rt_milk", sku: "RT-MILK1L", barcode: "8901234560011", name: "Fresh Toned Milk 1L", hsn: "0401", gstRate: 0, unit: "Pkt", purchaseRate: 52, saleRate: 62, minStock: 10 },
      { id: "it_rt_atta", sku: "RT-ATTA5K", barcode: "8901234560028", name: "Whole Wheat Chakki Atta 5kg", hsn: "1101", gstRate: 5, unit: "Bag", purchaseRate: 215, saleRate: 265, minStock: 8 },
      { id: "it_rt_tea", sku: "RT-TEA500", barcode: "8901234560035", name: "Premium Assam Tea 500g", hsn: "0902", gstRate: 5, unit: "Box", purchaseRate: 185, saleRate: 240, minStock: 10 },
      { id: "it_rt_soap", sku: "RT-SOAP4P", barcode: "8901234560042", name: "Herbal Bath Soap Pack of 4", hsn: "3401", gstRate: 18, unit: "Pack", purchaseRate: 112, saleRate: 148, minStock: 12 },
      { id: "it_rt_bisc", sku: "RT-BISC20", barcode: "8901234560059", name: "Butter Cookies Family Pack", hsn: "1905", gstRate: 18, unit: "Pkt", purchaseRate: 42, saleRate: 60, minStock: 15 },
      { id: "it_rt_oil", sku: "RT-OIL1L", barcode: "8901234560066", name: "Cold-Pressed Groundnut Oil 1L", hsn: "1508", gstRate: 5, unit: "Btl", purchaseRate: 195, saleRate: 245, minStock: 10 }
    ];
    for (const s of sampleSkus) {
      if (sfItems.some((x) => x.sku === s.sku)) continue;
      sfBatch.set(doc(db, "sf_orgs", orgId, "items", s.id), {
        ...s, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG",
        warehouseStock: { "WH-MAIN": 35, "ST-BLR2": 15 }, totalStockQty: 50,
        avgUnitCost: s.purchaseRate, stockValueInr: round2(50 * s.purchaseRate),
        fifoLayers: [], activeSerials: [], updatedAt: serverTimestamp()
      }, { merge: true });
    }
    await sfBatch.commit();

    await setDoc(doc(db, "rt_orgs", orgId, "promotions", "pro_bisc_b2g1"), {
      id: "pro_bisc_b2g1", name: "Cookies Offer: Buy 2 Get 1 Free", promoType: "BUY_X_GET_Y",
      sku: "RT-BISC20", minQty: 2, buyQty: 2, freeQty: 1, active: true, createdAtMs: Date.now(), updatedAt: serverTimestamp()
    }, { merge: true });

    await loadCloudData();
    renderPosTab();
    flash("✔ Seeded 6 Barcode Retail SKUs across 2 Stores + Buy-2-Get-1 Promo!", "ok");
  });
});

// ===== TAB 2: INVOICES, SALES RETURNS & EXCHANGES =====
function populateReturnBillItems() {
  const b = bills.find((x) => x.id === $("rt-ret-bill")?.value);
  const el = $("rt-ret-item");
  if (!el) return;
  el.innerHTML = b && (b.lines || []).length
    ? b.lines.map((l) => `<option value="${escapeHtml(l.itemId)}">${escapeHtml(l.name)} (Billed: ${l.qty} · ${formatInr(l.lineTotalInr)})</option>`).join("")
    : '<option value="">Select a settled bill</option>';
  updateReturnPreview();
}

function updateReturnPreview() {
  const box = $("rt-ret-preview");
  if (!box) return;
  const b = bills.find((x) => x.id === $("rt-ret-bill")?.value);
  const retItemId = $("rt-ret-item")?.value;
  if (!b || !retItemId) { box.textContent = "Select a settled bill and item to preview return credit or exchange difference."; return; }
  const alreadyRet = returnsList.filter((r) => r.originalBillId === b.id && r.returnItemId === retItemId).reduce((s, r) => s + Number(r.returnQty || 0), 0);
  const exItem = sfItems.find((x) => x.id === $("rt-ex-item")?.value) || null;
  const calc = computeRetailReturnOrExchange({
    originalBill: b, returnItemId: retItemId, returnQty: Number($("rt-ret-qty")?.value || 0),
    alreadyReturnedQty: alreadyRet, condition: $("rt-ret-cond")?.value || "SALEABLE",
    exchangeItem: exItem, exchangeQty: Number($("rt-ex-qty")?.value || 0)
  });
  if (!calc.valid) {
    box.className = "rt-alert rt-alert-error";
    box.textContent = "⛔ " + calc.error;
    return;
  }
  box.className = "rt-alert rt-alert-info";
  box.innerHTML = calc.isExchange
    ? `Return Credit: <strong>${formatInr(calc.returnCreditInr)}</strong> · Exchange Value: <strong>${formatInr(calc.exchangeTotalInr)}</strong> · <strong>${calc.collectFromCustomerInr > 0 ? `Collect Extra ${formatInr(calc.collectFromCustomerInr)}` : calc.refundToCustomerInr > 0 ? `Refund Balance ${formatInr(calc.refundToCustomerInr)}` : "Exact Zero-Difference Exchange"}</strong>`
    : `Return Credit Note: <strong>${formatInr(calc.returnCreditInr)}</strong> (${calc.restockReturned ? "Restocks Store StockFlow" : "Damaged — No Restock"})`;
}

$("rt-ret-bill")?.addEventListener("change", populateReturnBillItems);
["rt-ret-item", "rt-ret-qty", "rt-ret-cond", "rt-ex-item", "rt-ex-qty"].forEach((id) => {
  $(id)?.addEventListener("change", updateReturnPreview);
  $(id)?.addEventListener("input", updateReturnPreview);
});

$("rt-form-return")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("returnExchange")) return;
  const b = bills.find((x) => x.id === $("rt-ret-bill").value);
  const retItemId = $("rt-ret-item").value;
  const exItem = sfItems.find((x) => x.id === $("rt-ex-item").value) || null;
  const alreadyRet = returnsList.filter((r) => r.originalBillId === b?.id && r.returnItemId === retItemId).reduce((s, r) => s + Number(r.returnQty || 0), 0);
  const calc = computeRetailReturnOrExchange({
    originalBill: b, returnItemId: retItemId, returnQty: Number($("rt-ret-qty").value || 0),
    alreadyReturnedQty: alreadyRet, condition: $("rt-ret-cond").value,
    exchangeItem: exItem, exchangeQty: Number($("rt-ex-qty").value || 0)
  });
  if (!calc.valid) { flash(calc.error, "error"); return; }

  await withRtButton($("rt-btn-post-return"), "Processing...", async () => {
    const rtnId = makeId("rtrn");
    const retItemRef = doc(db, "sf_orgs", orgId, "items", retItemId);
    const isSameSkuExchange = calc.isExchange && calc.exchangeItemId === retItemId;
    const exItemRef = calc.isExchange && !isSameSkuExchange ? doc(db, "sf_orgs", orgId, "items", calc.exchangeItemId) : null;
    try {
      await runTransaction(db, async (tx) => {
        const [rItSnap, exItSnap] = await Promise.all([tx.get(retItemRef), exItemRef ? tx.get(exItemRef) : Promise.resolve(null)]);
        const dateStr = todayIsoIst();
        if (isSameSkuExchange && rItSnap.exists()) {
          // Same-SKU replacement (e.g., damaged pack swapped for fresh pack -> net stock delta!)
          const netDelta = round4((calc.restockReturned ? calc.returnQty : 0) - calc.exchangeQty);
          if (netDelta !== 0) {
            const movSame = applyStockMovementToItem({
              item: { id: rItSnap.id, ...rItSnap.data() },
              warehouseId: activeStoreId,
              txnType: netDelta > 0 ? "SALES_RETURN" : "RETAIL_SYNC",
              qty: Math.abs(netDelta),
              allowNegativeStock: false
            });
            if (!movSame.ok) throw new Error(movSame.error);
            tx.set(retItemRef, { warehouseStock: movSame.warehouseStock, totalStockQty: movSame.nextTotalQty, stockValueInr: movSame.stockValueInr, fifoLayers: movSame.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
            tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${rtnId}_ex`), {
              id: `sl_${rtnId}_ex`, txnId: rtnId, docNo: `EXC-${b.billNo}`, txnType: netDelta > 0 ? "SALES_RETURN" : "RETAIL_SYNC", dateStr,
              itemId: retItemId, itemName: calc.returnItemName, warehouseId: activeStoreId,
              qtyIn: netDelta > 0 ? netDelta : 0, qtyOut: netDelta < 0 ? Math.abs(netDelta) : 0,
              balanceAfter: movSame.nextWhQty, unitCost: movSame.nextAvgCost, valueDeltaInr: movSame.valueDeltaInr,
              notes: `Same-SKU Exchange (${b.billNo})`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
            });
          }
        } else {
          if (calc.restockReturned && rItSnap.exists()) {
            const movIn = applyStockMovementToItem({ item: { id: rItSnap.id, ...rItSnap.data() }, warehouseId: activeStoreId, txnType: "SALES_RETURN", qty: calc.returnQty });
            if (movIn.ok) {
              tx.set(retItemRef, { warehouseStock: movIn.warehouseStock, totalStockQty: movIn.nextTotalQty, stockValueInr: movIn.stockValueInr, fifoLayers: movIn.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
              tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${rtnId}_in`), {
                id: `sl_${rtnId}_in`, txnId: rtnId, docNo: `RTN-${b.billNo}`, txnType: "SALES_RETURN", dateStr,
                itemId: retItemId, itemName: calc.returnItemName, warehouseId: activeStoreId,
                qtyIn: calc.returnQty, qtyOut: 0, balanceAfter: movIn.nextWhQty, unitCost: movIn.nextAvgCost,
                valueDeltaInr: movIn.valueDeltaInr, notes: `Retail Return (${b.billNo})`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
              });
            }
          }
          if (calc.isExchange && exItemRef && exItSnap && exItSnap.exists()) {
            const movOut = applyStockMovementToItem({ item: { id: exItSnap.id, ...exItSnap.data() }, warehouseId: activeStoreId, txnType: "RETAIL_SYNC", qty: calc.exchangeQty, allowNegativeStock: false });
            if (!movOut.ok) throw new Error(movOut.error);
            tx.set(exItemRef, { warehouseStock: movOut.warehouseStock, totalStockQty: movOut.nextTotalQty, stockValueInr: movOut.stockValueInr, fifoLayers: movOut.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
            tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${rtnId}_ex`), {
              id: `sl_${rtnId}_ex`, txnId: rtnId, docNo: `EXC-${b.billNo}`, txnType: "RETAIL_SYNC", dateStr,
              itemId: calc.exchangeItemId, itemName: calc.exchangeItemName, warehouseId: activeStoreId,
              qtyIn: 0, qtyOut: calc.exchangeQty, balanceAfter: movOut.nextWhQty, unitCost: movOut.nextAvgCost,
              valueDeltaInr: round2(-movOut.cogsInr), notes: `Retail Exchange (${b.billNo})`, actorUid: bridge?.uid || "", createdAtMs: Date.now() + 1, createdAt: serverTimestamp()
            });
          }
        }
        tx.set(doc(db, "rt_orgs", orgId, "returns", rtnId), {
          id: rtnId, idempotencyKey: rtnId, storeId: activeStoreId, dateStr,
          originalBillId: b.id, originalBillNo: b.billNo,
          ...calc, refundMode: $("rt-ret-mode").value, reason: $("rt-ret-reason").value.trim(),
          actorEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      });
      await writeRetailAudit(calc.isExchange ? "RETAIL_EXCHANGE" : "RETAIL_RETURN", b.billNo, `${calc.returnItemName} × ${calc.returnQty} | Refund ${formatInr(calc.refundToCustomerInr)} / Collect ${formatInr(calc.collectFromCustomerInr)}`);
      e.target.reset();
      await loadCloudData();
      renderBillsAndReturnsTab();
      flash(`✔ Verified ${calc.isExchange ? "Exchange" : "Return"} recorded & synced with StockFlow!`, "ok");
    } catch (err) {
      flash("Return/Exchange blocked: " + (err.message || err.code), "error");
    }
  });
});

function renderBillsAndReturnsTab() {
  populateReturnBillItems();
  const q = ($("rt-bill-search")?.value || "").trim().toLowerCase();
  const filtered = bills.filter((b) => !q || `${b.billNo || ""} ${b.customerName || ""} ${b.customerPhone || ""}`.toLowerCase().includes(q));
  $("rt-bills-list").innerHTML = filtered.length
    ? filtered.slice(0, 60).map((b) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(b.billNo)} · ${escapeHtml(b.customerName || "Walk-in")}</strong>
            <span class="badge ${b.status === "VOIDED" ? "b-err" : "b-ok"}" style="margin-left:6px;">${escapeHtml(b.status)}</span>
            <div class="small-muted">${escapeHtml(b.dateStr)} · Store: ${escapeHtml(b.storeId)} · Paid: <strong>${escapeHtml(b.paymentMode)}</strong>${b.splitNote ? ` (${escapeHtml(b.splitNote)})` : ""} · <strong>${formatInr(b.grandTotal)}</strong></div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-bp58="${escapeHtml(b.id)}">🖨️ 58mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bp80="${escapeHtml(b.id)}">🖨️ 80mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bpbt="${escapeHtml(b.id)}">📶 BT</button>
            ${b.status !== "VOIDED" && can("voidBill") ? `<button type="button" class="btn btn-danger btn-sm" data-bvoid="${escapeHtml(b.id)}">Void</button>` : ""}
          </div>
        </div>`).join("")
    : '<p class="small-muted">No retail bills yet.</p>';

  $("rt-bills-list").querySelectorAll("[data-bp58]").forEach((btn) => btn.addEventListener("click", () => {
    const b = bills.find((x) => x.id === btn.getAttribute("data-bp58"));
    if (b) printRetailThermalReceipt(b, storeCfg, "58mm", false);
  }));
  $("rt-bills-list").querySelectorAll("[data-bp80]").forEach((btn) => btn.addEventListener("click", () => {
    const b = bills.find((x) => x.id === btn.getAttribute("data-bp80"));
    if (b) printRetailThermalReceipt(b, storeCfg, "80mm", false);
  }));
  $("rt-bills-list").querySelectorAll("[data-bpbt]").forEach((btn) => btn.addEventListener("click", () => {
    const b = bills.find((x) => x.id === btn.getAttribute("data-bpbt"));
    if (b) printRetailThermalReceipt(b, storeCfg, "58mm", true);
  }));
  $("rt-bills-list").querySelectorAll("[data-bvoid]").forEach((btn) => btn.addEventListener("click", async () => {
    if (!can("voidBill")) return;
    const b = bills.find((x) => x.id === btn.getAttribute("data-bvoid"));
    const reason = window.prompt(`Reason to VOID Bill ${b?.billNo} (atomically restores StockFlow store inventory & reverses loyalty points):`);
    if (!b || !reason || !reason.trim()) return;
    await withRtButton(btn, "Voiding...", async () => {
      const bRef = doc(db, "rt_orgs", orgId, "bills", b.id);
      const lines = Array.isArray(b.lines) ? b.lines : [];
      const itemRefs = lines.map((l) => doc(db, "sf_orgs", orgId, "items", l.itemId));
      const custRef = b.customerPhone && String(b.customerPhone).length >= 10
        ? doc(db, "rt_orgs", orgId, "customers", `cus_${String(b.customerPhone).replace(/\D/g, "").slice(-10)}`)
        : null;
      try {
        await runTransaction(db, async (tx) => {
          const [bSnap, cSnap, ...itSnaps] = await Promise.all([
            tx.get(bRef),
            custRef ? tx.get(custRef) : Promise.resolve(null),
            ...itemRefs.map((r) => tx.get(r))
          ]);
          if (!bSnap.exists() || bSnap.data().status === "VOIDED") throw new Error("Bill already voided.");
          const dateStr = todayIsoIst();
          const stId = b.storeId || activeStoreId;
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            const iSnap = itSnaps[i];
            if (!iSnap || !iSnap.exists()) continue;
            const restoreQty = Number(ln.stockOutQty ?? ln.qty ?? 0);
            const mov = applyStockMovementToItem({
              item: { id: iSnap.id, ...iSnap.data() }, warehouseId: stId, txnType: "REVERSAL",
              qty: restoreQty, unitCost: Number(ln.unitCost || 0), directionOverride: "IN"
            });
            if (mov.ok) {
              tx.set(itemRefs[i], { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, stockValueInr: mov.stockValueInr, fifoLayers: mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
              tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_void_${b.id}_${i}`), {
                id: `sl_void_${b.id}_${i}`, txnId: `void_${b.id}`, docNo: `VOID-${b.billNo}`, txnType: "REVERSAL", dateStr,
                itemId: ln.itemId, sku: ln.sku || ln.itemId, itemName: ln.name, warehouseId: stId,
                qtyIn: restoreQty, qtyOut: 0, balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost,
                valueDeltaInr: mov.valueDeltaInr, notes: `Void Bill ${b.billNo}: ${reason.trim()}`,
                actorUid: bridge?.uid || "", createdAtMs: Date.now() + i, createdAt: serverTimestamp()
              });
            }
          }
          if (custRef && cSnap && cSnap.exists()) {
            const curPts = Number(cSnap.data().pointsBalance || 0);
            const restoredPts = Math.max(0, curPts - Number(b.loyaltyPointsEarned || 0) + Number(b.loyaltyPointsRedeemed || 0));
            tx.set(custRef, { pointsBalance: restoredPts, updatedAt: serverTimestamp() }, { merge: true });
          }
          tx.update(bRef, { status: "VOIDED", voidReason: reason.trim(), voidedByEmail: bridge?.email || "", updatedAt: serverTimestamp() });
        });
        await writeRetailAudit("BILL_VOIDED", b.billNo, `Voided ${b.billNo} (${formatInr(b.grandTotal)}), restored StockFlow inventory & reversed loyalty — ${reason.trim()}`);
        await loadCloudData();
        renderBillsAndReturnsTab();
        flash(`✔ Bill ${b.billNo} voided: StockFlow inventory restored & audit logged!`, "warn");
      } catch (err) {
        flash("Void blocked: " + (err.message || err.code), "error");
      }
    });
  }));
}
$("rt-bill-search")?.addEventListener("input", renderBillsAndReturnsTab);

// ===== TAB 3: PURCHASE GRN & REPLENISHMENT =====
function renderPurchaseTab() {
  const repl = computeRetailReplenishment({ storeId: activeStoreId, items: sfItems, bills });
  $("rt-replenish-list").innerHTML = repl.length
    ? repl.map((r) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(r.sku)} · ${escapeHtml(r.name)}</strong>
            <div class="small-muted">Store Stock: <strong>${r.storeQty}</strong> (Min: ${r.minStock}) · Suggested Order: <strong>${r.suggestedQty} ${escapeHtml(r.unit)}</strong> (${formatInr(r.estCostInr)})</div>
          </div>
          <button type="button" class="btn btn-brand btn-sm" data-fill-grn="${escapeHtml(r.itemId)}" data-fill-qty="${r.suggestedQty}">Fill GRN →</button>
        </div>`).join("")
    : '<p class="small-muted">✔ All items in this store are comfortably above reorder levels.</p>';

  $("rt-replenish-list").querySelectorAll("[data-fill-grn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("rt-grn-item").value = btn.getAttribute("data-fill-grn");
      $("rt-grn-qty").value = btn.getAttribute("data-fill-qty");
      $("rt-grn-ref").value = `GRN-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    });
  });

  $("rt-grn-list").innerHTML = purchases.length
    ? purchases.slice(0, 40).map((p) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(p.docNo)} · ${escapeHtml(p.supplierName)}</strong>
            <div class="small-muted">${escapeHtml(p.dateStr)} · Store: ${escapeHtml(p.storeId)} · ${escapeHtml(p.itemName)} × <strong>${p.qty}</strong> @ ${formatInr(p.unitCost)}</div>
          </div>
          <strong>${formatInr(p.grandTotalInr)}</strong>
        </div>`).join("")
    : '<p class="small-muted">No supplier goods receipts posted yet.</p>';
}

$("rt-form-grn")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("purchaseGrn")) return;
  const refNo = normalizeBarcode($("rt-grn-ref").value);
  const it = sfItems.find((x) => x.id === $("rt-grn-item").value);
  if (!it) { flash("Select a valid SKU first.", "warn"); return; }

  await withRtButton($("rt-btn-post-grn"), "Receiving GRN...", async () => {
    const grnId = buildDeterministicRetailId("grn", refNo);
    const purRef = doc(db, "rt_orgs", orgId, "purchases", grnId);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", it.id);
    const qty = Math.max(1, Number($("rt-grn-qty").value || 0));
    const cost = Math.max(0.5, Number($("rt-grn-cost").value || 0));
    const batchNo = ($("rt-grn-batch").value || "").trim().toUpperCase();
    try {
      await runTransaction(db, async (tx) => {
        const [exPur, sfSnap] = await Promise.all([tx.get(purRef), tx.get(sfItemRef)]);
        if (exPur.exists()) throw new Error(`Duplicate Supplier GRN "${refNo}" already received!`);
        if (!sfSnap.exists()) throw new Error("SKU missing in StockFlow.");
        const liveSf = { id: sfSnap.id, ...sfSnap.data() };
        const effBatch = batchNo || (liveSf.trackingMode === "BATCH_EXPIRY" ? `GRN-${refNo}` : "");
        const mov = applyStockMovementToItem({ item: liveSf, warehouseId: activeStoreId, txnType: "PURCHASE", qty, unitCost: cost, batchNo: effBatch });
        if (!mov.ok) throw new Error(mov.error);
        const dateStr = todayIsoIst();
        const grand = Math.round(qty * cost * (1 + Number(it.gstRate || 0) / 100));
        tx.set(sfItemRef, { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, avgUnitCost: mov.nextAvgCost, stockValueInr: mov.stockValueInr, fifoLayers: mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
        if (liveSf.trackingMode === "BATCH_EXPIRY" && effBatch) {
          const bId = buildBatchDocId(it.id, activeStoreId, effBatch);
          tx.set(doc(db, "sf_orgs", orgId, "batches", bId), { id: bId, itemId: it.id, sku: it.sku || it.id, itemName: it.name, warehouseId: activeStoreId, batchNo: effBatch, qtyOnHand: mov.nextBatchQty, unitCost: mov.nextAvgCost, updatedAt: serverTimestamp() }, { merge: true });
        }
        tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${grnId}`), {
          id: `sl_${grnId}`, txnId: grnId, docNo: refNo, txnType: "PURCHASE", dateStr,
          itemId: it.id, sku: it.sku, itemName: it.name, warehouseId: activeStoreId,
          qtyIn: qty, qtyOut: 0, balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost,
          valueDeltaInr: mov.valueDeltaInr, notes: `Retail GRN (${$("rt-grn-sup").value.trim()})`,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(purRef, {
          id: grnId, idempotencyKey: grnId, docNo: refNo, storeId: activeStoreId, dateStr,
          supplierName: $("rt-grn-sup").value.trim(), itemId: it.id, itemName: it.name, qty, unitCost: cost,
          grandTotalInr: grand, status: "POSTED", actorEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      });
      await writeRetailAudit("RETAIL_GRN_RECEIVED", refNo, `Received ${qty} × ${it.name} into ${activeStoreId}`);
      e.target.reset();
      await loadCloudData();
      renderPurchaseTab();
      flash(`✔ Goods Receipt ${refNo} posted: StockFlow ${activeStoreId} credited (+${qty})!`, "ok");
    } catch (err) {
      flash("GRN blocked: " + (err.message || err.code), "error");
    }
  });
});

// ===== TAB 4: MULTI-STORE & STOCKFLOW =====
function renderStoresTab() {
  const whCols = sfStores.map((s) => `<th class="num">${escapeHtml(s.code || s.id)}</th>`).join("");
  $("rt-store-stock-table").innerHTML = sfItems.length
    ? `<table class="rt-table"><thead><tr><th>SKU / Barcode</th><th>Product</th>${whCols}<th class="num">Total</th><th class="num">MRP</th></tr></thead><tbody>${sfItems
        .map((i) => `<tr><td><strong>${escapeHtml(i.sku || i.id)}</strong><div class="small-muted" style="font-size:10px;">${escapeHtml(i.barcode || "—")}</div></td><td>${escapeHtml(i.name)}</td>${sfStores.map((s) => `<td class="num">${Number(i.warehouseStock?.[s.id] || 0)}</td>`).join("")}<td class="num"><strong>${Number(i.totalStockQty || 0)}</strong></td><td class="num"><strong>${formatInr(i.saleRate || 0)}</strong></td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No SKUs yet.</p>';
}

$("rt-form-sku")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageItems")) return;
  const sku = normalizeBarcode($("rt-sku-code").value);
  const bc = normalizeBarcode($("rt-sku-bc").value);
  await withRtButton($("rt-btn-save-sku"), "Saving...", async () => {
    const id = buildDeterministicRetailId("it", sku);
    const prev = sfItems.find((x) => x.id === id);
    await setDoc(doc(db, "sf_orgs", orgId, "items", id), {
      id, sku, barcode: bc, name: $("rt-sku-name").value.trim(), hsn: $("rt-sku-hsn").value.trim(),
      gstRate: Number($("rt-sku-gst").value || 0), unit: prev?.unit || "Pcs",
      purchaseRate: Number($("rt-sku-cost").value || 0), saleRate: Number($("rt-sku-mrp").value || 0),
      minStock: Number($("rt-sku-min").value || 0), trackingMode: prev?.trackingMode || "NONE",
      valuationMethod: prev?.valuationMethod || "WEIGHTED_AVG",
      warehouseStock: prev?.warehouseStock || { [activeStoreId]: 0 },
      totalStockQty: prev?.totalStockQty || 0, avgUnitCost: prev ? Number(prev.avgUnitCost || 0) : Number($("rt-sku-cost").value || 0),
      stockValueInr: prev?.stockValueInr || 0, updatedAt: serverTimestamp()
    }, { merge: true });
    await writeRetailAudit("RETAIL_SKU_SAVED", sku, `${$("rt-sku-name").value.trim()} (BC: ${bc}, MRP: ${formatInr($("rt-sku-mrp").value)})`);
    e.target.reset();
    await loadCloudData();
    renderStoresTab();
    flash(`✔ Saved Barcode SKU ${sku} (${bc}) to StockFlow!`, "ok");
  });
});

$("rt-form-store-trf")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("transferStore")) return;
  const src = $("rt-trf-src").value;
  const dst = $("rt-trf-dst").value;
  const it = sfItems.find((x) => x.id === $("rt-trf-item").value);
  const qty = Number($("rt-trf-qty").value || 0);
  const refNo = normalizeBarcode($("rt-trf-ref").value);
  if (!it || src === dst) { flash("Select distinct source/destination stores and a valid SKU.", "warn"); return; }

  await withRtButton($("rt-btn-post-trf"), "Transferring...", async () => {
    const trfId = buildDeterministicRetailId("strf", refNo);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", it.id);
    const sfTxnRef = doc(db, "sf_orgs", orgId, "transactions", trfId);
    try {
      await runTransaction(db, async (tx) => {
        const [ex, sfSnap] = await Promise.all([tx.get(sfTxnRef), tx.get(sfItemRef)]);
        if (ex.exists()) throw new Error(`Duplicate transfer ref "${refNo}"!`);
        if (!sfSnap.exists()) throw new Error("SKU missing.");
        const mov = applyStockMovementToItem({ item: { id: sfSnap.id, ...sfSnap.data() }, warehouseId: src, destWarehouseId: dst, txnType: "TRANSFER", qty, allowNegativeStock: false });
        if (!mov.ok) throw new Error(mov.error);
        const dateStr = todayIsoIst();
        tx.set(sfItemRef, { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, fifoLayers: mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(sfTxnRef, { id: trfId, idempotencyKey: trfId, docNo: refNo, txnType: "TRANSFER", status: "POSTED", dateStr, warehouseId: src, destWarehouseId: dst, grandTotalInr: 0, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp() });
        tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${trfId}_out`), { id: `sl_${trfId}_out`, txnId: trfId, docNo: refNo, txnType: "TRANSFER", dateStr, itemId: it.id, sku: it.sku, itemName: it.name, warehouseId: src, qtyIn: 0, qtyOut: qty, balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost, valueDeltaInr: round2(-qty * mov.nextAvgCost), notes: `Store Transfer -> ${dst}`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp() });
        tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${trfId}_in`), { id: `sl_${trfId}_in`, txnId: trfId, docNo: refNo, txnType: "TRANSFER", dateStr, itemId: it.id, sku: it.sku, itemName: it.name, warehouseId: dst, qtyIn: qty, qtyOut: 0, balanceAfter: mov.nextDestQty, unitCost: mov.nextAvgCost, valueDeltaInr: round2(qty * mov.nextAvgCost), notes: `Store Transfer <- ${src}`, actorUid: bridge?.uid || "", createdAtMs: Date.now() + 1, createdAt: serverTimestamp() });
      });
      await writeRetailAudit("STORE_TRANSFER", refNo, `Transferred ${qty} × ${it.name} (${src} -> ${dst})`);
      e.target.reset();
      await loadCloudData();
      renderStoresTab();
      flash(`✔ Transferred ${qty} × ${it.name} (${src} → ${dst}) cleanly!`, "ok");
    } catch (err) {
      flash("Transfer blocked: " + (err.message || err.code), "error");
    }
  });
});

$("rt-btn-sync-sf")?.addEventListener("click", (ev) =>
  withRtButton(ev.currentTarget, "Syncing...", async () => {
    await loadCloudData();
    renderStoresTab();
    flash(`✔ Synced ${sfItems.length} SKU(s) across ${sfStores.length} Store(s) from StockFlow!`, "ok");
  })
);

// ===== TAB 5: PROMOTIONS & LOYALTY =====
function renderPromosTab() {
  $("rt-promos-list").innerHTML = promotions.length
    ? promotions.map((p) => `
        <div class="row-card">
          <div>
            <strong>🎁 ${escapeHtml(p.name)}</strong> <span class="badge ${p.active !== false ? "b-ok" : "b-err"}">${p.active !== false ? "ACTIVE" : "PAUSED"}</span>
            <div class="small-muted">SKU: <code>${escapeHtml(p.sku || "ALL")}</code> · ${escapeHtml(p.promoType)} · Min Qty: ${p.minQty}</div>
          </div>
          ${can("managePromos") ? `<button type="button" class="btn btn-outline btn-sm" data-pr-tog="${escapeHtml(p.id)}">${p.active !== false ? "Pause" : "Activate"}</button>` : ""}
        </div>`).join("")
    : '<p class="small-muted">No active promotions yet.</p>';

  $("rt-promos-list").querySelectorAll("[data-pr-tog]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const p = promotions.find((x) => x.id === btn.getAttribute("data-pr-tog"));
      if (!p) return;
      try {
        await updateDoc(doc(db, "rt_orgs", orgId, "promotions", p.id), { active: p.active === false, updatedAt: serverTimestamp() });
        await loadCloudData();
        renderPromosTab();
        flash(`Promotion "${p.name}" ${p.active === false ? "activated" : "paused"}.`, "ok");
      } catch (err) { flash("Could not update promotion: " + (err.message || err.code), "error"); }
    });
  });

  $("rt-customers-list").innerHTML = customers.length
    ? customers.slice(0, 50).map((c) => `
        <div class="row-card">
          <div><strong>${escapeHtml(c.name)}</strong><div class="small-muted">📞 ${escapeHtml(c.phone)} · Visits: ${Number(c.visitCount || 1)} · Spend: ${formatInr(c.totalSpendInr || 0)}</div></div>
          <span class="badge b-ok">⭐ ${Number(c.pointsBalance || 0)} PTS</span>
        </div>`).join("")
    : '<p class="small-muted">Loyalty customers appear automatically when you enter a 10-digit mobile at POS checkout!</p>';
}

$("rt-form-promo")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("managePromos")) return;
  const pType = $("rt-pr-type").value;
  const v1 = Number($("rt-pr-v1").value || 0);
  const v2 = Number($("rt-pr-v2").value || 0);
  const name = $("rt-pr-name").value.trim();
  await withRtButton($("rt-btn-save-promo"), "Saving...", async () => {
    const id = buildDeterministicRetailId("pro", name);
    await setDoc(doc(db, "rt_orgs", orgId, "promotions", id), {
      id, name, promoType: pType, sku: normalizeBarcode($("rt-pr-sku").value || "ALL") || "ALL",
      minQty: Math.max(1, Number($("rt-pr-min").value || 1)),
      discountPct: pType === "PCT_OFF" ? Math.min(50, v1) : 0,
      flatDiscountInr: pType === "FLAT_INR" ? v1 : 0,
      buyQty: pType === "BUY_X_GET_Y" ? Math.max(1, v1) : 0,
      freeQty: pType === "BUY_X_GET_Y" ? Math.max(1, v2) : 0,
      active: true, createdAtMs: Date.now(), updatedAt: serverTimestamp()
    }, { merge: true });
    await writeRetailAudit("PROMO_SAVED", id, `Activated promotion ${name}`);
    e.target.reset();
    await loadCloudData();
    renderPromosTab();
    flash(`✔ Activated Promotion "${name}"!`, "ok");
  });
});

// ===== TAB 6: DAILY CASH CLOSING (Z-REPORT) =====
function updateCashClosePreview() {
  const box = $("rt-close-preview");
  if (!box) return;
  const dateStr = $("rt-cl-date")?.value || todayIsoIst();
  const z = computeDailyCashClose({
    storeId: activeStoreId, dateStr,
    openingFloatInr: Number($("rt-cl-float")?.value || 0),
    countedCashInr: Number($("rt-cl-counted")?.value || 0),
    bills, returns: returnsList
  });
  box.className = `rt-alert ${z.varianceInr === 0 ? "rt-alert-ok" : "rt-alert-warn"}`;
  box.innerHTML = `Store <strong>${escapeHtml(activeStoreId)}</strong> (${escapeHtml(dateStr)}) · Bills: <strong>${z.billCount}</strong> · Cash Sales: <strong>${formatInr(z.cashSalesInr)}</strong> · UPI: <strong>${formatInr(z.upiSalesInr)}</strong> · Card: <strong>${formatInr(z.cardSalesInr)}</strong> · Cash Refunds: <strong>${formatInr(z.cashRefundsInr)}</strong><br/>Expected Drawer Cash: <strong>${formatInr(z.expectedDrawerCashInr)}</strong> · Counted: <strong>${formatInr(z.countedCashInr)}</strong> · Variance: <strong>${z.varianceInr >= 0 ? "+" : ""}${formatInr(z.varianceInr)} (${z.varianceStatus})</strong>`;
}

["rt-cl-date", "rt-cl-float", "rt-cl-counted"].forEach((id) => {
  $(id)?.addEventListener("input", updateCashClosePreview);
  $(id)?.addEventListener("change", updateCashClosePreview);
});

function renderDailyCloseTab() {
  updateCashClosePreview();
  $("rt-closes-list").innerHTML = dayCloses.length
    ? dayCloses.slice(0, 30).map((z) => `
        <div class="row-card">
          <div>
            <strong>Z-Report · ${escapeHtml(z.dateStr)} (${escapeHtml(z.storeId)})</strong>
            <span class="badge ${z.varianceInr === 0 ? "b-ok" : "b-warn"}" style="margin-left:6px;">${escapeHtml(z.varianceStatus)}</span>
            <div class="small-muted">Gross: ${formatInr(z.grossSalesInr)} · Cash ${formatInr(z.cashSalesInr)} | UPI ${formatInr(z.upiSalesInr)} | Card ${formatInr(z.cardSalesInr)} · Expected ${formatInr(z.expectedDrawerCashInr)} vs Counted ${formatInr(z.countedCashInr)} (${z.varianceInr >= 0 ? "+" : ""}${formatInr(z.varianceInr)})</div>
          </div>
          <span class="small-muted">${escapeHtml(z.closedByEmail || "")}</span>
        </div>`).join("")
    : '<p class="small-muted">No daily cash closings locked yet.</p>';
}

$("rt-form-close")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("dailyCashClose")) return;
  const dateStr = $("rt-cl-date").value || todayIsoIst();
  const zId = buildDeterministicRetailId("zrep", `${activeStoreId}_${dateStr}`);
  const zRef = doc(db, "rt_orgs", orgId, "day_closes", zId);
  const z = computeDailyCashClose({
    storeId: activeStoreId, dateStr,
    openingFloatInr: Number($("rt-cl-float").value || 0),
    countedCashInr: Number($("rt-cl-counted").value || 0),
    bills, returns: returnsList
  });
  await withRtButton($("rt-btn-commit-close"), "Locking Z-Report...", async () => {
    if ((await getDoc(zRef)).exists()) {
      flash(`Daily Cash Close for ${activeStoreId} on ${dateStr} is already locked (immutable)!`, "error");
      return;
    }
    await setDoc(zRef, {
      id: zId, ...z, note: $("rt-cl-note").value.trim(),
      closedByUid: bridge?.uid || "", closedByEmail: bridge?.email || "",
      createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
    await writeRetailAudit("DAILY_CASH_CLOSED", zId, `Z-Report ${activeStoreId} ${dateStr}: Expected ${formatInr(z.expectedDrawerCashInr)}, Counted ${formatInr(z.countedCashInr)}, Var ${z.varianceInr}`);
    await loadCloudData();
    renderDailyCloseTab();
    flash(`✔ Locked Immutable Daily Cash Close Z-Report (${z.varianceStatus})!`, "ok");
  });
});

// ===== TAB 7: PROFITABILITY, GSTN, TALLY & IMMUTABLE AUDIT =====
function renderReportsTab() {
  const rep = computeRetailProfitabilityReport({ bills, returns: returnsList, items: sfItems, storeId: activeStoreId });
  $("rt-rep-kpis").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(rep.netSalesInr)}</strong><span>Net Retail Sales</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.grossProfitInr)}</strong><span>Gross Profit (${rep.grossMarginPct}%)</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.totalGst)}</strong><span>Total GST Collected</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.cashInr)}</strong><span>Reconciled Cash</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.upiInr)}</strong><span>Reconciled UPI</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.cardInr)}</strong><span>Reconciled Card</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.stockValueInr)}</strong><span>Store Stock Value</span></div>
  `;

  $("rt-top-skus-wrap").innerHTML = rep.topSkus.length
    ? `<table class="rt-table"><thead><tr><th>SKU</th><th>Fast-Moving Product</th><th class="num">Qty Sold</th><th class="num">Revenue</th><th class="num">Est. Profit</th></tr></thead><tbody>${rep.topSkus
        .map((s) => `<tr><td><strong>${escapeHtml(s.sku)}</strong></td><td>${escapeHtml(s.name)}</td><td class="num">${s.qtySold}</td><td class="num"><strong>${formatInr(s.revenueInr)}</strong></td><td class="num" style="color:#059669;">${formatInr(s.profitInr)}</td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">Complete your first POS bill to see live SKU profitability.</p>';

  $("rt-audit-list").innerHTML = auditLogs.length
    ? auditLogs.slice(0, 60).map((a) => `
        <div class="row-card" style="padding:9px 12px;">
          <div>
            <strong>${escapeHtml(a.action)}</strong> <span class="small-muted">(${escapeHtml(a.target || "")})</span>
            <div class="small-muted">${escapeHtml(a.summary || "")}</div>
            <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(a.actorEmail || a.actorUid)} (${escapeHtml(a.actorRole || "")})</div>
          </div>
          <span class="small-muted">${escapeHtml(formatTimestamp(a.createdAt || a.createdAtMs))}</span>
        </div>`).join("")
    : '<p class="small-muted">No audit logs yet.</p>';
}

$("rt-btn-gstn-export")?.addEventListener("click", async () => {
  if (!can("exportGstTally")) { flash("Permission denied.", "error"); return; }
  const res = buildRetailGstnExports(bills, storeCfg.gstin);
  if (!res.ready) { flash(res.error, "error"); return; }
  downloadFile(`RetailFlow-GSTR1-B2CS-${todayIsoIst()}.csv`, res.b2csCsv, "text/csv;charset=utf-8");
  if (res.b2bCount > 0) downloadFile(`RetailFlow-GSTR1-B2B-${todayIsoIst()}.csv`, res.b2bCsv, "text/csv;charset=utf-8");
  await writeRetailAudit("RETAIL_GSTN_EXPORT", todayIsoIst(), `Exported GSTR-1 B2CS(${res.b2csCount}) + B2B(${res.b2bCount})`);
  flash(`✔ Exported genuine GSTN GSTR-1 CSVs (B2CS=${res.b2csCount}, B2B=${res.b2bCount})!`, "ok");
});

$("rt-btn-tally-xml")?.addEventListener("click", async () => {
  if (!can("exportGstTally")) { flash("Permission denied.", "error"); return; }
  const xml = buildRetailTallyXml({ companyName: storeCfg.name, bills, purchases });
  downloadFile(`RetailFlow-TallyPrime-${todayIsoIst()}.xml`, xml, "application/xml;charset=utf-8");
  await writeRetailAudit("RETAIL_TALLY_XML", todayIsoIst(), `Exported TallyPrime Retail XML (${bills.length} bills)`);
  flash("✔ Downloaded TallyPrime Retail Vouchers XML!", "ok");
});

$("rt-btn-backup-json")?.addEventListener("click", () => {
  const payload = { schema: "RETAILFLOW_BACKUP_V29", version: FLOWVERSE_VERSION, exportedAtUtc: new Date().toISOString(), orgId, bills, returnsList, purchases, promotions, customers, dayCloses, auditLogs };
  downloadFile(`retailflow-backup-${todayIsoIst()}.json`, JSON.stringify(payload, null, 2), "application/json");
  flash("✔ Downloaded RetailFlow Backup (JSON)!", "ok");
});

$("rt-btn-export-audit")?.addEventListener("click", () => {
  const rows = [
    ["Timestamp", "Store", "Action", "Target", "Summary", "ActorEmail", "Role"].join(","),
    ...auditLogs.map((a) => [formatTimestamp(a.createdAt || a.createdAtMs), a.storeId || "", a.action, a.target, a.summary, a.actorEmail, a.actorRole].map(escCsv).join(","))
  ];
  downloadFile(`retailflow-mca-audit-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${auditLogs.length} immutable RetailFlow audit entries.`, "ok");
});

$("rt-btn-refresh")?.addEventListener("click", (ev) =>
  withRtButton(ev.currentTarget, "Refreshing...", async () => {
    const res = await loadCloudData();
    renderActiveTab();
    flash(res.ok ? "✔ Refreshed live Retail POS, StockFlow store inventory & bills!" : `Refresh warning: ${res.error}`, res.ok ? "ok" : "warn");
  })
);

// ===== BOOT FROM FLOWVERSE BRIDGE =====
async function bootFromBridge(br) {
  if (!br || orgId) return;
  bridge = br;
  orgId = br.workspaceUid || br.uid;
  staffRole = String(br.role || "workspace_owner").toLowerCase();
  isAdmin = Boolean(br.isAdmin);
  isReadOnly = Boolean(br.isReadOnly) || staffRole === "ca_auditor";

  const bs = br.businessSetup || {};
  storeCfg.name = br.companyName || storeCfg.name;
  if (bs.gstin) {
    storeCfg.gstin = bs.gstin;
    const gm = parseRetailGstin(bs.gstin);
    if (gm.valid) storeCfg.stateCode = gm.stateCode;
  }
  if (bs.upiId) storeCfg.upiId = bs.upiId;
  if (bs.city || bs.state) storeCfg.address = [bs.city, bs.state].filter(Boolean).join(", ");
  if (bs.invoiceFooter) storeCfg.footer = bs.invoiceFooter;

  applyRoleControls();
  const res = await loadCloudData();
  hide("rt-loading");
  show("rt-app");
  if (!res.ok) flash("Cloud load note: " + res.error, "warn");
  offlineQueueCtrl = mountOfflineQueuePill({ containerSelector: ".rt-top-right", namespace: `retail_${orgId}`, onSyncNow: syncOfflineRetailBills });
  if (navigator.onLine !== false) setTimeout(() => offlineQueueCtrl?.triggerSync(), 1500);
  switchTab("pos");
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}

$("rt-btn-sync-hub")?.addEventListener("click", (ev) =>
  withRtButton(ev.currentTarget, "Syncing Hub...", async () => {
    if (isReadOnly || !can("manageItems")) {
      flash("Permission denied: only Business Owner or Manager can sync Store/SKU masters from Hub.", "error");
      return;
    }
    const m = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { branches: [], items: [] };
    const batch = writeBatch(db);
    let cnt = 0;
    let skipped = 0;
    for (const b of m.branches || []) {
      const code = normalizeBarcode(b.code || b.id || "ST");
      const whRef = doc(db, "sf_orgs", orgId, "warehouses", code);
      const whSnap = await getDoc(whRef);
      if (whSnap.exists()) { skipped += 1; continue; }
      batch.set(whRef, { id: code, code, name: b.name || code, city: b.city || "", active: true, updatedAt: serverTimestamp() });
      cnt += 1;
    }
    for (const it of m.items || []) {
      const sku = normalizeBarcode(it.sku || it.name);
      if (sfItems.some((x) => normalizeBarcode(x.sku) === sku)) { skipped += 1; continue; }
      const id = buildDeterministicRetailId("it", sku);
      const itemRef = doc(db, "sf_orgs", orgId, "items", id);
      const itemSnap = await getDoc(itemRef);
      if (itemSnap.exists()) { skipped += 1; continue; }
      batch.set(itemRef, {
        id, sku, barcode: sku, name: it.name, hsn: it.hsn || "", gstRate: Number(it.gstRate || 0),
        unit: it.unit || "Pcs", purchaseRate: round2(Number(it.saleRateInr || 0) * 0.8), saleRate: Number(it.saleRateInr || 0),
        minStock: Number(it.minStockQty || 10), trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG",
        warehouseStock: { [activeStoreId]: 0 }, totalStockQty: 0, avgUnitCost: round2(Number(it.saleRateInr || 0) * 0.8),
        stockValueInr: 0, updatedAt: serverTimestamp()
      });
      cnt += 1;
    }
    if (cnt > 0) await batch.commit();
    await loadCloudData();
    renderActiveTab();
    flash(
      cnt > 0
        ? `✔ Added ${cnt} new Store/SKU record(s) from FlowVerse-ERP Shared Hub Masters (${skipped} existing preserved safely)!`
        : `Hub Masters checked — ${skipped} existing record(s) preserved (no overwrites).`,
      "ok"
    );
  })
);

async function syncOfflineRetailBills() {
  if (!orgId || isReadOnly || !can("posBilling")) return;
  const ns = `retail_${orgId}`;
  const queued = listOfflineOps(ns);
  if (!queued.length) return;
  let synced = 0;
  for (const entry of queued) {
    const b = entry.payload;
    try {
      const bRef = doc(db, "rt_orgs", orgId, "bills", b.id);
      const ex = await getDoc(bRef);
      if (ex.exists()) {
        removeOfflineOp(ns, entry.id);
        continue;
      }
      await runTransaction(db, async (tx) => {
        const lines = Array.isArray(b.lines) ? b.lines : [];
        const iRefs = lines.map((l) => doc(db, "sf_orgs", orgId, "items", l.itemId));
        const iSnaps = await Promise.all(iRefs.map((r) => tx.get(r)));
        tx.set(bRef, { ...b, syncedFromOffline: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        tx.set(doc(db, "rt_orgs", orgId, "payment_ledger", `pay_${b.id}`), {
          id: `pay_${b.id}`, billId: b.id, billNo: b.billNo, storeId: b.storeId || activeStoreId, dateStr: b.dateStr,
          amountInr: b.grandTotal, paymentMode: b.paymentMode, paymentBreakdown: b.paymentBreakdown || {},
          paymentRef: b.paymentRef || "", actorUid: bridge?.uid || "", createdAtMs: b.createdAtMs || Date.now(), createdAt: serverTimestamp()
        });
        const liveOffItemMap = new Map();
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          const snap = iSnaps[i];
          if (!snap || !snap.exists()) continue;
          const curItem = liveOffItemMap.get(snap.id) || { id: snap.id, ...snap.data() };
          const mov = applyStockMovementToItem({
            item: curItem, warehouseId: b.storeId || activeStoreId,
            txnType: "RETAIL_SYNC", qty: Number(ln.stockOutQty ?? ln.qty ?? 1), allowNegativeStock: true
          });
          if (mov.ok) {
            liveOffItemMap.set(snap.id, {
              ...curItem,
              warehouseStock: mov.warehouseStock,
              totalStockQty: mov.nextTotalQty,
              avgUnitCost: mov.nextAvgCost,
              stockValueInr: mov.stockValueInr,
              fifoLayers: mov.fifoLayers
            });
            tx.set(iRefs[i], { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, avgUnitCost: mov.nextAvgCost, stockValueInr: mov.stockValueInr, fifoLayers: mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
            tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${b.id}_${i}`), {
              id: `sl_${b.id}_${i}`, txnId: b.id, docNo: b.billNo, txnType: "RETAIL_SYNC", dateStr: b.dateStr,
              itemId: ln.itemId, sku: ln.sku || ln.itemId, itemName: ln.name, warehouseId: b.storeId || activeStoreId,
              qtyIn: 0, qtyOut: Number(ln.stockOutQty ?? ln.qty ?? 1), balanceAfter: mov.nextWhQty,
              unitCost: mov.nextAvgCost, valueDeltaInr: round2(-mov.cogsInr),
              notes: `Synced Offline POS ${b.billNo}`, actorUid: bridge?.uid || "", createdAtMs: Date.now() + i, createdAt: serverTimestamp()
            });
          }
        }
      });
      removeOfflineOp(ns, entry.id);
      synced += 1;
    } catch (err) {
      if (isLikelyOfflineError(err)) break;
      console.warn("[Retail Offline Sync]", entry.id, err);
    }
  }
  if (synced > 0) {
    await loadCloudData();
    renderActiveTab();
    flash(`✔ Synced ${synced} offline POS bill(s) to cloud & updated StockFlow inventory!`, "ok");
  }
}
