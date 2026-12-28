import {
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation
} from '../types/domain';

export const SAAS_PLANS: Record<SubscriptionPlanId, SubscriptionPlan> = {
  TRIAL: {
    id: 'TRIAL',
    name: '14-Day Free Trial',
    monthlyPriceINR: 0,
    maxUsers: 5,
    maxConcurrentScreens: 2,
    maxWarehouses: 1,
    maxMonthlyInvoices: 150,
    maxSavedReports: 5,
    maxScheduledReports: 2,
    maxReportExportsPerMonth: 25,
    maxFieldStaffUsers: 3,
    yearlyPriceINR: 0,
    extraUserPriceINR: 0,
    extraScreenPriceINR: 0,
    durationDiscounts: { d90: 0, d180: 0, d365: 0 },
    features: ['GST_BILLING', 'FEFO_INVENTORY', 'SFA_MOBILE', 'DELIVERY_POD', 'B2B_ORDERS', 'REPORTS_HUB', 'REPORT_CHARTS', 'CUSTOM_REPORT_BUILDER', 'REPORT_SCHEDULING_SHARING', 'FIELD_FORCE', 'CLAIMS_MANAGEMENT', 'DEMO_STUDIO', 'VOICE_SEARCH']
  },
  STARTER: {
    id: 'STARTER',
    name: 'Starter Distributor',
    monthlyPriceINR: 1499,
    maxUsers: 10,
    maxConcurrentScreens: 3,
    maxWarehouses: 2,
    maxMonthlyInvoices: 1000,
    maxSavedReports: 15,
    maxScheduledReports: 5,
    maxReportExportsPerMonth: 100,
    maxFieldStaffUsers: 5,
    yearlyPriceINR: 14990,
    extraUserPriceINR: 149,
    extraScreenPriceINR: 299,
    durationDiscounts: { d90: 5, d180: 10, d365: 17 },
    features: [
      'GST_BILLING', 'FEFO_INVENTORY', 'SFA_MOBILE', 'DELIVERY_POD',
      'TALLY_XML_EXPORT', 'GSTR1_FILING', 'B2B_ORDERS', 'CASHBOOK_PNL', 'BULK_CSV_IMPORT', 'REPORTS_HUB', 'REPORT_CHARTS', 'CUSTOM_REPORT_BUILDER', 'REPORT_SCHEDULING_SHARING', 'FIELD_FORCE', 'CLAIMS_MANAGEMENT', 'DEMO_STUDIO', 'VOICE_SEARCH'
    ]
  },
  GROWTH: {
    id: 'GROWTH',
    name: 'Growth Multi-Branch',
    monthlyPriceINR: 3499,
    maxUsers: 35,
    maxConcurrentScreens: 10,
    maxWarehouses: 5,
    maxMonthlyInvoices: 5000,
    maxSavedReports: 50,
    maxScheduledReports: 15,
    maxReportExportsPerMonth: 500,
    maxFieldStaffUsers: 20,
    yearlyPriceINR: 34990,
    extraUserPriceINR: 129,
    extraScreenPriceINR: 249,
    durationDiscounts: { d90: 5, d180: 12, d365: 20 },
    features: [
      'GST_BILLING', 'FEFO_INVENTORY', 'SFA_MOBILE', 'DELIVERY_POD',
      'PRINCIPAL_PORTAL', 'TALLY_XML_EXPORT', 'GSTR1_FILING', 'B2B_ORDERS',
      'CASHBOOK_PNL', 'STOCK_AUDIT', 'BULK_CSV_IMPORT', 'REPORTS_HUB', 'REPORT_CHARTS', 'CUSTOM_REPORT_BUILDER', 'REPORT_SCHEDULING_SHARING', 'FIELD_FORCE', 'CLAIMS_MANAGEMENT', 'DEMO_STUDIO', 'VOICE_SEARCH'
    ]
  },
  ENTERPRISE: {
    id: 'ENTERPRISE',
    name: 'Enterprise & Principal Network',
    monthlyPriceINR: 7999,
    maxUsers: 200,
    maxConcurrentScreens: 50,
    maxWarehouses: 25,
    maxMonthlyInvoices: 50000,
    maxSavedReports: 500,
    maxScheduledReports: 100,
    maxReportExportsPerMonth: -1,
    maxFieldStaffUsers: -1,
    yearlyPriceINR: 79990,
    extraUserPriceINR: 99,
    extraScreenPriceINR: 199,
    durationDiscounts: { d90: 8, d180: 15, d365: 22 },
    features: [
      'GST_BILLING', 'FEFO_INVENTORY', 'SFA_MOBILE', 'DELIVERY_POD',
      'PRINCIPAL_PORTAL', 'TALLY_XML_EXPORT', 'SAP_ADAPTER', 'GSTR1_FILING',
      'B2B_ORDERS', 'CASHBOOK_PNL', 'STOCK_AUDIT', 'BULK_CSV_IMPORT', 'REPORTS_HUB', 'REPORT_CHARTS', 'CUSTOM_REPORT_BUILDER', 'REPORT_SCHEDULING_SHARING', 'FIELD_FORCE', 'CLAIMS_MANAGEMENT', 'DEMO_STUDIO', 'VOICE_SEARCH'
    ]
  }
};

export function hasPlanFeature(planId: SubscriptionPlanId, feature: SaasFeatureFlag): boolean {
  return SAAS_PLANS[planId]?.features.includes(feature) ?? false;
}

export interface QuotaCheckResult {
  withinLimits: boolean;
  warnings: string[];
}

export function checkTenantQuotas(
  org: TenantOrganisation,
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS
): QuotaCheckResult {
  const plan = plansCatalog[org.planId] ?? SAAS_PLANS[org.planId];
  const maxUsers = org.customMaxUsers ?? plan.maxUsers;
  const maxScreens = org.customMaxConcurrentScreens ?? plan.maxConcurrentScreens;
  const maxWarehouses = org.customMaxWarehouses ?? plan.maxWarehouses;
  const maxInvoices = org.customMaxMonthlyInvoices ?? plan.maxMonthlyInvoices;
  const warnings: string[] = [];

  if (org.status === 'SUSPENDED') {
    warnings.push('Organisation subscription is SUSPENDED.');
  }
  if (org.activeUsersCount > maxUsers) {
    warnings.push(`User limit exceeded (${org.activeUsersCount}/${maxUsers}).`);
  }
  if ((org.activeScreensCount ?? 0) > maxScreens) {
    warnings.push(`Simultaneous screen limit exceeded (${org.activeScreensCount}/${maxScreens}).`);
  }
  if (org.warehousesCount > maxWarehouses) {
    warnings.push(`Warehouse limit exceeded (${org.warehousesCount}/${maxWarehouses}).`);
  }
  if (org.monthlyInvoicesCount > maxInvoices) {
    warnings.push(`Monthly invoice quota exceeded (${org.monthlyInvoicesCount}/${maxInvoices}).`);
  }

  return { withinLimits: warnings.length === 0, warnings };
}

export function buildTenantBackupPayload(
  tenantId: string,
  collections: Record<string, unknown[]>
): string {
  const payload = {
    schemaVersion: '6.0.0',
    exportedAt: new Date().toISOString(),
    tenantId,
    recordCounts: Object.fromEntries(
      Object.entries(collections).map(([k, v]) => [k, v.length])
    ),
    data: collections
  };
  return JSON.stringify(payload, null, 2);
}
