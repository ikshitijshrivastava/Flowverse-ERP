import type {
  AppLanguage,
  CustomPlanRecord,
  PaymentMode,
  ReleaseChannel,
  SaasBillingInvoice,
  SaasBillingProductLine,
  SaasFeatureFlag,
  SubscriptionPlanId,
  SuiteModuleId,
  SuiteProductId,
  TenantEntitlementQuotas,
  TenantOrganisation,
  TillVersionTelemetry,
  UserProfile,
  UserRole,
  VendorChangeLog,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import {
  ALL_SUITE_MODULE_IDS,
  getDependentModules,
  getMasterSwitchForProduct,
  getProductForModule,
  getSuiteSwitchLabel,
  getTransitivePrerequisites,
  isProductMasterSwitch,
  PRODUCT_CATALOG_BY_ID,
  PRODUCT_CATALOGUE
} from './productCatalogue';
import {
  computeEntitlementsFromLegacyTenant,
  isFlagEntitled,
  isProductEntitled,
  normalizeEntitlementsInvariants,
  resolveTenantEntitlements,
  toggleSwitchInEntitlements
} from './entitlementsEngine';
import { buildEntitledNavigationGroups } from './appNavigationBuilder';
import { ROLE_LABELS } from './rbac';
import { addDaysIst, diffDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { createVendorChangeLog, vText } from './vendorUpgradeEngine';
import type { AppTabId } from './helpIndex';

export const MAX_SUPPORT_TRIAL_DAYS = 14;

export type VendorSuiteAction =
  | 'VIEW_CATALOGUE'
  | 'EDIT_PLANS_AND_PRICES'
  | 'GRANT_SHORT_TRIAL'
  | 'GRANT_UNLIMITED_TRIAL'
  | 'TOGGLE_CUSTOMER_MODULES'
  | 'KILL_SWITCH_MODULE'
  | 'BULK_APPLY_CHANGES'
  | 'APPROVE_CUSTOMER_REQUEST'
  | 'GRANT_UPSELL_TRIAL'
  | 'MANAGE_BILLING_INVOICES'
  | 'PREVIEW_EFFECTIVE_ACCESS';

export function canVendorPerformSuiteAction(
  role: VendorRole | null | undefined,
  action: VendorSuiteAction,
  requestedTrialDays?: number
): { allowed: boolean; reason?: string } {
  if (!role) return { allowed: false, reason: 'Unverified vendor session.' };
  if (role === 'vendor_super_admin' || role === 'vendor_commercial') return { allowed: true };

  if (role === 'vendor_support') {
    if (action === 'VIEW_CATALOGUE' || action === 'PREVIEW_EFFECTIVE_ACCESS') return { allowed: true };
    if (action === 'GRANT_SHORT_TRIAL' || action === 'APPROVE_CUSTOMER_REQUEST' || action === 'GRANT_UPSELL_TRIAL') {
      if (typeof requestedTrialDays === 'number' && requestedTrialDays > MAX_SUPPORT_TRIAL_DAYS) {
        return {
          allowed: false,
          reason: `Support role can grant trials up to ${MAX_SUPPORT_TRIAL_DAYS} days only (requested ${requestedTrialDays}d).`
        };
      }
      return { allowed: true };
    }
    return { allowed: false, reason: `Support role cannot perform ${action} (prices, plans & kill switches require Commercial/Super-Admin).` };
  }

  if (role === 'vendor_sales') {
    if (action === 'VIEW_CATALOGUE' || action === 'PREVIEW_EFFECTIVE_ACCESS') return { allowed: true };
    if (action === 'GRANT_SHORT_TRIAL' || action === 'GRANT_UPSELL_TRIAL') {
      if (typeof requestedTrialDays === 'number' && requestedTrialDays > MAX_SUPPORT_TRIAL_DAYS) {
        return {
          allowed: false,
          reason: `Sales role can grant trials up to ${MAX_SUPPORT_TRIAL_DAYS} days only (requested ${requestedTrialDays}d).`
        };
      }
      return { allowed: true };
    }
    return { allowed: false, reason: `Sales role cannot perform ${action} (requires Commercial/Super-Admin).` };
  }

  if (role === 'vendor_finance') {
    if (action === 'VIEW_CATALOGUE' || action === 'MANAGE_BILLING_INVOICES') return { allowed: true };
    return { allowed: false, reason: `Finance role cannot perform ${action} (billing & ledger only).` };
  }

  return { allowed: false, reason: 'Role not authorized.' };
}

export type SuiteQuotaKey =
  | 'maxOutlets'
  | 'maxTills'
  | 'maxRetailUsers'
  | 'maxDeliveryBoys'
  | 'maxRetailBillsPerMonth'
  | 'maxScannedPurchaseBillsPerMonth'
  | 'maxBankStatementImportsPerMonth'
  | 'maxSavedOffers'
  | 'maxLoyaltyCustomers';

export interface SuiteQuotaMeta {
  key: SuiteQuotaKey;
  labelEn: string;
  labelHinglish: string;
  usageField: keyof NonNullable<TenantOrganisation['suiteUsage']>;
}

export const SUITE_QUOTA_DEFS: readonly SuiteQuotaMeta[] = [
  { key: 'maxOutlets', labelEn: 'Retail Outlets', labelHinglish: 'रिटेल दुकानें (Outlets)', usageField: 'outletsUsed' },
  { key: 'maxTills', labelEn: 'Billing Tills', labelHinglish: 'बिलिंग काउंटर (Tills)', usageField: 'tillsUsed' },
  { key: 'maxRetailUsers', labelEn: 'RetailFlow Users', labelHinglish: 'RetailFlow यूज़र', usageField: 'retailUsersUsed' },
  { key: 'maxDeliveryBoys', labelEn: 'Delivery Boys', labelHinglish: 'डिलीवरी बॉय', usageField: 'deliveryBoysUsed' },
  { key: 'maxRetailBillsPerMonth', labelEn: 'Retail Bills / Month', labelHinglish: 'रिटेल Bills / महीना', usageField: 'retailBillsThisMonth' },
  { key: 'maxScannedPurchaseBillsPerMonth', labelEn: 'Scanned Purchase Bills / Mo', labelHinglish: 'स्कैन खरीद Bills / महीना', usageField: 'scannedPurchaseBillsThisMonth' },
  { key: 'maxBankStatementImportsPerMonth', labelEn: 'Bank Imports / Month', labelHinglish: 'बैंक स्टेटमेंट इम्पोर्ट / महीना', usageField: 'bankStatementImportsThisMonth' },
  { key: 'maxSavedOffers', labelEn: 'Saved Offers', labelHinglish: 'सेव किए Offers', usageField: 'savedOffersUsed' },
  { key: 'maxLoyaltyCustomers', labelEn: 'Loyalty Customers', labelHinglish: 'Loyalty ग्राहक', usageField: 'loyaltyCustomersUsed' }
] as const;

export interface EvaluatedSuiteQuota {
  key: SuiteQuotaKey;
  label: string;
  used: number;
  limit: number;
  status: 'UNLIMITED' | 'OFF' | 'OK' | 'WARN_80' | 'LIMIT_100';
  percentUsed: number;
  allowed: boolean;
}

export function evaluateSuiteQuotas(
  org: TenantOrganisation,
  lang: AppLanguage = 'en',
  planCatalog?: CustomPlanRecord[]
): EvaluatedSuiteQuota[] {
  const matchedPlan = planCatalog?.find((p) => p.planId === (org.customPlanId || org.planId));
  const entQuotas: Partial<TenantEntitlementQuotas> = {
    ...(matchedPlan?.suiteQuotas ?? {}),
    ...(org.entitlements?.quotas ?? {})
  };
  const usage = org.suiteUsage ?? {};

  return SUITE_QUOTA_DEFS.map((meta) => {
    const rawLimit = entQuotas[meta.key];
    const limit = typeof rawLimit === 'number' ? rawLimit : 0;
    const rawUsed = usage[meta.usageField];
    const used = typeof rawUsed === 'number' ? Math.max(0, rawUsed) : 0;
    const label = vText(lang, meta.labelEn, meta.labelHinglish);

    if (limit < 0) {
      return { key: meta.key, label, used, limit: -1, status: 'UNLIMITED', percentUsed: 0, allowed: true };
    }
    if (limit === 0) {
      return { key: meta.key, label, used, limit: 0, status: 'OFF', percentUsed: used > 0 ? 100 : 0, allowed: false };
    }
    const pct = Math.min(100, Math.round((used / limit) * 100));
    const status: EvaluatedSuiteQuota['status'] =
      used >= limit ? 'LIMIT_100' : pct >= 80 ? 'WARN_80' : 'OK';
    return { key: meta.key, label, used, limit, status, percentUsed: pct, allowed: used < limit };
  });
}

export function applySuiteSwitchWithDates(input: {
  org: TenantOrganisation;
  flag: SaasFeatureFlag;
  enabled: boolean;
  reason: string;
  startDate?: string;
  expiryDate?: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  lang?: AppLanguage;
  asOfDate?: string;
}):
  | { ok: true; updatedOrg: TenantOrganisation; changeLog: VendorChangeLog; cascadedOff: SuiteModuleId[] }
  | { ok: false; error: string } {
  const lang = input.lang ?? 'en';
  const asOf = input.asOfDate ?? getIstDateIso();
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 5) {
    return {
      ok: false,
      error: vText(lang, 'Mandatory reason (at least 5 characters) is required.', 'कम से कम 5 अक्षरों का कारण लिखना ज़रूरी है।')
    };
  }

  const trialDays = input.expiryDate ? Math.max(1, diffDaysIst(input.startDate || asOf, input.expiryDate)) : undefined;
  const actionKind: VendorSuiteAction =
    input.enabled && input.expiryDate
      ? (trialDays && trialDays <= MAX_SUPPORT_TRIAL_DAYS ? 'GRANT_SHORT_TRIAL' : 'GRANT_UNLIMITED_TRIAL')
      : 'TOGGLE_CUSTOMER_MODULES';

  const perm = canVendorPerformSuiteAction(input.actorRole, actionKind, trialDays);
  if (!perm.allowed) return { ok: false, error: perm.reason || 'Permission denied.' };

  const baseEnt = resolveTenantEntitlements(input.org, undefined, asOf) ?? computeEntitlementsFromLegacyTenant(input.org, undefined, asOf);
  const beforeVal = isFlagEntitled(input.org, input.flag, asOf);

  const toggled = toggleSwitchInEntitlements(baseEnt, input.flag, input.enabled, lang);
  if (!toggled.ok) return { ok: false, error: toggled.error };

  const nextOverrides = { ...(input.org.featureOverrides ?? {}), [input.flag]: input.enabled };
  const nextStarts = { ...(input.org.featureOverrideStarts ?? {}) };
  const nextExpiries = { ...(input.org.featureOverrideExpiries ?? {}) };
  const nextReasons = { ...(input.org.featureOverrideReasons ?? {}), [input.flag]: cleanReason };

  if (input.startDate && input.startDate.trim()) nextStarts[input.flag] = input.startDate.trim().slice(0, 10);
  else delete nextStarts[input.flag];

  if (input.expiryDate && input.expiryDate.trim()) nextExpiries[input.flag] = input.expiryDate.trim().slice(0, 10);
  else delete nextExpiries[input.flag];

  for (const dep of toggled.cascadedOff) {
    nextOverrides[dep] = false;
  }

  const updatedOrg: TenantOrganisation = {
    ...input.org,
    featureOverrides: nextOverrides,
    featureOverrideStarts: nextStarts,
    featureOverrideExpiries: nextExpiries,
    featureOverrideReasons: nextReasons,
    lastOverrideReason: cleanReason,
    entitlements: toggled.entitlements
  };

  const changeLog = createVendorChangeLog({
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    targetType: input.expiryDate ? 'TRIAL_GRANT' : 'TENANT_MODULE',
    targetId: input.org.tenantId,
    targetName: input.org.companyName,
    field: input.flag,
    oldValue: beforeVal ? 'ON' : 'OFF',
    newValue: `${input.enabled ? 'ON' : 'OFF'}${input.startDate ? ` (from ${input.startDate})` : ''}${toggled.cascadedOff.length > 0 ? ` [cascaded OFF: ${toggled.cascadedOff.join(', ')}]` : ''}`,
    reason: cleanReason,
    expiryDate: input.expiryDate
  });

  return { ok: true, updatedOrg, changeLog, cascadedOff: toggled.cascadedOff };
}

export function applyProductReleaseChannel(input: {
  org: TenantOrganisation;
  productId: SuiteProductId;
  channel: ReleaseChannel;
  reason: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
}): { ok: true; updatedOrg: TenantOrganisation; changeLog: VendorChangeLog } | { ok: false; error: string } {
  const perm = canVendorPerformSuiteAction(input.actorRole, 'TOGGLE_CUSTOMER_MODULES');
  if (!perm.allowed) return { ok: false, error: perm.reason || 'Permission denied.' };
  if (input.reason.trim().length < 5) return { ok: false, error: 'Mandatory reason (>= 5 chars) is required.' };

  const prevChannel = input.org.productReleaseChannels?.[input.productId] ?? input.org.releaseChannel ?? 'STABLE';
  const baseEnt = resolveTenantEntitlements(input.org) ?? computeEntitlementsFromLegacyTenant(input.org);
  const updatedOrg: TenantOrganisation = {
    ...input.org,
    releaseChannel: input.productId === 'DISTRIBUTIONFLOW' ? input.channel : input.org.releaseChannel,
    productReleaseChannels: {
      ...(input.org.productReleaseChannels ?? {}),
      [input.productId]: input.channel
    },
    entitlements: {
      ...baseEnt,
      releaseChannel: input.channel,
      resolvedAt: getIstDateTimeIso()
    }
  };
  const changeLog = createVendorChangeLog({
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    targetType: 'RELEASE_CHANNEL',
    targetId: input.org.tenantId,
    targetName: input.org.companyName,
    field: `${input.productId}.releaseChannel`,
    oldValue: prevChannel,
    newValue: input.channel,
    reason: input.reason.trim()
  });
  return { ok: true, updatedOrg, changeLog };
}

export function applyInstantKillSwitch(input: {
  org: TenantOrganisation;
  moduleId: SuiteModuleId;
  reason: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  lang?: AppLanguage;
}): { ok: true; updatedOrg: TenantOrganisation; changeLog: VendorChangeLog; cascadedOff: SuiteModuleId[] } | { ok: false; error: string } {
  const perm = canVendorPerformSuiteAction(input.actorRole, 'KILL_SWITCH_MODULE');
  if (!perm.allowed) return { ok: false, error: perm.reason || 'Kill switch requires Commercial or Super-Admin.' };
  return applySuiteSwitchWithDates({
    org: input.org,
    flag: input.moduleId,
    enabled: false,
    reason: `[KILL SWITCH] ${input.reason.trim()}`,
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    lang: input.lang
  });
}

export interface EffectiveAccessPreview {
  tenantId: string;
  companyName: string;
  role: UserRole;
  roleLabel: string;
  viewport: 'PHONE' | 'TABLET';
  enabledProducts: SuiteProductId[];
  lockedProducts: SuiteProductId[];
  visibleTabs: Array<{ id: AppTabId; label: string }>;
  blockedTabs: Array<{ id: AppTabId; requiredFlag: SaasFeatureFlag; reason: string }>;
  enabledModules: SuiteModuleId[];
  blockedModules: Array<{ id: SuiteModuleId; reason: string }>;
  quotas: EvaluatedSuiteQuota[];
}

export function buildEffectiveAccessPreview(input: {
  org: TenantOrganisation;
  role: UserRole;
  viewport: 'PHONE' | 'TABLET';
  lang: AppLanguage;
  planCatalog?: CustomPlanRecord[];
}): EffectiveAccessPreview {
  const { org, role, viewport, lang, planCatalog } = input;
  const syntheticUser: UserProfile = {
    uid: `preview-${role}`,
    email: `${role}@preview.local`,
    displayName: ROLE_LABELS[role],
    role,
    tenantId: org.tenantId,
    branchIds: ['*'],
    territoryIds: ['*'],
    active: true
  };

  const nav = buildEntitledNavigationGroups({
    user: syntheticUser,
    lang,
    isSuperAdmin: false,
    currentTenantOrg: org
  });

  const enabledProducts: SuiteProductId[] = [];
  const lockedProducts: SuiteProductId[] = [];
  for (const prod of PRODUCT_CATALOGUE) {
    if (isProductEntitled(org, prod.id)) enabledProducts.push(prod.id);
    else lockedProducts.push(prod.id);
  }

  const tabLabelMap = new Map<AppTabId, string>();
  nav.sidebarGroups.forEach((g) => g.items.forEach(([id, lbl]) => tabLabelMap.set(id, lbl)));
  tabLabelMap.set('retail', 'RetailFlow POS');
  tabLabelMap.set('suiteHome', 'Suite Home');

  const visibleTabs = Array.from(nav.allowedTabsSet).map((id) => ({
    id,
    label: tabLabelMap.get(id) ?? id
  }));
  const blockedTabs = (Object.entries(nav.lockedTabsMap) as Array<[AppTabId, SaasFeatureFlag]>).map(
    ([id, requiredFlag]) => ({
      id,
      requiredFlag,
      reason: vText(
        lang,
        `Blocked because ${getSuiteSwitchLabel(requiredFlag, 'en')} is OFF`,
        `${getSuiteSwitchLabel(requiredFlag, 'hinglish')} बंद होने के कारण लॉक`
      )
    })
  );

  const enabledModules: SuiteModuleId[] = [];
  const blockedModules: Array<{ id: SuiteModuleId; reason: string }> = [];
  const ent = resolveTenantEntitlements(org);
  for (const modId of ALL_SUITE_MODULE_IDS) {
    if (isFlagEntitled(org, modId)) {
      enabledModules.push(modId);
    } else {
      const prodSw = getMasterSwitchForProduct(getProductForModule(modId));
      const prodOff = ent ? !ent.products[prodSw] : false;
      const missingPrereqs = getTransitivePrerequisites(modId).filter((p) => !(ent?.modules[p]));
      const reason = prodOff
        ? vText(lang, `Parent product ${getSuiteSwitchLabel(prodSw, 'en')} is OFF`, `${getSuiteSwitchLabel(prodSw, 'hinglish')} प्रोडक्ट बंद है`)
        : missingPrereqs.length > 0
          ? vText(lang, `Missing prerequisite(s): ${missingPrereqs.join(', ')}`, `ज़रूरी मॉड्यूल बंद: ${missingPrereqs.join(', ')}`)
          : vText(lang, 'Module switch is OFF', 'मॉड्यूल स्विच बंद है');
      blockedModules.push({ id: modId, reason });
    }
  }

  return {
    tenantId: org.tenantId,
    companyName: org.companyName,
    role,
    roleLabel: ROLE_LABELS[role],
    viewport,
    enabledProducts,
    lockedProducts,
    visibleTabs,
    blockedTabs,
    enabledModules,
    blockedModules,
    quotas: evaluateSuiteQuotas(org, lang, planCatalog)
  };
}

export function approveCustomerModuleRequest(input: {
  org: TenantOrganisation;
  ticket: VendorSupportTicket;
  expiryDate?: string;
  replyNote: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  asOfDate?: string;
}):
  | { ok: true; updatedOrg: TenantOrganisation; updatedTicket: VendorSupportTicket; changeLog: VendorChangeLog }
  | { ok: false; error: string } {
  const asOf = input.asOfDate ?? getIstDateIso();
  const flag = input.ticket.requestedFeature;
  if (!flag) return { ok: false, error: 'Ticket has no requested feature flag.' };

  const days = input.expiryDate ? Math.max(1, diffDaysIst(asOf, input.expiryDate)) : undefined;
  const perm = canVendorPerformSuiteAction(input.actorRole, 'APPROVE_CUSTOMER_REQUEST', days);
  if (!perm.allowed) return { ok: false, error: perm.reason || 'Permission denied.' };

  const baseEnt = resolveTenantEntitlements(input.org, undefined, asOf) ?? computeEntitlementsFromLegacyTenant(input.org, undefined, asOf);
  const nextProducts = { ...baseEnt.products };
  const nextModules = { ...baseEnt.modules };
  const nextOverrides = { ...(input.org.featureOverrides ?? {}) };
  const nextExpiries = { ...(input.org.featureOverrideExpiries ?? {}) };

  if (isProductMasterSwitch(flag)) {
    nextProducts[flag] = true;
    nextOverrides[flag] = true;
    if (flag === 'PRODUCT_RETAILFLOW') {
      nextModules.RETAIL_CORE_BILLING = true;
      nextOverrides.RETAIL_CORE_BILLING = true;
    } else {
      nextModules.GST_BILLING = true;
      nextOverrides.GST_BILLING = true;
    }
  } else {
    const prodSw = getMasterSwitchForProduct(getProductForModule(flag));
    nextProducts[prodSw] = true;
    nextOverrides[prodSw] = true;
    for (const prereq of getTransitivePrerequisites(flag)) {
      nextModules[prereq] = true;
      nextOverrides[prereq] = true;
    }
    nextModules[flag] = true;
    nextOverrides[flag] = true;
  }

  if (input.expiryDate) {
    nextExpiries[flag] = input.expiryDate.slice(0, 10);
  }

  const resolvedEnt = normalizeEntitlementsInvariants({
    ...baseEnt,
    products: nextProducts,
    modules: nextModules,
    resolvedAt: getIstDateTimeIso()
  });

  const cleanReply = input.replyNote.trim() || `Approved ${flag}${input.expiryDate ? ` until ${input.expiryDate}` : ''}`;
  const updatedOrg: TenantOrganisation = {
    ...input.org,
    featureOverrides: nextOverrides,
    featureOverrideExpiries: nextExpiries,
    lastOverrideReason: cleanReply,
    entitlements: resolvedEnt
  };
  const updatedTicket: VendorSupportTicket = {
    ...input.ticket,
    approvalStatus: 'APPROVED',
    status: 'RESOLVED',
    resolutionNote: cleanReply,
    vendorReplyMessage: cleanReply,
    ...(input.expiryDate ? { approvedExpiryDate: input.expiryDate.slice(0, 10) } : {}),
    updatedAt: getIstDateTimeIso()
  };
  const changeLog = createVendorChangeLog({
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    targetType: 'MODULE_REQUEST',
    targetId: input.org.tenantId,
    targetName: input.org.companyName,
    field: flag,
    oldValue: 'PENDING',
    newValue: 'APPROVED',
    reason: cleanReply,
    expiryDate: input.expiryDate
  });
  return { ok: true, updatedOrg, updatedTicket, changeLog };
}

export function declineCustomerModuleRequest(input: {
  ticket: VendorSupportTicket;
  replyNote: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
}): { ok: true; updatedTicket: VendorSupportTicket; changeLog: VendorChangeLog } | { ok: false; error: string } {
  const cleanReply = input.replyNote.trim();
  if (cleanReply.length < 5) {
    return { ok: false, error: 'Please include a short reply note (>= 5 chars) when declining.' };
  }
  const updatedTicket: VendorSupportTicket = {
    ...input.ticket,
    approvalStatus: 'DECLINED',
    status: 'RESOLVED',
    resolutionNote: cleanReply,
    vendorReplyMessage: cleanReply,
    updatedAt: getIstDateTimeIso()
  };
  const changeLog = createVendorChangeLog({
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    targetType: 'MODULE_REQUEST',
    targetId: input.ticket.tenantId,
    targetName: input.ticket.companyName,
    field: input.ticket.requestedFeature ?? 'MODULE_REQUEST',
    oldValue: 'PENDING',
    newValue: 'DECLINED',
    reason: cleanReply
  });
  return { ok: true, updatedTicket, changeLog };
}

export interface SuiteUpsellOpportunity {
  tenantId: string;
  companyName: string;
  currentProduct: SuiteProductId;
  targetProduct: SuiteProductId;
  targetMasterSwitch: SaasFeatureFlag;
  reasonEn: string;
  reasonHinglish: string;
  estimatedAddMrrINR: number;
}

export function computeSuiteUpsellOpportunities(organisations: TenantOrganisation[]): SuiteUpsellOpportunity[] {
  const list: SuiteUpsellOpportunity[] = [];
  for (const org of organisations) {
    if (org.status === 'SUSPENDED') continue;
    const hasDist = isProductEntitled(org, 'DISTRIBUTIONFLOW');
    const hasRetail = isProductEntitled(org, 'RETAILFLOW');
    if (hasDist && !hasRetail) {
      list.push({
        tenantId: org.tenantId,
        companyName: org.companyName,
        currentProduct: 'DISTRIBUTIONFLOW',
        targetProduct: 'RETAILFLOW',
        targetMasterSwitch: 'PRODUCT_RETAILFLOW',
        reasonEn: `Active distributor (${org.monthlyInvoicesCount} bills/mo) — ideal for counter RetailFlow POS or direct retail outlet.`,
        reasonHinglish: `सक्रिय डिस्ट्रीब्यूटर (${org.monthlyInvoicesCount} bills/माह) — काउंटर दुकान के लिए RetailFlow ट्रायल दें।`,
        estimatedAddMrrINR: 999
      });
    } else if (hasRetail && !hasDist) {
      list.push({
        tenantId: org.tenantId,
        companyName: org.companyName,
        currentProduct: 'RETAILFLOW',
        targetProduct: 'DISTRIBUTIONFLOW',
        targetMasterSwitch: 'PRODUCT_DISTRIBUTIONFLOW',
        reasonEn: 'Active RetailFlow shop — ready to expand into B2B wholesale & DistributionFlow.',
        reasonHinglish: 'सक्रिय RetailFlow दुकान — होलसेल व B2B के लिए DistributionFlow ट्रायल दें।',
        estimatedAddMrrINR: 1499
      });
    }
  }
  return list;
}

export function grantOneTapCrossProductTrial(input: {
  org: TenantOrganisation;
  targetProduct: SuiteProductId;
  trialDays: number;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  asOfDate?: string;
}):
  | { ok: true; updatedOrg: TenantOrganisation; changeLog: VendorChangeLog; expiryDate: string }
  | { ok: false; error: string } {
  const asOf = input.asOfDate ?? getIstDateIso();
  const days = Math.max(1, Math.floor(input.trialDays));
  const perm = canVendorPerformSuiteAction(input.actorRole, 'GRANT_UPSELL_TRIAL', days);
  if (!perm.allowed) return { ok: false, error: perm.reason || 'Permission denied.' };

  const expiryDate = addDaysIst(asOf, days);
  const masterSwitch = getMasterSwitchForProduct(input.targetProduct);
  const baseEnt = resolveTenantEntitlements(input.org, undefined, asOf) ?? computeEntitlementsFromLegacyTenant(input.org, undefined, asOf);
  const nextProducts = { ...baseEnt.products, [masterSwitch]: true };
  const nextModules = { ...baseEnt.modules };
  const nextOverrides = { ...(input.org.featureOverrides ?? {}), [masterSwitch]: true };
  const nextStarts = { ...(input.org.featureOverrideStarts ?? {}), [masterSwitch]: asOf };
  const nextExpiries = { ...(input.org.featureOverrideExpiries ?? {}), [masterSwitch]: expiryDate };

  if (input.targetProduct === 'RETAILFLOW') {
    for (const modId of ['RETAIL_CORE_BILLING', 'RETAIL_PAYMENTS_KHATA', 'RETAIL_PURCHASES', 'RETAIL_DAY_CLOSE', 'RETAIL_REPORTS'] as const) {
      nextModules[modId] = true;
      nextOverrides[modId] = true;
      nextStarts[modId] = asOf;
      nextExpiries[modId] = expiryDate;
    }
  } else {
    for (const modId of ['GST_BILLING', 'FEFO_INVENTORY', 'B2B_ORDERS', 'REPORTS_HUB'] as const) {
      nextModules[modId] = true;
      nextOverrides[modId] = true;
      nextStarts[modId] = asOf;
      nextExpiries[modId] = expiryDate;
    }
  }

  const reason = `Granted ${days}-day ${PRODUCT_CATALOG_BY_ID[input.targetProduct].nameEn} upsell trial (${asOf} → ${expiryDate})`;
  const updatedOrg: TenantOrganisation = {
    ...input.org,
    customerType: 'BOTH',
    featureOverrides: nextOverrides,
    featureOverrideStarts: nextStarts,
    featureOverrideExpiries: nextExpiries,
    lastOverrideReason: reason,
    entitlements: normalizeEntitlementsInvariants({
      ...baseEnt,
      products: nextProducts,
      modules: nextModules,
      resolvedAt: getIstDateTimeIso()
    })
  };
  const changeLog = createVendorChangeLog({
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    targetType: 'UPSELL_TRIAL',
    targetId: input.org.tenantId,
    targetName: input.org.companyName,
    field: masterSwitch,
    oldValue: 'OFF',
    newValue: `TRIAL (${days}d)`,
    reason,
    expiryDate
  });
  return { ok: true, updatedOrg, changeLog, expiryDate };
}

export interface CustomerProductHealthRow {
  tenantId: string;
  companyName: string;
  enabledProducts: SuiteProductId[];
  distributionBillsThisMonth: number;
  retailBillsThisMonth: number;
  scansUsedThisMonth: number;
  unsyncedBillsCount: number;
  lastSyncAt: string;
  tillVersions: TillVersionTelemetry[];
  maxQuotaPercent: number;
  healthStatus: 'HEALTHY' | 'WATCH' | 'CRITICAL';
  quotas: EvaluatedSuiteQuota[];
}

export function computeCustomerProductHealth(
  organisations: TenantOrganisation[],
  lang: AppLanguage = 'en',
  planCatalog?: CustomPlanRecord[]
): CustomerProductHealthRow[] {
  return organisations.map((org) => {
    const enabledProducts: SuiteProductId[] = [];
    if (isProductEntitled(org, 'DISTRIBUTIONFLOW')) enabledProducts.push('DISTRIBUTIONFLOW');
    if (isProductEntitled(org, 'RETAILFLOW')) enabledProducts.push('RETAILFLOW');

    const usage = org.suiteUsage ?? {};
    const distributionBillsThisMonth = usage.distributionBillsThisMonth ?? org.monthlyInvoicesCount ?? 0;
    const retailBillsThisMonth = usage.retailBillsThisMonth ?? 0;
    const scansUsedThisMonth = usage.scannedPurchaseBillsThisMonth ?? 0;
    const tillVersions: TillVersionTelemetry[] = usage.tillVersions ?? [
      {
        tillId: 'till-main',
        label: 'Main Counter',
        appVersion: org.appVersion || 'unknown',
        lastSyncAt: org.lastSyncAt || org.lastActiveAt || '-',
        unsyncedBills: usage.unsyncedBillsCount ?? 0
      }
    ];
    const unsyncedBillsCount =
      usage.unsyncedBillsCount ?? tillVersions.reduce((s, tv) => s + tv.unsyncedBills, 0);
    const quotas = evaluateSuiteQuotas(org, lang, planCatalog);
    const maxQuotaPercent = quotas.reduce((mx, q) => (q.status === 'OFF' || q.status === 'UNLIMITED' ? mx : Math.max(mx, q.percentUsed)), 0);
    const healthStatus: CustomerProductHealthRow['healthStatus'] =
      org.status === 'SUSPENDED' || maxQuotaPercent >= 100 || unsyncedBillsCount >= 10
        ? 'CRITICAL'
        : maxQuotaPercent >= 80 || unsyncedBillsCount > 0
          ? 'WATCH'
          : 'HEALTHY';

    return {
      tenantId: org.tenantId,
      companyName: org.companyName,
      enabledProducts,
      distributionBillsThisMonth,
      retailBillsThisMonth,
      scansUsedThisMonth,
      unsyncedBillsCount,
      lastSyncAt: org.lastSyncAt || org.lastActiveAt || 'Never',
      tillVersions,
      maxQuotaPercent,
      healthStatus,
      quotas
    };
  });
}

export function buildSuiteSubscriptionInvoice(input: {
  invoiceNumber: string;
  tenantId: string;
  companyName: string;
  customerGstin?: string;
  customerStateCode?: string;
  planId: SubscriptionPlanId;
  billingCycleDays: number;
  productLines: SaasBillingProductLine[];
  paymentMode: PaymentMode;
  referenceNo: string;
  paidDate?: string;
}): SaasBillingInvoice {
  const normalizedLines: SaasBillingProductLine[] = input.productLines.map((ln) => ({
    ...ln,
    quantity: Math.max(1, Math.floor(ln.quantity)),
    unitPriceINR: round2(Math.max(0, ln.unitPriceINR)),
    lineTotalINR: round2(Math.max(1, Math.floor(ln.quantity)) * Math.max(0, ln.unitPriceINR)),
    sacCode: ln.sacCode || '998314'
  }));
  const baseAmountINR = round2(normalizedLines.reduce((s, l) => s + l.lineTotalINR, 0));
  const gstAmountINR = round2(baseAmountINR * 0.18);
  const totalAmountINR = round2(baseAmountINR + gstAmountINR);

  return {
    id: generateDocumentId('subinv'),
    invoiceNumber: input.invoiceNumber,
    tenantId: input.tenantId,
    companyName: input.companyName,
    customerGstin: input.customerGstin,
    customerStateCode: input.customerStateCode,
    planId: input.planId,
    billingCycleDays: Math.max(1, Math.floor(input.billingCycleDays)),
    baseAmountINR,
    gstAmountINR,
    totalAmountINR,
    paymentMode: input.paymentMode,
    referenceNo: input.referenceNo.trim() || `TXN-${Date.now().toString().slice(-6)}`,
    paidDate: input.paidDate || getIstDateIso(),
    status: 'PAID',
    productLines: normalizedLines
  };
}

export function getCatalogueSummaryStats(): {
  productCount: number;
  moduleCount: number;
  featureCount: number;
} {
  const modules = PRODUCT_CATALOGUE.flatMap((p) => p.modules);
  const features = modules.flatMap((m) => m.features);
  return {
    productCount: PRODUCT_CATALOGUE.length,
    moduleCount: modules.length,
    featureCount: features.length
  };
}

export function listModuleDependencyChain(moduleId: SuiteModuleId): {
  prerequisites: SuiteModuleId[];
  dependents: SuiteModuleId[];
} {
  return {
    prerequisites: getTransitivePrerequisites(moduleId),
    dependents: getDependentModules(moduleId)
  };
}
