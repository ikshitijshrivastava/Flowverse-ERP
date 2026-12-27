#!/usr/bin/env node
/**
 * FlowVerse Zero-Dependency Firebase Rules REST API v1 Deployer (v25.1.0)
 * Replaces bloated `firebase-tools` CLI (which suffers from HTTP 409 "Release already exists"
 * when calling POST /releases instead of PATCH /releases/cloud.firestore).
 *
 * Flow:
 *   1. Signs RS256 OAuth2 Service Account JWT via built-in `node:crypto` (zero npm packages).
 *   2. Exchanges JWT for Bearer access token at Google OAuth2 endpoint.
 *   3. Compiles & creates immutable Ruleset (`POST /v1/projects/{pid}/rulesets`).
 *   4. Updates live release atomically via `PATCH /v1/projects/{pid}/releases/cloud.firestore`
 *      (falls back to `POST /releases` ONLY on HTTP 404, and retries `PATCH` on HTTP 409/429/5xx).
 *   5. Verifies live release via read-after-write `GET /releases/cloud.firestore`.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

const RULES_API_BASE = "https://firebaserules.googleapis.com/v1";
const OAUTH_SCOPE = "https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase";

export function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf-8");
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function createServiceAccountJwt(sa, nowSec = Math.floor(Date.now() / 1000)) {
  if (!sa || !sa.client_email || !sa.private_key) {
    throw new Error("Service Account JSON is missing client_email or private_key.");
  }
  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: OAUTH_SCOPE,
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600
    })
  );
  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(sa.private_key));
  return { jwt: `${signingInput}.${signature}`, tokenUri };
}

export function buildReleasePatchBody(projectId, rulesetName) {
  const releaseName = `projects/${projectId}/releases/cloud.firestore`;
  return {
    release: {
      name: releaseName,
      rulesetName
    },
    updateMask: "rulesetName"
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry(url, options, label, maxAttempts = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, options);
      const raw = await res.text();
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; } catch { data = { raw }; }
      if ([429, 500, 502, 503, 504].includes(res.status) && attempt < maxAttempts) {
        console.warn(`Retryable HTTP ${res.status} on ${label} (attempt ${attempt}/${maxAttempts}) — waiting ${attempt * 1500}ms...`);
        await sleep(attempt * 1500);
        continue;
      }
      return { status: res.status, ok: res.ok, data, raw };
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await sleep(attempt * 1500);
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr || new Error(`${label} failed after ${maxAttempts} attempts`);
}

async function getAccessToken(sa) {
  const { jwt, tokenUri } = createServiceAccountJwt(sa);
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt
  });
  const res = await fetchJsonWithRetry(
    tokenUri,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    },
    "OAuth2 token exchange"
  );
  if (!res.ok || !res.data?.access_token) {
    throw new Error(`OAuth2 token exchange failed (HTTP ${res.status}): ${res.raw}`);
  }
  return res.data.access_token;
}

function formatRulesCompileErrors(data) {
  const details = data?.error?.details || [];
  const lines = [];
  for (const d of details) {
    if (Array.isArray(d.issues)) {
      for (const iss of d.issues) {
        const pos = iss.sourcePosition ? `L${iss.sourcePosition.line}:C${iss.sourcePosition.column}` : "";
        lines.push(`  - [${iss.severity || "ERROR"}] ${pos} ${iss.description || ""}`.trim());
      }
    }
  }
  return lines.length ? "\n" + lines.join("\n") : "";
}

async function deployRulesFile({ projectId, rulesFilePath, sa }) {
  const absRules = path.resolve(rulesFilePath);
  if (!fs.existsSync(absRules)) {
    throw new Error(`Rules file not found: ${rulesFilePath}`);
  }
  const rulesContent = fs.readFileSync(absRules, "utf-8");
  const bytes = Buffer.byteLength(rulesContent, "utf-8");
  console.log(`Deploying ${rulesFilePath} (${bytes.toLocaleString()} bytes) to Firebase project '${projectId}' via Rules REST API v1...`);

  const token = await getAccessToken(sa);
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  // 1. Compile & create immutable Ruleset
  const createRes = await fetchJsonWithRetry(
    `${RULES_API_BASE}/projects/${encodeURIComponent(projectId)}/rulesets`,
    {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        source: {
          files: [{ name: "firestore.rules", content: rulesContent }]
        }
      })
    },
    "POST /rulesets"
  );

  if (!createRes.ok || !createRes.data?.name) {
    if (createRes.status === 403) {
      console.error("::error::Firebase returned HTTP 403 Permission Denied. Grant your service account BOTH roles in Google Cloud IAM: (1) Firebase Rules Admin and (2) Service Usage Consumer.");
    }
    const detailTxt = formatRulesCompileErrors(createRes.data);
    throw new Error(`Ruleset compilation/upload failed (HTTP ${createRes.status}): ${createRes.data?.error?.message || createRes.raw}${detailTxt}`);
  }

  const rulesetName = createRes.data.name;
  console.log(`✔ Rules compiled cleanly! Created Ruleset: ${rulesetName}`);

  // 2. Atomically update live cloud.firestore release via PATCH FIRST (zero HTTP 409!)
  const releaseName = `projects/${projectId}/releases/cloud.firestore`;
  const patchUrl = `${RULES_API_BASE}/${releaseName}`;
  const patchBody = JSON.stringify(buildReleasePatchBody(projectId, rulesetName));

  let releaseRes = await fetchJsonWithRetry(
    patchUrl,
    { method: "PATCH", headers: authHeaders, body: patchBody },
    "PATCH /releases/cloud.firestore"
  );

  // Only create release via POST if project truly has no cloud.firestore release yet (HTTP 404)
  if (releaseRes.status === 404) {
    console.log("No existing cloud.firestore release found (HTTP 404) — creating initial release via POST...");
    const postRes = await fetchJsonWithRetry(
      `${RULES_API_BASE}/projects/${encodeURIComponent(projectId)}/releases`,
      {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ name: releaseName, rulesetName })
      },
      "POST /releases"
    );
    // If concurrent run just created it (HTTP 409), immediately PATCH!
    if (postRes.status === 409) {
      console.log("Release appeared concurrently (HTTP 409) — retrying PATCH /releases/cloud.firestore...");
      releaseRes = await fetchJsonWithRetry(
        patchUrl,
        { method: "PATCH", headers: authHeaders, body: patchBody },
        "PATCH /releases/cloud.firestore (post-409 retry)"
      );
    } else {
      releaseRes = postRes;
    }
  }

  if (!releaseRes.ok) {
    if (releaseRes.status === 403) {
      console.error("::error::Firebase returned HTTP 403 updating cloud.firestore release. Ensure your service account has Firebase Rules Admin role.");
    }
    if (releaseRes.status === 400 && String(releaseRes.raw || "").includes("compiled executables")) {
      console.error("::error::Firestore compiled executable exceeded 256,000 bytes! Collapse repetitive sibling match blocks into wildcard matchers (removing comments alone does NOT shrink compiled AST).");
    }
    throw new Error(`Release activation failed (HTTP ${releaseRes.status}): ${releaseRes.data?.error?.message || releaseRes.raw}`);
  }

  // 3. Mandatory read-after-write verification of live release!
  const verifyRes = await fetchJsonWithRetry(
    patchUrl,
    { method: "GET", headers: { Authorization: `Bearer ${token}` } },
    "GET /releases/cloud.firestore"
  );
  if (!verifyRes.ok || verifyRes.data?.rulesetName !== rulesetName) {
    throw new Error(`Live release verification mismatch: expected ${rulesetName}, got ${verifyRes.data?.rulesetName || "unknown"}`);
  }

  console.log(`✔ Live Firestore release verified: ${releaseName} -> ${rulesetName}`);
  return { rulesetName, releaseName };
}

async function main() {
  const args = process.argv.slice(2);
  let rulesFile = "firestore.rules";
  let saFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || "";
  let expectedProject = "flowverse-erp";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--rules" && args[i + 1]) rulesFile = args[++i];
    else if (args[i] === "--sa-file" && args[i + 1]) saFile = args[++i];
    else if (args[i] === "--project" && args[i + 1]) expectedProject = args[++i];
  }

  const rawSa = saFile && fs.existsSync(saFile)
    ? fs.readFileSync(saFile, "utf-8")
    : process.env.FIREBASE_SERVICE_ACCOUNT || "";

  if (!rawSa.trim()) {
    console.error("::error::FIREBASE_SERVICE_ACCOUNT is missing.");
    process.exit(1);
  }

  let sa;
  try {
    sa = JSON.parse(rawSa);
  } catch {
    console.error("::error::FIREBASE_SERVICE_ACCOUNT secret is not valid JSON.");
    process.exit(1);
  }

  const projectId = String(sa.project_id || "").trim();
  if (expectedProject && projectId !== expectedProject) {
    console.error(`::error::Wrong Firebase project (${projectId}). Expected '${expectedProject}'.`);
    process.exit(1);
  }

  console.log(`Service Account: ${sa.client_email}`);
  await deployRulesFile({ projectId, rulesFilePath: rulesFile, sa });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error("::error::" + (err.message || String(err)));
    process.exit(1);
  });
}
