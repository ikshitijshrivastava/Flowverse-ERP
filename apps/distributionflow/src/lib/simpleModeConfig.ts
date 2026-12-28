import { UserRole } from '../types/domain';
import { AppTabId } from './helpIndex';

export const SIMPLE_MODE_STORAGE_KEY = 'distflow_simple_mode_v1';

/**
 * Exact 5 core modules displayed when Simple Mode is ON:
 * Dashboard, Billing, Stock, Collections, and Reports.
 */
export const SIMPLE_MODE_TABS: readonly AppTabId[] = [
  'dashboard',
  'billing',
  'inventory',
  'collections',
  'analytics'
] as const;

export const SIMPLE_MODE_TAB_SET = new Set<AppTabId>(SIMPLE_MODE_TABS);

export const SIMPLE_MODE_LABELS: Partial<Record<AppTabId, string>> = {
  dashboard: 'Dashboard',
  billing: 'Billing',
  inventory: 'Stock',
  collections: 'Collections',
  analytics: 'Reports'
};

/**
 * Roles that operate primarily on the 5-tab Simple Mode layout (Dashboard, Billing, Stock, Collections, Reports).
 * Specialized field/portal roles (Sales Rep, Delivery Exec, Retailer, Principal Admin, Vendor Super Admin)
 * retain their role-specific workspace tabs so they are never locked out.
 */
const SIMPLE_MODE_ELIGIBLE_ROLES = new Set<UserRole>([
  'distributor_owner',
  'owner_accountant',
  'accountant',
  'sales_manager',
  'warehouse_manager'
]);

export function loadSimpleModePreference(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const stored = window.localStorage.getItem(SIMPLE_MODE_STORAGE_KEY);
    if (stored === '0') return false; // User explicitly turned on Advanced Mode
    if (stored === '1') return true;
    // Backward compatibility with previous Phase 19/20 nav key
    if (window.localStorage.getItem('distflow_nav_advanced') === '1') return false;
    return true; // Default to Simple Mode ON
  } catch {
    return true;
  }
}

export function saveSimpleModePreference(simpleMode: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SIMPLE_MODE_STORAGE_KEY, simpleMode ? '1' : '0');
    window.localStorage.setItem('distflow_nav_advanced', simpleMode ? '0' : '1');
  } catch {
    // Ignore storage errors
  }
}

export interface NavGroupItemLike<TIcon = unknown> {
  title: string;
  items: Array<[AppTabId, string, TIcon]>;
}

/**
 * Filters sidebar navigation groups for Simple Mode vs Advanced Mode.
 * In Simple Mode for eligible roles, shows ONLY Dashboard, Billing, Stock, Collections, and Reports
 * (ordered cleanly in a single "Simple Mode" group) with an explicit toggle to turn on Advanced Mode.
 */
export function filterSidebarGroupsForMode<TIcon>(
  allGroups: NavGroupItemLike<TIcon>[],
  simpleMode: boolean,
  role: UserRole,
  isSuperAdmin: boolean
): {
  displayedGroups: NavGroupItemLike<TIcon>[];
  advancedHiddenCount: number;
  canToggleSimpleMode: boolean;
} {
  if (isSuperAdmin || !SIMPLE_MODE_ELIGIBLE_ROLES.has(role)) {
    return {
      displayedGroups: allGroups,
      advancedHiddenCount: 0,
      canToggleSimpleMode: false
    };
  }

  const allItems = allGroups.flatMap((g) => g.items);
  const simpleItemsMap = new Map<AppTabId, [AppTabId, string, TIcon]>();
  for (const item of allItems) {
    if (SIMPLE_MODE_TAB_SET.has(item[0])) {
      simpleItemsMap.set(item[0], [
        item[0],
        SIMPLE_MODE_LABELS[item[0]] ?? item[1],
        item[2]
      ]);
    }
  }

  const orderedSimpleItems = SIMPLE_MODE_TABS
    .map((id) => simpleItemsMap.get(id))
    .filter((x): x is [AppTabId, string, TIcon] => Boolean(x));

  const advancedHiddenCount = Math.max(0, allItems.length - orderedSimpleItems.length);

  if (!simpleMode || orderedSimpleItems.length === 0) {
    return {
      displayedGroups: allGroups,
      advancedHiddenCount,
      canToggleSimpleMode: true
    };
  }

  return {
    displayedGroups: [
      {
        title: 'Simple Mode',
        items: orderedSimpleItems
      }
    ],
    advancedHiddenCount,
    canToggleSimpleMode: true
  };
}
