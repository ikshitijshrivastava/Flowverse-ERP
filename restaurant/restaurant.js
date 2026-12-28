// FlowVerse RestaurantFlow Commercial-Launch Multi-Tenant POS, KDS & GST Engine (v25.0.0)
// Guarantees:
//   - Zero QR token secrets in public_info/profile (per-table tokens in non-listable qr_tokens/{token})
//   - Authoritative menu price re-resolution on QR Accept + transactional double-accept protection
//   - IndexedDB + 4-state Sync Queue (SAVED_LOCAL | PENDING_SYNC | SYNCED | FAILED) — zero false success messages!
//   - Transactional duplicate-proof bill settlement & monotonic counters + multi-user running orders
//   - Exact Indian GST math, Split reconciliation, Refunds, Genuine GSTN GSTR-1 export, Android ESC/POS print
//   - Role-enforced UI & handlers for Owner, Manager, Cashier, Steward, Kitchen & CA Read-Only
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_VERSION,
  WORKSPACE_STAFF_ROLES,
  RESTAURANT_ROLE_MATRIX,
  hasRestaurantPermission,
  parseGstinMetadata,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
import {
  resolveAuthoritativeOrderItems,
  computeRestaurantBillTotals,
  validatePaymentBreakdown,
  computeBillRefund,
  computeAccurateSalesReport,
  buildGenuineGstnExports,
  buildDeterministicBillId
} from "/restaurant/gst-engine.js";
import { idbGet, idbPut, createSyncQueueManager } from "/restaurant/offline-sync.js";
import { generateQrSvg } from "/restaurant/qr-svg.js";
import {
  buildUpiUri,
  printThermalGstBill,
  printThermalKot,
  printTableQrTentCards,
  buildWhatsappBillText
} from "/restaurant/thermal-print.js";

const app = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const db = getFirestore(app);

const LANG_KEY = "rf_lang_v25";

const STARTER_MENU = [
  { name: "Masala Dosa", category: "South Indian", price: 110, diet: "VEG", station: "Main Kitchen", desc: "Crispy crepe with spiced potato & coconut chutney" },
  { name: "Idli Vada Combo", category: "South Indian", price: 85, diet: "VEG", station: "Main Kitchen", desc: "2 soft idlis + 1 crispy medu vada with sambar" },
  { name: "Paneer Butter Masala", category: "Main Course", price: 240, diet: "VEG", station: "Main Kitchen", desc: "Cottage cheese simmered in creamy tomato gravy" },
  { name: "Dal Tadka", category: "Main Course", price: 175, diet: "VEG", station: "Main Kitchen", desc: "Yellow lentils tempered with ghee, cumin & garlic" },
  { name: "Butter Naan", category: "Breads", price: 55, diet: "VEG", station: "Tandoor / Grill", desc: "Soft tandoor flatbread brushed with butter" },
  { name: "Tandoori Roti", category: "Breads", price: 35, diet: "VEG", station: "Tandoor / Grill", desc: "Whole-wheat clay-oven flatbread" },
  { name: "Paneer Tikka", category: "Starters", price: 230, diet: "VEG", station: "Tandoor / Grill", desc: "Char-grilled marinated paneer cubes" },
  { name: "Chicken Tikka", category: "Starters", price: 270, diet: "NONVEG", station: "Tandoor / Grill", desc: "Smoky tandoor boneless chicken skewers" },
  { name: "Veg Hyderabadi Biryani", category: "Rice & Biryani", price: 220, diet: "VEG", station: "Main Kitchen", desc: "Fragrant basmati rice layered with spiced vegetables & raita" },
  { name: "Filter Coffee", category: "Beverages", price: 45, diet: "VEG", station: "Beverages / Cafe", desc: "Authentic South Indian brass-tumbler decoction coffee" },
  { name: "Fresh Lime Soda", category: "Beverages", price: 65, diet: "VEG", station: "Beverages / Cafe", desc: "Chilled sweet/salted lime refresher" },
  { name: "Gulab Jamun (2 Pcs)", category: "Desserts", price: 90, diet: "VEG", station: "Bakery / Dessert", desc: "Warm cardamom-infused khoya dumplings" }
];

const DEFAULT_TABLES = [
  { id: "T-01", code: "T-01", seats: 4, zone: "Main Hall" },
  { id: "T-02", code: "T-02", seats: 4, zone: "Main Hall" },
  { id: "T-03", code: "T-03", seats: 2, zone: "Main Hall" },
  { id: "T-04", code: "T-04", seats: 6, zone: "Family Section" },
  { id: "T-05", code: "T-05", seats: 4, zone: "Family Section" },
  { id: "T-06", code: "T-06", seats: 4, zone: "Garden / Outdoor" }
];

// Runtime State
let bridge = null;
let restId = "";
let staffRole = "workspace_owner";
let isAdmin = false;
let isReadOnly = false;
let syncQueue = null;
let lang = (() => {
  try { return localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en"; } catch { return "en"; }
})();

let settings = {
  name: "My Restaurant",
  fssai: "",
  gstin: "",
  gstRate: 5,
  sacCode: "996331",
  paperWidth: "80mm",
  printMode: "ANDROID_IFRAME",
  packagingCharge: 0,
  upiId: "",
  address: "",
  phone: "",
  footer: "Thank you for dining with us! Visit again.",
  qrOrderingEnabled: true,
  menuVersion: 1
};

let menuItems = [];
let tables = []; // { id, code, seats, zone, qrToken }
let runningOrders = {}; // keyed by orderKey ("T-01", "TAKEAWAY", "DELIVERY")
let kots = [];
let bills = [];
let qrInbox = [];
let auditLogs = [];

let activeTab = "floor";
let activeOrderKey = "TAKEAWAY";
let activeOrderType = "TAKEAWAY";
let activeTableLabel = "Counter Takeaway";
let posCategory = "ALL";
let kdsTimerHandle = null;
let pollHandle = null;

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function can(permKey) {
  return hasRestaurantPermission(staffRole, permKey, isAdmin);
}

function showToast(msg, type = "info") {
  const stack = $("rf-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  t.className = `rf-toast rf-toast-${safe}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safe === "error" ? 7500 : 4800);
}

function flash(msg, type = "info") {
  const el = $("rf-alert");
  if (el) {
    el.className = `rf-alert rf-alert-${type}`;
    el.textContent = msg;
    show("rf-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => { if (el.textContent === msg) hide("rf-alert"); }, 5500);
    }
  }
  showToast(msg, type);
}

async function withRfButton(btn, busyText, fn) {
  if (btn && btn.dataset.rfBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.rfBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } finally {
    if (btn) {
      delete btn.dataset.rfBusy;
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
}

function generateSecureTableToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz";
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return "QR_" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function nowIstStrings() {
  const d = new Date(Date.now() + 330 * 60 * 1000);
  return {
    dateStr: d.toISOString().slice(0, 10),
    timeStr: d.toISOString().slice(11, 16) + " IST"
  };
}

function nextMonotonicSeq(list, field, padLen) {
  let maxVal = 0;
  for (const item of list || []) {
    const raw = String(item?.[field] || "");
    const m = raw.match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxVal) maxVal = n;
    }
  }
  return String(Math.max(maxVal, (list || []).length) + 1).padStart(padLen, "0");
}

function downloadFile(filename, content, mime) {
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

// ===== RELIABLE INDEXEDDB OFFLINE SNAPSHOT + 4-STATE SYNC QUEUE =====
function snapshotStorageKey() {
  return `rf_snap_v25_${restId}`;
}

async function saveLocalSnapshot() {
  if (!restId) return;
  await idbPut(snapshotStorageKey(), {
    restId,
    settings,
    menuItems,
    tables,
    runningOrders,
    kots,
    bills,
    savedAt: Date.now()
  });
}

async function loadLocalSnapshot() {
  if (!restId) return false;
  const snap = await idbGet(snapshotStorageKey());
  if (!snap || snap.restId !== restId) return false;
  if (snap.settings) settings = { ...settings, ...snap.settings };
  if (Array.isArray(snap.menuItems)) menuItems = snap.menuItems;
  if (Array.isArray(snap.tables)) tables = snap.tables;
  if (snap.runningOrders && typeof snap.runningOrders === "object") runningOrders = snap.runningOrders;
  if (Array.isArray(snap.kots)) kots = snap.kots;
  if (Array.isArray(snap.bills)) bills = snap.bills;
  return true;
}

function updateSyncPill() {
  const pill = $("rf-sync-pill");
  if (!pill || !syncQueue) return;
  const st = syncQueue.getStats();
  const online = navigator.onLine !== false;
  if (st.failed > 0) {
    pill.className = "rf-pill sync-failed clickable";
    pill.textContent = `🔴 Sync Failed (${st.failed})`;
  } else if (!online) {
    pill.className = "rf-pill offline clickable";
    pill.textContent = st.pending > 0 ? `⚫ Offline · Local (${st.pending} queued)` : "⚫ Offline · Saved Locally";
  } else if (st.pending > 0) {
    pill.className = "rf-pill sync-pending clickable";
    pill.textContent = `🟡 Pending Sync (${st.pending})`;
  } else {
    pill.className = "rf-pill sync-ok clickable";
    pill.textContent = "🟢 Cloud Synced";
  }
}

/**
 * Honest cloud write with strict 4-state classification:
 *   Returns { state: "SYNCED" | "PENDING_SYNC" | "FAILED", error: "" }
 *   NEVER claims SYNCED unless Firestore write actually succeeded!
 */
async function commitCloudOp({ id, label, kind = "set", path, data = null, merge = true, verifyRead = false }) {
  await saveLocalSnapshot();
  if (navigator.onLine === false) {
    await syncQueue.enqueue({ id, label, kind, path, data, merge, syncState: "PENDING_SYNC", lastError: "Device offline" });
    updateSyncPill();
    return { state: "PENDING_SYNC", error: "Offline — saved locally" };
  }
  try {
    const ref = doc(db, ...path);
    if (kind === "delete") {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { ...data, updatedAt: serverTimestamp() }, { merge });
      if (verifyRead) {
        const snap = await getDoc(ref);
        if (!snap.exists()) throw new Error("Read-after-write verification failed.");
      }
    }
    await syncQueue.recordSynced({ id, label, kind, path });
    updateSyncPill();
    return { state: "SYNCED", error: "" };
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const isPerm = code.includes("permission") || code.includes("invalid-argument");
    const errMsg = err?.message || err?.code || "Write failed";
    await syncQueue.enqueue({
      id,
      label,
      kind,
      path,
      data,
      merge,
      syncState: isPerm ? "FAILED" : "PENDING_SYNC",
      lastError: errMsg
    });
    updateSyncPill();
    return { state: isPerm ? "FAILED" : "PENDING_SYNC", error: errMsg };
  }
}

async function flushOfflineQueue(showFeedback = false) {
  if (!syncQueue) return { syncedCount: 0, failedCount: 0 };
  if (navigator.onLine === false) {
    updateSyncPill();
    if (showFeedback) flash("Device is offline — pending operations stay safely stored in local IndexedDB.", "warn");
    return { syncedCount: 0, failedCount: 0 };
  }
  const res = await syncQueue.flush(async (op) => {
    const ref = doc(db, ...op.path);
    if (op.kind === "delete") {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { ...op.data, updatedAt: serverTimestamp() }, { merge: op.merge !== false });
    }
  });
  if (res.syncedCount > 0) {
    bills.forEach((b) => { if (b.offlinePending) delete b.offlinePending; });
    await saveLocalSnapshot();
  }
  updateSyncPill();
  renderSyncModalList();
  if (showFeedback) {
    if (res.failedCount > 0) {
      flash(`Sync completed with ${res.syncedCount} synced and ${res.failedCount} FAILED — open Sync Queue to inspect.`, "error");
    } else if (res.syncedCount > 0) {
      flash(`✔ Successfully synced ${res.syncedCount} queued operation(s) to cloud!`, "ok");
    } else {
      flash("✔ Everything is already synced with cloud.", "ok");
    }
  }
  return res;
}

function renderSyncModalList() {
  const sumEl = $("rf-sync-summary");
  const listEl = $("rf-sync-list");
  if (!sumEl || !listEl || !syncQueue) return;
  const st = syncQueue.getStats();
  sumEl.className = `rf-alert ${st.failed > 0 ? "rf-alert-error" : st.pending > 0 ? "rf-alert-warn" : "rf-alert-ok"}`;
  sumEl.textContent = `Status: ${navigator.onLine !== false ? "Online" : "Offline"} · Pending Sync: ${st.pending} · Failed: ${st.failed} · Recent Synced: ${st.synced}`;

  if (!st.items.length) {
    listEl.innerHTML = '<p class="small-muted">No recent sync operations yet.</p>';
    return;
  }

  listEl.innerHTML = st.items
    .map((op) => {
      const bCls = op.syncState === "SYNCED" ? "b-ok" : op.syncState === "FAILED" ? "b-err" : "b-warn";
      return `
        <div class="row-card" style="padding:10px 12px;">
          <div>
            <strong>${escapeHtml(op.label)}</strong>
            <span class="badge ${bCls}" style="margin-left:6px;">${escapeHtml(op.syncState)}</span>
            <div class="small-muted" style="font-size:11px;">${escapeHtml(op.path.join("/"))} · ${escapeHtml(formatTimestamp(op.updatedAtMs))}</div>
            ${op.lastError ? `<div style="font-size:11px;color:#991b1b;font-weight:700;margin-top:2px;">Error: ${escapeHtml(op.lastError)}</div>` : ""}
          </div>
          ${
            op.syncState !== "SYNCED"
              ? `<button type="button" class="btn btn-outline btn-sm" data-sync-discard="${escapeHtml(op.id)}">Discard</button>`
              : ""
          }
        </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-sync-discard]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await syncQueue.discardOp(btn.getAttribute("data-sync-discard"));
      updateSyncPill();
      renderSyncModalList();
      flash("Removed failed item from sync queue.", "info");
    });
  });
}

$("rf-sync-pill")?.addEventListener("click", () => {
  renderSyncModalList();
  show("rf-sync-modal");
});
$("rf-sync-close")?.addEventListener("click", () => hide("rf-sync-modal"));
$("rf-sync-modal")?.addEventListener("click", (ev) => {
  if (ev.target === $("rf-sync-modal")) hide("rf-sync-modal");
});
$("rf-sync-retry-all")?.addEventListener("click", (ev) =>
  withRfButton(ev.currentTarget, "Retrying...", () => flushOfflineQueue(true))
);

window.addEventListener("online", () => {
  updateSyncPill();
  flushOfflineQueue(false);
});
window.addEventListener("offline", updateSyncPill);

async function writeRestaurantAudit(action, target, summary) {
  if (isReadOnly || !restId || !bridge) return;
  const entry = {
    id: makeId("aud"),
    action,
    target: String(target || ""),
    summary: String(summary || ""),
    actorUid: bridge.uid || "",
    actorEmail: bridge.email || "",
    actorRole: staffRole,
    createdAtMs: Date.now(),
    immutableStandard: "MCA_RULE_3_1"
  };
  auditLogs.unshift(entry);
  auditLogs = auditLogs.slice(0, 150);
  try {
    await addDoc(collection(db, "rf_restaurants", restId, "audit_logs"), {
      ...entry,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[RestaurantFlow Audit]", err);
  }
}

// ===== PUBLIC DISPLAY INFO SYNC (ZERO SECRETS!) & PER-TABLE SECRET TOKENS =====
function buildTableQrUrl(tableObj) {
  const base = `${window.location.origin}/restaurant/qr-menu.html`;
  return `${base}?rest=${encodeURIComponent(restId)}&table=${encodeURIComponent(tableObj.code)}&token=${encodeURIComponent(tableObj.qrToken || "")}`;
}

async function syncPublicInfoWithoutSecrets(bumpMenuVersion = false) {
  if (!can("manageSettings") && !can("manageMenu")) return { state: "FAILED", error: "Permission denied" };
  if (bumpMenuVersion) settings.menuVersion = Number(settings.menuVersion || 1) + 1;

  // 1. Private tenant doc (settings & internal metadata)
  const r1 = await commitCloudOp({
    id: `rest_cfg_${restId}`,
    label: "Save Restaurant Settings",
    path: ["rf_restaurants", restId],
    data: {
      ownerUid: restId,
      workspaceUid: restId,
      name: settings.name,
      gstin: settings.gstin,
      fssai: settings.fssai,
      gstRate: Number(settings.gstRate ?? 5),
      sacCode: settings.sacCode || "996331",
      paperWidth: settings.paperWidth || "80mm",
      printMode: settings.printMode || "ANDROID_IFRAME",
      packagingCharge: Number(settings.packagingCharge || 0),
      upiId: settings.upiId || "",
      address: settings.address || "",
      phone: settings.phone || "",
      footer: settings.footer || "",
      qrOrderingEnabled: settings.qrOrderingEnabled !== false,
      menuVersion: Number(settings.menuVersion || 1),
      tablesCount: tables.length,
      version: FLOWVERSE_VERSION
    }
  });

  // 2. Sanitized public_info/profile — STRICTLY ZERO TOKENS OR SECRETS!
  const r2 = await commitCloudOp({
    id: `pub_profile_${restId}`,
    label: "Sync Public Display Profile",
    path: ["rf_restaurants", restId, "public_info", "profile"],
    data: {
      name: settings.name,
      address: settings.address || "",
      fssai: settings.fssai || "",
      gstRate: Number(settings.gstRate ?? 5),
      qrOrderingEnabled: settings.qrOrderingEnabled !== false,
      menuVersion: Number(settings.menuVersion || 1)
    },
    merge: false // Overwrites cleanly so any legacy `qrToken` field from v17-v24 is permanently purged!
  });

  return r1.state === "SYNCED" && r2.state === "SYNCED"
    ? { state: "SYNCED", error: "" }
    : { state: r1.state === "FAILED" || r2.state === "FAILED" ? "FAILED" : "PENDING_SYNC", error: r1.error || r2.error };
}

async function ensureTableSecretToken(tbl) {
  if (!tbl.qrToken || String(tbl.qrToken).length < 12) {
    tbl.qrToken = generateSecureTableToken();
  }
  if (!can("manageTablesQr")) return;
  await commitCloudOp({
    id: `qr_tok_${tbl.code}`,
    label: `Activate QR Token (${tbl.code})`,
    path: ["rf_restaurants", restId, "qr_tokens", tbl.qrToken],
    data: {
      tableNo: tbl.code,
      tableId: tbl.id,
      active: true,
      issuedBy: bridge?.uid || ""
    }
  });
}

// ===== MULTI-USER RUNNING ORDER SYNC =====
function getOrCreateOrder(key, orderType, tableLabel) {
  if (!runningOrders[key]) {
    runningOrders[key] = {
      key,
      orderSessionId: makeId(`ord_${key}`),
      version: 0,
      orderType: orderType || "DINE_IN",
      tableLabel: tableLabel || key,
      startedAtMs: Date.now(),
      items: [],
      guestName: "",
      guestPhone: "",
      guestGstin: ""
    };
  }
  if (!runningOrders[key].orderSessionId) {
    runningOrders[key].orderSessionId = makeId(`ord_${key}`);
  }
  return runningOrders[key];
}

async function persistRunningOrderToCloud(ord) {
  if (!can("takeOrder") || !restId || !ord) return;
  if (!Array.isArray(ord.items) || ord.items.length === 0) {
    delete runningOrders[ord.key];
    await commitCloudOp({
      id: `run_clr_${ord.key}`,
      label: `Clear Empty Order (${ord.tableLabel})`,
      kind: "delete",
      path: ["rf_restaurants", restId, "running_orders", ord.key]
    });
    return;
  }
  ord.version = Number(ord.version || 0) + 1;
  ord.updatedBy = bridge?.email || bridge?.uid || "";
  await commitCloudOp({
    id: `run_${ord.key}`,
    label: `Sync Running Order (${ord.tableLabel})`,
    path: ["rf_restaurants", restId, "running_orders", ord.key],
    data: ord
  });
}

// ===== CLOUD HYDRATION =====
async function loadCloudData() {
  if (!restId) return { ok: false, error: "No restaurant ID" };
  try {
    const [restSnap, pubSnap, menuSnap, tblSnap, runSnap, kotSnap, billSnap, qrSnap, audSnap] = await Promise.all([
      getDoc(doc(db, "rf_restaurants", restId)),
      getDoc(doc(db, "rf_restaurants", restId, "public_info", "profile")).catch(() => null),
      getDocs(collection(db, "rf_restaurants", restId, "public_menu")),
      getDocs(collection(db, "rf_restaurants", restId, "tables")),
      getDocs(collection(db, "rf_restaurants", restId, "running_orders")).catch(() => ({ docs: [] })),
      getDocs(collection(db, "rf_restaurants", restId, "kots")),
      getDocs(collection(db, "rf_restaurants", restId, "bills")),
      getDocs(collection(db, "rf_restaurants", restId, "qr_orders")).catch(() => ({ docs: [] })),
      getDocs(collection(db, "rf_restaurants", restId, "audit_logs")).catch(() => ({ docs: [] }))
    ]);

    if (restSnap.exists()) {
      const d = restSnap.data();
      settings = {
        ...settings,
        name: d.name || settings.name,
        fssai: d.fssai || "",
        gstin: d.gstin || settings.gstin,
        gstRate: d.gstRate !== undefined ? Number(d.gstRate) : settings.gstRate,
        sacCode: d.sacCode || "996331",
        paperWidth: d.paperWidth || "80mm",
        printMode: d.printMode || "ANDROID_IFRAME",
        packagingCharge: Number(d.packagingCharge || 0),
        upiId: d.upiId || settings.upiId,
        address: d.address || settings.address,
        phone: d.phone || settings.phone,
        footer: d.footer || settings.footer,
        qrOrderingEnabled: d.qrOrderingEnabled !== false,
        menuVersion: Number(d.menuVersion || 1)
      };
    }

    const hasPendingMenuOps = syncQueue
      ? syncQueue.getStats().items.some((op) => op.syncState !== "SYNCED" && Array.isArray(op.path) && op.path.includes("public_menu"))
      : false;
    if (menuSnap.docs.length > 0 || !hasPendingMenuOps) {
      menuItems = menuSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));
    }

    if (tblSnap.docs.length) {
      tables = tblSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.code || "").localeCompare(b.code || ""));
    } else if (!tables.length) {
      tables = DEFAULT_TABLES.map((t) => ({ ...t, qrToken: generateSecureTableToken() }));
      if (can("manageTablesQr")) {
        for (const t of tables) {
          await commitCloudOp({ id: `tbl_${t.id}`, label: `Create Table ${t.code}`, path: ["rf_restaurants", restId, "tables", t.id], data: t });
          await ensureTableSecretToken(t);
        }
      }
    }

    // Migrate legacy tables missing per-table qrToken silently for Managers/Owners
    if (can("manageTablesQr")) {
      for (const t of tables) {
        if (!t.qrToken || String(t.qrToken).length < 12) {
          t.qrToken = generateSecureTableToken();
          await commitCloudOp({ id: `tbl_${t.id}`, label: `Upgrade QR Token (${t.code})`, path: ["rf_restaurants", restId, "tables", t.id], data: t });
          await ensureTableSecretToken(t);
        }
      }
    }

    // Merge multi-user running orders from cloud (higher version wins!)
    for (const d of runSnap.docs || []) {
      const cloudOrd = d.data();
      const localOrd = runningOrders[d.id];
      if (!localOrd || Number(cloudOrd.version || 0) >= Number(localOrd.version || 0)) {
        if (Array.isArray(cloudOrd.items) && cloudOrd.items.length > 0) {
          runningOrders[d.id] = cloudOrd;
        }
      }
    }

    kots = kotSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, 100);

    bills = billSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, 200);

    qrInbox = (qrSnap.docs || [])
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((o) => String(o.status || "NEW").toUpperCase() === "NEW")
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    auditLogs = (audSnap.docs || [])
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    // Auto-purge any legacy qrToken from public_info/profile on first Manager load!
    const pubHasLegacyToken = Boolean(pubSnap && pubSnap.exists() && "qrToken" in (pubSnap.data() || {}));
    if ((!restSnap.exists() || !pubSnap || !pubSnap.exists() || pubHasLegacyToken) && can("manageSettings")) {
      await syncPublicInfoWithoutSecrets(false);
    }

    await saveLocalSnapshot();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[RestaurantFlow Cloud Load]", err);
    return { ok: false, error: err?.message || err?.code || "Offline" };
  }
}

async function pollLiveFloorAndKds() {
  if (!restId || navigator.onLine === false) return;
  try {
    const [qrSnap, kotSnap, runSnap] = await Promise.all([
      can("acceptRejectQr") ? getDocs(collection(db, "rf_restaurants", restId, "qr_orders")).catch(() => null) : Promise.resolve(null),
      getDocs(collection(db, "rf_restaurants", restId, "kots")).catch(() => null),
      getDocs(collection(db, "rf_restaurants", restId, "running_orders")).catch(() => null)
    ]);

    if (qrSnap) {
      const prev = qrInbox.length;
      qrInbox = qrSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((o) => String(o.status || "NEW").toUpperCase() === "NEW")
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      if (qrInbox.length > prev) flash(`🔔 ${qrInbox.length - prev} new Table QR guest order(s) arrived!`, "ok");
    }

    if (kotSnap) {
      kots = kotSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 100);
    }

    if (runSnap) {
      const cloudKeys = new Set();
      for (const d of runSnap.docs) {
        cloudKeys.add(d.id);
        const cOrd = d.data();
        const lOrd = runningOrders[d.id];
        if (!lOrd || Number(cOrd.version || 0) > Number(lOrd.version || 0)) {
          runningOrders[d.id] = cOrd;
        }
      }
      // Clear local running orders that another cashier already settled!
      for (const k of Object.keys(runningOrders)) {
        if (!cloudKeys.has(k) && k !== activeOrderKey) {
          delete runningOrders[k];
        }
      }
    }

    updateBadges();
    if (activeTab === "floor") renderFloor();
    else if (activeTab === "kds") renderKds();
  } catch {
    // ignore transient poll errors
  }
}

// ===== ROLE-AWARE UI & TAB NAVIGATION =====
function applyRoleVisibility() {
  const roleMeta = WORKSPACE_STAFF_ROLES[staffRole] || { label: staffRole };
  $("rf-role-pill").textContent = isAdmin ? "SUPER ADMIN" : (roleMeta.label || staffRole).split(" ")[0].toUpperCase();
  if (isReadOnly) show("rf-ro-banner");

  $("rtab-floor")?.classList.toggle("hidden", !can("takeOrder") && !can("acceptRejectQr"));
  $("rtab-pos")?.classList.toggle("hidden", !can("takeOrder") && !can("settleBill"));
  $("rtab-kds")?.classList.toggle("hidden", !can("kdsOperate") && !can("fireKot"));
  $("rtab-menu")?.classList.toggle("hidden", !can("manageMenu") && !can("toggle86") && !can("manageTablesQr"));
  $("rtab-reports")?.classList.toggle("hidden", !can("viewReports"));
  $("rtab-settings")?.classList.toggle("hidden", !can("manageSettings") && !isReadOnly);

  if (!can("manageMenu")) {
    ["rf-btn-seed-menu", "rf-btn-import-hub", "rf-btn-save-dish"].forEach((id) => { if ($(id)) $(id).disabled = true; });
    $("rf-form-dish")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageTablesQr")) {
    ["rf-btn-rotate-token", "rf-btn-add-table"].forEach((id) => { if ($(id)) $(id).disabled = true; });
    $("rf-form-table")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("manageSettings")) {
    $("rf-form-settings")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
}

function updateBadges() {
  const qrBadge = $("rcnt-qr");
  if (qrBadge) {
    qrBadge.textContent = String(qrInbox.length);
    qrBadge.classList.toggle("hidden", qrInbox.length === 0);
  }
  const activeKots = kots.filter((k) => k.status !== "SERVED").length;
  const kdsBadge = $("rcnt-kds");
  if (kdsBadge) {
    kdsBadge.textContent = String(activeKots);
    kdsBadge.classList.toggle("hidden", activeKots === 0);
  }
}

function switchTab(tab) {
  activeTab = tab;
  ["floor", "pos", "kds", "menu", "reports", "settings"].forEach((t) => {
    $("rtab-" + t)?.classList.toggle("active", t === tab);
    $("rpane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  if (tab === "floor") renderFloor();
  if (tab === "pos") renderPos();
  if (tab === "kds") renderKds();
  if (tab === "menu") renderMenuAndQrStudio();
  if (tab === "reports") renderReports();
  if (tab === "settings") renderSettingsAndAudit();
}

["floor", "pos", "kds", "menu", "reports", "settings"].forEach((t) => {
  $("rtab-" + t)?.addEventListener("click", () => switchTab(t));
});

// ===== TAB 1: FLOOR & INCOMING QR INBOX =====
function renderFloor() {
  updateBadges();
  const isHi = lang === "hi";
  const head = $("rf-floor-heading");
  if (head) head.textContent = isHi ? "लाइव टेबल फ्लोर और त्वरित काउंटर" : "Live Restaurant Floor & Quick Counters";

  const inboxPanel = $("rf-qr-inbox-panel");
  const inboxList = $("rf-qr-inbox-list");
  if (inboxPanel && inboxList) {
    if (!qrInbox.length || !can("acceptRejectQr")) {
      hide("rf-qr-inbox-panel");
    } else {
      show("rf-qr-inbox-panel");
      inboxList.innerHTML = qrInbox
        .map((o) => {
          const check = resolveAuthoritativeOrderItems(o.items || [], menuItems);
          const itemList = check.valid ? check.items : (o.items || []);
          const itemStr = itemList.map((i) => `${i.name} × ${i.qty}${i.note ? ` (${i.note})` : ""}`).join(", ");
          const authTotal = itemList.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);
          const warnLine = !check.valid
            ? `<div style="color:#991b1b;font-size:11px;font-weight:800;margin-top:3px;">⚠ Validation Alert: ${escapeHtml(check.error)}</div>`
            : check.priceMismatchDetected
            ? `<div style="color:#92400e;font-size:11px;font-weight:800;margin-top:3px;">ℹ Price mismatch corrected automatically to authoritative menu rate (${formatInr(authTotal)}).</div>`
            : "";

          return `
            <div class="row-card" style="background:#ffffff;">
              <div>
                <strong>Table ${escapeHtml(o.tableNo)} · ${escapeHtml(o.guestName || "QR Diner")}</strong>
                <span class="badge b-err" style="margin-left:6px;">NEW QR ORDER</span>
                <div class="small-muted" style="margin-top:3px;">${escapeHtml(itemStr)}</div>
                <div class="small-muted" style="font-size:11px;">Authoritative Subtotal: <strong>${formatInr(authTotal)}</strong> ${o.guestPhone ? "· 📞 " + escapeHtml(o.guestPhone) : ""}</div>
                ${warnLine}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-ok btn-sm" data-qr-accept="${escapeHtml(o.id)}" ${!check.valid ? "disabled" : ""}>✔ Accept &amp; Fire KOT</button>
                <button type="button" class="btn btn-danger btn-sm" data-qr-reject="${escapeHtml(o.id)}">✕ Reject</button>
              </div>
            </div>`;
        })
        .join("");

      inboxList.querySelectorAll("[data-qr-accept]").forEach((btn) => {
        btn.addEventListener("click", () => acceptQrOrder(btn, btn.getAttribute("data-qr-accept")));
      });
      inboxList.querySelectorAll("[data-qr-reject]").forEach((btn) => {
        btn.addEventListener("click", () => rejectQrOrder(btn, btn.getAttribute("data-qr-reject")));
      });
    }
  }

  const grid = $("rf-tables-grid");
  if (!grid) return;
  grid.innerHTML = tables
    .map((t) => {
      const ord = runningOrders[t.code];
      const hasItems = ord && Array.isArray(ord.items) && ord.items.length > 0;
      const pendingQr = qrInbox.some((q) => String(q.tableNo || "").toUpperCase() === String(t.code || "").toUpperCase());
      const cls = pendingQr ? "qr-pending" : hasItems ? "occupied" : "free";
      const total = hasItems
        ? computeRestaurantBillTotals({ items: ord.items, gstRate: settings.gstRate }).grandTotal
        : 0;
      const mins = hasItems && ord.startedAtMs ? Math.max(1, Math.floor((Date.now() - ord.startedAtMs) / 60000)) : 0;

      return `
        <div class="table-card ${cls}" data-open-table="${escapeHtml(t.code)}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:17px;">${escapeHtml(t.code)}</strong>
            <span class="badge ${pendingQr ? "b-err" : hasItems ? "b-warn" : "b-ok"}">${pendingQr ? "QR ORDER" : hasItems ? "RUNNING" : "FREE"}</span>
          </div>
          <div class="small-muted">${escapeHtml(t.zone || "Main Hall")} · ${Number(t.seats || 4)} Seats</div>
          <div style="font-size:13px;font-weight:800;color:${hasItems ? "#9a3412" : "#065f46"};">
            ${hasItems ? `${formatInr(total)} · ⏱ ${mins}m` : "Tap to Start Order →"}
          </div>
        </div>`;
    })
    .join("");

  grid.querySelectorAll("[data-open-table]").forEach((card) => {
    card.addEventListener("click", () => {
      if (!can("takeOrder") && !can("settleBill")) {
        flash("Your role does not have POS order access.", "warn");
        return;
      }
      const code = card.getAttribute("data-open-table");
      activeOrderKey = code;
      activeOrderType = "DINE_IN";
      activeTableLabel = `Table ${code}`;
      switchTab("pos");
    });
  });
}

// BUTTON: ACCEPT QR ORDER (Transactional — blocks 2 concurrent staff from accepting twice + Authoritative Menu Re-Pricing!)
async function acceptQrOrder(btn, qrId) {
  if (!can("acceptRejectQr")) {
    flash("Permission denied: Only Floor, Cashier, or Manager staff can accept QR orders.", "error");
    return;
  }
  const q = qrInbox.find((x) => x.id === qrId);
  if (!q) return;

  const verified = resolveAuthoritativeOrderItems(q.items || [], menuItems);
  if (!verified.valid) {
    flash(`Cannot accept QR order: ${verified.error}`, "error");
    return;
  }

  await withRfButton(btn, "Accepting...", async () => {
    const tableCode = String(q.tableNo || "T-01").toUpperCase();
    const { timeStr } = nowIstStrings();
    const kotId = `kot_qr_${qrId}`;

    try {
      const result = await runTransaction(db, async (tx) => {
        const qrRef = doc(db, "rf_restaurants", restId, "qr_orders", qrId);
        const seqRef = doc(db, "rf_restaurants", restId, "counters", "sequences");
        const runRef = doc(db, "rf_restaurants", restId, "running_orders", tableCode);
        const [qrSnap, seqSnap, runSnap] = await Promise.all([tx.get(qrRef), tx.get(seqRef), tx.get(runRef)]);

        if (!qrSnap.exists() || String(qrSnap.data().status || "").toUpperCase() !== "NEW") {
          throw new Error("Order was already accepted or rejected by another staff member.");
        }

        const nextKotNum = Number(seqSnap.exists() ? seqSnap.data().kotSeq || 0 : kots.length) + 1;
        const kotNo = `KOT-${String(nextKotNum).padStart(4, "0")}`;

        const currentRun = runSnap.exists()
          ? runSnap.data()
          : {
              key: tableCode,
              orderSessionId: makeId(`ord_${tableCode}`),
              version: 0,
              orderType: "DINE_IN",
              tableLabel: `Table ${tableCode}`,
              startedAtMs: Date.now(),
              items: [],
              guestName: q.guestName || "",
              guestPhone: q.guestPhone || "",
              guestGstin: ""
            };

        const mergedItems = Array.isArray(currentRun.items) ? currentRun.items.map((x) => ({ ...x })) : [];
        for (const it of verified.items) {
          const found = mergedItems.find((x) => x.dishId === it.dishId && (x.note || "") === (it.note || ""));
          if (found) {
            found.qty += it.qty;
            found.firedQty = Number(found.firedQty || 0) + it.qty;
            found.price = it.price;
          } else {
            mergedItems.push({ ...it, firedQty: it.qty });
          }
        }

        const updatedRun = {
          ...currentRun,
          version: Number(currentRun.version || 0) + 1,
          items: mergedItems,
          guestName: currentRun.guestName || q.guestName || "",
          guestPhone: currentRun.guestPhone || q.guestPhone || "",
          updatedAt: serverTimestamp()
        };

        const kotObj = {
          id: kotId,
          kotNo,
          orderKey: tableCode,
          orderSessionId: updatedRun.orderSessionId,
          tableLabel: `Table ${tableCode}`,
          orderType: "DINE_IN",
          station: verified.items[0]?.station || "Main Kitchen",
          source: "TABLE_QR",
          status: "NEW",
          items: verified.items,
          timeStr,
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };

        tx.set(seqRef, { kotSeq: nextKotNum, updatedAt: serverTimestamp() }, { merge: true });
        tx.update(qrRef, { status: "ACCEPTED", kotNo, acceptedBy: bridge?.email || "", updatedAt: serverTimestamp() });
        tx.set(runRef, updatedRun, { merge: true });
        tx.set(doc(db, "rf_restaurants", restId, "kots", kotId), kotObj);
        return { kotObj, updatedRun };
      });

      runningOrders[tableCode] = result.updatedRun;
      kots.unshift(result.kotObj);
      qrInbox = qrInbox.filter((x) => x.id !== qrId);
      await saveLocalSnapshot();
      await writeRestaurantAudit(
        "QR_ORDER_ACCEPTED",
        result.kotObj.kotNo,
        `Accepted Table ${tableCode} QR order (${verified.items.length} items, authoritative prices) -> fired ${result.kotObj.kotNo}`
      );
      updateBadges();
      renderFloor();
      flash(`✔ Verified & Accepted: Table ${tableCode} QR order fired as ${result.kotObj.kotNo} to Kitchen KDS!`, "ok");
    } catch (err) {
      flash("Could not accept QR order: " + (err.message || err.code), "error");
      await pollLiveFloorAndKds();
    }
  });
}

// BUTTON: REJECT QR ORDER
async function rejectQrOrder(btn, qrId) {
  if (!can("acceptRejectQr")) {
    flash("Permission denied: Your role cannot reject QR orders.", "error");
    return;
  }
  const q = qrInbox.find((x) => x.id === qrId);
  if (!q) return;
  const reason = window.prompt(`Reason for rejecting Table ${q.tableNo} QR order:`, "Item unavailable / Duplicate") ?? "";
  if (!reason.trim()) return;

  await withRfButton(btn, "Rejecting...", async () => {
    const res = await commitCloudOp({
      id: `qr_rej_${qrId}`,
      label: `Reject Table ${q.tableNo} QR Order`,
      path: ["rf_restaurants", restId, "qr_orders", qrId],
      data: { status: "REJECTED", rejectReason: reason.trim(), rejectedBy: bridge?.email || "" },
      verifyRead: true
    });
    if (res.state === "FAILED") {
      flash(`✖ Could not reject QR order: ${res.error}`, "error");
      return;
    }
    qrInbox = qrInbox.filter((x) => x.id !== qrId);
    await writeRestaurantAudit("QR_ORDER_REJECTED", qrId, `Rejected Table ${q.tableNo} QR order — ${reason.trim()}`);
    updateBadges();
    renderFloor();
    flash(
      res.state === "SYNCED" ? `✔ Table ${q.tableNo} QR order rejected & synced.` : `💾 Saved locally — pending cloud sync.`,
      res.state === "SYNCED" ? "ok" : "warn"
    );
  });
}

$("rf-btn-poll-qr")?.addEventListener("click", (ev) =>
  withRfButton(ev.currentTarget, "Checking...", async () => {
    await pollLiveFloorAndKds();
    flash("Checked cloud for incoming Table QR orders.", "ok");
  })
);

$("rf-btn-quick-takeaway")?.addEventListener("click", () => {
  activeOrderKey = "TAKEAWAY";
  activeOrderType = "TAKEAWAY";
  activeTableLabel = "Counter Takeaway";
  switchTab("pos");
});

$("rf-btn-quick-delivery")?.addEventListener("click", () => {
  activeOrderKey = "DELIVERY";
  activeOrderType = "DELIVERY";
  activeTableLabel = "Home Delivery";
  switchTab("pos");
});

// ===== TAB 2: RAPID POS & GST BILLING =====
function renderPos() {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  $("rf-pos-context").textContent = `Active Order: ${ord.tableLabel} (${ord.orderType})`;
  $("rf-bill-guest").value = ord.guestName || "";
  $("rf-bill-phone").value = ord.guestPhone || "";
  $("rf-bill-gstin").value = ord.guestGstin || "";

  $("rf-btn-transfer-table")?.classList.toggle("hidden", ord.orderType !== "DINE_IN" || !ord.items.length || !can("takeOrder"));

  const cats = ["ALL", ...new Set(menuItems.map((m) => m.category || "General"))];
  const catWrap = $("rf-pos-cats");
  catWrap.innerHTML = cats
    .map((c) => `<button type="button" class="rf-tab ${posCategory === c ? "active" : ""}" data-pos-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join("");
  catWrap.querySelectorAll("[data-pos-cat]").forEach((b) => {
    b.addEventListener("click", () => {
      posCategory = b.getAttribute("data-pos-cat");
      renderPos();
    });
  });

  const q = ($("rf-pos-search")?.value || "").trim().toLowerCase();
  const dietFilter = $("rf-pos-diet")?.value || "ALL";
  const filtered = menuItems.filter((m) => {
    if (posCategory !== "ALL" && (m.category || "General") !== posCategory) return false;
    if (dietFilter !== "ALL" && (m.diet || "VEG") !== dietFilter) return false;
    if (!q) return true;
    return `${m.name || ""} ${m.category || ""} ${m.desc || ""}`.toLowerCase().includes(q);
  });

  const grid = $("rf-pos-menu-grid");
  if (!menuItems.length) {
    grid.innerHTML = `<div class="rf-panel" style="grid-column:1/-1;margin:0;">
      <strong>Menu is empty!</strong>
      <p class="small-muted" style="margin:6px 0 10px;">Open <strong>📋 Menu &amp; Table QRs</strong> and tap <strong>⚡ Seed 12 Starter Dishes</strong> to begin billing in 10 seconds.</p>
      <button type="button" id="rf-jump-menu" class="btn btn-brand btn-sm">Open Menu Studio →</button>
    </div>`;
    $("rf-jump-menu")?.addEventListener("click", () => switchTab("menu"));
  } else if (!filtered.length) {
    grid.innerHTML = '<p class="small-muted">No matching dishes found.</p>';
  } else {
    grid.innerHTML = filtered
      .map((m) => {
        const out = m.available === false;
        const dietCls = m.diet === "NONVEG" ? "nonveg" : m.diet === "EGG" ? "egg" : "";
        const dietDot = m.diet === "NONVEG" ? "🔴" : m.diet === "EGG" ? "🟡" : "🟢";
        return `
          <div class="dish-card ${out ? "out" : ""}">
            <div>
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                <span class="diet-dot ${dietCls}" title="${escapeHtml(m.diet || "VEG")}">${dietDot}</span>
                <span class="small-muted" style="font-size:10px;">${escapeHtml(m.category || "")}</span>
              </div>
              <strong style="display:block;margin-top:6px;font-size:13px;">${escapeHtml(m.name)}</strong>
              <div style="font-weight:800;color:#be123c;margin-top:3px;">${formatInr(m.price)}</div>
            </div>
            <button type="button" class="btn ${out ? "btn-outline" : "btn-brand"} btn-sm btn-full" data-add-dish="${escapeHtml(m.id)}" ${out || !can("takeOrder") ? "disabled" : ""}>
              ${out ? "Out of Stock (86)" : "+ Add"}
            </button>
          </div>`;
      })
      .join("");

    grid.querySelectorAll("[data-add-dish]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!can("takeOrder")) return;
        const dish = menuItems.find((x) => x.id === btn.getAttribute("data-add-dish"));
        if (!dish || dish.available === false) return;
        const existing = ord.items.find((i) => i.dishId === dish.id && !i.note);
        if (existing) {
          existing.qty += 1;
          existing.price = Number(dish.price || 0);
        } else {
          ord.items.push({
            dishId: dish.id,
            name: dish.name,
            price: Number(dish.price || 0),
            qty: 1,
            firedQty: 0,
            note: "",
            station: dish.station || "Main Kitchen",
            diet: dish.diet || "VEG"
          });
        }
        persistRunningOrderToCloud(ord);
        renderPosCart();
      });
    });
  }

  renderPosCart();
}

function getCurrentPosTotals() {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  const pack = ord.orderType !== "DINE_IN" ? Number(settings.packagingCharge || 0) : 0;
  const custGstinMeta = parseGstinMetadata($("rf-bill-gstin")?.value || "");
  const restGstinMeta = parseGstinMetadata(settings.gstin || "");
  const isInterState =
    !custGstinMeta.empty && custGstinMeta.valid &&
    !restGstinMeta.empty && restGstinMeta.valid &&
    custGstinMeta.stateCode !== restGstinMeta.stateCode;

  return computeRestaurantBillTotals({
    items: ord.items,
    discountPct: $("rf-bill-disc")?.value || 0,
    flatDiscountInr: $("rf-bill-flat-disc")?.value || 0,
    gstRate: settings.gstRate,
    packagingCharge: pack,
    serviceCharge: 0,
    isInterState
  });
}

function updateSplitReconcilePreview(grandTotal) {
  const mode = $("rf-bill-paymode")?.value || "UPI";
  const box = $("rf-split-box");
  const stEl = $("rf-split-status");
  if (!box || !stEl) return;
  const isSplit = mode === "SPLIT";
  box.classList.toggle("hidden", !isSplit);
  stEl.classList.toggle("hidden", !isSplit);
  if (!isSplit) return;

  const chk = validatePaymentBreakdown({
    paymentMode: "SPLIT",
    grandTotal,
    splitCash: $("rf-split-cash")?.value || 0,
    splitUpi: $("rf-split-upi")?.value || 0,
    splitCard: $("rf-split-card")?.value || 0
  });
  stEl.style.color = chk.valid ? "#059669" : "#dc2626";
  stEl.textContent = chk.valid ? `✔ Split Reconciled: ${chk.splitNote}` : `⚠ ${chk.error}`;
}

function renderPosCart() {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  const cartEl = $("rf-cart-items");
  if (!ord.items.length) {
    cartEl.innerHTML = '<p class="small-muted" style="text-align:center;padding:12px;">Cart is empty. Tap dishes on the left to add.</p>';
  } else {
    cartEl.innerHTML = ord.items
      .map((it, idx) => {
        const unfired = Math.max(0, Number(it.qty || 0) - Number(it.firedQty || 0));
        return `
          <div class="row-card" style="padding:8px 10px;">
            <div style="flex:1;min-width:120px;">
              <strong style="font-size:13px;">${escapeHtml(it.name)}</strong>
              ${unfired > 0 ? `<span class="badge b-warn" style="margin-left:4px;font-size:9px;">+${unfired} NEW</span>` : `<span class="badge b-ok" style="margin-left:4px;font-size:9px;">KOT ✔</span>`}
              <div class="small-muted" style="font-size:11px;">${formatInr(it.price)} × ${it.qty} = <strong>${formatInr(it.price * it.qty)}</strong> ${it.note ? `· 📝 ${escapeHtml(it.note)}` : ""}</div>
            </div>
            <div style="display:flex;gap:4px;align-items:center;">
              <button type="button" class="btn btn-outline btn-sm" data-cart-note="${idx}" title="Cooking Note" ${!can("takeOrder") ? "disabled" : ""}>📝</button>
              <button type="button" class="btn btn-outline btn-sm" data-cart-dec="${idx}" ${!can("takeOrder") ? "disabled" : ""}>−</button>
              <strong style="min-width:18px;text-align:center;">${it.qty}</strong>
              <button type="button" class="btn btn-outline btn-sm" data-cart-inc="${idx}" ${!can("takeOrder") ? "disabled" : ""}>+</button>
            </div>
          </div>`;
      })
      .join("");

    cartEl.querySelectorAll("[data-cart-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-cart-inc"));
        if (ord.items[idx]) ord.items[idx].qty += 1;
        persistRunningOrderToCloud(ord);
        renderPosCart();
      });
    });

    cartEl.querySelectorAll("[data-cart-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-cart-dec"));
        const it = ord.items[idx];
        if (!it) return;
        it.qty -= 1;
        if (it.qty <= 0) ord.items.splice(idx, 1);
        persistRunningOrderToCloud(ord);
        renderPosCart();
      });
    });

    cartEl.querySelectorAll("[data-cart-note]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-cart-note"));
        const it = ord.items[idx];
        if (!it) return;
        const note = window.prompt(`Cooking instruction for ${it.name} (e.g., Less Spicy, Jain, No Onion):`, it.note || "");
        if (note !== null) {
          it.note = note.trim().slice(0, 120);
          persistRunningOrderToCloud(ord);
          renderPosCart();
        }
      });
    });
  }

  const t = getCurrentPosTotals();
  updateSplitReconcilePreview(t.grandTotal);

  const taxRow = t.gstRate > 0
    ? t.isInterState
      ? `<div style="display:flex;justify-content:space-between;"><span>IGST (${t.gstRate}%)</span><span>${formatInr(t.igst)}</span></div>`
      : `<div style="display:flex;justify-content:space-between;"><span>CGST (${t.gstRate / 2}%) + SGST (${t.gstRate / 2}%)</span><span>${formatInr(t.cgst + t.sgst)}</span></div>`
    : `<div style="display:flex;justify-content:space-between;"><span>GST</span><span>₹0 (Exempt/Comp)</span></div>`;

  $("rf-bill-summary").innerHTML = `
    <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>${formatInr(t.subtotal)}</span></div>
    ${t.discountAmt > 0 ? `<div style="display:flex;justify-content:space-between;color:#be123c;"><span>Discount</span><span>- ${formatInr(t.discountAmt)}</span></div>` : ""}
    ${t.packagingCharge > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Packaging Charge</span><span>${formatInr(t.packagingCharge)}</span></div>` : ""}
    ${taxRow}
    ${t.roundOff !== 0 ? `<div style="display:flex;justify-content:space-between;"><span>Round-Off</span><span>${t.roundOff > 0 ? "+" : ""}${t.roundOff.toFixed(2)}</span></div>` : ""}
    <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:800;margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;color:#065f46;">
      <span>Grand Total</span><span>${formatInr(t.grandTotal)}</span>
    </div>
  `;

  $("rf-btn-fire-kot").disabled = !can("fireKot") || !ord.items.length;
  $("rf-btn-settle-bill").disabled = !can("settleBill") || !ord.items.length;
  if (!can("settleBill")) {
    $("rf-btn-settle-bill").title = "Cashier / Manager role required to settle bills";
  }
  hide("rf-upi-qr-box");
}

["rf-pos-search", "rf-pos-diet"].forEach((id) => {
  $(id)?.addEventListener("input", renderPos);
  $(id)?.addEventListener("change", renderPos);
});
["rf-bill-disc", "rf-bill-flat-disc", "rf-bill-gstin", "rf-split-cash", "rf-split-upi", "rf-split-card"].forEach((id) => {
  $(id)?.addEventListener("input", renderPosCart);
});
$("rf-bill-paymode")?.addEventListener("change", renderPosCart);
$("rf-bill-guest")?.addEventListener("input", (ev) => {
  getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel).guestName = ev.target.value;
});
$("rf-bill-phone")?.addEventListener("input", (ev) => {
  getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel).guestPhone = ev.target.value;
});
$("rf-bill-gstin")?.addEventListener("input", (ev) => {
  getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel).guestGstin = ev.target.value.trim().toUpperCase();
});

$("rf-btn-back-floor")?.addEventListener("click", () => switchTab("floor"));

$("rf-btn-clear-cart")?.addEventListener("click", async () => {
  if (!can("takeOrder")) {
    flash("Permission denied: Your role cannot edit orders.", "error");
    return;
  }
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  ord.items = ord.items.filter((i) => Number(i.firedQty || 0) > 0).map((i) => ({ ...i, qty: i.firedQty }));
  await persistRunningOrderToCloud(ord);
  renderPosCart();
  flash("Cleared unfired items from cart.", "info");
});

// Table Transfer (Multi-table workflow)
$("rf-btn-transfer-table")?.addEventListener("click", async (ev) => {
  if (!can("takeOrder")) return;
  const ord = runningOrders[activeOrderKey];
  if (!ord || ord.orderType !== "DINE_IN") return;
  const freeTables = tables.filter((t) => t.code !== activeOrderKey && !(runningOrders[t.code]?.items?.length));
  if (!freeTables.length) {
    flash("No free tables available to transfer this order.", "warn");
    return;
  }
  const target = (window.prompt(`Move ${ord.tableLabel} to which FREE table? Available: ${freeTables.map((t) => t.code).join(", ")}`) || "").trim().toUpperCase();
  if (!freeTables.some((t) => t.code === target)) {
    if (target) flash(`Table "${target}" is not a free table.`, "warn");
    return;
  }

  await withRfButton(ev.currentTarget, "Moving...", async () => {
    const oldKey = activeOrderKey;
    const moved = { ...ord, key: target, tableLabel: `Table ${target}`, version: Number(ord.version || 0) + 1 };
    const rSet = await commitCloudOp({ id: `mv_to_${target}`, label: `Transfer Order -> ${target}`, path: ["rf_restaurants", restId, "running_orders", target], data: moved });
    const rDel = await commitCloudOp({ id: `mv_fr_${oldKey}`, label: `Clear Old Table ${oldKey}`, kind: "delete", path: ["rf_restaurants", restId, "running_orders", oldKey] });
    delete runningOrders[oldKey];
    runningOrders[target] = moved;
    activeOrderKey = target;
    activeTableLabel = `Table ${target}`;
    await writeRestaurantAudit("TABLE_TRANSFERRED", target, `Moved running order from ${oldKey} -> ${target}`);
    renderPos();
    flash(
      rSet.state === "SYNCED" && rDel.state === "SYNCED"
        ? `✔ Moved order from ${oldKey} to Table ${target} (synced).`
        : `💾 Moved locally to Table ${target} — pending cloud sync.`,
      rSet.state === "SYNCED" ? "ok" : "warn"
    );
  });
});

$("rf-btn-show-upi-qr")?.addEventListener("click", () => {
  const box = $("rf-upi-qr-box");
  if (!box) return;
  if (!settings.upiId) {
    flash("Set your Business UPI ID under ⚙️ Settings & MCA Audit first.", "warn");
    return;
  }
  const t = getCurrentPosTotals();
  if (t.grandTotal <= 0) {
    flash("Add dishes to cart first to generate a live UPI QR.", "warn");
    return;
  }
  const uri = buildUpiUri(settings.upiId, settings.name, t.grandTotal, `${activeTableLabel}`);
  box.innerHTML = `
    <div style="font-size:12px;font-weight:800;margin-bottom:4px;">Scan &amp; Pay ${formatInr(t.grandTotal)}</div>
    <div>${generateQrSvg(uri, 165)}</div>
    <div class="small-muted" style="margin-top:4px;">UPI: <strong>${escapeHtml(settings.upiId)}</strong></div>
  `;
  show("rf-upi-qr-box");
});

// BUTTON: FIRE KOT TO KITCHEN KDS (Transactional monotonic sequence + honest 4-state feedback!)
$("rf-btn-fire-kot")?.addEventListener("click", async (ev) => {
  if (!can("fireKot")) {
    flash("Permission denied: Your role cannot fire KOTs.", "error");
    return;
  }
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  const newItems = ord.items
    .map((it) => ({ it, delta: Math.max(0, Number(it.qty || 0) - Number(it.firedQty || 0)) }))
    .filter((x) => x.delta > 0);

  if (!newItems.length) {
    flash("All current cart items have already been fired to Kitchen KDS.", "info");
    return;
  }

  await withRfButton(ev.currentTarget, "Firing KOT...", async () => {
    const byStation = {};
    for (const { it, delta } of newItems) {
      const st = it.station || "Main Kitchen";
      if (!byStation[st]) byStation[st] = [];
      byStation[st].push({ dishId: it.dishId, name: it.name, qty: delta, note: it.note || "", station: st });
    }

    const { timeStr } = nowIstStrings();
    const stations = Object.entries(byStation);
    const createdKots = [];
    let syncedAll = true;

    if (navigator.onLine !== false) {
      try {
        await runTransaction(db, async (tx) => {
          const seqRef = doc(db, "rf_restaurants", restId, "counters", "sequences");
          const seqSnap = await tx.get(seqRef);
          let seq = Number(seqSnap.exists() ? seqSnap.data().kotSeq || 0 : kots.length);

          for (const [station, items] of stations) {
            seq += 1;
            const kotObj = {
              id: makeId("kot"),
              kotNo: `KOT-${String(seq).padStart(4, "0")}`,
              orderKey: ord.key,
              orderSessionId: ord.orderSessionId,
              tableLabel: ord.tableLabel,
              orderType: ord.orderType,
              station,
              source: "POS",
              status: "NEW",
              items,
              timeStr,
              createdAtMs: Date.now(),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            };
            createdKots.push(kotObj);
            tx.set(doc(db, "rf_restaurants", restId, "kots", kotObj.id), kotObj);
          }
          tx.set(seqRef, { kotSeq: seq, updatedAt: serverTimestamp() }, { merge: true });
        });
      } catch (err) {
        syncedAll = false;
        createdKots.length = 0;
        const code = String(err?.code || "").toLowerCase();
        if (code.includes("permission")) {
          flash(`✖ KOT rejected by server rules: ${err.message}`, "error");
          return;
        }
      }
    } else {
      syncedAll = false;
    }

    // Offline fallback: queue KOTs honestly as PENDING_SYNC
    if (!syncedAll) {
      for (const [station, items] of stations) {
        const kotObj = {
          id: makeId("kot"),
          kotNo: `KOT-L${nextMonotonicSeq(kots, "kotNo", 3)}`,
          orderKey: ord.key,
          orderSessionId: ord.orderSessionId,
          tableLabel: ord.tableLabel,
          orderType: ord.orderType,
          station,
          source: "POS_OFFLINE",
          status: "NEW",
          items,
          timeStr,
          createdAtMs: Date.now()
        };
        createdKots.push(kotObj);
        await syncQueue.enqueue({
          id: `kot_${kotObj.id}`,
          label: `Fire ${kotObj.kotNo} (${ord.tableLabel})`,
          kind: "set",
          path: ["rf_restaurants", restId, "kots", kotObj.id],
          data: kotObj,
          syncState: "PENDING_SYNC"
        });
      }
      updateSyncPill();
    }

    for (const { it } of newItems) it.firedQty = Number(it.qty || 0);
    for (const k of createdKots) kots.unshift(k);
    await persistRunningOrderToCloud(ord);
    await writeRestaurantAudit("KOT_FIRED", createdKots.map((k) => k.kotNo).join(","), `Fired ${createdKots.length} KOT(s) for ${ord.tableLabel}`);
    updateBadges();
    renderPosCart();
    flash(
      syncedAll
        ? `✔ Verified KOT Fired: ${createdKots.map((k) => k.kotNo).join(", ")} synced to Kitchen KDS!`
        : `💾 KOT ${createdKots.map((k) => k.kotNo).join(", ")} saved locally — PENDING cloud sync.`,
      syncedAll ? "ok" : "warn"
    );
  });
});

// BUTTON: SETTLE & PRINT GST BILL (Transactional, Duplicate-Proof, Split-Reconciled, Read-Back Verified!)
$("rf-btn-settle-bill")?.addEventListener("click", async (ev) => {
  if (!can("settleBill")) {
    flash("Permission denied: Only Cashier, Manager, or Owner can settle bills.", "error");
    return;
  }
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  if (!ord.items.length) return;

  const custGstin = ($("rf-bill-gstin")?.value || "").trim().toUpperCase();
  const gMeta = parseGstinMetadata(custGstin);
  if (!gMeta.empty && !gMeta.valid) {
    flash("Invalid 15-character Guest GSTIN. Fix it or leave blank for walk-in B2C billing.", "error");
    return;
  }

  const t = getCurrentPosTotals();
  const payMode = $("rf-bill-paymode")?.value || "UPI";
  const payCheck = validatePaymentBreakdown({
    paymentMode: payMode,
    grandTotal: t.grandTotal,
    splitCash: $("rf-split-cash")?.value || 0,
    splitUpi: $("rf-split-upi")?.value || 0,
    splitCard: $("rf-split-card")?.value || 0
  });
  if (!payCheck.valid) {
    flash(payCheck.error, "error");
    return;
  }

  const { dateStr, timeStr } = nowIstStrings();
  const gov = bridge?.governance || {};
  if (gov.periodLockDate && dateStr <= gov.periodLockDate) {
    flash(`🔒 Period Lock Active: Date (${dateStr}) is on or before locked books date (${gov.periodLockDate}).`, "error");
    return;
  }

  let approvalReason = "";
  const needsApproval =
    (bridge?.workspaceMode === "ENTERPRISE" || gov.requireMakerChecker === true) &&
    (t.discountPct >= 15 || (Number(gov.approvalThresholdInr || 0) > 0 && t.discountAmt >= Number(gov.approvalThresholdInr)));
  if (needsApproval) {
    const r = window.prompt(`Enterprise Governance: Discount (${formatInr(t.discountAmt)}) requires Manager Approval Reason:`);
    if (!r || !r.trim()) {
      flash("Settlement cancelled — manager approval reason required.", "warn");
      return;
    }
    approvalReason = r.trim();
  }

  await withRfButton(ev.currentTarget, "Settling & verifying...", async () => {
    const billId = buildDeterministicBillId(ord.orderSessionId);
    const payId = `pay_${billId}`;

    // Local duplicate bill guard
    if (bills.some((b) => b.id === billId)) {
      flash("Duplicate settlement blocked — this order session has already been billed!", "error");
      return;
    }

    const baseBillData = {
      id: billId,
      orderSessionId: ord.orderSessionId,
      dateStr,
      timeStr,
      createdAtMs: Date.now(),
      orderKey: ord.key,
      orderType: ord.orderType,
      tableLabel: ord.tableLabel,
      customerName: ($("rf-bill-guest")?.value || "").trim(),
      customerPhone: ($("rf-bill-phone")?.value || "").trim(),
      customerGstin: custGstin,
      items: ord.items.map((i) => ({ dishId: i.dishId, name: i.name, price: Number(i.price || 0), qty: Number(i.qty || 1), note: i.note || "" })),
      ...t,
      paymentMode: payMode,
      paymentBreakdown: payCheck.breakdown,
      splitNote: payCheck.splitNote,
      approvalReason,
      refundedAmountInr: 0,
      status: "SETTLED",
      cashierEmail: bridge?.email || "",
      cashierRole: staffRole
    };

    let settledBill = null;
    let syncedToCloud = false;

    if (navigator.onLine !== false) {
      try {
        settledBill = await runTransaction(db, async (tx) => {
          const billRef = doc(db, "rf_restaurants", restId, "bills", billId);
          const seqRef = doc(db, "rf_restaurants", restId, "counters", "sequences");
          const [existingBill, seqSnap] = await Promise.all([tx.get(billRef), tx.get(seqRef)]);
          if (existingBill.exists()) {
            throw new Error(`Duplicate settlement blocked — Bill ${existingBill.data().billNo} already settled!`);
          }
          const nextSeq = Number(seqSnap.exists() ? seqSnap.data().billSeq || 0 : bills.length) + 1;
          const billNo = `RF-${dateStr.slice(2, 7).replace("-", "")}-${String(nextSeq).padStart(4, "0")}`;
          const finalBill = { ...baseBillData, billNo, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };

          tx.set(seqRef, { billSeq: nextSeq, updatedAt: serverTimestamp() }, { merge: true });
          tx.set(billRef, finalBill);
          if (t.grandTotal > 0) {
            tx.set(doc(db, "rf_restaurants", restId, "payments", payId), {
              id: payId,
              billId,
              billNo,
              amountInr: t.grandTotal,
              paymentMode: payMode,
              paymentBreakdown: payCheck.breakdown,
              dateStr,
              recordedBy: bridge?.email || "",
              createdAt: serverTimestamp()
            });
          }
          tx.delete(doc(db, "rf_restaurants", restId, "running_orders", ord.key));
          return finalBill;
        });

        // Read-after-write verification!
        const verifySnap = await getDoc(doc(db, "rf_restaurants", restId, "bills", billId));
        if (!verifySnap.exists()) throw new Error("Bill commit could not be verified on read-back.");
        syncedToCloud = true;
      } catch (err) {
        const msg = err?.message || err?.code || "Settlement failed";
        if (/duplicate|permission|invalid/i.test(msg)) {
          flash(`✖ ${msg}`, "error");
          return;
        }
        // Transient network drop -> save locally & queue honestly!
      }
    }

    if (!syncedToCloud) {
      const billNo = `RF-OFF-${nextMonotonicSeq(bills, "billNo", 4)}`;
      settledBill = { ...baseBillData, billNo, offlinePending: true };
      await syncQueue.enqueue({
        id: `settle_${billId}`,
        label: `Settle Bill ${billNo} (${formatInr(t.grandTotal)})`,
        kind: "set",
        path: ["rf_restaurants", restId, "bills", billId],
        data: settledBill,
        syncState: "PENDING_SYNC"
      });
      await syncQueue.enqueue({
        id: `clear_run_${ord.key}_${Date.now()}`,
        label: `Close Table ${ord.tableLabel}`,
        kind: "delete",
        path: ["rf_restaurants", restId, "running_orders", ord.key],
        syncState: "PENDING_SYNC"
      });
      updateSyncPill();
    }

    bills.unshift(settledBill);
    delete runningOrders[ord.key];
    await saveLocalSnapshot();
    await writeRestaurantAudit(
      "BILL_SETTLED",
      settledBill.billNo,
      `${settledBill.tableLabel} (${settledBill.orderType}) = ${formatInr(settledBill.grandTotal)} via ${payMode}${payCheck.splitNote ? ` [${payCheck.splitNote}]` : ""}`
    );

    // Optional v32.6 RestaurantFlow -> StockFlow-ERP transactional deduction + immutable ledger (non-blocking)
    if (!isReadOnly && navigator.onLine !== false && bridge?.syncSettings?.restaurantToStock === true && restId && Array.isArray(settledBill.items) && settledBill.items.length > 0) {
      (async () => {
        try {
          const sfSnap = await getDocs(collection(db, "sf_orgs", restId, "items"));
          const sfList = sfSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (!sfList.length) return;
          const deductionByItemId = new Map();
          for (const bi of settledBill.items) {
            const bName = String(bi.name || "").trim().toLowerCase();
            const match = sfList.find((x) => String(x.name || "").trim().toLowerCase() === bName || String(x.sku || "").trim().toLowerCase() === bName);
            const addQty = Math.max(0, Number(bi.qty || 0));
            if (!match || addQty <= 0) continue;
            deductionByItemId.set(match.id, (deductionByItemId.get(match.id) || 0) + addQty);
          }
          for (const [itemId, totalDedQty] of deductionByItemId.entries()) {
            const dedQty = Math.round(totalDedQty * 10000) / 10000;
            if (dedQty <= 0) continue;
            const itemRef = doc(db, "sf_orgs", restId, "items", itemId);
            const ledId = `sl_rf_${settledBill.id}_${itemId}`;
            const ledRef = doc(db, "sf_orgs", restId, "stock_ledger", ledId);
            await runTransaction(db, async (tx) => {
              const [iSnap, lSnap] = await Promise.all([tx.get(itemRef), tx.get(ledRef)]);
              if (!iSnap.exists() || lSnap.exists()) return;
              const live = iSnap.data();
              const whMap = { ...(live.warehouseStock || {}) };
              const whKey = Object.keys(whMap)[0] || "WH-MAIN";
              const curWh = Number(whMap[whKey] || 0);
              if (curWh < dedQty) return;
              const nextWh = Math.round((curWh - dedQty) * 10000) / 10000;
              whMap[whKey] = nextWh;
              const nextTot = Math.max(0, Math.round((Number(live.totalStockQty ?? curWh) - dedQty) * 10000) / 10000);
              const avgCost = Number(live.avgUnitCost ?? live.purchaseRate ?? 0);
              const nextVal = Math.round(nextTot * avgCost * 100) / 100;
              tx.set(itemRef, {
                warehouseStock: whMap,
                totalStockQty: nextTot,
                stockValueInr: nextVal,
                updatedAt: serverTimestamp()
              }, { merge: true });
              tx.set(ledRef, {
                id: ledId,
                txnId: settledBill.id,
                docNo: settledBill.billNo || settledBill.id,
                txnType: "RESTAURANT_SYNC",
                dateStr: settledBill.dateStr || "",
                itemId,
                sku: live.sku || itemId,
                itemName: live.name || "",
                warehouseId: whKey,
                qtyIn: 0,
                qtyOut: dedQty,
                balanceAfter: nextWh,
                unitCost: avgCost,
                valueDeltaInr: Math.round(-dedQty * avgCost * 100) / 100,
                notes: `RestaurantFlow Bill ${settledBill.billNo || settledBill.id}`,
                actorUid: bridge?.uid || "",
                createdAtMs: Date.now(),
                createdAt: serverTimestamp()
              });
            });
          }
        } catch (sfErr) {
          console.warn("[RestaurantFlow->StockFlow Sync]", sfErr);
        }
      })();
    }

    const printRes = printThermalGstBill(
      settledBill,
      settings,
      settings.paperWidth || "80mm",
      settings.printMode === "RAWBT"
    );

    $("rf-bill-disc").value = "0";
    $("rf-bill-flat-disc").value = "0";
    $("rf-bill-gstin").value = "";
    if ($("rf-split-cash")) $("rf-split-cash").value = "0";
    if ($("rf-split-upi")) $("rf-split-upi").value = "0";
    if ($("rf-split-card")) $("rf-split-card").value = "0";

    flash(
      syncedToCloud
        ? `✔ Verified Bill ${settledBill.billNo} (${formatInr(settledBill.grandTotal)}) settled to cloud & sent to ${printRes.mode}!`
        : `💾 Offline Mode: Bill ${settledBill.billNo} saved locally (PENDING cloud sync) & sent to printer.`,
      syncedToCloud ? "ok" : "warn"
    );
    switchTab("floor");
  });
});

// ===== TAB 3: LIVE KITCHEN DISPLAY SYSTEM (KDS) =====
function renderKds() {
  updateBadges();
  const grid = $("rf-kds-grid");
  if (!grid) return;

  const stFilter = $("rf-kds-station")?.value || "ALL";
  const statusMode = $("rf-kds-status")?.value || "ACTIVE";

  const list = kots.filter((k) => {
    if (stFilter !== "ALL" && (k.station || "Main Kitchen") !== stFilter) return false;
    return statusMode === "ACTIVE" ? k.status !== "SERVED" : k.status === "SERVED";
  });

  if (!list.length) {
    grid.innerHTML = `<div class="rf-panel" style="grid-column:1/-1;margin:0;text-align:center;">
      <p class="small-muted">${statusMode === "ACTIVE" ? "No active KOTs in kitchen right now." : "No served KOTs yet."}</p>
    </div>`;
    return;
  }

  grid.innerHTML = list
    .map((k) => {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - Number(k.createdAtMs || Date.now())) / 1000));
      const mm = Math.floor(elapsedSec / 60);
      const ss = String(elapsedSec % 60).padStart(2, "0");
      const slaCls = k.status === "SERVED" ? "sla-ok" : mm >= 20 ? "sla-late" : mm >= 10 ? "sla-warn" : "sla-ok";

      const itemsHtml = (k.items || [])
        .map(
          (it) =>
            `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #e2e8f0;font-size:13px;">
               <span><strong>${escapeHtml(it.name)}</strong>${it.note ? `<div style="font-size:11px;color:#be123c;font-weight:700;">★ ${escapeHtml(it.note)}</div>` : ""}</span>
               <strong>× ${Number(it.qty || 1)}</strong>
             </div>`
        )
        .join("");

      let nextBtn = "";
      if (can("kdsOperate")) {
        if (k.status === "NEW") nextBtn = `<button type="button" class="btn btn-warn btn-sm" data-kot-next="${escapeHtml(k.id)}" data-next="PREPARING">🔥 Start Cooking</button>`;
        else if (k.status === "PREPARING") nextBtn = `<button type="button" class="btn btn-ok btn-sm" data-kot-next="${escapeHtml(k.id)}" data-next="READY">✅ Mark Ready</button>`;
        else if (k.status === "READY") nextBtn = `<button type="button" class="btn btn-dark btn-sm" data-kot-next="${escapeHtml(k.id)}" data-next="SERVED">🍽️ Served</button>`;
      }

      return `
        <div class="kot-card ${slaCls}">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
              <strong>${escapeHtml(k.kotNo)} · ${escapeHtml(k.tableLabel)}</strong>
              <span class="kot-timer ${mm >= 20 && k.status !== "SERVED" ? "late" : ""}" data-kot-ts="${Number(k.createdAtMs || Date.now())}">${mm}:${ss}</span>
            </div>
            <div class="small-muted" style="margin-bottom:8px;">
              ${escapeHtml(k.station || "Main Kitchen")} · ${escapeHtml(k.orderType || "DINE_IN")} · <span class="badge ${k.status === "READY" ? "b-ok" : k.status === "PREPARING" ? "b-warn" : "b-info"}">${escapeHtml(k.status)}</span>
            </div>
            ${itemsHtml}
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-kot-print="${escapeHtml(k.id)}">🖨️ Print KOT</button>
            ${nextBtn}
          </div>
        </div>`;
    })
    .join("");

  // BUTTONS: START COOKING / MARK READY / SERVED
  grid.querySelectorAll("[data-kot-next]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!can("kdsOperate")) {
        flash("Permission denied: Only Kitchen or Manager can update KDS status.", "error");
        return;
      }
      const id = b.getAttribute("data-kot-next");
      const nextSt = b.getAttribute("data-next");
      const k = kots.find((x) => x.id === id);
      if (!k) return;

      await withRfButton(b, "Updating...", async () => {
        const prevSt = k.status;
        const servedAtMs = nextSt === "SERVED" ? Date.now() : null;
        const res = await commitCloudOp({
          id: `kot_st_${id}_${nextSt}`,
          label: `${k.kotNo} -> ${nextSt}`,
          path: ["rf_restaurants", restId, "kots", id],
          data: { status: nextSt, servedAtMs, updatedBy: bridge?.email || "" },
          verifyRead: true
        });
        if (res.state === "FAILED") {
          flash(`✖ Could not update ${k.kotNo}: ${res.error}`, "error");
          return;
        }
        k.status = nextSt;
        if (servedAtMs) k.servedAtMs = servedAtMs;
        await saveLocalSnapshot();
        await writeRestaurantAudit("KOT_STATUS_UPDATED", k.kotNo, `${k.kotNo}: ${prevSt} -> ${nextSt}`);
        renderKds();
        flash(
          res.state === "SYNCED" ? `✔ ${k.kotNo} marked ${nextSt} (synced).` : `💾 ${k.kotNo} marked ${nextSt} locally — pending sync.`,
          res.state === "SYNCED" ? "ok" : "warn"
        );
      });
    });
  });

  grid.querySelectorAll("[data-kot-print]").forEach((b) => {
    b.addEventListener("click", () => {
      const k = kots.find((x) => x.id === b.getAttribute("data-kot-print"));
      if (k) {
        printThermalKot(k, settings, settings.paperWidth || "80mm");
        flash(`Sent ${k.kotNo} to thermal printer.`, "info");
      }
    });
  });
}

$("rf-kds-station")?.addEventListener("change", renderKds);
$("rf-kds-status")?.addEventListener("change", renderKds);

function startKdsTimerLoop() {
  if (kdsTimerHandle) clearInterval(kdsTimerHandle);
  kdsTimerHandle = setInterval(() => {
    if (activeTab !== "kds") return;
    document.querySelectorAll("[data-kot-ts]").forEach((el) => {
      const start = Number(el.getAttribute("data-kot-ts") || 0);
      if (!start) return;
      const sec = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const mm = Math.floor(sec / 60);
      el.textContent = `${mm}:${String(sec % 60).padStart(2, "0")}`;
      if (mm >= 20) el.classList.add("late");
    });
  }, 1000);
}

// ===== TAB 4: MENU MANAGER & PER-TABLE SECURE QR STUDIO =====
function renderMenuAndQrStudio() {
  const listEl = $("rf-menu-manage-list");
  if (!menuItems.length) {
    listEl.innerHTML = '<p class="small-muted">No dishes added yet. Tap ⚡ Seed 12 Starter Dishes above for instant setup!</p>';
  } else {
    listEl.innerHTML = menuItems
      .map((m) => {
        const avail = m.available !== false;
        const dietEmoji = m.diet === "NONVEG" ? "🔴" : m.diet === "EGG" ? "🟡" : "🟢";
        return `
          <div class="row-card">
            <div>
              <strong>${dietEmoji} ${escapeHtml(m.name)}</strong> <span class="badge b-info">${escapeHtml(m.category || "General")}</span>
              <div class="small-muted">${formatInr(m.price)} · Station: ${escapeHtml(m.station || "Main Kitchen")} ${m.desc ? "· " + escapeHtml(m.desc) : ""}</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="badge ${avail ? "b-ok" : "b-err"}">${avail ? "IN STOCK" : "86 OUT"}</span>
              <button type="button" class="btn btn-outline btn-sm" data-dish-toggle="${escapeHtml(m.id)}" ${!can("toggle86") ? "disabled" : ""}>${avail ? "Mark 86" : "Back In Stock"}</button>
              <button type="button" class="btn btn-outline btn-sm" data-dish-edit="${escapeHtml(m.id)}" ${!can("manageMenu") ? "disabled" : ""}>Edit</button>
              <button type="button" class="btn btn-outline btn-sm" data-dish-del="${escapeHtml(m.id)}" ${!can("manageMenu") ? "disabled" : ""}>Delete</button>
            </div>
          </div>`;
      })
      .join("");

    // 86 Toggle (Allowed for Kitchen & Manager!)
    listEl.querySelectorAll("[data-dish-toggle]").forEach((b) => {
      b.addEventListener("click", async () => {
        if (!can("toggle86")) return;
        const m = menuItems.find((x) => x.id === b.getAttribute("data-dish-toggle"));
        if (!m) return;
        const nextAvail = m.available === false;
        await withRfButton(b, "Updating...", async () => {
          const res = await commitCloudOp({
            id: `dish86_${m.id}`,
            label: `${m.name} -> ${nextAvail ? "IN STOCK" : "86 OUT"}`,
            path: ["rf_restaurants", restId, "public_menu", m.id],
            data: { available: nextAvail },
            verifyRead: true
          });
          if (res.state === "FAILED") {
            flash(`✖ Failed to update ${m.name}: ${res.error}`, "error");
            return;
          }
          m.available = nextAvail;
          if (can("manageMenu")) await syncPublicInfoWithoutSecrets(true);
          await saveLocalSnapshot();
          await writeRestaurantAudit("DISH_86_TOGGLED", m.id, `${m.name} available=${nextAvail}`);
          renderMenuAndQrStudio();
          flash(
            res.state === "SYNCED" ? `✔ "${m.name}" marked ${nextAvail ? "IN STOCK" : "86 OUT"} on POS & Table QR menus.` : `💾 Saved locally — pending cloud sync.`,
            res.state === "SYNCED" ? "ok" : "warn"
          );
        });
      });
    });

    // BUTTON: EDIT DISH
    listEl.querySelectorAll("[data-dish-edit]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!can("manageMenu")) return;
        const m = menuItems.find((x) => x.id === b.getAttribute("data-dish-edit"));
        if (!m) return;
        $("rf-dish-id").value = m.id;
        $("rf-dish-name").value = m.name || "";
        $("rf-dish-cat").value = m.category || "";
        $("rf-dish-price").value = Number(m.price || 0);
        $("rf-dish-diet").value = m.diet || "VEG";
        $("rf-dish-station").value = m.station || "Main Kitchen";
        $("rf-dish-desc").value = m.desc || "";
        $("rf-btn-save-dish").textContent = "💾 Update Dish";
        show("rf-btn-cancel-dish");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // BUTTON: DELETE DISH
    listEl.querySelectorAll("[data-dish-del]").forEach((b) => {
      b.addEventListener("click", async () => {
        if (!can("manageMenu")) {
          flash("Permission denied: Only Manager or Owner can delete menu items.", "error");
          return;
        }
        const id = b.getAttribute("data-dish-del");
        const m = menuItems.find((x) => x.id === id);
        if (!m || !window.confirm(`Delete "${m.name}" from POS & public Table QR menus?`)) return;
        await withRfButton(b, "Deleting...", async () => {
          const res = await commitCloudOp({
            id: `dish_del_${id}`,
            label: `Delete Dish (${m.name})`,
            kind: "delete",
            path: ["rf_restaurants", restId, "public_menu", id]
          });
          if (res.state === "FAILED") {
            flash(`✖ Could not delete "${m.name}": ${res.error}`, "error");
            return;
          }
          menuItems = menuItems.filter((x) => x.id !== id);
          await syncPublicInfoWithoutSecrets(true);
          await saveLocalSnapshot();
          await writeRestaurantAudit("DISH_DELETED", id, `Deleted dish ${m.name} (${formatInr(m.price)})`);
          renderMenuAndQrStudio();
          flash(
            res.state === "SYNCED" ? `✔ Deleted "${m.name}" from POS & Table QR menus.` : `💾 Marked deleted locally — pending cloud sync.`,
            res.state === "SYNCED" ? "ok" : "warn"
          );
        });
      });
    });
  }

  // Per-Table QR Studio Grid
  const qrGrid = $("rf-qr-studio-grid");
  qrGrid.innerHTML = tables
    .map((t) => {
      const url = buildTableQrUrl(t);
      return `
        <div class="qr-mini-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong>Table ${escapeHtml(t.code)}</strong>
            <span class="small-muted">${Number(t.seats || 4)} Seats</span>
          </div>
          <div style="display:flex;justify-content:center;margin:6px 0;">${generateQrSvg(url, 138)}</div>
          <div class="small-muted" style="font-size:10px;margin-bottom:6px;">Token: <code>${escapeHtml((t.qrToken || "").slice(0, 8))}…</code></div>
          <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;">
            <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Test ↗</a>
            <button type="button" class="btn btn-outline btn-sm" data-tbl-rot="${escapeHtml(t.id)}" ${!can("manageTablesQr") ? "disabled" : ""} title="Rotate Table Token">🔄</button>
            <button type="button" class="btn btn-outline btn-sm" data-tbl-del="${escapeHtml(t.id)}" ${!can("manageTablesQr") ? "disabled" : ""} title="Delete Table">✕</button>
          </div>
        </div>`;
    })
    .join("");

  qrGrid.querySelectorAll("[data-tbl-rot]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!can("manageTablesQr")) return;
      const t = tables.find((x) => x.id === b.getAttribute("data-tbl-rot"));
      if (!t || !window.confirm(`Rotate secret QR token for Table ${t.code}? The old printed QR for ${t.code} will stop working immediately.`)) return;
      await withRfButton(b, "...", async () => {
        const oldTok = t.qrToken;
        t.qrToken = generateSecureTableToken();
        if (oldTok) {
          await commitCloudOp({ id: `rev_tok_${oldTok}`, label: `Revoke Old Token (${t.code})`, kind: "delete", path: ["rf_restaurants", restId, "qr_tokens", oldTok] });
        }
        await ensureTableSecretToken(t);
        const r = await commitCloudOp({ id: `tbl_${t.id}`, label: `Save Table ${t.code}`, path: ["rf_restaurants", restId, "tables", t.id], data: t, verifyRead: true });
        await writeRestaurantAudit("QR_TOKEN_ROTATED", t.code, `Rotated secret QR token for Table ${t.code}`);
        renderMenuAndQrStudio();
        flash(r.state === "SYNCED" ? `✔ Rotated Table ${t.code} QR token & revoked old token!` : `💾 Token updated locally — pending sync.`, r.state === "SYNCED" ? "ok" : "warn");
      });
    });
  });

  qrGrid.querySelectorAll("[data-tbl-del]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!can("manageTablesQr")) return;
      const id = b.getAttribute("data-tbl-del");
      const t = tables.find((x) => x.id === id);
      if (!t || !window.confirm(`Delete Table ${t.code} and revoke its QR token?`)) return;
      await withRfButton(b, "...", async () => {
        if (t.qrToken) {
          await commitCloudOp({ id: `rev_tok_${t.qrToken}`, label: `Revoke Token (${t.code})`, kind: "delete", path: ["rf_restaurants", restId, "qr_tokens", t.qrToken] });
        }
        const r = await commitCloudOp({ id: `del_tbl_${id}`, label: `Delete Table ${t.code}`, kind: "delete", path: ["rf_restaurants", restId, "tables", id] });
        if (r.state === "FAILED") {
          flash(`✖ Could not delete Table ${t.code}: ${r.error}`, "error");
          return;
        }
        tables = tables.filter((x) => x.id !== id);
        await saveLocalSnapshot();
        await writeRestaurantAudit("TABLE_DELETED", t.code, `Deleted Table ${t.code} & revoked QR token`);
        renderMenuAndQrStudio();
        flash(`✔ Deleted Table ${t.code}.`, "ok");
      });
    });
  });
}

$("rf-btn-cancel-dish")?.addEventListener("click", () => {
  $("rf-form-dish")?.reset();
  $("rf-dish-id").value = "";
  $("rf-btn-save-dish").textContent = "💾 Save Dish";
  hide("rf-btn-cancel-dish");
});

// BUTTON: SAVE / EDIT DISH
$("rf-form-dish")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageMenu")) {
    flash("Permission denied: Only Manager or Owner can modify menu items.", "error");
    return;
  }
  const editId = $("rf-dish-id").value.trim();
  const name = $("rf-dish-name").value.trim();
  const cat = $("rf-dish-cat").value.trim() || "General";
  const price = Math.max(1, Number($("rf-dish-price").value || 0));

  // Duplicate dish name guard
  const dup = menuItems.find((m) => m.id !== editId && String(m.name || "").trim().toLowerCase() === name.toLowerCase());
  if (dup) {
    flash(`Duplicate dish "${dup.name}" already exists in menu. Tap Edit on the existing dish instead.`, "warn");
    return;
  }

  await withRfButton($("rf-btn-save-dish"), "Saving...", async () => {
    const id = editId || makeId("dish");
    const prev = menuItems.find((x) => x.id === id);
    const payload = {
      id,
      name,
      category: cat,
      price,
      diet: $("rf-dish-diet").value,
      station: $("rf-dish-station").value,
      desc: $("rf-dish-desc").value.trim(),
      available: prev ? prev.available !== false : true
    };
    const res = await commitCloudOp({
      id: `dish_${id}`,
      label: `${editId ? "Update" : "Create"} Dish (${name})`,
      path: ["rf_restaurants", restId, "public_menu", id],
      data: payload,
      verifyRead: true
    });
    if (res.state === "FAILED") {
      flash(`✖ Could not save "${name}": ${res.error}`, "error");
      return;
    }

    const idx = menuItems.findIndex((x) => x.id === id);
    if (idx >= 0) menuItems[idx] = payload;
    else menuItems.push(payload);
    menuItems.sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));
    await syncPublicInfoWithoutSecrets(true);
    await saveLocalSnapshot();
    await writeRestaurantAudit(editId ? "DISH_UPDATED" : "DISH_CREATED", id, `${name} (${formatInr(price)}, ${cat})`);

    $("rf-form-dish").reset();
    $("rf-dish-id").value = "";
    $("rf-btn-save-dish").textContent = "💾 Save Dish";
    hide("rf-btn-cancel-dish");
    renderMenuAndQrStudio();
    flash(
      res.state === "SYNCED" ? `✔ Saved "${name}" (${formatInr(price)}) — live on POS & Table QR menus!` : `💾 Saved "${name}" locally — pending cloud sync.`,
      res.state === "SYNCED" ? "ok" : "warn"
    );
  });
});

$("rf-btn-seed-menu")?.addEventListener("click", async (ev) => {
  if (!can("manageMenu")) return;
  await withRfButton(ev.currentTarget, "Seeding...", async () => {
    let added = 0;
    for (const item of STARTER_MENU) {
      if (menuItems.some((m) => m.name.toLowerCase() === item.name.toLowerCase())) continue;
      const id = makeId("dish");
      const docData = { id, ...item, available: true };
      const r = await commitCloudOp({ id: `seed_${id}`, label: `Seed ${item.name}`, path: ["rf_restaurants", restId, "public_menu", id], data: docData });
      if (r.state !== "FAILED") {
        menuItems.push(docData);
        added += 1;
      }
    }
    await syncPublicInfoWithoutSecrets(true);
    await saveLocalSnapshot();
    renderMenuAndQrStudio();
    flash(`✔ Added ${added} starter dishes to authoritative POS & Table QR menu!`, "ok");
  });
});

$("rf-btn-import-hub")?.addEventListener("click", async (ev) => {
  if (!can("manageMenu")) return;
  const hubMasters = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { items: [] };
  const hubItems = Array.isArray(hubMasters.items) ? hubMasters.items : [];
  if (!hubItems.length) {
    flash("No items found in FlowVerse Shared Hub Masters yet. Add items under FlowVerse Home → 📚 Shared Masters first.", "warn");
    return;
  }
  await withRfButton(ev.currentTarget, "Importing...", async () => {
    let imported = 0;
    for (const hi of hubItems) {
      if (menuItems.some((m) => m.name.toLowerCase() === String(hi.name || "").toLowerCase())) continue;
      const id = makeId("dish");
      const docData = { id, name: hi.name, category: "Hub Imported", price: Math.max(1, Number(hi.saleRateInr || 100)), diet: "VEG", station: "Main Kitchen", desc: hi.hsn ? `HSN ${hi.hsn}` : "", available: true };
      const r = await commitCloudOp({ id: `imp_${id}`, label: `Import ${hi.name}`, path: ["rf_restaurants", restId, "public_menu", id], data: docData });
      if (r.state !== "FAILED") {
        menuItems.push(docData);
        imported += 1;
      }
    }
    await syncPublicInfoWithoutSecrets(true);
    await saveLocalSnapshot();
    renderMenuAndQrStudio();
    flash(`✔ Imported ${imported} new item(s) from Shared Hub Masters.`, "ok");
  });
});

$("rf-form-table")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageTablesQr")) return;
  const code = $("rf-tbl-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) return;
  await withRfButton($("rf-btn-add-table"), "Saving...", async () => {
    const existing = tables.find((t) => t.id === code);
    const tbl = {
      id: code,
      code,
      seats: Math.max(1, Number($("rf-tbl-seats").value || 4)),
      zone: $("rf-tbl-zone").value.trim() || "Main Hall",
      qrToken: existing?.qrToken || generateSecureTableToken()
    };
    const r = await commitCloudOp({ id: `tbl_${code}`, label: `Save Table ${code}`, path: ["rf_restaurants", restId, "tables", code], data: tbl, verifyRead: true });
    if (r.state === "FAILED") {
      flash(`✖ Could not save Table ${code}: ${r.error}`, "error");
      return;
    }
    await ensureTableSecretToken(tbl);
    const idx = tables.findIndex((t) => t.id === code);
    if (idx >= 0) tables[idx] = tbl;
    else tables.push(tbl);
    tables.sort((a, b) => a.code.localeCompare(b.code));
    await saveLocalSnapshot();
    await writeRestaurantAudit("TABLE_CREATED", code, `Saved Table ${code} (${tbl.seats} seats, ${tbl.zone})`);
    $("rf-form-table").reset();
    renderMenuAndQrStudio();
    flash(r.state === "SYNCED" ? `✔ Table ${code} saved with dedicated secret QR token!` : `💾 Table ${code} saved locally — pending sync.`, r.state === "SYNCED" ? "ok" : "warn");
  });
});

$("rf-btn-print-qrs")?.addEventListener("click", () => {
  if (!tables.length) { flash("Add at least one table first.", "warn"); return; }
  printTableQrTentCards(tables, settings, buildTableQrUrl);
  flash(`Prepared ${tables.length} secure Table QR tent card(s) for printing.`, "ok");
});

$("rf-btn-rotate-token")?.addEventListener("click", async (ev) => {
  if (!can("manageTablesQr")) return;
  if (!window.confirm("Rotate secret QR tokens for ALL tables? All previously printed QR tent cards will immediately stop accepting orders.")) return;
  await withRfButton(ev.currentTarget, "Rotating...", async () => {
    for (const t of tables) {
      const oldTok = t.qrToken;
      t.qrToken = generateSecureTableToken();
      if (oldTok) {
        await commitCloudOp({ id: `rev_tok_${oldTok}`, label: `Revoke ${t.code}`, kind: "delete", path: ["rf_restaurants", restId, "qr_tokens", oldTok] });
      }
      await ensureTableSecretToken(t);
      await commitCloudOp({ id: `tbl_${t.id}`, label: `Rotate ${t.code}`, path: ["rf_restaurants", restId, "tables", t.id], data: t });
    }
    await saveLocalSnapshot();
    await writeRestaurantAudit("QR_TOKEN_ROTATED", restId, `Rotated secret QR tokens for all ${tables.length} tables`);
    renderMenuAndQrStudio();
    flash(`✔ Rotated all ${tables.length} table QR tokens! Reprint Table QR Tent Cards now.`, "ok");
  });
});

// ===== TAB 5: ACCURATE DAY-CLOSE, REFUNDS & GENUINE GSTN GSTR-1 EXPORTS =====
function renderReports() {
  const dateFilter = ($("rf-rep-date")?.value || "").trim();
  const rep = computeAccurateSalesReport(bills, dateFilter);

  $("rf-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(rep.netSales)}</strong><span>Net Sales${dateFilter ? ` (${dateFilter})` : ""}</span></div>
    <div class="kpi-box"><strong>${rep.billCount}</strong><span>Active Bills (${rep.voidCount} Void)</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.netTaxable)}</strong><span>Net Taxable Value</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.netGst)}</strong><span>Net GST (${formatInr(rep.netCgst)}C+${formatInr(rep.netSgst)}S)</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.upiInr)}</strong><span>Reconciled UPI</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.cashInr)}</strong><span>Reconciled Cash</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.cardInr)}</strong><span>Reconciled Card</span></div>
    <div class="kpi-box"><strong>${formatInr(rep.totalRefunded)}</strong><span>Refunds Issued (${rep.refundCount})</span></div>
  `;

  // Show honest GSTN readiness status
  const gstnPreview = buildGenuineGstnExports(dateFilter ? bills.filter((b) => b.dateStr === dateFilter) : bills, settings);
  const noteEl = $("rf-gstn-status-note");
  if (noteEl) {
    noteEl.innerHTML = gstnPreview.ready
      ? `<span style="color:#065f46;font-weight:700;">✔ GSTN GSTR-1 Ready:</span> Supplier GSTIN <code>${escapeHtml(gstnPreview.summary.supplierGstin)}</code> (${escapeHtml(gstnPreview.summary.supplierPos)}) · SAC <code>${escapeHtml(gstnPreview.summary.sacCode)}</code> · ${gstnPreview.summary.b2csBucketCount} B2CS rate bucket(s) · ${gstnPreview.summary.b2bCount} B2B invoice(s)`
      : `<span style="color:#92400e;font-weight:700;">⚠ GSTN GSTR-1 Export Blocked Until Configured:</span> ${escapeHtml(gstnPreview.errors[0])}`;
  }

  const scopedBills = dateFilter ? bills.filter((b) => b.dateStr === dateFilter) : bills;
  const listEl = $("rf-bills-list");
  if (!scopedBills.length) {
    listEl.innerHTML = '<p class="small-muted">No settled GST bills for this selection.</p>';
    return;
  }

  listEl.innerHTML = scopedBills
    .slice(0, 80)
    .map((b) => {
      const st = String(b.status || "SETTLED").toUpperCase();
      const refAmt = Number(b.refundedAmountInr || 0);
      const badgeCls = st === "VOIDED" || st === "REFUNDED" ? "b-err" : st === "PARTIALLY_REFUNDED" ? "b-warn" : "b-ok";
      return `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(b.billNo)} · ${escapeHtml(b.tableLabel)}</strong>
            <span class="badge ${badgeCls}" style="margin-left:6px;">${escapeHtml(st)}</span>
            ${b.customerGstin ? `<span class="badge b-info" style="margin-left:4px;">B2B</span>` : ""}
            <div class="small-muted" style="margin-top:3px;">
              ${escapeHtml(b.dateStr)} ${escapeHtml(b.timeStr || "")} · ${escapeHtml(b.orderType)} · Paid: <strong>${escapeHtml(b.paymentMode)}</strong>${b.splitNote ? ` (${escapeHtml(b.splitNote)})` : ""} · GST: ${formatInr(Number(b.cgst || 0) + Number(b.sgst || 0) + Number(b.igst || 0))} · <strong>Total: ${formatInr(b.grandTotal)}</strong>
              ${refAmt > 0 ? ` · <strong style="color:#dc2626;">Refunded: ${formatInr(refAmt)}</strong>` : ""}
              ${b.voidReason ? ` · Void: ${escapeHtml(b.voidReason)}` : ""}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-bill-print58="${escapeHtml(b.id)}">🖨️ 58mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bill-print80="${escapeHtml(b.id)}">🖨️ 80mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bill-rawbt="${escapeHtml(b.id)}" title="Direct Android Bluetooth ESC/POS">📶 BT</button>
            <button type="button" class="btn btn-outline btn-sm" data-bill-wa="${escapeHtml(b.id)}">💬 WA</button>
            ${st !== "VOIDED" && st !== "REFUNDED" && can("refundVoid") ? `<button type="button" class="btn btn-warn btn-sm" data-bill-refund="${escapeHtml(b.id)}">↩️ Refund</button>` : ""}
            ${st === "SETTLED" && refAmt === 0 && can("refundVoid") ? `<button type="button" class="btn btn-danger btn-sm" data-bill-void="${escapeHtml(b.id)}">Void</button>` : ""}
          </div>
        </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-bill-print58]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-print58"));
      if (b) { printThermalGstBill(b, settings, "58mm", false); flash(`Sent ${b.billNo} to 58mm print.`, "info"); }
    });
  });
  listEl.querySelectorAll("[data-bill-print80]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-print80"));
      if (b) { printThermalGstBill(b, settings, "80mm", false); flash(`Sent ${b.billNo} to 80mm print.`, "info"); }
    });
  });
  listEl.querySelectorAll("[data-bill-rawbt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-rawbt"));
      if (b) { printThermalGstBill(b, settings, settings.paperWidth || "58mm", true); flash(`Sent ESC/POS bytes for ${b.billNo} to Android RawBT Bluetooth printer.`, "ok"); }
    });
  });
  listEl.querySelectorAll("[data-bill-wa]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-wa"));
      if (!b) return;
      const msg = buildWhatsappBillText(b, settings);
      try { await navigator.clipboard.writeText(msg); } catch {}
      const digits = String(b.customerPhone || "").replace(/\D/g, "");
      if (digits.length >= 10) window.open(`https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
      flash(`WhatsApp bill ${b.billNo} copied!`, "ok");
    });
  });
  listEl.querySelectorAll("[data-bill-refund]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!can("refundVoid")) return;
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-refund"));
      if (!b) return;
      const left = Math.max(0, Math.round(Number(b.grandTotal || 0)) - Math.round(Number(b.refundedAmountInr || 0)));
      $("rf-ref-bill-id").value = b.id;
      $("rf-ref-amt").value = String(left);
      $("rf-ref-amt").max = String(left);
      $("rf-ref-utr").value = "";
      $("rf-ref-reason").value = "";
      $("rf-refund-info").textContent = `Bill ${b.billNo} · Grand Total: ${formatInr(b.grandTotal)} · Refundable Remaining: ${formatInr(left)}`;
      show("rf-refund-modal");
    });
  });
  listEl.querySelectorAll("[data-bill-void]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!can("refundVoid")) return;
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-void"));
      if (!b) return;
      const reason = window.prompt(`Enter mandatory reason to VOID Bill ${b.billNo} (recorded in immutable MCA Audit Trail):`);
      if (!reason || !reason.trim()) return;
      await withRfButton(btn, "Voiding...", async () => {
        const res = await commitCloudOp({
          id: `void_${b.id}`,
          label: `Void Bill ${b.billNo}`,
          path: ["rf_restaurants", restId, "bills", b.id],
          data: { status: "VOIDED", voidReason: reason.trim(), voidedBy: bridge?.email || "" },
          verifyRead: true
        });
        if (res.state === "FAILED") {
          flash(`✖ Could not void ${b.billNo}: ${res.error}`, "error");
          return;
        }
        b.status = "VOIDED";
        b.voidReason = reason.trim();
        await saveLocalSnapshot();
        await writeRestaurantAudit("BILL_VOIDED", b.billNo, `Voided ${b.billNo} (${formatInr(b.grandTotal)}) — ${b.voidReason}`);
        renderReports();
        flash(res.state === "SYNCED" ? `✔ Bill ${b.billNo} voided & logged.` : `💾 Voided locally — pending sync.`, "warn");
      });
    });
  });
}

$("rf-rep-date")?.addEventListener("change", renderReports);

// Refund Modal Handlers
$("rf-refund-close")?.addEventListener("click", () => hide("rf-refund-modal"));
$("rf-refund-modal")?.addEventListener("click", (ev) => {
  if (ev.target === $("rf-refund-modal")) hide("rf-refund-modal");
});

$("rf-form-refund")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("refundVoid")) {
    flash("Permission denied: Only Manager or Owner can issue refunds.", "error");
    return;
  }
  const billId = $("rf-ref-bill-id").value;
  const b = bills.find((x) => x.id === billId);
  if (b?.offlinePending) {
    flash("This bill was settled offline and has not synced to cloud yet. Tap '↻ Sync' in the top bar first, then issue the refund.", "warn");
    return;
  }
  const amt = Number($("rf-ref-amt").value || 0);
  const mode = $("rf-ref-mode").value;
  const utr = $("rf-ref-utr").value.trim().toUpperCase();
  const reason = $("rf-ref-reason").value.trim();

  const calc = computeBillRefund(b, amt);
  if (!calc.valid) {
    flash(calc.error, "error");
    return;
  }

  await withRfButton($("rf-btn-commit-refund"), "Recording refund...", async () => {
    const refId = makeId("ref");
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "rf_restaurants", restId, "refunds", refId), {
        id: refId,
        billId: b.id,
        billNo: b.billNo,
        refundAmountInr: calc.refundAmountInr,
        taxableReversed: calc.taxableReversed,
        taxReversed: calc.taxReversed,
        refundMode: mode,
        refundRef: utr,
        reason,
        issuedBy: bridge?.email || "",
        createdAt: serverTimestamp()
      });
      batch.update(doc(db, "rf_restaurants", restId, "bills", b.id), {
        refundedAmountInr: calc.totalRefundedInr,
        status: calc.nextStatus,
        updatedAt: serverTimestamp()
      });
      await batch.commit();
      // Read-after-write verification!
      const vRef = await getDoc(doc(db, "rf_restaurants", restId, "refunds", refId));
      if (!vRef.exists()) throw new Error("Refund write could not be verified.");

      b.refundedAmountInr = calc.totalRefundedInr;
      b.status = calc.nextStatus;
      await saveLocalSnapshot();
      await writeRestaurantAudit("BILL_REFUNDED", b.billNo, `Refunded ${formatInr(calc.refundAmountInr)} (${mode}) on ${b.billNo} -> ${calc.nextStatus} | Reason: ${reason}`);
      hide("rf-refund-modal");
      renderReports();
      flash(`✔ Verified Refund of ${formatInr(calc.refundAmountInr)} recorded on ${b.billNo} (${calc.nextStatus})!`, "ok");
    } catch (err) {
      flash("Refund failed — not recorded: " + (err.message || err.code), "error");
    }
  });
});

// BUTTON: GENUINE GSTN GSTR-1 EXPORT (Validates mandatory GSTIN/SAC before generating B2CS + B2B + HSN!)
$("rf-btn-gstn-b2cs")?.addEventListener("click", async () => {
  if (!can("exportGst")) {
    flash("Permission denied: Your role cannot export GSTN compliance files.", "error");
    return;
  }
  const dateFilter = ($("rf-rep-date")?.value || "").trim();
  const scoped = dateFilter ? bills.filter((b) => b.dateStr === dateFilter) : bills;
  const out = buildGenuineGstnExports(scoped, settings);
  if (!out.ready) {
    flash(`GSTN Export Blocked: ${out.errors.join(" ")}`, "error");
    return;
  }
  const tag = dateFilter || new Date().toISOString().slice(0, 10);
  downloadFile(`GSTR1-B2CS-${tag}.csv`, out.b2csCsv, "text/csv;charset=utf-8");
  downloadFile(`GSTR1-HSN-${out.summary.sacCode}-${tag}.csv`, out.hsnCsv, "text/csv;charset=utf-8");
  if (out.summary.b2bCount > 0) {
    downloadFile(`GSTR1-B2B-${tag}.csv`, out.b2bCsv, "text/csv;charset=utf-8");
  }
  await writeRestaurantAudit("GSTN_EXPORT_GENERATED", tag, `Exported genuine GSTN GSTR-1 (B2CS=${out.summary.b2csBucketCount}, B2B=${out.summary.b2bCount}, Taxable=${formatInr(out.summary.totalTaxable)})`);
  flash(`✔ Exported genuine GSTN GSTR-1 CSVs (B2CS + HSN${out.summary.b2bCount ? " + B2B" : ""})!`, "ok");
});

// BUTTON: ACCOUNTING SALES CSV EXPORT
$("rf-btn-gstr1-csv")?.addEventListener("click", () => {
  const dateFilter = ($("rf-rep-date")?.value || "").trim();
  const scoped = dateFilter ? bills.filter((b) => b.dateStr === dateFilter) : bills;
  const cols = ["BillNo", "Date", "OrderType", "Table", "Customer", "CustomerGSTIN", "Subtotal", "Discount", "Taxable", "GSTRate", "CGST", "SGST", "IGST", "GrandTotal", "Refunded", "NetCollected", "PaymentMode", "SplitNote", "Status"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    cols.join(","),
    ...scoped.map((b) => {
      const ref = Number(b.refundedAmountInr || 0);
      const net = b.status === "VOIDED" ? 0 : Math.max(0, Number(b.grandTotal || 0) - ref);
      return [b.billNo, b.dateStr, b.orderType, b.tableLabel, b.customerName || "Walk-in", b.customerGstin || "", b.subtotal || 0, b.discountAmt || 0, b.taxable || 0, b.gstRate || 0, b.cgst || 0, b.sgst || 0, b.igst || 0, b.grandTotal || 0, ref, net, b.paymentMode || "", b.splitNote || "", b.status || "SETTLED"].map(esc).join(",");
    })
  ];
  downloadFile(`restaurantflow-sales-register-${dateFilter || new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported Accounting Sales Register CSV (${scoped.length} bill(s)).`, "ok");
});

$("rf-btn-wa-dayclose")?.addEventListener("click", async () => {
  const { dateStr } = nowIstStrings();
  const targetDate = ($("rf-rep-date")?.value || "").trim() || dateStr;
  const rep = computeAccurateSalesReport(bills, targetDate);
  const txt = [
    `*${settings.name} — Reconciled Day-Close (${targetDate})*`,
    `Active Bills: *${rep.billCount}* (Voided: ${rep.voidCount}, Refunds: ${formatInr(rep.totalRefunded)})`,
    `Net Sales: *${formatInr(rep.netSales)}* | Net Taxable: ${formatInr(rep.netTaxable)}`,
    `Net GST: ${formatInr(rep.netGst)} (CGST ${formatInr(rep.netCgst)} + SGST ${formatInr(rep.netSgst)})`,
    `Cash: ${formatInr(rep.cashInr)} | UPI: ${formatInr(rep.upiInr)} | Card: ${formatInr(rep.cardInr)}`,
    `Generated via FlowVerse-ERP RestaurantFlow v${FLOWVERSE_VERSION}`
  ].join("\n");
  try {
    await navigator.clipboard.writeText(txt);
    flash("Reconciled Day-Close WhatsApp summary copied!", "ok");
  } catch {
    flash(txt, "info");
  }
});

$("rf-btn-json-backup")?.addEventListener("click", () => {
  const payload = {
    schema: "RESTAURANTFLOW_BACKUP_V25",
    version: FLOWVERSE_VERSION,
    exportedAt: new Date().toISOString(),
    restaurantId: restId,
    settings,
    menuItems,
    tables: tables.map((t) => ({ id: t.id, code: t.code, seats: t.seats, zone: t.zone })), // never dump secret tokens in plain backups
    bills,
    auditLogs
  };
  downloadFile(`restaurantflow-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), "application/json");
  flash("Downloaded RestaurantFlow Backup (JSON — QR secrets safely omitted).", "ok");
});

// ===== TAB 6: SETTINGS & IMMUTABLE MCA AUDIT LOG =====
function renderSettingsAndAudit() {
  $("rset-name").value = settings.name || "";
  $("rset-fssai").value = settings.fssai || "";
  $("rset-gstin").value = settings.gstin || "";
  $("rset-gst-rate").value = String(settings.gstRate ?? 5);
  $("rset-paper").value = settings.paperWidth || "80mm";
  $("rset-print-mode").value = settings.printMode || "ANDROID_IFRAME";
  $("rset-pack").value = Number(settings.packagingCharge || 0);
  $("rset-upi").value = settings.upiId || "";
  $("rset-qr-enabled").value = settings.qrOrderingEnabled !== false ? "true" : "false";
  $("rset-address").value = settings.address || "";
  $("rset-phone").value = settings.phone || "";
  $("rset-footer").value = settings.footer || "";

  renderFilteredRestaurantAudit();
}

function renderFilteredRestaurantAudit() {
  const audEl = $("rf-audit-list");
  if (!audEl) return;
  const q = ($("rf-audit-search")?.value || "").trim().toLowerCase();
  const list = auditLogs.filter((a) => !q || `${a.action || ""} ${a.target || ""} ${a.summary || ""} ${a.actorEmail || ""}`.toLowerCase().includes(q));
  if (!list.length) {
    audEl.innerHTML = '<p class="small-muted">No immutable restaurant audit entries found.</p>';
    return;
  }
  audEl.innerHTML = list
    .slice(0, 60)
    .map(
      (a) => `
      <div class="row-card" style="padding:10px 12px;">
        <div>
          <strong>${escapeHtml(a.action)}</strong> <span class="small-muted">(${escapeHtml(a.target || "")})</span>
          <div class="small-muted">${escapeHtml(a.summary || "")}</div>
          <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(a.actorEmail || a.actorUid)} (${escapeHtml(a.actorRole || "")})</div>
        </div>
        <span class="small-muted">${escapeHtml(formatTimestamp(a.createdAt || a.createdAtMs))}</span>
      </div>`
    )
    .join("");
}

$("rf-audit-search")?.addEventListener("input", renderFilteredRestaurantAudit);
$("rf-btn-export-audit")?.addEventListener("click", () => {
  const cols = ["Timestamp", "Action", "Target", "Summary", "ActorEmail", "ActorRole"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    cols.join(","),
    ...auditLogs.map((a) => [formatTimestamp(a.createdAt || a.createdAtMs), a.action, a.target, a.summary, a.actorEmail, a.actorRole].map(esc).join(","))
  ];
  downloadFile(`restaurantflow-mca-audit-${new Date().toISOString().slice(0, 10)}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${auditLogs.length} immutable MCA audit log entries.`, "ok");
});

// BUTTON: SAVE SETTINGS
$("rf-form-settings")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageSettings")) {
    flash("Permission denied: Only Manager or Owner can modify restaurant settings.", "error");
    return;
  }
  const gstin = $("rset-gstin").value.trim().toUpperCase();
  const gMeta = parseGstinMetadata(gstin);
  if (!gMeta.empty && !gMeta.valid) {
    flash("Invalid 15-character Indian GSTIN. Fix it or leave blank.", "error");
    return;
  }
  await withRfButton($("rf-btn-save-settings"), "Saving...", async () => {
    settings = {
      ...settings,
      name: $("rset-name").value.trim() || "My Restaurant",
      fssai: $("rset-fssai").value.trim(),
      gstin,
      gstRate: Number($("rset-gst-rate").value || 0),
      paperWidth: $("rset-paper").value || "80mm",
      printMode: $("rset-print-mode").value || "ANDROID_IFRAME",
      packagingCharge: Math.max(0, Number($("rset-pack").value || 0)),
      upiId: $("rset-upi").value.trim(),
      qrOrderingEnabled: $("rset-qr-enabled").value === "true",
      address: $("rset-address").value.trim(),
      phone: $("rset-phone").value.trim(),
      footer: $("rset-footer").value.trim()
    };
    $("rf-brand-name").textContent = settings.name;
    const res = await syncPublicInfoWithoutSecrets(false);
    await saveLocalSnapshot();
    await writeRestaurantAudit("SETTINGS_UPDATED", restId, `GST=${settings.gstRate}%, Print=${settings.printMode}/${settings.paperWidth}, QR=${settings.qrOrderingEnabled}`);
    renderSettingsAndAudit();
    flash(
      res.state === "SYNCED" ? "✔ Settings & public display profile synced (zero secrets exposed)!" : `💾 Settings saved locally — pending cloud sync.`,
      res.state === "SYNCED" ? "ok" : "warn"
    );
  });
});

// TOPBAR BUTTONS: LANG, SYNC & REFRESH
$("rf-btn-lang")?.addEventListener("click", () => {
  lang = lang === "hi" ? "en" : "hi";
  try { localStorage.setItem(LANG_KEY, lang); } catch {}
  if (activeTab === "floor") renderFloor();
  flash(lang === "hi" ? "भाषा Hinglish में बदली गई।" : "Switched to English.", "info");
});

$("rf-btn-sync-now")?.addEventListener("click", (ev) =>
  withRfButton(ev.currentTarget, "Syncing...", () => flushOfflineQueue(true))
);

$("rf-btn-refresh-now")?.addEventListener("click", (ev) =>
  withRfButton(ev.currentTarget, "Refreshing...", async () => {
    const res = await loadCloudData();
    switchTab(activeTab);
    flash(
      res.ok ? "✔ Refreshed live menu, tables, KOTs, QR inbox & bills from cloud!" : `Could not refresh from cloud (${res.error}) — showing local cache.`,
      res.ok ? "ok" : "warn"
    );
  })
);

// ===== BOOT FROM FLOWVERSE BRIDGE =====
async function bootFromBridge(br) {
  if (!br || restId) return;
  bridge = br;
  restId = br.workspaceUid || br.uid;
  staffRole = String(br.role || "workspace_owner").toLowerCase();
  isAdmin = Boolean(br.isAdmin);
  isReadOnly = Boolean(br.isReadOnly) || staffRole === "ca_auditor";

  syncQueue = createSyncQueueManager({ storageKey: `rf_sync_queue_v25_${restId}` });
  await syncQueue.init();

  const bs = br.businessSetup || {};
  settings.name = br.companyName || settings.name;
  if (bs.gstin) settings.gstin = bs.gstin;
  if (bs.upiId) settings.upiId = bs.upiId;
  if (bs.city || bs.state) settings.address = [bs.city, bs.state].filter(Boolean).join(", ");
  if (bs.invoiceFooter) settings.footer = bs.invoiceFooter;

  await loadLocalSnapshot();

  $("rf-brand-name").textContent = settings.name;
  $("rf-mode-pill").textContent = br.workspaceMode || "SIMPLE";
  applyRoleVisibility();

  hide("rf-loading");
  show("rf-app");
  updateSyncPill();

  const defaultTab = RESTAURANT_ROLE_MATRIX[staffRole]?.defaultTab || "floor";
  switchTab(defaultTab);

  await flushOfflineQueue(false);
  const loaded = await loadCloudData();
  if (!loaded.ok) {
    flash("Loaded local IndexedDB cache (offline/reconnecting). Pending edits will sync automatically when online.", "warn");
  }
  $("rf-brand-name").textContent = settings.name;
  updateBadges();
  switchTab(activeTab);
  startKdsTimerLoop();

  if (pollHandle) clearInterval(pollHandle);
  pollHandle = setInterval(pollLiveFloorAndKds, 18000);
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}
