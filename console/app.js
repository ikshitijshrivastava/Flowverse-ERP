import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  DEFAULT_COMMERCIAL_PLANS,
  escapeHtml,
  formatInr,
  isDateExpiredIst,
  daysUntilIst,
  isValidGstin,
  isValidPan,
  formatTimestamp,
  friendlyAuthError
} from "/firebase-config.js";

const app = initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";
const SSO_ACTIVE_KEY = "fv_sso_active_uid_v12";
const CACHE_KEY = "fv_customer_cache_v5";

const URL_PARAMS = new URLSearchParams(window.location.search);
const REQUESTED_NEXT_PATH = (() => {
  const raw = (URL_PARAMS.get("next") || "").trim();
  return FLOWVERSE_APPS.some((a) => a.path === raw) ? raw : "";
})();
const REQUESTED_TAB = (URL_PARAMS.get("tab") || "").trim().toLowerCase();
const REQUESTED_AUTH_MODE = (URL_PARAMS.get("mode") || "").trim().toLowerCase();
let nextRedirectHandled = false;
const LAST_USED_KEY = "fv_last_used_v5";
const LANG_KEY = "fv_lang_v5";

// Customer State
let currentUser = null;
let customerProfile = null;
let releaseControl = {};
let buildManifest = null;
let catalogPlans = [];
let myUpgradeRequests = [];
let myTickets = [];
let isSigningUp = false;
let lang = (() => {
  try {
    return localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
})();

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function flashAlert(message, type = "info") {
  const el = $("global-alert");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = message;
  show("global-alert");
  if (type === "ok" || type === "info") {
    setTimeout(() => {
      if (el.textContent === message) hide("global-alert");
    }, 5500);
  }
}

function clearAlert() {
  hide("global-alert");
}

function updateConnectionIndicator() {
  const dot = $("conn-dot");
  if (!dot) return;
  const online = navigator.onLine !== false;
  dot.textContent = online ? "● Online" : "○ Offline";
  dot.classList.toggle("offline", !online);
}

window.addEventListener("online", () => {
  updateConnectionIndicator();
  if (currentUser) hydrateCustomerWorkspace(currentUser);
});
window.addEventListener("offline", updateConnectionIndicator);
updateConnectionIndicator();

function applyLanguageLabels() {
  const isHi = lang === "hi";
  const tag = $("brand-tagline");
  if (tag) {
    tag.textContent = isHi
      ? "एक लॉगिन · पाँच बिज़नेस सॉफ्टवेयर मॉड्यूल"
      : "One Login · Five Industry Business Modules";
  }
  const hActive = $("heading-active-apps");
  if (hActive) hActive.textContent = isHi ? "आपके चालू सॉफ्टवेयर (Active Modules)" : "Enabled Business Modules";
  const hAddon = $("heading-addon-apps");
  if (hAddon) hAddon.textContent = isHi ? "अन्य उपलब्ध सॉफ्टवेयर (Add-Ons)" : "Available FlowVerse Add-On Modules";
  renderAuthGuide();
}

function renderAuthGuide() {
  const isHi = lang === "hi";
  const heading = $("auth-guide-heading");
  const stepsEl = $("auth-guide-steps");
  if (heading) {
    heading.textContent = isHi
      ? "📘 FlowVerse ERP कैसे इस्तेमाल करें (3 आसान कदम)"
      : "📘 How to Use FlowVerse ERP (3 Simple Steps)";
  }
  if (stepsEl) {
    const items = isHi
      ? [
          ["1. लॉगिन या नया अकाउंट बनाएँ", "पहले से जुड़े ग्राहक Work Email और Password से Sign In करें। नए ग्राहक Register Business दबाकर 1 मिनट में अकाउंट बनाएँ।"],
          ["2. प्लान और मॉड्यूल चालू कराएँ", "नया अकाउंट बनने के बाद Plans & Upgrades में जाकर अपने पसंदीदा सॉफ्टवेयर (1 या सभी 5) का अनुरोध भेजें।"],
          ["3. एक क्लिक में सभी ऐप चलाएँ", "एक्टिवेट होते ही Launch → दबाएँ। किसी भी ऐप से दूसरे ऐप पर जाने के लिए नीचे बाएँ ⚡ FlowVerse बटन का उपयोग करें।"]
        ]
      : [
          ["1. Sign In or Register Once", "Existing businesses sign in with Work Email & Password. New businesses tap Register Business to create one unified FlowVerse account."],
          ["2. Activate Your Software Modules", "New accounts start in Pending status. Pick any single ERP or combination under Plans & Upgrades for your vendor to activate."],
          ["3. Launch & Switch Without Re-Login", "Once active, tap Launch → on any module. Use the ⚡ FlowVerse button at bottom-left to switch modules seamlessly."]
        ];
    stepsEl.innerHTML = items
      .map(([t, d]) => `<div class="guide-step"><strong>${escapeHtml(t)}</strong>${escapeHtml(d)}</div>`)
      .join("");
  }

  const nextBanner = $("auth-next-banner");
  if (nextBanner) {
    if (REQUESTED_NEXT_PATH) {
      const targetApp = FLOWVERSE_APPS.find((a) => a.path === REQUESTED_NEXT_PATH);
      nextBanner.textContent = targetApp
        ? `Sign in below to continue directly to ${targetApp.name} (${targetApp.path}).`
        : "Sign in below to open your requested FlowVerse module.";
      show("auth-next-banner");
    } else {
      hide("auth-next-banner");
    }
  }
}

$("btn-lang-toggle")?.addEventListener("click", () => {
  lang = lang === "en" ? "hi" : "en";
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
  applyLanguageLabels();
  renderAppsView();
});
applyLanguageLabels();

function saveOfflineSnapshot(uid, docData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, data: docData, savedAt: Date.now() }));
  } catch {
    // ignore
  }
}

function loadOfflineSnapshot(uid) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.uid === uid && parsed.data) return parsed.data;
  } catch {
    // ignore
  }
  return null;
}

function getLastUsedMap() {
  try {
    const raw = localStorage.getItem(LAST_USED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function loadBuildManifest() {
  try {
    const res = await fetch("/flowverse-manifest.json?t=" + Date.now(), { cache: "no-store" });
    if (res.ok) buildManifest = await res.json();
  } catch {
    buildManifest = null;
  }
}

// Auth tabs
$("tab-signin")?.addEventListener("click", () => {
  $("tab-signin").classList.add("active");
  $("tab-signup").classList.remove("active");
  show("form-signin");
  hide("form-signup");
  clearAlert();
});

$("tab-signup")?.addEventListener("click", () => {
  $("tab-signup").classList.add("active");
  $("tab-signin").classList.remove("active");
  show("form-signup");
  hide("form-signin");
  clearAlert();
});

if (REQUESTED_AUTH_MODE === "signup") {
  $("tab-signup")?.click();
}

// Sign In
$("form-signin")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Signing in...";
  }
  try {
    await signInWithEmailAndPassword(auth, $("signin-email").value.trim(), $("signin-password").value);
  } catch (err) {
    flashAlert("Sign-in failed: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Sign In to Workspace";
    }
  }
});

// Forgot password
$("btn-reset-pw")?.addEventListener("click", async () => {
  const email = $("signin-email").value.trim();
  if (!email) {
    flashAlert("Enter your work email above first, then tap Forgot Password.", "warn");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    flashAlert("Password reset link sent to " + email + ". Check Inbox and Spam/Promotions folder.", "ok");
  } catch (err) {
    flashAlert("Reset failed: " + friendlyAuthError(err), "error");
  }
});

// Business Registration (race-free)
$("form-signup")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Creating workspace...";
  }
  const companyName = $("signup-company").value.trim();
  const ownerName = $("signup-name").value.trim();
  const phone = $("signup-phone").value.trim();
  const businessType = $("signup-btype").value;
  const city = $("signup-city").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  isSigningUp = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: ownerName });

    await setDoc(doc(db, "flowverse_customers", cred.user.uid), {
      uid: cred.user.uid,
      email,
      ownerName,
      companyName,
      phone,
      businessType,
      city,
      state: "",
      gstin: "",
      pan: "",
      preferredLang: lang,
      status: "PENDING",
      planId: "",
      planName: "Awaiting Plan Allocation",
      billingCycle: "MONTHLY",
      monthlyPriceInr: 0,
      enabledApps: [],
      lockedModules: [],
      releaseChannel: "STABLE",
      quotas: { maxUsers: 5, maxBranches: 1, maxStorageMb: 100, maxGstins: 1 },
      validUntil: "",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    isSigningUp = false;
    flashAlert("Business account registered! Your vendor will activate your selected modules shortly.", "ok");
    await hydrateCustomerWorkspace(cred.user);
  } catch (err) {
    isSigningUp = false;
    if (auth.currentUser) await hydrateCustomerWorkspace(auth.currentUser);
    flashAlert("Registration note: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Create Business Account";
    }
  }
});

// Sign Out with Cross-Tab Broadcast
$("btn-logout")?.addEventListener("click", async () => {
  try {
    localStorage.removeItem(SSO_ACTIVE_KEY);
    localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
  await signOut(auth);
  flashAlert("Signed out safely across all open FlowVerse tabs.", "info");
});

$("btn-refresh-latest")?.addEventListener("click", () => window.location.reload());

// Customer Workspace Tab Switching
function switchCustomerTab(tab) {
  ["apps", "plans", "profile", "support"].forEach((t) => {
    $("ctab-" + t)?.classList.toggle("active", t === tab);
    $("cpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  if (tab === "plans") loadPlansAndRequests();
  if (tab === "profile") populateProfileForm();
  if (tab === "support") loadTicketsAndHealth();
}

$("ctab-apps")?.addEventListener("click", () => switchCustomerTab("apps"));
$("ctab-plans")?.addEventListener("click", () => switchCustomerTab("plans"));
$("ctab-profile")?.addEventListener("click", () => switchCustomerTab("profile"));
$("ctab-support")?.addEventListener("click", () => switchCustomerTab("support"));

// Render Release Banner
function renderReleaseBanner() {
  const banner = $("release-banner");
  const textEl = $("release-banner-text");
  if (!banner || !textEl) return;

  if (releaseControl.globalMaintenance) {
    banner.className = "alert alert-warn";
    textEl.textContent =
      "Scheduled Maintenance: " +
      (releaseControl.maintenanceMessage || "Modules are briefly upgrading. Please check back soon.");
    show("release-banner");
    return;
  }

  if (releaseControl.announcementActive && releaseControl.announcementText) {
    const sev = String(releaseControl.announcementSeverity || "INFO").toUpperCase();
    banner.className = "alert " + (sev === "WARNING" ? "alert-warn" : sev === "UPGRADE" ? "alert-ok" : "alert-info");
    textEl.textContent =
      (releaseControl.currentVersion ? `[v${releaseControl.currentVersion}] ` : "") + releaseControl.announcementText;
    show("release-banner");
    return;
  }

  hide("release-banner");
}

// Render Apps Launcher View
function renderAppsView() {
  const cust = customerProfile || {};
  const status = String(cust.status || "PENDING").toUpperCase();
  const enabledApps = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
  const lockedModules = Array.isArray(cust.lockedModules) ? cust.lockedModules : [];
  const validUntil = cust.validUntil || "";
  const isExpired = isDateExpiredIst(validUntil);
  const daysLeft = daysUntilIst(validUntil);
  const isActivePlan = (status === "ACTIVE" || status === "TRIAL") && !isExpired;
  const quotas = cust.quotas || {};

  // Renewal alert
  const renEl = $("renewal-alert");
  if (renEl) {
    if (status === "SUSPENDED") {
      renEl.className = "alert alert-error";
      renEl.textContent =
        cust.suspendedReason
          ? "Account Suspended: " + cust.suspendedReason
          : "Your subscription is currently suspended. Contact your FlowVerse vendor to restore access.";
      show("renewal-alert");
    } else if (isExpired) {
      renEl.className = "alert alert-error";
      renEl.textContent = `Your plan expired on ${validUntil}. Contact your vendor or raise an upgrade request to renew immediately.`;
      show("renewal-alert");
    } else if (daysLeft !== null && daysLeft <= 15 && daysLeft >= 0) {
      renEl.className = "alert alert-warn";
      renEl.textContent = `Renewal reminder: Your FlowVerse plan expires in ${daysLeft} day(s) (${validUntil}).`;
      show("renewal-alert");
    } else {
      hide("renewal-alert");
    }
  }

  $("hero-company").textContent = cust.companyName || "My Business Workspace";
  $("hero-subtitle").textContent = isActivePlan
    ? lang === "hi"
      ? `आपके खाते में ${enabledApps.length} बिज़नेस मॉड्यूल सक्रिय हैं। नीचे क्लिक करके तुरंत शुरू करें।`
      : `You have ${enabledApps.length} of ${FLOWVERSE_APPS.length} FlowVerse modules active under one login.`
    : status === "PENDING"
    ? "Account registered! Awaiting plan & module activation from your FlowVerse vendor."
    : "Access to modules is paused. Check status details or request renewal.";

  const badge = $("hero-status-badge");
  badge.textContent = isExpired ? "EXPIRED" : status;
  badge.className =
    "status-badge " +
    (isExpired || status === "SUSPENDED"
      ? "badge-suspended"
      : status === "ACTIVE"
      ? "badge-active"
      : status === "TRIAL"
      ? "badge-trial"
      : "badge-pending");

  $("hero-plan-meta").textContent = [
    cust.planName ? `Plan: ${cust.planName}` : "",
    validUntil ? `Valid until: ${validUntil}` : "",
    cust.releaseChannel ? `Channel: ${cust.releaseChannel}` : ""
  ]
    .filter(Boolean)
    .join(" · ");

  $("hero-quotas").innerHTML = [
    quotas.maxUsers ? `👥 Up to ${quotas.maxUsers} Users` : "",
    quotas.maxBranches ? `🏬 ${quotas.maxBranches} Branches` : "",
    quotas.maxStorageMb ? `💾 ${quotas.maxStorageMb} MB Storage` : "",
    quotas.maxGstins ? `🧾 ${quotas.maxGstins} GSTINs` : ""
  ]
    .filter(Boolean)
    .map((label) => `<span class="quota-pill">${escapeHtml(label)}</span>`)
    .join("");

  const manifestMap = {};
  if (buildManifest && Array.isArray(buildManifest.modules)) {
    buildManifest.modules.forEach((m) => {
      manifestMap[m.id] = m;
    });
  }
  const moduleStates = releaseControl.moduleStates || {};
  const lastUsedMap = getLastUsedMap();

  const activeList = [];
  const lockedList = [];

  FLOWVERSE_APPS.forEach((a) => {
    const modState = String(moduleStates[a.id] || "LIVE").toUpperCase();
    const isMaint = releaseControl.globalMaintenance === true || modState === "MAINTENANCE";
    const isPilotBlocked = modState === "PILOT_ONLY" && String(cust.releaseChannel || "STABLE").toUpperCase() !== "PILOT";
    const isUnlocked = isActivePlan && enabledApps.includes(a.id) && !lockedModules.includes(a.id);

    const modInfo = manifestMap[a.id];
    const lastUsed = lastUsedMap[a.id] ? "Last opened: " + formatTimestamp(lastUsedMap[a.id]) : "";

    if (isUnlocked) {
      activeList.push({ app: a, isMaint, isPilotBlocked, modInfo, lastUsed });
    } else {
      lockedList.push({ app: a, isMaint, modInfo });
    }
  });

  const guideBox = $("customer-guide-card");
  if (guideBox) {
    const isHi = lang === "hi";
    if (status === "SUSPENDED" || isExpired) {
      guideBox.innerHTML = `
        <h4>${isHi ? "⚠️ अकाउंट चालू करने के लिए क्या करें" : "⚠️ What to Do to Restore Workspace Access"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. Check Status Notice</strong>Review the expiry or suspension alert shown above. Your data remains safely stored.</div>
          <div class="guide-step"><strong>2. Request Renewal / Help</strong>Open <em>Plans &amp; Upgrades</em> or <em>Support &amp; System Health</em> to message your vendor.</div>
          <div class="guide-step"><strong>3. Refresh &amp; Resume</strong>Once your vendor reactivates your plan, refresh this page and tap <strong>Launch →</strong>.</div>
        </div>`;
    } else if (!isActivePlan || activeList.length === 0) {
      guideBox.innerHTML = `
        <h4>${isHi ? "🧭 शुरुआत करने के 3 आसान कदम" : "🧭 Your Next 3 Steps to Activate FlowVerse"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. Verify Business Profile</strong>Open <em>Business Profile &amp; Safety</em> and confirm your firm name, mobile &amp; GSTIN.</div>
          <div class="guide-step"><strong>2. Choose Your Modules</strong>Open <em>Plans &amp; Upgrades</em> and tap <strong>Request This Plan</strong> (any 1 app or combo).</div>
          <div class="guide-step"><strong>3. Launch With 1 Login</strong>After vendor activation, your modules move to <em>Enabled Business Modules</em> below.</div>
        </div>`;
    } else {
      guideBox.innerHTML = `
        <h4>${isHi ? "💡 FlowVerse इस्तेमाल करने के सुझाव" : "💡 Quick Guide — Using Your Unified Workspace"}</h4>
        <div class="guide-steps">
          <div class="guide-step"><strong>1. One-Click Launch</strong>Tap <strong>Launch →</strong> on any enabled module below — you are automatically signed in.</div>
          <div class="guide-step"><strong>2. Instant App Switcher</strong>Inside any module, tap the dark <strong>⚡ FlowVerse</strong> button (bottom-left) to switch apps or return home.</div>
          <div class="guide-step"><strong>3. Add More Modules Anytime</strong>Request add-ons under <em>Plans &amp; Upgrades</em> or raise help tickets under <em>Support</em>.</div>
        </div>`;
    }
  }

  $("active-apps-count").textContent = `${activeList.length} module(s) ready`;

  const activeGrid = $("active-apps-grid");
  if (!activeList.length) {
    activeGrid.innerHTML = `
      <div class="panel" style="grid-column:1/-1;margin:0;">
        <h3 style="margin:0 0 6px;">No Active Modules Yet</h3>
        <p class="small-muted" style="margin:0 0 12px;">
          Your business account is registered. Explore available plans below and tap <strong>Request Upgrade</strong> so your vendor activates your chosen modules.
        </p>
        <button id="btn-jump-plans" type="button" class="btn btn-primary btn-sm">Explore Commercial Plans →</button>
      </div>
    `;
    $("btn-jump-plans")?.addEventListener("click", () => switchCustomerTab("plans"));
  } else {
    activeGrid.innerHTML = activeList
      .map(({ app: a, isMaint, isPilotBlocked, modInfo, lastUsed }) => {
        const dotClass = isMaint || isPilotBlocked ? "maint" : "live";
        const dotLabel = isMaint
          ? "⚠ Maintenance"
          : isPilotBlocked
          ? "◐ Pilot Rollout"
          : modInfo && modInfo.status !== "LIVE"
          ? "○ " + modInfo.status
          : "● Live & Ready";

        return `
          <article class="app-card">
            <div>
              <div class="app-card-head">
                <div class="app-icon" style="background:${escapeHtml(a.color)};">${escapeHtml(a.icon)}</div>
                <span class="app-badge">${escapeHtml(a.badge)}</span>
              </div>
              <h3 class="app-title" style="margin-top:14px;">${escapeHtml(a.name)}</h3>
              <p class="app-desc">${escapeHtml(a.description)}</p>
              ${lastUsed ? `<div class="small-muted" style="margin-top:8px;font-size:11px;">${escapeHtml(lastUsed)}</div>` : ""}
            </div>
            <div class="app-footer">
              <span class="deploy-dot ${dotClass}">${escapeHtml(dotLabel)}</span>
              ${
                isMaint || isPilotBlocked
                  ? `<span class="small-muted" style="font-weight:700;">Paused for Upgrade</span>`
                  : `<a href="${escapeHtml(a.path)}" class="btn btn-primary btn-sm" style="background:${escapeHtml(a.color)};">Launch →</a>`
              }
            </div>
          </article>
        `;
      })
      .join("");
  }

  const lockedSection = $("locked-apps-section");
  const lockedGrid = $("locked-apps-grid");
  if (!lockedList.length) {
    hide("locked-apps-section");
  } else {
    show("locked-apps-section");
    lockedGrid.innerHTML = lockedList
      .map(({ app: a }) => `
        <article class="app-card locked">
          <div>
            <div class="app-card-head">
              <div class="app-icon" style="background:${escapeHtml(a.color)};opacity:0.75;">${escapeHtml(a.icon)}</div>
              <span class="app-badge">From ${formatInr(a.defaultMonthlyInr)}/mo</span>
            </div>
            <h3 class="app-title" style="margin-top:14px;">${escapeHtml(a.name)}</h3>
            <p class="app-desc">${escapeHtml(a.description)}</p>
          </div>
          <div class="app-footer">
            <span class="small-muted" style="font-weight:700;">🔒 Add-On Module</span>
            <button type="button" class="btn btn-outline btn-sm" data-req-module="${escapeHtml(a.id)}">Request Access</button>
          </div>
        </article>
      `)
      .join("");

    lockedGrid.querySelectorAll("button[data-req-module]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const modId = btn.getAttribute("data-req-module");
        const mod = FLOWVERSE_APPS.find((x) => x.id === modId);
        await submitUpgradeRequest({
          requestedPlanId: "",
          requestedPlanName: mod ? `Add-On: ${mod.name}` : modId,
          requestedModules: [modId],
          notes: "Requested directly from FlowVerse My Apps Hub"
        });
      });
    });
  }
}

// Submit Upgrade Request to Vendor Console Queue
async function submitUpgradeRequest({ requestedPlanId, requestedPlanName, requestedModules, notes }) {
  if (!currentUser) return;
  try {
    await addDoc(collection(db, "flowverse_upgrade_requests"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      companyName: customerProfile?.companyName || currentUser.displayName || "Business",
      phone: customerProfile?.phone || "",
      currentPlanName: customerProfile?.planName || "",
      requestedPlanId: requestedPlanId || "",
      requestedPlanName: requestedPlanName || "Custom Upgrade",
      requestedModules: Array.isArray(requestedModules) ? requestedModules : [],
      notes: notes || "",
      status: "OPEN",
      vendorReply: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    flashAlert(`Upgrade request sent for "${requestedPlanName}". Our commercial team will activate it soon.`, "ok");
    await loadPlansAndRequests();
  } catch (err) {
    flashAlert("Could not submit upgrade request: " + (err.message || err.code), "error");
  }
}

// Load Plans & Customer Upgrade Requests
async function loadPlansAndRequests() {
  const grid = $("customer-plans-grid");
  const reqList = $("customer-upgrade-list");
  if (grid) grid.innerHTML = '<p class="small-muted">Loading commercial plans...</p>';
  if (reqList) reqList.innerHTML = '<p class="small-muted">Loading your requests...</p>';

  try {
    const snap = await getDocs(collection(db, "flowverse_plans"));
    const dbPlans = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.active !== false && p.showInCustomerCatalog !== false);
    catalogPlans = dbPlans.length ? dbPlans : DEFAULT_COMMERCIAL_PLANS;
  } catch {
    catalogPlans = DEFAULT_COMMERCIAL_PLANS;
  }

  if (grid) {
    grid.innerHTML = catalogPlans
      .map((p) => {
        const mods = Array.isArray(p.modules) ? p.modules : [];
        const modChips = mods
          .map((id) => {
            const m = FLOWVERSE_APPS.find((a) => a.id === id);
            return `<span class="chip">${m ? escapeHtml(m.icon + " " + m.shortName) : escapeHtml(id)}</span>`;
          })
          .join("");
        const q = p.quotas || {};
        return `
          <div class="plan-card">
            <div>
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <strong style="font-size:16px;">${escapeHtml(p.name)}</strong>
                <span class="app-badge">${escapeHtml(p.segment || "MSME")}</span>
              </div>
              <p class="small-muted" style="margin:6px 0 10px;">${escapeHtml(p.tagline || "")}</p>
              <div class="plan-price">${formatInr(p.monthlyInr)}<span class="small-muted" style="font-weight:600;"> / month</span></div>
              <div class="small-muted" style="margin:2px 0 10px;">Annual: <strong>${formatInr(p.annualInr)}/yr</strong> + ${Number(p.gstRate ?? 18)}% GST · ${Number(p.trialDays || 0)}d trial</div>
              <div class="chip-row" style="margin-bottom:10px;">${modChips}</div>
              <div class="small-muted" style="font-size:11px;">
                Users: ${q.maxUsers || 5} · Branches: ${q.maxBranches || 1} · Storage: ${q.maxStorageMb || 100} MB · GSTINs: ${q.maxGstins || 1}
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-full" data-req-plan="${escapeHtml(p.id)}">
              Request This Plan
            </button>
          </div>
        `;
      })
      .join("");

    grid.querySelectorAll("button[data-req-plan]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.getAttribute("data-req-plan");
        const plan = catalogPlans.find((x) => x.id === pid);
        if (!plan) return;
        btn.disabled = true;
        await submitUpgradeRequest({
          requestedPlanId: plan.id,
          requestedPlanName: plan.name,
          requestedModules: plan.modules || [],
          notes: `Commercial plan inquiry (${formatInr(plan.monthlyInr)}/mo)`
        });
        btn.disabled = false;
      });
    });
  }

  // Load my upgrade requests (single-field where -> no composite index needed!)
  if (currentUser && reqList) {
    try {
      const rq = query(collection(db, "flowverse_upgrade_requests"), where("uid", "==", currentUser.uid));
      const rsnap = await getDocs(rq);
      myUpgradeRequests = rsnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!myUpgradeRequests.length) {
        reqList.innerHTML = '<p class="small-muted">No upgrade requests submitted yet.</p>';
      } else {
        reqList.innerHTML = myUpgradeRequests
          .map((r) => {
            const st = String(r.status || "OPEN").toUpperCase();
            return `
              <div class="item-card">
                <div>
                  <strong>${escapeHtml(r.requestedPlanName || "Upgrade Request")}</strong>
                  <div class="small-muted">Submitted: ${escapeHtml(formatTimestamp(r.createdAt))}</div>
                  ${r.vendorReply ? `<div class="small-muted" style="margin-top:4px;color:#0f172a;"><strong>Vendor note:</strong> ${escapeHtml(r.vendorReply)}</div>` : ""}
                </div>
                <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
              </div>
            `;
          })
          .join("");
      }
    } catch (err) {
      reqList.innerHTML = `<div class="alert alert-warn">Could not load requests: ${escapeHtml(err.message)}</div>`;
    }
  }
}

$("btn-reload-plans")?.addEventListener("click", () => loadPlansAndRequests());

// Business Profile & Safety
function populateProfileForm() {
  const c = customerProfile || {};
  $("prof-company").value = c.companyName || "";
  $("prof-owner").value = c.ownerName || currentUser?.displayName || "";
  $("prof-phone").value = c.phone || "";
  $("prof-btype").value = c.businessType || "Distribution";
  $("prof-gstin").value = c.gstin || "";
  $("prof-pan").value = c.pan || "";
  $("prof-city").value = c.city || "";
  $("prof-state").value = c.state || "";

  const box = $("safety-info-box");
  if (box) {
    box.innerHTML = `
      <div class="item-card">
        <div>
          <strong>Workspace Identity &amp; Security</strong>
          <div class="small-muted">Email: ${escapeHtml(currentUser?.email || "")} · UID: <code>${escapeHtml(currentUser?.uid || "")}</code></div>
          <div class="small-muted">Origin: <code>${escapeHtml(window.location.origin)}</code> · FlowVerse Console v${escapeHtml(FLOWVERSE_VERSION)}</div>
        </div>
        <span class="status-badge badge-active">SSO PROTECTED</span>
      </div>
    `;
  }
}

$("form-profile")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const gstin = $("prof-gstin").value.trim().toUpperCase();
  const pan = $("prof-pan").value.trim().toUpperCase();
  if (!isValidGstin(gstin)) {
    flashAlert("Invalid GSTIN format. Leave blank or enter a valid 15-character Indian GSTIN.", "error");
    return;
  }
  if (!isValidPan(pan)) {
    flashAlert("Invalid PAN format. Leave blank or enter a valid 10-character Indian PAN.", "error");
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  const payload = {
    companyName: $("prof-company").value.trim(),
    ownerName: $("prof-owner").value.trim(),
    phone: $("prof-phone").value.trim(),
    businessType: $("prof-btype").value,
    gstin,
    pan,
    city: $("prof-city").value.trim(),
    state: $("prof-state").value.trim(),
    preferredLang: lang,
    updatedAt: serverTimestamp()
  };

  try {
    await updateDoc(doc(db, "flowverse_customers", currentUser.uid), payload);
    customerProfile = { ...(customerProfile || {}), ...payload };
    saveOfflineSnapshot(currentUser.uid, customerProfile);
    renderAppsView();
    flashAlert("Business profile saved securely.", "ok");
  } catch (err) {
    flashAlert("Could not update profile: " + (err.message || err.code), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

$("btn-copy-diag")?.addEventListener("click", async () => {
  const diag = [
    `FlowVerse Diagnostics v${FLOWVERSE_VERSION}`,
    `Email: ${currentUser?.email || "-"}`,
    `UID: ${currentUser?.uid || "-"}`,
    `Company: ${customerProfile?.companyName || "-"}`,
    `Status: ${customerProfile?.status || "-"}`,
    `Modules: ${(customerProfile?.enabledApps || []).join(", ") || "None"}`,
    `Build: ${buildManifest?.builtAtIst || "-"}`,
    `Online: ${navigator.onLine}`,
    `Browser: ${navigator.userAgent}`
  ].join("\n");
  try {
    await navigator.clipboard.writeText(diag);
    flashAlert("Diagnostics copied! Paste into WhatsApp or a support ticket.", "ok");
  } catch {
    flashAlert("Copy blocked by browser; screenshot your UID above for support.", "warn");
  }
});

$("btn-clear-cache")?.addEventListener("click", async () => {
  try {
    localStorage.removeItem(CACHE_KEY);
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
  window.location.reload();
});

$("btn-send-pw-reset")?.addEventListener("click", async () => {
  if (!currentUser?.email) return;
  try {
    await sendPasswordResetEmail(auth, currentUser.email);
    flashAlert("Password reset link emailed to " + currentUser.email + ".", "ok");
  } catch (err) {
    flashAlert("Could not send reset email: " + err.message, "error");
  }
});

// Support Tickets & Health
$("form-ticket")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    await addDoc(collection(db, "flowverse_tickets"), {
      uid: currentUser.uid,
      email: currentUser.email || "",
      companyName: customerProfile?.companyName || "",
      phone: customerProfile?.phone || "",
      module: $("ticket-module").value,
      priority: $("ticket-priority").value,
      subject: $("ticket-subject").value.trim(),
      description: $("ticket-desc").value.trim(),
      status: "OPEN",
      vendorReply: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    e.target.reset();
    flashAlert("Support ticket submitted! Our team will respond shortly.", "ok");
    await loadTicketsAndHealth();
  } catch (err) {
    flashAlert("Could not submit ticket: " + (err.message || err.code), "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

async function loadTicketsAndHealth() {
  const listEl = $("customer-tickets-list");
  if (listEl && currentUser) {
    listEl.innerHTML = '<p class="small-muted">Loading tickets...</p>';
    try {
      const tq = query(collection(db, "flowverse_tickets"), where("uid", "==", currentUser.uid));
      const tsnap = await getDocs(tq);
      myTickets = tsnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (!myTickets.length) {
        listEl.innerHTML = '<p class="small-muted">No support tickets raised yet.</p>';
      } else {
        listEl.innerHTML = myTickets
          .map((t) => {
            const st = String(t.status || "OPEN").toUpperCase();
            return `
              <div class="item-card">
                <div>
                  <strong>[${escapeHtml(t.priority || "NORMAL")}] ${escapeHtml(t.subject || "Ticket")}</strong>
                  <div class="small-muted">Module: ${escapeHtml(t.module || "console")} · ${escapeHtml(formatTimestamp(t.createdAt))}</div>
                  <div class="small-muted" style="margin-top:4px;">${escapeHtml(t.description || "")}</div>
                  ${t.vendorReply ? `<div class="small-muted" style="margin-top:6px;color:#0f172a;"><strong>Support Reply:</strong> ${escapeHtml(t.vendorReply)}</div>` : ""}
                </div>
                <span class="status-badge ${st === "OPEN" ? "badge-open" : "badge-resolved"}">${escapeHtml(st)}</span>
              </div>
            `;
          })
          .join("");
      }
    } catch (err) {
      listEl.innerHTML = `<div class="alert alert-warn">Could not load tickets: ${escapeHtml(err.message)}</div>`;
    }
  }

  // Render Release Notes & Health
  const wn = $("whats-new-box");
  if (wn) {
    if (releaseControl.releaseNotes) {
      wn.innerHTML = `<div><strong>What's New (${escapeHtml(releaseControl.currentVersion || FLOWVERSE_VERSION)}):</strong> ${escapeHtml(releaseControl.releaseNotes)}</div>`;
      show("whats-new-box");
    } else {
      hide("whats-new-box");
    }
  }

  const ts = $("health-timestamp");
  const modBox = $("health-modules-list");
  if (ts) ts.textContent = buildManifest ? "Last Build: " + (buildManifest.builtAtIst || "") : "Live Status";
  if (modBox) {
    const states = releaseControl.moduleStates || {};
    modBox.innerHTML = FLOWVERSE_APPS.map((a) => {
      const st = releaseControl.globalMaintenance ? "MAINTENANCE" : String(states[a.id] || "LIVE").toUpperCase();
      return `
        <div class="item-card">
          <div>
            <strong>${escapeHtml(a.icon + " " + a.name)}</strong>
            <div class="small-muted">Path: <code>${escapeHtml(a.path)}</code></div>
          </div>
          <span class="status-badge ${st === "LIVE" ? "badge-active" : "badge-trial"}">${escapeHtml(st)}</span>
        </div>
      `;
    }).join("");
  }
}

$("btn-reload-tickets")?.addEventListener("click", () => loadTicketsAndHealth());

// Hydrate Customer Workspace
async function hydrateCustomerWorkspace(user) {
  currentUser = user;
  try { localStorage.setItem(SSO_ACTIVE_KEY, user.uid); } catch {}
  hide("view-loading");
  hide("view-auth");
  hide("auth-customer-guide");
  show("topbar-user-area");
  show("view-workspace");
  $("topbar-user-pill").textContent = user.email || user.displayName || user.uid;

  await loadBuildManifest();

  try {
    const [custSnap, relSnap] = await Promise.all([
      getDoc(doc(db, "flowverse_customers", user.uid)),
      getDoc(doc(db, "flowverse_platform", "release_control")).catch(() => null)
    ]);

    releaseControl = relSnap && relSnap.exists() ? relSnap.data() : {};

    if (custSnap.exists()) {
      customerProfile = custSnap.data();
    } else {
      customerProfile = {
        uid: user.uid,
        email: user.email || "",
        ownerName: user.displayName || "",
        companyName: user.displayName || "My Business",
        phone: "",
        businessType: "Distribution",
        city: "",
        state: "",
        gstin: "",
        pan: "",
        preferredLang: lang,
        status: "PENDING",
        planId: "",
        planName: "Awaiting Plan Allocation",
        enabledApps: [],
        lockedModules: [],
        releaseChannel: "STABLE",
        quotas: { maxUsers: 5, maxBranches: 1, maxStorageMb: 100, maxGstins: 1 },
        validUntil: ""
      };
      await setDoc(doc(db, "flowverse_customers", user.uid), {
        ...customerProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    saveOfflineSnapshot(user.uid, customerProfile);
  } catch (err) {
    const cached = loadOfflineSnapshot(user.uid);
    if (cached) {
      customerProfile = cached;
      flashAlert("Loaded cached workspace snapshot (offline/reconnecting). Live license verification requires internet.", "warn");
    } else {
      flashAlert("Could not load workspace details: " + (err.message || err.code), "warn");
    }
  }

  renderReleaseBanner();
  renderAppsView();

  if (REQUESTED_TAB && ["apps", "plans", "profile", "support"].includes(REQUESTED_TAB)) {
    switchCustomerTab(REQUESTED_TAB);
  }

  // If user arrived from a module login gate (?next=/restaurant/), auto-continue cleanly if that module is unlocked
  if (REQUESTED_NEXT_PATH && !nextRedirectHandled) {
    nextRedirectHandled = true;
    const targetApp = FLOWVERSE_APPS.find((a) => a.path === REQUESTED_NEXT_PATH);
    const cust = customerProfile || {};
    const st = String(cust.status || "PENDING").toUpperCase();
    const enabled = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
    const expired = isDateExpiredIst(cust.validUntil);
    if (targetApp && (st === "ACTIVE" || st === "TRIAL") && !expired && enabled.includes(targetApp.id)) {
      window.location.replace(targetApp.path);
      return;
    }
    if (targetApp) {
      flashAlert(
        `Signed in! ${targetApp.name} is not active on this workspace yet — review your plan or request access below.`,
        "info"
      );
    }
  }
}

onAuthStateChanged(auth, async (user) => {
  if (isSigningUp) return;
  if (!user || user.isAnonymous) {
    currentUser = null;
    customerProfile = null;
    hide("view-loading");
    hide("view-workspace");
    hide("topbar-user-area");
    hide("release-banner");
    show("view-auth");
    show("auth-customer-guide");
    renderAuthGuide();
    return;
  }
  await hydrateCustomerWorkspace(user);
});

// Password show/hide toggles (tablet-friendly)
document.querySelectorAll("button[data-toggle-pw]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const inp = $(btn.getAttribute("data-toggle-pw"));
    if (!inp) return;
    const isHidden = inp.type === "password";
    inp.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "🙈" : "👁";
  });
});

// Change Password Modal Logic
function openChangePwModal() {
  hide("cpw-alert");
  $("form-change-pw")?.reset();
  show("modal-change-pw");
}

function closeChangePwModal() {
  hide("modal-change-pw");
  $("form-change-pw")?.reset();
}

function flashModalCpw(msg, type = "error") {
  const el = $("cpw-alert");
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  show("cpw-alert");
}

$("btn-open-change-pw")?.addEventListener("click", openChangePwModal);
$("btn-profile-change-pw")?.addEventListener("click", openChangePwModal);
$("btn-close-change-pw")?.addEventListener("click", closeChangePwModal);
$("modal-change-pw")?.addEventListener("click", (ev) => {
  if (ev.target === $("modal-change-pw")) closeChangePwModal();
});

$("btn-modal-forgot-pw")?.addEventListener("click", async () => {
  if (!currentUser?.email) return;
  try {
    await sendPasswordResetEmail(auth, currentUser.email);
    flashModalCpw("Password reset link sent to " + currentUser.email + ". Check Inbox & Spam.", "ok");
  } catch (err) {
    flashModalCpw("Could not send reset email: " + friendlyAuthError(err), "error");
  }
});

$("form-change-pw")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hide("cpw-alert");
  if (!currentUser || !currentUser.email) return;

  const currentPw = $("cpw-current").value;
  const newPw = $("cpw-new").value;
  const confirmPw = $("cpw-confirm").value;

  if (newPw.length < 6) {
    flashModalCpw("New password must be at least 6 characters.", "error");
    return;
  }
  if (newPw !== confirmPw) {
    flashModalCpw("New password and confirmation do not match.", "error");
    return;
  }
  if (newPw === currentPw) {
    flashModalCpw("New password must be different from your current password.", "warn");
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
    closeChangePwModal();
    flashAlert("Password updated successfully! Use your new password on your next sign-in.", "ok");
  } catch (err) {
    flashModalCpw("Could not change password: " + friendlyAuthError(err), "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Update Password";
    }
  }
});
