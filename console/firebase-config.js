// Unified Firebase Spark Configuration & Shared Metadata for FlowVerse-ERP (v35.3.0)
export const FLOWVERSE_VERSION = "35.3.0";
export const FLOWVERSE_SHORT_VERSION = "v35.3";
export const FLOWVERSE_BUILD_META = Object.freeze({
  version: "35.3.0",
  shortVersion: "v35.3",
  releaseDate: "2026-12-28",
  channel: "STABLE",
  releaseLabel: "v35.3 SyncSettings Rules & App Crash Fixes, Honest Sync UI, Centered FV Logo, One-Word FlowVerse-ERP",
  manifestSchema: "FLOWVERSE_MANIFEST_V35",
  rulesTier: "UNIFIED_5APP_RULES",
  rulesBudgetNote: "~148 KB non-comment (< 168 KB AST-safe budget)",
  projectId: "flowverse-erp",
  region: "asia-south1 (Mumbai, India)",
  qaEmulatorTests: 23,
  qaPlaywrightTests: 20,
  qaNodeSuites: 9,
  qaLiveFirestoreSuites: 4,
  modules: Object.freeze([
    { name: "Customer Console (/)", version: "35.3.0", engine: "Native ESM + SSO Hub" },
    { name: "Vendor Command Console (/vendor/)", version: "35.3.0", engine: "Isolated Admin Console" },
    { name: "DistributionFlow-ERP (/distribution/)", version: "35.3.0", engine: "DMS + Beats + Offline Queue" },
    { name: "RetailFlow POS (/retail/)", version: "35.3.0", engine: "POS + Barcode + Offline Queue" },
    { name: "BuildFlow-ERP (/build/)", version: "35.3.0", engine: "BOQ + Requisitions + Stock Sync" },
    { name: "StockFlow-ERP (/stock/)", version: "35.3.0", engine: "Multi-WH WAC/FIFO Ledger" },
    { name: "RestaurantFlow POS & QR (/restaurant/)", version: "35.3.0", engine: "KDS + Thermal + Guest QR" },
    { name: "HRMSFlow Indian HRMS (/hrms/ · hrmsflow.pages.dev)", version: "35.3.0", engine: "12 Modules + Payroll + Compliance" },
    { name: "CRMSFlow Indian CRM (/crm/ · crmsflow.pages.dev)", version: "35.3.0", engine: "11 Modules + Kanban + GST Quotes + DPDP" }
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
    color: "#4f46e5",
    icon: "🚚",
    defaultMonthlyInr: 1999,
    segment: "Distributors & Wholesalers",
    description:
      "Complete Indian distribution ERP with GST billing, FEFO batch inventory, SFA field force, B2B marketplace, and Tally/SAP integration."
  },
  {
    id: "retail",
    name: "RetailFlow POS",
    shortName: "Retail POS",
    path: "/retail/",
    standaloneUrl: "https://retailflow-erp.pages.dev",
    repo: "DistributionFlow-ERP-",
    badge: "Counter POS + Khata",
    color: "#059669",
    icon: "🏪",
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
    color: "#d97706",
    icon: "🏗️",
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
    color: "#0284c7",
    icon: "📦",
    defaultMonthlyInr: 1299,
    segment: "Traders & Warehouses",
    description:
      "Inventory, multi-warehouse stock control, GST invoicing, purchase bills, bank statement reconciliation, and net profit P&L reporting."
  },
  {
    id: "restaurant",
    name: "RestaurantFlow",
    shortName: "Restaurant",
    path: "/restaurant/",
    standaloneUrl: "https://restaurantflow-erp.pages.dev",
    repo: "RestaurantFlow-",
    badge: "QR Ordering & POS",
    color: "#e11d48",
    icon: "🍽️",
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
    color: "#0F766E",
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
    tagline: "Connected wholesale distribution and retail POS network under one roof",
    segment: "Multi-Format Wholesale & Retail Groups",
    modules: ["distribution", "retail"],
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
    tagline: "BOQ, variations, Gantt milestones, site stock & GST billing",
    segment: "Builders & Infrastructure Contractors",
    modules: ["build"],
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
    tagline: "Full 11-module CRM: Visual Pipeline, Approvals, Service Tickets, Campaigns, DPDP & 6-App Sync",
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
    id: "flowverse-enterprise-all",
    name: "FlowVerse All-7 Enterprise Suite",
    tagline: "All 7 industry apps incl. HRMSFlow & CRMSFlow unified with priority release controls & SSO",
    segment: "Multi-Industry Business Conglomerates",
    modules: ["distribution", "retail", "build", "stock", "restaurant", "hrms", "crm"],
    monthlyInr: 5999,
    annualInr: 59990,
    gstRate: 18,
    trialDays: 30,
    quotas: { maxUsers: 100, maxBranches: 25, maxStorageMb: 1024, maxGstins: 10 },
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

export function addDaysIsoIst(days) {
  const target = new Date(Date.now() + 330 * 60 * 1000 + Number(days || 0) * 86400000);
  return target.toISOString().slice(0, 10);
}

export function isValidGstin(gstin) {
  const s = String(gstin || "").trim().toUpperCase();
  if (!s) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(s);
}

export function isValidPan(pan) {
  const s = String(pan || "").trim().toUpperCase();
  if (!s) return true;
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(s);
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
  const valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean);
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

export const TURNOVER_TIERS = {
  UNDER_1_5CR: { label: "Under ₹1.5 Crore (Micro MSME)", eInvoiceMandatory: false, irp30DayWindow: false },
  CR_1_5_TO_5: { label: "₹1.5 Cr – ₹5 Crore (Small MSME)", eInvoiceMandatory: false, irp30DayWindow: false },
  CR_5_TO_10: { label: "₹5 Cr – ₹10 Crore (e-Invoice Mandatory)", eInvoiceMandatory: true, irp30DayWindow: false },
  ABOVE_10CR: { label: "Above ₹10 Crore (e-Invoice + 30-Day IRP Limit)", eInvoiceMandatory: true, irp30DayWindow: true }
};

export const SPARK_FREE_LIMITS = {
  dailyReads: 50000,
  dailyWrites: 20000,
  storageMb: 1024,
  authMau: 50000,
  warnThresholdPct: 70,
  criticalThresholdPct: 90
};

export const GST_RATE_SLABS = [0, 5, 12, 18, 28];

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
