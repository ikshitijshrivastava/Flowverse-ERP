import type {
  AppLanguage,
  PlatformCommercialConfig,
  RiskyApprovalActionType,
  SaasBillingInvoice,
  ScheduledMaintenanceNotice,
  SubscriptionPlan,
  SubscriptionPlanId,
  SuiteProductId,
  TenantFairUseConfig,
  TenantOrganisation,
  VendorLead,
  VendorRole,
  VendorSecondAdminApproval,
  VendorSupportTicket,
  VendorTargetedAnnouncement
} from '../types/domain';
import { addDaysIst, diffDaysIst, getIstDateIso, getIstDateTimeIso, parseIstDateEndMs } from './istDate';
import { normalizeIndianPhoneForLinks } from './indianFormat';
import { generateDocumentId } from './idGenerator';
import {
  computeEntitlementsFromLegacyTenant,
  getEnabledProductsForTenant,
  resolveTenantEntitlements
} from './entitlementsEngine';
import { getProductForModule, RETAIL_MODULE_IDS } from './productCatalogue';
import { APP_VERSION_INFO } from './appVersion';

export const SPARK_FREE_DAILY_READS = 50_000;
export const SPARK_FREE_DAILY_WRITES = 20_000;
export const FAIR_USE_WARNING_PCT = 70;
export const FAIR_USE_CRITICAL_PCT = 90;
export const VENDOR_UNDO_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const VENDOR_UNDO_STORAGE_KEY = 'distflow_vendor_undo_v64';

export function vText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

// ===== (1) HOME SCREEN: 4 CLEAR TILES =====

export interface VendorHomeTilesSummary {
  customersNeedingAttentionCount: number;
  attentionTenantIds: string[];
  trialsEndingCount: number;
  trialsEndingTenantIds: string[];
  requestsToAnswerCount: number;
  revenueThisMonthINR: number;
  gstThisMonthINR: number;
  invoicesThisMonthCount: number;
  monthIso: string;
}

export function computeVendorHomeFourTiles(input: {
  organisations: TenantOrganisation[];
  tickets: VendorSupportTicket[];
  invoices: SaasBillingInvoice[];
  latestAppVersion?: string;
  todayIso?: string;
}): VendorHomeTilesSummary {
  const todayIso = input.todayIso || getIstDateIso();
  const monthIso = todayIso.slice(0, 7);
  const latestVer = input.latestAppVersion || APP_VERSION_INFO.version;

  const attentionTenantIds: string[] = [];
  const trialsEndingTenantIds: string[] = [];

  for (const org of input.organisations) {
    const health = computeCustomerHealthScore(org, latestVer, input.invoices, todayIso);
    if (
      health.status === 'AT_RISK' ||
      org.status === 'SUSPENDED' ||
      (org.syncErrorCount ?? 0) > 0 ||
      (org.unsyncedBillsCount ?? 0) >= 5
    ) {
      attentionTenantIds.push(org.tenantId);
    }

    if (org.status === 'TRIAL' || org.planId === 'TRIAL') {
      const exp = org.trialEndsAt || org.licenseExpiresAt;
      const daysLeft = exp ? diffDaysIst(todayIso, exp) : 0;
      if (daysLeft <= 7) {
        trialsEndingTenantIds.push(org.tenantId);
      }
    }
  }

  const requestsToAnswerCount = input.tickets.filter(
    (t) => t.status !== 'RESOLVED' || (t.requestType === 'MODULE_ENABLE_REQUEST' && t.approvalStatus === 'PENDING')
  ).length;

  const monthInvoices = input.invoices.filter((inv) => (inv.paidDate || '').startsWith(monthIso));
  const revenueThisMonthINR = Math.round(monthInvoices.reduce((s, i) => s + (i.totalAmountINR || 0), 0) * 100) / 100;
  const gstThisMonthINR = Math.round(monthInvoices.reduce((s, i) => s + (i.gstAmountINR || 0), 0) * 100) / 100;

  return {
    customersNeedingAttentionCount: attentionTenantIds.length,
    attentionTenantIds,
    trialsEndingCount: trialsEndingTenantIds.length,
    trialsEndingTenantIds,
    requestsToAnswerCount,
    revenueThisMonthINR,
    gstThisMonthINR,
    invoicesThisMonthCount: monthInvoices.length,
    monthIso
  };
}

// ===== (5) CUSTOMER HEALTH SCORE & "WHO TO CALL THIS WEEK" + 1-TAP WHATSAPP =====

export interface CustomerHealthReport {
  tenantId: string;
  companyName: string;
  score: number; // 0..100
  status: 'HEALTHY' | 'WATCH' | 'AT_RISK';
  usageScore: number; // 0..25
  errorScore: number; // 0..25
  versionScore: number; // 0..25
  paymentScore: number; // 0..25
  versionLagMajors: number;
  reasonsEn: string[];
  reasonsHinglish: string[];
  callPriority: 'HIGH' | 'MEDIUM' | 'LOW';
}

function parseMajorVersion(ver?: string): number {
  if (!ver) return 0;
  const m = ver.replace(/^v/i, '').match(/^(\d+)/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

export function computeCustomerHealthScore(
  org: TenantOrganisation,
  latestAppVersion: string = APP_VERSION_INFO.version,
  invoices: SaasBillingInvoice[] = [],
  todayIso: string = getIstDateIso()
): CustomerHealthReport {
  const reasonsEn: string[] = [];
  const reasonsHinglish: string[] = [];

  // 1. Usage (0..25)
  let usageScore = 25;
  const lastSeenIso = (org.lastActiveAt || org.siteActivity?.updatedAt || org.createdAt || '').slice(0, 10);
  const idleDays = /^\d{4}-\d{2}-\d{2}$/.test(lastSeenIso) ? Math.max(0, diffDaysIst(lastSeenIso, todayIso)) : 0;
  if (idleDays >= 14) {
    usageScore = 5;
    reasonsEn.push(`No activity for ${idleDays} days`);
    reasonsHinglish.push(`${idleDays} दिनों से कोई उपयोग नहीं हुआ`);
  } else if (idleDays >= 7) {
    usageScore = 15;
    reasonsEn.push(`Low activity (${idleDays} days idle)`);
    reasonsHinglish.push(`${idleDays} दिनों से कम उपयोग`);
  } else if (org.monthlyInvoicesCount <= 2) {
    usageScore = 16;
    reasonsEn.push('Very few bills recorded this month');
    reasonsHinglish.push('इस महीने बहुत कम bills बने हैं');
  }

  // 2. Errors & Unsynced Bills (0..25)
  const syncErrors = Math.max(0, org.syncErrorCount ?? 0);
  const unsyncedBills = Math.max(0, org.unsyncedBillsCount ?? 0);
  const tillConflicts = (org.siteActivity?.tills ?? []).filter((t) => t.crossSiteConflict).length;
  let errorScore = 25;
  if (syncErrors >= 5 || unsyncedBills >= 20 || tillConflicts > 0) {
    errorScore = 5;
    reasonsEn.push(`${syncErrors} sync error(s), ${unsyncedBills} unsynced bill(s)`);
    reasonsHinglish.push(`${syncErrors} sync एरर, ${unsyncedBills} अनसिंक्ड bill`);
  } else if (syncErrors > 0 || unsyncedBills >= 5) {
    errorScore = 14;
    reasonsEn.push(`${syncErrors} sync error(s) or ${unsyncedBills} pending bills`);
    reasonsHinglish.push(`${syncErrors} sync एरर या ${unsyncedBills} बाकी bills`);
  }

  // 3. Version Age (0..25)
  const latestMaj = parseMajorVersion(latestAppVersion);
  const siteVers = [
    org.appVersion,
    org.siteActivity?.appVersionBySite?.distributionflow,
    org.siteActivity?.appVersionBySite?.retailflow
  ].filter(Boolean) as string[];
  const bestCustomerMaj = siteVers.length > 0 ? Math.max(...siteVers.map(parseMajorVersion)) : latestMaj;
  const versionLagMajors = Math.max(0, latestMaj - bestCustomerMaj);
  let versionScore = 25;
  if (versionLagMajors >= 5) {
    versionScore = 8;
    reasonsEn.push(`Running older version (v${bestCustomerMaj} vs v${latestMaj})`);
    reasonsHinglish.push(`पुराना वर्ज़न चल रहा है (v${bestCustomerMaj} बनाम v${latestMaj})`);
  } else if (versionLagMajors >= 2) {
    versionScore = 17;
    reasonsEn.push(`Update available (v${bestCustomerMaj} to v${latestMaj})`);
    reasonsHinglish.push(`नया अपडेट बाकी है (v${bestCustomerMaj} से v${latestMaj})`);
  }

  // 4. Payment & Renewal Status (0..25)
  let paymentScore = 25;
  const expDate = org.status === 'TRIAL' ? org.trialEndsAt || org.licenseExpiresAt : org.licenseExpiresAt || org.trialEndsAt;
  const daysToExpiry = expDate ? diffDaysIst(todayIso, expDate) : 30;
  const hasPaidInvoice = invoices.some((i) => i.tenantId === org.tenantId && i.totalAmountINR > 0);

  if (org.status === 'SUSPENDED') {
    paymentScore = 0;
    reasonsEn.push('Account is suspended');
    reasonsHinglish.push('खाता निलंबित (Suspended) है');
  } else if (daysToExpiry < 0) {
    paymentScore = 4;
    reasonsEn.push(`Expired ${Math.abs(daysToExpiry)} day(s) ago`);
    reasonsHinglish.push(`${Math.abs(daysToExpiry)} दिन पहले समाप्त हुआ`);
  } else if (daysToExpiry <= 7) {
    paymentScore = 12;
    reasonsEn.push(org.status === 'TRIAL' ? `Trial ends in ${daysToExpiry} day(s)` : `Renewal due in ${daysToExpiry} day(s)`);
    reasonsHinglish.push(org.status === 'TRIAL' ? `ट्रायल ${daysToExpiry} दिन में समाप्त होगा` : `नवीनीकरण ${daysToExpiry} दिन में बाकी है`);
  } else if (org.status === 'ACTIVE' && org.planId !== 'TRIAL' && !hasPaidInvoice && invoices.length > 0) {
    paymentScore = 20;
  }

  const score = Math.max(0, Math.min(100, usageScore + errorScore + versionScore + paymentScore));
  const status: CustomerHealthReport['status'] = score >= 75 ? 'HEALTHY' : score >= 50 ? 'WATCH' : 'AT_RISK';
  const callPriority: CustomerHealthReport['callPriority'] =
    status === 'AT_RISK' || daysToExpiry <= 5 ? 'HIGH' : status === 'WATCH' || daysToExpiry <= 14 ? 'MEDIUM' : 'LOW';

  return {
    tenantId: org.tenantId,
    companyName: org.companyName,
    score,
    status,
    usageScore,
    errorScore,
    versionScore,
    paymentScore,
    versionLagMajors,
    reasonsEn: reasonsEn.length > 0 ? reasonsEn : ['Running smoothly'],
    reasonsHinglish: reasonsHinglish.length > 0 ? reasonsHinglish : ['सब कुछ सही चल रहा है'],
    callPriority
  };
}

export interface WhoToCallItem {
  org: TenantOrganisation;
  health: CustomerHealthReport;
  whatsappUrlEn: string;
  whatsappUrlHinglish: string;
}

export function buildVendorCallWhatsAppUrl(
  org: TenantOrganisation,
  reason: string,
  lang: AppLanguage = 'hinglish'
): string {
  const digits = normalizeIndianPhoneForLinks(org.ownerPhone || '');
  const isHi = lang === 'hinglish' || lang === 'hi';
  const msg = isHi
    ? `नमस्ते ${org.companyName}, मैं Support टीम से बोल रहा हूँ। आपके अकाउंट (${reason}) में मदद करने के लिए संपर्क किया है — कृपया बताएँ कब बात कर सकते हैं।`
    : `Hello ${org.companyName}, checking in from our Support team regarding ${reason}. Reply here or call us anytime if you need help.`;
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(msg)}`;
}

export function buildWhoToCallThisWeekList(
  organisations: TenantOrganisation[],
  latestAppVersion: string = APP_VERSION_INFO.version,
  invoices: SaasBillingInvoice[] = [],
  todayIso: string = getIstDateIso()
): WhoToCallItem[] {
  return organisations
    .map((org) => {
      const health = computeCustomerHealthScore(org, latestAppVersion, invoices, todayIso);
      return {
        org,
        health,
        whatsappUrlEn: buildVendorCallWhatsAppUrl(org, health.reasonsEn[0], 'en'),
        whatsappUrlHinglish: buildVendorCallWhatsAppUrl(org, health.reasonsHinglish[0], 'hinglish')
      };
    })
    .filter((item) => item.health.callPriority !== 'LOW')
    .sort((a, b) => a.health.score - b.health.score);
}

// ===== (6) FAIR-USE GUARD (SPARK FREE DAILY QUOTA TRACKING & SOFT WARNINGS) =====

export interface TenantFairUseRow {
  tenantId: string;
  companyName: string;
  readsToday: number;
  writesToday: number;
  dailyReadLimit: number;
  dailyWriteLimit: number;
  readPercent: number;
  writePercent: number;
  status: 'SAFE' | 'WARNING_70' | 'CRITICAL_90';
  softWarningEnabled: boolean;
  softWarningActive: boolean;
  softWarningTextEn: string;
  softWarningTextHinglish: string;
}

export interface ProjectFairUseSummary {
  dateIso: string;
  totalReadsToday: number;
  totalWritesToday: number;
  projectReadLimit: number;
  projectWriteLimit: number;
  projectReadPercent: number;
  projectWritePercent: number;
  projectStatus: 'SAFE' | 'WARNING_70' | 'CRITICAL_90';
  rows: TenantFairUseRow[];
}

export function computeFairUseGuardSummary(
  organisations: TenantOrganisation[],
  todayIso: string = getIstDateIso()
): ProjectFairUseSummary {
  const activeCount = Math.max(1, organisations.filter((o) => o.status !== 'SUSPENDED').length);
  const defaultReadShare = Math.max(1_000, Math.floor(SPARK_FREE_DAILY_READS / activeCount));
  const defaultWriteShare = Math.max(500, Math.floor(SPARK_FREE_DAILY_WRITES / activeCount));

  let totalReadsToday = 0;
  let totalWritesToday = 0;

  const rows: TenantFairUseRow[] = organisations.map((org) => {
    const cfg = org.fairUseConfig;
    const dailyReadLimit = Math.max(250, cfg?.dailyReadLimit ?? defaultReadShare);
    const dailyWriteLimit = Math.max(100, cfg?.dailyWriteLimit ?? defaultWriteShare);
    const usage = org.fairUseUsage;
    const readsToday =
      usage && usage.dateIso === todayIso
        ? Math.max(0, usage.readsToday)
        : Math.max(0, Math.round((org.activeUsersCount || 1) * 140 + (org.monthlyInvoicesCount || 0) * 3));
    const writesToday =
      usage && usage.dateIso === todayIso
        ? Math.max(0, usage.writesToday)
        : Math.max(0, Math.round((org.monthlyInvoicesCount || 0) * 0.25 * 3));

    totalReadsToday += readsToday;
    totalWritesToday += writesToday;

    const readPercent = Math.round((readsToday * 100) / dailyReadLimit);
    const writePercent = Math.round((writesToday * 100) / dailyWriteLimit);
    const peak = Math.max(readPercent, writePercent);
    const status: TenantFairUseRow['status'] =
      peak >= FAIR_USE_CRITICAL_PCT ? 'CRITICAL_90' : peak >= FAIR_USE_WARNING_PCT ? 'WARNING_70' : 'SAFE';

    const softWarningEnabled = cfg?.softWarningEnabled ?? true;
    const softWarningActive = softWarningEnabled && peak >= FAIR_USE_WARNING_PCT;
    const softWarningTextEn =
      cfg?.softWarningMessageEn ||
      'Daily free cloud sync share is above 70%, so billing stays local-first and heavy reports should use shorter date filters.';
    const softWarningTextHinglish =
      cfg?.softWarningMessageHinglish ||
      'आज का मुफ़्त क्लाउड कोटा 70% से ऊपर है, इसलिए बिलिंग सामान्य चलती रहेगी और लंबी रिपोर्ट के लिए छोटी तारीख़ चुनें।';

    return {
      tenantId: org.tenantId,
      companyName: org.companyName,
      readsToday,
      writesToday,
      dailyReadLimit,
      dailyWriteLimit,
      readPercent,
      writePercent,
      status,
      softWarningEnabled,
      softWarningActive,
      softWarningTextEn,
      softWarningTextHinglish
    };
  });

  const projectReadPercent = Math.round((totalReadsToday * 100) / SPARK_FREE_DAILY_READS);
  const projectWritePercent = Math.round((totalWritesToday * 100) / SPARK_FREE_DAILY_WRITES);
  const projectPeak = Math.max(projectReadPercent, projectWritePercent);
  const projectStatus: ProjectFairUseSummary['projectStatus'] =
    projectPeak >= FAIR_USE_CRITICAL_PCT ? 'CRITICAL_90' : projectPeak >= FAIR_USE_WARNING_PCT ? 'WARNING_70' : 'SAFE';

  return {
    dateIso: todayIso,
    totalReadsToday,
    totalWritesToday,
    projectReadLimit: SPARK_FREE_DAILY_READS,
    projectWriteLimit: SPARK_FREE_DAILY_WRITES,
    projectReadPercent,
    projectWritePercent,
    projectStatus,
    rows: rows.sort((a, b) => Math.max(b.readPercent, b.writePercent) - Math.max(a.readPercent, a.writePercent))
  };
}

export function applyTenantFairUseLimit(
  org: TenantOrganisation,
  config: Pick<TenantFairUseConfig, 'dailyReadLimit' | 'dailyWriteLimit' | 'softWarningEnabled' | 'softWarningMessageEn' | 'softWarningMessageHinglish'>
): TenantOrganisation {
  return {
    ...org,
    fairUseConfig: {
      dailyReadLimit: Math.max(250, Math.min(SPARK_FREE_DAILY_READS, Math.round(config.dailyReadLimit))),
      dailyWriteLimit: Math.max(100, Math.min(SPARK_FREE_DAILY_WRITES, Math.round(config.dailyWriteLimit))),
      softWarningEnabled: config.softWarningEnabled,
      softWarningMessageEn: config.softWarningMessageEn?.trim() || undefined,
      softWarningMessageHinglish: config.softWarningMessageHinglish?.trim() || undefined,
      updatedAt: getIstDateTimeIso()
    }
  };
}

// ===== (3) 3 ACTION WIZARDS WITH CUSTOMER IMPACT PREVIEW & MANDATORY REASON =====

export interface WizardPreviewResult {
  ok: true;
  updatedOrg: TenantOrganisation;
  previewLinesEn: string[];
  previewLinesHinglish: string[];
  changeField: string;
  oldSummary: string;
  newSummary: string;
}

export function previewGrantProductOrTrialWizard(input: {
  org: TenantOrganisation;
  productId: SuiteProductId;
  trialDays: number;
  reason: string;
  todayIso?: string;
}): WizardPreviewResult | { ok: false; error: string } {
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Please write a short reason (at least 5 characters) before continuing.' };
  }
  const todayIso = input.todayIso || getIstDateIso();
  const days = Math.max(1, Math.min(365, Math.round(input.trialDays)));
  const expiryIso = addDaysIst(todayIso, days);
  const currentEnt = resolveTenantEntitlements(input.org) ?? computeEntitlementsFromLegacyTenant(input.org);
  const masterSwitch = input.productId === 'RETAILFLOW' ? 'PRODUCT_RETAILFLOW' : 'PRODUCT_DISTRIBUTIONFLOW';

  const nextProducts = { ...currentEnt.products, [masterSwitch]: true };
  const nextModules = { ...currentEnt.modules };
  if (input.productId === 'RETAILFLOW') {
    for (const m of RETAIL_MODULE_IDS) nextModules[m] = true;
  } else {
    for (const k of Object.keys(nextModules) as Array<keyof typeof nextModules>) {
      if (getProductForModule(k) === 'DISTRIBUTIONFLOW') nextModules[k] = true;
    }
  }

  const nextCustomerType =
    nextProducts.PRODUCT_DISTRIBUTIONFLOW && nextProducts.PRODUCT_RETAILFLOW
      ? 'BOTH'
      : nextProducts.PRODUCT_RETAILFLOW
        ? 'RETAILER'
        : 'DISTRIBUTOR';

  const updatedOrg: TenantOrganisation = {
    ...input.org,
    customerType: nextCustomerType,
    status: input.org.status === 'SUSPENDED' ? 'TRIAL' : input.org.status,
    trialEndsAt: input.org.status === 'TRIAL' ? expiryIso : input.org.trialEndsAt,
    accessExpiresAtMs: Math.max(input.org.accessExpiresAtMs ?? 0, parseIstDateEndMs(expiryIso)),
    lastOverrideReason: cleanReason,
    entitlements: {
      ...currentEnt,
      products: nextProducts,
      modules: nextModules,
      expiryDate: expiryIso,
      expiryAtMs: Math.max(currentEnt.expiryAtMs ?? 0, parseIstDateEndMs(expiryIso)),
      resolvedAt: getIstDateTimeIso()
    }
  };

  const beforeProds = getEnabledProductsForTenant(input.org).join(', ') || 'None';
  const afterProds = getEnabledProductsForTenant(updatedOrg).join(', ');
  const pLabel = input.productId === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow';

  return {
    ok: true,
    updatedOrg,
    changeField: `grant_${input.productId.toLowerCase()}`,
    oldSummary: `Products: ${beforeProds}`,
    newSummary: `Products: ${afterProds} (+${days}d until ${expiryIso})`,
    previewLinesEn: [
      `Customer gains full access to ${pLabel} immediately.`,
      `Active products change: ${beforeProds} -> ${afterProds}.`,
      `Access / trial extended for ${days} days (until ${expiryIso}).`
    ],
    previewLinesHinglish: [
      `ग्राहक को ${pLabel} तुरंत चालू हो जाएगा।`,
      `चालू प्रोडक्ट: ${beforeProds} से ${afterProds}।`,
      `एक्सेस / ट्रायल ${days} दिन के लिए (${expiryIso} तक) बढ़ेगा।`
    ]
  };
}

export function previewChangePlanWizard(input: {
  org: TenantOrganisation;
  targetPlanId: SubscriptionPlanId;
  reason: string;
  effectivePlans: Record<SubscriptionPlanId, SubscriptionPlan>;
  todayIso?: string;
}): WizardPreviewResult | { ok: false; error: string } {
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Please write a short reason (at least 5 characters) before changing plan.' };
  }
  const oldPlan = input.effectivePlans[input.org.planId];
  const newPlan = input.effectivePlans[input.targetPlanId];
  if (!newPlan) return { ok: false, error: 'Selected plan was not found.' };

  const todayIso = input.todayIso || getIstDateIso();
  const baseUpdated: TenantOrganisation = {
    ...input.org,
    planId: input.targetPlanId,
    status: input.targetPlanId === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
    lastOverrideReason: cleanReason
  };
  const updatedOrg: TenantOrganisation = {
    ...baseUpdated,
    entitlements: computeEntitlementsFromLegacyTenant(baseUpdated, input.effectivePlans, todayIso)
  };

  return {
    ok: true,
    updatedOrg,
    changeField: 'planId',
    oldSummary: `${input.org.planId} (₹${oldPlan?.monthlyPriceINR ?? 0}/mo)`,
    newSummary: `${input.targetPlanId} (₹${newPlan.monthlyPriceINR}/mo)`,
    previewLinesEn: [
      `Plan changes from ${oldPlan?.name || input.org.planId} to ${newPlan.name}.`,
      `Monthly price: ₹${oldPlan?.monthlyPriceINR ?? 0} -> ₹${newPlan.monthlyPriceINR}.`,
      `User limit: ${oldPlan?.maxUsers ?? 0} -> ${newPlan.maxUsers}; Monthly bills limit: ${oldPlan?.maxMonthlyInvoices ?? 0} -> ${newPlan.maxMonthlyInvoices}.`
    ],
    previewLinesHinglish: [
      `प्लान ${oldPlan?.name || input.org.planId} से ${newPlan.name} हो जाएगा।`,
      `मासिक दाम: ₹${oldPlan?.monthlyPriceINR ?? 0} से ₹${newPlan.monthlyPriceINR}।`,
      `यूज़र सीमा: ${oldPlan?.maxUsers ?? 0} से ${newPlan.maxUsers}; मासिक बिल सीमा: ${oldPlan?.maxMonthlyInvoices ?? 0} से ${newPlan.maxMonthlyInvoices}।`
    ]
  };
}

export function previewSuspendOrReactivateWizard(input: {
  org: TenantOrganisation;
  nextStatus: 'SUSPENDED' | 'ACTIVE';
  reason: string;
}): WizardPreviewResult | { ok: false; error: string } {
  const cleanReason = (input.reason || '').trim();
  if (cleanReason.length < 5) {
    return { ok: false, error: 'Please write a short reason (at least 5 characters) before changing account status.' };
  }
  const updatedOrg: TenantOrganisation = {
    ...input.org,
    status: input.nextStatus,
    suspendedReason: input.nextStatus === 'SUSPENDED' ? cleanReason : undefined,
    lastOverrideReason: cleanReason
  };
  const suspending = input.nextStatus === 'SUSPENDED';
  return {
    ok: true,
    updatedOrg,
    changeField: 'status',
    oldSummary: input.org.status,
    newSummary: input.nextStatus,
    previewLinesEn: suspending
      ? [
          `${input.org.companyName} will be locked out of cloud writes until reactivated.`,
          'All existing bills, stock, and backup exports remain safely preserved.'
        ]
      : [
          `${input.org.companyName} will regain full workspace access immediately.`,
          'Suspension lock and reason banner are cleared.'
        ],
    previewLinesHinglish: suspending
      ? [
          `${input.org.companyName} का क्लाउड एक्सेस दोबारा चालू करने तक बंद रहेगा।`,
          'सारे पुराने bills, स्टॉक और बैकअप पूरी तरह सुरक्षित रहेंगे।'
        ]
      : [
          `${input.org.companyName} का अकाउंट तुरंत दोबारा चालू हो जाएगा।`,
          'सस्पेंशन लॉक हटा दिया जाएगा।'
        ]
  };
}

// ===== (4) SAFETY: 10-MINUTE UNDO STACK & SECOND VENDOR-ADMIN APPROVAL =====

export interface VendorUndoRecord {
  id: string;
  labelEn: string;
  labelHinglish: string;
  targetType: 'TENANT' | 'PLATFORM_CONFIG';
  previousTenant?: TenantOrganisation;
  previousPlatformConfig?: PlatformCommercialConfig;
  createdAtMs: number;
  expiresAtMs: number;
}

const memoryVendorUndo: VendorUndoRecord[] = [];

export function loadActiveVendorUndoRecords(nowMs: number = Date.now()): VendorUndoRecord[] {
  let list: VendorUndoRecord[] = [...memoryVendorUndo];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(VENDOR_UNDO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VendorUndoRecord[];
        if (Array.isArray(parsed)) list = parsed;
      }
    }
  } catch { /* fallback */ }
  return list.filter((item) => item.expiresAtMs > nowMs);
}

function saveVendorUndoList(list: VendorUndoRecord[]): void {
  memoryVendorUndo.length = 0;
  memoryVendorUndo.push(...list);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(VENDOR_UNDO_STORAGE_KEY, JSON.stringify(list));
    }
  } catch { /* ignore */ }
}

export function pushVendorUndoSnapshot(input: {
  labelEn: string;
  labelHinglish: string;
  targetType: 'TENANT' | 'PLATFORM_CONFIG';
  previousTenant?: TenantOrganisation;
  previousPlatformConfig?: PlatformCommercialConfig;
  nowMs?: number;
}): VendorUndoRecord {
  const nowMs = input.nowMs ?? Date.now();
  const rec: VendorUndoRecord = {
    id: generateDocumentId('vundo'),
    labelEn: input.labelEn,
    labelHinglish: input.labelHinglish,
    targetType: input.targetType,
    previousTenant: input.previousTenant ? JSON.parse(JSON.stringify(input.previousTenant)) : undefined,
    previousPlatformConfig: input.previousPlatformConfig ? JSON.parse(JSON.stringify(input.previousPlatformConfig)) : undefined,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + VENDOR_UNDO_WINDOW_MS
  };
  const next = [rec, ...loadActiveVendorUndoRecords(nowMs)].slice(0, 10);
  saveVendorUndoList(next);
  return rec;
}

export function consumeVendorUndoSnapshot(id: string, nowMs: number = Date.now()): VendorUndoRecord | null {
  const active = loadActiveVendorUndoRecords(nowMs);
  const hit = active.find((r) => r.id === id) ?? null;
  saveVendorUndoList(active.filter((r) => r.id !== id));
  return hit;
}

export function clearVendorUndoForTests(): void {
  saveVendorUndoList([]);
}

export function createSecondAdminApprovalRequest(input: {
  actionType: RiskyApprovalActionType;
  title: string;
  summary: string;
  targetId: string;
  targetName: string;
  reason: string;
  requestedByUid: string;
  requestedByName: string;
  requestedByRole: VendorRole;
  payload?: Record<string, unknown>;
}): { ok: true; approval: VendorSecondAdminApproval } | { ok: false; error: string } {
  if (input.requestedByRole !== 'vendor_super_admin' && input.requestedByRole !== 'vendor_commercial') {
    return { ok: false, error: 'Only Vendor Super-Admin or Commercial Admin can request this high-risk action.' };
  }
  if ((input.reason || '').trim().length < 5) {
    return { ok: false, error: 'Please write a clear reason (at least 5 characters) for the second vendor admin.' };
  }
  return {
    ok: true,
    approval: {
      id: generateDocumentId('vappr'),
      actionType: input.actionType,
      title: input.title,
      summary: input.summary,
      targetId: input.targetId,
      targetName: input.targetName,
      reason: input.reason.trim(),
      requestedByUid: input.requestedByUid,
      requestedByName: input.requestedByName,
      requestedByRole: input.requestedByRole,
      requestedAt: getIstDateTimeIso(),
      status: 'PENDING',
      payload: input.payload
    }
  };
}

export function decideSecondAdminApproval(input: {
  approval: VendorSecondAdminApproval;
  approverUid: string;
  approverName: string;
  approverRole: VendorRole;
  decision: 'APPROVED' | 'REJECTED';
  note?: string;
}): { ok: true; updated: VendorSecondAdminApproval } | { ok: false; error: string } {
  if (input.approval.status !== 'PENDING') {
    return { ok: false, error: 'This request has already been decided.' };
  }
  if (input.approverRole !== 'vendor_super_admin' && input.approverRole !== 'vendor_commercial') {
    return { ok: false, error: 'Only a Vendor Super-Admin or Commercial Admin can approve this request.' };
  }
  if (input.approverUid === input.approval.requestedByUid) {
    return { ok: false, error: 'A different second vendor admin must approve this risky change (self-approval is blocked).' };
  }
  return {
    ok: true,
    updated: {
      ...input.approval,
      status: input.decision,
      secondAdminUid: input.approverUid,
      secondAdminName: input.approverName,
      secondAdminRole: input.approverRole,
      decidedAt: getIstDateTimeIso(),
      decisionNote: (input.note || '').trim() || undefined
    }
  };
}

// ===== (7) RENEWALS CALENDAR & SIMPLE REVENUE / GST LEDGER =====

export interface RenewalCalendarEntry {
  tenantId: string;
  companyName: string;
  planId: SubscriptionPlanId;
  status: TenantOrganisation['status'];
  renewalDate: string;
  daysUntilRenewal: number;
  bucket: 'OVERDUE' | 'NEXT_7_DAYS' | 'NEXT_30_DAYS' | 'LATER';
  whatsappUrl: string;
}

export function buildRenewalsCalendar(
  organisations: TenantOrganisation[],
  todayIso: string = getIstDateIso(),
  lang: AppLanguage = 'hinglish'
): RenewalCalendarEntry[] {
  return organisations
    .map((org) => {
      const renewalDate =
        (org.status === 'TRIAL' ? org.trialEndsAt || org.licenseExpiresAt : org.licenseExpiresAt || org.trialEndsAt) ||
        addDaysIst(todayIso, 30);
      const daysUntilRenewal = diffDaysIst(todayIso, renewalDate);
      const bucket: RenewalCalendarEntry['bucket'] =
        daysUntilRenewal < 0
          ? 'OVERDUE'
          : daysUntilRenewal <= 7
            ? 'NEXT_7_DAYS'
            : daysUntilRenewal <= 30
              ? 'NEXT_30_DAYS'
              : 'LATER';
      return {
        tenantId: org.tenantId,
        companyName: org.companyName,
        planId: org.planId,
        status: org.status,
        renewalDate,
        daysUntilRenewal,
        bucket,
        whatsappUrl: buildVendorCallWhatsAppUrl(org, `renewal on ${renewalDate}`, lang)
      };
    })
    .sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal);
}

export interface SimpleRevenueGstLedgerSummary {
  totalTaxableINR: number;
  totalGstINR: number;
  totalCollectedINR: number;
  monthTaxableINR: number;
  monthGstINR: number;
  monthCollectedINR: number;
  invoiceCount: number;
}

export function buildSimpleRevenueGstLedger(
  invoices: SaasBillingInvoice[],
  monthIso: string = getIstDateIso().slice(0, 7)
): SimpleRevenueGstLedgerSummary {
  const sum = (list: SaasBillingInvoice[], pick: (i: SaasBillingInvoice) => number) =>
    Math.round(list.reduce((s, i) => s + (pick(i) || 0), 0) * 100) / 100;
  const monthList = invoices.filter((i) => (i.paidDate || '').startsWith(monthIso));
  return {
    totalTaxableINR: sum(invoices, (i) => i.baseAmountINR),
    totalGstINR: sum(invoices, (i) => i.gstAmountINR),
    totalCollectedINR: sum(invoices, (i) => i.totalAmountINR),
    monthTaxableINR: sum(monthList, (i) => i.baseAmountINR),
    monthGstINR: sum(monthList, (i) => i.gstAmountINR),
    monthCollectedINR: sum(monthList, (i) => i.totalAmountINR),
    invoiceCount: invoices.length
  };
}

// ===== (8) SUPPORT TOOLS: HELP DIAGNOSTICS PARSER, TARGETED ANNOUNCEMENTS & SCHEDULED MAINTENANCE =====

export interface ParsedCustomerDiagnostics {
  valid: boolean;
  activeProduct: string;
  enabledProducts: string;
  appVersion: string;
  buildDate: string;
  buildId: string;
  plan: string;
  enabledModulesCount: string;
  lockedModulesCount: string;
  lastSync: string;
  network: string;
  offlineQueueSize: number;
  language: string;
  client: string;
  alertsEn: string[];
  alertsHinglish: string[];
}

export function parseCustomerHelpDiagnostics(rawText: string, latestVersion: string = APP_VERSION_INFO.version): ParsedCustomerDiagnostics {
  const lines = (rawText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const map = new Map<string, string>();
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      map.set(line.slice(0, idx).trim().toLowerCase(), line.slice(idx + 1).trim());
    }
  }
  const appVersion = map.get('app version') || '';
  const offlineQueueSize = Number.parseInt(map.get('offline queue size') || '0', 10) || 0;
  const network = map.get('network') || 'Unknown';
  const valid = Boolean(appVersion || map.get('active product') || map.get('plan'));

  const alertsEn: string[] = [];
  const alertsHinglish: string[] = [];
  if (appVersion && parseMajorVersion(latestVersion) - parseMajorVersion(appVersion) >= 2) {
    alertsEn.push(`App version (${appVersion}) is behind latest (${latestVersion}) — ask customer to refresh online.`);
    alertsHinglish.push(`ऐप वर्ज़न (${appVersion}) पुराना है — ग्राहक को ऑनलाइन रिफ्रेश करने कहें।`);
  }
  if (offlineQueueSize > 0) {
    alertsEn.push(`${offlineQueueSize} unsynced offline item(s) waiting on device.`);
    alertsHinglish.push(`डिवाइस पर ${offlineQueueSize} ऑफ़लाइन एंट्री सिंक होने बाकी हैं।`);
  }
  if (network.toLowerCase() === 'offline') {
    alertsEn.push('Customer device was offline when diagnostics were copied.');
    alertsHinglish.push('डायग्नोस्टिक्स कॉपी करते समय डिवाइस ऑफ़लाइन था।');
  }

  return {
    valid,
    activeProduct: map.get('active product') || '—',
    enabledProducts: map.get('enabled products') || '—',
    appVersion: appVersion || '—',
    buildDate: map.get('build date') || '—',
    buildId: map.get('build id') || '—',
    plan: map.get('plan') || '—',
    enabledModulesCount: Array.from(map.entries()).find(([k]) => k.startsWith('enabled modules'))?.[1] || '—',
    lockedModulesCount: Array.from(map.entries()).find(([k]) => k.startsWith('locked modules'))?.[1] || '—',
    lastSync: map.get('last sync') || '—',
    network,
    offlineQueueSize,
    language: map.get('language') || '—',
    client: map.get('client') || '—',
    alertsEn,
    alertsHinglish
  };
}

export function createTargetedAnnouncementRecord(input: {
  titleEn: string;
  titleHinglish?: string;
  messageEn: string;
  messageHinglish?: string;
  targetTenantIds: string[];
  createdByName: string;
  expiresAt?: string;
}): { ok: true; announcement: VendorTargetedAnnouncement } | { ok: false; error: string } {
  if ((input.messageEn || '').trim().length < 5) {
    return { ok: false, error: 'Please write an announcement message (at least 5 characters).' };
  }
  if (!input.targetTenantIds || input.targetTenantIds.length === 0) {
    return { ok: false, error: 'Choose at least one customer (or All Customers).' };
  }
  return {
    ok: true,
    announcement: {
      id: generateDocumentId('vann'),
      titleEn: (input.titleEn || '').trim() || 'Important Notice',
      titleHinglish: (input.titleHinglish || '').trim() || 'ज़रूरी सूचना',
      messageEn: input.messageEn.trim(),
      messageHinglish: (input.messageHinglish || '').trim() || input.messageEn.trim(),
      targetTenantIds: Array.from(new Set(input.targetTenantIds)),
      createdByName: input.createdByName,
      createdAt: getIstDateTimeIso(),
      expiresAt: input.expiresAt
    }
  };
}

export function createScheduledMaintenanceNotice(input: {
  startIst: string;
  endIst: string;
  messageEn: string;
  messageHinglish?: string;
  scheduledByName: string;
  active?: boolean;
}): { ok: true; notice: ScheduledMaintenanceNotice } | { ok: false; error: string } {
  if (!input.startIst.trim() || !input.endIst.trim()) {
    return { ok: false, error: 'Please select both start and end times in India time (IST).' };
  }
  if ((input.messageEn || '').trim().length < 5) {
    return { ok: false, error: 'Please enter a plain maintenance message for customers.' };
  }
  return {
    ok: true,
    notice: {
      id: generateDocumentId('vmaint'),
      startIst: input.startIst.trim(),
      endIst: input.endIst.trim(),
      messageEn: input.messageEn.trim(),
      messageHinglish: (input.messageHinglish || '').trim() || 'निर्धारित मेंटेनेंस के समय ऑफ़लाइन बिलिंग सामान्य चलती रहेगी।',
      active: input.active !== false,
      scheduledByName: input.scheduledByName,
      updatedAt: getIstDateTimeIso()
    }
  };
}

// ===== (9) GLOBAL SEARCH ACROSS 5 SECTIONS =====

export function filterVendorOrganisationsByQuery(
  organisations: TenantOrganisation[],
  rawQuery: string
): TenantOrganisation[] {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return organisations;
  return organisations.filter((o) =>
    `${o.companyName} ${o.tenantId} ${o.ownerEmail} ${o.ownerPhone || ''} ${o.gstin} ${o.planId} ${o.status} ${o.customerType || ''}`
      .toLowerCase()
      .includes(q)
  );
}

export function filterVendorTicketsByQuery(
  tickets: VendorSupportTicket[],
  rawQuery: string
): VendorSupportTicket[] {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return tickets;
  return tickets.filter((t) =>
    `${t.ticketNumber} ${t.companyName} ${t.subject} ${t.category} ${t.status} ${t.reporterName}`
      .toLowerCase()
      .includes(q)
  );
}

export function filterVendorLeadsByQuery(
  leads: VendorLead[],
  rawQuery: string
): VendorLead[] {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return leads;
  return leads.filter((l) =>
    `${l.companyName} ${l.contactName} ${l.phone} ${l.city} ${l.stage}`
      .toLowerCase()
      .includes(q)
  );
}
