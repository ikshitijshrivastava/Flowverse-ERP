import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { preloadModuleOnce, scheduleIdlePreload } from '../lib/modulePreloader';
import { PanelLeftClose, PanelLeftOpen, ShieldCheck, Store, WifiOff } from 'lucide-react';
import type {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  InventoryBatch,
  JournalEntry,
  ProductSKU,
  RetailDelivery,
  RetailPurchaseBill,
  SaasFeatureFlag,
  SalesOrder,
  StockMovement,
  TenantOrganisation,
  UserProfile
} from '../types/domain';
import { getModulesForProduct } from '../lib/productCatalogue';
import { isFlagEntitled } from '../lib/entitlementsEngine';
import { AppTabId } from '../lib/helpIndex';
import { DEFAULT_DEMO_COMPANY_SETTINGS } from '../lib/teamCompanyEngine';
import { buildKiranaDemoBatches, buildKiranaDemoProducts, KIRANA_DEMO_COMPANY_SETTINGS } from '../lib/retailKiranaDemoData';
import { RetailPosCounterPanel } from './retail/RetailPosCounterPanel';
import { captureB2bInviteFromWindowLocation } from '../lib/b2bInviteDeepLink';

const loadOffersPanel = () => import('./retail/RetailOffersLoyaltyPanel');
const loadPaymentsPanel = () => import('./retail/RetailPaymentsKhataPanel');
const loadOrderDeskPanel = () => import('./retail/RetailOrderDeskPanel');
const loadHomeDeliveryPanel = () => import('./retail/RetailHomeDeliveryPanel');
const loadPurchasesPanel = () => import('./retail/RetailPurchasesPanel');
const loadPurchaseScanPanel = () => import('./retail/RetailPurchaseScanPanel');
const loadStockControlPanel = () => import('./retail/RetailStockControlPanel');
const loadDayClosePanel = () => import('./retail/RetailDayClosePanel');
const loadBankReconPanel = () => import('./retail/RetailBankReconPanel');
const loadRetailReportsPanel = () => import('./retail/RetailReportsPanel');
const loadMultiOutletPanel = () => import('./retail/RetailMultiOutletPanel');
const loadDistLinkPanel = () => import('./retail/RetailDistributorLinkPanel');
const loadTillRegPanel = () => import('./retail/RetailTillRegistrationPanel');
const loadHardeningPanel = () => import('./retail/RetailHardeningPanel');
const loadUsabilityKitPanel = () => import('./retail/RetailUsabilityTestKitPanel');
const loadDemoPackPanel = () => import('./retail/RetailDemoDataPackPanel');
const loadBuyFromDistPanel = () => import('./b2b/RetailerBuyFromDistributorPanel');

const RetailOffersLoyaltyPanel = lazy(() => loadOffersPanel().then((m) => ({ default: m.RetailOffersLoyaltyPanel })));
const RetailPaymentsKhataPanel = lazy(() => loadPaymentsPanel().then((m) => ({ default: m.RetailPaymentsKhataPanel })));
const RetailOrderDeskPanel = lazy(() => loadOrderDeskPanel().then((m) => ({ default: m.RetailOrderDeskPanel })));
const RetailHomeDeliveryPanel = lazy(() => loadHomeDeliveryPanel().then((m) => ({ default: m.RetailHomeDeliveryPanel })));
const RetailPurchasesPanel = lazy(() => loadPurchasesPanel().then((m) => ({ default: m.RetailPurchasesPanel })));
const RetailPurchaseScanPanel = lazy(() => loadPurchaseScanPanel().then((m) => ({ default: m.RetailPurchaseScanPanel })));
const RetailStockControlPanel = lazy(() => loadStockControlPanel().then((m) => ({ default: m.RetailStockControlPanel })));
const RetailDayClosePanel = lazy(() => loadDayClosePanel().then((m) => ({ default: m.RetailDayClosePanel })));
const RetailBankReconPanel = lazy(() => loadBankReconPanel().then((m) => ({ default: m.RetailBankReconPanel })));
const RetailReportsPanel = lazy(() => loadRetailReportsPanel().then((m) => ({ default: m.RetailReportsPanel })));
const RetailMultiOutletPanel = lazy(() => loadMultiOutletPanel().then((m) => ({ default: m.RetailMultiOutletPanel })));
const RetailDistributorLinkPanel = lazy(() => loadDistLinkPanel().then((m) => ({ default: m.RetailDistributorLinkPanel })));
const RetailTillRegistrationPanel = lazy(() => loadTillRegPanel().then((m) => ({ default: m.RetailTillRegistrationPanel })));
const RetailHardeningPanel = lazy(() => loadHardeningPanel().then((m) => ({ default: m.RetailHardeningPanel })));
const RetailUsabilityTestKitPanel = lazy(() => loadUsabilityKitPanel().then((m) => ({ default: m.RetailUsabilityTestKitPanel })));
const RetailDemoDataPackPanel = lazy(() => loadDemoPackPanel().then((m) => ({ default: m.RetailDemoDataPackPanel })));
const RetailerBuyFromDistributorPanel = lazy(() => loadBuyFromDistPanel().then((m) => ({ default: m.RetailerBuyFromDistributorPanel })));
import { createDeliveryFromOrderAndBill } from '../lib/retailHomeDeliveryEngine';
import { LockedModuleGate } from './LockedModuleGate';
import { ShowMeHowClipButton } from './ShowMeHowClipButton';
import { OfflineReadyBadge } from './OfflineReadyBadge';
import { RetailOwnerTodayHome } from './retail/RetailOwnerTodayHome';
import { RetailVoiceCommandButton } from './retail/RetailVoiceCommandButton';
import { FvAppBrandLockup } from './FvLogoPrefix';
import { RetailFlowLeftUtilityPanel, type RfB2bSubView, type RfViewMode } from './retail/RetailFlowLeftUtilityPanel';
import { loadRetailFlowNavState, saveRetailFlowNavState } from '../lib/retailFlowNavPersistence';

interface Props {
  lang: AppLanguage;
  companyName: string;
  currentTenantOrg: TenantOrganisation | null;
  isSuperAdmin?: boolean;
  user?: UserProfile;
  companySettings?: CompanySettings;
  products?: ProductSKU[];
  batches?: InventoryBatch[];
  branches?: BranchWarehouse[];
  outletId?: string;
  isOnline?: boolean;
  standaloneMode?: boolean;
  requestedViewMode?: { mode: RfViewMode; nonce: number } | null;
  onSyncRetailDoc?: (collectionName: string, docId: string, record: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onSubmitLinkedB2BOrder?: (order: SalesOrder) => void;
  onAskVendorToEnable: (feature: SaasFeatureFlag, moduleTitle: string) => Promise<void> | void;
  onNavigateTab: (tab: AppTabId) => void;
  onExportData?: () => void;
  onNotify?: (msg: string) => void;
}

const EMPTY_PRODUCTS: ProductSKU[] = [];
const EMPTY_BATCHES: InventoryBatch[] = [];
const EMPTY_BRANCHES: BranchWarehouse[] = [];

export const RetailFlowWorkspacePanel: React.FC<Props> = ({
  lang,
  companyName,
  currentTenantOrg,
  isSuperAdmin = false,
  user,
  companySettings,
  products = EMPTY_PRODUCTS,
  batches = EMPTY_BATCHES,
  branches = EMPTY_BRANCHES,
  outletId = 'shop-main-01',
  isOnline = true,
  standaloneMode = false,
  requestedViewMode = null,
  onSyncRetailDoc,
  onPostSharedStockMovements,
  onPostSharedJournal,
  onSubmitLinkedB2BOrder,
  onAskVendorToEnable,
  onNavigateTab,
  onExportData,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [requested, setRequested] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const c1 = scheduleIdlePreload('rf-payments', loadPaymentsPanel, 2500);
    const c2 = scheduleIdlePreload('rf-dayclose', loadDayClosePanel, 4000);
    return () => { c1(); c2(); };
  }, []);
  const navTenantId = user?.tenantId ?? currentTenantOrg?.tenantId ?? 'retail-local';
  const initialPersistedNav = loadRetailFlowNavState(navTenantId, {
    hasB2bInviteDeepLink: Boolean(captureB2bInviteFromWindowLocation())
  });
  const [viewMode, setViewMode] = useState<RfViewMode>(() => initialPersistedNav.viewMode);
  const [retailerB2bSubView, setRetailerB2bSubView] = useState<RfB2bSubView>(() => initialPersistedNav.retailerB2bSubView);
  const [menuCollapsed, setMenuCollapsed] = useState<boolean>(() => initialPersistedNav.menuCollapsed);
  const [mobileUtilitiesOpen, setMobileUtilitiesOpen] = useState(false);
  const centerMainRef = useRef<HTMLElement | null>(null);
  const menuScrollRef = useRef<HTMLElement | null>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);

  const handlePreloadView = (mode: RfViewMode) => {
    if (mode === 'TILLS_SYNC') preloadModuleOnce('rf-TILLS_SYNC', loadTillRegPanel);
    else if (mode === 'OFFERS') preloadModuleOnce('rf-OFFERS', loadOffersPanel);
    else if (mode === 'PAYMENTS') preloadModuleOnce('rf-PAYMENTS', loadPaymentsPanel);
    else if (mode === 'ORDER_DESK') preloadModuleOnce('rf-ORDER_DESK', loadOrderDeskPanel);
    else if (mode === 'HOME_DELIVERY') preloadModuleOnce('rf-HOME_DELIVERY', loadHomeDeliveryPanel);
    else if (mode === 'PURCHASES') preloadModuleOnce('rf-PURCHASES', loadPurchasesPanel);
    else if (mode === 'SCAN_BILL') preloadModuleOnce('rf-SCAN_BILL', loadPurchaseScanPanel);
    else if (mode === 'STOCK_CONTROL') preloadModuleOnce('rf-STOCK_CONTROL', loadStockControlPanel);
    else if (mode === 'DAY_CLOSE') preloadModuleOnce('rf-DAY_CLOSE', loadDayClosePanel);
    else if (mode === 'BANK_RECON') preloadModuleOnce('rf-BANK_RECON', loadBankReconPanel);
    else if (mode === 'REPORTS') preloadModuleOnce('rf-REPORTS', loadRetailReportsPanel);
    else if (mode === 'MULTI_OUTLET') preloadModuleOnce('rf-MULTI_OUTLET', loadMultiOutletPanel);
    else if (mode === 'BUY_B2B') preloadModuleOnce('rf-BUY_B2B', loadBuyFromDistPanel);
    else if (mode === 'DIST_LINK') preloadModuleOnce('rf-DIST_LINK', loadDistLinkPanel);
    else if (mode === 'SAFETY_BACKUP') preloadModuleOnce('rf-SAFETY_BACKUP', loadHardeningPanel);
    else if (mode === 'DEMO_PACK') preloadModuleOnce('rf-DEMO_PACK', loadDemoPackPanel);
  };

  const scrollCenterIntoViewOnCompact = () => {
    setMobileUtilitiesOpen(false);
    if (centerMainRef.current) {
      centerMainRef.current.scrollTop = 0;
    }
    saveRetailFlowNavState(navTenantId, { mainScrollTop: 0 }, { syncUrlHash: false });
  };

  const handleSelectView = (mode: RfViewMode) => {
    handlePreloadView(mode);
    setViewMode(mode);
    scrollCenterIntoViewOnCompact();
  };

  const handleSelectB2bView = (sub: RfB2bSubView) => {
    handlePreloadView('BUY_B2B');
    setRetailerB2bSubView(sub);
    setViewMode('BUY_B2B');
    scrollCenterIntoViewOnCompact();
  };

  const activeScreenTitle = (() => {
    const map: Record<RfViewMode, [string, string]> = {
      COUNTER: ['Counter POS Billing', 'काउंटर POS बिलिंग'],
      TODAY: ['Shop Owner Today Summary', 'आज का दुकान सारांश'],
      TILLS_SYNC: ['Tills & Offline Sync', 'टिल्स और ऑफ़लाइन सिंक'],
      OFFERS: ['Offers & Loyalty Points', 'ऑफ़र और लॉयल्टी पॉइंट्स'],
      PAYMENTS: ['Payments & Consumer Khata', 'भुगतान और ग्राहक खाता'],
      ORDER_DESK: ['Order Desk (Phone / WhatsApp)', 'फ़ोन / WhatsApp ऑर्डर डेस्क'],
      HOME_DELIVERY: ['Local Home Delivery', 'होम डिलीवरी'],
      PURCHASES: ['Retail Supplier Purchases', 'सप्लायर खरीद बिल'],
      SCAN_BILL: ['Scan Purchase Bill (QR / Barcode)', 'बिल स्कैन (QR / बारकोड)'],
      STOCK_CONTROL: ['Shop Stock Control & Reorder', 'दुकान स्टॉक कंट्रोल'],
      DAY_CLOSE: ['Retail Counter Day Close', 'काउंटर दिन बंद (Day Close)'],
      BANK_RECON: ['Bank & UPI Reconciliation', 'बैंक और UPI मिलान'],
      REPORTS: ['Retail Shop Reports', 'दुकान रिपोर्ट्स'],
      MULTI_OUTLET: ['Multi-Outlet Retail Chains', 'मल्टी-आउटलेट प्रबंधन'],
      BUY_B2B: ['Buy from Connected Distributors', 'डिस्ट्रीब्यूटर से खरीदें'],
      DIST_LINK: ['Distributor Connections, KYC & History', 'डिस्ट्रीब्यूटर कनेक्शन, KYC और इतिहास'],
      SAFETY_BACKUP: ['Safety & Local Backup', 'सुरक्षा और बैकअप'],
      USABILITY_KIT: ['First-Time User Test Kit', 'यूज़र टेस्ट किट'],
      DEMO_PACK: ['3-Shop Demo Data Pack', '3-दुकान डेमो पैक'],
      MODULES: ['RetailFlow Utilities', 'RetailFlow उपयोगिताएँ']
    };
    const [en, hi] = map[viewMode];
    return isHi ? hi : en;
  })();
  const [counterSubReq, setCounterSubReq] = useState<'POS' | 'BILLS' | 'MISSED' | 'TILLS' | undefined>(() => initialPersistedNav.counterSubReq);

  useEffect(() => {
    if (requestedViewMode?.mode) {
      setViewMode(requestedViewMode.mode);
    }
  }, [requestedViewMode?.mode, requestedViewMode?.nonce]);

  // Persist active screen & sub-view immediately so ANY refresh / pull-to-refresh returns to the exact same screen!
  useEffect(() => {
    saveRetailFlowNavState(navTenantId, {
      viewMode,
      retailerB2bSubView,
      counterSubReq,
      menuCollapsed
    });
  }, [navTenantId, viewMode, retailerB2bSubView, counterSubReq, menuCollapsed]);

  // Restore independent scroll positions of Menu & Main screen after reload
  useEffect(() => {
    const saved = loadRetailFlowNavState(navTenantId);
    if (centerMainRef.current && saved.mainScrollTop > 0) {
      centerMainRef.current.scrollTop = saved.mainScrollTop;
    }
    if (menuScrollRef.current && saved.menuScrollTop > 0) {
      menuScrollRef.current.scrollTop = saved.menuScrollTop;
    }
  }, [navTenantId]);

  const scheduleScrollSave = () => {
    if (typeof window === 'undefined') return;
    if (scrollSaveTimerRef.current !== null) {
      window.clearTimeout(scrollSaveTimerRef.current);
    }
    scrollSaveTimerRef.current = window.setTimeout(() => {
      saveRetailFlowNavState(
        navTenantId,
        {
          mainScrollTop: centerMainRef.current?.scrollTop ?? 0,
          menuScrollTop: menuScrollRef.current?.scrollTop ?? 0
        },
        { syncUrlHash: false }
      );
    }, 180);
  };
  const [extraImportedProducts, setExtraImportedProducts] = useState<ProductSKU[]>([]);
  const [extraDemoBatches, setExtraDemoBatches] = useState<InventoryBatch[]>([]);
  const [confirmedScannedBill, setConfirmedScannedBill] = useState<RetailPurchaseBill | null>(null);
  const [dispatchedDeliveries, setDispatchedDeliveries] = useState<RetailDelivery[]>([]);
  const retailModules = getModulesForProduct('RETAILFLOW');

  const isModEnabled = (modId: SaasFeatureFlag) =>
    isSuperAdmin || isFlagEntitled(currentTenantOrg, modId);

  const coreBillingEnabled = isModEnabled('RETAIL_CORE_BILLING');
  const offersEnabled = isModEnabled('RETAIL_OFFERS_LOYALTY');
  const paymentsKhataEnabled = isModEnabled('RETAIL_PAYMENTS_KHATA');
  const orderDeskEnabled = isModEnabled('RETAIL_ORDER_DESK');
  const homeDeliveryEnabled = isModEnabled('RETAIL_HOME_DELIVERY');
  const purchasesEnabled = isModEnabled('RETAIL_PURCHASES');
  const purchaseScanEnabled = isModEnabled('RETAIL_PURCHASE_SCAN');
  const stockControlEnabled = isModEnabled('RETAIL_STOCK_CONTROL');
  const dayCloseEnabled = isModEnabled('RETAIL_DAY_CLOSE');
  const bankReconEnabled = isModEnabled('RETAIL_BANK_RECON');
  const retailReportsEnabled = isModEnabled('RETAIL_REPORTS');
  const multiOutletEnabled = isModEnabled('RETAIL_MULTI_OUTLET');
  const distLinkEnabled = isModEnabled('RETAIL_DISTRIBUTOR_LINK');

  const fallbackUser: UserProfile = user ?? {
    uid: 'rf-default-user',
    email: 'owner@retailflow.local',
    displayName: 'Shop Owner',
    role: 'retail_owner',
    tenantId: currentTenantOrg?.tenantId ?? 'retail-local',
    branchIds: [outletId],
    territoryIds: ['*'],
    active: true
  };

  const isKiranaPracticeSession = fallbackUser.tenantId === 'demo-kirana-annapurna';
  const baseEffectiveProducts = isKiranaPracticeSession ? buildKiranaDemoProducts() : products;
  const effectiveProducts = extraImportedProducts.length > 0 ? [...extraImportedProducts, ...baseEffectiveProducts] : baseEffectiveProducts;
  const effectiveBatches = isKiranaPracticeSession ? buildKiranaDemoBatches(effectiveProducts) : batches;
  const effectiveCompanySettings = isKiranaPracticeSession ? KIRANA_DEMO_COMPANY_SETTINGS : (companySettings ?? { ...DEFAULT_DEMO_COMPANY_SETTINGS, legalName: companyName });

  return (
    <div
      data-testid="retailflow-workspace-panel"
      data-active-view={viewMode}
      className={standaloneMode ? "flex h-full w-full min-w-0 max-w-full flex-1 min-h-0 flex-col gap-1.5 overflow-hidden overscroll-y-contain md:flex-row md:items-stretch md:gap-3" : "flex h-[calc(100dvh-5.25rem)] md:h-[calc(100dvh-4.5rem)] w-full min-w-0 max-w-full flex-1 min-h-0 flex-col gap-1.5 overflow-hidden overscroll-y-contain md:flex-row md:items-stretch md:gap-3"}
    >
      <RetailFlowLeftUtilityPanel
        lang={lang}
        viewMode={viewMode}
        retailerB2bSubView={retailerB2bSubView}
        coreBillingEnabled={coreBillingEnabled}
        retailModules={retailModules}
        isModEnabled={isModEnabled}
        requested={requested}
        mobileOpen={mobileUtilitiesOpen}
        menuCollapsed={menuCollapsed}
        menuScrollRef={menuScrollRef}
        onMenuScroll={scheduleScrollSave}
        onToggleMobileOpen={() => setMobileUtilitiesOpen((prev) => !prev)}
        onToggleMenuCollapsed={() => setMenuCollapsed((prev) => !prev)}
        onSelectView={handleSelectView}
        onSelectB2bView={handleSelectB2bView}
        onPreloadView={handlePreloadView}
        onAskVendorToEnable={(modId, title) => {
          void onAskVendorToEnable(modId, title);
          setRequested((prev) => ({ ...prev, [modId]: true }));
        }}
        onNavigateTab={onNavigateTab}
        onExportData={onExportData}
      />

      <main
        ref={centerMainRef}
        onScroll={scheduleScrollSave}
        data-testid="retailflow-center-workspace"
        className="min-w-0 max-w-full flex-1 min-h-0 h-full overflow-y-auto rf-independent-scroll space-y-2.5 pr-0.5 pb-6"
      >
        <div
          data-testid="retailflow-center-header"
          className="md:sticky md:top-0 z-20 flex items-center justify-between gap-2 rounded-xl md:rounded-2xl border border-emerald-200 md:border-2 bg-white/95 backdrop-blur-sm px-2.5 py-1.5 md:px-3 md:py-2 shadow-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="retailflow-menu-collapse-btn"
              onClick={() => setMenuCollapsed((prev) => !prev)}
              title={menuCollapsed ? (isHi ? 'मेनू दिखाएँ' : 'Show Left Menu') : (isHi ? 'मेनू छोटा करें' : 'Collapse Left Menu')}
              className="hidden md:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            >
              {menuCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <div className="hidden sm:flex h-8 w-8 md:h-9 md:w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              {!standaloneMode && (
                <span className="hidden sm:inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  <span className="inline-flex items-center gap-1.5"><FvAppBrandLockup appId="retail" iconSize={16} fontSize={13} /><span>{`• ${companyName}`}</span></span>
                </span>
              )}
              <h1 data-testid="retailflow-active-screen-title" className="truncate text-xs font-extrabold text-slate-900 sm:text-sm md:text-base">
                {activeScreenTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {coreBillingEnabled && (
              <>
                <RetailVoiceCommandButton
                  lang={lang}
                  onExecuteCommand={(match) => {
                    if (match.commandId === 'OPEN_HELP') {
                      onNavigateTab('help');
                      return;
                    }
                    if (match.retailSubView) {
                      handleSelectView(match.retailSubView as RfViewMode);
                    }
                    if (match.counterSubView) {
                      setCounterSubReq(match.counterSubView);
                    }
                    onNotify?.(isHi ? match.feedbackHinglish : match.feedbackEn);
                  }}
                />
                {!standaloneMode && (
                  <div className="hidden sm:flex items-center gap-1.5">
                    <OfflineReadyBadge lang={lang} />
                    <ShowMeHowClipButton tab="retail" retailSubView={viewMode} lang={lang} compact={true} />
                  </div>
                )}
              </>
            )}
          </div>
        </div>

      {/* Live RetailFlow Counter POS (Strictly Gated by RETAIL_CORE_BILLING!) */}
      {coreBillingEnabled && viewMode === 'COUNTER' && (
        <RetailPosCounterPanel
          user={fallbackUser}
          lang={lang}
          companySettings={effectiveCompanySettings}
          products={effectiveProducts}
          outletId={outletId}
          isOnline={isOnline}
          onSyncRetailDoc={onSyncRetailDoc}
          onPostSharedStockMovements={onPostSharedStockMovements}
          onPostSharedJournal={onPostSharedJournal}
          onOpenOffers={() => setViewMode('OFFERS')}
          requestedSubView={counterSubReq}
          onImportedSetupItems={(items) => setExtraImportedProducts((prev) => [...items, ...prev])}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      {coreBillingEnabled && viewMode === 'TODAY' && (
        <RetailOwnerTodayHome
          user={fallbackUser}
          lang={lang}
          outletId={outletId}
          products={effectiveProducts}
          batches={effectiveBatches}
          onJumpToView={(target) => setViewMode(target)}
        />
      )}

      <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs font-semibold text-slate-500">{tUi(lang, 'ui_loading_retailflow_module_3046')}</div>}>
      {coreBillingEnabled && viewMode === 'TILLS_SYNC' && (
        <RetailTillRegistrationPanel
          user={fallbackUser}
          lang={lang}
          outletId={outletId}
          outlets={branches}
          isOnline={isOnline}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      {viewMode === 'OFFERS' && (
        offersEnabled ? (
          <RetailOffersLoyaltyPanel
            user={fallbackUser}
            lang={lang}
            products={effectiveProducts}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_OFFERS_LOYALTY"
            moduleTitle={isHi ? 'RetailFlow ऑफ़र और Loyalty' : 'RetailFlow Offers & Loyalty'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'PAYMENTS' && (
        paymentsKhataEnabled ? (
          <RetailPaymentsKhataPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            outletId={outletId}
            onPostSharedJournal={onPostSharedJournal}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_PAYMENTS_KHATA"
            moduleTitle={isHi ? 'RetailFlow Payments और ग्राहक खाता' : 'RetailFlow Payments & Khata'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'ORDER_DESK' && (
        orderDeskEnabled ? (
          <RetailOrderDeskPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            products={effectiveProducts}
            outletId={outletId}
            onDispatchOrderToDelivery={(ord) => {
              const del = createDeliveryFromOrderAndBill({
                order: ord,
                billId: ord.linkedBillId || `rbill-${ord.id}`,
                billNumber: ord.linkedBillNumber || `RF-ORD-${ord.orderNumber}`,
                deliverySeq: dispatchedDeliveries.length + 2,
                assignedBoyUid: 'boy-ravi',
                assignedBoyName: 'Ravi Kumar (Delivery)'
              });
              setDispatchedDeliveries((prev) => [del, ...prev]);
              if (homeDeliveryEnabled) setViewMode('HOME_DELIVERY');
            }}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_ORDER_DESK"
            moduleTitle={isHi ? 'RetailFlow Order Desk' : 'RetailFlow Order Desk'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'HOME_DELIVERY' && (
        homeDeliveryEnabled ? (
          <RetailHomeDeliveryPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            outletId={outletId}
            incomingDeliveries={dispatchedDeliveries}
            onPostSharedStockMovements={onPostSharedStockMovements}
            onPostSharedJournal={onPostSharedJournal}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_HOME_DELIVERY"
            moduleTitle={isHi ? 'RetailFlow लोकल होम डिलीवरी' : 'RetailFlow Home Delivery'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'PURCHASES' && (
        purchasesEnabled ? (
          <RetailPurchasesPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            products={effectiveProducts}
            outletId={outletId}
            incomingConfirmedBill={confirmedScannedBill}
            onPostSharedStockMovements={onPostSharedStockMovements}
            onPostSharedJournal={onPostSharedJournal}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_PURCHASES"
            moduleTitle={isHi ? 'RetailFlow खरीद Bills' : 'RetailFlow Purchases'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'SCAN_BILL' && (
        purchaseScanEnabled ? (
          <RetailPurchaseScanPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            products={effectiveProducts}
            outletId={outletId}
            monthlyScanLimit={currentTenantOrg?.entitlements?.quotas.maxScannedPurchaseBillsPerMonth ?? 100}
            initialScansUsed={currentTenantOrg?.suiteUsage?.scannedPurchaseBillsThisMonth ?? 0}
            onBillConfirmed={(b) => {
              setConfirmedScannedBill(b);
              if (purchasesEnabled) setViewMode('PURCHASES');
            }}
            onPostSharedStockMovements={onPostSharedStockMovements}
            onPostSharedJournal={onPostSharedJournal}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_PURCHASE_SCAN"
            moduleTitle={isHi ? 'खरीद बिल स्कैन (OCR)' : 'Scan Purchase Bill (OCR)'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'STOCK_CONTROL' && (
        stockControlEnabled ? (
          <RetailStockControlPanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            products={effectiveProducts}
            batches={effectiveBatches}
            outletId={outletId}
            onPostSharedStockMovements={onPostSharedStockMovements}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate
            feature="RETAIL_STOCK_CONTROL"
            moduleTitle={isHi ? 'दुकान Stock कंट्रोल' : 'RetailFlow Stock Control'}
            lang={lang}
            onAskVendorToEnable={onAskVendorToEnable}
            onExportExistingData={onExportData}
            onGoBack={() => setViewMode('COUNTER')}
          />
        )
      )}

      {viewMode === 'DAY_CLOSE' && (
        dayCloseEnabled ? (
          <RetailDayClosePanel
            user={fallbackUser}
            lang={lang}
            companySettings={effectiveCompanySettings}
            outletId={outletId}
            onPostSharedJournal={onPostSharedJournal}
            onNotify={(m) => onNotify?.(m)}
          />
        ) : (
          <LockedModuleGate feature="RETAIL_DAY_CLOSE" moduleTitle={isHi ? 'दुकान Day Close' : 'RetailFlow Day Close'} lang={lang} onAskVendorToEnable={onAskVendorToEnable} onExportExistingData={onExportData} onGoBack={() => setViewMode('COUNTER')} />
        )
      )}

      {viewMode === 'BANK_RECON' && (
        bankReconEnabled ? (
          <RetailBankReconPanel user={fallbackUser} lang={lang} onPostSharedJournal={onPostSharedJournal} onNotify={(m) => onNotify?.(m)} />
        ) : (
          <LockedModuleGate feature="RETAIL_BANK_RECON" moduleTitle={isHi ? 'बैंक स्टेटमेंट मिलान' : 'Bank Reconciliation'} lang={lang} onAskVendorToEnable={onAskVendorToEnable} onExportExistingData={onExportData} onGoBack={() => setViewMode('COUNTER')} />
        )
      )}

      {viewMode === 'REPORTS' && (
        retailReportsEnabled ? (
          <RetailReportsPanel user={fallbackUser} lang={lang} companyName={companyName} outlets={branches} products={effectiveProducts} batches={effectiveBatches} onNotify={(m) => onNotify?.(m)} />
        ) : (
          <LockedModuleGate feature="RETAIL_REPORTS" moduleTitle={isHi ? 'RetailFlow रिपोर्ट्स' : 'RetailFlow Reports'} lang={lang} onAskVendorToEnable={onAskVendorToEnable} onExportExistingData={onExportData} onGoBack={() => setViewMode('COUNTER')} />
        )
      )}

      {viewMode === 'MULTI_OUTLET' && (
        multiOutletEnabled ? (
          <RetailMultiOutletPanel user={fallbackUser} lang={lang} outlets={branches} products={effectiveProducts} batches={effectiveBatches} onPostSharedStockMovements={onPostSharedStockMovements} onNotify={(m) => onNotify?.(m)} />
        ) : (
          <LockedModuleGate feature="RETAIL_MULTI_OUTLET" moduleTitle={isHi ? 'Multi-Outlet कंट्रोल' : 'RetailFlow Multi-Outlet'} lang={lang} onAskVendorToEnable={onAskVendorToEnable} onExportExistingData={onExportData} onGoBack={() => setViewMode('COUNTER')} />
        )
      )}

      {coreBillingEnabled && viewMode === 'BUY_B2B' && (
        <RetailerBuyFromDistributorPanel
          user={fallbackUser}
          lang={lang}
          demoMode={fallbackUser.tenantId.includes('demo')}
          initialSubView={retailerB2bSubView}
          onOpenConnections={() => setViewMode('DIST_LINK')}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      {viewMode === 'DIST_LINK' && (
        distLinkEnabled ? (
          <RetailDistributorLinkPanel user={fallbackUser} lang={lang} companyName={companyName} currentTenantOrg={currentTenantOrg} outlets={branches} products={effectiveProducts} batches={effectiveBatches} onSubmitLinkedB2BOrder={onSubmitLinkedB2BOrder} onPostSharedStockMovements={onPostSharedStockMovements} onNotify={(m) => onNotify?.(m)} />
        ) : (
          <LockedModuleGate feature="RETAIL_DISTRIBUTOR_LINK" moduleTitle={isHi ? 'डिस्ट्रीब्यूटर लिंक' : 'Distributor Link'} lang={lang} onAskVendorToEnable={onAskVendorToEnable} onExportExistingData={onExportData} onGoBack={() => setViewMode('COUNTER')} />
        )
      )}

      {coreBillingEnabled && viewMode === 'DEMO_PACK' && (
        <RetailDemoDataPackPanel
          lang={lang}
          onImportDemoCatalogIntoSession={(demoProds, demoBats) => {
            setExtraImportedProducts(demoProds);
            setExtraDemoBatches(demoBats);
          }}
          onResetDemoSession={() => {
            setExtraImportedProducts([]);
            setExtraDemoBatches([]);
          }}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      {coreBillingEnabled && viewMode === 'USABILITY_KIT' && (
        <RetailUsabilityTestKitPanel
          lang={lang}
          onJumpToRetailView={(sub) => setViewMode(sub as RfViewMode)}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      {coreBillingEnabled && viewMode === 'SAFETY_BACKUP' && (
        <RetailHardeningPanel
          user={fallbackUser}
          lang={lang}
          onNotify={(m) => onNotify?.(m)}
        />
      )}

      </Suspense>

      {/* Guarantees + All 13 Modules Matrix (Always shown below or when toggled) */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <p>
            <strong>{isHi ? 'कभी न रुकने वाली Billing:' : 'Unstoppable Device-First Billing:'}</strong>{' '}
            {isHi
              ? 'हर रिटेल bill पहले डिवाइस पर सेव होता है और idempotency key के साथ बाद में sync होता है।'
              : 'Bills save on your device first and sync later with an idempotency key (~3 Firestore writes/bill).'}
          </p>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
          <p>
            <strong>{isHi ? 'Printed MRP सुरक्षा:' : 'Printed MRP Guard:'}</strong>{' '}
            {isHi
              ? 'पैक्ड आइटम कभी भी printed MRP से ऊपर नहीं बिकता जब तक कारण दर्ज न हो।'
              : 'Packaged items are never sold above printed MRP without a recorded exception.'}
          </p>
        </div>
      </div>

      </main>
    </div>
  );
};
