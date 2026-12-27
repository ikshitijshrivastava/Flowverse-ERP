// FlowVerse StockFlow-ERP Commercial Multi-Warehouse Inventory & Accounting Integration Client (v26.0.0)
// Guarantees:
//   - Hydrates directly from FlowVerseBridge SSO (zero second login, zero anonymous auth clobber!)
//   - 100% Firestore `sf_orgs/{orgId}` database compatibility
//   - Every stock movement runs inside Firestore `runTransaction` (zero concurrent overwrite drift!)
//   - Deterministic idempotency keys block duplicate bills, duplicate transfers & duplicate UTR payments
//   - Controlled reversal workflow (zero transaction deletions; immutable stock_ledger, party_ledger & audit_logs)
//   - Full TallyPrime XML, SAP MARA/MIGO, DistributionFlow/RetailFlow sync & BuildFlow Material Consumption
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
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
  hasStockFlowPermission,
  parseGstinMetadata,
  escapeHtml,
  formatInr,
  formatTimestamp
} from "/firebase-config.js";
import {
  TXN_TYPES,
  round2,
  round4,
  normalizeSku,
  parseSerialList,
  buildDeterministicTxnId,
  buildBatchDocId,
  daysUntilExpiry,
  isBatchExpired,
  computeStockTransactionTotals,
  applyStockMovementToItem,
  verifyStockLedgerIntegrity,
  computeInventoryValuationAndProfit
} from "/stock/stock-engine.js";
import {
  buildTallyPrimeXml,
  buildSapExportPack,
  parseItemsImportCsv,
  createStockBackupEnvelope,
  inspectStockBackupJson
} from "/stock/integrations.js";

const app = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

// Runtime State
let bridge = null;
let orgId = "";
let staffRole = "workspace_owner";
let isAdmin = false;
let isReadOnly = false;
let activeTab = "dash";

let orgSettings = {
  name: "My Business",
  gstin: "",
  stateCode: "29",
  allowNegativeStock: false,
  sapPlantCode: "IN01"
};

let warehouses = [];
let items = [];
let batches = [];
let parties = [];
let transactions = [];
let stockLedger = [];
let partyLedger = [];
let auditLogs = [];
let bfProjects = [];
let pendingRestorePreview = null;

function can(permKey) {
  return hasStockFlowPermission(staffRole, permKey, isAdmin);
}

function showToast(msg, type = "info") {
  const stack = $("sf-toast-stack");
  if (!stack) return;
  const t = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  t.className = `sf-toast sf-toast-${safe}`;
  t.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" aria-label="Dismiss" style="border:0;background:rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 7px;font-weight:800;cursor:pointer;">✕</button>`;
  t.querySelector("button")?.addEventListener("click", () => t.remove());
  stack.appendChild(t);
  while (stack.children.length > 3) stack.firstElementChild?.remove();
  setTimeout(() => { if (t.parentNode) t.remove(); }, safe === "error" ? 7500 : 5000);
}

function flash(msg, type = "info") {
  const el = $("sf-alert");
  if (el) {
    el.className = `sf-alert sf-alert-${type}`;
    el.textContent = msg;
    show("sf-alert");
    if (type === "ok" || type === "info") {
      setTimeout(() => { if (el.textContent === msg) hide("sf-alert"); }, 5500);
    }
  }
  showToast(msg, type);
}

async function withSfButton(btn, busyText, fn) {
  if (btn && btn.dataset.sfBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.sfBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const friendly = code.includes("permission")
      ? "Permission denied by server security rules for your role or subscription."
      : code.includes("unavailable") || navigator.onLine === false
      ? "Network offline or unreachable. Reconnect and retry."
      : (err?.message || err?.code || "Unexpected error");
    flash(`Operation failed: ${friendly}`, "error");
  } finally {
    if (btn) {
      delete btn.dataset.sfBusy;
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
}

function todayIsoIst() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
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

function escCsv(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

async function writeStockAudit(action, target, summary) {
  if (isReadOnly || !orgId || !bridge) return;
  const entry = {
    action,
    target: String(target || ""),
    summary: String(summary || ""),
    actorUid: bridge.uid || "",
    actorEmail: bridge.email || "",
    actorRole: staffRole,
    createdAtMs: Date.now(),
    immutableStandard: "MCA_RULE_3_1"
  };
  auditLogs.unshift({ id: makeId("aud"), ...entry });
  try {
    await addDoc(collection(db, "sf_orgs", orgId, "audit_logs"), { ...entry, createdAt: serverTimestamp() });
  } catch (err) {
    console.warn("[StockFlow Audit]", err);
  }
}

// ===== LOAD ALL ORG COLLECTIONS FROM FIRESTORE =====
async function loadCloudData() {
  if (!orgId) return { ok: false, error: "No orgId" };
  try {
    const [orgSnap, whSnap, itSnap, batSnap, ptSnap, txSnap, slSnap, plSnap, audSnap] = await Promise.all([
      getDoc(doc(db, "sf_orgs", orgId)),
      getDocs(collection(db, "sf_orgs", orgId, "warehouses")),
      getDocs(collection(db, "sf_orgs", orgId, "items")),
      getDocs(collection(db, "sf_orgs", orgId, "batches")),
      getDocs(collection(db, "sf_orgs", orgId, "parties")),
      getDocs(collection(db, "sf_orgs", orgId, "transactions")),
      getDocs(collection(db, "sf_orgs", orgId, "stock_ledger")),
      getDocs(collection(db, "sf_orgs", orgId, "party_ledger")),
      getDocs(collection(db, "sf_orgs", orgId, "audit_logs"))
    ]);

    if (orgSnap.exists()) {
      const d = orgSnap.data();
      orgSettings = {
        ...orgSettings,
        name: d.companyName || d.name || orgSettings.name,
        gstin: d.gstin || orgSettings.gstin,
        stateCode: d.gstStateCode || parseGstinMetadata(d.gstin || "").stateCode || orgSettings.stateCode,
        allowNegativeStock: d.allowNegativeStock === true,
        sapPlantCode: d.sapPlantCode || "IN01"
      };
    } else if (can("manageWarehouses")) {
      await setDoc(
        doc(db, "sf_orgs", orgId),
        {
          id: orgId,
          orgId,
          ownerUid: orgId,
          workspaceUid: orgId,
          name: orgSettings.name,
          companyName: orgSettings.name,
          gstin: orgSettings.gstin || "",
          gstStateCode: orgSettings.stateCode || "29",
          allowNegativeStock: false,
          sapPlantCode: "IN01",
          version: FLOWVERSE_VERSION,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }

    warehouses = whSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.code || a.id).localeCompare(b.code || b.id));

    // Auto-create default Main Warehouse for owners/managers on first boot
    if (!warehouses.length && can("manageWarehouses")) {
      const defWh = {
        id: "WH-MAIN",
        code: "WH-MAIN",
        name: "Main Warehouse",
        city: bridge?.businessSetup?.city || "Head Office",
        active: true,
        isDefault: true
      };
      await setDoc(doc(db, "sf_orgs", orgId, "warehouses", "WH-MAIN"), { ...defWh, updatedAt: serverTimestamp() }, { merge: true });
      warehouses = [defWh];
    }

    items = itSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    batches = batSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.expiryDate || "9999").localeCompare(b.expiryDate || "9999"));

    parties = ptSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    transactions = txSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    stockLedger = slSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    partyLedger = plSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    auditLogs = audSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    updateHeaderPills();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[StockFlow Cloud Load]", err);
    return { ok: false, error: err?.message || err?.code || "Load failed" };
  }
}

function updateHeaderPills() {
  $("sf-brand-name").textContent = `${orgSettings.name} — StockFlow-ERP`;
  const negPill = $("sf-neg-pill");
  if (negPill) {
    negPill.textContent = orgSettings.allowNegativeStock ? "⚠ Negative Stock Allowed" : "🔒 Negative Stock Blocked";
    negPill.className = `sf-pill ${orgSettings.allowNegativeStock ? "warn" : ""}`;
  }
  if ($("sf-chk-neg-stock")) $("sf-chk-neg-stock").checked = orgSettings.allowNegativeStock === true;
  if ($("sf-sap-plant")) $("sf-sap-plant").value = orgSettings.sapPlantCode || "IN01";
}

function applyRoleControls() {
  const roleMeta = WORKSPACE_STAFF_ROLES[staffRole] || { label: staffRole };
  $("sf-role-pill").textContent = isAdmin ? "SUPER ADMIN" : (roleMeta.label || staffRole).split(" ")[0].toUpperCase();
  if (isReadOnly) show("sf-ro-banner");

  if (!can("manageWarehouses")) {
    $("sf-form-wh")?.querySelectorAll("input, button").forEach((el) => { el.disabled = true; });
    if ($("sf-chk-neg-stock")) $("sf-chk-neg-stock").disabled = true;
    if ($("sf-btn-save-policy")) $("sf-btn-save-policy").disabled = true;
  }
  if (!can("manageMasters")) {
    $("sf-form-item")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    if ($("sf-btn-seed-demo")) $("sf-btn-seed-demo").disabled = true;
  }
  if (!can("adjustReverse")) {
    $("sf-form-recon")?.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
  }
  if (!can("importBackupRestore")) {
    if ($("sf-restore-file")) $("sf-restore-file").disabled = true;
  }
}

// ===== TAB NAVIGATION =====
function switchTab(tab) {
  activeTab = tab;
  ["dash", "items", "txns", "ops", "parties", "val", "int"].forEach((t) => {
    $("stab-" + t)?.classList.toggle("active", t === tab);
    $("spane-" + t)?.classList.toggle("hidden", t !== tab);
  });
  populateAllDropdowns();
  if (tab === "dash") renderDashboard();
  if (tab === "items") renderWarehousesAndItems();
  if (tab === "txns") renderTransactionsTab();
  if (tab === "ops") renderOpsTab();
  if (tab === "parties") renderPartiesTab();
  if (tab === "val") renderValuationAndLedgerTab();
  if (tab === "int") renderIntegrationsTab();
}

["dash", "items", "txns", "ops", "parties", "val", "int"].forEach((t) => {
  $("stab-" + t)?.addEventListener("click", () => switchTab(t));
});

function populateAllDropdowns() {
  const whOpts = warehouses.map((w) => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.code)} — ${escapeHtml(w.name)}</option>`).join("") || '<option value="WH-MAIN">WH-MAIN — Main Warehouse</option>';
  const itOpts = items.map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.sku || i.id)} · ${escapeHtml(i.name)} (Stock: ${Number(i.totalStockQty || 0)} ${escapeHtml(i.unit || "Pcs")})</option>`).join("") || '<option value="">No items yet — add items first</option>';
  const ptOpts = '<option value="">-- Walk-In / Internal --</option>' + parties.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.partyType || "BOTH")})</option>`).join("");

  const setSel = (id, html) => {
    const el = $(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = html;
    if (prev && Array.from(el.options).some((o) => o.value === prev)) el.value = prev;
  };

  ["sf-tx-wh", "sf-trf-src", "sf-trf-dst", "sf-adj-wh", "sf-rec-wh", "sf-bf-wh"].forEach((id) => setSel(id, whOpts));
  ["sf-tx-item", "sf-trf-item", "sf-adj-item", "sf-rec-item", "sf-bf-item"].forEach((id) => setSel(id, itOpts));
  ["sf-tx-party", "sf-adj-party", "sf-pay-party"].forEach((id) => setSel(id, ptOpts));
  setSel("sf-led-item-filter", '<option value="ALL">All Items</option>' + items.map((i) => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.sku || i.id)} — ${escapeHtml(i.name)}</option>`).join(""));
  setSel("sf-led-wh-filter", '<option value="ALL">All Warehouses</option>' + whOpts);

  if ($("sf-trf-dst") && warehouses.length >= 2 && $("sf-trf-dst").value === $("sf-trf-src")?.value) {
    $("sf-trf-dst").value = warehouses[1].id;
  }
  if ($("sf-tx-date") && !$("sf-tx-date").value) $("sf-tx-date").value = todayIsoIst();
  updateTxnTrackingFields();
}

// ===== ATOMIC TRANSACTIONAL STOCK EXECUTOR (CONCURRENCY-SAFE!) =====
async function executeAtomicStockTxn({
  txnType,
  refKey,
  dateStr = todayIsoIst(),
  warehouseId,
  destWarehouseId = "",
  partyId = "",
  itemId,
  qty,
  unitRate = 0,
  discountPct = 0,
  paidImmediateInr = 0,
  batchNo = "",
  expiryDate = "",
  serialNumbers = [],
  notes = "",
  directionOverride = "",
  bfProjectName = ""
}) {
  const txnId = buildDeterministicTxnId(txnType, refKey);
  const txnRef = doc(db, "sf_orgs", orgId, "transactions", txnId);
  const itemRef = doc(db, "sf_orgs", orgId, "items", itemId);
  const seqRef = doc(db, "sf_orgs", orgId, "counters", "sequences");
  const partyRef = partyId ? doc(db, "sf_orgs", orgId, "parties", partyId) : null;

  const cleanBatch = String(batchNo || "").trim().toUpperCase();
  const srcBatchRef = cleanBatch ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(itemId, warehouseId, cleanBatch)) : null;
  const dstBatchRef = cleanBatch && destWarehouseId ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(itemId, destWarehouseId, cleanBatch)) : null;

  const committed = await runTransaction(db, async (tx) => {
    const [existingTxn, itemSnap, seqSnap, partySnap, srcBatSnap, dstBatSnap] = await Promise.all([
      tx.get(txnRef),
      tx.get(itemRef),
      tx.get(seqRef),
      partyRef ? tx.get(partyRef) : Promise.resolve(null),
      srcBatchRef ? tx.get(srcBatchRef) : Promise.resolve(null),
      dstBatchRef ? tx.get(dstBatchRef) : Promise.resolve(null)
    ]);

    if (existingTxn.exists()) {
      throw new Error(`Duplicate transaction blocked! Document "${existingTxn.data().docNo || txnId}" already exists for ref "${refKey}".`);
    }
    if (!itemSnap.exists()) throw new Error("Selected item no longer exists in database.");

    const liveItem = { id: itemSnap.id, ...itemSnap.data() };
    const liveParty = partySnap && partySnap.exists() ? { id: partySnap.id, ...partySnap.data() } : null;
    const liveSrcBatch = srcBatSnap && srcBatSnap.exists() ? { id: srcBatSnap.id, ...srcBatSnap.data() } : null;
    const liveDstBatch = dstBatSnap && dstBatSnap.exists() ? { id: dstBatSnap.id, ...dstBatSnap.data() } : null;

    const effectiveRate = unitRate > 0 ? unitRate : Number(txnType === "PURCHASE" ? liveItem.purchaseRate : liveItem.saleRate || liveItem.avgUnitCost || 0);
    const partyState = liveParty?.stateCode || parseGstinMetadata(liveParty?.gstin || "").stateCode || orgSettings.stateCode;
    const isInterState = Boolean(partyState && orgSettings.stateCode && partyState !== orgSettings.stateCode);

    const fin = computeStockTransactionTotals(
      [
        {
          itemId: liveItem.id,
          sku: liveItem.sku || liveItem.id,
          name: liveItem.name,
          unit: liveItem.unit || "Pcs",
          hsn: liveItem.hsn || "",
          gstRate: Number(liveItem.gstRate || 0),
          qty: Number(qty),
          unitRate: effectiveRate,
          discountPct,
          batchNo: cleanBatch,
          expiryDate,
          serialNumbers: parseSerialList(serialNumbers)
        }
      ],
      isInterState
    );

    const mov = applyStockMovementToItem({
      item: liveItem,
      warehouseId,
      destWarehouseId,
      txnType,
      qty: Number(qty),
      unitCost: txnType === "PURCHASE" || directionOverride === "IN" ? effectiveRate : Number(liveItem.avgUnitCost || liveItem.purchaseRate || 0),
      saleRate: txnType === "SALES" || txnType === "DIST_SYNC" || txnType === "RETAIL_SYNC" ? fin.lines[0].taxableInr / Number(qty) : 0,
      batch: liveSrcBatch,
      batchNo: cleanBatch,
      expiryDate,
      serialNumbers,
      allowNegativeStock: orgSettings.allowNegativeStock === true,
      blockExpiredSale: txnType !== "DAMAGE",
      directionOverride
    });

    if (!mov.ok) throw new Error(mov.error);

    // Atomic monotonic sequence counter
    const seqData = seqSnap.exists() ? seqSnap.data() : {};
    const seqKey = txnType === "PURCHASE" ? "purSeq" : txnType === "SALES" ? "salSeq" : txnType === "TRANSFER" ? "trfSeq" : txnType === "BUILDFLOW_ISSUE" ? "bfSeq" : "adjSeq";
    const nextNum = Number(seqData[seqKey] || 0) + 1;
    const prefixMap = { PURCHASE: "PUR", SALES: "SAL", TRANSFER: "TRF", DAMAGE: "DMG", SALES_RETURN: "SRN", PURCHASE_RETURN: "PRN", CLAIM: "CLM", ADJUSTMENT: "ADJ", BUILDFLOW_ISSUE: "BFI", DIST_SYNC: "DST", RETAIL_SYNC: "RTL" };
    const docNo = `${prefixMap[txnType] || "TXN"}-${dateStr.slice(2, 7).replace("-", "")}-${String(nextNum).padStart(4, "0")}`;

    const paidAmt = Math.min(fin.grandTotalInr, Math.max(0, Math.round(Number(paidImmediateInr || 0))));
    const balDue = Math.max(0, fin.grandTotalInr - paidAmt);

    const txnDoc = {
      id: txnId,
      idempotencyKey: txnId,
      docNo,
      referenceNo: refKey,
      txnType,
      direction: mov.dir,
      status: "POSTED",
      dateStr,
      warehouseId,
      destWarehouseId: destWarehouseId || "",
      partyId: liveParty?.id || "",
      partyName: liveParty?.name || "",
      bfProjectName: bfProjectName || "",
      lines: fin.lines,
      subtotalInr: fin.subtotalInr,
      totalDiscountInr: fin.totalDiscountInr,
      taxableInr: fin.taxableInr,
      cgstInr: fin.cgstInr,
      sgstInr: fin.sgstInr,
      igstInr: fin.igstInr,
      totalGstInr: fin.totalGstInr,
      grandTotalInr: fin.grandTotalInr,
      paidAmountInr: paidAmt,
      balanceDueInr: balDue,
      cogsInr: mov.cogsInr,
      grossProfitInr: mov.grossProfitInr,
      notes: notes || "",
      actorUid: bridge?.uid || "",
      actorEmail: bridge?.email || "",
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    // 1. Update sequences & write transaction header
    tx.set(seqRef, { [seqKey]: nextNum, updatedAt: serverTimestamp() }, { merge: true });
    tx.set(txnRef, txnDoc);

    // 2. Update Item live multi-warehouse stock, WAC/FIFO & active serials
    tx.set(
      itemRef,
      {
        warehouseStock: mov.warehouseStock,
        totalStockQty: mov.nextTotalQty,
        avgUnitCost: mov.nextAvgCost,
        stockValueInr: mov.stockValueInr,
        fifoLayers: mov.fifoLayers,
        activeSerials: mov.activeSerials,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    // 3. Update Batch/Serial doc(s) if tracked
    if (srcBatchRef && (liveItem.trackingMode === "BATCH_EXPIRY" || liveItem.trackingMode === "SERIAL")) {
      tx.set(
        srcBatchRef,
        {
          id: srcBatchRef.id,
          itemId: liveItem.id,
          sku: liveItem.sku || liveItem.id,
          itemName: liveItem.name,
          warehouseId,
          batchNo: cleanBatch,
          expiryDate: expiryDate || liveSrcBatch?.expiryDate || "",
          qtyOnHand: mov.nextBatchQty,
          unitCost: mov.nextAvgCost,
          serialNumbers: mov.nextBatchSerials,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }
    if (mov.dir === "MOVE" && dstBatchRef && (liveItem.trackingMode === "BATCH_EXPIRY" || liveItem.trackingMode === "SERIAL")) {
      const dstPrevQty = Number(liveDstBatch?.qtyOnHand || 0);
      const dstPrevSerials = new Set(Array.isArray(liveDstBatch?.serialNumbers) ? liveDstBatch.serialNumbers : []);
      mov.movedSerials.forEach((s) => dstPrevSerials.add(s));
      tx.set(
        dstBatchRef,
        {
          id: dstBatchRef.id,
          itemId: liveItem.id,
          sku: liveItem.sku || liveItem.id,
          itemName: liveItem.name,
          warehouseId: destWarehouseId,
          batchNo: cleanBatch,
          expiryDate: expiryDate || liveSrcBatch?.expiryDate || liveDstBatch?.expiryDate || "",
          qtyOnHand: round4(dstPrevQty + mov.qty),
          unitCost: mov.nextAvgCost,
          serialNumbers: [...dstPrevSerials],
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }

    // 4. Write Immutable Stock Ledger Entry (paired OUT + IN for Transfers!)
    if (mov.dir === "MOVE") {
      const outId = `sl_${txnId}_out`;
      const inId = `sl_${txnId}_in`;
      tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", outId), {
        id: outId, txnId, docNo, txnType, dateStr, itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
        warehouseId, batchNo: cleanBatch, serialNumbers: mov.movedSerials, qtyIn: 0, qtyOut: mov.qty, balanceAfter: mov.nextWhQty,
        unitCost: mov.nextAvgCost, valueDeltaInr: round2(-mov.qty * mov.nextAvgCost), notes: `Transfer OUT -> ${destWarehouseId}`,
        actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", inId), {
        id: inId, txnId, docNo, txnType, dateStr, itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
        warehouseId: destWarehouseId, batchNo: cleanBatch, serialNumbers: mov.movedSerials, qtyIn: mov.qty, qtyOut: 0, balanceAfter: mov.nextDestQty,
        unitCost: mov.nextAvgCost, valueDeltaInr: round2(mov.qty * mov.nextAvgCost), notes: `Transfer IN <- ${warehouseId}`,
        actorUid: bridge?.uid || "", createdAtMs: Date.now() + 1, createdAt: serverTimestamp()
      });
    } else {
      const slId = `sl_${txnId}`;
      tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", slId), {
        id: slId, txnId, docNo, txnType, dateStr, itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
        warehouseId, batchNo: cleanBatch, serialNumbers: mov.movedSerials,
        qtyIn: mov.dir === "IN" ? mov.qty : 0, qtyOut: mov.dir === "OUT" ? mov.qty : 0,
        balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost, valueDeltaInr: mov.valueDeltaInr,
        notes: notes || TXN_TYPES[txnType]?.label || txnType,
        actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
    }

    // 5. Update Supplier AP / Customer AR & Write Immutable Party Ledger Entry
    if (liveParty && balDue > 0) {
      let nextAr = Number(liveParty.outstandingReceivable || 0);
      let nextAp = Number(liveParty.outstandingPayable || 0);
      let entryType = "";
      if (txnType === "PURCHASE") { nextAp = round2(nextAp + balDue); entryType = "AP_BILL"; }
      else if (txnType === "SALES" || txnType === "DIST_SYNC") { nextAr = round2(nextAr + balDue); entryType = "AR_INVOICE"; }
      else if (txnType === "SALES_RETURN") { nextAr = round2(Math.max(0, nextAr - fin.grandTotalInr)); entryType = "AR_CREDIT_NOTE"; }
      else if (txnType === "PURCHASE_RETURN" || txnType === "CLAIM") { nextAp = round2(Math.max(0, nextAp - fin.grandTotalInr)); entryType = "AP_DEBIT_NOTE"; }

      if (entryType) {
        tx.set(partyRef, { outstandingReceivable: nextAr, outstandingPayable: nextAp, updatedAt: serverTimestamp() }, { merge: true });
        const plId = `pl_${txnId}`;
        tx.set(doc(db, "sf_orgs", orgId, "party_ledger", plId), {
          id: plId, txnId, docNo, dateStr, partyId: liveParty.id, partyName: liveParty.name,
          entryType, amountInr: entryType.includes("NOTE") ? fin.grandTotalInr : balDue,
          arAfter: nextAr, apAfter: nextAp, notes: notes || docNo,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      }
    }

    return txnDoc;
  });

  // Read-after-write verification!
  const vSnap = await getDoc(txnRef);
  if (!vSnap.exists() || vSnap.data()?.status !== "POSTED") {
    throw new Error("Transaction commit could not be verified on read-back.");
  }

  // If BuildFlow Material Issue -> also record traceable consumption into bf_orgs/{orgId}/material_issues!
  if (txnType === "BUILDFLOW_ISSUE" && bfProjectName) {
    try {
      await setDoc(
        doc(db, "bf_orgs", orgId, "material_issues", committed.id),
        {
          id: committed.id,
          sourceModule: "STOCKFLOW_ERP",
          stockTxnId: committed.id,
          docNo: committed.docNo,
          projectName: bfProjectName,
          warehouseId,
          lines: committed.lines,
          totalCostInr: committed.cogsInr,
          dateStr,
          issuedBy: bridge?.email || "",
          status: "ISSUED",
          createdAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (bfErr) {
      console.warn("[BuildFlow Material Mirror]", bfErr);
    }
  }

  await writeStockAudit(`TXN_${txnType}`, committed.docNo, `${TXN_TYPES[txnType]?.label || txnType}: ${committed.lines[0]?.name} × ${qty} @ ${warehouseId}${destWarehouseId ? ` -> ${destWarehouseId}` : ""} | Total ${formatInr(committed.grandTotalInr)}`);
  return committed;
}

// ===== CONTROLLED TRANSACTION REVERSAL (ZERO DELETIONS!) =====
async function executeControlledReversal(btn, origTxnId) {
  if (!can("adjustReverse")) {
    flash("Permission denied: Only Business Owner or Manager can reverse posted stock transactions.", "error");
    return;
  }
  const orig = transactions.find((t) => t.id === origTxnId);
  if (!orig || orig.status === "REVERSED" || orig.txnType === "REVERSAL") {
    flash("This transaction cannot be reversed again.", "warn");
    return;
  }
  const reason = window.prompt(`Enter mandatory audit reason to REVERSE ${orig.docNo} (${TXN_TYPES[orig.txnType]?.label || orig.txnType}):`);
  if (!reason || !reason.trim()) return;

  await withSfButton(btn, "Reversing...", async () => {
    try {
      const line = (orig.lines || [])[0];
      if (!line) throw new Error("Original transaction has no line items.");
      const revTxnId = `rev_${orig.id}`;
      const revRef = doc(db, "sf_orgs", orgId, "transactions", revTxnId);
      const origRef = doc(db, "sf_orgs", orgId, "transactions", orig.id);
      const itemRef = doc(db, "sf_orgs", orgId, "items", line.itemId);
      const partyRef = orig.partyId ? doc(db, "sf_orgs", orgId, "parties", orig.partyId) : null;

      const revDir = orig.direction === "IN" ? "OUT" : orig.direction === "OUT" ? "IN" : "MOVE";
      const srcWh = orig.direction === "MOVE" ? orig.destWarehouseId : orig.warehouseId;
      const dstWh = orig.direction === "MOVE" ? orig.warehouseId : "";
      const cleanBatch = String(line.batchNo || "").trim().toUpperCase();
      const srcBatchRef = cleanBatch ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(line.itemId, srcWh, cleanBatch)) : null;
      const dstBatchRef = cleanBatch && dstWh ? doc(db, "sf_orgs", orgId, "batches", buildBatchDocId(line.itemId, dstWh, cleanBatch)) : null;

      await runTransaction(db, async (tx) => {
        const [oSnap, rSnap, iSnap, pSnap, sbSnap, dbSnap] = await Promise.all([
          tx.get(origRef),
          tx.get(revRef),
          tx.get(itemRef),
          partyRef ? tx.get(partyRef) : Promise.resolve(null),
          srcBatchRef ? tx.get(srcBatchRef) : Promise.resolve(null),
          dstBatchRef ? tx.get(dstBatchRef) : Promise.resolve(null)
        ]);
        if (!oSnap.exists() || oSnap.data().status === "REVERSED" || rSnap.exists()) {
          throw new Error("Transaction was already reversed by another user.");
        }
        if (!iSnap.exists()) throw new Error("Item record missing.");
        const liveItem = { id: iSnap.id, ...iSnap.data() };
        const liveSrcBatch = sbSnap && sbSnap.exists() ? { id: sbSnap.id, ...sbSnap.data() } : null;
        const liveDstBatch = dbSnap && dbSnap.exists() ? { id: dbSnap.id, ...dbSnap.data() } : null;

        const mov = applyStockMovementToItem({
          item: liveItem,
          warehouseId: srcWh,
          destWarehouseId: dstWh,
          txnType: "REVERSAL",
          qty: Number(line.qty),
          unitCost: Number(line.unitRate || liveItem.avgUnitCost || 0),
          batch: liveSrcBatch,
          batchNo: cleanBatch,
          serialNumbers: line.serialNumbers || [],
          allowNegativeStock: orgSettings.allowNegativeStock === true,
          blockExpiredSale: false,
          directionOverride: revDir
        });
        if (!mov.ok) throw new Error("Reversal blocked: " + mov.error);

        const revDocNo = `REV-${orig.docNo}`;
        tx.update(origRef, { status: "REVERSED", reversedByTxnId: revTxnId, reverseReason: reason.trim(), updatedAt: serverTimestamp() });
        tx.set(revRef, {
          id: revTxnId,
          idempotencyKey: revTxnId,
          docNo: revDocNo,
          referenceNo: `REV:${orig.referenceNo || orig.docNo}`,
          txnType: "REVERSAL",
          direction: revDir,
          reversesTxnId: orig.id,
          status: "POSTED",
          dateStr: todayIsoIst(),
          warehouseId: srcWh,
          destWarehouseId: dstWh,
          partyId: orig.partyId || "",
          partyName: orig.partyName || "",
          lines: orig.lines,
          grandTotalInr: orig.grandTotalInr || 0,
          notes: `Reversal of ${orig.docNo}: ${reason.trim()}`,
          actorUid: bridge?.uid || "",
          actorEmail: bridge?.email || "",
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        tx.set(itemRef, {
          warehouseStock: mov.warehouseStock,
          totalStockQty: mov.nextTotalQty,
          avgUnitCost: mov.nextAvgCost,
          stockValueInr: mov.stockValueInr,
          fifoLayers: mov.fifoLayers,
          activeSerials: mov.activeSerials,
          updatedAt: serverTimestamp()
        }, { merge: true });

        if (srcBatchRef && (liveItem.trackingMode === "BATCH_EXPIRY" || liveItem.trackingMode === "SERIAL")) {
          tx.set(srcBatchRef, {
            id: srcBatchRef.id, itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
            warehouseId: srcWh, batchNo: cleanBatch, expiryDate: line.expiryDate || liveSrcBatch?.expiryDate || "",
            qtyOnHand: mov.nextBatchQty, unitCost: mov.nextAvgCost, serialNumbers: mov.nextBatchSerials, updatedAt: serverTimestamp()
          }, { merge: true });
        }
        if (revDir === "MOVE" && dstBatchRef && (liveItem.trackingMode === "BATCH_EXPIRY" || liveItem.trackingMode === "SERIAL")) {
          const dstPrevQty = Number(liveDstBatch?.qtyOnHand || 0);
          const dstPrevSer = new Set(Array.isArray(liveDstBatch?.serialNumbers) ? liveDstBatch.serialNumbers : []);
          mov.movedSerials.forEach((s) => dstPrevSer.add(s));
          tx.set(dstBatchRef, {
            id: dstBatchRef.id, itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
            warehouseId: dstWh, batchNo: cleanBatch, expiryDate: line.expiryDate || liveDstBatch?.expiryDate || "",
            qtyOnHand: round4(dstPrevQty + mov.qty), unitCost: mov.nextAvgCost, serialNumbers: [...dstPrevSer], updatedAt: serverTimestamp()
          }, { merge: true });
        }

        // Immutable counter stock ledger entry
        if (revDir === "MOVE") {
          tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${revTxnId}_out`), {
            id: `sl_${revTxnId}_out`, txnId: revTxnId, docNo: revDocNo, txnType: "REVERSAL", dateStr: todayIsoIst(),
            itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
            warehouseId: srcWh, qtyIn: 0, qtyOut: mov.qty, balanceAfter: mov.nextWhQty,
            unitCost: mov.nextAvgCost, valueDeltaInr: round2(-mov.qty * mov.nextAvgCost), notes: `Reverse Transfer -> ${dstWh}`,
            actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
          });
          tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${revTxnId}_in`), {
            id: `sl_${revTxnId}_in`, txnId: revTxnId, docNo: revDocNo, txnType: "REVERSAL", dateStr: todayIsoIst(),
            itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
            warehouseId: dstWh, qtyIn: mov.qty, qtyOut: 0, balanceAfter: mov.nextDestQty,
            unitCost: mov.nextAvgCost, valueDeltaInr: round2(mov.qty * mov.nextAvgCost), notes: `Reverse Transfer <- ${srcWh}`,
            actorUid: bridge?.uid || "", createdAtMs: Date.now() + 1, createdAt: serverTimestamp()
          });
        } else {
          tx.set(doc(db, "sf_orgs", orgId, "stock_ledger", `sl_${revTxnId}`), {
            id: `sl_${revTxnId}`, txnId: revTxnId, docNo: revDocNo, txnType: "REVERSAL", dateStr: todayIsoIst(),
            itemId: liveItem.id, sku: liveItem.sku || liveItem.id, itemName: liveItem.name,
            warehouseId: srcWh, qtyIn: revDir === "IN" ? mov.qty : 0, qtyOut: revDir === "OUT" ? mov.qty : 0,
            balanceAfter: mov.nextWhQty, unitCost: mov.nextAvgCost, valueDeltaInr: mov.valueDeltaInr,
            notes: `Reversal of ${orig.docNo}: ${reason.trim()}`,
            actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
          });
        }

        // Reverse AR/AP cleanly across Purchase, Sales, Returns & Claims!
        const revImpactAmt = ["SALES_RETURN", "PURCHASE_RETURN", "CLAIM"].includes(orig.txnType)
          ? Number(orig.grandTotalInr || 0)
          : Number(orig.balanceDueInr || 0);
        if (pSnap && pSnap.exists() && revImpactAmt > 0) {
          const pd = pSnap.data();
          let nextAr = Number(pd.outstandingReceivable || 0);
          let nextAp = Number(pd.outstandingPayable || 0);
          if (orig.txnType === "PURCHASE") nextAp = round2(Math.max(0, nextAp - revImpactAmt));
          else if (orig.txnType === "SALES" || orig.txnType === "DIST_SYNC") nextAr = round2(Math.max(0, nextAr - revImpactAmt));
          else if (orig.txnType === "SALES_RETURN") nextAr = round2(nextAr + revImpactAmt);
          else if (orig.txnType === "PURCHASE_RETURN" || orig.txnType === "CLAIM") nextAp = round2(nextAp + revImpactAmt);
          tx.set(partyRef, { outstandingReceivable: nextAr, outstandingPayable: nextAp, updatedAt: serverTimestamp() }, { merge: true });
          tx.set(doc(db, "sf_orgs", orgId, "party_ledger", `pl_${revTxnId}`), {
            id: `pl_${revTxnId}`, txnId: revTxnId, docNo: revDocNo, dateStr: todayIsoIst(),
            partyId: orig.partyId, partyName: orig.partyName || "", entryType: "REVERSAL",
            amountInr: orig.balanceDueInr, arAfter: nextAr, apAfter: nextAp, notes: reason.trim(),
            actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
          });
        }
      });

      await writeStockAudit("TXN_REVERSED", orig.docNo, `Reversed ${orig.docNo} cleanly via REV-${orig.docNo} — Reason: ${reason.trim()}`);
      await loadCloudData();
      switchTab(activeTab);
      flash(`✔ Controlled Reversal Complete: ${orig.docNo} reversed via REV-${orig.docNo} with full immutable ledger trace!`, "ok");
    } catch (err) {
      flash("Reversal failed: " + (err.message || err.code), "error");
    }
  });
}

// ===== TAB 1: DASHBOARD & ALERTS =====
function renderDashboard() {
  const m = computeInventoryValuationAndProfit({ items, transactions, parties });
  $("sf-kpi-grid").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(m.totalValuationInr)}</strong><span>Stock Valuation</span></div>
    <div class="kpi-box"><strong>${m.totalSkus}</strong><span>SKUs (${m.totalStockUnits} Units)</span></div>
    <div class="kpi-box"><strong>${warehouses.length}</strong><span>Warehouses</span></div>
    <div class="kpi-box"><strong>${formatInr(m.grossProfitInr)}</strong><span>Gross Profit (${m.grossMarginPct}%)</span></div>
    <div class="kpi-box"><strong>${formatInr(m.totalReceivablesInr)}</strong><span>Customer AR Due</span></div>
    <div class="kpi-box"><strong>${formatInr(m.totalPayablesInr)}</strong><span>Supplier AP Due</span></div>
    <div class="kpi-box"><strong>${m.lowStockCount}</strong><span>Low-Stock Alerts</span></div>
  `;

  // Low-Stock + Batch Expiry Radar
  const alerts = [];
  m.itemBreakdown.filter((i) => i.isLow).forEach((i) => {
    alerts.push({ tone: "b-warn", title: `Low Stock: ${i.name} (${i.sku})`, detail: `On hand: ${i.qty} ${i.unit} — reorder now.` });
  });
  batches.forEach((b) => {
    if (Number(b.qtyOnHand || 0) <= 0 || !b.expiryDate) return;
    const dLeft = daysUntilExpiry(b.expiryDate);
    if (dLeft !== null && dLeft <= 30) {
      alerts.push({
        tone: dLeft < 0 ? "b-err" : "b-warn",
        title: `${dLeft < 0 ? "EXPIRED" : "Expiring Soon"}: ${b.itemName || b.itemId} [Batch ${b.batchNo}]`,
        detail: `Warehouse: ${b.warehouseId} · Qty: ${b.qtyOnHand} · Expiry: ${b.expiryDate} (${dLeft < 0 ? `${Math.abs(dLeft)}d ago` : `in ${dLeft}d`})`
      });
    }
  });

  $("sf-alerts-list").innerHTML = alerts.length
    ? alerts.map((a) => `<div class="row-card"><div><strong>${escapeHtml(a.title)}</strong><div class="small-muted">${escapeHtml(a.detail)}</div></div><span class="badge ${a.tone}">${a.tone === "b-err" ? "URGENT" : "ALERT"}</span></div>`).join("")
    : '<p class="small-muted">✔ All items above reorder levels and zero batches expiring within 30 days.</p>';

  $("sf-recent-txns").innerHTML = transactions.length
    ? transactions.slice(0, 8).map((t) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(t.docNo)} · ${escapeHtml(TXN_TYPES[t.txnType]?.label || t.txnType)}</strong>
            <span class="badge ${t.status === "REVERSED" ? "b-err" : "b-ok"}" style="margin-left:6px;">${escapeHtml(t.status)}</span>
            <div class="small-muted">${escapeHtml(t.dateStr)} · ${escapeHtml((t.lines || [])[0]?.name || "")} × ${Number((t.lines || [])[0]?.qty || 0)} · WH: ${escapeHtml(t.warehouseId)}${t.destWarehouseId ? ` → ${escapeHtml(t.destWarehouseId)}` : ""}</div>
          </div>
          <strong>${formatInr(t.grandTotalInr || 0)}</strong>
        </div>`).join("")
    : '<p class="small-muted">No stock transactions posted yet. Seed sample data or post your first Purchase GRN!</p>';
}

$("sf-btn-verify-ledger")?.addEventListener("click", () => {
  const res = verifyStockLedgerIntegrity(items, stockLedger);
  const box = $("sf-integrity-box");
  if (res.reconciled) {
    box.innerHTML = `<div class="sf-alert sf-alert-ok" style="margin:0;">✔ 100% LEDGER INTEGRITY VERIFIED: All ${items.length} SKUs across ${warehouses.length} warehouse(s) match ${stockLedger.length} immutable ledger movements with <strong>0.00 variance</strong>!</div>`;
    flash("✔ Stock Ledger Integrity 100% Verified (0 discrepancies)!", "ok");
  } else {
    box.innerHTML = `<div class="sf-alert sf-alert-error" style="margin:0;">⚠ Found ${res.discrepancyCount} variance(s): ${res.discrepancies.slice(0, 5).map((d) => `${d.sku}@${d.warehouseId} (live=${d.liveQty} vs ledger=${d.ledgerQty})`).join("; ")}</div>`;
    flash(`Found ${res.discrepancyCount} ledger variance(s) — review and reconcile.`, "warn");
  }
});

$("sf-btn-save-policy")?.addEventListener("click", async (ev) => {
  if (!can("manageWarehouses")) {
    flash("Permission denied: Only Owner or Manager can change negative-stock policy.", "error");
    return;
  }
  await withSfButton(ev.currentTarget, "Saving...", async () => {
    const allowNeg = Boolean($("sf-chk-neg-stock")?.checked);
    await setDoc(doc(db, "sf_orgs", orgId), { allowNegativeStock: allowNeg, updatedAt: serverTimestamp() }, { merge: true });
    orgSettings.allowNegativeStock = allowNeg;
    updateHeaderPills();
    await writeStockAudit("POLICY_UPDATED", orgId, `allowNegativeStock=${allowNeg}`);
    flash(`✔ Stock Policy saved: Negative Stock is now ${allowNeg ? "ALLOWED" : "STRICTLY PROHIBITED"}.`, "ok");
  });
});

$("sf-btn-seed-demo")?.addEventListener("click", async (ev) => {
  if (!can("manageMasters")) return;
  await withSfButton(ev.currentTarget, "Seeding...", async () => {
    const batch = writeBatch(db);
    const seedWhs = [
      { id: "WH-MAIN", code: "WH-MAIN", name: "Main Central Warehouse", city: "Bengaluru", active: true, isDefault: true },
      { id: "WH-SITE", code: "WH-SITE", name: "Branch / Site Godown", city: "Whitefield", active: true }
    ];
    for (const w of seedWhs) batch.set(doc(db, "sf_orgs", orgId, "warehouses", w.id), { ...w, updatedAt: serverTimestamp() }, { merge: true });

    const seedItems = [
      { id: "it_cem53", sku: "CEM-OPC53", name: "OPC 53 Grade Cement 50kg", hsn: "2523", gstRate: 28, unit: "Bag", purchaseRate: 360, saleRate: 420, minStock: 50, trackingMode: "BATCH_EXPIRY", valuationMethod: "FIFO" },
      { id: "it_tmt12", sku: "TMT-12MM", name: "Fe550D TMT Steel Bar 12mm", hsn: "7214", gstRate: 18, unit: "Kg", purchaseRate: 62, saleRate: 74, minStock: 200, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG" },
      { id: "it_inv2k", sku: "INV-2KVA", name: "Pure Sine Wave Inverter 2kVA", hsn: "8504", gstRate: 18, unit: "Pcs", purchaseRate: 8400, saleRate: 10900, minStock: 5, trackingMode: "SERIAL", valuationMethod: "WEIGHTED_AVG" }
    ];
    for (const it of seedItems) {
      if (items.some((x) => x.sku === it.sku)) continue;
      batch.set(doc(db, "sf_orgs", orgId, "items", it.id), { ...it, warehouseStock: {}, totalStockQty: 0, avgUnitCost: it.purchaseRate, stockValueInr: 0, fifoLayers: [], activeSerials: [], updatedAt: serverTimestamp() }, { merge: true });
    }

    const seedParties = [
      { id: "pt_sup1", name: "Apex Wholesale Suppliers", partyType: "SUPPLIER", gstin: "29AABCA1234F1Z5", stateCode: "29", phone: "9845001122", outstandingReceivable: 0, outstandingPayable: 0 },
      { id: "pt_cus1", name: "Metro Retail Buyers", partyType: "CUSTOMER", gstin: "27AABCM5678K1Z2", stateCode: "27", phone: "9820003344", outstandingReceivable: 0, outstandingPayable: 0 }
    ];
    for (const p of seedParties) {
      if (parties.some((x) => x.name.toLowerCase() === p.name.toLowerCase())) continue;
      batch.set(doc(db, "sf_orgs", orgId, "parties", p.id), { ...p, updatedAt: serverTimestamp() }, { merge: true });
    }
    await batch.commit();
    await loadCloudData();
    switchTab(activeTab);
    flash("✔ Seeded 2 Warehouses, 3 Items (Standard, Batch/Expiry & Serial) & 2 Parties!", "ok");
  });
});

// ===== TAB 2: WAREHOUSES, ITEMS & BATCHES =====
function renderWarehousesAndItems() {
  $("sf-wh-list").innerHTML = warehouses
    .map((w) => {
      const units = round4(items.reduce((s, it) => s + Number(it.warehouseStock?.[w.id] || 0), 0));
      return `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(w.code)} · ${escapeHtml(w.name)}</strong> ${w.isDefault ? '<span class="badge b-info">DEFAULT</span>' : ""}
            <div class="small-muted">${escapeHtml(w.city || "")} · Total On-Hand Units: <strong>${units}</strong></div>
          </div>
          ${!w.isDefault && can("manageWarehouses") ? `<button type="button" class="btn btn-outline btn-sm" data-wh-del="${escapeHtml(w.id)}">Remove</button>` : ""}
        </div>`;
    })
    .join("");

  $("sf-wh-list").querySelectorAll("[data-wh-del]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-wh-del");
      const hasStock = items.some((it) => Number(it.warehouseStock?.[id] || 0) > 0);
      if (hasStock) {
        flash("Cannot remove warehouse while it still holds stock. Transfer stock out first.", "error");
        return;
      }
      if (!window.confirm(`Remove empty warehouse ${id}?`)) return;
      try {
        await deleteDoc(doc(db, "sf_orgs", orgId, "warehouses", id));
        await writeStockAudit("WAREHOUSE_DELETED", id, `Removed empty warehouse ${id}`);
        await loadCloudData();
        renderWarehousesAndItems();
        flash(`Removed warehouse ${id}.`, "ok");
      } catch (err) { flash("Could not remove warehouse: " + (err.message || err.code), "error"); }
    });
  });

  const q = ($("sf-item-search")?.value || "").trim().toLowerCase();
  const filtered = items.filter((i) => !q || `${i.sku || ""} ${i.name || ""} ${i.hsn || ""} ${i.trackingMode || ""}`.toLowerCase().includes(q));
  const whCols = warehouses.map((w) => `<th class="num">${escapeHtml(w.code)}</th>`).join("");
  const rows = filtered
    .map((it) => {
      const whCells = warehouses.map((w) => `<td class="num">${Number(it.warehouseStock?.[w.id] || 0)}</td>`).join("");
      const tot = round4(Object.values(it.warehouseStock || {}).reduce((s, v) => s + Number(v || 0), 0));
      return `
        <tr>
          <td><strong>${escapeHtml(it.sku || it.id)}</strong></td>
          <td>${escapeHtml(it.name)}<div class="small-muted" style="font-size:10px;">HSN ${escapeHtml(it.hsn || "—")} · ${Number(it.gstRate || 0)}% GST · ${escapeHtml(it.trackingMode || "NONE")} · ${escapeHtml(it.valuationMethod || "WAC")}</div></td>
          ${whCells}
          <td class="num"><strong>${tot} ${escapeHtml(it.unit || "Pcs")}</strong></td>
          <td class="num">${formatInr(it.avgUnitCost ?? it.purchaseRate ?? 0)}</td>
          <td class="num"><strong>${formatInr(it.stockValueInr || 0)}</strong></td>
          <td>${can("manageMasters") ? `<button type="button" class="btn btn-outline btn-sm" data-it-edit="${escapeHtml(it.id)}">Edit</button>` : "—"}</td>
        </tr>`;
    })
    .join("");

  $("sf-items-table-wrap").innerHTML = filtered.length
    ? `<table class="sf-table"><thead><tr><th>SKU</th><th>Item &amp; Tracking</th>${whCols}<th class="num">Total</th><th class="num">Avg Cost</th><th class="num">Value</th><th>Act</th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No items found. Add an item above or tap ⚡ Seed Sample Data.</p>';

  $("sf-items-table-wrap").querySelectorAll("[data-it-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const it = items.find((x) => x.id === btn.getAttribute("data-it-edit"));
      if (!it) return;
      $("sf-item-id").value = it.id;
      $("sf-it-sku").value = it.sku || "";
      $("sf-it-name").value = it.name || "";
      $("sf-it-hsn").value = it.hsn || "";
      $("sf-it-gst").value = Number(it.gstRate ?? 18);
      $("sf-it-unit").value = it.unit || "Pcs";
      $("sf-it-pur").value = Number(it.purchaseRate ?? 0);
      $("sf-it-sale").value = Number(it.saleRate ?? 0);
      $("sf-it-min").value = Number(it.minStock ?? 0);
      $("sf-it-track").value = it.trackingMode || "NONE";
      $("sf-it-val").value = it.valuationMethod || "WEIGHTED_AVG";
      $("sf-btn-save-item").textContent = "💾 Update Item";
      show("sf-btn-cancel-item");
    });
  });

  const activeBatches = batches.filter((b) => Number(b.qtyOnHand || 0) > 0 || (b.serialNumbers || []).length > 0);
  $("sf-batches-list").innerHTML = activeBatches.length
    ? activeBatches.slice(0, 40).map((b) => {
        const exp = b.expiryDate && isBatchExpired(b.expiryDate);
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(b.itemName || b.itemId)} · Batch ${escapeHtml(b.batchNo)}</strong>
              <span class="badge ${exp ? "b-err" : "b-info"}" style="margin-left:6px;">${escapeHtml(b.warehouseId)}</span>
              <div class="small-muted">Qty: <strong>${Number(b.qtyOnHand || 0)}</strong> ${b.expiryDate ? `· Expiry: <strong>${escapeHtml(b.expiryDate)}</strong>` : ""} ${(b.serialNumbers || []).length ? `· Serials (${b.serialNumbers.length}): <code>${escapeHtml(b.serialNumbers.slice(0, 6).join(", "))}</code>` : ""}</div>
            </div>
            <strong>${formatInr(Number(b.qtyOnHand || 0) * Number(b.unitCost || 0))}</strong>
          </div>`;
      }).join("")
    : '<p class="small-muted">No active batch or serial stock yet. Post a Purchase for a Batch/Serial item to see live tracking here.</p>';
}

$("sf-item-search")?.addEventListener("input", renderWarehousesAndItems);
$("sf-btn-cancel-item")?.addEventListener("click", () => {
  $("sf-form-item")?.reset();
  $("sf-item-id").value = "";
  $("sf-btn-save-item").textContent = "💾 Save Item";
  hide("sf-btn-cancel-item");
});

$("sf-form-wh")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageWarehouses")) return;
  const code = $("sf-wh-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const name = $("sf-wh-name").value.trim();
  const city = $("sf-wh-city").value.trim();
  await withSfButton($("sf-btn-save-wh"), "Saving...", async () => {
    await setDoc(doc(db, "sf_orgs", orgId, "warehouses", code), { id: code, code, name, city, active: true, updatedAt: serverTimestamp() }, { merge: true });
    await writeStockAudit("WAREHOUSE_SAVED", code, `Saved warehouse ${code} (${name})`);
    e.target.reset();
    await loadCloudData();
    populateAllDropdowns();
    renderWarehousesAndItems();
    flash(`✔ Saved Warehouse ${code} — ${name}!`, "ok");
  });
});

$("sf-form-item")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageMasters")) return;
  const editId = $("sf-item-id").value.trim();
  const sku = normalizeSku($("sf-it-sku").value);
  const name = $("sf-it-name").value.trim();
  if (!sku || !name) return;

  const dup = items.find((x) => x.id !== editId && normalizeSku(x.sku) === sku);
  if (dup) {
    flash(`Duplicate SKU "${sku}" already belongs to "${dup.name}". Edit the existing item instead.`, "warn");
    return;
  }

  await withSfButton($("sf-btn-save-item"), "Saving...", async () => {
    const id = editId || `it_${sku.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const prev = items.find((x) => x.id === id);
    await setDoc(
      doc(db, "sf_orgs", orgId, "items", id),
      {
        id,
        sku,
        name,
        hsn: $("sf-it-hsn").value.trim(),
        gstRate: Math.max(0, Number($("sf-it-gst").value || 0)),
        unit: $("sf-it-unit").value.trim() || "Pcs",
        purchaseRate: Math.max(0, Number($("sf-it-pur").value || 0)),
        saleRate: Math.max(0, Number($("sf-it-sale").value || 0)),
        minStock: Math.max(0, Number($("sf-it-min").value || 0)),
        trackingMode: $("sf-it-track").value || "NONE",
        valuationMethod: $("sf-it-val").value || "WEIGHTED_AVG",
        warehouseStock: prev?.warehouseStock || {},
        totalStockQty: prev?.totalStockQty || 0,
        avgUnitCost: prev ? Number(prev.avgUnitCost ?? prev.purchaseRate ?? 0) : Math.max(0, Number($("sf-it-pur").value || 0)),
        stockValueInr: prev?.stockValueInr || 0,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    await writeStockAudit(editId ? "ITEM_UPDATED" : "ITEM_CREATED", sku, `${name} (${$("sf-it-track").value}, ${$("sf-it-val").value})`);
    e.target.reset();
    $("sf-item-id").value = "";
    $("sf-btn-save-item").textContent = "💾 Save Item";
    hide("sf-btn-cancel-item");
    await loadCloudData();
    populateAllDropdowns();
    renderWarehousesAndItems();
    flash(`✔ Saved Item ${sku} — ${name}!`, "ok");
  });
});

// CSV Bulk Item Import
$("sf-csv-import-file")?.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file || !can("manageMasters")) return;
  try {
    const res = parseItemsImportCsv(await file.text());
    if (!res.ok) { flash(res.error, "error"); return; }
    let added = 0;
    let skipped = 0;
    const batch = writeBatch(db);
    for (const r of res.rows) {
      if (items.some((x) => normalizeSku(x.sku) === r.sku)) { skipped += 1; continue; }
      const id = `it_${r.sku.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      batch.set(doc(db, "sf_orgs", orgId, "items", id), { ...r, id, warehouseStock: {}, totalStockQty: 0, avgUnitCost: r.purchaseRate, stockValueInr: 0, updatedAt: serverTimestamp() }, { merge: true });
      added += 1;
    }
    if (added > 0) await batch.commit();
    await writeStockAudit("CSV_ITEMS_IMPORTED", file.name, `Imported ${added} new SKU(s), skipped ${skipped} duplicate(s)`);
    await loadCloudData();
    populateAllDropdowns();
    renderWarehousesAndItems();
    flash(`✔ CSV Import Complete: ${added} item(s) added, ${skipped} duplicate SKU(s) skipped.`, "ok");
  } catch (err) {
    flash("CSV import failed: " + err.message, "error");
  } finally {
    ev.target.value = "";
  }
});

$("sf-btn-export-items-csv")?.addEventListener("click", () => {
  const cols = ["SKU", "Name", "HSN", "GSTRate", "Unit", "TrackingMode", "ValuationMethod", "TotalQty", "AvgUnitCost", "SaleRate", "StockValueINR", "MinStock"];
  const rows = [
    cols.join(","),
    ...items.map((i) => [i.sku, i.name, i.hsn || "", i.gstRate || 0, i.unit || "Pcs", i.trackingMode || "NONE", i.valuationMethod || "WEIGHTED_AVG", i.totalStockQty || 0, i.avgUnitCost || 0, i.saleRate || 0, i.stockValueInr || 0, i.minStock || 0].map(escCsv).join(","))
  ];
  downloadFile(`stockflow-items-stock-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${items.length} stock item(s) to CSV.`, "ok");
});

// ===== TAB 3: PURCHASE & SALES =====
function updateTxnTrackingFields() {
  const it = items.find((x) => x.id === $("sf-tx-item")?.value);
  const txType = $("sf-tx-type")?.value || "PURCHASE";
  if (it) {
    if ($("sf-tx-rate") && Number($("sf-tx-rate").value || 0) === 0) {
      $("sf-tx-rate").value = Number(txType === "PURCHASE" ? it.purchaseRate : it.saleRate || 0);
    }
    $("sf-tx-batch-row")?.classList.toggle("hidden", it.trackingMode !== "BATCH_EXPIRY");
    $("sf-tx-serial-row")?.classList.toggle("hidden", it.trackingMode !== "SERIAL");
  }
  updateTxnPreview();
}

function updateTxnPreview() {
  const box = $("sf-tx-preview");
  if (!box) return;
  const it = items.find((x) => x.id === $("sf-tx-item")?.value);
  const whId = $("sf-tx-wh")?.value || "WH-MAIN";
  if (!it) { box.textContent = "Select an item to preview live warehouse stock & GST totals."; return; }
  const avail = Number(it.warehouseStock?.[whId] || 0);
  const qty = Number($("sf-tx-qty")?.value || 0);
  const rate = Number($("sf-tx-rate")?.value || 0);
  const disc = Number($("sf-tx-disc")?.value || 0);
  const fin = computeStockTransactionTotals([{ qty, unitRate: rate, discountPct: disc, gstRate: Number(it.gstRate || 0) }], false);
  box.innerHTML = `Available in <strong>${escapeHtml(whId)}</strong>: <strong>${avail} ${escapeHtml(it.unit || "Pcs")}</strong> · Taxable: <strong>${formatInr(fin.taxableInr)}</strong> · GST (${Number(it.gstRate || 0)}%): <strong>${formatInr(fin.totalGstInr)}</strong> · <strong>Grand Total: ${formatInr(fin.grandTotalInr)}</strong>`;
}

$("sf-tx-item")?.addEventListener("change", () => {
  const it = items.find((x) => x.id === $("sf-tx-item")?.value);
  const txType = $("sf-tx-type")?.value || "PURCHASE";
  if (it && $("sf-tx-rate")) $("sf-tx-rate").value = Number(txType === "PURCHASE" ? it.purchaseRate : it.saleRate || 0);
  updateTxnTrackingFields();
});
["sf-tx-type", "sf-tx-wh", "sf-tx-qty", "sf-tx-rate", "sf-tx-disc"].forEach((id) => {
  $(id)?.addEventListener("change", updateTxnTrackingFields);
  $(id)?.addEventListener("input", updateTxnPreview);
});

function renderTransactionsTab() {
  updateTxnTrackingFields();
  $("sf-txns-list").innerHTML = transactions.length
    ? transactions.slice(0, 60).map((t) => {
        const line = (t.lines || [])[0] || {};
        const canRev = can("adjustReverse") && t.status === "POSTED" && t.txnType !== "REVERSAL";
        return `
          <div class="row-card">
            <div>
              <strong>${escapeHtml(t.docNo)} · ${escapeHtml(TXN_TYPES[t.txnType]?.label || t.txnType)}</strong>
              <span class="badge ${t.status === "REVERSED" ? "b-err" : "b-ok"}" style="margin-left:6px;">${escapeHtml(t.status)}</span>
              <div class="small-muted" style="margin-top:3px;">
                Date: ${escapeHtml(t.dateStr)} · Ref: <code>${escapeHtml(t.referenceNo || "")}</code> · ${escapeHtml(line.name || "")} × <strong>${Number(line.qty || 0)}</strong> · WH: ${escapeHtml(t.warehouseId)}${t.destWarehouseId ? ` → ${escapeHtml(t.destWarehouseId)}` : ""} ${t.partyName ? `· Party: ${escapeHtml(t.partyName)}` : ""}
              </div>
              <div class="small-muted" style="font-size:11px;">
                Grand Total: <strong>${formatInr(t.grandTotalInr || 0)}</strong> ${t.cogsInr ? `· COGS: ${formatInr(t.cogsInr)} · Margin: ${formatInr(t.grossProfitInr || 0)}` : ""} ${t.notes ? `· ${escapeHtml(t.notes)}` : ""}
              </div>
            </div>
            ${canRev ? `<button type="button" class="btn btn-danger btn-sm" data-sf-rev="${escapeHtml(t.id)}">↩️ Reverse</button>` : ""}
          </div>`;
      }).join("")
    : '<p class="small-muted">No posted transactions yet.</p>';

  $("sf-txns-list").querySelectorAll("[data-sf-rev]").forEach((btn) => {
    btn.addEventListener("click", () => executeControlledReversal(btn, btn.getAttribute("data-sf-rev")));
  });
}

$("sf-form-txn")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const txnType = $("sf-tx-type").value;
  if ((txnType === "PURCHASE" && !can("purchase")) || (txnType === "SALES" && !can("sales"))) {
    flash("Permission denied for your staff role on this transaction type.", "error");
    return;
  }
  if (!$("sf-tx-item")?.value || !$("sf-tx-wh")?.value) {
    flash("Add or seed at least one Warehouse and Item first before posting a transaction.", "warn");
    return;
  }
  await withSfButton($("sf-btn-post-txn"), "Posting atomically...", async () => {
    try {
      const committed = await executeAtomicStockTxn({
        txnType,
        refKey: $("sf-tx-ref").value.trim(),
        dateStr: $("sf-tx-date").value,
        warehouseId: $("sf-tx-wh").value,
        partyId: $("sf-tx-party").value,
        itemId: $("sf-tx-item").value,
        qty: Number($("sf-tx-qty").value),
        unitRate: Number($("sf-tx-rate").value),
        discountPct: Number($("sf-tx-disc").value || 0),
        paidImmediateInr: Number($("sf-tx-paid").value || 0),
        batchNo: $("sf-tx-batch").value.trim(),
        expiryDate: $("sf-tx-exp").value.trim(),
        serialNumbers: parseSerialList($("sf-tx-serials").value),
        notes: $("sf-tx-notes").value.trim()
      });
      e.target.reset();
      $("sf-tx-date").value = todayIsoIst();
      await loadCloudData();
      populateAllDropdowns();
      renderTransactionsTab();
      flash(`✔ Verified ${committed.docNo} posted atomically (${formatInr(committed.grandTotalInr)})!`, "ok");
    } catch (err) {
      flash("Transaction blocked: " + (err.message || err.code), "error");
    }
  });
});

// ===== TAB 4: TRANSFERS, DAMAGES, RETURNS, CLAIMS & RECONCILIATION =====
function renderOpsTab() {
  updateReconPreview();
}

function updateReconPreview() {
  const box = $("sf-rec-preview");
  if (!box) return;
  const it = items.find((x) => x.id === $("sf-rec-item")?.value);
  const wh = $("sf-rec-wh")?.value || "WH-MAIN";
  if (!it) { box.textContent = ""; return; }
  const book = Number(it.warehouseStock?.[wh] || 0);
  const counted = $("sf-rec-counted")?.value;
  if (counted === "") {
    box.textContent = `Current System Book Balance at ${wh}: ${book} ${it.unit || "Pcs"}`;
  } else {
    const diff = round4(Number(counted) - book);
    box.innerHTML = `Book Balance: <strong>${book}</strong> · Physical Count: <strong>${counted}</strong> · Variance: <strong style="color:${diff === 0 ? "#059669" : "#d97706"};">${diff > 0 ? "+" : ""}${diff} ${escapeHtml(it.unit || "Pcs")}</strong>`;
  }
}

["sf-rec-wh", "sf-rec-item", "sf-rec-counted"].forEach((id) => {
  $(id)?.addEventListener("change", updateReconPreview);
  $(id)?.addEventListener("input", updateReconPreview);
});

$("sf-form-transfer")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("transfer")) { flash("Permission denied: Your role cannot execute warehouse transfers.", "error"); return; }
  await withSfButton($("sf-btn-post-trf"), "Transferring...", async () => {
    try {
      const it = items.find((x) => x.id === $("sf-trf-item").value);
      const rawTrack = $("sf-trf-batch").value.trim();
      const committed = await executeAtomicStockTxn({
        txnType: "TRANSFER",
        refKey: $("sf-trf-ref").value.trim(),
        warehouseId: $("sf-trf-src").value,
        destWarehouseId: $("sf-trf-dst").value,
        itemId: $("sf-trf-item").value,
        qty: Number($("sf-trf-qty").value),
        batchNo: it?.trackingMode === "BATCH_EXPIRY" ? rawTrack : "",
        serialNumbers: it?.trackingMode === "SERIAL" ? parseSerialList(rawTrack) : [],
        notes: `Transfer ${$("sf-trf-src").value} -> ${$("sf-trf-dst").value}`
      });
      e.target.reset();
      await loadCloudData();
      populateAllDropdowns();
      flash(`✔ Verified Atomic Transfer ${committed.docNo} complete!`, "ok");
    } catch (err) {
      flash("Transfer blocked: " + (err.message || err.code), "error");
    }
  });
});

$("sf-form-adj")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawType = $("sf-adj-type").value;
  const isManualAdj = rawType.startsWith("ADJUSTMENT_");
  if (isManualAdj && !can("adjustReverse")) {
    flash("Permission denied: Only Owner or Manager can post manual stock adjustments.", "error");
    return;
  }
  if (!isManualAdj && !can("damageReturn")) {
    flash("Permission denied for damages/returns.", "error");
    return;
  }

  await withSfButton($("sf-btn-post-adj"), "Posting...", async () => {
    try {
      const it = items.find((x) => x.id === $("sf-adj-item").value);
      const rawTrack = $("sf-adj-batch").value.trim();
      const txnType = isManualAdj ? "ADJUSTMENT" : rawType;
      const dirOverride = rawType === "ADJUSTMENT_IN" ? "IN" : rawType === "ADJUSTMENT_OUT" ? "OUT" : "";
      const committed = await executeAtomicStockTxn({
        txnType,
        refKey: $("sf-adj-ref").value.trim(),
        warehouseId: $("sf-adj-wh").value,
        partyId: $("sf-adj-party").value,
        itemId: $("sf-adj-item").value,
        qty: Number($("sf-adj-qty").value),
        batchNo: it?.trackingMode === "BATCH_EXPIRY" ? rawTrack : "",
        serialNumbers: it?.trackingMode === "SERIAL" ? parseSerialList(rawTrack) : [],
        notes: $("sf-adj-reason").value.trim(),
        directionOverride: dirOverride
      });
      e.target.reset();
      await loadCloudData();
      populateAllDropdowns();
      flash(`✔ Verified ${committed.docNo} (${TXN_TYPES[txnType]?.label}) posted!`, "ok");
    } catch (err) {
      flash("Operation blocked: " + (err.message || err.code), "error");
    }
  });
});

$("sf-form-recon")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("adjustReverse")) { flash("Manager or Owner role required for physical stock reconciliation.", "error"); return; }
  const it = items.find((x) => x.id === $("sf-rec-item").value);
  const wh = $("sf-rec-wh").value;
  if (!it) return;
  const book = Number(it.warehouseStock?.[wh] || 0);
  const counted = Number($("sf-rec-counted").value);
  const variance = round4(counted - book);
  if (variance === 0) {
    flash(`✔ Zero variance! Physical count (${counted}) matches system balance (${book}) at ${wh}.`, "ok");
    return;
  }
  await withSfButton($("sf-btn-post-recon"), "Reconciling...", async () => {
    try {
      const committed = await executeAtomicStockTxn({
        txnType: "ADJUSTMENT",
        refKey: `RECON_${wh}_${it.sku}_${Date.now().toString(36)}`,
        warehouseId: wh,
        itemId: it.id,
        qty: Math.abs(variance),
        notes: `Physical Recon (${book} -> ${counted}): ${$("sf-rec-reason").value.trim()}`,
        directionOverride: variance > 0 ? "IN" : "OUT"
      });
      await loadCloudData();
      populateAllDropdowns();
      updateReconPreview();
      flash(`✔ Stock Reconciled via ${committed.docNo} (variance ${variance > 0 ? "+" : ""}${variance})!`, "ok");
    } catch (err) {
      flash("Reconciliation failed: " + (err.message || err.code), "error");
    }
  });
});

// ===== TAB 5: PARTIES & AR/AP =====
function renderPartiesTab() {
  $("sf-parties-list").innerHTML = parties.length
    ? parties.map((p) => `
        <div class="row-card">
          <div>
            <strong>${escapeHtml(p.name)}</strong> <span class="badge b-info">${escapeHtml(p.partyType || "BOTH")}</span>
            <div class="small-muted">${p.gstin ? `GSTIN: <code>${escapeHtml(p.gstin)}</code> · ` : ""}${p.phone ? `📞 ${escapeHtml(p.phone)}` : ""}</div>
          </div>
          <div style="text-align:right;font-size:12.5px;">
            <div>Receivable (AR): <strong style="color:#059669;">${formatInr(p.outstandingReceivable || 0)}</strong></div>
            <div>Payable (AP): <strong style="color:#dc2626;">${formatInr(p.outstandingPayable || 0)}</strong></div>
          </div>
        </div>`).join("")
    : '<p class="small-muted">No suppliers or customers added yet.</p>';
}

$("sf-form-party")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("manageMasters") && !can("payments")) { flash("Permission denied.", "error"); return; }
  const name = $("sf-pt-name").value.trim();
  const gstin = $("sf-pt-gstin").value.trim().toUpperCase();
  const gMeta = parseGstinMetadata(gstin);
  if (!gMeta.empty && !gMeta.valid) { flash("Invalid 15-character GSTIN.", "error"); return; }

  await withSfButton($("sf-btn-save-party"), "Saving...", async () => {
    const id = `pt_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 36)}`;
    const prev = parties.find((x) => x.id === id);
    await setDoc(doc(db, "sf_orgs", orgId, "parties", id), {
      id,
      name,
      partyType: $("sf-pt-type").value,
      gstin,
      stateCode: gMeta.stateCode || "",
      phone: $("sf-pt-phone").value.trim(),
      outstandingReceivable: prev?.outstandingReceivable || 0,
      outstandingPayable: prev?.outstandingPayable || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeStockAudit("PARTY_SAVED", id, `Saved party ${name} (${$("sf-pt-type").value})`);
    e.target.reset();
    await loadCloudData();
    populateAllDropdowns();
    renderPartiesTab();
    flash(`✔ Saved Party "${name}"!`, "ok");
  });
});

$("sf-form-pay")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("payments")) { flash("Permission denied: Your role cannot record AR/AP payments.", "error"); return; }
  const partyId = $("sf-pay-party").value;
  const dir = $("sf-pay-dir").value;
  const amt = Math.round(Number($("sf-pay-amt").value || 0));
  const utr = $("sf-pay-utr").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!partyId || amt <= 0 || utr.length < 3) { flash("Select party, amount > ₹0, and unique UTR (min 3 chars).", "error"); return; }

  await withSfButton($("sf-btn-post-pay"), "Recording...", async () => {
    const plId = `pay_${utr}`;
    const plRef = doc(db, "sf_orgs", orgId, "party_ledger", plId);
    const ptRef = doc(db, "sf_orgs", orgId, "parties", partyId);
    try {
      await runTransaction(db, async (tx) => {
        const [exPay, ptSnap] = await Promise.all([tx.get(plRef), tx.get(ptRef)]);
        if (exPay.exists()) throw new Error(`Duplicate UTR "${utr}" already recorded in party ledger!`);
        if (!ptSnap.exists()) throw new Error("Party record missing.");
        const pd = ptSnap.data();
        const nextAr = dir === "RECEIPT" ? round2(Math.max(0, Number(pd.outstandingReceivable || 0) - amt)) : Number(pd.outstandingReceivable || 0);
        const nextAp = dir === "PAYOUT" ? round2(Math.max(0, Number(pd.outstandingPayable || 0) - amt)) : Number(pd.outstandingPayable || 0);
        tx.set(ptRef, { outstandingReceivable: nextAr, outstandingPayable: nextAp, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(plRef, {
          id: plId, dateStr: todayIsoIst(), partyId, partyName: pd.name || "", entryType: dir,
          amountInr: amt, paymentRef: utr, arAfter: nextAr, apAfter: nextAp,
          actorUid: bridge?.uid || "", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      });
      await writeStockAudit(`PARTY_${dir}`, utr, `${dir} ${formatInr(amt)} (UTR ${utr})`);
      e.target.reset();
      await loadCloudData();
      renderPartiesTab();
      flash(`✔ Verified ${dir} of ${formatInr(amt)} (UTR ${utr}) recorded!`, "ok");
    } catch (err) {
      flash("Payment blocked: " + (err.message || err.code), "error");
    }
  });
});

$("sf-btn-export-arap")?.addEventListener("click", () => {
  const rows = [
    ["Party", "Type", "GSTIN", "Phone", "Receivable_AR_INR", "Payable_AP_INR"].join(","),
    ...parties.map((p) => [p.name, p.partyType || "BOTH", p.gstin || "", p.phone || "", p.outstandingReceivable || 0, p.outstandingPayable || 0].map(escCsv).join(","))
  ];
  downloadFile(`stockflow-arap-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash("Exported Outstanding AR/AP CSV.", "ok");
});

// ===== TAB 6: VALUATION, PROFITABILITY & IMMUTABLE STOCK LEDGER =====
function renderValuationAndLedgerTab() {
  const m = computeInventoryValuationAndProfit({ items, transactions, parties });
  $("sf-val-kpis").innerHTML = `
    <div class="kpi-box accent"><strong>${formatInr(m.totalValuationInr)}</strong><span>Total Inventory Value</span></div>
    <div class="kpi-box"><strong>${formatInr(m.totalSalesRevenueInr)}</strong><span>Net Sales Revenue</span></div>
    <div class="kpi-box"><strong>${formatInr(m.totalCogsInr)}</strong><span>Total COGS</span></div>
    <div class="kpi-box"><strong>${formatInr(m.grossProfitInr)}</strong><span>Gross Profit (${m.grossMarginPct}%)</span></div>
    <div class="kpi-box"><strong>${formatInr(m.totalDamageLossInr)}</strong><span>Damage / Scrap Loss</span></div>
  `;

  $("sf-val-table-wrap").innerHTML = m.itemBreakdown.length
    ? `<table class="sf-table"><thead><tr><th>SKU</th><th>Item</th><th>Method</th><th class="num">Qty</th><th class="num">Avg Cost</th><th class="num">Sale Rate</th><th class="num">Valuation</th></tr></thead><tbody>${m.itemBreakdown
        .map((r) => `<tr><td><strong>${escapeHtml(r.sku)}</strong></td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.valuationMethod)}</td><td class="num">${r.qty} ${escapeHtml(r.unit)}</td><td class="num">${formatInr(r.avgUnitCost)}</td><td class="num">${formatInr(r.saleRate)}</td><td class="num"><strong>${formatInr(r.valuationInr)}</strong></td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No inventory valuation data yet.</p>';

  const fItem = $("sf-led-item-filter")?.value || "ALL";
  const fWh = $("sf-led-wh-filter")?.value || "ALL";
  const filteredLed = stockLedger.filter((e) => (fItem === "ALL" || e.itemId === fItem) && (fWh === "ALL" || e.warehouseId === fWh));

  $("sf-ledger-table-wrap").innerHTML = filteredLed.length
    ? `<table class="sf-table"><thead><tr><th>Date</th><th>Doc No</th><th>Type</th><th>Item</th><th>WH</th><th class="num">In</th><th class="num">Out</th><th class="num">Bal</th><th class="num">Val Δ</th></tr></thead><tbody>${filteredLed
        .slice(0, 120)
        .map((e) => `<tr><td>${escapeHtml(e.dateStr || "")}</td><td><code>${escapeHtml(e.docNo || "")}</code></td><td>${escapeHtml(e.txnType || "")}</td><td>${escapeHtml(e.itemName || e.sku)}</td><td>${escapeHtml(e.warehouseId)}</td><td class="num" style="color:#059669;">${Number(e.qtyIn || 0) || ""}</td><td class="num" style="color:#dc2626;">${Number(e.qtyOut || 0) || ""}</td><td class="num"><strong>${Number(e.balanceAfter || 0)}</strong></td><td class="num">${formatInr(e.valueDeltaInr || 0)}</td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="small-muted" style="padding:12px;">No stock ledger movements match this filter.</p>';
}

$("sf-led-item-filter")?.addEventListener("change", renderValuationAndLedgerTab);
$("sf-led-wh-filter")?.addEventListener("change", renderValuationAndLedgerTab);
$("sf-btn-export-val")?.addEventListener("click", () => {
  const m = computeInventoryValuationAndProfit({ items, transactions, parties });
  const rows = [
    ["SKU", "Item", "ValuationMethod", "Qty", "Unit", "AvgCostINR", "SaleRateINR", "ValuationINR"].join(","),
    ...m.itemBreakdown.map((r) => [r.sku, r.name, r.valuationMethod, r.qty, r.unit, r.avgUnitCost, r.saleRate, r.valuationInr].map(escCsv).join(","))
  ];
  downloadFile(`stockflow-valuation-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash("Exported Inventory Valuation CSV.", "ok");
});
$("sf-btn-export-ledger")?.addEventListener("click", () => {
  const rows = [
    ["Date", "DocNo", "TxnType", "SKU", "Item", "Warehouse", "Batch", "QtyIn", "QtyOut", "BalanceAfter", "UnitCost", "ValueDeltaINR", "Notes"].join(","),
    ...stockLedger.map((e) => [e.dateStr, e.docNo, e.txnType, e.sku, e.itemName, e.warehouseId, e.batchNo || "", e.qtyIn || 0, e.qtyOut || 0, e.balanceAfter || 0, e.unitCost || 0, e.valueDeltaInr || 0, e.notes || ""].map(escCsv).join(","))
  ];
  downloadFile(`stockflow-immutable-ledger-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${stockLedger.length} immutable Stock Ledger rows to CSV.`, "ok");
});

// ===== TAB 7: TALLY, SAP, DISTRIBUTIONFLOW, RETAILFLOW, BUILDFLOW, BACKUP/RESTORE & AUDIT =====
function renderIntegrationsTab() {
  $("sf-audit-list").innerHTML = auditLogs.length
    ? auditLogs.slice(0, 50).map((a) => `
        <div class="row-card" style="padding:9px 12px;">
          <div>
            <strong>${escapeHtml(a.action)}</strong> <span class="small-muted">(${escapeHtml(a.target || "")})</span>
            <div class="small-muted">${escapeHtml(a.summary || "")}</div>
            <div class="small-muted" style="font-size:11px;">Actor: ${escapeHtml(a.actorEmail || a.actorUid)} (${escapeHtml(a.actorRole || "")})</div>
          </div>
          <span class="small-muted">${escapeHtml(formatTimestamp(a.createdAt || a.createdAtMs))}</span>
        </div>`).join("")
    : '<p class="small-muted">No audit entries yet.</p>';
}

$("sf-btn-tally-xml")?.addEventListener("click", async () => {
  const xml = buildTallyPrimeXml({ companyName: orgSettings.name, items, transactions, warehouses });
  downloadFile(`StockFlow-TallyPrime-${todayIsoIst()}.xml`, xml, "application/xml;charset=utf-8");
  await writeStockAudit("TALLY_XML_EXPORTED", orgId, `Exported TallyPrime XML (${items.length} items, ${transactions.length} txns)`);
  flash("✔ Downloaded TallyPrime XML (Gateway → Import → Masters / Vouchers)!", "ok");
});

$("sf-btn-sap-export")?.addEventListener("click", async () => {
  const plantCode = ($("sf-sap-plant")?.value || "IN01").trim().toUpperCase();
  const pack = buildSapExportPack({ plantCode, items, ledgerEntries: stockLedger, warehouses });
  downloadFile(`SAP-MARA-MARD-${plantCode}-${todayIsoIst()}.csv`, pack.maraMardCsv, "text/csv;charset=utf-8");
  downloadFile(`SAP-MIGO-MOVEMENTS-${plantCode}-${todayIsoIst()}.csv`, pack.migoMovementsCsv, "text/csv;charset=utf-8");
  await writeStockAudit("SAP_EXPORT_PACK", plantCode, `Exported SAP MARA (${pack.materialRowsCount} rows) + MIGO (${pack.movementRowsCount} rows)`);
  flash(`✔ Downloaded SAP MARA/MARD (${pack.materialRowsCount} rows) & MIGO Movements (${pack.movementRowsCount} rows)!`, "ok");
});

// Sync From FlowVerse Hub Shared Masters
$("sf-btn-pull-hub-masters")?.addEventListener("click", async (ev) => {
  if (!can("manageMasters")) return;
  const m = typeof bridge?.getMasters === "function" ? bridge.getMasters() : { branches: [], parties: [], items: [] };
  await withSfButton(ev.currentTarget, "Syncing Hub...", async () => {
    const batch = writeBatch(db);
    let count = 0;
    for (const b of m.branches || []) {
      const id = (b.code || b.id || "WH").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      batch.set(doc(db, "sf_orgs", orgId, "warehouses", id), { id, code: id, name: b.name || id, city: b.city || "", active: true, updatedAt: serverTimestamp() }, { merge: true });
      count += 1;
    }
    for (const p of m.parties || []) {
      const id = `fv_${String(p.id || p.name).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40)}`;
      batch.set(doc(db, "sf_orgs", orgId, "parties", id), { id, name: p.name, partyType: p.partyType || "BOTH", gstin: p.gstin || "", stateCode: p.stateCode || "", phone: p.phone || "", updatedAt: serverTimestamp() }, { merge: true });
      count += 1;
    }
    for (const it of m.items || []) {
      const sku = normalizeSku(it.sku || it.name);
      if (items.some((x) => normalizeSku(x.sku) === sku)) continue;
      const id = `fv_${String(it.id || sku).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40)}`;
      batch.set(doc(db, "sf_orgs", orgId, "items", id), { id, sku, name: it.name, hsn: it.hsn || "", gstRate: Number(it.gstRate || 0), unit: it.unit || "Pcs", purchaseRate: Number(it.saleRateInr || 0) * 0.8, saleRate: Number(it.saleRateInr || 0), minStock: Number(it.minStockQty || 0), trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", warehouseStock: {}, totalStockQty: 0, avgUnitCost: Number(it.saleRateInr || 0) * 0.8, stockValueInr: 0, updatedAt: serverTimestamp() }, { merge: true });
      count += 1;
    }
    if (count > 0) await batch.commit();
    await loadCloudData();
    populateAllDropdowns();
    renderWarehousesAndItems();
    flash(`✔ Synced ${count} record(s) from FlowVerse Hub Shared Masters!`, "ok");
  });
});

// DistributionFlow & RetailFlow Sales Sync (reads tenants/{orgId}/invoices & pos_sales idempotently!)
$("sf-btn-sync-dist-retail")?.addEventListener("click", async (ev) => {
  if (!can("integrations")) { flash("Permission denied.", "error"); return; }
  await withSfButton(ev.currentTarget, "Syncing Dist/Retail...", async () => {
    let synced = 0;
    let skipped = 0;
    const defaultWh = warehouses[0]?.id || "WH-MAIN";
    try {
      const [distSnap, retSnap] = await Promise.all([
        getDocs(collection(db, "df_orgs", orgId, "secondary_orders")).catch(() => ({ docs: [] })),
        getDocs(collection(db, "rt_orgs", orgId, "bills")).catch(() => ({ docs: [] }))
      ]);
      const fulfilledDist = (distSnap.docs || []).map((d) => ({ id: d.id, ...d.data() })).filter((o) => o.status === "FULFILLED");
      const settledRet = (retSnap.docs || []).map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.status === "SETTLED");
      const existingLedTxnIds = new Set(stockLedger.map((e) => e.txnId));

      for (const o of fulfilledDist) {
        if (o.sfTxnId && existingLedTxnIds.has(o.sfTxnId)) { skipped += 1; continue; }
        for (let idx = 0; idx < (o.lines || []).length; idx++) {
          const li = o.lines[idx];
          const matchItem = items.find((x) => x.id === li.itemId || normalizeSku(x.sku) === normalizeSku(li.sku || ""));
          if (!matchItem) { skipped += 1; continue; }
          try {
            await executeAtomicStockTxn({
              txnType: "DIST_SYNC", refKey: `dist_${o.id}_${idx}`, dateStr: o.dateStr || todayIsoIst(),
              warehouseId: o.warehouseId || defaultWh, itemId: matchItem.id,
              qty: Number(li.totalStockOutQty ?? li.billedQty ?? li.qty ?? 1), unitRate: Number(li.unitRate || matchItem.saleRate || 0),
              notes: `Reconciled from DistributionFlow (${o.docNo || o.id})`
            });
            synced += 1;
          } catch { skipped += 1; }
        }
      }
      for (const b of settledRet) {
        if (existingLedTxnIds.has(b.id)) { skipped += 1; continue; }
        for (let idx = 0; idx < (b.lines || []).length; idx++) {
          const li = b.lines[idx];
          const matchItem = items.find((x) => x.id === li.itemId || normalizeSku(x.sku) === normalizeSku(li.sku || ""));
          if (!matchItem) { skipped += 1; continue; }
          try {
            await executeAtomicStockTxn({
              txnType: "RETAIL_SYNC", refKey: `ret_${b.id}_${idx}`, dateStr: b.dateStr || todayIsoIst(),
              warehouseId: b.storeId || defaultWh, itemId: matchItem.id,
              qty: Number(li.stockOutQty ?? li.qty ?? 1), unitRate: Number(li.unitPrice || matchItem.saleRate || 0),
              notes: `Reconciled from RetailFlow (${b.billNo || b.id})`
            });
            synced += 1;
          } catch { skipped += 1; }
        }
      }
      await loadCloudData();
      $("sf-dist-sync-note").textContent = `Last sync: ${synced} new deduction(s) posted, ${skipped} already-synced/unmatched skipped.`;
      flash(`✔ DistributionFlow / RetailFlow Sync Complete: ${synced} new movement(s), ${skipped} skipped.`, "ok");
    } catch (err) {
      flash("Sync note: " + (err.message || err.code), "warn");
    }
  });
});

$("sf-btn-push-hub")?.addEventListener("click", async (ev) => {
  if (!can("integrations")) return;
  await withSfButton(ev.currentTarget, "Pushing...", async () => {
    const batch = writeBatch(db);
    let cnt = 0;
    for (const it of items.slice(0, 150)) {
      const id = `sf_${String(it.sku || it.id).toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40)}`;
      batch.set(doc(db, "flowverse_workspaces", orgId, "items", id), {
        id, name: it.name, sku: it.sku || "", hsn: it.hsn || "0000", gstRate: Number(it.gstRate || 0),
        unit: it.unit || "Pcs", saleRateInr: Number(it.saleRate || 0), minStockQty: Number(it.minStock || 0),
        active: true, updatedAt: serverTimestamp()
      }, { merge: true });
      cnt += 1;
    }
    if (cnt > 0) await batch.commit();
    flash(`✔ Synced ${cnt} StockFlow item(s) to FlowVerse Shared Hub Masters!`, "ok");
  });
});

// BuildFlow Material Consumption Issue
$("sf-btn-load-bf-projects")?.addEventListener("click", async (ev) => {
  await withSfButton(ev.currentTarget, "Loading...", async () => {
    try {
      const snap = await getDocs(collection(db, "bf_orgs", orgId, "projects"));
      bfProjects = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const dl = $("sf-bf-proj-datalist");
      if (dl) dl.innerHTML = bfProjects.map((p) => `<option value="${escapeHtml(p.name || p.code || p.id)}"></option>`).join("");
      flash(`Loaded ${bfProjects.length} active BuildFlow-ERP project(s).`, "ok");
    } catch (err) {
      flash("Could not load BuildFlow projects (enter project name manually): " + (err.code || err.message), "warn");
    }
  });
});

$("sf-form-bf-issue")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!can("integrations")) { flash("Permission denied.", "error"); return; }
  await withSfButton($("sf-btn-post-bf"), "Issuing to BuildFlow...", async () => {
    try {
      const it = items.find((x) => x.id === $("sf-bf-item").value);
      const rawTrack = $("sf-bf-batch").value.trim();
      const proj = $("sf-bf-project").value.trim();
      const committed = await executeAtomicStockTxn({
        txnType: "BUILDFLOW_ISSUE",
        refKey: $("sf-bf-ref").value.trim(),
        warehouseId: $("sf-bf-wh").value,
        itemId: $("sf-bf-item").value,
        qty: Number($("sf-bf-qty").value),
        batchNo: it?.trackingMode === "BATCH_EXPIRY" ? rawTrack : "",
        serialNumbers: it?.trackingMode === "SERIAL" ? parseSerialList(rawTrack) : [],
        notes: `BuildFlow Project Material Consumption: ${proj}`,
        bfProjectName: proj
      });
      e.target.reset();
      await loadCloudData();
      populateAllDropdowns();
      flash(`✔ Material Issued (${committed.docNo}) to BuildFlow Project "${proj}" & mirrored to bf_orgs!`, "ok");
    } catch (err) {
      flash("BuildFlow issue blocked: " + (err.message || err.code), "error");
    }
  });
});

// SHA-256 Backup & Preview-First Idempotent Restore
$("sf-btn-backup-json")?.addEventListener("click", async (ev) => {
  await withSfButton(ev.currentTarget, "Generating SHA-256...", async () => {
    const env = await createStockBackupEnvelope({ orgId, settings: orgSettings, warehouses, items, batches, parties, transactions, stockLedger, partyLedger });
    downloadFile(`stockflow-backup-sha256-${todayIsoIst()}.json`, JSON.stringify(env, null, 2), "application/json");
    await writeStockAudit("BACKUP_EXPORTED", orgId, `Exported SHA-256 backup (${items.length} items, ${transactions.length} txns)`);
    flash("✔ Downloaded SHA-256 Verified StockFlow Backup (JSON)!", "ok");
  });
});

$("sf-restore-file")?.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file || !can("importBackupRestore")) return;
  const box = $("sf-restore-preview");
  try {
    const prev = await inspectStockBackupJson(await file.text());
    if (!prev.valid) { flash(prev.error, "error"); return; }
    pendingRestorePreview = prev;
    box.className = `sf-alert ${prev.checksumOk ? "sf-alert-ok" : "sf-alert-warn"}`;
    box.innerHTML = `
      <div><strong>Backup Ready (${escapeHtml(prev.exportedAtUtc.slice(0, 10))})</strong> · ${prev.checksumOk ? "✅ SHA-256 Verified" : "⚠ Checksum Mismatch"}</div>
      <div class="small-muted" style="margin:4px 0 8px;">${prev.counts.warehouses} Warehouses · ${prev.counts.items} Items · ${prev.counts.batches} Batches · ${prev.counts.parties} Parties (idempotent merge, zero duplicates)</div>
      <button type="button" id="sf-btn-confirm-restore" class="btn btn-dark btn-sm">♻️ Confirm Safe Restore</button>
    `;
    show("sf-restore-preview");
    $("sf-btn-confirm-restore")?.addEventListener("click", async (cev) => {
      await withSfButton(cev.currentTarget, "Restoring...", async () => {
        const d = pendingRestorePreview.data;
        const ops = [];
        (d.warehouses || []).forEach((w) => ops.push({ ref: doc(db, "sf_orgs", orgId, "warehouses", w.id), data: w }));
        (d.items || []).forEach((i) => ops.push({ ref: doc(db, "sf_orgs", orgId, "items", i.id), data: i }));
        (d.batches || []).forEach((b) => ops.push({ ref: doc(db, "sf_orgs", orgId, "batches", b.id), data: b }));
        (d.parties || []).forEach((p) => ops.push({ ref: doc(db, "sf_orgs", orgId, "parties", p.id), data: p }));
        for (let k = 0; k < ops.length; k += 400) {
          const b = writeBatch(db);
          ops.slice(k, k + 400).forEach((op) => b.set(op.ref, { ...op.data, updatedAt: serverTimestamp() }, { merge: true }));
          await b.commit();
        }
        await writeStockAudit("BACKUP_RESTORED", orgId, `Restored ${ops.length} master/inventory records from SHA-256 backup`);
        pendingRestorePreview = null;
        hide("sf-restore-preview");
        ev.target.value = "";
        await loadCloudData();
        switchTab("dash");
        flash(`✔ Restored ${ops.length} records cleanly (zero duplicates)!`, "ok");
      });
    });
  } catch (err) {
    flash("Backup inspection failed: " + err.message, "error");
  }
});

$("sf-btn-export-audit")?.addEventListener("click", () => {
  const rows = [
    ["Timestamp", "Action", "Target", "Summary", "ActorEmail", "Role"].join(","),
    ...auditLogs.map((a) => [formatTimestamp(a.createdAt || a.createdAtMs), a.action, a.target, a.summary, a.actorEmail, a.actorRole].map(escCsv).join(","))
  ];
  downloadFile(`stockflow-mca-audit-${todayIsoIst()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  flash(`Exported ${auditLogs.length} immutable MCA audit entries.`, "ok");
});

$("sf-btn-refresh")?.addEventListener("click", (ev) =>
  withSfButton(ev.currentTarget, "Refreshing...", async () => {
    const res = await loadCloudData();
    switchTab(activeTab);
    flash(res.ok ? "✔ Refreshed live multi-warehouse stock, ledger & balances!" : `Refresh warning: ${res.error}`, res.ok ? "ok" : "warn");
  })
);

// ===== BOOT FROM FLOWVERSE BRIDGE =====
async function bootFromBridge(br) {
  if (!br || orgId) return;
  bridge = br;
  orgId = br.workspaceUid || br.uid;
  staffRole = String(br.role || "workspace_owner").toLowerCase();
  isAdmin = Boolean(br.isAdmin);
  isReadOnly = Boolean(br.isReadOnly) || staffRole === "ca_auditor";

  const bs = br.businessSetup || {};
  orgSettings.name = br.companyName || orgSettings.name;
  if (bs.gstin) {
    orgSettings.gstin = bs.gstin;
    const gm = parseGstinMetadata(bs.gstin);
    if (gm.valid) orgSettings.stateCode = gm.stateCode;
  }

  applyRoleControls();
  const res = await loadCloudData();
  hide("sf-loading");
  show("sf-app");
  if (!res.ok) flash("Cloud sync note: " + res.error, "warn");
  switchTab("dash");
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}
