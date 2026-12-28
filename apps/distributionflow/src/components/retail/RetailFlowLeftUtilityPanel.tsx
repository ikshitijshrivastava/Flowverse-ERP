import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  LayoutGrid,
  Link2,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  ShoppingBag
} from 'lucide-react';
import type {
  AppLanguage,
  SaasFeatureFlag
} from '../../types/domain';
import type { SuiteModuleCatalogEntry } from '../../lib/productCatalogue';
import type { AppTabId } from '../../lib/helpIndex';
import type { RfB2bSubView, RfViewMode } from '../../lib/retailFlowNavPersistence';

export type { RfB2bSubView, RfViewMode };

export const RETAIL_MODULE_TO_VIEW: Partial<Record<SaasFeatureFlag, RfViewMode>> = {
  RETAIL_CORE_BILLING: 'COUNTER',
  RETAIL_OFFERS_LOYALTY: 'OFFERS',
  RETAIL_PAYMENTS_KHATA: 'PAYMENTS',
  RETAIL_ORDER_DESK: 'ORDER_DESK',
  RETAIL_HOME_DELIVERY: 'HOME_DELIVERY',
  RETAIL_PURCHASES: 'PURCHASES',
  RETAIL_PURCHASE_SCAN: 'SCAN_BILL',
  RETAIL_STOCK_CONTROL: 'STOCK_CONTROL',
  RETAIL_DAY_CLOSE: 'DAY_CLOSE',
  RETAIL_BANK_RECON: 'BANK_RECON',
  RETAIL_REPORTS: 'REPORTS',
  RETAIL_MULTI_OUTLET: 'MULTI_OUTLET',
  RETAIL_DISTRIBUTOR_LINK: 'DIST_LINK'
};

interface Props {
  lang: AppLanguage;
  viewMode: RfViewMode;
  retailerB2bSubView: RfB2bSubView;
  coreBillingEnabled: boolean;
  retailModules: readonly SuiteModuleCatalogEntry[];
  isModEnabled: (modId: SaasFeatureFlag) => boolean;
  requested: Record<string, boolean>;
  mobileOpen: boolean;
  menuCollapsed: boolean;
  menuScrollRef?: React.RefObject<HTMLElement | null>;
  onMenuScroll?: (e: React.UIEvent<HTMLElement>) => void;
  onToggleMobileOpen: () => void;
  onToggleMenuCollapsed: () => void;
  onSelectView: (mode: RfViewMode) => void;
  onSelectB2bView: (sub: RfB2bSubView) => void;
  onPreloadView: (mode: RfViewMode) => void;
  onAskVendorToEnable: (feature: SaasFeatureFlag, moduleTitle: string) => void;
  onNavigateTab: (tab: AppTabId) => void;
  onExportData?: () => void;
}

export const RetailFlowLeftUtilityPanel: React.FC<Props> = ({
  lang,
  viewMode,
  retailerB2bSubView,
  coreBillingEnabled,
  retailModules,
  isModEnabled,
  requested,
  mobileOpen,
  menuCollapsed,
  menuScrollRef,
  onMenuScroll,
  onToggleMobileOpen,
  onToggleMenuCollapsed,
  onSelectView,
  onSelectB2bView,
  onPreloadView,
  onAskVendorToEnable,
  onNavigateTab,
  onExportData
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [utilityQuery, setUtilityQuery] = useState('');
  const [b2bSectionOpen, setB2bSectionOpen] = useState(true);
  const [toolsSectionOpen, setToolsSectionOpen] = useState(true);

  const filteredModules = useMemo(() => {
    const q = utilityQuery.trim().toLowerCase();
    if (!q) return retailModules;
    return retailModules.filter((m) =>
      `${m.labelEn} ${m.labelHinglish} ${m.descriptionEn} ${m.descriptionHinglish}`.toLowerCase().includes(q)
    );
  }, [retailModules, utilityQuery]);

  const quickTools: Array<{
    mode: RfViewMode;
    labelEn: string;
    labelHi: string;
    highlight?: 'emerald' | 'amber' | 'indigo';
  }> = [
    { mode: 'TODAY', labelEn: 'Today', labelHi: 'आज का हाल', highlight: 'emerald' },
    { mode: 'TILLS_SYNC', labelEn: 'Tills & Sync', labelHi: 'टिल्स व सिंक', highlight: 'indigo' },
    { mode: 'BUY_B2B', labelEn: 'Buy B2B', labelHi: 'खरीदें B2B', highlight: 'emerald' },
    { mode: 'SAFETY_BACKUP', labelEn: 'Safety & Backup', labelHi: 'सुरक्षा व बैकअप', highlight: 'emerald' },
    { mode: 'USABILITY_KIT', labelEn: 'Usability Kit', labelHi: 'टेस्ट किट', highlight: 'indigo' },
    { mode: 'DEMO_PACK', labelEn: '3-Shop Demo', labelHi: '3-दुकान डेमो', highlight: 'amber' }
  ];

  const mobileQuickStrip: Array<{ mode: RfViewMode; en: string; hi: string }> = [
    { mode: 'COUNTER', en: 'Counter POS', hi: 'काउंटर POS' },
    { mode: 'TODAY', en: 'Today', hi: 'आज का हाल' },
    { mode: 'BUY_B2B', en: 'Buy B2B', hi: 'खरीदें B2B' },
    { mode: 'PURCHASES', en: 'Purchases', hi: 'खरीद बिल' },
    { mode: 'STOCK_CONTROL', en: 'Stock', hi: 'स्टॉक' },
    { mode: 'DAY_CLOSE', en: 'Day Close', hi: 'दिन बंद' }
  ];

  const collapsedRailShortcuts: Array<{ mode: RfViewMode; shortEn: string; shortHi: string }> = [
    { mode: 'COUNTER', shortEn: 'POS', shortHi: 'POS' },
    { mode: 'TODAY', shortEn: 'Day', shortHi: 'आज' },
    { mode: 'BUY_B2B', shortEn: 'B2B', shortHi: 'B2B' },
    { mode: 'PURCHASES', shortEn: 'Buy', shortHi: 'बिल' },
    { mode: 'STOCK_CONTROL', shortEn: 'Stk', shortHi: 'स्टॉक' },
    { mode: 'DAY_CLOSE', shortEn: 'End', shortHi: 'बंद' }
  ];

  return (
    <div
      data-testid="retailflow-left-panel-wrapper"
      data-menu-collapsed={menuCollapsed ? 'true' : 'false'}
      className={`w-full shrink-0 md:flex md:h-full md:min-h-0 md:flex-col transition-all duration-150 ${
        menuCollapsed ? 'md:w-14' : 'md:w-56 lg:w-64 xl:w-72'
      }`}
    >
      {/* Mobile-only Ultra-Slim Single-Row Menu & Quick Switch Bar (< 768px) */}
      <div
        data-testid="retailflow-mobile-compact-bar"
        className="flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white p-1.5 shadow-sm md:hidden"
      >
        <button
          type="button"
          data-compact-touch="true"
          data-testid="retailflow-mobile-utilities-toggle"
          onClick={onToggleMobileOpen}
          className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold shadow-sm ${
            mobileOpen
              ? 'bg-slate-900 text-white'
              : 'bg-emerald-700 text-white'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
          <span>
            {mobileOpen
              ? (isHi ? 'बंद' : 'Close')
              : (isHi ? `मेनू (${retailModules.length})` : `Menu (${retailModules.length})`)}
          </span>
          {mobileOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rf-independent-scroll">
          {mobileQuickStrip.map((item) => (
            <button
              key={item.mode}
              type="button"
              data-compact-touch="true"
              onClick={() => onSelectView(item.mode)}
              className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${
                viewMode === item.mode
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {isHi ? item.hi : item.en}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsed Slim Icon Rail (Tablets & Laptops when user maximizes center data-entry space) */}
      {menuCollapsed && (
        <div
          data-testid="retailflow-collapsed-rail"
          className="hidden md:flex md:h-full md:flex-col md:items-center md:gap-1.5 md:overflow-y-auto rf-independent-scroll rounded-2xl border-2 border-emerald-200 bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            data-testid="retailflow-rail-expand-btn"
            onClick={onToggleMenuCollapsed}
            title={isHi ? 'बायाँ मेनू खोलें' : 'Expand Left Menu'}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
          {collapsedRailShortcuts.map((sc) => (
            <button
              key={sc.mode}
              type="button"
              onClick={() => onSelectView(sc.mode)}
              title={isHi ? sc.shortHi : sc.shortEn}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border text-[10px] font-black transition ${
                viewMode === sc.mode
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-emerald-50'
              }`}
            >
              {isHi ? sc.shortHi : sc.shortEn}
            </button>
          ))}
        </div>
      )}

      {/* Independent Scrollable Left Menu Rail (NEVER chains scroll to the main screen!) */}
      <aside
        ref={menuScrollRef as React.RefObject<HTMLElement>}
        onScroll={onMenuScroll}
        data-testid="retailflow-left-utility-rail"
        className={`${
          menuCollapsed
            ? 'hidden'
            : mobileOpen
              ? 'flex max-h-[56dvh] md:max-h-none'
              : 'hidden md:flex'
        } min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rf-independent-scroll rounded-2xl md:h-full md:pr-1 pb-2`}
      >
        {/* Tablet/Desktop Compact Rail Header with 1-tap Collapse */}
        <div className="hidden md:flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-emerald-950">
            <LayoutGrid className="h-3.5 w-3.5 text-emerald-700" />
            <span>{isHi ? 'RetailFlow मेनू' : 'RetailFlow Menu'}</span>
          </span>
          <button
            type="button"
            data-testid="retailflow-rail-collapse-btn"
            onClick={onToggleMenuCollapsed}
            title={isHi ? 'मेनू छोटा करें' : 'Collapse Menu for More Screen Space'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 1. B2B Marketplace Shortcuts Card (Collapsible for smart space use) */}
        <div
          data-testid="retailflow-b2b-left-card"
          className="w-full shrink-0 rounded-2xl border-2 border-cyan-300 bg-white p-2.5 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setB2bSectionOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl border-l-4 border-l-cyan-600 bg-cyan-50 px-2.5 py-1.5 text-left"
          >
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-cyan-950">
                <Link2 className="h-3.5 w-3.5 text-cyan-700 shrink-0" />
                <span>{isHi ? 'B2B मार्केटप्लेस' : 'B2B Marketplace'}</span>
              </p>
              <p className="text-[10px] font-semibold text-cyan-800">
                {isHi ? 'डिस्ट्रीब्यूटर आमंत्रण, KYC व ऑर्डर' : 'Invites, KYC, History & Orders'}
              </p>
            </div>
            {b2bSectionOpen ? <ChevronUp className="h-3.5 w-3.5 text-cyan-800 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 text-cyan-800 shrink-0" />}
          </button>
          {b2bSectionOpen && (
            <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-1">
              <button
                type="button"
                data-testid="rf-b2b-card-connections"
                onMouseEnter={() => onPreloadView('DIST_LINK')}
                onClick={() => onSelectView('DIST_LINK')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'DIST_LINK' ? 'border-cyan-700 bg-cyan-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-cyan-50'
                }`}
              >
                {isHi ? 'कनेक्शन, KYC व इतिहास' : 'Connections, KYC & History'}
              </button>
              <button
                type="button"
                data-testid="rf-b2b-card-browse"
                onMouseEnter={() => onPreloadView('BUY_B2B')}
                onClick={() => onSelectB2bView('BROWSE')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'BUY_B2B' && retailerB2bSubView === 'BROWSE' ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-emerald-50'
                }`}
              >
                {isHi ? 'खरीदें — Buy from Distributor' : 'Buy from Distributor'}
              </button>
              <button
                type="button"
                data-testid="rf-b2b-card-orders"
                onClick={() => onSelectB2bView('MY_ORDERS')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'BUY_B2B' && retailerB2bSubView === 'MY_ORDERS' ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-indigo-50'
                }`}
              >
                {isHi ? 'ऑर्डर ट्रैक करें — Track Orders' : 'Track Orders & Delivery'}
              </button>
              <button
                type="button"
                data-testid="rf-b2b-card-finance"
                onClick={() => onSelectB2bView('FINANCE')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'BUY_B2B' && retailerB2bSubView === 'FINANCE' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {isHi ? 'सप्लायर के बिल और भुगतान' : 'Supplier Bills & Payments'}
              </button>
              <button
                type="button"
                data-testid="rf-b2b-card-claims"
                onClick={() => onSelectB2bView('CLAIMS_BI')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'BUY_B2B' && retailerB2bSubView === 'CLAIMS_BI' ? 'border-rose-700 bg-rose-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-rose-50'
                }`}
              >
                {isHi ? 'खराब या कम आए माल की शिकायत' : 'Damage/Shortage Claims'}
              </button>
              <button
                type="button"
                data-testid="rf-b2b-card-demo"
                onClick={() => onSelectB2bView('DEMO_NET')}
                className={`min-h-[36px] rounded-xl border px-2.5 py-1 text-left text-[11px] font-extrabold transition ${
                  viewMode === 'BUY_B2B' && retailerB2bSubView === 'DEMO_NET' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100'
                }`}
              >
                {isHi ? 'B2B डेमो सैंडबॉक्स' : 'B2B Demo Sandbox'}
              </button>
            </div>
          )}
        </div>

        {/* 2. Quick Daily Counter & Shop Tools (Collapsible) */}
        {coreBillingEnabled && (
          <div data-testid="retailflow-quick-utilities-card" className="w-full shrink-0 rounded-2xl border-2 border-emerald-200 bg-white p-2.5 shadow-sm space-y-2">
            <button
              type="button"
              onClick={() => setToolsSectionOpen((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-emerald-950">
                <ShoppingBag className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <span>{isHi ? 'दैनिक काउंटर और टूल्स' : 'Quick Counter & Tools'}</span>
              </span>
              {toolsSectionOpen ? <ChevronUp className="h-3.5 w-3.5 text-emerald-800" /> : <ChevronDown className="h-3.5 w-3.5 text-emerald-800" />}
            </button>
            {toolsSectionOpen && (
              <>
                <div className="grid grid-cols-2 gap-1">
                  {quickTools.map((qt) => {
                    const active = viewMode === qt.mode;
                    const activeCls =
                      qt.highlight === 'amber'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : qt.highlight === 'indigo'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-emerald-700 bg-emerald-700 text-white';
                    const idleCls =
                      qt.highlight === 'amber'
                        ? 'border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-emerald-50';
                    return (
                      <button
                        key={qt.mode}
                        type="button"
                        data-testid={`retailflow-tab-${qt.mode}`}
                        onMouseEnter={() => onPreloadView(qt.mode)}
                        onFocus={() => onPreloadView(qt.mode)}
                        onClick={() => onSelectView(qt.mode)}
                        className={`min-h-[36px] rounded-xl border px-2 py-1 text-left text-[11px] font-extrabold leading-tight transition ${
                          active ? activeCls : idleCls
                        }`}
                      >
                        {isHi ? qt.labelHi : qt.labelEn}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                  {onExportData && (
                    <button
                      type="button"
                      data-testid="retailflow-export-data-btn"
                      onClick={onExportData}
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <Download className="h-3 w-3 shrink-0" />
                      <span>{isHi ? 'डेटा Export' : 'Export'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="retailflow-open-reports-btn"
                    onClick={() => onNavigateTab('analytics')}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center rounded-lg bg-emerald-700 px-2 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-800"
                  >
                    <span>{isHi ? 'Reports Hub' : 'Reports Hub'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* 3. All 13 RetailFlow Shop Utility Cards (Compact Vertical Rail — Smart Density!) */}
        <div
          data-testid="retailflow-utility-left-panel"
          className="w-full shrink-0 rounded-2xl border-2 border-slate-200 bg-white p-2.5 shadow-sm space-y-2"
        >
          <div className="space-y-1.5">
            <p className="flex items-center justify-between text-[11px] font-black uppercase tracking-wide text-slate-900">
              <span className="flex items-center gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <span>{isHi ? `दुकान उपयोगिता कार्ड (${retailModules.length})` : `Shop Utility Cards (${retailModules.length})`}</span>
              </span>
            </p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                data-testid="retailflow-utility-search"
                value={utilityQuery}
                onChange={(e) => setUtilityQuery(e.target.value)}
                placeholder={isHi ? 'उपयोगिता खोजें...' : 'Filter utilities...'}
                className="min-h-[34px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-[11px] font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {filteredModules.map((mod) => {
              const enabled = isModEnabled(mod.id);
              const mappedView = RETAIL_MODULE_TO_VIEW[mod.id] ?? 'COUNTER';
              const isCurrent = viewMode === mappedView;
              return (
                <div
                  key={mod.id}
                  data-testid={`retail-module-card-${mod.id}`}
                  className={`rounded-xl border p-2 text-xs transition ${
                    isCurrent
                      ? 'border-emerald-600 bg-emerald-50/90 shadow-sm ring-1 ring-emerald-500/40'
                      : enabled
                        ? 'border-emerald-100 bg-white hover:border-emerald-300'
                        : 'border-slate-200 bg-slate-50/80'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`retailflow-tab-${mappedView}`}
                    onMouseEnter={() => onPreloadView(mappedView)}
                    onFocus={() => onPreloadView(mappedView)}
                    onClick={() => onSelectView(mappedView)}
                    className="w-full text-left space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className={`truncate text-[11px] font-extrabold ${isCurrent ? 'text-emerald-950' : 'text-slate-900'}`}>
                        {isHi ? mod.labelHinglish : mod.labelEn}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                          enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {enabled ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                        <span>{enabled ? (isHi ? 'चालू' : 'Active') : (isHi ? 'बंद' : 'Locked')}</span>
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-slate-600">
                      {isHi ? mod.descriptionHinglish : mod.descriptionEn}
                    </p>
                  </button>

                  <div className="mt-1.5">
                    {enabled ? (
                      <button
                        type="button"
                        data-compact-touch="true"
                        data-testid={`retail-module-open-${mod.id}`}
                        onMouseEnter={() => onPreloadView(mappedView)}
                        onClick={() => onSelectView(mappedView)}
                        className={`min-h-[30px] w-full rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition ${
                          isCurrent
                            ? 'bg-emerald-800 text-white'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {isCurrent
                          ? (isHi ? 'खुला है ✓' : 'Open Now ✓')
                          : mod.id === 'RETAIL_CORE_BILLING'
                            ? (isHi ? 'काउंटर POS खोलें' : 'Open Counter POS')
                            : (isHi ? 'खोलें' : 'Open')}
                      </button>
                    ) : requested[mod.id] ? (
                      <p className="py-0.5 text-center text-[10px] font-bold text-emerald-700">
                        {isHi ? 'Vendor को अनुरोध भेजा गया' : 'Requested from Vendor'}
                      </p>
                    ) : (
                      <button
                        type="button"
                        data-compact-touch="true"
                        data-testid={`retail-module-ask-${mod.id}`}
                        onClick={() => onAskVendorToEnable(mod.id, mod.labelEn)}
                        className="flex min-h-[30px] w-full items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <Send className="h-3 w-3 shrink-0" />
                        <span>{isHi ? 'Vendor से चालू करवाएँ' : 'Ask vendor to enable'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
