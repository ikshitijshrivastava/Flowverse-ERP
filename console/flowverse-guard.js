// FlowVerse Unified Session Guard & App Switcher Bar (v2 Hardened)
// Uses [DEFAULT] Firebase app instance for shared IndexedDB Auth persistence,
// strictly fail-closed ACTIVE/TRIAL entitlement allowlist, and ES-module safe URL parsing.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { FLOWVERSE_FIREBASE_CONFIG, FLOWVERSE_APPS } from "/firebase-config.js";

(function initFlowVerseGuard() {
  const urlAppId = (() => {
    try {
      return new URL(import.meta.url).searchParams.get("app") || "";
    } catch {
      return "";
    }
  })();

  const domScript = document.querySelector('script[src*="flowverse-guard.js"][data-app-id]');
  const appId = (urlAppId || (domScript && domScript.getAttribute("data-app-id")) || "").trim().toLowerCase();
  if (!appId) return;

  const currentApp = FLOWVERSE_APPS.find((a) => a.id === appId) || {
    id: appId,
    name: appId.toUpperCase(),
    shortName: appId,
    color: "#4f46e5",
    icon: "⚡"
  };

  function onBodyReady(fn) {
    if (document.body) fn();
    else document.addEventListener("DOMContentLoaded", fn, { once: true });
  }

  function escapeText(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isValidIsoDate(val) {
    return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
  }

  function isDateExpiredIst(validUntil) {
    if (!isValidIsoDate(validUntil)) return false;
    const expiryMs = new Date(validUntil.trim() + "T23:59:59+05:30").getTime();
    return !Number.isNaN(expiryMs) && Date.now() > expiryMs;
  }

  // Blocking verification overlay (mounted immediately, removed only after entitlement passes)
  const overlay = document.createElement("div");
  overlay.id = "flowverse-guard-overlay";
  overlay.style.cssText = [
    "position:fixed", "inset:0", "z-index:2147483640",
    "background:rgba(15,23,42,0.94)", "backdrop-filter:blur(6px)",
    "display:flex", "align-items:center", "justify-content:center",
    "padding:20px", "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
    "color:#f8fafc"
  ].join(";");

  overlay.innerHTML = `
    <div id="fv-guard-card" style="max-width:440px;width:100%;background:#ffffff;color:#0f172a;border-radius:18px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.35);text-align:center;">
      <div style="font-size:36px;margin-bottom:8px;">${escapeText(currentApp.icon)}</div>
      <h2 style="margin:0 0 6px;font-size:19px;font-weight:800;">${escapeText(currentApp.name)}</h2>
      <p id="fv-guard-msg" style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.5;">
        Verifying your FlowVerse workspace access...
      </p>
      <div id="fv-guard-actions" style="display:none;gap:10px;justify-content:center;flex-wrap:wrap;">
        <a href="/" style="display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">
          ← FlowVerse Console
        </a>
        <button id="fv-guard-retry" type="button" style="display:inline-flex;align-items:center;justify-content:center;padding:11px 16px;border-radius:10px;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;font-weight:700;font-size:14px;cursor:pointer;">
          ↻ Retry
        </button>
      </div>
    </div>
  `;

  function mountOverlay() {
    onBodyReady(() => {
      if (!document.getElementById("flowverse-guard-overlay")) {
        document.body.appendChild(overlay);
      }
      const retryBtn = document.getElementById("fv-guard-retry");
      if (retryBtn && !retryBtn.dataset.bound) {
        retryBtn.dataset.bound = "1";
        retryBtn.addEventListener("click", () => window.location.reload());
      }
    });
  }

  function removeSwitcher() {
    const existingPill = document.getElementById("flowverse-switcher-pill");
    if (existingPill && existingPill.parentNode) {
      existingPill.parentNode.removeChild(existingPill);
    }
  }

  function showBlocked(message) {
    removeSwitcher();
    mountOverlay();
    onBodyReady(() => {
      const msg = document.getElementById("fv-guard-msg");
      const actions = document.getElementById("fv-guard-actions");
      if (msg) msg.textContent = message;
      if (actions) actions.style.display = "flex";
    });
  }

  let outsideClickBound = false;

  function unlockAndMountSwitcher(enabledApps, isAdmin) {
    onBodyReady(() => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      removeSwitcher();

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
            <a href="${escapeText(a.path)}" style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:10px;text-decoration:none;color:${a.id === appId ? "#ffffff" : "#0f172a"};background:${a.id === appId ? escapeText(a.color) : "#f8fafc"};font-weight:700;font-size:13px;border:1px solid ${a.id === appId ? escapeText(a.color) : "#e2e8f0"};">
              <span>${escapeText(a.icon)}</span>
              <span>${escapeText(a.name)}</span>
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
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          menu.style.display = menu.style.display === "flex" ? "none" : "flex";
        });
      }
      if (!outsideClickBound) {
        outsideClickBound = true;
        document.addEventListener("click", (ev) => {
          const wrap = document.getElementById("flowverse-switcher-pill");
          const m = document.getElementById("fv-switcher-menu");
          if (wrap && m && !wrap.contains(ev.target)) {
            m.style.display = "none";
          }
        });
      }
    });
  }

  mountOverlay();

  // CRITICAL: Use the [DEFAULT] Firebase app instance inside this ES-module registry so Firebase Auth
  // reads the exact same IndexedDB key (`firebase:authUser:<apiKey>:[DEFAULT]`) written by console/app.js.
  const guardApp = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
  const guardAuth = getAuth(guardApp);
  const guardDb = getFirestore(guardApp);

  onAuthStateChanged(guardAuth, async (user) => {
    if (!user) {
      showBlocked("Please sign in through the FlowVerse Console first to open " + currentApp.name + ".");
      return;
    }

    try {
      // 1. Check FlowVerse Super Admin
      const adminSnap = await getDoc(doc(guardDb, "flowverse_admins", user.uid));
      const isAdmin = adminSnap.exists() && adminSnap.data()?.active === true;
      if (isAdmin) {
        unlockAndMountSwitcher(FLOWVERSE_APPS.map((a) => a.id), true);
        return;
      }

      // 2. Check Customer Entitlement record (fail-closed allowlist)
      const custSnap = await getDoc(doc(guardDb, "flowverse_customers", user.uid));
      if (!custSnap.exists()) {
        showBlocked("Your FlowVerse account is registered, but no software modules have been activated yet. Contact your vendor to enable " + currentApp.name + ".");
        return;
      }

      const data = custSnap.data() || {};
      const status = String(data.status || "PENDING").toUpperCase();
      const enabledApps = Array.isArray(data.enabledApps) ? data.enabledApps : [];

      if (status === "SUSPENDED") {
        showBlocked("Your workspace subscription is currently suspended. Please contact your FlowVerse vendor.");
        return;
      }
      if (status !== "ACTIVE" && status !== "TRIAL") {
        showBlocked("Your FlowVerse account is currently " + status + ". Please wait for your vendor to activate your plan.");
        return;
      }
      if (isDateExpiredIst(data.validUntil)) {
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
      showBlocked("Could not verify your FlowVerse license right now. Please check your internet connection and tap Retry.");
    }
  });
})();
