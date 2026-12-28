// FlowVerse BuildFlow-ERP Commercial Construction Project, Contractor & StockFlow-Integrated Client (v27.0.0)
// Guarantees:
//   - Hydrates directly from FlowVerseBridge SSO (zero second login, zero anonymous auth clobber!)
//   - 100% Firestore `bf_orgs/{orgId}` & `sf_orgs/{orgId}` compatibility
//   - Material issued from StockFlow executes inside a SINGLE atomic Firestore `runTransaction`:
//       deducts sf_orgs/items + writes sf_orgs/stock_ledger & sf_orgs/transactions + creates bf_orgs/material_issues
//       + credits bf_orgs/site_stock & bf_orgs/site_ledger + marks requisition ISSUED!
//   - Prevents duplicate issues, unauthorized approvals/adjustments, negative site stock & concurrent overwrites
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
  hasBuildFlowPermission,
  parseGstinMetadata,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
import {
  round2,
  round4,
  normalizeCode,
  buildDeterministicKey,
  buildSiteStockDocId,
  validateProjectBudget,
  computeBoqLineMetrics,
  validateRequisitionTransition,
  applySiteStockMovement,
  computeLabourWageSheet,
  computeContractorRaBill,
  verifySiteStockIntegrity,
  computeProjectBvaAndProfitability
} from "/build/build-engine.js";
import { applyStockMovementToItem, buildBatchDocId, isBatchExpired } from "/stock/stock-engine.js";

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
let activeTab = "projects";
let selectedProjectId = "";

// BuildFlow State
let projects = [];
let boqItems = [];
let workOrders = [];
let requisitions = [];
let materialIssues = [];
let siteStocks = [];
let siteLedger = [];
let contractors = [];
let labourLogs = [];
let expenses = [];
let raBills = [];
let paymentLedger = [];
let auditLogs = [];

// Live StockFlow State (Cross-Module Integration)
let sfWarehouses = [];
let sfItems = [];
let sfBatches = [];
let stockFlowLinked = false;

function can(permKey) {
  return hasBuildFlowPermission(staffRole, permKey, isAdmin);
}

function showToast(msg, type = "info") {
  const stack = $("bf-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  t.className = `bf-toast bf-toast-${safe}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safe === "error" ? 7500 : 5000);
}

function flash(msg, type = "info") {
  const el = $("bf-alert");
  if (el) {
    el.className = `bf-alert bf-alert-${type}`;
    el.textContent = msg;
    show("bf-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => { if (el.textContent === msg) hide("bf-alert"); }, 5500);
    }
  }
  showToast(msg, type);
}

async function withBfButton(btn, busyText, fn) {
  if (btn && btn.dataset.bfBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.bfBusy = "1";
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
      delete btn.dataset.bfBusy;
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

async function writeBuildAudit(action, target, summary) {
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
    await addDoc(collection(db, "bf_orgs", orgId, "audit_logs"), { ...entry, createdAt: serverTimestamp() });
  } catch (err) {
    console.warn("[BuildFlow Audit]", err);
  }
}

// ===== LOAD ALL BUILDFLOW + STOCKFLOW COLLECTIONS =====
async function loadCloudData() {
  if (!orgId) return { ok: false, error: "No orgId" };
  try {
    const [
      orgSnap, prjSnap, boqSnap, woSnap, reqSnap, issSnap, ssSnap, slSnap,
      conSnap, labSnap, expSnap, raSnap, paySnap, audSnap,
      sfWhSnap, sfItSnap, sfBatSnap
    ] = await Promise.all([
      getDoc(doc(db, "bf_orgs", orgId)),
      getDocs(collection(db, "bf_orgs", orgId, "projects")),
      getDocs(collection(db, "bf_orgs", orgId, "boq_items")),
      getDocs(collection(db, "bf_orgs", orgId, "work_orders")),
      getDocs(collection(db, "bf_orgs", orgId, "requisitions")),
      getDocs(collection(db, "bf_orgs", orgId, "material_issues")),
      getDocs(collection(db, "bf_orgs", orgId, "site_stock")),
      getDocs(collection(db, "bf_orgs", orgId, "site_ledger")),
      getDocs(collection(db, "bf_orgs", orgId, "contractors")),
      getDocs(collection(db, "bf_orgs", orgId, "labour_logs")),
      getDocs(collection(db, "bf_orgs", orgId, "expenses")),
      getDocs(collection(db, "bf_orgs", orgId, "ra_bills")),
      getDocs(collection(db, "bf_orgs", orgId, "payment_ledger")),
      getDocs(collection(db, "bf_orgs", orgId, "audit_logs")),
      getDocs(collection(db, "sf_orgs", orgId, "warehouses")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "items")).catch(() => null),
      getDocs(collection(db, "sf_orgs", orgId, "batches")).catch(() => null)
    ]);

    // Auto-provision parent bf_orgs/{orgId} if user jumped straight to /build/
    if (!orgSnap.exists() && can("manageProjects")) {
      await setDoc(doc(db, "bf_orgs", orgId), {
        id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId,
        name: bridge?.companyName || "FlowVerse Construction",
        companyName: bridge?.companyName || "FlowVerse Construction",
        version: FLOWVERSE_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    projects = prjSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.code || "").localeCompare(b.code || ""));
    boqItems = boqSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.code || "").localeCompare(b.code || ""));
    workOrders = woSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    requisitions = reqSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    materialIssues = issSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    siteStocks = ssSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.itemName || "").localeCompare(b.itemName || ""));
    siteLedger = slSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    contractors = conSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    labourLogs = labSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    expenses = expSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    raBills = raSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    paymentLedger = paySnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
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
    }

    if (!selectedProjectId || !projects.some((p) => p.id === selectedProjectId)) {
      selectedProjectId = projects[0]?.id || "";
    }

    updateBadgesAndTopbar();
    populateAllDropdowns();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[BuildFlow Cloud Load]", err);
    return { ok: false, error: err?.message || err?.code || "Load failed" };
  }
}

function getSelectedProject() {
  return projects.find((p) => p.id === selectedProjectId) || null;
}

function updateBadgesAndTopbar() {
  $("bf-brand-name").textContent = `${bridge?.companyName || "FlowVerse"} — BuildFlow-ERP`;
  const sfPill = $("bf-sf-pill");
  if (sfPill) {
    sfPill.textContent = stockFlowLinked
      ? `📦 StockFlow Linked (${sfItems.length} SKUs)`
      : "📦 StockFlow (Direct Site Mode)";
    sfPill.className = `bf-pill ${stockFlowLinked ? "ok" : ""}`;
  }
  const pendReqs = requisitions.filter((r) => r.status === "PENDING").length;
  const bCnt = $("bcnt-req");
  if (bCnt) {
    bCnt.textContent = String(pendReqs);
    bCnt.classList.toggle("hidden", pendReqs === 0);
  }
}

function applyRoleControls() {
  const roleMeta = WORKSPACE_STAFF_ROLES[staffRole] || { label: staffRole };
  $("bf-role-pill").textContent = isAdmin ? "SUPER ADMIN" : (roleMeta.label || staffRole).split(" ")[0].toUpperCase();
  if (isReadOnly) show("bf-ro-banner");

  if (!can("manageProjects")) {
    $("bf-form-project")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    if ($("bf-btn-seed-demo")) $("bf-btn-seed-demo").disabled = true;
  }
  if (!can("manageBoqWo")) {
    $("bf-form-boq")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    $("bf-form-wo")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("createRequisition")) {
    $("bf-form-req")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("receiveConsumeSite")) {
    $("bf-form-site-mov")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("reconcileSiteStock")) {
    $("bf-form-site-recon")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageContractors")) {
    $("bf-form-contractor")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("logAttendance")) {
    $("bf-form-labour")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("postExpensesRa")) {
    $("bf-form-ra")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    $("bf-form-exp")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("postPayments")) {
    $("bf-form-pay")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
}

function populateAllDropdowns() {
  const prjSel = $("bf-global-project");
  if (prjSel) {
    prjSel.innerHTML = projects.length
      ? projects.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === selectedProjectId ? "selected" : ""}>${escapeHtml(p.code)} — ${escapeHtml(p.name)} (${escapeHtml(p.status || "ACTIVE")})</option>`).join("")
      : '<option value="">No projects yet — Create or Seed Sample Project</option>';
  }

  const setSel = (id, html) => {
    const el = $(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = html;
    if (prev && Array.from(el.options).some((o) => o.value === prev)) el.value = prev;
  };

  const conOpts = contractors.length
    ? contractors.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.trade || "Contractor")})</option>`).join("")
    : '<option value="">Add a contractor under Contractors tab</option>';
  ["bf-wo-contractor", "bf-ra-contractor", "bf-pay-con"].forEach((id) => setSel(id, conOpts));

  const pBoq = boqItems.filter((b) => b.projectId === selectedProjectId);
  setSel("bf-wo-boq", '<option value="">-- General / Multiple BOQ --</option>' + pBoq.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.code)} — ${escapeHtml(b.desc)}</option>`).join(""));

  const whOpts = sfWarehouses.length
    ? sfWarehouses.map((w) => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.code)} — ${escapeHtml(w.name)}</option>`).join("")
    : '<option value="WH-MAIN">WH-MAIN — Main Warehouse</option>';
  setSel("bf-req-wh", whOpts);

  const sfItOpts = sfItems.length
    ? sfItems.map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.sku || i.id)} · ${escapeHtml(i.name)} (WH Stock: ${Number(i.totalStockQty || 0)} ${escapeHtml(i.unit || "Pcs")})</option>`).join("")
    : '<option value="">No StockFlow SKUs yet (Seed in StockFlow or Direct Receipt)</option>';
  setSel("bf-req-item", sfItOpts);

  // Site items dropdown combines live siteStocks for selectedProject + sfItems
  const pSiteStocks = siteStocks.filter((s) => s.projectId === selectedProjectId);
  const siteItemMap = new Map();
  pSiteStocks.forEach((s) => siteItemMap.set(s.itemId, { id: s.itemId, name: s.itemName, unit: s.unit || "Pcs", qtyOnSite: Number(s.qtyOnSite || 0) }));
  sfItems.forEach((i) => {
    if (!siteItemMap.has(i.id)) siteItemMap.set(i.id, { id: i.id, name: i.name, unit: i.unit || "Pcs", qtyOnSite: 0 });
  });
  const siteItOpts = siteItemMap.size
    ? [...siteItemMap.values()].map((x) => `<option value="${escapeHtml(x.id)}">${escapeHtml(x.name)} (On Site: ${x.qtyOnSite} ${escapeHtml(x.unit)})</option>`).join("")
    : '<option value="">Issue material from StockFlow or Seed Sample first</option>';
  setSel("bf-sm-item", siteItOpts);
  setSel("bf-srec-item", siteItOpts);

  if ($("bf-lab-date") && !$("bf-lab-date").value) $("bf-lab-date").value = todayIsoIst();
  updateReqStockHint();
  updateLabourPreview();
  updateRaPreview();
}

$("bf-global-project")?.addEventListener("change", (ev) => {
  selectedProjectId = ev.target.value;
  populateAllDropdowns();
  renderActiveTab();
});

function switchTab(tab) {
  activeTab = tab;
  ["projects", "boq", "materials", "labour", "finance", "bva", "audit"].forEach((t) => {
    $("btab-" + t)?.classList.toggle("active", t === tab);
    $("bpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  renderActiveTab();
}

function renderActiveTab() {
  if (activeTab === "projects") renderProjectsTab();
  else if (activeTab === "boq") renderBoqAndWoTab();
  else if (activeTab === "materials") renderMaterialsTab();
  else if (activeTab === "labour") renderLabourTab();
  else if (activeTab === "finance") renderFinanceTab();
  else if (activeTab === "bva") renderBvaTab();
  else if (activeTab === "audit") renderAuditTab();
}

["projects", "boq", "materials", "labour", "finance", "bva", "audit"].forEach((t) => {
  $("btab-" + t)?.addEventListener("click", () => switchTab(t));
});

// ===== TAB 1: PROJECTS & BUDGETS =====
function renderProjectsTab() {
  const bvaList = projects.map((p) => computeProjectBvaAndProfitability({ project: p, boqItems, materialIssues, labourLogs, expenses, raBills }));
  const totContract = round2(bvaList.reduce((s, x) => s + x.contractValueInr, 0));
  const totBudget = round2(bvaList.reduce((s, x) => s + x.totalBudgetInr, 0));
  const totActual = round2(bvaList.reduce((s, x) => s + x.totalActualCostInr, 0));
  const totProjProfit = round2(bvaList.reduce((s, x) => s + x.projectedFinalProfitInr, 0));
  const overCnt = bvaList.filter((x) => x.isOverBudget).length;
  const pendReqs = requisitions.filter((r) => r.status === "PENDING").length;

  $("bf-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(totContract)}</strong><span>Portfolio Contract Value</span></div>
    <div class="kpi-box"><strong>${projects.length}</strong><span>Active / Planned Sites</span></div>
    <div class="kpi-box"><strong>${formatInr(totBudget)}</strong><span>Total Planned Budget</span></div>
    <div class="kpi-box"><strong>${formatInr(totActual)}</strong><span>Verified Actual Spend</span></div>
    <div class="kpi-box"><strong>${formatInr(totProjProfit)}</strong><span>Projected Final Profit</span></div>
    <div class="kpi-box"><strong>${pendReqs}</strong><span>Pending Approvals</span></div>
    <div class="kpi-box"><strong>${overCnt}</strong><span>Over-Budget Sites</span></div>
  `;

  $("bf-projects-list").innerHTML = bvaList.length
    ? bvaList.map((b) => {
        const p = projects.find((x) => x.id === b.projectId);
        const cls = b.isOverBudget ? "over" : b.budgetUtilPct >= 85 ? "warn" : "";
        return `
          <div class="row-card" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(b.code)} · ${escapeHtml(b.name)}</strong>
                <span class="badge ${b.isOverBudget ? "b-err" : "b-ok"}" style="margin-left:6px;">${b.isOverBudget ? "OVER BUDGET" : escapeHtml(b.status)}</span>
                <div class="small-muted">Client: ${escapeHtml(p?.clientName || "—")} · ${escapeHtml(p?.location || "")}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-brand btn-sm" data-prj-open="${escapeHtml(b.projectId)}">Open BVA →</button>
                ${can("manageProjects") ? `<button type="button" class="btn btn-outline btn-sm" data-prj-edit="${escapeHtml(b.projectId)}">Edit</button>` : ""}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;font-size:12px;">
              <div>Contract: <strong>${formatInr(b.contractValueInr)}</strong></div>
              <div>Budget: <strong>${formatInr(b.totalBudgetInr)}</strong></div>
              <div>Actual: <strong style="color:${b.isOverBudget ? "#dc2626" : "#0f172a"};">${formatInr(b.totalActualCostInr)} (${b.budgetUtilPct}%)</strong></div>
              <div>Completion: <strong style="color:#059669;">${b.completionPct}%</strong></div>
              <div>Est. Profit: <strong>${formatInr(b.projectedFinalProfitInr)} (${b.projectedMarginPct}%)</strong></div>
            </div>
            <div class="prog-wrap"><div class="prog-fill ${cls}" style="width:${Math.min(100, b.budgetUtilPct)}%;"></div></div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No projects created yet. Add your first construction project above or tap ⚡ Seed Sample Project &amp; BOQ.</p>';

  $("bf-projects-list").querySelectorAll("[data-prj-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedProjectId = btn.getAttribute("data-prj-open");
      populateAllDropdowns();
      switchTab("bva");
    });
  });

  $("bf-projects-list").querySelectorAll("[data-prj-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = projects.find((x) => x.id === btn.getAttribute("data-prj-edit"));
      if (!p) return;
      $("bf-prj-id").value = p.id;
      $("bf-prj-code").value = p.code || "";
      $("bf-prj-name").value = p.name || "";
      $("bf-prj-client").value = p.clientName || "";
      $("bf-prj-loc").value = p.location || "";
      $("bf-prj-status").value = p.status || "ACTIVE";
      $("bf-prj-contract").value = Number(p.contractValueInr || 0);
      $("bf-prj-bmat").value = Number(p.budgetMaterialInr || 0);
      $("bf-prj-blab").value = Number(p.budgetLabourInr || 0);
      $("bf-prj-bsub").value = Number(p.budgetSubcontractInr || 0);
      $("bf-prj-bovh").value = Number(p.budgetOverheadInr || 0);
      $("bf-btn-save-project").textContent = "💾 Update Project";
      show("bf-btn-cancel-project");
    });
  });
}

$("bf-btn-cancel-project")?.addEventListener("click", () => {
  $("bf-form-project")?.reset();
  $("bf-prj-id").value = "";
  $("bf-btn-save-project").textContent = "💾 Save Project & Budget";
  hide("bf-btn-cancel-project");
});

$("bf-form-project")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageProjects")) { flash("Permission denied: Owner or Manager role required.", "error"); return; }
  const editId = $("bf-prj-id").value.trim();
  const val = validateProjectBudget({
    code: $("bf-prj-code").value,
    name: $("bf-prj-name").value,
    contractValueInr: $("bf-prj-contract").value,
    budgetMaterialInr: $("bf-prj-bmat").value,
    budgetLabourInr: $("bf-prj-blab").value,
    budgetSubcontractInr: $("bf-prj-bsub").value,
    budgetOverheadInr: $("bf-prj-bovh").value
  });
  if (!val.valid) { flash(val.error, "error"); return; }

  const dup = projects.find((p) => p.id !== editId && normalizeCode(p.code) === val.code);
  if (dup) { flash(`Duplicate project code "${val.code}" already exists (${dup.name}).`, "warn"); return; }

  await withBfButton($("bf-btn-save-project"), "Saving...", async () => {
    const id = editId || buildDeterministicKey("prj", val.code);
    await setDoc(doc(db, "bf_orgs", orgId, "projects", id), {
      id,
      code: val.code,
      name: val.name,
      clientName: $("bf-prj-client").value.trim(),
      location: $("bf-prj-loc").value.trim(),
      status: $("bf-prj-status").value,
      contractValueInr: val.contractValueInr,
      budgetMaterialInr: val.budgetMaterialInr,
      budgetLabourInr: val.budgetLabourInr,
      budgetSubcontractInr: val.budgetSubcontractInr,
      budgetOverheadInr: val.budgetOverheadInr,
      totalBudgetInr: val.totalBudgetInr,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeBuildAudit(editId ? "PROJECT_UPDATED" : "PROJECT_CREATED", val.code, `${val.name} | Contract ${formatInr(val.contractValueInr)} | Budget ${formatInr(val.totalBudgetInr)}`);
    e.target.reset();
    $("bf-prj-id").value = "";
    $("bf-btn-save-project").textContent = "💾 Save Project & Budget";
    hide("bf-btn-cancel-project");
    selectedProjectId = id;
    await loadCloudData();
    renderProjectsTab();
    flash(`✔ Saved Project ${val.code} — ${val.name} (Budget ${formatInr(val.totalBudgetInr)})!`, "ok");
  });
});

// Zero-Training Sample Project, BOQ & Contractor Seeder
$("bf-btn-seed-demo")?.addEventListener("click", async (ev) => {
  if (!can("manageProjects")) return;
  await withBfButton(ev.currentTarget, "Seeding...", async () => {
    const batch = writeBatch(db);
    const pid = "prj_blr_tower1";
    batch.set(doc(db, "bf_orgs", orgId, "projects", pid), {
      id: pid, code: "PRJ-BLR-01", name: "Greenview Commercial Tower", clientName: "Greenview Infra Pvt Ltd",
      location: "Sarjapur Road, Bengaluru", status: "ACTIVE", contractValueInr: 5000000,
      budgetMaterialInr: 2200000, budgetLabourInr: 900000, budgetSubcontractInr: 700000, budgetOverheadInr: 300000,
      totalBudgetInr: 4100000, updatedAt: serverTimestamp()
    }, { merge: true });

    const sampleBoq = [
      { id: "boq_01", projectId: pid, code: "BOQ-01", category: "Structural / RCC", desc: "M25 Grade RCC Footings & Columns", uom: "CuM", boqQty: 180, variationQty: 10, unitRate: 6800, executedQty: 65 },
      { id: "boq_02", projectId: pid, code: "BOQ-02", category: "Masonry & Plaster", desc: "AAC Block Masonry 200mm & Plastering", uom: "SqM", boqQty: 1200, variationQty: 0, unitRate: 950, executedQty: 320 },
      { id: "boq_03", projectId: pid, code: "BOQ-03", category: "Electrical", desc: "Concealed Conduiting & Main Distribution Panels", uom: "Lot", boqQty: 4, variationQty: 0, unitRate: 145000, executedQty: 1 }
    ];
    sampleBoq.forEach((b) => batch.set(doc(db, "bf_orgs", orgId, "boq_items", b.id), { ...b, updatedAt: serverTimestamp() }, { merge: true }));

    batch.set(doc(db, "bf_orgs", orgId, "contractors", "con_shakti_civil"), {
      id: "con_shakti_civil", name: "Shakti Civil & Shuttering Works", trade: "Civil & RCC", phone: "9845112233",
      gstin: "29AABCS1234F1Z5", tdsPct: 2, retentionPct: 5, totalBilledInr: 0, totalPaidInr: 0, retentionHeldInr: 0, updatedAt: serverTimestamp()
    }, { merge: true });

    await batch.commit();
    selectedProjectId = pid;
    await loadCloudData();
    renderActiveTab();
    flash("✔ Seeded Sample Project (PRJ-BLR-01), 3 BOQ Packages & 1 Contractor!", "ok");
  });
});

// ===== TAB 2: BOQ & WORK ORDERS =====
function renderBoqAndWoTab() {
  const pBoq = boqItems.filter((b) => b.projectId === selectedProjectId);
  const rows = pBoq.map((b) => {
    const m = computeBoqLineMetrics(b);
    return `
      <tr>
        <td><strong>${escapeHtml(b.code)}</strong></td>
        <td>${escapeHtml(b.desc)}<div class="small-muted" style="font-size:10px;">${escapeHtml(b.category || "")}</div></td>
        <td class="num">${m.baseQty} ${m.variationQty ? `<span style="color:#d97706;">(${m.variationQty > 0 ? "+" : ""}${m.variationQty})</span>` : ""} ${escapeHtml(b.uom || "")}</td>
        <td class="num">${formatInr(m.unitRate)}</td>
        <td class="num"><strong>${formatInr(m.budgetedAmt)}</strong></td>
        <td class="num">${m.executedQty} (${m.completionPct}%)</td>
        <td>
          ${can("receiveConsumeSite") ? `<button type="button" class="btn btn-outline btn-sm" data-boq-prog="${escapeHtml(b.id)}">+ Progress</button>` : ""}
          ${can("manageBoqWo") ? `<button type="button" class="btn btn-outline btn-sm" data-boq-edit="${escapeHtml(b.id)}">Edit</button>` : ""}
        </td>
      </tr>`;
  }).join("");

  $("bf-boq-table-wrap").innerHTML = pBoq.length
    ? `<table class="bf-table"><thead><tr><th>Code</th><th>Description</th><th class="num">BOQ (Var)</th><th class="num">Rate</th><th class="num">Budget</th><th class="num">Executed</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No BOQ lines for this project yet.</p>';

  $("bf-boq-table-wrap").querySelectorAll("[data-boq-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = boqItems.find((x) => x.id === btn.getAttribute("data-boq-edit"));
      if (!b) return;
      $("bf-boq-id").value = b.id;
      $("bf-boq-code").value = b.code || "";
      $("bf-boq-cat").value = b.category || "Civil & Earthwork";
      $("bf-boq-desc").value = b.desc || "";
      $("bf-boq-uom").value = b.uom || "CuM";
      $("bf-boq-qty").value = Number(b.boqQty || 0);
      $("bf-boq-var").value = Number(b.variationQty || 0);
      $("bf-boq-rate").value = Number(b.unitRate || 0);
      $("bf-boq-exec").value = Number(b.executedQty || 0);
      $("bf-btn-save-boq").textContent = "💾 Update BOQ Line";
      show("bf-btn-cancel-boq");
    });
  });

  $("bf-boq-table-wrap").querySelectorAll("[data-boq-prog]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const b = boqItems.find((x) => x.id === btn.getAttribute("data-boq-prog"));
      if (!b) return;
      const addVal = Number(window.prompt(`Add executed ${b.uom || "units"} for "${b.desc}" (Current: ${b.executedQty || 0}):`, "5"));
      if (!Number.isFinite(addVal) || addVal <= 0) return;
      const nextExec = round4(Number(b.executedQty || 0) + addVal);
      try {
      await updateDoc(doc(db, "bf_orgs", orgId, "boq_items", b.id), { executedQty: nextExec, updatedAt: serverTimestamp() });
      await writeBuildAudit("BOQ_PROGRESS_LOGGED", b.code, `Added +${addVal} ${b.uom} -> total executed ${nextExec}`);
      await loadCloudData();
      renderBoqAndWoTab();
      flash(`✔ Updated BOQ ${b.code} executed qty to ${nextExec} ${b.uom}!`, "ok");
      } catch (err) { flash("Could not update BOQ progress: " + (err.message || err.code), "error"); }
    });
  });

  const pWos = workOrders.filter((w) => w.projectId === selectedProjectId);
  $("bf-wo-list").innerHTML = pWos.length
    ? pWos.map((w) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(w.woNo)} · ${escapeHtml(w.contractorName)}</strong> <span class="badge b-info">${escapeHtml(w.status || "ACTIVE")}</span>
            <div class="small-muted">${escapeHtml(w.scope)} · Retention: ${Number(w.retentionPct || 5)}%</div>
          </div>
          <strong>${formatInr(w.orderValueInr || 0)}</strong>
        </div>`).join("")
    : '<p class="small-muted">No subcontractor work orders issued for this project yet.</p>';
}

$("bf-btn-cancel-boq")?.addEventListener("click", () => {
  $("bf-form-boq")?.reset();
  $("bf-boq-id").value = "";
  $("bf-btn-save-boq").textContent = "💾 Save BOQ Line";
  hide("bf-btn-cancel-boq");
});

$("bf-form-boq")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageBoqWo") || !selectedProjectId) { flash("Select a project first (Manager/Owner only).", "warn"); return; }
  const editId = $("bf-boq-id").value.trim();
  const code = normalizeCode($("bf-boq-code").value);
  await withBfButton($("bf-btn-save-boq"), "Saving...", async () => {
    const id = editId || buildDeterministicKey("boq", `${selectedProjectId}_${code}`);
    await setDoc(doc(db, "bf_orgs", orgId, "boq_items", id), {
      id,
      projectId: selectedProjectId,
      code,
      category: $("bf-boq-cat").value,
      desc: $("bf-boq-desc").value.trim(),
      uom: $("bf-boq-uom").value.trim() || "Unit",
      boqQty: Math.max(0.01, Number($("bf-boq-qty").value || 0)),
      variationQty: Number($("bf-boq-var").value || 0),
      unitRate: Math.max(0, Number($("bf-boq-rate").value || 0)),
      executedQty: Math.max(0, Number($("bf-boq-exec").value || 0)),
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeBuildAudit(editId ? "BOQ_UPDATED" : "BOQ_CREATED", code, `${$("bf-boq-desc").value.trim()} (${$("bf-boq-qty").value} ${$("bf-boq-uom").value})`);
    e.target.reset();
    $("bf-boq-id").value = "";
    $("bf-btn-save-boq").textContent = "💾 Save BOQ Line";
    hide("bf-btn-cancel-boq");
    await loadCloudData();
    renderBoqAndWoTab();
    flash(`✔ Saved BOQ Line ${code}!`, "ok");
  });
});

$("bf-btn-export-boq")?.addEventListener("click", () => {
  const pBoq = boqItems.filter((b) => b.projectId === selectedProjectId);
  const rows = [
    ["Code", "Category", "Description", "UOM", "BaseQty", "VariationQty", "RevisedQty", "UnitRateINR", "BudgetedINR", "ExecutedQty", "CompletionPct"].join(","),
    ...pBoq.map((b) => {
      const m = computeBoqLineMetrics(b);
      return [b.code, b.category, b.desc, b.uom, m.baseQty, m.variationQty, m.revisedQty, m.unitRate, m.budgetedAmt, m.executedQty, m.completionPct].map(escCsv).join(",");
    })
  ];
  downloadFile(`buildflow-boq-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${pBoq.length} BOQ line(s) to CSV.`, "ok");
});

$("bf-form-wo")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageBoqWo") || !selectedProjectId) { flash("Select a project & contractor (Manager/Owner only).", "warn"); return; }
  const woNo = normalizeCode($("bf-wo-no").value);
  const conId = $("bf-wo-contractor").value;
  const con = contractors.find((c) => c.id === conId);
  if (!con) { flash("Add a contractor under 👷 Contractors & Labour first.", "warn"); return; }

  await withBfButton($("bf-btn-save-wo"), "Issuing...", async () => {
    const id = buildDeterministicKey("wo", `${selectedProjectId}_${woNo}`);
    const ref = doc(db, "bf_orgs", orgId, "work_orders", id);
    const ex = await getDoc(ref);
    if (ex.exists()) { flash(`Duplicate Work Order "${woNo}" already exists on this project!`, "error"); return; }
    await setDoc(ref, {
      id, projectId: selectedProjectId, woNo, contractorId: con.id, contractorName: con.name,
      boqId: $("bf-wo-boq").value || "", scope: $("bf-wo-scope").value.trim(),
      orderValueInr: Math.max(1, Number($("bf-wo-val").value || 0)),
      retentionPct: Math.min(25, Math.max(0, Number($("bf-wo-ret").value || 5))),
      status: "ACTIVE", createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    await writeBuildAudit("WORK_ORDER_ISSUED", woNo, `Issued ${woNo} to ${con.name} for ${formatInr($("bf-wo-val").value)}`);
    e.target.reset();
    await loadCloudData();
    renderBoqAndWoTab();
    flash(`✔ Work Order ${woNo} issued to ${con.name}!`, "ok");
  });
});

// ===== TAB 3: MATERIAL REQUISITIONS, ATOMIC STOCKFLOW ISSUE, SITE RECEIPT/CONSUMPTION & RECON =====
function updateReqStockHint() {
  const box = $("bf-req-stock-hint");
  if (!box) return;
  const it = sfItems.find((x) => x.id === $("bf-req-item")?.value);
  const wh = $("bf-req-wh")?.value || "WH-MAIN";
  if (!it) { box.textContent = "Link items in StockFlow-ERP to view live warehouse availability."; return; }
  const avail = Number(it.warehouseStock?.[wh] || 0);
  box.innerHTML = `Live StockFlow Availability in <strong>${escapeHtml(wh)}</strong>: <strong>${avail} ${escapeHtml(it.unit || "Pcs")}</strong> · Avg Cost: <strong>${formatInr(it.avgUnitCost ?? it.purchaseRate ?? 0)}</strong>`;
}

["bf-req-item", "bf-req-wh"].forEach((id) => $(id)?.addEventListener("change", updateReqStockHint));
$("bf-sm-type")?.addEventListener("change", (ev) => {
  $("bf-sm-rate-row")?.classList.toggle("hidden", ev.target.value !== "DIRECT_RECEIPT");
});

function renderMaterialsTab() {
  updateReqStockHint();
  const pReqs = requisitions.filter((r) => r.projectId === selectedProjectId);
  $("bf-reqs-list").innerHTML = pReqs.length
    ? pReqs.map((r) => {
        const bCls = r.status === "ISSUED" ? "b-ok" : r.status === "APPROVED" ? "b-info" : r.status === "REJECTED" ? "b-err" : "b-warn";
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(r.refNo)} · ${escapeHtml(r.itemName)} × ${Number(r.qty)} ${escapeHtml(r.unit || "")}</strong>
              <span class="badge ${bCls}" style="margin-left:6px;">${escapeHtml(r.status)}</span>
              <div class="small-muted">From StockFlow WH: <strong>${escapeHtml(r.warehouseId)}</strong> · Purpose: ${escapeHtml(r.purpose || "")} · Raised by: ${escapeHtml(r.requestedByEmail || "")}</div>
              ${r.issueDocNo ? `<div class="small-muted" style="color:#059669;font-weight:700;">✔ Issued via ${escapeHtml(r.issueDocNo)} (Cost: ${formatInr(r.totalCostInr || 0)})</div>` : ""}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${r.status === "PENDING" && can("approveRequisition") ? `<button type="button" class="btn btn-ok btn-sm" data-req-approve="${escapeHtml(r.id)}">✔ Approve</button><button type="button" class="btn btn-danger btn-sm" data-req-reject="${escapeHtml(r.id)}">✕ Reject</button>` : ""}
              ${r.status === "APPROVED" && can("issueFromStockFlow") ? `<button type="button" class="btn btn-brand btn-sm" data-req-issue="${escapeHtml(r.id)}">📦 Issue From StockFlow</button>` : ""}
              ${r.status === "ISSUED" && can("reverseAdjust") && r.issueId ? `<button type="button" class="btn btn-outline btn-sm" data-iss-rev="${escapeHtml(r.issueId)}">↩️ Reverse Issue</button>` : ""}
            </div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No material requisitions raised for this project yet.</p>';

  $("bf-reqs-list").querySelectorAll("[data-req-approve]").forEach((btn) => {
    btn.addEventListener("click", () => handleReqDecision(btn, btn.getAttribute("data-req-approve"), "APPROVED"));
  });
  $("bf-reqs-list").querySelectorAll("[data-req-reject]").forEach((btn) => {
    btn.addEventListener("click", () => handleReqDecision(btn, btn.getAttribute("data-req-reject"), "REJECTED"));
  });
  $("bf-reqs-list").querySelectorAll("[data-req-issue]").forEach((btn) => {
    btn.addEventListener("click", () => executeAtomicStockFlowIssue(btn, btn.getAttribute("data-req-issue")));
  });
  $("bf-reqs-list").querySelectorAll("[data-iss-rev]").forEach((btn) => {
    btn.addEventListener("click", () => reverseStockFlowIssue(btn, btn.getAttribute("data-iss-rev")));
  });

  // Site-Wise Stock Table
  const pSite = siteStocks.filter((s) => s.projectId === selectedProjectId);
  $("bf-site-stock-table").innerHTML = pSite.length
    ? `<table class="bf-table"><thead><tr><th>Material</th><th class="num">On-Site Qty</th><th class="num">Avg Unit Cost</th><th class="num">Site Stock Value</th></tr></thead><tbody>${pSite
        .map((s) => `<tr><td><strong>${escapeHtml(s.itemName || s.itemId)}</strong></td><td class="num"><strong>${Number(s.qtyOnSite || 0)} ${escapeHtml(s.unit || "Pcs")}</strong></td><td class="num">${formatInr(s.avgUnitCost || 0)}</td><td class="num"><strong>${formatInr(s.stockValueInr || 0)}</strong></td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No material standing on site yet. Approve &amp; Issue a requisition from StockFlow or record a Direct Receipt.</p>';
}

$("bf-form-req")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("createRequisition") || !selectedProjectId) { flash("Select a project first.", "warn"); return; }
  const it = sfItems.find((x) => x.id === $("bf-req-item").value);
  if (!it) { flash("Select a valid StockFlow material first (Seed items in StockFlow-ERP).", "warn"); return; }
  const refNo = normalizeCode($("bf-req-ref").value);
  await withBfButton($("bf-btn-submit-req"), "Submitting...", async () => {
    const id = buildDeterministicKey("req", `${selectedProjectId}_${refNo}`);
    const ref = doc(db, "bf_orgs", orgId, "requisitions", id);
    if ((await getDoc(ref)).exists()) { flash(`Duplicate requisition slip "${refNo}" already exists!`, "error"); return; }
    await setDoc(ref, {
      id, projectId: selectedProjectId, projectCode: getSelectedProject()?.code || "", refNo,
      warehouseId: $("bf-req-wh").value, itemId: it.id, sku: it.sku || it.id, itemName: it.name, unit: it.unit || "Pcs",
      qty: Math.max(0.01, Number($("bf-req-qty").value || 0)),
      purpose: $("bf-req-boq").value.trim(),
      status: "PENDING", requestedByUid: bridge?.uid || "", requestedByEmail: bridge?.email || "",
      createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    await writeBuildAudit("REQUISITION_CREATED", refNo, `Requested ${$("bf-req-qty").value} ${it.unit} of ${it.name} from ${$("bf-req-wh").value}`);
    e.target.reset();
    await loadCloudData();
    renderMaterialsTab();
    flash(`✔ Requisition ${refNo} submitted for Manager approval!`, "ok");
  });
});

async function handleReqDecision(btn, reqId, decision) {
  const req = requisitions.find((r) => r.id === reqId);
  if (!req) return;
  const check = validateRequisitionTransition({ currentStatus: req.status, nextStatus: decision, actorCanApprove: can("approveRequisition") });
  if (!check.valid) { flash(check.error, "error"); return; }

  let note = "";
  if (decision === "REJECTED") {
    note = window.prompt(`Reason for rejecting ${req.refNo}:`, "Exceeds BOQ allocation") || "";
    if (!note.trim()) return;
  }

  await withBfButton(btn, "...", async () => {
    await updateDoc(doc(db, "bf_orgs", orgId, "requisitions", reqId), {
      status: decision, decisionNote: note.trim(), approvedByEmail: bridge?.email || "", updatedAt: serverTimestamp()
    });
    await writeBuildAudit(`REQUISITION_${decision}`, req.refNo, `${req.refNo} (${req.itemName} × ${req.qty}) -> ${decision}${note ? `: ${note}` : ""}`);
    await loadCloudData();
    renderMaterialsTab();
    flash(`✔ Requisition ${req.refNo} marked ${decision}!`, decision === "APPROVED" ? "ok" : "warn");
  });
}

// TRUE CROSS-MODULE ATOMIC STOCKFLOW -> BUILDFLOW ISSUE TRANSACTION!
async function executeAtomicStockFlowIssue(btn, reqId) {
  const req = requisitions.find((r) => r.id === reqId);
  if (!req) return;
  const check = validateRequisitionTransition({ currentStatus: req.status, nextStatus: "ISSUED", actorCanIssue: can("issueFromStockFlow") });
  if (!check.valid) { flash(check.error, "error"); return; }

  await withBfButton(btn, "Issuing from StockFlow...", async () => {
    const issueId = buildDeterministicKey("bfi", `${req.projectId}_${req.refNo}`);
    const reqRef = doc(db, "bf_orgs", orgId, "requisitions", req.id);
    const sfItemRef = doc(db, "sf_orgs", orgId, "items", req.itemId);
    const sfTxnRef = doc(db, "sf_orgs", orgId, "transactions", issueId);
    const sfLedRef = doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${issueId}`);
    const bfIssRef = doc(db, "bf_orgs", orgId, "material_issues", issueId);
    const ssDocId = buildSiteStockDocId(req.projectId, req.itemId);
    const bfSiteStockRef = doc(db, "bf_orgs", orgId, "site_stock", ssDocId);
    const bfSiteLedRef = doc(db, "bf_orgs", orgId, "site_ledger", `bsl_${issueId}`);

    // Auto-select earliest non-expired FEFO batch if StockFlow item uses BATCH_EXPIRY tracking!
    const cachedSfItem = sfItems.find((x) => x.id === req.itemId);
    let chosenBatch = null;
    if (cachedSfItem?.trackingMode === "BATCH_EXPIRY") {
      chosenBatch = sfBatches.find(
        (b) => b.itemId === req.itemId && b.warehouseId === req.warehouseId && Number(b.qtyOnHand || 0) >= Number(req.qty) && !isBatchExpired(b.expiryDate)
      ) || null;
      if (!chosenBatch) {
        flash(`No active non-expired StockFlow batch has ${req.qty} ${req.unit} of "${req.itemName}" in ${req.warehouseId}.`, "error");
        return;
      }
    }
    const sfBatchRef = chosenBatch ? doc(db, "sf_orgs", orgId, "batches", chosenBatch.id) : null;

    try {
      const committed = await runTransaction(db, async (tx) => {
        const [rSnap, sfItSnap, exIssSnap, ssSnap, sfBatSnap] = await Promise.all([
          tx.get(reqRef),
          tx.get(sfItemRef),
          tx.get(bfIssRef),
          tx.get(bfSiteStockRef),
          sfBatchRef ? tx.get(sfBatchRef) : Promise.resolve(null)
        ]);
        if (!rSnap.exists() || rSnap.data().status !== "APPROVED") {
          throw new Error("Requisition must be APPROVED and not already issued.");
        }
        if (exIssSnap.exists()) {
          throw new Error(`Duplicate issue blocked — ${issueId} was already issued!`);
        }
        if (!sfItSnap.exists()) {
          throw new Error("Item not found in StockFlow-ERP inventory.");
        }

        const liveSfItem = { id: sfItSnap.id, ...sfItSnap.data() };
        const liveSfBatch = sfBatSnap && sfBatSnap.exists() ? { id: sfBatSnap.id, ...sfBatSnap.data() } : null;
        const sfMov = applyStockMovementToItem({
          item: liveSfItem,
          warehouseId: req.warehouseId,
          txnType: "BUILDFLOW_ISSUE",
          qty: Number(req.qty),
          batch: liveSfBatch,
          batchNo: liveSfBatch?.batchNo || "",
          allowNegativeStock: false
        });
        if (!sfMov.ok) throw new Error(sfMov.error);

        const liveSs = ssSnap.exists() ? ssSnap.data() : { qtyOnSite: 0, avgUnitCost: sfMov.nextAvgCost };
        const siteMov = applySiteStockMovement({
          currentQty: liveSs.qtyOnSite || 0,
          avgUnitCost: liveSs.avgUnitCost || sfMov.nextAvgCost,
          direction: "IN",
          qty: Number(req.qty),
          unitCost: sfMov.nextAvgCost
        });
        if (!siteMov.ok) throw new Error(siteMov.error);

        const dateStr = todayIsoIst();
        const issueDocNo = `BFI-${req.refNo}`;
        const prj = projects.find((p) => p.id === req.projectId);

        // 1. Deduct StockFlow warehouse inventory
        tx.set(sfItemRef, {
          warehouseStock: sfMov.warehouseStock,
          totalStockQty: sfMov.nextTotalQty,
          avgUnitCost: sfMov.nextAvgCost,
          stockValueInr: sfMov.stockValueInr,
          fifoLayers: sfMov.fifoLayers,
          updatedAt: serverTimestamp()
        }, { merge: true });
        if (sfBatchRef && liveSfBatch) {
          tx.set(sfBatchRef, { qtyOnHand: sfMov.nextBatchQty, updatedAt: serverTimestamp() }, { merge: true });
        }

        // 2. Write StockFlow transaction & immutable stock_ledger
        tx.set(sfTxnRef, {
          id: issueId, idempotencyKey: issueId, docNo: issueDocNo, referenceNo: req.refNo,
          txnType: "BUILDFLOW_ISSUE", direction: "OUT", status: "POSTED", dateStr,
          warehouseId: req.warehouseId, bfProjectId: req.projectId, bfProjectName: prj?.name || req.projectCode,
          lines: [{ itemId: req.itemId, sku: req.sku, name: req.itemName, unit: req.unit, qty: Number(req.qty), unitRate: sfMov.nextAvgCost, taxableInr: sfMov.cogsInr }],
          taxableInr: sfMov.cogsInr, grandTotalInr: sfMov.cogsInr, cogsInr: sfMov.cogsInr,
          notes: `Issued to BuildFlow Project ${prj?.code || req.projectId}: ${req.purpose}`,
          actorUid: bridge?.uid || "", actorEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        tx.set(sfLedRef, {
          id: `sl_${issueId}`, txnId: issueId, docNo: issueDocNo, txnType: "BUILDFLOW_ISSUE", dateStr,
          itemId: req.itemId, sku: req.sku, itemName: req.itemName, warehouseId: req.warehouseId,
          qtyIn: 0, qtyOut: Number(req.qty), balanceAfter: sfMov.nextWhQty,
          unitCost: sfMov.nextAvgCost, valueDeltaInr: round2(-sfMov.cogsInr),
          notes: `Project ${prj?.code || req.projectId} (${req.refNo})`,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });

        // 3. Record BuildFlow material_issue, credit site_stock & immutable site_ledger, mark requisition ISSUED!
        tx.set(bfIssRef, {
          id: issueId, idempotencyKey: issueId, docNo: issueDocNo, requisitionId: req.id, refNo: req.refNo,
          projectId: req.projectId, projectCode: prj?.code || "", projectName: prj?.name || "",
          sourceModule: "STOCKFLOW_ERP", warehouseId: req.warehouseId,
          itemId: req.itemId, sku: req.sku, itemName: req.itemName, unit: req.unit, batchNo: liveSfBatch?.batchNo || "",
          qty: Number(req.qty), unitCost: sfMov.nextAvgCost, totalCostInr: sfMov.cogsInr,
          status: "ISSUED", dateStr, issuedByEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(bfSiteStockRef, {
          id: ssDocId, projectId: req.projectId, itemId: req.itemId, sku: req.sku, itemName: req.itemName, unit: req.unit,
          qtyOnSite: siteMov.nextQty, avgUnitCost: siteMov.nextAvgCost, stockValueInr: siteMov.stockValueInr, updatedAt: serverTimestamp()
        }, { merge: true });
        tx.set(bfSiteLedRef, {
          id: `bsl_${issueId}`, projectId: req.projectId, itemId: req.itemId, itemName: req.itemName,
          docNo: issueDocNo, actionType: "STOCKFLOW_ISSUE_IN", dateStr,
          qtyIn: Number(req.qty), qtyOut: 0, balanceAfter: siteMov.nextQty, unitCost: sfMov.nextAvgCost,
          valueDeltaInr: sfMov.cogsInr, notes: `Received from StockFlow ${req.warehouseId}`,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.update(reqRef, { status: "ISSUED", issueId, issueDocNo, totalCostInr: sfMov.cogsInr, issuedAt: serverTimestamp(), updatedAt: serverTimestamp() });
        return { issueDocNo, cogsInr: sfMov.cogsInr, nextWhQty: sfMov.nextWhQty };
      });

      await writeBuildAudit("STOCKFLOW_MATERIAL_ISSUED", committed.issueDocNo, `Atomically issued ${req.qty} ${req.unit} ${req.itemName} from ${req.warehouseId} (Cost ${formatInr(committed.cogsInr)}; WH rem: ${committed.nextWhQty})`);
      await loadCloudData();
      renderMaterialsTab();
      flash(`✔ Verified Cross-Module Issue ${committed.issueDocNo}: StockFlow WH deducted (${committed.nextWhQty} left) & site stock credited (${formatInr(committed.cogsInr)})!`, "ok");
    } catch (err) {
      flash("Atomic StockFlow issue blocked: " + (err.message || err.code), "error");
    }
  });
}

// Controlled Reversal of a StockFlow Material Issue (restores StockFlow WH & deducts site stock — zero deletion!)
async function reverseStockFlowIssue(btn, issueId) {
  if (!can("reverseAdjust")) { flash("Manager/Owner role required to reverse material issues.", "error"); return; }
  const iss = materialIssues.find((x) => x.id === issueId);
  if (!iss || iss.status === "REVERSED") return;
  const reason = window.prompt(`Reason to REVERSE issue ${iss.docNo} (returns ${iss.qty} ${iss.unit} to StockFlow ${iss.warehouseId}):`);
  if (!reason || !reason.trim()) return;

  await withBfButton(btn, "Reversing...", async () => {
    try {
      const revId = `rev_${issueId}`;
      const sfItemRef = doc(db, "sf_orgs", orgId, "items", iss.itemId);
      const sfTxnRef = doc(db, "sf_orgs", orgId, "transactions", issueId);
      const sfBatRef = iss.batchNo ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(iss.itemId, iss.warehouseId, iss.batchNo)) : null;
      const bfIssRef = doc(db, "bf_orgs", orgId, "material_issues", issueId);
      const ssRef = doc(db, "bf_orgs", orgId, "site_stock", buildSiteStockDocId(iss.projectId, iss.itemId));

      await runTransaction(db, async (tx) => {
        const [iSnap, sfSnap, ssSnap, sfTxnSnap, sfBatSnap] = await Promise.all([
          tx.get(bfIssRef),
          tx.get(sfItemRef),
          tx.get(ssRef),
          tx.get(sfTxnRef),
          sfBatRef ? tx.get(sfBatRef) : Promise.resolve(null)
        ]);
        if (!iSnap.exists() || iSnap.data().status === "REVERSED") throw new Error("Issue already reversed.");
        if (!sfSnap.exists()) throw new Error("StockFlow item missing.");
        const liveSs = ssSnap.exists() ? ssSnap.data() : { qtyOnSite: 0, avgUnitCost: iss.unitCost };
        const siteMov = applySiteStockMovement({ currentQty: liveSs.qtyOnSite || 0, avgUnitCost: liveSs.avgUnitCost || iss.unitCost, direction: "OUT", qty: Number(iss.qty) });
        if (!siteMov.ok) throw new Error("Cannot reverse: material has already been consumed at site (" + siteMov.error + ").");

        const liveSfBat = sfBatSnap && sfBatSnap.exists() ? { id: sfBatSnap.id, ...sfBatSnap.data() } : null;
        const sfMov = applyStockMovementToItem({
          item: { id: sfSnap.id, ...sfSnap.data() },
          warehouseId: iss.warehouseId,
          txnType: "REVERSAL",
          qty: Number(iss.qty),
          unitCost: Number(iss.unitCost || 0),
          batch: liveSfBat,
          batchNo: iss.batchNo || "",
          directionOverride: "IN"
        });
        if (!sfMov.ok) throw new Error(sfMov.error);

        const dateStr = todayIsoIst();
        tx.update(bfIssRef, { status: "REVERSED", reverseReason: reason.trim(), updatedAt: serverTimestamp() });
        if (sfTxnSnap.exists()) {
          tx.update(sfTxnRef, { status: "REVERSED", reverseReason: reason.trim(), updatedAt: serverTimestamp() });
        }
        if (sfBatRef && liveSfBat) {
          tx.set(sfBatRef, { qtyOnHand: sfMov.nextBatchQty, updatedAt: serverTimestamp() }, { merge: true });
        }
        tx.set(sfItemRef, { warehouseStock: sfMov.warehouseStock, totalStockQty: sfMov.nextTotalQty, avgUnitCost: sfMov.nextAvgCost, stockValueInr: sfMov.stockValueInr, fifoLayers: sfMov.fifoLayers, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${revId}`), {
          id: `sl_${revId}`, txnId: revId, docNo: `REV-${iss.docNo}`, txnType: "REVERSAL", dateStr,
          itemId: iss.itemId, sku: iss.sku, itemName: iss.itemName, warehouseId: iss.warehouseId,
          qtyIn: Number(iss.qty), qtyOut: 0, balanceAfter: sfMov.nextWhQty, unitCost: iss.unitCost,
          valueDeltaInr: iss.totalCostInr, notes: `Returned from BuildFlow: ${reason.trim()}`, actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(ssRef, { qtyOnSite: siteMov.nextQty, stockValueInr: siteMov.stockValueInr, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(doc(db, "bf_orgs", orgId, "site_ledger", `bsl_${revId}`), {
          id: `bsl_${revId}`, projectId: iss.projectId, itemId: iss.itemId, itemName: iss.itemName,
          docNo: `REV-${iss.docNo}`, actionType: "ISSUE_REVERSAL_OUT", dateStr,
          qtyIn: 0, qtyOut: Number(iss.qty), balanceAfter: siteMov.nextQty, unitCost: iss.unitCost,
          valueDeltaInr: round2(-iss.totalCostInr), notes: reason.trim(), actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      });

      await writeBuildAudit("MATERIAL_ISSUE_REVERSED", iss.docNo, `Reversed ${iss.docNo} -> returned ${iss.qty} ${iss.unit} to StockFlow ${iss.warehouseId}`);
      await loadCloudData();
      renderMaterialsTab();
      flash(`✔ Reversed ${iss.docNo}: StockFlow warehouse restored & project material cost credited!`, "ok");
    } catch (err) {
      flash("Reversal blocked: " + (err.message || err.code), "error");
    }
  });
}

// Daily Site Material Consumption / Direct Site Receipt
$("bf-form-site-mov")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("receiveConsumeSite") || !selectedProjectId) { flash("Select a project first.", "warn"); return; }
  const mode = $("bf-sm-type").value;
  const refNo = normalizeCode($("bf-sm-ref").value);
  const itemId = $("bf-sm-item").value;
  if (!itemId) { flash("Select a material first (issue from StockFlow or seed sample data).", "warn"); return; }
  const qty = Number($("bf-sm-qty").value || 0);
  const note = $("bf-sm-note").value.trim();
  const unitRate = Number($("bf-sm-rate")?.value || 0);
  const sfIt = sfItems.find((x) => x.id === itemId);
  const existingSs = siteStocks.find((x) => x.projectId === selectedProjectId && x.itemId === itemId);
  const itemName = existingSs?.itemName || sfIt?.name || itemId;
  const unit = existingSs?.unit || sfIt?.unit || "Pcs";

  await withBfButton($("bf-btn-post-site-mov"), "Recording...", async () => {
    const ledId = buildDeterministicKey("bsl", `${selectedProjectId}_${mode}_${refNo}`);
    const ssDocId = buildSiteStockDocId(selectedProjectId, itemId);
    const ssRef = doc(db, "bf_orgs", orgId, "site_stock", ssDocId);
    const ledRef = doc(db, "bf_orgs", orgId, "site_ledger", ledId);
    try {
      await runTransaction(db, async (tx) => {
        const [exLed, ssSnap] = await Promise.all([tx.get(ledRef), tx.get(ssRef)]);
        if (exLed.exists()) throw new Error(`Duplicate site slip "${refNo}" already recorded!`);
        const cur = ssSnap.exists() ? ssSnap.data() : { qtyOnSite: 0, avgUnitCost: unitRate || sfIt?.avgUnitCost || 0 };
        const dir = mode === "DIRECT_RECEIPT" ? "IN" : "OUT";
        const mov = applySiteStockMovement({ currentQty: cur.qtyOnSite || 0, avgUnitCost: cur.avgUnitCost || unitRate, direction: dir, qty, unitCost: unitRate });
        if (!mov.ok) throw new Error(mov.error);

        const dateStr = todayIsoIst();
        tx.set(ssRef, { id: ssDocId, projectId: selectedProjectId, itemId, itemName, unit, qtyOnSite: mov.nextQty, avgUnitCost: mov.nextAvgCost, stockValueInr: mov.stockValueInr, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(ledRef, {
          id: ledId, projectId: selectedProjectId, itemId, itemName, docNo: refNo, actionType: mode, dateStr,
          qtyIn: dir === "IN" ? qty : 0, qtyOut: dir === "OUT" ? qty : 0, balanceAfter: mov.nextQty,
          unitCost: mov.nextAvgCost, valueDeltaInr: mov.valueDeltaInr, notes: note,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        if (mode === "DIRECT_RECEIPT") {
          const issId = buildDeterministicKey("dir", `${selectedProjectId}_${refNo}`);
          tx.set(doc(db, "bf_orgs", orgId, "material_issues", issId), {
            id: issId, idempotencyKey: issId, docNo: refNo, projectId: selectedProjectId, sourceModule: "DIRECT_SITE_RECEIPT",
            itemId, itemName, unit, qty, unitCost: mov.nextAvgCost, totalCostInr: round2(qty * mov.nextAvgCost),
            status: "ISSUED", dateStr, notes: note, createdAtMs: Date.now(), createdAt: serverTimestamp()
          });
        }
      });
      await writeBuildAudit(`SITE_${mode}`, refNo, `${mode}: ${itemName} × ${qty} ${unit} (${note})`);
      e.target.reset();
      await loadCloudData();
      renderMaterialsTab();
      flash(`✔ Verified ${mode === "DIRECT_RECEIPT" ? "Direct Site Receipt" : "Site Consumption"} (${refNo}) posted!`, "ok");
    } catch (err) {
      flash("Site movement blocked: " + (err.message || err.code), "error");
    }
  });
});

// Site Stock Ledger Accuracy Check & Physical Reconciliation
$("bf-btn-verify-site-ledger")?.addEventListener("click", () => {
  const pSite = siteStocks.filter((s) => s.projectId === selectedProjectId);
  const pLed = siteLedger.filter((l) => l.projectId === selectedProjectId);
  const res = verifySiteStockIntegrity(pSite, pLed);
  $("bf-site-ledger-check").innerHTML = res.reconciled
    ? `<div class="bf-alert bf-alert-ok" style="margin:0;">✔ 100% SITE LEDGER VERIFIED: All ${pSite.length} on-site material balances match ${pLed.length} immutable site_ledger entries with 0.00 variance!</div>`
    : `<div class="bf-alert bf-alert-error" style="margin:0;">⚠ Found ${res.discrepancyCount} site stock discrepancy(ies).</div>`;
});

$("bf-form-site-recon")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("reconcileSiteStock") || !selectedProjectId) { flash("Manager/Owner role required for site stock reconciliation.", "error"); return; }
  const itemId = $("bf-srec-item").value;
  if (!itemId) { flash("Select a site material to reconcile.", "warn"); return; }
  const counted = Number($("bf-srec-counted").value);
  const reason = $("bf-srec-reason").value.trim();
  const ss = siteStocks.find((x) => x.projectId === selectedProjectId && x.itemId === itemId);
  const book = Number(ss?.qtyOnSite || 0);
  const diff = round4(counted - book);
  if (diff === 0) { flash(`✔ Zero variance — physical count (${counted}) matches site balance!`, "ok"); return; }

  await withBfButton($("bf-btn-post-site-recon"), "Reconciling...", async () => {
    const ssDocId = buildSiteStockDocId(selectedProjectId, itemId);
    const ledId = `bsl_rec_${Date.now().toString(36)}`;
    const unitCost = Number(ss?.avgUnitCost || 0);
    const batch = writeBatch(db);
    batch.set(doc(db, "bf_orgs", orgId, "site_stock", ssDocId), {
      id: ssDocId, projectId: selectedProjectId, itemId, itemName: ss?.itemName || itemId, unit: ss?.unit || "Pcs",
      qtyOnSite: counted, avgUnitCost: unitCost, stockValueInr: round2(counted * unitCost), updatedAt: serverTimestamp()
    }, { merge: true });
    batch.set(doc(db, "bf_orgs", orgId, "site_ledger", ledId), {
      id: ledId, projectId: selectedProjectId, itemId, itemName: ss?.itemName || itemId, docNo: `SREC-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      actionType: "SITE_RECON_ADJUSTMENT", dateStr: todayIsoIst(),
      qtyIn: diff > 0 ? diff : 0, qtyOut: diff < 0 ? Math.abs(diff) : 0, balanceAfter: counted,
      unitCost, valueDeltaInr: round2(diff * unitCost), notes: `Site Recon (${book} -> ${counted}): ${reason}`,
      actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
    await batch.commit();
    await writeBuildAudit("SITE_STOCK_RECONCILED", ssDocId, `Variance ${diff > 0 ? "+" : ""}${diff} (${book} -> ${counted}) | ${reason}`);
    await loadCloudData();
    renderMaterialsTab();
    flash(`✔ Site stock reconciled (${book} → ${counted}, audited variance ${diff > 0 ? "+" : ""}${diff})!`, "ok");
  });
});

// ===== TAB 4: CONTRACTORS & LABOUR ATTENDANCE / WAGES =====
function updateLabourPreview() {
  const box = $("bf-lab-preview");
  if (!box) return;
  const sheet = computeLabourWageSheet([{
    workerCount: $("bf-lab-count")?.value || 0,
    attendance: $("bf-lab-att")?.value || "PRESENT",
    dailyRateInr: $("bf-lab-rate")?.value || 0,
    otHours: $("bf-lab-ot")?.value || 0
  }]);
  box.innerHTML = `Man-Days: <strong>${sheet.totalManDays}</strong> · OT Hrs: <strong>${sheet.totalOtHours}</strong> · <strong>Total Payable Wage: ${formatInr(sheet.totalWageInr)}</strong>`;
}
["bf-lab-count", "bf-lab-att", "bf-lab-rate", "bf-lab-ot"].forEach((id) => {
  $(id)?.addEventListener("input", updateLabourPreview);
  $(id)?.addEventListener("change", updateLabourPreview);
});

function renderLabourTab() {
  updateLabourPreview();
  $("bf-contractors-list").innerHTML = contractors.length
    ? contractors.map((c) => {
        const due = Math.max(0, round2(Number(c.totalBilledInr || 0) - Number(c.totalPaidInr || 0)));
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(c.name)}</strong> <span class="badge b-info">${escapeHtml(c.trade || "Subcontractor")}</span>
              <div class="small-muted">TDS ${Number(c.tdsPct || 2)}% · Retention ${Number(c.retentionPct || 5)}% ${c.gstin ? `· GSTIN: <code>${escapeHtml(c.gstin)}</code>` : ""}</div>
            </div>
            <div style="text-align:right;font-size:12px;">
              <div>Net Payable: <strong style="color:${due > 0 ? "#dc2626" : "#059669"};">${formatInr(due)}</strong></div>
              <div class="small-muted">Retention Held: ${formatInr(c.retentionHeldInr || 0)}</div>
            </div>
          </div>`;
      }).join("")
    : '<p class="small-muted">No contractors added yet.</p>';

  const pLab = labourLogs.filter((l) => l.projectId === selectedProjectId);
  $("bf-labour-list").innerHTML = pLab.length
    ? pLab.slice(0, 30).map((l) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(l.dateStr)} · ${escapeHtml(l.trade)} (${Number(l.workerCount)} × ${escapeHtml(l.attendance)})</strong>
            <div class="small-muted">Man-Days: ${l.manDays} · OT: ${l.otHours}h ${l.gangNote ? `· ${escapeHtml(l.gangNote)}` : ""}</div>
          </div>
          <strong>${formatInr(l.totalWageInr || 0)}</strong>
        </div>`).join("")
    : '<p class="small-muted">No daily labour attendance recorded for this project yet.</p>';
}

$("bf-form-contractor")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageContractors")) { flash("Permission denied.", "error"); return; }
  const name = $("bf-con-name").value.trim();
  const gstin = $("bf-con-gstin").value.trim().toUpperCase();
  const gm = parseGstinMetadata(gstin);
  if (!gm.empty && !gm.valid) { flash("Invalid 15-character Contractor GSTIN.", "error"); return; }

  await withBfButton($("bf-btn-save-contractor"), "Saving...", async () => {
    const id = buildDeterministicKey("con", name);
    const prev = contractors.find((x) => x.id === id);
    await setDoc(doc(db, "bf_orgs", orgId, "contractors", id), {
      id, name, trade: $("bf-con-trade").value.trim(), phone: $("bf-con-phone").value.trim(),
      gstin, tdsPct: Number($("bf-con-tds").value || 2), retentionPct: Number($("bf-con-ret").value || 5),
      totalBilledInr: prev?.totalBilledInr || 0, totalPaidInr: prev?.totalPaidInr || 0, retentionHeldInr: prev?.retentionHeldInr || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeBuildAudit("CONTRACTOR_SAVED", id, `Saved contractor ${name}`);
    e.target.reset();
    await loadCloudData();
    renderLabourTab();
    flash(`✔ Saved Contractor "${name}"!`, "ok");
  });
});

$("bf-form-labour")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("logAttendance") || !selectedProjectId) { flash("Select a project first.", "warn"); return; }
  const dateStr = $("bf-lab-date").value || todayIsoIst();
  const trade = $("bf-lab-trade").value;
  const sheet = computeLabourWageSheet([{
    workerCount: $("bf-lab-count").value,
    attendance: $("bf-lab-att").value,
    dailyRateInr: $("bf-lab-rate").value,
    otHours: $("bf-lab-ot").value
  }]);
  const line = sheet.entries[0];

  await withBfButton($("bf-btn-post-labour"), "Posting...", async () => {
    const id = makeId("lab");
    await setDoc(doc(db, "bf_orgs", orgId, "labour_logs", id), {
      id, projectId: selectedProjectId, dateStr, trade,
      workerCount: line.workerCount, attendance: line.attendance, dailyRateInr: line.dailyRateInr,
      otHours: line.otHours, manDays: line.manDays, totalWageInr: line.lineWageInr,
      gangNote: $("bf-lab-gang").value.trim(), status: "POSTED",
      loggedByEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
    await writeBuildAudit("LABOUR_WAGE_POSTED", id, `${dateStr} ${trade} (${line.manDays} man-days) = ${formatInr(line.lineWageInr)}`);
    await loadCloudData();
    renderLabourTab();
    flash(`✔ Recorded Labour Wages (${formatInr(line.lineWageInr)}) to Project Labour Cost!`, "ok");
  });
});

// ===== TAB 5: EXPENSES, RA BILLS & PAYMENTS =====
function updateRaPreview() {
  const box = $("bf-ra-preview");
  if (!box) return;
  const calc = computeContractorRaBill({
    workValueInr: $("bf-ra-val")?.value || 0,
    gstRate: $("bf-ra-gst")?.value || 18,
    retentionPct: $("bf-ra-ret")?.value || 5,
    tdsPct: $("bf-ra-tds")?.value || 2
  });
  if (!calc.valid) { box.textContent = calc.error; return; }
  box.innerHTML = `Gross: <strong>${formatInr(calc.workValueInr)}</strong> + GST (${calc.gstRate}%): <strong>${formatInr(calc.gstAmtInr)}</strong> − Retention (${calc.retentionPct}%): <strong>${formatInr(calc.retentionInr)}</strong> − TDS (${calc.tdsPct}%): <strong>${formatInr(calc.tdsInr)}</strong> = <strong style="color:#059669;">Net Payable: ${formatInr(calc.netPayableInr)}</strong>`;
}
["bf-ra-val", "bf-ra-gst", "bf-ra-ret", "bf-ra-tds"].forEach((id) => $(id)?.addEventListener("input", updateRaPreview));

function renderFinanceTab() {
  updateRaPreview();
  const pRa = raBills.filter((r) => r.projectId === selectedProjectId).map((r) => ({ ...r, _kind: "RA_BILL" }));
  const pExp = expenses.filter((e) => e.projectId === selectedProjectId).map((e) => ({ ...e, _kind: "EXPENSE" }));
  const pPay = paymentLedger.filter((p) => p.projectId === selectedProjectId).map((p) => ({ ...p, _kind: "PAYMENT" }));
  const all = [...pRa, ...pExp, ...pPay].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  $("bf-finance-list").innerHTML = all.length
    ? all.slice(0, 60).map((x) => {
        if (x._kind === "RA_BILL") {
          return `<div class="row-card"><div><strong>📑 ${escapeHtml(x.raNo)} · ${escapeHtml(x.contractorName)}</strong> <span class="badge b-info">RA BILL</span><div class="small-muted">${escapeHtml(x.dateStr)} · Work: ${formatInr(x.workValueInr)} + GST ${formatInr(x.gstAmtInr)} − Ret ${formatInr(x.retentionInr)} − TDS ${formatInr(x.tdsInr)}</div></div><strong>Net: ${formatInr(x.netPayableInr)}</strong></div>`;
        }
        if (x._kind === "PAYMENT") {
          return `<div class="row-card"><div><strong>🏦 Payment to ${escapeHtml(x.contractorName)}</strong> <span class="badge b-ok">${escapeHtml(x.paymentMode)}</span><div class="small-muted">${escapeHtml(x.dateStr)} · UTR: <code>${escapeHtml(x.utr)}</code></div></div><strong style="color:#059669;">${formatInr(x.amountInr)}</strong></div>`;
        }
        return `<div class="row-card"><div><strong>💸 ${escapeHtml(x.refNo)} · ${escapeHtml(x.head)}</strong> <span class="badge b-warn">EXPENSE</span><div class="small-muted">${escapeHtml(x.dateStr)} · ${escapeHtml(x.note)} (${escapeHtml(x.payMode)})</div></div><strong>${formatInr(x.amountInr)}</strong></div>`;
      }).join("")
    : '<p class="small-muted">No RA bills, expenses, or contractor payments posted for this project yet.</p>';
}

$("bf-form-ra")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("postExpensesRa") || !selectedProjectId) { flash("Permission denied or no project selected.", "error"); return; }
  const conId = $("bf-ra-contractor").value;
  const con = contractors.find((c) => c.id === conId);
  if (!con) { flash("Select a contractor first.", "warn"); return; }
  const raNo = normalizeCode($("bf-ra-no").value);
  const calc = computeContractorRaBill({ workValueInr: $("bf-ra-val").value, gstRate: $("bf-ra-gst").value, retentionPct: $("bf-ra-ret").value, tdsPct: $("bf-ra-tds").value });
  if (!calc.valid) { flash(calc.error, "error"); return; }

  await withBfButton($("bf-btn-post-ra"), "Posting RA...", async () => {
    const id = buildDeterministicKey("ra", `${selectedProjectId}_${con.id}_${raNo}`);
    const raRef = doc(db, "bf_orgs", orgId, "ra_bills", id);
    const conRef = doc(db, "bf_orgs", orgId, "contractors", con.id);
    try {
      await runTransaction(db, async (tx) => {
        const [ex, cSnap] = await Promise.all([tx.get(raRef), tx.get(conRef)]);
        if (ex.exists()) throw new Error(`Duplicate RA Bill "${raNo}" already posted for ${con.name}!`);
        const cd = cSnap.exists() ? cSnap.data() : {};
        tx.set(raRef, {
          id, projectId: selectedProjectId, raNo, contractorId: con.id, contractorName: con.name,
          ...calc, status: "POSTED", dateStr: todayIsoIst(), postedByEmail: bridge?.email || "",
          createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(conRef, {
          totalBilledInr: round2(Number(cd.totalBilledInr || 0) + calc.netPayableInr),
          retentionHeldInr: round2(Number(cd.retentionHeldInr || 0) + calc.retentionInr),
          updatedAt: serverTimestamp()
        }, { merge: true });
      });
      await writeBuildAudit("RA_BILL_POSTED", raNo, `${con.name}: Work ${formatInr(calc.workValueInr)}, Net Payable ${formatInr(calc.netPayableInr)}, Retention ${formatInr(calc.retentionInr)}`);
      e.target.reset();
      await loadCloudData();
      renderFinanceTab();
      flash(`✔ Verified RA Bill ${raNo} posted (Net Payable ${formatInr(calc.netPayableInr)})!`, "ok");
    } catch (err) {
      flash("RA Bill blocked: " + (err.message || err.code), "error");
    }
  });
});

$("bf-form-exp")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("postExpensesRa") || !selectedProjectId) { flash("Permission denied.", "error"); return; }
  const refNo = normalizeCode($("bf-exp-ref").value);
  await withBfButton($("bf-btn-post-exp"), "Recording...", async () => {
    const id = buildDeterministicKey("exp", `${selectedProjectId}_${refNo}`);
    const ref = doc(db, "bf_orgs", orgId, "expenses", id);
    if ((await getDoc(ref)).exists()) { flash(`Duplicate expense voucher "${refNo}" already exists!`, "error"); return; }
    const amt = Math.max(1, round2($("bf-exp-amt").value));
    await setDoc(ref, {
      id, projectId: selectedProjectId, refNo, head: $("bf-exp-head").value, amountInr: amt,
      payMode: $("bf-exp-mode").value, note: $("bf-exp-note").value.trim(), status: "POSTED",
      dateStr: todayIsoIst(), postedByEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
    await writeBuildAudit("EXPENSE_POSTED", refNo, `${$("bf-exp-head").value}: ${formatInr(amt)} (${$("bf-exp-note").value.trim()})`);
    e.target.reset();
    await loadCloudData();
    renderFinanceTab();
    flash(`✔ Recorded Site Expense ${refNo} (${formatInr(amt)})!`, "ok");
  });
});

$("bf-form-pay")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("postPayments") || !selectedProjectId) { flash("Permission denied.", "error"); return; }
  const conId = $("bf-pay-con").value;
  const con = contractors.find((c) => c.id === conId);
  const amt = Math.round(Number($("bf-pay-amt").value || 0));
  const utr = normalizeCode($("bf-pay-utr").value);
  if (!con || amt <= 0 || utr.length < 3) { flash("Select contractor, amount > ₹0 & unique UTR.", "error"); return; }

  await withBfButton($("bf-btn-post-pay"), "Recording...", async () => {
    const payId = buildDeterministicKey("pay", utr);
    const payRef = doc(db, "bf_orgs", orgId, "payment_ledger", payId);
    const conRef = doc(db, "bf_orgs", orgId, "contractors", con.id);
    try {
      await runTransaction(db, async (tx) => {
        const [exPay, cSnap] = await Promise.all([tx.get(payRef), tx.get(conRef)]);
        if (exPay.exists()) throw new Error(`Duplicate payment UTR "${utr}" already recorded!`);
        const cd = cSnap.exists() ? cSnap.data() : {};
        tx.set(payRef, {
          id: payId, projectId: selectedProjectId, contractorId: con.id, contractorName: con.name,
          amountInr: amt, paymentMode: $("bf-pay-mode").value, utr, dateStr: todayIsoIst(),
          actorUid: bridge?.uid || "", actorEmail: bridge?.email || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
        tx.set(conRef, { totalPaidInr: round2(Number(cd.totalPaidInr || 0) + amt), updatedAt: serverTimestamp() }, { merge: true });
      });
      await writeBuildAudit("CONTRACTOR_PAYMENT_POSTED", utr, `Paid ${formatInr(amt)} to ${con.name} via ${$("bf-pay-mode").value}`);
      e.target.reset();
      await loadCloudData();
      renderFinanceTab();
      flash(`✔ Verified Contractor Payment of ${formatInr(amt)} (UTR ${utr}) recorded!`, "ok");
    } catch (err) {
      flash("Payment blocked: " + (err.message || err.code), "error");
    }
  });
});

// ===== TAB 6: BUDGET VS ACTUAL (BVA) & PROFITABILITY =====
function renderBvaTab() {
  const sel = getSelectedProject();
  if (!sel) {
    $("bf-bva-kpis").innerHTML = "";
    $("bf-bva-heads").innerHTML = '<p class="small-muted">Create or select a project to view Budget vs Actual analysis.</p>';
    $("bf-portfolio-table").innerHTML = "";
    return;
  }

  const bva = computeProjectBvaAndProfitability({ project: sel, boqItems, materialIssues, labourLogs, expenses, raBills });
  $("bf-bva-kpis").innerHTML = `
    <div class="kpi-box accent"><strong>${bva.completionPct}%</strong><span>Work Completion</span></div>
    <div class="kpi-box"><strong>${formatInr(bva.contractValueInr)}</strong><span>Contract Value</span></div>
    <div class="kpi-box"><strong>${formatInr(bva.totalBudgetInr)}</strong><span>Total Budget</span></div>
    <div class="kpi-box"><strong>${formatInr(bva.totalActualCostInr)}</strong><span>Actual Cost (${bva.budgetUtilPct}%)</span></div>
    <div class="kpi-box"><strong>${formatInr(bva.budgetVarianceInr)}</strong><span>${bva.budgetVarianceInr >= 0 ? "Budget Remaining" : "Budget Overrun"}</span></div>
    <div class="kpi-box"><strong>${formatInr(bva.projectedFinalProfitInr)}</strong><span>Est. Profit (${bva.projectedMarginPct}%)</span></div>
  `;

  $("bf-bva-heads").innerHTML = bva.heads.map((h) => {
    const cls = h.overBudget ? "over" : h.utilPct >= 85 ? "warn" : "";
    return `
      <div class="row-card" style="flex-direction:column;align-items:stretch;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong>${escapeHtml(h.head)}</strong>
          <span>Budget: <strong>${formatInr(h.budget)}</strong> · Actual: <strong style="color:${h.overBudget ? "#dc2626" : "#059669"};">${formatInr(h.actual)}</strong> (${h.utilPct}%) · Variance: <strong>${h.variance >= 0 ? "+" : ""}${formatInr(h.variance)}</strong></span>
        </div>
        <div class="prog-wrap"><div class="prog-fill ${cls}" style="width:${Math.min(100, h.utilPct)}%;"></div></div>
      </div>`;
  }).join("");

  const allBva = projects.map((p) => computeProjectBvaAndProfitability({ project: p, boqItems, materialIssues, labourLogs, expenses, raBills }));
  $("bf-portfolio-table").innerHTML = `<table class="bf-table"><thead><tr><th>Project</th><th class="num">Completion</th><th class="num">Contract</th><th class="num">Budget</th><th class="num">Actual</th><th class="num">Variance</th><th class="num">Est. Profit</th></tr></thead><tbody>${allBva
    .map((x) => `<tr><td><strong>${escapeHtml(x.code)}</strong> · ${escapeHtml(x.name)}</td><td class="num">${x.completionPct}%</td><td class="num">${formatInr(x.contractValueInr)}</td><td class="num">${formatInr(x.totalBudgetInr)}</td><td class="num" style="color:${x.isOverBudget ? "#dc2626" : "#0f172a"};font-weight:700;">${formatInr(x.totalActualCostInr)}</td><td class="num">${formatInr(x.budgetVarianceInr)}</td><td class="num"><strong>${formatInr(x.projectedFinalProfitInr)} (${x.projectedMarginPct}%)</strong></td></tr>`)
    .join("")}</tbody></table>`;
}

$("bf-btn-export-bva")?.addEventListener("click", () => {
  const allBva = projects.map((p) => computeProjectBvaAndProfitability({ project: p, boqItems, materialIssues, labourLogs, expenses, raBills }));
  const rows = [
    ["ProjectCode", "ProjectName", "Status", "CompletionPct", "ContractINR", "TotalBudgetINR", "TotalActualINR", "BudgetUtilPct", "VarianceINR", "EarnedRevenueINR", "ProjectedProfitINR", "ProjectedMarginPct"].join(","),
    ...allBva.map((x) => [x.code, x.name, x.status, x.completionPct, x.contractValueInr, x.totalBudgetInr, x.totalActualCostInr, x.budgetUtilPct, x.budgetVarianceInr, x.earnedRevenueInr, x.projectedFinalProfitInr, x.projectedMarginPct].map(escCsv).join(","))
  ];
  downloadFile(`buildflow-bva-profitability-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported BVA & Profitability CSV for ${allBva.length} project(s).`, "ok");
});
$("bf-btn-print-bva")?.addEventListener("click", () => window.print());

// ===== TAB 7: BACKUP & IMMUTABLE MCA AUDIT =====
function renderAuditTab() {
  $("bf-audit-list").innerHTML = auditLogs.length
    ? auditLogs.slice(0, 60).map((a) => `
        <div class="row-card" style="padding:9px 12px;">
          <div>
            <strong>${escapeHtml(a.action)}</strong> <span class="small-muted">(${escapeHtml(a.target || "")})</span>
            <div class="small-muted">${escapeHtml(a.summary || "")}</div>
            <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(a.actorEmail || a.actorUid)} (${escapeHtml(a.actorRole || "")})</div>
          </div>
          <span class="small-muted">${escapeHtml(formatTimestamp(a.createdAt || a.createdAtMs))}</span>
        </div>`).join("")
    : '<p class="small-muted">No immutable audit logs recorded yet.</p>';
}

$("bf-btn-backup-json")?.addEventListener("click", () => {
  const payload = {
    schema: "BUILDFLOW_FULL_BACKUP_V27",
    version: FLOWVERSE_VERSION,
    exportedAtUtc: new Date().toISOString(),
    orgId,
    projects, boqItems, workOrders, requisitions, materialIssues, siteStocks, siteLedger, contractors, labourLogs, expenses, raBills, paymentLedger, auditLogs
  };
  downloadFile(`buildflow-backup-${todayIsoIst()}.json`, JSON.stringify(payload, null, 2), "application/json");
  flash("✔ Downloaded complete BuildFlow-ERP Backup (JSON)!", "ok");
});

$("bf-btn-export-audit")?.addEventListener("click", () => {
  const rows = [
    ["Timestamp", "Action", "Target", "Summary", "ActorEmail", "Role"].join(","),
    ...auditLogs.map((a) => [formatTimestamp(a.createdAt || a.createdAtMs), a.action, a.target, a.summary, a.actorEmail, a.actorRole].map(escCsv).join(","))
  ];
  downloadFile(`buildflow-mca-audit-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${auditLogs.length} immutable BuildFlow audit entries.`, "ok");
});

$("bf-btn-refresh")?.addEventListener("click", (ev) =>
  withBfButton(ev.currentTarget, "Refreshing...", async () => {
    const res = await loadCloudData();
    renderActiveTab();
    flash(res.ok ? "✔ Refreshed live Projects, BOQ, Site Stock & StockFlow inventory!" : `Refresh warning: ${res.error}`, res.ok ? "ok" : "warn");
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

  applyRoleControls();
  const res = await loadCloudData();
  hide("bf-loading");
  show("bf-app");
  if (!res.ok) flash("Cloud load note: " + res.error, "warn");
  switchTab("projects");
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}

$("bf-btn-sync-hub")?.addEventListener("click", (ev) =>
  withBfButton(ev.currentTarget, "Syncing Hub...", async () => {
    if (isReadOnly) {
      flash("Permission denied: cannot sync Shared Hub Masters in read-only mode.", "error");
      return;
    }
    const m = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { parties: [] };
    const batch = writeBatch(db);
    let cnt = 0;
    let skipped = 0;
    for (const p of m.parties || []) {
      const cid = buildDeterministicKey("con", p.name);
      const cRef = doc(db, "bf_orgs", orgId, "contractors", cid);
      const cSnap = await getDoc(cRef);
      if (cSnap.exists()) { skipped += 1; continue; }
      batch.set(cRef, {
        id: cid, name: p.name, trade: p.partyType || "Supplier / Contractor", phone: p.phone || "",
        gstin: p.gstin || "", tdsPct: 2, retentionPct: 5, updatedAt: serverTimestamp()
      });
      cnt += 1;
    }
    if (cnt > 0) await batch.commit();
    await loadCloudData();
    renderActiveTab();
    flash(
      cnt > 0
        ? `✔ Added ${cnt} new Contractor/Vendor record(s) from FlowVerse-ERP Shared Hub Masters (${skipped} existing preserved safely)!`
        : `Hub Masters checked — ${skipped} existing record(s) preserved (no overwrites).`,
      "ok"
    );
  })
);
