import type {
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  VendorSupportTicket
} from '../types/domain';
import { getEnabledProductsForTenant } from './entitlementsEngine';
import { computeFairUseGuardSummary } from './vendorRedesignEngine';
import { APP_VERSION_INFO } from './appVersion';

export type CommercialActionKind =
  | 'RENEWAL_DUE'
  | 'TRIAL_ENDING'
  | 'CROSS_SELL_SUITE'
  | 'REACTIVATE_SUSPENDED';

export interface VendorCommercialActionItem {
  id: string;
  tenantId: string;
  companyName: string;
  planId: SubscriptionPlanId;
  kind: CommercialActionKind;
  priorityScore: number;
  daysLeft: number | null;
  estimatedValueINR: number;
  summaryEn: string;
  summaryHinglish: string;
  whatsappUrlEn: string;
  whatsappUrlHinglish: string;
}

export interface VendorCommercialCommandSnapshot {
  totalTenants: number;
  activePaidCount: number;
  activeTrialCount: number;
  suspendedCount: number;
  mrrINR: number;
  projectedArrINR: number;
  arpuINR: number;
  trialConversionRatePct: number;
  revenueAtRiskINR: number;
  crossSellOpportunityINR: number;
  totalCollectedINR: number;
  totalGstCollectedINR: number;
  suiteMix: {
    distributionOnly: number;
    retailOnly: number;
    dualSuite: number;
  };
  tierMix: Record<SubscriptionPlanId, number>;
  sparkHeadroom: {
    readPct: number;
    writePct: number;
    status: 'SAFE' | 'WATCH_75' | 'CRITICAL_90';
    estimatedFreeSlotsLeft: number;
  };
  governancePosture: {
    allowPublicSignups: boolean;
    maintenanceMode: boolean;
    activeKillSwitchesCount: number;
    pendingModuleRequestsCount: number;
    openTicketsCount: number;
    pendingSecondApprovalsCount: number;
  };
  actionQueue: VendorCommercialActionItem[];
}

function getTenantMonthlyRate(
  org: TenantOrganisation,
  plans?: Partial<Record<SubscriptionPlanId, SubscriptionPlan>>
): number {
  if (typeof org.lockedMonthlyPriceINR === 'number' && org.lockedMonthlyPriceINR > 0) {
    return org.lockedMonthlyPriceINR;
  }
  const plan = plans?.[org.planId];
  if (plan && typeof plan.monthlyPriceINR === 'number') {
    return plan.monthlyPriceINR;
  }
  if (org.planId === 'ENTERPRISE') return 4999;
  if (org.planId === 'GROWTH') return 2499;
  if (org.planId === 'STARTER') return 999;
  return 0;
}

function computeDaysRemaining(org: TenantOrganisation, nowMs: number): number | null {
  let expiryMs: number | null = null;
  if (typeof org.accessExpiresAtMs === 'number' && org.accessExpiresAtMs > 0) {
    expiryMs = org.accessExpiresAtMs;
  } else {
    const rawIso = org.status === 'TRIAL' ? org.trialEndsAt : org.licenseExpiresAt;
    if (rawIso) {
      const parsed = Date.parse(`${rawIso}T23:59:59+05:30`);
      if (!Number.isNaN(parsed)) expiryMs = parsed;
    }
  }
  if (expiryMs === null) return null;
  return Math.ceil((expiryMs - nowMs) / 86400000);
}

function sanitizePhoneDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function buildWaLink(phone: string | undefined, text: string): string {
  const digits = sanitizePhoneDigits(phone);
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function safeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function computeVendorCommercialCommandSnapshot(input: {
  organisations: readonly TenantOrganisation[];
  invoices: readonly SaasBillingInvoice[];
  tickets: readonly VendorSupportTicket[];
  platformConfig?: PlatformCommercialConfig | null;
  effectivePlans?: Partial<Record<SubscriptionPlanId, SubscriptionPlan>>;
  nowMs?: number;
}): VendorCommercialCommandSnapshot {
  const nowMs = input.nowMs ?? Date.now();
  const orgs = input.organisations;
  const plans = input.effectivePlans;
  const upiHint = input.platformConfig?.ownerUpiId?.trim();
  const brand = input.platformConfig?.platformBrandName?.trim() || 'DistributionFlow Suite';

  let activePaidCount = 0;
  let activeTrialCount = 0;
  let suspendedCount = 0;
  let mrrINR = 0;
  let revenueAtRiskINR = 0;
  let crossSellOpportunityINR = 0;

  const suiteMix = { distributionOnly: 0, retailOnly: 0, dualSuite: 0 };
  const tierMix: Record<SubscriptionPlanId, number> = {
    TRIAL: 0,
    STARTER: 0,
    GROWTH: 0,
    ENTERPRISE: 0
  };

  const actionQueue: VendorCommercialActionItem[] = [];

  for (const org of orgs) {
    tierMix[org.planId] = (tierMix[org.planId] ?? 0) + 1;

    const prods = getEnabledProductsForTenant(org);
    const hasDf = prods.includes('DISTRIBUTIONFLOW');
    const hasRf = prods.includes('RETAILFLOW');
    if (hasDf && hasRf) suiteMix.dualSuite += 1;
    else if (hasRf) suiteMix.retailOnly += 1;
    else suiteMix.distributionOnly += 1;

    const monthlyRate = getTenantMonthlyRate(org, plans);
    const daysLeft = computeDaysRemaining(org, nowMs);

    if (org.status === 'SUSPENDED') {
      suspendedCount += 1;
      const riskVal = monthlyRate > 0 ? monthlyRate : 999;
      revenueAtRiskINR += riskVal;
      const msgEn = `Hello ${org.companyName}, your ${brand} workspace is paused. Renew today to restore instant billing access${upiHint ? ` (UPI: ${upiHint})` : ''}.`;
      const msgHi = `नमस्ते ${org.companyName}, आपका ${brand} खाता अभी रुका हुआ है। बिलिंग फिर चालू करने के लिए आज ही रिन्यू करें${upiHint ? ` (UPI: ${upiHint})` : ''}।`;
      actionQueue.push({
        id: `act_susp_${org.tenantId}`,
        tenantId: org.tenantId,
        companyName: org.companyName,
        planId: org.planId,
        kind: 'REACTIVATE_SUSPENDED',
        priorityScore: 95,
        daysLeft,
        estimatedValueINR: riskVal,
        summaryEn: `Suspended (${org.suspendedReason || 'Access paused'}) — recover ₹${riskVal.toLocaleString('en-IN')}/mo`,
        summaryHinglish: `खाता रुका है — ₹${riskVal.toLocaleString('en-IN')}/माह पुनः चालू करें`,
        whatsappUrlEn: buildWaLink(org.ownerPhone, msgEn),
        whatsappUrlHinglish: buildWaLink(org.ownerPhone, msgHi)
      });
      continue;
    }

    if (org.status === 'TRIAL' || org.planId === 'TRIAL') {
      activeTrialCount += 1;
      const estConvertVal = plans?.STARTER?.monthlyPriceINR ?? 999;
      if (daysLeft !== null && daysLeft <= 10) {
        const msgEn = `Hello ${org.companyName}, your ${brand} trial ends in ${Math.max(0, daysLeft)} day(s). Upgrade to Starter (₹${estConvertVal}/mo) with zero data loss${upiHint ? ` via UPI: ${upiHint}` : ''}.`;
        const msgHi = `नमस्ते ${org.companyName}, आपका ${brand} ट्रायल ${Math.max(0, daysLeft)} दिन में समाप्त हो रहा है। ₹${estConvertVal}/माह में पूरा खाता चालू रखें${upiHint ? ` (UPI: ${upiHint})` : ''}।`;
        actionQueue.push({
          id: `act_trial_${org.tenantId}`,
          tenantId: org.tenantId,
          companyName: org.companyName,
          planId: org.planId,
          kind: 'TRIAL_ENDING',
          priorityScore: daysLeft <= 3 ? 92 : 80,
          daysLeft,
          estimatedValueINR: estConvertVal,
          summaryEn: `Trial ends in ${Math.max(0, daysLeft)}d — convert to ₹${estConvertVal.toLocaleString('en-IN')}/mo`,
          summaryHinglish: `ट्रायल ${Math.max(0, daysLeft)} दिन में समाप्त — ₹${estConvertVal.toLocaleString('en-IN')}/माह में बदलें`,
          whatsappUrlEn: buildWaLink(org.ownerPhone, msgEn),
          whatsappUrlHinglish: buildWaLink(org.ownerPhone, msgHi)
        });
      }
      continue;
    }

    // Active paid customer
    activePaidCount += 1;
    mrrINR += monthlyRate;

    if (daysLeft !== null && daysLeft <= 15) {
      revenueAtRiskINR += monthlyRate;
      const msgEn = `Hello ${org.companyName}, your ${brand} ${org.planId} plan renews in ${Math.max(0, daysLeft)} day(s) (₹${monthlyRate}/mo). Renew early for uninterrupted GST billing${upiHint ? ` (UPI: ${upiHint})` : ''}.`;
      const msgHi = `नमस्ते ${org.companyName}, आपका ${brand} ${org.planId} प्लान ${Math.max(0, daysLeft)} दिन में रिन्यू होना है (₹${monthlyRate}/माह)। बिना रुकावट बिलिंग के लिए आज रिन्यू करें${upiHint ? ` (UPI: ${upiHint})` : ''}।`;
      actionQueue.push({
        id: `act_ren_${org.tenantId}`,
        tenantId: org.tenantId,
        companyName: org.companyName,
        planId: org.planId,
        kind: 'RENEWAL_DUE',
        priorityScore: daysLeft <= 5 ? 90 : 75,
        daysLeft,
        estimatedValueINR: monthlyRate,
        summaryEn: `Renewal due in ${Math.max(0, daysLeft)}d — ₹${monthlyRate.toLocaleString('en-IN')}/mo at risk`,
        summaryHinglish: `${Math.max(0, daysLeft)} दिन में रिन्यूअल — ₹${monthlyRate.toLocaleString('en-IN')}/माह`,
        whatsappUrlEn: buildWaLink(org.ownerPhone, msgEn),
        whatsappUrlHinglish: buildWaLink(org.ownerPhone, msgHi)
      });
    } else if (!(hasDf && hasRf)) {
      const addonUpsellINR = 799;
      crossSellOpportunityINR += addonUpsellINR;
      const targetProd = hasDf ? 'RetailFlow POS' : 'DistributionFlow B2B';
      const msgEn = `Hello ${org.companyName}, unlock ${targetProd} on your shared ${brand} core with a free 14-day trial — zero double entry for items, stock & GST!`;
      const msgHi = `नमस्ते ${org.companyName}, अपने ${brand} खाते में ${targetProd} का 14-दिन मुफ़्त ट्रायल चालू करें — एक ही स्टॉक और GST डेटा के साथ!`;
      actionQueue.push({
        id: `act_xsell_${org.tenantId}`,
        tenantId: org.tenantId,
        companyName: org.companyName,
        planId: org.planId,
        kind: 'CROSS_SELL_SUITE',
        priorityScore: 55,
        daysLeft,
        estimatedValueINR: addonUpsellINR,
        summaryEn: `Single-product account — pitch ${targetProd} (+₹${addonUpsellINR}/mo)`,
        summaryHinglish: `एक प्रोडक्ट ग्राहक — ${targetProd} जोड़ें (+₹${addonUpsellINR}/माह)`,
        whatsappUrlEn: buildWaLink(org.ownerPhone, msgEn),
        whatsappUrlHinglish: buildWaLink(org.ownerPhone, msgHi)
      });
    }
  }

  let totalCollectedINR = 0;
  let totalGstCollectedINR = 0;
  for (const inv of input.invoices) {
    if (inv.status === 'PAID') {
      totalCollectedINR += inv.totalAmountINR || 0;
      totalGstCollectedINR += inv.gstAmountINR || 0;
    }
  }

  const paidPlusTrial = activePaidCount + activeTrialCount;
  const trialConversionRatePct =
    paidPlusTrial > 0 ? Math.round((activePaidCount / paidPlusTrial) * 100) : 0;
  const arpuINR = activePaidCount > 0 ? Math.round(mrrINR / activePaidCount) : 0;
  const projectedArrINR = Math.round(mrrINR * 12);

  const fairUse = computeFairUseGuardSummary([...orgs]);
  const maxPct = Math.max(fairUse.projectReadPercent, fairUse.projectWritePercent);
  const avgReadsPerTenant = orgs.length > 0 ? Math.max(250, Math.round(fairUse.totalReadsToday / orgs.length)) : 500;
  const remainingReads = Math.max(0, 50000 - fairUse.totalReadsToday);
  const estimatedFreeSlotsLeft = Math.floor(remainingReads / avgReadsPerTenant);

  const activeKillSwitchesCount = orgs.reduce((sum, o) => {
    const ov = o.featureOverrides ?? {};
    return sum + Object.values(ov).filter((v) => v === false).length;
  }, 0);
  const openTicketsCount = input.tickets.filter((t) => t.status !== 'RESOLVED').length;
  const pendingModuleRequestsCount = input.tickets.filter(
    (t) => t.requestType === 'MODULE_ENABLE_REQUEST' && t.status !== 'RESOLVED' && t.approvalStatus !== 'APPROVED'
  ).length;
  const pendingSecondApprovalsCount = (input.platformConfig?.pendingSecondAdminApprovals ?? []).filter(
    (a) => a.status === 'PENDING'
  ).length;

  actionQueue.sort((a, b) => b.priorityScore - a.priorityScore || b.estimatedValueINR - a.estimatedValueINR);

  return {
    totalTenants: orgs.length,
    activePaidCount,
    activeTrialCount,
    suspendedCount,
    mrrINR: Math.round(mrrINR),
    projectedArrINR,
    arpuINR,
    trialConversionRatePct,
    revenueAtRiskINR: Math.round(revenueAtRiskINR),
    crossSellOpportunityINR: Math.round(crossSellOpportunityINR),
    totalCollectedINR: Math.round(totalCollectedINR),
    totalGstCollectedINR: Math.round(totalGstCollectedINR),
    suiteMix,
    tierMix,
    sparkHeadroom: {
      readPct: fairUse.projectReadPercent,
      writePct: fairUse.projectWritePercent,
      status: maxPct >= 90 ? 'CRITICAL_90' : maxPct >= 75 ? 'WATCH_75' : 'SAFE',
      estimatedFreeSlotsLeft
    },
    governancePosture: {
      allowPublicSignups: input.platformConfig?.allowPublicSignups ?? true,
      maintenanceMode: Boolean(input.platformConfig?.maintenanceMode),
      activeKillSwitchesCount,
      pendingModuleRequestsCount,
      openTicketsCount,
      pendingSecondApprovalsCount
    },
    actionQueue
  };
}

export function buildVendorCommercialMisCsv(snapshot: VendorCommercialCommandSnapshot): string {
  const lines: string[] = [
    ['Metric', 'Value'].map(safeCsvCell).join(','),
    ['Total Tenants', snapshot.totalTenants].map(safeCsvCell).join(','),
    ['Active Paid Tenants', snapshot.activePaidCount].map(safeCsvCell).join(','),
    ['Active Trial Tenants', snapshot.activeTrialCount].map(safeCsvCell).join(','),
    ['Suspended Tenants', snapshot.suspendedCount].map(safeCsvCell).join(','),
    ['Monthly Recurring Revenue (MRR INR)', snapshot.mrrINR].map(safeCsvCell).join(','),
    ['Projected Annual Revenue (ARR INR)', snapshot.projectedArrINR].map(safeCsvCell).join(','),
    ['Average Revenue Per Paid Tenant (ARPU INR)', snapshot.arpuINR].map(safeCsvCell).join(','),
    ['Trial-to-Paid Conversion (%)', `${snapshot.trialConversionRatePct}%`].map(safeCsvCell).join(','),
    ['Revenue At Risk (INR/mo)', snapshot.revenueAtRiskINR].map(safeCsvCell).join(','),
    ['Cross-Sell Pipeline (INR/mo)', snapshot.crossSellOpportunityINR].map(safeCsvCell).join(','),
    ['Total Collected Invoices (INR)', snapshot.totalCollectedINR].map(safeCsvCell).join(','),
    ['Total GST Collected (INR)', snapshot.totalGstCollectedINR].map(safeCsvCell).join(','),
    ['Dual-Product Suite Tenants', snapshot.suiteMix.dualSuite].map(safeCsvCell).join(','),
    ['Spark Quota Usage', `${snapshot.sparkHeadroom.readPct}% Reads / ${snapshot.sparkHeadroom.writePct}% Writes`].map(safeCsvCell).join(','),
    '',
    ['Action Type', 'Company', 'Plan', 'Days Left', 'Est Value (INR/mo)', 'Recommended Action'].map(safeCsvCell).join(',')
  ];
  for (const act of snapshot.actionQueue) {
    lines.push(
      [act.kind, act.companyName, act.planId, act.daysLeft ?? 'N/A', act.estimatedValueINR, act.summaryEn]
        .map(safeCsvCell)
        .join(',')
    );
  }
  lines.push('');
  lines.push([APP_VERSION_INFO.exportFooter].map(safeCsvCell).join(','));
  return lines.join('\n');
}
