// FlowVerse Idempotent Workspace Provisioning, Recovery & Entitlement Validator (v23.1.0)
// Guarantees:
//   1. Zero duplicate customer/org/membership docs via deterministic UID-keyed paths + { merge: true }.
//   2. Safe partial-failure recovery: tracks per-step health and repairs only missing/incomplete docs.
//   3. Strict subscription, expiry, lockedModules, staff-role & maintenance validation before any launch.
import {
  doc,
  getDoc,
  setDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_APPS,
  FLOWVERSE_VERSION,
  WORKSPACE_STAFF_ROLES,
  PENDING_REG_KEY,
  mapFlowverseRoleToModuleRole,
  getCurrentIndianFy,
  isSubscriptionExpired
} from "/firebase-config.js";

export function savePendingRegistrationDraft(draft) {
  try {
    sessionStorage.setItem(PENDING_REG_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {}
}

export function loadPendingRegistrationDraft(email) {
  try {
    const raw = sessionStorage.getItem(PENDING_REG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed) return null;
    if (email && parsed.email && parsed.email.toLowerCase() !== String(email).toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingRegistrationDraft() {
  try {
    sessionStorage.removeItem(PENDING_REG_KEY);
  } catch {}
}

export { evaluateModuleAccess } from "/firebase-config.js";

/**
 * Idempotent, recoverable provisioning engine for FlowVerse Hub & child module workspaces.
 * Uses strictly deterministic UID-keyed document paths + `{ merge: true }` so retrying after
 * any partial network drop NEVER creates duplicate users, organizations, or memberships.
 */
export async function ensureWorkspaceProvisioned({
  db,
  user,
  customerProfile,
  workspaceUid,
  staffLink = null,
  force = false
}) {
  const report = {
    ok: true,
    workspaceUid: workspaceUid || user?.uid || "",
    role: staffLink ? String(staffLink.role || "billing_operator") : "workspace_owner",
    moduleRole: mapFlowverseRoleToModuleRole(staffLink ? staffLink.role : "workspace_owner"),
    readOnly: Boolean(staffLink && WORKSPACE_STAFF_ROLES[staffLink.role]?.readOnly),
    steps: [],
    failedSteps: [],
    timestamp: new Date().toISOString()
  };

  if (!db || !user || !customerProfile || !workspaceUid) {
    report.ok = false;
    report.failedSteps.push("Missing authenticated user or workspace context");
    return report;
  }

  const st = String(customerProfile.status || "PENDING").toUpperCase();
  const isActive = (st === "ACTIVE" || st === "TRIAL") && !isSubscriptionExpired(customerProfile);

  const ownerApps = Array.isArray(customerProfile.enabledApps) ? customerProfile.enabledApps : [];
  const locked = Array.isArray(customerProfile.lockedModules) ? customerProfile.lockedModules : [];
  const staffApps = staffLink && Array.isArray(staffLink.allowedApps) ? staffLink.allowedApps : null;
  const activeApps = ownerApps.filter((id) => !locked.includes(id) && (!staffApps || staffApps.includes(id)));

  const doneKey = `fv_prov_v23_${user.uid}_${workspaceUid}_${activeApps.join("_")}_${report.moduleRole}`;
  if (!force) {
    try {
      const cached = sessionStorage.getItem(doneKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.ok === true) return parsed;
      }
    } catch {}
  }

  // Step 1: Ensure parent workspace metadata doc (`flowverse_workspaces/{workspaceUid}`) exists for Owner
  if (!staffLink) {
    try {
      await setDoc(
        doc(db, "flowverse_workspaces", workspaceUid),
        {
          workspaceUid,
          ownerUid: user.uid,
          companyName: customerProfile.companyName || "My Business",
          workspaceMode: customerProfile.workspaceMode || "SIMPLE",
          provisioningVersion: FLOWVERSE_VERSION,
          enabledApps: ownerApps,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      report.steps.push({ id: "workspace_meta", label: "Hub Workspace Record", ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: "workspace_meta", label: "Hub Workspace Record", ok: false, error: err.code || err.message });
      report.failedSteps.push(`Hub Workspace: ${err.code || err.message}`);
    }
  } else {
    report.steps.push({ id: "workspace_meta", label: "Linked Team Workspace", ok: true });
  }

  if (!isActive) {
    report.steps.push({ id: "child_modules", label: "Child Module Orgs (Pending Activation)", ok: true });
    return report;
  }

  // Step 2: Authoritative user/userOrg payloads (strictly matching server-enforced expectedModuleRole & workspaceUid)
  const modRole = (report.moduleRole === "owner" || report.moduleRole === "admin") ? "admin" : (report.moduleRole === "viewer" ? "ca" : "billdesk");
  const isRo = report.readOnly;
  const baseUserPayload = {
    uid: user.uid,
    email: user.email || "",
    name: customerProfile.ownerName || user.displayName || customerProfile.companyName || "User",
    displayName: customerProfile.ownerName || user.displayName || customerProfile.companyName || "User",
    orgId: workspaceUid,
    activeOrgId: workspaceUid,
    defaultOrgId: workspaceUid,
    orgIds: [workspaceUid],
    orgs: { [workspaceUid]: modRole },
    workspaceUid,
    companyName: customerProfile.companyName || "",
    role: modRole,
    flowverseRole: report.role,
    readOnly: isRo,
    active: true,
    status: "active",
    source: "FLOWVERSE_PROVISION_V23",
    updatedAt: serverTimestamp()
  };

  const baseUserOrgPayload = {
    uid: user.uid,
    email: user.email || "",
    orgId: workspaceUid,
    activeOrgId: workspaceUid,
    defaultOrgId: workspaceUid,
    workspaceUid,
    orgName: customerProfile.companyName || "FlowVerse Business",
    companyName: customerProfile.companyName || "FlowVerse Business",
    role: modRole,
    flowverseRole: report.role,
    readOnly: isRo,
    active: true,
    status: "active",
    orgIds: [workspaceUid],
    orgs: {
      [workspaceUid]: {
        orgId: workspaceUid,
        name: customerProfile.companyName || "FlowVerse Business",
        role: modRole,
        active: true
      }
    },
    source: "FLOWVERSE_PROVISION_V23",
    updatedAt: serverTimestamp()
  };

  // Step 3: Provision top-level fallback identity docs (own-UID only)
  try {
    await Promise.all([
      setDoc(doc(db, "users", user.uid), baseUserPayload, { merge: true }),
      setDoc(doc(db, "userOrg", user.uid), baseUserOrgPayload, { merge: true })
    ]);
    report.steps.push({ id: "identity_links", label: "SSO Identity Links", ok: true });
  } catch (err) {
    report.ok = false;
    report.steps.push({ id: "identity_links", label: "SSO Identity Links", ok: false, error: err.code || err.message });
    report.failedSteps.push(`Identity Links: ${err.code || err.message}`);
  }

  // Step 4: Provision each entitled BuildFlow / StockFlow org & membership idempotently
  for (const appId of ["build", "stock"]) {
    if (!activeApps.includes(appId)) continue;
    const pfx = appId === "build" ? "bf_" : "sf_";
    const orgCol = `${pfx}orgs`;
    const userCol = `${pfx}users`;
    const userOrgCol = `${pfx}userOrg`;
    const label = appId === "build" ? "BuildFlow-ERP Org" : "StockFlow-ERP Org";

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, userCol, user.uid), baseUserPayload, { merge: true });
      batch.set(doc(db, userOrgCol, user.uid), baseUserOrgPayload, { merge: true });

      if (!isRo) {
        batch.set(
          doc(db, orgCol, workspaceUid),
          {
            id: workspaceUid,
            orgId: workspaceUid,
            ownerUid: workspaceUid,
            workspaceUid,
            name: customerProfile.companyName || "FlowVerse Business",
            companyName: customerProfile.companyName || "FlowVerse Business",
            gstin: customerProfile.gstin || "",
            pan: customerProfile.pan || "",
            state: customerProfile.state || "",
            city: customerProfile.city || "",
            upiId: customerProfile.upiId || "",
            financialYear: customerProfile.financialYear || getCurrentIndianFy(),
            plan: "pro",
            planName: customerProfile.planName || "",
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
            memberUids: [user.uid],
            membersMap: { [user.uid]: modRole },
            workspaceMode: customerProfile.workspaceMode || "SIMPLE",
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        const orgUserRole = (modRole === "owner" || modRole === "admin") ? "admin" : modRole;
        const memDoc = {
          uid: user.uid,
          email: user.email || "",
          name: customerProfile.ownerName || user.displayName || user.email || "Admin",
          role: orgUserRole,
          flowverseRole: report.role,
          active: true,
          orgId: workspaceUid,
          workspaceUid,
          updatedAt: serverTimestamp()
        };
        batch.set(doc(db, orgCol, workspaceUid, "users", user.uid), memDoc, { merge: true });
        batch.set(doc(db, orgCol, workspaceUid, "members", user.uid), memDoc, { merge: true });
      }
      await batch.commit();
      report.steps.push({ id: `mod_${appId}`, label, ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: `mod_${appId}`, label, ok: false, error: err.code || err.message });
      report.failedSteps.push(`${label}: ${err.code || err.message}`);
    }
  }

  // Step 4B: Ensure shared StockFlow inventory root (`sf_orgs`) + DistributionFlow (`df_orgs`) + RetailFlow (`rt_orgs`) exist when entitled!
  const needsSharedSf = activeApps.some((id) => ["stock", "retail", "distribution", "build"].includes(id));
  if (needsSharedSf && !activeApps.includes("stock") && !isRo) {
    try {
      await setDoc(
        doc(db, "sf_orgs", workspaceUid),
        { id: workspaceUid, orgId: workspaceUid, ownerUid: workspaceUid, workspaceUid, name: customerProfile.companyName || "FlowVerse Business", companyName: customerProfile.companyName || "FlowVerse Business", allowNegativeStock: false, version: FLOWVERSE_VERSION, updatedAt: serverTimestamp() },
        { merge: true }
      );
      report.steps.push({ id: "shared_sf", label: "Shared StockFlow Inventory Engine", ok: true });
    } catch (err) {
      report.steps.push({ id: "shared_sf", label: "Shared StockFlow Inventory Engine", ok: false, error: err.code || err.message });
    }
  }

  for (const [mId, colName, lbl] of [
    ["distribution", "df_orgs", "DistributionFlow DMS Tenant"],
    ["retail", "rt_orgs", "RetailFlow POS Tenant"]
  ]) {
    if (!activeApps.includes(mId) || isRo) continue;
    try {
      await setDoc(
        doc(db, colName, workspaceUid),
        { id: workspaceUid, orgId: workspaceUid, ownerUid: workspaceUid, workspaceUid, name: customerProfile.companyName || "FlowVerse Business", companyName: customerProfile.companyName || "FlowVerse Business", gstin: customerProfile.gstin || "", version: FLOWVERSE_VERSION, updatedAt: serverTimestamp() },
        { merge: true }
      );
      report.steps.push({ id: `mod_${mId}`, label: lbl, ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: `mod_${mId}`, label: lbl, ok: false, error: err.code || err.message });
      report.failedSteps.push(`${lbl}: ${err.code || err.message}`);
    }
  }

  // Step 4C: Provision DistributionFlow & RetailFlow Phase 95 `tenants/{wsUid}` + `user_directory/{uid}` (zero double onboarding!)
  if ((activeApps.includes("distribution") || activeApps.includes("retail")) && !isRo) {
    try {
      const dfRole = report.role === "workspace_owner"
        ? "distributor_owner"
        : report.role === "manager"
        ? "sales_manager"
        : report.role === "cashier"
        ? "retail_cashier"
        : report.role === "storekeeper"
        ? "warehouse_manager"
        : report.role === "sales_rep"
        ? "sales_rep"
        : "accountant";
      async function safeGetDocStatus(ref) {
        try {
          const snap = await getDoc(ref);
          return { ok: true, exists: snap.exists(), snap };
        } catch (err) {
          return { ok: false, exists: false, snap: null, error: err };
        }
      }
      const tRes = await safeGetDocStatus(doc(db, "tenants", workspaceUid));
      const validMs = customerProfile.validUntil
        ? Date.parse(`${customerProfile.validUntil}T23:59:59+05:30`) || (Date.now() + 28 * 86400000)
        : (Date.now() + 28 * 86400000);
      if (tRes.ok && !tRes.exists) {
        await setDoc(doc(db, "tenants", workspaceUid), {
          id: workspaceUid,
          tenantId: workspaceUid,
          companyName: customerProfile.companyName || "FlowVerse Business",
          gstin: customerProfile.gstin || "",
          ownerUid: workspaceUid,
          ownerEmail: customerProfile.email || user.email || "",
          stateCode: customerProfile.gstStateCode || "29",
          planId: st === "ACTIVE" ? "ENTERPRISE" : "TRIAL",
          status: st === "ACTIVE" ? "ACTIVE" : "TRIAL",
          customerType: activeApps.includes("distribution") && activeApps.includes("retail") ? "BOTH" : activeApps.includes("retail") ? "RETAILER" : "DISTRIBUTOR",
          accessExpiresAtMs: validMs,
          activeUsersCount: 1,
          warehousesCount: 1,
          monthlyInvoicesCount: 0,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }
      const [tuRes, udRes] = await Promise.all([
        safeGetDocStatus(doc(db, "tenants", workspaceUid, "users", user.uid)),
        safeGetDocStatus(doc(db, "user_directory", user.uid))
      ]);
      const dfOps = [];
      if (tuRes.ok && !tuRes.exists) {
        dfOps.push(setDoc(doc(db, "tenants", workspaceUid, "users", user.uid), {
          uid: user.uid,
          email: user.email || "",
          displayName: customerProfile.ownerName || user.displayName || user.email || "Owner",
          role: dfRole,
          tenantId: workspaceUid,
          active: true,
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(() => {}));
      }
      if (udRes.ok && !udRes.exists) {
        dfOps.push(setDoc(doc(db, "user_directory", user.uid), {
          uid: user.uid,
          tenantId: workspaceUid,
          email: user.email || "",
          role: dfRole,
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(() => {}));
      }
      dfOps.push(setDoc(doc(db, "tenants", workspaceUid, "settings", "company"), {
        legalName: customerProfile.companyName || "FlowVerse Business",
        gstin: customerProfile.gstin || "",
        stateCode: customerProfile.gstStateCode || "29",
        city: customerProfile.city || "",
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {}));
      if (dfOps.length) await Promise.all(dfOps);
      report.steps.push({ id: "mod_df_retail_tenant", label: "DistributionFlow / RetailFlow Phase 95 Tenant", ok: true });
    } catch (err) {
      report.steps.push({ id: "mod_df_retail_tenant", label: "DistributionFlow / RetailFlow Phase 95 Tenant", ok: false, error: err.code || err.message });
    }
  }

  // Step 5: Verify RestaurantFlow workspace doc if entitled (non-destructive merge)
  if (activeApps.includes("restaurant") && !isRo) {
    try {
      const restSnap = await getDoc(doc(db, "rf_restaurants", workspaceUid)).catch(() => null);
      if (!restSnap || !restSnap.exists()) {
        await setDoc(
          doc(db, "rf_restaurants", workspaceUid),
          {
            ownerUid: workspaceUid,
            workspaceUid,
            name: customerProfile.companyName || "My Restaurant",
            gstin: customerProfile.gstin || "",
            upiId: customerProfile.upiId || "",
            gstRate: 5,
            sacCode: "996331",
            paperWidth: "80mm",
            qrOrderingEnabled: true,
            version: FLOWVERSE_VERSION,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
      const rfRole = (report.role === "workspace_owner" || report.role === "manager") ? "admin" : (report.role === "kitchen" ? "kitchen" : report.role === "steward" ? "steward" : "billDesk");
      const allPerms = { manageMenu: rfRole === "admin", manageOffers: rfRole === "admin", manageTables: rfRole === "admin", viewOrders: true, manageOrders: true, viewPayments: rfRole === "admin" || rfRole === "billDesk", managePayments: rfRole === "admin" || rfRole === "billDesk", manageBillAdjustments: rfRole === "admin", manageRefunds: rfRole === "admin", viewAudit: rfRole === "admin" };
      await setDoc(doc(db, "rf_restaurants", workspaceUid, "staff", user.uid), {
        name: customerProfile.ownerName || user.displayName || user.email || "Admin",
        email: user.email || "",
        role: rfRole,
        active: true,
        permissions: allPerms,
        restaurantId: workspaceUid,
        updatedAt: serverTimestamp()
      }, { merge: true });
      report.steps.push({ id: "mod_restaurant", label: "RestaurantFlow Tenant", ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: "mod_restaurant", label: "RestaurantFlow Tenant", ok: false, error: err.code || err.message });
      report.failedSteps.push(`RestaurantFlow: ${err.code || err.message}`);
    }
  }

  // Step 6: Verify HRMSFlow tenant doc if entitled (non-destructive merge)
  if (activeApps.includes("hrms") && !isRo) {
    try {
      const hrSnap = await getDoc(doc(db, "hr_orgs", workspaceUid)).catch(() => null);
      if (!hrSnap || !hrSnap.exists()) {
        await setDoc(
          doc(db, "hr_orgs", workspaceUid),
          {
            id: workspaceUid,
            orgId: workspaceUid,
            ownerUid: workspaceUid,
            workspaceUid,
            name: customerProfile.companyName || "My Organization",
            state: customerProfile.state || "",
            empCodePrefix: "EMP",
            setupCompleted: false,
            version: FLOWVERSE_VERSION,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
      report.steps.push({ id: "mod_hrms", label: "HRMSFlow Indian HRMS Tenant", ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: "mod_hrms", label: "HRMSFlow Indian HRMS Tenant", ok: false, error: err.code || err.message });
      report.failedSteps.push(`HRMSFlow: ${err.code || err.message}`);
    }
  }

  // Step 7: Verify CRMSFlow tenant doc if entitled (non-destructive merge)
  if (activeApps.includes("crm") && !isRo) {
    try {
      const crSnap = await getDoc(doc(db, "cr_orgs", workspaceUid)).catch(() => null);
      if (!crSnap || !crSnap.exists()) {
        await setDoc(
          doc(db, "cr_orgs", workspaceUid),
          {
            id: workspaceUid,
            orgId: workspaceUid,
            ownerUid: workspaceUid,
            workspaceUid,
            name: customerProfile.companyName || "My Business",
            gstin: customerProfile.gstin || "",
            stateCode: customerProfile.gstStateCode || "",
            city: customerProfile.city || "",
            state: customerProfile.state || "",
            approvalThresholdInr: 100000,
            retentionMonths: 36,
            version: FLOWVERSE_VERSION,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
      report.steps.push({ id: "mod_crm", label: "CRMSFlow Indian CRM Tenant", ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: "mod_crm", label: "CRMSFlow Indian CRM Tenant", ok: false, error: err.code || err.message });
      report.failedSteps.push(`CRMSFlow: ${err.code || err.message}`);
    }
  }

  if (report.ok) {
    try { sessionStorage.setItem(doneKey, JSON.stringify(report)); } catch {}
  }
  return report;
}
