import {
  AddonPackDefinition,
  AppLanguage,
  CustomPlanRecord,
  PlatformCommercialConfig,
  ReleaseChannel,
  SaasFeatureFlag,
  TenantOrganisation,
  VendorChangeLog,
  VendorChangeTargetType,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import { SAAS_PLANS } from './saasEngine';
import { buildCsvReport } from './principalBiEngine';
import { generateDocumentId } from './idGenerator';
import { APP_VERSION_INFO, isVersionNewer } from './appVersion';
import { hasEffectiveFeature } from './ownerConsoleEngine';
import { DISTRIBUTION_MODULE_IDS, RETAIL_MODULE_IDS } from './productCatalogue';

export function vText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

export function formatQuotaLimit(limit: number, lang: AppLanguage): string {
  if (limit < 0) return vText(lang, 'Unlimited', 'असीमित (Unlimited)');
  if (limit === 0) return vText(lang, '0 (Off)', '0 (बंद)');
  return String(limit);
}

export function buildDefaultPlanCatalog(): CustomPlanRecord[] {
  const now = '2026-12-01T00:00:00.000Z';
  const dfPlans: CustomPlanRecord[] = (['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'] as const).map((id) => {
    const p = SAAS_PLANS[id];
    return {
      planId: id,
      basePlanId: id,
      name: p.name,
      monthlyPriceINR: p.monthlyPriceINR,
      yearlyPriceINR: p.yearlyPriceINR ?? Math.round(p.monthlyPriceINR * 10),
      durationDiscounts: p.durationDiscounts ?? { d90: 5, d180: 10, d365: 17 },
      maxUsers: p.maxUsers,
      maxConcurrentScreens: p.maxConcurrentScreens,
      maxWarehouses: p.maxWarehouses,
      maxMonthlyInvoices: p.maxMonthlyInvoices,
      maxSavedReports: p.maxSavedReports ?? 25,
      maxScheduledReports: p.maxScheduledReports ?? 10,
      maxReportExportsPerMonth: p.maxReportExportsPerMonth ?? 250,
      maxFieldStaffUsers: p.maxFieldStaffUsers ?? 10,
      extraUserPriceINR: p.extraUserPriceINR ?? 99,
      extraScreenPriceINR: p.extraScreenPriceINR ?? 199,
      includedProducts: ['DISTRIBUTIONFLOW'],
      suiteQuotas: {
        maxOutlets: 0,
        maxTills: 0,
        maxRetailUsers: 0,
        maxDeliveryBoys: 0,
        maxRetailBillsPerMonth: 0,
        maxScannedPurchaseBillsPerMonth: id === 'TRIAL' ? 25 : id === 'STARTER' ? 100 : id === 'GROWTH' ? 500 : -1,
        maxBankStatementImportsPerMonth: id === 'TRIAL' ? 2 : id === 'STARTER' ? 10 : id === 'GROWTH' ? 30 : -1,
        maxSavedOffers: 0,
        maxLoyaltyCustomers: 0
      },
      features: ['PRODUCT_DISTRIBUTIONFLOW', ...p.features],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    };
  });

  const suiteSeedPlans: CustomPlanRecord[] = [
    {
      planId: 'RF_MICRO',
      basePlanId: 'STARTER',
      name: 'RetailFlow Micro',
      monthlyPriceINR: 499,
      yearlyPriceINR: 4990,
      durationDiscounts: { d90: 5, d180: 10, d365: 17 },
      maxUsers: 2,
      maxConcurrentScreens: 1,
      maxWarehouses: 1,
      maxMonthlyInvoices: 600,
      maxSavedReports: 5,
      maxScheduledReports: 0,
      maxReportExportsPerMonth: 25,
      maxFieldStaffUsers: 0,
      extraUserPriceINR: 99,
      extraScreenPriceINR: 149,
      includedProducts: ['RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: 1,
        maxTills: 1,
        maxRetailUsers: 2,
        maxDeliveryBoys: 0,
        maxRetailBillsPerMonth: 600,
        maxScannedPurchaseBillsPerMonth: 30,
        maxBankStatementImportsPerMonth: 2,
        maxSavedOffers: 5,
        maxLoyaltyCustomers: 200
      },
      features: [
        'PRODUCT_RETAILFLOW',
        'RETAIL_CORE_BILLING',
        'RETAIL_PAYMENTS_KHATA',
        'RETAIL_PURCHASES',
        'RETAIL_DAY_CLOSE',
        'RETAIL_REPORTS'
      ],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    },
    {
      planId: 'RF_SMALL',
      basePlanId: 'STARTER',
      name: 'RetailFlow Small',
      monthlyPriceINR: 999,
      yearlyPriceINR: 9990,
      durationDiscounts: { d90: 5, d180: 10, d365: 17 },
      maxUsers: 5,
      maxConcurrentScreens: 2,
      maxWarehouses: 1,
      maxMonthlyInvoices: 2000,
      maxSavedReports: 15,
      maxScheduledReports: 3,
      maxReportExportsPerMonth: 100,
      maxFieldStaffUsers: 0,
      extraUserPriceINR: 99,
      extraScreenPriceINR: 199,
      includedProducts: ['RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: 1,
        maxTills: 2,
        maxRetailUsers: 5,
        maxDeliveryBoys: 2,
        maxRetailBillsPerMonth: 2000,
        maxScannedPurchaseBillsPerMonth: 100,
        maxBankStatementImportsPerMonth: 10,
        maxSavedOffers: 20,
        maxLoyaltyCustomers: 1000
      },
      features: [
        'PRODUCT_RETAILFLOW',
        'RETAIL_CORE_BILLING',
        'RETAIL_OFFERS_LOYALTY',
        'RETAIL_PAYMENTS_KHATA',
        'RETAIL_ORDER_DESK',
        'RETAIL_HOME_DELIVERY',
        'RETAIL_PURCHASES',
        'RETAIL_PURCHASE_SCAN',
        'RETAIL_STOCK_CONTROL',
        'RETAIL_DAY_CLOSE',
        'RETAIL_REPORTS'
      ],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    },
    {
      planId: 'RF_STANDARD',
      basePlanId: 'GROWTH',
      name: 'RetailFlow Standard',
      monthlyPriceINR: 1999,
      yearlyPriceINR: 19990,
      durationDiscounts: { d90: 5, d180: 12, d365: 20 },
      maxUsers: 12,
      maxConcurrentScreens: 4,
      maxWarehouses: 2,
      maxMonthlyInvoices: 6000,
      maxSavedReports: 40,
      maxScheduledReports: 10,
      maxReportExportsPerMonth: 300,
      maxFieldStaffUsers: 0,
      extraUserPriceINR: 99,
      extraScreenPriceINR: 199,
      includedProducts: ['RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: 2,
        maxTills: 4,
        maxRetailUsers: 12,
        maxDeliveryBoys: 5,
        maxRetailBillsPerMonth: 6000,
        maxScannedPurchaseBillsPerMonth: 300,
        maxBankStatementImportsPerMonth: 25,
        maxSavedOffers: 50,
        maxLoyaltyCustomers: 5000
      },
      features: [
        'PRODUCT_RETAILFLOW',
        ...RETAIL_MODULE_IDS.filter((id) => id !== 'RETAIL_MULTI_OUTLET')
      ],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    },
    {
      planId: 'RF_CHAIN',
      basePlanId: 'ENTERPRISE',
      name: 'RetailFlow Chain',
      monthlyPriceINR: 4999,
      yearlyPriceINR: 49990,
      durationDiscounts: { d90: 8, d180: 15, d365: 22 },
      maxUsers: 50,
      maxConcurrentScreens: 20,
      maxWarehouses: 10,
      maxMonthlyInvoices: -1,
      maxSavedReports: -1,
      maxScheduledReports: 50,
      maxReportExportsPerMonth: -1,
      maxFieldStaffUsers: 0,
      extraUserPriceINR: 79,
      extraScreenPriceINR: 149,
      includedProducts: ['RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: 10,
        maxTills: 25,
        maxRetailUsers: 50,
        maxDeliveryBoys: 20,
        maxRetailBillsPerMonth: -1,
        maxScannedPurchaseBillsPerMonth: -1,
        maxBankStatementImportsPerMonth: -1,
        maxSavedOffers: -1,
        maxLoyaltyCustomers: -1
      },
      features: ['PRODUCT_RETAILFLOW', ...RETAIL_MODULE_IDS],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    },
    {
      planId: 'SUITE_GROWTH_BUNDLE',
      basePlanId: 'GROWTH',
      name: 'DistributionFlow + RetailFlow Growth Bundle',
      monthlyPriceINR: 4499,
      yearlyPriceINR: 44990,
      durationDiscounts: { d90: 6, d180: 12, d365: 20 },
      maxUsers: 40,
      maxConcurrentScreens: 12,
      maxWarehouses: 5,
      maxMonthlyInvoices: 10000,
      maxSavedReports: 60,
      maxScheduledReports: 20,
      maxReportExportsPerMonth: 600,
      maxFieldStaffUsers: 20,
      extraUserPriceINR: 119,
      extraScreenPriceINR: 229,
      includedProducts: ['DISTRIBUTIONFLOW', 'RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: 3,
        maxTills: 6,
        maxRetailUsers: 15,
        maxDeliveryBoys: 6,
        maxRetailBillsPerMonth: 6000,
        maxScannedPurchaseBillsPerMonth: 400,
        maxBankStatementImportsPerMonth: 30,
        maxSavedOffers: 50,
        maxLoyaltyCustomers: 5000
      },
      features: [
        'PRODUCT_DISTRIBUTIONFLOW',
        'PRODUCT_RETAILFLOW',
        ...SAAS_PLANS.GROWTH.features,
        ...RETAIL_MODULE_IDS
      ],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    },
    {
      planId: 'SUITE_ENTERPRISE_BUNDLE',
      basePlanId: 'ENTERPRISE',
      name: 'DistributionFlow + RetailFlow Enterprise Bundle',
      monthlyPriceINR: 9999,
      yearlyPriceINR: 99990,
      durationDiscounts: { d90: 8, d180: 15, d365: 22 },
      maxUsers: 250,
      maxConcurrentScreens: 60,
      maxWarehouses: 25,
      maxMonthlyInvoices: -1,
      maxSavedReports: -1,
      maxScheduledReports: 100,
      maxReportExportsPerMonth: -1,
      maxFieldStaffUsers: -1,
      extraUserPriceINR: 89,
      extraScreenPriceINR: 179,
      includedProducts: ['DISTRIBUTIONFLOW', 'RETAILFLOW'],
      suiteQuotas: {
        maxOutlets: -1,
        maxTills: -1,
        maxRetailUsers: -1,
        maxDeliveryBoys: -1,
        maxRetailBillsPerMonth: -1,
        maxScannedPurchaseBillsPerMonth: -1,
        maxBankStatementImportsPerMonth: -1,
        maxSavedOffers: -1,
        maxLoyaltyCustomers: -1
      },
      features: [
        'PRODUCT_DISTRIBUTIONFLOW',
        'PRODUCT_RETAILFLOW',
        ...DISTRIBUTION_MODULE_IDS,
        ...RETAIL_MODULE_IDS
      ],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      planVersion: 1,
      updatedAt: now,
      updatedBy: 'System Default'
    }
  ];

  return [...dfPlans, ...suiteSeedPlans];
}

export const DEFAULT_ADDON_PACKS: AddonPackDefinition[] = [
  {
    id: 'addon-adv-reports',
    name: 'Advanced Reports & Builder Pack',
    description: 'Unlocks Reports Hub, Custom Report Builder, Scheduled Reminders & 500 monthly exports.',
    category: 'REPORTS',
    priceMonthlyINR: 499,
    priceYearlyINR: 4990,
    active: true,
    grantedFeatures: ['REPORTS_HUB', 'REPORT_CHARTS', 'CUSTOM_REPORT_BUILDER', 'REPORT_SCHEDULING_SHARING'],
    quotaBoost: { savedReports: 50, scheduledReports: 15, reportExportsPerMonth: 500 }
  },
  {
    id: 'addon-extra-users-5',
    name: 'Extra 5 Users Pack',
    description: 'Adds 5 extra staff logins + 5 Field Force (FOS) seats to any active plan.',
    category: 'USERS',
    priceMonthlyINR: 599,
    priceYearlyINR: 5990,
    active: true,
    quotaBoost: { users: 5, fieldStaffUsers: 5 }
  },
  {
    id: 'addon-extra-warehouse',
    name: 'Extra Warehouse / Depot Pack',
    description: 'Adds 1 extra branch/godown warehouse with full FEFO stock transfer support.',
    category: 'WAREHOUSES',
    priceMonthlyINR: 799,
    priceYearlyINR: 7990,
    active: true,
    quotaBoost: { warehouses: 1 }
  },
  {
    id: 'addon-extra-outlets',
    name: 'Extra Retail Outlets Pack (+2 Shops)',
    description: 'Adds 2 additional RetailFlow shop outlets with inter-outlet stock visibility.',
    category: 'OUTLETS',
    priceMonthlyINR: 699,
    priceYearlyINR: 6990,
    active: true,
    grantedFeatures: ['RETAIL_MULTI_OUTLET'],
    quotaBoost: { outlets: 2 }
  },
  {
    id: 'addon-extra-tills',
    name: 'Extra Billing Tills Pack (+3 Tills)',
    description: 'Adds 3 extra counter POS tills & 3 cashier seats for rush-hour retail billing.',
    category: 'TILLS',
    priceMonthlyINR: 499,
    priceYearlyINR: 4990,
    active: true,
    grantedFeatures: ['RETAIL_MULTI_OUTLET'],
    quotaBoost: { tills: 3, retailUsers: 3 }
  },
  {
    id: 'addon-scan-pack',
    name: 'Purchase Bill Scan Pack (+500 Scans/mo)',
    description: 'Adds 500 monthly e-Invoice QR / barcode purchase bill scans.',
    category: 'SCANS',
    priceMonthlyINR: 399,
    priceYearlyINR: 3990,
    active: true,
    grantedFeatures: ['RETAIL_PURCHASE_SCAN'],
    quotaBoost: { scannedPurchaseBillsPerMonth: 500 }
  }
];

export function resolvePlanCatalog(cfg?: PlatformCommercialConfig | null): CustomPlanRecord[] {
  if (cfg?.planCatalog && cfg.planCatalog.length > 0) return cfg.planCatalog;
  return buildDefaultPlanCatalog();
}

export function resolveAddonPacks(cfg?: PlatformCommercialConfig | null): AddonPackDefinition[] {
  if (cfg?.addonPacks && cfg.addonPacks.length > 0) return cfg.addonPacks;
  return DEFAULT_ADDON_PACKS;
}

export function cloneCustomPlan(
  source: CustomPlanRecord,
  newPlanId: string,
  newName: string,
  actorName: string
): CustomPlanRecord {
  const cleanId = newPlanId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
  return {
    ...source,
    planId: cleanId || `PLAN_${Date.now()}`,
    name: newName.trim() || `${source.name} (Copy)`,
    features: [...source.features],
    durationDiscounts: { ...source.durationDiscounts },
    status: 'ACTIVE',
    planVersion: 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName
  };
}

export function bumpPlanVersionOnEdit(
  prev: CustomPlanRecord,
  patch: Partial<CustomPlanRecord>,
  actorName: string
): CustomPlanRecord {
  const priceOrQuotaChanged =
    (patch.monthlyPriceINR !== undefined && patch.monthlyPriceINR !== prev.monthlyPriceINR) ||
    (patch.yearlyPriceINR !== undefined && patch.yearlyPriceINR !== prev.yearlyPriceINR) ||
    (patch.maxUsers !== undefined && patch.maxUsers !== prev.maxUsers) ||
    (patch.maxWarehouses !== undefined && patch.maxWarehouses !== prev.maxWarehouses);

  return {
    ...prev,
    ...patch,
    planVersion: priceOrQuotaChanged ? prev.planVersion + 1 : prev.planVersion,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName
  };
}

export function resolveCustomerEffectivePrice(
  org: TenantOrganisation,
  catalog: CustomPlanRecord[]
): { monthlyINR: number; yearlyINR: number; versionLabel: string; isGrandfathered: boolean } {
  const matched =
    catalog.find((p) => p.planId === org.customPlanId) ||
    catalog.find((p) => p.planId === org.planId) ||
    catalog[0];
  const currentMonthly = matched?.monthlyPriceINR ?? 0;
  const currentYearly = matched?.yearlyPriceINR ?? 0;
  const currentVer = matched?.planVersion ?? 1;

  const isGrandfathered =
    (typeof org.lockedMonthlyPriceINR === 'number' && org.lockedMonthlyPriceINR !== currentMonthly) ||
    (typeof org.lockedPlanVersion === 'number' && org.lockedPlanVersion < currentVer);

  return {
    monthlyINR: typeof org.lockedMonthlyPriceINR === 'number' ? org.lockedMonthlyPriceINR : currentMonthly,
    yearlyINR: typeof org.lockedYearlyPriceINR === 'number' ? org.lockedYearlyPriceINR : currentYearly,
    versionLabel: `v${org.lockedPlanVersion ?? currentVer}`,
    isGrandfathered
  };
}

export interface BulkChangeRequest {
  tenantIds: string[];
  moduleFlag?: SaasFeatureFlag;
  moduleEnabled?: boolean;
  expiryDate?: string;
  releaseChannel?: ReleaseChannel;
  reason: string;
}

export interface BulkChangePreviewRow {
  tenantId: string;
  companyName: string;
  changeSummary: string;
  oldValue: string;
  newValue: string;
}

export function previewBulkTenantChanges(
  organisations: TenantOrganisation[],
  req: BulkChangeRequest
): BulkChangePreviewRow[] {
  const selectedSet = new Set(req.tenantIds);
  const rows: BulkChangePreviewRow[] = [];

  for (const org of organisations) {
    if (!selectedSet.has(org.tenantId)) continue;
    if (req.moduleFlag && typeof req.moduleEnabled === 'boolean') {
      const before = hasEffectiveFeature(org, req.moduleFlag);
      const after = req.moduleEnabled;
      rows.push({
        tenantId: org.tenantId,
        companyName: org.companyName,
        changeSummary: `${req.moduleFlag}${req.expiryDate ? ` (until ${req.expiryDate})` : ''}`,
        oldValue: before ? 'ON' : 'OFF',
        newValue: after ? 'ON' : 'OFF'
      });
    }
    if (req.releaseChannel) {
      rows.push({
        tenantId: org.tenantId,
        companyName: org.companyName,
        changeSummary: 'Release Channel',
        oldValue: org.releaseChannel ?? 'STABLE',
        newValue: req.releaseChannel
      });
    }
  }
  return rows;
}

export function applyTenantModuleOverride(
  org: TenantOrganisation,
  flag: SaasFeatureFlag,
  enabled: boolean,
  reason: string,
  expiryDate?: string
): TenantOrganisation {
  const nextOverrides: Partial<Record<SaasFeatureFlag, boolean>> = {
    ...(org.featureOverrides ?? {}),
    [flag]: enabled
  };
  const nextExpiries: Partial<Record<SaasFeatureFlag, string>> = {
    ...(org.featureOverrideExpiries ?? {})
  };
  if (expiryDate && expiryDate.trim()) {
    nextExpiries[flag] = expiryDate.trim().slice(0, 10);
  } else {
    delete nextExpiries[flag];
  }
  const nextReasons: Partial<Record<SaasFeatureFlag, string>> = {
    ...(org.featureOverrideReasons ?? {}),
    [flag]: reason.trim()
  };

  return {
    ...org,
    featureOverrides: nextOverrides,
    featureOverrideExpiries: nextExpiries,
    featureOverrideReasons: nextReasons,
    lastOverrideReason: reason.trim()
  };
}

export function createVendorChangeLog(input: {
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  targetType: VendorChangeTargetType;
  targetId: string;
  targetName: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  expiryDate?: string;
}): VendorChangeLog {
  return {
    id: generateDocumentId('vchg'),
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    timestamp: new Date().toISOString(),
    targetType: input.targetType,
    targetId: input.targetId,
    targetName: input.targetName,
    field: input.field,
    oldValue: input.oldValue,
    newValue: input.newValue,
    reason: input.reason.trim(),
    ...(input.expiryDate ? { expiryDate: input.expiryDate } : {})
  };
}

export function buildVendorChangeHistoryCsv(logs: VendorChangeLog[]): string {
  return buildCsvReport(
    ['Timestamp', 'Who', 'Role', 'Category', 'Target', 'Field', 'Old Value', 'New Value', 'Expiry', 'Reason'],
    logs.map((l) => [
      l.timestamp,
      l.actorName,
      l.actorRole,
      l.targetType,
      l.targetName,
      l.field,
      l.oldValue,
      l.newValue,
      l.expiryDate ?? '-',
      l.reason
    ])
  );
}

export function extractModuleEnableRequests(tickets: VendorSupportTicket[]): VendorSupportTicket[] {
  return tickets.filter(
    (t) =>
      t.requestType === 'MODULE_ENABLE_REQUEST' ||
      Boolean(t.requestedFeature) ||
      t.subject.toLowerCase().startsWith('enable locked module:')
  );
}

export function isTenantAppOutdated(
  org: TenantOrganisation,
  latestVersion: string = APP_VERSION_INFO.version
): boolean {
  if (!org.appVersion) return true;
  return isVersionNewer(latestVersion, org.appVersion);
}

export const DEMO_VENDOR_CHANGE_LOGS: VendorChangeLog[] = [
  {
    id: 'vchg-demo-01',
    actorUid: 'vendor-super-demo',
    actorName: 'Founder (Vendor Super-Admin)',
    actorRole: 'vendor_super_admin',
    timestamp: '2026-12-18T10:15:00.000Z',
    targetType: 'TENANT_MODULE',
    targetId: 'tenant-sharma-blr',
    targetName: 'Sharma FMCG Distributors (Bengaluru)',
    field: 'CUSTOM_REPORT_BUILDER',
    oldValue: 'OFF',
    newValue: 'ON',
    expiryDate: '2027-01-15',
    reason: '30-day complimentary trial requested by owner on WhatsApp'
  },
  {
    id: 'vchg-demo-02',
    actorUid: 'vendor-commercial-demo',
    actorName: 'Priya Commercial Head',
    actorRole: 'vendor_commercial',
    timestamp: '2026-12-17T14:40:00.000Z',
    targetType: 'PLAN',
    targetId: 'GROWTH',
    targetName: 'Growth Multi-Branch',
    field: 'planVersion',
    oldValue: 'v1 (₹3,499/mo)',
    newValue: 'v2 (₹3,499/mo + Report Exports)',
    reason: 'Added monthly report export quota to v2 catalog; existing tenants grandfathered'
  }
];
