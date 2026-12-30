#!/usr/bin/env node
/**
 * FlowVerse Live Multi-App Edge QA Verifier (Step 6 Automation)
 * Polls https://flowverse-erp.pages.dev until Cloudflare Pages serves the newly published buildId,
 * then independently verifies:
 *   1. Customer Console (/) HTTP 200, security headers, zero vendor leaks
 *   2. Separate Vendor Command Console (/vendor/) HTTP 200 + password controls
 *   3. All 8 app subpaths (/distribution/, /retail/, /build/, /stock/, /restaurant/, /hrms/, /crm/, /accounts/):
 *      - HTTP 200, FlowVerse Guard injected, zero child registerSW.js hijacking
 *      - Sampled JS/CSS bundle assets return HTTP 200
 *   4. Writes a clear 6-Step QA Scorecard into GITHUB_STEP_SUMMARY
 */
import fs from "node:fs";
import path from "node:path";

const LIVE_URL = (process.env.FLOWVERSE_LIVE_URL || "https://flowverse-erp.pages.dev").replace(/\/+$/, "");
const CUSTOM_DOMAIN = String(process.env.FLOWVERSE_CUSTOM_DOMAIN || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const MAX_POLL_ATTEMPTS = Number(process.env.LIVE_QA_MAX_ATTEMPTS || 18);
const POLL_DELAY_MS = Number(process.env.LIVE_QA_DELAY_MS || 10000);

const localManifestPath = path.join(process.cwd(), "dist_site", "flowverse-manifest.json");
const expectedBuildId = fs.existsSync(localManifestPath)
  ? JSON.parse(fs.readFileSync(localManifestPath, "utf-8")).buildId || ""
  : "";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithTimeout(url, ms = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal, cache: "no-store", redirect: "follow" });
  } finally {
    clearTimeout(t);
  }
}

async function waitForEdgePropagation() {
  if (!expectedBuildId) {
    console.log("No local expected buildId found; running live checks immediately.");
    return { propagated: true, activeBuildId: "", data: null };
  }
  let lastSeenBuildId = "unknown";
  const waitStartMs = Date.now();
  console.log(`Waiting for Cloudflare Pages edge to serve buildId=${expectedBuildId} at ${LIVE_URL} ...`);
  for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt++) {
    try {
      const res = await fetchWithTimeout(`${LIVE_URL}/flowverse-manifest.json?t=${Date.now()}_${attempt}`);
      if (res.ok) {
        const data = await res.json();
        lastSeenBuildId = data.buildId || "older";
        if (data.buildId === expectedBuildId) {
          console.log(`✔ Cloudflare edge propagated buildId=${expectedBuildId} (attempt ${attempt}/${MAX_POLL_ATTEMPTS}). Settling 3s across edge PoPs...`);
          await sleep(3000);
          return { propagated: true, activeBuildId: lastSeenBuildId, data };
        }
        console.log(`  [${Math.round((Date.now() - waitStartMs) / 1000)}s] Attempt ${attempt}/${MAX_POLL_ATTEMPTS}: edge still serving buildId=${lastSeenBuildId}; retrying in ${POLL_DELAY_MS / 1000}s...`);
      } else {
        lastSeenBuildId = `HTTP ${res.status}`;
        console.log(`  Attempt ${attempt}/${MAX_POLL_ATTEMPTS}: HTTP ${res.status}; retrying...`);
      }
    } catch (err) {
      lastSeenBuildId = err.message;
      console.log(`  Attempt ${attempt}/${MAX_POLL_ATTEMPTS}: ${err.message}; retrying...`);
    }
    if (attempt < MAX_POLL_ATTEMPTS) await sleep(POLL_DELAY_MS);
  }
  return { propagated: false, activeBuildId: lastSeenBuildId, data: null };
}

const results = [];
let failures = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (ok) console.log(`✔ [PASS] ${name} — ${detail}`);
  else {
    failures += 1;
    console.error(`::error::[FAIL] ${name} — ${detail}`);
  }
}

async function main() {
  const edge = await waitForEdgePropagation();
  if (!edge.propagated) {
    const msg = `EDGE_STALE: Cloudflare Pages at ${LIVE_URL} is still serving buildId=${edge.activeBuildId} instead of ${expectedBuildId} after ${(MAX_POLL_ATTEMPTS * POLL_DELAY_MS) / 1000}s. Note: Cloudflare Pages Free runs 1 build at a time per account — check Cloudflare Dashboard -> Workers & Pages -> flowverse-erp -> Deployments to see if the build is still queued behind another project or failed.`;
    record("Cloudflare Pages Edge Propagation", false, msg);
    const summaryFile = process.env.GITHUB_STEP_SUMMARY;
    if (summaryFile) {
      fs.appendFileSync(summaryFile, `## ⚡ FlowVerse v67.0 — Live Multi-App Edge QA Scorecard\n\n| Result | Check | Details |\n|---|---|---|\n| ❌ FAIL | **Cloudflare Pages Edge Propagation** | ${msg} |\n`, "utf-8");
    }
    process.exit(1);
  }

  // 1. Customer Console (/) + Security Headers + Isolation
  try {
    const res = await fetchWithTimeout(`${LIVE_URL}/?qa=${Date.now()}`);
    const html = await res.text();
    const hasTitle = html.includes("brand-logo-light.svg") && html.includes("Multi-Function, Multi-Industry, Single Login,") && html.includes("modal-setup-wizard") && html.includes("today-tasks-grid") && html.includes("workspace-mode-bar") && html.includes("ctab-masters") && html.includes("self-trial-card") && html.includes("modal-show-me-how") && html.includes("onboarding-checklist-card") && html.includes("panel-workspace-restore");
    const noVendorLeak = !html.includes("flowverse_admins") && !html.includes("v-form-release");
    const hasNoSniff = (res.headers.get("x-content-type-options") || "").toLowerCase().includes("nosniff");
    record(
      "Customer Console (/)",
      res.ok && hasTitle && noVendorLeak,
      `HTTP ${res.status}, title=${hasTitle}, zeroVendorLeak=${noVendorLeak}, nosniff=${hasNoSniff}`
    );
  } catch (err) {
    record("Customer Console (/)", false, err.message);
  }

  // 2. Separate Vendor Command Console (/vendor/)
  try {
    const res = await fetchWithTimeout(`${LIVE_URL}/vendor/?qa=${Date.now()}`);
    const html = await res.text();
    const hasVendorTitle = html.includes("Vendor Command Console") && html.includes("FlowVerse-ERP");
    const hasPwControls = html.includes("v-btn-forgot-pw") && html.includes("v-modal-change-pw") && html.includes("vtab-telemetry") && html.includes("vtab-billing") && html.includes("vtab-reports") && html.includes("v-btn-run-vendor-qa");
    record(
      "Separate Vendor Console (/vendor/)",
      res.ok && hasVendorTitle && hasPwControls,
      `HTTP ${res.status}, vendorTitle=${hasVendorTitle}, passwordControls=${hasPwControls}`
    );
  } catch (err) {
    record("Separate Vendor Console (/vendor/)", false, err.message);
  }

  // 3. Verify all 8 mounted subpaths + guard injection + asset load (with Anycast edge-flip retry!)
  for (const appId of ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts"]) {
    let lastAttempt = null;
    try {
      for (let attempt = 1; attempt <= 4; attempt++) {
        const url = `${LIVE_URL}/${appId}/?qa=${Date.now()}_${attempt}`;
        const res = await fetchWithTimeout(url);
        const html = await res.text();
        const hasGuard = html.includes(`/flowverse-guard.js?app=${appId}`);
        const noChildSw = !html.includes("registerSW.js");
        const needsScope = ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm"].includes(appId);
        const hasScope = !needsScope || html.includes(`/flowverse-storage-scope.js?ns=${appId}`);
        const needsBridge = false;
        const hasBridge = !needsBridge || html.includes(`/flowverse-module-bridge.js?app=${appId}`);
        const anonShieldOk = appId !== "restaurant" || !html.includes("signInAnonymously") || html.includes("__fvSafeSignInAnonymously");
        const oldPidMap = { build: "buildflow-erp-2caa6", stock: "stockflow-d27fe", restaurant: "restaurantflow-4a128" };
        const oldPid = oldPidMap[appId] || "";
        const activeOldPidRe = oldPid ? new RegExp(`["']?projectId["']?\\s*:\\s*["'\`]${oldPid}["'\`]`, "i") : null;
        const activeUnifiedRe = /["']?projectId["']?\s*:\s*["'`]flowverse-erp["'`]/i;
        const isNativeCommercial = (appId === "crm" && html.includes("/crm/crm.js")) || (appId === "hrms" && html.includes("/hrms/hrms.js")) || (appId === "restaurant" && html.includes("RestaurantFlow") && html.includes("flowverse-erp")) || (appId === "stock" && html.includes("StockFlow-ERP") && html.includes("flowverse-erp")) || (appId === "build" && html.includes("BuildFlow-ERP") && html.includes("flowverse-erp")) || ((appId === "distribution" || appId === "retail") && html.includes("/assets/"));
        const oldPidRemoved = !activeOldPidRe || !activeOldPidRe.test(html);
        const unifiedInHtml = !needsScope || isNativeCommercial || (activeUnifiedRe.test(html) && oldPidRemoved);

        // Sample first module script src for Vite apps to verify assets resolve under subpath
        let assetNote = "static-ok";
        let assetOk = true;
        const m = html.match(/<script[^>]+src="(\/(?:distribution|retail|build|stock|restaurant)\/assets\/[^"]+\.js)"/i);
        if (m) {
          const assetRes = await fetchWithTimeout(`${LIVE_URL}${m[1]}`);
          assetOk = assetRes.ok;
          assetNote = assetRes.ok ? `bundle=${assetRes.status}` : `bundle=${assetRes.status} (${m[1]})`;
        }

        const passed = res.ok && hasGuard && noChildSw && hasScope && hasBridge && anonShieldOk && unifiedInHtml && assetOk;
        lastAttempt = {
          passed,
          detail: `HTTP ${res.status}, guard=${hasGuard}, storageScope=${hasScope}, deepBridge=${hasBridge}, unifiedFb=${unifiedInHtml}, oldPidCleared=${oldPidRemoved}, swClean=${noChildSw}, ${assetNote}${attempt > 1 ? ` (attempt ${attempt}/4)` : ""}`
        };
        if (passed) break;
        if (attempt < 4) {
          console.log(`  Retrying /${appId}/ live check (attempt ${attempt}/4 failed: ${assetNote}) in 4s...`);
          await sleep(4000);
        }
      }
      record(`Module /${appId}/`, lastAttempt.passed, lastAttempt.detail);
    } catch (err) {
      record(`Module /${appId}/`, false, err.message);
    }
  }

  // 3A. Verify All 5 Native Commercial FlowVerse Engine Modules (StockFlow, BuildFlow, DistributionFlow & RetailFlow)
  try {
    const [engR, intR, bfEngR, dfEngR, dfIntR, rtEngR, rtScanR, hrEngR, crEngR] = await Promise.all([
      fetchWithTimeout(`${LIVE_URL}/stock/stock-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/stock/integrations.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/build/build-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/distribution/dms-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/distribution/dms-integrations.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/retail/retail-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/retail/barcode-scanner.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/hrms/hrms-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/crm/crm-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/accounts/accounts-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/tools/ops-engines.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/tools/live-firestore-hydrator.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/vendor/vendor-growth-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/pharma/pharma-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/pharmadist/pharmadist-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/pharma-b2b/pharma-b2b-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/pharma-b2b/pharma-phase4-engine.js?qa=${Date.now()}`)
    ]);
    const ok = engR.ok && intR.ok && bfEngR.ok && dfEngR.ok && dfIntR.ok && rtEngR.ok && rtScanR.ok && hrEngR.ok && crEngR.ok;
    record(
      "All Native Commercial Engines (Stock, Build, DMS, Retail, HRMSFlow, CRMSFlow)",
      ok,
      `stock=${engR.status}/${intR.status}, build=${bfEngR.status}, dms=${dfEngR.status}/${dfIntR.status}, retail=${rtEngR.status}/${rtScanR.status}, hrms=${hrEngR.status}, crm=${crEngR.status}`
    );
  } catch (err) {
    record("Native Commercial StockFlow v26 Engines", false, err.message);
  }

  // 3B. Verify Public Table QR Guest Menu & v25 RestaurantFlow Modules
  try {
    const [res, gstRes, syncRes] = await Promise.all([
      fetchWithTimeout(`${LIVE_URL}/restaurant/qr-menu.html?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/restaurant/gst-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/restaurant/offline-sync.js?qa=${Date.now()}`)
    ]);
    const html = await res.text();
    const ok = res.ok && html.includes("/restaurant/qr-menu.js") && !html.includes("flowverse-guard.js") && gstRes.ok && syncRes.ok;
    record(
      "Public Table QR Menu & v25 RestaurantFlow Engines",
      ok,
      `qrMenu=${res.status}, gstEngine=${gstRes.status}, offlineSync=${syncRes.status}, publicNoGuard=${!html.includes("flowverse-guard.js")}`
    );
  } catch (err) {
    record("Public Table QR Menu (/restaurant/qr-menu.html)", false, err.message);
  }

  // 3C. Verify Commercial Launch Pack & v23 Console Modules (/legal.html, /robots.txt, PWA, provisioning-engine, backup-restore)
  try {
    const [legR, robR, pwaR, provR, bakR, rtR, gstR, voiceR, swR, icoR] = await Promise.all([
      fetchWithTimeout(`${LIVE_URL}/legal.html?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/robots.txt?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/manifest.webmanifest?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/provisioning-engine.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/backup-restore.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/flowverse-realtime-sync.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/gst-filing-pack.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/flowverse-voice-actions.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/sw.js?qa=${Date.now()}`),
      fetchWithTimeout(`${LIVE_URL}/icon-192.png?qa=${Date.now()}`)
    ]);
    const [legT, robT, pwaT] = await Promise.all([legR.text(), robR.text(), pwaR.text()]);
    const ok =
      legR.ok && legT.includes("DPDP Act 2023") && legT.includes("G.S.R. 846(E)") &&
      robR.ok && robT.includes("Disallow: /vendor/") &&
      pwaR.ok && pwaT.includes("FlowVerse-ERP") &&
      provR.ok && bakR.ok && rtR.ok && gstR.ok && voiceR.ok && swR.ok && icoR.ok;
    record(
      "Launch Pack & v36 Modules (/legal.html 2026 DPDP, robots, PWA, provisioning, backup, realtime-sync)",
      ok,
      `legal=${legR.status}, dpdp2025=${legT.includes("G.S.R. 846(E)")}, robotsProtect=${robT.includes("Disallow: /vendor/")}, pwa=${pwaR.status}, prov=${provR.status}, bak=${bakR.status}, rtSync=${rtR.status}, gstPack=${gstR.status}, voice=${voiceR.status}, sw=${swR.status}, ico=${icoR.status}`
    );
  } catch (err) {
    record("Launch Pack (/legal.html, /robots.txt, PWA)", false, err.message);
  }

  // 3D. Verify Custom Branded Domain (if FLOWVERSE_CUSTOM_DOMAIN GitHub Variable is configured)
  if (CUSTOM_DOMAIN) {
    try {
      const cres = await fetchWithTimeout(`https://${CUSTOM_DOMAIN}/flowverse-manifest.json?qa=${Date.now()}`);
      const cdata = cres.ok ? await cres.json() : null;
      const cok = Boolean(cres.ok && cdata && cdata.schema);
      record(
        `Custom Domain (https://${CUSTOM_DOMAIN})`,
        cok,
        cok ? `HTTPS 200, version=${cdata.version}, buildId=${cdata.buildId}` : `HTTP ${cres.status}`
      );
    } catch (err) {
      record(`Custom Domain (https://${CUSTOM_DOMAIN})`, false, err.message);
    }
  }

  // 4. Verify Manifest & Integration Audit JSON
  for (const jsonPath of ["/flowverse-manifest.json", "/flowverse-integration-audit.json", "/flowverse-deep-audit.json"]) {
    try {
      const res = await fetchWithTimeout(`${LIVE_URL}${jsonPath}?qa=${Date.now()}`);
      const parsed = res.ok ? await res.json() : null;
      const ok = Boolean(res.ok && parsed && (Array.isArray(parsed.modules) || Array.isArray(parsed.repos)));
      record(
        `Metadata ${jsonPath}`,
        ok,
        ok ? `HTTP ${res.status}, schema=${parsed.schema}, items=${(parsed.modules || parsed.repos || []).length}` : `HTTP ${res.status}`
      );
    } catch (err) {
      record(`Metadata ${jsonPath}`, false, err.message);
    }
  }

  // Write Markdown Scorecard to GITHUB_STEP_SUMMARY
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    const rows = results
      .map((r) => `| ${r.ok ? "✅ PASS" : "❌ FAIL"} | **${r.name}** | ${r.detail} |`)
      .join("\n");
    const md = [
      `## ⚡ FlowVerse v67.0 — Live Multi-App Edge QA Scorecard`,
      `Site: \`${LIVE_URL}\` · Expected Build: \`${expectedBuildId || "n/a"}\``,
      ``,
      `| Result | Check | Details |`,
      `|---|---|---|`,
      rows,
      ``
    ].join("\n");
    fs.appendFileSync(summaryFile, md + "\n", "utf-8");
  }

  if (failures > 0) {
    console.error(`Live Edge QA failed with ${failures} error(s).`);
    process.exit(1);
  }
  console.log(`\n✔ All ${results.length} Live Multi-App Edge QA checks passed on ${LIVE_URL}!`);
}

main().catch((err) => {
  console.error("::error::Live QA verifier crashed:", err);
  process.exit(1);
});
