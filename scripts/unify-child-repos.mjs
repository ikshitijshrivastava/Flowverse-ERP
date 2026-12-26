#!/usr/bin/env node
/**
 * FlowVerse Direct-from-GitHub Repo X-Ray & Safe Firebase/Rules Unification Engine (v8.0.0)
 *
 * Modes:
 *   --phase=audit-and-merge-rules
 *       Scans _repos/build, _repos/stock, _repos/restaurant cloned directly from GitHub:
 *       - Extracts file trees, build system, Firebase SDK style, projectIds, auth calls,
 *         Firestore collections used in JS/HTML, and child firestore.rules blocks & collisions.
 *       - For any child app in AUTO_UNIFY_IF_ZERO_COLLISIONS (or FORCE_UNIFY) with 0 collection
 *         collisions and merged rules < 245 KB, safely namespaces its rules functions, strips any
 *         catch-all match /{document=**}, and generates _flowverse_stage/firestore.merged.rules.
 *       - Writes _flowverse_stage/unify-plan.json and _flowverse_stage/flowverse-deep-audit.json.
 *
 *   --phase=apply-mounted
 *       Runs after assemble.mjs copies child apps into dist_site/<id>/.
 *       - Rewrites firebaseConfig to flowverse-erp ONLY for apps approved in unify-plan.json
 *         (and ONLY when merged rules actually compiled & deployed, or the app needs no Firestore rules).
 *       - Copies flowverse-deep-audit.json into dist_site/ and appends the GitHub Repo X-Ray table
 *         into GITHUB_STEP_SUMMARY.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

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
  if (!fs.existsSync(cfgPath)) {
    return {
      unifiedFirebaseProject: "flowverse-erp",
      maxMergedRulesBytes: 245000,
      apps: {
        build: { name: "BuildFlow-ERP", repo: "BuildFlow-ERP", subpath: "/build/", rulePrefix: "bf_", mode: "AUTO_UNIFY_IF_ZERO_COLLISIONS" },
        stock: { name: "StockFlow-ERP", repo: "StockFlow", subpath: "/stock/", rulePrefix: "sf_", mode: "AUTO_UNIFY_IF_ZERO_COLLISIONS" },
        restaurant: { name: "RestaurantFlow", repo: "RestaurantFlow-", subpath: "/restaurant/", rulePrefix: "rf_", mode: "AUTO_UNIFY_IF_ZERO_COLLISIONS" }
      }
    };
  }
  return JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
}

function safeGitInfo(repoDir) {
  if (!fs.existsSync(path.join(repoDir, ".git"))) {
    return { sha: "missing", commitDate: "", subject: "", branch: "" };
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

function extractRuleTopMatches(rulesText) {
  const cols = new Set();
  const re = /^\s{2,6}match\s+\/([A-Za-z0-9_-]+)(?:\/|\s*\{)/gm;
  let m;
  while ((m = re.exec(rulesText)) !== null) {
    if (m[1] !== "databases" && m[1] !== "{document=**}") {
      cols.add(m[1]);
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

function extractBodyInsideDocumentsBlock(rulesText) {
  const m = /match\s+\/databases\/\{database\}\/documents\s*\{/.exec(rulesText);
  if (!m) return null;
  let idx = m.index + m[0].length;
  let depth = 1;
  const start = idx;
  while (idx < rulesText.length && depth > 0) {
    const ch = rulesText[idx];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    idx += 1;
  }
  if (depth !== 0) return null;
  let body = rulesText.slice(start, idx - 1);

  // Strip any catch-all `match /{document=**} { ... }` inside the child body so it never overrides hub rules
  body = body.replace(/match\s+\/\{document=\*\*\}\s*\{[^{}]*\}/g, "// (stripped child catch-all)");
  return body;
}

function namespaceChildRuleBody(body, prefix, fnNames) {
  let out = body;
  for (const fn of fnNames) {
    const re = new RegExp(`\\b${fn}\\s*\\(`, "g");
    out = out.replace(re, `${prefix}${fn}(`);
  }
  return out;
}

function scanRepoDeep(appId, spec, hubCollections) {
  const repoDir = path.join(STAGE_REPOS, appId);
  const exists = fs.existsSync(repoDir);
  const gitInfo = exists ? safeGitInfo(repoDir) : { sha: "missing", commitDate: "", subject: "" };

  const result = {
    id: appId,
    name: spec.name,
    repo: spec.repo,
    subpath: spec.subpath,
    configuredMode: spec.mode || "AUTO_UNIFY_IF_ZERO_COLLISIONS",
    rulePrefix: spec.rulePrefix || `${appId}_`,
    checkedOut: exists,
    commitSha: gitInfo.sha,
    commitDate: gitInfo.commitDate,
    commitSubject: gitInfo.subject,
    buildType: "missing",
    entryFiles: [],
    topFiles: [],
    firebaseSdkStyle: "none",
    detectedFirebaseProjects: [],
    firebaseConfigFiles: [],
    authMethodsUsed: [],
    jsFirestoreCollections: [],
    localStorageKeysSample: [],
    hasChildFirestoreRules: false,
    childRulesBytes: 0,
    childRulesFunctions: [],
    childRulesCollections: [],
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
  result.topFiles = allFiles
    .slice(0, 35)
    .map((f) => `${f.rel} (${Math.max(1, Math.round(f.size / 1024))} KB)`);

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
  const lsKeys = new Set();
  let sawCompat = false;
  let sawModular = false;
  let sawViteEnv = false;

  const codeFiles = allFiles
    .filter((f) => /\.(html|js|mjs|ts|tsx)$/i.test(f.rel) && !f.rel.startsWith("tests/") && f.size <= 4 * 1024 * 1024)
    .slice(0, 120);

  for (const f of codeFiles) {
    let txt = "";
    try {
      txt = fs.readFileSync(f.full, "utf-8");
    } catch {
      continue;
    }

    if (txt.includes("firebase-app-compat") || txt.includes("firebase.initializeApp") || txt.includes("firebase.firestore(")) {
      sawCompat = true;
    }
    if (txt.includes("from \"firebase/") || txt.includes("from 'firebase/") || txt.includes("gstatic.com/firebasejs") && txt.includes("initializeApp")) {
      sawModular = true;
    }
    if (txt.includes("VITE_FIREBASE_PROJECT_ID")) sawViteEnv = true;

    for (const pm of txt.matchAll(/["']?projectId["']?\s*:\s*["'`]([a-z0-9-]+)["'`]/gi)) {
      if (pm[1] && pm[1].length >= 4 && !/example|your-|demo-project/i.test(pm[1])) {
        projects.add(pm[1]);
        cfgFiles.add(f.rel);
      }
    }

    for (const am of [
      "signInWithEmailAndPassword",
      "createUserWithEmailAndPassword",
      "signInAnonymously",
      "signInWithPopup",
      "onAuthStateChanged",
      "sendPasswordResetEmail"
    ]) {
      if (txt.includes(am)) authMethods.add(am);
    }

    // Detect Firestore collection references: collection(db, 'name'), doc(db, 'name', ...), .collection('name')
    for (const cm of txt.matchAll(/(?:collection|doc)\s*\(\s*[A-Za-z0-9_$.]+\s*,\s*["'`]([A-Za-z0-9_-]+)["'`]/g)) {
      if (cm[1] && cm[1].length >= 2) jsCollections.add(cm[1]);
    }
    for (const cm2 of txt.matchAll(/\.collection\s*\(\s*["'`]([A-Za-z0-9_-]+)["'`]\s*\)/g)) {
      if (cm2[1] && cm2[1].length >= 2) jsCollections.add(cm2[1]);
    }
    // Detect template literal collection paths: `tenants/${tid}/...`
    for (const cm3 of txt.matchAll(/(?:collection|doc)\s*\(\s*[A-Za-z0-9_$.]+\s*,\s*`([A-Za-z0-9_-]+)\//g)) {
      if (cm3[1] && cm3[1].length >= 2) jsCollections.add(cm3[1]);
    }

    for (const lm of txt.matchAll(/localStorage\.(?:getItem|setItem)\s*\(\s*["'`]([A-Za-z0-9_.:-]+)["'`]/g)) {
      if (lm[1] && lsKeys.size < 15) lsKeys.add(lm[1]);
    }
  }

  result.firebaseSdkStyle = sawCompat && sawModular ? "compat+modular" : sawCompat ? "compat" : sawModular ? "modular" : sawViteEnv ? "vite-env" : "none";
  result.detectedFirebaseProjects = [...projects].sort();
  result.firebaseConfigFiles = [...cfgFiles].sort();
  result.authMethodsUsed = [...authMethods].sort();
  result.jsFirestoreCollections = [...jsCollections].sort();
  result.localStorageKeysSample = [...lsKeys].sort();

  // Inspect child firestore.rules
  const childRulesPath = path.join(repoDir, "firestore.rules");
  if (fs.existsSync(childRulesPath)) {
    const rtxt = fs.readFileSync(childRulesPath, "utf-8");
    result.hasChildFirestoreRules = true;
    result.childRulesBytes = Buffer.byteLength(rtxt, "utf-8");
    result.childRulesFunctions = extractRuleFunctions(rtxt);
    result.childRulesCollections = extractRuleTopMatches(rtxt);
  }

  // Compute all collections touched by this child app (from rules + JS code)
  const allChildCols = new Set([...result.childRulesCollections, ...result.jsFirestoreCollections]);
  result.collidingCollections = [...allChildCols].filter((c) => hubCollections.has(c)).sort();

  // Decide unification eligibility
  const mode = result.configuredMode;
  if (mode === "GUARDED_STANDALONE") {
    result.unifyEligible = false;
    result.unifyDecision = "GUARDED_STANDALONE";
    result.unifyReason = "Explicitly pinned to GUARDED_STANDALONE in flowverse-unify.config.json.";
  } else if (result.detectedFirebaseProjects.length === 0 && !result.hasChildFirestoreRules) {
    result.unifyEligible = true;
    result.unifyDecision = "UNIFIED_NO_EXTERNAL_DB";
    result.unifyReason = "No standalone Firebase project detected; runs directly under FlowVerse Guard & window.FlowVerseBridge.";
  } else if (result.detectedFirebaseProjects.every((p) => p === UNIFIED_CONFIG.projectId)) {
    result.unifyEligible = true;
    result.unifyDecision = "ALREADY_UNIFIED";
    result.unifyReason = `Already targets unified Firebase project ${UNIFIED_CONFIG.projectId}.`;
  } else if (result.collidingCollections.length > 0 && mode !== "FORCE_UNIFY") {
    result.unifyEligible = false;
    result.unifyDecision = "GUARDED_STANDALONE_COLLISION_PROTECTED";
    result.unifyReason =
      `Protected from auto-rewrite because collection(s) [${result.collidingCollections.join(", ")}] overlap with flowverse-erp hub rules. ` +
      `Copy the Repo X-Ray report from /vendor/ -> QA & Go-Live so we can generate an exact collection-prefix mapping.`;
  } else if (!result.hasChildFirestoreRules && result.jsFirestoreCollections.length > 0 && mode !== "FORCE_UNIFY") {
    result.unifyEligible = false;
    result.unifyDecision = "GUARDED_STANDALONE_NO_CHILD_RULES";
    result.unifyReason =
      `Repo reads/writes Firestore collections [${result.jsFirestoreCollections.slice(0, 8).join(", ")}] but has no firestore.rules file to merge safely. ` +
      `Copy the Repo X-Ray report so we can add exact rules for it in flowverse-erp.`;
  } else {
    result.unifyEligible = true;
    result.unifyDecision = "ELIGIBLE_AUTO_UNIFY";
    result.unifyReason = "Zero collection collisions with hub rules; ready for automatic Firebase config & rules unification.";
  }

  return result;
}

function rewriteFirebaseConfigInDir(targetDir) {
  let filesModified = 0;
  const allFiles = listFiles(targetDir).filter(
    (f) => /\.(html|js|mjs)$/i.test(f.rel) && !f.rel.includes("flowverse-guard") && f.size <= 4 * 1024 * 1024
  );

  for (const f of allFiles) {
    const orig = fs.readFileSync(f.full, "utf-8");
    if (!orig.includes("apiKey") || !orig.includes("projectId")) continue;

    // Match Firebase config object literal containing apiKey and projectId
    const next = orig.replace(
      /\{[^{}]{20,900}["']?apiKey["']?\s*:\s*["'`][^"'`]+["'`][^{}]{10,900}["']?projectId["']?\s*:\s*["'`][^"'`]+["'`][^{}]{0,600}\}/g,
      (block) => {
        let updated = block;
        const fields = [
          ["apiKey", UNIFIED_CONFIG.apiKey],
          ["authDomain", UNIFIED_CONFIG.authDomain],
          ["projectId", UNIFIED_CONFIG.projectId],
          ["storageBucket", UNIFIED_CONFIG.storageBucket],
          ["messagingSenderId", UNIFIED_CONFIG.messagingSenderId],
          ["appId", UNIFIED_CONFIG.appId]
        ];
        for (const [key, val] of fields) {
          const re = new RegExp(`(["']?${key}["']?\\s*:\\s*)(["'\`])[^"'\`]*\\2`, "g");
          updated = updated.replace(re, `$1"${val}"`);
        }
        return updated;
      }
    );

    if (next !== orig) {
      fs.writeFileSync(f.full, next, "utf-8");
      filesModified += 1;
    }
  }
  return filesModified;
}

function phaseAuditAndMergeRules() {
  fs.mkdirSync(STAGE_WORK, { recursive: true });
  const cfg = readUnifyConfig();
  const baseRulesPath = path.join(ROOT, "firestore.rules");
  const baseRulesText = fs.existsSync(baseRulesPath) ? fs.readFileSync(baseRulesPath, "utf-8") : "";
  const baseRulesBytes = Buffer.byteLength(baseRulesText, "utf-8");
  const hubCollections = new Set(extractRuleTopMatches(baseRulesText));

  const audits = [];
  const mergedSnippets = [];
  let projectedBytes = baseRulesBytes;
  const maxBytes = Number(cfg.maxMergedRulesBytes || 245000);

  for (const [appId, spec] of Object.entries(cfg.apps || {})) {
    const audit = scanRepoDeep(appId, spec, hubCollections);

    // Attempt safe rules staging if eligible and child rules exist
    if (audit.unifyEligible && audit.hasChildFirestoreRules && audit.unifyDecision === "ELIGIBLE_AUTO_UNIFY") {
      const childRulesPath = path.join(STAGE_REPOS, appId, "firestore.rules");
      const rawChild = fs.readFileSync(childRulesPath, "utf-8");
      const body = extractBodyInsideDocumentsBlock(rawChild);
      if (!body) {
        audit.unifyEligible = false;
        audit.unifyDecision = "GUARDED_STANDALONE_RULES_PARSE";
        audit.unifyReason = "Could not parse child firestore.rules documents block safely.";
      } else {
        const namespaced = namespaceChildRuleBody(body, audit.rulePrefix, audit.childRulesFunctions);
        const snippet = `\n    // ===== AUTO-MERGED FROM ${audit.repo} (${audit.commitSha}) =====\n${namespaced}\n`;
        const snippetBytes = Buffer.byteLength(snippet, "utf-8");
        if (projectedBytes + snippetBytes > maxBytes) {
          audit.unifyEligible = false;
          audit.unifyDecision = "GUARDED_STANDALONE_RULES_SIZE_LIMIT";
          audit.unifyReason =
            `Merging ${audit.repo} rules (${Math.round(snippetBytes / 1024)} KB) would exceed Firebase's 256 KB ruleset cap ` +
            `(projected ${Math.round((projectedBytes + snippetBytes) / 1024)} KB).`;
        } else {
          projectedBytes += snippetBytes;
          mergedSnippets.push({ appId, repo: audit.repo, snippet, bytes: snippetBytes });
          audit.rulesStagedForMerge = true;
          // Add these collections to hubCollections so subsequent child repos check against them too
          for (const c of audit.childRulesCollections) hubCollections.add(c);
        }
      }
    }

    audits.push(audit);
  }

  let mergedRulesCreated = false;
  if (mergedSnippets.length > 0 && baseRulesText) {
    const anchor = "    match /{document=**} {";
    if (baseRulesText.includes(anchor)) {
      const combined = baseRulesText.replace(
        anchor,
        mergedSnippets.map((s) => s.snippet).join("\n") + "\n" + anchor
      );
      fs.writeFileSync(path.join(STAGE_WORK, "firestore.merged.rules"), combined, "utf-8");
      mergedRulesCreated = true;
      console.log(
        `✔ Generated _flowverse_stage/firestore.merged.rules (${Buffer.byteLength(combined, "utf-8").toLocaleString()} bytes, merged ${mergedSnippets.map((s) => s.repo).join(", ")})`
      );
    }
  }

  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";

  const deepReport = {
    schema: "FLOWVERSE_DEEP_REPO_XRAY_V8",
    version: "8.0.0",
    unifiedFirebaseProject: UNIFIED_CONFIG.projectId,
    generatedAtUtc: now.toISOString(),
    generatedAtIst: ist,
    baseRulesBytes,
    projectedMergedRulesBytes: projectedBytes,
    firebaseRulesLimitBytes: 256000,
    mergedRulesCreated,
    mergedRuleRepos: mergedSnippets.map((s) => s.repo),
    repos: audits
  };

  fs.writeFileSync(path.join(STAGE_WORK, "flowverse-deep-audit.json"), JSON.stringify(deepReport, null, 2), "utf-8");
  fs.writeFileSync(
    path.join(STAGE_WORK, "unify-plan.json"),
    JSON.stringify(
      {
        mergedRulesCreated,
        apps: Object.fromEntries(
          audits.map((a) => [
            a.id,
            {
              unifyEligible: a.unifyEligible,
              unifyDecision: a.unifyDecision,
              rulesStagedForMerge: Boolean(a.rulesStagedForMerge),
              needsFirebaseRewrite:
                a.unifyEligible &&
                (a.unifyDecision === "ELIGIBLE_AUTO_UNIFY" || a.unifyDecision === "ALREADY_UNIFIED") &&
                a.detectedFirebaseProjects.length > 0 &&
                !a.detectedFirebaseProjects.every((p) => p === UNIFIED_CONFIG.projectId)
            }
          ])
        )
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log("✔ Deep GitHub Repo X-Ray completed:");
  for (const a of audits) {
    console.log(
      `  - ${a.name} (${a.repo} @ ${a.commitSha}): ${a.unifyDecision} | SDK=${a.firebaseSdkStyle} | Firebase=[${a.detectedFirebaseProjects.join(",") || "none"}] | Collections=${a.jsFirestoreCollections.length} | Collisions=[${a.collidingCollections.join(",") || "none"}]`
    );
  }
}

function phaseApplyMounted() {
  const deepPath = path.join(STAGE_WORK, "flowverse-deep-audit.json");
  const planPath = path.join(STAGE_WORK, "unify-plan.json");
  const deployedFlag = fs.existsSync(path.join(STAGE_WORK, "merged-rules-deployed.flag"));

  if (!fs.existsSync(deepPath)) {
    console.log("No _flowverse_stage/flowverse-deep-audit.json found; running audit phase first...");
    phaseAuditAndMergeRules();
  }

  const deepReport = JSON.parse(fs.readFileSync(deepPath, "utf-8"));
  const plan = fs.existsSync(planPath) ? JSON.parse(fs.readFileSync(planPath, "utf-8")) : { apps: {} };

  deepReport.mergedRulesDeployed = deployedFlag;

  for (const repoAudit of deepReport.repos) {
    const p = plan.apps?.[repoAudit.id] || {};
    const destDir = path.join(OUT, repoAudit.id);

    if (p.needsFirebaseRewrite && (!p.rulesStagedForMerge || deployedFlag) && fs.existsSync(destDir)) {
      const count = rewriteFirebaseConfigInDir(destDir);
      repoAudit.firebaseConfigRewrittenFiles = count;
      if (count > 0) {
        repoAudit.unifyDecision = "AUTO_UNIFIED_LIVE";
        repoAudit.unifyReason = `Automatically rewrote Firebase config in ${count} mounted file(s) to flowverse-erp with verified merged Firestore rules.`;
      }
    } else if (p.rulesStagedForMerge && !deployedFlag) {
      repoAudit.unifyDecision = "GUARDED_STANDALONE_RULES_FALLBACK";
      repoAudit.unifyReason =
        "Merged rules dry-run/deploy fell back to safe base rules; kept standalone Firebase config intact so the app stays 100% operational.";
    } else {
      repoAudit.firebaseConfigRewrittenFiles = 0;
    }
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "flowverse-deep-audit.json"), JSON.stringify(deepReport, null, 2), "utf-8");
  console.log("✔ Published dist_site/flowverse-deep-audit.json");

  // Emit clean Markdown X-Ray table into GITHUB_STEP_SUMMARY
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    const rows = deepReport.repos
      .map((r) => {
        const fb = r.detectedFirebaseProjects.join(", ") || "None (Static/Local)";
        const cols = r.jsFirestoreCollections.slice(0, 6).join(", ") || "None";
        const collisions = r.collidingCollections.length ? `⚠ ${r.collidingCollections.join(", ")}` : "None";
        const rkb = r.hasChildFirestoreRules ? `${Math.max(1, Math.round(r.childRulesBytes / 1024))} KB` : "None";
        return `| **${r.name}** (\`${r.repo}\`) | \`${r.commitSha}\` | ${r.buildType} / ${r.firebaseSdkStyle} | \`${fb}\` | ${cols} | ${rkb} | ${collisions} | **${r.unifyDecision}** |`;
      })
      .join("\n");

    const md = [
      `## 🔍 FlowVerse v8 — Direct GitHub Repo X-Ray (Zero-ZIP Audit)`,
      `Base Rules: **${Math.round(deepReport.baseRulesBytes / 1024)} KB** / 256 KB · Merged Rules Deployed: **${deployedFlag ? "Yes" : "No (Base Safe Rules)"}**`,
      ``,
      `| Module (Repo) | SHA | Stack / SDK | Firebase Project | Detected Collections | Child Rules | Hub Collisions | Status |`,
      `|---|---|---|---|---|---|---|---|`,
      rows,
      ``
    ].join("\n");
    fs.appendFileSync(summaryFile, md + "\n", "utf-8");
  }
}

const phaseArg = process.argv.find((a) => a.startsWith("--phase=")) || "--phase=audit-and-merge-rules";
const phase = phaseArg.split("=")[1];

if (phase === "audit-and-merge-rules") {
  phaseAuditAndMergeRules();
} else if (phase === "apply-mounted") {
  phaseApplyMounted();
} else {
  console.error(`Unknown --phase=${phase}`);
  process.exit(1);
}
