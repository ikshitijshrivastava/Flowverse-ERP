// FlowVerse Unified Session Guard & App Switcher Bar
// Injected into /distribution/, /retail/, /build/, /stock/, /restaurant/
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { FLOWVERSE_FIREBASE_CONFIG, FLOWVERSE_APPS } from "/firebase-config.js";

(function initFlowVerseGuard() {
  const scriptEl = document.currentScript || document.querySelector('script[data-app-id]');
  const appId = (scriptEl && scriptEl.getAttribute("data-app-id")) || "";
  if (!appId) return;

  const currentApp = FLOWVERSE_APPS.find((a) => a.id === appId) || {
    id: appId,
    name: appId.toUpperCase(),
    shortName: appId,
    color: "#4f46e5",
    icon: "⚡"
  };

  // Allow local dev / demo bypass if explicitly requested via ?fvDemo=1
  const params = new URLSearchParams(window.location.search);
  const isDemoBypass = params.get("fvDemo") === "1";

  // Create lightweight blocking overlay while verifying FlowVerse entitlement
  const overlay = document.createElement("div");
  overlay.id = "flowverse-guard-overlay";
  overlay.style.cssText = [
    "position:fixed", "inset:0", "z-index:2147483640",
    "background:rgba(15,23,42,0.92)", "backdrop-filter:blur(6px)",
    "display:flex", "align-items:center", "justify-content:center",
    "padding:20px", "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
    "color:#f8fafc"
  ].join(";");

  overlay.innerHTML = `
    <div id="fv-guard-card" style="max-width:440px;width:100%;background:#ffffff;color:#0f172a;border-radius:18px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.35);text-align:center;">
      <div style="font-size:36px;margin-bottom:8px;">${currentApp.icon}</div>
      <h2 style="margin:0 0 6px;font-size:19px;font-weight:800;">${currentApp.name}</h2>
      <p id="fv-guard-msg" style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.5;">
        Verifying your FlowVerse workspace access...
      </p>
      <div id="fv-guard-actions" style="display:none;gap:10px;justify-content:center;flex-wrap:wrap;">
        <a href="/" style="display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">
          ← Back to FlowVerse Console
        </a>
      </div>
    </div>
  `;

  const mountOverlay = () => {
    if (!document.getElementById("flowverse-guard-overlay")) {
      document.body.appendChild(overlay);
    }
  };

  if (document.body) mountOverlay();
  else document.addEventListener("DOMContentLoaded", mountOverlay, { once: true });

  function showBlocked(message) {
    mountOverlay();
    const msg = document.getElementById("fv-guard-msg");
    const actions = document.getElementById("fv-guard-actions");
    if (msg) msg.textContent = message;
    if (actions) actions.style.display = "flex";
  }

  function unlockAndMountSwitcher(enabledApps, isAdmin) {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (document.getElementById("flowverse-switcher-pill")) return;

    const pillWrap = document.createElement("div");
    pillWrap.id = "flowverse-switcher-pill";
    pillWrap.style.cssText = [
      "position:fixed", "bottom:14px", "left:14px", "z-index:2147483000",
      "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif"
    ].join(";");

    const allowedList = isAdmin
      ? FLOWVERSE_APPS
      : FLOWVERSE_APPS.filter((a) => enabledApps.includes(a.id));

    const menuItems = allowedList
      .map(
        (a) => `
          <a href="${a.path}" style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:10px;text-decoration:none;color:${a.id === appId ? "#ffffff" : "#0f172a"};background:${a.id === appId ? a.color : "#f8fafc"};font-weight:700;font-size:13px;border:1px solid ${a.id === appId ? a.color : "#e2e8f0"};">
            <span>${a.icon}</span>
            <span>${a.name}</span>
          </a>`
      )
      .join("");

    pillWrap.innerHTML = `
      <div id="fv-switcher-menu" style="display:none;margin-bottom:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:10px;box-shadow:0 16px 40px rgba(15,23,42,0.22);min-width:230px;flex-direction:column;gap:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:2px 4px 6px;border-bottom:1px solid #e2e8f0;">
          <span style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#64748b;text-transform:uppercase;">FlowVerse Switcher</span>
          ${isAdmin ? '<span style="font-size:10px;background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:999px;font-weight:800;">ADMIN</span>' : ""}
        </div>
        ${menuItems}
        <a href="/" style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:4px;padding:9px 12px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;">
          ⌂ FlowVerse Home Console
        </a>
      </div>
      <button id="fv-switcher-btn" type="button" title="Switch FlowVerse App" style="display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:#0f172a;color:#ffffff;font-size:12px;font-weight:700;box-shadow:0 8px 24px rgba(15,23,42,0.3);cursor:pointer;">
        <span>⚡</span>
        <span>FlowVerse</span>
        <span style="opacity:0.75;">▴</span>
      </button>
    `;

    document.body.appendChild(pillWrap);
    const btn = document.getElementById("fv-switcher-btn");
    const menu = document.getElementById("fv-switcher-menu");
    if (btn && menu) {
      btn.addEventListener("click", () => {
        menu.style.display = menu.style.display === "flex" ? "none" : "flex";
      });
      document.addEventListener("click", (ev) => {
        if (!pillWrap.contains(ev.target)) menu.style.display = "none";
      });
    }
  }

  if (isDemoBypass) {
    unlockAndMountSwitcher(FLOWVERSE_APPS.map((a) => a.id), false);
    return;
  }

  // Initialize a named Firebase App instance ("flowverse-guard") so it NEVER conflicts with the child app's default Firebase instance
  const existing = getApps().find((a) => a.name === "flowverse-guard");
  const guardApp = existing || initializeApp(FLOWVERSE_FIREBASE_CONFIG, "flowverse-guard");
  const guardAuth = getAuth(guardApp);
  const guardDb = getFirestore(guardApp);

  onAuthStateChanged(guardAuth, async (user) => {
    if (!user) {
      showBlocked("Please sign in through the FlowVerse Console first to open " + currentApp.name + ".");
      return;
    }

    try {
      // 1. Check if user is a FlowVerse Super Admin
      const adminSnap = await getDoc(doc(guardDb, "flowverse_admins", user.uid));
      const isAdmin = adminSnap.exists() && adminSnap.data()?.active === true;
      if (isAdmin) {
        unlockAndMountSwitcher(FLOWVERSE_APPS.map((a) => a.id), true);
        return;
      }

      // 2. Check Customer Entitlement record
      const custSnap = await getDoc(doc(guardDb, "flowverse_customers", user.uid));
      if (!custSnap.exists()) {
        showBlocked("Your FlowVerse account is registered, but no software modules have been activated yet. Contact your vendor to enable " + currentApp.name + ".");
        return;
      }

      const data = custSnap.data() || {};
      const status = String(data.status || "PENDING").toUpperCase();
      const enabledApps = Array.isArray(data.enabledApps) ? data.enabledApps : [];
      const validUntil = data.validUntil ? new Date(data.validUntil + "T23:59:59+05:30").getTime() : null;
      const isExpired = validUntil && !Number.isNaN(validUntil) && Date.now() > validUntil;

      if (status === "SUSPENDED") {
        showBlocked("Your workspace subscription is currently suspended. Please contact your FlowVerse vendor.");
        return;
      }
      if (isExpired) {
        showBlocked("Your FlowVerse subscription expired on " + data.validUntil + ". Please renew to continue using " + currentApp.name + ".");
        return;
      }
      if (!enabledApps.includes(appId)) {
        showBlocked(currentApp.name + " is not included in your active FlowVerse plan. Return to the console to open your subscribed modules.");
        return;
      }

      unlockAndMountSwitcher(enabledApps, false);
    } catch (err) {
      console.error("[FlowVerse Guard]", err);
      showBlocked("Could not verify your FlowVerse license right now. Please check your internet connection and retry from the FlowVerse Console.");
    }
  });
})();
