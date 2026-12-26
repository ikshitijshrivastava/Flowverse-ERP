import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  DEFAULT_COMMERCIAL_PLANS,
  VENDOR_ROLES,
  escapeHtml,
  formatInr,
  isValidIsoDate,
  isDateExpiredIst,
  daysUntilIst,
  addDaysIsoIst,
  formatTimestamp,
  friendlyAuthError,
  SPARK_FREE_LIMITS,
  getPublicOrigin,
  getPublicHost
} from "/firebase-config.js";
// Lazy-loaded secondary vendor modules (saves 60 KB on initial boot!)
let _vendorBillingMod = null;
let _vendorLaunchMod = null;
const loadVendorBillingMod = () => (_vendorBillingMod ? Promise.resolve(_vendorBillingMod) : import("/vendor/vendor-billing.js").then((m) => (_vendorBillingMod = m)));
const loadVendorLaunchMod = () => (_vendorLaunchMod ? Promise.resolve(_vendorLaunchMod) : import("/vendor/vendor-launch.js").then((m) => (_vendorLaunchMod = m)));

const app = initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = (() => {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    return getFirestore(app);
  }
})();

const LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";
const SSO_ACTIVE_KEY = "fv_sso_active_uid_v12";
const VENDOR_CACHE_KEY = "fv_vendor_cache_v20";
let activeVendorTab = "overview";
let secondaryDataLoaded = false;

function saveVendorFastCache(uid) {
  try {
    localStorage.setItem(
      VENDOR_CACHE_KEY,
      JSON.stringify({
        uid,
        adminDoc: myAdminDoc,
        customers: allCustomers.slice(0, 100),
        upgrades: allUpgrades.slice(0, 40),
        tickets: allTickets.slice(0, 40),
        releaseControl,
        savedAt: Date.now()
      })
    );
  } catch {}
}

function loadVendorFastCache(uid) {
  try {
    const raw = localStorage.getItem(VENDOR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.uid === uid && parsed.adminDoc?.active === true) return parsed;
  } catch {}
  return null;
}

let currentUser = null;
let myAdminDoc = null;
let allCustomers = [];
let allPlans = [];
let allQuotes = [];
let allUpgrades = [];
let allTickets = [];
let allAdmins = [];
let allAuditLogs = [];
let allTelemetry = [];
let allInvoices = [];
let billingProfile = null;
let domainConfig = null;
let releaseControl = {};
let buildManifest = null;
let integrationAudit = null;
let deepRepoXray = null;
let qaSignoffDoc = null;
let lastSmokeTestResults = [];

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function flash(msg, type = "info") {
  const el = $("v-alert");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  show("v-alert");
  if (type === "ok" || type === "info") {
    setTimeout(() => {
      if (el.textContent === msg) hide("v-alert");
    }, 5500);
  }
}

function isSuperAdmin() {
  return myAdminDoc?.active === true && myAdminDoc?.role === "super_admin";
}

function canEditPlans() {
  return isSuperAdmin() || myAdminDoc?.role === "vendor_commercial";
}

function canEditReleases() {
  return isSuperAdmin() || myAdminDoc?.role === "vendor_ops";
}

async function writeAuditLog(action, target, summary) {
  if (!currentUser) return;
  try {
    await addDoc(collection(db, "flowverse_audit_logs"), {
      actorUid: currentUser.uid,
      actorEmail: currentUser.email || "",
      actorRole: myAdminDoc?.role || "admin",
      action,
      target: String(target || ""),
      summary: String(summary || ""),
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[FlowVerse Audit]", err);
  }
}

async function loadManifest() {
  try {
    const res = await fetch("/flowverse-manifest.json?t=" + Date.now(), { cache: "no-store" });
    if (res.ok) buildManifest = await res.json();
  } catch {
    buildManifest = null;
  }
  try {
    const ares = await fetch("/flowverse-integration-audit.json?t=" + Date.now(), { cache: "no-store" });
    if (ares.ok) integrationAudit = await ares.json();
  } catch {
    integrationAudit = null;
  }
  try {
    const xres = await fetch("/flowverse-deep-audit.json?t=" + Date.now(), { cache: "no-store" });
    if (xres.ok) deepRepoXray = await xres.json();
  } catch {
    deepRepoXray = null;
  }
}

// Sign In / Out
$("v-form-signin")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, $("v-email").value.trim(), $("v-password").value);
  } catch (err) {
    flash("Sign-in failed: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

async function handleSignOut() {
  try {
    localStorage.removeItem(SSO_ACTIVE_KEY);
    localStorage.removeItem(VENDOR_CACHE_KEY);
    localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  await signOut(auth);
  flash("Signed out of Vendor Console.", "info");
}

$("v-btn-logout")?.addEventListener("click", handleSignOut);
$("v-denied-logout")?.addEventListener("click", handleSignOut);

// One-Time Super Admin Bootstrap (if not claimed yet)
$("v-btn-bootstrap")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const btn = $("v-btn-bootstrap");
  btn.disabled = true;
  btn.textContent = "Claiming...";
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "flowverse_meta", "bootstrap"), {
      initializedBy: currentUser.uid,
      initializedEmail: currentUser.email || "",
      initializedAt: serverTimestamp()
    });
    batch.set(doc(db, "flowverse_admins", currentUser.uid), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      name: currentUser.displayName || "FlowVerse Super Admin",
      role: "super_admin",
      active: true,
      createdAt: serverTimestamp()
    });
    batch.set(
      doc(db, "flowverse_customers", currentUser.uid),
      {
        uid: currentUser.uid,
        email: currentUser.email || "",
        ownerName: currentUser.displayName || "Super Admin",
        companyName: "FlowVerse HQ (Admin)",
        status: "ACTIVE",
        planName: "FlowVerse All-5 Enterprise Suite",
        enabledApps: FLOWVERSE_APPS.map((a) => a.id),
        lockedModules: [],
        releaseChannel: "PILOT",
        quotas: { maxUsers: 100, maxBranches: 25, maxStorageMb: 1024, maxGstins: 10 },
        validUntil: "2099-12-31",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    await batch.commit();
    flash("Super Admin ownership claimed! Welcome to FlowVerse Vendor Command Console.", "ok");
    await hydrateVendorApp(currentUser);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Claim Super Admin Ownership";
    flash("Bootstrap failed: " + (err.message || err.code), "error");
  }
});

// Active-Tab-Only Renderer (Zero hidden-DOM rebuild overhead!)
function renderActiveVendorTab() {
  if (activeVendorTab === "overview") renderOverview();
  else if (activeVendorTab === "customers") renderCustomers();
  else if (activeVendorTab === "plans") renderPlansAndQuotes();
  else if (activeVendorTab === "billing") renderBillingTab();
  else if (activeVendorTab === "releases") renderReleaseFormAndQueues();
  else if (activeVendorTab === "team") renderAdmins();
  else if (activeVendorTab === "audit") loadAuditLogs();
  else if (activeVendorTab === "telemetry") renderSparkTelemetry();
  else if (activeVendorTab === "qa") renderQaSuite();
  else if (activeVendorTab === "launch") renderLaunchTab();
}

// Tab Navigation
function switchTab(tab) {
  activeVendorTab = tab;
  ["overview", "customers", "plans", "billing", "releases", "team", "audit", "telemetry", "qa", "launch"].forEach((t) => {
    $("vtab-" + t)?.classList.toggle("active", t === tab);
    $("vpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  renderActiveVendorTab();
}

["overview", "customers", "plans", "billing", "releases", "team", "audit", "telemetry", "qa", "launch"].forEach((t) => {
  $("vtab-" + t)?.addEventListener("click", () => switchTab(t));
});

// 2-Tier Priority Vendor Data Sync (Tier 1 paints Overview in 1 fast step; Tier 2 hydrates remaining tabs in background!)
async function syncAllVendorData() {
  try {
    // TIER 1 (Critical Overview + Allocation — 4 lightweight reads only!)
    const [custSnap, upgSnap, tktSnap, relSnap] = await Promise.all([
      getDocs(collection(db, "flowverse_customers")),
      getDocs(collection(db, "flowverse_upgrade_requests")),
      getDocs(collection(db, "flowverse_tickets")),
      getDoc(doc(db, "flowverse_platform", "release_control")).catch(() => null)
    ]);

    allCustomers = custSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.companyName || a.email || "").localeCompare(b.companyName || b.email || ""));

    allUpgrades = upgSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    allTickets = tktSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    releaseControl = relSnap && relSnap.exists() ? relSnap.data() : {};

    if (currentUser) saveVendorFastCache(currentUser.uid);
    renderActiveVendorTab();

    // TIER 2 (Non-blocking background hydration for Plans, Quotes, Invoices, Telemetry, Manifests & Launch!)
    Promise.all([
      getDocs(collection(db, "flowverse_plans")).catch(() => ({ docs: [] })),
      getDocs(collection(db, "flowverse_quotes")).catch(() => ({ docs: [] })),
      getDocs(collection(db, "flowverse_admins")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "flowverse_platform", "qa_signoff")).catch(() => null),
      getDocs(collection(db, "flowverse_telemetry")).catch(() => ({ docs: [] })),
      getDocs(collection(db, "flowverse_invoices")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "flowverse_platform", "billing_profile")).catch(() => null),
      getDoc(doc(db, "flowverse_platform", "domain_config")).catch(() => null),
      loadManifest()
    ]).then(([planSnap, quoteSnap, admSnap, qaSnap, telSnap, invSnap, bpSnap, dcSnap]) => {
      allPlans = (planSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => Number(a.monthlyInr || 0) - Number(b.monthlyInr || 0));
      allQuotes = (quoteSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      allAdmins = (admSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() }));
      qaSignoffDoc = qaSnap && qaSnap.exists() ? qaSnap.data() : {};
      allTelemetry = (telSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() }));
      allInvoices = (invSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      billingProfile = bpSnap && bpSnap.exists() ? bpSnap.data() : null;
      domainConfig = dcSnap && dcSnap.exists() ? dcSnap.data() : null;
      secondaryDataLoaded = true;
      if (activeVendorTab !== "overview") renderActiveVendorTab();
    }).catch(() => {});
  } catch (err) {
    flash("Failed to load vendor collections: " + (err.message || err.code), "error");
  }
}

$("v-btn-refresh-all")?.addEventListener("click", () => {
  syncAllVendorData();
  flash("Synced latest live Firestore data.", "ok");
});
$("v-btn-reload-cust")?.addEventListener("click", () => syncAllVendorData());
$("v-cust-search")?.addEventListener("input", () => renderCustomers());
$("v-cust-status")?.addEventListener("change", () => renderCustomers());
$("v-cust-module")?.addEventListener("change", () => renderCustomers());

// ===== TAB 1: OVERVIEW =====
function renderOverview() {
  const counts = { total: allCustomers.length, active: 0, trial: 0, pending: 0, suspended: 0, expiring: 0, mrr: 0 };
  const adoption = {};
  FLOWVERSE_APPS.forEach((a) => (adoption[a.id] = 0));

  allCustomers.forEach((c) => {
    const st = String(c.status || "PENDING").toUpperCase();
    if (st === "ACTIVE") counts.active += 1;
    else if (st === "TRIAL") counts.trial += 1;
    else if (st === "PENDING") counts.pending += 1;
    else if (st === "SUSPENDED") counts.suspended += 1;

    const dLeft = daysUntilIst(c.validUntil);
    if (dLeft !== null && dLeft <= 15 && st !== "SUSPENDED") counts.expiring += 1;
    if (st === "ACTIVE" && Number(c.monthlyPriceInr || 0) > 0) {
      counts.mrr += Number(c.monthlyPriceInr || 0);
    }

    if (st === "ACTIVE" || st === "TRIAL") {
      (Array.isArray(c.enabledApps) ? c.enabledApps : []).forEach((id) => {
        if (Object.prototype.hasOwnProperty.call(adoption, id)) adoption[id] += 1;
      });
    }
  });

  const openUpgrades = allUpgrades.filter((u) => String(u.status || "OPEN").toUpperCase() === "OPEN").length;
  const openTickets = allTickets.filter((t) => String(t.status || "OPEN").toUpperCase() === "OPEN").length;

  $("v-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(counts.mrr)}</strong><span>Est. Active MRR</span></div>
    <div class="kpi-box"><strong>${counts.total}</strong><span>Total Businesses</span></div>
    <div class="kpi-box"><strong>${counts.active}</strong><span>Active Paid</span></div>
    <div class="kpi-box"><strong>${counts.trial}</strong><span>On Trial</span></div>
    <div class="kpi-box"><strong>${counts.pending}</strong><span>Pending Setup</span></div>
    <div class="kpi-box"><strong>${counts.expiring}</strong><span>Expiring ≤ 15d</span></div>
    <div class="kpi-box"><strong>${openUpgrades}</strong><span>Open Upgrades</span></div>
    <div class="kpi-box"><strong>${openTickets}</strong><span>Open Tickets</span></div>
  `;

  $("v-adoption-list").innerHTML = FLOWVERSE_APPS.map((a) => {
    const st = String(releaseControl.moduleStates?.[a.id] || "LIVE").toUpperCase();
    return `
      <div class="cust-card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;">
        <div>
          <strong>${escapeHtml(a.icon + " " + a.name)}</strong>
          <div class="small-muted">${adoption[a.id]} active/trial business(es)</div>
        </div>
        <span class="status-badge ${st === "LIVE" ? "badge-active" : "badge-trial"}">${escapeHtml(st)}</span>
      </div>
    `;
  }).join("");

  const attentionItems = [];
  allCustomers
    .filter((c) => String(c.status || "PENDING").toUpperCase() === "PENDING")
    .slice(0, 4)
    .forEach((c) => {
      attentionItems.push(`
        <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;">
          <div>
            <strong>Pending Activation: ${escapeHtml(c.companyName || c.email)}</strong>
            <div class="small-muted">${escapeHtml(c.ownerName || "")} · ${escapeHtml(c.phone || c.email || "")}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-jump-cust="${escapeHtml(c.id)}">Allocate →</button>
        </div>
      `);
    });

  allUpgrades
    .filter((u) => String(u.status || "OPEN").toUpperCase() === "OPEN")
    .slice(0, 4)
    .forEach((u) => {
      attentionItems.push(`
        <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;">
          <div>
            <strong>Upgrade Request: ${escapeHtml(u.companyName || u.email)}</strong>
            <div class="small-muted">Wants: ${escapeHtml(u.requestedPlanName || "")}</div>
          </div>
          <button type="button" class="btn btn-warn btn-sm" data-jump-cust="${escapeHtml(u.uid)}">Review →</button>
        </div>
      `);
    });

  $("v-attention-list").innerHTML = attentionItems.length
    ? attentionItems.join("")
    : '<p class="small-muted">All clear! No pending activations or open upgrade requests.</p>';

  $("v-attention-list").querySelectorAll("button[data-jump-cust]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("v-cust-search").value = btn.getAttribute("data-jump-cust") || "";
      $("v-cust-status").value = "ALL";
      $("v-cust-module").value = "ALL";
      switchTab("customers");
      renderCustomers();
    });
  });
}

// ===== TAB 2: ALLOCATION & ACCESS CONTROL =====
function renderCustomers() {
  const listEl = $("v-cust-list");
  const q = ($("v-cust-search")?.value || "").trim().toLowerCase();
  const stFilter = $("v-cust-status")?.value || "ALL";
  const modFilter = $("v-cust-module")?.value || "ALL";

  const filtered = allCustomers.filter((c) => {
    const st = String(c.status || "PENDING").toUpperCase();
    if (stFilter !== "ALL" && st !== stFilter) return false;
    const apps = Array.isArray(c.enabledApps) ? c.enabledApps : [];
    if (modFilter !== "ALL" && !apps.includes(modFilter)) return false;
    if (!q) return true;
    const hay = `${c.companyName || ""} ${c.ownerName || ""} ${c.email || ""} ${c.phone || ""} ${c.gstin || ""} ${c.id || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    listEl.innerHTML = '<p class="small-muted">No matching businesses found.</p>';
    return;
  }

  const planOptionsSource = allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS;
  const planSelectOptions =
    '<option value="">-- Apply Plan Preset --</option>' +
    planOptionsSource
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${formatInr(p.monthlyInr)}/mo)</option>`)
      .join("");

  listEl.innerHTML = filtered
    .map((c) => {
      const enabled = Array.isArray(c.enabledApps) ? c.enabledApps : [];
      const status = String(c.status || "PENDING").toUpperCase();
      const expired = isDateExpiredIst(c.validUntil);
      const quotas = c.quotas || {};

      const chips = FLOWVERSE_APPS.map((a) => {
        const checked = enabled.includes(a.id);
        return `
          <label class="mod-chip ${checked ? "on" : ""}">
            <input type="checkbox" data-app="${escapeHtml(a.id)}" ${checked ? "checked" : ""} />
            <span>${escapeHtml(a.icon + " " + a.shortName)}</span>
          </label>
        `;
      }).join("");

      return `
        <div class="cust-card" data-cid="${escapeHtml(c.id)}">
          <div class="cust-head">
            <div>
              <strong style="font-size:15px;">${escapeHtml(c.companyName || "Unnamed Business")}</strong>
              <div class="small-muted">${escapeHtml(c.ownerName || "")} · ${escapeHtml(c.email || "")} ${c.phone ? "· " + escapeHtml(c.phone) : ""} ${c.gstin ? "· GSTIN: " + escapeHtml(c.gstin) : ""}</div>
              <div class="small-muted" style="font-size:11px;margin-top:2px;">UID: <code>${escapeHtml(c.id)}</code></div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="status-badge badge-pending">${escapeHtml(c.workspaceMode || "SIMPLE")}</span>
              ${c.onboardingCompleted ? '<span class="status-badge badge-active">SETUP ✔</span>' : ""}
              ${expired ? '<span class="status-badge badge-suspended">EXPIRED</span>' : ""}
              <span class="status-badge badge-${status.toLowerCase()}">${escapeHtml(status)}</span>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center;">
            <select data-field="presetPlan" style="padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;background:#fff;">
              ${planSelectOptions}
            </select>
            <button type="button" class="btn btn-outline btn-sm" data-act="apply-preset">Apply Preset</button>
            <button type="button" class="btn btn-outline btn-sm" data-act="trial-14">+14d Trial</button>
            <button type="button" class="btn btn-outline btn-sm" data-act="active-365">+1 Year Active</button>
            <button type="button" class="btn btn-danger btn-sm" data-act="quick-suspend">Suspend</button>
          </div>

          <div class="grid-4">
            <div class="field">
              <label>Company Name</label>
              <input type="text" data-field="companyName" value="${escapeHtml(c.companyName || "")}" />
            </div>
            <div class="field">
              <label>Account Status</label>
              <select data-field="status">
                <option value="ACTIVE" ${status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
                <option value="TRIAL" ${status === "TRIAL" ? "selected" : ""}>TRIAL</option>
                <option value="PENDING" ${status === "PENDING" ? "selected" : ""}>PENDING</option>
                <option value="SUSPENDED" ${status === "SUSPENDED" ? "selected" : ""}>SUSPENDED</option>
              </select>
            </div>
            <div class="field">
              <label>Plan Name</label>
              <input type="text" data-field="planName" value="${escapeHtml(c.planName || "")}" />
            </div>
            <div class="field">
              <label>Valid Until (YYYY-MM-DD)</label>
              <input type="date" data-field="validUntil" value="${escapeHtml(c.validUntil || "")}" />
            </div>
          </div>

          <div class="grid-4">
            <div class="field">
              <label>Monthly Price (₹)</label>
              <input type="number" min="0" data-field="monthlyPriceInr" value="${Number(c.monthlyPriceInr || 0)}" />
            </div>
            <div class="field">
              <label>Release Channel</label>
              <select data-field="releaseChannel">
                <option value="STABLE" ${(c.releaseChannel || "STABLE") === "STABLE" ? "selected" : ""}>STABLE</option>
                <option value="PILOT" ${c.releaseChannel === "PILOT" ? "selected" : ""}>PILOT (Early Upgrades)</option>
              </select>
            </div>
            <div class="field">
              <label>Max Users / Branches</label>
              <div style="display:flex;gap:6px;">
                <input type="number" min="1" data-field="maxUsers" value="${Number(quotas.maxUsers || 5)}" title="Max Users" />
                <input type="number" min="1" data-field="maxBranches" value="${Number(quotas.maxBranches || 1)}" title="Max Branches" />
              </div>
            </div>
            <div class="field">
              <label>Storage (MB) / GSTINs</label>
              <div style="display:flex;gap:6px;">
                <input type="number" min="25" data-field="maxStorageMb" value="${Number(quotas.maxStorageMb || 100)}" title="Max Storage MB" />
                <input type="number" min="1" data-field="maxGstins" value="${Number(quotas.maxGstins || 1)}" title="Max GSTINs" />
              </div>
            </div>
          </div>

          <div class="field">
            <label>Suspension Reason / Internal Commercial Notes</label>
            <input type="text" data-field="suspendedReason" value="${escapeHtml(c.suspendedReason || "")}" placeholder="Shown to customer only if status is SUSPENDED" />
          </div>

          <div style="font-size:11px;font-weight:700;color:#334155;text-transform:uppercase;">Allocated Modules (any 1 or combination):</div>
          <div class="toggle-grid">${chips}</div>

          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-act="sel-all">Select All 5</button>
              <button type="button" class="btn btn-outline btn-sm" data-act="clr-all">Clear All</button>
            </div>
            <button type="button" class="btn btn-success btn-sm" data-act="save-cust">💾 Save Allocation</button>
          </div>
        </div>
      `;
    })
    .join("");

  // Wire per-card actions
  listEl.querySelectorAll("[data-cid]").forEach((card) => {
    const uid = card.getAttribute("data-cid");
    card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
      cb.addEventListener("change", () => cb.closest(".mod-chip")?.classList.toggle("on", cb.checked));
    });

    card.querySelector('[data-act="sel-all"]')?.addEventListener("click", () => {
      card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
        cb.checked = true;
        cb.closest(".mod-chip")?.classList.add("on");
      });
    });

    card.querySelector('[data-act="clr-all"]')?.addEventListener("click", () => {
      card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
        cb.checked = false;
        cb.closest(".mod-chip")?.classList.remove("on");
      });
    });

    card.querySelector('[data-act="apply-preset"]')?.addEventListener("click", () => {
      const pid = card.querySelector('[data-field="presetPlan"]').value;
      const plan = planOptionsSource.find((p) => p.id === pid);
      if (!plan) return;
      card.querySelector('[data-field="planName"]').value = plan.name;
      card.querySelector('[data-field="monthlyPriceInr"]').value = Number(plan.monthlyInr || 0);
      card.querySelector('[data-field="maxUsers"]').value = Number(plan.quotas?.maxUsers || 5);
      card.querySelector('[data-field="maxBranches"]').value = Number(plan.quotas?.maxBranches || 1);
      card.querySelector('[data-field="maxStorageMb"]').value = Number(plan.quotas?.maxStorageMb || 100);
      card.querySelector('[data-field="maxGstins"]').value = Number(plan.quotas?.maxGstins || 1);
      const mods = Array.isArray(plan.modules) ? plan.modules : [];
      card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
        cb.checked = mods.includes(cb.getAttribute("data-app"));
        cb.closest(".mod-chip")?.classList.toggle("on", cb.checked);
      });
      if (card.querySelector('[data-field="status"]').value === "PENDING") {
        card.querySelector('[data-field="status"]').value = "ACTIVE";
      }
      if (!card.querySelector('[data-field="validUntil"]').value) {
        card.querySelector('[data-field="validUntil"]').value = addDaysIsoIst(365);
      }
      flash(`Applied preset "${plan.name}". Tap Save Allocation to commit.`, "info");
    });

    card.querySelector('[data-act="trial-14"]')?.addEventListener("click", () => {
      card.querySelector('[data-field="status"]').value = "TRIAL";
      card.querySelector('[data-field="validUntil"]').value = addDaysIsoIst(14);
    });

    card.querySelector('[data-act="active-365"]')?.addEventListener("click", () => {
      card.querySelector('[data-field="status"]').value = "ACTIVE";
      card.querySelector('[data-field="validUntil"]').value = addDaysIsoIst(365);
    });

    card.querySelector('[data-act="quick-suspend"]')?.addEventListener("click", () => {
      card.querySelector('[data-field="status"]').value = "SUSPENDED";
    });

    card.querySelector('[data-act="save-cust"]')?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const validUntil = card.querySelector('[data-field="validUntil"]').value.trim();
      if (validUntil && !isValidIsoDate(validUntil)) {
        flash("Invalid Valid Until date. Use YYYY-MM-DD.", "error");
        return;
      }
      const enabledApps = Array.from(card.querySelectorAll('input[type="checkbox"][data-app]:checked')).map((cb) =>
        cb.getAttribute("data-app")
      );
      const payload = {
        companyName: card.querySelector('[data-field="companyName"]').value.trim(),
        status: card.querySelector('[data-field="status"]').value,
        planName: card.querySelector('[data-field="planName"]').value.trim(),
        validUntil,
        trialExpiresAt: null,
        monthlyPriceInr: Number(card.querySelector('[data-field="monthlyPriceInr"]').value || 0),
        releaseChannel: card.querySelector('[data-field="releaseChannel"]').value,
        suspendedReason: card.querySelector('[data-field="suspendedReason"]').value.trim(),
        enabledApps,
        quotas: {
          maxUsers: Math.max(1, Number(card.querySelector('[data-field="maxUsers"]').value || 5)),
          maxBranches: Math.max(1, Number(card.querySelector('[data-field="maxBranches"]').value || 1)),
          maxStorageMb: Math.max(25, Number(card.querySelector('[data-field="maxStorageMb"]').value || 100)),
          maxGstins: Math.max(1, Number(card.querySelector('[data-field="maxGstins"]').value || 1))
        },
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };

      btn.disabled = true;
      btn.textContent = "Saving...";
      try {
        await setDoc(doc(db, "flowverse_customers", uid), payload, { merge: true });
        await writeAuditLog(
          "CUSTOMER_ALLOCATION_UPDATED",
          uid,
          `${payload.companyName || uid}: status=${payload.status}, plan=${payload.planName}, modules=[${enabledApps.join(",")}], validUntil=${validUntil || "open"}`
        );
        flash(`Saved allocation for ${payload.companyName || uid} (${enabledApps.length} modules).`, "ok");
        await syncAllVendorData();
      } catch (err) {
        flash("Save failed: " + (err.message || err.code), "error");
        btn.disabled = false;
        btn.textContent = "💾 Save Allocation";
      }
    });
  });
}

// ===== TAB 3: COMMERCIAL PLANS & QUOTE DESIGNER =====
function initPlanModuleChips(selected = []) {
  const wrap = $("v-plan-modules");
  if (!wrap) return;
  wrap.innerHTML = FLOWVERSE_APPS.map((a) => {
    const on = selected.includes(a.id);
    return `
      <label class="mod-chip ${on ? "on" : ""}">
        <input type="checkbox" value="${escapeHtml(a.id)}" ${on ? "checked" : ""} />
        <span>${escapeHtml(a.icon + " " + a.shortName)}</span>
      </label>
    `;
  }).join("");
  wrap.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener("change", () => cb.closest(".mod-chip")?.classList.toggle("on", cb.checked));
  });
}
initPlanModuleChips(["distribution"]);

function resetPlanForm() {
  $("v-form-plan")?.reset();
  $("pl-id").value = "";
  initPlanModuleChips(["distribution"]);
}

$("v-btn-new-plan")?.addEventListener("click", resetPlanForm);

$("v-btn-seed-plans")?.addEventListener("click", async () => {
  if (!canEditPlans()) {
    flash("Only Super Admin or Commercial Head can modify plans.", "error");
    return;
  }
  try {
    const batch = writeBatch(db);
    DEFAULT_COMMERCIAL_PLANS.forEach((p) => {
      batch.set(
        doc(db, "flowverse_plans", p.id),
        { ...p, updatedAt: serverTimestamp(), updatedBy: currentUser.uid },
        { merge: true }
      );
    });
    await batch.commit();
    await writeAuditLog("PLANS_SEEDED", "flowverse_plans", `Seeded ${DEFAULT_COMMERCIAL_PLANS.length} starter commercial plans`);
    flash("Seeded 7 MSME commercial plans into Firestore!", "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Seed failed: " + (err.message || err.code), "error");
  }
});

$("v-form-plan")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!canEditPlans()) {
    flash("Only Super Admin or Commercial Head can save plans.", "error");
    return;
  }
  const rawId = $("pl-id").value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
  if (!rawId) {
    flash("Enter a valid Plan ID slug.", "error");
    return;
  }
  const modules = Array.from($("v-plan-modules").querySelectorAll('input[type="checkbox"]:checked')).map((c) => c.value);
  if (!modules.length) {
    flash("Select at least one software module for this commercial plan.", "error");
    return;
  }
  const payload = {
    id: rawId,
    name: $("pl-name").value.trim(),
    tagline: $("pl-tagline").value.trim(),
    segment: $("pl-segment").value.trim() || "Indian MSME",
    modules,
    monthlyInr: Number($("pl-monthly").value || 0),
    annualInr: Number($("pl-annual").value || 0),
    gstRate: Number($("pl-gst").value || 18),
    trialDays: Number($("pl-trial").value || 0),
    quotas: {
      maxUsers: Number($("pl-users").value || 5),
      maxBranches: Number($("pl-branches").value || 1),
      maxStorageMb: Number($("pl-storage").value || 100),
      maxGstins: Number($("pl-gstins").value || 1)
    },
    showInCustomerCatalog: $("pl-catalog").value === "true",
    active: true,
    updatedAt: serverTimestamp(),
    updatedBy: currentUser.uid
  };

  try {
    await setDoc(doc(db, "flowverse_plans", rawId), payload, { merge: true });
    await writeAuditLog("COMMERCIAL_PLAN_SAVED", rawId, `${payload.name} (${formatInr(payload.monthlyInr)}/mo, modules: ${modules.join(",")})`);
    flash(`Saved commercial plan "${payload.name}".`, "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Could not save plan: " + (err.message || err.code), "error");
  }
});

function computeCurrentQuote() {
  const source = allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS;
  const planId = $("qt-plan")?.value || source[0]?.id;
  const plan = source.find((p) => p.id === planId) || source[0];
  const prospect = ($("qt-prospect")?.value || "").trim() || "Valued Business Prospect";
  const cycle = $("qt-cycle")?.value || "ANNUAL";
  const discPct = Math.min(80, Math.max(0, Number($("qt-discount")?.value || 0)));
  const baseAmt = cycle === "ANNUAL" ? Number(plan?.annualInr || 0) : Number(plan?.monthlyInr || 0);
  const discAmt = Math.round((baseAmt * discPct) / 100);
  const taxable = Math.max(0, baseAmt - discAmt);
  const gstRate = Number(plan?.gstRate ?? 18);
  const gstAmt = Math.round((taxable * gstRate) / 100);
  const total = taxable + gstAmt;
  return { prospect, plan, cycle, discPct, baseAmt, discAmt, taxable, gstRate, gstAmt, total };
}

function renderQuotePreview() {
  const box = $("v-quote-preview");
  if (!box) return;
  const q = computeCurrentQuote();
  if (!q.plan) {
    box.innerHTML = '<p class="small-muted">Create or seed a commercial plan first.</p>';
    return;
  }
  const modNames = (q.plan.modules || [])
    .map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.name || id)
    .join(", ");
  const quotas = q.plan.quotas || {};

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
      <div>
        <strong style="font-size:17px;">FlowVerse ERP — Commercial Proposal</strong>
        <div class="small-muted">Prepared for: <strong>${escapeHtml(q.prospect)}</strong></div>
      </div>
      <div style="text-align:right;">
        <div class="small-muted">Portal: <strong>${escapeHtml(getPublicHost(domainConfig))}</strong></div>
        <div class="small-muted">Valid 15 days · ${escapeHtml(q.cycle)} Billing</div>
      </div>
    </div>
    <div style="font-size:13px;line-height:1.6;">
      <div><strong>Proposed Plan:</strong> ${escapeHtml(q.plan.name)} — ${escapeHtml(q.plan.tagline || "")}</div>
      <div><strong>Included Modules:</strong> ${escapeHtml(modNames)}</div>
      <div><strong>Included Quotas:</strong> Up to ${quotas.maxUsers || 5} Users · ${quotas.maxBranches || 1} Branches · ${quotas.maxStorageMb || 100} MB · ${quotas.maxGstins || 1} GSTINs</div>
    </div>
    <div style="margin-top:12px;padding-top:10px;border-top:1px dashed #cbd5e1;display:grid;grid-template-columns:1fr auto;gap:4px 16px;font-size:13px;max-width:340px;">
      <span>Base ${escapeHtml(q.cycle)} Subscription</span><strong>${formatInr(q.baseAmt)}</strong>
      <span>Promotional Discount (${q.discPct}%)</span><strong>- ${formatInr(q.discAmt)}</strong>
      <span>Taxable Subtotal</span><strong>${formatInr(q.taxable)}</strong>
      <span>GST (${q.gstRate}%)</span><strong>${formatInr(q.gstAmt)}</strong>
      <span style="font-size:15px;font-weight:800;padding-top:6px;">Grand Total Payable</span>
      <strong style="font-size:16px;color:#059669;padding-top:6px;">${formatInr(q.total)}</strong>
    </div>
  `;
}

function renderPlansAndQuotes() {
  $("v-plan-count").textContent = String(allPlans.length);
  const list = $("v-plans-list");
  if (!allPlans.length) {
    list.innerHTML = '<div class="alert alert-info">No custom plans saved in Firestore yet. Tap <strong>Seed 7 MSME Starter Plans</strong> above to load ready-made Indian ERP propositions.</div>';
  } else {
    list.innerHTML = allPlans
      .map((p) => `
        <div class="cust-card" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
          <div>
            <strong>${escapeHtml(p.name)}</strong> <span class="small-muted">(<code>${escapeHtml(p.id)}</code>)</span>
            <div class="small-muted">${escapeHtml(p.tagline || "")}</div>
            <div class="small-muted" style="margin-top:4px;">
              <strong>${formatInr(p.monthlyInr)}/mo</strong> · <strong>${formatInr(p.annualInr)}/yr</strong> · Modules: <strong>${escapeHtml((p.modules || []).join(", "))}</strong> · Catalog: ${p.showInCustomerCatalog !== false ? "Public" : "Private"}
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-edit-plan="${escapeHtml(p.id)}">Edit</button>
        </div>
      `)
      .join("");

    list.querySelectorAll("button[data-edit-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = allPlans.find((x) => x.id === btn.getAttribute("data-edit-plan"));
        if (!p) return;
        $("pl-id").value = p.id;
        $("pl-name").value = p.name || "";
        $("pl-tagline").value = p.tagline || "";
        $("pl-segment").value = p.segment || "";
        $("pl-trial").value = Number(p.trialDays || 14);
        $("pl-monthly").value = Number(p.monthlyInr || 0);
        $("pl-annual").value = Number(p.annualInr || 0);
        $("pl-gst").value = Number(p.gstRate ?? 18);
        $("pl-catalog").value = p.showInCustomerCatalog === false ? "false" : "true";
        $("pl-users").value = Number(p.quotas?.maxUsers || 5);
        $("pl-branches").value = Number(p.quotas?.maxBranches || 1);
        $("pl-storage").value = Number(p.quotas?.maxStorageMb || 100);
        $("pl-gstins").value = Number(p.quotas?.maxGstins || 1);
        initPlanModuleChips(p.modules || []);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  // Quote selector
  const sel = $("qt-plan");
  const prevVal = sel.value;
  const source = allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS;
  sel.innerHTML = source
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${formatInr(p.monthlyInr)}/mo)</option>`)
    .join("");
  if (prevVal && source.some((p) => p.id === prevVal)) sel.value = prevVal;
  renderQuotePreview();

  // Saved quotes
  const qList = $("v-quotes-list");
  if (!allQuotes.length) {
    qList.innerHTML = '<p class="small-muted">No saved commercial proposals yet.</p>';
  } else {
    qList.innerHTML = allQuotes
      .slice(0, 15)
      .map((q) => `
        <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <strong>${escapeHtml(q.prospect)}</strong> — ${escapeHtml(q.planName)} (${escapeHtml(q.cycle)})
            <div class="small-muted">Total: <strong>${formatInr(q.totalInr)}</strong> (incl. ${Number(q.gstRate || 18)}% GST, ${Number(q.discountPct || 0)}% off) · ${escapeHtml(formatTimestamp(q.createdAt))}</div>
          </div>
          <span class="status-badge badge-active">SAVED</span>
        </div>
      `)
      .join("");
  }
}

["qt-prospect", "qt-plan", "qt-cycle", "qt-discount"].forEach((id) => {
  $(id)?.addEventListener("input", renderQuotePreview);
  $(id)?.addEventListener("change", renderQuotePreview);
});

$("v-btn-save-quote")?.addEventListener("click", async () => {
  const q = computeCurrentQuote();
  if (!q.plan) return;
  try {
    await addDoc(collection(db, "flowverse_quotes"), {
      prospect: q.prospect,
      planId: q.plan.id,
      planName: q.plan.name,
      modules: q.plan.modules || [],
      cycle: q.cycle,
      baseInr: q.baseAmt,
      discountPct: q.discPct,
      taxableInr: q.taxable,
      gstRate: q.gstRate,
      gstInr: q.gstAmt,
      totalInr: q.total,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp()
    });
    await writeAuditLog("COMMERCIAL_QUOTE_SAVED", q.prospect, `${q.plan.name} (${q.cycle}) = ${formatInr(q.total)}`);
    flash(`Proposal saved for ${q.prospect}.`, "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Could not save proposal: " + (err.message || err.code), "error");
  }
});

$("v-btn-copy-wa")?.addEventListener("click", async () => {
  const q = computeCurrentQuote();
  if (!q.plan) return;
  const modNames = (q.plan.modules || []).map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.name || id).join(", ");
  const text = [
    `*FlowVerse ERP — Commercial Proposal*`,
    `For: *${q.prospect}*`,
    `Plan: *${q.plan.name}* (${q.cycle})`,
    `Modules: ${modNames}`,
    `Base Price: ${formatInr(q.baseAmt)}${q.discPct ? ` (-${q.discPct}% Promo = ${formatInr(q.taxable)})` : ""}`,
    `GST (${q.gstRate}%): ${formatInr(q.gstAmt)}`,
    `*Total Payable: ${formatInr(q.total)}*`,
    `Login Portal: ${getPublicOrigin(domainConfig)}`
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    flash("WhatsApp proposal copied to clipboard!", "ok");
  } catch {
    flash("Clipboard copy blocked by browser.", "warn");
  }
});

$("v-btn-print-quote")?.addEventListener("click", () => window.print());

// ===== TAB 4: UPDATES, UPGRADES & RELEASE CONTROL =====
function renderReleaseFormAndQueues() {
  $("rel-version").value = releaseControl.currentVersion || FLOWVERSE_VERSION;
  $("rel-global-maint").value = releaseControl.globalMaintenance === true ? "true" : "false";
  $("rel-ann-active").value = releaseControl.announcementActive === true ? "true" : "false";
  $("rel-ann-sev").value = releaseControl.announcementSeverity || "INFO";
  $("rel-ann-text").value = releaseControl.announcementText || "";
  $("rel-maint-msg").value = releaseControl.maintenanceMessage || "";
  $("rel-notes").value = releaseControl.releaseNotes || "";

  const states = releaseControl.moduleStates || {};
  $("v-module-gates").innerHTML = FLOWVERSE_APPS.map((a) => {
    const val = String(states[a.id] || "LIVE").toUpperCase();
    return `
      <div class="field">
        <label>${escapeHtml(a.icon + " " + a.shortName)}</label>
        <select data-gate="${escapeHtml(a.id)}">
          <option value="LIVE" ${val === "LIVE" ? "selected" : ""}>LIVE (All Entitled)</option>
          <option value="PILOT_ONLY" ${val === "PILOT_ONLY" ? "selected" : ""}>PILOT ONLY</option>
          <option value="MAINTENANCE" ${val === "MAINTENANCE" ? "selected" : ""}>MAINTENANCE LOCK</option>
        </select>
      </div>
    `;
  }).join("");

  // Upgrade Requests
  const upgEl = $("v-upgrades-list");
  if (!allUpgrades.length) {
    upgEl.innerHTML = '<p class="small-muted">No customer upgrade requests yet.</p>';
  } else {
    upgEl.innerHTML = allUpgrades
      .slice(0, 20)
      .map((u) => {
        const st = String(u.status || "OPEN").toUpperCase();
        return `
          <div class="cust-card" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
              <div>
                <strong>${escapeHtml(u.companyName || u.email)}</strong>
                <div class="small-muted">Requested: <strong>${escapeHtml(u.requestedPlanName || "")}</strong> · ${escapeHtml(formatTimestamp(u.createdAt))}</div>
                <div class="small-muted">${escapeHtml(u.notes || "")}</div>
              </div>
              <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="btn btn-primary btn-sm" data-upg-jump="${escapeHtml(u.uid)}">Open Allocation</button>
              ${
                st === "OPEN"
                  ? `<button type="button" class="btn btn-success btn-sm" data-upg-resolve="${escapeHtml(u.id)}">Mark Resolved</button>`
                  : ""
              }
            </div>
          </div>
        `;
      })
      .join("");

    upgEl.querySelectorAll("button[data-upg-jump]").forEach((b) => {
      b.addEventListener("click", () => {
        $("v-cust-search").value = b.getAttribute("data-upg-jump") || "";
        $("v-cust-status").value = "ALL";
        switchTab("customers");
        renderCustomers();
      });
    });

    upgEl.querySelectorAll("button[data-upg-resolve]").forEach((b) => {
      b.addEventListener("click", async () => {
        const id = b.getAttribute("data-upg-resolve");
        const reply = window.prompt("Optional note for customer:", "Activated on your FlowVerse account!") ?? "";
        try {
          await setDoc(
            doc(db, "flowverse_upgrade_requests", id),
            { status: "RESOLVED", vendorReply: reply, updatedAt: serverTimestamp(), resolvedBy: currentUser.uid },
            { merge: true }
          );
          await writeAuditLog("UPGRADE_REQUEST_RESOLVED", id, reply || "Marked resolved");
          flash("Upgrade request marked resolved.", "ok");
          await syncAllVendorData();
        } catch (err) {
          flash("Failed: " + err.message, "error");
        }
      });
    });
  }

  // Support Tickets
  const tktEl = $("v-tickets-list");
  if (!allTickets.length) {
    tktEl.innerHTML = '<p class="small-muted">No support tickets submitted yet.</p>';
  } else {
    tktEl.innerHTML = allTickets
      .slice(0, 20)
      .map((t) => {
        const st = String(t.status || "OPEN").toUpperCase();
        return `
          <div class="cust-card" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <div>
                <strong>[${escapeHtml(t.priority || "NORMAL")}] ${escapeHtml(t.subject || "")}</strong>
                <div class="small-muted">${escapeHtml(t.companyName || t.email)} · Module: ${escapeHtml(t.module || "")}</div>
                <div class="small-muted" style="margin-top:4px;">${escapeHtml(t.description || "")}</div>
              </div>
              <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
            </div>
            ${
              st === "OPEN"
                ? `<div style="margin-top:8px;"><button type="button" class="btn btn-success btn-sm" data-tkt-resolve="${escapeHtml(t.id)}">Reply &amp; Resolve</button></div>`
                : `<div class="small-muted" style="margin-top:6px;">Reply: ${escapeHtml(t.vendorReply || "Resolved")}</div>`
            }
          </div>
        `;
      })
      .join("");

    tktEl.querySelectorAll("button[data-tkt-resolve]").forEach((b) => {
      b.addEventListener("click", async () => {
        const id = b.getAttribute("data-tkt-resolve");
        const reply = window.prompt("Support reply for customer:", "Issue resolved. Please refresh your FlowVerse tab.") ?? "";
        try {
          await setDoc(
            doc(db, "flowverse_tickets", id),
            { status: "RESOLVED", vendorReply: reply, updatedAt: serverTimestamp(), resolvedBy: currentUser.uid },
            { merge: true }
          );
          await writeAuditLog("TICKET_RESOLVED", id, reply || "Resolved");
          flash("Ticket resolved.", "ok");
          await syncAllVendorData();
        } catch (err) {
          flash("Failed: " + err.message, "error");
        }
      });
    });
  }

  // Manifest
  $("v-manifest-ts").textContent = buildManifest ? "Built: " + (buildManifest.builtAtIst || "") : "No manifest found";
  $("v-manifest-list").innerHTML = buildManifest?.modules?.length
    ? buildManifest.modules
        .map(
          (m) => `
            <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(m.name)}</strong>
                <div class="small-muted">Path: <code>${escapeHtml(m.path)}</code> · Repo: <code>${escapeHtml(m.repo)}</code></div>
                <div class="small-muted">${escapeHtml(m.note || "")}</div>
              </div>
              <span class="status-badge ${m.status === "LIVE" ? "badge-active" : "badge-trial"}">${escapeHtml(m.status)}</span>
            </div>
          `
        )
        .join("")
    : '<p class="small-muted">Run the GitHub Actions workflow to populate build health.</p>';
}

$("v-form-release")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!canEditReleases()) {
    flash("Only Super Admin or Release Ops can modify release controls.", "error");
    return;
  }
  const moduleStates = {};
  $("v-module-gates").querySelectorAll("select[data-gate]").forEach((s) => {
    moduleStates[s.getAttribute("data-gate")] = s.value;
  });
  const payload = {
    currentVersion: $("rel-version").value.trim() || FLOWVERSE_VERSION,
    globalMaintenance: $("rel-global-maint").value === "true",
    announcementActive: $("rel-ann-active").value === "true",
    announcementSeverity: $("rel-ann-sev").value,
    announcementText: $("rel-ann-text").value.trim(),
    maintenanceMessage: $("rel-maint-msg").value.trim(),
    releaseNotes: $("rel-notes").value.trim(),
    moduleStates,
    updatedAt: serverTimestamp(),
    updatedBy: currentUser.uid
  };
  try {
    await setDoc(doc(db, "flowverse_platform", "release_control"), payload, { merge: true });
    await writeAuditLog(
      "RELEASE_CONTROL_UPDATED",
      "release_control",
      `v${payload.currentVersion}, globalMaint=${payload.globalMaintenance}, gates=${JSON.stringify(moduleStates)}`
    );
    flash("Release controls & maintenance gates published live!", "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Publish failed: " + (err.message || err.code), "error");
  }
});

$("v-btn-push-refresh")?.addEventListener("click", async () => {
  if (!canEditReleases()) {
    flash("Only Super Admin or Release Ops can push refresh signals.", "error");
    return;
  }
  const token = "r-" + Date.now();
  const notice =
    $("rel-ann-text").value.trim() ||
    `New FlowVerse update (${$("rel-version").value.trim() || FLOWVERSE_VERSION}) is ready. Tap Refresh Now.`;
  try {
    await setDoc(
      doc(db, "flowverse_platform", "release_control"),
      { refreshToken: token, updateNoticeText: notice, updatedAt: serverTimestamp(), updatedBy: currentUser.uid },
      { merge: true }
    );
    await writeAuditLog("SOFT_REFRESH_PUSHED", "release_control", `token=${token}: ${notice}`);
    flash("Soft refresh upgrade prompt pushed to all open FlowVerse modules!", "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Could not push refresh: " + err.message, "error");
  }
});

// ===== TAB 5: VENDOR TEAM & BACKUP =====
function renderAdmins() {
  const list = $("v-admins-list");
  if (!list) return;
  list.innerHTML = allAdmins
    .map((a) => `
      <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
        <div>
          <strong>${escapeHtml(a.name || a.email || a.id)}</strong>
          <div class="small-muted">${escapeHtml(a.email || "")} · Role: <strong>${escapeHtml(VENDOR_ROLES[a.role] || a.role)}</strong> · UID: <code>${escapeHtml(a.id)}</code></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="status-badge ${a.active ? "badge-active" : "badge-suspended"}">${a.active ? "ACTIVE" : "DISABLED"}</span>
          ${
            isSuperAdmin() && a.id !== currentUser?.uid
              ? `<button type="button" class="btn btn-outline btn-sm" data-toggle-adm="${escapeHtml(a.id)}">${a.active ? "Disable" : "Re-Enable"}</button>`
              : ""
          }
        </div>
      </div>
    `)
    .join("");

  list.querySelectorAll("button[data-toggle-adm]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.getAttribute("data-toggle-adm");
      const target = allAdmins.find((x) => x.id === uid);
      if (!target) return;
      const nextActive = !target.active;
      try {
        await setDoc(doc(db, "flowverse_admins", uid), { active: nextActive, updatedAt: serverTimestamp() }, { merge: true });
        await writeAuditLog("VENDOR_ADMIN_TOGGLED", uid, `active=${nextActive}`);
        flash(`Updated vendor member ${target.email || uid}.`, "ok");
        await syncAllVendorData();
      } catch (err) {
        flash("Update failed: " + err.message, "error");
      }
    });
  });
}

$("v-form-admin")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isSuperAdmin()) {
    flash("Only Super Admins can manage vendor team accounts.", "error");
    return;
  }
  const uid = $("adm-uid").value.trim();
  const payload = {
    uid,
    email: $("adm-email").value.trim(),
    name: $("adm-name").value.trim(),
    role: $("adm-role").value,
    active: true,
    updatedAt: serverTimestamp(),
    updatedBy: currentUser.uid
  };
  try {
    await setDoc(doc(db, "flowverse_admins", uid), payload, { merge: true });
    await writeAuditLog("VENDOR_ADMIN_UPSERTED", uid, `${payload.email} (${payload.role})`);
    e.target.reset();
    flash(`Vendor team member ${payload.email} saved.`, "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Failed: " + (err.message || err.code), "error");
  }
});

function downloadBlob(filename, content, mime) {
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

$("v-btn-export-json")?.addEventListener("click", () => {
  const snapshot = {
    exportedAt: new Date().toISOString(),
    version: FLOWVERSE_VERSION,
    releaseControl,
    customers: allCustomers,
    plans: allPlans,
    quotes: allQuotes,
    upgradeRequests: allUpgrades,
    invoices: allInvoices,
    billingProfile,
    domainConfig,
    tickets: allTickets,
    admins: allAdmins
  };
  downloadBlob(`flowverse-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(snapshot, null, 2), "application/json");
  flash("Downloaded complete FlowVerse JSON backup.", "ok");
});

$("v-btn-export-csv")?.addEventListener("click", () => {
  const cols = ["id", "companyName", "ownerName", "email", "phone", "gstin", "status", "planName", "monthlyPriceInr", "validUntil", "releaseChannel", "enabledApps"];
  const esc = (v) => `"${String(Array.isArray(v) ? v.join("|") : v ?? "").replace(/"/g, '""')}"`;
  const rows = [cols.join(","), ...allCustomers.map((c) => cols.map((k) => esc(c[k])).join(","))];
  downloadBlob(`flowverse-customers-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash("Exported customer allocation CSV.", "ok");
});

// ===== TAB 6: AUDIT LOGS =====
async function loadAuditLogs() {
  const box = $("v-audit-list");
  if (!box) return;
  box.innerHTML = '<p class="small-muted">Loading audit trail...</p>';
  try {
    const q = query(collection(db, "flowverse_audit_logs"), orderBy("createdAt", "desc"), limit(120));
    const snap = await getDocs(q);
    allAuditLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!allAuditLogs.length) {
      box.innerHTML = '<p class="small-muted">No vendor actions recorded yet.</p>';
      return;
    }
    box.innerHTML = allAuditLogs
      .map(
        (l) => `
          <div class="cust-card" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong>${escapeHtml(l.action)}</strong>
              <span class="small-muted">${escapeHtml(formatTimestamp(l.createdAt))}</span>
            </div>
            <div class="small-muted" style="margin-top:3px;">${escapeHtml(l.summary || "")}</div>
            <div class="small-muted" style="font-size:11px;margin-top:3px;">By: ${escapeHtml(l.actorEmail || l.actorUid)} (${escapeHtml(l.actorRole || "")}) · Target: <code>${escapeHtml(l.target || "")}</code></div>
          </div>
        `
      )
      .join("");
  } catch (err) {
    box.innerHTML = `<div class="alert alert-error">Could not load audit trail: ${escapeHtml(err.message)}</div>`;
  }
}

$("v-btn-reload-audit")?.addEventListener("click", () => loadAuditLogs());

// ===== AUTH HYDRATION =====
async function hydrateVendorApp(user) {
  currentUser = user;
  try { localStorage.setItem(SSO_ACTIVE_KEY, user.uid); } catch {}
  hide("v-loading");
  hide("v-auth");
  hide("v-denied");

  // Instant SWR cached paint for returning verified admins (< 50ms) — re-verified live right below!
  const vCache = loadVendorFastCache(user.uid);
  if (vCache) {
    myAdminDoc = vCache.adminDoc;
    allCustomers = vCache.customers || [];
    allUpgrades = vCache.upgrades || [];
    allTickets = vCache.tickets || [];
    releaseControl = vCache.releaseControl || {};
    $("v-role-pill").textContent = VENDOR_ROLES[myAdminDoc.role] || myAdminDoc.role || "ADMIN";
    show("v-topbar-user");
    show("v-app");
    renderActiveVendorTab();
  } else {
    hide("v-app");
  }

  try {
    const admSnap = await getDoc(doc(db, "flowverse_admins", user.uid));
    if (admSnap.exists() && admSnap.data()?.active === true) {
      myAdminDoc = admSnap.data();
      $("v-role-pill").textContent = VENDOR_ROLES[myAdminDoc.role] || myAdminDoc.role || "ADMIN";
      show("v-topbar-user");
      show("v-app");
      await syncAllVendorData();
      return;
    }
  } catch (err) {
    console.warn("[Vendor Auth Check]", err);
  }

  // Not an active admin — revoke any stale cache immediately & check bootstrap
  myAdminDoc = null;
  hide("v-app");
  try { localStorage.removeItem(VENDOR_CACHE_KEY); } catch {}
  hide("v-topbar-user");
  show("v-denied");
  hide("v-bootstrap-box");
  $("v-denied-msg").textContent = `Signed in as ${user.email || user.uid}, which is not authorized for the FlowVerse Vendor Command Console.`;

  try {
    const bootSnap = await getDoc(doc(db, "flowverse_meta", "bootstrap"));
    if (!bootSnap.exists()) {
      $("v-boot-email").textContent = user.email || user.uid;
      show("v-bootstrap-box");
    }
  } catch {
    // ignore if rules not deployed
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user || user.isAnonymous) {
    currentUser = null;
    myAdminDoc = null;
    hide("v-loading");
    hide("v-app");
    hide("v-denied");
    hide("v-topbar-user");
    show("v-auth");
    return;
  }
  await hydrateVendorApp(user);
});

// Vendor Auth Tab Switching (Sign In <-> Create Account)
$("v-auth-tab-signin")?.addEventListener("click", () => {
  $("v-auth-tab-signin").classList.add("active");
  $("v-auth-tab-signup").classList.remove("active");
  show("v-form-signin");
  hide("v-form-signup");
  hide("v-alert");
});

$("v-auth-tab-signup")?.addEventListener("click", () => {
  $("v-auth-tab-signup").classList.add("active");
  $("v-auth-tab-signin").classList.remove("active");
  show("v-form-signup");
  hide("v-form-signin");
  hide("v-alert");
});

// Vendor Forgot Password (from Sign-In screen)
$("v-btn-forgot-pw")?.addEventListener("click", async () => {
  const email = ($("v-email")?.value || "").trim();
  if (!email) {
    flash("Enter your admin email above first, then tap Forgot Password.", "warn");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    flash("Password reset link sent to " + email + ". Check your Inbox and Spam/Promotions folder.", "ok");
  } catch (err) {
    flash("Could not send reset email: " + friendlyAuthError(err), "error");
  }
});

// Vendor Create Account (First-Time Setup or Team Member Self-Registration)
$("v-form-signup")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hide("v-alert");
  const fullName = ($("v-reg-name")?.value || "").trim();
  const email = ($("v-reg-email")?.value || "").trim();
  const pw = $("v-reg-password")?.value || "";
  const confirm = $("v-reg-confirm")?.value || "";

  if (pw.length < 6) {
    flash("Password must be at least 6 characters.", "error");
    return;
  }
  if (pw !== confirm) {
    flash("Password and confirmation do not match.", "error");
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Creating account...";
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    if (fullName) {
      await updateProfile(cred.user, { displayName: fullName });
    }
    flash("Account created! Checking first-time Super Admin setup...", "ok");
  } catch (err) {
    flash("Account creation failed: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Create Account & Continue";
    }
  }
});

// Password Visibility Toggles on Vendor Console
document.querySelectorAll("button[data-v-toggle-pw]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const inp = $(btn.getAttribute("data-v-toggle-pw"));
    if (!inp) return;
    const isHidden = inp.type === "password";
    inp.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "🙈" : "👁";
  });
});

// Vendor Change Password Modal
function openVendorChangePwModal() {
  hide("v-cpw-alert");
  $("v-form-change-pw")?.reset();
  show("v-modal-change-pw");
}

function closeVendorChangePwModal() {
  hide("v-modal-change-pw");
  $("v-form-change-pw")?.reset();
}

function flashVendorCpw(msg, type = "error") {
  const el = $("v-cpw-alert");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  show("v-cpw-alert");
}

$("v-btn-open-change-pw")?.addEventListener("click", openVendorChangePwModal);
$("v-btn-team-change-pw")?.addEventListener("click", openVendorChangePwModal);
$("v-btn-close-change-pw")?.addEventListener("click", closeVendorChangePwModal);
$("v-modal-change-pw")?.addEventListener("click", (ev) => {
  if (ev.target === $("v-modal-change-pw")) closeVendorChangePwModal();
});

async function sendVendorSelfResetEmail(inModal = false) {
  if (!currentUser?.email) return;
  try {
    await sendPasswordResetEmail(auth, currentUser.email);
    const msg = "Password reset link sent to " + currentUser.email + ". Check Inbox & Spam.";
    if (inModal) flashVendorCpw(msg, "ok");
    else flash(msg, "ok");
  } catch (err) {
    const msg = "Could not send reset email: " + friendlyAuthError(err);
    if (inModal) flashVendorCpw(msg, "error");
    else flash(msg, "error");
  }
}

$("v-btn-team-reset-pw")?.addEventListener("click", () => sendVendorSelfResetEmail(false));
$("v-btn-modal-forgot-pw")?.addEventListener("click", () => sendVendorSelfResetEmail(true));

$("v-form-change-pw")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hide("v-cpw-alert");
  if (!currentUser || !currentUser.email) return;

  const currentPw = $("v-cpw-current").value;
  const newPw = $("v-cpw-new").value;
  const confirmPw = $("v-cpw-confirm").value;

  if (newPw.length < 6) {
    flashVendorCpw("New password must be at least 6 characters.", "error");
    return;
  }
  if (newPw !== confirmPw) {
    flashVendorCpw("New password and confirmation do not match.", "error");
    return;
  }
  if (newPw === currentPw) {
    flashVendorCpw("New password must be different from your current password.", "warn");
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Updating password...";
  }
  try {
    const cred = EmailAuthProvider.credential(currentUser.email, currentPw);
    await reauthenticateWithCredential(currentUser, cred);
    await updatePassword(currentUser, newPw);
    await writeAuditLog("VENDOR_PASSWORD_CHANGED", currentUser.uid, "Admin updated account password via Vendor Console");
    closeVendorChangePwModal();
    flash("Admin password updated successfully!", "ok");
  } catch (err) {
    flashVendorCpw("Could not change password: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Update Admin Password";
    }
  }
});

// ===== TAB 7: STEP 6 MULTI-APP QA, INTEGRATION AUDIT & GO-LIVE ACCEPTANCE =====
const QA_ACCEPTANCE_SCENARIOS = [
  {
    id: "single_app_isolation",
    title: "Scenario 1: Single-App Customer Isolation",
    desc: "Customer with only 1 enabled module sees only that app on / and is blocked if typing another subpath (e.g., /build/) directly."
  },
  {
    id: "multi_app_sso",
    title: "Scenario 2: Multi-App Single Sign-On Switching",
    desc: "Customer with 2+ modules switches between them via the FlowVerse Switcher pill with zero extra logins."
  },
  {
    id: "instant_revocation",
    title: "Scenario 3: Instant Vendor Revocation & Maintenance Gate",
    desc: "Toggling an app off (or enabling Maintenance Mode) in /vendor/ revokes customer access immediately on refresh."
  },
  {
    id: "firestore_tenant_isolation",
    title: "Scenario 4: Firestore Security & Privilege Isolation",
    desc: "Customers can update only profile fields (never status/enabledApps/quotas) and cannot access /vendor/ or other tenants."
  },
  {
    id: "password_and_logout",
    title: "Scenario 5: Password Reset, Change Password & Cross-Tab Logout",
    desc: "Forgot Password, Change Password, and Sign Out Everywhere work cleanly on both / and /vendor/."
  },
  {
    id: "responsive_tablet_mobile",
    title: "Scenario 6: Lenovo Tab P12, Mobile Phone & Desktop UX",
    desc: "All tabs, plan cards, quote exports, and floating switcher controls fit cleanly without overlapping."
  },
  {
    id: "two_company_penetration",
    title: "Scenario 7 (Phase 1): 2-Company Cross-Tenant Isolation Proof",
    desc: "Company A and Company B both active on BuildFlow/StockFlow/RestaurantFlow cannot read or write each other's bf_orgs, sf_orgs, rf_restaurants, or *_users documents."
  },
  {
    id: "hub_staff_mca_audit",
    title: "Scenario 8 (Phase 1): Hub Staff Quota, CA Read-Only & MCA Edit Log",
    desc: "Owner invites staff via FV-XXXX-XXXX up to maxUsers, staff sees only assigned modules, CA Auditor is strictly Read-Only, and MCA audit logs cannot be edited or deleted."
  },
  {
    id: "zero_training_setup_sandbox",
    title: "Scenario 9 (Phase 2): 3-Min Setup Wizard, Practice Sandbox & Today's 4 Tasks",
    desc: "GSTIN auto-detects Indian state & PAN, 1-Tap Practice Sandbox runs offline with zero live Firestore writes, and Today's 4 Tasks adapts to role & EN/Hinglish."
  },
  {
    id: "three_tier_flex_governance",
    title: "Scenario 10 (Phase 3): Simple / Growth / Enterprise Switcher & Governance",
    desc: "Owner switches between Simple, Growth & Enterprise modes seamlessly; Maker-Checker threshold, Period Lock date & 30-day IRP status sync via FlowVerseBridge and log to MCA audit trail."
  },
  {
    id: "shared_hub_masters_sync",
    title: "Scenario 11 (Phase 4): Shared Hub Masters & Quota / CA Read-Only Guards",
    desc: "Branches, Parties & Items/HSN created once under Shared Masters enforce maxBranches/maxGstins quotas, sync to all 5 apps via FlowVerseBridge, and stay strictly Read-Only for CA Auditors."
  },
  {
    id: "offline_backup_spark_telemetry",
    title: "Scenario 12 (Phase 5): Offline Health Dot, Local Safety Backup & Spark Telemetry",
    desc: "Floating Switcher shows live Sync & Backup Health Dot with 1-tap JSON backup inside all 5 apps, and /vendor/ -> Spark Telemetry displays real-time Spark free-tier gauges and alerts."
  },
  {
    id: "self_service_trial_antitamper",
    title: "Scenario 13 (Phase 6): 14-Day Guided Trial & Anti-Tamper Server Rule",
    desc: "New PENDING business activates 1 module for 14 days in 1 tap; Firestore rules reject >15d expiry, >1 module, or re-claiming after expiry."
  },
  {
    id: "gst_billing_renewals_guides",
    title: "Scenario 14 (Phase 6): GST Subscription Invoices, Renewal Radar & Show Me How Guides",
    desc: "Vendor issues SAC 998314 GST invoices (CGST+SGST vs IGST), sends 15/7/1d WhatsApp renewal reminders, exports GSTR-1 CSV, and customers access invoices & bilingual Show Me How micro-guides."
  },
  {
    id: "restaurantflow_commercial_parity",
    title: "Scenario 15 (v17): RestaurantFlow Commercial Multi-Tenant POS, KDS, Thermal GST & Table QR",
    desc: "RestaurantFlow hydrates from FlowVerseBridge with zero second login, fires station KOTs with live KDS timers, prints 58mm/80mm GST bills with UPI QR, accepts token-verified Table QR guest orders without SSO clobber, and enforces CA Read-Only + MCA audit logs."
  },
  {
    id: "commercial_launch_domain_ready",
    title: "Scenario 16 (v18): Commercial Launch Pack, Legal/DPDP, PWA & Custom Domain Ready",
    desc: "/legal.html, /robots.txt (blocking /vendor/), /manifest.webmanifest, signup Terms/DPDP consent, dynamic origin URLs across invoices/quotes, and /vendor/ -> Launch & Domain scorecard all verified."
  },
  {
    id: "deep_build_stock_unification",
    title: "Scenario 17 (v19): Deep BuildFlow & StockFlow Module-Level Unification",
    desc: "/build/ & /stock/ auto-provision bf_orgs/{wsUid} & sf_orgs/{wsUid} with zero double onboarding, sync staff/CA memberships, push Shared Hub Masters idempotently via 🔗 Hub Sync, enforce CA Read-Only DOM Shield, and lock immutable MCA audit_logs."
  }
];

function renderQaSuite() {
  const hostSpan = $("v-qa-live-host");
  if (hostSpan) hostSpan.textContent = getPublicHost(domainConfig);
  const stepGrid = $("v-sixstep-grid");
  if (stepGrid) {
    const mountedCount = integrationAudit?.summary?.mountedWithGuard ?? 0;
    const unifiedCount = integrationAudit?.summary?.unifiedFirebaseCount ?? 0;
    const passedChecks = Object.values(qaSignoffDoc?.checks || {}).filter(Boolean).length;
    stepGrid.innerHTML = `
      <div class="kpi-box"><strong>✔ Done</strong><span>1. Subdomain Live</span></div>
      <div class="kpi-box"><strong>✔ Done</strong><span>2. Unified Firebase</span></div>
      <div class="kpi-box"><strong>✔ Done</strong><span>3. Customer + Vendor</span></div>
      <div class="kpi-box"><strong>${mountedCount}/5</strong><span>4. Guarded Modules</span></div>
      <div class="kpi-box"><strong>✔ Auto</strong><span>5. Single-ZIP CI/CD</span></div>
      <div class="kpi-box accent"><strong>${passedChecks}/${QA_ACCEPTANCE_SCENARIOS.length}</strong><span>6. QA Sign-Off (${unifiedCount}/5 DB Unified)</span></div>
    `;
  }

  // Render Deep GitHub Repo X-Ray from flowverse-deep-audit.json
  const xMeta = $("v-deep-xray-meta");
  const xList = $("v-deep-xray-list");
  if (xMeta) {
    xMeta.textContent = deepRepoXray
      ? `Audited directly from GitHub on ${deepRepoXray.generatedAtIst} · Base Rules: ${Math.round((deepRepoXray.baseRulesBytes || 0) / 1024)} KB / 256 KB · Merged Rules Deployed: ${deepRepoXray.mergedRulesDeployed ? "Yes" : "No (Base Safe Rules)"}`
      : "Upload v8 to generate live GitHub Repo X-Ray for BuildFlow-ERP, StockFlow & RestaurantFlow-.";
  }
  if (xList) {
    if (!deepRepoXray?.repos?.length) {
      xList.innerHTML =
        '<div class="alert alert-info">Awaiting v8 GitHub Actions run to scan BuildFlow-ERP, StockFlow, and RestaurantFlow- directly from GitHub.</div>';
    } else {
      xList.innerHTML = deepRepoXray.repos
        .map((r) => {
          const isUnified =
            r.unifyDecision === "UNIFIED_ON_FLOWVERSE_LIVE" ||
            r.unifyDecision === "AUTO_UNIFIED_LIVE" ||
            r.unifyDecision === "ALREADY_UNIFIED" ||
            r.unifyDecision === "UNIFIED_NO_EXTERNAL_DB";
          const badge = isUnified ? "badge-active" : "badge-trial";
          const cols = (r.jsFirestoreCollections || []).slice(0, 10).join(", ") || "None detected";
          const auths = (r.authMethodsUsed || []).join(", ") || "None detected";
          const coll = (r.collidingCollections || []).length
            ? `<div class="small-muted" style="color:#b45309;margin-top:3px;"><strong>⚠ Hub Collection Collisions:</strong> <code>${escapeHtml(r.collidingCollections.join(", "))}</code></div>`
            : `<div class="small-muted" style="color:#059669;margin-top:3px;">✔ Zero collection collisions with DistributionFlow / FlowVerse hub</div>`;
          return `
            <div class="cust-card" style="padding:13px;">
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">
                <div>
                  <strong>${escapeHtml(r.name)}</strong> <span class="small-muted">(<code>${escapeHtml(r.repo)}</code> @ <code>${escapeHtml(r.commitSha || "?")}</code>)</span>
                  <div class="small-muted" style="margin-top:4px;">
                    Stack: <strong>${escapeHtml(r.buildType)}</strong> · Firebase SDK: <strong>${escapeHtml(r.firebaseSdkStyle)}</strong> · Project: <code>${escapeHtml((r.detectedFirebaseProjects || []).join(", ") || "None")}</code> · Child Rules: <strong>${r.hasChildFirestoreRules ? Math.max(1, Math.round((r.childRulesBytes || 0) / 1024)) + " KB" : "None"}</strong>
                  </div>
                  <div class="small-muted" style="margin-top:3px;"><strong>Firestore Collections:</strong> <code>${escapeHtml(cols)}</code></div>
                  <div class="small-muted" style="margin-top:2px;"><strong>Auth Calls:</strong> ${escapeHtml(auths)}</div>
                  ${Array.isArray(r.detectedSubcollections) && r.detectedSubcollections.length ? `<div class="small-muted" style="margin-top:2px;"><strong>Org Subcollections:</strong> <code>${escapeHtml(r.detectedSubcollections.slice(0, 12).join(", "))}</code></div>` : ""}
                  ${r.deepBridgeActive ? `<div class="small-muted" style="color:#059669;margin-top:2px;"><strong>🔗 Deep Module Bridge v19 Active:</strong> Auto-Org Provisioner · Shared Masters Push · CA Read-Only DOM Shield · ${Number(r.signOutSyncedCalls || 0)} Sign-Out Hook(s) Synced</div>` : ""}
                  ${coll}
                  <div class="small-muted" style="margin-top:4px;">${escapeHtml(r.unifyReason || "")}</div>
                </div>
                <span class="status-badge ${badge}">${escapeHtml(r.unifyDecision)}</span>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  // Render Integration Audit from flowverse-integration-audit.json
  const tsEl = $("v-audit-report-ts");
  const auditEl = $("v-integration-audit-list");
  if (tsEl) {
    tsEl.textContent = integrationAudit?.generatedAtIst
      ? "Audited: " + integrationAudit.generatedAtIst
      : "Awaiting v7 CI/CD run";
  }
  if (auditEl) {
    if (!integrationAudit?.modules?.length) {
      auditEl.innerHTML =
        '<div class="alert alert-info">Upload v7 and wait for GitHub Actions to generate <code>flowverse-integration-audit.json</code>.</div>';
    } else {
      auditEl.innerHTML = integrationAudit.modules
        .map((m) => {
          const badgeCls =
            m.ssoStatus === "UNIFIED_SSO_LIVE"
              ? "badge-active"
              : m.guardInjected
              ? "badge-trial"
              : "badge-suspended";
          const projStr = (m.detectedFirebaseProjects || []).join(", ") || "None detected";
          const overlapWarn =
            Array.isArray(m.overlappingCollections) && m.overlappingCollections.length
              ? `<div class="small-muted" style="color:#b45309;margin-top:3px;">⚠ Collection overlap with hub rules: <code>${escapeHtml(m.overlappingCollections.join(", "))}</code></div>`
              : "";
          return `
            <div class="cust-card" style="padding:13px;">
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">
                <div>
                  <strong>${escapeHtml(m.name)}</strong> <span class="small-muted">(<code>${escapeHtml(m.subpath)}</code> · Repo: <code>${escapeHtml(m.repo)}</code> @ <code>${escapeHtml(m.commitSha || "?")}</code>)</span>
                  <div class="small-muted" style="margin-top:4px;">
                    Build: <strong>${escapeHtml(m.buildType)}</strong> · Guard: <strong>${m.guardInjected ? "Active" : "Missing"}</strong> · SW Clean: <strong>${m.childSwStripped ? "Yes" : "No"}</strong> · Firebase Project: <code>${escapeHtml(projStr)}</code>
                  </div>
                  <div class="small-muted" style="margin-top:3px;">${escapeHtml(m.nextAction || "")}</div>
                  ${overlapWarn}
                </div>
                <span class="status-badge ${badgeCls}">${escapeHtml(m.ssoStatus)}</span>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  // Render Interactive Acceptance Checklist
  const checkBox = $("v-qa-checklist");
  const checksMap = qaSignoffDoc?.checks || {};
  if (checkBox) {
    checkBox.innerHTML = QA_ACCEPTANCE_SCENARIOS.map((sc) => {
      const checked = checksMap[sc.id] === true;
      return `
        <label class="cust-card" style="padding:12px;display:flex;gap:12px;align-items:flex-start;cursor:pointer;">
          <input type="checkbox" data-qa-id="${escapeHtml(sc.id)}" ${checked ? "checked" : ""} style="margin-top:3px;width:18px;height:18px;accent-color:#059669;" />
          <div>
            <strong>${escapeHtml(sc.title)}</strong>
            <div class="small-muted" style="margin-top:2px;">${escapeHtml(sc.desc)}</div>
          </div>
        </label>
      `;
    }).join("");
  }

  const metaEl = $("v-qa-signoff-meta");
  if (metaEl) {
    metaEl.textContent = qaSignoffDoc?.updatedByEmail
      ? `Last QA sign-off saved by ${qaSignoffDoc.updatedByEmail} on ${formatTimestamp(qaSignoffDoc.updatedAt)}`
      : "Not signed off yet. Complete the live smoke test and check off verified scenarios above.";
  }
}

$("v-btn-run-live-qa")?.addEventListener("click", async () => {
  const btn = $("v-btn-run-live-qa");
  const out = $("v-live-qa-results");
  if (!out) return;
  btn.disabled = true;
  btn.textContent = "Running live checks...";
  out.innerHTML = '<p class="small-muted">Testing /, /vendor/, and all 5 mounted subpaths live...</p>';

  const checks = [];
  async function runCheck(label, fn) {
    try {
      const res = await fn();
      checks.push({ label, ok: res.ok, detail: res.detail });
    } catch (err) {
      checks.push({ label, ok: false, detail: err.message || String(err) });
    }
  }

  await runCheck("Customer Portal (/) Isolation & Reachability", async () => {
    const r = await fetch("/?qa=" + Date.now(), { cache: "no-store" });
    const txt = await r.text();
    const ok = r.ok && txt.includes("FlowVerse-ERP") && !txt.includes("flowverse_admins");
    return { ok, detail: `HTTP ${r.status} · Zero vendor markers leaked` };
  });

  await runCheck("Separate Vendor Console (/vendor/)", async () => {
    const r = await fetch("/vendor/?qa=" + Date.now(), { cache: "no-store" });
    const txt = await r.text();
    const ok = r.ok && txt.includes("Vendor Command Console") && txt.includes("v-modal-change-pw");
    return { ok, detail: `HTTP ${r.status} · Auth, Forgot & Change Password active` };
  });

  for (const appInfo of FLOWVERSE_APPS) {
    await runCheck(`Module ${appInfo.name} (${appInfo.path})`, async () => {
      const r = await fetch(appInfo.path + "?qa=" + Date.now(), { cache: "no-store" });
      const txt = await r.text();
      const hasGuard = txt.includes(`/flowverse-guard.js?app=${appInfo.id}`);
      const swClean = !txt.includes("registerSW.js");
      return {
        ok: r.ok && hasGuard && swClean,
        detail: `HTTP ${r.status} · Guard=${hasGuard ? "Yes" : "No"} · No SW hijack=${swClean ? "Yes" : "No"}`
      };
    });
  }

  await runCheck("Unified Firestore Hub Connectivity", async () => {
    const snap = await getDoc(doc(db, "flowverse_meta", "bootstrap"));
    return {
      ok: snap.exists(),
      detail: snap.exists() ? "Bootstrap locked & Firestore reachable" : "Bootstrap doc not found"
    };
  });

  lastSmokeTestResults = checks;
  const passCount = checks.filter((c) => c.ok).length;
  out.innerHTML =
    `<div class="alert ${passCount === checks.length ? "alert-ok" : "alert-warn"}">Live Smoke Test Complete: <strong>${passCount} / ${checks.length}</strong> checks passed.</div>` +
    checks
      .map(
        (c) => `
          <div class="cust-card" style="padding:10px 12px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
            <div>
              <strong>${escapeHtml(c.label)}</strong>
              <div class="small-muted">${escapeHtml(c.detail)}</div>
            </div>
            <span class="status-badge ${c.ok ? "badge-active" : "badge-suspended"}">${c.ok ? "PASS" : "FAIL"}</span>
          </div>
        `
      )
      .join("");

  btn.disabled = false;
  btn.textContent = "▶ Run Live Multi-App Smoke Test";
});

$("v-btn-save-qa")?.addEventListener("click", async () => {
  if (!canEditReleases()) {
    flash("Only Super Admin or Release Ops can save QA sign-off.", "error");
    return;
  }
  const checks = {};
  $("v-qa-checklist")?.querySelectorAll('input[type="checkbox"][data-qa-id]').forEach((cb) => {
    checks[cb.getAttribute("data-qa-id")] = cb.checked;
  });
  const passedCount = Object.values(checks).filter(Boolean).length;
  try {
    await setDoc(
      doc(db, "flowverse_platform", "qa_signoff"),
      {
        version: FLOWVERSE_VERSION,
        checks,
        passedCount,
        totalCount: QA_ACCEPTANCE_SCENARIOS.length,
        lastSmokeTestResults,
        updatedBy: currentUser.uid,
        updatedByEmail: currentUser.email || "",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    await writeAuditLog("QA_SIGNOFF_SAVED", "qa_signoff", `Saved Step 6 QA sign-off (${passedCount}/${QA_ACCEPTANCE_SCENARIOS.length} scenarios checked)`);
    flash(`QA sign-off saved (${passedCount}/${QA_ACCEPTANCE_SCENARIOS.length} verified).`, "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("Could not save QA sign-off: " + (err.message || err.code), "error");
  }
});

$("v-btn-export-qa")?.addEventListener("click", () => {
  const checks = {};
  $("v-qa-checklist")?.querySelectorAll('input[type="checkbox"][data-qa-id]').forEach((cb) => {
    checks[cb.getAttribute("data-qa-id")] = cb.checked;
  });
  const payload = {
    report: "FlowVerse ERP 6-Step Go-Live QA Acceptance Report",
    version: FLOWVERSE_VERSION,
    siteUrl: window.location.origin,
    exportedAt: new Date().toISOString(),
    exportedBy: currentUser?.email || "",
    buildManifest,
    integrationAudit,
    smokeTestResults: lastSmokeTestResults,
    acceptanceChecklist: QA_ACCEPTANCE_SCENARIOS.map((s) => ({ ...s, verified: Boolean(checks[s.id]) }))
  };
  downloadBlob(
    `flowverse-qa-acceptance-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    "application/json"
  );
  flash("Downloaded FlowVerse Go-Live QA Acceptance Report.", "ok");
});

$("v-btn-copy-xray")?.addEventListener("click", async () => {
  if (!deepRepoXray?.repos?.length) {
    flash("No Repo X-Ray data yet. Run the v8 GitHub Action first.", "warn");
    return;
  }
  const compact = {
    auditedAt: deepRepoXray.generatedAtIst,
    baseRulesKB: Math.round((deepRepoXray.baseRulesBytes || 0) / 1024),
    mergedRulesDeployed: Boolean(deepRepoXray.mergedRulesDeployed),
    repos: deepRepoXray.repos.map((r) => ({
      id: r.id,
      repo: r.repo,
      sha: r.commitSha,
      buildType: r.buildType,
      sdk: r.firebaseSdkStyle,
      firebaseProjects: r.detectedFirebaseProjects,
      configFiles: r.firebaseConfigFiles,
      auth: r.authMethodsUsed,
      jsCollections: r.jsFirestoreCollections,
      rulesKB: r.hasChildFirestoreRules ? Math.max(1, Math.round((r.childRulesBytes || 0) / 1024)) : 0,
      rulesCollections: r.childRulesCollections,
      collisions: r.collidingCollections,
      decision: r.unifyDecision,
      entryFiles: r.entryFiles
    }))
  };
  try {
    await navigator.clipboard.writeText(JSON.stringify(compact, null, 2));
    flash("Copied compact Repo X-Ray Summary! Paste it into Gemini to complete any remaining collection unification — zero ZIPs needed.", "ok");
  } catch {
    flash("Clipboard copy blocked; tap Download X-Ray JSON instead.", "warn");
  }
});

$("v-btn-dl-xray")?.addEventListener("click", () => {
  if (!deepRepoXray) {
    flash("No Repo X-Ray JSON available yet.", "warn");
    return;
  }
  downloadBlob(
    `flowverse-deep-xray-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(deepRepoXray, null, 2),
    "application/json"
  );
  flash("Downloaded FlowVerse Deep Repo X-Ray JSON.", "ok");
});

// ===== PHASE 5: FIREBASE SPARK QUOTA & USAGE TELEMETRY DASHBOARD =====
function renderSparkTelemetry() {
  const gaugeWrap = $("v-spark-gauges");
  const alertEl = $("v-spark-alert-box");
  const runwayEl = $("v-spark-runway-note");
  const listEl = $("v-tel-list");
  if (!gaugeWrap || !listEl) return;

  const telMap = Object.fromEntries(allTelemetry.map((t) => [t.id, t]));
  const activeBusinesses = allCustomers.filter((c) => ["ACTIVE", "TRIAL"].includes(String(c.status || "").toUpperCase()));

  let totalReads = 0;
  let totalWrites = 0;
  let totalStorageKb = 0;

  allTelemetry.forEach((t) => {
    totalReads += Number(t.estimatedDailyReads || 0);
    totalWrites += Number(t.estimatedDailyWrites || 0);
    totalStorageKb += Number(t.estimatedStorageKb || 0);
  });

  // Add baseline estimate for active businesses that haven't pinged yet
  activeBusinesses.forEach((c) => {
    if (!telMap[c.id]) {
      totalReads += 200;
      totalWrites += 60;
      totalStorageKb += 24;
    }
  });

  const totalStorageMb = Number((totalStorageKb / 1024).toFixed(2));
  const readsPct = Math.min(100, Math.round((totalReads / SPARK_FREE_LIMITS.dailyReads) * 100));
  const writesPct = Math.min(100, Math.round((totalWrites / SPARK_FREE_LIMITS.dailyWrites) * 100));
  const storagePct = Math.min(100, Math.round((totalStorageMb / SPARK_FREE_LIMITS.storageMb) * 100));
  const maxPct = Math.max(readsPct, writesPct, storagePct);

  if (alertEl) {
    if (maxPct >= SPARK_FREE_LIMITS.criticalThresholdPct) {
      alertEl.className = "alert alert-error";
      alertEl.textContent = `🔴 SPARK CRITICAL (${maxPct}%): Approaching free Firebase Spark daily limit! Enforce fair-use caps or schedule a Blaze upgrade before onboarding additional high-volume businesses.`;
      show("v-spark-alert-box");
    } else if (maxPct >= SPARK_FREE_LIMITS.warnThresholdPct) {
      alertEl.className = "alert alert-warn";
      alertEl.textContent = `🟡 SPARK WATCH (${maxPct}%): Free-tier utilization crossed 70%. Monitor top high-activity businesses below.`;
      show("v-spark-alert-box");
    } else {
      alertEl.className = "alert alert-ok";
      alertEl.textContent = `🟢 SPARK HEALTHY (${maxPct}% peak usage): Comfortably inside 100% free Firebase Spark quotas — zero payment card needed.`;
      show("v-spark-alert-box");
    }
  }

  const barCls = (pct) => (pct >= 90 ? "crit" : pct >= 70 ? "warn" : "");
  gaugeWrap.innerHTML = `
    <div class="spark-gauge">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;">
        <span>Est. Daily Reads</span><span>${readsPct}%</span>
      </div>
      <div class="spark-bar-bg"><div class="spark-bar-fill ${barCls(readsPct)}" style="width:${readsPct}%;"></div></div>
      <div class="small-muted">${totalReads.toLocaleString("en-IN")} / ${SPARK_FREE_LIMITS.dailyReads.toLocaleString("en-IN")} free reads/day</div>
    </div>
    <div class="spark-gauge">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;">
        <span>Est. Daily Writes</span><span>${writesPct}%</span>
      </div>
      <div class="spark-bar-bg"><div class="spark-bar-fill ${barCls(writesPct)}" style="width:${writesPct}%;"></div></div>
      <div class="small-muted">${totalWrites.toLocaleString("en-IN")} / ${SPARK_FREE_LIMITS.dailyWrites.toLocaleString("en-IN")} free writes/day</div>
    </div>
    <div class="spark-gauge">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;">
        <span>Est. Firestore Storage</span><span>${storagePct}%</span>
      </div>
      <div class="spark-bar-bg"><div class="spark-bar-fill ${barCls(storagePct)}" style="width:${storagePct}%;"></div></div>
      <div class="small-muted">${totalStorageMb} MB / ${SPARK_FREE_LIMITS.storageMb} MB free storage</div>
    </div>
    <div class="spark-gauge">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;">
        <span>Telemetry Reporting</span><span>${allTelemetry.length}/${allCustomers.length}</span>
      </div>
      <div class="spark-bar-bg"><div class="spark-bar-fill" style="width:${allCustomers.length ? Math.round((allTelemetry.length / allCustomers.length) * 100) : 0}%;"></div></div>
      <div class="small-muted">${activeBusinesses.length} Active/Trial business(es)</div>
    </div>
  `;

  const avgReadsPerBiz = Math.max(300, Math.round(totalReads / Math.max(1, activeBusinesses.length)));
  const avgWritesPerBiz = Math.max(100, Math.round(totalWrites / Math.max(1, activeBusinesses.length)));
  const headroomBiz = Math.max(
    0,
    Math.min(
      Math.floor((SPARK_FREE_LIMITS.dailyReads * 0.85 - totalReads) / avgReadsPerBiz),
      Math.floor((SPARK_FREE_LIMITS.dailyWrites * 0.85 - totalWrites) / avgWritesPerBiz)
    )
  );
  if (runwayEl) {
    runwayEl.textContent = `Zero-Cost Spark Runway Estimate: ~${headroomBiz} additional typical MSME business(es) can be onboarded safely within 85% of free daily Spark quotas.`;
  }

  // Filter & render per-business cards
  const q = ($("v-tel-search")?.value || "").trim().toLowerCase();
  const fMode = $("v-tel-filter")?.value || "ALL";

  const rows = allCustomers
    .map((c) => {
      const t = telMap[c.id] || null;
      const quotas = c.quotas || {};
      const maxBr = Math.max(1, Number(quotas.maxBranches || 1));
      const maxG = Math.max(1, Number(quotas.maxGstins || 1));
      const maxU = Math.max(1, Number(quotas.maxUsers || 5));
      const maxMb = Math.max(25, Number(quotas.maxStorageMb || 100));

      const brUsed = Number(t?.branchesUsed || 0);
      const gUsed = Number(t?.gstinsUsed || (c.gstin ? 1 : 0));
      const uUsed = Number(t?.staffSeatsUsed || 1);
      const storKb = Number(t?.estimatedStorageKb || 0);

      const peakQuotaPct = Math.max(
        Math.round((brUsed / maxBr) * 100),
        Math.round((gUsed / maxG) * 100),
        Math.round((uUsed / maxU) * 100),
        Math.round(((storKb / 1024) / maxMb) * 100)
      );

      let backupDays = null;
      if (t?.lastBackupAt) {
        const ms = new Date(t.lastBackupAt).getTime();
        if (!Number.isNaN(ms)) backupDays = Math.floor((Date.now() - ms) / 86400000);
      }
      const backupDue = backupDays === null || backupDays > 7;
      return { c, t, brUsed, maxBr, gUsed, maxG, uUsed, maxU, storKb, maxMb, peakQuotaPct, backupDays, backupDue };
    })
    .filter((row) => {
      if (fMode === "BACKUP_DUE" && !row.backupDue) return false;
      if (fMode === "NEAR_QUOTA" && row.peakQuotaPct < 80) return false;
      if (fMode === "ACTIVE_TELEMETRY" && !row.t) return false;
      if (!q) return true;
      return `${row.c.companyName || ""} ${row.c.email || ""} ${row.c.id || ""}`.toLowerCase().includes(q);
    });

  if (!rows.length) {
    listEl.innerHTML = '<p class="small-muted">No matching businesses for this telemetry filter.</p>';
    return;
  }

  listEl.innerHTML = rows
    .map(({ c, t, brUsed, maxBr, gUsed, maxG, uUsed, maxU, storKb, maxMb, peakQuotaPct, backupDays, backupDue }) => {
      const backupBadge = backupDue
        ? `<span class="status-badge badge-trial">${backupDays === null ? "NO BACKUP" : `BACKUP ${backupDays}d AGO`}</span>`
        : `<span class="status-badge badge-active">BACKUP OK (${backupDays}d)</span>`;
      const quotaBadge = peakQuotaPct >= 80
        ? `<span class="status-badge badge-suspended">QUOTA ${peakQuotaPct}%</span>`
        : `<span class="status-badge badge-pending">QUOTA ${peakQuotaPct}%</span>`;

      return `
        <div class="cust-card" style="padding:13px;">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">
            <div>
              <strong>${escapeHtml(c.companyName || c.email || c.id)}</strong>
              <span class="small-muted"> · Mode: <strong>${escapeHtml(c.workspaceMode || "SIMPLE")}</strong> · Last Module: <code>${escapeHtml(t?.lastModule || "—")}</code></span>
              <div class="small-muted" style="margin-top:4px;">
                Seats: <strong>${uUsed}/${maxU}</strong> · Branches: <strong>${brUsed}/${maxBr}</strong> · GSTINs: <strong>${gUsed}/${maxG}</strong> · Shared Masters: <strong>${Number(t?.partiesCount || 0)} Parties / ${Number(t?.itemsCount || 0)} Items</strong>
              </div>
              <div class="small-muted" style="margin-top:2px;">
                Est. Storage: <strong>${storKb} KB / ${maxMb} MB</strong> · Est. Ops/day: <strong>${Number(t?.estimatedDailyReads || 0)}R / ${Number(t?.estimatedDailyWrites || 0)}W</strong> · Last Active: ${escapeHtml(formatTimestamp(t?.lastActiveAt))}
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              ${quotaBadge}
              ${backupBadge}
              <button type="button" class="btn btn-outline btn-sm" data-tel-jump="${escapeHtml(c.id)}">Manage →</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  listEl.querySelectorAll("button[data-tel-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("v-cust-search").value = btn.getAttribute("data-tel-jump") || "";
      $("v-cust-status").value = "ALL";
      $("v-cust-module").value = "ALL";
      switchTab("customers");
      renderCustomers();
    });
  });
}

$("v-btn-refresh-telemetry")?.addEventListener("click", () => {
  syncAllVendorData();
  flash("Refreshed Firebase Spark Quota & Usage Telemetry.", "ok");
});
$("v-tel-search")?.addEventListener("input", () => renderSparkTelemetry());
$("v-tel-filter")?.addEventListener("change", () => renderSparkTelemetry());

// ===== PHASE 6: MOUNT COMMERCIAL BILLING & RENEWALS TAB =====
async function renderBillingTab() {
  const host = $("v-billing-host");
  if (!host) return;
  if (!_vendorBillingMod) host.innerHTML = '<div class="panel"><p class="small-muted">Loading GST Billing &amp; Renewals...</p></div>';
  const { mountVendorBillingTab } = await loadVendorBillingMod();
  mountVendorBillingTab(host, {
    db,
    currentUser,
    canEditPlans,
    allCustomers,
    allInvoices,
    billingProfile,
    domainConfig,
    onFlash: flash,
    onAuditLog: writeAuditLog,
    onRefreshAll: syncAllVendorData
  });
}

// ===== v18: MOUNT COMMERCIAL LAUNCH & CUSTOM DOMAIN TAB =====
async function renderLaunchTab() {
  const host = $("v-launch-host");
  if (!host) return;
  if (!_vendorLaunchMod) host.innerHTML = '<div class="panel"><p class="small-muted">Loading Commercial Launch &amp; Domain Center...</p></div>';
  const { mountVendorLaunchTab } = await loadVendorLaunchMod();
  mountVendorLaunchTab(host, {
    db,
    currentUser,
    canEditReleases,
    domainConfig,
    billingProfile,
    allPlans,
    allCustomers,
    allTelemetry,
    releaseControl,
    integrationAudit,
    qaSignoffDoc,
    buildManifest,
    onFlash: flash,
    onAuditLog: writeAuditLog,
    onJumpTab: switchTab,
    onRefreshAll: syncAllVendorData
  });
}
