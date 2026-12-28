// FlowVerse-ERP Zero-CDN Offline Billing & Order Queue Engine (v32.6.0)
// Safely stores RetailFlow POS bills & DistributionFlow orders locally when mobile data drops,
// and auto-syncs them idempotently when internet returns.

const PREFIX = "fv_offline_q_v1__";

function readQueue(namespace) {
  try {
    const raw = localStorage.getItem(PREFIX + namespace);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(namespace, list) {
  try {
    localStorage.setItem(PREFIX + namespace, JSON.stringify(list || []));
    return true;
  } catch {
    return false;
  }
}

export function isLikelyOfflineError(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "").toLowerCase();
  return (
    code.includes("unavailable") ||
    code.includes("network") ||
    msg.includes("offline") ||
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("client is offline")
  );
}

export function enqueueOfflineOp(namespace, id, payload) {
  const list = readQueue(namespace);
  if (list.some((x) => x.id === id)) return list.length;
  list.push({ id, queuedAtMs: Date.now(), payload });
  writeQueue(namespace, list);
  return list.length;
}

export function listOfflineOps(namespace) {
  return readQueue(namespace);
}

export function removeOfflineOp(namespace, id) {
  const next = readQueue(namespace).filter((x) => x.id !== id);
  writeQueue(namespace, next);
  return next.length;
}

export function countOfflineOps(namespace) {
  return readQueue(namespace).length;
}

export function mountOfflineQueuePill({ containerSelector, namespace, onSyncNow }) {
  const container = document.querySelector(containerSelector);
  if (!container) return { refresh: () => {} };

  let pill = document.getElementById("fv-offline-q-pill");
  if (!pill) {
    pill = document.createElement("button");
    pill.id = "fv-offline-q-pill";
    pill.type = "button";
    pill.style.cssText =
      "display:none;align-items:center;gap:5px;padding:5px 10px;border-radius:9px;" +
      "border:1px solid rgba(251,146,60,0.75);background:#EA580C;color:#fff;" +
      "font-size:11.5px;font-weight:800;cursor:pointer;min-height:33px;white-space:nowrap;";
    container.insertBefore(pill, container.firstChild);
  }

  let syncing = false;
  const refresh = () => {
    const cnt = countOfflineOps(namespace);
    if (cnt <= 0) {
      pill.style.display = "none";
      return;
    }
    pill.style.display = "inline-flex";
    pill.disabled = syncing;
    pill.textContent = syncing
      ? `🔄 Syncing (${cnt})...`
      : navigator.onLine === false
      ? `📶 Offline Saved: ${cnt}`
      : `🔄 Sync Offline (${cnt})`;
  };

  const triggerSync = async () => {
    if (syncing || countOfflineOps(namespace) === 0 || navigator.onLine === false) {
      refresh();
      return;
    }
    syncing = true;
    refresh();
    try {
      await onSyncNow?.();
    } finally {
      syncing = false;
      refresh();
    }
  };

  pill.addEventListener("click", triggerSync);
  window.addEventListener("online", () => {
    refresh();
    setTimeout(triggerSync, 900);
  });
  window.addEventListener("offline", refresh);
  refresh();

  return { refresh, triggerSync };
}
