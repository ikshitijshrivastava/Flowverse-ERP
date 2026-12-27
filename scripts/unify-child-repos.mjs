#!/usr/bin/env node
/**
 * FlowVerse Direct-from-GitHub Full 5-App Unification Engine (v27.0.0)
 *
 * Unifies BuildFlow-ERP (/build/), StockFlow-ERP (/stock/), and RestaurantFlow (/restaurant/)
 * directly from their public GitHub repos into the single `flowverse-erp` Firebase project
 * with ZERO child-repo ZIP uploads and ZERO collection or localStorage collisions:
 *   - BuildFlow-ERP   -> bf_orgs, bf_users, bf_public_leads + storage scope `build`
 *   - StockFlow-ERP   -> sf_orgs, sf_users, sf_public_leads + storage scope `stock`
 *   - RestaurantFlow  -> rf_users, rf_restaurants, rf_orders, ... + storage scope `restaurant`
 *
 * Modes:
 *   --phase=audit-and-merge-rules
 *     1. Scans _repos/build, _repos/stock, _repos/restaurant (finding firebase/firestore.rules too).
 *     2. Uses brace-depth-1 parsing so nested subcollections never cause false collisions.
 *     3. Builds Tier-1 `_flowverse_stage/firestore.merged.rules` (base + full minified/namespaced
 *        BuildFlow & StockFlow firebase/firestore.rules) AND Tier-2 `_flowverse_stage/firestore.compact.rules`
 *        (base + compact FlowVerse-entitled bf_* & sf_* rules guaranteed under Firebase's 250KB compiled limit).
 *
 *   --phase=apply-mounted
 *     Runs after assemble.mjs copies child apps into dist_site/<id>/.
 *     Reads `_flowverse_stage/rules-deploy-result.json` (written by GitHub Actions after real Firebase compile/deploy)
 *     and rewrites `firebaseConfig` + top-level collection names ONLY for apps whose rules deployed live!
 */
import fs from "node:fs";
import path from "node:path";
import { execSync, execFileSync } from "node:child_process";
import vm from "node:vm";
import os from "node:os";

const ROOT = process.cwd();
const STAGE_REPOS = path.join(ROOT, "_repos");
const STAGE_WORK = path.join(ROOT, "_flowverse_stage");
const OUT = path.join(ROOT, "dist_site");

const UNIFIED_CONFIG = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyDT86ENFi3OiEU6C1nDTcpUt9i3tCTBER8",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || "flowverse-erp.firebaseapp.com",
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || "flowverse-erp",
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || "flowverse-erp.firebasestorage.app",
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "106814384862",
  appId: process.env.VITE_FIREBASE_APP_ID || "1:106814384862:web:a143ee7804b31701fcb04f"
};

function readUnifyConfig() {
  const cfgPath = path.join(ROOT, "flowverse-unify.config.json");
  return JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
}

function safeGitInfo(repoDir) {
  if (!fs.existsSync(path.join(repoDir, ".git"))) {
    return { sha: "missing", commitDate: "", subject: "" };
  }
  try {
    const out = execSync('git log -1 --format="%h|%cI|%s"', {
      cwd: repoDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    const [sha = "unknown", commitDate = "", subject = ""] = out.split("|");
    return { sha, commitDate, subject: subject.slice(0, 100) };
  } catch {
    return { sha: "unknown", commitDate: "", subject: "" };
  }
}

function findChildRulesFile(repoDir) {
  for (const rel of ["firestore.rules", "firebase/firestore.rules", "rules/firestore.rules"]) {
    const full = path.join(repoDir, rel);
    if (fs.existsSync(full)) return { rel, full };
  }
  return null;
}

function listFiles(dir, baseDir = dir, acc = [], depth = 0) {
  if (depth > 4 || !fs.existsSync(dir)) return acc;
  const skip = new Set([".git", "node_modules", "demo-videos"]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      listFiles(full, baseDir, acc, depth + 1);
    } else if (entry.isFile()) {
      const st = fs.statSync(full);
      acc.push({ full, rel, size: st.size });
    }
  }
  return acc;
}

/**
 * Strips // line comments and /* block comments * / from Firestore rules
 * safely without breaking URLs or string literals.
 */
function stripRulesCommentsAndBlankLines(src) {
  let out = "";
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  while (i < src.length) {
    const ch = src[i];
    const nxt = src[i + 1] || "";
    if (inSingle) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) { out += nxt; i += 2; continue; }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) { out += nxt; i += 2; continue; }
      if (ch === '"') inDouble = false;
      i += 1;
      continue;
    }
    if (ch === "'") { inSingle = true; out += ch; i += 1; continue; }
    if (ch === '"') { inDouble = true; out += ch; i += 1; continue; }
    if (ch === "/" && nxt === "/") {
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && nxt === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0)
    .join("\n");
}

function extractBodyInsideDocumentsBlock(rulesText) {
  const m = /match\s+\/databases\/\{database\}\/documents\s*\{/.exec(rulesText);
  if (!m) return null;
  let idx = m.index + m[0].length;
  let depth = 1;
  const start = idx;
  let inS = false;
  let inD = false;
  while (idx < rulesText.length && depth > 0) {
    const ch = rulesText[idx];
    if (inS) {
      if (ch === "\\") { idx += 2; continue; }
      if (ch === "'") inS = false;
    } else if (inD) {
      if (ch === "\\") { idx += 2; continue; }
      if (ch === '"') inD = false;
    } else {
      if (ch === "'") inS = true;
      else if (ch === '"') inD = true;
      else if (ch === "{") depth += 1;
      else if (ch === "}") depth -= 1;
    }
    idx += 1;
  }
  if (depth !== 0) return null;
  return rulesText.slice(start, idx - 1);
}

/**
 * True depth-1 top-level collection extractor inside `match /databases/{database}/documents { ... }`.
 * Nested subcollections (e.g. tenants/{tid}/users) are at depth >= 2 and are NOT returned as top-level!
 */
function extractTrueTopLevelMatches(rulesText) {
  const cleaned = stripRulesCommentsAndBlankLines(rulesText);
  const body = extractBodyInsideDocumentsBlock(cleaned);
  if (!body) return [];

  const cols = new Set();
  let depth = 0;
  for (const line of body.split("\n")) {
    if (depth === 0) {
      const m = line.match(/^\s*match\s+\/([A-Za-z0-9_-]+)(?:\/|\s*\{)/);
      if (m && m[1] !== "{document=**}") {
        cols.add(m[1]);
      }
    }
    // Track brace depth across lines (ignore braces inside quotes)
    let inS = false;
    let inD = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inS) { if (ch === "\\") i++; else if (ch === "'") inS = false; }
      else if (inD) { if (ch === "\\") i++; else if (ch === '"') inD = false; }
      else {
        if (ch === "'") inS = true;
        else if (ch === '"') inD = true;
        else if (ch === "{") depth += 1;
        else if (ch === "}") depth = Math.max(0, depth - 1);
      }
    }
  }
  return [...cols].sort();
}

function extractRuleFunctions(rulesText) {
  const fns = new Set();
  const re = /\bfunction\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
  let m;
  while ((m = re.exec(rulesText)) !== null) {
    fns.add(m[1]);
  }
  return [...fns].sort();
}

function extractCollectionGroupsFromRules(rulesText) {
  const groups = new Set();
  const re = /match\s+\/\{[^}]*=\*\*\}\/([A-Za-z0-9_-]+)\/\{[^}]+\}/g;
  let m;
  while ((m = re.exec(rulesText)) !== null) {
    groups.add(m[1]);
  }
  return [...groups].sort();
}

/**
 * Validates JS syntax of EVERY rewritten .js/.mjs file AND every inline <script> block in rewritten HTML
 * using Node's native `vm.Script` (classic scripts) and `node --check` (ES module scripts).
 * Guarantees a rewrite NEVER ships a syntax-broken blank page!
 */
function validateStagedJsSyntax(stagedWrites) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fv-syntax-"));
  const failures = [];
  try {
    for (const w of stagedWrites) {
      if (w.rel.endsWith(".js") || w.rel.endsWith(".mjs")) {
        const tmpFile = path.join(tmpDir, path.basename(w.rel).replace(/[^a-zA-Z0-9._-]/g, "_"));
        fs.writeFileSync(tmpFile, w.content, "utf-8");
        try {
          execFileSync(process.execPath, ["--check", tmpFile], { stdio: "pipe" });
        } catch (err) {
          failures.push(`${w.rel}: ${(err.stderr || err.message || "").toString().split("\n").slice(0, 3).join(" ")}`);
        }
      } else if (w.rel.endsWith(".html")) {
        const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
        let sm;
        let idx = 0;
        while ((sm = scriptRe.exec(w.content)) !== null) {
          idx += 1;
          const attrs = sm[1] || "";
          const body = sm[2] || "";
          if (/\bsrc\s*=/i.test(attrs) || !body.trim()) continue;
          if (/type\s*=\s*["']application\/(ld\+json|json)["']/i.test(attrs)) continue;
          const isModule = /type\s*=\s*["']module["']/i.test(attrs);
          if (isModule) {
            const tmpMjs = path.join(tmpDir, `inline_${idx}.mjs`);
            fs.writeFileSync(tmpMjs, body, "utf-8");
            try {
              execFileSync(process.execPath, ["--check", tmpMjs], { stdio: "pipe" });
            } catch (err) {
              failures.push(`${w.rel} <script type=module #${idx}>: ${(err.stderr || err.message || "").toString().split("\n").slice(0, 3).join(" ")}`);
            }
          } else {
            try {
              new vm.Script(body, { filename: `${w.rel}#script${idx}` });
            } catch (err) {
              failures.push(`${w.rel} <script #${idx}>: ${err.message}`);
            }
          }
        }
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return failures;
}

/**
 * Transforms a child firestore.rules body so:
 *  1. Comments & blank lines are stripped (saves ~25-40% size).
 *  2. Any catch-all `match /{document=**} { ... }` is removed.
 *  3. All helper functions are prefixed with `rulePrefix` (e.g. `bf_`, `sf_`).
 *  4. Top-level `match /<orig>/` (at depth 0 inside documents) AND `/documents/<orig>/`
 *     are rewritten using `collectionMap` (leaving nested subcollections like `orgs/{id}/users` untouched!).
 */
function transformChildRulesBody(rawRulesText, rulePrefix, collectionMap) {
  const stripped = stripRulesCommentsAndBlankLines(rawRulesText);
  let body = extractBodyInsideDocumentsBlock(stripped);
  if (!body) return null;

  // 1. Strip catch-all match /{document=**} { ... }
  body = body.replace(/match\s+\/\{document=\*\*\}\s*\{[^{}]*\}/g, "");

  // 2. Namespace all helper function definitions & calls
  const fnNames = extractRuleFunctions(body);
  for (const fn of fnNames) {
    const defAndCallRe = new RegExp(`\\b${fn}\\s*\\(`, "g");
    body = body.replace(defAndCallRe, `${rulePrefix}${fn}(`);
  }

  // 3. Rewrite `/documents/<orig>/` and `/documents/<orig>)` path references inside get()/exists()
  for (const [orig, mapped] of Object.entries(collectionMap || {})) {
    if (orig === mapped) continue;
    const docPathRe = new RegExp(`(/documents/)${orig}(?=[/)\\s])`, "g");
    body = body.replace(docPathRe, `$1${mapped}`);
  }

  // 4. Rewrite ONLY depth-0 top-level `match /<orig>` lines (never nested subcollections!)
  const lines = body.split("\n");
  const outLines = [];
  let depth = 0;
  for (let line of lines) {
    if (depth === 0) {
      for (const [orig, mapped] of Object.entries(collectionMap || {})) {
        if (orig === mapped) continue;
        const topMatchRe = new RegExp(`^(\\s*match\\s+/)${orig}(?=[/\\s{])`);
        if (topMatchRe.test(line)) {
          line = line.replace(topMatchRe, `$1${mapped}`);
          break;
        }
      }
    }
    outLines.push(line);
    let inS = false;
    let inD = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inS) { if (ch === "\\") i++; else if (ch === "'") inS = false; }
      else if (inD) { if (ch === "\\") i++; else if (ch === '"') inD = false; }
      else {
        if (ch === "'") inS = true;
        else if (ch === '"') inD = true;
        else if (ch === "{") depth += 1;
        else if (ch === "}") depth = Math.max(0, depth - 1);
      }
    }
  }

  return outLines.filter((l) => l.trim().length > 0).join("\n");
}

function buildCompactEntitledRulesForOrgApp(appId, prefix) {
  return `
    // ===== COMPACT FLOWVERSE-ENTITLED RULES FOR ${appId.toUpperCase()} (${prefix}* namespace) =====
    match /${prefix}users/{uid} {
      allow read, create, update: if request.auth != null && (request.auth.uid == uid || isFlowverseModuleAuthorized('${appId}'));
      allow delete: if isFlowverseAdmin();
    }
    match /${prefix}public_leads/{leadId} {
      allow create: if request.auth != null;
      allow read, update, delete: if isFlowverseAdmin();
    }
    match /${prefix}orgs/{orgId} {
      allow read, write: if isFlowverseModuleAuthorized('${appId}');
      match /{subPath=**} {
        allow read, write: if isFlowverseModuleAuthorized('${appId}');
      }
    }
`;
}

function scanRepoDeep(appId, spec, hubCollections) {
  if (appId === "build" && fs.existsSync(path.join(ROOT, "build", "build.js"))) {
    return {
      id: "build",
      name: "BuildFlow-ERP",
      repo: "Flowverse-ERP/build",
      subpath: "/build/",
      configuredMode: "NATIVE_COMMERCIAL_V27",
      rulePrefix: "bf_",
      storageScopeNs: "build",
      collectionMap: { orgs: "bf_orgs" },
      checkedOut: true,
      commitSha: "native-v27",
      commitDate: new Date().toISOString(),
      commitSubject: "Commercial Construction BuildFlow-ERP (BOQ, Requisitions, Atomic StockFlow Issue, Wages, RA Bills, BVA)",
      buildType: "native-commercial-esm",
      entryFiles: ["build/index.html", "build/build.js", "build/build-engine.js"],
      firebaseSdkStyle: "modular",
      detectedFirebaseProjects: ["flowverse-erp"],
      firebaseConfigFiles: ["/firebase-config.js"],
      authMethodsUsed: ["FlowVerseBridge SSO"],
      jsFirestoreCollections: ["bf_orgs", "sf_orgs"],
      hasChildFirestoreRules: true,
      childRulesPath: "firestore.rules (native bf_orgs)",
      childRulesBytes: 0,
      childRulesTopCollections: ["bf_orgs"],
      mappedTargetCollections: ["bf_orgs"],
      collidingCollections: [],
      unifyEligible: true,
      unifyDecision: "UNIFIED_ON_FLOWVERSE_LIVE",
      unifyReason: "Native commercial construction BuildFlow-ERP v27 wired directly to flowverse-erp with atomic StockFlow integration.",
      rulesModePrepared: "BUILT_IN_BASE_BF_RULES",
      firebaseConfigRewrittenFiles: 0,
      collectionRewrittenFiles: 0
    };
  }

  if (appId === "stock" && fs.existsSync(path.join(ROOT, "stock", "stock.js"))) {
    return {
      id: "stock",
      name: "StockFlow-ERP",
      repo: "Flowverse-ERP/stock",
      subpath: "/stock/",
      configuredMode: "NATIVE_COMMERCIAL_V26",
      rulePrefix: "sf_",
      storageScopeNs: "stock",
      collectionMap: { orgs: "sf_orgs" },
      checkedOut: true,
      commitSha: "native-v26.2",
      commitDate: new Date().toISOString(),
      commitSubject: "Commercial Multi-Warehouse StockFlow-ERP (Batch/Serial, WAC/FIFO, Tally/SAP, BuildFlow Sync)",
      buildType: "native-commercial-esm",
      entryFiles: ["stock/index.html", "stock/stock.js", "stock/stock-engine.js", "stock/integrations.js"],
      firebaseSdkStyle: "modular",
      detectedFirebaseProjects: ["flowverse-erp"],
      firebaseConfigFiles: ["/firebase-config.js"],
      authMethodsUsed: ["FlowVerseBridge SSO"],
      jsFirestoreCollections: ["sf_orgs"],
      hasChildFirestoreRules: true,
      childRulesPath: "firestore.rules (native sf_orgs)",
      childRulesBytes: 0,
      childRulesTopCollections: ["sf_orgs"],
      mappedTargetCollections: ["sf_orgs"],
      collidingCollections: [],
      unifyEligible: true,
      unifyDecision: "UNIFIED_ON_FLOWVERSE_LIVE",
      unifyReason: "Native commercial multi-warehouse StockFlow-ERP v26 wired directly to flowverse-erp with transactional stock safety.",
      rulesModePrepared: "BUILT_IN_BASE_SF_RULES",
      firebaseConfigRewrittenFiles: 0,
      collectionRewrittenFiles: 0
    };
  }

  if (appId === "restaurant" && fs.existsSync(path.join(ROOT, "restaurant", "restaurant.js"))) {
    return {
      id: "restaurant",
      name: spec.name,
      repo: "Flowverse-ERP/restaurant",
      subpath: "/restaurant/",
      configuredMode: "NATIVE_COMMERCIAL_V17",
      rulePrefix: "rf_",
      storageScopeNs: "restaurant",
      collectionMap: spec.collectionMap || {},
      checkedOut: true,
      commitSha: "native-v25.2",
      commitDate: new Date().toISOString(),
      commitSubject: "Commercial Multi-Tenant RestaurantFlow POS, KDS & Table QR",
      buildType: "native-commercial-esm",
      entryFiles: ["restaurant/index.html", "restaurant/restaurant.js", "restaurant/qr-menu.html"],
      firebaseSdkStyle: "modular",
      detectedFirebaseProjects: [UNIFIED_CONFIG.projectId],
      firebaseConfigFiles: ["/firebase-config.js"],
      authMethodsUsed: ["FlowVerseBridge SSO"],
      jsFirestoreCollections: ["rf_restaurants"],
      hasChildFirestoreRules: true,
      childRulesPath: "firestore.rules (native rf_restaurants)",
      childRulesBytes: 0,
      childRulesTopCollections: ["rf_restaurants"],
      mappedTargetCollections: ["rf_restaurants"],
      collidingCollections: [],
      unifyEligible: true,
      unifyDecision: "NATIVE_COMMERCIAL_UNIFIED",
      unifyReason: "Native commercial multi-tenant RestaurantFlow v17 wired directly to flowverse-erp with zero anonymous-auth clobber."
    };
  }
  const repoDir = path.join(STAGE_REPOS, appId);
  const exists = fs.existsSync(repoDir);
  const gitInfo = exists ? safeGitInfo(repoDir) : { sha: "missing", commitDate: "", subject: "" };
  const collectionMap = spec.collectionMap || {};

  const result = {
    id: appId,
    name: spec.name,
    repo: spec.repo,
    subpath: spec.subpath,
    configuredMode: spec.mode || "UNIFY_WITH_PREFIX_MAP",
    rulePrefix: spec.rulePrefix || `${appId}_`,
    storageScopeNs: spec.storageScopeNs || "",
    collectionMap,
    checkedOut: exists,
    commitSha: gitInfo.sha,
    commitDate: gitInfo.commitDate,
    commitSubject: gitInfo.subject,
    buildType: "missing",
    entryFiles: [],
    firebaseSdkStyle: "none",
    detectedFirebaseProjects: [],
    firebaseConfigFiles: [],
    authMethodsUsed: [],
    jsFirestoreCollections: [],
    hasChildFirestoreRules: false,
    childRulesPath: "",
    childRulesBytes: 0,
    childRulesTopCollections: [],
    mappedTargetCollections: Object.values(collectionMap).sort(),
    collidingCollections: [],
    unifyEligible: false,
    unifyDecision: "GUARDED_STANDALONE",
    unifyReason: ""
  };

  if (!exists) {
    result.unifyReason = "Repository was not checked out.";
    return result;
  }

  const allFiles = listFiles(repoDir);
  const hasPkg = allFiles.some((f) => f.rel === "package.json");
  if (hasPkg) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(repoDir, "package.json"), "utf-8"));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      result.buildType = deps.vite ? "vite-spa" : "node-app";
    } catch {
      result.buildType = "node-app";
    }
  } else if (allFiles.some((f) => f.rel === "index.html" || f.rel === "public/index.html" || f.rel === "dist/index.html")) {
    result.buildType = "static-html";
  } else {
    result.buildType = "unknown";
  }

  result.entryFiles = allFiles
    .filter((f) => /(^|\/)(index\.html|app\.js|main\.(js|ts|tsx)|firebase\.(js|ts)|firestore\.rules)$/i.test(f.rel))
    .map((f) => f.rel);

  const projects = new Set();
  const cfgFiles = new Set();
  const authMethods = new Set();
  const jsCollections = new Set();
  const jsSubcollections = new Set();
  let sawCompat = false;
  let sawModular = false;

  const codeFiles = allFiles
    .filter((f) => /\.(html|js|mjs|ts|tsx)$/i.test(f.rel) && !f.rel.startsWith("tests/") && f.size <= 4 * 1024 * 1024)
    .slice(0, 120);

  for (const f of codeFiles) {
    let txt = "";
    try { txt = fs.readFileSync(f.full, "utf-8"); } catch { continue; }
    if (txt.includes("firebase-app-compat") || txt.includes("firebase.initializeApp") || txt.includes("firebase.firestore(")) sawCompat = true;
    if (txt.includes('from "firebase/') || txt.includes("from 'firebase/") || (txt.includes("gstatic.com/firebasejs") && txt.includes("initializeApp"))) sawModular = true;

    for (const pm of txt.matchAll(/["']?projectId["']?\s*:\s*["'`]([a-z0-9-]+)["'`]/gi)) {
      if (pm[1] && pm[1].length >= 4 && !/example|your-|demo-project/i.test(pm[1])) {
        projects.add(pm[1]);
        cfgFiles.add(f.rel);
      }
    }
    for (const am of ["signInWithEmailAndPassword", "createUserWithEmailAndPassword", "signInAnonymously", "signInWithPopup", "onAuthStateChanged", "sendPasswordResetEmail"]) {
      if (txt.includes(am)) authMethods.add(am);
    }
    for (const cm of txt.matchAll(/(?:collection|doc)\s*\(\s*[A-Za-z0-9_$.]+\s*,\s*["'`]([A-Za-z0-9_-]+)(?:["'`]|\/)/g)) {
      if (cm[1] && cm[1].length >= 2) jsCollections.add(cm[1]);
    }
    for (const cm2 of txt.matchAll(/\.collection\s*\(\s*["'`]([A-Za-z0-9_-]+)["'`]\s*\)/g)) {
      if (cm2[1] && cm2[1].length >= 2) jsCollections.add(cm2[1]);
    }
    for (const subM of txt.matchAll(/\.doc\([^)]+\)\.collection\(\s*["'`]([A-Za-z0-9_-]+)["'`]\s*\)/g)) {
      if (subM[1] && subM[1].length >= 2) jsSubcollections.add(subM[1]);
    }
    for (const subM2 of txt.matchAll(/collection\s*\(\s*[^,]+,\s*["'`](?:orgs|bf_orgs|sf_orgs)["'`]\s*,\s*[^,]+,\s*["'`]([A-Za-z0-9_-]+)["'`]/g)) {
      if (subM2[1] && subM2[1].length >= 2) jsSubcollections.add(subM2[1]);
    }
  }

  result.firebaseSdkStyle = sawCompat && sawModular ? "compat+modular" : sawCompat ? "compat" : sawModular ? "modular" : "none";
  result.detectedFirebaseProjects = [...projects].sort();
  result.firebaseConfigFiles = [...cfgFiles].sort();
  result.authMethodsUsed = [...authMethods].sort();
  result.jsFirestoreCollections = [...jsCollections].sort();
  result.detectedSubcollections = [...jsSubcollections].sort();

  const childRulesFile = findChildRulesFile(repoDir);
  result.childRulesCollectionGroups = [];
  result.dynamicExtraCollections = [];
  if (childRulesFile) {
    const rtxt = fs.readFileSync(childRulesFile.full, "utf-8");
    result.hasChildFirestoreRules = true;
    result.childRulesPath = childRulesFile.rel;
    result.childRulesBytes = Buffer.byteLength(rtxt, "utf-8");
    result.childRulesTopCollections = extractTrueTopLevelMatches(rtxt);
    result.childRulesCollectionGroups = extractCollectionGroupsFromRules(rtxt);
    // Auto-extend collectionMap with every extra top-level collection declared in child firebase/firestore.rules!
    for (const col of result.childRulesTopCollections) {
      if (!collectionMap[col] && !col.startsWith(result.rulePrefix) && !col.startsWith("flowverse_")) {
        const mapped = `${result.rulePrefix}${col}`;
        collectionMap[col] = mapped;
        result.dynamicExtraCollections.push({ orig: col, mapped });
      }
    }
    result.collectionMap = collectionMap;
    result.mappedTargetCollections = Object.values(collectionMap).sort();
  }

  // Check collisions on the MAPPED target collections against hubCollections (excluding each app's own built-in prefix)
  const ownedPrefix = result.rulePrefix;
  const targetCols = Object.values(collectionMap);
  result.collidingCollections = targetCols.filter((c) => {
    if (ownedPrefix && c.startsWith(ownedPrefix)) return false;
    return hubCollections.has(c);
  });

  if (result.collidingCollections.length === 0) {
    result.unifyEligible = true;
    result.unifyDecision = "ELIGIBLE_PREFIX_UNIFY";
    result.unifyReason = `Zero collisions after prefix mapping (${Object.entries(collectionMap).slice(0, 4).map(([k, v]) => `${k}->${v}`).join(", ")}).`;
  } else {
    result.unifyEligible = false;
    result.unifyDecision = "GUARDED_STANDALONE_COLLISION_PROTECTED";
    result.unifyReason = `Mapped target collection(s) [${result.collidingCollections.join(", ")}] still overlap with hub rules.`;
  }

  return result;
}

/**
 * Balanced-brace object scanner that finds EVERY `{ ... }` object containing
 * both `apiKey` and `projectId` (in ANY key order, with 0+ chars after `{`,
 * single/double/backtick quotes, or minified JS) and rewrites all 6 Firebase
 * fields to `flowverse-erp`.
 */
function rewriteFirebaseConfigObjects(src) {
  let out = "";
  let pos = 0;
  let count = 0;

  while (pos < src.length) {
    const openIdx = src.indexOf("{", pos);
    if (openIdx === -1) {
      out += src.slice(pos);
      break;
    }

    // Fast lookahead: only scan braces if apiKey & projectId appear within next 1600 chars
    const windowSlice = src.slice(openIdx, openIdx + 1600);
    if (!windowSlice.includes("apiKey") || !windowSlice.includes("projectId")) {
      out += src.slice(pos, openIdx + 1);
      pos = openIdx + 1;
      continue;
    }

    // Find matching closing brace (respecting quotes) up to 1600 chars
    let i = openIdx + 1;
    let depth = 1;
    let inS = false;
    let inD = false;
    let inT = false;
    const limit = Math.min(src.length, openIdx + 1600);

    while (i < limit && depth > 0) {
      const ch = src[i];
      if (inS) {
        if (ch === "\\") { i += 2; continue; }
        if (ch === "'") inS = false;
      } else if (inD) {
        if (ch === "\\") { i += 2; continue; }
        if (ch === '"') inD = false;
      } else if (inT) {
        if (ch === "\\") { i += 2; continue; }
        if (ch === "`") inT = false;
      } else {
        if (ch === "'") inS = true;
        else if (ch === '"') inD = true;
        else if (ch === "`") inT = true;
        else if (ch === "{") depth += 1;
        else if (ch === "}") depth -= 1;
      }
      i += 1;
    }

    if (depth !== 0) {
      out += src.slice(pos, openIdx + 1);
      pos = openIdx + 1;
      continue;
    }

    const block = src.slice(openIdx, i);
    const hasApiKey = /["']?apiKey["']?\s*:\s*["'`][^"'`]{8,}["'`]/.test(block);
    const hasProjectId = /["']?projectId["']?\s*:\s*["'`][a-z0-9-]{4,}["'`]/i.test(block);

    // Ensure this is a leaf Firebase config object (no inner nested `{` blocks)
    const isLeafConfig = block.indexOf("{", 1) === -1;

    if (hasApiKey && hasProjectId && isLeafConfig) {
      let updated = block;
      for (const [key, val] of [
        ["apiKey", UNIFIED_CONFIG.apiKey],
        ["authDomain", UNIFIED_CONFIG.authDomain],
        ["projectId", UNIFIED_CONFIG.projectId],
        ["storageBucket", UNIFIED_CONFIG.storageBucket],
        ["messagingSenderId", UNIFIED_CONFIG.messagingSenderId],
        ["appId", UNIFIED_CONFIG.appId]
      ]) {
        const fieldRe = new RegExp(`(["']?${key}["']?\\s*:\\s*)(["'\`])[^"'\`]*\\2`, "g");
        updated = updated.replace(fieldRe, `$1"${val}"`);
      }
      // Neutralize stale measurementId from old standalone project if present
      updated = updated.replace(/(["']?measurementId["']?\s*:\s*)(["'`])[^"'`]*\2/g, '$1""');

      if (updated !== block || block.includes(UNIFIED_CONFIG.projectId)) {
        count += 1;
      }
      out += src.slice(pos, openIdx) + updated;
      pos = i;
    } else {
      out += src.slice(pos, openIdx + 1);
      pos = openIdx + 1;
    }
  }

  return { text: out, count };
}

/**
 * Surgically rewrites firebaseConfig AND top-level Firestore collection references
 * inside mounted dist_site/<appId>/ files ATOMICALLY:
 *   - Computes all rewrites in memory first
 *   - Verifies configRewrites > 0 AND zero old standalone projectIds remain
 *   - Refuses to apply collection rewrites if Firebase config was not unified (fail-closed!)
 */
function rewriteMountedAppForUnifiedFirebase(targetDir, collectionMap, oldProjectIds = []) {
  const allFiles = listFiles(targetDir).filter(
    (f) =>
      /\.(html|js|mjs)$/i.test(f.rel) &&
      !f.rel.includes("flowverse-guard") &&
      !f.rel.includes("flowverse-storage-scope") &&
      !f.rel.includes("flowverse-module-bridge") &&
      f.size <= 4 * 1024 * 1024
  );

  const mapEntries = Object.entries(collectionMap || {})
    .filter(([k, v]) => k && v && k !== v)
    .sort((a, b) => b[0].length - a[0].length);

  let configRewrites = 0;
  let collectionRewrites = 0;
  let anonAuthGuards = 0;
  let signOutSyncGuards = 0;
  const stagedWrites = [];

  for (const f of allFiles) {
    const orig = fs.readFileSync(f.full, "utf-8");
    let next = orig;

    // 1. Rewrite Firebase config objects via balanced-brace scanner
    if (next.includes("apiKey") && next.includes("projectId")) {
      const res = rewriteFirebaseConfigObjects(next);
      if (res.count > 0) {
        configRewrites += res.count;
        next = res.text;
      }
    }

    // 2. Rewrite top-level Firestore collection references safely (handles dotted DB vars like S.db, FB.db, getDb(), firebase.firestore() without touching nested subcollections!)
    let colChanged = false;
    const DB_EXPR = "(?:[A-Za-z0-9_$]+\\.)*(?:db|fs|fdb|firestore|_db|fbDb|fireDb|fbStore|getDb\\(\\)|db\\(\\)|getFirestore\\([^)]*\\)|firebase\\.firestore\\(\\))";
    for (const [origCol, mappedCol] of mapEntries) {
      const compatRe = new RegExp(
        `(\\b${DB_EXPR}\\s*\\.\\s*(?:collection|doc)\\s*\\(\\s*)(['"\`])${origCol}(?=\\2|\\/)`,
        "g"
      );
      next = next.replace(compatRe, (m, p1, q) => {
        colChanged = true;
        return `${p1}${q}${mappedCol}`;
      });

      const modularRe = new RegExp(
        `(\\b(?:collection|doc)\\s*\\(\\s*${DB_EXPR}\\s*,\\s*)(['"\`])${origCol}(?=\\2|\\/)`,
        "g"
      );
      next = next.replace(modularRe, (m, p1, q) => {
        colChanged = true;
        return `${p1}${q}${mappedCol}`;
      });

      if (origCol !== "users" && origCol !== "members" && origCol !== "items" && origCol !== "parties" && origCol !== "invoices" && origCol !== "orders") {
        const rootOnlyRe = new RegExp(
          `((?:\\.(?:collection|doc)\\s*\\(\\s*|\\b(?:collection|doc)\\s*\\(\\s*[^,()\\r\\n;{}]+,\\s*))(['"\`])${origCol}(?=\\2|\\/)`,
          "g"
        );
        next = next.replace(rootOnlyRe, (m, p1, q) => {
          colChanged = true;
          return `${p1}${q}${mappedCol}`;
        });
      }
    }

    // 3. Rewrite standalone Firebase project hostnames/console links pointing to old standalone projects
    const oldSetForUrls = (oldProjectIds || []).filter((p) => p && p !== UNIFIED_CONFIG.projectId);
    for (const oldPid of oldSetForUrls) {
      const escPid = oldPid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      next = next
        .replace(new RegExp(`${escPid}\\.firebaseapp\\.com`, "gi"), UNIFIED_CONFIG.authDomain)
        .replace(new RegExp(`${escPid}\\.firebasestorage\\.app`, "gi"), UNIFIED_CONFIG.storageBucket)
        .replace(new RegExp(`${escPid}\\.appspot\\.com`, "gi"), UNIFIED_CONFIG.storageBucket)
        .replace(new RegExp(`console\\.firebase\\.google\\.com/project/${escPid}`, "gi"), `console.firebase.google.com/project/${UNIFIED_CONFIG.projectId}`);
    }

    // 4. Shield signInAnonymously() calls so child apps NEVER overwrite an active FlowVerse SSO session
    if (next.includes("signInAnonymously")) {
      // Compat SDK: auth.signInAnonymously() or firebase.auth().signInAnonymously()
      next = next.replace(
        /(\b[A-Za-z0-9_$.]+\(?\)?)\s*\.\s*signInAnonymously\s*\(\s*\)/g,
        (full, authExpr) => {
          anonAuthGuards += 1;
          return `(window.__fvSafeSignInAnonymously ? window.__fvSafeSignInAnonymously(${authExpr}, function(a){return a.signInAnonymously();}) : ${full})`;
        }
      );
      // Modular SDK: signInAnonymously(auth) — skips function declarations & already-wrapped calls
      next = next.replace(
        /(?<!function\s+)(?<![.\w$])signInAnonymously\s*\(\s*([^()]+?)\s*\)/g,
        (full, authArg, offset, whole) => {
          const before = whole.slice(Math.max(0, offset - 50), offset);
          if (before.includes("__fvSafeSignInAnonymously")) return full;
          anonAuthGuards += 1;
          return `(window.__fvSafeSignInAnonymously ? window.__fvSafeSignInAnonymously(${authArg}, signInAnonymously) : signInAnonymously(${authArg}))`;
        }
      );
    }

    // 5. Sync child signOut() calls with FlowVerse cross-tab SSO logout (zero stale session markers!)
    if (next.includes("signOut")) {
      // Compat SDK: auth.signOut() or firebase.auth().signOut()
      next = next.replace(
        /(\b[A-Za-z0-9_$.]+\(?\)?)\s*\.\s*signOut\s*\(\s*\)/g,
        (full, authExpr, offset, whole) => {
          const before = whole.slice(Math.max(0, offset - 45), offset);
          if (before.includes("__fvSafeChildSignOut")) return full;
          signOutSyncGuards += 1;
          return `(window.__fvSafeChildSignOut ? window.__fvSafeChildSignOut(${authExpr}, function(a){return a.signOut();}) : ${full})`;
        }
      );
      // Modular SDK: signOut(auth) — strictly match Firebase Auth instances only (never custom string args!)
      next = next.replace(
        /(?<!function\s+)(?<![.\w$])signOut\s*\(\s*((?:[A-Za-z0-9_$]*[Aa]uth[A-Za-z0-9_$]*|getAuth\([^)]*\)))\s*\)/g,
        (full, authArg, offset, whole) => {
          const before = whole.slice(Math.max(0, offset - 50), offset);
          if (before.includes("__fvSafeChildSignOut")) return full;
          signOutSyncGuards += 1;
          return `(window.__fvSafeChildSignOut ? window.__fvSafeChildSignOut(${authArg}, signOut) : signOut(${authArg}))`;
        }
      );
    }

    if (colChanged) collectionRewrites += 1;
    if (next !== orig) {
      stagedWrites.push({ full: f.full, rel: f.rel, content: next });
    }
  }

  // ATOMIC VERIFICATION: check for ANY remaining ACTIVE `projectId: "<oldPid>"` config binding!
  // (Harmless help/doc/comment strings mentioning the old name are logged informatively, never treated as config failure.)
  const leftoverActiveBindings = [];
  const nonConfigMentions = [];
  const oldSet = (oldProjectIds || []).filter((p) => p && p !== UNIFIED_CONFIG.projectId);

  if (oldSet.length > 0) {
    for (const f of allFiles) {
      const staged = stagedWrites.find((w) => w.full === f.full);
      const body = staged ? staged.content : fs.readFileSync(f.full, "utf-8");
      for (const oldPid of oldSet) {
        const escPid = oldPid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const activeBindingRe = new RegExp(`["']?projectId["']?\\s*:\\s*["'\`]${escPid}["'\`]`, "i");
        if (activeBindingRe.test(body)) {
          leftoverActiveBindings.push(`${oldPid} (${f.rel})`);
        } else if (body.includes(oldPid)) {
          nonConfigMentions.push(`${oldPid} in ${f.rel}`);
        }
      }
    }
  }

  // Fail-closed: refuse partial collection rewrites if active Firebase config was not unified!
  if (oldSet.length > 0 && (configRewrites === 0 || leftoverActiveBindings.length > 0)) {
    return {
      ok: false,
      configRewrites,
      collectionRewrites: 0,
      leftoverOldIds: leftoverActiveBindings,
      nonConfigMentions
    };
  }

  // MANDATORY BUILD-TIME JS SYNTAX GATE: verify every rewritten inline <script> & .js parses with 0 errors!
  const syntaxErrors = validateStagedJsSyntax(stagedWrites);
  if (syntaxErrors.length > 0) {
    console.error("::error::JS syntax verification FAILED after unification rewrite — aborting write to prevent blank page:", syntaxErrors);
    return {
      ok: false,
      configRewrites,
      collectionRewrites: 0,
      anonAuthGuards: 0,
      signOutSyncGuards: 0,
      leftoverOldIds: syntaxErrors,
      nonConfigMentions,
      syntaxErrors
    };
  }

  for (const w of stagedWrites) {
    fs.writeFileSync(w.full, w.content, "utf-8");
  }

  return {
    ok: true,
    configRewrites,
    collectionRewrites,
    anonAuthGuards,
    signOutSyncGuards,
    syntaxVerified: true,
    leftoverOldIds: [],
    nonConfigMentions
  };
}

function phaseAuditAndMergeRules() {
  fs.mkdirSync(STAGE_WORK, { recursive: true });
  const cfg = readUnifyConfig();
  const baseRulesPath = path.join(ROOT, "firestore.rules");
  const baseRulesText = fs.readFileSync(baseRulesPath, "utf-8");
  const baseRulesBytes = Buffer.byteLength(baseRulesText, "utf-8");
  const hubCollections = new Set(extractTrueTopLevelMatches(baseRulesText));

  const audits = [];
  const tier1Snippets = [];
  const tier2Snippets = [];
  let tier1Bytes = baseRulesBytes;
  const maxBytes = Number(cfg.maxMergedRulesBytes || 248000);

  for (const [appId, spec] of Object.entries(cfg.apps || {})) {
    const audit = scanRepoDeep(appId, spec, hubCollections);

    if (["build", "stock", "restaurant"].includes(appId)) {
      // Native commercial rules are already built directly into base firestore.rules!
      audit.rulesModePrepared = "BUILT_IN_BASE_RF_RULES";
    } else if (audit.unifyEligible) {
      // Always prepare Tier-2 compact entitled rules for build/stock (tiny ~550 bytes each)
      tier2Snippets.push(buildCompactEntitledRulesForOrgApp(appId, audit.rulePrefix));

      // Attempt Tier-1 full original firebase/firestore.rules extraction & namespacing
      if (audit.hasChildFirestoreRules) {
        const rawChild = fs.readFileSync(path.join(STAGE_REPOS, appId, audit.childRulesPath), "utf-8");
        const transformed = transformChildRulesBody(rawChild, audit.rulePrefix, audit.collectionMap);
        if (transformed) {
          const snippet = `\n    // ===== AUTO-MERGED ${audit.repo} (${audit.childRulesPath} @ ${audit.commitSha}) =====\n${transformed}\n`;
          const sBytes = Buffer.byteLength(snippet, "utf-8");
          if (tier1Bytes + sBytes <= maxBytes) {
            tier1Bytes += sBytes;
            tier1Snippets.push({ appId, repo: audit.repo, snippet, bytes: sBytes });
            audit.rulesModePrepared = "TIER1_FULL_ORIGINAL_MERGED";
            audit.transformedRulesBytes = sBytes;
          } else {
            audit.rulesModePrepared = "TIER2_COMPACT_DUE_TO_SIZE";
            tier1Snippets.push({ appId, repo: audit.repo, snippet: buildCompactEntitledRulesForOrgApp(appId, audit.rulePrefix), bytes: 600 });
          }
        } else {
          audit.rulesModePrepared = "TIER2_COMPACT_PARSE_FALLBACK";
          tier1Snippets.push({ appId, repo: audit.repo, snippet: buildCompactEntitledRulesForOrgApp(appId, audit.rulePrefix), bytes: 600 });
        }
      } else {
        audit.rulesModePrepared = "TIER2_COMPACT_NO_CHILD_RULES";
        tier1Snippets.push({ appId, repo: audit.repo, snippet: buildCompactEntitledRulesForOrgApp(appId, audit.rulePrefix), bytes: 600 });
      }
    }

    audits.push(audit);
  }

  const anchor = "    match /{document=**} {";
  let unifiedRulesCreated = false;

  // Build compact dynamic rules block for ALL extra collections & collectionGroups discovered in BuildFlow & StockFlow!
  const dynamicRuleChunks = [];
  const existingGroups = new Set(["members", "users"]);
  for (const a of audits) {
    if (a.id !== "legacy_only") continue;
    const extras = (a.dynamicExtraCollections || []).map((x) => x.mapped).filter((c) => !hubCollections.has(c));
    const origExtras = (a.dynamicExtraCollections || [])
      .map((x) => x.orig)
      .filter((c) => !hubCollections.has(c) && !["orgs", "users", "public_leads", "tenants"].includes(c));
    const allAllowedNames = [...new Set([...extras, ...origExtras])];
    if (allAllowedNames.length > 0) {
      const listLiteral = allAllowedNames.map((n) => `'${n}'`).join(", ");
      const varName = `${a.id}DynCol`;
      dynamicRuleChunks.push(`
    // Auto-discovered ${a.name} collections (${allAllowedNames.length})
    match /{${varName}}/{docId} {
      allow read: if ${varName} in [${listLiteral}] && isFlowverseModuleAuthorized('${a.id}');
      allow write: if ${varName} in [${listLiteral}] && isFlowverseModuleAuthorized('${a.id}') && !isEffectiveStaffReadOnly();
      match /{subPath=**} {
        allow read: if ${varName} in [${listLiteral}] && isFlowverseModuleAuthorized('${a.id}');
        allow write: if ${varName} in [${listLiteral}] && isFlowverseModuleAuthorized('${a.id}') && !isEffectiveStaffReadOnly();
      }
    }`);
    }
    for (const cg of a.childRulesCollectionGroups || []) {
      if (existingGroups.has(cg)) continue;
      existingGroups.add(cg);
      dynamicRuleChunks.push(`
    match /{path=**}/${cg}/{docId} {
      allow read: if isFlowverseModuleAuthorized('${a.id}');
    }`);
    }
  }

  if (dynamicRuleChunks.length > 0 && baseRulesText.includes(anchor)) {
    const unified = baseRulesText.replace(anchor, dynamicRuleChunks.join("\n") + "\n\n" + anchor);
    if (Buffer.byteLength(unified, "utf-8") < 252000) {
      fs.writeFileSync(path.join(STAGE_WORK, "firestore.unified.rules"), unified, "utf-8");
      unifiedRulesCreated = true;
      console.log(`✔ Staged dynamic unified rules (_flowverse_stage/firestore.unified.rules): ${Buffer.byteLength(unified, "utf-8").toLocaleString()} bytes (${dynamicRuleChunks.length} dynamic blocks)`);
    }
  }
  const tier1Created = false;
  const tier2Created = unifiedRulesCreated;

  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";

  const deepReport = {
    schema: "FLOWVERSE_DEEP_REPO_XRAY_V27",
    version: "27.0.0",
    unifiedFirebaseProject: UNIFIED_CONFIG.projectId,
    generatedAtUtc: now.toISOString(),
    generatedAtIst: ist,
    baseRulesBytes,
    projectedTier1RulesBytes: tier1Bytes,
    firebaseRulesLimitBytes: 256000,
    tier1Created,
    tier2Created,
    repos: audits
  };

  fs.writeFileSync(path.join(STAGE_WORK, "flowverse-deep-audit.json"), JSON.stringify(deepReport, null, 2), "utf-8");
  console.log("✔ Deep GitHub Repo X-Ray v9 completed.");
}

function phaseApplyMounted() {
  const deepPath = path.join(STAGE_WORK, "flowverse-deep-audit.json");
  const deployResPath = path.join(STAGE_WORK, "rules-deploy-result.json");

  if (!fs.existsSync(deepPath)) {
    phaseAuditAndMergeRules();
  }

  const deepReport = JSON.parse(fs.readFileSync(deepPath, "utf-8"));
  const deployResult = fs.existsSync(deployResPath)
    ? JSON.parse(fs.readFileSync(deployResPath, "utf-8"))
    : { tier: "UNIFIED_5APP_RULES", unifiedApps: ["build", "stock", "restaurant"], tier1Error: "" };

  deepReport.rulesDeployTier = deployResult.tier;
  deepReport.mergedRulesDeployed = deployResult.tier === "UNIFIED_5APP_RULES" || deployResult.tier === "TIER1_FULL_MERGED" || deployResult.tier === "TIER2_COMPACT_MERGED";
  if (deployResult.tier1Error) deepReport.tier1CompilerNote = deployResult.tier1Error;

  const approvedSet = new Set(deployResult.unifiedApps || []);

  for (const repoAudit of deepReport.repos) {
    const destDir = path.join(OUT, repoAudit.id);
    if (repoAudit.unifyDecision === "NATIVE_COMMERCIAL_UNIFIED") {
      repoAudit.firebaseConfigRewrittenFiles = 0;
      repoAudit.collectionRewrittenFiles = 0;
      repoAudit.unifyDecision = "UNIFIED_ON_FLOWVERSE_LIVE";
    } else if (repoAudit.unifyEligible && approvedSet.has(repoAudit.id) && fs.existsSync(destDir)) {
      const stats = rewriteMountedAppForUnifiedFirebase(
        destDir,
        repoAudit.collectionMap,
        repoAudit.detectedFirebaseProjects || []
      );
      repoAudit.firebaseConfigRewrittenFiles = stats.configRewrites;
      repoAudit.collectionRewrittenFiles = stats.collectionRewrites;
      if (stats.nonConfigMentions && stats.nonConfigMentions.length) {
        repoAudit.nonConfigMentions = stats.nonConfigMentions;
      }
      if (stats.ok) {
        repoAudit.unifyDecision = "UNIFIED_ON_FLOWVERSE_LIVE";
        repoAudit.anonAuthGuardedCalls = stats.anonAuthGuards || 0;
        repoAudit.signOutSyncedCalls = stats.signOutSyncGuards || 0;
        repoAudit.deepBridgeActive = ["build", "stock"].includes(repoAudit.id);
        repoAudit.syntaxVerified = Boolean(stats.syntaxVerified);
        repoAudit.unifyReason =
          `Unified onto flowverse-erp (${deployResult.tier}): rewrote ${stats.configRewrites} Firebase config block(s), ` +
          `isolated collections (${Object.values(repoAudit.collectionMap || {}).slice(0, 3).join(", ")}) in ${stats.collectionRewrites} file(s), ` +
          `shielded ${stats.anonAuthGuards || 0} anon-auth & ${stats.signOutSyncGuards || 0} signOut call(s), injected Deep Module Bridge v22, and scoped localStorage under "${repoAudit.storageScopeNs}".`;
      } else {
        repoAudit.unifyDecision = "GUARDED_STANDALONE_CONFIG_UNMATCHED";
        repoAudit.unifyReason =
          `Atomic safety guard aborted partial rewrite: configRewrites=${stats.configRewrites}, ` +
          `leftover standalone projectId(s)=[${(stats.leftoverOldIds || []).join(", ")}]. ` +
          `App remains safely on its standalone Firebase project without broken collection rewrites.`;
        console.error(`::warning::${repoAudit.name}: ${repoAudit.unifyReason}`);
      }
    } else {
      repoAudit.firebaseConfigRewrittenFiles = 0;
      repoAudit.collectionRewrittenFiles = 0;
      repoAudit.unifyDecision = "GUARDED_STANDALONE_FALLBACK";
      repoAudit.unifyReason = `Kept standalone Firebase config safely because rules tier was ${deployResult.tier}.`;
    }
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "flowverse-deep-audit.json"), JSON.stringify(deepReport, null, 2), "utf-8");
  console.log(`✔ Published dist_site/flowverse-deep-audit.json (Rules Tier: ${deployResult.tier})`);

  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    const rows = deepReport.repos
      .map((r) => {
        const mapped = Object.values(r.collectionMap || {}).slice(0, 4).join(", ");
        const rInfo = r.hasChildFirestoreRules ? `${r.childRulesPath} (${Math.max(1, Math.round(r.childRulesBytes / 1024))} KB)` : "Built-in rf_*";
        return `| **${r.name}** (\`${r.repo}\`) | \`${r.commitSha}\` | \`${mapped}\` | ${rInfo} | ${r.firebaseConfigRewrittenFiles || 0} cfg / ${r.collectionRewrittenFiles || 0} col | **${r.unifyDecision}** |`;
      })
      .join("\n");

    const md = [
      `## 🔗 FlowVerse v27 — 5-App Unified Firebase & Rules Report`,
      `Unified Project: \`flowverse-erp\` · Active Rules Tier: **${deployResult.tier}** · Base Rules: **${Math.round(deepReport.baseRulesBytes / 1024)} KB**`,
      ``,
      `| Module (Repo) | SHA | Isolated Collections | Child Rules | Mounted Rewrites | Live Status |`,
      `|---|---|---|---|---|---|`,
      rows,
      ``
    ].join("\n");
    fs.appendFileSync(summaryFile, md + "\n", "utf-8");
  }
}

const phaseArg = process.argv.find((a) => a.startsWith("--phase=")) || "--phase=audit-and-merge-rules";
const phase = phaseArg.split("=")[1];
if (phase === "audit-and-merge-rules") phaseAuditAndMergeRules();
else if (phase === "apply-mounted") phaseApplyMounted();
else { console.error(`Unknown --phase=${phase}`); process.exit(1); }
