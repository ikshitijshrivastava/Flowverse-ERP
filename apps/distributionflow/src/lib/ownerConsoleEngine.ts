import {
  LicenseKey,
  PaymentMode,
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  VendorPrivateConfig
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { SAAS_PLANS } from './saasEngine';
import { generateGroupedSecureCode } from './secureCodeGenerator';
import { round2 } from './gstEngine';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { buildCsvReport } from './principalBiEngine';
import { addDaysIst, diffDaysIst, getIstDateIso } from './istDate';
import { ALL_SUITE_MODULE_IDS, getSuiteSwitchLabel, PRODUCT_MASTER_SWITCHES } from './productCatalogue';
import { isFlagEntitled } from './entitlementsEngine';

export const ALL_FEATURE_FLAGS: Array<{ id: SaasFeatureFlag; label: string }> = [
  ...ALL_SUITE_MODULE_IDS.map((id) => ({ id: id as SaasFeatureFlag, label: getSuiteSwitchLabel(id, 'en') })),
  ...PRODUCT_MASTER_SWITCHES.map((id) => ({ id: id as SaasFeatureFlag, label: getSuiteSwitchLabel(id, 'en') }))
];

export const DEFAULT_PLATFORM_CONFIG: PlatformCommercialConfig = {
  id: 'global',
  platformBrandName: 'DistributionFlow-ERP SaaS',
  ownerSupportPhone: '9845000000',
  ownerSupportEmail: 'founder@distributionflow.in',
  ownerUpiId: 'distributionflow@upi',
  defaultTrialDays: 14,
  allowPublicSignups: true,
  maintenanceMode: false,
  globalAnnouncement: '',
  vendorLegalName: 'FlowSoftwares Technologies',
  vendorGstin: '29AABCF1234R1Z5',
  vendorStateCode: '29',
  vendorAddress: 'Bengaluru, Karnataka - 560001',
  vendorBankDetails: 'HDFC Bank • A/C 50200012345678 • IFSC HDFC0000123'
};

export function generateLicenseKey(planId: Exclude<SubscriptionPlanId, 'TRIAL'>): string {
  const tag = planId === 'STARTER' ? 'STR' : planId === 'GROWTH' ? 'GRW' : 'ENT';
  return generateGroupedSecureCode(`DF-${tag}`, 12, 4);
}

export function validateLicenseKey(
  key: LicenseKey | null | undefined
): { valid: boolean; reason?: string } {
  if (!key) {
    return { valid: false, reason: 'License key not found. Check spelling and try again.' };
  }
  if (!key.active) {
    return { valid: false, reason: 'This license key has been revoked or already redeemed.' };
  }
  if (key.redeemedByTenantId) {
    return { valid: false, reason: 'This license key was already redeemed by another workspace.' };
  }
  if (key.durationDays <= 0) {
    return { valid: false, reason: 'License key has an invalid duration.' };
  }
  return { valid: true };
}

/**
 * Computes the new ISO date (YYYY-MM-DD) when extending a trial or activating a license.
 */
export function computeExtendedExpiry(
  currentExpiryDate: string | undefined,
  addDays: number,
  asOfDate: string = getIstDateIso()
): string {
  const baseStr =
    currentExpiryDate && currentExpiryDate > asOfDate ? currentExpiryDate : asOfDate;
  return addDaysIst(baseStr, Math.max(1, Math.floor(addDays)));
}

/**
 * Resolves whether a tenant has access to a given module/feature flag,
 * honoring Software Owner per-tenant overrides first, then plan defaults.
 */
export function hasEffectiveFeature(
  org: TenantOrganisation | null | undefined,
  feature: SaasFeatureFlag,
  asOfDate: string = getIstDateIso()
): boolean {
  return isFlagEntitled(org, feature, asOfDate);
}

export interface LiveTenantUsage {
  activeUsers: number;
  activeScreens?: number;
  warehouses: number;
  monthlyInvoices: number;
  savedReports?: number;
  scheduledReports?: number;
  reportExportsThisMonth?: number;
  fieldStaffUsers?: number;
}

export type QuotaMetricKey = 'users' | 'warehouses' | 'invoices' | 'savedReports' | 'scheduledReports' | 'reportExports' | 'fieldStaff';

export interface QuotaWarningItem {
  key: QuotaMetricKey;
  labelEn: string;
  labelHinglish: string;
  used: number;
  limit: number;
  percent: number;
  severity: 'WARNING_80' | 'LIMIT_100';
}

export interface TenantAccessDecision {
  allowed: boolean;
  blockReason: 'NONE' | 'SUSPENDED' | 'TRIAL_EXPIRED' | 'LICENSE_EXPIRED' | 'SCREEN_LIMIT_EXCEEDED';
  message?: string;
  expiryDate?: string;
  daysRemaining: number | null;
  effectivePlan: SubscriptionPlan;
  limits: {
    maxUsers: number;
    maxConcurrentScreens: number;
    maxWarehouses: number;
    maxMonthlyInvoices: number;
    maxSavedReports: number;
    maxScheduledReports: number;
    maxReportExportsPerMonth: number;
    maxFieldStaffUsers: number;
  };
  usagePercent: {
    users: number;
    screens: number;
    warehouses: number;
    invoices: number;
    savedReports: number;
    scheduledReports: number;
    reportExports: number;
    fieldStaff: number;
  };
  quotaWarnings: QuotaWarningItem[];
  canAddUser: boolean;
  canAddWarehouse: boolean;
  canCreateInvoice: boolean;
  canAddSavedReport: boolean;
  canAddScheduledReport: boolean;
  canExportReport: boolean;
  canAddFieldStaff: boolean;
  withinScreenLimit: boolean;
}

export function getEffectivePlans(
  platformConfig?: PlatformCommercialConfig | null
): Record<SubscriptionPlanId, SubscriptionPlan> {
  const custom = platformConfig?.customPlans;
  if (!custom) return SAAS_PLANS;
  const ids: SubscriptionPlanId[] = ['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'];
  const merged = { ...SAAS_PLANS };
  for (const id of ids) {
    if (custom[id]) {
      merged[id] = {
        ...SAAS_PLANS[id],
        ...custom[id],
        id,
        durationDiscounts: {
          ...(SAAS_PLANS[id].durationDiscounts ?? { d90: 0, d180: 0, d365: 0 }),
          ...(custom[id]?.durationDiscounts ?? {})
        }
      };
    }
  }
  return merged;
}

export interface PlanPricingQuote {
  planId: SubscriptionPlanId;
  durationDays: number;
  monthlyBaseINR: number;
  addOnMonthlyINR: number;
  grossPeriodINR: number;
  discountPercent: number;
  discountAmountINR: number;
  netBaseINR: number;
  gst18INR: number;
  grandTotalINR: number;
}

/**
 * Calculates commercial SaaS pricing based on Plan Tier, Billing Duration (30/90/180/365d),
 * Extra Named Users, and Extra Simultaneous Screens (Concurrent Devices).
 */
export function calculatePlanPrice(
  plan: SubscriptionPlan,
  durationDays: number,
  extraUsers: number = 0,
  extraScreens: number = 0
): PlanPricingQuote {
  const cleanDays = Math.max(1, Math.floor(durationDays));
  const months = cleanDays / 30;
  const monthlyBaseINR = Math.max(0, plan.monthlyPriceINR);
  const addOnMonthlyINR = round2(
    Math.max(0, Math.floor(extraUsers)) * (plan.extraUserPriceINR ?? 0) +
    Math.max(0, Math.floor(extraScreens)) * (plan.extraScreenPriceINR ?? 0)
  );
  const grossPeriodINR = round2((monthlyBaseINR + addOnMonthlyINR) * months);

  const discounts = plan.durationDiscounts ?? { d90: 5, d180: 10, d365: 17 };
  let discountPercent = 0;
  if (cleanDays >= 360) discountPercent = discounts.d365;
  else if (cleanDays >= 180) discountPercent = discounts.d180;
  else if (cleanDays >= 90) discountPercent = discounts.d90;

  const discountAmountINR = round2((grossPeriodINR * discountPercent) / 100);
  const netBaseINR = Math.round(Math.max(0, grossPeriodINR - discountAmountINR));
  const gst18INR = round2(netBaseINR * 0.18);
  const grandTotalINR = round2(netBaseINR + gst18INR);

  return {
    planId: plan.id,
    durationDays: cleanDays,
    monthlyBaseINR,
    addOnMonthlyINR,
    grossPeriodINR,
    discountPercent,
    discountAmountINR,
    netBaseINR,
    gst18INR,
    grandTotalINR
  };
}

export function evaluateTenantAccess(
  org: TenantOrganisation | null | undefined,
  usage: LiveTenantUsage,
  asOfDate: string = getIstDateIso(),
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS
): TenantAccessDecision {
  const effectiveOrg: TenantOrganisation = org ?? {
    tenantId: 'default',
    companyName: 'Workspace',
    gstin: '',
    stateCode: '29',
    ownerEmail: '',
    planId: 'GROWTH',
    status: 'ACTIVE',
    activeUsersCount: usage.activeUsers,
    warehousesCount: usage.warehouses,
    monthlyInvoicesCount: usage.monthlyInvoices,
    createdAt: asOfDate
  };

  const plan = plansCatalog[effectiveOrg.planId] ?? SAAS_PLANS.TRIAL;
  const maxUsers = effectiveOrg.customMaxUsers ?? plan.maxUsers;
  const maxConcurrentScreens = effectiveOrg.customMaxConcurrentScreens ?? plan.maxConcurrentScreens;
  const maxWarehouses = effectiveOrg.customMaxWarehouses ?? plan.maxWarehouses;
  const maxMonthlyInvoices = effectiveOrg.customMaxMonthlyInvoices ?? plan.maxMonthlyInvoices;
  const maxSavedReports = effectiveOrg.customMaxSavedReports ?? plan.maxSavedReports ?? 25;
  const maxScheduledReports = effectiveOrg.customMaxScheduledReports ?? plan.maxScheduledReports ?? 10;
  const maxReportExportsPerMonth = effectiveOrg.customMaxReportExportsPerMonth ?? plan.maxReportExportsPerMonth ?? 250;
  const maxFieldStaffUsers = effectiveOrg.customMaxFieldStaffUsers ?? plan.maxFieldStaffUsers ?? 15;
  const activeScreens = usage.activeScreens ?? 1;
  const savedReports = usage.savedReports ?? 0;
  const scheduledReports = usage.scheduledReports ?? 0;
  const reportExportsThisMonth = usage.reportExportsThisMonth ?? 0;
  const fieldStaffUsers = usage.fieldStaffUsers ?? 0;

  const expiryDate =
    effectiveOrg.planId === 'TRIAL'
      ? effectiveOrg.trialEndsAt ?? effectiveOrg.licenseExpiresAt
      : effectiveOrg.licenseExpiresAt;

  let daysRemaining: number | null = null;
  if (expiryDate) {
    daysRemaining = diffDaysIst(asOfDate, expiryDate);
  }

  let allowed = true;
  let blockReason: TenantAccessDecision['blockReason'] = 'NONE';
  let message: string | undefined;

  if (effectiveOrg.status === 'SUSPENDED') {
    allowed = false;
    blockReason = 'SUSPENDED';
    message = effectiveOrg.suspendedReason || 'Workspace access has been suspended by the Software Administrator.';
  } else if (daysRemaining !== null && daysRemaining < 0) {
    allowed = false;
    blockReason = effectiveOrg.planId === 'TRIAL' ? 'TRIAL_EXPIRED' : 'LICENSE_EXPIRED';
    message =
      effectiveOrg.planId === 'TRIAL'
        ? `Your free trial expired on ${expiryDate}. Redeem a License Key to continue.`
        : `Your ${plan.name} license expired on ${expiryDate}. Redeem a renewal License Key to reactivate.`;
  }

  const withinScreenLimit = activeScreens <= maxConcurrentScreens;
  if (allowed && !withinScreenLimit) {
    allowed = false;
    blockReason = 'SCREEN_LIMIT_EXCEEDED';
    message = `Simultaneous screen limit reached (${activeScreens}/${maxConcurrentScreens} active screens). Close another open screen or upgrade your plan.`;
  }

  const pct = (used: number, max: number) => {
    if (max < 0) return 0;
    if (max === 0) return 100;
    return Math.min(100, Math.round((used / max) * 100));
  };
  const canUseQuota = (used: number, max: number) => {
    if (max < 0) return true;
    if (max === 0) return false;
    return used < max;
  };

  const usagePercent = {
    users: pct(usage.activeUsers, maxUsers),
    screens: pct(activeScreens, maxConcurrentScreens),
    warehouses: pct(usage.warehouses, maxWarehouses),
    invoices: pct(usage.monthlyInvoices, maxMonthlyInvoices),
    savedReports: pct(savedReports, maxSavedReports),
    scheduledReports: pct(scheduledReports, maxScheduledReports),
    reportExports: pct(reportExportsThisMonth, maxReportExportsPerMonth),
    fieldStaff: pct(fieldStaffUsers, maxFieldStaffUsers)
  };

  const quotaSpecs: Array<{
    key: QuotaMetricKey;
    labelEn: string;
    labelHinglish: string;
    used: number;
    limit: number;
    percent: number;
  }> = [
    { key: 'users', labelEn: 'Active Users', labelHinglish: 'Active Users', used: usage.activeUsers, limit: maxUsers, percent: usagePercent.users },
    { key: 'warehouses', labelEn: 'Warehouses / Branches', labelHinglish: 'गोदाम / Branches', used: usage.warehouses, limit: maxWarehouses, percent: usagePercent.warehouses },
    { key: 'invoices', labelEn: 'Monthly GST Invoices', labelHinglish: 'मासिक GST Bills', used: usage.monthlyInvoices, limit: maxMonthlyInvoices, percent: usagePercent.invoices },
    { key: 'savedReports', labelEn: 'Saved Custom Reports', labelHinglish: 'Saved Custom Reports', used: savedReports, limit: maxSavedReports, percent: usagePercent.savedReports },
    { key: 'scheduledReports', labelEn: 'Scheduled Report Reminders', labelHinglish: 'Scheduled Report रिमाइंडर', used: scheduledReports, limit: maxScheduledReports, percent: usagePercent.scheduledReports },
    { key: 'reportExports', labelEn: 'Monthly Report Exports', labelHinglish: 'मासिक Report Exports', used: reportExportsThisMonth, limit: maxReportExportsPerMonth, percent: usagePercent.reportExports },
    { key: 'fieldStaff', labelEn: 'Field Staff (FOS) Users', labelHinglish: 'Field Staff (FOS) Users', used: fieldStaffUsers, limit: maxFieldStaffUsers, percent: usagePercent.fieldStaff }
  ];

  const quotaWarnings: QuotaWarningItem[] = quotaSpecs
    .filter((q) => q.limit >= 0 && (q.limit === 0 ? q.used > 0 : q.percent >= 80))
    .map((q) => ({
      ...q,
      severity: q.used >= q.limit || q.percent >= 100 ? 'LIMIT_100' : 'WARNING_80'
    }));

  return {
    allowed,
    blockReason,
    message,
    expiryDate,
    daysRemaining,
    effectivePlan: plan,
    limits: { maxUsers, maxConcurrentScreens, maxWarehouses, maxMonthlyInvoices, maxSavedReports, maxScheduledReports, maxReportExportsPerMonth, maxFieldStaffUsers },
    usagePercent,
    quotaWarnings,
    canAddUser: allowed && canUseQuota(usage.activeUsers, maxUsers),
    canAddWarehouse: allowed && canUseQuota(usage.warehouses, maxWarehouses),
    canCreateInvoice: allowed && canUseQuota(usage.monthlyInvoices, maxMonthlyInvoices),
    canAddSavedReport: allowed && canUseQuota(savedReports, maxSavedReports),
    canAddScheduledReport: allowed && canUseQuota(scheduledReports, maxScheduledReports),
    canExportReport: allowed && canUseQuota(reportExportsThisMonth, maxReportExportsPerMonth),
    canAddFieldStaff: allowed && canUseQuota(fieldStaffUsers, maxFieldStaffUsers),
    withinScreenLimit
  };
}

export interface SaasRevenueMetrics {
  totalTenants: number;
  activePaidTenants: number;
  trialTenants: number;
  suspendedTenants: number;
  totalActiveUsers: number;
  totalMonthlyInvoices: number;
  mrrINR: number;
  arrINR: number;
  collectedRevenueINR: number;
  sparkCapacityUsedPercent: number;
}

export function computeSaasRevenueMetrics(
  organisations: TenantOrganisation[],
  billingInvoices: SaasBillingInvoice[]
): SaasRevenueMetrics {
  let activePaidTenants = 0;
  let trialTenants = 0;
  let suspendedTenants = 0;
  let totalActiveUsers = 0;
  let totalMonthlyInvoices = 0;
  let mrrINR = 0;

  for (const org of organisations) {
    totalActiveUsers += org.activeUsersCount;
    totalMonthlyInvoices += org.monthlyInvoicesCount;
    if (org.status === 'SUSPENDED') {
      suspendedTenants += 1;
    } else if (org.status === 'TRIAL' || org.planId === 'TRIAL') {
      trialTenants += 1;
    } else {
      activePaidTenants += 1;
      mrrINR = round2(mrrINR + (SAAS_PLANS[org.planId]?.monthlyPriceINR ?? 0));
    }
  }

  const collectedRevenueINR = round2(
    billingInvoices
      .filter((b) => b.status === 'PAID')
      .reduce((s, b) => s + b.totalAmountINR, 0)
  );

  // Conservative Spark free-tier pilot capacity guideline (~15 active tenants before Blaze upgrade pays for itself)
  const activeCount = activePaidTenants + trialTenants;
  const sparkCapacityUsedPercent = Math.min(100, Math.round((activeCount / 15) * 100));

  return {
    totalTenants: organisations.length,
    activePaidTenants,
    trialTenants,
    suspendedTenants,
    totalActiveUsers,
    totalMonthlyInvoices,
    mrrINR,
    arrINR: round2(mrrINR * 12),
    collectedRevenueINR,
    sparkCapacityUsedPercent
  };
}

export function createSaasBillingInvoice(input: {
  invoiceNumber: string;
  tenantId: string;
  companyName: string;
  planId: SubscriptionPlanId;
  billingCycleDays: number;
  baseAmountINR: number;
  paymentMode: PaymentMode;
  referenceNo: string;
  paidDate?: string;
}): SaasBillingInvoice {
  const base = round2(Math.max(0, input.baseAmountINR));
  const gst = round2(base * 0.18); // 18% GST for Indian SaaS (SAC 998314)
  return {
    id: generateDocumentId('subinv'),
    invoiceNumber: input.invoiceNumber,
    tenantId: input.tenantId,
    companyName: input.companyName,
    planId: input.planId,
    billingCycleDays: Math.max(1, Math.floor(input.billingCycleDays)),
    baseAmountINR: base,
    gstAmountINR: gst,
    totalAmountINR: round2(base + gst),
    paymentMode: input.paymentMode,
    referenceNo: input.referenceNo.trim(),
    paidDate: input.paidDate ?? getIstDateIso(),
    status: 'PAID'
  };
}

export function buildSaasRevenueCsv(invoices: SaasBillingInvoice[]): string {
  return buildCsvReport(
    ['Invoice No', 'Date', 'Tenant ID', 'Company Name', 'Plan', 'Days', 'Base INR', 'GST 18% INR', 'Total INR', 'Mode', 'UTR / Ref'],
    invoices.map((i) => [
      i.invoiceNumber,
      i.paidDate,
      i.tenantId,
      i.companyName,
      i.planId,
      i.billingCycleDays,
      i.baseAmountINR,
      i.gstAmountINR,
      i.totalAmountINR,
      i.paymentMode,
      i.referenceNo
    ])
  );
}

export function buildWhatsAppLicenseDeliveryUrl(
  customerPhone: string,
  companyName: string,
  key: LicenseKey,
  platformName: string
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(customerPhone);
  const planName = SAAS_PLANS[key.planId].name;
  const lines = [
    `*${platformName} — Commercial License Key*`,
    `Hello ${companyName},`,
    `Your *${planName}* license (${key.durationDays} days) is ready!`,
    `Activation Key: *${key.keyCode}*`,
    `Amount: ${formatINR(key.priceINR)}`,
    'How to activate: Open DistributionFlow-ERP -> Company & GST -> Redeem License Key.'
  ];
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildWhatsAppRenewalRequestUrl(
  ownerSupportPhone: string,
  companyName: string,
  tenantId: string,
  desiredPlan: SubscriptionPlanId
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(ownerSupportPhone);
  const plan = SAAS_PLANS[desiredPlan];
  const lines = [
    `Hello DistributionFlow-ERP Support,`,
    `I would like to activate/renew the *${plan.name}* plan (${formatINR(plan.monthlyPriceINR)}/mo).`,
    `Company: ${companyName}`,
    `Tenant ID: ${tenantId}`
  ];
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}


export function getEnabledAndLockedModules(
  org: TenantOrganisation | null | undefined
): { enabled: SaasFeatureFlag[]; locked: SaasFeatureFlag[] } {
  const enabled: SaasFeatureFlag[] = [];
  const locked: SaasFeatureFlag[] = [];
  for (const item of ALL_FEATURE_FLAGS) {
    if (hasEffectiveFeature(org, item.id)) enabled.push(item.id);
    else locked.push(item.id);
  }
  return { enabled, locked };
}

export function getFeatureLabel(flag: SaasFeatureFlag): string {
  return ALL_FEATURE_FLAGS.find((f) => f.id === flag)?.label ?? flag;
}

// ===== PHASE 38: STRICT PUBLIC vs VENDOR-PRIVATE CONFIG SEPARATION =====

export const PUBLIC_SAAS_CONFIG_FORBIDDEN_KEYS: readonly string[] = [
  'ownerSupportPhone',
  'ownerSupportEmail',
  'ownerUpiId',
  'vendorLegalName',
  'vendorGstin',
  'vendorStateCode',
  'vendorAddress',
  'vendorBankDetails',
  'moduleRolloutLists',
  'privatePlanCatalog'
] as const;

export function extractPublicSaasConfig(cfg: PlatformCommercialConfig): Partial<PlatformCommercialConfig> {
  const publicPlanCatalog = Array.isArray(cfg.planCatalog)
    ? cfg.planCatalog.filter((p) => p.visibility === 'PUBLIC' && p.status === 'ACTIVE')
    : undefined;
  const publicAddons = Array.isArray(cfg.addonPacks)
    ? cfg.addonPacks.filter((a) => a.active)
    : undefined;

  return {
    id: 'global',
    platformBrandName: cfg.platformBrandName || DEFAULT_PLATFORM_CONFIG.platformBrandName,
    defaultTrialDays: cfg.defaultTrialDays,
    allowPublicSignups: cfg.allowPublicSignups,
    maintenanceMode: cfg.maintenanceMode,
    globalAnnouncement: cfg.globalAnnouncement,
    ...(cfg.customPlans ? { customPlans: cfg.customPlans } : {}),
    ...(cfg.latestAppVersion ? { latestAppVersion: cfg.latestAppVersion } : {}),
    ...(cfg.whatsNew ? { whatsNew: cfg.whatsNew } : {}),
    ...(publicPlanCatalog ? { planCatalog: publicPlanCatalog } : {}),
    ...(publicAddons ? { addonPacks: publicAddons } : {})
  };
}

export function extractVendorPrivateConfig(cfg: PlatformCommercialConfig): VendorPrivateConfig {
  const privatePlans = Array.isArray(cfg.planCatalog)
    ? cfg.planCatalog.filter((p) => p.visibility !== 'PUBLIC' || p.status !== 'ACTIVE')
    : undefined;
  return {
    id: 'global',
    ownerSupportPhone: cfg.ownerSupportPhone ?? '',
    ownerSupportEmail: cfg.ownerSupportEmail ?? '',
    ownerUpiId: cfg.ownerUpiId ?? '',
    vendorLegalName: cfg.vendorLegalName,
    vendorGstin: cfg.vendorGstin,
    vendorStateCode: cfg.vendorStateCode,
    vendorAddress: cfg.vendorAddress,
    vendorBankDetails: cfg.vendorBankDetails,
    ...(privatePlans && privatePlans.length > 0 ? { privatePlanCatalog: privatePlans } : {}),
    ...(cfg.moduleRolloutLists ? { moduleRolloutLists: cfg.moduleRolloutLists } : {})
  };
}

export function mergePublicAndPrivateVendorConfig(
  pub: Partial<PlatformCommercialConfig>,
  priv?: Partial<VendorPrivateConfig> | null
): PlatformCommercialConfig {
  const mergedPlans = [
    ...(Array.isArray(pub.planCatalog) ? pub.planCatalog : []),
    ...(Array.isArray(priv?.privatePlanCatalog) ? priv.privatePlanCatalog : [])
  ];
  return {
    ...DEFAULT_PLATFORM_CONFIG,
    ownerSupportPhone: priv?.ownerSupportPhone ?? '',
    ownerSupportEmail: priv?.ownerSupportEmail ?? '',
    ownerUpiId: priv?.ownerUpiId ?? '',
    vendorLegalName: priv?.vendorLegalName,
    vendorGstin: priv?.vendorGstin,
    vendorStateCode: priv?.vendorStateCode,
    vendorAddress: priv?.vendorAddress,
    vendorBankDetails: priv?.vendorBankDetails,
    ...pub,
    ...(priv?.moduleRolloutLists ? { moduleRolloutLists: priv.moduleRolloutLists } : {}),
    ...(mergedPlans.length > 0 ? { planCatalog: mergedPlans } : {}),
    id: 'global'
  };
}
