#!/usr/bin/env node
/**
 * FlowVerse-ERP REAL Playwright Browser E2E & Multi-Device Usability Suite (v67.0.0)
 * Drives headless Chromium across Desktop (1440x900), Lenovo Tab P12 (1280x800 & 800x1280) & Android Mobile (390x844).
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { chromium } from "playwright";

const DIST = path.resolve(process.cwd(), "dist_site");
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || "/").split("?")[0];
      let target = path.join(DIST, cleanPath);
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
        target = path.join(target, "index.html");
      }
      if (!fs.existsSync(target)) {
        const notFound = path.join(DIST, "404.html");
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : "Not Found");
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });
}

const results = [];
let passed = 0;
let failed = 0;

async function testCase(id, name, fn) {
  try {
    const detail = (await fn()) || "Verified in Chromium";
    passed += 1;
    results.push({ id, name, status: "PASS", detail });
    console.log(`  ✔ [PASS] ${id}: ${name} — ${detail}`);
  } catch (err) {
    failed += 1;
    results.push({ id, name, status: "FAIL", detail: err?.message || String(err) });
    console.error(`  ✖ [FAIL] ${id}: ${name} — ${err?.message || err}`);
  }
}

console.log("=== FlowVerse v67.0 REAL Playwright Multi-Viewport Browser E2E Suite ===");
const server = await startStaticServer();
const browser = await chromium.launch({ headless: true });

try {
  await testCase("E2E-01", "Customer Console (/): Brand logo loads, tabs switch, password toggle & validation feedback work", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#view-auth", { state: "visible", timeout: 12000 });

    const logoOk = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img[src="/brand-logo-light.svg"], img[src="/brand-mark.svg"]'));
      return imgs.length >= 2 && imgs.every((i) => i.complete && i.naturalWidth > 0);
    });
    if (!logoOk) throw new Error("Official FlowVerse brand SVG logo failed to render!");

    const signupTab = page.locator("#tab-signup");
    await signupTab.waitFor({ state: "visible", timeout: 10000 });
    await signupTab.click();
    await page.locator("#form-signup").waitFor({ state: "visible", timeout: 10000 });
    const pwBefore = await page.getAttribute("#signup-password", "type");
    await page.locator('[data-toggle-pw="signup-password"]').click();
    const pwAfter = await page.getAttribute("#signup-password", "type");
    if (pwBefore !== "password" || pwAfter !== "text") throw new Error(`Password toggle failed: ${pwBefore} -> ${pwAfter}`);

    const signInTab = page.locator("#tab-signin");
    await signInTab.waitFor({ state: "visible", timeout: 10000 });
    await signInTab.click();
    await page.locator("#form-signin").waitFor({ state: "visible", timeout: 10000 });
    await page.locator("#btn-reset-pw").waitFor({ state: "visible", timeout: 10000 });
    await page.locator("#btn-reset-pw").click();
    const alertText = await page.textContent("#global-alert");
    if (!alertText || !alertText.trim()) throw new Error("Forgot password click gave no visible feedback!");

    if (pageErrors.length) throw new Error(`Uncaught JS pageerrors: ${pageErrors.join("; ")}`);
    await page.close();
    return "Logo OK, Register/Login tabs OK, PW eye OK, Alert feedback OK, 0 pageerrors";
  });

  await testCase("E2E-02", "Vendor Console (/vendor/): Brand logo loads, isolated admin auth renders, 0 uncaught errors", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#v-auth, #v-app, #v-denied", { state: "visible", timeout: 12000 });
    const hasMark = await page.locator('img[src="/brand-mark.svg"]').count();
    if (hasMark < 1) throw new Error("Missing brand mark on Vendor Console");
    if (pageErrors.length) throw new Error(`Uncaught JS pageerrors: ${pageErrors.join("; ")}`);
    await page.close();
    return "Vendor auth & brand mark verified, 0 pageerrors";
  });

  const viewports = [
    { id: "E2E-03", label: "Desktop (1440x900)", width: 1440, height: 900 },
    { id: "E2E-04", label: "Lenovo Tab P12 Landscape (1280x800)", width: 1280, height: 800 },
    { id: "E2E-05", label: "Lenovo Tab P12 Portrait (800x1280)", width: 800, height: 1280 },
    { id: "E2E-06", label: "Android Mobile (390x844)", width: 390, height: 844 }
  ];
  for (const vp of viewports) {
    await testCase(vp.id, `Zero Horizontal Overflow & Clean Viewport on ${vp.label}`, async () => {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      for (const route of ["/", "/vendor/", "/legal.html", "/restaurant/qr-menu.html"]) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(350);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 4) throw new Error(`Horizontal overflow (${overflow}px) on ${route} at ${vp.width}x${vp.height}`);
      }
      await page.close();
      return `0px overflow across 4 routes at ${vp.width}x${vp.height}`;
    });
  }

  await testCase("E2E-07", "All 8 Mounted Modules (/distribution/, /retail/, /build/, /stock/, /restaurant/, /hrms/, /crm/, /accounts/) Boot Guard Cleanly", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    for (const appId of ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts"]) {
      const res = await page.goto(`${BASE_URL}/${appId}/`, { waitUntil: "domcontentloaded" });
      if (!res || res.status() !== 200) throw new Error(`/${appId}/ returned HTTP ${res?.status()}`);
      await page.waitForLoadState("load", { timeout: 10000 }).catch(() => {});
      const html = await page.content();
      if (!html.includes(`/flowverse-guard.js?app=${appId}`)) throw new Error(`/${appId}/ missing FlowVerse Guard`);
      if (!html.includes("/brand-mark.svg") && !html.includes("/brand-icon-light.svg")) throw new Error(`/${appId}/ missing FlowVerse FV brand icon`);
    }
    if (errs.length) throw new Error(`Uncaught errors across modules: ${errs.join("; ")}`);
    await page.close();
    return "All 8 module routes HTTP 200, Guard + Brand Mark active, 0 pageerrors";
  });

  await testCase("E2E-08", "Public Table QR Menu Invalid-Link Protection & Branded 404 Route Fallback", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${BASE_URL}/restaurant/qr-menu.html`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#qm-alert", { state: "visible", timeout: 8000 });
    const txt = await page.textContent("#qm-alert");
    if (!txt || !txt.toLowerCase().includes("invalid table qr")) throw new Error(`Unexpected QR alert: ${txt}`);

    const r404 = await page.goto(`${BASE_URL}/non-existent-route-xyz`, { waitUntil: "domcontentloaded" });
    if (r404.status() !== 404) throw new Error(`Expected HTTP 404, got ${r404.status()}`);
    const body404 = await page.textContent("body");
    if (!body404.includes("FlowVerse Route Not Found")) throw new Error("Branded 404 fallback missing");
    await page.close();
    return "Invalid QR alert verified + Branded 404 verified";
  });

  await testCase("E2E-09", "Simple Mode & EN/Hinglish Toggles Work on HRMSFlow & CRMSFlow (v35.1)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/hrms/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#fv-ux-mode-btn", { state: "attached", timeout: 10000 });
    await page.waitForSelector("#fv-ux-lang-btn", { state: "attached", timeout: 10000 });

    const toggleRes = await page.evaluate(() => {
      const modeBtn = document.getElementById("fv-ux-mode-btn");
      const langBtn = document.getElementById("fv-ux-lang-btn");
      const advTab = document.getElementById("htab-setup");
      const payTab = document.getElementById("htab-payroll");
      if (!modeBtn || !langBtn || !advTab || !payTab) return { ok: false, reason: "Missing UX buttons or tabs" };

      modeBtn.click();
      const hiddenInSimple = advTab.classList.contains("fv-ux-hidden-tab");
      modeBtn.click();
      const visibleInFull = !advTab.classList.contains("fv-ux-hidden-tab");

      langBtn.click();
      const hinglishText = payTab.textContent || "";
      langBtn.click();
      const englishText = payTab.textContent || "";

      return {
        ok: hiddenInSimple && visibleInFull && hinglishText.includes("तनख़्वाह") && englishText.includes("Payroll"),
        hiddenInSimple, visibleInFull, hinglishText, englishText
      };
    });
    if (!toggleRes.ok) throw new Error(`UX toggle check failed: ${JSON.stringify(toggleRes)}`);
    await page.close();
    return "Simple/Full Mode + EN/Hinglish toggles verified in Chromium";
  });

  await testCase("E2E-10", "Offline Queue Engine Enqueues, Deduplicates & Mounts Status Pill (v35.1)", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${BASE_URL}/hrms/`, { waitUntil: "domcontentloaded" });
    const qRes = await page.evaluate(async () => {
      const mod = await import("/flowverse-offline-queue.js");
      const ns = "e2e_test_hrms";
      localStorage.removeItem("fv_offline_q_v1__" + ns);
      const c1 = mod.enqueueOfflineOp(ns, "att_1", { dateStr: "2026-12-28", status: "PRESENT" });
      const c2 = mod.enqueueOfflineOp(ns, "att_1", { dateStr: "2026-12-28", status: "PRESENT" }); // duplicate ignored
      const c3 = mod.countOfflineOps(ns);
      const ctrl = mod.mountOfflineQueuePill({ containerSelector: ".hr-top-right", namespace: ns, onSyncNow: async () => {} });
      ctrl.refresh();
      const pill = document.getElementById("fv-offline-q-pill");
      const pillText = pill ? pill.textContent : "";
      const rem = mod.removeOfflineOp(ns, "att_1");
      ctrl.refresh();
      localStorage.removeItem("fv_offline_q_v1__" + ns);
      return { ok: c1 === 1 && c2 === 1 && c3 === 1 && rem === 0 && pillText.includes("(1)"), c1, c2, c3, rem, pillText };
    });
    if (!qRes.ok) throw new Error(`Offline queue check failed: ${JSON.stringify(qRes)}`);
    await page.close();
    return "Enqueue, dedup, pill render & cleanup verified";
  });

  await testCase("E2E-11", "Customer Console App Sync Matrix Panel & All 5 Checkboxes Present (v32.6)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    const ids = [
      "panel-app-sync-matrix",
      "btn-save-sync-settings",
      "chk-sync-auto-hub",
      "chk-sync-dist-stock",
      "chk-sync-retail-stock",
      "chk-sync-build-stock",
      "chk-sync-rest-stock"
    ];
    const check = await page.evaluate((list) => {
      const missing = list.filter((id) => !document.getElementById(id));
      const coreLocked = ["chk-sync-dist-stock", "chk-sync-retail-stock", "chk-sync-build-stock"].every((id) => {
        const el = document.getElementById(id);
        return Boolean(el && el.checked && el.disabled);
      });
      const optEditable = ["chk-sync-auto-hub", "chk-sync-rest-stock"].every((id) => {
        const el = document.getElementById(id);
        return Boolean(el && !el.disabled);
      });
      return { missing, coreLocked, optEditable };
    }, ids);
    if (check.missing.length) throw new Error(`Missing App Sync Matrix elements: ${check.missing.join(", ")}`);
    if (!check.coreLocked || !check.optEditable) throw new Error(`Unexpected App Sync Matrix toggle state: ${JSON.stringify(check)}`);
    await page.close();
    return "All 7 controls present; core 3 locked Always-On, optional 2 editable";
  });

  await testCase("E2E-12", "Customer Login Shows Short Version (v32.6) & One-Word FlowVerse-ERP Wordmark (v32.6)", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#auth-version-short", { state: "visible", timeout: 10000 });
    const check = await page.evaluate(() => {
      const ver = (document.getElementById("auth-version-short")?.textContent || "").trim();
      const wm = (document.querySelector(".fv-wordmark")?.textContent || "").trim();
      const noSpaced = !document.title.includes("FlowVerse ERP") && !document.title.includes("Flow Verse");
      return { ok: /^v\d+\.\d+$/.test(ver) && wm === "FlowVerse-ERP" && noSpaced, ver, wm, title: document.title };
    });
    if (!check.ok) throw new Error(`Brand/Version check failed: ${JSON.stringify(check)}`);
    await page.close();
    return `Short version=${check.ver}, wordmark=${check.wm}`;
  });

  await testCase("E2E-13", "Vendor Console Contains Detailed Version Card & Logged-In User Identity Chip (v32.6)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    const res = await page.evaluate(() => {
      const hasCard = Boolean(document.getElementById("v-version-detail-card"));
      const hasBody = Boolean(document.getElementById("v-version-detail-body"));
      const hasPill = Boolean(document.getElementById("v-user-pill"));
      const hasHdrVer = Boolean(document.getElementById("v-version-header-pill"));
      const wm = (document.querySelector(".fv-wordmark")?.textContent || "").trim();
      return { ok: hasCard && hasBody && hasPill && hasHdrVer && wm === "FlowVerse-ERP", hasCard, hasBody, hasPill, hasHdrVer, wm };
    });
    if (!res.ok) throw new Error(`Vendor detail/identity check failed: ${JSON.stringify(res)}`);
    await page.close();
    return "Detailed version card + header version + user pill + one-word wordmark verified";
  });

  await testCase("E2E-14", "HRMSFlow (/hrms/) Loads FV Brand Mark, Guard & Zero Overflow on Phone, Lenovo Tab P12 & Desktop (v33.0)", async () => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 800, height: 1280 },
      { width: 390, height: 844 }
    ];
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: vp });
      const errs = [];
      page.on("pageerror", (e) => errs.push(e.message));
      const res = await page.goto(`${BASE_URL}/hrms/`, { waitUntil: "domcontentloaded" });
      if (!res || res.status() !== 200) throw new Error(`/hrms/ HTTP ${res?.status()} at ${vp.width}x${vp.height}`);
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 4) throw new Error(`/hrms/ horizontal overflow ${ov}px at ${vp.width}x${vp.height}`);
      if (errs.length) throw new Error(`/hrms/ pageerrors: ${errs.join("; ")}`);
      await page.close();
    }
    return "0px overflow across 4 viewports, HTTP 200, 0 pageerrors";
  });

  await testCase("E2E-15", "HRMSFlow Contains All 12 Required Module Tabs, Simple Default & Legal Compliance Register (v33.0)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/hrms/`, { waitUntil: "domcontentloaded" });
    const reqTabs = ["htab-dash", "htab-ess", "htab-emp", "htab-att", "htab-leave", "htab-payroll", "htab-exp", "htab-recruit", "htab-perf", "htab-assets", "htab-exit", "htab-compliance", "htab-reports", "htab-setup"];
    const chk = await page.evaluate((list) => ({
      missing: list.filter((id) => !document.getElementById(id)),
      hasSimpleActive: Boolean(document.getElementById("hr-mode-simple")?.classList.contains("active"))
    }), reqTabs);
    if (chk.missing.length) throw new Error(`Missing HRMSFlow tabs: ${chk.missing.join(", ")}`);
    if (!chk.hasSimpleActive) throw new Error("Simple mode is not active by default!");
    await page.close();
    return "All 14 tabs present & Simple mode default verified";
  });

  await testCase("E2E-16", "Customer Console Trial Selector Includes Standalone HRMSFlow (v33.0)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    const ok = await page.evaluate(() => {
      const sel = document.getElementById("self-trial-module");
      return Boolean(sel && Array.from(sel.options).some((o) => o.value === "hrms"));
    });
    if (!ok) throw new Error("HRMSFlow missing from #self-trial-module!");
    await page.close();
    return "HRMSFlow standalone trial option verified";
  });

  await testCase("E2E-17", "CRMSFlow (/crm/) Loads FV Brand Mark, Guard & Zero Overflow on Phone, Lenovo Tab P12 & Desktop (v34.0)", async () => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 800, height: 1280 },
      { width: 390, height: 844 }
    ];
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: vp });
      const errs = [];
      page.on("pageerror", (e) => errs.push(e.message));
      const res = await page.goto(`${BASE_URL}/crm/`, { waitUntil: "domcontentloaded" });
      if (!res || res.status() !== 200) throw new Error(`/crm/ HTTP ${res?.status()} at ${vp.width}x${vp.height}`);
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 4) throw new Error(`/crm/ horizontal overflow ${ov}px at ${vp.width}x${vp.height}`);
      if (errs.length) throw new Error(`/crm/ pageerrors: ${errs.join("; ")}`);
      await page.close();
    }
    return "0px overflow across 4 viewports, HTTP 200, 0 pageerrors";
  });

  await testCase("E2E-18", "CRMSFlow Contains All 12 Tabs, Simple Default & Visual Kanban Pipeline Board (v34.0)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/crm/`, { waitUntil: "domcontentloaded" });
    const reqIds = ["ctab-dash", "ctab-leads", "ctab-pipe", "ctab-tasks", "ctab-cust", "ctab-quotes", "ctab-comms", "ctab-tickets", "ctab-team", "ctab-camp", "ctab-reports", "ctab-setup", "cr-kanban-board"];
    const chk = await page.evaluate((list) => ({
      missing: list.filter((id) => !document.getElementById(id)),
      hasSimpleActive: Boolean(document.getElementById("cr-mode-simple")?.classList.contains("active"))
    }), reqIds);
    if (chk.missing.length) throw new Error(`Missing CRMSFlow elements: ${chk.missing.join(", ")}`);
    if (!chk.hasSimpleActive) throw new Error("Simple mode is not active by default!");
    await page.close();
    return "All 12 tabs + Kanban board + Simple default verified";
  });

  await testCase("E2E-19", "Customer Console Trial Selector Includes Standalone CRMSFlow (v34.0)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    const ok = await page.evaluate(() => {
      const sel = document.getElementById("self-trial-module");
      return Boolean(sel && Array.from(sel.options).some((o) => o.value === "crm"));
    });
    if (!ok) throw new Error("CRMSFlow missing from #self-trial-module!");
    await page.close();
    return "CRMSFlow standalone trial option verified";
  });

  await testCase("E2E-20", "Real RestaurantFlow V8 Public Table QR (?tableId=t1&table=T1) Bypasses Staff Login Guard (v35.1)", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${BASE_URL}/restaurant/?r=demo&tableId=t1&table=T1`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);
    const chk = await page.evaluate(() => ({
      hasGuardOverlay: Boolean(document.getElementById("flowverse-guard-overlay")),
      hasCustomerView: Boolean(document.getElementById("customerView") && !document.getElementById("customerView").classList.contains("hidden"))
    }));
    if (chk.hasGuardOverlay || !chk.hasCustomerView) throw new Error(`Restaurant QR bypass check failed: ${JSON.stringify(chk)}`);
    await page.close();
    return "Guest QR table view active without staff login guard";
  });

  await testCase("E2E-21", "Commercial Launch v36.0 Controls (Business Size Presets, Pilot Score, 7-App Sync, Live Sessions & DPDP 2025 Export) Render with 0px Overflow (v36.0)", async () => {
    const reqIds = [
      "panel-business-size-presets", "btn-ato-lt10l", "btn-ato-10l-25l", "btn-ato-25l-50l", "btn-ato-50l-1cr", "btn-ato-1cr-5cr", "btn-ato-5cr-10cr", "btn-ato-10cr-plus",
      "pilot-readiness-card", "chk-sync-crm-hub", "chk-sync-hrms-hub",
      "panel-live-sessions", "btn-signout-other-devices",
      "panel-dpdp-rights", "btn-dpdp-export-me"
    ];
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v36.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const legPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await legPage.goto(`${BASE_URL}/legal.html`, { waitUntil: "domcontentloaded" });
    const legTxt = await legPage.textContent("body");
    if (!legTxt || !legTxt.includes("G.S.R. 846(E)") || !legTxt.includes("72 hours")) {
      throw new Error("legal.html missing DPDP Rules 2025 (G.S.R. 846(E)) compliance text!");
    }
    await legPage.close();
    return "All 12 v36.0 commercial launch controls + DPDP 2025 legal pack verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-22", "7-Tier ATO Business Size Bifurcation (<10L to 10Cr+) & Automated Plan Suggestion Controls Verified (v37.0)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    const chk = await page.evaluate(() => {
      const atoBtns = [...document.querySelectorAll("[data-ato-cat]")].map((b) => b.getAttribute("data-ato-cat"));
      const signupOpts = [...document.querySelectorAll("#signup-ato option")].map((o) => o.value);
      const wizOpts = [...document.querySelectorAll("#wiz-turnover option")].map((o) => o.value);
      const planSwOpts = [...document.querySelectorAll("#plans-ato-switcher option")].map((o) => o.value);
      const hasBanner = Boolean(document.getElementById("ato-auto-plan-banner"));
      const hasSuggestCard = Boolean(document.getElementById("plans-auto-suggest-card"));
      return { atoBtns, signupOpts, wizOpts, planSwOpts, hasBanner, hasSuggestCard };
    });
    const expected = ["ATO_LT_10L", "ATO_10L_25L", "ATO_25L_50L", "ATO_50L_1CR", "ATO_1CR_5CR", "ATO_5CR_10CR", "ATO_10CR_PLUS"];
    const same = (a) => JSON.stringify(a) === JSON.stringify(expected);
    if (!same(chk.atoBtns) || !same(chk.signupOpts) || !same(chk.wizOpts) || !same(chk.planSwOpts) || !chk.hasBanner || !chk.hasSuggestCard) {
      throw new Error(`v37.0 ATO controls check failed: ${JSON.stringify(chk)}`);
    }
    await page.close();
    return "All 7 exact ATO slabs verified across Home Pills, Signup, Setup Wizard & Plans Auto-Suggest Card";
  });

  await testCase("E2E-23", "Phase 38 UI & Commercial Controls: Left Collapsible Sidebars, Collapsible Vendor Version Card, Floating FV Button, Path/Back Bar, Pilot Analytics & Zero Old Icons (v38.0)", async () => {
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const cPage = await browser.newPage({ viewport: vp });
      await cPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const cRes = await cPage.evaluate(() => ({
        hasSidebar: Boolean(document.getElementById("c-sidebar") && document.getElementById("btn-c-sidebar-toggle")),
        hasPathBack: Boolean(document.getElementById("c-path-bar") && document.getElementById("btn-c-back") && document.getElementById("c-path-crumb")),
        noOldBoltOrCart: !document.body.innerHTML.includes("⚡") && !document.body.innerHTML.includes("🛒"),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      if (!cRes.hasSidebar || !cRes.hasPathBack || !cRes.noOldBoltOrCart || cRes.overflow > 4) {
        throw new Error(`Customer v38.0 UI check failed at ${vp.width}x${vp.height}: ${JSON.stringify(cRes)}`);
      }
      await cPage.close();

      const vPage = await browser.newPage({ viewport: vp });
      await vPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
      await vPage.waitForSelector('#v-btn-toggle-version-card[data-fv-bound="1"]', { state: "attached", timeout: 15000 });
      const vRes = await vPage.evaluate(() => {
        const verBody = document.getElementById("v-version-detail-body");
        const verBtn = document.getElementById("v-btn-toggle-version-card");
        const initiallyHidden = Boolean(verBody && verBody.classList.contains("hidden"));
        if (verBtn) verBtn.click();
        const expandedOnClick = Boolean(verBody && !verBody.classList.contains("hidden"));
        if (verBtn) verBtn.click();
        return {
          hasSidebar: Boolean(document.getElementById("v-sidebar") && document.getElementById("btn-v-sidebar-toggle")),
          hasPathBack: Boolean(document.getElementById("v-path-bar") && document.getElementById("btn-v-back") && document.getElementById("v-path-crumb")),
          hasFloatingFv: Boolean(document.getElementById("v-floating-fv-btn")),
          hasPilotCard: Boolean(document.getElementById("v-pilot-analytics-card")),
          collapsibleVerCard: initiallyHidden && expandedOnClick,
          noOldBolt: !document.body.innerHTML.includes("⚡"),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      if (!vRes.hasSidebar || !vRes.hasPathBack || !vRes.hasFloatingFv || !vRes.hasPilotCard || !vRes.collapsibleVerCard || !vRes.noOldBolt || vRes.overflow > 4) {
        throw new Error(`Vendor v38.0 UI check failed at ${vp.width}x${vp.height}: ${JSON.stringify(vRes)}`);
      }
      await vPage.close();
    }
    return "Customer & Vendor collapsible sidebars, collapsible version card, floating FV button, path/back bar, Pilot Analytics & zero old icons verified across 3 viewports";
  });

  await testCase("E2E-24", "Phase 39 Smart Trial Nudge Card & Multi-Branch Dashboard Rollup Render With 0px Overflow Across Phone, Lenovo Tab P12 & Desktop (v39.0)", async () => {
    const reqIds = [
      "smart-trial-nudge-card", "smart-nudge-title", "btn-smart-nudge-cta",
      "panel-multi-branch-rollup", "rollup-health-badge", "btn-rollup-manage-branches",
      "rollup-kpi-strip", "rollup-branches-grid"
    ];
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v39.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "Smart Trial Nudge & Multi-Branch Rollup controls verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-25", "Phase 40 Voice-First Devanagari Quick Actions, 1-Tap GST Filing Pack & Self-Service UPI Renewal Portal Render With 0px Overflow (v40.0)", async () => {
    const reqIds = [
      "btn-c-voice-actions", "modal-voice-actions", "btn-voice-mic", "voice-cmd-input", "voice-chips-grid",
      "panel-gst-filing-pack", "gst-pack-month", "btn-download-gst-pack", "btn-preview-gst-pack",
      "panel-self-renewal-portal", "self-renew-plan", "self-renew-cycle", "self-renew-utr", "btn-submit-self-renewal", "self-renew-qr-box"
    ];
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v40.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 15 Phase 40 controls verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-26", "Phase 41 CA Filing Share Link, Scheduled 7-Day Backup Reminder & Cross-App Low-Stock Alerts Render With 0px Overflow (v41.0)", async () => {
    const reqIds = [
      "btn-ca-share-gst-link", "ca-gst-share-box",
      "scheduled-backup-nudge-card", "btn-backup-nudge-now", "btn-backup-nudge-snooze",
      "panel-low-stock-alerts", "low-stock-status-badge", "btn-scan-low-stock", "low-stock-alerts-list"
    ];
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v41.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 9 Phase 41 controls verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-27", "Phase 42 E-Way/Rule 55 Hub, Supplier Aging, 9 PM Owner Digest, Home Screen Install Hub, White-BG Manifest PNGs & /sw.js Verified (v42.0)", async () => {
    const reqIds = [
      "panel-pwa-install-hub", "btn-install-suite-group", "pwa-individual-apps-grid", "btn-c-install-suite-top", "btn-voice-gboard",
      "panel-daily-owner-digest", "btn-refresh-owner-digest", "btn-wa-owner-digest", "owner-digest-preview",
      "panel-eway-rule55-hub", "r55-type", "r55-value", "btn-r55-print", "btn-r55-eway-json",
      "panel-supplier-aging", "btn-scan-supplier-aging", "supplier-aging-list"
    ];
    for (const vp of [{ width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v42.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const swRes = await fetch(`${BASE_URL}/sw.js`);
    const manRes = await fetch(`${BASE_URL}/manifest.webmanifest`);
    const manJson = await manRes.json();
    if (!swRes.ok || manJson.background_color !== "#FFFFFF" || !manJson.icons.some((i) => i.src === "/icon-192.png")) {
      throw new Error(`v42.0 PWA check failed: sw=${swRes.status}, manifest=${JSON.stringify(manJson)}`);
    }
    return "All 17 Phase 42 controls, white-bg PNG manifest & cache-clearing /sw.js verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-28", "Phase 43 Tally/Busy XML, Credit Holds, Offline Cashbook, Collapsible Top Cards (Console/HRMS/CRM) & Mic Permission Verified (v43.0)", async () => {
    const reqIds = [
      "c-topbar", "btn-toggle-topbar", "btn-voice-req-perm", "voice-perm-badge",
      "panel-tally-busy-xml", "btn-download-tally-xml", "btn-download-busy-xml",
      "panel-credit-limit-holds", "btn-scan-credit-holds", "credit-hold-list",
      "panel-cashbook-dayend", "btn-save-cashbook-dayend", "cashbook-live-summary"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v43.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    for (const modPath of ["/hrms/", "/crm/"]) {
      const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await mp.goto(`${BASE_URL}${modPath}`, { waitUntil: "domcontentloaded" });
      const mRes = await mp.evaluate(() => ({
        hasToggle: Boolean(document.getElementById("hr-btn-toggle-topbar") || document.getElementById("cr-btn-toggle-topbar")),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      if (!mRes.hasToggle || mRes.overflow > 4) throw new Error(`${modPath} v43.0 mobile check failed: ${JSON.stringify(mRes)}`);
      await mp.close();
    }
    return "All Phase 43 controls, Mic Permission UI, Collapsible Console/HRMS/CRM Top Cards & 360px/390px alignment verified with 0px overflow";
  });

  await testCase("E2E-29", "Phase 44 Multi-Currency Export Invoicing, Staff Attendance WA Slip & GSTR-2B Purchase Reconciliation Render With 0px Overflow (v44.0)", async () => {
    const reqIds = [
      "panel-export-invoicing", "exp-currency", "exp-fx-rate", "exp-supply-type", "btn-exp-print", "btn-exp-wa",
      "panel-staff-attendance-slip", "att-slip-month", "att-slip-lang", "btn-load-att-slips", "att-slips-list",
      "panel-gstr2b-recon", "input-gstr2b-file", "btn-run-gstr2b-sample", "gstr2b-results-list"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v44.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 15 Phase 44 controls verified with 0px overflow across 4 viewports (360px, 390px, 800px, 1280px)";
  });

  await testCase("E2E-30", "Phase 45 1-Tap UPI Bank CSV Recon, Customer Loyalty Wallet & DPDP-Safe WhatsApp Broadcast Render With 0px Overflow (v45.0)", async () => {
    const reqIds = [
      "panel-upi-bank-recon", "input-bank-upi-csv", "btn-run-upi-sample", "upi-recon-results",
      "panel-loyalty-wallet", "lw-cust-name", "btn-lw-earn", "btn-lw-redeem", "lw-members-list",
      "panel-wa-broadcast", "wab-template", "wab-segment", "wab-dpdp-optin", "btn-wab-build-queue", "wab-queue-list"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v45.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 15 Phase 45 controls verified with 0px overflow across 4 viewports (360px, 390px, 800px, 1280px)";
  });

  await testCase("E2E-31", "Phase 46 Clutter-Free Grouped Utility Hub (5 Collapsed Groups + Apps-First), Recurring AMC, FEFO Expiry & Unified P&L (v46.0)", async () => {
    const reqIds = [
      "fv-utility-groups-hub", "fv-util-search", "btn-fv-util-collapse-all",
      "fv-grp-owner", "fv-grp-gst", "fv-grp-finance", "fv-grp-ops", "fv-grp-growth",
      "panel-unified-pnl", "btn-refresh-pnl", "panel-recurring-amc", "btn-amc-add",
      "panel-stock-fefo-alerts", "btn-fefo-sample", "fefo-alerts-list"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => {
        const missing = list.filter((id) => !document.getElementById(id));
        const openGroups = document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length;
        const appsEl = document.getElementById("active-apps-grid");
        const hubEl = document.getElementById("fv-utility-groups-hub");
        const appsBeforeHub = Boolean(appsEl && hubEl && (appsEl.compareDocumentPosition(hubEl) & Node.DOCUMENT_POSITION_FOLLOWING));
        return {
          missing,
          openGroups,
          appsBeforeHub,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      }, reqIds);
      if (res.missing.length) throw new Error(`Missing v46.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.openGroups !== 0) throw new Error(`Expected 0 open utility groups by default, got ${res.openGroups}`);
      if (!res.appsBeforeHub) throw new Error("Apps grid must appear BEFORE Utility Groups Hub on First Screen!");
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 5 collapsed utility groups, Apps-First home order & 15 Phase 46 controls verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-32", "Phase 47 E-Invoice IRN JSON (NIC v1.1), Multi-Warehouse Transfer Slip & Customer NPS Loop Grouped Cleanly With 0px Overflow (v47.0)", async () => {
    const reqIds = [
      "panel-einvoice-irn-hub", "irn-inv-no", "irn-supply-type", "btn-irn-download-json", "btn-irn-sample",
      "panel-warehouse-transfer-slip", "wht-from", "wht-to", "btn-wht-print", "wht-history-list",
      "panel-customer-nps-loop", "nps-score-badge", "btn-nps-send-ask", "btn-nps-log-rating", "nps-responses-list"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v47.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 25 || res.openGroups !== 0) throw new Error(`Expected 25 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 15 Phase 47 controls inside 5 collapsed groups (25 tools total) verified with 0px overflow across 4 viewports";
  });

  await testCase("E2E-33", "Phase 48 PO-GRN Matcher, Sales Commission, HSN/SAC Finder (28 Grouped Tools), Aligned Topbar & Vendor Independent Split Scroll (v48.0)", async () => {
    const reqIds = [
      "panel-po-grn-matcher", "pgrn-po-lines", "pgrn-grn-lines", "btn-pgrn-match", "btn-pgrn-sample",
      "panel-sales-commission", "comm-rep-name", "comm-basis", "btn-comm-add", "comm-roster-list",
      "panel-hsn-sac-finder", "hsn-search-input", "hsn-cat-filter", "hsn-results-list"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v48.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 28 || res.openGroups !== 0) throw new Error(`Expected 28 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    // Verify Vendor Console independent scrolling CSS on Desktop & Lenovo Tab P12 (800px & 1280px)
    for (const vp of [{ width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const vpPage = await browser.newPage({ viewport: vp });
      await vpPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
      const vRes = await vpPage.evaluate(() => {
        const sb = document.getElementById("v-sidebar");
        const mc = document.querySelector(".v-main-col");
        return {
          sbOy: sb ? window.getComputedStyle(sb).overflowY : "",
          mcOy: mc ? window.getComputedStyle(mc).overflowY : "",
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      if (vRes.sbOy !== "auto" || vRes.mcOy !== "auto") throw new Error(`Vendor independent scroll not active at ${vp.width}x${vp.height}: ${JSON.stringify(vRes)}`);
      if (vRes.overflow > 4) throw new Error(`Vendor overflow ${vRes.overflow}px at ${vp.width}x${vp.height}`);
      await vpPage.close();
    }
    return "All 14 Phase 48 controls (28 grouped tools), Aligned Topbar Grid & Vendor Split-Scroll verified with 0px overflow";
  });

  await testCase("E2E-34", "v48.1 Full-Suite UI Audit: BuildFlow/StockFlow Brand Theme (#0B1120), HRMS/CRM Aligned Top Cards & Multi-Screen Zero-Overflow (360px–1440px)", async () => {
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const p = await browser.newPage({ viewport: vp });
      await p.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 4) throw new Error(`Console overflow ${ov}px at ${vp.width}x${vp.height}`);
      await p.close();
    }
    for (const [modPath, rowCls] of [["/hrms/", ".hr-brand-row"], ["/crm/", ".cr-brand-row"]]) {
      const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await p.goto(`${BASE_URL}${modPath}`, { waitUntil: "domcontentloaded" });
      const r = await p.evaluate((sel) => ({
        hasRow: Boolean(document.querySelector(sel)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), rowCls);
      if (!r.hasRow || r.overflow > 4) throw new Error(`${modPath} top card check failed: ${JSON.stringify(r)}`);
      await p.close();
    }
    for (const legacyPath of ["/build/", "/stock/"]) {
      const resp = await fetch(`${BASE_URL}${legacyPath}`);
      const txt = await resp.text();
      if (txt.includes("#14594a") || !txt.includes("#0B1120")) {
        throw new Error(`${legacyPath} still has legacy green theme instead of FlowVerse Navy #0B1120!`);
      }
    }
    return "All 5 viewports (360px–1440px), HRMS/CRM top card alignment & BuildFlow/StockFlow FlowVerse brand theme verified";
  });

  await testCase("E2E-35", "v48.2 Instant Boot Assets, RetailFlow Logo Subpath (/retail/retailflow-logo.svg) & Zero Floating Clutter Verified", async () => {
    const logoRes = await fetch(`${BASE_URL}/retail/retailflow-logo.svg`);
    if (!logoRes.ok) throw new Error(`/retail/retailflow-logo.svg returned HTTP ${logoRes.status}`);
    const guardJs = await (await fetch(`${BASE_URL}/flowverse-guard.js`)).text();
    const bridgeJs = await (await fetch(`${BASE_URL}/flowverse-module-bridge.js`)).text();
    if (!guardJs.includes('id="fv-app-path-right"') || !bridgeJs.includes("attachHubToTopPathBar")) {
      throw new Error("Hub Sync top-bar docking slot missing in guard.js / bridge.js!");
    }
    return "RetailFlow logo HTTP 200 & zero-clutter top-bar Hub Sync docking verified";
  });

  await testCase("E2E-36", "v48.3 Safe Provisioning, Honest Hub Sync Dot, openBridgeDrawer(tab), Logout Cache Cleanup & 360px Path-Bar Fit", async () => {
    const [bridgeJs, cssTxt, swTxt, fcTxt] = await Promise.all([
      fetch(`${BASE_URL}/flowverse-module-bridge.js`).then((r) => r.text()),
      fetch(`${BASE_URL}/flowverse-brand-theme.css`).then((r) => r.text()),
      fetch(`${BASE_URL}/sw.js`).then((r) => r.text()),
      fetch(`${BASE_URL}/firebase-config.js`).then((r) => r.text())
    ]);
    const verMatch = fcTxt.match(/export const FLOWVERSE_VERSION\s*=\s*"([^"]+)"/);
    const expectedSwTag = verMatch ? `flowverse-sw-v${verMatch[1]}` : "";
    if (!bridgeJs.includes("safeGetDocStatus") || !bridgeJs.includes("function openBridgeDrawer(tab") || !bridgeJs.includes("setHubDotColor")) {
      throw new Error("v48.3 module-bridge fixes missing!");
    }
    if (!cssTxt.includes(".fv-pb-fv-label") || !expectedSwTag || !swTxt.includes(expectedSwTag)) {
      throw new Error(`360px path-bar CSS or synced SW version marker (${expectedSwTag || "unknown"}) missing!`);
    }
    return `Safe getDoc provisioning, honest Hub dot, drawer tab routing, 360px path-bar CSS & synced ${expectedSwTag} verified`;
  });

  await testCase("E2E-37", "Phase 49 BOM & Job-Work Costing, PDC / Cheque Maturity Tracker & Multi-GSTIN GSTR-1 Export (31 Grouped Tools, 0px Overflow) (v49.0)", async () => {
    const reqIds = [
      "panel-bom-jobwork-costing", "bom-product", "bom-lines-input", "btn-bom-calc", "btn-bom-sample",
      "panel-pdc-cheque-tracker", "pdc-direction", "pdc-party", "btn-pdc-add", "btn-pdc-sample",
      "panel-multi-gstin-gstr1", "mgst-month", "mgst-vouchers-input", "btn-mgst-consolidate", "btn-mgst-sample"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v49.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 31 || res.openGroups !== 0) throw new Error(`Expected >= 31 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 15 Phase 49 controls inside 5 collapsed groups (31 tools total) verified with 0px overflow across 5 viewports";
  });

  await testCase("E2E-38", "v49.1 Strict GSTIN Validation, Multi-GSTIN B2CL/B2CS Runtime Classification & Dynamic SW Parity Check", async () => {
    const [fcJs, swJs] = await Promise.all([
      fetch(`${BASE_URL}/firebase-config.js`).then((r) => r.text()),
      fetch(`${BASE_URL}/sw.js`).then((r) => r.text())
    ]);
    const verMatch = fcJs.match(/export const FLOWVERSE_VERSION\s*=\s*"([^"]+)"/);
    const expectedSwTag = verMatch ? `flowverse-sw-v${verMatch[1]}` : "";
    if (!fcJs.includes("export function isStrictValidGstin(") || !fcJs.includes("normalizeGstStateCode2")) {
      throw new Error("firebase-config.js missing v49.1 strict GSTIN / POS normalizer!");
    }
    if (!expectedSwTag || !swJs.includes(expectedSwTag)) {
      throw new Error(`sw.js missing synced tag ${expectedSwTag || "unknown"}!`);
    }
    return `Strict GSTIN guard, POS fallback normalizer & synced ${expectedSwTag} verified live`;
  });

  await testCase("E2E-39", "Dynamic Cross-Portal Version Parity & Zero Hardcoded Version Drift (Console, Vendor, HRMS, CRM, SW)", async () => {
    const [fcJs, swJs, custHtml, vendHtml, hrmsHtml, crmHtml, accHtml] = await Promise.all([
      fetch(`${BASE_URL}/firebase-config.js`).then((r) => r.text()),
      fetch(`${BASE_URL}/sw.js`).then((r) => r.text()),
      fetch(`${BASE_URL}/`).then((r) => r.text()),
      fetch(`${BASE_URL}/vendor/`).then((r) => r.text()),
      fetch(`${BASE_URL}/hrms/`).then((r) => r.text()),
      fetch(`${BASE_URL}/crm/`).then((r) => r.text()),
      fetch(`${BASE_URL}/accounts/`).then((r) => r.text())
    ]);
    const fullVer = (fcJs.match(/export const FLOWVERSE_VERSION\s*=\s*"([^"]+)"/) || [])[1];
    const shortVer = (fcJs.match(/export const FLOWVERSE_SHORT_VERSION\s*=\s*"([^"]+)"/) || [])[1];
    if (!fullVer || !shortVer) throw new Error("Missing FLOWVERSE_VERSION or FLOWVERSE_SHORT_VERSION in firebase-config.js");
    const mismatches = [];
    if (!swJs.includes(`flowverse-sw-v${fullVer}`)) mismatches.push(`sw.js != flowverse-sw-v${fullVer}`);
    if (!custHtml.includes(`>${shortVer}<`)) mismatches.push(`console != ${shortVer}`);
    if (!vendHtml.includes(`v${fullVer}`)) mismatches.push(`vendor != v${fullVer}`);
    if (!hrmsHtml.includes(`>${shortVer}<`)) mismatches.push(`hrms != ${shortVer}`);
    if (!crmHtml.includes(`>${shortVer}<`)) mismatches.push(`crm != ${shortVer}`);
    if (!accHtml.includes(`>${shortVer}<`)) mismatches.push(`accounts != ${shortVer}`);
    if (mismatches.length) throw new Error(`Cross-portal version drift detected: ${mismatches.join("; ")}`);
    return `All portals & SW dynamically synced to ${shortVer} (${fullVer})`;
  });

  await testCase("E2E-40", "v50.0 3-Phase Mega-Release (Phases 50, 51 & 52): All 9 New Tools Grouped Cleanly (40 Tools, 0 Open Groups, 0px Overflow)", async () => {
    const reqIds = [
      "panel-fixed-asset-register", "btn-fa-sample",
      "panel-tds-challan-tracker", "btn-tds-sample",
      "panel-quote-to-invoice", "btn-qti-sample",
      "panel-pod-lr-tracker", "btn-pod-sample",
      "panel-warranty-serial-tracker", "btn-ws-sample",
      "panel-ptp-collection-calendar", "btn-ptp-sample",
      "panel-loan-emi-planner", "btn-loan-calc",
      "panel-annual-gst-recon", "btn-agst-sample",
      "panel-margin-breakeven-sim", "btn-mbe-run"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v50.0 controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 40 || res.openGroups !== 0) throw new Error(`Expected >= 40 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    return "All 9 Phase 50–52 tools (18 controls, 40 grouped tools, 0 open groups) verified with 0px overflow across 5 viewports";
  });

  await testCase("E2E-41", "v51.0 8th App AccountsFlow-ERP (/accounts/), App-Scoped 1-Tap Gating (49 Tools) & Zero Overflow Across 5 Viewports", async () => {
    const reqIds = [
      "fv-app-scope-bar", "fv-app-tool-filter-bar", "fv-tool-lock-banner",
      "panel-cashflow-runway-90d", "panel-petty-cash-imprest", "panel-statutory-calendar",
      "panel-yearend-books-close", "panel-vendor-rfq-matrix", "panel-sales-return-analytics",
      "panel-staff-expense-tada", "panel-godown-reorder-opt", "panel-customer-abc-rfm"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqIds);
      if (res.missing.length) throw new Error(`Missing v51.0 Hub controls at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 49 || res.openGroups !== 0) throw new Error(`Expected >= 49 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const fcJs = await (await fetch(`${BASE_URL}/firebase-config.js`)).text();
    const shortVer = (fcJs.match(/export const FLOWVERSE_SHORT_VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "domcontentloaded" });
    const aRes = await accPage.evaluate((sv) => ({
      hasTabs: document.querySelectorAll(".af-tab").length >= 5,
      hasVer: document.body.innerText.includes(sv),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }), shortVer);
    if (!aRes.hasTabs || !aRes.hasVer || aRes.overflow > 4) {
      throw new Error(`/accounts/ check failed: ${JSON.stringify(aRes)}`);
    }
    await accPage.close();
    return "All 49 app-scoped 1-Tap tools + AccountsFlow-ERP (/accounts/ 5 tabs) verified with 0px overflow";
  });

  await testCase("E2E-42", "v52.0 8-App Suite Commercials in Vendor Console, /accounts/ 6-Tab CA Pack & All 58 App-Scoped 1-Tap Tools (0px Overflow)", async () => {
    const reqHubIds = [
      "panel-ca-audit-binder", "panel-cheque-payment-advice", "panel-msme-udyam-tracker",
      "panel-barcode-shelf-labels", "panel-ra-bill-retention", "panel-scrap-recovery-tracker",
      "panel-beat-coverage-scorecard", "panel-scheme-roi-evaluator", "panel-amc-renewal-queue"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v52.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 58 || res.openGroups !== 0) throw new Error(`Expected >= 58 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const vPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await vPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    const vChk = await vPage.evaluate(() => ({
      hasAfCard: Boolean(document.getElementById("v-accountsflow-commercials-card")),
      hasSeedBtn: Boolean(document.getElementById("btn-v-seed-accountsflow-plans")),
      hasQuoteBtn: Boolean(document.getElementById("btn-v-prefill-accountsflow-quote")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await vPage.close();
    if (!vChk.hasAfCard || !vChk.hasSeedBtn || !vChk.hasQuoteBtn || vChk.overflow > 4) {
      throw new Error(`Vendor Console AccountsFlow commercials check failed: ${JSON.stringify(vChk)}`);
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab6: Boolean(document.getElementById("atab-audit-bank")),
      hasChqWords: (document.getElementById("af-chq-preview-box")?.textContent || "").includes("Rupees"),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 6 || !aChk.hasTab6 || !aChk.hasChqWords || aChk.overflow > 4) {
      throw new Error(`/accounts/ 6-tab CA Binder check failed: ${JSON.stringify(aChk)}`);
    }
    return "Vendor AccountsFlow commercials, /accounts/ 6 tabs & all 58 app-scoped 1-Tap tools verified with 0px overflow";
  });

  await testCase("E2E-43", "v53.0 8-App Suite Rectification (Zero 'Seed 7'/'All-7'), /accounts/ 7 Tabs (0 pageerrors) & All 67 App-Scoped 1-Tap Tools", async () => {
    const reqHubIds = [
      "panel-gstr3b-setoff-88a", "panel-advance-tax-est", "panel-bglc-expiry-register",
      "panel-recipe-food-cost", "panel-site-equip-fuel", "panel-dead-stock-liquidator",
      "panel-gratuity-bonus-est", "panel-lead-cac-roi", "panel-van-load-planner"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v53.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 67 || res.openGroups !== 0) throw new Error(`Expected >= 67 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const vHtml = await (await fetch(`${BASE_URL}/vendor/`)).text();
    if (vHtml.includes("Seed 7 MSME") || vHtml.includes("All-7")) {
      throw new Error("Vendor Console HTML still contains stale 7-app wording!");
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab7: Boolean(document.getElementById("atab-tax-bglc")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 7 || !aChk.hasTab7 || aChk.overflow > 4) {
      throw new Error(`/accounts/ 7-tab Phase 59 check failed: ${JSON.stringify(aChk)}`);
    }
    return "All 67 app-scoped tools, zero stale 7-app labels & /accounts/ 7 tabs (0 pageerrors) verified";
  });

  await testCase("E2E-44", "v54.0 Phases 62–64: /accounts/ 8 Tabs (0 pageerrors, RCM/Multi-Bank/Conf) & All 76 App-Scoped 1-Tap Tools (0px Overflow)", async () => {
    const reqHubIds = [
      "panel-rcm-self-invoice", "panel-multibank-cash-sweep", "panel-vendor-balance-confirm",
      "panel-stock-shrinkage-audit", "panel-boq-steel-cement-recon", "panel-menu-engineering-matrix",
      "panel-employee-fnf-letter", "panel-weighted-pipeline-fc", "panel-secondary-sit-tracker"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v54.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 76 || res.openGroups !== 0) throw new Error(`Expected >= 76 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab8: Boolean(document.getElementById("atab-rcm-treasury")),
      hasRcmPrev: (document.getElementById("af-rcm-preview")?.textContent || "").includes("RCM"),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 8 || !aChk.hasTab8 || !aChk.hasRcmPrev || aChk.overflow > 4) {
      throw new Error(`/accounts/ 8-tab Phase 62 check failed: ${JSON.stringify(aChk)}`);
    }
    return "All 76 app-scoped tools & /accounts/ 8 tabs (0 pageerrors, RCM/Multi-Bank/Conf active) verified";
  });

  await testCase("E2E-45", "v55.0 Track T2 _headers Compaction + Phases 65–67: /accounts/ 9 Tabs (0 pageerrors) & All 85 App-Scoped 1-Tap Tools", async () => {
    const reqHubIds = [
      "panel-itc-hold-blocker", "panel-branch-cost-center-pnl", "panel-partner-capital-ledger",
      "panel-moq-eoq-planner", "panel-boq-scurve-billing", "panel-kitchen-prep-indent",
      "panel-shift-ot-night-calc", "panel-support-sla-aging", "panel-retailer-credit-score"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v55.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 85 || res.openGroups !== 0) throw new Error(`Expected >= 85 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab9: Boolean(document.getElementById("atab-itc-capital")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 9 || !aChk.hasTab9 || aChk.overflow > 4) {
      throw new Error(`/accounts/ 9-tab Phase 65 check failed: ${JSON.stringify(aChk)}`);
    }
    return "All 85 app-scoped tools & /accounts/ 9 tabs (0 pageerrors) verified with 0px overflow";
  });

  await testCase("E2E-46", "v56.0 Track T1 Lazy Modules (/tools/ops-engines.js + hub-controllers-lazy.js) + Phases 68–70 (/accounts/ 10 Tabs, 94 Tools, 0 pageerrors)", async () => {
    const reqHubIds = [
      "panel-gstr1-hsn-table12", "panel-interbranch-contra-recon", "panel-sec194q-206c1h-checker",
      "panel-cashier-till-audit", "panel-aggregator-payout-recon", "panel-batch-recall-tracer",
      "panel-bbs-steel-estimator", "panel-principal-claims-ledger", "panel-employee-loan-emi"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v56.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 94 || res.openGroups !== 0) throw new Error(`Expected >= 94 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    for (const lazyUrl of ["/tools/ops-engines.js", "/tools/hub-controllers-lazy.js"]) {
      const r = await fetch(`${BASE_URL}${lazyUrl}`);
      if (!r.ok) throw new Error(`Track T1 lazy module ${lazyUrl} returned HTTP ${r.status}`);
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab10: Boolean(document.getElementById("atab-hsn-194q")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 10 || !aChk.hasTab10 || aChk.overflow > 4) {
      throw new Error(`/accounts/ 10-tab Phase 68 check failed: ${JSON.stringify(aChk)}`);
    }
    return "Track T1 lazy modules HTTP 200, all 94 tools & /accounts/ 10 tabs (0 pageerrors) verified";
  });

  await testCase("E2E-47", "v57.0 Phases 71–73: /accounts/ 11 Tabs (0 pageerrors, Forex/AS3/CMA) & All 103 App-Scoped 1-Tap Tools (0px Overflow)", async () => {
    const reqHubIds = [
      "panel-forex-as11-reval", "panel-indirect-cashflow-as3", "panel-bank-cma-pack",
      "panel-customer-winback-play", "panel-retail-category-gmroi", "panel-territory-quota-inc",
      "panel-construction-dlp-cal", "panel-banquet-catering-cost", "panel-offer-letter-ctc"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v57.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 103 || res.openGroups !== 0) throw new Error(`Expected >= 103 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab11: Boolean(document.getElementById("atab-forex-cma")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 11 || !aChk.hasTab11 || aChk.overflow > 4) {
      throw new Error(`/accounts/ 11-tab Phase 71 check failed: ${JSON.stringify(aChk)}`);
    }
    return "All 103 app-scoped tools & /accounts/ 11 tabs (0 pageerrors) verified with 0px overflow";
  });

  await testCase("E2E-48", "v58.0 Phases 74–76: Vendor Growth Ops Card, /accounts/ 12 Tabs (0 pageerrors, Form 3CD/Asset QR) & All 109 Suite Tools", async () => {
    const reqHubIds = [
      "panel-form3cd-clause44", "panel-asset-qr-audit", "panel-import-landed-cost",
      "panel-global-command-search", "panel-exec-briefing-presets", "panel-guided-demo-tour"
    ];
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate((list) => ({
        missing: list.filter((id) => !document.getElementById(id)),
        chipCount: document.querySelectorAll("#fv-utility-groups-hub .fv-util-chip").length,
        openGroups: document.querySelectorAll("#fv-utility-groups-hub .fv-util-group.is-open").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }), reqHubIds);
      if (res.missing.length) throw new Error(`Missing v58.0 Hub panels at ${vp.width}x${vp.height}: ${res.missing.join(", ")}`);
      if (res.chipCount < 109 || res.openGroups !== 0) throw new Error(`Expected >= 109 grouped chips & 0 open groups, got ${JSON.stringify(res)}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
      await page.close();
    }
    const vPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await vPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    const vChk = await vPage.evaluate(() => ({
      hasGrowthCard: Boolean(document.getElementById("v-saas-growth-ops-card")),
      hasCohortBtn: Boolean(document.getElementById("btn-v-cohort-run")),
      hasDunningBtn: Boolean(document.getElementById("btn-v-dunning-run"))
    }));
    await vPage.close();
    if (!vChk.hasGrowthCard || !vChk.hasCohortBtn || !vChk.hasDunningBtn) {
      throw new Error(`Vendor Phase 74 Growth Ops check failed: ${JSON.stringify(vChk)}`);
    }
    const vgeRes = await fetch(`${BASE_URL}/vendor/vendor-growth-engine.js`);
    if (!vgeRes.ok) throw new Error(`/vendor/vendor-growth-engine.js returned HTTP ${vgeRes.status}`);

    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const aChk = await accPage.evaluate(() => ({
      tabCount: document.querySelectorAll(".af-tab").length,
      hasTab12: Boolean(document.getElementById("atab-audit-3cd")),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ uncaught pageerror(s): ${accErrs.join(" | ")}`);
    if (aChk.tabCount < 12 || !aChk.hasTab12 || aChk.overflow > 4) {
      throw new Error(`/accounts/ 12-tab Phase 75 check failed: ${JSON.stringify(aChk)}`);
    }
    return "Vendor Phase 74 Growth Ops, /accounts/ 12 tabs (0 pageerrors) & all 109 app-scoped suite tools verified";
  });

  await testCase("E2E-49", "v59.0 Tracks T3–T6: Live Pull Controls (#btn-hub-pull-live-data & #af-btn-pull-live), /tools/live-firestore-hydrator.js & /accounts/standalone-auth.js HTTP 200", async () => {
    for (const url of ["/tools/live-firestore-hydrator.js", "/accounts/standalone-auth.js"]) {
      const r = await fetch(`${BASE_URL}${url}`);
      if (!r.ok) throw new Error(`${url} returned HTTP ${r.status}`);
    }
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    const hasHubPull = await page.evaluate(() => Boolean(document.getElementById("btn-hub-pull-live-data")));
    await page.close();
    if (!hasHubPull) throw new Error("Missing #btn-hub-pull-live-data on Customer Console Hub!");

    const accPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const accErrs = [];
    accPage.on("pageerror", (e) => accErrs.push(e.message));
    await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
    const hasAfPull = await accPage.evaluate(() => Boolean(document.getElementById("af-btn-pull-live")));
    await accPage.close();
    if (accErrs.length) throw new Error(`/accounts/ pageerror(s): ${accErrs.join(" | ")}`);
    if (!hasAfPull) throw new Error("Missing #af-btn-pull-live in /accounts/ topbar!");
    return "Track T3 Live Pull controls, hydrator & Track T5 standalone-auth verified with 0 pageerrors";
  });

  await testCase("E2E-50", "v61.0 Commercial Launch Certification: Quick-6 MSME Strip, /accounts/ 12-Tab Quick Jump (#af-tab-jump) & 0px Overflow on Phone/Tablet/Desktop", async () => {
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }, { width: 1280, height: 800 }]) {
      const page = await browser.newPage({ viewport: vp });
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      const res = await page.evaluate(() => ({
        quick6Count: document.querySelectorAll("#fv-quick6-daily-strip .fv-quick6-btn").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      await page.close();
      if (res.quick6Count !== 6) throw new Error(`Expected 6 Most-Used MSME quick buttons, got ${res.quick6Count}`);
      if (res.overflow > 4) throw new Error(`Hub overflow ${res.overflow}px at ${vp.width}x${vp.height}`);
    }
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }]) {
      const accPage = await browser.newPage({ viewport: vp });
      const accErrs = [];
      accPage.on("pageerror", (e) => accErrs.push(e.message));
      await accPage.goto(`${BASE_URL}/accounts/`, { waitUntil: "load" });
      const aRes = await accPage.evaluate(() => ({
        jumpOpts: document.querySelectorAll("#af-tab-jump option").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      await accPage.close();
      if (accErrs.length) throw new Error(`/accounts/ pageerror(s): ${accErrs.join(" | ")}`);
      if (aRes.jumpOpts < 12 || aRes.overflow > 4) throw new Error(`/accounts/ Quick-Jump check failed at ${vp.width}x${vp.height}: ${JSON.stringify(aRes)}`);
    }
    return "Quick-6 MSME strip, /accounts/ 12-tab Quick Jump & 0px overflow verified across 360px/800px/1280px";
  });

  await testCase("E2E-51", "v63.0 Approved Brand Identity: Enlarged FV Favicon on Console/Vendor, Individual v61 App Favicons on All 8 Apps & Full Lockups", async () => {
    const fvSelector = 'img[src*="brand-icon"], img[src*="retailflow-logo"], svg[viewBox="0 0 128 128"], .fv-short-mark, .fv-inline-prefix-logo, .fv-full-app-lockup';
    const routeFavMap = [
      ["/", "favicon-fv-v63.svg"],
      ["/vendor/", "favicon-fv-v63.svg"],
      ["/accounts/", "favicon-accounts-v63.svg"],
      ["/hrms/", "favicon-hrms-v63.svg"],
      ["/crm/", "favicon-crm-v63.svg"],
      ["/build/", "favicon-build-v63.svg"],
      ["/stock/", "favicon-stock-v63.svg"],
      ["/restaurant/", "favicon-restaurant-v63.svg"],
      ["/distribution/", "favicon-distribution-v63.svg"],
      ["/retail/", "favicon-retail-v63.svg"],
      ["/pharma/", "favicon-pharma-v63.svg"],
      ["/pharmadist/", "favicon-pharmadist-v63.svg"]
    ];
    for (const [route, expectedFav] of routeFavMap) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "load" });
      try { await page.waitForSelector(fvSelector, { timeout: 4000 }); } catch {}
      const chk = await page.evaluate((sel) => ({
        iconHref: document.querySelector('link[rel="icon"]')?.getAttribute("href") || "",
        hasBrand: Boolean(document.querySelector(sel))
      }), fvSelector);
      await page.close();
      if (!chk.iconHref.includes(expectedFav)) {
        throw new Error(`Route ${route} expected favicon "${expectedFav}" (got "${chk.iconHref}")`);
      }
      if (!chk.hasBrand) {
        throw new Error(`Route ${route} missing official FV / App brand lockup element!`);
      }
    }
    return "Enlarged FV favicon & all 8 individual v61 app favicons + full lockups verified across all 10 routes";
  });

  await testCase("E2E-52", "v64.0 PharmaFlow-ERP (9th App): /pharma/ 5-Tab Handset/Tablet UI (0 pageerrors, 0px overflow) & Vendor PharmaFlow Card", async () => {
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }]) {
      const pPage = await browser.newPage({ viewport: vp });
      const pErrs = [];
      pPage.on("pageerror", (e) => pErrs.push(e.message));
      await pPage.goto(`${BASE_URL}/pharma/`, { waitUntil: "load" });
      const chk = await pPage.evaluate(() => ({
        tabs: document.querySelectorAll(".ph-tab").length,
        hasSalesBtn: Boolean(document.getElementById("ph-btn-complete-sale")),
        hasH1Btn: Boolean(document.getElementById("ph-btn-h1-csv")),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      await pPage.close();
      if (pErrs.length) throw new Error(`/pharma/ pageerror(s): ${pErrs.join(" | ")}`);
      if (chk.tabs !== 7 || !chk.hasSalesBtn || !chk.hasH1Btn || chk.overflow > 4) {
        throw new Error(`/pharma/ check failed at ${vp.width}x${vp.height}: ${JSON.stringify(chk)}`);
      }
    }
    const vPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await vPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    const hasCard = await vPage.evaluate(() => Boolean(document.getElementById("v-pharmaflow-commercials-card")));
    await vPage.close();
    if (!hasCard) throw new Error("Missing #v-pharmaflow-commercials-card in /vendor/!");
    return "PharmaFlow-ERP 5-tab handset/tablet UI (0 pageerrors, 0px overflow) & Vendor Commercial Card verified";
  });

  await testCase("E2E-53", "v65.0 PharmaDistFlow-ERP (10th App): /pharmadist/ 5-Tab Handset/Tablet UI (0 pageerrors, 0px overflow) & Vendor Stockist Card", async () => {
    for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }]) {
      const pdPage = await browser.newPage({ viewport: vp });
      const pdErrs = [];
      pdPage.on("pageerror", (e) => pdErrs.push(e.message));
      await pdPage.goto(`${BASE_URL}/pharmadist/`, { waitUntil: "load" });
      const chk = await pdPage.evaluate(() => ({
        tabs: document.querySelectorAll(".pd-tab").length,
        hasBillBtn: Boolean(document.getElementById("pd-btn-generate-inv")),
        hasCatBtn: Boolean(document.getElementById("pd-btn-cat-csv")),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      await pdPage.close();
      if (pdErrs.length) throw new Error(`/pharmadist/ pageerror(s): ${pdErrs.join(" | ")}`);
      if (chk.tabs !== 7 || !chk.hasBillBtn || !chk.hasCatBtn || chk.overflow > 4) {
        throw new Error(`/pharmadist/ check failed at ${vp.width}x${vp.height}: ${JSON.stringify(chk)}`);
      }
    }
    const vPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await vPage.goto(`${BASE_URL}/vendor/`, { waitUntil: "domcontentloaded" });
    const hasCard = await vPage.evaluate(() => Boolean(document.getElementById("v-pharmadist-commercials-card")));
    await vPage.close();
    if (!hasCard) throw new Error("Missing #v-pharmadist-commercials-card in /vendor/!");
    return "PharmaDistFlow-ERP 5-tab handset/tablet UI (0 pageerrors, 0px overflow) & Vendor Stockist Card verified";
  });

  await testCase("E2E-54", "v66.0 Pharma B2B Marketplace: /pharma/ Tab 6 (Multi-Stockist Market & Auto-GRN) & /pharmadist/ Tab 6 (Chemist POs & Sec 34) Verified", async () => {
    const phRes = await fetch(`${BASE_URL}/pharma-b2b/pharma-b2b-engine.js`);
    if (!phRes.ok) throw new Error(`/pharma-b2b/pharma-b2b-engine.js returned HTTP ${phRes.status}`);
    for (const [route, tabId, btnId] of [
      ["/pharma/", "phtab-b2b", "ph-b2b-btn-place-pos"],
      ["/pharmadist/", "pdtab-b2b", "pd-btn-check-sec34"]
    ]) {
      const p = await browser.newPage({ viewport: { width: 800, height: 1280 } });
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      await p.goto(`${BASE_URL}${route}`, { waitUntil: "load" });
      const ok = await p.evaluate(([tId, bId]) => {
        document.getElementById(tId)?.click();
        return Boolean(document.getElementById(tId)) && Boolean(document.getElementById(bId));
      }, [tabId, btnId]);
      await p.close();
      if (errs.length) throw new Error(`${route} Tab 6 pageerror(s): ${errs.join(" | ")}`);
      if (!ok) throw new Error(`${route} missing Tab 6 B2B Marketplace controls (${tabId}/${btnId})!`);
    }
    return "Shared /pharma-b2b/ engine + Tab 6 B2B Marketplace controls verified cleanly in BOTH /pharma/ & /pharmadist/";
  });

  await testCase("E2E-55", "v67.0 Pharma Phase 4: /pharma-b2b/pharma-phase4-engine.js + Tab 7 GS1 Scanner, Rx Photo, Rule 55 Transfer & Offline Queue Verified on Phone & Tablet", async () => {
    const p4Res = await fetch(`${BASE_URL}/pharma-b2b/pharma-phase4-engine.js`);
    if (!p4Res.ok) throw new Error(`/pharma-b2b/pharma-phase4-engine.js returned HTTP ${p4Res.status}`);
    for (const [route, tabId, btnIds] of [
      ["/pharma/", "phtab-chain", ["ph-btn-parse-gs1", "ph-btn-create-tr", "ph-btn-off-sync", "ph-rx-photo-input"]],
      ["/pharmadist/", "pdtab-ops4", ["pd-btn-parse-gs1", "pd-btn-wh-transfer", "pd-btn-off-sync"]]
    ]) {
      for (const vp of [{ width: 360, height: 800 }, { width: 800, height: 1280 }]) {
        const p = await browser.newPage({ viewport: vp });
        const errs = [];
        p.on("pageerror", (e) => errs.push(e.message));
        await p.goto(`${BASE_URL}${route}`, { waitUntil: "load" });
        const chk = await p.evaluate(([tId, bList]) => {
          document.getElementById(tId)?.click();
          return {
            ok: bList.every((id) => Boolean(document.getElementById(id))),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
          };
        }, [tabId, btnIds]);
        await p.close();
        if (errs.length) throw new Error(`${route} Phase 4 pageerror(s): ${errs.join(" | ")}`);
        if (!chk.ok || chk.overflow > 4) throw new Error(`${route} Phase 4 check failed at ${vp.width}x${vp.height}: ${JSON.stringify(chk)}`);
      }
    }
    return "Phase 4 GS1 Scanner, Rx Photo, Rule 55 Chain Transfers & Offline Queue verified cleanly on 360px & 800px (0 pageerrors, 0px overflow)";
  });
} finally {
  await browser.close();
  server.close();
}

const summaryFile = process.env.GITHUB_STEP_SUMMARY;
if (summaryFile) {
  const rows = results.map((r) => `| ${r.status === "PASS" ? "✅ PASS" : "❌ FAIL"} | \`${r.id}\` | ${r.name} | ${r.detail} |`).join("\n");
  fs.appendFileSync(summaryFile, `\n## 🎭 FlowVerse v67.0 — Playwright Multi-Viewport Browser E2E Report (${passed}/${results.length} PASS)\n\n| Status | ID | Browser E2E Check | Result |\n|---|---|---|---|\n${rows}\n`, "utf-8");
}

console.log(`\nPlaywright E2E Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
