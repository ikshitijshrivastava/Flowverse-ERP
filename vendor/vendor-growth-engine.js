// FlowVerse Vendor Command Console — SaaS Growth, Partner Commissions & Dunning Engine (v64.0.0 — Phase 74)
// Pure deterministic ES module: runs in Browser (/vendor/) & Node QA (scripts/test-vendor-console.mjs).
export const VENDOR_GROWTH_VERSION = "64.0.0";

function r2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function csvSafe(v) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function isIso(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
  const [y, m, d] = String(s).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function diffDaysIso(aIso, bIso) {
  if (!isIso(aIso) || !isIso(bIso)) return 0;
  const [y1, m1, d1] = aIso.split("-").map(Number);
  const [y2, m2, d2] = bIso.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// ---- Phase 74A: 1-Tap SaaS Cohort Churn, NRR/GRR & Expansion-MRR Analytics ----
export function computeVendorCohortRetention({
  startingMrrInr = 0,
  newMrrInr = 0,
  expansionMrrInr = 0,
  contractionMrrInr = 0,
  churnedMrrInr = 0,
  startingCustomers = 0,
  churnedCustomers = 0
} = {}) {
  const startMrr = Math.max(0, r2(startingMrrInr));
  const newMrr = Math.max(0, r2(newMrrInr));
  const expMrr = Math.max(0, r2(expansionMrrInr));
  const conMrr = Math.max(0, r2(contractionMrrInr));
  const churnMrr = Math.max(0, r2(churnedMrrInr));

  const retainedBaseInr = Math.max(0, r2(startMrr - conMrr - churnMrr));
  const retainedPlusExpInr = Math.max(0, r2(startMrr + expMrr - conMrr - churnMrr));
  const endingMrrInr = Math.max(0, r2(retainedPlusExpInr + newMrr));
  const netNewMrrInr = r2(endingMrrInr - startMrr);

  const grrPct = startMrr > 0 ? Math.min(100, Math.round((retainedBaseInr / startMrr) * 1000) / 10) : 100;
  const nrrPct = startMrr > 0 ? Math.round((retainedPlusExpInr / startMrr) * 1000) / 10 : 100;
  const grossMrrChurnPct = startMrr > 0 ? Math.round((churnMrr / startMrr) * 1000) / 10 : 0;

  const startCust = Math.max(0, Math.round(Number(startingCustomers || 0)));
  const churnCust = Math.min(startCust, Math.max(0, Math.round(Number(churnedCustomers || 0))));
  const logoChurnPct = startCust > 0 ? Math.round((churnCust / startCust) * 1000) / 10 : 0;

  const healthVerdict = nrrPct >= 105 && grrPct >= 90
    ? "ELITE_NET_EXPANSION"
    : nrrPct >= 95 && grrPct >= 85
    ? "HEALTHY_SAAS"
    : "CHURN_REMEDIATION_NEEDED";

  return {
    startingMrrInr: startMrr,
    newMrrInr: newMrr,
    expansionMrrInr: expMrr,
    contractionMrrInr: conMrr,
    churnedMrrInr: churnMrr,
    netNewMrrInr,
    endingMrrInr,
    endingArrInr: r2(endingMrrInr * 12),
    grrPct,
    nrrPct,
    grossMrrChurnPct,
    logoChurnPct,
    healthVerdict
  };
}

export function buildVendorCohortCsv(m = {}) {
  const rows = [
    ["SaaS Cohort Retention Metric", "Value / Amount (INR)"],
    ["Starting MRR", Number(m.startingMrrInr || 0).toFixed(2)],
    ["New Logo MRR (+)", Number(m.newMrrInr || 0).toFixed(2)],
    ["Expansion / Upgrade MRR (+)", Number(m.expansionMrrInr || 0).toFixed(2)],
    ["Contraction MRR (-)", Number(m.contractionMrrInr || 0).toFixed(2)],
    ["Churned MRR (-)", Number(m.churnedMrrInr || 0).toFixed(2)],
    ["Net New MRR", Number(m.netNewMrrInr || 0).toFixed(2)],
    ["Ending MRR", Number(m.endingMrrInr || 0).toFixed(2)],
    ["Ending ARR (12x)", Number(m.endingArrInr || 0).toFixed(2)],
    ["GRR (Gross Revenue Retention %)", `${m.grrPct ?? 0}%`],
    ["NRR (Net Revenue Retention %)", `${m.nrrPct ?? 0}%`],
    ["Gross MRR Churn %", `${m.grossMrrChurnPct ?? 0}%`],
    ["Logo Churn %", `${m.logoChurnPct ?? 0}%`],
    ["SaaS Health Verdict", m.healthVerdict || ""]
  ];
  return "\ufeff" + rows.map((r) => r.map(csvSafe).join(",")).join("\r\n") + "\r\n";
}

// ---- Phase 74B: Automated Partner / CA Reseller Referral Commission Ledger (Sec 194H 5% TDS) ----
export function evaluatePartnerReferralCommissions(partners = [], defaultRatePct = 15) {
  const defRate = Math.min(50, Math.max(0, Number(defaultRatePct ?? 15)));
  const SEC_194H_THRESHOLD = 15000;
  let totalReferredBillingInr = 0;
  let totalGrossCommissionInr = 0;
  let totalTds194hInr = 0;
  let totalNetPayoutInr = 0;
  const rows = [];

  for (const p of Array.isArray(partners) ? partners : []) {
    if (!p || !String(p.partnerName || "").trim()) continue;
    const billed = Math.max(0, r2(p.referredBillingInr ?? 0));
    const activeClients = Math.max(0, Math.round(Number(p.activeClientsCount ?? 1)));
    const rate = p.commissionPct !== undefined && p.commissionPct !== "" ? Math.min(50, Math.max(0, Number(p.commissionPct))) : defRate;
    const grossComm = r2((billed * rate) / 100);
    const tdsRatePct = grossComm > SEC_194H_THRESHOLD ? 5 : 0;
    const tdsInr = r2((grossComm * tdsRatePct) / 100);
    const netPayableInr = r2(grossComm - tdsInr);

    totalReferredBillingInr = r2(totalReferredBillingInr + billed);
    totalGrossCommissionInr = r2(totalGrossCommissionInr + grossComm);
    totalTds194hInr = r2(totalTds194hInr + tdsInr);
    totalNetPayoutInr = r2(totalNetPayoutInr + netPayableInr);

    rows.push({
      partnerName: String(p.partnerName).trim(),
      partnerType: String(p.partnerType || "CA Partner").trim(),
      activeClientsCount: activeClients,
      referredBillingInr: billed,
      commissionPct: rate,
      grossCommissionInr: grossComm,
      tdsRatePct,
      tds194hInr: tdsInr,
      netPayableInr
    });
  }

  rows.sort((a, b) => b.netPayableInr - a.netPayableInr);
  return {
    partnerCount: rows.length,
    totalReferredBillingInr,
    totalGrossCommissionInr,
    totalTds194hInr,
    totalNetPayoutInr,
    rows
  };
}

export function buildPartnerCommissionCsv(res = {}) {
  const hdr = ["Partner Name", "Type", "Active Clients", "Referred Billing (INR)", "Comm %", "Gross Commission", "TDS 194H (5% >₹15k)", "Net Payout (INR)"];
  const lines = [hdr.map(csvSafe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([
      r.partnerName, r.partnerType, r.activeClientsCount, Number(r.referredBillingInr).toFixed(2),
      r.commissionPct, Number(r.grossCommissionInr).toFixed(2), Number(r.tds194hInr).toFixed(2), Number(r.netPayableInr).toFixed(2)
    ].map(csvSafe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// ---- Phase 74C: Smart Subscription Dunning & Renewal Recovery Queue ----
export function buildVendorDunningQueue(customers = [], todayIso = "") {
  const refToday = isIso(todayIso) ? todayIso : new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  let totalMrrAtRiskInr = 0;
  let criticalCount = 0;
  const rows = [];

  for (const c of Array.isArray(customers) ? customers : []) {
    if (!c || !String(c.companyName || c.email || "").trim()) continue;
    const status = String(c.status || "ACTIVE").toUpperCase();
    if (status === "SUSPENDED") continue;
    const validUntil = String(c.validUntil || "").slice(0, 10);
    if (!isIso(validUntil)) continue;
    const daysLeft = diffDaysIso(refToday, validUntil);
    if (daysLeft > 15) continue;

    const mrr = Math.max(0, r2(c.monthlyPriceInr ?? 0));
    let stage = "T_15_UPCOMING";
    let tone = "info";
    let action = "Send Renewal Proforma + UPI Link";
    if (daysLeft < -7) {
      stage = "SUSPEND_REVIEW_OVERDUE";
      tone = "error";
      action = "Final Escalation Call / Suspend Gate";
      criticalCount += 1;
    } else if (daysLeft < 0) {
      stage = "GRACE_PERIOD_1_7D";
      tone = "error";
      action = "Urgent Grace-Period WhatsApp + Pay Link";
      criticalCount += 1;
    } else if (daysLeft <= 1) {
      stage = "T_1_FINAL_NOTICE";
      tone = "error";
      action = "Expires Today/Tomorrow — Instant UPI Renewal";
      criticalCount += 1;
    } else if (daysLeft <= 7) {
      stage = "T_7_REMINDER";
      tone = "warn";
      action = "7-Day WhatsApp & Email Nudge";
    }

    totalMrrAtRiskInr = r2(totalMrrAtRiskInr + mrr);
    rows.push({
      uid: String(c.uid || c.id || ""),
      companyName: String(c.companyName || c.email).trim(),
      ownerName: String(c.ownerName || "Owner").trim(),
      phone: String(c.phone || "").trim(),
      planName: String(c.planName || "FlowVerse Suite").trim(),
      status,
      validUntil,
      daysLeft,
      monthlyPriceInr: mrr,
      stage,
      tone,
      action
    });
  }

  rows.sort((a, b) => a.daysLeft - b.daysLeft || b.monthlyPriceInr - a.monthlyPriceInr);
  return { queueCount: rows.length, criticalCount, totalMrrAtRiskInr, rows };
}

export function buildVendorDunningWhatsAppText(row = {}) {
  const amt = `₹${Math.round(Number(row.monthlyPriceInr || 0)).toLocaleString("en-IN")}`;
  const timing = row.daysLeft < 0
    ? `expired *${Math.abs(row.daysLeft)} day(s) ago* (${row.validUntil})`
    : row.daysLeft === 0
    ? `expires *TODAY* (${row.validUntil})`
    : `renews in *${row.daysLeft} day(s)* (${row.validUntil})`;
  return [
    `Namaste ${row.ownerName || "Sir/Ma'am"},`,
    `*FlowVerse-ERP Renewal Notice* for *${row.companyName || "your business"}*:`,
    `• Plan: *${row.planName || "FlowVerse Suite"}* (${amt}/mo)`,
    `• Status: Subscription ${timing}`,
    `Renew in 1 tap via your Customer Console → Self-Renewal Portal to keep all 8 apps & GST data running with zero interruption!`
  ].join("\n");
}

export function buildVendorDunningCsv(res = {}) {
  const hdr = ["Stage", "Company", "Owner", "Phone", "Plan", "Valid Until", "Days Left", "MRR At Risk (INR)", "Recommended Action"];
  const lines = [hdr.map(csvSafe).join(",")];
  for (const r of Array.isArray(res.rows) ? res.rows : []) {
    lines.push([r.stage, r.companyName, r.ownerName, r.phone, r.planName, r.validUntil, r.daysLeft, Number(r.monthlyPriceInr).toFixed(2), r.action].map(csvSafe).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
