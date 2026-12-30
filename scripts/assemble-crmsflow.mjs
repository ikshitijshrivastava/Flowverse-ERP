#!/usr/bin/env node
/**
 * Assembles standalone `dist_crmsflow/` for Cloudflare Pages (`https://crmsflow.pages.dev`).
 * Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & shared SSO assets.
 * Zero extra Firebase project, zero paid APIs, zero credit card required.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "dist_crmsflow");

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
  "flowverse-module-bridge.js",
  "flowverse-brand-theme.css",
  "icon.svg",
  "brand-mark.svg",
  "brand-icon-dark.svg",
  "brand-icon-light.svg",
  "favicon-crm-v63.svg",
  "favicon-crm-48.png",
  "favicon-crm-32.png",
  "favicon-crm.ico",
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

for (const f of ["index.html", "crm.js", "crm-engine.js", "crm.css", "standalone-auth.js"]) {
  copyFile(`crm/${f}`, `crm/${f}`);
}

let html = fs.readFileSync(path.join(OUT, "crm/index.html"), "utf-8");
const headInject = [
  `<script src="/flowverse-storage-scope.js?ns=crm" data-ns="crm"></script>`,
  `<script type="module" src="/flowverse-guard.js?app=crm" data-app-id="crm" data-standalone-host="true"></script>`,
  `<script type="module" src="/flowverse-ux-helper.js?app=crm" data-ux-app="crm"></script>`,
  `<script type="module" src="/crm/standalone-auth.js"></script>`
].join("\n    ");
if (!html.includes("/flowverse-guard.js?app=crm")) {
  html = html.replace("</head>", `    ${headInject}\n  </head>`);
}
fs.writeFileSync(path.join(OUT, "crm/index.html"), html, "utf-8");
fs.writeFileSync(path.join(OUT, "index.html"), html, "utf-8");

fs.writeFileSync(
  path.join(OUT, "_headers"),
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: SAMEORIGIN",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
    "/index.html",
    "  Cache-Control: no-cache, must-revalidate",
    "/crm/*",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-guard.js",
    "  Cache-Control: no-cache, must-revalidate",
    ""
  ].join("\n"),
  "utf-8"
);
fs.writeFileSync(path.join(OUT, "_redirects"), "/crm /crm/ 301\n", "utf-8");
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf-8");
fs.writeFileSync(
  path.join(OUT, "build-manifest.json"),
  JSON.stringify({ app: "CRMSFlow", version: "64.0.0", firebaseProject: "flowverse-erp", url: "https://crmsflow.pages.dev", builtAt: new Date().toISOString() }, null, 2) + "\n",
  "utf-8"
);
console.log("✔ Assembled standalone dist_crmsflow/ for https://crmsflow.pages.dev (Firebase project: flowverse-erp)");
