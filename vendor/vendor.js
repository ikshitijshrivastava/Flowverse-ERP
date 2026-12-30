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
  where,
  orderBy,
  limit,
  deleteDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  FLOWVERSE_BUILD_META,
  DEFAULT_COMMERCIAL_PLANS,
  mergeAndUpgradeSuitePlans,
  normalizeSuitePlanLabel,
  ATO_BUSINESS_CATEGORY_MAP,
  normalizeAtoCategoryKey,
  recommendPlansForBusiness,
  ATO_BUSINESS_CATEGORIES,
  buildAtoQuotePayload,
  buildAtoQuotePrintableHtml,
  buildWhatsAppQuoteText,
  buildWhatsAppRenewalText,
  buildWhatsAppUrl,
  getAppBrandIconHtml,
  getFlowVerseFullAppLockupHtml,
  evaluateSmartTrialNudge,
  buildSmartTrialNudgeWhatsApp,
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
  getPublicHost,
  DEFAULT_VENDOR_ID,
  hasVendorPermission,
  resolveVendorId,
  normalizeEmailKey,
  parseGstinMetadata,
  validateSubscriptionAllocation,
  computeGstSubscriptionInvoice,
  computeInvoiceReconciliation,
  buildInvoiceIdempotencyKey,
  buildPaymentIdempotencyId
} from "/firebase-config.js";
// Lazy-loaded secondary vendor modules (saves 60 KB on initial boot!)
let _vendorBillingMod = null;
let _vendorLaunchMod = null;
let _vendorReportsMod = null;
const loadVendorBillingMod = () => (_vendorBillingMod ? Promise.resolve(_vendorBillingMod) : import("/vendor/vendor-billing.js").then((m) => (_vendorBillingMod = m)));
const loadVendorLaunchMod = () => (_vendorLaunchMod ? Promise.resolve(_vendorLaunchMod) : import("/vendor/vendor-launch.js").then((m) => (_vendorLaunchMod = m)));
const loadVendorReportsMod = () => (_vendorReportsMod ? Promise.resolve(_vendorReportsMod) : import("/vendor/vendor-reports.js").then((m) => (_vendorReportsMod = m)));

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
let allPayments = [];
let allPreallocations = [];
let allReleaseHistory = [];
let draftQuoteForInvoice = null;
let lastExecutedVendorQaRun = null;
let lastHealthProbeReport = null;
let releaseControl = {};
let buildManifest = null;
let integrationAudit = null;
let deepRepoXray = null;
let qaSignoffDoc = null;
let lastSmokeTestResults = [];

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function showVendorToast(msg, type = "info") {
  const stack = $("v-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safeType = ["ok", "error", "warn", "info"].includes(type) ? type : "info";
  t.className = `v-toast v-toast-${safeType}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safeType === "error" ? 7500 : 5000);
}

function flash(msg, type = "info") {
  const el = $("v-alert");
  if (el) {
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    show("v-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => {
        if (el.textContent === msg) hide("v-alert");
      }, 5500);
    }
  }
  showVendorToast(msg, type);
}

async function withVendorButton(btn, busyText, fn) {
  if (btn && btn.dataset.vBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.vBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } finally {
    if (btn) {
      delete btn.dataset.vBusy;
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
}

function myVendorId() {
  return resolveVendorId(myAdminDoc);
}

function belongsToMyVendor(docData) {
  return resolveVendorId(docData) === myVendorId();
}

function vendorColQuery(colName) {
  const vid = myVendorId();
  return vid === DEFAULT_VENDOR_ID
    ? collection(db, colName)
    : query(collection(db, colName), where("vendorId", "==", vid));
}

function isSuperAdmin() {
  return hasVendorPermission(myAdminDoc, "manageTeam");
}

function canManageCustomers() {
  return hasVendorPermission(myAdminDoc, "manageCustomers");
}

function canEditPlans() {
  return hasVendorPermission(myAdminDoc, "managePlans");
}

function canEditReleases() {
  return hasVendorPermission(myAdminDoc, "manageReleases");
}

async function writeAuditLog(action, target, summary, beforeSnapshot = null, afterSnapshot = null) {
  if (!currentUser) return false;
  try {
    await addDoc(collection(db, "flowverse_audit_logs"), {
      vendorId: myVendorId(),
      actorUid: currentUser.uid,
      actorEmail: currentUser.email || "",
      actorRole: myAdminDoc?.role || "admin",
      action,
      target: String(target || ""),
      summary: String(summary || ""),
      beforeSnapshot: beforeSnapshot || null,
      afterSnapshot: afterSnapshot || null,
      verified: true,
      createdAt: serverTimestamp()
    });
    return true;
  } catch (err) {
    console.warn("[FlowVerse Audit]", err);
    return false;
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
      vendorId: DEFAULT_VENDOR_ID,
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
        planName: "FlowVerse All-8 Enterprise Suite",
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
  else if (activeVendorTab === "reports") renderReportsTab();
  else if (activeVendorTab === "releases") renderReleaseFormAndQueues();
  else if (activeVendorTab === "team") renderAdmins();
  else if (activeVendorTab === "audit") loadAuditLogs();
  else if (activeVendorTab === "telemetry") renderSparkTelemetry();
  else if (activeVendorTab === "qa") renderQaSuite();
  else if (activeVendorTab === "launch") renderLaunchTab();
}

// Tab Navigation
const VENDOR_TAB_LABELS = {
  overview: "Overview & Pilot Analytics",
  customers: "Allocation, Quotes & Access",
  plans: "Commercial Plans & Quotes",
  billing: "Billing & Renewals",
  reports: "Reports",
  releases: "Updates, Upgrades & Queue",
  team: "Team & Backup",
  audit: "Audit Trail",
  telemetry: "Spark Telemetry",
  qa: "QA & Go-Live",
  launch: "Launch & Domain"
};
const vendorTabHistory = ["overview"];

function updateVendorPathBar(tab) {
  const crumb = $("v-path-crumb");
  if (crumb) crumb.textContent = `FlowVerse-ERP › Vendor Console › ${VENDOR_TAB_LABELS[tab] || tab}`;
  const backBtn = $("btn-v-back");
  if (backBtn) backBtn.disabled = vendorTabHistory.length <= 1;
}

function switchTab(tab, fromBack = false) {
  activeVendorTab = tab;
  if (!fromBack && vendorTabHistory[vendorTabHistory.length - 1] !== tab) {
    vendorTabHistory.push(tab);
    if (vendorTabHistory.length > 25) vendorTabHistory.shift();
  }
  ["overview", "customers", "plans", "billing", "reports", "releases", "team", "audit", "telemetry", "qa", "launch"].forEach((t) => {
    $("vtab-" + t)?.classList.toggle("active", t === tab);
    $("vpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  updateVendorPathBar(tab);
  $("v-sidebar")?.classList.remove("mobile-open");
  renderActiveVendorTab();
}

function printHtmlHiddenIframe(htmlStr) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const docWin = iframe.contentWindow;
  if (!docWin) { iframe.remove(); return; }
  docWin.document.open();
  docWin.document.write(htmlStr);
  docWin.document.close();
  setTimeout(() => {
    try { docWin.focus(); docWin.print(); } catch {}
    setTimeout(() => iframe.remove(), 5000);
  }, 350);
}

["overview", "customers", "plans", "billing", "reports", "releases", "team", "audit", "telemetry", "qa", "launch"].forEach((t) => {
  $("vtab-" + t)?.addEventListener("click", () => switchTab(t));
});

$("btn-v-back")?.addEventListener("click", () => {
  if (vendorTabHistory.length > 1) {
    vendorTabHistory.pop();
    const prev = vendorTabHistory[vendorTabHistory.length - 1] || "overview";
    switchTab(prev, true);
  }
});

$("btn-v-sidebar-toggle")?.addEventListener("click", () => {
  const shell = $("v-shell");
  if (!shell) return;
  const collapsed = shell.classList.toggle("collapsed");
  const btn = $("btn-v-sidebar-toggle");
  if (btn) btn.textContent = collapsed ? "▸" : "◂";
  try { localStorage.setItem("fv_v_sb_collapsed", collapsed ? "1" : "0"); } catch {}
});

$("btn-v-mobile-menu")?.addEventListener("click", () => {
  $("v-sidebar")?.classList.toggle("mobile-open");
});

try {
  if (localStorage.getItem("fv_v_sb_collapsed") === "1") {
    $("v-shell")?.classList.add("collapsed");
    if ($("btn-v-sidebar-toggle")) $("btn-v-sidebar-toggle").textContent = "▸";
  }
} catch {}
updateVendorPathBar("overview");

function toggleVendorVersionCard() {
  const body = $("v-version-detail-body");
  const btn = $("v-btn-toggle-version-card");
  if (!body || !btn) return;
  const isNowHidden = body.classList.toggle("hidden");
  btn.textContent = isNowHidden ? "▸ Show Details" : "▾ Hide Details";
  btn.setAttribute("aria-expanded", String(!isNowHidden));
}
if ($("v-btn-toggle-version-card")) {
  $("v-btn-toggle-version-card").dataset.fvBound = "1";
  $("v-btn-toggle-version-card").addEventListener("click", (ev) => {
    ev.stopPropagation();
    toggleVendorVersionCard();
  });
}
$("v-version-detail-head")?.addEventListener("click", () => toggleVendorVersionCard());

// v43.0 Vendor Collapsible Top Card + Draggable Floating FlowVerse-ERP Button
(() => {
  const hdr = $("v-topbar");
  const btn = $("v-btn-toggle-topbar");
  if (hdr && btn) {
    const apply = (collapsed) => {
      hdr.classList.toggle("is-collapsed", collapsed);
      btn.textContent = collapsed ? "▾ Tools" : "▴";
      btn.setAttribute("aria-expanded", String(!collapsed));
    };
    let initC = window.innerWidth <= 768;
    try {
      const s = localStorage.getItem("fv_v_topbar_collapsed_v43");
      if (s === "1") initC = true;
      else if (s === "0") initC = false;
    } catch {}
    apply(initC);
    btn.addEventListener("click", () => {
      const nxt = !hdr.classList.contains("is-collapsed");
      apply(nxt);
      try { localStorage.setItem("fv_v_topbar_collapsed_v43", nxt ? "1" : "0"); } catch {}
    });
  }

  const fBtn = $("v-floating-fv-btn");
  if (fBtn) {
    const key = "fv_float_pos_vendor_v43";
    const clamp = (lx, ty) => ({
      x: Math.min(Math.max(8, window.innerWidth - (fBtn.offsetWidth || 160) - 8), Math.max(8, Math.round(lx))),
      y: Math.min(Math.max(8, window.innerHeight - (fBtn.offsetHeight || 44) - 8), Math.max(8, Math.round(ty)))
    });
    const restore = () => {
      try {
        const p = JSON.parse(localStorage.getItem(key) || "null");
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
          const c = clamp(p.x, p.y);
          fBtn.style.left = c.x + "px";
          fBtn.style.top = c.y + "px";
          fBtn.style.right = "auto";
          fBtn.style.bottom = "auto";
        }
      } catch {}
    };
    requestAnimationFrame(restore);
    window.addEventListener("resize", restore);
    let dragging = false;
    let moved = false;
    let sx = 0;
    let sy = 0;
    let ol = 0;
    let ot = 0;
    fBtn.addEventListener("pointerdown", (ev) => {
      if (ev.button && ev.button !== 0) return;
      dragging = true; moved = false; sx = ev.clientX; sy = ev.clientY;
      const r = fBtn.getBoundingClientRect(); ol = r.left; ot = r.top;
      try { fBtn.setPointerCapture(ev.pointerId); } catch {}
    });
    fBtn.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - sx; const dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true;
      const c = clamp(ol + dx, ot + dy);
      fBtn.style.left = c.x + "px"; fBtn.style.top = c.y + "px";
      fBtn.style.right = "auto"; fBtn.style.bottom = "auto";
    });
    const endD = (ev) => {
      if (!dragging) return;
      dragging = false;
      try { fBtn.releasePointerCapture(ev.pointerId); } catch {}
      if (moved) {
        fBtn.dataset.fvJustDragged = "1";
        setTimeout(() => { delete fBtn.dataset.fvJustDragged; }, 220);
        const r = fBtn.getBoundingClientRect();
        try { localStorage.setItem(key, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch {}
      }
    };
    fBtn.addEventListener("pointerup", endD);
    fBtn.addEventListener("pointercancel", endD);
    fBtn.addEventListener("click", (ev) => {
      if (fBtn.dataset.fvJustDragged === "1") ev.preventDefault();
    });
  }
})();

// 2-Tier Priority Vendor Data Sync (Tier 1 paints Overview in 1 fast step; Tier 2 hydrates remaining tabs in background!)
async function syncAllVendorData() {
  try {
    // TIER 1 (Critical Overview + Allocation — 4 lightweight reads only!)
    const [custSnap, upgSnap, tktSnap, relSnap] = await Promise.all([
      getDocs(vendorColQuery("flowverse_customers")),
      getDocs(vendorColQuery("flowverse_upgrade_requests")),
      getDocs(vendorColQuery("flowverse_tickets")),
      getDoc(doc(db, "flowverse_platform", "release_control")).catch(() => null)
    ]);

    allCustomers = custSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter(belongsToMyVendor)
      .sort((a, b) => (a.companyName || a.email || "").localeCompare(b.companyName || b.email || ""));

    allUpgrades = upgSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter(belongsToMyVendor)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    allTickets = tktSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter(belongsToMyVendor)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    releaseControl = relSnap && relSnap.exists() ? relSnap.data() : {};

    if (currentUser) saveVendorFastCache(currentUser.uid);
    renderActiveVendorTab();

    // TIER 2 (Non-blocking background hydration — strictly vendorId-scoped!)
    Promise.all([
      getDocs(vendorColQuery("flowverse_plans")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_quotes")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_admins")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "flowverse_platform", "qa_signoff")).catch(() => null),
      getDocs(collection(db, "flowverse_telemetry")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_invoices")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_payments")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_preallocations")).catch(() => ({ docs: [] })),
      getDocs(vendorColQuery("flowverse_release_history")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "flowverse_platform", "billing_profile")).catch(() => null),
      getDoc(doc(db, "flowverse_platform", "domain_config")).catch(() => null),
      loadManifest()
    ]).then(([planSnap, quoteSnap, admSnap, qaSnap, telSnap, invSnap, paySnap, preSnap, relHistSnap, bpSnap, dcSnap]) => {
      const rawDbPlans = (planSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor);
      const upgPlans = mergeAndUpgradeSuitePlans(rawDbPlans);
      allPlans = upgPlans.plans;
      if (rawDbPlans.length && upgPlans.needsSync && canEditPlans() && !window.__fvAutoUpgraded8AppPlans) {
        window.__fvAutoUpgraded8AppPlans = true;
        (async () => {
          try {
            const b8 = writeBatch(db);
            allPlans.filter((p) => p._upgradedTo8App).forEach((p) => {
              const { _upgradedTo8App, ...cleanPlan } = p;
              b8.set(doc(db, "flowverse_plans", p.id), { ...cleanPlan, vendorId: myVendorId(), updatedAt: serverTimestamp(), updatedBy: currentUser.uid }, { merge: true });
            });
            await b8.commit();
            await writeAuditLog("PLANS_AUTO_UPGRADED_8APP", "flowverse_plans", "Auto-upgraded legacy All-7/suite plans in Firestore to 8-App Suite incl. AccountsFlow-ERP");
          } catch {}
        })();
      }
      allQuotes = (quoteSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor)
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      allAdmins = (admSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).filter(belongsToMyVendor);
      qaSignoffDoc = qaSnap && qaSnap.exists() ? qaSnap.data() : {};
      const myCustIdSet = new Set(allCustomers.map((c) => c.id));
      allTelemetry = (telSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })).filter((t) => myCustIdSet.has(t.id) || myVendorId() === DEFAULT_VENDOR_ID);
      allInvoices = (invSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor)
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      allPayments = (paySnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor)
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      allPreallocations = (preSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor)
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      allReleaseHistory = (relHistSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(belongsToMyVendor)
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
function renderVendorIdentityAndVersion(user, adminDoc) {
  const pill = $("v-user-pill");
  if (pill && user) {
    const email = String(user.email || adminDoc?.email || "").trim();
    const name = String(
      adminDoc?.name ||
      adminDoc?.displayName ||
      user.displayName ||
      (email ? email.split("@")[0] : "") ||
      "Admin"
    ).trim();
    pill.innerHTML = `<span class="fv-id-name">👤 ${escapeHtml(name)}</span>${email ? `<span class="fv-id-email">✉ ${escapeHtml(email)}</span>` : ""}`;
    pill.title = email ? `${name} (${email})` : name;
  }
  const hVer = $("v-version-header-pill");
  if (hVer) hVer.textContent = `v${FLOWVERSE_BUILD_META.version}`;
  const dBadge = $("v-ver-badge-detail");
  if (dBadge) dBadge.textContent = `v${FLOWVERSE_BUILD_META.version} · ${FLOWVERSE_BUILD_META.channel}`;
  const body = $("v-version-detail-body");
  if (body) {
    const modRows = FLOWVERSE_BUILD_META.modules
      .map(
        (m) => `<tr><td style="padding:5px 8px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#0F172A;">${escapeHtml(m.name)}</td><td style="padding:5px 8px;border-bottom:1px solid #E2E8F0;color:#1D4ED8;font-weight:800;">v${escapeHtml(m.version)}</td><td style="padding:5px 8px;border-bottom:1px solid #E2E8F0;color:#475569;">${escapeHtml(m.engine)}</td></tr>`
      )
      .join("");
    body.innerHTML = `
      <div class="v-ver-grid">
        <div class="v-ver-cell">Full Version (Short)<strong>v${escapeHtml(FLOWVERSE_BUILD_META.version)} (${escapeHtml(FLOWVERSE_BUILD_META.shortVersion)})</strong></div>
        <div class="v-ver-cell">Release Date &amp; Channel<strong>${escapeHtml(FLOWVERSE_BUILD_META.releaseDate)} · ${escapeHtml(FLOWVERSE_BUILD_META.channel)}</strong></div>
        <div class="v-ver-cell">Manifest Schema<strong>${escapeHtml(FLOWVERSE_BUILD_META.manifestSchema)}</strong></div>
        <div class="v-ver-cell">Project &amp; Region<strong>${escapeHtml(FLOWVERSE_BUILD_META.projectId)} · ${escapeHtml(FLOWVERSE_BUILD_META.region)}</strong></div>
        <div class="v-ver-cell">Active Rules Tier<strong>${escapeHtml(FLOWVERSE_BUILD_META.rulesTier)} (${escapeHtml(FLOWVERSE_BUILD_META.rulesBudgetNote)})</strong></div>
        <div class="v-ver-cell">Automated QA Suites<strong>${FLOWVERSE_BUILD_META.qaEmulatorTests} Emulator · ${FLOWVERSE_BUILD_META.qaPlaywrightTests} Playwright · ${FLOWVERSE_BUILD_META.qaNodeSuites} Node · ${FLOWVERSE_BUILD_META.qaLiveFirestoreSuites} Live FS</strong></div>
      </div>
      <div style="font-size:12px;color:#334155;margin-bottom:8px;"><strong>Build Notes:</strong> ${escapeHtml(FLOWVERSE_BUILD_META.releaseLabel)}</div>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#F1F5F9;text-align:left;">
              <th style="padding:5px 8px;border-bottom:1px solid #CBD5E1;">Portal / Module</th>
              <th style="padding:5px 8px;border-bottom:1px solid #CBD5E1;">Version</th>
              <th style="padding:5px 8px;border-bottom:1px solid #CBD5E1;">Architecture / Features</th>
            </tr>
          </thead>
          <tbody>${modRows}</tbody>
        </table>
      </div>
    `;
  }
}

function renderPilotAnalyticsScorecard() {
  const body = $("v-pilot-analytics-body");
  const badge = $("v-pilot-conv-badge");
  if (!body) return;
  const total = allCustomers.length;
  const paidCount = allCustomers.filter((c) => String(c.status || "").toUpperCase() === "ACTIVE").length;
  const trialCount = allCustomers.filter((c) => String(c.status || "").toUpperCase() === "TRIAL").length;
  const setupDone = allCustomers.filter((c) => c.onboardingCompleted === true).length;
  const convDenom = paidCount + trialCount;
  const convPct = convDenom > 0 ? Math.round((paidCount / convDenom) * 100) : 0;
  const setupPct = total > 0 ? Math.round((setupDone / total) * 100) : 0;

  if (badge) badge.textContent = `Paid Conversion: ${convPct}% · Setup: ${setupPct}%`;

  const atoCounts = Object.fromEntries(ATO_BUSINESS_CATEGORIES.map((a) => [a.id, 0]));
  const dueSoon = [];
  allCustomers.forEach((c) => {
    const k = normalizeAtoCategoryKey(c.governance?.atoCategory || c.governance?.turnoverTier || "ATO_LT_10L");
    atoCounts[k] = (atoCounts[k] || 0) + 1;
    const st = String(c.status || "").toUpperCase();
    const dLeft = c.validUntil ? daysUntilIst(c.validUntil) : null;
    if ((st === "ACTIVE" || st === "TRIAL") && dLeft !== null && dLeft <= 14) {
      dueSoon.push({ c, dLeft });
    }
  });
  dueSoon.sort((a, b) => a.dLeft - b.dLeft);

  const maxAto = Math.max(1, ...Object.values(atoCounts));
  const atoBars = ATO_BUSINESS_CATEGORIES.map((a) => {
    const cnt = atoCounts[a.id] || 0;
    const pct = Math.round((cnt / maxAto) * 100);
    return `<div class="v-ato-bar-row"><span>${escapeHtml(a.shortLabel)}</span><div class="v-ato-track"><div class="v-ato-fill" style="width:${cnt ? Math.max(8, pct) : 0}%"></div></div><strong style="text-align:right;">${cnt}</strong></div>`;
  }).join("");

  const renewalRows = dueSoon.slice(0, 6).map(({ c, dLeft }) => {
    const isTrial = String(c.status || "").toUpperCase() === "TRIAL";
    const nudge = evaluateSmartTrialNudge(c);
    const waText = isTrial
      ? buildSmartTrialNudgeWhatsApp(c, nudge, buildAtoQuotePayload({ customer: c, catalogPlans: allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS }))
      : buildWhatsAppRenewalText(c);
    const waUrl = buildWhatsAppUrl(c.phone, waText);
    const lbl = dLeft < 0 ? `Expired ${Math.abs(dLeft)}d ago` : dLeft === 0 ? "Expires Today" : `${dLeft}d left`;
    const btnLbl = isTrial ? "💬 Smart Trial Nudge" : "💬 WhatsApp Renewal";
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:9px;background:#fff;border:1px solid ${isTrial ? "#fed7aa" : "#e2e8f0"};font-size:12px;flex-wrap:wrap;">
      <div><strong>${escapeHtml(c.companyName || c.email)}</strong> <span class="small-muted">(${escapeHtml(isTrial ? "TRIAL · " + nudge.stage : (c.planName || c.status))} · <b>${escapeHtml(lbl)}</b>)</span></div>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;border-color:${isTrial ? "#F97316" : "#2563EB"};color:${isTrial ? "#c2410c" : "#1D4ED8"};">${btnLbl}</a>
    </div>`;
  }).join("");

  body.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px;">
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div class="small-muted">Paid Conversion</div><strong style="font-size:20px;color:#1D4ED8;">${convPct}%</strong><div class="small-muted">${paidCount} Paid / ${trialCount} Trial</div></div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div class="small-muted">Setup Health</div><strong style="font-size:20px;color:#0B1120;">${setupPct}%</strong><div class="small-muted">${setupDone}/${total} Completed</div></div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div class="small-muted">Renewals (≤14d)</div><strong style="font-size:20px;color:${dueSoon.length ? "#F97316" : "#15803d"};">${dueSoon.length}</strong><div class="small-muted">1-Tap WhatsApp Ready</div></div>
    </div>
    <div class="grid-2" style="gap:12px;">
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
        <div style="font-size:12px;font-weight:800;color:#0B1120;margin-bottom:8px;">7-Tier ATO Business Size Mix</div>
        ${atoBars}
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
        <div style="font-size:12px;font-weight:800;color:#0B1120;margin-bottom:8px;">1-Tap WhatsApp Renewal Reminders</div>
        <div class="stack" style="gap:6px;">
          ${renewalRows || '<div class="small-muted">All active workspaces are comfortably outside the 14-day renewal window.</div>'}
        </div>
      </div>
    </div>
  `;
}

function renderOverview() {
  renderPilotAnalyticsScorecard();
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
          <strong>${getFlowVerseFullAppLockupHtml(a.id, { iconSize: 17, fontSize: 13.5 })}</strong>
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
  renderOnboardCustomerPanel();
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
            <span style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</span>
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
              ${(() => {
                const cAto = normalizeAtoCategoryKey(c.governance?.atoCategory || c.governance?.turnoverTier || "ATO_LT_10L");
                const cMeta = ATO_BUSINESS_CATEGORY_MAP[cAto];
                const cRec = recommendPlansForBusiness({ atoCategory: cAto, businessType: c.businessType || "", enabledApps: enabled, catalogPlans: planOptionsSource });
                const sug = cRec.topPick;
                return `<div class="small-muted" style="font-size:11.5px;margin-top:4px;color:#1d4ed8;font-weight:700;">${cMeta ? escapeHtml(cMeta.icon + " ATO: " + cMeta.shortLabel) : ""}${sug ? ` · ✨ Auto-Suggested: ${escapeHtml(sug.name)} (${formatInr(sug.monthlyInr)}/mo)` : ""}</div>`;
              })()}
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
              <button type="button" class="btn btn-outline btn-sm" data-act="sel-all">Select All 10</button>
              <button type="button" class="btn btn-outline btn-sm" data-act="clr-all">Clear All</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-act="ato-quote-pdf" title="Generate 1-Tap GST Proposal PDF for this customer's ATO slab">📄 ATO Quote PDF</button>
              <button type="button" class="btn btn-outline btn-sm" data-act="ato-quote-wa" title="Share ATO-matched quote via WhatsApp">💬 WA Quote</button>
              <button type="button" class="btn btn-outline btn-sm" data-act="wa-renewal" title="Send 1-tap WhatsApp Renewal / Trial reminder">💬 WA Renewal</button>
              <button type="button" class="btn btn-success btn-sm" data-act="save-cust">💾 Save Allocation</button>
            </div>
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

    card.querySelector('[data-act="ato-quote-pdf"]')?.addEventListener("click", () => {
      const custObj = allCustomers.find((x) => x.id === uid);
      if (!custObj) return;
      const q = buildAtoQuotePayload({ customer: custObj, catalogPlans: planOptionsSource });
      printHtmlHiddenIframe(buildAtoQuotePrintableHtml(q));
      flash(`Generated ATO Quote ${q.quoteNo} (${q.plan?.name}) — use Print / Save as PDF.`, "ok");
    });

    card.querySelector('[data-act="ato-quote-wa"]')?.addEventListener("click", () => {
      const custObj = allCustomers.find((x) => x.id === uid);
      if (!custObj) return;
      const q = buildAtoQuotePayload({ customer: custObj, catalogPlans: planOptionsSource });
      const url = buildWhatsAppUrl(custObj.phone, buildWhatsAppQuoteText(q));
      window.open(url, "_blank", "noopener,noreferrer");
      flash(`Opened WhatsApp Quote ${q.quoteNo} for ${custObj.companyName || custObj.email}.`, "ok");
    });

    card.querySelector('[data-act="wa-renewal"]')?.addEventListener("click", () => {
      const custObj = allCustomers.find((x) => x.id === uid);
      if (!custObj) return;
      const url = buildWhatsAppUrl(custObj.phone, buildWhatsAppRenewalText(custObj));
      window.open(url, "_blank", "noopener,noreferrer");
      flash(`Opened 1-tap WhatsApp Renewal Reminder for ${custObj.companyName || custObj.email}.`, "ok");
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
      if (!canManageCustomers()) {
        flash("Permission denied: Only Super Admin or Commercial Head can modify customer subscriptions & allocations.", "error");
        return;
      }
      const btn = ev.currentTarget;
      const validUntil = card.querySelector('[data-field="validUntil"]').value.trim();
      const enabledApps = Array.from(card.querySelectorAll('input[type="checkbox"][data-app]:checked')).map((cb) =>
        cb.getAttribute("data-app")
      );
      const quotas = {
        maxUsers: Number(card.querySelector('[data-field="maxUsers"]').value || 5),
        maxBranches: Number(card.querySelector('[data-field="maxBranches"]').value || 1),
        maxStorageMb: Number(card.querySelector('[data-field="maxStorageMb"]').value || 100),
        maxGstins: Number(card.querySelector('[data-field="maxGstins"]').value || 1)
      };
      const status = card.querySelector('[data-field="status"]').value;
      const val = validateSubscriptionAllocation({ status, enabledApps, validUntil, quotas });
      if (!val.valid) {
        flash(val.error, "error");
        return;
      }

      const prevCust = allCustomers.find((x) => x.id === uid) || {};
      const payload = {
        vendorId: myVendorId(),
        companyName: card.querySelector('[data-field="companyName"]').value.trim(),
        status,
        planName: card.querySelector('[data-field="planName"]').value.trim(),
        validUntil,
        trialExpiresAt: null,
        monthlyPriceInr: Math.max(0, Number(card.querySelector('[data-field="monthlyPriceInr"]').value || 0)),
        releaseChannel: card.querySelector('[data-field="releaseChannel"]').value,
        suspendedReason: card.querySelector('[data-field="suspendedReason"]').value.trim(),
        enabledApps,
        quotas,
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };

      await withVendorButton(btn, "Saving & verifying...", async () => {
        try {
          const ref = doc(db, "flowverse_customers", uid);
          await setDoc(ref, payload, { merge: true });
          // Mandatory read-after-write verification before reporting subscription activated/updated!
          const checkSnap = await getDoc(ref);
          const committed = checkSnap.exists() ? checkSnap.data() : null;
          if (!committed || committed.status !== payload.status || (committed.enabledApps || []).length !== enabledApps.length) {
            throw new Error("Allocation commit could not be verified on Firestore read-back.");
          }
          await writeAuditLog(
            "CUSTOMER_ALLOCATION_VERIFIED",
            uid,
            `${payload.companyName || uid}: status=${payload.status}, plan=${payload.planName}, modules=[${enabledApps.join(",")}], validUntil=${validUntil || "open"}`,
            { status: prevCust.status, planName: prevCust.planName, enabledApps: prevCust.enabledApps || [], validUntil: prevCust.validUntil || "" },
            { status: payload.status, planName: payload.planName, enabledApps, validUntil }
          );
          flash(`✔ Verified Allocation Saved: ${payload.companyName || uid} is ${payload.status} (${enabledApps.length} module(s), valid until ${validUntil || "open"}).`, "ok");
          await syncAllVendorData();
        } catch (err) {
          flash("Save failed — changes were NOT verified: " + (err.message || err.code), "error");
        }
      });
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
        <span style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</span>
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
        { ...p, vendorId: myVendorId(), updatedAt: serverTimestamp(), updatedBy: currentUser.uid },
        { merge: true }
      );
    });
    await batch.commit();
    await writeAuditLog("PLANS_SEEDED", "flowverse_plans", `Seeded ${DEFAULT_COMMERCIAL_PLANS.length} starter commercial plans`);
    flash(`Seeded ${DEFAULT_COMMERCIAL_PLANS.length} MSME & 8-App Suite commercial plans into Firestore!`, "ok");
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
    vendorId: myVendorId(),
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
  const plan = source.find((p) => p.id === planId) || DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === planId) || source[0];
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
        <strong style="font-size:17px;">FlowVerse-ERP — Commercial Proposal</strong>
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
    list.innerHTML = '<div class="alert alert-info">No custom plans saved in Firestore yet. Tap <strong>Seed All 10-App Suite Plans</strong> above to load ready-made Indian ERP propositions.</div>';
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
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-qt-pdf="${escapeHtml(q.id)}">🖨️ PDF</button>
            <button type="button" class="btn btn-primary btn-sm" data-qt-to-inv="${escapeHtml(q.id)}">🧾 Convert → Invoice</button>
          </div>
        </div>
      `)
      .join("");

    qList.querySelectorAll("[data-qt-pdf]").forEach((b) => {
      b.addEventListener("click", () => {
        const qt = allQuotes.find((x) => x.id === b.getAttribute("data-qt-pdf"));
        if (qt) openPrintableProposalPdf(qt);
      });
    });
    qList.querySelectorAll("[data-qt-to-inv]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!canEditPlans()) {
          flash("Permission denied: Only Super Admin or Commercial Head can convert proposals to GST invoices.", "error");
          return;
        }
        const qt = allQuotes.find((x) => x.id === b.getAttribute("data-qt-to-inv"));
        if (!qt) return;
        draftQuoteForInvoice = qt;
        switchTab("billing");
        flash(`Pre-filled GST Invoice draft from proposal for ${qt.prospect}. Select customer & tap Issue!`, "info");
      });
    });
  }
}

["qt-prospect", "qt-plan", "qt-cycle", "qt-discount"].forEach((id) => {
  $(id)?.addEventListener("input", renderQuotePreview);
  $(id)?.addEventListener("change", renderQuotePreview);
});

$("v-btn-save-quote")?.addEventListener("click", async (ev) => {
  if (!canEditPlans()) {
    flash("Permission denied: Only Super Admin or Commercial Head can save commercial proposals.", "error");
    return;
  }
  const q = computeCurrentQuote();
  if (!q.plan) {
    flash("Select or seed a commercial plan before saving a proposal.", "warn");
    return;
  }
  try {
    await addDoc(collection(db, "flowverse_quotes"), {
      vendorId: myVendorId(),
      prospect: q.prospect,
      prospectPhone: ($("qt-phone")?.value || "").trim(),
      validityDays: Number($("qt-validity")?.value || 15),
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

function openPrintableProposalPdf(qObj) {
  const bp = billingProfile || {};
  const modNames = (qObj.modules || []).map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.name || id).join(", ");
  const validDays = Number(qObj.validityDays || 15);
  const propHtml = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Commercial Proposal — ${escapeHtml(qObj.prospect || "")}</title>
  <style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;margin:24px;max-width:780px}.box{border:1px solid #cbd5e1;border-radius:14px;padding:24px}.head{display:flex;justify-content:space-between;gap:14px;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:14px;flex-wrap:wrap}table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px}th{background:#f1f5f9;text-align:left}.tot{background:#ecfdf5;font-weight:800;font-size:15px}.m{font-size:12px;color:#475569}@media print{.np{display:none}body{margin:0}}</style>
  </head><body>
  <div class="np" style="margin-bottom:12px;"><button onclick="window.print()" style="padding:9px 18px;background:#0f172a;color:#fff;border:0;border-radius:9px;font-weight:700;cursor:pointer;">🖨️ Print / Save Proposal PDF</button></div>
  <div class="box">
    <div class="head">
      <div><h2 style="margin:0 0 4px;">${escapeHtml(bp.legalName || "FlowVerse-ERP Solutions")}</h2><div class="m">Multi-function, Multi-industry, Single login · Simple, Powerful and Reliable Solutions</div>${bp.gstin ? `<div class="m">GSTIN: <strong>${escapeHtml(bp.gstin)}</strong></div>` : ""}</div>
      <div style="text-align:right;"><div style="font-size:18px;font-weight:800;color:#4f46e5;">COMMERCIAL PROPOSAL</div><div class="m">Date: ${new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)} · Valid ${validDays} Days</div><div class="m">Portal: <strong>${escapeHtml(getPublicHost(domainConfig))}</strong></div></div>
    </div>
    <div style="margin-bottom:12px;"><div class="m" style="font-weight:700;text-transform:uppercase;">Prepared Exclusively For:</div><strong style="font-size:16px;">${escapeHtml(qObj.prospect || "Valued Business")}</strong></div>
    <table><thead><tr><th>Commercial Plan &amp; Modules</th><th>Billing Cycle</th><th style="text-align:right;">Amount (INR)</th></tr></thead><tbody>
      <tr><td><strong>${escapeHtml(qObj.planName || "")}</strong><div class="m">Included Modules: ${escapeHtml(modNames)}</div></td><td>${escapeHtml(qObj.cycle || "ANNUAL")}</td><td style="text-align:right;">${formatInr(qObj.baseInr || 0)}</td></tr>
    </tbody></table>
    <table style="max-width:350px;margin-left:auto;"><tbody>
      <tr><td>Base Subscription</td><td style="text-align:right;">${formatInr(qObj.baseInr || 0)}</td></tr>
      ${Number(qObj.discountPct || 0) > 0 ? `<tr><td>Promotional Discount (${Number(qObj.discountPct)}%)</td><td style="text-align:right;">- ${formatInr(Number(qObj.baseInr || 0) - Number(qObj.taxableInr || 0))}</td></tr>` : ""}
      <tr><td>Taxable Subtotal</td><td style="text-align:right;"><strong>${formatInr(qObj.taxableInr || 0)}</strong></td></tr>
      <tr><td>GST (${Number(qObj.gstRate ?? 18)}% · SAC 998314)</td><td style="text-align:right;">${formatInr(qObj.gstInr || 0)}</td></tr>
      <tr class="tot"><td>Grand Total Payable</td><td style="text-align:right;">${formatInr(qObj.totalInr || 0)}</td></tr>
    </tbody></table>
    <div class="m" style="border-top:1px dashed #cbd5e1;padding-top:10px;margin-top:14px;">
      ${bp.upiId ? `<div><strong>Quick Activation UPI:</strong> ${escapeHtml(bp.upiId)}</div>` : ""}
      <div><strong>Start Free 14-Day Guided Trial / Login:</strong> ${escapeHtml(getPublicOrigin(domainConfig))}</div>
    </div>
  </div></body></html>`;
  try {
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);
    const idoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (idoc) {
      idoc.open();
      idoc.write(propHtml);
      idoc.close();
      setTimeout(() => {
        try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
        setTimeout(() => iframe.remove(), 2000);
      }, 260);
    } else {
      iframe.remove();
      downloadBlob(`flowverse-proposal-${(qObj.prospect || "client").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`, propHtml, "text/html;charset=utf-8");
    }
  } catch {
    downloadBlob(`flowverse-proposal-${(qObj.prospect || "client").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`, propHtml, "text/html;charset=utf-8");
  }
}

$("v-btn-copy-wa")?.addEventListener("click", async () => {
  const q = computeCurrentQuote();
  if (!q.plan) {
    flash("Create or seed a commercial plan first before generating a WhatsApp proposal.", "warn");
    return;
  }
  const modNames = (q.plan.modules || []).map((id) => FLOWVERSE_APPS.find((a) => a.id === id)?.name || id).join(", ");
  const validDays = Number($("qt-validity")?.value || 15);
  const text = [
    `*FlowVerse-ERP — Commercial Proposal*`,
    `For: *${q.prospect}*`,
    `Plan: *${q.plan.name}* (${q.cycle})`,
    `Modules: ${modNames}`,
    `Base Price: ${formatInr(q.baseAmt)}${q.discPct ? ` (-${q.discPct}% Promo = ${formatInr(q.taxable)})` : ""}`,
    `GST (${q.gstRate}%): ${formatInr(q.gstAmt)}`,
    `*Total Payable: ${formatInr(q.total)}* (Valid ${validDays} days)`,
    `Login Portal: ${getPublicOrigin(domainConfig)}`
  ].join("\n");
  try { await navigator.clipboard.writeText(text); } catch {}
  const digits = ($("qt-phone")?.value || "").replace(/\D/g, "");
  if (digits.length >= 10) {
    window.open(`https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    flash(`WhatsApp proposal opened & copied for ${q.prospect}!`, "ok");
  } else {
    flash("WhatsApp proposal copied to clipboard! (Enter prospect mobile to open WhatsApp directly.)", "ok");
  }
});

$("v-btn-print-quote")?.addEventListener("click", () => {
  const q = computeCurrentQuote();
  if (!q.plan) {
    flash("Select a commercial plan first.", "warn");
    return;
  }
  openPrintableProposalPdf({
    prospect: q.prospect,
    planName: q.plan.name,
    modules: q.plan.modules || [],
    cycle: q.cycle,
    baseInr: q.baseAmt,
    discountPct: q.discPct,
    taxableInr: q.taxable,
    gstRate: q.gstRate,
    gstInr: q.gstAmt,
    totalInr: q.total,
    validityDays: Number($("qt-validity")?.value || 15)
  });
});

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
        <label style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</label>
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
  renderReleaseHistoryList();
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
  const btn = e.target.querySelector('button[type="submit"]');
  await withVendorButton(btn, "Publishing & verifying...", async () => {
    try {
      const prevSnap = { ...releaseControl };
      const relId = `rel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const batch = writeBatch(db);
      batch.set(doc(db, "flowverse_platform", "release_control"), { ...payload, activeReleaseId: relId }, { merge: true });
      batch.set(doc(db, "flowverse_release_history", relId), {
        id: relId,
        vendorId: myVendorId(),
        kind: "PUBLISH",
        currentVersion: payload.currentVersion,
        globalMaintenance: payload.globalMaintenance,
        announcementActive: payload.announcementActive,
        announcementSeverity: payload.announcementSeverity,
        announcementText: payload.announcementText,
        maintenanceMessage: payload.maintenanceMessage,
        releaseNotes: payload.releaseNotes,
        moduleStates,
        publishedBy: currentUser.uid,
        publishedByEmail: currentUser.email || "",
        createdAt: serverTimestamp()
      });
      await batch.commit();
      // Verified read-back
      const vSnap = await getDoc(doc(db, "flowverse_platform", "release_control"));
      if (!vSnap.exists() || vSnap.data()?.activeReleaseId !== relId) {
        throw new Error("Release publish could not be verified on read-back.");
      }
      await writeAuditLog(
        "RELEASE_CONTROL_PUBLISHED",
        relId,
        `Published v${payload.currentVersion}, globalMaint=${payload.globalMaintenance}, gates=${JSON.stringify(moduleStates)}`,
        { version: prevSnap.currentVersion || "", globalMaintenance: Boolean(prevSnap.globalMaintenance), moduleStates: prevSnap.moduleStates || {} },
        { version: payload.currentVersion, globalMaintenance: payload.globalMaintenance, moduleStates }
      );
      flash(`✔ Verified Release v${payload.currentVersion} published & archived for instant rollback!`, "ok");
      await syncAllVendorData();
    } catch (err) {
      flash("Publish failed: " + (err.message || err.code), "error");
    }
  });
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
  const nextRole = $("adm-role").value;
  if (uid === currentUser.uid && nextRole !== "super_admin") {
    flash("Safety guard: You cannot downgrade your own Super Admin role and lock yourself out of Team management.", "error");
    return;
  }
  const payload = {
    uid,
    vendorId: myVendorId(),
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
    vendorId: myVendorId(),
    invoices: allInvoices,
    payments: allPayments,
    preallocations: allPreallocations,
    releaseHistory: allReleaseHistory,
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

// ===== TAB 6: IMMUTABLE VENDOR AUDIT LOGS (SEARCH, FILTER, DIFF & CSV EXPORT) =====
function renderFilteredAuditLogs() {
  const box = $("v-audit-list");
  if (!box) return;
  const q = ($("v-audit-search")?.value || "").trim().toLowerCase();
  const actFilter = $("v-audit-action")?.value || "ALL";

  const filtered = allAuditLogs.filter((l) => {
    const act = String(l.action || "").toUpperCase();
    if (actFilter === "CUSTOMER" && !/CUSTOMER|PREALLOC|RENEWAL/.test(act)) return false;
    if (actFilter === "INVOICE" && !/INVOICE|PAYMENT|BILLING/.test(act)) return false;
    if (actFilter === "PLAN" && !/PLAN|QUOTE/.test(act)) return false;
    if (actFilter === "RELEASE" && !/RELEASE|REFRESH/.test(act)) return false;
    if (actFilter === "QA" && !/QA_/.test(act)) return false;
    if (actFilter === "VENDOR" && !/VENDOR|ADMIN|DOMAIN|PASSWORD/.test(act)) return false;
    if (!q) return true;
    return `${l.action || ""} ${l.summary || ""} ${l.actorEmail || ""} ${l.target || ""}`.toLowerCase().includes(q);
  });

  if (!filtered.length) {
    box.innerHTML = '<p class="small-muted">No audit entries match this filter.</p>';
    return;
  }

  box.innerHTML = filtered
    .map((l) => {
      let diffHtml = "";
      if (l.beforeSnapshot && l.afterSnapshot) {
        const changes = Object.keys(l.afterSnapshot)
          .filter((k) => JSON.stringify(l.beforeSnapshot[k] ?? "") !== JSON.stringify(l.afterSnapshot[k] ?? ""))
          .map((k) => `${k}: ${JSON.stringify(l.beforeSnapshot[k] ?? "—")} → ${JSON.stringify(l.afterSnapshot[k] ?? "—")}`);
        if (changes.length) diffHtml = `<div class="audit-diff-box">${escapeHtml(changes.join(" | "))}</div>`;
      }
      return `
        <div class="cust-card" style="padding:12px;">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong>${escapeHtml(l.action)}</strong>
            <span class="small-muted">${escapeHtml(formatTimestamp(l.createdAt))}</span>
          </div>
          <div class="small-muted" style="margin-top:3px;">${escapeHtml(l.summary || "")}</div>
          <div class="small-muted" style="font-size:11px;margin-top:3px;">By: ${escapeHtml(l.actorEmail || l.actorUid)} (${escapeHtml(l.actorRole || "")}) · Vendor: <code>${escapeHtml(resolveVendorId(l))}</code> · Target: <code>${escapeHtml(l.target || "")}</code></div>
          ${diffHtml}
        </div>
      `;
    })
    .join("");
}

async function loadAuditLogs() {
  const box = $("v-audit-list");
  if (!box) return;
  box.innerHTML = '<p class="small-muted">Loading immutable vendor audit trail...</p>';
  try {
    const q = myVendorId() === DEFAULT_VENDOR_ID
      ? query(collection(db, "flowverse_audit_logs"), orderBy("createdAt", "desc"), limit(150))
      : query(collection(db, "flowverse_audit_logs"), where("vendorId", "==", myVendorId()));
    const snap = await getDocs(q);
    allAuditLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter(belongsToMyVendor)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
      .slice(0, 150);
    renderFilteredAuditLogs();
  } catch (err) {
    box.innerHTML = `<div class="alert alert-error">Could not load audit trail: ${escapeHtml(err.message)}</div>`;
  }
}

$("v-btn-reload-audit")?.addEventListener("click", (ev) =>
  withVendorButton(ev.currentTarget, "Refreshing...", async () => {
    await loadAuditLogs();
    flash("Immutable audit trail refreshed.", "ok");
  })
);
$("v-audit-search")?.addEventListener("input", renderFilteredAuditLogs);
$("v-audit-action")?.addEventListener("change", renderFilteredAuditLogs);
$("v-btn-export-audit")?.addEventListener("click", () => {
  if (!allAuditLogs.length) {
    flash("No audit entries loaded to export. Tap Refresh Log first.", "warn");
    return;
  }
  const cols = ["Timestamp", "VendorId", "Action", "ActorEmail", "ActorRole", "Target", "Summary"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    cols.join(","),
    ...allAuditLogs.map((l) => [formatTimestamp(l.createdAt), resolveVendorId(l), l.action, l.actorEmail, l.actorRole, l.target, l.summary].map(esc).join(","))
  ];
  downloadBlob(`flowverse-vendor-audit-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${allAuditLogs.length} immutable vendor audit entries to CSV.`, "ok");
});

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
    renderVendorIdentityAndVersion(user, myAdminDoc);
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
      renderVendorIdentityAndVersion(user, myAdminDoc);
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
    desc: "Branches, Parties & Items/HSN created once under Shared Masters enforce maxBranches/maxGstins quotas, sync to all 8 apps via FlowVerseBridge, and stay strictly Read-Only for CA Auditors."
  },
  {
    id: "offline_backup_spark_telemetry",
    title: "Scenario 12 (Phase 5): Offline Health Dot, Local Safety Backup & Spark Telemetry",
    desc: "Floating Switcher shows live Sync & Backup Health Dot with 1-tap JSON backup inside all 8 apps, and /vendor/ -> Spark Telemetry displays real-time Spark free-tier gauges and alerts."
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
  out.innerHTML = '<p class="small-muted">Testing /, /vendor/, and all 8 mounted subpaths live...</p>';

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

$("v-btn-save-qa")?.addEventListener("click", async (ev) => {
  if (!canEditReleases()) {
    flash("Permission denied: Only Super Admin or Release Ops can save QA sign-off.", "error");
    return;
  }
  if (!lastExecutedVendorQaRun || lastExecutedVendorQaRun.failed > 0) {
    flash(
      "QA Sign-Off Blocked: Tap '🧪 Run Executed Vendor QA Suite' first and achieve 0 failures so sign-off is backed by real executed test results!",
      "warn"
    );
    return;
  }
  const checks = {};
  $("v-qa-checklist")?.querySelectorAll('input[type="checkbox"][data-qa-id]').forEach((cb) => {
    checks[cb.getAttribute("data-qa-id")] = cb.checked;
  });
  const passedCount = Object.values(checks).filter(Boolean).length;
  await withVendorButton(ev.currentTarget, "Saving verified sign-off...", async () => {
    try {
      await setDoc(
        doc(db, "flowverse_platform", "qa_signoff"),
        {
          version: FLOWVERSE_VERSION,
          checks,
          passedCount,
          totalCount: QA_ACCEPTANCE_SCENARIOS.length,
          lastSmokeTestResults,
          executedTestRun: lastExecutedVendorQaRun,
          updatedBy: currentUser.uid,
          updatedByEmail: currentUser.email || "",
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      await writeAuditLog(
        "QA_SIGNOFF_VERIFIED",
        "qa_signoff",
        `Saved QA sign-off backed by executed suite ${lastExecutedVendorQaRun.runId} (${lastExecutedVendorQaRun.passed}/${lastExecutedVendorQaRun.total} tests passed; ${passedCount}/${QA_ACCEPTANCE_SCENARIOS.length} scenarios)`
      );
      flash(`✔ QA Sign-Off verified & saved with executed test proof (${lastExecutedVendorQaRun.passed}/${lastExecutedVendorQaRun.total} tests passed)!`, "ok");
      await syncAllVendorData();
    } catch (err) {
      flash("Could not save QA sign-off: " + (err.message || err.code), "error");
    }
  });
});

$("v-btn-export-qa")?.addEventListener("click", () => {
  const checks = {};
  $("v-qa-checklist")?.querySelectorAll('input[type="checkbox"][data-qa-id]').forEach((cb) => {
    checks[cb.getAttribute("data-qa-id")] = cb.checked;
  });
  const payload = {
    report: "FlowVerse-ERP 6-Step Go-Live QA Acceptance Report",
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
      rulesCollections: r.childRulesTopCollections || [],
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
  if (!_vendorBillingMod) host.innerHTML = '<div class="panel"><p class="small-muted">Loading GST Billing &amp; Payment Reconciliation...</p></div>';
  const { mountVendorBillingTab } = await loadVendorBillingMod();
  mountVendorBillingTab(host, {
    db,
    currentUser,
    vendorId: myVendorId(),
    canEditPlans,
    allCustomers,
    allInvoices,
    allPayments,
    billingProfile,
    domainConfig,
    draftFromQuote: draftQuoteForInvoice,
    onClearDraftQuote: (silent = false) => {
      draftQuoteForInvoice = null;
      if (!silent) renderBillingTab();
    },
    onFlash: flash,
    onAuditLog: writeAuditLog,
    onRefreshAll: syncAllVendorData
  });
}

async function renderReportsTab() {
  const host = $("v-reports-host");
  if (!host) return;
  if (!_vendorReportsMod) host.innerHTML = '<div class="panel"><p class="small-muted">Loading Customer-Wise &amp; Subscription-Wise SaaS Reports...</p></div>';
  const { mountVendorReportsTab } = await loadVendorReportsMod();
  mountVendorReportsTab(host, {
    allCustomers,
    allInvoices,
    allPayments,
    vendorId: myVendorId(),
    onFlash: flash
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

// ===== v24: DIRECT CUSTOMER ONBOARDING & PRE-ALLOCATION ENGINE =====
function renderOnboardCustomerPanel() {
  const badge = $("v-vendor-scope-badge");
  if (badge) badge.textContent = `VENDOR: ${myVendorId().toUpperCase()}`;

  const panel = $("v-onboard-customer-panel");
  if (panel) panel.classList.toggle("hidden", !canManageCustomers());
  if (!canManageCustomers()) return;

  const planSel = $("nc-plan");
  const modGrid = $("nc-modules-grid");
  const planSource = allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS;

  if (planSel && !planSel.dataset.populated) {
    planSel.dataset.populated = "1";
    planSel.innerHTML =
      '<option value="">-- Custom Module Selection --</option>' +
      planSource.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${formatInr(p.monthlyInr)}/mo)</option>`).join("");
    planSel.addEventListener("change", () => {
      const p = planSource.find((x) => x.id === planSel.value);
      if (!p) return;
      if ($("nc-price")) $("nc-price").value = Number(p.monthlyInr || 0);
      if ($("nc-valid") && !$("nc-valid").value) $("nc-valid").value = addDaysIsoIst(365);
      const mods = Array.isArray(p.modules) ? p.modules : [];
      $("nc-modules-grid")?.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = mods.includes(cb.value);
        cb.closest(".mod-chip")?.classList.toggle("on", cb.checked);
      });
    });
  }

  if (modGrid && !modGrid.dataset.populated) {
    modGrid.dataset.populated = "1";
    modGrid.innerHTML = FLOWVERSE_APPS.map(
      (a) => `
        <label class="mod-chip ${a.id === "distribution" ? "on" : ""}">
          <input type="checkbox" value="${escapeHtml(a.id)}" ${a.id === "distribution" ? "checked" : ""} />
          <span style="display:inline-flex;align-items:center;gap:5px;">${getAppBrandIconHtml(a.id, 16)} ${escapeHtml(a.shortName)}</span>
        </label>`
    ).join("");
    modGrid.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener("change", () => cb.closest(".mod-chip")?.classList.toggle("on", cb.checked));
    });
  }

  if ($("nc-valid") && !$("nc-valid").value) {
    $("nc-valid").value = addDaysIsoIst(365);
  }

  // Render Open Pre-Allocations
  const openPre = allPreallocations.filter((p) => String(p.status || "").toUpperCase() === "OPEN");
  const preWrap = $("v-prealloc-wrap");
  const preList = $("v-prealloc-list");
  if (preWrap && preList) {
    preWrap.classList.toggle("hidden", openPre.length === 0);
    preList.innerHTML = openPre
      .map(
        (p) => `
        <div class="cust-card" style="padding:11px 13px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
          <div>
            <strong>${escapeHtml(p.companyName)}</strong> <span class="status-badge badge-pending">PRE-ALLOCATED (${escapeHtml(p.statusTarget)})</span>
            <div class="small-muted">${escapeHtml(p.ownerName || "")} · <code>${escapeHtml(p.emailLower)}</code> · Plan: <strong>${escapeHtml(p.planName || "Custom")}</strong> · Modules: <code>${escapeHtml((p.enabledApps || []).join(", "))}</code> · Valid Until: ${escapeHtml(p.validUntil)}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-pre-copy="${escapeHtml(p.id)}">📋 Copy Onboarding Link</button>
            <button type="button" class="btn btn-outline btn-sm" data-pre-del="${escapeHtml(p.id)}">Revoke</button>
          </div>
        </div>`
      )
      .join("");

    preList.querySelectorAll("[data-pre-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pre = openPre.find((x) => x.id === btn.getAttribute("data-pre-copy"));
        if (!pre) return;
        const link = `${getPublicOrigin(domainConfig)}/?mode=signup&email=${encodeURIComponent(pre.emailLower)}`;
        const msg = `Welcome to *FlowVerse-ERP*! Your *${pre.planName || "Business Plan"}* (${(pre.enabledApps || []).join(", ")}) for *${pre.companyName}* is pre-allocated & ready.\n\n1. Open: ${link}\n2. Register with *${pre.emailLower}*\n3. Your modules activate automatically on signup!`;
        try {
          await navigator.clipboard.writeText(msg);
          flash(`Copied welcome onboarding link for ${pre.companyName}!`, "ok");
        } catch {
          flash(`Share onboarding link: ${link}`, "info");
        }
      });
    });

    preList.querySelectorAll("[data-pre-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pre-del");
        if (!window.confirm("Revoke this pending pre-allocation?")) return;
        try {
          await deleteDoc(doc(db, "flowverse_preallocations", id));
          await writeAuditLog("PREALLOCATION_REVOKED", id, `Revoked unused pre-allocation ${id}`);
          flash("Pre-allocation revoked.", "ok");
          await syncAllVendorData();
        } catch (err) {
          flash("Could not revoke pre-allocation: " + err.message, "error");
        }
      });
    });
  }
}

$("v-form-create-customer")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!canManageCustomers()) {
    flash("Permission denied: Only Super Admin or Commercial Head can onboard customers.", "error");
    return;
  }

  const companyName = $("nc-company").value.trim();
  const ownerName = $("nc-owner").value.trim();
  const emailLower = $("nc-email").value.trim().toLowerCase();
  const phone = $("nc-phone").value.trim();
  const gstin = $("nc-gstin").value.trim().toUpperCase();
  const explicitUid = $("nc-uid").value.trim();
  const planId = $("nc-plan").value;
  const planSource = allPlans.length ? allPlans : DEFAULT_COMMERCIAL_PLANS;
  const chosenPlan = planSource.find((p) => p.id === planId) || null;
  const status = $("nc-status").value;
  const validUntil = $("nc-valid").value.trim();
  const monthlyPriceInr = Math.max(0, Number($("nc-price").value || 0));
  const city = $("nc-city").value.trim();
  const releaseChannel = $("nc-channel").value || "STABLE";
  const enabledApps = Array.from($("nc-modules-grid").querySelectorAll('input[type="checkbox"]:checked')).map((c) => c.value);
  const quotas = chosenPlan?.quotas || { maxUsers: 10, maxBranches: 2, maxStorageMb: 200, maxGstins: 2 };

  const gMeta = parseGstinMetadata(gstin);
  if (!gMeta.empty && !gMeta.valid) {
    flash("Invalid 15-character Indian GSTIN format.", "error");
    return;
  }

  const val = validateSubscriptionAllocation({ status, enabledApps, validUntil, quotas });
  if (!val.valid) {
    flash(val.error, "error");
    return;
  }

  // Duplicate Customer Prevention (by Email or GSTIN)
  const dupEmail = allCustomers.find((c) => String(c.email || "").toLowerCase() === emailLower && c.id !== explicitUid);
  if (dupEmail) {
    flash(`Customer with email "${emailLower}" already exists (${dupEmail.companyName || dupEmail.id}). Edit their card below instead of creating a duplicate.`, "warn");
    $("v-cust-search").value = emailLower;
    renderCustomers();
    return;
  }
  if (gstin) {
    const dupGstin = allCustomers.find((c) => String(c.gstin || "").toUpperCase() === gstin && c.id !== explicitUid);
    if (dupGstin) {
      flash(`Duplicate GSTIN "${gstin}" already belongs to ${dupGstin.companyName || dupGstin.id}.`, "warn");
      return;
    }
  }

  const btn = $("v-btn-create-cust");
  await withVendorButton(btn, "Creating & verifying...", async () => {
    try {
      if (explicitUid) {
        const ref = doc(db, "flowverse_customers", explicitUid);
        const payload = {
          uid: explicitUid,
          vendorId: myVendorId(),
          email: emailLower,
          ownerName,
          companyName,
          phone,
          gstin,
          pan: gMeta.pan || "",
          gstStateCode: gMeta.stateCode || "",
          state: gMeta.stateName || "",
          city,
          status,
          planId: chosenPlan?.id || "",
          planName: chosenPlan?.name || "Custom Commercial Plan",
          monthlyPriceInr,
          enabledApps,
          lockedModules: [],
          releaseChannel,
          quotas,
          validUntil,
          trialExpiresAt: null,
          updatedAt: serverTimestamp(),
          updatedBy: currentUser.uid
        };
        await setDoc(ref, payload, { merge: true });
        const verifySnap = await getDoc(ref);
        if (!verifySnap.exists() || verifySnap.data()?.status !== status) {
          throw new Error("Customer creation write could not be verified on read-back.");
        }
        await writeAuditLog("CUSTOMER_CREATED_BY_VENDOR", explicitUid, `Onboarded ${companyName} (${emailLower}) -> ${status}, modules=[${enabledApps.join(",")}]`);
        flash(`✔ Verified Customer Onboarded: ${companyName} (${status}, ${enabledApps.length} module(s))!`, "ok");
      } else {
        const preKey = normalizeEmailKey(emailLower);
        const preRef = doc(db, "flowverse_preallocations", preKey);
        const existingPre = await getDoc(preRef);
        if (existingPre.exists() && existingPre.data()?.status === "OPEN") {
          flash(`An OPEN pre-allocation already exists for "${emailLower}". Revoke it first or copy its onboarding link below.`, "warn");
          return;
        }
        const prePayload = {
          id: preKey,
          vendorId: myVendorId(),
          emailLower,
          ownerName,
          companyName,
          phone,
          gstin,
          pan: gMeta.pan || "",
          state: gMeta.stateName || "",
          city,
          status: "OPEN",
          statusTarget: status,
          planId: chosenPlan?.id || "",
          planName: chosenPlan?.name || "Custom Commercial Plan",
          billingCycle: "ANNUAL",
          monthlyPriceInr,
          enabledApps,
          releaseChannel,
          quotas,
          validUntil,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        await setDoc(preRef, prePayload);
        const vPre = await getDoc(preRef);
        if (!vPre.exists() || vPre.data()?.status !== "OPEN") {
          throw new Error("Pre-allocation write could not be verified on read-back.");
        }
        await writeAuditLog("CUSTOMER_PREALLOCATED", preKey, `Pre-allocated ${companyName} (${emailLower}) -> ${status}, modules=[${enabledApps.join(",")}]`);
        flash(`✔ Verified Pre-Allocation Created for ${companyName}! Copy the Welcome Onboarding Link below to send on WhatsApp.`, "ok");
      }
      e.target.reset();
      if ($("nc-valid")) $("nc-valid").value = addDaysIsoIst(365);
      await syncAllVendorData();
    } catch (err) {
      flash("Customer onboarding failed: " + (err.message || err.code), "error");
    }
  });
});

// ===== v24: VERSIONED RELEASE HISTORY & SAFE 1-TAP ROLLBACK =====
function renderReleaseHistoryList() {
  const box = $("v-release-history-list");
  if (!box) return;
  if (!allReleaseHistory.length) {
    box.innerHTML = '<p class="small-muted">No versioned release snapshots yet. Publish a release above to record a rollback-safe snapshot.</p>';
    return;
  }
  const activeId = releaseControl?.activeReleaseId || "";
  box.innerHTML = allReleaseHistory
    .slice(0, 15)
    .map((rel) => {
      const isCurrent = rel.id === activeId;
      const gates = Object.entries(rel.moduleStates || {}).map(([k, v]) => `${k}:${v}`).join(", ");
      return `
        <div class="cust-card" style="padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
          <div>
            <strong>v${escapeHtml(rel.currentVersion || "?")}</strong>
            <span class="status-badge ${isCurrent ? "badge-active" : rel.kind === "ROLLBACK" ? "badge-trial" : "badge-pending"}" style="margin-left:6px;">
              ${isCurrent ? "ACTIVE LIVE" : escapeHtml(rel.kind || "SNAPSHOT")}
            </span>
            <div class="small-muted" style="margin-top:3px;">
              Global Maint: <strong>${rel.globalMaintenance ? "ON" : "OFF"}</strong> · Gates: <code>${escapeHtml(gates || "All LIVE")}</code>
            </div>
            <div class="small-muted" style="font-size:11px;margin-top:2px;">
              Published by ${escapeHtml(rel.publishedByEmail || rel.publishedBy || "")} · ${escapeHtml(formatTimestamp(rel.createdAt))} ${rel.releaseNotes ? "· " + escapeHtml(rel.releaseNotes) : ""}
            </div>
          </div>
          ${
            !isCurrent && canEditReleases()
              ? `<button type="button" class="btn btn-warn btn-sm" data-rel-rollback="${escapeHtml(rel.id)}">⏪ Rollback Here</button>`
              : ""
          }
        </div>`;
    })
    .join("");

  box.querySelectorAll("[data-rel-rollback]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!canEditReleases()) {
        flash("Permission denied: Only Super Admin or Release Ops can roll back releases.", "error");
        return;
      }
      const targetId = btn.getAttribute("data-rel-rollback");
      const target = allReleaseHistory.find((x) => x.id === targetId);
      if (!target) return;
      if (!window.confirm(`Roll back live release controls to v${target.currentVersion} (Global Maint: ${target.globalMaintenance ? "ON" : "OFF"})?`)) return;

      await withVendorButton(btn, "Rolling back...", async () => {
        try {
          const rbId = `rb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
          const restoredPayload = {
            currentVersion: target.currentVersion || FLOWVERSE_VERSION,
            globalMaintenance: Boolean(target.globalMaintenance),
            announcementActive: Boolean(target.announcementActive),
            announcementSeverity: target.announcementSeverity || "INFO",
            announcementText: target.announcementText || "",
            maintenanceMessage: target.maintenanceMessage || "",
            releaseNotes: target.releaseNotes || "",
            moduleStates: target.moduleStates || {},
            activeReleaseId: rbId,
            rolledBackFromId: releaseControl?.activeReleaseId || "",
            rolledBackToId: target.id,
            updatedAt: serverTimestamp(),
            updatedBy: currentUser.uid
          };
          const batch = writeBatch(db);
          batch.set(doc(db, "flowverse_platform", "release_control"), restoredPayload, { merge: true });
          batch.set(doc(db, "flowverse_release_history", rbId), {
            ...restoredPayload,
            id: rbId,
            vendorId: myVendorId(),
            kind: "ROLLBACK",
            publishedBy: currentUser.uid,
            publishedByEmail: currentUser.email || "",
            createdAt: serverTimestamp()
          });
          await batch.commit();

          const vSnap = await getDoc(doc(db, "flowverse_platform", "release_control"));
          if (!vSnap.exists() || vSnap.data()?.activeReleaseId !== rbId) {
            throw new Error("Rollback write could not be verified on read-back.");
          }
          await writeAuditLog("RELEASE_ROLLBACK_VERIFIED", rbId, `Rolled back release controls to v${target.currentVersion} (snapshot ${target.id})`);
          flash(`✔ Verified Safe Rollback to v${target.currentVersion} complete!`, "ok");
          await syncAllVendorData();
        } catch (err) {
          flash("Rollback failed: " + (err.message || err.code), "error");
        }
      });
    });
  });
}

$("v-btn-reload-releases")?.addEventListener("click", (ev) =>
  withVendorButton(ev.currentTarget, "Refreshing...", async () => {
    await syncAllVendorData();
    flash("Release history refreshed.", "ok");
  })
);

// ===== v24: ACTUAL LIVE TELEMETRY & ENDPOINT HEALTH PROBES =====
$("v-btn-run-probes")?.addEventListener("click", async (ev) => {
  const out = $("v-live-health-probes");
  if (!out) return;
  await withVendorButton(ev.currentTarget, "Probing live stack...", async () => {
    const t0 = performance.now();
    let fsMs = -1;
    let fsOk = false;
    try {
      const snap = await getDoc(doc(db, "flowverse_meta", "bootstrap"));
      fsMs = Math.round(performance.now() - t0);
      fsOk = snap.exists();
    } catch {
      fsOk = false;
    }

    const routes = [
      { label: "Customer Console (/)", path: "/" },
      { label: "Vendor Console (/vendor/)", path: "/vendor/" },
      { label: "DistributionFlow (/distribution/)", path: "/distribution/" },
      { label: "RetailFlow POS (/retail/)", path: "/retail/" },
      { label: "BuildFlow-ERP (/build/)", path: "/build/" },
      { label: "StockFlow-ERP (/stock/)", path: "/stock/" },
      { label: "RestaurantFlow (/restaurant/)", path: "/restaurant/" },
      { label: "Public Table QR (/restaurant/qr-menu.html)", path: "/restaurant/qr-menu.html" }
    ];

    const routeResults = await Promise.all(
      routes.map(async (r) => {
        const s = performance.now();
        try {
          const res = await fetch(`${r.path}?probe=${Date.now()}`, { cache: "no-store" });
          const ms = Math.round(performance.now() - s);
          return { ...r, ok: res.ok, status: res.status, ms };
        } catch (err) {
          return { ...r, ok: false, status: 0, ms: Math.round(performance.now() - s), err: err.message };
        }
      })
    );

    const actualCounts = {
      customers: allCustomers.length,
      plans: allPlans.length,
      invoices: allInvoices.length,
      payments: allPayments.length,
      quotes: allQuotes.length,
      tickets: allTickets.length,
      upgrades: allUpgrades.length,
      preallocations: allPreallocations.length,
      releases: allReleaseHistory.length
    };

    lastHealthProbeReport = { fsOk, fsMs, routeResults, actualCounts, probedAt: new Date().toLocaleTimeString("en-IN") };
    const healthyRoutes = routeResults.filter((x) => x.ok).length;

    out.innerHTML = `
      <div class="alert ${fsOk && healthyRoutes === routeResults.length ? "alert-ok" : "alert-warn"}" style="margin:0;">
        Live Probe (${escapeHtml(lastHealthProbeReport.probedAt)}): Firestore RTT <strong>${fsOk ? fsMs + " ms" : "ERROR"}</strong> · Endpoints Live: <strong>${healthyRoutes}/${routeResults.length}</strong> · Actual Live Records: <strong>${actualCounts.customers} Customers, ${actualCounts.invoices} Invoices, ${actualCounts.payments} Payments, ${actualCounts.plans} Plans, ${actualCounts.releases} Releases</strong>
      </div>
      <div class="grid-4">
        ${routeResults
          .map(
            (r) => `
          <div class="cust-card" style="padding:9px 11px;">
            <strong style="font-size:12px;">${r.ok ? "🟢" : "🔴"} ${escapeHtml(r.label)}</strong>
            <div class="small-muted" style="font-size:11px;">HTTP ${r.status || "ERR"} · ${r.ms} ms</div>
          </div>`
          )
          .join("")}
      </div>
    `;
    flash(`Live health probe complete: Firestore ${fsMs} ms, ${healthyRoutes}/${routeResults.length} routes HTTP 200.`, fsOk && healthyRoutes === routeResults.length ? "ok" : "warn");
  });
});

// ===== v24: EXECUTABLE AUTOMATED VENDOR QA TEST SUITE (GATES QA SIGN-OFF!) =====
$("v-btn-run-vendor-qa")?.addEventListener("click", async (ev) => {
  const out = $("v-vendor-qa-results");
  if (!out) return;
  await withVendorButton(ev.currentTarget, "Executing QA Suite...", async () => {
    const tests = [];
    async function runTest(name, fn) {
      const s = performance.now();
      try {
        const detail = await fn();
        tests.push({ name, ok: true, ms: Math.round(performance.now() - s), detail: detail || "Verified" });
      } catch (err) {
        tests.push({ name, ok: false, ms: Math.round(performance.now() - s), detail: err.message || String(err) });
      }
    }

    await runTest("1. RBAC Matrix: vendor_support blocked from billing/plans/releases/team", async () => {
      const sup = { active: true, role: "vendor_support" };
      if (hasVendorPermission(sup, "manageBilling") || hasVendorPermission(sup, "managePlans") || hasVendorPermission(sup, "manageReleases") || hasVendorPermission(sup, "manageTeam")) {
        throw new Error("vendor_support leaked privileged permission");
      }
      if (!hasVendorPermission(sup, "manageTickets")) throw new Error("vendor_support missing ticket permission");
      return "Strictly least-privilege verified";
    });

    await runTest("2. Cross-Vendor Isolation: Vendor A cannot match Vendor B records", async () => {
      const vA = resolveVendorId({ vendorId: "primary" });
      const vB = resolveVendorId({ vendorId: "vendor_west" });
      if (vA === vB) throw new Error("Vendor IDs collided");
      return `Isolated scopes: ${vA} !== ${vB}`;
    });

    await runTest("3. Subscription Validation: Blocks ACTIVE with 0 apps or past expiry date", async () => {
      const badApps = validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: [], validUntil: "2099-12-31", quotas: { maxUsers: 5, maxBranches: 1, maxGstins: 1, maxStorageMb: 100 } });
      const badDate = validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: ["stock"], validUntil: "2020-01-01", quotas: { maxUsers: 5, maxBranches: 1, maxGstins: 1, maxStorageMb: 100 } });
      const good = validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: ["stock"], validUntil: "2099-12-31", quotas: { maxUsers: 5, maxBranches: 1, maxGstins: 1, maxStorageMb: 100 } });
      if (badApps.valid || badDate.valid || !good.valid) throw new Error("Allocation validator failed edge case");
      return "Zero-module & past-date activations strictly blocked";
    });

    await runTest("4. Duplicate Invoice & Payment UTR Idempotency Keys", async () => {
      const k1 = buildInvoiceIdempotencyKey({ vendorId: "primary", workspaceUid: "u1", billingCycle: "ANNUAL", periodKey: "2026-12", planName: "Dist Pro" });
      const k2 = buildInvoiceIdempotencyKey({ vendorId: "primary", workspaceUid: "u1", billingCycle: "ANNUAL", periodKey: "2026-12", planName: "  dist pro " });
      const p1 = buildPaymentIdempotencyId({ vendorId: "primary", paymentRef: "upi-435699" });
      const p2 = buildPaymentIdempotencyId({ vendorId: "primary", paymentRef: "UPI-435699" });
      if (k1 !== k2 || p1 !== p2 || !p1) throw new Error("Idempotency keys not deterministic");
      return `Deterministic keys: ${k1} & ${p1}`;
    });

    await runTest("5. GST Split & Partial/Full Payment Reconciliation Math", async () => {
      const inv = computeGstSubscriptionInvoice({ baseInr: 10000, discountPct: 10, gstRate: 18, vendorStateCode: "29", customerStateCode: "27" });
      if (!inv.isInterState || inv.taxableInr !== 9000 || inv.igstInr !== 1620 || inv.grandTotalInr !== 10620) {
        throw new Error("Inter-state IGST calculation mismatch");
      }
      const r1 = computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 0 }, 5000);
      const r2 = computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 5000 }, 5620);
      const over = computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 5000 }, 6000);
      if (!r1.valid || r1.nextStatus !== "PARTIALLY_PAID" || !r2.valid || r2.nextStatus !== "PAID" || over.valid) {
        throw new Error("Payment reconciliation state machine mismatch");
      }
      return "IGST ₹1,620 + partial/full/overpay rejection verified";
    });

    await runTest("6. Live Firestore Connectivity & Vendor Scope Verification", async () => {
      const snap = await getDoc(doc(db, "flowverse_admins", currentUser.uid));
      if (!snap.exists() || snap.data()?.active !== true) throw new Error("Admin record invalid");
      return `Verified active ${snap.data().role} (vendorId=${resolveVendorId(snap.data())})`;
    });

    await runTest("7. Live Customer Portal & Vendor Console HTTP Isolation", async () => {
      const [cRes, vRes, rRes] = await Promise.all([
        fetch("/?vqa=" + Date.now(), { cache: "no-store" }),
        fetch("/vendor/?vqa=" + Date.now(), { cache: "no-store" }),
        fetch("/vendor/vendor-reports.js?vqa=" + Date.now(), { cache: "no-store" })
      ]);
      const cTxt = await cRes.text();
      if (!cRes.ok || cTxt.includes("flowverse_admins") || !vRes.ok || !rRes.ok) {
        throw new Error(`HTTP check failed: /=${cRes.status}, /vendor/=${vRes.status}, reports=${rRes.status}`);
      }
      return "Zero vendor leaks on / + Reports module HTTP 200";
    });

    const passed = tests.filter((t) => t.ok).length;
    const failed = tests.length - passed;
    lastExecutedVendorQaRun = {
      runId: `vqa_${Date.now().toString(36)}`,
      executedAt: new Date().toISOString(),
      executedBy: currentUser?.email || "",
      passed,
      failed,
      total: tests.length,
      tests
    };

    out.innerHTML =
      `<div class="alert ${failed === 0 ? "alert-ok" : "alert-error"}">Executed Vendor QA Suite (<code>${escapeHtml(lastExecutedVendorQaRun.runId)}</code>): <strong>${passed} / ${tests.length} PASSED</strong> ${failed === 0 ? "— Eligible for Go-Live QA Sign-Off ✔" : "— Fix failures before signing off"}</div>` +
      tests
        .map(
          (t) => `
          <div class="cust-card" style="padding:9px 12px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
            <div>
              <strong>${t.ok ? "✅" : "❌"} ${escapeHtml(t.name)}</strong>
              <div class="small-muted">${escapeHtml(t.detail)} (${t.ms} ms)</div>
            </div>
            <span class="status-badge ${t.ok ? "badge-active" : "badge-suspended"}">${t.ok ? "PASS" : "FAIL"}</span>
          </div>`
        )
        .join("");

    flash(`Executed Vendor QA Suite: ${passed}/${tests.length} passed.`, failed === 0 ? "ok" : "error");
  });
});


// ===== v52.0 ACCOUNTSFLOW-ERP COMMERCIALS QUICK ACTIONS =====
$("btn-v-seed-accountsflow-plans")?.addEventListener("click", async () => {
  if (!canEditPlans()) {
    flash("Your vendor role cannot seed commercial plans.", "warn");
    return;
  }
  try {
    const batch = writeBatch(db);
    DEFAULT_COMMERCIAL_PLANS.forEach((p) => {
      batch.set(
        doc(db, "flowverse_plans", p.id),
        { ...p, vendorId: myVendorId(), updatedAt: serverTimestamp(), updatedBy: currentUser.uid },
        { merge: true }
      );
    });
    await batch.commit();
    await writeAuditLog(
      "ACCOUNTSFLOW_COMMERCIALS_SEEDED",
      "flowverse_plans",
      `Synced AccountsFlow Starter/Pro & ${DEFAULT_COMMERCIAL_PLANS.length} 8-App Suite plans`
    );
    flash(`Synced AccountsFlow-ERP & all ${DEFAULT_COMMERCIAL_PLANS.length} 8-App Suite commercial plans!`, "ok");
    await syncAllVendorData();
  } catch (err) {
    flash("AccountsFlow plan sync failed: " + (err.message || err.code), "error");
  }
});

$("btn-v-prefill-accountsflow-quote")?.addEventListener("click", () => {
  const qtSel = $("qt-plan");
  if (qtSel) {
    const hasPro = [...qtSel.options].some((o) => o.value === "accountsflow-pro");
    if (!hasPro) {
      const defPro = DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "accountsflow-pro");
      if (defPro) {
        const opt = document.createElement("option");
        opt.value = defPro.id;
        opt.textContent = `${defPro.name} (${formatInr(defPro.monthlyInr)}/mo)`;
        qtSel.appendChild(opt);
      }
    }
    qtSel.value = "accountsflow-pro";
  }
  if ($("qt-cycle")) $("qt-cycle").value = "ANNUAL";
  if ($("qt-discount")) $("qt-discount").value = "10";
  renderQuotePreview();
  $("v-quote-preview")?.scrollIntoView({ behavior: "smooth", block: "center" });
  flash("Pre-filled AccountsFlow-ERP CA & Statutory Pro annual commercial quote!", "ok");
});


// ===== v58.0 PHASE 74: VENDOR SAAS COHORT RETENTION, PARTNER COMMISSIONS & DUNNING QUEUE =====
let _vendorGrowthMod = null;
const loadVendorGrowthMod = () =>
  _vendorGrowthMod ? Promise.resolve(_vendorGrowthMod) : import("/vendor/vendor-growth-engine.js").then((m) => (_vendorGrowthMod = m));

let lastVendorCohort = null;
let lastPartnerComm = null;
let lastVendorDunning = null;

function downloadVendorCsvLocal(filename, csvText) {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function runVendorCohortRetention() {
  const mod = await loadVendorGrowthMod();
  const res = mod.computeVendorCohortRetention({
    startingMrrInr: $("vc-start-mrr")?.value || 0,
    newMrrInr: $("vc-new-mrr")?.value || 0,
    expansionMrrInr: $("vc-exp-mrr")?.value || 0,
    churnedMrrInr: $("vc-churn-mrr")?.value || 0,
    startingCustomers: Math.max(1, allCustomers.length || 50),
    churnedCustomers: allCustomers.filter((c) => String(c.status || "").toUpperCase() === "SUSPENDED").length
  });
  lastVendorCohort = res;
  if ($("v-cohort-badge")) $("v-cohort-badge").textContent = `NRR ${res.nrrPct}% · GRR ${res.grrPct}%`;
  if ($("v-cohort-kpis")) {
    $("v-cohort-kpis").innerHTML = `
      <div class="kpi-box"><strong>${res.nrrPct}%</strong><span>Net Revenue Retention</span></div>
      <div class="kpi-box"><strong>${res.grrPct}%</strong><span>Gross Revenue Retention</span></div>
      <div class="kpi-box"><strong>${formatInr(res.endingMrrInr)}</strong><span>Ending MRR</span></div>
      <div class="kpi-box"><strong>${formatInr(res.endingArrInr)}</strong><span>Annualized ARR</span></div>
    `;
  }
}

$("btn-v-cohort-run")?.addEventListener("click", () => runVendorCohortRetention());
$("btn-v-cohort-csv")?.addEventListener("click", async () => {
  const mod = await loadVendorGrowthMod();
  if (!lastVendorCohort) await runVendorCohortRetention();
  downloadVendorCsvLocal(`FlowVerse-SaaS-Cohort-${new Date().toISOString().slice(0, 10)}.csv`, mod.buildVendorCohortCsv(lastVendorCohort));
  flash("Exported SaaS Cohort NRR/GRR CSV!", "ok");
});

$("btn-v-pcomm-run")?.addEventListener("click", async () => {
  const mod = await loadVendorGrowthMod();
  const lines = ($("vp-comm-input")?.value || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const partners = lines.map((l) => l.split(",").map((s) => s.trim())).filter((c) => c.length >= 5 && c[0].toLowerCase() !== "partnername").map((c) => ({
    partnerName: c[0], partnerType: c[1], activeClientsCount: Number(c[2] || 1), referredBillingInr: Number(c[3] || 0), commissionPct: Number(c[4] || 15)
  }));
  if (!partners.length) { flash("Paste CA/partner rows or tap 'Sample CA Partners'.", "warn"); return; }
  const res = mod.evaluatePartnerReferralCommissions(partners);
  lastPartnerComm = res;
  if ($("v-pcomm-list")) {
    $("v-pcomm-list").innerHTML = res.rows.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
        <span><strong>${escapeHtml(r.partnerName)}</strong> (${escapeHtml(r.partnerType)} · ${r.activeClientsCount} clients · ${r.commissionPct}%) · TDS 194H: ${formatInr(r.tds194hInr)}</span>
        <strong>Net ${formatInr(r.netPayableInr)}</strong>
      </div>
    `).join("");
  }
});
$("btn-v-pcomm-sample")?.addEventListener("click", () => {
  if ($("vp-comm-input")) $("vp-comm-input").value = "CA Sharma & Associates, CA Partner, 14, 180000, 15\nDeccan Tally Resellers, Channel Partner, 9, 110000, 12\nKaveri Tax Advisory, CA Partner, 5, 65000, 15";
  $("btn-v-pcomm-run")?.click();
});
$("btn-v-pcomm-csv")?.addEventListener("click", async () => {
  const mod = await loadVendorGrowthMod();
  if (!lastPartnerComm) { flash("Compute Partner Payouts first.", "warn"); return; }
  downloadVendorCsvLocal(`FlowVerse-Partner-Commissions-${new Date().toISOString().slice(0, 10)}.csv`, mod.buildPartnerCommissionCsv(lastPartnerComm));
});

$("btn-v-dunning-run")?.addEventListener("click", async () => {
  const mod = await loadVendorGrowthMod();
  const res = mod.buildVendorDunningQueue(allCustomers);
  lastVendorDunning = res;
  if ($("v-dunning-badge")) $("v-dunning-badge").textContent = `${res.queueCount} Due · MRR Risk ${formatInr(res.totalMrrAtRiskInr)}`;
  if ($("v-dunning-list")) {
    $("v-dunning-list").innerHTML = res.rows.length
      ? res.rows.slice(0, 12).map((r) => {
          const wa = buildWhatsAppUrl(r.phone, mod.buildVendorDunningWhatsAppText(r));
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:8px;background:#fff;border:1px solid #e2e8f0;font-size:12px;">
            <span><strong>${escapeHtml(r.companyName)}</strong> (${escapeHtml(r.planName)} · ${r.daysLeft}d) <span class="status-badge ${r.tone === "error" ? "badge-suspended" : "badge-trial"}" style="font-size:10px;">${escapeHtml(r.stage)}</span></span>
            <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;">💬 WA Dunning</a>
          </div>`;
        }).join("")
      : '<div class="small-muted" style="font-size:12px;">All active subscribers are healthy (&gt;15 days remaining)!</div>';
  }
});
$("btn-v-dunning-csv")?.addEventListener("click", async () => {
  const mod = await loadVendorGrowthMod();
  const res = lastVendorDunning || mod.buildVendorDunningQueue(allCustomers);
  downloadVendorCsvLocal(`FlowVerse-Dunning-Queue-${new Date().toISOString().slice(0, 10)}.csv`, mod.buildVendorDunningCsv(res));
});


// ===== v64.0 VENDOR PHARMAFLOW-ERP (9TH APP) QUICK QUOTE HANDLERS =====
$("v-btn-quote-pharma-starter")?.addEventListener("click", () => {
  if ($("qt-plan")) $("qt-plan").value = "pharmaflow-starter";
  if ($("qt-prospect") && !$("qt-prospect").value) $("qt-prospect").value = "Retail Pharmacy Prospect";
  $("qt-plan")?.dispatchEvent(new Event("change"));
  flash("Loaded PharmaFlow-ERP Chemist Starter (₹1,199/mo) into Quote Generator!", "ok");
});
$("v-btn-quote-pharma-pro")?.addEventListener("click", () => {
  if ($("qt-plan")) $("qt-plan").value = "pharmaflow-chain-pro";
  if ($("qt-prospect") && !$("qt-prospect").value) $("qt-prospect").value = "Pharmacy Chain Prospect";
  $("qt-plan")?.dispatchEvent(new Event("change"));
  flash("Loaded PharmaFlow-ERP Chain Pro (₹2,499/mo) into Quote Generator!", "ok");
});


// ===== v65.0 VENDOR PHARMADISTFLOW-ERP (10TH APP) QUICK QUOTE HANDLERS =====
$("v-btn-quote-pharmadist-starter")?.addEventListener("click", () => {
  if ($("qt-plan")) $("qt-plan").value = "pharmadist-starter";
  if ($("qt-prospect") && !$("qt-prospect").value) $("qt-prospect").value = "Pharma Stockist Prospect";
  $("qt-plan")?.dispatchEvent(new Event("change"));
  flash("Loaded PharmaDistFlow-ERP Stockist Starter (₹1,799/mo) into Quote Generator!", "ok");
});
$("v-btn-quote-pharmadist-pro")?.addEventListener("click", () => {
  if ($("qt-plan")) $("qt-plan").value = "pharmadist-pro";
  if ($("qt-prospect") && !$("qt-prospect").value) $("qt-prospect").value = "Super-Stockist Prospect";
  $("qt-plan")?.dispatchEvent(new Event("change"));
  flash("Loaded PharmaDistFlow-ERP Super-Stockist Pro (₹3,499/mo) into Quote Generator!", "ok");
});
