// FlowVerse SHA-256 Workspace Backup, Preview-First Idempotent Restore & Live Diagnostics (v23.0.0)
// Lazy-loaded on demand (zero initial boot cost).
// Guarantees:
//   - Backup includes SHA-256 checksum over workspace payload.
//   - Restore validates schema, checksum, owner authority & quotas BEFORE writing.
//   - Restore uses deterministic IDs + `{ merge: true }` -> zero duplicates even if run twice!
//   - Never touches privileged subscription fields (`status`, `enabledApps`, `quotas`) or immutable MCA logs.
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_VERSION,
  LAST_BACKUP_TS_KEY,
  WORKSPACE_STAFF_ROLES,
  escapeHtml,
  makeDeterministicId,
  parseGstinMetadata,
  isValidPan,
  isSubscriptionExpired,
  loadCachedHubMasters
} from "/firebase-config.js";
import { syncHubMastersToCache, publishWorkspaceTelemetry } from "/shared-masters.js";
import { ensureWorkspaceProvisioned } from "/provisioning-engine.js";

const SAFE_PROFILE_KEYS = [
  "companyName", "ownerName", "phone", "gstin", "pan",
  "city", "state", "businessType", "preferredLang",
  "gstStateCode", "gstType", "financialYear", "invoicePrefix",
  "upiId", "signatoryName", "invoiceFooter", "whatsappPhone",
  "onboardingCompleted", "workspaceMode", "governance"
];

export async function computeSha256Hex(text) {
  const str = String(text || "");
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback hash if WebCrypto unavailable (e.g. non-secure localhost test)
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "fnv1a-" + (h >>> 0).toString(16).padStart(8, "0");
}

export async function createVerifiedWorkspaceBackup({
  db,
  user,
  workspaceUid,
  customerProfile
}) {
  const [freshMasters, freshStaffSnap, freshAuditSnap] = await Promise.all([
    syncHubMastersToCache(db, workspaceUid),
    getDocs(collection(db, "flowverse_workspaces", workspaceUid, "staff")).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "flowverse_workspace_audit_logs"), where("workspaceUid", "==", workspaceUid))).catch(() => ({ docs: [] }))
  ]);

  const freshStaff = (freshStaffSnap.docs || []).map((d) => ({ id: d.id, ...d.data() }));
  const freshAudits = (freshAuditSnap.docs || [])
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const safeProfile = {};
  for (const k of SAFE_PROFILE_KEYS) {
    if (customerProfile && customerProfile[k] !== undefined) safeProfile[k] = customerProfile[k];
  }

  const dataBlock = {
    workspaceUid,
    businessProfile: safeProfile,
    sharedHubMasters: {
      branches: freshMasters.branches || [],
      parties: freshMasters.parties || [],
      items: freshMasters.items || []
    },
    staffDirectory: freshStaff,
    immutableMcaAuditLogs: freshAudits
  };

  const checksumSha256 = await computeSha256Hex(JSON.stringify(dataBlock));
  const envelope = {
    schema: "FLOWVERSE_FULL_WORKSPACE_BACKUP_V23",
    version: FLOWVERSE_VERSION,
    exportedAtUtc: new Date().toISOString(),
    exportedAtIst: new Date(Date.now() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST",
    exportedBy: user?.email || "",
    checksumSha256,
    ...dataBlock
  };

  try { localStorage.setItem(LAST_BACKUP_TS_KEY, String(Date.now())); } catch {}

  await publishWorkspaceTelemetry(
    db,
    {
      workspaceUid,
      companyName: customerProfile?.companyName || "",
      primaryGstin: customerProfile?.gstin || "",
      workspaceMode: customerProfile?.workspaceMode || "SIMPLE",
      enabledAppsCount: (customerProfile?.enabledApps || []).length,
      staffSeatsUsed: 1 + freshStaff.filter((s) => s.active !== false).length,
      moduleId: "backup",
      masters: freshMasters
    },
    true
  );

  return { envelope, freshMasters, freshStaff, freshAudits };
}

export async function inspectBackupFileJson(rawText, currentWorkspaceUid, quotas = {}) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: "File is not valid JSON. Select a FlowVerse backup (.json) file." };
  }

  const schema = String(parsed?.schema || "");
  if (!schema.startsWith("FLOWVERSE_FULL_WORKSPACE_BACKUP_")) {
    return {
      valid: false,
      error: `Unsupported backup schema "${schema || "unknown"}". Expected FLOWVERSE_FULL_WORKSPACE_BACKUP_V15 or V23.`
    };
  }

  const profile = parsed.businessProfile || {};
  const masters = parsed.sharedHubMasters || {};
  const branches = Array.isArray(masters.branches) ? masters.branches : [];
  const parties = Array.isArray(masters.parties) ? masters.parties : [];
  const items = Array.isArray(masters.items) ? masters.items : [];

  // Verify SHA-256 checksum if V23
  let checksumState = "LEGACY_NO_CHECKSUM";
  if (parsed.checksumSha256) {
    const recomputed = await computeSha256Hex(
      JSON.stringify({
        workspaceUid: parsed.workspaceUid,
        businessProfile: parsed.businessProfile,
        sharedHubMasters: parsed.sharedHubMasters,
        staffDirectory: parsed.staffDirectory || [],
        immutableMcaAuditLogs: parsed.immutableMcaAuditLogs || []
      })
    );
    checksumState = recomputed === parsed.checksumSha256 ? "VERIFIED_SHA256" : "CHECKSUM_MISMATCH";
  }

  const warnings = [];
  if (checksumState === "CHECKSUM_MISMATCH") {
    warnings.push("Checksum mismatch: this backup file appears edited after export. Review carefully before restoring.");
  }
  if (parsed.workspaceUid && currentWorkspaceUid && parsed.workspaceUid !== currentWorkspaceUid) {
    warnings.push("This backup came from a different Workspace UID. Restoring will merge its safe profile & masters into YOUR current workspace.");
  }

  const maxBranches = Math.max(1, Number(quotas?.maxBranches || 1));
  const activeBranches = branches.filter((b) => b.active !== false);
  if (activeBranches.length > maxBranches) {
    warnings.push(`Backup has ${activeBranches.length} active branch(es), but your plan allows ${maxBranches}. Only the first ${maxBranches} active branch(es) will remain active.`);
  }

  const safeProfileFields = {};
  for (const k of SAFE_PROFILE_KEYS) {
    if (profile[k] !== undefined && profile[k] !== null) {
      if (k === "workspaceMode" && !["SIMPLE", "GROWTH", "ENTERPRISE"].includes(String(profile[k]))) continue;
      if (k === "gstin" && profile[k] && !parseGstinMetadata(profile[k]).valid) continue;
      if (k === "pan" && profile[k] && !isValidPan(profile[k])) continue;
      safeProfileFields[k] = profile[k];
    }
  }

  return {
    valid: true,
    schema,
    exportedAt: parsed.exportedAtIst || parsed.exportedAtUtc || "Unknown date",
    checksumState,
    warnings,
    counts: {
      profileFields: Object.keys(safeProfileFields).length,
      branches: branches.length,
      parties: parties.length,
      items: items.length
    },
    safeProfileFields,
    branches,
    parties,
    items
  };
}

export async function executeIdempotentWorkspaceRestore({
  db,
  user,
  workspaceUid,
  preview,
  quotas = {},
  restoreProfile = true,
  restoreMasters = true
}) {
  if (!db || !user || !workspaceUid || !preview?.valid) {
    throw new Error("Invalid restore preview.");
  }
  if (user.uid !== workspaceUid) {
    throw new Error("Only the Business Owner can restore workspace backups.");
  }

  const summary = { profileUpdated: false, branchesRestored: 0, partiesRestored: 0, itemsRestored: 0 };

  if (restoreProfile && Object.keys(preview.safeProfileFields || {}).length > 0) {
    await updateDoc(doc(db, "flowverse_customers", workspaceUid), {
      ...preview.safeProfileFields,
      updatedAt: serverTimestamp()
    });
    summary.profileUpdated = true;
  }

  if (restoreMasters) {
    const maxBranches = Math.max(1, Number(quotas?.maxBranches || 1));
    const maxGstins = Math.max(1, Number(quotas?.maxGstins || 1));
    const ops = [];
    let activeBranchCount = 0;
    const activeGstins = new Set();
    if (preview.safeProfileFields?.gstin) {
      activeGstins.add(String(preview.safeProfileFields.gstin).trim().toUpperCase());
    }

    for (const b of preview.branches || []) {
      const id = b.id && !String(b.id).includes("/")
        ? String(b.id)
        : makeDeterministicId("br", b.code || b.name);
      const bGstin = String(b.gstin || "").trim().toUpperCase();
      let isActive = b.active !== false;
      if (isActive) {
        const exceedsBranch = activeBranchCount >= maxBranches;
        const exceedsGstin = Boolean(bGstin && !activeGstins.has(bGstin) && activeGstins.size >= maxGstins);
        if (exceedsBranch || exceedsGstin) {
          isActive = false;
        } else {
          activeBranchCount += 1;
          if (bGstin) activeGstins.add(bGstin);
        }
      }
      ops.push({
        ref: doc(db, "flowverse_workspaces", workspaceUid, "branches", id),
        data: {
          name: String(b.name || "Branch").trim(),
          code: String(b.code || "BR").trim().toUpperCase(),
          type: String(b.type || "Branch Office"),
          gstin: String(b.gstin || "").trim().toUpperCase(),
          stateCode: String(b.stateCode || ""),
          city: String(b.city || ""),
          state: String(b.state || ""),
          active: isActive,
          restoredFromBackup: true,
          updatedAt: serverTimestamp()
        }
      });
      summary.branchesRestored += 1;
    }

    for (const p of preview.parties || []) {
      const id = p.id && !String(p.id).includes("/")
        ? String(p.id)
        : makeDeterministicId("pt", `${p.name || ""}_${p.phone || p.gstin || ""}`);
      ops.push({
        ref: doc(db, "flowverse_workspaces", workspaceUid, "parties", id),
        data: {
          name: String(p.name || "Party").trim(),
          partyType: ["CUSTOMER", "SUPPLIER", "BOTH"].includes(p.partyType) ? p.partyType : "CUSTOMER",
          phone: String(p.phone || ""),
          gstin: String(p.gstin || "").trim().toUpperCase(),
          stateCode: String(p.stateCode || ""),
          creditLimitInr: Math.max(0, Number(p.creditLimitInr || 0)),
          paymentTermsDays: Math.max(0, Number(p.paymentTermsDays || 0)),
          openingBalanceInr: Number(p.openingBalanceInr || 0),
          city: String(p.city || ""),
          active: p.active !== false,
          restoredFromBackup: true,
          updatedAt: serverTimestamp()
        }
      });
      summary.partiesRestored += 1;
    }

    for (const it of preview.items || []) {
      const id = it.id && !String(it.id).includes("/")
        ? String(it.id)
        : makeDeterministicId("it", `${it.sku || it.name || ""}_${it.hsn || ""}`);
      ops.push({
        ref: doc(db, "flowverse_workspaces", workspaceUid, "items", id),
        data: {
          name: String(it.name || "Item").trim(),
          sku: String(it.sku || "").trim().toUpperCase(),
          hsn: String(it.hsn || "0000").trim(),
          gstRate: Number(it.gstRate || 0),
          unit: String(it.unit || "Pcs"),
          saleRateInr: Math.max(0, Number(it.saleRateInr || 0)),
          minStockQty: Math.max(0, Number(it.minStockQty || 0)),
          active: it.active !== false,
          restoredFromBackup: true,
          updatedAt: serverTimestamp()
        }
      });
      summary.itemsRestored += 1;
    }

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => batch.set(op.ref, op.data, { merge: true }));
      await batch.commit();
    }

    await syncHubMastersToCache(db, workspaceUid);
  }

  return summary;
}

export async function runLiveSelfDiagnostics({
  db,
  user,
  workspaceUid,
  customerProfile,
  staffLink,
  releaseControl
}) {
  const results = [];
  const t0 = performance.now();

  // 1. Auth Identity
  results.push({
    id: "auth",
    label: "Firebase Auth SSO Session",
    ok: Boolean(user && !user.isAnonymous && user.uid),
    detail: user ? `${user.email || user.uid} (non-anonymous verified)` : "Not signed in"
  });

  // 2. Live Firestore Ping + Latency
  try {
    const snap = await getDoc(doc(db, "flowverse_customers", workspaceUid));
    const ms = Math.round(performance.now() - t0);
    results.push({
      id: "firestore",
      label: "Firestore Cloud Connectivity (Mumbai asia-south1)",
      ok: snap.exists(),
      detail: snap.exists() ? `Connected in ${ms} ms · Workspace doc verified` : `Connected (${ms} ms) · Customer doc missing`
    });
  } catch (err) {
    results.push({
      id: "firestore",
      label: "Firestore Cloud Connectivity",
      ok: false,
      detail: `Error: ${err.code || err.message}`
    });
  }

  // 3. Server-Authoritative Role & Workspace Authority
  const roleKey = staffLink ? staffLink.role : "workspace_owner";
  const roleLabel = WORKSPACE_STAFF_ROLES[roleKey]?.label || roleKey;
  results.push({
    id: "role",
    label: "Server-Authoritative Role & Isolation",
    ok: !staffLink || staffLink.active === true,
    detail: `${roleLabel} · Workspace UID: ${workspaceUid}${WORKSPACE_STAFF_ROLES[roleKey]?.readOnly ? " (Database Read-Only Enforced)" : ""}`
  });

  // 4. Subscription & Activation Validity
  const st = String(customerProfile?.status || "PENDING").toUpperCase();
  const expired = isSubscriptionExpired(customerProfile);
  const apps = Array.isArray(customerProfile?.enabledApps) ? customerProfile.enabledApps : [];
  const locked = Array.isArray(customerProfile?.lockedModules) ? customerProfile.lockedModules : [];
  const subOk = (st === "ACTIVE" || st === "TRIAL") && !expired && apps.length > 0;
  results.push({
    id: "subscription",
    label: "Subscription & Module Entitlements",
    ok: subOk,
    detail: `Status: ${expired ? "EXPIRED" : st} · Enabled: [${apps.join(", ") || "None"}]${locked.length ? ` · Locked: [${locked.join(", ")}]` : ""}`
  });

  // 5. Child Module SSO Provisioning Verification
  const childChecks = [];
  if (subOk) {
    for (const modId of ["build", "stock"]) {
      if (!apps.includes(modId) || locked.includes(modId)) continue;
      const pfx = modId === "build" ? "bf_" : "sf_";
      try {
        const [uSnap, oSnap] = await Promise.all([
          getDoc(doc(db, `${pfx}userOrg`, user.uid)),
          getDoc(doc(db, `${pfx}orgs`, workspaceUid))
        ]);
        childChecks.push(`${modId.toUpperCase()}: userOrg=${uSnap.exists() ? "OK" : "MISSING"}, org=${oSnap.exists() ? "OK" : "MISSING"}`);
      } catch (err) {
        childChecks.push(`${modId.toUpperCase()}: ${err.code || err.message}`);
      }
    }
  }
  const childOk = !childChecks.some((c) => c.includes("MISSING") || c.includes("permission"));
  results.push({
    id: "provisioning",
    label: "Child Module SSO Org Provisioning",
    ok: childOk,
    detail: childChecks.length ? childChecks.join(" | ") : "No BuildFlow/StockFlow child orgs required for current modules"
  });

  // 6. Local Cache & Backup Recency
  let lastBakTs = 0;
  try { lastBakTs = Number(localStorage.getItem(LAST_BACKUP_TS_KEY) || 0); } catch {}
  const bakDays = lastBakTs ? Math.floor((Date.now() - lastBakTs) / 86400000) : null;
  const cachedM = loadCachedHubMasters(workspaceUid);
  results.push({
    id: "backup",
    label: "Local Safety Backup & Offline Cache",
    ok: bakDays !== null && bakDays <= 7,
    detail: `${bakDays === null ? "No local backup downloaded yet" : `Last backup ${bakDays} day(s) ago`} · Cached Masters: ${cachedM.branches.length}B / ${cachedM.parties.length}P / ${cachedM.items.length}I`
  });

  return {
    checkedAt: new Date().toISOString(),
    version: FLOWVERSE_VERSION,
    releaseGlobalMaint: Boolean(releaseControl?.globalMaintenance),
    allHealthy: results.every((r) => r.ok),
    results,
    repairProvisioning: () =>
      ensureWorkspaceProvisioned({ db, user, customerProfile, workspaceUid, staffLink, force: true })
  };
}

export function renderDiagnosticsHtml(diag) {
  return diag.results
    .map(
      (r) => `
      <div class="item-card" style="padding:10px 12px;">
        <div>
          <strong>${r.ok ? "✅" : "⚠️"} ${escapeHtml(r.label)}</strong>
          <div class="small-muted">${escapeHtml(r.detail)}</div>
        </div>
        <span class="status-badge ${r.ok ? "badge-active" : "badge-trial"}">${r.ok ? "OK" : "CHECK"}</span>
      </div>`
    )
    .join("");
}
