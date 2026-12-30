#!/usr/bin/env node
/**
 * Assembles standalone `dist_accountsflow/` for Cloudflare Pages (`https://accountsflow-erp.pages.dev`).
 * Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & shared SSO assets.
 * Zero extra Firebase project, zero paid APIs, zero credit card required.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "dist_accountsflow");

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(srcRel, destRel) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(OUT, destRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

resetDir(OUT);

const sharedConsole = [
  "firebase-config.js",
  "flowverse-guard.js",
  "flowverse-storage-scope.js",
  "flowverse-ux-helper.js",
  "flowverse-offline-queue.js",
  "flowverse-brand-theme.css",
  "flowverse-module-bridge.js",
  "flowverse-realtime-sync.js",
  "tools/live-firestore-hydrator.js",
  "icon.svg",
  "brand-mark.svg",
  "brand-icon-dark.svg",
  "brand-icon-light.svg",
  "favicon-accounts-v63.svg",
  "favicon-accounts-48.png",
  "favicon-accounts-32.png",
  "favicon-accounts.ico",
  "brand-logo.svg",
  "brand-logo-dark.svg",
  "brand-logo-light.svg",
  "manifest.webmanifest",
  "legal.html"
];
for (const f of sharedConsole) {
  if (fs.existsSync(path.join(ROOT, "console", f))) {
    copyFile(`console/${f}`, f);
  }
}

for (const f of ["index.html", "accounts.js", "accounts-engine.js", "accounts.css", "standalone-auth.js"]) {
  copyFile(`accounts/${f}`, `accounts/${f}`);
}

let html = fs.readFileSync(path.join(OUT, "accounts/index.html"), "utf-8");
const headInject = [
  `<script src="/flowverse-storage-scope.js?ns=accounts" data-ns="accounts"></script>`,
  `<script type="module" src="/flowverse-guard.js?app=accounts" data-app-id="accounts" data-standalone-host="true"></script>`,
  `<script type="module" src="/flowverse-ux-helper.js?app=accounts" data-ux-app="accounts"></script>`,
  `<script type="module" src="/accounts/standalone-auth.js"></script>`
].join("\n    ");
if (!html.includes("/flowverse-guard.js?app=accounts")) {
  html = html.replace("</head>", `    ${headInject}\n  </head>`);
}
fs.writeFileSync(path.join(OUT, "accounts/index.html"), html, "utf-8");
fs.writeFileSync(path.join(OUT, "index.html"), html, "utf-8");

fs.writeFileSync(
  path.join(OUT, "_headers"),
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: SAMEORIGIN",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Cache-Control: no-cache, must-revalidate",
    "",
    "/index.html",
    "  ! Cache-Control",
    "  Cache-Control: no-cache, no-store, must-revalidate",
    ""
  ].join("\n"),
  "utf-8"
);
fs.writeFileSync(path.join(OUT, "_redirects"), "/accounts /accounts/ 301\n", "utf-8");
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf-8");
fs.writeFileSync(
  path.join(OUT, "build-manifest.json"),
  JSON.stringify({ app: "AccountsFlow-ERP", version: "64.0.0", firebaseProject: "flowverse-erp", url: "https://accountsflow-erp.pages.dev", builtAt: new Date().toISOString() }, null, 2) + "\n",
  "utf-8"
);
console.log("✔ Assembled standalone dist_accountsflow/ for https://accountsflow-erp.pages.dev (Firebase project: flowverse-erp)");
