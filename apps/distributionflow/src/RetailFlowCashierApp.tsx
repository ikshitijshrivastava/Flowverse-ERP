import React, { Suspense, lazy, useEffect, useState } from 'react';
import { tUi } from './lib/uiTextDictionary';
import { ChevronDown, ChevronUp, ExternalLink, LogOut, SlidersHorizontal, Store, X } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { APP_VERSION_INFO } from './lib/appVersion';
import { buildKiranaDemoBatches, buildKiranaDemoProducts, buildKiranaDemoTenantOrg, KIRANA_DEMO_COMPANY_SETTINGS, KIRANA_DEMO_OUTLETS } from './lib/retailKiranaDemoData';
import { getCachedRetailSummary } from './lib/retailIndexedDbStore';
import { evaluateUnsyncedBillsGuard } from './lib/retailHardeningEngine';
import { loadStandaloneRetailScreen, saveStandaloneRetailScreen, type RfViewMode } from './lib/retailFlowNavPersistence';
import { createCleanCompanySettings } from './lib/teamCompanyEngine';
import { generateDocumentId } from './lib/idGenerator';
import { getIstDateIso } from './lib/istDate';
import {
  DISTRIBUTIONFLOW_SITE_URL,
  getCurrentSiteBrand,
  getCurrentSiteOrigin,
  resolveRetailSiteLanding
} from './lib/siteConfig';
import { recordSiteActivityInSummary } from './lib/vendorSiteTelemetry';
import {
  applyAccessibilityAttributes,
  loadPerUserLanguageAndTextSize,
  savePerUserLanguageAndTextSize,
  type UserTextSize
} from './lib/accessibilitySettingsEngine';
import { AppUpdateNoticeBar } from './components/AppUpdateNoticeBar';
import { UnifiedStatusDot } from './components/UnifiedStatusDot';
import { OfflineReadyBadge } from './components/OfflineReadyBadge';
import { ShowMeHowClipButton } from './components/ShowMeHowClipButton';
import { PilotFeedbackWidget } from './components/PilotFeedbackWidget';
import { SendDiagnosticsWhatsAppButton } from './components/SendDiagnosticsWhatsAppButton';
import { UndoActionBanner } from './components/UndoActionBanner';
import { SuiteHomePanel } from './components/SuiteHomePanel';
import { FvAppBrandLockup, FvAppIcon, FvLogoPrefix } from './components/FvLogoPrefix';
import type { AppLanguage, BranchWarehouse, CompanySettings, InventoryBatch, PlatformCommercialConfig, ProductCatalogItem, ProductSKU, SaasFeatureFlag, StockAvailabilityItem, TenantOrganisation, VendorSupportTicket } from './types/domain';

const LoginScreen = lazy(() => import('./components/LoginScreen').then((m) => ({ default: m.LoginScreen })));
const RetailFlowWorkspacePanel = lazy(() =>
  import('./components/RetailFlowWorkspacePanel').then((m) => ({ default: m.RetailFlowWorkspacePanel }))
);

interface RetailFlowAppProps {
  orgOverrideForTests?: TenantOrganisation | null;
}

export default function RetailFlowCashierApp({ orgOverrideForTests }: RetailFlowAppProps = {}) {
  const { user, loading, demoMode, isSuperAdmin, companyName, switchDemoRole, logout } = useAuth();
  const [lang, setLang] = useState<AppLanguage>('hinglish');
  const [textSize, setTextSize] = useState<UserTextSize>('normal');
  const [toast, setToast] = useState<string | null>(null);
  const [currentTenantOrg, setCurrentTenantOrg] = useState<TenantOrganisation | null>(orgOverrideForTests ?? null);
  const [viewScreen, setViewScreen] = useState<'AUTO' | 'RETAIL' | 'SUITE_HOME'>(() => loadStandaloneRetailScreen());
  useEffect(() => { saveStandaloneRetailScreen(viewScreen); }, [viewScreen]);
  const [logoutWarningMsg, setLogoutWarningMsg] = useState<string | null>(null);
  const [mobileHeaderToolsOpen, setMobileHeaderToolsOpen] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [requestedView, setRequestedView] = useState<{ mode: RfViewMode; nonce: number } | null>(null);
  const [liveCompanySettings, setLiveCompanySettings] = useState<CompanySettings | null>(null);
  const [liveProducts, setLiveProducts] = useState<ProductSKU[]>([]);
  const [liveBatches, setLiveBatches] = useState<InventoryBatch[]>([]);
  const [liveBranches, setLiveBranches] = useState<BranchWarehouse[]>([]);
  const [livePlatformConfig, setLivePlatformConfig] = useState<PlatformCommercialConfig | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOn = () => setIsOnline(true);
    const onOff = () => setIsOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  useEffect(() => {
    if (!toast || typeof window === 'undefined') return;
    const tId = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(tId);
  }, [toast]);

  const siteBrand = getCurrentSiteBrand('retailflow');
  const kiranaProducts = React.useMemo(() => buildKiranaDemoProducts(), []);
  const kiranaBatches = React.useMemo(() => buildKiranaDemoBatches(kiranaProducts), [kiranaProducts]);
  const demoKiranaOrg = React.useMemo<TenantOrganisation>(() => buildKiranaDemoTenantOrg(), []);
  const effectiveTenantOrg =
    orgOverrideForTests !== undefined
      ? orgOverrideForTests
      : demoMode || user?.tenantId === 'demo-kirana-annapurna'
        ? demoKiranaOrg
        : currentTenantOrg;

  useEffect(() => {
    if (!user) return;
    const saved = loadPerUserLanguageAndTextSize(user.uid, user.role);
    setLang(saved.language);
    setTextSize(saved.textSize);
    applyAccessibilityAttributes(saved.prefs);
  }, [user?.uid, user?.role]);

  // Subscribe to live tenant organisation in cloud mode (lazy import keeps initial boot <= 200 KB gz!)
  useEffect(() => {
    if (orgOverrideForTests !== undefined) {
      setCurrentTenantOrg(orgOverrideForTests);
      return;
    }
    if (!user || demoMode) return;
    let unsub: (() => void) | undefined;
    const extraUnsubs: Array<() => void> = [];
    let cancelled = false;
    void import('./lib/storageService').then(({ subscribeCurrentTenantOrg, subscribePlatformConfig, updateTenantOrganisationInFirestore }) => {
      if (!cancelled) extraUnsubs.push(subscribePlatformConfig((cfg) => setLivePlatformConfig(cfg)));
      if (cancelled) return;
      unsub = subscribeCurrentTenantOrg(user.tenantId, (org) => {
        setCurrentTenantOrg(org);
        // Record site & version telemetry safely on first load for Owner/Manager
        if (org && (user.role === 'distributor_owner' || user.role === 'retail_owner')) {
          const updatedSummary = recordSiteActivityInSummary({
            existing: org.siteActivity,
            siteId: 'retailflow',
            siteOrigin: getCurrentSiteOrigin('retailflow'),
            appVersion: APP_VERSION_INFO.version,
            user: { uid: user.uid, displayName: user.displayName, role: user.role }
          });
          if (org.siteActivity?.appVersionBySite?.retailflow !== APP_VERSION_INFO.version) {
            void updateTenantOrganisationInFirestore({ ...org, siteActivity: updatedSummary }).catch(() => {});
          }
        }
      });
    });
    const isLiveTenant = user.tenantId !== 'demo-kirana-annapurna';
    if (isLiveTenant) {
      const canReadCostMasters =
        isSuperAdmin ||
        user.role === 'distributor_owner' ||
        user.role === 'retail_owner' ||
        user.role === 'owner_accountant' ||
        user.role === 'accountant' ||
        user.role === 'warehouse_manager' ||
        user.role === 'sales_manager';
      void import('./lib/storageService').then(({ subscribeFirestoreDoc, subscribeFirestoreCollection }) => {
        if (cancelled) return;
        extraUnsubs.push(
          subscribeFirestoreDoc<CompanySettings>(user.tenantId, 'settings', 'company', (docVal) => {
            if (docVal) setLiveCompanySettings(docVal);
          })
        );
        extraUnsubs.push(
          subscribeFirestoreCollection<BranchWarehouse>(user.tenantId, 'branches', setLiveBranches)
        );
        if (canReadCostMasters) {
          extraUnsubs.push(
            subscribeFirestoreCollection<ProductSKU>(user.tenantId, 'products', setLiveProducts)
          );
          extraUnsubs.push(
            subscribeFirestoreCollection<InventoryBatch>(user.tenantId, 'inventory_batches', setLiveBatches)
          );
        } else {
          extraUnsubs.push(
            subscribeFirestoreCollection<ProductCatalogItem>(user.tenantId, 'product_catalog', (items) => {
              setLiveProducts(items.map((c) => ({ ...c, purchasePrice: 0 })));
            })
          );
          extraUnsubs.push(
            subscribeFirestoreCollection<StockAvailabilityItem>(user.tenantId, 'stock_availability', (items) => {
              setLiveBatches(items.map((s) => ({ ...s, purchasePrice: 0 })));
            })
          );
        }
      });
    }
    return () => {
      cancelled = true;
      unsub?.();
      extraUnsubs.forEach((u) => u());
    };
  }, [user?.uid, user?.tenantId, user?.role, isSuperAdmin, demoMode, orgOverrideForTests]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-xs font-bold text-slate-900">
        {tUi(lang, 'ui_loading_retailflow_96bf')}
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={<div className="p-8 text-center text-xs text-blue-700">{tUi(lang, 'ui_loading_retailflow_sign_in_daf1')}</div>}>
        <LoginScreen siteModeOverride="retailflow" />
      </Suspense>
    );
  }

  const landing = resolveRetailSiteLanding({
    currentTenantOrg: effectiveTenantOrg,
    isSuperAdmin,
    demoMode
  });

  const isFlowVerseRetailMount =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/retail') ||
      Boolean((window as unknown as { FlowVerseBridge?: unknown }).FlowVerseBridge));

  const effectiveView: 'RETAIL' | 'SUITE_HOME' | 'LOCKED' =
    landing.decision === 'RETAILFLOW_LOCKED'
      ? 'LOCKED'
      : viewScreen === 'SUITE_HOME'
        ? 'SUITE_HOME'
        : viewScreen === 'RETAIL'
          ? 'RETAIL'
          : isFlowVerseRetailMount
            ? 'RETAIL'
            : landing.decision === 'SUITE_HOME_BOTH'
              ? 'SUITE_HOME'
              : 'RETAIL';

  const isLiveRetailTenant = !demoMode && user.tenantId !== 'demo-kirana-annapurna';
  const effectiveCompanySettings: CompanySettings = isLiveRetailTenant
    ? (liveCompanySettings ?? createCleanCompanySettings(companyName || siteBrand.appName, user.email))
    : KIRANA_DEMO_COMPANY_SETTINGS;
  const effectiveProducts = isLiveRetailTenant ? liveProducts : kiranaProducts;
  const effectiveBatches = isLiveRetailTenant ? liveBatches : kiranaBatches;
  const effectiveBranches = isLiveRetailTenant ? liveBranches : KIRANA_DEMO_OUTLETS;
  const effectiveOutletId =
    effectiveBranches.find((b) => b.type === 'shop')?.id ??
    effectiveBranches[0]?.id ??
    user.branchIds?.[0] ??
    'shop-main-01';

  const handleRequestEnable = async (feature: SaasFeatureFlag, title: string) => {
    if (isLiveRetailTenant) {
      const todayIso = getIstDateIso();
      const ticket: VendorSupportTicket = {
        id: generateDocumentId('tkt'),
        ticketNumber: `REQ-${Date.now().toString().slice(-6)}`,
        tenantId: user.tenantId,
        companyName: companyName || effectiveCompanySettings.legalName || user.tenantId,
        reporterName: user.displayName || user.email,
        category: 'LICENSE_QUOTA',
        priority: 'HIGH',
        status: 'OPEN',
        subject: `Enable locked module: ${title} (${feature})`,
        assignedTo: 'Vendor Support',
        requestType: 'MODULE_ENABLE_REQUEST',
        requestedFeature: feature,
        requestedModuleTitle: title,
        approvalStatus: 'PENDING',
        createdAt: todayIso,
        updatedAt: todayIso
      };
      try {
        const { upsertVendorTicketInFirestore } = await import('./lib/storageVendorRetailService');
        await upsertVendorTicketInFirestore(ticket);
      } catch {
        // toast confirms locally; user can retry if offline
      }
    }
    setToast(
      lang === 'hinglish' || lang === 'hi'
        ? `${title} चालू करने का अनुरोध वेंडर टीम को भेज दिया गया है।`
        : `Your activation request for ${title} has been sent to the Vendor team.`
    );
  };

  return (
    <div data-testid="retailflow-standalone-shell" className="flex h-[100dvh] flex-col overflow-hidden overscroll-y-contain bg-slate-50 text-slate-900">
      <header className="z-30 flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b-2 border-blue-200 bg-white px-2.5 py-1.5 shadow-sm md:px-4 md:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial">
          <span className="inline-flex shrink-0 items-center gap-1"><FvLogoPrefix size={28} /><span className="font-black text-slate-400">›</span><img src={`${import.meta.env.BASE_URL}retailflow-logo.svg`} alt="RetailFlow-ERP" className="h-8 w-8 shrink-0 rounded-lg shadow-sm" /></span>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 truncate text-xs font-extrabold text-slate-900 md:text-sm"><FvAppBrandLockup appId="retail" iconSize={15} fontSize={13} />{companyName ? <span className="truncate text-slate-600">· {companyName}</span> : null}</p>
            <p className="hidden truncate text-[10px] font-bold text-blue-700 sm:block">
              {demoMode ? 'RetailFlow Practice Demo • Annapurna Kirana' : siteBrand.appName}{isSuperAdmin ? ` • v${APP_VERSION_INFO.version}` : ''}
            </p>
          </div>
        </div>

        {/* Always-visible slim quick cluster (Status + Language + Mobile Collapsible Tools toggle) */}
        <div className="flex shrink-0 items-center gap-1 md:order-3">
          <UnifiedStatusDot
            lang={lang}
            isOnline={isOnline}
            syncStatus={demoMode ? 'DEMO_LOCAL' : 'CLOUD_LIVE'}
            unsyncedBillsCount={getCachedRetailSummary(user.tenantId)?.pendingSyncCount ?? 0}
          />
          <button
            type="button"
            data-compact-touch="true"
            data-testid="per-user-lang-btn"
            onClick={() => {
              const nextLang: 'en' | 'hinglish' = lang === 'en' ? 'hinglish' : 'en';
              setLang(nextLang);
              savePerUserLanguageAndTextSize(user.uid, user.role, { language: nextLang });
            }}
            className="min-h-[36px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800 md:min-h-[42px] md:px-3"
          >
            {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
          <button
            type="button"
            data-compact-touch="true"
            data-testid="retailflow-header-tools-toggle"
            aria-expanded={mobileHeaderToolsOpen}
            onClick={() => setMobileHeaderToolsOpen((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold md:hidden ${
              mobileHeaderToolsOpen
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-blue-300 bg-blue-50 text-blue-950'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === 'hinglish' || lang === 'hi' ? 'टूल्स' : 'Tools'}</span>
            {mobileHeaderToolsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => {
              const pend = getCachedRetailSummary(user.tenantId)?.pendingSyncCount ?? 0;
              const guard = evaluateUnsyncedBillsGuard(pend);
              if (guard.warnBeforeLogout) {
                setLogoutWarningMsg(lang === 'hinglish' ? guard.logoutWarningHinglish : guard.logoutWarningEn);
                return;
              }
              void logout();
            }}
            aria-label="Sign out"
            className="hidden md:flex min-h-[42px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {/* Collapsible Secondary Tools Drawer on Phones (< md); always inline on Tablets/Desktop (md+) */}
        <div
          data-testid="retailflow-header-tools-drawer"
          data-open={mobileHeaderToolsOpen ? 'true' : 'false'}
          className={`${
            mobileHeaderToolsOpen ? 'flex' : 'hidden'
          } md:flex md:order-2 w-full md:w-auto flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2 mt-1 md:mt-0 md:border-t-0 md:pt-0`}
        >
          {(landing.hasDistributionFlow || isSuperAdmin) && (
            <button
              type="button"
              data-compact-touch="true"
              data-testid="retailflow-site-suite-home-btn"
              onClick={() => {
                setViewScreen((v) => (v === 'SUITE_HOME' ? 'RETAIL' : 'SUITE_HOME'));
                setMobileHeaderToolsOpen(false);
              }}
              className="flex min-h-[38px] md:min-h-[42px] items-center gap-1.5 rounded-xl border border-blue-300 bg-slate-50 px-2.5 text-xs font-extrabold text-slate-900"
            >
              <FvLogoPrefix size={15} />
              <span className="font-black text-slate-400">›</span>
              <FvAppIcon appId="retail" size={15} />
              <span>{effectiveView === 'SUITE_HOME' ? (lang === 'hinglish' || lang === 'hi' ? 'RetailFlow-ERP खोलें' : 'Open RetailFlow-ERP') : (lang === 'hinglish' || lang === 'hi' ? 'Suite होम' : 'Suite Home')}</span>
            </button>
          )}
          <a
            href={DISTRIBUTIONFLOW_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="retailflow-header-switch-df-link"
            title="Sessions are separate per site — sign in on DistributionFlow when switching."
            className="inline-flex min-h-[38px] md:min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            <FvAppBrandLockup appId="distribution" iconSize={15} fontSize={12} />
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <OfflineReadyBadge lang={lang} />
          <ShowMeHowClipButton tab="retail" lang={lang} compact={true} />
          <PilotFeedbackWidget lang={lang} screen="retail-counter" product="RETAILFLOW" role={user.role} syncCloud={!demoMode} compact={true} />
          <SendDiagnosticsWhatsAppButton lang={lang} tenantId={user.tenantId} compact={true} />
          <button
            type="button"
            data-compact-touch="true"
            data-testid="per-user-text-size-btn"
            onClick={() => {
              const order: UserTextSize[] = ['normal', 'large', 'extra_large'];
              const nextSize = order[(order.indexOf(textSize) + 1) % order.length];
              setTextSize(nextSize);
              savePerUserLanguageAndTextSize(user.uid, user.role, { textSize: nextSize });
            }}
            className="min-h-[38px] md:min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-extrabold text-slate-900"
            title="Per-user text size"
          >
            {textSize === 'normal' ? 'A' : textSize === 'large' ? 'A+' : 'A++'}
          </button>
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => {
              const pend = getCachedRetailSummary(user.tenantId)?.pendingSyncCount ?? 0;
              const guard = evaluateUnsyncedBillsGuard(pend);
              if (guard.warnBeforeLogout) {
                setLogoutWarningMsg(lang === 'hinglish' ? guard.logoutWarningHinglish : guard.logoutWarningEn);
                return;
              }
              void logout();
            }}
            aria-label="Sign out"
            className="flex md:hidden min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-800"
          >
            <LogOut className="h-4 w-4" />
            <span>{lang === 'hinglish' || lang === 'hi' ? 'लॉगआउट' : 'Sign out'}</span>
          </button>
        </div>
      </header>

      <main className={`mx-auto flex w-full max-w-[1680px] min-h-0 flex-1 flex-col gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2 ${(effectiveView === 'SUITE_HOME' || effectiveView === 'LOCKED') ? 'overflow-y-auto rf-independent-scroll pb-8' : 'overflow-hidden'}`}>
        <AppUpdateNoticeBar tenantId={user.tenantId} lang={lang} isSuperAdmin={isSuperAdmin} platformConfig={livePlatformConfig} />
        {demoMode && (
          <div data-testid="retailflow-demo-practice-banner" className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-blue-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-900">
            <span className="truncate">
              <span className="sm:hidden">
                {lang === 'hinglish' || lang === 'hi' ? 'डेमो मोड' : 'DEMO MODE'}
              </span>
              <span className="hidden sm:inline">
                {lang === 'hinglish' || lang === 'hi'
                  ? 'डेमो मोड – अन्नपूर्णा किराना (अभ्यास डेटा — असली ग्राहक या पेमेंट नहीं)'
                  : 'DEMO MODE – Annapurna Kirana & General Store (Practice Data — Not Real Sales)'}
              </span>
            </span>
            <select
              aria-label="Switch RetailFlow Demo Role"
              data-compact-touch="true"
              data-testid="retailflow-demo-role-select"
              value={user.role}
              onChange={(e) => switchDemoRole(e.target.value as 'retail_owner' | 'retail_manager' | 'retail_cashier' | 'retail_delivery_boy')}
              className="min-h-[34px] max-w-[175px] shrink-0 rounded-lg border border-blue-300 bg-white px-2 py-0.5 text-xs font-extrabold text-slate-900 sm:max-w-none sm:px-3"
            >
              <option value="retail_owner">{tUi(lang, 'ui_shop_owner_demo_9dfa')}</option>
              <option value="retail_manager">{tUi(lang, 'ui_shop_manager_demo_22d9')}</option>
              <option value="retail_cashier">{tUi(lang, 'ui_cashier_demo_129b')}</option>
              <option value="retail_delivery_boy">{tUi(lang, 'ui_delivery_boy_demo_3842')}</option>
            </select>
          </div>
        )}
        {toast && (
          <div role="status" className="flex shrink-0 items-center justify-between gap-2 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-bold text-white shadow">
            <span className="min-w-0 truncate">{toast}</span>
            <button
              type="button"
              data-compact-touch="true"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-800/70 text-white hover:bg-blue-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {(effectiveView === 'SUITE_HOME' || effectiveView === 'LOCKED') ? (
          <SuiteHomePanel
            lang={lang}
            companyName={companyName || KIRANA_DEMO_COMPANY_SETTINGS.legalName}
            currentTenantOrg={effectiveTenantOrg}
            activeProduct="RETAILFLOW"
            currentSiteId="retailflow"
            onSelectProduct={(prodId) => {
              if (prodId === 'RETAILFLOW') {
                setViewScreen('RETAIL');
              } else if (typeof window !== 'undefined') {
                window.open(DISTRIBUTIONFLOW_SITE_URL, '_blank', 'noopener,noreferrer');
              }
            }}
            onAskVendorToEnable={handleRequestEnable}
          />
        ) : (
          <Suspense fallback={<div className="rounded-2xl border border-blue-200 bg-white p-8 text-center text-xs text-blue-700">{tUi(lang, 'ui_opening_counter_pos_b044')}</div>}>
            <RetailFlowWorkspacePanel
              lang={lang}
              companyName={companyName || effectiveCompanySettings.legalName}
              currentTenantOrg={effectiveTenantOrg}
              isSuperAdmin={isSuperAdmin}
              user={user}
              companySettings={effectiveCompanySettings}
              products={effectiveProducts}
              batches={effectiveBatches}
              branches={effectiveBranches}
              outletId={effectiveOutletId}
              isOnline={isOnline}
              standaloneMode={true}
              requestedViewMode={requestedView}
              onSyncRetailDoc={
                isLiveRetailTenant
                  ? async (collectionName, docId, record) => {
                      const { upsertFirestoreDoc } = await import('./lib/storageService');
                      return upsertFirestoreDoc(user.tenantId, collectionName, { ...record, id: docId });
                    }
                  : undefined
              }
              onAskVendorToEnable={handleRequestEnable}
              onNavigateTab={(tab) => {
                if (tab === 'analytics') {
                  setRequestedView({ mode: 'REPORTS', nonce: Date.now() });
                } else if (tab === 'billing') {
                  setRequestedView({ mode: 'COUNTER', nonce: Date.now() });
                } else if (tab === 'help') {
                  setMobileHeaderToolsOpen(true);
                  setToast(
                    lang === 'hinglish' || lang === 'hi'
                      ? 'ऊपर "Tools" में "Show me how" वीडियो गाइड और WhatsApp सहायता उपलब्ध है।'
                      : 'Open "Show me how" video guide or "Send diagnostics" from Tools above.'
                  );
                } else {
                  setRequestedView({ mode: 'TODAY', nonce: Date.now() });
                }
              }}
              onNotify={(m) => setToast(m)}
            />
          </Suspense>
        )}
      </main>

      {logoutWarningMsg && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="retailflow-safe-logout-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-rose-900">
              {lang === 'hinglish' || lang === 'hi' ? 'अधूरे बिल बाकी हैं — साइन आउट से पहले जाँचें' : 'Unsynced Bills Waiting — Check Before Signing Out'}
            </h3>
            <p className="text-sm font-semibold text-slate-700">{logoutWarningMsg}</p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                data-testid="retailflow-logout-cancel-btn"
                onClick={() => setLogoutWarningMsg(null)}
                className="min-h-[48px] rounded-xl bg-blue-700 px-4 py-2 text-sm font-extrabold text-white"
              >
                {lang === 'hinglish' || lang === 'hi' ? 'रुकें और पहले Sync करें' : 'Stay & Sync First'}
              </button>
              <button
                type="button"
                data-testid="retailflow-logout-confirm-btn"
                onClick={() => { setLogoutWarningMsg(null); void logout(); }}
                className="min-h-[48px] rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800"
              >
                {lang === 'hinglish' || lang === 'hi' ? 'फिर भी बाहर जाएँ' : 'Sign Out Anyway'}
              </button>
            </div>
          </div>
        </div>
      )}

      <UndoActionBanner lang={lang} />
      <footer className="hidden md:block shrink-0 border-t border-blue-200 py-1.5 text-center text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5"><FvAppBrandLockup appId="retail" iconSize={14} fontSize={12} /><span>({siteBrand.hostLabel}){isSuperAdmin ? ` • ${APP_VERSION_INFO.exportFooter}` : ''}</span></span>
      </footer>
    </div>
  );
}
