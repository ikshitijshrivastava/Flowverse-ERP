#!/usr/bin/env node
/**
 * FlowVerse-ERP Universal Standalone Publisher Builder (v66.1.0)
 * Builds IDENTICAL standalone `dist_<app>/` bundles for all 10 standalone domains:
 *   --app distribution -> https://distributionflow-erp.pages.dev (branch: distributionflow-live)
 *   --app retail       -> https://retailflow-erp.pages.dev       (branch: retailflow-live)
 *   --app stock        -> https://stockflow-erp.pages.dev        (branch: stockflow-live)
 *   --app build        -> https://buildflow-erp.pages.dev        (branch: buildflow-live)
 *   --app restaurant   -> https://restaurantflow-erp.pages.dev   (branch: restaurantflow-live)
 *   --app hrms         -> https://hrmsflow.pages.dev             (branch: hrmsflow-live)
 *   --app crm          -> https://crmsflow.pages.dev             (branch: crmsflow-live)
 *   --app accounts     -> https://accountsflow-erp.pages.dev     (branch: accountsflow-live)
 * Zero duplicate Firebase projects; every standalone domain shares `flowverse-erp`!
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const idx = args.indexOf("--app");
const appId = (idx >= 0 ? args[idx + 1] : args[0] || "").trim().toLowerCase();

const APP_SPEC = {
  distribution: { outDir: "dist_distributionflow", name: "DistributionFlow-ERP", url: "https://distributionflow-erp.pages.dev", mode: "vite", viteMode: "distributionflow" },
  retail:       { outDir: "dist_retailflow",       name: "RetailFlow-ERP",       url: "https://retailflow-erp.pages.dev",       mode: "vite", viteMode: "retailflow" },
  stock:        { outDir: "dist_stockflow",        name: "StockFlow-ERP",        url: "https://stockflow-erp.pages.dev",        mode: "static", srcDir: "apps/stockflow" },
  build:        { outDir: "dist_buildflow",        name: "BuildFlow-ERP",        url: "https://buildflow-erp.pages.dev",        mode: "static", srcDir: "apps/buildflow" },
  restaurant:   { outDir: "dist_restaurantflow",   name: "RestaurantFlow-ERP",       url: "https://restaurantflow-erp.pages.dev",   mode: "static", srcDir: "apps/restaurantflow" },
  hrms:         { outDir: "dist_hrmsflow",         name: "HRMSFlow",             url: "https://hrmsflow.pages.dev",             mode: "subpath_static", srcDir: "hrms", mountSub: "hrms" },
  crm:          { outDir: "dist_crmsflow",         name: "CRMSFlow",             url: "https://crmsflow.pages.dev",             mode: "subpath_static", srcDir: "crm",      mountSub: "crm" },
  accounts:     { outDir: "dist_accountsflow",     name: "AccountsFlow-ERP",     url: "https://accountsflow-erp.pages.dev",     mode: "subpath_static", srcDir: "accounts", mountSub: "accounts" },
  pharma:       { outDir: "dist_pharmaflow",       name: "PharmaRetailFlow-ERP", url: "https://pharmaretailflow-erp.pages.dev", mode: "subpath_static", srcDir: "pharma",     mountSub: "pharma" },
  pharmadist:   { outDir: "dist_pharmadist",       name: "PharmaDistFlow-ERP",   url: "https://pharmadistflow-erp.pages.dev",   mode: "subpath_static", srcDir: "pharmadist", mountSub: "pharmadist" }
};

const spec = APP_SPEC[appId];
if (!spec) {
  console.error(`Usage: node scripts/assemble-standalone.mjs --app <${Object.keys(APP_SPEC).join("|")}>`);
  process.exit(1);
}

const OUT = path.join(ROOT, spec.outDir);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (["_headers", "_redirects", "sw.js", "registerSW.js"].includes(e.name) || e.name.startsWith("workbox-")) continue;
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyRecursive(s, d);
    else if (e.isFile()) fs.copyFileSync(s, d);
  }
}

const FIREBASE_ENV = {
  VITE_FIREBASE_API_KEY: process.env.VITE_FIREBASE_API_KEY || ((fs.readFileSync(path.join(ROOT, "console/firebase-config.js"), "utf-8").match(/apiKey:\s*"([^"]+)"/) || [])[1] || ""),
  VITE_FIREBASE_AUTH_DOMAIN: "flowverse-erp.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "flowverse-erp",
  VITE_FIREBASE_STORAGE_BUCKET: "flowverse-erp.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "106814384862",
  VITE_FIREBASE_APP_ID: "1:106814384862:web:a143ee7804b31701fcb04f",
  VITE_DISTRIBUTIONFLOW_SITE_URL: "https://distributionflow-erp.pages.dev",
  VITE_RETAILFLOW_SITE_URL: "https://retailflow-erp.pages.dev"
};

// 1. Build or copy the EXACT independent app into OUT
if (spec.mode === "vite") {
  const srcDir = path.join(ROOT, "apps", "distributionflow");
  execSync("npm install --no-audit --no-fund", { cwd: srcDir, stdio: "inherit" });
  fs.rmSync(path.join(srcDir, "dist"), { recursive: true, force: true });
  execSync("npx vite build --base=/", {
    cwd: srcDir,
    stdio: "inherit",
    env: { ...process.env, ...FIREBASE_ENV, VITE_PRODUCT_MODE: spec.viteMode }
  });
  copyRecursive(path.join(srcDir, "dist"), OUT);
} else if (spec.mode === "static") {
  copyRecursive(path.join(ROOT, spec.srcDir), OUT);
} else if (spec.mode === "subpath_static") {
  copyRecursive(path.join(ROOT, spec.srcDir), path.join(OUT, spec.mountSub));
  fs.copyFileSync(path.join(OUT, spec.mountSub, "index.html"), path.join(OUT, "index.html"));
  if ((appId === "pharma" || appId === "pharmadist") && fs.existsSync(path.join(ROOT, "pharma-b2b"))) {
    copyRecursive(path.join(ROOT, "pharma-b2b"), path.join(OUT, "pharma-b2b"));
  }
}

// 2. Copy shared FlowVerse runtime, Guard, 8-App Hub Sync Bridge, Brand Theme & FV SVGs to root `/`
const sharedConsole = [
  "firebase-config.js",
  "flowverse-guard.js",
  "flowverse-storage-scope.js",
  "flowverse-module-bridge.js",
  "flowverse-realtime-sync.js",
  "tools/live-firestore-hydrator.js",
  "flowverse-brand-theme.css",
  "flowverse-ux-helper.js",
  "flowverse-offline-queue.js",
  "icon.svg",
  "brand-mark.svg",
  "brand-icon-dark.svg",
  "brand-icon-light.svg",
  "brand-logo.svg",
  "brand-logo-dark.svg",
  "brand-logo-light.svg",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "icon-dark-192.png",
  "sw.js",
  "legal.html"
];
for (const f of sharedConsole) {
  const s = path.join(ROOT, "console", f);
  if (fs.existsSync(s)) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.copyFileSync(s, path.join(OUT, f)); }
}

// 2B. Copy dedicated WHITE-background app PNG icons & write per-app standalone manifest.webmanifest
// 2A. Copy THIS individual app's dedicated v61 favicons (SVG + 48/32 PNG + /favicon.ico) so Chrome tabs show it crisply!
for (const [srcName, destName] of [
  [`favicon-${appId}-v63.svg`, `favicon-${appId}-v63.svg`],
  [`favicon-${appId}-48.png`, `favicon-${appId}-48.png`],
  [`favicon-${appId}-32.png`, `favicon-${appId}-32.png`],
  [`favicon-${appId}.ico`, `favicon-${appId}.ico`],
  [`favicon-${appId}.ico`, `favicon.ico`],
  [`favicon-fv-v63.svg`, `favicon-fv-v63.svg`]
]) {
  const sf = path.join(ROOT, "console", srcName);
  if (fs.existsSync(sf)) fs.copyFileSync(sf, path.join(OUT, destName));
}
const appIco192 = fs.existsSync(path.join(ROOT, "console", `app-icon-${appId}-192.png`))
  ? path.join(ROOT, "console", `app-icon-${appId}-192.png`)
  : path.join(ROOT, "console", "icon-192.png");
const appIco512 = fs.existsSync(path.join(ROOT, "console", `app-icon-${appId}-512.png`))
  ? path.join(ROOT, "console", `app-icon-${appId}-512.png`)
  : path.join(ROOT, "console", "icon-512.png");
if (fs.existsSync(appIco192)) {
  fs.copyFileSync(appIco192, path.join(OUT, `app-icon-${appId}-192.png`));
  fs.copyFileSync(appIco192, path.join(OUT, "apple-touch-icon.png"));
}
if (fs.existsSync(appIco512)) {
  fs.copyFileSync(appIco512, path.join(OUT, `app-icon-${appId}-512.png`));
}
fs.writeFileSync(
  path.join(OUT, "manifest.webmanifest"),
  JSON.stringify(
    {
      id: `/flowverse-${appId}-standalone`,
      name: `${spec.name} — FlowVerse-ERP`,
      short_name: spec.name,
      description: `${spec.name} powered by FlowVerse-ERP (Single Login, Real-Time Sync)`,
      start_url: `/?source=${appId}_pwa`,
      scope: "/",
      display: "standalone",
      orientation: "any",
      theme_color: "#0B1120",
      background_color: "#FFFFFF",
      icons: [
        { src: `/app-icon-${appId}-192.png`, sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: `/app-icon-${appId}-512.png`, sizes: "512x512", type: "image/png", purpose: "any maskable" },
        { src: "/brand-icon-light.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
      ]
    },
    null,
    2
  ) + "\n",
  "utf-8"
);

// 3. Inject FlowVerse Storage Scope, Brand Theme, Standalone Guard & 8-App Hub Sync Bridge cleanly
function patchStandaloneHtml(htmlPath) {
  if (!fs.existsSync(htmlPath)) return;
  let html = fs.readFileSync(htmlPath, "utf-8");
  html = html.replace(/<script[^>]*registerSW\.js[^>]*><\/script>/gi, "");
  html = html.replace(/<link[^>]*rel=["']manifest["'][^>]*>/gi, "");
  html = html.replace(/<link[^>]*rel=["']apple-touch-icon["'][^>]*>/gi, "");
  html = html.replace(/<link[^>]*rel=["'](?:shortcut )?icon["'][^>]*>/gi, "");
  html = html.replace(/<head([^>]*)>/i, `<head$1>\n    <link rel="icon" type="image/svg+xml" href="/favicon-${appId}-v63.svg" />\n    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-${appId}-48.png?v=63" />\n    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-${appId}-32.png?v=63" />\n    <link rel="shortcut icon" href="/favicon.ico?v=63" />\n    <link rel="preload" as="image" href="/brand-icon-light.svg" />`);

  const scopeTag = `<script src="/flowverse-storage-scope.js?ns=${appId}" data-ns="${appId}"></script>`;
  if (!html.includes("/flowverse-storage-scope.js")) {
    const preconnectTags = html.includes("firestore.googleapis.com") ? "" : '\n    <link rel="preconnect" href="https://www.gstatic.com" crossorigin />\n    <link rel="preconnect" href="https://firestore.googleapis.com" crossorigin />';
    html = html.replace(/<head[^>]*>/i, (m) => `${m}${preconnectTags}\n    ${scopeTag}`);
  }

  const headInject = [
    html.includes("/flowverse-brand-theme.css") ? "" : `<link rel="stylesheet" href="/flowverse-brand-theme.css" />`,
    `<link rel="manifest" href="/manifest.webmanifest" />`,
    `<link rel="apple-touch-icon" href="/app-icon-${appId}-192.png" />`,
    `<script type="module" src="/flowverse-guard.js?app=${appId}" data-app-id="${appId}" data-standalone-host="true"></script>`,
    `<script type="module" src="/flowverse-module-bridge.js?app=${appId}" data-bridge-app="${appId}"></script>`,
    ["hrms", "crm", "accounts", "pharma", "pharmadist"].includes(appId) ? `<script type="module" src="/flowverse-ux-helper.js?app=${appId}" data-ux-app="${appId}"></script>` : "",
    appId === "accounts" ? `<script type="module" src="/accounts/standalone-auth.js"></script>` : "",
    appId === "pharma" ? `<script type="module" src="/pharma/standalone-auth.js"></script>` : "",
    appId === "pharmadist" ? `<script type="module" src="/pharmadist/standalone-auth.js"></script>` : ""
  ].filter(Boolean).join("\n    ");

  if (!html.includes("/flowverse-guard.js")) {
    html = html.replace(/<\/head>/i, `    ${headInject}\n  </head>`);
  }
  fs.writeFileSync(htmlPath, html, "utf-8");
}

patchStandaloneHtml(path.join(OUT, "index.html"));
if (spec.mountSub) patchStandaloneHtml(path.join(OUT, spec.mountSub, "index.html"));

// 4. Cloudflare Pages security headers, SPA/subpath redirects & build manifest
fs.writeFileSync(
  path.join(OUT, "_headers"),
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: SAMEORIGIN",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(self), geolocation=(self), microphone=(self), payment=()",
    "",
    "/index.html",
    "  Cache-Control: no-cache, must-revalidate",
    "/sw.js",
    "  Cache-Control: no-cache, no-store, must-revalidate",
    "/manifest.webmanifest",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-guard.js",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-module-bridge.js",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-realtime-sync.js",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-brand-theme.css",
    "  Cache-Control: no-cache, must-revalidate",
    ""
  ].join("\n"),
  "utf-8"
);
if (spec.mode === "vite") {
  const redirBody = appId === "distribution"
    ? "/pay.html https://retailflow-erp.pages.dev/pay.html 301\n/shop.html https://retailflow-erp.pages.dev/shop.html 301\n/* /index.html 200\n"
    : "/* /index.html 200\n";
  fs.writeFileSync(path.join(OUT, "_redirects"), redirBody, "utf-8");
} else if (spec.mountSub) {
  fs.writeFileSync(path.join(OUT, "_redirects"), `/${spec.mountSub} /${spec.mountSub}/ 301\n`, "utf-8");
}
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf-8");
fs.writeFileSync(
  path.join(OUT, "build-manifest.json"),
  JSON.stringify({ app: spec.name, appId, version: "66.1.0", firebaseProject: "flowverse-erp", url: spec.url, builtAt: new Date().toISOString() }, null, 2) + "\n",
  "utf-8"
);
console.log(`✔ Assembled IDENTICAL standalone ${spec.outDir}/ for ${spec.url} (Firebase project: flowverse-erp)`);
