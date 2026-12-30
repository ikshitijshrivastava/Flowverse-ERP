// CRMSFlow — Commercial-Grade Indian CRM Pure Engine (v34.0.0)
// Zero-DOM, Node.js-testable, zero external dependencies.
// Covers: Canonical Customer Identity, Duplicate Detection (Phone/Email/GSTIN/Name),
//         Lead Scoring & Ageing, Configurable Sales Pipeline & Weighted Forecast,
//         Follow-Up / Recurring Tasks & Escalations, GST Quotations (CGST/SGST/IGST) & Approvals,
//         Idempotent Quotation-to-Order Conversion, Sales Targets & Commissions,
//         DPDP Act 2023 Consent & Opt-Out Enforcement, Official Click-to-WhatsApp Links,
//         Service Tickets & SLA Monitoring, Consent-Gated Campaign Segmentation,
//         Formula-Safe CSV & Multi-Sheet Excel (.xls), Optional 6-App FlowVerse Integration Mapper.

export const CRM_VERSION = "66.1.0";
export const CRM_SHORT_VERSION = "v66.1";

export function round2(v) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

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
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}₹${formatted}`;
}

export function todayIsoIst(nowMs = Date.now()) {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function normalizePhone10(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export function normalizeCode(raw, fallback = "CRM") {
  const s = String(raw || fallback).trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return s || fallback;
}

export function buildDeterministicCrmKey(prefix, raw) {
  const clean = normalizeCode(raw, "REC").toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 44);
  return `${prefix}_${clean || "x"}`;
}

// Canonical organization-scoped customer identity (prevents duplicates across CRMSFlow & FlowVerse apps)
export function buildCanonicalCustomerKey({ gstin = "", phone = "", email = "", name = "" } = {}) {
  const g = String(gstin || "").trim().toUpperCase();
  if (isValidGstinFormat(g)) return `cust_gst_${g.toLowerCase()}`;
  const p = normalizePhone10(phone);
  if (p.length === 10) return `cust_ph_${p}`;
  const e = normalizeEmail(email);
  if (e && e.includes("@")) return buildDeterministicCrmKey("cust_em", e);
  return buildDeterministicCrmKey("cust_nm", name || "walkin");
}

// ==============================================================================
// 1. INDIAN GSTIN VALIDATION & STATE RESOLVER
// ==============================================================================
export const INDIAN_STATE_CODES = Object.freeze({
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra", "28": "Andhra Pradesh (Old)",
  "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh"
});

export function isValidGstinFormat(gstin) {
  const g = String(gstin || "").trim().toUpperCase();
  if (!g) return false;
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g)) return false;
  return Boolean(INDIAN_STATE_CODES[g.slice(0, 2)]);
}

export function parseGstinInfo(gstin) {
  const g = String(gstin || "").trim().toUpperCase();
  if (!g) return { empty: true, valid: true, stateCode: "", stateName: "", pan: "" };
  const valid = isValidGstinFormat(g);
  return {
    empty: false,
    valid,
    stateCode: valid ? g.slice(0, 2) : "",
    stateName: valid ? INDIAN_STATE_CODES[g.slice(0, 2)] || "" : "",
    pan: valid ? g.slice(2, 12) : ""
  };
}

// ==============================================================================
// 2. CRMSFLOW RBAC PERMISSION MATRIX
// ==============================================================================
export const CRMS_ROLE_MATRIX = Object.freeze({
  workspace_owner: {
    label: "Business Owner (Full CRM)",
    readOnly: false,
    manageSetup: true,
    manageLeads: true,
    assignLeads: true,
    manageCustomers: true,
    deleteRecords: true,
    managePipeline: true,
    createQuotation: true,
    approveQuotation: true,
    convertToOrder: true,
    manageTeamTargets: true,
    manageCampaigns: true,
    manageTickets: true,
    escalateTickets: true,
    managePrivacyDpdp: true,
    manageBackups: true,
    maxDiscountPct: 100
  },
  manager: {
    label: "Sales / Branch Manager",
    readOnly: false,
    manageSetup: true,
    manageLeads: true,
    assignLeads: true,
    manageCustomers: true,
    deleteRecords: true,
    managePipeline: true,
    createQuotation: true,
    approveQuotation: true,
    convertToOrder: true,
    manageTeamTargets: true,
    manageCampaigns: true,
    manageTickets: true,
    escalateTickets: true,
    managePrivacyDpdp: true,
    manageBackups: true,
    maxDiscountPct: 25
  },
  sales_rep: {
    label: "Salesperson / Field Rep",
    readOnly: false,
    manageSetup: false,
    manageLeads: true,
    assignLeads: false,
    manageCustomers: true,
    deleteRecords: false,
    managePipeline: true,
    createQuotation: true,
    approveQuotation: false,
    convertToOrder: true,
    manageTeamTargets: false,
    manageCampaigns: false,
    manageTickets: true,
    escalateTickets: false,
    managePrivacyDpdp: false,
    manageBackups: false,
    maxDiscountPct: 10
  },
  crm_support: {
    label: "Customer Service / Support Desk",
    readOnly: false,
    manageSetup: false,
    manageLeads: false,
    assignLeads: false,
    manageCustomers: true,
    deleteRecords: false,
    managePipeline: false,
    createQuotation: false,
    approveQuotation: false,
    convertToOrder: false,
    manageTeamTargets: false,
    manageCampaigns: false,
    manageTickets: true,
    escalateTickets: true,
    managePrivacyDpdp: false,
    manageBackups: false,
    maxDiscountPct: 0
  },
  ca_auditor: {
    label: "CA / Auditor (Read-Only)",
    readOnly: true,
    manageSetup: false,
    manageLeads: false,
    assignLeads: false,
    manageCustomers: false,
    deleteRecords: false,
    managePipeline: false,
    createQuotation: false,
    approveQuotation: false,
    convertToOrder: false,
    manageTeamTargets: false,
    manageCampaigns: false,
    manageTickets: false,
    escalateTickets: false,
    managePrivacyDpdp: false,
    manageBackups: false,
    maxDiscountPct: 0
  }
});

export function hasCrmPermission(role, permKey, isAdmin = false) {
  if (isAdmin) return true;
  const r = String(role || "sales_rep").toLowerCase();
  const cap = CRMS_ROLE_MATRIX[r] || CRMS_ROLE_MATRIX.sales_rep;
  return Boolean(cap[permKey]);
}

export function getMaxQuotationDiscountPct(role, isAdmin = false) {
  if (isAdmin) return 100;
  const r = String(role || "sales_rep").toLowerCase();
  return (CRMS_ROLE_MATRIX[r] || CRMS_ROLE_MATRIX.sales_rep).maxDiscountPct ?? 10;
}

// ==============================================================================
// 3. DEFAULT INDIAN MSME TEMPLATES (STAGES, CATEGORIES, FOLLOW-UPS, LOST REASONS)
// ==============================================================================
export const DEFAULT_PIPELINE_STAGES = Object.freeze([
  { id: "NEW_ENQUIRY", label: "New Enquiry", probabilityPct: 15, color: "#2563EB" },
  { id: "QUALIFIED", label: "Qualified / Need Confirmed", probabilityPct: 35, color: "#7C3AED" },
  { id: "QUOTATION_SENT", label: "Quotation Sent", probabilityPct: 60, color: "#0EA5E9" },
  { id: "NEGOTIATION", label: "Negotiation / Final Call", probabilityPct: 80, color: "#F97316" },
  { id: "WON", label: "Won (Order Confirmed)", probabilityPct: 100, color: "#059669" },
  { id: "LOST", label: "Lost / Dropped", probabilityPct: 0, color: "#DC2626" }
]);

export const DEFAULT_CUSTOMER_CATEGORIES = Object.freeze([
  "B2B Distributor / Dealer",
  "Retailer / Kirana Shop",
  "B2C Individual Customer",
  "Contractor / Builder Client",
  "Corporate / Institutional",
  "Restaurant / Hospitality Guest",
  "Service / AMC Client"
]);

export const DEFAULT_LEAD_SOURCES = Object.freeze([
  "Walk-In / Shop Visit",
  "Phone Call Enquiry",
  "WhatsApp Enquiry",
  "Referral / Existing Customer",
  "IndiaMART / TradeIndia",
  "Website / Lead Form",
  "Exhibition / Field Visit",
  "Social Media / Ad"
]);

export const DEFAULT_LOST_REASONS = Object.freeze([
  "Price Too High",
  "Bought from Competitor",
  "Stock / Delivery Timeline Issue",
  "Credit Terms Not Matched",
  "Requirement Postponed",
  "Unresponsive / Not Reachable",
  "Other"
]);

export const DEFAULT_FOLLOWUP_TEMPLATES = Object.freeze([
  { id: "fu_intro", title: "First Intro Call", channel: "CALL", offsetDays: 0, note: "Call enquiry to understand quantity, delivery location & timeline." },
  { id: "fu_quote", title: "Quotation Follow-Up", channel: "CALL", offsetDays: 2, note: "Check if quotation received and clarify pricing/GST terms." },
  { id: "fu_visit", title: "Shop / Site Visit", channel: "VISIT", offsetDays: 3, note: "Visit customer location with product samples / catalogue." },
  { id: "fu_close", title: "Closing Reminder", channel: "WHATSAPP", offsetDays: 5, note: "Share final availability & confirm order before quote validity ends." }
]);

// ==============================================================================
// 4. DUPLICATE DETECTION ENGINE (CUSTOMERS & LEADS)
// ==============================================================================
export function findDuplicates(candidate = {}, existingList = [], excludeId = "") {
  const cPhone = normalizePhone10(candidate.phone);
  const cEmail = normalizeEmail(candidate.email);
  const cGstin = String(candidate.gstin || "").trim().toUpperCase();
  const cName = String(candidate.name || candidate.companyName || "").trim().toLowerCase().replace(/\s+/g, " ");

  const matches = [];
  for (const rec of existingList || []) {
    if (!rec || (excludeId && rec.id === excludeId)) continue;
    const reasons = [];
    const rPhone = normalizePhone10(rec.phone);
    const rEmail = normalizeEmail(rec.email);
    const rGstin = String(rec.gstin || "").trim().toUpperCase();
    const rName = String(rec.name || rec.companyName || "").trim().toLowerCase().replace(/\s+/g, " ");

    if (cGstin && rGstin && cGstin === rGstin) reasons.push("GSTIN");
    if (cPhone.length === 10 && rPhone === cPhone) reasons.push("MOBILE");
    if (cEmail && rEmail && cEmail === rEmail) reasons.push("EMAIL");
    if (cName.length >= 4 && rName === cName && reasons.length === 0) reasons.push("EXACT_NAME");

    if (reasons.length > 0) {
      matches.push({ id: rec.id, name: rec.name || rec.companyName || rec.id, reasons });
    }
  }
  return matches;
}

// ==============================================================================
// 5. LEAD SCORING & AGEING ENGINE
// ==============================================================================
export function computeLeadScore(lead = {}) {
  let score = 15;
  const src = String(lead.source || "").toLowerCase();
  if (src.includes("referral") || src.includes("walk-in")) score += 25;
  else if (src.includes("whatsapp") || src.includes("phone") || src.includes("indiamart")) score += 20;
  else if (src) score += 10;

  if (normalizePhone10(lead.phone).length === 10) score += 10;
  if (normalizeEmail(lead.email).includes("@")) score += 5;
  if (isValidGstinFormat(lead.gstin)) score += 15;
  const val = Number(lead.estimatedValueInr || 0);
  if (val >= 100000) score += 20;
  else if (val >= 25000) score += 12;
  else if (val > 0) score += 6;

  const st = String(lead.status || "NEW").toUpperCase();
  if (st === "QUALIFIED") score += 10;
  if (st === "CONVERTED") score = 100;
  if (st === "LOST" || st === "DISQUALIFIED") score = 0;

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function computeLeadAgeing(lead = {}, nowDateStr = todayIsoIst()) {
  const created = String(lead.createdDateStr || (lead.createdAtMs ? todayIsoIst(lead.createdAtMs) : nowDateStr)).slice(0, 10);
  const a = Date.parse(`${created}T00:00:00Z`);
  const b = Date.parse(`${nowDateStr}T00:00:00Z`);
  const ageDays = Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.floor((b - a) / 86400000)) : 0;
  let bucket = "FRESH";
  if (ageDays > 14) bucket = "CRITICAL";
  else if (ageDays > 7) bucket = "STALE";
  else if (ageDays > 3) bucket = "WARM";
  return { ageDays, bucket };
}

// ==============================================================================
// 6. FOLLOW-UP, REMINDERS & RECURRING TASK ENGINE
// ==============================================================================
export function classifyFollowUpStatus(task = {}, nowDateStr = todayIsoIst()) {
  const st = String(task.status || "OPEN").toUpperCase();
  if (st === "DONE" || st === "COMPLETED") return { state: "COMPLETED", overdueDays: 0, escalated: false };
  const due = String(task.dueDate || nowDateStr).slice(0, 10);
  const a = Date.parse(`${due}T00:00:00Z`);
  const b = Date.parse(`${nowDateStr}T00:00:00Z`);
  const diffDays = Number.isFinite(a) && Number.isFinite(b) ? Math.floor((b - a) / 86400000) : 0;
  if (diffDays > 0) {
    const escThreshold = Math.max(1, Number(task.escalationAfterDays ?? 2));
    return { state: "OVERDUE", overdueDays: diffDays, escalated: diffDays >= escThreshold };
  }
  if (diffDays === 0) return { state: "DUE_TODAY", overdueDays: 0, escalated: false };
  return { state: "UPCOMING", overdueDays: 0, escalated: false };
}

export function computeNextRecurringDate(dueDateStr, recurrence = "NONE") {
  const rec = String(recurrence || "NONE").toUpperCase();
  if (rec === "NONE" || !dueDateStr) return "";
  const dt = new Date(`${dueDateStr}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return "";
  if (rec === "DAILY") dt.setUTCDate(dt.getUTCDate() + 1);
  else if (rec === "WEEKLY") dt.setUTCDate(dt.getUTCDate() + 7);
  else if (rec === "MONTHLY") dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (rec === "QUARTERLY") dt.setUTCMonth(dt.getUTCMonth() + 3);
  else return "";
  return dt.toISOString().slice(0, 10);
}

// ==============================================================================
// 7. INDIAN GST QUOTATION CALCULATOR, APPROVAL GATE & PRINTABLE PDF HTML
// ==============================================================================
export function computeQuotationTotals({
  lines = [],
  sellerStateCode = "",
  customerStateCode = "",
  overallDiscountPct = 0,
  approvalThresholdInr = 100000,
  maxAllowedDiscountPct = 10
}) {
  const cleanLines = (lines || [])
    .filter((l) => l && Number(l.qty || 0) > 0 && Number(l.rate || 0) >= 0)
    .map((l) => {
      const qty = round2(Number(l.qty));
      const rate = round2(Number(l.rate));
      const lineDiscPct = Math.max(0, Math.min(100, Number(l.discountPct || 0)));
      const gstRate = Math.max(0, Math.min(40, Number(l.gstRate || 0)));
      const grossLine = round2(qty * rate);
      const discAmt = round2(grossLine * (lineDiscPct / 100));
      const netBeforeOverall = round2(grossLine - discAmt);
      return {
        itemId: l.itemId || "",
        sku: l.sku || "",
        name: String(l.name || "Item / Service").trim(),
        hsnSac: String(l.hsnSac || "").trim(),
        unit: String(l.unit || "Nos").trim(),
        qty,
        rate,
        discountPct: lineDiscPct,
        gstRate,
        grossLine,
        discAmt,
        netBeforeOverall
      };
    });

  if (!cleanLines.length) {
    return { valid: false, error: "Add at least one valid product or service line with quantity > 0." };
  }

  const ovDiscPct = Math.max(0, Math.min(100, Number(overallDiscountPct || 0)));
  const isInterState = Boolean(sellerStateCode && customerStateCode && sellerStateCode !== customerStateCode);

  let subTotal = 0;
  let totalDiscount = 0;
  let taxableTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const computedLines = cleanLines.map((l) => {
    const ovDiscShare = round2(l.netBeforeOverall * (ovDiscPct / 100));
    const taxable = round2(Math.max(0, l.netBeforeOverall - ovDiscShare));
    const gstAmt = round2(taxable * (l.gstRate / 100));
    const cgst = isInterState ? 0 : round2(gstAmt / 2);
    const sgst = isInterState ? 0 : round2(gstAmt - cgst);
    const igst = isInterState ? gstAmt : 0;
    const lineTotal = round2(taxable + cgst + sgst + igst);

    subTotal = round2(subTotal + l.grossLine);
    totalDiscount = round2(totalDiscount + l.discAmt + ovDiscShare);
    taxableTotal = round2(taxableTotal + taxable);
    cgstTotal = round2(cgstTotal + cgst);
    sgstTotal = round2(sgstTotal + sgst);
    igstTotal = round2(igstTotal + igst);

    return { ...l, taxable, cgst, sgst, igst, lineTotal };
  });

  const totalGst = round2(cgstTotal + sgstTotal + igstTotal);
  const grandTotal = round2(taxableTotal + totalGst);
  const maxLineDisc = Math.max(ovDiscPct, ...computedLines.map((l) => l.discountPct));
  const requiresApproval =
    maxLineDisc > Number(maxAllowedDiscountPct ?? 10) ||
    (Number(approvalThresholdInr || 0) > 0 && grandTotal > Number(approvalThresholdInr));

  return {
    valid: true,
    error: "",
    isInterState,
    lines: computedLines,
    subTotal,
    totalDiscount,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalGst,
    grandTotal,
    maxDiscountAppliedPct: maxLineDisc,
    requiresApproval
  };
}

export function renderQuotationPdfHtml({ company = {}, quote = {} }) {
  const coName = escapeHtml(company.name || "Your Business");
  const coGstin = company.gstin ? `GSTIN: ${escapeHtml(company.gstin)}` : "";
  const coAddr = escapeHtml([company.city, company.state].filter(Boolean).join(", "));
  const rows = (quote.lines || []).map((l, idx) =>
    `<tr><td>${idx + 1}</td><td><strong>${escapeHtml(l.name)}</strong>${l.hsnSac ? `<div style="font-size:11px;color:#475569;">HSN/SAC: ${escapeHtml(l.hsnSac)}</div>` : ""}</td><td class="r">${l.qty} ${escapeHtml(l.unit)}</td><td class="r">${formatInr(l.rate)}</td><td class="r">${l.discountPct}%</td><td class="r">${formatInr(l.taxable)}</td><td class="r">${l.gstRate}%</td><td class="r"><strong>${formatInr(l.lineTotal)}</strong></td></tr>`
  ).join("");
  const taxHtml = quote.isInterState
    ? `<div>IGST: <strong>${formatInr(quote.igstTotal)}</strong></div>`
    : `<div>CGST: <strong>${formatInr(quote.cgstTotal)}</strong> · SGST: <strong>${formatInr(quote.sgstTotal)}</strong></div>`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Quotation ${escapeHtml(quote.quoteNo)}</title>
    <style>body{font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:20px auto;padding:20px;color:#0f172a;font-size:13px;}
    .top{display:flex;justify-content:space-between;border-bottom:3px solid #2563EB;padding-bottom:10px;margin-bottom:16px;gap:12px;}
    .co{font-size:20px;font-weight:900;color:#0B1120;}.meta{font-size:12px;color:#475569;}
    .box{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:14px;}
    table{width:100%;border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:7px 8px;text-align:left;}th{background:#0B1120;color:#fff;font-size:12px;}
    .r{text-align:right;font-variant-numeric:tabular-nums;}
    .sum{margin-top:14px;margin-left:auto;max-width:340px;background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:10px 14px;line-height:1.7;}
    .gt{font-size:17px;font-weight:900;color:#1D4ED8;border-top:1px solid #93c5fd;margin-top:6px;padding-top:6px;}
    @media print{button{display:none;}body{margin:0;padding:10px;}}</style></head><body>
    <div style="text-align:right;margin-bottom:10px;"><button onclick="window.print()" style="padding:7px 14px;background:#2563EB;color:#fff;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🖨 Print / Save PDF</button></div>
    <div class="top"><div><div class="co">${coName}</div><div class="meta">${coAddr}${coGstin ? ` · ${coGstin}` : ""}</div></div>
    <div class="meta" style="text-align:right;"><strong style="font-size:16px;color:#1D4ED8;">QUOTATION</strong><br/>No: <strong>${escapeHtml(quote.quoteNo)}</strong> (Rev ${quote.revision || 1})<br/>Date: ${escapeHtml(quote.dateStr || "")} · Valid Until: <strong>${escapeHtml(quote.validUntil || "—")}</strong></div></div>
    <div class="box"><div><strong>Bill / Quote To:</strong><br/>${escapeHtml(quote.customerName || "")}<br/>${quote.customerPhone ? `Phone: ${escapeHtml(quote.customerPhone)}` : ""}${quote.customerGstin ? `<br/>GSTIN: ${escapeHtml(quote.customerGstin)}` : ""}</div>
    <div><strong>Status:</strong> ${escapeHtml(quote.status || "DRAFT")}<br/><strong>Customer Acceptance:</strong> ${escapeHtml(quote.acceptanceStatus || "PENDING")}<br/><strong>Prepared By:</strong> ${escapeHtml(quote.ownerEmail || "")}</div></div>
    <table><thead><tr><th>#</th><th>Product / Service</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Disc</th><th class="r">Taxable</th><th class="r">GST</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sum"><div>Sub-Total: ${formatInr(quote.subTotal)}</div><div>Total Discount: -${formatInr(quote.totalDiscount)}</div><div>Taxable Value: <strong>${formatInr(quote.taxableTotal)}</strong></div>${taxHtml}<div class="gt">Grand Total: ${formatInr(quote.grandTotal)}</div></div>
    <div style="margin-top:18px;font-size:12px;"><strong>Terms &amp; Conditions:</strong><br/>${escapeHtml(quote.terms || "Prices valid until expiry date. Taxes as applicable. Delivery schedule confirmed upon order approval.")}</div>
    <p style="font-size:11px;color:#64748b;margin-top:18px;">Generated by FlowVerse-ERP CRMSFlow (${CRM_SHORT_VERSION}).</p></body></html>`;
}

// ==============================================================================
// 8. QUOTATION-TO-ORDER AVAILABILITY CHECK & IDEMPOTENT KEY
// ==============================================================================
export function verifyQuotationStockAvailability(quoteLines = [], stockItems = []) {
  const results = [];
  let allAvailable = true;
  for (const ln of quoteLines || []) {
    const match = (stockItems || []).find(
      (s) => (ln.itemId && s.id === ln.itemId) || (ln.sku && String(s.sku || "").toUpperCase() === String(ln.sku).toUpperCase())
    );
    if (!match) {
      results.push({ name: ln.name, linked: false, availableQty: null, requestedQty: ln.qty, approvedRate: null, ok: true, note: "Service / Unlinked SKU" });
      continue;
    }
    const avail = Number(match.totalStockQty || 0);
    const ok = avail >= Number(ln.qty || 0);
    if (!ok) allAvailable = false;
    const rateWarn = match.saleRate && Number(ln.rate) < Number(match.saleRate) * 0.85 ? "Below 85% catalogue rate" : "OK";
    results.push({ name: ln.name, itemId: match.id, linked: true, availableQty: avail, requestedQty: ln.qty, approvedRate: Number(match.saleRate || 0), ok, note: ok ? rateWarn : `Short by ${round2(ln.qty - avail)}` });
  }
  return { allAvailable, lines: results };
}

export function buildOrderConversionIdempotencyId(quoteId) {
  return buildDeterministicCrmKey("crm_so", quoteId);
}

// ==============================================================================
// 9. DPDP ACT 2023 CONSENT, OPT-OUT & OFFICIAL CLICK-TO-WHATSAPP LINKS
// ==============================================================================
export function canSendMarketing(customer = {}) {
  if (!customer) return false;
  if (customer.unsubscribed === true || customer.marketingOptOut === true) return false;
  if (customer.anonymized === true) return false;
  return customer.marketingConsent === true;
}

export function buildWhatsAppClickLink(phone, messageText = "") {
  const p10 = normalizePhone10(phone);
  if (p10.length !== 10) return "";
  const msg = encodeURIComponent(String(messageText || ""));
  return `https://wa.me/91${p10}${msg ? `?text=${msg}` : ""}`;
}

export function buildDpdpAnonymizedCustomerPatch(existing = {}) {
  return {
    name: `Redacted Customer (${existing.id || "DPDP"})`,
    companyName: "Redacted",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    notes: "Personal data redacted under DPDP request.",
    marketingConsent: false,
    unsubscribed: true,
    anonymized: true,
    status: "INACTIVE"
  };
}

// ==============================================================================
// 10. CUSTOMER SERVICE TICKET SLA ENGINE
// ==============================================================================
export const TICKET_SLA_HOURS = Object.freeze({
  URGENT: 4,
  HIGH: 12,
  MEDIUM: 24,
  LOW: 48
});

export function evaluateTicketSla(ticket = {}, nowMs = Date.now()) {
  const prio = String(ticket.priority || "MEDIUM").toUpperCase();
  const slaHours = TICKET_SLA_HOURS[prio] || 24;
  const createdMs = Number(ticket.createdAtMs || nowMs);
  const resolvedMs = ticket.resolvedAtMs ? Number(ticket.resolvedAtMs) : null;
  const endMs = resolvedMs || nowMs;
  const elapsedHours = round2(Math.max(0, endMs - createdMs) / 3600000);
  const breached = elapsedHours > slaHours && !["RESOLVED", "CLOSED"].includes(String(ticket.status || "OPEN").toUpperCase());
  return { slaHours, elapsedHours, breached };
}

// ==============================================================================
// 11. CAMPAIGN CONSENT-FILTERED AUDIENCE BUILDER
// ==============================================================================
export function buildConsentSafeCampaignAudience(customers = [], { category = "", city = "", status = "ACTIVE" } = {}) {
  let matchedTotal = 0;
  let optedOutSkipped = 0;
  const eligible = [];
  for (const c of customers || []) {
    if (status && String(c.status || "ACTIVE").toUpperCase() !== String(status).toUpperCase()) continue;
    if (category && String(c.category || "") !== category) continue;
    if (city && !String(c.city || "").toLowerCase().includes(city.toLowerCase())) continue;
    matchedTotal += 1;
    if (!canSendMarketing(c)) {
      optedOutSkipped += 1;
      continue;
    }
    eligible.push(c);
  }
  return { matchedTotal, eligibleCount: eligible.length, optedOutSkipped, eligible };
}

// ==============================================================================
// 12. FORMULA-SAFE CSV & MULTI-SHEET EXCEL (.XLS) EXPORTERS
// ==============================================================================
export function sanitizeCsvCell(val) {
  let s = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function rowsToCsv(headers = [], rows = []) {
  const lines = [headers.map(sanitizeCsvCell).join(",")];
  for (const r of rows) {
    lines.push(headers.map((_, idx) => sanitizeCsvCell(r[idx])).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function parseCsvText(text = "") {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const nxt = src[i + 1];
    if (inQ) {
      if (ch === '"' && nxt === '"') { cell += '"'; i += 1; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && nxt === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map((h) => String(h || "").trim());
  const records = rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = vals[idx] ?? ""; });
    return obj;
  });
  return { headers, records };
}

export function buildExcelSpreadsheetMl(sheets = []) {
  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeVal = (v) => {
    if (typeof v === "number" && Number.isFinite(v)) return `<Data ss:Type="Number">${v}</Data>`;
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `<Data ss:Type="String">${esc(s)}</Data>`;
  };
  const wsXml = (sheets || []).map((sh) => {
    const name = esc(String(sh.name || "Sheet").slice(0, 31).replace(/[\\/?*[\]:]/g, "-"));
    const hRow = `<Row>${(sh.headers || []).map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${esc(h)}</Data></Cell>`).join("")}</Row>`;
    const dRows = (sh.rows || []).map((r) => `<Row>${r.map((c) => `<Cell>${safeVal(c)}</Cell>`).join("")}</Row>`).join("");
    return `<Worksheet ss:Name="${name}"><Table>${hRow}${dRows}</Table></Worksheet>`;
  }).join("");
  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0B1120" ss:Pattern="Solid"/></Style></Styles>` +
    `${wsXml}</Workbook>`;
}

// ==============================================================================
// 13. OPTIONAL 6-APP FLOWVERSE INTEGRATION DESCRIPTORS (NON-DESTRUCTIVE!)
// ==============================================================================
export const FLOWVERSE_CRM_INTEGRATIONS = Object.freeze([
  { appId: "distribution", name: "DistributionFlow-ERP", scope: "Distributor leads, retailer links, sales enquiries & order handoff", authority: "DistributionFlow owns DMS orders, invoices & ledgers" },
  { appId: "retail", name: "RetailFlow POS", scope: "Retail customer profiles, purchase history & loyalty points reference", authority: "RetailFlow owns POS bills & khata ledgers" },
  { appId: "build", name: "BuildFlow-ERP", scope: "Project enquiries, builder/contractor clients & project quotations", authority: "BuildFlow owns BOQ, DPR, RA bills & site stock" },
  { appId: "restaurant", name: "RestaurantFlow", scope: "Guest feedback, repeat customer relationships & event enquiries", authority: "RestaurantFlow owns KOTs, bills & GST registers" },
  { appId: "stock", name: "StockFlow-ERP", scope: "Live product catalogue, stock availability & approved sale prices", authority: "StockFlow owns inventory quantities, batches & valuation" },
  { appId: "hrms", name: "HRMSFlow", scope: "Salesperson employee identities, active status & reporting hierarchy", authority: "HRMSFlow owns employee masters, attendance & payroll" }
]);

// ==============================================================================
// 14. DASHBOARD, LEADERBOARD & RECONCILIATION ANALYTICS
// ==============================================================================
export function computeCrmAnalytics({
  customers = [],
  leads = [],
  opportunities = [],
  tasks = [],
  quotations = [],
  tickets = [],
  ordersRef = [],
  targets = [],
  nowDateStr = todayIsoIst(),
  nowMs = Date.now()
}) {
  const totalCustomers = customers.filter((c) => !c.anonymized).length;
  const activeCustomers = customers.filter((c) => String(c.status || "ACTIVE").toUpperCase() === "ACTIVE" && !c.anonymized).length;
  const retentionPct = totalCustomers > 0 ? round2((activeCustomers / totalCustomers) * 100) : 0;

  const newLeads = leads.filter((l) => String(l.status || "NEW").toUpperCase() === "NEW").length;
  const convertedLeads = leads.filter((l) => String(l.status || "").toUpperCase() === "CONVERTED").length;
  const leadConversionPct = leads.length > 0 ? round2((convertedLeads / leads.length) * 100) : 0;

  const openOpps = opportunities.filter((o) => !["WON", "LOST"].includes(String(o.stage || "").toUpperCase()));
  const wonOpps = opportunities.filter((o) => String(o.stage || "").toUpperCase() === "WON");
  const lostOpps = opportunities.filter((o) => String(o.stage || "").toUpperCase() === "LOST");
  const pipelineValueInr = round2(openOpps.reduce((s, o) => s + Number(o.valueInr || 0), 0));
  const weightedForecastInr = round2(openOpps.reduce((s, o) => s + Number(o.valueInr || 0) * (Number(o.probabilityPct || 0) / 100), 0));
  const wonValueInr = round2(wonOpps.reduce((s, o) => s + Number(o.valueInr || 0), 0));

  let pendingFollowUps = 0;
  let overdueFollowUps = 0;
  let escalatedFollowUps = 0;
  for (const t of tasks) {
    const c = classifyFollowUpStatus(t, nowDateStr);
    if (c.state !== "COMPLETED") pendingFollowUps += 1;
    if (c.state === "OVERDUE") overdueFollowUps += 1;
    if (c.escalated) escalatedFollowUps += 1;
  }

  const convertedQuotes = quotations.filter((q) => String(q.status || "").toUpperCase() === "CONVERTED").length;
  const quoteConversionPct = quotations.length > 0 ? round2((convertedQuotes / quotations.length) * 100) : 0;

  const resolvedTickets = tickets.filter((t) => ["RESOLVED", "CLOSED"].includes(String(t.status || "").toUpperCase())).length;
  const breachedTickets = tickets.filter((t) => evaluateTicketSla(t, nowMs).breached).length;
  const ticketResolutionPct = tickets.length > 0 ? round2((resolvedTickets / tickets.length) * 100) : 0;

  const reconciledOrderValueInr = round2(ordersRef.reduce((s, o) => s + Number(o.grandTotal || 0), 0));

  // Salesperson performance & commission calculation
  const repMap = {};
  const ensureRep = (rep) => {
    const k = String(rep || "Unassigned").trim() || "Unassigned";
    if (!repMap[k]) repMap[k] = { rep: k, leads: 0, wonCount: 0, wonValue: 0, pipelineValue: 0, overdueTasks: 0, targetInr: 0, commissionPct: 0, commissionInr: 0 };
    return repMap[k];
  };
  for (const l of leads) ensureRep(l.assignedTo).leads += 1;
  for (const o of opportunities) {
    const r = ensureRep(o.owner);
    if (o.stage === "WON") { r.wonCount += 1; r.wonValue = round2(r.wonValue + Number(o.valueInr || 0)); }
    else if (o.stage !== "LOST") r.pipelineValue = round2(r.pipelineValue + Number(o.valueInr || 0));
  }
  for (const t of tasks) {
    if (classifyFollowUpStatus(t, nowDateStr).state === "OVERDUE") ensureRep(t.assignedTo).overdueTasks += 1;
  }
  for (const tg of targets) {
    const r = ensureRep(tg.salesperson);
    r.targetInr = Number(tg.targetInr || 0);
    r.commissionPct = Number(tg.commissionPct || 0);
    r.commissionInr = round2(r.wonValue * (r.commissionPct / 100));
  }
  const leaderboard = Object.values(repMap).sort((a, b) => b.wonValue - a.wonValue);

  const lostReasonCounts = {};
  for (const o of lostOpps) {
    const r = o.lostReason || "Unspecified";
    lostReasonCounts[r] = (lostReasonCounts[r] || 0) + 1;
  }

  return {
    totalCustomers,
    activeCustomers,
    retentionPct,
    totalLeads: leads.length,
    newLeads,
    convertedLeads,
    leadConversionPct,
    openOppsCount: openOpps.length,
    wonOppsCount: wonOpps.length,
    lostOppsCount: lostOpps.length,
    pipelineValueInr,
    weightedForecastInr,
    wonValueInr,
    pendingFollowUps,
    overdueFollowUps,
    escalatedFollowUps,
    totalQuotations: quotations.length,
    convertedQuotes,
    quoteConversionPct,
    totalTickets: tickets.length,
    resolvedTickets,
    breachedTickets,
    ticketResolutionPct,
    reconciledOrderValueInr,
    leaderboard,
    lostReasonCounts
  };
}
