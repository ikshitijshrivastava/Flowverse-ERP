// FlowVerse Idempotent Workspace Provisioning, Recovery & Entitlement Validator (v23.0.0)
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

/**
 * Pure, deterministic module access validator (shared between UI cards, Launch clicks & QA tests).
 * Checks: account status, expiry (validUntil + trialExpiresAt), enabledApps, lockedModules,
 * staff role/allowedApps, and global/per-module maintenance & pilot release channel gates.
 */
export function evaluateModuleAccess({
  appId,
  customerProfile,
  staffLink = null,
  releaseControl = {},
  isAdmin = false
}) {
  const mod = FLOWVERSE_APPS.find((a) => a.id === appId);
  if (!mod) return { allowed: false, code: "UNKNOWN_MODULE", reason: "Unknown module requested." };

  const moduleStates = releaseControl?.moduleStates || {};
  const modState = String(moduleStates[appId] || "LIVE").toUpperCase();
  const isMaint = releaseControl?.globalMaintenance === true || modState === "MAINTENANCE";

  if (isAdmin) {
    return {
      allowed: true,
      code: isMaint ? "ADMIN_MAINTENANCE_BYPASS" : "ADMIN_ALLOWED",
      reason: isMaint ? "Admin bypass active during maintenance." : "Super Admin full access."
    };
  }

  if (isMaint) {
    return {
      allowed: false,
      code: "MAINTENANCE",
      reason: releaseControl?.maintenanceMessage || `${mod.name} is temporarily paused for scheduled maintenance.`
    };
  }

  if (staffLink && staffLink.active !== true) {
    return {
      allowed: false,
      code: "STAFF_REVOKED",
      reason: "Your team access has been paused by your Business Owner."
    };
  }

  const cust = customerProfile || {};
  const status = String(cust.status || "PENDING").toUpperCase();
  if (status === "SUSPENDED") {
    return {
      allowed: false,
      code: "SUSPENDED",
      reason: cust.suspendedReason
        ? `Workspace suspended: ${cust.suspendedReason}`
        : "Your workspace subscription is currently suspended."
    };
  }

  if (status !== "ACTIVE" && status !== "TRIAL") {
    return {
      allowed: false,
      code: "NOT_ACTIVATED",
      reason: `Workspace status is ${status}. Activate a 14-day guided trial or commercial plan first.`
    };
  }

  if (isSubscriptionExpired(cust)) {
    return {
      allowed: false,
      code: "EXPIRED",
      reason: `Subscription expired${cust.validUntil ? ` on ${cust.validUntil}` : ""}. Request renewal under Plans & Upgrades.`
    };
  }

  const releaseChannel = String(cust.releaseChannel || "STABLE").toUpperCase();
  if (modState === "PILOT_ONLY" && releaseChannel !== "PILOT") {
    return {
      allowed: false,
      code: "PILOT_ONLY",
      reason: `${mod.name} is currently limited to Pilot workspaces.`
    };
  }

  const enabledApps = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
  const lockedModules = Array.isArray(cust.lockedModules) ? cust.lockedModules : [];
  if (lockedModules.includes(appId)) {
    return {
      allowed: false,
      code: "MODULE_LOCKED",
      reason: `${mod.name} is temporarily locked for your workspace by your vendor.`
    };
  }

  if (!enabledApps.includes(appId)) {
    return {
      allowed: false,
      code: "NOT_IN_PLAN",
      reason: `${mod.name} is not included in your active plan. Request an add-on under Plans & Upgrades.`
    };
  }

  if (staffLink) {
    const staffApps = Array.isArray(staffLink.allowedApps) ? staffLink.allowedApps : [];
    if (!staffApps.includes(appId)) {
      return {
        allowed: false,
        code: "STAFF_NOT_ASSIGNED",
        reason: `Your Business Owner has not assigned ${mod.name} to your staff role.`
      };
    }
  }

  return { allowed: true, code: "AUTHORIZED", reason: "Verified against active subscription & workspace permissions." };
}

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
  const modRole = report.moduleRole;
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
            subscriptionStatus: "active",
            memberUids: [user.uid],
            membersMap: { [user.uid]: modRole },
            workspaceMode: customerProfile.workspaceMode || "SIMPLE",
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        const memDoc = {
          uid: user.uid,
          email: user.email || "",
          role: modRole,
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
      report.steps.push({ id: "mod_restaurant", label: "RestaurantFlow Tenant", ok: true });
    } catch (err) {
      report.ok = false;
      report.steps.push({ id: "mod_restaurant", label: "RestaurantFlow Tenant", ok: false, error: err.code || err.message });
      report.failedSteps.push(`RestaurantFlow: ${err.code || err.message}`);
    }
  }

  if (report.ok) {
    try { sessionStorage.setItem(doneKey, JSON.stringify(report)); } catch {}
  }
  return report;
}
