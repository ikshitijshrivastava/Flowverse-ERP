// Unified Firebase Spark Configuration & Shared Metadata for FlowVerse-ERP (v66.0.0)
export const FLOWVERSE_VERSION = "66.0.0";
export const FLOWVERSE_SHORT_VERSION = "v66.0";
export const FLOWVERSE_BUILD_META = Object.freeze({
  version: "66.0.0",
  shortVersion: "v66.0",
  releaseDate: "2026-12-29",
  channel: "STABLE",
  releaseLabel: "v66.0 PHARMA B2B MARKETPLACE LAUNCH (PHASE 3): Live Multi-Distributor <-> Multi-Retailer Pharma B2B Exchange (ph_b2b) Built Inside PharmaRetailFlow-ERP & PharmaDistFlow-ERP — Mutual Form 20/21 <-> 20B/21B DL KYC Gate, Salt/PTR/10+1 Price Comparator, Split-Cart Multi-Stockist POs, 1-Tap FEFO Dispatch, 1-Tap Auto-GRN, Sec 34 (30-Nov) Return Advisor & Shared Ledger",
  manifestSchema: "FLOWVERSE_MANIFEST_V66",
  rulesTier: "UNIFIED_5APP_RULES",
  rulesBudgetNote: "~160 KB non-comment (< 168 KB AST-safe budget)",
  projectId: "flowverse-erp",
  region: "asia-south1 (Mumbai, India)",
  qaEmulatorTests: 27,
  qaPlaywrightTests: 54,
  qaNodeSuites: 15,
  qaLiveFirestoreSuites: 4,
  modules: Object.freeze([
    { name: "Customer Console (/)", version: "66.0.0", engine: "Native ESM + SSO Hub" },
    { name: "Vendor Command Console (/vendor/)", version: "66.0.0", engine: "Isolated Admin Console" },
    { name: "DistributionFlow-ERP (/distribution/)", version: "66.0.0", engine: "DMS + Beats + Offline Queue" },
    { name: "RetailFlow POS (/retail/)", version: "66.0.0", engine: "POS + Barcode + Offline Queue" },
    { name: "BuildFlow-ERP (/build/)", version: "66.0.0", engine: "BOQ + Requisitions + Stock Sync" },
    { name: "StockFlow-ERP (/stock/)", version: "66.0.0", engine: "Multi-WH WAC/FIFO Ledger" },
    { name: "RestaurantFlow POS & QR (/restaurant/)", version: "66.0.0", engine: "KDS + Thermal + Guest QR" },
    { name: "HRMSFlow Indian HRMS (/hrms/ · hrmsflow.pages.dev)", version: "66.0.0", engine: "12 Modules + Payroll + Compliance" },
    { name: "CRMSFlow Indian CRM (/crm/ · crmsflow.pages.dev)", version: "66.0.0", engine: "11 Modules + Kanban + GST Quotes + DPDP" },
    { name: "AccountsFlow-ERP (/accounts/)", version: "66.0.0", engine: "GST, TDS, Cashflow Runway, Petty Cash & CA Books" }
  ])
});

export const FLOWVERSE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDT86ENFi3OiEU6C1nDTcpUt9i3tCTBER8",
  authDomain: "flowverse-erp.firebaseapp.com",
  projectId: "flowverse-erp",
  storageBucket: "flowverse-erp.firebasestorage.app",
  messagingSenderId: "106814384862",
  appId: "1:106814384862:web:a143ee7804b31701fcb04f"
};

export const FLOWVERSE_APPS = [
  {
    id: "distribution",
    name: "DistributionFlow-ERP",
    shortName: "Distribution",
    path: "/distribution/",
    standaloneUrl: "https://distributionflow-erp.pages.dev",
    repo: "DistributionFlow-ERP-",
    badge: "B2B + GST + SFA",
    color: "#2563EB",
    icon: "DF",
    defaultMonthlyInr: 1999,
    segment: "Distributors & Wholesalers",
    description:
      "Complete Indian distribution ERP with GST billing, FEFO batch inventory, SFA field force, B2B marketplace, and Tally/SAP integration."
  },
  {
    id: "retail",
    name: "RetailFlow-ERP",
    shortName: "RetailFlow-ERP",
    path: "/retail/",
    standaloneUrl: "https://retailflow-erp.pages.dev",
    repo: "DistributionFlow-ERP-",
    badge: "Counter POS + Khata",
    color: "#1D4ED8",
    icon: "RF",
    defaultMonthlyInr: 799,
    segment: "Kirana & Retail Shops",
    description:
      "Fast offline-first Indian retail counter POS, UPI QR billing, khata payments, purchase bill scan, and direct distributor ordering."
  },
  {
    id: "build",
    name: "BuildFlow-ERP",
    shortName: "BuildFlow",
    path: "/build/",
    standaloneUrl: "https://buildflow-erp.pages.dev",
    repo: "BuildFlow-ERP",
    badge: "Builders & Contractors",
    color: "#F97316",
    icon: "BF",
    defaultMonthlyInr: 2499,
    segment: "Builders, Developers & Contractors",
    description:
      "End-to-end construction project ERP covering BOQ, site progress, Gantt milestones, variations, stock allocation, and contractor billing."
  },
  {
    id: "stock",
    name: "StockFlow-ERP",
    shortName: "StockFlow",
    path: "/stock/",
    standaloneUrl: "https://stockflow-erp.pages.dev",
    repo: "StockFlow",
    badge: "Warehouse & Billing",
    color: "#0B1120",
    icon: "SF",
    defaultMonthlyInr: 1299,
    segment: "Traders & Warehouses",
    description:
      "Inventory, multi-warehouse stock control, GST invoicing, purchase bills, bank statement reconciliation, and net profit P&L reporting."
  },
  {
    id: "restaurant",
    name: "RestaurantFlow-ERP",
    shortName: "RestaurantFlow-ERP",
    path: "/restaurant/",
    standaloneUrl: "https://restaurantflow-erp.pages.dev",
    repo: "RestaurantFlow-",
    badge: "QR Ordering & POS",
    color: "#7C3AED",
    icon: "RS",
    defaultMonthlyInr: 1199,
    segment: "Restaurants, Cafes & Cloud Kitchens",
    description:
      "Complete restaurant operations with table QR dine-in menus, kitchen order tracking, rapid counter billing, and GST receipts."
  },
  {
    id: "hrms",
    name: "HRMSFlow",
    shortName: "HRMSFlow",
    path: "/hrms/",
    standaloneUrl: "https://hrmsflow.pages.dev",
    repo: "Flowverse-ERP/hrms",
    badge: "HR, Payroll & Compliance",
    color: "#2563EB",
    icon: "👥",
    defaultMonthlyInr: 1499,
    segment: "Indian MSMEs & Multi-Branch Teams",
    description:
      "Commercial Indian HRMS: Org Setup, Employees, Recruitment, Attendance/Shifts/OT, Leave, Configurable Payroll/PF/ESI/PT/TDS/FnF, Expenses, Performance, Assets, ESS, Exit & Legal Compliance Register."
  },
  {
    id: "crm",
    name: "CRMSFlow",
    shortName: "CRMSFlow",
    path: "/crm/",
    standaloneUrl: "https://crmsflow.pages.dev",
    repo: "Flowverse-ERP/crm",
    badge: "Leads, Pipeline & GST Quotes",
    color: "#2563EB",
    icon: "🎯",
    defaultMonthlyInr: 1299,
    segment: "Indian MSMEs, B2B/B2C Sales & Service Teams",
    description:
      "Commercial Indian CRM: Customers & Contacts, Quick Leads & Scoring, Drag-and-Drop Sales Pipeline, Follow-Ups & Reminders, GST Quotations & Order Handoff, Sales Targets, Service Tickets, Consent-Based Campaigns & DPDP Controls."
  },
  {
    id: "accounts",
    name: "AccountsFlow-ERP",
    shortName: "AccountsFlow",
    path: "/accounts/",
    standaloneUrl: "https://flowverse-erp.pages.dev/accounts/",
    repo: "Flowverse-ERP/accounts",
    badge: "GST, TDS & CA Books",
    color: "#1D4ED8",
    icon: "AF",
    defaultMonthlyInr: 1499,
    segment: "Business Owners, Accountants & CAs",
    description:
      "Unified Indian accounting & statutory compliance suite: 90-Day Cashflow Runway, Monthly/Multi-GSTIN/Annual GST Recon, TDS Challan 281, Fixed-Asset WDV/SLM Register, Bank Loans/EMI, Petty-Cash Imprest & Year-End Audit Close."
  },
  {
    id: "pharma",
    name: "PharmaRetailFlow-ERP",
    shortName: "PharmaRetailFlow-ERP",
    path: "/pharma/",
    standaloneUrl: "https://pharmaretailflow-erp.pages.dev",
    repo: "Flowverse-ERP/pharma",
    badge: "Chemist POS + H1 + FEFO",
    color: "#2563EB",
    icon: "PR",
    defaultMonthlyInr: 1199,
    segment: "Retail Pharmacies, Chemists & Medical Chains",
    description:
      "Indian Pharmaceutical Retail ERP for single-phone chemists & multi-till chains: GST 2.0 (0%/5%/18%), Auto-FEFO expiry block, Strip/Loose tablet billing, 10+1 stockist purchase, Schedule H1/X 3-year registers & 2–8°C cold-chain logs."
  },
  {
    id: "pharmadist",
    name: "PharmaDistFlow-ERP",
    shortName: "PharmaDistFlow-ERP",
    path: "/pharmadist/",
    standaloneUrl: "https://pharmadistflow-erp.pages.dev",
    repo: "Flowverse-ERP/pharmadist",
    badge: "Stockist B2B + 20B/21B",
    color: "#7C3AED",
    icon: "PD",
    defaultMonthlyInr: 1799,
    segment: "Pharma Stockists, Wholesalers & C&F Distributors",
    description:
      "Indian Pharmaceutical Wholesale & Stockist ERP: Form 20B/21B Drug License, Rule 65(5) Chemist Form 20/21 DL verification gate, Principal PTS/PTR inward schemes, FEFO B2B GST 2.0 billing, Cold-Chain route dispatch & chemist expiry credit notes."
  }
];

export const DEFAULT_COMMERCIAL_PLANS = [
  {
    id: "dist-pro",
    name: "DistributionFlow Pro",
    tagline: "Full Indian DMS with GST, FEFO, SFA & Tally/SAP export",
    segment: "Distributors & C&F Agents",
    modules: ["distribution"],
    monthlyInr: 1999,
    annualInr: 19990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 15, maxBranches: 3, maxStorageMb: 250, maxGstins: 2 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "retail-starter",
    name: "RetailFlow Shop POS",
    tagline: "Offline-first retail counter POS, UPI QR & Khata management",
    segment: "Retailers & Kirana Stores",
    modules: ["retail"],
    monthlyInr: 799,
    annualInr: 7990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 5, maxBranches: 1, maxStorageMb: 100, maxGstins: 1 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "b2b-commerce-combo",
    name: "Distribution + Retail B2B Combo",
    tagline: "Connected wholesale distribution, retail POS & AccountsFlow-ERP GST/CA books under one roof",
    segment: "Multi-Format Wholesale & Retail Groups",
    modules: ["distribution", "retail", "accounts"],
    monthlyInr: 2499,
    annualInr: 24990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 25, maxBranches: 5, maxStorageMb: 400, maxGstins: 3 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "buildflow-pro",
    name: "BuildFlow Contractor Suite",
    tagline: "BOQ, variations, Gantt milestones, site stock & AccountsFlow-ERP statutory accounting",
    segment: "Builders & Infrastructure Contractors",
    modules: ["build", "accounts"],
    monthlyInr: 2499,
    annualInr: 24990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 20, maxBranches: 5, maxStorageMb: 300, maxGstins: 2 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "stockflow-gst",
    name: "StockFlow Warehouse & GST",
    tagline: "Warehouse stock control, billing, bank recon & net profit P&L",
    segment: "Traders, Stockists & Warehouses",
    modules: ["stock"],
    monthlyInr: 1299,
    annualInr: 12990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 10, maxBranches: 2, maxStorageMb: 200, maxGstins: 2 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "restaurant-pos",
    name: "RestaurantFlow QR & POS",
    tagline: "QR dine-in ordering, kitchen queue & GST restaurant billing",
    segment: "Restaurants, QSRs & Cafes",
    modules: ["restaurant"],
    monthlyInr: 1199,
    annualInr: 11990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 12, maxBranches: 2, maxStorageMb: 150, maxGstins: 2 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "hrmsflow-starter",
    name: "HRMSFlow MSME Starter",
    tagline: "Standalone Indian HRMS: Employees, Attendance, Leave, ESS & Simple Payroll",
    segment: "Small Indian Businesses (up to 25 staff)",
    modules: ["hrms"],
    monthlyInr: 999,
    annualInr: 9990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 25, maxBranches: 2, maxStorageMb: 150, maxGstins: 1 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "hrmsflow-pro",
    name: "HRMSFlow Commercial Pro",
    tagline: "Full 12-module HRMS: Payroll, PF/ESI/PT/TDS/FnF, Compliance Register & Multi-App Sync",
    segment: "Growing MSMEs & Multi-Branch Teams (up to 150 staff)",
    modules: ["hrms"],
    monthlyInr: 1499,
    annualInr: 14990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 150, maxBranches: 10, maxStorageMb: 500, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "crmsflow-starter",
    name: "CRMSFlow MSME Starter",
    tagline: "Standalone Indian CRM: Quick Leads, Follow-Ups, Customers & GST Quotations",
    segment: "Small Sales Teams & Solo Owners (up to 10 reps)",
    modules: ["crm"],
    monthlyInr: 799,
    annualInr: 7990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 10, maxBranches: 2, maxStorageMb: 150, maxGstins: 1 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "crmsflow-pro",
    name: "CRMSFlow Commercial Pro",
    tagline: "Full 11-module CRM: Visual Pipeline, Approvals, Service Tickets, Campaigns, DPDP & 8-App Sync",
    segment: "Growing MSMEs & Multi-Territory Sales Teams (up to 50 reps)",
    modules: ["crm"],
    monthlyInr: 1299,
    annualInr: 12990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 50, maxBranches: 10, maxStorageMb: 500, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "accountsflow-starter",
    name: "AccountsFlow-ERP MSME Starter",
    tagline: "Standalone GST Pack, GSTR-2B Recon, TDS Challan 281, Petty Cash & Statutory Due-Date Radar",
    segment: "Small Indian Businesses & Proprietors (1 GSTIN)",
    modules: ["accounts"],
    monthlyInr: 899,
    annualInr: 8990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 5, maxBranches: 2, maxStorageMb: 150, maxGstins: 1 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "accountsflow-pro",
    name: "AccountsFlow-ERP CA & Statutory Pro",
    tagline: "Full Accounting & CA Pack: Multi-GSTIN GSTR-1, Annual Recon, Fixed Assets, Loans/EMI, CA Binder & MSME 43B(h)",
    segment: "Growing MSMEs, Multi-Branch Accountants & CAs",
    modules: ["accounts"],
    monthlyInr: 1499,
    annualInr: 14990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 15, maxBranches: 10, maxStorageMb: 500, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "flowverse-growth-suite",
    name: "FlowVerse 5-App MSME Growth Suite",
    tagline: "DistributionFlow, RetailFlow POS, StockFlow, CRMSFlow + AccountsFlow-ERP unified for growing MSMEs",
    segment: "Growing Traders, Distributors & Multi-Store Retail",
    modules: ["distribution", "retail", "stock", "crm", "accounts"],
    monthlyInr: 3499,
    annualInr: 34990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 40, maxBranches: 10, maxStorageMb: 512, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "pharmaflow-starter",
    name: "PharmaRetailFlow-ERP Chemist Starter",
    tagline: "Handset-first Indian Pharmacy POS with FEFO expiry lock, Strip/Loose billing, GST 2.0 (0%/5%/18%) & Schedule H1",
    segment: "Single Medical Stores & Neighbourhood Chemists",
    modules: ["pharma"],
    monthlyInr: 1199,
    annualInr: 11990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 5, maxBranches: 1, maxStorageMb: 256, maxGstins: 1 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "pharmaflow-chain-pro",
    name: "PharmaRetailFlow-ERP Multi-Till & Chain Pro",
    tagline: "Multi-till pharmacy chain + AccountsFlow-ERP CA Books + StockFlow central warehouse sync",
    segment: "Multi-Till Chemists, Hospital Pharmacies & Pharmacy Chains",
    modules: ["pharma", "accounts", "stock"],
    monthlyInr: 2499,
    annualInr: 24990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 30, maxBranches: 10, maxStorageMb: 512, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "pharmadist-starter",
    name: "PharmaDistFlow-ERP Stockist Starter",
    tagline: "Wholesale Pharma Stockist ERP: Form 20B/21B, Rule 65(5) Chemist DL Gate, PTS/PTR Inward & GST 2.0 B2B Billing",
    segment: "Independent Pharma Wholesalers & District Stockists",
    modules: ["pharmadist", "accounts"],
    monthlyInr: 1799,
    annualInr: 17990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 10, maxBranches: 2, maxStorageMb: 512, maxGstins: 2 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "pharmadist-pro",
    name: "PharmaDistFlow-ERP Super-Stockist & B2B Pro",
    tagline: "Multi-warehouse pharma distributor + PharmaRetailFlow B2B trade network + AccountsFlow CA Books",
    segment: "Large Pharma Stockists, C&Fs & Regional Healthcare Distributors",
    modules: ["pharmadist", "pharma", "accounts", "stock"],
    monthlyInr: 3499,
    annualInr: 34990,
    gstRate: 18,
    trialDays: 14,
    quotas: { maxUsers: 40, maxBranches: 10, maxStorageMb: 1024, maxGstins: 5 },
    showInCustomerCatalog: true,
    active: true
  },
  {
    id: "flowverse-enterprise-all",
    name: "FlowVerse All-10 Enterprise Suite",
    tagline: "All 10 integrated apps incl. PharmaRetailFlow-ERP, PharmaDistFlow-ERP, AccountsFlow-ERP, HRMSFlow & CRMSFlow unified with SSO",
    segment: "Multi-Industry Business Conglomerates & Pharmacy Groups",
    modules: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"],
    monthlyInr: 7499,
    annualInr: 74990,
    gstRate: 18,
    trialDays: 30,
    quotas: { maxUsers: 150, maxBranches: 40, maxStorageMb: 2048, maxGstins: 15 },
    showInCustomerCatalog: true,
    active: true
  }
];

export const VENDOR_ROLES = {
  super_admin: "Super Admin (Full Control)",
  vendor_commercial: "Commercial & Plans Head",
  vendor_ops: "Release & Ops Manager",
  vendor_support: "Customer Support"
};

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatInr(amount) {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return "₹0";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

export function isValidIsoDate(val) {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export function isDateExpiredIst(validUntil) {
  if (!isValidIsoDate(validUntil)) return false;
  const expiryMs = new Date(validUntil.trim() + "T23:59:59+05:30").getTime();
  return !Number.isNaN(expiryMs) && Date.now() > expiryMs;
}

export function daysUntilIst(validUntil) {
  if (!isValidIsoDate(validUntil)) return null;
  const expiryMs = new Date(validUntil.trim() + "T23:59:59+05:30").getTime();
  if (Number.isNaN(expiryMs)) return null;
  return Math.ceil((expiryMs - Date.now()) / (24 * 60 * 60 * 1000));
}

export function addCalendarDaysIso(baseIso, days) {
  const safeDays = Number.isFinite(Number(days)) ? Math.trunc(Number(days)) : 0;
  if (!isValidIsoDate(baseIso)) {
    const fallback = new Date(Date.now() + 330 * 60 * 1000 + safeDays * 86400000);
    return fallback.toISOString().slice(0, 10);
  }
  const parts = baseIso.trim().split("-").map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + safeDays));
  return dt.toISOString().slice(0, 10);
}

export function addDaysIsoIst(daysOrBaseIso, maybeDays) {
  if (typeof daysOrBaseIso === "string" && isValidIsoDate(daysOrBaseIso)) {
    return addCalendarDaysIso(daysOrBaseIso, maybeDays);
  }
  const safeDays = Number.isFinite(Number(daysOrBaseIso)) ? Number(daysOrBaseIso) : 0;
  const target = new Date(Date.now() + 330 * 60 * 1000 + safeDays * 86400000);
  return target.toISOString().slice(0, 10);
}

export function isStrictValidGstin(gstin) {
  const s = String(gstin || "").trim().toUpperCase();
  if (!s) return false;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(s);
}

// Optional-field validator for Business Profile inputs where blank means "unregistered / leave empty".
// For required GSTIN checks (e-Invoice, B2B classification, branch registration), ALWAYS use isStrictValidGstin().
export function isValidGstin(gstin) {
  const s = String(gstin || "").trim().toUpperCase();
  if (!s) return true;
  return isStrictValidGstin(s);
}

export function isStrictValidPan(pan) {
  const s = String(pan || "").trim().toUpperCase();
  if (!s) return false;
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(s);
}

// Optional-field validator for Business Profile inputs where blank means "not provided".
// For statutory checks (TDS Sec 206AA missing-PAN 20% rate), ALWAYS use isStrictValidPan().
export function isValidPan(pan) {
  const s = String(pan || "").trim().toUpperCase();
  if (!s) return true;
  return isStrictValidPan(s);
}

export function formatTimestamp(ts) {
  if (!ts) return "—";
  try {
    const d = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "—";
  }
}

export function friendlyAuthError(err) {
  const code = String(err?.code || "").toLowerCase();
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Email not registered yet or password is incorrect. If this is your first time, switch to the Create Account tab; otherwise tap Forgot Password.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Switch to Sign In (or tap Forgot Password to reset it).";
  }
  if (code === "auth/weak-password") {
    return "Password is too weak. Use at least 6 characters (mix letters and numbers).";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Wait a few minutes or tap Forgot Password to reset via email.";
  }
  if (code === "auth/requires-recent-login") {
    return "For security, please sign out and sign in again before changing your password.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error. Check your internet connection and retry.";
  }
  return err?.message || err?.code || "Authentication error. Please try again.";
}

export const WORKSPACE_STAFF_ROLES = {
  workspace_owner: { label: "Business Owner (Full Control)", readOnly: false },
  manager: { label: "Branch / Operations Manager", readOnly: false },
  billing_operator: { label: "Billing & GST Operator", readOnly: false },
  cashier: { label: "Counter Cashier (POS)", readOnly: false },
  steward: { label: "Restaurant Steward / Waiter", readOnly: false },
  kitchen: { label: "Kitchen Chef / KDS Operator", readOnly: false },
  storekeeper: { label: "Store / Warehouse Incharge", readOnly: false },
  site_engineer: { label: "Site / Project Engineer", readOnly: false },
  sales_rep: { label: "Field Salesman / Order Booker", readOnly: false },
  hr_admin: { label: "HR Admin / People Ops", readOnly: false },
  employee: { label: "Employee (HR Self-Service)", readOnly: false },
  crm_support: { label: "CRM Customer Service / Support Desk", readOnly: false },
  ca_auditor: { label: "CA / Auditor (Read-Only Compliance)", readOnly: true }
};

export const RESTAURANT_ROLE_MATRIX = {
  workspace_owner: {
    takeOrder: true, fireKot: true, kdsOperate: true, acceptRejectQr: true,
    settleBill: true, refundVoid: true, manageMenu: true, toggle86: true,
    manageTablesQr: true, viewReports: true, exportGst: true, manageSettings: true,
    defaultTab: "floor"
  },
  manager: {
    takeOrder: true, fireKot: true, kdsOperate: true, acceptRejectQr: true,
    settleBill: true, refundVoid: true, manageMenu: true, toggle86: true,
    manageTablesQr: true, viewReports: true, exportGst: true, manageSettings: true,
    defaultTab: "floor"
  },
  cashier: {
    takeOrder: true, fireKot: true, kdsOperate: false, acceptRejectQr: true,
    settleBill: true, refundVoid: false, manageMenu: false, toggle86: false,
    manageTablesQr: false, viewReports: true, exportGst: false, manageSettings: false,
    defaultTab: "floor"
  },
  billing_operator: {
    takeOrder: true, fireKot: true, kdsOperate: false, acceptRejectQr: true,
    settleBill: true, refundVoid: false, manageMenu: false, toggle86: false,
    manageTablesQr: false, viewReports: true, exportGst: true, manageSettings: false,
    defaultTab: "floor"
  },
  steward: {
    takeOrder: true, fireKot: true, kdsOperate: false, acceptRejectQr: true,
    settleBill: false, refundVoid: false, manageMenu: false, toggle86: false,
    manageTablesQr: false, viewReports: false, exportGst: false, manageSettings: false,
    defaultTab: "floor"
  },
  kitchen: {
    takeOrder: false, fireKot: false, kdsOperate: true, acceptRejectQr: false,
    settleBill: false, refundVoid: false, manageMenu: false, toggle86: true,
    manageTablesQr: false, viewReports: false, exportGst: false, manageSettings: false,
    defaultTab: "kds"
  },
  ca_auditor: {
    takeOrder: false, fireKot: false, kdsOperate: false, acceptRejectQr: false,
    settleBill: false, refundVoid: false, manageMenu: false, toggle86: false,
    manageTablesQr: false, viewReports: true, exportGst: true, manageSettings: false,
    defaultTab: "reports"
  }
};

export function hasRestaurantPermission(roleKey, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  const matrix = RESTAURANT_ROLE_MATRIX[key] || RESTAURANT_ROLE_MATRIX.steward;
  return Boolean(matrix[permKey]);
}

export function generateStaffInviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const randBytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(randBytes);
  } else {
    for (let i = 0; i < 8; i++) randBytes[i] = Math.floor(Math.random() * 256);
  }
  let raw = "";
  for (let i = 0; i < 8; i++) raw += chars[randBytes[i] % chars.length];
  return `FV-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export const INDIAN_GST_STATES = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra",
  "28": "Andhra Pradesh (Old)",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh"
};

export function parseGstinMetadata(rawGstin) {
  const clean = String(rawGstin || "").trim().toUpperCase();
  if (!clean) return { valid: true, empty: true, stateCode: "", stateName: "", pan: "", gstType: "UNREGISTERED" };
  const valid = isStrictValidGstin(clean);
  const stateCode = clean.slice(0, 2);
  const stateName = INDIAN_GST_STATES[stateCode] || "";
  const pan = clean.length >= 12 ? clean.slice(2, 12) : "";
  return {
    valid: valid && Boolean(stateName),
    empty: false,
    stateCode,
    stateName,
    pan,
    gstType: "REGULAR"
  };
}

export function getCurrentIndianFy() {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth() + 1; // 1..12
  const startYear = m >= 4 ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export const WORKSPACE_FLEX_MODES = {
  SIMPLE: {
    id: "SIMPLE",
    icon: "🟢",
    labelEn: "Simple Mode",
    labelHi: "आसान मोड (Simple)",
    segment: "Solo Shop / Micro MSME",
    summaryEn: "Zero jargon. Focuses on fast billing, UPI QR, party khata, low-stock alerts & WhatsApp sharing.",
    summaryHi: "बिल्कुल आसान। तेज़ बिलिंग, UPI QR, उधार खाता, स्टॉक अलर्ट और WhatsApp शेयरिंग।",
    features: ["1-Tap Quick Billing", "Party Khata & UPI QR", "WhatsApp Reminders", "Silent MCA Audit Log"]
  },
  GROWTH: {
    id: "GROWTH",
    icon: "🔵",
    labelEn: "Growth Mode",
    labelHi: "ग्रोथ मोड (Growth)",
    segment: "Organised MSME (₹1–10 Cr)",
    summaryEn: "Adds multi-staff roles, credit limits, batch/FEFO stock, bank recon & GSTR-1/3B + Tally exports.",
    summaryHi: "स्टाफ रोल्स, क्रेडिट लिमिट, बैच/FEFO स्टॉक, बैंक मिलान और GSTR/Tally एक्सपोर्ट।",
    features: ["Staff Roles & Quotas", "GSTR-1 / 3B & Tally", "Credit Limits & FEFO", "e-Invoice (₹5 Cr+)"]
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    icon: "🟣",
    labelEn: "Enterprise Mode",
    labelHi: "एंटरप्राइज़ मोड (Enterprise)",
    segment: "Multi-Branch / ₹10 Cr+ / Pvt Ltd",
    summaryEn: "Full corporate governance: Maker-Checker approvals, FY Period Locking, 30-day e-Invoice IRP tracker & CA Audit Pack.",
    summaryHi: "मेकर-चेकर अप्रूवल, पीरियड लॉक, 30-दिन e-Invoice IRP ट्रैकर और CA ऑडिट पैक।",
    features: ["Maker-Checker Approvals", "Books Period Lock", "30-Day IRP e-Invoice", "CA Read-Only & 8-Yr MCA Log"]
  }
};

export const ATO_BUSINESS_CATEGORIES = [
  {
    id: "ATO_LT_10L",
    shortLabel: "< ₹10L",
    label: "Less than ₹10 Lakhs (Nano / Starter)",
    labelHi: "₹10 लाख से कम (स्टार्टर दुकान)",
    icon: "🌱",
    bandMinLakhs: 0,
    bandMaxLakhs: 10,
    workspaceMode: "SIMPLE",
    eInvoiceMandatory: false,
    irp30DayWindow: false,
    gstGuidance: "Below GST threshold — fast bill, UPI QR & party khata (optional GST).",
    approvalThresholdInr: 100000,
    requireMakerChecker: false,
    recommendedQuotas: { maxUsers: 2, maxBranches: 1, maxDevices: 2, maxStorageMb: 100, maxGstins: 1 },
    preferredPlanIds: ["retail-starter", "crmsflow-starter", "hrmsflow-starter", "restaurant-pos", "stockflow-gst"],
    suggestedAddonIds: ["crm"],
    summary: "Zero-jargon Simple Mode for solo shops & nano startups under ₹10L ATO."
  },
  {
    id: "ATO_10L_25L",
    shortLabel: "₹10L – ₹25L",
    label: "> ₹10L to < ₹25L (Micro Shop)",
    labelHi: "₹10 लाख से ₹25 लाख (माइक्रो शॉप)",
    icon: "🏪",
    bandMinLakhs: 10,
    bandMaxLakhs: 25,
    workspaceMode: "SIMPLE",
    eInvoiceMandatory: false,
    irp30DayWindow: false,
    gstGuidance: "Services GST watch (₹20L threshold) · Composition or Regular GST ready.",
    approvalThresholdInr: 100000,
    requireMakerChecker: false,
    recommendedQuotas: { maxUsers: 3, maxBranches: 1, maxDevices: 3, maxStorageMb: 150, maxGstins: 1 },
    preferredPlanIds: ["retail-starter", "restaurant-pos", "stockflow-gst", "crmsflow-starter", "hrmsflow-starter"],
    suggestedAddonIds: ["crm", "stock"],
    summary: "Simple Mode with fast billing, khata, UPI QR & GST threshold readiness for ₹10L–25L ATO."
  },
  {
    id: "ATO_25L_50L",
    shortLabel: "₹25L – ₹50L",
    label: "> ₹25L to < ₹50L (Growing Micro)",
    labelHi: "₹25 लाख से ₹50 लाख (बढ़ता माइक्रो बिज़नेस)",
    icon: "◈",
    bandMinLakhs: 25,
    bandMaxLakhs: 50,
    workspaceMode: "SIMPLE",
    eInvoiceMandatory: false,
    irp30DayWindow: false,
    gstGuidance: "Goods GST threshold (₹40L) · GSTR-1, QRMP & Composition/Regular GST ready.",
    approvalThresholdInr: 75000,
    requireMakerChecker: false,
    recommendedQuotas: { maxUsers: 5, maxBranches: 2, maxDevices: 5, maxStorageMb: 200, maxGstins: 1 },
    preferredPlanIds: ["stockflow-gst", "retail-starter", "restaurant-pos", "dist-pro", "crmsflow-starter", "hrmsflow-starter"],
    suggestedAddonIds: ["accounts", "stock", "crm", "hrms"],
    summary: "Simple-to-Growth bridge with multi-counter billing, GSTR-1 & stock tracking for ₹25L–50L ATO."
  },
  {
    id: "ATO_50L_1CR",
    shortLabel: "₹50L – ₹1Cr",
    label: "> ₹50L to < ₹1 Cr (Established Micro)",
    labelHi: "₹50 लाख से ₹1 करोड़ (स्थापित माइक्रो)",
    icon: "🏬",
    bandMinLakhs: 50,
    bandMaxLakhs: 100,
    workspaceMode: "GROWTH",
    eInvoiceMandatory: false,
    irp30DayWindow: false,
    gstGuidance: "Regular GST, GSTR-1/3B/IMS recon, staff roles, bank recon & Tally XML export.",
    approvalThresholdInr: 50000,
    requireMakerChecker: false,
    recommendedQuotas: { maxUsers: 10, maxBranches: 2, maxDevices: 8, maxStorageMb: 250, maxGstins: 2 },
    preferredPlanIds: ["dist-pro", "stockflow-gst", "b2b-commerce-combo", "buildflow-pro", "restaurant-pos", "hrmsflow-starter", "crmsflow-pro"],
    suggestedAddonIds: ["accounts", "stock", "hrms", "crm"],
    summary: "Growth Mode with staff roles, credit limits, bank recon & Tally exports for ₹50L–1Cr ATO."
  },
  {
    id: "ATO_1CR_5CR",
    shortLabel: "₹1Cr – ₹5Cr",
    label: "> ₹1 Cr to < ₹5 Cr (Small Enterprise)",
    labelHi: "₹1 करोड़ से ₹5 करोड़ (स्मॉल एंटरप्राइज)",
    icon: "🏢",
    bandMinLakhs: 100,
    bandMaxLakhs: 500,
    workspaceMode: "GROWTH",
    eInvoiceMandatory: false,
    irp30DayWindow: false,
    gstGuidance: "Regular GST, Batch/FEFO, Multi-Branch Stock, IMS & Tally XML (e-Invoice watch near ₹5Cr).",
    approvalThresholdInr: 35000,
    requireMakerChecker: false,
    recommendedQuotas: { maxUsers: 20, maxBranches: 5, maxDevices: 15, maxStorageMb: 400, maxGstins: 3 },
    preferredPlanIds: ["b2b-commerce-combo", "dist-pro", "buildflow-pro", "hrmsflow-pro", "crmsflow-pro", "stockflow-gst"],
    suggestedAddonIds: ["accounts", "hrms", "crm", "stock"],
    summary: "Full multi-branch Growth suite with B2B marketplace, FEFO, HRMS & CRM for ₹1Cr–5Cr ATO."
  },
  {
    id: "ATO_5CR_10CR",
    shortLabel: "₹5Cr – ₹10Cr",
    label: "> ₹5 Cr to < ₹10 Cr (Medium Enterprise · e-Invoice)",
    labelHi: "₹5 करोड़ से ₹10 करोड़ (मीडियम · e-Invoice अनिवार्य)",
    icon: "🏭",
    bandMinLakhs: 500,
    bandMaxLakhs: 1000,
    workspaceMode: "GROWTH",
    eInvoiceMandatory: true,
    irp30DayWindow: false,
    gstGuidance: "Mandatory e-Invoice (IRN/QR above ₹5Cr) · Maker-Checker Approvals · CA Read-Only Audit.",
    approvalThresholdInr: 25000,
    requireMakerChecker: true,
    recommendedQuotas: { maxUsers: 40, maxBranches: 10, maxDevices: 25, maxStorageMb: 600, maxGstins: 5 },
    preferredPlanIds: ["flowverse-enterprise-all", "b2b-commerce-combo", "buildflow-pro", "hrmsflow-pro", "crmsflow-pro"],
    suggestedAddonIds: ["accounts", "hrms", "crm", "stock"],
    summary: "Medium Enterprise governance with mandatory ₹5Cr+ e-Invoice IRN, Maker-Checker & multi-GSTIN."
  },
  {
    id: "ATO_10CR_PLUS",
    shortLabel: "₹10Cr+",
    label: "> ₹10 Cr and Above (Large / Multi-Branch)",
    labelHi: "₹10 करोड़ और ऊपर (बड़ा मल्टी-ब्रांच एंटरप्राइज)",
    icon: "🏛️",
    bandMinLakhs: 1000,
    bandMaxLakhs: 999999,
    workspaceMode: "ENTERPRISE",
    eInvoiceMandatory: true,
    irp30DayWindow: true,
    gstGuidance: "Mandatory e-Invoice + Strict 30-Day IRP Upload Window · Period Lock · Tally & SAP Packs.",
    approvalThresholdInr: 15000,
    requireMakerChecker: true,
    recommendedQuotas: { maxUsers: 100, maxBranches: 25, maxDevices: 50, maxStorageMb: 1024, maxGstins: 10 },
    preferredPlanIds: ["flowverse-enterprise-all", "b2b-commerce-combo", "buildflow-pro", "hrmsflow-pro", "crmsflow-pro"],
    suggestedAddonIds: ["accounts", "hrms", "crm", "stock", "distribution", "retail"],
    summary: "Enterprise Mode with 30-day IRP alerts, period locks, Maker-Checker, CA Audit & All-8 Suite."
  }
];

export const ATO_BUSINESS_CATEGORY_MAP = Object.fromEntries(
  ATO_BUSINESS_CATEGORIES.map((c) => [c.id, c])
);

export function normalizeAtoCategoryKey(rawKey) {
  const k = String(rawKey || "").trim().toUpperCase();
  if (ATO_BUSINESS_CATEGORY_MAP[k]) return k;
  if (k === "UNDER_1_5CR" || k === "MICRO") return "ATO_50L_1CR";
  if (k === "CR_1_5_TO_5" || k === "SMALL") return "ATO_1CR_5CR";
  if (k === "CR_5_TO_10" || k === "MEDIUM") return "ATO_5CR_10CR";
  if (k === "ABOVE_10CR" || k === "UPPER_MEDIUM") return "ATO_10CR_PLUS";
  return "ATO_LT_10L";
}

export const TURNOVER_TIERS = {
  ...Object.fromEntries(
    ATO_BUSINESS_CATEGORIES.map((c) => [
      c.id,
      { label: c.label, eInvoiceMandatory: c.eInvoiceMandatory, irp30DayWindow: c.irp30DayWindow }
    ])
  ),
  UNDER_1_5CR: { label: "Under ₹1.5 Crore (Legacy -> ₹50L–₹1Cr)", eInvoiceMandatory: false, irp30DayWindow: false },
  CR_1_5_TO_5: { label: "₹1.5 Cr – ₹5 Crore (Small Enterprise)", eInvoiceMandatory: false, irp30DayWindow: false },
  CR_5_TO_10: { label: "₹5 Cr – ₹10 Crore (e-Invoice Mandatory)", eInvoiceMandatory: true, irp30DayWindow: false },
  ABOVE_10CR: { label: "Above ₹10 Crore (e-Invoice + 30-Day IRP Limit)", eInvoiceMandatory: true, irp30DayWindow: true }
};

const BUSINESS_TYPE_MODULE_HINTS = {
  distribution: ["distribution", "retail", "stock", "accounts"],
  retail: ["retail", "stock"],
  construction: ["build", "stock", "accounts"],
  warehouse: ["stock", "distribution"],
  restaurant: ["restaurant", "stock"],
  services: ["crm", "hrms", "accounts"],
  pharmacy: ["pharma", "accounts", "stock"],
  pharmadist: ["pharmadist", "pharma", "accounts", "stock"],
  "multi-business": ["distribution", "retail", "stock", "build", "restaurant", "hrms", "crm", "accounts", "pharma", "pharmadist"]
};

export function recommendPlansForBusiness({
  atoCategory = "ATO_LT_10L",
  businessType = "",
  enabledApps = [],
  catalogPlans = DEFAULT_COMMERCIAL_PLANS
} = {}) {
  const normAto = normalizeAtoCategoryKey(atoCategory);
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[normAto] || ATO_BUSINESS_CATEGORIES[0];
  const plans = (Array.isArray(catalogPlans) && catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS)
    .filter((p) => p && p.active !== false && p.showInCustomerCatalog !== false);
  const bKey = String(businessType || "").trim().toLowerCase();
  const hintedMods =
    BUSINESS_TYPE_MODULE_HINTS[bKey] ||
    (bKey.includes("dist") ? BUSINESS_TYPE_MODULE_HINTS.distribution
      : bKey.includes("retail") || bKey.includes("shop") || bKey.includes("kirana") ? BUSINESS_TYPE_MODULE_HINTS.retail
      : bKey.includes("build") || bKey.includes("const") || bKey.includes("epc") ? BUSINESS_TYPE_MODULE_HINTS.construction
      : bKey.includes("ware") || bKey.includes("stock") || bKey.includes("trad") ? BUSINESS_TYPE_MODULE_HINTS.warehouse
      : bKey.includes("rest") || bKey.includes("cafe") || bKey.includes("hotel") ? BUSINESS_TYPE_MODULE_HINTS.restaurant
      : bKey.includes("pharm") || bKey.includes("chem") || bKey.includes("medic") ? BUSINESS_TYPE_MODULE_HINTS.pharmacy
      : bKey.includes("multi") ? BUSINESS_TYPE_MODULE_HINTS["multi-business"]
      : []);
  const activeSet = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  const reqQ = atoMeta.recommendedQuotas || {};

  const scored = plans.map((p) => {
    const mods = Array.isArray(p.modules) ? p.modules : [];
    const q = p.quotas || {};
    let score = 0;
    const reasons = [];

    const prefIdx = atoMeta.preferredPlanIds.indexOf(p.id);
    if (prefIdx === 0) {
      score += 45;
      reasons.push(`Primary match for ${atoMeta.shortLabel} ATO`);
    } else if (prefIdx === 1) {
      score += 38;
      reasons.push(`Strong fit for ${atoMeta.shortLabel} ATO`);
    } else if (prefIdx >= 2) {
      score += 30;
      reasons.push(`Recommended for ${atoMeta.shortLabel} ATO`);
    } else if (atoMeta.bandMinLakhs >= 500 && mods.length >= 2) {
      score += 22;
      reasons.push(`Multi-app capacity for ${atoMeta.shortLabel} operations`);
    } else if (atoMeta.bandMaxLakhs <= 50 && Number(p.monthlyInr || 0) <= 1300) {
      score += 20;
      reasons.push(`Budget-friendly starter pricing for ${atoMeta.shortLabel}`);
    }

    const usersOk = Number(q.maxUsers || 5) >= Number(reqQ.maxUsers || 2);
    const branchOk = Number(q.maxBranches || 1) >= Number(reqQ.maxBranches || 1);
    const gstinOk = Number(q.maxGstins || 1) >= Number(reqQ.maxGstins || 1);
    if (usersOk && branchOk && gstinOk) {
      score += 15;
      reasons.push(`Covers ${q.maxUsers || 5} users, ${q.maxBranches || 1} branch(es) & ${q.maxGstins || 1} GSTIN(s)`);
    } else if (usersOk || branchOk) {
      score += 8;
    }

    if (hintedMods.length) {
      const primaryHint = hintedMods[0];
      const matchesPrimary = mods.includes(primaryHint);
      const overlap = hintedMods.filter((m) => mods.includes(m)).length;
      if (bKey.includes("multi") && mods.length >= 5) {
        score += 35;
        reasons.push("Unifies all your business verticals under 1 login");
      } else if (matchesPrimary) {
        score += 30 + Math.min(5, overlap * 2);
        reasons.push(`Includes core ${primaryHint.toUpperCase()} module for ${businessType}`);
      } else if (overlap > 0) {
        score += 14;
      }
    }

    if (activeSet.size > 0) {
      const covered = [...activeSet].filter((m) => mods.includes(m)).length;
      if (covered === activeSet.size) {
        score += 15;
        if (mods.length > activeSet.size) {
          reasons.push("Keeps all your active apps + adds growth modules");
        }
      } else if (covered > 0) {
        score += 5;
      }
    }

    if (atoMeta.id === "ATO_10CR_PLUS" && p.id === "flowverse-enterprise-all") {
      score += 20;
    } else if (atoMeta.id === "ATO_5CR_10CR" && (p.id === "flowverse-enterprise-all" || p.id === "b2b-commerce-combo")) {
      score += 10;
    }

    return {
      ...p,
      _score: score,
      _reasons: reasons.length ? reasons : [`Compatible with ${atoMeta.shortLabel} ATO businesses`]
    };
  });

  scored.sort((a, b) => b._score - a._score || Number(a.monthlyInr || 0) - Number(b.monthlyInr || 0));

  const rankedPlans = scored.map((p, idx) => ({
    ...p,
    isTopPick: idx === 0,
    tierBadge: idx === 0 ? `⭐ Best Match (${atoMeta.shortLabel})` : idx <= 2 ? "✔ Recommended" : "Available"
  }));

  const topPick = rankedPlans[0] || null;
  const topMods = new Set(Array.isArray(topPick?.modules) ? topPick.modules : []);
  const suggestedAddons = (atoMeta.suggestedAddonIds || [])
    .filter((id) => !topMods.has(id) && !activeSet.has(id))
    .map((id) => FLOWVERSE_APPS.find((a) => a.id === id))
    .filter(Boolean);

  return {
    atoCategory: atoMeta.id,
    atoMeta,
    topPick,
    rankedPlans,
    suggestedAddons
  };
}

export const SPARK_FREE_LIMITS = {
  dailyReads: 50000,
  dailyWrites: 20000,
  storageMb: 1024,
  authMau: 50000,
  warnThresholdPct: 70,
  criticalThresholdPct: 90
};

export const GST_RATE_SLABS = [0, 5, 12, 18, 28, 40];

export const BUSINESS_SIZE_PRESETS = {
  ...ATO_BUSINESS_CATEGORY_MAP,
  MICRO: ATO_BUSINESS_CATEGORY_MAP.ATO_50L_1CR,
  SMALL: ATO_BUSINESS_CATEGORY_MAP.ATO_1CR_5CR,
  MEDIUM: ATO_BUSINESS_CATEGORY_MAP.ATO_5CR_10CR,
  UPPER_MEDIUM: ATO_BUSINESS_CATEGORY_MAP.ATO_10CR_PLUS
};

export const GST_2026_COMPLIANCE_RULES = {
  eInvoiceTurnoverThresholdCr: 5,
  irp30DayWindowThresholdCr: 10,
  imsEnabled: true,
  rationalisedMainSlabs: [0, 5, 18, 40],
  legacyCompatSlabs: [0, 5, 12, 18, 28, 40],
  ewayThresholdInr: 50000,
  rule55ChallanSupported: true,
  mcaRule3AuditYears: 8
};

export const DPDP_2025_RULES_META = {
  notificationRef: "G.S.R. 846(E) — Digital Personal Data Protection Rules, 2025",
  phase1BoardEffective: "2025-11-13",
  rule4ConsentManagerEffective: "2026-11-13",
  fullComplianceDeadline: "2027-05-13",
  minLogRetentionYears: 1,
  breachDetailedReportHours: 72,
  preErasureNoticeHours: 48,
  keySafeguards: [
    "Explicit itemised plain-language consent with 1-tap equally easy withdrawal (Rule 3)",
    "Consent Manager readiness under Rule 4 (registration live since 13 Nov 2026)",
    "Encryption in transit (TLS) & at rest + RBAC isolation + 1-year log retention (Rule 6)",
    "Breach intimation without delay + detailed report to Data Protection Board within 72 hours (Rule 7)",
    "Data Principal export, correction & erasure workflows with 48-hour pre-erasure notice (Rule 8)"
  ]
};

export const APP_QUICK_START_GUIDES = {
  distribution: {
    title: "DistributionFlow-ERP — 15-Second Quick Start",
    stepsEn: [
      "Add your Retailers & Products (or tap 🔗 Hub Sync → Push Shared Masters).",
      "Create your first GST Sales Invoice or B2B Order — stock deducts in real time.",
      "Collect payment, share WhatsApp receipt & export GSTR-1 / Tally XML anytime."
    ],
    stepsHi: [
      "पहले अपने Retailers और Items जोड़ें (या 🔗 Hub Sync से एक क्लिक में कॉपी करें)।",
      "पहला GST बिल या B2B ऑर्डर बनाएँ — स्टॉक अपने आप अपडेट होगा।",
      "पेमेंट एंट्री करें, WhatsApp रसीद भेजें और GSTR-1 / Tally XML डाउनलोड करें।"
    ]
  },
  retail: {
    title: "RetailFlow POS — 15-Second Quick Start",
    stepsEn: [
      "Scan a barcode or tap an item tile to add it to the fast billing cart.",
      "Tap Cash / UPI / Split Pay to finish the bill in under 5 seconds (works offline too!).",
      "At closing time, open Day Close (Z-Report) to match cash & UPI totals."
    ],
    stepsHi: [
      "बारकोड स्कैन करें या आइटम टैप करके फटाफट कार्ट में जोड़ें।",
      "Cash / UPI / Split Pay चुनें और 5 सेकंड में बिल बनाएं (बिना इंटरनेट भी चलता है!)।",
      "दुकान बंद करते समय Day Close (Z-Report) से कैश और UPI मिलान करें।"
    ]
  },
  stock: {
    title: "StockFlow-ERP — 15-Second Quick Start",
    stepsEn: [
      "Set up your Godown / Warehouse and opening item stock (or upload Excel CSV).",
      "Record Purchases (Stock In), Bills/Challans (Stock Out) & Rule 55 E-Way movements.",
      "Check Stock Valuation, Low-Stock Alerts & Party Ledgers live across all devices."
    ],
    stepsHi: [
      "अपना गोदाम और शुरुआती स्टॉक जोड़ें (या सीधे Excel/CSV अपलोड करें)।",
      "Purchase (स्टॉक इन), Bill/Challan (स्टॉक आउट) और Rule 55 चालान एंट्री करें।",
      "स्टॉक वैल्यूएशन, लो-स्टॉक अलर्ट और पार्टी खाता हर डिवाइस पर लाइव देखें।"
    ]
  },
  build: {
    title: "BuildFlow-ERP — 15-Second Quick Start",
    stepsEn: [
      "Create a Construction Project / Site and upload or enter your BOQ line items.",
      "Log Daily Progress (DPR), Material Requisitions, Site Stock & Contractor Labour.",
      "Generate RA Bills, Rule 55 Site Challans & Budget-vs-Actual profit reports."
    ],
    stepsHi: [
      "नया प्रोजेक्ट / साइट बनाएं और अपना BOQ अपलोड या दर्ज करें।",
      "रोज़ाना DPR, मटेरियल डिमांड, साइट स्टॉक और लेबर हाज़िरी एंट्री करें।",
      "RA बिल, Rule 55 साइट चालान और बजट बनाम खर्च रिपोर्ट तुरंत निकालें।"
    ]
  },
  restaurant: {
    title: "RestaurantFlow — 15-Second Quick Start",
    stepsEn: [
      "Add Categories & Menu Items (or Bulk Import from Excel/PDF) and create Tables.",
      "Tap QR on any table to print the guest QR menu; orders arrive live with sound alerts.",
      "Kitchen cooks via KOT, Steward serves, and Billing Desk prints 80mm GST/UPI bills."
    ],
    stepsHi: [
      "कैटेगरी, मेन्यू आइटम (Excel/PDF से) और टेबल्स जोड़ें।",
      "किसी भी टेबल पर QR टैप करके प्रिंट करें — कस्टमर ऑर्डर लाइव अलर्ट के साथ आएँगे।",
      "किचन KOT से बनाए, स्टीवर्ड सर्व करे और बिल डेस्क 80mm GST/UPI बिल प्रिंट करे।"
    ]
  },
  hrms: {
    title: "HRMSFlow — 15-Second Quick Start",
    stepsEn: [
      "Complete Org Setup (PF/ESIC/PT/Shift rules) and add your Employees.",
      "Mark Daily Attendance & Approve Leaves (staff can also request leaves via ESS).",
      "Run 1-Click Monthly Payroll for payslips, bank sheet & statutory compliance registers."
    ],
    stepsHi: [
      "Org Setup में PF/ESIC/शिफ्ट नियम सेट करें और कर्मचारी जोड़ें।",
      "रोज़ाना हाज़िरी लगाएं और छुट्टियाँ अप्रूव करें (कर्मचारी खुद भी अप्लाई कर सकते हैं)।",
      "एक क्लिक में मंथली सैलरी, पेस्लिप और कानूनी रजिस्टर तैयार करें।"
    ]
  },
  crm: {
    title: "CRMSFlow — 15-Second Quick Start",
    stepsEn: [
      "Add Leads in 10 seconds or sync existing Customers from 🔗 Hub Sync.",
      "Drag deals across the Visual Pipeline and log Today's Follow-Up calls/WhatsApp.",
      "Send GST Quotations (with approval guard) & record DPDP customer consent."
    ],
    stepsHi: [
      "10 सेकंड में नई लीड जोड़ें या 🔗 Hub Sync से पुराने कस्टमर लाएँ।",
      "पाइपलाइन बोर्ड पर डील आगे बढ़ाएँ और आज के फॉलो-अप कॉल/WhatsApp करें।",
      "GST कोटेशन भेजें और DPDP कस्टमर सहमति रिकॉर्ड सुरक्षित रखें।"
    ]
  }
};


export const BRANCH_TYPES = [
  "Head Office",
  "Branch Office",
  "Warehouse / Godown",
  "Retail Shop / Counter",
  "Construction Site",
  "Restaurant / Kitchen"
];

export const MASTER_UNITS = ["Pcs", "Box", "Kg", "Gm", "Ltr", "Bag", "Set", "SqFt", "Mtr", "Plate", "Service"];

export const LAST_BACKUP_TS_KEY = "fv_last_backup_ts_v15";

export function getHubMastersCacheKey(workspaceUid) {
  return `fv_hub_masters_v15_${String(workspaceUid || "default").trim()}`;
}

export function loadCachedHubMasters(workspaceUid) {
  const empty = { branches: [], parties: [], items: [], syncedAt: "" };
  if (!workspaceUid) return empty;
  try {
    const raw = localStorage.getItem(getHubMastersCacheKey(workspaceUid));
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.branches) && Array.isArray(parsed.parties) && Array.isArray(parsed.items)) {
      return parsed;
    }
  } catch {
    // ignore corrupt cache
  }
  return empty;
}

export function saveCachedHubMasters(workspaceUid, data) {
  if (!workspaceUid) return;
  try {
    const payload = {
      branches: Array.isArray(data?.branches) ? data.branches : [],
      parties: Array.isArray(data?.parties) ? data.parties : [],
      items: Array.isArray(data?.items) ? data.items : [],
      syncedAt: new Date().toISOString()
    };
    localStorage.setItem(getHubMastersCacheKey(workspaceUid), JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function estimateJsonKb(obj) {
  try {
    const str = typeof obj === "string" ? obj : JSON.stringify(obj || {});
    return Math.max(1, Math.round((str.length * 2) / 1024));
  } catch {
    return 1;
  }
}

export const DEFAULT_VENDOR_BILLING_PROFILE = {
  legalName: "FlowVerse-ERP Solutions",
  gstin: "",
  stateCode: "29",
  stateName: "Karnataka",
  sacCode: "998314",
  gstRate: 18,
  invoicePrefix: "FV/26-27/",
  upiId: "",
  address: "Bengaluru, Karnataka, India",
  bankDetails: "",
  supportPhone: ""
};

export function isTrialTimestampExpired(trialExpiresAt) {
  if (!trialExpiresAt) return false;
  try {
    const ms = typeof trialExpiresAt.toMillis === "function"
      ? trialExpiresAt.toMillis()
      : typeof trialExpiresAt.seconds === "number"
      ? trialExpiresAt.seconds * 1000
      : new Date(trialExpiresAt).getTime();
    return !Number.isNaN(ms) && Date.now() > ms;
  } catch {
    return false;
  }
}

export function isSubscriptionExpired(customerDoc) {
  if (!customerDoc) return false;
  const st = String(customerDoc.status || "").toUpperCase();
  if (st === "TRIAL" && isTrialTimestampExpired(customerDoc.trialExpiresAt)) {
    return true;
  }
  return isDateExpiredIst(customerDoc.validUntil);
}

export function addDaysToBaseIsoIst(baseIso, days) {
  const addMs = Number(days || 0) * 86400000;
  let startMs = Date.now();
  if (isValidIsoDate(baseIso)) {
    const existingMs = new Date(baseIso.trim() + "T12:00:00+05:30").getTime();
    if (!Number.isNaN(existingMs) && existingMs > startMs) {
      startMs = existingMs;
    }
  }
  const target = new Date(startMs + 330 * 60 * 1000 + addMs);
  return target.toISOString().slice(0, 10);
}

export function computeGstSubscriptionInvoice({ baseInr, discountPct, gstRate, vendorStateCode, customerStateCode }) {
  const safeBase = Math.max(0, Math.round(Number(baseInr || 0)));
  const safeDiscPct = Math.min(80, Math.max(0, Number(discountPct || 0)));
  const discAmt = Math.round((safeBase * safeDiscPct) / 100);
  const taxableInr = Math.max(0, safeBase - discAmt);
  const safeGstRate = Math.min(28, Math.max(0, Number(gstRate ?? 18)));
  const totalGstInr = Math.round((taxableInr * safeGstRate) / 100);
  const vState = String(vendorStateCode || "29").trim();
  const cState = String(customerStateCode || vState).trim();
  const isInterState = Boolean(vState && cState && vState !== cState);
  const cgstInr = isInterState ? 0 : Math.floor(totalGstInr / 2);
  const sgstInr = isInterState ? 0 : totalGstInr - cgstInr;
  const igstInr = isInterState ? totalGstInr : 0;
  const grandTotalInr = taxableInr + totalGstInr;
  return {
    baseInr: safeBase,
    discountPct: safeDiscPct,
    discountInr: discAmt,
    taxableInr,
    gstRate: safeGstRate,
    isInterState,
    vendorStateCode: vState,
    customerStateCode: cState,
    cgstInr,
    sgstInr,
    igstInr,
    totalGstInr,
    grandTotalInr
  };
}

export const DEFAULT_PAGES_ORIGIN = "https://flowverse-erp.pages.dev";

export const DEFAULT_DOMAIN_CONFIG = {
  customDomain: "",
  active: false,
  brandName: "FlowVerse-ERP",
  supportEmail: "support@flowverse.in",
  supportPhone: "",
  jurisdiction: "Bengaluru, Karnataka, India"
};

export function normalizeDomainHost(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
  if (!cleaned) return "";
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(cleaned)) {
    return "";
  }
  return cleaned;
}

export function getPublicOrigin(domainConfig) {
  const customHost = domainConfig && domainConfig.active ? normalizeDomainHost(domainConfig.customDomain) : "";
  if (customHost) return `https://${customHost}`;
  if (typeof window !== "undefined" && window.location && /^https?:\/\//.test(window.location.origin)) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return DEFAULT_PAGES_ORIGIN;
}

export function getPublicHost(domainConfig) {
  return getPublicOrigin(domainConfig).replace(/^https?:\/\//, "");
}

export function mapFlowverseRoleToModuleRole(flowverseRole) {
  const r = String(flowverseRole || "workspace_owner").trim().toLowerCase();
  if (r === "workspace_owner") return "owner";
  if (r === "manager") return "admin";
  if (r === "ca_auditor") return "viewer";
  return "staff";
}

export const FLOWVERSE_BRAND_TITLE = "FlowVerse-ERP";
export const FLOWVERSE_TAGLINE_MAIN = "Multi-Function, Multi-Industry, Single Login,";
export const FLOWVERSE_TAGLINE_SUB = "Simple, Powerful And Reliable Solution";

export const PENDING_REG_KEY = "fv_pending_reg_v23";

export function normalizeTextKey(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function makeDeterministicId(prefix, rawKey) {
  const clean = String(rawKey || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return `${prefix}_${clean || "item"}`;
}

/**
 * Pure, deterministic module access validator (single source of truth across
 * Customer Console UI, Launch gates, Provisioning Engine & automated QA tests).
 */
export function evaluateModuleAccess({
  appId,
  customerProfile,
  staffLink = null,
  releaseControl = {},
  isAdmin = false
}) {
  const mod = FLOWVERSE_APPS.find((a) => a.id === appId);
  if (!mod) return { allowed: false, code: "UNKNOWN_MODULE", reason: "Unknown module requested." };

  const moduleStates = releaseControl?.moduleStates || {};
  const modState = String(moduleStates[appId] || "LIVE").toUpperCase();
  const isMaint = releaseControl?.globalMaintenance === true || modState === "MAINTENANCE";

  if (isAdmin) {
    return {
      allowed: true,
      code: isMaint ? "ADMIN_MAINTENANCE_BYPASS" : "ADMIN_ALLOWED",
      reason: isMaint ? "Admin bypass active during maintenance." : "Super Admin full access."
    };
  }

  if (isMaint) {
    return {
      allowed: false,
      code: "MAINTENANCE",
      reason: releaseControl?.maintenanceMessage || `${mod.name} is temporarily paused for scheduled maintenance.`
    };
  }

  if (staffLink && staffLink.active !== true) {
    return {
      allowed: false,
      code: "STAFF_REVOKED",
      reason: "Your team access has been paused by your Business Owner."
    };
  }

  const cust = customerProfile || {};
  const status = String(cust.status || "PENDING").toUpperCase();
  if (status === "SUSPENDED") {
    return {
      allowed: false,
      code: "SUSPENDED",
      reason: cust.suspendedReason
        ? `Workspace suspended: ${cust.suspendedReason}`
        : "Your workspace subscription is currently suspended."
    };
  }

  if (status !== "ACTIVE" && status !== "TRIAL") {
    return {
      allowed: false,
      code: "NOT_ACTIVATED",
      reason: `Workspace status is ${status}. Activate a 14-day guided trial or commercial plan first.`
    };
  }

  if (isSubscriptionExpired(cust)) {
    return {
      allowed: false,
      code: "EXPIRED",
      reason: `Subscription expired${cust.validUntil ? ` on ${cust.validUntil}` : ""}. Request renewal under Plans & Upgrades.`
    };
  }

  const releaseChannel = String(cust.releaseChannel || "STABLE").toUpperCase();
  if (modState === "PILOT_ONLY" && releaseChannel !== "PILOT") {
    return {
      allowed: false,
      code: "PILOT_ONLY",
      reason: `${mod.name} is currently limited to Pilot workspaces.`
    };
  }

  const enabledApps = Array.isArray(cust.enabledApps) ? cust.enabledApps : [];
  const lockedModules = Array.isArray(cust.lockedModules) ? cust.lockedModules : [];
  if (lockedModules.includes(appId)) {
    return {
      allowed: false,
      code: "MODULE_LOCKED",
      reason: `${mod.name} is temporarily locked for your workspace by your vendor.`
    };
  }

  if (!enabledApps.includes(appId)) {
    return {
      allowed: false,
      code: "NOT_IN_PLAN",
      reason: `${mod.name} is not included in your active plan. Request an add-on under Plans & Upgrades.`
    };
  }

  if (staffLink) {
    const staffApps = Array.isArray(staffLink.allowedApps) ? staffLink.allowedApps : [];
    if (!staffApps.includes(appId)) {
      return {
        allowed: false,
        code: "STAFF_NOT_ASSIGNED",
        reason: `Your Business Owner has not assigned ${mod.name} to your staff role.`
      };
    }
  }

  return { allowed: true, code: "AUTHORIZED", reason: "Verified against active subscription & workspace permissions." };
}

export const DEFAULT_VENDOR_ID = "primary";

export const VENDOR_PERMISSION_MATRIX = {
  super_admin: {
    manageTeam: true,
    manageCustomers: true,
    managePlans: true,
    manageBilling: true,
    manageReleases: true,
    manageTickets: true,
    viewReports: true
  },
  vendor_commercial: {
    manageTeam: false,
    manageCustomers: true,
    managePlans: true,
    manageBilling: true,
    manageReleases: false,
    manageTickets: true,
    viewReports: true
  },
  vendor_ops: {
    manageTeam: false,
    manageCustomers: false,
    managePlans: false,
    manageBilling: false,
    manageReleases: true,
    manageTickets: true,
    viewReports: true
  },
  vendor_support: {
    manageTeam: false,
    manageCustomers: false,
    managePlans: false,
    manageBilling: false,
    manageReleases: false,
    manageTickets: true,
    viewReports: true
  }
};

export function hasVendorPermission(adminDoc, permKey) {
  if (!adminDoc || adminDoc.active !== true) return false;
  const role = String(adminDoc.role || "");
  return Boolean(VENDOR_PERMISSION_MATRIX[role]?.[permKey]);
}

export function resolveVendorId(docData) {
  const raw = String(docData?.vendorId || "").trim().toLowerCase();
  return raw || DEFAULT_VENDOR_ID;
}

export function normalizeEmailKey(email) {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._+-]/g, "")
    .replace(/[./#$[\]]/g, "_");
}

export function buildInvoiceIdempotencyKey({ vendorId, workspaceUid, billingCycle, periodKey, planName }) {
  const v = resolveVendorId({ vendorId });
  const ws = String(workspaceUid || "").trim();
  const cyc = String(billingCycle || "ANNUAL").trim().toUpperCase();
  const per = String(periodKey || new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7)).trim();
  const pl = String(planName || "plan").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
  return `inv_${v}_${ws}_${cyc}_${per}_${pl}`;
}

export function buildPaymentIdempotencyId({ vendorId, paymentRef }) {
  const v = resolveVendorId({ vendorId });
  const cleanRef = String(paymentRef || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!cleanRef || cleanRef.length < 3) return "";
  return `pay_${v}_${cleanRef.slice(0, 48)}`;
}

export function validateSubscriptionAllocation({ status, enabledApps, validUntil, quotas }) {
  const st = String(status || "PENDING").toUpperCase();
  if (!["ACTIVE", "TRIAL", "PENDING", "SUSPENDED"].includes(st)) {
    return { valid: false, error: `Unsupported account status "${st}".` };
  }
  const apps = Array.isArray(enabledApps) ? enabledApps : [];
  const validAppIds = new Set(FLOWVERSE_APPS.map((a) => a.id));
  const invalidApps = apps.filter((id) => !validAppIds.has(id));
  if (invalidApps.length) {
    return { valid: false, error: `Invalid module ID(s): ${invalidApps.join(", ")}.` };
  }
  if (validUntil && !isValidIsoDate(validUntil)) {
    return { valid: false, error: "Valid Until must be in YYYY-MM-DD format." };
  }
  if ((st === "ACTIVE" || st === "TRIAL") && apps.length === 0) {
    return { valid: false, error: `Select at least 1 software module before setting status to ${st}.` };
  }
  if ((st === "ACTIVE" || st === "TRIAL") && validUntil && isDateExpiredIst(validUntil)) {
    return { valid: false, error: `Valid Until (${validUntil}) is already in the past. Choose a future date to activate ${st}.` };
  }
  const q = quotas || {};
  if (Number(q.maxUsers || 0) < 1 || Number(q.maxBranches || 0) < 1 || Number(q.maxGstins || 0) < 1 || Number(q.maxStorageMb || 0) < 25) {
    return { valid: false, error: "Quotas must be at least 1 User, 1 Branch, 1 GSTIN, and 25 MB storage." };
  }
  return { valid: true, error: "" };
}

export function computeInvoiceReconciliation(invoice, paymentAmountInr) {
  const grandTotal = Math.max(0, Math.round(Number(invoice?.grandTotalInr || 0)));
  const alreadyPaid = Math.max(0, Math.round(Number(invoice?.paidAmountInr || 0)));
  const payAmt = Math.max(0, Math.round(Number(paymentAmountInr || 0)));
  if (payAmt <= 0) {
    return { valid: false, error: "Payment amount must be greater than ₹0." };
  }
  const currentBalance = Math.max(0, grandTotal - alreadyPaid);
  if (currentBalance <= 0) {
    return { valid: false, error: "This invoice is already fully paid (₹0 balance due)." };
  }
  if (payAmt > currentBalance) {
    return { valid: false, error: `Payment (${formatInr(payAmt)}) exceeds remaining balance due (${formatInr(currentBalance)}).` };
  }
  const nextPaid = alreadyPaid + payAmt;
  const nextBalance = Math.max(0, grandTotal - nextPaid);
  const nextStatus = nextBalance === 0 ? "PAID" : "PARTIALLY_PAID";
  return {
    valid: true,
    error: "",
    paymentAmountInr: payAmt,
    paidAmountInr: nextPaid,
    balanceDueInr: nextBalance,
    nextStatus
  };
}

export const STOCKFLOW_ROLE_MATRIX = {
  workspace_owner: {
    purchase: true, sales: true, transfer: true, batchSerial: true,
    damageReturn: true, adjustReverse: true, payments: true,
    manageMasters: true, manageWarehouses: true, importBackupRestore: true,
    integrations: true, viewReports: true
  },
  manager: {
    purchase: true, sales: true, transfer: true, batchSerial: true,
    damageReturn: true, adjustReverse: true, payments: true,
    manageMasters: true, manageWarehouses: true, importBackupRestore: true,
    integrations: true, viewReports: true
  },
  storekeeper: {
    purchase: true, sales: true, transfer: true, batchSerial: true,
    damageReturn: true, adjustReverse: false, payments: false,
    manageMasters: true, manageWarehouses: false, importBackupRestore: false,
    integrations: true, viewReports: true
  },
  billing_operator: {
    purchase: true, sales: true, transfer: false, batchSerial: true,
    damageReturn: true, adjustReverse: false, payments: true,
    manageMasters: false, manageWarehouses: false, importBackupRestore: false,
    integrations: true, viewReports: true
  },
  cashier: {
    purchase: false, sales: true, transfer: false, batchSerial: false,
    damageReturn: false, adjustReverse: false, payments: true,
    manageMasters: false, manageWarehouses: false, importBackupRestore: false,
    integrations: false, viewReports: true
  },
  ca_auditor: {
    purchase: false, sales: false, transfer: false, batchSerial: false,
    damageReturn: false, adjustReverse: false, payments: false,
    manageMasters: false, manageWarehouses: false, importBackupRestore: false,
    integrations: false, viewReports: true
  }
};

export function hasStockFlowPermission(roleKey, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  const m = STOCKFLOW_ROLE_MATRIX[key] || STOCKFLOW_ROLE_MATRIX.ca_auditor;
  return Boolean(m[permKey]);
}

export const BUILDFLOW_ROLE_MATRIX = {
  workspace_owner: {
    manageProjects: true, manageBoqWo: true, createRequisition: true,
    approveRequisition: true, issueFromStockFlow: true, receiveConsumeSite: true,
    reconcileSiteStock: true, manageContractors: true, logAttendance: true,
    postExpensesRa: true, postPayments: true, reverseAdjust: true, viewReports: true
  },
  manager: {
    manageProjects: true, manageBoqWo: true, createRequisition: true,
    approveRequisition: true, issueFromStockFlow: true, receiveConsumeSite: true,
    reconcileSiteStock: true, manageContractors: true, logAttendance: true,
    postExpensesRa: true, postPayments: true, reverseAdjust: true, viewReports: true
  },
  site_engineer: {
    manageProjects: false, manageBoqWo: false, createRequisition: true,
    approveRequisition: false, issueFromStockFlow: false, receiveConsumeSite: true,
    reconcileSiteStock: false, manageContractors: false, logAttendance: true,
    postExpensesRa: true, postPayments: false, reverseAdjust: false, viewReports: true
  },
  storekeeper: {
    manageProjects: false, manageBoqWo: false, createRequisition: true,
    approveRequisition: false, issueFromStockFlow: true, receiveConsumeSite: true,
    reconcileSiteStock: false, manageContractors: false, logAttendance: false,
    postExpensesRa: false, postPayments: false, reverseAdjust: false, viewReports: true
  },
  billing_operator: {
    manageProjects: false, manageBoqWo: false, createRequisition: false,
    approveRequisition: false, issueFromStockFlow: false, receiveConsumeSite: false,
    reconcileSiteStock: false, manageContractors: true, logAttendance: false,
    postExpensesRa: true, postPayments: true, reverseAdjust: false, viewReports: true
  },
  cashier: {
    manageProjects: false, manageBoqWo: false, createRequisition: false,
    approveRequisition: false, issueFromStockFlow: false, receiveConsumeSite: false,
    reconcileSiteStock: false, manageContractors: false, logAttendance: false,
    postExpensesRa: true, postPayments: true, reverseAdjust: false, viewReports: true
  },
  ca_auditor: {
    manageProjects: false, manageBoqWo: false, createRequisition: false,
    approveRequisition: false, issueFromStockFlow: false, receiveConsumeSite: false,
    reconcileSiteStock: false, manageContractors: false, logAttendance: false,
    postExpensesRa: false, postPayments: false, reverseAdjust: false, viewReports: true
  }
};

export function hasBuildFlowPermission(roleKey, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  const m = BUILDFLOW_ROLE_MATRIX[key] || BUILDFLOW_ROLE_MATRIX.ca_auditor;
  return Boolean(m[permKey]);
}

export const DISTRIBUTION_ROLE_MATRIX = {
  workspace_owner: {
    managePrincipals: true, primaryPoGrn: true, bookOrder: true, fulfilInvoice: true,
    overrideDiscount: true, manageSchemes: true, manageBeatsTargets: true,
    onboardRetailer: true, recordCollection: true, handleReturnsClaims: true,
    settleClaim: true, syncStockFlow: true, reverseOrder: true, viewDashboards: true,
    maxUnauthorizedDiscountPct: 100
  },
  manager: {
    managePrincipals: true, primaryPoGrn: true, bookOrder: true, fulfilInvoice: true,
    overrideDiscount: true, manageSchemes: true, manageBeatsTargets: true,
    onboardRetailer: true, recordCollection: true, handleReturnsClaims: true,
    settleClaim: true, syncStockFlow: true, reverseOrder: true, viewDashboards: true,
    maxUnauthorizedDiscountPct: 100
  },
  sales_rep: {
    managePrincipals: false, primaryPoGrn: false, bookOrder: true, fulfilInvoice: false,
    overrideDiscount: false, manageSchemes: false, manageBeatsTargets: false,
    onboardRetailer: true, recordCollection: true, handleReturnsClaims: true,
    settleClaim: false, syncStockFlow: false, reverseOrder: false, viewDashboards: true,
    maxUnauthorizedDiscountPct: 2
  },
  billing_operator: {
    managePrincipals: false, primaryPoGrn: true, bookOrder: true, fulfilInvoice: true,
    overrideDiscount: false, manageSchemes: false, manageBeatsTargets: false,
    onboardRetailer: true, recordCollection: true, handleReturnsClaims: true,
    settleClaim: false, syncStockFlow: true, reverseOrder: false, viewDashboards: true,
    maxUnauthorizedDiscountPct: 5
  },
  cashier: {
    managePrincipals: false, primaryPoGrn: false, bookOrder: true, fulfilInvoice: true,
    overrideDiscount: false, manageSchemes: false, manageBeatsTargets: false,
    onboardRetailer: false, recordCollection: true, handleReturnsClaims: false,
    settleClaim: false, syncStockFlow: false, reverseOrder: false, viewDashboards: true,
    maxUnauthorizedDiscountPct: 2
  },
  storekeeper: {
    managePrincipals: false, primaryPoGrn: true, bookOrder: false, fulfilInvoice: true,
    overrideDiscount: false, manageSchemes: false, manageBeatsTargets: false,
    onboardRetailer: false, recordCollection: false, handleReturnsClaims: true,
    settleClaim: false, syncStockFlow: true, reverseOrder: false, viewDashboards: true,
    maxUnauthorizedDiscountPct: 0
  },
  ca_auditor: {
    managePrincipals: false, primaryPoGrn: false, bookOrder: false, fulfilInvoice: false,
    overrideDiscount: false, manageSchemes: false, manageBeatsTargets: false,
    onboardRetailer: false, recordCollection: false, handleReturnsClaims: false,
    settleClaim: false, syncStockFlow: false, reverseOrder: false, viewDashboards: true,
    maxUnauthorizedDiscountPct: 0
  }
};

export function hasDistributionPermission(roleKey, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  const m = DISTRIBUTION_ROLE_MATRIX[key] || DISTRIBUTION_ROLE_MATRIX.ca_auditor;
  return Boolean(m[permKey]);
}

export function getMaxAllowedExtraDiscountPct(roleKey, isAdmin = false) {
  if (isAdmin) return 100;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  return Number((DISTRIBUTION_ROLE_MATRIX[key] || DISTRIBUTION_ROLE_MATRIX.ca_auditor).maxUnauthorizedDiscountPct || 0);
}

export const RETAILFLOW_ROLE_MATRIX = {
  workspace_owner: {
    posBilling: true, returnExchange: true, purchaseGrn: true, transferStore: true,
    manageItems: true, managePromos: true, dailyCashClose: true, overrideDiscount: true,
    voidBill: true, viewReports: true, exportGstTally: true, maxExtraDiscountPct: 50
  },
  manager: {
    posBilling: true, returnExchange: true, purchaseGrn: true, transferStore: true,
    manageItems: true, managePromos: true, dailyCashClose: true, overrideDiscount: true,
    voidBill: true, viewReports: true, exportGstTally: true, maxExtraDiscountPct: 50
  },
  cashier: {
    posBilling: true, returnExchange: true, purchaseGrn: false, transferStore: false,
    manageItems: false, managePromos: false, dailyCashClose: true, overrideDiscount: false,
    voidBill: false, viewReports: true, exportGstTally: false, maxExtraDiscountPct: 2
  },
  billing_operator: {
    posBilling: true, returnExchange: true, purchaseGrn: true, transferStore: false,
    manageItems: false, managePromos: false, dailyCashClose: true, overrideDiscount: false,
    voidBill: false, viewReports: true, exportGstTally: true, maxExtraDiscountPct: 5
  },
  storekeeper: {
    posBilling: false, returnExchange: false, purchaseGrn: true, transferStore: true,
    manageItems: true, managePromos: false, dailyCashClose: false, overrideDiscount: false,
    voidBill: false, viewReports: true, exportGstTally: false, maxExtraDiscountPct: 0
  },
  ca_auditor: {
    posBilling: false, returnExchange: false, purchaseGrn: false, transferStore: false,
    manageItems: false, managePromos: false, dailyCashClose: false, overrideDiscount: false,
    voidBill: false, viewReports: true, exportGstTally: true, maxExtraDiscountPct: 0
  }
};

export function hasRetailFlowPermission(roleKey, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  const m = RETAILFLOW_ROLE_MATRIX[key] || RETAILFLOW_ROLE_MATRIX.ca_auditor;
  return Boolean(m[permKey]);
}

export function getMaxAllowedRetailDiscountPct(roleKey, isAdmin = false) {
  if (isAdmin) return 50;
  const key = String(roleKey || "workspace_owner").trim().toLowerCase();
  return Number((RETAILFLOW_ROLE_MATRIX[key] || RETAILFLOW_ROLE_MATRIX.ca_auditor).maxExtraDiscountPct || 0);
}

// ===== v66.0 BESPOKE FLOWVERSE-ERP BRAND-THEMED SVG ICON SYSTEM =====
// Strictly follows the official FlowVerse-ERP palette:
// Midnight Navy (#0B1120), Royal Blue (#1D4ED8 / #2563EB), Vivid Purple (#7C3AED), Vibrant Orange (#F97316)
export const APP_BRAND_ICONS_SVG = {
  flowverse: `<svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2" y="2" width="124" height="124" rx="26" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/><polygon points="20.63,23.78 33.24,23.78 27.40,60.64 14.79,60.64" fill="#1D4ED8"/><polygon points="13.72,67.36 26.34,67.36 20.49,104.22 7.88,104.22" fill="#F97316"/><polygon points="37.89,23.78 62.45,23.78 59.67,41.38 35.10,41.38" fill="#F97316"/><polygon points="33.11,53.94 51.70,53.94 49.04,70.70 30.45,70.70" fill="#7C3AED"/><polygon points="68.10,23.78 80.71,23.78 87.24,73.87 78.59,104.22" fill="#7C3AED"/><polygon points="106.85,23.78 120.12,23.78 109.60,60.64 96.33,60.64" fill="#F97316"/><polygon points="94.41,67.36 107.69,67.36 97.17,104.22 83.90,104.22" fill="#1D4ED8"/></svg>`,
  flowverse_dark: `<svg viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2" y="2" width="124" height="124" rx="26" fill="#0B1120" stroke="#334155" stroke-width="3"/><polygon points="20.63,23.78 33.24,23.78 27.40,60.64 14.79,60.64" fill="#2563EB"/><polygon points="13.72,67.36 26.34,67.36 20.49,104.22 7.88,104.22" fill="#F97316"/><polygon points="37.89,23.78 62.45,23.78 59.67,41.38 35.10,41.38" fill="#F97316"/><polygon points="33.11,53.94 51.70,53.94 49.04,70.70 30.45,70.70" fill="#8B5CF6"/><polygon points="68.10,23.78 80.71,23.78 87.24,73.87 78.59,104.22" fill="#8B5CF6"/><polygon points="106.85,23.78 120.12,23.78 109.60,60.64 96.33,60.64" fill="#F97316"/><polygon points="94.41,67.36 107.69,67.36 97.17,104.22 83.90,104.22" fill="#2563EB"/></svg>`,
  distribution: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><path d="M14.2 18.4L25.8 12.6M14.2 21.6L25.8 27.4M29 14.5V25.5" stroke="#0B1120" stroke-width="2.4" stroke-linecap="round"/><circle cx="11" cy="20" r="4.2" fill="#2563EB"/><circle cx="29" cy="11" r="4.2" fill="#F97316"/><circle cx="29" cy="29" r="4.2" fill="#7C3AED"/></svg>`,
  retail: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><rect x="7.5" y="7.5" width="25" height="15.5" rx="3.2" fill="#2563EB"/><rect x="11" y="11" width="18" height="8.5" rx="1.6" fill="#FFFFFF"/><path d="M10.5 27.2H29.5M14 31.6H26" stroke="#F97316" stroke-width="2.8" stroke-linecap="round"/><circle cx="25.5" cy="15.2" r="2.2" fill="#7C3AED"/></svg>`,
  build: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><path d="M9 31V11.5L19 7.5V31" fill="#2563EB"/><path d="M21 31V16L31 12.5V31" fill="#F97316"/><path d="M7 31H33" stroke="#7C3AED" stroke-width="2.8" stroke-linecap="round"/><rect x="12" y="14" width="3.5" height="3.5" fill="#FFFFFF"/><rect x="12" y="20.5" width="3.5" height="3.5" fill="#FFFFFF"/><rect x="24.2" y="19" width="3.5" height="3.5" fill="#FFFFFF"/></svg>`,
  stock: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><polygon points="20,6.5 32.5,13.5 20,20.5 7.5,13.5" fill="#F97316"/><polygon points="7.5,15.8 19,22.2 19,33.5 7.5,27" fill="#2563EB"/><polygon points="32.5,15.8 21,22.2 21,33.5 32.5,27" fill="#7C3AED"/></svg>`,
  restaurant: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><circle cx="20" cy="10.8" r="2.7" fill="#F97316"/><path d="M8.5 25.2C8.5 18.8 13.7 14 20 14C26.3 14 31.5 18.8 31.5 25.2H8.5Z" fill="#7C3AED"/><rect x="7" y="27.2" width="26" height="3.8" rx="1.9" fill="#2563EB"/></svg>`,
  hrms: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><circle cx="15.8" cy="13.5" r="4.5" fill="#2563EB"/><circle cx="26.2" cy="15.5" r="3.5" fill="#F97316"/><path d="M8 29.5C8 24.4 11.4 21 15.8 21C20.2 21 23.6 24.4 23.6 29.5" stroke="#2563EB" stroke-width="3.2" stroke-linecap="round"/><path d="M23.8 28.2C24.3 24.8 26.5 22.8 29.2 22.8C31 22.8 32.3 23.9 32.8 26" stroke="#7C3AED" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  crm: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><polygon points="7.5,9.5 32.5,9.5 23.8,20.5 23.8,30.5 16.2,27.8 16.2,20.5" fill="#7C3AED"/><path d="M9.5 9.5H30.5L26.8 14.5H13.2L9.5 9.5Z" fill="#F97316"/><circle cx="28.5" cy="27.5" r="3.8" fill="#2563EB"/></svg>`,
  vendor: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><path d="M20 7.5L30.5 12V20.5C30.5 26.4 26 30.8 20 32.8C14 30.8 9.5 26.4 9.5 20.5V12L20 7.5Z" fill="#1D4ED8"/><path d="M15.2 20.2L18.5 23.5L25.2 16.2" stroke="#F97316" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pharma: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><rect x="15.5" y="7" width="9" height="26" rx="3" fill="#2563EB"/><rect x="7" y="15.5" width="26" height="9" rx="3" fill="#7C3AED"/><rect x="15.5" y="15.5" width="9" height="9" rx="2.2" fill="#F97316"/><path d="M17.5 20H22.5M20 17.5V22.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/></svg>`,
  pharmadist: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><path d="M18 20L29.5 11.5M18 20L29.5 28.5M29.5 13.5V26.5" stroke="#0B1120" stroke-width="2.2" stroke-linecap="round"/><rect x="10.5" y="11" width="6.2" height="18" rx="2.2" fill="#2563EB"/><rect x="4.6" y="16.9" width="18" height="6.2" rx="2.2" fill="#7C3AED"/><rect x="10.5" y="16.9" width="6.2" height="6.2" rx="1.6" fill="#F97316"/><circle cx="30" cy="11" r="4.1" fill="#F97316"/><circle cx="30" cy="29" r="4.1" fill="#7C3AED"/></svg>`,
  accounts: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><rect x="8" y="7" width="24" height="26" rx="4.2" fill="#0B1120"/><path d="M13 14.5H27M13 20H22.5M13 25.5H19" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><circle cx="26.5" cy="25.5" r="4" fill="#F97316"/></svg>`
};

export function getAppBrandIconHtml(appId, size = 24) {
  const key = String(appId || "flowverse").toLowerCase();
  const svg = APP_BRAND_ICONS_SVG[key] || APP_BRAND_ICONS_SVG.flowverse;
  return `<span class="fv-brand-svg-icon" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex:0 0 ${size}px;vertical-align:middle;line-height:0;">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</span>`;
}

export function getFvShortMarkHtml(size = 18, variant = "light") {
  const useDark = variant === "dark";
  const svg = useDark ? APP_BRAND_ICONS_SVG.flowverse_dark : APP_BRAND_ICONS_SVG.flowverse;
  return `<span class="fv-short-mark" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:5px;vertical-align:middle;line-height:0;">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</span>`;
}

export const FLOWVERSE_APP_WORDMARK_PARTS = Object.freeze({
  distribution: { blue: "Distribution", purple: "Flow", pill: "-ERP", full: "DistributionFlow-ERP" },
  retail:       { blue: "Retail",       purple: "Flow", pill: "-ERP", full: "RetailFlow-ERP" },
  build:        { blue: "Build",        purple: "Flow", pill: "-ERP", full: "BuildFlow-ERP" },
  stock:        { blue: "Stock",        purple: "Flow", pill: "-ERP", full: "StockFlow-ERP" },
  restaurant:   { blue: "Restaurant",   purple: "Flow", pill: "-ERP", full: "RestaurantFlow-ERP" },
  hrms:         { blue: "HRMS",         purple: "Flow", pill: "",     full: "HRMSFlow" },
  crm:          { blue: "CRMS",         purple: "Flow", pill: "",     full: "CRMSFlow" },
  accounts:     { blue: "Accounts",     purple: "Flow", pill: "-ERP", full: "AccountsFlow-ERP" },
  pharma:       { blue: "PharmaRetail", purple: "Flow", pill: "-ERP", full: "PharmaRetailFlow-ERP" },
  pharmadist:   { blue: "PharmaDist",   purple: "Flow", pill: "-ERP", full: "PharmaDistFlow-ERP" }
});

export function resolveFlowVerseAppId(idOrName = "") {
  const s = String(idOrName || "").trim().toLowerCase();
  if (FLOWVERSE_APP_WORDMARK_PARTS[s]) return s;
  if (s.includes("pharmadist") || (s.includes("pharma") && (s.includes("dist") || s.includes("stockist")))) return "pharmadist";
  if (s.includes("pharma")) return "pharma";
  if (s.includes("dist")) return "distribution";
  if (s.includes("retail")) return "retail";
  if (s.includes("build")) return "build";
  if (s.includes("stock")) return "stock";
  if (s.includes("restaur")) return "restaurant";
  if (s.includes("hrms")) return "hrms";
  if (s.includes("crm")) return "crm";
  if (s.includes("account")) return "accounts";
  return "";
}

export function getFlowVerseStyledAppWordmarkHtml(appIdOrName = "", { dark = false, onButton = false, fontSize = 0 } = {}) {
  const aid = resolveFlowVerseAppId(appIdOrName);
  const parts = FLOWVERSE_APP_WORDMARK_PARTS[aid];
  if (!parts) {
    const safe = String(appIdOrName || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<span>${safe}</span>`;
  }
  const blueCol = onButton ? "#FFFFFF" : dark ? "#60A5FA" : "#1D4ED8";
  const purpleCol = onButton ? "#E9D5FF" : dark ? "#C084FC" : "#7C3AED";
  const fsStyle = fontSize > 0 ? `font-size:${fontSize}px;` : "";
  const pillFs = fontSize > 0 ? Math.max(10, Math.round(fontSize * 0.72)) : 12;
  const pillHtml = parts.pill
    ? `<span class="fv-app-erp-pill" style="display:inline-block;margin-left:3px;padding:1px 6px 1px 4px;border-radius:5px;background:#F97316;color:#FFFFFF;font-size:${pillFs}px;font-weight:900;font-style:italic;transform:skewX(-10deg);line-height:1.15;vertical-align:1px;">${parts.pill}</span>`
    : "";
  return `<span class="fv-app-wordmark" style="display:inline-flex;align-items:center;font-style:italic;font-weight:900;letter-spacing:-0.025em;line-height:1.15;white-space:nowrap;${fsStyle}"><span style="color:${blueCol};">${parts.blue}</span><span style="color:${purpleCol};">${parts.purple}</span>${pillHtml}</span>`;
}

export function getFlowVerseFullAppLockupHtml(appIdOrName = "", { iconSize = 20, fontSize = 0, dark = false, onButton = false } = {}) {
  const aid = resolveFlowVerseAppId(appIdOrName);
  const arrowCol = onButton ? "rgba(255,255,255,0.75)" : dark ? "#94A3B8" : "#94A3B8";
  const appIcoHtml = aid ? `<span style="color:${arrowCol};font-weight:900;font-size:${Math.max(12, Math.round(iconSize * 0.75))}px;line-height:1;">›</span>${getAppBrandIconHtml(aid, iconSize)}` : "";
  return `<span class="fv-full-app-lockup" style="display:inline-flex;align-items:center;gap:5px;vertical-align:middle;flex-wrap:nowrap;">${getFvShortMarkHtml(iconSize, "light")}${appIcoHtml}${getFlowVerseStyledAppWordmarkHtml(aid || appIdOrName, { dark, onButton, fontSize })}</span>`;
}

export function getFvPrefixedAppNameHtml(appName = "", size = 18, variant = "light") {
  const aid = resolveFlowVerseAppId(appName);
  if (aid) {
    return getFlowVerseFullAppLockupHtml(aid, { iconSize: size, dark: variant === "dark" });
  }
  const safeName = String(appName || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<span class="fv-prefixed-app-name" style="display:inline-flex;align-items:center;gap:6px;vertical-align:middle;">${getFvShortMarkHtml(size, variant)}<span>${safeName}</span></span>`;
}

// ===== PHASE 38: 1-TAP ATO QUOTE & WHATSAPP RENEWAL ENGINE =====
export function buildAtoQuotePayload({ customer = {}, catalogPlans = DEFAULT_COMMERCIAL_PLANS, validDays = 14 } = {}) {
  const atoKey = normalizeAtoCategoryKey(customer.governance?.atoCategory || customer.governance?.turnoverTier || "ATO_LT_10L");
  const rec = recommendPlansForBusiness({
    atoCategory: atoKey,
    businessType: customer.businessType || "",
    enabledApps: Array.isArray(customer.enabledApps) ? customer.enabledApps : [],
    catalogPlans
  });
  const plan = rec.topPick || DEFAULT_COMMERCIAL_PLANS[0];
  const gstRate = Number(plan.gstRate ?? 18);
  const monthlyBase = Number(plan.monthlyInr || 0);
  const monthlyGst = Math.round((monthlyBase * gstRate) / 100);
  const monthlyGross = monthlyBase + monthlyGst;
  const annualBase = Number(plan.annualInr || monthlyBase * 10);
  const annualGst = Math.round((annualBase * gstRate) / 100);
  const annualGross = annualBase + annualGst;
  const todayIso = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const validUntilIso = addCalendarDaysIso(todayIso, validDays);
  const quoteNo = `FVQ-${todayIso.replace(/-/g, "")}-${String(customer.id || customer.uid || "CUST").slice(0, 5).toUpperCase()}`;
  return {
    quoteNo,
    issuedDate: todayIso,
    validUntil: validUntilIso,
    sacCode: "998314",
    companyName: customer.companyName || "Valued Business",
    ownerName: customer.ownerName || "Business Owner",
    email: customer.email || "",
    phone: customer.phone || "",
    gstin: customer.gstin || "",
    city: customer.city || "",
    atoKey: rec.atoCategory,
    atoMeta: rec.atoMeta,
    plan,
    reasons: plan._reasons || [],
    gstRate,
    monthlyBase,
    monthlyGst,
    monthlyGross,
    annualBase,
    annualGst,
    annualGross
  };
}

export function buildWhatsAppQuoteText(q) {
  const mods = (q.plan?.modules || [])
    .map((id) => (FLOWVERSE_APPS.find((a) => a.id === id)?.name || id))
    .join(", ");
  return [
    `Hello ${q.ownerName},`,
    `Here is your tailored *FlowVerse-ERP* Commercial Proposal (*${q.quoteNo}*):`,
    ``,
    `• *Business:* ${q.companyName}`,
    `• *ATO Size Category:* ${q.atoMeta?.label || q.atoKey}`,
    `• *Auto-Matched Plan:* ${q.plan?.name || "FlowVerse Plan"}`,
    `• *Included Apps:* ${mods}`,
    `• *Monthly:* ₹${q.monthlyBase.toLocaleString("en-IN")} + ${q.gstRate}% GST = *₹${q.monthlyGross.toLocaleString("en-IN")}/mo*`,
    `• *Annual (Best Value):* ₹${q.annualBase.toLocaleString("en-IN")} + ${q.gstRate}% GST = *₹${q.annualGross.toLocaleString("en-IN")}/yr*`,
    `• *GST Compliance:* ${q.atoMeta?.gstGuidance || "GST & MCA Rule 3(1) Ready"}`,
    `• *Quote Valid Until:* ${q.validUntil}`,
    ``,
    `Reply *YES* to activate instantly on https://flowverse-erp.pages.dev`
  ].join("\n");
}

export function buildWhatsAppRenewalText(customer = {}) {
  const status = String(customer.status || "ACTIVE").toUpperCase();
  const days = customer.validUntil ? daysUntilIst(customer.validUntil) : null;
  const planName = customer.planName || "FlowVerse-ERP Plan";
  const monthly = Number(customer.monthlyPriceInr || 0);
  const gst = Math.round(monthly * 0.18);
  const gross = monthly + gst;
  const urgency =
    days === null
      ? "your upcoming subscription renewal"
      : days < 0
      ? `your plan expired ${Math.abs(days)} day(s) ago (${customer.validUntil})`
      : days === 0
      ? `your plan expires TODAY (${customer.validUntil})`
      : `your ${status === "TRIAL" ? "guided trial" : "plan"} expires in ${days} day(s) (${customer.validUntil})`;
  return [
    `Namaste ${customer.ownerName || "Sir/Madam"},`,
    `Quick reminder from *FlowVerse-ERP* for *${customer.companyName || "your workspace"}* — ${urgency}.`,
    ``,
    `• *Active Plan:* ${planName}`,
    monthly > 0 ? `• *Renewal Amount:* ₹${monthly.toLocaleString("en-IN")} + 18% GST = *₹${gross.toLocaleString("en-IN")}*` : `• *Status:* Ready for commercial activation`,
    `• *All Your Data & Ledgers:* 100% safe & synced across all devices.`,
    ``,
    `Reply *RENEW* or open https://flowverse-erp.pages.dev/?tab=plans to continue seamlessly without interruption.`
  ].join("\n");
}

export function buildWhatsAppUrl(phoneRaw, text) {
  const digits = String(phoneRaw || "").replace(/\D/g, "");
  const cleanPhone = digits.length === 10 ? "91" + digits : digits.length >= 11 ? digits : "";
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildAtoQuotePrintableHtml(q) {
  const mods = (q.plan?.modules || [])
    .map((id) => (FLOWVERSE_APPS.find((a) => a.id === id)?.name || id))
    .join(" · ");
  const quotas = q.plan?.quotas || {};
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Quote ${escapeHtml(q.quoteNo)} — FlowVerse-ERP</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:24px;color:#0f172a;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:14px;margin-bottom:18px}
.brand{display:flex;align-items:center;gap:12px}.brand h1{margin:0;font-size:22px;color:#0B1120}.brand small{color:#475569;font-size:12px}
.meta{text-align:right;font-size:12px;line-height:1.55}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px}
.box{border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;font-size:12.5px;line-height:1.55;background:#f8fafc}
table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}
th{background:#0B1120;color:#fff}.num{text-align:right;white-space:nowrap}.tot{background:#eff6ff;font-weight:800}
.foot{margin-top:20px;font-size:11.5px;color:#475569;border-top:1px dashed #cbd5e1;padding-top:10px;line-height:1.5}</style></head>
<body>
<div class="hdr">
  <div class="brand">${getFvShortMarkHtml(42)}<div><h1>FlowVerse-ERP</h1><small>Multi-Function, Multi-Industry, Single Login · Simple, Powerful And Reliable Solution</small></div></div>
  <div class="meta"><strong>COMMERCIAL PROPOSAL / QUOTE</strong><br>Quote No: <b>${escapeHtml(q.quoteNo)}</b><br>Date: ${escapeHtml(q.issuedDate)} · Valid Until: <b>${escapeHtml(q.validUntil)}</b><br>SAC Code: ${escapeHtml(q.sacCode)}</div>
</div>
<div class="grid">
  <div class="box"><strong>Prepared For:</strong><br><b>${escapeHtml(q.companyName)}</b><br>Attn: ${escapeHtml(q.ownerName)}<br>${q.email ? escapeHtml(q.email) + "<br>" : ""}${q.phone ? "Mobile: " + escapeHtml(q.phone) + "<br>" : ""}${q.gstin ? "GSTIN: " + escapeHtml(q.gstin) : ""}</div>
  <div class="box"><strong>ATO Business Size Profile:</strong><br>Category: <b>${escapeHtml(q.atoMeta?.label || q.atoKey)}</b><br>Mode: <b>${escapeHtml(q.atoMeta?.workspaceMode || "SIMPLE")}</b><br>Compliance: ${escapeHtml(q.atoMeta?.gstGuidance || "GST & MCA Rule 3(1) Ready")}</div>
</div>
<table>
  <thead><tr><th>Recommended Plan &amp; Included Modules</th><th>Billing Option</th><th class="num">Base (₹)</th><th class="num">GST (${q.gstRate}%)</th><th class="num">Total (₹)</th></tr></thead>
  <tbody>
    <tr><td><b>${escapeHtml(q.plan?.name || "")}</b><br><small>${escapeHtml(mods)}</small><br><small>Quotas: ${quotas.maxUsers || 5} Users · ${quotas.maxBranches || 1} Branch(es) · ${quotas.maxStorageMb || 100} MB · ${quotas.maxGstins || 1} GSTIN(s)</small></td><td>Monthly</td><td class="num">₹${q.monthlyBase.toLocaleString("en-IN")}</td><td class="num">₹${q.monthlyGst.toLocaleString("en-IN")}</td><td class="num"><b>₹${q.monthlyGross.toLocaleString("en-IN")}</b></td></tr>
    <tr class="tot"><td><b>${escapeHtml(q.plan?.name || "")} — Annual (2 Months Free Value)</b></td><td>Annual (12 Mo)</td><td class="num">₹${q.annualBase.toLocaleString("en-IN")}</td><td class="num">₹${q.annualGst.toLocaleString("en-IN")}</td><td class="num">₹${q.annualGross.toLocaleString("en-IN")}</td></tr>
  </tbody>
</table>
<div class="box"><strong>Why This Plan Was Auto-Matched:</strong><ul style="margin:6px 0 0;padding-left:18px;">${(q.reasons || []).map((r) => `<li>${escapeHtml(r)}</li>`).join("")}<li>Includes Unified Single Login (FlowVerse SSO), Real-Time Multi-Device Sync, 24h Offline Grace Mode &amp; India 2026 DPDP/GST Compliance.</li></ul></div>
<div class="foot">This is a system-generated commercial quote from FlowVerse-ERP (https://flowverse-erp.pages.dev). Subject to standard Terms of Service &amp; GST Tax Invoice on activation.</div>
</body></html>`;
}

// ===== v66.0 PHASE 39: AUTOMATED GST BILLING FOLLOW-UPS, SMART TRIAL EXPIRY NUDGES & MULTI-BRANCH ROLLUP =====
function getTodayIstIso() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function diffIsoDays(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const a = new Date(fromIso.trim() + "T00:00:00+05:30").getTime();
  const b = new Date(toIso.trim() + "T00:00:00+05:30").getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

export function classifyGstBillingFollowUp(inv = {}, todayIso = "") {
  const st = String(inv.status || "UNPAID").toUpperCase();
  const grand = Math.max(0, Number(inv.grandTotalInr || 0));
  const paid = st === "PAID" ? grand : Math.max(0, Number(inv.paidAmountInr || 0));
  const balanceDueInr = st === "CANCELLED" || st === "PAID" ? 0 : Math.max(0, Math.round((grand - paid) * 100) / 100);
  if (st === "PAID" || st === "CANCELLED" || balanceDueInr <= 0) {
    return {
      needsFollowUp: false,
      stage: "SETTLED",
      tone: "ok",
      daysOverdue: 0,
      balanceDueInr: 0,
      cadenceLabel: st === "CANCELLED" ? "Cancelled" : "Paid & Reconciled",
      gstNote: "Ready for GSTR-1 / GSTR-2B ITC."
    };
  }
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const invDate = isValidIsoDate(inv.invoiceDate) ? inv.invoiceDate : refToday;
  const dueDate = isValidIsoDate(inv.dueDate) ? inv.dueDate : addCalendarDaysIso(invDate, 7);
  const overdueDays = diffIsoDays(dueDate, refToday);
  const d = overdueDays === null ? 0 : overdueDays;

  if (d >= 15) {
    return {
      needsFollowUp: true,
      stage: "OVERDUE_15_PLUS",
      tone: "error",
      daysOverdue: d,
      dueDate,
      balanceDueInr,
      cadenceLabel: `T+${d}d Urgent Escalation`,
      gstNote: "Collect balance to keep GST ITC & active workspace uninterrupted."
    };
  }
  if (d >= 8) {
    return {
      needsFollowUp: true,
      stage: "OVERDUE_8_15D",
      tone: "warn",
      daysOverdue: d,
      dueDate,
      balanceDueInr,
      cadenceLabel: `T+${d}d Second Follow-Up`,
      gstNote: "Share GST Tax Invoice & UPI/NEFT details for quick settlement."
    };
  }
  if (d >= 1) {
    return {
      needsFollowUp: true,
      stage: "OVERDUE_1_7D",
      tone: "warn",
      daysOverdue: d,
      dueDate,
      balanceDueInr,
      cadenceLabel: `T+${d}d Gentle Reminder`,
      gstNote: "Invoice past 7-day due date; polite WhatsApp nudge recommended."
    };
  }
  const daysUntilDue = Math.abs(d);
  return {
    needsFollowUp: true,
    stage: "DUE_SOON",
    tone: "info",
    daysOverdue: 0,
    daysUntilDue,
    dueDate,
    balanceDueInr,
    cadenceLabel: daysUntilDue === 0 ? "Due Today" : `Due in ${daysUntilDue}d`,
    gstNote: "Upcoming GST invoice — share early for smooth GSTR-2B ITC."
  };
}

export function buildGstBillingFollowUpSummary(invoices = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const queue = [];
  let totalReceivablesInr = 0;
  let totalTaxInReceivablesInr = 0;
  let urgentCount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;

  for (const inv of Array.isArray(invoices) ? invoices : []) {
    const meta = classifyGstBillingFollowUp(inv, refToday);
    if (!meta.needsFollowUp) continue;
    totalReceivablesInr += meta.balanceDueInr;
    const grand = Math.max(0, Number(inv.grandTotalInr || 0));
    const fullTaxAmt = Number(inv.totalGstInr || Number(inv.igstInr || 0) + Number(inv.cgstInr || 0) + Number(inv.sgstInr || 0));
    const unpaidTaxAmt = grand > 0 ? fullTaxAmt * (meta.balanceDueInr / grand) : 0;
    totalTaxInReceivablesInr += unpaidTaxAmt;
    if (meta.stage === "OVERDUE_15_PLUS") { urgentCount += 1; overdueCount += 1; }
    else if (meta.stage === "OVERDUE_8_15D" || meta.stage === "OVERDUE_1_7D") { overdueCount += 1; }
    else dueSoonCount += 1;
    queue.push({ inv, meta });
  }

  queue.sort((a, b) => (b.meta.daysOverdue - a.meta.daysOverdue) || (b.meta.balanceDueInr - a.meta.balanceDueInr));
  return {
    totalReceivablesInr: Math.round(totalReceivablesInr * 100) / 100,
    totalTaxInReceivablesInr: Math.round(totalTaxInReceivablesInr * 100) / 100,
    openCount: queue.length,
    urgentCount,
    overdueCount,
    dueSoonCount,
    queue
  };
}

export function buildGstBillingFollowUpWhatsApp(inv = {}, followUpMeta = null) {
  const meta = followUpMeta || classifyGstBillingFollowUp(inv);
  const taxBreakup = inv.isInterState
    ? `IGST ${Number(inv.gstRate || 18)}%: ₹${Number(inv.igstInr || 0).toLocaleString("en-IN")}`
    : `CGST+SGST ${Number(inv.gstRate || 18)}%: ₹${Number(Number(inv.cgstInr || 0) + Number(inv.sgstInr || 0)).toLocaleString("en-IN")}`;
  const statusPhrase =
    meta.daysOverdue > 0
      ? `is overdue by *${meta.daysOverdue} day(s)* (Due: ${meta.dueDate})`
      : `is due on *${meta.dueDate || inv.invoiceDate || "soon"}*`;
  return [
    `Namaste ${inv.customerCompany || "Sir/Madam"},`,
    `Friendly GST Billing Follow-Up from *${inv.vendorLegalName || "FlowVerse-ERP"}* — Invoice *${inv.invoiceNo || ""}* (${inv.billingPeriod || "Subscription"}) ${statusPhrase}.`,
    ``,
    `• *Plan:* ${inv.planName || "FlowVerse-ERP Subscription"} (SAC 998314)`,
    `• *Invoice Total:* ₹${Number(inv.grandTotalInr || 0).toLocaleString("en-IN")} (${taxBreakup})`,
    `• *Balance Due:* *₹${Number(meta.balanceDueInr || 0).toLocaleString("en-IN")}*`,
    inv.customerGstin ? `• *Your GSTIN:* ${inv.customerGstin} (Eligible for GSTR-2B ITC)` : "",
    ``,
    `Please share your UPI / NEFT UTR reference after payment so we reconcile your ledger instantly on https://flowverse-erp.pages.dev`
  ].filter(Boolean).join("\n");
}

export function evaluateSmartTrialNudge(customerProfile = {}, todayIso = "") {
  const st = String(customerProfile?.status || "PENDING").toUpperCase();
  const validUntil = String(customerProfile?.validUntil || "").trim();
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const daysLeft = isValidIsoDate(validUntil) ? diffIsoDays(refToday, validUntil) : null;

  if (st === "SUSPENDED") {
    return {
      showNudge: true,
      stage: "SUSPENDED",
      tone: "error",
      daysLeft: daysLeft ?? -1,
      progressPct: 100,
      headline: "Workspace Access Paused",
      message: customerProfile.suspendedReason || "Contact your FlowVerse vendor to reactivate access immediately.",
      ctaLabel: "Contact Support →",
      targetTab: "support"
    };
  }

  if (st === "TRIAL") {
    const totalTrialDays = 14;
    if (daysLeft !== null && daysLeft < 0) {
      return {
        showNudge: true,
        stage: "TRIAL_EXPIRED",
        tone: "error",
        daysLeft,
        progressPct: 100,
        headline: `Guided Trial Ended ${Math.abs(daysLeft)} Day(s) Ago — Your Data Is 100% Safe`,
        message: "Activate your ATO-matched commercial plan to continue billing, inventory & multi-device sync seamlessly.",
        ctaLabel: "Activate Suggested Plan →",
        targetTab: "plans"
      };
    }
    if (daysLeft !== null && daysLeft <= 1) {
      return {
        showNudge: true,
        stage: "TRIAL_URGENT_1D",
        tone: "error",
        daysLeft,
        progressPct: 93,
        headline: daysLeft === 0 ? "Last Day of Your FlowVerse-ERP Trial!" : "Only 1 Day Left in Your Guided Trial!",
        message: "Lock in your auto-matched ATO plan today so billing counters & team devices never pause tomorrow.",
        ctaLabel: "Lock In Plan Now →",
        targetTab: "plans"
      };
    }
    if (daysLeft !== null && daysLeft <= 3) {
      return {
        showNudge: true,
        stage: "TRIAL_DAY_3",
        tone: "warn",
        daysLeft,
        progressPct: Math.min(90, Math.round(((totalTrialDays - daysLeft) / totalTrialDays) * 100)),
        headline: `${daysLeft} Days Left in Your Guided Trial`,
        message: "Save 2 months free with Annual billing — your Shared Masters, GSTIN & team roles carry forward automatically.",
        ctaLabel: "Compare & Upgrade →",
        targetTab: "plans"
      };
    }
    if (daysLeft !== null && daysLeft <= 7) {
      return {
        showNudge: true,
        stage: "TRIAL_DAY_7",
        tone: "info",
        daysLeft,
        progressPct: Math.max(35, Math.min(80, Math.round(((totalTrialDays - daysLeft) / totalTrialDays) * 100))),
        headline: `${daysLeft} Days Left in Trial — Halfway Check-In`,
        message: "Check your Pilot Readiness Score and review the plan auto-matched for your ATO turnover slab.",
        ctaLabel: "View Auto-Matched Plan →",
        targetTab: "plans"
      };
    }
    return {
      showNudge: false,
      stage: "HEALTHY",
      tone: "ok",
      daysLeft: daysLeft ?? 14,
      progressPct: 15,
      headline: "Guided Trial Active",
      message: "Your workspace trial is active and healthy.",
      ctaLabel: "Explore Plans",
      targetTab: "plans"
    };
  }

  if (st === "ACTIVE" && daysLeft !== null && daysLeft <= 14) {
    return {
      showNudge: true,
      stage: daysLeft < 0 ? "ACTIVE_EXPIRED" : "ACTIVE_RENEWAL_DUE",
      tone: daysLeft <= 3 ? "error" : "warn",
      daysLeft,
      progressPct: daysLeft < 0 ? 100 : Math.max(70, 100 - daysLeft * 2),
      headline: daysLeft < 0
        ? `Subscription Expired ${Math.abs(daysLeft)} Day(s) Ago`
        : daysLeft === 0
        ? "Subscription Renewal Due Today"
        : `Renewal Reminder: ${daysLeft} Day(s) Remaining`,
      message: `Valid until ${validUntil}. Request renewal in 1 tap to keep all devices & GST billing uninterrupted.`,
      ctaLabel: "Request 1-Tap Renewal →",
      targetTab: "plans"
    };
  }

  return {
    showNudge: false,
    stage: "HEALTHY",
    tone: "ok",
    daysLeft: daysLeft ?? 365,
    progressPct: 10,
    headline: "Workspace Healthy",
    message: "Your subscription is active.",
    ctaLabel: "Plans",
    targetTab: "plans"
  };
}

export function buildSmartTrialNudgeWhatsApp(customer = {}, nudge = null, quotePayload = null) {
  const n = nudge || evaluateSmartTrialNudge(customer);
  const q = quotePayload || buildAtoQuotePayload({ customer });
  const stageLine =
    n.stage === "TRIAL_EXPIRED"
      ? `your FlowVerse-ERP guided trial ended ${Math.abs(n.daysLeft || 0)} day(s) ago — all your business masters & test entries remain 100% safe.`
      : n.stage === "TRIAL_URGENT_1D"
      ? `your FlowVerse-ERP guided trial finishes ${n.daysLeft === 0 ? "TODAY" : "TOMORROW"} (${customer.validUntil || ""})!`
      : `you have *${n.daysLeft} day(s)* left in your FlowVerse-ERP guided trial (${customer.validUntil || ""}).`;
  return [
    `Namaste ${customer.ownerName || "Sir/Madam"},`,
    `Smart Trial Update for *${customer.companyName || "your business"}* — ${stageLine}`,
    ``,
    `• *Auto-Matched Plan (${q.atoMeta?.shortLabel || "ATO"}):* ${q.plan?.name || "FlowVerse Plan"}`,
    `• *Monthly:* ₹${q.monthlyBase.toLocaleString("en-IN")} + ${q.gstRate}% GST (or Annual ₹${q.annualBase.toLocaleString("en-IN")}/yr — 2 months free)`,
    `• *Zero Data Loss:* Instant upgrade keeps all your GSTIN, Shared Masters & staff logins live.`,
    ``,
    `Reply *ACTIVATE* and we will convert your workspace immediately on https://flowverse-erp.pages.dev`
  ].join("\n");
}

export function computeMultiBranchRollup({
  customerProfile = {},
  masters = { branches: [], parties: [], items: [] },
  activeSessions = [],
  enabledApps = []
} = {}) {
  const rawBranches = Array.isArray(masters?.branches) ? masters.branches : [];
  const quotas = customerProfile?.quotas || {};
  const maxBranches = Math.max(1, Number(quotas.maxBranches || 1));
  const maxUsers = Math.max(1, Number(quotas.maxUsers || 5));
  const apps = Array.isArray(enabledApps) && enabledApps.length
    ? enabledApps
    : Array.isArray(customerProfile?.enabledApps)
    ? customerProfile.enabledApps
    : [];

  const sessions = Array.isArray(activeSessions) ? activeSessions : [];
  const branchList = rawBranches.length
    ? rawBranches.map((b, idx) => ({
        id: b.id || `br_${idx + 1}`,
        name: b.name || `Branch ${idx + 1}`,
        code: b.code || `BR-${String(idx + 1).padStart(2, "0")}`,
        city: b.city || customerProfile?.city || "Head Office",
        state: b.state || customerProfile?.state || "",
        gstin: b.gstin || customerProfile?.gstin || "",
        isHq: idx === 0,
        activeApps: apps.slice()
      }))
    : [
        {
          id: "hq_default",
          name: `${customerProfile?.companyName || "Main Business"} (HQ)`,
          code: "HQ-01",
          city: customerProfile?.city || "Primary Location",
          state: customerProfile?.state || "",
          gstin: customerProfile?.gstin || "",
          isHq: true,
          activeApps: apps.slice()
        }
      ];

  const uniqueUsersOnline = new Set(sessions.map((s) => s.uid).filter(Boolean)).size || 1;
  const branchUsagePct = Math.min(100, Math.round((branchList.length / maxBranches) * 100));
  const userUsagePct = Math.min(100, Math.round((uniqueUsersOnline / maxUsers) * 100));
  const sparkHealth =
    branchUsagePct >= 95 || userUsagePct >= 95
      ? { level: "HIGH", label: "Near Quota — Upgrade Ready", color: "#F97316" }
      : { level: "HEALTHY", label: "Spark Free & Quota Healthy", color: "#15803d" };

  return {
    totalBranches: branchList.length,
    maxBranches,
    branchUsagePct,
    activeAppsCount: apps.length,
    totalSuiteApps: FLOWVERSE_APPS.length,
    partiesCount: Array.isArray(masters?.parties) ? masters.parties.length : 0,
    itemsCount: Array.isArray(masters?.items) ? masters.items.length : 0,
    liveDevicesCount: Math.max(1, sessions.length),
    uniqueUsersOnline,
    maxUsers,
    sparkHealth,
    branches: branchList
  };
}

// ===== v66.0 PHASE 40: CUSTOMER SELF-SERVICE UPI QR RENEWAL ENGINE =====
export function buildSelfRenewalUpiPayload({
  customerProfile = {},
  vendorBillingProfile = DEFAULT_VENDOR_BILLING_PROFILE,
  catalogPlans = DEFAULT_COMMERCIAL_PLANS,
  billingCycle = "ANNUAL",
  selectedPlanId = ""
} = {}) {
  const plans = (Array.isArray(catalogPlans) && catalogPlans.length ? catalogPlans : DEFAULT_COMMERCIAL_PLANS)
    .filter((p) => p && p.active !== false);
  const atoKey = normalizeAtoCategoryKey(customerProfile?.governance?.atoCategory || customerProfile?.governance?.turnoverTier || "ATO_LT_10L");
  const rec = recommendPlansForBusiness({
    atoCategory: atoKey,
    businessType: customerProfile?.businessType || "",
    enabledApps: customerProfile?.enabledApps || [],
    catalogPlans: plans
  });
  const plan =
    plans.find((p) => p.id === (selectedPlanId || customerProfile?.planId)) ||
    rec.topPick ||
    DEFAULT_COMMERCIAL_PLANS[0];

  const cycle = String(billingCycle || "ANNUAL").toUpperCase() === "MONTHLY" ? "MONTHLY" : "ANNUAL";
  const baseInr = cycle === "ANNUAL"
    ? Number(plan.annualInr || Number(plan.monthlyInr || 0) * 10)
    : Number(plan.monthlyInr || 0);
  const gstRate = Number(plan.gstRate ?? vendorBillingProfile?.gstRate ?? 18);
  const gstInr = Math.round((baseInr * gstRate) / 100);
  const grossInr = baseInr + gstInr;
  const durationDays = cycle === "ANNUAL" ? 365 : 30;
  const projectedValidUntil = addDaysToBaseIsoIst(customerProfile?.validUntil || "", durationDays);

  const upiId = String(vendorBillingProfile?.upiId || "").trim();
  const payeeName = String(vendorBillingProfile?.legalName || "FlowVerse-ERP Solutions").trim().slice(0, 48);
  const firmTag = String(customerProfile?.companyName || customerProfile?.email || "Workspace")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .slice(0, 22);
  const txnNote = `FV RENEW ${cycle} ${firmTag}`.trim();
  const hasVendorUpi = Boolean(upiId && upiId.includes("@"));
  const upiUri = hasVendorUpi
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${grossInr.toFixed(2)}&cu=INR&tn=${encodeURIComponent(txnNote)}`
    : "";

  return {
    plan,
    cycle,
    durationDays,
    baseInr,
    gstRate,
    gstInr,
    grossInr,
    projectedValidUntil,
    upiId,
    payeeName,
    hasVendorUpi,
    upiUri,
    vendorSupportPhone: String(vendorBillingProfile?.supportPhone || "").trim()
  };
}

export function buildSelfRenewalWhatsAppText({ customerProfile = {}, renewalPayload = {}, utrRef = "" } = {}) {
  return [
    `Namaste FlowVerse-ERP Billing Team,`,
    `I have submitted a *Self-Service Renewal Request* for *${customerProfile.companyName || "My Workspace"}*:`,
    ``,
    `• *Plan:* ${renewalPayload.plan?.name || "FlowVerse Plan"} (${renewalPayload.cycle || "ANNUAL"})`,
    `• *Amount Paid (incl. ${renewalPayload.gstRate ?? 18}% GST):* ₹${Number(renewalPayload.grossInr || 0).toLocaleString("en-IN")}`,
    `• *UPI UTR / Bank Ref:* *${String(utrRef || "PENDING").trim()}*`,
    `• *Account Email:* ${customerProfile.email || ""}`,
    `• *Expected Validity:* ${renewalPayload.projectedValidUntil || ""}`,
    ``,
    `Please verify UTR & issue GST Tax Invoice (SAC 998314) on https://flowverse-erp.pages.dev/vendor/`
  ].join("\n");
}

// ===== v66.0 PHASE 41: 1-TAP CA FILING SHARE LINK, SCHEDULED BACKUP REMINDERS & CROSS-APP LOW-STOCK ALERTS =====
export const BACKUP_SNOOZE_UNTIL_KEY = "fv_backup_snooze_until_v41";
export const CROSS_APP_LOW_STOCK_CACHE_PREFIX = "fv_cross_app_low_stock_v41_";

export function buildCaFilingShareUrl({ origin = "https://flowverse-erp.pages.dev", inviteCode = "", monthStr = "" } = {}) {
  const cleanOrigin = String(origin || "https://flowverse-erp.pages.dev").replace(/\/+$/, "");
  const cleanCode = String(inviteCode || "").trim().toUpperCase();
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "").trim())
    ? String(monthStr).trim()
    : getTodayIstIso().slice(0, 7);
  const qs = new URLSearchParams();
  if (cleanCode) qs.set("invite", cleanCode);
  qs.set("ca_gst", cleanMonth);
  return `${cleanOrigin}/?${qs.toString()}`;
}

export function buildCaFilingShareWhatsAppText({
  companyName = "FlowVerse Business",
  gstin = "",
  monthStr = "",
  atoCategory = "ATO_LT_10L",
  shareUrl = "",
  inviteCode = "",
  packSummary = null
} = {}) {
  const normAto = normalizeAtoCategoryKey(atoCategory);
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[normAto];
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "").trim())
    ? String(monthStr).trim()
    : getTodayIstIso().slice(0, 7);
  const sumLines = packSummary
    ? [
        `• *Outward Taxable:* ₹${Number(packSummary.totalOutwardTaxable || 0).toLocaleString("en-IN")}`,
        `• *Outward GST:* ₹${Number(packSummary.totalOutwardGst || 0).toLocaleString("en-IN")} (${Number(packSummary.b2bCount || 0)} B2B · ${Number(packSummary.hsnCount || 0)} HSN)`,
        `• *Eligible ITC (Verified):* ₹${Number(packSummary.totalItcGst || 0).toLocaleString("en-IN")}`
      ]
    : [];
  return [
    `Namaste Sir/Madam,`,
    `Sharing *Read-Only CA GST Filing Access* for *${companyName}* (Month: *${cleanMonth}*) on *FlowVerse-ERP*:`,
    ``,
    gstin ? `• *GSTIN:* ${gstin}` : `• *GSTIN:* Pending in Business Profile`,
    `• *ATO Category:* ${atoMeta?.label || normAto}${atoMeta?.eInvoiceMandatory ? " (e-Invoice Mandatory)" : ""}`,
    ...sumLines,
    inviteCode ? `• *Read-Only CA Invite Code:* \`${inviteCode}\`` : "",
    `• *1-Tap CA Handoff Link:* ${shareUrl || buildCaFilingShareUrl({ inviteCode, monthStr: cleanMonth })}`,
    ``,
    `Open the link to download the consolidated *GSTR-1 (B2B/B2CS/HSN), GSTR-3B & 2026 IMS Checklist ZIP* directly (strictly Read-Only access — zero edit risk).`
  ].filter(Boolean).join("\n");
}

export function evaluateScheduledBackupReminder({
  lastBackupTsMs = 0,
  nowMs = Date.now(),
  snoozeUntilMs = 0,
  intervalDays = 7
} = {}) {
  const safeInterval = Math.max(1, Number(intervalDays || 7));
  const safeNow = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const safeLast = Number.isFinite(Number(lastBackupTsMs)) && Number(lastBackupTsMs) > 0 ? Number(lastBackupTsMs) : 0;
  const safeSnooze = Number.isFinite(Number(snoozeUntilMs)) && Number(snoozeUntilMs) > 0 ? Number(snoozeUntilMs) : 0;

  if (safeSnooze > safeNow) {
    return {
      showReminder: false,
      stage: "SNOOZED",
      tone: "info",
      daysSinceBackup: safeLast ? Math.floor((safeNow - safeLast) / 86400000) : null,
      nextDueIso: new Date(safeSnooze + 330 * 60 * 1000).toISOString().slice(0, 10),
      headline: "Backup Reminder Snoozed",
      message: "We will remind you again tomorrow."
    };
  }

  if (!safeLast) {
    return {
      showReminder: true,
      stage: "NEVER_BACKED_UP",
      tone: "info",
      daysSinceBackup: null,
      nextDueIso: new Date(safeNow + 330 * 60 * 1000).toISOString().slice(0, 10),
      headline: "Take Your First 1-Tap Local Safety Backup (2 Seconds)",
      message: "Save a SHA-256 verified JSON copy of your Business Profile, Shared Masters & GST setup to your device."
    };
  }

  const daysSince = Math.max(0, Math.floor((safeNow - safeLast) / 86400000));
  const lastIso = new Date(safeLast + 330 * 60 * 1000).toISOString().slice(0, 10);
  const nextDueIso = addCalendarDaysIso(lastIso, safeInterval);

  if (daysSince >= safeInterval * 2) {
    return {
      showReminder: true,
      stage: "OVERDUE_14_PLUS",
      tone: "error",
      daysSinceBackup: daysSince,
      nextDueIso,
      headline: `Safety Backup Overdue — Last Saved ${daysSince} Days Ago`,
      message: "Download a fresh SHA-256 verified workspace backup now to keep your books protected offline."
    };
  }

  if (daysSince >= safeInterval) {
    return {
      showReminder: true,
      stage: "DUE_7_DAYS",
      tone: "warn",
      daysSinceBackup: daysSince,
      nextDueIso,
      headline: `Weekly ${safeInterval}-Day Local Safety Backup Due (${daysSince}d Since Last Backup)`,
      message: "Keep a verified local copy on your tablet/phone in 1 tap (100% free, works offline)."
    };
  }

  return {
    showReminder: false,
    stage: "FRESH",
    tone: "ok",
    daysSinceBackup: daysSince,
    nextDueIso,
    headline: "Local Safety Backup Up-to-Date",
    message: `Last backed up ${daysSince === 0 ? "today" : `${daysSince} day(s) ago`}. Next scheduled reminder: ${nextDueIso}.`
  };
}

export function evaluateCrossAppLowStock({
  stockItems = [],
  hubItems = [],
  enabledApps = [],
  syncSettings = {}
} = {}) {
  const apps = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  const impactedApps = [];
  if (apps.has("distribution")) impactedApps.push("distribution");
  if (apps.has("retail")) impactedApps.push("retail");
  if (apps.has("build")) impactedApps.push("build");
  if (apps.has("restaurant") && syncSettings?.restaurantToStock === true) impactedApps.push("restaurant");

  const merged = new Map();
  const ingest = (raw, source) => {
    if (!raw || typeof raw !== "object") return;
    const minLevel = Number(raw.minStock ?? raw.minStockQty ?? raw.reorderLevel ?? raw.reorderQty ?? 0);
    if (!(minLevel > 0)) return;
    const avail = Number(raw.avail ?? raw.qtyOnHand ?? raw.stockQty ?? raw.qty ?? raw.currentStock ?? 0);
    const safeAvail = Number.isFinite(avail) ? Math.round(avail * 100) / 100 : 0;
    const code = String(raw.code || raw.sku || raw.id || "").trim().toUpperCase();
    const name = String(raw.name || raw.itemName || code || "Unnamed Item").trim();
    const key = code || name.toLowerCase();
    if (!key) return;
    // Prefer StockFlow live item over Hub Master if duplicate SKU
    if (merged.has(key) && source !== "StockFlow-ERP") return;
    merged.set(key, {
      id: String(raw.id || key),
      code: code || key.slice(0, 10).toUpperCase(),
      name,
      unit: String(raw.unit || raw.uqc || "NOS").trim(),
      avail: safeAvail,
      minStock: minLevel,
      source
    });
  };

  for (const it of Array.isArray(stockItems) ? stockItems : []) ingest(it, "StockFlow-ERP");
  for (const it of Array.isArray(hubItems) ? hubItems : []) ingest(it, "Shared Masters");

  const alerts = [];
  let outOfStockCount = 0;
  let criticalCount = 0;
  let reorderDueCount = 0;

  for (const item of merged.values()) {
    if (item.avail > item.minStock) continue;
    const shortfall = Math.max(0, Math.round((item.minStock - item.avail) * 100) / 100);
    const suggestedReorderQty = Math.max(Math.ceil(item.minStock * 2 - item.avail), Math.ceil(item.minStock), 5);
    let severity = "REORDER_DUE";
    if (item.avail <= 0) {
      severity = "OUT_OF_STOCK";
      outOfStockCount += 1;
    } else if (item.avail <= Math.max(1, Math.floor(item.minStock * 0.5))) {
      severity = "CRITICAL_LOW";
      criticalCount += 1;
    } else {
      reorderDueCount += 1;
    }
    alerts.push({
      ...item,
      severity,
      shortfall,
      suggestedReorderQty,
      impactedApps: impactedApps.slice()
    });
  }

  const sevOrder = { OUT_OF_STOCK: 0, CRITICAL_LOW: 1, REORDER_DUE: 2 };
  alerts.sort((a, b) => (sevOrder[a.severity] - sevOrder[b.severity]) || (b.shortfall - a.shortfall));

  return {
    totalTrackedWithMin: merged.size,
    alertCount: alerts.length,
    outOfStockCount,
    criticalCount,
    reorderDueCount,
    impactedApps,
    alerts
  };
}

export function buildLowStockReorderWhatsAppText({ companyName = "FlowVerse Business", alerts = [] } = {}) {
  const list = Array.isArray(alerts) ? alerts.slice(0, 15) : [];
  if (!list.length) {
    return `Namaste, all tracked items for *${companyName}* are currently above minimum stock levels.`;
  }
  const rows = list.map(
    (a, idx) =>
      `${idx + 1}. *${a.name}* (${a.code}) — Avail: ${a.avail} ${a.unit} / Min: ${a.minStock} → *Order Qty: ${a.suggestedReorderQty} ${a.unit}*`
  );
  return [
    `Namaste,`,
    `Urgent *Stock Reorder Request* from *${companyName}* (via FlowVerse-ERP Cross-App Stock Monitor):`,
    ``,
    ...rows,
    ``,
    `Please confirm dispatch timeline & latest rate.`
  ].join("\n");
}

// ===== v66.0 PHASE 42: 1-TAP E-WAY & CGST RULE 55 CHALLAN HUB, SUPPLIER AGING 43B(h) & 9 PM OWNER DIGEST =====
export const RULE55_MOVEMENT_TYPES = {
  MULTI_BATCH_SUPPLY: {
    id: "MULTI_BATCH_SUPPLY",
    label: "Multi-Batch / CKD-SKD Project Supply (Rule 55(5))",
    shortLabel: "Multi-Batch Project",
    returnableDefault: false,
    declaration: "Goods transported in batches under CGST Rule 55(5). Consolidated Tax Invoice issued upon complete installation/delivery."
  },
  RETURNABLE_TOOLS: {
    id: "RETURNABLE_TOOLS",
    label: "Returnable Tools / Site Machinery (Not a Sale)",
    shortLabel: "Returnable Tools",
    returnableDefault: true,
    declaration: "Returnable tools/equipment moved under CGST Rule 55(1)(c) — NOT FOR SALE. To be returned to origin warehouse after site work."
  },
  JOB_WORK: {
    id: "JOB_WORK",
    label: "Job Work Movement (Sec 143 / Rule 55)",
    shortLabel: "Job Work",
    returnableDefault: true,
    declaration: "Sent for Job Work under Section 143 & CGST Rule 55. Input goods to be returned within statutory 1-year window (3 years for capital goods)."
  },
  BRANCH_TRANSFER: {
    id: "BRANCH_TRANSFER",
    label: "Intra-State Branch / Godown Transfer (Same GSTIN)",
    shortLabel: "Branch Transfer",
    returnableDefault: false,
    declaration: "Stock transfer between own branches/godowns under same GSTIN per CGST Rule 55 — no outward supply tax applicable."
  }
};

export function evaluateEwayRequirement({ taxableInr = 0, totalInr = 0, isInterState = false, movementType = "MULTI_BATCH_SUPPLY" } = {}) {
  const val = Math.max(Number(totalInr || 0), Number(taxableInr || 0));
  const threshold = 50000;
  const mandatory = val > threshold;
  const typeMeta = RULE55_MOVEMENT_TYPES[movementType] || RULE55_MOVEMENT_TYPES.MULTI_BATCH_SUPPLY;
  return {
    consignmentValueInr: Math.round(val * 100) / 100,
    thresholdInr: threshold,
    ewayMandatory: mandatory,
    isInterState: Boolean(isInterState),
    ruleRef: "CGST Rule 55 & Rule 138",
    movementMeta: typeMeta,
    badgeLabel: mandatory ? "E-Way Bill MANDATORY (>₹50,000)" : "Challan Only (≤₹50,000)",
    guidance: mandatory
      ? `Consignment value ₹${Math.round(val).toLocaleString("en-IN")} exceeds ₹50,000 — generate Part-A/Part-B E-Way Bill on ewaybillgst.gov.in using the exported NIC JSON.`
      : `Consignment value ₹${Math.round(val).toLocaleString("en-IN")} is within ₹50,000 — CGST Rule 55 Delivery Challan suffices for movement.`
  };
}

export function buildEwayBillJsonPayload(challan = {}) {
  const val = Math.round(Number(challan.totalInr || challan.taxableInr || 0) * 100) / 100;
  const gstRate = Number(challan.gstRate ?? 18);
  const taxable = Math.round(Number(challan.taxableInr || val) * 100) / 100;
  const isInter = Boolean(challan.isInterState);
  const taxAmt = Math.round(((taxable * gstRate) / 100) * 100) / 100;
  const docDate = isValidIsoDate(challan.challanDate) ? challan.challanDate : getTodayIstIso();
  const [y, m, d] = docDate.split("-");
  return {
    version: "1.0.0421",
    billLists: [
      {
        userGstin: String(challan.fromGstin || "URP").trim().toUpperCase(),
        supplyType: "O",
        subSupplyType: challan.movementType === "JOB_WORK" ? 4 : challan.movementType === "BRANCH_TRANSFER" ? 5 : 8,
        docType: "CHL",
        docNo: String(challan.challanNo || "DC-001").trim(),
        docDate: `${d}/${m}/${y}`,
        fromGstin: String(challan.fromGstin || "URP").trim().toUpperCase(),
        fromTrdName: String(challan.fromName || "Consignor").trim(),
        fromPlace: String(challan.fromCity || "").trim(),
        fromPincode: Number(String(challan.fromPin || "560001").replace(/\D/g, "").slice(0, 6) || 560001),
        fromStateCode: Number(challan.fromStateCode || 29),
        toGstin: String(challan.toGstin || "URP").trim().toUpperCase(),
        toTrdName: String(challan.toName || "Consignee").trim(),
        toPlace: String(challan.toCity || "").trim(),
        toPincode: Number(String(challan.toPin || "560001").replace(/\D/g, "").slice(0, 6) || 560001),
        toStateCode: Number(challan.toStateCode || challan.fromStateCode || 29),
        totalValue: taxable,
        cgstValue: isInter ? 0 : Math.round((taxAmt / 2) * 100) / 100,
        sgstValue: isInter ? 0 : Math.round((taxAmt - Math.round((taxAmt / 2) * 100) / 100) * 100) / 100,
        igstValue: isInter ? taxAmt : 0,
        totInvValue: Math.round((taxable + taxAmt) * 100) / 100,
        transMode: 1,
        vehicleNo: String(challan.vehicleNo || "").trim().toUpperCase(),
        itemList: [
          {
            productName: String(challan.itemDesc || "Material / Equipment Batch").trim(),
            hsnCode: Number(String(challan.hsnCode || "9954").replace(/\D/g, "").slice(0, 8) || 9954),
            quantity: Number(challan.qty || 1),
            qtyUnit: String(challan.unit || "NOS").trim().toUpperCase(),
            taxableAmount: taxable,
            cgstRate: isInter ? 0 : gstRate / 2,
            sgstRate: isInter ? 0 : gstRate / 2,
            igstRate: isInter ? gstRate : 0
          }
        ]
      }
    ]
  };
}

export function buildRule55ChallanHtml(challan = {}) {
  const ev = evaluateEwayRequirement({
    taxableInr: challan.taxableInr,
    totalInr: challan.totalInr,
    isInterState: challan.isInterState,
    movementType: challan.movementType
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Rule 55 Challan ${escapeHtml(challan.challanNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:20px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.5;background:#f8fafc}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}
.decl{background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px 12px;font-size:12px;margin-top:12px}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(38, "light")}<div><h2 style="margin:0;">DELIVERY CHALLAN (CGST RULE 55)</h2><div style="font-size:12px;color:#475569;">${escapeHtml(ev.movementMeta.label)}</div></div></div>
  <div style="text-align:right;font-size:12px;">Challan No: <strong>${escapeHtml(challan.challanNo || "")}</strong><br>Date: <strong>${escapeHtml(challan.challanDate || getTodayIstIso())}</strong><br><strong>${escapeHtml(ev.badgeLabel)}</strong></div>
</div>
<div class="grid">
  <div class="box"><strong>Consignor (From):</strong><br><b>${escapeHtml(challan.fromName || "")}</b><br>GSTIN: ${escapeHtml(challan.fromGstin || "Unregistered")}<br>${escapeHtml(challan.fromCity || "")} ${challan.fromPin ? "— " + escapeHtml(challan.fromPin) : ""}</div>
  <div class="box"><strong>Consignee / Site (To):</strong><br><b>${escapeHtml(challan.toName || "")}</b><br>GSTIN: ${escapeHtml(challan.toGstin || "Same PAN / Site")}<br>${escapeHtml(challan.toCity || "")} ${challan.toPin ? "— " + escapeHtml(challan.toPin) : ""}<br>Vehicle: <b>${escapeHtml(challan.vehicleNo || "TBD")}</b></div>
</div>
<table><thead><tr><th>Description of Goods / Tools</th><th>HSN/SAC</th><th>Qty &amp; Unit</th><th>Est. Value (₹)</th><th>Returnable</th></tr></thead>
<tbody><tr><td>${escapeHtml(challan.itemDesc || "")}</td><td>${escapeHtml(challan.hsnCode || "9954")}</td><td>${escapeHtml(String(challan.qty || 1))} ${escapeHtml(challan.unit || "NOS")}</td><td>₹${Number(challan.taxableInr || 0).toLocaleString("en-IN")}</td><td><strong>${challan.returnable ? "YES (Returnable)" : "NO"}</strong></td></tr></tbody></table>
<div class="decl"><strong>Statutory Declaration (${escapeHtml(ev.ruleRef)}):</strong> ${escapeHtml(ev.movementMeta.declaration)}<br>${escapeHtml(ev.guidance)}</div>
<div style="display:flex;justify-content:space-between;margin-top:36px;font-size:12px;"><div>Receiver / Site Signature</div><div>Authorised Signatory (${escapeHtml(challan.fromName || "")})</div></div>
</body></html>`;
}

export function buildRule55WhatsAppText(challan = {}) {
  const ev = evaluateEwayRequirement({
    taxableInr: challan.taxableInr,
    totalInr: challan.totalInr,
    isInterState: challan.isInterState,
    movementType: challan.movementType
  });
  return [
    `Namaste, *CGST Rule 55 Delivery Challan* Dispatch Update from *${challan.fromName || "FlowVerse Business"}*:`,
    ``,
    `• *Challan No:* ${challan.challanNo || ""} (${challan.challanDate || getTodayIstIso()})`,
    `• *Type:* ${ev.movementMeta.shortLabel}${challan.returnable ? " (RETURNABLE)" : ""}`,
    `• *To / Site:* ${challan.toName || ""} (${challan.toCity || ""})`,
    `• *Material:* ${challan.itemDesc || ""} — ${challan.qty || 1} ${challan.unit || "NOS"}`,
    `• *Consignment Value:* ₹${Number(challan.taxableInr || 0).toLocaleString("en-IN")} (${ev.badgeLabel})`,
    challan.vehicleNo ? `• *Vehicle No:* ${challan.vehicleNo}` : "",
    ``,
    `Generated via FlowVerse-ERP · https://flowverse-erp.pages.dev`
  ].filter(Boolean).join("\n");
}

export function evaluateSupplierPaymentAging(bills = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const buckets = {
    current0To15Inr: 0,
    due16To30Inr: 0,
    overdue31To45Inr: 0,
    msme45PlusInr: 0
  };
  let totalPayableInr = 0;
  let msmeCriticalCount = 0;
  const items = [];

  for (const b of Array.isArray(bills) ? bills : []) {
    const st = String(b.status || "UNPAID").toUpperCase();
    if (st === "PAID" || st === "CANCELLED" || st === "VOIDED") continue;
    const total = Math.max(0, Number(b.grandTotalInr ?? b.totalInr ?? b.amount ?? 0));
    const paid = Math.max(0, Number(b.paidAmountInr ?? b.paidInr ?? 0));
    const balanceDueInr = Math.max(0, Math.round((total - paid) * 100) / 100);
    if (balanceDueInr <= 0) continue;

    const billDate = isValidIsoDate(b.billDate || b.dateStr) ? String(b.billDate || b.dateStr).slice(0, 10) : refToday;
    const ageDays = Math.max(0, diffIsoDays(billDate, refToday) ?? 0);
    const msme45DueDate = addCalendarDaysIso(billDate, 45);

    let bucket = "CURRENT_0_15";
    let tone = "ok";
    let label = `${ageDays}d · Current`;
    if (ageDays >= 45) {
      bucket = "MSME_43BH_45_PLUS";
      tone = "error";
      label = `${ageDays}d · MSME 43B(h) Critical`;
      buckets.msme45PlusInr += balanceDueInr;
      msmeCriticalCount += 1;
    } else if (ageDays >= 31) {
      bucket = "OVERDUE_31_45";
      tone = "warn";
      label = `${ageDays}d · Pay Before Day 45`;
      buckets.overdue31To45Inr += balanceDueInr;
    } else if (ageDays >= 16) {
      bucket = "DUE_16_30";
      tone = "info";
      label = `${ageDays}d · Due Soon`;
      buckets.due16To30Inr += balanceDueInr;
    } else {
      buckets.current0To15Inr += balanceDueInr;
    }

    totalPayableInr += balanceDueInr;
    items.push({
      id: b.id || b.billNo || "BILL",
      billNo: b.billNo || b.docNo || b.id || "PUR",
      supplierName: b.supplierName || b.partyName || "Supplier",
      supplierPhone: b.supplierPhone || "",
      billDate,
      msme45DueDate,
      ageDays,
      balanceDueInr,
      bucket,
      tone,
      label,
      sourceApp: b.sourceApp || "StockFlow-ERP"
    });
  }

  items.sort((a, b) => (b.ageDays - a.ageDays) || (b.balanceDueInr - a.balanceDueInr));
  return {
    totalPayableInr: Math.round(totalPayableInr * 100) / 100,
    openBillsCount: items.length,
    msmeCriticalCount,
    buckets: {
      current0To15Inr: Math.round(buckets.current0To15Inr * 100) / 100,
      due16To30Inr: Math.round(buckets.due16To30Inr * 100) / 100,
      overdue31To45Inr: Math.round(buckets.overdue31To45Inr * 100) / 100,
      msme45PlusInr: Math.round(buckets.msme45PlusInr * 100) / 100
    },
    items
  };
}

export function buildSupplierPaymentWhatsAppText({ companyName = "FlowVerse Business", bill = {} } = {}) {
  return [
    `Namaste ${bill.supplierName || "Supplier"},`,
    `Payment Status Update from *${companyName}* regarding Purchase Bill *${bill.billNo || ""}* (Date: ${bill.billDate || ""}):`,
    ``,
    `• *Pending Balance:* ₹${Number(bill.balanceDueInr || 0).toLocaleString("en-IN")}`,
    `• *Aging:* ${bill.ageDays || 0} day(s) (MSME 45-Day Ref: ${bill.msme45DueDate || ""})`,
    ``,
    `Please confirm your UPI / Bank details for quick settlement & GST reconciliation.`
  ].join("\n");
}

export function buildDailyOwnerDigestWhatsApp({
  companyName = "FlowVerse Business",
  dateIso = "",
  lang = "en",
  salesTotalInr = 0,
  cashInr = 0,
  upiInr = 0,
  creditInr = 0,
  overdueReceivablesInr = 0,
  overdueInvoicesCount = 0,
  lowStockCount = 0,
  outOfStockCount = 0,
  supplierPayableInr = 0,
  supplierDue45dCount = 0,
  activeBranchesCount = 1,
  activeApps = []
} = {}) {
  const cleanDate = isValidIsoDate(dateIso) ? dateIso : getTodayIstIso();
  const appsTxt = (Array.isArray(activeApps) && activeApps.length ? activeApps : ["FlowVerse-ERP"]).join(", ");
  if (lang === "hi" || lang === "hinglish") {
    return [
      `📊 *${companyName} — आज की 9 PM ओनर रिपोर्ट* (${cleanDate})`,
      ``,
      `• *आज की कुल बिक्री:* ₹${Math.round(Number(salesTotalInr || 0)).toLocaleString("en-IN")}`,
      `  └ कैश: ₹${Math.round(Number(cashInr || 0)).toLocaleString("en-IN")} · UPI: ₹${Math.round(Number(upiInr || 0)).toLocaleString("en-IN")} · उधार: ₹${Math.round(Number(creditInr || 0)).toLocaleString("en-IN")}`,
      `• *बाक़ी वसूली (Overdue):* ₹${Math.round(Number(overdueReceivablesInr || 0)).toLocaleString("en-IN")} (${overdueInvoicesCount} बिल)`,
      `• *लो-स्टॉक अलर्ट:* ${lowStockCount} आइटम (${outOfStockCount} स्टॉक ख़त्म)`,
      `• *सप्लायर पेमेंट बाक़ी:* ₹${Math.round(Number(supplierPayableInr || 0)).toLocaleString("en-IN")} (${supplierDue45dCount} MSME 45-दिन क्रिटिकल)`,
      `• *ब्रांच / एक्टिव ऐप्स:* ${activeBranchesCount} ब्रांच · ${appsTxt}`,
      ``,
      `FlowVerse-ERP डेली ओनर डाइजेस्ट · https://flowverse-erp.pages.dev`
    ].join("\n");
  }
  return [
    `📊 *${companyName} — Daily 9 PM Owner Digest* (${cleanDate})`,
    ``,
    `• *Today's Total Sales:* ₹${Math.round(Number(salesTotalInr || 0)).toLocaleString("en-IN")}`,
    `  └ Cash: ₹${Math.round(Number(cashInr || 0)).toLocaleString("en-IN")} · UPI: ₹${Math.round(Number(upiInr || 0)).toLocaleString("en-IN")} · Credit: ₹${Math.round(Number(creditInr || 0)).toLocaleString("en-IN")}`,
    `• *Overdue Receivables:* ₹${Math.round(Number(overdueReceivablesInr || 0)).toLocaleString("en-IN")} (${overdueInvoicesCount} bill(s))`,
    `• *Low-Stock SKUs:* ${lowStockCount} alert(s) (${outOfStockCount} out of stock)`,
    `• *Supplier Payables:* ₹${Math.round(Number(supplierPayableInr || 0)).toLocaleString("en-IN")} (${supplierDue45dCount} MSME 43B(h) 45d+ critical)`,
    `• *Branches / Suite:* ${activeBranchesCount} branch(es) · ${appsTxt}`,
    ``,
    `FlowVerse-ERP Smart Owner Digest · https://flowverse-erp.pages.dev`
  ].join("\n");
}

// ===== v66.0 PHASE 43: CREDIT-LIMIT HOLD ALERTS & OFFLINE CASHBOOK DAY-END SYNC =====
export const OFFLINE_CASHBOOK_KEY_PREFIX = "fv_offline_cashbook_v43_";

export function evaluateCreditLimitHolds({ parties = [], invoices = [], defaultLimitInr = 0 } = {}) {
  const safeDefaultLimit = Math.max(0, Number(defaultLimitInr || 0));
  const partyMap = new Map();

  for (const p of Array.isArray(parties) ? parties : []) {
    if (!p || typeof p !== "object") continue;
    const name = String(p.name || p.partyName || p.retailerName || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const limit = Math.max(0, Number(p.creditLimit ?? p.creditLimitInr ?? safeDefaultLimit));
    const openingBal = Math.max(0, Number(p.outstandingInr ?? p.balanceInr ?? p.closingBalance ?? 0));
    partyMap.set(key, {
      id: String(p.id || key),
      name,
      phone: String(p.phone || p.mobile || "").trim(),
      gstin: String(p.gstin || "").trim().toUpperCase(),
      creditLimitInr: limit,
      outstandingInr: openingBal,
      openBillCount: openingBal > 0 ? 1 : 0
    });
  }

  for (const inv of Array.isArray(invoices) ? invoices : []) {
    const st = String(inv.status || "UNPAID").toUpperCase();
    if (st === "PAID" || st === "CANCELLED" || st === "VOIDED") continue;
    const grand = Math.max(0, Number(inv.grandTotalInr ?? inv.grandTotal ?? inv.totalAmount ?? 0));
    const paid = Math.max(0, Number(inv.paidAmountInr ?? inv.paidAmount ?? 0));
    const due = Math.max(0, Math.round((grand - paid) * 100) / 100);
    if (due <= 0) continue;
    const name = String(inv.partyName || inv.retailerName || inv.customerName || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const cur = partyMap.get(key) || {
      id: String(inv.partyId || key),
      name,
      phone: String(inv.partyPhone || inv.customerPhone || "").trim(),
      gstin: String(inv.partyGstin || inv.customerGstin || "").trim().toUpperCase(),
      creditLimitInr: safeDefaultLimit,
      outstandingInr: 0,
      openBillCount: 0
    };
    cur.outstandingInr = Math.round((cur.outstandingInr + due) * 100) / 100;
    cur.openBillCount += 1;
    partyMap.set(key, cur);
  }

  const holds = [];
  const nearLimit = [];
  let totalExposureInr = 0;

  for (const p of partyMap.values()) {
    if (!(p.creditLimitInr > 0)) continue;
    totalExposureInr += p.outstandingInr;
    const utilPct = Math.round((p.outstandingInr / p.creditLimitInr) * 100);
    const overLimitInr = Math.max(0, Math.round((p.outstandingInr - p.creditLimitInr) * 100) / 100);
    if (p.outstandingInr >= p.creditLimitInr) {
      holds.push({ ...p, utilPct, overLimitInr, status: "HOLD", tone: "error", label: `CREDIT HOLD (${utilPct}%)` });
    } else if (utilPct >= 80) {
      nearLimit.push({ ...p, utilPct, overLimitInr: 0, status: "NEAR_LIMIT", tone: "warn", label: `Near Limit (${utilPct}%)` });
    }
  }

  holds.sort((a, b) => (b.overLimitInr - a.overLimitInr) || (b.utilPct - a.utilPct));
  nearLimit.sort((a, b) => b.utilPct - a.utilPct);

  return {
    monitoredCount: [...partyMap.values()].filter((p) => p.creditLimitInr > 0).length,
    holdCount: holds.length,
    nearLimitCount: nearLimit.length,
    totalExposureInr: Math.round(totalExposureInr * 100) / 100,
    alerts: [...holds, ...nearLimit]
  };
}

export function buildCreditHoldWhatsAppText({ companyName = "FlowVerse Business", party = {} } = {}) {
  const isHold = party.status === "HOLD";
  return [
    `Namaste ${party.name || "Valued Partner"},`,
    isHold
      ? `Automated *Credit Limit Hold Notice* from *${companyName}* — your account has reached *${party.utilPct || 100}%* of the approved credit limit.`
      : `Friendly *Credit Limit Alert* from *${companyName}* — your account is at *${party.utilPct || 80}%* of the approved credit limit.`,
    ``,
    `• *Approved Credit Limit:* ₹${Math.round(Number(party.creditLimitInr || 0)).toLocaleString("en-IN")}`,
    `• *Current Outstanding:* ₹${Math.round(Number(party.outstandingInr || 0)).toLocaleString("en-IN")}`,
    party.overLimitInr > 0 ? `• *Amount Over Limit:* *₹${Math.round(Number(party.overLimitInr)).toLocaleString("en-IN")}*` : "",
    ``,
    `Please clear the pending dues via UPI / NEFT so new dispatches & GST billing continue without hold.`
  ].filter(Boolean).join("\n");
}

export function computeOfflineCashbookDayEnd({
  dateIso = "",
  openingFloatInr = 0,
  cashSalesInr = 0,
  cashReceiptsInr = 0,
  cashExpensesInr = 0,
  upiBankInr = 0,
  physicalCountInr = 0,
  notes = ""
} = {}) {
  const cleanDate = isValidIsoDate(dateIso) ? dateIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const opening = Math.max(0, r2(openingFloatInr));
  const cSales = Math.max(0, r2(cashSalesInr));
  const cRec = Math.max(0, r2(cashReceiptsInr));
  const cExp = Math.max(0, r2(cashExpensesInr));
  const upi = Math.max(0, r2(upiBankInr));
  const counted = Math.max(0, r2(physicalCountInr));

  const expectedCashClosingInr = r2(opening + cSales + cRec - cExp);
  const varianceInr = r2(counted - expectedCashClosingInr);
  const totalDayCollectionInr = r2(cSales + cRec + upi);
  const varianceStatus =
    Math.abs(varianceInr) < 1
      ? "TALLIED"
      : varianceInr < 0
      ? "SHORT"
      : "EXCESS";

  return {
    id: `cb_${cleanDate.replace(/-/g, "")}`,
    dateIso: cleanDate,
    openingFloatInr: opening,
    cashSalesInr: cSales,
    cashReceiptsInr: cRec,
    cashExpensesInr: cExp,
    upiBankInr: upi,
    physicalCountInr: counted,
    expectedCashClosingInr,
    varianceInr,
    varianceStatus,
    totalDayCollectionInr,
    notes: String(notes || "").trim(),
    syncStatus: "LOCAL_PENDING",
    savedAtIso: new Date().toISOString()
  };
}

export function buildCashbookDayEndWhatsApp({ companyName = "FlowVerse Business", summary = {} } = {}) {
  const vTag =
    summary.varianceStatus === "TALLIED"
      ? "✅ TALLIED (₹0 Variance)"
      : summary.varianceStatus === "SHORT"
      ? `⚠️ SHORT by ₹${Math.abs(Number(summary.varianceInr || 0)).toLocaleString("en-IN")}`
      : `ℹ️ EXCESS by ₹${Math.abs(Number(summary.varianceInr || 0)).toLocaleString("en-IN")}`;
  return [
    `💵 *${companyName} — Day-End Cashbook Closing* (${summary.dateIso || getTodayIstIso()})`,
    ``,
    `• *Opening Galla Float:* ₹${Number(summary.openingFloatInr || 0).toLocaleString("en-IN")}`,
    `• *Cash Sales + Receipts:* ₹${Number((summary.cashSalesInr || 0) + (summary.cashReceiptsInr || 0)).toLocaleString("en-IN")}`,
    `• *Cash Expenses Paid:* ₹${Number(summary.cashExpensesInr || 0).toLocaleString("en-IN")}`,
    `• *Expected Cash Closing:* ₹${Number(summary.expectedCashClosingInr || 0).toLocaleString("en-IN")}`,
    `• *Physical Cash Counted:* ₹${Number(summary.physicalCountInr || 0).toLocaleString("en-IN")} (${vTag})`,
    `• *UPI / Bank Collections:* ₹${Number(summary.upiBankInr || 0).toLocaleString("en-IN")}`,
    `• *Total Day Collection:* *₹${Number(summary.totalDayCollectionInr || 0).toLocaleString("en-IN")}*`,
    summary.notes ? `• *Notes:* ${summary.notes}` : "",
    ``,
    `Closed via FlowVerse-ERP Offline Cashbook · https://flowverse-erp.pages.dev`
  ].filter(Boolean).join("\n");
}

// ===== v66.0 PHASE 44: MULTI-CURRENCY EXPORT INVOICING, STAFF SHIFT/ATTENDANCE WA SLIP & GSTR-2B RECON =====
export const EXPORT_INVOICES_KEY_PREFIX = "fv_export_invoices_v44_";

export const EXPORT_CURRENCIES = {
  USD: { code: "USD", symbol: "$", name: "US Dollar", defaultRateInr: 85.5 },
  EUR: { code: "EUR", symbol: "€", name: "Euro", defaultRateInr: 92.0 },
  GBP: { code: "GBP", symbol: "£", name: "British Pound", defaultRateInr: 108.5 },
  AED: { code: "AED", symbol: "AED ", name: "UAE Dirham", defaultRateInr: 23.3 },
  SGD: { code: "SGD", symbol: "S$", name: "Singapore Dollar", defaultRateInr: 63.8 },
  AUD: { code: "AUD", symbol: "A$", name: "Australian Dollar", defaultRateInr: 55.2 },
  CAD: { code: "CAD", symbol: "C$", name: "Canadian Dollar", defaultRateInr: 61.5 },
  JPY: { code: "JPY", symbol: "¥", name: "Japanese Yen", defaultRateInr: 0.56 }
};

export const EXPORT_SUPPLY_TYPES = {
  LUT_ZERO_RATED: {
    id: "LUT_ZERO_RATED",
    label: "Export Under LUT / Bond (0% IGST — Zero Rated)",
    igstApplicable: false,
    declaration: "SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING (LUT) WITHOUT PAYMENT OF INTEGRATED TAX (Sec 16(3) IGST Act)."
  },
  IGST_WITH_PAYMENT: {
    id: "IGST_WITH_PAYMENT",
    label: "Export With Payment of IGST (Refund Eligible)",
    igstApplicable: true,
    declaration: "SUPPLY MEANT FOR EXPORT ON PAYMENT OF INTEGRATED TAX (IGST Refund under Rule 96 CGST Rules)."
  },
  SEZ_LUT: {
    id: "SEZ_LUT",
    label: "Supply to SEZ Unit / Developer Under LUT (0% IGST)",
    igstApplicable: false,
    declaration: "SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS UNDER BOND OR LUT WITHOUT PAYMENT OF INTEGRATED TAX."
  }
};

export function computeExportInvoicePayload({
  invoiceNo = "",
  invoiceDate = "",
  currencyCode = "USD",
  exchangeRateInr = 0,
  supplyType = "LUT_ZERO_RATED",
  lutArn = "",
  iecCode = "",
  portCode = "",
  incoterm = "FOB",
  sellerName = "FlowVerse Business",
  sellerGstin = "",
  sellerCity = "",
  buyerName = "Overseas Client",
  buyerCountry = "United States",
  buyerAddress = "",
  itemDesc = "Export Goods / Services",
  hsnSacCode = "998314",
  qty = 1,
  unitPriceFx = 0,
  igstRate = 18,
  swiftBankDetails = ""
} = {}) {
  const cur = EXPORT_CURRENCIES[String(currencyCode || "USD").toUpperCase()] || EXPORT_CURRENCIES.USD;
  const sup = EXPORT_SUPPLY_TYPES[String(supplyType || "LUT_ZERO_RATED").toUpperCase()] || EXPORT_SUPPLY_TYPES.LUT_ZERO_RATED;
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cleanDate = isValidIsoDate(invoiceDate) ? invoiceDate : getTodayIstIso();
  const rateInr = Number(exchangeRateInr) > 0 ? r2(exchangeRateInr) : cur.defaultRateInr;
  const safeQty = Math.max(0.01, r2(qty || 1));
  const safeUnitFx = Math.max(0, r2(unitPriceFx || 0));
  const subtotalFx = r2(safeQty * safeUnitFx);
  const effectiveIgstRate = sup.igstApplicable ? Math.min(28, Math.max(0, Number(igstRate ?? 18))) : 0;
  const igstFx = sup.igstApplicable ? r2((subtotalFx * effectiveIgstRate) / 100) : 0;
  const totalFx = r2(subtotalFx + igstFx);

  const taxableInr = r2(subtotalFx * rateInr);
  const igstInr = sup.igstApplicable ? r2((taxableInr * effectiveIgstRate) / 100) : 0;
  const totalInr = r2(taxableInr + igstInr);

  return {
    invoiceNo: String(invoiceNo || `EXP-${cleanDate.replace(/-/g, "").slice(2)}-001`).trim(),
    invoiceDate: cleanDate,
    currency: cur,
    currencyCode: cur.code,
    exchangeRateInr: rateInr,
    supplyType: sup.id,
    supplyMeta: sup,
    lutArn: String(lutArn || "").trim().toUpperCase(),
    iecCode: String(iecCode || "").trim().toUpperCase(),
    portCode: String(portCode || "").trim().toUpperCase(),
    incoterm: String(incoterm || "FOB").trim().toUpperCase(),
    sellerName: String(sellerName || "FlowVerse Business").trim(),
    sellerGstin: String(sellerGstin || "").trim().toUpperCase(),
    sellerCity: String(sellerCity || "").trim(),
    buyerName: String(buyerName || "Overseas Client").trim(),
    buyerCountry: String(buyerCountry || "United States").trim(),
    buyerAddress: String(buyerAddress || "").trim(),
    itemDesc: String(itemDesc || "Export Goods / Services").trim(),
    hsnSacCode: String(hsnSacCode || "998314").trim(),
    qty: safeQty,
    unitPriceFx: safeUnitFx,
    subtotalFx,
    igstRate: effectiveIgstRate,
    igstFx,
    totalFx,
    taxableInr,
    igstInr,
    totalInr,
    swiftBankDetails: String(swiftBankDetails || "").trim()
  };
}

export function buildExportInvoicePrintableHtml(inv = {}) {
  const sym = inv.currency?.symbol || "$";
  const fx = (v) => `${escapeHtml(sym)}${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Export Invoice ${escapeHtml(inv.invoiceNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:16px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.5;background:#f8fafc}
table{width:100%;border-collapse:collapse;margin:14px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}
.num{text-align:right;white-space:nowrap}.tot{background:#eff6ff;font-weight:800}.decl{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px 12px;font-size:12px;margin-top:12px}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(40, "light")}<div><h2 style="margin:0;">EXPORT TAX INVOICE (${escapeHtml(inv.currencyCode || "USD")})</h2><div style="font-size:12px;color:#475569;">${escapeHtml(inv.supplyMeta?.label || "Export Under LUT")}</div></div></div>
  <div style="text-align:right;font-size:12px;">Invoice No: <strong>${escapeHtml(inv.invoiceNo || "")}</strong><br>Date: <strong>${escapeHtml(inv.invoiceDate || "")}</strong><br>Incoterm: <strong>${escapeHtml(inv.incoterm || "FOB")}</strong> · Rate: <b>1 ${escapeHtml(inv.currencyCode || "USD")} = ₹${escapeHtml(String(inv.exchangeRateInr || 85.5))}</b></div>
</div>
<div class="grid">
  <div class="box"><strong>Exporter (Seller):</strong><br><b>${escapeHtml(inv.sellerName || "")}</b><br>GSTIN: ${escapeHtml(inv.sellerGstin || "Pending")}${inv.iecCode ? ` · IEC: <b>${escapeHtml(inv.iecCode)}</b>` : ""}<br>${inv.lutArn ? `LUT ARN: <b>${escapeHtml(inv.lutArn)}</b><br>` : ""}${inv.portCode ? `Port Code: ${escapeHtml(inv.portCode)} · ` : ""}${escapeHtml(inv.sellerCity || "India")}</div>
  <div class="box"><strong>Consignee / Overseas Buyer:</strong><br><b>${escapeHtml(inv.buyerName || "")}</b><br>Country: <b>${escapeHtml(inv.buyerCountry || "")}</b><br>${escapeHtml(inv.buyerAddress || "Place of Supply: Outside India (Code 96)")}</div>
</div>
<table>
  <thead><tr><th>Description of Goods / Services</th><th>HSN/SAC</th><th class="num">Qty</th><th class="num">Unit (${escapeHtml(inv.currencyCode || "USD")})</th><th class="num">Amount (${escapeHtml(inv.currencyCode || "USD")})</th><th class="num">INR Equiv. (₹)</th></tr></thead>
  <tbody>
    <tr><td>${escapeHtml(inv.itemDesc || "")}</td><td>${escapeHtml(inv.hsnSacCode || "998314")}</td><td class="num">${escapeHtml(String(inv.qty || 1))}</td><td class="num">${fx(inv.unitPriceFx)}</td><td class="num">${fx(inv.subtotalFx)}</td><td class="num">${inr(inv.taxableInr)}</td></tr>
    <tr><td colspan="4"><strong>IGST @ ${Number(inv.igstRate || 0)}%</strong> ${inv.igstRate === 0 ? "(Zero-Rated under LUT)" : "(Export With IGST Payment)"}</td><td class="num">${fx(inv.igstFx)}</td><td class="num">${inr(inv.igstInr)}</td></tr>
    <tr class="tot"><td colspan="4">TOTAL EXPORT INVOICE VALUE</td><td class="num">${fx(inv.totalFx)}</td><td class="num">${inr(inv.totalInr)}</td></tr>
  </tbody>
</table>
<div class="decl"><strong>Statutory Export Declaration:</strong> ${escapeHtml(inv.supplyMeta?.declaration || "")}${inv.lutArn ? `<br><strong>LUT ARN Reference:</strong> ${escapeHtml(inv.lutArn)}` : ""}</div>
${inv.swiftBankDetails ? `<div class="box" style="margin-top:10px;"><strong>Foreign Remittance / SWIFT Bank Details:</strong><br>${escapeHtml(inv.swiftBankDetails)}</div>` : ""}
<div style="display:flex;justify-content:space-between;margin-top:34px;font-size:12px;"><div>Buyer Confirmation</div><div>Authorised Signatory (${escapeHtml(inv.sellerName || "")})</div></div>
</body></html>`;
}

export function buildExportInvoiceWhatsAppText(inv = {}) {
  const sym = inv.currency?.symbol || "$";
  return [
    `Hello ${inv.buyerName || "Partner"},`,
    `Here is your *Export Invoice ${inv.invoiceNo || ""}* from *${inv.sellerName || "FlowVerse Business"}* (${inv.invoiceDate || ""}):`,
    ``,
    `• *Item / Service:* ${inv.itemDesc || ""} (HSN/SAC ${inv.hsnSacCode || "998314"})`,
    `• *Total Amount:* *${sym}${Number(inv.totalFx || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${inv.currencyCode || "USD"}* (≈ ₹${Number(inv.totalInr || 0).toLocaleString("en-IN")} @ ${inv.exchangeRateInr})`,
    `• *Terms:* ${inv.incoterm || "FOB"} · ${inv.igstRate === 0 ? `Zero-Rated under LUT${inv.lutArn ? ` (${inv.lutArn})` : ""}` : `IGST ${inv.igstRate}%`}`,
    inv.iecCode ? `• *Exporter IEC:* ${inv.iecCode}` : "",
    ``,
    `Issued via FlowVerse-ERP Export Billing · https://flowverse-erp.pages.dev`
  ].filter(Boolean).join("\n");
}

// ---- Phase 44B: 1-Tap Staff Shift & Attendance WhatsApp Slip ----
export function aggregateStaffAttendanceForMonth(attendanceRecords = [], employees = [], monthStr = "") {
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : getTodayIstIso().slice(0, 7);
  const empById = new Map();
  for (const e of Array.isArray(employees) ? employees : []) {
    if (!e) continue;
    const id = String(e.id || e.empCode || e.name || "");
    if (!id) continue;
    empById.set(id, {
      employeeId: id,
      employeeName: String(e.name || e.fullName || id).trim(),
      empCode: String(e.empCode || e.code || id.slice(0, 8)).trim(),
      phone: String(e.phone || e.mobile || "").trim(),
      shiftLabel: String(e.shiftName || e.shift || "General (09:30–18:30)").trim(),
      presentDays: 0,
      halfDays: 0,
      leaveDays: 0,
      absentDays: 0,
      lateMinTotal: 0,
      overtimeMinTotal: 0,
      workedHoursTotal: 0,
      recordsCount: 0
    });
  }

  for (const a of Array.isArray(attendanceRecords) ? attendanceRecords : []) {
    const dStr = String(a?.dateStr || a?.date || "").slice(0, 10);
    if (dStr && !dStr.startsWith(cleanMonth)) continue;
    const eid = String(a.employeeId || a.empCode || a.employeeName || "staff");
    const row = empById.get(eid) || {
      employeeId: eid,
      employeeName: String(a.employeeName || eid).trim(),
      empCode: String(a.empCode || eid.slice(0, 8)).trim(),
      phone: String(a.phone || "").trim(),
      shiftLabel: String(a.shiftName || "General (09:30–18:30)").trim(),
      presentDays: 0,
      halfDays: 0,
      leaveDays: 0,
      absentDays: 0,
      lateMinTotal: 0,
      overtimeMinTotal: 0,
      workedHoursTotal: 0,
      recordsCount: 0
    };
    const st = String(a.status || "PRESENT").toUpperCase();
    if (st === "PRESENT" || st === "ON_DUTY" || st === "WFH") row.presentDays += 1;
    else if (st === "HALF_DAY") row.halfDays += 1;
    else if (st === "LEAVE" || st === "PAID_LEAVE") row.leaveDays += 1;
    else if (st === "ABSENT") row.absentDays += 1;
    row.lateMinTotal += Math.max(0, Number(a.lateMin || 0));
    row.overtimeMinTotal += Math.max(0, Number(a.overtimeMin || 0));
    row.workedHoursTotal = Math.round((row.workedHoursTotal + Math.max(0, Number(a.workedHours || 0))) * 100) / 100;
    row.recordsCount += 1;
    empById.set(eid, row);
  }

  return [...empById.values()].sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

export function buildStaffAttendanceWhatsAppSlip({
  companyName = "FlowVerse Business",
  monthStr = "",
  employeeName = "Staff Member",
  empCode = "",
  shiftLabel = "General (09:30–18:30)",
  presentDays = 0,
  halfDays = 0,
  leaveDays = 0,
  absentDays = 0,
  lateMinTotal = 0,
  overtimeMinTotal = 0,
  workedHoursTotal = 0,
  lang = "en"
} = {}) {
  const cleanMonth = String(monthStr || getTodayIstIso().slice(0, 7));
  const payableDays = Math.round((Number(presentDays || 0) + Number(halfDays || 0) * 0.5 + Number(leaveDays || 0)) * 10) / 10;
  if (lang === "hi" || lang === "hinglish") {
    return [
      `🕒 *${companyName} — हाज़िरी & शिफ़्ट स्लिप (${cleanMonth})*`,
      ``,
      `• *स्टाफ़:* ${employeeName}${empCode ? ` (${empCode})` : ""}`,
      `• *शिफ़्ट:* ${shiftLabel}`,
      `• *उपस्थित (Present):* ${presentDays} दिन · *हाफ़-डे:* ${halfDays} · *छुट्टी:* ${leaveDays} · *अनुपस्थित:* ${absentDays}`,
      `• *कुल पेयबल दिन:* *${payableDays} दिन*`,
      `• *कुल काम के घंटे:* ${Number(workedHoursTotal || 0).toFixed(1)} hrs · *ओवरटाइम:* ${overtimeMinTotal} min · *लेट:* ${lateMinTotal} min`,
      ``,
      `कोई सुधार हो तो HR को सूचित करें · HRMSFlow (FlowVerse-ERP)`
    ].join("\n");
  }
  return [
    `🕒 *${companyName} — Shift & Attendance Slip (${cleanMonth})*`,
    ``,
    `• *Employee:* ${employeeName}${empCode ? ` (${empCode})` : ""}`,
    `• *Assigned Shift:* ${shiftLabel}`,
    `• *Present:* ${presentDays}d · *Half-Day:* ${halfDays}d · *Leave:* ${leaveDays}d · *Absent:* ${absentDays}d`,
    `• *Estimated Payable Days:* *${payableDays} day(s)*`,
    `• *Worked Hours:* ${Number(workedHoursTotal || 0).toFixed(1)} hrs · *Overtime:* ${overtimeMinTotal} min · *Late:* ${lateMinTotal} min`,
    ``,
    `Please confirm or flag corrections to HR · HRMSFlow (FlowVerse-ERP)`
  ].join("\n");
}

// ---- Phase 44C: Automated GSTR-2B Purchase Reconciliation Engine ----
function canonicalInvKey(gstin, invNo) {
  const g = String(gstin || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const n = String(invNo || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => tok.replace(/^([A-Z]*)0+(?=\d)/, "$1"))
    .join("");
  return `${g}::${n}`;
}

function splitCsvLineSimple(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i += 1; }
      else inQ = !inQ;
    } else if (ch === "," && !inQ) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseGstr2bPortalCsvOrJson(rawText = "") {
  const txt = String(rawText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];

  // 1. Official GSTN GSTR-2B JSON format (`data.docdata.b2b` or array of entries)
  if (txt.startsWith("{") || txt.startsWith("[")) {
    try {
      const parsed = JSON.parse(txt);
      const b2bList = parsed?.data?.docdata?.b2b || parsed?.docdata?.b2b || (Array.isArray(parsed) ? parsed : []);
      const out = [];
      for (const sup of Array.isArray(b2bList) ? b2bList : []) {
        if (Array.isArray(sup?.inv)) {
          for (const inv of sup.inv) {
            const igst = Number(inv.igst ?? inv.iamt ?? 0);
            const cgst = Number(inv.cgst ?? inv.camt ?? 0);
            const sgst = Number(inv.sgst ?? inv.samt ?? 0);
            const taxable = Number(inv.txval ?? inv.taxableInr ?? 0);
            out.push({
              supplierGstin: String(sup.ctin || "").trim().toUpperCase(),
              supplierName: String(sup.trdnm || sup.supplierName || sup.ctin || "Supplier").trim(),
              invoiceNo: String(inv.inum || inv.invoiceNo || "").trim(),
              invoiceDate: String(inv.dt || inv.invoiceDate || "").trim(),
              taxableInr: Math.round(taxable * 100) / 100,
              igstInr: Math.round(igst * 100) / 100,
              cgstInr: Math.round(cgst * 100) / 100,
              sgstInr: Math.round(sgst * 100) / 100,
              totalTaxInr: Math.round((igst + cgst + sgst) * 100) / 100
            });
          }
        } else if (sup && (sup.supplierGstin || sup.gstin || sup.ctin)) {
          const igst = Number(sup.igstInr ?? sup.igst ?? 0);
          const cgst = Number(sup.cgstInr ?? sup.cgst ?? 0);
          const sgst = Number(sup.sgstInr ?? sup.sgst ?? 0);
          out.push({
            supplierGstin: String(sup.supplierGstin || sup.gstin || sup.ctin || "").trim().toUpperCase(),
            supplierName: String(sup.supplierName || sup.trdnm || "Supplier").trim(),
            invoiceNo: String(sup.invoiceNo || sup.billNo || sup.inum || "").trim(),
            invoiceDate: String(sup.invoiceDate || sup.dt || "").trim(),
            taxableInr: Math.round(Number(sup.taxableInr ?? sup.txval ?? 0) * 100) / 100,
            igstInr: Math.round(igst * 100) / 100,
            cgstInr: Math.round(cgst * 100) / 100,
            sgstInr: Math.round(sgst * 100) / 100,
            totalTaxInr: Math.round(Number(sup.totalTaxInr ?? (igst + cgst + sgst)) * 100) / 100
          });
        }
      }
      return out.filter((x) => x.supplierGstin && x.invoiceNo);
    } catch {
      return [];
    }
  }

  // 2. Standard CSV format (`GSTIN, Supplier Name, Invoice No, Date, Taxable, IGST, CGST, SGST`)
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const hdrs = splitCsvLineSimple(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const colIdx = (cands, fallback) => {
    const found = hdrs.findIndex((h) => cands.some((c) => h.includes(c)));
    return found >= 0 ? found : fallback;
  };
  const iGstin = colIdx(["gstin", "ctin"], 0);
  const iName = colIdx(["supplier", "trdnm", "party", "name"], 1);
  const iInv = colIdx(["invoiceno", "invoicenum", "inum", "billno", "docno"], 2);
  const iDate = colIdx(["date", "dt"], 3);
  const iTaxable = colIdx(["taxable", "txval"], 4);
  const iIgst = colIdx(["igst", "integrated"], 5);
  const iCgst = colIdx(["cgst", "central"], 6);
  const iSgst = colIdx(["sgst", "state"], 7);

  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const c = splitCsvLineSimple(lines[i]);
    const g = String(c[iGstin] || "").trim().toUpperCase();
    const invNo = String(c[iInv] || "").trim();
    if (!g || !invNo) continue;
    const num = (v) => { const n = Number(String(v || "0").replace(/[₹,\s]/g, "")); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
    const igst = num(c[iIgst]);
    const cgst = num(c[iCgst]);
    const sgst = num(c[iSgst]);
    out.push({
      supplierGstin: g,
      supplierName: String(c[iName] || g).trim(),
      invoiceNo: invNo,
      invoiceDate: String(c[iDate] || "").trim(),
      taxableInr: num(c[iTaxable]),
      igstInr: igst,
      cgstInr: cgst,
      sgstInr: sgst,
      totalTaxInr: Math.round((igst + cgst + sgst) * 100) / 100
    });
  }
  return out;
}

export function reconcileGstr2bPurchases({ booksPurchases = [], gstr2bEntries = [], toleranceInr = 2 } = {}) {
  const tol = Math.max(0, Number(toleranceInr ?? 2));
  const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;
  const booksMap = new Map();
  const duplicatesInBooks = [];

  for (const b of Array.isArray(booksPurchases) ? booksPurchases : []) {
    const gstin = String(b.supplierGstin || b.partyGstin || b.gstin || "").trim().toUpperCase();
    const invNo = String(b.invoiceNo || b.billNo || b.docNo || "").trim();
    if (!gstin || !invNo) continue;
    const key = canonicalInvKey(gstin, invNo);
    const tax = r2(b.totalTaxInr ?? b.totalGstInr ?? (Number(b.igstInr || 0) + Number(b.cgstInr || 0) + Number(b.sgstInr || 0)));
    const entry = {
      supplierGstin: gstin,
      supplierName: String(b.supplierName || b.partyName || gstin).trim(),
      supplierPhone: String(b.supplierPhone || b.partyPhone || "").trim(),
      invoiceNo: invNo,
      invoiceDate: String(b.invoiceDate || b.billDate || b.dateStr || "").slice(0, 10),
      taxableInr: r2(b.taxableInr ?? b.subtotal ?? 0),
      totalTaxInr: tax
    };
    if (booksMap.has(key)) {
      duplicatesInBooks.push({ ...entry, status: "DUPLICATE_IN_BOOKS", imsAction: "REMOVE_DUPLICATE_IN_BOOKS", taxDiffInr: entry.totalTaxInr });
    } else {
      booksMap.set(key, entry);
    }
  }

  const portalMap = new Map();
  for (const p of Array.isArray(gstr2bEntries) ? gstr2bEntries : []) {
    const gstin = String(p.supplierGstin || p.ctin || "").trim().toUpperCase();
    const invNo = String(p.invoiceNo || p.inum || "").trim();
    if (!gstin || !invNo) continue;
    const key = canonicalInvKey(gstin, invNo);
    const tax = r2(p.totalTaxInr ?? (Number(p.igstInr || 0) + Number(p.cgstInr || 0) + Number(p.sgstInr || 0)));
    portalMap.set(key, {
      supplierGstin: gstin,
      supplierName: String(p.supplierName || p.trdnm || gstin).trim(),
      invoiceNo: invNo,
      invoiceDate: String(p.invoiceDate || p.dt || "").trim(),
      taxableInr: r2(p.taxableInr ?? 0),
      totalTaxInr: tax
    });
  }

  const exactMatches = [];
  const valueMismatches = [];
  const missingIn2b = [];
  const missingInBooks = [];

  for (const [key, b] of booksMap.entries()) {
    const p = portalMap.get(key);
    if (!p) {
      missingIn2b.push({
        ...b,
        portalTaxableInr: 0,
        portalTaxInr: 0,
        taxDiffInr: r2(b.totalTaxInr),
        status: "MISSING_IN_2B",
        imsAction: "FOLLOW_UP_SUPPLIER_GSTR1"
      });
      continue;
    }
    const taxDiff = r2(b.totalTaxInr - p.totalTaxInr);
    const valDiff = r2(b.taxableInr - p.taxableInr);
    if (Math.abs(taxDiff) <= tol && Math.abs(valDiff) <= tol) {
      exactMatches.push({
        ...b,
        portalTaxableInr: p.taxableInr,
        portalTaxInr: p.totalTaxInr,
        taxDiffInr: taxDiff,
        status: "EXACT_MATCH",
        imsAction: "ACCEPT_IN_IMS"
      });
    } else {
      valueMismatches.push({
        ...b,
        portalTaxableInr: p.taxableInr,
        portalTaxInr: p.totalTaxInr,
        taxDiffInr: taxDiff,
        status: "VALUE_MISMATCH",
        imsAction: "KEEP_PENDING_IN_IMS"
      });
    }
  }

  for (const [key, p] of portalMap.entries()) {
    if (booksMap.has(key)) continue;
    missingInBooks.push({
      supplierGstin: p.supplierGstin,
      supplierName: p.supplierName,
      supplierPhone: "",
      invoiceNo: p.invoiceNo,
      invoiceDate: p.invoiceDate,
      taxableInr: 0,
      totalTaxInr: 0,
      portalTaxableInr: p.taxableInr,
      portalTaxInr: p.totalTaxInr,
      taxDiffInr: r2(-p.totalTaxInr),
      status: "MISSING_IN_BOOKS",
      imsAction: "VERIFY_AND_RECORD_PURCHASE"
    });
  }

  const eligibleItcInr = r2(exactMatches.reduce((s, x) => s + x.portalTaxInr, 0));
  const atRiskItcInr = r2(
    missingIn2b.reduce((s, x) => s + x.totalTaxInr, 0) +
    valueMismatches.reduce((s, x) => s + Math.abs(x.taxDiffInr), 0)
  );
  const allRows = [...missingIn2b, ...valueMismatches, ...duplicatesInBooks, ...missingInBooks, ...exactMatches];

  return {
    booksCount: booksMap.size,
    portalCount: portalMap.size,
    exactCount: exactMatches.length,
    mismatchCount: valueMismatches.length,
    missingIn2bCount: missingIn2b.length,
    missingInBooksCount: missingInBooks.length,
    duplicateCount: duplicatesInBooks.length,
    eligibleItcInr,
    atRiskItcInr,
    rows: allRows
  };
}

export function buildGstr2bMismatchWhatsAppText({ companyName = "FlowVerse Business", monthStr = "", entry = {} } = {}) {
  const isMissing = entry.status === "MISSING_IN_2B";
  return [
    `Namaste ${entry.supplierName || "Supplier"},`,
    isMissing
      ? `Urgent *GSTR-2B ITC Follow-Up* from *${companyName}* (${monthStr || "Current Month"}) — Invoice *${entry.invoiceNo || ""}* is NOT appearing in our GSTR-2B yet.`
      : `*GSTR-2B Tax Mismatch Notice* from *${companyName}* (${monthStr || "Current Month"}) — Invoice *${entry.invoiceNo || ""}* has a GST mismatch between our bill and GSTR-2B.`,
    ``,
    `• *Supplier GSTIN:* ${entry.supplierGstin || ""}`,
    `• *Books GST:* ₹${Number(entry.totalTaxInr || 0).toLocaleString("en-IN")} · *GSTR-2B GST:* ₹${Number(entry.portalTaxInr || 0).toLocaleString("en-IN")}`,
    `• *ITC Difference:* *₹${Math.abs(Number(entry.taxDiffInr || 0)).toLocaleString("en-IN")}*`,
    ``,
    `Please file/amend your GSTR-1 so our GSTR-2B ITC is unlocked smoothly.`
  ].join("\n");
}

export function buildGstr2bReconCsv(recon = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Status", "IMS Action", "Supplier GSTIN", "Supplier Name", "Invoice No", "Invoice Date", "Books Taxable", "Books GST", "GSTR-2B Taxable", "GSTR-2B GST", "GST Diff"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(recon.rows) ? recon.rows : []) {
    lines.push([
      r.status, r.imsAction, r.supplierGstin, r.supplierName, r.invoiceNo, r.invoiceDate || "",
      Number(r.taxableInr || 0).toFixed(2), Number(r.totalTaxInr || 0).toFixed(2),
      Number(r.portalTaxableInr || 0).toFixed(2), Number(r.portalTaxInr || 0).toFixed(2),
      Number(r.taxDiffInr || 0).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 PHASE 45: 1-TAP UPI BANK CSV RECONCILIATION, CUSTOMER LOYALTY WALLET & WHATSAPP BROADCAST =====
export const LOYALTY_WALLET_KEY_PREFIX = "fv_loyalty_wallet_v45_";
export const WA_BROADCAST_LOG_KEY_PREFIX = "fv_wa_broadcast_log_v45_";

// ---- Phase 45A: 1-Tap UPI Payment Reconciliation (Bank CSV Auto-Match) ----
export function extractUpiUtrFromNarration(narration = "") {
  const txt = String(narration || "").trim().toUpperCase();
  if (!txt) return "";
  // Priority 1: Explicit UPI/IMPS/RRN/UTR labelled 12-digit reference
  const labelled = txt.match(/(?:UPI|RRN|UTR|IMPS|REF|CR|DR)[\/\-\s:_]*([0-9]{12})(?![0-9])/);
  if (labelled) return labelled[1];
  // Priority 2: Slash-delimited 12-digit token (HDFC/ICICI/SBI/Axis bank CSV format)
  const slashTok = txt.match(/(?:^|[\/\-:\s])([0-9]{12})(?=[\/\-:\s]|$)/);
  if (slashTok) return slashTok[1];
  return "";
}

function normalizeBankDateToIso(rawDate = "") {
  const s = String(rawDate || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yy}-${mm}-${dd}`;
  }
  const monMap = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
  const dMonY = s.match(/^(\d{1,2})[\-\s]([A-Za-z]{3})[\-\s](\d{2,4})$/);
  if (dMonY) {
    const dd = dMonY[1].padStart(2, "0");
    const mm = monMap[dMonY[2].toLowerCase()] || "01";
    const yy = dMonY[3].length === 2 ? `20${dMonY[3]}` : dMonY[3];
    return `${yy}-${mm}-${dd}`;
  }
  return "";
}

export function parseBankStatementCsv(csvText = "") {
  const txt = String(csvText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  // Find header row (banks sometimes prepend 1-3 metadata rows before Date/Narration header)
  let hdrRowIdx = 0;
  for (let i = 0; i < Math.min(6, lines.length); i++) {
    const low = lines[i].toLowerCase();
    if (low.includes("date") && (low.includes("credit") || low.includes("deposit") || low.includes("amount") || low.includes("narration") || low.includes("description"))) {
      hdrRowIdx = i;
      break;
    }
  }
  const hdrs = splitCsvLineSimple(lines[hdrRowIdx]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const colIdx = (cands, fallback) => {
    const idx = hdrs.findIndex((h) => cands.some((c) => h.includes(c)));
    return idx >= 0 ? idx : fallback;
  };

  const iDate = colIdx(["txndate", "valuedate", "date"], 0);
  const iNarr = colIdx(["narration", "description", "particulars", "remarks", "details"], 1);
  const iRef = colIdx(["utr", "chqref", "refno", "reference", "rrn"], -1);
  const iCredit = colIdx(["credit", "deposit", "cramt", "amount"], 3);
  const iDebit = colIdx(["debit", "withdrawal", "dramt"], -1);
  const iType = colIdx(["drcr", "type", "txntype"], -1);

  const num = (v) => {
    const n = Number(String(v || "0").replace(/[₹,\s]/g, ""));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };

  const credits = [];
  for (let r = hdrRowIdx + 1; r < lines.length; r++) {
    const cols = splitCsvLineSimple(lines[r]);
    if (cols.length < 2) continue;
    const dateIso = normalizeBankDateToIso(cols[iDate] || "");
    const narration = String(cols[iNarr] || "").trim();
    const rawRef = iRef >= 0 ? String(cols[iRef] || "").trim() : "";
    const creditAmt = num(cols[iCredit]);
    const debitAmt = iDebit >= 0 ? num(cols[iDebit]) : 0;
    const typeFlag = iType >= 0 ? String(cols[iType] || "").trim().toUpperCase() : "";

    if (typeFlag === "DR" || typeFlag === "DEBIT") continue;
    if (!(creditAmt > 0) || (iDebit === iCredit && debitAmt > 0 && typeFlag === "DR")) continue;

    const utr = extractUpiUtrFromNarration(rawRef) || extractUpiUtrFromNarration(narration) || rawRef.replace(/[^A-Z0-9]/gi, "").slice(0, 18).toUpperCase();
    const isUpi = /UPI|GPAY|PHONEPE|PAYTM|BHIM|BHARATPE|OKAXIS|OKICICI|OKHDFCBANK|YBL|IBL/i.test(narration + " " + rawRef) || /^\d{12}$/.test(utr);

    credits.push({
      id: `bk_${r}`,
      dateIso: dateIso || getTodayIstIso(),
      narration,
      utr,
      amountInr: creditAmt,
      isUpi
    });
  }
  return credits;
}

export function reconcileUpiBankCredits({
  bankCredits = [],
  ledgerPayments = [],
  toleranceInr = 1,
  maxDayGap = 5
} = {}) {
  const tol = Math.max(0, Number(toleranceInr ?? 1));
  const dayWindow = Math.max(0, Number(maxDayGap ?? 5));
  const r2 = (v) => Math.round(Number(v || 0) * 100) / 100;

  const ledgerList = (Array.isArray(ledgerPayments) ? ledgerPayments : [])
    .map((p, idx) => ({
      id: String(p.id || `led_${idx}`),
      invoiceNo: String(p.invoiceNo || p.billNo || p.docNo || p.id || `INV-${idx + 1}`).trim(),
      customerName: String(p.customerName || p.partyName || "Customer").trim(),
      customerPhone: String(p.customerPhone || p.partyPhone || "").trim(),
      dateIso: normalizeBankDateToIso(p.dateIso || p.dateStr || p.invoiceDate || "") || getTodayIstIso(),
      utr: extractUpiUtrFromNarration(p.utr || p.paymentRef || "") || String(p.utr || p.paymentRef || "").trim().toUpperCase(),
      amountInr: r2(p.amountInr ?? p.grandTotalInr ?? 0),
      sourceApp: String(p.sourceApp || "FlowVerse-ERP").trim(),
      matched: false
    }))
    .filter((p) => p.amountInr > 0);

  const bankList = (Array.isArray(bankCredits) ? bankCredits : [])
    .map((b, idx) => ({
      id: String(b.id || `bk_${idx}`),
      dateIso: normalizeBankDateToIso(b.dateIso || "") || getTodayIstIso(),
      narration: String(b.narration || "").trim(),
      utr: extractUpiUtrFromNarration(b.utr || b.narration || "") || String(b.utr || "").trim().toUpperCase(),
      amountInr: r2(b.amountInr ?? 0),
      matched: false
    }))
    .filter((b) => b.amountInr > 0);

  const exactUtrMatches = [];
  const amountDateMatches = [];
  const utrAmountMismatches = [];

  // Pass 1: Match by exact UTR
  for (const b of bankList) {
    if (!b.utr) continue;
    const led = ledgerList.find((l) => !l.matched && l.utr && l.utr === b.utr);
    if (!led) continue;
    b.matched = true;
    led.matched = true;
    const diff = r2(b.amountInr - led.amountInr);
    if (Math.abs(diff) <= tol) {
      exactUtrMatches.push({
        status: "EXACT_UTR_MATCH",
        utr: b.utr,
        bankDate: b.dateIso,
        bankAmountInr: b.amountInr,
        narration: b.narration,
        invoiceNo: led.invoiceNo,
        customerName: led.customerName,
        customerPhone: led.customerPhone,
        ledgerDate: led.dateIso,
        ledgerAmountInr: led.amountInr,
        diffInr: diff,
        sourceApp: led.sourceApp
      });
    } else {
      utrAmountMismatches.push({
        status: "UTR_AMOUNT_MISMATCH",
        utr: b.utr,
        bankDate: b.dateIso,
        bankAmountInr: b.amountInr,
        narration: b.narration,
        invoiceNo: led.invoiceNo,
        customerName: led.customerName,
        customerPhone: led.customerPhone,
        ledgerDate: led.dateIso,
        ledgerAmountInr: led.amountInr,
        diffInr: diff,
        sourceApp: led.sourceApp
      });
    }
  }

  // Pass 2: Fuzzy match remaining by exact amount (<= tol) + date window (<= maxDayGap)
  for (const b of bankList) {
    if (b.matched) continue;
    let bestLed = null;
    let bestGap = Infinity;
    for (const l of ledgerList) {
      if (l.matched) continue;
      if (Math.abs(b.amountInr - l.amountInr) > tol) continue;
      const gap = Math.abs(diffIsoDays(l.dateIso, b.dateIso) ?? 999);
      if (gap <= dayWindow && gap < bestGap) {
        bestGap = gap;
        bestLed = l;
      }
    }
    if (bestLed) {
      b.matched = true;
      bestLed.matched = true;
      amountDateMatches.push({
        status: "AMOUNT_DATE_MATCH",
        utr: b.utr || bestLed.utr || "",
        bankDate: b.dateIso,
        bankAmountInr: b.amountInr,
        narration: b.narration,
        invoiceNo: bestLed.invoiceNo,
        customerName: bestLed.customerName,
        customerPhone: bestLed.customerPhone,
        ledgerDate: bestLed.dateIso,
        ledgerAmountInr: bestLed.amountInr,
        diffInr: r2(b.amountInr - bestLed.amountInr),
        dayGap: bestGap,
        sourceApp: bestLed.sourceApp
      });
    }
  }

  const unmatchedBankCredits = bankList
    .filter((b) => !b.matched)
    .map((b) => ({
      status: "UNMATCHED_BANK_CREDIT",
      utr: b.utr,
      bankDate: b.dateIso,
      bankAmountInr: b.amountInr,
      narration: b.narration,
      invoiceNo: "",
      customerName: "",
      customerPhone: "",
      ledgerDate: "",
      ledgerAmountInr: 0,
      diffInr: b.amountInr,
      sourceApp: "Bank Statement"
    }));

  const unsettledLedgerUpi = ledgerList
    .filter((l) => !l.matched)
    .map((l) => ({
      status: "UNSETTLED_LEDGER_UPI",
      utr: l.utr,
      bankDate: "",
      bankAmountInr: 0,
      narration: "",
      invoiceNo: l.invoiceNo,
      customerName: l.customerName,
      customerPhone: l.customerPhone,
      ledgerDate: l.dateIso,
      ledgerAmountInr: l.amountInr,
      diffInr: r2(-l.amountInr),
      sourceApp: l.sourceApp
    }));

  const matchedAmountInr = r2(
    exactUtrMatches.reduce((s, x) => s + x.bankAmountInr, 0) +
    amountDateMatches.reduce((s, x) => s + x.bankAmountInr, 0)
  );
  const unmatchedBankAmountInr = r2(unmatchedBankCredits.reduce((s, x) => s + x.bankAmountInr, 0));
  const unsettledLedgerAmountInr = r2(unsettledLedgerUpi.reduce((s, x) => s + x.ledgerAmountInr, 0));

  return {
    bankCreditsCount: bankList.length,
    ledgerUpiCount: ledgerList.length,
    exactUtrCount: exactUtrMatches.length,
    amountDateCount: amountDateMatches.length,
    mismatchCount: utrAmountMismatches.length,
    unmatchedBankCount: unmatchedBankCredits.length,
    unsettledLedgerCount: unsettledLedgerUpi.length,
    matchedAmountInr,
    unmatchedBankAmountInr,
    unsettledLedgerAmountInr,
    rows: [
      ...utrAmountMismatches,
      ...unsettledLedgerUpi,
      ...unmatchedBankCredits,
      ...amountDateMatches,
      ...exactUtrMatches
    ]
  };
}

export function buildUpiBankReconCsv(recon = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Status", "UPI UTR", "Bank Date", "Bank Credit (INR)", "Invoice No", "Customer", "Ledger Date", "Ledger Amount (INR)", "Variance (INR)", "Bank Narration"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(recon.rows) ? recon.rows : []) {
    lines.push([
      r.status, r.utr || "", r.bankDate || "", Number(r.bankAmountInr || 0).toFixed(2),
      r.invoiceNo || "", r.customerName || "", r.ledgerDate || "", Number(r.ledgerAmountInr || 0).toFixed(2),
      Number(r.diffInr || 0).toFixed(2), r.narration || ""
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 45B: Customer Loyalty Wallet Engine ----
export const LOYALTY_TIERS = [
  { id: "PLATINUM", label: "Platinum VIP", minLifetimePts: 5000, multiplier: 2.0, color: "#7C3AED" },
  { id: "GOLD",     label: "Gold Member",  minLifetimePts: 2000, multiplier: 1.5, color: "#D97706" },
  { id: "SILVER",   label: "Silver Member", minLifetimePts: 500,  multiplier: 1.25, color: "#2563EB" },
  { id: "BRONZE",   label: "Bronze Member", minLifetimePts: 0,    multiplier: 1.0, color: "#475569" }
];

export function resolveLoyaltyTier(lifetimeEarnedPoints = 0) {
  const pts = Math.max(0, Number(lifetimeEarnedPoints || 0));
  for (const t of LOYALTY_TIERS) {
    if (pts >= t.minLifetimePts) return t;
  }
  return LOYALTY_TIERS[LOYALTY_TIERS.length - 1];
}

export function computeLoyaltyWalletSummary({
  customerName = "Customer",
  customerPhone = "",
  ledgerEntries = [],
  pointValueInr = 1,
  maxRedeemPct = 20
} = {}) {
  const ptVal = Math.max(0.1, Number(pointValueInr || 1));
  let lifetimeEarned = 0;
  let totalRedeemed = 0;
  let totalExpired = 0;

  for (const e of Array.isArray(ledgerEntries) ? ledgerEntries : []) {
    const typ = String(e?.type || "EARN").toUpperCase();
    const pts = Math.max(0, Math.round(Number(e?.points || 0)));
    if (typ === "EARN" || typ === "BONUS") lifetimeEarned += pts;
    else if (typ === "REDEEM") totalRedeemed += pts;
    else if (typ === "EXPIRE") totalExpired += pts;
  }

  const availablePoints = Math.max(0, lifetimeEarned - totalRedeemed - totalExpired);
  const walletValueInr = Math.round(availablePoints * ptVal * 100) / 100;
  const tier = resolveLoyaltyTier(lifetimeEarned);
  const sortedAsc = [...LOYALTY_TIERS].reverse();
  const nextTier = sortedAsc.find((t) => t.minLifetimePts > lifetimeEarned) || null;
  const pointsToNextTier = nextTier ? Math.max(0, nextTier.minLifetimePts - lifetimeEarned) : 0;

  return {
    customerName: String(customerName || "Customer").trim(),
    customerPhone: String(customerPhone || "").trim(),
    lifetimeEarned,
    totalRedeemed,
    totalExpired,
    availablePoints,
    pointValueInr: ptVal,
    walletValueInr,
    maxRedeemPct: Math.min(50, Math.max(5, Number(maxRedeemPct || 20))),
    tier,
    nextTier,
    pointsToNextTier
  };
}

export function computeBillLoyaltyRedemption({
  billAmountInr = 0,
  availablePoints = 0,
  pointValueInr = 1,
  maxRedeemPct = 20,
  requestedPoints = 0
} = {}) {
  const bill = Math.max(0, Number(billAmountInr || 0));
  const ptVal = Math.max(0.1, Number(pointValueInr || 1));
  const pct = Math.min(50, Math.max(5, Number(maxRedeemPct || 20)));
  const maxByPctInr = Math.floor((bill * pct) / 100);
  const maxByPctPts = Math.floor(maxByPctInr / ptVal);
  const maxAllowedPoints = Math.max(0, Math.min(Math.floor(Number(availablePoints || 0)), maxByPctPts));
  const req = requestedPoints > 0 ? Math.floor(Number(requestedPoints)) : maxAllowedPoints;
  const redeemedPoints = Math.max(0, Math.min(req, maxAllowedPoints));
  const discountInr = Math.round(redeemedPoints * ptVal * 100) / 100;
  const netPayableInr = Math.max(0, Math.round((bill - discountInr) * 100) / 100);
  return {
    billAmountInr: bill,
    maxAllowedPoints,
    redeemedPoints,
    discountInr,
    netPayableInr,
    remainingPoints: Math.max(0, Math.floor(Number(availablePoints || 0)) - redeemedPoints)
  };
}

export function buildLoyaltyWalletWhatsAppText({ companyName = "FlowVerse Business", wallet = {}, lang = "en" } = {}) {
  if (lang === "hi" || lang === "hinglish") {
    return [
      `🎁 *${companyName} — आपका लॉयल्टी वॉलेट कार्ड*`,
      ``,
      `• *ग्राहक:* ${wallet.customerName || "Valued Customer"}`,
      `• *मेंबरशिप टियर:* *${wallet.tier?.label || "Bronze Member"}* (${wallet.tier?.multiplier || 1}x पॉइंट्स)`,
      `• *उपलब्ध पॉइंट्स:* *${Number(wallet.availablePoints || 0).toLocaleString("en-IN")} pts* (कीमत: *₹${Number(wallet.walletValueInr || 0).toLocaleString("en-IN")}*)`,
      wallet.nextTier ? `• *अगला टियर (${wallet.nextTier.label}):* सिर्फ़ ${wallet.pointsToNextTier} पॉइंट्स और!` : `• 🏆 आप हमारे टॉप Platinum VIP मेंबर हैं!`,
      ``,
      `अगली ख़रीदारी पर अपने पॉइंट्स रिडीम करें · ${companyName} (FlowVerse-ERP)`
    ].join("\n");
  }
  return [
    `🎁 *${companyName} — Your Loyalty Wallet Pass*`,
    ``,
    `• *Customer:* ${wallet.customerName || "Valued Customer"}`,
    `• *Tier:* *${wallet.tier?.label || "Bronze Member"}* (${wallet.tier?.multiplier || 1}x Earn Rate)`,
    `• *Available Points:* *${Number(wallet.availablePoints || 0).toLocaleString("en-IN")} pts* (Worth *₹${Number(wallet.walletValueInr || 0).toLocaleString("en-IN")}*)`,
    wallet.nextTier ? `• *Next Tier (${wallet.nextTier.label}):* Just ${wallet.pointsToNextTier} more points!` : `• 🏆 You have unlocked our highest Platinum VIP tier!`,
    ``,
    `Redeem up to ${wallet.maxRedeemPct || 20}% on your next bill at ${companyName} · Powered by FlowVerse-ERP`
  ].join("\n");
}

// ---- Phase 45C: DPDP-Compliant WhatsApp Broadcast Campaigns ----
export const WA_CAMPAIGN_TEMPLATES = {
  FESTIVAL_OFFER_HI: {
    id: "FESTIVAL_OFFER_HI",
    label: "🎉 त्योहार / फ़ेस्टिवल ऑफ़र (हिंदी)",
    body: "नमस्ते {{name}} जी,\n*{{company}}* की तरफ़ से ख़ास ऑफ़र: {{offer}}!\nआपके लॉयल्टी वॉलेट में *{{points}} पॉइंट्स* उपलब्ध हैं — आज ही शॉप विज़िट करें या रिप्लाई करें।\n(अधिक मैसेज न चाहें तो STOP लिखें)"
  },
  NEW_STOCK_EN: {
    id: "NEW_STOCK_EN",
    label: "📦 New Stock Arrival (English)",
    body: "Namaste {{name}},\nFresh stock just arrived at *{{company}}*! {{offer}}\nReply with your order list for priority dispatch today.\n(Reply STOP anytime to opt out)"
  },
  LOYALTY_BONUS: {
    id: "LOYALTY_BONUS",
    label: "🎁 Loyalty Points Reminder",
    body: "Namaste {{name}},\nYou currently have *{{points}} Loyalty Points* waiting in your *{{company}}* wallet! {{offer}}\nRedeem them on your next visit.\n(Reply STOP to opt out)"
  },
  PAYMENT_GENTLE: {
    id: "PAYMENT_GENTLE",
    label: "💳 Gentle Payment Reminder",
    body: "Namaste {{name}},\nFriendly reminder from *{{company}}* — {{offer}} Please share your UPI UTR after transfer for instant GST ledger update."
  },
  SEASONAL_CLEARANCE: {
    id: "SEASONAL_CLEARANCE",
    label: "🏷️ Weekend / Seasonal Combo Offer",
    body: "Namaste {{name}},\nSpecial limited-time deal at *{{company}}*: {{offer}}\nValid this week — reply YES to reserve your order!\n(Reply STOP to opt out)"
  }
};

export function normalizeIndianPhone10(rawPhone = "") {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]/.test(digits.slice(1))) return digits.slice(1);
  return "";
}

export function renderBroadcastMessageTemplate(templateText = "", vars = {}) {
  return String(templateText || "")
    .replace(/\{\{\s*name\s*\}\}/gi, String(vars.name || "Customer").trim())
    .replace(/\{\{\s*company\s*\}\}/gi, String(vars.company || "FlowVerse Business").trim())
    .replace(/\{\{\s*offer\s*\}\}/gi, String(vars.offer || "Special offer available today").trim())
    .replace(/\{\{\s*points\s*\}\}/gi, String(Number(vars.points || 0).toLocaleString("en-IN")));
}

export function buildWhatsAppBroadcastAudience({
  parties = [],
  loyaltyWallets = [],
  segment = "ALL_OPTED_IN",
  requireOptIn = true
} = {}) {
  const walletByPhone = new Map();
  for (const w of Array.isArray(loyaltyWallets) ? loyaltyWallets : []) {
    const p10 = normalizeIndianPhone10(w.customerPhone || w.phone || "");
    if (p10) walletByPhone.set(p10, w);
  }

  const seenPhones = new Set();
  const recipients = [];
  let excludedNoPhone = 0;
  let excludedOptOut = 0;
  let excludedSegment = 0;

  const combined = [
    ...(Array.isArray(parties) ? parties : []),
    ...(Array.isArray(loyaltyWallets) ? loyaltyWallets.map((w) => ({
      id: w.id || w.customerPhone,
      name: w.customerName,
      phone: w.customerPhone,
      whatsappOptIn: w.whatsappOptIn !== false,
      optedOut: Boolean(w.optedOut),
      loyaltyPoints: w.availablePoints || 0
    })) : [])
  ];

  for (const p of combined) {
    if (!p || typeof p !== "object") continue;
    const p10 = normalizeIndianPhone10(p.phone || p.mobile || p.customerPhone || "");
    if (!p10) { excludedNoPhone += 1; continue; }
    if (seenPhones.has(p10)) continue;
    seenPhones.add(p10);

    const optedOut = p.optedOut === true || p.whatsappOptIn === false || p.marketingConsent === false;
    if (requireOptIn && optedOut) { excludedOptOut += 1; continue; }

    const w = walletByPhone.get(p10);
    const points = Number(w?.availablePoints ?? p.loyaltyPoints ?? 0);
    const outstanding = Number(p.outstandingInr ?? p.balanceInr ?? 0);

    if (segment === "VIP_LOYALTY" && points < 500) { excludedSegment += 1; continue; }
    if (segment === "OVERDUE_CUSTOMERS" && !(outstanding > 0)) { excludedSegment += 1; continue; }

    recipients.push({
      id: String(p.id || p10),
      name: String(p.name || p.partyName || p.customerName || "Customer").trim(),
      phone10: p10,
      points,
      outstandingInr: outstanding
    });
  }

  return {
    segment,
    requireOptIn: Boolean(requireOptIn),
    eligibleCount: recipients.length,
    excludedNoPhone,
    excludedOptOut,
    excludedSegment,
    recipients
  };
}

export function buildBroadcastCampaignPlan({
  companyName = "FlowVerse Business",
  templateText = "",
  offerLine = "",
  audience = { recipients: [] }
} = {}) {
  const list = Array.isArray(audience?.recipients) ? audience.recipients : [];
  return list.map((r) => {
    const text = renderBroadcastMessageTemplate(templateText, {
      name: r.name,
      company: companyName,
      offer: offerLine,
      points: r.points
    });
    return {
      ...r,
      messageText: text,
      waUrl: buildWhatsAppUrl(r.phone10, text)
    };
  });
}

// ===== v66.0 PHASE 46: RECURRING SUBSCRIPTION & AMC BILLING, STOCK-EXPIRY FEFO ALERTS & UNIFIED P&L SNAPSHOT =====
export const RECURRING_AMC_KEY_PREFIX = "fv_recurring_amc_v46_";
export const FEFO_BATCHES_KEY_PREFIX = "fv_fefo_batches_v46_";

export const RECURRING_FREQUENCIES = {
  MONTHLY:     { id: "MONTHLY",     label: "Monthly (Every 30 Days)",     days: 30,  mrrDivisor: 1 },
  QUARTERLY:   { id: "QUARTERLY",   label: "Quarterly (Every 90 Days)",   days: 90,  mrrDivisor: 3 },
  HALF_YEARLY: { id: "HALF_YEARLY", label: "Half-Yearly (Every 180 Days)", days: 180, mrrDivisor: 6 },
  ANNUAL:      { id: "ANNUAL",      label: "Annual AMC (Every 365 Days)", days: 365, mrrDivisor: 12 }
};

export function evaluateRecurringAmcContracts(contracts = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let mrrInr = 0;
  let dueNowInr = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let dueSoonCount = 0;
  const rows = [];

  for (const c of Array.isArray(contracts) ? contracts : []) {
    if (!c || typeof c !== "object") continue;
    const status = String(c.status || "ACTIVE").toUpperCase();
    if (status === "CANCELLED" || status === "PAUSED") continue;
    const freq = RECURRING_FREQUENCIES[String(c.frequency || "MONTHLY").toUpperCase()] || RECURRING_FREQUENCIES.MONTHLY;
    const baseInr = Math.max(0, r2(c.baseAmountInr ?? c.amountInr ?? 0));
    const gstRate = Math.min(28, Math.max(0, Number(c.gstRate ?? 18)));
    const gstInr = r2((baseInr * gstRate) / 100);
    const grossInr = r2(baseInr + gstInr);
    const nextDueDate = isValidIsoDate(c.nextDueDate) ? c.nextDueDate : refToday;
    const daysUntilDue = diffIsoDays(refToday, nextDueDate) ?? 0;

    mrrInr += baseInr / freq.mrrDivisor;

    let dueStage = "UPCOMING";
    let tone = "ok";
    let badgeLabel = `Due in ${daysUntilDue}d`;
    if (daysUntilDue < 0) {
      dueStage = "OVERDUE";
      tone = "error";
      badgeLabel = `Overdue by ${Math.abs(daysUntilDue)}d`;
      overdueCount += 1;
      dueNowInr += grossInr;
    } else if (daysUntilDue === 0) {
      dueStage = "DUE_TODAY";
      tone = "warn";
      badgeLabel = "Due Today";
      dueTodayCount += 1;
      dueNowInr += grossInr;
    } else if (daysUntilDue <= 7) {
      dueStage = "DUE_SOON";
      tone = "info";
      badgeLabel = `Due in ${daysUntilDue}d`;
      dueSoonCount += 1;
    }

    rows.push({
      id: String(c.id || `amc_${rows.length + 1}`),
      customerName: String(c.customerName || "Client").trim(),
      customerPhone: String(c.customerPhone || "").trim(),
      customerGstin: String(c.customerGstin || "").trim().toUpperCase(),
      planTitle: String(c.planTitle || "Monthly AMC / Retainer").trim(),
      sacCode: String(c.sacCode || "998719").trim(),
      frequency: freq.id,
      freqMeta: freq,
      baseAmountInr: baseInr,
      gstRate,
      gstInr,
      grossInr,
      nextDueDate,
      daysUntilDue,
      dueStage,
      tone,
      badgeLabel,
      billedCount: Math.max(0, Number(c.billedCount || 0)),
      lastBilledDate: String(c.lastBilledDate || "")
    });
  }

  rows.sort((a, b) => (a.daysUntilDue - b.daysUntilDue) || (b.grossInr - a.grossInr));

  return {
    activeCount: rows.length,
    mrrInr: r2(mrrInr),
    dueNowInr: r2(dueNowInr),
    overdueCount,
    dueTodayCount,
    dueSoonCount,
    dueActionCount: overdueCount + dueTodayCount,
    rows
  };
}

export function advanceRecurringContractBilling(contract = {}, billedDateIso = "") {
  const billDate = isValidIsoDate(billedDateIso) ? billedDateIso : getTodayIstIso();
  const freq = RECURRING_FREQUENCIES[String(contract.frequency || "MONTHLY").toUpperCase()] || RECURRING_FREQUENCIES.MONTHLY;
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const baseInr = Math.max(0, r2(contract.baseAmountInr ?? contract.amountInr ?? 0));
  const gstRate = Math.min(28, Math.max(0, Number(contract.gstRate ?? 18)));
  const gstInr = r2((baseInr * gstRate) / 100);
  const grossInr = r2(baseInr + gstInr);
  const cgstInr = r2(gstInr / 2);
  const sgstInr = r2(gstInr - cgstInr);

  const prevDue = isValidIsoDate(contract.nextDueDate) ? contract.nextDueDate : billDate;
  const baseForNext = prevDue > billDate ? prevDue : billDate;
  const nextDueDate = addCalendarDaysIso(baseForNext, freq.days);
  const nextSeq = Math.max(0, Number(contract.billedCount || 0)) + 1;
  const invoiceNo = `AMC-${billDate.replace(/-/g, "").slice(2)}-${String(nextSeq).padStart(3, "0")}`;

  return {
    invoice: {
      invoiceNo,
      invoiceDate: billDate,
      dueDate: addCalendarDaysIso(billDate, 7),
      customerName: String(contract.customerName || "Client").trim(),
      customerPhone: String(contract.customerPhone || "").trim(),
      customerGstin: String(contract.customerGstin || "").trim().toUpperCase(),
      planTitle: String(contract.planTitle || "AMC / Retainer").trim(),
      sacCode: String(contract.sacCode || "998719").trim(),
      frequencyLabel: freq.label,
      baseInr,
      gstRate,
      cgstInr,
      sgstInr,
      gstInr,
      grossInr,
      nextDueDate
    },
    updatedContract: {
      ...contract,
      billedCount: nextSeq,
      lastBilledDate: billDate,
      nextDueDate
    }
  };
}

export function buildRecurringAmcInvoiceHtml({ companyName = "FlowVerse Business", sellerGstin = "", invoice = {} } = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AMC Tax Invoice ${escapeHtml(invoice.invoiceNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:14px}
.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.5;background:#f8fafc;margin-bottom:12px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:800}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(38, "light")}<div><h2 style="margin:0;">RECURRING / AMC TAX INVOICE</h2><div style="font-size:12px;color:#475569;">${escapeHtml(companyName)}${sellerGstin ? ` · GSTIN: ${escapeHtml(sellerGstin)}` : ""}</div></div></div>
  <div style="text-align:right;font-size:12px;">Invoice No: <strong>${escapeHtml(invoice.invoiceNo || "")}</strong><br>Date: <strong>${escapeHtml(invoice.invoiceDate || "")}</strong><br>Due Date: <strong>${escapeHtml(invoice.dueDate || "")}</strong></div>
</div>
<div class="box"><strong>Billed To:</strong> ${escapeHtml(invoice.customerName || "")}${invoice.customerGstin ? ` · GSTIN: <b>${escapeHtml(invoice.customerGstin)}</b>` : ""}<br>Billing Cycle: <b>${escapeHtml(invoice.frequencyLabel || "Recurring")}</b> · Next Cycle Due: <b>${escapeHtml(invoice.nextDueDate || "")}</b></div>
<table>
  <thead><tr><th>Service / AMC Description</th><th>SAC</th><th class="num">Taxable (₹)</th><th class="num">GST @ ${Number(invoice.gstRate ?? 18)}%</th><th class="num">Total (₹)</th></tr></thead>
  <tbody>
    <tr><td>${escapeHtml(invoice.planTitle || "AMC / Retainer")}</td><td>${escapeHtml(invoice.sacCode || "998719")}</td><td class="num">${inr(invoice.baseInr)}</td><td class="num">${inr(invoice.gstInr)}</td><td class="num">${inr(invoice.grossInr)}</td></tr>
    <tr class="tot"><td colspan="4">GRAND TOTAL PAYABLE (Incl. CGST ${inr(invoice.cgstInr)} + SGST ${inr(invoice.sgstInr)})</td><td class="num">${inr(invoice.grossInr)}</td></tr>
  </tbody>
</table>
<div style="font-size:12px;color:#475569;margin-top:24px;">Generated by FlowVerse-ERP 1-Tap Recurring &amp; AMC Billing · Authorised Signatory (${escapeHtml(companyName)})</div>
</body></html>`;
}

export function buildRecurringAmcWhatsAppText({ companyName = "FlowVerse Business", contract = {} } = {}) {
  return [
    `Namaste ${contract.customerName || "Valued Client"},`,
    `Recurring Billing / AMC Reminder from *${companyName}*:`,
    ``,
    `• *Service / Contract:* ${contract.planTitle || "AMC / Retainer"} (${contract.freqMeta?.label || contract.frequency || "Recurring"})`,
    `• *Amount Payable (incl. ${contract.gstRate ?? 18}% GST):* *₹${Number(contract.grossInr || 0).toLocaleString("en-IN")}*`,
    `• *Due Date:* ${contract.nextDueDate || ""} (${contract.badgeLabel || "Due"})`,
    ``,
    `Please confirm payment via UPI / NEFT to keep your AMC & service SLA active seamlessly.`
  ].join("\n");
}

export function evaluateStockExpiryFefo({ batches = [], todayIso = "" } = {}) {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let expiredCount = 0;
  let critical7dCount = 0;
  let expiring30dCount = 0;
  let watch60dCount = 0;
  let expiredValueInr = 0;
  let atRisk30dValueInr = 0;
  let totalTrackedValueInr = 0;
  const rows = [];

  for (const b of Array.isArray(batches) ? batches : []) {
    if (!b || typeof b !== "object") continue;
    const expDate = String(b.expiryDate || b.expDate || "").trim().slice(0, 10);
    if (!isValidIsoDate(expDate)) continue;
    const qty = Math.max(0, r2(b.qty ?? b.avail ?? b.stockQty ?? 0));
    if (!(qty > 0)) continue;
    const unitCost = Math.max(0, r2(b.unitCostInr ?? b.rateInr ?? b.mrp ?? 0));
    const stockValueInr = r2(qty * unitCost);
    totalTrackedValueInr += stockValueInr;

    const daysLeft = diffIsoDays(refToday, expDate) ?? 0;
    let bucket = "SAFE";
    let tone = "ok";
    let action = "NORMAL_FEFO";
    let label = `Safe (${daysLeft}d left)`;

    if (daysLeft < 0) {
      bucket = "EXPIRED";
      tone = "error";
      action = "QUARANTINE_DO_NOT_SELL";
      label = `EXPIRED (${Math.abs(daysLeft)}d ago)`;
      expiredCount += 1;
      expiredValueInr += stockValueInr;
    } else if (daysLeft <= 7) {
      bucket = "CRITICAL_7D";
      tone = "error";
      action = "URGENT_FEFO_FLASH_DISCOUNT";
      label = daysLeft === 0 ? "Expires TODAY" : `Critical (${daysLeft}d left)`;
      critical7dCount += 1;
      atRisk30dValueInr += stockValueInr;
    } else if (daysLeft <= 30) {
      bucket = "EXPIRING_30D";
      tone = "warn";
      action = "PRIORITY_FEFO_DISPATCH";
      label = `Expiring in ${daysLeft}d`;
      expiring30dCount += 1;
      atRisk30dValueInr += stockValueInr;
    } else if (daysLeft <= 60) {
      bucket = "WATCH_60D";
      tone = "info";
      action = "PLAN_CLEARANCE_OR_RETURN";
      label = `Watch (${daysLeft}d left)`;
      watch60dCount += 1;
    }

    rows.push({
      id: String(b.id || `${b.sku || b.itemName}_${b.batchNo || expDate}`),
      itemName: String(b.itemName || b.name || "Item").trim(),
      sku: String(b.sku || b.code || "").trim().toUpperCase(),
      batchNo: String(b.batchNo || b.lotNo || "BATCH-1").trim().toUpperCase(),
      warehouse: String(b.warehouse || b.godown || "Main Godown").trim(),
      unit: String(b.unit || "NOS").trim(),
      expiryDate: expDate,
      daysLeft,
      qty,
      unitCostInr: unitCost,
      stockValueInr,
      bucket,
      tone,
      action,
      label,
      sourceApp: String(b.sourceApp || "StockFlow-ERP").trim()
    });
  }

  rows.sort((a, b) => (a.daysLeft - b.daysLeft) || (b.stockValueInr - a.stockValueInr));

  return {
    totalBatches: rows.length,
    expiredCount,
    critical7dCount,
    expiring30dCount,
    watch60dCount,
    alertCount: expiredCount + critical7dCount + expiring30dCount + watch60dCount,
    expiredValueInr: r2(expiredValueInr),
    atRisk30dValueInr: r2(atRisk30dValueInr),
    totalTrackedValueInr: r2(totalTrackedValueInr),
    rows
  };
}

export function buildFefoClearanceWhatsAppText({ companyName = "FlowVerse Business", alerts = [] } = {}) {
  const list = (Array.isArray(alerts) ? alerts : []).filter((a) => a.bucket !== "SAFE").slice(0, 12);
  if (!list.length) {
    return `Namaste, all tracked batches for *${companyName}* are safe (>60 days to expiry).`;
  }
  const lines = list.map(
    (a, i) =>
      `${i + 1}. *${a.itemName}* [Batch ${a.batchNo}] — Exp: *${a.expiryDate}* (${a.label}) · Qty: ${a.qty} ${a.unit} · Value: ₹${Math.round(a.stockValueInr).toLocaleString("en-IN")}`
  );
  return [
    `⚠️ *${companyName} — FEFO Stock-Expiry Action List*`,
    ``,
    ...lines,
    ``,
    `Dispatch CRITICAL/EXPIRING batches first (FEFO) & quarantine EXPIRED lots immediately · FlowVerse-ERP`
  ].join("\n");
}

export function computeUnifiedPnlSnapshot({
  monthStr = "",
  salesRecords = [],
  purchaseRecords = [],
  payrollRuns = [],
  cashbookEntries = [],
  subscriptionInvoices = []
} = {}) {
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : getTodayIstIso().slice(0, 7);
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let taxableSalesInr = 0;
  let grossSalesInr = 0;
  let salesCount = 0;
  const salesByApp = {};

  for (const s of Array.isArray(salesRecords) ? salesRecords : []) {
    const dt = String(s.dateIso || s.invoiceDate || s.dateStr || "").slice(0, 10);
    if (dt && !dt.startsWith(cleanMonth)) continue;
    const tx = Math.max(0, Number(s.taxableInr ?? s.subtotal ?? 0));
    const gr = Math.max(tx, Number(s.grandTotalInr ?? s.grandTotal ?? tx));
    taxableSalesInr += tx > 0 ? tx : gr;
    grossSalesInr += gr;
    salesCount += 1;
    const app = String(s.sourceApp || "FlowVerse-ERP").trim();
    salesByApp[app] = r2((salesByApp[app] || 0) + (tx > 0 ? tx : gr));
  }

  let taxablePurchasesInr = 0;
  let purchaseCount = 0;
  for (const p of Array.isArray(purchaseRecords) ? purchaseRecords : []) {
    const dt = String(p.invoiceDate || p.billDate || p.dateStr || p.date || "").slice(0, 10);
    if (dt && !dt.startsWith(cleanMonth)) continue;
    const tx = Math.max(0, Number(p.taxableInr ?? p.subtotal ?? p.grandTotalInr ?? p.amount ?? 0));
    taxablePurchasesInr += tx;
    purchaseCount += 1;
  }

  let payrollExpenseInr = 0;
  for (const pr of Array.isArray(payrollRuns) ? payrollRuns : []) {
    const m = String(pr.monthStr || pr.month || "").slice(0, 7);
    if (m && m !== cleanMonth) continue;
    payrollExpenseInr += Math.max(0, Number(pr.totalGrossInr ?? pr.totalNetInr ?? pr.totalPayoutInr ?? 0));
  }

  let cashExpensesInr = 0;
  for (const cb of Array.isArray(cashbookEntries) ? cashbookEntries : []) {
    const dt = String(cb.dateIso || "").slice(0, 10);
    if (dt && !dt.startsWith(cleanMonth)) continue;
    cashExpensesInr += Math.max(0, Number(cb.cashExpensesInr || 0));
  }

  let subscriptionCostInr = 0;
  for (const inv of Array.isArray(subscriptionInvoices) ? subscriptionInvoices : []) {
    const dt = String(inv.invoiceDate || "").slice(0, 10);
    if (dt && !dt.startsWith(cleanMonth)) continue;
    if (String(inv.status || "").toUpperCase() === "CANCELLED") continue;
    subscriptionCostInr += Math.max(0, Number(inv.taxableInr ?? inv.baseInr ?? 0));
  }

  const rev = r2(taxableSalesInr);
  const cogs = r2(taxablePurchasesInr);
  const grossProfitInr = r2(rev - cogs);
  const grossMarginPct = rev > 0 ? Math.round((grossProfitInr / rev) * 1000) / 10 : 0;

  const payroll = r2(payrollExpenseInr);
  const cashExp = r2(cashExpensesInr);
  const saasExp = r2(subscriptionCostInr);
  const totalOpexInr = r2(payroll + cashExp + saasExp);

  const netProfitInr = r2(grossProfitInr - totalOpexInr);
  const netMarginPct = rev > 0 ? Math.round((netProfitInr / rev) * 1000) / 10 : 0;
  const pnlStatus = netProfitInr > 0 ? "PROFITABLE" : netProfitInr < 0 ? "NET_LOSS" : "BREAK_EVEN";

  return {
    monthStr: cleanMonth,
    salesCount,
    purchaseCount,
    grossSalesInr: r2(grossSalesInr),
    taxableRevenueInr: rev,
    cogsPurchasesInr: cogs,
    grossProfitInr,
    grossMarginPct,
    payrollExpenseInr: payroll,
    cashExpensesInr: cashExp,
    subscriptionCostInr: saasExp,
    totalOpexInr,
    netProfitInr,
    netMarginPct,
    pnlStatus,
    salesByApp
  };
}

export function buildUnifiedPnlWhatsAppText({ companyName = "FlowVerse Business", pnl = {}, lang = "en" } = {}) {
  const fmt = (v) => `₹${Math.round(Number(v || 0)).toLocaleString("en-IN")}`;
  if (lang === "hi" || lang === "hinglish") {
    return [
      `📈 *${companyName} — मासिक लाभ-हानि (P&L) सारांश (${pnl.monthStr || ""})*`,
      ``,
      `• *कुल बिक्री (Ex-GST Revenue):* ${fmt(pnl.taxableRevenueInr)} (${pnl.salesCount || 0} बिल)`,
      `• *ख़रीद लागत (Purchases/COGS):* ${fmt(pnl.cogsPurchasesInr)}`,
      `• *सकल लाभ (Gross Profit):* *${fmt(pnl.grossProfitInr)}* (${pnl.grossMarginPct || 0}%)`,
      `• *संचालन ख़र्च (Payroll + Cash + SaaS):* ${fmt(pnl.totalOpexInr)}`,
      `• *शुद्ध लाभ / हानि (Net P&L):* *${fmt(pnl.netProfitInr)}* (${pnl.netMarginPct || 0}% · ${pnl.pnlStatus || "BREAK_EVEN"})`,
      ``,
      `FlowVerse-ERP Unified P&L · https://flowverse-erp.pages.dev`
    ].join("\n");
  }
  return [
    `📈 *${companyName} — Monthly Unified P&L Snapshot (${pnl.monthStr || ""})*`,
    ``,
    `• *Net Revenue (Ex-GST):* ${fmt(pnl.taxableRevenueInr)} (${pnl.salesCount || 0} invoice(s))`,
    `• *Purchases / COGS:* ${fmt(pnl.cogsPurchasesInr)}`,
    `• *Gross Profit:* *${fmt(pnl.grossProfitInr)}* (${pnl.grossMarginPct || 0}% margin)`,
    `• *Operating Expenses:* ${fmt(pnl.totalOpexInr)} (Payroll ${fmt(pnl.payrollExpenseInr)} · Cash Exp ${fmt(pnl.cashExpensesInr)} · SaaS ${fmt(pnl.subscriptionCostInr)})`,
    `• *Net Operating Profit:* *${fmt(pnl.netProfitInr)}* (${pnl.netMarginPct || 0}% · ${pnl.pnlStatus || "BREAK_EVEN"})`,
    ``,
    `FlowVerse-ERP Unified P&L · https://flowverse-erp.pages.dev`
  ].join("\n");
}

export function buildUnifiedPnlCsv(pnl = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [
    ["Month", "Line Item", "Amount (INR)", "Margin / Notes"],
    [pnl.monthStr || "", "Net Revenue (Ex-GST Outward Sales)", Number(pnl.taxableRevenueInr || 0).toFixed(2), `${pnl.salesCount || 0} invoices`],
    [pnl.monthStr || "", "Less: Purchases / COGS", Number(pnl.cogsPurchasesInr || 0).toFixed(2), `${pnl.purchaseCount || 0} bills`],
    [pnl.monthStr || "", "Gross Profit", Number(pnl.grossProfitInr || 0).toFixed(2), `${pnl.grossMarginPct || 0}%`],
    [pnl.monthStr || "", "Less: Staff Payroll (HRMSFlow)", Number(pnl.payrollExpenseInr || 0).toFixed(2), "HRMS payroll runs"],
    [pnl.monthStr || "", "Less: Cash Expenses (Cashbook)", Number(pnl.cashExpensesInr || 0).toFixed(2), "Day-end cashbook"],
    [pnl.monthStr || "", "Less: Software / SaaS Subscription", Number(pnl.subscriptionCostInr || 0).toFixed(2), "FlowVerse GST bills"],
    [pnl.monthStr || "", "Net Operating Profit / (Loss)", Number(pnl.netProfitInr || 0).toFixed(2), `${pnl.netMarginPct || 0}% (${pnl.pnlStatus || ""})`]
  ];
  return "\ufeff" + rows.map((r) => r.map(safe).join(",")).join("\r\n") + "\r\n";
}

// ===== v66.0 PHASE 47: E-INVOICE IRN JSON (NIC v1.1), MULTI-WAREHOUSE TRANSFER SLIP & CUSTOMER NPS LOOP =====
export const EINVOICE_IRN_LOG_KEY_PREFIX = "fv_einvoice_irn_v47_";
export const WH_TRANSFER_LOG_KEY_PREFIX = "fv_wh_transfer_v47_";
export const NPS_FEEDBACK_KEY_PREFIX = "fv_nps_feedback_v47_";

// ---- Phase 47A: 1-Tap E-Invoice IRN JSON Generator (NIC IRP Schema v1.1) ----
export const EINVOICE_SUPPLY_TYPES = {
  B2B:    { code: "B2B",    label: "B2B Regular Supply (Registered Buyer)",  buyerGstinRequired: true },
  SEZWP:  { code: "SEZWP",  label: "SEZ With Payment of IGST",               buyerGstinRequired: true },
  SEZWOP: { code: "SEZWOP", label: "SEZ Without Payment (Under LUT)",        buyerGstinRequired: true },
  EXPWP:  { code: "EXPWP",  label: "Export With Payment of IGST",            buyerGstinRequired: false },
  EXPWOP: { code: "EXPWOP", label: "Export Without Payment (Under LUT)",     buyerGstinRequired: false }
};

export function buildNicEInvoiceIrnPayload({
  invoiceNo = "",
  invoiceDate = "",
  docType = "INV",
  supplyType = "B2B",
  sellerGstin = "",
  sellerLegalName = "FlowVerse Business",
  sellerAddress = "Main Business Premises",
  sellerCity = "Bengaluru",
  sellerPin = "560001",
  sellerStateCode = "29",
  buyerGstin = "",
  buyerLegalName = "Buyer Enterprise",
  buyerAddress = "Buyer Address",
  buyerCity = "Bengaluru",
  buyerPin = "560001",
  buyerStateCode = "",
  itemDesc = "Taxable Goods / Services",
  isService = false,
  hsnCode = "998314",
  qty = 1,
  unit = "NOS",
  unitPriceInr = 0,
  discountInr = 0,
  gstRate = 18,
  atoCategory = "ATO_5CR_10CR",
  todayIso = ""
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const cleanDate = isValidIsoDate(invoiceDate) ? invoiceDate : refToday;
  const [yyyy, mm, dd] = cleanDate.split("-");
  const nicDate = `${dd}/${mm}/${yyyy}`;

  const supMeta = EINVOICE_SUPPLY_TYPES[String(supplyType || "B2B").toUpperCase()] || EINVOICE_SUPPLY_TYPES.B2B;
  const sGstin = String(sellerGstin || "").trim().toUpperCase();
  const bGstinRaw = String(buyerGstin || "").trim().toUpperCase();
  const isExport = supMeta.code === "EXPWP" || supMeta.code === "EXPWOP";
  const bGstin = isExport ? "URP" : bGstinRaw;

  const sStateRaw = String(sellerStateCode || (isStrictValidGstin(sGstin) ? sGstin.slice(0, 2) : "29")).replace(/\D/g, "").slice(0, 2);
  const sState = sStateRaw && Number(sStateRaw) >= 1 && Number(sStateRaw) <= 97 ? sStateRaw.padStart(2, "0") : "29";
  const bStateRaw = String(buyerStateCode || (isStrictValidGstin(bGstin) ? bGstin.slice(0, 2) : sState)).replace(/\D/g, "").slice(0, 2);
  const bState = isExport
    ? "96"
    : (bStateRaw && Number(bStateRaw) >= 1 && Number(bStateRaw) <= 97 ? bStateRaw.padStart(2, "0") : sState);

  const errors = [];
  const warnings = [];
  if (!isStrictValidGstin(sGstin)) errors.push("Seller GSTIN must be a valid 15-character Indian GSTIN.");
  if (supMeta.buyerGstinRequired && !isStrictValidGstin(bGstin)) errors.push("Buyer GSTIN must be a valid 15-character GSTIN for B2B/SEZ e-Invoice.");
  const cleanInvNo = String(invoiceNo || "").trim().slice(0, 16);
  if (!cleanInvNo) errors.push("Invoice Number is required (max 16 chars per NIC schema).");
  const sPin = Number(String(sellerPin || "560001").replace(/\D/g, "").slice(0, 6));
  const bPin = isExport ? 999999 : Number(String(buyerPin || "560001").replace(/\D/g, "").slice(0, 6));
  if (!(sPin >= 100000 && sPin <= 999999)) errors.push("Seller PIN code must be 6 digits.");
  if (!isExport && !(bPin >= 100000 && bPin <= 999999)) errors.push("Buyer PIN code must be 6 digits.");

  const safeQty = Math.max(0.01, r2(qty || 1));
  const safePrice = Math.max(0, r2(unitPriceInr || 0));
  const safeDisc = Math.min(r2(safeQty * safePrice), Math.max(0, r2(discountInr || 0)));
  const grossLine = r2(safeQty * safePrice);
  const assAmt = r2(grossLine - safeDisc);
  if (!(assAmt > 0)) errors.push("Taxable value must be greater than ₹0.");

  const zeroRated = supMeta.code === "SEZWOP" || supMeta.code === "EXPWOP";
  const rate = zeroRated ? 0 : Math.min(28, Math.max(0, Number(gstRate ?? 18)));
  const isInterState = isExport || supMeta.code.startsWith("SEZ") || sState !== bState;
  const totalTax = r2((assAmt * rate) / 100);
  const igstAmt = isInterState ? totalTax : 0;
  const cgstAmt = isInterState ? 0 : r2(totalTax / 2);
  const sgstAmt = isInterState ? 0 : r2(totalTax - cgstAmt);
  const totInvVal = r2(assAmt + igstAmt + cgstAmt + sgstAmt);

  // Check 2026 GSTN 30-day IRP reporting window (applicable to >₹10 Cr ATO)
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[normalizeAtoCategoryKey(atoCategory)];
  const invAgeDays = Math.max(0, diffIsoDays(cleanDate, refToday) ?? 0);
  if (atoMeta?.irp30DayWindow && invAgeDays > 30) {
    errors.push(`Invoice is ${invAgeDays} days old — exceeds NIC's 30-day IRP reporting window for ₹10 Cr+ AATO!`);
  } else if (atoMeta?.irp30DayWindow && invAgeDays >= 25) {
    warnings.push(`Invoice is ${invAgeDays} days old — upload to IRP within ${30 - invAgeDays} day(s) (30-day rule).`);
  }

  const nicJson = [
    {
      Version: "1.1",
      TranDtls: {
        TaxSch: "GST",
        SupTyp: supMeta.code,
        RegRev: "N",
        IgstOnIntra: "N"
      },
      DocDtls: {
        Typ: ["INV", "CRN", "DBN"].includes(String(docType).toUpperCase()) ? String(docType).toUpperCase() : "INV",
        No: cleanInvNo,
        Dt: nicDate
      },
      SellerDtls: {
        Gstin: sGstin,
        LglNm: String(sellerLegalName || "Seller").trim().slice(0, 100),
        Addr1: String(sellerAddress || "Main Office").trim().slice(0, 100),
        Loc: String(sellerCity || "Bengaluru").trim().slice(0, 50),
        Pin: sPin || 560001,
        Stcd: sState
      },
      BuyerDtls: {
        Gstin: bGstin,
        LglNm: String(buyerLegalName || "Buyer").trim().slice(0, 100),
        Pos: bState,
        Addr1: String(buyerAddress || "Buyer Premises").trim().slice(0, 100),
        Loc: String(buyerCity || "Bengaluru").trim().slice(0, 50),
        Pin: bPin || 560001,
        Stcd: bState
      },
      ItemList: [
        {
          SlNo: "1",
          PrdDesc: String(itemDesc || "Taxable Supply").trim().slice(0, 300),
          IsServc: isService ? "Y" : "N",
          HsnCd: String(hsnCode || "998314").replace(/\D/g, "").slice(0, 8) || "998314",
          Qty: safeQty,
          Unit: String(unit || "NOS").trim().toUpperCase().slice(0, 8),
          UnitPrice: safePrice,
          TotAmt: grossLine,
          Discount: safeDisc,
          AssAmt: assAmt,
          GstRt: rate,
          IgstAmt: igstAmt,
          CgstAmt: cgstAmt,
          SgstAmt: sgstAmt,
          TotItemVal: totInvVal
        }
      ],
      ValDtls: {
        AssVal: assAmt,
        CgstVal: cgstAmt,
        SgstVal: sgstAmt,
        IgstVal: igstAmt,
        Discount: safeDisc,
        TotInvVal: totInvVal
      }
    }
  ];

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    invoiceNo: cleanInvNo,
    nicDate,
    supplyType: supMeta.code,
    isInterState,
    assAmt,
    cgstAmt,
    sgstAmt,
    igstAmt,
    totInvVal,
    invAgeDays,
    fileName: `NIC-EInvoice-${cleanInvNo.replace(/[^A-Za-z0-9_-]/g, "_")}.json`,
    nicJson
  };
}

// ---- Phase 47B: Multi-Warehouse Stock Transfer Slip ----
export function buildWarehouseTransferSlip({
  transferNo = "",
  transferDate = "",
  companyName = "FlowVerse Business",
  companyGstin = "",
  fromWarehouse = "Main Warehouse",
  fromStateCode = "29",
  toWarehouse = "Branch Godown",
  toStateCode = "29",
  itemName = "Stock Material",
  sku = "",
  batchNo = "",
  hsnCode = "9999",
  qty = 1,
  unit = "NOS",
  unitCostInr = 0,
  vehicleNo = "",
  driverName = "",
  driverPhone = "",
  notes = ""
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cleanDate = isValidIsoDate(transferDate) ? transferDate : getTodayIstIso();
  const fSt = String(fromStateCode || "29").padStart(2, "0");
  const tSt = String(toStateCode || fSt).padStart(2, "0");
  const isInterState = fSt !== tSt;
  const safeQty = Math.max(0.01, r2(qty || 1));
  const safeRate = Math.max(0, r2(unitCostInr || 0));
  const totalValueInr = r2(safeQty * safeRate);
  const ewayRequired = totalValueInr > 50000;
  const cleanNo = String(transferNo || `STN-${cleanDate.replace(/-/g, "").slice(2)}-001`).trim();

  return {
    id: `stn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    transferNo: cleanNo,
    transferDate: cleanDate,
    companyName: String(companyName || "FlowVerse Business").trim(),
    companyGstin: String(companyGstin || "").trim().toUpperCase(),
    fromWarehouse: String(fromWarehouse || "Main Warehouse").trim(),
    fromStateCode: fSt,
    toWarehouse: String(toWarehouse || "Branch Godown").trim(),
    toStateCode: tSt,
    isInterState,
    taxNote: isInterState
      ? "Inter-State Branch Transfer (Distinct Person under Sec 25(4) CGST Act — Issue Tax Invoice with IGST)."
      : "Intra-State Godown / Branch Transfer (Same GSTIN under CGST Rule 55 — No Outward GST Applicable).",
    itemName: String(itemName || "Stock Material").trim(),
    sku: String(sku || "").trim().toUpperCase(),
    batchNo: String(batchNo || "").trim().toUpperCase(),
    hsnCode: String(hsnCode || "9999").trim(),
    qty: safeQty,
    unit: String(unit || "NOS").trim().toUpperCase(),
    unitCostInr: safeRate,
    totalValueInr,
    ewayRequired,
    vehicleNo: String(vehicleNo || "").trim().toUpperCase(),
    driverName: String(driverName || "").trim(),
    driverPhone: String(driverPhone || "").trim(),
    notes: String(notes || "").trim(),
    status: "IN_TRANSIT"
  };
}

export function buildWarehouseTransferHtml(stn = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stock Transfer Slip ${escapeHtml(stn.transferNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.5;background:#f8fafc}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}
.note{background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px 12px;font-size:12px;margin-top:12px}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(38, "light")}<div><h2 style="margin:0;">MULTI-WAREHOUSE STOCK TRANSFER SLIP</h2><div style="font-size:12px;color:#475569;">${escapeHtml(stn.companyName || "")}${stn.companyGstin ? ` · GSTIN: ${escapeHtml(stn.companyGstin)}` : ""}</div></div></div>
  <div style="text-align:right;font-size:12px;">Slip No: <strong>${escapeHtml(stn.transferNo || "")}</strong><br>Date: <strong>${escapeHtml(stn.transferDate || "")}</strong><br><strong>${stn.ewayRequired ? "E-Way Bill MANDATORY (>₹50k)" : "Transfer Slip Only (≤₹50k)"}</strong></div>
</div>
<div class="grid">
  <div class="box"><strong>Dispatch From (Origin Godown):</strong><br><b>${escapeHtml(stn.fromWarehouse || "")}</b> (State ${escapeHtml(stn.fromStateCode || "29")})</div>
  <div class="box"><strong>Receive At (Destination Godown):</strong><br><b>${escapeHtml(stn.toWarehouse || "")}</b> (State ${escapeHtml(stn.toStateCode || "29")})<br>Vehicle: <b>${escapeHtml(stn.vehicleNo || "TBD")}</b>${stn.driverName ? ` · Driver: ${escapeHtml(stn.driverName)}` : ""}</div>
</div>
<table>
  <thead><tr><th>Item Description</th><th>SKU / Batch</th><th>HSN</th><th class="num">Qty &amp; Unit</th><th class="num">Unit Value</th><th class="num">Total Value (₹)</th></tr></thead>
  <tbody><tr><td>${escapeHtml(stn.itemName || "")}</td><td>${escapeHtml(stn.sku || "—")}${stn.batchNo ? ` / ${escapeHtml(stn.batchNo)}` : ""}</td><td>${escapeHtml(stn.hsnCode || "9999")}</td><td class="num">${escapeHtml(String(stn.qty || 1))} ${escapeHtml(stn.unit || "NOS")}</td><td class="num">${inr(stn.unitCostInr)}</td><td class="num"><strong>${inr(stn.totalValueInr)}</strong></td></tr></tbody>
</table>
<div class="note"><strong>GST Compliance Note:</strong> ${escapeHtml(stn.taxNote || "")}</div>
<div style="display:flex;justify-content:space-between;margin-top:34px;font-size:12px;"><div>Dispatched By (Origin Storekeeper)</div><div>Carrier / Driver Signature</div><div>Received In Good Condition (Destination)</div></div>
</body></html>`;
}

export function buildWarehouseTransferWhatsAppText(stn = {}) {
  return [
    `📦 *Stock Transfer Dispatch — ${stn.transferNo || ""}* (${stn.transferDate || ""})`,
    ``,
    `• *From:* ${stn.fromWarehouse || ""} → *To:* ${stn.toWarehouse || ""}`,
    `• *Material:* ${stn.itemName || ""}${stn.batchNo ? ` [Batch ${stn.batchNo}]` : ""} — *${stn.qty || 1} ${stn.unit || "NOS"}*`,
    `• *Transfer Value:* ₹${Number(stn.totalValueInr || 0).toLocaleString("en-IN")}${stn.ewayRequired ? " (E-Way Mandatory)" : ""}`,
    stn.vehicleNo ? `• *Vehicle:* ${stn.vehicleNo}${stn.driverName ? ` (${stn.driverName})` : ""}` : "",
    ``,
    `Reply RECEIVED once unloaded at ${stn.toWarehouse || "destination"} · FlowVerse-ERP`
  ].filter(Boolean).join("\n");
}

// ---- Phase 47C: Smart Customer Feedback / NPS WhatsApp Loop ----
export function classifyNpsScore(score) {
  const s = Math.min(10, Math.max(0, Math.round(Number(score ?? 0))));
  if (s >= 9) return { score: s, bucket: "PROMOTER", label: "Promoter (9–10)", tone: "ok" };
  if (s >= 7) return { score: s, bucket: "PASSIVE", label: "Passive (7–8)", tone: "warn" };
  return { score: s, bucket: "DETRACTOR", label: "Detractor (0–6)", tone: "error" };
}

export function computeNpsSummary(entries = []) {
  let promoters = 0;
  let passives = 0;
  let detractors = 0;
  let scoreSum = 0;
  const rows = [];

  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || typeof e !== "object") continue;
    const meta = classifyNpsScore(e.score);
    if (meta.bucket === "PROMOTER") promoters += 1;
    else if (meta.bucket === "PASSIVE") passives += 1;
    else detractors += 1;
    scoreSum += meta.score;
    rows.push({
      id: String(e.id || `nps_${rows.length + 1}`),
      customerName: String(e.customerName || "Customer").trim(),
      customerPhone: String(e.customerPhone || "").trim(),
      invoiceRef: String(e.invoiceRef || "").trim(),
      score: meta.score,
      bucket: meta.bucket,
      label: meta.label,
      tone: meta.tone,
      comment: String(e.comment || "").trim(),
      createdAtIso: String(e.createdAtIso || getTodayIstIso())
    });
  }

  const total = rows.length;
  const promoterPct = total ? Math.round((promoters / total) * 100) : 0;
  const detractorPct = total ? Math.round((detractors / total) * 100) : 0;
  const passivePct = total ? Math.max(0, 100 - promoterPct - detractorPct) : 0;
  const npsScore = total ? Math.round(((promoters - detractors) / total) * 100) : 0;
  const avgScore = total ? Math.round((scoreSum / total) * 10) / 10 : 0;

  return {
    totalResponses: total,
    promoters,
    passives,
    detractors,
    promoterPct,
    passivePct,
    detractorPct,
    npsScore,
    avgScore,
    healthLabel: !total ? "No Ratings Yet" : npsScore >= 50 ? "World-Class NPS" : npsScore >= 20 ? "Healthy NPS" : npsScore >= 0 ? "Needs Attention" : "Recovery Needed",
    rows
  };
}

export function buildNpsRequestWhatsAppText({
  companyName = "FlowVerse Business",
  customerName = "Valued Customer",
  invoiceRef = "",
  lang = "en"
} = {}) {
  if (lang === "hi" || lang === "hinglish") {
    return [
      `नमस्ते ${customerName} जी,`,
      `*${companyName}* के साथ आपके हाल के अनुभव${invoiceRef ? ` (बिल ${invoiceRef})` : ""} के लिए धन्यवाद!`,
      ``,
      `कृपया 0 से 10 के बीच एक नंबर रिप्लाई करके बताएं कि आप हमें अपने दोस्तों/बिज़नेस पार्टनर्स को कितना रिकमेंड करेंगे:`,
      `• *9–10:* बहुत बढ़िया अनुभव`,
      `• *7–8:* अच्छा, और बेहतर हो सकता है`,
      `• *0–6:* कोई परेशानी हुई (हम तुरंत सुधार करेंगे)`,
      ``,
      `आपके 5 सेकंड के फ़ीडबैक से हमें बेहतर सेवा देने में मदद मिलेगी · ${companyName}`
    ].join("\n");
  }
  return [
    `Namaste ${customerName},`,
    `Thank you for your recent order${invoiceRef ? ` (Ref: ${invoiceRef})` : ""} with *${companyName}*!`,
    ``,
    `Quick 5-second feedback: On a scale of *0 to 10*, how likely are you to recommend *${companyName}* to a friend or business partner?`,
    `• *9–10:* Loved it!`,
    `• *7–8:* Good, can improve`,
    `• *0–6:* Faced an issue (we will fix it immediately)`,
    ``,
    `Just reply with your number (0–10) & any suggestion — thank you!`
  ].join("\n");
}

export function buildNpsFollowUpWhatsAppText({
  companyName = "FlowVerse Business",
  entry = {},
  googleReviewUrl = ""
} = {}) {
  const meta = classifyNpsScore(entry.score);
  if (meta.bucket === "PROMOTER") {
    return [
      `Namaste ${entry.customerName || "Sir/Madam"} 🙏`,
      `Thank you so much for rating *${companyName}* a *${meta.score}/10*!`,
      googleReviewUrl
        ? `If you have 20 seconds, a quick Google review helps our local business grow:\n${googleReviewUrl}`
        : `We truly appreciate your trust — feel free to refer friends & partners anytime!`,
      `Looking forward to serving you again soon!`
    ].join("\n");
  }
  if (meta.bucket === "DETRACTOR") {
    return [
      `Namaste ${entry.customerName || "Sir/Madam"},`,
      `We are truly sorry that your recent experience with *${companyName}* was rated *${meta.score}/10*${entry.comment ? ` ("${entry.comment}")` : ""}.`,
      `As the business owner, I would like to resolve this on priority today. Please reply with a convenient time for a 2-minute call so we can make it right.`
    ].join("\n");
  }
  return [
    `Namaste ${entry.customerName || "Sir/Madam"},`,
    `Thank you for rating *${companyName}* *${meta.score}/10*. What one thing can we improve to make your next experience a 10/10?`
  ].join("\n");
}

// ===== v66.0 PHASE 48: PO-TO-GRN AUTO-MATCHER, SALESPERSON COMMISSION CALCULATOR & GST HSN/SAC RATE FINDER =====
export const SALES_COMMISSION_KEY_PREFIX = "fv_sales_commission_v48_";

// ---- Phase 48A: 1-Tap Purchase Order (PO) to GRN Auto-Matcher ----
export function parsePoOrGrnLinesText(rawText = "") {
  const txt = String(rawText || "").trim();
  if (!txt) return [];
  if (txt.startsWith("[")) {
    try {
      const arr = JSON.parse(txt);
      if (Array.isArray(arr)) {
        return arr
          .map((x) => ({
            sku: String(x.sku || x.code || "").trim().toUpperCase(),
            itemName: String(x.itemName || x.name || x.item || "").trim(),
            qty: Math.max(0, Number(x.qty ?? x.quantity ?? 0)),
            rateInr: Math.max(0, Number(x.rateInr ?? x.rate ?? x.unitPrice ?? 0))
          }))
          .filter((x) => (x.sku || x.itemName) && x.qty > 0);
      }
    } catch {}
  }

  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && (low.includes("qty") || low.includes("rate")) && (low.includes("item") || low.includes("sku"))) continue;
    const cols = lines[i].includes("|")
      ? lines[i].split("|").map((s) => s.trim())
      : lines[i].includes("\t")
      ? lines[i].split("\t").map((s) => s.trim())
      : splitCsvLineSimple(lines[i]);
    if (cols.length < 3) continue;
    const num = (v) => {
      const n = Number(String(v || "0").replace(/[₹,\s]/g, ""));
      return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
    };
    let sku = "";
    let itemName = "";
    let qty = 0;
    let rateInr = 0;
    if (cols.length >= 4) {
      sku = String(cols[0] || "").trim().toUpperCase();
      itemName = String(cols[1] || "").trim();
      qty = num(cols[2]);
      rateInr = num(cols[3]);
    } else {
      itemName = String(cols[0] || "").trim();
      qty = num(cols[1]);
      rateInr = num(cols[2]);
    }
    if ((sku || itemName) && qty > 0) {
      out.push({ sku: sku || itemName.replace(/[^A-Za-z0-9]/g, "").slice(0, 10).toUpperCase(), itemName: itemName || sku, qty, rateInr });
    }
  }
  return out;
}

export function reconcilePoToGrn({
  poNo = "PO-001",
  grnNo = "GRN-001",
  supplierName = "Supplier",
  supplierPhone = "",
  poLines = [],
  grnLines = [],
  rateTolInr = 1
} = {}) {
  const tol = Math.max(0, Number(rateTolInr ?? 1));
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const keyOf = (x) => String(x.sku || x.itemName || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  const poMap = new Map();
  for (const l of Array.isArray(poLines) ? poLines : []) {
    const k = keyOf(l);
    if (!k) continue;
    const prev = poMap.get(k);
    if (prev) {
      prev.qty = r2(prev.qty + Number(l.qty || 0));
    } else {
      poMap.set(k, {
        sku: String(l.sku || k).trim().toUpperCase(),
        itemName: String(l.itemName || l.sku || k).trim(),
        qty: r2(l.qty || 0),
        rateInr: r2(l.rateInr || 0)
      });
    }
  }

  const grnMap = new Map();
  for (const l of Array.isArray(grnLines) ? grnLines : []) {
    const k = keyOf(l);
    if (!k) continue;
    const prev = grnMap.get(k);
    if (prev) {
      prev.qty = r2(prev.qty + Number(l.qty || 0));
    } else {
      grnMap.set(k, {
        sku: String(l.sku || k).trim().toUpperCase(),
        itemName: String(l.itemName || l.sku || k).trim(),
        qty: r2(l.qty || 0),
        rateInr: r2(l.rateInr || 0)
      });
    }
  }

  let exactCount = 0;
  let shortCount = 0;
  let excessCount = 0;
  let rateVarCount = 0;
  let missingCount = 0;
  let extraCount = 0;
  let poTotalInr = 0;
  let grnTotalInr = 0;
  let netPayableApprovedInr = 0;
  let debitNoteAmountInr = 0;
  const rows = [];

  for (const [k, po] of poMap.entries()) {
    const poVal = r2(po.qty * po.rateInr);
    poTotalInr += poVal;
    const grn = grnMap.get(k);
    if (!grn) {
      missingCount += 1;
      debitNoteAmountInr += poVal;
      rows.push({
        sku: po.sku, itemName: po.itemName,
        poQty: po.qty, grnQty: 0, qtyDiff: r2(-po.qty),
        poRateInr: po.rateInr, grnRateInr: 0, rateDiffInr: 0,
        poValInr: poVal, grnValInr: 0, approvedPayableInr: 0, varianceInr: r2(-poVal),
        status: "NOT_RECEIVED", tone: "error", action: "FOLLOW_UP_MISSING_DELIVERY"
      });
      continue;
    }

    const grnVal = r2(grn.qty * grn.rateInr);
    grnTotalInr += grnVal;
    const qtyDiff = r2(grn.qty - po.qty);
    const rateDiff = r2(grn.rateInr - po.rateInr);
    const approvedQty = Math.min(po.qty, grn.qty);
    const approvedRate = Math.min(po.rateInr, grn.rateInr > 0 ? grn.rateInr : po.rateInr);
    const approvedPayable = r2(approvedQty * approvedRate);
    netPayableApprovedInr += approvedPayable;

    if (Math.abs(qtyDiff) < 0.001 && Math.abs(rateDiff) <= tol) {
      exactCount += 1;
      rows.push({
        sku: po.sku, itemName: po.itemName,
        poQty: po.qty, grnQty: grn.qty, qtyDiff: 0,
        poRateInr: po.rateInr, grnRateInr: grn.rateInr, rateDiffInr: rateDiff,
        poValInr: poVal, grnValInr: grnVal, approvedPayableInr: grnVal, varianceInr: r2(grnVal - poVal),
        status: "EXACT_MATCH", tone: "ok", action: "APPROVE_FOR_PAYMENT"
      });
    } else if (qtyDiff < 0) {
      shortCount += 1;
      const shortVal = r2(Math.abs(qtyDiff) * po.rateInr + (rateDiff > tol ? grn.qty * rateDiff : 0));
      debitNoteAmountInr += shortVal;
      rows.push({
        sku: po.sku, itemName: po.itemName,
        poQty: po.qty, grnQty: grn.qty, qtyDiff,
        poRateInr: po.rateInr, grnRateInr: grn.rateInr, rateDiffInr: rateDiff,
        poValInr: poVal, grnValInr: grnVal, approvedPayableInr: approvedPayable, varianceInr: r2(grnVal - poVal),
        status: "SHORT_SUPPLY", tone: "error", action: `RAISE_DEBIT_NOTE_OR_BACKORDER (${Math.abs(qtyDiff)} short)`
      });
    } else if (qtyDiff > 0) {
      excessCount += 1;
      rows.push({
        sku: po.sku, itemName: po.itemName,
        poQty: po.qty, grnQty: grn.qty, qtyDiff,
        poRateInr: po.rateInr, grnRateInr: grn.rateInr, rateDiffInr: rateDiff,
        poValInr: poVal, grnValInr: grnVal, approvedPayableInr: approvedPayable, varianceInr: r2(grnVal - poVal),
        status: "EXCESS_DELIVERY", tone: "warn", action: `HOLD_EXCESS_QTY (+${qtyDiff}) FOR APPROVAL`
      });
    } else {
      rateVarCount += 1;
      const rateExcess = rateDiff > 0 ? r2(grn.qty * rateDiff) : 0;
      debitNoteAmountInr += rateExcess;
      rows.push({
        sku: po.sku, itemName: po.itemName,
        poQty: po.qty, grnQty: grn.qty, qtyDiff: 0,
        poRateInr: po.rateInr, grnRateInr: grn.rateInr, rateDiffInr: rateDiff,
        poValInr: poVal, grnValInr: grnVal, approvedPayableInr: approvedPayable, varianceInr: r2(grnVal - poVal),
        status: "RATE_VARIANCE", tone: "warn", action: rateDiff > 0 ? `DEBIT_NOTE_RATE_OVERCHARGE (+₹${rateDiff}/unit)` : "LOWER_RATE_BENEFIT"
      });
    }
  }

  for (const [k, grn] of grnMap.entries()) {
    if (poMap.has(k)) continue;
    const grnVal = r2(grn.qty * grn.rateInr);
    grnTotalInr += grnVal;
    extraCount += 1;
    rows.push({
      sku: grn.sku, itemName: grn.itemName,
      poQty: 0, grnQty: grn.qty, qtyDiff: grn.qty,
      poRateInr: 0, grnRateInr: grn.rateInr, rateDiffInr: grn.rateInr,
      poValInr: 0, grnValInr: grnVal, approvedPayableInr: 0, varianceInr: grnVal,
      status: "UNORDERED_EXTRA", tone: "warn", action: "RETURN_OR_CREATE_ADDENDUM_PO"
    });
  }

  const order = { NOT_RECEIVED: 0, SHORT_SUPPLY: 1, RATE_VARIANCE: 2, EXCESS_DELIVERY: 3, UNORDERED_EXTRA: 4, EXACT_MATCH: 5 };
  rows.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));

  const totalChecked = rows.length;
  const matchPct = totalChecked ? Math.round((exactCount / totalChecked) * 100) : 0;

  return {
    poNo: String(poNo || "PO-001").trim(),
    grnNo: String(grnNo || "GRN-001").trim(),
    supplierName: String(supplierName || "Supplier").trim(),
    supplierPhone: String(supplierPhone || "").trim(),
    totalLines: totalChecked,
    exactCount,
    shortCount,
    excessCount,
    rateVarCount,
    missingCount,
    extraCount,
    issueCount: shortCount + excessCount + rateVarCount + missingCount + extraCount,
    matchPct,
    poTotalInr: r2(poTotalInr),
    grnTotalInr: r2(grnTotalInr),
    netPayableApprovedInr: r2(netPayableApprovedInr),
    debitNoteAmountInr: r2(debitNoteAmountInr),
    rows
  };
}

export function buildPoGrnDisputeWhatsAppText({ companyName = "FlowVerse Business", recon = {} } = {}) {
  const issues = (Array.isArray(recon.rows) ? recon.rows : []).filter((r) => r.status !== "EXACT_MATCH").slice(0, 10);
  if (!issues.length) {
    return `Namaste ${recon.supplierName || "Supplier"}, GRN ${recon.grnNo || ""} against PO ${recon.poNo || ""} matched 100% cleanly at *${companyName}*!`;
  }
  const lines = issues.map(
    (r, idx) =>
      `${idx + 1}. *${r.itemName}* (${r.sku}) — *${r.status}*: PO ${r.poQty} @ ₹${r.poRateInr} vs GRN ${r.grnQty} @ ₹${r.grnRateInr}`
  );
  return [
    `Namaste ${recon.supplierName || "Supplier"},`,
    `*PO vs GRN Variance Notice* from *${companyName}* (PO: *${recon.poNo || ""}* · GRN: *${recon.grnNo || ""}*):`,
    ``,
    ...lines,
    ``,
    `• *Approved Payable:* ₹${Math.round(Number(recon.netPayableApprovedInr || 0)).toLocaleString("en-IN")}`,
    recon.debitNoteAmountInr > 0 ? `• *Proposed Debit Note / Adjustment:* *₹${Math.round(Number(recon.debitNoteAmountInr)).toLocaleString("en-IN")}*` : "",
    ``,
    `Please confirm credit note / balance dispatch · FlowVerse-ERP`
  ].filter(Boolean).join("\n");
}

export function buildPoGrnReconCsv(recon = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["PO No", "GRN No", "Status", "SKU", "Item Name", "PO Qty", "GRN Qty", "Qty Diff", "PO Rate", "GRN Rate", "PO Value", "GRN Value", "Approved Payable", "Action"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(recon.rows) ? recon.rows : []) {
    lines.push([
      recon.poNo || "", recon.grnNo || "", r.status, r.sku, r.itemName,
      r.poQty, r.grnQty, r.qtyDiff, Number(r.poRateInr || 0).toFixed(2), Number(r.grnRateInr || 0).toFixed(2),
      Number(r.poValInr || 0).toFixed(2), Number(r.grnValInr || 0).toFixed(2), Number(r.approvedPayableInr || 0).toFixed(2), r.action
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 48B: Smart Salesperson Commission & Incentive Calculator ----
export function computeSalespersonCommission({
  repName = "Sales Executive",
  repPhone = "",
  monthStr = "",
  targetInr = 0,
  invoicedSalesInr = 0,
  collectedSalesInr = 0,
  returnsInr = 0,
  basisMode = "COLLECTED",
  baseRatePct = 2.0,
  acceleratorBonusInr = 2500,
  deductionsInr = 0
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : getTodayIstIso().slice(0, 7);
  const target = Math.max(0, r2(targetInr));
  const invoiced = Math.max(0, r2(invoicedSalesInr));
  const collected = Math.max(0, r2(collectedSalesInr));
  const returns = Math.max(0, r2(returnsInr));
  const basis = String(basisMode || "COLLECTED").toUpperCase() === "INVOICED" ? "INVOICED" : "COLLECTED";
  const grossBasisSales = basis === "INVOICED" ? invoiced : collected;
  const netEligibleSalesInr = Math.max(0, r2(grossBasisSales - returns));
  const targetAchievementPct = target > 0 ? Math.round((netEligibleSalesInr / target) * 1000) / 10 : 0;

  const baseRate = Math.min(25, Math.max(0, Number(baseRatePct ?? 2)));
  let slabExtraPct = 0;
  let acceleratorEarned = 0;
  let tierLabel = "Building Pipeline (<80%)";
  let tone = "info";

  if (target > 0 && targetAchievementPct >= 125) {
    slabExtraPct = 2.0;
    acceleratorEarned = Math.max(0, r2(acceleratorBonusInr || 0)) * 1.5;
    tierLabel = "Super Achiever (125%+)";
    tone = "ok";
  } else if (target > 0 && targetAchievementPct >= 100) {
    slabExtraPct = 1.0;
    acceleratorEarned = Math.max(0, r2(acceleratorBonusInr || 0));
    tierLabel = "Target Achieved (100%+)";
    tone = "ok";
  } else if (target > 0 && targetAchievementPct >= 80) {
    slabExtraPct = 0;
    tierLabel = "Near Target (80–99%)";
    tone = "warn";
  }

  const effectiveRatePct = r2(baseRate + slabExtraPct);
  const baseCommissionInr = r2((netEligibleSalesInr * effectiveRatePct) / 100);
  const ded = Math.max(0, r2(deductionsInr));
  const netPayoutInr = Math.max(0, r2(baseCommissionInr + acceleratorEarned - ded));
  const collectionEfficiencyPct = invoiced > 0 ? Math.round((collected / invoiced) * 1000) / 10 : 100;

  return {
    id: `comm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    repName: String(repName || "Sales Executive").trim(),
    repPhone: String(repPhone || "").trim(),
    monthStr: cleanMonth,
    basisMode: basis,
    targetInr: target,
    invoicedSalesInr: invoiced,
    collectedSalesInr: collected,
    returnsInr: returns,
    netEligibleSalesInr,
    targetAchievementPct,
    collectionEfficiencyPct,
    baseRatePct: baseRate,
    slabExtraPct,
    effectiveRatePct,
    baseCommissionInr,
    acceleratorBonusEarnedInr: r2(acceleratorEarned),
    deductionsInr: ded,
    netPayoutInr,
    tierLabel,
    tone
  };
}

export function buildCommissionSlipWhatsAppText({ companyName = "FlowVerse Business", result = {}, lang = "en" } = {}) {
  const fmt = (v) => `₹${Math.round(Number(result[v] ?? 0)).toLocaleString("en-IN")}`;
  if (lang === "hi" || lang === "hinglish") {
    return [
      `🏆 *${companyName} — कमीशन और इंसेंटिव स्लिप (${result.monthStr || ""})*`,
      ``,
      `• *सेल्स रिप्रेज़ेंटेटिव:* ${result.repName || ""}`,
      `• *टारगेट उपलब्धि:* *${result.targetAchievementPct || 0}%* (${result.tierLabel || ""})`,
      `• *योग्य बिक्री (${result.basisMode === "COLLECTED" ? "कलेक्शन आधारित" : "बिलिंग आधारित"}):* ${fmt("netEligibleSalesInr")}`,
      `• *कमीशन दर:* ${result.effectiveRatePct || 0}% (${fmt("baseCommissionInr")}) + बोनस ${fmt("acceleratorBonusEarnedInr")}`,
      result.deductionsInr > 0 ? `• *कटौती (Advance/Ded.):* -${fmt("deductionsInr")}` : "",
      `• *कुल पेआउट (Net Incentive):* *${fmt("netPayoutInr")}*`,
      ``,
      `शाबाश! अगले महीने और बेहतर प्रदर्शन के लिए शुभकामनाएँ · ${companyName}`
    ].filter(Boolean).join("\n");
  }
  return [
    `🏆 *${companyName} — Sales Commission & Incentive Slip (${result.monthStr || ""})*`,
    ``,
    `• *Salesperson:* ${result.repName || ""}`,
    `• *Target Achievement:* *${result.targetAchievementPct || 0}%* (${result.tierLabel || ""})`,
    `• *Commissionable Sales (${result.basisMode || "COLLECTED"}):* ${fmt("netEligibleSalesInr")} (Collection Eff: ${result.collectionEfficiencyPct || 100}%)`,
    `• *Slab Rate:* ${result.effectiveRatePct || 0}% (${fmt("baseCommissionInr")}) + Target Bonus ${fmt("acceleratorBonusEarnedInr")}`,
    result.deductionsInr > 0 ? `• *Deductions / Advance:* -${fmt("deductionsInr")}` : "",
    `• *Net Incentive Payout:* *${fmt("netPayoutInr")}*`,
    ``,
    `Calculated via FlowVerse-ERP · https://flowverse-erp.pages.dev`
  ].filter(Boolean).join("\n");
}

export function buildCommissionPayoutCsv(entries = []) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Month", "Salesperson", "Phone", "Basis", "Target (INR)", "Net Eligible Sales", "Achievement %", "Slab Rate %", "Base Commission", "Accelerator Bonus", "Deductions", "Net Payout (INR)", "Tier"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(entries) ? entries : []) {
    lines.push([
      r.monthStr, r.repName, r.repPhone || "", r.basisMode, Number(r.targetInr || 0).toFixed(2),
      Number(r.netEligibleSalesInr || 0).toFixed(2), r.targetAchievementPct, r.effectiveRatePct,
      Number(r.baseCommissionInr || 0).toFixed(2), Number(r.acceleratorBonusEarnedInr || 0).toFixed(2),
      Number(r.deductionsInr || 0).toFixed(2), Number(r.netPayoutInr || 0).toFixed(2), r.tierLabel
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 48C: Automated GST HSN/SAC Rate Finder (Offline Indian MSME Directory) ----
export const GST_HSN_SAC_DIRECTORY = [
  // FMCG, Grocery & Kirana
  { code: "100630", type: "HSN", gstRate: 5,  cessRate: 0, category: "Grocery & FMCG", desc: "Pre-packaged & Labelled Rice (Basmati / Non-Basmati)", keywordsHi: "चावल बासमती rice chawal kirana" },
  { code: "110100", type: "HSN", gstRate: 5,  cessRate: 0, category: "Grocery & FMCG", desc: "Pre-packaged Wheat Flour / Atta / Maida", keywordsHi: "आटा मैदा गेहूँ atta flour" },
  { code: "170199", type: "HSN", gstRate: 5,  cessRate: 0, category: "Grocery & FMCG", desc: "Refined Sugar / Chini", keywordsHi: "चीनी शक्कर sugar chini" },
  { code: "151219", type: "HSN", gstRate: 5,  cessRate: 0, category: "Grocery & FMCG", desc: "Edible Refined Sunflower / Mustard / Groundnut Oil", keywordsHi: "तेल सरसों रिफाइंड oil tel edible" },
  { code: "040110", type: "HSN", gstRate: 0,  cessRate: 0, category: "Grocery & FMCG", desc: "Fresh Milk & Curd (Unpackaged / Exempt)", keywordsHi: "दूध दही milk curd doodh" },
  { code: "040510", type: "HSN", gstRate: 12, cessRate: 0, category: "Grocery & FMCG", desc: "Butter, Ghee & Dairy Spreads", keywordsHi: "मक्खन घी butter ghee dairy" },
  { code: "090230", type: "HSN", gstRate: 5,  cessRate: 0, category: "Grocery & FMCG", desc: "Packaged Tea Leaves & Masala Chai", keywordsHi: "चाय पत्ती tea chai" },
  { code: "190531", type: "HSN", gstRate: 18, cessRate: 0, category: "Grocery & FMCG", desc: "Sweet Biscuits, Cookies & Bakery Cakes", keywordsHi: "बिस्कुट केक बेकरी biscuits cake cookies" },
  { code: "210690", type: "HSN", gstRate: 12, cessRate: 0, category: "Grocery & FMCG", desc: "Namkeen, Bhujia, Mixture & Ready Snacks", keywordsHi: "नमकीन भुजिया स्नैक्स namkeen snacks" },
  { code: "340111", type: "HSN", gstRate: 18, cessRate: 0, category: "Grocery & FMCG", desc: "Bath Soap, Handwash & Toiletries", keywordsHi: "साबुन soap detergent toiletries" },
  { code: "340220", type: "HSN", gstRate: 18, cessRate: 0, category: "Grocery & FMCG", desc: "Washing Powder & Liquid Detergent", keywordsHi: "डिटर्जेंट सर्फ़ washing powder" },
  { code: "220210", type: "HSN", gstRate: 28, cessRate: 12, category: "Grocery & FMCG", desc: "Aerated Soft Drinks & Carbonated Beverages (28% + 12% Cess)", keywordsHi: "कोल्ड ड्रिंक सोडा soft drink cola beverage" },
  // Construction, Hardware & Infra (BuildFlow / StockFlow)
  { code: "252329", type: "HSN", gstRate: 28, cessRate: 0, category: "Construction & Hardware", desc: "Portland Cement (OPC / PPC / White Cement)", keywordsHi: "सीमेंट cement opc ppc construction" },
  { code: "721420", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "TMT Steel Bars, Rods & Iron Rebars", keywordsHi: "सरिया लोहा स्टील tmt steel iron rebar" },
  { code: "690721", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "Vitrified & Ceramic Floor / Wall Tiles", keywordsHi: "टाइल्स tiles ceramic marble" },
  { code: "320890", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "Paints, Primers, Distemper & Varnishes", keywordsHi: "पेंट प्राइमर पुट्टी paint varnish" },
  { code: "391723", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "PVC / CPVC Plumbing Pipes & Fittings", keywordsHi: "पाइप प्लंबिंग pvc cpvc pipe fittings" },
  { code: "854449", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "Insulated Electrical Wires, Cables & Switchgear", keywordsHi: "तार केबल बिजली wire cable electrical" },
  { code: "441231", type: "HSN", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "Plywood, Blockboard, MDF & Laminates", keywordsHi: "प्लाईवुड लकड़ी plywood laminate wood" },
  { code: "251710", type: "HSN", gstRate: 5,  cessRate: 0, category: "Construction & Hardware", desc: "Crushed Stone Aggregate, Grit & River Sand", keywordsHi: "गिट्टी रेत बजरी sand aggregate stone" },
  { code: "995411", type: "SAC", gstRate: 18, cessRate: 0, category: "Construction & Hardware", desc: "Works Contract / Civil Construction & EPC Services", keywordsHi: "ठेकेदारी निर्माण works contract construction civil" },
  // Electronics, Mobiles & IT
  { code: "851713", type: "HSN", gstRate: 18, cessRate: 0, category: "Electronics & IT", desc: "Smartphones & Mobile Handsets", keywordsHi: "मोबाइल फ़ोन smartphone mobile phone" },
  { code: "847130", type: "HSN", gstRate: 18, cessRate: 0, category: "Electronics & IT", desc: "Laptops, Tablets & Portable Computers", keywordsHi: "लैपटॉप टैबलेट कंप्यूटर laptop tablet computer" },
  { code: "850440", type: "HSN", gstRate: 18, cessRate: 0, category: "Electronics & IT", desc: "UPS, Inverters, Chargers & Power Adapters", keywordsHi: "इनवर्टर चार्जर यूपीएस inverter ups charger" },
  { code: "841510", type: "HSN", gstRate: 28, cessRate: 0, category: "Electronics & IT", desc: "Split & Window Air Conditioners (AC)", keywordsHi: "एसी कूलर air conditioner ac" },
  { code: "853950", type: "HSN", gstRate: 12, cessRate: 0, category: "Electronics & IT", desc: "LED Bulbs, Tube Lights & Fixtures", keywordsHi: "एलईडी बल्ब लाइट led bulb light" },
  // Pharma & Healthcare
  { code: "300490", type: "HSN", gstRate: 12, cessRate: 0, category: "Pharma & Healthcare", desc: "Allopathic Medicines, Tablets & Syrups (General)", keywordsHi: "दवाई गोली सिरप medicine pharma tablet syrup" },
  { code: "300420", type: "HSN", gstRate: 5,  cessRate: 0, category: "Pharma & Healthcare", desc: "Life-Saving Drugs, Insulin & Essential Vaccines", keywordsHi: "इंसुलिन वैक्सीन insulin vaccine life saving" },
  { code: "901890", type: "HSN", gstRate: 12, cessRate: 0, category: "Pharma & Healthcare", desc: "Medical Instruments, BP Monitors & Diagnostics", keywordsHi: "मेडिकल उपकरण medical device bp monitor" },
  // Textiles, Apparel & Footwear
  { code: "610910", type: "HSN", gstRate: 5,  cessRate: 0, category: "Apparel & Footwear", desc: "Readymade Cotton Garments / T-Shirts (Sale Value ≤ ₹1,000)", keywordsHi: "कपड़ा टीशर्ट गारमेंट्स garment tshirt cotton apparel" },
  { code: "620442", type: "HSN", gstRate: 12, cessRate: 0, category: "Apparel & Footwear", desc: "Readymade Apparel & Garments (Sale Value > ₹1,000)", keywordsHi: "सूट साड़ी कपड़ा dress apparel garment above 1000" },
  { code: "640419", type: "HSN", gstRate: 12, cessRate: 0, category: "Apparel & Footwear", desc: "Footwear, Shoes & Sandals (All Price Slabs)", keywordsHi: "जूते चप्पल footwear shoes sandals" },
  // Restaurant, Hospitality & F&B
  { code: "996331", type: "SAC", gstRate: 5,  cessRate: 0, category: "Restaurant & Hospitality", desc: "Restaurant / Cafe Food Service (5% Without ITC)", keywordsHi: "रेस्टोरेंट खाना होटल कैफे restaurant cafe food dining" },
  { code: "996332", type: "SAC", gstRate: 18, cessRate: 0, category: "Restaurant & Hospitality", desc: "Outdoor Catering / Banquet / Specified Hotel Restaurant (18% With ITC)", keywordsHi: "केटरिंग बैंक्वेट catering banquet hotel" },
  // Software, SaaS, AMC, Logistics & Business Services
  { code: "998314", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "SaaS, Cloud ERP, IT Software & Web Development Services", keywordsHi: "सॉफ़्टवेयर सास क्लाउड software saas erp it" },
  { code: "998719", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "Annual Maintenance Contract (AMC) & Equipment Repair", keywordsHi: "एएमसी मरम्मत amc maintenance repair service" },
  { code: "996511", type: "SAC", gstRate: 5,  cessRate: 0, category: "Services & Logistics", desc: "Goods Transport Agency (GTA) Road Freight (5% RCM / No ITC)", keywordsHi: "ट्रांसपोर्ट भाड़ा किराया transport freight gta logistics" },
  { code: "996729", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "Warehousing, Cold Storage & Logistics Handling", keywordsHi: "गोदाम स्टोरेज warehouse storage godown" },
  { code: "998221", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "Accounting, Auditing, CA & Tax Consultancy Services", keywordsHi: "अकाउंटिंग सीए ऑडिट accounting ca audit tax" },
  { code: "998361", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "Advertising, Digital Marketing & Creative Agency Services", keywordsHi: "विज्ञापन मार्केटिंग advertising marketing agency" },
  { code: "997212", type: "SAC", gstRate: 18, cessRate: 0, category: "Services & Logistics", desc: "Commercial Office / Shop Renting & Leasing", keywordsHi: "दुकान किराया rent commercial lease" },
  { code: "481910", type: "HSN", gstRate: 12, cessRate: 0, category: "Packaging & Stationery", desc: "Corrugated Cardboard Boxes & Cartons (Reduced to 12%)", keywordsHi: "कार्टन बॉक्स पैकेजिंग carton box packaging" },
  { code: "490110", type: "HSN", gstRate: 0,  cessRate: 0, category: "Packaging & Stationery", desc: "Printed Books, Educational Textbooks (Exempt 0%)", keywordsHi: "किताबें पुस्तकें books textbook exempt" },
  { code: "480256", type: "HSN", gstRate: 12, cessRate: 0, category: "Packaging & Stationery", desc: "A4 Printing Paper, Thermal Billing Rolls & Stationery", keywordsHi: "पेपर बिल रोल स्टेशनरी paper thermal roll stationery" }
];

export function searchGstHsnSac({
  query = "",
  category = "ALL",
  rateFilter = "ALL",
  atoCategory = "ATO_LT_10L"
} = {}) {
  const q = String(query || "").trim().toLowerCase();
  const cat = String(category || "ALL").trim();
  const rf = String(rateFilter || "ALL").trim();
  const atoKey = normalizeAtoCategoryKey(atoCategory);
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[atoKey];
  const minDigitsRequired = atoMeta?.eInvoiceMandatory ? 6 : 4;
  const digitGuidance = minDigitsRequired === 6
    ? "AATO > ₹5 Cr: 6-digit HSN/SAC is MANDATORY on all B2B & B2C GST invoices (Notification 78/2020-CT)."
    : "AATO ≤ ₹5 Cr: 4-digit HSN/SAC is mandatory on B2B invoices (optional on B2C); 6-digit codes below exceed compliance.";

  const matches = GST_HSN_SAC_DIRECTORY.filter((item) => {
    if (cat !== "ALL" && item.category !== cat) return false;
    if (rf !== "ALL" && String(item.gstRate) !== rf) return false;
    if (!q) return true;
    const hay = `${item.code} ${item.type} ${item.category} ${item.desc} ${item.keywordsHi}`.toLowerCase();
    return q.split(/\s+/).filter(Boolean).every((tok) => hay.includes(tok));
  }).map((item) => {
    const half = Math.round((item.gstRate / 2) * 100) / 100;
    return {
      ...item,
      cgstRate: half,
      sgstRate: half,
      igstRate: item.gstRate,
      recommendedCode: minDigitsRequired === 6 ? item.code : item.code.slice(0, 4),
      meetsAtoDigits: item.code.length >= minDigitsRequired
    };
  });

  return {
    totalDirectoryCount: GST_HSN_SAC_DIRECTORY.length,
    matchCount: matches.length,
    minDigitsRequired,
    digitGuidance,
    results: matches
  };
}

// ===== v66.0 PHASE 49: JOB-WORK & MANUFACTURING BOM COSTING, PDC / CHEQUE MATURITY TRACKER & MULTI-GSTIN GSTR-1 =====
export const BOM_COSTING_LOG_KEY_PREFIX = "fv_bom_costing_v49_";
export const PDC_REGISTRY_KEY_PREFIX = "fv_pdc_registry_v49_";
export const MULTI_GSTIN_PROFILES_KEY_PREFIX = "fv_multi_gstin_profiles_v49_";

// ---- Phase 49A: 1-Tap Job-Work & Manufacturing BOM Costing Sheet ----
export function parseBomComponentsText(rawText = "") {
  const txt = String(rawText || "").trim();
  if (!txt) return [];
  if (txt.startsWith("[")) {
    try {
      const arr = JSON.parse(txt);
      if (Array.isArray(arr)) {
        return arr
          .map((x) => ({
            material: String(x.material || x.name || x.item || "").trim(),
            qtyPerUnit: Math.max(0, Number(x.qtyPerUnit ?? x.qty ?? 0)),
            unit: String(x.unit || "KG").trim().toUpperCase(),
            rateInr: Math.max(0, Number(x.rateInr ?? x.rate ?? 0)),
            scrapPct: Math.min(50, Math.max(0, Number(x.scrapPct ?? x.wastagePct ?? 0)))
          }))
          .filter((x) => x.material && x.qtyPerUnit > 0);
      }
    } catch {}
  }

  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = [];
  const num = (v) => {
    const n = Number(String(v || "0").replace(/[₹,%\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && (low.includes("material") || low.includes("component")) && low.includes("qty")) continue;
    const cols = lines[i].includes("|")
      ? lines[i].split("|").map((s) => s.trim())
      : lines[i].includes("\t")
      ? lines[i].split("\t").map((s) => s.trim())
      : splitCsvLineSimple(lines[i]);
    if (cols.length < 3) continue;
    let material = "";
    let qtyPerUnit = 0;
    let unit = "NOS";
    let rateInr = 0;
    let scrapPct = 0;
    if (cols.length >= 5) {
      material = String(cols[0] || "").trim();
      qtyPerUnit = Math.max(0, num(cols[1]));
      unit = String(cols[2] || "NOS").trim().toUpperCase();
      rateInr = Math.max(0, num(cols[3]));
      scrapPct = Math.min(50, Math.max(0, num(cols[4])));
    } else if (cols.length === 4) {
      material = String(cols[0] || "").trim();
      qtyPerUnit = Math.max(0, num(cols[1]));
      unit = String(cols[2] || "NOS").trim().toUpperCase();
      rateInr = Math.max(0, num(cols[3]));
    } else {
      material = String(cols[0] || "").trim();
      qtyPerUnit = Math.max(0, num(cols[1]));
      rateInr = Math.max(0, num(cols[2]));
    }
    if (material && qtyPerUnit > 0) {
      out.push({ material, qtyPerUnit, unit, rateInr, scrapPct });
    }
  }
  return out;
}

export function computeBomJobWorkCosting({
  productName = "Finished Product",
  skuCode = "FG-001",
  batchQty = 1,
  unitLabel = "NOS",
  components = [],
  jobWorkChargesInr = 0,
  packagingPerUnitInr = 0,
  overheadPct = 0,
  targetMarginPct = 20,
  gstRate = 18
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const safeBatchQty = Math.max(1, r2(batchQty || 1));
  const safeJobWork = Math.max(0, r2(jobWorkChargesInr || 0));
  const safePackPerUnit = Math.max(0, r2(packagingPerUnitInr || 0));
  const safeOverheadPct = Math.min(100, Math.max(0, Number(overheadPct || 0)));
  const safeMarginPct = Math.min(80, Math.max(0, Number(targetMarginPct ?? 20)));
  const safeGstRate = Math.min(28, Math.max(0, Number(gstRate ?? 18)));

  let baseMaterialBatchInr = 0;
  let scrapLossBatchInr = 0;
  const lines = [];

  for (const c of Array.isArray(components) ? components : []) {
    if (!c || !String(c.material || "").trim()) continue;
    const qPer = Math.max(0, Number(c.qtyPerUnit || 0));
    const rate = Math.max(0, Number(c.rateInr || 0));
    const scrapPct = Math.min(50, Math.max(0, Number(c.scrapPct || 0)));
    const netQtyBatch = r2(qPer * safeBatchQty);
    const grossQtyBatch = r2(netQtyBatch * (1 + scrapPct / 100));
    const scrapQtyBatch = r2(grossQtyBatch - netQtyBatch);
    const baseCostBatch = r2(netQtyBatch * rate);
    const scrapCostBatch = r2(scrapQtyBatch * rate);
    const totalCostBatch = r2(baseCostBatch + scrapCostBatch);

    baseMaterialBatchInr += baseCostBatch;
    scrapLossBatchInr += scrapCostBatch;
    lines.push({
      material: String(c.material).trim(),
      unit: String(c.unit || "NOS").trim().toUpperCase(),
      qtyPerUnit: r2(qPer),
      scrapPct,
      netQtyBatch,
      grossQtyBatch,
      rateInr: r2(rate),
      scrapCostBatchInr: scrapCostBatch,
      totalCostBatchInr: totalCostBatch,
      costPerUnitInr: r2(totalCostBatch / safeBatchQty)
    });
  }

  const rawMaterialBatchInr = r2(baseMaterialBatchInr + scrapLossBatchInr);
  const packagingBatchInr = r2(safePackPerUnit * safeBatchQty);
  const primeCostBatchInr = r2(rawMaterialBatchInr + safeJobWork + packagingBatchInr);
  const overheadBatchInr = r2((primeCostBatchInr * safeOverheadPct) / 100);
  const totalBatchCostInr = r2(primeCostBatchInr + overheadBatchInr);
  const costPerUnitInr = r2(totalBatchCostInr / safeBatchQty);

  // Target gross margin pricing: Selling = Cost / (1 - Margin%)
  const recommendedPriceExGstInr = safeMarginPct > 0
    ? r2(costPerUnitInr / (1 - safeMarginPct / 100))
    : costPerUnitInr;
  const profitPerUnitInr = r2(recommendedPriceExGstInr - costPerUnitInr);
  const totalBatchProfitInr = r2(profitPerUnitInr * safeBatchQty);
  const gstPerUnitInr = r2((recommendedPriceExGstInr * safeGstRate) / 100);
  const finalPriceInclGstInr = r2(recommendedPriceExGstInr + gstPerUnitInr);
  const markupPct = costPerUnitInr > 0 ? Math.round((profitPerUnitInr / costPerUnitInr) * 1000) / 10 : 0;

  return {
    productName: String(productName || "Finished Product").trim(),
    skuCode: String(skuCode || "FG-001").trim().toUpperCase(),
    batchQty: safeBatchQty,
    unitLabel: String(unitLabel || "NOS").trim().toUpperCase(),
    lineCount: lines.length,
    lines,
    baseMaterialBatchInr: r2(baseMaterialBatchInr),
    scrapLossBatchInr: r2(scrapLossBatchInr),
    rawMaterialBatchInr,
    jobWorkChargesInr: safeJobWork,
    packagingPerUnitInr: safePackPerUnit,
    packagingBatchInr,
    primeCostBatchInr,
    overheadPct: safeOverheadPct,
    overheadBatchInr,
    totalBatchCostInr,
    costPerUnitInr,
    targetMarginPct: safeMarginPct,
    markupPct,
    recommendedPriceExGstInr,
    profitPerUnitInr,
    totalBatchProfitInr,
    gstRate: safeGstRate,
    gstPerUnitInr,
    finalPriceInclGstInr,
    itc04Note: "Under CGST Sec 143 / Form ITC-04, inputs sent to a job-worker should generally be returned or supplied within 1 year (3 years for capital goods)."
  };
}

export function buildBomCostingPrintableHtml({ companyName = "FlowVerse Business", costing = {} } = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const rowsHtml = (Array.isArray(costing.lines) ? costing.lines : [])
    .map(
      (l) => `<tr><td>${escapeHtml(l.material)}</td><td class="num">${l.qtyPerUnit} ${escapeHtml(l.unit)}</td><td class="num">${l.scrapPct}%</td><td class="num">${l.grossQtyBatch} ${escapeHtml(l.unit)}</td><td class="num">${inr(l.rateInr)}</td><td class="num">${inr(l.totalCostBatchInr)}</td></tr>`
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>BOM Costing Sheet — ${escapeHtml(costing.productName || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:14px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:800}
.note{background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px 12px;font-size:11.5px;margin-top:12px}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(38, "light")}<div><h2 style="margin:0;">BOM &amp; JOB-WORK COSTING SHEET</h2><div style="font-size:12px;color:#475569;">${escapeHtml(companyName)} · ${escapeHtml(costing.productName || "")} (${escapeHtml(costing.skuCode || "")})</div></div></div>
  <div style="text-align:right;font-size:12px;">Batch Size: <strong>${escapeHtml(String(costing.batchQty || 1))} ${escapeHtml(costing.unitLabel || "NOS")}</strong><br>Cost / Unit: <strong>${inr(costing.costPerUnitInr)}</strong><br>Suggested MRP (incl. GST): <strong>${inr(costing.finalPriceInclGstInr)}</strong></div>
</div>
<table>
  <thead><tr><th>Raw Material / Input</th><th class="num">Qty / Unit</th><th class="num">Scrap %</th><th class="num">Batch Req.</th><th class="num">Rate</th><th class="num">Batch Cost (₹)</th></tr></thead>
  <tbody>
    ${rowsHtml || '<tr><td colspan="6">No BOM components listed.</td></tr>'}
    <tr><td colspan="5">Raw Material Subtotal (Incl. Scrap Loss: ${inr(costing.scrapLossBatchInr)})</td><td class="num">${inr(costing.rawMaterialBatchInr)}</td></tr>
    <tr><td colspan="5">Job-Work / Conversion Charges</td><td class="num">${inr(costing.jobWorkChargesInr)}</td></tr>
    <tr><td colspan="5">Packaging (${inr(costing.packagingPerUnitInr)} / unit)</td><td class="num">${inr(costing.packagingBatchInr)}</td></tr>
    <tr><td colspan="5">Factory Overhead (${costing.overheadPct || 0}% on Prime Cost)</td><td class="num">${inr(costing.overheadBatchInr)}</td></tr>
    <tr class="tot"><td colspan="5">TOTAL BATCH COST (${escapeHtml(String(costing.batchQty || 1))} ${escapeHtml(costing.unitLabel || "NOS")}) · UNIT COST: ${inr(costing.costPerUnitInr)}</td><td class="num">${inr(costing.totalBatchCostInr)}</td></tr>
    <tr><td colspan="5">Target Gross Margin (${costing.targetMarginPct || 0}% · Markup ${costing.markupPct || 0}%) → Ex-GST Selling / Unit</td><td class="num"><strong>${inr(costing.recommendedPriceExGstInr)}</strong></td></tr>
    <tr><td colspan="5">Final Selling Price / Unit Incl. ${costing.gstRate || 0}% GST (${inr(costing.gstPerUnitInr)} GST)</td><td class="num"><strong>${inr(costing.finalPriceInclGstInr)}</strong></td></tr>
  </tbody>
</table>
<div class="note"><strong>Job-Work Compliance Note:</strong> ${escapeHtml(costing.itc04Note || "")}</div>
</body></html>`;
}

export function buildBomCostingCsv(costing = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [
    ["Product", "Batch Qty", "Line / Component", "Unit", "Qty/Unit", "Scrap %", "Gross Batch Qty", "Rate (INR)", "Batch Amount (INR)"],
    ...(Array.isArray(costing.lines) ? costing.lines : []).map((l) => [
      costing.productName || "", costing.batchQty || 1, l.material, l.unit, l.qtyPerUnit, l.scrapPct,
      l.grossQtyBatch, Number(l.rateInr || 0).toFixed(2), Number(l.totalCostBatchInr || 0).toFixed(2)
    ]),
    [costing.productName || "", costing.batchQty || 1, "Job-Work / Conversion Charges", "", "", "", "", "", Number(costing.jobWorkChargesInr || 0).toFixed(2)],
    [costing.productName || "", costing.batchQty || 1, "Packaging Cost", "", "", "", "", "", Number(costing.packagingBatchInr || 0).toFixed(2)],
    [costing.productName || "", costing.batchQty || 1, `Factory Overhead (${costing.overheadPct || 0}%)`, "", "", "", "", "", Number(costing.overheadBatchInr || 0).toFixed(2)],
    [costing.productName || "", costing.batchQty || 1, "TOTAL BATCH COST", "", "", "", "", "", Number(costing.totalBatchCostInr || 0).toFixed(2)],
    [costing.productName || "", 1, "COST PER UNIT", costing.unitLabel || "NOS", "", "", "", "", Number(costing.costPerUnitInr || 0).toFixed(2)],
    [costing.productName || "", 1, `SUGGESTED SELLING (Ex-GST, ${costing.targetMarginPct || 0}% Margin)`, costing.unitLabel || "NOS", "", "", "", "", Number(costing.recommendedPriceExGstInr || 0).toFixed(2)],
    [costing.productName || "", 1, `FINAL PRICE (Incl. ${costing.gstRate || 0}% GST)`, costing.unitLabel || "NOS", "", "", "", "", Number(costing.finalPriceInclGstInr || 0).toFixed(2)]
  ];
  return "\ufeff" + rows.map((r) => r.map(safe).join(",")).join("\r\n") + "\r\n";
}

// ---- Phase 49B: Automated PDC / Cheque Maturity Tracker ----
export function evaluatePdcMaturityTracker(cheques = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let inwardPendingInr = 0;
  let outwardPendingInr = 0;
  let dueWithin7dInr = 0;
  let bouncedInr = 0;
  let clearedInr = 0;
  let actionCount = 0;
  const rows = [];

  for (const c of Array.isArray(cheques) ? cheques : []) {
    if (!c || typeof c !== "object") continue;
    const direction = String(c.direction || "RECEIVED").toUpperCase() === "ISSUED" ? "ISSUED" : "RECEIVED";
    const status = ["PENDING", "DEPOSITED", "CLEARED", "BOUNCED", "CANCELLED"].includes(String(c.status || "PENDING").toUpperCase())
      ? String(c.status || "PENDING").toUpperCase()
      : "PENDING";
    const amountInr = Math.max(0, r2(c.amountInr ?? c.amount ?? 0));
    const chequeDate = isValidIsoDate(c.chequeDate) ? c.chequeDate : refToday;
    const staleDate = addCalendarDaysIso(chequeDate, 90);
    const daysUntilDue = diffIsoDays(refToday, chequeDate) ?? 0;

    let stage = status;
    let tone = "ok";
    let label = status;

    if (status === "CLEARED") {
      clearedInr += amountInr;
      label = "Cleared";
      tone = "ok";
    } else if (status === "CANCELLED") {
      label = "Cancelled";
      tone = "info";
    } else if (status === "BOUNCED") {
      bouncedInr += amountInr;
      actionCount += 1;
      label = direction === "RECEIVED" ? "BOUNCED (Sec 138 Follow-Up)" : "BOUNCED (Re-Issue Req)";
      tone = "error";
    } else if (status === "DEPOSITED") {
      if (direction === "RECEIVED") inwardPendingInr += amountInr;
      else outwardPendingInr += amountInr;
      label = "Deposited (Awaiting Clearing)";
      tone = "info";
    } else {
      if (direction === "RECEIVED") inwardPendingInr += amountInr;
      else outwardPendingInr += amountInr;

      if (daysUntilDue < -90) {
        stage = "STALE_RISK";
        label = `STALE (>90d · ${Math.abs(daysUntilDue)}d past)`;
        tone = "error";
        actionCount += 1;
      } else if (daysUntilDue < 0) {
        stage = "OVERDUE_DEPOSIT";
        label = `Deposit Due (${Math.abs(daysUntilDue)}d past)`;
        tone = "error";
        dueWithin7dInr += amountInr;
        actionCount += 1;
      } else if (daysUntilDue === 0) {
        stage = "MATURING_TODAY";
        label = "Matures TODAY";
        tone = "warn";
        dueWithin7dInr += amountInr;
        actionCount += 1;
      } else if (daysUntilDue <= 3) {
        stage = "MATURING_3D";
        label = `Matures in ${daysUntilDue}d`;
        tone = "warn";
        dueWithin7dInr += amountInr;
        actionCount += 1;
      } else if (daysUntilDue <= 7) {
        stage = "MATURING_7D";
        label = `Matures in ${daysUntilDue}d`;
        tone = "info";
        dueWithin7dInr += amountInr;
      } else {
        stage = "UPCOMING";
        label = `Due in ${daysUntilDue}d`;
        tone = "ok";
      }
    }

    rows.push({
      id: String(c.id || `pdc_${rows.length + 1}`),
      direction,
      status,
      stage,
      tone,
      label,
      partyName: String(c.partyName || "Party").trim(),
      partyPhone: String(c.partyPhone || "").trim(),
      bankName: String(c.bankName || "Bank").trim(),
      chequeNo: String(c.chequeNo || "").replace(/[^0-9A-Za-z-]/g, "").slice(0, 12),
      chequeDate,
      staleDate,
      daysUntilDue,
      amountInr,
      invoiceRef: String(c.invoiceRef || "").trim()
    });
  }

  const stageRank = { BOUNCED: 0, STALE_RISK: 1, OVERDUE_DEPOSIT: 2, MATURING_TODAY: 3, MATURING_3D: 4, MATURING_7D: 5, DEPOSITED: 6, UPCOMING: 7, CLEARED: 8, CANCELLED: 9 };
  rows.sort((a, b) => (stageRank[a.stage] ?? 9) - (stageRank[b.stage] ?? 9) || a.daysUntilDue - b.daysUntilDue);

  return {
    totalCount: rows.length,
    inwardPendingInr: r2(inwardPendingInr),
    outwardPendingInr: r2(outwardPendingInr),
    dueWithin7dInr: r2(dueWithin7dInr),
    bouncedInr: r2(bouncedInr),
    clearedInr: r2(clearedInr),
    actionCount,
    rows
  };
}

export function buildPdcReminderWhatsAppText({ companyName = "FlowVerse Business", cheque = {} } = {}) {
  const amtStr = `₹${Math.round(Number(cheque.amountInr || 0)).toLocaleString("en-IN")}`;
  if (cheque.status === "BOUNCED") {
    return [
      `Namaste ${cheque.partyName || "Partner"},`,
      `*Urgent Cheque Dishonour Notice* from *${companyName}*:`,
      `• Cheque No: *${cheque.chequeNo || ""}* (${cheque.bankName || "Bank"}) dated *${cheque.chequeDate || ""}* for *${amtStr}* has been returned unpaid.`,
      `Please arrange immediate UPI / NEFT settlement (or confirm re-presentation) today to keep your account active and avoid formal notice.`
    ].join("\n");
  }
  return [
    `Namaste ${cheque.partyName || "Partner"},`,
    `Friendly *PDC / Cheque Maturity Reminder* from *${companyName}*:`,
    `• Cheque No: *${cheque.chequeNo || ""}* (${cheque.bankName || "Bank"})`,
    `• Amount: *${amtStr}*${cheque.invoiceRef ? ` (Ref: ${cheque.invoiceRef})` : ""}`,
    `• Cheque Date: *${cheque.chequeDate || ""}* (${cheque.label || "Maturing"})`,
    `Kindly keep sufficient balance ready for smooth clearing. Thank you!`
  ].join("\n");
}

export function buildPdcRegisterCsv(evaluated = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Direction", "Status", "Maturity Stage", "Party Name", "Phone", "Bank", "Cheque No", "Cheque Date", "90d Stale Date", "Amount (INR)", "Invoice Ref"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(evaluated.rows) ? evaluated.rows : []) {
    lines.push([
      r.direction, r.status, r.stage, r.partyName, r.partyPhone || "", r.bankName,
      r.chequeNo, r.chequeDate, r.staleDate, Number(r.amountInr || 0).toFixed(2), r.invoiceRef || ""
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 49C: Multi-GSTIN Consolidated GSTR-1 Export ----
function normalizeGstStateCode2(rawVal) {
  const d = String(rawVal ?? "").replace(/\D/g, "").slice(0, 2);
  if (!d) return "";
  const n = Number(d);
  return n >= 1 && n <= 97 ? d.padStart(2, "0") : "";
}

export function parseMultiGstinVouchersText(rawText = "") {
  const txt = String(rawText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];
  if (txt.startsWith("[")) {
    try {
      const arr = JSON.parse(txt);
      if (Array.isArray(arr)) {
        return arr.map((x) => {
          const rawRate = x?.gstRate !== undefined && String(x.gstRate).trim() !== ""
            ? Number(x.gstRate)
            : (x?.rt !== undefined && String(x.rt).trim() !== "" ? Number(x.rt) : 18);
          return {
            branchGstin: String(x.branchGstin || x.sellerGstin || x.gstin || "").trim().toUpperCase(),
            invoiceNo: String(x.invoiceNo || x.inum || "").trim(),
            invoiceDate: String(x.invoiceDate || x.date || x.dt || "").trim().slice(0, 10),
            buyerGstin: String(x.buyerGstin || x.ctin || "").trim().toUpperCase(),
            buyerName: String(x.buyerName || x.customerName || "Customer").trim(),
            placeOfSupply: normalizeGstStateCode2(x.placeOfSupply ?? x.pos ?? ""),
            taxableInr: Math.max(0, Number.isFinite(Number(x.taxableInr ?? x.txval ?? 0)) ? Number(x.taxableInr ?? x.txval ?? 0) : 0),
            gstRate: Math.min(28, Math.max(0, Number.isFinite(rawRate) ? rawRate : 18)),
            hsnCode: String(x.hsnCode || x.hsn_sc || "998314").trim()
          };
        }).filter((x) => x.branchGstin && x.invoiceNo);
      }
    } catch {
      return [];
    }
  }

  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = [];
  const num = (v) => {
    const n = Number(String(v || "0").replace(/[₹,%\s]/g, ""));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && low.includes("gstin") && (low.includes("invoice") || low.includes("taxable"))) continue;
    const c = splitCsvLineSimple(lines[i]);
    if (c.length < 7) continue;
    const branchGstin = String(c[0] || "").trim().toUpperCase();
    const invoiceNo = String(c[1] || "").trim();
    if (!branchGstin || !invoiceNo) continue;
    const rawRateCell = c[7] !== undefined ? String(c[7]).trim() : "";
    const gstRateParsed = rawRateCell !== "" ? num(rawRateCell) : 18;
    out.push({
      branchGstin,
      invoiceNo,
      invoiceDate: String(c[2] || "").trim().slice(0, 10),
      buyerGstin: String(c[3] || "").trim().toUpperCase(),
      buyerName: String(c[4] || "Customer").trim(),
      placeOfSupply: normalizeGstStateCode2(c[5]) || normalizeGstStateCode2(branchGstin.slice(0, 2)),
      taxableInr: Math.max(0, num(c[6])),
      gstRate: Math.min(28, Math.max(0, gstRateParsed)),
      hsnCode: String(c[8] || "998314").trim()
    });
  }
  return out;
}

export function buildMultiGstinConsolidatedGstr1({
  monthStr = "",
  legalName = "FlowVerse Group",
  branchGstins = [],
  vouchers = []
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : getTodayIstIso().slice(0, 7);
  const [yr, mo] = cleanMonth.split("-");
  const fp = `${mo}${yr}`;

  const registeredSet = new Set();
  for (const bg of Array.isArray(branchGstins) ? branchGstins : []) {
    const g = String(typeof bg === "string" ? bg : bg?.gstin || "").trim().toUpperCase();
    if (isStrictValidGstin(g)) registeredSet.add(g);
  }
  const branchBuckets = new Map();
  const invalidEntries = [];
  let interBranchTransferCount = 0;
  let interBranchValueInr = 0;

  const ensureBranch = (gstin) => {
    if (!branchBuckets.has(gstin)) {
      branchBuckets.set(gstin, {
        gstin,
        stateCode: gstin.slice(0, 2),
        pan: gstin.slice(2, 12),
        b2bCount: 0,
        b2clCount: 0,
        b2csCount: 0,
        interBranchCount: 0,
        taxableInr: 0,
        igstInr: 0,
        cgstInr: 0,
        sgstInr: 0,
        totalValueInr: 0,
        b2bByCtin: new Map(),
        b2clByPos: new Map(),
        b2csMap: new Map(),
        hsnMap: new Map()
      });
    }
    return branchBuckets.get(gstin);
  };

  for (const g of registeredSet) ensureBranch(g);

  for (const v of Array.isArray(vouchers) ? vouchers : []) {
    const sGstin = String(v?.branchGstin || "").trim().toUpperCase();
    if (!isStrictValidGstin(sGstin)) {
      invalidEntries.push({ invoiceNo: v?.invoiceNo || "", reason: `Invalid branch GSTIN: ${sGstin || "(blank)"}` });
      continue;
    }
    const dt = String(v?.invoiceDate || "").slice(0, 10);
    if (dt && !dt.startsWith(cleanMonth)) continue;

    const br = ensureBranch(sGstin);
    const bGstin = String(v?.buyerGstin || "").trim().toUpperCase();
    const hasValidBuyerGstin = isStrictValidGstin(bGstin);
    const pos = normalizeGstStateCode2(v?.placeOfSupply) || (hasValidBuyerGstin ? bGstin.slice(0, 2) : br.stateCode);
    const isInter = pos !== br.stateCode;
    const taxable = r2(v?.taxableInr || 0);
    const rate = Math.min(28, Math.max(0, Number.isFinite(Number(v?.gstRate ?? 18)) ? Number(v?.gstRate ?? 18) : 18));
    const taxTotal = r2((taxable * rate) / 100);
    const igst = isInter ? taxTotal : 0;
    const cgst = isInter ? 0 : r2(taxTotal / 2);
    const sgst = isInter ? 0 : r2(taxTotal - cgst);
    const invVal = r2(taxable + igst + cgst + sgst);

    br.taxableInr = r2(br.taxableInr + taxable);
    br.igstInr = r2(br.igstInr + igst);
    br.cgstInr = r2(br.cgstInr + cgst);
    br.sgstInr = r2(br.sgstInr + sgst);
    br.totalValueInr = r2(br.totalValueInr + invVal);

    const hsnKey = `${String(v?.hsnCode || "998314").trim()}::${rate}`;
    const h = br.hsnMap.get(hsnKey) || { hsn_sc: String(v?.hsnCode || "998314").trim(), rt: rate, txval: 0, iamt: 0, camt: 0, samt: 0 };
    h.txval = r2(h.txval + taxable);
    h.iamt = r2(h.iamt + igst);
    h.camt = r2(h.camt + cgst);
    h.samt = r2(h.samt + sgst);
    br.hsnMap.set(hsnKey, h);

    if (hasValidBuyerGstin) {
      br.b2bCount += 1;
      const isDistinctPersonSamePan = bGstin !== sGstin && bGstin.slice(2, 12) === br.pan;
      if (isDistinctPersonSamePan) {
        br.interBranchCount += 1;
        interBranchTransferCount += 1;
        interBranchValueInr = r2(interBranchValueInr + taxable);
      }
      if (!br.b2bByCtin.has(bGstin)) br.b2bByCtin.set(bGstin, []);
      br.b2bByCtin.get(bGstin).push({
        inum: String(v?.invoiceNo || "").trim(),
        idt: dt ? dt.split("-").reverse().join("-") : `01-${mo}-${yr}`,
        val: invVal,
        pos,
        rchrg: "N",
        inv_typ: "R",
        interBranchDistinctPerson: isDistinctPersonSamePan,
        itms: [{ num: 1, itm_det: { rt: rate, txval: taxable, iamt: igst, camt: cgst, samt: sgst } }]
      });
    } else if (isInter && invVal > 100000) {
      // Inter-state B2C invoice > ₹1 lakh (B2CL threshold effective Nov 1, 2024)
      br.b2clCount += 1;
      if (!br.b2clByPos.has(pos)) br.b2clByPos.set(pos, []);
      br.b2clByPos.get(pos).push({
        inum: String(v?.invoiceNo || "").trim(),
        idt: dt ? dt.split("-").reverse().join("-") : `01-${mo}-${yr}`,
        val: invVal,
        itms: [{ num: 1, itm_det: { rt: rate, txval: taxable, iamt: igst } }]
      });
    } else {
      br.b2csCount += 1;
      const b2csKey = `${pos}::${rate}::${isInter ? "INTER" : "INTRA"}`;
      const row = br.b2csMap.get(b2csKey) || { sply_ty: isInter ? "INTER" : "INTRA", pos, typ: "OE", rt: rate, txval: 0, iamt: 0, camt: 0, samt: 0 };
      row.txval = r2(row.txval + taxable);
      row.iamt = r2(row.iamt + igst);
      row.camt = r2(row.camt + cgst);
      row.samt = r2(row.samt + sgst);
      br.b2csMap.set(b2csKey, row);
    }
  }

  let totalTaxableInr = 0;
  let totalIgstInr = 0;
  let totalCgstInr = 0;
  let totalSgstInr = 0;
  let grandTotalInr = 0;
  const branchSummaries = [];
  const perGstinPayloads = {};

  for (const br of branchBuckets.values()) {
    totalTaxableInr = r2(totalTaxableInr + br.taxableInr);
    totalIgstInr = r2(totalIgstInr + br.igstInr);
    totalCgstInr = r2(totalCgstInr + br.cgstInr);
    totalSgstInr = r2(totalSgstInr + br.sgstInr);
    grandTotalInr = r2(grandTotalInr + br.totalValueInr);

    branchSummaries.push({
      gstin: br.gstin,
      stateCode: br.stateCode,
      pan: br.pan,
      b2bCount: br.b2bCount,
      b2clCount: br.b2clCount,
      b2csCount: br.b2csCount,
      interBranchCount: br.interBranchCount,
      taxableInr: br.taxableInr,
      igstInr: br.igstInr,
      cgstInr: br.cgstInr,
      sgstInr: br.sgstInr,
      totalValueInr: br.totalValueInr
    });

    perGstinPayloads[br.gstin] = {
      gstin: br.gstin,
      fp,
      gt: br.totalValueInr,
      b2b: [...br.b2bByCtin.entries()].map(([ctin, inv]) => ({ ctin, inv })),
      b2cl: [...br.b2clByPos.entries()].map(([pos, inv]) => ({ pos, inv })),
      b2cs: [...br.b2csMap.values()],
      hsn: { data: [...br.hsnMap.values()] }
    };
  }

  branchSummaries.sort((a, b) => b.totalValueInr - a.totalValueInr);

  return {
    legalName: String(legalName || "FlowVerse Group").trim(),
    monthStr: cleanMonth,
    returnPeriodFp: fp,
    gstinCount: branchSummaries.length,
    interBranchTransferCount,
    interBranchValueInr,
    invalidCount: invalidEntries.length,
    invalidEntries,
    totalTaxableInr,
    totalIgstInr,
    totalCgstInr,
    totalSgstInr,
    grandTotalInr,
    branchSummaries,
    perGstinPayloads
  };
}

export function buildMultiGstinGstr1Csv(consolidated = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Return Period (FP)", "Branch GSTIN", "State Code", "B2B Inv", "B2CL Inv", "B2CS Inv", "Inter-Branch Transfers", "Taxable Value (INR)", "IGST (INR)", "CGST (INR)", "SGST (INR)", "Total Value (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const b of Array.isArray(consolidated.branchSummaries) ? consolidated.branchSummaries : []) {
    lines.push([
      consolidated.returnPeriodFp || "", b.gstin, b.stateCode, b.b2bCount, b.b2clCount, b.b2csCount, b.interBranchCount,
      Number(b.taxableInr || 0).toFixed(2), Number(b.igstInr || 0).toFixed(2),
      Number(b.cgstInr || 0).toFixed(2), Number(b.sgstInr || 0).toFixed(2),
      Number(b.totalValueInr || 0).toFixed(2)
    ].map(safe).join(","));
  }
  lines.push([
    consolidated.returnPeriodFp || "", "GROUP CONSOLIDATED TOTAL", "", "", "", "", consolidated.interBranchTransferCount || 0,
    Number(consolidated.totalTaxableInr || 0).toFixed(2), Number(consolidated.totalIgstInr || 0).toFixed(2),
    Number(consolidated.totalCgstInr || 0).toFixed(2), Number(consolidated.totalSgstInr || 0).toFixed(2),
    Number(consolidated.grandTotalInr || 0).toFixed(2)
  ].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 MEGA-RELEASE: PHASES 50, 51 & 52 (9 PURE DETERMINISTIC ENGINES) =====
export const FIXED_ASSETS_KEY_PREFIX = "fv_fixed_assets_v50_";
export const TDS_LEDGER_KEY_PREFIX = "fv_tds_ledger_v50_";
export const QUOTES_HUB_KEY_PREFIX = "fv_quotes_hub_v50_";
export const POD_LR_KEY_PREFIX = "fv_pod_lr_v51_";
export const WARRANTY_SERIAL_KEY_PREFIX = "fv_warranty_serial_v51_";
export const PTP_CALENDAR_KEY_PREFIX = "fv_ptp_calendar_v51_";

// ==============================================================================
// PHASE 50A: 1-Tap Fixed-Asset & Depreciation Register (WDV / SLM)
// ==============================================================================
export const FIXED_ASSET_BLOCKS = {
  COMPUTERS_IT:     { id: "COMPUTERS_IT",     label: "Computers, Laptops & Software (40% IT WDV)", defaultRatePct: 40 },
  PLANT_MACHINERY:  { id: "PLANT_MACHINERY",  label: "Plant, Machinery & Equipment (15% IT WDV)",  defaultRatePct: 15 },
  FURNITURE_FIX:    { id: "FURNITURE_FIX",    label: "Furniture & Fixtures (10% IT WDV)",          defaultRatePct: 10 },
  VEHICLES_MOTOR:   { id: "VEHICLES_MOTOR",   label: "Motor Vehicles & Delivery Vans (15% IT WDV)", defaultRatePct: 15 },
  BUILDING_OFFICE:  { id: "BUILDING_OFFICE",  label: "Office / Godown Building (10% IT WDV)",      defaultRatePct: 10 }
};

export function computeFixedAssetRegister({
  assets = [],
  fyStartIso = "2026-04-01",
  fyEndIso = "2027-03-31"
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const fStart = isValidIsoDate(fyStartIso) ? fyStartIso : "2026-04-01";
  const fEnd = isValidIsoDate(fyEndIso) ? fyEndIso : "2027-03-31";
  const totalFyDays = Math.max(1, (diffIsoDays(fStart, fEnd) ?? 364) + 1);

  let totalCostInr = 0;
  let totalOpeningWdvInr = 0;
  let totalDepreciationInr = 0;
  let totalClosingWdvInr = 0;
  const rows = [];

  for (const a of Array.isArray(assets) ? assets : []) {
    if (!a || typeof a !== "object") continue;
    const blockMeta = FIXED_ASSET_BLOCKS[String(a.blockId || "PLANT_MACHINERY").toUpperCase()] || FIXED_ASSET_BLOCKS.PLANT_MACHINERY;
    const method = String(a.method || "WDV").toUpperCase() === "SLM" ? "SLM" : "WDV";
    const costInr = Math.max(0, r2(a.costInr ?? a.purchaseCostInr ?? 0));
    if (!(costInr > 0)) continue;
    const openingWdvInr = a.openingWdvInr !== undefined && a.openingWdvInr !== "" && Number(a.openingWdvInr) > 0
      ? Math.min(costInr, r2(a.openingWdvInr))
      : costInr;
    const salvageInr = Math.min(openingWdvInr, Math.max(0, r2(a.salvageInr ?? 0)));
    const ratePct = Math.min(100, Math.max(0, Number(a.ratePct ?? blockMeta.defaultRatePct)));
    const putToUseIso = isValidIsoDate(a.putToUseDate) ? a.putToUseDate : fStart;

    let activeDays = totalFyDays;
    let halfYearApplied = false;
    if (putToUseIso > fEnd) {
      activeDays = 0;
    } else if (putToUseIso > fStart) {
      activeDays = Math.max(1, (diffIsoDays(putToUseIso, fEnd) ?? 0) + 1);
      if (method === "WDV" && activeDays < 180) {
        halfYearApplied = true;
      }
    }

    let depInr = 0;
    if (activeDays > 0) {
      if (method === "SLM") {
        const depreciable = Math.max(0, costInr - salvageInr);
        const annualDep = (depreciable * ratePct) / 100;
        depInr = r2(annualDep * (activeDays / totalFyDays));
        depInr = Math.min(depInr, Math.max(0, r2(openingWdvInr - salvageInr)));
      } else {
        const effRate = halfYearApplied ? ratePct / 2 : ratePct;
        depInr = r2((openingWdvInr * effRate) / 100);
        depInr = Math.min(depInr, Math.max(0, r2(openingWdvInr - salvageInr)));
      }
    }

    const closingWdvInr = Math.max(0, r2(openingWdvInr - depInr));
    totalCostInr = r2(totalCostInr + costInr);
    totalOpeningWdvInr = r2(totalOpeningWdvInr + openingWdvInr);
    totalDepreciationInr = r2(totalDepreciationInr + depInr);
    totalClosingWdvInr = r2(totalClosingWdvInr + closingWdvInr);

    rows.push({
      id: String(a.id || `fa_${rows.length + 1}`),
      assetName: String(a.assetName || a.name || "Fixed Asset").trim(),
      assetTag: String(a.assetTag || `FA-${String(rows.length + 1).padStart(3, "0")}`).trim().toUpperCase(),
      blockId: blockMeta.id,
      blockLabel: blockMeta.label,
      method,
      putToUseDate: putToUseIso,
      activeDays,
      halfYearApplied,
      costInr,
      openingWdvInr,
      salvageInr,
      ratePct,
      depreciationInr: depInr,
      closingWdvInr
    });
  }

  return {
    fyStartIso: fStart,
    fyEndIso: fEnd,
    assetCount: rows.length,
    totalCostInr,
    totalOpeningWdvInr,
    totalDepreciationInr,
    totalClosingWdvInr,
    rows
  };
}

export function buildFixedAssetRegisterCsv(reg = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Asset Tag", "Asset Name", "Block", "Method", "Put To Use", "Active Days", "Half-Year Rule", "Original Cost (INR)", "Opening WDV", "Rate %", "Depreciation (INR)", "Closing WDV (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(reg.rows) ? reg.rows : []) {
    lines.push([
      r.assetTag, r.assetName, r.blockId, r.method, r.putToUseDate, r.activeDays,
      r.halfYearApplied ? "YES (<180d)" : "NO",
      Number(r.costInr || 0).toFixed(2), Number(r.openingWdvInr || 0).toFixed(2),
      r.ratePct, Number(r.depreciationInr || 0).toFixed(2), Number(r.closingWdvInr || 0).toFixed(2)
    ].map(safe).join(","));
  }
  lines.push(["TOTAL", "", "", "", "", "", "", Number(reg.totalCostInr || 0).toFixed(2), Number(reg.totalOpeningWdvInr || 0).toFixed(2), "", Number(reg.totalDepreciationInr || 0).toFixed(2), Number(reg.totalClosingWdvInr || 0).toFixed(2)].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 50B: Automated TDS Deduction & Challan 281 Tracker (194C/194J/194I/194H/194Q)
// ==============================================================================
export const TDS_SECTION_RULES = {
  "194C_IND":  { code: "194C_IND",  section: "194C", label: "194C Contractor (Individual/HUF · 1%)",   ratePct: 1,    singleThresholdInr: 30000,   annualThresholdInr: 100000 },
  "194C_CO":   { code: "194C_CO",   section: "194C", label: "194C Contractor (Company/Firm · 2%)",     ratePct: 2,    singleThresholdInr: 30000,   annualThresholdInr: 100000 },
  "194J_TECH": { code: "194J_TECH", section: "194J", label: "194J Technical / Call Centre (2%)",       ratePct: 2,    singleThresholdInr: 30000,   annualThresholdInr: 30000 },
  "194J_PROF": { code: "194J_PROF", section: "194J", label: "194J Professional / CA / Legal (10%)",    ratePct: 10,   singleThresholdInr: 30000,   annualThresholdInr: 30000 },
  "194I_RENT": { code: "194I_RENT", section: "194I", label: "194I(b) Land / Office / Godown Rent (10%)", ratePct: 10, singleThresholdInr: 240000,  annualThresholdInr: 240000 },
  "194I_EQP":  { code: "194I_EQP",  section: "194I", label: "194I(a) Plant / Machinery Rent (2%)",     ratePct: 2,    singleThresholdInr: 240000,  annualThresholdInr: 240000 },
  "194H_COMM": { code: "194H_COMM", section: "194H", label: "194H Commission / Brokerage (2%)",        ratePct: 2,    singleThresholdInr: 15000,   annualThresholdInr: 15000 },
  "194Q_GOODS":{ code: "194Q_GOODS",section: "194Q", label: "194Q Purchase of Goods >₹50L (0.1%)",     ratePct: 0.1,  singleThresholdInr: 5000000, annualThresholdInr: 5000000 }
};

export function computeTdsChallanDueDate(deductionDateIso = "") {
  const dt = isValidIsoDate(deductionDateIso) ? deductionDateIso : getTodayIstIso();
  const [yStr, mStr] = dt.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  // March deductions are due April 30; all other months are due 7th of next month
  if (m === 3) return `${y}-04-30`;
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return `${nextY}-${String(nextM).padStart(2, "0")}-07`;
}

export function evaluateTdsDeductionEntries(entries = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let totalGrossInr = 0;
  let totalTdsPayableInr = 0;
  let totalDepositedInr = 0;
  let totalPendingInr = 0;
  let overdueChallanCount = 0;
  let sec206aaAlertCount = 0;
  const rows = [];

  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || typeof e !== "object") continue;
    const rule = TDS_SECTION_RULES[String(e.sectionKey || "194C_CO").toUpperCase()] || TDS_SECTION_RULES["194C_CO"];
    const grossInr = Math.max(0, r2(e.grossAmountInr ?? e.amountInr ?? 0));
    if (!(grossInr > 0)) continue;
    const ytdInr = Math.max(grossInr, r2(e.ytdPartyTotalInr ?? grossInr));
    const pan = String(e.deducteePan || e.pan || "").trim().toUpperCase();
    const hasValidPan = isStrictValidPan(pan);
    const thresholdCrossed = grossInr >= rule.singleThresholdInr || ytdInr >= rule.annualThresholdInr || Boolean(e.forceDeduct);

    let effectiveRatePct = 0;
    let sec206aaApplied = false;
    if (thresholdCrossed) {
      if (!hasValidPan) {
        effectiveRatePct = Math.max(20, rule.ratePct);
        sec206aaApplied = true;
        sec206aaAlertCount += 1;
      } else {
        effectiveRatePct = rule.ratePct;
      }
    }

    const tdsAmountInr = r2((grossInr * effectiveRatePct) / 100);
    const netPayableToPartyInr = r2(grossInr - tdsAmountInr);
    const deductionDate = isValidIsoDate(e.deductionDate) ? e.deductionDate : refToday;
    const challanDueDate = computeTdsChallanDueDate(deductionDate);
    const status = String(e.status || "PENDING").toUpperCase() === "DEPOSITED" ? "DEPOSITED" : "PENDING";
    const daysToDue = diffIsoDays(refToday, challanDueDate) ?? 0;

    let stage = status;
    let tone = "ok";
    if (!thresholdCrossed) {
      stage = "BELOW_THRESHOLD";
      tone = "info";
    } else if (status === "DEPOSITED") {
      totalDepositedInr = r2(totalDepositedInr + tdsAmountInr);
      stage = "DEPOSITED";
      tone = "ok";
    } else {
      totalPendingInr = r2(totalPendingInr + tdsAmountInr);
      if (daysToDue < 0) {
        stage = "OVERDUE_CHALLAN";
        tone = "error";
        overdueChallanCount += 1;
      } else if (daysToDue <= 5) {
        stage = "DUE_SOON";
        tone = "warn";
      } else {
        stage = "PENDING";
        tone = "info";
      }
    }

    totalGrossInr = r2(totalGrossInr + grossInr);
    totalTdsPayableInr = r2(totalTdsPayableInr + tdsAmountInr);

    rows.push({
      id: String(e.id || `tds_${rows.length + 1}`),
      partyName: String(e.partyName || "Vendor").trim(),
      deducteePan: hasValidPan ? pan : "",
      hasValidPan,
      sec206aaApplied,
      sectionKey: rule.code,
      section: rule.section,
      sectionLabel: rule.label,
      invoiceRef: String(e.invoiceRef || "").trim(),
      deductionDate,
      challanDueDate,
      daysToDue,
      grossAmountInr: grossInr,
      thresholdCrossed,
      effectiveRatePct,
      tdsAmountInr,
      netPayableToPartyInr,
      bsrCode: String(e.bsrCode || "").trim(),
      challanNo: String(e.challanNo || "").trim(),
      status,
      stage,
      tone
    });
  }

  return {
    entryCount: rows.length,
    totalGrossInr,
    totalTdsPayableInr,
    totalDepositedInr,
    totalPendingInr,
    overdueChallanCount,
    sec206aaAlertCount,
    rows
  };
}

export function buildTdsForm26qCsv(evalRes = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Section", "Party Name", "PAN", "Sec 206AA (20%)", "Invoice Ref", "Deduction Date", "Challan 281 Due", "Gross Amount (INR)", "TDS Rate %", "TDS Amount (INR)", "Net Payable (INR)", "Status", "Challan No"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(evalRes.rows) ? evalRes.rows : []) {
    lines.push([
      r.section, r.partyName, r.deducteePan || "PAN_MISSING", r.sec206aaApplied ? "YES" : "NO",
      r.invoiceRef || "", r.deductionDate, r.challanDueDate,
      Number(r.grossAmountInr || 0).toFixed(2), r.effectiveRatePct,
      Number(r.tdsAmountInr || 0).toFixed(2), Number(r.netPayableToPartyInr || 0).toFixed(2),
      r.stage, r.challanNo || ""
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 50C: Smart Quote-to-Invoice Conversion Hub
// ==============================================================================
export function evaluateQuotesHub(quotes = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let openPipelineInr = 0;
  let convertedValueInr = 0;
  let openCount = 0;
  let convertedCount = 0;
  let expiredCount = 0;
  const rows = [];

  for (const q of Array.isArray(quotes) ? quotes : []) {
    if (!q || typeof q !== "object") continue;
    const baseInr = Math.max(0, r2(q.taxableInr ?? q.amountInr ?? 0));
    const gstRate = Math.min(28, Math.max(0, Number(q.gstRate ?? 18)));
    const gstInr = r2((baseInr * gstRate) / 100);
    const grossInr = r2(baseInr + gstInr);
    const validUntil = isValidIsoDate(q.validUntil) ? q.validUntil : addCalendarDaysIso(refToday, 15);
    const daysLeft = diffIsoDays(refToday, validUntil) ?? 0;
    const rawStatus = String(q.status || "OPEN").toUpperCase();

    let status = rawStatus;
    let tone = "info";
    if (rawStatus === "CONVERTED") {
      convertedCount += 1;
      convertedValueInr = r2(convertedValueInr + grossInr);
      tone = "ok";
    } else if (rawStatus === "LOST") {
      tone = "error";
    } else if (daysLeft < 0) {
      status = "EXPIRED";
      expiredCount += 1;
      tone = "warn";
    } else {
      status = "OPEN";
      openCount += 1;
      openPipelineInr = r2(openPipelineInr + grossInr);
      tone = daysLeft <= 3 ? "warn" : "info";
    }

    rows.push({
      id: String(q.id || `qt_${rows.length + 1}`),
      quoteNo: String(q.quoteNo || `QT-${rows.length + 1}`).trim(),
      quoteDate: isValidIsoDate(q.quoteDate) ? q.quoteDate : refToday,
      validUntil,
      daysLeft,
      customerName: String(q.customerName || "Customer").trim(),
      customerPhone: String(q.customerPhone || "").trim(),
      customerGstin: String(q.customerGstin || "").trim().toUpperCase(),
      itemSummary: String(q.itemSummary || "Goods / Services Supply").trim(),
      hsnCode: String(q.hsnCode || "998314").trim(),
      taxableInr: baseInr,
      gstRate,
      gstInr,
      grossInr,
      status,
      tone,
      convertedInvoiceNo: String(q.convertedInvoiceNo || "")
    });
  }

  const totalActionable = convertedCount + openCount + expiredCount;
  const conversionRatePct = totalActionable > 0 ? Math.round((convertedCount / totalActionable) * 1000) / 10 : 0;

  return {
    totalCount: rows.length,
    openCount,
    convertedCount,
    expiredCount,
    openPipelineInr,
    convertedValueInr,
    conversionRatePct,
    rows
  };
}

export function convertQuoteToTaxInvoice({
  quote = {},
  sellerStateCode = "29",
  invoiceSeq = 1,
  invoiceDateIso = ""
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const invDate = isValidIsoDate(invoiceDateIso) ? invoiceDateIso : getTodayIstIso();
  const sState = normalizeGstStateCode2(sellerStateCode) || "29";
  const bGstin = String(quote.customerGstin || "").trim().toUpperCase();
  const bState = isStrictValidGstin(bGstin) ? bGstin.slice(0, 2) : sState;
  const isInterState = sState !== bState;

  const taxableInr = Math.max(0, r2(quote.taxableInr ?? quote.amountInr ?? 0));
  const gstRate = Math.min(28, Math.max(0, Number(quote.gstRate ?? 18)));
  const totalGstInr = r2((taxableInr * gstRate) / 100);
  const igstInr = isInterState ? totalGstInr : 0;
  const cgstInr = isInterState ? 0 : r2(totalGstInr / 2);
  const sgstInr = isInterState ? 0 : r2(totalGstInr - cgstInr);
  const grandTotalInr = r2(taxableInr + igstInr + cgstInr + sgstInr);
  const invoiceNo = `INV-${invDate.replace(/-/g, "").slice(2)}-${String(Math.max(1, Number(invoiceSeq || 1))).padStart(3, "0")}`;

  return {
    invoice: {
      invoiceNo,
      invoiceDate: invDate,
      sourceQuoteNo: String(quote.quoteNo || "").trim(),
      customerName: String(quote.customerName || "Customer").trim(),
      customerPhone: String(quote.customerPhone || "").trim(),
      customerGstin: isStrictValidGstin(bGstin) ? bGstin : "",
      placeOfSupply: bState,
      isInterState,
      itemSummary: String(quote.itemSummary || "Goods / Services Supply").trim(),
      hsnCode: String(quote.hsnCode || "998314").trim(),
      taxableInr,
      gstRate,
      cgstInr,
      sgstInr,
      igstInr,
      totalGstInr,
      grandTotalInr
    },
    updatedQuote: {
      ...quote,
      status: "CONVERTED",
      convertedInvoiceNo: invoiceNo,
      convertedAtIso: invDate
    }
  };
}

export function buildConvertedQuoteInvoiceHtml({ companyName = "FlowVerse Business", sellerGstin = "", invoice = {} } = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const taxBreakup = invoice.isInterState
    ? `IGST @ ${invoice.gstRate}%: ${inr(invoice.igstInr)}`
    : `CGST: ${inr(invoice.cgstInr)} + SGST: ${inr(invoice.sgstInr)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tax Invoice ${escapeHtml(invoice.invoiceNo || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:22px;background:#fff}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2563EB;padding-bottom:12px;margin-bottom:14px}
.box{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:12.5px;background:#f8fafc;margin-bottom:12px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:800}</style></head>
<body>
<div class="hdr">
  <div style="display:flex;align-items:center;gap:10px;">${getFvShortMarkHtml(38, "light")}<div><h2 style="margin:0;">TAX INVOICE (QUOTE CONVERTED)</h2><div style="font-size:12px;color:#475569;">${escapeHtml(companyName)}${sellerGstin ? ` · GSTIN: ${escapeHtml(sellerGstin)}` : ""}</div></div></div>
  <div style="text-align:right;font-size:12px;">Invoice No: <strong>${escapeHtml(invoice.invoiceNo || "")}</strong><br>Date: <strong>${escapeHtml(invoice.invoiceDate || "")}</strong><br>Ref Quote: <strong>${escapeHtml(invoice.sourceQuoteNo || "—")}</strong></div>
</div>
<div class="box"><strong>Billed To:</strong> ${escapeHtml(invoice.customerName || "")}${invoice.customerGstin ? ` · GSTIN: <b>${escapeHtml(invoice.customerGstin)}</b>` : " (Unregistered)"} · POS: <b>State ${escapeHtml(invoice.placeOfSupply || "29")}</b></div>
<table>
  <thead><tr><th>Description</th><th>HSN / SAC</th><th class="num">Taxable (₹)</th><th class="num">GST (${invoice.gstRate || 0}%)</th><th class="num">Total (₹)</th></tr></thead>
  <tbody>
    <tr><td>${escapeHtml(invoice.itemSummary || "")}</td><td>${escapeHtml(invoice.hsnCode || "998314")}</td><td class="num">${inr(invoice.taxableInr)}</td><td class="num">${inr(invoice.totalGstInr)}</td><td class="num">${inr(invoice.grandTotalInr)}</td></tr>
    <tr class="tot"><td colspan="4">GRAND TOTAL PAYABLE (${escapeHtml(taxBreakup)})</td><td class="num">${inr(invoice.grandTotalInr)}</td></tr>
  </tbody>
</table>
<div style="font-size:12px;color:#475569;margin-top:24px;">Generated via FlowVerse-ERP Smart Quote-to-Invoice Hub · Authorised Signatory (${escapeHtml(companyName)})</div>
</body></html>`;
}

// ==============================================================================
// PHASE 51A: 1-Tap Delivery Proof (POD) & Transport LR / Bilty Tracker
// ==============================================================================
export function evaluatePodLrDispatches(dispatches = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  let inTransitCount = 0;
  let delayedCount = 0;
  let deliveredCount = 0;
  let shortDamageCount = 0;
  const rows = [];

  for (const d of Array.isArray(dispatches) ? dispatches : []) {
    if (!d || typeof d !== "object") continue;
    const status = ["IN_TRANSIT", "DELIVERED", "SHORT_OR_DAMAGED"].includes(String(d.status || "IN_TRANSIT").toUpperCase())
      ? String(d.status || "IN_TRANSIT").toUpperCase()
      : "IN_TRANSIT";
    const dispatchDate = isValidIsoDate(d.dispatchDate) ? d.dispatchDate : refToday;
    const expectedDelivery = isValidIsoDate(d.expectedDeliveryDate) ? d.expectedDeliveryDate : addCalendarDaysIso(dispatchDate, 3);
    const daysLate = status === "IN_TRANSIT" ? Math.max(0, diffIsoDays(expectedDelivery, refToday) ?? 0) : 0;

    let tone = "info";
    let badge = "In Transit";
    if (status === "DELIVERED") {
      deliveredCount += 1;
      tone = "ok";
      badge = "POD Delivered ✔";
    } else if (status === "SHORT_OR_DAMAGED") {
      shortDamageCount += 1;
      tone = "error";
      badge = "POD Short / Damage";
    } else {
      inTransitCount += 1;
      if (daysLate > 0) {
        delayedCount += 1;
        tone = "error";
        badge = `Delayed by ${daysLate}d`;
      }
    }

    rows.push({
      id: String(d.id || `lr_${rows.length + 1}`),
      lrNumber: String(d.lrNumber || `LR-${rows.length + 1}`).trim().toUpperCase(),
      invoiceNo: String(d.invoiceNo || "").trim(),
      customerName: String(d.customerName || "Consignee").trim(),
      customerPhone: String(d.customerPhone || "").trim(),
      transporterName: String(d.transporterName || "Transporter").trim(),
      vehicleNo: String(d.vehicleNo || "").trim().toUpperCase(),
      packagesCount: Math.max(1, Math.round(Number(d.packagesCount || 1))),
      dispatchDate,
      expectedDeliveryDate: expectedDelivery,
      daysLate,
      status,
      tone,
      badge,
      podReceiverName: String(d.podReceiverName || "").trim(),
      podRemarks: String(d.podRemarks || "").trim(),
      podReceivedAt: String(d.podReceivedAt || "").trim()
    });
  }

  return {
    totalCount: rows.length,
    inTransitCount,
    delayedCount,
    deliveredCount,
    shortDamageCount,
    rows
  };
}

export function buildPodWhatsAppNotice({ companyName = "FlowVerse Business", dispatch = {} } = {}) {
  if (dispatch.status === "DELIVERED") {
    return `✅ *Delivery Confirmed (POD)* — *${companyName}*\n• Invoice: ${dispatch.invoiceNo || "—"} · LR/Bilty: *${dispatch.lrNumber || ""}*\n• Packages: ${dispatch.packagesCount || 1} · Received by: *${dispatch.podReceiverName || dispatch.customerName || "Consignee"}*${dispatch.podRemarks ? `\n• Note: ${dispatch.podRemarks}` : ""}\nThank you for your business!`;
  }
  return `🚚 *Goods Dispatched (LR / Bilty)* — *${companyName}*\n• Consignee: ${dispatch.customerName || ""}\n• Invoice: ${dispatch.invoiceNo || "—"} · LR/Bilty: *${dispatch.lrNumber || ""}*\n• Transporter: ${dispatch.transporterName || ""}${dispatch.vehicleNo ? ` (${dispatch.vehicleNo})` : ""} · Packages: ${dispatch.packagesCount || 1}\n• Expected Delivery: *${dispatch.expectedDeliveryDate || ""}*\nPlease confirm once received safely.`;
}

// ==============================================================================
// PHASE 51B: Automated Warranty, Serial / IMEI & Service Ticket Tracker
// ==============================================================================
export function evaluateWarrantySerialRegistry(items = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  let activeWarrantyCount = 0;
  let expiring30dCount = 0;
  let expiredCount = 0;
  let openTicketsCount = 0;
  const rows = [];

  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it !== "object") continue;
    const purchaseDate = isValidIsoDate(it.purchaseDate) ? it.purchaseDate : refToday;
    const warrantyMonths = Math.max(1, Math.min(120, Math.round(Number(it.warrantyMonths ?? 12))));
    const expiryDate = isValidIsoDate(it.warrantyExpiryDate)
      ? it.warrantyExpiryDate
      : addCalendarDaysIso(purchaseDate, Math.round(warrantyMonths * 30.4375));
    const daysLeft = diffIsoDays(refToday, expiryDate) ?? 0;

    let coverageStatus = "ACTIVE";
    let tone = "ok";
    let label = `In Warranty (${daysLeft}d left)`;
    if (daysLeft < 0) {
      coverageStatus = "EXPIRED";
      tone = "error";
      label = `Warranty Expired (${Math.abs(daysLeft)}d ago)`;
      expiredCount += 1;
    } else if (daysLeft <= 30) {
      coverageStatus = "EXPIRING_SOON";
      tone = "warn";
      label = `Expiring in ${daysLeft}d`;
      activeWarrantyCount += 1;
      expiring30dCount += 1;
    } else {
      activeWarrantyCount += 1;
    }

    const ticketStatus = ["NONE", "OPEN_RMA", "RESOLVED"].includes(String(it.ticketStatus || "NONE").toUpperCase())
      ? String(it.ticketStatus || "NONE").toUpperCase()
      : "NONE";
    if (ticketStatus === "OPEN_RMA") openTicketsCount += 1;

    rows.push({
      id: String(it.id || `ws_${rows.length + 1}`),
      serialOrImei: String(it.serialOrImei || "").trim().toUpperCase(),
      productName: String(it.productName || "Serialized Item").trim(),
      customerName: String(it.customerName || "Customer").trim(),
      customerPhone: String(it.customerPhone || "").trim(),
      invoiceNo: String(it.invoiceNo || "").trim(),
      purchaseDate,
      warrantyMonths,
      warrantyExpiryDate: expiryDate,
      daysLeft,
      coverageStatus,
      tone,
      label,
      ticketStatus,
      ticketNote: String(it.ticketNote || "").trim()
    });
  }

  return {
    totalTracked: rows.length,
    activeWarrantyCount,
    expiring30dCount,
    expiredCount,
    openTicketsCount,
    rows
  };
}

// ==============================================================================
// PHASE 51C: Smart Customer Payment Promise (PTP) & Collection Calendar
// ==============================================================================
export function evaluatePaymentPromises(promises = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let dueTodayInr = 0;
  let brokenPromiseInr = 0;
  let upcomingInr = 0;
  let keptInr = 0;
  let brokenCount = 0;
  let dueTodayCount = 0;
  const rows = [];

  for (const p of Array.isArray(promises) ? promises : []) {
    if (!p || typeof p !== "object") continue;
    const amt = Math.max(0, r2(p.promisedAmountInr ?? p.amountInr ?? 0));
    const pDate = isValidIsoDate(p.promisedDate) ? p.promisedDate : refToday;
    const daysDelta = diffIsoDays(refToday, pDate) ?? 0;
    const rawSt = String(p.status || "OPEN").toUpperCase();

    let stage = "UPCOMING";
    let tone = "info";
    let label = `Due in ${daysDelta}d`;

    if (rawSt === "KEPT") {
      stage = "KEPT";
      tone = "ok";
      label = "Promise Kept ✔";
      keptInr = r2(keptInr + amt);
    } else if (daysDelta < 0) {
      stage = "BROKEN";
      tone = "error";
      label = `Broken (${Math.abs(daysDelta)}d overdue)`;
      brokenPromiseInr = r2(brokenPromiseInr + amt);
      brokenCount += 1;
    } else if (daysDelta === 0) {
      stage = "DUE_TODAY";
      tone = "warn";
      label = "Promised TODAY";
      dueTodayInr = r2(dueTodayInr + amt);
      dueTodayCount += 1;
    } else {
      upcomingInr = r2(upcomingInr + amt);
    }

    rows.push({
      id: String(p.id || `ptp_${rows.length + 1}`),
      customerName: String(p.customerName || "Customer").trim(),
      customerPhone: String(p.customerPhone || "").trim(),
      invoiceRef: String(p.invoiceRef || "").trim(),
      promisedAmountInr: amt,
      promisedDate: pDate,
      daysDelta,
      stage,
      tone,
      label,
      notes: String(p.notes || "").trim()
    });
  }

  const rank = { BROKEN: 0, DUE_TODAY: 1, UPCOMING: 2, KEPT: 3 };
  rows.sort((a, b) => (rank[a.stage] ?? 9) - (rank[b.stage] ?? 9) || a.daysDelta - b.daysDelta);

  return {
    totalCount: rows.length,
    dueTodayCount,
    brokenCount,
    dueTodayInr,
    brokenPromiseInr,
    upcomingInr,
    keptInr,
    rows
  };
}

export function buildPtpWhatsAppText({ companyName = "FlowVerse Business", entry = {}, lang = "en" } = {}) {
  const amt = `₹${Math.round(Number(entry.promisedAmountInr || 0)).toLocaleString("en-IN")}`;
  if (lang === "hi" || lang === "hinglish") {
    return entry.stage === "BROKEN"
      ? `नमस्ते ${entry.customerName || "जी"}, *${companyName}* की ओर से रिमाइंडर: आपने ${entry.promisedDate} को *${amt}* भुगतान का वादा किया था${entry.invoiceRef ? ` (बिल ${entry.invoiceRef})` : ""}। कृपया आज UPI/NEFT करके UTR साझा करें।`
      : `नमस्ते ${entry.customerName || "जी"}, *${companyName}* से याद दिलाना है कि *${amt}* का तय भुगतान *${entry.promisedDate}* को देय है। कृपया समय पर भुगतान करें। धन्यवाद!`;
  }
  return entry.stage === "BROKEN"
    ? `Namaste ${entry.customerName || "Sir/Madam"}, gentle follow-up from *${companyName}*: your promised payment of *${amt}*${entry.invoiceRef ? ` (Ref ${entry.invoiceRef})` : ""} on *${entry.promisedDate}* is now overdue. Kindly complete transfer today & share the UTR.`
    : `Namaste ${entry.customerName || "Sir/Madam"}, friendly reminder from *${companyName}* regarding your scheduled payment of *${amt}* on *${entry.promisedDate}*. Thank you!`;
}

// ==============================================================================
// PHASE 52A: 1-Tap Bank Loan, OD / CC Limit & EMI Amortization Planner
// ==============================================================================
export function computeLoanEmiSchedule({
  loanName = "Business Term Loan",
  principalInr = 0,
  annualRatePct = 10.5,
  tenureMonths = 24,
  odLimitInr = 0,
  odUtilizedInr = 0
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const P = Math.max(0, r2(principalInr));
  const annualR = Math.min(48, Math.max(0, Number(annualRatePct || 0)));
  const n = Math.max(1, Math.min(360, Math.round(Number(tenureMonths || 12))));
  const r = annualR / 12 / 100;

  let emiInr = 0;
  if (P > 0) {
    if (r === 0) {
      emiInr = r2(P / n);
    } else {
      const f = Math.pow(1 + r, n);
      emiInr = r2((P * r * f) / (f - 1));
    }
  }

  let balance = P;
  let totalInterestInr = 0;
  let totalPaymentInr = 0;
  const schedule = [];

  for (let m = 1; m <= n && P > 0; m++) {
    const interest = r2(balance * r);
    let principalPart = m === n ? r2(balance) : r2(Math.min(balance, emiInr - interest));
    const installment = r2(principalPart + interest);
    balance = Math.max(0, r2(balance - principalPart));
    totalInterestInr = r2(totalInterestInr + interest);
    totalPaymentInr = r2(totalPaymentInr + installment);
    schedule.push({
      monthNo: m,
      installmentInr: installment,
      principalInr: principalPart,
      interestInr: interest,
      closingBalanceInr: balance
    });
  }

  const odLim = Math.max(0, r2(odLimitInr));
  const odUsed = Math.max(0, r2(odUtilizedInr));
  const odUtilizationPct = odLim > 0 ? Math.round((odUsed / odLim) * 1000) / 10 : 0;
  const odStatus = odLim <= 0 ? "NOT_SET" : odUtilizationPct >= 85 ? "HIGH_UTILIZATION_ALERT" : odUtilizationPct >= 65 ? "MODERATE" : "HEALTHY";

  return {
    loanName: String(loanName || "Business Term Loan").trim(),
    principalInr: P,
    annualRatePct: annualR,
    tenureMonths: n,
    emiInr,
    totalInterestInr,
    totalPaymentInr,
    odLimitInr: odLim,
    odUtilizedInr: odUsed,
    odAvailableInr: Math.max(0, r2(odLim - odUsed)),
    odUtilizationPct,
    odStatus,
    schedule
  };
}

export function buildLoanScheduleCsv(plan = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Month #", "EMI Installment (INR)", "Principal Paid (INR)", "Interest Paid (INR)", "Closing Balance (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const row of Array.isArray(plan.schedule) ? plan.schedule : []) {
    lines.push([
      row.monthNo, Number(row.installmentInr).toFixed(2), Number(row.principalInr).toFixed(2),
      Number(row.interestInr).toFixed(2), Number(row.closingBalanceInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 52B: Automated Annual GST Reconciliation (GSTR-1 vs GSTR-3B & GSTR-9)
// ==============================================================================
export function parseAnnualGstReconText(rawText = "") {
  const txt = String(rawText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const num = (v) => {
    const n = Number(String(v || "0").replace(/[₹,\s]/g, ""));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && low.includes("month") && (low.includes("gstr1") || low.includes("gstr-1"))) continue;
    const c = splitCsvLineSimple(lines[i]);
    if (c.length < 3) continue;
    out.push({
      monthLabel: String(c[0] || `M${i + 1}`).trim(),
      gstr1TaxInr: Math.max(0, num(c[1])),
      gstr3bTaxInr: Math.max(0, num(c[2])),
      itcClaimedInr: c.length >= 4 ? Math.max(0, num(c[3])) : 0
    });
  }
  return out;
}

export function reconcileAnnualGstr1Vs3b({
  fyLabel = "FY 2026-27",
  monthlyRows = [],
  toleranceInr = 10
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const tol = Math.max(0, Number(toleranceInr ?? 10));

  let totalGstr1TaxInr = 0;
  let totalGstr3bTaxInr = 0;
  let totalItcClaimedInr = 0;
  let totalShortPaidInr = 0;
  let totalExcessPaidInr = 0;
  let matchedMonths = 0;
  let mismatchMonths = 0;
  const rows = [];

  for (const m of Array.isArray(monthlyRows) ? monthlyRows : []) {
    if (!m || typeof m !== "object") continue;
    const g1 = Math.max(0, r2(m.gstr1TaxInr ?? 0));
    const g3b = Math.max(0, r2(m.gstr3bTaxInr ?? 0));
    const itc = Math.max(0, r2(m.itcClaimedInr ?? 0));
    const diff = r2(g1 - g3b); // Positive => GSTR-1 > GSTR-3B => Short paid in 3B!

    let status = "MATCHED";
    let tone = "ok";
    let action = "GSTR-9 Ready";
    if (Math.abs(diff) <= tol) {
      matchedMonths += 1;
    } else if (diff > tol) {
      status = "SHORT_PAID_IN_3B";
      tone = "error";
      action = `Pay DRC-03 / Adjust +₹${diff.toFixed(2)} (Avoid Sec 73 Notice)`;
      totalShortPaidInr = r2(totalShortPaidInr + diff);
      mismatchMonths += 1;
    } else {
      status = "EXCESS_PAID_IN_3B";
      tone = "warn";
      action = `Check omitted GSTR-1 invoice (₹${Math.abs(diff).toFixed(2)})`;
      totalExcessPaidInr = r2(totalExcessPaidInr + Math.abs(diff));
      mismatchMonths += 1;
    }

    totalGstr1TaxInr = r2(totalGstr1TaxInr + g1);
    totalGstr3bTaxInr = r2(totalGstr3bTaxInr + g3b);
    totalItcClaimedInr = r2(totalItcClaimedInr + itc);

    rows.push({
      monthLabel: String(m.monthLabel || `M${rows.length + 1}`).trim(),
      gstr1TaxInr: g1,
      gstr3bTaxInr: g3b,
      itcClaimedInr: itc,
      varianceInr: diff,
      status,
      tone,
      action
    });
  }

  const netAnnualVarianceInr = r2(totalGstr1TaxInr - totalGstr3bTaxInr);
  return {
    fyLabel: String(fyLabel || "FY 2026-27").trim(),
    monthsCount: rows.length,
    matchedMonths,
    mismatchMonths,
    totalGstr1TaxInr,
    totalGstr3bTaxInr,
    totalItcClaimedInr,
    totalShortPaidInr,
    totalExcessPaidInr,
    netAnnualVarianceInr,
    gstr9Readiness: mismatchMonths === 0 && rows.length > 0 ? "READY_FOR_GSTR9" : "VARIANCES_TO_RESOLVE",
    rows
  };
}

export function buildAnnualGstReconCsv(recon = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["FY", "Month", "GSTR-1 Tax (INR)", "GSTR-3B Tax (INR)", "Variance G1-3B (INR)", "ITC Claimed (INR)", "Status", "Action"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(recon.rows) ? recon.rows : []) {
    lines.push([
      recon.fyLabel || "", r.monthLabel, Number(r.gstr1TaxInr).toFixed(2), Number(r.gstr3bTaxInr).toFixed(2),
      Number(r.varianceInr).toFixed(2), Number(r.itcClaimedInr).toFixed(2), r.status, r.action
    ].map(safe).join(","));
  }
  lines.push([
    recon.fyLabel || "", "ANNUAL TOTAL", Number(recon.totalGstr1TaxInr || 0).toFixed(2), Number(recon.totalGstr3bTaxInr || 0).toFixed(2),
    Number(recon.netAnnualVarianceInr || 0).toFixed(2), Number(recon.totalItcClaimedInr || 0).toFixed(2), recon.gstr9Readiness || "", ""
  ].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 52C: Smart Margin, Discount & Break-Even Pricing Simulator
// ==============================================================================
export function computeMarginBreakEvenSimulation({
  itemName = "Product SKU",
  unitCostInr = 0,
  listPriceInr = 0,
  tradeDiscountPct = 0,
  cashDiscountPct = 0,
  fixedMonthlyOverheadInr = 0,
  targetMonthlyProfitInr = 0
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cost = Math.max(0, r2(unitCostInr));
  const list = Math.max(0, r2(listPriceInr));
  const td = Math.min(90, Math.max(0, Number(tradeDiscountPct || 0)));
  const cd = Math.min(50, Math.max(0, Number(cashDiscountPct || 0)));
  const fixed = Math.max(0, r2(fixedMonthlyOverheadInr));
  const targetProfit = Math.max(0, r2(targetMonthlyProfitInr));

  const afterTradeInr = r2(list * (1 - td / 100));
  const netRealizedPriceInr = r2(afterTradeInr * (1 - cd / 100));
  const totalDiscountInr = r2(list - netRealizedPriceInr);
  const contributionPerUnitInr = r2(netRealizedPriceInr - cost);
  const grossMarginPct = netRealizedPriceInr > 0 ? Math.round((contributionPerUnitInr / netRealizedPriceInr) * 1000) / 10 : 0;
  const markupPct = cost > 0 ? Math.round((contributionPerUnitInr / cost) * 1000) / 10 : 0;
  const profitableUnit = contributionPerUnitInr > 0;

  const breakEvenUnits = profitableUnit && fixed > 0 ? Math.ceil(fixed / contributionPerUnitInr) : 0;
  const breakEvenRevenueInr = r2(breakEvenUnits * netRealizedPriceInr);
  const targetProfitUnits = profitableUnit && (fixed + targetProfit) > 0 ? Math.ceil((fixed + targetProfit) / contributionPerUnitInr) : 0;

  // Max safe extra discount before hitting 0% contribution (break-even unit price)
  const maxTotalDiscountPct = list > 0 && list > cost ? Math.round(((list - cost) / list) * 1000) / 10 : 0;

  const discountTiers = [0, 5, 10, 15, 20].map((dPct) => {
    const p = r2(list * (1 - dPct / 100));
    const contrib = r2(p - cost);
    const mPct = p > 0 ? Math.round((contrib / p) * 1000) / 10 : 0;
    const beu = contrib > 0 && fixed > 0 ? Math.ceil(fixed / contrib) : 0;
    return { discountPct: dPct, sellingPriceInr: p, contributionInr: contrib, marginPct: mPct, breakEvenUnits: beu };
  });

  return {
    itemName: String(itemName || "Product SKU").trim(),
    unitCostInr: cost,
    listPriceInr: list,
    tradeDiscountPct: td,
    cashDiscountPct: cd,
    netRealizedPriceInr,
    totalDiscountInr,
    contributionPerUnitInr,
    grossMarginPct,
    markupPct,
    profitableUnit,
    fixedMonthlyOverheadInr: fixed,
    breakEvenUnits,
    breakEvenRevenueInr,
    targetProfitUnits,
    maxTotalDiscountPct,
    discountTiers
  };
}

// ===== v66.0 APP-SCOPED 1-TAP TOOL REGISTRY (SINGLE SOURCE OF TRUTH — ALL 49 TOOLS) =====
export const STAFF_EXPENSE_KEY_PREFIX = "fv_staff_exp_v51_";

export const FLOWVERSE_TOOL_REGISTRY = Object.freeze([
  // ---- AccountsFlow-ERP (20 Tools: GST, TDS, Banking, Treasury & CA Books) ----
  { panelId: "panel-cashflow-runway-90d",    title: "📈 90-Day Cashflow Runway",        ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "runway" },
  { panelId: "panel-petty-cash-imprest",     title: "💵 Petty-Cash & Imprest",          ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "petty" },
  { panelId: "panel-statutory-calendar",     title: "📅 Statutory Compliance Radar",    ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "statutory" },
  { panelId: "panel-yearend-books-close",    title: "✅ Year-End Books Close",          ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "yearend" },
  { panelId: "panel-fixed-asset-register",   title: "🏗️ Fixed-Asset Register",         ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-loan-emi-planner",       title: "🏦 Loan & OD/EMI Planner",         ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-unified-pnl",            title: "📈 Unified P&L Snapshot",          ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-cashbook-dayend",        title: "💵 Offline Cashbook Day-End",      ownerApp: "accounts",     requiredApps: ["accounts", "retail", "distribution"] },
  { panelId: "panel-tds-challan-tracker",    title: "📋 TDS & Challan 281",             ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-annual-gst-recon",       title: "📊 Annual GSTR-1 vs 3B",           ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-multi-gstin-gstr1",      title: "🏛️ Multi-GSTIN GSTR-1",           ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-hsn-sac-finder",         title: "🔎 GST HSN/SAC Rate Finder",       ownerApp: "accounts",     requiredApps: ["accounts", "distribution", "retail", "stock", "build"] },
  { panelId: "panel-einvoice-irn-hub",       title: "🏛️ E-Invoice IRN JSON (NIC)",     ownerApp: "accounts",     requiredApps: ["accounts", "distribution", "stock"] },
  { panelId: "panel-gst-filing-pack",        title: "📦 Monthly GST Pack & CA Share",   ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-gstr2b-recon",           title: "🔍 GSTR-2B Purchase Recon",        ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-tally-busy-xml",         title: "📄 TallyPrime & Busy XML",         ownerApp: "accounts",     requiredApps: ["accounts"] },
  { panelId: "panel-export-invoicing",       title: "🌍 Multi-Currency Export Invoice", ownerApp: "accounts",     requiredApps: ["accounts", "distribution"] },
  { panelId: "panel-pdc-cheque-tracker",     title: "🧾 PDC / Cheque Tracker",          ownerApp: "accounts",     requiredApps: ["accounts", "distribution"] },
  { panelId: "panel-upi-bank-recon",         title: "🏦 UPI Bank CSV Auto-Match",       ownerApp: "accounts",     requiredApps: ["accounts", "retail", "distribution"] },
  { panelId: "panel-supplier-aging",         title: "⏳ Supplier Aging (43B(h))",       ownerApp: "accounts",     requiredApps: ["accounts", "stock", "distribution"] },

  // ---- StockFlow-ERP (9 Tools: Inventory, Procurement, Transfers & Challans) ----
  { panelId: "panel-vendor-rfq-matrix",      title: "⚖️ Vendor RFQ Matrix",            ownerApp: "stock",        requiredApps: ["stock", "build", "distribution"] },
  { panelId: "panel-godown-reorder-opt",     title: "🔄 Godown Reorder Optimizer",      ownerApp: "stock",        requiredApps: ["stock", "distribution"] },
  { panelId: "panel-bom-jobwork-costing",    title: "🏭 BOM & Job-Work Costing",        ownerApp: "stock",        requiredApps: ["stock", "build"] },
  { panelId: "panel-po-grn-matcher",         title: "📋 PO to GRN Auto-Matcher",        ownerApp: "stock",        requiredApps: ["stock", "distribution", "build"] },
  { panelId: "panel-warehouse-transfer-slip",title: "🚚 Multi-Warehouse Transfer Slip", ownerApp: "stock",        requiredApps: ["stock", "distribution", "build"] },
  { panelId: "panel-stock-fefo-alerts",      title: "⏱️ Stock-Expiry FEFO Alerts",      ownerApp: "stock",        requiredApps: ["stock", "distribution", "retail"] },
  { panelId: "panel-low-stock-alerts",       title: "📦 Low-Stock Reorder Alerts",      ownerApp: "stock",        requiredApps: ["stock", "distribution", "retail", "build"] },
  { panelId: "panel-eway-rule55-hub",        title: "🚚 E-Way & Rule 55 Challan",       ownerApp: "stock",        requiredApps: ["stock", "distribution", "build"] },
  { panelId: "panel-warranty-serial-tracker",title: "🛡️ Warranty & Serial/IMEI",       ownerApp: "stock",        requiredApps: ["stock", "retail", "distribution"] },

  // ---- DistributionFlow-ERP (6 Tools: B2B Logistics, Credit, Commissions & Returns) ----
  { panelId: "panel-sales-return-analytics", title: "↩️ Sales-Return Analytics",        ownerApp: "distribution", requiredApps: ["distribution", "retail"] },
  { panelId: "panel-pod-lr-tracker",         title: "🚚 POD & LR / Bilty",              ownerApp: "distribution", requiredApps: ["distribution", "stock"] },
  { panelId: "panel-credit-limit-holds",     title: "🚫 Credit-Limit Hold Alerts",      ownerApp: "distribution", requiredApps: ["distribution"] },
  { panelId: "panel-ptp-collection-calendar",title: "📅 Payment Promise (PTP)",         ownerApp: "distribution", requiredApps: ["distribution", "retail"] },
  { panelId: "panel-sales-commission",       title: "🏆 Salesperson Commission",        ownerApp: "distribution", requiredApps: ["distribution", "crm"] },
  { panelId: "panel-margin-breakeven-sim",   title: "🎯 Margin & Break-Even Sim",       ownerApp: "distribution", requiredApps: ["distribution", "retail"] },

  // ---- RetailFlow POS (3 Tools: Loyalty, NPS & Customer Segmentation) ----
  { panelId: "panel-customer-abc-rfm",       title: "📊 Customer ABC / RFM Tiers",      ownerApp: "retail",       requiredApps: ["retail", "distribution", "crm"] },
  { panelId: "panel-customer-nps-loop",      title: "⭐ Customer Feedback / NPS Loop",  ownerApp: "retail",       requiredApps: ["retail", "restaurant", "crm"] },
  { panelId: "panel-loyalty-wallet",         title: "🎁 Customer Loyalty Wallet",       ownerApp: "retail",       requiredApps: ["retail", "restaurant", "crm"] },

  // ---- CRMSFlow (3 Tools: Quotes, Recurring AMC & Broadcasts) ----
  { panelId: "panel-quote-to-invoice",       title: "📄 Quote-to-Invoice Hub",          ownerApp: "crm",          requiredApps: ["crm", "distribution", "accounts"] },
  { panelId: "panel-recurring-amc",          title: "🔁 Recurring & AMC Billing",       ownerApp: "crm",          requiredApps: ["crm", "accounts"] },
  { panelId: "panel-wa-broadcast",           title: "📣 WhatsApp Broadcasts",           ownerApp: "crm",          requiredApps: ["crm", "retail", "distribution"] },

  // ---- HRMSFlow (2 Tools: Attendance Slip & Staff Expense / TA-DA) ----
  { panelId: "panel-staff-expense-tada",     title: "🧳 Staff Expense & TA/DA",         ownerApp: "hrms",         requiredApps: ["hrms"] },
  { panelId: "panel-staff-attendance-slip",  title: "🕒 Staff Attendance WA Slip",      ownerApp: "hrms",         requiredApps: ["hrms"] },

  // ---- FlowVerse-ERP Suite Hub (6 Always-Included Suite Utilities) ----
  { panelId: "panel-daily-owner-digest",     title: "📊 9 PM Owner Digest",             ownerApp: "suite",        requiredApps: [] },
  { panelId: "panel-multi-branch-rollup",    title: "🏢 Multi-Branch Rollup",           ownerApp: "suite",        requiredApps: [] },
  { panelId: "panel-pwa-install-hub",        title: "📲 Save Apps to Home Screen",      ownerApp: "suite",        requiredApps: [] },
  { panelId: "panel-business-size-presets",  title: "🇮🇳 ATO Business Category",       ownerApp: "suite",        requiredApps: [] },
  { panelId: "pilot-readiness-card",         title: "🚀 Pilot Readiness Score",         ownerApp: "suite",        requiredApps: [] },
  { panelId: "customer-guide-card",          title: "🧭 Guided Next Steps",             ownerApp: "suite",        requiredApps: [] },

  // ---- v66.0 Phases 56, 57 & 58 (9 New App-Scoped 1-Tap Tools -> 58 Total!) ----
  { panelId: "panel-ca-audit-binder",        title: "📚 CA Audit Working-Paper Binder", ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "audit-bank" },
  { panelId: "panel-cheque-payment-advice",  title: "🖋️ Bank Cheque & Payment Advice",  ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "audit-bank" },
  { panelId: "panel-msme-udyam-tracker",     title: "🏭 MSME Udyam / 43B(h) Tracker",   ownerApp: "accounts",     requiredApps: ["accounts", "stock", "distribution"], accountsTab: "audit-bank" },
  { panelId: "panel-barcode-shelf-labels",   title: "🏷️ Barcode / QR Shelf Labels",     ownerApp: "stock",        requiredApps: ["stock", "retail", "distribution"] },
  { panelId: "panel-ra-bill-retention",      title: "🏗️ RA-Bill Retention & Mob-Adv",   ownerApp: "build",        requiredApps: ["build", "accounts"] },
  { panelId: "panel-scrap-recovery-tracker", title: "♻️ Scrap / By-Product Recovery",   ownerApp: "stock",        requiredApps: ["stock", "build"] },
  { panelId: "panel-beat-coverage-scorecard",title: "🗺️ Beat Coverage & Strike-Rate",   ownerApp: "distribution", requiredApps: ["distribution"] },
  { panelId: "panel-scheme-roi-evaluator",   title: "🎉 Festive Combo / Scheme ROI",    ownerApp: "retail",       requiredApps: ["retail", "distribution", "restaurant"] },
  { panelId: "panel-amc-renewal-queue",      title: "🔔 Multi-Channel Renewal Queue",   ownerApp: "crm",          requiredApps: ["crm", "accounts", "distribution"] },

  // ---- v66.0 Phases 59, 60 & 61 (9 New App-Scoped 1-Tap Tools -> 67 Total!) ----
  { panelId: "panel-gstr3b-setoff-88a",      title: "⚖️ GSTR-3B Rule 88A Set-Off",      ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "tax-bglc" },
  { panelId: "panel-advance-tax-est",        title: "🧾 Advance-Tax Estimator",         ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "tax-bglc" },
  { panelId: "panel-bglc-expiry-register",   title: "🏦 BG / LC Expiry & Margin",       ownerApp: "accounts",     requiredApps: ["accounts", "build", "distribution"], accountsTab: "tax-bglc" },
  { panelId: "panel-recipe-food-cost",       title: "🍽️ Recipe & Food-Cost Variance",   ownerApp: "restaurant",   requiredApps: ["restaurant", "stock"] },
  { panelId: "panel-site-equip-fuel",        title: "🚜 Equipment Hire & Fuel Log",     ownerApp: "build",        requiredApps: ["build", "stock"] },
  { panelId: "panel-dead-stock-liquidator",  title: "📉 Dead-Stock Liquidation Plan",   ownerApp: "stock",        requiredApps: ["stock", "retail", "distribution"] },
  { panelId: "panel-gratuity-bonus-est",     title: "🏅 Gratuity, Bonus & Leave Liab.", ownerApp: "hrms",         requiredApps: ["hrms", "accounts"] },
  { panelId: "panel-lead-cac-roi",           title: "📣 Lead-Source CAC & Channel ROI", ownerApp: "crm",          requiredApps: ["crm"] },
  { panelId: "panel-van-load-planner",       title: "🚛 Van-Load Weight / Cube Plan",   ownerApp: "distribution", requiredApps: ["distribution", "stock"] },

  // ---- v66.0 Phases 62, 63 & 64 (9 New App-Scoped 1-Tap Tools -> 76 Total!) ----
  { panelId: "panel-rcm-self-invoice",       title: "🧾 RCM Liability & Self-Invoice",  ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "rcm-treasury" },
  { panelId: "panel-multibank-cash-sweep",   title: "🏦 Multi-Bank Cash & Sweep",       ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "rcm-treasury" },
  { panelId: "panel-vendor-balance-confirm", title: "📜 Vendor Balance Confirmation",   ownerApp: "accounts",     requiredApps: ["accounts", "stock", "distribution"], accountsTab: "rcm-treasury" },
  { panelId: "panel-stock-shrinkage-audit",  title: "🔍 Stock Shrinkage & Pilferage",   ownerApp: "stock",        requiredApps: ["stock", "retail", "distribution"] },
  { panelId: "panel-boq-steel-cement-recon", title: "🏗️ BOQ Steel / Cement Recon",     ownerApp: "build",        requiredApps: ["build", "stock"] },
  { panelId: "panel-menu-engineering-matrix",title: "🍽️ Table-Turn & Menu Matrix",      ownerApp: "restaurant",   requiredApps: ["restaurant"] },
  { panelId: "panel-employee-fnf-letter",    title: "📄 Employee FnF & Exp. Letter",    ownerApp: "hrms",         requiredApps: ["hrms", "accounts"] },
  { panelId: "panel-weighted-pipeline-fc",   title: "📈 Weighted Pipeline Forecast",    ownerApp: "crm",          requiredApps: ["crm"] },
  { panelId: "panel-secondary-sit-tracker",  title: "📦 Secondary Sales & Retailer SIT",ownerApp: "distribution", requiredApps: ["distribution"] },

  // ---- v66.0 Phases 65, 66 & 67 (9 New App-Scoped 1-Tap Tools -> 85 Total!) ----
  { panelId: "panel-itc-hold-blocker",       title: "🛡️ Vendor ITC-Hold Blocker (2B)",  ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "itc-capital" },
  { panelId: "panel-branch-cost-center-pnl", title: "🏢 Branch Cost-Center P&L",        ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "itc-capital" },
  { panelId: "panel-partner-capital-ledger", title: "🤝 Partner Capital & Sec 40(b)",   ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "itc-capital" },
  { panelId: "panel-moq-eoq-planner",        title: "📐 MOQ & EOQ Purchase Planner",    ownerApp: "stock",        requiredApps: ["stock", "distribution", "build"] },
  { panelId: "panel-boq-scurve-billing",     title: "📊 BOQ S-Curve & Milestone Bill",  ownerApp: "build",        requiredApps: ["build", "accounts"] },
  { panelId: "panel-kitchen-prep-indent",    title: "🍳 Kitchen Par-Level Daily Indent",ownerApp: "restaurant",   requiredApps: ["restaurant", "stock"] },
  { panelId: "panel-shift-ot-night-calc",    title: "🌙 Shift OT & Night Allowance",    ownerApp: "hrms",         requiredApps: ["hrms", "accounts"] },
  { panelId: "panel-support-sla-aging",      title: "🚨 Support SLA & Escalation Desk", ownerApp: "crm",          requiredApps: ["crm"] },
  { panelId: "panel-retailer-credit-score",  title: "💳 Retailer Credit-Score & Limit", ownerApp: "distribution", requiredApps: ["distribution", "accounts"] },

  // ---- v66.0 Phases 68, 69 & 70 (9 New App-Scoped 1-Tap Tools -> 94 Total!) ----
  { panelId: "panel-gstr1-hsn-table12",      title: "🔎 GSTR-1 Table 12 HSN Validator", ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "hsn-194q" },
  { panelId: "panel-interbranch-contra-recon",title: "🔁 Inter-Branch Contra Recon",    ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "hsn-194q" },
  { panelId: "panel-sec194q-206c1h-checker", title: "⚖️ Sec 194Q vs 206C(1H) Checker",  ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "hsn-194q" },
  { panelId: "panel-cashier-till-audit",     title: "💵 Cashier Shift & Till Auditor",  ownerApp: "retail",       requiredApps: ["retail"] },
  { panelId: "panel-aggregator-payout-recon",title: "🛵 Swiggy / Zomato Payout Recon",  ownerApp: "restaurant",   requiredApps: ["restaurant"] },
  { panelId: "panel-batch-recall-tracer",    title: "🧬 Batch-Recall & Lot Tracer",     ownerApp: "stock",        requiredApps: ["stock", "distribution", "retail"] },
  { panelId: "panel-bbs-steel-estimator",    title: "🏗️ Construction BBS Steel Weight", ownerApp: "build",        requiredApps: ["build", "stock"] },
  { panelId: "panel-principal-claims-ledger",title: "🧾 Principal Claims & Damage",     ownerApp: "distribution", requiredApps: ["distribution", "accounts"] },
  { panelId: "panel-employee-loan-emi",      title: "💼 Employee Loan / Advance EMI",   ownerApp: "hrms",         requiredApps: ["hrms", "accounts"] },

  // ---- v66.0 Phases 71, 72 & 73 (9 New App-Scoped 1-Tap Tools -> 103 Total!) ----
  { panelId: "panel-forex-as11-reval",       title: "💱 Forex AS 11 Revaluation",       ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "forex-cma" },
  { panelId: "panel-indirect-cashflow-as3",  title: "💧 Indirect Cash-Flow (AS 3)",     ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "forex-cma" },
  { panelId: "panel-bank-cma-pack",          title: "🏛️ Bank CMA Data & MPBF Pack",    ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "forex-cma" },
  { panelId: "panel-customer-winback-play",  title: "🔄 Customer Win-Back Playbook",    ownerApp: "crm",          requiredApps: ["crm", "retail", "distribution"] },
  { panelId: "panel-retail-category-gmroi",  title: "🏬 Category GMROI & Shelf Prod.",  ownerApp: "retail",       requiredApps: ["retail", "stock"] },
  { panelId: "panel-territory-quota-inc",    title: "🎯 Territory Quota & Incentives",  ownerApp: "distribution", requiredApps: ["distribution", "crm"] },
  { panelId: "panel-construction-dlp-cal",   title: "🛡️ Construction DLP & Retention",  ownerApp: "build",        requiredApps: ["build", "accounts"] },
  { panelId: "panel-banquet-catering-cost",  title: "🎊 Banquet / Catering Event Cost", ownerApp: "restaurant",   requiredApps: ["restaurant"] },
  { panelId: "panel-offer-letter-ctc",       title: "📝 Offer-Letter, CTC & Probation", ownerApp: "hrms",         requiredApps: ["hrms"] },

  // ---- v66.0 Phases 75 & 76 (6 New App-Scoped 1-Tap Tools -> 109 Total Customer Tools!) ----
  { panelId: "panel-form3cd-clause44",       title: "🧾 Form 3CD Clause 44 Tax Audit",  ownerApp: "accounts",     requiredApps: ["accounts"], accountsTab: "audit-3cd" },
  { panelId: "panel-asset-qr-audit",         title: "🏷️ Fixed-Asset Tag QR & Audit",    ownerApp: "accounts",     requiredApps: ["accounts", "stock"], accountsTab: "audit-3cd" },
  { panelId: "panel-import-landed-cost",     title: "🚢 Import Landed-Cost Allocator",  ownerApp: "stock",        requiredApps: ["stock", "distribution", "accounts"] },
  { panelId: "panel-global-command-search",  title: "🔍 Global Command Search (EN/HI)", ownerApp: "suite",        requiredApps: [] },
  { panelId: "panel-exec-briefing-presets",  title: "📋 Executive Briefing Presets",    ownerApp: "suite",        requiredApps: [] },
  { panelId: "panel-guided-demo-tour",       title: "🎬 Guided 8-App Demo Tour Pack",   ownerApp: "suite",        requiredApps: [] }
]);

export function evaluateToolEntitlement(panelId, enabledApps = [], isAdmin = false) {
  const tool = FLOWVERSE_TOOL_REGISTRY.find((t) => t.panelId === panelId) || null;
  if (!tool) return { allowed: true, tool: null, ownerName: "FlowVerse Suite", requiredLabels: [] };
  const appMap = Object.fromEntries(FLOWVERSE_APPS.map((a) => [a.id, a.name]));
  const ownerName = tool.ownerApp === "suite" ? "FlowVerse Suite" : (appMap[tool.ownerApp] || tool.ownerApp);
  const req = Array.isArray(tool.requiredApps) ? tool.requiredApps : [];
  const requiredLabels = req.map((id) => appMap[id] || id);
  if (isAdmin || req.length === 0) {
    return { allowed: true, tool, ownerName, requiredLabels };
  }
  const activeSet = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  const allowed = req.some((id) => activeSet.has(id));
  return { allowed, tool, ownerName, requiredLabels };
}

// ==============================================================================
// PHASE 53B: Automated Vendor Rate-Comparison & RFQ Matrix (StockFlow-ERP)
// ==============================================================================
export function computeVendorRfqComparison({ itemName = "Raw Material", qty = 100, quotes = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const safeQty = Math.max(1, r2(qty || 1));
  const rows = [];

  for (const q of Array.isArray(quotes) ? quotes : []) {
    if (!q || !String(q.vendorName || "").trim()) continue;
    const unitRate = Math.max(0, r2(q.unitRateInr ?? q.rateInr ?? 0));
    const freight = Math.max(0, r2(q.freightInr ?? 0));
    const gstPct = Math.min(28, Math.max(0, Number(q.gstRate ?? 18)));
    const leadDays = Math.max(0, Math.round(Number(q.leadDays ?? 3)));
    const creditDays = Math.max(0, Math.round(Number(q.creditDays ?? 0)));
    const taxableTotal = r2(unitRate * safeQty + freight);
    const gstInr = r2((taxableTotal * gstPct) / 100);
    const landedTotalInr = r2(taxableTotal + gstInr);
    const effectiveUnitLandedInr = r2(landedTotalInr / safeQty);
    rows.push({
      vendorName: String(q.vendorName).trim(),
      unitRateInr: unitRate,
      freightInr: freight,
      gstRate: gstPct,
      leadDays,
      creditDays,
      taxableTotalInr: taxableTotal,
      landedTotalInr,
      effectiveUnitLandedInr
    });
  }

  rows.sort((a, b) => a.landedTotalInr - b.landedTotalInr || a.leadDays - b.leadDays);
  const lowest = rows[0] || null;
  const highest = rows[rows.length - 1] || null;
  const savingsVsHighestInr = lowest && highest ? r2(highest.landedTotalInr - lowest.landedTotalInr) : 0;

  return {
    itemName: String(itemName || "Material").trim(),
    qty: safeQty,
    quoteCount: rows.length,
    recommendedVendor: lowest ? lowest.vendorName : "",
    lowestLandedInr: lowest ? lowest.landedTotalInr : 0,
    savingsVsHighestInr,
    rows: rows.map((r, idx) => ({
      ...r,
      rank: `L${idx + 1}`,
      deltaFromL1Inr: lowest ? r2(r.landedTotalInr - lowest.landedTotalInr) : 0
    }))
  };
}

export function buildVendorRfqCsv(rfq = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Rank", "Item", "Qty", "Vendor", "Unit Rate", "Freight", "GST %", "Landed Total (INR)", "Effective/Unit", "Lead Days", "Credit Days", "Diff vs L1"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(rfq.rows) ? rfq.rows : []) {
    lines.push([
      r.rank, rfq.itemName || "", rfq.qty || 1, r.vendorName,
      Number(r.unitRateInr).toFixed(2), Number(r.freightInr).toFixed(2), r.gstRate,
      Number(r.landedTotalInr).toFixed(2), Number(r.effectiveUnitLandedInr).toFixed(2),
      r.leadDays, r.creditDays, Number(r.deltaFromL1Inr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 53C: Smart Credit-Note / Sales-Return Reason Analytics (DistributionFlow / RetailFlow)
// ==============================================================================
export function analyzeSalesReturnReasons({ grossSalesInr = 0, returns = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const sales = Math.max(0, r2(grossSalesInr));
  let totalReturnInr = 0;
  const reasonMap = new Map();

  for (const ret of Array.isArray(returns) ? returns : []) {
    if (!ret || typeof ret !== "object") continue;
    const amt = Math.max(0, r2(ret.amountInr ?? ret.valueInr ?? 0));
    if (!(amt > 0)) continue;
    const reason = String(ret.reason || "OTHER").trim().toUpperCase();
    totalReturnInr = r2(totalReturnInr + amt);
    const cur = reasonMap.get(reason) || { reason, count: 0, amountInr: 0 };
    cur.count += 1;
    cur.amountInr = r2(cur.amountInr + amt);
    reasonMap.set(reason, cur);
  }

  const breakdown = [...reasonMap.values()]
    .map((x) => ({ ...x, sharePct: totalReturnInr > 0 ? Math.round((x.amountInr / totalReturnInr) * 1000) / 10 : 0 }))
    .sort((a, b) => b.amountInr - a.amountInr);
  const returnRatePct = sales > 0 ? Math.round((totalReturnInr / sales) * 1000) / 10 : 0;

  return {
    grossSalesInr: sales,
    returnCount: Array.isArray(returns) ? returns.length : 0,
    totalReturnInr,
    returnRatePct,
    topReason: breakdown[0]?.reason || "NONE",
    alertTone: returnRatePct >= 5 ? "error" : returnRatePct >= 2 ? "warn" : "ok",
    breakdown
  };
}

export function buildSalesReturnsCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Return Reason", "Credit Notes Count", "Total Value (INR)", "Share %"];
  const lines = [hdr.map(safe).join(",")];
  for (const b of Array.isArray(res.breakdown) ? res.breakdown : []) {
    lines.push([b.reason, b.count, Number(b.amountInr).toFixed(2), b.sharePct].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 54B: Automated Staff Expense & Travel-Allowance (TA/DA) Desk (HRMSFlow)
// ==============================================================================
export function evaluateStaffExpenseClaims(claims = [], kmRateInr = 8, dailyDaCapInr = 600) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const kmRate = Math.max(0, r2(kmRateInr ?? 8));
  const daCap = Math.max(0, r2(dailyDaCapInr ?? 600));

  let totalPendingInr = 0;
  let totalApprovedInr = 0;
  let totalPaidInr = 0;
  let policyFlagCount = 0;
  const rows = [];

  for (const c of Array.isArray(claims) ? claims : []) {
    if (!c || typeof c !== "object") continue;
    const km = Math.max(0, r2(c.travelKm ?? 0));
    const taInr = r2(km * kmRate);
    const daInr = Math.max(0, r2(c.daAmountInr ?? 0));
    const otherInr = Math.max(0, r2(c.lodgingOtherInr ?? 0));
    const totalClaimInr = r2(taInr + daInr + otherInr);
    const status = ["PENDING", "APPROVED", "PAID", "REJECTED"].includes(String(c.status || "PENDING").toUpperCase())
      ? String(c.status || "PENDING").toUpperCase()
      : "PENDING";
    const overDaCap = daCap > 0 && daInr > daCap;
    if (overDaCap) policyFlagCount += 1;

    if (status === "PENDING") totalPendingInr = r2(totalPendingInr + totalClaimInr);
    else if (status === "APPROVED") totalApprovedInr = r2(totalApprovedInr + totalClaimInr);
    else if (status === "PAID") totalPaidInr = r2(totalPaidInr + totalClaimInr);

    rows.push({
      id: String(c.id || `exp_${rows.length + 1}`),
      staffName: String(c.staffName || "Staff").trim(),
      claimDate: isValidIsoDate(c.claimDate) ? c.claimDate : getTodayIstIso(),
      travelKm: km,
      taInr,
      daInr,
      otherInr,
      totalClaimInr,
      overDaCap,
      status,
      notes: String(c.notes || "").trim()
    });
  }

  return {
    claimCount: rows.length,
    totalPendingInr,
    totalApprovedInr,
    totalPaidInr,
    policyFlagCount,
    rows
  };
}

export function buildStaffExpenseCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Date", "Staff Name", "Travel Km", "TA (INR)", "DA (INR)", "Other (INR)", "Total Claim (INR)", "DA Cap Flag", "Status"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.claimDate, r.staffName, r.travelKm, Number(r.taInr).toFixed(2), Number(r.daInr).toFixed(2),
      Number(r.otherInr).toFixed(2), Number(r.totalClaimInr).toFixed(2), r.overDaCap ? "OVER_CAP" : "OK", r.status
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 54C: Smart Multi-Godown Reorder & Transfer Optimizer (StockFlow-ERP)
// ==============================================================================
export function optimizeMultiGodownTransfers(stockRows = []) {
  const bySku = new Map();
  for (const r of Array.isArray(stockRows) ? stockRows : []) {
    if (!r || !String(r.sku || "").trim()) continue;
    const sku = String(r.sku).trim().toUpperCase();
    const list = bySku.get(sku) || [];
    list.push({
      sku,
      itemName: String(r.itemName || sku).trim(),
      godown: String(r.godown || "Main").trim(),
      stockQty: Math.max(0, Number(r.stockQty ?? 0)),
      minQty: Math.max(0, Number(r.minQty ?? 0)),
      maxQty: Math.max(0, Number(r.maxQty ?? (Number(r.minQty ?? 0) * 2)))
    });
    bySku.set(sku, list);
  }

  const transfers = [];
  const externalReorders = [];

  for (const [sku, list] of bySku.entries()) {
    const donors = list
      .map((x) => ({ ...x, surplus: Math.max(0, x.stockQty - x.minQty) }))
      .filter((x) => x.surplus > 0)
      .sort((a, b) => b.surplus - a.surplus);
    const deficits = list
      .map((x) => ({ ...x, need: Math.max(0, x.minQty - x.stockQty) }))
      .filter((x) => x.need > 0)
      .sort((a, b) => b.need - a.need);

    for (const def of deficits) {
      let remaining = def.need;
      for (const don of donors) {
        if (remaining <= 0 || don.surplus <= 0 || don.godown === def.godown) continue;
        const move = Math.min(remaining, don.surplus);
        don.surplus -= move;
        remaining -= move;
        transfers.push({
          sku,
          itemName: def.itemName,
          fromGodown: don.godown,
          toGodown: def.godown,
          transferQty: Math.round(move * 100) / 100
        });
      }
      if (remaining > 0) {
        externalReorders.push({
          sku,
          itemName: def.itemName,
          godown: def.godown,
          poQtyNeeded: Math.round(remaining * 100) / 100
        });
      }
    }
  }

  return {
    skuCount: bySku.size,
    internalTransferCount: transfers.length,
    externalPoCount: externalReorders.length,
    transfers,
    externalReorders
  };
}

export function buildGodownOptimizerCsv(opt = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Action Type", "SKU", "Item", "From Godown", "To Godown", "Recommended Qty"];
  const lines = [hdr.map(safe).join(",")];
  for (const t of Array.isArray(opt.transfers) ? opt.transfers : []) {
    lines.push(["INTERNAL_TRANSFER", t.sku, t.itemName, t.fromGodown, t.toGodown, t.transferQty].map(safe).join(","));
  }
  for (const p of Array.isArray(opt.externalReorders) ? opt.externalReorders : []) {
    lines.push(["EXTERNAL_PO_REORDER", p.sku, p.itemName, "SUPPLIER", p.godown, p.poQtyNeeded].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ==============================================================================
// PHASE 55B: Automated Customer ABC / RFM Segmentation Engine (Retail / Dist / CRM)
// ==============================================================================
export function computeCustomerAbcRfm(customers = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  const clean = (Array.isArray(customers) ? customers : [])
    .filter((c) => c && String(c.customerName || c.name || "").trim())
    .map((c) => {
      const rev = Math.max(0, r2(c.totalRevenueInr ?? c.revenueInr ?? 0));
      const orders = Math.max(0, Math.round(Number(c.orderCount ?? c.orders ?? 0)));
      const lastDate = isValidIsoDate(c.lastOrderDate) ? c.lastOrderDate : refToday;
      const recencyDays = Math.max(0, diffIsoDays(lastDate, refToday) ?? 0);
      return {
        customerName: String(c.customerName || c.name).trim(),
        phone: String(c.phone || "").trim(),
        totalRevenueInr: rev,
        orderCount: orders,
        lastOrderDate: lastDate,
        recencyDays
      };
    })
    .sort((a, b) => b.totalRevenueInr - a.totalRevenueInr);

  const totalRevenueInr = clean.reduce((s, x) => r2(s + x.totalRevenueInr), 0);
  let cumRev = 0;
  let tierACount = 0;
  let tierBCount = 0;
  let tierCCount = 0;
  let atRiskCount = 0;

  const rows = clean.map((c) => {
    const sharePct = totalRevenueInr > 0 ? Math.round((c.totalRevenueInr / totalRevenueInr) * 1000) / 10 : 0;
    const prevCumPct = totalRevenueInr > 0 ? (cumRev / totalRevenueInr) * 100 : 100;
    cumRev = r2(cumRev + c.totalRevenueInr);
    const abcTier = prevCumPct < 70 ? "A" : prevCumPct < 90 ? "B" : "C";
    if (abcTier === "A") tierACount += 1;
    else if (abcTier === "B") tierBCount += 1;
    else tierCCount += 1;

    let rfmSegment = "REGULAR";
    if (abcTier === "A" && c.recencyDays <= 30) rfmSegment = "CHAMPION";
    else if (abcTier === "A" && c.recencyDays > 45) { rfmSegment = "AT_RISK_VIP"; atRiskCount += 1; }
    else if (c.recencyDays > 60) { rfmSegment = "DORMANT"; atRiskCount += 1; }
    else if (c.orderCount >= 4) rfmSegment = "LOYAL";

    return { ...c, sharePct, abcTier, rfmSegment };
  });

  return {
    customerCount: rows.length,
    totalRevenueInr,
    tierACount,
    tierBCount,
    tierCCount,
    atRiskCount,
    rows
  };
}

export function buildCustomerAbcRfmCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["ABC Tier", "RFM Segment", "Customer", "Phone", "Total Revenue (INR)", "Revenue Share %", "Orders", "Last Order", "Recency Days"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.abcTier, r.rfmSegment, r.customerName, r.phone || "",
      Number(r.totalRevenueInr).toFixed(2), r.sharePct, r.orderCount, r.lastOrderDate, r.recencyDays
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 ACCOUNTSFLOW COMMERCIAL RATE CARD + PHASES 57 & 58 PURE ENGINES =====
export const ACCOUNTSFLOW_COMMERCIAL_SUMMARY = Object.freeze({
  appId: "accounts",
  appName: "AccountsFlow-ERP",
  sacCode: "998314",
  gstRatePct: 18,
  starterPlanId: "accountsflow-starter",
  proPlanId: "accountsflow-pro",
  includedSuitePlanIds: Object.freeze(["b2b-commerce-combo", "buildflow-pro", "flowverse-growth-suite", "flowverse-enterprise-all"])
});

export const RA_RETENTION_KEY_PREFIX = "fv_ra_retention_v52_";
export const SCRAP_RECOVERY_KEY_PREFIX = "fv_scrap_recovery_v52_";

// ---- Phase 57A: 1-Tap Barcode / QR Shelf-Label Sheet Generator (A4 / Thermal) ----
export function parseShelfLabelLinesText(rawText = "") {
  const txt = String(rawText || "").replace(/^\ufeff/, "").trim();
  if (!txt) return [];
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (i === 0 && low.includes("sku") && (low.includes("mrp") || low.includes("name"))) continue;
    const c = splitCsvLineSimple(lines[i]);
    if (c.length < 3) continue;
    const sku = String(c[0] || "").trim().toUpperCase();
    const itemName = String(c[1] || sku).trim();
    const mrpInr = Math.max(0, Number(String(c[2] || "0").replace(/[₹,\s]/g, "")) || 0);
    if (!sku) continue;
    out.push({
      sku,
      itemName,
      mrpInr: Math.round(mrpInr * 100) / 100,
      batchNo: String(c[3] || "").trim().toUpperCase(),
      expiryStr: String(c[4] || "").trim(),
      copies: Math.min(48, Math.max(1, Math.round(Number(c[5] || 1))))
    });
  }
  return out;
}

function buildMiniBarcodeSvg(code = "") {
  const clean = String(code || "FV001").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  let x = 2;
  const rects = [];
  for (let i = 0; i < clean.length && x < 140; i++) {
    const ch = clean.charCodeAt(i);
    const w1 = (ch % 3) + 1;
    const gap = ((ch >> 2) % 2) + 1;
    const w2 = ((ch >> 3) % 2) + 1;
    rects.push(`<rect x="${x}" y="0" width="${w1}" height="28" fill="#0B1120"/>`);
    x += w1 + gap;
    rects.push(`<rect x="${x}" y="0" width="${w2}" height="28" fill="#0B1120"/>`);
    x += w2 + 2;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="30" viewBox="0 0 144 30">${rects.join("")}</svg>`;
}

export function buildBarcodeShelfLabelsHtml({ companyName = "FlowVerse Business", format = "A4", labels = [] } = {}) {
  const isThermal = String(format || "A4").toUpperCase() === "THERMAL";
  const expanded = [];
  for (const l of Array.isArray(labels) ? labels : []) {
    const cnt = Math.min(48, Math.max(1, Number(l.copies || 1)));
    for (let k = 0; k < cnt; k++) expanded.push(l);
  }
  const cards = expanded.map((l) => `
    <div class="lbl">
      <div class="co">${escapeHtml(companyName)}</div>
      <div class="nm">${escapeHtml(l.itemName)}</div>
      <div class="bc">${buildMiniBarcodeSvg(l.sku)}</div>
      <div class="meta"><code>${escapeHtml(l.sku)}</code> <strong>MRP ₹${Number(l.mrpInr || 0).toFixed(2)}</strong></div>
      ${l.batchNo || l.expiryStr ? `<div class="sub">${l.batchNo ? `Batch: ${escapeHtml(l.batchNo)}` : ""} ${l.expiryStr ? `Exp: ${escapeHtml(l.expiryStr)}` : ""}</div>` : ""}
    </div>
  `).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Shelf Labels (${isThermal ? "Thermal 50x25mm" : "A4 Sheet"})</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:12px;color:#0B1120}
.grid{display:grid;grid-template-columns:${isThermal ? "1fr" : "repeat(3,minmax(0,1fr))"};gap:${isThermal ? "6px" : "8px"}}
.lbl{border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;page-break-inside:avoid;text-align:center;${isThermal ? "width:50mm;" : ""}}
.co{font-size:9px;font-weight:800;color:#475569;text-transform:uppercase}.nm{font-size:11px;font-weight:900;margin:2px 0}.bc{margin:3px 0}.meta{display:flex;justify-content:space-between;font-size:10.5px}.sub{font-size:9px;color:#475569;margin-top:2px}</style></head>
<body><div class="grid">${cards || "<p>No labels supplied.</p>"}</div></body></html>`;
}

export function buildShelfLabelsCsv(labels = []) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["SKU", "Item Name", "MRP (INR)", "Batch", "Expiry", "Copies"];
  const lines = [hdr.map(safe).join(",")];
  for (const l of Array.isArray(labels) ? labels : []) {
    lines.push([l.sku, l.itemName, Number(l.mrpInr || 0).toFixed(2), l.batchNo || "", l.expiryStr || "", l.copies || 1].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 57B: Automated Subcontractor RA-Bill Retention & Mobilization-Advance Ledger (BuildFlow-ERP) ----
export function evaluateSubcontractorRaBillLedger(bills = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalGrossCertifiedInr = 0;
  let totalRetentionHeldInr = 0;
  let totalMobAdvRecoveredInr = 0;
  let totalTds194cInr = 0;
  let totalNetPayableInr = 0;
  const rows = [];

  for (const b of Array.isArray(bills) ? bills : []) {
    if (!b || !String(b.contractorName || "").trim()) continue;
    const gross = Math.max(0, r2(b.grossCertifiedInr ?? 0));
    if (!(gross > 0)) continue;
    const retPct = Math.min(25, Math.max(0, Number(b.retentionPct ?? 5)));
    const mobRecPct = Math.min(30, Math.max(0, Number(b.mobAdvanceRecoveryPct ?? 10)));
    const tdsPct = Math.min(20, Math.max(0, Number(b.tdsRatePct ?? 2)));
    const gstPct = Math.min(28, Math.max(0, Number(b.gstRatePct ?? 18)));

    const retentionInr = r2((gross * retPct) / 100);
    const mobRecoveryInr = r2((gross * mobRecPct) / 100);
    const tdsInr = r2((gross * tdsPct) / 100);
    const gstInr = r2((gross * gstPct) / 100);
    const netPayableInr = Math.max(0, r2(gross + gstInr - retentionInr - mobRecoveryInr - tdsInr));
    const retentionReleased = Boolean(b.retentionReleased);

    totalGrossCertifiedInr = r2(totalGrossCertifiedInr + gross);
    if (!retentionReleased) totalRetentionHeldInr = r2(totalRetentionHeldInr + retentionInr);
    totalMobAdvRecoveredInr = r2(totalMobAdvRecoveredInr + mobRecoveryInr);
    totalTds194cInr = r2(totalTds194cInr + tdsInr);
    totalNetPayableInr = r2(totalNetPayableInr + netPayableInr);

    rows.push({
      id: String(b.id || `ra_${rows.length + 1}`),
      raBillNo: String(b.raBillNo || `RA-${rows.length + 1}`).trim().toUpperCase(),
      projectName: String(b.projectName || "Main Site").trim(),
      contractorName: String(b.contractorName).trim(),
      grossCertifiedInr: gross,
      gstInr,
      retentionPct: retPct,
      retentionInr,
      retentionReleased,
      mobAdvanceRecoveryPct: mobRecPct,
      mobRecoveryInr,
      tdsRatePct: tdsPct,
      tdsInr,
      netPayableInr
    });
  }

  return {
    billCount: rows.length,
    totalGrossCertifiedInr,
    totalRetentionHeldInr,
    totalMobAdvRecoveredInr,
    totalTds194cInr,
    totalNetPayableInr,
    rows
  };
}

export function buildRaBillRetentionCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["RA Bill No", "Project", "Contractor", "Gross Certified", "GST", "Retention Held", "Retention Released", "Mob Adv Recovery", "TDS 194C", "Net Payable"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.raBillNo, r.projectName, r.contractorName, Number(r.grossCertifiedInr).toFixed(2), Number(r.gstInr).toFixed(2),
      Number(r.retentionInr).toFixed(2), r.retentionReleased ? "YES" : "HELD",
      Number(r.mobRecoveryInr).toFixed(2), Number(r.tdsInr).toFixed(2), Number(r.netPayableInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 57C: Smart Scrap / By-Product Recovery Valuation Tracker (StockFlow / BuildFlow) ----
export function evaluateScrapRecoveryValuation(entries = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalGrossRecoveryInr = 0;
  let totalGstOnScrapInr = 0;
  let totalNetCogsCreditInr = 0;
  let totalWeightKg = 0;
  const rows = [];

  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || !String(e.scrapMaterial || "").trim()) continue;
    const qty = Math.max(0, r2(e.qty ?? 0));
    const rate = Math.max(0, r2(e.rateInr ?? 0));
    const gstPct = Math.min(28, Math.max(0, Number(e.gstRate ?? 18)));
    const handlingCost = Math.max(0, r2(e.handlingCostInr ?? 0));
    if (!(qty > 0)) continue;
    const grossVal = r2(qty * rate);
    const gstVal = r2((grossVal * gstPct) / 100);
    const netCredit = Math.max(0, r2(grossVal - handlingCost));
    const unit = String(e.unit || "KG").trim().toUpperCase();
    if (unit === "KG") totalWeightKg = r2(totalWeightKg + qty);

    totalGrossRecoveryInr = r2(totalGrossRecoveryInr + grossVal);
    totalGstOnScrapInr = r2(totalGstOnScrapInr + gstVal);
    totalNetCogsCreditInr = r2(totalNetCogsCreditInr + netCredit);

    rows.push({
      id: String(e.id || `scr_${rows.length + 1}`),
      scrapMaterial: String(e.scrapMaterial).trim(),
      sourceBatch: String(e.sourceBatch || "General").trim(),
      qty,
      unit,
      rateInr: rate,
      gstRate: gstPct,
      grossRecoveryInr: grossVal,
      gstOnScrapInr: gstVal,
      handlingCostInr: handlingCost,
      netCogsCreditInr: netCredit
    });
  }

  return {
    entryCount: rows.length,
    totalWeightKg,
    totalGrossRecoveryInr,
    totalGstOnScrapInr,
    totalNetCogsCreditInr,
    rows
  };
}

export function buildScrapRecoveryCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Scrap Material", "Source Batch", "Qty", "Unit", "Rate (INR)", "Gross Realization", "GST %", "GST Output", "Handling Cost", "Net COGS Credit"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.scrapMaterial, r.sourceBatch, r.qty, r.unit, Number(r.rateInr).toFixed(2),
      Number(r.grossRecoveryInr).toFixed(2), r.gstRate, Number(r.gstOnScrapInr).toFixed(2),
      Number(r.handlingCostInr).toFixed(2), Number(r.netCogsCreditInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 58A: 1-Tap Beat-Route Outlet Coverage & Strike-Rate Scorecard (DistributionFlow) ----
export function evaluateBeatCoverageScorecard(beats = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalScheduled = 0;
  let totalVisited = 0;
  let totalProductive = 0;
  let totalOrderValueInr = 0;
  const rows = [];

  for (const b of Array.isArray(beats) ? beats : []) {
    if (!b || !String(b.beatName || "").trim()) continue;
    const sched = Math.max(1, Math.round(Number(b.scheduledOutlets ?? 0)));
    const visited = Math.min(sched, Math.max(0, Math.round(Number(b.visitedOutlets ?? 0))));
    const prod = Math.min(visited, Math.max(0, Math.round(Number(b.productiveOutlets ?? 0))));
    const orderVal = Math.max(0, r2(b.orderValueInr ?? 0));

    const coveragePct = Math.round((visited / sched) * 1000) / 10;
    const strikeRatePct = visited > 0 ? Math.round((prod / visited) * 1000) / 10 : 0;
    const avgBillValueInr = prod > 0 ? r2(orderVal / prod) : 0;
    const grade = coveragePct >= 85 && strikeRatePct >= 65 ? "EXCELLENT" : coveragePct >= 70 && strikeRatePct >= 50 ? "ON_TRACK" : "NEEDS_COACHING";

    totalScheduled += sched;
    totalVisited += visited;
    totalProductive += prod;
    totalOrderValueInr = r2(totalOrderValueInr + orderVal);

    rows.push({
      beatName: String(b.beatName).trim(),
      fosName: String(b.fosName || "Sales Rep").trim(),
      scheduledOutlets: sched,
      visitedOutlets: visited,
      productiveOutlets: prod,
      coveragePct,
      strikeRatePct,
      orderValueInr: orderVal,
      avgBillValueInr,
      grade
    });
  }

  rows.sort((a, b) => b.orderValueInr - a.orderValueInr);
  return {
    beatCount: rows.length,
    totalScheduled,
    totalVisited,
    totalProductive,
    totalOrderValueInr,
    overallCoveragePct: totalScheduled > 0 ? Math.round((totalVisited / totalScheduled) * 1000) / 10 : 0,
    overallStrikeRatePct: totalVisited > 0 ? Math.round((totalProductive / totalVisited) * 1000) / 10 : 0,
    overallAvgBillInr: totalProductive > 0 ? r2(totalOrderValueInr / totalProductive) : 0,
    rows
  };
}

export function buildBeatScorecardCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Beat Route", "FOS / Rep", "Scheduled", "Visited", "Productive", "Coverage %", "Strike Rate %", "Order Value (INR)", "Avg Bill (INR)", "Grade"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.beatName, r.fosName, r.scheduledOutlets, r.visitedOutlets, r.productiveOutlets,
      r.coveragePct, r.strikeRatePct, Number(r.orderValueInr).toFixed(2), Number(r.avgBillValueInr).toFixed(2), r.grade
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 58B: Automated Festive Combo / Scheme ROI Evaluator (Retail / Dist / Restaurant) ----
export function evaluateFestiveSchemeRoi({
  schemeName = "Diwali Combo Offer",
  baseUnitCostInr = 0,
  baseSellingPriceInr = 0,
  baselineMonthlyUnits = 100,
  schemeDiscountPct = 10,
  freeUnitsPer100 = 0,
  expectedVolumeLiftPct = 35,
  marketingSpendInr = 0
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const cost = Math.max(0, r2(baseUnitCostInr));
  const price = Math.max(0, r2(baseSellingPriceInr));
  const baseUnits = Math.max(1, Math.round(Number(baselineMonthlyUnits || 1)));
  const discPct = Math.min(80, Math.max(0, Number(schemeDiscountPct || 0)));
  const freePer100 = Math.min(100, Math.max(0, Number(freeUnitsPer100 || 0)));
  const liftPct = Math.max(0, Number(expectedVolumeLiftPct || 0));
  const mktSpend = Math.max(0, r2(marketingSpendInr));

  const baselineMarginUnit = r2(price - cost);
  const baselineProfitInr = r2(baselineMarginUnit * baseUnits);

  const promoPaidUnits = Math.round(baseUnits * (1 + liftPct / 100));
  const promoFreeUnits = Math.round((promoPaidUnits * freePer100) / 100);
  const promoPrice = r2(price * (1 - discPct / 100));
  const promoRevenueInr = r2(promoPrice * promoPaidUnits);
  const promoCogsInr = r2(cost * (promoPaidUnits + promoFreeUnits));
  const promoGrossProfitInr = r2(promoRevenueInr - promoCogsInr);
  const promoNetProfitInr = r2(promoGrossProfitInr - mktSpend);

  const incrementalProfitInr = r2(promoNetProfitInr - baselineProfitInr);
  const promoCostInr = r2((price - promoPrice) * promoPaidUnits + cost * promoFreeUnits + mktSpend);
  const schemeRoiPct = promoCostInr > 0 ? Math.round((incrementalProfitInr / promoCostInr) * 1000) / 10 : 0;

  const effectiveUnitMarginPromo = promoPaidUnits > 0 ? (promoGrossProfitInr / promoPaidUnits) : 0;
  const breakEvenLiftPct = effectiveUnitMarginPromo > 0
    ? Math.max(0, Math.round((((baselineProfitInr + mktSpend) / effectiveUnitMarginPromo / baseUnits) - 1) * 1000) / 10)
    : null;

  const verdict = incrementalProfitInr > 0 ? "GO_PROFITABLE" : incrementalProfitInr === 0 ? "BREAK_EVEN" : "NO_GO_MARGIN_EROSION";

  return {
    schemeName: String(schemeName || "Festive Scheme").trim(),
    baselineProfitInr,
    promoPaidUnits,
    promoFreeUnits,
    promoPriceInr: promoPrice,
    promoRevenueInr,
    promoNetProfitInr,
    promoCostInr,
    incrementalProfitInr,
    schemeRoiPct,
    breakEvenLiftPct,
    verdict
  };
}

// ---- Phase 58C: Smart Multi-Channel AMC / Renewal Auto-Follow-Up Queue (CRM / Accounts / Dist) ----
export function evaluateAmcRenewalQueue(contracts = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;

  let dueWithin30dInr = 0;
  let lapsedInr = 0;
  let urgentCount = 0;
  const rows = [];

  for (const c of Array.isArray(contracts) ? contracts : []) {
    if (!c || !String(c.customerName || "").trim()) continue;
    const renewalDate = isValidIsoDate(c.renewalDate) ? c.renewalDate : refToday;
    const amt = Math.max(0, r2(c.annualValueInr ?? c.amountInr ?? 0));
    const daysLeft = diffIsoDays(refToday, renewalDate) ?? 0;
    const statusRaw = String(c.status || "OPEN").toUpperCase();
    if (statusRaw === "RENEWED") continue;

    let bucket = "FUTURE";
    let tone = "ok";
    let cadence = "Scheduled";
    if (daysLeft < 0) {
      bucket = "LAPSED";
      tone = "error";
      cadence = `Lapsed ${Math.abs(daysLeft)}d ago (Win-Back Call + WA)`;
      lapsedInr = r2(lapsedInr + amt);
      urgentCount += 1;
    } else if (daysLeft === 0) {
      bucket = "T_0_TODAY";
      tone = "error";
      cadence = "Due TODAY (WhatsApp + Phone + UPI Link)";
      dueWithin30dInr = r2(dueWithin30dInr + amt);
      urgentCount += 1;
    } else if (daysLeft <= 7) {
      bucket = "T_7_URGENT";
      tone = "warn";
      cadence = `Due in ${daysLeft}d (WhatsApp + Email Reminder)`;
      dueWithin30dInr = r2(dueWithin30dInr + amt);
      urgentCount += 1;
    } else if (daysLeft <= 15) {
      bucket = "T_15_FOLLOWUP";
      tone = "warn";
      cadence = `Due in ${daysLeft}d (Send Renewal Proforma)`;
      dueWithin30dInr = r2(dueWithin30dInr + amt);
    } else if (daysLeft <= 30) {
      bucket = "T_30_EARLY";
      tone = "info";
      cadence = `Due in ${daysLeft}d (Early-Bird Renewal Offer)`;
      dueWithin30dInr = r2(dueWithin30dInr + amt);
    }

    rows.push({
      id: String(c.id || `ren_${rows.length + 1}`),
      customerName: String(c.customerName).trim(),
      phone: String(c.phone || "").trim(),
      email: String(c.email || "").trim(),
      planTitle: String(c.planTitle || "Annual AMC").trim(),
      renewalDate,
      daysLeft,
      annualValueInr: amt,
      bucket,
      tone,
      cadence
    });
  }

  const rank = { LAPSED: 0, T_0_TODAY: 1, T_7_URGENT: 2, T_15_FOLLOWUP: 3, T_30_EARLY: 4, FUTURE: 5 };
  rows.sort((a, b) => (rank[a.bucket] ?? 9) - (rank[b.bucket] ?? 9) || a.daysLeft - b.daysLeft);

  return {
    queueCount: rows.length,
    urgentCount,
    dueWithin30dInr,
    lapsedInr,
    rows
  };
}

export function buildAmcRenewalFollowUpText({ companyName = "FlowVerse Business", item = {} } = {}) {
  const amt = `₹${Math.round(Number(item.annualValueInr || 0)).toLocaleString("en-IN")}`;
  return [
    `Namaste ${item.customerName || "Partner"},`,
    `*Renewal Reminder* from *${companyName}* for *${item.planTitle || "Annual AMC"}*:`,
    `• Renewal Date: *${item.renewalDate || ""}* (${item.cadence || ""})`,
    `• Annual Value: *${amt}* (GST invoice ready on confirmation)`,
    `Reply YES to receive your instant UPI / NEFT renewal invoice with zero service interruption!`
  ].join("\n");
}

export function buildAmcRenewalQueueCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Bucket", "Customer", "Phone", "Email", "Plan / AMC", "Renewal Date", "Days Left", "Annual Value (INR)", "Recommended Cadence"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.bucket, r.customerName, r.phone, r.email, r.planTitle, r.renewalDate, r.daysLeft,
      Number(r.annualValueInr).toFixed(2), r.cadence
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 8-APP SUITE PLAN AUTO-NORMALIZER (RECTIFIES LEGACY FIRESTORE ALL-7/ALL-5 PLANS) =====
export function normalizeSuitePlanLabel(rawLabel = "") {
  return String(rawLabel || "")
    .replace(/\bAll-[56789]\b/gi, "All-10")
    .replace(/\bAll\s+[56789]\s+(?:industry|integrated|business)\s+apps\b/gi, "All 10 integrated apps")
    .replace(/\b[56789]-App\s+Suite\b/gi, "10-App Suite");
}

export function normalizePlanFor8AppSuite(plan = {}) {
  if (!plan || typeof plan !== "object") return plan;
  const id = String(plan.id || "").trim();
  const defMatch = DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === id);
  const origMods = Array.isArray(plan.modules) ? [...new Set(plan.modules.map((m) => String(m || "").trim()).filter(Boolean))] : [];
  let modules = [...origMods];
  let name = normalizeSuitePlanLabel(plan.name || "");
  let tagline = normalizeSuitePlanLabel(plan.tagline || "");
  let upgraded = name !== String(plan.name || "") || tagline !== String(plan.tagline || "");

  if (id === "flowverse-enterprise-all") {
    const all8Ids = FLOWVERSE_APPS.map((a) => a.id);
    if (all8Ids.some((m) => !modules.includes(m))) {
      modules = all8Ids;
      upgraded = true;
    }
    if (defMatch && (/All-[56789]/i.test(String(plan.name || "")) || !String(plan.tagline || "").includes("PharmaDistFlow"))) {
      name = defMatch.name;
      tagline = defMatch.tagline;
      upgraded = true;
    }
  } else if (ACCOUNTSFLOW_COMMERCIAL_SUMMARY.includedSuitePlanIds.includes(id)) {
    if (!modules.includes("accounts")) {
      modules.push("accounts");
      upgraded = true;
    }
    if (defMatch && !String(plan.tagline || "").includes("AccountsFlow") && String(plan.tagline || "") === "BOQ, variations, Gantt milestones, site stock & GST billing") {
      tagline = defMatch.tagline;
      upgraded = true;
    }
  }

  return { ...plan, name, tagline, modules, _upgradedTo8App: upgraded };
}

export function mergeAndUpgradeSuitePlans(dbPlans = []) {
  const map = new Map();
  let needsSync = false;
  for (const raw of Array.isArray(dbPlans) ? dbPlans : []) {
    if (!raw || !raw.id) continue;
    const norm = normalizePlanFor8AppSuite(raw);
    if (norm._upgradedTo8App) needsSync = true;
    map.set(norm.id, norm);
  }
  // Ensure AccountsFlow Starter, Pro & Growth Suite exist in catalog even before manual re-seed
  for (const reqId of ["accountsflow-starter", "accountsflow-pro", "pharmaflow-starter", "pharmaflow-chain-pro", "pharmadist-starter", "pharmadist-pro", "flowverse-growth-suite", "flowverse-enterprise-all"]) {
    if (!map.has(reqId)) {
      const def = DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === reqId);
      if (def) {
        map.set(reqId, { ...def, _upgradedTo8App: true });
        needsSync = true;
      }
    }
  }
  const plans = [...map.values()].sort((a, b) => Number(a.monthlyInr || 0) - Number(b.monthlyInr || 0));
  return { plans, needsSync };
}

// ===== v66.0 PHASES 60 & 61 PURE DETERMINISTIC ENGINES =====
export const EQUIP_FUEL_KEY_PREFIX = "fv_equip_fuel_v53_";

// ---- Phase 60A: 1-Tap Kitchen / Production Recipe Cost & Food-Cost % Variance Analyzer ----
export function evaluateRecipeFoodCostVariance({
  dishName = "Signature Dish",
  sellingPriceInr = 0,
  servingsPerBatch = 1,
  targetFoodCostPct = 30,
  actualFoodSpendInr = 0,
  ingredients = []
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const sp = Math.max(0, r2(sellingPriceInr));
  const servings = Math.max(1, r2(servingsPerBatch || 1));
  const targetPct = Math.min(80, Math.max(5, Number(targetFoodCostPct ?? 30)));
  let batchTheoreticalInr = 0;
  const lines = [];

  for (const ing of Array.isArray(ingredients) ? ingredients : []) {
    if (!ing || !String(ing.name || "").trim()) continue;
    const qty = Math.max(0, Number(ing.qty || 0));
    const rate = Math.max(0, Number(ing.rateInr || 0));
    const cost = r2(qty * rate);
    batchTheoreticalInr = r2(batchTheoreticalInr + cost);
    lines.push({ name: String(ing.name).trim(), qty, unit: String(ing.unit || "KG").toUpperCase(), rateInr: rate, costInr: cost });
  }

  const theoreticalPlateCostInr = r2(batchTheoreticalInr / servings);
  const actualBatchInr = Number(actualFoodSpendInr) > 0 ? r2(actualFoodSpendInr) : batchTheoreticalInr;
  const actualPlateCostInr = r2(actualBatchInr / servings);
  const varianceInr = r2(actualBatchInr - batchTheoreticalInr);
  const theoreticalFoodCostPct = sp > 0 ? Math.round((theoreticalPlateCostInr / sp) * 1000) / 10 : 0;
  const actualFoodCostPct = sp > 0 ? Math.round((actualPlateCostInr / sp) * 1000) / 10 : 0;
  const grossMarginPerPlateInr = r2(sp - actualPlateCostInr);
  const status = actualFoodCostPct > targetPct + 3 ? "COST_OVERRUN_ALERT" : actualFoodCostPct > targetPct ? "WATCH" : "ON_TARGET";

  return {
    dishName: String(dishName || "Dish").trim(),
    sellingPriceInr: sp,
    servingsPerBatch: servings,
    targetFoodCostPct: targetPct,
    batchTheoreticalInr,
    actualBatchInr,
    theoreticalPlateCostInr,
    actualPlateCostInr,
    varianceInr,
    theoreticalFoodCostPct,
    actualFoodCostPct,
    grossMarginPerPlateInr,
    status,
    lines
  };
}

export function buildRecipeCostCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Dish", "Ingredient", "Qty", "Unit", "Rate (INR)", "Batch Cost (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const l of Array.isArray(res.lines) ? res.lines : []) {
    lines.push([res.dishName || "", l.name, l.qty, l.unit, Number(l.rateInr).toFixed(2), Number(l.costInr).toFixed(2)].map(safe).join(","));
  }
  lines.push([res.dishName || "", "THEORETICAL / ACTUAL FOOD COST %", `${res.theoreticalFoodCostPct}%`, `${res.actualFoodCostPct}%`, res.status || "", Number(res.actualBatchInr || 0).toFixed(2)].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 60B: Automated Site Equipment / Machinery Hire & Fuel-Log Costing (BuildFlow / StockFlow) ----
export function evaluateSiteEquipmentFuelCosting(logs = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalHireCostInr = 0;
  let totalFuelCostInr = 0;
  let totalCombinedInr = 0;
  let totalHours = 0;
  const rows = [];

  for (const l of Array.isArray(logs) ? logs : []) {
    if (!l || !String(l.equipmentName || "").trim()) continue;
    const hrs = Math.max(0.5, r2(l.hoursWorked ?? 1));
    const hireRate = Math.max(0, r2(l.hourlyHireRateInr ?? 0));
    const fuelLiters = Math.max(0, r2(l.dieselLiters ?? 0));
    const fuelRate = Math.max(0, r2(l.dieselRateInr ?? 92));
    const hireCost = r2(hrs * hireRate);
    const fuelCost = r2(fuelLiters * fuelRate);
    const totalCost = r2(hireCost + fuelCost);
    const costPerHr = r2(totalCost / hrs);
    const litersPerHr = r2(fuelLiters / hrs);

    totalHireCostInr = r2(totalHireCostInr + hireCost);
    totalFuelCostInr = r2(totalFuelCostInr + fuelCost);
    totalCombinedInr = r2(totalCombinedInr + totalCost);
    totalHours = r2(totalHours + hrs);

    rows.push({
      id: String(l.id || `eq_${rows.length + 1}`),
      siteName: String(l.siteName || "Main Site").trim(),
      equipmentName: String(l.equipmentName).trim(),
      hoursWorked: hrs,
      hourlyHireRateInr: hireRate,
      dieselLiters: fuelLiters,
      dieselRateInr: fuelRate,
      hireCostInr: hireCost,
      fuelCostInr: fuelCost,
      totalCostInr: totalCost,
      costPerHourInr: costPerHr,
      litersPerHour: litersPerHr
    });
  }

  return {
    logCount: rows.length,
    totalHours,
    totalHireCostInr,
    totalFuelCostInr,
    totalCombinedInr,
    avgBurnPerHourInr: totalHours > 0 ? r2(totalCombinedInr / totalHours) : 0,
    rows
  };
}

export function buildEquipmentFuelCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Site", "Equipment", "Hours", "Hire Cost (INR)", "Diesel (L)", "Fuel Cost (INR)", "Total Cost (INR)", "Burn/Hr (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.siteName, r.equipmentName, r.hoursWorked, Number(r.hireCostInr).toFixed(2),
      r.dieselLiters, Number(r.fuelCostInr).toFixed(2), Number(r.totalCostInr).toFixed(2), Number(r.costPerHourInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 60C: Smart Dead-Stock / Slow-Moving Inventory Liquidation Planner ----
export function evaluateDeadStockLiquidationPlan(items = [], todayIso = "") {
  const refToday = isValidIsoDate(todayIso) ? todayIso : getTodayIstIso();
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalBlockedCapitalInr = 0;
  let deadStockValueInr = 0;
  let slowStockValueInr = 0;
  let projectedCashRecoveryInr = 0;
  const rows = [];

  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !String(it.itemName || it.sku || "").trim()) continue;
    const qty = Math.max(0, r2(it.qty ?? 0));
    const unitCost = Math.max(0, r2(it.unitCostInr ?? 0));
    const stockVal = r2(qty * unitCost);
    if (!(stockVal > 0)) continue;
    const lastSale = isValidIsoDate(it.lastSaleDate) ? it.lastSaleDate : refToday;
    const idleDays = Math.max(0, diffIsoDays(lastSale, refToday) ?? 0);

    let bucket = "FAST_MOVING";
    let suggestedDiscPct = 0;
    let tone = "ok";
    if (idleDays >= 180) {
      bucket = "DEAD_STOCK";
      suggestedDiscPct = 40;
      tone = "error";
      deadStockValueInr = r2(deadStockValueInr + stockVal);
      totalBlockedCapitalInr = r2(totalBlockedCapitalInr + stockVal);
    } else if (idleDays >= 120) {
      bucket = "NON_MOVING";
      suggestedDiscPct = 25;
      tone = "error";
      deadStockValueInr = r2(deadStockValueInr + stockVal);
      totalBlockedCapitalInr = r2(totalBlockedCapitalInr + stockVal);
    } else if (idleDays >= 60) {
      bucket = "SLOW_MOVING";
      suggestedDiscPct = 15;
      tone = "warn";
      slowStockValueInr = r2(slowStockValueInr + stockVal);
      totalBlockedCapitalInr = r2(totalBlockedCapitalInr + stockVal);
    }

    const recoveryVal = bucket === "FAST_MOVING" ? stockVal : r2(stockVal * (1 - suggestedDiscPct / 100));
    if (bucket !== "FAST_MOVING") projectedCashRecoveryInr = r2(projectedCashRecoveryInr + recoveryVal);

    rows.push({
      sku: String(it.sku || `SKU-${rows.length + 1}`).trim().toUpperCase(),
      itemName: String(it.itemName || it.sku).trim(),
      qty,
      unitCostInr: unitCost,
      stockValueInr: stockVal,
      lastSaleDate: lastSale,
      idleDays,
      bucket,
      tone,
      suggestedDiscPct,
      projectedRecoveryInr: recoveryVal
    });
  }

  rows.sort((a, b) => b.idleDays - a.idleDays || b.stockValueInr - a.stockValueInr);
  return {
    skuCount: rows.length,
    totalBlockedCapitalInr,
    deadStockValueInr,
    slowStockValueInr,
    projectedCashRecoveryInr,
    rows
  };
}

export function buildDeadStockCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["SKU", "Item", "Bucket", "Idle Days", "Qty", "Blocked Value (INR)", "Suggested Clearance Disc %", "Est. Cash Recovery (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.sku, r.itemName, r.bucket, r.idleDays, r.qty,
      Number(r.stockValueInr).toFixed(2), r.suggestedDiscPct, Number(r.projectedRecoveryInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 61A: 1-Tap Employee Gratuity, Bonus & Leave-Encashment Liability Estimator (HRMS / Accounts) ----
export function computeEmployeeGratuityBonusLiability(employees = [], bonusPct = 8.33) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const bPct = Math.min(20, Math.max(0, Number(bonusPct ?? 8.33)));
  const GRATUITY_STATUTORY_CAP = 2000000; // ₹20 Lakhs under Payment of Gratuity Act

  let totalGratuityInr = 0;
  let totalBonusInr = 0;
  let totalLeaveEncashInr = 0;
  let eligibleGratuityCount = 0;
  const rows = [];

  for (const e of Array.isArray(employees) ? employees : []) {
    if (!e || !String(e.staffName || "").trim()) continue;
    const basicDa = Math.max(0, r2(e.basicDaMonthlyInr ?? 0));
    const yearsRaw = Math.max(0, Number(e.yearsOfService ?? 0));
    // Payment of Gratuity Act: >6 months in final year rounds up; minimum 5 years for eligibility
    const completedYears = Math.floor(yearsRaw) + (yearsRaw - Math.floor(yearsRaw) > 0.5 ? 1 : 0);
    const gratuityEligible = completedYears >= 5;
    const rawGrat = gratuityEligible ? r2((basicDa * 15 * completedYears) / 26) : 0;
    const gratuityInr = Math.min(GRATUITY_STATUTORY_CAP, rawGrat);
    if (gratuityEligible) eligibleGratuityCount += 1;

    const annualBonusInr = r2((basicDa * 12 * bPct) / 100);
    const unusedLeaveDays = Math.max(0, r2(e.unusedLeaveDays ?? 0));
    const leaveEncashInr = r2((basicDa / 26) * unusedLeaveDays);
    const totalStaffLiabilityInr = r2(gratuityInr + annualBonusInr + leaveEncashInr);

    totalGratuityInr = r2(totalGratuityInr + gratuityInr);
    totalBonusInr = r2(totalBonusInr + annualBonusInr);
    totalLeaveEncashInr = r2(totalLeaveEncashInr + leaveEncashInr);

    rows.push({
      staffName: String(e.staffName).trim(),
      basicDaMonthlyInr: basicDa,
      yearsOfService: yearsRaw,
      completedYears,
      gratuityEligible,
      gratuityInr,
      annualBonusInr,
      unusedLeaveDays,
      leaveEncashInr,
      totalStaffLiabilityInr
    });
  }

  return {
    staffCount: rows.length,
    eligibleGratuityCount,
    bonusPct: bPct,
    totalGratuityInr,
    totalBonusInr,
    totalLeaveEncashInr,
    grandTotalLiabilityInr: r2(totalGratuityInr + totalBonusInr + totalLeaveEncashInr),
    rows
  };
}

export function buildGratuityBonusCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Staff Name", "Basic+DA/Mo", "Service Yrs", "Gratuity Eligible", "Gratuity (INR)", "Annual Bonus (INR)", "Unused Leave Days", "Leave Encash (INR)", "Total Liability (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.staffName, Number(r.basicDaMonthlyInr).toFixed(2), r.completedYears, r.gratuityEligible ? "YES" : "<5 YRS",
      Number(r.gratuityInr).toFixed(2), Number(r.annualBonusInr).toFixed(2), r.unusedLeaveDays,
      Number(r.leaveEncashInr).toFixed(2), Number(r.totalStaffLiabilityInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 61B: Automated Lead-Source CAC & Conversion-Channel ROI Scorecard (CRMSFlow) ----
export function evaluateLeadSourceCacRoi(channels = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalSpendInr = 0;
  let totalLeads = 0;
  let totalWon = 0;
  let totalRevenueInr = 0;
  const rows = [];

  for (const ch of Array.isArray(channels) ? channels : []) {
    if (!ch || !String(ch.channelName || "").trim()) continue;
    const spend = Math.max(0, r2(ch.spendInr ?? 0));
    const leads = Math.max(0, Math.round(Number(ch.leadsCount ?? 0)));
    const won = Math.min(leads, Math.max(0, Math.round(Number(ch.wonDeals ?? 0))));
    const rev = Math.max(0, r2(ch.revenueInr ?? 0));

    const cplInr = leads > 0 ? r2(spend / leads) : 0;
    const cacInr = won > 0 ? r2(spend / won) : 0;
    const convPct = leads > 0 ? Math.round((won / leads) * 1000) / 10 : 0;
    const roiPct = spend > 0 ? Math.round(((rev - spend) / spend) * 1000) / 10 : (rev > 0 ? 999 : 0);
    const roas = spend > 0 ? Math.round((rev / spend) * 10) / 10 : 0;

    totalSpendInr = r2(totalSpendInr + spend);
    totalLeads += leads;
    totalWon += won;
    totalRevenueInr = r2(totalRevenueInr + rev);

    rows.push({
      channelName: String(ch.channelName).trim(),
      spendInr: spend,
      leadsCount: leads,
      wonDeals: won,
      revenueInr: rev,
      cplInr,
      cacInr,
      convPct,
      roas,
      roiPct
    });
  }

  rows.sort((a, b) => b.roiPct - a.roiPct || b.revenueInr - a.revenueInr);
  return {
    channelCount: rows.length,
    totalSpendInr,
    totalLeads,
    totalWon,
    totalRevenueInr,
    blendedCacInr: totalWon > 0 ? r2(totalSpendInr / totalWon) : 0,
    blendedRoiPct: totalSpendInr > 0 ? Math.round(((totalRevenueInr - totalSpendInr) / totalSpendInr) * 1000) / 10 : 0,
    bestChannel: rows[0]?.channelName || "",
    rows
  };
}

export function buildLeadCacRoiCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Channel", "Spend (INR)", "Leads", "Won", "Conv %", "CPL (INR)", "CAC (INR)", "Revenue (INR)", "ROAS", "ROI %"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.channelName, Number(r.spendInr).toFixed(2), r.leadsCount, r.wonDeals, r.convPct,
      Number(r.cplInr).toFixed(2), Number(r.cacInr).toFixed(2), Number(r.revenueInr).toFixed(2), r.roas, r.roiPct
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 61C: Smart Van-Load Dispatch Weight / Cube Utilization Planner (DistributionFlow / StockFlow) ----
export const INDIAN_DELIVERY_VEHICLES = {
  TATA_ACE:   { id: "TATA_ACE",   label: "Tata Ace / Chhota Hathi (750 kg · 140 CFT)", maxWeightKg: 750,  maxVolumeCft: 140 },
  BOLERO_PU:  { id: "BOLERO_PU",  label: "Bolero Pik-Up (1,500 kg · 220 CFT)",         maxWeightKg: 1500, maxVolumeCft: 220 },
  EICHER_14FT:{ id: "EICHER_14FT",label: "14ft Container Truck (3,500 kg · 650 CFT)",  maxWeightKg: 3500, maxVolumeCft: 650 },
  TRUCK_19FT: { id: "TRUCK_19FT", label: "19ft Truck (7,000 kg · 1,050 CFT)",          maxWeightKg: 7000, maxVolumeCft: 1050 }
};

export function computeVanLoadUtilization({ vehicleId = "BOLERO_PU", stops = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const veh = INDIAN_DELIVERY_VEHICLES[String(vehicleId || "BOLERO_PU").toUpperCase()] || INDIAN_DELIVERY_VEHICLES.BOLERO_PU;
  let totalWeightKg = 0;
  let totalVolumeCft = 0;
  let totalCartons = 0;
  const rows = [];

  for (const s of Array.isArray(stops) ? stops : []) {
    if (!s || !String(s.outletName || "").trim()) continue;
    const cartons = Math.max(1, Math.round(Number(s.cartons ?? 1)));
    const wt = Math.max(0, r2(s.weightKg ?? 0));
    const vol = Math.max(0, r2(s.volumeCft ?? 0));
    totalCartons += cartons;
    totalWeightKg = r2(totalWeightKg + wt);
    totalVolumeCft = r2(totalVolumeCft + vol);
    rows.push({ outletName: String(s.outletName).trim(), cartons, weightKg: wt, volumeCft: vol });
  }

  const weightFillPct = veh.maxWeightKg > 0 ? Math.round((totalWeightKg / veh.maxWeightKg) * 1000) / 10 : 0;
  const volumeFillPct = veh.maxVolumeCft > 0 ? Math.round((totalVolumeCft / veh.maxVolumeCft) * 1000) / 10 : 0;
  const overloaded = totalWeightKg > veh.maxWeightKg || totalVolumeCft > veh.maxVolumeCft;
  const status = overloaded ? "OVERLOAD_ALERT" : Math.max(weightFillPct, volumeFillPct) >= 75 ? "OPTIMAL_LOAD" : "UNDERUTILIZED";

  return {
    vehicle: veh,
    stopCount: rows.length,
    totalCartons,
    totalWeightKg,
    totalVolumeCft,
    remainingWeightKg: r2(veh.maxWeightKg - totalWeightKg),
    remainingVolumeCft: r2(veh.maxVolumeCft - totalVolumeCft),
    weightFillPct,
    volumeFillPct,
    overloaded,
    status,
    rows
  };
}

export function buildVanLoadCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Vehicle", "Outlet / Stop", "Cartons", "Weight (kg)", "Volume (CFT)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([res.vehicle?.label || "", r.outletName, r.cartons, r.weightKg, r.volumeCft].map(safe).join(","));
  }
  lines.push([res.vehicle?.label || "", `TOTAL (${res.status || ""})`, res.totalCartons || 0, res.totalWeightKg || 0, res.totalVolumeCft || 0].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 PHASES 63 & 64 PURE DETERMINISTIC ENGINES =====

// ---- Phase 63A: 1-Tap Stock-Count Shrinkage & Pilferage Variance Auditor (StockFlow / Retail / Dist) ----
export function auditStockShrinkageVariance(items = [], alertThresholdPct = 2) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const thresh = Math.max(0.1, Number(alertThresholdPct ?? 2));
  let totalBookValueInr = 0;
  let totalPhysicalValueInr = 0;
  let totalShrinkageLossInr = 0;
  let totalExcessGainInr = 0;
  let shortageSkus = 0;
  const rows = [];

  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !String(it.sku || it.itemName || "").trim()) continue;
    const bookQty = Math.max(0, r2(it.bookQty ?? 0));
    const physQty = Math.max(0, r2(it.physicalQty ?? 0));
    const cost = Math.max(0, r2(it.unitCostInr ?? 0));
    const varQty = r2(physQty - bookQty); // Negative = shrinkage/shortage
    const bookVal = r2(bookQty * cost);
    const physVal = r2(physQty * cost);
    const varVal = r2(varQty * cost);
    const varPct = bookQty > 0 ? Math.round((Math.abs(varQty) / bookQty) * 1000) / 10 : 0;

    totalBookValueInr = r2(totalBookValueInr + bookVal);
    totalPhysicalValueInr = r2(totalPhysicalValueInr + physVal);

    let status = "MATCHED";
    let tone = "ok";
    if (varQty < 0) {
      shortageSkus += 1;
      totalShrinkageLossInr = r2(totalShrinkageLossInr + Math.abs(varVal));
      status = varPct >= thresh ? "HIGH_PILFERAGE_ALERT" : "MINOR_SHORTAGE";
      tone = varPct >= thresh ? "error" : "warn";
    } else if (varQty > 0) {
      totalExcessGainInr = r2(totalExcessGainInr + varVal);
      status = "EXCESS_STOCK";
      tone = "info";
    }

    rows.push({
      sku: String(it.sku || `SKU-${rows.length + 1}`).trim().toUpperCase(),
      itemName: String(it.itemName || it.sku).trim(),
      bookQty,
      physicalQty: physQty,
      varianceQty: varQty,
      unitCostInr: cost,
      varianceValueInr: varVal,
      variancePct: varPct,
      status,
      tone
    });
  }

  rows.sort((a, b) => a.varianceValueInr - b.varianceValueInr);
  const overallShrinkagePct = totalBookValueInr > 0 ? Math.round((totalShrinkageLossInr / totalBookValueInr) * 1000) / 10 : 0;

  return {
    skuCount: rows.length,
    shortageSkus,
    totalBookValueInr,
    totalPhysicalValueInr,
    totalShrinkageLossInr,
    totalExcessGainInr,
    netVarianceInr: r2(totalPhysicalValueInr - totalBookValueInr),
    overallShrinkagePct,
    auditVerdict: overallShrinkagePct >= thresh ? "PILFERAGE_AUDIT_REQUIRED" : "WITHIN_TOLERANCE",
    rows
  };
}

export function buildStockShrinkageCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["SKU", "Item", "Book Qty", "Physical Qty", "Variance Qty", "Unit Cost", "Variance Value (INR)", "Variance %", "Status"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.sku, r.itemName, r.bookQty, r.physicalQty, r.varianceQty, Number(r.unitCostInr).toFixed(2), Number(r.varianceValueInr).toFixed(2), r.variancePct, r.status].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 63B: Automated Construction BOQ Steel/Cement Material-Reconciliation (BuildFlow / StockFlow) ----
export function reconcileConstructionBoqMaterials(materials = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let totalAllowedValueInr = 0;
  let totalIssuedValueInr = 0;
  let totalOverrunCostInr = 0;
  let excessCount = 0;
  const rows = [];

  for (const m of Array.isArray(materials) ? materials : []) {
    if (!m || !String(m.materialName || "").trim()) continue;
    const theoQty = Math.max(0, r2(m.theoreticalBoqQty ?? 0));
    const allowWastePct = Math.min(25, Math.max(0, Number(m.allowableWastagePct ?? 3)));
    const issuedQty = Math.max(0, r2(m.actualIssuedQty ?? 0));
    const rate = Math.max(0, r2(m.unitRateInr ?? 0));
    const allowedMaxQty = r2(theoQty * (1 + allowWastePct / 100));
    const excessQty = r2(issuedQty - allowedMaxQty);
    const actualWastePct = theoQty > 0 ? Math.round(((issuedQty - theoQty) / theoQty) * 1000) / 10 : 0;
    const overrunCostInr = excessQty > 0 ? r2(excessQty * rate) : 0;

    totalAllowedValueInr = r2(totalAllowedValueInr + allowedMaxQty * rate);
    totalIssuedValueInr = r2(totalIssuedValueInr + issuedQty * rate);
    if (excessQty > 0) {
      excessCount += 1;
      totalOverrunCostInr = r2(totalOverrunCostInr + overrunCostInr);
    }

    const status = excessQty > 0 ? "EXCESS_CONSUMPTION" : issuedQty < theoQty * 0.9 ? "UNDER_ISSUED_CHECK" : "WITHIN_BOQ_NORM";
    rows.push({
      materialName: String(m.materialName).trim(),
      unit: String(m.unit || "MT").trim().toUpperCase(),
      theoreticalBoqQty: theoQty,
      allowableWastagePct: allowWastePct,
      allowedMaxQty,
      actualIssuedQty: issuedQty,
      actualWastePct,
      excessQty: Math.max(0, excessQty),
      unitRateInr: rate,
      overrunCostInr,
      status,
      tone: status === "EXCESS_CONSUMPTION" ? "error" : status === "UNDER_ISSUED_CHECK" ? "warn" : "ok"
    });
  }

  return {
    materialCount: rows.length,
    excessCount,
    totalAllowedValueInr,
    totalIssuedValueInr,
    totalOverrunCostInr,
    rows
  };
}

export function buildBoqMaterialReconCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Material", "Unit", "Theoretical BOQ", "Allow Waste %", "Max Allowed Qty", "Actual Issued", "Actual Waste %", "Excess Qty", "Overrun Cost (INR)", "Status"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.materialName, r.unit, r.theoreticalBoqQty, r.allowableWastagePct, r.allowedMaxQty,
      r.actualIssuedQty, r.actualWastePct, r.excessQty, Number(r.overrunCostInr).toFixed(2), r.status
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 63C: Smart Restaurant Table-Turnover & Peak-Hour Menu Engineering Matrix (RestaurantFlow) ----
export function evaluateMenuEngineeringMatrix({
  totalSeats = 40,
  peakHoursCount = 4,
  totalCoversServed = 0,
  dishes = []
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const seats = Math.max(1, Math.round(Number(totalSeats || 1)));
  const hrs = Math.max(1, Number(peakHoursCount || 1));

  const valid = (Array.isArray(dishes) ? dishes : [])
    .filter((d) => d && String(d.dishName || "").trim())
    .map((d) => {
      const sold = Math.max(0, Math.round(Number(d.unitsSold ?? 0)));
      const price = Math.max(0, r2(d.menuPriceInr ?? 0));
      const cost = Math.max(0, r2(d.foodCostInr ?? 0));
      const cm = r2(price - cost);
      return {
        dishName: String(d.dishName).trim(),
        unitsSold: sold,
        menuPriceInr: price,
        foodCostInr: cost,
        unitMarginInr: cm,
        totalRevenueInr: r2(sold * price),
        totalProfitInr: r2(sold * cm)
      };
    });

  const totalUnits = valid.reduce((s, d) => s + d.unitsSold, 0);
  const totalRevenueInr = valid.reduce((s, d) => r2(s + d.totalRevenueInr), 0);
  const totalProfitInr = valid.reduce((s, d) => r2(s + d.totalProfitInr), 0);
  const avgMarginInr = totalUnits > 0 ? r2(totalProfitInr / totalUnits) : 0;
  // Standard Kasavana & Smith popularity benchmark: 70% of (100% / N dishes)
  const popularityBenchmarkPct = valid.length > 0 ? Math.round((70 / valid.length) * 10) / 10 : 0;

  let starCount = 0;
  let plowhorseCount = 0;
  let puzzleCount = 0;
  let dogCount = 0;

  const rows = valid.map((d) => {
    const mixPct = totalUnits > 0 ? Math.round((d.unitsSold / totalUnits) * 1000) / 10 : 0;
    const highPop = mixPct >= popularityBenchmarkPct;
    const highProfit = d.unitMarginInr >= avgMarginInr;
    let quadrant = "DOG";
    let action = "Re-cost or remove from menu";
    if (highPop && highProfit) { quadrant = "STAR"; action = "Highlight & protect quality"; starCount += 1; }
    else if (highPop && !highProfit) { quadrant = "PLOWHORSE"; action = "Test 5–8% price hike or trim portion"; plowhorseCount += 1; }
    else if (!highPop && highProfit) { quadrant = "PUZZLE"; action = "Feature in combos & staff upsells"; puzzleCount += 1; }
    else { dogCount += 1; }
    return { ...d, mixPct, quadrant, action };
  });

  const covers = Math.max(0, Math.round(Number(totalCoversServed || totalUnits)));
  const seatTurnoverRate = Math.round((covers / seats) * 100) / 100;
  const revPashInr = r2(totalRevenueInr / (seats * hrs));

  return {
    dishCount: rows.length,
    totalUnits,
    totalRevenueInr,
    totalProfitInr,
    avgMarginInr,
    popularityBenchmarkPct,
    seatTurnoverRate,
    revPashInr,
    starCount,
    plowhorseCount,
    puzzleCount,
    dogCount,
    rows
  };
}

export function buildMenuEngineeringCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Quadrant", "Dish", "Units Sold", "Mix %", "Menu Price", "Food Cost", "Unit Margin", "Total Profit (INR)", "Recommended Action"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.quadrant, r.dishName, r.unitsSold, r.mixPct, Number(r.menuPriceInr).toFixed(2), Number(r.foodCostInr).toFixed(2), Number(r.unitMarginInr).toFixed(2), Number(r.totalProfitInr).toFixed(2), r.action].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 64A: 1-Tap Employee Full-and-Final (FnF) Settlement & Experience Letter Generator (HRMS / Accounts) ----
export function computeEmployeeFnfSettlement({
  companyName = "FlowVerse Business",
  employeeName = "Employee Name",
  designation = "Executive",
  joiningDate = "2021-04-01",
  lastWorkingDate = "",
  monthlyGrossInr = 0,
  basicDaMonthlyInr = 0,
  workedDaysInFinalMonth = 0,
  daysInMonth = 30,
  unusedLeaveDays = 0,
  noticeShortfallDays = 0,
  loanAdvanceRecoveryInr = 0,
  tdsOnFnfInr = 0
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const joinIso = isValidIsoDate(joiningDate) ? joiningDate : "2021-04-01";
  const lwdIso = isValidIsoDate(lastWorkingDate) ? lastWorkingDate : getTodayIstIso();
  const grossMo = Math.max(0, r2(monthlyGrossInr));
  const basicDa = Number(basicDaMonthlyInr) > 0 ? r2(basicDaMonthlyInr) : r2(grossMo * 0.5);
  const dim = Math.max(28, Math.min(31, Math.round(Number(daysInMonth || 30))));
  const workedDays = Math.min(dim, Math.max(0, r2(workedDaysInFinalMonth)));

  const serviceDays = Math.max(0, diffIsoDays(joinIso, lwdIso) ?? 0);
  const exactYears = serviceDays / 365.25;
  const completedYears = Math.floor(exactYears) + (exactYears - Math.floor(exactYears) > 0.5 ? 1 : 0);
  const gratuityEligible = completedYears >= 5;

  const proRataSalaryInr = r2((grossMo / dim) * workedDays);
  const leaveEncashmentInr = r2((basicDa / 26) * Math.max(0, r2(unusedLeaveDays)));
  const gratuityInr = gratuityEligible ? Math.min(2000000, r2((basicDa * 15 * completedYears) / 26)) : 0;
  const totalPayablesInr = r2(proRataSalaryInr + leaveEncashmentInr + gratuityInr);

  const noticeRecoveryInr = r2((grossMo / dim) * Math.max(0, r2(noticeShortfallDays)));
  const loanRec = Math.max(0, r2(loanAdvanceRecoveryInr));
  const tdsRec = Math.max(0, r2(tdsOnFnfInr));
  const totalRecoveriesInr = r2(noticeRecoveryInr + loanRec + tdsRec);
  const netFnfPayableInr = r2(totalPayablesInr - totalRecoveriesInr);

  return {
    companyName: String(companyName || "FlowVerse Business").trim(),
    employeeName: String(employeeName || "Employee").trim(),
    designation: String(designation || "Executive").trim(),
    joiningDate: joinIso,
    lastWorkingDate: lwdIso,
    completedYears,
    gratuityEligible,
    proRataSalaryInr,
    leaveEncashmentInr,
    gratuityInr,
    totalPayablesInr,
    noticeRecoveryInr,
    loanAdvanceRecoveryInr: loanRec,
    tdsOnFnfInr: tdsRec,
    totalRecoveriesInr,
    netFnfPayableInr,
    settlementStatus: netFnfPayableInr >= 0 ? "PAYABLE_TO_EMPLOYEE" : "RECOVERABLE_FROM_EMPLOYEE"
  };
}

export function buildFnfAndExperienceLetterHtml(fnf = {}) {
  const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>FnF &amp; Experience Letter — ${escapeHtml(fnf.employeeName || "")}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0B1120;margin:24px;background:#fff}
.hdr{border-bottom:3px solid #1D4ED8;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#0B1120;color:#fff}.num{text-align:right}.tot{background:#eff6ff;font-weight:900}
.letter{border:1px solid #cbd5e1;border-radius:12px;padding:18px;margin-top:20px;line-height:1.6;font-size:13px}</style></head>
<body>
<div class="hdr">
  <div><h2 style="margin:0;">FULL &amp; FINAL (FnF) SETTLEMENT STATEMENT</h2><div style="font-size:12px;color:#475569;">${escapeHtml(fnf.companyName || "")} · HRMSFlow</div></div>
  <div style="text-align:right;font-size:12px;">Employee: <strong>${escapeHtml(fnf.employeeName || "")}</strong><br>Joined: ${escapeHtml(fnf.joiningDate || "")} · LWD: <strong>${escapeHtml(fnf.lastWorkingDate || "")}</strong></div>
</div>
<table>
  <thead><tr><th>Settlement Component</th><th class="num">Amount (₹)</th></tr></thead>
  <tbody>
    <tr><td>Pro-Rata Final Month Salary</td><td class="num">${inr(fnf.proRataSalaryInr)}</td></tr>
    <tr><td>Earned Leave Encashment</td><td class="num">${inr(fnf.leaveEncashmentInr)}</td></tr>
    <tr><td>Statutory Gratuity (${fnf.completedYears || 0} completed yrs · ${fnf.gratuityEligible ? "Eligible" : "<5 yrs"})</td><td class="num">${inr(fnf.gratuityInr)}</td></tr>
    <tr><td>Less: Notice Period Shortfall Recovery</td><td class="num">(${inr(fnf.noticeRecoveryInr)})</td></tr>
    <tr><td>Less: Loan / Advance Recovery &amp; TDS</td><td class="num">(${inr((fnf.loanAdvanceRecoveryInr || 0) + (fnf.tdsOnFnfInr || 0))})</td></tr>
    <tr class="tot"><td>NET FULL &amp; FINAL SETTLEMENT (${escapeHtml(fnf.settlementStatus || "")})</td><td class="num">${inr(fnf.netFnfPayableInr)}</td></tr>
  </tbody>
</table>
<div class="letter">
  <h3 style="margin:0 0 10px;text-align:center;">RELIEVING &amp; EXPERIENCE CERTIFICATE</h3>
  <p><strong>TO WHOMSOEVER IT MAY CONCERN</strong></p>
  <p>This is to certify that <strong>${escapeHtml(fnf.employeeName || "")}</strong> was employed with <strong>${escapeHtml(fnf.companyName || "")}</strong> from <strong>${escapeHtml(fnf.joiningDate || "")}</strong> to <strong>${escapeHtml(fnf.lastWorkingDate || "")}</strong>, holding the designation of <strong>${escapeHtml(fnf.designation || "")}</strong> at the time of relieving.</p>
  <p>During their tenure with us, we found their conduct and performance professional. They stand relieved from their duties after completing handover and Full &amp; Final settlement formalities. We wish them every success in their future endeavours.</p>
  <p style="margin-top:26px;"><strong>For ${escapeHtml(fnf.companyName || "")}</strong><br>Authorised Signatory — Human Resources</p>
</div>
</body></html>`;
}

// ---- Phase 64B: Automated Sales-Pipeline Revenue Forecast (Weighted Stage Probability — CRMSFlow) ----
export const CRM_STAGE_PROBABILITIES = {
  LEAD: 10,
  QUALIFIED: 25,
  PROPOSAL: 50,
  NEGOTIATION: 75,
  COMMIT: 90,
  WON: 100,
  LOST: 0
};

export function computeWeightedPipelineForecast({ monthlyTargetInr = 0, deals = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const target = Math.max(0, r2(monthlyTargetInr));
  let totalUnweightedInr = 0;
  let totalWeightedInr = 0;
  let commitPlusWonInr = 0;
  const byStage = {};
  const rows = [];

  for (const d of Array.isArray(deals) ? deals : []) {
    if (!d || !String(d.dealName || "").trim()) continue;
    const stage = Object.prototype.hasOwnProperty.call(CRM_STAGE_PROBABILITIES, String(d.stage || "LEAD").toUpperCase())
      ? String(d.stage || "LEAD").toUpperCase()
      : "LEAD";
    const probPct = d.probabilityPct !== undefined && d.probabilityPct !== "" ? Math.min(100, Math.max(0, Number(d.probabilityPct))) : CRM_STAGE_PROBABILITIES[stage];
    const value = Math.max(0, r2(d.dealValueInr ?? 0));
    const weighted = r2((value * probPct) / 100);

    if (stage !== "LOST") {
      totalUnweightedInr = r2(totalUnweightedInr + value);
      totalWeightedInr = r2(totalWeightedInr + weighted);
      if (stage === "COMMIT" || stage === "WON") commitPlusWonInr = r2(commitPlusWonInr + value);
    }
    byStage[stage] = r2((byStage[stage] || 0) + weighted);
    rows.push({
      dealName: String(d.dealName).trim(),
      ownerName: String(d.ownerName || "Sales Rep").trim(),
      stage,
      probabilityPct: probPct,
      dealValueInr: value,
      weightedValueInr: weighted
    });
  }

  rows.sort((a, b) => b.weightedValueInr - a.weightedValueInr);
  const targetCoveragePct = target > 0 ? Math.round((totalWeightedInr / target) * 1000) / 10 : 100;
  const gapToTargetInr = Math.max(0, r2(target - totalWeightedInr));

  return {
    dealCount: rows.length,
    monthlyTargetInr: target,
    totalUnweightedInr,
    totalWeightedInr,
    commitPlusWonInr,
    targetCoveragePct,
    gapToTargetInr,
    forecastHealth: targetCoveragePct >= 100 ? "ON_TRACK_TO_BEAT" : targetCoveragePct >= 75 ? "CLOSE_WATCH" : "PIPELINE_GAP_ALERT",
    byStage,
    rows
  };
}

export function buildPipelineForecastCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Deal", "Owner", "Stage", "Prob %", "Deal Value (INR)", "Weighted Forecast (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.dealName, r.ownerName, r.stage, r.probabilityPct, Number(r.dealValueInr).toFixed(2), Number(r.weightedValueInr).toFixed(2)].map(safe).join(","));
  }
  lines.push(["TOTAL WEIGHTED FORECAST", "", "", `${res.targetCoveragePct || 0}% of Target`, Number(res.totalUnweightedInr || 0).toFixed(2), Number(res.totalWeightedInr || 0).toFixed(2)].map(safe).join(","));
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 64C: Smart Distributor Secondary-Sales & Retailer Stock-In-Trade (SIT) Tracker (DistributionFlow) ----
export function evaluateSecondarySalesSit(retailers = [], periodDays = 30) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const days = Math.max(1, Math.round(Number(periodDays || 30)));

  let totalPrimaryInr = 0;
  let totalSecondaryInr = 0;
  let totalClosingSitInr = 0;
  let overstockedCount = 0;
  let stockoutRiskCount = 0;
  const rows = [];

  for (const r of Array.isArray(retailers) ? retailers : []) {
    if (!r || !String(r.retailerName || "").trim()) continue;
    const open = Math.max(0, r2(r.openingSitInr ?? 0));
    const primary = Math.max(0, r2(r.primaryPurchaseInr ?? 0));
    const secondary = Math.max(0, r2(r.secondarySalesInr ?? 0));
    const closingSit = Math.max(0, r2(open + primary - secondary));
    const dailyRunRate = secondary / days;
    const dosDays = dailyRunRate > 0 ? Math.round((closingSit / dailyRunRate) * 10) / 10 : (closingSit > 0 ? 999 : 0);
    const sellThroughPct = (open + primary) > 0 ? Math.round((secondary / (open + primary)) * 1000) / 10 : 0;

    let health = "HEALTHY_SIT";
    let tone = "ok";
    if (dosDays > 30) {
      health = "OVERSTOCKED_PUSH_SECONDARY";
      tone = "warn";
      overstockedCount += 1;
    } else if (dosDays < 7 && secondary > 0) {
      health = "STOCKOUT_REPLENISH_NOW";
      tone = "error";
      stockoutRiskCount += 1;
    }

    totalPrimaryInr = r2(totalPrimaryInr + primary);
    totalSecondaryInr = r2(totalSecondaryInr + secondary);
    totalClosingSitInr = r2(totalClosingSitInr + closingSit);

    rows.push({
      retailerName: String(r.retailerName).trim(),
      beatName: String(r.beatName || "General").trim(),
      openingSitInr: open,
      primaryPurchaseInr: primary,
      secondarySalesInr: secondary,
      closingSitInr: closingSit,
      sellThroughPct,
      dosDays,
      health,
      tone
    });
  }

  const secondaryToPrimaryPct = totalPrimaryInr > 0 ? Math.round((totalSecondaryInr / totalPrimaryInr) * 1000) / 10 : 0;
  return {
    retailerCount: rows.length,
    totalPrimaryInr,
    totalSecondaryInr,
    totalClosingSitInr,
    secondaryToPrimaryPct,
    overstockedCount,
    stockoutRiskCount,
    rows
  };
}

export function buildSecondarySitCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Retailer", "Beat", "Opening SIT", "Primary Purchase", "Secondary Sales", "Closing SIT", "Sell-Through %", "DOS (Days)", "Health"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.retailerName, r.beatName, Number(r.openingSitInr).toFixed(2), Number(r.primaryPurchaseInr).toFixed(2),
      Number(r.secondarySalesInr).toFixed(2), Number(r.closingSitInr).toFixed(2), r.sellThroughPct, r.dosDays, r.health
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ===== v66.0 PHASES 66 & 67 PURE DETERMINISTIC ENGINES =====

// ---- Phase 66A: 1-Tap MOQ & Economic-Order-Quantity (EOQ) Purchase Planner ----
export function computeMoqEoqPurchasePlan(items = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let reorderNowCount = 0;
  let totalOrderValueInr = 0;
  const rows = [];

  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !String(it.sku || it.itemName || "").trim()) continue;
    const annualDemand = Math.max(1, r2(it.annualDemandQty ?? 0));
    const unitCost = Math.max(0.01, r2(it.unitCostInr ?? 1));
    const orderCost = Math.max(0, r2(it.orderingCostInr ?? 500));
    const holdPct = Math.min(80, Math.max(1, Number(it.holdingCostPct ?? 20)));
    const holdingCostPerUnit = (unitCost * holdPct) / 100;
    const eoqQty = Math.max(1, Math.round(Math.sqrt((2 * annualDemand * orderCost) / holdingCostPerUnit)));

    const moq = Math.max(1, Math.round(Number(it.moqQty ?? 1)));
    const leadDays = Math.max(1, Math.round(Number(it.leadTimeDays ?? 5)));
    const safetyDays = Math.max(0, Math.round(Number(it.safetyDays ?? 3)));
    const dailyDemand = annualDemand / 365;
    const safetyStockQty = Math.ceil(dailyDemand * safetyDays);
    const reorderPointQty = Math.ceil(dailyDemand * leadDays + safetyStockQty);
    const currentStock = Math.max(0, r2(it.currentStockQty ?? 0));

    const needsReorder = currentStock <= reorderPointQty;
    const recommendedOrderQty = needsReorder ? Math.max(eoqQty, moq) : 0;
    const moqConstrained = needsReorder && moq > eoqQty;
    const orderValueInr = r2(recommendedOrderQty * unitCost);
    if (needsReorder) {
      reorderNowCount += 1;
      totalOrderValueInr = r2(totalOrderValueInr + orderValueInr);
    }

    rows.push({
      sku: String(it.sku || `SKU-${rows.length + 1}`).trim().toUpperCase(),
      itemName: String(it.itemName || it.sku).trim(),
      annualDemandQty: annualDemand,
      unitCostInr: unitCost,
      eoqQty,
      moqQty: moq,
      safetyStockQty,
      reorderPointQty,
      currentStockQty: currentStock,
      needsReorder,
      moqConstrained,
      recommendedOrderQty,
      orderValueInr,
      status: needsReorder ? (moqConstrained ? "REORDER_MOQ_BOUND" : "REORDER_EOQ") : "STOCK_OK"
    });
  }

  return { skuCount: rows.length, reorderNowCount, totalOrderValueInr, rows };
}

export function buildMoqEoqCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["SKU", "Item", "Current Stock", "Reorder Point", "EOQ", "MOQ", "Recommended Order Qty", "Order Value (INR)", "Status"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.sku, r.itemName, r.currentStockQty, r.reorderPointQty, r.eoqQty, r.moqQty, r.recommendedOrderQty, Number(r.orderValueInr).toFixed(2), r.status].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 66B: Automated Construction Site-Progress S-Curve & Milestone Billing Tracker ----
export function evaluateConstructionSCurveMilestones({ projectName = "Site Project", contractValueInr = 0, milestones = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const totalContract = Math.max(0, r2(contractValueInr));
  let plannedWeightedPct = 0;
  let actualWeightedPct = 0;
  let totalEarnedValueInr = 0;
  let totalBilledInr = 0;
  const rows = [];

  for (const m of Array.isArray(milestones) ? milestones : []) {
    if (!m || !String(m.stageName || "").trim()) continue;
    const weight = Math.min(100, Math.max(0, Number(m.weightPct ?? 0)));
    const planned = Math.min(100, Math.max(0, Number(m.plannedPct ?? 0)));
    const actual = Math.min(100, Math.max(0, Number(m.actualPct ?? 0)));
    const stageValue = r2((totalContract * weight) / 100);
    const earned = r2((stageValue * actual) / 100);
    const billed = Math.max(0, r2(m.billedInr ?? 0));
    const unbilled = Math.max(0, r2(earned - billed));

    plannedWeightedPct = r2(plannedWeightedPct + (weight * planned) / 100);
    actualWeightedPct = r2(actualWeightedPct + (weight * actual) / 100);
    totalEarnedValueInr = r2(totalEarnedValueInr + earned);
    totalBilledInr = r2(totalBilledInr + billed);

    const slippagePct = r2(actual - planned);
    rows.push({
      stageName: String(m.stageName).trim(),
      weightPct: weight,
      plannedPct: planned,
      actualPct: actual,
      slippagePct,
      stageValueInr: stageValue,
      earnedValueInr: earned,
      billedInr: billed,
      unbilledEligibleInr: unbilled,
      status: slippagePct < -5 ? "BEHIND_SCHEDULE" : slippagePct > 2 ? "AHEAD" : "ON_TRACK"
    });
  }

  const spi = plannedWeightedPct > 0 ? Math.round((actualWeightedPct / plannedWeightedPct) * 100) / 100 : 1;
  const totalUnbilledReadyInr = Math.max(0, r2(totalEarnedValueInr - totalBilledInr));

  return {
    projectName: String(projectName || "Site Project").trim(),
    contractValueInr: totalContract,
    plannedOverallPct: plannedWeightedPct,
    actualOverallPct: actualWeightedPct,
    schedulePerformanceIndex: spi,
    scheduleHealth: spi < 0.9 ? "DELAY_ALERT" : spi >= 1 ? "ON_OR_AHEAD" : "SLIGHT_SLIP",
    totalEarnedValueInr,
    totalBilledInr,
    totalUnbilledReadyInr,
    rows
  };
}

export function buildSCurveMilestonesCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Stage", "Weight %", "Planned %", "Actual %", "Earned Value (INR)", "Billed (INR)", "Unbilled Ready (INR)", "Status"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.stageName, r.weightPct, r.plannedPct, r.actualPct, Number(r.earnedValueInr).toFixed(2), Number(r.billedInr).toFixed(2), Number(r.unbilledEligibleInr).toFixed(2), r.status].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 66C: Smart Kitchen Prep-List & Par-Level Daily Indent Generator ----
export function buildKitchenPrepDailyIndent({ expectedCovers = 100, parBufferPct = 15, ingredients = [] } = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const covers = Math.max(1, Math.round(Number(expectedCovers || 1)));
  const bufPct = Math.min(100, Math.max(0, Number(parBufferPct ?? 15)));
  let totalIndentCostInr = 0;
  let itemsToOrderCount = 0;
  const rows = [];

  for (const ing of Array.isArray(ingredients) ? ingredients : []) {
    if (!ing || !String(ing.name || "").trim()) continue;
    const perCover = Math.max(0, Number(ing.qtyPerCover ?? 0));
    const onHand = Math.max(0, Number(ing.closingStockQty ?? 0));
    const rate = Math.max(0, r2(ing.unitRateInr ?? 0));
    const baseReq = r2(perCover * covers);
    const parTarget = r2(baseReq * (1 + bufPct / 100));
    const indentQty = Math.max(0, r2(parTarget - onHand));
    const indentCost = r2(indentQty * rate);
    if (indentQty > 0) {
      itemsToOrderCount += 1;
      totalIndentCostInr = r2(totalIndentCostInr + indentCost);
    }
    rows.push({
      name: String(ing.name).trim(),
      unit: String(ing.unit || "KG").trim().toUpperCase(),
      baseRequiredQty: baseReq,
      parTargetQty: parTarget,
      closingStockQty: onHand,
      indentQty,
      unitRateInr: rate,
      indentCostInr: indentCost
    });
  }

  return { expectedCovers: covers, parBufferPct: bufPct, itemCount: rows.length, itemsToOrderCount, totalIndentCostInr, rows };
}

export function buildKitchenPrepIndentCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Ingredient", "Unit", "Base Need", "Par Target", "Closing Stock", "Daily Indent Qty", "Rate (INR)", "Indent Cost (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.name, r.unit, r.baseRequiredQty, r.parTargetQty, r.closingStockQty, r.indentQty, Number(r.unitRateInr).toFixed(2), Number(r.indentCostInr).toFixed(2)].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 67A: 1-Tap Shift-Roster Overtime & Night-Allowance Calculator (HRMS / Accounts) ----
export function computeShiftOvertimeAllowance({
  otMultiplier = 2,
  nightShiftRateInr = 250,
  employees = []
} = {}) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  const mult = Math.min(3, Math.max(1, Number(otMultiplier ?? 2)));
  const nightRate = Math.max(0, r2(nightShiftRateInr ?? 250));
  let totalOtPayInr = 0;
  let totalNightAllowanceInr = 0;
  let totalHolidayPayInr = 0;
  let grandExtraPayoutInr = 0;
  const rows = [];

  for (const e of Array.isArray(employees) ? employees : []) {
    if (!e || !String(e.staffName || "").trim()) continue;
    const basicMo = Math.max(0, r2(e.monthlyBasicInr ?? 0));
    const hourlyRate = r2(basicMo / 208); // 26 working days × 8 hours
    const otHrs = Math.max(0, r2(e.otHours ?? 0));
    const nightShifts = Math.max(0, Math.round(Number(e.nightShifts ?? 0)));
    const holidayDays = Math.max(0, r2(e.holidayDutyDays ?? 0));

    const otPay = r2(otHrs * hourlyRate * mult);
    const nightPay = r2(nightShifts * nightRate);
    const holidayPay = r2((basicMo / 26) * holidayDays * 2);
    const totalExtra = r2(otPay + nightPay + holidayPay);

    totalOtPayInr = r2(totalOtPayInr + otPay);
    totalNightAllowanceInr = r2(totalNightAllowanceInr + nightPay);
    totalHolidayPayInr = r2(totalHolidayPayInr + holidayPay);
    grandExtraPayoutInr = r2(grandExtraPayoutInr + totalExtra);

    rows.push({
      staffName: String(e.staffName).trim(),
      monthlyBasicInr: basicMo,
      hourlyRateInr: hourlyRate,
      otHours: otHrs,
      otPayInr: otPay,
      nightShifts,
      nightAllowanceInr: nightPay,
      holidayDutyDays: holidayDays,
      holidayPayInr: holidayPay,
      totalExtraPayInr: totalExtra
    });
  }

  return { staffCount: rows.length, otMultiplier: mult, totalOtPayInr, totalNightAllowanceInr, totalHolidayPayInr, grandExtraPayoutInr, rows };
}

export function buildShiftOvertimeCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Staff", "Monthly Basic", "Hourly Rate", "OT Hours", "OT Pay (2x)", "Night Shifts", "Night Allowance", "Holiday Days", "Holiday Pay", "Total Extra Pay (INR)"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.staffName, Number(r.monthlyBasicInr).toFixed(2), Number(r.hourlyRateInr).toFixed(2), r.otHours,
      Number(r.otPayInr).toFixed(2), r.nightShifts, Number(r.nightAllowanceInr).toFixed(2),
      r.holidayDutyDays, Number(r.holidayPayInr).toFixed(2), Number(r.totalExtraPayInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 67B: Automated Customer Support SLA & Ticket-Escalation Aging Desk (CRMSFlow) ----
export const SUPPORT_SLA_LIMITS_HOURS = {
  CRITICAL: { firstResponseHrs: 2,  resolutionHrs: 8 },
  HIGH:     { firstResponseHrs: 4,  resolutionHrs: 24 },
  MEDIUM:   { firstResponseHrs: 8,  resolutionHrs: 48 },
  LOW:      { firstResponseHrs: 24, resolutionHrs: 72 }
};

export function evaluateSupportSlaAging(tickets = []) {
  let openCount = 0;
  let breachedCount = 0;
  let atRiskCount = 0;
  let compliantCount = 0;
  const rows = [];

  for (const t of Array.isArray(tickets) ? tickets : []) {
    if (!t || !String(t.ticketNo || t.customerName || "").trim()) continue;
    const priority = Object.prototype.hasOwnProperty.call(SUPPORT_SLA_LIMITS_HOURS, String(t.priority || "MEDIUM").toUpperCase())
      ? String(t.priority || "MEDIUM").toUpperCase()
      : "MEDIUM";
    const limits = SUPPORT_SLA_LIMITS_HOURS[priority];
    const elapsedHrs = Math.max(0, Number(t.elapsedHours ?? 0));
    const statusRaw = String(t.status || "OPEN").toUpperCase();
    const firstResponded = Boolean(t.firstResponded);

    let slaState = "ON_TRACK";
    let tone = "ok";
    if (statusRaw === "RESOLVED" || statusRaw === "CLOSED") {
      const met = elapsedHrs <= limits.resolutionHrs;
      slaState = met ? "RESOLVED_IN_SLA" : "RESOLVED_LATE";
      tone = met ? "ok" : "warn";
      if (met) compliantCount += 1;
      else breachedCount += 1;
    } else {
      openCount += 1;
      const frBreach = !firstResponded && elapsedHrs > limits.firstResponseHrs;
      const resBreach = elapsedHrs > limits.resolutionHrs;
      if (resBreach || frBreach) {
        slaState = "SLA_BREACHED_ESCALATE";
        tone = "error";
        breachedCount += 1;
      } else if (elapsedHrs >= limits.resolutionHrs * 0.75) {
        slaState = "AT_RISK_WARN";
        tone = "warn";
        atRiskCount += 1;
        compliantCount += 1;
      } else {
        compliantCount += 1;
      }
    }

    rows.push({
      ticketNo: String(t.ticketNo || `TK-${rows.length + 1}`).trim().toUpperCase(),
      customerName: String(t.customerName || "Customer").trim(),
      priority,
      elapsedHours: elapsedHrs,
      targetResolutionHrs: limits.resolutionHrs,
      remainingHours: Math.round((limits.resolutionHrs - elapsedHrs) * 10) / 10,
      firstResponded,
      status: statusRaw,
      slaState,
      tone
    });
  }

  const rank = { SLA_BREACHED_ESCALATE: 0, AT_RISK_WARN: 1, ON_TRACK: 2, RESOLVED_LATE: 3, RESOLVED_IN_SLA: 4 };
  rows.sort((a, b) => (rank[a.slaState] ?? 9) - (rank[b.slaState] ?? 9) || b.elapsedHours - a.elapsedHours);
  const slaCompliancePct = rows.length > 0 ? Math.round((compliantCount / rows.length) * 1000) / 10 : 100;

  return { ticketCount: rows.length, openCount, breachedCount, atRiskCount, slaCompliancePct, rows };
}

export function buildSupportSlaCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Ticket No", "Customer", "Priority", "Elapsed Hrs", "SLA Limit Hrs", "Remaining Hrs", "Status", "SLA State"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.ticketNo, r.customerName, r.priority, r.elapsedHours, r.targetResolutionHrs, r.remainingHours, r.status, r.slaState].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 67C: Smart Retailer Credit-Score & Auto-Limit Recommender (DistributionFlow / Accounts) ----
export function computeRetailerCreditScore(retailers = []) {
  const r2 = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100) / 100;
  let primeCount = 0;
  let codOnlyCount = 0;
  let totalRecommendedLimitInr = 0;
  const rows = [];

  for (const r of Array.isArray(retailers) ? retailers : []) {
    if (!r || !String(r.retailerName || "").trim()) continue;
    const avgMonthlySales = Math.max(0, r2(r.monthlyTurnoverInr ?? 0));
    const onTimePct = Math.min(100, Math.max(0, Number(r.onTimePaymentPct ?? 80)));
    const avgPayDays = Math.max(0, Number(r.avgPaymentDays ?? 30));
    const bounceCount = Math.max(0, Math.round(Number(r.bouncedCheques12m ?? 0)));
    const currentLimit = Math.max(0, r2(r.currentLimitInr ?? 0));

    // Transparent 100-point Indian B2B credit scoring rubric:
    // On-time discipline (50 pts) + Payment speed vs 30d (30 pts) + Clean cheque record (20 pts)
    const disciplinePts = (onTimePct / 100) * 50;
    const speedPts = Math.max(0, Math.min(30, 30 - Math.max(0, avgPayDays - 15) * 0.6));
    const bouncePts = Math.max(0, 20 - bounceCount * 10);
    const creditScore = Math.max(0, Math.min(100, Math.round(disciplinePts + speedPts + bouncePts)));

    let riskTier = "D_COD_ONLY";
    let multiplier = 0;
    let tone = "error";
    if (creditScore >= 80 && bounceCount === 0) {
      riskTier = "A_PRIME";
      multiplier = 1.5;
      tone = "ok";
      primeCount += 1;
    } else if (creditScore >= 60 && bounceCount <= 1) {
      riskTier = "B_STANDARD";
      multiplier = 1.0;
      tone = "info";
    } else if (creditScore >= 40) {
      riskTier = "C_WATCH";
      multiplier = 0.5;
      tone = "warn";
    } else {
      codOnlyCount += 1;
    }

    const recommendedLimitInr = Math.round((avgMonthlySales * multiplier) / 1000) * 1000;
    totalRecommendedLimitInr = r2(totalRecommendedLimitInr + recommendedLimitInr);

    rows.push({
      retailerName: String(r.retailerName).trim(),
      monthlyTurnoverInr: avgMonthlySales,
      onTimePaymentPct: onTimePct,
      avgPaymentDays: avgPayDays,
      bouncedCheques12m: bounceCount,
      creditScore,
      riskTier,
      tone,
      currentLimitInr: currentLimit,
      recommendedLimitInr,
      limitDeltaInr: r2(recommendedLimitInr - currentLimit)
    });
  }

  rows.sort((a, b) => b.creditScore - a.creditScore);
  return { retailerCount: rows.length, primeCount, codOnlyCount, totalRecommendedLimitInr, rows };
}

export function buildRetailerCreditScoreCsv(res = {}) {
  const safe = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hdr = ["Retailer", "Score / 100", "Risk Tier", "Monthly Turnover", "On-Time %", "Avg Pay Days", "Bounces 12m", "Current Limit", "Recommended Limit", "Delta"];
  const lines = [hdr.map(safe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.retailerName, r.creditScore, r.riskTier, Number(r.monthlyTurnoverInr).toFixed(2), r.onTimePaymentPct,
      r.avgPaymentDays, r.bouncedCheques12m, Number(r.currentLimitInr).toFixed(2), Number(r.recommendedLimitInr).toFixed(2), Number(r.limitDeltaInr).toFixed(2)
    ].map(safe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}


// ===== v66.0 PHARMAFLOW-ERP COMMERCIAL RATE CARD SUMMARY (9TH APP IN FLOWVERSE SUITE) =====
export const PHARMAFLOW_COMMERCIAL_SUMMARY = Object.freeze({
  appId: "pharma",
  appName: "PharmaRetailFlow-ERP",
  standaloneDomain: "https://pharmaretailflow-erp.pages.dev",
  sacCode: "998314",
  gstRatePct: 18,
  plans: Object.freeze([
    { id: "pharmaflow-starter", name: "PharmaFlow-ERP Chemist Starter", monthlyInr: 1199, annualInr: 11990, highlights: "1 Store · Handset POS · GST 2.0 (0%/5%/18%) · FEFO Expiry Block · Schedule H1" },
    { id: "pharmaflow-chain-pro", name: "PharmaFlow-ERP Multi-Till & Chain Pro", monthlyInr: 2499, annualInr: 24990, highlights: "10 Branches · Multi-Till · AccountsFlow CA Books + StockFlow Warehouse Sync" },
    { id: "flowverse-enterprise-all", name: "FlowVerse All-9 Enterprise Suite", monthlyInr: 6499, annualInr: 64990, highlights: "All 9 FlowVerse Apps Unified · Single Login · 120 Users · 12 GSTINs" }
  ])
});


// ===== v66.0 PHARMADISTFLOW-ERP COMMERCIAL RATE CARD SUMMARY (10TH APP IN FLOWVERSE SUITE) =====
export const PHARMADIST_COMMERCIAL_SUMMARY = Object.freeze({
  appId: "pharmadist",
  appName: "PharmaDistFlow-ERP",
  standaloneDomain: "https://pharmadistflow-erp.pages.dev",
  sacCode: "998314",
  gstRatePct: 18,
  plans: Object.freeze([
    { id: "pharmadist-starter", name: "PharmaDistFlow-ERP Stockist Starter", monthlyInr: 1799, annualInr: 17990, highlights: "2 Warehouses · Form 20B/21B · Rule 65(5) Chemist DL Gate · PTS/PTR · GST 2.0" },
    { id: "pharmadist-pro", name: "PharmaDistFlow-ERP Super-Stockist & B2B Pro", monthlyInr: 3499, annualInr: 34990, highlights: "10 Warehouses · PharmaRetailFlow B2B Trade + AccountsFlow CA Books + StockFlow" },
    { id: "flowverse-enterprise-all", name: "FlowVerse All-10 Enterprise Suite", monthlyInr: 7499, annualInr: 74990, highlights: "All 10 FlowVerse Apps Unified · Single Login · 150 Users · 15 GSTINs" }
  ])
});
