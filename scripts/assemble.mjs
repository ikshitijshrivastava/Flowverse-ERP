#!/usr/bin/env node
/**
 * FlowVerse-ERP Multi-Repository Assembler
 * Combines:
 *   /                -> FlowVerse Master Console (console/)
 *   /distribution/   -> DistributionFlow-ERP- (Suite mode, Vite build with --base=/distribution/)
 *   /retail/         -> DistributionFlow-ERP- (RetailFlow POS mode, Vite build with --base=/retail/)
 *   /build/          -> BuildFlow-ERP (Static HTML)
 *   /stock/          -> StockFlow (Static HTML)
 *   /restaurant/     -> RestaurantFlow- (Static HTML)
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const STAGE = path.join(ROOT, "_repos");
const OUT = path.join(ROOT, "dist_site");

const FIREBASE_ENV = {
  VITE_FIREBASE_API_KEY: process.env.VITE_FIREBASE_API_KEY || "AIzaSyDT86ENFi3OiEU6C1nDTcpUt9i3tCTBER8",
  VITE_FIREBASE_AUTH_DOMAIN: process.env.VITE_FIREBASE_AUTH_DOMAIN || "flowverse-erp.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID || "flowverse-erp",
  VITE_FIREBASE_STORAGE_BUCKET: process.env.VITE_FIREBASE_STORAGE_BUCKET || "flowverse-erp.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "106814384862",
  VITE_FIREBASE_APP_ID: process.env.VITE_FIREBASE_APP_ID || "1:106814384862:web:a143ee7804b31701fcb04f",
  VITE_DISTRIBUTIONFLOW_SITE_URL: "https://flowverse-erp.pages.dev/distribution",
  VITE_RETAILFLOW_SITE_URL: "https://flowverse-erp.pages.dev/retail"
};

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDirFiltered(src, dest, skipNames = new Set([".git", ".github", "node_modules", "tests", "_redirects", "_headers"])) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    if (entry.name.endsWith(".zip")) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(s, d, skipNames);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function injectGuardAndPatchHtml(indexPath, appId, basePrefix) {
  if (!fs.existsSync(indexPath)) return false;
  let html = fs.readFileSync(indexPath, "utf-8");

  // 1. Remove any child PWA root Service Worker registration so subpaths never hijack flowverse-erp.pages.dev/
  html = html.replace(/<script[^>]*registerSW\.js[^>]*><\/script>/gi, "");

  // 2. Rewrite common root-absolute icon/manifest references inside Vite builds to their subpath
  if (basePrefix) {
    const cleanBase = basePrefix.replace(/\/+$/, "");
    for (const asset of [
      "/pwa-192x192.png",
      "/pwa-512x512.png",
      "/apple-touch-icon.png",
      "/retailflow-192x192.png",
      "/retailflow-512x512.png",
      "/retailflow-apple-touch-icon.png",
      "/retailflow-logo.svg",
      "/manifest.webmanifest"
    ]) {
      html = html.split(`href="${asset}"`).join(`href="${cleanBase}${asset}"`);
      html = html.split(`src="${asset}"`).join(`src="${cleanBase}${asset}"`);
    }
  }

  // 3. Inject FlowVerse unified entitlement guard & switcher pill
  const guardTag = `<script type="module" src="/flowverse-guard.js" data-app-id="${appId}"></script>`;
  if (!html.includes("/flowverse-guard.js")) {
    if (html.includes("</head>")) {
      html = html.replace("</head>", `  ${guardTag}\n  </head>`);
    } else {
      html = guardTag + "\n" + html;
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

function writePlaceholder(destDir, appName, repoName, reason) {
  fs.mkdirSync(destDir, { recursive: true });
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appName} — FlowVerse ERP</title>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;padding:20px;">
    <div style="max-width:440px;background:#ffffff;color:#0f172a;padding:26px;border-radius:18px;text-align:center;">
      <h2 style="margin:0 0 8px;">${appName}</h2>
      <p style="color:#475569;font-size:14px;line-height:1.5;">${reason} (Repo: <code>${repoName}</code>)</p>
      <a href="/" style="display:inline-block;margin-top:12px;padding:10px 18px;background:#4f46e5;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;">← Return to FlowVerse Console</a>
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

// ===== MAIN ASSEMBLY =====
rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });

// 1. Copy FlowVerse Master Console to root /
console.log("1/5 Mounting FlowVerse Master Console at / ...");
copyDirFiltered(path.join(ROOT, "console"), OUT);

// Root Cloudflare security headers (NO blanket /* /index.html 200 redirect so subpaths work natively!)
fs.writeFileSync(
  path.join(OUT, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin-allow-popups

/
  Cache-Control: no-cache, no-store, must-revalidate

/index.html
  Cache-Control: no-cache, no-store, must-revalidate

/flowverse-manifest.json
  Cache-Control: no-cache, no-store, must-revalidate

/flowverse-guard.js
  Cache-Control: no-cache, must-revalidate
`,
  "utf-8"
);

const manifestModules = [];

// 2. Build DistributionFlow-ERP- (Suite -> /distribution/ AND RetailFlow POS -> /retail/)
const distRepo = path.join(STAGE, "distribution");
if (fs.existsSync(path.join(distRepo, "package.json"))) {
  console.log("2/5 Installing & building DistributionFlow-ERP- for /distribution/ and /retail/ ...");
  try {
    if (fs.existsSync(path.join(distRepo, "package-lock.json"))) {
      try {
        run("npm ci --no-audit --no-fund", distRepo);
      } catch {
        run("npm install --no-audit --no-fund", distRepo);
      }
    } else {
      run("npm install --no-audit --no-fund", distRepo);
    }

    // Build A: DistributionFlow Suite at /distribution/
    run("npx vite build --base=/distribution/", distRepo, {
      ...FIREBASE_ENV,
      VITE_PRODUCT_MODE: "suite"
    });
    const distOut = path.join(OUT, "distribution");
    copyDirFiltered(path.join(distRepo, "dist"), distOut);
    stripChildSwFiles(distOut);
    injectGuardAndPatchHtml(path.join(distOut, "index.html"), "distribution", "/distribution");
    manifestModules.push({
      id: "distribution",
      name: "DistributionFlow-ERP",
      path: "/distribution/",
      repo: "DistributionFlow-ERP-",
      status: "LIVE",
      note: "Built with Vite (--base=/distribution/) and wired to flowverse-erp Firebase."
    });

    // Build B: RetailFlow Cashier POS at /retail/
    run("npx vite build --base=/retail/", distRepo, {
      ...FIREBASE_ENV,
      VITE_PRODUCT_MODE: "retailflow"
    });
    const retailOut = path.join(OUT, "retail");
    copyDirFiltered(path.join(distRepo, "dist"), retailOut);
    stripChildSwFiles(retailOut);
    injectGuardAndPatchHtml(path.join(retailOut, "index.html"), "retail", "/retail");
    manifestModules.push({
      id: "retail",
      name: "RetailFlow POS",
      path: "/retail/",
      repo: "DistributionFlow-ERP-",
      status: "LIVE",
      note: "Built in RetailFlow POS mode (--base=/retail/) and wired to flowverse-erp Firebase."
    });
  } catch (err) {
    console.error("DistributionFlow-ERP- build failed:", err.message);
    writePlaceholder(path.join(OUT, "distribution"), "DistributionFlow-ERP", "DistributionFlow-ERP-", "Build error in latest run. Check GitHub Actions logs.");
    writePlaceholder(path.join(OUT, "retail"), "RetailFlow POS", "DistributionFlow-ERP-", "Build error in latest run. Check GitHub Actions logs.");
    manifestModules.push({ id: "distribution", name: "DistributionFlow-ERP", path: "/distribution/", repo: "DistributionFlow-ERP-", status: "ERROR", note: err.message });
    manifestModules.push({ id: "retail", name: "RetailFlow POS", path: "/retail/", repo: "DistributionFlow-ERP-", status: "ERROR", note: err.message });
  }
} else {
  writePlaceholder(path.join(OUT, "distribution"), "DistributionFlow-ERP", "DistributionFlow-ERP-", "Repository not checked out yet.");
  writePlaceholder(path.join(OUT, "retail"), "RetailFlow POS", "DistributionFlow-ERP-", "Repository not checked out yet.");
  manifestModules.push({ id: "distribution", name: "DistributionFlow-ERP", path: "/distribution/", repo: "DistributionFlow-ERP-", status: "PENDING", note: "Repo checkout skipped or missing package.json." });
  manifestModules.push({ id: "retail", name: "RetailFlow POS", path: "/retail/", repo: "DistributionFlow-ERP-", status: "PENDING", note: "Repo checkout skipped or missing package.json." });
}

// 3-5. Mount Static HTML Apps (BuildFlow-ERP, StockFlow, RestaurantFlow-)
const staticApps = [
  { id: "build", dir: "build", name: "BuildFlow-ERP", repo: "BuildFlow-ERP" },
  { id: "stock", dir: "stock", name: "StockFlow-ERP", repo: "StockFlow" },
  { id: "restaurant", dir: "restaurant", name: "RestaurantFlow", repo: "RestaurantFlow-" }
];

for (const app of staticApps) {
  const repoDir = path.join(STAGE, app.dir);
  const destDir = path.join(OUT, app.id);
  const staticRoot = fs.existsSync(repoDir) ? findStaticRoot(repoDir) : null;
  if (staticRoot) {
    console.log(`Mounting ${app.name} at /${app.id}/ from ${app.repo} ...`);
    copyDirFiltered(staticRoot, destDir);
    stripChildSwFiles(destDir);
    injectGuardAndPatchHtml(path.join(destDir, "index.html"), app.id, `/${app.id}`);
    manifestModules.push({
      id: app.id,
      name: app.name,
      path: `/${app.id}/`,
      repo: app.repo,
      status: "LIVE",
      note: "Mounted with FlowVerse Guard. Share repo ZIP next to unify its internal Firebase project."
    });
  } else {
    console.log(`Placeholder for ${app.name} at /${app.id}/ (no index.html found yet).`);
    writePlaceholder(destDir, app.name, app.repo, "Awaiting repository integration.");
    manifestModules.push({
      id: app.id,
      name: app.name,
      path: `/${app.id}/`,
      repo: app.repo,
      status: "PENDING",
      note: "No index.html detected in repo root/dist/public."
    });
  }
}

// Emit live build manifest
const now = new Date();
const ist = new Date(now.getTime() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";
fs.writeFileSync(
  path.join(OUT, "flowverse-manifest.json"),
  JSON.stringify(
    {
      schema: "FLOWVERSE_MANIFEST_V1",
      siteUrl: "https://flowverse-erp.pages.dev",
      builtAtUtc: now.toISOString(),
      builtAtIst: ist,
      modules: manifestModules
    },
    null,
    2
  ),
  "utf-8"
);

console.log("\nFlowVerse assembly complete! Output ready in dist_site/.");
