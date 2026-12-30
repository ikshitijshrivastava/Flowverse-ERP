import React, { useState } from 'react';
import {
  BarChart3, Building, ChevronDown, ChevronRight, ClipboardCheck, Eye, FileText, Grid,
  IndianRupee, LayoutDashboard, Link2, Lock, MapPin, Package, PanelLeftClose,
  PanelLeftOpen, Search, Settings, ShoppingBag, ShoppingCart, Sliders, Store, Truck, X
} from 'lucide-react';
import { AppLanguage, SaasFeatureFlag, SuiteProductId, UserProfile } from '../types/domain';
import { APP_VERSION_INFO } from '../lib/appVersion';
import { FvLogoPrefix } from './FvLogoPrefix';
import { BusinessProfileConfig, getBusinessProfileMeta } from '../lib/businessProfilePreset';
import { AppTabId } from '../lib/helpIndex';
import { ROLE_LABELS } from '../lib/rbac';
import { getIndianFinancialYear } from '../lib/indianFormat';
import { t } from '../lib/i18n';
import {
  getGroupChipForLang,
  getGroupSubtitleForLang,
  getGroupTitleForLang,
  getScreenMicroHelp,
  inferGroupIdFromTitle,
  NAV_GROUP_META,
  NavGroupId
} from '../lib/navigationMeta';

export interface SidebarGroup {
  id?: NavGroupId;
  title: string;
  subtitle?: string;
  items: Array<[AppTabId, string, React.ComponentType<{ className?: string }>]>;
}

interface SidebarProps {
  user: UserProfile;
  lang: AppLanguage;
  activeTab: AppTabId;
  setActiveTab: (tab: AppTabId) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  displayedSidebarGroups: SidebarGroup[];
  allSidebarGroups?: SidebarGroup[];
  moreMenuGroups?: SidebarGroup[];
  businessProfile?: BusinessProfileConfig;
  hiddenByProfileCount?: number;
  onOpenBusinessProfile?: () => void;
  onShowEverything?: () => void;
  activeProduct?: SuiteProductId;
  enabledProducts?: SuiteProductId[];
  onSwitchProduct?: (productId: SuiteProductId) => void;
  onOpenSuiteHome?: () => void;
  allowedTabsSet: Set<AppTabId>;
  lockedTabsMap?: Partial<Record<AppTabId, SaasFeatureFlag>>;
  unresolvedExceptionsCount?: number;
  advancedHiddenCount: number;
  simpleMode: boolean;
  canToggleSimpleMode: boolean;
  onToggleSimpleMode: () => void;
  onChangeLang?: (lang: AppLanguage) => void;
}

export const AppSidebar: React.FC<SidebarProps> = ({
  user,
  lang,
  activeTab,
  setActiveTab,
  sidebarCollapsed,
  setSidebarCollapsed,
  mobileMenuOpen,
  setMobileMenuOpen,
  displayedSidebarGroups,
  allSidebarGroups,
  moreMenuGroups,
  businessProfile,
  hiddenByProfileCount = 0,
  onOpenBusinessProfile,
  onShowEverything,
  activeProduct = 'DISTRIBUTIONFLOW',
  enabledProducts,
  onSwitchProduct,
  onOpenSuiteHome,
  allowedTabsSet,
  lockedTabsMap = {},
  unresolvedExceptionsCount = 0,
  advancedHiddenCount,
  simpleMode,
  canToggleSimpleMode,
  onToggleSimpleMode,
  onChangeLang
}) => {
  const [moreGridOpen, setMoreGridOpen] = useState(false);
  const [moreSearch, setMoreSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<NavGroupId | 'ALL'>('ALL');
  const [collapsedDesktopGroups, setCollapsedDesktopGroups] = useState<Record<string, boolean>>({});
  const [collapsedMobileGroups, setCollapsedMobileGroups] = useState<Record<string, boolean>>({});

  // Primary 4 mobile bottom-bar tabs: Home, Bill, Stock, Collect (+ role fallbacks) + 5th slot = "More"
  const preferredBottomTabs: Array<[AppTabId, string, React.ComponentType<{ className?: string }>]> = [
    ['dashboard', t(lang, 'bottomHome'), LayoutDashboard],
    ['billing', t(lang, 'bottomBill'), FileText],
    ['inventory', t(lang, 'bottomStock'), Package],
    ['collections', t(lang, 'bottomCollect'), IndianRupee],
    ['orders', t(lang, 'orders'), ClipboardCheck],
    ['sfa', 'SFA', MapPin],
    ['delivery', 'POD', Truck],
    ['principal', 'Principal', Building]
  ];
  const primaryBottomFour = preferredBottomTabs
    .filter(([id]) => allowedTabsSet.has(id))
    .slice(0, 4);
  const primaryBottomSet = new Set<AppTabId>(primaryBottomFour.map(([id]) => id));

  const GROUP_ICONS: Record<NavGroupId, React.ComponentType<{ className?: string }>> = {
    simple: Store,
    sales: ShoppingBag,
    buy: ShoppingCart,
    stock: Package,
    money: IndianRupee,
    field: MapPin,
    reports: BarChart3,
    setup: Settings
  };

  const fullRoleGroups = (moreMenuGroups ?? allSidebarGroups ?? displayedSidebarGroups).map((g) => {
    const gid = g.id ?? inferGroupIdFromTitle(g.title);
    const meta = NAV_GROUP_META[gid];
    return {
      ...g,
      resolvedId: gid,
      meta,
      displayTitle: g.title || getGroupTitleForLang(meta, lang),
      displaySubtitle: g.subtitle || getGroupSubtitleForLang(meta, lang)
    };
  });

  const totalRoleScreenCount = fullRoleGroups.reduce((sum, g) => sum + g.items.length, 0);

  const filteredMobileGroups = fullRoleGroups
    .filter((g) => selectedCategory === 'ALL' || g.resolvedId === selectedCategory)
    .map((g) => {
      if (!moreSearch.trim()) return g;
      const q = moreSearch.trim().toLowerCase();
      return {
        ...g,
        items: g.items.filter(([id, label]) => {
          const help = getScreenMicroHelp(id, lang).toLowerCase();
          return (
            label.toLowerCase().includes(q) ||
            help.includes(q) ||
            g.displayTitle.toLowerCase().includes(q) ||
            id.toLowerCase().includes(q)
          );
        })
      };
    })
    .filter((g) => g.items.length > 0);

  const isMoreTabActive = !primaryBottomSet.has(activeTab);

  const toggleDesktopGroup = (key: string) => {
    setCollapsedDesktopGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMobileGroup = (key: string) => {
    setCollapsedMobileGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      {/* Collapsible Grouped Left Sidebar (Tablet & Desktop md:+) with Clear Group Header vs Subgroup Hierarchy */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 md:flex print:hidden ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-100 px-3">
          {!sidebarCollapsed && (
            <div className="truncate">
              <p className="inline-flex items-center gap-1.5 truncate text-sm font-bold text-slate-900"><FvLogoPrefix size={18} /><span className="truncate">DistributionFlow-ERP</span></p>
              <p data-testid="sidebar-version-badge" className="truncate text-[10px] text-slate-500">{getIndianFinancialYear()} • {APP_VERSION_INFO.shortTag}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Simple Mode / Advanced Mode Switch */}
        {canToggleSimpleMode && (
          <div className="border-b border-slate-100 p-2.5">
            <button
              type="button"
              data-testid="sidebar-simple-mode-toggle"
              onClick={onToggleSimpleMode}
              title={simpleMode ? 'Turn on Advanced Mode to see all ERP modules' : 'Switch back to Simple Mode (5 core screens)'}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                simpleMode
                  ? 'border-blue-200 bg-blue-50 text-indigo-800 hover:bg-indigo-100'
                  : 'border-slate-200 bg-slate-900 text-white hover:bg-slate-800'
              } ${sidebarCollapsed ? 'justify-center' : ''}`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Sliders className="h-3.5 w-3.5 shrink-0" />
                {!sidebarCollapsed && (
                  <span>{simpleMode ? 'Simple Mode' : 'Advanced Mode'}</span>
                )}
              </span>
              {!sidebarCollapsed && (
                <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${simpleMode ? 'bg-white text-blue-700' : 'bg-slate-700 text-slate-200'}`}>
                  {simpleMode ? `+${advancedHiddenCount}` : 'All'}
                </span>
              )}
            </button>
            {!sidebarCollapsed && (
              <p className="mt-1 px-1 text-[10px] text-slate-500">
                {simpleMode
                  ? '5 daily screens. Tap above for Advanced Mode.'
                  : 'All modules grouped below. Tap for Simple Mode.'}
              </p>
            )}
          </div>
        )}

        <nav className="flex-1 space-y-3 overflow-y-auto p-2.5">
          {allowedTabsSet.has('b2bTrade') && (
            <div data-testid="sidebar-b2b-network-card" className="rounded-2xl border-2 border-cyan-300 bg-cyan-50/70 p-2 shadow-sm">
              <button
                type="button"
                data-testid="sidebar-nav-b2bTrade"
                onClick={() => setActiveTab('b2bTrade')}
                title={sidebarCollapsed ? 'B2B Trade Network' : 'Connections, KYC, History, Orders, GST Bills & Claims'}
                className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-extrabold transition ${
                  activeTab === 'b2bTrade'
                    ? 'bg-cyan-700 text-white shadow-sm'
                    : 'bg-white text-cyan-950 hover:bg-cyan-100'
                } ${sidebarCollapsed ? 'justify-center' : ''}`}
              >
                <Link2 className={`h-4 w-4 shrink-0 ${activeTab === 'b2bTrade' ? 'text-white' : 'text-cyan-700'}`} />
                {!sidebarCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black">
                      {lang === 'hinglish' || lang === 'hi' ? 'B2B मार्केटप्लेस' : 'B2B Marketplace'}
                    </p>
                    <p className={`truncate text-[10px] font-semibold ${activeTab === 'b2bTrade' ? 'text-cyan-100' : 'text-cyan-800'}`}>
                      {lang === 'hinglish' || lang === 'hi' ? 'कैटलॉग, रेट, ऑर्डर, बिल व भुगतान' : 'Catalog, Prices, Orders, Bills & Pay'}
                    </p>
                  </div>
                )}
              </button>
            </div>
          )}
          {displayedSidebarGroups.map((group) => {
            const gid = group.id ?? inferGroupIdFromTitle(group.title);
            const meta = NAV_GROUP_META[gid];
            const hasActiveChild = group.items.some(([id]) => id === activeTab);
            const isCollapsed = !sidebarCollapsed && Boolean(collapsedDesktopGroups[group.title]) && !hasActiveChild;
            const groupHasExcBadge = group.items.some(([id]) => id === 'exceptions') && unresolvedExceptionsCount > 0;

            return (
              <div key={group.title} className="space-y-1">
                {/* Distinct Group Header Bar */}
                {!sidebarCollapsed && (
                  <button
                    type="button"
                    data-testid={`sidebar-group-header-${gid}`}
                    onClick={() => toggleDesktopGroup(group.title)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border-l-4 px-2.5 py-2 text-left transition ${meta.headerBg} ${meta.headerText} ${meta.accentBar}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-extrabold uppercase tracking-wide">
                        {group.title}
                      </p>
                      <p className="truncate text-[9px] opacity-75">
                        {group.subtitle || getGroupSubtitleForLang(meta, lang)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {isCollapsed && groupHasExcBadge && (
                        <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          {unresolvedExceptionsCount}
                        </span>
                      )}
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                      )}
                    </div>
                  </button>
                )}

                {/* Indented Subgroup Items */}
                {!isCollapsed && (
                  <div className={sidebarCollapsed ? 'space-y-1' : 'ml-2 space-y-0.5 border-l-2 border-slate-100 pl-2'}>
                    {group.items.map(([id, label, Icon]) => {
                      const isActive = activeTab === id;
                      const isLocked = Boolean(lockedTabsMap[id]);
                      const showExcBadge = id === 'exceptions' && unresolvedExceptionsCount > 0 && !isLocked;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`sidebar-nav-${id}`}
                          data-locked={isLocked ? 'true' : undefined}
                          onClick={() => setActiveTab(id)}
                          title={sidebarCollapsed ? label : getScreenMicroHelp(id, lang)}
                          className={`relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                          } ${sidebarCollapsed ? 'justify-center' : ''}`}
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : meta.iconColor}`} />
                          {!sidebarCollapsed && <span className="flex-1 truncate text-left">{label}</span>}
                          {!sidebarCollapsed && isLocked && (
                            <Lock data-testid={`sidebar-lock-${id}`} className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Locked module" />
                          )}
                          {showExcBadge && (
                            <span
                              data-testid="exceptions-menu-badge"
                              className={`flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white ${
                                sidebarCollapsed ? 'absolute -right-0.5 -top-0.5 h-4 min-w-[16px] px-1 text-[9px]' : ''
                              }`}
                            >
                              {unresolvedExceptionsCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
              {!sidebarCollapsed && businessProfile && onOpenBusinessProfile && (
          <div className="border-t border-slate-100 p-2.5 space-y-1.5">
            <button
              type="button"
              data-testid="sidebar-business-profile-btn"
              onClick={onOpenBusinessProfile}
              className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-left text-[11px] font-bold text-indigo-900 hover:bg-indigo-100"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Store className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="truncate">
                  {businessProfile.showEverything
                    ? (lang === 'hinglish' || lang === 'hi' ? 'सब कुछ चालू' : 'Show Everything')
                    : (lang === 'hinglish' || lang === 'hi'
                        ? getBusinessProfileMeta(businessProfile.profile).titleHinglish.split('(')[0].trim()
                        : getBusinessProfileMeta(businessProfile.profile).titleEn)}
                </span>
              </span>
              <span className="shrink-0 text-[10px] underline">
                {lang === 'hinglish' || lang === 'hi' ? 'बदलें' : 'Change'}
              </span>
            </button>
            {hiddenByProfileCount > 0 && onShowEverything && (
              <button
                type="button"
                data-testid="sidebar-show-everything-btn"
                onClick={onShowEverything}
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>
                  {lang === 'hinglish' || lang === 'hi'
                    ? `सब कुछ दिखाएँ (+${hiddenByProfileCount})`
                    : `Show everything (+${hiddenByProfileCount})`}
                </span>
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Slide-Out Drawer (Fallback if opened programmatically) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/60 md:hidden print:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="flex h-full w-72 flex-col bg-white p-4 shadow-2xl safe-area-top safe-area-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="inline-flex items-center gap-1.5 font-bold text-slate-900"><FvLogoPrefix size={18} /><span>DistributionFlow-ERP</span></p>
                <p className="text-[11px] text-slate-500">{ROLE_LABELS[user.role]} • {user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Navigation Drawer"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto">
              {allowedTabsSet.has('b2bTrade') && (
                <div data-testid="drawer-b2b-network-card" className="rounded-2xl border-2 border-cyan-300 bg-cyan-50 p-2">
                  <button
                    type="button"
                    data-testid="drawer-nav-b2bTrade"
                    onClick={() => { setActiveTab('b2bTrade'); setMobileMenuOpen(false); }}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-extrabold ${
                      activeTab === 'b2bTrade' ? 'bg-cyan-700 text-white' : 'bg-white text-cyan-950'
                    }`}
                  >
                    <Link2 className="h-4 w-4 shrink-0" />
                    <span>{lang === 'hinglish' || lang === 'hi' ? 'B2B मार्केटप्लेस (KYC, कैटलॉग व ऑर्डर)' : 'B2B Marketplace (KYC, Catalog & Orders)'}</span>
                  </button>
                </div>
              )}
              {fullRoleGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className={`rounded-xl border-l-4 px-2.5 py-1.5 ${group.meta.headerBg} ${group.meta.headerText} ${group.meta.accentBar}`}>
                    <p className="text-[11px] font-extrabold uppercase tracking-wide">{group.displayTitle}</p>
                  </div>
                  <div className="ml-2 space-y-1 border-l-2 border-slate-100 pl-2">
                    {group.items.map(([id, label, Icon]) => {
                      const showExcBadge = id === 'exceptions' && unresolvedExceptionsCount > 0;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`drawer-nav-${id}`}
                          onClick={() => { setActiveTab(id); setMobileMenuOpen(false); }}
                          className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-medium ${
                            activeTab === id ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="flex-1 truncate">{label}</span>
                          {showExcBadge && (
                            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              {unresolvedExceptionsCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Categorized "Menu & All Screens" Modal for Phones (Clear Group Headers + 2-Col Subgroups with Plain-English Hints + Search) */}
      {moreGridOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All Screens"
          data-testid="mobile-more-grid"
          className="fixed inset-0 z-50 flex flex-col bg-slate-100 md:hidden print:hidden safe-area-top safe-area-bottom"
        >
          {/* Sticky Top Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">{t(lang, 'allScreensTitle')}</h2>
              <p data-testid="mobile-more-version-badge" className="truncate text-[11px] text-slate-500">
                {ROLE_LABELS[user.role]} • {totalRoleScreenCount} screens • {APP_VERSION_INFO.shortTag}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setMoreGridOpen(false); setMoreSearch(''); setSelectedCategory('ALL'); }}
              aria-label="Close All Screens Grid"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Search + Quick Mode & Language Bar */}
          <div className="space-y-1.5 border-b border-slate-200 bg-white px-3 py-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search screens"
                data-testid="mobile-more-search-input"
                value={moreSearch}
                onChange={(e) => setMoreSearch(e.target.value)}
                placeholder={t(lang, 'searchScreensPlaceholder')}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-3 text-base focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            {onSwitchProduct && ((enabledProducts?.length ?? 1) > 1 || onOpenSuiteHome) && (
              <div data-testid="mobile-more-product-switcher" className="flex items-center gap-1.5 overflow-x-auto pb-0.5 rf-independent-scroll">
                {(['DISTRIBUTIONFLOW', 'RETAILFLOW'] as const).map((pid) => {
                  const isActive = activeProduct === pid;
                  const isEntitled = !enabledProducts || enabledProducts.includes(pid);
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-compact-touch="true"
                      data-testid={`more-switch-product-${pid}`}
                      onClick={() => {
                        setMoreGridOpen(false);
                        if (isEntitled) onSwitchProduct(pid);
                        else onOpenSuiteHome?.();
                      }}
                      className={`flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold ${
                        isActive ? 'border-indigo-600 bg-blue-600 text-white' : isEntitled ? 'border-slate-200 bg-slate-50 text-slate-800' : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <FvLogoPrefix size={16} />
                      <span>{pid === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow'}</span>
                      {!isEntitled && <Lock className="h-3 w-3" />}
                    </button>
                  );
                })}
                {onOpenSuiteHome && (
                  <button
                    type="button"
                    data-compact-touch="true"
                    data-testid="more-open-suite-home-btn"
                    onClick={() => { setMoreGridOpen(false); onOpenSuiteHome(); }}
                    className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-indigo-800"
                  >
                    <Grid className="h-3.5 w-3.5" />
                    <span>Suite Home</span>
                  </button>
                )}
              </div>
            )}

            {/* Relocated 1-Tap Simple/Advanced & Quick EN/हिंदी Controls */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 rf-independent-scroll">
              {canToggleSimpleMode && (
                <button
                  type="button"
                  data-compact-touch="true"
                  data-testid="mobile-menu-simple-toggle"
                  onClick={onToggleSimpleMode}
                  className={`flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold ${
                    simpleMode
                      ? 'border-blue-200 bg-blue-50 text-indigo-800'
                      : 'border-slate-800 bg-slate-900 text-white'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>{simpleMode ? 'Simple Mode' : 'Advanced Mode'}</span>
                </button>
              )}

              {businessProfile && onOpenBusinessProfile && (
                <button
                  type="button"
                  data-compact-touch="true"
                  data-testid="mobile-business-profile-btn"
                  onClick={() => {
                    setMoreGridOpen(false);
                    onOpenBusinessProfile();
                  }}
                  className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-indigo-800"
                >
                  <Store className="h-3.5 w-3.5" />
                  <span>
                    {businessProfile.showEverything
                      ? (lang === 'hinglish' || lang === 'hi' ? 'सब कुछ चालू' : 'Showing All')
                      : (lang === 'hinglish' || lang === 'hi'
                          ? getBusinessProfileMeta(businessProfile.profile).titleHinglish.split('(')[0].trim()
                          : getBusinessProfileMeta(businessProfile.profile).titleEn)}
                  </span>
                </button>
              )}

              {hiddenByProfileCount > 0 && onShowEverything && (
                <button
                  type="button"
                  data-testid="mobile-show-everything-btn"
                  onClick={onShowEverything}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'hinglish' || lang === 'hi'
                      ? `सब कुछ दिखाएँ (+${hiddenByProfileCount})`
                      : `Show everything (+${hiddenByProfileCount})`}
                  </span>
                </button>
              )}

              {onChangeLang && (
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                  {([
                    ['en', 'English'],
                    ['hinglish', 'हिंग्लिश']
                  ] as const).map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      data-compact-touch="true"
                      data-testid={`mobile-lang-${code}`}
                      onClick={() => onChangeLang(code)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                        lang === code ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Category Jump Chips (Only when 2+ groups exist) */}
            {fullRoleGroups.length > 1 && (
              <div
                data-testid="mobile-more-category-chips"
                className="flex gap-1.5 overflow-x-auto pb-0.5"
              >
                <button
                  type="button"
                  data-compact-touch="true"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    selectedCategory === 'ALL'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lang === 'hi' || lang === 'hinglish' ? 'सभी' : 'All'} ({totalRoleScreenCount})
                </button>
                {fullRoleGroups.map((g) => {
                  const GroupIcon = GROUP_ICONS[g.resolvedId] ?? Settings;
                  return (
                    <button
                      key={g.resolvedId}
                      type="button"
                      data-compact-touch="true"
                      data-testid={`mobile-cat-chip-${g.resolvedId}`}
                      onClick={() => setSelectedCategory(g.resolvedId)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        selectedCategory === g.resolvedId
                          ? 'bg-blue-600 text-white'
                          : `${g.meta.headerBg} ${g.meta.headerText}`
                      }`}
                    >
                      <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{getGroupChipForLang(g.meta, lang)} ({g.items.length})</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Grouped Sections (Clear Group Header Banners -> 2-Column Readable Subgroup Cards) */}
          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {filteredMobileGroups.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No screens match &ldquo;{moreSearch}&rdquo;.
              </div>
            ) : (
              filteredMobileGroups.map((group) => {
                const isGroupCollapsed = Boolean(collapsedMobileGroups[group.resolvedId]) && !moreSearch.trim();
                return (
                  <section
                    key={group.title}
                    data-testid={`mobile-more-group-${group.resolvedId}`}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    {/* Distinct Colored Group Header Banner */}
                    <button
                      type="button"
                      onClick={() => toggleMobileGroup(group.resolvedId)}
                      className={`flex w-full items-center justify-between gap-2 border-l-4 px-4 py-3 text-left ${group.meta.headerBg} ${group.meta.headerText} ${group.meta.accentBar}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {(() => { const GroupIcon = GROUP_ICONS[group.resolvedId] ?? Settings; return <GroupIcon className="h-4 w-4 shrink-0" />; })()}
                          <h3 className="truncate text-xs font-extrabold uppercase tracking-wider">
                            {group.displayTitle}
                          </h3>
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold">
                            {group.items.length}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate pl-4 text-[11px] opacity-80">
                          {group.displaySubtitle}
                        </p>
                      </div>
                      {isGroupCollapsed ? (
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-75" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 opacity-75" />
                      )}
                    </button>

                    {/* 2-Column Subgroup Cards with Icon + Title + Plain-English 1-Line Subtitle */}
                    {!isGroupCollapsed && (
                      <div className="grid grid-cols-2 gap-2.5 p-3">
                        {group.items.map(([id, label, Icon]) => {
                          const isActive = activeTab === id;
                          const isLocked = Boolean(lockedTabsMap[id]);
                          const showExcBadge = id === 'exceptions' && unresolvedExceptionsCount > 0 && !isLocked;
                          const microHelp = getScreenMicroHelp(id, lang);
                          return (
                            <button
                              key={id}
                              type="button"
                              data-testid={`more-grid-item-${id}`}
                              onClick={() => {
                                setActiveTab(id);
                                setMoreGridOpen(false);
                                setMoreSearch('');
                                setSelectedCategory('ALL');
                              }}
                              className={`relative flex min-h-[92px] flex-col items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                                isActive
                                  ? 'border-indigo-600 bg-blue-600 text-white shadow-md'
                                  : 'border-slate-200 bg-slate-50/60 text-slate-900 hover:border-indigo-300 hover:bg-blue-50/60'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span
                                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                    isActive ? 'bg-white/20 text-white' : `${group.meta.iconBoxBg} ${group.meta.iconColor}`
                                  }`}
                                >
                                  <Icon className="h-5 w-5" />
                                </span>
                                {showExcBadge && (
                                  <span
                                    data-testid="more-grid-exceptions-badge"
                                    className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white shadow"
                                  >
                                    {unresolvedExceptionsCount}
                                  </span>
                                )}
                                {isLocked && (
                                  <span
                                    data-testid={`more-grid-lock-${id}`}
                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-800"
                                    title="Locked module"
                                  >
                                    <Lock className="h-3.5 w-3.5" />
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 w-full">
                                <p className="text-xs font-bold leading-snug">{label}</p>
                                {microHelp && (
                                  <p
                                    className={`mt-0.5 line-clamp-2 text-[10px] leading-tight ${
                                      isActive ? 'text-indigo-100' : 'text-slate-500'
                                    }`}
                                  >
                                    {microHelp}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar: Home, Bill, Stock, Collect + More (Hidden inside Parent Vendor Console so Vendor Bottom Nav never overlaps!) */}
      {activeTab !== 'ownerConsole' && (
      <nav
        aria-label="Mobile Bottom Navigation"
        data-testid="mobile-bottom-nav"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-stretch justify-around border-t border-slate-200 bg-white/95 backdrop-blur md:hidden print:hidden safe-area-bottom"
      >
        {primaryBottomFour.map(([id, label, Icon]) => {
          const isActive = activeTab === id && !moreGridOpen;
          return (
            <button
              key={id}
              type="button"
              data-testid={`bottom-nav-${id}`}
              onClick={() => {
                setMoreGridOpen(false);
                setActiveTab(id);
              }}
              className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] transition ${
                isActive ? 'font-bold text-indigo-600' : 'font-medium text-slate-500'
              }`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${isActive ? 'bg-blue-50' : ''}`}>
                <Icon className="h-5 w-5" />
              </span>
              <span>{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          data-testid="mobile-bottom-more-btn"
          onClick={() => setMoreGridOpen((v) => !v)}
          className={`relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] transition ${
            moreGridOpen || isMoreTabActive ? 'font-bold text-indigo-600' : 'font-medium text-slate-500'
          }`}
        >
          <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${moreGridOpen || isMoreTabActive ? 'bg-blue-50' : ''}`}>
            <Grid className="h-5 w-5" />
            {unresolvedExceptionsCount > 0 && (
              <span
                data-testid="mobile-more-badge"
                className="absolute right-0.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white"
              >
                {unresolvedExceptionsCount}
              </span>
            )}
          </span>
          <span>{t(lang, 'moreTabLabel')}</span>
        </button>
      </nav>
      )}
    </>
  );
};
