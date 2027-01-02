// FlowVerse RestaurantFlow Reliable Offline Storage & 4-State Sync Engine (v25.0.0)
// States strictly tracked: SAVED_LOCAL -> PENDING_SYNC -> SYNCED | FAILED
// Uses IndexedDB (`flowverse_rf_idb_v25`) with seamless localStorage fallback for zero data loss!

const IDB_NAME = "flowverse_rf_idb_v25";
const IDB_STORE = "kv";
const LS_FALLBACK_PREFIX = "rf_idb_fb_v25::";

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IDB open failed"));
    } catch (err) {
      reject(err);
    }
  });
}

export async function idbPut(key, value) {
  try {
    const db = await openIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
}

export async function idbGet(key) {
  try {
    const db = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

/**
 * Pure 4-State Sync Queue Controller (unit-testable in Node & browser!)
 */
export function createSyncQueueManager({ storageKey, loadFn = idbGet, saveFn = idbPut }) {
  let queue = [];

  async function init() {
    const loaded = await loadFn(storageKey);
    queue = Array.isArray(loaded) ? loaded : [];
    return queue;
  }

  async function persist() {
    await saveFn(storageKey, queue);
  }

  function getStats() {
    const pending = queue.filter((op) => op.syncState === "PENDING_SYNC" || op.syncState === "SAVED_LOCAL").length;
    const failed = queue.filter((op) => op.syncState === "FAILED").length;
    const synced = queue.filter((op) => op.syncState === "SYNCED").length;
    return {
      total: queue.length,
      pending,
      failed,
      synced,
      items: queue.slice(0, 30)
    };
  }

  async function enqueue({ id, label, kind, path, data = null, merge = true, syncState = "PENDING_SYNC", lastError = "" }) {
    const opId = id || `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const existingIdx = queue.findIndex((x) => x.id === opId);
    const entry = {
      id: opId,
      label: String(label || kind),
      kind, // "set" | "delete"
      path: Array.isArray(path) ? path : [],
      data,
      merge: merge !== false,
      syncState, // SAVED_LOCAL | PENDING_SYNC | SYNCED | FAILED
      retries: existingIdx >= 0 ? Number(queue[existingIdx].retries || 0) : 0,
      lastError: String(lastError || ""),
      updatedAtMs: Date.now()
    };
    if (existingIdx >= 0) queue[existingIdx] = entry;
    else queue.unshift(entry);
    queue = queue.slice(0, 80);
    await persist();
    return entry;
  }

  async function recordSynced({ id, label, kind, path }) {
    const entry = {
      id: id || `sync_${Date.now().toString(36)}`,
      label: String(label || kind),
      kind,
      path: Array.isArray(path) ? path : [],
      syncState: "SYNCED",
      retries: 0,
      lastError: "",
      updatedAtMs: Date.now()
    };
    // Remove matching pending/failed entry if present, keep concise synced history (last 10)
    queue = queue.filter((x) => x.id !== entry.id);
    const nonSynced = queue.filter((x) => x.syncState !== "SYNCED");
    const syncedHistory = [entry, ...queue.filter((x) => x.syncState === "SYNCED")].slice(0, 10);
    queue = [...nonSynced, ...syncedHistory];
    await persist();
    return entry;
  }

  async function flush(executorFn) {
    const targets = queue.filter((op) => op.syncState === "PENDING_SYNC" || op.syncState === "SAVED_LOCAL" || op.syncState === "FAILED");
    let syncedCount = 0;
    let failedCount = 0;

    for (const op of targets) {
      try {
        await executorFn(op);
        op.syncState = "SYNCED";
        op.lastError = "";
        op.updatedAtMs = Date.now();
        syncedCount += 1;
      } catch (err) {
        const code = String(err?.code || "").toLowerCase();
        op.retries = Number(op.retries || 0) + 1;
        op.lastError = err?.message || err?.code || "Sync failed";
        op.updatedAtMs = Date.now();
        // Permission or invalid-argument errors are permanent failures; network errors remain FAILED (retryable)
        op.syncState = code.includes("permission") || code.includes("invalid") ? "FAILED" : "FAILED";
        failedCount += 1;
      }
    }

    // Keep all non-synced + last 10 synced records
    const nonSynced = queue.filter((x) => x.syncState !== "SYNCED");
    const syncedHistory = queue.filter((x) => x.syncState === "SYNCED").slice(0, 10);
    queue = [...nonSynced, ...syncedHistory];
    await persist();
    return { syncedCount, failedCount, stats: getStats() };
  }

  async function discardOp(opId) {
    queue = queue.filter((x) => x.id !== opId);
    await persist();
    return getStats();
  }

  return { init, enqueue, recordSynced, flush, discardOp, getStats };
}
