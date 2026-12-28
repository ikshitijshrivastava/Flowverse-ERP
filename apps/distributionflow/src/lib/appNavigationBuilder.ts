import React from 'react';
import {
  BarChart3, BookOpen, BookText, Building, Building2, ClipboardCheck, Crown,
  Database, FileText, HelpCircle, IndianRupee, Landmark, LayoutDashboard, Lock,
  MapPin, Package, Percent, Scale, Settings, ShieldAlert, ShieldCheck,
  ShoppingCart, Truck, Users, Wallet
} from 'lucide-react';
import { AppLanguage, SaasFeatureFlag, TenantOrganisation, UserProfile } from '../types/domain';
import { AppTabId } from './helpIndex';
import { canAccessTab, TAB_FEATURE_REQUIREMENT } from './rbac';
import { hasEffectiveFeature } from './ownerConsoleEngine';
import { t } from './i18n';
import { getGroupSubtitleForLang, getGroupTitleForLang, NAV_GROUP_META } from './navigationMeta';
import { BusinessProfileConfig, getAllowedTabsForBusinessProfile, getFriendlyScreenName } from './businessProfilePreset';
import type { SidebarGroup } from '../components/AppSidebar';

export function buildEntitledNavigationGroups(input: {
  user: UserProfile;
  lang: AppLanguage;
  isSuperAdmin: boolean;
  currentTenantOrg: TenantOrganisation | null;
}): {
  sidebarGroups: SidebarGroup[];
  allowedTabsSet: Set<AppTabId>;
  lockedTabsMap: Partial<Record<AppTabId, SaasFeatureFlag>>;
} {
  const { user, lang, isSuperAdmin, currentTenantOrg } = input;

  const rawSidebarGroups: SidebarGroup[] = [
    {
      id: 'sales',
      title: getGroupTitleForLang(NAV_GROUP_META.sales, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.sales, lang),
      items: [
        ['dashboard', t(lang, 'dashboard'), LayoutDashboard],
        ['billing', t(lang, 'billing'), FileText],
        ['orders', t(lang, 'orders'), ClipboardCheck],
        ['schemes', t(lang, 'schemes'), Percent]
      ]
    },
    {
      id: 'stock',
      title: getGroupTitleForLang(NAV_GROUP_META.stock, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.stock, lang),
      items: [
        ['procurement', t(lang, 'procurement'), ShoppingCart],
        ['inventory', t(lang, 'inventory'), Package],
        ['stockAudit', t(lang, 'stockAudit'), Scale]
      ]
    },
    {
      id: 'money',
      title: getGroupTitleForLang(NAV_GROUP_META.money, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.money, lang),
      items: [
        ['collections', t(lang, 'collections'), IndianRupee],
        ['dayClose', t(lang, 'dayClose'), Lock],
        ['ledger', t(lang, 'ledger'), BookText],
        ['payables', t(lang, 'payables'), Wallet],
        ['cashbook', t(lang, 'cashbook'), Landmark],
        ['accounting', t(lang, 'accounting'), BookOpen]
      ]
    },
    {
      id: 'field',
      title: getGroupTitleForLang(NAV_GROUP_META.field, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.field, lang),
      items: [
        ['sfa', t(lang, 'sfa'), MapPin],
        ['delivery', t(lang, 'delivery'), Truck]
      ]
    },
    {
      id: 'reports',
      title: getGroupTitleForLang(NAV_GROUP_META.reports, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.reports, lang),
      items: [
        ['analytics', t(lang, 'analytics'), BarChart3],
        ['erp', t(lang, 'erp'), Database],
        ['principal', t(lang, 'principal'), Building]
      ]
    },
    {
      id: 'setup',
      title: getGroupTitleForLang(NAV_GROUP_META.setup, lang),
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.setup, lang),
      items: [
        ['masters', t(lang, 'masters'), Building2],
        ['exceptions', t(lang, 'exceptions'), ShieldAlert],
        ['settings', t(lang, 'settings'), Settings],
        ['team', t(lang, 'team'), Users],
        ['saas', t(lang, 'saas'), Database],
        ...(isSuperAdmin
          ? [['ownerConsole', t(lang, 'ownerConsole'), Crown] as [AppTabId, string, React.ComponentType<{ className?: string }>]]
          : []),
        ['audit', t(lang, 'audit'), ShieldCheck],
        ['help', t(lang, 'help'), HelpCircle]
      ]
    }
  ];

  const lockedTabsMap: Partial<Record<AppTabId, SaasFeatureFlag>> = {};

  const isTabEntitled = (tabId: AppTabId): boolean => {
    if (!canAccessTab(user, tabId, isSuperAdmin)) return false;
    if (isSuperAdmin) return true;
    const reqFeature = TAB_FEATURE_REQUIREMENT[tabId];
    if (!reqFeature) return true;
    return hasEffectiveFeature(currentTenantOrg, reqFeature);
  };

  const sidebarGroups: SidebarGroup[] = rawSidebarGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(([id]) => {
        if (!canAccessTab(user, id, isSuperAdmin)) return false;
        if (!isTabEntitled(id)) {
          const req = TAB_FEATURE_REQUIREMENT[id];
          if (req) lockedTabsMap[id] = req;
        }
        return true;
      })
    }))
    .filter((group) => group.items.length > 0);

  // Enforce direct-link locking for EVERY gated tab in TAB_FEATURE_REQUIREMENT (including RetailFlow!)
  for (const [tabKey, reqFlag] of Object.entries(TAB_FEATURE_REQUIREMENT) as Array<[AppTabId, SaasFeatureFlag]>) {
    if (!canAccessTab(user, tabKey, isSuperAdmin)) continue;
    if (!isTabEntitled(tabKey)) {
      lockedTabsMap[tabKey] = reqFlag;
    }
  }

  const allowedTabsSet = new Set<AppTabId>(
    sidebarGroups.flatMap((g) => g.items.map(([id]) => id)).filter((id) => !lockedTabsMap[id])
  );
  if (canAccessTab(user, 'suiteHome', isSuperAdmin)) {
    allowedTabsSet.add('suiteHome');
  }
  if (canAccessTab(user, 'retail', isSuperAdmin) && !lockedTabsMap.retail) {
    allowedTabsSet.add('retail');
  }
  if (canAccessTab(user, 'b2bTrade', isSuperAdmin) && !lockedTabsMap.b2bTrade) {
    allowedTabsSet.add('b2bTrade');
  }

  return { sidebarGroups, allowedTabsSet, lockedTabsMap };
}

/**
 * Builds the 7 iconic More-menu groups: Sell, Buy, Stock, Money, Field, Reports, and Settings,
 * using plain-English & Devanagari Hinglish friendly names and honoring the chosen Business Profile preset.
 */
export function buildSevenGroupMoreMenu(input: {
  user: UserProfile;
  lang: AppLanguage;
  isSuperAdmin: boolean;
  currentTenantOrg: TenantOrganisation | null;
  businessProfile?: BusinessProfileConfig;
}): {
  moreMenuGroups: SidebarGroup[];
  hiddenByProfileCount: number;
} {
  const { user, lang, isSuperAdmin, currentTenantOrg, businessProfile } = input;
  const isHi = lang === 'hinglish' || lang === 'hi';
  const presetAllowed =
    !isSuperAdmin && businessProfile ? getAllowedTabsForBusinessProfile(businessProfile) : null;

  const lbl = (id: AppTabId) => getFriendlyScreenName(id, lang);

  const rawSevenGroups: SidebarGroup[] = [
    {
      id: 'sales',
      title: isHi ? 'Sell (बिक्री)' : 'Sell',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.sales, lang),
      items: [
        ['dashboard', lbl('dashboard'), LayoutDashboard],
        ['billing', lbl('billing'), FileText],
        ['orders', lbl('orders'), ClipboardCheck],
        ['schemes', lbl('schemes'), Percent]
      ]
    },
    {
      id: 'buy',
      title: isHi ? 'Buy (खरीद)' : 'Buy',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.buy, lang),
      items: [
        ['procurement', lbl('procurement'), ShoppingCart],
        ['payables', lbl('payables'), Wallet]
      ]
    },
    {
      id: 'stock',
      title: isHi ? 'Stock (स्टॉक)' : 'Stock',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.stock, lang),
      items: [
        ['inventory', lbl('inventory'), Package],
        ['stockAudit', lbl('stockAudit'), Scale]
      ]
    },
    {
      id: 'money',
      title: isHi ? 'Money (पैसा व खाता)' : 'Money',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.money, lang),
      items: [
        ['collections', lbl('collections'), IndianRupee],
        ['dayClose', lbl('dayClose'), Lock],
        ['ledger', lbl('ledger'), BookText],
        ['cashbook', lbl('cashbook'), Landmark],
        ['accounting', lbl('accounting'), BookOpen]
      ]
    },
    {
      id: 'field',
      title: isHi ? 'Field (फील्ड टीम)' : 'Field',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.field, lang),
      items: [
        ['sfa', lbl('sfa'), MapPin],
        ['delivery', lbl('delivery'), Truck]
      ]
    },
    {
      id: 'reports',
      title: isHi ? 'Reports (रिपोर्ट्स)' : 'Reports',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.reports, lang),
      items: [
        ['analytics', lbl('analytics'), BarChart3],
        ['erp', lbl('erp'), Database],
        ['principal', lbl('principal'), Building]
      ]
    },
    {
      id: 'setup',
      title: isHi ? 'Settings (सेटिंग्स)' : 'Settings',
      subtitle: getGroupSubtitleForLang(NAV_GROUP_META.setup, lang),
      items: [
        ['masters', lbl('masters'), Building2],
        ['team', lbl('team'), Users],
        ['settings', lbl('settings'), Settings],
        ['exceptions', lbl('exceptions'), ShieldAlert],
        ['saas', lbl('saas'), Database],
        ...(isSuperAdmin
          ? [['ownerConsole', lbl('ownerConsole'), Crown] as [AppTabId, string, React.ComponentType<{ className?: string }>]]
          : []),
        ['audit', lbl('audit'), ShieldCheck],
        ['help', lbl('help'), HelpCircle]
      ]
    }
  ];

  // Count how many role-accessible items are hidden by the Business Profile preset
  let hiddenByProfileCount = 0;

  const moreMenuGroups: SidebarGroup[] = rawSevenGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(([id]) => {
        if (!canAccessTab(user, id, isSuperAdmin)) return false;
        // Keep locked modules visible with lock icon; only hide non-preset tabs when preset filter is active
        const isLockedByVendor =
          !isSuperAdmin &&
          Boolean(TAB_FEATURE_REQUIREMENT[id]) &&
          !hasEffectiveFeature(currentTenantOrg, TAB_FEATURE_REQUIREMENT[id]!);
        if (presetAllowed && !presetAllowed.has(id) && !isLockedByVendor) {
          hiddenByProfileCount += 1;
          return false;
        }
        return true;
      })
    }))
    .filter((group) => group.items.length > 0);

  return { moreMenuGroups, hiddenByProfileCount };
}
