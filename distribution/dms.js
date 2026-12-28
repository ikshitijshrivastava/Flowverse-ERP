// FlowVerse DistributionFlow-ERP Commercial FMCG DMS Client (v28.0.0)
// Guarantees:
//   - Hydrates directly from FlowVerseBridge SSO (zero second login, zero anonymous auth clobber!)
//   - True atomic StockFlow-ERP integration (`sf_orgs/{orgId}`) inside single Firestore `runTransaction`s:
//       Primary GRN credits StockFlow WH + Principal AP; Secondary Fulfilment deducts `billedQty + freeQty` + Retailer AR!
//   - Prevents duplicate orders/GRNs/UTRs, unauthorized extra discounts, negative stock & concurrent overwrites
//   - Complete Principal -> Distributor -> Retailer workflows, Schemes, Beats, Targets, Returns, Claims, Tally & SAP!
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
  hasDistributionPermission,
  getMaxAllowedExtraDiscountPct,
  parseGstinMetadata,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
import {
  round2,
  round4,
  normalizeCode,
  buildDeterministicDmsKey,
  evaluateOrderLineWithSchemes,
  validateRetailerCreditLimit,
  validateCollectionReconciliation,
  computeSalesReturnAndClaim,
  computeReplenishmentSuggestions,
  computeSalesmanPerformance,
  computePrincipalDashboard
} from "/distribution/dms-engine.js";
import {
  buildDmsTallyXml,
  buildDmsSapPack,
  createDmsBackupEnvelope
} from "/distribution/dms-integrations.js";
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
let activeTab = "dash";
let orgStateCode = "29";

// DMS State
let principals = [];
let primaryOrders = [];
let secondaryOrders = [];
let retailers = [];
let beats = [];
let beatVisits = [];
let salesmanTargets = [];
let schemes = [];
let claims = [];
let collections = [];
let auditLogs = [];

// Live StockFlow State (Cross-Module Synchronization)
let sfWarehouses = [];
let sfItems = [];
let sfBatches = [];
let stockFlowLinked = false;
let offlineDmsCtrl = null;

function can(permKey) {
  return hasDistributionPermission(staffRole, permKey, isAdmin);
}

function maxExtraDiscPct() {
  return getMaxAllowedExtraDiscountPct(staffRole, isAdmin);
}

function showToast(msg, type = "info") {
  const stack = $("df-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  t.className = `df-toast df-toast-${safe}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safe === "error" ? 7500 : 5000);
}

function flash(msg, type = "info") {
  const el = $("df-alert");
  if (el) {
    el.className = `df-alert df-alert-${type}`;
    el.textContent = msg;
    show("df-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => { if (el.textContent === msg) hide("df-alert"); }, 5500);
    }
  }
  showToast(msg, type);
}

async function withDfButton(btn, busyText, fn) {
  if (btn && btn.dataset.dfBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.dfBusy = "1";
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
      delete btn.dataset.dfBusy;
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
}

function todayIsoIst() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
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

async function writeDmsAudit(action, target, summary) {
  if (isReadOnly || !orgId || !bridge) return;
  const entry = {
    action,
    target: String(target || ""),
    summary: String(summary || ""),
    actorUid: bridge.uid || "",
    actorEmail: bridge.email || "",
    actorRole: staffRole,
    createdAtMs: Date.now(),
    immutableStandard: "MCA_RULE_3_1"
  };
  auditLogs.unshift({ id: makeId("aud"), ...entry });
  try {
    await addDoc(collection(db, "df_orgs", orgId, "audit_logs"), { ...entry, createdAt: serverTimestamp() });
  } catch (err) {
    console.warn("[DistributionFlow Audit]", err);
  }
}

// ===== LOAD ALL DMS + LIVE STOCKFLOW COLLECTIONS =====
async function loadCloudData() {
  if (!orgId) return { ok: false, error: "No orgId" };
  try {
    const [
      orgSnap, prSnap, poSnap, soSnap, retSnap, btSnap, visSnap, tgtSnap, schSnap, clmSnap, colSnap, audSnap,
      sfWhSnap, sfItSnap, sfBatSnap
    ] = await Promise.all([
      getDoc(doc(db, "df_orgs", orgId)),
      getDocs(collection(db, "df_orgs", orgId, "principals")),
      getDocs(collection(db, "df_orgs", orgId, "primary_orders")),
      getDocs(collection(db, "df_orgs", orgId, "secondary_orders")),
      getDocs(collection(db, "df_orgs", orgId, "retailers")),
      getDocs(collection(db, "df_orgs", orgId, "beats")),
      getDocs(collection(db, "df_orgs", orgId, "beat_visits")),
      getDocs(collection(db, "df_orgs", orgId, "salesman_targets")),
      getDocs(collection(db, "df_orgs", orgId, "schemes")),
      getDocs(collection(db, "df_orgs", orgId, "claims")),
      getDocs(collection(db, "df_orgs", orgId, "collection_ledger")),
      getDocs(collection(db, "df_orgs", orgId, "audit_logs")),
      getDocs(collection(db, "sf_orgs", orgId, "warehouses")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "items")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "batches")).catch(() => null)
    ]);

    if (!orgSnap.exists() && can("managePrincipals")) {
      await setDoc(doc(db, "df_orgs", orgId), {
        id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId,
        name: bridge?.companyName || "FlowVerse Distributor",
        companyName: bridge?.companyName || "FlowVerse Distributor",
        version: FLOWVERSE_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    principals = prSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    primaryOrders = poSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    secondaryOrders = soSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    retailers = retSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    beats = btSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    beatVisits = visSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    salesmanTargets = tgtSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    schemes = schSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    claims = clmSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    collections = colSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    auditLogs = audSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    if (sfWhSnap && sfItSnap) {
      stockFlowLinked = true;
      sfWarehouses = sfWhSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.code || "").localeCompare(b.code || ""));
      sfItems = sfItSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      sfBatches = (sfBatSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.expiryDate || "9999").localeCompare(b.expiryDate || "9999"));
    } else {
      stockFlowLinked = false;
      sfWarehouses = [];
      sfItems = [];
      sfBatches = [];
    }

    updateBadgesAndTopbar();
    populateAllDropdowns();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[DistributionFlow Load]", err);
    return { ok: false, error: err?.message || err?.code || "Load failed" };
  }
}

function updateBadgesAndTopbar() {
  $("df-brand-name").textContent = `${bridge?.companyName || "FlowVerse"} — DistributionFlow-ERP`;
  const sfPill = $("df-sf-pill");
  if (sfPill) {
    sfPill.textContent = stockFlowLinked ? `📦 StockFlow Synced (${sfItems.length} SKUs)` : "📦 StockFlow (Enable Stock Module)";
    sfPill.className = `df-pill ${stockFlowLinked ? "ok" : ""}`;
  }
  const bookedCnt = secondaryOrders.filter((o) => o.status === "BOOKED").length;
  const bEl = $("dcnt-booked");
  if (bEl) {
    bEl.textContent = String(bookedCnt);
    bEl.classList.toggle("hidden", bookedCnt === 0);
  }
  const capBadge = $("df-disc-cap-badge");
  if (capBadge) capBadge.textContent = `Max Extra Disc: ${maxExtraDiscPct()}%`;
}

function applyRoleControls() {
  const roleMeta = WORKSPACE_STAFF_ROLES[staffRole] || { label: staffRole };
  $("df-role-pill").textContent = isAdmin ? "SUPER ADMIN" : (roleMeta.label || staffRole).split(" ")[0].toUpperCase();
  if (isReadOnly) show("df-ro-banner");

  if (!can("managePrincipals")) {
    $("df-form-principal")?.querySelectorAll("input, button").forEach((el) => { el.disabled = true; });
    if ($("df-btn-seed-demo")) $("df-btn-seed-demo").disabled = true;
  }
  if (!can("primaryPoGrn")) {
    $("df-form-primary-po")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("bookOrder")) {
    $("df-form-sec-order")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageBeatsTargets")) {
    $("df-form-beat")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    $("df-form-target")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("onboardRetailer")) {
    $("df-form-retailer")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("recordCollection")) {
    $("df-form-collect")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageSchemes")) {
    $("df-form-scheme")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("handleReturnsClaims")) {
    $("df-form-return")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
}

function populateAllDropdowns() {
  const setSel = (id, html) => {
    const el = $(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = html;
    if (prev && Array.from(el.options).some((o) => o.value === prev)) el.value = prev;
  };

  const prOpts = principals.length
    ? principals.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.brand || "FMCG")})</option>`).join("")
    : '<option value="">Add a Principal Company first</option>';
  setSel("df-po-principal", prOpts);
  setSel("df-rtn-principal", '<option value="">-- Select Principal --</option>' + prOpts);

  const whOpts = sfWarehouses.length
    ? sfWarehouses.map((w) => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.code)} — ${escapeHtml(w.name)}</option>`).join("")
    : '<option value="WH-MAIN">WH-MAIN — Main Warehouse</option>';
  ["df-po-wh", "df-so-wh"].forEach((id) => setSel(id, whOpts));

  const itOpts = sfItems.length
    ? sfItems.map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.sku || i.id)} · ${escapeHtml(i.name)} (Stock: ${Number(i.totalStockQty || 0)} ${escapeHtml(i.unit || "Pcs")})</option>`).join("")
    : '<option value="">No StockFlow SKUs yet — tap Seed Demo</option>';
  ["df-po-item", "df-so-item", "df-rtn-item"].forEach((id) => setSel(id, itOpts));

  const retOpts = retailers.length
    ? retailers.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (Due: ${formatInr(r.outstandingArInr || 0)})</option>`).join("")
    : '<option value="">Onboard a retailer first</option>';
  ["df-so-retailer", "df-vis-retailer", "df-col-retailer", "df-rtn-retailer"].forEach((id) => setSel(id, retOpts));

  const btOpts = '<option value="">-- Unassigned Beat --</option>' + beats.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)} (${escapeHtml(b.day)})</option>`).join("");
  setSel("df-ret-beat", btOpts);

  if ($("df-so-salesman") && !$("df-so-salesman").value) $("df-so-salesman").value = bridge?.email || "Field Rep";
  if ($("df-vis-salesman") && !$("df-vis-salesman").value) $("df-vis-salesman").value = bridge?.email || "Field Rep";
  if ($("df-tgt-month") && !$("df-tgt-month").value) $("df-tgt-month").value = todayIsoIst().slice(0, 7);

  updateCollectionInvoicesDropdown();
  updateSecondaryOrderPreview();
}

function updateCollectionInvoicesDropdown() {
  const retId = $("df-col-retailer")?.value || "";
  const openOrders = secondaryOrders.filter((o) => o.retailerId === retId && o.status === "FULFILLED" && Number(o.balanceDueInr || 0) > 0);
  const el = $("df-col-order");
  if (!el) return;
  el.innerHTML =
    '<option value="">-- On-Account Collection (Reduces Overall AR) --</option>' +
    openOrders.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.docNo)} · Due ${formatInr(o.balanceDueInr)} (${escapeHtml(o.dateStr)})</option>`).join("");
}

$("df-col-retailer")?.addEventListener("change", updateCollectionInvoicesDropdown);

function switchTab(tab) {
  activeTab = tab;
  ["dash", "primary", "orders", "beats", "retailers", "stock", "returns", "int"].forEach((t) => {
    $("dtab-" + t)?.classList.toggle("active", t === tab);
    $("dpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  renderActiveTab();
}

function renderActiveTab() {
  if (activeTab === "dash") renderPrincipalDashboardTab();
  else if (activeTab === "primary") renderPrimaryTab();
  else if (activeTab === "orders") renderSecondaryOrdersTab();
  else if (activeTab === "beats") renderBeatsTab();
  else if (activeTab === "retailers") renderRetailersTab();
  else if (activeTab === "stock") renderStockTab();
  else if (activeTab === "returns") renderReturnsTab();
  else if (activeTab === "int") renderIntegrationsTab();
}

["dash", "primary", "orders", "beats", "retailers", "stock", "returns", "int"].forEach((t) => {
  $("dtab-" + t)?.addEventListener("click", () => switchTab(t));
});

// ===== TAB 1: PRINCIPAL COMPANY DASHBOARD =====
function renderPrincipalDashboardTab() {
  const dash = computePrincipalDashboard({ principals, primaryOrders, secondaryOrders, retailers, items: sfItems, claims });
  $("df-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(dash.secondarySalesInr)}</strong><span>Secondary Sales (Retail)</span></div>
    <div class="kpi-box"><strong>${formatInr(dash.primarySalesInr)}</strong><span>Primary Sales (GRN)</span></div>
    <div class="kpi-box"><strong>${formatInr(dash.distributorStockValueInr)}</strong><span>Distributor Stock Value</span></div>
    <div class="kpi-box"><strong>${formatInr(dash.totalRetailerArInr)}</strong><span>Retailer AR Pending</span></div>
    <div class="kpi-box"><strong>${formatInr(dash.totalSchemeSpendInr)}</strong><span>Scheme / Free Spend</span></div>
    <div class="kpi-box"><strong>${formatInr(dash.pendingClaimsInr)}</strong><span>Open Principal Claims</span></div>
    <div class="kpi-box"><strong>${dash.retailerCoveragePct}%</strong><span>Retailer Coverage (${dash.activeBilledRetailers}/${dash.totalRetailers})</span></div>
  `;

  $("df-principal-scorecard").innerHTML = dash.byPrincipal.length
    ? dash.byPrincipal.map((p) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(p.name)}</strong> <span class="badge b-info">${escapeHtml(p.brand)}</span>
            <div class="small-muted">Primary Purchased: <strong>${formatInr(p.primarySalesInr)}</strong> · Pending Claims: <strong>${formatInr(p.pendingClaimsInr)}</strong></div>
          </div>
          <div style="text-align:right;font-size:12px;">AP Due: <strong style="color:${p.outstandingApInr > 0 ? "#dc2626" : "#059669"};">${formatInr(p.outstandingApInr)}</strong></div>
        </div>`).join("")
    : '<p class="small-muted">No Principals added yet. Tap ⚡ Seed FMCG Demo Setup to launch a full Principal → Distributor → Retailer flow in 10 seconds!</p>';

  const repl = computeReplenishmentSuggestions({ items: sfItems, secondaryOrders });
  $("df-dash-replenish").innerHTML = repl.length
    ? repl.slice(0, 5).map((r) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(r.sku)} · ${escapeHtml(r.name)}</strong>
            <div class="small-muted">On Hand: <strong>${r.onHand}</strong> (Min: ${r.minStock}) · Suggested PO: <strong>${r.suggestedOrderQty} ${escapeHtml(r.unit)}</strong> (${formatInr(r.estPurchaseValueInr)})</div>
          </div>
          <button type="button" class="btn btn-brand btn-sm" data-quick-po="${escapeHtml(r.itemId)}" data-quick-qty="${r.suggestedOrderQty}">Raise PO →</button>
        </div>`).join("")
    : '<p class="small-muted">✔ All distributor SKUs are above minimum replenishment levels.</p>';

  $("df-dash-replenish").querySelectorAll("[data-quick-po]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("primary");
      if ($("df-po-item")) $("df-po-item").value = btn.getAttribute("data-quick-po");
      if ($("df-po-qty")) $("df-po-qty").value = btn.getAttribute("data-quick-qty");
      if ($("df-po-ref")) $("df-po-ref").value = `PO-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    });
  });

  const perf = computeSalesmanPerformance({ salesmanTargets, secondaryOrders, beatVisits });
  $("df-dash-salesmen").innerHTML = perf.length
    ? perf.slice(0, 5).map((s) => `
        <div class="row-card" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong>${escapeHtml(s.salesmanName)}</strong>
            <span>Achieved: <strong>${formatInr(s.achievedSalesInr)}</strong> / ${formatInr(s.targetSalesInr)} (<strong>${s.attainmentPct}%</strong>) · Strike: ${s.strikeRatePct}% · Incentive: <strong style="color:#059669;">${formatInr(s.incentiveInr)}</strong></span>
          </div>
          <div class="prog-wrap"><div class="prog-fill ${s.attainmentPct < 80 ? "warn" : ""}" style="width:${Math.min(100, s.attainmentPct)}%;"></div></div>
        </div>`).join("")
    : '<p class="small-muted">Add salesman targets under 🗺️ Beats &amp; Salesmen to track monthly attainment &amp; incentives.</p>';
}

// Zero-Training FMCG Demo Seeder (Seeds Principal, Beats, Retailers, Scheme, Target + StockFlow Warehouses & FMCG SKUs!)
$("df-btn-seed-demo")?.addEventListener("click", async (ev) => {
  if (!can("managePrincipals")) return;
  await withDfButton(ev.currentTarget, "Seeding FMCG DMS...", async () => {
    const batch = writeBatch(db);
    // 1. Principal
    batch.set(doc(db, "df_orgs", orgId, "principals", "pr_hfl"), {
      id: "pr_hfl", name: "Hindustan FMCG Foods Ltd", brand: "FreshSip & CrispCo", gstin: "27AABCH1234F1Z5",
      stateCode: "27", marginPct: 8, outstandingApInr: 0, updatedAt: serverTimestamp()
    }, { merge: true });
    // 2. Beats
    batch.set(doc(db, "df_orgs", orgId, "beats", "bt_mon_krm"), { id: "bt_mon_krm", name: "Koramangala East", day: "Monday", salesmanName: bridge?.email || "Ravi Kumar", updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "df_orgs", orgId, "beats", "bt_tue_hsr"), { id: "bt_tue_hsr", name: "HSR Layout Sec 2", day: "Tuesday", salesmanName: bridge?.email || "Ravi Kumar", updatedAt: serverTimestamp() }, { merge: true });
    // 3. Retailers
    batch.set(doc(db, "df_orgs", orgId, "retailers", "ret_balaji"), { id: "ret_balaji", code: "RET-01", name: "Sri Balaji Kirana Store", beatId: "bt_mon_krm", beatName: "Koramangala East", channel: "Kirana / General Trade", phone: "9845100200", gstin: "", stateCode: orgStateCode, creditLimitInr: 50000, outstandingArInr: 0, updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "df_orgs", orgId, "retailers", "ret_freshmart"), { id: "ret_freshmart", code: "RET-02", name: "FreshMart Supermarket", beatId: "bt_tue_hsr", beatName: "HSR Layout Sec 2", channel: "Supermarket / Modern Trade", phone: "9845300400", gstin: "29AABCF5678K1Z2", stateCode: "29", creditLimitInr: 150000, outstandingArInr: 0, updatedAt: serverTimestamp() }, { merge: true });
    // 4. Active Scheme (Buy 10 Get 1 Free!)
    batch.set(doc(db, "df_orgs", orgId, "schemes", "sch_b10g1"), { id: "sch_b10g1", name: "FMCG Launch: Buy 10 Get 1 Free", schemeType: "BUY_X_GET_Y", sku: "ALL", minQty: 10, buyQty: 10, freeQty: 1, active: true, createdAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
    // 5. Salesman Monthly Target
    batch.set(doc(db, "df_orgs", orgId, "salesman_targets", "tgt_demo_rep"), { id: "tgt_demo_rep", salesmanName: bridge?.email || "Ravi Kumar", salesmanEmail: bridge?.email || "", month: todayIsoIst().slice(0, 7), targetSalesInr: 150000, targetCalls: 25, incentiveRatePct: 1.5, updatedAt: serverTimestamp() }, { merge: true });
    await batch.commit();

    // Also seed StockFlow WH-MAIN + 2 FMCG SKUs if StockFlow is enabled!
    try {
      const sfBatch = writeBatch(db);
      sfBatch.set(doc(db, "sf_orgs", orgId), { id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId, companyName: bridge?.companyName || "FlowVerse Distributor", allowNegativeStock: false, updatedAt: serverTimestamp() }, { merge: true });
      sfBatch.set(doc(db, "sf_orgs", orgId, "warehouses", "WH-MAIN"), { id: "WH-MAIN", code: "WH-MAIN", name: "Distributor Main Godown", city: "Bengaluru", active: true, isDefault: true, updatedAt: serverTimestamp() }, { merge: true });
      const fmcgSkus = [
        { id: "it_fmcg_mango", sku: "FS-MANGO-1L", name: "FreshSip Mango Juice 1L Pack", hsn: "2202", gstRate: 12, unit: "Case", purchaseRate: 420, saleRate: 480, minStock: 15, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", principalId: "pr_hfl" },
        { id: "it_fmcg_chips", sku: "CC-MASALA-24", name: "CrispCo Masala Chips Carton (24s)", hsn: "2106", gstRate: 12, unit: "Carton", purchaseRate: 180, saleRate: 215, minStock: 20, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", principalId: "pr_hfl" }
      ];
      for (const s of fmcgSkus) {
        if (sfItems.some((x) => x.sku === s.sku)) continue;
        sfBatch.set(doc(db, "sf_orgs", orgId, "items", s.id), { ...s, warehouseStock: { "WH-MAIN": 50 }, totalStockQty: 50, avgUnitCost: s.purchaseRate, stockValueInr: round2(50 * s.purchaseRate), fifoLayers: [], activeSerials: [], updatedAt: serverTimestamp() }, { merge: true });
      }
      await sfBatch.commit();
    } catch (sfErr) {
      console.warn("[DMS StockFlow Demo Seed]", sfErr);
    }

    await loadCloudData();
    renderPrincipalDashboardTab();
    flash("✔ Seeded Principal, 2 Beats, 2 Retailers, Buy-10-Get-1 Scheme, Target & 2 StockFlow FMCG SKUs!", "ok");
  });
});

// ===== TAB 2: PRINCIPAL COMPANIES & PRIMARY SALES (PO -> ATOMIC GRN -> STOCKFLOW) =====
function renderPrimaryTab() {
  $("df-principals-list").innerHTML = principals.length
    ? principals.map((p) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(p.name)}</strong> <span class="badge b-info">${escapeHtml(p.brand || "Principal")}</span>
            <div class="small-muted">${p.gstin ? `GSTIN: <code>${escapeHtml(p.gstin)}</code> · ` : ""}Margin: ${Number(p.marginPct || 8)}%</div>
          </div>
          <div>AP Due: <strong style="color:${Number(p.outstandingApInr || 0) > 0 ? "#dc2626" : "#059669"};">${formatInr(p.outstandingApInr || 0)}</strong></div>
        </div>`).join("")
    : '<p class="small-muted">No Principal companies added yet.</p>';

  $("df-primary-list").innerHTML = primaryOrders.length
    ? primaryOrders.slice(0, 50).map((po) => {
        const ln = (po.lines || [])[0] || {};
        const bCls = po.status === "RECEIVED_GRN" ? "b-ok" : "b-warn";
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(po.docNo)} · ${escapeHtml(po.principalName)}</strong>
              <span class="badge ${bCls}" style="margin-left:6px;">${escapeHtml(po.status)}</span>
              <div class="small-muted">${escapeHtml(po.dateStr)} · ${escapeHtml(ln.name || "")} × <strong>${Number(ln.qty || 0)}</strong> @ ${formatInr(ln.unitRate || 0)} → WH: ${escapeHtml(po.warehouseId)}</div>
              <div class="small-muted" style="font-size:11px;">Total: <strong>${formatInr(po.grandTotalInr || 0)}</strong> ${po.notes ? `· ${escapeHtml(po.notes)}` : ""}</div>
            </div>
            ${po.status === "ORDERED" && can("primaryPoGrn") ? `<button type="button" class="btn btn-ok btn-sm" data-po-grn="${escapeHtml(po.id)}">✔ Receive GRN → StockFlow</button>` : ""}
          </div>`;
      }).join("")
    : '<p class="small-muted">No primary purchase orders yet.</p>';

  $("df-primary-list").querySelectorAll("[data-po-grn]").forEach((btn) => {
    btn.addEventListener("click", () => executePrimaryGrnToStockFlow(btn, btn.getAttribute("data-po-grn")));
  });
}

$("df-form-principal")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("managePrincipals")) return;
  const name = $("df-pr-name").value.trim();
  const gstin = $("df-pr-gstin").value.trim().toUpperCase();
  const gm = parseGstinMetadata(gstin);
  if (!gm.empty && !gm.valid) { flash("Invalid 15-character Principal GSTIN.", "error"); return; }

  await withDfButton($("df-btn-save-principal"), "Saving...", async () => {
    const id = buildDeterministicDmsKey("pr", name);
    const prev = principals.find((x) => x.id === id);
    await setDoc(doc(db, "df_orgs", orgId, "principals", id), {
      id, name, brand: $("df-pr-brand").value.trim() || name, gstin, stateCode: gm.stateCode || "",
      marginPct: Number($("df-pr-margin").value || 8), outstandingApInr: prev?.outstandingApInr || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeDmsAudit("PRINCIPAL_SAVED", id, `Saved Principal ${name}`);
    e.target.reset();
    await loadCloudData();
    renderPrimaryTab();
    flash(`✔ Saved Principal "${name}"!`, "ok");
  });
});

$("df-form-primary-po")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("primaryPoGrn")) return;
  const refNo = normalizeCode($("df-po-ref").value);
  const pr = principals.find((x) => x.id === $("df-po-principal").value);
  const it = sfItems.find((x) => x.id === $("df-po-item").value);
  if (!pr || !it) { flash("Select a valid Principal and StockFlow SKU first.", "warn"); return; }

  await withDfButton($("df-btn-create-po"), "Creating PO...", async () => {
    const poId = buildDeterministicDmsKey("po", refNo);
    const poRef = doc(db, "df_orgs", orgId, "primary_orders", poId);
    if ((await getDoc(poRef)).exists()) { flash(`Duplicate Primary PO "${refNo}" already exists!`, "error"); return; }
    const qty = Math.max(1, Number($("df-po-qty").value || 0));
    const rate = Math.max(0.5, Number($("df-po-rate").value || 0));
    const taxable = round2(qty * rate);
    const gst = round2((taxable * Number(it.gstRate || 12)) / 100);
    const grand = Math.round(taxable + gst);

    await setDoc(poRef, {
      id: poId, idempotencyKey: poId, docNo: refNo, principalId: pr.id, principalName: pr.name,
      warehouseId: $("df-po-wh").value || "WH-MAIN", status: "ORDERED", dateStr: todayIsoIst(),
      lines: [{ itemId: it.id, sku: it.sku || it.id, name: it.name, unit: it.unit || "Pcs", qty, unitRate: rate, gstRate: Number(it.gstRate || 12), taxableInr: taxable, gstInr: gst }],
      taxableInr: taxable, totalGstInr: gst, grandTotalInr: grand, notes: $("df-po-notes").value.trim(),
      createdByEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    await writeDmsAudit("PRIMARY_PO_CREATED", refNo, `Created Primary PO ${refNo} to ${pr.name} (${it.name} × ${qty})`);
    e.target.reset();
    await loadCloudData();
    renderPrimaryTab();
    flash(`✔ Primary PO ${refNo} created! Tap "✔ Receive GRN → StockFlow" when stock arrives.`, "ok");
  });
});

// ATOMIC PRIMARY GRN RECEIPT -> CREDITS STOCKFLOW WAREHOUSE + PRINCIPAL AP!
async function executePrimaryGrnToStockFlow(btn, poId) {
  if (!can("primaryPoGrn")) return;
  const po = primaryOrders.find((x) => x.id === poId);
  if (!po || po.status !== "ORDERED") return;
  const ln = (po.lines || [])[0];
  if (!ln) return;

  await withDfButton(btn, "Receiving GRN...", async () => {
    const grnTxnId = buildDeterministicDmsKey("grn", po.docNo);
    const poRef = doc(db, "df_orgs", orgId, "primary_orders", po.id);
    const prRef = doc(db, "df_orgs", orgId, "principals", po.principalId);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", ln.itemId);
    const sfTxnRef = doc(db, "sf_orgs", orgId, "transactions", grnTxnId);
    const sfLedRef = doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${grnTxnId}`);

    try {
      await runTransaction(db, async (tx) => {
        const [pSnap, prSnap, sfSnap] = await Promise.all([tx.get(poRef), tx.get(prRef), tx.get(sfItemRef)]);
        if (!pSnap.exists() || pSnap.data().status !== "ORDERED") throw new Error("PO already received as GRN!");
        if (!sfSnap.exists()) throw new Error("SKU missing in StockFlow-ERP.");
        const liveSf = { id: sfSnap.id, ...sfSnap.data() };
        const mov = applyStockMovementToItem({
          item: liveSf, warehouseId: po.warehouseId, txnType: "PURCHASE", qty: Number(ln.qty), unitCost: Number(ln.unitRate),
          batchNo: liveSf.trackingMode === "BATCH_EXPIRY" ? `GRN-${po.docNo}` : ""
        });
        if (!mov.ok) throw new Error(mov.error);

        const dateStr = todayIsoIst();
        tx.set(sfItemRef, { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, avgUnitCost: mov.nextAvgCost, stockValueInr: mov.stockValueInr, fifoLayers: mov.fifoLayers, principalId: po.principalId, updatedAt: serverTimestamp() }, { merge: true });
        if (liveSf.trackingMode === "BATCH_EXPIRY") {
          const bId = buildBatchDocId(ln.itemId, po.warehouseId, `GRN-${po.docNo}`);
          tx.set(doc(db, "sf_orgs", orgId, "batches", bId), { id: bId, itemId: ln.itemId, sku: ln.sku, itemName: ln.name, warehouseId: po.warehouseId, batchNo: `GRN-${po.docNo}`, qtyOnHand: mov.nextBatchQty, unitCost: mov.nextAvgCost, updatedAt: serverTimestamp() }, { merge: true });
        }
        tx.set(sfTxnRef, {
          id: grnTxnId, idempotencyKey: grnTxnId, docNo: `GRN-${po.docNo}`, referenceNo: po.docNo,
          txnType: "PURCHASE", direction: "IN", status: "POSTED", dateStr, warehouseId: po.warehouseId,
          partyName: po.principalName, lines: po.lines, taxableInr: po.taxableInr, grandTotalInr: po.grandTotalInr,
          notes: `Primary GRN from DistributionFlow (${po.principalName})`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        tx.set(sfLedRef, {
          id: `sl_${grnTxnId}`, txnId: grnTxnId, docNo: `GRN-${po.docNo}`, txnType: "PURCHASE", dateStr,
          itemId: ln.itemId, sku: ln.sku, itemName: ln.name, warehouseId: po.warehouseId,
          qtyIn: Number(ln.qty), qtyOut: 0, balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost,
          valueDeltaInr: mov.valueDeltaInr, notes: `Primary GRN ${po.docNo}`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.update(poRef, { status: "RECEIVED_GRN", grnTxnId, receivedAt: serverTimestamp(), updatedAt: serverTimestamp() });
        if (prSnap.exists()) {
          tx.set(prRef, { outstandingApInr: round2(Number(prSnap.data().outstandingApInr || 0) + Number(po.grandTotalInr || 0)), updatedAt: serverTimestamp() }, { merge: true });
        }
      });
      await writeDmsAudit("PRIMARY_GRN_RECEIVED", po.docNo, `Received Primary GRN ${po.docNo} (+${ln.qty} ${ln.name} into StockFlow ${po.warehouseId})`);
      await loadCloudData();
      renderPrimaryTab();
      flash(`✔ Primary GRN ${po.docNo} received: StockFlow inventory credited (+${ln.qty}) & Principal AP updated!`, "ok");
    } catch (err) {
      flash("Primary GRN blocked: " + (err.message || err.code), "error");
    }
  });
}

// ===== TAB 3: SECONDARY SALES ORDER BOOKING & ATOMIC FULFILMENT =====
function computeCurrentSecondaryEval() {
  const it = sfItems.find((x) => x.id === $("df-so-item")?.value);
  const ret = retailers.find((x) => x.id === $("df-so-retailer")?.value);
  if (!it) return null;
  const isInter = Boolean(ret?.stateCode && orgStateCode && ret.stateCode !== orgStateCode);
  return evaluateOrderLineWithSchemes({
    item: it,
    qty: Number($("df-so-qty")?.value || 0),
    unitRate: Number($("df-so-rate")?.value || it.saleRate || 0),
    extraDiscountPct: Number($("df-so-extra-disc")?.value || 0),
    maxAllowedExtraDiscountPct: maxExtraDiscPct(),
    schemes,
    isInterState: isInter
  });
}

function updateSecondaryOrderPreview() {
  const box = $("df-so-preview");
  if (!box) return;
  const ev = computeCurrentSecondaryEval();
  if (!ev) { box.textContent = "Select a Retailer & SKU to preview live Scheme Free Qty, GST & Stock availability."; return; }
  if (!ev.valid) {
    box.className = "df-alert df-alert-error";
    box.textContent = "⛔ " + ev.error;
    return;
  }
  const wh = $("df-so-wh")?.value || "WH-MAIN";
  const it = sfItems.find((x) => x.id === ev.itemId);
  const avail = Number(it?.warehouseStock?.[wh] || 0);
  box.className = "df-alert df-alert-info";
  box.innerHTML = `WH Stock: <strong>${avail}</strong> · Total Dispatch: <strong>${ev.billedQty} billed + ${ev.freeQty} FREE = ${ev.totalStockOutQty}</strong> ${ev.appliedSchemeName ? `· 🎁 <strong>${escapeHtml(ev.appliedSchemeName)}</strong>` : ""} · Taxable: <strong>${formatInr(ev.taxableInr)}</strong> · GST: <strong>${formatInr(ev.totalGstInr)}</strong> · <strong>Invoice Total: ${formatInr(ev.grandTotalInr)}</strong>`;
}

$("df-so-item")?.addEventListener("change", () => {
  const it = sfItems.find((x) => x.id === $("df-so-item")?.value);
  if (it && $("df-so-rate")) $("df-so-rate").value = Number(it.saleRate || 0);
  updateSecondaryOrderPreview();
});
["df-so-retailer", "df-so-wh", "df-so-qty", "df-so-rate", "df-so-extra-disc"].forEach((id) => {
  $(id)?.addEventListener("input", updateSecondaryOrderPreview);
  $(id)?.addEventListener("change", updateSecondaryOrderPreview);
});

function renderSecondaryOrdersTab() {
  updateSecondaryOrderPreview();
  $("df-secondary-list").innerHTML = secondaryOrders.length
    ? secondaryOrders.slice(0, 60).map((o) => {
        const ln = (o.lines || [])[0] || {};
        const bCls = o.status === "FULFILLED" ? "b-ok" : o.status === "REVERSED" ? "b-err" : "b-warn";
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(o.docNo)} · ${escapeHtml(o.retailerName)}</strong>
              <span class="badge ${bCls}" style="margin-left:6px;">${escapeHtml(o.status)}</span>
              ${o.paymentStatus ? `<span class="badge b-info" style="margin-left:4px;">${escapeHtml(o.paymentStatus)}</span>` : ""}
              <div class="small-muted">${escapeHtml(o.dateStr)} · ${escapeHtml(ln.name || "")} × <strong>${Number(ln.billedQty || 0)}</strong>${Number(ln.freeQty || 0) > 0 ? ` (+${ln.freeQty} FREE)` : ""} · Rep: ${escapeHtml(o.salesmanName || "")}</div>
              <div class="small-muted" style="font-size:11px;">Total: <strong>${formatInr(o.grandTotalInr || 0)}</strong> · Balance Due: <strong>${formatInr(o.balanceDueInr ?? o.grandTotalInr ?? 0)}</strong> ${o.appliedSchemeSummary ? `· 🎁 ${escapeHtml(o.appliedSchemeSummary)}` : ""}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${o.status === "BOOKED" && can("fulfilInvoice") ? `<button type="button" class="btn btn-ok btn-sm" data-so-fulfil="${escapeHtml(o.id)}">✔ Fulfil &amp; Invoice</button>` : ""}
              ${o.status === "FULFILLED" && can("reverseOrder") ? `<button type="button" class="btn btn-outline btn-sm" data-so-rev="${escapeHtml(o.id)}">↩️ Reverse</button>` : ""}
            </div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No secondary orders booked yet.</p>';

  $("df-secondary-list").querySelectorAll("[data-so-fulfil]").forEach((btn) => {
    btn.addEventListener("click", () => executeSecondaryFulfilment(btn, btn.getAttribute("data-so-fulfil")));
  });
  $("df-secondary-list").querySelectorAll("[data-so-rev]").forEach((btn) => {
    btn.addEventListener("click", () => reverseSecondaryFulfilment(btn, btn.getAttribute("data-so-rev")));
  });
}

$("df-form-sec-order")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("bookOrder")) return;
  const ret = retailers.find((x) => x.id === $("df-so-retailer").value);
  const ev = computeCurrentSecondaryEval();
  if (!ret || !ev) { flash("Select a valid Retailer and SKU first.", "warn"); return; }
  if (!ev.valid) { flash(ev.error, "error"); return; }

  const creditCheck = validateRetailerCreditLimit(ret, ev.grandTotalInr, can("overrideDiscount"));
  if (!creditCheck.allowed) { flash(creditCheck.warning, "error"); return; }

  const refNo = normalizeCode($("df-so-ref").value);
  await withDfButton($("df-btn-book-order"), "Booking...", async () => {
    const soId = buildDeterministicDmsKey("so", refNo);
    const soRef = doc(db, "df_orgs", orgId, "secondary_orders", soId);
    const orderPayload = {
      id: soId, idempotencyKey: soId, docNo: refNo, status: "BOOKED", paymentStatus: "UNPAID",
      dateStr: todayIsoIst(), warehouseId: $("df-so-wh").value || "WH-MAIN",
      retailerId: ret.id, retailerCode: ret.code || ret.id, retailerName: ret.name, beatName: ret.beatName || "",
      salesmanName: $("df-so-salesman").value.trim() || bridge?.email || "Field Rep",
      salesmanEmail: bridge?.email || "",
      lines: [ev],
      taxableInr: ev.taxableInr, totalGstInr: ev.totalGstInr, schemeValueInr: ev.schemeValueInr,
      appliedSchemeSummary: ev.appliedSchemeName || "",
      grandTotalInr: ev.grandTotalInr, paidAmountInr: 0, balanceDueInr: ev.grandTotalInr,
      createdAtMs: Date.now()
    };

    if (navigator.onLine === false) {
      enqueueOfflineOp(`distribution_${orgId}`, soId, orderPayload);
      offlineDmsCtrl?.refresh();
      e.target.reset();
      flash(`📶 Internet offline: Order ${refNo} (${formatInr(ev.grandTotalInr)}) saved safely on device! Will auto-sync when online.`, "warn");
      return;
    }

    try {
      if ((await getDoc(soRef)).exists()) { flash(`Duplicate Order Ref "${refNo}" already exists!`, "error"); return; }
      await setDoc(soRef, { ...orderPayload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await writeDmsAudit("SECONDARY_ORDER_BOOKED", refNo, `Booked ${refNo} for ${ret.name} (${ev.name} × ${ev.billedQty} + ${ev.freeQty} free = ${formatInr(ev.grandTotalInr)})`);
      e.target.reset();
      await loadCloudData();
      renderSecondaryOrdersTab();
      flash(`✔ Order ${refNo} booked (${formatInr(ev.grandTotalInr)})${creditCheck.warning ? " · " + creditCheck.warning : ""}!`, "ok");
    } catch (err) {
      if (isLikelyOfflineError(err)) {
        enqueueOfflineOp(`distribution_${orgId}`, soId, orderPayload);
        offlineDmsCtrl?.refresh();
        e.target.reset();
        flash(`📶 Network dropped: Order ${refNo} (${formatInr(ev.grandTotalInr)}) saved safely on device! Will auto-sync when online.`, "warn");
        return;
      }
      throw err;
    }
  });
});

// ATOMIC SECONDARY FULFILMENT -> DEDUCTS STOCKFLOW (`billedQty + freeQty`) + DEBITS RETAILER AR!
async function executeSecondaryFulfilment(btn, soId) {
  if (!can("fulfilInvoice")) { flash("Permission denied: Billing/Storekeeper/Manager role required to fulfil & invoice.", "error"); return; }
  const so = secondaryOrders.find((x) => x.id === soId);
  if (!so || so.status !== "BOOKED") return;
  const ln = (so.lines || [])[0];
  if (!ln) return;

  const cachedSf = sfItems.find((x) => x.id === ln.itemId);
  let chosenBatch = null;
  if (cachedSf?.trackingMode === "BATCH_EXPIRY") {
    chosenBatch = sfBatches.find((b) => b.itemId === ln.itemId && b.warehouseId === so.warehouseId && Number(b.qtyOnHand || 0) >= Number(ln.totalStockOutQty) && !isBatchExpired(b.expiryDate)) || null;
    if (!chosenBatch) { flash(`No non-expired StockFlow batch has ${ln.totalStockOutQty} ${ln.unit} in ${so.warehouseId}.`, "error"); return; }
  }

  await withDfButton(btn, "Fulfilling...", async () => {
    const invTxnId = buildDeterministicDmsKey("dist", so.docNo);
    const soRef = doc(db, "df_orgs", orgId, "secondary_orders", so.id);
    const retRef = doc(db, "df_orgs", orgId, "retailers", so.retailerId);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", ln.itemId);
    const sfBatRef = chosenBatch ? doc(db, "sf_orgs", orgId, "batches", chosenBatch.id) : null;
    const sfTxnRef = doc(db, "sf_orgs", orgId, "transactions", invTxnId);
    const sfLedRef = doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${invTxnId}`);
    const dmsLedRef = doc(db, "df_orgs", orgId, "dms_ledger", `dl_${invTxnId}`);

    try {
      await runTransaction(db, async (tx) => {
        const [oSnap, rSnap, sfSnap, batSnap] = await Promise.all([
          tx.get(soRef), tx.get(retRef), tx.get(sfItemRef), sfBatRef ? tx.get(sfBatRef) : Promise.resolve(null)
        ]);
        if (!oSnap.exists() || oSnap.data().status !== "BOOKED") throw new Error("Order already fulfilled or cancelled!");
        if (!sfSnap.exists()) throw new Error("SKU missing in StockFlow-ERP.");
        const liveRet = rSnap.exists() ? { id: rSnap.id, ...rSnap.data() } : null;
        const cCheck = validateRetailerCreditLimit(liveRet, so.grandTotalInr, can("overrideDiscount"));
        if (!cCheck.allowed) throw new Error(cCheck.warning);

        const liveSf = { id: sfSnap.id, ...sfSnap.data() };
        const liveBat = batSnap && batSnap.exists() ? { id: batSnap.id, ...batSnap.data() } : null;
        const sfMov = applyStockMovementToItem({
          item: liveSf, warehouseId: so.warehouseId, txnType: "DIST_SYNC",
          qty: Number(ln.totalStockOutQty ?? ln.billedQty),
          saleRate: Number(ln.taxableInr || 0) / Number(ln.totalStockOutQty || 1),
          batch: liveBat, batchNo: liveBat?.batchNo || "", allowNegativeStock: false
        });
        if (!sfMov.ok) throw new Error(sfMov.error);

        const dateStr = todayIsoIst();
        tx.set(sfItemRef, { warehouseStock: sfMov.warehouseStock, totalStockQty: sfMov.nextTotalQty, stockValueInr: sfMov.stockValueInr, fifoLayers: sfMov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
        if (sfBatRef && liveBat) tx.set(sfBatRef, { qtyOnHand: sfMov.nextBatchQty, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(sfTxnRef, {
          id: invTxnId, idempotencyKey: invTxnId, docNo: `INV-${so.docNo}`, referenceNo: so.docNo,
          txnType: "DIST_SYNC", direction: "OUT", status: "POSTED", dateStr, warehouseId: so.warehouseId,
          partyName: so.retailerName, lines: so.lines, taxableInr: so.taxableInr, grandTotalInr: so.grandTotalInr,
          cogsInr: sfMov.cogsInr, grossProfitInr: round2(so.taxableInr - sfMov.cogsInr),
          notes: `Secondary Fulfilment ${so.docNo} (${so.retailerName})`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        tx.set(sfLedRef, {
          id: `sl_${invTxnId}`, txnId: invTxnId, docNo: `INV-${so.docNo}`, txnType: "DIST_SYNC", dateStr,
          itemId: ln.itemId, sku: ln.sku, itemName: ln.name, warehouseId: so.warehouseId,
          qtyIn: 0, qtyOut: Number(ln.totalStockOutQty ?? ln.billedQty), balanceAfter: sfMov.nextWhQty,
          unitCost: sfMov.nextAvgCost, valueDeltaInr: round2(-sfMov.cogsInr),
          notes: `Secondary ${so.docNo} -> ${so.retailerName}`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(dmsLedRef, {
          id: `dl_${invTxnId}`, docNo: so.docNo, type: "SECONDARY_FULFILMENT", dateStr,
          retailerId: so.retailerId, retailerName: so.retailerName, itemId: ln.itemId,
          billedQty: ln.billedQty, freeQty: ln.freeQty || 0, grandTotalInr: so.grandTotalInr,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.update(soRef, { status: "FULFILLED", sfTxnId: invTxnId, batchNo: liveBat?.batchNo || "", fulfilledAt: serverTimestamp(), updatedAt: serverTimestamp() });
        if (liveRet) {
          tx.set(retRef, { outstandingArInr: round2(Number(liveRet.outstandingArInr || 0) + Number(so.grandTotalInr || 0)), updatedAt: serverTimestamp() }, { merge: true });
        }
      });

      await writeDmsAudit("SECONDARY_FULFILLED", so.docNo, `Fulfilled ${so.docNo} -> ${so.retailerName} (-${ln.totalStockOutQty} from StockFlow ${so.warehouseId}; AR +${formatInr(so.grandTotalInr)})`);
      await loadCloudData();
      renderSecondaryOrdersTab();
      flash(`✔ Fulfilled & Invoiced ${so.docNo}: StockFlow deducted (-${ln.totalStockOutQty}) & Retailer AR updated!`, "ok");
    } catch (err) {
      flash("Fulfilment blocked: " + (err.message || err.code), "error");
    }
  });
}

// Controlled Secondary Order Reversal (Zero deletions; restores StockFlow WH + Retailer AR!)
async function reverseSecondaryFulfilment(btn, soId) {
  if (!can("reverseOrder")) { flash("Manager/Owner role required to reverse fulfilled invoices.", "error"); return; }
  const so = secondaryOrders.find((x) => x.id === soId);
  if (!so || so.status !== "FULFILLED") return;
  const ln = (so.lines || [])[0];
  const reason = window.prompt(`Reason to REVERSE Invoice ${so.docNo} (restores ${ln?.totalStockOutQty} ${ln?.unit} to StockFlow & credits Retailer AR):`);
  if (!reason || !reason.trim()) return;

  await withDfButton(btn, "Reversing...", async () => {
    const revId = `rev_${so.id}`;
    const soRef = doc(db, "df_orgs", orgId, "secondary_orders", so.id);
    const retRef = doc(db, "df_orgs", orgId, "retailers", so.retailerId);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", ln.itemId);
    const sfBatRef = so.batchNo ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(ln.itemId, so.warehouseId, so.batchNo)) : null;
    const sfTxnRef = so.sfTxnId ? doc(db, "sf_orgs", orgId, "transactions", so.sfTxnId) : null;
    try {
      await runTransaction(db, async (tx) => {
        const [oSnap, rSnap, sfSnap, sfTxnSnap, sfBatSnap] = await Promise.all([
          tx.get(soRef), tx.get(retRef), tx.get(sfItemRef),
          sfTxnRef ? tx.get(sfTxnRef) : Promise.resolve(null),
          sfBatRef ? tx.get(sfBatRef) : Promise.resolve(null)
        ]);
        if (!oSnap.exists() || oSnap.data().status !== "FULFILLED") throw new Error("Already reversed.");
        if (!sfSnap.exists()) throw new Error("StockFlow item missing.");
        const liveBat = sfBatSnap && sfBatSnap.exists() ? { id: sfBatSnap.id, ...sfBatSnap.data() } : null;
        const sfMov = applyStockMovementToItem({
          item: { id: sfSnap.id, ...sfSnap.data() }, warehouseId: so.warehouseId, txnType: "REVERSAL",
          qty: Number(ln.totalStockOutQty ?? ln.billedQty), batch: liveBat, batchNo: so.batchNo || "", directionOverride: "IN"
        });
        if (!sfMov.ok) throw new Error(sfMov.error);
        const dateStr = todayIsoIst();
        tx.update(soRef, { status: "REVERSED", balanceDueInr: 0, reverseReason: reason.trim(), updatedAt: serverTimestamp() });
        if (sfTxnSnap && sfTxnSnap.exists()) tx.update(sfTxnRef, { status: "REVERSED", reverseReason: reason.trim(), updatedAt: serverTimestamp() });
        if (sfBatRef && liveBat) tx.set(sfBatRef, { qtyOnHand: sfMov.nextBatchQty, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(sfItemRef, { warehouseStock: sfMov.warehouseStock, totalStockQty: sfMov.nextTotalQty, stockValueInr: sfMov.stockValueInr, fifoLayers: sfMov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${revId}`), {
          id: `sl_${revId}`, txnId: revId, docNo: `REV-${so.docNo}`, txnType: "REVERSAL", dateStr,
          itemId: ln.itemId, sku: ln.sku, itemName: ln.name, warehouseId: so.warehouseId,
          qtyIn: Number(ln.totalStockOutQty ?? ln.billedQty), qtyOut: 0, balanceAfter: sfMov.nextWhQty,
          unitCost: sfMov.nextAvgCost, valueDeltaInr: sfMov.valueDeltaInr, notes: `DMS Reversal: ${reason.trim()}`,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        if (rSnap.exists()) {
          tx.set(retRef, { outstandingArInr: round2(Math.max(0, Number(rSnap.data().outstandingArInr || 0) - Number(so.balanceDueInr ?? so.grandTotalInr ?? 0))), updatedAt: serverTimestamp() }, { merge: true });
        }
      });
      await writeDmsAudit("SECONDARY_REVERSED", so.docNo, `Reversed ${so.docNo} — ${reason.trim()}`);
      await loadCloudData();
      renderSecondaryOrdersTab();
      flash(`✔ Reversed ${so.docNo}: StockFlow warehouse restored & Retailer AR credited!`, "ok");
    } catch (err) {
      flash("Reversal blocked: " + (err.message || err.code), "error");
    }
  });
}

// ===== TAB 4: BEATS, ROUTES & SALESMAN TARGETS =====
function renderBeatsTab() {
  $("df-beats-list").innerHTML = beats.length
    ? beats.map((b) => {
        const retCount = retailers.filter((r) => r.beatId === b.id).length;
        return `<div class="row-card"><div><strong>${escapeHtml(b.name)}</strong> <span class="badge b-info">${escapeHtml(b.day)}</span><div class="small-muted">Salesman: ${escapeHtml(b.salesmanName)} · Mapped Retailers: <strong>${retCount}</strong></div></div></div>`;
      }).join("")
    : '<p class="small-muted">No beat routes created yet.</p>';

  const perf = computeSalesmanPerformance({ salesmanTargets, secondaryOrders, beatVisits });
  $("df-salesmen-perf-list").innerHTML = perf.length
    ? perf.map((s) => `
        <div class="row-card" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong>${escapeHtml(s.salesmanName)} ${s.month ? `(${escapeHtml(s.month)})` : ""}</strong>
            <span>Sales: <strong>${formatInr(s.achievedSalesInr)}</strong> / ${formatInr(s.targetSalesInr)} (<strong>${s.attainmentPct}%</strong>) · Calls: ${s.productiveCalls}/${s.visitedCalls} (${s.strikeRatePct}%) · LPC: ${s.linesPerCall} · Incentive: <strong style="color:#059669;">${formatInr(s.incentiveInr)}</strong></span>
          </div>
          <div class="prog-wrap"><div class="prog-fill ${s.attainmentPct < 80 ? "warn" : ""}" style="width:${Math.min(100, s.attainmentPct)}%;"></div></div>
        </div>`).join("")
    : '<p class="small-muted">Set a salesman monthly target above to track performance &amp; incentives.</p>';
}

$("df-form-beat")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageBeatsTargets")) return;
  const name = $("df-bt-name").value.trim();
  await withDfButton($("df-btn-save-beat"), "Saving...", async () => {
    const id = buildDeterministicDmsKey("bt", `${$("df-bt-day").value}_${name}`);
    await setDoc(doc(db, "df_orgs", orgId, "beats", id), {
      id, name, day: $("df-bt-day").value, salesmanName: $("df-bt-salesman").value.trim(), updatedAt: serverTimestamp()
    }, { merge: true });
    await writeDmsAudit("BEAT_SAVED", id, `Beat ${name} (${$("df-bt-day").value}) -> ${$("df-bt-salesman").value.trim()}`);
    e.target.reset();
    await loadCloudData();
    renderBeatsTab();
    flash(`✔ Saved Beat "${name}"!`, "ok");
  });
});

$("df-form-visit")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ret = retailers.find((x) => x.id === $("df-vis-retailer").value);
  if (!ret) { flash("Select a retailer first.", "warn"); return; }
  await withDfButton($("df-btn-log-visit"), "Logging...", async () => {
    const id = makeId("vis");
    await setDoc(doc(db, "df_orgs", orgId, "beat_visits", id), {
      id, dateStr: todayIsoIst(), retailerId: ret.id, retailerName: ret.name, beatName: ret.beatName || "",
      salesmanName: $("df-vis-salesman").value.trim(), salesmanEmail: bridge?.email || "",
      productive: $("df-vis-prod").value === "true", note: $("df-vis-note").value.trim(),
      createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
    e.target.reset();
    await loadCloudData();
    renderBeatsTab();
    flash(`✔ Logged beat visit for ${ret.name}!`, "ok");
  });
});

$("df-form-target")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageBeatsTargets")) return;
  const sName = $("df-tgt-name").value.trim();
  const month = $("df-tgt-month").value;
  await withDfButton($("df-btn-save-target"), "Saving...", async () => {
    const id = buildDeterministicDmsKey("tgt", `${month}_${sName}`);
    await setDoc(doc(db, "df_orgs", orgId, "salesman_targets", id), {
      id, salesmanName: sName, salesmanEmail: sName.includes("@") ? sName : "", month,
      targetSalesInr: Number($("df-tgt-sales").value || 0), incentiveRatePct: Number($("df-tgt-inc").value || 1.5),
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeDmsAudit("SALESMAN_TARGET_SET", id, `${sName} (${month}) Target ${formatInr($("df-tgt-sales").value)}`);
    await loadCloudData();
    renderBeatsTab();
    flash(`✔ Saved Monthly Target for ${sName}!`, "ok");
  });
});

// ===== TAB 5: RETAILERS & COLLECTIONS =====
function renderRetailersTab() {
  $("df-retailers-list").innerHTML = retailers.length
    ? retailers.map((r) => {
        const ar = Number(r.outstandingArInr || 0);
        const lim = Number(r.creditLimitInr || 0);
        const over = lim > 0 && ar > lim;
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(r.name)}</strong> <span class="badge b-info">${escapeHtml(r.channel || "Kirana")}</span>
              ${over ? '<span class="badge b-err" style="margin-left:4px;">OVER CREDIT LIMIT</span>' : ""}
              <div class="small-muted">Beat: ${escapeHtml(r.beatName || "Unassigned")} · 📞 ${escapeHtml(r.phone || "")} ${r.gstin ? `· GSTIN: <code>${escapeHtml(r.gstin)}</code>` : ""}</div>
            </div>
            <div style="text-align:right;font-size:12.5px;">
              <div>AR Due: <strong style="color:${ar > 0 ? "#dc2626" : "#059669"};">${formatInr(ar)}</strong></div>
              <div class="small-muted">Credit Limit: ${formatInr(lim)}</div>
            </div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No retailers onboarded yet.</p>';
}

$("df-form-retailer")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("onboardRetailer")) return;
  const name = $("df-ret-name").value.trim();
  const gstin = $("df-ret-gstin").value.trim().toUpperCase();
  const gm = parseGstinMetadata(gstin);
  if (!gm.empty && !gm.valid) { flash("Invalid 15-character Retailer GSTIN.", "error"); return; }
  const bt = beats.find((x) => x.id === $("df-ret-beat").value);

  await withDfButton($("df-btn-save-retailer"), "Saving...", async () => {
    const id = buildDeterministicDmsKey("ret", name);
    const prev = retailers.find((x) => x.id === id);
    await setDoc(doc(db, "df_orgs", orgId, "retailers", id), {
      id, code: prev?.code || `RET-${String(retailers.length + 1).padStart(2, "0")}`, name,
      beatId: bt?.id || "", beatName: bt?.name || "", channel: $("df-ret-chan").value,
      phone: $("df-ret-phone").value.trim(), gstin, stateCode: gm.stateCode || orgStateCode,
      creditLimitInr: Math.max(0, Number($("df-ret-credit").value || 0)),
      outstandingArInr: prev?.outstandingArInr || 0, updatedAt: serverTimestamp()
    }, { merge: true });
    await writeDmsAudit("RETAILER_ONBOARDED", id, `Onboarded ${name} (${$("df-ret-chan").value}, Credit ${formatInr($("df-ret-credit").value)})`);
    e.target.reset();
    await loadCloudData();
    renderRetailersTab();
    flash(`✔ Onboarded Retailer "${name}"!`, "ok");
  });
});

$("df-form-collect")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("recordCollection")) return;
  const ret = retailers.find((x) => x.id === $("df-col-retailer").value);
  const ord = secondaryOrders.find((x) => x.id === $("df-col-order").value) || null;
  const amt = Number($("df-col-amt").value || 0);
  const utr = normalizeCode($("df-col-utr").value);
  if (!ret || utr.length < 3) { flash("Select a retailer and enter a unique UTR/Receipt Ref.", "error"); return; }

  const chk = validateCollectionReconciliation({ retailer: ret, amountInr: amt, targetOrder: ord });
  if (!chk.valid) { flash(chk.error, "error"); return; }

  await withDfButton($("df-btn-post-collect"), "Reconciling...", async () => {
    const colId = buildDeterministicDmsKey("col", utr);
    const colRef = doc(db, "df_orgs", orgId, "collection_ledger", colId);
    const retRef = doc(db, "df_orgs", orgId, "retailers", ret.id);
    const ordRef = ord ? doc(db, "df_orgs", orgId, "secondary_orders", ord.id) : null;
    try {
      await runTransaction(db, async (tx) => {
        const [exCol, rSnap, oSnap] = await Promise.all([tx.get(colRef), tx.get(retRef), ordRef ? tx.get(ordRef) : Promise.resolve(null)]);
        if (exCol.exists()) throw new Error(`Duplicate UTR/Receipt "${utr}" already recorded!`);
        const liveRet = rSnap.exists() ? { id: rSnap.id, ...rSnap.data() } : ret;
        const liveOrd = oSnap && oSnap.exists() ? { id: oSnap.id, ...oSnap.data() } : null;
        const liveChk = validateCollectionReconciliation({ retailer: liveRet, amountInr: amt, targetOrder: liveOrd });
        if (!liveChk.valid) throw new Error(liveChk.error);

        tx.set(colRef, {
          id: colId, dateStr: todayIsoIst(), retailerId: ret.id, retailerName: ret.name,
          orderId: liveOrd?.id || "", orderDocNo: liveOrd?.docNo || "",
          amountInr: liveChk.amountInr, mode: $("df-col-mode").value, utr,
          arAfterInr: liveChk.nextRetailerArInr, actorUid: bridge?.uid || "", actorEmail: bridge?.email || "",
          createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(retRef, { outstandingArInr: liveChk.nextRetailerArInr, updatedAt: serverTimestamp() }, { merge: true });
        if (ordRef && liveOrd) {
          tx.update(ordRef, { paidAmountInr: liveChk.nextOrderPaidInr, balanceDueInr: liveChk.nextOrderDueInr, paymentStatus: liveChk.nextPaymentStatus, updatedAt: serverTimestamp() });
        }
      });
      await writeDmsAudit("COLLECTION_RECONCILED", utr, `Collected ${formatInr(amt)} from ${ret.name} (${$("df-col-mode").value}${ord ? ` vs ${ord.docNo}` : ""})`);
      e.target.reset();
      await loadCloudData();
      renderRetailersTab();
      flash(`✔ Verified Collection of ${formatInr(amt)} (UTR ${utr}) reconciled!`, "ok");
    } catch (err) {
      flash("Collection blocked: " + (err.message || err.code), "error");
    }
  });
});

$("df-btn-export-ar")?.addEventListener("click", () => {
  const rows = [
    ["Code", "Retailer", "Channel", "Beat", "Phone", "GSTIN", "CreditLimitINR", "OutstandingAR_INR"].join(","),
    ...retailers.map((r) => [r.code || r.id, r.name, r.channel || "", r.beatName || "", r.phone || "", r.gstin || "", r.creditLimitInr || 0, r.outstandingArInr || 0].map(escCsv).join(","))
  ];
  downloadFile(`distributionflow-retailer-ar-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash("Exported Retailer AR Outstanding CSV.", "ok");
});

// ===== TAB 6: STOCK & REPLENISHMENT =====
function renderStockTab() {
  $("df-stock-table-wrap").innerHTML = sfItems.length
    ? `<table class="df-table"><thead><tr><th>SKU</th><th>Product</th><th class="num">StockFlow Qty</th><th class="num">Min Stock</th><th class="num">Avg Cost</th><th class="num">Sale Rate</th><th class="num">Stock Value</th></tr></thead><tbody>${sfItems
        .map((i) => `<tr><td><strong>${escapeHtml(i.sku || i.id)}</strong></td><td>${escapeHtml(i.name)}</td><td class="num"><strong>${Number(i.totalStockQty || 0)} ${escapeHtml(i.unit || "Pcs")}</strong></td><td class="num">${Number(i.minStock || 0)}</td><td class="num">${formatInr(i.avgUnitCost ?? i.purchaseRate ?? 0)}</td><td class="num">${formatInr(i.saleRate || 0)}</td><td class="num"><strong>${formatInr(i.stockValueInr || 0)}</strong></td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No StockFlow items synced yet. Tap ⚡ Seed FMCG Demo Setup on the Dashboard or add items in StockFlow-ERP.</p>';

  const repl = computeReplenishmentSuggestions({ items: sfItems, secondaryOrders });
  $("df-replenish-list").innerHTML = repl.length
    ? repl.map((r) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(r.sku)} · ${escapeHtml(r.name)}</strong> <span class="badge b-warn">DAYS COVER: ${r.daysOfCover}d</span>
            <div class="small-muted">On Hand: ${r.onHand} · Min: ${r.minStock} · Suggested PO: <strong>${r.suggestedOrderQty} ${escapeHtml(r.unit)}</strong> (${formatInr(r.estPurchaseValueInr)})</div>
          </div>
          <button type="button" class="btn btn-brand btn-sm" data-rep-po="${escapeHtml(r.itemId)}" data-rep-qty="${r.suggestedOrderQty}">Create PO →</button>
        </div>`).join("")
    : '<p class="small-muted">✔ Distributor inventory is well-stocked across all SKUs.</p>';

  $("df-replenish-list").querySelectorAll("[data-rep-po]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("primary");
      if ($("df-po-item")) $("df-po-item").value = btn.getAttribute("data-rep-po");
      if ($("df-po-qty")) $("df-po-qty").value = btn.getAttribute("data-rep-qty");
    });
  });
}

$("df-btn-sync-sf")?.addEventListener("click", (ev) =>
  withDfButton(ev.currentTarget, "Syncing StockFlow...", async () => {
    await loadCloudData();
    renderStockTab();
    flash(`✔ Synced ${sfItems.length} live SKUs across ${sfWarehouses.length} StockFlow warehouse(s)!`, "ok");
  })
);

// ===== TAB 7: RETURNS, EXPIRY, CLAIMS & SCHEMES =====
function renderReturnsTab() {
  $("df-schemes-list").innerHTML = schemes.length
    ? schemes.map((s) => `
        <div class="row-card">
          <div>
            <strong>🎁 ${escapeHtml(s.name)}</strong> <span class="badge ${s.active !== false ? "b-ok" : "b-err"}">${s.active !== false ? "ACTIVE" : "PAUSED"}</span>
            <div class="small-muted">SKU: <code>${escapeHtml(s.sku || "ALL")}</code> · Type: ${escapeHtml(s.schemeType)} · Min Qty: ${Number(s.minQty || 1)} ${s.schemeType === "BUY_X_GET_Y" ? `· Buy ${s.buyQty} Get ${s.freeQty} Free` : s.schemeType === "SLAB_PCT" ? `· ${s.discountPct}% Off` : `· ₹${s.flatDiscountInr} Off`}</div>
          </div>
          ${can("manageSchemes") ? `<button type="button" class="btn btn-outline btn-sm" data-sch-tog="${escapeHtml(s.id)}">${s.active !== false ? "Pause" : "Activate"}</button>` : ""}
        </div>`).join("")
    : '<p class="small-muted">No trade schemes configured yet.</p>';

  $("df-schemes-list").querySelectorAll("[data-sch-tog]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const s = schemes.find((x) => x.id === btn.getAttribute("data-sch-tog"));
      if (!s) return;
      try {
        await updateDoc(doc(db, "df_orgs", orgId, "schemes", s.id), { active: s.active === false, updatedAt: serverTimestamp() });
        await loadCloudData();
        renderReturnsTab();
        flash(`Scheme "${s.name}" ${s.active === false ? "activated" : "paused"}.`, "ok");
      } catch (err) { flash("Could not update scheme: " + (err.message || err.code), "error"); }
    });
  });

  $("df-claims-list").innerHTML = claims.length
    ? claims.map((c) => {
        const bCls = c.status === "SETTLED" ? "b-ok" : c.status === "SUBMITTED" ? "b-info" : "b-warn";
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(c.claimNo)} · ${escapeHtml(c.principalName || "Principal")}</strong>
              <span class="badge ${bCls}" style="margin-left:6px;">${escapeHtml(c.status)}</span>
              <div class="small-muted">${escapeHtml(c.dateStr)} · ${escapeHtml(c.returnType)} · ${escapeHtml(c.itemName)} × ${Number(c.qty)} (From: ${escapeHtml(c.retailerName)})</div>
              <div class="small-muted" style="font-size:11px;">Claim Value: <strong>${formatInr(c.claimAmountInr)}</strong> · Reason: ${escapeHtml(c.reason || "")}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${c.status === "OPEN" && can("handleReturnsClaims") ? `<button type="button" class="btn btn-outline btn-sm" data-clm-sub="${escapeHtml(c.id)}">Submit to Principal</button>` : ""}
              ${c.status !== "SETTLED" && can("settleClaim") ? `<button type="button" class="btn btn-ok btn-sm" data-clm-settle="${escapeHtml(c.id)}">✔ Settle Claim (-AP)</button>` : ""}
            </div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No expiry/damage principal claims raised yet.</p>';

  $("df-claims-list").querySelectorAll("[data-clm-sub]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-clm-sub");
      try {
        await updateDoc(doc(db, "df_orgs", orgId, "claims", id), { status: "SUBMITTED", updatedAt: serverTimestamp() });
        await writeDmsAudit("CLAIM_SUBMITTED", id, "Submitted expiry/damage claim to Principal");
        await loadCloudData();
        renderReturnsTab();
        flash("Claim marked SUBMITTED to Principal.", "ok");
      } catch (err) { flash("Could not submit claim: " + (err.message || err.code), "error"); }
    });
  });

  $("df-claims-list").querySelectorAll("[data-clm-settle]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!can("settleClaim")) return;
      const c = claims.find((x) => x.id === btn.getAttribute("data-clm-settle"));
      if (!c || c.status === "SETTLED") return;
      await withDfButton(btn, "Settling...", async () => {
        await runTransaction(db, async (tx) => {
          const cRef = doc(db, "df_orgs", orgId, "claims", c.id);
          const pRef = c.principalId ? doc(db, "df_orgs", orgId, "principals", c.principalId) : null;
          const [cSnap, pSnap] = await Promise.all([tx.get(cRef), pRef ? tx.get(pRef) : Promise.resolve(null)]);
          if (!cSnap.exists() || cSnap.data().status === "SETTLED") throw new Error("Claim already settled.");
          tx.update(cRef, { status: "SETTLED", settledAt: serverTimestamp(), updatedAt: serverTimestamp() });
          if (pRef && pSnap && pSnap.exists()) {
            tx.set(pRef, { outstandingApInr: round2(Math.max(0, Number(pSnap.data().outstandingApInr || 0) - Number(c.claimAmountInr || 0))), updatedAt: serverTimestamp() }, { merge: true });
          }
        });
        await writeDmsAudit("CLAIM_SETTLED", c.claimNo, `Settled claim ${c.claimNo} (${formatInr(c.claimAmountInr)}) — Principal AP credited`);
        await loadCloudData();
        renderReturnsTab();
        flash(`✔ Claim ${c.claimNo} settled & Principal AP credited by ${formatInr(c.claimAmountInr)}!`, "ok");
      });
    });
  });
}

$("df-form-scheme")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageSchemes")) return;
  const sType = $("df-sch-type").value;
  const v1 = Number($("df-sch-val1").value || 0);
  const v2 = Number($("df-sch-val2").value || 0);
  const name = $("df-sch-name").value.trim();
  await withDfButton($("df-btn-save-scheme"), "Saving...", async () => {
    const id = buildDeterministicDmsKey("sch", name);
    await setDoc(doc(db, "df_orgs", orgId, "schemes", id), {
      id, name, schemeType: sType, sku: normalizeCode($("df-sch-sku").value || "ALL") || "ALL",
      minQty: Math.max(1, Number($("df-sch-min").value || 1)),
      buyQty: sType === "BUY_X_GET_Y" ? Math.max(1, v1) : 0,
      freeQty: sType === "BUY_X_GET_Y" ? Math.max(1, v2) : 0,
      discountPct: sType === "SLAB_PCT" ? Math.min(50, v1) : 0,
      flatDiscountInr: sType === "FLAT_INR" ? v1 : 0,
      active: true, createdAtMs: Date.now(), updatedAt: serverTimestamp()
    }, { merge: true });
    await writeDmsAudit("SCHEME_SAVED", id, `Activated scheme ${name} (${sType})`);
    e.target.reset();
    await loadCloudData();
    renderReturnsTab();
    flash(`✔ Activated Trade Scheme "${name}"!`, "ok");
  });
});

$("df-form-return")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("handleReturnsClaims")) return;
  const refNo = normalizeCode($("df-rtn-ref").value);
  const ret = retailers.find((x) => x.id === $("df-rtn-retailer").value);
  const it = sfItems.find((x) => x.id === $("df-rtn-item").value);
  const pr = principals.find((x) => x.id === ($("df-rtn-principal").value || it?.principalId)) || principals[0] || null;
  if (!ret || !it) { flash("Select valid Retailer and SKU.", "warn"); return; }

  const calc = computeSalesReturnAndClaim({ item: it, qty: Number($("df-rtn-qty").value || 0), unitRate: it.saleRate, returnType: $("df-rtn-type").value });
  if (!calc.valid) { flash(calc.error, "error"); return; }

  await withDfButton($("df-btn-post-return"), "Posting Return...", async () => {
    const rtnId = buildDeterministicDmsKey("rtn", refNo);
    const defaultWh = sfWarehouses[0]?.id || "WH-MAIN";
    const reason = $("df-rtn-reason").value.trim();
    try {
      await runTransaction(db, async (tx) => {
        const ledRef = doc(db, "df_orgs", orgId, "dms_ledger", `dl_${rtnId}`);
        const retRef = doc(db, "df_orgs", orgId, "retailers", ret.id);
        const sfItemRef = doc(db, "sf_orgs", orgId, "items", it.id);
        const [exLed, rSnap, sfSnap] = await Promise.all([tx.get(ledRef), tx.get(retRef), tx.get(sfItemRef)]);
        if (exLed.exists()) throw new Error(`Duplicate Return Ref "${refNo}" already recorded!`);

        const dateStr = todayIsoIst();
        // Credit Retailer AR
        if (rSnap.exists()) {
          tx.set(retRef, { outstandingArInr: round2(Math.max(0, Number(rSnap.data().outstandingArInr || 0) - calc.creditNoteInr)), updatedAt: serverTimestamp() }, { merge: true });
        }
        // Restock ONLY if SALEABLE! (Expired/Damaged NEVER contaminate saleable StockFlow stock!)
        if (calc.restockToSaleable && sfSnap.exists()) {
          const mov = applyStockMovementToItem({ item: { id: sfSnap.id, ...sfSnap.data() }, warehouseId: defaultWh, txnType: "SALES_RETURN", qty: calc.qty });
          if (mov.ok) {
            tx.set(sfItemRef, { warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, stockValueInr: mov.stockValueInr, fifoLayers: mov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
            tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${rtnId}`), {
              id: `sl_${rtnId}`, txnId: rtnId, docNo: refNo, txnType: "SALES_RETURN", dateStr,
              itemId: it.id, sku: it.sku || it.id, itemName: it.name, warehouseId: defaultWh,
              qtyIn: calc.qty, qtyOut: 0, balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost,
              valueDeltaInr: mov.valueDeltaInr, notes: `Saleable Return from ${ret.name}`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
            });
          }
        }
        // Auto-create Principal Claim if EXPIRED or DAMAGED_TRANSIT!
        if (calc.autoCreatePrincipalClaim) {
          const clmId = buildDeterministicDmsKey("clm", refNo);
          tx.set(doc(db, "df_orgs", orgId, "claims", clmId), {
            id: clmId, idempotencyKey: clmId, claimNo: `CLM-${refNo}`, status: "OPEN", dateStr,
            principalId: pr?.id || "", principalName: pr?.name || "Principal",
            retailerId: ret.id, retailerName: ret.name, itemId: it.id, itemName: it.name,
            qty: calc.qty, returnType: calc.returnType, claimAmountInr: calc.claimCostInr, reason,
            createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
        }
        tx.set(ledRef, {
          id: `dl_${rtnId}`, docNo: refNo, type: `RETURN_${calc.returnType}`, dateStr,
          retailerId: ret.id, retailerName: ret.name, itemId: it.id, qty: calc.qty,
          creditNoteInr: calc.creditNoteInr, reason, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      });

      await writeDmsAudit("SALES_RETURN_POSTED", refNo, `${calc.returnType} return (${it.name} × ${calc.qty}) from ${ret.name} | CN ${formatInr(calc.creditNoteInr)}`);
      e.target.reset();
      await loadCloudData();
      renderReturnsTab();
      flash(`✔ Return ${refNo} posted (Retailer CN ${formatInr(calc.creditNoteInr)})${calc.autoCreatePrincipalClaim ? ` + Auto Principal Claim CLM-${refNo} created!` : " + Restocked to StockFlow!"}`, "ok");
    } catch (err) {
      flash("Return blocked: " + (err.message || err.code), "error");
    }
  });
});

// ===== TAB 8: TALLY, SAP, BACKUP & AUDIT =====
function renderIntegrationsTab() {
  $("df-audit-list").innerHTML = auditLogs.length
    ? auditLogs.slice(0, 60).map((a) => `
        <div class="row-card" style="padding:9px 12px;">
          <div>
            <strong>${escapeHtml(a.action)}</strong> <span class="small-muted">(${escapeHtml(a.target || "")})</span>
            <div class="small-muted">${escapeHtml(a.summary || "")}</div>
            <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(a.actorEmail || a.actorUid)} (${escapeHtml(a.actorRole || "")})</div>
          </div>
          <span class="small-muted">${escapeHtml(formatTimestamp(a.createdAt || a.createdAtMs))}</span>
        </div>`).join("")
    : '<p class="small-muted">No audit logs recorded yet.</p>';
}

$("df-btn-tally-xml")?.addEventListener("click", async () => {
  const xml = buildDmsTallyXml({ companyName: bridge?.companyName || "FlowVerse Distributor", principals, retailers, primaryOrders, secondaryOrders, collections });
  downloadFile(`DistributionFlow-TallyPrime-${todayIsoIst()}.xml`, xml, "application/xml;charset=utf-8");
  await writeDmsAudit("TALLY_DMS_XML_EXPORTED", orgId, `Exported TallyPrime DMS XML (${primaryOrders.length} POs, ${secondaryOrders.length} SOs)`);
  flash("✔ Downloaded TallyPrime DMS XML (Principals, Retailers, Purchase, Sales & Receipts)!", "ok");
});

$("df-btn-sap-pack")?.addEventListener("click", async () => {
  const salesOrg = ($("df-sap-sorg")?.value || "IN10").trim().toUpperCase();
  const plantCode = ($("df-sap-plant")?.value || "IN01").trim().toUpperCase();
  const pack = buildDmsSapPack({ salesOrg, plantCode, retailers, primaryOrders, secondaryOrders });
  downloadFile(`SAP-KNA1-RETAILERS-${salesOrg}-${todayIsoIst()}.csv`, pack.kna1Csv, "text/csv;charset=utf-8");
  downloadFile(`SAP-VBRK-BILLING-${salesOrg}-${todayIsoIst()}.csv`, pack.vbrkVbrpCsv, "text/csv;charset=utf-8");
  downloadFile(`SAP-MIGO-DMS-${plantCode}-${todayIsoIst()}.csv`, pack.migoCsv, "text/csv;charset=utf-8");
  await writeDmsAudit("SAP_DMS_EXPORT", salesOrg, `Exported SAP KNA1(${pack.counts.retailers}), VBRK(${pack.counts.billingLines}), MIGO(${pack.counts.movements})`);
  flash(`✔ Downloaded SAP Pack: KNA1 (${pack.counts.retailers}), VBRK (${pack.counts.billingLines}), MIGO (${pack.counts.movements})!`, "ok");
});

$("df-btn-backup-json")?.addEventListener("click", async (ev) => {
  await withDfButton(ev.currentTarget, "Generating SHA-256...", async () => {
    const env = await createDmsBackupEnvelope({ orgId, principals, primaryOrders, secondaryOrders, retailers, beats, beatVisits, salesmanTargets, schemes, claims, collections, auditLogs });
    downloadFile(`distributionflow-backup-sha256-${todayIsoIst()}.json`, JSON.stringify(env, null, 2), "application/json");
    flash("✔ Downloaded SHA-256 Verified DistributionFlow Backup (JSON)!", "ok");
  });
});

$("df-btn-export-audit")?.addEventListener("click", () => {
  const rows = [
    ["Timestamp", "Action", "Target", "Summary", "ActorEmail", "Role"].join(","),
    ...auditLogs.map((a) => [formatTimestamp(a.createdAt || a.createdAtMs), a.action, a.target, a.summary, a.actorEmail, a.actorRole].map(escCsv).join(","))
  ];
  downloadFile(`distributionflow-mca-audit-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${auditLogs.length} immutable DistributionFlow audit entries.`, "ok");
});

$("df-btn-refresh")?.addEventListener("click", (ev) =>
  withDfButton(ev.currentTarget, "Refreshing...", async () => {
    const res = await loadCloudData();
    renderActiveTab();
    flash(res.ok ? "✔ Refreshed live DMS, Principals, Retailers & StockFlow inventory!" : `Refresh warning: ${res.error}`, res.ok ? "ok" : "warn");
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
  const gm = parseGstinMetadata(br?.businessSetup?.gstin || "");
  if (gm.valid) orgStateCode = gm.stateCode;

  applyRoleControls();
  const res = await loadCloudData();
  hide("df-loading");
  show("df-app");
  if (!res.ok) flash("Cloud load note: " + res.error, "warn");
  offlineDmsCtrl = mountOfflineQueuePill({ containerSelector: ".df-top-right", namespace: `distribution_${orgId}`, onSyncNow: syncOfflineDmsOrders });
  if (navigator.onLine !== false) setTimeout(() => offlineDmsCtrl?.triggerSync(), 1500);
  switchTab("dash");
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}

$("df-btn-sync-hub")?.addEventListener("click", (ev) =>
  withDfButton(ev.currentTarget, "Syncing Hub...", async () => {
    if (isReadOnly || !can("bookOrder")) {
      flash("Permission denied: cannot sync Shared Hub Masters in read-only mode.", "error");
      return;
    }
    const m = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { parties: [], items: [] };
    const batch = writeBatch(db);
    let cnt = 0;
    let skipped = 0;
    for (const p of m.parties || []) {
      const pt = String(p.partyType || "CUSTOMER").toUpperCase();
      if (pt === "SUPPLIER" || pt === "BOTH") {
        const pid = buildDeterministicDmsKey("pr", p.name);
        const pRef = doc(db, "df_orgs", orgId, "principals", pid);
        const pSnap = await getDoc(pRef);
        if (pSnap.exists()) { skipped += 1; }
        else {
          batch.set(pRef, { id: pid, name: p.name, brand: p.name, gstin: p.gstin || "", stateCode: p.stateCode || "", marginPct: 8, updatedAt: serverTimestamp() });
          cnt += 1;
        }
      }
      if (pt === "CUSTOMER" || pt === "BOTH") {
        const rid = buildDeterministicDmsKey("ret", p.name);
        const rRef = doc(db, "df_orgs", orgId, "retailers", rid);
        const rSnap = await getDoc(rRef);
        if (rSnap.exists()) { skipped += 1; }
        else {
          batch.set(rRef, { id: rid, name: p.name, phone: p.phone || "", gstin: p.gstin || "", stateCode: p.stateCode || orgStateCode, creditLimitInr: Number(p.creditLimitInr || 25000), channel: "Kirana / General Trade", updatedAt: serverTimestamp() });
          cnt += 1;
        }
      }
    }
    if (cnt > 0) await batch.commit();
    await loadCloudData();
    renderActiveTab();
    flash(
      cnt > 0
        ? `✔ Added ${cnt} new Principal/Retailer record(s) from FlowVerse-ERP Shared Hub Masters (${skipped} existing preserved safely)!`
        : `Hub Masters checked — ${skipped} existing record(s) preserved (no overwrites).`,
      "ok"
    );
  })
);

async function syncOfflineDmsOrders() {
  if (!orgId || isReadOnly || !can("bookOrder")) return;
  const ns = `distribution_${orgId}`;
  const queued = listOfflineOps(ns);
  if (!queued.length) return;
  let synced = 0;
  for (const entry of queued) {
    const o = entry.payload;
    try {
      const soRef = doc(db, "df_orgs", orgId, "secondary_orders", o.id);
      const ex = await getDoc(soRef);
      if (ex.exists()) {
        removeOfflineOp(ns, entry.id);
        continue;
      }
      await setDoc(soRef, { ...o, syncedFromOffline: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await writeDmsAudit("SECONDARY_ORDER_BOOKED", o.docNo, `Auto-synced offline order ${o.docNo} for ${o.retailerName} (${formatInr(o.grandTotalInr)})`);
      removeOfflineOp(ns, entry.id);
      synced += 1;
    } catch (err) {
      if (isLikelyOfflineError(err)) break;
      console.warn("[DMS Offline Sync]", entry.id, err);
    }
  }
  if (synced > 0) {
    await loadCloudData();
    renderActiveTab();
    flash(`✔ Synced ${synced} offline field order(s) to cloud!`, "ok");
  }
}
