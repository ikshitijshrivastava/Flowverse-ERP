import type {
  AppLanguage,
  CustomerType,
  ProductMasterSwitch,
  ReleaseChannel,
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  SuiteModuleId,
  SuiteProductId,
  TenantEntitlementQuotas,
  TenantEntitlements,
  TenantOrganisation
} from '../types/domain';
import { SAAS_PLANS } from './saasEngine';
import { addDaysIst, diffDaysIst, getIstDateIso, getIstDateTimeIso, parseIstDateEndMs } from './istDate';
import {
  ALL_SUITE_MODULE_IDS,
  DISTRIBUTION_MODULE_IDS,
  getDependentModules,
  getMasterSwitchForProduct,
  getProductForModule,
  getSuiteSwitchLabel,
  getTransitivePrerequisites,
  isProductMasterSwitch,
  MODULE_CATALOG_BY_ID,
  PRODUCT_CATALOG_BY_ID,
  RETAIL_MODULE_IDS
} from './productCatalogue';

export function buildEmptyModulesMap(defaultVal: boolean = false): Record<SuiteModuleId, boolean> {
  const out = {} as Record<SuiteModuleId, boolean>;
  for (const id of ALL_SUITE_MODULE_IDS) {
    out[id] = defaultVal;
  }
  return out;
}

export function normalizeEntitlementsInvariants(ent: TenantEntitlements): TenantEntitlements {
  const products: Record<ProductMasterSwitch, boolean> = {
    PRODUCT_DISTRIBUTIONFLOW: Boolean(ent.products?.PRODUCT_DISTRIBUTIONFLOW),
    PRODUCT_RETAILFLOW: Boolean(ent.products?.PRODUCT_RETAILFLOW)
  };
  const modules = buildEmptyModulesMap(false);

  for (const modId of ALL_SUITE_MODULE_IDS) {
    const prodSwitch = getMasterSwitchForProduct(getProductForModule(modId));
    modules[modId] = products[prodSwitch] && Boolean(ent.modules?.[modId]);
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const modId of ALL_SUITE_MODULE_IDS) {
      if (!modules[modId]) continue;
      const prereqs = MODULE_CATALOG_BY_ID[modId].prerequisites;
      if (prereqs.some((p) => !modules[p])) {
        modules[modId] = false;
        changed = true;
      }
    }
  }

  return {
    ...ent,
    schemaVersion: 1,
    products,
    modules
  };
}

export function resolveQuotasFromTenant(
  org: TenantOrganisation,
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS
): TenantEntitlementQuotas {
  const plan = plansCatalog[org.planId] ?? SAAS_PLANS[org.planId] ?? SAAS_PLANS.TRIAL;
  return {
    maxUsers: org.customMaxUsers ?? plan.maxUsers,
    maxConcurrentScreens: org.customMaxConcurrentScreens ?? plan.maxConcurrentScreens,
    maxWarehouses: org.customMaxWarehouses ?? plan.maxWarehouses,
    maxMonthlyInvoices: org.customMaxMonthlyInvoices ?? plan.maxMonthlyInvoices,
    maxSavedReports: org.customMaxSavedReports ?? plan.maxSavedReports ?? 15,
    maxScheduledReports: org.customMaxScheduledReports ?? plan.maxScheduledReports ?? 5,
    maxReportExportsPerMonth: org.customMaxReportExportsPerMonth ?? plan.maxReportExportsPerMonth ?? 100,
    maxFieldStaffUsers: org.customMaxFieldStaffUsers ?? plan.maxFieldStaffUsers ?? 5
  };
}

export function defaultProductsForCustomerType(customerType?: CustomerType): Record<ProductMasterSwitch, boolean> {
  if (customerType === 'RETAILER') {
    return { PRODUCT_DISTRIBUTIONFLOW: false, PRODUCT_RETAILFLOW: true };
  }
  if (customerType === 'BOTH') {
    return { PRODUCT_DISTRIBUTIONFLOW: true, PRODUCT_RETAILFLOW: true };
  }
  return { PRODUCT_DISTRIBUTIONFLOW: true, PRODUCT_RETAILFLOW: false };
}

export function computeEntitlementsFromLegacyTenant(
  org: TenantOrganisation,
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS,
  asOfDate: string = getIstDateIso()
): TenantEntitlements {
  const plan = plansCatalog[org.planId] ?? SAAS_PLANS[org.planId] ?? SAAS_PLANS.TRIAL;
  const planSet = new Set<SaasFeatureFlag>(plan.features);
  const overrides = org.featureOverrides ?? {};
  const overrideExpiries = org.featureOverrideExpiries ?? {};

  const isOverrideActive = (flag: SaasFeatureFlag): boolean | undefined => {
    if (typeof overrides[flag] !== 'boolean') return undefined;
    const exp = overrideExpiries[flag];
    if (exp && exp < asOfDate) return undefined;
    return overrides[flag];
  };

  const baseProducts = defaultProductsForCustomerType(org.customerType);
  const distOverride = isOverrideActive('PRODUCT_DISTRIBUTIONFLOW');
  const retailOverride = isOverrideActive('PRODUCT_RETAILFLOW');
  const products: Record<ProductMasterSwitch, boolean> = {
    PRODUCT_DISTRIBUTIONFLOW: distOverride !== undefined ? distOverride : baseProducts.PRODUCT_DISTRIBUTIONFLOW,
    PRODUCT_RETAILFLOW: retailOverride !== undefined ? retailOverride : baseProducts.PRODUCT_RETAILFLOW
  };

  const modules = buildEmptyModulesMap(false);

  for (const modId of DISTRIBUTION_MODULE_IDS) {
    const ov = isOverrideActive(modId);
    modules[modId] = ov !== undefined ? ov : planSet.has(modId);
  }

  for (const modId of RETAIL_MODULE_IDS) {
    const ov = isOverrideActive(modId);
    if (ov !== undefined) {
      modules[modId] = ov;
    } else if (planSet.has(modId)) {
      modules[modId] = true;
    } else if (products.PRODUCT_RETAILFLOW) {
      modules[modId] = org.planId === 'ENTERPRISE' ? true : modId !== 'RETAIL_MULTI_OUTLET';
    } else {
      modules[modId] = false;
    }
  }

  const startDate = org.createdAt || asOfDate;
  const expiryDate =
    (org.planId === 'TRIAL' ? org.trialEndsAt ?? org.licenseExpiresAt : org.licenseExpiresAt ?? org.trialEndsAt) ||
    addDaysIst(asOfDate, 14);
  const expiryAtMs = org.accessExpiresAtMs ?? parseIstDateEndMs(expiryDate);
  const releaseChannel: ReleaseChannel = org.releaseChannel ?? 'STABLE';

  return normalizeEntitlementsInvariants({
    schemaVersion: 1,
    products,
    modules,
    quotas: resolveQuotasFromTenant(org, plansCatalog),
    startDate,
    expiryDate,
    expiryAtMs,
    releaseChannel,
    resolvedAt: getIstDateTimeIso(),
    resolvedFromPlanId: org.planId
  });
}

export function resolveTenantEntitlements(
  org: TenantOrganisation | null | undefined,
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS,
  asOfDate: string = getIstDateIso()
): TenantEntitlements | null {
  if (!org) return null;
  if (org.entitlements && org.entitlements.schemaVersion === 1) {
    return normalizeEntitlementsInvariants(org.entitlements);
  }
  return computeEntitlementsFromLegacyTenant(org, plansCatalog, asOfDate);
}

export function isProductEntitled(
  org: TenantOrganisation | null | undefined,
  productId: SuiteProductId,
  asOfDate: string = getIstDateIso()
): boolean {
  if (!org) return productId === 'DISTRIBUTIONFLOW';
  const ent = resolveTenantEntitlements(org, SAAS_PLANS, asOfDate);
  if (!ent) return productId === 'DISTRIBUTIONFLOW';
  return Boolean(ent.products[getMasterSwitchForProduct(productId)]);
}

export function isFlagEntitled(
  org: TenantOrganisation | null | undefined,
  flag: SaasFeatureFlag,
  asOfDate: string = getIstDateIso()
): boolean {
  if (!org) {
    if (flag === 'PRODUCT_RETAILFLOW') return false;
    if (flag === 'PRODUCT_DISTRIBUTIONFLOW') return true;
    return getProductForModule(flag) === 'DISTRIBUTIONFLOW';
  }
  const ent = resolveTenantEntitlements(org, SAAS_PLANS, asOfDate);
  if (!ent) return true;
  if (isProductMasterSwitch(flag)) {
    return Boolean(ent.products[flag]);
  }
  const prodSwitch = getMasterSwitchForProduct(getProductForModule(flag));
  return Boolean(ent.products[prodSwitch] && ent.modules[flag]);
}

export function getEnabledProductsForTenant(
  org: TenantOrganisation | null | undefined,
  asOfDate: string = getIstDateIso()
): SuiteProductId[] {
  const out: SuiteProductId[] = [];
  if (isProductEntitled(org, 'DISTRIBUTIONFLOW', asOfDate)) out.push('DISTRIBUTIONFLOW');
  if (isProductEntitled(org, 'RETAILFLOW', asOfDate)) out.push('RETAILFLOW');
  return out;
}

export interface ProductCardStatus {
  productId: SuiteProductId;
  state: 'ACTIVE' | 'TRIAL' | 'BETA' | 'LOCKED';
  daysLeft: number | null;
  enabledModuleCount: number;
  totalModuleCount: number;
}

export function resolveProductCardStatuses(
  org: TenantOrganisation | null | undefined,
  asOfDate: string = getIstDateIso()
): ProductCardStatus[] {
  const ent = resolveTenantEntitlements(org, SAAS_PLANS, asOfDate);
  const expiryDate = ent?.expiryDate || org?.trialEndsAt || org?.licenseExpiresAt;
  const daysLeft = expiryDate ? diffDaysIst(asOfDate, expiryDate) : null;

  return (['DISTRIBUTIONFLOW', 'RETAILFLOW'] as const).map((productId) => {
    const prod = PRODUCT_CATALOG_BY_ID[productId];
    const enabled = ent ? Boolean(ent.products[prod.masterSwitch]) : productId === 'DISTRIBUTIONFLOW';
    const enabledModuleCount = prod.modules.filter((m) =>
      ent ? Boolean(ent.products[prod.masterSwitch] && ent.modules[m.id]) : productId === 'DISTRIBUTIONFLOW'
    ).length;

    let state: ProductCardStatus['state'] = 'LOCKED';
    if (enabled) {
      if (org?.status === 'TRIAL' || org?.planId === 'TRIAL') {
        state = 'TRIAL';
      } else if (prod.defaultBeta || ent?.releaseChannel === 'BETA') {
        state = 'BETA';
      } else {
        state = 'ACTIVE';
      }
    }

    return {
      productId,
      state,
      daysLeft: state === 'TRIAL' ? Math.max(0, daysLeft ?? 0) : daysLeft,
      enabledModuleCount,
      totalModuleCount: prod.modules.length
    };
  });
}

export function canEnableModuleWithPrerequisites(
  ent: TenantEntitlements,
  moduleId: SuiteModuleId,
  lang: AppLanguage = 'en'
): { ok: boolean; missingPrerequisites: SuiteModuleId[]; missingProductSwitch?: ProductMasterSwitch; message?: string } {
  const prodSwitch = getMasterSwitchForProduct(getProductForModule(moduleId));
  if (!ent.products[prodSwitch]) {
    const pName = getSuiteSwitchLabel(prodSwitch, lang);
    return {
      ok: false,
      missingPrerequisites: [],
      missingProductSwitch: prodSwitch,
      message:
        lang === 'hinglish' || lang === 'hi'
          ? `पहले "${pName}" प्रोडक्ट स्विच चालू करें।`
          : `Enable "${pName}" master product switch first.`
    };
  }
  const missing = getTransitivePrerequisites(moduleId).filter((p) => !ent.modules[p]);
  if (missing.length > 0) {
    const labels = missing.map((m) => getSuiteSwitchLabel(m, lang)).join(', ');
    return {
      ok: false,
      missingPrerequisites: missing,
      message:
        lang === 'hinglish' || lang === 'hi'
          ? `इसे चालू करने से पहले ये ज़रूरी मॉड्यूल चालू करें: ${labels}`
          : `Cannot enable until prerequisites are ON: ${labels}`
    };
  }
  return { ok: true, missingPrerequisites: [] };
}

export function toggleSwitchInEntitlements(
  ent: TenantEntitlements,
  flag: SaasFeatureFlag,
  nextValue: boolean,
  lang: AppLanguage = 'en'
): { ok: true; entitlements: TenantEntitlements; cascadedOff: SuiteModuleId[] } | { ok: false; error: string } {
  const normalized = normalizeEntitlementsInvariants(ent);

  if (isProductMasterSwitch(flag)) {
    const nextProducts = { ...normalized.products, [flag]: nextValue };
    const nextModules = { ...normalized.modules };
    const cascadedOff: SuiteModuleId[] = [];
    if (!nextValue) {
      const targetProd = flag === 'PRODUCT_RETAILFLOW' ? 'RETAILFLOW' : 'DISTRIBUTIONFLOW';
      for (const mod of PRODUCT_CATALOG_BY_ID[targetProd].modules) {
        if (nextModules[mod.id]) cascadedOff.push(mod.id);
        nextModules[mod.id] = false;
      }
    }
    return {
      ok: true,
      entitlements: normalizeEntitlementsInvariants({
        ...normalized,
        products: nextProducts,
        modules: nextModules,
        resolvedAt: getIstDateTimeIso()
      }),
      cascadedOff
    };
  }

  if (nextValue) {
    const check = canEnableModuleWithPrerequisites(normalized, flag, lang);
    if (!check.ok) {
      return { ok: false, error: check.message || 'Prerequisites missing.' };
    }
    return {
      ok: true,
      entitlements: normalizeEntitlementsInvariants({
        ...normalized,
        modules: { ...normalized.modules, [flag]: true },
        resolvedAt: getIstDateTimeIso()
      }),
      cascadedOff: []
    };
  }

  const dependents = getDependentModules(flag);
  const nextModules = { ...normalized.modules, [flag]: false };
  const cascadedOff: SuiteModuleId[] = [];
  for (const dep of dependents) {
    if (nextModules[dep]) cascadedOff.push(dep);
    nextModules[dep] = false;
  }
  return {
    ok: true,
    entitlements: normalizeEntitlementsInvariants({
      ...normalized,
      modules: nextModules,
      resolvedAt: getIstDateTimeIso()
    }),
    cascadedOff
  };
}

export function buildEntitlementsForLicenseKey(input: {
  planId: Exclude<SubscriptionPlanId, 'TRIAL'>;
  durationDays: number;
  customerType?: CustomerType;
  plansCatalog?: Record<SubscriptionPlanId, SubscriptionPlan>;
  customModules?: Partial<Record<SuiteModuleId, boolean>>;
  releaseChannel?: ReleaseChannel;
  asOfDate?: string;
}): TenantEntitlements {
  const asOf = input.asOfDate ?? getIstDateIso();
  const plans = input.plansCatalog ?? SAAS_PLANS;
  const plan = plans[input.planId] ?? SAAS_PLANS[input.planId];
  const expiryDate = addDaysIst(asOf, Math.max(1, input.durationDays));
  const syntheticOrg: TenantOrganisation = {
    tenantId: '__license_template__',
    companyName: 'License Template',
    gstin: '',
    stateCode: '29',
    ownerEmail: 'license@template.local',
    planId: input.planId,
    status: 'ACTIVE',
    licenseExpiresAt: expiryDate,
    accessExpiresAtMs: parseIstDateEndMs(expiryDate),
    activeUsersCount: 1,
    warehousesCount: 1,
    monthlyInvoicesCount: 0,
    createdAt: asOf,
    customerType: input.customerType ?? 'DISTRIBUTOR',
    releaseChannel: input.releaseChannel ?? 'STABLE',
    featureOverrides: input.customModules
  };
  const computed = computeEntitlementsFromLegacyTenant(syntheticOrg, plans, asOf);
  return {
    ...computed,
    quotas: {
      maxUsers: plan.maxUsers,
      maxConcurrentScreens: plan.maxConcurrentScreens,
      maxWarehouses: plan.maxWarehouses,
      maxMonthlyInvoices: plan.maxMonthlyInvoices,
      maxSavedReports: plan.maxSavedReports ?? 15,
      maxScheduledReports: plan.maxScheduledReports ?? 5,
      maxReportExportsPerMonth: plan.maxReportExportsPerMonth ?? 100,
      maxFieldStaffUsers: plan.maxFieldStaffUsers ?? 5
    }
  };
}

export function buildEntitlementsMigrationPlan(
  organisations: TenantOrganisation[],
  plansCatalog: Record<SubscriptionPlanId, SubscriptionPlan> = SAAS_PLANS,
  asOfDate: string = getIstDateIso()
): {
  migratedTenants: TenantOrganisation[];
  alreadyMigratedCount: number;
  newlyMigratedCount: number;
  rollbackSnapshot: Array<{ tenantId: string; hadEntitlements: boolean; previousEntitlements?: TenantEntitlements }>;
} {
  let alreadyMigratedCount = 0;
  let newlyMigratedCount = 0;
  const rollbackSnapshot: Array<{ tenantId: string; hadEntitlements: boolean; previousEntitlements?: TenantEntitlements }> = [];

  const migratedTenants = organisations.map((org) => {
    const hadEntitlements = Boolean(org.entitlements && org.entitlements.schemaVersion === 1);
    rollbackSnapshot.push({
      tenantId: org.tenantId,
      hadEntitlements,
      previousEntitlements: org.entitlements
    });
    if (hadEntitlements) {
      alreadyMigratedCount += 1;
      return {
        ...org,
        entitlements: normalizeEntitlementsInvariants(org.entitlements!)
      };
    }
    newlyMigratedCount += 1;
    return {
      ...org,
      customerType: org.customerType ?? 'DISTRIBUTOR',
      entitlements: computeEntitlementsFromLegacyTenant(org, plansCatalog, asOfDate)
    };
  });

  return {
    migratedTenants,
    alreadyMigratedCount,
    newlyMigratedCount,
    rollbackSnapshot
  };
}

export function rollbackTenantEntitlements(org: TenantOrganisation): TenantOrganisation {
  const copy = { ...org };
  delete copy.entitlements;
  return copy;
}

export function skuSupportsChannel(
  sku: { channels?: Array<'distribution' | 'retail'> },
  channel: 'distribution' | 'retail'
): boolean {
  if (!sku.channels || sku.channels.length === 0) {
    return channel === 'distribution';
  }
  return sku.channels.includes(channel);
}

export function getPartyKind(party: { partyKind?: 'retailer' | 'consumer' | 'supplier' }): 'retailer' | 'consumer' | 'supplier' {
  return party.partyKind ?? 'retailer';
}
