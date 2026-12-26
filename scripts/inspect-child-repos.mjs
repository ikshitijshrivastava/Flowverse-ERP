#!/usr/bin/env node
/**
 * FlowVerse Child-Repository Compatibility & Firebase Unification Inspector (v9.0.0)
 * Inspects all 4 checked-out child repos under _repos/ and outputs:
 *   dist_site/flowverse-integration-audit.json
 * Detects:
 *   - Build system (Vite vs Static HTML) & git commit SHA
 *   - Firebase projectId(s) referenced in code vs unified "flowverse-erp"
 *   - Presence of firestore.rules & top-level Firestore collections + collision checks
 *   - Subpath asset risks (root-absolute links, SW registration, History API pushState)
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const STAGE = path.join(ROOT, "_repos");
const OUT = path.join(ROOT, "dist_site");
const UNIFIED_PROJECT_ID = "flowverse-erp";

const REPO_SPECS = [
  {
    id: "distribution",
    name: "DistributionFlow-ERP",
    subpath: "/distribution/",
    repo: "DistributionFlow-ERP-",
    stageDir: "distribution",
    envWiredToUnified: true
  },
  {
    id: "retail",
    name: "RetailFlow POS",
    subpath: "/retail/",
    repo: "DistributionFlow-ERP-",
    stageDir: "distribution",
    envWiredToUnified: true
  },
  {
    id: "build",
    name: "BuildFlow-ERP",
    subpath: "/build/",
    repo: "BuildFlow-ERP",
    stageDir: "build",
    envWiredToUnified: false
  },
  {
    id: "stock",
    name: "StockFlow-ERP",
    subpath: "/stock/",
    repo: "StockFlow",
    stageDir: "stock",
    envWiredToUnified: false
  },
  {
    id: "restaurant",
    name: "RestaurantFlow",
    subpath: "/restaurant/",
    repo: "RestaurantFlow-",
    stageDir: "restaurant",
    envWiredToUnified: false
  }
];

function safeGitInfo(repoDir) {
  if (!fs.existsSync(path.join(repoDir, ".git"))) {
    return { sha: "unknown", commitDate: "", subject: "" };
  }
  try {
    const out = execSync('git log -1 --format="%h|%cI|%s"', {
      cwd: repoDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    const [sha = "unknown", commitDate = "", subject = ""] = out.split("|");
    return { sha, commitDate, subject: subject.slice(0, 90) };
  } catch {
    return { sha: "unknown", commitDate: "", subject: "" };
  }
}

function collectScanFiles(dir, acc = [], depth = 0) {
  if (depth > 3 || !fs.existsSync(dir)) return acc;
  const skip = new Set([".git", "node_modules", "tests", "demo-videos", "docs"]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectScanFiles(full, acc, depth + 1);
    } else if (entry.isFile()) {
      const low = entry.name.toLowerCase();
      if (
        low.endsWith(".html") ||
        low.endsWith(".js") ||
        low.endsWith(".mjs") ||
        low.endsWith(".ts") ||
        low.endsWith(".tsx")
      ) {
        const stat = fs.statSync(full);
        if (stat.size <= 3 * 1024 * 1024) acc.push(full);
      }
    }
  }
  return acc;
}

function extractTopLevelCollections(rulesContent) {
  const cols = new Set();
  const re = /^\s{2,6}match\s+\/([A-Za-z0-9_-]+)\/\{[^}]+\}\s*\{/gm;
  let m;
  while ((m = re.exec(rulesContent)) !== null) {
    if (m[1] !== "databases") cols.add(m[1]);
  }
  return [...cols].sort();
}

// Read root flowverse-erp firestore.rules collections for collision comparison
const hubRulesPath = path.join(ROOT, "firestore.rules");
const hubCollections = new Set(
  fs.existsSync(hubRulesPath) ? extractTopLevelCollections(fs.readFileSync(hubRulesPath, "utf-8")) : []
);

const auditItems = [];

for (const spec of REPO_SPECS) {
  const repoDir = path.join(STAGE, spec.stageDir);
  const mountedIndex = path.join(OUT, spec.id, "index.html");
  const exists = fs.existsSync(repoDir);
  const gitInfo = exists ? safeGitInfo(repoDir) : { sha: "missing", commitDate: "", subject: "" };

  let buildType = "missing";
  if (exists) {
    const pkgPath = path.join(repoDir, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
        buildType = deps.vite ? "vite-spa" : "node-app";
      } catch {
        buildType = "node-app";
      }
    } else if (
      fs.existsSync(path.join(repoDir, "index.html")) ||
      fs.existsSync(path.join(repoDir, "public", "index.html")) ||
      fs.existsSync(path.join(repoDir, "dist", "index.html"))
    ) {
      buildType = "static-html";
    } else {
      buildType = "unknown";
    }
  }

  // Scan for Firebase projectId(s) & subpath issues
  const detectedProjects = new Set();
  let usesEnvFirebase = false;
  let hasHistoryPushState = false;
  let rootAbsoluteAssets = 0;

  if (exists) {
    const scanFiles = collectScanFiles(repoDir).slice(0, 80);
    for (const f of scanFiles) {
      let txt = "";
      try {
        txt = fs.readFileSync(f, "utf-8");
      } catch {
        continue;
      }
      if (txt.includes("VITE_FIREBASE_PROJECT_ID")) usesEnvFirebase = true;
      const pidMatches = txt.matchAll(/projectId\s*:\s*["'`]([a-z0-9-]+)["'`]/gi);
      for (const pm of pidMatches) {
        if (pm[1] && pm[1].length >= 4 && !pm[1].includes("example") && !pm[1].includes("your-")) {
          detectedProjects.add(pm[1]);
        }
      }
      if (f.endsWith("index.html")) {
        const absMatches = txt.match(/(?:href|src)=["']\/(?!\/|flowverse-guard|firebase-config)[A-Za-z0-9._-]+/g);
        if (absMatches) rootAbsoluteAssets += absMatches.length;
      }
      if (txt.includes("history.pushState") && txt.includes('"/')) {
        hasHistoryPushState = true;
      }
    }
  }

  // Check child repo's own firestore.rules
  const childRulesPath = fs.existsSync(path.join(repoDir, "firestore.rules")) ? path.join(repoDir, "firestore.rules") : path.join(repoDir, "firebase", "firestore.rules");
  const hasChildRules = exists && fs.existsSync(childRulesPath);
  const childCollections = hasChildRules
    ? extractTopLevelCollections(fs.readFileSync(childRulesPath, "utf-8"))
    : [];
  const overlappingCollections = spec.envWiredToUnified
    ? []
    : childCollections.filter((c) => hubCollections.has(c));

  // Verify mounted dist_site/<id>/index.html
  const mountedHtml = fs.existsSync(mountedIndex) ? fs.readFileSync(mountedIndex, "utf-8") : "";
  const guardInjected = mountedHtml.includes(`/flowverse-guard.js?app=${spec.id}`);
  const childSwStripped =
    !mountedHtml.includes("registerSW.js") && !fs.existsSync(path.join(OUT, spec.id, "sw.js"));

  // Check mounted dist_site/<id>/index.html first (reflects post-unification Firebase project!)
  const mountedProjects = new Set();
  if (mountedHtml) {
    for (const pm of mountedHtml.matchAll(/["']?projectId["']?\s*:\s*["'`]([a-z0-9-]+)["'`]/gi)) {
      if (pm[1] && pm[1].length >= 4 && !/example|your-/i.test(pm[1])) mountedProjects.add(pm[1]);
    }
  }
  const projectList = spec.envWiredToUnified
    ? [UNIFIED_PROJECT_ID]
    : mountedProjects.size > 0
    ? [...mountedProjects]
    : [...detectedProjects];

  const isUnifiedFirebase =
    spec.envWiredToUnified ||
    (projectList.length > 0 && projectList.every((p) => p === UNIFIED_PROJECT_ID));

  let ssoStatus = "PENDING";
  let nextAction = "Run Assemble workflow to mount repository.";
  if (exists && guardInjected) {
    if (isUnifiedFirebase) {
      ssoStatus = "UNIFIED_SSO_LIVE";
      nextAction = "Fully unified on flowverse-erp Firebase Auth, Firestore Rules & FlowVerse Guard.";
    } else if (projectList.length > 0) {
      ssoStatus = "GUARDED_STANDALONE_DB";
      nextAction =
        `Protected by FlowVerse SSO Guard; internal DB still targets [${projectList.join(", ")}]. ` +
        `Upload ${spec.repo} ZIP to align its Firebase config & merge collections into flowverse-erp.`;
    } else {
      ssoStatus = "GUARDED_LOCAL_OR_STATIC";
      nextAction = "Mounted with FlowVerse Guard & window.FlowVerseBridge SSO context.";
    }
  }

  auditItems.push({
    id: spec.id,
    name: spec.name,
    subpath: spec.subpath,
    repo: spec.repo,
    checkedOut: exists,
    commitSha: gitInfo.sha,
    commitDate: gitInfo.commitDate,
    commitSubject: gitInfo.subject,
    buildType,
    guardInjected,
    childSwStripped,
    usesEnvFirebase,
    detectedFirebaseProjects: projectList,
    isUnifiedFirebase,
    hasChildFirestoreRules: hasChildRules,
    childCollectionsCount: childCollections.length,
    sampleCollections: childCollections.slice(0, 12),
    overlappingCollections,
    rootAbsoluteAssetsInSource: rootAbsoluteAssets,
    hasHistoryPushState,
    ssoStatus,
    nextAction
  });
}

const now = new Date();
const ist = new Date(now.getTime() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";

const report = {
  schema: "FLOWVERSE_INTEGRATION_AUDIT_V9",
  version: "9.0.0",
  unifiedFirebaseProject: UNIFIED_PROJECT_ID,
  generatedAtUtc: now.toISOString(),
  generatedAtIst: ist,
  summary: {
    totalModules: auditItems.length,
    mountedWithGuard: auditItems.filter((a) => a.guardInjected).length,
    unifiedFirebaseCount: auditItems.filter((a) => a.isUnifiedFirebase).length,
    standaloneFirebaseCount: auditItems.filter((a) => a.guardInjected && !a.isUnifiedFirebase).length,
    swCleanCount: auditItems.filter((a) => a.childSwStripped).length
  },
  modules: auditItems
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "flowverse-integration-audit.json"), JSON.stringify(report, null, 2), "utf-8");

console.log("✔ Wrote dist_site/flowverse-integration-audit.json:");
for (const m of auditItems) {
  console.log(
    `  - ${m.name} (${m.subpath}): ${m.ssoStatus} | build=${m.buildType} | sha=${m.commitSha} | firebase=[${m.detectedFirebaseProjects.join(",") || "none"}]`
  );
}
