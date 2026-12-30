// CRMSFlow — Commercial-Grade Indian CRM Live Runtime (v34.0.0)
// Reuses existing FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & `FlowVerseBridge` SSO.
// Isolated tenant collections under `cr_orgs/{workspaceUid}` — zero modification to other apps' ledgers.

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
  WORKSPACE_STAFF_ROLES
} from "/firebase-config.js";
import {
  isLikelyOfflineError,
  enqueueOfflineOp,
  listOfflineOps,
  removeOfflineOp,
  mountOfflineQueuePill
} from "/flowverse-offline-queue.js";
import {
  CRM_VERSION,
  CRM_SHORT_VERSION,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_CUSTOMER_CATEGORIES,
  DEFAULT_LEAD_SOURCES,
  DEFAULT_LOST_REASONS,
  DEFAULT_FOLLOWUP_TEMPLATES,
  FLOWVERSE_CRM_INTEGRATIONS,
  round2,
  escapeHtml,
  formatInr,
  todayIsoIst,
  normalizePhone10,
  normalizeEmail,
  buildDeterministicCrmKey,
  buildCanonicalCustomerKey,
  parseGstinInfo,
  hasCrmPermission,
  getMaxQuotationDiscountPct,
  findDuplicates,
  computeLeadScore,
  computeLeadAgeing,
  classifyFollowUpStatus,
  computeNextRecurringDate,
  computeQuotationTotals,
  renderQuotationPdfHtml,
  verifyQuotationStockAvailability,
  buildOrderConversionIdempotencyId,
  canSendMarketing,
  buildWhatsAppClickLink,
  buildDpdpAnonymizedCustomerPatch,
  evaluateTicketSla,
  buildConsentSafeCampaignAudience,
  rowsToCsv,
  parseCsvText,
  buildExcelSpreadsheetMl,
  computeCrmAnalytics
} from "/crm/crm-engine.js";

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
let callerEmail = "";
let callerUid = "";
let workingMode = "SIMPLE";
let offlineCtrl = null;
let quoteDraftLines = [];

// Cloud Data State
let orgDoc = {};
let customers = [];
let leads = [];
let opportunities = [];
let tasks = [];
let quotations = [];
let ordersRef = [];
let commLogs = [];
let tickets = [];
let targets = [];
let campaigns = [];
let auditLogs = [];
let sfCatalogue = [];
let hrSalesReps = [];

function can(permKey) {
  return hasCrmPermission(staffRole, permKey, isAdmin);
}

function flash(msg, type = "info") {
  const stack = $("cr-toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  el.className = `cr-toast ${safe}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => { el.remove(); }, safe === "error" ? 6500 : 4200);
}

async function withCrBtn(btn, busyText, fn) {
  if (btn && btn.dataset.crBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.crBusy = "1";
    btn.disabled = true;
    if (busyText) btn.textContent = busyText;
  }
  try {
    return await fn();
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const friendly = code.includes("permission")
      ? "Permission denied by Firestore Security Rules for your role or subscription."
      : isLikelyOfflineError(err)
      ? "Device is offline. Action was not falsely marked saved."
      : (err?.message || err?.code || "Unexpected error");
    flash(`Action failed: ${friendly}`, "error");
  } finally {
    if (btn) {
      btn.dataset.crBusy = "";
      btn.disabled = false;
      if (orig) btn.textContent = orig;
    }
  }
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function addDaysIso(days) {
  const dt = new Date(Date.now() + 330 * 60 * 1000 + Number(days || 0) * 86400000);
  return dt.toISOString().slice(0, 10);
}

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

function openPrintableHtml(html, fallbackName) {
  try {
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);
    const idoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (idoc) {
      idoc.open();
      idoc.write(html);
      idoc.close();
      setTimeout(() => {
        try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
        setTimeout(() => iframe.remove(), 2000);
      }, 260);
      return;
    }
    iframe.remove();
  } catch {}
  downloadBlob(fallbackName, html, "text/html;charset=utf-8");
  flash("Could not open print dialog — downloaded printable HTML instead.", "warn");
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(String(text || ""));
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function writeCrAudit(action, target, details) {
  if (!orgId || isReadOnly) return;
  try {
    await addDoc(collection(db, "cr_orgs", orgId, "audit_logs"), {
      action, target: String(target || ""), details: String(details || ""),
      actorUid: callerUid, actorEmail: callerEmail, actorRole: staffRole,
      createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[CRMSFlow Audit]", err);
  }
}

async function writeConsentLog(customerId, customerName, serviceConsent, marketingConsent, unsubscribed, note) {
  if (!orgId || isReadOnly) return;
  try {
    await addDoc(collection(db, "cr_orgs", orgId, "consent_logs"), {
      customerId, customerName,
      serviceConsent: Boolean(serviceConsent),
      marketingConsent: Boolean(marketingConsent),
      unsubscribed: Boolean(unsubscribed),
      note: String(note || ""),
      actorUid: callerUid, actorEmail: callerEmail,
      createdAtMs: Date.now(), createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[CRMSFlow Consent Log]", err);
  }
}

// ==============================================================================
// TABS & SIMPLE / GROWTH / ENTERPRISE MODE
// ==============================================================================
const TABS = ["dash", "leads", "pipe", "tasks", "cust", "quotes", "comms", "tickets", "team", "camp", "reports", "setup"];

function switchTab(tabKey) {
  for (const t of TABS) {
    const btn = $(`ctab-${t}`);
    const pane = $(`cpane-${t}`);
    if (btn) btn.classList.toggle("active", t === tabKey);
    if (pane) pane.classList.toggle("hidden", t !== tabKey);
  }
  renderActiveTab(tabKey);
}

function getActiveTabKey() {
  const active = document.querySelector(".cr-tab.active");
  return active ? active.id.replace(/^ctab-/, "") : "dash";
}

function applyWorkingMode(mode) {
  const m = ["SIMPLE", "GROWTH", "ENTERPRISE"].includes(String(mode || "").toUpperCase())
    ? String(mode).toUpperCase()
    : "SIMPLE";
  workingMode = m;
  try { localStorage.setItem(`fv_crm_mode_${orgId || "def"}`, m); } catch {}

  const labels = { SIMPLE: "🟢 Simple Mode", GROWTH: "🔵 Growth Mode", ENTERPRISE: "🟣 Enterprise Mode" };
  if ($("cr-mode-label")) $("cr-mode-label").textContent = labels[m];
  document.querySelectorAll(".cr-mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === m));

  const simpleHidden = new Set(["ctab-comms", "ctab-tickets", "ctab-team", "ctab-camp", "ctab-setup"]);
  const growthHidden = new Set(["ctab-camp"]);
  for (const el of document.querySelectorAll(".cr-tab")) {
    const hideIt = (m === "SIMPLE" && simpleHidden.has(el.id)) || (m === "GROWTH" && growthHidden.has(el.id));
    el.classList.toggle("hidden", hideIt);
  }
  if (staffRole === "crm_support" && !isAdmin) {
    for (const el of document.querySelectorAll(".cr-tab")) {
      const keep = ["ctab-dash", "ctab-tickets", "ctab-cust", "ctab-comms", "ctab-tasks"].includes(el.id);
      el.classList.toggle("hidden", !keep);
    }
  }
}

// ==============================================================================
// LOAD TENANT DATA FROM `cr_orgs/{orgId}` + OPTIONAL READ-ONLY ERP LINKS
// ==============================================================================
async function safeCol(colName, rootCol = "cr_orgs") {
  try {
    const snap = await getDocs(collection(db, rootCol, orgId, colName));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return [];
  }
}

async function loadOptionalIntegrations() {
  const enabledApps = bridge?.enabledApps || [];
  const cfg = orgDoc.integrations || {};
  if (enabledApps.includes("stock") && cfg.stock !== false) {
    sfCatalogue = await safeCol("items", "sf_orgs");
  } else {
    sfCatalogue = [];
  }
  if (enabledApps.includes("hrms") && cfg.hrms !== false) {
    const emps = await safeCol("employees", "hr_orgs");
    hrSalesReps = emps.filter((e) => String(e.status || "ACTIVE").toUpperCase() === "ACTIVE");
  } else {
    hrSalesReps = [];
  }
}

async function loadCloudData() {
  if (!orgId) return;
  try {
    const rootSnap = await getDoc(doc(db, "cr_orgs", orgId)).catch(() => null);
    orgDoc = rootSnap && rootSnap.exists() ? rootSnap.data() : {
      name: bridge?.companyName || "My Business",
      gstin: bridge?.businessSetup?.gstin || "",
      stateCode: bridge?.businessSetup?.gstStateCode || "",
      city: bridge?.businessSetup?.city || "",
      state: bridge?.businessSetup?.state || "",
      approvalThresholdInr: 100000,
      retentionMonths: 36,
      integrations: { stock: true, hrms: true, distribution: true, retail: true, build: true, restaurant: true }
    };

    const [cu, ld, op, tk, qt, orRef, cm, tkt, tg, cmp, aud] = await Promise.all([
      safeCol("customers"),
      safeCol("leads"),
      safeCol("opportunities"),
      safeCol("tasks"),
      safeCol("quotations"),
      safeCol("orders_ref"),
      safeCol("comm_logs"),
      safeCol("tickets"),
      safeCol("targets"),
      safeCol("campaigns"),
      safeCol("audit_logs")
    ]);

    customers = cu.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    leads = ld.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    opportunities = op.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    tasks = tk.sort((a, b) => String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")));
    quotations = qt.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    ordersRef = orRef.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    commLogs = cm.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    tickets = tkt.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    targets = tg;
    campaigns = cmp.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    auditLogs = aud.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    if (!rootSnap?.exists() && !isReadOnly) {
      await setDoc(doc(db, "cr_orgs", orgId), {
        id: orgId, orgId, ownerUid: orgId, workspaceUid: orgId,
        name: orgDoc.name, gstin: orgDoc.gstin || "", stateCode: orgDoc.stateCode || "",
        approvalThresholdInr: 100000, retentionMonths: 36, version: CRM_VERSION,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});
    }

    await loadOptionalIntegrations();
    populateSelectors();
    updateTopbarAndAlerts();
  } catch (err) {
    console.warn("[CRMSFlow Load]", err);
  }
}

function updateTopbarAndAlerts() {
  if ($("cr-brand-name")) {
    $("cr-brand-name").innerHTML = `${escapeHtml(orgDoc.name || bridge?.companyName || "CRMSFlow")} — CRMSFlow <span class="cr-ver-chip">${CRM_SHORT_VERSION}</span>`;
  }
  const roleLabel = isAdmin ? "SUPER ADMIN" : (WORKSPACE_STAFF_ROLES[staffRole]?.label || staffRole).split(" ")[0].toUpperCase();
  if ($("cr-role-pill")) $("cr-role-pill").textContent = roleLabel;
  if ($("cr-conn-pill")) {
    const on = navigator.onLine !== false;
    $("cr-conn-pill").textContent = on ? "● Online" : "● Offline";
    $("cr-conn-pill").className = `cr-pill ${on ? "ok" : "warn"}`;
  }
  if (isReadOnly) show("cr-ro-banner"); else hide("cr-ro-banner");

  const stats = computeCrmAnalytics({ customers, leads, opportunities, tasks, quotations, tickets, ordersRef, targets });
  const badge = $("ccnt-overdue");
  if (badge) {
    badge.textContent = String(stats.overdueFollowUps);
    badge.classList.toggle("hidden", stats.overdueFollowUps === 0);
  }
  if (stats.overdueFollowUps > 0) {
    if ($("cr-overdue-text")) {
      $("cr-overdue-text").textContent = `⚠️ ${stats.overdueFollowUps} overdue follow-up(s) (${stats.escalatedFollowUps} escalated) — complete or reschedule so no customer is missed.`;
    }
    show("cr-overdue-banner");
  } else {
    hide("cr-overdue-banner");
  }
  if ($("cr-qa-tasks")) $("cr-qa-tasks").textContent = `${stats.pendingFollowUps} pending · ${stats.overdueFollowUps} overdue`;
  if ($("cr-qa-pipe")) $("cr-qa-pipe").textContent = `${formatInr(stats.pipelineValueInr)} (${stats.openOppsCount} open)`;
  if ($("cr-qa-cust")) $("cr-qa-cust").textContent = `${stats.activeCustomers} active customer(s)`;
  if ($("cr-qa-tkt")) $("cr-qa-tkt").textContent = `${stats.totalTickets - stats.resolvedTickets} open · ${stats.breachedTickets} SLA breach`;
}

function fillSelect(id, opts, placeholder = "— Select —") {
  const el = $(id);
  if (!el) return;
  const prev = el.value;
  el.innerHTML = (placeholder ? `<option value="">${escapeHtml(placeholder)}</option>` : "") +
    opts.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
  if (prev && opts.some((o) => o.value === prev)) el.value = prev;
}

function populateSelectors() {
  const custOpts = customers.filter((c) => !c.anonymized).map((c) => ({ value: c.id, label: `${c.name}${c.phone ? ` (${c.phone})` : ""}` }));
  const custAndLeadOpts = [
    ...custOpts,
    ...leads.filter((l) => l.status !== "CONVERTED").map((l) => ({ value: `lead:${l.id}`, label: `[Lead] ${l.name}` }))
  ];
  fillSelect("cr-ld-source", DEFAULT_LEAD_SOURCES.map((s) => ({ value: s, label: s })), "");
  fillSelect("cr-ld-lost", DEFAULT_LOST_REASONS.map((s) => ({ value: s, label: s })), "— None —");
  fillSelect("cr-cu-cat", DEFAULT_CUSTOMER_CATEGORIES.map((s) => ({ value: s, label: s })), "");
  fillSelect("cr-ca-cat", DEFAULT_CUSTOMER_CATEGORIES.map((s) => ({ value: s, label: s })), "All Categories");
  fillSelect("cr-op-stage", DEFAULT_PIPELINE_STAGES.map((s) => ({ value: s.id, label: `${s.label} (${s.probabilityPct}%)` })), "");
  fillSelect("cr-op-cust", custOpts, "Select Customer...");
  fillSelect("cr-tk-cust", custAndLeadOpts, "General / Select Account");
  fillSelect("cr-qt-cust", custOpts, "Select Customer...");
  fillSelect("cr-cm-cust", custOpts, "Select Customer...");
  fillSelect("cr-tkt-cust", custOpts, "Select Customer...");

  const reps = new Set([callerEmail, ...hrSalesReps.map((e) => e.name), ...targets.map((t) => t.salesperson), ...leads.map((l) => l.assignedTo)].filter(Boolean));
  if ($("cr-rep-datalist")) {
    $("cr-rep-datalist").innerHTML = [...reps].map((r) => `<option value="${escapeHtml(r)}"></option>`).join("");
  }
  if ($("cr-sku-datalist")) {
    $("cr-sku-datalist").innerHTML = sfCatalogue.map((it) => `<option value="${escapeHtml(it.name)}">${escapeHtml(it.sku || "")} · ₹${it.saleRate || 0} (Avail: ${it.totalStockQty || 0})</option>`).join("");
  }
}

// ==============================================================================
// MODULE RENDERERS (A-K)
// ==============================================================================
function renderDashboard() {
  const stats = computeCrmAnalytics({ customers, leads, opportunities, tasks, quotations, tickets, ordersRef, targets });
  const kpis = [
    { lbl: "Active Customers", val: String(stats.activeCustomers), sub: `Total ${stats.totalCustomers} · Ret. ${stats.retentionPct}%`, cls: "" },
    { lbl: "New / Total Leads", val: `${stats.newLeads} / ${stats.totalLeads}`, sub: `Conv: ${stats.leadConversionPct}%`, cls: "purple" },
    { lbl: "Open Pipeline", val: formatInr(stats.pipelineValueInr), sub: `Weighted: ${formatInr(stats.weightedForecastInr)}`, cls: "sky" },
    { lbl: "Won Deals Value", val: formatInr(stats.wonValueInr), sub: `${stats.wonOppsCount} won · ${stats.lostOppsCount} lost`, cls: "ok" },
    { lbl: "Follow-Ups Due", val: String(stats.pendingFollowUps), sub: `${stats.overdueFollowUps} overdue (${stats.escalatedFollowUps} esc)`, cls: stats.overdueFollowUps > 0 ? "err" : "orange" },
    { lbl: "Quotations Conv.", val: `${stats.quoteConversionPct}%`, sub: `${stats.convertedQuotes}/${stats.totalQuotations} · Orders ${formatInr(stats.reconciledOrderValueInr)}`, cls: "ok" }
  ];
  if ($("cr-kpi-grid")) {
    $("cr-kpi-grid").innerHTML = kpis.map((k) =>
      `<div class="cr-kpi ${k.cls}"><div class="cr-kpi-lbl">${escapeHtml(k.lbl)}</div><div class="cr-kpi-val">${escapeHtml(k.val)}</div><div class="cr-kpi-sub">${escapeHtml(k.sub)}</div></div>`
    ).join("");
  }
  const openTasks = tasks.filter((t) => t.status !== "COMPLETED").slice(0, 7);
  if ($("cr-dash-tasks-list")) {
    $("cr-dash-tasks-list").innerHTML = openTasks.length
      ? openTasks.map((t) => {
          const st = classifyFollowUpStatus(t);
          const tagCls = st.state === "OVERDUE" ? "err" : st.state === "DUE_TODAY" ? "warn" : "info";
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#F8FAFC;font-size:12px;">
            <div><strong>${escapeHtml(t.title)}</strong><div class="cr-muted">${escapeHtml(t.accountName || "")} · Due ${escapeHtml(t.dueDate)} · ${escapeHtml(t.type)}</div></div>
            <span class="tag ${tagCls}">${st.state === "OVERDUE" ? `OVERDUE ${st.overdueDays}d` : st.state}</span>
          </div>`;
        }).join("")
      : `<p class="cr-muted">All caught up! No pending follow-ups.</p>`;
  }
}

function renderLeads() {
  const q = ($("cr-lead-search")?.value || "").trim().toLowerCase();
  const list = leads.filter((l) => !q || `${l.name} ${l.phone} ${l.email} ${l.source} ${l.assignedTo}`.toLowerCase().includes(q));
  const tbody = $("cr-lead-tbody");
  if (!tbody) return;
  tbody.innerHTML = list.length
    ? list.map((l) => {
        const sc = computeLeadScore(l);
        const age = computeLeadAgeing(l);
        const wa = buildWhatsAppClickLink(l.phone, `Namaste ${l.name}, following up on your enquiry with ${orgDoc.name || "our team"}.`);
        return `<tr>
          <td><strong>${escapeHtml(l.name)}</strong><div class="cr-muted">${escapeHtml(l.phone || "")} ${escapeHtml(l.email || "")}</div></td>
          <td>${escapeHtml(l.source || "—")}</td>
          <td class="num">${formatInr(l.estimatedValueInr || 0)}</td>
          <td class="num"><span class="tag ${sc >= 70 ? "ok" : sc >= 40 ? "info" : "warn"}">${sc}/100</span></td>
          <td><span class="tag ${age.bucket === "CRITICAL" ? "err" : age.bucket === "STALE" ? "warn" : "ok"}">${age.ageDays}d (${age.bucket})</span></td>
          <td>${escapeHtml(l.assignedTo || "—")}</td>
          <td><span class="tag ${l.status === "CONVERTED" ? "ok" : l.status === "LOST" ? "err" : "purple"}">${escapeHtml(l.status || "NEW")}</span></td>
          <td><div class="btn-row">
            ${l.status !== "CONVERTED" && can("manageLeads") ? `<button type="button" class="btn btn-ok btn-sm" data-ld-conv="${escapeHtml(l.id)}">Convert →</button>` : ""}
            ${wa ? `<a class="btn btn-wa btn-sm" href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer">WA</a>` : ""}
          </div></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="8" class="cr-muted" style="text-align:center;padding:16px;">No leads yet. Add your first enquiry above in under 1 minute or click <strong>✨ Load Sample CRM</strong> on Dashboard.</td></tr>`;

  tbody.querySelectorAll("[data-ld-conv]").forEach((btn) => {
    btn.addEventListener("click", () => withCrBtn(btn, "Converting...", async () => {
      const ld = leads.find((x) => x.id === btn.dataset.ldConv);
      if (!ld) return;
      const custId = buildCanonicalCustomerKey({ gstin: ld.gstin, phone: ld.phone, email: ld.email, name: ld.name });
      const oppId = buildDeterministicCrmKey("opp", `${ld.id}_conv`);
      const batch = writeBatch(db);
      batch.set(doc(db, "cr_orgs", orgId, "customers", custId), {
        id: custId, name: ld.name, phone: ld.phone || "", email: ld.email || "", gstin: ld.gstin || "",
        segment: ld.gstin ? "B2B" : "B2C", category: ld.gstin ? "B2B Distributor / Dealer" : "B2C Individual Customer",
        owner: ld.assignedTo || callerEmail, status: "ACTIVE", serviceConsent: true, marketingConsent: false,
        unsubscribed: false, sourceLeadId: ld.id, updatedAt: serverTimestamp()
      }, { merge: true });
      batch.set(doc(db, "cr_orgs", orgId, "opportunities", oppId), {
        id: oppId, title: `${ld.name} — Enquiry`, customerId: custId, customerName: ld.name,
        valueInr: Number(ld.estimatedValueInr || 0), stage: "QUALIFIED", probabilityPct: 35,
        closeDate: addDaysIso(14), owner: ld.assignedTo || callerEmail, sourceLeadId: ld.id,
        createdAtMs: Date.now(), updatedAt: serverTimestamp()
      }, { merge: true });
      batch.set(doc(db, "cr_orgs", orgId, "leads", ld.id), {
        status: "CONVERTED", convertedCustomerId: custId, convertedOppId: oppId, updatedAt: serverTimestamp()
      }, { merge: true });
      await batch.commit();
      await writeCrAudit("LEAD_CONVERTED", ld.id, `Converted ${ld.name} -> Customer ${custId} + Deal ${oppId}`);
      await loadCloudData();
      renderLeads();
      flash(`✔ Lead "${ld.name}" converted to Customer & added to Sales Pipeline (zero duplicates)!`, "ok");
    }));
  });
}

function renderPipeline() {
  const board = $("cr-kanban-board");
  if (!board) return;
  const openVal = round2(opportunities.filter((o) => !["WON", "LOST"].includes(o.stage)).reduce((s, o) => s + Number(o.valueInr || 0), 0));
  const wVal = round2(opportunities.filter((o) => !["WON", "LOST"].includes(o.stage)).reduce((s, o) => s + Number(o.valueInr || 0) * (Number(o.probabilityPct || 0) / 100), 0));
  if ($("cr-pipe-summary")) {
    $("cr-pipe-summary").textContent = `Open Pipeline: ${formatInr(openVal)} · Weighted Forecast: ${formatInr(wVal)} · Total Deals: ${opportunities.length}`;
  }

  board.innerHTML = DEFAULT_PIPELINE_STAGES.map((st) => {
    const colOpps = opportunities.filter((o) => (o.stage || "NEW_ENQUIRY") === st.id);
    const colSum = round2(colOpps.reduce((s, o) => s + Number(o.valueInr || 0), 0));
    const cardsHtml = colOpps.map((o) => {
      const stageOpts = DEFAULT_PIPELINE_STAGES.map((s) => `<option value="${s.id}" ${s.id === o.stage ? "selected" : ""}>${escapeHtml(s.label)}</option>`).join("");
      return `<div class="cr-kb-card" draggable="${can("managePipeline") ? "true" : "false"}" data-opp-id="${escapeHtml(o.id)}">
        <div class="cr-kb-title">${escapeHtml(o.title)}</div>
        <div class="cr-muted">${escapeHtml(o.customerName || "")}</div>
        <div class="cr-kb-val">${formatInr(o.valueInr || 0)}</div>
        <div class="cr-muted">Close: ${escapeHtml(o.closeDate || "—")} · ${escapeHtml(o.owner || "")}</div>
        ${can("managePipeline") ? `<select class="cr-stage-sel" data-opp-move="${escapeHtml(o.id)}" style="margin-top:6px;width:100%;padding:5px;border-radius:7px;border:1px solid var(--border);font-size:11.5px;">${stageOpts}</select>` : ""}
      </div>`;
    }).join("");
    return `<div class="cr-kb-col" data-stage-col="${st.id}">
      <div class="cr-kb-head" style="border-bottom-color:${st.color};">
        <span>${escapeHtml(st.label)} (${colOpps.length})</span>
        <span style="color:${st.color};">${formatInr(colSum)}</span>
      </div>
      ${cardsHtml || '<div class="cr-muted" style="font-size:11.5px;padding:6px 2px;">Drop deal here</div>'}
    </div>`;
  }).join("");

  // Wire desktop/tablet HTML5 drag & drop + mobile touch select
  board.querySelectorAll(".cr-kb-card").forEach((card) => {
    card.addEventListener("dragstart", (ev) => {
      ev.dataTransfer?.setData("text/plain", card.dataset.oppId || "");
    });
  });
  board.querySelectorAll(".cr-kb-col").forEach((col) => {
    col.addEventListener("dragover", (ev) => { ev.preventDefault(); col.classList.add("drag-over"); });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      col.classList.remove("drag-over");
      const oppId = ev.dataTransfer?.getData("text/plain");
      if (oppId && col.dataset.stageCol) await moveOpportunityStage(oppId, col.dataset.stageCol);
    });
  });
  board.querySelectorAll("[data-opp-move]").forEach((sel) => {
    sel.addEventListener("change", () => moveOpportunityStage(sel.dataset.oppMove, sel.value));
  });
}

async function moveOpportunityStage(oppId, newStageId) {
  if (!can("managePipeline")) { flash("Permission denied.", "error"); return; }
  const st = DEFAULT_PIPELINE_STAGES.find((x) => x.id === newStageId);
  if (!st) return;
  let lostReason = "";
  if (newStageId === "LOST") {
    lostReason = window.prompt("Enter Lost Reason (e.g., Price Too High / Bought from Competitor):", "Price Too High") || "Other";
  }
  await updateDoc(doc(db, "cr_orgs", orgId, "opportunities", oppId), {
    stage: st.id, probabilityPct: st.probabilityPct, lostReason, updatedAt: serverTimestamp()
  });
  await writeCrAudit("DEAL_STAGE_CHANGED", oppId, `Moved to ${st.label}${lostReason ? ` (${lostReason})` : ""}`);
  await loadCloudData();
  renderPipeline();
  flash(`✔ Deal moved to ${st.label}.`, "ok");
}

function renderTasks() {
  const tbody = $("cr-task-tbody");
  if (!tbody) return;
  tbody.innerHTML = tasks.length
    ? tasks.map((t) => {
        const cls = classifyFollowUpStatus(t);
        const tagC = cls.state === "COMPLETED" ? "ok" : cls.state === "OVERDUE" ? "err" : cls.state === "DUE_TODAY" ? "warn" : "info";
        return `<tr>
          <td><strong>${escapeHtml(t.dueDate)}</strong></td>
          <td>${escapeHtml(t.type || "CALL")}</td>
          <td><strong>${escapeHtml(t.title)}</strong><div class="cr-muted">${escapeHtml(t.accountName || "")} ${escapeHtml(t.note || "")}</div></td>
          <td>${escapeHtml(t.assignedTo || "—")}</td>
          <td>${escapeHtml(t.recurrence || "NONE")}</td>
          <td><span class="tag ${tagC}">${cls.state === "OVERDUE" ? `OVERDUE ${cls.overdueDays}d${cls.escalated ? " · ESC" : ""}` : cls.state}</span></td>
          <td>${cls.state !== "COMPLETED" && !isReadOnly ? `<button type="button" class="btn btn-ok btn-sm" data-tk-done="${escapeHtml(t.id)}">✔ Done</button>` : "—"}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="7" class="cr-muted" style="text-align:center;padding:14px;">No follow-ups scheduled yet.</td></tr>`;

  tbody.querySelectorAll("[data-tk-done]").forEach((btn) => {
    btn.addEventListener("click", () => withCrBtn(btn, "...", async () => {
      const t = tasks.find((x) => x.id === btn.dataset.tkDone);
      if (!t) return;
      const batch = writeBatch(db);
      batch.set(doc(db, "cr_orgs", orgId, "tasks", t.id), { status: "COMPLETED", completedAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
      const nextDate = computeNextRecurringDate(t.dueDate, t.recurrence);
      if (nextDate) {
        const nid = makeId("tk");
        batch.set(doc(db, "cr_orgs", orgId, "tasks", nid), {
          id: nid, title: t.title, type: t.type, accountId: t.accountId || "", accountName: t.accountName || "",
          dueDate: nextDate, recurrence: t.recurrence, assignedTo: t.assignedTo || callerEmail,
          note: t.note || "", status: "OPEN", createdAtMs: Date.now(), createdAt: serverTimestamp()
        });
      }
      await batch.commit();
      await loadCloudData();
      renderTasks();
      flash(nextDate ? `✔ Task completed & next recurring follow-up scheduled for ${nextDate}.` : "✔ Follow-up completed.", "ok");
    }));
  });
}

function renderCustomers() {
  const q = ($("cr-cust-search")?.value || "").trim().toLowerCase();
  const list = customers.filter((c) => !q || `${c.name} ${c.contactPerson} ${c.phone} ${c.email} ${c.gstin} ${c.city}`.toLowerCase().includes(q));
  const tbody = $("cr-cust-tbody");
  if (!tbody) return;
  tbody.innerHTML = list.length
    ? list.map((c) => {
        const mktOk = canSendMarketing(c);
        const wa = buildWhatsAppClickLink(c.phone, `Hello ${c.contactPerson || c.name}, greetings from ${orgDoc.name || "our team"}.`);
        return `<tr>
          <td><strong>${escapeHtml(c.name)}</strong><div class="cr-muted">${escapeHtml(c.contactPerson || "")} · ${escapeHtml(c.city || "")}</div></td>
          <td>${escapeHtml(c.category || "—")}<div class="tag info">${escapeHtml(c.segment || "B2B")}</div></td>
          <td>${escapeHtml(c.phone || "—")}<div class="cr-muted">${escapeHtml(c.email || "")} ${c.gstin ? `· ${escapeHtml(c.gstin)}` : ""}</div></td>
          <td>${escapeHtml(c.owner || "—")}</td>
          <td><span class="tag ${c.serviceConsent !== false ? "ok" : "warn"}">Svc:${c.serviceConsent !== false ? "Y" : "N"}</span> <span class="tag ${mktOk ? "ok" : "err"}">Mkt:${mktOk ? "OPT-IN" : "NO"}</span></td>
          <td><span class="tag ${c.status === "ACTIVE" ? "ok" : "warn"}">${escapeHtml(c.status || "ACTIVE")}</span></td>
          <td><div class="btn-row">
            ${wa ? `<a class="btn btn-wa btn-sm" href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer">WA</a>` : ""}
            <button type="button" class="btn btn-outline btn-sm" data-cu-exp="${escapeHtml(c.id)}">DPDP Export</button>
            ${can("managePrivacyDpdp") && !c.anonymized ? `<button type="button" class="btn btn-danger btn-sm" data-cu-anon="${escapeHtml(c.id)}">Redact</button>` : ""}
          </div></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="7" class="cr-muted" style="text-align:center;padding:16px;">No customers yet.</td></tr>`;

  tbody.querySelectorAll("[data-cu-exp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = customers.find((x) => x.id === btn.dataset.cuExp);
      if (!c) return;
      const pkg = {
        schema: "CRMSFLOW_DPDP_EXPORT_V34", exportedAt: new Date().toISOString(),
        customer: c,
        communications: commLogs.filter((x) => x.customerId === c.id),
        quotations: quotations.filter((x) => x.customerId === c.id),
        tickets: tickets.filter((x) => x.customerId === c.id)
      };
      downloadBlob(`DPDP_Customer_${c.id}.json`, JSON.stringify(pkg, null, 2), "application/json");
      flash("✔ Customer DPDP portability JSON exported.", "ok");
    });
  });

  tbody.querySelectorAll("[data-cu-anon]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = customers.find((x) => x.id === btn.dataset.cuAnon);
      if (!c) return;
      if (!window.confirm(`Redact personal identifiers for "${c.name}" under DPDP Act 2023 while keeping immutable audit & GST references?`)) return;
      withCrBtn(btn, "...", async () => {
        await updateDoc(doc(db, "cr_orgs", orgId, "customers", c.id), { ...buildDpdpAnonymizedCustomerPatch(c), updatedAt: serverTimestamp() });
        await writeConsentLog(c.id, c.name, false, false, true, "DPDP Erasure / Redaction");
        await writeCrAudit("DPDP_CUSTOMER_REDACTED", c.id, "Personal data redacted under DPDP workflow");
        await loadCloudData();
        renderCustomers();
        flash("✔ Customer PII redacted and logged cleanly.", "ok");
      });
    });
  });
}

function renderQuoteDraftLines() {
  const el = $("cr-quote-draft-lines");
  if (!el) return;
  if (!quoteDraftLines.length) {
    el.innerHTML = `<p class="cr-muted">No lines added yet — fill item details above and tap <strong>＋ Add Line to Quote</strong> (or save single line directly).</p>`;
    return;
  }
  el.innerHTML = quoteDraftLines.map((l, idx) =>
    `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border:1px solid var(--border-soft);border-radius:8px;margin-bottom:4px;font-size:12px;"><span><strong>${escapeHtml(l.name)}</strong> × ${l.qty} @ ${formatInr(l.rate)} (Disc ${l.discountPct}%, GST ${l.gstRate}%)</span><button type="button" class="btn btn-outline btn-sm" data-ql-rm="${idx}">✕</button></div>`
  ).join("");
  el.querySelectorAll("[data-ql-rm]").forEach((b) => {
    b.addEventListener("click", () => { quoteDraftLines.splice(Number(b.dataset.qlRm), 1); renderQuoteDraftLines(); });
  });
}

function renderQuotations() {
  if ($("cr-qt-valid") && !$("cr-qt-valid").value) $("cr-qt-valid").value = addDaysIso(15);
  renderQuoteDraftLines();
  const tbody = $("cr-quote-tbody");
  if (tbody) {
    tbody.innerHTML = quotations.length
      ? quotations.map((q) => `<tr>
          <td><strong>${escapeHtml(q.quoteNo)}</strong><div class="cr-muted">Rev ${q.revision || 1}</div></td>
          <td>${escapeHtml(q.customerName || "")}</td>
          <td class="num">${formatInr(q.taxableTotal)}</td>
          <td class="num">${formatInr(q.totalGst)}</td>
          <td class="num"><strong>${formatInr(q.grandTotal)}</strong></td>
          <td>${escapeHtml(q.validUntil || "—")}</td>
          <td><span class="tag ${q.status === "APPROVED" || q.status === "CONVERTED" ? "ok" : q.status === "PENDING_APPROVAL" ? "warn" : "info"}">${escapeHtml(q.status)}</span></td>
          <td><div class="btn-row">
            <button type="button" class="btn btn-outline btn-sm" data-qt-pdf="${escapeHtml(q.id)}">PDF</button>
            ${can("approveQuotation") && q.status === "PENDING_APPROVAL" ? `<button type="button" class="btn btn-ok btn-sm" data-qt-appr="${escapeHtml(q.id)}">Approve</button>` : ""}
            ${can("convertToOrder") && ["DRAFT", "APPROVED", "ACCEPTED"].includes(q.status) ? `<button type="button" class="btn btn-primary btn-sm" data-qt-ord="${escapeHtml(q.id)}">→ Order</button>` : ""}
          </div></td>
        </tr>`).join("")
      : `<tr><td colspan="8" class="cr-muted" style="text-align:center;padding:14px;">No quotations created yet.</td></tr>`;

    tbody.querySelectorAll("[data-qt-pdf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = quotations.find((x) => x.id === btn.dataset.qtPdf);
        if (q) openPrintableHtml(renderQuotationPdfHtml({ company: orgDoc, quote: q }), `${q.quoteNo}.html`);
      });
    });

    tbody.querySelectorAll("[data-qt-appr]").forEach((btn) => {
      btn.addEventListener("click", () => withCrBtn(btn, "...", async () => {
        await updateDoc(doc(db, "cr_orgs", orgId, "quotations", btn.dataset.qtAppr), {
          status: "APPROVED", approvedBy: callerEmail, updatedAt: serverTimestamp()
        });
        await writeCrAudit("QUOTATION_APPROVED", btn.dataset.qtAppr, "Approved quotation");
        await loadCloudData();
        renderQuotations();
        flash("✔ Quotation approved.", "ok");
      }));
    });

    tbody.querySelectorAll("[data-qt-ord]").forEach((btn) => {
      btn.addEventListener("click", () => withCrBtn(btn, "Converting...", async () => {
        const q = quotations.find((x) => x.id === btn.dataset.qtOrd);
        if (!q) return;
        const stockChk = verifyQuotationStockAvailability(q.lines, sfCatalogue);
        if (!stockChk.allAvailable) {
          const okGo = window.confirm("StockFlow shows partial availability for one or more lines. Proceed creating order reference for fulfillment?");
          if (!okGo) return;
        }
        const ordId = buildOrderConversionIdempotencyId(q.id);
        await runTransaction(db, async (tx) => {
          const oRef = doc(db, "cr_orgs", orgId, "orders_ref", ordId);
          const oSnap = await tx.get(oRef);
          if (oSnap.exists()) throw new Error("Duplicate conversion blocked — Sales Order already exists for this quotation!");
          tx.set(oRef, {
            id: ordId, idempotencyKey: ordId, sourceQuoteId: q.id, quoteNo: q.quoteNo,
            customerId: q.customerId, customerName: q.customerName, grandTotal: q.grandTotal,
            targetErp: (bridge?.enabledApps || []).includes("distribution") ? "DistributionFlow-ERP" : (bridge?.enabledApps || []).includes("stock") ? "StockFlow-ERP" : "CRMSFlow Standalone",
            fulfilmentStatus: "ORDER_CREATED", paymentStatus: "PENDING",
            createdBy: callerEmail, createdAtMs: Date.now(), createdAt: serverTimestamp()
          });
          tx.set(doc(db, "cr_orgs", orgId, "quotations", q.id), { status: "CONVERTED", linkedOrderId: ordId, updatedAt: serverTimestamp() }, { merge: true });
        });
        await writeCrAudit("QUOTE_CONVERTED_TO_ORDER", ordId, `Quote ${q.quoteNo} -> ${ordId} (${formatInr(q.grandTotal)})`);
        await loadCloudData();
        renderQuotations();
        flash(`✔ Quotation ${q.quoteNo} converted idempotently to Sales Order ${ordId}!`, "ok");
      }));
    });
  }

  const otbody = $("cr-orders-tbody");
  if (otbody) {
    otbody.innerHTML = ordersRef.length
      ? ordersRef.map((o) => `<tr><td><strong>${escapeHtml(o.id)}</strong></td><td>${escapeHtml(o.quoteNo || "")}</td><td>${escapeHtml(o.customerName || "")}</td><td class="num"><strong>${formatInr(o.grandTotal)}</strong></td><td>${escapeHtml(o.targetErp || "")}</td><td><span class="tag info">${escapeHtml(o.fulfilmentStatus || "ORDER_CREATED")}</span> <span class="tag warn">${escapeHtml(o.paymentStatus || "PENDING")}</span></td></tr>`).join("")
      : `<tr><td colspan="6" class="cr-muted" style="text-align:center;padding:14px;">No converted orders yet.</td></tr>`;
  }
}

function renderComms() {
  const tbody = $("cr-comm-tbody");
  if (!tbody) return;
  tbody.innerHTML = commLogs.length
    ? commLogs.slice(0, 60).map((c) => `<tr><td>${escapeHtml(new Date(c.createdAtMs || Date.now()).toLocaleString("en-IN"))}</td><td><strong>${escapeHtml(c.customerName || "")}</strong></td><td><span class="tag info">${escapeHtml(c.channel)}</span></td><td><span class="tag ${c.purpose === "MARKETING" ? "purple" : "ok"}">${escapeHtml(c.purpose)}</span></td><td>${escapeHtml(c.summary)}</td><td>${escapeHtml(c.actorEmail || "")}</td></tr>`).join("")
    : `<tr><td colspan="6" class="cr-muted" style="text-align:center;padding:14px;">No communication logs yet.</td></tr>`;
}

function renderTickets() {
  const tbody = $("cr-ticket-tbody");
  if (!tbody) return;
  tbody.innerHTML = tickets.length
    ? tickets.map((t) => {
        const sla = evaluateTicketSla(t);
        return `<tr>
          <td><strong>${escapeHtml(t.ticketNo || t.id)}</strong></td>
          <td>${escapeHtml(t.customerName || "")}</td>
          <td>${escapeHtml(t.subject)}</td>
          <td><span class="tag ${sla.breached ? "err" : "info"}">${escapeHtml(t.priority)} (${sla.elapsedHours}h / ${sla.slaHours}h${sla.breached ? " BREACH" : ""})</span></td>
          <td>${escapeHtml(t.assignedTo || "—")}</td>
          <td><span class="tag ${t.status === "RESOLVED" || t.status === "CLOSED" ? "ok" : t.status === "ESCALATED" ? "err" : "warn"}">${escapeHtml(t.status)}</span></td>
          <td><div class="btn-row">
            ${can("manageTickets") && t.status !== "RESOLVED" ? `<button type="button" class="btn btn-ok btn-sm" data-tkt-res="${escapeHtml(t.id)}">Resolve</button>` : ""}
            ${can("escalateTickets") && t.status === "OPEN" ? `<button type="button" class="btn btn-danger btn-sm" data-tkt-esc="${escapeHtml(t.id)}">Escalate</button>` : ""}
          </div></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="7" class="cr-muted" style="text-align:center;padding:14px;">No service tickets or complaints logged yet.</td></tr>`;

  tbody.querySelectorAll("[data-tkt-res]").forEach((btn) => {
    btn.addEventListener("click", () => withCrBtn(btn, "...", async () => {
      await updateDoc(doc(db, "cr_orgs", orgId, "tickets", btn.dataset.tktRes), {
        status: "RESOLVED", resolvedAtMs: Date.now(), resolvedBy: callerEmail, updatedAt: serverTimestamp()
      });
      await writeCrAudit("TICKET_RESOLVED", btn.dataset.tktRes, "Marked ticket RESOLVED");
      await loadCloudData();
      renderTickets();
      flash("✔ Ticket marked RESOLVED.", "ok");
    }));
  });
  tbody.querySelectorAll("[data-tkt-esc]").forEach((btn) => {
    btn.addEventListener("click", () => withCrBtn(btn, "...", async () => {
      await updateDoc(doc(db, "cr_orgs", orgId, "tickets", btn.dataset.tktEsc), { status: "ESCALATED", updatedAt: serverTimestamp() });
      await writeCrAudit("TICKET_ESCALATED", btn.dataset.tktEsc, "Escalated SLA ticket");
      await loadCloudData();
      renderTickets();
      flash("Ticket escalated.", "warn");
    }));
  });
}

function renderTeam() {
  const stats = computeCrmAnalytics({ customers, leads, opportunities, tasks, quotations, tickets, ordersRef, targets });
  const tbody = $("cr-team-tbody");
  if (!tbody) return;
  tbody.innerHTML = stats.leaderboard.length
    ? stats.leaderboard.map((r) => `<tr>
        <td><strong>${escapeHtml(r.rep)}</strong></td>
        <td class="num">${r.leads}</td>
        <td class="num">${r.wonCount}</td>
        <td class="num"><strong>${formatInr(r.wonValue)}</strong></td>
        <td class="num">${formatInr(r.pipelineValue)}</td>
        <td class="num">${formatInr(r.targetInr)}</td>
        <td class="num">${formatInr(r.commissionInr)} (${r.commissionPct}%)</td>
        <td class="num">${r.overdueTasks > 0 ? `<span class="tag err">${r.overdueTasks}</span>` : "0"}</td>
      </tr>`).join("")
    : `<tr><td colspan="8" class="cr-muted" style="text-align:center;padding:14px;">Assign leads/deals or set sales targets to view team performance.</td></tr>`;
}

function renderCampaigns() {
  const tbody = $("cr-camp-tbody");
  if (!tbody) return;
  tbody.innerHTML = campaigns.length
    ? campaigns.map((c) => `<tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td>${escapeHtml(c.category || "All")} ${c.city ? `(${escapeHtml(c.city)})` : ""}</td>
        <td>${escapeHtml(c.channel)}</td>
        <td class="num">${c.matchedTotal || 0}</td>
        <td class="num"><span class="tag ok">${c.eligibleCount || 0}</span></td>
        <td class="num"><span class="tag warn">${c.optedOutSkipped || 0}</span></td>
        <td><button type="button" class="btn btn-outline btn-sm" data-camp-exp="${escapeHtml(c.id)}">Export Audience CSV</button></td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="cr-muted" style="text-align:center;padding:14px;">No campaigns created yet.</td></tr>`;

  tbody.querySelectorAll("[data-camp-exp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = campaigns.find((x) => x.id === btn.dataset.campExp);
      if (!c) return;
      const aud = buildConsentSafeCampaignAudience(customers, { category: c.category || "", city: c.city || "" });
      downloadBlob(`Campaign_${c.id}_Consented.csv`, rowsToCsv(["Name", "Phone", "Email", "City", "MarketingConsent"], aud.eligible.map((x) => [x.name, x.phone, x.email, x.city, "OPTED_IN"])), "text/csv;charset=utf-8");
      flash(`✔ Exported ${aud.eligibleCount} DPDP-consented contact(s) (${aud.optedOutSkipped} non-consented excluded).`, "ok");
    });
  });
}

function renderReports() {
  const stats = computeCrmAnalytics({ customers, leads, opportunities, tasks, quotations, tickets, ordersRef, targets });
  const lostRows = Object.entries(stats.lostReasonCounts).map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td class="num">${v}</td></tr>`).join("");
  if ($("cr-reports-body")) {
    $("cr-reports-body").innerHTML = `<div class="cr-grid-2">
      <div><h3 style="margin:0 0 8px;font-size:14px;">Reconciled Sales &amp; Service Metrics</h3>
      <ul style="font-size:13px;line-height:1.9;padding-left:18px;margin:0;">
        <li>Customers: <strong>${stats.activeCustomers}</strong> active / ${stats.totalCustomers} total (Retention <strong>${stats.retentionPct}%</strong>)</li>
        <li>Leads: <strong>${stats.totalLeads}</strong> total · <strong>${stats.convertedLeads}</strong> converted (<strong>${stats.leadConversionPct}%</strong>)</li>
        <li>Sales Pipeline: <strong>${formatInr(stats.pipelineValueInr)}</strong> open · Weighted Forecast <strong>${formatInr(stats.weightedForecastInr)}</strong></li>
        <li>Quotations &amp; Orders: <strong>${stats.convertedQuotes}/${stats.totalQuotations}</strong> converted (${stats.quoteConversionPct}%) · Order Ref Total <strong>${formatInr(stats.reconciledOrderValueInr)}</strong></li>
        <li>Complaints SLA: <strong>${stats.resolvedTickets}/${stats.totalTickets}</strong> resolved (${stats.ticketResolutionPct}%) · <strong>${stats.breachedTickets}</strong> breached</li>
      </ul></div>
      <div><h3 style="margin:0 0 8px;font-size:14px;">Lost Opportunities Breakdown</h3>
      <div class="cr-table-wrap"><table class="cr-tbl"><thead><tr><th>Lost Reason</th><th class="num">Deals</th></tr></thead><tbody>${lostRows || '<tr><td colspan="2" class="cr-muted">No lost deals recorded.</td></tr>'}</tbody></table></div></div>
    </div>`;
  }
}

function renderSetup() {
  if ($("cr-cfg-thresh")) $("cr-cfg-thresh").value = String(orgDoc.approvalThresholdInr ?? 100000);
  if ($("cr-cfg-ret")) $("cr-cfg-ret").value = String(orgDoc.retentionMonths ?? 36);
  if ($("cr-cfg-state")) $("cr-cfg-state").value = String(orgDoc.stateCode || "");

  if ($("cr-integrations-body")) {
    const enabledApps = bridge?.enabledApps || [];
    $("cr-integrations-body").innerHTML = `<div class="cr-grid-2">${FLOWVERSE_CRM_INTEGRATIONS.map((lk) => {
      const sub = enabledApps.includes(lk.appId);
      const liveNote = lk.appId === "stock" ? `Live StockFlow SKUs loaded: <strong>${sfCatalogue.length}</strong>` : lk.appId === "hrms" ? `Active HRMSFlow staff linked: <strong>${hrSalesReps.length}</strong>` : "Canonical Customer ID mapping ready";
      return `<div style="border:1px solid var(--border-soft);border-radius:10px;padding:10px;background:#F8FAFC;font-size:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong>${escapeHtml(lk.name)}</strong><span class="tag ${sub ? "ok" : "warn"}">${sub ? "SUBSCRIBED" : "OPTIONAL / INACTIVE"}</span></div>
        <div class="cr-muted" style="margin-top:4px;">${escapeHtml(lk.scope)}<br/><em>${escapeHtml(lk.authority)}</em><br/>${liveNote}</div>
      </div>`;
    }).join("")}</div>`;
  }
  if ($("cr-audit-tbody")) {
    $("cr-audit-tbody").innerHTML = auditLogs.length
      ? auditLogs.slice(0, 40).map((a) => `<tr><td>${escapeHtml(new Date(a.createdAtMs || Date.now()).toLocaleString("en-IN"))}</td><td>${escapeHtml(a.actorEmail || a.actorUid || "")}</td><td><strong>${escapeHtml(a.action)}</strong></td><td>${escapeHtml(a.target || "")}</td><td>${escapeHtml(a.details || "")}</td></tr>`).join("")
      : `<tr><td colspan="5" class="cr-muted" style="text-align:center;padding:14px;">Audit trail entries appear here automatically.</td></tr>`;
  }
}

function renderActiveTab(tabKey = getActiveTabKey()) {
  if (tabKey === "dash") renderDashboard();
  else if (tabKey === "leads") renderLeads();
  else if (tabKey === "pipe") renderPipeline();
  else if (tabKey === "tasks") renderTasks();
  else if (tabKey === "cust") renderCustomers();
  else if (tabKey === "quotes") renderQuotations();
  else if (tabKey === "comms") renderComms();
  else if (tabKey === "tickets") renderTickets();
  else if (tabKey === "team") renderTeam();
  else if (tabKey === "camp") renderCampaigns();
  else if (tabKey === "reports") renderReports();
  else if (tabKey === "setup") renderSetup();
}

// ==============================================================================
// OFFLINE SYNC FOR FIELD SALES LEADS & FOLLOW-UPS
// ==============================================================================
async function syncOfflineCrmOps() {
  if (!orgId || isReadOnly) return;
  const ns = `crm_${orgId}`;
  const queued = listOfflineOps(ns);
  if (!queued.length) return;
  let synced = 0;
  for (const item of queued) {
    try {
      const col = item.payload?.__col || "leads";
      const data = { ...item.payload };
      delete data.__col;
      await setDoc(doc(db, "cr_orgs", orgId, col, item.id), { ...data, syncedFromOffline: true, updatedAt: serverTimestamp() }, { merge: true });
      removeOfflineOp(ns, item.id);
      synced += 1;
    } catch (err) {
      if (isLikelyOfflineError(err)) break;
    }
  }
  if (synced > 0) {
    await loadCloudData();
    renderActiveTab();
    flash(`✔ Synced ${synced} offline CRM record(s) to cloud.`, "ok");
  }
}

// ==============================================================================
// EVENT HANDLERS
// ==============================================================================
function wireHandlers() {
  document.querySelectorAll(".cr-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.id.replace(/^ctab-/, ""))));
  document.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.jump.replace(/^ctab-/, ""))));
  document.querySelectorAll(".cr-mode-btn").forEach((b) => b.addEventListener("click", () => applyWorkingMode(b.dataset.mode)));
  $("cr-btn-quick-lead")?.addEventListener("click", () => { switchTab("leads"); $("cr-ld-name")?.focus(); });
  $("cr-btn-jump-overdue")?.addEventListener("click", () => switchTab("tasks"));
  $("cr-btn-refresh")?.addEventListener("click", (ev) => withCrBtn(ev.currentTarget, "Refreshing...", async () => { await loadCloudData(); renderActiveTab(); flash("✔ CRM data refreshed.", "ok"); }));
  $("cr-lead-search")?.addEventListener("input", () => renderLeads());
  $("cr-cust-search")?.addEventListener("input", () => renderCustomers());
  $("cr-btn-reset-lead")?.addEventListener("click", () => { $("cr-form-lead")?.reset(); $("cr-ld-edit-id").value = ""; });
  $("cr-btn-reset-cust")?.addEventListener("click", () => { $("cr-form-cust")?.reset(); $("cr-cu-edit-id").value = ""; });

  document.querySelectorAll("[data-fu-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = DEFAULT_FOLLOWUP_TEMPLATES.find((x) => x.id === btn.dataset.fuTpl);
      if (!tpl) return;
      if ($("cr-tk-title")) $("cr-tk-title").value = tpl.title;
      if ($("cr-tk-type")) $("cr-tk-type").value = tpl.channel;
      if ($("cr-tk-due")) $("cr-tk-due").value = addDaysIso(tpl.offsetDays);
      if ($("cr-tk-note")) $("cr-tk-note").value = tpl.note;
    });
  });

  // Auto-fill SKU rate/HSN when picked from StockFlow datalist
  $("cr-qt-item")?.addEventListener("change", () => {
    const val = ($("cr-qt-item").value || "").trim().toLowerCase();
    const match = sfCatalogue.find((x) => String(x.name || "").trim().toLowerCase() === val);
    if (match) {
      if ($("cr-qt-rate")) $("cr-qt-rate").value = String(match.saleRate || 0);
      if ($("cr-qt-hsn") && match.hsn) $("cr-qt-hsn").value = match.hsn;
      if ($("cr-qt-gst") && match.gstRate !== undefined) $("cr-qt-gst").value = String(match.gstRate);
    }
  });

  // Sample CRM Seeder
  $("cr-btn-seed-demo")?.addEventListener("click", (ev) => withCrBtn(ev.currentTarget, "Seeding...", async () => {
    if (!can("manageCustomers")) { flash("Permission denied.", "error"); return; }
    if (!window.confirm("Load 2 sample customers, 2 leads, 1 pipeline deal & 1 follow-up task?")) return;
    const batch = writeBatch(db);
    const c1 = buildCanonicalCustomerKey({ phone: "9845099111", name: "Shree Ganesh Hardware" });
    const c2 = buildCanonicalCustomerKey({ phone: "9845099222", name: "Kaveri Supermart" });
    batch.set(doc(db, "cr_orgs", orgId, "customers", c1), { id: c1, name: "Shree Ganesh Hardware", contactPerson: "Mahesh Jain", phone: "9845099111", email: "ganesh@demo.in", segment: "B2B", category: "B2B Distributor / Dealer", city: "Bengaluru", owner: callerEmail, status: "ACTIVE", serviceConsent: true, marketingConsent: true, unsubscribed: false, updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "cr_orgs", orgId, "customers", c2), { id: c2, name: "Kaveri Supermart", contactPerson: "Anitha Rao", phone: "9845099222", segment: "B2B", category: "Retailer / Kirana Shop", city: "Mysuru", owner: callerEmail, status: "ACTIVE", serviceConsent: true, marketingConsent: false, unsubscribed: false, updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "cr_orgs", orgId, "leads", "ld_demo_1"), { id: "ld_demo_1", name: "Metro Builders", phone: "9845077333", source: "Referral / Existing Customer", estimatedValueInr: 185000, assignedTo: callerEmail, status: "QUALIFIED", createdDateStr: todayIsoIst(), createdAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "cr_orgs", orgId, "opportunities", "opp_demo_1"), { id: "opp_demo_1", title: "Bulk Stock Supply Q1", customerId: c1, customerName: "Shree Ganesh Hardware", valueInr: 120000, stage: "QUOTATION_SENT", probabilityPct: 60, closeDate: addDaysIso(10), owner: callerEmail, createdAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "cr_orgs", orgId, "tasks", "tk_demo_1"), { id: "tk_demo_1", title: "Follow up on Bulk Stock Quote", type: "CALL", accountId: c1, accountName: "Shree Ganesh Hardware", dueDate: todayIsoIst(), recurrence: "NONE", assignedTo: callerEmail, status: "OPEN", createdAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
    await batch.commit();
    await loadCloudData();
    renderActiveTab();
    flash("✔ Sample CRM data loaded!", "ok");
  }));

  // Lead Save (with Duplicate Check & Offline Queue!)
  $("cr-form-lead")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn($("cr-btn-save-lead"), "Saving...", async () => {
      if (!can("manageLeads")) { flash("Permission denied.", "error"); return; }
      const gst = ($("cr-ld-gstin").value || "").trim().toUpperCase();
      if (gst && !parseGstinInfo(gst).valid) { flash("Invalid 15-character Indian GSTIN format.", "error"); return; }
      const editId = ($("cr-ld-edit-id").value || "").trim();
      const payload = {
        name: $("cr-ld-name").value.trim(),
        phone: normalizePhone10($("cr-ld-phone").value),
        email: normalizeEmail($("cr-ld-email").value),
        gstin: gst,
        source: $("cr-ld-source").value || "Phone Call Enquiry",
        estimatedValueInr: Math.max(0, Number($("cr-ld-val").value || 0)),
        assignedTo: $("cr-ld-assign").value.trim() || callerEmail,
        status: $("cr-ld-status").value || "NEW",
        lostReason: $("cr-ld-lost").value || "",
        note: $("cr-ld-note").value.trim(),
        createdDateStr: todayIsoIst(),
        createdAtMs: Date.now()
      };
      const dups = findDuplicates(payload, leads, editId);
      if (dups.length && !window.confirm(`Possible duplicate lead found: "${dups[0].name}" (${dups[0].reasons.join(", ")}). Save anyway?`)) return;

      const ldId = editId || makeId("ld");
      payload.id = ldId;
      payload.score = computeLeadScore(payload);

      if (navigator.onLine === false) {
        enqueueOfflineOp(`crm_${orgId}`, ldId, { ...payload, __col: "leads" });
        offlineCtrl?.refresh();
        e.target.reset();
        flash("📶 Offline: Lead saved on device & will auto-sync online.", "warn");
        return;
      }
      try {
        await setDoc(doc(db, "cr_orgs", orgId, "leads", ldId), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
      } catch (err) {
        if (isLikelyOfflineError(err)) {
          enqueueOfflineOp(`crm_${orgId}`, ldId, { ...payload, __col: "leads" });
          offlineCtrl?.refresh();
          e.target.reset();
          flash("📶 Network dropped: Lead queued offline safely.", "warn");
          return;
        }
        throw err;
      }
      await writeCrAudit("LEAD_SAVED", ldId, `${payload.name} (${payload.status}, score ${payload.score})`);
      e.target.reset();
      $("cr-ld-edit-id").value = "";
      await loadCloudData();
      renderLeads();
      flash(`✔ Lead "${payload.name}" saved (Score ${payload.score}/100).`, "ok");
    });
  });

  // Customer Save (Canonical ID + Duplicate Check + DPDP Consent Log)
  $("cr-form-cust")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn($("cr-btn-save-cust"), "Saving...", async () => {
      if (!can("manageCustomers")) { flash("Permission denied.", "error"); return; }
      const gst = ($("cr-cu-gstin").value || "").trim().toUpperCase();
      const gInfo = parseGstinInfo(gst);
      if (!gInfo.valid) { flash("Invalid 15-character Indian GSTIN format.", "error"); return; }
      const editId = ($("cr-cu-edit-id").value || "").trim();
      const payload = {
        name: $("cr-cu-name").value.trim(),
        contactPerson: $("cr-cu-contact").value.trim(),
        phone: normalizePhone10($("cr-cu-phone").value),
        email: normalizeEmail($("cr-cu-email").value),
        segment: $("cr-cu-type").value || "B2B",
        category: $("cr-cu-cat").value || "B2B Distributor / Dealer",
        gstin: gst,
        stateCode: gInfo.stateCode || "",
        city: $("cr-cu-city").value.trim(),
        owner: $("cr-cu-owner").value.trim() || callerEmail,
        status: $("cr-cu-status").value || "ACTIVE",
        notes: $("cr-cu-notes").value.trim(),
        serviceConsent: Boolean($("cr-cu-svc-consent")?.checked),
        marketingConsent: Boolean($("cr-cu-mkt-consent")?.checked),
        unsubscribed: !Boolean($("cr-cu-mkt-consent")?.checked)
      };
      const dups = findDuplicates(payload, customers, editId);
      if (dups.length && !window.confirm(`Matching existing customer found: "${dups[0].name}" (${dups[0].reasons.join(", ")}). Update canonical record?`)) return;
      const custId = editId || buildCanonicalCustomerKey(payload);
      await setDoc(doc(db, "cr_orgs", orgId, "customers", custId), { id: custId, ...payload, updatedAt: serverTimestamp() }, { merge: true });
      await writeConsentLog(custId, payload.name, payload.serviceConsent, payload.marketingConsent, payload.unsubscribed, "Customer profile saved");
      await writeCrAudit("CUSTOMER_SAVED", custId, `${payload.name} (MktConsent=${payload.marketingConsent})`);
      e.target.reset();
      $("cr-cu-edit-id").value = "";
      await loadCloudData();
      renderCustomers();
      flash(`✔ Customer "${payload.name}" saved with canonical ID ${custId}.`, "ok");
    });
  });

  // Opportunity Save
  $("cr-form-opp")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Adding...", async () => {
      if (!can("managePipeline")) { flash("Permission denied.", "error"); return; }
      const c = customers.find((x) => x.id === $("cr-op-cust").value);
      const st = DEFAULT_PIPELINE_STAGES.find((x) => x.id === $("cr-op-stage").value) || DEFAULT_PIPELINE_STAGES[0];
      const id = makeId("opp");
      await setDoc(doc(db, "cr_orgs", orgId, "opportunities", id), {
        id, title: $("cr-op-title").value.trim(), customerId: c?.id || "", customerName: c?.name || "",
        valueInr: Math.max(0, Number($("cr-op-val").value || 0)), stage: st.id, probabilityPct: st.probabilityPct,
        closeDate: $("cr-op-close").value || addDaysIso(15), owner: $("cr-op-owner").value.trim() || callerEmail,
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderPipeline();
      flash("✔ Deal added to Sales Pipeline.", "ok");
    });
  });

  // Follow-Up / Task Save (with Offline Queue)
  $("cr-form-task")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Scheduling...", async () => {
      const sel = $("cr-tk-cust").value || "";
      let accName = "";
      if (sel.startsWith("lead:")) accName = leads.find((x) => x.id === sel.slice(5))?.name || "";
      else accName = customers.find((x) => x.id === sel)?.name || "";
      const id = makeId("tk");
      const payload = {
        id, title: $("cr-tk-title").value.trim(), type: $("cr-tk-type").value || "CALL",
        accountId: sel, accountName: accName, dueDate: $("cr-tk-due").value || todayIsoIst(),
        recurrence: $("cr-tk-rec").value || "NONE", assignedTo: $("cr-tk-assign").value.trim() || callerEmail,
        note: $("cr-tk-note").value.trim(), status: "OPEN", createdAtMs: Date.now()
      };
      if (navigator.onLine === false) {
        enqueueOfflineOp(`crm_${orgId}`, id, { ...payload, __col: "tasks" });
        offlineCtrl?.refresh();
        e.target.reset();
        flash("📶 Offline: Follow-up queued on device & will auto-sync.", "warn");
        return;
      }
      await setDoc(doc(db, "cr_orgs", orgId, "tasks", id), { ...payload, createdAt: serverTimestamp() });
      e.target.reset();
      await loadCloudData();
      renderTasks();
      flash("✔ Follow-up reminder scheduled.", "ok");
    });
  });

  // Quotations: Add Line & Save
  $("cr-btn-pull-sf-items")?.addEventListener("click", (ev) => withCrBtn(ev.currentTarget, "Loading...", async () => {
    await loadOptionalIntegrations();
    populateSelectors();
    flash(`StockFlow catalogue checked (${sfCatalogue.length} SKU(s) available).`, "info");
  }));

  $("cr-btn-add-qline")?.addEventListener("click", () => {
    const name = ($("cr-qt-item").value || "").trim();
    const qty = Number($("cr-qt-qty").value || 0);
    const rate = Number($("cr-qt-rate").value || 0);
    if (!name || qty <= 0) { flash("Enter item name and qty > 0.", "warn"); return; }
    const matchedSku = sfCatalogue.find((x) => String(x.name || "").trim().toLowerCase() === name.toLowerCase());
    quoteDraftLines.push({
      itemId: matchedSku?.id || "", sku: matchedSku?.sku || "", name,
      hsnSac: ($("cr-qt-hsn").value || "").trim(), unit: matchedSku?.unit || "Nos",
      qty, rate, discountPct: Number($("cr-qt-disc").value || 0), gstRate: Number($("cr-qt-gst").value || 0)
    });
    $("cr-qt-item").value = "";
    $("cr-qt-qty").value = "1";
    renderQuoteDraftLines();
  });

  $("cr-form-quote")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn($("cr-btn-save-quote"), "Saving...", async () => {
      if (!can("createQuotation")) { flash("Permission denied.", "error"); return; }
      const c = customers.find((x) => x.id === $("cr-qt-cust").value);
      if (!c) { flash("Select a customer.", "warn"); return; }
      const lines = quoteDraftLines.length ? quoteDraftLines : [{
        name: $("cr-qt-item").value.trim(), hsnSac: $("cr-qt-hsn").value.trim(),
        qty: Number($("cr-qt-qty").value || 0), rate: Number($("cr-qt-rate").value || 0),
        discountPct: Number($("cr-qt-disc").value || 0), gstRate: Number($("cr-qt-gst").value || 0)
      }];
      const calc = computeQuotationTotals({
        lines,
        sellerStateCode: orgDoc.stateCode || "",
        customerStateCode: c.stateCode || parseGstinInfo(c.gstin).stateCode || "",
        approvalThresholdInr: orgDoc.approvalThresholdInr ?? 100000,
        maxAllowedDiscountPct: getMaxQuotationDiscountPct(staffRole, isAdmin)
      });
      if (!calc.valid) { flash(calc.error, "error"); return; }
      const qId = makeId("qt");
      const quoteNo = `QT-${todayIsoIst().slice(2, 7).replace("-", "")}-${String(quotations.length + 1).padStart(4, "0")}`;
      const status = calc.requiresApproval && !can("approveQuotation") ? "PENDING_APPROVAL" : "APPROVED";
      await setDoc(doc(db, "cr_orgs", orgId, "quotations", qId), {
        id: qId, idempotencyKey: qId, quoteNo, revision: 1, dateStr: todayIsoIst(),
        validUntil: $("cr-qt-valid").value || addDaysIso(15),
        customerId: c.id, customerName: c.name, customerPhone: c.phone || "", customerGstin: c.gstin || "",
        terms: $("cr-qt-terms").value.trim(), status, acceptanceStatus: "PENDING",
        ownerEmail: callerEmail, ...calc, createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      await writeCrAudit("QUOTATION_CREATED", quoteNo, `${c.name} ${formatInr(calc.grandTotal)} (${status})`);
      quoteDraftLines = [];
      e.target.reset();
      await loadCloudData();
      renderQuotations();
      flash(`✔ Quotation ${quoteNo} saved (${formatInr(calc.grandTotal)} · ${status}).`, "ok");
    });
  });

  // Communications & Official Click-to-WhatsApp
  $("cr-btn-open-wa")?.addEventListener("click", () => {
    const c = customers.find((x) => x.id === $("cr-cm-cust").value);
    if (!c || !c.phone) { flash("Select a customer with a valid 10-digit mobile number.", "warn"); return; }
    if ($("cr-cm-purpose").value === "MARKETING" && !canSendMarketing(c)) {
      flash("Blocked under DPDP Act: customer has not opted in to marketing messages.", "error");
      return;
    }
    const url = buildWhatsAppClickLink(c.phone, $("cr-cm-sum").value.trim() || `Hello ${c.name}, following up from ${orgDoc.name || "our team"}.`);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  });

  $("cr-form-comm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Logging...", async () => {
      const c = customers.find((x) => x.id === $("cr-cm-cust").value);
      if (!c) { flash("Select customer.", "warn"); return; }
      const purpose = $("cr-cm-purpose").value;
      if (purpose === "MARKETING" && !canSendMarketing(c)) {
        flash("Blocked: Customer has not opted in for marketing communication (DPDP consent rule).", "error");
        return;
      }
      await addDoc(collection(db, "cr_orgs", orgId, "comm_logs"), {
        customerId: c.id, customerName: c.name, channel: $("cr-cm-ch").value, purpose,
        summary: $("cr-cm-sum").value.trim(), actorUid: callerUid, actorEmail: callerEmail,
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderComms();
      flash("✔ Communication logged immutably.", "ok");
    });
  });

  // Tickets, Targets, Campaigns & Settings
  $("cr-form-ticket")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Creating...", async () => {
      if (!can("manageTickets")) { flash("Permission denied.", "error"); return; }
      const c = customers.find((x) => x.id === $("cr-tkt-cust").value);
      if (!c) { flash("Select customer.", "warn"); return; }
      const id = makeId("tkt");
      const ticketNo = `TKT-${String(tickets.length + 1).padStart(4, "0")}`;
      await setDoc(doc(db, "cr_orgs", orgId, "tickets", id), {
        id, ticketNo, customerId: c.id, customerName: c.name,
        subject: $("cr-tkt-subj").value.trim(), priority: $("cr-tkt-prio").value || "MEDIUM",
        assignedTo: $("cr-tkt-assign").value.trim() || callerEmail, status: "OPEN",
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderTickets();
      flash(`✔ Ticket ${ticketNo} registered with SLA monitoring.`, "ok");
    });
  });

  $("cr-form-target")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Saving...", async () => {
      if (!can("manageTeamTargets")) { flash("Only Manager/Owner can set sales targets.", "error"); return; }
      const rep = $("cr-tg-rep").value.trim();
      const id = buildDeterministicCrmKey("tg", rep);
      await setDoc(doc(db, "cr_orgs", orgId, "targets", id), {
        id, salesperson: rep, territory: $("cr-tg-terr").value.trim(),
        targetInr: Number($("cr-tg-amt").value || 0), commissionPct: Number($("cr-tg-comm").value || 0),
        updatedAt: serverTimestamp()
      }, { merge: true });
      e.target.reset();
      await loadCloudData();
      renderTeam();
      flash(`✔ Target saved for ${rep}.`, "ok");
    });
  });

  $("cr-form-camp")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withCrBtn(e.submitter, "Creating...", async () => {
      if (!can("manageCampaigns")) { flash("Only Manager/Owner can create campaigns.", "error"); return; }
      const category = $("cr-ca-cat").value || "";
      const city = $("cr-ca-city").value.trim();
      const aud = buildConsentSafeCampaignAudience(customers, { category, city });
      const id = makeId("cmp");
      await setDoc(doc(db, "cr_orgs", orgId, "campaigns", id), {
        id, name: $("cr-ca-name").value.trim(), category, city, channel: $("cr-ca-ch").value,
        matchedTotal: aud.matchedTotal, eligibleCount: aud.eligibleCount, optedOutSkipped: aud.optedOutSkipped,
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderCampaigns();
      flash(`✔ Campaign created: ${aud.eligibleCount} DPDP-consented contact(s) (${aud.optedOutSkipped} skipped).`, "ok");
    });
  });

  $("cr-btn-save-cfg")?.addEventListener("click", (ev) => withCrBtn(ev.currentTarget, "Saving...", async () => {
    if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
    await setDoc(doc(db, "cr_orgs", orgId), {
      approvalThresholdInr: Math.max(0, Number($("cr-cfg-thresh").value || 0)),
      retentionMonths: Math.max(6, Number($("cr-cfg-ret").value || 36)),
      stateCode: ($("cr-cfg-state").value || "").trim().slice(0, 2),
      updatedAt: serverTimestamp()
    }, { merge: true });
    await writeCrAudit("CRM_SETTINGS_UPDATED", orgId, "Updated approval threshold, state code & DPDP retention");
    await loadCloudData();
    flash("✔ CRM & DPDP settings saved.", "ok");
  }));

  // CSV Templates, Imports & Exports
  $("cr-btn-lead-tpl")?.addEventListener("click", () => {
    downloadBlob("crmsflow-leads-template.csv", rowsToCsv(["Name", "Phone", "Email", "GSTIN", "Source", "EstimatedValue", "Note"], [["Sample Lead", "9800000011", "lead@firm.in", "", "Phone Call Enquiry", "50000", "Need 100 units"]]), "text/csv;charset=utf-8");
  });
  $("cr-btn-cust-tpl")?.addEventListener("click", () => {
    downloadBlob("crmsflow-customers-template.csv", rowsToCsv(["Name", "ContactPerson", "Phone", "Email", "Segment", "Category", "GSTIN", "City", "MarketingConsent"], [["Sample Traders", "Ravi", "9800000022", "ravi@firm.in", "B2B", "Retailer / Kirana Shop", "", "Bengaluru", "NO"]]), "text/csv;charset=utf-8");
  });
  $("cr-inp-lead-csv")?.addEventListener("change", async (ev) => {
    const f = ev.target.files?.[0]; ev.target.value = "";
    if (!f || !can("manageLeads")) return;
    const { records } = parseCsvText(await f.text());
    const batch = writeBatch(db);
    let cnt = 0;
    records.forEach((r, idx) => {
      if (!r.Name) return;
      const id = buildDeterministicCrmKey("ld_csv", `${r.Name}_${r.Phone || idx}`);
      const obj = { id, name: r.Name, phone: normalizePhone10(r.Phone), email: normalizeEmail(r.Email), gstin: String(r.GSTIN || "").toUpperCase(), source: r.Source || "CSV Import", estimatedValueInr: Number(r.EstimatedValue || 0), note: r.Note || "", assignedTo: callerEmail, status: "NEW", createdDateStr: todayIsoIst(), createdAtMs: Date.now() + idx };
      obj.score = computeLeadScore(obj);
      batch.set(doc(db, "cr_orgs", orgId, "leads", id), { ...obj, updatedAt: serverTimestamp() }, { merge: true });
      cnt += 1;
    });
    await batch.commit();
    await loadCloudData();
    renderLeads();
    flash(`✔ Imported ${cnt} lead(s) from CSV.`, "ok");
  });
  $("cr-inp-cust-csv")?.addEventListener("change", async (ev) => {
    const f = ev.target.files?.[0]; ev.target.value = "";
    if (!f || !can("manageCustomers")) return;
    const { records } = parseCsvText(await f.text());
    const batch = writeBatch(db);
    let cnt = 0;
    records.forEach((r) => {
      if (!r.Name) return;
      const id = buildCanonicalCustomerKey({ gstin: r.GSTIN, phone: r.Phone, email: r.Email, name: r.Name });
      const mkt = String(r.MarketingConsent || "").toUpperCase() === "YES";
      batch.set(doc(db, "cr_orgs", orgId, "customers", id), { id, name: r.Name, contactPerson: r.ContactPerson || "", phone: normalizePhone10(r.Phone), email: normalizeEmail(r.Email), segment: r.Segment || "B2B", category: r.Category || "B2B Distributor / Dealer", gstin: String(r.GSTIN || "").toUpperCase(), city: r.City || "", owner: callerEmail, status: "ACTIVE", serviceConsent: true, marketingConsent: mkt, unsubscribed: !mkt, updatedAt: serverTimestamp() }, { merge: true });
      cnt += 1;
    });
    await batch.commit();
    await loadCloudData();
    renderCustomers();
    flash(`✔ Imported ${cnt} canonical customer(s) from CSV.`, "ok");
  });

  $("cr-btn-exp-leads")?.addEventListener("click", () => downloadBlob(`CRMSFlow_Leads_${todayIsoIst()}.csv`, rowsToCsv(["Name", "Phone", "Email", "Source", "EstValue", "Score", "Status", "Owner"], leads.map((l) => [l.name, l.phone, l.email, l.source, l.estimatedValueInr, l.score, l.status, l.assignedTo])), "text/csv;charset=utf-8"));
  $("cr-btn-exp-cust")?.addEventListener("click", () => downloadBlob(`CRMSFlow_Customers_${todayIsoIst()}.csv`, rowsToCsv(["ID", "Name", "Contact", "Phone", "Email", "GSTIN", "City", "Category", "MarketingOptIn", "Status"], customers.map((c) => [c.id, c.name, c.contactPerson, c.phone, c.email, c.gstin, c.city, c.category, canSendMarketing(c) ? "YES" : "NO", c.status])), "text/csv;charset=utf-8"));
  $("cr-btn-exp-quotes")?.addEventListener("click", () => downloadBlob(`CRMSFlow_Quotations_${todayIsoIst()}.csv`, rowsToCsv(["QuoteNo", "Date", "Customer", "Taxable", "GST", "GrandTotal", "Status"], quotations.map((q) => [q.quoteNo, q.dateStr, q.customerName, q.taxableTotal, q.totalGst, q.grandTotal, q.status])), "text/csv;charset=utf-8"));
  $("cr-btn-exp-excel")?.addEventListener("click", () => {
    const xml = buildExcelSpreadsheetMl([
      { name: "Customers", headers: ["ID", "Name", "Phone", "GSTIN", "City", "Status"], rows: customers.map((c) => [c.id, c.name, c.phone, c.gstin, c.city, c.status]) },
      { name: "Leads", headers: ["Name", "Phone", "Source", "EstValueINR", "Score", "Status"], rows: leads.map((l) => [l.name, l.phone, l.source, Number(l.estimatedValueInr || 0), Number(l.score || 0), l.status]) },
      { name: "Pipeline", headers: ["Title", "Customer", "ValueINR", "Stage", "ProbPct", "Owner"], rows: opportunities.map((o) => [o.title, o.customerName, Number(o.valueInr || 0), o.stage, Number(o.probabilityPct || 0), o.owner]) },
      { name: "Quotations", headers: ["QuoteNo", "Customer", "TaxableINR", "GstINR", "GrandTotalINR", "Status"], rows: quotations.map((q) => [q.quoteNo, q.customerName, Number(q.taxableTotal || 0), Number(q.totalGst || 0), Number(q.grandTotal || 0), q.status]) }
    ]);
    downloadBlob(`CRMSFlow_Report_${todayIsoIst()}.xls`, xml, "application/vnd.ms-excel;charset=utf-8");
  });
  $("cr-btn-exp-pdf")?.addEventListener("click", () => window.print());

  // SHA-256 Verified Backup & Restore
  $("cr-btn-backup")?.addEventListener("click", (ev) => withCrBtn(ev.currentTarget, "Exporting...", async () => {
    if (!can("manageBackups")) { flash("Only Business Owner / Manager can export full CRM backup.", "error"); return; }
    const data = { orgDoc, customers, leads, opportunities, tasks, quotations, ordersRef, tickets, targets, campaigns };
    const checksum = await sha256Hex(JSON.stringify(data));
    const pkg = { schema: "CRMSFLOW_BACKUP_V34", version: CRM_VERSION, orgId, exportedAt: new Date().toISOString(), checksumSha256: checksum, data };
    downloadBlob(`CRMSFlow_Backup_${todayIsoIst()}.json`, JSON.stringify(pkg, null, 2), "application/json");
    if ($("cr-backup-meta")) $("cr-backup-meta").textContent = `Last backup: ${new Date().toLocaleTimeString("en-IN")} · SHA-256: ${checksum.slice(0, 16)}...`;
    flash("✔ Checksum-verified CRM backup downloaded.", "ok");
  }));

  $("cr-inp-restore")?.addEventListener("change", async (ev) => {
    const f = ev.target.files?.[0]; ev.target.value = "";
    if (!f || !can("manageBackups")) return;
    try {
      const pkg = JSON.parse(await f.text());
      if (pkg.schema !== "CRMSFLOW_BACKUP_V34" || !pkg.data) throw new Error("Invalid CRM backup schema.");
      const calc = await sha256Hex(JSON.stringify(pkg.data));
      if (pkg.checksumSha256 && pkg.checksumSha256 !== calc) throw new Error("Checksum mismatch — backup corrupted or altered!");
      if (!window.confirm(`Restore verified CRM backup (${(pkg.data.customers || []).length} customers, ${(pkg.data.leads || []).length} leads) without deleting audit/consent logs?`)) return;
      const batch = writeBatch(db);
      for (const c of (pkg.data.customers || []).slice(0, 200)) if (c.id) batch.set(doc(db, "cr_orgs", orgId, "customers", c.id), { ...c, updatedAt: serverTimestamp() }, { merge: true });
      for (const l of (pkg.data.leads || []).slice(0, 200)) if (l.id) batch.set(doc(db, "cr_orgs", orgId, "leads", l.id), { ...l, updatedAt: serverTimestamp() }, { merge: true });
      await batch.commit();
      await writeCrAudit("BACKUP_RESTORED", f.name, `Verified SHA-256 ${calc.slice(0, 12)}`);
      await loadCloudData();
      renderActiveTab();
      flash("✔ Verified CRM backup restored safely.", "ok");
    } catch (err) {
      flash("Restore blocked: " + (err.message || err.code), "error");
    }
  });
}

// ==============================================================================
// BOOT FROM FLOWVERSE BRIDGE SSO (Works on /crm/ AND https://crmsflow.pages.dev!)
// ==============================================================================
async function bootFromBridge(br) {
  bridge = br;
  orgId = br.workspaceUid || br.uid || "";
  staffRole = String(br.role || "workspace_owner").toLowerCase();
  isAdmin = Boolean(br.isAdmin);
  isReadOnly = Boolean(br.isReadOnly || WORKSPACE_STAFF_ROLES[staffRole]?.readOnly);
  callerEmail = br.email || "";
  callerUid = br.uid || "";

  if ($("cr-tk-due")) $("cr-tk-due").value = todayIsoIst();
  if ($("cr-op-close")) $("cr-op-close").value = addDaysIso(15);
  if ($("cr-qt-valid")) $("cr-qt-valid").value = addDaysIso(15);

  let savedMode = "SIMPLE";
  try { savedMode = localStorage.getItem(`fv_crm_mode_${orgId}`) || "SIMPLE"; } catch {}
  applyWorkingMode(savedMode);
  wireHandlers();

  offlineCtrl = mountOfflineQueuePill({ containerSelector: ".cr-top-right", namespace: `crm_${orgId}`, onSyncNow: syncOfflineCrmOps });
  window.addEventListener("online", () => updateTopbarAndAlerts());
  window.addEventListener("offline", () => updateTopbarAndAlerts());

  const crHdr = $("cr-topbar");
  const crTog = $("cr-btn-toggle-topbar");
  if (crHdr && crTog && !crTog.dataset.fvBound) {
    crTog.dataset.fvBound = "1";
    const applyCrTop = (c) => {
      crHdr.classList.toggle("is-collapsed", c);
      crTog.textContent = c ? "▾ Tools" : "▴";
      crTog.setAttribute("aria-expanded", String(!c));
    };
    let initC = window.innerWidth <= 768;
    try { const s = localStorage.getItem("fv_cr_topbar_c_v43"); if (s === "1") initC = true; else if (s === "0") initC = false; } catch {}
    applyCrTop(initC);
    crTog.addEventListener("click", () => {
      const n = !crHdr.classList.contains("is-collapsed");
      applyCrTop(n);
      try { localStorage.setItem("fv_cr_topbar_c_v43", n ? "1" : "0"); } catch {}
    });
  }

  switchTab("dash");
  try {
    await loadCloudData();
  } catch (err) {
    console.warn("[CRMSFlow] Initial cloud sync warning:", err);
  }
  switchTab(getActiveTabKey() || "dash");
  if (navigator.onLine !== false) setTimeout(() => offlineCtrl?.triggerSync(), 1800);
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}
