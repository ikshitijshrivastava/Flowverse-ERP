// FlowVerse Deep Module-Level Unification Bridge for BuildFlow-ERP & StockFlow-ERP (v22.0.0)
// Runs inside /build/ and /stock/ right after flowverse-guard.js:
//   1. Deterministically auto-provisions bf_orgs/{wsUid} / sf_orgs/{wsUid}, user/member docs & staff links
//      from FlowVerse Hub's 3-Minute Setup (zero double onboarding, full 2-company isolation).
//   2. Exposes a compact `🔗 Hub Sync` pill & slide-up drawer for 1-tap Shared Hub Masters push
//      (Branches, Parties, Items/HSN with deterministic `fv_` IDs — zero duplicates).
//   3. Enforces CA / Auditor Read-Only DOM Shield + Enterprise Period Lock & Maker-Checker Policy Tester.
//   4. Displays & exports immutable MCA Rule 3(1) Edit Logs right inside BuildFlow & StockFlow.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_FIREBASE_CONFIG,
  FLOWVERSE_VERSION,
  TURNOVER_TIERS,
  WORKSPACE_STAFF_ROLES,
  APP_QUICK_START_GUIDES,
  FLOWVERSE_TOOL_REGISTRY,
  evaluateToolEntitlement,
  CROSS_APP_LOW_STOCK_CACHE_PREFIX,
  mapFlowverseRoleToModuleRole,
  escapeHtml,
  formatInr,
  formatTimestamp,
  getCurrentIndianFy,
  isValidIsoDate
} from "/firebase-config.js";

(function initFlowVerseModuleBridge() {
  const urlAppId = (() => {
    try { return new URL(import.meta.url).searchParams.get("app") || ""; } catch { return ""; }
  })();
  const domScript = document.querySelector('script[src*="flowverse-module-bridge.js"][data-bridge-app]');
  const appId = (urlAppId || (domScript && domScript.getAttribute("data-bridge-app")) || "").trim().toLowerCase();
  const SUPPORTED_BRIDGE_APPS = ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"];
  if (!SUPPORTED_BRIDGE_APPS.includes(appId)) return;

  const isLegacyOrgApp = appId === "build" || appId === "stock";
  const prefix = appId === "build" ? "bf_" : appId === "stock" ? "sf_" : "";
  const orgCol = isLegacyOrgApp ? `${prefix}orgs` : appId === "restaurant" ? "rf_restaurants" : appId === "hrms" ? "hr_orgs" : appId === "crm" ? "cr_orgs" : appId === "accounts" ? "flowverse_workspaces" : appId === "pharma" ? "ph_orgs" : appId === "pharmadist" ? "ph_dist_orgs" : "tenants";
  const userCol = isLegacyOrgApp ? `${prefix}users` : "users";
  const userOrgCol = isLegacyOrgApp ? `${prefix}userOrg` : "userOrg";
  const APP_LABELS = { distribution: "DistributionFlow-ERP", retail: "RetailFlow POS", build: "BuildFlow-ERP", stock: "StockFlow-ERP", restaurant: "RestaurantFlow", hrms: "HRMSFlow", crm: "CRMSFlow", accounts: "AccountsFlow-ERP" };
  const APP_ACCENTS = { distribution: "#1D4ED8", retail: "#2563EB", build: "#F97316", stock: "#1D4ED8", restaurant: "#7C3AED", hrms: "#2563EB", crm: "#7C3AED", accounts: "#1D4ED8" };
  const appLabel = APP_LABELS[appId] || appId;
  const accentColor = APP_ACCENTS[appId] || "#2563eb";

  const fbApp = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
  // Pure in-memory Firestore instance inside child pages — zero IndexedDB conflict with BuildFlow/StockFlow!
  const db = getFirestore(fbApp);

  let bridge = null;
  let orgId = "";
  let provisionStatus = { orgReady: false, userLinked: false, lastSyncedAt: "", note: "Initializing..." };
  let activeDrawerTab = "org"; // org | masters | gov | audit
  let recentAuditLogs = [];
  let roObserver = null;
  const capturedErrors = [];
  window.addEventListener("error", (ev) => {
    capturedErrors.unshift(`[ERR] ${ev.message || "Script error"} (${ev.filename ? ev.filename.split("/").pop() : ""}:${ev.lineno || 0})`);
    if (capturedErrors.length > 15) capturedErrors.length = 15;
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const reason = ev.reason && (ev.reason.message || ev.reason.code || String(ev.reason));
    capturedErrors.unshift(`[PROMISE] ${reason || "Unhandled rejection"}`);
    if (capturedErrors.length > 15) capturedErrors.length = 15;
  });

  function onBodyReady(fn) {
    if (document.body) fn();
    else document.addEventListener("DOMContentLoaded", fn, { once: true });
  }

  function showBridgeToast(message, tone = "ok") {
    onBodyReady(() => {
      const prev = document.getElementById("fv-mb-toast");
      if (prev) prev.remove();
      const t = document.createElement("div");
      t.id = "fv-mb-toast";
      const bg = tone === "error" ? "#991b1b" : tone === "warn" ? "#92400e" : "#065f46";
      t.style.cssText = [
        "position:fixed", "bottom:62px", "left:14px", "z-index:2147483060",
        "max-width:390px", "background:" + bg, "color:#ffffff",
        "padding:10px 14px", "border-radius:12px", "font-size:12px", "font-weight:700",
        "box-shadow:0 12px 32px rgba(15,23,42,0.35)",
        "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif", "line-height:1.4"
      ].join(";");
      t.textContent = message;
      document.body.appendChild(t);
      setTimeout(() => { if (t.parentNode) t.remove(); }, 5000);
    });
  }

  // ===== 1. DETERMINISTIC ZERO-ONBOARDING ORG & MEMBERSHIP PROVISIONER =====
  async function safeGetDocStatus(ref) {
    try {
      const snap = await getDoc(ref);
      return { ok: true, exists: snap.exists(), snap };
    } catch (err) {
      return { ok: false, exists: false, snap: null, error: err };
    }
  }

  function setHubDotColor(color) {
    const statusDot = document.getElementById("fv-mb-dot");
    if (statusDot) statusDot.style.background = color;
  }

  async function provisionOrgAndMembership(forceNotify = false) {
    if (!bridge || !bridge.uid) return;
    orgId = bridge.workspaceUid || bridge.uid;
    const rawFvRole = String(bridge.role || "workspace_owner").trim().toLowerCase();
    const modRole = isLegacyOrgApp
      ? (rawFvRole === "workspace_owner" || rawFvRole === "manager" || bridge.isAdmin
          ? "admin"
          : rawFvRole === "ca_auditor"
          ? "ca"
          : rawFvRole === "storekeeper"
          ? "keeper"
          : rawFvRole === "site_engineer"
          ? "site_eng"
          : "billdesk")
      : mapFlowverseRoleToModuleRole(bridge.role);
    const bs = bridge.businessSetup || {};
    const gov = bridge.governance || {};

    let createdFresh = false;
    try {
      if (!isLegacyOrgApp) {
        if ((appId === "distribution" || appId === "retail") && !bridge.isReadOnly && (bridge.isAdmin || bridge.role === "workspace_owner")) {
          const dfRole = bridge.role === "workspace_owner" ? "distributor_owner" : bridge.role === "manager" ? "sales_manager" : bridge.role === "cashier" ? "retail_cashier" : bridge.role === "sales_rep" ? "sales_rep" : "accountant";
          const tRes = await safeGetDocStatus(doc(db, "tenants", orgId));
          if (tRes.ok && !tRes.exists) {
            try {
              await setDoc(doc(db, "tenants", orgId), {
                id: orgId, tenantId: orgId, companyName: bridge.companyName || "FlowVerse Business",
                gstin: bs.gstin || "", ownerUid: orgId, ownerEmail: bridge.email || "",
                stateCode: bs.gstStateCode || "29", planId: bridge.status === "ACTIVE" ? "ENTERPRISE" : "TRIAL",
                status: bridge.status === "ACTIVE" ? "ACTIVE" : "TRIAL", customerType: "BOTH",
                accessExpiresAtMs: Date.now() + 28 * 86400000, activeUsersCount: 1, warehousesCount: 1, monthlyInvoicesCount: 0,
                updatedAt: serverTimestamp()
              }, { merge: true });
              createdFresh = true;
            } catch (tErr) {
              console.warn(`[FlowVerse Module Bridge: ${appId}] tenant create skipped:`, tErr?.code || tErr?.message);
            }
          }
          const [tuRes, udRes] = await Promise.all([
            safeGetDocStatus(doc(db, "tenants", orgId, "users", bridge.uid)),
            safeGetDocStatus(doc(db, "user_directory", bridge.uid))
          ]);
          const tenantOps = [];
          if (tuRes.ok && !tuRes.exists) {
            tenantOps.push(
              setDoc(doc(db, "tenants", orgId, "users", bridge.uid), { uid: bridge.uid, email: bridge.email || "", displayName: bridge.userName || bridge.email || "User", role: dfRole, tenantId: orgId, active: true, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})
            );
          }
          if (udRes.ok && !udRes.exists) {
            tenantOps.push(
              setDoc(doc(db, "user_directory", bridge.uid), { uid: bridge.uid, tenantId: orgId, email: bridge.email || "", role: dfRole, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})
            );
          }
          tenantOps.push(
            setDoc(doc(db, "tenants", orgId, "settings", "company"), { legalName: bridge.companyName || "FlowVerse Business", gstin: bs.gstin || "", stateCode: bs.gstStateCode || "29", city: bs.city || "", updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})
          );
          if (tenantOps.length) await Promise.all(tenantOps);
        }
        provisionStatus = { orgReady: true, userLinked: true, lastSyncedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), note: `Unified ${appLabel} workspace ready (${orgCol}/${orgId.slice(0, 8)}…).` };
        window.FlowVerseModuleBridge = Object.freeze({ appId, orgId, orgCol, provisionStatus, syncMastersToOrg: () => pushHubMastersIntoOrg(), openDrawer: (tab) => openBridgeDrawer(tab) });
        setHubDotColor("#10b981");
        if (createdFresh && forceNotify) showBridgeToast(`✔ Provisioned ${appLabel} workspace via FlowVerse-ERP SSO.`);
        return;
      }
      const [userRes, userOrgRes, orgRes] = await Promise.all([
        safeGetDocStatus(doc(db, userCol, bridge.uid)),
        safeGetDocStatus(doc(db, userOrgCol, bridge.uid)),
        safeGetDocStatus(doc(db, orgCol, orgId))
      ]);
      const userSnap = userRes.snap;
      const userOrgSnap = userOrgRes.snap;
      const orgSnap = orgRes.snap;

      // A. Always ensure user profile doc (bf_users/{uid} / sf_users/{uid}) points deterministically to orgId = workspaceUid
      const existingUser = userSnap && userSnap.exists() ? userSnap.data() : null;
      const userProfilePayload = {
        uid: bridge.uid,
        email: bridge.email || "",
        name: bridge.companyName || bridge.email || "User",
        displayName: bridge.companyName || bridge.email || "User",
        orgId,
        activeOrgId: orgId,
        defaultOrgId: orgId,
        orgIds: [orgId],
        orgs: { [orgId]: modRole },
        workspaceUid: orgId,
        companyName: bridge.companyName || "",
        role: modRole,
        flowverseRole: bridge.role || "workspace_owner",
        readOnly: Boolean(bridge.isReadOnly),
        active: true,
        status: "active",
        source: "FLOWVERSE_BRIDGE_V22",
        updatedAt: serverTimestamp()
      };
      const existingUserOrg = userOrgSnap && userOrgSnap.exists() ? userOrgSnap.data() : null;
      const userOrgPayload = {
        uid: bridge.uid,
        email: bridge.email || "",
        workspaceUid: orgId,
        orgId,
        activeOrgId: orgId,
        defaultOrgId: orgId,
        orgName: bridge.companyName || "FlowVerse Business",
        companyName: bridge.companyName || "FlowVerse Business",
        role: modRole,
        flowverseRole: bridge.role || "workspace_owner",
        readOnly: Boolean(bridge.isReadOnly),
        active: true,
        status: "active",
        orgIds: [orgId],
        orgs: { [orgId]: { orgId, name: bridge.companyName || "FlowVerse Business", role: modRole, active: true } },
        source: "FLOWVERSE_BRIDGE_V22",
        updatedAt: serverTimestamp()
      };

      const userWrites = [];
      if (userRes.ok && (!existingUser || existingUser.orgId !== orgId || existingUser.role !== modRole)) {
        if (!existingUser) createdFresh = true;
        userWrites.push(setDoc(doc(db, userCol, bridge.uid), userProfilePayload, { merge: true }));
        userWrites.push(setDoc(doc(db, "users", bridge.uid), userProfilePayload, { merge: true }).catch(() => {}));
      }
      if (userOrgRes.ok && (!existingUserOrg || existingUserOrg.orgId !== orgId || existingUserOrg.role !== modRole)) {
        if (!existingUserOrg) createdFresh = true;
        userWrites.push(setDoc(doc(db, userOrgCol, bridge.uid), userOrgPayload, { merge: true }));
        userWrites.push(setDoc(doc(db, "userOrg", bridge.uid), userOrgPayload, { merge: true }).catch(() => {}));
      }
      if (userWrites.length) {
        await Promise.all(userWrites);
      }

      // B. If user is NOT Read-Only (CA Auditor), provision/sync bf_orgs/{wsUid} + membership docs!
      if (!bridge.isReadOnly) {
        const orgExists = Boolean(orgSnap && orgSnap.exists());
        const orgPayload = {
          id: orgId,
          orgId,
          ownerUid: orgId,
          workspaceUid: orgId,
          name: bridge.companyName || "FlowVerse Business",
          companyName: bridge.companyName || "FlowVerse Business",
          gstin: bs.gstin || "",
          pan: bs.pan || "",
          gstStateCode: bs.gstStateCode || "",
          state: bs.state || "",
          city: bs.city || "",
          financialYear: bs.financialYear || getCurrentIndianFy(),
          invoicePrefix: bs.invoicePrefix || "",
          upiId: bs.upiId || "",
          signatoryName: bs.signatoryName || "",
          invoiceFooter: bs.invoiceFooter || "",
          planName: bridge.planName || "",
          plan: "pro",
          status: "active",
          active: true,
          allowNewFeatures: true,
          modules: {
            inventory: true, warehouse: true, sales: true, purchase: true, purchases: true,
            billing: true, bills: true, quotes: true, challans: true, stock: true,
            expenses: true, notes: true, bankRecon: true, users: true,
            ...(appId === "build" ? { construction: true, builder: true } : {})
          },
          subscriptionStatus: "active",
          memberUids: [bridge.uid],
          membersMap: { [bridge.uid]: modRole },
          workspaceMode: bridge.workspaceMode || "SIMPLE",
          governance: {
            turnoverTier: gov.turnoverTier || "UNDER_1_5CR",
            approvalThresholdInr: Number(gov.approvalThresholdInr || 25000),
            periodLockDate: gov.periodLockDate || "",
            requireMakerChecker: Boolean(gov.requireMakerChecker)
          },
          flowverseVersion: FLOWVERSE_VERSION,
          updatedAt: serverTimestamp()
        };

        if (!orgExists) {
          createdFresh = true;
          orgPayload.createdAt = serverTimestamp();
          orgPayload.createdBy = bridge.uid;
        }

        const batch = writeBatch(db);
        batch.set(doc(db, orgCol, orgId), orgPayload, { merge: true });
        const memberDoc = {
          uid: bridge.uid,
          email: bridge.email || "",
          role: modRole,
          flowverseRole: bridge.role || "workspace_owner",
          active: true,
          orgId,
          workspaceUid: orgId,
          updatedAt: serverTimestamp()
        };
        batch.set(doc(db, orgCol, orgId, "users", bridge.uid), memberDoc, { merge: true });
        batch.set(doc(db, orgCol, orgId, "members", bridge.uid), memberDoc, { merge: true });
        await batch.commit();

        if (!orgExists) {
          await writeModuleAudit(
            "MODULE_ORG_AUTO_PROVISIONED",
            orgId,
            `Auto-provisioned ${appLabel} org (${orgId}) from FlowVerse Hub 3-Minute Setup`
          );
        }
      }

      provisionStatus = {
        orgReady: true,
        userLinked: true,
        lastSyncedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        note: bridge.isReadOnly
          ? `Linked in CA Read-Only mode to ${orgCol}/${orgId}`
          : `Auto-synced ${orgCol}/${orgId}, ${userOrgCol}/${bridge.uid} & ${userCol}/${bridge.uid} (${modRole})`
      };

      // Expose deep bridge context globally for child scripts
      window.FlowVerseModuleBridge = Object.freeze({
        version: FLOWVERSE_VERSION,
        appId,
        appLabel,
        prefix,
        orgCol,
        userCol,
        orgId,
        role: modRole,
        flowverseRole: bridge.role || "workspace_owner",
        isReadOnly: Boolean(bridge.isReadOnly),
        openDrawer: (tab) => openBridgeDrawer(tab),
        syncMastersToOrg: () => pushHubMastersIntoOrg(),
        checkGovernancePolicy: (dateIso, amountInr) => evaluateGovernancePolicy(dateIso, amountInr)
      });
      setHubDotColor("#10b981");
      window.dispatchEvent(new CustomEvent("flowverse:module-provisioned", { detail: window.FlowVerseModuleBridge }));

      // Provisioned silently in background; installSsoLoginWallAutoRecovery handles login-wall recovery if needed.

      if (forceNotify) {
        showBridgeToast(`✔ Synced ${appLabel} org profile, GSTIN & governance from FlowVerse Hub.`, "ok");
      }
    } catch (err) {
      console.warn(`[FlowVerse Module Bridge: ${appId}]`, err);
      provisionStatus = {
        orgReady: false,
        userLinked: false,
        lastSyncedAt: "",
        note: `Sync pending: ${err.code || err.message}`
      };
      setHubDotColor("#ef4444");
      if (forceNotify) showBridgeToast("Org sync failed: " + (err.message || err.code), "error");
    }
  }

  // ===== 2. IMMUTABLE MCA RULE 3(1) DUAL AUDIT WRITER =====
  async function writeModuleAudit(action, target, summary) {
    if (!bridge || bridge.isReadOnly || !orgId) return;
    const base = {
      workspaceUid: orgId,
      orgId,
      module: appId,
      actorUid: bridge.uid || "",
      actorEmail: bridge.email || "",
      actorRole: bridge.role || "workspace_owner",
      action,
      target: String(target || ""),
      summary: String(summary || ""),
      immutableStandard: "MCA_RULE_3_1",
      createdAtMs: Date.now(),
      createdAt: serverTimestamp()
    };
    await Promise.allSettled([
      addDoc(collection(db, "flowverse_workspace_audit_logs"), base),
      addDoc(collection(db, orgCol, orgId, "audit_logs"), base)
    ]);
  }

  // ===== 3. IDEMPOTENT SHARED HUB MASTERS PUSH (Deterministic `fv_` IDs — Zero Duplicates!) =====
  async function pushHubMastersIntoOrg() {
    if (!bridge || bridge.isReadOnly || !orgId) {
      showBridgeToast("Read-Only CA accounts cannot write Shared Masters into modules.", "warn");
      return { ok: false, count: 0 };
    }
    if (!isLegacyOrgApp) {
      const m = typeof bridge.getMasters === "function" ? bridge.getMasters() : { branches: [], parties: [], items: [] };
      const batch = writeBatch(db);
      let cnt = 0;
      if (appId === "distribution" || appId === "retail") {
        for (const b of (m.branches || []).slice(0, 40)) {
          const bid = "fv_" + String(b.id || b.code || b.name || cnt).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
          batch.set(doc(db, "tenants", orgId, "branches", bid), { id: bid, name: b.name || bid, code: b.code || bid, city: b.city || "", active: true, source: "FLOWVERSE_HUB", updatedAt: serverTimestamp() }, { merge: true });
          cnt++;
        }
        for (const p of (m.parties || []).slice(0, 80)) {
          const pid = "fv_" + String(p.id || p.name || cnt).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
          batch.set(doc(db, "tenants", orgId, "retailers", pid), { id: pid, name: p.name || pid, phone: p.phone || "", gstin: p.gstin || "", creditLimit: Number(p.creditLimitInr || 25000), outstandingBalance: 0, source: "FLOWVERSE_HUB", updatedAt: serverTimestamp() }, { merge: true });
          cnt++;
        }
      } else if (appId === "crm") {
        for (const p of (m.parties || []).slice(0, 100)) {
          const cid = "fv_" + String(p.id || p.name || cnt).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
          batch.set(doc(db, "cr_orgs", orgId, "customers", cid), { id: cid, name: p.name || cid, phone: p.phone || "", email: p.email || "", gstin: p.gstin || "", status: "ACTIVE", serviceConsent: true, marketingConsent: false, source: "FLOWVERSE_HUB", updatedAt: serverTimestamp() }, { merge: true });
          cnt++;
        }
      } else if (appId === "hrms") {
        for (const b of (m.branches || []).slice(0, 40)) {
          const bid = "fv_" + String(b.id || b.code || b.name || cnt).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
          batch.set(doc(db, "hr_orgs", orgId, "branches", bid), { id: bid, name: b.name || bid, state: b.state || "", code: b.code || bid, source: "FLOWVERSE_HUB", updatedAt: serverTimestamp() }, { merge: true });
          cnt++;
        }
      } else if (appId === "restaurant") {
        for (const it of (m.items || []).slice(0, 80)) {
          const iid = "fv_" + String(it.id || it.sku || it.name || cnt).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
          batch.set(doc(db, "rf_restaurants", orgId, "menuItems", iid), { id: iid, restaurantId: orgId, name: it.name || iid, price: Number(it.saleRateInr || 0), available: true, active: true, source: "FLOWVERSE_HUB", updatedAt: serverTimestamp() }, { merge: true });
          cnt++;
        }
      }
      if (cnt > 0) await batch.commit();
      showBridgeToast(cnt > 0 ? `✔ Synced ${cnt} Hub Master record(s) into ${appLabel}!` : "Hub Masters checked — add Branches/Parties/Items in FlowVerse Console first.");
      return { ok: true, count: cnt };
    }
    const masters = typeof bridge.getMasters === "function" ? bridge.getMasters() : { branches: [], parties: [], items: [] };
    const branches = Array.isArray(masters.branches) ? masters.branches : [];
    const parties = Array.isArray(masters.parties) ? masters.parties : [];
    const items = Array.isArray(masters.items) ? masters.items : [];
    const total = branches.length + parties.length + items.length;
    if (total === 0) {
      showBridgeToast("No Shared Hub Masters found yet. Add Branches, Parties, or Items in FlowVerse Home → 📚 Shared Masters.", "warn");
      return { ok: false, count: 0 };
    }

    const ops = [];
    branches.forEach((b) => {
      const docId = `fv_${String(b.id || b.code || "br").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)}`;
      ops.push({
        ref: doc(db, orgCol, orgId, "branches", docId),
        data: {
          id: docId,
          hubSourceId: b.id || "",
          name: b.name || "",
          code: b.code || "",
          type: b.type || "Branch",
          gstin: b.gstin || "",
          stateCode: b.stateCode || "",
          city: b.city || "",
          state: b.state || "",
          active: b.active !== false,
          syncedFromHub: true,
          updatedAt: serverTimestamp()
        }
      });
    });

    parties.forEach((p) => {
      const docId = `fv_${String(p.id || p.name || "pt").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)}`;
      ops.push({
        ref: doc(db, orgCol, orgId, "parties", docId),
        data: {
          id: docId,
          hubSourceId: p.id || "",
          name: p.name || "",
          partyType: p.partyType || "CUSTOMER",
          type: p.partyType || "CUSTOMER",
          phone: p.phone || "",
          mobile: p.phone || "",
          gstin: p.gstin || "",
          stateCode: p.stateCode || "",
          creditLimit: Number(p.creditLimitInr || 0),
          creditLimitInr: Number(p.creditLimitInr || 0),
          paymentTermsDays: Number(p.paymentTermsDays || 0),
          openingBalance: Number(p.openingBalanceInr || 0),
          city: p.city || "",
          active: p.active !== false,
          syncedFromHub: true,
          updatedAt: serverTimestamp()
        }
      });
    });

    items.forEach((it) => {
      const docId = `fv_${String(it.id || it.sku || it.name || "it").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)}`;
      ops.push({
        ref: doc(db, orgCol, orgId, "items", docId),
        data: {
          id: docId,
          hubSourceId: it.id || "",
          name: it.name || "",
          sku: it.sku || "",
          code: it.sku || "",
          hsn: it.hsn || "",
          gstRate: Number(it.gstRate || 0),
          taxRate: Number(it.gstRate || 0),
          unit: it.unit || "Pcs",
          rate: Number(it.saleRateInr || 0),
          saleRateInr: Number(it.saleRateInr || 0),
          minStock: Number(it.minStockQty || 0),
          active: it.active !== false,
          syncedFromHub: true,
          updatedAt: serverTimestamp()
        }
      });
    });

    // Commit in Firestore-safe batches of 400 writes (well below 500 batch limit)
    try {
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((op) => batch.set(op.ref, op.data, { merge: true }));
        await batch.commit();
      }
      await setDoc(
        doc(db, orgCol, orgId, "hub_sync", "latest"),
        {
          branchesSynced: branches.length,
          partiesSynced: parties.length,
          itemsSynced: items.length,
          syncedBy: bridge.email || bridge.uid,
          syncedAt: serverTimestamp()
        },
        { merge: true }
      );
      await writeModuleAudit(
        "HUB_MASTERS_SYNCED_TO_MODULE",
        `${orgCol}/${orgId}`,
        `Pushed ${branches.length} branches, ${parties.length} parties, ${items.length} items/HSN into ${appLabel} (idempotent fv_ IDs)`
      );
      showBridgeToast(`✔ Synced ${branches.length} Branches, ${parties.length} Parties & ${items.length} Items into ${appLabel}!`, "ok");
      return { ok: true, count: total };
    } catch (err) {
      showBridgeToast("Shared Masters push failed: " + (err.message || err.code), "error");
      return { ok: false, count: 0 };
    }
  }

  // ===== 4. ENTERPRISE GOVERNANCE PRE-FLIGHT POLICY EVALUATOR =====
  function evaluateGovernancePolicy(entryDateIso, amountInr) {
    const gov = bridge?.governance || {};
    const mode = String(bridge?.workspaceMode || "SIMPLE").toUpperCase();
    const lockDate = String(gov.periodLockDate || "").trim();
    const threshold = Math.max(0, Number(gov.approvalThresholdInr || 0));
    const makerOn = gov.requireMakerChecker === true || mode === "ENTERPRISE";
    const tierMeta = TURNOVER_TIERS[gov.turnoverTier] || TURNOVER_TIERS.UNDER_1_5CR;
    const amt = Math.max(0, Number(amountInr || 0));

    const flags = [];
    let blocked = false;
    let requiresApproval = false;

    if (lockDate && isValidIsoDate(entryDateIso) && entryDateIso <= lockDate) {
      blocked = true;
      flags.push(`🔒 BLOCKED BY PERIOD LOCK: Date ${entryDateIso} is on or before locked books date (${lockDate}).`);
    }
    if (makerOn && threshold > 0 && amt > threshold) {
      requiresApproval = true;
      flags.push(`🛡️ MAKER-CHECKER REQUIRED: Amount ${formatInr(amt)} exceeds threshold (${formatInr(threshold)}). Log Manager Approval below before posting.`);
    }
    if (tierMeta.irp30DayWindow && isValidIsoDate(entryDateIso)) {
      const ageDays = Math.floor((Date.now() - new Date(entryDateIso + "T00:00:00+05:30").getTime()) / 86400000);
      if (ageDays > 25) {
        flags.push(`⏱ 2026 IRP 30-DAY WINDOW ALERT: Invoice date is ${ageDays} day(s) old — report IRN immediately (₹10 Cr+ mandate).`);
      }
    }

    return { ok: !blocked && !requiresApproval, blocked, requiresApproval, flags };
  }

  // ===== 5. CA / AUDITOR READ-ONLY RUNTIME DOM SHIELD =====
  function installReadOnlyDomShield() {
    if (!bridge || !bridge.isReadOnly) return;
    const WRITE_LABEL_RE = /\b(save|create|add|new|delete|remove|void|cancel|approve|post|submit|update|reset|restore|import|record|pay|issue|confirm)\b/i;
    const SAFE_LABEL_RE = /\b(view|print|export|download|csv|pdf|json|search|filter|close|back|cancel\s+filter|refresh|retry|switch|home|help|guide)\b/i;

    function lockWriteControls(root) {
      if (!root || !root.querySelectorAll) return;
      root.querySelectorAll('button, input[type="submit"], input[type="button"]').forEach((el) => {
        if (
          el.closest("#flowverse-switcher-pill") ||
          el.closest("#fv-module-bridge-pill") ||
          el.closest("#fv-module-bridge-drawer") ||
          el.closest("#flowverse-update-bar")
        ) {
          return;
        }
        const label = ((el.textContent || "") + " " + (el.value || "") + " " + (el.getAttribute("aria-label") || "")).trim();
        if (!label || SAFE_LABEL_RE.test(label)) return;
        if (WRITE_LABEL_RE.test(label) && !el.disabled) {
          el.disabled = true;
          el.title = "Disabled in CA / Auditor Read-Only Mode";
          el.style.opacity = "0.5";
          el.style.cursor = "not-allowed";
        }
      });
    }

    onBodyReady(() => {
      lockWriteControls(document.body);
      let debounceTimer = null;
      if (roObserver) roObserver.disconnect();
      roObserver = new MutationObserver(() => {
        if (debounceTimer) return;
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          lockWriteControls(document.body);
        }, 350);
      });
      roObserver.observe(document.body, { childList: true, subtree: true });
    });
  }

  // ===== 6. COMPACT `🔗 HUB SYNC` PILL & SLIDE-UP UNIFICATION DRAWER =====
  async function loadModuleAuditLogs() {
    if (!orgId) return [];
    try {
      const [wsSnap, modSnap] = await Promise.all([
        getDocs(query(collection(db, "flowverse_workspace_audit_logs"), where("workspaceUid", "==", orgId))).catch(() => ({ docs: [] })),
        getDocs(collection(db, orgCol, orgId, "audit_logs")).catch(() => ({ docs: [] }))
      ]);
      const combined = [
        ...(wsSnap.docs || []).map((d) => ({ id: d.id, _src: "HUB", ...d.data() })),
        ...(modSnap.docs || []).map((d) => ({ id: d.id, _src: appId.toUpperCase(), ...d.data() }))
      ];
      // Deduplicate by action + summary + minute bucket
      const seen = new Set();
      recentAuditLogs = combined
        .sort((a, b) => (b.createdAt?.seconds || (b.createdAtMs || 0) / 1000) - (a.createdAt?.seconds || (a.createdAtMs || 0) / 1000))
        .filter((item) => {
          const key = `${item.action}|${item.target}|${item.summary}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 30);
    } catch {
      recentAuditLogs = [];
    }
    return recentAuditLogs;
  }

  function openBridgeDrawer(tab) {
    if (tab && ["org", "tools", "masters", "gov", "devices", "guide", "audit"].includes(String(tab))) {
      activeDrawerTab = String(tab);
    }
    const drawer = document.getElementById("fv-module-bridge-drawer");
    if (!drawer) return;
    drawer.style.display = "flex";
    renderDrawerContent();
  }

  function closeBridgeDrawer() {
    const drawer = document.getElementById("fv-module-bridge-drawer");
    if (drawer) drawer.style.display = "none";
  }

  async function renderDrawerContent() {
    const body = document.getElementById("fv-mb-body");
    if (!body || !bridge) return;

    document.querySelectorAll("[data-fvmb-tab]").forEach((b) => {
      const isAct = b.getAttribute("data-fvmb-tab") === activeDrawerTab;
      b.style.background = isAct ? "#0f172a" : "#f1f5f9";
      b.style.color = isAct ? "#ffffff" : "#334155";
    });

    const bs = bridge.businessSetup || {};
    const gov = bridge.governance || {};
    const roleLabel = WORKSPACE_STAFF_ROLES[bridge.role]?.label || bridge.role || "Business Owner";

    if (activeDrawerTab === "tools") {
      const enabled = Array.isArray(bridge.enabledApps) ? bridge.enabledApps : [appId];
      const appTools = FLOWVERSE_TOOL_REGISTRY.filter(
        (t) => t.ownerApp === appId || (Array.isArray(t.requiredApps) && t.requiredApps.includes(appId))
      );
      const hasAccounts = Boolean(bridge.isAdmin || enabled.includes("accounts"));
      const accBanner = appId !== "accounts"
        ? (hasAccounts
            ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:9px 11px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;color:#1e3a8a;"><span>📘 <strong>AccountsFlow-ERP</strong> is active for GST, TDS, Assets &amp; Cashflow Runway.</span><a href="/accounts/" style="padding:5px 9px;border-radius:8px;background:#1D4ED8;color:#fff;font-weight:800;text-decoration:none;">Open AccountsFlow ↗</a></div>`
            : `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:9px 11px;margin-bottom:10px;font-size:11.5px;color:#9a3412;">🔒 Statutory GST, TDS &amp; CA Books tools belong to <strong>AccountsFlow-ERP</strong> — activate it from Suite Plans when needed.</div>`)
        : "";
      body.innerHTML = `${accBanner}
        <div style="font-size:11.5px;color:#475569;margin-bottom:8px;">Showing <strong>${appTools.length}</strong> 1-Tap tool(s) linked to <strong>${escapeHtml(appLabel)}</strong>:</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${appTools.map((t) => {
            const ent = evaluateToolEntitlement(t.panelId, enabled, Boolean(bridge.isAdmin));
            const href = t.accountsTab && hasAccounts ? `/accounts/?tab=${encodeURIComponent(t.accountsTab)}` : `/?openTool=${encodeURIComponent(t.panelId)}`;
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border-radius:9px;border:1px solid #e2e8f0;background:#f8fafc;font-size:12px;">
              <span><strong>${escapeHtml(t.title)}</strong></span>
              ${ent.allowed
                ? `<a href="${escapeHtml(href)}" style="padding:4px 9px;border-radius:7px;background:#0B1120;color:#fff;font-size:11px;font-weight:700;text-decoration:none;white-space:nowrap;">Open ↗</a>`
                : `<span style="font-size:10.5px;font-weight:700;color:#b45309;">🔒 Locked</span>`}
            </div>`;
          }).join("")}
        </div>`;
      return;
    }

    if (activeDrawerTab === "devices") {
      const rt = window.FlowVerseRealtime;
      const sessions = rt && typeof rt.getActiveSessions === "function" ? rt.getActiveSessions() : [];
      const myDevId = rt ? rt.deviceId : "";
      const isOwnerOrAdmin = Boolean(bridge.isAdmin || bridge.role === "workspace_owner");
      body.innerHTML = `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:11px 12px;font-size:12px;line-height:1.5;margin-bottom:10px;">
          <div style="font-weight:800;color:#0f172a;margin-bottom:4px;">👥 Live Concurrent Devices &amp; Users (${sessions.length || 1} active)</div>
          <div style="color:#475569;">Multiple phones, tablets &amp; team members can work safely at the same time. Every open app syncs in real time.</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;margin-bottom:10px;">
          ${
            sessions.length
              ? sessions
                  .map((s) => {
                    const isMe = s.deviceId === myDevId;
                    const agoSec = Math.max(0, Math.round((Date.now() - Number(s.lastSeenMs || Date.now())) / 1000));
                    const agoLabel = agoSec < 60 ? `${agoSec}s ago` : `${Math.round(agoSec / 60)}m ago`;
                    return `<div style="background:#ffffff;border:1px solid ${isMe ? "#93c5fd" : "#e2e8f0"};border-radius:10px;padding:8px 10px;font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div>
                        <strong style="color:#0f172a;">${escapeHtml(s.userName || s.email || "User")}${isMe ? " (This Device)" : ""}</strong>
                        <div style="color:#64748b;font-size:10.5px;">${escapeHtml(s.deviceLabel || "Browser")} · App: <b>${escapeHtml(String(s.appId || "").toUpperCase())}</b> · ${escapeHtml(s.role || "member")}</div>
                      </div>
                      <span style="padding:3px 8px;border-radius:999px;background:#ecfdf5;color:#065f46;font-weight:800;font-size:10px;">● ${escapeHtml(agoLabel)}</span>
                    </div>`;
                  })
                  .join("")
              : '<div style="font-size:12px;color:#64748b;padding:6px;">Active on this device. Other team devices appear here automatically when signed in.</div>'
          }
        </div>
        ${
          isOwnerOrAdmin
            ? `<button id="fvmb-btn-revoke-others" type="button" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-weight:800;font-size:12px;cursor:pointer;">🔒 Sign Out All Other Devices</button>`
            : ""
        }
      `;
      document.getElementById("fvmb-btn-revoke-others")?.addEventListener("click", async () => {
        if (!window.FlowVerseRealtime) return;
        await window.FlowVerseRealtime.revokeOtherDevices();
        showBridgeToast("Sent remote sign-out signal to all other active devices.", "ok");
        setTimeout(renderDrawerContent, 400);
      });
      return;
    }

    if (activeDrawerTab === "guide") {
      const g = (APP_QUICK_START_GUIDES && APP_QUICK_START_GUIDES[appId]) || {
        title: `${appLabel} — 15-Second Quick Start`,
        stepsEn: ["Add your first Master or tap Hub Sync.", "Record your first entry.", "Share or export reports anytime."],
        stepsHi: ["पहले मास्टर जोड़ें या Hub Sync टैप करें।", "पहली एंट्री करें।", "रिपोर्ट कभी भी शेयर या एक्सपोर्ट करें।"]
      };
      body.innerHTML = `
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:12px;margin-bottom:10px;">
          <strong style="font-size:13px;color:#1e3a8a;">💡 ${escapeHtml(g.title)}</strong>
          <ol style="margin:8px 0 0;padding-left:18px;font-size:12.5px;color:#1e293b;line-height:1.55;">
            ${g.stepsEn.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}
          </ol>
        </div>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px;">
          <strong style="font-size:13px;color:#92400e;">🇮🇳 आसान हिंदी गाइड (बिना ट्रेनिंग शुरू करें)</strong>
          <ol style="margin:8px 0 0;padding-left:18px;font-size:12.5px;color:#334155;line-height:1.55;">
            ${g.stepsHi.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}
          </ol>
        </div>
      `;
      return;
    }

    if (activeDrawerTab === "org") {
      let lowStockHtml = "";
      try {
        const lsRaw = localStorage.getItem(CROSS_APP_LOW_STOCK_CACHE_PREFIX + orgId);
        const ls = lsRaw ? JSON.parse(lsRaw) : null;
        if (ls && Number(ls.alertCount || 0) > 0) {
          const topList = (ls.topAlerts || []).slice(0, 3).map((x) => `${escapeHtml(x.name)} (${x.avail}/${x.minStock})`).join(" · ");
          lowStockHtml = `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:9px 11px;font-size:11.5px;margin-bottom:10px;color:#991b1b;">
            <strong>📦 Cross-App Low-Stock Alert (${ls.alertCount} SKU${ls.alertCount === 1 ? "" : "s"}):</strong> ${topList}
            <div style="margin-top:4px;"><a href="/stock/" style="color:#1D4ED8;font-weight:800;text-decoration:underline;">Open StockFlow-ERP to Reorder →</a></div>
          </div>`;
        }
      } catch {}
      body.innerHTML = `${lowStockHtml}
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:10px;font-size:12px;line-height:1.55;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <strong style="font-size:14px;color:#0f172a;">${escapeHtml(bridge.companyName || "My Business")}</strong>
            <span style="padding:2px 8px;border-radius:999px;background:${provisionStatus.orgReady ? "#dcfce7" : "#fef3c7"};color:${provisionStatus.orgReady ? "#166534" : "#92400e"};font-size:10px;font-weight:800;">
              ${provisionStatus.orgReady ? "ORG UNIFIED ✔" : "SYNCING"}
            </span>
          </div>
          <div><strong>Module Namespace:</strong> <code>${escapeHtml(orgCol)}/${escapeHtml(orgId)}</code></div>
          <div><strong>Active Role:</strong> ${escapeHtml(roleLabel)} ${bridge.isReadOnly ? "<strong>(STRICT READ-ONLY)</strong>" : ""}</div>
          <div><strong>Working Mode:</strong> <strong>${escapeHtml(bridge.workspaceMode || "SIMPLE")}</strong> · FY: <strong>${escapeHtml(bs.financialYear || getCurrentIndianFy())}</strong></div>
          <div><strong>GSTIN / PAN:</strong> <code>${escapeHtml(bs.gstin || "Unregistered")}</code> / <code>${escapeHtml(bs.pan || "—")}</code> · UPI: <code>${escapeHtml(bs.upiId || "—")}</code></div>
          <div style="color:#64748b;margin-top:4px;font-size:11px;">${escapeHtml(provisionStatus.note)}</div>
        </div>
        ${
          capturedErrors.length
            ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:9px 11px;margin-bottom:10px;font-size:11px;color:#991b1b;">
                 <strong>🩺 Captured Runtime Errors (${capturedErrors.length}):</strong>
                 <div style="margin-top:4px;font-family:monospace;max-height:95px;overflow-y:auto;">${capturedErrors.map((e) => `<div>${escapeHtml(e)}</div>`).join("")}</div>
               </div>`
            : ""
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="fvmb-btn-resync" ${bridge.isReadOnly ? "disabled" : ""} style="flex:1;padding:9px 12px;border-radius:10px;border:0;background:${accentColor};color:#fff;font-weight:700;font-size:12px;cursor:pointer;">
            🔄 Re-Sync Org Profile From Hub
          </button>
          <a href="/?tab=profile" style="padding:9px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;text-decoration:none;">
            Edit in Hub ↗
          </a>
        </div>
      `;
      document.getElementById("fvmb-btn-resync")?.addEventListener("click", async () => {
        await provisionOrgAndMembership(true);
        renderDrawerContent();
      });
      return;
    }

    if (activeDrawerTab === "masters") {
      const m = typeof bridge.getMasters === "function" ? bridge.getMasters() : { branches: [], parties: [], items: [] };
      const bList = m.branches || [];
      const pList = m.parties || [];
      const iList = m.items || [];

      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;text-align:center;">
          <div style="background:#eef2ff;border-radius:10px;padding:8px;"><strong style="display:block;font-size:17px;color:#312e81;">${bList.length}</strong><span style="font-size:10px;font-weight:700;color:#4338ca;">BRANCHES</span></div>
          <div style="background:#ecfdf5;border-radius:10px;padding:8px;"><strong style="display:block;font-size:17px;color:#065f46;">${pList.length}</strong><span style="font-size:10px;font-weight:700;color:#047857;">PARTIES</span></div>
          <div style="background:#fff7ed;border-radius:10px;padding:8px;"><strong style="display:block;font-size:17px;color:#9a3412;">${iList.length}</strong><span style="font-size:10px;font-weight:700;color:#c2410c;">ITEMS/HSN</span></div>
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:10px;line-height:1.45;">
          Pushing Hub Masters writes deterministic <code>fv_*</code> documents into <code>${escapeHtml(orgCol)}/${escapeHtml(orgId)}/{branches,parties,items}</code> with zero duplicates.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" id="fvmb-btn-push-masters" ${bridge.isReadOnly ? "disabled" : ""} style="flex:1;padding:9px 12px;border-radius:10px;border:0;background:#1D4ED8;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">
            FV Push All Hub Masters Into ${escapeHtml(appLabel)}
          </button>
          <a href="/?tab=masters" style="padding:9px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;text-decoration:none;">
            Manage Masters ↗
          </a>
        </div>
        <div style="max-height:175px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:10px;padding:8px;background:#f8fafc;font-size:11px;">
          ${
            pList.length || iList.length
              ? [
                  ...pList.slice(0, 6).map((p) => `<div style="padding:3px 0;border-bottom:1px dashed #e2e8f0;">🤝 <strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.partyType || "PARTY")}) ${p.gstin ? "· " + escapeHtml(p.gstin) : ""}</div>`),
                  ...iList.slice(0, 6).map((i) => `<div style="padding:3px 0;border-bottom:1px dashed #e2e8f0;">📦 <strong>${escapeHtml(i.name)}</strong> · HSN ${escapeHtml(i.hsn || "—")} · ${Number(i.gstRate || 0)}% GST · ${formatInr(i.saleRateInr || 0)}</div>`)
                ].join("")
              : '<span style="color:#64748b;">No Shared Masters added in FlowVerse Hub yet.</span>'
          }
        </div>
      `;
      document.getElementById("fvmb-btn-push-masters")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        b.textContent = "Pushing masters...";
        await pushHubMastersIntoOrg();
        b.disabled = false;
        b.textContent = `FV Push All Hub Masters Into ${appLabel}`;
      });
      return;
    }

    if (activeDrawerTab === "gov") {
      const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
      const tierMeta = TURNOVER_TIERS[gov.turnoverTier] || TURNOVER_TIERS.UNDER_1_5CR;
      body.innerHTML = `
        <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:10px 12px;margin-bottom:10px;font-size:12px;color:#4c1d95;line-height:1.5;">
          <div><strong>Mode:</strong> ${escapeHtml(bridge.workspaceMode || "SIMPLE")} · <strong>Tier:</strong> ${escapeHtml(tierMeta.label)}</div>
          <div><strong>Period Lock:</strong> ${escapeHtml(gov.periodLockDate || "Books Open")} · <strong>Approval Limit:</strong> ${formatInr(gov.approvalThresholdInr || 25000)}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div><label style="display:block;font-size:10px;font-weight:800;color:#475569;margin-bottom:3px;">VOUCHER DATE</label><input id="fvmb-gov-date" type="date" value="${todayIso}" style="width:100%;padding:7px 9px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;" /></div>
          <div><label style="display:block;font-size:10px;font-weight:800;color:#475569;margin-bottom:3px;">AMOUNT (₹)</label><input id="fvmb-gov-amt" type="number" min="0" value="30000" style="width:100%;padding:7px 9px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;" /></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <button type="button" id="fvmb-btn-gov-check" style="flex:1;padding:8px 12px;border-radius:9px;border:0;background:#0f172a;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">🛡️ Check Policy</button>
          <button type="button" id="fvmb-btn-gov-override" ${bridge.isReadOnly ? "disabled" : ""} style="padding:8px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;cursor:pointer;">📝 Log Approval</button>
        </div>
        <div id="fvmb-gov-out" style="font-size:12px;"></div>
      `;
      document.getElementById("fvmb-btn-gov-check")?.addEventListener("click", () => {
        const dt = document.getElementById("fvmb-gov-date").value;
        const amt = document.getElementById("fvmb-gov-amt").value;
        const res = evaluateGovernancePolicy(dt, amt);
        const out = document.getElementById("fvmb-gov-out");
        out.innerHTML = res.ok
          ? '<div style="padding:8px 10px;border-radius:9px;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;font-weight:700;">✔ Approved: Clear of Period Lock &amp; Maker-Checker limits.</div>'
          : `<div style="padding:8px 10px;border-radius:9px;background:#fffbeb;color:#92400e;border:1px solid #fde68a;font-weight:700;">${res.flags.map((f) => `<div>${escapeHtml(f)}</div>`).join("")}</div>`;
      });
      document.getElementById("fvmb-btn-gov-override")?.addEventListener("click", async () => {
        const dt = document.getElementById("fvmb-gov-date").value;
        const amt = document.getElementById("fvmb-gov-amt").value;
        const reason = window.prompt("Enter Manager Approval / Override Reason (recorded permanently in MCA Audit Log):");
        if (!reason || !reason.trim()) return;
        await writeModuleAudit("GOVERNANCE_APPROVAL_LOGGED", `${appId}:${dt}`, `Approved ${formatInr(amt)} on ${dt} — Reason: ${reason.trim()}`);
        showBridgeToast("✔ Manager Approval permanently logged in MCA Rule 3(1) Audit Trail.", "ok");
      });
      return;
    }

    // Tab 4: MCA Audit & Unified Backup
    body.innerHTML = '<div style="font-size:12px;color:#64748b;padding:8px 0;">Loading immutable MCA audit trail...</div>';
    const logs = await loadModuleAuditLogs();
    body.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" id="fvmb-btn-csv" style="flex:1;padding:8px 10px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;cursor:pointer;">📥 Export MCA CSV</button>
        <button type="button" id="fvmb-btn-bak" style="flex:1;padding:8px 10px;border-radius:9px;border:0;background:#0f172a;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">⬇ Local Safety Backup</button>
      </div>
      <div style="max-height:210px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
        ${
          logs.length
            ? logs
                .map(
                  (l) => `
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;font-size:11px;">
                    <div style="display:flex;justify-content:space-between;gap:6px;">
                      <strong>${escapeHtml(l.action)}</strong>
                      <span style="color:#64748b;">${escapeHtml(formatTimestamp(l.createdAt || l.createdAtMs))}</span>
                    </div>
                    <div style="color:#334155;margin-top:2px;">${escapeHtml(l.summary || "")}</div>
                    <div style="color:#64748b;font-size:10px;margin-top:2px;">${escapeHtml(l.actorEmail || l.actorUid)} · Source: ${escapeHtml(l._src || "HUB")}</div>
                  </div>`
                )
                .join("")
            : '<span style="font-size:12px;color:#64748b;">No audit logs recorded yet.</span>'
        }
      </div>
    `;
    document.getElementById("fvmb-btn-csv")?.addEventListener("click", () => {
      const cols = ["Timestamp", "Source", "Action", "Target", "Summary", "ActorEmail", "Role"];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        cols.join(","),
        ...logs.map((l) => [formatTimestamp(l.createdAt || l.createdAtMs), l._src, l.action, l.target, l.summary, l.actorEmail, l.actorRole].map(esc).join(","))
      ];
      const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `flowverse-${appId}-mca-audit-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showBridgeToast("Exported MCA Rule 3(1) Edit Log CSV.", "ok");
    });
    document.getElementById("fvmb-btn-bak")?.addEventListener("click", () => {
      if (typeof bridge?.downloadLocalBackup === "function") {
        bridge.downloadLocalBackup();
        showBridgeToast(`Downloaded ${appLabel} + Shared Hub Masters backup!`, "ok");
      }
    });
  }

  function mountHubSyncUi() {
    onBodyReady(() => {
      if (document.getElementById("fv-module-bridge-pill")) return;

      // v48.2 Zero-Clutter Docked Hub Sync Control: mounts cleanly inside top #fv-app-path-bar (no floating overlap!)
      const pill = document.createElement("button");
      pill.id = "fv-module-bridge-pill";
      pill.type = "button";
      pill.className = "fv-pb-back";
      pill.title = `${appLabel} ↔ FlowVerse Hub Sync, Shared Masters & Governance`;
      pill.style.cssText = [
        "display:inline-flex", "align-items:center", "gap:5px",
        "padding:4px 9px", "border-radius:8px",
        "border:1px solid rgba(255,255,255,0.32)", "background:rgba(37,99,235,0.92)",
        "color:#ffffff", "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
        "font-size:11.5px", "font-weight:800", "cursor:pointer", "min-height:28px", "white-space:nowrap"
      ].join(";");
      pill.innerHTML = `<span id="fv-mb-dot" style="width:7px;height:7px;border-radius:999px;background:#fbbf24;display:inline-block;"></span><span>🔗 Hub</span>`;
      pill.addEventListener("click", openBridgeDrawer);

      const attachHubToTopPathBar = () => {
        const rightSlot = document.getElementById("fv-app-path-right");
        if (rightSlot) {
          if (pill.parentNode !== rightSlot) rightSlot.insertBefore(pill, rightSlot.firstChild);
          return true;
        }
        return false;
      };
      if (!attachHubToTopPathBar()) {
        // Fallback only if top path bar is not mounted yet; re-docks automatically as soon as bar appears
        pill.style.position = "fixed";
        pill.style.top = "8px";
        pill.style.right = "10px";
        pill.style.zIndex = "2147482990";
        document.body.appendChild(pill);
        let tries = 0;
        const dockTimer = setInterval(() => {
          tries += 1;
          if (attachHubToTopPathBar()) {
            pill.style.position = "";
            pill.style.top = "";
            pill.style.right = "";
            pill.style.zIndex = "";
            clearInterval(dockTimer);
          } else if (tries >= 20) {
            clearInterval(dockTimer);
          }
        }, 250);
      }

      // Slide-up Modal Drawer
      const backdrop = document.createElement("div");
      backdrop.id = "fv-module-bridge-drawer";
      backdrop.style.cssText = [
        "position:fixed", "inset:0", "z-index:2147483040",
        "background:rgba(15,23,42,0.68)", "backdrop-filter:blur(4px)",
        "display:none", "align-items:center", "justify-content:center",
        "padding:14px", "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif"
      ].join(";");

      backdrop.innerHTML = `
        <div style="width:100%;max-width:520px;max-height:88vh;overflow-y:auto;background:#ffffff;color:#0f172a;border-radius:18px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.38);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
            <div>
              <strong style="font-size:15px;">🔗 ${escapeHtml(appLabel)} ↔ FlowVerse Hub</strong>
              <div style="font-size:11px;color:#64748b;">Deep Unification Bridge v${escapeHtml(FLOWVERSE_VERSION)}</div>
            </div>
            <button type="button" id="fvmb-close" style="border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:8px;padding:5px 10px;font-weight:700;cursor:pointer;">✕</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" data-fvmb-tab="org" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">🏢 Org</button>
            <button type="button" data-fvmb-tab="tools" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">🧰 1-Tap Tools</button>
            <button type="button" data-fvmb-tab="masters" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">📚 Hub Masters</button>
            <button type="button" data-fvmb-tab="gov" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">🛡️ Governance</button>
            <button type="button" data-fvmb-tab="devices" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">👥 Live Devices</button>
            <button type="button" data-fvmb-tab="guide" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">💡 Quick Start</button>
            <button type="button" data-fvmb-tab="audit" style="padding:7px 10px;border-radius:9px;border:0;font-size:11px;font-weight:700;cursor:pointer;">📜 MCA Audit</button>
          </div>
          <div id="fv-mb-body"></div>
        </div>
      `;

      backdrop.addEventListener("click", (ev) => {
        if (ev.target === backdrop) closeBridgeDrawer();
      });
      document.body.appendChild(backdrop);

      document.getElementById("fvmb-close")?.addEventListener("click", closeBridgeDrawer);
      backdrop.querySelectorAll("[data-fvmb-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeDrawerTab = btn.getAttribute("data-fvmb-tab");
          renderDrawerContent();
        });
      });
    });
  }

  function installSsoLoginWallAutoRecovery() {
    const recoveryKey = `fv_sso_recover_v22_${appId}_${orgId}`;
    let alreadyRetried = false;
    try { alreadyRetried = sessionStorage.getItem(recoveryKey) === "1"; } catch {}
    if (alreadyRetried) return;

    let checks = 0;
    const timer = setInterval(() => {
      checks += 1;
      if (checks > 8) {
        clearInterval(timer);
        return;
      }
      try {
        const bodyText = (document.body && document.body.innerText) || "";
        const hitPermErr = isLegacyOrgApp && /missing or insufficient permissions/i.test(bodyText);
        const hitLoginWall =
          (appId === "stock" && /sign in to stockflow-erp/i.test(bodyText)) ||
          (appId === "build" && /sign in to buildflow-erp/i.test(bodyText));
        if (hitPermErr || hitLoginWall) {
          clearInterval(timer);
          try { sessionStorage.setItem(recoveryKey, "1"); } catch {}
          showBridgeToast(`FV Completing FlowVerse SSO sign-in for ${appLabel}...`, "ok");
          provisionOrgAndMembership(false).finally(() => {
            setTimeout(() => window.location.reload(), 650);
          });
        }
      } catch {
        clearInterval(timer);
      }
    }, 650);
  }

  async function onBridgeReady(br) {
    if (!br || bridge) return;
    bridge = br;
    orgId = br.workspaceUid || br.uid;
    installReadOnlyDomShield();
    mountHubSyncUi();
    await provisionOrgAndMembership(false);
    installSsoLoginWallAutoRecovery();
    if (window.FlowVerseRealtime && typeof window.FlowVerseRealtime.subscribe === "function") {
      window.FlowVerseRealtime.subscribe((ev) => {
        if (!ev) return;
        const autoOn = !(bridge.syncSettings && bridge.syncSettings.autoHubSync === false);
        if (ev.type === "MASTERS_UPDATED" && autoOn && !bridge.isReadOnly) {
          pushHubMastersIntoOrg().catch(() => {});
          showBridgeToast(`FV Live Sync: Updated Shared Masters received from ${ev.appId || "Hub"}!`, "ok");
        } else if (ev.type === "SYNC_SETTINGS_UPDATED") {
          showBridgeToast("🔄 Owner updated App Sync Settings in real time.", "ok");
        } else if (ev.type === "LOW_STOCK_ALERT") {
          showBridgeToast(`📦 Low-Stock Alert: ${ev.summary || "Items need reorder in StockFlow-ERP"}`, "warn");
        } else if (ev.type === "CREDIT_LIMIT_HOLD") {
          showBridgeToast(`🚫 Credit-Limit Hold: ${ev.summary || "Party exceeded credit limit"}`, "warn");
        } else if (ev.type === "CASHBOOK_DAYEND_CLOSED") {
          showBridgeToast(`💵 Cashbook Day-End Synced: ${ev.summary || "Daily galla closed"}`, "ok");
        } else if (ev.type === "STOCK_TRANSFER_DISPATCHED") {
          showBridgeToast(`🚚 Stock Transfer Dispatched: ${ev.summary || "Inter-warehouse movement"}`, "ok");
        }
      });
    }
  }

  if (window.FlowVerseBridge) {
    onBridgeReady(window.FlowVerseBridge);
  } else {
    window.addEventListener("flowverse:ready", (ev) => onBridgeReady(ev.detail || window.FlowVerseBridge), { once: true });
  }
})();
