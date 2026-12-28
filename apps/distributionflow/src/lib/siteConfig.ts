import type { HostedSiteId, RetailTill, SuiteProductId, TenantOrganisation } from '../types/domain';
import { PRODUCT_BUILD_MODE, type ProductBuildMode } from './productBuildMode';
import { isProductEntitled } from './entitlementsEngine';

export const DEFAULT_DISTRIBUTIONFLOW_SITE_URL = 'https://distributionflow-erp.pages.dev';
export const DEFAULT_RETAILFLOW_SITE_URL = 'https://retailflow-erp.pages.dev';

export const DISTRIBUTIONFLOW_SITE_URL: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_DISTRIBUTIONFLOW_SITE_URL) ||
  DEFAULT_DISTRIBUTIONFLOW_SITE_URL;

export const RETAILFLOW_SITE_URL: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_RETAILFLOW_SITE_URL) ||
  DEFAULT_RETAILFLOW_SITE_URL;

/** Exact domains to add under Firebase Console -> Authentication -> Settings -> Authorized domains. */
export const FIREBASE_AUTHORIZED_DOMAINS_LIST: readonly string[] = [
  'distributionflow-erp.pages.dev',
  'retailflow-erp.pages.dev',
  'localhost',
  '127.0.0.1'
] as const;

export interface SiteBrandIdentity {
  siteId: HostedSiteId;
  productId: SuiteProductId;
  appName: string;
  installName: string;
  shortName: string;
  taglineEn: string;
  taglineHinglish: string;
  siteUrl: string;
  hostLabel: string;
  themeColor: string;
  backgroundColor: string;
  logoSvg: string;
  icon192: string;
  icon512: string;
  startUrl: string;
  scope: string;
  accentBgClass: string;
  accentTextClass: string;
  primaryBtnClass: string;
}

export const SITE_BRAND_CONFIGS: Record<HostedSiteId, SiteBrandIdentity> = {
  distributionflow: {
    siteId: 'distributionflow',
    productId: 'DISTRIBUTIONFLOW',
    appName: 'DistributionFlow-ERP',
    installName: 'DistributionFlow',
    shortName: 'DistFlow-ERP',
    taglineEn: 'Enterprise Indian Distribution Management ERP',
    taglineHinglish: 'आसान Indian Distribution & GST Billing ERP',
    siteUrl: DISTRIBUTIONFLOW_SITE_URL,
    hostLabel: DISTRIBUTIONFLOW_SITE_URL.replace(/^https?:\/\//, ''),
    themeColor: '#0f172a',
    backgroundColor: '#f8fafc',
    logoSvg: '/pwa-192x192.png',
    icon192: '/pwa-192x192.png',
    icon512: '/pwa-512x512.png',
    startUrl: '/?source=distflow_pwa',
    scope: '/',
    accentBgClass: 'bg-indigo-600',
    accentTextClass: 'text-indigo-700',
    primaryBtnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white'
  },
  retailflow: {
    siteId: 'retailflow',
    productId: 'RETAILFLOW',
    appName: 'RetailFlow',
    installName: 'RetailFlow',
    shortName: 'RetailFlow',
    taglineEn: 'Fast Offline-First Indian Retail POS & Shop Billing',
    taglineHinglish: 'दुकान के लिए तेज़ ऑफ़लाइन POS, बिलिंग व UPI QR ऐप',
    siteUrl: RETAILFLOW_SITE_URL,
    hostLabel: RETAILFLOW_SITE_URL.replace(/^https?:\/\//, ''),
    themeColor: '#047857',
    backgroundColor: '#ecfdf5',
    logoSvg: '/retailflow-logo.svg',
    icon192: '/retailflow-192x192.png',
    icon512: '/retailflow-512x512.png',
    startUrl: '/?source=retailflow_pwa',
    scope: '/',
    accentBgClass: 'bg-emerald-700',
    accentTextClass: 'text-emerald-800',
    primaryBtnClass: 'bg-emerald-700 hover:bg-emerald-800 text-white'
  }
};

export function normalizeOrigin(urlOrOrigin: string): string {
  return (urlOrOrigin || '').trim().replace(/\/+$/, '').toLowerCase();
}

export function getCurrentSiteId(
  modeOverride?: ProductBuildMode,
  hostnameOverride?: string
): HostedSiteId {
  const mode = modeOverride ?? PRODUCT_BUILD_MODE;
  if (mode === 'retailflow') return 'retailflow';
  if (mode === 'distributionflow') return 'distributionflow';
  const host = (
    hostnameOverride ??
    (typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '')
  ).toLowerCase();
  if (host.includes('retailflow')) return 'retailflow';
  return 'distributionflow';
}

export function getCurrentSiteOrigin(modeOverride?: ProductBuildMode): string {
  if (typeof window !== 'undefined' && window.location?.origin && !window.location.origin.startsWith('http://localhost:3000')) {
    if (window.location.origin !== 'null') return normalizeOrigin(window.location.origin);
  }
  return getCurrentSiteId(modeOverride) === 'retailflow'
    ? RETAILFLOW_SITE_URL
    : DISTRIBUTIONFLOW_SITE_URL;
}

export function getCurrentSiteBrand(modeOverride?: ProductBuildMode, hostnameOverride?: string): SiteBrandIdentity {
  return SITE_BRAND_CONFIGS[getCurrentSiteId(modeOverride, hostnameOverride)];
}

export function getOtherSiteBrand(modeOverride?: ProductBuildMode, hostnameOverride?: string): SiteBrandIdentity {
  const cur = getCurrentSiteId(modeOverride, hostnameOverride);
  return SITE_BRAND_CONFIGS[cur === 'retailflow' ? 'distributionflow' : 'retailflow'];
}

export function getSiteUrlForProduct(productId: SuiteProductId): string {
  return productId === 'RETAILFLOW' ? RETAILFLOW_SITE_URL : DISTRIBUTIONFLOW_SITE_URL;
}

/**
 * Resolves the public origin that hosts `/pay.html` and `/shop.html`.
 * Always defaults to the dedicated RetailFlow site (`https://retailflow-erp.pages.dev`)
 * unless an explicit `hostedOrigin` is passed by the caller or test.
 */
export function getRetailPublicOrigin(explicitOrigin?: string): string {
  if (explicitOrigin && explicitOrigin.trim()) {
    return explicitOrigin.trim().replace(/\/+$/, '');
  }
  return RETAILFLOW_SITE_URL.replace(/\/+$/, '');
}

export type RetailSiteLandingDecision =
  | 'RETAILFLOW_DIRECT'
  | 'SUITE_HOME_BOTH'
  | 'RETAILFLOW_LOCKED';

/**
 * Decides what the RetailFlow site (`retailflow-erp.pages.dev`) opens to after sign-in:
 * - Vendor (`isSuperAdmin`) or customer with BOTH products -> Suite Home with both cards & cross-site links.
 * - Customer with RetailFlow enabled (and NOT DistributionFlow) -> Straight to RetailFlow Counter POS!
 * - Customer WITHOUT RetailFlow enabled -> Locked card with "Ask vendor to enable"!
 */
export function resolveRetailSiteLanding(input: {
  currentTenantOrg: TenantOrganisation | null;
  isSuperAdmin: boolean;
  demoMode?: boolean;
}): {
  decision: RetailSiteLandingDecision;
  hasRetailFlow: boolean;
  hasDistributionFlow: boolean;
} {
  if (input.isSuperAdmin) {
    return { decision: 'SUITE_HOME_BOTH', hasRetailFlow: true, hasDistributionFlow: true };
  }
  if (input.demoMode && !input.currentTenantOrg) {
    return { decision: 'RETAILFLOW_DIRECT', hasRetailFlow: true, hasDistributionFlow: false };
  }
  const hasRetailFlow = isProductEntitled(input.currentTenantOrg, 'RETAILFLOW');
  const hasDistributionFlow = isProductEntitled(input.currentTenantOrg, 'DISTRIBUTIONFLOW');

  if (!hasRetailFlow) {
    return { decision: 'RETAILFLOW_LOCKED', hasRetailFlow: false, hasDistributionFlow };
  }
  if (hasDistributionFlow) {
    return { decision: 'SUITE_HOME_BOTH', hasRetailFlow: true, hasDistributionFlow: true };
  }
  return { decision: 'RETAILFLOW_DIRECT', hasRetailFlow: true, hasDistributionFlow: false };
}

export interface CrossSiteTillWarning {
  hasConflict: boolean;
  tillName: string;
  expectedSiteOrigin: string;
  currentSiteOrigin: string;
  messageEn: string;
  messageHinglish: string;
}

/**
 * Detects when the same registered till is opened on a DIFFERENT website origin
 * (e.g. registered on `retailflow-erp.pages.dev` and later opened on `distributionflow-erp.pages.dev`).
 * Offline IndexedDB data is isolated per browser origin, so a till must stay on ONE site!
 */
export function detectCrossSiteTillConflict(
  till: Pick<RetailTill, 'name' | 'seriesPrefix' | 'boundSiteOrigin' | 'boundSiteId' | 'lastUsedSiteOrigin'> | null | undefined,
  currentOrigin?: string
): CrossSiteTillWarning | null {
  if (!till) return null;
  const bound = normalizeOrigin(till.boundSiteOrigin || till.lastUsedSiteOrigin || '');
  if (!bound) return null;

  const cur = normalizeOrigin(currentOrigin || getCurrentSiteOrigin());
  if (!cur || bound === cur) return null;

  const expectedHost = bound.replace(/^https?:\/\//, '');
  const currentHost = cur.replace(/^https?:\/\//, '');
  return {
    hasConflict: true,
    tillName: till.name,
    expectedSiteOrigin: bound,
    currentSiteOrigin: cur,
    messageEn: `Warning: Till "${till.name}" (${till.seriesPrefix}) belongs to ${expectedHost}, not ${currentHost}. Offline bills are stored per site, so keep this till on ${expectedHost} to avoid split offline data.`,
    messageHinglish: `चेतावनी: Till "${till.name}" (${till.seriesPrefix}) ${expectedHost} पर रजिस्टर है, ${currentHost} पर नहीं। ऑफ़लाइन बिल हर वेबसाइट पर अलग सेव होते हैं, इसलिए इस Till को हमेशा ${expectedHost} पर ही चलाएँ।`
  };
}
