// HRMSFlow — Commercial-Grade Indian HRMS Runtime (v33.0.0)
// Reuses existing FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & `FlowVerseBridge` SSO.
// All sensitive PII (Bank A/C, IFSC, PAN, UAN/ESIC) stored in restricted `hr_orgs/{orgId}/employee_sensitive/{empId}`.
// Zero hardcoded statutory rates; all payroll calculations driven by editable `compliance_config` & `compliance_rules`.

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
  buildStaffAttendanceWhatsAppSlip,
  buildWhatsAppUrl,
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
  HRMS_VERSION,
  HRMS_SHORT_VERSION,
  DEFAULT_COMPLIANCE_REGISTER,
  DEFAULT_POLICY_TEMPLATES,
  FLOWVERSE_HRMS_LINKS,
  createBlankComplianceConfig,
  round2,
  escapeHtml,
  formatInr,
  todayIsoIst,
  currentMonthIsoIst,
  currentTimeHmIst,
  normalizeCode,
  buildDeterministicHrKey,
  generateEmployeeCode,
  daysInMonth,
  maskSensitiveValue,
  hasHrmsPermission,
  isHrManagerRole,
  computeAttendanceMetrics,
  validateLeaveApplication,
  computeEmployeePayrollLine,
  computeFullAndFinalSettlement,
  renderLetterHtml,
  renderPayslipHtml,
  rowsToCsv,
  parseCsvText,
  buildExcelSpreadsheetMl,
  mapEmployeesToLinkedModulePreview,
  computeHrDashboardStats
} from "/hrms/hrms-engine.js";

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
let lastPreviewPayroll = null;

// Collections State
let orgDoc = {};
let branches = [];
let departments = [];
let designations = [];
let shifts = [];
let holidays = [];
let policies = [];
let complianceRules = [];
let complianceConfig = createBlankComplianceConfig();
let employees = [];
let sensitiveMap = {};
let attendance = [];
let leaves = [];
let payrollRuns = [];
let fnfList = [];
let expenses = [];
let vacancies = [];
let applicants = [];
let reviews = [];
let trainings = [];
let assets = [];
let exits = [];
let announcements = [];
let auditLogs = [];

function can(permKey) {
  return hasHrmsPermission(staffRole, permKey, isAdmin);
}

function isMgr() {
  return isHrManagerRole(staffRole, isAdmin);
}

function flash(msg, type = "info") {
  const stack = $("hr-toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  const safe = ["ok", "warn", "error", "info"].includes(type) ? type : "info";
  el.className = `hr-toast ${safe}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => { el.remove(); }, safe === "error" ? 6500 : 4200);
}

async function withHrBtn(btn, busyText, fn) {
  if (btn && btn.dataset.hrBusy === "1") return;
  const orig = btn ? btn.textContent : "";
  if (btn) {
    btn.dataset.hrBusy = "1";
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
      ? "Network offline or unreachable. Data was not falsely marked saved."
      : (err?.message || err?.code || "Unexpected error");
    flash(`Action failed: ${friendly}`, "error");
  } finally {
    if (btn) {
      btn.dataset.hrBusy = "";
      btn.disabled = false;
      if (orig) btn.textContent = orig;
    }
  }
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
  flash("Could not open print dialog — downloaded printable document HTML instead.", "warn");
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(String(text || ""));
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getMyEmployeeRecord() {
  const em = String(callerEmail || "").trim().toLowerCase();
  return (
    employees.find((e) => e.linkedUid && e.linkedUid === callerUid) ||
    employees.find((e) => em && String(e.email || "").trim().toLowerCase() === em) ||
    null
  );
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

async function writeHrAudit(action, target, details) {
  if (!orgId || isReadOnly) return;
  try {
    await addDoc(collection(db, "hr_orgs", orgId, "audit_logs"), {
      action,
      target: String(target || ""),
      details: String(details || ""),
      actorUid: callerUid,
      actorEmail: callerEmail,
      actorRole: staffRole,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("[HRMSFlow Audit]", err);
  }
}

// ==============================================================================
// TAB & MODE NAVIGATION (Simple default, Growth, Enterprise)
// ==============================================================================
const TABS = [
  "dash", "ess", "emp", "att", "leave", "payroll", "exp",
  "recruit", "perf", "assets", "exit", "compliance", "reports", "setup"
];

function switchTab(tabKey) {
  for (const t of TABS) {
    const btn = $(`htab-${t}`);
    const pane = $(`hpane-${t}`);
    if (btn) btn.classList.toggle("active", t === tabKey);
    if (pane) pane.classList.toggle("hidden", t !== tabKey);
  }
  renderActiveTab(tabKey);
}

function getActiveTabKey() {
  const active = document.querySelector(".hr-tab.active");
  if (!active) return "dash";
  return active.id.replace(/^htab-/, "");
}

function applyWorkingMode(mode) {
  const m = ["SIMPLE", "GROWTH", "ENTERPRISE"].includes(String(mode || "").toUpperCase())
    ? String(mode).toUpperCase()
    : "SIMPLE";
  workingMode = m;
  try { localStorage.setItem(`fv_hrms_mode_${orgId || "def"}`, m); } catch {}

  const labels = {
    SIMPLE: "🟢 Simple Mode",
    GROWTH: "🔵 Growth Mode",
    ENTERPRISE: "🟣 Enterprise Mode"
  };
  if ($("hr-mode-label")) $("hr-mode-label").textContent = labels[m];
  document.querySelectorAll(".hr-mode-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === m);
  });

  // Hide advanced HR tabs in Simple mode (Employee Self-Service & core ops stay visible!)
  const simpleHidden = new Set(["htab-recruit", "htab-perf", "htab-assets", "htab-exit", "htab-compliance", "htab-setup"]);
  const growthHidden = new Set(["htab-perf"]);
  for (const el of document.querySelectorAll(".hr-tab")) {
    const hideIt = (m === "SIMPLE" && simpleHidden.has(el.id)) || (m === "GROWTH" && growthHidden.has(el.id));
    el.classList.toggle("hidden", hideIt);
  }
  // If employee-only role, restrict tabs strictly to ESS & Dashboard!
  if (staffRole === "employee" && !isAdmin) {
    for (const el of document.querySelectorAll(".hr-tab")) {
      const keep = ["htab-ess", "htab-leave", "htab-exp"].includes(el.id);
      el.classList.toggle("hidden", !keep);
    }
  }
}

// ==============================================================================
// LOAD ALL ORG DATA FROM `hr_orgs/{orgId}` (Safe per-collection catches!)
// ==============================================================================
async function safeGetDocs(colName) {
  try {
    const snap = await getDocs(collection(db, "hr_orgs", orgId, colName));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn(`[HRMSFlow] Could not load ${colName}:`, err?.code || err?.message);
    return [];
  }
}

async function loadCloudData() {
  if (!orgId) return { ok: false, error: "Workspace ID missing" };
  try {
    const rootSnap = await getDoc(doc(db, "hr_orgs", orgId)).catch(() => null);
    orgDoc = rootSnap && rootSnap.exists() ? rootSnap.data() : {
      name: bridge?.companyName || "My Organization",
      state: bridge?.businessSetup?.state || "",
      empCodePrefix: "EMP",
      complianceConfig: createBlankComplianceConfig()
    };
    complianceConfig = {
      ...createBlankComplianceConfig(),
      ...(orgDoc.complianceConfig || {})
    };

    const empOnly = staffRole === "employee" && !isAdmin;
    if (empOnly) {
      const [empList, attList, lvList, prList, expList, annList, holList, shList] = await Promise.all([
        safeGetDocs("employees"),
        safeGetDocs("attendance"),
        safeGetDocs("leaves"),
        safeGetDocs("payroll_runs"),
        safeGetDocs("expenses"),
        safeGetDocs("announcements"),
        safeGetDocs("holidays"),
        safeGetDocs("shifts")
      ]);
      employees = empList;
      attendance = attList.sort((a, b) => String(b.dateStr || "").localeCompare(String(a.dateStr || "")));
      leaves = lvList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      payrollRuns = prList.sort((a, b) => String(b.monthStr || "").localeCompare(String(a.monthStr || "")));
      expenses = expList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      announcements = annList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      holidays = holList.sort((a, b) => String(a.dateStr || "").localeCompare(String(b.dateStr || "")));
      shifts = shList;
      sensitiveMap = {};
    } else {
      const [
        brList, depList, dsgList, shList, holList, polList, cmpList,
        empList, sensList, attList, lvList, prList, fnfDocs, expList,
        vacList, appList, revList, trList, asList, exList, annList, audList
      ] = await Promise.all([
        safeGetDocs("branches"),
        safeGetDocs("departments"),
        safeGetDocs("designations"),
        safeGetDocs("shifts"),
        safeGetDocs("holidays"),
        safeGetDocs("policies"),
        safeGetDocs("compliance_rules"),
        safeGetDocs("employees"),
        can("viewSensitivePii") ? safeGetDocs("employee_sensitive") : Promise.resolve([]),
        safeGetDocs("attendance"),
        safeGetDocs("leaves"),
        safeGetDocs("payroll_runs"),
        safeGetDocs("fnf_settlements"),
        safeGetDocs("expenses"),
        safeGetDocs("vacancies"),
        safeGetDocs("applicants"),
        safeGetDocs("reviews"),
        safeGetDocs("trainings"),
        safeGetDocs("assets"),
        safeGetDocs("exits"),
        safeGetDocs("announcements"),
        safeGetDocs("audit_logs")
      ]);

      branches = brList;
      departments = depList;
      designations = dsgList;
      shifts = shList;
      holidays = holList.sort((a, b) => String(a.dateStr || "").localeCompare(String(b.dateStr || "")));
      policies = polList;
      complianceRules = cmpList;
      employees = empList.sort((a, b) => String(a.empCode || "").localeCompare(String(b.empCode || "")));
      sensitiveMap = {};
      for (const s of sensList) sensitiveMap[s.id] = s;
      attendance = attList.sort((a, b) => String(b.dateStr || "").localeCompare(String(a.dateStr || "")));
      leaves = lvList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      payrollRuns = prList.sort((a, b) => String(b.monthStr || "").localeCompare(String(a.monthStr || "")));
      fnfList = fnfDocs.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      expenses = expList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      vacancies = vacList;
      applicants = appList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      reviews = revList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      trainings = trList;
      assets = asList;
      exits = exList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      announcements = annList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      auditLogs = audList.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    }

    // Initialize tenant root if owner/HR Admin visiting for the first time
    if (!rootSnap?.exists() && can("manageSetup") && !isReadOnly) {
      await setDoc(doc(db, "hr_orgs", orgId), {
        id: orgId,
        orgId,
        ownerUid: orgId,
        workspaceUid: orgId,
        name: bridge?.companyName || "My Organization",
        state: bridge?.businessSetup?.state || "",
        empCodePrefix: "EMP",
        version: HRMS_VERSION,
        complianceConfig,
        setupCompleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      if (!orgDoc.setupCompleted) show("hr-wizard-modal");
    }

    populateDropdowns();
    updateTopbarAndBadges();
    return { ok: true, error: "" };
  } catch (err) {
    console.warn("[HRMSFlow Load]", err);
    return { ok: false, error: err?.message || err?.code || "Failed to load HRMS data" };
  }
}

function updateTopbarAndBadges() {
  if ($("hr-brand-name")) {
    $("hr-brand-name").innerHTML = `${escapeHtml(orgDoc.name || bridge?.companyName || "HRMSFlow")} — HRMSFlow <span class="hr-ver-chip">${HRMS_SHORT_VERSION}</span>`;
  }
  const roleLabel = isAdmin ? "SUPER ADMIN" : (WORKSPACE_STAFF_ROLES[staffRole]?.label || staffRole).split(" ")[0].toUpperCase();
  if ($("hr-role-pill")) $("hr-role-pill").textContent = roleLabel;
  if ($("hr-conn-pill")) {
    const on = navigator.onLine !== false;
    $("hr-conn-pill").textContent = on ? "● Online" : "● Offline";
    $("hr-conn-pill").className = `hr-pill ${on ? "ok" : "warn"}`;
  }
  if (isReadOnly) show("hr-ro-banner"); else hide("hr-ro-banner");

  const unverifiedRules = (complianceRules.length ? complianceRules : DEFAULT_COMPLIANCE_REGISTER)
    .filter((r) => r.verificationStatus !== "VERIFIED").length;
  if (unverifiedRules > 0 && isMgr()) show("hr-ca-warn-banner"); else hide("hr-ca-warn-banner");

  const pendLeaves = leaves.filter((l) => l.status === "PENDING").length;
  const pendExp = expenses.filter((x) => x.status === "PENDING").length;
  const pendExits = exits.filter((x) => x.status === "OPEN").length;
  const totPend = pendLeaves + pendExp + pendExits;
  const cntEl = $("hcnt-pending");
  if (cntEl) {
    cntEl.textContent = String(totPend);
    cntEl.classList.toggle("hidden", totPend === 0);
  }
  if ($("hr-qa-leave")) $("hr-qa-leave").textContent = `${pendLeaves} pending request(s)`;
  if ($("hr-qa-exp")) $("hr-qa-exp").textContent = `${pendExp} pending claim(s)`;
  if ($("hr-qa-comp")) $("hr-qa-comp").textContent = `${unverifiedRules} act(s) need CA review`;
}

function fillSelect(id, opts, placeholder = "— Select —") {
  const el = $(id);
  if (!el) return;
  const prev = el.value;
  el.innerHTML = (placeholder ? `<option value="">${escapeHtml(placeholder)}</option>` : "") +
    opts.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
  if (prev && opts.some((o) => o.value === prev)) el.value = prev;
}

function populateDropdowns() {
  const brOpts = branches.map((b) => ({ value: b.name, label: `${b.name}${b.state ? ` (${b.state})` : ""}` }));
  const depOpts = departments.map((d) => ({ value: d.name, label: d.name }));
  const dsgOpts = designations.map((d) => ({ value: d.name, label: d.name }));
  const shOpts = shifts.map((s) => ({ value: s.id, label: `${s.name} (${s.start}-${s.end})` }));
  const empOpts = employees.map((e) => ({ value: e.id, label: `${e.empCode || ""} ${e.name}`.trim() }));
  const vacOpts = vacancies.filter((v) => v.status !== "CLOSED").map((v) => ({ value: v.id, label: `${v.title} (${v.openings || 1})` }));

  fillSelect("hr-emp-branch", brOpts, "Main Branch");
  fillSelect("hr-emp-dept", depOpts, "General");
  fillSelect("hr-emp-desig", dsgOpts, "Executive");
  fillSelect("hr-emp-manager", empOpts, "None / Owner");
  fillSelect("hr-emp-shift", shOpts, "Default (09:30-18:30)");
  fillSelect("hr-att-emp", empOpts, "Choose employee...");
  fillSelect("hr-att-shift", shOpts, "Default Shift");
  fillSelect("hr-lv-emp", empOpts, "Choose employee...");
  fillSelect("hr-fnf-emp", empOpts, "Choose employee...");
  fillSelect("hr-exp-emp", empOpts, "Choose employee...");
  fillSelect("hr-pf-emp", empOpts, "Choose employee...");
  fillSelect("hr-tr-emp", empOpts, "Choose employee...");
  fillSelect("hr-as-emp", empOpts, "Unassigned (Pool)");
  fillSelect("hr-ex-emp", empOpts, "Choose employee...");
  fillSelect("hr-vac-dept", depOpts, "General");
  fillSelect("hr-app-vac", vacOpts, "Select Vacancy");
}

// ==============================================================================
// RENDERERS FOR ALL 12 MODULES (A-L)
// ==============================================================================
function renderDashboard() {
  const stats = computeHrDashboardStats({ employees, attendance, leaves, payrollRuns, exits, vacancies, expenses });
  const kpis = [
    { lbl: "Active Employees", val: String(stats.activeCount), sub: `Attrition: ${stats.attritionPct}%`, cls: "" },
    { lbl: "Present Today", val: String(stats.presentToday), sub: `Absent: ${stats.absentToday} (${stats.absenteeismPct}%)`, cls: "ok" },
    { lbl: "Pending Leaves", val: String(stats.pendingLeaves), sub: `Liability ~${formatInr(stats.leaveLiabilityInr)}`, cls: "warn" },
    { lbl: "Last Payroll Net", val: formatInr(stats.latestPayrollNet), sub: `${stats.latestPayrollMonth} · CTC ${formatInr(stats.latestPayrollCtc)}`, cls: "teal" },
    { lbl: "Pending Expenses", val: String(stats.pendingExpenses), sub: "Awaiting approval", cls: "orange" },
    { lbl: "Open Vacancies", val: String(stats.openVacancies), sub: `${stats.pendingExits} active exit(s)`, cls: "purple" }
  ];
  if ($("hr-kpi-grid")) {
    $("hr-kpi-grid").innerHTML = kpis.map((k) =>
      `<div class="hr-kpi ${k.cls}"><div class="hr-kpi-lbl">${escapeHtml(k.lbl)}</div><div class="hr-kpi-val">${escapeHtml(k.val)}</div><div class="hr-kpi-sub">${escapeHtml(k.sub)}</div></div>`
    ).join("");
  }
  if ($("hr-announce-list")) {
    $("hr-announce-list").innerHTML = announcements.length
      ? announcements.slice(0, 6).map((a) =>
          `<div style="padding:8px 10px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#F8FAFC;font-size:12.5px;"><strong>${escapeHtml(a.text)}</strong><div class="hr-muted">${escapeHtml(a.dateStr || "")} · ${escapeHtml(a.byEmail || "")}</div></div>`
        ).join("")
      : `<p class="hr-muted">No announcements posted yet.</p>`;
  }
}

function renderEss() {
  const me = getMyEmployeeRecord();
  if ($("hr-ess-profile-box")) {
    if (!me) {
      $("hr-ess-profile-box").innerHTML = `<div class="hr-banner warn"><span>No Employee profile is linked to <strong>${escapeHtml(callerEmail || callerUid)}</strong> yet. Ask HR Admin to enter your work email in the <strong>Employees</strong> tab.</span></div>`;
    } else {
      $("hr-ess-profile-box").innerHTML = `<div class="hr-kpi-grid">
        <div class="hr-kpi"><div class="hr-kpi-lbl">Employee ID</div><div class="hr-kpi-val">${escapeHtml(me.empCode)}</div><div class="hr-kpi-sub">${escapeHtml(me.name)}</div></div>
        <div class="hr-kpi teal"><div class="hr-kpi-lbl">Role &amp; Branch</div><div class="hr-kpi-val" style="font-size:15px;">${escapeHtml(me.designation || "—")}</div><div class="hr-kpi-sub">${escapeHtml(me.department || "")} · ${escapeHtml(me.branch || "")}</div></div>
        <div class="hr-kpi ok"><div class="hr-kpi-lbl">EL / PL Balance</div><div class="hr-kpi-val">${escapeHtml(String(me.leaveBalance?.EL ?? 0))} d</div><div class="hr-kpi-sub">CL: ${me.leaveBalance?.CL ?? 6} d · SL: ${me.leaveBalance?.SL ?? 6} d</div></div>
        <div class="hr-kpi purple"><div class="hr-kpi-lbl">Status</div><div class="hr-kpi-val" style="font-size:16px;">${escapeHtml(me.status || "ACTIVE")}</div><div class="hr-kpi-sub">Joined ${escapeHtml(me.dateOfJoining || "—")}</div></div>
      </div>`;
      if ($("hr-ess-phone")) $("hr-ess-phone").value = me.phone || "";
      if ($("hr-ess-emg")) $("hr-ess-emg").value = me.emergencyContact || "";
      if ($("hr-ess-addr")) $("hr-ess-addr").value = me.address || "";
    }
  }
  const myAtt = me ? attendance.filter((a) => a.employeeId === me.id).slice(0, 8) : [];
  if ($("hr-ess-att-list")) {
    $("hr-ess-att-list").innerHTML = myAtt.length
      ? myAtt.map((a) => `<div style="padding:6px 8px;border-bottom:1px solid var(--border-soft);font-size:12px;"><strong>${escapeHtml(a.dateStr)}</strong> · ${escapeHtml(a.checkIn || "—")}–${escapeHtml(a.checkOut || "—")} · <span class="tag info">${escapeHtml(a.status)}</span></div>`).join("")
      : `<p class="hr-muted">No attendance punches recorded yet.</p>`;
  }
  const myLv = me ? leaves.filter((l) => l.employeeId === me.id).slice(0, 8) : [];
  if ($("hr-ess-leave-list")) {
    $("hr-ess-leave-list").innerHTML = myLv.length
      ? myLv.map((l) => `<div style="padding:6px 8px;border-bottom:1px solid var(--border-soft);font-size:12px;"><strong>${escapeHtml(l.leaveType)}</strong> ${escapeHtml(l.fromDate)} → ${escapeHtml(l.toDate)} (${l.days}d) <span class="tag ${l.status === "APPROVED" ? "ok" : l.status === "REJECTED" ? "err" : "warn"}">${escapeHtml(l.status)}</span></div>`).join("")
      : `<p class="hr-muted">No leave applications yet.</p>`;
  }
  if ($("hr-ess-docs-list")) {
    const mySlips = [];
    if (me) {
      for (const r of payrollRuns) {
        const ln = (r.lines || []).find((x) => x.employeeId === me.id);
        if (ln) mySlips.push({ run: r, line: ln });
      }
    }
    $("hr-ess-docs-list").innerHTML = (me ? `<div class="btn-row" style="margin-bottom:8px;">
      <button type="button" class="btn btn-outline btn-sm" data-ess-letter="APPOINTMENT">📄 Appointment Letter</button>
      <button type="button" class="btn btn-outline btn-sm" data-ess-letter="EXPERIENCE">📄 Experience Cert</button>
    </div>` : "") + (mySlips.length
      ? mySlips.slice(0, 6).map((s) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-bottom:1px solid var(--border-soft);font-size:12px;"><span><strong>${escapeHtml(s.run.monthStr)}</strong> · Net ${formatInr(s.line.netPay)}</span><button type="button" class="btn btn-primary btn-sm" data-dl-slip="${escapeHtml(s.run.id)}__${escapeHtml(s.line.employeeId)}">Payslip PDF</button></div>`).join("")
      : `<p class="hr-muted">Approved payslips will appear here.</p>`);

    $("hr-ess-docs-list").querySelectorAll("[data-ess-letter]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!me) return;
        const html = renderLetterHtml({ letterType: b.dataset.essLetter, company: orgDoc, employee: me });
        openPrintableHtml(html, `${me.empCode}_${b.dataset.essLetter}.html`);
      });
    });
    $("hr-ess-docs-list").querySelectorAll("[data-dl-slip]").forEach((b) => {
      b.addEventListener("click", () => {
        const [rId, eId] = b.dataset.dlSlip.split("__");
        openPayslipFor(rId, eId);
      });
    });
  }
}

function renderEmployees() {
  const q = ($("hr-emp-search")?.value || "").trim().toLowerCase();
  const list = employees.filter((e) => !q || `${e.empCode} ${e.name} ${e.department} ${e.branch} ${e.designation}`.toLowerCase().includes(q));
  const tbody = $("hr-emp-tbody");
  if (!tbody) return;
  tbody.innerHTML = list.length
    ? list.map((e) => {
        const sens = sensitiveMap[e.id] || {};
        const piiTxt = can("viewSensitivePii")
          ? `A/C:${maskSensitiveValue(sens.bankAccount)} · PAN:${maskSensitiveValue(sens.pan)}`
          : "Protected";
        const gross = e.payType === "DAILY" ? `${formatInr(e.dailyRate || e.monthlyBasic)}/day` : formatInr(e.monthlyGross || e.monthlyBasic);
        return `<tr>
          <td><strong>${escapeHtml(e.empCode)}</strong></td>
          <td><strong>${escapeHtml(e.name)}</strong><div class="hr-muted">${escapeHtml(e.phone || "")} ${escapeHtml(e.email || "")}</div></td>
          <td>${escapeHtml(e.department || "—")}<div class="hr-muted">${escapeHtml(e.branch || "—")}</div></td>
          <td>${escapeHtml(e.designation || "—")}${e.linkedApp ? `<div class="tag purple">${escapeHtml(e.linkedApp)}</div>` : ""}</td>
          <td class="num">${gross}</td>
          <td style="font-size:11px;color:#475569;">${escapeHtml(piiTxt)}</td>
          <td><span class="tag ${e.status === "ACTIVE" ? "ok" : e.status === "NOTICE" ? "warn" : "info"}">${escapeHtml(e.status || "ACTIVE")}</span></td>
          <td><div class="btn-row">
            ${can("manageEmployees") ? `<button type="button" class="btn btn-outline btn-sm" data-emp-edit="${escapeHtml(e.id)}">Edit</button>` : ""}
            <button type="button" class="btn btn-outline btn-sm" data-emp-letter="APPOINTMENT" data-emp-id="${escapeHtml(e.id)}">Appt</button>
            <button type="button" class="btn btn-outline btn-sm" data-emp-letter="CONFIRMATION" data-emp-id="${escapeHtml(e.id)}">Confirm</button>
            <button type="button" class="btn btn-outline btn-sm" data-emp-letter="PROMOTION" data-emp-id="${escapeHtml(e.id)}">Promo</button>
            <button type="button" class="btn btn-outline btn-sm" data-emp-letter="TRANSFER" data-emp-id="${escapeHtml(e.id)}">Transfer</button>
          </div></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="8" class="hr-muted" style="text-align:center;padding:16px;">No employees registered yet. Use the form above or click <strong>✨ Load Sample Team</strong> on the Dashboard.</td></tr>`;

  tbody.querySelectorAll("[data-emp-edit]").forEach((btn) => {
    btn.addEventListener("click", () => loadEmployeeIntoForm(btn.dataset.empEdit));
  });
  tbody.querySelectorAll("[data-emp-letter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const emp = employees.find((x) => x.id === btn.dataset.empId);
      if (!emp) return;
      openPrintableHtml(renderLetterHtml({ letterType: btn.dataset.empLetter, company: orgDoc, employee: emp }), `${emp.empCode}_${btn.dataset.empLetter}.html`);
    });
  });
}

function loadEmployeeIntoForm(empId) {
  const e = employees.find((x) => x.id === empId);
  if (!e) return;
  const sens = sensitiveMap[e.id] || {};
  $("hr-emp-edit-id").value = e.id;
  $("hr-emp-name").value = e.name || "";
  $("hr-emp-phone").value = e.phone || "";
  $("hr-emp-email").value = e.email || "";
  $("hr-emp-branch").value = e.branch || "";
  $("hr-emp-dept").value = e.department || "";
  $("hr-emp-desig").value = e.designation || "";
  $("hr-emp-manager").value = e.managerId || "";
  $("hr-emp-doj").value = e.dateOfJoining || todayIsoIst();
  $("hr-emp-paytype").value = e.payType || "MONTHLY";
  $("hr-emp-basic").value = String(e.payType === "DAILY" ? (e.dailyRate || e.monthlyBasic || 0) : (e.monthlyBasic || 0));
  $("hr-emp-hra").value = String(e.monthlyHra || 0);
  $("hr-emp-special").value = String(e.monthlySpecial || 0);
  $("hr-emp-state").value = e.workState || orgDoc.state || "";
  $("hr-emp-shift").value = e.shiftId || "";
  $("hr-emp-qual").value = e.qualifications || "";
  $("hr-emp-linkapp").value = e.linkedApp || "";
  $("hr-emp-notice").value = String(e.noticePeriodDays ?? 30);
  $("hr-emp-el").value = String(e.leaveBalance?.EL ?? 12);
  $("hr-emp-status").value = e.status || "ACTIVE";
  if (can("viewSensitivePii")) {
    $("hr-emp-bank").value = sens.bankAccount || "";
    $("hr-emp-ifsc").value = sens.ifsc || "";
    $("hr-emp-pan").value = sens.pan || "";
    $("hr-emp-uan").value = sens.uanOrEsic || "";
  }
  $("hr-form-emp")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAttendance() {
  if ($("hr-shifts-list")) {
    $("hr-shifts-list").innerHTML = shifts.length
      ? shifts.map((s) => `<div style="padding:6px 9px;border:1px solid var(--border-soft);border-radius:8px;margin-bottom:5px;font-size:12px;"><strong>${escapeHtml(s.name)}</strong> · ${escapeHtml(s.start)}–${escapeHtml(s.end)} · Grace ${s.graceInMin || 0}m · Break ${s.breakMin || 0}m</div>`).join("")
      : `<p class="hr-muted">Using default General Shift (09:30–18:30, 15m grace, 30m break).</p>`;
  }
  const fDate = $("hr-att-filter-date")?.value || "";
  const list = fDate ? attendance.filter((a) => a.dateStr === fDate) : attendance.slice(0, 60);
  const tbody = $("hr-att-tbody");
  if (!tbody) return;
  tbody.innerHTML = list.length
    ? list.map((a) => `<tr>
        <td>${escapeHtml(a.dateStr)}</td>
        <td><strong>${escapeHtml(a.employeeName || a.employeeId)}</strong></td>
        <td>${escapeHtml(a.checkIn || "—")} / ${escapeHtml(a.checkOut || "—")}</td>
        <td class="num">${Number(a.workedHours || 0).toFixed(2)}</td>
        <td class="num">${Number(a.lateMin || 0)}</td>
        <td class="num">${Number(a.earlyOutMin || 0)}</td>
        <td class="num">${Number(a.overtimeMin || 0)}</td>
        <td><span class="tag ${a.status === "PRESENT" ? "ok" : a.status === "HALF_DAY" ? "warn" : "info"}">${escapeHtml(a.status)}</span></td>
        <td style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">${can("approveAttendance") && a.correctionPending ? `<button type="button" class="btn btn-ok btn-sm" data-att-appr="${escapeHtml(a.id)}">Approve</button>` : escapeHtml(a.approvalStatus || "OK")}<a href="${escapeHtml(buildWhatsAppUrl((employees.find((e) => e.id === a.employeeId)?.phone || ""), buildStaffAttendanceWhatsAppSlip({ companyName: orgDoc.name || bridge?.companyName || "My Organization", monthStr: a.dateStr || "", employeeName: a.employeeName || a.employeeId, shiftLabel: a.shiftName || "General Shift", presentDays: a.status === "PRESENT" ? 1 : 0, halfDays: a.status === "HALF_DAY" ? 1 : 0, leaveDays: a.status === "LEAVE" ? 1 : 0, absentDays: a.status === "ABSENT" ? 1 : 0, lateMinTotal: a.lateMin || 0, overtimeMinTotal: a.overtimeMin || 0, workedHoursTotal: a.workedHours || 0 })))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="text-decoration:none;padding:3px 7px;min-height:28px;">💬 Slip</a></td>
      </tr>`).join("")
    : `<tr><td colspan="9" class="hr-muted" style="text-align:center;padding:14px;">No attendance records found.</td></tr>`;

  tbody.querySelectorAll("[data-att-appr]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      await updateDoc(doc(db, "hr_orgs", orgId, "attendance", btn.dataset.attAppr), {
        correctionPending: false, approvalStatus: "APPROVED", approvedBy: callerEmail, updatedAt: serverTimestamp()
      });
      await writeHrAudit("ATTENDANCE_CORRECTION_APPROVED", btn.dataset.attAppr, "Approved attendance correction");
      await loadCloudData();
      renderAttendance();
      flash("✔ Attendance correction approved.", "ok");
    }));
  });
}

function renderLeaves() {
  if ($("hr-holiday-list")) {
    $("hr-holiday-list").innerHTML = holidays.length
      ? holidays.map((h) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-bottom:1px solid var(--border-soft);font-size:12px;"><span><strong>${escapeHtml(h.dateStr)}</strong> — ${escapeHtml(h.name)} (${escapeHtml(h.state || "ALL")})</span>${can("manageSetup") ? `<button type="button" class="btn btn-outline btn-sm" data-hol-del="${escapeHtml(h.id)}">✕</button>` : ""}</div>`).join("")
      : `<p class="hr-muted">No holidays added yet.</p>`;
    $("hr-holiday-list").querySelectorAll("[data-hol-del]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!window.confirm("Remove this holiday?")) return;
        withHrBtn(b, "...", async () => {
          await deleteDoc(doc(db, "hr_orgs", orgId, "holidays", b.dataset.holDel));
          await writeHrAudit("HOLIDAY_DELETED", b.dataset.holDel, "Removed holiday");
          await loadCloudData();
          renderLeaves();
          flash("Holiday removed.", "ok");
        });
      });
    });
  }
  const tbody = $("hr-leave-tbody");
  if (!tbody) return;
  tbody.innerHTML = leaves.length
    ? leaves.map((l) => `<tr>
        <td><strong>${escapeHtml(l.employeeName || l.employeeId)}</strong></td>
        <td>${escapeHtml(l.leaveType)}</td>
        <td>${escapeHtml(l.fromDate)} → ${escapeHtml(l.toDate)}</td>
        <td class="num">${l.days}</td>
        <td>${escapeHtml(l.reason || "—")}</td>
        <td><span class="tag ${l.status === "APPROVED" ? "ok" : l.status === "REJECTED" ? "err" : "warn"}">${escapeHtml(l.status)}</span></td>
        <td><div class="btn-row">
          ${can("approveLeave") && l.status === "PENDING" ? `
            <button type="button" class="btn btn-ok btn-sm" data-lv-act="APPROVED" data-lv-id="${escapeHtml(l.id)}">Approve</button>
            <button type="button" class="btn btn-danger btn-sm" data-lv-act="REJECTED" data-lv-id="${escapeHtml(l.id)}">Reject</button>` : "—"}
        </div></td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="hr-muted" style="text-align:center;padding:14px;">No leave applications yet.</td></tr>`;

  tbody.querySelectorAll("[data-lv-act]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      const lvId = btn.dataset.lvId;
      const nextSt = btn.dataset.lvAct;
      const lv = leaves.find((x) => x.id === lvId);
      if (!lv) return;
      if (lv.linkedUid && lv.linkedUid === callerUid && !isAdmin) {
        flash("You cannot approve your own leave request.", "error");
        return;
      }
      await runTransaction(db, async (tx) => {
        const lRef = doc(db, "hr_orgs", orgId, "leaves", lvId);
        const lSnap = await tx.get(lRef);
        if (!lSnap.exists() || lSnap.data().status !== "PENDING") throw new Error("Leave already processed.");
        if (nextSt === "APPROVED" && lv.leaveType !== "LOP") {
          const eRef = doc(db, "hr_orgs", orgId, "employees", lv.employeeId);
          const eSnap = await tx.get(eRef);
          if (eSnap.exists()) {
            const bal = { ...(eSnap.data().leaveBalance || { CL: 6, SL: 6, EL: 12 }) };
            const k = bal[lv.leaveType] !== undefined ? lv.leaveType : "EL";
            bal[k] = round2(Math.max(0, Number(bal[k] || 0) - Number(lv.days || 0)));
            tx.set(eRef, { leaveBalance: bal, updatedAt: serverTimestamp() }, { merge: true });
          }
        }
        tx.set(lRef, { status: nextSt, decidedBy: callerEmail, decidedAtMs: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
      });
      await writeHrAudit(`LEAVE_${nextSt}`, lvId, `${lv.employeeName} ${lv.leaveType} (${lv.days}d)`);
      await loadCloudData();
      renderLeaves();
      flash(`✔ Leave marked ${nextSt}.`, "ok");
    }));
  });
}

function buildPayrollPreview(monthStr) {
  const calDays = daysInMonth(monthStr);
  const activeEmps = employees.filter((e) => ["ACTIVE", "PROBATION", "NOTICE"].includes(String(e.status || "ACTIVE").toUpperCase()));
  const lines = [];
  for (const emp of activeEmps) {
    const mAtt = attendance.filter((a) => a.employeeId === emp.id && String(a.dateStr || "").startsWith(monthStr));
    const presentDays = mAtt.reduce((s, a) => {
      if (["PRESENT", "PRESENT_INCOMPLETE", "WEEKLY_OFF_WORKED", "HOLIDAY", "WEEKLY_OFF"].includes(a.status)) return s + 1;
      if (a.status === "HALF_DAY") return s + 0.5;
      return s;
    }, 0);
    const otHours = round2(mAtt.reduce((s, a) => s + Number(a.overtimeMin || 0), 0) / 60);
    const lopLeave = leaves
      .filter((l) => l.employeeId === emp.id && l.status === "APPROVED" && l.leaveType === "LOP" && String(l.fromDate || "").startsWith(monthStr))
      .reduce((s, l) => s + Number(l.days || 0), 0);
    const payableDays = emp.payType === "DAILY"
      ? Math.max(0, presentDays)
      : (mAtt.length > 0 ? Math.min(calDays, presentDays + Math.max(0, calDays - mAtt.length - lopLeave)) : Math.max(0, calDays - lopLeave));

    const ln = computeEmployeePayrollLine({
      employee: emp,
      salaryStructure: {
        payType: emp.payType || "MONTHLY",
        dailyRate: emp.dailyRate || emp.monthlyBasic || 0,
        basic: emp.monthlyBasic || 0,
        hra: emp.monthlyHra || 0,
        specialAllowance: emp.monthlySpecial || 0
      },
      monthStr,
      totalCalendarDays: calDays,
      payableDays,
      overtimeHours: otHours,
      complianceConfig
    });
    lines.push(ln);
  }
  const totalGross = round2(lines.reduce((s, l) => s + l.grossEarnings, 0));
  const totalDed = round2(lines.reduce((s, l) => s + l.totalDeductions, 0));
  const totalNet = round2(lines.reduce((s, l) => s + l.netPay, 0));
  const totalCtc = round2(lines.reduce((s, l) => s + l.ctcMonthly, 0));
  const hasNeg = lines.some((l) => l.netPayNegativeBlocked);
  return { monthStr, lines, totalGross, totalDed, totalNet, totalCtc, hasNeg };
}

function renderPayroll() {
  if ($("hr-pay-month") && !$("hr-pay-month").value) $("hr-pay-month").value = currentMonthIsoIst();
  const tbody = $("hr-pay-tbody");
  if (tbody && lastPreviewPayroll) {
    $("hr-pay-preview-summary").innerHTML = `Preview <strong>${escapeHtml(lastPreviewPayroll.monthStr)}</strong>: ${lastPreviewPayroll.lines.length} employees · Gross <strong>${formatInr(lastPreviewPayroll.totalGross)}</strong> · Deductions <strong>${formatInr(lastPreviewPayroll.totalDed)}</strong> · Net <strong>${formatInr(lastPreviewPayroll.totalNet)}</strong> · CTC <strong>${formatInr(lastPreviewPayroll.totalCtc)}</strong>`;
    tbody.innerHTML = lastPreviewPayroll.lines.map((l) => `<tr>
      <td><strong>${escapeHtml(l.employeeName)}</strong><div class="hr-muted">${escapeHtml(l.empCode)}</div></td>
      <td class="num">${l.payableDays} / ${l.calendarDays}</td>
      <td class="num">${formatInr(l.grossEarnings)}</td>
      <td class="num">${formatInr(l.deductions.empPf + l.deductions.empEsi)}</td>
      <td class="num">${formatInr(l.deductions.professionalTax + l.deductions.tdsMonthly)}</td>
      <td class="num">${formatInr(l.deductions.advanceRecovery + l.deductions.otherDeduction)}</td>
      <td class="num"><strong>${formatInr(l.netPay)}</strong></td>
      <td class="num">${formatInr(l.ctcMonthly)}</td>
      <td>${l.netPayNegativeBlocked ? '<span class="tag err">NEG BLOCKED</span>' : '<span class="tag ok">READY</span>'}</td>
    </tr>`).join("");
    if ($("hr-btn-pay-approve")) $("hr-btn-pay-approve").disabled = !can("approvePayroll") || lastPreviewPayroll.hasNeg || !lastPreviewPayroll.lines.length;
  }

  const rtbody = $("hr-pay-runs-tbody");
  if (rtbody) {
    rtbody.innerHTML = payrollRuns.length
      ? payrollRuns.map((r) => `<tr>
          <td><strong>${escapeHtml(r.monthStr)}</strong></td>
          <td class="num">${(r.lines || []).length}</td>
          <td class="num">${formatInr(r.totalGross)}</td>
          <td class="num">${formatInr(r.totalDed)}</td>
          <td class="num"><strong>${formatInr(r.totalNetPay)}</strong></td>
          <td class="num">${formatInr(r.totalCtc)}</td>
          <td><span class="tag ok">${escapeHtml(r.status || "APPROVED")}</span></td>
          <td><div class="btn-row">
            <button type="button" class="btn btn-outline btn-sm" data-run-slip="${escapeHtml(r.id)}">Slips</button>
          </div></td>
        </tr>`).join("")
      : `<tr><td colspan="8" class="hr-muted" style="text-align:center;padding:14px;">No approved payroll runs yet.</td></tr>`;

    rtbody.querySelectorAll("[data-run-slip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const run = payrollRuns.find((x) => x.id === btn.dataset.runSlip);
        if (!run || !(run.lines || []).length) return;
        openPayslipFor(run.id, run.lines[0].employeeId);
      });
    });
  }
}

function openPayslipFor(runId, empId) {
  const run = payrollRuns.find((x) => x.id === runId);
  if (!run) return;
  const line = (run.lines || []).find((x) => x.employeeId === empId);
  if (!line) return;
  const sens = sensitiveMap[empId] || {};
  openPrintableHtml(
    renderPayslipHtml({
      company: orgDoc,
      line,
      bankMasked: maskSensitiveValue(sens.bankAccount),
      uanMasked: maskSensitiveValue(sens.uanOrEsic),
      esicMasked: ""
    }),
    `Payslip_${line.empCode}_${line.monthStr}.html`
  );
}

function renderExpenses() {
  const tbody = $("hr-exp-tbody");
  if (!tbody) return;
  tbody.innerHTML = expenses.length
    ? expenses.map((x) => `<tr>
        <td>${escapeHtml(x.dateStr)}</td>
        <td><strong>${escapeHtml(x.employeeName || x.employeeId)}</strong></td>
        <td>${escapeHtml(x.category)}</td>
        <td class="num">${formatInr(x.amountInr)}</td>
        <td>${escapeHtml(x.docRef || "—")}</td>
        <td><span class="tag ${x.status === "PAID" || x.status === "APPROVED" ? "ok" : x.status === "REJECTED" ? "err" : "warn"}">${escapeHtml(x.status)}</span></td>
        <td><div class="btn-row">
          ${can("approveExpense") && x.status === "PENDING" ? `<button type="button" class="btn btn-ok btn-sm" data-exp-st="APPROVED" data-exp-id="${escapeHtml(x.id)}">Approve</button><button type="button" class="btn btn-danger btn-sm" data-exp-st="REJECTED" data-exp-id="${escapeHtml(x.id)}">Reject</button>` : ""}
          ${can("approveExpense") && x.status === "APPROVED" ? `<button type="button" class="btn btn-primary btn-sm" data-exp-st="PAID" data-exp-id="${escapeHtml(x.id)}">Mark Paid</button>` : ""}
        </div></td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="hr-muted" style="text-align:center;padding:14px;">No expense claims submitted yet.</td></tr>`;

  tbody.querySelectorAll("[data-exp-st]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      await updateDoc(doc(db, "hr_orgs", orgId, "expenses", btn.dataset.expId), {
        status: btn.dataset.expSt, updatedAt: serverTimestamp(), actionBy: callerEmail
      });
      await writeHrAudit(`EXPENSE_${btn.dataset.expSt}`, btn.dataset.expId, `Updated claim status to ${btn.dataset.expSt}`);
      await loadCloudData();
      renderExpenses();
      flash(`✔ Expense claim marked ${btn.dataset.expSt}.`, "ok");
    }));
  });
}

function renderRecruitment() {
  if ($("hr-vac-list")) {
    $("hr-vac-list").innerHTML = vacancies.length
      ? vacancies.map((v) => `<div style="padding:7px 9px;border:1px solid var(--border-soft);border-radius:8px;margin-bottom:5px;font-size:12px;"><strong>${escapeHtml(v.title)}</strong> · ${escapeHtml(v.department || "General")} · ${v.openings || 1} opening(s) · ${formatInr(v.budgetMonthlyInr || 0)}/mo <span class="tag ok">${escapeHtml(v.status || "OPEN")}</span></div>`).join("")
      : `<p class="hr-muted">No open vacancies yet.</p>`;
  }
  const tbody = $("hr-app-tbody");
  if (!tbody) return;
  tbody.innerHTML = applicants.length
    ? applicants.map((a) => `<tr>
        <td><strong>${escapeHtml(a.name)}</strong></td>
        <td>${escapeHtml(a.vacancyTitle || "")}</td>
        <td>${escapeHtml(a.phone)}</td>
        <td>${escapeHtml(a.interviewAt || "—")}</td>
        <td>${escapeHtml(String(a.score || "—"))}</td>
        <td><span class="tag info">${escapeHtml(a.stage || "APPLIED")}</span></td>
        <td><div class="btn-row">
          <button type="button" class="btn btn-outline btn-sm" data-app-st="SHORTLISTED" data-app-id="${escapeHtml(a.id)}">Shortlist</button>
          <button type="button" class="btn btn-ok btn-sm" data-app-st="OFFERED" data-app-id="${escapeHtml(a.id)}">Offer Letter</button>
        </div></td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="hr-muted" style="text-align:center;padding:14px;">No applicants registered yet.</td></tr>`;

  tbody.querySelectorAll("[data-app-st]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      const a = applicants.find((x) => x.id === btn.dataset.appId);
      if (!a) return;
      await updateDoc(doc(db, "hr_orgs", orgId, "applicants", a.id), { stage: btn.dataset.appSt, updatedAt: serverTimestamp() });
      if (btn.dataset.appSt === "OFFERED") {
        openPrintableHtml(renderLetterHtml({
          letterType: "OFFER", company: orgDoc,
          employee: { name: a.name, designation: a.vacancyTitle, department: "" },
          extra: { ctcMonthly: a.budgetMonthlyInr || 0 }
        }), `Offer_${a.name.replace(/\s+/g, "_")}.html`);
      }
      await loadCloudData();
      renderRecruitment();
      flash(`✔ Applicant updated to ${btn.dataset.appSt}.`, "ok");
    }));
  });
}

function renderPerformance() {
  if ($("hr-perf-list")) {
    $("hr-perf-list").innerHTML = reviews.length
      ? reviews.map((r) => `<div style="padding:7px 9px;border-bottom:1px solid var(--border-soft);font-size:12px;"><strong>${escapeHtml(r.employeeName)}</strong> (${escapeHtml(r.cycle)}) — Rating <strong>${escapeHtml(String(r.rating))}/5</strong><div class="hr-muted">${escapeHtml(r.goal)}</div></div>`).join("")
      : `<p class="hr-muted">No reviews added yet.</p>`;
  }
  if ($("hr-train-list")) {
    $("hr-train-list").innerHTML = trainings.length
      ? trainings.map((t) => `<div style="padding:7px 9px;border-bottom:1px solid var(--border-soft);font-size:12px;"><strong>${escapeHtml(t.employeeName)}</strong> · ${escapeHtml(t.topic)} <span class="tag ${t.status === "COMPLETED" ? "ok" : "warn"}">${escapeHtml(t.status)}</span></div>`).join("")
      : `<p class="hr-muted">No training records yet.</p>`;
  }
}

function renderAssets() {
  const tbody = $("hr-asset-tbody");
  if (!tbody) return;
  tbody.innerHTML = assets.length
    ? assets.map((a) => `<tr>
        <td><strong>${escapeHtml(a.name)}</strong></td>
        <td>${escapeHtml(a.serialNo || "—")}</td>
        <td class="num">${formatInr(a.valueInr || 0)}</td>
        <td>${escapeHtml(a.employeeName || "Pool")}</td>
        <td><span class="tag ${a.status === "RETURNED" ? "ok" : "info"}">${escapeHtml(a.status || "ALLOCATED")}</span></td>
        <td>${a.status !== "RETURNED" && can("manageAssets") ? `<button type="button" class="btn btn-ok btn-sm" data-as-ret="${escapeHtml(a.id)}">Mark Returned</button>` : "—"}</td>
      </tr>`).join("")
    : `<tr><td colspan="6" class="hr-muted" style="text-align:center;padding:14px;">No assets allocated yet.</td></tr>`;

  tbody.querySelectorAll("[data-as-ret]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      await updateDoc(doc(db, "hr_orgs", orgId, "assets", btn.dataset.asRet), {
        status: "RETURNED", returnedOn: todayIsoIst(), updatedAt: serverTimestamp()
      });
      await writeHrAudit("ASSET_RETURNED", btn.dataset.asRet, "Marked asset returned");
      await loadCloudData();
      renderAssets();
      flash("✔ Asset marked RETURNED.", "ok");
    }));
  });
}

function renderExits() {
  const tbody = $("hr-exit-tbody");
  if (!tbody) return;
  tbody.innerHTML = exits.length
    ? exits.map((x) => {
        const emp = employees.find((e) => e.id === x.employeeId);
        return `<tr>
          <td><strong>${escapeHtml(x.employeeName || x.employeeId)}</strong></td>
          <td>${escapeHtml(x.resignDate)}</td>
          <td>${escapeHtml(x.lastWorkingDay)}</td>
          <td>${x.assetsCleared ? '<span class="tag ok">YES</span>' : '<span class="tag warn">NO</span>'}</td>
          <td><span class="tag ${x.status === "COMPLETED" ? "ok" : "warn"}">${escapeHtml(x.status)}</span></td>
          <td><div class="btn-row">
            ${can("approveExit") && x.status === "OPEN" ? `<button type="button" class="btn btn-ok btn-sm" data-ex-close="${escapeHtml(x.id)}">Approve &amp; Close</button>` : ""}
            <button type="button" class="btn btn-outline btn-sm" data-ex-letter="RELIEVING" data-ex-id="${escapeHtml(x.id)}">Relieving</button>
            <button type="button" class="btn btn-outline btn-sm" data-ex-letter="EXPERIENCE" data-ex-id="${escapeHtml(x.id)}">Exp Cert</button>
          </div></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="6" class="hr-muted" style="text-align:center;padding:14px;">No exit records.</td></tr>`;

  tbody.querySelectorAll("[data-ex-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!window.confirm("Approve exit, mark employee SEPARATED, and unlock Relieving/Experience letters?")) return;
      withHrBtn(btn, "...", async () => {
        const x = exits.find((e) => e.id === btn.dataset.exClose);
        if (!x) return;
        const batch = writeBatch(db);
        batch.set(doc(db, "hr_orgs", orgId, "exits", x.id), { status: "COMPLETED", assetsCleared: true, updatedAt: serverTimestamp() }, { merge: true });
        if (x.employeeId) batch.set(doc(db, "hr_orgs", orgId, "employees", x.employeeId), { status: "SEPARATED", exitDate: x.lastWorkingDay, updatedAt: serverTimestamp() }, { merge: true });
        await batch.commit();
        await writeHrAudit("EXIT_COMPLETED", x.id, `${x.employeeName} relieved ${x.lastWorkingDay}`);
        await loadCloudData();
        renderExits();
        flash("✔ Exit approved & employee status updated to SEPARATED.", "ok");
      });
    });
  });

  tbody.querySelectorAll("[data-ex-letter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const x = exits.find((e) => e.id === btn.dataset.exId);
      if (!x) return;
      const emp = employees.find((e) => e.id === x.employeeId) || { name: x.employeeName, empCode: "", designation: "" };
      openPrintableHtml(renderLetterHtml({
        letterType: btn.dataset.exLetter, company: orgDoc, employee: emp, extra: { lastWorkingDay: x.lastWorkingDay }
      }), `${emp.empCode || "EMP"}_${btn.dataset.exLetter}.html`);
    });
  });
}

function renderCompliance() {
  const c = complianceConfig || createBlankComplianceConfig();
  if ($("hr-c-pf-on")) $("hr-c-pf-on").checked = Boolean(c.epf?.enabled);
  if ($("hr-c-pf-emp")) $("hr-c-pf-emp").value = String(c.epf?.employeeRatePct || 0);
  if ($("hr-c-pf-er")) $("hr-c-pf-er").value = String(c.epf?.employerRatePct || 0);
  if ($("hr-c-pf-ceil")) $("hr-c-pf-ceil").value = String(c.epf?.wageCeilingInr || 0);
  if ($("hr-c-esi-on")) $("hr-c-esi-on").checked = Boolean(c.esi?.enabled);
  if ($("hr-c-esi-emp")) $("hr-c-esi-emp").value = String(c.esi?.employeeRatePct || 0);
  if ($("hr-c-esi-er")) $("hr-c-esi-er").value = String(c.esi?.employerRatePct || 0);
  if ($("hr-c-esi-ceil")) $("hr-c-esi-ceil").value = String(c.esi?.grossCeilingInr || 0);
  if ($("hr-c-ot-on")) $("hr-c-ot-on").checked = Boolean(c.overtime?.enabled);
  if ($("hr-c-ot-mult")) $("hr-c-ot-mult").value = String(c.overtime?.multiplier || 0);
  if ($("hr-c-pt-on")) $("hr-c-pt-on").checked = Boolean(c.professionalTax?.enabled);
  if ($("hr-c-pt-state")) $("hr-c-pt-state").value = c.professionalTax?.defaultState || orgDoc.state || "";
  if ($("hr-c-tds-on")) $("hr-c-tds-on").checked = Boolean(c.tds?.enabled);
  if ($("hr-c-tds-std")) $("hr-c-tds-std").value = String(c.tds?.standardDeductionInr || 0);
  if ($("hr-c-tds-cess")) $("hr-c-tds-cess").value = String(c.tds?.cessPct || 0);
  if ($("hr-c-grat-on")) $("hr-c-grat-on").checked = Boolean(c.gratuity?.enabled);
  if ($("hr-c-grat-yrs")) $("hr-c-grat-yrs").value = String(c.gratuity?.minYears ?? 5);
  if ($("hr-c-grat-pct")) $("hr-c-grat-pct").value = String(c.gratuity?.provisionPct || 0);
  if ($("hr-c-pt-slabs")) $("hr-c-pt-slabs").value = JSON.stringify(c.professionalTax?.slabs || []);
  if ($("hr-c-tds-slabs")) $("hr-c-tds-slabs").value = JSON.stringify(c.tds?.slabs || []);

  const regList = complianceRules.length ? complianceRules : DEFAULT_COMPLIANCE_REGISTER;
  const tbody = $("hr-comp-tbody");
  if (!tbody) return;
  tbody.innerHTML = regList.map((r) => `<tr>
    <td><strong>${escapeHtml(r.legislation)}</strong><div class="hr-muted">${escapeHtml(r.professionalWarning || "")}</div></td>
    <td>${escapeHtml(r.jurisdiction || "")}</td>
    <td>${escapeHtml(r.sourceNotification || "—")}<div class="hr-muted">Eff: ${escapeHtml(r.effectiveDate || "Pending")}</div></td>
    <td>${escapeHtml(r.lastVerifiedDate || "—")} / ${escapeHtml(r.nextReviewDate || "—")}</td>
    <td><span class="tag ${r.verificationStatus === "VERIFIED" ? "ok" : "warn"}">${escapeHtml(r.verificationStatus || "VERIFY_WITH_CA")}</span></td>
    <td>${can("manageCompliance") ? `<button type="button" class="btn btn-outline btn-sm" data-comp-ver="${escapeHtml(r.id)}">Mark Verified</button>` : "—"}</td>
  </tr>`).join("");

  tbody.querySelectorAll("[data-comp-ver]").forEach((btn) => {
    btn.addEventListener("click", () => withHrBtn(btn, "...", async () => {
      const id = btn.dataset.compVer;
      const base = regList.find((x) => x.id === id);
      if (!base) return;
      const note = window.prompt("Enter Gazette / Circular Notification No. verified by your CA/CS:", base.sourceNotification || "");
      if (note === null) return;
      const today = todayIsoIst();
      await setDoc(doc(db, "hr_orgs", orgId, "compliance_rules", id), {
        ...base,
        sourceNotification: note.trim() || base.sourceNotification,
        lastVerifiedDate: today,
        nextReviewDate: `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`,
        verificationStatus: "VERIFIED",
        verifiedBy: callerEmail,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await writeHrAudit("COMPLIANCE_VERIFIED", id, `Verified ${base.legislation}`);
      await loadCloudData();
      renderCompliance();
      flash("✔ Compliance rule marked VERIFIED with today's date.", "ok");
    }));
  });
}

function renderReports() {
  const stats = computeHrDashboardStats({ employees, attendance, leaves, payrollRuns, exits, vacancies, expenses });
  const deptRows = Object.keys(stats.deptCounts).map((d) =>
    `<tr><td><strong>${escapeHtml(d)}</strong></td><td class="num">${stats.deptCounts[d]}</td><td class="num">${formatInr(stats.deptCost[d] || 0)}</td></tr>`
  ).join("");
  if ($("hr-reports-body")) {
    $("hr-reports-body").innerHTML = `<div class="hr-grid-2">
      <div><h3 style="margin:0 0 8px;font-size:14px;">Department-Wise Strength &amp; Monthly Gross</h3>
      <div class="hr-table-wrap"><table class="hr-tbl"><thead><tr><th>Department</th><th class="num">Headcount</th><th class="num">Gross/Mo</th></tr></thead><tbody>${deptRows || '<tr><td colspan="3" class="hr-muted">No employees yet.</td></tr>'}</tbody></table></div></div>
      <div><h3 style="margin:0 0 8px;font-size:14px;">Summary Snapshot</h3>
      <ul style="font-size:13px;line-height:1.9;padding-left:18px;margin:0;">
        <li>Active / Separated Employees: <strong>${stats.activeCount} / ${stats.separatedCount}</strong> (Attrition: <strong>${stats.attritionPct}%</strong>)</li>
        <li>Today Attendance: <strong>${stats.presentToday}</strong> present, <strong>${stats.absentToday}</strong> absent (${stats.absenteeismPct}%)</li>
        <li>Estimated Earned Leave Liability: <strong>${formatInr(stats.leaveLiabilityInr)}</strong></li>
        <li>Latest Payroll (${escapeHtml(stats.latestPayrollMonth)}): Net <strong>${formatInr(stats.latestPayrollNet)}</strong> · CTC <strong>${formatInr(stats.latestPayrollCtc)}</strong></li>
      </ul></div>
    </div>`;
  }
}

function renderSetup() {
  if ($("hr-org-items-list")) {
    $("hr-org-items-list").innerHTML =
      `<div style="font-size:12px;"><strong>Branches:</strong> ${branches.map((b) => escapeHtml(b.name)).join(", ") || "—"}<br/>` +
      `<strong>Departments:</strong> ${departments.map((d) => escapeHtml(d.name)).join(", ") || "—"}<br/>` +
      `<strong>Designations:</strong> ${designations.map((d) => escapeHtml(d.name)).join(", ") || "—"}</div>`;
  }
  if ($("hr-policies-list")) {
    const pList = policies.length ? policies : DEFAULT_POLICY_TEMPLATES;
    $("hr-policies-list").innerHTML = pList.map((p) =>
      `<div style="padding:8px 10px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#F8FAFC;font-size:12px;"><strong>${escapeHtml(p.title)}</strong> <span class="tag info">${escapeHtml(p.category || "POLICY")}</span><div class="hr-muted" style="margin-top:3px;">${escapeHtml(p.body)}</div></div>`
    ).join("");
  }
  if ($("hr-integrations-body")) {
    const enabledApps = bridge?.enabledApps || [];
    $("hr-integrations-body").innerHTML = `<div class="hr-grid-2">${FLOWVERSE_HRMS_LINKS.map((lk) => {
      const sub = enabledApps.includes(lk.appId);
      const matches = mapEmployeesToLinkedModulePreview(employees, lk.appId);
      return `<div style="border:1px solid var(--border-soft);border-radius:10px;padding:10px;background:#F8FAFC;font-size:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong>${escapeHtml(lk.name)}</strong><span class="tag ${sub ? "ok" : "warn"}">${sub ? "SUBSCRIBED" : "NOT ACTIVE"}</span></div>
        <div class="hr-muted" style="margin-top:4px;">${escapeHtml(lk.linkScope)}<br/><em>Authority: ${escapeHtml(lk.authoritativeSource)}</em><br/>Mapped active employees: <strong>${matches.length}</strong></div>
      </div>`;
    }).join("")}</div>`;
  }
  if ($("hr-audit-tbody")) {
    $("hr-audit-tbody").innerHTML = auditLogs.length
      ? auditLogs.slice(0, 40).map((a) => `<tr><td>${escapeHtml(new Date(a.createdAtMs || Date.now()).toLocaleString("en-IN"))}</td><td>${escapeHtml(a.actorEmail || a.actorUid || "")}</td><td><strong>${escapeHtml(a.action)}</strong></td><td>${escapeHtml(a.target || "")}</td><td>${escapeHtml(a.details || "")}</td></tr>`).join("")
      : `<tr><td colspan="5" class="hr-muted" style="text-align:center;padding:14px;">Audit log entries appear here automatically.</td></tr>`;
  }
}

function renderActiveTab(tabKey = getActiveTabKey()) {
  if (tabKey === "dash") renderDashboard();
  else if (tabKey === "ess") renderEss();
  else if (tabKey === "emp") renderEmployees();
  else if (tabKey === "att") renderAttendance();
  else if (tabKey === "leave") renderLeaves();
  else if (tabKey === "payroll") renderPayroll();
  else if (tabKey === "exp") renderExpenses();
  else if (tabKey === "recruit") renderRecruitment();
  else if (tabKey === "perf") renderPerformance();
  else if (tabKey === "assets") renderAssets();
  else if (tabKey === "exit") renderExits();
  else if (tabKey === "compliance") renderCompliance();
  else if (tabKey === "reports") renderReports();
  else if (tabKey === "setup") renderSetup();
}

// ==============================================================================
// OFFLINE ATTENDANCE SYNC
// ==============================================================================
async function syncOfflineAttendance() {
  if (!orgId || isReadOnly) return;
  const ns = `hrms_${orgId}`;
  const queued = listOfflineOps(ns);
  if (!queued.length) return;
  let synced = 0;
  for (const item of queued) {
    try {
      await setDoc(doc(db, "hr_orgs", orgId, "attendance", item.id), {
        ...item.payload, syncedFromOffline: true, updatedAt: serverTimestamp()
      }, { merge: true });
      removeOfflineOp(ns, item.id);
      synced += 1;
    } catch (err) {
      if (isLikelyOfflineError(err)) break;
    }
  }
  if (synced > 0) {
    await loadCloudData();
    renderActiveTab();
    flash(`✔ Synced ${synced} offline attendance punch(es) to cloud.`, "ok");
  }
}

// ==============================================================================
// EVENT HANDLERS
// ==============================================================================
function wireHandlers() {
  document.querySelectorAll(".hr-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.id.replace(/^htab-/, "")));
  });
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jump.replace(/^htab-/, "")));
  });
  document.querySelectorAll(".hr-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyWorkingMode(btn.dataset.mode));
  });
  $("hr-btn-jump-comp")?.addEventListener("click", () => switchTab("compliance"));
  $("hr-btn-refresh")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Refreshing...", async () => {
    await loadCloudData();
    renderActiveTab();
    flash("✔ Data refreshed from cloud.", "ok");
  }));
  $("hr-btn-wizard")?.addEventListener("click", () => show("hr-wizard-modal"));
  $("hr-btn-close-wiz")?.addEventListener("click", () => hide("hr-wizard-modal"));
  $("hr-btn-skip-wiz")?.addEventListener("click", () => hide("hr-wizard-modal"));
  $("hr-emp-search")?.addEventListener("input", () => renderEmployees());
  $("hr-att-filter-date")?.addEventListener("change", () => renderAttendance());
  $("hr-btn-reset-emp")?.addEventListener("click", () => {
    $("hr-form-emp")?.reset();
    $("hr-emp-edit-id").value = "";
    if ($("hr-emp-doj")) $("hr-emp-doj").value = todayIsoIst();
  });

  // Setup Wizard
  $("hr-form-wizard")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Setting up...", async () => {
      if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
      const co = $("hr-w-co").value.trim();
      const st = $("hr-w-state").value.trim();
      const est = $("hr-w-est").value;
      const pfx = normalizeCode($("hr-w-prefix").value, "EMP");
      const batch = writeBatch(db);
      batch.set(doc(db, "hr_orgs", orgId), {
        name: co, state: st, establishmentType: est, empCodePrefix: pfx, setupCompleted: true, updatedAt: serverTimestamp()
      }, { merge: true });
      batch.set(doc(db, "hr_orgs", orgId, "branches", "br_hq"), { id: "br_hq", name: "Main Branch", state: st, code: "HO" }, { merge: true });
      for (const dn of ["Operations", "Sales", "Accounts & HR"]) {
        const id = buildDeterministicHrKey("dep", dn);
        batch.set(doc(db, "hr_orgs", orgId, "departments", id), { id, name: dn }, { merge: true });
      }
      for (const ds of ["Manager", "Executive", "Staff"]) {
        const id = buildDeterministicHrKey("dsg", ds);
        batch.set(doc(db, "hr_orgs", orgId, "designations", id), { id, name: ds }, { merge: true });
      }
      batch.set(doc(db, "hr_orgs", orgId, "shifts", "sh_gen"), { id: "sh_gen", name: "General Shift", start: "09:30", end: "18:30", graceInMin: 15, breakMin: 30 }, { merge: true });
      for (const pol of DEFAULT_POLICY_TEMPLATES) {
        batch.set(doc(db, "hr_orgs", orgId, "policies", pol.id), { ...pol, updatedAt: serverTimestamp() }, { merge: true });
      }
      await batch.commit();
      await writeHrAudit("SETUP_COMPLETED", orgId, `${co} (${st}, ${est})`);
      hide("hr-wizard-modal");
      await loadCloudData();
      renderActiveTab();
      flash("✔ HRMSFlow quick setup complete! Default branch, departments, shift & policies created.", "ok");
    });
  });

  // Sample Demo Team Seeder
  $("hr-btn-seed-demo")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Seeding...", async () => {
    if (!can("manageEmployees")) { flash("Permission denied.", "error"); return; }
    if (!window.confirm("Add 3 sample employee records and a sample holiday to explore HRMSFlow?")) return;
    const batch = writeBatch(db);
    const sample = [
      { name: "Rohan Kulkarni", phone: "9845011122", dept: "Sales", desig: "Sales Executive", basic: 22000, hra: 8000, app: "distribution" },
      { name: "Priya Nair", phone: "9845033344", dept: "Operations", desig: "Store Cashier", basic: 16000, hra: 5000, app: "retail" },
      { name: "Amit Verma", phone: "9845055566", dept: "Accounts & HR", desig: "Site Engineer", basic: 28000, hra: 9000, app: "build" }
    ];
    sample.forEach((s, idx) => {
      const id = buildDeterministicHrKey("emp_demo", s.name);
      batch.set(doc(db, "hr_orgs", orgId, "employees", id), {
        id, empCode: generateEmployeeCode({ prefix: orgDoc.empCodePrefix || "EMP", branchCode: "HO", seq: employees.length + idx + 1 }),
        name: s.name, phone: s.phone, branch: "Main Branch", department: s.dept, designation: s.desig,
        dateOfJoining: todayIsoIst(), payType: "MONTHLY", monthlyBasic: s.basic, monthlyHra: s.hra,
        monthlySpecial: 0, monthlyGross: s.basic + s.hra, workState: orgDoc.state || "Karnataka",
        linkedApp: s.app, noticePeriodDays: 30, leaveBalance: { CL: 6, SL: 6, EL: 12 }, status: "ACTIVE",
        createdAtMs: Date.now() + idx, updatedAt: serverTimestamp()
      }, { merge: true });
    });
    batch.set(doc(db, "hr_orgs", orgId, "holidays", "hol_rd"), { id: "hol_rd", dateStr: "2027-01-26", name: "Republic Day", state: "ALL" }, { merge: true });
    await batch.commit();
    await loadCloudData();
    renderActiveTab();
    flash("✔ Sample team & holiday loaded!", "ok");
  }));

  // Employee Save
  $("hr-form-emp")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn($("hr-btn-save-emp"), "Saving...", async () => {
      if (!can("manageEmployees")) { flash("Permission denied.", "error"); return; }
      const editId = ($("hr-emp-edit-id").value || "").trim();
      const name = $("hr-emp-name").value.trim();
      const phone = $("hr-emp-phone").value.trim();
      const payType = $("hr-emp-paytype").value;
      const basic = Math.max(0, Number($("hr-emp-basic").value || 0));
      const hra = payType === "DAILY" ? 0 : Math.max(0, Number($("hr-emp-hra").value || 0));
      const special = payType === "DAILY" ? 0 : Math.max(0, Number($("hr-emp-special").value || 0));
      const existing = editId ? employees.find((x) => x.id === editId) : null;
      const empId = editId || buildDeterministicHrKey("emp", `${name}_${phone}`);
      const empCode = existing?.empCode || generateEmployeeCode({ prefix: orgDoc.empCodePrefix || "EMP", branchCode: ($("hr-emp-branch").value || "HO").slice(0, 4), seq: employees.length + 1 });

      const empData = {
        id: empId, empCode, name, phone,
        email: $("hr-emp-email").value.trim().toLowerCase(),
        branch: $("hr-emp-branch").value || "Main Branch",
        department: $("hr-emp-dept").value || "General",
        designation: $("hr-emp-desig").value || "Executive",
        managerId: $("hr-emp-manager").value || "",
        dateOfJoining: $("hr-emp-doj").value || todayIsoIst(),
        payType,
        dailyRate: payType === "DAILY" ? basic : 0,
        monthlyBasic: payType === "DAILY" ? 0 : basic,
        monthlyHra: hra,
        monthlySpecial: special,
        monthlyGross: payType === "DAILY" ? basic : round2(basic + hra + special),
        workState: $("hr-emp-state").value.trim() || orgDoc.state || "",
        shiftId: $("hr-emp-shift").value || "",
        qualifications: $("hr-emp-qual").value.trim(),
        linkedApp: $("hr-emp-linkapp").value || "",
        noticePeriodDays: Math.max(0, Number($("hr-emp-notice").value || 30)),
        leaveBalance: existing?.leaveBalance || { CL: 6, SL: 6, EL: Math.max(0, Number($("hr-emp-el").value || 12)) },
        status: $("hr-emp-status").value || "ACTIVE",
        updatedAt: serverTimestamp()
      };
      if (!existing) empData.createdAtMs = Date.now();
      await setDoc(doc(db, "hr_orgs", orgId, "employees", empId), empData, { merge: true });

      if (can("viewSensitivePii")) {
        const bank = $("hr-emp-bank").value.trim();
        const ifsc = $("hr-emp-ifsc").value.trim().toUpperCase();
        const pan = $("hr-emp-pan").value.trim().toUpperCase();
        const uan = $("hr-emp-uan").value.trim().toUpperCase();
        if (bank || ifsc || pan || uan) {
          await setDoc(doc(db, "hr_orgs", orgId, "employee_sensitive", empId), {
            id: empId, linkedEmail: empData.email, bankAccount: bank, ifsc, pan, uanOrEsic: uan, updatedAt: serverTimestamp()
          }, { merge: true });
        }
      }
      await writeHrAudit(existing ? "EMPLOYEE_UPDATED" : "EMPLOYEE_CREATED", empCode, `${name} (${empData.status})`);
      $("hr-form-emp").reset();
      $("hr-emp-edit-id").value = "";
      await loadCloudData();
      renderEmployees();
      flash(`✔ Employee ${empCode} (${name}) saved cleanly.`, "ok");
    });
  });

  // CSV Template & Import
  $("hr-btn-emp-csv-tpl")?.addEventListener("click", () => {
    const csv = rowsToCsv(
      ["Name", "Phone", "Email", "Branch", "Department", "Designation", "DateOfJoining", "PayType", "BasicOrDailyRate", "HRA", "SpecialAllowance", "WorkState"],
      [["Sample Employee", "9800000001", "emp@company.in", "Main Branch", "Sales", "Executive", todayIsoIst(), "MONTHLY", "18000", "6000", "2000", orgDoc.state || "Karnataka"]]
    );
    downloadBlob("hrmsflow-employees-template.csv", csv, "text/csv;charset=utf-8");
  });
  $("hr-inp-emp-csv")?.addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file || !can("manageEmployees")) return;
    try {
      const txt = await file.text();
      const { records } = parseCsvText(txt);
      if (!records.length) { flash("CSV file is empty.", "warn"); return; }
      const batch = writeBatch(db);
      let added = 0;
      records.forEach((r, idx) => {
        if (!r.Name) return;
        const id = buildDeterministicHrKey("emp", `${r.Name}_${r.Phone || idx}`);
        const basic = Math.max(0, Number(r.BasicOrDailyRate || 0));
        const hra = Math.max(0, Number(r.HRA || 0));
        const sp = Math.max(0, Number(r.SpecialAllowance || 0));
        batch.set(doc(db, "hr_orgs", orgId, "employees", id), {
          id, empCode: generateEmployeeCode({ prefix: orgDoc.empCodePrefix || "EMP", seq: employees.length + idx + 1 }),
          name: r.Name, phone: r.Phone || "", email: String(r.Email || "").toLowerCase(),
          branch: r.Branch || "Main Branch", department: r.Department || "General", designation: r.Designation || "Executive",
          dateOfJoining: r.DateOfJoining || todayIsoIst(), payType: String(r.PayType || "MONTHLY").toUpperCase(),
          dailyRate: r.PayType === "DAILY" ? basic : 0, monthlyBasic: r.PayType === "DAILY" ? 0 : basic,
          monthlyHra: hra, monthlySpecial: sp, monthlyGross: r.PayType === "DAILY" ? basic : round2(basic + hra + sp),
          workState: r.WorkState || orgDoc.state || "", status: "ACTIVE", leaveBalance: { CL: 6, SL: 6, EL: 12 }, updatedAt: serverTimestamp()
        }, { merge: true });
        added += 1;
      });
      await batch.commit();
      await writeHrAudit("EMPLOYEE_CSV_IMPORT", `${added}_records`, `Imported from ${file.name}`);
      await loadCloudData();
      renderEmployees();
      flash(`✔ Imported ${added} employee(s) from CSV.`, "ok");
    } catch (err) {
      flash("CSV import failed: " + (err.message || err.code), "error");
    }
  });

  // Attendance & Shifts
  $("hr-form-att")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      const empId = $("hr-att-emp").value;
      const emp = employees.find((x) => x.id === empId);
      const dateStr = $("hr-att-date").value || todayIsoIst();
      if (!emp) { flash("Choose an employee.", "warn"); return; }
      const sh = shifts.find((s) => s.id === $("hr-att-shift").value) || shifts[0] || { start: "09:30", end: "18:30", graceInMin: 15, breakMin: 30 };
      const isHol = holidays.some((h) => h.dateStr === dateStr && (h.state === "ALL" || h.state === emp.workState));
      const metrics = computeAttendanceMetrics({
        checkIn: $("hr-att-in").value, checkOut: $("hr-att-out").value,
        shiftStart: sh.start, shiftEnd: sh.end, graceInMin: sh.graceInMin, breakMin: sh.breakMin, isHoliday: isHol
      });
      const attId = `${empId}_${dateStr}`;
      const payload = {
        id: attId, employeeId: empId, employeeName: emp.name, dateStr,
        checkIn: $("hr-att-in").value, checkOut: $("hr-att-out").value,
        ...metrics, note: $("hr-att-note").value.trim(), updatedBy: callerEmail, createdAtMs: Date.now()
      };
      if (navigator.onLine === false) {
        enqueueOfflineOp(`hrms_${orgId}`, attId, payload);
        offlineCtrl?.refresh();
        flash("📶 Offline: Attendance saved on device & will auto-sync online.", "warn");
        return;
      }
      try {
        await setDoc(doc(db, "hr_orgs", orgId, "attendance", attId), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
      } catch (err) {
        if (isLikelyOfflineError(err)) {
          enqueueOfflineOp(`hrms_${orgId}`, attId, payload);
          offlineCtrl?.refresh();
          flash("📶 Network dropped: Attendance queued offline safely.", "warn");
          return;
        }
        throw err;
      }
      await loadCloudData();
      renderAttendance();
      flash(`✔ Saved attendance for ${emp.name}: ${metrics.status} (${metrics.workedHours}h).`, "ok");
    });
  });

  $("hr-btn-bulk-present")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Marking...", async () => {
    if (!can("manageAttendance")) { flash("Permission denied.", "error"); return; }
    const dStr = todayIsoIst();
    const act = employees.filter((e) => e.status === "ACTIVE");
    if (!act.length) { flash("No active employees found.", "warn"); return; }
    if (!window.confirm(`Mark ${act.length} active employee(s) PRESENT for ${dStr}?`)) return;
    const batch = writeBatch(db);
    act.forEach((emp) => {
      const id = `${emp.id}_${dStr}`;
      batch.set(doc(db, "hr_orgs", orgId, "attendance", id), {
        id, employeeId: emp.id, employeeName: emp.name, dateStr: dStr,
        checkIn: "09:30", checkOut: "18:30", status: "PRESENT", workedMin: 510, workedHours: 8.5,
        lateMin: 0, earlyOutMin: 0, overtimeMin: 0, updatedBy: callerEmail, updatedAt: serverTimestamp()
      }, { merge: true });
    });
    await batch.commit();
    await loadCloudData();
    renderAttendance();
    flash(`✔ Marked ${act.length} employee(s) PRESENT for ${dStr}.`, "ok");
  }));

  $("hr-form-shift")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
      const name = $("hr-sh-name").value.trim();
      const id = buildDeterministicHrKey("sh", name);
      await setDoc(doc(db, "hr_orgs", orgId, "shifts", id), {
        id, name, start: $("hr-sh-start").value, end: $("hr-sh-end").value,
        graceInMin: Number($("hr-sh-grace").value || 0), breakMin: Number($("hr-sh-break").value || 0), updatedAt: serverTimestamp()
      }, { merge: true });
      e.target.reset();
      await loadCloudData();
      renderAttendance();
      flash(`✔ Shift "${name}" saved.`, "ok");
    });
  });

  // ESS Quick Punch & Details
  $("hr-ess-punch-in")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "...", async () => {
    const me = getMyEmployeeRecord();
    if (!me) { flash("Ask HR Admin to link your work email in Employees first.", "warn"); return; }
    const dStr = todayIsoIst();
    const hm = currentTimeHmIst();
    const id = `${me.id}_${dStr}`;
    await setDoc(doc(db, "hr_orgs", orgId, "attendance", id), {
      id, employeeId: me.id, linkedUid: callerUid, employeeName: me.name, dateStr: dStr,
      checkIn: hm, status: "PRESENT_INCOMPLETE", updatedAt: serverTimestamp()
    }, { merge: true });
    await loadCloudData();
    renderEss();
    flash(`✔ Checked in at ${hm}.`, "ok");
  }));
  $("hr-ess-punch-out")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "...", async () => {
    const me = getMyEmployeeRecord();
    if (!me) { flash("Ask HR Admin to link your work email in Employees first.", "warn"); return; }
    const dStr = todayIsoIst();
    const hm = currentTimeHmIst();
    const id = `${me.id}_${dStr}`;
    const existing = attendance.find((a) => a.id === id);
    const metrics = computeAttendanceMetrics({ checkIn: existing?.checkIn || "09:30", checkOut: hm });
    await setDoc(doc(db, "hr_orgs", orgId, "attendance", id), {
      id, employeeId: me.id, linkedUid: callerUid, employeeName: me.name, dateStr: dStr,
      checkIn: existing?.checkIn || "09:30", checkOut: hm, ...metrics, updatedAt: serverTimestamp()
    }, { merge: true });
    await loadCloudData();
    renderEss();
    flash(`✔ Checked out at ${hm} (${metrics.workedHours}h).`, "ok");
  }));
  $("hr-form-ess-profile")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      const me = getMyEmployeeRecord();
      if (!me) { flash("No linked employee record found.", "warn"); return; }
      await updateDoc(doc(db, "hr_orgs", orgId, "employees", me.id), {
        phone: $("hr-ess-phone").value.trim(), emergencyContact: $("hr-ess-emg").value.trim(),
        address: $("hr-ess-addr").value.trim(), updatedAt: serverTimestamp()
      });
      await loadCloudData();
      renderEss();
      flash("✔ Personal details updated.", "ok");
    });
  });

  // Leaves & Holidays
  $("hr-form-leave")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Submitting...", async () => {
      const empId = $("hr-lv-emp").value;
      const emp = employees.find((x) => x.id === empId);
      if (!emp) { flash("Select an employee.", "warn"); return; }
      const lType = $("hr-lv-type").value;
      const res = validateLeaveApplication({
        employeeId: empId, leaveType: lType,
        fromDate: $("hr-lv-from").value, toDate: $("hr-lv-to").value,
        isHalfDay: $("hr-lv-half").value === "true",
        existingLeaves: leaves,
        holidayDates: holidays.map((h) => h.dateStr),
        availableBalance: Number(emp.leaveBalance?.[lType] ?? (lType === "LOP" ? 999 : 0)),
        allowNegativeBalance: lType === "LOP" || lType === "MATERNITY"
      });
      if (!res.valid) { flash(res.error, "error"); return; }
      const id = makeId("lv");
      await setDoc(doc(db, "hr_orgs", orgId, "leaves", id), {
        id, employeeId: empId, employeeName: emp.name, linkedUid: emp.linkedUid || "",
        leaveType: lType, fromDate: $("hr-lv-from").value, toDate: $("hr-lv-to").value,
        days: res.days, reason: $("hr-lv-reason").value.trim(), status: "PENDING",
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderLeaves();
      flash(`✔ Leave request (${res.days} day(s)) submitted for approval.`, "ok");
    });
  });

  $("hr-form-holiday")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
      const d = $("hr-hol-date").value;
      const n = $("hr-hol-name").value.trim();
      const id = buildDeterministicHrKey("hol", `${d}_${n}`);
      await setDoc(doc(db, "hr_orgs", orgId, "holidays", id), {
        id, dateStr: d, name: n, state: ($("hr-hol-state").value || "ALL").trim().toUpperCase(), updatedAt: serverTimestamp()
      }, { merge: true });
      e.target.reset();
      await loadCloudData();
      renderLeaves();
      flash(`✔ Holiday "${n}" added.`, "ok");
    });
  });

  // Payroll Preview, Approve & Bank Export
  $("hr-btn-pay-preview")?.addEventListener("click", () => {
    const m = $("hr-pay-month").value || currentMonthIsoIst();
    lastPreviewPayroll = buildPayrollPreview(m);
    renderPayroll();
    flash(`Computed preview for ${lastPreviewPayroll.lines.length} employee(s). Verify before approving.`, "info");
  });

  $("hr-btn-pay-approve")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Locking...", async () => {
    if (!can("approvePayroll")) { flash("Only Business Owner / Manager can approve & lock payroll.", "error"); return; }
    if (!lastPreviewPayroll || !lastPreviewPayroll.lines.length) { flash("Run Preview first.", "warn"); return; }
    if (lastPreviewPayroll.hasNeg) { flash("Blocked: negative net pay detected.", "error"); return; }
    if (!window.confirm(`Approve and LOCK immutable payroll for ${lastPreviewPayroll.monthStr} (Net ${formatInr(lastPreviewPayroll.totalNet)})?`)) return;
    const runId = `pr_${lastPreviewPayroll.monthStr}`;
    const runRef = doc(db, "hr_orgs", orgId, "payroll_runs", runId);
    await runTransaction(db, async (tx) => {
      const ex = await tx.get(runRef);
      if (ex.exists()) throw new Error(`Payroll for ${lastPreviewPayroll.monthStr} is already locked!`);
      tx.set(runRef, {
        id: runId, monthStr: lastPreviewPayroll.monthStr, status: "APPROVED",
        totalGross: lastPreviewPayroll.totalGross, totalDed: lastPreviewPayroll.totalDed,
        totalNetPay: lastPreviewPayroll.totalNet, totalCtc: lastPreviewPayroll.totalCtc,
        lines: lastPreviewPayroll.lines, approvedBy: callerEmail, createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      tx.set(doc(db, "hr_orgs", orgId, "payroll_ledgers", `pl_${runId}`), {
        id: `pl_${runId}`, runId, monthStr: lastPreviewPayroll.monthStr,
        totalNetPay: lastPreviewPayroll.totalNet, totalCtc: lastPreviewPayroll.totalCtc,
        actorUid: callerUid, createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
    });
    await writeHrAudit("PAYROLL_APPROVED", runId, `Net ${formatInr(lastPreviewPayroll.totalNet)} (${lastPreviewPayroll.lines.length} employees)`);
    lastPreviewPayroll = null;
    await loadCloudData();
    renderPayroll();
    flash("✔ Payroll approved & locked immutably!", "ok");
  }));

  $("hr-btn-pay-bank-csv")?.addEventListener("click", () => {
    const srcRun = lastPreviewPayroll || payrollRuns[0];
    if (!srcRun || !(srcRun.lines || []).length) { flash("No payroll run available to export.", "warn"); return; }
    const rows = srcRun.lines.map((l) => {
      const s = sensitiveMap[l.employeeId] || {};
      return [l.empCode, l.employeeName, s.bankAccount || "", s.ifsc || "", l.netPay, `Salary ${srcRun.monthStr}`];
    });
    downloadBlob(`HRMSFlow_Bank_NEFT_${srcRun.monthStr}.csv`, rowsToCsv(["EmpCode", "EmployeeName", "AccountNo", "IFSC", "NetPayINR", "Narration"], rows), "text/csv;charset=utf-8");
  });

  // Full & Final Settlement
  $("hr-form-fnf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Computing...", async () => {
      const emp = employees.find((x) => x.id === $("hr-fnf-emp").value);
      if (!emp) { flash("Select an employee.", "warn"); return; }
      const calc = computeFullAndFinalSettlement({
        unpaidDays: Number($("hr-fnf-unpaid").value || 0),
        monthlyGross: Number(emp.monthlyGross || emp.monthlyBasic || 0),
        monthlyBasic: Number(emp.monthlyBasic || 0),
        encashableLeaveDays: Number($("hr-fnf-leave").value || 0),
        bonusDue: Number($("hr-fnf-bonus").value || 0),
        yearsOfService: Number($("hr-fnf-yrs").value || 0),
        gratuityRule: complianceConfig.gratuity,
        noticeShortfallDays: Number($("hr-fnf-notice").value || 0),
        assetRecoveryAmount: Number($("hr-fnf-asset").value || 0),
        pendingAdvance: Number($("hr-fnf-adv").value || 0)
      });
      $("hr-fnf-result").innerHTML = `<div class="hr-banner ok"><span>FnF for <strong>${escapeHtml(emp.name)}</strong>: Payable ${formatInr(calc.totalPayable)} − Recoveries ${formatInr(calc.totalRecoveries)} = <strong>${formatInr(calc.netSettlement)}</strong> (${escapeHtml(calc.settlementDirection)})</span></div>`;
      if (can("approvePayroll")) {
        const id = `fnf_${emp.id}_${todayIsoIst()}`;
        await setDoc(doc(db, "hr_orgs", orgId, "fnf_settlements", id), { id, employeeId: emp.id, employeeName: emp.name, ...calc, createdAtMs: Date.now(), createdAt: serverTimestamp() });
        await writeHrAudit("FNF_SAVED", id, `${emp.name} Net ${formatInr(calc.netSettlement)}`);
      }
      flash("✔ FnF Settlement computed & saved.", "ok");
    });
  });

  // Expenses, Recruitment, Performance, Training, Assets, Exits, Announcements
  $("hr-form-exp")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      const emp = employees.find((x) => x.id === $("hr-exp-emp").value);
      if (!emp) { flash("Select employee.", "warn"); return; }
      const id = makeId("exp");
      await setDoc(doc(db, "hr_orgs", orgId, "expenses", id), {
        id, employeeId: emp.id, employeeName: emp.name, linkedUid: emp.linkedUid || "",
        category: $("hr-exp-cat").value, amountInr: Number($("hr-exp-amt").value || 0),
        dateStr: $("hr-exp-date").value || todayIsoIst(), docRef: $("hr-exp-doc").value.trim(),
        status: "PENDING", createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderExpenses();
      flash("✔ Expense claim submitted.", "ok");
    });
  });

  $("hr-form-vac")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Posting...", async () => {
      if (!can("manageRecruitment")) { flash("Permission denied.", "error"); return; }
      const id = makeId("vac");
      await setDoc(doc(db, "hr_orgs", orgId, "vacancies", id), {
        id, title: $("hr-vac-title").value.trim(), department: $("hr-vac-dept").value || "General",
        openings: Number($("hr-vac-cnt").value || 1), budgetMonthlyInr: Number($("hr-vac-ctc").value || 0),
        status: "OPEN", createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderRecruitment();
      flash("✔ Vacancy posted.", "ok");
    });
  });

  $("hr-form-app")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("manageRecruitment")) { flash("Permission denied.", "error"); return; }
      const v = vacancies.find((x) => x.id === $("hr-app-vac").value);
      const id = makeId("app");
      await setDoc(doc(db, "hr_orgs", orgId, "applicants", id), {
        id, vacancyId: v?.id || "", vacancyTitle: v?.title || "", budgetMonthlyInr: v?.budgetMonthlyInr || 0,
        name: $("hr-app-name").value.trim(), phone: $("hr-app-phone").value.trim(),
        interviewAt: $("hr-app-int").value || "", score: $("hr-app-score").value || "",
        stage: "APPLIED", createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderRecruitment();
      flash("✔ Applicant registered.", "ok");
    });
  });

  $("hr-form-perf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("managePerformance")) { flash("Permission denied.", "error"); return; }
      const emp = employees.find((x) => x.id === $("hr-pf-emp").value);
      const id = makeId("rev");
      await setDoc(doc(db, "hr_orgs", orgId, "reviews", id), {
        id, employeeId: emp?.id || "", employeeName: emp?.name || "",
        cycle: $("hr-pf-cycle").value.trim(), goal: $("hr-pf-goal").value.trim(),
        rating: Number($("hr-pf-rating").value || 3), createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderPerformance();
      flash("✔ Performance review saved.", "ok");
    });
  });

  $("hr-form-train")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("managePerformance")) { flash("Permission denied.", "error"); return; }
      const emp = employees.find((x) => x.id === $("hr-tr-emp").value);
      const id = makeId("tr");
      await setDoc(doc(db, "hr_orgs", orgId, "trainings", id), {
        id, employeeId: emp?.id || "", employeeName: emp?.name || "",
        topic: $("hr-tr-topic").value.trim(), completionDate: $("hr-tr-date").value || "",
        status: $("hr-tr-status").value, createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderPerformance();
      flash("✔ Training record saved.", "ok");
    });
  });

  $("hr-form-asset")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      if (!can("manageAssets")) { flash("Permission denied.", "error"); return; }
      const emp = employees.find((x) => x.id === $("hr-as-emp").value);
      const id = makeId("ast");
      await setDoc(doc(db, "hr_orgs", orgId, "assets", id), {
        id, name: $("hr-as-name").value.trim(), serialNo: $("hr-as-serial").value.trim(),
        valueInr: Number($("hr-as-val").value || 0),
        employeeId: emp?.id || "", employeeName: emp?.name || "Pool",
        status: emp ? "ALLOCATED" : "AVAILABLE", updatedAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderAssets();
      flash("✔ Asset saved.", "ok");
    });
  });

  $("hr-form-exit")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Saving...", async () => {
      const emp = employees.find((x) => x.id === $("hr-ex-emp").value);
      if (!emp) { flash("Select employee.", "warn"); return; }
      const id = `exit_${emp.id}`;
      await setDoc(doc(db, "hr_orgs", orgId, "exits", id), {
        id, employeeId: emp.id, employeeName: emp.name,
        resignDate: $("hr-ex-resign").value, lastWorkingDay: $("hr-ex-lwd").value,
        reason: $("hr-ex-reason").value.trim(), assetsCleared: false, status: "OPEN",
        createdAtMs: Date.now(), createdAt: serverTimestamp()
      }, { merge: true });
      await updateDoc(doc(db, "hr_orgs", orgId, "employees", emp.id), { status: "NOTICE", updatedAt: serverTimestamp() });
      e.target.reset();
      await loadCloudData();
      renderExits();
      flash("✔ Exit initiated & employee marked NOTICE.", "ok");
    });
  });

  $("hr-form-announce")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Posting...", async () => {
      if (!isMgr()) { flash("Only HR/Manager/Owner can post announcements.", "error"); return; }
      const id = makeId("ann");
      await setDoc(doc(db, "hr_orgs", orgId, "announcements", id), {
        id, text: $("hr-ann-text").value.trim(), dateStr: todayIsoIst(), byEmail: callerEmail, createdAtMs: Date.now(), createdAt: serverTimestamp()
      });
      e.target.reset();
      await loadCloudData();
      renderDashboard();
      flash("✔ Announcement posted.", "ok");
    });
  });

  // Compliance Save & Register Seed
  $("hr-btn-save-comp-cfg")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Saving...", async () => {
    if (!can("manageCompliance")) { flash("Permission denied.", "error"); return; }
    let ptSlabs = [];
    let tdsSlabs = [];
    try {
      ptSlabs = JSON.parse($("hr-c-pt-slabs").value || "[]");
      tdsSlabs = JSON.parse($("hr-c-tds-slabs").value || "[]");
      if (!Array.isArray(ptSlabs) || !Array.isArray(tdsSlabs)) throw new Error("Slabs must be JSON arrays.");
    } catch (err) {
      flash("Invalid JSON in PT or TDS Slabs: " + err.message, "error");
      return;
    }
    const nextCfg = {
      epf: { enabled: $("hr-c-pf-on").checked, employeeRatePct: Number($("hr-c-pf-emp").value || 0), employerRatePct: Number($("hr-c-pf-er").value || 0), wageCeilingInr: Number($("hr-c-pf-ceil").value || 0), capAtCeiling: true, wageBase: "BASIC", verificationStatus: "VERIFY_WITH_CA" },
      esi: { enabled: $("hr-c-esi-on").checked, employeeRatePct: Number($("hr-c-esi-emp").value || 0), employerRatePct: Number($("hr-c-esi-er").value || 0), grossCeilingInr: Number($("hr-c-esi-ceil").value || 0), verificationStatus: "VERIFY_WITH_CA" },
      overtime: { enabled: $("hr-c-ot-on").checked, multiplier: Number($("hr-c-ot-mult").value || 0), standardHoursPerDay: 8, verificationStatus: "VERIFY_WITH_CA" },
      professionalTax: { enabled: $("hr-c-pt-on").checked, defaultState: $("hr-c-pt-state").value.trim(), slabs: ptSlabs, verificationStatus: "VERIFY_WITH_CA" },
      tds: { enabled: $("hr-c-tds-on").checked, standardDeductionInr: Number($("hr-c-tds-std").value || 0), rebateThresholdInr: 0, cessPct: Number($("hr-c-tds-cess").value || 0), slabs: tdsSlabs, verificationStatus: "VERIFY_WITH_CA" },
      gratuity: { enabled: $("hr-c-grat-on").checked, minYears: Number($("hr-c-grat-yrs").value || 5), numeratorDays: 15, denominatorDays: 26, capInr: 0, provisionPct: Number($("hr-c-grat-pct").value || 0), verificationStatus: "VERIFY_WITH_CA" },
      updatedAtIso: todayIsoIst()
    };
    await setDoc(doc(db, "hr_orgs", orgId), { complianceConfig: nextCfg, updatedAt: serverTimestamp() }, { merge: true });
    complianceConfig = nextCfg;
    await writeHrAudit("COMPLIANCE_CONFIG_UPDATED", orgId, "Saved configurable PF/ESI/OT/PT/TDS/Gratuity rules");
    flash("✔ Statutory compliance configuration saved. Verify rates with your CA/CS before live payroll.", "ok");
  }));

  $("hr-btn-seed-reg")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Loading...", async () => {
    if (!can("manageCompliance")) { flash("Permission denied.", "error"); return; }
    const batch = writeBatch(db);
    for (const r of DEFAULT_COMPLIANCE_REGISTER) {
      batch.set(doc(db, "hr_orgs", orgId, "compliance_rules", r.id), { ...r, updatedAt: serverTimestamp() }, { merge: true });
    }
    await batch.commit();
    await loadCloudData();
    renderCompliance();
    flash("✔ Loaded 15 Indian Labour Code & Statutory Act register templates.", "ok");
  }));

  // Org Items & Policies
  $("hr-form-org-item")?.addEventListener("submit", (e) => {
    e.preventDefault();
    withHrBtn(e.submitter, "Adding...", async () => {
      if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
      const kind = $("hr-oi-kind").value;
      const name = $("hr-oi-name").value.trim();
      const extra = $("hr-oi-extra").value.trim();
      const id = buildDeterministicHrKey(kind.slice(0, 3), name);
      await setDoc(doc(db, "hr_orgs", orgId, kind, id), {
        id, name, state: kind === "branches" ? extra : "", code: normalizeCode(extra || name).slice(0, 6), updatedAt: serverTimestamp()
      }, { merge: true });
      e.target.reset();
      await loadCloudData();
      renderSetup();
      flash(`✔ Added ${name} to ${kind}.`, "ok");
    });
  });

  $("hr-btn-seed-pol")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Loading...", async () => {
    if (!can("manageSetup")) { flash("Permission denied.", "error"); return; }
    const batch = writeBatch(db);
    for (const pol of DEFAULT_POLICY_TEMPLATES) {
      batch.set(doc(db, "hr_orgs", orgId, "policies", pol.id), { ...pol, updatedAt: serverTimestamp() }, { merge: true });
    }
    await batch.commit();
    await loadCloudData();
    renderSetup();
    flash("✔ Loaded 4 editable HR & DPDP policy templates.", "ok");
  }));

  // Reports & Exports
  $("hr-btn-exp-emp-csv")?.addEventListener("click", () => {
    const csv = rowsToCsv(["EmpCode", "Name", "Phone", "Branch", "Department", "Designation", "PayType", "GrossOrRate", "Status"], employees.map((e) => [e.empCode, e.name, e.phone, e.branch, e.department, e.designation, e.payType, e.monthlyGross, e.status]));
    downloadBlob(`HRMSFlow_Employees_${todayIsoIst()}.csv`, csv, "text/csv;charset=utf-8");
  });
  $("hr-btn-exp-att-csv")?.addEventListener("click", () => {
    const csv = rowsToCsv(["Date", "Employee", "In", "Out", "Hours", "LateMin", "EarlyMin", "OTMin", "Status"], attendance.map((a) => [a.dateStr, a.employeeName, a.checkIn, a.checkOut, a.workedHours, a.lateMin, a.earlyOutMin, a.overtimeMin, a.status]));
    downloadBlob(`HRMSFlow_Attendance_${todayIsoIst()}.csv`, csv, "text/csv;charset=utf-8");
  });
  $("hr-btn-exp-pay-csv")?.addEventListener("click", () => {
    const r = payrollRuns[0] || lastPreviewPayroll;
    if (!r || !(r.lines || []).length) { flash("Run or approve payroll first.", "warn"); return; }
    const csv = rowsToCsv(["Month", "EmpCode", "Employee", "PaidDays", "Gross", "PF", "ESI", "PT", "TDS", "NetPay", "CTC"], r.lines.map((l) => [l.monthStr, l.empCode, l.employeeName, l.payableDays, l.grossEarnings, l.deductions.empPf, l.deductions.empEsi, l.deductions.professionalTax, l.deductions.tdsMonthly, l.netPay, l.ctcMonthly]));
    downloadBlob(`HRMSFlow_PayrollRegister_${r.monthStr}.csv`, csv, "text/csv;charset=utf-8");
  });
  $("hr-btn-exp-excel")?.addEventListener("click", () => {
    const xml = buildExcelSpreadsheetMl([
      { name: "Employees", headers: ["Code", "Name", "Branch", "Department", "Designation", "Status", "GrossINR"], rows: employees.map((e) => [e.empCode, e.name, e.branch, e.department, e.designation, e.status, Number(e.monthlyGross || 0)]) },
      { name: "Attendance", headers: ["Date", "Employee", "In", "Out", "Hours", "Status"], rows: attendance.map((a) => [a.dateStr, a.employeeName, a.checkIn, a.checkOut, Number(a.workedHours || 0), a.status]) },
      { name: "PayrollRuns", headers: ["Month", "GrossINR", "DeductionsINR", "NetPayINR", "CTCINR"], rows: payrollRuns.map((r) => [r.monthStr, Number(r.totalGross || 0), Number(r.totalDed || 0), Number(r.totalNetPay || 0), Number(r.totalCtc || 0)]) }
    ]);
    downloadBlob(`HRMSFlow_Report_${todayIsoIst()}.xls`, xml, "application/vnd.ms-excel;charset=utf-8");
  });
  $("hr-btn-exp-pdf")?.addEventListener("click", () => window.print());

  // Backup & Safe Restore (SHA-256)
  $("hr-btn-backup")?.addEventListener("click", (ev) => withHrBtn(ev.currentTarget, "Preparing...", async () => {
    if (!can("manageBackups")) { flash("Only Business Owner / HR Admin can export full backup.", "error"); return; }
    const data = { orgDoc, branches, departments, designations, shifts, holidays, policies, complianceRules, employees, attendance, leaves, payrollRuns, fnfList, expenses, vacancies, applicants, reviews, trainings, assets, exits, announcements };
    const serialized = JSON.stringify(data);
    const checksum = await sha256Hex(serialized);
    const pkg = { schema: "HRMSFLOW_BACKUP_V33", version: HRMS_VERSION, orgId, exportedAt: new Date().toISOString(), checksumSha256: checksum, data };
    downloadBlob(`HRMSFlow_Backup_${todayIsoIst()}.json`, JSON.stringify(pkg, null, 2), "application/json");
    if ($("hr-backup-meta")) $("hr-backup-meta").textContent = `Last backup downloaded at ${new Date().toLocaleTimeString("en-IN")} · SHA-256: ${checksum.slice(0, 16)}...`;
    flash("✔ Checksum-verified backup downloaded.", "ok");
  }));

  $("hr-inp-restore")?.addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file || !can("manageBackups")) return;
    try {
      const pkg = JSON.parse(await file.text());
      if (pkg.schema !== "HRMSFLOW_BACKUP_V33" || !pkg.data) throw new Error("Invalid backup schema.");
      const calcHash = await sha256Hex(JSON.stringify(pkg.data));
      if (pkg.checksumSha256 && pkg.checksumSha256 !== calcHash) throw new Error("Backup checksum mismatch — file may be corrupted or tampered!");
      if (!window.confirm(`Restore verified backup (${(pkg.data.employees || []).length} employees, ${(pkg.data.attendance || []).length} attendance rows) safely without deleting audit logs?`)) return;
      const batch = writeBatch(db);
      for (const e of (pkg.data.employees || []).slice(0, 200)) {
        if (e.id) batch.set(doc(db, "hr_orgs", orgId, "employees", e.id), { ...e, updatedAt: serverTimestamp() }, { merge: true });
      }
      for (const b of (pkg.data.branches || []).slice(0, 50)) {
        if (b.id) batch.set(doc(db, "hr_orgs", orgId, "branches", b.id), { ...b }, { merge: true });
      }
      for (const d of (pkg.data.departments || []).slice(0, 50)) {
        if (d.id) batch.set(doc(db, "hr_orgs", orgId, "departments", d.id), { ...d }, { merge: true });
      }
      await batch.commit();
      await writeHrAudit("BACKUP_RESTORED", file.name, `SHA-256 verified (${calcHash.slice(0, 12)})`);
      await loadCloudData();
      renderActiveTab();
      flash("✔ Verified backup restored safely.", "ok");
    } catch (err) {
      flash("Restore blocked: " + (err.message || err.code), "error");
    }
  });
}

// ==============================================================================
// BOOT FROM FLOWVERSE BRIDGE SSO (Works seamlessly on /hrms/ AND hrmsflow.pages.dev!)
// ==============================================================================
async function bootFromBridge(br) {
  bridge = br;
  orgId = br.workspaceUid || br.uid || "";
  staffRole = String(br.role || "workspace_owner").toLowerCase();
  isAdmin = Boolean(br.isAdmin);
  isReadOnly = Boolean(br.isReadOnly || WORKSPACE_STAFF_ROLES[staffRole]?.readOnly);
  callerEmail = br.email || "";
  callerUid = br.uid || "";

  if ($("hr-emp-doj")) $("hr-emp-doj").value = todayIsoIst();
  if ($("hr-att-date")) $("hr-att-date").value = todayIsoIst();
  if ($("hr-exp-date")) $("hr-exp-date").value = todayIsoIst();
  if ($("hr-pay-month")) $("hr-pay-month").value = currentMonthIsoIst();

  let savedMode = "SIMPLE";
  try { savedMode = localStorage.getItem(`fv_hrms_mode_${orgId}`) || "SIMPLE"; } catch {}
  applyWorkingMode(savedMode);
  wireHandlers();

  offlineCtrl = mountOfflineQueuePill({ containerSelector: ".hr-top-right", namespace: `hrms_${orgId}`, onSyncNow: syncOfflineAttendance });
  window.addEventListener("online", () => updateTopbarAndBadges());
  window.addEventListener("offline", () => updateTopbarAndBadges());

  const hrHdr = $("hr-topbar");
  const hrTog = $("hr-btn-toggle-topbar");
  if (hrHdr && hrTog && !hrTog.dataset.fvBound) {
    hrTog.dataset.fvBound = "1";
    const applyHrTop = (c) => {
      hrHdr.classList.toggle("is-collapsed", c);
      hrTog.textContent = c ? "▾ Tools" : "▴";
      hrTog.setAttribute("aria-expanded", String(!c));
    };
    let initC = window.innerWidth <= 768;
    try { const s = localStorage.getItem("fv_hr_topbar_c_v43"); if (s === "1") initC = true; else if (s === "0") initC = false; } catch {}
    applyHrTop(initC);
    hrTog.addEventListener("click", () => {
      const n = !hrHdr.classList.contains("is-collapsed");
      applyHrTop(n);
      try { localStorage.setItem("fv_hr_topbar_c_v43", n ? "1" : "0"); } catch {}
    });
  }

  const initTab = staffRole === "employee" && !isAdmin ? "ess" : "dash";
  switchTab(initTab);
  try {
    await loadCloudData();
  } catch (err) {
    console.warn("[HRMSFlow] Initial cloud sync warning:", err);
  }
  switchTab(getActiveTabKey() || initTab);
  if (navigator.onLine !== false) setTimeout(() => offlineCtrl?.triggerSync(), 1800);
}

if (window.FlowVerseBridge) {
  bootFromBridge(window.FlowVerseBridge);
} else {
  window.addEventListener("flowverse:ready", (ev) => bootFromBridge(ev.detail || window.FlowVerseBridge), { once: true });
}
