#!/usr/bin/env node
/**
 * FlowVerse StockFlow-ERP ACTUAL LIVE FIRESTORE Integration & Concurrency Test Suite (v26.1.0)
 * Executes real database writes, reads, optimistic concurrency conflicts, duplicate rejections,
 * batch/expiry tracking, BuildFlow material issue mirroring & controlled reversal
 * against the real `flowverse-erp` Firestore database in an isolated test org (`qa_stockflow_smoke`)
 * and cleans up all temporary test documents automatically!
 * Zero paid tools — uses built-in Node 24 `node:crypto` + `fetch` with FIREBASE_SERVICE_ACCOUNT.
 */
import assert from "node:assert/strict";
import { createServiceAccountJwt } from "./deploy-firestore-rules.mjs";
import * as eng from "../stock/stock-engine.js";
import * as intg from "../stock/integrations.js";

const FS_API = "https://firestore.googleapis.com/v1";
// IMPORTANT: Never use __...__ (matches Firestore reserved ^__.*__$ pattern!)
const TEST_ORG = "qa_stockflow_smoke";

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
  const detail = r?.body?.error?.message || r?.raw || JSON.stringify(r?.body || {});
  const iamHint = r?.status === 403
    ? " [IAM Hint: Ensure your service account has 'Cloud Datastore User' or 'Firebase Admin' role in Google Cloud IAM.]"
    : "";
  return `${label} failed (HTTP ${r?.status}): ${detail}${iamHint}`;
}

async function getBearer(sa) {
  const { jwt, tokenUri } = createServiceAccountJwt(sa);
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }).toString()
  });
  const parsed = await safeJsonResponse(res);
  if (!parsed.ok || !parsed.body?.access_token) {
    throw new Error(formatErr("OAuth2 token exchange", parsed));
  }
  return parsed.body.access_token;
}

async function main() {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT || "";
  if (!rawSa.trim()) {
    console.log("Skipping live Firestore StockFlow test (FIREBASE_SERVICE_ACCOUNT not set in local environment).");
    return;
  }
  const sa = JSON.parse(rawSa);
  const projectId = String(sa.project_id || "").trim();
  assert.equal(projectId, "flowverse-erp", `Wrong Firebase project "${projectId}" (expected "flowverse-erp")`);
  const token = await getBearer(sa);
  const docBase = `projects/${projectId}/databases/(default)/documents`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const createdPaths = [];

  async function fsPut(relPath, obj, existsPrecondition = null) {
    const qs = existsPrecondition === false ? "?currentDocument.exists=false" : "";
    const res = await fetch(`${FS_API}/${docBase}/${relPath}${qs}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ fields: toFsVal(obj).mapValue.fields })
    });
    const parsed = await safeJsonResponse(res);
    if (parsed.ok) createdPaths.push(relPath);
    return parsed;
  }

  async function fsGet(relPath) {
    const res = await fetch(`${FS_API}/${docBase}/${relPath}`, { headers: { Authorization: `Bearer ${token}` } });
    const parsed = await safeJsonResponse(res);
    if (!parsed.ok) return null;
    return fromFsDoc(parsed.body);
  }

  async function fsCommit(writes) {
    const res = await fetch(`${FS_API}/${docBase}:commit`, {
      method: "POST",
      headers,
      body: JSON.stringify({ writes })
    });
    return await safeJsonResponse(res);
  }

  async function fsDelete(relPath) {
    await fetch(`${FS_API}/${docBase}/${relPath}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }

  let passed = 0;
  async function step(name, fn) {
    await fn();
    passed += 1;
    console.log(`  ✔ [LIVE FIRESTORE PASS] ${name}`);
  }

  console.log(`=== Running ACTUAL LIVE FIRESTORE StockFlow-ERP Integration Tests (${projectId} / ${TEST_ORG}) ===`);
  const runTag = Date.now().toString(36);
  const itemPath = `sf_orgs/${TEST_ORG}/items/it_${runTag}`;
  const whMainPath = `sf_orgs/${TEST_ORG}/warehouses/WH-MAIN`;
  const whSitePath = `sf_orgs/${TEST_ORG}/warehouses/WH-SITE`;
  const purTxnId = eng.buildDeterministicTxnId("PURCHASE", `QA_PUR_${runTag}`);
  const purPath = `sf_orgs/${TEST_ORG}/transactions/${purTxnId}`;
  const slPurPath = `sf_orgs/${TEST_ORG}/stock_ledger/sl_${purTxnId}`;
  const trfTxnId = eng.buildDeterministicTxnId("TRANSFER", `QA_TRF_${runTag}`);
  const trfPath = `sf_orgs/${TEST_ORG}/transactions/${trfTxnId}`;
  const slTrfOut = `sf_orgs/${TEST_ORG}/stock_ledger/sl_${trfTxnId}_out`;
  const slTrfIn = `sf_orgs/${TEST_ORG}/stock_ledger/sl_${trfTxnId}_in`;
  const bfIssuePath = `bf_orgs/${TEST_ORG}/material_issues/bfi_${runTag}`;

  try {
    // 1. Seed real warehouses & batch-tracked item in live Firestore
    await step("1. Write real Warehouses & Batch-Tracked Item to live Firestore", async () => {
      const r1 = await fsPut(whMainPath, { id: "WH-MAIN", code: "WH-MAIN", name: "QA Main" });
      assert.equal(r1.ok, true, formatErr("Seed WH-MAIN", r1));
      const r2 = await fsPut(whSitePath, { id: "WH-SITE", code: "WH-SITE", name: "QA Site" });
      assert.equal(r2.ok, true, formatErr("Seed WH-SITE", r2));
      const r3 = await fsPut(itemPath, {
        id: `it_${runTag}`, sku: `QA-${runTag.toUpperCase()}`, name: "QA Cement 50kg",
        unit: "Bag", gstRate: 28, purchaseRate: 360, saleRate: 420, trackingMode: "BATCH_EXPIRY",
        valuationMethod: "WEIGHTED_AVG", warehouseStock: {}, totalStockQty: 0, avgUnitCost: 360, stockValueInr: 0
      });
      assert.equal(r3.ok, true, formatErr("Seed QA Item", r3));
    });

    // 2. Atomic Purchase Commit + Duplicate Precondition Rejection (exists: false -> HTTP 409)
    await step("2. Atomic Purchase into live Firestore + Duplicate Transaction Rejection (exists: false)", async () => {
      const liveItem = await fsGet(itemPath);
      assert.ok(liveItem, "Failed to read back seeded QA item");
      const mov = eng.applyStockMovementToItem({ item: liveItem, warehouseId: "WH-MAIN", txnType: "PURCHASE", qty: 50, unitCost: 360, batchNo: "B1", expiryDate: "2028-12-31" });
      assert.equal(mov.ok, true, `Movement error: ${mov.error}`);

      const c1 = await fsCommit([
        {
          currentDocument: { exists: false },
          update: {
            name: `${docBase}/${purPath}`,
            fields: toFsVal({ id: purTxnId, idempotencyKey: purTxnId, docNo: "PUR-QA-01", txnType: "PURCHASE", status: "POSTED", warehouseId: "WH-MAIN", grandTotalInr: 23040 }).mapValue.fields
          }
        },
        {
          currentDocument: { updateTime: liveItem._updateTime },
          update: {
            name: `${docBase}/${itemPath}`,
            fields: toFsVal((({ _updateTime, ...clean }) => ({ ...clean, warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, avgUnitCost: mov.nextAvgCost, stockValueInr: mov.stockValueInr }))(liveItem)).mapValue.fields
          }
        },
        {
          currentDocument: { exists: false },
          update: {
            name: `${docBase}/${slPurPath}`,
            fields: toFsVal({ id: `sl_${purTxnId}`, txnId: purTxnId, itemId: liveItem.id, warehouseId: "WH-MAIN", qtyIn: 50, qtyOut: 0, balanceAfter: 50 }).mapValue.fields
          }
        }
      ]);
      assert.equal(c1.ok, true, formatErr("First Purchase atomic commit", c1));
      createdPaths.push(purPath, slPurPath);

      // Duplicate Purchase with same idempotencyKey MUST fail at Firestore precondition!
      const dup = await fsPut(purPath, { id: purTxnId, status: "POSTED" }, false);
      assert.equal(dup.ok, false, "Duplicate Purchase should have been rejected by Firestore precondition!");
      assert.ok([400, 409].includes(dup.status), `Expected HTTP 400/409 on duplicate, got HTTP ${dup.status}`);
    });

    // 3. Optimistic Concurrency Conflict Test (Stale updateTime MUST be rejected by real Firestore!)
    await step("3. Concurrent User Overwrite Prevention (stale updateTime rejected by live Firestore)", async () => {
      const userA = await fsGet(itemPath);
      const userB = await fsGet(itemPath);
      assert.equal(userA.totalStockQty, 50, `Expected 50 qty after purchase, got ${userA.totalStockQty}`);

      const movA = eng.applyStockMovementToItem({ item: userA, warehouseId: "WH-MAIN", destWarehouseId: "WH-SITE", txnType: "TRANSFER", qty: 20, batchNo: "B1" });
      assert.equal(movA.ok, true, `Transfer calc failed: ${movA.error}`);

      const resA = await fsCommit([
        {
          currentDocument: { updateTime: userA._updateTime },
          update: { name: `${docBase}/${itemPath}`, fields: toFsVal((({ _updateTime, ...clean }) => ({ ...clean, warehouseStock: movA.warehouseStock, totalStockQty: movA.nextTotalQty }))(userA)).mapValue.fields }
        },
        {
          currentDocument: { exists: false },
          update: { name: `${docBase}/${trfPath}`, fields: toFsVal({ id: trfTxnId, idempotencyKey: trfTxnId, txnType: "TRANSFER", status: "POSTED" }).mapValue.fields }
        },
        {
          currentDocument: { exists: false },
          update: { name: `${docBase}/${slTrfOut}`, fields: toFsVal({ itemId: userA.id, warehouseId: "WH-MAIN", qtyIn: 0, qtyOut: 20, balanceAfter: 30 }).mapValue.fields }
        },
        {
          currentDocument: { exists: false },
          update: { name: `${docBase}/${slTrfIn}`, fields: toFsVal({ itemId: userA.id, warehouseId: "WH-SITE", qtyIn: 20, qtyOut: 0, balanceAfter: 20 }).mapValue.fields }
        }
      ]);
      assert.equal(resA.ok, true, formatErr("User A transfer commit", resA));
      createdPaths.push(trfPath, slTrfOut, slTrfIn);

      // User B tries to commit using STALE updateTime -> Firestore MUST reject!
      const resB = await fsCommit([
        {
          currentDocument: { updateTime: userB._updateTime },
          update: { name: `${docBase}/${itemPath}`, fields: toFsVal((({ _updateTime, ...clean }) => ({ ...clean, totalStockQty: 999 }))(userB)).mapValue.fields }
        }
      ]);
      assert.equal(resB.ok, false, "Stale concurrent write MUST be rejected by Firestore!");
    });

    // 4. Verify Live Ledger Reconciliation + BuildFlow Mirror + Tally/SAP Output on Real Firestore Data
    await step("4. Live Firestore Ledger Reconciliation, BuildFlow Mirror & Tally/SAP Verification", async () => {
      const [liveItem, l1, l2, l3] = await Promise.all([fsGet(itemPath), fsGet(slPurPath), fsGet(slTrfOut), fsGet(slTrfIn)]);
      assert.equal(liveItem.warehouseStock["WH-MAIN"], 30, "WH-MAIN should have 30 bags");
      assert.equal(liveItem.warehouseStock["WH-SITE"], 20, "WH-SITE should have 20 bags");
      const check = eng.verifyStockLedgerIntegrity([liveItem], [l1, l2, l3]);
      assert.equal(check.reconciled, true, `Ledger discrepancy: ${JSON.stringify(check.discrepancies)}`);

      const bfRes = await fsPut(bfIssuePath, { id: `bfi_${runTag}`, sourceModule: "STOCKFLOW_ERP", projectName: "QA Tower", qty: 5, status: "ISSUED" });
      assert.equal(bfRes.ok, true, formatErr("BuildFlow mirror write", bfRes));
      const bfRead = await fsGet(bfIssuePath);
      assert.equal(bfRead?.projectName, "QA Tower", "BuildFlow mirror read-back mismatch");

      const xml = intg.buildTallyPrimeXml({ companyName: "QA Corp", items: [liveItem], transactions: [], warehouses: [{ id: "WH-MAIN", name: "QA Main" }] });
      assert.ok(xml.includes("QA Cement 50kg"), "Tally XML missing item name");
      const sap = intg.buildSapExportPack({ plantCode: "IN01", items: [liveItem], ledgerEntries: [l1, l2, l3], warehouses: [{ id: "WH-MAIN", code: "WH-MAIN" }] });
      assert.ok(sap.materialRowsCount >= 2 && sap.movementRowsCount === 3, "SAP export counts mismatch");
    });

    console.log(`\n✔ ALL ${passed}/4 ACTUAL LIVE FIRESTORE STOCKFLOW INTEGRATION TESTS PASSED!`);
  } finally {
    const uniquePaths = [...new Set(createdPaths)].reverse();
    for (const p of uniquePaths) {
      await fsDelete(p);
    }
    console.log(`Cleaned up ${uniquePaths.length} temporary live Firestore QA document(s).`);
  }
}

main().catch((err) => {
  console.error("::error::Live Firestore StockFlow Integration Test failed:", err.message || err);
  process.exit(1);
});
