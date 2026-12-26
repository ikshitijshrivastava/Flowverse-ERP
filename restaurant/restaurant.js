// FlowVerse RestaurantFlow Commercial Multi-Tenant POS & KDS Engine (v17.0.0)
// Strict per-tenant scoping under `rf_restaurants/{workspaceUid}/*`
// Hydrates seamlessly from `window.FlowVerseBridge` (zero second login, zero anonymous auth clobber!)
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
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_VERSION,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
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

const LOCAL_STATE_KEY = "rf_state_v17";
const SYNC_QUEUE_KEY = "rf_sync_queue_v17";
const LANG_KEY = "rf_lang_v17";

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
let isReadOnly = false;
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
  packagingCharge: 0,
  upiId: "",
  address: "",
  phone: "",
  footer: "Thank you for dining with us! Visit again.",
  qrOrderingEnabled: true,
  qrToken: ""
};

let menuItems = [];
let tables = [];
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
let qrPollHandle = null;

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

function flash(msg, type = "info") {
  const el = $("rf-alert");
  if (!el) return;
  el.className = `rf-alert rf-alert-${type}`;
  el.textContent = msg;
  show("rf-alert");
  if (type === "ok" || type === "info") {
    setTimeout(() => {
      if (el.textContent === msg) hide("rf-alert");
    }, 5000);
  }
}

function generateQrToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 10; i++) bytes[i] = Math.floor(Math.random() * 256);
  return "QR" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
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

// ===== OFFLINE-FIRST LOCAL STORAGE & SYNC QUEUE =====
function saveLocalSnapshot() {
  try {
    localStorage.setItem(
      LOCAL_STATE_KEY,
      JSON.stringify({ restId, settings, menuItems, tables, runningOrders, kots, bills, savedAt: Date.now() })
    );
  } catch {
    // ignore storage quota errors
  }
}

function loadLocalSnapshot(expectedRestId) {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || snap.restId !== expectedRestId) return false;
    if (snap.settings) settings = { ...settings, ...snap.settings };
    if (Array.isArray(snap.menuItems)) menuItems = snap.menuItems;
    if (Array.isArray(snap.tables)) tables = snap.tables;
    if (snap.runningOrders && typeof snap.runningOrders === "object") runningOrders = snap.runningOrders;
    if (Array.isArray(snap.kots)) kots = snap.kots;
    if (Array.isArray(snap.bills)) bills = snap.bills;
    return true;
  } catch {
    return false;
  }
}

function getSyncQueue() {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setSyncQueue(q) {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(q));
  } catch {}
  updateSyncPill();
}

function enqueueOfflineWrite(op) {
  const q = getSyncQueue();
  q.push({ ...op, queuedAt: Date.now() });
  setSyncQueue(q);
}

function updateSyncPill() {
  const pill = $("rf-sync-pill");
  if (!pill) return;
  const qLen = getSyncQueue().length;
  const online = navigator.onLine !== false;
  if (!online) {
    pill.className = "rf-pill offline";
    pill.textContent = qLen ? `○ Offline (${qLen} queued)` : "○ Offline (Local Safe)";
  } else if (qLen > 0) {
    pill.className = "rf-pill sync-pending";
    pill.textContent = `⏳ Syncing ${qLen}...`;
  } else {
    pill.className = "rf-pill sync-ok";
    pill.textContent = "☁️ Cloud Synced";
  }
}

async function safeCloudSet(pathSegments, data, merge = true) {
  if (isReadOnly) return;
  saveLocalSnapshot();
  if (navigator.onLine === false) {
    enqueueOfflineWrite({ kind: "set", path: pathSegments, data, merge });
    return;
  }
  try {
    await setDoc(doc(db, ...pathSegments), { ...data, updatedAt: serverTimestamp() }, { merge });
    updateSyncPill();
  } catch (err) {
    console.warn("[RestaurantFlow Sync Queued]", pathSegments.join("/"), err);
    enqueueOfflineWrite({ kind: "set", path: pathSegments, data, merge });
  }
}

async function safeCloudDelete(pathSegments) {
  if (isReadOnly) return;
  saveLocalSnapshot();
  if (navigator.onLine === false) {
    enqueueOfflineWrite({ kind: "delete", path: pathSegments });
    return;
  }
  try {
    await deleteDoc(doc(db, ...pathSegments));
    updateSyncPill();
  } catch (err) {
    console.warn("[RestaurantFlow Delete Queued]", pathSegments.join("/"), err);
    enqueueOfflineWrite({ kind: "delete", path: pathSegments });
  }
}

async function flushSyncQueue() {
  if (navigator.onLine === false || isReadOnly) {
    updateSyncPill();
    return;
  }
  const q = getSyncQueue();
  if (!q.length) {
    updateSyncPill();
    return;
  }
  const remaining = [];
  for (const op of q) {
    try {
      if (op.kind === "delete") {
        await deleteDoc(doc(db, ...op.path));
      } else {
        await setDoc(doc(db, ...op.path), { ...op.data, updatedAt: serverTimestamp() }, { merge: op.merge !== false });
      }
    } catch {
      remaining.push(op);
    }
  }
  setSyncQueue(remaining);
  if (remaining.length === 0 && q.length > 0) {
    flash(`Synced ${q.length} offline operation(s) to cloud safely.`, "ok");
  }
}

window.addEventListener("online", () => {
  updateSyncPill();
  flushSyncQueue();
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
    actorRole: bridge.role || "workspace_owner",
    createdAtMs: Date.now(),
    immutableStandard: "MCA_RULE_3_1"
  };
  auditLogs.unshift(entry);
  auditLogs = auditLogs.slice(0, 120);
  try {
    await addDoc(collection(db, "rf_restaurants", restId, "audit_logs"), {
      ...entry,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[RestaurantFlow Audit]", err);
  }
}

// ===== TAX & BILLING MATH =====
export function computeRestaurantBillTotals({ items, discountPct, gstRate, packagingCharge, serviceCharge }) {
  const subtotal = (items || []).reduce((s, it) => s + Math.round(Number(it.price || 0) * Number(it.qty || 1)), 0);
  const safeDisc = Math.min(50, Math.max(0, Number(discountPct || 0)));
  const discountAmt = Math.round((subtotal * safeDisc) / 100);
  const pack = Math.max(0, Math.round(Number(packagingCharge || 0)));
  const svc = Math.max(0, Math.round(Number(serviceCharge || 0)));
  const taxable = Math.max(0, subtotal - discountAmt + pack + svc);
  const rate = Number(gstRate || 0);
  const rawTax = (taxable * rate) / 100;
  const cgst = Number((rawTax / 2).toFixed(2));
  const sgst = Number((rawTax / 2).toFixed(2));
  const rawTotal = taxable + cgst + sgst;
  const grandTotal = Math.round(rawTotal);
  const roundOff = Number((grandTotal - rawTotal).toFixed(2));
  return { subtotal, discountPct: safeDisc, discountAmt, packagingCharge: pack, serviceCharge: svc, taxable, gstRate: rate, cgst, sgst, roundOff, grandTotal };
}

function getOrCreateOrder(key, orderType, tableLabel) {
  if (!runningOrders[key]) {
    runningOrders[key] = {
      key,
      orderType: orderType || "DINE_IN",
      tableLabel: tableLabel || key,
      startedAtMs: Date.now(),
      items: [], // { dishId, name, price, qty, firedQty, note, station, diet }
      guestName: "",
      guestPhone: ""
    };
  }
  return runningOrders[key];
}

function buildTableQrUrl(tableCode) {
  const base = `${window.location.origin}/restaurant/qr-menu.html`;
  return `${base}?rest=${encodeURIComponent(restId)}&table=${encodeURIComponent(tableCode)}&token=${encodeURIComponent(settings.qrToken || "")}`;
}

// ===== CLOUD HYDRATION & PUBLIC QR PROFILE SYNC =====
async function syncPublicProfileAndMenu() {
  if (isReadOnly || !restId) return;
  // Ensure parent tenant doc exists with ownerUid so strict isRfRestaurantMember passes
  await safeCloudSet(["rf_restaurants", restId], {
    ownerUid: restId,
    workspaceUid: restId,
    name: settings.name,
    gstin: settings.gstin,
    fssai: settings.fssai,
    gstRate: Number(settings.gstRate || 5),
    sacCode: settings.sacCode || "996331",
    paperWidth: settings.paperWidth || "80mm",
    packagingCharge: Number(settings.packagingCharge || 0),
    upiId: settings.upiId || "",
    address: settings.address || "",
    phone: settings.phone || "",
    footer: settings.footer || "",
    qrOrderingEnabled: settings.qrOrderingEnabled !== false,
    qrToken: settings.qrToken,
    tablesCount: tables.length,
    version: FLOWVERSE_VERSION
  });

  // Sync sanitized public_info/profile for guest Table QR menu (zero sensitive billing/customer data!)
  await safeCloudSet(["rf_restaurants", restId, "public_info", "profile"], {
    name: settings.name,
    address: settings.address || "",
    fssai: settings.fssai || "",
    gstRate: Number(settings.gstRate || 5),
    qrOrderingEnabled: settings.qrOrderingEnabled !== false,
    qrToken: settings.qrToken
  });
}

async function loadCloudData() {
  if (!restId) return;
  try {
    const [restSnap, pubSnap, menuSnap, tblSnap, kotSnap, billSnap, qrSnap, audSnap] = await Promise.all([
      getDoc(doc(db, "rf_restaurants", restId)),
      getDoc(doc(db, "rf_restaurants", restId, "public_info", "profile")).catch(() => null),
      getDocs(collection(db, "rf_restaurants", restId, "public_menu")),
      getDocs(collection(db, "rf_restaurants", restId, "tables")),
      getDocs(collection(db, "rf_restaurants", restId, "kots")),
      getDocs(collection(db, "rf_restaurants", restId, "bills")),
      getDocs(collection(db, "rf_restaurants", restId, "qr_orders")),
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
        packagingCharge: Number(d.packagingCharge || 0),
        upiId: d.upiId || settings.upiId,
        address: d.address || settings.address,
        phone: d.phone || settings.phone,
        footer: d.footer || settings.footer,
        qrOrderingEnabled: d.qrOrderingEnabled !== false,
        qrToken: d.qrToken || settings.qrToken
      };
    }

    if (!settings.qrToken) {
      settings.qrToken = generateQrToken();
    }

    if (menuSnap.docs.length) {
      menuItems = menuSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));
    }
    if (tblSnap.docs.length) {
      tables = tblSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.code || "").localeCompare(b.code || ""));
    } else if (!tables.length) {
      tables = DEFAULT_TABLES.map((t) => ({ ...t }));
      if (!isReadOnly) {
        for (const t of tables) {
          await safeCloudSet(["rf_restaurants", restId, "tables", t.id], t);
        }
      }
    }

    if (kotSnap.docs.length) {
      kots = kotSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 80);
    }
    if (billSnap.docs.length) {
      bills = billSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 120);
    }
    qrInbox = qrSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((o) => String(o.status || "NEW").toUpperCase() === "NEW")
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    auditLogs = (audSnap.docs || [])
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    if ((!restSnap.exists() || !pubSnap || !pubSnap.exists()) && !isReadOnly) {
      await syncPublicProfileAndMenu();
    }

    saveLocalSnapshot();
  } catch (err) {
    console.warn("[RestaurantFlow Cloud Load]", err);
    flash("Loaded local offline cache. Cloud sync will resume automatically when online.", "warn");
  }
}

async function pollQrInboxOnly() {
  if (!restId || navigator.onLine === false) return;
  try {
    const qrSnap = await getDocs(collection(db, "rf_restaurants", restId, "qr_orders"));
    const prevCount = qrInbox.length;
    qrInbox = qrSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((o) => String(o.status || "NEW").toUpperCase() === "NEW")
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    updateBadges();
    if (activeTab === "floor") renderFloor();
    if (qrInbox.length > prevCount) {
      flash(`🔔 ${qrInbox.length - prevCount} new Table QR guest order(s) arrived!`, "ok");
    }
  } catch {
    // ignore transient network poll errors
  }
}

// ===== TAB SWITCHING & BADGES =====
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

  // QR Inbox
  const inboxPanel = $("rf-qr-inbox-panel");
  const inboxList = $("rf-qr-inbox-list");
  if (inboxPanel && inboxList) {
    if (!qrInbox.length) {
      hide("rf-qr-inbox-panel");
    } else {
      show("rf-qr-inbox-panel");
      inboxList.innerHTML = qrInbox
        .map((o) => {
          const itemStr = (o.items || []).map((i) => `${i.name} × ${i.qty}${i.note ? ` (${i.note})` : ""}`).join(", ");
          const est = (o.items || []).reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);
          return `
            <div class="row-card" style="background:#ffffff;">
              <div>
                <strong>Table ${escapeHtml(o.tableNo)} · ${escapeHtml(o.guestName || "QR Diner")}</strong>
                <span class="badge b-err" style="margin-left:6px;">NEW QR ORDER</span>
                <div class="small-muted" style="margin-top:3px;">${escapeHtml(itemStr)}</div>
                <div class="small-muted" style="font-size:11px;">Est. ${formatInr(est)} ${o.guestPhone ? "· 📞 " + escapeHtml(o.guestPhone) : ""}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-ok btn-sm" data-qr-accept="${escapeHtml(o.id)}" ${isReadOnly ? "disabled" : ""}>✔ Accept &amp; Fire KOT</button>
                <button type="button" class="btn btn-danger btn-sm" data-qr-reject="${escapeHtml(o.id)}" ${isReadOnly ? "disabled" : ""}>✕ Reject</button>
              </div>
            </div>`;
        })
        .join("");

      inboxList.querySelectorAll("[data-qr-accept]").forEach((btn) => {
        btn.addEventListener("click", () => acceptQrOrder(btn.getAttribute("data-qr-accept")));
      });
      inboxList.querySelectorAll("[data-qr-reject]").forEach((btn) => {
        btn.addEventListener("click", () => rejectQrOrder(btn.getAttribute("data-qr-reject")));
      });
    }
  }

  // Floor Grid
  const grid = $("rf-tables-grid");
  if (!grid) return;
  grid.innerHTML = tables
    .map((t) => {
      const ord = runningOrders[t.code];
      const hasItems = ord && Array.isArray(ord.items) && ord.items.length > 0;
      const pendingQr = qrInbox.some((q) => String(q.tableNo || "").toUpperCase() === String(t.code || "").toUpperCase());
      const cls = pendingQr ? "qr-pending" : hasItems ? "occupied" : "free";
      const total = hasItems
        ? computeRestaurantBillTotals({ items: ord.items, discountPct: 0, gstRate: settings.gstRate, packagingCharge: 0, serviceCharge: 0 }).grandTotal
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
      const code = card.getAttribute("data-open-table");
      activeOrderKey = code;
      activeOrderType = "DINE_IN";
      activeTableLabel = `Table ${code}`;
      switchTab("pos");
    });
  });
}

async function acceptQrOrder(qrId) {
  if (isReadOnly) return;
  const q = qrInbox.find((x) => x.id === qrId);
  if (!q) return;

  const tableCode = String(q.tableNo || "T-01").toUpperCase();
  const ord = getOrCreateOrder(tableCode, "DINE_IN", `Table ${tableCode}`);
  if (q.guestName && !ord.guestName) ord.guestName = q.guestName;
  if (q.guestPhone && !ord.guestPhone) ord.guestPhone = q.guestPhone;

  const kotItems = [];
  for (const it of q.items || []) {
    const qty = Math.max(1, Number(it.qty || 1));
    const found = ord.items.find((x) => x.name === it.name && (x.note || "") === (it.note || ""));
    if (found) {
      found.qty += qty;
      found.firedQty = Number(found.firedQty || 0) + qty;
    } else {
      ord.items.push({
        dishId: it.dishId || makeId("dish"),
        name: it.name,
        price: Number(it.price || 0),
        qty,
        firedQty: qty,
        note: it.note || "",
        station: it.station || "Main Kitchen",
        diet: it.diet || "VEG"
      });
    }
    kotItems.push({ name: it.name, qty, note: it.note || "", station: it.station || "Main Kitchen" });
  }

  const { timeStr } = nowIstStrings();
  const kotObj = {
    id: makeId("kot"),
    kotNo: `KOT-${nextMonotonicSeq(kots, "kotNo", 3)}`,
    orderKey: tableCode,
    tableLabel: `Table ${tableCode}`,
    orderType: "DINE_IN",
    station: kotItems[0]?.station || "Main Kitchen",
    source: "TABLE_QR",
    status: "NEW",
    items: kotItems,
    timeStr,
    createdAtMs: Date.now()
  };

  kots.unshift(kotObj);
  qrInbox = qrInbox.filter((x) => x.id !== qrId);
  saveLocalSnapshot();

  await Promise.all([
    safeCloudSet(["rf_restaurants", restId, "qr_orders", qrId], { status: "ACCEPTED", kotNo: kotObj.kotNo }),
    safeCloudSet(["rf_restaurants", restId, "kots", kotObj.id], kotObj)
  ]);
  await writeRestaurantAudit("QR_ORDER_ACCEPTED", kotObj.kotNo, `Accepted Table ${tableCode} QR order -> fired ${kotObj.kotNo}`);

  updateBadges();
  renderFloor();
  flash(`✔ Accepted Table ${tableCode} QR order & fired ${kotObj.kotNo} to Kitchen KDS!`, "ok");
}

async function rejectQrOrder(qrId) {
  if (isReadOnly) return;
  const q = qrInbox.find((x) => x.id === qrId);
  if (!q) return;
  qrInbox = qrInbox.filter((x) => x.id !== qrId);
  await safeCloudSet(["rf_restaurants", restId, "qr_orders", qrId], { status: "REJECTED" });
  await writeRestaurantAudit("QR_ORDER_REJECTED", qrId, `Rejected Table ${q.tableNo} QR order`);
  updateBadges();
  renderFloor();
  flash(`Rejected Table ${q.tableNo} QR order.`, "info");
}

$("rf-btn-poll-qr")?.addEventListener("click", () => {
  pollQrInboxOnly();
  flash("Checked for new Table QR guest orders.", "info");
});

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

  // Categories bar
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

  // Filter Menu Grid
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
      <p class="small-muted" style="margin:6px 0 10px;">Go to <strong>📋 Menu &amp; Table QRs</strong> and tap <strong>⚡ Seed 12 Indian Starter Dishes</strong> to start billing in 10 seconds.</p>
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
            <button type="button" class="btn ${out ? "btn-outline" : "btn-brand"} btn-sm btn-full" data-add-dish="${escapeHtml(m.id)}" ${out || isReadOnly ? "disabled" : ""}>
              ${out ? "Out of Stock (86)" : "+ Add"}
            </button>
          </div>`;
      })
      .join("");

    grid.querySelectorAll("[data-add-dish]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dish = menuItems.find((x) => x.id === btn.getAttribute("data-add-dish"));
        if (!dish || dish.available === false) return;
        const existing = ord.items.find((i) => i.dishId === dish.id && !i.note);
        if (existing) existing.qty += 1;
        else {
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
        saveLocalSnapshot();
        renderPosCart();
      });
    });
  }

  renderPosCart();
}

function getCurrentPosTotals() {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  const pack = ord.orderType !== "DINE_IN" ? Number(settings.packagingCharge || 0) : 0;
  return computeRestaurantBillTotals({
    items: ord.items,
    discountPct: $("rf-bill-disc")?.value || 0,
    gstRate: settings.gstRate,
    packagingCharge: pack,
    serviceCharge: 0
  });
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
              <button type="button" class="btn btn-outline btn-sm" data-cart-note="${idx}" title="Cooking Note" ${isReadOnly ? "disabled" : ""}>📝</button>
              <button type="button" class="btn btn-outline btn-sm" data-cart-dec="${idx}" ${isReadOnly ? "disabled" : ""}>−</button>
              <strong style="min-width:18px;text-align:center;">${it.qty}</strong>
              <button type="button" class="btn btn-outline btn-sm" data-cart-inc="${idx}" ${isReadOnly ? "disabled" : ""}>+</button>
            </div>
          </div>`;
      })
      .join("");

    cartEl.querySelectorAll("[data-cart-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-cart-inc"));
        if (ord.items[idx]) ord.items[idx].qty += 1;
        saveLocalSnapshot();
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
        saveLocalSnapshot();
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
          it.note = note.trim();
          saveLocalSnapshot();
          renderPosCart();
        }
      });
    });
  }

  const t = getCurrentPosTotals();
  $("rf-bill-summary").innerHTML = `
    <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>${formatInr(t.subtotal)}</span></div>
    ${t.discountAmt > 0 ? `<div style="display:flex;justify-content:space-between;color:#be123c;"><span>Discount (${t.discountPct}%)</span><span>- ${formatInr(t.discountAmt)}</span></div>` : ""}
    ${t.packagingCharge > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Packaging Charge</span><span>${formatInr(t.packagingCharge)}</span></div>` : ""}
    ${t.gstRate > 0 ? `<div style="display:flex;justify-content:space-between;"><span>CGST (${t.gstRate / 2}%) + SGST (${t.gstRate / 2}%)</span><span>${formatInr(t.cgst + t.sgst)}</span></div>` : `<div style="display:flex;justify-content:space-between;"><span>GST</span><span>₹0 (Exempt/Comp)</span></div>`}
    <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:800;margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;color:#065f46;">
      <span>Grand Total</span><span>${formatInr(t.grandTotal)}</span>
    </div>
  `;

  $("rf-btn-fire-kot").disabled = isReadOnly || !ord.items.length;
  $("rf-btn-settle-bill").disabled = isReadOnly || !ord.items.length;
  hide("rf-upi-qr-box");
}

$("rf-pos-search")?.addEventListener("input", renderPos);
$("rf-pos-diet")?.addEventListener("change", renderPos);
$("rf-bill-disc")?.addEventListener("input", renderPosCart);
$("rf-bill-paymode")?.addEventListener("change", (ev) => {
  $("rf-split-box")?.classList.toggle("hidden", ev.target.value !== "SPLIT");
});
$("rf-bill-guest")?.addEventListener("input", (ev) => {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  ord.guestName = ev.target.value;
});
$("rf-bill-phone")?.addEventListener("input", (ev) => {
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  ord.guestPhone = ev.target.value;
});

$("rf-btn-back-floor")?.addEventListener("click", () => switchTab("floor"));

$("rf-btn-clear-cart")?.addEventListener("click", () => {
  if (isReadOnly) return;
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  ord.items = ord.items.filter((i) => Number(i.firedQty || 0) > 0).map((i) => ({ ...i, qty: i.firedQty }));
  saveLocalSnapshot();
  renderPosCart();
});

$("rf-btn-show-upi-qr")?.addEventListener("click", () => {
  const box = $("rf-upi-qr-box");
  if (!box) return;
  if (!settings.upiId) {
    flash("Set your Business UPI ID under ⚙️ Settings & MCA Audit (or FlowVerse 3-Min Setup) first.", "warn");
    return;
  }
  const t = getCurrentPosTotals();
  if (t.grandTotal <= 0) {
    flash("Add dishes to cart first to generate a live UPI payment QR.", "warn");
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

// Fire KOT to Kitchen KDS
$("rf-btn-fire-kot")?.addEventListener("click", async () => {
  if (isReadOnly) return;
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  const newItems = ord.items
    .map((it) => ({ it, delta: Math.max(0, Number(it.qty || 0) - Number(it.firedQty || 0)) }))
    .filter((x) => x.delta > 0);

  if (!newItems.length) {
    flash("All current cart items have already been fired to Kitchen KDS!", "info");
    return;
  }

  // Group KOTs by Kitchen Station
  const byStation = {};
  for (const { it, delta } of newItems) {
    const st = it.station || "Main Kitchen";
    if (!byStation[st]) byStation[st] = [];
    byStation[st].push({ name: it.name, qty: delta, note: it.note || "", station: st });
    it.firedQty = Number(it.qty || 0);
  }

  const { timeStr } = nowIstStrings();
  const firedNos = [];
  for (const [station, items] of Object.entries(byStation)) {
    const kotObj = {
      id: makeId("kot"),
      kotNo: `KOT-${nextMonotonicSeq(kots, "kotNo", 3)}`,
      orderKey: ord.key,
      tableLabel: ord.tableLabel,
      orderType: ord.orderType,
      station,
      source: "POS",
      status: "NEW",
      items,
      timeStr,
      createdAtMs: Date.now()
    };
    kots.unshift(kotObj);
    firedNos.push(kotObj.kotNo);
    await safeCloudSet(["rf_restaurants", restId, "kots", kotObj.id], kotObj);
  }

  saveLocalSnapshot();
  updateBadges();
  renderPosCart();
  flash(`🔥 Fired ${firedNos.join(", ")} to Kitchen KDS!`, "ok");
});

// Settle & Print Thermal GST Bill (with Enterprise Governance Maker-Checker & Period Lock check!)
$("rf-btn-settle-bill")?.addEventListener("click", async () => {
  if (isReadOnly) return;
  const ord = getOrCreateOrder(activeOrderKey, activeOrderType, activeTableLabel);
  if (!ord.items.length) return;

  const t = getCurrentPosTotals();
  const { dateStr, timeStr } = nowIstStrings();
  const gov = bridge?.governance || {};

  // Enterprise Period Lock Guard
  if (gov.periodLockDate && dateStr <= gov.periodLockDate) {
    flash(`🔒 Period Lock Active: Today (${dateStr}) is on or before locked books date (${gov.periodLockDate}).`, "error");
    return;
  }

  // Enterprise Maker-Checker Discount Override Guard
  let approvalReason = "";
  const needsApproval =
    (bridge?.workspaceMode === "ENTERPRISE" || gov.requireMakerChecker === true) &&
    (t.discountPct >= 15 || (Number(gov.approvalThresholdInr || 0) > 0 && t.discountAmt >= Number(gov.approvalThresholdInr)));
  if (needsApproval) {
    const r = window.prompt(
      `Enterprise Governance: Discount of ${t.discountPct}% (${formatInr(t.discountAmt)}) requires Manager Approval Reason:`
    );
    if (!r || !r.trim()) {
      flash("Settlement cancelled — manager approval reason required for high discount.", "warn");
      return;
    }
    approvalReason = r.trim();
  }

  const nextSeq = nextMonotonicSeq(bills, "billNo", 4);
  const billNo = `RF-${dateStr.slice(2, 7).replace("-", "")}-${nextSeq}`;
  const payMode = $("rf-bill-paymode")?.value || "UPI";
  const splitNote = payMode === "SPLIT" ? ($("rf-bill-split-note")?.value || "").trim() : "";

  const billObj = {
    id: makeId("bill"),
    billNo,
    dateStr,
    timeStr,
    createdAtMs: Date.now(),
    orderKey: ord.key,
    orderType: ord.orderType,
    tableLabel: ord.tableLabel,
    customerName: ($("rf-bill-guest")?.value || "").trim(),
    customerPhone: ($("rf-bill-phone")?.value || "").trim(),
    items: ord.items.map((i) => ({ name: i.name, price: Number(i.price || 0), qty: Number(i.qty || 1), note: i.note || "" })),
    ...t,
    paymentMode: payMode,
    splitNote,
    approvalReason,
    status: "SETTLED",
    cashierEmail: bridge?.email || ""
  };

  bills.unshift(billObj);
  delete runningOrders[ord.key];
  saveLocalSnapshot();

  await safeCloudSet(["rf_restaurants", restId, "bills", billObj.id], billObj);
  await writeRestaurantAudit(
    "GST_BILL_SETTLED",
    billNo,
    `${billObj.tableLabel} (${billObj.orderType}) = ${formatInr(billObj.grandTotal)} via ${payMode}${approvalReason ? ` | Approval: ${approvalReason}` : ""}`
  );

  printThermalGstBill(billObj, settings, settings.paperWidth || "80mm");
  $("rf-bill-disc").value = "0";
  if ($("rf-bill-split-note")) $("rf-bill-split-note").value = "";
  flash(`✔ Bill ${billNo} settled (${formatInr(billObj.grandTotal)}) & sent to ${settings.paperWidth} thermal print!`, "ok");
  switchTab("floor");
});

// ===== TAB 3: LIVE KITCHEN DISPLAY SYSTEM (KDS) WITH REAL-TIME TIMERS =====
function renderKds() {
  updateBadges();
  const grid = $("rf-kds-grid");
  if (!grid) return;

  const stFilter = $("rf-kds-station")?.value || "ALL";
  const statusMode = $("rf-kds-status")?.value || "ACTIVE";

  const list = kots.filter((k) => {
    if (stFilter !== "ALL" && (k.station || "Main Kitchen") !== stFilter) return false;
    if (statusMode === "ACTIVE") return k.status !== "SERVED";
    return k.status === "SERVED";
  });

  if (!list.length) {
    grid.innerHTML = `<div class="rf-panel" style="grid-column:1/-1;margin:0;text-align:center;">
      <p class="small-muted">${statusMode === "ACTIVE" ? "No active KOTs in kitchen right now. Fire a KOT from POS or accept a Table QR order." : "No served KOTs yet today."}</p>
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
      if (!isReadOnly) {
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

  grid.querySelectorAll("[data-kot-next]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.getAttribute("data-kot-next");
      const nextSt = b.getAttribute("data-next");
      const k = kots.find((x) => x.id === id);
      if (!k) return;
      k.status = nextSt;
      if (nextSt === "SERVED") k.servedAtMs = Date.now();
      saveLocalSnapshot();
      await safeCloudSet(["rf_restaurants", restId, "kots", id], { status: nextSt, servedAtMs: k.servedAtMs || null });
      renderKds();
    });
  });

  grid.querySelectorAll("[data-kot-print]").forEach((b) => {
    b.addEventListener("click", () => {
      const k = kots.find((x) => x.id === b.getAttribute("data-kot-print"));
      if (k) printThermalKot(k, settings, settings.paperWidth || "80mm");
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

// ===== TAB 4: MENU MANAGER & TABLE QR STUDIO =====
function renderMenuAndQrStudio() {
  const listEl = $("rf-menu-manage-list");
  if (!menuItems.length) {
    listEl.innerHTML = '<p class="small-muted">No dishes added yet. Tap ⚡ Seed 12 Indian Starter Dishes above for instant setup!</p>';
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
              <button type="button" class="btn btn-outline btn-sm" data-dish-toggle="${escapeHtml(m.id)}" ${isReadOnly ? "disabled" : ""}>${avail ? "Mark 86" : "Back In Stock"}</button>
              <button type="button" class="btn btn-outline btn-sm" data-dish-edit="${escapeHtml(m.id)}" ${isReadOnly ? "disabled" : ""}>Edit</button>
              <button type="button" class="btn btn-outline btn-sm" data-dish-del="${escapeHtml(m.id)}" ${isReadOnly ? "disabled" : ""}>✕</button>
            </div>
          </div>`;
      })
      .join("");

    listEl.querySelectorAll("[data-dish-toggle]").forEach((b) => {
      b.addEventListener("click", async () => {
        const m = menuItems.find((x) => x.id === b.getAttribute("data-dish-toggle"));
        if (!m) return;
        m.available = m.available === false;
        saveLocalSnapshot();
        await safeCloudSet(["rf_restaurants", restId, "public_menu", m.id], { available: m.available });
        renderMenuAndQrStudio();
      });
    });

    listEl.querySelectorAll("[data-dish-edit]").forEach((b) => {
      b.addEventListener("click", () => {
        const m = menuItems.find((x) => x.id === b.getAttribute("data-dish-edit"));
        if (!m) return;
        $("rf-dish-id").value = m.id;
        $("rf-dish-name").value = m.name || "";
        $("rf-dish-cat").value = m.category || "";
        $("rf-dish-price").value = Number(m.price || 0);
        $("rf-dish-diet").value = m.diet || "VEG";
        $("rf-dish-station").value = m.station || "Main Kitchen";
        $("rf-dish-desc").value = m.desc || "";
        show("rf-btn-cancel-dish");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    listEl.querySelectorAll("[data-dish-del]").forEach((b) => {
      b.addEventListener("click", async () => {
        const id = b.getAttribute("data-dish-del");
        const m = menuItems.find((x) => x.id === id);
        if (!m || !window.confirm(`Delete "${m.name}" from menu?`)) return;
        menuItems = menuItems.filter((x) => x.id !== id);
        saveLocalSnapshot();
        await safeCloudDelete(["rf_restaurants", restId, "public_menu", id]);
        renderMenuAndQrStudio();
      });
    });
  }

  // Table QR Studio Grid
  const qrGrid = $("rf-qr-studio-grid");
  qrGrid.innerHTML = tables
    .map((t) => {
      const url = buildTableQrUrl(t.code);
      return `
        <div class="qr-mini-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong>Table ${escapeHtml(t.code)}</strong>
            <span class="small-muted">${Number(t.seats || 4)} Seats</span>
          </div>
          <div style="display:flex;justify-content:center;margin:6px 0;">${generateQrSvg(url, 138)}</div>
          <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
            <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Test Menu ↗</a>
            <button type="button" class="btn btn-outline btn-sm" data-tbl-del="${escapeHtml(t.id)}" ${isReadOnly ? "disabled" : ""}>✕</button>
          </div>
        </div>`;
    })
    .join("");

  qrGrid.querySelectorAll("[data-tbl-del]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = b.getAttribute("data-tbl-del");
      if (!window.confirm(`Remove table ${id}?`)) return;
      tables = tables.filter((x) => x.id !== id);
      saveLocalSnapshot();
      await safeCloudDelete(["rf_restaurants", restId, "tables", id]);
      renderMenuAndQrStudio();
    });
  });
}

$("rf-btn-cancel-dish")?.addEventListener("click", () => {
  $("rf-form-dish")?.reset();
  $("rf-dish-id").value = "";
  hide("rf-btn-cancel-dish");
});

$("rf-form-dish")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isReadOnly) return;
  const editId = $("rf-dish-id").value.trim();
  const id = editId || makeId("dish");
  const payload = {
    id,
    name: $("rf-dish-name").value.trim(),
    category: $("rf-dish-cat").value.trim() || "General",
    price: Math.max(1, Number($("rf-dish-price").value || 0)),
    diet: $("rf-dish-diet").value,
    station: $("rf-dish-station").value,
    desc: $("rf-dish-desc").value.trim(),
    available: true
  };
  const idx = menuItems.findIndex((x) => x.id === id);
  if (idx >= 0) menuItems[idx] = { ...menuItems[idx], ...payload };
  else menuItems.push(payload);
  menuItems.sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));
  saveLocalSnapshot();
  await safeCloudSet(["rf_restaurants", restId, "public_menu", id], payload);
  $("rf-form-dish").reset();
  $("rf-dish-id").value = "";
  hide("rf-btn-cancel-dish");
  flash(`Saved "${payload.name}" — live on POS & Table QR menus!`, "ok");
  renderMenuAndQrStudio();
});

$("rf-btn-seed-menu")?.addEventListener("click", async () => {
  if (isReadOnly) return;
  let added = 0;
  for (const item of STARTER_MENU) {
    if (menuItems.some((m) => m.name.toLowerCase() === item.name.toLowerCase())) continue;
    const id = makeId("dish");
    const docData = { id, ...item, available: true };
    menuItems.push(docData);
    await safeCloudSet(["rf_restaurants", restId, "public_menu", id], docData);
    added += 1;
  }
  await syncPublicProfileAndMenu();
  saveLocalSnapshot();
  flash(`⚡ Added ${added} Indian restaurant starter dishes to POS & Table QR menu!`, "ok");
  renderMenuAndQrStudio();
});

$("rf-btn-import-hub")?.addEventListener("click", async () => {
  if (isReadOnly) return;
  const hubMasters = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { items: [] };
  const hubItems = Array.isArray(hubMasters.items) ? hubMasters.items : [];
  if (!hubItems.length) {
    flash("No items found in FlowVerse Shared Hub Masters yet. Add items under FlowVerse Home -> 📚 Shared Masters first.", "warn");
    return;
  }
  let imported = 0;
  for (const hi of hubItems) {
    if (menuItems.some((m) => m.name.toLowerCase() === String(hi.name || "").toLowerCase())) continue;
    const id = makeId("dish");
    const docData = {
      id,
      name: hi.name,
      category: "Hub Imported",
      price: Math.max(1, Number(hi.saleRateInr || 100)),
      diet: "VEG",
      station: "Main Kitchen",
      desc: hi.hsn ? `HSN ${hi.hsn}` : "",
      available: true
    };
    menuItems.push(docData);
    await safeCloudSet(["rf_restaurants", restId, "public_menu", id], docData);
    imported += 1;
  }
  saveLocalSnapshot();
  flash(`📚 Imported ${imported} new item(s) from FlowVerse Shared Hub Masters!`, "ok");
  renderMenuAndQrStudio();
});

$("rf-form-table")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isReadOnly) return;
  const code = $("rf-tbl-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) return;
  const tbl = {
    id: code,
    code,
    seats: Math.max(1, Number($("rf-tbl-seats").value || 4)),
    zone: $("rf-tbl-zone").value.trim() || "Main Hall"
  };
  const idx = tables.findIndex((t) => t.id === code);
  if (idx >= 0) tables[idx] = tbl;
  else tables.push(tbl);
  tables.sort((a, b) => a.code.localeCompare(b.code));
  saveLocalSnapshot();
  await safeCloudSet(["rf_restaurants", restId, "tables", code], tbl);
  $("rf-form-table").reset();
  flash(`Added Table ${code} with live scannable QR code!`, "ok");
  renderMenuAndQrStudio();
});

$("rf-btn-print-qrs")?.addEventListener("click", () => {
  if (!tables.length) {
    flash("Add at least one table first.", "warn");
    return;
  }
  printTableQrTentCards(tables, settings, buildTableQrUrl);
});

$("rf-btn-rotate-token")?.addEventListener("click", async () => {
  if (isReadOnly) return;
  if (!window.confirm("Rotate Table QR security token? Old printed QR tent cards will stop accepting orders until reprinted.")) return;
  settings.qrToken = generateQrToken();
  await syncPublicProfileAndMenu();
  await writeRestaurantAudit("QR_TOKEN_ROTATED", restId, "Rotated Table QR security token");
  renderMenuAndQrStudio();
  flash("🔄 Table QR security token rotated & synced! Reprint Table QR Tent Cards.", "ok");
});

// ===== TAB 5: DAY-CLOSE, SALES REGISTER & GSTR-1 =====
function renderReports() {
  const { dateStr } = nowIstStrings();
  const activeBills = bills.filter((b) => b.status !== "VOIDED");
  const todayBills = activeBills.filter((b) => b.dateStr === dateStr);
  const todayNet = todayBills.reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const todayGst = todayBills.reduce((s, b) => s + Number(b.cgst || 0) + Number(b.sgst || 0), 0);
  const upiTotal = todayBills.filter((b) => b.paymentMode === "UPI").reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const cashTotal = todayBills.filter((b) => b.paymentMode === "CASH").reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const avgBill = todayBills.length ? Math.round(todayNet / todayBills.length) : 0;

  $("rf-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(todayNet)}</strong><span>Today's Gross Sales</span></div>
    <div class="kpi-box"><strong>${todayBills.length}</strong><span>Bills Today</span></div>
    <div class="kpi-box"><strong>${formatInr(todayGst)}</strong><span>Today GST (CGST+SGST)</span></div>
    <div class="kpi-box"><strong>${formatInr(upiTotal)}</strong><span>UPI Collection</span></div>
    <div class="kpi-box"><strong>${formatInr(cashTotal)}</strong><span>Cash Collection</span></div>
    <div class="kpi-box"><strong>${formatInr(avgBill)}</strong><span>Avg Bill Value</span></div>
  `;

  const listEl = $("rf-bills-list");
  if (!bills.length) {
    listEl.innerHTML = '<p class="small-muted">No settled GST bills yet. Settle an order in Rapid POS to see it here.</p>';
    return;
  }

  listEl.innerHTML = bills
    .slice(0, 60)
    .map((b) => {
      const voided = b.status === "VOIDED";
      return `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(b.billNo)} · ${escapeHtml(b.tableLabel)}</strong>
            <span class="badge ${voided ? "b-err" : "b-ok"}" style="margin-left:6px;">${escapeHtml(b.status || "SETTLED")}</span>
            <div class="small-muted" style="margin-top:3px;">
              ${escapeHtml(b.dateStr)} ${escapeHtml(b.timeStr || "")} · ${escapeHtml(b.orderType)} · Paid: <strong>${escapeHtml(b.paymentMode)}</strong> · GST: ${formatInr(Number(b.cgst || 0) + Number(b.sgst || 0))} · <strong>Total: ${formatInr(b.grandTotal)}</strong>
              ${b.voidReason ? ` · Void Reason: ${escapeHtml(b.voidReason)}` : ""}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-bill-print58="${escapeHtml(b.id)}">🖨️ 58mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bill-print80="${escapeHtml(b.id)}">🖨️ 80mm</button>
            <button type="button" class="btn btn-outline btn-sm" data-bill-wa="${escapeHtml(b.id)}">💬 WA</button>
            ${!voided && !isReadOnly ? `<button type="button" class="btn btn-danger btn-sm" data-bill-void="${escapeHtml(b.id)}">Void</button>` : ""}
          </div>
        </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-bill-print58]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-print58"));
      if (b) printThermalGstBill(b, settings, "58mm");
    });
  });
  listEl.querySelectorAll("[data-bill-print80]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-print80"));
      if (b) printThermalGstBill(b, settings, "80mm");
    });
  });
  listEl.querySelectorAll("[data-bill-wa]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-wa"));
      if (!b) return;
      const msg = buildWhatsappBillText(b, settings);
      try { await navigator.clipboard.writeText(msg); } catch {}
      const digits = String(b.customerPhone || "").replace(/\D/g, "");
      if (digits.length >= 10) {
        window.open(`https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
      }
      flash(`WhatsApp bill ${b.billNo} copied!`, "ok");
    });
  });
  listEl.querySelectorAll("[data-bill-void]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const b = bills.find((x) => x.id === btn.getAttribute("data-bill-void"));
      if (!b) return;
      const reason = window.prompt(`Enter mandatory reason to VOID GST Bill ${b.billNo} (logged to MCA Audit Trail):`);
      if (!reason || !reason.trim()) return;
      b.status = "VOIDED";
      b.voidReason = reason.trim();
      saveLocalSnapshot();
      await safeCloudSet(["rf_restaurants", restId, "bills", b.id], { status: "VOIDED", voidReason: b.voidReason });
      await writeRestaurantAudit("GST_BILL_VOIDED", b.billNo, `Voided bill ${b.billNo} (${formatInr(b.grandTotal)}) — Reason: ${b.voidReason}`);
      flash(`Bill ${b.billNo} voided & logged in immutable MCA audit trail.`, "warn");
      renderReports();
    });
  });
}

$("rf-btn-wa-dayclose")?.addEventListener("click", async () => {
  const { dateStr } = nowIstStrings();
  const tb = bills.filter((b) => b.status !== "VOIDED" && b.dateStr === dateStr);
  const net = tb.reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const gst = tb.reduce((s, b) => s + Number(b.cgst || 0) + Number(b.sgst || 0), 0);
  const cash = tb.filter((b) => b.paymentMode === "CASH").reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const upi = tb.filter((b) => b.paymentMode === "UPI").reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const card = tb.filter((b) => b.paymentMode === "CARD").reduce((s, b) => s + Number(b.grandTotal || 0), 0);
  const txt = [
    `*${settings.name} — Day-Close Summary (${dateStr})*`,
    `Total Bills: *${tb.length}* | Gross Sales: *${formatInr(net)}*`,
    `GST Collected: ${formatInr(gst)}`,
    `Cash: ${formatInr(cash)} | UPI: ${formatInr(upi)} | Card: ${formatInr(card)}`,
    `Generated via FlowVerse RestaurantFlow v${FLOWVERSE_VERSION}`
  ].join("\n");
  try {
    await navigator.clipboard.writeText(txt);
    flash("Day-Close WhatsApp summary copied! Paste to Owner WhatsApp.", "ok");
  } catch {
    flash(txt, "info");
  }
});

$("rf-btn-gstr1-csv")?.addEventListener("click", () => {
  const cols = ["BillNo", "Date", "OrderType", "Table", "Customer", "TaxableINR", "GSTRatePct", "CGST_INR", "SGST_INR", "GrandTotalINR", "PaymentMode", "Status"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    cols.join(","),
    ...bills.map((b) =>
      [b.billNo, b.dateStr, b.orderType, b.tableLabel, b.customerName || "Walk-in", b.taxable || 0, b.gstRate || 0, b.cgst || 0, b.sgst || 0, b.grandTotal || 0, b.paymentMode || "", b.status || "SETTLED"]
        .map(esc)
        .join(",")
    )
  ];
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `restaurantflow-gstr1-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  flash(`Exported RestaurantFlow GSTR-1 CSV (${bills.length} bill(s)).`, "ok");
});

$("rf-btn-json-backup")?.addEventListener("click", () => {
  if (typeof bridge?.downloadLocalBackup === "function") {
    bridge.downloadLocalBackup();
    flash("Downloaded RestaurantFlow Local Safety Backup (JSON)!", "ok");
  }
});

// ===== TAB 6: SETTINGS & IMMUTABLE MCA AUDIT LOG =====
function renderSettingsAndAudit() {
  $("rset-name").value = settings.name || "";
  $("rset-fssai").value = settings.fssai || "";
  $("rset-gstin").value = settings.gstin || "";
  $("rset-gst-rate").value = String(settings.gstRate ?? 5);
  $("rset-paper").value = settings.paperWidth || "80mm";
  $("rset-pack").value = Number(settings.packagingCharge || 0);
  $("rset-upi").value = settings.upiId || "";
  $("rset-qr-enabled").value = settings.qrOrderingEnabled !== false ? "true" : "false";
  $("rset-address").value = settings.address || "";
  $("rset-phone").value = settings.phone || "";
  $("rset-footer").value = settings.footer || "";

  $("rf-form-settings")?.querySelectorAll("input, select, button").forEach((el) => {
    el.disabled = isReadOnly;
  });

  const audEl = $("rf-audit-list");
  if (!auditLogs.length) {
    audEl.innerHTML = '<p class="small-muted">No immutable restaurant audit entries recorded yet.</p>';
  } else {
    audEl.innerHTML = auditLogs
      .slice(0, 50)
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
}

$("rf-form-settings")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isReadOnly) return;
  settings = {
    ...settings,
    name: $("rset-name").value.trim() || "My Restaurant",
    fssai: $("rset-fssai").value.trim(),
    gstin: $("rset-gstin").value.trim().toUpperCase(),
    gstRate: Number($("rset-gst-rate").value || 0),
    paperWidth: $("rset-paper").value || "80mm",
    packagingCharge: Math.max(0, Number($("rset-pack").value || 0)),
    upiId: $("rset-upi").value.trim(),
    qrOrderingEnabled: $("rset-qr-enabled").value === "true",
    address: $("rset-address").value.trim(),
    phone: $("rset-phone").value.trim(),
    footer: $("rset-footer").value.trim()
  };
  $("rf-brand-name").textContent = settings.name;
  saveLocalSnapshot();
  await syncPublicProfileAndMenu();
  await writeRestaurantAudit("SETTINGS_UPDATED", restId, `GST=${settings.gstRate}%, Paper=${settings.paperWidth}, QR=${settings.qrOrderingEnabled}`);
  flash("✔ Restaurant settings & public Table QR profile synced!", "ok");
  renderSettingsAndAudit();
});

// Topbar utilities
$("rf-btn-lang")?.addEventListener("click", () => {
  lang = lang === "hi" ? "en" : "hi";
  try { localStorage.setItem(LANG_KEY, lang); } catch {}
  if (activeTab === "floor") renderFloor();
  flash(lang === "hi" ? "भाषा Hinglish में बदली गई।" : "Switched to English.", "info");
});

$("rf-btn-sync-now")?.addEventListener("click", async () => {
  await flushSyncQueue();
  await loadCloudData();
  switchTab(activeTab);
  flash("Synced latest orders, KOTs, Table QRs & bills!", "ok");
});

// ===== BOOT FROM FLOWVERSE BRIDGE (ZERO SECOND LOGIN) =====
async function bootFromBridge(br) {
  if (!br || restId) return;
  bridge = br;
  restId = br.workspaceUid || br.uid;
  isReadOnly = Boolean(br.isReadOnly);

  // Pre-seed settings from FlowVerse Hub 3-Minute Setup before cloud hydration
  const bs = br.businessSetup || {};
  settings.name = br.companyName || settings.name;
  if (bs.gstin) settings.gstin = bs.gstin;
  if (bs.upiId) settings.upiId = bs.upiId;
  if (bs.city || bs.state) settings.address = [bs.city, bs.state].filter(Boolean).join(", ");
  if (bs.invoiceFooter) settings.footer = bs.invoiceFooter;

  loadLocalSnapshot(restId);

  $("rf-brand-name").textContent = settings.name;
  $("rf-mode-pill").textContent = br.workspaceMode || "SIMPLE";
  if (isReadOnly) {
    show("rf-ro-banner");
    ["rf-btn-seed-menu", "rf-btn-import-hub", "rf-btn-rotate-token", "rf-btn-clear-cart"].forEach((id) => {
      if ($(id)) $(id).disabled = true;
    });
    ["rf-form-dish", "rf-form-table"].forEach((fid) => {
      $(fid)?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    });
  }

  hide("rf-loading");
  show("rf-app");
  updateSyncPill();

  await flushSyncQueue();
  await loadCloudData();
  $("rf-brand-name").textContent = settings.name;
  updateBadges();
  renderFloor();
  startKdsTimerLoop();

  if (qrPollHandle) clearInterval(qrPollHandle);
  qrPollHandle = setInterval(pollQrInboxOnly, 20000);
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}
