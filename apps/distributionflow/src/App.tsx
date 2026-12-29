import React, { useEffect, useRef, useState } from 'react';
import { generateDocumentId } from './lib/idGenerator';
import { Cloud, Megaphone } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import {
  AppLanguage, AuditLog, SaasFeatureFlag, BranchWarehouse, OfflineOrderItem, PaymentMode,
  PrincipalCompany, ProductSKU, Retailer
} from './types/domain';
import { DEMO_DISTRIBUTOR_SNAPSHOTS } from './data/demoData';
import { getNearExpiryBatches, getReorderSuggestions } from './lib/fefoEngine';
import { buildPaymentIdempotencyKey, calculateAgeingBuckets } from './lib/orderToCashEngine';
import { sumMoney } from './lib/moneyMath';
import { SimulatedTenantStoreState } from './lib/transactionEngine';
import { loadOfflineOrderQueue, saveOfflineOrderQueue } from './lib/storageService';
import { canAccessTab, isOwnerLevelRole, ROLE_HOME_TAB } from './lib/rbac';
import { loadSavedLanguage, saveLanguage, t } from './lib/i18n';
import { AppTabId } from './lib/helpIndex';
import { useTenantData } from './hooks/useTenantData';
import { useConcurrentScreens } from './hooks/useConcurrentScreens';
import { LoginScreen } from './components/LoginScreen';
import { AppSidebar } from './components/AppSidebar';
import { AppTopHeader } from './components/AppTopHeader';
import { AppWorkspaceViews } from './components/AppWorkspaceViews';
import { AppModalsHost } from './components/AppModalsHost';
import { FloatingNewBillButton } from './components/FloatingNewBillButton';
import { DemoSampleRibbon } from './components/DemoSampleRibbon';
import { RecordingModeOverlay } from './components/RecordingModeOverlay';
import { ScreenNavigationBar } from './components/ScreenNavigationBar';
import { ZeroTrainingChromeHost } from './components/ZeroTrainingChromeHost';
import { OfflineSyncStatusBar } from './components/OfflineSyncStatusBar';
import { setCurrentErrorScreen } from './lib/errorLogEngine';
import { AppUpdateNoticeBar } from './components/AppUpdateNoticeBar';
import { WhatsNewModal } from './components/WhatsNewModal';
import { BusinessProfileModal } from './components/BusinessProfileModal';
import {
  BusinessProfileConfig,
  BusinessProfileId,
  loadBusinessProfileConfig,
  saveBusinessProfileConfig,
  shouldPromptBusinessProfileOnFirstRun
} from './lib/businessProfilePreset';
import { LockedModuleGate, QuotaWarningsBanner } from './components/LockedModuleGate';
import { useAppHistoryNavigation } from './hooks/useAppHistoryNavigation';
import { APP_VERSION_INFO, hasSeenWhatsNewForVersion, markWhatsNewSeen, resolveEffectiveWhatsNew } from './lib/appVersion';
import { getEnabledProductsForTenant } from './lib/entitlementsEngine';
import type { SuiteProductId } from './types/domain';
import { parseDemoUrlParams } from './lib/demoUrlLight';
import type { CrudModalType } from './components/MasterCrudModals';
import type { BulkImportKind } from './components/BulkImportModal';
import { computeGstr3bSummary } from './lib/payablesAndGstr3bEngine';
import { buildOperationalAlerts } from './lib/cashbookAndStockAuditEngine';
import { SubscriptionLicenseWidget } from './components/SubscriptionLicenseWidget';
import { buildLiveDistributorSnapshots, filterAlertsForUser } from './lib/stakeholderIsolationEngine';
import { countOfflineOrderQueue, getEffectiveSyncStatus, syncOfflineOrdersWithStockCheck } from './lib/offlineOrderSyncEngine';
import { computeFirstLoginWizardProgress, isSetupWizardDismissed, setSetupWizardDismissed } from './lib/setupWizardEngine';
import { filterSidebarGroupsForMode, loadSimpleModePreference, saveSimpleModePreference } from './lib/simpleModeConfig';
import { buildEntitledNavigationGroups, buildSevenGroupMoreMenu } from './lib/appNavigationBuilder';
import { getActiveUndoDeletions, UndoDeletionEntry } from './lib/undoDeletionEngine';
import { UndoDeletionToast } from './components/UndoDeletionToast';
import { NegativeStockClearanceOffer } from './lib/selfHealingEngine';
import { isPracticeModeEnabled } from './lib/practiceModeEngine';
import { evaluateTenantAccess, getEffectivePlans, getEnabledAndLockedModules } from './lib/ownerConsoleEngine';
import { createBillingAndPaymentsHandlers } from './features/billingAndPaymentsHandlers';
import { createInventoryAndMastersHandlers } from './features/inventoryAndMastersHandlers';
import { createAdminAndGovernanceHandlers } from './features/adminAndGovernanceHandlers';
import type { AppHandlerContext } from './features/appHandlerContext';
import { getIstMonthIso } from './lib/istDate';
import { loadBootShellSnapshot, saveBootShellSnapshot } from './lib/bootCacheEngine';
import { captureB2bInviteFromWindowLocation } from './lib/b2bInviteDeepLink';
import { IS_RETAILFLOW_ONLY_BUILD } from './lib/productBuildMode';

export default function App() {
  const { user, loading, demoMode, urlDemoMode, demoVendorMode, vendorOriginSession, vendorRole, isSuperAdmin, companyName, switchDemoRole, switchDemoVendorRole, launchCustomerDemoFromVendor, returnToVendorConsole, logout } = useAuth();
  const [practiceMode, setPracticeMode] = useState<boolean>(false);

  useEffect(() => {
    if (!user) {
      setPracticeMode(false);
      return;
    }
    setPracticeMode(isPracticeModeEnabled(user.tenantId));
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    setBusinessProfile(loadBusinessProfileConfig(user.tenantId));
    if (
      shouldPromptBusinessProfileOnFirstRun({
        tenantId: user.tenantId,
        role: user.role,
        isSuperAdmin,
        recordingMode: urlDemoCfg.recordingMode
      })
    ) {
      setShowBusinessProfileModal(true);
    }
  }, [user]);
  const urlDemoCfg = parseDemoUrlParams();
  const [activeTab, setActiveTab] = useState<AppTabId>(() => {
    if (IS_RETAILFLOW_ONLY_BUILD || urlDemoCfg.product === 'retailflow' || (typeof window !== 'undefined' && window.sessionStorage?.getItem('distflow_demo_open_retail') === '1')) return 'retail';
    if (captureB2bInviteFromWindowLocation()) return 'b2bTrade';
    return loadBootShellSnapshot()?.lastTab ?? 'dashboard';
  });
  const tenantData = useTenantData(user, demoMode, companyName, isSuperAdmin, practiceMode, urlDemoMode, activeTab);
  const {
    branches, principals, retailers, products,
    batches, schemes, stockMovements, stockAdjustments,
    purchaseOrders, salesOrders, setSalesOrders, estimates,
    invoices, creditNotes, payments, purchaseInvoices,
    debitNotes, supplierPayments, expenses, manualJournals,
    bankReconciliations, dayCloses, beats, customReports, attendance, targets, visits,
    setVisits, deliveries, setDeliveries, claims,
    setClaims, principalAuthRequests, auditLogs, setAuditLogs,
    exceptions, exceptionPolicies, organisations, currentTenantOrg,
    licenseKeys, saasBillingInvoices, vendorLeads, vendorTickets,
    vendorTeam, vendorChangeLogs, mySupportTickets, platformConfig, teamMembers,
    invites, companySettings, isOnline, syncStatus,
    syncError, setSyncError, pendingSyncs, recordLimit,
    loadMoreRecords, historyWindowDays, hasOlderHistory, loadOlderHistory, dailyReads,
    retryPendingSyncs, loadSampleStarterData, restoreFromBackupData, liveCloud,
    commitAtomic, syncAudit, syncDoc
  } = tenantData;

  const { activeScreens: activeScreensCount } = useConcurrentScreens(user, liveCloud);
  const [newBillSignal, setNewBillSignal] = useState<number>(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lang, setLang] = useState<AppLanguage>(() => {
    if (urlDemoCfg.lang) {
      saveLanguage(urlDemoCfg.lang);
      return urlDemoCfg.lang;
    }
    return loadSavedLanguage();
  });
  const [simpleMode, setSimpleMode] = useState<boolean>(() => loadSimpleModePreference());
  const [hiddenTestOfflineUnlocked, setHiddenTestOfflineUnlocked] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      return new URLSearchParams(window.location.search).get('testOffline') === '1';
    } catch {
      return false;
    }
  });
  const [testOfflineOverride, setTestOfflineOverride] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineOrderItem[]>([]);
  const [showSetupWizard, setShowSetupWizard] = useState<boolean>(false);
  const [negativeStockOffer, setNegativeStockOffer] = useState<NegativeStockClearanceOffer | null>(null);
  const [recentDeletions, setRecentDeletions] = useState<UndoDeletionEntry[]>([]);
  const [dismissedUndoId, setDismissedUndoId] = useState<string | null>(null);
  const setupWizardAutoCheckedRef = useRef<string | null>(null);

  const effectiveOnline = isOnline && !testOfflineOverride;

  const handleChangeLang = (next: AppLanguage) => {
    setLang(next);
    saveLanguage(next);
  };
  const handleToggleSimpleMode = () => {
    setSimpleMode((prev) => {
      const next = !prev;
      saveSimpleModePreference(next);
      return next;
    });
  };
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [showLogoutGuard, setShowLogoutGuard] = useState(false);
  const inFlightPaymentRef = useRef<boolean>(false);
  const demoInvoiceSeqRef = useRef<number>(1);
  const [activeHelpId, setActiveHelpId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Master CRUD modal state
  const [crudModal, setCrudModal] = useState<CrudModalType | null>(null);
  const [editingRetailer, setEditingRetailer] = useState<Retailer | null>(null);
  const [editingProduct, setEditingProduct] = useState<ProductSKU | null>(null);
  const [editingBranch, setEditingBranch] = useState<BranchWarehouse | null>(null);
  const [editingPrincipal, setEditingPrincipal] = useState<PrincipalCompany | null>(null);
  const [openCustomReportId, setOpenCustomReportId] = useState<string | null>(null);
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(false);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileConfig>({
    profile: 'DISTRIBUTOR_FIELD',
    showEverything: false,
    chosenByUser: false
  });
  const [showBusinessProfileModal, setShowBusinessProfileModal] = useState<boolean>(false);
  const [activeProduct, setActiveProduct] = useState<SuiteProductId>(() => (user?.tenantId === 'demo-kirana-annapurna' || IS_RETAILFLOW_ONLY_BUILD ? 'RETAILFLOW' : 'DISTRIBUTIONFLOW'));
  const [bulkImportKind, setBulkImportKind] = useState<BulkImportKind | null>(null);

  // Collections Form State
  const [payRetailerId, setPayRetailerId] = useState<string>(retailers[0]?.id ?? '');
  const [payAmount, setPayAmount] = useState<number>(5000);
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payRef, setPayRef] = useState<string>('UPI-434299102');

  useEffect(() => {
    if (!payRetailerId && retailers[0]) {
      setPayRetailerId(retailers[0].id);
    }
  }, [payRetailerId, retailers]);

  // Load persisted offline order queue whenever the active tenant changes
  useEffect(() => {
    if (!user) return;
    setOfflineQueue(loadOfflineOrderQueue(user.tenantId));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    saveOfflineOrderQueue(user.tenantId, offlineQueue);
  }, [user, offlineQueue]);

  // First-Login Setup Wizard progress & auto-open for newly signed-up distributors
  const setupWizardProgress = computeFirstLoginWizardProgress({
    companySettings,
    branches,
    products,
    retailers,
    invoices
  });

  useEffect(() => {
    if (!user || demoMode || user.role !== 'distributor_owner') return;
    if (setupWizardAutoCheckedRef.current === user.tenantId) return;
    setupWizardAutoCheckedRef.current = user.tenantId;
    if (!setupWizardProgress.isComplete && !isSetupWizardDismissed(user.tenantId)) {
      setShowSetupWizard(true);
    }
  }, [user, demoMode, setupWizardProgress.isComplete]);

  // Auto-sync pending offline orders as soon as connection returns (waits for cloud hydration so live stock & masters are loaded!)
  useEffect(() => {
    if (!user || !effectiveOnline) return;
    if (liveCloud && (syncStatus === 'CLOUD_SYNCING' || (retailers.length === 0 && products.length === 0))) return;
    const hasPending = offlineQueue.some((q) => getEffectiveSyncStatus(q) === 'PENDING');
    if (!hasPending) return;

    const defaultWh = branches[0]?.id ?? 'br-blr-01';
    const res = syncOfflineOrdersWithStockCheck({
      queue: offlineQueue,
      batches,
      products,
      retailers,
      existingSalesOrders: salesOrders,
      defaultWarehouseId: defaultWh,
      actorName: user.displayName,
      includeConflicts: false
    });

    const changed =
      res.syncedCount > 0 ||
      res.conflictCount > 0 ||
      res.skippedDuplicateCount > 0;
    if (!changed) return;

    setOfflineQueue(res.updatedQueue);
    if (res.createdSalesOrders.length > 0) {
      setSalesOrders((prev) => {
        const existingIds = new Set(prev.map((o) => o.id));
        const fresh = res.createdSalesOrders.filter((o) => !existingIds.has(o.id));
        return [...fresh, ...prev];
      });
      commitAtomic(
        res.createdSalesOrders.map((o) => ({
          collectionName: 'sales_orders',
          docId: o.id,
          record: o as unknown as Record<string, unknown>
        }))
      );
    }

    if (res.conflictCount > 0 && res.syncedCount > 0) {
      setStatusBanner(
        `Auto-synced ${res.syncedCount} offline order(s). ${res.conflictCount} order(s) need attention due to stock conflicts.`
      );
    } else if (res.conflictCount > 0) {
      setStatusBanner(
        `${res.conflictCount} offline order(s) need attention due to insufficient live stock at sync time.`
      );
    } else if (res.syncedCount > 0) {
      setStatusBanner(
        `Auto-synced ${res.syncedCount} offline order(s) to Sales Orders after verifying live stock.`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOnline, offlineQueue, user, liveCloud, syncStatus, retailers.length, products.length, batches.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowGlobalSearch((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setShowGlobalSearch(true);
      } else if (e.key === 'Escape') {
        setShowGlobalSearch(false);
        setMobileMenuOpen(false);
        setProfileMenuOpen(false);
        setShowAlerts(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setCurrentErrorScreen(activeTab);
    if (user) saveBootShellSnapshot({ tenantId: user.tenantId, companyName: companySettings.legalName || companyName, lastTab: activeTab, lastProduct: activeTab === 'retail' ? 'RETAILFLOW' : 'DISTRIBUTIONFLOW' });
  }, [activeTab]);

  useEffect(() => {
    if (!user) return;
    if (!canAccessTab(user, activeTab, isSuperAdmin)) {
      setActiveTab(ROLE_HOME_TAB[user.role] ?? 'dashboard');
    }
  }, [user, activeTab, isSuperAdmin]);

  useEffect(() => {
    if ((demoMode && demoVendorMode) || (isSuperAdmin && user?.tenantId === 'vendor-parent-org')) setActiveTab('ownerConsole');
    else if (user?.tenantId === 'demo-kirana-annapurna') { setActiveProduct('RETAILFLOW'); setActiveTab('retail'); }
  }, [demoMode, demoVendorMode, isSuperAdmin, user?.tenantId]);

  const effectiveWhatsNew = resolveEffectiveWhatsNew(platformConfig);
  useEffect(() => {
    if (!user || !isSuperAdmin || urlDemoCfg.recordingMode || showBusinessProfileModal) return;
    if (effectiveWhatsNew.enabled && !hasSeenWhatsNewForVersion(effectiveWhatsNew.version)) setShowWhatsNew(true);
  }, [user, urlDemoCfg.recordingMode, isSuperAdmin, showBusinessProfileModal, effectiveWhatsNew.enabled, effectiveWhatsNew.version]);

  const roleHomeTab: AppTabId = user ? (ROLE_HOME_TAB[user.role] ?? 'dashboard') : 'dashboard';
  const hasAnyOpenOverlay = Boolean(
    showGlobalSearch || showAlerts || mobileMenuOpen || profileMenuOpen ||
    crudModal || bulkImportKind || showScanner || showSetupWizard ||
    showWhatsNew || showBusinessProfileModal || showLogoutGuard
  );
  const handleCloseTopOverlay = () => {
    if (showBusinessProfileModal) { setShowBusinessProfileModal(false); return; }
    if (showWhatsNew) { markWhatsNewSeen(effectiveWhatsNew.version); setShowWhatsNew(false); return; }
    if (showGlobalSearch) { setShowGlobalSearch(false); return; }
    if (showAlerts) { setShowAlerts(false); return; }
    if (crudModal) { setCrudModal(null); return; }
    if (bulkImportKind) { setBulkImportKind(null); return; }
    if (showScanner) { setShowScanner(false); return; }
    if (showSetupWizard) { setShowSetupWizard(false); return; }
    if (showLogoutGuard) { setShowLogoutGuard(false); return; }
    if (mobileMenuOpen) { setMobileMenuOpen(false); return; }
    if (profileMenuOpen) { setProfileMenuOpen(false); }
  };

  const {
    isHome,
    exitPromptVisible,
    navigateToTab,
    goBack
  } = useAppHistoryNavigation({
    activeTab,
    homeTab: roleHomeTab,
    setActiveTab,
    hasOpenOverlay: hasAnyOpenOverlay,
    onCloseTopOverlay: handleCloseTopOverlay,
    resolveAllowedTab: (requested) => {
      if (!user) return 'dashboard';
      return canAccessTab(user, requested, isSuperAdmin) ? requested : roleHomeTab;
    }
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-bold text-slate-900">
        Loading DistributionFlow-ERP...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const activeCompanyTitle = companySettings.legalName || companyName;

  const pushAudit = (
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
    beforeSnapshot?: string,
    afterSnapshot?: string
  ) => {
    const entry: AuditLog = {
      id: generateDocumentId('aud'),
      tenantId: user.tenantId,
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: user.role,
      action,
      entityType,
      entityId,
      summary,
      beforeSnapshot,
      afterSnapshot,
      verificationSource: 'CLIENT_VERIFIED_SESSION',
      createdAt: new Date().toISOString()
    };
    setAuditLogs((prev) => [entry, ...prev]);
    syncAudit(entry);
  };

  const nearExpiry = getNearExpiryBatches(batches, 60);
  const reorderList = getReorderSuggestions(products, batches);
  const ageing = calculateAgeingBuckets(invoices);
  const gstr3b = computeGstr3bSummary(invoices, creditNotes, purchaseInvoices, debitNotes);
  const totalBilled = sumMoney(invoices.filter((i) => i.status !== 'CANCELLED').map((i) => i.grandTotal));
  const totalCollected = sumMoney(
    payments
      .filter((p) => p.reconciliationStatus !== 'PENDING_RECONCILIATION' && p.reconciliationStatus !== 'REVERSED')
      .map((p) => p.amount)
  );
  const rawOperationalAlerts = buildOperationalAlerts({
    batches,
    products,
    retailers,
    salesOrders,
    invoices,
    deliveries,
    purchaseInvoices,
    pendingSyncCount: pendingSyncs.length
  });

  const currentMonthPrefix = getIstMonthIso();
  const currentMonthInvoicesCount = invoices.filter((i) => i.status !== 'CANCELLED' && i.invoiceDate.startsWith(currentMonthPrefix)).length;
  const effectivePlans = getEffectivePlans(platformConfig);
  const liveTenantUsage = {
    activeUsers: Math.max(1, teamMembers.filter((m) => m.active).length),
    activeScreens: activeScreensCount,
    warehouses: Math.max(1, branches.length),
    monthlyInvoices: currentMonthInvoicesCount,
    savedReports: customReports.length,
    scheduledReports: customReports.filter((r) => Boolean(r.reminder?.enabled)).length
  };
  const tenantAccess = evaluateTenantAccess(currentTenantOrg, liveTenantUsage, undefined, effectivePlans);
  const workspaceLocked = !tenantAccess.allowed && !isSuperAdmin;
  const sellerBranch = branches[0] ?? {
    id: 'br-hq-01',
    name: `${activeCompanyTitle} — Main Warehouse`,
    code: 'HQ-01',
    type: 'both' as const,
    city: companySettings.city || 'Head Office',
    stateCode: companySettings.stateCode || '29',
    gstin: companySettings.gstin || undefined,
    active: true
  };

  const { sidebarGroups, allowedTabsSet, lockedTabsMap } = buildEntitledNavigationGroups({
    user,
    lang,
    isSuperAdmin,
    currentTenantOrg
  });

  const { moreMenuGroups, hiddenByProfileCount } = buildSevenGroupMoreMenu({
    user,
    lang,
    isSuperAdmin,
    currentTenantOrg,
    businessProfile
  });

  const handleSelectBusinessProfile = (profile: BusinessProfileId) => {
    const next: BusinessProfileConfig = { profile, showEverything: false, chosenByUser: true };
    setBusinessProfile(next);
    saveBusinessProfileConfig(user.tenantId, next);
    setShowBusinessProfileModal(false);
  };

  const enabledProducts: SuiteProductId[] = isSuperAdmin ? ['DISTRIBUTIONFLOW', 'RETAILFLOW'] : getEnabledProductsForTenant(currentTenantOrg);
  const handleSelectProduct = (pid: SuiteProductId) => { setActiveProduct(pid); navigateToTab(pid === 'RETAILFLOW' ? 'retail' : roleHomeTab); };
  const handleShowEverything = () => {
    const next: BusinessProfileConfig = { ...businessProfile, showEverything: true, chosenByUser: true };
    setBusinessProfile(next);
    saveBusinessProfileConfig(user.tenantId, next);
    setShowBusinessProfileModal(false);
    setSimpleMode(false);
    saveSimpleModePreference(false);
  };

  const {
    displayedGroups: displayedSidebarGroups,
    advancedHiddenCount,
    canToggleSimpleMode
  } = filterSidebarGroupsForMode(sidebarGroups, simpleMode, user.role, isSuperAdmin);

  const offlineQueueCounts = countOfflineOrderQueue(offlineQueue);
  const totalHeaderPendingCount = pendingSyncs.length + offlineQueueCounts.pendingCount;

  // Zero-leak Smart Alerts: every role sees ONLY alerts for their authorized screens
  const operationalAlerts = filterAlertsForUser(rawOperationalAlerts, allowedTabsSet);

  // Live Principal Network Snapshots (no static demo snapshots in live accounts)
  const livePrincipalSnapshots = demoMode
    ? DEMO_DISTRIBUTOR_SNAPSHOTS
    : buildLiveDistributorSnapshots({
        tenantId: user.tenantId,
        companyName: activeCompanyTitle,
        city: companySettings.city || sellerBranch.city,
        stateCode: companySettings.stateCode || sellerBranch.stateCode,
        principals,
        purchaseInvoices,
        salesInvoices: invoices,
        batches,
        retailers,
        claims
      });

  // Helper to construct a simulated optimistic-concurrency store for Demo Mode
  const buildDemoSimState = (): SimulatedTenantStoreState => {
    const existingNums = invoices
      .map((i) => {
        const m = i.invoiceNumber.match(/(\d+)$/);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => Number.isFinite(n));
    const currentSeq = Math.max(demoInvoiceSeqRef.current, ...existingNums, 0);
    demoInvoiceSeqRef.current = currentSeq;
    const idemKeys = new Set<string>(
      payments
        .filter((p) => p.reconciliationStatus !== 'REVERSED')
        .map((p) => p.idempotencyKey || buildPaymentIdempotencyKey(p.retailerId, p.amount, p.referenceNo, p.date))
    );
    return {
      lastInvoiceSeq: currentSeq,
      retailers: retailers.map((r) => ({ ...r })),
      batches: batches.map((b) => ({ ...b })),
      invoices: invoices.map((i) => ({ ...i })),
      salesOrders: salesOrders.map((o) => ({ ...o })),
      purchaseOrders: purchaseOrders.map((p) => ({ ...p })),
      principals: principals.map((pr) => ({ ...pr })),
      purchaseInvoices: purchaseInvoices.map((pi) => ({ ...pi })),
      creditNotes: creditNotes.map((cn) => ({ ...cn })),
      payments: payments.map((p) => ({ ...p })),
      paymentIdempotencyKeys: idemKeys,
      stockMovements: stockMovements.map((m) => ({ ...m }))
    };
  };


  const handlerCtx: AppHandlerContext = {
    ...tenantData,
    user,
    isSuperAdmin,
    sellerBranch,
    activeCompanyTitle,
    tenantAccess,
    liveTenantUsage,
    effectiveOnline,
    payRetailerId,
    setPayRetailerId,
    payAmount,
    setPayAmount,
    payMode,
    payRef,
    setActiveTab,
    setStatusBanner,
    setCrudModal,
    setEditingBranch,
    setEditingRetailer,
    setBulkImportKind,
    setShowSetupWizard,
    setNegativeStockOffer,
    setPracticeMode,
    offlineQueue,
    setOfflineQueue,
    recentDeletions,
    setRecentDeletions,
    setDismissedUndoId,
    inFlightPaymentRef,
    demoInvoiceSeqRef,
    pushAudit,
    buildDemoSimState
  };

  const billingHandlers = createBillingAndPaymentsHandlers(handlerCtx);
  const inventoryHandlers = createInventoryAndMastersHandlers(handlerCtx);
  const adminHandlers = createAdminAndGovernanceHandlers(handlerCtx);

  const activeUndoList = recentDeletions.filter((e) => e.expiresAtMs > Date.now());
  const latestUndoToast = activeUndoList[0] && activeUndoList[0].undoId !== dismissedUndoId ? activeUndoList[0] : null;
  const unresolvedExceptionsCount = exceptions.filter((e) => !e.resolved).length;

  const handleFloatingNewBillClick = () => {
    if (activeTab === 'billing') {
      setNewBillSignal((n) => n + 1);
    } else {
      setActiveTab('billing');
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="flex min-h-screen w-full max-w-[100vw] overflow-x-clip bg-slate-50">
      <AppSidebar
        user={user}
        lang={lang}
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        displayedSidebarGroups={displayedSidebarGroups}
        allSidebarGroups={sidebarGroups}
        moreMenuGroups={moreMenuGroups}
        businessProfile={businessProfile}
        hiddenByProfileCount={hiddenByProfileCount}
        onOpenBusinessProfile={() => setShowBusinessProfileModal(true)}
        onShowEverything={handleShowEverything}
        activeProduct={activeProduct}
        enabledProducts={enabledProducts}
        onSwitchProduct={handleSelectProduct}
        onOpenSuiteHome={() => navigateToTab('suiteHome')}
        allowedTabsSet={allowedTabsSet}
        lockedTabsMap={lockedTabsMap}
        unresolvedExceptionsCount={unresolvedExceptionsCount}
        advancedHiddenCount={advancedHiddenCount}
        simpleMode={simpleMode}
        canToggleSimpleMode={canToggleSimpleMode}
        onToggleSimpleMode={handleToggleSimpleMode}
        onChangeLang={handleChangeLang}
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col safe-area-main-bottom">
        <div data-testid="sticky-top-shell" className="sticky top-0 z-30 w-full print:hidden">
        <AppTopHeader
          user={user}
          lang={lang}
          activeCompanyTitle={activeCompanyTitle}
          stateCode={companySettings.stateCode || '29'}
          demoMode={demoMode}
          demoVendorMode={demoVendorMode}
          vendorOriginSession={vendorOriginSession}
          isSuperAdmin={isSuperAdmin}
          isOnline={effectiveOnline}
          syncStatus={syncStatus}
          dailyReads={dailyReads}
          pendingCount={totalHeaderPendingCount}
          offlineConflictCount={offlineQueueCounts.conflictCount}
          hiddenTestOfflineUnlocked={hiddenTestOfflineUnlocked}
          testOfflineOverride={testOfflineOverride}
          onUnlockHiddenOfflineTest={() => {
            setHiddenTestOfflineUnlocked(true);
            setStatusBanner('Hidden QA Offline Test control unlocked in top bar.');
          }}
          onToggleTestOffline={setTestOfflineOverride}
          onOpenOfflineOrders={() => setActiveTab('sfa')}
          practiceMode={practiceMode}
          onStartPracticeMode={isOwnerLevelRole(user.role) ? adminHandlers.handleStartPracticeMode : undefined}
          onWipePracticeMode={adminHandlers.handleWipePracticeMode}
          simpleMode={simpleMode}
          canToggleSimpleMode={canToggleSimpleMode}
          onToggleSimpleMode={handleToggleSimpleMode}
          alertsCount={operationalAlerts.length}
          profileMenuOpen={profileMenuOpen}
          setProfileMenuOpen={setProfileMenuOpen}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenGlobalSearch={() => setShowGlobalSearch(true)}
          onOpenAlerts={() => setShowAlerts(true)}
          onReturnToVendor={() => {
            returnToVendorConsole();
            setActiveTab('ownerConsole');
          }}
          onSwitchDemoRole={switchDemoRole}
          onChangeLang={handleChangeLang}
          onOpenHelp={() => setActiveTab('help')}
          onRequestLogout={() => {
            setProfileMenuOpen(false);
            if (totalHeaderPendingCount > 0) {
              setShowLogoutGuard(true);
            } else {
              void logout();
            }
          }}
        />

          <DemoSampleRibbon
            visible={urlDemoMode || demoMode}
            lang={lang}
            recordingMode={urlDemoCfg.recordingMode}
            onResetDemo={urlDemoMode ? adminHandlers.handleResetPracticeData : undefined}
          />
        </div>

        {/* Main Workspace Container */}
        <main className={activeTab === 'retail' ? 'mx-auto flex w-full min-w-0 max-w-[1680px] flex-1 flex-col overflow-hidden px-2 py-2 sm:px-3' : 'mx-auto w-full min-w-0 max-w-[1440px] flex-1 overflow-x-auto px-2.5 py-2 sm:px-4 sm:py-3'}>

        {practiceMode && !urlDemoMode && (
            <div
              data-testid="practice-mode-top-banner"
              className="mb-2 sm:mb-4 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border-2 border-purple-300 bg-purple-50 px-3 py-2 sm:px-4 sm:py-3 text-[11px] sm:text-xs font-bold text-purple-950 shadow-sm print:hidden"
            >
              <span>{t(lang, 'practiceModeActiveBanner')}</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={adminHandlers.handleResetPracticeData}
                  data-compact-touch="true" className="min-h-[34px] sm:min-h-[40px] rounded-lg sm:rounded-xl border border-purple-300 bg-white px-2.5 py-1 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-bold text-purple-900 hover:bg-purple-100"
                >
                  {t(lang, 'resetPracticeDataBtn')}
                </button>
                <button
                  type="button"
                  data-testid="wipe-practice-mode-btn"
                  onClick={adminHandlers.handleWipePracticeMode}
                  data-compact-touch="true" className="min-h-[34px] sm:min-h-[40px] rounded-lg sm:rounded-xl bg-rose-600 px-3 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-bold text-white hover:bg-rose-700"
                >
                  {t(lang, 'wipePracticeDataBtn')}
                </button>
              </div>
            </div>
          )}
          {(platformConfig.maintenanceMode || (isSuperAdmin && platformConfig.globalAnnouncement)) && (
            <div
              className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium print:hidden ${
                platformConfig.maintenanceMode
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-blue-200 bg-blue-50 text-slate-900'
              }`}
            >
              <Megaphone className="h-4 w-4 shrink-0" />
              <span>
                {platformConfig.maintenanceMode
                  ? `Scheduled Maintenance: ${platformConfig.globalAnnouncement || 'Platform maintenance is currently active.'}`
                  : platformConfig.globalAnnouncement}
              </span>
            </div>
          )}

          <OfflineSyncStatusBar
            lang={lang}
            isOnline={effectiveOnline}
            syncError={syncError}
            pendingSyncCount={pendingSyncs.length}
            offlineOrderCount={offlineQueueCounts.pendingCount}
            onRetrySync={async () => {
              const syncedDocs = await retryPendingSyncs();
              if (syncedDocs > 0) {
                setStatusBanner(`Synced ${syncedDocs} queued record(s) to Cloud Firestore.`);
              }
              if (offlineQueueCounts.pendingCount > 0) {
                adminHandlers.handleSyncOfflineOrders();
              }
            }}
            onDismissError={() => setSyncError(null)}
          />

          {statusBanner && (
            <div data-testid="status-toast-banner" data-recording-hide="true" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 break-words print:hidden">
              <span>{statusBanner}</span>
              <button onClick={() => setStatusBanner(null)} className="text-emerald-600 hover:underline">
                Dismiss
              </button>
            </div>
          )}

          <AppUpdateNoticeBar
            tenantId={user.tenantId}
            lang={lang}
            isSuperAdmin={isSuperAdmin}
            platformConfig={platformConfig}
          />

          <ScreenNavigationBar
            lang={lang}
            activeTab={activeTab}
            homeTab={roleHomeTab}
            screenTitle={
              sidebarGroups
                .flatMap((g) => g.items)
                .find(([id]) => id === activeTab)?.[1] ?? t(lang, activeTab)
            }
            groupTitle={sidebarGroups.find((g) => g.items.some(([id]) => id === activeTab))?.title}
            isHome={isHome}
            exitPromptVisible={exitPromptVisible}
            onBack={goBack}
            onGoHome={() => navigateToTab(roleHomeTab)}
            onOpenGoTo={() => setShowGlobalSearch(true)}
          />

          <ZeroTrainingChromeHost
            user={user}
            lang={lang}
            companyName={activeCompanyTitle}
            isHomeScreen={isHome}
            recordingMode={urlDemoCfg.recordingMode} hideFloatingFeedback={activeTab === 'ownerConsole'}
            onNavigate={(tab) => navigateToTab(tab)}
            onNotify={(m) => setStatusBanner(m)}
          />

          {!isSuperAdmin && tenantAccess.quotaWarnings.length > 0 && (
            <QuotaWarningsBanner
              warnings={tenantAccess.quotaWarnings}
              lang={lang}
              onOpenPlans={() => navigateToTab('saas')}
            />
          )}

          {!tenantAccess.allowed && !isSuperAdmin ? (
            <SubscriptionLicenseWidget
              lockoutMode
              org={currentTenantOrg}
              companyName={activeCompanyTitle}
              tenantId={user.tenantId}
              usage={liveTenantUsage}
              access={tenantAccess}
              platformConfig={platformConfig}
              onRedeemKey={adminHandlers.handleRedeemLicenseKey}
              onLogout={() => void logout()}
            />
          ) : lockedTabsMap[activeTab] && !isSuperAdmin ? (
            <LockedModuleGate
              feature={lockedTabsMap[activeTab]!}
              moduleTitle={
                sidebarGroups
                  .flatMap((g) => g.items)
                  .find(([id]) => id === activeTab)?.[1] ?? activeTab
              }
              lang={lang}
              onAskVendorToEnable={async (feat: SaasFeatureFlag, title: string) => {
                await adminHandlers.handleCustomerRaiseSupportTicket({
                  category: 'LICENSE_QUOTA',
                  priority: 'HIGH',
                  subject: `Enable locked module: ${title} (${feat})`,
                  requestType: 'MODULE_ENABLE_REQUEST',
                  requestedFeature: feat,
                  requestedModuleTitle: title
                });
              }}
              onGoBack={goBack}
              onExportExistingData={() => navigateToTab('saas')}
            />
          ) : (
            <AppWorkspaceViews
              diagnosticsInput={{
                activeProduct,
                enabledProducts,
                planId: currentTenantOrg?.planId ?? (demoMode ? 'DEMO' : 'GROWTH'),
                planStatus: currentTenantOrg?.status ?? (demoMode ? 'DEMO' : 'ACTIVE'),
                enabledModules: getEnabledAndLockedModules(currentTenantOrg).enabled,
                lockedModules: getEnabledAndLockedModules(currentTenantOrg).locked,
                lastSyncAtIso: auditLogs[0]?.createdAt ?? null,
                offlineQueueSize: offlineQueue.length + pendingSyncs.length,
                isOnline: effectiveOnline,
                lang
              }}
              onOpenWhatsNew={isSuperAdmin ? () => setShowWhatsNew(true) : undefined}
              onAskVendorToEnable={async (feat: SaasFeatureFlag, title: string) => {
                await adminHandlers.handleCustomerRaiseSupportTicket({
                  category: 'LICENSE_QUOTA',
                  priority: 'HIGH',
                  subject: `Enable locked module: ${title} (${feat})`,
                  requestType: 'MODULE_ENABLE_REQUEST',
                  requestedFeature: feat,
                  requestedModuleTitle: title
                });
              }}
              activeTab={activeTab} activeProduct={activeProduct} onSelectProduct={handleSelectProduct}
              setActiveTab={navigateToTab}
              user={user}
              lang={lang}
              onChangeLang={handleChangeLang}
              newBillSignal={newBillSignal}
              demoMode={demoMode}
              practiceMode={practiceMode}
              onStartPracticeMode={isOwnerLevelRole(user.role) ? adminHandlers.handleStartPracticeMode : undefined}
              onWipePracticeMode={adminHandlers.handleWipePracticeMode}
              liveCloud={liveCloud}
              isOnline={effectiveOnline}
              hiddenTestOfflineUnlocked={hiddenTestOfflineUnlocked}
              testOfflineOverride={testOfflineOverride}
              onToggleTestOffline={setTestOfflineOverride}
              offlineQueue={offlineQueue}
              onCaptureOfflineOrder={adminHandlers.handleCaptureOfflineOrder}
              onSyncOfflineOrders={adminHandlers.handleSyncOfflineOrders}
              onAdjustConflictQty={adminHandlers.handleAdjustConflictQty}
              onDismissConflictOrder={adminHandlers.handleDismissConflictOrder}
              onOpenSetupWizard={isOwnerLevelRole(user.role) ? () => setShowSetupWizard(true) : undefined}
              isSuperAdmin={isSuperAdmin}
              vendorRole={vendorRole}
              activeCompanyTitle={activeCompanyTitle}
              companySettings={companySettings}
              sellerBranch={sellerBranch}
              branches={branches}
              principals={principals}
              retailers={retailers}
              products={products}
              batches={batches}
              schemes={schemes}
              stockMovements={stockMovements}
              stockAdjustments={stockAdjustments}
              purchaseOrders={purchaseOrders}
              salesOrders={salesOrders}
              estimates={estimates}
              invoices={invoices}
              creditNotes={creditNotes}
              payments={payments}
              purchaseInvoices={purchaseInvoices}
              debitNotes={debitNotes}
              supplierPayments={supplierPayments}
              expenses={expenses}
              manualJournals={manualJournals}
              bankReconciliations={bankReconciliations}
              dayCloses={dayCloses}
              beats={beats}
              customReports={customReports}
              onSaveCustomReport={inventoryHandlers.handleSaveCustomReport}
              onDeleteCustomReport={inventoryHandlers.handleDeleteCustomReport}
              openCustomReportId={openCustomReportId}
              onOpenCustomReport={(rid) => {
                setOpenCustomReportId(rid);
                setActiveTab('analytics');
              }}
              hasOlderHistory={hasOlderHistory}
              attendance={attendance}
              onSaveBeat={inventoryHandlers.handleSaveBeat}
              onDeleteBeat={inventoryHandlers.handleDeleteBeat}
              onSaveAttendance={inventoryHandlers.handleSaveAttendance}
              onLogVisitAndUpdateRetailer={inventoryHandlers.handleLogVisitAndUpdateRetailer}
              targets={targets}
              visits={visits}
              setVisits={setVisits}
              deliveries={deliveries}
              setDeliveries={setDeliveries}
              claims={claims}
              setClaims={setClaims}
              principalAuthRequests={principalAuthRequests}
              livePrincipalSnapshots={livePrincipalSnapshots}
              auditLogs={auditLogs}
              exceptions={exceptions}
              exceptionPolicies={exceptionPolicies}
              onSaveExceptionPolicies={adminHandlers.handleSaveExceptionPolicies}
              onRecordException={adminHandlers.handleRecordException}
              onApproveException={adminHandlers.handleApproveException}
              onRejectException={adminHandlers.handleRejectException}
              onToggleExceptionResolved={adminHandlers.handleToggleExceptionResolved}
              onCreateDirectPurchaseBill={inventoryHandlers.handleCreateDirectPurchaseBill}
              onSaveQuickPurchaseBill={inventoryHandlers.handleSaveQuickPurchaseBill}
              onQuickCreateRetailer={inventoryHandlers.handleSaveRetailer}
              onQuickCreateProduct={inventoryHandlers.handleSaveProduct}
              onUpdateBatchRack={inventoryHandlers.handleUpdateBatchRack}
              onCompleteQuickSale={billingHandlers.handleCompleteQuickSale}
              onSaveEstimate={billingHandlers.handleSaveEstimate}
              onConvertEstimateToInvoice={billingHandlers.handleConvertEstimateToInvoice}
              onSameDayEditInvoice={billingHandlers.handleSameDayEditInvoice}
              onRecordEnhancedPayment={billingHandlers.handleRecordEnhancedPayment}
              onMarkChequeDeposited={billingHandlers.handleMarkChequeDeposited}
              onMarkChequeCleared={billingHandlers.handleMarkChequeCleared}
              onMarkChequeBounced={billingHandlers.handleMarkChequeBounced}
              onApplyAdvanceToInvoices={billingHandlers.handleApplyAdvanceToInvoices}
              onLockDayClose={billingHandlers.handleLockDayClose}
              onSavePartyPrice={inventoryHandlers.handleSaveRetailer}
              onConvertSalesOrderQuick={billingHandlers.handleConvertSalesOrderQuick}
              onDoorstepAdjustChallan={billingHandlers.handleDoorstepAdjustChallan}
              onDownloadJsonBackup={adminHandlers.handleDownloadJsonBackup}
              onDownloadCsvBackup={adminHandlers.handleDownloadCsvBackup}
              onDeleteRetailer={inventoryHandlers.handleDeleteRetailer}
              onDeleteProduct={inventoryHandlers.handleDeleteProduct}
              onDeleteBranch={inventoryHandlers.handleDeleteBranch}
              onDeletePrincipal={inventoryHandlers.handleDeletePrincipal}
              recentDeletions={activeUndoList}
              onUndoDeletion={inventoryHandlers.handleUndoDeletion}
              organisations={organisations}
              currentTenantOrg={currentTenantOrg}
              licenseKeys={licenseKeys}
              saasBillingInvoices={saasBillingInvoices}
              vendorLeads={vendorLeads}
              vendorTickets={vendorTickets}
              vendorTeam={vendorTeam}
              vendorChangeLogs={vendorChangeLogs}
              onRecordVendorChangeLog={adminHandlers.handleRecordVendorChangeLog}
              mySupportTickets={mySupportTickets}
              platformConfig={platformConfig}
              teamMembers={teamMembers}
              invites={invites}
              nearExpiry={nearExpiry}
              reorderList={reorderList}
              ageing={ageing}
              gstr3b={gstr3b}
              totalBilled={totalBilled}
              totalCollected={totalCollected}
              liveTenantUsage={liveTenantUsage}
              tenantAccess={tenantAccess}
              allowedTabsSet={allowedTabsSet}
              activeHelpId={activeHelpId}
              recordLimit={recordLimit}
              historyWindowDays={historyWindowDays}
              onLoadMoreRecords={loadMoreRecords}
              onLoadOlderHistory={loadOlderHistory}
              onApplyDataHealthFix={adminHandlers.handleApplyDataHealthFix}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              payRetailerId={payRetailerId}
              setPayRetailerId={setPayRetailerId}
              payAmount={payAmount}
              setPayAmount={setPayAmount}
              payMode={payMode}
              setPayMode={setPayMode}
              payRef={payRef}
              setPayRef={setPayRef}
              onSwitchDemoVendorRole={switchDemoVendorRole}
              onLaunchCustomerDemo={() => {
                launchCustomerDemoFromVendor();
                setActiveTab('dashboard');
              }}
              onOwnerUpdateTenant={adminHandlers.handleOwnerUpdateTenant}
              onOwnerCreateLicenseKey={adminHandlers.handleOwnerCreateLicenseKey}
              onOwnerRevokeLicenseKey={adminHandlers.handleOwnerRevokeLicenseKey}
              onOwnerRecordSaasBilling={adminHandlers.handleOwnerRecordSaasBilling}
              onOwnerSavePlatformConfig={adminHandlers.handleOwnerSavePlatformConfig}
              onSaveVendorLead={adminHandlers.handleSaveVendorLead}
              onSaveVendorTicket={adminHandlers.handleSaveVendorTicket}
              onSaveVendorMember={adminHandlers.handleSaveVendorMember}
              onCustomerRaiseSupportTicket={adminHandlers.handleCustomerRaiseSupportTicket}
              onLoadSampleData={loadSampleStarterData}
              onSaveSalesOrder={inventoryHandlers.handleSaveSalesOrder}
              onConvertOrderToInvoice={billingHandlers.handleConvertOrderToInvoice}
              onCreateDebitNote={inventoryHandlers.handleCreateDebitNote}
              onRecordSupplierPayment={inventoryHandlers.handleRecordSupplierPayment}
              onSaveScheme={inventoryHandlers.handleSaveScheme}
              onExecuteTransfer={inventoryHandlers.handleExecuteTransfer}
              onCreateInvoice={billingHandlers.handleCreateInvoice}
              onCreateCreditNote={billingHandlers.handleCreateCreditNote}
              onCancelInvoice={billingHandlers.handleCancelInvoice}
              onQuickCollect={billingHandlers.handleQuickCollect}
              onCreateInvite={adminHandlers.handleCreateInvite}
              onRevokeInvite={adminHandlers.handleRevokeInvite}
              onUpdateTeamMember={adminHandlers.handleUpdateTeamMember}
              onRedeemLicenseKey={adminHandlers.handleRedeemLicenseKey}
              onSaveCompanySettings={inventoryHandlers.handleSaveCompanySettings}
              onSubmitPrincipalAuthRequest={adminHandlers.handleSubmitPrincipalAuthRequest}
              onReviewPrincipalAuthRequest={adminHandlers.handleReviewPrincipalAuthRequest}
              onSyncClaim={(c) => syncDoc('principal_claims', c)}
              onRestoreBackup={restoreFromBackupData}
              onSaveTarget={inventoryHandlers.handleSaveTarget}
              onSyncVisit={(v) => syncDoc('visits', v)}
              onSyncDelivery={(d) => syncDoc('deliveries', d)}
              onDeliveryCashCollected={billingHandlers.handleDeliveryCashCollected}
              onOpenCrudModal={(type) => setCrudModal(type)}
              onConfirmGrn={inventoryHandlers.handleConfirmGrn}
              onAddManualJournal={inventoryHandlers.handleAddManualJournal}
              onToggleBankCleared={inventoryHandlers.handleToggleBankCleared}
              onRecordExpense={inventoryHandlers.handleRecordExpense}
              onSubmitStockAdjustmentRequest={inventoryHandlers.handleSubmitStockAdjustmentRequest}
              onReviewStockAdjustmentRequest={inventoryHandlers.handleReviewStockAdjustmentRequest}
              onApplyAuditAdjustments={inventoryHandlers.handleApplyAuditAdjustments}
              onRecordPayment={billingHandlers.handleRecordPayment}
              onReconcilePendingReceipt={billingHandlers.handleReconcilePendingReceipt}
              onReversePayment={billingHandlers.handleReversePayment}
              onOpenScanner={() => setShowScanner(true)}
              onOpenBulkImport={(kind) => setBulkImportKind(kind)}
              onStockAdjustment={inventoryHandlers.handleStockAdjustment}
              onAddBranch={() => { setEditingBranch(null); setCrudModal('branch'); }}
              onEditBranch={(b) => { setEditingBranch(b); setCrudModal('branch'); }}
              onAddRetailer={() => { setEditingRetailer(null); setCrudModal('retailer'); }}
              onEditRetailer={(r) => { setEditingRetailer(r); setCrudModal('retailer'); }}
              onAddPrincipal={() => { setEditingPrincipal(null); setCrudModal('principal'); }}
              onEditPrincipal={(pr) => { setEditingPrincipal(pr); setCrudModal('principal'); }}
              onAddProduct={() => { setEditingProduct(null); setCrudModal('product'); }}
              onEditProduct={(p) => { setEditingProduct(p); setCrudModal('product'); }}
              onAudit={pushAudit}
              onNotify={(msg) => setStatusBanner(msg)}
            />
          )}
          <footer data-testid="app-screen-footer" className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 pb-16 text-[11px] text-slate-500 md:pb-3 print:hidden">
            <span className="font-bold text-slate-600">{activeProduct === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow'}{isSuperAdmin ? ` • ${APP_VERSION_INFO.shortTag} (${APP_VERSION_INFO.buildDate})` : ''}</span>
            <span>{activeCompanyTitle}</span>
          </footer>
        </main>
      </div>

      <AppModalsHost
        lang={lang}
        showGlobalSearch={showGlobalSearch}
        setShowGlobalSearch={setShowGlobalSearch}
        retailers={retailers}
        products={products}
        invoices={invoices}
        purchaseOrders={purchaseOrders}
        principals={principals}
        branches={branches}
        allowedTabsSet={allowedTabsSet}
        lockedTabsMap={lockedTabsMap}
        onNavigate={(tab, helpId) => {
          setActiveTab(tab);
          if (helpId) setActiveHelpId(helpId);
        }}
        crudModal={crudModal}
        editingRetailer={editingRetailer}
        editingProduct={editingProduct}
        editingBranch={editingBranch}
        editingPrincipal={editingPrincipal}
        onCloseCrud={() => {
          setCrudModal(null);
          setEditingRetailer(null);
          setEditingProduct(null);
          setEditingBranch(null);
          setEditingPrincipal(null);
        }}
        onSaveRetailer={inventoryHandlers.handleSaveRetailer}
        onSaveProduct={inventoryHandlers.handleSaveProduct}
        onSaveBranch={inventoryHandlers.handleSaveBranch}
        onSavePrincipal={inventoryHandlers.handleSavePrincipal}
        onSavePO={inventoryHandlers.handleSavePO}
        bulkImportKind={bulkImportKind}
        setBulkImportKind={setBulkImportKind}
        onImportRetailers={inventoryHandlers.handleBulkImportRetailers}
        onImportProducts={inventoryHandlers.handleBulkImportProducts}
        onImportBatches={inventoryHandlers.handleBulkImportBatches}
        showAlerts={showAlerts}
        setShowAlerts={setShowAlerts}
        operationalAlerts={operationalAlerts}
        onJumpToTab={(tab) => setActiveTab(tab)}
        showLogoutGuard={showLogoutGuard}
        setShowLogoutGuard={setShowLogoutGuard}
        pendingSyncsCount={totalHeaderPendingCount}
        onSyncNowAndClose={() => {
          void retryPendingSyncs().then((count) => {
            if (count > 0) setStatusBanner(`Synced ${count} pending record(s) cleanly.`);
            setShowLogoutGuard(false);
          });
        }}
        onConfirmLogoutAnyway={() => {
          setShowLogoutGuard(false);
          void logout();
        }}
        showScanner={showScanner}
        setShowScanner={setShowScanner}
        onBarcodeDetected={(code) => setSearchQuery(code)}
        showSetupWizard={showSetupWizard}
        setupWizardCompanyName={activeCompanyTitle}
        setupWizardProgress={setupWizardProgress}
        onSetupWizardStepAction={adminHandlers.handleSetupWizardStepAction}
        onCloseSetupWizard={() => {
          setShowSetupWizard(false);
          setSetupWizardDismissed(user.tenantId, true);
        }}
        negativeStockOffer={negativeStockOffer}
        onConfirmClearNegativeStock={inventoryHandlers.handleConfirmClearNegativeStock}
        onDismissNegativeStockOffer={() => setNegativeStockOffer(null)}
      />

      <UndoDeletionToast
        latestEntry={latestUndoToast}
        totalActiveCount={activeUndoList.length}
        lang={lang}
        onUndo={inventoryHandlers.handleUndoDeletion}
        onDismissToast={() => {
          if (latestUndoToast) setDismissedUndoId(latestUndoToast.undoId);
        }}
      />

      <RecordingModeOverlay active={urlDemoCfg.recordingMode} />
      <BusinessProfileModal
        isOpen={showBusinessProfileModal}
        lang={lang}
        currentConfig={businessProfile}
        onSelectProfile={handleSelectBusinessProfile}
        onShowEverything={handleShowEverything}
        onClose={() => {
          const next = { ...businessProfile, chosenByUser: true };
          setBusinessProfile(next);
          saveBusinessProfileConfig(user.tenantId, next);
          setShowBusinessProfileModal(false);
        }}
      />
      <WhatsNewModal
        isOpen={isSuperAdmin && showWhatsNew && !showBusinessProfileModal}
        lang={lang}
        release={effectiveWhatsNew}
        onDismiss={() => {
          markWhatsNewSeen(effectiveWhatsNew.version);
          setShowWhatsNew(false);
        }}
      />

      <FloatingNewBillButton
        activeTab={activeTab}
        allowedTabsSet={allowedTabsSet}
        user={user}
        lang={lang}
        onStartNewBill={handleFloatingNewBillClick}
      />
    </div>
  );
}