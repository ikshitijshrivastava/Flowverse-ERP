#!/usr/bin/env node
/**
 * FlowVerse Pre-Deploy Quality & Security Gate (v3)
 * Validates JS syntax, workflow YAML safety, firestore.rules structure, and security invariants.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { validateWorkflowYamlContent } from "./validate-workflow-sync.mjs";

const ROOT = process.cwd();
let failures = 0;

function fail(msg) {
  console.error("::error::" + msg);
  failures += 1;
}

// 1. Verify JS module syntax using Node's native parser
for (const rel of [
  "console/firebase-config.js",
  "console/flowverse-guard.js",
  "console/app.js",
  "scripts/assemble.mjs",
  "scripts/validate-workflow-sync.mjs",
  "scripts/verify-flowverse.mjs"
]) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    fail(`Missing required source file: ${rel}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
    console.log(`✔ Syntax OK: ${rel}`);
  } catch (err) {
    fail(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`);
  }
}

// 2. Security invariants on console/flowverse-guard.js
const guardSrc = fs.readFileSync(path.join(ROOT, "console/flowverse-guard.js"), "utf-8");
if (guardSrc.includes("fvDemo")) {
  fail("Security defect: unauthenticated bypass detected in console/flowverse-guard.js");
}
if (guardSrc.includes('"flowverse-guard"')) {
  fail("SSO defect: named Firebase app breaks [DEFAULT] IndexedDB auth sharing");
}
if (!guardSrc.includes('status !== "ACTIVE" && status !== "TRIAL"')) {
  fail("Security defect: flowverse-guard.js must enforce ACTIVE/TRIAL status allowlist");
}
console.log("✔ Security & SSO invariants OK: console/flowverse-guard.js");

// 3. Validate workflow YAML integrity
const wfPath = path.join(ROOT, ".github/workflows/assemble-flowverse.yml");
if (fs.existsSync(wfPath)) {
  const wfCheck = validateWorkflowYamlContent("assemble-flowverse.yml", fs.readFileSync(wfPath, "utf-8"));
  if (!wfCheck.ok) {
    for (const e of wfCheck.errors) fail(e);
  } else {
    console.log("✔ Workflow YAML OK: .github/workflows/assemble-flowverse.yml");
  }
} else {
  fail("Missing .github/workflows/assemble-flowverse.yml");
}

// 4. Validate firestore.rules
const rulesPath = path.join(ROOT, "firestore.rules");
if (!fs.existsSync(rulesPath)) {
  fail("Missing firestore.rules in repository root");
} else {
  const rules = fs.readFileSync(rulesPath, "utf-8");
  const bytes = Buffer.byteLength(rules, "utf-8");
  if (bytes >= 256000) fail(`firestore.rules is ${bytes} bytes (exceeds Firebase 256KB limit)`);
  if (!rules.includes("rules_version = '2';")) fail("firestore.rules missing rules_version = '2';");
  const opens = (rules.match(/\{/g) || []).length;
  const closes = (rules.match(/\}/g) || []).length;
  if (opens !== closes) fail(`firestore.rules unbalanced braces: {=${opens}, }=${closes}`);
  for (const marker of [
    "match /flowverse_meta/bootstrap",
    "match /flowverse_admins/{uid}",
    "match /flowverse_customers/{uid}",
    "existsAfter(/databases/$(database)/documents/flowverse_meta/bootstrap)"
  ]) {
    if (!rules.includes(marker)) fail(`firestore.rules missing required rule block: ${marker}`);
  }
  console.log(`✔ Rules OK: firestore.rules (${bytes.toLocaleString()} bytes, ${opens} balanced blocks)`);
}

if (failures > 0) {
  console.error(`Verification failed with ${failures} error(s).`);
  process.exit(1);
}
console.log("✔ All FlowVerse pre-deploy checks passed.");
