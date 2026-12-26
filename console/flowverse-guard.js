// FlowVerse Unified Session Guard, Maintenance Gate, Upgrade Notifier & App Switcher (v11.0.0)
// Runs inside /distribution/, /retail/, /build/, /stock/, /restaurant/
// Uses [DEFAULT] Firebase app instance for shared IndexedDB Auth persistence,
// strict fail-closed ACTIVE/TRIAL entitlement allowlist, real-time release_control enforcement,
// and cross-tab sign-out synchronization.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  escapeHtml,
  isDateExpiredIst
} from "/firebase-config.js";

const LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";
const LAST_USED_KEY = "fv_last_used_v5";
const SEEN_REFRESH_TOKEN_KEY = "fv_seen_refresh_token_v5";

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

  function recordLastUsed() {
    try {
      const raw = localStorage.getItem(LAST_USED_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[appId] = new Date().toISOString();
      localStorage.setItem(LAST_USED_KEY, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
  }

  // Blocking verification overlay (mounted immediately; removed ONLY after access checks pass)
  const overlay = document.createElement("div");
  overlay.id = "flowverse-guard-overlay";
  overlay.style.cssText = [
    "position:fixed", "inset:0", "z-index:2147483640",
    "background:rgba(15,23,42,0.95)", "backdrop-filter:blur(6px)",
    "display:flex", "align-items:center", "justify-content:center",
    "padding:20px", "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
    "color:#f8fafc"
  ].join(";");

  overlay.innerHTML = `
    <div id="fv-guard-card" style="max-width:460px;width:100%;background:#ffffff;color:#0f172a;border-radius:18px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.35);text-align:center;">
      <div style="font-size:36px;margin-bottom:8px;">${escapeHtml(currentApp.icon)}</div>
      <h2 style="margin:0 0 6px;font-size:19px;font-weight:800;">${escapeHtml(currentApp.name)}</h2>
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

  function removeOverlaysAndWidgets() {
    for (const id of ["flowverse-switcher-pill", "flowverse-update-bar"]) {
      const el = document.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
  }

  function showBlocked(message) {
    removeOverlaysAndWidgets();
    mountOverlay();
    onBodyReady(() => {
      const msg = document.getElementById("fv-guard-msg");
      const actions = document.getElementById("fv-guard-actions");
      if (msg) msg.textContent = message;
      if (actions) actions.style.display = "flex";
    });
  }

  function mountUpdateOrBypassBar(text, variant, refreshToken) {
    onBodyReady(() => {
      const prev = document.getElementById("flowverse-update-bar");
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

      const bar = document.createElement("div");
      bar.id = "flowverse-update-bar";
      const bg = variant === "admin" ? "#92400e" : "#1e1b4b";
      bar.style.cssText = [
        "position:fixed", "top:10px", "right:12px", "z-index:2147483050",
        "max-width:420px", "background:" + bg, "color:#ffffff",
        "padding:10px 14px", "border-radius:12px",
        "box-shadow:0 12px 32px rgba(15,23,42,0.35)",
        "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
        "font-size:12px", "font-weight:600",
        "display:flex", "align-items:center", "gap:10px", "flex-wrap:wrap"
      ].join(";");

      bar.innerHTML = `
        <span style="flex:1;line-height:1.4;">${escapeHtml(text)}</span>
        ${
          refreshToken
            ? '<button id="fv-apply-refresh" type="button" style="border:0;background:#ffffff;color:#0f172a;padding:6px 10px;border-radius:8px;font-weight:800;font-size:11px;cursor:pointer;">Refresh Now</button>'
            : ""
        }
        <button id="fv-dismiss-bar" type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.16);color:#ffffff;padding:5px 8px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">✕</button>
      `;

      document.body.appendChild(bar);
      document.getElementById("fv-dismiss-bar")?.addEventListener("click", () => {
        if (refreshToken) {
          try {
            localStorage.setItem(SEEN_REFRESH_TOKEN_KEY, String(refreshToken));
          } catch {
            // ignore
          }
        }
        bar.remove();
      });
      document.getElementById("fv-apply-refresh")?.addEventListener("click", () => {
        try {
          localStorage.setItem(SEEN_REFRESH_TOKEN_KEY, String(refreshToken));
        } catch {
          // ignore
        }
        window.location.reload();
      });
    });
  }

  let outsideClickBound = false;

  function publishBridgeContext(sessionInfo) {
    try {
      const bridge = Object.freeze({
        version: FLOWVERSE_VERSION,
        appId,
        uid: sessionInfo.uid || "",
        email: sessionInfo.email || "",
        companyName: sessionInfo.companyName || "",
        status: sessionInfo.status || "ACTIVE",
        planName: sessionInfo.planName || "",
        releaseChannel: sessionInfo.releaseChannel || "STABLE",
        enabledApps: Object.freeze([...(sessionInfo.enabledApps || [])]),
        quotas: Object.freeze({ ...(sessionInfo.quotas || {}) }),
        isAdmin: Boolean(sessionInfo.isAdmin),
        firebaseConfig: Object.freeze({ ...FLOWVERSE_FIREBASE_CONFIG }),
        navigateHome: () => { window.location.href = "/"; },
        switchApp: (targetId) => {
          const target = FLOWVERSE_APPS.find((a) => a.id === targetId);
          if (target) window.location.href = target.path;
        }
      });
      window.FlowVerseBridge = bridge;
      window.dispatchEvent(new CustomEvent("flowverse:ready", { detail: bridge }));
    } catch {
      // ignore read-only global errors
    }
  }

  function unlockAndMountSwitcher(enabledApps, isAdmin, bannerInfo, sessionInfo) {
    publishBridgeContext({ ...(sessionInfo || {}), enabledApps, isAdmin });
    recordLastUsed();
    onBodyReady(() => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      removeOverlaysAndWidgets();

      if (bannerInfo && bannerInfo.text) {
        mountUpdateOrBypassBar(bannerInfo.text, bannerInfo.variant, bannerInfo.refreshToken);
      }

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
            <a href="${escapeHtml(a.path)}" style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:10px;text-decoration:none;color:${a.id === appId ? "#ffffff" : "#0f172a"};background:${a.id === appId ? escapeHtml(a.color) : "#f8fafc"};font-weight:700;font-size:13px;border:1px solid ${a.id === appId ? escapeHtml(a.color) : "#e2e8f0"};">
              <span>${escapeHtml(a.icon)}</span>
              <span>${escapeHtml(a.name)}</span>
            </a>`
        )
        .join("");

      const vendorLink = isAdmin
        ? `<a href="/vendor/" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#fef3c7;color:#92400e;font-weight:800;font-size:12px;text-decoration:none;border:1px solid #fcd34d;">
            🛡️ Vendor Command Console
          </a>`
        : "";

      pillWrap.innerHTML = `
        <div id="fv-switcher-menu" style="display:none;margin-bottom:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:10px;box-shadow:0 16px 40px rgba(15,23,42,0.22);min-width:236px;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:2px 4px 6px;border-bottom:1px solid #e2e8f0;">
            <span style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#64748b;text-transform:uppercase;">FlowVerse v${escapeHtml(FLOWVERSE_VERSION)}</span>
            ${isAdmin ? '<span style="font-size:10px;background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:999px;font-weight:800;">ADMIN</span>' : ""}
          </div>
          ${menuItems}
          ${vendorLink}
          <a href="/" style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:2px;padding:9px 12px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;">
            ⌂ FlowVerse Home Console
          </a>
          <button id="fv-switcher-signout" type="button" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-weight:700;font-size:12px;cursor:pointer;">
            ⎋ Sign Out Everywhere
          </button>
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
      document.getElementById("fv-switcher-signout")?.addEventListener("click", async () => {
        try { localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now())); } catch {}
        try { await signOut(guardAuth); } catch {}
        window.location.href = "/";
      });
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

  // Cross-tab logout sync: signing out in FlowVerse Console locks all open app tabs immediately
  window.addEventListener("storage", (ev) => {
    if (ev.key === LOGOUT_BROADCAST_KEY && ev.newValue) {
      showBlocked("You signed out of FlowVerse in another tab. Please sign in again from the FlowVerse Console.");
    }
  });

  mountOverlay();

  // Shared [DEFAULT] Firebase app instance for IndexedDB Auth SSO across all subpaths
  const guardApp = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
  const guardAuth = getAuth(guardApp);
  const guardDb = getFirestore(guardApp);

  onAuthStateChanged(guardAuth, async (user) => {
    if (!user || user.isAnonymous) {
      showBlocked("Please sign in through the FlowVerse Console first to open " + currentApp.name + ".");
      return;
    }

    try {
      // 1. Read admin status + global release_control in parallel
      const [adminSnap, releaseSnap] = await Promise.all([
        getDoc(doc(guardDb, "flowverse_admins", user.uid)),
        getDoc(doc(guardDb, "flowverse_platform", "release_control")).catch(() => null)
      ]);

      const isAdmin = adminSnap.exists() && adminSnap.data()?.active === true;
      const release = releaseSnap && releaseSnap.exists() ? releaseSnap.data() : {};
      const moduleStates = release.moduleStates || {};
      const modState = String(moduleStates[appId] || "LIVE").toUpperCase();
      const globalMaintenance = release.globalMaintenance === true;
      const maintenanceMessage =
        release.maintenanceMessage ||
        currentApp.name + " is temporarily under scheduled upgrade maintenance. Please try again shortly.";

      let bannerInfo = null;
      const refreshToken = release.refreshToken ? String(release.refreshToken) : "";
      const seenToken = (() => {
        try {
          return localStorage.getItem(SEEN_REFRESH_TOKEN_KEY) || "";
        } catch {
          return "";
        }
      })();

      if (refreshToken && refreshToken !== seenToken) {
        bannerInfo = {
          text:
            release.updateNoticeText ||
            "A newer FlowVerse upgrade (" + (release.currentVersion || FLOWVERSE_VERSION) + ") is ready.",
          variant: "update",
          refreshToken
        };
      }

      if (isAdmin) {
        if (globalMaintenance || modState === "MAINTENANCE") {
          bannerInfo = {
            text: "ADMIN BYPASS: " + currentApp.name + " is currently in MAINTENANCE mode for customers.",
            variant: "admin",
            refreshToken: ""
          };
        }
        unlockAndMountSwitcher(FLOWVERSE_APPS.map((a) => a.id), true, bannerInfo, {
          uid: user.uid,
          email: user.email || "",
          companyName: "FlowVerse HQ (Admin)",
          status: "ACTIVE",
          planName: "Super Admin All-Access",
          releaseChannel: "PILOT",
          quotas: { maxUsers: 100, maxBranches: 25, maxStorageMb: 1024, maxGstins: 10 }
        });
        return;
      }

      // 2. Enforce global or per-module maintenance gate for non-admin customers
      if (globalMaintenance || modState === "MAINTENANCE") {
        showBlocked(maintenanceMessage);
        return;
      }

      // 3. Enforce customer entitlement record (fail-closed allowlist)
      const custSnap = await getDoc(doc(guardDb, "flowverse_customers", user.uid));
      if (!custSnap.exists()) {
        showBlocked(
          "Your FlowVerse account is registered, but no software modules have been activated yet. Contact your vendor to enable " +
            currentApp.name +
            "."
        );
        return;
      }

      const data = custSnap.data() || {};
      const status = String(data.status || "PENDING").toUpperCase();
      const enabledApps = Array.isArray(data.enabledApps) ? data.enabledApps : [];
      const lockedModules = Array.isArray(data.lockedModules) ? data.lockedModules : [];
      const releaseChannel = String(data.releaseChannel || "STABLE").toUpperCase();

      if (modState === "PILOT_ONLY" && releaseChannel !== "PILOT") {
        showBlocked(
          currentApp.name +
            " is currently limited to Pilot customers while an upgrade rolls out. Contact your vendor for early access."
        );
        return;
      }
      if (status === "SUSPENDED") {
        showBlocked(
          data.suspendedReason
            ? "Workspace suspended: " + data.suspendedReason
            : "Your workspace subscription is currently suspended. Please contact your FlowVerse vendor."
        );
        return;
      }
      if (status !== "ACTIVE" && status !== "TRIAL") {
        showBlocked(
          "Your FlowVerse account is currently " + status + ". Please wait for your vendor to activate your plan."
        );
        return;
      }
      if (isDateExpiredIst(data.validUntil)) {
        showBlocked(
          "Your FlowVerse subscription expired on " +
            data.validUntil +
            ". Please renew to continue using " +
            currentApp.name +
            "."
        );
        return;
      }
      if (lockedModules.includes(appId)) {
        showBlocked(
          currentApp.name + " has been temporarily locked for your workspace by your vendor. Contact support for help."
        );
        return;
      }
      if (!enabledApps.includes(appId)) {
        showBlocked(
          currentApp.name +
            " is not included in your active FlowVerse plan. Return to the console to open your subscribed modules or request an upgrade."
        );
        return;
      }

      unlockAndMountSwitcher(enabledApps, false, bannerInfo, {
        uid: user.uid,
        email: user.email || "",
        companyName: data.companyName || "",
        status,
        planName: data.planName || "",
        releaseChannel,
        quotas: data.quotas || {}
      });
    } catch (err) {
      console.error("[FlowVerse Guard]", err);
      showBlocked(
        "Could not verify your FlowVerse license right now. Please check your internet connection and tap Retry."
      );
    }
  });
})();
