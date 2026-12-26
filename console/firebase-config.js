// Unified Firebase Spark Configuration & Shared Metadata for FlowVerse-ERP (v13.0.0)
export const FLOWVERSE_VERSION = "13.0.0";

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
    repo: "RestaurantFlow-",
    badge: "QR Ordering & POS",
    color: "#e11d48",
    icon: "🍽️",
    defaultMonthlyInr: 1199,
    segment: "Restaurants, Cafes & Cloud Kitchens",
    description:
      "Complete restaurant operations with table QR dine-in menus, kitchen order tracking, rapid counter billing, and GST receipts."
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
    id: "flowverse-enterprise-all",
    name: "FlowVerse All-5 Enterprise Suite",
    tagline: "All 5 industry ERPs unified with priority release controls & SSO",
    segment: "Multi-Industry Business Conglomerates",
    modules: ["distribution", "retail", "build", "stock", "restaurant"],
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
  storekeeper: { label: "Store / Warehouse Incharge", readOnly: false },
  site_engineer: { label: "Site / Project Engineer", readOnly: false },
  ca_auditor: { label: "CA / Auditor (Read-Only Compliance)", readOnly: true }
};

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
