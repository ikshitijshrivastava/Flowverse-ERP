import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { FLOWVERSE_FIREBASE_CONFIG, FLOWVERSE_APPS } from "/firebase-config.js";

const app = initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

// State
let currentUser = null;
let isSuperAdmin = false;
let currentCustomerDoc = null;
let allCustomers = [];
let buildManifest = null;

// DOM helpers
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

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Fetch live assembly manifest if present
async function loadBuildManifest() {
  try {
    const res = await fetch("/flowverse-manifest.json?t=" + Date.now(), { cache: "no-store" });
    if (res.ok) {
      buildManifest = await res.json();
    }
  } catch {
    buildManifest = null;
  }
}

// Auth tab switching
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

// Sign In
$("form-signin")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  const email = $("signin-email").value.trim();
  const password = $("signin-password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    flashAlert("Sign-in failed: " + (err.message || err.code), "error");
  }
});

// Password Reset
$("btn-reset-pw")?.addEventListener("click", async () => {
  const email = $("signin-email").value.trim();
  if (!email) {
    flashAlert("Enter your email address above first, then tap Forgot Password.", "warn");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    flashAlert("Password reset email sent to " + email + ".", "ok");
  } catch (err) {
    flashAlert("Reset failed: " + (err.message || err.code), "error");
  }
});

// New Customer Sign Up
$("form-signup")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  const companyName = $("signup-company").value.trim();
  const fullName = $("signup-name").value.trim();
  const phone = $("signup-phone").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: fullName });

    // Create customer record in PENDING state (zero modules unlocked until vendor activates)
    await setDoc(doc(db, "flowverse_customers", cred.user.uid), {
      uid: cred.user.uid,
      email,
      ownerName: fullName,
      companyName,
      phone,
      status: "PENDING",
      planName: "Unassigned",
      enabledApps: [],
      validUntil: "",
      notes: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    flashAlert("Account created! Welcome to FlowVerse.", "ok");
  } catch (err) {
    flashAlert("Sign-up failed: " + (err.message || err.code), "error");
  }
});

// Sign Out
$("btn-logout")?.addEventListener("click", async () => {
  await signOut(auth);
  flashAlert("Signed out safely.", "info");
});

// First-Time Super Admin Bootstrap
$("btn-claim-admin")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const btn = $("btn-claim-admin");
  btn.disabled = true;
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
    // Also ensure admin has a customer record with all apps enabled for testing
    batch.set(
      doc(db, "flowverse_customers", currentUser.uid),
      {
        uid: currentUser.uid,
        email: currentUser.email || "",
        ownerName: currentUser.displayName || "Super Admin",
        companyName: "FlowVerse HQ (Admin)",
        phone: "",
        status: "ACTIVE",
        planName: "All-Access Founder Suite",
        enabledApps: FLOWVERSE_APPS.map((a) => a.id),
        validUntil: "2099-12-31",
        notes: "Auto-created during Super Admin bootstrap",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    await batch.commit();
    flashAlert("Super Admin ownership claimed! Consolidated Vendor Console is now unlocked.", "ok");
    await hydrateWorkspace(currentUser);
  } catch (err) {
    btn.disabled = false;
    flashAlert(
      "Could not claim Super Admin (" + (err.code || err.message) + "). Make sure you published firestore.rules in Firebase Console first.",
      "error"
    );
  }
});

// Workspace Tab Navigation
function switchWorkspaceTab(tab) {
  ["apps", "vendor", "status"].forEach((t) => {
    const btn = $("nav-tab-" + t);
    const pane = $("pane-" + t);
    if (btn) btn.classList.toggle("active", t === tab);
    if (pane) pane.classList.toggle("hidden", t !== tab);
  });
  if (tab === "vendor") loadAllCustomers();
  if (tab === "status") renderManifestStatus();
}

$("nav-tab-apps")?.addEventListener("click", () => switchWorkspaceTab("apps"));
$("nav-tab-vendor")?.addEventListener("click", () => switchWorkspaceTab("vendor"));
$("nav-tab-status")?.addEventListener("click", () => switchWorkspaceTab("status"));
$("btn-refresh-customers")?.addEventListener("click", () => loadAllCustomers());
$("vendor-search")?.addEventListener("input", () => renderCustomerList());
$("vendor-filter-status")?.addEventListener("change", () => renderCustomerList());

// Render Customer App Launcher Grid
function renderAppLauncher() {
  const cust = currentCustomerDoc || {};
  const status = isSuperAdmin ? "ACTIVE" : String(cust.status || "PENDING").toUpperCase();
  const enabledApps = isSuperAdmin
    ? FLOWVERSE_APPS.map((a) => a.id)
    : Array.isArray(cust.enabledApps)
    ? cust.enabledApps
    : [];

  const validUntil = cust.validUntil || "";
  const isExpired =
    !isSuperAdmin && validUntil && Date.now() > new Date(validUntil + "T23:59:59+05:30").getTime();

  $("hero-company").textContent = cust.companyName || (isSuperAdmin ? "FlowVerse HQ (Super Admin)" : "My Business Workspace");
  $("hero-subtitle").textContent = isSuperAdmin
    ? "Super Admin Mode: All 5 software modules are unlocked for direct launch & testing."
    : enabledApps.length > 0
    ? `You have ${enabledApps.length} of ${FLOWVERSE_APPS.length} FlowVerse modules enabled on your account.`
    : "Your account is awaiting module activation from your FlowVerse vendor.";

  const badge = $("hero-status-badge");
  badge.textContent = isExpired ? "EXPIRED" : isSuperAdmin ? "SUPER ADMIN" : status;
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
    validUntil ? `Valid until: ${validUntil}` : ""
  ]
    .filter(Boolean)
    .join(" · ");

  const manifestMap = {};
  if (buildManifest && Array.isArray(buildManifest.modules)) {
    buildManifest.modules.forEach((m) => {
      manifestMap[m.id] = m;
    });
  }

  const grid = $("apps-grid");
  grid.innerHTML = FLOWVERSE_APPS.map((a) => {
    const allowed =
      isSuperAdmin || (enabledApps.includes(a.id) && status !== "SUSPENDED" && status !== "PENDING" && !isExpired);
    const modInfo = manifestMap[a.id];
    const isLive = !modInfo || modInfo.status === "LIVE";
    const statusText = modInfo
      ? modInfo.status === "LIVE"
        ? "● Mounted & Ready"
        : "○ " + (modInfo.note || "Pending Integration")
      : "● Ready";

    return `
      <article class="app-card ${allowed ? "" : "locked"}">
        <div>
          <div class="app-card-head">
            <div class="app-icon" style="background:${a.color};">${a.icon}</div>
            <span class="app-badge">${escapeHtml(a.badge)}</span>
          </div>
          <h3 class="app-title" style="margin-top:14px;">${escapeHtml(a.name)}</h3>
          <p class="app-desc">${escapeHtml(a.description)}</p>
        </div>
        <div class="app-footer">
          <span class="deploy-dot ${isLive ? "live" : ""}">${escapeHtml(statusText)}</span>
          ${
            allowed
              ? `<a href="${a.path}" class="btn btn-primary btn-sm" style="background:${a.color};">Launch →</a>`
              : `<span class="small-muted" style="font-weight:700;">🔒 Not Enabled</span>`
          }
        </div>
      </article>
    `;
  }).join("");
}

// Vendor Console: Load & Render Customers
async function loadAllCustomers() {
  if (!isSuperAdmin) return;
  const listEl = $("vendor-customer-list");
  listEl.innerHTML = '<p class="small-muted">Loading customers...</p>';
  try {
    const snap = await getDocs(collection(db, "flowverse_customers"));
    allCustomers = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.companyName || a.email || "").localeCompare(b.companyName || b.email || ""));
    renderCustomerList();
  } catch (err) {
    listEl.innerHTML = `<div class="alert alert-error">Failed to load customers: ${escapeHtml(err.message)}</div>`;
  }
}

function renderCustomerList() {
  const listEl = $("vendor-customer-list");
  const q = ($("vendor-search")?.value || "").trim().toLowerCase();
  const statusFilter = $("vendor-filter-status")?.value || "ALL";

  const filtered = allCustomers.filter((c) => {
    if (statusFilter !== "ALL" && String(c.status || "PENDING").toUpperCase() !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${c.companyName || ""} ${c.ownerName || ""} ${c.email || ""} ${c.phone || ""} ${c.id || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    listEl.innerHTML = '<p class="small-muted">No matching customers found. Customers appear here automatically after signing up on flowverse-erp.pages.dev.</p>';
    return;
  }

  listEl.innerHTML = filtered
    .map((c) => {
      const enabled = Array.isArray(c.enabledApps) ? c.enabledApps : [];
      const status = String(c.status || "PENDING").toUpperCase();
      const chips = FLOWVERSE_APPS.map((a) => {
        const checked = enabled.includes(a.id);
        return `
          <label class="module-chip ${checked ? "on" : ""}">
            <input type="checkbox" data-uid="${escapeHtml(c.id)}" data-app="${a.id}" ${checked ? "checked" : ""} />
            <span>${a.icon} ${escapeHtml(a.shortName)}</span>
          </label>
        `;
      }).join("");

      return `
        <div class="customer-card" data-customer-card="${escapeHtml(c.id)}">
          <div class="customer-top">
            <div>
              <strong style="font-size:15px;">${escapeHtml(c.companyName || "Unnamed Business")}</strong>
              <div class="small-muted">${escapeHtml(c.ownerName || "")} · ${escapeHtml(c.email || "")} ${c.phone ? "· " + escapeHtml(c.phone) : ""}</div>
              <div class="small-muted" style="font-size:11px;margin-top:2px;">UID: ${escapeHtml(c.id)}</div>
            </div>
            <span class="status-badge badge-${status.toLowerCase()}">${escapeHtml(status)}</span>
          </div>

          <div class="customer-meta">
            <div>
              <label>Company Name</label>
              <input type="text" data-field="companyName" value="${escapeHtml(c.companyName || "")}" />
            </div>
            <div>
              <label>Account Status</label>
              <select data-field="status">
                <option value="ACTIVE" ${status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
                <option value="TRIAL" ${status === "TRIAL" ? "selected" : ""}>TRIAL</option>
                <option value="PENDING" ${status === "PENDING" ? "selected" : ""}>PENDING</option>
                <option value="SUSPENDED" ${status === "SUSPENDED" ? "selected" : ""}>SUSPENDED</option>
              </select>
            </div>
            <div>
              <label>Plan Name</label>
              <input type="text" data-field="planName" value="${escapeHtml(c.planName || "")}" placeholder="e.g., Combo ERP Plan" />
            </div>
            <div>
              <label>Valid Until (YYYY-MM-DD)</label>
              <input type="date" data-field="validUntil" value="${escapeHtml(c.validUntil || "")}" />
            </div>
          </div>

          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">Enabled Software Modules (pick any 1 or combination):</div>
          <div class="toggle-grid">${chips}</div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-action="select-all" data-uid="${escapeHtml(c.id)}">Select All 5</button>
              <button type="button" class="btn btn-outline btn-sm" data-action="clear-all" data-uid="${escapeHtml(c.id)}">Clear All</button>
            </div>
            <button type="button" class="btn btn-success btn-sm" data-action="save" data-uid="${escapeHtml(c.id)}">Save Changes</button>
          </div>
        </div>
      `;
    })
    .join("");

  // Wire chip highlight toggles & buttons
  listEl.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
    cb.addEventListener("change", () => {
      cb.closest(".module-chip")?.classList.toggle("on", cb.checked);
    });
  });

  listEl.querySelectorAll('button[data-action="select-all"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest("[data-customer-card]");
      card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
        cb.checked = true;
        cb.closest(".module-chip")?.classList.add("on");
      });
    });
  });

  listEl.querySelectorAll('button[data-action="clear-all"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest("[data-customer-card]");
      card.querySelectorAll('input[type="checkbox"][data-app]').forEach((cb) => {
        cb.checked = false;
        cb.closest(".module-chip")?.classList.remove("on");
      });
    });
  });

  listEl.querySelectorAll('button[data-action="save"]').forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.getAttribute("data-uid");
      const card = btn.closest("[data-customer-card]");
      const enabledApps = Array.from(card.querySelectorAll('input[type="checkbox"][data-app]:checked')).map((cb) =>
        cb.getAttribute("data-app")
      );
      const companyName = card.querySelector('[data-field="companyName"]').value.trim();
      const status = card.querySelector('[data-field="status"]').value;
      const planName = card.querySelector('[data-field="planName"]').value.trim();
      const validUntil = card.querySelector('[data-field="validUntil"]').value;

      btn.disabled = true;
      btn.textContent = "Saving...";
      try {
        await setDoc(
          doc(db, "flowverse_customers", uid),
          {
            companyName,
            status,
            planName,
            validUntil,
            enabledApps,
            updatedAt: serverTimestamp(),
            updatedBy: currentUser.uid
          },
          { merge: true }
        );
        flashAlert(`Saved module access for ${companyName || uid} (${enabledApps.length} modules enabled).`, "ok");
        await loadAllCustomers();
      } catch (err) {
        flashAlert("Save failed: " + err.message, "error");
        btn.disabled = false;
        btn.textContent = "Save Changes";
      }
    });
  });
}

// Render Build Manifest Status
function renderManifestStatus() {
  const ts = $("manifest-timestamp");
  const container = $("manifest-details");
  if (!buildManifest) {
    ts.textContent = "No build manifest detected yet.";
    container.innerHTML = '<div class="alert alert-info">Run the <strong>Assemble & Publish FlowVerse</strong> GitHub Action once to populate live build details for all 5 modules.</div>';
    return;
  }
  ts.textContent = "Last Assembled: " + (buildManifest.builtAtIst || buildManifest.builtAtUtc || "");
  container.innerHTML = (buildManifest.modules || [])
    .map(
      (m) => `
        <div class="customer-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div class="small-muted">Path: <code>${escapeHtml(m.path)}</code> · Repo: <code>${escapeHtml(m.repo)}</code></div>
            ${m.note ? `<div class="small-muted" style="margin-top:4px;">${escapeHtml(m.note)}</div>` : ""}
          </div>
          <span class="status-badge ${m.status === "LIVE" ? "badge-active" : "badge-trial"}">${escapeHtml(m.status)}</span>
        </div>
      `
    )
    .join("");
}

// Hydrate Workspace after Login
async function hydrateWorkspace(user) {
  currentUser = user;
  hide("view-loading");
  hide("view-auth");
  show("topbar-user-area");
  show("view-workspace");

  $("topbar-user-pill").textContent = user.email || user.displayName || user.uid;

  await loadBuildManifest();

  // 1. Check Super Admin status
  isSuperAdmin = false;
  try {
    const adminSnap = await getDoc(doc(db, "flowverse_admins", user.uid));
    isSuperAdmin = adminSnap.exists() && adminSnap.data()?.active === true;
  } catch {
    isSuperAdmin = false;
  }

  // 2. Check if first-time bootstrap is still open
  hide("bootstrap-banner");
  if (!isSuperAdmin) {
    try {
      const bootSnap = await getDoc(doc(db, "flowverse_meta", "bootstrap"));
      if (!bootSnap.exists()) {
        show("bootstrap-banner");
      }
    } catch {
      // Rules not published yet or denied
      flashAlert(
        "Firestore rules are not active yet on flowverse-erp. Paste firestore.rules into Firebase Console -> Firestore Database -> Rules and publish.",
        "warn"
      );
    }
  }

  // 3. Load customer entitlement doc (auto-create PENDING doc if missing for non-admin)
  try {
    const custRef = doc(db, "flowverse_customers", user.uid);
    const custSnap = await getDoc(custRef);
    if (custSnap.exists()) {
      currentCustomerDoc = custSnap.data();
    } else {
      currentCustomerDoc = {
        uid: user.uid,
        email: user.email || "",
        ownerName: user.displayName || "",
        companyName: user.displayName || "My Business",
        status: isSuperAdmin ? "ACTIVE" : "PENDING",
        enabledApps: isSuperAdmin ? FLOWVERSE_APPS.map((a) => a.id) : []
      };
      if (!isSuperAdmin) {
        await setDoc(custRef, {
          ...currentCustomerDoc,
          planName: "Unassigned",
          validUntil: "",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (err) {
    console.warn("[FlowVerse] Could not load customer profile:", err);
  }

  if (isSuperAdmin) {
    show("workspace-nav-tabs");
  } else {
    hide("workspace-nav-tabs");
    switchWorkspaceTab("apps");
  }

  renderAppLauncher();
}

// Listen to Auth state
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUser = null;
    isSuperAdmin = false;
    currentCustomerDoc = null;
    hide("view-loading");
    hide("view-workspace");
    hide("topbar-user-area");
    show("view-auth");
    return;
  }
  await hydrateWorkspace(user);
});
