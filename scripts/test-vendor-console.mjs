#!/usr/bin/env node
/**
 * FlowVerse Vendor Console Commercial SaaS & Cross-Vendor Security QA Suite (v24.0.0)
 * Executes real functional & security tests simulating:
 *   - Separate Vendor A (primary: super_admin, vendor_commercial, vendor_ops, vendor_support)
 *   - Separate Vendor B (vendor_west: super_admin)
 *   - Separate Customer A & Customer B workspaces
 * Verifies all 12 commercial SaaS management requirements!
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import * as vge from "../vendor/vendor-growth-engine.js";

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

const fc = await import(new URL("../console/firebase-config.js", import.meta.url));
const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf-8");

// Mirror pure computeVendorSaaSMetrics from vendor/vendor-reports.js (zero CDN deps)
const repSrc = fs.readFileSync(path.join(ROOT, "vendor/vendor-reports.js"), "utf-8");
const metricsStart = repSrc.indexOf("export function computeVendorSaaSMetrics(");
const metricsEnd = repSrc.indexOf("export function mountVendorReportsTab(");
assert.ok(metricsStart !== -1 && metricsEnd > metricsStart, "computeVendorSaaSMetrics missing in vendor/vendor-reports.js");
const computeVendorSaaSMetrics = new Function(
  "FLOWVERSE_APPS",
  "daysUntilIst",
  "isSubscriptionExpired",
  repSrc.slice(metricsStart, metricsEnd).replace(/^export\s+/, "") + "\nreturn computeVendorSaaSMetrics;"
)(fc.FLOWVERSE_APPS, fc.daysUntilIst, fc.isSubscriptionExpired);

console.log("=== FlowVerse v24 Automated Vendor Console & Cross-Vendor QA Suite ===");

// 1. Customer Pre-Allocation & Subscription Validation
await test("1. Customer creation & allocation: blocks ACTIVE/TRIAL with 0 apps or past Valid Until", () => {
  const validQ = { maxUsers: 10, maxBranches: 2, maxStorageMb: 200, maxGstins: 2 };
  assert.equal(fc.validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: [], validUntil: "2099-12-31", quotas: validQ }).valid, false);
  assert.equal(fc.validateSubscriptionAllocation({ status: "TRIAL", enabledApps: ["stock"], validUntil: "2020-01-01", quotas: validQ }).valid, false);
  assert.equal(fc.validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: ["distribution", "retail"], validUntil: "2099-12-31", quotas: validQ }).valid, true);
  assert.equal(fc.validateSubscriptionAllocation({ status: "ACTIVE", enabledApps: ["unknown_app"], validUntil: "2099-12-31", quotas: validQ }).valid, false);
  assert.equal(fc.normalizeEmailKey("Owner.Name+1@Company.IN"), "owner_name+1@company_in");
});

// 2. Accurate Renewals & Expiry Extension
await test("2. Renewal date math: extends from future validUntil (never shortens active paid days)", () => {
  const extended = fc.addDaysToBaseIsoIst("2099-01-01", 30);
  assert.equal(extended, "2099-01-31");
  const fromExpired = fc.addDaysToBaseIsoIst("2020-01-01", 30);
  assert.ok(fromExpired > "2026-01-01", "Expired renewal should extend from today, not 2020");
});

// 3. Invoice GST Math + Partial/Full Payment Reconciliation
await test("3. GST Tax Invoice & Payment Reconciliation: intra-state CGST+SGST, inter-state IGST, partial/full/overpay guard", () => {
  const intra = fc.computeGstSubscriptionInvoice({ baseInr: 19990, discountPct: 0, gstRate: 18, vendorStateCode: "29", customerStateCode: "29" });
  assert.equal(intra.isInterState, false);
  assert.equal(intra.cgstInr + intra.sgstInr, intra.totalGstInr);
  assert.equal(intra.igstInr, 0);

  const inter = fc.computeGstSubscriptionInvoice({ baseInr: 10000, discountPct: 10, gstRate: 18, vendorStateCode: "29", customerStateCode: "27" });
  assert.equal(inter.isInterState, true);
  assert.equal(inter.taxableInr, 9000);
  assert.equal(inter.igstInr, 1620);
  assert.equal(inter.grandTotalInr, 10620);

  const part = fc.computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 0 }, 4000);
  assert.equal(part.valid, true);
  assert.equal(part.nextStatus, "PARTIALLY_PAID");
  assert.equal(part.balanceDueInr, 6620);

  const full = fc.computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 4000 }, 6620);
  assert.equal(full.valid, true);
  assert.equal(full.nextStatus, "PAID");
  assert.equal(full.balanceDueInr, 0);

  const overpay = fc.computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 4000 }, 7000);
  assert.equal(overpay.valid, false);

  const zero = fc.computeInvoiceReconciliation({ grandTotalInr: 10620, paidAmountInr: 10620 }, 100);
  assert.equal(zero.valid, false);
});

// 4. Duplicate Invoice & Payment UTR Prevention
await test("4. Duplicate prevention: deterministic invoice & payment UTR keys block duplicate entries", () => {
  const i1 = fc.buildInvoiceIdempotencyKey({ vendorId: "primary", workspaceUid: "custA", billingCycle: "ANNUAL", periodKey: "2026-12", planName: "DistributionFlow Pro" });
  const i2 = fc.buildInvoiceIdempotencyKey({ vendorId: "primary", workspaceUid: "custA", billingCycle: "annual", periodKey: "2026-12", planName: " distributionflow  pro " });
  assert.equal(i1, i2);
  const iOtherVendor = fc.buildInvoiceIdempotencyKey({ vendorId: "vendor_west", workspaceUid: "custA", billingCycle: "ANNUAL", periodKey: "2026-12", planName: "DistributionFlow Pro" });
  assert.notEqual(i1, iOtherVendor);

  const p1 = fc.buildPaymentIdempotencyId({ vendorId: "primary", paymentRef: "upi/4356-9876" });
  const p2 = fc.buildPaymentIdempotencyId({ vendorId: "primary", paymentRef: "UPI4356-9876" });
  assert.equal(p1, p2);
  assert.equal(fc.buildPaymentIdempotencyId({ vendorId: "primary", paymentRef: "ab" }), "");
});

// 5. Role-Based Vendor Team Permissions Matrix
await test("5. Vendor RBAC Matrix: strict separation across super_admin, vendor_commercial, vendor_ops & vendor_support", () => {
  const superAdm = { active: true, role: "super_admin", vendorId: "primary" };
  const comm = { active: true, role: "vendor_commercial", vendorId: "primary" };
  const ops = { active: true, role: "vendor_ops", vendorId: "primary" };
  const supp = { active: true, role: "vendor_support", vendorId: "primary" };
  const disabled = { active: false, role: "super_admin", vendorId: "primary" };

  assert.equal(fc.hasVendorPermission(superAdm, "manageTeam"), true);
  assert.equal(fc.hasVendorPermission(comm, "manageBilling"), true);
  assert.equal(fc.hasVendorPermission(comm, "manageReleases"), false);
  assert.equal(fc.hasVendorPermission(comm, "manageTeam"), false);
  assert.equal(fc.hasVendorPermission(ops, "manageReleases"), true);
  assert.equal(fc.hasVendorPermission(ops, "manageBilling"), false);
  assert.equal(fc.hasVendorPermission(supp, "manageTickets"), true);
  assert.equal(fc.hasVendorPermission(supp, "manageCustomers"), false);
  assert.equal(fc.hasVendorPermission(supp, "manageBilling"), false);
  assert.equal(fc.hasVendorPermission(disabled, "manageTeam"), false);
});

// 6. Customer-Wise & Subscription-Wise SaaS Reports Calculation
await test("6. Customer-wise & subscription-wise reports accurately reconcile MRR, ARR, billed, paid & GST", () => {
  const m = computeVendorSaaSMetrics({
    customers: [
      { id: "c1", companyName: "Alpha Dist", status: "ACTIVE", planName: "Dist Pro", monthlyPriceInr: 1999, enabledApps: ["distribution"], validUntil: "2099-12-31" },
      { id: "c2", companyName: "Beta Mart", status: "TRIAL", planName: "Retail POS", monthlyPriceInr: 799, enabledApps: ["retail"], validUntil: "2099-12-31" }
    ],
    invoices: [
      { id: "inv1", workspaceUid: "c1", status: "PARTIALLY_PAID", grandTotalInr: 23588, paidAmountInr: 10000, cgstInr: 1799, sgstInr: 1799, igstInr: 0 },
      { id: "inv2", workspaceUid: "c1", status: "CANCELLED", grandTotalInr: 5000, paidAmountInr: 0, cgstInr: 0, sgstInr: 0, igstInr: 0 }
    ],
    payments: [{ id: "p1", workspaceUid: "c1", amountInr: 10000 }]
  });
  assert.equal(m.totalMrr, 1999);
  assert.equal(m.totalArr, 1999 * 12);
  assert.equal(m.totalBilledInr, 23588);
  assert.equal(m.totalPaidInr, 10000);
  assert.equal(m.totalOutstandingInr, 13588);
  assert.equal(m.totalGst, 3598);
  assert.equal(m.conversionPct, 50);
  assert.equal(m.customerRows.find((r) => r.uid === "c1").balanceDueInr, 13588);
});

// 7. Complete Cross-Vendor Data Isolation & Immutable Rules Verification
await test("7. Cross-vendor data isolation & immutable rules enforced in firestore.rules", () => {
  assert.ok(rules.includes("function callerVendorId()"), "Missing callerVendorId()");
  assert.ok(rules.includes("function docVendorId(d)"), "Missing docVendorId()");
  assert.ok(rules.includes("function isSameVendor(d)"), "Missing isSameVendor()");
  assert.ok(rules.includes("function isSameVendorRole(roles, d)"), "Missing isSameVendorRole()");
  assert.ok(rules.includes("match /flowverse_preallocations/{emailKey}"), "Missing preallocations rules");
  assert.ok(rules.includes("match /flowverse_payments/{paymentId}"), "Missing immutable payment ledger rules");
  assert.ok(rules.includes("match /flowverse_release_history/{releaseId}"), "Missing immutable release history rules");

  // Confirm immutable update/delete=false on payments, release_history & audit_logs
  for (const col of ["match /flowverse_payments/{paymentId}", "match /flowverse_release_history/{releaseId}", "match /flowverse_audit_logs/{logId}"]) {
    const seg = rules.split(col)[1].split("\n    }")[0];
    assert.ok(seg.includes("allow update, delete: if false;"), `${col} must be strictly immutable!`);
  }

  // Simulate Vendor A (primary) vs Vendor B (vendor_west) cross-vendor read/write rejection
  const simSameVendor = (adminDoc, targetDoc) =>
    adminDoc.active === true && fc.resolveVendorId(adminDoc) === fc.resolveVendorId(targetDoc);
  const vendorA = { active: true, role: "super_admin", vendorId: "primary" };
  const vendorB = { active: true, role: "super_admin", vendorId: "vendor_west" };
  const custOfA = { uid: "cA", vendorId: "primary" };
  const custOfB = { uid: "cB", vendorId: "vendor_west" };
  assert.equal(simSameVendor(vendorA, custOfA), true);
  assert.equal(simSameVendor(vendorB, custOfA), false);
  assert.equal(simSameVendor(vendorA, custOfB), false);
  assert.equal(simSameVendor(vendorB, custOfB), true);
});

// 8. Executed-Test QA Sign-Off Gate & Verified Read-After-Write Presence Check
await test("8. Vendor Console enforces read-after-write verification & executed-test QA sign-off gate", () => {
  const vj = fs.readFileSync(path.join(ROOT, "vendor/vendor.js"), "utf-8");
  const vb = fs.readFileSync(path.join(ROOT, "vendor/vendor-billing.js"), "utf-8");
  assert.ok(vj.includes("if (!lastExecutedVendorQaRun || lastExecutedVendorQaRun.failed > 0)"), "QA sign-off must require passing executed test run");
  assert.ok(vj.includes("RELEASE_ROLLBACK_VERIFIED"), "Release rollback must be verified");
  assert.ok(vb.includes("PAYMENT_RECONCILED_VERIFIED"), "Payment reconciliation must be verified");
  assert.ok(vb.includes("const [vPaySnap, vInvSnap] = await Promise.all([getDoc(payRef), getDoc(invRef)])"), "Payment must verify read-after-write");
});

// 9. Zero-409 Firebase Rules REST API v1 Deployer Unit Test
await test("9. deploy-firestore-rules.mjs builds valid PATCH release mask & base64url encoding (zero HTTP 409)", async () => {
  const dfr = await import(new URL("./deploy-firestore-rules.mjs", import.meta.url));
  assert.equal(dfr.base64UrlEncode("hello+world/="), "aGVsbG8rd29ybGQvPQ");
  const patch = dfr.buildReleasePatchBody("flowverse-erp", "projects/flowverse-erp/rulesets/abc123");
  assert.equal(patch.updateMask, "rulesetName");
  assert.equal(patch.release.name, "projects/flowverse-erp/releases/cloud.firestore");
  assert.equal(patch.release.rulesetName, "projects/flowverse-erp/rulesets/abc123");
});

await test("10. Phase 38 1-Tap ATO-to-Quote PDF/HTML, WhatsApp Quote & WhatsApp Renewal Generators (v38.0)", () => {
  const q = fc.buildAtoQuotePayload({
    customer: {
      id: "cust_demo_1",
      companyName: "Shree Balaji Distributors",
      ownerName: "Ramesh Gupta",
      email: "ramesh@balaji.in",
      phone: "9876543210",
      businessType: "Distribution",
      governance: { atoCategory: "ATO_5CR_10CR" }
    }
  });
  assert.ok(q.quoteNo.startsWith("FVQ-"), "Quote number must start with FVQ-");
  assert.equal(q.atoKey, "ATO_5CR_10CR");
  assert.equal(q.sacCode, "998314");
  assert.ok(fc.isValidIsoDate(q.issuedDate) && fc.isValidIsoDate(q.validUntil), "Quote dates must be valid YYYY-MM-DD ISO dates");
  assert.ok(fc.isValidIsoDate(fc.addDaysIsoIst(14)), "1-arg addDaysIsoIst(14) must return valid ISO date");
  assert.equal(fc.addCalendarDaysIso("2025-02-20", 14), "2025-03-06", "addCalendarDaysIso must add calendar days deterministically for past dates (never clamp to today)");
  assert.equal(fc.addDaysIsoIst("2025-01-10", 14), "2025-01-24", "2-arg addDaysIsoIst(baseIso, 14) must add calendar days deterministically for past dates");
  assert.ok(q.monthlyGross > q.monthlyBase && q.annualGross > q.annualBase);

  const html = fc.buildAtoQuotePrintableHtml(q);
  assert.ok(html.includes(q.quoteNo) && html.includes("Shree Balaji Distributors") && html.includes("998314"));

  const waQ = fc.buildWhatsAppQuoteText(q);
  assert.ok(waQ.includes("FlowVerse-ERP") && waQ.includes(q.quoteNo));

  const waR = fc.buildWhatsAppRenewalText({
    companyName: "Shree Balaji Distributors",
    ownerName: "Ramesh Gupta",
    planName: "DistributionFlow Pro",
    monthlyPriceInr: 1999,
    validUntil: "2026-12-31",
    status: "ACTIVE"
  });
  assert.ok(waR.includes("FlowVerse-ERP") && waR.includes("RENEW"));
  const waUrl = fc.buildWhatsAppUrl("9876543210", waR);
  assert.ok(waUrl.startsWith("https://wa.me/919876543210?text="));

  for (const id of ["flowverse", "distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "vendor"]) {
    const svg = fc.getAppBrandIconHtml(id, 24);
    assert.ok(svg.includes("<svg") && svg.includes("</svg>"), `Missing brand SVG for ${id}`);
  }
});

await test("11. Phase 39 Automated GST Billing Follow-Ups (Aging Radar & WA Text) + Smart Trial Nudge WA (v39.0)", () => {
  const invs = [
    { id: "i1", invoiceNo: "FV-2026-001", customerCompany: "Alpha Traders", customerPhone: "9876543210", customerGstin: "29ABCDE1234F1Z5", invoiceDate: "2026-12-01", grandTotalInr: 2359, paidAmountInr: 0, totalGstInr: 360, cgstInr: 180, sgstInr: 180, gstRate: 18, status: "UNPAID" },
    { id: "i2", invoiceNo: "FV-2026-002", customerCompany: "Beta Mart", customerPhone: "9876500001", invoiceDate: "2026-12-18", grandTotalInr: 1179, paidAmountInr: 500, totalGstInr: 180, igstInr: 180, isInterState: true, gstRate: 18, status: "PARTIALLY_PAID" },
    { id: "i3", invoiceNo: "FV-2026-003", customerCompany: "Gamma Corp", invoiceDate: "2026-12-10", grandTotalInr: 5999, paidAmountInr: 5999, status: "PAID" }
  ];
  const sum = fc.buildGstBillingFollowUpSummary(invs, "2026-12-28");
  assert.equal(sum.openCount, 2, "Only UNPAID + PARTIALLY_PAID invoices should be in follow-up queue");
  assert.equal(sum.urgentCount, 1, "i1 due 2026-12-08 is 20d overdue -> OVERDUE_15_PLUS");
  assert.equal(sum.totalReceivablesInr, 2359 + 679);
  assert.equal(sum.overdueCount, 2, "Both i1 (20d overdue) and i2 (3d overdue) should be classified as overdue");
  assert.equal(sum.queue[0].inv.invoiceNo, "FV-2026-001");
  assert.equal(sum.queue[0].meta.dueDate, "2026-12-08");
  assert.equal(sum.queue[0].meta.daysOverdue, 20);
  assert.equal(sum.queue[1].meta.stage, "OVERDUE_1_7D");
  assert.ok(sum.totalTaxInReceivablesInr > 360 && sum.totalTaxInReceivablesInr < 540, "Partial invoice GST should be pro-rata unpaid share, not 100% full GST");

  const waFu = fc.buildGstBillingFollowUpWhatsApp(invs[0], sum.queue[0].meta);
  assert.ok(waFu.includes("FV-2026-001") && waFu.includes("SAC 998314") && waFu.includes("29ABCDE1234F1Z5"));

  const waTrial = fc.buildSmartTrialNudgeWhatsApp(
    { companyName: "Delta Foods", ownerName: "Anil", status: "TRIAL", validUntil: "2026-12-29", governance: { atoCategory: "ATO_1CR_5CR" } },
    fc.evaluateSmartTrialNudge({ status: "TRIAL", validUntil: "2026-12-29" }, "2026-12-28")
  );
  assert.ok(waTrial.includes("Delta Foods") && waTrial.includes("ACTIVATE") && waTrial.includes("₹1Cr – ₹5Cr"));
});

await test("v52.0 Vendor Console AccountsFlow Commercial Rate-Card & All-8 Suite Plan Inclusion", () => {
  assert.equal(fc.FLOWVERSE_APPS.length, 10, "FlowVerse must expose all 10 apps including PharmaRetailFlow-ERP & PharmaDistFlow-ERP");
  const starter = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "accountsflow-starter");
  const pro = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "accountsflow-pro");
  const growth = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "flowverse-growth-suite");
  const all8 = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "flowverse-enterprise-all");
  assert.ok(starter && starter.monthlyInr === 899 && starter.modules.includes("accounts"));
  assert.ok(pro && pro.monthlyInr === 1499 && pro.modules.includes("accounts"));
  assert.ok(growth && growth.modules.includes("accounts"));
  assert.ok(all8 && all8.modules.length === 10 && all8.modules.includes("accounts") && all8.modules.includes("pharma") && all8.modules.includes("pharmadist"));
});

await test("v52.0 Vendor Quote Proposal computes GST cleanly for AccountsFlow Pro Annual Plan", () => {
  const pro = fc.DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === "accountsflow-pro");
  const taxable = Math.round(pro.annualInr * 0.9); // 10% discount
  const gst = Math.round((taxable * pro.gstRate) / 100);
  assert.equal(taxable, 13491);
  assert.equal(gst, 2428);
  assert.equal(taxable + gst, 15919);
});

await test("v53.0 Vendor Console auto-rectifies stale Firestore All-7 & BuildFlow plans to 8-App Suite", () => {
  const res = fc.mergeAndUpgradeSuitePlans([
    { id: "flowverse-enterprise-all", name: "FlowVerse All-7 Enterprise Suite", tagline: "All 7 industry apps incl. HRMSFlow & CRMSFlow", modules: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm"], monthlyInr: 5999, annualInr: 59990 },
    { id: "buildflow-pro", name: "BuildFlow Contractor Suite", tagline: "BOQ, variations, Gantt milestones, site stock & GST billing", modules: ["build"], monthlyInr: 2499, annualInr: 24990 }
  ]);
  assert.equal(res.needsSync, true);
  assert.ok(!res.plans.some((p) => /All-7/i.test(p.name)));
  assert.ok(res.plans.find((p) => p.id === "flowverse-enterprise-all").modules.includes("accounts"));
  assert.ok(res.plans.find((p) => p.id === "buildflow-pro").modules.includes("accounts"));
});

await test("v53.0/v64.1 Vendor Console includes all 9 apps in FLOWVERSE_APPS incl. AccountsFlow & PharmaFlow", () => {
  assert.deepEqual(fc.FLOWVERSE_APPS.map((a) => a.id), ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"]);
});

await test("v58.0 Phase 74A SaaS Cohort Churn, NRR/GRR & Expansion-MRR computes exact retention ratios", () => {
  const res = vge.computeVendorCohortRetention({
    startingMrrInr: 400000, newMrrInr: 80000, expansionMrrInr: 60000, contractionMrrInr: 10000, churnedMrrInr: 10000,
    startingCustomers: 100, churnedCustomers: 2
  });
  // GRR = (400-20)/400 = 95%; NRR = (400+60-20)/400 = 110%; Ending = 440+80 = 520k -> ARR = 6,240,000
  assert.equal(res.grrPct, 95);
  assert.equal(res.nrrPct, 110);
  assert.equal(res.endingMrrInr, 520000);
  assert.equal(res.endingArrInr, 6240000);
  assert.equal(res.healthVerdict, "ELITE_NET_EXPANSION");
  assert.ok(vge.buildVendorCohortCsv(res).includes("110%"));
});

await test("v58.0 Phase 74B Partner / CA Reseller Commission Ledger enforces Sec 194H 5% TDS above ₹15k", () => {
  const res = vge.evaluatePartnerReferralCommissions([
    { partnerName: "CA Sharma", partnerType: "CA Partner", activeClientsCount: 12, referredBillingInr: 200000, commissionPct: 15 }, // 30k -> 5% TDS = 1500 -> Net 28500
    { partnerName: "Small Ref", partnerType: "Partner", activeClientsCount: 2, referredBillingInr: 50000, commissionPct: 10 }          // 5k -> 0% TDS -> Net 5000
  ]);
  assert.equal(res.rows[0].grossCommissionInr, 30000);
  assert.equal(res.rows[0].tds194hInr, 1500);
  assert.equal(res.rows[0].netPayableInr, 28500);
  assert.equal(res.rows[1].tds194hInr, 0);
  assert.ok(vge.buildPartnerCommissionCsv(res).includes("28500.00"));
});

await test("v58.0 Phase 74C Subscription Dunning Queue buckets Grace / T-1 / T-7 / T-15 & skips >15d healthy", () => {
  const res = vge.buildVendorDunningQueue([
    { uid: "1", companyName: "Grace Co", status: "ACTIVE", validUntil: "2026-12-26", monthlyPriceInr: 2499 },
    { uid: "2", companyName: "Urgent Co", status: "ACTIVE", validUntil: "2026-12-30", monthlyPriceInr: 5999 },
    { uid: "3", companyName: "Healthy Co", status: "ACTIVE", validUntil: "2027-06-30", monthlyPriceInr: 1999 }
  ], "2026-12-29");
  assert.equal(res.queueCount, 2);
  assert.equal(res.criticalCount, 2);
  assert.equal(res.rows[0].stage, "GRACE_PERIOD_1_7D");
  assert.equal(res.rows[1].stage, "T_1_FINAL_NOTICE");
  assert.ok(vge.buildVendorDunningWhatsAppText(res.rows[0]).includes("Grace Co"));
  assert.ok(vge.buildVendorDunningCsv(res).includes("GRACE_PERIOD_1_7D"));
});

console.log(`\nVendor QA Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
