export type RfViewMode =
  | 'COUNTER'
  | 'TODAY'
  | 'TILLS_SYNC'
  | 'OFFERS'
  | 'PAYMENTS'
  | 'ORDER_DESK'
  | 'HOME_DELIVERY'
  | 'PURCHASES'
  | 'SCAN_BILL'
  | 'STOCK_CONTROL'
  | 'DAY_CLOSE'
  | 'BANK_RECON'
  | 'REPORTS'
  | 'MULTI_OUTLET'
  | 'BUY_B2B'
  | 'DIST_LINK'
  | 'SAFETY_BACKUP'
  | 'USABILITY_KIT'
  | 'DEMO_PACK'
  | 'MODULES';

export type RfB2bSubView = 'BROWSE' | 'MY_ORDERS' | 'FINANCE' | 'CLAIMS_BI' | 'DEMO_NET';
export type RfCounterSubReq = 'POS' | 'BILLS' | 'MISSED' | 'TILLS';

export interface RetailFlowPersistedNavState {
  viewMode: RfViewMode;
  retailerB2bSubView: RfB2bSubView;
  counterSubReq?: RfCounterSubReq;
  menuCollapsed: boolean;
  mainScrollTop: number;
  menuScrollTop: number;
  updatedAtMs: number;
}

const VALID_RF_VIEWS = new Set<string>([
  'COUNTER', 'TODAY', 'TILLS_SYNC', 'OFFERS', 'PAYMENTS', 'ORDER_DESK',
  'HOME_DELIVERY', 'PURCHASES', 'SCAN_BILL', 'STOCK_CONTROL', 'DAY_CLOSE',
  'BANK_RECON', 'REPORTS', 'MULTI_OUTLET', 'BUY_B2B', 'DIST_LINK',
  'SAFETY_BACKUP', 'USABILITY_KIT', 'DEMO_PACK', 'MODULES'
]);

const VALID_RF_B2B_SUBS = new Set<string>(['BROWSE', 'MY_ORDERS', 'FINANCE', 'CLAIMS_BI', 'DEMO_NET']);
const VALID_RF_COUNTER_SUBS = new Set<string>(['POS', 'BILLS', 'MISSED', 'TILLS']);

const NAV_STORAGE_PREFIX = 'distflow_rf_nav_state_v91_';
const STANDALONE_SCREEN_KEY = 'distflow_rf_standalone_screen_v91';

function navKey(tenantId: string): string {
  return `${NAV_STORAGE_PREFIX}${tenantId || 'default'}`;
}

export function isValidRfViewMode(val: string | null | undefined): val is RfViewMode {
  return typeof val === 'string' && VALID_RF_VIEWS.has(val);
}

export function isValidRfB2bSubView(val: string | null | undefined): val is RfB2bSubView {
  return typeof val === 'string' && VALID_RF_B2B_SUBS.has(val);
}

function parseHashQueryParams(hash: string): { rfView?: RfViewMode; rfB2b?: RfB2bSubView } {
  const qIdx = (hash || '').indexOf('?');
  if (qIdx < 0) return {};
  try {
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const v = params.get('rfView');
    const b = params.get('rfB2b');
    return {
      rfView: isValidRfViewMode(v) ? v : undefined,
      rfB2b: isValidRfB2bSubView(b) ? b : undefined
    };
  } catch {
    return {};
  }
}

function readStoredState(storage: Storage | undefined, key: string): Partial<RetailFlowPersistedNavState> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RetailFlowPersistedNavState>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function loadRetailFlowNavState(
  tenantId: string,
  options?: { hasB2bInviteDeepLink?: boolean }
): RetailFlowPersistedNavState {
  const defaults: RetailFlowPersistedNavState = {
    viewMode: options?.hasB2bInviteDeepLink ? 'DIST_LINK' : 'COUNTER',
    retailerB2bSubView: 'BROWSE',
    counterSubReq: undefined,
    menuCollapsed: false,
    mainScrollTop: 0,
    menuScrollTop: 0,
    updatedAtMs: 0
  };
  if (options?.hasB2bInviteDeepLink) {
    return defaults;
  }

  const key = navKey(tenantId);
  let stored: Partial<RetailFlowPersistedNavState> | null = null;
  let hashOverrides: { rfView?: RfViewMode; rfB2b?: RfB2bSubView } = {};

  if (typeof window !== 'undefined') {
    hashOverrides = parseHashQueryParams(window.location.hash || '');
    const fromSession = readStoredState(window.sessionStorage, key);
    const fromLocal = readStoredState(window.localStorage, key);
    stored = fromSession ?? fromLocal;
  }

  const resolvedView =
    hashOverrides.rfView ??
    (isValidRfViewMode(stored?.viewMode) ? stored!.viewMode : defaults.viewMode);
  const resolvedB2b =
    hashOverrides.rfB2b ??
    (isValidRfB2bSubView(stored?.retailerB2bSubView) ? stored!.retailerB2bSubView : defaults.retailerB2bSubView);
  const resolvedCounterSub =
    stored?.counterSubReq && VALID_RF_COUNTER_SUBS.has(stored.counterSubReq)
      ? stored.counterSubReq
      : undefined;

  return {
    viewMode: resolvedView,
    retailerB2bSubView: resolvedB2b,
    counterSubReq: resolvedCounterSub,
    menuCollapsed: Boolean(stored?.menuCollapsed),
    mainScrollTop: typeof stored?.mainScrollTop === 'number' && stored.mainScrollTop >= 0 ? stored.mainScrollTop : 0,
    menuScrollTop: typeof stored?.menuScrollTop === 'number' && stored.menuScrollTop >= 0 ? stored.menuScrollTop : 0,
    updatedAtMs: typeof stored?.updatedAtMs === 'number' ? stored.updatedAtMs : 0
  };
}

export function saveRetailFlowNavState(
  tenantId: string,
  patch: Partial<RetailFlowPersistedNavState>,
  options?: { syncUrlHash?: boolean }
): RetailFlowPersistedNavState {
  const prev = loadRetailFlowNavState(tenantId);
  const next: RetailFlowPersistedNavState = {
    viewMode: isValidRfViewMode(patch.viewMode) ? patch.viewMode : prev.viewMode,
    retailerB2bSubView: isValidRfB2bSubView(patch.retailerB2bSubView) ? patch.retailerB2bSubView : prev.retailerB2bSubView,
    counterSubReq: 'counterSubReq' in patch ? patch.counterSubReq : prev.counterSubReq,
    menuCollapsed: typeof patch.menuCollapsed === 'boolean' ? patch.menuCollapsed : prev.menuCollapsed,
    mainScrollTop: typeof patch.mainScrollTop === 'number' ? Math.max(0, Math.round(patch.mainScrollTop)) : prev.mainScrollTop,
    menuScrollTop: typeof patch.menuScrollTop === 'number' ? Math.max(0, Math.round(patch.menuScrollTop)) : prev.menuScrollTop,
    updatedAtMs: Date.now()
  };

  const key = navKey(tenantId);
  const serialized = JSON.stringify(next);
  if (typeof window !== 'undefined') {
    try { window.sessionStorage?.setItem(key, serialized); } catch { /* ignore */ }
    try { window.localStorage?.setItem(key, serialized); } catch { /* ignore */ }

    if (options?.syncUrlHash !== false) {
      try {
        const curHash = window.location.hash || '#retail';
        const baseHash = curHash.split('?')[0] || '#retail';
        const params = new URLSearchParams();
        params.set('rfView', next.viewMode);
        if (next.viewMode === 'BUY_B2B') {
          params.set('rfB2b', next.retailerB2bSubView);
        }
        const nextUrl = `${window.location.pathname}${window.location.search || ''}${baseHash}?${params.toString()}`;
        window.history.replaceState(window.history.state, '', nextUrl);
      } catch {
        // ignore restricted history environments
      }
    }
  }
  return next;
}

export function clearRetailFlowNavState(tenantId: string): void {
  const key = navKey(tenantId);
  if (typeof window !== 'undefined') {
    try { window.sessionStorage?.removeItem(key); } catch { /* ignore */ }
    try { window.localStorage?.removeItem(key); } catch { /* ignore */ }
  }
}

export function loadStandaloneRetailScreen(): 'AUTO' | 'RETAIL' | 'SUITE_HOME' {
  if (typeof window === 'undefined') return 'AUTO';
  try {
    const val = window.sessionStorage?.getItem(STANDALONE_SCREEN_KEY);
    if (val === 'RETAIL' || val === 'SUITE_HOME') return val;
  } catch { /* ignore */ }
  return 'AUTO';
}

export function saveStandaloneRetailScreen(screen: 'AUTO' | 'RETAIL' | 'SUITE_HOME'): void {
  if (typeof window === 'undefined') return;
  try {
    if (screen === 'AUTO') window.sessionStorage?.removeItem(STANDALONE_SCREEN_KEY);
    else window.sessionStorage?.setItem(STANDALONE_SCREEN_KEY, screen);
  } catch { /* ignore */ }
}
