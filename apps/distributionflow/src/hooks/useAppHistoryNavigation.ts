import { useCallback, useEffect, useRef, useState } from 'react';
import { AppTabId } from '../lib/helpIndex';

export interface HistoryNavOptions {
  activeTab: AppTabId;
  homeTab: AppTabId;
  setActiveTab: (tab: AppTabId) => void;
  hasOpenOverlay: boolean;
  onCloseTopOverlay: () => void;
  resolveAllowedTab: (requested: AppTabId) => AppTabId;
}

const VALID_TABS = new Set<string>([
  'dashboard', 'principal', 'analytics', 'erp', 'ownerConsole', 'saas', 'sfa',
  'delivery', 'orders', 'billing', 'procurement', 'payables', 'collections',
  'dayClose', 'ledger', 'cashbook', 'accounting', 'inventory', 'stockAudit',
  'schemes', 'masters', 'team', 'settings', 'exceptions', 'audit', 'help',
  'retail', 'b2bTrade', 'suiteHome'
]);

export function parseTabFromLocationHash(hash: string): AppTabId | null {
  const clean = (hash || '').replace(/^#\/?/, '').trim();
  if (!clean || clean === 'vendor') return null;
  const candidate = clean.split('?')[0];
  return VALID_TABS.has(candidate) ? (candidate as AppTabId) : null;
}

/**
 * Integrates every app screen & modal/bottom-sheet with `window.history` so:
 * - Android hardware/gesture Back & iPhone swipe-back navigate to the previous screen (never exiting immediately!)
 * - Opening any dialog/sheet pushes a lightweight overlay history entry so Back closes it cleanly
 * - Pressing Back on the Home screen displays a "Press back again to exit" toast for 2.5 seconds
 * - Direct URL hash links (e.g. `#stockAudit`) are intercepted and validated through `resolveAllowedTab`
 */
export function useAppHistoryNavigation({
  activeTab,
  homeTab,
  setActiveTab,
  hasOpenOverlay,
  onCloseTopOverlay,
  resolveAllowedTab
}: HistoryNavOptions) {
  const [navStack, setNavStack] = useState<AppTabId[]>([activeTab]);
  const [exitPromptVisible, setExitPromptVisible] = useState(false);
  const lastHomeBackMsRef = useRef<number>(0);
  const exitTimerRef = useRef<number | null>(null);
  const overlayPushedRef = useRef<boolean>(false);
  const internalPopRef = useRef<boolean>(false);

  // Sync initial hash or replace initial history state cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const fromHash = parseTabFromLocationHash(window.location.hash);
    let initialTab = activeTab;
    if (fromHash && fromHash !== activeTab) {
      const safeTab = resolveAllowedTab(fromHash);
      initialTab = safeTab;
      setActiveTab(safeTab);
      setNavStack(safeTab === homeTab ? [homeTab] : [homeTab, safeTab]);
    }
    try {
      const search = window.location.search || '';
      const existingHashQuery = window.location.hash.includes('?') && parseTabFromLocationHash(window.location.hash) === initialTab ? window.location.hash.slice(window.location.hash.indexOf('?')) : '';
      window.history.replaceState({ dfTab: initialTab, dfRoot: true }, '', `${window.location.pathname}${search}#${initialTab}${existingHashQuery}`);
    } catch {
      // ignore restricted history environments
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push lightweight history state when a dialog / bottom sheet opens so Back closes it cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasOpenOverlay && !overlayPushedRef.current) {
      overlayPushedRef.current = true;
      try {
        window.history.pushState({ dfOverlay: true, dfTab: activeTab }, '', window.location.href);
      } catch {
        // ignore
      }
    } else if (!hasOpenOverlay && overlayPushedRef.current) {
      overlayPushedRef.current = false;
    }
  }, [hasOpenOverlay, activeTab]);

  const navigateToTab = useCallback(
    (requestedTab: AppTabId) => {
      const nextTab = resolveAllowedTab(requestedTab);
      if (nextTab === activeTab) return;
      setExitPromptVisible(false);
      setActiveTab(nextTab);
      setNavStack((prev) => {
        if (nextTab === homeTab) return [homeTab];
        const next = [...prev.slice(-14), nextTab];
        return next;
      });
      if (typeof window !== 'undefined') {
        try {
          const search = window.location.search || '';
          window.history.pushState({ dfTab: nextTab }, '', `${window.location.pathname}${search}#${nextTab}`);
        } catch {
          // ignore
        }
      }
    },
    [activeTab, homeTab, resolveAllowedTab, setActiveTab]
  );

  const goBack = useCallback(() => {
    if (hasOpenOverlay) {
      overlayPushedRef.current = false;
      onCloseTopOverlay();
      return;
    }

    if (activeTab !== homeTab) {
      setExitPromptVisible(false);
      setNavStack((prev) => {
        const trimmed = prev.length > 1 ? prev.slice(0, -1) : [homeTab];
        const prevTab = resolveAllowedTab(trimmed[trimmed.length - 1] ?? homeTab);
        setActiveTab(prevTab);
        if (typeof window !== 'undefined') {
          try {
            const search = window.location.search || '';
            window.history.replaceState({ dfTab: prevTab }, '', `${window.location.pathname}${search}#${prevTab}`);
          } catch {
            // ignore
          }
        }
        return trimmed;
      });
      return;
    }

    // Already on Home: show "Press back again to exit" toast!
    const now = Date.now();
    if (now - lastHomeBackMsRef.current < 2600) {
      setExitPromptVisible(false);
      return;
    }
    lastHomeBackMsRef.current = now;
    setExitPromptVisible(true);
    if (typeof window !== 'undefined') {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = window.setTimeout(() => setExitPromptVisible(false), 2600);
      try {
        window.history.pushState({ dfTab: homeTab, dfExitGuard: true }, '', window.location.href);
      } catch {
        // ignore
      }
    }
  }, [activeTab, homeTab, hasOpenOverlay, onCloseTopOverlay, resolveAllowedTab, setActiveTab]);

  // Listen to native Android/iOS browser popstate & direct hashchange
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (ev: PopStateEvent) => {
      if (internalPopRef.current) {
        internalPopRef.current = false;
        return;
      }
      if (hasOpenOverlay) {
        overlayPushedRef.current = false;
        onCloseTopOverlay();
        return;
      }
      const stateTab = (ev.state as { dfTab?: AppTabId } | null)?.dfTab;
      const hashTab = parseTabFromLocationHash(window.location.hash);
      const candidate = stateTab || hashTab;
      if (candidate && candidate !== activeTab) {
        const safe = resolveAllowedTab(candidate);
        setActiveTab(safe);
        setNavStack((prev) => (safe === homeTab ? [homeTab] : [...prev.slice(-10), safe]));
        return;
      }
      goBack();
    };

    const onHashChange = () => {
      const hashTab = parseTabFromLocationHash(window.location.hash);
      if (hashTab && hashTab !== activeTab) {
        const safe = resolveAllowedTab(hashTab);
        setActiveTab(safe);
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    };
  }, [activeTab, homeTab, hasOpenOverlay, onCloseTopOverlay, resolveAllowedTab, setActiveTab, goBack]);

  return {
    navStack,
    isHome: activeTab === homeTab,
    exitPromptVisible,
    navigateToTab,
    goBack
  };
}
