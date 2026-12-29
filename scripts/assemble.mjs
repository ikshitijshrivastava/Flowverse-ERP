#!/usr/bin/env node
/**
 * FlowVerse-ERP Multi-Repository Assembler (v54.0.0)
 * Combines:
 *   /                -> FlowVerse Customer Business Workspace (console/)
 *   /vendor/         -> Separate Consolidated Vendor Command Console (vendor/)
 *   /distribution/   -> DistributionFlow-ERP- (Suite mode, Vite --base=/distribution/)
 *   /retail/         -> DistributionFlow-ERP- (RetailFlow POS mode, Vite --base=/retail/)
 *   /build/          -> BuildFlow-ERP (Auto Vite or Static HTML + subpath patch)
 *   /stock/          -> StockFlow (Auto Vite or Static HTML + subpath patch)
 *   /restaurant/     -> RestaurantFlow- (Auto Vite or Static HTML + subpath patch)
 * Also generates:
 *   - 404.html (clean branded fallback back to /)
 *   - flowverse-manifest.json (with unique buildId for live edge verification)
 *   - flowverse-integration-audit.json (via inspect-child-repos.mjs)
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const STAGE = path.join(ROOT, "_repos");
const OUT = path.join(ROOT, "dist_site");

const BUILD_ID = (
  (process.env.GITHUB_SHA || "").slice(0, 7) ||
  "fv" + Date.now().toString(36)
).toLowerCase() + "-" + Date.now().toString(36);

const DOMAIN_CFG_PATH = path.join(ROOT, "flowverse-domain.config.json");
const DOMAIN_CFG = fs.existsSync(DOMAIN_CFG_PATH)
  ? JSON.parse(fs.readFileSync(DOMAIN_CFG_PATH, "utf-8"))
  : { defaultPagesOrigin: "https://flowverse-erp.pages.dev", customDomain: "" };

const RAW_CUSTOM_HOST = String(process.env.FLOWVERSE_CUSTOM_DOMAIN || DOMAIN_CFG.customDomain || "")
  .trim()
  .toLowerCase()
  .replace(/^https?:\/\//, "")
  .replace(/\/.*$/, "");

const ACTIVE_SITE_ORIGIN = RAW_CUSTOM_HOST
  ? `https://${RAW_CUSTOM_HOST}`
  : String(DOMAIN_CFG.defaultPagesOrigin || "https://flowverse-erp.pages.dev").replace(/\/+$/, "");

const FIREBASE_ENV = {
  VITE_FIREBASE_API_KEY: process.env.VITE_FIREBASE_API_KEY || ((fs.readFileSync(path.join(ROOT, "console/firebase-config.js"), "utf-8").match(/apiKey:\s*"([^"]+)"/) || [])[1] || ""),
  VITE_FIREBASE_AUTH_DOMAIN: process.env.VITE_FIREBASE_AUTH_DOMAIN || "flowverse-erp.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID || "flowverse-erp",
  VITE_FIREBASE_STORAGE_BUCKET: process.env.VITE_FIREBASE_STORAGE_BUCKET || "flowverse-erp.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "106814384862",
  VITE_FIREBASE_APP_ID: process.env.VITE_FIREBASE_APP_ID || "1:106814384862:web:a143ee7804b31701fcb04f",
  VITE_DISTRIBUTIONFLOW_SITE_URL: `${ACTIVE_SITE_ORIGIN}/distribution`,
  VITE_RETAILFLOW_SITE_URL: `${ACTIVE_SITE_ORIGIN}/retail`
};

const SKIP_DIRS_AND_FILES = new Set([
  ".git", ".github", "node_modules", "tests", "scripts", "demo-videos", "docs", "workers",
  "firebase", "rules", "build.js", "MANIFEST.sha256", ".nojekyll", "backup.env.example",
  "_redirects", "_headers", "firestore.rules", "firestore.indexes.json",
  "firebase.json", "package.json", "package-lock.json", ".gitignore", ".env", ".env.example"
]);

const SKIP_EXTENSIONS = [".zip", ".md", ".xlsx", ".xls", ".bak", ".log", ".sha256", ".example"];

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDirFiltered(src, dest, isTrustedDist = false) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const low = entry.name.toLowerCase();
    if (!isTrustedDist) {
      if (SKIP_DIRS_AND_FILES.has(entry.name) || entry.name.startsWith(".env")) continue;
      if (SKIP_EXTENSIONS.some((ext) => low.endsWith(ext))) continue;
    } else {
      if (entry.name === "_redirects" || entry.name === "_headers") continue;
    }
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(s, d, isTrustedDist);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function injectGuardAndPatchHtml(indexPath, appId, basePrefix, destDir) {
  if (!fs.existsSync(indexPath)) return false;
  let html = fs.readFileSync(indexPath, "utf-8");

  // 1. Remove child PWA Service Worker registration scripts so subpaths never hijack /
  html = html.replace(/<script[^>]*registerSW\.js[^>]*><\/script>/gi, "");

  // 2. Rewrite root-absolute local asset references inside index.html to the app's subpath
  if (basePrefix) {
    const cleanBase = basePrefix.replace(/\/+$/, "");
    const knownAssets = [
      "/pwa-192x192.png",
      "/pwa-512x512.png",
      "/apple-touch-icon.png",
      "/retailflow-192x192.png",
      "/retailflow-512x512.png",
      "/retailflow-apple-touch-icon.png",
      "/retailflow-logo.svg",
      "/manifest.webmanifest",
      "/favicon.ico",
      "/favicon.png",
      "/favicon.svg"
    ];
    for (const asset of knownAssets) {
      html = html.split(`href="${asset}"`).join(`href="${cleanBase}${asset}"`);
      html = html.split(`src="${asset}"`).join(`src="${cleanBase}${asset}"`);
    }

    // Also safely rewrite any href="/file" or src="/file" where that file actually exists inside destDir
    if (destDir && fs.existsSync(destDir)) {
      html = html.replace(/(href|src)=["']\/(?!\/|flowverse-guard\.js|flowverse-module-bridge\.js|flowverse-realtime-sync\.js|gst-filing-pack\.js|flowverse-voice-actions\.js|qr-svg\.js|tally-busy-xml\.js|flowverse-storage-scope\.js|flowverse-brand-theme\.css|flowverse-ux-helper\.js|flowverse-offline-queue\.js|firebase-config\.js|brand-mark\.svg|brand-icon-light\.svg|brand-icon-dark\.svg|brand-logo\.svg|brand-logo-light\.svg|brand-logo-dark\.svg|icon\.svg|vendor\/|distribution\/|retail\/|build\/|stock\/|restaurant\/|hrms\/|crm\/|accounts\/)([^"'?#]+)(["'?#])/gi, (full, attr, relFile, tail) => {
        const candidate = path.join(destDir, relFile);
        if (fs.existsSync(candidate)) {
          return `${attr}="${cleanBase}/${relFile}${tail}`;
        }
        return full;
      });
    }
  }

  // 2B. Inject synchronous localStorage namespace isolator BEFORE app scripts for build/stock/restaurant
  if (["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts"].includes(appId) && !html.includes("/flowverse-storage-scope.js")) {
    const scopeTag = `<script src="/flowverse-storage-scope.js?ns=${appId}" data-ns="${appId}"></script>`;
    if (/<head[^>]*>/i.test(html)) {
      const preconnectTags = html.includes("firestore.googleapis.com") ? "" : '\n  <link rel="preconnect" href="https://www.gstatic.com" crossorigin />\n  <link rel="preconnect" href="https://firestore.googleapis.com" crossorigin />';
      html = html.replace(/<head[^>]*>/i, (m) => `${m}${preconnectTags}\n  ${scopeTag}`);
    } else {
      html = scopeTag + "\n" + html;
    }
  }

  // 3. Inject FlowVerse brand theme, unified entitlement guard, 8-app Hub Sync bridge & UX helper (hrms/crm)
  const themeTag = html.includes("/flowverse-brand-theme.css") ? "" : `<link rel="stylesheet" href="/flowverse-brand-theme.css" />`;
  const uxTag = ["hrms", "crm"].includes(appId) ? `\n  <script type="module" src="/flowverse-ux-helper.js?app=${appId}" data-ux-app="${appId}"></script>` : "";
  const guardTag = `${themeTag ? themeTag + "\n  " : ""}<script type="module" src="/flowverse-guard.js?app=${appId}" data-app-id="${appId}"></script>${uxTag}`;
  const bridgeTag = `<script type="module" src="/flowverse-module-bridge.js?app=${appId}" data-bridge-app="${appId}"></script>`;
  const combinedTags = bridgeTag ? `  ${guardTag}\n  ${bridgeTag}` : `  ${guardTag}`;

  if (!html.includes("/flowverse-guard.js")) {
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${combinedTags}\n  </head>`);
    } else {
      html = `${guardTag}\n${bridgeTag ? bridgeTag + "\n" : ""}${html}`;
    }
  } else if (bridgeTag && !html.includes("/flowverse-module-bridge.js")) {
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `  ${bridgeTag}\n  </head>`);
    } else {
      html = `${bridgeTag}\n${html}`;
    }
  }

  fs.writeFileSync(indexPath, html, "utf-8");
  return true;
}

function stripChildSwFiles(dir) {
  if (!fs.existsSync(dir)) return;
  for (const fname of fs.readdirSync(dir)) {
    if (
      fname === "sw.js" ||
      fname === "registerSW.js" ||
      fname === "_redirects" ||
      fname === "_headers" ||
      fname.startsWith("workbox-")
    ) {
      rmrf(path.join(dir, fname));
    }
  }
}

function isViteRepo(repoDir) {
  const pkgPath = path.join(repoDir, "package.json");
  if (!fs.existsSync(pkgPath)) return false;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    return Boolean(deps.vite);
  } catch {
    return false;
  }
}

function writePlaceholder(destDir, appName, repoName, reason) {
  fs.mkdirSync(destDir, { recursive: true });
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appName} — FlowVerse-ERP</title>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;padding:20px;">
    <div style="max-width:440px;background:#ffffff;color:#0f172a;padding:26px;border-radius:18px;text-align:center;">
      <h2 style="margin:0 0 8px;">${appName}</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">${reason} (Repo: <code>${repoName}</code>)</p>
      <a href="/" style="display:inline-block;margin-top:12px;padding:10px 18px;background:#0B1120;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;">← Return to FlowVerse Console</a>
    </div>
  </body>
</html>`;
  fs.writeFileSync(path.join(destDir, "index.html"), html, "utf-8");
}

function findStaticRoot(repoDir) {
  for (const candidate of [repoDir, path.join(repoDir, "dist"), path.join(repoDir, "public")]) {
    if (fs.existsSync(path.join(candidate, "index.html"))) return candidate;
  }
  return null;
}

function run(cmd, cwd, extraEnv = {}) {
  console.log(`> [${path.basename(cwd)}] ${cmd}`);
  execSync(cmd, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv }
  });
}

function installNpmDeps(repoDir) {
  if (fs.existsSync(path.join(repoDir, "package-lock.json"))) {
    try {
      run("npm ci --no-audit --no-fund", repoDir);
      return;
    } catch {
      console.warn(`npm ci failed in ${path.basename(repoDir)}; falling back to npm install.`);
    }
  }
  run("npm install --no-audit --no-fund", repoDir);
}

// ===== MAIN ASSEMBLY =====
rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });

// 1A. Copy FlowVerse Customer Business Console to root /
console.log("1/6 Mounting FlowVerse Customer Business Workspace at / ...");
copyDirFiltered(path.join(ROOT, "console"), OUT, true);

// 1B. Copy Separate Consolidated Vendor Command Console to /vendor/
console.log("2/6 Mounting Separate Consolidated Vendor Command Console at /vendor/ ...");
const vendorSrc = path.join(ROOT, "vendor");
if (!fs.existsSync(path.join(vendorSrc, "index.html"))) {
  console.error("::error::Missing vendor/index.html — aborting build.");
  process.exit(1);
}
copyDirFiltered(vendorSrc, path.join(OUT, "vendor"), true);

// 1C. Write Branded 404.html Fallback (prevents raw errors on mistyped paths without breaking subpaths)
fs.writeFileSync(
  path.join(OUT, "404.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Page Not Found — FlowVerse-ERP</title>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;padding:20px;">
    <div style="max-width:440px;width:100%;background:#ffffff;color:#0f172a;padding:28px;border-radius:18px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.35);">
      <div style="margin-bottom:10px;"><img src="/brand-logo-light.svg" alt="FlowVerse-ERP — Multi-Function, Multi-Industry, Single Login, Simple, Powerful And Reliable Solution" style="width:240px;height:auto;" /></div>
      <h2 style="margin:0 0 8px;">FlowVerse Route Not Found</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;margin:0 0 18px;">
        The module link you opened does not exist. Return to the FlowVerse Console to launch your enabled ERP modules.
      </p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <a href="/" style="padding:10px 18px;background:#0B1120;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">Customer Console</a>
        <a href="/vendor/" style="padding:10px 18px;background:#0f172a;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">Vendor Console</a>
      </div>
    </div>
  </body>
</html>`,
  "utf-8"
);

// Root Cloudflare security & caching headers (NO blanket /* /index.html 200 redirect so subpaths work natively!)
// Emit robots.txt (allows landing + legal; blocks private /vendor/, internal modules & JSON audits from indexing)
fs.writeFileSync(
  path.join(OUT, "robots.txt"),
  `User-agent: *
Allow: /
Allow: /legal.html
Disallow: /vendor/
Disallow: /distribution/
Disallow: /retail/
Disallow: /build/
Disallow: /stock/
Disallow: /restaurant/
Disallow: /hrms/
Disallow: /crm/
Disallow: /accounts/
Disallow: /flowverse-manifest.json
Disallow: /flowverse-integration-audit.json
Disallow: /flowverse-deep-audit.json

Sitemap: ${ACTIVE_SITE_ORIGIN}/sitemap.xml
`,
  "utf-8"
);

// Emit sitemap.xml pointing cleanly to ACTIVE_SITE_ORIGIN
const sitemapDate = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${ACTIVE_SITE_ORIGIN}/</loc><lastmod>${sitemapDate}</lastmod><priority>1.0</priority></url>
  <url><loc>${ACTIVE_SITE_ORIGIN}/legal.html</loc><lastmod>${sitemapDate}</lastmod><priority>0.6</priority></url>
</urlset>
`,
  "utf-8"
);

fs.writeFileSync(
  path.join(OUT, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), geolocation=(self), microphone=(self), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin-allow-popups

/vendor/*
  X-Robots-Tag: noindex, nofollow

/
  Cache-Control: no-cache, no-store, must-revalidate

/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/app.js
  Cache-Control: no-cache, must-revalidate

/practice-sandbox.js
  Cache-Control: no-cache, must-revalidate

/shared-masters.js
  Cache-Control: no-cache, must-revalidate

/show-me-how.js
  Cache-Control: no-cache, must-revalidate

/provisioning-engine.js
  Cache-Control: no-cache, must-revalidate

/backup-restore.js
  Cache-Control: no-cache, must-revalidate

/firebase-config.js
  Cache-Control: no-cache, must-revalidate

/flowverse-manifest.json
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-cache, no-store, must-revalidate

/flowverse-integration-audit.json
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-cache, no-store, must-revalidate

/flowverse-deep-audit.json
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-cache, no-store, must-revalidate

/flowverse-guard.js
  Cache-Control: no-cache, must-revalidate

/flowverse-brand-theme.css
  Cache-Control: no-cache, must-revalidate

/flowverse-ux-helper.js
  Cache-Control: no-cache, must-revalidate

/flowverse-offline-queue.js
  Cache-Control: no-cache, must-revalidate

/flowverse-storage-scope.js
  Cache-Control: no-cache, must-revalidate

/flowverse-module-bridge.js
  Cache-Control: no-cache, must-revalidate

/flowverse-realtime-sync.js
  Cache-Control: no-cache, must-revalidate

/gst-filing-pack.js
  Cache-Control: no-cache, must-revalidate

/flowverse-voice-actions.js
  Cache-Control: no-cache, must-revalidate

/qr-svg.js
  Cache-Control: no-cache, must-revalidate

/tally-busy-xml.js
  Cache-Control: no-cache, must-revalidate

/sw.js
  Cache-Control: no-cache, no-store, must-revalidate

/vendor
  Cache-Control: no-cache, no-store, must-revalidate

/vendor/
  Cache-Control: no-cache, no-store, must-revalidate

/vendor/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/vendor/vendor.js
  Cache-Control: no-cache, must-revalidate

/vendor/vendor-billing.js
  Cache-Control: no-cache, must-revalidate

/distribution
  Cache-Control: no-cache, no-store, must-revalidate

/distribution/
  Cache-Control: no-cache, no-store, must-revalidate

/distribution/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/distribution/dms.js
  Cache-Control: no-cache, must-revalidate

/distribution/dms-engine.js
  Cache-Control: no-cache, must-revalidate

/distribution/dms-integrations.js
  Cache-Control: no-cache, must-revalidate

/distribution/assets/*
  Cache-Control: public, max-age=31536000, immutable

/retail
  Cache-Control: no-cache, no-store, must-revalidate

/retail/
  Cache-Control: no-cache, no-store, must-revalidate

/retail/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/retail/pos.js
  Cache-Control: no-cache, must-revalidate

/retail/retail-engine.js
  Cache-Control: no-cache, must-revalidate

/retail/barcode-scanner.js
  Cache-Control: no-cache, must-revalidate

/retail/assets/*
  Cache-Control: public, max-age=31536000, immutable

/build
  Cache-Control: no-cache, no-store, must-revalidate

/build/
  Cache-Control: no-cache, no-store, must-revalidate

/build/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/build/build.js
  Cache-Control: no-cache, must-revalidate

/build/build-engine.js
  Cache-Control: no-cache, must-revalidate

/restaurant
  Cache-Control: no-cache, no-store, must-revalidate

/restaurant/
  Cache-Control: no-cache, no-store, must-revalidate

/restaurant/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/restaurant/restaurant.js
  Cache-Control: no-cache, must-revalidate

/restaurant/qr-menu.html
  Cache-Control: no-cache, no-store, must-revalidate

/restaurant/qr-menu.js
  Cache-Control: no-cache, must-revalidate

/restaurant/gst-engine.js
  Cache-Control: no-cache, must-revalidate

/restaurant/offline-sync.js
  Cache-Control: no-cache, must-revalidate

/restaurant/thermal-print.js
  Cache-Control: no-cache, must-revalidate

/stock
  Cache-Control: no-cache, no-store, must-revalidate

/stock/
  Cache-Control: no-cache, no-store, must-revalidate

/stock/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/stock/stock.js
  Cache-Control: no-cache, must-revalidate

/stock/stock-engine.js
  Cache-Control: no-cache, must-revalidate

/stock/integrations.js
  Cache-Control: no-cache, must-revalidate

/hrms
  X-Content-Type-Options: nosniff

/hrms/
  Cache-Control: no-cache, must-revalidate
  X-Content-Type-Options: nosniff

/hrms/index.html
  Cache-Control: no-cache, must-revalidate

/hrms/hrms.js
  Cache-Control: no-cache, must-revalidate

/hrms/hrms-engine.js
  Cache-Control: no-cache, must-revalidate

/hrms/hrms.css
  Cache-Control: no-cache, must-revalidate

/crm
  X-Content-Type-Options: nosniff

/crm/
  Cache-Control: no-cache, must-revalidate
  X-Content-Type-Options: nosniff

/crm/index.html
  Cache-Control: no-cache, must-revalidate

/crm/crm.js
  Cache-Control: no-cache, must-revalidate

/crm/crm-engine.js
  Cache-Control: no-cache, must-revalidate

/crm/crm.css
  Cache-Control: no-cache, must-revalidate

/vendor/vendor-launch.js
  Cache-Control: no-cache, must-revalidate

/vendor/vendor-reports.js
  Cache-Control: no-cache, must-revalidate

/legal.html
  Cache-Control: no-cache, must-revalidate

/manifest.webmanifest
  Cache-Control: no-cache, must-revalidate

/accounts
  Cache-Control: no-cache, no-store, must-revalidate

/accounts/
  Cache-Control: no-cache, no-store, must-revalidate

/accounts/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/robots.txt
  Cache-Control: no-cache, must-revalidate
`,
  "utf-8"
);

const manifestModules = [
  {
    id: "vendor",
    name: "FlowVerse Vendor Command Console",
    path: "/vendor/",
    repo: "Flowverse-ERP",
    status: "LIVE",
    note: "Isolated parent vendor console with allocation, commercial plans, quotes, release gates, QA suite & audit trail."
  }
];

// 3. Mount IDENTICAL Independent DistributionFlow-ERP & RetailFlow POS (Phase 95) from apps/distributionflow/
const embeddedDistSrc = path.join(ROOT, "apps", "distributionflow");
const distRepo = fs.existsSync(path.join(embeddedDistSrc, "package.json")) ? embeddedDistSrc : path.join(STAGE, "distribution");
const hasNativeRetail = false;
if (!fs.existsSync(path.join(distRepo, "package.json"))) {
  console.error("::error::apps/distributionflow/package.json missing — aborting publish to protect live site.");
  process.exit(1);
}
console.log("3/7 Installing & building IDENTICAL Phase 95 DistributionFlow-ERP & RetailFlow POS from apps/distributionflow/ ...");
installNpmDeps(distRepo);

const distOut = path.join(OUT, "distribution");
rmrf(path.join(distRepo, "dist"));
run("npx vite build --base=/distribution/", distRepo, { ...FIREBASE_ENV, VITE_PRODUCT_MODE: "distributionflow" });
copyDirFiltered(path.join(distRepo, "dist"), distOut, true);
stripChildSwFiles(distOut);
// Keep helper JS engines accessible for backward compatibility if any script fetches them
for (const f of ["dms-engine.js", "dms-integrations.js"]) {
  const s = path.join(ROOT, "distribution", f);
  if (fs.existsSync(s)) fs.copyFileSync(s, path.join(distOut, f));
}
injectGuardAndPatchHtml(path.join(distOut, "index.html"), "distribution", "/distribution", distOut);
manifestModules.push({
  id: "distribution", name: "DistributionFlow-ERP", path: "/distribution/",
  standaloneUrl: "https://distributionflow-erp.pages.dev",
  repo: "apps/distributionflow (Phase 95 Unified)", status: "LIVE",
  note: "Identical Phase 95 DistributionFlow-ERP built with Vite (--base=/distribution/) + FlowVerse SSO, Theme & Hub Sync."
});

const retailOut = path.join(OUT, "retail");
rmrf(path.join(distRepo, "dist"));
run("npx vite build --base=/retail/", distRepo, { ...FIREBASE_ENV, VITE_PRODUCT_MODE: "retailflow" });
copyDirFiltered(path.join(distRepo, "dist"), retailOut, true);
stripChildSwFiles(retailOut);
for (const f of ["retail-engine.js", "barcode-scanner.js"]) {
  const s = path.join(ROOT, "retail", f);
  if (fs.existsSync(s)) fs.copyFileSync(s, path.join(retailOut, f));
}
injectGuardAndPatchHtml(path.join(retailOut, "index.html"), "retail", "/retail", retailOut);
manifestModules.push({
  id: "retail", name: "RetailFlow POS", path: "/retail/",
  standaloneUrl: "https://retailflow-erp.pages.dev",
  repo: "apps/distributionflow (Phase 95 RetailFlow Mode)", status: "LIVE",
  note: "Identical Phase 95 RetailFlow POS built with Vite (--base=/retail/) + FlowVerse SSO, Theme & Hub Sync."
});

// 4-6. Mount Child Apps (BuildFlow-ERP, StockFlow, RestaurantFlow-) — Auto-supports Vite OR Static HTML!
const childApps = [
  { id: "build", dir: "build", name: "BuildFlow-ERP", repo: "BuildFlow-ERP" },
  { id: "stock", dir: "stock", name: "StockFlow-ERP", repo: "StockFlow" },
  { id: "restaurant", dir: "restaurant", name: "RestaurantFlow", repo: "RestaurantFlow-" },
  { id: "hrms", dir: "hrms", name: "HRMSFlow", repo: "Flowverse-ERP/hrms" },
  { id: "crm", dir: "crm", name: "CRMSFlow", repo: "Flowverse-ERP/crm" },
  { id: "accounts", dir: "accounts", name: "AccountsFlow-ERP", repo: "Flowverse-ERP/accounts" }
];

for (const app of childApps) {
  const nativeDir = path.join(ROOT, app.id);
  const repoDir = path.join(STAGE, app.dir);
  const destDir = path.join(OUT, app.id);

  const embeddedRealMap = {
    build: path.join(ROOT, "apps", "buildflow"),
    stock: path.join(ROOT, "apps", "stockflow"),
    restaurant: path.join(ROOT, "apps", "restaurantflow")
  };
  const realDir = embeddedRealMap[app.id];
  if (realDir && fs.existsSync(path.join(realDir, "index.html"))) {
    console.log(`Mounting IDENTICAL Independent ${app.name} at /${app.id}/ from apps/${path.basename(realDir)}/ ...`);
    // Copy legacy companion files first (for backward-compatible engine/QR URLs), then overlay real independent app!
    if (fs.existsSync(nativeDir)) copyDirFiltered(nativeDir, destDir, true);
    copyDirFiltered(realDir, destDir, true);
    stripChildSwFiles(destDir);
    injectGuardAndPatchHtml(path.join(destDir, "index.html"), app.id, `/${app.id}`, destDir);
    const repoLabel = app.id === "build"
      ? "apps/buildflow (Build 7.3.2 Unified)"
      : app.id === "stock"
      ? "apps/stockflow (Build 61 Unified)"
      : "apps/restaurantflow (V8 Unified)";
    const modNote = `Identical independent ${app.name} unified onto flowverse-erp + FlowVerse SSO, Brand Theme & Hub Sync.`;
    manifestModules.push({ id: app.id, name: app.name, path: `/${app.id}/`, repo: repoLabel, status: "LIVE", note: modNote });
    continue;
  }

  // Mount HRMSFlow & CRMSFlow native modules directly from Flowverse-ERP/{hrms,crm}/
  if (["hrms", "crm", "accounts"].includes(app.id) && fs.existsSync(path.join(nativeDir, "index.html"))) {
    console.log(`Mounting Native Commercial ${app.name} at /${app.id}/ from Flowverse-ERP/${app.id}/ ...`);
    copyDirFiltered(nativeDir, destDir, true);
    stripChildSwFiles(destDir);
    injectGuardAndPatchHtml(path.join(destDir, "index.html"), app.id, `/${app.id}`, destDir);
    const repoLabel = app.id === "build"
      ? "Flowverse-ERP/build (Commercial v27)"
      : app.id === "stock"
      ? "Flowverse-ERP/stock (Commercial v26)"
      : app.id === "hrms" ? "Flowverse-ERP/hrms (Commercial v33)" : app.id === "crm" ? "Flowverse-ERP/crm (Commercial v34)" : app.id === "accounts" ? "Flowverse-ERP/accounts (Commercial v51)" : "Flowverse-ERP/restaurant (Commercial v25)";
    const modNote = app.id === "build"
      ? "Native commercial construction BuildFlow-ERP: Projects, BOQ/WO, Requisitions, Atomic StockFlow Issue, Site Stock, Contractors, Wages, RA Bills & BVA."
      : app.id === "stock"
      ? "Native commercial multi-warehouse StockFlow-ERP: atomic Purchase/Sales, Transfers, Batch/Serial, WAC/FIFO, Tally XML, SAP MARA/MIGO & BuildFlow integration."
      : app.id === "accounts" ? "Native commercial Indian Accounting & Statutory Suite: 90-Day Cashflow Runway, Petty-Cash Imprest, Statutory Compliance Calendar, Year-End Books Close, GST, TDS & Fixed Assets." : app.id === "crm" ? "Native commercial Indian CRM (11 modules): Customers, Quick Leads, Kanban Pipeline, Follow-Ups, GST Quotations & Order Handoff, Sales Team, Service Tickets, DPDP Consent & Campaigns." : app.id === "hrms" ? "Native commercial Indian HRMS (12 modules): Org Setup, Employees, Recruitment, Attendance/OT, Leave, Configurable Payroll/FnF, Expenses, Performance, Assets, ESS, Exit & Legal Compliance Register." : "Native commercial multi-tenant RestaurantFlow POS, KDS timers, Android 58mm/80mm GST thermal print & per-table token-verified QR.";
    manifestModules.push({ id: app.id, name: app.name, path: `/${app.id}/`, repo: repoLabel, status: "LIVE", note: modNote });
    continue;
  }

  if (!fs.existsSync(repoDir)) {
    writePlaceholder(destDir, app.name, app.repo, "Repository checkout unavailable.");
    manifestModules.push({ id: app.id, name: app.name, path: `/${app.id}/`, repo: app.repo, status: "PENDING", note: "Repo directory missing." });
    continue;
  }

  let mounted = false;
  let note = "";

  if (isViteRepo(repoDir) && !fs.existsSync(path.join(repoDir, "index.html"))) {
    try {
      console.log(`Building Vite app ${app.name} at /${app.id}/ ...`);
      installNpmDeps(repoDir);
      rmrf(path.join(repoDir, "dist"));
      run(`npx vite build --base=/${app.id}/`, repoDir);
      copyDirFiltered(path.join(repoDir, "dist"), destDir, true);
      stripChildSwFiles(destDir);
      injectGuardAndPatchHtml(path.join(destDir, "index.html"), app.id, `/${app.id}`, destDir);
      mounted = true;
      note = `Built via Vite (--base=/${app.id}/) + FlowVerse Guard v7 + SSO Bridge.`;
    } catch (err) {
      console.warn(`Vite build for ${app.name} failed (${err.message}); trying static HTML fallback...`);
    }
  }

  if (!mounted) {
    const staticRoot = findStaticRoot(repoDir);
    if (staticRoot) {
      console.log(`Mounting ${app.name} at /${app.id}/ from ${app.repo} ...`);
      copyDirFiltered(staticRoot, destDir, false);
      stripChildSwFiles(destDir);
      injectGuardAndPatchHtml(path.join(destDir, "index.html"), app.id, `/${app.id}`, destDir);
      mounted = true;
      note = "Mounted with subpath compatibility patch, FlowVerse Guard v7 & window.FlowVerseBridge SSO context.";
    }
  }

  if (mounted) {
    manifestModules.push({ id: app.id, name: app.name, path: `/${app.id}/`, repo: app.repo, status: "LIVE", note });
  } else {
    writePlaceholder(destDir, app.name, app.repo, "No index.html found in repository.");
    manifestModules.push({ id: app.id, name: app.name, path: `/${app.id}/`, repo: app.repo, status: "PENDING", note: "No index.html detected." });
  }
}

// Apply safe Firebase config unification (if approved & rules deployed) + publish flowverse-deep-audit.json
if (fs.existsSync(path.join(ROOT, "scripts", "unify-child-repos.mjs"))) {
  run("node scripts/unify-child-repos.mjs --phase=apply-mounted", ROOT);
}

// Run Child-Repo Integration & Firebase Unification Inspector
if (fs.existsSync(path.join(ROOT, "scripts", "inspect-child-repos.mjs"))) {
  run("node scripts/inspect-child-repos.mjs", ROOT);
}

// Emit live build manifest with unique buildId for live edge verification
const now = new Date();
const ist = new Date(now.getTime() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";
fs.writeFileSync(
  path.join(OUT, "flowverse-manifest.json"),
  JSON.stringify(
    {
      schema: "FLOWVERSE_MANIFEST_V54",
      version: "54.0.0",
      buildId: BUILD_ID,
      siteUrl: ACTIVE_SITE_ORIGIN,
      customDomain: RAW_CUSTOM_HOST || "",
      vendorUrl: `${ACTIVE_SITE_ORIGIN}/vendor/`,
      builtAtUtc: now.toISOString(),
      builtAtIst: ist,
      modules: manifestModules
    },
    null,
    2
  ),
  "utf-8"
);

// Post-assembly output verification
for (const reqFile of [
  "index.html",
  "404.html",
  "app.js",
  "practice-sandbox.js",
  "shared-masters.js",
  "show-me-how.js",
  "provisioning-engine.js",
  "backup-restore.js",
  "firebase-config.js",
  "flowverse-guard.js",
  "flowverse-brand-theme.css",
  "flowverse-ux-helper.js",
  "flowverse-offline-queue.js",
  "flowverse-storage-scope.js",
  "flowverse-module-bridge.js",
  "flowverse-realtime-sync.js",
  "gst-filing-pack.js",
  "flowverse-voice-actions.js",
  "qr-svg.js",
  "tally-busy-xml.js",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "flowverse-manifest.json",
  "flowverse-integration-audit.json",
  "flowverse-deep-audit.json",
  "_headers",
  "vendor/index.html",
  "vendor/vendor.css",
  "vendor/vendor.js",
  "vendor/vendor-billing.js",
  "restaurant/index.html",
  "restaurant/qr-menu.html",
  "restaurant/qr-menu.js",
  "restaurant/qr-svg.js",
  "restaurant/thermal-print.js",
  "restaurant/gst-engine.js",
  "restaurant/offline-sync.js",
  "stock/index.html",
  "stock/stock-engine.js",
  "stock/integrations.js",
  "build/index.html",
  "build/build-engine.js",
  "distribution/dms-engine.js",
  "distribution/dms-integrations.js",
  "retail/retail-engine.js",
  "retail/barcode-scanner.js",
  "vendor/vendor-launch.js",
  "vendor/vendor-reports.js",
  "legal.html",
  "icon.svg",
  "brand-mark.svg",
  "brand-logo.svg",
  "brand-logo-light.svg",
  "brand-logo-dark.svg",
  "brand-icon-light.svg",
  "brand-icon-dark.svg",
  "manifest.webmanifest",
  "robots.txt",
  "sitemap.xml",
  "distribution/index.html",
  "retail/index.html",
  "hrms/index.html",
  "hrms/hrms.js",
  "hrms/hrms-engine.js",
  "hrms/hrms.css",
  "hrms/standalone-auth.js",
  "crm/index.html",
  "crm/crm.js",
  "crm/crm-engine.js",
  "crm/crm.css",
  "accounts/index.html",
  "accounts/accounts.js",
  "accounts/accounts-engine.js",
  "accounts/accounts.css",
  "crm/standalone-auth.js"
]) {
  const full = path.join(OUT, reqFile);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    console.error(`::error::Verification failed — missing or empty output file: ${reqFile}`);
    process.exit(1);
  }
}

for (const child of ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts"]) {
  for (const forbidden of ["sw.js", "registerSW.js", "_redirects", "_headers"]) {
    if (fs.existsSync(path.join(OUT, child, forbidden))) {
      console.error(`::error::Verification failed — forbidden file ${child}/${forbidden} found in dist_site.`);
      process.exit(1);
    }
  }
}

// Verify EVERY Vite hashed JS/CSS bundle referenced by distribution/index.html & retail/index.html exists on disk!
for (const viteApp of ["distribution", "retail"]) {
  const htmlPath = path.join(OUT, viteApp, "index.html");
  const htmlTxt = fs.readFileSync(htmlPath, "utf-8");
  const refs = [...htmlTxt.matchAll(/(?:src|href)=["'](\/(?:distribution|retail)\/assets\/[^"'?#]+)["']/gi)].map((m) => m[1]);
  if (refs.length === 0) {
    console.error(`::error::Verification failed — ${viteApp}/index.html references 0 /${viteApp}/assets/* bundles!`);
    process.exit(1);
  }
  for (const webRef of refs) {
    const diskPath = path.join(OUT, webRef.replace(/^\/+/, ""));
    if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size === 0) {
      console.error(`::error::Verification failed — ${viteApp}/index.html references missing/empty bundle: ${webRef}`);
      process.exit(1);
    }
  }
  console.log(`✔ Verified ${refs.length} Vite bundle asset(s) on disk for /${viteApp}/`);
}

console.log(`\n✔ FlowVerse v54.0 assembly & verification complete (buildId=${BUILD_ID})! Output ready in dist_site/.`);
