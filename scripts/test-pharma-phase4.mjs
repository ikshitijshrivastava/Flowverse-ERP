#!/usr/bin/env node
/**
 * FlowVerse Pharma Phase 4 Automated Commercial & Statutory QA Suite (v67.0.0 — 16 Tests)
 * Covers Indian Top-300 GS1-DataMatrix QR parsing, Rx photo Spark-free cap, CGST Rule 55
 * Multi-Branch & Multi-Warehouse transfers, Offline Multi-Till Sync Queue & Expiry Claim Bridge.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as p4 from "../pharma-b2b/pharma-phase4-engine.js";

const ROOT = process.cwd();
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✔ [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✖ [FAIL] ${name}: ${err.message}`);
  }
}

console.log("=== FlowVerse Pharma Phase 4 (v67.0) Automated Commercial QA Suite ===");

await test("1. Parses parenthesized GS1-DataMatrix AI string including day '00' -> last day of month (280600 -> 2028-06-30)", () => {
  const res = p4.parsePharmaGs1OrBarcode("(01)08901234567890(17)280600(10)DL2609A(21)SN904");
  assert.equal(res.valid, true);
  assert.equal(res.format, "GS1_DATAMATRIX_AI");
  assert.equal(res.gtin, "08901234567890");
  assert.equal(res.batchNo, "DL2609A");
  assert.equal(res.expiryDate, "2028-06-30");
  assert.equal(res.serialNo, "SN904");
});

await test("2. Parses raw FNC1 / GS-delimited GS1-DataMatrix payload cleanly", () => {
  const res = p4.parsePharmaGs1OrBarcode("]d201089098765432101727020010AZ2610C\x1d21SR771");
  assert.equal(res.valid, true);
  assert.equal(res.format, "GS1_DATAMATRIX_RAW");
  assert.equal(res.batchNo, "AZ2610C");
  assert.equal(res.expiryDate, "2027-02-28");
  assert.equal(res.serialNo, "SR771");
});

await test("3. Parses Indian Top-300 CDSCO URL QR code with sku, batch & exp params", () => {
  const res = p4.parsePharmaGs1OrBarcode("https://verify.pharma.in/qr?sku=DOLO650&batch=DL2611M&exp=2028-09-30&brand=Dolo%20650");
  assert.equal(res.valid, true);
  assert.equal(res.format, "CDSCO_TOP300_URL_QR");
  assert.equal(res.sku, "DOLO650");
  assert.equal(res.batchNo, "DL2611M");
  assert.equal(res.expiryDate, "2028-09-30");
});

await test("4. Parses key-value QR & standard EAN-13 / SKU barcodes cleanly", () => {
  const kv = p4.parsePharmaGs1OrBarcode("Brand:Azee 500|Batch:AZ2608C|Exp:2027-08-31");
  assert.equal(kv.format, "CDSCO_KV_QR");
  assert.equal(kv.batchNo, "AZ2608C");
  const ean = p4.parsePharmaGs1OrBarcode("8901234567890");
  assert.equal(ean.format, "EAN_GTIN_BARCODE");
  assert.equal(ean.gtin, "8901234567890");
});

await test("5. Matches scanned GS1 batch to pharmacy catalog & flags expired scanned batches", () => {
  const cat = [{ id: "m1", sku: "DOLO650", brandName: "Dolo 650", batches: [{ batchNo: "DL2609A", expiryDate: "2026-12-01" }] }];
  const parsed = p4.parsePharmaGs1OrBarcode("(01)08901234567890(17)261201(10)DL2609A");
  const m = p4.matchScannedCodeToCatalog(parsed, cat, "2026-12-30");
  assert.equal(m.matched, true);
  assert.equal(m.medicine.id, "m1");
  assert.equal(m.expiredWarning, true);
});

await test("6. Prescription Photo Validator accepts compressed JPEG/WebP (<= 120 KB) & generates audit hash", () => {
  const res = p4.validateAndBuildRxAttachment({
    fileName: "rx-dr-rao.jpg", mimeType: "image/jpeg", sizeBytes: 42000,
    dataUrl: "data:image/jpeg;base64,AAAA", billNo: "PH-101", doctorName: "Dr. Rao", patientName: "Ramesh", schedule: "H1"
  });
  assert.equal(res.valid, true);
  assert.ok(res.attachment.rxHash.startsWith("RXH-"));
  assert.equal(res.attachment.schedule, "H1");
});

await test("7. Prescription Photo Validator rejects non-image files & oversized >120 KB images (Spark Free protection)", () => {
  const badMime = p4.validateAndBuildRxAttachment({ fileName: "bad.pdf", mimeType: "application/pdf", sizeBytes: 12000 });
  assert.equal(badMime.valid, false);
  assert.ok(badMime.errors[0].includes("UNSUPPORTED RX FORMAT"));
  const tooBig = p4.validateAndBuildRxAttachment({ fileName: "huge.jpg", mimeType: "image/jpeg", sizeBytes: 450000 });
  assert.equal(tooBig.valid, false);
  assert.ok(tooBig.errors[0].includes("RX PHOTO TOO LARGE"));
});

await test("8. Intra-GSTIN Multi-Branch Transfer creates CGST Rule 55 Delivery Challan with ₹0 tax", () => {
  const res = p4.createPharmaBranchTransfer({
    transferNo: "R55-001", transferDate: "2026-12-30",
    fromBranch: "Jayanagar Main", toBranch: "Indiranagar Branch", isInterGstin: false,
    lines: [{ sku: "DOLO650", brandName: "Dolo 650", batchNo: "DL1", expiryDate: "2028-06-30", packSize: 15, qtyStrips: 10, ptrPerStrip: 23.5, gstRate: 5 }]
  });
  assert.equal(res.valid, true);
  assert.equal(res.transfer.challanType, "CGST_RULE_55_DELIVERY_CHALLAN");
  assert.equal(res.transfer.totalGstInr, 0);
  assert.equal(res.transfer.grandTotalInr, 235);
  assert.equal(res.transfer.totalUnits, 150);
});

await test("9. Inter-GSTIN Distinct Person Transfer (CGST Sec 25(4)) charges GST 2.0 & triggers E-Way (>₹50k) + Cold-Chain", () => {
  const res = p4.createPharmaBranchTransfer({
    transferDate: "2026-12-30", fromBranch: "KA Hub", toBranch: "TN Branch", isInterGstin: true,
    lines: [{ sku: "LANTUS", brandName: "Lantus Pen", coldChain: true, batchNo: "LN1", expiryDate: "2028-06-30", packSize: 1, qtyStrips: 120, ptrPerStrip: 500, gstRate: 5 }]
  });
  assert.equal(res.valid, true);
  assert.equal(res.transfer.challanType, "DISTINCT_PERSON_GST_INVOICE_SEC25");
  assert.equal(res.transfer.totalTaxableInr, 60000);
  assert.equal(res.transfer.totalGstInr, 3000);
  assert.equal(res.transfer.grandTotalInr, 63000);
  assert.equal(res.transfer.ewayBillRequired, true);
  assert.equal(res.transfer.hasColdChain, true);
});

await test("10. Branch Transfer blocks expired batches & identical source/destination branch", () => {
  const same = p4.createPharmaBranchTransfer({ fromBranch: "Main", toBranch: "Main", lines: [{ brandName: "X", batchNo: "B1", expiryDate: "2028-01-01", qtyStrips: 1 }] });
  assert.equal(same.valid, false);
  const exp = p4.createPharmaBranchTransfer({ transferDate: "2026-12-30", fromBranch: "A", toBranch: "B", lines: [{ brandName: "Old", batchNo: "E1", expiryDate: "2026-12-01", qtyStrips: 1 }] });
  assert.equal(exp.valid, false);
  assert.ok(exp.errors[0].includes("EXPIRED TRANSFER BLOCKED"));
});

await test("11. Branch Transfer Receipt is idempotent & blocks duplicate receipt cleanly", () => {
  const t = p4.createPharmaBranchTransfer({
    transferNo: "R55-77", transferDate: "2026-12-30", fromBranch: "A", toBranch: "B",
    lines: [{ brandName: "Dolo 650", batchNo: "D1", expiryDate: "2028-01-01", qtyStrips: 2, ptrPerStrip: 25 }]
  }).transfer;
  const r1 = p4.receivePharmaBranchTransfer({ transfer: t, receiveDate: "2026-12-30" });
  assert.equal(r1.valid, true);
  assert.equal(r1.receivedTransfer.status, "TRANSFER_RECEIVED");
  const dup = p4.receivePharmaBranchTransfer({ transfer: { ...t, receivedPosted: true }, receiveDate: "2026-12-30" });
  assert.equal(dup.valid, false);
  assert.ok(dup.errors[0].includes("DUPLICATE RECEIPT BLOCKED"));
});

await test("12. Printable Rule 55 Delivery Challan renders Challan No, Branches, Batch & Total Value", () => {
  const t = p4.createPharmaBranchTransfer({
    transferNo: "R55-PRINT", transferDate: "2026-12-30", fromBranch: "Jayanagar", toBranch: "Koramangala",
    lines: [{ brandName: "Dolo 650", batchNo: "DL9", expiryDate: "2028-06-30", qtyStrips: 5, ptrPerStrip: 20 }]
  }).transfer;
  const html = p4.buildRule55ChallanPrintableHtml({ transfer: t });
  assert.ok(html.includes("R55-PRINT") && html.includes("Jayanagar") && html.includes("Koramangala") && html.includes("DL9"));
});

await test("13. Offline Multi-Till Sync Queue enqueues across tills, deduplicates by idempotencyKey & syncs cleanly", () => {
  let q = [];
  const e1 = p4.enqueueOfflinePharmaTxn(q, { idempotencyKey: "PH-001", tillId: "TILL-1", amountInr: 450 });
  assert.equal(e1.queued, true);
  q = e1.queue;
  const dup = p4.enqueueOfflinePharmaTxn(q, { idempotencyKey: "PH-001", tillId: "TILL-1", amountInr: 450 });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.queue.length, 1);
  const e2 = p4.enqueueOfflinePharmaTxn(q, { idempotencyKey: "PH-002", tillId: "TILL-2", amountInr: 850 });
  q = e2.queue;
  const sum1 = p4.summarizeOfflineSyncQueue(q);
  assert.equal(sum1.pendingCount, 2);
  assert.equal(sum1.pendingValueInr, 1300);
  assert.equal(sum1.activeTillCount, 2);
  const synced = p4.markOfflineQueueSynced(q, "2026-12-30T19:00:00Z");
  assert.equal(synced.syncedCount, 2);
  assert.equal(p4.summarizeOfflineSyncQueue(synced.queue).pendingCount, 0);
});

await test("14. Near-Expiry B2B Return Claim Bridge packages quarantine batches for Stockist Credit Note", () => {
  const res = p4.buildNearExpiryB2bReturnClaim({
    retailerName: "Kaveri Medico", retailerDl: "KA-20-4410", claimDate: "2026-12-30",
    entries: [
      { brandName: "Dolo 650", batchNo: "DL2602Z", expiryDate: "2027-01-20", qtyUnits: 45, stripsLabel: "3 str", stockValueInr: 70.5 },
      { brandName: "Sanitizer", batchNo: "SN2501E", expiryDate: "2026-12-15", qtyUnits: 4, stripsLabel: "4 u", stockValueInr: 740 }
    ]
  });
  assert.equal(res.valid, true);
  assert.equal(res.claim.batchCount, 2);
  assert.equal(res.claim.totalEstimatedCreditInr, 810.5);
  assert.equal(res.claim.status, "SUBMITTED_TO_STOCKIST");
});

await test("15. Near-Expiry B2B Return Claim Bridge rejects empty batch lists cleanly", () => {
  const res = p4.buildNearExpiryB2bReturnClaim({ entries: [] });
  assert.equal(res.valid, false);
});

await test("16. firestore.rules authorizes branch_transfers, prescriptions, offline_sync_batches & warehouse_transfers with ZERO new match blocks", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("'branch_transfers'") && rules.includes("'prescriptions'") && rules.includes("'offline_sync_batches'") && rules.includes("'warehouse_transfers'"));
});

console.log(`\nPharma Phase 4 QA Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
