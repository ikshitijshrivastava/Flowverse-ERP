#!/usr/bin/env node
/**
 * FlowVerse-ERP REAL Firebase Firestore Emulator Security & Integration Rules Test Suite (v67.0.0)
 * Executes real allow/deny assertions against live compiled `firestore.rules` inside Firebase Firestore Emulator!
 */
import fs from "node:fs";
import path from "node:path";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

const PROJECT_ID = "flowverse-erp-emu";
const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");

const results = [];
let passed = 0;
let failed = 0;

async function runCase(id, name, fn) {
  try {
    await fn();
    passed += 1;
    results.push({ id, name, status: "PASS", detail: "Verified on Firestore Emulator" });
    console.log(`  ✔ [PASS] ${id}: ${name}`);
  } catch (err) {
    failed += 1;
    results.push({ id, name, status: "FAIL", detail: err?.message || String(err) });
    console.error(`  ✖ [FAIL] ${id}: ${name} — ${err?.message || err}`);
  }
}

console.log("=== FlowVerse v67.0 REAL Firebase Firestore Emulator Security & Rules Test Suite ===");

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { host: "127.0.0.1", port: 8080, rules }
});

try {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adb = ctx.firestore();
    await setDoc(doc(adb, "flowverse_meta", "bootstrap"), { locked: true });
    await setDoc(doc(adb, "flowverse_admins", "vendorA"), { uid: "vendorA", role: "super_admin", active: true, vendorId: "primary" });
    await setDoc(doc(adb, "flowverse_admins", "vendorB"), { uid: "vendorB", role: "super_admin", active: true, vendorId: "vendor_west" });

    await setDoc(doc(adb, "flowverse_customers", "ownerHrmsOnly"), {
      uid: "ownerHrmsOnly", vendorId: "primary", status: "ACTIVE",
      enabledApps: ["hrms"], validUntil: "2099-12-31"
    });
    await setDoc(doc(adb, "flowverse_staff_links", "empA"), { uid: "empA", workspaceUid: "ownerA", role: "employee", allowedApps: ["hrms"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "hrAdminA"), { uid: "hrAdminA", workspaceUid: "ownerA", role: "hr_admin", allowedApps: ["hrms"], active: true });
    await setDoc(doc(adb, "hr_orgs", "ownerA"), { ownerUid: "ownerA", name: "Alpha HR" });
    await setDoc(doc(adb, "hr_orgs", "ownerA", "employees", "e1"), { id: "e1", name: "Rohan", email: "emp@alpha.in", phone: "9999999999" });
    await setDoc(doc(adb, "hr_orgs", "ownerA", "employee_sensitive", "e1"), { id: "e1", linkedEmail: "emp@alpha.in", bankAccount: "1234567890", pan: "ABCDE1234F" });
    await setDoc(doc(adb, "hr_orgs", "ownerA", "employee_sensitive", "e2"), { id: "e2", linkedEmail: "other@alpha.in", bankAccount: "9876543210", pan: "XYZAB9876C" });
    await setDoc(doc(adb, "hr_orgs", "ownerA", "payroll_runs", "pr_2026-12"), { id: "pr_2026-12", monthStr: "2026-12", totalNetPay: 50000 });
    await setDoc(doc(adb, "flowverse_customers", "ownerCrmOnly"), {
      uid: "ownerCrmOnly", vendorId: "primary", status: "ACTIVE",
      enabledApps: ["crm"], validUntil: "2099-12-31"
    });
    await setDoc(doc(adb, "flowverse_staff_links", "crmSupportA"), { uid: "crmSupportA", workspaceUid: "ownerA", role: "crm_support", allowedApps: ["crm"], active: true });
    await setDoc(doc(adb, "cr_orgs", "ownerA"), { ownerUid: "ownerA", name: "Alpha CRM" });
    await setDoc(doc(adb, "cr_orgs", "ownerA", "customers", "c1"), { id: "c1", name: "Ganesh Traders" });
    await setDoc(doc(adb, "cr_orgs", "ownerA", "quotations", "qt_1"), { id: "qt_1", status: "PENDING_APPROVAL" });
    await setDoc(doc(adb, "cr_orgs", "ownerA", "consent_logs", "cl_1"), { customerId: "c1", marketingConsent: true });
    await setDoc(doc(adb, "flowverse_customers", "ownerA"), {
      uid: "ownerA", vendorId: "primary", status: "ACTIVE",
      enabledApps: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"], validUntil: "2099-12-31"
    });
    await setDoc(doc(adb, "flowverse_customers", "ownerRetailOnly"), {
      uid: "ownerRetailOnly", vendorId: "primary", status: "TRIAL",
      enabledApps: ["retail"], validUntil: "2099-12-31"
    });
    await setDoc(doc(adb, "flowverse_customers", "ownerRestOnly"), {
      uid: "ownerRestOnly", vendorId: "primary", status: "ACTIVE",
      enabledApps: ["restaurant"], validUntil: "2099-12-31"
    });
    await setDoc(doc(adb, "flowverse_customers", "ownerVendorB"), {
      uid: "ownerVendorB", vendorId: "vendor_west", status: "ACTIVE",
      enabledApps: ["stock"], validUntil: "2099-12-31"
    });

    await setDoc(doc(adb, "flowverse_staff_links", "cashierA"), { uid: "cashierA", workspaceUid: "ownerA", role: "cashier", allowedApps: ["retail"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "salesRepA"), { uid: "salesRepA", workspaceUid: "ownerA", role: "sales_rep", allowedApps: ["distribution", "crm"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "siteEngA"), { uid: "siteEngA", workspaceUid: "ownerA", role: "site_engineer", allowedApps: ["build"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "caA"), { uid: "caA", workspaceUid: "ownerA", role: "ca_auditor", allowedApps: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "pharmacistA"), { uid: "pharmacistA", workspaceUid: "ownerA", role: "pharmacist", allowedApps: ["pharma"], active: true });
    await setDoc(doc(adb, "flowverse_staff_links", "stockistOpA"), { uid: "stockistOpA", workspaceUid: "ownerA", role: "billing_operator", allowedApps: ["pharmadist"], active: true });

    await setDoc(doc(adb, "sf_orgs", "ownerA"), { ownerUid: "ownerA", name: "Alpha Stock" });
    await setDoc(doc(adb, "sf_orgs", "ownerA", "items", "it1"), { sku: "SKU1", name: "Cement", totalStockQty: 50 });
    await setDoc(doc(adb, "sf_orgs", "ownerA", "stock_ledger", "sl1"), { itemId: "it1", qtyIn: 50 });
    await setDoc(doc(adb, "bf_orgs", "ownerA", "requisitions", "req1"), { status: "PENDING", qty: 10 });
    await setDoc(doc(adb, "df_orgs", "ownerA", "secondary_orders", "so1"), { idempotencyKey: "so1", status: "FULFILLED", grandTotalInr: 5000 });
    await setDoc(doc(adb, "rt_orgs", "ownerA", "day_closes", "z1"), { storeId: "WH-MAIN", dateStr: "2026-12-27" });
    await setDoc(doc(adb, "flowverse_invoices", "invA"), { vendorId: "primary", workspaceUid: "ownerA", invoiceNo: "FV/1", grandTotalInr: 11800 });

    await setDoc(doc(adb, "rf_restaurants", "ownerA"), { ownerUid: "ownerA", name: "Alpha Cafe" });
    await setDoc(doc(adb, "rf_restaurants", "ownerA", "public_info", "profile"), { name: "Alpha Cafe", qrOrderingEnabled: true });
    await setDoc(doc(adb, "rf_restaurants", "ownerA", "qr_tokens", "QR_SECRET_TOKEN_999"), { tableNo: "T-01", active: true });
    await setDoc(doc(adb, "rf_restaurants", "ownerA", "public_menu", "dosa1"), { name: "Masala Dosa", price: 110, available: true });
  });

  const dbOwnerA = testEnv.authenticatedContext("ownerA", { email: "a@alpha.in" }).firestore();
  const dbRetailOnly = testEnv.authenticatedContext("ownerRetailOnly", { email: "r@shop.in" }).firestore();
  const dbCashierA = testEnv.authenticatedContext("cashierA", { email: "cash@alpha.in" }).firestore();
  const dbSalesRepA = testEnv.authenticatedContext("salesRepA", { email: "rep@alpha.in" }).firestore();
  const dbSiteEngA = testEnv.authenticatedContext("siteEngA", { email: "eng@alpha.in" }).firestore();
  const dbCaA = testEnv.authenticatedContext("caA", { email: "ca@alpha.in" }).firestore();
  const dbRestOnly = testEnv.authenticatedContext("ownerRestOnly", { email: "cafe@fv.in" }).firestore();
  const dbHrmsOnly = testEnv.authenticatedContext("ownerHrmsOnly", { email: "hr@solo.in" }).firestore();
  const dbEmpA = testEnv.authenticatedContext("empA", { email: "emp@alpha.in" }).firestore();
  const dbHrAdminA = testEnv.authenticatedContext("hrAdminA", { email: "hra@alpha.in" }).firestore();
  const dbPharmacistA = testEnv.authenticatedContext("pharmacistA", { email: "pharm@alpha.in" }).firestore();
  const dbStockistOpA = testEnv.authenticatedContext("stockistOpA", { email: "dist@alpha.in" }).firestore();
  const dbCrmOnly = testEnv.authenticatedContext("ownerCrmOnly", { email: "crm@solo.in" }).firestore();
  const dbCrmSupportA = testEnv.authenticatedContext("crmSupportA", { email: "sup@alpha.in" }).firestore();
  const dbVendorA = testEnv.authenticatedContext("vendorA", { email: "va@fv.in" }).firestore();
  const dbVendorB = testEnv.authenticatedContext("vendorB", { email: "vb@fv.in" }).firestore();
  const dbGuest = testEnv.unauthenticatedContext().firestore();

  await runCase("EMU-01", "Cross-Tenant Isolation: RetailOnly owner DENIED reading OwnerA sf_orgs/items", async () => {
    await assertFails(getDoc(doc(dbRetailOnly, "sf_orgs", "ownerA", "items", "it1")));
  });
  await runCase("EMU-02", "Single-Module Retail Subscriber ALLOWED writing own shared sf_orgs inventory (v30 fix)", async () => {
    await assertSucceeds(setDoc(doc(dbRetailOnly, "sf_orgs", "ownerRetailOnly"), { ownerUid: "ownerRetailOnly", name: "Kirana" }));
    await assertSucceeds(setDoc(doc(dbRetailOnly, "sf_orgs", "ownerRetailOnly", "items", "milk1"), { sku: "MILK", totalStockQty: 20 }));
  });
  await runCase("EMU-03", "Retail-Only Cashier ALLOWED updating own workspace sf_orgs/items on POS sale", async () => {
    await assertSucceeds(setDoc(doc(dbCashierA, "sf_orgs", "ownerA", "items", "it1"), { totalStockQty: 48 }, { merge: true }));
  });
  await runCase("EMU-04", "Role Escalation Defense: Cashier DENIED forging role='owner' in bf_users/{uid}", async () => {
    await assertFails(setDoc(doc(dbCashierA, "bf_users", "cashierA"), { uid: "cashierA", orgId: "ownerA", role: "owner", readOnly: false }));
  });
  await runCase("EMU-05", "Role Escalation Defense: Sales Rep DENIED creating manager-only trade schemes", async () => {
    await assertFails(setDoc(doc(dbSalesRepA, "df_orgs", "ownerA", "schemes", "sch_unauth"), { name: "Fake 50% Off" }));
  });
  await runCase("EMU-06", "Read-Only Auditor Enforcement: CA Auditor DENIED approving BuildFlow requisition", async () => {
    await assertFails(updateDoc(doc(dbCaA, "bf_orgs", "ownerA", "requisitions", "req1"), { status: "APPROVED" }));
  });
  await runCase("EMU-07", "Maker-Checker Enforcement: Owner ALLOWED approving BuildFlow requisition", async () => {
    await assertSucceeds(updateDoc(doc(dbOwnerA, "bf_orgs", "ownerA", "requisitions", "req1"), { status: "APPROVED" }));
  });
  await runCase("EMU-08", "CA / Auditor Read-Only Enforcement: ALLOWED read, DENIED write on StockFlow & RetailFlow", async () => {
    await assertSucceeds(getDoc(doc(dbCaA, "sf_orgs", "ownerA", "items", "it1")));
    await assertFails(setDoc(doc(dbCaA, "sf_orgs", "ownerA", "items", "it1"), { totalStockQty: 999 }, { merge: true }));
    await assertFails(setDoc(doc(dbCaA, "rt_orgs", "ownerA", "bills", "b99"), { idempotencyKey: "b99", status: "SETTLED" }));
  });
  await runCase("EMU-09", "QR Security: Writing qrToken into public_info/profile strictly DENIED", async () => {
    await assertFails(setDoc(doc(dbOwnerA, "rf_restaurants", "ownerA", "public_info", "profile"), { name: "Alpha Cafe", qrToken: "LEAKED_SECRET" }));
  });
  await runCase("EMU-10", "QR Security: Public guest DENIED listing qr_tokens; DENIED tampered price; ALLOWED valid authoritative order", async () => {
    await assertFails(getDocs(collection(dbGuest, "rf_restaurants", "ownerA", "qr_tokens")));
    await assertFails(setDoc(doc(dbGuest, "rf_restaurants", "ownerA", "qr_orders", "qro_bad"), {
      idempotencyKey: "qro_bad", status: "NEW", tableNo: "T-01", qrToken: "QR_SECRET_TOKEN_999",
      items: [{ dishId: "dosa1", qty: 2, price: 1 }]
    }));
    await assertSucceeds(setDoc(doc(dbGuest, "rf_restaurants", "ownerA", "qr_orders", "qro_good"), {
      idempotencyKey: "qro_good", status: "NEW", tableNo: "T-01", qrToken: "QR_SECRET_TOKEN_999",
      items: [{ dishId: "dosa1", qty: 2, price: 110 }]
    }));
  });
  await runCase("EMU-11", "Immutable Ledgers: Owner DENIED updating/deleting stock_ledger & day_closes", async () => {
    await assertFails(updateDoc(doc(dbOwnerA, "sf_orgs", "ownerA", "stock_ledger", "sl1"), { qtyIn: 999 }));
    await assertFails(deleteDoc(doc(dbOwnerA, "sf_orgs", "ownerA", "stock_ledger", "sl1")));
    await assertFails(deleteDoc(doc(dbOwnerA, "rt_orgs", "ownerA", "day_closes", "z1")));
  });
  await runCase("EMU-12", "Cross-Vendor Isolation: Vendor B DENIED reading Vendor A customer & invoice; Vendor A ALLOWED", async () => {
    await assertSucceeds(getDoc(doc(dbVendorA, "flowverse_customers", "ownerA")));
    await assertFails(getDoc(doc(dbVendorB, "flowverse_customers", "ownerA")));
    await assertFails(getDoc(doc(dbVendorB, "flowverse_invoices", "invA")));
  });

  await runCase("EMU-13", "RestaurantFlow->StockFlow Sync: Restaurant-only owner ALLOWED own sf_orgs, DENIED foreign sf_orgs (v32.6)", async () => {
    await assertSucceeds(setDoc(doc(dbRestOnly, "sf_orgs", "ownerRestOnly"), { ownerUid: "ownerRestOnly", name: "Cafe Stock" }));
    await assertSucceeds(setDoc(doc(dbRestOnly, "sf_orgs", "ownerRestOnly", "items", "coke1"), { sku: "COKE", totalStockQty: 24 }));
    await assertFails(getDoc(doc(dbRestOnly, "sf_orgs", "ownerA", "items", "it1")));
  });

  await runCase("EMU-14", "App Sync Settings Security: Owner ALLOWED map; non-map, CA Auditor & Sales Rep DENIED (v32.6)", async () => {
    await assertSucceeds(updateDoc(doc(dbOwnerA, "flowverse_customers", "ownerA"), {
      syncSettings: { autoHubSync: true, distToStock: true, retailToStock: true, buildToStock: true, restaurantToStock: true }
    }));
    await assertFails(updateDoc(doc(dbOwnerA, "flowverse_customers", "ownerA"), {
      syncSettings: "bad"
    }));
    await assertFails(updateDoc(doc(dbOwnerA, "flowverse_customers", "ownerA"), {
      syncSettings: { a:1, b:2, c:3, d:4, e:5, f:6, g:7, h:8, i:9, j:10, k:11 }
    }));
    await assertFails(updateDoc(doc(dbCaA, "flowverse_customers", "ownerA"), {
      syncSettings: { autoHubSync: false }
    }));
    await assertFails(updateDoc(doc(dbSalesRepA, "flowverse_customers", "ownerA"), {
      syncSettings: { autoHubSync: false }
    }));
  });

  await runCase("EMU-15", "HRMSFlow Cross-Tenant & Standalone Subscription: HRMS-only owner ALLOWED own hr_orgs, DENIED ownerA hr_orgs (v33.0)", async () => {
    await assertSucceeds(setDoc(doc(dbHrmsOnly, "hr_orgs", "ownerHrmsOnly"), { ownerUid: "ownerHrmsOnly", name: "Solo HR" }));
    await assertFails(getDoc(doc(dbHrmsOnly, "hr_orgs", "ownerA", "employees", "e1")));
  });

  await runCase("EMU-16", "HRMSFlow Sensitive PII Isolation: Employee ALLOWED own bank/PAN, DENIED other employee's PII; HR Admin ALLOWED (v33.0)", async () => {
    await assertSucceeds(getDoc(doc(dbEmpA, "hr_orgs", "ownerA", "employee_sensitive", "e1")));
    await assertFails(getDoc(doc(dbEmpA, "hr_orgs", "ownerA", "employee_sensitive", "e2")));
    await assertSucceeds(getDoc(doc(dbHrAdminA, "hr_orgs", "ownerA", "employee_sensitive", "e2")));
  });

  await runCase("EMU-17", "HRMSFlow Self-Service & Maker-Checker: Employee ALLOWED PENDING leave, DENIED APPROVED leave & payroll_runs create (v33.0)", async () => {
    await assertSucceeds(setDoc(doc(dbEmpA, "hr_orgs", "ownerA", "leaves", "lv_ok"), { employeeId: "e1", status: "PENDING", days: 1 }));
    await assertFails(setDoc(doc(dbEmpA, "hr_orgs", "ownerA", "leaves", "lv_bad"), { employeeId: "e1", status: "APPROVED", days: 1 }));
    await assertFails(setDoc(doc(dbHrAdminA, "hr_orgs", "ownerA", "payroll_runs", "pr_2027-01"), { id: "pr_2027-01", monthStr: "2027-01" }));
    await assertSucceeds(setDoc(doc(dbOwnerA, "hr_orgs", "ownerA", "payroll_runs", "pr_2027-01"), { id: "pr_2027-01", monthStr: "2027-01" }));
  });

  await runCase("EMU-18", "HRMSFlow Immutable Payroll & CA Read-Only: Owner DENIED deleting payroll_runs; CA Auditor DENIED editing employees (v33.0)", async () => {
    await assertFails(deleteDoc(doc(dbOwnerA, "hr_orgs", "ownerA", "payroll_runs", "pr_2026-12")));
    await assertFails(updateDoc(doc(dbCaA, "hr_orgs", "ownerA", "employees", "e1"), { phone: "000" }));
  });

  await runCase("EMU-19", "CRMSFlow Standalone & Cross-Tenant Isolation: CRM-only owner ALLOWED own cr_orgs, DENIED ownerA cr_orgs (v34.0)", async () => {
    await assertSucceeds(setDoc(doc(dbCrmOnly, "cr_orgs", "ownerCrmOnly"), { ownerUid: "ownerCrmOnly", name: "Solo CRM" }));
    await assertFails(getDoc(doc(dbCrmOnly, "cr_orgs", "ownerA", "customers", "c1")));
  });

  await runCase("EMU-20", "CRMSFlow Role Boundaries: Sales Rep ALLOWED lead create, DENIED deleting customer & creating campaigns (v34.0)", async () => {
    await assertSucceeds(setDoc(doc(dbSalesRepA, "cr_orgs", "ownerA", "leads", "ld_1"), { id: "ld_1", name: "New Buyer" }));
    await assertFails(deleteDoc(doc(dbSalesRepA, "cr_orgs", "ownerA", "customers", "c1")));
    await assertFails(setDoc(doc(dbSalesRepA, "cr_orgs", "ownerA", "campaigns", "cmp_1"), { id: "cmp_1", name: "Blast" }));
  });

  await runCase("EMU-21", "CRMSFlow Quotation Approval & Support Isolation: Sales Rep DENIED approving quote; Support DENIED creating quote; Owner ALLOWED (v34.0)", async () => {
    await assertFails(updateDoc(doc(dbSalesRepA, "cr_orgs", "ownerA", "quotations", "qt_1"), { status: "APPROVED" }));
    await assertFails(setDoc(doc(dbCrmSupportA, "cr_orgs", "ownerA", "quotations", "qt_sup"), { id: "qt_sup", idempotencyKey: "qt_sup", status: "DRAFT" }));
    await assertSucceeds(updateDoc(doc(dbOwnerA, "cr_orgs", "ownerA", "quotations", "qt_1"), { status: "APPROVED" }));
  });

  await runCase("EMU-22", "CRMSFlow Immutable DPDP Consent Logs & CA Read-Only: Owner DENIED deleting consent_logs; CA Auditor DENIED writing leads (v34.0)", async () => {
    await assertFails(deleteDoc(doc(dbOwnerA, "cr_orgs", "ownerA", "consent_logs", "cl_1")));
    await assertFails(setDoc(doc(dbCaA, "cr_orgs", "ownerA", "leads", "ld_ca"), { id: "ld_ca", name: "Audit" }));
  });

  await runCase("EMU-23", "Unified Independent Apps Rules: BuildFlow 7.3.2 c_boq_headers, StockBill 61 challans & RestaurantFlow V8 menuItems/orders work with tenant isolation (v35.0)", async () => {
    await assertSucceeds(setDoc(doc(dbOwnerA, "bf_orgs", "ownerA", "c_boq_headers", "boq1"), { title: "Tower A" }));
    await assertSucceeds(setDoc(doc(dbOwnerA, "sf_orgs", "ownerA", "challans", "dc1"), { docNo: "DC-001" }));
    await assertSucceeds(setDoc(doc(dbOwnerA, "rf_restaurants", "ownerA", "menuItems", "m1"), { name: "Paneer Tikka", price: 240, available: true }));
    await assertFails(getDoc(doc(dbRetailOnly, "bf_orgs", "ownerA", "c_boq_headers", "boq1")));
    await assertFails(setDoc(doc(dbCaA, "rf_restaurants", "ownerA", "menuItems", "m2"), { name: "Blocked" }));
  });

  await runCase("EMU-24", "Real-Time Sessions & Cross-App Sync Bus Security: Owner/Staff own-UID ALLOWED; Cross-Tenant, UID Spoofing & CA Auditor DENIED (v36.0)", async () => {
    await assertSucceeds(setDoc(doc(dbOwnerA, "flowverse_workspaces", "ownerA", "active_sessions", "ownerA_dev1"), {
      workspaceUid: "ownerA", uid: "ownerA", appId: "console", deviceId: "dev1", lastSeenMs: Date.now(), status: "ONLINE"
    }));
    await assertSucceeds(setDoc(doc(dbSalesRepA, "flowverse_workspaces", "ownerA", "active_sessions", "salesRepA_dev2"), {
      workspaceUid: "ownerA", uid: "salesRepA", appId: "distribution", deviceId: "dev2", lastSeenMs: Date.now(), status: "ONLINE"
    }));
    await assertSucceeds(setDoc(doc(dbOwnerA, "flowverse_workspaces", "ownerA", "sync_events", "ev_1"), {
      workspaceUid: "ownerA", uid: "ownerA", type: "MASTERS_UPDATED", createdAtMs: Date.now()
    }));
    await assertFails(setDoc(doc(dbSalesRepA, "flowverse_workspaces", "ownerA", "active_sessions", "spoof_1"), {
      workspaceUid: "ownerA", uid: "ownerA", appId: "console", deviceId: "spoof", lastSeenMs: Date.now()
    }));
    await assertFails(setDoc(doc(dbCaA, "flowverse_workspaces", "ownerA", "sync_events", "ev_ca"), {
      workspaceUid: "ownerA", uid: "caA", type: "MASTERS_UPDATED", createdAtMs: Date.now()
    }));
    await assertFails(getDoc(doc(dbRetailOnly, "flowverse_workspaces", "ownerA", "active_sessions", "ownerA_dev1")));
    await assertSucceeds(deleteDoc(doc(dbOwnerA, "flowverse_workspaces", "ownerA", "active_sessions", "salesRepA_dev2")));
  });

  await runCase("EMU-25", "PharmaFlow-ERP (ph_orgs): Owner/Pharmacist ALLOWED on bills & Schedule H1; CA Read-Only, Cross-Tenant & H1 Tampering DENIED (v64.1)", async () => {
    await assertSucceeds(setDoc(doc(dbOwnerA, "ph_orgs", "ownerA"), { ownerUid: "ownerA", shopName: "Kaveri Pharmacy" }));
    await assertSucceeds(setDoc(doc(dbPharmacistA, "ph_orgs", "ownerA", "bills", "ph_b1"), { idempotencyKey: "ph_b1", billNo: "PH-001", grandTotalInr: 105 }));
    await assertSucceeds(setDoc(doc(dbPharmacistA, "ph_orgs", "ownerA", "schedule_h1_register", "h1_001"), {
      billNo: "PH-001", doctorName: "Dr. Rao", patientName: "Ramesh", drugName: "Azee 500"
    }));
    await assertFails(updateDoc(doc(dbOwnerA, "ph_orgs", "ownerA", "schedule_h1_register", "h1_001"), { doctorName: "Tampered" }));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_orgs", "ownerA", "schedule_h1_register", "h1_001")));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_orgs", "ownerA", "bills", "ph_b1")));
    await assertFails(setDoc(doc(dbCaA, "ph_orgs", "ownerA", "bills", "ph_ca"), { idempotencyKey: "ph_ca", billNo: "PH-CA" }));
    await assertFails(getDoc(doc(dbRetailOnly, "ph_orgs", "ownerA", "schedule_h1_register", "h1_001")));
  });

  await runCase("EMU-26", "PharmaDistFlow-ERP (ph_dist_orgs): Owner/Stockist-Op ALLOWED on wholesale invoices & dispatch_logs; CA Read-Only, Cross-Tenant & Invoice Delete DENIED (v65.0)", async () => {
    await assertSucceeds(setDoc(doc(dbOwnerA, "ph_dist_orgs", "ownerA"), { ownerUid: "ownerA", companyName: "Kaveri Pharma Distributors" }));
    await assertSucceeds(setDoc(doc(dbStockistOpA, "ph_dist_orgs", "ownerA", "invoices", "pd_inv1"), { idempotencyKey: "pd_inv1", invoiceNo: "PD-001", grandTotalInr: 12450 }));
    await assertSucceeds(setDoc(doc(dbStockistOpA, "ph_dist_orgs", "ownerA", "dispatch_logs", "dp_1"), { routeBeat: "Beat 1", coldChain: true }));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_dist_orgs", "ownerA", "invoices", "pd_inv1")));
    await assertFails(updateDoc(doc(dbOwnerA, "ph_dist_orgs", "ownerA", "dispatch_logs", "dp_1"), { routeBeat: "Tampered" }));
    await assertFails(setDoc(doc(dbCaA, "ph_dist_orgs", "ownerA", "invoices", "pd_ca"), { idempotencyKey: "pd_ca", invoiceNo: "PD-CA" }));
    await assertFails(getDoc(doc(dbRetailOnly, "ph_dist_orgs", "ownerA", "invoices", "pd_inv1")));
  });

  await runCase("EMU-27", "Pharma B2B Marketplace (ph_b2b/hub): Connected Retailer/Stockist ALLOWED on orders & dispatches; CA Read-Only, Cross-Tenant & Invoice Delete DENIED (v66.1)", async () => {
    await assertSucceeds(setDoc(doc(dbPharmacistA, "ph_b2b", "hub", "orders", "pbo_1"), {
      idempotencyKey: "pbo_1", retailerOrgId: "ownerA", distributorOrgId: "distB", status: "PLACED", grandTotalInr: 12500
    }));
    await assertSucceeds(getDoc(doc(dbPharmacistA, "ph_b2b", "hub", "orders", "pbo_1")));
    await assertSucceeds(setDoc(doc(dbStockistOpA, "ph_b2b", "hub", "dispatches_invoices", "pdi_1"), {
      idempotencyKey: "pdi_1", retailerOrgId: "retX", distributorOrgId: "ownerA", status: "DISPATCHED", grandTotalInr: 12500
    }));
    await assertFails(updateDoc(doc(dbOwnerA, "ph_b2b", "hub", "dispatches_invoices", "pdi_1"), { grandTotalInr: 1 }));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_b2b", "hub", "dispatches_invoices", "pdi_1")));
    await assertFails(setDoc(doc(dbCaA, "ph_b2b", "hub", "orders", "pbo_ca"), {
      idempotencyKey: "pbo_ca", retailerOrgId: "ownerA", distributorOrgId: "distB", status: "PLACED"
    }));
    await assertFails(getDoc(doc(dbRetailOnly, "ph_b2b", "hub", "orders", "pbo_1")));
  });

  await runCase("EMU-28", "Pharma Phase 4 (branch_transfers, prescriptions & warehouse_transfers): Operator ALLOWED create; Delete, CA Write & Cross-Tenant DENIED (v67.0)", async () => {
    await assertSucceeds(setDoc(doc(dbPharmacistA, "ph_orgs", "ownerA", "branch_transfers", "r55_1"), {
      idempotencyKey: "r55_1", fromBranch: "Jayanagar", toBranch: "Indiranagar", grandTotalInr: 4500
    }));
    await assertSucceeds(setDoc(doc(dbPharmacistA, "ph_orgs", "ownerA", "prescriptions", "rx_1"), {
      idempotencyKey: "rx_1", billNo: "PH-001", rxHash: "RXH-12345678", schedule: "H1"
    }));
    await assertSucceeds(setDoc(doc(dbStockistOpA, "ph_dist_orgs", "ownerA", "warehouse_transfers", "w55_1"), {
      idempotencyKey: "w55_1", fromBranch: "Peenya", toBranch: "South Depot", grandTotalInr: 22000
    }));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_orgs", "ownerA", "prescriptions", "rx_1")));
    await assertFails(deleteDoc(doc(dbOwnerA, "ph_dist_orgs", "ownerA", "warehouse_transfers", "w55_1")));
    await assertFails(setDoc(doc(dbCaA, "ph_orgs", "ownerA", "branch_transfers", "r55_ca"), { idempotencyKey: "r55_ca" }));
    await assertFails(getDoc(doc(dbRetailOnly, "ph_orgs", "ownerA", "prescriptions", "rx_1")));
  });
} finally {
  await testEnv.cleanup();
}

const summaryFile = process.env.GITHUB_STEP_SUMMARY;
if (summaryFile) {
  const rows = results.map((r) => `| ${r.status === "PASS" ? "✅ PASS" : "❌ FAIL"} | \`${r.id}\` | ${r.name} | ${r.detail} |`).join("\n");
  fs.appendFileSync(summaryFile, `\n## 🛡️ FlowVerse v67.0 — Firebase Firestore Emulator Security Report (${passed}/${results.length} PASS)\n\n| Status | ID | Security Scenario | Result |\n|---|---|---|---|\n${rows}\n`, "utf-8");
}

console.log(`\nEmulator Security Suite Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
