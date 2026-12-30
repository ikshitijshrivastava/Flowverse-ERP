#!/usr/bin/env node
/**
 * Assembles standalone `dist_hrmsflow/` for Cloudflare Pages (`https://hrmsflow.pages.dev`).
 * Uses the EXACT same FlowVerse-ERP Firebase project (`flowverse-erp`), Auth & shared SSO assets.
 * Zero extra Firebase project, zero paid APIs, zero build-time credit card requirements.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "dist_hrmsflow");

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

// 1. Copy shared FlowVerse runtime & official FV brand assets at root `/`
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
  "favicon-hrms-v63.svg",
  "favicon-hrms-48.png",
  "favicon-hrms-32.png",
  "favicon-hrms.ico",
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

// 2. Copy HRMSFlow module at `/hrms/` AND mount a root redirect + guarded index at `/`
for (const f of ["index.html", "hrms.js", "hrms-engine.js", "hrms.css", "standalone-auth.js"]) {
  copyFile(`hrms/${f}`, `hrms/${f}`);
}

let html = fs.readFileSync(path.join(OUT, "hrms/index.html"), "utf-8");
const headInject = [
  `<script src="/flowverse-storage-scope.js?ns=hrms" data-ns="hrms"></script>`,
  `<script type="module" src="/flowverse-guard.js?app=hrms" data-app-id="hrms" data-standalone-host="true"></script>`,
  `<script type="module" src="/flowverse-ux-helper.js?app=hrms" data-ux-app="hrms"></script>`,
  `<script type="module" src="/hrms/standalone-auth.js"></script>`
].join("\n    ");
if (!html.includes("/flowverse-guard.js?app=hrms")) {
  html = html.replace("</head>", `    ${headInject}\n  </head>`);
}
fs.writeFileSync(path.join(OUT, "hrms/index.html"), html, "utf-8");
fs.writeFileSync(path.join(OUT, "index.html"), html, "utf-8");

// 3. Cloudflare Pages headers, redirects & robots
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
    "/hrms/*",
    "  Cache-Control: no-cache, must-revalidate",
    "/flowverse-guard.js",
    "  Cache-Control: no-cache, must-revalidate",
    ""
  ].join("\n"),
  "utf-8"
);
fs.writeFileSync(path.join(OUT, "_redirects"), "/hrms /hrms/ 301\n", "utf-8");
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf-8");
fs.writeFileSync(
  path.join(OUT, "build-manifest.json"),
  JSON.stringify({ app: "HRMSFlow", version: "64.0.0", firebaseProject: "flowverse-erp", url: "https://hrmsflow.pages.dev", builtAt: new Date().toISOString() }, null, 2) + "\n",
  "utf-8"
);
console.log("✔ Assembled standalone dist_hrmsflow/ for https://hrmsflow.pages.dev (Firebase project: flowverse-erp)");
