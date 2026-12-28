import type {
  TenantOrganisation,
  VendorFacilityAllocation,
  VendorFacilityAllocationKey
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';

export const FIREBASE_SPARK_FREE_LIMITS = {
  dailyReads: 50_000,
  dailyWrites: 20_000,
  dailyDeletes: 20_000,
  storageMiB: 1024
} as const;

export interface SparkTierScenarioEstimate {
  scenarioName: string;
  distributorsCount: number;
  retailersCount: number;
  estimatedDailyReads: number;
  estimatedDailyWrites: number;
  estimatedDailyDeletes: number;
  estimatedStorageMiB: number;
  readsPercentOfSparkFree: number;
  writesPercentOfSparkFree: number;
  storagePercentOfSparkFree: number;
  fitsFirebaseSparkFree: boolean;
  advisoryNote: string;
}

export function estimateB2bSparkFreeTierUsage(input: {
  scenarioName: string;
  distributorsCount: number;
  retailersCount: number;
  ordersPerRetailerPerDay?: number;
  docsPerDistributor?: number;
  avgDocEncodedKb?: number;
  activeCatalogSkusPerDistributor?: number;
}): SparkTierScenarioEstimate {
  const D = Math.max(1, Math.round(input.distributorsCount));
  const R = Math.max(1, Math.round(input.retailersCount));
  const ordersPerRet = input.ordersPerRetailerPerDay ?? 2;
  const docsPerDist = input.docsPerDistributor ?? 12;
  const avgDocKb = input.avgDocEncodedKb ?? 190;
  const skusPerDist = input.activeCatalogSkusPerDistributor ?? 120;

  const retailerDailyReads = R * (Math.min(D, 4) * (skusPerDist * 0.35 + docsPerDist) + ordersPerRet * 8 + 18);
  const distributorDailyReads = D * (skusPerDist + docsPerDist + R * ordersPerRet * 4 + 25);
  const estimatedDailyReads = Math.round(retailerDailyReads + distributorDailyReads);

  const dailyOrders = R * ordersPerRet;
  const estimatedDailyWrites = Math.round(dailyOrders * 11 + D * 6);
  const estimatedDailyDeletes = Math.round(D * 1);

  const docsMiB = (D * docsPerDist * avgDocKb) / 1024;
  const kycMiB = (R * 220) / 1024;
  const annualOpsMiB = (dailyOrders * 365 * 4) / 1024;
  const estimatedStorageMiB = Math.round((docsMiB + kycMiB + annualOpsMiB) * 10) / 10;

  const readsPct = Math.round((estimatedDailyReads / FIREBASE_SPARK_FREE_LIMITS.dailyReads) * 1000) / 10;
  const writesPct = Math.round((estimatedDailyWrites / FIREBASE_SPARK_FREE_LIMITS.dailyWrites) * 1000) / 10;
  const storagePct = Math.round((estimatedStorageMiB / FIREBASE_SPARK_FREE_LIMITS.storageMiB) * 1000) / 10;
  const fits = readsPct <= 85 && writesPct <= 85 && storagePct <= 85;

  const advisoryNote = fits
    ? 'Comfortably fits inside 100% free Firebase Spark tier (no credit card required) with local caching & pagination active.'
    : 'Approaching or exceeding 100% free Firebase Spark quota (50K reads / 20K writes / 1 GiB storage). Keep documents compressed, enforce expiry cleanup, or offload public brochure links before scaling further.';

  return {
    scenarioName: input.scenarioName,
    distributorsCount: D,
    retailersCount: R,
    estimatedDailyReads,
    estimatedDailyWrites,
    estimatedDailyDeletes,
    estimatedStorageMiB,
    readsPercentOfSparkFree: readsPct,
    writesPercentOfSparkFree: writesPct,
    storagePercentOfSparkFree: storagePct,
    fitsFirebaseSparkFree: fits,
    advisoryNote
  };
}

export function extractPanOrGstinKey(gstin?: string, explicitPan?: string): {
  panKey: string;
  gstinNormalized: string;
  source: 'PAN' | 'GSTIN_DERIVED_PAN' | 'UNREGISTERED';
} {
  const cleanGstin = (gstin || '').trim().toUpperCase();
  const cleanPan = (explicitPan || '').trim().toUpperCase();
  if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
    return { panKey: cleanPan, gstinNormalized: cleanGstin, source: 'PAN' };
  }
  if (/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(cleanGstin)) {
    return { panKey: cleanGstin.slice(2, 12), gstinNormalized: cleanGstin, source: 'GSTIN_DERIVED_PAN' };
  }
  return { panKey: cleanGstin || 'UNREGISTERED', gstinNormalized: cleanGstin, source: 'UNREGISTERED' };
}

export interface VendorPanEntitySummary {
  panKey: string;
  gstins: string[];
  companyCount: number;
  maxAllowedCompanies: number;
  isOverLimit: boolean;
  totalAllocatedStorageMb: number;
  totalUsedStorageMb: number;
  tenantIds: string[];
  companyNames: string[];
}

export const PLAN_DEFAULT_CLOUD_STORAGE_MB: Record<string, number> = {
  TRIAL: 25,
  STARTER: 100,
  GROWTH: 250,
  ENTERPRISE: 500
};

export const PLAN_DEFAULT_DAILY_CLOUD_OPS: Record<string, number> = {
  TRIAL: 2000,
  STARTER: 5000,
  GROWTH: 15000,
  ENTERPRISE: 40000
};

export function resolveEffectiveCloudStorageMb(tenant: TenantOrganisation): number {
  const base = Number(tenant.allocatedCloudStorageMb ?? PLAN_DEFAULT_CLOUD_STORAGE_MB[tenant.planId] ?? 100);
  const extraBlocks = (tenant.additionalFacilityAllocations ?? [])
    .filter((a) => a.facilityKey === 'CLOUD_STORAGE_100MB')
    .reduce((sum, a) => sum + a.quantity * 100, 0);
  const docPackBonus = (tenant.additionalFacilityAllocations ?? [])
    .filter((a) => a.facilityKey === 'B2B_DOCS_PACK')
    .reduce((sum, a) => sum + a.quantity * 50, 0);
  return base + extraBlocks + docPackBonus;
}

export function resolveEffectiveDailyCloudOps(tenant: TenantOrganisation): number {
  const base = Number(tenant.allocatedDailyCloudOps ?? PLAN_DEFAULT_DAILY_CLOUD_OPS[tenant.planId] ?? 5000);
  const extraOps = (tenant.additionalFacilityAllocations ?? [])
    .filter((a) => a.facilityKey === 'CLOUD_OPS_10K_PACK')
    .reduce((sum, a) => sum + a.quantity * 10_000, 0);
  return base + extraOps;
}

export function summarizeCompaniesByPanOrGstin(
  tenants: readonly TenantOrganisation[],
  defaultMaxPerPan: number = 1
): VendorPanEntitySummary[] {
  const groups = new Map<string, TenantOrganisation[]>();
  for (const t of tenants) {
    const { panKey } = extractPanOrGstinKey(t.gstin, t.panNumber);
    const list = groups.get(panKey) ?? [];
    list.push(t);
    groups.set(panKey, list);
  }
  const rows: VendorPanEntitySummary[] = [];
  for (const [panKey, list] of groups.entries()) {
    const gstins = Array.from(new Set(list.map((t) => (t.gstin || '').trim().toUpperCase()).filter(Boolean)));
    const extraSlots = list.reduce(
      (sum, t) =>
        sum +
        (t.additionalFacilityAllocations ?? [])
          .filter((a) => a.facilityKey === 'EXTRA_COMPANY_SLOT')
          .reduce((s, a) => s + a.quantity, 0),
      0
    );
    const configuredMax =
      Math.max(defaultMaxPerPan, ...list.map((t) => Number(t.maxCompaniesPerPanOrGstin ?? 0))) + extraSlots;
    const totalAllocatedStorageMb = list.reduce((sum, t) => sum + resolveEffectiveCloudStorageMb(t), 0);
    const totalUsedStorageMb = Math.round(list.reduce((sum, t) => sum + Number(t.usedCloudStorageMb ?? 0), 0) * 10) / 10;
    rows.push({
      panKey,
      gstins,
      companyCount: list.length,
      maxAllowedCompanies: configuredMax,
      isOverLimit: panKey !== 'UNREGISTERED' && list.length > configuredMax,
      totalAllocatedStorageMb,
      totalUsedStorageMb,
      tenantIds: list.map((t) => t.tenantId),
      companyNames: list.map((t) => t.companyName)
    });
  }
  return rows.sort((a, b) => b.companyCount - a.companyCount || a.panKey.localeCompare(b.panKey));
}

export function evaluateCompanyCreationForPanOrGstin(input: {
  existingTenants: readonly TenantOrganisation[];
  candidateGstin?: string;
  candidatePan?: string;
  defaultMaxPerPan?: number;
}): {
  allowed: boolean;
  panKey: string;
  currentCount: number;
  maxAllowed: number;
  reason: string;
} {
  const { panKey } = extractPanOrGstinKey(input.candidateGstin, input.candidatePan);
  if (panKey === 'UNREGISTERED') {
    return {
      allowed: true,
      panKey,
      currentCount: 0,
      maxAllowed: input.defaultMaxPerPan ?? 1,
      reason: 'No PAN/GSTIN provided yet; allowed under unregistered onboarding.'
    };
  }
  const summary = summarizeCompaniesByPanOrGstin(input.existingTenants, input.defaultMaxPerPan ?? 1).find(
    (s) => s.panKey === panKey
  );
  const currentCount = summary?.companyCount ?? 0;
  const maxAllowed = summary?.maxAllowedCompanies ?? (input.defaultMaxPerPan ?? 1);
  if (currentCount >= maxAllowed) {
    return {
      allowed: false,
      panKey,
      currentCount,
      maxAllowed,
      reason: `PAN/GSTIN ${panKey} already has ${currentCount} company workspace(s) (limit ${maxAllowed}). Allocate an Extra Company Slot in Vendor Console to add another company.`
    };
  }
  return {
    allowed: true,
    panKey,
    currentCount,
    maxAllowed,
    reason: `Allowed (${currentCount + 1}/${maxAllowed} companies under PAN ${panKey}).`
  };
}

export interface TenantCloudSpaceStatus {
  tenantId: string;
  companyName: string;
  panKey: string;
  usedStorageMb: number;
  allocatedStorageMb: number;
  storagePercent: number;
  allocatedDailyOps: number;
  status: 'HEALTHY' | 'WARNING' | 'EXCEEDED';
}

export function evaluateTenantCloudSpaceAndOps(tenant: TenantOrganisation): TenantCloudSpaceStatus {
  const { panKey } = extractPanOrGstinKey(tenant.gstin, tenant.panNumber);
  const allocatedStorageMb = resolveEffectiveCloudStorageMb(tenant);
  const usedStorageMb = Math.round(Number(tenant.usedCloudStorageMb ?? 0) * 10) / 10;
  const storagePercent =
    allocatedStorageMb > 0 ? Math.round((usedStorageMb / allocatedStorageMb) * 1000) / 10 : 0;
  const allocatedDailyOps = resolveEffectiveDailyCloudOps(tenant);
  const status: TenantCloudSpaceStatus['status'] =
    storagePercent >= 100 ? 'EXCEEDED' : storagePercent >= 80 ? 'WARNING' : 'HEALTHY';
  return {
    tenantId: tenant.tenantId,
    companyName: tenant.companyName,
    panKey,
    usedStorageMb,
    allocatedStorageMb,
    storagePercent,
    allocatedDailyOps,
    status
  };
}

export const VENDOR_FACILITY_ADDON_CATALOG: Record<
  VendorFacilityAllocationKey,
  { labelEn: string; labelHi: string; defaultMonthlyRateINR: number; unitDesc: string }
> = {
  EXTRA_COMPANY_SLOT: {
    labelEn: 'Extra Company Slot (Same PAN / GSTIN)',
    labelHi: 'अतिरिक्त कंपनी स्लॉट (समान PAN / GSTIN)',
    defaultMonthlyRateINR: 499,
    unitDesc: '+1 company'
  },
  CLOUD_STORAGE_100MB: {
    labelEn: 'Additional Cloud Space (+100 MB)',
    labelHi: 'अतिरिक्त क्लाउड स्पेस (+100 MB)',
    defaultMonthlyRateINR: 199,
    unitDesc: '+100 MB storage'
  },
  CLOUD_OPS_10K_PACK: {
    labelEn: 'Additional Cloud Operations (+10,000/day)',
    labelHi: 'अतिरिक्त क्लाउड ऑपरेशन्स (+10,000/दिन)',
    defaultMonthlyRateINR: 249,
    unitDesc: '+10K ops/day'
  },
  EXTRA_USERS_5: {
    labelEn: 'Additional Staff Seats (+5 Users)',
    labelHi: 'अतिरिक्त स्टाफ़ सीट्स (+5 यूज़र)',
    defaultMonthlyRateINR: 299,
    unitDesc: '+5 users'
  },
  EXTRA_OUTLET: {
    labelEn: 'Additional Retail Outlet / Branch',
    labelHi: 'अतिरिक्त दुकान / ब्रांच',
    defaultMonthlyRateINR: 399,
    unitDesc: '+1 outlet'
  },
  B2B_DOCS_PACK: {
    labelEn: 'B2B Marketplace Catalogue Media Pack (+50 MB)',
    labelHi: 'B2B मार्केटप्लेस कैटलॉग मीडिया पैक (+50 MB)',
    defaultMonthlyRateINR: 149,
    unitDesc: '+50 MB docs'
  }
};

export interface VendorHybridBillingBreakdown {
  tenantId: string;
  companyName: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  basePlanAmountINR: number;
  additionalFacilitiesAmountINR: number;
  taxableSubtotalINR: number;
  gstAmountINR: number;
  grandTotalINR: number;
  lines: Array<{ label: string; qty: number; unitRateINR: number; lineTotalINR: number }>;
}

export function buildVendorFacilityAllocation(input: {
  facilityKey: VendorFacilityAllocationKey;
  quantity: number;
  customUnitRateINR?: number;
  reason: string;
}): VendorFacilityAllocation {
  const meta = VENDOR_FACILITY_ADDON_CATALOG[input.facilityKey];
  const qty = Math.max(1, Math.round(input.quantity || 1));
  const rate =
    input.customUnitRateINR !== undefined && input.customUnitRateINR >= 0
      ? input.customUnitRateINR
      : meta.defaultMonthlyRateINR;
  return {
    id: `vfac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    facilityKey: input.facilityKey,
    label: meta.labelEn,
    quantity: qty,
    unitMonthlyRateINR: rate,
    addedAtIst: getIstDateTimeIso(),
    reason: input.reason.trim() || 'Vendor facility allocation'
  };
}

export function calculateVendorTenantBillingBreakdown(input: {
  tenant: TenantOrganisation;
  billingCycle: 'MONTHLY' | 'YEARLY';
  baseMonthlyPlanPriceINR: number;
  gstRatePercent?: number;
}): VendorHybridBillingBreakdown {
  const months = input.billingCycle === 'YEARLY' ? 12 : 1;
  const gstPct = input.gstRatePercent ?? 18;
  const baseUnit = Math.max(0, Number(input.baseMonthlyPlanPriceINR || 0));
  const basePlanAmountINR = Math.round(baseUnit * months * 100) / 100;

  const lines: VendorHybridBillingBreakdown['lines'] = [];
  if (basePlanAmountINR > 0) {
    lines.push({
      label: `${input.tenant.planId} Base Plan (${input.billingCycle})`,
      qty: months,
      unitRateINR: baseUnit,
      lineTotalINR: basePlanAmountINR
    });
  }

  let additionalFacilitiesAmountINR = 0;
  for (const alloc of input.tenant.additionalFacilityAllocations ?? []) {
    const lineTotal = Math.round(alloc.quantity * alloc.unitMonthlyRateINR * months * 100) / 100;
    additionalFacilitiesAmountINR = Math.round((additionalFacilitiesAmountINR + lineTotal) * 100) / 100;
    lines.push({
      label: `${alloc.label} (${alloc.quantity} × ${months}m)`,
      qty: alloc.quantity,
      unitRateINR: Math.round(alloc.unitMonthlyRateINR * months * 100) / 100,
      lineTotalINR: lineTotal
    });
  }

  const taxableSubtotalINR = Math.round((basePlanAmountINR + additionalFacilitiesAmountINR) * 100) / 100;
  const gstAmountINR = Math.round(taxableSubtotalINR * (gstPct / 100) * 100) / 100;
  const grandTotalINR = Math.round((taxableSubtotalINR + gstAmountINR) * 100) / 100;

  return {
    tenantId: input.tenant.tenantId,
    companyName: input.tenant.companyName,
    billingCycle: input.billingCycle,
    basePlanAmountINR,
    additionalFacilitiesAmountINR,
    taxableSubtotalINR,
    gstAmountINR,
    grandTotalINR,
    lines
  };
}
