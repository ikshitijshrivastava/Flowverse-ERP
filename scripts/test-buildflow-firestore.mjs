#!/usr/bin/env node
/**
 * FlowVerse BuildFlow + StockFlow ACTUAL LIVE FIRESTORE Integrated Transaction Test Suite (v27.0.0)
 * Executes real cross-module database transactions against `flowverse-erp` Firestore inside `qa_buildflow_smoke`:
 *   1. Seeds real Project + BOQ + StockFlow Warehouse + StockFlow Item (50 bags @ ₹360)
 *   2. Raises & Approves a real Material Requisition (20 bags)
 *   3. Atomically issues 20 bags from StockFlow (`sf_orgs`) -> BuildFlow (`bf_orgs`) in a single `:commit`
 *      and verifies duplicate issue rejection + concurrent stale updateTime rejection
 *   4. Records real Site Consumption (12 bags), Labour Wage (₹4,000), and Contractor RA Bill (₹1,11,000 net),
 *      verifies exact Stock Conservation (30 WH + 8 Site + 12 Consumed = 50) & live BVA math, then cleans up!
 */
import assert from "node:assert/strict";
import { createServiceAccountJwt } from "./deploy-firestore-rules.mjs";
import * as bf from "../build/build-engine.js";
import * as sf from "../stock/stock-engine.js";

const FS_API = "https://firestore.googleapis.com/v1";
const TEST_ORG = "qa_buildflow_smoke";

function toFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === "object") {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsVal(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function fromFsVal(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFsVal);
  if ("mapValue" in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = fromFsVal(val);
    return out;
  }
  return null;
}

function fromFsDoc(docObj) {
  if (!docObj || !docObj.fields) return null;
  const out = {};
  for (const [k, val] of Object.entries(docObj.fields)) out[k] = fromFsVal(val);
  out._updateTime = docObj.updateTime;
  return out;
}

async function safeJsonResponse(res) {
  const raw = await res.text();
  let body = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = { raw }; }
  return { status: res.status, ok: res.ok, body, raw };
}

function formatErr(label, r) {
  return `${label} failed (HTTP ${r?.status}): ${r?.body?.error?.message || r?.raw || ""}`;
}

async function getBearer(sa) {
  const { jwt, tokenUri } = createServiceAccountJwt(sa);
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }).toString()
  });
  const parsed = await safeJsonResponse(res);
  if (!parsed.ok || !parsed.body?.access_token) throw new Error(formatErr("OAuth2 token", parsed));
  return parsed.body.access_token;
}

async function main() {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT || "";
  if (!rawSa.trim()) {
    console.log("Skipping live Firestore BuildFlow+StockFlow test (FIREBASE_SERVICE_ACCOUNT not set locally).");
    return;
  }
  const sa = JSON.parse(rawSa);
  const projectId = String(sa.project_id || "").trim();
  assert.equal(projectId, "flowverse-erp");
  const token = await getBearer(sa);
  const docBase = `projects/${projectId}/databases/(default)/documents`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const createdPaths = [];

  async function fsPut(relPath, obj, existsPrecondition = null) {
    const qs = existsPrecondition === false ? "?currentDocument.exists=false" : "";
    const res = await fetch(`${FS_API}/${docBase}/${relPath}${qs}`, {
      method: "PATCH", headers, body: JSON.stringify({ fields: toFsVal(obj).mapValue.fields })
    });
    const parsed = await safeJsonResponse(res);
    if (parsed.ok) createdPaths.push(relPath);
    return parsed;
  }

  async function fsGet(relPath) {
    const res = await fetch(`${FS_API}/${docBase}/${relPath}`, { headers: { Authorization: `Bearer ${token}` } });
    const parsed = await safeJsonResponse(res);
    return parsed.ok ? fromFsDoc(parsed.body) : null;
  }

  async function fsCommit(writes) {
    const res = await fetch(`${FS_API}/${docBase}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
    return await safeJsonResponse(res);
  }

  async function fsDelete(relPath) {
    await fetch(`${FS_API}/${docBase}/${relPath}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }

  let passed = 0;
  async function step(name, fn) {
    await fn();
    passed += 1;
    console.log(`  ✔ [LIVE BUILDFLOW+STOCKFLOW PASS] ${name}`);
  }

  console.log(`=== Running ACTUAL LIVE FIRESTORE BuildFlow + StockFlow Integrated Tests (${projectId} / ${TEST_ORG}) ===`);
  const tag = Date.now().toString(36);
  const prjId = `prj_${tag}`;
  const itemId = `it_${tag}`;
  const reqId = `req_${tag}`;
  const issId = bf.buildDeterministicKey("bfi", `${prjId}_${reqId}`);
  const ssId = bf.buildSiteStockDocId(prjId, itemId);

  const prjPath = `bf_orgs/${TEST_ORG}/projects/${prjId}`;
  const boqPath = `bf_orgs/${TEST_ORG}/boq_items/boq_${tag}`;
  const reqPath = `bf_orgs/${TEST_ORG}/requisitions/${reqId}`;
  const bfIssPath = `bf_orgs/${TEST_ORG}/material_issues/${issId}`;
  const ssPath = `bf_orgs/${TEST_ORG}/site_stock/${ssId}`;
  const bslInPath = `bf_orgs/${TEST_ORG}/site_ledger/bsl_in_${tag}`;
  const bslOutPath = `bf_orgs/${TEST_ORG}/site_ledger/bsl_out_${tag}`;
  const labPath = `bf_orgs/${TEST_ORG}/labour_logs/lab_${tag}`;
  const raPath = `bf_orgs/${TEST_ORG}/ra_bills/ra_${tag}`;
  const sfItemPath = `sf_orgs/${TEST_ORG}/items/${itemId}`;
  const sfTxnPath = `sf_orgs/${TEST_ORG}/transactions/${issId}`;
  const sfLedPath = `sf_orgs/${TEST_ORG}/stock_ledger/sl_${issId}`;

  try {
    // 1. Seed Project, BOQ & StockFlow Warehouse Stock (50 bags @ ₹360)
    await step("1. Seed live Project, BOQ & StockFlow Warehouse Item (50 bags @ ₹360)", async () => {
      assert.equal((await fsPut(prjPath, { id: prjId, code: "QA-BLD-1", name: "QA Site Tower", status: "ACTIVE", contractValueInr: 1000000, budgetMaterialInr: 400000, budgetLabourInr: 200000, budgetSubcontractInr: 150000, budgetOverheadInr: 50000 })).ok, true);
      assert.equal((await fsPut(boqPath, { id: `boq_${tag}`, projectId: prjId, code: "BOQ-01", desc: "RCC Slab", boqQty: 100, variationQty: 0, unitRate: 10000, executedQty: 40 })).ok, true);
      assert.equal((await fsPut(sfItemPath, { id: itemId, sku: `CEM-${tag.toUpperCase()}`, name: "OPC 53 Cement", unit: "Bag", trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", warehouseStock: { "WH-MAIN": 50 }, totalStockQty: 50, avgUnitCost: 360, stockValueInr: 18000 })).ok, true);
      assert.equal((await fsPut(reqPath, { id: reqId, projectId: prjId, refNo: `REQ-${tag}`, warehouseId: "WH-MAIN", itemId, itemName: "OPC 53 Cement", qty: 20, status: "APPROVED" })).ok, true);
    });

    // 2. Single Atomic Cross-Module Commit (StockFlow WH -> BuildFlow Site Stock) + Duplicate & Stale Conflict Test
    await step("2. Atomic Cross-Module StockFlow -> BuildFlow Material Issue + Duplicate & Concurrency Rejections", async () => {
      const sfLive = await fsGet(sfItemPath);
      const sfStale = await fsGet(sfItemPath);
      const sfMov = sf.applyStockMovementToItem({ item: sfLive, warehouseId: "WH-MAIN", txnType: "BUILDFLOW_ISSUE", qty: 20, allowNegativeStock: false });
      assert.equal(sfMov.ok, true, sfMov.error);
      const siteIn = bf.applySiteStockMovement({ currentQty: 0, avgUnitCost: 0, direction: "IN", qty: 20, unitCost: 360 });
      assert.equal(siteIn.ok, true);

      const cRes = await fsCommit([
        { currentDocument: { updateTime: sfLive._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: sfMov.warehouseStock, totalStockQty: sfMov.nextTotalQty, stockValueInr: sfMov.stockValueInr }))(sfLive)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${sfTxnPath}`, fields: toFsVal({ id: issId, idempotencyKey: issId, txnType: "BUILDFLOW_ISSUE", status: "POSTED", grandTotalInr: sfMov.cogsInr }).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${sfLedPath}`, fields: toFsVal({ itemId, warehouseId: "WH-MAIN", qtyIn: 0, qtyOut: 20, balanceAfter: 30 }).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${bfIssPath}`, fields: toFsVal({ id: issId, idempotencyKey: issId, projectId: prjId, itemId, qty: 20, unitCost: 360, totalCostInr: 7200, status: "ISSUED" }).mapValue.fields } },
        { update: { name: `${docBase}/${ssPath}`, fields: toFsVal({ id: ssId, projectId: prjId, itemId, itemName: "OPC 53 Cement", qtyOnSite: 20, avgUnitCost: 360, stockValueInr: 7200 }).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${bslInPath}`, fields: toFsVal({ projectId: prjId, itemId, qtyIn: 20, qtyOut: 0, balanceAfter: 20 }).mapValue.fields } },
        { update: { name: `${docBase}/${reqPath}`, fields: toFsVal({ id: reqId, projectId: prjId, status: "ISSUED", issueId: issId }).mapValue.fields } }
      ]);
      assert.equal(cRes.ok, true, formatErr("Cross-module atomic issue", cRes));
      createdPaths.push(sfTxnPath, sfLedPath, bfIssPath, ssPath, bslInPath);

      // Duplicate issue MUST be rejected!
      const dupIss = await fsPut(bfIssPath, { id: issId, status: "ISSUED" }, false);
      assert.equal(dupIss.ok, false, "Duplicate material issue must fail precondition!");

      // Concurrent stale updateTime MUST be rejected!
      const staleRes = await fsCommit([{ currentDocument: { updateTime: sfStale._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal({ totalStockQty: 999 }).mapValue.fields } }]);
      assert.equal(staleRes.ok, false, "Concurrent stale StockFlow write must be rejected!");
    });

    // 3. Site Consumption (12 bags), Labour Wage (₹4,000), RA Bill (₹1,00,000 work) & Live BVA + Stock Conservation Verification
    await step("3. Live Site Consumption, Labour Wage, RA Bill, Conservation of Stock (30+8+12=50) & BVA Check", async () => {
      const ssLive = await fsGet(ssPath);
      const sOut = bf.applySiteStockMovement({ currentQty: ssLive.qtyOnSite, avgUnitCost: ssLive.avgUnitCost, direction: "OUT", qty: 12 });
      assert.equal(sOut.ok, true);
      const c2 = await fsCommit([
        { currentDocument: { updateTime: ssLive._updateTime }, update: { name: `${docBase}/${ssPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, qtyOnSite: sOut.nextQty, stockValueInr: sOut.stockValueInr }))(ssLive)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${bslOutPath}`, fields: toFsVal({ projectId: prjId, itemId, qtyIn: 0, qtyOut: 12, balanceAfter: 8 }).mapValue.fields } }
      ]);
      assert.equal(c2.ok, true, formatErr("Site consumption commit", c2));
      createdPaths.push(bslOutPath);

      const wage = bf.computeLabourWageSheet([{ workerCount: 4, attendance: "PRESENT", dailyRateInr: 800, otHours: 2 }]);
      assert.equal((await fsPut(labPath, { id: `lab_${tag}`, projectId: prjId, status: "POSTED", totalWageInr: wage.totalWageInr })).ok, true);
      const ra = bf.computeContractorRaBill({ workValueInr: 100000, gstRate: 18, retentionPct: 5, tdsPct: 2 });
      assert.equal((await fsPut(raPath, { id: `ra_${tag}`, projectId: prjId, status: "POSTED", workValueInr: ra.workValueInr, netPayableInr: ra.netPayableInr })).ok, true);

      // Read back live docs & verify Conservation of Inventory + Site Ledger + BVA!
      const [livePrj, liveBoq, liveSfIt, liveSs, liveIss, liveLab, liveRa, sl1, sl2] = await Promise.all([
        fsGet(prjPath), fsGet(boqPath), fsGet(sfItemPath), fsGet(ssPath),
        fsGet(bfIssPath), fsGet(labPath), fsGet(raPath), fsGet(bslInPath), fsGet(bslOutPath)
      ]);
      assert.equal(liveSfIt.warehouseStock["WH-MAIN"], 30, "StockFlow WH should be 30");
      assert.equal(liveSs.qtyOnSite, 8, "BuildFlow Site Stock should be 8");
      assert.equal(liveSfIt.warehouseStock["WH-MAIN"] + liveSs.qtyOnSite + 12, 50, "Exact conservation of stock failed!");
      assert.equal(bf.verifySiteStockIntegrity([liveSs], [sl1, sl2]).reconciled, true);

      const bva = bf.computeProjectBvaAndProfitability({
        project: livePrj, boqItems: [liveBoq], materialIssues: [liveIss], labourLogs: [liveLab], raBills: [liveRa], expenses: []
      });
      assert.equal(bva.completionPct, 40);
      assert.equal(bva.totalActualCostInr, 7200 + 4000 + 100000); // ₹1,11,200 exact!
    });

    console.log(`\n✔ ALL ${passed}/3 ACTUAL LIVE FIRESTORE BUILDFLOW + STOCKFLOW INTEGRATED TESTS PASSED!`);
  } finally {
    const uniq = [...new Set(createdPaths)].reverse();
    for (const p of uniq) await fsDelete(p);
    console.log(`Cleaned up ${uniq.length} temporary live Firestore BuildFlow QA document(s).`);
  }
}

main().catch((err) => {
  console.error("::error::Live Firestore BuildFlow Integration Test failed:", err.message || err);
  process.exit(1);
});
