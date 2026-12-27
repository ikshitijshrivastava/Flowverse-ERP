#!/usr/bin/env node
/**
 * FlowVerse RetailFlow + StockFlow ACTUAL LIVE FIRESTORE End-to-End POS Test Suite (v29.0.0)
 * Executes real database transactions against `flowverse-erp` Firestore inside `qa_retail_smoke`:
 *   1. Seeds Store, Barcode SKU & Promotion + Receives Supplier Purchase GRN (+40 units into StockFlow)
 *   2. Scans Barcode -> Settles POS Bill (2 billed + 1 FREE = -3 StockFlow -> 37 left, Loyalty +2 pts, Split Cash+UPI)
 *      + Proves Duplicate Bill Rejection & Concurrent Stale StockFlow Write Rejection!
 *   3. Executes Live Sales Return & Exchange (+1 returned -> 38 left) + Locks Immutable Daily Cash Close Z-Report
 *      (verifies Duplicate Z-Report Rejection) + Verifies GSTN & Tally XML on live read-back docs, then cleans up!
 */
import assert from "node:assert/strict";
import { createServiceAccountJwt } from "./deploy-firestore-rules.mjs";
import * as rt from "../retail/retail-engine.js";
import * as sf from "../stock/stock-engine.js";

const FS_API = "https://firestore.googleapis.com/v1";
const TEST_ORG = "qa_retail_smoke";

function toFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === "object") {
    const fields = {};
    for (const [k, val] of Object.entries(v)) { if (val !== undefined) fields[k] = toFsVal(val); }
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
    console.log("Skipping live Firestore RetailFlow test (FIREBASE_SERVICE_ACCOUNT not set locally).");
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
    console.log(`  ✔ [LIVE RETAIL+STOCKFLOW PASS] ${name}`);
  }

  console.log(`=== Running ACTUAL LIVE FIRESTORE RetailFlow POS End-to-End Tests (${projectId} / ${TEST_ORG}) ===`);
  const tag = Date.now().toString(36);
  const sfItemPath = `sf_orgs/${TEST_ORG}/items/it_${tag}`;
  const purPath = `rt_orgs/${TEST_ORG}/purchases/grn_${tag}`;
  const billPath = `rt_orgs/${TEST_ORG}/bills/rtb_${tag}`;
  const payPath = `rt_orgs/${TEST_ORG}/payment_ledger/pay_${tag}`;
  const cusPath = `rt_orgs/${TEST_ORG}/customers/cus_9999900001`;
  const rtnPath = `rt_orgs/${TEST_ORG}/returns/rtrn_${tag}`;
  const zPath = `rt_orgs/${TEST_ORG}/day_closes/zrep_${tag}`;

  try {
    // 1. Seed Barcode SKU & Receive Supplier Purchase GRN (+40 units into StockFlow WH-MAIN)
    await step("1. Seed Barcode SKU & Live Purchase GRN (+40 units into StockFlow WH-MAIN)", async () => {
      assert.equal((await fsPut(sfItemPath, { id: `it_${tag}`, sku: `QA-BISC-${tag.toUpperCase()}`, barcode: `89099${tag.slice(-6)}`, name: "QA Butter Cookies", gstRate: 18, purchaseRate: 70, saleRate: 118, trackingMode: "NONE", valuationMethod: "WEIGHTED_AVG", warehouseStock: {}, totalStockQty: 0, avgUnitCost: 70, stockValueInr: 0 })).ok, true);
      const liveSf = await fsGet(sfItemPath);
      const mov = sf.applyStockMovementToItem({ item: liveSf, warehouseId: "WH-MAIN", txnType: "PURCHASE", qty: 40, unitCost: 70 });
      assert.equal(mov.ok, true);
      const c1 = await fsCommit([
        { currentDocument: { updateTime: liveSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: mov.warehouseStock, totalStockQty: mov.nextTotalQty, stockValueInr: mov.stockValueInr }))(liveSf)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${purPath}`, fields: toFsVal({ id: `grn_${tag}`, idempotencyKey: `grn_${tag}`, docNo: `GRN-${tag}`, status: "POSTED", grandTotalInr: 3304 }).mapValue.fields } }
      ]);
      assert.equal(c1.ok, true, fmtErr("Retail GRN commit", c1));
      createdPaths.push(purPath);
    });

    // 2. Barcode Lookup -> POS Checkout (Buy-2-Get-1 = -3 StockFlow -> 37 left, Split Cash+UPI, Loyalty) + Duplicate & Concurrency Rejections
    await step("2. Live Barcode Scan -> Atomic POS Bill (-3 StockFlow, Split Payment, Loyalty) + Duplicate & Stale Rejections", async () => {
      const liveSf = await fsGet(sfItemPath);
      const staleSf = await fsGet(sfItemPath);
      const found = rt.findItemByBarcodeOrSku(liveSf.barcode, [liveSf]);
      assert.equal(found?.id, liveSf.id, "Barcode lookup failed on live Firestore SKU");

      const ev = rt.computeRetailCartTotals({
        cartLines: [{ ...found, itemId: found.id, qty: 2, unitPrice: 118 }],
        promotions: [{ name: "B2G1", promoType: "BUY_X_GET_Y", sku: "ALL", minQty: 2, buyQty: 2, freeQty: 1, active: true }],
        taxInclusive: true
      });
      assert.equal(ev.valid, true);
      assert.equal(ev.grandTotal, 236);
      assert.equal(ev.lines[0].stockOutQty, 3);

      const pay = rt.validateRetailPayment({ paymentMode: "SPLIT", grandTotal: 236, splitCash: 100, splitUpi: 136, splitCard: 0 });
      assert.equal(pay.valid, true);

      const sfOut = sf.applyStockMovementToItem({ item: liveSf, warehouseId: "WH-MAIN", txnType: "RETAIL_SYNC", qty: 3, allowNegativeStock: false });
      assert.equal(sfOut.ok, true);
      assert.equal(sfOut.nextWhQty, 37);

      const c2 = await fsCommit([
        { currentDocument: { exists: false }, update: { name: `${docBase}/${billPath}`, fields: toFsVal({ id: `rtb_${tag}`, idempotencyKey: `rtb_${tag}`, billNo: `RT-${tag}`, storeId: "WH-MAIN", dateStr: "2026-12-27", status: "SETTLED", ...ev, paymentMode: "SPLIT", paymentBreakdown: pay.breakdown }).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${payPath}`, fields: toFsVal({ id: `pay_${tag}`, billId: `rtb_${tag}`, amountInr: 236, paymentMode: "SPLIT", paymentBreakdown: pay.breakdown }).mapValue.fields } },
        { currentDocument: { updateTime: liveSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: sfOut.warehouseStock, totalStockQty: sfOut.nextTotalQty, stockValueInr: sfOut.stockValueInr }))(liveSf)).mapValue.fields } },
        { update: { name: `${docBase}/${cusPath}`, fields: toFsVal({ id: "cus_9999900001", phone: "9999900001", name: "QA Shopper", pointsBalance: ev.loyaltyPointsEarned }).mapValue.fields } }
      ]);
      assert.equal(c2.ok, true, fmtErr("POS checkout commit", c2));
      createdPaths.push(billPath, payPath, cusPath);

      // Duplicate bill MUST fail!
      assert.equal((await fsPut(billPath, { id: `rtb_${tag}`, status: "SETTLED" }, false)).ok, false, "Duplicate POS bill must fail precondition!");
      // Stale concurrent StockFlow write MUST fail!
      assert.equal((await fsCommit([{ currentDocument: { updateTime: staleSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal({ totalStockQty: 999 }).mapValue.fields } }])).ok, false, "Stale concurrent StockFlow write must fail!");
    });

    // 3. Live Sales Return (+1 restock -> 38 left) + Immutable Daily Cash Close Z-Report + GSTN/Tally Verification
    await step("3. Live Sales Return (+1 Restock -> 38 left), Immutable Daily Cash Close Z-Report & GSTN/Tally Check", async () => {
      const [liveBill, liveSf] = await Promise.all([fsGet(billPath), fsGet(sfItemPath)]);
      const retCalc = rt.computeRetailReturnOrExchange({ originalBill: liveBill, returnItemId: liveSf.id, returnQty: 1, condition: "SALEABLE" });
      assert.equal(retCalc.valid, true);
      assert.equal(retCalc.refundToCustomerInr, 118);

      const sfIn = sf.applyStockMovementToItem({ item: liveSf, warehouseId: "WH-MAIN", txnType: "SALES_RETURN", qty: 1 });
      assert.equal(sfIn.nextWhQty, 38);

      const c3 = await fsCommit([
        { currentDocument: { updateTime: liveSf._updateTime }, update: { name: `${docBase}/${sfItemPath}`, fields: toFsVal((({ _updateTime, ...c }) => ({ ...c, warehouseStock: sfIn.warehouseStock, totalStockQty: sfIn.nextTotalQty }))(liveSf)).mapValue.fields } },
        { currentDocument: { exists: false }, update: { name: `${docBase}/${rtnPath}`, fields: toFsVal({ id: `rtrn_${tag}`, storeId: "WH-MAIN", dateStr: "2026-12-27", refundMode: "CASH", ...retCalc }).mapValue.fields } }
      ]);
      assert.equal(c3.ok, true, fmtErr("Sales return commit", c3));
      createdPaths.push(rtnPath);

      // Daily Cash Close Z-Report (Opening ₹1000 + Cash Sales ₹100 - Cash Refund ₹118 = Expected ₹982)
      const liveRtn = await fsGet(rtnPath);
      const z = rt.computeDailyCashClose({ storeId: "WH-MAIN", dateStr: "2026-12-27", openingFloatInr: 1000, countedCashInr: 982, bills: [liveBill], returns: [liveRtn] });
      assert.equal(z.expectedDrawerCashInr, 982);
      assert.equal(z.varianceStatus, "EXACT_MATCH");

      assert.equal((await fsPut(zPath, { id: `zrep_${tag}`, ...z }, false)).ok, true);
      // Duplicate Z-Report MUST fail!
      assert.equal((await fsPut(zPath, { id: `zrep_${tag}`, ...z }, false)).ok, false, "Duplicate Z-Report must fail!");

      const finalSf = await fsGet(sfItemPath);
      assert.equal(finalSf.warehouseStock["WH-MAIN"], 38);
      assert.equal(rt.buildRetailGstnExports([liveBill], "29AABCR1234F1Z5").ready, true);
      assert.ok(rt.buildRetailTallyXml({ companyName: "QA Retail", bills: [liveBill], purchases: [] }).includes(`RT-${tag}`));
    });

    console.log(`\n✔ ALL ${passed}/3 ACTUAL LIVE FIRESTORE RETAILFLOW POS END-TO-END TESTS PASSED!`);
  } finally {
    const uniq = [...new Set(createdPaths)].reverse();
    for (const p of uniq) await fsDelete(p);
    console.log(`Cleaned up ${uniq.length} temporary live Firestore RetailFlow QA document(s).`);
  }
}

main().catch((err) => {
  console.error("::error::Live Firestore RetailFlow Test failed:", err.message || err);
  process.exit(1);
});
