#!/usr/bin/env node
/**
 * FlowVerse Pre-Deploy Quality, Isolation & Security Gate (v67.0.0)
 * Validates JS syntax across customer + separate vendor portals, portal isolation,
 * workflow YAML + bash -n integrity, guard security invariants, and firestore.rules safety.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { validateWorkflowYamlContent } from "./validate-workflow-sync.mjs";

const ROOT = process.cwd();
let failures = 0;

function fail(msg) {
  console.error("::error::" + msg);
  failures += 1;
}

// 1. Verify JS module syntax using Node's native parser
for (const rel of [
  "console/firebase-config.js",
  "console/flowverse-guard.js",
  "console/flowverse-ux-helper.js",
  "console/flowverse-offline-queue.js",
  "console/flowverse-module-bridge.js",
  "console/flowverse-realtime-sync.js",
  "console/gst-filing-pack.js",
  "console/flowverse-voice-actions.js",
  "console/qr-svg.js",
  "console/sw.js",
  "console/tally-busy-xml.js",
  "console/flowverse-storage-scope.js",
  "console/app.js",
  "console/practice-sandbox.js",
  "console/shared-masters.js",
  "console/show-me-how.js",
  "console/provisioning-engine.js",
  "console/backup-restore.js",
  "vendor/vendor.js",
  "vendor/vendor-billing.js",
  "vendor/vendor-launch.js",
  "vendor/vendor-reports.js",
  "restaurant/qr-svg.js",
  "restaurant/thermal-print.js",
  "restaurant/gst-engine.js",
  "restaurant/offline-sync.js",
  "restaurant/qr-menu.js",
  "stock/stock-engine.js",
  "stock/integrations.js",
  "build/build-engine.js",
  "distribution/dms-engine.js",
  "distribution/dms-integrations.js",
  "retail/retail-engine.js",
  "retail/barcode-scanner.js",
  "scripts/assemble.mjs",
  "scripts/deploy-firestore-rules.mjs",
  "scripts/unify-child-repos.mjs",
  "scripts/inspect-child-repos.mjs",
  "scripts/verify-live-flowverse.mjs",
  "scripts/test-customer-console.mjs",
  "scripts/test-vendor-console.mjs",
  "scripts/test-restaurantflow.mjs",
  "scripts/test-stockflow.mjs",
  "scripts/test-stockflow-firestore.mjs",
  "scripts/test-buildflow.mjs",
  "scripts/test-buildflow-firestore.mjs",
  "scripts/test-distributionflow.mjs",
  "scripts/test-distributionflow-firestore.mjs",
  "scripts/test-retailflow.mjs",
  "scripts/test-retailflow-firestore.mjs",
  "scripts/validate-workflow-sync.mjs",
  "scripts/verify-flowverse.mjs",
  "scripts/assemble-hrmsflow.mjs",
  "scripts/test-hrmsflow.mjs",
  "scripts/assemble-crmsflow.mjs",
  "scripts/test-crmsflow.mjs",
  "accounts/accounts-engine.js",
  "accounts/accounts.js",
  "scripts/test-accountsflow.mjs",
  "console/tools/ops-engines.js",
  "console/tools/hub-controllers-lazy.js",
  "scripts/test-ops-tools.mjs",
  "vendor/vendor-growth-engine.js",
  "console/tools/live-firestore-hydrator.js",
  "accounts/standalone-auth.js",
  "scripts/assemble-accountsflow.mjs",
  "scripts/run-real-life-case-study.mjs",
  "pharma/pharma-engine.js",
  "pharma/pharma.js",
  "pharma/standalone-auth.js",
  "scripts/assemble-pharmaflow.mjs",
  "scripts/test-pharmaflow.mjs",
  "pharmadist/pharmadist-engine.js",
  "pharmadist/pharmadist.js",
  "pharmadist/standalone-auth.js",
  "scripts/assemble-pharmadist.mjs",
  "scripts/test-pharmadist.mjs",
  "pharma-b2b/pharma-b2b-engine.js",
  "scripts/test-pharma-b2b.mjs",
  "pharma-b2b/pharma-phase4-engine.js",
  "scripts/test-pharma-phase4.mjs",
  "scripts/assemble-standalone.mjs",
  "tests/emulator-rules.test.mjs",
  "tests/e2e-playwright.spec.mjs"
]) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    fail(`Missing required source file: ${rel}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
    console.log(`✔ Syntax OK: ${rel}`);
  } catch (err) {
    fail(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`);
  }
}


// 1B. Verify flowverse-unify.config.json is valid JSON
const unifyCfgPath = path.join(ROOT, "flowverse-unify.config.json");
if (!fs.existsSync(unifyCfgPath)) {
  fail("Missing flowverse-unify.config.json");
} else {
  try {
    const u = JSON.parse(fs.readFileSync(unifyCfgPath, "utf-8"));
    if (!u.apps || !u.apps.build || !u.apps.stock || !u.apps.restaurant) {
      fail("flowverse-unify.config.json missing build/stock/restaurant app entries");
    } else {
      console.log("✔ Unify Config OK: flowverse-unify.config.json");
    }
  } catch (err) {
    fail("Invalid JSON in flowverse-unify.config.json: " + err.message);
  }
}


// 1C. Permanent Regression Gates (v11) — ensures previously fixed defects can NEVER recur
const unifySrc = fs.readFileSync(path.join(ROOT, "scripts/unify-child-repos.mjs"), "utf-8");
if (unifySrc.includes("{20,900}") || !unifySrc.includes("function rewriteFirebaseConfigObjects")) {
  fail("Regression defect: scripts/unify-child-repos.mjs must use balanced-brace rewriteFirebaseConfigObjects()");
}
if (!unifySrc.includes("activeBindingRe.test(body)")) {
  fail("Regression defect: scripts/unify-child-repos.mjs must verify active projectId bindings (not raw substring)");
}
const scopeSrc = fs.readFileSync(path.join(ROOT, "console/flowverse-storage-scope.js"), "utf-8");
if (!scopeSrc.includes("proto.clear = function")) {
  fail("Regression defect: console/flowverse-storage-scope.js must isolate localStorage.clear()");
}
const asmSrc = fs.readFileSync(path.join(ROOT, "scripts/assemble.mjs"), "utf-8");
if (!asmSrc.includes('"firebase"') || !asmSrc.includes('"build.js"')) {
  fail("Regression defect: scripts/assemble.mjs must exclude firebase/ and build.js from mounted dist_site");
}
for (const modPath of ["/distribution/", "/retail/", "/build/", "/stock/", "/restaurant/", "/hrms/", "/crm/", "/accounts/"]) {
  const hasDirect = asmSrc.includes(`\n${modPath}\n  Cache-Control: no-cache, no-store, must-revalidate`);
  const hasDetach = asmSrc.includes(`\n${modPath}\n  ! Cache-Control\n  Cache-Control: no-cache, no-store, must-revalidate`);
  if (!hasDirect && !hasDetach) {
    fail(`v26.2/v55.0 Regression: scripts/assemble.mjs _headers must set no-cache, no-store on ${modPath} to prevent Cloudflare stale-HTML!`);
  }
}
if (!scopeSrc.includes("window.__fvSafeSignInAnonymously")) {
  fail("Regression defect: console/flowverse-storage-scope.js must expose window.__fvSafeSignInAnonymously()");
}
if (!unifySrc.includes("__fvSafeSignInAnonymously")) {
  fail("Regression defect: scripts/unify-child-repos.mjs must shield child signInAnonymously() calls");
}
console.log("✔ Permanent v12 SSO-shield regression gates OK");

// 2. Verify strict Customer Portal vs Separate Vendor Console isolation
const custHtml = fs.readFileSync(path.join(ROOT, "console/index.html"), "utf-8");
const custJs = fs.readFileSync(path.join(ROOT, "console/app.js"), "utf-8");
for (const forbidden of ["flowverse_admins", "flowverse_audit_logs", "v-form-release", "btn-claim-admin"]) {
  if (custHtml.includes(forbidden) || custJs.includes(forbidden)) {
    fail(`Isolation defect: vendor-only marker "${forbidden}" leaked into Customer Console (console/)`);
  }
}
if (!fs.existsSync(path.join(ROOT, "vendor/index.html"))) {
  fail("Missing separate Vendor Console entry: vendor/index.html");
}
const vendorJs = fs.readFileSync(path.join(ROOT, "vendor/vendor.js"), "utf-8");
if (!vendorJs.includes("flowverse_admins") || !vendorJs.includes("flowverse_audit_logs")) {
  fail("Vendor Console missing required RBAC or Audit Trail enforcement");
}
if (!custHtml.includes('id="auth-customer-guide"') || !custHtml.includes('id="customer-guide-card"')) {
  fail("UX defect: console/index.html missing Customer 3-Step Guide or Workspace Guide card");
}
if (!custHtml.includes('id="ctab-team"') || !custHtml.includes('id="btn-export-ca-json"')) {
  fail("Phase 1 UI defect: console/index.html missing Hub Team & MCA CA Audit Pack export controls");
}
// Phase 2 + Phase 3 UI & Sandbox isolation gates
for (const reqId of ['id="modal-setup-wizard"', 'id="today-tasks-grid"', 'id="workspace-mode-bar"', 'id="practice-sandbox-container"', 'id="modal-wa-reminder"']) {
  if (!custHtml.includes(reqId)) fail(`Phase 2/3 UI defect: console/index.html missing ${reqId}`);
}
const sandboxSrc = fs.readFileSync(path.join(ROOT, "console/practice-sandbox.js"), "utf-8");
if (sandboxSrc.includes("firebase-firestore") || sandboxSrc.includes("setDoc(") || sandboxSrc.includes("addDoc(")) {
  fail("Phase 2 Isolation defect: console/practice-sandbox.js must NEVER write to live Firestore!");
}
// Phase 4 & 5 UI + Telemetry + Backup Health gates
if (!custHtml.includes('id="ctab-masters"') || !custHtml.includes('id="btn-full-workspace-backup"')) {
  fail("Phase 4/5 UI defect: console/index.html missing Shared Masters tab or Full Workspace Backup button");
}
const vendorHtml = fs.readFileSync(path.join(ROOT, "vendor/index.html"), "utf-8");
if (!vendorHtml.includes('id="vtab-telemetry"') || !vendorHtml.includes('id="v-spark-gauges"')) {
  fail("Phase 5 UI defect: vendor/index.html missing Spark Telemetry tab or gauges");
}
// Phase 6 UI Gates: Self-Service Trial, Show Me How Micro-Guides & Vendor Billing/Renewals
if (!custHtml.includes('id="self-trial-card"') || !custHtml.includes('id="modal-show-me-how"') || !custHtml.includes('id="customer-invoices-list"')) {
  fail("Phase 6 Customer UI defect: console/index.html missing Self-Service Trial, Show Me How modal, or Customer Invoices panel");
}
if (!vendorHtml.includes('id="vtab-billing"') || !vendorHtml.includes('id="v-billing-host"')) {
  fail("Phase 6 Vendor UI defect: vendor/index.html missing Billing & Renewals tab");
}
// v17/v59 Commercial RestaurantFlow Active App & Public QR Menu Gates (Track T6 Migrated)
const rfAppHtml = fs.readFileSync(path.join(ROOT, "apps/restaurantflow/index.html"), "utf-8");
const tpSrc = fs.readFileSync(path.join(ROOT, "restaurant/thermal-print.js"), "utf-8");
const qmHtml = fs.readFileSync(path.join(ROOT, "restaurant/qr-menu.html"), "utf-8");
const qmJs = fs.readFileSync(path.join(ROOT, "restaurant/qr-menu.js"), "utf-8");
if (rfAppHtml.length < 50000 || !tpSrc.includes("printThermalGstBill")) {
  fail("v17/v59 RestaurantFlow defect: active apps/restaurantflow/index.html or thermal-print.js missing!");
}
if (qmJs.includes("signInAnonymously")) {
  fail("v17 Security defect: restaurant/qr-menu.js must NEVER call signInAnonymously() (prevents SSO clobber)");
}
if (qmHtml.includes("flowverse-guard.js")) {
  fail("v17 UX defect: restaurant/qr-menu.html must remain public (no flowverse-guard.js login wall for dine-in guests)");
}
// v18 Commercial Launch Hardening & Custom Domain Hygiene Gates
for (const reqAsset of ["flowverse-domain.config.json", "console/legal.html", "console/icon.svg", "console/brand-mark.svg", "console/brand-logo.svg", "console/brand-logo-light.svg", "console/brand-icon-light.svg", "console/brand-icon-dark.svg", "console/manifest.webmanifest", "firebase.json"]) {
  if (!fs.existsSync(path.join(ROOT, reqAsset))) fail(`v18 Launch Pack defect: missing ${reqAsset}`);
}
try {
  JSON.parse(fs.readFileSync(path.join(ROOT, "flowverse-domain.config.json"), "utf-8"));
  const pwa = JSON.parse(fs.readFileSync(path.join(ROOT, "console/manifest.webmanifest"), "utf-8"));
  if (!pwa.name || !pwa.start_url) fail("v18 PWA defect: manifest.webmanifest missing name or start_url");
} catch (err) {
  fail("v18 JSON defect in domain config or PWA manifest: " + err.message);
}
if (!custHtml.includes('id="signup-terms-agree"') || !custHtml.includes('/legal.html')) {
  fail("v18 Compliance defect: console/index.html missing Terms/DPDP consent checkbox or /legal.html links");
}
if (!vendorHtml.includes('id="vtab-launch"') || !vendorHtml.includes('id="v-launch-host"')) {
  fail("v18 Vendor UI defect: vendor/index.html missing Launch & Domain tab");
}
const vbSrc = fs.readFileSync(path.join(ROOT, "vendor/vendor-billing.js"), "utf-8");
const smhSrc = fs.readFileSync(path.join(ROOT, "console/show-me-how.js"), "utf-8");
if (vbSrc.includes("flowverse-erp.pages.dev") || smhSrc.includes("flowverse-erp.pages.dev")) {
  fail("v18 Custom Domain defect: hardcoded flowverse-erp.pages.dev found in vendor-billing.js or show-me-how.js — use getPublicOrigin()/getPublicHost()!");
}
// v19 Deep BuildFlow & StockFlow Module-Level Unification Gates
const modBridgeSrc = fs.readFileSync(path.join(ROOT, "console/flowverse-module-bridge.js"), "utf-8");
if (!modBridgeSrc.includes("provisionOrgAndMembership") || !modBridgeSrc.includes("pushHubMastersIntoOrg") || !modBridgeSrc.includes("installReadOnlyDomShield")) {
  fail("v19 Module Bridge defect: console/flowverse-module-bridge.js missing auto-provisioner, Hub Masters sync, or CA Read-Only DOM shield");
}
if (modBridgeSrc.includes("signInAnonymously")) {
  fail("v19 Security defect: console/flowverse-module-bridge.js must never call anonymous sign-in");
}
if (!scopeSrc.includes("window.__fvSafeChildSignOut") || !unifySrc.includes("__fvSafeChildSignOut")) {
  fail("v19 SSO defect: missing __fvSafeChildSignOut wrapper for BuildFlow/StockFlow logout synchronization");
}
// v20 SSO Auto-Login, Brand Caption & Fast Boot Regression Gates
if (!custHtml.includes("Multi-Function, Multi-Industry, Single Login,") || !custHtml.includes("Simple, Powerful And Reliable Solution")) {
  fail("v20 Branding defect: console/index.html missing exact requested FlowVerse-ERP caption");
}
if (!custHtml.includes('rel="preconnect"') || !vendorHtml.includes('rel="preconnect"')) {
  fail("v20 Performance defect: missing <link rel='preconnect'> hints in console/index.html or vendor/index.html");
}
if (custJs.includes('from "/practice-sandbox.js"') || custJs.includes('from "/shared-masters.js"') || custJs.includes('from "/show-me-how.js"')) {
  fail("v20 Performance defect: console/app.js must lazy-import secondary modules (no eager top-level imports)");
}
if (vendorJs.includes('from "/vendor/vendor-billing.js"') || vendorJs.includes('from "/vendor/vendor-launch.js"')) {
  fail("v20 Performance defect: vendor/vendor.js must lazy-import billing & launch modules");
}
const provEngineSrc = fs.readFileSync(path.join(ROOT, "console/provisioning-engine.js"), "utf-8");
if (
  !custJs.includes("ensureWorkspaceProvisioned") ||
  !provEngineSrc.includes("export async function ensureWorkspaceProvisioned") ||
  !modBridgeSrc.includes("installSsoLoginWallAutoRecovery")
) {
  fail("v20/v23 SSO defect: missing proactive BuildFlow/StockFlow SSO provisioning (provisioning-engine.js) or login-wall auto-recovery");
}
// v21 Permanent Regression Gates (Module Bridge IndexedDB Isolation + JS Syntax Gate)
if (modBridgeSrc.includes("persistentLocalCache")) {
  fail("v21 Regression: flowverse-module-bridge.js MUST NOT call persistentLocalCache inside child app pages");
}
if (!unifySrc.includes("function validateStagedJsSyntax(")) {
  fail("v21 Regression: scripts/unify-child-repos.mjs must validate rewritten child JS/HTML syntax before writing");
}
if (!provEngineSrc.includes("userOrgCol") || !modBridgeSrc.includes("userOrgCol")) {
  fail("v22/v23 SSO defect: both console/provisioning-engine.js and console/flowverse-module-bridge.js must provision bf_userOrg & sf_userOrg!");
}
// v23 Commercial-Launch Quality Gates (Server-Authoritative Roles, Restore, Diagnostics, Lazy Backup & QA Suite)
if (custJs.includes('from "/backup-restore.js"')) {
  fail("v23 Performance defect: console/app.js must lazy-import /backup-restore.js (no eager top-level import)");
}
if (!custHtml.includes('id="onboarding-checklist-card"') || !custHtml.includes('id="panel-workspace-restore"') || !custHtml.includes('id="fv-toast-stack"')) {
  fail("v23 UX defect: console/index.html missing Onboarding Checklist, Safe Restore Panel, or Toast Stack");
}
// v24 Commercial SaaS Vendor Console Quality, Lazy Reports & Cross-Vendor Isolation Gates
if (vendorJs.includes('from "/vendor/vendor-reports.js"')) {
  fail("v24 Performance defect: vendor/vendor.js must lazy-import /vendor/vendor-reports.js");
}
for (const reqVId of ['id="vtab-reports"', 'id="v-form-create-customer"', 'id="v-release-history-list"', 'id="v-btn-run-vendor-qa"', 'id="v-toast-stack"']) {
  if (!vendorHtml.includes(reqVId)) fail(`v24 Vendor UI defect: vendor/index.html missing ${reqVId}`);
}
console.log("✔ All Phase 1–6 + v17–v24 Commercial Customer & Vendor SaaS Quality Gates OK");

// 2B. Verify Password Management (Forgot + Change Password) in BOTH Customer and Vendor Consoles
for (const [label, src] of [
  ["Customer Console (console/app.js)", custJs],
  ["Vendor Console (vendor/vendor.js)", vendorJs]
]) {
  for (const fn of ["sendPasswordResetEmail", "reauthenticateWithCredential", "updatePassword"]) {
    if (!src.includes(fn)) {
      fail(`Auth UX defect: ${label} missing required password handler "${fn}"`);
    }
  }
}
console.log("✔ Password Reset & Change Password handlers OK in both consoles");
for (const [label, src] of [["console/app.js", custJs], ["vendor/vendor.js", vendorJs]]) {
  if (!src.includes("user.isAnonymous")) fail(`Auth isolation defect: ${label} must reject anonymous guest sessions`);
}
console.log("✔ Anonymous guest isolation OK in Customer & Vendor consoles");


// 3. Security invariants on console/flowverse-guard.js
const guardSrc = fs.readFileSync(path.join(ROOT, "console/flowverse-guard.js"), "utf-8");
if (guardSrc.includes("fvDemo")) {
  fail("Security defect: unauthenticated bypass detected in console/flowverse-guard.js");
}
if (guardSrc.includes('"flowverse-guard"')) {
  fail("SSO defect: named Firebase app breaks [DEFAULT] IndexedDB auth sharing");
}
if (!guardSrc.includes('status !== "ACTIVE" && status !== "TRIAL"')) {
  fail("Security defect: flowverse-guard.js must enforce ACTIVE/TRIAL status allowlist");
}
if (!guardSrc.includes("release_control")) {
  fail("Reliability defect: flowverse-guard.js missing live release_control maintenance/upgrade gate");
}
if (!guardSrc.includes("window.FlowVerseBridge")) fail("SSO Bridge missing in console/flowverse-guard.js");
if (!guardSrc.includes("/?next=")) {
  fail("UX defect: console/flowverse-guard.js missing ?next= return redirect & guided steps");
}
if (guardSrc.includes("persistentLocalCache")) {
  fail("v21 Regression: flowverse-guard.js MUST NOT call persistentLocalCache inside child app pages (causes IndexedDB crash / blank page!)");
}
const unlockSec = guardSrc.split("function unlockAndMountSwitcher(")[1].slice(0, 350);
if (unlockSec.indexOf("removeOverlaysAndWidgets(false)") === -1 || unlockSec.indexOf("publishBridgeContext") < unlockSec.indexOf("removeOverlaysAndWidgets(false)")) {
  fail("v21 Regression: unlockAndMountSwitcher must call removeOverlaysAndWidgets(false) BEFORE publishBridgeContext() so #fv-module-bridge-pill is never deleted!");
}
if (!guardSrc.includes("showStandaloneLogin") || !guardSrc.includes("resolvePortalHref")) {
  fail("v34.1 Regression: flowverse-guard.js must support inline standalone login & portal URL resolution for hrmsflow.pages.dev / crmsflow.pages.dev!");
}
if (!fs.readFileSync(path.join(ROOT, "scripts/assemble-hrmsflow.mjs"), "utf-8").includes("flowverse-storage-scope.js?ns=hrms") ||
    !fs.readFileSync(path.join(ROOT, "scripts/assemble-crmsflow.mjs"), "utf-8").includes("flowverse-storage-scope.js?ns=crm")) {
  fail("v34.1 Regression: standalone assemblers must pass ?ns=<app> (not ?app=<app>) to flowverse-storage-scope.js!");
}
if (!guardSrc.includes("syncSettings: data.syncSettings")) {
  fail("v32.5 Regression: flowverse-guard.js must pass syncSettings: data.syncSettings into unlockAndMountSwitcher()");
}
if (custJs.includes("currentCustomer") || custJs.includes("isStaffReadOnly") || /\bflash\(/.test(custJs)) {
  fail("v32.5 Regression: console/app.js must NOT reference undefined currentCustomer, isStaffReadOnly, or flash()");
}
const uxSrc = fs.readFileSync(path.join(ROOT, "console/flowverse-ux-helper.js"), "utf-8");
if (!uxSrc.includes("masters.syncedAt") || uxSrc.includes("masters.updatedAtMs")) {
  fail("v32.5 Regression: flowverse-ux-helper.js must key auto hub sync off masters.syncedAt (not masters.updatedAtMs)");
}
if (!uxSrc.includes('br.role === "workspace_owner"') || !uxSrc.includes('br.role === "manager"')) {
  fail("v32.6 Regression: flowverse-ux-helper.js setupAutoHubSync must restrict auto-sync to owner/manager/admin!");
}
// Track T6: Dead unmounted legacy UI prototype files retired; verify active 5-app bundles exist & dead prototypes stay removed!
for (const activeBundle of ["apps/buildflow/index.html", "apps/stockflow/index.html", "apps/restaurantflow/index.html", "apps/distributionflow/package.json"]) {
  if (!fs.existsSync(path.join(ROOT, activeBundle))) fail(`Track T6 Regression: missing active app bundle ${activeBundle}!`);
}
const RETIRED_LEGACY_PROTOS = [
  "build/index.html", "build/build.js", "build/build.css",
  "stock/index.html", "stock/stock.js", "stock/stock.css",
  "distribution/index.html", "distribution/dms.js", "distribution/dms.css",
  "retail/index.html", "retail/pos.js", "retail/pos.css",
  "restaurant/index.html", "restaurant/restaurant.js"
];
let prunedLegacyCount = 0;
for (const retiredProto of RETIRED_LEGACY_PROTOS) {
  const fullP = path.join(ROOT, retiredProto);
  if (fs.existsSync(fullP)) {
    fs.rmSync(fullP, { force: true });
    prunedLegacyCount += 1;
  }
}
if (prunedLegacyCount > 0) {
  console.log(`✔ Track T6: auto-pruned ${prunedLegacyCount} leftover retired legacy prototype file(s) left by prior unzip -o`);
}
for (const retiredProto of RETIRED_LEGACY_PROTOS) {
  if (fs.existsSync(path.join(ROOT, retiredProto))) fail(`Track T6 Regression: failed to remove retired legacy prototype ${retiredProto}!`);
}
console.log("✔ Security, SSO Bridge, SyncSettings, Maintenance, IndexedDB Isolation & Hub Sync Pill Order OK: console/flowverse-guard.js");

// 4. Validate workflow YAML integrity (including block-scalar indent + bash -n)
const wfPath = path.join(ROOT, ".github/workflows/assemble-flowverse.yml");
if (fs.existsSync(wfPath)) {
  const wfCheck = validateWorkflowYamlContent("assemble-flowverse.yml", fs.readFileSync(wfPath, "utf-8"));
  if (!wfCheck.ok) {
    for (const e of wfCheck.errors) fail(e);
  } else {
    const wfTxt = fs.readFileSync(wfPath, "utf-8");
    if (wfTxt.includes("npx --yes firebase-tools")) {
      fail("v25.1 Regression: assemble-flowverse.yml must use scripts/deploy-firestore-rules.mjs (not firebase-tools CLI which fails with HTTP 409 Release already exists)");
    }
    console.log("✔ Workflow YAML, Bash Syntax & Zero-409 Rules Deployer OK: .github/workflows/assemble-flowverse.yml");
    for (const [subWf, distDir, branchName] of [
      [".github/workflows/deploy-distributionflow.yml", "dist_distributionflow", "distributionflow-live"],
      [".github/workflows/deploy-retailflow.yml", "dist_retailflow", "retailflow-live"],
      [".github/workflows/deploy-stockflow.yml", "dist_stockflow", "stockflow-live"],
      [".github/workflows/deploy-buildflow.yml", "dist_buildflow", "buildflow-live"],
      [".github/workflows/deploy-restaurantflow.yml", "dist_restaurantflow", "restaurantflow-live"],
      [".github/workflows/deploy-hrmsflow.yml", "dist_hrmsflow", "hrmsflow-live"],
      [".github/workflows/deploy-crmsflow.yml", "dist_crmsflow", "crmsflow-live"],
      [".github/workflows/deploy-accountsflow.yml", "dist_accountsflow", "accountsflow-live"],
      [".github/workflows/deploy-pharmaflow.yml", "dist_pharmaflow", "pharmaflow-live"],
      [".github/workflows/deploy-pharmadist.yml", "dist_pharmadist", "pharmadist-live"]
    ]) {
      const sp = path.join(ROOT, subWf);
      if (!fs.existsSync(sp)) { fail(`Missing ${subWf}`); continue; }
      const stxt = fs.readFileSync(sp, "utf-8");
      const schk = validateWorkflowYamlContent(path.basename(subWf), stxt);
      if (!schk.ok) { for (const e of schk.errors) fail(e); }
      if (stxt.includes("git checkout --orphan") || stxt.includes("git checkout -B")) {
        fail(`v34.1 Regression: ${subWf} must NOT run git checkout inside repo root (collides with untracked ${distDir}/); use 'cd ${distDir} && git init -b ${branchName}'!`);
      }
      if (!stxt.includes(`cd ${distDir}`) || !stxt.includes(`git init -b ${branchName}`)) {
        fail(`v34.1 Regression: ${subWf} must publish from isolated ${distDir} directory!`);
      }
      if (/^  push:/m.test(stxt)) {
        fail(`v35.3 Regression: ${subWf} must NOT declare 'on: push:' (causes Cloudflare Pages Free 1-build-at-a-time queue contention ahead of live-site); dispatch from assemble-flowverse.yml Step 7!`);
      }
      if (!/^  workflow_dispatch:/m.test(stxt)) {
        fail(`v35.3 Regression: ${subWf} must declare 'workflow_dispatch:' trigger for sequential dispatch!`);
      }
    }
    console.log("✔ All 10 Standalone Publish Workflows Verified (Zero Untracked Checkout Conflict)");

    // ===== Unified v35–v39 Anti-Regression Gates (All consts declared upfront — zero TDZ!) =====
    const e2eSrc = fs.readFileSync(path.join(ROOT, "tests/e2e-playwright.spec.mjs"), "utf-8");
    const asmSrc = fs.readFileSync(path.join(ROOT, "scripts/assemble.mjs"), "utf-8");
    const vlfSrc = fs.readFileSync(path.join(ROOT, "scripts/verify-live-flowverse.mjs"), "utf-8");
    const afWfSrc = fs.readFileSync(path.join(ROOT, ".github/workflows/assemble-flowverse.yml"), "utf-8");
    const crmWfSrc = fs.readFileSync(path.join(ROOT, ".github/workflows/deploy-crmsflow.yml"), "utf-8");
    const guardV36 = fs.readFileSync(path.join(ROOT, "console/flowverse-guard.js"), "utf-8");
    const stAsmV36 = fs.readFileSync(path.join(ROOT, "scripts/assemble-standalone.mjs"), "utf-8");
    const legV36 = fs.readFileSync(path.join(ROOT, "console/legal.html"), "utf-8");
    const fcV37 = fs.readFileSync(path.join(ROOT, "console/firebase-config.js"), "utf-8");
    const uxV38 = fs.readFileSync(path.join(ROOT, "console/flowverse-ux-helper.js"), "utf-8");
    const cHtmlV38 = fs.readFileSync(path.join(ROOT, "console/index.html"), "utf-8");
    const vHtmlV38 = fs.readFileSync(path.join(ROOT, "vendor/index.html"), "utf-8");
    const cAppV38 = fs.readFileSync(path.join(ROOT, "console/app.js"), "utf-8");
    const vJsV38 = fs.readFileSync(path.join(ROOT, "vendor/vendor.js"), "utf-8");
    const vbV39 = fs.readFileSync(path.join(ROOT, "vendor/vendor-billing.js"), "utf-8");
    const gstPackV40 = fs.readFileSync(path.join(ROOT, "console/gst-filing-pack.js"), "utf-8");
    const voiceV40 = fs.readFileSync(path.join(ROOT, "console/flowverse-voice-actions.js"), "utf-8");
    const mbV41 = fs.readFileSync(path.join(ROOT, "console/flowverse-module-bridge.js"), "utf-8");
    const swV42 = fs.readFileSync(path.join(ROOT, "console/sw.js"), "utf-8");
    const manV42 = fs.readFileSync(path.join(ROOT, "console/manifest.webmanifest"), "utf-8");
    const swuV42 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/lib/swUpdateManager.ts"), "utf-8");
    const xmlV43 = fs.readFileSync(path.join(ROOT, "console/tally-busy-xml.js"), "utf-8");
    const hrCssV43 = fs.readFileSync(path.join(ROOT, "hrms/hrms.css"), "utf-8");
    const crCssV43 = fs.readFileSync(path.join(ROOT, "crm/crm.css"), "utf-8");
    const hrJsV44 = fs.readFileSync(path.join(ROOT, "hrms/hrms.js"), "utf-8");
    const vCssV48 = fs.readFileSync(path.join(ROOT, "vendor/vendor.css"), "utf-8");
    const cCssV48 = fs.readFileSync(path.join(ROOT, "console/styles.css"), "utf-8");
    const dfFbV481 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/lib/firebase.ts"), "utf-8");
    const dfAuthV481 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/context/AuthContext.tsx"), "utf-8");
    const bfHtmlV481 = fs.readFileSync(path.join(ROOT, "apps/buildflow/index.html"), "utf-8");
    const sfHtmlV481 = fs.readFileSync(path.join(ROOT, "apps/stockflow/index.html"), "utf-8");
    const suiteHomeV482 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/components/SuiteHomePanel.tsx"), "utf-8");
    const zeroUxV482 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/lib/zeroTrainingUxEngine.ts"), "utf-8");
    const rfAppV482 = fs.readFileSync(path.join(ROOT, "apps/distributionflow/src/RetailFlowCashierApp.tsx"), "utf-8");
    const btCssV483 = fs.readFileSync(path.join(ROOT, "console/flowverse-brand-theme.css"), "utf-8");
    const swV483 = fs.readFileSync(path.join(ROOT, "console/sw.js"), "utf-8");
    const afEngV51 = fs.readFileSync(path.join(ROOT, "accounts/accounts-engine.js"), "utf-8");
    const afHtmlV51 = fs.readFileSync(path.join(ROOT, "accounts/index.html"), "utf-8");
    const afJsV521 = fs.readFileSync(path.join(ROOT, "accounts/accounts.js"), "utf-8");

    // v35.1–v35.3 Gates
    const e2e10Seg = (e2eSrc.split('"E2E-10"')[1] || "").split('"E2E-11"')[0];
    const enqMatch = e2e10Seg.match(/enqueueOfflineOp\(\s*ns\s*,\s*"([^"]+)"/);
    const remMatch = e2e10Seg.match(/removeOfflineOp\(\s*ns\s*,\s*"([^"]+)"/);
    if (!enqMatch || !remMatch || enqMatch[1] !== remMatch[1]) {
      fail(`v35.1 Regression: E2E-10 enqueues "${enqMatch?.[1]}" but removes "${remMatch?.[1]}" — IDs must match!`);
    }
    const rfAppPath = path.join(ROOT, "apps/restaurantflow/index.html");
    if (fs.existsSync(rfAppPath)) {
      const rfAppSrc = fs.readFileSync(rfAppPath, "utf-8");
      if (!rfAppSrc.includes("user.isAnonymous")) {
        fail("v35.2 Regression: apps/restaurantflow/index.html must reject anonymous guest sessions in staff auth listeners!");
      }
      if (!rfAppSrc.includes("__fvSafeSignInAnonymously")) {
        fail("v35.1 Regression: apps/restaurantflow/index.html must wrap signInAnonymously with __fvSafeSignInAnonymously!");
      }
      const oaCount = (rfAppSrc.match(/onAuthStateChanged\(/g) || []).length;
      const brWaitCount = (rfAppSrc.match(/flowverse:ready/g) || []).length;
      if (oaCount > 1 && brWaitCount < oaCount) {
        fail(`v35.1 Regression: apps/restaurantflow/index.html has ${oaCount} onAuthStateChanged listeners but only ${brWaitCount} flowverse:ready waits!`);
      }
    }
    if (!vlfSrc.includes("EDGE_STALE")) {
      fail("v35.2 Regression: scripts/verify-live-flowverse.mjs must fail fast with EDGE_STALE if Cloudflare Pages never propagates expectedBuildId!");
    }
    if (!afWfSrc.includes("git ls-remote origin refs/heads/live-site")) {
      fail("v35.2 Regression: assemble-flowverse.yml must verify origin/live-site SHA via git ls-remote after force push!");
    }
    if (!/^  actions: write$/m.test(afWfSrc) || !afWfSrc.includes("Step 7 — Dispatch Standalone App Publishers")) {
      fail("v35.3 Regression: assemble-flowverse.yml must declare 'actions: write' and Step 7 sequential standalone dispatcher!");
    }
    if (crmWfSrc.includes("deploy-crmflow-")) {
      fail("v35.3 Regression: deploy-crmsflow.yml concurrency group typo ('deploy-crmflow-' instead of 'deploy-crmsflow-')!");
    }
    if (!asmSrc.includes('for (const viteApp of ["distribution", "retail"])')) {
      fail("v35.1 Regression: scripts/assemble.mjs must verify Vite hashed bundles for BOTH distribution and retail!");
    }

    // v36.0 Commercial Launch & India 2026 Law Gates
    if (!guardV36.includes("OFFLINE_GRACE_MAX_AGE_MS") || !guardV36.includes("WARM_BOOT_MAX_AGE_MS") || !guardV36.includes("startRealtimeWorkspaceSync")) {
      fail("v36.0 Regression: console/flowverse-guard.js must support Instant Pre-Warm Boot, 24h Offline Grace Mode & startRealtimeWorkspaceSync!");
    }
    if (!stAsmV36.includes("/pay.html https://retailflow-erp.pages.dev/pay.html 301") || !stAsmV36.includes("flowverse-realtime-sync.js")) {
      fail("v36.0 Regression: scripts/assemble-standalone.mjs must preserve /pay.html 301 redirect and bundle flowverse-realtime-sync.js!");
    }
    if (!legV36.includes("G.S.R. 846(E)") || !legV36.includes("72 hours")) {
      fail("v36.0 Regression: console/legal.html must include India 2026 DPDP Rules 2025 (G.S.R. 846(E)) compliance section!");
    }
    if (!asmSrc.includes("firestore.googleapis.com")) {
      fail("v36.0 Regression: scripts/assemble.mjs must inject preconnect hints for faster 4G boot!");
    }

    // v37.0 7-Tier ATO & Auto Plan Suggestion Gates
    for (const atoKey of ["ATO_LT_10L", "ATO_10L_25L", "ATO_25L_50L", "ATO_50L_1CR", "ATO_1CR_5CR", "ATO_5CR_10CR", "ATO_10CR_PLUS", "recommendPlansForBusiness"]) {
      if (!fcV37.includes(atoKey)) {
        fail(`v37.0 Regression: console/firebase-config.js missing required ATO / Plan Suggestion symbol: ${atoKey}`);
      }
    }

    // v38.0–v38.1 Quotes, Renewal, Pilot Analytics & UI Gates
    if (!uxV38.includes("तनख़्वाह") || uxV38.includes("🛒") || uxV38.includes("⚡")) {
      fail("v38.0 Regression: console/flowverse-ux-helper.js must use Devanagari Hinglish and remove old cart/bolt icons!");
    }
    if (!cHtmlV38.includes('id="c-sidebar"') || !cHtmlV38.includes('id="c-path-bar"') || !vHtmlV38.includes('id="v-sidebar"') || !vHtmlV38.includes('id="v-floating-fv-btn"') || !vHtmlV38.includes('id="v-pilot-analytics-card"') || !vHtmlV38.includes('id="v-btn-toggle-version-card"')) {
      fail("v38.0 Regression: Missing required v38.0 sidebar, collapsible version card, floating FV button, path bar, or Pilot Analytics DOM controls!");
    }
    if (!fcV37.includes("buildAtoQuotePayload") || !fcV37.includes("buildWhatsAppRenewalText") || !fcV37.includes("getAppBrandIconHtml")) {
      fail("v38.0 Regression: console/firebase-config.js missing Phase 38 Quote, Renewal or Brand Icon helpers!");
    }
    if (fcV37.includes("addDaysIsoIst(todayIso,")) {
      fail("v38.1 Regression: buildAtoQuotePayload must call addCalendarDaysIso(todayIso, validDays), never 2-arg addDaysIsoIst!");
    }
    if (!vHtmlV38.includes('value="hrms"') || !vHtmlV38.includes('value="crm"')) {
      fail("v38.1 Regression: vendor/index.html #v-cust-module filter must include hrms and crm!");
    }
    if (cAppV38.includes("escapeHtml(a.icon)") || vJsV38.includes("escapeHtml(a.icon +")) {
      fail("v38.1 Regression: UI cards/chips must use getAppBrandIconHtml(a.id, size), not raw 2-letter text a.icon!");
    }

    // v39.0–v39.2 GST Billing Follow-Ups, Smart Trial Nudges & Multi-Branch Rollup Gates
    if (!fcV37.includes("export function addCalendarDaysIso(") || fcV37.includes("addDaysToBaseIsoIst(invDate,")) {
      fail("v39.1 Regression: classifyGstBillingFollowUp must use pure addCalendarDaysIso(invDate, 7), NEVER addDaysToBaseIsoIst (which clamps to Date.now())!");
    }
    for (const fn39 of ["addCalendarDaysIso", "classifyGstBillingFollowUp", "buildGstBillingFollowUpSummary", "buildGstBillingFollowUpWhatsApp", "evaluateSmartTrialNudge", "buildSmartTrialNudgeWhatsApp", "computeMultiBranchRollup"]) {
      if (!fcV37.includes(fn39)) fail(`v39.0 Regression: console/firebase-config.js missing ${fn39}!`);
    }
    if (!cHtmlV38.includes('id="smart-trial-nudge-card"') || !cHtmlV38.includes('id="panel-multi-branch-rollup"')) {
      fail("v39.0 Regression: console/index.html missing Smart Trial Nudge or Multi-Branch Rollup panel!");
    }
    if (!cAppV38.includes("fuMeta.cadenceLabel")) {
      fail("v39.1 Regression: console/app.js must render fuMeta.cadenceLabel inside customer invoice cards!");
    }
    if (!vbV39.includes("vb-gst-followup-radar") || !vbV39.includes("buildGstBillingFollowUpSummary") || !vbV39.includes("dueDate: addCalendarDaysIso(invoiceDate, 7)")) {
      fail("v39.1 Regression: vendor/vendor-billing.js missing Automated GST Billing Follow-Up Radar or explicit invoice dueDate!");
    }

    // v40.0 Voice Quick Actions, 1-Tap GST Filing Pack & Self-Service UPI Renewal Portal Gates
    if (!gstPackV40.includes("buildUncompressedZipBytes") || !gstPackV40.includes("consolidateMonthlyGstData") || !gstPackV40.includes("IMS_2026_Checklist_")) {
      fail("v40.0 Regression: console/gst-filing-pack.js missing pure-JS ZIP builder or consolidated GSTR-1/3B/HSN/IMS generator!");
    }
    if (!voiceV40.includes("parseVoiceQuickAction") || !voiceV40.includes("रिटेल") || !voiceV40.includes("जीएसटी पैक")) {
      fail("v40.0 Regression: console/flowverse-voice-actions.js missing Devanagari Hinglish voice action parser!");
    }
    if (!fcV37.includes("buildSelfRenewalUpiPayload") || !cHtmlV38.includes('id="panel-self-renewal-portal"') || !cHtmlV38.includes('id="panel-gst-filing-pack"') || !cHtmlV38.includes('id="modal-voice-actions"')) {
      fail("v40.0 Regression: Missing Phase 40 Self-Service UPI Renewal, GST Filing Pack, or Voice Quick Actions UI controls!");
    }

    // v41.0 1-Tap CA Filing Share Link, Scheduled 7-Day Backup Reminders & Cross-App Low-Stock Alerts Gates
    for (const fn41 of ["buildCaFilingShareUrl", "buildCaFilingShareWhatsAppText", "evaluateScheduledBackupReminder", "evaluateCrossAppLowStock", "buildLowStockReorderWhatsAppText"]) {
      if (!fcV37.includes(fn41)) fail(`v41.0 Regression: console/firebase-config.js missing ${fn41}!`);
    }
    if (!cHtmlV38.includes('id="btn-ca-share-gst-link"') || !cHtmlV38.includes('id="scheduled-backup-nudge-card"') || !cHtmlV38.includes('id="panel-low-stock-alerts"')) {
      fail("v41.0 Regression: console/index.html missing CA Share Link, Scheduled Backup Reminder, or Cross-App Low-Stock panel!");
    }
    if (!mbV41.includes("LOW_STOCK_ALERT") || !mbV41.includes("CROSS_APP_LOW_STOCK_CACHE_PREFIX")) {
      fail("v41.0 Regression: console/flowverse-module-bridge.js must propagate cross-app LOW_STOCK_ALERT events!");
    }

    // v42.0 E-Way/Rule 55, Supplier Aging, 9 PM Owner Digest, White-BG FV Logos, Standalone SW & Sync Android Voice Gates
    for (const fn42 of ["evaluateEwayRequirement", "buildEwayBillJsonPayload", "buildRule55ChallanHtml", "evaluateSupplierPaymentAging", "buildDailyOwnerDigestWhatsApp"]) {
      if (!fcV37.includes(fn42)) fail(`v42.0 Regression: console/firebase-config.js missing ${fn42}!`);
    }
    if (!swV42.includes("caches.delete") || !swV42.includes("skipWaiting")) {
      fail("v42.0 Regression: console/sw.js must purge legacy Workbox caches & skipWaiting!");
    }
    if (!manV42.includes('"/icon-192.png"') || !manV42.includes('"#FFFFFF"')) {
      fail("v42.0 Regression: console/manifest.webmanifest must use white-background FV PNG icons!");
    }
    if (cAppV38.includes('btn-voice-mic")?.addEventListener("click", async')) {
      fail("v42.0 Regression: btn-voice-mic click handler MUST be synchronous (never async before startVoiceCapture) for Android Chrome!");
    }
    if (!cHtmlV38.includes('id="panel-pwa-install-hub"') || !cHtmlV38.includes('id="panel-daily-owner-digest"') || !cHtmlV38.includes('id="panel-eway-rule55-hub"') || !cHtmlV38.includes('id="panel-supplier-aging"')) {
      fail("v42.0 Regression: console/index.html missing Phase 42 or Home Screen Install Hub panels!");
    }
    if (!swuV42.includes("hadController")) {
      fail("v42.1 Regression: apps/distributionflow/src/lib/swUpdateManager.ts must guard controllerchange with hadController (prevents mid-boot reload on initial SW claim)!");
    }
    if (!swV42.includes("self.location.origin")) {
      fail("v42.1 Regression: console/sw.js must bypass cross-origin Firebase/API fetches via self.location.origin check!");
    }
    if (!gstPackV40.includes("paymentMode:")) {
      fail("v42.1 Regression: console/gst-filing-pack.js must preserve paymentMode so the 9 PM Daily Owner Digest splits Cash/UPI/Credit accurately!");
    }

    // v43.0 Tally/Busy XML, Credit Holds, Cashbook, Mic Permissions-Policy, Zero-Freeze HRMS/CRM & Draggable FV Gates
    if (!asmSrc.includes("microphone=(self)") || asmSrc.includes("microphone=()")) {
      fail("v43.0 Regression: scripts/assemble.mjs _headers MUST allow microphone=(self) so Android Chrome Voice Commands work!");
    }
    if (hrCssV43.includes("overflow-x: hidden") || crCssV43.includes("overflow-x: hidden")) {
      fail("v43.0 Regression: hrms.css & crm.css must use overflow-x: clip (not hidden) to prevent Android Chrome dual-scroll freeze!");
    }
    // Note: v48.2 superseded floating right:14px Hub Sync pill by docking it cleanly inside top #fv-app-path-bar (zero overlap).
    if (!guardV36.includes("makeFloatingPillDraggable") || (!mbV41.includes("attachHubToTopPathBar") && !mbV41.includes('"right:14px"'))) {
      fail("v43.0/v48.2 Regression: FlowVerse switcher must be draggable and Hub Sync button must dock cleanly (zero overlap)!");
    }
    if (!xmlV43.includes("buildTallyPrimeXml") || !xmlV43.includes("buildBusyAccountingXml")) {
      fail("v43.0 Regression: console/tally-busy-xml.js missing TallyPrime or Busy XML builders!");
    }
    for (const fn43 of ["evaluateCreditLimitHolds", "computeOfflineCashbookDayEnd", "buildCashbookDayEndWhatsApp"]) {
      if (!fcV37.includes(fn43)) fail(`v43.0 Regression: console/firebase-config.js missing ${fn43}!`);
    }
    if (!cHtmlV38.includes('id="btn-toggle-topbar"') || !cHtmlV38.includes('id="btn-voice-req-perm"') || !cHtmlV38.includes('id="panel-tally-busy-xml"') || !cHtmlV38.includes('id="panel-credit-limit-holds"') || !cHtmlV38.includes('id="panel-cashbook-dayend"')) {
      fail("v43.0 Regression: console/index.html missing collapsible topbar, mic permission button, or Phase 43 panels!");
    }

    // v44.0 Multi-Currency Export Invoicing, Staff Attendance WA Slip & GSTR-2B Reconciliation Gates
    for (const fn44 of ["computeExportInvoicePayload", "buildExportInvoicePrintableHtml", "aggregateStaffAttendanceForMonth", "buildStaffAttendanceWhatsAppSlip", "parseGstr2bPortalCsvOrJson", "reconcileGstr2bPurchases", "buildGstr2bReconCsv"]) {
      if (!fcV37.includes(fn44)) fail(`v44.0 Regression: console/firebase-config.js missing ${fn44}!`);
    }
    if (!cHtmlV38.includes('id="panel-export-invoicing"') || !cHtmlV38.includes('id="panel-staff-attendance-slip"') || !cHtmlV38.includes('id="panel-gstr2b-recon"')) {
      fail("v44.0 Regression: console/index.html missing Phase 44 Export, Attendance Slip, or GSTR-2B Recon panels!");
    }
    if (!hrJsV44.includes("buildStaffAttendanceWhatsAppSlip")) {
      fail("v44.0 Regression: hrms/hrms.js missing 1-tap WhatsApp Attendance Slip link!");
    }

    // v45.0 UPI Bank CSV Reconciliation, Customer Loyalty Wallet & WhatsApp Broadcast Gates
    for (const fn45 of ["extractUpiUtrFromNarration", "parseBankStatementCsv", "reconcileUpiBankCredits", "buildUpiBankReconCsv", "computeLoyaltyWalletSummary", "computeBillLoyaltyRedemption", "buildWhatsAppBroadcastAudience", "buildBroadcastCampaignPlan"]) {
      if (!fcV37.includes(fn45)) fail(`v45.0 Regression: console/firebase-config.js missing ${fn45}!`);
    }
    if (!cHtmlV38.includes('id="panel-upi-bank-recon"') || !cHtmlV38.includes('id="panel-loyalty-wallet"') || !cHtmlV38.includes('id="panel-wa-broadcast"')) {
      fail("v45.0 Regression: console/index.html missing Phase 45 UPI Bank Recon, Loyalty Wallet, or WhatsApp Broadcast panels!");
    }

    // v46.0 Recurring AMC Billing, Stock-Expiry FEFO, Unified P&L & Clutter-Free Grouped Utility Hub Gates
    for (const fn46 of ["evaluateRecurringAmcContracts", "advanceRecurringContractBilling", "evaluateStockExpiryFefo", "buildFefoClearanceWhatsAppText", "computeUnifiedPnlSnapshot", "buildUnifiedPnlWhatsAppText", "buildUnifiedPnlCsv"]) {
      if (!fcV37.includes(fn46)) fail(`v46.0 Regression: console/firebase-config.js missing ${fn46}!`);
    }
    if (!cHtmlV38.includes('id="fv-utility-groups-hub"') || !cHtmlV38.includes('id="panel-unified-pnl"') || !cHtmlV38.includes('id="panel-recurring-amc"') || !cHtmlV38.includes('id="panel-stock-fefo-alerts"')) {
      fail("v46.0 Regression: console/index.html missing Clutter-Free Grouped Utility Hub or Phase 46 P&L / AMC / FEFO panels!");
    }
    if (cHtmlV38.indexOf('id="active-apps-grid"') > cHtmlV38.indexOf('id="fv-utility-groups-hub"')) {
      fail("v46.0 Regression: Enabled Business Modules (#active-apps-grid) MUST render ABOVE #fv-utility-groups-hub on the first screen!");
    }

    // v47.0 E-Invoice IRN JSON (NIC v1.1), Multi-Warehouse Transfer Slip & Customer NPS Loop Gates
    for (const fn47 of ["buildNicEInvoiceIrnPayload", "buildWarehouseTransferSlip", "buildWarehouseTransferHtml", "classifyNpsScore", "computeNpsSummary", "buildNpsRequestWhatsAppText", "buildNpsFollowUpWhatsAppText"]) {
      if (!fcV37.includes(fn47)) fail(`v47.0 Regression: console/firebase-config.js missing ${fn47}!`);
    }
    if (!cHtmlV38.includes('id="panel-einvoice-irn-hub"') || !cHtmlV38.includes('id="panel-warehouse-transfer-slip"') || !cHtmlV38.includes('id="panel-customer-nps-loop"')) {
      fail("v47.0 Regression: console/index.html missing Phase 47 E-Invoice IRN, Warehouse Transfer Slip, or Customer NPS Loop panels!");
    }
    if (!mbV41.includes("STOCK_TRANSFER_DISPATCHED")) {
      fail("v47.0 Regression: console/flowverse-module-bridge.js must propagate STOCK_TRANSFER_DISPATCHED alerts!");
    }

    // v48.0 PO-to-GRN Auto-Matcher, Salesperson Commission, GST HSN/SAC Finder, Vendor Split-Scroll & Topbar Grid Gates
    for (const fn48 of ["parsePoOrGrnLinesText", "reconcilePoToGrn", "buildPoGrnDisputeWhatsAppText", "computeSalespersonCommission", "buildCommissionSlipWhatsAppText", "GST_HSN_SAC_DIRECTORY", "searchGstHsnSac"]) {
      if (!fcV37.includes(fn48)) fail(`v48.0 Regression: console/firebase-config.js missing ${fn48}!`);
    }
    if (!cHtmlV38.includes('id="panel-po-grn-matcher"') || !cHtmlV38.includes('id="panel-sales-commission"') || !cHtmlV38.includes('id="panel-hsn-sac-finder"')) {
      fail("v48.0 Regression: console/index.html missing Phase 48 PO-GRN, Sales Commission, or HSN/SAC Finder panels!");
    }
    if (!vCssV48.includes(".v-main-col") || !vCssV48.includes("calc(100dvh - 144px)")) {
      fail("v48.0 Regression: vendor/vendor.css must enable independent scrolling for side menu & action area!");
    }
    if (!cCssV48.includes("#topbar-actions-panel.topbar-right") || !cCssV48.includes("display: contents")) {
      fail("v48.0 Regression: console/styles.css must align expanded topbar buttons in a clean 2-column grid!");
    }

    // v48.1 Distribution/Retail Fast Boot, BuildFlow/StockFlow Unlock & Brand Theme, Draggable Hub Sync & HRMS/CRM Topbar Gates
    if (!dfFbV481.includes("isFlowVerseHost") || !dfAuthV481.includes("readFlowVerseBridgeProfile")) {
      fail("v48.1 Regression: DistributionFlow/RetailFlow must bypass cross-SDK IndexedDB lock on flowverse-erp.pages.dev & support FlowVerseBridge SSO fast-path!");
    }
    if (!mbV41.includes("attachHubToTopPathBar") || !mbV41.includes("allowNewFeatures: true")) {
      fail("v48.2 Regression: Hub Sync button must dock cleanly into top #fv-app-path-bar (zero floating clutter) and legacy org bridge must seed allowNewFeatures & modules!");
    }
    if (bfHtmlV481.includes("#14594a") || sfHtmlV481.includes("#14594a") || !bfHtmlV481.includes('owner:"Organisation Owner"')) {
      fail("v48.1 Regression: BuildFlow & StockFlow must use FlowVerse Navy #0B1120 theme and support owner role without undefined!");
    }
    if (!dfAuthV481.includes("readInstantFlowVerseBootstrap")) {
      fail("v48.2 Regression: AuthContext.tsx must synchronously hydrate FlowVerse session at Frame 0 for instant boot!");
    }
    if (!rfAppV482.includes("import.meta.env.BASE_URL") || !rfAppV482.includes("isFlowVerseRetailMount")) {
      fail("v48.2 Regression: RetailFlowCashierApp.tsx must use BASE_URL for retailflow-logo.svg & open directly to Retail POS on /retail/!");
    }
    if (suiteHomeV482.includes("bg-emerald-700") || zeroUxV482.includes("bg-emerald-600")) {
      fail("v48.2 Regression: SuiteHomePanel.tsx & zeroTrainingUxEngine.ts must use FlowVerse Brand Theme (no legacy emerald green cards)!");
    }

    // v48.3 Anti-Regression Gates: Safe getDoc distinction, openBridgeDrawer(tab), logout cache cleanup, TTL check & 360px path-bar fit
    if (!mbV41.includes("async function safeGetDocStatus(") || !mbV41.includes("function openBridgeDrawer(tab")) {
      fail("v48.3 Regression: console/flowverse-module-bridge.js must use safeGetDocStatus() and accept tab in openBridgeDrawer(tab)!");
    }
    if (!provEngineSrc.includes("async function safeGetDocStatus(")) {
      fail("v48.3 Regression: console/provisioning-engine.js must use safeGetDocStatus() so transient read errors never trigger allow-create collisions!");
    }
    if (!cAppV38.includes("fv_entitlement_cache_v36_")) {
      fail("v48.3 Regression: console/app.js logout must clear fv_entitlement_cache_v36_<uid>!");
    }
    if (!dfAuthV481.includes("cachedAtMs") || !dfAuthV481.includes("fv_entitlement_cache_v36_") || !dfAuthV481.includes("warehouse_manager")) {
      fail("v48.3 Regression: AuthContext.tsx must validate entitlement cache TTL/status, clear cache on logout & map storekeeper -> warehouse_manager!");
    }
    if (!guardV36.includes("fv-pb-fv-label") || !btCssV483.includes(".fv-pb-fv-label")) {
      fail("v48.3 Regression: #fv-app-path-bar must compact FlowVerse text on narrow phones so Hub & Voice buttons remain visible at 360px!");
    }
    const fvVerDynamic = (fcV37.match(/export const FLOWVERSE_VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
    const fvShortDynamic = (fcV37.match(/export const FLOWVERSE_SHORT_VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
    if (!fvVerDynamic || !swV483.includes(`flowverse-sw-v${fvVerDynamic}`)) {
      fail(`SW Version Parity Regression: console/sw.js must contain flowverse-sw-v${fvVerDynamic || "<missing>"} matching FLOWVERSE_VERSION!`);
    }
    if (!bfHtmlV481.includes('const isAdmin=()=>me&&(me.role==="admin"||me.role==="owner")') || !sfHtmlV481.includes('const isAdmin=()=>me&&(me.role==="admin"||me.role==="owner")')) {
      fail("v48.3 Regression: BuildFlow & StockFlow isAdmin() must treat legacy owner role equivalently to admin!");
    }

    // v49.0 Job-Work & BOM Costing, PDC / Cheque Maturity Tracker, Multi-GSTIN GSTR-1 & Clean Voice Branch Gates
    for (const fn49 of ["parseBomComponentsText", "computeBomJobWorkCosting", "buildBomCostingPrintableHtml", "evaluatePdcMaturityTracker", "buildPdcReminderWhatsAppText", "parseMultiGstinVouchersText", "buildMultiGstinConsolidatedGstr1", "buildMultiGstinGstr1Csv"]) {
      if (!fcV37.includes(fn49)) fail(`v49.0 Regression: console/firebase-config.js missing ${fn49}!`);
    }
    if (!cHtmlV38.includes('id="panel-bom-jobwork-costing"') || !cHtmlV38.includes('id="panel-pdc-cheque-tracker"') || !cHtmlV38.includes('id="panel-multi-gstin-gstr1"')) {
      fail("v49.0 Regression: console/index.html missing Phase 49 BOM Costing, PDC Tracker, or Multi-GSTIN GSTR-1 panels!");
    }
    const evVoiceStart = cAppV38.indexOf("function executeVoiceCommandText");
    if (evVoiceStart >= 0) {
      const uIdx = cAppV38.indexOf('parsed.actionType === "UNIFIED_PNL"', evVoiceStart);
      if (uIdx >= 0 && cAppV38.slice(uIdx, uIdx + 280).includes("refreshEInvoiceIrnPreview();")) {
        fail("v49.0 Regression: executeVoiceCommandText() UNIFIED_PNL branch must NOT contain stray maybeAutoLoadPhase42() calls!");
      }
    }

    // v49.1 Strict GSTIN & POS 00 Fallback Regression Gates
    if (!fcV37.includes("export function isStrictValidGstin(") || !fcV37.includes("function normalizeGstStateCode2(")) {
      fail("v49.1 Regression: console/firebase-config.js must export isStrictValidGstin() and normalizeGstStateCode2()!");
    }
    const mgStart = fcV37.indexOf("export function buildMultiGstinConsolidatedGstr1");
    const mgEnd = fcV37.indexOf("export function buildMultiGstinGstr1Csv");
    if (mgStart >= 0 && mgEnd > mgStart && /\bisValidGstin\(/.test(fcV37.slice(mgStart, mgEnd))) {
      fail("v49.1 Regression: buildMultiGstinConsolidatedGstr1() MUST use isStrictValidGstin(), never blank-allowing isValidGstin()!");
    }
    const irnStart = fcV37.indexOf("export function buildNicEInvoiceIrnPayload");
    const irnEnd = fcV37.indexOf("export function buildWarehouseTransferSlip");
    if (irnStart >= 0 && irnEnd > irnStart && /\bisValidGstin\(/.test(fcV37.slice(irnStart, irnEnd))) {
      fail("v49.1 Regression: buildNicEInvoiceIrnPayload() MUST use isStrictValidGstin(), never blank-allowing isValidGstin()!");
    }
    if (!cAppV38.includes("isStrictValidGstin(g)")) {
      fail("v49.1 Regression: console/app.js btn-mgst-add-branch must reuse isStrictValidGstin() instead of duplicating regex!");
    }

    // v49.2 Meta-Gates: Permanently prevent stale hardcoded SW versions & exact chip counts in Playwright E2E tests!
    if (/flowverse-sw-v\d+\.\d+\.\d+/.test(e2eSrc)) {
      fail("v49.2 Meta-Gate: tests/e2e-playwright.spec.mjs MUST NOT hardcode flowverse-sw-vX.Y.Z! Compare dynamically against FLOWVERSE_VERSION from /firebase-config.js.");
    }
    if (/res\.chipCount\s*!==\s*\d+/.test(e2eSrc)) {
      fail("v49.2 Meta-Gate: tests/e2e-playwright.spec.mjs MUST use res.chipCount < N (never exact !==) so future phases don't trigger stale CI failures!");
    }
    if (!cAppV38.includes('updateViaCache: "none"')) {
      fail('v49.2 Regression: console/app.js must register /sw.js with updateViaCache: "none" for reliable Android Chrome updates!');
    }
    const pgmStart = fcV37.indexOf("export function parseGstinMetadata");
    const pgmEnd = fcV37.indexOf("export function getCurrentIndianFy");
    if (pgmStart >= 0 && pgmEnd > pgmStart && !fcV37.slice(pgmStart, pgmEnd).includes("isStrictValidGstin(clean)")) {
      fail("v49.2 Regression: parseGstinMetadata() must reuse isStrictValidGstin(clean) instead of duplicating the GSTIN regex!");
    }
    if (fvShortDynamic && (!cHtmlV38.includes(`>${fvShortDynamic}<`) || !vHtmlV38.includes(`v${fvVerDynamic}`))) {
      fail(`v49.2 Version Parity: console/index.html (${fvShortDynamic}) or vendor/index.html (v${fvVerDynamic}) is out of sync with FLOWVERSE_VERSION!`);
    }

    // v50.0 Mega-Release Gates (Phases 50, 51 & 52 — 9 Pure Engines, 9 Grouped Panels & Strict PAN Sec 206AA Guard)
    for (const fn50 of [
      "isStrictValidPan", "computeFixedAssetRegister", "buildFixedAssetRegisterCsv",
      "computeTdsChallanDueDate", "evaluateTdsDeductionEntries", "buildTdsForm26qCsv",
      "evaluateQuotesHub", "convertQuoteToTaxInvoice", "evaluatePodLrDispatches",
      "evaluateWarrantySerialRegistry", "evaluatePaymentPromises", "computeLoanEmiSchedule",
      "reconcileAnnualGstr1Vs3b", "computeMarginBreakEvenSimulation"
    ]) {
      if (!fcV37.includes(fn50)) fail(`v50.0 Regression: console/firebase-config.js missing ${fn50}!`);
    }
    for (const pid50 of [
      "panel-fixed-asset-register", "panel-tds-challan-tracker", "panel-quote-to-invoice",
      "panel-pod-lr-tracker", "panel-warranty-serial-tracker", "panel-ptp-collection-calendar",
      "panel-loan-emi-planner", "panel-annual-gst-recon", "panel-margin-breakeven-sim"
    ]) {
      if (!cHtmlV38.includes(`id="${pid50}"`)) fail(`v50.0 Regression: console/index.html missing #${pid50}!`);
    }
    const tdsStart = fcV37.indexOf("export function evaluateTdsDeductionEntries");
    const tdsEnd = fcV37.indexOf("export function buildTdsForm26qCsv");
    if (tdsStart >= 0 && tdsEnd > tdsStart && /\bisValidPan\(/.test(fcV37.slice(tdsStart, tdsEnd))) {
      fail("v50.0 Regression: evaluateTdsDeductionEntries() MUST use isStrictValidPan(), never blank-allowing isValidPan()!");
    }

    // v51.0 AccountsFlow-ERP 8th App, App-Scoped 1-Tap Tool Registry & Phases 53–55 Gates
    for (const sym51 of [
      "FLOWVERSE_TOOL_REGISTRY", "evaluateToolEntitlement",
      "computeVendorRfqComparison", "analyzeSalesReturnReasons",
      "evaluateStaffExpenseClaims", "optimizeMultiGodownTransfers", "computeCustomerAbcRfm"
    ]) {
      if (!fcV37.includes(sym51)) fail(`v51.0 Regression: console/firebase-config.js missing ${sym51}!`);
    }
    for (const afSym of ["computeCashflowRunway90d", "evaluatePettyCashImprest", "buildStatutoryComplianceCalendar", "evaluateYearEndClosingChecklist"]) {
      if (!afEngV51.includes(afSym)) fail(`v51.0 Regression: accounts/accounts-engine.js missing ${afSym}!`);
    }
    if (!afHtmlV51.includes('id="apane-runway"') || !afHtmlV51.includes('id="apane-yearend"') || !mbV41.includes('data-fvmb-tab="tools"')) {
      fail("v51.0 Regression: AccountsFlow-ERP (/accounts/) panes or in-app Hub 1-Tap Tools tab missing!");
    }

    // v52.0 8-App Suite Commercials, Vendor AccountsFlow Rate Card & Phases 56–58 Gates
    for (const sym52 of [
      "ACCOUNTSFLOW_COMMERCIAL_SUMMARY", "parseShelfLabelLinesText", "buildBarcodeShelfLabelsHtml",
      "evaluateSubcontractorRaBillLedger", "evaluateScrapRecoveryValuation",
      "evaluateBeatCoverageScorecard", "evaluateFestiveSchemeRoi", "evaluateAmcRenewalQueue"
    ]) {
      if (!fcV37.includes(sym52)) fail(`v52.0 Regression: console/firebase-config.js missing ${sym52}!`);
    }
    for (const afSym52 of ["buildCaAuditWorkingPaperBinder", "numberToIndianRupeesWords", "buildBankChequeAndAdvice", "isValidUdyamNumber", "evaluateMsmeUdyamVendorTracker"]) {
      if (!afEngV51.includes(afSym52)) fail(`v52.0 Regression: accounts/accounts-engine.js missing ${afSym52}!`);
    }
    if (!vHtmlV38.includes('id="v-accountsflow-commercials-card"') || !vJsV38.includes("Select All 10") || vJsV38.includes("Select All 7")) {
      fail("v52.0 Regression: Vendor Console must expose AccountsFlow commercials card & Select All 8 modules!");
    }
    if (!afHtmlV51.includes('id="atab-audit-bank"') || !afHtmlV51.includes('id="apane-audit-bank"')) {
      fail("v52.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 6 CA Binder, Cheque & MSME pane!");
    }

    // v52.1 Boot-Order Cross-Function TDZ Meta-Gate: applyBridge() boot MUST come AFTER ALL top-level `let`/`const` state!
    const afBootIdx = afJsV521.indexOf("applyBridge({ workspaceUid:");
    if (afBootIdx >= 0) {
      const afterBoot = afJsV521.slice(afBootIdx);
      if (/^\s*(?:let|const)\s+[A-Za-z_$]/m.test(afterBoot)) {
        fail("v52.1 Boot-Order TDZ Meta-Gate: accounts/accounts.js MUST NOT declare top-level let/const AFTER applyBridge() boot call!");
      }
    }
    if (!afJsV521.includes("activeCompanyName")) {
      fail("v52.1 Regression: accounts/accounts.js must pass clean activeCompanyName (not header text with ' — AccountsFlow-ERP') to CA Binder & Cheque Advice!");
    }
    if (!vJsV38.includes('DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === planId)')) {
      fail("v52.1 Regression: vendor/vendor.js computeCurrentQuote() must fall back to DEFAULT_COMMERCIAL_PLANS so AccountsFlow quote pre-fill works before Firestore seed!");
    }

    // v53.0 8-App Suite Rectification & Phases 59–61 Gates
    for (const sym53 of [
      "normalizeSuitePlanLabel", "normalizePlanFor8AppSuite", "mergeAndUpgradeSuitePlans",
      "evaluateRecipeFoodCostVariance", "evaluateSiteEquipmentFuelCosting", "evaluateDeadStockLiquidationPlan",
      "computeEmployeeGratuityBonusLiability", "evaluateLeadSourceCacRoi", "computeVanLoadUtilization"
    ]) {
      if (!fcV37.includes(sym53)) fail(`v53.0 Regression: console/firebase-config.js missing ${sym53}!`);
    }
    for (const afSym53 of ["computeGstr3bItcSetOffRule88A", "computeAdvanceTaxEstimate", "evaluateBgLcExpiryRegister"]) {
      if (!afEngV51.includes(afSym53)) fail(`v53.0 Regression: accounts/accounts-engine.js missing ${afSym53}!`);
    }
    if (vHtmlV38.includes("Seed 7 MSME") || vJsV38.includes("Seed 7 MSME")) {
      fail("v53.0 Regression: Vendor Console must say 'Seed All 8-App Suite Plans' (no stale 'Seed 7 MSME')!");
    }
    if (!afHtmlV51.includes('id="atab-tax-bglc"') || !afHtmlV51.includes('id="apane-tax-bglc"')) {
      fail("v53.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 7 GSTR-3B Rule 88A, Advance Tax & BG/LC pane!");
    }

    // v54.0 Phases 62–64 Gates (RCM Self-Invoice, Multi-Bank Sweep, Vendor Conf, Shrinkage, BOQ Recon, Menu Matrix, FnF, Weighted Pipeline & SIT)
    for (const sym54 of [
      "auditStockShrinkageVariance", "reconcileConstructionBoqMaterials", "evaluateMenuEngineeringMatrix",
      "computeEmployeeFnfSettlement", "buildFnfAndExperienceLetterHtml",
      "computeWeightedPipelineForecast", "evaluateSecondarySalesSit"
    ]) {
      if (!fcV37.includes(sym54)) fail(`v54.0 Regression: console/firebase-config.js missing ${sym54}!`);
    }
    for (const afSym54 of ["computeRcmSelfInvoice", "evaluateMultiBankCashPosition", "buildVendorBalanceConfirmation"]) {
      if (!afEngV51.includes(afSym54)) fail(`v54.0 Regression: accounts/accounts-engine.js missing ${afSym54}!`);
    }
    if (!afHtmlV51.includes('id="atab-rcm-treasury"') || !afHtmlV51.includes('id="apane-rcm-treasury"')) {
      fail("v54.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 8 RCM, Multi-Bank & Vendor Confirmation pane!");
    }

    // v55.0 Track T2 Cloudflare _headers Compaction Budget Gate & Phases 65–67 Gates
    const hdrBlockMatch = asmSrc.match(/path\.join\(OUT,\s*"_headers"\),\s*`([\s\S]*?)`,\s*"utf-8"/);
    if (!hdrBlockMatch) {
      fail("v55.0 Track T2 Regression: Could not parse _headers template in scripts/assemble.mjs!");
    } else {
      const hdrDirectives = hdrBlockMatch[1].split(/\r?\n/).filter((l) => l.startsWith("  ") && l.trim().length > 0);
      if (hdrDirectives.length > 60) {
        fail(`v55.0 Track T2 Budget Gate: _headers compacted directives must stay <= 60 (got ${hdrDirectives.length}/100)!`);
      }
    }
    for (const sym55 of [
      "computeMoqEoqPurchasePlan", "evaluateConstructionSCurveMilestones", "buildKitchenPrepDailyIndent",
      "computeShiftOvertimeAllowance", "evaluateSupportSlaAging", "computeRetailerCreditScore"
    ]) {
      if (!fcV37.includes(sym55)) fail(`v55.0 Regression: console/firebase-config.js missing ${sym55}!`);
    }
    for (const afSym55 of ["evaluateVendorItcHoldBlocker", "computeBranchCostCenterPnl", "computePartnerCapitalLedger"]) {
      if (!afEngV51.includes(afSym55)) fail(`v55.0 Regression: accounts/accounts-engine.js missing ${afSym55}!`);
    }
    if (!afHtmlV51.includes('id="atab-itc-capital"') || !afHtmlV51.includes('id="apane-itc-capital"')) {
      fail("v55.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 9 ITC-Hold, Branch P&L & Partner Capital pane!");
    }

    // v56.0 Track T1 Lazy-Split Architecture Gates & Phases 68–70 Gates
    if (cAppV38.includes('from "/tools/hub-controllers-lazy.js"') || cAppV38.includes('from "/tools/ops-engines.js"')) {
      fail("v56.0 Track T1 Regression: console/app.js MUST load /tools/* lazily via dynamic import(), NEVER static import!");
    }
    if (!cAppV38.includes('import("/tools/hub-controllers-lazy.js")')) {
      fail("v56.0 Track T1 Regression: console/app.js missing dynamic import('/tools/hub-controllers-lazy.js')!");
    }
    if (Buffer.byteLength(cAppV38, "utf-8") > 410000) {
      fail(`v56.0 Track T1 Size Budget: console/app.js must stay <= 410 KB after lazy split (got ${Buffer.byteLength(cAppV38, "utf-8")} B)!`);
    }
    for (const afSym56 of ["validateGstr1Table12Hsn", "reconcileInterBranchContras", "evaluateSec194qVs206c1h"]) {
      if (!afEngV51.includes(afSym56)) fail(`v56.0 Regression: accounts/accounts-engine.js missing ${afSym56}!`);
    }
    if (!afHtmlV51.includes('id="atab-hsn-194q"') || !afHtmlV51.includes('id="apane-hsn-194q"')) {
      fail("v56.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 10 HSN Table 12, Contra & 194Q pane!");
    }

    // v57.0 Phases 71–73 Gates (Forex AS 11, Indirect Cash-Flow AS 3, Bank CMA Pack & Lazy Ops Engines)
    for (const afSym57 of ["evaluateForexAs11Revaluation", "buildIndirectCashFlowStatement", "evaluateBankCmaWorkingCapital"]) {
      if (!afEngV51.includes(afSym57)) fail(`v57.0 Regression: accounts/accounts-engine.js missing ${afSym57}!`);
    }
    if (!afHtmlV51.includes('id="atab-forex-cma"') || !afHtmlV51.includes('id="apane-forex-cma"')) {
      fail("v57.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 11 Forex, Cash-Flow & CMA pane!");
    }

    // v58.0 Phases 74–76 Gates (Vendor SaaS Growth, Form 3CD Clause 44, Asset QR, Import Landed Cost & Suite Hub)
    if (!vHtmlV38.includes('id="v-saas-growth-ops-card"') || !vJsV38.includes('import("/vendor/vendor-growth-engine.js")')) {
      fail("v58.0 Regression: Vendor Console missing Phase 74 SaaS Growth Ops card or lazy vendor-growth-engine.js loader!");
    }
    for (const afSym58 of ["computeForm3cdClause44Breakup", "evaluatePhysicalAssetVerification", "buildAssetQrTagsPrintableHtml"]) {
      if (!afEngV51.includes(afSym58)) fail(`v58.0 Regression: accounts/accounts-engine.js missing ${afSym58}!`);
    }
    if (!afHtmlV51.includes('id="atab-audit-3cd"') || !afHtmlV51.includes('id="apane-audit-3cd"')) {
      fail("v58.0 Regression: AccountsFlow-ERP (/accounts/) missing Tab 12 Form 3CD & Asset QR pane!");
    }

    // v59.0 Tracks T3, T4, T5 & T6 Permanent Gates
    if (!cAppV38.includes('import("/tools/live-firestore-hydrator.js")') || !afJsV521.includes('import("/tools/live-firestore-hydrator.js")')) {
      fail("v59.0 Track T3 Regression: Customer Console & AccountsFlow-ERP must lazily import /tools/live-firestore-hydrator.js!");
    }
    if (!fs.existsSync(path.join(ROOT, "scripts/assemble-accountsflow.mjs")) || !fs.existsSync(path.join(ROOT, ".github/workflows/deploy-accountsflow.yml"))) {
      fail("v59.0 Track T5 Regression: Missing standalone AccountsFlow-ERP assembler or deploy-accountsflow.yml!");
    }
    if (!fs.existsSync(path.join(ROOT, "COMMERCIAL_PILOT_GO_LIVE_SIGNOFF_V59.md")) || !fs.existsSync(path.join(ROOT, "LEGACY_ARCHIVE_MANIFEST_V59.md"))) {
      fail("v59.0 Track T6 Regression: Missing Commercial Pilot Go-Live Sign-Off or Legacy Archive Manifest!");
    }

    // v59.1 Permanent Meta-Gates: Firebase SDK Single-Version Parity (11.1.0) & Step 7 All-8 Dispatch
    if (!afWfSrc.includes('TARGETS=("distribution" "retail" "stock" "build" "restaurant" "hrms" "crm" "accounts" "pharma" "pharmadist")')) {
      fail("v59.1 Regression: assemble-flowverse.yml Step 7 TARGETS must include all 8 standalone apps incl. accounts!");
    }
    for (const fbConsumer of [
      "console/app.js", "console/flowverse-guard.js", "vendor/vendor.js",
      "hrms/hrms.js", "crm/crm.js", "accounts/accounts.js"
    ]) {
      const fbTxt = fs.readFileSync(path.join(ROOT, fbConsumer), "utf-8");
      const fbVers = [...new Set([...fbTxt.matchAll(/firebasejs\/([0-9.]+)\//g)].map((m) => m[1]))];
      if (fbVers.some((v) => v !== "11.1.0")) {
        fail(`v59.1 Firebase SDK Parity Gate: ${fbConsumer} uses mismatched Firebase SDK (${fbVers.join(", ")}) — must match 11.1.0 so getApps()[0] shares SSO Auth!`);
      }
    }

    // v60.0 Complete 8-App Audit Meta-Gates (Zero Broken IDs, Authorized Purchase Paths, Guard Standalone Parity, FY 2025-26 Law)
    if (afJsV521.includes("af-rw-inflow") || afJsV521.includes("af-rw-outflow") || afJsV521.includes("af-rw-recv")) {
      fail("v60.0 Regression: accounts/accounts.js must target real Tab 1 Runway IDs (#af-cf-sales, #af-cf-opex, #af-cf-recv, #af-cf-pay)!");
    }
    if (cAppV38.includes('"tenants", activeWorkspaceUid, "purchases"') || fs.readFileSync(path.join(ROOT, "console/tools/live-firestore-hydrator.js"), "utf-8").includes('"tenants", wsUid, "purchases"')) {
      fail("v60.0 Regression: tenants purchase reads MUST use authorized collection 'purchase_invoices' (not non-existent 'purchases')!");
    }
    if (!guardV36.includes("accountsflow-erp.pages.dev")) {
      fail("v60.0 Regression: console/flowverse-guard.js STANDALONE_HOSTS must include accountsflow-erp.pages.dev (all 8 standalone domains)!");
    }
    if (!afEngV51.includes("SEC_206C1H_ABOLISHED_APR2025")) {
      fail("v60.0 Statutory Regression: evaluateSec194qVs206c1h() must reflect Finance Act 2025 omission of Sec 206C(1H) from 01-Apr-2025!");
    }

    // v61.0 Commercial Launch Certification Gates (Zero Blank-Tab Print Traps, AccountsFlow Quick Jump, Quick-6 MSME Strip, 2026 Dual Citations)
    for (const [pLabel, pSrc] of [["console/app.js", cAppV38], ["vendor/vendor.js", vJsV38]]) {
      if (pSrc.includes('window.open("", "_blank", "noopener,noreferrer")')) {
        fail(`v61.0 Print Regression: ${pLabel} must NEVER call window.open("", "_blank", "noopener,noreferrer") (always returns null & opens blank white tab — use hidden iframe print)!`);
      }
    }
    if (!cHtmlV38.includes('id="fv-quick6-daily-strip"') || cHtmlV38.includes("across all 7 apps")) {
      fail("v61.0 UX Regression: console/index.html must include #fv-quick6-daily-strip and zero 'across all 7 apps' copy!");
    }
    if (!afHtmlV51.includes('id="af-tab-jump"') || !afEngV51.includes("37(2)(g)")) {
      fail("v61.0 AccountsFlow Regression: accounts/ must include #af-tab-jump 12-tab switcher and Income-tax Act 2025 Sec 37(2)(g) citation!");
    }

    // v63.0 Approved Brand Identity Gates: Enlarged FV Favicon, 8 Individual v61 App Favicons, [FV › App Logo › 3-Color Name], No -ERP on HRMS/CRMS
    if (!guardV36.includes("getFlowVerseFullAppLockupHtml(appId") || !guardV36.includes("enforceOfficialAppFavicon")) {
      fail("v63.0 Brand Gate: console/flowverse-guard.js must render [FV › App Logo › 3-Color Name] lockup & individual app favicon!");
    }
    if (!fcV37.includes('hrms:         { blue: "HRMS",         purple: "Flow", pill: "",') || !fcV37.includes('crm:          { blue: "CRMS",         purple: "Flow", pill: "",') || !fcV37.includes('retail:       { blue: "Retail",       purple: "Flow", pill: "-ERP",')) {
      fail("v63.0 Brand Gate: FLOWVERSE_APP_WORDMARK_PARTS must give RetailFlow -ERP and keep HRMSFlow/CRMSFlow without -ERP pill!");
    }
    for (const favKey of ["fv", "distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"]) {
      for (const suf of ["-v63.svg", "-32.png", "-48.png"]) {
        if (!fs.existsSync(path.join(ROOT, `console/favicon-${favKey}${suf}`))) {
          fail(`v63.0 Brand Gate: Missing console/favicon-${favKey}${suf}!`);
        }
      }
    }
    if (!fs.existsSync(path.join(ROOT, "apps/distributionflow/src/components/FvLogoPrefix.tsx"))) {
      fail("v63.0 Brand Gate: Missing apps/distributionflow/src/components/FvLogoPrefix.tsx!");
    }
    const twCfg = fs.readFileSync(path.join(ROOT, "apps/distributionflow/tailwind.config.js"), "utf-8");
    if (!twCfg.includes("emerald:") || !twCfg.includes("#1d4ed8") || !twCfg.includes("#7c3aed")) {
      fail("v63.0 Brand Gate: apps/distributionflow/tailwind.config.js must remap emerald/teal/indigo to official FlowVerse-ERP Brand Theme!");
    }
    const rfLogoSvg = fs.readFileSync(path.join(ROOT, "apps/distributionflow/public/retailflow-logo.svg"), "utf-8");
    if (!rfLogoSvg.includes("#2563EB") || !rfLogoSvg.includes("#F97316") || !rfLogoSvg.includes("#7C3AED")) {
      fail("v63.0 Brand Gate: apps/distributionflow/public/retailflow-logo.svg must use the v61 FlowVerse RetailFlow POS Terminal SVG!");
    }

    // v64.0 PharmaFlow-ERP (9th App) Permanent Commercial & Statutory Gates
    const phEngV64 = fs.readFileSync(path.join(ROOT, "pharma/pharma-engine.js"), "utf-8");
    const phJsV64 = fs.readFileSync(path.join(ROOT, "pharma/pharma.js"), "utf-8");
    if (!phEngV64.includes("computePharmaSaleBill") || !phEngV64.includes("computePharmaPurchaseEntry") || !phEngV64.includes("DPCO MRP VIOLATION")) {
      fail("v64.0 PharmaFlow Gate: pharma/pharma-engine.js missing core Sales/Purchase/MRP-Lock engines!");
    }
    const phBootIdx = phJsV64.indexOf("applyBridge({ workspaceUid:");
    if (phBootIdx >= 0 && /^\s*(?:let|const)\s+[A-Za-z_$]/m.test(phJsV64.slice(phBootIdx))) {
      fail("v64.0 Boot-Order TDZ Gate: pharma/pharma.js MUST NOT declare top-level let/const after applyBridge()!");
    }
    if (!vHtmlV38.includes('id="v-pharmaflow-commercials-card"') || !vHtmlV38.includes('id="v-pharmadist-commercials-card"')) {
      fail("v65.0 Vendor Gate: vendor/index.html missing PharmaRetailFlow or PharmaDistFlow commercial cards!");
    }
    const pdEngV65 = fs.readFileSync(path.join(ROOT, "pharmadist/pharmadist-engine.js"), "utf-8");
    const pdJsV65 = fs.readFileSync(path.join(ROOT, "pharmadist/pharmadist.js"), "utf-8");
    if (!pdEngV65.includes("computeWholesalePharmaInvoice") || !pdEngV65.includes("RULE 65(5) DL BLOCK") || !pdEngV65.includes("evaluateChemistExpiryClaim")) {
      fail("v65.0 PharmaDistFlow Gate: pharmadist/pharmadist-engine.js missing Wholesale Billing, Rule 65(5) DL Gate or Expiry Claim engine!");
    }
    const pdBootIdx = pdJsV65.indexOf("applyBridge({ workspaceUid:");
    if (pdBootIdx >= 0 && /^\s*(?:let|const)\s+[A-Za-z_$]/m.test(pdJsV65.slice(pdBootIdx))) {
      fail("v65.0 Boot-Order TDZ Gate: pharmadist/pharmadist.js MUST NOT declare top-level let/const after applyBridge()!");
    }
    const phB2bV66 = fs.readFileSync(path.join(ROOT, "pharma-b2b/pharma-b2b-engine.js"), "utf-8");
    if (!phB2bV66.includes("validateMutualPharmaDlKyc") || !phB2bV66.includes("splitMultiStockistPharmaCart") || !phB2bV66.includes("receiveDispatchedOrderIntoRetailerStock") || !phB2bV66.includes("classifyExpiredReturnGstRoute")) {
      fail("v66.0 Pharma B2B Gate: pharma-b2b/pharma-b2b-engine.js missing core B2B Marketplace engines!");
    }
    // v66.1 Permanent Even-Segment Firestore Path Meta-Gate (prevents 3-segment/odd Firestore doc crashes!)
    const emuV661 = fs.readFileSync(path.join(ROOT, "tests/emulator-rules.test.mjs"), "utf-8");
    for (const dm of emuV661.matchAll(/\bdoc\(\s*[A-Za-z_$][\w$]*\s*,([^)]+)\)/g)) {
      const segs = dm[1].split(",").map((s) => s.trim()).filter(Boolean);
      if (segs.length >= 2 && segs.every((s) => !s.includes("/")) && segs.length % 2 !== 0) {
        fail(`v66.1 Even-Segment Meta-Gate: tests/emulator-rules.test.mjs has ODD-segment doc() path: doc(..., ${dm[1].trim()})!`);
      }
    }
    if (fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8").includes("match /ph_b2b/{col}/{docId}")) {
      fail("v66.1 Even-Segment Meta-Gate: firestore.rules MUST use 4-segment match /ph_b2b/hub/{col}/{docId} (not odd 3-segment path)!");
    }
    const phP4V67 = fs.readFileSync(path.join(ROOT, "pharma-b2b/pharma-phase4-engine.js"), "utf-8");
    if (!phP4V67.includes("parsePharmaGs1OrBarcode") || !phP4V67.includes("validateAndBuildRxAttachment") || !phP4V67.includes("createPharmaBranchTransfer") || !phP4V67.includes("enqueueOfflinePharmaTxn")) {
      fail("v67.0 Pharma Phase 4 Gate: pharma-b2b/pharma-phase4-engine.js missing GS1/Rx/Rule55/Offline engines!");
    }

    const qaWfPath = path.join(ROOT, ".github/workflows/flowverse-qa-suite.yml");
    if (!fs.existsSync(qaWfPath)) {
      fail("Missing .github/workflows/flowverse-qa-suite.yml (Firebase Emulator + Playwright E2E workflow)");
    } else {
      const qaCheck = validateWorkflowYamlContent("flowverse-qa-suite.yml", fs.readFileSync(qaWfPath, "utf-8"));
      if (!qaCheck.ok) { for (const e of qaCheck.errors) fail(e); }
      else {
        const qaTxt = fs.readFileSync(qaWfPath, "utf-8");
        if (qaTxt.includes("runs-on: ubuntu-latest")) {
          fail("v30.1 Regression: flowverse-qa-suite.yml must pin ubuntu-24.04 (not ubuntu-latest / ubuntu26.04 which breaks Playwright Chromium)");
        }
        if (qaTxt.includes("@firebase/rules-unit-testing@3.0.4") && qaTxt.includes("firebase@11.")) {
          fail("v30.1 Regression: @firebase/rules-unit-testing@3.0.4 requires firebase@^10.0.0 (not firebase@11)");
        }
        console.log("✔ QA Workflow YAML, Runner Pin & Peer-Dep Gates OK: .github/workflows/flowverse-qa-suite.yml");
      }
    }
  }
} else {
  fail("Missing .github/workflows/assemble-flowverse.yml");
}

// 5. Validate firestore.rules
const rulesPath = path.join(ROOT, "firestore.rules");
if (!fs.existsSync(rulesPath)) {
  fail("Missing firestore.rules in repository root");
} else {
  const rules = fs.readFileSync(rulesPath, "utf-8");
  const bytes = Buffer.byteLength(rules, "utf-8");
  const nonCommentRules = rules.split(/\r?\n/).filter((l) => !l.trim().startsWith("//")).join("\n");
  const ncBytes = Buffer.byteLength(nonCommentRules, "utf-8");
  const matchCount = (nonCommentRules.match(/^\s*match\s+[^\n{]+\{/gm) || []).length;
  const allowCount = (nonCommentRules.match(/\ballow\s+[^;]+;/g) || []).length;
  if (ncBytes >= 168000) fail(`firestore.rules non-comment size is ${ncBytes} bytes (exceeds 168KB AST-safe budget — compiled executable risks breaching Firebase 256KB limit!)`);
  if (matchCount > 142) fail(`v65.0 10-App Rules Budget: firestore.rules has ${matchCount} match blocks (must stay <= 142 out of 150 AST-safe limit)`);
  if (allowCount > 520) fail(`firestore.rules has ${allowCount} allow statements (exceeds 520 AST-safe limit)`);
  if (!rules.includes("rules_version = '2';")) fail("firestore.rules missing rules_version = '2';");
  const opens = (rules.match(/\{/g) || []).length;
  const closes = (rules.match(/\}/g) || []).length;
  if (opens !== closes) fail(`firestore.rules unbalanced braces: {=${opens}, }=${closes}`);
  for (const marker of [
    "match /flowverse_meta/bootstrap",
    "match /flowverse_admins/{uid}",
    "match /flowverse_customers/{uid}",
    "match /flowverse_plans/{planId}",
    "match /flowverse_quotes/{quoteId}",
    "match /flowverse_platform/{docId}",
    "reqCol in ['flowverse_upgrade_requests', 'flowverse_tickets']",
    "match /flowverse_audit_logs/{logId}",
    "match /flowverse_staff_invites/{inviteCode}",
    "match /flowverse_staff_links/{memberUid}",
    "match /flowverse_workspaces/{workspaceUid}",
    "match /flowverse_workspace_audit_logs/{logId}",
    "match /flowverse_telemetry/{workspaceUid}",
    "match /flowverse_invoices/{invoiceId}",
    "match /public_menu/{itemId}",
    "match /qr_orders/{orderId}",
    "match /qr_tokens/{token}",
    "match /refunds/{refundId}",
    "function isRfManager(restId)",
    "function isRfKitchen(restId)",
    "function isQrTokenAuthorizedForTable(restId, token, tableNo)",
    "duration.value(15, 'd')",
    "rtCol in ['active_sessions', 'sync_events']",
    "masterCol in ['branches', 'parties', 'items']",
    "uCol in ['users', 'userOrg', 'bf_users', 'bf_userOrg', 'sf_users', 'sf_userOrg']",
    "mpCol in ['bf_meta', 'bf_platform']",
    "function isSubscriptionActive(c)",
    "function expectedModuleRole()",
    "function isAuthoritativeUserLinkWrite(d, uid)",
    "function callerVendorId()",
    "function isSameVendor(d)",
    "function canVendorList(d)",
    "match /flowverse_preallocations/{emailKey}",
    "match /flowverse_payments/{paymentId}",
    "match /flowverse_release_history/{releaseId}",
    "match /bf_orgs/{orgId}",
    "function isBfManager(orgId)",
    "function isBfSiteOp(orgId)",
    "match /material_issues/{issueId}",
    "match /requisitions/{reqId}",
    "match /sf_orgs/{orgId}",
    "match /df_orgs/{orgId}",
    "function isDfOrgMember(orgId)",
    "function isDfManager(orgId)",
    "function isDfOp(orgId)",
    "match /rt_orgs/{orgId}",
    "match /hr_orgs/{orgId}",
    "match /employee_sensitive/{empId}",
    "match /cr_orgs/{orgId}",
    "match /quotations/{quoteId}",
    "function isRtOrgMember(orgId)",
    "function isRtManager(orgId)",
    "function isRtOp(orgId)",
    "function isSfManager(orgId)",
    "function isSfOperator(orgId)",
    "match /transactions/{txnId}",
    "match /rf_restaurants/{restId}",
    "function hasFlowverseModule(appId)",
    "function isBfOrgMember(orgId)",
    "function hasInventoryModule()",
    "function isSfOrgMember(orgId)",
    "function isRfRestaurantMember(restId)",
    "function isEffectiveStaffReadOnly()",
    "affectedKeys().hasOnly",
    "existsAfter(/databases/$(database)/documents/flowverse_meta/bootstrap)"
  ]) {
    if (!rules.includes(marker)) fail(`firestore.rules missing required rule block: ${marker}`);
  }
  // Phase 1 strict cross-tenant anti-regression assertions
  if (rules.includes("request.auth.uid == uid || isFlowverseModuleAuthorized('build')") ||
      rules.includes("request.auth.uid == uid || isFlowverseModuleAuthorized('stock')") ||
      rules.includes("request.auth.uid == uid || isFlowverseModuleAuthorized('restaurant')")) {
    fail("Phase 1 Security Regression: *_users/{uid} must NEVER allow arbitrary module subscribers to read other users!");
  }
  if (rules.includes("get(/databases/$(database)/documents/bf_users/$(request.auth.uid))") ||
      rules.includes("get(/databases/$(database)/documents/sf_users/$(request.auth.uid))")) {
    fail("Phase 1 Security Regression: org rules must NEVER trust user-writable bf_users/sf_users docs!");
  }
  if (!rules.includes("'syncSettings'") || !rules.includes("request.resource.data.syncSettings is map") || !rules.includes("request.resource.data.syncSettings.size() <= 10")) {
    fail("v32.5 Regression: firestore.rules flowverse_customers update rule must allow 'syncSettings' and require syncSettings is map!");
  }
  console.log(`✔ Rules OK (Phase 1 Strict Per-Tenant + MCA Immutable Audit + SyncSettings): firestore.rules (${bytes.toLocaleString()} bytes, ${opens} balanced blocks)`);
}

// 6. Verify all 4 live Firestore test suites use non-reserved document IDs (never ^__.*__$)
for (const liveScript of [
  "scripts/test-stockflow-firestore.mjs",
  "scripts/test-buildflow-firestore.mjs",
  "scripts/test-distributionflow-firestore.mjs",
  "scripts/test-retailflow-firestore.mjs"
]) {
  const liveSrc = fs.readFileSync(path.join(ROOT, liveScript), "utf-8");
  if (/TEST_ORG\s*=\s*["']__.*__["']/.test(liveSrc)) {
    fail(`Reserved Firestore ID regression in ${liveScript}: TEST_ORG must NEVER match ^__.*__$!`);
  }
}

if (failures > 0) {
  console.error(`Verification failed with ${failures} error(s).`);
  process.exit(1);
}

for (const [label, scriptRel] of [
  ["Customer Console", "scripts/test-customer-console.mjs"],
  ["Vendor Console", "scripts/test-vendor-console.mjs"],
  ["RestaurantFlow", "scripts/test-restaurantflow.mjs"],
  ["StockFlow-ERP", "scripts/test-stockflow.mjs"],
  ["BuildFlow-ERP", "scripts/test-buildflow.mjs"],
  ["DistributionFlow-ERP", "scripts/test-distributionflow.mjs"],
  ["RetailFlow POS", "scripts/test-retailflow.mjs"],
  ["HRMSFlow", "scripts/test-hrmsflow.mjs"],
  ["CRMSFlow", "scripts/test-crmsflow.mjs"],
  ["AccountsFlow-ERP", "scripts/test-accountsflow.mjs"],
  ["Lazy Ops Tools (Track T1)", "scripts/test-ops-tools.mjs"],
  ["Real-Life 8-App Case Study (v60.0)", "scripts/run-real-life-case-study.mjs"],
  ["PharmaRetailFlow-ERP (9th App — v65.0)", "scripts/test-pharmaflow.mjs"],
  ["PharmaDistFlow-ERP (10th App — v65.0)", "scripts/test-pharmadist.mjs"],
  ["Pharma B2B Marketplace (Phase 3 — v66.0)", "scripts/test-pharma-b2b.mjs"],
  ["Pharma Phase 4 Advanced Ops (v67.0)", "scripts/test-pharma-phase4.mjs"]
]) {
  try {
    execFileSync(process.execPath, [path.join(ROOT, scriptRel)], { stdio: "inherit" });
  } catch (err) {
    console.error(`::error::Automated ${label} QA Suite failed.`);
    process.exit(1);
  }
}
console.log("✔ All FlowVerse v67.0 pre-deploy & automated QA checks passed.");
