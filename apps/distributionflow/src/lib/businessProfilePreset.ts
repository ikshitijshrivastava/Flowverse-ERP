import { AppLanguage, UserRole } from '../types/domain';
import { AppTabId } from './helpIndex';
import { isOwnerLevelRole } from './rbac';

export type BusinessProfileId =
  | 'SMALL_SHOP'
  | 'DISTRIBUTOR_FIELD'
  | 'MULTI_BRANCH';

export interface BusinessProfileConfig {
  profile: BusinessProfileId;
  showEverything: boolean;
  chosenByUser: boolean;
}

export interface BusinessProfileMeta {
  id: BusinessProfileId;
  titleEn: string;
  titleHinglish: string;
  taglineEn: string;
  taglineHinglish: string;
  teamHintEn: string;
  teamHintHinglish: string;
  enabledTabs: readonly AppTabId[];
}

export const BUSINESS_PROFILES: readonly BusinessProfileMeta[] = [
  {
    id: 'SMALL_SHOP',
    titleEn: 'Small shop',
    titleHinglish: 'छोटी दुकान (Small shop)',
    taglineEn: 'Fast billing, buy bills, stock, cash/UPI collection, day close & basic reports.',
    taglineHinglish: 'तेज़ GST bill, खरीद bill, stock, cash/UPI वसूली, Day Close और ज़रूरी reports।',
    teamHintEn: 'Best for 1–3 people at the counter',
    teamHintHinglish: '1–3 लोगों के काउंटर के लिए सबसे बढ़िया',
    enabledTabs: [
      'dashboard',
      'billing',
      'procurement',
      'inventory',
      'collections',
      'dayClose',
      'ledger',
      'masters',
      'analytics',
      'settings',
      'help'
    ]
  },
  {
    id: 'DISTRIBUTOR_FIELD',
    titleEn: 'Distributor with field staff',
    titleHinglish: 'फील्ड स्टाफ़ के साथ डिस्ट्रीब्यूटर (Distributor with field staff)',
    taglineEn: 'Adds sales reps (FOS), beat plans, van delivery POD, orders, schemes, supplier dues & stock count.',
    taglineHinglish: 'छोटी दुकान के सभी फीचर + Field staff (FOS), Beat, Van delivery, Orders, Schemes और Stock गिनती।',
    teamHintEn: 'Best for a 4–15 person FMCG distributor',
    teamHintHinglish: '4–15 लोगों के डिस्ट्रीब्यूटर के लिए सबसे बढ़िया',
    enabledTabs: [
      'dashboard',
      'billing',
      'orders',
      'schemes',
      'procurement',
      'payables',
      'inventory',
      'stockAudit',
      'collections',
      'dayClose',
      'ledger',
      'cashbook',
      'sfa',
      'delivery',
      'analytics',
      'masters',
      'exceptions',
      'team',
      'settings',
      'help'
    ]
  },
  {
    id: 'MULTI_BRANCH',
    titleEn: 'Multi-branch',
    titleHinglish: 'कई गोदाम / ब्रांच (Multi-branch)',
    taglineEn: 'Full suite: multi-warehouse transfers, double-entry books, Tally/GST exports, principal claims & audit logs.',
    taglineHinglish: 'सभी फीचर: कई गोदाम, P&L और Accounts, Tally/GST Export, Company Claims और Audit लॉग।',
    teamHintEn: 'Best for multi-depot & principal-connected networks',
    teamHintHinglish: 'कई गोदाम और बड़ी टीम के लिए पूरा पैक',
    enabledTabs: [
      'dashboard',
      'billing',
      'orders',
      'schemes',
      'procurement',
      'payables',
      'inventory',
      'stockAudit',
      'collections',
      'dayClose',
      'ledger',
      'cashbook',
      'accounting',
      'sfa',
      'delivery',
      'analytics',
      'erp',
      'principal',
      'masters',
      'exceptions',
      'team',
      'settings',
      'saas',
      'audit',
      'help',
      'ownerConsole'
    ]
  }
] as const;

const PROFILE_STORAGE_PREFIX = 'distflow_biz_profile_v41_';

export function getBusinessProfileMeta(id: BusinessProfileId): BusinessProfileMeta {
  return BUSINESS_PROFILES.find((p) => p.id === id) ?? BUSINESS_PROFILES[1];
}

export function loadBusinessProfileConfig(tenantId: string): BusinessProfileConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { profile: 'DISTRIBUTOR_FIELD', showEverything: false, chosenByUser: false };
    }
    const raw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${tenantId || 'guest'}`);
    if (!raw) {
      return { profile: 'DISTRIBUTOR_FIELD', showEverything: false, chosenByUser: false };
    }
    const parsed = JSON.parse(raw) as Partial<BusinessProfileConfig>;
    const validId: BusinessProfileId =
      parsed.profile === 'SMALL_SHOP' ||
      parsed.profile === 'DISTRIBUTOR_FIELD' ||
      parsed.profile === 'MULTI_BRANCH'
        ? parsed.profile
        : 'DISTRIBUTOR_FIELD';
    return {
      profile: validId,
      showEverything: Boolean(parsed.showEverything),
      chosenByUser: Boolean(parsed.chosenByUser)
    };
  } catch {
    return { profile: 'DISTRIBUTOR_FIELD', showEverything: false, chosenByUser: false };
  }
}

export function saveBusinessProfileConfig(tenantId: string, config: BusinessProfileConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${PROFILE_STORAGE_PREFIX}${tenantId || 'guest'}`, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function shouldPromptBusinessProfileOnFirstRun(input: {
  tenantId: string;
  role: UserRole;
  isSuperAdmin: boolean;
  recordingMode: boolean;
}): boolean {
  if (input.isSuperAdmin || input.recordingMode) return false;
  if (!isOwnerLevelRole(input.role)) return false;
  const saved = loadBusinessProfileConfig(input.tenantId);
  return !saved.chosenByUser;
}

export function getAllowedTabsForBusinessProfile(
  config: BusinessProfileConfig
): Set<AppTabId> | null {
  if (config.showEverything || config.profile === 'MULTI_BRANCH') {
    return null; // null means no preset filtering — show everything user's role & plan allow
  }
  const meta = getBusinessProfileMeta(config.profile);
  return new Set<AppTabId>(meta.enabledTabs);
}

/**
 * Plain-English & Devanagari Hinglish friendly screen names that replace confusing ERP jargon
 * inside the 7-group More menu (Sell, Buy, Stock, Money, Field, Reports, Settings).
 */
export const FRIENDLY_SCREEN_NAMES: Record<AppTabId, { en: string; hinglish: string }> = {
  dashboard: { en: 'Home', hinglish: 'Home' },
  billing: { en: 'Sell & Bills', hinglish: 'Sell और GST Bill' },
  orders: { en: 'Customer Orders', hinglish: 'Customer Orders' },
  schemes: { en: 'Offers & Schemes', hinglish: 'Offers और Schemes' },
  procurement: { en: 'Buy Bills & GRN', hinglish: 'खरीद Bill (GRN)' },
  payables: { en: 'Supplier Dues', hinglish: 'Supplier बकाया' },
  inventory: { en: 'Stock & Batches', hinglish: 'Stock और Batches' },
  stockAudit: { en: 'Stock Count', hinglish: 'Stock गिनती' },
  collections: { en: 'Collect Money', hinglish: 'Payment वसूली' },
  dayClose: { en: 'Day Close', hinglish: 'Day Close (हिसाब)' },
  ledger: { en: 'Party Khata', hinglish: 'Party खाता' },
  cashbook: { en: 'Cash & Expenses', hinglish: 'Cash और खर्च' },
  accounting: { en: 'Accounts & P&L', hinglish: 'Accounts और P&L' },
  sfa: { en: 'Field Visits & Beats', hinglish: 'Field Visits और Beats' },
  delivery: { en: 'Van Delivery', hinglish: 'Van डिलीवरी' },
  analytics: { en: 'Reports & Charts', hinglish: 'Reports और Charts' },
  erp: { en: 'GST & Tally Export', hinglish: 'GST और Tally Export' },
  principal: { en: 'Company Claims', hinglish: 'Company Claims' },
  masters: { en: 'Customers & Items', hinglish: 'Customers और Items' },
  team: { en: 'Staff & Roles', hinglish: 'Staff और Roles' },
  settings: { en: 'Shop Settings', hinglish: 'दुकान Settings' },
  exceptions: { en: 'Approvals', hinglish: 'मंजूरी (Approvals)' },
  saas: { en: 'Backup & Plan', hinglish: 'Backup और Plan' },
  audit: { en: 'Activity Log', hinglish: 'Activity लॉग' },
  help: { en: 'How do I…? Help', hinglish: 'मदद (How do I…?)' },
  suiteHome: { en: 'Suite Home', hinglish: 'Suite Home' },
  retail: { en: 'RetailFlow POS', hinglish: 'RetailFlow (दुकान POS)' },
  ownerConsole: { en: 'Vendor Console', hinglish: 'Vendor Console' },
  b2bTrade: { en: 'B2B Marketplace', hinglish: 'B2B मार्केटप्लेस' }
};

export function getFriendlyScreenName(tabId: AppTabId, lang: AppLanguage): string {
  const entry = FRIENDLY_SCREEN_NAMES[tabId];
  if (!entry) return tabId;
  return lang === 'hinglish' || lang === 'hi' ? entry.hinglish : entry.en;
}
