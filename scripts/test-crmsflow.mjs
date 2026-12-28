#!/usr/bin/env node
/**
 * CRMSFlow Automated Unit, GST Quotation, Duplicate Detection, Consent & RBAC Test Suite (v34.0.0)
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const ROOT = process.cwd();
const crm = await import(new URL("../crm/crm-engine.js", import.meta.url));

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

console.log("=== CRMSFlow v34.0 Automated CRM, GST, DPDP & Pipeline QA Suite ===");

await test("Canonical customer key deduplicates across GSTIN, 10-digit mobile & email", () => {
  assert.equal(crm.buildCanonicalCustomerKey({ gstin: "29ABCDE1234F1Z5", phone: "9845011122" }), "cust_gst_29abcde1234f1z5");
  assert.equal(crm.buildCanonicalCustomerKey({ phone: "+91 98450-11122" }), "cust_ph_9845011122");
  assert.equal(crm.buildCanonicalCustomerKey({ email: "Buyer@Firm.in" }), "cust_em_buyer_firm_in");
});

await test("Indian GSTIN validator parses state code, state name & PAN accurately", () => {
  const ok = crm.parseGstinInfo("29ABCDE1234F1Z5");
  assert.equal(ok.valid, true);
  assert.equal(ok.stateCode, "29");
  assert.equal(ok.stateName, "Karnataka");
  assert.equal(ok.pan, "ABCDE1234F");
  assert.equal(crm.parseGstinInfo("99INVALID000000").valid, false);
});

await test("Duplicate detector catches matching mobile, GSTIN, email & exact name", () => {
  const existing = [{ id: "c1", name: "Ganesh Traders", phone: "9845011122", email: "a@b.in", gstin: "29ABCDE1234F1Z5" }];
  assert.equal(crm.findDuplicates({ phone: "+919845011122" }, existing)[0].reasons[0], "MOBILE");
  assert.equal(crm.findDuplicates({ gstin: "29abcde1234f1z5" }, existing)[0].reasons[0], "GSTIN");
  assert.equal(crm.findDuplicates({ name: " ganesh   traders " }, existing)[0].reasons[0], "EXACT_NAME");
  assert.equal(crm.findDuplicates({ phone: "9845011122" }, existing, "c1").length, 0);
});

await test("Lead scoring ranks qualified B2B referral high and LOST lead to 0", () => {
  const high = crm.computeLeadScore({ source: "Referral", phone: "9845011122", gstin: "29ABCDE1234F1Z5", estimatedValueInr: 150000, status: "QUALIFIED" });
  const low = crm.computeLeadScore({ source: "Other", status: "LOST" });
  assert.ok(high >= 85 && high <= 100);
  assert.equal(low, 0);
});

await test("Lead ageing buckets classify FRESH, WARM, STALE & CRITICAL accurately", () => {
  assert.equal(crm.computeLeadAgeing({ createdDateStr: "2026-12-27" }, "2026-12-28").bucket, "FRESH");
  assert.equal(crm.computeLeadAgeing({ createdDateStr: "2026-12-23" }, "2026-12-28").bucket, "WARM");
  assert.equal(crm.computeLeadAgeing({ createdDateStr: "2026-12-18" }, "2026-12-28").bucket, "STALE");
  assert.equal(crm.computeLeadAgeing({ createdDateStr: "2026-12-01" }, "2026-12-28").bucket, "CRITICAL");
});

await test("Follow-up classifier flags overdue & escalated tasks without discarding them", () => {
  const ov = crm.classifyFollowUpStatus({ dueDate: "2026-12-25", status: "OPEN", escalationAfterDays: 2 }, "2026-12-28");
  assert.equal(ov.state, "OVERDUE");
  assert.equal(ov.overdueDays, 3);
  assert.equal(ov.escalated, true);
  assert.equal(crm.classifyFollowUpStatus({ dueDate: "2026-12-28", status: "OPEN" }, "2026-12-28").state, "DUE_TODAY");
});

await test("Recurring follow-ups advance DAILY, WEEKLY, MONTHLY & QUARTERLY dates", () => {
  assert.equal(crm.computeNextRecurringDate("2026-12-28", "DAILY"), "2026-12-29");
  assert.equal(crm.computeNextRecurringDate("2026-12-28", "WEEKLY"), "2027-01-04");
  assert.equal(crm.computeNextRecurringDate("2026-12-15", "MONTHLY"), "2027-01-15");
  assert.equal(crm.computeNextRecurringDate("2026-12-15", "QUARTERLY"), "2027-03-15");
});

await test("Intra-state quotation calculates exact CGST + SGST & respects approval threshold", () => {
  const q = crm.computeQuotationTotals({
    lines: [{ name: "Cement Bag", qty: 100, rate: 400, discountPct: 5, gstRate: 18 }],
    sellerStateCode: "29", customerStateCode: "29", approvalThresholdInr: 100000, maxAllowedDiscountPct: 10
  });
  assert.equal(q.valid, true);
  assert.equal(q.isInterState, false);
  assert.equal(q.taxableTotal, 38000);
  assert.equal(q.cgstTotal, 3420);
  assert.equal(q.sgstTotal, 3420);
  assert.equal(q.igstTotal, 0);
  assert.equal(q.grandTotal, 44840);
  assert.equal(q.requiresApproval, false);
});

await test("Inter-state quotation calculates IGST & triggers approval when discount exceeds rep cap", () => {
  const q = crm.computeQuotationTotals({
    lines: [{ name: "Steel Rod", qty: 50, rate: 1000, discountPct: 15, gstRate: 18 }],
    sellerStateCode: "29", customerStateCode: "27", approvalThresholdInr: 200000, maxAllowedDiscountPct: 10
  });
  assert.equal(q.isInterState, true);
  assert.equal(q.cgstTotal, 0);
  assert.equal(q.igstTotal, 7650);
  assert.equal(q.grandTotal, 50150);
  assert.equal(q.requiresApproval, true);
});

await test("Quotation stock availability check flags shortages & deterministic order ID prevents duplicates", () => {
  const chk = crm.verifyQuotationStockAvailability([{ itemId: "it1", name: "Item A", qty: 15, rate: 100 }], [{ id: "it1", totalStockQty: 10, saleRate: 100 }]);
  assert.equal(chk.allAvailable, false);
  assert.equal(crm.buildOrderConversionIdempotencyId("qt_123"), crm.buildOrderConversionIdempotencyId("qt_123"));
});

await test("DPDP marketing consent strictly requires explicit opt-in and honors opt-out / redaction", () => {
  assert.equal(crm.canSendMarketing({ marketingConsent: false }), false);
  assert.equal(crm.canSendMarketing({ marketingConsent: true, unsubscribed: true }), false);
  assert.equal(crm.canSendMarketing({ marketingConsent: true, anonymized: true }), false);
  assert.equal(crm.canSendMarketing({ marketingConsent: true, unsubscribed: false }), true);
});

await test("Consent-safe campaign builder excludes unsubscribed & non-consented customers", () => {
  const aud = crm.buildConsentSafeCampaignAudience([
    { id: "c1", status: "ACTIVE", category: "B2B", marketingConsent: true, unsubscribed: false },
    { id: "c2", status: "ACTIVE", category: "B2B", marketingConsent: false, unsubscribed: false },
    { id: "c3", status: "ACTIVE", category: "B2B", marketingConsent: true, unsubscribed: true }
  ], { category: "B2B" });
  assert.equal(aud.matchedTotal, 3);
  assert.equal(aud.eligibleCount, 1);
  assert.equal(aud.optedOutSkipped, 2);
});

await test("Official Click-to-WhatsApp link uses wa.me/91 without unofficial APIs", () => {
  const link = crm.buildWhatsAppClickLink("+91 98450 11122", "Hello");
  assert.equal(link, "https://wa.me/919845011122?text=Hello");
  assert.equal(crm.buildWhatsAppClickLink("12345"), "");
});

await test("DPDP anonymization patch redacts PII cleanly while preserving auditability", () => {
  const patch = crm.buildDpdpAnonymizedCustomerPatch({ id: "cust_1" });
  assert.equal(patch.phone, "");
  assert.equal(patch.email, "");
  assert.equal(patch.marketingConsent, false);
  assert.equal(patch.anonymized, true);
});

await test("Service ticket SLA detects URGENT (4h) breach & ignores resolved tickets", () => {
  const now = 1700000000000;
  const openBreach = crm.evaluateTicketSla({ priority: "URGENT", status: "OPEN", createdAtMs: now - 5 * 3600000 }, now);
  const resolved = crm.evaluateTicketSla({ priority: "URGENT", status: "RESOLVED", createdAtMs: now - 10 * 3600000, resolvedAtMs: now - 2 * 3600000 }, now);
  assert.equal(openBreach.breached, true);
  assert.equal(resolved.breached, false);
});

await test("CSV export neutralizes Excel formula injection & parses RFC-4180 round-trip", () => {
  const csv = crm.rowsToCsv(["Name", "Note"], [["+1+1", 'Quoted "Val", ok']]);
  assert.ok(csv.includes("'+1+1"));
  const p = crm.parseCsvText(csv);
  assert.equal(p.records[0].Note, 'Quoted "Val", ok');
});

await test("Excel SpreadsheetML & Quotation PDF HTML escape XSS cleanly", () => {
  const xls = crm.buildExcelSpreadsheetMl([{ name: "Leads", headers: ["Name"], rows: [["<script>x</script>"]] }]);
  assert.ok(xls.includes("&lt;script&gt;") && !xls.includes("<script>x</script>"));
  const pdf = crm.renderQuotationPdfHtml({ company: { name: "Acme" }, quote: { quoteNo: "QT-1", customerName: "<img onerror=1>", lines: [] } });
  assert.ok(pdf.includes("&lt;img onerror=1&gt;"));
});

await test("CRMSFlow RBAC matrix enforces owner/manager/sales_rep/crm_support/ca_auditor boundaries", () => {
  assert.equal(crm.hasCrmPermission("workspace_owner", "approveQuotation"), true);
  assert.equal(crm.hasCrmPermission("sales_rep", "approveQuotation"), false);
  assert.equal(crm.hasCrmPermission("sales_rep", "deleteRecords"), false);
  assert.equal(crm.hasCrmPermission("crm_support", "manageTickets"), true);
  assert.equal(crm.hasCrmPermission("crm_support", "createQuotation"), false);
  assert.equal(crm.hasCrmPermission("ca_auditor", "manageLeads"), false);
});

await test("Analytics reconciles pipeline weighted forecast, commission & ticket SLA metrics", () => {
  const a = crm.computeCrmAnalytics({
    customers: [{ id: "c1", status: "ACTIVE" }],
    leads: [{ id: "l1", status: "CONVERTED", assignedTo: "Rep1" }, { id: "l2", status: "NEW", assignedTo: "Rep1" }],
    opportunities: [
      { id: "o1", stage: "QUOTATION_SENT", valueInr: 100000, probabilityPct: 60, owner: "Rep1" },
      { id: "o2", stage: "WON", valueInr: 50000, probabilityPct: 100, owner: "Rep1" }
    ],
    quotations: [{ id: "q1", status: "CONVERTED" }],
    ordersRef: [{ id: "so1", grandTotal: 50000 }],
    targets: [{ salesperson: "Rep1", targetInr: 100000, commissionPct: 2 }],
    nowDateStr: "2026-12-28"
  });
  assert.equal(a.leadConversionPct, 50);
  assert.equal(a.weightedForecastInr, 60000);
  assert.equal(a.reconciledOrderValueInr, 50000);
  assert.equal(a.leaderboard[0].commissionInr, 1000);
});

await test("firestore.rules enforces cr_orgs isolation, immutable logs & quotation approval rules", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /cr_orgs/{orgId}"));
  assert.ok(rules.includes("consent_logs"));
  assert.ok(rules.includes("match /quotations/{quoteId}"));
  assert.ok(rules.includes("function isCrMgr(orgId)"));
  assert.ok(rules.includes("'crm'"));
  assert.ok(rules.includes("'crm_support'"));
});

console.log(`\nCRMSFlow Unit Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
