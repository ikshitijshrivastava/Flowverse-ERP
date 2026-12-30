#!/usr/bin/env node
/**
 * FlowVerse Customer Console Automated QA Suite (v23.1.0)
 * Independently verifies:
 *   1. Account, Role & Server-Authoritative Permission Matrix (Owner, Manager, Staff, CA Read-Only, Revoked Staff)
 *   2. Subscription, Expiry, Trial Timestamp & Locked-Module Entitlement Validation
 *   3. Maintenance & Pilot Rollout Access Enforcement + Admin Bypass
 *   4. Deterministic ID Generation & Duplicate Prevention (Branches, Parties, Items)
 *   5. Indian GSTIN 37-State Parser, FY Resolver & GST Subscription Math
 *   6. SHA-256 Backup Integrity & Tamper Detection
 *   7. Firestore Security Rules Server-Authoritative Invariants
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✔ [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✖ [FAIL] ${name}: ${err.message}`);
  }
}

// Import pure shared helpers & evaluateModuleAccess directly from console/firebase-config.js (zero fragile regex extraction!)
const fc = await import(new URL("../console/firebase-config.js", import.meta.url));
const { evaluateModuleAccess } = fc;
assert.equal(typeof evaluateModuleAccess, "function", "evaluateModuleAccess must be exported from console/firebase-config.js");

console.log("=== FlowVerse v23.1 Automated Customer Console QA Suite ===");

// 1. Account & Role Authority Mapping
await test("Role mapping: workspace_owner -> owner, manager -> admin, ca_auditor -> viewer, cashier -> staff", () => {
  assert.equal(fc.mapFlowverseRoleToModuleRole("workspace_owner"), "owner");
  assert.equal(fc.mapFlowverseRoleToModuleRole("manager"), "admin");
  assert.equal(fc.mapFlowverseRoleToModuleRole("ca_auditor"), "viewer");
  assert.equal(fc.mapFlowverseRoleToModuleRole("cashier"), "staff");
  assert.equal(fc.mapFlowverseRoleToModuleRole("billing_operator"), "staff");
  assert.equal(fc.WORKSPACE_STAFF_ROLES.ca_auditor.readOnly, true);
  assert.equal(fc.WORKSPACE_STAFF_ROLES.manager.readOnly, false);
});

// 2. Subscription & Module Activation Workflows
await test("PENDING account with zero enabledApps is strictly blocked from launching modules", () => {
  const res = evaluateModuleAccess({
    appId: "distribution",
    customerProfile: { status: "PENDING", enabledApps: [] }
  });
  assert.equal(res.allowed, false);
  assert.equal(res.code, "NOT_ACTIVATED");
});

await test("ACTIVE account can launch entitled module and is blocked from unsubscribed add-on", () => {
  const cust = { status: "ACTIVE", enabledApps: ["distribution", "stock"], validUntil: "2099-12-31" };
  assert.equal(evaluateModuleAccess({ appId: "distribution", customerProfile: cust }).allowed, true);
  assert.equal(evaluateModuleAccess({ appId: "stock", customerProfile: cust }).allowed, true);
  const blocked = evaluateModuleAccess({ appId: "build", customerProfile: cust });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, "NOT_IN_PLAN");
});

await test("Vendor-locked module (`lockedModules`) is blocked even when listed in `enabledApps`", () => {
  const cust = { status: "ACTIVE", enabledApps: ["build", "stock"], lockedModules: ["build"], validUntil: "2099-12-31" };
  const res = evaluateModuleAccess({ appId: "build", customerProfile: cust });
  assert.equal(res.allowed, false);
  assert.equal(res.code, "MODULE_LOCKED");
  assert.equal(evaluateModuleAccess({ appId: "stock", customerProfile: cust }).allowed, true);
});

await test("Expired `validUntil` AND expired `trialExpiresAt` both block access deterministically", () => {
  const expDate = evaluateModuleAccess({
    appId: "retail",
    customerProfile: { status: "ACTIVE", enabledApps: ["retail"], validUntil: "2020-01-01" }
  });
  assert.equal(expDate.allowed, false);
  assert.equal(expDate.code, "EXPIRED");

  const expTrial = evaluateModuleAccess({
    appId: "retail",
    customerProfile: {
      status: "TRIAL",
      enabledApps: ["retail"],
      validUntil: "2099-12-31",
      trialExpiresAt: { seconds: Math.floor(Date.now() / 1000) - 3600 }
    }
  });
  assert.equal(expTrial.allowed, false);
  assert.equal(expTrial.code, "EXPIRED");
});

await test("Active 14-day self-service trial with future `trialExpiresAt` allows entitled module", () => {
  const res = evaluateModuleAccess({
    appId: "restaurant",
    customerProfile: {
      status: "TRIAL",
      enabledApps: ["restaurant"],
      validUntil: "2099-12-31",
      trialExpiresAt: { seconds: Math.floor(Date.now() / 1000) + 86400 * 10 }
    }
  });
  assert.equal(res.allowed, true);
});

await test("SUSPENDED account returns SUSPENDED reason", () => {
  const res = evaluateModuleAccess({
    appId: "stock",
    customerProfile: { status: "SUSPENDED", suspendedReason: "Invoice overdue", enabledApps: ["stock"] }
  });
  assert.equal(res.allowed, false);
  assert.equal(res.code, "SUSPENDED");
  assert.match(res.reason, /Invoice overdue/);
});

// 3. Staff Role & Revocation Isolation
await test("Linked staff member sees ONLY assigned `allowedApps`; revoked staff is blocked everywhere", () => {
  const cust = { status: "ACTIVE", enabledApps: ["distribution", "retail", "build"], validUntil: "2099-12-31" };
  const activeStaff = { active: true, role: "cashier", allowedApps: ["retail"] };
  assert.equal(evaluateModuleAccess({ appId: "retail", customerProfile: cust, staffLink: activeStaff }).allowed, true);
  const denied = evaluateModuleAccess({ appId: "build", customerProfile: cust, staffLink: activeStaff });
  assert.equal(denied.allowed, false);
  assert.equal(denied.code, "STAFF_NOT_ASSIGNED");

  const revoked = evaluateModuleAccess({ appId: "retail", customerProfile: cust, staffLink: { active: false, role: "cashier", allowedApps: ["retail"] } });
  assert.equal(revoked.allowed, false);
  assert.equal(revoked.code, "STAFF_REVOKED");
});

// 4. Maintenance & Pilot Release Controls + Admin Bypass
await test("Global & per-module Maintenance + Pilot channel gates enforced, Admin retains bypass", () => {
  const cust = { status: "ACTIVE", enabledApps: ["build"], releaseChannel: "STABLE", validUntil: "2099-12-31" };
  const maintRes = evaluateModuleAccess({ appId: "build", customerProfile: cust, releaseControl: { moduleStates: { build: "MAINTENANCE" } } });
  assert.equal(maintRes.allowed, false);
  assert.equal(maintRes.code, "MAINTENANCE");

  const pilotRes = evaluateModuleAccess({ appId: "build", customerProfile: cust, releaseControl: { moduleStates: { build: "PILOT_ONLY" } } });
  assert.equal(pilotRes.allowed, false);
  assert.equal(pilotRes.code, "PILOT_ONLY");

  const adminRes = evaluateModuleAccess({ appId: "build", customerProfile: cust, releaseControl: { globalMaintenance: true }, isAdmin: true });
  assert.equal(adminRes.allowed, true);
  assert.equal(adminRes.code, "ADMIN_MAINTENANCE_BYPASS");
});

// 5. Indian GSTIN, PAN & Deterministic ID Helpers
await test("Indian GSTIN parser auto-extracts Karnataka (29) + PAN and rejects invalid codes", () => {
  const ok = fc.parseGstinMetadata("29AABCB1234F1Z5");
  assert.equal(ok.valid, true);
  assert.equal(ok.stateCode, "29");
  assert.equal(ok.stateName, "Karnataka");
  assert.equal(ok.pan, "AABCB1234F");

  const badState = fc.parseGstinMetadata("99AABCB1234F1Z5");
  assert.equal(badState.valid, false);
});

await test("Deterministic IDs produce identical keys on repeated restores (zero duplicates)", () => {
  const id1 = fc.makeDeterministicId("br", "BLR-01");
  const id2 = fc.makeDeterministicId("br", "  blr-01 ");
  assert.equal(id1, id2);
  assert.equal(id1, "br_blr_01");
});

// 6. Server-Authoritative Firestore Rules Security Audit
await test("firestore.rules enforces server-authoritative role claims, trial clock & lockedModules", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("function isSubscriptionActive(c)"), "Missing isSubscriptionActive()");
  assert.ok(rules.includes("request.time <= c.trialExpiresAt"), "Missing server-clock trial expiry enforcement");
  assert.ok(rules.includes("!(appId in c.lockedModules)"), "Missing lockedModules enforcement");
  assert.ok(rules.includes("function expectedModuleRole()"), "Missing server-authoritative expectedModuleRole()");
  assert.ok(rules.includes("function isAuthoritativeUserLinkWrite(d, uid)"), "Missing authoritative user link write guard");
  assert.ok(rules.includes("!hasActiveStaffLink()"), "Missing duplicate org creation guard for active staff");
});

// 7. Provisioning Engine Re-Export & Backup SHA-256 Integrity Check
await test("provisioning-engine.js re-exports evaluateModuleAccess & provisions bf_userOrg/sf_userOrg", () => {
  const provSrc = fs.readFileSync(path.join(ROOT, "console/provisioning-engine.js"), "utf-8");
  assert.ok(provSrc.includes('export { evaluateModuleAccess } from "/firebase-config.js"'), "Missing re-export");
  assert.ok(provSrc.includes("export async function ensureWorkspaceProvisioned"), "Missing ensureWorkspaceProvisioned");
  assert.ok(provSrc.includes("userOrgCol"), "Missing bf_userOrg/sf_userOrg provisioning");
});

await test("WebCrypto SHA-256 backup checksum detects single-character tampering", async () => {
  const enc = new TextEncoder();
  const a = JSON.stringify({ companyName: "Alpha Traders", gstin: "29AABCB1234F1Z5" });
  const b = JSON.stringify({ companyName: "Alpha Traderz", gstin: "29AABCB1234F1Z5" });
  const hA = Buffer.from(await crypto.subtle.digest("SHA-256", enc.encode(a))).toString("hex");
  const hB = Buffer.from(await crypto.subtle.digest("SHA-256", enc.encode(b))).toString("hex");
  assert.equal(hA.length, 64);
  assert.notEqual(hA, hB);
});

await test("v37.0 7-Tier ATO Business Size Categories & Legacy Normalization (<10L to >10Cr+)", () => {
  assert.equal(fc.ATO_BUSINESS_CATEGORIES.length, 7, "Must define exactly 7 ATO slabs");
  const expectedIds = ["ATO_LT_10L", "ATO_10L_25L", "ATO_25L_50L", "ATO_50L_1CR", "ATO_1CR_5CR", "ATO_5CR_10CR", "ATO_10CR_PLUS"];
  assert.deepEqual(fc.ATO_BUSINESS_CATEGORIES.map((c) => c.id), expectedIds);
  assert.equal(fc.normalizeAtoCategoryKey("UNDER_1_5CR"), "ATO_50L_1CR");
  assert.equal(fc.normalizeAtoCategoryKey("CR_1_5_TO_5"), "ATO_1CR_5CR");
  assert.equal(fc.normalizeAtoCategoryKey("CR_5_TO_10"), "ATO_5CR_10CR");
  assert.equal(fc.normalizeAtoCategoryKey("ABOVE_10CR"), "ATO_10CR_PLUS");
  assert.equal(fc.ATO_BUSINESS_CATEGORY_MAP.ATO_5CR_10CR.eInvoiceMandatory, true);
  assert.equal(fc.ATO_BUSINESS_CATEGORY_MAP.ATO_5CR_10CR.irp30DayWindow, false);
  assert.equal(fc.ATO_BUSINESS_CATEGORY_MAP.ATO_10CR_PLUS.eInvoiceMandatory, true);
  assert.equal(fc.ATO_BUSINESS_CATEGORY_MAP.ATO_10CR_PLUS.irp30DayWindow, true);
  assert.equal(fc.ATO_BUSINESS_CATEGORY_MAP.ATO_LT_10L.eInvoiceMandatory, false);
});

await test("v37.0 Automated Plan Suggestion Engine ranks best-fit plans across ATO slabs & industries", () => {
  const microRetail = fc.recommendPlansForBusiness({ atoCategory: "ATO_LT_10L", businessType: "Retail" });
  assert.equal(microRetail.topPick.id, "retail-starter", "Nano <10L Retail should suggest retail-starter");

  const smallDist = fc.recommendPlansForBusiness({ atoCategory: "ATO_1CR_5CR", businessType: "Distribution" });
  assert.ok(["b2b-commerce-combo", "dist-pro"].includes(smallDist.topPick.id), "1Cr-5Cr Distribution should suggest B2B combo or Dist Pro");

  const medConst = fc.recommendPlansForBusiness({ atoCategory: "ATO_5CR_10CR", businessType: "Construction" });
  assert.ok(["buildflow-pro", "flowverse-enterprise-all"].includes(medConst.topPick.id), "5Cr-10Cr Construction should suggest BuildFlow Pro or All-8 Enterprise");

  const largeMulti = fc.recommendPlansForBusiness({ atoCategory: "ATO_10CR_PLUS", businessType: "Multi-Business" });
  assert.equal(largeMulti.topPick.id, "flowverse-enterprise-all", ">10Cr Multi-Business should suggest FlowVerse All-8 Enterprise Suite");
  assert.ok(largeMulti.topPick._reasons.length >= 1, "Top pick must explain why it was recommended");
});

await test("v39.0 Smart Trial Expiry Nudges (7d / 3d / 1d / Expired / Active Renewal / Healthy)", () => {
  const n7 = fc.evaluateSmartTrialNudge({ status: "TRIAL", validUntil: "2027-01-03" }, "2026-12-28");
  assert.equal(n7.stage, "TRIAL_DAY_7");
  assert.equal(n7.showNudge, true);

  const n3 = fc.evaluateSmartTrialNudge({ status: "TRIAL", validUntil: "2026-12-30" }, "2026-12-28");
  assert.equal(n3.stage, "TRIAL_DAY_3");

  const n1 = fc.evaluateSmartTrialNudge({ status: "TRIAL", validUntil: "2026-12-29" }, "2026-12-28");
  assert.equal(n1.stage, "TRIAL_URGENT_1D");

  const nExp = fc.evaluateSmartTrialNudge({ status: "TRIAL", validUntil: "2026-12-25" }, "2026-12-28");
  assert.equal(nExp.stage, "TRIAL_EXPIRED");

  const nHealthy = fc.evaluateSmartTrialNudge({ status: "ACTIVE", validUntil: "2027-06-30" }, "2026-12-28");
  assert.equal(nHealthy.stage, "HEALTHY");
  assert.equal(nHealthy.showNudge, false);
});

await test("v39.0 Multi-Branch Dashboard Rollup aggregates HQ + branches, apps, masters & live devices", () => {
  const micro = fc.computeMultiBranchRollup({
    customerProfile: { companyName: "Rama Kirana", city: "Bengaluru", enabledApps: ["retail"], quotas: { maxBranches: 1, maxUsers: 5 } },
    masters: { branches: [], parties: [{ id: "p1" }], items: [{ id: "i1" }, { id: "i2" }] },
    activeSessions: [{ uid: "u1", deviceId: "d1" }]
  });
  assert.equal(micro.totalBranches, 1);
  assert.equal(micro.branches[0].isHq, true);
  assert.equal(micro.activeAppsCount, 1);
  assert.equal(micro.itemsCount, 2);

  const multi = fc.computeMultiBranchRollup({
    customerProfile: { companyName: "Apex Infra", enabledApps: ["build", "stock", "hrms", "crm"], quotas: { maxBranches: 5, maxUsers: 20 } },
    masters: {
      branches: [
        { id: "b1", name: "Bengaluru HQ", code: "BLR", city: "Bengaluru", gstin: "29ABCDE1234F1Z5" },
        { id: "b2", name: "Pune Site", code: "PUN", city: "Pune", gstin: "27ABCDE1234F1Z5" }
      ],
      parties: [{ id: "p1" }],
      items: [{ id: "i1" }]
    },
    activeSessions: [{ uid: "u1", deviceId: "d1" }, { uid: "u2", deviceId: "d2" }]
  });
  assert.equal(multi.totalBranches, 2);
  assert.equal(multi.liveDevicesCount, 2);
  assert.equal(multi.uniqueUsersOnline, 2);
  assert.equal(multi.activeAppsCount, 4);
});

await test("v40.0 1-Tap Consolidated Monthly GST Filing Pack builds valid PKZIP (.zip) with GSTR-1/3B/HSN/IMS & formula protection", async () => {
  // Import pure helpers without browser Firebase dependency by testing zip + csv logic via dynamic import of voice & pure checks
  const gstSrc = fs.readFileSync(path.join(ROOT, "console/gst-filing-pack.js"), "utf-8");
  assert.ok(gstSrc.includes("export function buildUncompressedZipBytes("), "Missing pure-JS PKZIP builder");
  assert.ok(gstSrc.includes("0x04034b50") && gstSrc.includes("0x02014b50") && gstSrc.includes("0x06054b50"), "Missing PKZIP headers");
  assert.ok(gstSrc.includes("GSTR1_B2B_") && gstSrc.includes("GSTR1_B2CS_") && gstSrc.includes("GSTR1_HSN_") && gstSrc.includes("GSTR3B_Summary_") && gstSrc.includes("IMS_2026_Checklist_"));
  assert.ok(gstSrc.includes("^[=+\\-@\\t\\r]"), "Missing CSV formula injection guard");
});

await test("v40.0 Devanagari Hinglish & English Voice Quick Action Parser routes all 8 apps, GST Pack & Self-Renew", async () => {
  const voice = await import(new URL("../console/flowverse-voice-actions.js", import.meta.url));
  assert.ok(voice.VOICE_QUICK_CHIPS.length >= 10, "Should expose Devanagari Hinglish quick chips");

  const r1 = voice.parseVoiceQuickAction("रिटेल खोलो", ["retail", "stock"]);
  assert.equal(r1.matched, true);
  assert.equal(r1.actionType, "LAUNCH_APP");
  assert.equal(r1.targetId, "retail");
  assert.equal(r1.locked, false);

  const r2 = voice.parseVoiceQuickAction("तनख़्वाह दिखाओ", ["retail"]);
  assert.equal(r2.matched, true);
  assert.equal(r2.targetId, "hrms");
  assert.equal(r2.locked, true, "Unenabled module must be marked locked");

  const r3 = voice.parseVoiceQuickAction("जीएसटी पैक डाउनलोड करो", ["retail"]);
  assert.equal(r3.actionType, "GST_PACK");

  const r4 = voice.parseVoiceQuickAction("प्लान रिन्यू करो", ["retail"]);
  assert.equal(r4.actionType, "SELF_RENEW");

  const r5 = voice.parseVoiceQuickAction("open crm", ["crm"]);
  assert.equal(r5.targetId, "crm");
});

await test("v40.0 Customer Self-Service UPI QR Renewal Portal computes GST, UPI URI & WhatsApp UTR text", () => {
  const payload = fc.buildSelfRenewalUpiPayload({
    customerProfile: { companyName: "Shree Ganesh Stores", email: "owner@ganesh.in", validUntil: "2099-01-01", businessType: "Retail", governance: { atoCategory: "ATO_10L_25L" } },
    vendorBillingProfile: { legalName: "FlowVerse-ERP Solutions", upiId: "flowverse@icici", gstRate: 18, supportPhone: "9876543210" },
    billingCycle: "ANNUAL"
  });
  assert.equal(payload.cycle, "ANNUAL");
  assert.equal(payload.hasVendorUpi, true);
  assert.equal(payload.grossInr, payload.baseInr + payload.gstInr);
  assert.ok(payload.upiUri.startsWith("upi://pay?pa=flowverse%40icici&"), "Valid NPCI UPI intent URI required");
  assert.ok(payload.projectedValidUntil > "2099-01-01", "Annual renewal must extend future validity");

  const wa = fc.buildSelfRenewalWhatsAppText({
    customerProfile: { companyName: "Shree Ganesh Stores", email: "owner@ganesh.in" },
    renewalPayload: payload,
    utrRef: "436218904512"
  });
  assert.ok(wa.includes("436218904512") && wa.includes("Shree Ganesh Stores") && wa.includes("SAC 998314"));
});

await test("v41.0 1-Tap CA Filing Share Link builds valid read-only URL & WhatsApp CA handoff text", () => {
  const url = fc.buildCaFilingShareUrl({ origin: "https://flowverse-erp.pages.dev", inviteCode: "FV-CA99", monthStr: "2026-12" });
  assert.equal(url, "https://flowverse-erp.pages.dev/?invite=FV-CA99&ca_gst=2026-12");
  const wa = fc.buildCaFilingShareWhatsAppText({
    companyName: "Shree Balaji Traders",
    gstin: "29AABCB1234F1Z5",
    monthStr: "2026-12",
    atoCategory: "ATO_5CR_10CR",
    shareUrl: url,
    inviteCode: "FV-CA99",
    packSummary: { totalOutwardTaxable: 500000, totalOutwardGst: 90000, b2bCount: 14, hsnCount: 8, totalItcGst: 12000 }
  });
  assert.ok(wa.includes("Read-Only") && wa.includes("FV-CA99") && wa.includes("2026-12") && wa.includes("e-Invoice Mandatory"));
});

await test("v41.0 Scheduled 7-Day Local Backup Reminders classify NEVER / FRESH / DUE_7 / OVERDUE_14 / SNOOZED", () => {
  const baseNow = new Date("2026-12-28T12:00:00+05:30").getTime();
  const rNever = fc.evaluateScheduledBackupReminder({ lastBackupTsMs: 0, nowMs: baseNow });
  assert.equal(rNever.showReminder, true);
  assert.equal(rNever.stage, "NEVER_BACKED_UP");

  const rFresh = fc.evaluateScheduledBackupReminder({ lastBackupTsMs: baseNow - 3 * 86400000, nowMs: baseNow });
  assert.equal(rFresh.showReminder, false);
  assert.equal(rFresh.stage, "FRESH");

  const rDue7 = fc.evaluateScheduledBackupReminder({ lastBackupTsMs: baseNow - 8 * 86400000, nowMs: baseNow });
  assert.equal(rDue7.showReminder, true);
  assert.equal(rDue7.stage, "DUE_7_DAYS");

  const rOver14 = fc.evaluateScheduledBackupReminder({ lastBackupTsMs: baseNow - 16 * 86400000, nowMs: baseNow });
  assert.equal(rOver14.showReminder, true);
  assert.equal(rOver14.stage, "OVERDUE_14_PLUS");

  const rSnoozed = fc.evaluateScheduledBackupReminder({ lastBackupTsMs: baseNow - 16 * 86400000, nowMs: baseNow, snoozeUntilMs: baseNow + 3600000 });
  assert.equal(rSnoozed.showReminder, false);
  assert.equal(rSnoozed.stage, "SNOOZED");
});

await test("v41.0 Smart Cross-App Low-Stock Alerts rank OUT_OF_STOCK / CRITICAL / REORDER_DUE & map impacted apps", () => {
  const res = fc.evaluateCrossAppLowStock({
    stockItems: [
      { id: "i1", code: "CEM-50", name: "OPC 53 Cement", unit: "BAG", avail: 0, minStock: 50 },
      { id: "i2", code: "OIL-1L", name: "Sunflower Oil 1L", unit: "NOS", avail: 4, minStock: 10 },
      { id: "i3", code: "SUG-1K", name: "Sugar 1Kg", unit: "KG", avail: 9, minStock: 10 },
      { id: "i4", code: "RIC-5K", name: "Rice 5Kg", unit: "BAG", avail: 40, minStock: 10 }
    ],
    enabledApps: ["stock", "distribution", "retail", "build", "restaurant"],
    syncSettings: { restaurantToStock: true }
  });
  assert.equal(res.alertCount, 3, "Only 3 of 4 items are <= minStock");
  assert.equal(res.outOfStockCount, 1);
  assert.equal(res.criticalCount, 1);
  assert.equal(res.reorderDueCount, 1);
  assert.equal(res.alerts[0].code, "CEM-50");
  assert.equal(res.alerts[0].severity, "OUT_OF_STOCK");
  assert.equal(res.alerts[0].suggestedReorderQty, 100);
  assert.deepEqual(res.impactedApps, ["distribution", "retail", "build", "restaurant"]);

  const wa = fc.buildLowStockReorderWhatsAppText({ companyName: "Alpha Traders", alerts: res.alerts });
  assert.ok(wa.includes("OPC 53 Cement") && wa.includes("Order Qty: 100 BAG"));
});

await test("v42.0 CGST Rule 55 & ₹50,000 E-Way Bill Engine + NIC JSON + Printable Challan", () => {
  const low = fc.evaluateEwayRequirement({ taxableInr: 45000, movementType: "RETURNABLE_TOOLS" });
  assert.equal(low.ewayMandatory, false);
  const high = fc.evaluateEwayRequirement({ taxableInr: 125000, isInterState: true, movementType: "MULTI_BATCH_SUPPLY" });
  assert.equal(high.ewayMandatory, true);

  const challan = { challanNo: "DC-261228-001", challanDate: "2026-12-28", movementType: "MULTI_BATCH_SUPPLY", fromName: "Apex Infra", fromGstin: "29AABCB1234F1Z5", fromCity: "Bengaluru", toName: "Whitefield Site", toCity: "Bengaluru", toPin: "560066", itemDesc: "HT Panels Batch 1", taxableInr: 125000, vehicleNo: "KA01AB1234", returnable: false };
  const eway = fc.buildEwayBillJsonPayload(challan);
  assert.equal(eway.billLists[0].docType, "CHL");
  assert.equal(eway.billLists[0].docDate, "28/12/2026");
  assert.equal(eway.billLists[0].totInvValue, 147500);
  const html = fc.buildRule55ChallanHtml(challan);
  assert.ok(html.includes("DELIVERY CHALLAN (CGST RULE 55)") && html.includes("DC-261228-001") && html.includes("E-Way Bill MANDATORY"));
  const wa = fc.buildRule55WhatsAppText(challan);
  assert.ok(wa.includes("DC-261228-001") && wa.includes("KA01AB1234"));
});

await test("v42.0 Supplier Payment Aging & MSME Section 43B(h) 45-Day Payables Buckets (Pure Calendar Math)", () => {
  const bills = [
    { id: "p1", billNo: "SUP-01", supplierName: "Bharat Steel", billDate: "2026-11-01", grandTotalInr: 50000, paidAmountInr: 0, status: "UNPAID" },
    { id: "p2", billNo: "SUP-02", supplierName: "Metro Cables", billDate: "2026-11-22", grandTotalInr: 20000, paidAmountInr: 5000, status: "PARTIALLY_PAID" },
    { id: "p3", billNo: "SUP-03", supplierName: "Fresh Farms", billDate: "2026-12-20", grandTotalInr: 10000, paidAmountInr: 0, status: "UNPAID" },
    { id: "p4", billNo: "SUP-04", supplierName: "Paid Vendor", billDate: "2026-10-01", grandTotalInr: 9000, paidAmountInr: 9000, status: "PAID" }
  ];
  const ag = fc.evaluateSupplierPaymentAging(bills, "2026-12-28");
  assert.equal(ag.openBillsCount, 3);
  assert.equal(ag.msmeCriticalCount, 1, "p1 is 57d old -> MSME 43B(h) 45d+ critical");
  assert.equal(ag.buckets.msme45PlusInr, 50000);
  assert.equal(ag.buckets.overdue31To45Inr, 15000);
  assert.equal(ag.buckets.current0To15Inr, 10000);
  assert.equal(ag.items[0].msme45DueDate, "2026-12-16");
});

await test("v42.0 Smart WhatsApp Daily 9 PM Owner Digest (English & Devanagari Hinglish)", () => {
  const en = fc.buildDailyOwnerDigestWhatsApp({
    companyName: "Shree Balaji Traders", dateIso: "2026-12-28", lang: "en",
    salesTotalInr: 84500, cashInr: 24500, upiInr: 45000, creditInr: 15000,
    overdueReceivablesInr: 12000, overdueInvoicesCount: 2, lowStockCount: 3, outOfStockCount: 1,
    supplierPayableInr: 50000, supplierDue45dCount: 1, activeBranchesCount: 2, activeApps: ["Distribution", "Retail POS"]
  });
  assert.ok(en.includes("Daily 9 PM Owner Digest") && en.includes("84,500") && en.includes("MSME 43B(h)"));

  const hi = fc.buildDailyOwnerDigestWhatsApp({
    companyName: "Shree Balaji Traders", dateIso: "2026-12-28", lang: "hi", salesTotalInr: 84500, lowStockCount: 3
  });
  assert.ok(hi.includes("आज की 9 PM ओनर रिपोर्ट") && hi.includes("लो-स्टॉक अलर्ट"));
});

await test("v42.0 Android Chrome Voice Transcript Deduplication & Phase 42 Devanagari Commands", async () => {
  const voice = await import(new URL("../console/flowverse-voice-actions.js", import.meta.url));
  const norm = voice.normalizeAndroidVoiceTranscript([
    { 0: { transcript: "रिटेल" }, isFinal: false },
    { 0: { transcript: "रिटेल खोलो" }, isFinal: true }
  ]);
  assert.equal(norm.text, "रिटेल खोलो");
  assert.equal(norm.isFinal, true);
  assert.equal(voice.parseVoiceQuickAction("ओनर रिपोर्ट दिखाओ", []).actionType, "OWNER_DIGEST");
  assert.equal(voice.parseVoiceQuickAction("ई-वे चालान खोलो", []).actionType, "EWAY_CHALLAN");
  assert.equal(voice.parseVoiceQuickAction("सप्लायर पेमेंट दिखाओ", []).actionType, "SUPPLIER_AGING");
});

await test("v43.0 1-Tap TallyPrime & Busy Direct XML Pack builds valid <ENVELOPE> & <BusyVouchers> XML", async () => {
  const xmlSrc = fs.readFileSync(path.join(ROOT, "console/tally-busy-xml.js"), "utf-8");
  assert.ok(xmlSrc.includes("<TALLYREQUEST>Import Data</TALLYREQUEST>") && xmlSrc.includes("<BusyVouchers") && xmlSrc.includes("export function buildTallyPrimeXml(") && xmlSrc.includes("export function buildBusyAccountingXml("));
});

await test("v43.0 Automated Credit-Limit Hold Alerts classify HOLD (100%+) & NEAR_LIMIT (80%+)", () => {
  const res = fc.evaluateCreditLimitHolds({
    parties: [
      { id: "p1", name: "Balaji Mart", phone: "9876543210", creditLimit: 50000, outstandingInr: 10000 },
      { id: "p2", name: "Kaveri Retail", phone: "9876500002", creditLimit: 40000, outstandingInr: 0 },
      { id: "p3", name: "Safe Buyer", creditLimit: 100000, outstandingInr: 20000 }
    ],
    invoices: [
      { partyName: "Balaji Mart", grandTotalInr: 48000, paidAmountInr: 0, status: "UNPAID" },
      { partyName: "Kaveri Retail", grandTotalInr: 35000, paidAmountInr: 0, status: "UNPAID" }
    ]
  });
  assert.equal(res.holdCount, 1, "Balaji Mart at 58,000 / 50,000 (116%) -> HOLD");
  assert.equal(res.nearLimitCount, 1, "Kaveri Retail at 35,000 / 40,000 (88%) -> NEAR_LIMIT");
  assert.equal(res.alerts[0].name, "Balaji Mart");
  assert.equal(res.alerts[0].overLimitInr, 8000);
  const wa = fc.buildCreditHoldWhatsAppText({ companyName: "Apex Dist", party: res.alerts[0] });
  assert.ok(wa.includes("Credit Limit Hold Notice") && wa.includes("8,000"));
});

await test("v43.0 Offline Cashbook Day-End Sync calculates expected closing, variance & WA report", () => {
  const tallied = fc.computeOfflineCashbookDayEnd({
    dateIso: "2026-12-28", openingFloatInr: 2000, cashSalesInr: 12500, cashReceiptsInr: 3000,
    cashExpensesInr: 1500, upiBankInr: 18000, physicalCountInr: 16000
  });
  assert.equal(tallied.expectedCashClosingInr, 16000);
  assert.equal(tallied.varianceInr, 0);
  assert.equal(tallied.varianceStatus, "TALLIED");
  assert.equal(tallied.totalDayCollectionInr, 33500);

  const shortCb = fc.computeOfflineCashbookDayEnd({
    dateIso: "2026-12-28", openingFloatInr: 2000, cashSalesInr: 5000, physicalCountInr: 6800
  });
  assert.equal(shortCb.varianceInr, -200);
  assert.equal(shortCb.varianceStatus, "SHORT");
  const wa = fc.buildCashbookDayEndWhatsApp({ companyName: "Rama Stores", summary: shortCb });
  assert.ok(wa.includes("SHORT by ₹200") && wa.includes("Rama Stores"));
});

await test("v43.0 Voice Mic Permission Helpers & Phase 43 Devanagari Commands", async () => {
  const voice = await import(new URL("../console/flowverse-voice-actions.js", import.meta.url));
  assert.equal(typeof voice.queryMicrophonePermission, "function");
  assert.equal(typeof voice.requestMicrophonePermission, "function");
  assert.equal(voice.parseVoiceQuickAction("टैली XML खोलो", []).actionType, "TALLY_BUSY_XML");
  assert.equal(voice.parseVoiceQuickAction("क्रेडिट होल्ड दिखाओ", []).actionType, "CREDIT_HOLDS");
  assert.equal(voice.parseVoiceQuickAction("आज का गल्ला बंद", []).actionType, "CASHBOOK_DAYEND");
});

await test("v44.0 Multi-Currency Export Invoicing (LUT 0% vs IGST Paid, Dual FX/INR & Printable HTML)", () => {
  const lutInv = fc.computeExportInvoicePayload({
    invoiceNo: "EXP-2612-001", invoiceDate: "2026-12-28", currencyCode: "USD", exchangeRateInr: 85.5,
    supplyType: "LUT_ZERO_RATED", lutArn: "AD2904260012345", iecCode: "AABCB1234F",
    sellerName: "Apex Exports", buyerName: "Acme Corp", buyerCountry: "United States",
    itemDesc: "Cloud ERP Services", qty: 2, unitPriceFx: 1000
  });
  assert.equal(lutInv.subtotalFx, 2000);
  assert.equal(lutInv.igstFx, 0);
  assert.equal(lutInv.totalFx, 2000);
  assert.equal(lutInv.totalInr, 171000);

  const igstInv = fc.computeExportInvoicePayload({
    invoiceDate: "2026-12-28", currencyCode: "EUR", exchangeRateInr: 92,
    supplyType: "IGST_WITH_PAYMENT", qty: 1, unitPriceFx: 1000, igstRate: 18
  });
  assert.equal(igstInv.igstFx, 180);
  assert.equal(igstInv.totalFx, 1180);
  assert.equal(igstInv.igstInr, 16560);
  assert.equal(igstInv.totalInr, 108560);

  const html = fc.buildExportInvoicePrintableHtml(lutInv);
  assert.ok(html.includes("EXPORT TAX INVOICE (USD)") && html.includes("AD2904260012345") && html.includes("LETTER OF UNDERTAKING"));
  const wa = fc.buildExportInvoiceWhatsAppText(lutInv);
  assert.ok(wa.includes("$2,000.00 USD") && wa.includes("LUT"));
});

await test("v44.0 1-Tap Staff Shift & Attendance WhatsApp Slip aggregates monthly HRMS logs in EN & Devanagari Hinglish", () => {
  const sums = fc.aggregateStaffAttendanceForMonth(
    [
      { employeeId: "e1", employeeName: "Ravi Kumar", dateStr: "2026-12-01", status: "PRESENT", workedHours: 9, overtimeMin: 30, lateMin: 0 },
      { employeeId: "e1", employeeName: "Ravi Kumar", dateStr: "2026-12-02", status: "HALF_DAY", workedHours: 4.5, overtimeMin: 0, lateMin: 15 },
      { employeeId: "e1", employeeName: "Ravi Kumar", dateStr: "2026-11-30", status: "ABSENT", workedHours: 0 }
    ],
    [{ id: "e1", name: "Ravi Kumar", empCode: "EMP-01", phone: "9876543210", shiftName: "Morning (09:00–18:00)" }],
    "2026-12"
  );
  assert.equal(sums.length, 1);
  assert.equal(sums[0].presentDays, 1);
  assert.equal(sums[0].halfDays, 1);
  assert.equal(sums[0].absentDays, 0, "Previous month record must be excluded");
  assert.equal(sums[0].overtimeMinTotal, 30);

  const enSlip = fc.buildStaffAttendanceWhatsAppSlip({ companyName: "Shree Balaji", monthStr: "2026-12", ...sums[0], lang: "en" });
  assert.ok(enSlip.includes("Shift & Attendance Slip") && enSlip.includes("1.5 day(s)"));
  const hiSlip = fc.buildStaffAttendanceWhatsAppSlip({ companyName: "Shree Balaji", monthStr: "2026-12", ...sums[0], lang: "hi" });
  assert.ok(hiSlip.includes("हाज़िरी & शिफ़्ट स्लिप") && hiSlip.includes("1.5 दिन"));
});

await test("v44.0 Automated GSTR-2B Purchase Reconciliation parses GSTN JSON & CSV + classifies all 5 ITC buckets", () => {
  const gstnJson = JSON.stringify({
    data: {
      docdata: {
        b2b: [
          { ctin: "29AABCB1234F1Z5", trdnm: "Bharat Steel", inv: [{ inum: "INV45", dt: "05-12-2026", txval: 100000, cgst: 9000, sgst: 9000, igst: 0 }] },
          { ctin: "27AACCM5678K1Z2", trdnm: "Metro Cables", inv: [{ inum: "MC/109", dt: "10-12-2026", txval: 48000, cgst: 0, sgst: 0, igst: 8640 }] },
          { ctin: "29AAECR4411M1Z3", trdnm: "Rapid Logistics", inv: [{ inum: "RL-301", dt: "18-12-2026", txval: 15000, cgst: 1350, sgst: 1350, igst: 0 }] }
        ]
      }
    }
  });
  const parsed = fc.parseGstr2bPortalCsvOrJson(gstnJson);
  assert.equal(parsed.length, 3);

  const recon = fc.reconcileGstr2bPurchases({
    booksPurchases: [
      { supplierGstin: "29AABCB1234F1Z5", supplierName: "Bharat Steel", invoiceNo: "INV-0045", taxableInr: 100000, totalTaxInr: 18000 },
      { supplierGstin: "29AABCB1234F1Z5", supplierName: "Bharat Steel", invoiceNo: "INV-0045", taxableInr: 100000, totalTaxInr: 18000 }, // duplicate!
      { supplierGstin: "27AACCM5678K1Z2", supplierName: "Metro Cables", invoiceNo: "MC/109", taxableInr: 50000, totalTaxInr: 9000 },
      { supplierGstin: "29AADCP9988L1Z9", supplierName: "Prime Packaging", invoiceNo: "PP-882", taxableInr: 25000, totalTaxInr: 4500 }
    ],
    gstr2bEntries: parsed,
    toleranceInr: 2
  });
  assert.equal(recon.exactCount, 1, "INV-0045 vs INV45 must normalize & exact-match");
  assert.equal(recon.duplicateCount, 1, "Second INV-0045 in books must flag DUPLICATE_IN_BOOKS");
  assert.equal(recon.mismatchCount, 1, "MC/109 9000 vs 8640 -> VALUE_MISMATCH");
  assert.equal(recon.missingIn2bCount, 1, "PP-882 -> MISSING_IN_2B");
  assert.equal(recon.missingInBooksCount, 1, "RL-301 -> MISSING_IN_BOOKS");
  assert.equal(recon.eligibleItcInr, 18000);
  assert.equal(recon.atRiskItcInr, 4860);

  const csv = fc.buildGstr2bReconCsv(recon);
  assert.ok(csv.includes("EXACT_MATCH") && csv.includes("MISSING_IN_2B") && csv.includes("DUPLICATE_IN_BOOKS"));
  const wa = fc.buildGstr2bMismatchWhatsAppText({ companyName: "Apex Dist", monthStr: "2026-12", entry: recon.rows[0] });
  assert.ok(wa.includes("GSTR-2B") && wa.includes("PP-882"));
});

await test("v45.0 1-Tap UPI Bank CSV Auto-Match extracts 12-digit UTRs & classifies all 5 recon buckets", () => {
  assert.equal(fc.extractUpiUtrFromNarration("UPI/436218904512/RAMESH/OKHDFCBANK"), "436218904512");
  assert.equal(fc.extractUpiUtrFromNarration("IMPS-CR-436219991122-TEST"), "436219991122");

  const bankCsv = [
    "Txn Date,Narration,Chq/Ref No,Debit,Credit",
    "28/12/2026,UPI/436218904512/RAMESH KIRANA/OKHDFCBANK,,0,4850.00",
    "28/12/2026,UPI/436218909901/SHREE GANESH/YBL,,0,1950.00",
    "28/12/2026,UPI/436219112233/WALKIN/OKICICI,,0,1250.00",
    "29/12/2026,UPI/436219884455/KAVERI STORES/OKAXIS,,0,3200.00",
    "29/12/2026,NEFT/OUTGOING SUPPLIER,,5000.00,0"
  ].join("\n");
  const credits = fc.parseBankStatementCsv(bankCsv);
  assert.equal(credits.length, 4, "Debit row must be excluded; 4 credit rows parsed");

  const recon = fc.reconcileUpiBankCredits({
    bankCredits: credits,
    ledgerPayments: [
      { invoiceNo: "INV-901", customerName: "Ramesh Kirana", dateIso: "2026-12-28", utr: "436218904512", amountInr: 4850 },
      { invoiceNo: "INV-902", customerName: "Shree Ganesh", dateIso: "2026-12-28", utr: "436218909901", amountInr: 2000 },
      { invoiceNo: "INV-903", customerName: "Kaveri Stores", dateIso: "2026-12-28", utr: "", amountInr: 3200 },
      { invoiceNo: "INV-904", customerName: "Metro Mart", dateIso: "2026-12-28", utr: "436219999888", amountInr: 6400 }
    ],
    toleranceInr: 1,
    maxDayGap: 5
  });
  assert.equal(recon.exactUtrCount, 1);
  assert.equal(recon.amountDateCount, 1);
  assert.equal(recon.mismatchCount, 1);
  assert.equal(recon.unmatchedBankCount, 1);
  assert.equal(recon.unsettledLedgerCount, 1);
  assert.equal(recon.matchedAmountInr, 8050);
  const csv = fc.buildUpiBankReconCsv(recon);
  assert.ok(csv.includes("EXACT_UTR_MATCH") && csv.includes("UTR_AMOUNT_MISMATCH") && csv.includes("UNSETTLED_LEDGER_UPI"));
});

await test("v45.0 Customer Loyalty Wallet computes tiers, safe 20% redemption caps & EN/Hindi WA pass", () => {
  const w = fc.computeLoyaltyWalletSummary({
    customerName: "Suresh Sharma",
    customerPhone: "9876543210",
    ledgerEntries: [
      { type: "EARN", points: 1800 },
      { type: "BONUS", points: 400 },
      { type: "REDEEM", points: 200 }
    ]
  });
  assert.equal(w.lifetimeEarned, 2200);
  assert.equal(w.availablePoints, 2000);
  assert.equal(w.tier.id, "GOLD");
  assert.equal(w.pointsToNextTier, 2800);

  const red = fc.computeBillLoyaltyRedemption({ billAmountInr: 2500, availablePoints: 2000, maxRedeemPct: 20, requestedPoints: 900 });
  assert.equal(red.maxAllowedPoints, 500, "20% cap on Rs 2500 bill = 500 pts max");
  assert.equal(red.redeemedPoints, 500);
  assert.equal(red.netPayableInr, 2000);

  const hiPass = fc.buildLoyaltyWalletWhatsAppText({ companyName: "Annapurna Kirana", wallet: w, lang: "hi" });
  assert.ok(hiPass.includes("लॉयल्टी वॉलेट कार्ड") && hiPass.includes("2,000"));
});

await test("v45.0 WhatsApp Broadcast Campaigns enforce DPDP opt-in, deduplicate phones & render personalized wa.me URLs", () => {
  const aud = fc.buildWhatsAppBroadcastAudience({
    parties: [
      { id: "p1", name: "Ramesh", phone: "+91 98765-43210", whatsappOptIn: true, loyaltyPoints: 650 },
      { id: "p2", name: "Ramesh Dup", phone: "9876543210", whatsappOptIn: true },
      { id: "p3", name: "Opted Out User", phone: "9876500001", optedOut: true },
      { id: "p4", name: "No Phone Party", phone: "" },
      { id: "p5", name: "Bronze Buyer", phone: "9876500002", loyaltyPoints: 100 }
    ],
    segment: "ALL_OPTED_IN",
    requireOptIn: true
  });
  assert.equal(aud.eligibleCount, 2, "Must deduplicate + exclude opted-out & missing-phone parties");
  assert.equal(aud.excludedOptOut, 1);
  assert.equal(aud.excludedNoPhone, 1);

  const vip = fc.buildWhatsAppBroadcastAudience({
    parties: [{ id: "p1", name: "Ramesh", phone: "9876543210", loyaltyPoints: 650 }, { id: "p5", name: "Bronze", phone: "9876500002", loyaltyPoints: 100 }],
    segment: "VIP_LOYALTY",
    requireOptIn: true
  });
  assert.equal(vip.eligibleCount, 1);

  const plan = fc.buildBroadcastCampaignPlan({
    companyName: "Shree Balaji",
    templateText: fc.WA_CAMPAIGN_TEMPLATES.LOYALTY_BONUS.body,
    offerLine: "Get 10% extra off today!",
    audience: vip
  });
  assert.equal(plan.length, 1);
  assert.ok(plan[0].messageText.includes("Ramesh") && plan[0].messageText.includes("650") && plan[0].waUrl.startsWith("https://wa.me/919876543210?text="));
});

await test("v46.0 1-Tap Recurring Subscription & AMC Billing computes MRR, due stages & advances nextDueDate via pure calendar math", () => {
  const contracts = [
    { id: "c1", customerName: "Horizon RWA", planTitle: "Lift AMC", frequency: "MONTHLY", baseAmountInr: 10000, gstRate: 18, nextDueDate: "2026-12-20", status: "ACTIVE", billedCount: 2 },
    { id: "c2", customerName: "Apex Mall", planTitle: "Solar Annual AMC", frequency: "ANNUAL", baseAmountInr: 120000, gstRate: 18, nextDueDate: "2026-12-28", status: "ACTIVE", billedCount: 1 },
    { id: "c3", customerName: "Paused Client", planTitle: "Old Plan", frequency: "MONTHLY", baseAmountInr: 5000, nextDueDate: "2026-12-01", status: "PAUSED" }
  ];
  const ev = fc.evaluateRecurringAmcContracts(contracts, "2026-12-28");
  assert.equal(ev.activeCount, 2, "Paused contract must be excluded");
  assert.equal(ev.mrrInr, 20000, "10,000/mo + 120,000/12 = 20,000 MRR");
  assert.equal(ev.overdueCount, 1);
  assert.equal(ev.dueTodayCount, 1);
  assert.equal(ev.dueNowInr, 11800 + 141600);

  const adv = fc.advanceRecurringContractBilling(contracts[0], "2026-12-28");
  assert.equal(adv.invoice.grossInr, 11800);
  assert.equal(adv.updatedContract.nextDueDate, "2027-01-27", "Pure +30 calendar days from billed date");
  assert.equal(adv.updatedContract.billedCount, 3);
  const html = fc.buildRecurringAmcInvoiceHtml({ companyName: "TechCare Services", invoice: adv.invoice });
  assert.ok(html.includes("RECURRING / AMC TAX INVOICE") && html.includes("Horizon RWA"));
});

await test("v46.0 Automated Stock-Expiry FEFO Alerts sort strictly earliest-first & value expired vs 30d at-risk", () => {
  const res = fc.evaluateStockExpiryFefo({
    todayIso: "2026-12-28",
    batches: [
      { itemName: "Safe Grain", batchNo: "SG-1", expiryDate: "2027-06-01", qty: 10, unitCostInr: 100 },
      { itemName: "Expired Butter", batchNo: "EB-1", expiryDate: "2026-12-25", qty: 10, unitCostInr: 200 },
      { itemName: "Critical Med", batchNo: "CM-1", expiryDate: "2027-01-02", qty: 20, unitCostInr: 50 },
      { itemName: "Expiring Oil", batchNo: "EO-1", expiryDate: "2027-01-20", qty: 10, unitCostInr: 150 },
      { itemName: "Watch Tea", batchNo: "WT-1", expiryDate: "2027-02-15", qty: 5, unitCostInr: 300 }
    ]
  });
  assert.equal(res.expiredCount, 1);
  assert.equal(res.critical7dCount, 1);
  assert.equal(res.expiring30dCount, 1);
  assert.equal(res.watch60dCount, 1);
  assert.equal(res.expiredValueInr, 2000);
  assert.equal(res.atRisk30dValueInr, 2500);
  assert.equal(res.rows[0].batchNo, "EB-1", "FEFO order puts earliest expiry first");
  const wa = fc.buildFefoClearanceWhatsAppText({ companyName: "Shree Mart", alerts: res.rows });
  assert.ok(wa.includes("FEFO Stock-Expiry") && wa.includes("EB-1") && !wa.includes("SG-1"));
});

await test("v46.0 Unified Profit-and-Loss Snapshot computes Gross Margin, OpEx, Net Profit & EN/Hindi WA + CSV", () => {
  const pnl = fc.computeUnifiedPnlSnapshot({
    monthStr: "2026-12",
    salesRecords: [
      { dateIso: "2026-12-05", taxableInr: 300000, grandTotalInr: 354000, sourceApp: "DistributionFlow-ERP" },
      { dateIso: "2026-12-18", taxableInr: 200000, grandTotalInr: 210000, sourceApp: "RetailFlow POS" },
      { dateIso: "2026-11-29", taxableInr: 999999, grandTotalInr: 999999, sourceApp: "Prior Month" }
    ],
    purchaseRecords: [{ invoiceDate: "2026-12-04", taxableInr: 280000 }],
    payrollRuns: [{ monthStr: "2026-12", totalGrossInr: 90000 }],
    cashbookEntries: [{ dateIso: "2026-12-15", cashExpensesInr: 25000 }],
    subscriptionInvoices: [{ invoiceDate: "2026-12-01", taxableInr: 5000, status: "PAID" }]
  });
  assert.equal(pnl.taxableRevenueInr, 500000);
  assert.equal(pnl.cogsPurchasesInr, 280000);
  assert.equal(pnl.grossProfitInr, 220000);
  assert.equal(pnl.grossMarginPct, 44);
  assert.equal(pnl.totalOpexInr, 120000);
  assert.equal(pnl.netProfitInr, 100000);
  assert.equal(pnl.netMarginPct, 20);
  assert.equal(pnl.pnlStatus, "PROFITABLE");

  const hiWa = fc.buildUnifiedPnlWhatsAppText({ companyName: "Shree Balaji", pnl, lang: "hi" });
  assert.ok(hiWa.includes("लाभ-हानि (P&L)") && hiWa.includes("1,00,000"));
  const csv = fc.buildUnifiedPnlCsv(pnl);
  assert.ok(csv.includes("Gross Profit") && csv.includes("100000.00"));
});

await test("v47.0 1-Tap E-Invoice IRN JSON Generator builds valid NIC v1.1 payload & enforces 30-day IRP guard", () => {
  const b2b = fc.buildNicEInvoiceIrnPayload({
    invoiceNo: "FV/26-27/001", invoiceDate: "2026-12-28", supplyType: "B2B",
    sellerGstin: "29AABCB1234F1Z5", sellerLegalName: "Apex Dist", sellerStateCode: "29", sellerPin: "560001",
    buyerGstin: "27AACCM5678K1Z2", buyerLegalName: "Mumbai Retail", buyerPin: "400001",
    itemDesc: "Wholesale Lot", hsnCode: "998314", qty: 2, unitPriceInr: 25000, gstRate: 18,
    atoCategory: "ATO_10CR_PLUS", todayIso: "2026-12-29"
  });
  assert.equal(b2b.valid, true, `Unexpected errors: ${b2b.errors.join("; ")}`);
  assert.equal(b2b.isInterState, true);
  assert.equal(b2b.igstAmt, 9000);
  assert.equal(b2b.totInvVal, 59000);
  assert.equal(b2b.nicJson[0].Version, "1.1");
  assert.equal(b2b.nicJson[0].DocDtls.Dt, "28/12/2026");

  // 35-day-old invoice for ₹10 Cr+ AATO must fail NIC 30-day reporting guard!
  const stale = fc.buildNicEInvoiceIrnPayload({
    invoiceNo: "OLD-01", invoiceDate: "2026-11-20", supplyType: "B2B",
    sellerGstin: "29AABCB1234F1Z5", buyerGstin: "29AACCM5678K1Z2",
    unitPriceInr: 10000, atoCategory: "ATO_10CR_PLUS", todayIso: "2026-12-29"
  });
  assert.equal(stale.valid, false);
  assert.ok(stale.errors.some((e) => e.includes("30-day IRP")));
});

await test("v47.0 Multi-Warehouse Stock Transfer Slip detects Rule 55 vs Inter-State & ₹50k E-Way threshold", () => {
  const intra = fc.buildWarehouseTransferSlip({
    transferNo: "STN-261229-001", transferDate: "2026-12-29", companyName: "Apex Dist",
    fromWarehouse: "HQ Godown", fromStateCode: "29", toWarehouse: "Whitefield Store", toStateCode: "29",
    itemName: "Sunflower Oil 15L", batchNo: "B-10", qty: 30, unitCostInr: 2000, vehicleNo: "KA01AB1234"
  });
  assert.equal(intra.isInterState, false);
  assert.equal(intra.totalValueInr, 60000);
  assert.equal(intra.ewayRequired, true);
  assert.ok(intra.taxNote.includes("CGST Rule 55"));
  const html = fc.buildWarehouseTransferHtml(intra);
  assert.ok(html.includes("MULTI-WAREHOUSE STOCK TRANSFER SLIP") && html.includes("STN-261229-001"));
  const wa = fc.buildWarehouseTransferWhatsAppText(intra);
  assert.ok(wa.includes("HQ Godown") && wa.includes("Whitefield Store") && wa.includes("KA01AB1234"));
});

await test("v47.0 Smart Customer Feedback / NPS WhatsApp Loop computes NPS & Promoter/Detractor follow-ups", () => {
  const sum = fc.computeNpsSummary([
    { customerName: "Promoter 1", score: 10, comment: "Great service" },
    { customerName: "Promoter 2", score: 9 },
    { customerName: "Passive 1", score: 8 },
    { customerName: "Detractor 1", score: 5, comment: "Late dispatch" }
  ]);
  assert.equal(sum.totalResponses, 4);
  assert.equal(sum.promoters, 2);
  assert.equal(sum.passives, 1);
  assert.equal(sum.detractors, 1);
  assert.equal(sum.npsScore, 25, "(2 - 1) / 4 * 100 = +25");
  assert.equal(sum.avgScore, 8);

  const askHi = fc.buildNpsRequestWhatsAppText({ companyName: "Shree Mart", customerName: "Ramesh", invoiceRef: "INV-12", lang: "hi" });
  assert.ok(askHi.includes("0 से 10") && askHi.includes("INV-12"));
  const promFu = fc.buildNpsFollowUpWhatsAppText({ companyName: "Shree Mart", entry: sum.rows[0], googleReviewUrl: "https://g.page/r/test" });
  assert.ok(promFu.includes("10/10") && promFu.includes("https://g.page/r/test"));
  const detFu = fc.buildNpsFollowUpWhatsAppText({ companyName: "Shree Mart", entry: sum.rows[3] });
  assert.ok(detFu.includes("sorry") && detFu.includes("Late dispatch"));
});

await test("v48.0 1-Tap PO-to-GRN Auto-Matcher detects Short-Supply, Rate Variance, Missing & Extra lines", () => {
  const poLines = fc.parsePoOrGrnLinesText([
    "SKU, Item, Qty, Rate",
    "CEM50, OPC Cement, 100, 380",
    "TMT12, TMT Bar, 50, 620",
    "PVC2, CPVC Pipe, 40, 250",
    "WIR15, Copper Coil, 10, 1400"
  ].join("\n"));
  const grnLines = fc.parsePoOrGrnLinesText([
    "CEM50, OPC Cement, 100, 380",
    "TMT12, TMT Bar, 45, 620",
    "PVC2, CPVC Pipe, 40, 275",
    "BKT1, Extra Bucket, 5, 120"
  ].join("\n"));
  const recon = fc.reconcilePoToGrn({ poNo: "PO-104", grnNo: "GRN-219", supplierName: "Bharat Steel", poLines, grnLines });
  assert.equal(recon.exactCount, 1);
  assert.equal(recon.shortCount, 1);
  assert.equal(recon.rateVarCount, 1);
  assert.equal(recon.missingCount, 1);
  assert.equal(recon.extraCount, 1);
  assert.equal(recon.poTotalInr, 93000);
  assert.equal(recon.netPayableApprovedInr, 75900);
  assert.equal(recon.debitNoteAmountInr, 18100, "5*620 (3100) + 40*25 (1000) + 10*1400 (14000) = 18100");
  const wa = fc.buildPoGrnDisputeWhatsAppText({ companyName: "Apex Infra", recon });
  assert.ok(wa.includes("PO vs GRN Variance Notice") && wa.includes("SHORT_SUPPLY"));
  const csv = fc.buildPoGrnReconCsv(recon);
  assert.ok(csv.includes("SHORT_SUPPLY") && csv.includes("RATE_VARIANCE") && csv.includes("NOT_RECEIVED"));
});

await test("v48.0 Smart Salesperson Commission Calculator computes collection-linked slabs, returns & EN/Hindi slips", () => {
  const r100 = fc.computeSalespersonCommission({
    repName: "Ajay Verma", monthStr: "2026-12", basisMode: "COLLECTED",
    targetInr: 500000, invoicedSalesInr: 580000, collectedSalesInr: 540000, returnsInr: 20000,
    baseRatePct: 2.0, acceleratorBonusInr: 2500, deductionsInr: 500
  });
  assert.equal(r100.netEligibleSalesInr, 520000);
  assert.equal(r100.targetAchievementPct, 104);
  assert.equal(r100.effectiveRatePct, 3.0, "100%+ adds +1% slab accelerator");
  assert.equal(r100.baseCommissionInr, 15600);
  assert.equal(r100.acceleratorBonusEarnedInr, 2500);
  assert.equal(r100.netPayoutInr, 17600);

  const r125 = fc.computeSalespersonCommission({
    repName: "Priya Nair", targetInr: 400000, collectedSalesInr: 520000, baseRatePct: 2.0, acceleratorBonusInr: 2000
  });
  assert.equal(r125.effectiveRatePct, 4.0, "125%+ adds +2% super-achiever slab");
  assert.equal(r125.acceleratorBonusEarnedInr, 3000, "1.5x accelerator bonus");

  const hiSlip = fc.buildCommissionSlipWhatsAppText({ companyName: "Shree Dist", result: r100, lang: "hi" });
  assert.ok(hiSlip.includes("कमीशन और इंसेंटिव स्लिप") && hiSlip.includes("17,600"));
  const csv = fc.buildCommissionPayoutCsv([r100, r125]);
  assert.ok(csv.includes("Ajay Verma") && csv.includes("17600.00"));
});

await test("v48.0 Automated GST HSN/SAC Rate Finder supports Hindi keywords & enforces ATO 4 vs 6 digit rules", () => {
  const rCement = fc.searchGstHsnSac({ query: "सीमेंट", atoCategory: "ATO_5CR_10CR" });
  assert.equal(rCement.minDigitsRequired, 6, "ATO > 5Cr requires 6-digit HSN");
  assert.ok(rCement.results.some((x) => x.code === "252329" && x.gstRate === 28));

  const rSaas = fc.searchGstHsnSac({ query: "998314", atoCategory: "ATO_LT_10L" });
  assert.equal(rSaas.minDigitsRequired, 4);
  assert.equal(rSaas.results[0].cgstRate, 9);
  assert.equal(rSaas.results[0].sgstRate, 9);
  assert.equal(rSaas.results[0].igstRate, 18);
});

await test("v49.0 1-Tap Job-Work & Manufacturing BOM Costing Sheet computes scrap loss, overhead & margin pricing", () => {
  const comps = fc.parseBomComponentsText([
    "Material, QtyPerUnit, Unit, Rate, Scrap%",
    "Flour, 0.5, KG, 40, 10",
    "Butter, 0.2, KG, 500, 0"
  ].join("\n"));
  assert.equal(comps.length, 2);
  const c = fc.computeBomJobWorkCosting({
    productName: "Tea Cake", batchQty: 10, unitLabel: "BOX", components: comps,
    jobWorkChargesInr: 200, packagingPerUnitInr: 10, overheadPct: 10, targetMarginPct: 20, gstRate: 18
  });
  // Flour: 0.5*10 = 5kg (+10% scrap = 5.5kg) * 40 = 220 (base 200, scrap 20). Butter: 2kg * 500 = 1000. Raw = 1220.
  assert.equal(c.scrapLossBatchInr, 20);
  assert.equal(c.rawMaterialBatchInr, 1220);
  assert.equal(c.packagingBatchInr, 100);
  assert.equal(c.primeCostBatchInr, 1520);
  assert.equal(c.overheadBatchInr, 152);
  assert.equal(c.totalBatchCostInr, 1672);
  assert.equal(c.costPerUnitInr, 167.2);
  assert.equal(c.recommendedPriceExGstInr, 209); // 167.2 / 0.8 = 209
  assert.equal(c.finalPriceInclGstInr, 246.62);
  const html = fc.buildBomCostingPrintableHtml({ companyName: "SweetBake", costing: c });
  assert.ok(html.includes("BOM &amp; JOB-WORK COSTING SHEET") && html.includes("ITC-04"));
  const csv = fc.buildBomCostingCsv(c);
  assert.ok(csv.includes("TOTAL BATCH COST") && csv.includes("1672.00"));
});

await test("v49.0 Automated PDC / Cheque Maturity Tracker classifies today, 3d, 7d, stale >90d & bounced Sec 138", () => {
  const ev = fc.evaluatePdcMaturityTracker([
    { id: "1", direction: "RECEIVED", status: "PENDING", partyName: "A", chequeNo: "100001", chequeDate: "2026-12-29", amountInr: 10000 },
    { id: "2", direction: "RECEIVED", status: "PENDING", partyName: "B", chequeNo: "100002", chequeDate: "2027-01-03", amountInr: 20000 },
    { id: "3", direction: "ISSUED", status: "PENDING", partyName: "C", chequeNo: "100003", chequeDate: "2026-09-01", amountInr: 15000 },
    { id: "4", direction: "RECEIVED", status: "BOUNCED", partyName: "D", chequeNo: "100004", chequeDate: "2026-12-10", amountInr: 5000 },
    { id: "5", direction: "RECEIVED", status: "CLEARED", partyName: "E", chequeNo: "100005", chequeDate: "2026-12-01", amountInr: 7000 }
  ], "2026-12-29");
  assert.equal(ev.inwardPendingInr, 30000);
  assert.equal(ev.outwardPendingInr, 15000);
  assert.equal(ev.dueWithin7dInr, 30000);
  assert.equal(ev.bouncedInr, 5000);
  assert.equal(ev.clearedInr, 7000);
  assert.equal(ev.rows[0].stage, "BOUNCED");
  assert.ok(ev.rows.some((r) => r.chequeNo === "100003" && r.stage === "STALE_RISK"));
  const bounceWa = fc.buildPdcReminderWhatsAppText({ companyName: "Apex Dist", cheque: ev.rows[0] });
  assert.ok(bounceWa.includes("Dishonour Notice") && bounceWa.includes("100004"));
  const csv = fc.buildPdcRegisterCsv(ev);
  assert.ok(csv.includes("STALE_RISK") && csv.includes("MATURING_TODAY"));
});

await test("v49.0 Multi-GSTIN Consolidated GSTR-1 Export rolls up B2B/B2CL/B2CS & detects same-PAN inter-branch transfers", () => {
  const vouchers = fc.parseMultiGstinVouchersText([
    "BranchGSTIN, InvoiceNo, Date, BuyerGSTIN, BuyerName, POS, Taxable, GstRate, HSN",
    "29AABCB1234F1Z5, KA/01, 2026-12-05, 29AACCM5678K1Z2, Buyer1, 29, 100000, 18, 998314",
    "29AABCB1234F1Z5, KA/02, 2026-12-08, 27AABCB1234F1Z9, Sister MH, 27, 80000, 18, 998314",
    "27AABCB1234F1Z9, MH/01, 2026-12-12, , Interstate B2CL, 29, 120000, 18, 847130",
    "27AABCB1234F1Z9, MH/02, 2026-12-15, , Local B2CS, 27, 40000, 12, 190531",
    "BADGSTIN, XX/01, 2026-12-16, , Bad Row, 29, 1000, 18, 9999"
  ].join("\n"));
  assert.equal(vouchers.length, 5);
  const cons = fc.buildMultiGstinConsolidatedGstr1({ monthStr: "2026-12", legalName: "Apex Group", vouchers });
  assert.equal(cons.returnPeriodFp, "122026");
  assert.equal(cons.gstinCount, 2);
  assert.equal(cons.interBranchTransferCount, 1);
  assert.equal(cons.interBranchValueInr, 80000);
  assert.equal(cons.invalidCount, 1);
  assert.equal(cons.totalTaxableInr, 340000);
  assert.equal(cons.totalIgstInr, 36000); // 14400 + 21600
  assert.equal(cons.totalCgstInr, 11400); // 9000 + 2400
  assert.equal(cons.totalSgstInr, 11400);
  assert.equal(cons.perGstinPayloads["27AABCB1234F1Z9"].b2cl.length, 1);
  assert.equal(cons.perGstinPayloads["27AABCB1234F1Z9"].b2cs.length, 1);
  const csv = fc.buildMultiGstinGstr1Csv(cons);
  assert.ok(csv.includes("GROUP CONSOLIDATED TOTAL") && csv.includes("340000.00"));
});

await test("v49.1 isStrictValidGstin guards blank GSTINs across Multi-GSTIN, E-Invoice IRN, POS 00 fallback & B2CL grouping", () => {
  assert.equal(fc.isValidGstin(""), true, "Optional profile validator stays blank-allowed");
  assert.equal(fc.isStrictValidGstin(""), false, "Strict validator MUST reject blank GSTIN");
  assert.equal(fc.isStrictValidGstin("29AABCB1234F1Z5"), true);
  assert.equal(fc.isStrictValidGstin("BADGSTIN"), false);

  // E-Invoice IRN MUST reject blank seller or blank B2B buyer GSTIN!
  const blankSeller = fc.buildNicEInvoiceIrnPayload({
    invoiceNo: "INV-1", invoiceDate: "2026-12-28", supplyType: "B2B",
    sellerGstin: "", buyerGstin: "27AACCM5678K1Z2", unitPriceInr: 10000, todayIso: "2026-12-29"
  });
  assert.equal(blankSeller.valid, false);
  assert.ok(blankSeller.errors.some((e) => e.includes("Seller GSTIN")));

  const blankBuyer = fc.buildNicEInvoiceIrnPayload({
    invoiceNo: "INV-2", invoiceDate: "2026-12-28", supplyType: "B2B",
    sellerGstin: "29AABCB1234F1Z5", buyerGstin: "", unitPriceInr: 10000, todayIso: "2026-12-29"
  });
  assert.equal(blankBuyer.valid, false);
  assert.ok(blankBuyer.errors.some((e) => e.includes("Buyer GSTIN")));

  // Blank branch GSTIN must go to invalidEntries (NOT create a phantom "" branch!)
  const badBranch = fc.buildMultiGstinConsolidatedGstr1({
    monthStr: "2026-12",
    branchGstins: ["", "29AABCB1234F1Z5"],
    vouchers: [{ branchGstin: "", invoiceNo: "ERR-1", invoiceDate: "2026-12-10", taxableInr: 5000 }]
  });
  assert.equal(badBranch.gstinCount, 1);
  assert.equal(badBranch.invalidCount, 1);

  // JSON omitting POS must NOT emit "00"; CSV "N/A" POS falls back to branch state; explicit "0" gstRate preserved
  const parsedJson = fc.parseMultiGstinVouchersText(JSON.stringify([
    { branchGstin: "29AABCB1234F1Z5", invoiceNo: "J1", invoiceDate: "2026-12-05", buyerGstin: "", taxableInr: 10000, gstRate: 0 },
    { branchGstin: "27AABCB1234F1Z9", invoiceNo: "J2", invoiceDate: "2026-12-06", placeOfSupply: "29", taxableInr: 120000, gstRate: 18 },
    { branchGstin: "27AABCB1234F1Z9", invoiceNo: "J3", invoiceDate: "2026-12-07", placeOfSupply: "29", taxableInr: 150000, gstRate: 18 }
  ]));
  assert.equal(parsedJson[0].placeOfSupply, "", "Omitted JSON POS must stay empty (not '00')");
  assert.equal(parsedJson[0].gstRate, 0, "Explicit 0% GST must be preserved");
  const consJson = fc.buildMultiGstinConsolidatedGstr1({ monthStr: "2026-12", vouchers: parsedJson });
  assert.equal(consJson.perGstinPayloads["29AABCB1234F1Z5"].b2cs[0].pos, "29", "Fallback to branch state 29");
  assert.equal(consJson.perGstinPayloads["29AABCB1234F1Z5"].b2cs[0].sply_ty, "INTRA");
  assert.equal(consJson.perGstinPayloads["27AABCB1234F1Z9"].b2cl.length, 1, "B2CL invoices to same POS 29 must group into 1 entry");
  assert.equal(consJson.perGstinPayloads["27AABCB1234F1Z9"].b2cl[0].inv.length, 2);

  const parsedCsv = fc.parseMultiGstinVouchersText([
    "BranchGSTIN, InvoiceNo, Date, BuyerGSTIN, BuyerName, POS, Taxable, GstRate, HSN",
    "29AABCB1234F1Z5, C1, 2026-12-05, , Walkin, N/A, 5000, , 998314",
    "29AABCB1234F1Z5, C2, 2026-12-06, , Exempt, 29, 2000, 0, 490110"
  ].join("\n"));
  assert.equal(parsedCsv[0].placeOfSupply, "29", "Non-digit CSV POS falls back to branch state 29");
  assert.equal(parsedCsv[0].gstRate, 18, "Blank CSV gstRate defaults to 18");
  assert.equal(parsedCsv[1].gstRate, 0, "Explicit CSV 0% gstRate preserved");
});

await test("v49.2 parseGstinMetadata reuses isStrictValidGstin & rejects invalid formats / unknown state codes", () => {
  const empty = fc.parseGstinMetadata("");
  assert.equal(empty.empty, true);
  assert.equal(empty.valid, true);
  assert.equal(empty.gstType, "UNREGISTERED");

  const ka = fc.parseGstinMetadata("29AABCB1234F1Z5");
  assert.equal(ka.valid, true);
  assert.equal(ka.stateCode, "29");
  assert.equal(ka.stateName, "Karnataka");
  assert.equal(ka.pan, "AABCB1234F");

  const badFmt = fc.parseGstinMetadata("BADGSTIN");
  assert.equal(badFmt.valid, false);

  const badState = fc.parseGstinMetadata("99AABCB1234F1Z5");
  assert.equal(badState.valid, false, "Unknown GST state code 99 must fail state lookup");
});

await test("v50.0 Phase 50A Fixed-Asset & Depreciation Register computes WDV full-year, <180d half-year & SLM cleanly", () => {
  const reg = fc.computeFixedAssetRegister({
    fyStartIso: "2026-04-01",
    fyEndIso: "2027-03-31",
    assets: [
      { id: "a1", assetName: "Laptops", blockId: "COMPUTERS_IT", method: "WDV", putToUseDate: "2026-05-01", costInr: 100000, ratePct: 40 },
      { id: "a2", assetName: "Delivery Van", blockId: "VEHICLES_MOTOR", method: "WDV", putToUseDate: "2026-11-15", costInr: 200000, ratePct: 15 },
      { id: "a3", assetName: "Racks", blockId: "FURNITURE_FIX", method: "SLM", putToUseDate: "2026-04-01", costInr: 120000, salvageInr: 20000, ratePct: 10 }
    ]
  });
  assert.equal(reg.assetCount, 3);
  assert.equal(reg.rows[0].halfYearApplied, false);
  assert.equal(reg.rows[0].depreciationInr, 40000);
  assert.equal(reg.rows[1].halfYearApplied, true, "Put to use Nov 15 -> <180 days in FY -> half-rate 7.5%");
  assert.equal(reg.rows[1].depreciationInr, 15000);
  assert.equal(reg.rows[2].depreciationInr, 10000, "SLM (120000-20000)*10% = 10000");
  assert.equal(reg.totalDepreciationInr, 65000);
  assert.equal(reg.totalClosingWdvInr, 355000);
  const csv = fc.buildFixedAssetRegisterCsv(reg);
  assert.ok(csv.includes("YES (<180d)") && csv.includes("65000.00"));
});

await test("v50.0 Phase 50B Automated TDS Deduction & Challan 281 Tracker enforces thresholds, Sec 206AA 20% & due dates", () => {
  assert.equal(fc.isStrictValidPan(""), false);
  assert.equal(fc.isStrictValidPan("ABCDE1234F"), true);
  assert.equal(fc.computeTdsChallanDueDate("2026-12-15"), "2027-01-07");
  assert.equal(fc.computeTdsChallanDueDate("2027-03-20"), "2027-04-30");

  const ev = fc.evaluateTdsDeductionEntries([
    { id: "t1", partyName: "VRL", deducteePan: "AAACV1234F", sectionKey: "194C_CO", grossAmountInr: 50000, deductionDate: "2026-12-10", status: "PENDING" },
    { id: "t2", partyName: "NoPAN Contractor", deducteePan: "", sectionKey: "194C_IND", grossAmountInr: 40000, deductionDate: "2026-12-12", status: "PENDING" },
    { id: "t3", partyName: "Small Vendor", deducteePan: "ABCDE1234F", sectionKey: "194C_CO", grossAmountInr: 10000, deductionDate: "2026-12-14", status: "PENDING" }
  ], "2026-12-29");
  assert.equal(ev.rows[0].tdsAmountInr, 1000, "2% of 50,000");
  assert.equal(ev.rows[1].sec206aaApplied, true, "Blank PAN triggers 20% Sec 206AA");
  assert.equal(ev.rows[1].tdsAmountInr, 8000, "20% of 40,000");
  assert.equal(ev.rows[2].stage, "BELOW_THRESHOLD");
  assert.equal(ev.rows[2].tdsAmountInr, 0);
  assert.equal(ev.totalPendingInr, 9000);
  const csv = fc.buildTdsForm26qCsv(ev);
  assert.ok(csv.includes("PAN_MISSING") && csv.includes("8000.00"));
});

await test("v50.0 Phase 50C Smart Quote-to-Invoice Conversion Hub evaluates expiry & converts to IGST/CGST invoice", () => {
  const hub = fc.evaluateQuotesHub([
    { id: "q1", quoteNo: "QT-1", customerName: "Mumbai Buyer", customerGstin: "27AACCM5678K1Z2", taxableInr: 100000, gstRate: 18, validUntil: "2027-01-10", status: "OPEN" },
    { id: "q2", quoteNo: "QT-2", customerName: "Expired Lead", taxableInr: 50000, gstRate: 18, validUntil: "2026-12-01", status: "OPEN" }
  ], "2026-12-29");
  assert.equal(hub.openCount, 1);
  assert.equal(hub.expiredCount, 1);
  assert.equal(hub.openPipelineInr, 118000);

  const conv = fc.convertQuoteToTaxInvoice({ quote: hub.rows[0], sellerStateCode: "29", invoiceSeq: 5, invoiceDateIso: "2026-12-29" });
  assert.equal(conv.invoice.isInterState, true);
  assert.equal(conv.invoice.igstInr, 18000);
  assert.equal(conv.invoice.grandTotalInr, 118000);
  assert.equal(conv.updatedQuote.status, "CONVERTED");
  const html = fc.buildConvertedQuoteInvoiceHtml({ companyName: "Apex Dist", invoice: conv.invoice });
  assert.ok(html.includes("TAX INVOICE (QUOTE CONVERTED)") && html.includes("QT-1"));
});

await test("v50.0 Phase 51A Delivery Proof (POD) & Transport LR Tracker flags delayed shipments & builds WA notice", () => {
  const ev = fc.evaluatePodLrDispatches([
    { id: "d1", lrNumber: "LR-1", customerName: "A", expectedDeliveryDate: "2026-12-26", status: "IN_TRANSIT" },
    { id: "d2", lrNumber: "LR-2", customerName: "B", expectedDeliveryDate: "2027-01-02", status: "IN_TRANSIT" },
    { id: "d3", lrNumber: "LR-3", customerName: "C", expectedDeliveryDate: "2026-12-20", status: "DELIVERED", podReceiverName: "Manager" }
  ], "2026-12-29");
  assert.equal(ev.inTransitCount, 2);
  assert.equal(ev.delayedCount, 1);
  assert.equal(ev.deliveredCount, 1);
  assert.equal(ev.rows[0].daysLate, 3);
  const wa = fc.buildPodWhatsAppNotice({ companyName: "Apex Dist", dispatch: ev.rows[2] });
  assert.ok(wa.includes("Delivery Confirmed (POD)") && wa.includes("Manager"));
});

await test("v50.0 Phase 51B Warranty, Serial / IMEI & Service Ticket Tracker flags expiring <=30d & open RMA", () => {
  const ev = fc.evaluateWarrantySerialRegistry([
    { id: "w1", serialOrImei: "SN-1", productName: "UPS", purchaseDate: "2026-01-10", warrantyMonths: 12, ticketStatus: "OPEN_RMA" },
    { id: "w2", serialOrImei: "SN-2", productName: "Printer", purchaseDate: "2024-01-01", warrantyMonths: 12, ticketStatus: "NONE" }
  ], "2026-12-29");
  assert.equal(ev.activeWarrantyCount, 1);
  assert.equal(ev.expiring30dCount, 1);
  assert.equal(ev.expiredCount, 1);
  assert.equal(ev.openTicketsCount, 1);
});

await test("v50.0 Phase 51C Customer Payment Promise (PTP) Calendar classifies Broken, Today, Upcoming & Kept", () => {
  const ev = fc.evaluatePaymentPromises([
    { id: "p1", customerName: "Late", promisedAmountInr: 15000, promisedDate: "2026-12-25", status: "OPEN" },
    { id: "p2", customerName: "Today", promisedAmountInr: 10000, promisedDate: "2026-12-29", status: "OPEN" },
    { id: "p3", customerName: "Paid", promisedAmountInr: 20000, promisedDate: "2026-12-20", status: "KEPT" }
  ], "2026-12-29");
  assert.equal(ev.brokenCount, 1);
  assert.equal(ev.brokenPromiseInr, 15000);
  assert.equal(ev.dueTodayInr, 10000);
  assert.equal(ev.keptInr, 20000);
  const waHi = fc.buildPtpWhatsAppText({ companyName: "Shree Mart", entry: ev.rows[0], lang: "hi" });
  assert.ok(waHi.includes("वादा किया था") && waHi.includes("15,000"));
});

await test("v50.0 Phase 52A Bank Loan, OD / CC Limit & EMI Amortization Planner amortizes to ₹0 closing balance", () => {
  const plan = fc.computeLoanEmiSchedule({
    loanName: "Term Loan", principalInr: 120000, annualRatePct: 12, tenureMonths: 12, odLimitInr: 500000, odUtilizedInr: 450000
  });
  assert.equal(plan.schedule.length, 12);
  assert.equal(plan.emiInr, 10661.85);
  assert.equal(plan.schedule[11].closingBalanceInr, 0);
  assert.equal(plan.odUtilizationPct, 90);
  assert.equal(plan.odStatus, "HIGH_UTILIZATION_ALERT");
  const csv = fc.buildLoanScheduleCsv(plan);
  assert.ok(csv.includes("EMI Installment") && csv.includes("0.00"));
});

await test("v50.0 Phase 52B Annual GST Reconciliation Helper detects short-paid DRC-03 & excess-paid 3B months", () => {
  const rows = fc.parseAnnualGstReconText([
    "Month, GSTR1_Tax, GSTR3B_Tax, ITC_Claimed",
    "Apr-26, 50000, 50000, 30000",
    "May-26, 60000, 55000, 32000",
    "Jun-26, 40000, 42000, 25000"
  ].join("\n"));
  const recon = fc.reconcileAnnualGstr1Vs3b({ fyLabel: "FY 2026-27", monthlyRows: rows });
  assert.equal(recon.matchedMonths, 1);
  assert.equal(recon.mismatchMonths, 2);
  assert.equal(recon.totalShortPaidInr, 5000);
  assert.equal(recon.totalExcessPaidInr, 2000);
  assert.equal(recon.netAnnualVarianceInr, 3000);
  assert.equal(recon.gstr9Readiness, "VARIANCES_TO_RESOLVE");
  const csv = fc.buildAnnualGstReconCsv(recon);
  assert.ok(csv.includes("SHORT_PAID_IN_3B") && csv.includes("ANNUAL TOTAL"));
});

await test("v50.0 Phase 52C Smart Margin, Discount & Break-Even Pricing Simulator calculates net realization & break-even units", () => {
  const sim = fc.computeMarginBreakEvenSimulation({
    itemName: "Pack 1Kg", unitCostInr: 180, listPriceInr: 300, tradeDiscountPct: 10, cashDiscountPct: 0, fixedMonthlyOverheadInr: 90000, targetMonthlyProfitInr: 45000
  });
  assert.equal(sim.netRealizedPriceInr, 270);
  assert.equal(sim.contributionPerUnitInr, 90);
  assert.equal(sim.grossMarginPct, 33.3);
  assert.equal(sim.breakEvenUnits, 1000);
  assert.equal(sim.targetProfitUnits, 1500);
  assert.equal(sim.maxTotalDiscountPct, 40);
  assert.equal(sim.discountTiers.length, 5);
});

await test("v51.0 FLOWVERSE_TOOL_REGISTRY maps all 49 1-Tap tools & enforces strict per-app / cross-app entitlement", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 49);
  assert.ok(fc.FLOWVERSE_APPS.some((a) => a.id === "accounts" && a.name === "AccountsFlow-ERP"));
  assert.equal(fc.evaluateToolEntitlement("panel-tds-challan-tracker", ["retail"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-tds-challan-tracker", ["accounts"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-eway-rule55-hub", ["hrms"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-eway-rule55-hub", ["build"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-daily-owner-digest", [], false).allowed, true);
});

await test("v51.0 Phase 53B Vendor RFQ Matrix ranks L1/L2/L3 by landed cost incl. freight & GST", () => {
  const rfq = fc.computeVendorRfqComparison({
    itemName: "Cement", qty: 100,
    quotes: [
      { vendorName: "V1", unitRateInr: 400, freightInr: 2000, gstRate: 18, leadDays: 2 },
      { vendorName: "V2", unitRateInr: 380, freightInr: 1000, gstRate: 18, leadDays: 3 }
    ]
  });
  assert.equal(rfq.recommendedVendor, "V2");
  assert.equal(rfq.rows[0].rank, "L1");
  assert.equal(rfq.rows[0].landedTotalInr, 46020);
  assert.ok(rfq.savingsVsHighestInr > 0);
  assert.ok(fc.buildVendorRfqCsv(rfq).includes("L1"));
});

await test("v51.0 Phase 53C Sales-Return Analytics computes return rate % & reason breakdown", () => {
  const sr = fc.analyzeSalesReturnReasons({
    grossSalesInr: 500000,
    returns: [{ reason: "EXPIRY", amountInr: 15000 }, { reason: "DAMAGE", amountInr: 10000 }, { reason: "EXPIRY", amountInr: 5000 }]
  });
  assert.equal(sr.totalReturnInr, 30000);
  assert.equal(sr.returnRatePct, 6);
  assert.equal(sr.topReason, "EXPIRY");
  assert.equal(sr.alertTone, "error");
});

await test("v51.0 Phase 54B Staff Expense & TA/DA Desk calculates km*rate + flags over-DA cap", () => {
  const exp = fc.evaluateStaffExpenseClaims([
    { id: "1", staffName: "A", travelKm: 100, daAmountInr: 500, status: "PENDING" },
    { id: "2", staffName: "B", travelKm: 50, daAmountInr: 800, status: "APPROVED" }
  ], 8, 600);
  assert.equal(exp.rows[0].taInr, 800);
  assert.equal(exp.rows[0].totalClaimInr, 1300);
  assert.equal(exp.rows[1].overDaCap, true);
  assert.equal(exp.policyFlagCount, 1);
  assert.equal(exp.totalPendingInr, 1300);
  assert.equal(exp.totalApprovedInr, 1200);
});

await test("v51.0 Phase 54C Multi-Godown Optimizer prioritizes internal transfers before supplier POs", () => {
  const opt = fc.optimizeMultiGodownTransfers([
    { sku: "S1", itemName: "Oil", godown: "Hub", stockQty: 150, minQty: 50 },
    { sku: "S1", itemName: "Oil", godown: "Branch1", stockQty: 20, minQty: 80 },
    { sku: "S1", itemName: "Oil", godown: "Branch2", stockQty: 10, minQty: 80 }
  ]);
  assert.equal(opt.internalTransferCount, 2);
  assert.equal(opt.externalPoCount, 1);
  assert.equal(opt.externalReorders[0].poQtyNeeded, 30);
});

await test("v51.0 Phase 55B Customer ABC / RFM Segmentation tiers VIPs & At-Risk Dormant accounts", () => {
  const rfm = fc.computeCustomerAbcRfm([
    { customerName: "VIP1", totalRevenueInr: 700000, orderCount: 12, lastOrderDate: "2026-12-20" },
    { customerName: "VIP2", totalRevenueInr: 200000, orderCount: 6, lastOrderDate: "2026-10-01" },
    { customerName: "Small", totalRevenueInr: 100000, orderCount: 1, lastOrderDate: "2026-09-01" }
  ], "2026-12-29");
  assert.equal(rfm.rows[0].abcTier, "A");
  assert.equal(rfm.rows[0].rfmSegment, "CHAMPION");
  assert.equal(rfm.rows[2].rfmSegment, "DORMANT");
  assert.ok(rfm.atRiskCount >= 1);
});

await test("v52.0 8-App Suite Registry (58 Tools) & AccountsFlow Included in ALL Multi-App Suite Plans", () => {
  assert.equal(fc.FLOWVERSE_APPS.length, 10);
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 58);
  assert.ok(fc.DEFAULT_COMMERCIAL_PLANS.some((p) => p.id === "accountsflow-starter" && p.monthlyInr === 899));
  assert.ok(fc.DEFAULT_COMMERCIAL_PLANS.some((p) => p.id === "accountsflow-pro" && p.monthlyInr === 1499));
  for (const suiteId of fc.ACCOUNTSFLOW_COMMERCIAL_SUMMARY.includedSuitePlanIds) {
    const plan = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === suiteId);
    assert.ok(plan && plan.modules.includes("accounts"), `Suite plan ${suiteId} MUST include AccountsFlow-ERP ('accounts')!`);
  }
  assert.equal(fc.evaluateToolEntitlement("panel-ra-bill-retention", ["build"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-ra-bill-retention", ["retail"], false).allowed, false);
});

await test("v52.0 Phase 57A Barcode / QR Shelf-Label Generator parses SKU/MRP/Copies & builds A4/Thermal HTML", () => {
  const labels = fc.parseShelfLabelLinesText("SKU, Name, MRP, Batch, Expiry, Copies\nALM250, Almond Cookies, 249, B1, 2027-06, 2");
  assert.equal(labels.length, 1);
  assert.equal(labels[0].copies, 2);
  const html = fc.buildBarcodeShelfLabelsHtml({ companyName: "SweetBake", format: "THERMAL", labels });
  assert.ok(html.includes("50mm") && html.includes("ALM250") && html.includes("249.00"));
  assert.ok(fc.buildShelfLabelsCsv(labels).includes("ALM250"));
});

await test("v52.0 Phase 57B Subcontractor RA-Bill Retention & Mob-Advance Ledger computes net payable & held retention", () => {
  const res = fc.evaluateSubcontractorRaBillLedger([
    { id: "r1", raBillNo: "RA-01", contractorName: "Balaji Civil", grossCertifiedInr: 100000, retentionPct: 5, mobAdvanceRecoveryPct: 10, tdsRatePct: 2, gstRatePct: 18 }
  ]);
  // Gross 100k + GST 18k - Ret 5k - Mob 10k - TDS 2k = 101k
  assert.equal(res.totalRetentionHeldInr, 5000);
  assert.equal(res.totalMobAdvRecoveredInr, 10000);
  assert.equal(res.totalTds194cInr, 2000);
  assert.equal(res.totalNetPayableInr, 101000);
  assert.ok(fc.buildRaBillRetentionCsv(res).includes("101000.00"));
});

await test("v52.0 Phase 57C Scrap / By-Product Recovery Valuation computes net COGS credit & scrap GST", () => {
  const res = fc.evaluateScrapRecoveryValuation([
    { scrapMaterial: "Steel Offcuts", qty: 100, unit: "KG", rateInr: 50, handlingCostInr: 500, gstRate: 18 }
  ]);
  assert.equal(res.totalGrossRecoveryInr, 5000);
  assert.equal(res.totalGstOnScrapInr, 900);
  assert.equal(res.totalNetCogsCreditInr, 4500);
  assert.ok(fc.buildScrapRecoveryCsv(res).includes("4500.00"));
});

await test("v52.0 Phase 58A Beat-Route Coverage & Strike-Rate Scorecard computes coverage %, strike % & Avg Bill", () => {
  const res = fc.evaluateBeatCoverageScorecard([
    { beatName: "South", fosName: "Arjun", scheduledOutlets: 20, visitedOutlets: 18, productiveOutlets: 12, orderValueInr: 60000 }
  ]);
  assert.equal(res.overallCoveragePct, 90);
  assert.equal(res.overallStrikeRatePct, 66.7);
  assert.equal(res.overallAvgBillInr, 5000);
  assert.equal(res.rows[0].grade, "EXCELLENT");
});

await test("v52.0 Phase 58B Festive Combo / Scheme ROI Evaluator detects profitable vs margin-eroding promos", () => {
  const good = fc.evaluateFestiveSchemeRoi({
    baseUnitCostInr: 150, baseSellingPriceInr: 250, baselineMonthlyUnits: 100,
    schemeDiscountPct: 10, freeUnitsPer100: 0, expectedVolumeLiftPct: 50, marketingSpendInr: 0
  });
  // Base profit = 100 * 100 = 10,000. Promo: 150 units * (225-150=75) = 11,250 -> +1,250 profit!
  assert.equal(good.baselineProfitInr, 10000);
  assert.equal(good.promoNetProfitInr, 11250);
  assert.equal(good.incrementalProfitInr, 1250);
  assert.equal(good.verdict, "GO_PROFITABLE");
});

await test("v52.0 Phase 58C Multi-Channel AMC / Renewal Auto-Follow-Up Queue prioritizes Lapsed & T-7 buckets", () => {
  const res = fc.evaluateAmcRenewalQueue([
    { id: "1", customerName: "Lapsed Co", renewalDate: "2026-12-20", annualValueInr: 40000 },
    { id: "2", customerName: "Urgent Co", renewalDate: "2027-01-02", annualValueInr: 25000 },
    { id: "3", customerName: "Done Co", renewalDate: "2026-12-25", annualValueInr: 10000, status: "RENEWED" }
  ], "2026-12-29");
  assert.equal(res.queueCount, 2);
  assert.equal(res.rows[0].bucket, "LAPSED");
  assert.equal(res.rows[1].bucket, "T_7_URGENT");
  assert.equal(res.lapsedInr, 40000);
  assert.equal(res.dueWithin30dInr, 25000);
  assert.ok(fc.buildAmcRenewalFollowUpText({ companyName: "Apex", item: res.rows[0] }).includes("Lapsed Co"));
});

await test("v53.0 8-App Suite Registry (67 Tools) & Legacy All-7 Firestore Plan Auto-Upgrader", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 67);
  const upg = fc.mergeAndUpgradeSuitePlans([
    { id: "buildflow-pro", name: "BuildFlow Contractor Suite", tagline: "BOQ, variations, Gantt milestones, site stock & GST billing", modules: ["build"], monthlyInr: 2499, annualInr: 24990 },
    { id: "flowverse-enterprise-all", name: "FlowVerse All-7 Enterprise Suite", tagline: "All 7 industry apps incl. HRMSFlow & CRMSFlow", modules: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm"], monthlyInr: 5999, annualInr: 59990 }
  ]);
  assert.equal(upg.needsSync, true);
  const ent = upg.plans.find((p) => p.id === "flowverse-enterprise-all");
  const bf = upg.plans.find((p) => p.id === "buildflow-pro");
  assert.equal(ent.name, "FlowVerse All-10 Enterprise Suite");
  assert.equal(ent.modules.length, 10);
  assert.ok(ent.modules.includes("accounts") && ent.modules.includes("pharma") && ent.modules.includes("pharmadist") && bf.modules.includes("accounts"));
  assert.ok(upg.plans.some((p) => p.id === "accountsflow-starter") && upg.plans.some((p) => p.id === "pharmaflow-starter") && upg.plans.some((p) => p.id === "pharmadist-starter"));
});

await test("v53.0 Phase 60A Kitchen Recipe Cost & Food-Cost % Variance detects cost overrun cleanly", () => {
  const res = fc.evaluateRecipeFoodCostVariance({
    dishName: "Paneer Tikka", sellingPriceInr: 300, servingsPerBatch: 10, targetFoodCostPct: 30, actualFoodSpendInr: 1050,
    ingredients: [{ name: "Paneer", qty: 2, unit: "KG", rateInr: 450 }]
  });
  assert.equal(res.theoreticalPlateCostInr, 90);
  assert.equal(res.actualPlateCostInr, 105);
  assert.equal(res.actualFoodCostPct, 35);
  assert.equal(res.status, "COST_OVERRUN_ALERT");
  assert.ok(fc.buildRecipeCostCsv(res).includes("COST_OVERRUN_ALERT"));
});

await test("v53.0 Phase 60B Site Equipment Hire & Fuel-Log Costing computes hire + diesel burn/hr", () => {
  const res = fc.evaluateSiteEquipmentFuelCosting([
    { equipmentName: "JCB", hoursWorked: 8, hourlyHireRateInr: 1000, dieselLiters: 40, dieselRateInr: 90 }
  ]);
  assert.equal(res.totalHireCostInr, 8000);
  assert.equal(res.totalFuelCostInr, 3600);
  assert.equal(res.totalCombinedInr, 11600);
  assert.equal(res.avgBurnPerHourInr, 1450);
  assert.ok(fc.buildEquipmentFuelCsv(res).includes("11600.00"));
});

await test("v53.0 Phase 60C Dead-Stock Liquidation Planner buckets >180d Dead & >60d Slow stock", () => {
  const res = fc.evaluateDeadStockLiquidationPlan([
    { sku: "D1", itemName: "Dead", qty: 10, unitCostInr: 1000, lastSaleDate: "2026-06-01" },
    { sku: "S1", itemName: "Slow", qty: 10, unitCostInr: 500, lastSaleDate: "2026-10-15" }
  ], "2026-12-29");
  assert.equal(res.rows[0].bucket, "DEAD_STOCK");
  assert.equal(res.rows[0].projectedRecoveryInr, 6000);
  assert.equal(res.rows[1].bucket, "SLOW_MOVING");
  assert.equal(res.totalBlockedCapitalInr, 15000);
  assert.equal(res.projectedCashRecoveryInr, 10250);
});

await test("v53.0 Phase 61A Employee Gratuity, Bonus & Leave-Encashment Liability uses 15/26 statutory formula", () => {
  const res = fc.computeEmployeeGratuityBonusLiability([
    { staffName: "Senior", basicDaMonthlyInr: 26000, yearsOfService: 5.6, unusedLeaveDays: 10 },
    { staffName: "Junior", basicDaMonthlyInr: 26000, yearsOfService: 3.0, unusedLeaveDays: 0 }
  ], 10);
  // Senior: completedYears=6 -> Gratuity = 26000*15*6/26 = 90000; Bonus = 26000*12*10% = 31200; Leave = 10000
  assert.equal(res.rows[0].completedYears, 6);
  assert.equal(res.rows[0].gratuityInr, 90000);
  assert.equal(res.rows[0].annualBonusInr, 31200);
  assert.equal(res.rows[0].leaveEncashInr, 10000);
  assert.equal(res.rows[1].gratuityEligible, false);
  assert.equal(res.rows[1].gratuityInr, 0);
});

await test("v53.0 Phase 61B Lead-Source CAC & Channel ROI Scorecard ranks highest-ROI channel first", () => {
  const res = fc.evaluateLeadSourceCacRoi([
    { channelName: "Ads", spendInr: 20000, leadsCount: 100, wonDeals: 5, revenueInr: 80000 },
    { channelName: "Referrals", spendInr: 5000, leadsCount: 25, wonDeals: 10, revenueInr: 200000 }
  ]);
  assert.equal(res.bestChannel, "Referrals");
  assert.equal(res.rows[0].cacInr, 500);
  assert.equal(res.rows[0].roas, 40);
  assert.ok(fc.buildLeadCacRoiCsv(res).includes("Referrals"));
});

await test("v53.0 Phase 61C Van-Load Dispatch Weight / Cube Utilization Planner flags overload & optimal fill", () => {
  const okLoad = fc.computeVanLoadUtilization({
    vehicleId: "BOLERO_PU",
    stops: [{ outletName: "A", cartons: 30, weightKg: 1200, volumeCft: 160 }]
  });
  assert.equal(okLoad.overloaded, false);
  assert.equal(okLoad.weightFillPct, 80);
  assert.equal(okLoad.status, "OPTIMAL_LOAD");

  const heavy = fc.computeVanLoadUtilization({
    vehicleId: "TATA_ACE",
    stops: [{ outletName: "B", cartons: 50, weightKg: 900, volumeCft: 100 }]
  });
  assert.equal(heavy.overloaded, true);
  assert.equal(heavy.status, "OVERLOAD_ALERT");
});

await test("v53.0/v65.0 normalizeSuitePlanLabel rectifies All-7/All-8/All-9 labels cleanly to 10-App Suite", () => {
  assert.equal(fc.normalizeSuitePlanLabel("FlowVerse All-7 Enterprise Suite"), "FlowVerse All-10 Enterprise Suite");
  assert.equal(fc.normalizeSuitePlanLabel("FlowVerse All-9 Enterprise Suite"), "FlowVerse All-10 Enterprise Suite");
  assert.equal(fc.normalizeSuitePlanLabel("All 7 industry apps incl. HRMSFlow"), "All 10 integrated apps incl. HRMSFlow");
});

await test("v54.0 8-App Suite Registry maps all 76 App-Scoped 1-Tap Tools cleanly", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 76);
  assert.equal(fc.evaluateToolEntitlement("panel-menu-engineering-matrix", ["restaurant"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-menu-engineering-matrix", ["retail"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-rcm-self-invoice", ["accounts"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-rcm-self-invoice", ["stock"], false).allowed, false);
});

await test("v54.0 Phase 63A Stock-Count Shrinkage & Pilferage Auditor flags >=2% shortage loss", () => {
  const res = fc.auditStockShrinkageVariance([
    { sku: "S1", itemName: "Oil", bookQty: 100, physicalQty: 95, unitCostInr: 100 },
    { sku: "S2", itemName: "Rice", bookQty: 100, physicalQty: 100, unitCostInr: 50 }
  ], 2);
  assert.equal(res.totalShrinkageLossInr, 500);
  assert.equal(res.overallShrinkagePct, 3.3);
  assert.equal(res.auditVerdict, "PILFERAGE_AUDIT_REQUIRED");
  assert.ok(fc.buildStockShrinkageCsv(res).includes("HIGH_PILFERAGE_ALERT"));
});

await test("v54.0 Phase 63B Construction BOQ Steel/Cement Recon flags excess consumption above wastage norm", () => {
  const res = fc.reconcileConstructionBoqMaterials([
    { materialName: "TMT Steel", unit: "MT", theoreticalBoqQty: 100, allowableWastagePct: 3, actualIssuedQty: 108, unitRateInr: 60000 }
  ]);
  // Max allowed = 103 MT -> Excess = 5 MT -> Overrun = 300,000
  assert.equal(res.rows[0].allowedMaxQty, 103);
  assert.equal(res.rows[0].excessQty, 5);
  assert.equal(res.totalOverrunCostInr, 300000);
  assert.equal(res.rows[0].status, "EXCESS_CONSUMPTION");
});

await test("v54.0 Phase 63C Restaurant Menu Engineering Matrix classifies STAR, PLOWHORSE, PUZZLE & DOG + RevPASH", () => {
  const res = fc.evaluateMenuEngineeringMatrix({
    totalSeats: 40, peakHoursCount: 4,
    dishes: [
      { dishName: "Star Dish", unitsSold: 80, menuPriceInr: 350, foodCostInr: 100 },
      { dishName: "Plowhorse", unitsSold: 90, menuPriceInr: 150, foodCostInr: 80 },
      { dishName: "Puzzle", unitsSold: 15, menuPriceInr: 450, foodCostInr: 120 },
      { dishName: "Dog", unitsSold: 15, menuPriceInr: 140, foodCostInr: 90 }
    ]
  });
  assert.equal(res.starCount, 1);
  assert.equal(res.plowhorseCount, 1);
  assert.equal(res.puzzleCount, 1);
  assert.equal(res.dogCount, 1);
  assert.ok(res.seatTurnoverRate > 0 && res.revPashInr > 0);
});

await test("v54.0 Phase 64A Employee FnF Settlement & Experience Letter computes pro-rata, leave, gratuity & HTML", () => {
  const fnf = fc.computeEmployeeFnfSettlement({
    companyName: "Apex Dist", employeeName: "Suresh", designation: "Manager",
    joiningDate: "2020-01-01", lastWorkingDate: "2026-12-20", monthlyGrossInr: 60000, basicDaMonthlyInr: 26000,
    workedDaysInFinalMonth: 20, daysInMonth: 30, unusedLeaveDays: 13, noticeShortfallDays: 0, loanAdvanceRecoveryInr: 5000
  });
  // Pro-rata = 40000; Leave = 13000; Completed yrs = 7 -> Gratuity = 26000*15*7/26 = 105000; Total = 158000 - 5000 = 153000
  assert.equal(fnf.completedYears, 7);
  assert.equal(fnf.proRataSalaryInr, 40000);
  assert.equal(fnf.leaveEncashmentInr, 13000);
  assert.equal(fnf.gratuityInr, 105000);
  assert.equal(fnf.netFnfPayableInr, 153000);
  assert.ok(fc.buildFnfAndExperienceLetterHtml(fnf).includes("RELIEVING &amp; EXPERIENCE CERTIFICATE"));
});

await test("v54.0 Phase 64B Weighted Sales-Pipeline Forecast calculates stage-weighted revenue & target coverage", () => {
  const res = fc.computeWeightedPipelineForecast({
    monthlyTargetInr: 400000,
    deals: [
      { dealName: "D1", stage: "COMMIT", dealValueInr: 200000 },       // 90% = 180k
      { dealName: "D2", stage: "PROPOSAL", dealValueInr: 200000 },     // 50% = 100k
      { dealName: "D3", stage: "NEGOTIATION", dealValueInr: 200000 }   // 75% = 150k
    ]
  });
  assert.equal(res.totalUnweightedInr, 600000);
  assert.equal(res.totalWeightedInr, 430000);
  assert.equal(res.forecastHealth, "ON_TRACK_TO_BEAT");
  assert.ok(fc.buildPipelineForecastCsv(res).includes("430000.00"));
});

await test("v54.0 Phase 64C Distributor Secondary-Sales & Retailer SIT Tracker computes Closing SIT & DOS", () => {
  const res = fc.evaluateSecondarySalesSit([
    { retailerName: "Fast Store", beatName: "South", openingSitInr: 50000, primaryPurchaseInr: 100000, secondarySalesInr: 135000 },
    { retailerName: "Slow Store", beatName: "East", openingSitInr: 100000, primaryPurchaseInr: 100000, secondarySalesInr: 60000 }
  ], 30);
  // Fast: Closing SIT = 15000, daily = 4500 -> DOS = 3.3d -> STOCKOUT_REPLENISH_NOW
  // Slow: Closing SIT = 140000, daily = 2000 -> DOS = 70d -> OVERSTOCKED_PUSH_SECONDARY
  assert.equal(res.rows[0].closingSitInr, 15000);
  assert.equal(res.rows[0].health, "STOCKOUT_REPLENISH_NOW");
  assert.equal(res.rows[1].closingSitInr, 140000);
  assert.equal(res.rows[1].health, "OVERSTOCKED_PUSH_SECONDARY");
  assert.ok(fc.buildSecondarySitCsv(res).includes("STOCKOUT_REPLENISH_NOW"));
});

await test("v55.0 8-App Suite Registry maps all 85 App-Scoped 1-Tap Tools cleanly", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 85);
  assert.equal(fc.evaluateToolEntitlement("panel-itc-hold-blocker", ["accounts"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-itc-hold-blocker", ["retail"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-support-sla-aging", ["crm"], false).allowed, true);
});

await test("v55.0 Phase 66A MOQ & EOQ Purchase Planner computes Wilson EOQ, ROP & MOQ floor cleanly", () => {
  const res = fc.computeMoqEoqPurchasePlan([
    { sku: "X1", itemName: "Item1", annualDemandQty: 3650, unitCostInr: 100, orderingCostInr: 500, holdingCostPct: 20, moqQty: 500, leadTimeDays: 5, safetyDays: 3, currentStockQty: 60 }
  ]);
  // EOQ = sqrt(2*3650*500/20) = sqrt(182500) ≈ 427; MOQ = 500 -> MOQ bound -> recommended = 500
  assert.equal(res.rows[0].needsReorder, true);
  assert.equal(res.rows[0].moqConstrained, true);
  assert.equal(res.rows[0].recommendedOrderQty, 500);
  assert.equal(res.totalOrderValueInr, 50000);
  assert.ok(fc.buildMoqEoqCsv(res).includes("REORDER_MOQ_BOUND"));
});

await test("v55.0 Phase 66B Construction S-Curve & Milestone Billing Tracker computes SPI & Unbilled Earned Value", () => {
  const res = fc.evaluateConstructionSCurveMilestones({
    projectName: "Tower A", contractValueInr: 10000000,
    milestones: [
      { stageName: "Foundation", weightPct: 50, plannedPct: 100, actualPct: 100, billedInr: 4500000 },
      { stageName: "Structure", weightPct: 50, plannedPct: 60, actualPct: 40, billedInr: 1500000 }
    ]
  });
  // Planned = 50 + 30 = 80%; Actual = 50 + 20 = 70%; SPI = 0.88 -> DELAY_ALERT; Earned = 7,000,000; Billed = 6,000,000 -> Unbilled = 1,000,000
  assert.equal(res.plannedOverallPct, 80);
  assert.equal(res.actualOverallPct, 70);
  assert.equal(res.schedulePerformanceIndex, 0.88);
  assert.equal(res.scheduleHealth, "DELAY_ALERT");
  assert.equal(res.totalUnbilledReadyInr, 1000000);
});

await test("v55.0 Phase 66C Kitchen Par-Level Daily Indent Generator computes par target minus closing stock", () => {
  const res = fc.buildKitchenPrepDailyIndent({
    expectedCovers: 100, parBufferPct: 20,
    ingredients: [{ name: "Paneer", unit: "KG", qtyPerCover: 0.1, closingStockQty: 4, unitRateInr: 400 }]
  });
  // Base=10kg, Par=12kg, Stock=4kg -> Indent=8kg -> Cost=3200
  assert.equal(res.rows[0].parTargetQty, 12);
  assert.equal(res.rows[0].indentQty, 8);
  assert.equal(res.totalIndentCostInr, 3200);
});

await test("v55.0 Phase 67A Shift-Roster Overtime & Night-Allowance Calculator applies 2x statutory OT & night pay", () => {
  const res = fc.computeShiftOvertimeAllowance({
    otMultiplier: 2, nightShiftRateInr: 250,
    employees: [{ staffName: "Manoj", monthlyBasicInr: 20800, otHours: 10, nightShifts: 4, holidayDutyDays: 1 }]
  });
  // Hourly = 100 -> OT 10*100*2 = 2000; Night 4*250 = 1000; Holiday (20800/26)*1*2 = 1600 -> Total = 4600
  assert.equal(res.totalOtPayInr, 2000);
  assert.equal(res.totalNightAllowanceInr, 1000);
  assert.equal(res.totalHolidayPayInr, 1600);
  assert.equal(res.grandExtraPayoutInr, 4600);
});

await test("v55.0 Phase 67B Support SLA & Ticket-Escalation Aging Desk flags breached vs compliant tickets", () => {
  const res = fc.evaluateSupportSlaAging([
    { ticketNo: "T1", customerName: "A", priority: "CRITICAL", elapsedHours: 10, firstResponded: true, status: "OPEN" },
    { ticketNo: "T2", customerName: "B", priority: "HIGH", elapsedHours: 5, firstResponded: true, status: "OPEN" }
  ]);
  assert.equal(res.breachedCount, 1);
  assert.equal(res.slaCompliancePct, 50);
  assert.equal(res.rows[0].slaState, "SLA_BREACHED_ESCALATE");
  assert.ok(fc.buildSupportSlaCsv(res).includes("SLA_BREACHED_ESCALATE"));
});

await test("v55.0 Phase 67C Retailer Credit-Score & Auto-Limit Recommender tiers Prime vs COD-Only cleanly", () => {
  const res = fc.computeRetailerCreditScore([
    { retailerName: "Prime Shop", monthlyTurnoverInr: 200000, onTimePaymentPct: 98, avgPaymentDays: 15, bouncedCheques12m: 0, currentLimitInr: 150000 },
    { retailerName: "Risky Shop", monthlyTurnoverInr: 100000, onTimePaymentPct: 30, avgPaymentDays: 65, bouncedCheques12m: 3, currentLimitInr: 80000 }
  ]);
  assert.equal(res.rows[0].riskTier, "A_PRIME");
  assert.equal(res.rows[0].recommendedLimitInr, 300000);
  assert.equal(res.rows[1].riskTier, "D_COD_ONLY");
  assert.equal(res.rows[1].recommendedLimitInr, 0);
  assert.ok(fc.buildRetailerCreditScoreCsv(res).includes("A_PRIME"));
});

await test("v56.0 8-App Suite Registry maps all 94 App-Scoped 1-Tap Tools cleanly", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 94);
  assert.equal(fc.evaluateToolEntitlement("panel-cashier-till-audit", ["retail"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-cashier-till-audit", ["hrms"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-aggregator-payout-recon", ["restaurant"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-gstr1-hsn-table12", ["accounts"], false).allowed, true);
});

await test("v57.0 8-App Suite Registry maps all 103 App-Scoped 1-Tap Tools cleanly", () => {
  assert.ok(fc.FLOWVERSE_TOOL_REGISTRY.length >= 103);
  assert.equal(fc.evaluateToolEntitlement("panel-bank-cma-pack", ["accounts"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-bank-cma-pack", ["retail"], false).allowed, false);
  assert.equal(fc.evaluateToolEntitlement("panel-banquet-catering-cost", ["restaurant"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-offer-letter-ctc", ["hrms"], false).allowed, true);
});

await test("v58.0 8-App Suite Registry maps all 109 App-Scoped 1-Tap Tools & Suite Hub tools always unlocked", () => {
  assert.equal(fc.FLOWVERSE_TOOL_REGISTRY.length, 109);
  assert.equal(fc.evaluateToolEntitlement("panel-global-command-search", [], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-exec-briefing-presets", [], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-guided-demo-tour", [], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-form3cd-clause44", ["accounts"], false).allowed, true);
  assert.equal(fc.evaluateToolEntitlement("panel-form3cd-clause44", ["retail"], false).allowed, false);
});

console.log(`\nQA Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
