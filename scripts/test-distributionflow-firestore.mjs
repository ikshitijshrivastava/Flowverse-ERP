#!/usr/bin/env node
/**
 * FlowVerse DistributionFlow + StockFlow ACTUAL LIVE FIRESTORE End-to-End DMS Test Suite (v28.0.0)
 * Executes a real Principal -> Distributor -> StockFlow -> Retailer workflow against `flowverse-erp` Firestore
 * inside non-reserved `qa_dms_smoke`, testing Primary GRN, Buy-10-Get-1 Secondary Fulfilment,
 * Duplicate & Concurrent Stale Write Rejections, Collection Reconciliation (Duplicate UTR rejection),
 * Expired Return -> Principal Claim, and Tally/SAP output on live docs, then cleans up automatically!
 */
import assert from "node:assert/strict";
import { createServiceAccountJwt } from "./deploy-firestore-rules.mjs";
import * as dms from "../distribution/dms-engine.js";
import * as intg from "../distribution/dms-integrations.js";
import * as sf from "../stock/stock-engine.js";

const FS_API = "https://firestore.googleapis.com/v1";
const TEST_ORG = "qa_dms_smoke";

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

async function safeJson(res) {
  const raw = await res.text();
  let body = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = { raw }; }
  return { status: res.status, ok: res.ok, body, raw };
}

function fmtErr(label, r) {
  return `${label} failed (HTTP ${r?.status}): ${r?.body?.error?.message || r?.raw || ""}`;
}

async function getBearer(sa) {
  const { jwt, tokenUri } = createServiceAccountJwt(sa);
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }).toString()
  });
  const parsed = await safeJson(res);
  if (!parsed.ok || !parsed.body?.access_token) throw new Error(fmtErr("OAuth2", parsed));
  return parsed.body.access_token;
}

async function main() {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT || "";
  if (!rawSa.trim()) {
    console.log("Skipping live Firestore DistributionFlow test (FIREBASE_SERVICE_ACCOUNT not set locally).");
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
    const parsed = await safeJson(res);
    if (parsed.ok) createdPaths.push(relPath);
    return parsed;
  }

  async function fsGet(relPath) {
    const res = await fetch(`${FS_API}/${docBase}/${relPath}`, { headers: { Authorization: `Bearer ${token}` } });
    const parsed = await safeJson(res);
    return parsed.ok ? fromFsDoc(parsed.body) : null;
  }

  async function fsCommit(writes) {
    const res = await fetch(`${FS_API}/${docBase}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
    return await safeJson(res);
  }

  async function fsDelete(relPath) {
    await fetch(`${FS_API}/${docBase}/${relPath}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }

  let passed = 0;
  async function step(name, fn) {
    await fn();
    passed += 1;
    console.log(`  ✔ [LIVE DMS+STOCKFLOW PASS] ${name}`);
  }

  console.log(`=== Running ACTUAL LIVE FIRESTORE DistributionFlow End-to-End Tests (${projectId} / ${TEST_ORG}) ===`);
  const tag = Date.now().toString(36);
  const prPath = `df_orgs/${TEST_ORG}/principals/pr_${tag}`;
  const retPath = `df_orgs/${TEST_ORG}/retailers/ret_${tag}`;
  const sfItemPath = `sf_orgs/${TEST_ORG}/items/it_${tag}`;
  const poPath = `df_orgs/${TEST_ORG}/primary_orders/po_${tag}`;
  const soPath = `df_orgs/${TEST_ORG}/secondary_orders/so_${tag}`;
  const sfGrnLed = `sf_orgs/${TEST_ORG}/stock_ledger/sl_grn_${tag}`;
  const sfSoLed = `sf_orgs/${TEST_ORG}/stock_ledger/sl_so_${tag}`;
  const colPath = `df_orgs/${TEST_ORG}/collection_ledger/col_utr_${tag}`;
  const clmPath = `df_orgs/${TEST_ORG}/claims/clm_${tag}`;

  try {
    // 1. Seed Principal, Retailer & StockFlow SKU (0 opening stock)
    await step("1. Seed live Principal, Retailer & StockFlow SKU", async () => {
      assert.equal((await fsPut(prPath, { id: `pr_${tag}`, name: "QA Principal Foods", brand: "QA Brand", outstandingApInr: 0 })).ok, true);
      assert.equal((await fsPut(retPath, { id: `ret_${tag}`, code: "QA-R1", name: "QA Balaji Kirana", creditLimitInr: 50000, outstandingArInr: 0 })).ok, true);
      assert.equal((await fsPut(sfItemPath, { id: `it_${tag}`, sku: `QA-MANGO-${tag.toUpperCase()}`, name: "QA Mango 1L", unit: "Case", gstRate: 12, purchaseRate: 400, saleRate: 500, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", warehouseStock: {}, totalStockQty: 0, avgUnitCost: 400, stockValueInr: 0 })).ok, true);
    });

    // 2. Primary GRN (+100 Cases into live StockFlow WH-MAIN + Principal AP ₹44,800) + Duplicate Rejection
    await step("2. Live Primary GRN (+100 into StockFlow WH-MAIN & Principal AP) + Duplicate GRN Rejection", async () => {
      const liveSf = await fsGet(sfItemPath);
      const mov = sf.applyStockMovementToItem({ item: liveSf, warehouseId: "WH-MAIN", txnType: "PURCHASE", qty: 100, unitCost: 400 });
      assert.equal(mov.ok, true);
      const c1 = await fsCommit([
        { currentDocument: { exists: false }, update: { name: `${docBase}/${poPath}`, fields: toFsVal({ id: `po_${tag}`, idempotencyKey: `po_${tag}`, docNo: `PO-${tag}`, principalId: `pr_${tag}`, status: "RECEIVED_GRN", grandTotalInr: 44800, dateStr: "2026-12-27", lines: [{ sku: liveSf.sku, qty: 100 }] }).mapValue.fields } },
        { currentDocument: { updateTime: liveSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, stockValueInr: mov.stockValueInr }))(liveSf)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${sfGrnLed}`, fields: toFsVal({ itemId: liveSf.id, warehouseId: "WH-MAIN", qtyIn: 100, qtyOut: 0, balanceAfter: 100 }).mapValue.fields } },
        { update: { name: `${docBase}/${prPath}`, fields: toFsVal({ id: `pr_${tag}`, name: "QA Principal Foods", brand: "QA Brand", outstandingApInr: 44800 }).mapValue.fields } }
      ]);
      assert.equal(c1.ok, true, fmtErr("Primary GRN commit", c1));
      createdPaths.push(poPath, sfGrnLed);

      // Duplicate Primary PO/GRN MUST fail!
      const dupPo = await fsPut(poPath, { id: `po_${tag}`, status: "RECEIVED_GRN" }, false);
      assert.equal(dupPo.ok, false, "Duplicate PO/GRN must fail precondition!");
    });

    // 3. Secondary Fulfilment (10 billed + 1 FREE = -11 from live StockFlow -> 89 left!) + Stale Concurrency Rejection
    await step("3. Live Secondary Order + Buy-10-Get-1 Free (-11 from StockFlow -> 89 left) + Concurrency Rejection", async () => {
      const liveSf = await fsGet(sfItemPath);
      const staleSf = await fsGet(sfItemPath);
      const liveRet = await fsGet(retPath);
      const ev = dms.evaluateOrderLineWithSchemes({
        item: liveSf, qty: 10, unitRate: 500, extraDiscountPct: 0,
        schemes: [{ name: "Buy 10 Get 1 Free", schemeType: "BUY_X_GET_Y", sku: "ALL", minQty: 10, buyQty: 10, freeQty: 1, active: true }]
      });
      assert.equal(ev.valid, true);
      assert.equal(ev.freeQty, 1);
      assert.equal(ev.totalStockOutQty, 11);

      const sfOut = sf.applyStockMovementToItem({ item: liveSf, warehouseId: "WH-MAIN", txnType: "DIST_SYNC", qty: ev.totalStockOutQty, allowNegativeStock: false });
      assert.equal(sfOut.ok, true);
      assert.equal(sfOut.nextWhQty, 89);

      const c2 = await fsCommit([
        { currentDocument: { updateTime: liveSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: sfOut.warehouseStock, totalStockQty: sfOut.nextTotalQty, stockValueInr: sfOut.stockValueInr }))(liveSf)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${soPath}`, fields: toFsVal({ id: `so_${tag}`, idempotencyKey: `so_${tag}`, docNo: `SO-${tag}`, retailerId: liveRet.id, retailerCode: "QA-R1", retailerName: liveRet.name, status: "FULFILLED", dateStr: "2026-12-27", grandTotalInr: ev.grandTotalInr, paidAmountInr: 0, balanceDueInr: ev.grandTotalInr, schemeValueInr: ev.schemeValueInr, lines: [ev] }).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${sfSoLed}`, fields: toFsVal({ itemId: liveSf.id, warehouseId: "WH-MAIN", qtyIn: 0, qtyOut: 11, balanceAfter: 89 }).mapValue.fields } },
        { update: { name: `${docBase}/${retPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, outstandingArInr: ev.grandTotalInr }))(liveRet)).mapValue.fields } }
      ]);
      assert.equal(c2.ok, true, fmtErr("Secondary Fulfilment commit", c2));
      createdPaths.push(soPath, sfSoLed);

      // Concurrent stale StockFlow write MUST be rejected!
      const stale = await fsCommit([{ currentDocument: { updateTime: staleSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal({ totalStockQty: 999 }).mapValue.fields } }]);
      assert.equal(stale.ok, false, "Stale concurrent DMS StockFlow write must be rejected!");
    });

    // 4. Live Collection (Duplicate UTR Guard) + Expired Return Claim + Principal Dashboard & Tally/SAP Check
    await step("4. Live Collection (Duplicate UTR Guard), Expired Return Claim, Principal Dashboard & Tally/SAP", async () => {
      const liveRet = await fsGet(retPath);
      const liveSo = await fsGet(soPath);
      const colChk = dms.validateCollectionReconciliation({ retailer: liveRet, amountInr: 3000, targetOrder: liveSo });
      assert.equal(colChk.valid, true);

      const cCol = await fsPut(colPath, { id: `col_utr_${tag}`, utr: `UTR-${tag}`, retailerName: liveRet.name, mode: "UPI", amountInr: 3000, dateStr: "2026-12-27" }, false);
      assert.equal(cCol.ok, true, fmtErr("Collection write", cCol));
      // Duplicate UTR MUST fail!
      assert.equal((await fsPut(colPath, { id: `col_utr_${tag}`, amountInr: 3000 }, false)).ok, false, "Duplicate UTR must fail!");

      // Expired Return -> Principal Claim (never restocks StockFlow: stock remains 89!)
      const liveSf = await fsGet(sfItemPath);
      const expCalc = dms.computeSalesReturnAndClaim({ item: liveSf, qty: 2, returnType: "EXPIRED" });
      assert.equal(expCalc.restockToSaleable, false);
      assert.equal((await fsPut(clmPath, { id: `clm_${tag}`, idempotencyKey: `clm_${tag}`, principalId: `pr_${tag}`, status: "OPEN", claimAmountInr: expCalc.claimCostInr })).ok, true);

      // Final live read-back verification!
      const [fPr, fPo, fSo, fSf, fClm] = await Promise.all([fsGet(prPath), fsGet(poPath), fsGet(soPath), fsGet(sfItemPath), fsGet(clmPath)]);
      assert.equal(fSf.warehouseStock["WH-MAIN"], 89, "Final StockFlow WH-MAIN must remain 89");
      const dash = dms.computePrincipalDashboard({ principals: [fPr], primaryOrders: [fPo], secondaryOrders: [fSo], retailers: [liveRet], items: [fSf], claims: [fClm] });
      assert.equal(dash.primarySalesInr, 44800);
      assert.equal(dash.secondarySalesInr, 5600);
      assert.equal(dash.pendingClaimsInr, 800);

      const xml = intg.buildDmsTallyXml({ companyName: "QA Dist", principals: [fPr], retailers: [liveRet], primaryOrders: [fPo], secondaryOrders: [fSo], collections: [{ utr: `UTR-${tag}`, dateStr: "2026-12-27", retailerName: liveRet.name, mode: "UPI", amountInr: 3000 }] });
      assert.ok(xml.includes("QA Principal Foods") && xml.includes("QA Balaji Kirana"));
      const sap = intg.buildDmsSapPack({ salesOrg: "IN10", plantCode: "IN01", retailers: [liveRet], primaryOrders: [fPo], secondaryOrders: [fSo] });
      assert.equal(sap.counts.movements, 2);
    });

    console.log(`\n✔ ALL ${passed}/4 ACTUAL LIVE FIRESTORE DISTRIBUTIONFLOW END-TO-END TESTS PASSED!`);
  } finally {
    const uniq = [...new Set(createdPaths)].reverse();
    for (const p of uniq) await fsDelete(p);
    console.log(`Cleaned up ${uniq.length} temporary live Firestore DMS QA document(s).`);
  }
}

main().catch((err) => {
  console.error("::error::Live Firestore DistributionFlow Test failed:", err.message || err);
  process.exit(1);
});
