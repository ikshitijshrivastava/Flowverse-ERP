// FlowVerse Unified Session Guard, Customer Guidance Card, Maintenance Gate & App Switcher (v21.0.0)
// Runs inside /distribution/, /retail/, /build/, /stock/, /restaurant/
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  FLOWVERSE_SHORT_VERSION,
  getAppBrandIconHtml,
  getFvShortMarkHtml,
  getFvPrefixedAppNameHtml,
  getFlowVerseFullAppLockupHtml,
  getFlowVerseStyledAppWordmarkHtml,
  WORKSPACE_STAFF_ROLES,
  LAST_BACKUP_TS_KEY,
  loadCachedHubMasters,
  escapeHtml,
  isSubscriptionExpired,
  friendlyAuthError
} from "/firebase-config.js";
import { startRealtimeWorkspaceSync } from "/flowverse-realtime-sync.js";

const LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";
const LAST_USED_KEY = "fv_last_used_v5";
const SEEN_REFRESH_TOKEN_KEY = "fv_seen_refresh_token_v5";
const SSO_ACTIVE_KEY = "fv_sso_active_uid_v12";
const ENTITLEMENT_CACHE_PREFIX = "fv_entitlement_cache_v36_";
const WARM_BOOT_MAX_AGE_MS = 5 * 60 * 1000;
const OFFLINE_GRACE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function saveVerifiedEntitlementCache(uid, payload) {
  try {
    if (!uid || !payload) return;
    localStorage.setItem(ENTITLEMENT_CACHE_PREFIX + uid, JSON.stringify({ ...payload, cachedAtMs: Date.now() }));
  } catch {}
}

function loadVerifiedEntitlementCache(uid) {
  try {
    if (!uid) return null;
    const raw = localStorage.getItem(ENTITLEMENT_CACHE_PREFIX + uid);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.uid !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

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

  // v42.0 Clean SW registration: purges legacy Workbox caches on standalone domains & enables Home Screen install!
  let deferredInstallPrompt = null;
  if (typeof window !== "undefined") {
    window.addEventListener("beforeinstallprompt", (ev) => {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      const btn = document.getElementById("fv-switcher-install-app");
      if (btn) btn.style.display = "flex";
    });
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .then((reg) => { try { reg.update(); } catch {} })
        .catch(() => {});
    }
  }


  // v63.0 Individual App Favicon Enforcer (shows each app's crisp v61 logo clearly on Chrome/Android tabs!)
  (function enforceOfficialAppFavicon() {
    try {
      const head = document.head || document.getElementsByTagName("head")[0];
      if (!head) return;
      const validIds = new Set(["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"]);
      const favKey = validIds.has(appId) ? appId : "fv";
      head.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]').forEach((ln) => ln.remove());
      const addLink = (rel, href, type, sizes) => {
        const ln = document.createElement("link");
        ln.rel = rel;
        ln.href = href;
        if (type) ln.type = type;
        if (sizes) ln.sizes = sizes;
        head.appendChild(ln);
      };
      addLink("icon", `/favicon-${favKey}-v63.svg`, "image/svg+xml");
      addLink("icon", `/favicon-${favKey}-48.png?v=63`, "image/png", "48x48");
      addLink("icon", `/favicon-${favKey}-32.png?v=63`, "image/png", "32x32");
      addLink("shortcut icon", `/favicon-${favKey}.ico?v=63`, "image/x-icon");
      const metaTheme = head.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute("content", "#0B1120");
    } catch {}
  })();

  const FLOWVERSE_PORTAL_ORIGIN = "https://flowverse-erp.pages.dev";
  // Public RestaurantFlow table QR ordering (?table= / ?tableId= / #table=) MUST stay guest-accessible!
  if (appId === "restaurant") {
    try {
      const sp = new URLSearchParams(window.location.search || "");
      const hasTable = Boolean((sp.get("table") || sp.get("tableId") || "").trim()) || String(window.location.hash || "").startsWith("#table=");
      if (hasTable) return;
    } catch {}
  }

  const STANDALONE_HOSTS = new Set([
    "distributionflow-erp.pages.dev",
    "retailflow-erp.pages.dev",
    "stockflow-erp.pages.dev",
    "buildflow-erp.pages.dev",
    "restaurantflow-erp.pages.dev",
    "hrmsflow.pages.dev",
    "crmsflow.pages.dev",
    "accountsflow-erp.pages.dev",
    "pharmaflow-erp.pages.dev",
    "pharmaretailflow-erp.pages.dev",
    "pharmadistflow-erp.pages.dev"
  ]);
  const isStandaloneHost = (() => {
    const h = String(window.location.hostname || "").toLowerCase();
    const flag = Boolean(domScript && domScript.getAttribute("data-standalone-host") === "true");
    return flag || STANDALONE_HOSTS.has(h);
  })();

  function resolvePortalHref(relPath) {
    const p = String(relPath || "/");
    if (!isStandaloneHost || /^https?:\/\//i.test(p)) return p;
    return FLOWVERSE_PORTAL_ORIGIN + (p.startsWith("/") ? p : "/" + p);
  }

  const currentApp = FLOWVERSE_APPS.find((a) => a.id === appId) || {
    id: appId,
    name: appId.toUpperCase(),
    shortName: appId,
    path: `/${appId}/`,
    color: "#4f46e5",
    icon: "FV"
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
      // ignore storage errors
    }
  }

  // Blocking verification & guided-action overlay
  const overlay = document.createElement("div");
  overlay.id = "flowverse-guard-overlay";
  overlay.style.cssText = [
    "position:fixed", "inset:0", "z-index:2147483640",
    "background:rgba(15,23,42,0.95)", "backdrop-filter:blur(6px)",
    "display:flex", "align-items:center", "justify-content:center",
    "padding:18px", "overflow-y:auto",
    "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
    "color:#f8fafc"
  ].join(";");

  overlay.innerHTML = `
    <div id="fv-guard-card" style="max-width:500px;width:100%;background:#ffffff;color:#0f172a;border-radius:20px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.38);text-align:center;">
      <div style="margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:10px;">${getFvShortMarkHtml(46)}<span style="font-size:20px;font-weight:900;color:#94A3B8;line-height:1;">›</span>${getAppBrandIconHtml(appId, 46)}</div>
      <div id="fv-guard-pill" style="display:inline-block;padding:4px 10px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:8px;">
        VERIFYING ACCESS
      </div>
      <h2 id="fv-guard-title" style="margin:0 0 6px;font-size:20px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap;">${getFlowVerseFullAppLockupHtml(appId, { iconSize: 22, fontSize: 19 })}</h2>
      <p id="fv-guard-msg" style="margin:0 0 14px;font-size:14px;color:#475569;line-height:1.5;">
        Checking your FlowVerse single sign-on &amp; active module license...
      </p>
      <div id="fv-guard-steps" style="display:none;text-align:left;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:13px 15px;margin:0 0 16px;font-size:13px;color:#1e293b;line-height:1.55;"></div>
      <div id="fv-guard-actions" style="display:none;gap:9px;justify-content:center;flex-wrap:wrap;"></div>
    </div>
  `;

  function mountOverlay() {
    onBodyReady(() => {
      if (!document.getElementById("flowverse-guard-overlay")) {
        document.body.appendChild(overlay);
      }
    });
  }

  function removeOverlaysAndWidgets(includeBridge = false) {
    const ids = includeBridge
      ? ["flowverse-switcher-pill", "flowverse-update-bar", "fv-module-bridge-pill", "fv-module-bridge-drawer"]
      : ["flowverse-switcher-pill", "flowverse-update-bar"];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
  }

  function showBlocked(opts) {
    const cfg = typeof opts === "string"
      ? { badge: "ACCESS NOTICE", title: currentApp.name, message: opts, steps: [], primaryHref: "/", primaryLabel: "← FlowVerse Console" }
      : opts;

    removeOverlaysAndWidgets(true);
    mountOverlay();
    onBodyReady(() => {
      const pill = document.getElementById("fv-guard-pill");
      const title = document.getElementById("fv-guard-title");
      const msg = document.getElementById("fv-guard-msg");
      const stepsBox = document.getElementById("fv-guard-steps");
      const actions = document.getElementById("fv-guard-actions");

      if (pill) {
        pill.textContent = cfg.badge || "ACTION REQUIRED";
        const colors = {
          warn: ["background:#fef3c7;color:#92400e;"],
          error: ["background:#fee2e2;color:#991b1b;"],
          info: ["background:#eef2ff;color:#3730a3;"]
        };
        const styleStr = (colors[cfg.tone || "info"] || colors.info)[0];
        pill.style.cssText =
          "display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:8px;" +
          styleStr;
      }
      if (title) {
        const rawTitle = String(cfg.title || currentApp.name);
        if (rawTitle.includes(currentApp.name)) {
          title.innerHTML = escapeHtml(rawTitle).replace(escapeHtml(currentApp.name), getFlowVerseFullAppLockupHtml(appId, { iconSize: 20, fontSize: 18 }));
        } else {
          title.innerHTML = `${getFvShortMarkHtml(20)} <span>${escapeHtml(rawTitle)}</span>`;
        }
      }
      if (msg) msg.textContent = cfg.message || "";

      if (stepsBox) {
        if (Array.isArray(cfg.steps) && cfg.steps.length > 0) {
          stepsBox.innerHTML =
            '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;margin-bottom:6px;">What to do next / आगे क्या करें:</div>' +
            '<ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;">' +
            cfg.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("") +
            "</ol>";
          stepsBox.style.display = "block";
        } else {
          stepsBox.style.display = "none";
        }
      }

      if (actions) {
        const primaryHref = resolvePortalHref(cfg.primaryHref || "/");
        const primaryLabel = cfg.primaryLabel || "← FlowVerse Console";
        const secondaryBtn = cfg.secondaryHref
          ? `<a href="${escapeHtml(resolvePortalHref(cfg.secondaryHref))}" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 15px;border-radius:10px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;font-weight:700;font-size:13px;text-decoration:none;">${escapeHtml(cfg.secondaryLabel || "More Options")}</a>`
          : "";
        actions.innerHTML = `
          <a href="${escapeHtml(primaryHref)}" style="display:inline-flex;align-items:center;justify-content:center;padding:11px 18px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;">
            ${escapeHtml(primaryLabel)}
          </a>
          ${secondaryBtn}
          <button id="fv-guard-retry" type="button" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 14px;border-radius:10px;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;font-weight:700;font-size:13px;cursor:pointer;">
            ↻ Retry
          </button>
        `;
        actions.style.display = "flex";
        document.getElementById("fv-guard-retry")?.addEventListener("click", () => window.location.reload());
      }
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
          try { localStorage.setItem(SEEN_REFRESH_TOKEN_KEY, String(refreshToken)); } catch {}
        }
        bar.remove();
      });
      document.getElementById("fv-apply-refresh")?.addEventListener("click", () => {
        try { localStorage.setItem(SEEN_REFRESH_TOKEN_KEY, String(refreshToken)); } catch {}
        window.location.reload();
      });
    });
  }

  let outsideClickBound = false;
  let healthListenersBound = false;

  function getModuleStorageSnapshot() {
    const nsPrefix = `fv_ns_${appId}::`;
    const entries = {};
    let totalChars = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        // Note: flowverse-storage-scope.js strips `fv_ns_<app>::` from key(i) for THIS app's own keys
        // while leaving other apps' keys prefixed (`fv_ns_other::...`), so matching sb:/sf:/rf_ captures ONLY this app!
        const belongsHere =
          k.startsWith(nsPrefix) ||
          ((appId === "build" || appId === "stock") && (k.startsWith("sb:") || k.startsWith("sf:"))) ||
          (appId === "restaurant" && k.startsWith("rf_")) ||
          ((appId === "distribution" || appId === "retail") && k.startsWith("distflow_"));
        if (belongsHere) {
          const val = localStorage.getItem(k);
          entries[k] = val;
          totalChars += k.length + (val ? val.length : 0);
        }
      }
    } catch {
      // ignore storage read errors
    }
    return { entries, kb: Math.max(1, Math.round((totalChars * 2) / 1024)), count: Object.keys(entries).length };
  }

  function computeBackupHealth() {
    const online = navigator.onLine !== false;
    let lastTs = 0;
    try { lastTs = Number(localStorage.getItem(LAST_BACKUP_TS_KEY) || 0); } catch {}
    const daysAgo = lastTs ? Math.floor((Date.now() - lastTs) / 86400000) : null;
    if (!online) return { dotColor: "#ef4444", label: "Offline · Local Cache", backupNote: daysAgo === null ? "No local backup yet" : `Last backup: ${daysAgo}d ago` };
    if (daysAgo === null || daysAgo > 7) return { dotColor: "#f59e0b", label: "Online · Backup Due", backupNote: daysAgo === null ? "No local backup yet" : `Last backup: ${daysAgo}d ago` };
    return { dotColor: "#10b981", label: "Online · Synced & Safe", backupNote: daysAgo === 0 ? "Backed up today" : `Backed up ${daysAgo}d ago` };
  }

  function triggerLocalModuleBackup(sessionInfo) {
    const snap = getModuleStorageSnapshot();
    const wsUid = sessionInfo?.workspaceUid || sessionInfo?.uid || "";
    const cachedMasters = loadCachedHubMasters(wsUid);
    const payload = {
      schema: "FLOWVERSE_MODULE_LOCAL_BACKUP_V15",
      version: FLOWVERSE_VERSION,
      exportedAt: new Date().toISOString(),
      module: appId,
      companyName: sessionInfo?.companyName || "",
      workspaceUid: wsUid,
      userEmail: sessionInfo?.email || "",
      sharedHubMasters: cachedMasters,
      localModuleStorageKeys: snap.count,
      localModuleStorage: snap.entries
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flowverse-${appId}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    const nowIso = new Date().toISOString();
    try { localStorage.setItem(LAST_BACKUP_TS_KEY, String(Date.now())); } catch {}
    if (wsUid && !sessionInfo?.isAdmin) {
      setDoc(
        doc(guardDb, "flowverse_telemetry", wsUid),
        {
          workspaceUid: wsUid,
          lastBackupAt: nowIso,
          lastModule: appId,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      ).catch(() => {});
    }
  }

  function pingModuleTelemetry(wsUid, sessionInfo) {
    if (!wsUid || sessionInfo?.isAdmin) return;
    const key = `fv_mod_ping_${appId}_v15`;
    try {
      const prev = Number(sessionStorage.getItem(key) || 0);
      if (prev && Date.now() - prev < 15 * 60 * 1000) return;
      sessionStorage.setItem(key, String(Date.now()));
    } catch {}
    setDoc(
      doc(guardDb, "flowverse_telemetry", wsUid),
      {
        workspaceUid: wsUid,
        companyName: sessionInfo?.companyName || "",
        workspaceMode: sessionInfo?.workspaceMode || "SIMPLE",
        lastModule: appId,
        appVersion: FLOWVERSE_VERSION,
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    ).catch(() => {});
  }

  function publishBridgeContext(sessionInfo) {
    try {
      const bridge = Object.freeze({
        version: FLOWVERSE_VERSION,
        appId,
        uid: sessionInfo.uid || "",
        workspaceUid: sessionInfo.workspaceUid || sessionInfo.uid || "",
        role: sessionInfo.role || "workspace_owner",
        isReadOnly: Boolean(sessionInfo.isReadOnly),
        userName: sessionInfo.userName || "",
        email: sessionInfo.email || "",
        companyName: sessionInfo.companyName || "",
        status: sessionInfo.status || "ACTIVE",
        planName: sessionInfo.planName || "",
        releaseChannel: sessionInfo.releaseChannel || "STABLE",
        workspaceMode: sessionInfo.workspaceMode || "SIMPLE",
        governance: Object.freeze({ ...(sessionInfo.governance || {}) }),
        syncSettings: Object.freeze({ autoHubSync: true, distToStock: true, retailToStock: true, buildToStock: true, restaurantToStock: false, ...(sessionInfo.syncSettings || {}) }),
        businessSetup: Object.freeze({ ...(sessionInfo.businessSetup || {}) }),
        enabledApps: Object.freeze([...(sessionInfo.enabledApps || [])]),
        quotas: Object.freeze({ ...(sessionInfo.quotas || {}) }),
        isAdmin: Boolean(sessionInfo.isAdmin),
        firebaseConfig: Object.freeze({ ...FLOWVERSE_FIREBASE_CONFIG }),
        masters: Object.freeze(loadCachedHubMasters(sessionInfo.workspaceUid || sessionInfo.uid || "")),
        getMasters: () => loadCachedHubMasters(sessionInfo.workspaceUid || sessionInfo.uid || ""),
        downloadLocalBackup: () => triggerLocalModuleBackup(sessionInfo),
        navigateHome: () => { window.location.href = resolvePortalHref("/"); },
        switchApp: (targetId) => {
          const target = FLOWVERSE_APPS.find((a) => a.id === targetId);
          if (!target) return;
          window.location.href = isStandaloneHost && target.id !== appId ? (target.standaloneUrl || resolvePortalHref(target.path)) : target.path;
        }
      });
      window.FlowVerseBridge = bridge;
      window.dispatchEvent(new CustomEvent("flowverse:ready", { detail: bridge }));
    } catch {
      // ignore
    }
  }

  let touchGuardInstalled = false;
  function installTouchRefreshGuard() {
    if (touchGuardInstalled || typeof window === "undefined") return;
    touchGuardInstalled = true;
    try {
      // Native CSS overscroll-behavior blocks accidental pull-to-refresh at 60fps WITHOUT freezing touch scroll!
      document.documentElement.style.overscrollBehaviorY = "contain";
      document.body.style.overscrollBehaviorY = "contain";
      document.documentElement.style.overflowX = "clip";
      document.body.style.overflowX = "clip";
    } catch {}
  }

  function makeFloatingPillDraggable(wrapEl, handleEl, storageKey) {
    if (!wrapEl || !handleEl || typeof window === "undefined") return;
    const clampToViewport = (leftPx, topPx) => {
      const w = wrapEl.offsetWidth || 160;
      const h = wrapEl.offsetHeight || 42;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      return {
        x: Math.min(maxX, Math.max(8, Math.round(leftPx))),
        y: Math.min(maxY, Math.max(8, Math.round(topPx)))
      };
    };
    const applySavedPos = () => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const pos = JSON.parse(raw);
        if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
          const clamped = clampToViewport(pos.x, pos.y);
          wrapEl.style.left = clamped.x + "px";
          wrapEl.style.top = clamped.y + "px";
          wrapEl.style.bottom = "auto";
          wrapEl.style.right = "auto";
        }
      } catch {}
    };
    requestAnimationFrame(applySavedPos);
    window.addEventListener("resize", applySavedPos);

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    handleEl.style.touchAction = "none";
    handleEl.addEventListener("pointerdown", (ev) => {
      if (ev.button && ev.button !== 0) return;
      dragging = true;
      moved = false;
      startX = ev.clientX;
      startY = ev.clientY;
      const rect = wrapEl.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      try { handleEl.setPointerCapture(ev.pointerId); } catch {}
    });
    handleEl.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true;
      const clamped = clampToViewport(origLeft + dx, origTop + dy);
      wrapEl.style.left = clamped.x + "px";
      wrapEl.style.top = clamped.y + "px";
      wrapEl.style.bottom = "auto";
      wrapEl.style.right = "auto";
    });
    const finishDrag = (ev) => {
      if (!dragging) return;
      dragging = false;
      try { handleEl.releasePointerCapture(ev.pointerId); } catch {}
      if (moved) {
        wrapEl.dataset.fvJustDragged = "1";
        setTimeout(() => { delete wrapEl.dataset.fvJustDragged; }, 220);
        const rect = wrapEl.getBoundingClientRect();
        try { localStorage.setItem(storageKey, JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top) })); } catch {}
      }
    };
    handleEl.addEventListener("pointerup", finishDrag);
    handleEl.addEventListener("pointercancel", finishDrag);
  }

  function mountDualBrandPathBar(sessionInfo) {
    if (document.getElementById("fv-app-path-bar")) return;
    const bar = document.createElement("div");
    bar.id = "fv-app-path-bar";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "FlowVerse App Path & Back Navigation");
    const homeHref = resolvePortalHref("/");
    const company = String(sessionInfo?.companyName || "").trim();
    bar.innerHTML = `
      <div class="fv-pb-left">
        <button id="fv-app-back-btn" type="button" class="fv-pb-back" title="Go Back">← Back</button>
        <div class="fv-pb-brand-pair">
          <a href="${escapeHtml(homeHref)}" style="display:inline-flex;align-items:center;gap:5px;color:#fff;text-decoration:none;font-weight:800;">
            ${getFvShortMarkHtml(20)}
            <span class="fv-pb-fv-label">FlowVerse-ERP</span>
          </a>
          <span class="fv-pb-sep">›</span>
          <span class="fv-pb-sec">
            ${getFlowVerseFullAppLockupHtml(appId, { iconSize: 18, fontSize: 12.5, dark: true })}
          </span>
        </div>
      </div>
      <div id="fv-app-path-right" style="display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex-shrink:0;">
        <a href="${escapeHtml(resolvePortalHref("/?voice=1"))}" class="fv-pb-back" style="text-decoration:none;" title="Voice Quick Actions (Hindi / English)">🎤 बोलें</a>
        <div class="fv-pb-crumb" id="fv-app-path-crumb">
        ${escapeHtml(company ? `${company} · ` : "")}FlowVerse-ERP / ${escapeHtml(currentApp.shortName)}
      </div>
      </div>
    `;
    if (document.body.firstChild) {
      document.body.insertBefore(bar, document.body.firstChild);
    } else {
      document.body.appendChild(bar);
    }
    document.getElementById("fv-app-back-btn")?.addEventListener("click", () => {
      if (window.history.length > 1 && document.referrer && document.referrer.includes(window.location.host)) {
        window.history.back();
      } else {
        window.location.href = homeHref;
      }
    });
  }

  function mountLoggedInIdentityBar(sessionInfo) {
    if (document.getElementById("fv-logged-in-bar")) return;
    const email = String(sessionInfo?.email || "").trim();
    const uName = String(sessionInfo?.userName || (email ? email.split("@")[0] : "User")).trim();
    const company = String(sessionInfo?.companyName || "").trim();
    const roleKey = String(sessionInfo?.role || "workspace_owner");
    const roleLabel = WORKSPACE_STAFF_ROLES[roleKey]?.label || roleKey.toUpperCase();
    const bar = document.createElement("div");
    bar.id = "fv-logged-in-bar";
    bar.style.cssText = [
      "background:#0F172A",
      "color:#E2E8F0",
      "border-bottom:1px solid rgba(148,163,184,0.28)",
      "padding:6px 14px",
      "font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
      "font-size:12px",
      "display:flex",
      "flex-wrap:wrap",
      "align-items:center",
      "justify-content:space-between",
      "gap:6px 14px",
      "line-height:1.35"
    ].join(";");
    bar.innerHTML =
      `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;min-width:0;">` +
      `<span style="font-weight:800;color:#FFFFFF;word-break:break-word;">👤 ${escapeHtml(uName)}</span>` +
      (email ? `<span style="color:#93C5FD;font-weight:600;word-break:break-all;">✉ ${escapeHtml(email)}</span>` : "") +
      `</div>` +
      `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;font-weight:700;color:#CBD5E1;">` +
      (company ? `<span>🏢 ${escapeHtml(company)}</span>` : "") +
      `<span style="padding:1px 7px;border-radius:999px;background:rgba(37,99,235,0.28);border:1px solid rgba(96,165,250,0.4);color:#DBEAFE;">${escapeHtml(roleLabel)}</span>` +
      `<span style="padding:1px 7px;border-radius:999px;background:rgba(249,115,22,0.25);border:1px solid rgba(251,146,60,0.45);color:#FED7AA;">${escapeHtml(FLOWVERSE_SHORT_VERSION)}</span>` +
      `</div>`;
    const hdr = document.querySelector("header");
    if (hdr && hdr.parentNode) {
      hdr.parentNode.insertBefore(bar, hdr.nextSibling);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
    }
  }

  let realtimeSyncCtrl = null;

  function ensureRealtimeSyncStarted(sessionInfo, isAdmin) {
    if (!sessionInfo || !sessionInfo.uid) return;
    const wsUid = sessionInfo.workspaceUid || sessionInfo.uid;
    if (realtimeSyncCtrl && realtimeSyncCtrl._wsUid === wsUid && realtimeSyncCtrl._uid === sessionInfo.uid) return;
    try { realtimeSyncCtrl?.stop(); } catch {}
    const ctrl = startRealtimeWorkspaceSync({
      db: guardDb,
      workspaceUid: wsUid,
      uid: sessionInfo.uid,
      email: sessionInfo.email || "",
      userName: sessionInfo.userName || "",
      role: isAdmin ? "super_admin" : (sessionInfo.role || "workspace_owner"),
      appId,
      isReadOnly: Boolean(sessionInfo.isReadOnly),
      onRemoteRevoke: async () => {
        try {
          localStorage.removeItem(SSO_ACTIVE_KEY);
          localStorage.removeItem(ENTITLEMENT_CACHE_PREFIX + sessionInfo.uid);
        } catch {}
        try { await signOut(guardAuth); } catch {}
        showBlocked({
          badge: "SIGNED OUT REMOTELY",
          tone: "warn",
          title: "Signed Out From Another Device",
          message: "Your workspace owner signed out other active devices for security.",
          steps: ["Tap Sign In below to start a fresh verified session on this device."],
          primaryHref: "/?next=" + encodeURIComponent(currentApp.path),
          primaryLabel: "Sign In Again →"
        });
      }
    });
    ctrl._wsUid = wsUid;
    ctrl._uid = sessionInfo.uid;
    realtimeSyncCtrl = ctrl;
  }

  function unlockAndMountSwitcher(enabledApps, isAdmin, bannerInfo, sessionInfo) {
    ensureRealtimeSyncStarted(sessionInfo, isAdmin);
    recordLastUsed();
    onBodyReady(() => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      removeOverlaysAndWidgets(false);
      publishBridgeContext({ ...(sessionInfo || {}), enabledApps, isAdmin });
      mountLoggedInIdentityBar(sessionInfo);
      mountDualBrandPathBar(sessionInfo);
      installTouchRefreshGuard();

      if (sessionInfo && sessionInfo.isReadOnly) {
        mountUpdateOrBypassBar(
          "👁️ CA / AUDITOR READ-ONLY MODE — You can view & export compliance data, but edits are disabled by Firestore Security Rules.",
          "admin",
          ""
        );
      } else if (bannerInfo && bannerInfo.text) {
        mountUpdateOrBypassBar(bannerInfo.text, bannerInfo.variant, bannerInfo.refreshToken);
      }

      const pillWrap = document.createElement("div");
      pillWrap.id = "flowverse-switcher-pill";
      const swInitBottom = window.innerWidth <= 768 ? "68px" : "16px";
      pillWrap.style.cssText = [
        "position:fixed", `bottom:${swInitBottom}`, "left:14px", "z-index:2147483000",
        "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif"
      ].join(";");

      const allowedList = isAdmin
        ? FLOWVERSE_APPS
        : FLOWVERSE_APPS.filter((a) => enabledApps.includes(a.id));

      const menuItems = allowedList
        .map(
          (a) => `
            <a href="${escapeHtml(isStandaloneHost ? (a.id === appId ? "/" : (a.standaloneUrl || resolvePortalHref(a.path))) : a.path)}" style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:10px;text-decoration:none;color:${a.id === appId ? "#ffffff" : "#0f172a"};background:${a.id === appId ? escapeHtml(a.color) : "#f8fafc"};font-weight:700;font-size:13px;border:1px solid ${a.id === appId ? escapeHtml(a.color) : "#e2e8f0"};">
              ${getAppBrandIconHtml(a.id, 20)}
              <span>${escapeHtml(a.name)}</span>
            </a>`
        )
        .join("");

      const vendorLink = isAdmin
        ? `<a href="${escapeHtml(resolvePortalHref("/vendor/"))}" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#fef3c7;color:#92400e;font-weight:800;font-size:12px;text-decoration:none;border:1px solid #fcd34d;">
            🛡️ Vendor Command Console
          </a>`
        : "";

      const health = computeBackupHealth();
      const snapInfo = getModuleStorageSnapshot();
      const wsUid = (sessionInfo && (sessionInfo.workspaceUid || sessionInfo.uid)) || "";
      const cachedM = loadCachedHubMasters(wsUid);
      pingModuleTelemetry(wsUid, { ...(sessionInfo || {}), isAdmin });

      pillWrap.innerHTML = `
        <div id="fv-switcher-menu" style="display:none;margin-bottom:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:10px;box-shadow:0 16px 40px rgba(15,23,42,0.22);min-width:254px;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:2px 4px 6px;border-bottom:1px solid #e2e8f0;gap:6px;">
            <span style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#64748b;text-transform:uppercase;">FlowVerse-ERP ${escapeHtml(FLOWVERSE_SHORT_VERSION)}</span>
            <span style="font-size:10px;background:${isAdmin ? "#fef3c7" : "#eef2ff"};color:${isAdmin ? "#92400e" : "#3730a3"};padding:2px 7px;border-radius:999px;font-weight:800;">${isAdmin ? "ADMIN" : escapeHtml((sessionInfo && sessionInfo.workspaceMode) || "SIMPLE")}</span>
          </div>
          <div id="fv-health-box" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;font-size:11px;color:#334155;line-height:1.45;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:800;color:#0f172a;">
              <span id="fv-health-menu-dot" style="width:8px;height:8px;border-radius:999px;background:${health.dotColor};display:inline-block;"></span>
              <span id="fv-health-label">${escapeHtml(health.label)}</span>
            </div>
            <div id="fv-health-sub" style="color:#64748b;margin-top:2px;">${escapeHtml(health.backupNote)} · Local: ${snapInfo.kb} KB · Hub: ${cachedM.parties.length}P / ${cachedM.items.length}I</div>
            <button id="fv-switcher-backup" type="button" style="margin-top:6px;width:100%;padding:6px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:11px;font-weight:700;cursor:pointer;">
              ⬇ Download Local Safety Backup
            </button>
          </div>
          ${menuItems}
          ${vendorLink}
          <a href="${escapeHtml(resolvePortalHref("/?tab=masters"))}" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;font-weight:700;font-size:12px;text-decoration:none;">
            📚 Shared Hub Masters
          </a>
          <a href="${escapeHtml(resolvePortalHref("/?guide=1"))}" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#fffbeb;color:#92400e;border:1px solid #fde68a;font-weight:700;font-size:12px;text-decoration:none;">
            💡 Show Me How (20s Guides)
          </a>
          <button id="fv-switcher-install-app" type="button" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;font-weight:800;font-size:12px;cursor:pointer;">
            📲 Save ${escapeHtml(currentApp.shortName)} to Home Screen
          </button>
          <a href="${escapeHtml(resolvePortalHref("/"))}" style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:2px;padding:9px 12px;border-radius:10px;background:#0f172a;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;">
            ⌂ FlowVerse Home Console
          </a>
          <button id="fv-switcher-signout" type="button" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 12px;border-radius:10px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-weight:700;font-size:12px;cursor:pointer;">
            ⎋ Sign Out Everywhere
          </button>
        </div>
        <button id="fv-switcher-btn" type="button" title="Tap to Switch App · Drag to Reposition" style="white-space:nowrap;display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:#0f172a;color:#ffffff;font-size:12px;font-weight:700;box-shadow:0 8px 24px rgba(15,23,42,0.3);cursor:pointer;">
          <span id="fv-health-pill-dot" style="width:8px;height:8px;border-radius:999px;background:${health.dotColor};display:inline-block;"></span>
          <span><img src="/brand-icon-light.svg" alt="FV" style="width:18px;height:18px;border-radius:4px;vertical-align:middle;" /> FlowVerse-ERP</span>
          <span style="opacity:0.75;">⠿ ▴</span>
        </button>
      `;

      document.body.appendChild(pillWrap);
      const btn = document.getElementById("fv-switcher-btn");
      const menu = document.getElementById("fv-switcher-menu");
      if (btn && menu) {
        makeFloatingPillDraggable(pillWrap, btn, "fv_float_pos_switcher_v43");
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (pillWrap.dataset.fvJustDragged === "1") return;
          menu.style.display = menu.style.display === "flex" ? "none" : "flex";
        });
      }
      document.getElementById("fv-switcher-install-app")?.addEventListener("click", async () => {
        if (!isStandaloneHost && currentApp.standaloneUrl) {
          window.open(currentApp.standaloneUrl + "/?install=1", "_blank", "noopener,noreferrer");
          return;
        }
        if (deferredInstallPrompt) {
          try {
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
          } catch {}
          deferredInstallPrompt = null;
        } else {
          alert(`To save ${currentApp.name} to your Home Screen:\n1. Tap Chrome's 3-dot menu (⋮) in the top-right corner.\n2. Tap "Add to Home screen" or "Install app".\n3. Tap "Install" — ${currentApp.name} will appear with its own icon!`);
        }
      });

      try {
        if (isStandaloneHost && new URLSearchParams(window.location.search).get("install") === "1") {
          mountUpdateOrBypassBar(
            `📲 Save ${currentApp.name} to your Home Screen: tap Chrome's ⋮ menu → "Install app" / "Add to Home screen" (or open the bottom FV menu).`,
            "info",
            ""
          );
        }
      } catch {}

      document.getElementById("fv-switcher-signout")?.addEventListener("click", async () => {
        try {
          try { if (guardAuth.currentUser?.uid) localStorage.removeItem(ENTITLEMENT_CACHE_PREFIX + guardAuth.currentUser.uid); } catch {}
          localStorage.removeItem(SSO_ACTIVE_KEY);
          localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
          try { realtimeSyncCtrl?.stop(); } catch {}
        } catch {}
        try { await signOut(guardAuth); } catch {}
        if (isStandaloneHost) window.location.reload();
        else window.location.href = "/";
      });
      const refreshHealthDots = () => {
        const h = computeBackupHealth();
        const pd = document.getElementById("fv-health-pill-dot");
        const md = document.getElementById("fv-health-menu-dot");
        const lb = document.getElementById("fv-health-label");
        if (pd) pd.style.background = h.dotColor;
        if (md) md.style.background = h.dotColor;
        if (lb) lb.textContent = h.label;
      };
      document.getElementById("fv-switcher-backup")?.addEventListener("click", () => {
        triggerLocalModuleBackup(sessionInfo);
        refreshHealthDots();
        const sub = document.getElementById("fv-health-sub");
        if (sub) sub.textContent = "Backed up just now! Saved to device Downloads.";
      });
      if (!healthListenersBound) {
        healthListenersBound = true;
        window.addEventListener("online", refreshHealthDots);
        window.addEventListener("offline", refreshHealthDots);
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

  // Cross-tab logout sync
  window.addEventListener("storage", (ev) => {
    if (ev.key === LOGOUT_BROADCAST_KEY && ev.newValue) {
      showBlocked({
        badge: "SIGNED OUT",
        tone: "info",
        title: "Session Ended",
        message: "You signed out of FlowVerse in another tab.",
        steps: [
          "Tap Sign In below to open the FlowVerse Business Portal.",
          "Sign in with your registered work email and password to return straight to " + currentApp.name + "."
        ],
        primaryHref: "/?next=" + encodeURIComponent(currentApp.path),
        primaryLabel: "Sign In & Return to " + currentApp.shortName + " →"
      });
    }
  });

  mountOverlay();

  // Shared [DEFAULT] Firebase app instance for IndexedDB Auth SSO across all subpaths
  const guardApp = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
  const guardAuth = getAuth(guardApp);
  // Keep in-memory Firestore cache inside child apps so we NEVER conflict with child IndexedDB persistence!
  const guardDb = getFirestore(guardApp);

  function showStandaloneLogin(noticeText = "") {
    removeOverlaysAndWidgets(true);
    mountOverlay();
    onBodyReady(() => {
      const pill = document.getElementById("fv-guard-pill");
      const title = document.getElementById("fv-guard-title");
      const msg = document.getElementById("fv-guard-msg");
      const stepsBox = document.getElementById("fv-guard-steps");
      const actions = document.getElementById("fv-guard-actions");
      if (pill) {
        pill.textContent = "FLOWVERSE-ERP SINGLE LOGIN";
        pill.style.cssText = "display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:8px;background:#eef2ff;color:#1d4ed8;";
      }
      if (title) title.innerHTML = `<span style="margin-right:3px;">Sign In to</span> ${getFlowVerseFullAppLockupHtml(appId, { iconSize: 22, fontSize: 19 })}`;
      if (msg) {
        msg.textContent = noticeText || `Use your FlowVerse-ERP work email and password to open ${currentApp.name} directly.`;
      }
      if (stepsBox) {
        stepsBox.style.display = "block";
        stepsBox.innerHTML = `
          <div id="fv-sa-err" style="display:none;margin-bottom:10px;padding:8px 10px;border-radius:8px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:12px;font-weight:700;"></div>
          <form id="fv-sa-login-form" style="display:flex;flex-direction:column;gap:9px;">
            <label style="font-size:12px;font-weight:700;color:#334155;">Work Email
              <input id="fv-sa-email" type="email" required autocomplete="email" placeholder="owner@company.in" style="margin-top:3px;width:100%;padding:10px;border-radius:9px;border:1px solid #cbd5e1;font-size:14px;" />
            </label>
            <label style="font-size:12px;font-weight:700;color:#334155;">Password
              <input id="fv-sa-pw" type="password" required autocomplete="current-password" placeholder="Enter password" style="margin-top:3px;width:100%;padding:10px;border-radius:9px;border:1px solid #cbd5e1;font-size:14px;" />
            </label>
            <button id="fv-sa-submit" type="submit" style="padding:11px 16px;border-radius:10px;border:0;background:#2563EB;color:#ffffff;font-weight:800;font-size:14px;cursor:pointer;min-height:44px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;">${getFvShortMarkHtml(18)}<span style="opacity:0.75;font-weight:900;">›</span>${getAppBrandIconHtml(appId, 18)}<span>Sign In &amp; Open</span>${getFlowVerseStyledAppWordmarkHtml(appId, { onButton: true, fontSize: 14 })}<span>→</span></span>
            </button>
          </form>
        `;
        const form = document.getElementById("fv-sa-login-form");
        const errEl = document.getElementById("fv-sa-err");
        form?.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const email = (document.getElementById("fv-sa-email")?.value || "").trim();
          const pw = document.getElementById("fv-sa-pw")?.value || "";
          const btn = document.getElementById("fv-sa-submit");
          if (errEl) errEl.style.display = "none";
          if (btn) { btn.disabled = true; btn.textContent = "Signing in..."; }
          try {
            await signInWithEmailAndPassword(guardAuth, email, pw);
          } catch (err) {
            if (errEl) {
              errEl.textContent = friendlyAuthError(err);
              errEl.style.display = "block";
            }
            if (btn) { btn.disabled = false; btn.textContent = `Sign In & Open ${currentApp.shortName} →`; }
          }
        });
      }
      if (actions) {
        actions.style.display = "flex";
        actions.innerHTML = `
          <button id="fv-sa-reset" type="button" style="display:inline-flex;align-items:center;justify-content:center;padding:9px 13px;border-radius:10px;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;font-weight:700;font-size:12.5px;cursor:pointer;">
            Forgot Password?
          </button>
          <a href="${escapeHtml(resolvePortalHref("/?mode=signup&next=" + encodeURIComponent(currentApp.path)))}" style="display:inline-flex;align-items:center;justify-content:center;padding:9px 13px;border-radius:10px;background:#eef2ff;color:#1d4ed8;border:1px solid #bfdbfe;font-weight:700;font-size:12.5px;text-decoration:none;">
            New Business? Register on FlowVerse-ERP →
          </a>
        `;
        document.getElementById("fv-sa-reset")?.addEventListener("click", async () => {
          const email = (document.getElementById("fv-sa-email")?.value || "").trim();
          const errEl = document.getElementById("fv-sa-err");
          if (!email) {
            if (errEl) { errEl.textContent = "Enter your Work Email above first, then tap Forgot Password."; errEl.style.display = "block"; }
            return;
          }
          try {
            await sendPasswordResetEmail(guardAuth, email);
            if (errEl) {
              errEl.style.background = "#ecfdf5"; errEl.style.color = "#065f46"; errEl.style.borderColor = "#6ee7b7";
              errEl.textContent = `Password reset email sent to ${email}. Check inbox/spam.`;
              errEl.style.display = "block";
            }
          } catch (err) {
            if (errEl) { errEl.textContent = friendlyAuthError(err); errEl.style.display = "block"; }
          }
        });
      }
    });
  }

  onAuthStateChanged(guardAuth, async (user) => {
    if (!user || user.isAnonymous) {
      if (isStandaloneHost) { showStandaloneLogin(); return; }
      showBlocked({
        badge: "SIGN-IN REQUIRED",
        tone: "info",
        title: "Sign In to Open " + currentApp.name,
        message: "Your browser does not have an active FlowVerse business login yet (or your session expired).",
        steps: [
          "Tap \"Sign In & Open " + currentApp.shortName + "\" below to go to the FlowVerse Business Portal.",
          "Existing customer: enter your registered Work Email & Password (or tap Forgot Password if needed).",
          "New business: tap Register Business to create an account and request " + currentApp.name + " activation from your vendor."
        ],
        primaryHref: "/?next=" + encodeURIComponent(currentApp.path),
        primaryLabel: "Sign In & Open " + currentApp.shortName + " →",
        secondaryHref: "/?mode=signup&next=" + encodeURIComponent(currentApp.path),
        secondaryLabel: "New Business? Register"
      });
      return;
    }

    try {
      localStorage.setItem(SSO_ACTIVE_KEY, user.uid);
    } catch {}

    // v36.0 Instant Pre-Warm Boot (<50ms perceived load on same-device app switching; live Firestore re-verifies immediately!)
    const cachedEnt = loadVerifiedEntitlementCache(user.uid);
    if (
      cachedEnt &&
      Date.now() - Number(cachedEnt.cachedAtMs || 0) <= WARM_BOOT_MAX_AGE_MS &&
      (cachedEnt.isAdmin || (Array.isArray(cachedEnt.enabledApps) && cachedEnt.enabledApps.includes(appId) && !isSubscriptionExpired(cachedEnt)))
    ) {
      unlockAndMountSwitcher(cachedEnt.enabledApps || [], Boolean(cachedEnt.isAdmin), null, cachedEnt.sessionInfo || { uid: user.uid, workspaceUid: cachedEnt.workspaceUid || user.uid, email: user.email || "" });
    }

    try {
      const [adminSnap, releaseSnap, staffSnap] = await Promise.all([
        getDoc(doc(guardDb, "flowverse_admins", user.uid)),
        getDoc(doc(guardDb, "flowverse_platform", "release_control")).catch(() => null),
        getDoc(doc(guardDb, "flowverse_staff_links", user.uid)).catch(() => null)
      ]);

      const isAdmin = adminSnap.exists() && adminSnap.data()?.active === true;
      const release = releaseSnap && releaseSnap.exists() ? releaseSnap.data() : {};
      const moduleStates = release.moduleStates || {};
      const modState = String(moduleStates[appId] || "LIVE").toUpperCase();
      const globalMaintenance = release.globalMaintenance === true;
      const maintenanceMessage =
        release.maintenanceMessage ||
        currentApp.name + " is temporarily paused for a scheduled platform upgrade.";

      let bannerInfo = null;
      const refreshToken = release.refreshToken ? String(release.refreshToken) : "";
      const seenToken = (() => {
        try { return localStorage.getItem(SEEN_REFRESH_TOKEN_KEY) || ""; } catch { return ""; }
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
          workspaceUid: user.uid,
          role: "workspace_owner",
          isReadOnly: false,
          userName: String(adminSnap.data()?.name || adminSnap.data()?.displayName || user.displayName || (user.email ? user.email.split("@")[0] : "Admin")).trim(),
          email: user.email || "",
          companyName: "FlowVerse-ERP HQ (Admin)",
          status: "ACTIVE",
          planName: "Super Admin All-Access",
          releaseChannel: "PILOT",
          workspaceMode: "ENTERPRISE",
          governance: { turnoverTier: "ABOVE_10CR", approvalThresholdInr: 25000, periodLockDate: "", requireMakerChecker: true },
          quotas: { maxUsers: 100, maxBranches: 25, maxStorageMb: 1024, maxGstins: 10 }
        });
        return;
      }

      // 2. Maintenance gate
      if (globalMaintenance || modState === "MAINTENANCE") {
        showBlocked({
          badge: "SCHEDULED UPGRADE",
          tone: "warn",
          title: currentApp.name + " Is Updating",
          message: maintenanceMessage,
          steps: [
            "Your data is completely safe — we are applying an upgrade to " + currentApp.name + ".",
            "Wait a few minutes and tap Retry, or return to the FlowVerse Console to use your other active modules."
          ],
          primaryHref: "/",
          primaryLabel: "← Back to My Apps"
        });
        return;
      }

      // 3. Resolve workspace (Owner vs Linked Staff Member) & enforce staff permissions
      const staffLink = staffSnap && staffSnap.exists() ? staffSnap.data() : null;
      if (staffLink && staffLink.active !== true) {
        showBlocked({
          badge: "STAFF ACCESS REVOKED",
          tone: "error",
          title: "Your Team Access Was Paused",
          message: "Your business owner has deactivated your staff login for this FlowVerse workspace.",
          steps: [
            "Contact your Business Owner or Manager if you still need access to " + currentApp.name + ".",
            "Once re-enabled under Team & Audit, tap Retry below."
          ],
          primaryHref: "/",
          primaryLabel: "← FlowVerse Console"
        });
        return;
      }

      const workspaceUid = staffLink ? staffLink.workspaceUid : user.uid;
      const effectiveRole = staffLink ? String(staffLink.role || "billing_operator") : "workspace_owner";
      const isReadOnly = Boolean(WORKSPACE_STAFF_ROLES[effectiveRole]?.readOnly);
      const staffAllowedApps = staffLink && Array.isArray(staffLink.allowedApps) ? staffLink.allowedApps : null;

      const custSnap = await getDoc(doc(guardDb, "flowverse_customers", workspaceUid));
      if (!custSnap.exists()) {
        showBlocked({
          badge: "ACTIVATION PENDING",
          tone: "warn",
          title: "Complete Your FlowVerse Setup",
          message: "Your email is registered, but no software modules have been allocated to your business yet.",
          steps: [
            "Open the FlowVerse Console and go to the Plans & Upgrades tab.",
            "Choose a plan that includes " + currentApp.name + " and tap Request This Plan.",
            "Once your vendor activates your workspace, tap Launch → on " + currentApp.name + "."
          ],
          primaryHref: "/?tab=plans",
          primaryLabel: "View Plans & Request Access →",
          secondaryHref: "/",
          secondaryLabel: "My Apps Home"
        });
        return;
      }

      const data = custSnap.data() || {};
      const status = String(data.status || "PENDING").toUpperCase();
      const ownerEnabledApps = Array.isArray(data.enabledApps) ? data.enabledApps : [];
      const enabledApps = staffAllowedApps
        ? ownerEnabledApps.filter((id) => staffAllowedApps.includes(id))
        : ownerEnabledApps;
      const lockedModules = Array.isArray(data.lockedModules) ? data.lockedModules : [];
      const releaseChannel = String(data.releaseChannel || "STABLE").toUpperCase();

      if (modState === "PILOT_ONLY" && releaseChannel !== "PILOT") {
        showBlocked({
          badge: "PILOT ROLLOUT",
          tone: "warn",
          title: currentApp.name + " Early Access Rollout",
          message: currentApp.name + " is currently limited to Pilot workspaces during rollout.",
          steps: [
            "Return to the FlowVerse Console to continue using your other active modules.",
            "Raise a Support Ticket if you would like your account added to the Pilot channel."
          ],
          primaryHref: "/?tab=support",
          primaryLabel: "Request Pilot Access →",
          secondaryHref: "/",
          secondaryLabel: "My Apps Home"
        });
        return;
      }
      if (status === "SUSPENDED") {
        showBlocked({
          badge: "ACCOUNT SUSPENDED",
          tone: "error",
          title: "Workspace Access Paused",
          message: data.suspendedReason
            ? "Reason: " + data.suspendedReason
            : "Your FlowVerse workspace is currently suspended.",
          steps: [
            "Open the FlowVerse Console → Support & System Health tab.",
            "Contact your FlowVerse vendor to clear billing or verification holds.",
            "Once reactivated, tap Retry to resume immediately."
          ],
          primaryHref: "/?tab=support",
          primaryLabel: "Contact Support →"
        });
        return;
      }
      if (status !== "ACTIVE" && status !== "TRIAL") {
        showBlocked({
          badge: "ACTIVATION PENDING",
          tone: "warn",
          title: "Awaiting Vendor Activation (" + status + ")",
          message: "Your business account is registered and waiting for your FlowVerse vendor to activate your plan.",
          steps: [
            "Open Business Profile & Safety to make sure your firm name, mobile number, and GSTIN are filled in.",
            "Open Plans & Upgrades and tap Request This Plan for " + currentApp.name + ".",
            "Once activated by your vendor, refresh the page and tap Launch →."
          ],
          primaryHref: "/?tab=plans",
          primaryLabel: "Choose Plan & Request Activation →",
          secondaryHref: "/?tab=profile",
          secondaryLabel: "Complete Business Profile"
        });
        return;
      }
      if (isSubscriptionExpired(data)) {
        showBlocked({
          badge: "PLAN EXPIRED",
          tone: "error",
          title: "Subscription Renewal Required",
          message: "Your FlowVerse plan expired on " + data.validUntil + ".",
          steps: [
            "Open Plans & Upgrades in the FlowVerse Console and tap Request Renewal.",
            "Your historical business data remains safely stored during renewal.",
            "Once renewed by your vendor, tap Retry to resume work."
          ],
          primaryHref: "/?tab=plans",
          primaryLabel: "Request Plan Renewal →",
          secondaryHref: "/?tab=support",
          secondaryLabel: "Contact Billing Support"
        });
        return;
      }
      if (lockedModules.includes(appId) || !enabledApps.includes(appId)) {
        showBlocked({
          badge: "ADD-ON MODULE",
          tone: "info",
          title: currentApp.name + " Is Not in Your Current Plan",
          message: "Your account is active, but " + currentApp.name + " is not currently enabled on your subscription.",
          steps: [
            "Tap \"Request " + currentApp.shortName + " Add-On\" below to view plans and send a 1-tap upgrade request.",
            "Or return to My Apps to open your currently enabled modules without signing in again."
          ],
          primaryHref: "/?tab=plans",
          primaryLabel: "Request " + currentApp.shortName + " Add-On →",
          secondaryHref: "/",
          secondaryLabel: "← Open My Active Apps"
        });
        return;
      }

      const verifiedSessionInfo = {
        uid: user.uid,
        workspaceUid,
        role: effectiveRole,
        isReadOnly,
        userName: String(staffLink?.name || staffLink?.displayName || data.ownerName || user.displayName || (user.email ? user.email.split("@")[0] : "User")).trim(),
        email: user.email || "",
        companyName: data.companyName || "",
        status,
        planName: data.planName || "",
        releaseChannel,
        workspaceMode: data.workspaceMode || "SIMPLE",
        governance: data.governance || {},
        syncSettings: data.syncSettings || {},
        businessSetup: {
          gstin: data.gstin || "",
          pan: data.pan || "",
          gstStateCode: data.gstStateCode || "",
          state: data.state || "",
          city: data.city || "",
          financialYear: data.financialYear || "",
          invoicePrefix: data.invoicePrefix || "",
          upiId: data.upiId || "",
          signatoryName: data.signatoryName || "",
          invoiceFooter: data.invoiceFooter || ""
        },
        quotas: data.quotas || {}
      };
      saveVerifiedEntitlementCache(user.uid, {
        uid: user.uid,
        workspaceUid,
        isAdmin: false,
        enabledApps,
        validUntil: data.validUntil || "",
        status,
        sessionInfo: verifiedSessionInfo
      });
      unlockAndMountSwitcher(enabledApps, false, bannerInfo, verifiedSessionInfo);
    } catch (err) {
      console.error("[FlowVerse Guard]", err);
      const offlineCache = loadVerifiedEntitlementCache(user.uid);
      const cacheAgeMs = offlineCache ? Date.now() - Number(offlineCache.cachedAtMs || 0) : Infinity;
      const errStr = String(err?.code || err?.message || "").toLowerCase();
      const likelyOffline =
        (typeof navigator !== "undefined" && navigator.onLine === false) ||
        errStr.includes("offline") ||
        errStr.includes("unavailable") ||
        errStr.includes("network") ||
        errStr.includes("failed to fetch");
      if (
        likelyOffline &&
        offlineCache &&
        cacheAgeMs <= OFFLINE_GRACE_MAX_AGE_MS &&
        (offlineCache.isAdmin || (Array.isArray(offlineCache.enabledApps) && offlineCache.enabledApps.includes(appId) && !isSubscriptionExpired(offlineCache)))
      ) {
        unlockAndMountSwitcher(
          offlineCache.enabledApps || [],
          Boolean(offlineCache.isAdmin),
          {
            text: "📶 OFFLINE GRACE MODE — Working locally on cached license; will auto-verify & sync once internet returns.",
            variant: "warn",
            refreshToken: ""
          },
          offlineCache.sessionInfo || { uid: user.uid, workspaceUid: offlineCache.workspaceUid || user.uid, email: user.email || "" }
        );
        window.addEventListener("online", () => window.location.reload(), { once: true });
        return;
      }
      showBlocked({
        badge: "CONNECTION CHECK",
        tone: "warn",
        title: "Could Not Verify License",
        message: "We could not reach FlowVerse licensing servers right now.",
        steps: [
          "Check your Wi-Fi or mobile internet connection on this device.",
          "Tap Retry below, or return to the FlowVerse Console and sign in again."
        ],
        primaryHref: "/?next=" + encodeURIComponent(currentApp.path),
        primaryLabel: "← FlowVerse Console"
      });
    }
  });
})();
