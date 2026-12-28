import {
  BranchWarehouse,
  CompanySettings,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  Retailer,
  SaasBillingInvoice,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation
} from '../types/domain';
import { SAAS_PLANS } from './saasEngine';
import { round2 } from './gstEngine';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { diffDaysIst, getIstDateIso } from './istDate';

// ===== 1. STANDARDS-COMPLIANT INDIAN UPI PAYMENT INTENT LINK (NPCI) =====

export function buildUpiPaymentLink(input: {
  upiId: string;
  payeeName: string;
  amountINR?: number;
  note?: string;
  referenceId?: string;
}): string {
  const pa = input.upiId.trim();
  if (!pa || !pa.includes('@')) return '';

  const params = new URLSearchParams();
  params.set('pa', pa);
  params.set('pn', input.payeeName.trim() || 'DistributionFlow-ERP');
  if (typeof input.amountINR === 'number' && input.amountINR > 0) {
    params.set('am', round2(input.amountINR).toFixed(2));
  }
  params.set('cu', 'INR');
  if (input.note?.trim()) {
    params.set('tn', input.note.trim().slice(0, 60));
  }
  if (input.referenceId?.trim()) {
    params.set('tr', input.referenceId.trim().slice(0, 35));
  }
  return `upi://pay?${params.toString()}`;
}

// ===== 2. INDIAN SAAS GST TAX SPLIT (SAC 998314 — 18% GST) =====

export interface SaasGstSplit {
  sacCode: '998314';
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  baseAmountINR: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmountINR: number;
  sgstAmountINR: number;
  igstAmountINR: number;
  totalTaxINR: number;
  grandTotalINR: number;
}

export function buildSaasGstTaxSplit(
  inv: Pick<SaasBillingInvoice, 'baseAmountINR' | 'gstAmountINR' | 'totalAmountINR' | 'customerStateCode'>,
  vendorStateCode: string = '29',
  fallbackCustomerStateCode?: string
): SaasGstSplit {
  const buyerState = (inv.customerStateCode || fallbackCustomerStateCode || vendorStateCode).trim();
  const sellerState = (vendorStateCode || '29').trim();
  const isIntra = buyerState === sellerState;
  const base = round2(inv.baseAmountINR);
  const totalTax = round2(inv.gstAmountINR);

  if (isIntra) {
    const cgst = round2(totalTax / 2);
    const sgst = round2(totalTax - cgst);
    return {
      sacCode: '998314',
      supplyType: 'INTRA_STATE',
      baseAmountINR: base,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 0,
      cgstAmountINR: cgst,
      sgstAmountINR: sgst,
      igstAmountINR: 0,
      totalTaxINR: totalTax,
      grandTotalINR: round2(base + totalTax)
    };
  }

  return {
    sacCode: '998314',
    supplyType: 'INTER_STATE',
    baseAmountINR: base,
    cgstRate: 0,
    sgstRate: 0,
    igstRate: 18,
    cgstAmountINR: 0,
    sgstAmountINR: 0,
    igstAmountINR: totalTax,
    totalTaxINR: totalTax,
    grandTotalINR: round2(base + totalTax)
  };
}

// ===== 3. VENDOR RENEWAL RADAR & TENANT HEALTH SCORING =====

export type TenantRadarSignal =
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'QUOTA_UPSELL'
  | 'TRIAL_CONVERSION'
  | 'SUSPENDED_RISK'
  | 'HEALTHY';

export interface TenantHealthInsight {
  tenantId: string;
  companyName: string;
  ownerEmail: string;
  ownerPhone?: string;
  planId: SubscriptionPlanId;
  status: TenantOrganisation['status'];
  healthScore: number; // 0 to 100
  daysUntilExpiry: number | null;
  maxQuotaUsagePercent: number;
  signal: TenantRadarSignal;
  recommendedAction: string;
}

export function computeTenantHealthAndRadar(
  organisations: TenantOrganisation[],
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS,
  asOfDate: string = getIstDateIso()
): {
  insights: TenantHealthInsight[];
  expiringSoonCount: number;
  upsellReadyCount: number;
  atRiskCount: number;
} {

  const insights: TenantHealthInsight[] = organisations.map((org) => {
    const plan = plansCatalog[org.planId] ?? SAAS_PLANS.TRIAL;
    const maxUsers = org.customMaxUsers ?? plan.maxUsers;
    const maxScreens = org.customMaxConcurrentScreens ?? plan.maxConcurrentScreens;
    const maxInvoices = org.customMaxMonthlyInvoices ?? plan.maxMonthlyInvoices;

    const userPct = maxUsers > 0 ? Math.round((org.activeUsersCount / maxUsers) * 100) : 0;
    const screenPct = maxScreens > 0 ? Math.round(((org.activeScreensCount ?? 1) / maxScreens) * 100) : 0;
    const invPct = maxInvoices > 0 ? Math.round((org.monthlyInvoicesCount / maxInvoices) * 100) : 0;
    const maxQuotaUsagePercent = Math.min(100, Math.max(userPct, screenPct, invPct));

    const expiryDate = org.planId === 'TRIAL' ? org.trialEndsAt : org.licenseExpiresAt;
    let daysUntilExpiry: number | null = null;
    if (expiryDate) {
      daysUntilExpiry = diffDaysIst(asOfDate, expiryDate);
    }

    let score = 100;
    let signal: TenantRadarSignal = 'HEALTHY';
    let recommendedAction = 'Healthy active account — periodic check-in.';

    if (org.status === 'SUSPENDED') {
      score = 15;
      signal = 'SUSPENDED_RISK';
      recommendedAction = 'Account suspended — contact owner to collect renewal payment & reactivate.';
    } else if (daysUntilExpiry !== null && daysUntilExpiry < 0) {
      score = 25;
      signal = 'EXPIRED';
      recommendedAction = `Expired ${Math.abs(daysUntilExpiry)}d ago — send renewal License Key quote via WhatsApp.`;
    } else if (daysUntilExpiry !== null && daysUntilExpiry <= 7) {
      score = 55;
      signal = org.planId === 'TRIAL' ? 'TRIAL_CONVERSION' : 'EXPIRING_SOON';
      recommendedAction =
        org.planId === 'TRIAL'
          ? `Trial ends in ${daysUntilExpiry}d — pitch Starter/Growth annual plan.`
          : `License expires in ${daysUntilExpiry}d — share UPI renewal link now.`;
    } else if (maxQuotaUsagePercent >= 85) {
      score = 88;
      signal = 'QUOTA_UPSELL';
      recommendedAction = `Quota at ${maxQuotaUsagePercent}% — strong upsell candidate for higher tier or add-on seats/screens.`;
    } else if (org.planId === 'TRIAL') {
      score = 72;
      signal = 'TRIAL_CONVERSION';
      recommendedAction = 'Active trial — guide CSV import & first GST invoice to accelerate conversion.';
    } else if (org.monthlyInvoicesCount === 0) {
      score = 65;
      recommendedAction = 'Paid account with 0 bills this month — schedule Customer Success onboarding check-in.';
    }

    return {
      tenantId: org.tenantId,
      companyName: org.companyName,
      ownerEmail: org.ownerEmail,
      ownerPhone: org.ownerPhone,
      planId: org.planId,
      status: org.status,
      healthScore: score,
      daysUntilExpiry,
      maxQuotaUsagePercent,
      signal,
      recommendedAction
    };
  });

  const priorityRank: Record<TenantRadarSignal, number> = {
    EXPIRED: 1,
    SUSPENDED_RISK: 2,
    EXPIRING_SOON: 3,
    TRIAL_CONVERSION: 4,
    QUOTA_UPSELL: 5,
    HEALTHY: 6
  };
  insights.sort((a, b) => priorityRank[a.signal] - priorityRank[b.signal]);

  return {
    insights,
    expiringSoonCount: insights.filter((i) => i.signal === 'EXPIRING_SOON' || i.signal === 'EXPIRED').length,
    upsellReadyCount: insights.filter((i) => i.signal === 'QUOTA_UPSELL').length,
    atRiskCount: insights.filter((i) => i.signal === 'SUSPENDED_RISK' || i.signal === 'EXPIRED').length
  };
}

export function buildWhatsAppRenewalNudgeUrl(
  insight: TenantHealthInsight,
  platformBrandName: string,
  ownerUpiId: string,
  planPriceINR: number
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(insight.ownerPhone || '');
  const lines = [
    `Hello ${insight.companyName} Team,`,
    `Greetings from *${platformBrandName}*!`,
    insight.signal === 'QUOTA_UPSELL'
      ? `Your workspace is growing fast (${insight.maxQuotaUsagePercent}% of current plan capacity used). Would you like to upgrade users or simultaneous screens?`
      : `Your *${insight.planId}* subscription ${
          insight.daysUntilExpiry !== null && insight.daysUntilExpiry >= 0
            ? `is due for renewal in ${insight.daysUntilExpiry} day(s)`
            : 'needs renewal to continue uninterrupted GST billing'
        }.`,
    planPriceINR > 0 ? `Plan Base Rate: ${formatINR(planPriceINR)}/mo (+18% GST)` : '',
    `UPI ID for instant renewal: *${ownerUpiId}*`,
    'Reply with your UTR reference to receive your instant License Activation Key!'
  ].filter(Boolean);
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

// ===== 4. DISTRIBUTOR GO-LIVE ONBOARDING READINESS CHECKLIST =====

export interface OnboardingChecklistStep {
  id: string;
  label: string;
  completed: boolean;
  targetTab: 'settings' | 'masters' | 'procurement' | 'billing';
}

export function computeOnboardingChecklist(input: {
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  invoices: GSTInvoice[];
}): {
  steps: OnboardingChecklistStep[];
  completedCount: number;
  totalCount: number;
  percentComplete: number;
  isComplete: boolean;
} {
  const steps: OnboardingChecklistStep[] = [
    {
      id: 'gst_settings',
      label: 'Configure Company GSTIN & UPI ID',
      completed: Boolean(input.companySettings.gstin && input.companySettings.gstin.length === 15),
      targetTab: 'settings'
    },
    {
      id: 'branch',
      label: 'Set Up Main Warehouse / Branch',
      completed: input.branches.length > 0,
      targetTab: 'masters'
    },
    {
      id: 'retailers',
      label: 'Add or CSV-Import Retailers',
      completed: input.retailers.length > 0,
      targetTab: 'masters'
    },
    {
      id: 'products',
      label: 'Add or CSV-Import Product SKUs',
      completed: input.products.length > 0,
      targetTab: 'masters'
    },
    {
      id: 'stock',
      label: 'Receive First GRN / Opening Stock Batch',
      completed: input.batches.some((b) => b.qtyAvailable > 0),
      targetTab: 'procurement'
    },
    {
      id: 'invoice',
      label: 'Generate First GST Tax Invoice',
      completed: input.invoices.some((i) => i.status !== 'CANCELLED'),
      targetTab: 'billing'
    }
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);
  return {
    steps,
    completedCount,
    totalCount,
    percentComplete,
    isComplete: completedCount === totalCount
  };
}
