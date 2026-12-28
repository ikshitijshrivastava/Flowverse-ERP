import { useEffect, useRef, useState } from 'react';
import {
  buildKiranaDemoBatches,
  buildKiranaDemoProducts,
  buildKiranaDemoTenantOrg,
  KIRANA_DEMO_COMPANY_SETTINGS,
  KIRANA_DEMO_OUTLETS
} from '../lib/retailKiranaDemoData';
import {
  AuditLog,
  BankReconciliationRecord,
  BeatPlan,
  BranchWarehouse,
  CompanySettings,
  CreditNote,
  DayCloseRecord,
  DebitNote,
  DeliveryAssignment,
  EstimateChallan,
  ExceptionPolicyMap,
  ExceptionPolicySettings,
  ExceptionRecord,
  FieldVisit,
  FosAttendanceRecord,
  GSTInvoice,
  InventoryBatch,
  JournalEntry,
  LicenseKey,
  OperatingExpense,
  PaymentReceipt,
  PlatformCommercialConfig,
  PrincipalAuthRequest,
  PrincipalClaim,
  PrincipalCompany,
  ProductCatalogItem,
  ProductSKU,
  StockAvailabilityItem,
  PurchaseInvoice,
  PurchaseOrder,
  Retailer,
  SaasBillingInvoice,
  SalesOrder,
  SalesTarget,
  StockAdjustmentRequest,
  StockMovement,
  SupplierPayment,
  TenantInvite,
  TenantOrganisation,
  TradeScheme,
  UserProfile,
  VendorChangeLog,
  VendorLead,
  VendorMember,
  VendorSupportTicket
} from '../types/domain';
import {
  DEMO_AUDIT_LOGS,
  DEMO_BATCHES,
  DEMO_BRANCHES,
  DEMO_DELIVERIES,
  DEMO_EXPENSES,
  DEMO_INVOICES,
  DEMO_ORGANISATIONS,
  DEMO_PAYMENTS,
  DEMO_PRINCIPAL_CLAIMS,
  DEMO_PRINCIPALS,
  DEMO_PRODUCTS,
  DEMO_PURCHASE_INVOICES,
  DEMO_PURCHASE_ORDERS,
  DEMO_RETAILERS,
  DEMO_SALES_ORDERS,
  DEMO_SCHEMES,
  DEMO_TARGETS,
  DEMO_VISITS
} from '../data/demoData';
import {
  AtomicWriteOperation,
  commitAtomicTenantBatch,
  enqueuePendingSyncItems,
  loadLocalState,
  loadPendingSyncQueue,
  PendingSyncItem,
  saveLocalState,
  saveExceptionPoliciesInFirestore,
  savePendingSyncQueue,
  subscribeAllTenants,
  subscribeExceptionPolicies,
  subscribeCurrentTenantOrg,
  subscribeFirestoreCollection,
  subscribeFirestoreCollectionSince,
  subscribeFirestoreCollectionWhere,
  subscribeFirestoreCollectionWhereLimited,
  subscribeFirestoreDoc,
  subscribeLicenseKeys,
  subscribePlatformConfig,
  subscribeSaasBillingInvoices,
  subscribeTenantInvites,
  subscribeVendorLeads,
  subscribeOwnTenantSupportTickets,
  subscribeVendorChangeLogs,
  subscribeVendorPrivateConfig,
  subscribeVendorTeam,
  subscribeVendorTickets,
  upsertFirestoreBatch,
  upsertExceptionRecordInFirestore,
  upsertFirestoreDoc,
  writeServerStampedAuditLog
} from '../lib/storageService';
import {
  createCleanCompanySettings,
  DEFAULT_DEMO_COMPANY_SETTINGS
} from '../lib/teamCompanyEngine';
import { isFirebaseConfigured } from '../lib/firebase';
import { DEFAULT_PLATFORM_CONFIG, mergePublicAndPrivateVendorConfig } from '../lib/ownerConsoleEngine';
import { DEFAULT_EXCEPTION_POLICIES, DEFAULT_EXCEPTION_POLICY_SETTINGS, normalizeExceptionPolicies } from '../lib/exceptionEngine';
import { buildPracticeStarterBundle, getPracticeTenantId } from '../lib/practiceModeEngine';
import { DEMO_PRACTICE_TENANT_ID } from '../lib/demoUrlLight';
import { DEMO_CUSTOM_REPORTS } from '../lib/reports/demoCustomReports';
import type { CustomReportDefinition } from '../lib/reports/customReportTypes';
import {
  DEMO_ATTENDANCE,
  DEMO_BEATS,
  DEMO_EXTENDED_CLAIMS,
  DEMO_FIELD_VISITS_P33,
  DEMO_MULTI_KPI_TARGETS
} from '../lib/fieldForceEngine';
import {
  computeHistoryCutoffDate,
  computeHistoryCutoffIso,
  DailyReadsSnapshot,
  DEFAULT_HISTORY_WINDOW_DAYS,
  getDailyFirestoreReads,
  getNextHistoryWindow,
  subscribeDailyReads
} from '../lib/sparkQuotaEngine';
import { toProductCatalogItem, toStockAvailabilityItem } from '../lib/stakeholderIsolationEngine';
import { recordAppError } from '../lib/errorLogEngine';
import type { AppTabId } from '../lib/helpIndex';
import { getRequiredSubscriptionGroupsForTab } from '../lib/screenSubscriptions';
import { isFlagEntitled } from '../lib/entitlementsEngine';

export function useTenantData(
  user: UserProfile | null,
  demoMode: boolean,
  fallbackCompanyName: string,
  isSuperAdmin: boolean = false,
  practiceMode: boolean = false,
  urlDemoMode: boolean = false,
  activeTab?: AppTabId
) {
  const baseTenantId = user?.tenantId ?? 'guest';
  const tenantId = urlDemoMode ? DEMO_PRACTICE_TENANT_ID : practiceMode ? getPracticeTenantId(baseTenantId) : baseTenantId;
  const liveCloud = Boolean(user && !demoMode && !practiceMode && !urlDemoMode && isFirebaseConfigured);

  const [branches, setBranches] = useState<BranchWarehouse[]>(demoMode ? DEMO_BRANCHES : []);
  const [principals, setPrincipals] = useState<PrincipalCompany[]>(demoMode ? DEMO_PRINCIPALS : []);
  const [retailers, setRetailers] = useState<Retailer[]>(demoMode ? DEMO_RETAILERS : []);
  const [products, setProducts] = useState<ProductSKU[]>(demoMode ? DEMO_PRODUCTS : []);
  const [batches, setBatches] = useState<InventoryBatch[]>(demoMode ? DEMO_BATCHES : []);
  const [schemes, setSchemes] = useState<TradeScheme[]>(demoMode ? DEMO_SCHEMES : []);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustmentRequest[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(demoMode ? DEMO_PURCHASE_ORDERS : []);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>(demoMode ? DEMO_SALES_ORDERS : []);
  const [estimates, setEstimates] = useState<EstimateChallan[]>([]);
  const [invoices, setInvoices] = useState<GSTInvoice[]>(demoMode ? DEMO_INVOICES : []);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [payments, setPayments] = useState<PaymentReceipt[]>(demoMode ? DEMO_PAYMENTS : []);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(demoMode ? DEMO_PURCHASE_INVOICES : []);
  const [debitNotes, setDebitNotes] = useState<DebitNote[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [expenses, setExpenses] = useState<OperatingExpense[]>(demoMode ? DEMO_EXPENSES : []);
  const [manualJournals, setManualJournals] = useState<JournalEntry[]>([]);
  const [bankReconciliations, setBankReconciliations] = useState<BankReconciliationRecord[]>([]);
  const [dayCloses, setDayCloses] = useState<DayCloseRecord[]>([]);
  const [beats, setBeats] = useState<BeatPlan[]>(demoMode ? DEMO_BEATS : []);
  const [customReports, setCustomReports] = useState<CustomReportDefinition[]>(demoMode ? DEMO_CUSTOM_REPORTS : []);
  const [attendance, setAttendance] = useState<FosAttendanceRecord[]>(demoMode ? DEMO_ATTENDANCE : []);
  const [targets, setTargets] = useState<SalesTarget[]>(demoMode ? DEMO_MULTI_KPI_TARGETS : []);
  const [visits, setVisits] = useState<FieldVisit[]>(demoMode ? DEMO_FIELD_VISITS_P33 : []);
  const [deliveries, setDeliveries] = useState<DeliveryAssignment[]>(demoMode ? DEMO_DELIVERIES : []);
  const [claims, setClaims] = useState<PrincipalClaim[]>(demoMode ? DEMO_PRINCIPAL_CLAIMS : []);
  const [principalAuthRequests, setPrincipalAuthRequests] = useState<PrincipalAuthRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(demoMode ? DEMO_AUDIT_LOGS : []);
  const [exceptions, setExceptions] = useState<ExceptionRecord[]>([]);
  const [exceptionPolicySettings, setExceptionPolicySettings] = useState<ExceptionPolicySettings>(DEFAULT_EXCEPTION_POLICY_SETTINGS);
  const [organisations, setOrganisations] = useState<TenantOrganisation[]>(demoMode && isSuperAdmin ? DEMO_ORGANISATIONS : []);
  const [currentTenantOrg, setCurrentTenantOrg] = useState<TenantOrganisation | null>(() => (tenantId === 'demo-kirana-annapurna' ? buildKiranaDemoTenantOrg() : DEMO_ORGANISATIONS[0]));
  const [licenseKeys, setLicenseKeys] = useState<LicenseKey[]>([]);
  const [saasBillingInvoices, setSaasBillingInvoices] = useState<SaasBillingInvoice[]>([]);
  const [vendorLeads, setVendorLeads] = useState<VendorLead[]>([]);
  const [vendorTickets, setVendorTickets] = useState<VendorSupportTicket[]>([]);
  const [vendorTeam, setVendorTeam] = useState<VendorMember[]>([]);
  const [vendorChangeLogs, setVendorChangeLogs] = useState<VendorChangeLog[]>([]);
  const [mySupportTickets, setMySupportTickets] = useState<VendorSupportTicket[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformCommercialConfig>(DEFAULT_PLATFORM_CONFIG);
  const [teamMembers, setTeamMembers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<TenantInvite[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(
    demoMode
      ? DEFAULT_DEMO_COMPANY_SETTINGS
      : createCleanCompanySettings(fallbackCompanyName, user?.email ?? '')
  );

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState<'DEMO_LOCAL' | 'CLOUD_SYNCING' | 'CLOUD_LIVE' | 'OFFLINE_QUEUED' | 'SYNC_ERROR'>(
    liveCloud ? 'CLOUD_SYNCING' : 'DEMO_LOCAL'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingSyncs, setPendingSyncs] = useState<PendingSyncItem[]>([]);
  const [recordLimit, setRecordLimit] = useState<number>(250);
  const [historyWindowDays, setHistoryWindowDays] = useState<number | null>(DEFAULT_HISTORY_WINDOW_DAYS);
  const [dailyReads, setDailyReads] = useState<DailyReadsSnapshot>(() => getDailyFirestoreReads(tenantId));
  const isRetryingRef = useRef<boolean>(false);

  useEffect(() => {
    setDailyReads(getDailyFirestoreReads(tenantId));
    return subscribeDailyReads(() => {
      setDailyReads(getDailyFirestoreReads(tenantId));
    });
  }, [tenantId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      if (liveCloud) setSyncStatus('OFFLINE_QUEUED');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [liveCloud]);

  useEffect(() => {
    if (!user) return;
    setPendingSyncs(loadPendingSyncQueue(tenantId));

    if (!liveCloud) {
      if (urlDemoMode) {
        let cancelledDemo = false;
        void import('../lib/demoRecordingEngine').then(({ buildDeterministicDemoDataset }) => {
          if (cancelledDemo) return;
          const det = buildDeterministicDemoDataset();
        setBranches(det.branches);
        setPrincipals(det.principals);
        setRetailers(det.retailers);
        setProducts(det.products);
        setBatches(det.batches);
        setSchemes(det.schemes);
        setStockMovements([]);
        setStockAdjustments(det.stockAdjustments);
        setPurchaseOrders(det.purchaseOrders);
        setSalesOrders(det.salesOrders);
        setEstimates(det.estimates);
        setInvoices(det.invoices);
        setCreditNotes([]);
        setPayments(det.payments);
        setPurchaseInvoices(det.purchaseInvoices);
        setDebitNotes([]);
        setSupplierPayments([]);
        setExpenses(det.expenses);
        setManualJournals([]);
        setBankReconciliations([]);
        setDayCloses(det.dayCloses);
        setBeats(det.beats);
        setAttendance(det.attendance);
        setTargets(det.targets);
        setVisits(det.visits);
        setDeliveries(det.deliveries);
        setClaims(det.claims);
        setCustomReports(det.customReports);
        setPrincipalAuthRequests([]);
        setAuditLogs(det.auditLogs);
        setExceptions(det.exceptions);
        setExceptionPolicySettings(DEFAULT_EXCEPTION_POLICY_SETTINGS);
        setOrganisations([]);
        setCurrentTenantOrg(DEMO_ORGANISATIONS[0] ?? null);
        setLicenseKeys([]);
        setSaasBillingInvoices([]);
        setVendorLeads([]);
        setVendorTickets([]);
        setVendorTeam([]);
        setMySupportTickets([]);
        setPlatformConfig(DEFAULT_PLATFORM_CONFIG);
        setInvites([]);
        setTeamMembers([user]);
        setCompanySettings(det.companySettings);
          setSyncStatus('DEMO_LOCAL');
          setSyncError(null);
        });
        return () => { cancelledDemo = true; };
      }

      const starter = practiceMode ? buildPracticeStarterBundle() : null;
      setBranches(loadLocalState(`${tenantId}_branches`, starter ? starter.branches : DEMO_BRANCHES));
      setPrincipals(loadLocalState(`${tenantId}_principals`, starter ? starter.principals : DEMO_PRINCIPALS));
      setRetailers(loadLocalState(`${tenantId}_retailers`, starter ? starter.retailers : DEMO_RETAILERS));
      setProducts(loadLocalState(`${tenantId}_products`, starter ? starter.products : DEMO_PRODUCTS));
      setBatches(loadLocalState(`${tenantId}_inventory_batches`, starter ? starter.batches : DEMO_BATCHES));
      setSchemes(loadLocalState(`${tenantId}_schemes`, starter ? starter.schemes : DEMO_SCHEMES));
      setStockMovements(loadLocalState(`${tenantId}_stock_movements`, []));
      setStockAdjustments(loadLocalState(`${tenantId}_stock_adjustments`, []));
      setPurchaseOrders(loadLocalState(`${tenantId}_purchase_orders`, DEMO_PURCHASE_ORDERS));
      setSalesOrders(loadLocalState(`${tenantId}_sales_orders`, DEMO_SALES_ORDERS));
      setEstimates(loadLocalState(`${tenantId}_estimates`, []));
      setInvoices(loadLocalState(`${tenantId}_invoices`, DEMO_INVOICES));
      setCreditNotes(loadLocalState(`${tenantId}_credit_notes`, []));
      setPayments(loadLocalState(`${tenantId}_payments`, DEMO_PAYMENTS));
      setPurchaseInvoices(loadLocalState(`${tenantId}_purchase_invoices`, DEMO_PURCHASE_INVOICES));
      setDebitNotes(loadLocalState(`${tenantId}_debit_notes`, []));
      setSupplierPayments(loadLocalState(`${tenantId}_supplier_payments`, []));
      setExpenses(loadLocalState(`${tenantId}_expenses`, DEMO_EXPENSES));
      setManualJournals(loadLocalState(`${tenantId}_journal_entries`, []));
      setBankReconciliations(loadLocalState(`${tenantId}_bank_reconciliations`, []));
      setDayCloses(loadLocalState(`${tenantId}_day_closes`, []));
      setBeats(loadLocalState(`${tenantId}_beats`, DEMO_BEATS));
      setCustomReports(loadLocalState(`${tenantId}_custom_reports`, DEMO_CUSTOM_REPORTS));
      setAttendance(loadLocalState(`${tenantId}_attendance`, DEMO_ATTENDANCE));
      setTargets(loadLocalState(`${tenantId}_targets`, DEMO_MULTI_KPI_TARGETS.length > 0 ? DEMO_MULTI_KPI_TARGETS : DEMO_TARGETS));
      setVisits(loadLocalState(`${tenantId}_visits`, DEMO_FIELD_VISITS_P33.length > 0 ? DEMO_FIELD_VISITS_P33 : DEMO_VISITS));
      setDeliveries(loadLocalState(`${tenantId}_deliveries`, DEMO_DELIVERIES));
      setClaims(loadLocalState(`${tenantId}_claims`, DEMO_EXTENDED_CLAIMS.length > 0 ? DEMO_EXTENDED_CLAIMS : DEMO_PRINCIPAL_CLAIMS));
      setPrincipalAuthRequests(loadLocalState(`${tenantId}_principal_auth_requests`, []));
      setAuditLogs(loadLocalState(`${tenantId}_audit_logs`, DEMO_AUDIT_LOGS));
      setExceptions(loadLocalState(`${tenantId}_exceptions`, []));
      setExceptionPolicySettings(loadLocalState(`${tenantId}_exception_policies`, DEFAULT_EXCEPTION_POLICY_SETTINGS));
      const localOrgs = loadLocalState(`${tenantId}_organisations`, DEMO_ORGANISATIONS);
      setOrganisations(isSuperAdmin ? localOrgs : []);
      if (tenantId === 'demo-kirana-annapurna') {
        const kProds = buildKiranaDemoProducts();
        setBranches(KIRANA_DEMO_OUTLETS);
        setProducts(kProds);
        setBatches(buildKiranaDemoBatches(kProds));
        setCompanySettings(KIRANA_DEMO_COMPANY_SETTINGS);
        setCurrentTenantOrg(buildKiranaDemoTenantOrg());
      } else {
        setCurrentTenantOrg(localOrgs.find((o) => o.tenantId === tenantId) ?? localOrgs[0] ?? null);
      }
      setLicenseKeys(loadLocalState(`${tenantId}_license_keys`, []));
      setSaasBillingInvoices(loadLocalState(`${tenantId}_saas_invoices`, []));
      if (isSuperAdmin) {
        void Promise.all([
          import('../lib/vendorConsoleEngine'),
          import('../lib/vendorUpgradeEngine')
        ]).then(([vce, vue]) => {
          setVendorLeads(loadLocalState('vendor_org_leads', vce.DEMO_VENDOR_LEADS));
          setVendorTickets(loadLocalState('vendor_org_tickets', vce.DEMO_VENDOR_TICKETS));
          setVendorTeam(loadLocalState('vendor_org_team', vce.DEMO_VENDOR_TEAM));
          setVendorChangeLogs(loadLocalState('vendor_org_change_logs', vue.DEMO_VENDOR_CHANGE_LOGS));
        });
      } else {
        setVendorLeads([]);
        setVendorTickets([]);
        setVendorTeam([]);
        setVendorChangeLogs([]);
      }
      setMySupportTickets(loadLocalState(`${tenantId}_my_support_tickets`, []));
      setPlatformConfig(loadLocalState('platform_commercial_config', DEFAULT_PLATFORM_CONFIG));
      setInvites(loadLocalState(`${tenantId}_invites`, []));
      setTeamMembers(loadLocalState(`${tenantId}_team`, [user]));
      if (tenantId !== 'demo-kirana-annapurna') {
        setCompanySettings(loadLocalState(`${tenantId}_company_settings`, starter ? starter.companySettings : DEFAULT_DEMO_COMPANY_SETTINGS));
      }
      setSyncStatus('DEMO_LOCAL');
      setSyncError(null);
      return;
    }

    // Live Firebase Account: Clean empty workspace (never bleed Sharma demo records)
    setBranches([]);
    setPrincipals([]);
    setRetailers([]);
    setProducts([]);
    setBatches([]);
    setSchemes([]);
    setStockMovements([]);
    setStockAdjustments([]);
    setPurchaseOrders([]);
    setSalesOrders([]);
    setEstimates([]);
    setInvoices([]);
    setCreditNotes([]);
    setPayments([]);
    setPurchaseInvoices([]);
    setDebitNotes([]);
    setSupplierPayments([]);
    setExpenses([]);
    setManualJournals([]);
    setBankReconciliations([]);
    setDayCloses([]);
    setBeats([]);
    setCustomReports([]);
    setAttendance([]);
    setTargets([]);
    setVisits([]);
    setDeliveries([]);
    setClaims([]);
    setPrincipalAuthRequests([]);
    setAuditLogs([]);
    setExceptions([]);
    setOrganisations([]);
    setLicenseKeys([]);
    setSaasBillingInvoices([]);
    setVendorLeads([]);
    setVendorTickets([]);
    setVendorTeam([]);
    setMySupportTickets([]);
    setTeamMembers([user]);
    setCompanySettings(createCleanCompanySettings(fallbackCompanyName, user.email));
    setSyncStatus('CLOUD_SYNCING');
    setSyncError(null);

    const onErr = (msg: string) => {
      setSyncError(msg);
      setSyncStatus('SYNC_ERROR');
      recordAppError({ source: 'SAVE_FAILURE', message: `Firestore sync error: ${msg}` });
    };
    const onOptionalModuleErr = (msg: string) => {
      if (msg.toLowerCase().includes('missing or insufficient permissions')) {
        return;
      }
      onErr(msg);
    };
    const canEnt = (flag: Parameters<typeof isFlagEntitled>[1]) =>
      isSuperAdmin || !currentTenantOrg || isFlagEntitled(currentTenantOrg, flag);

    const canReadAuditAndBooks =
      isSuperAdmin || user.role === 'distributor_owner' || user.role === 'accountant';
    const canReadExpenses =
      canReadAuditAndBooks || user.role === 'sales_manager';
    const canReadProcurementAndPrincipals =
      canReadExpenses || user.role === 'warehouse_manager';
    const canReadPrincipals =
      canReadProcurementAndPrincipals || user.role === 'principal_admin';
    const canReadClaims =
      canReadExpenses || user.role === 'principal_admin';
    const isRetailerRole = user.role === 'retailer';
    const historyCutoffDate = computeHistoryCutoffDate(historyWindowDays);
    const historyCutoffIso = computeHistoryCutoffIso(historyWindowDays);
    const activeGroups = getRequiredSubscriptionGroupsForTab(activeTab);
    const needSalesBilling = activeGroups.has('SALES_BILLING');
    const needProcurement = activeGroups.has('PROCUREMENT');
    const needFieldForce = activeGroups.has('FIELD_FORCE');
    const needReports = activeGroups.has('REPORTS');

    const unsubs = [
      subscribeFirestoreCollection<BranchWarehouse>(tenantId, 'branches', (items) => {
        setBranches(items);
        setSyncStatus('CLOUD_LIVE');
      }, onErr),
      subscribeFirestoreCollection<TradeScheme>(tenantId, 'schemes', setSchemes, onErr),

      subscribeFirestoreCollection<UserProfile>(tenantId, 'users', setTeamMembers, onErr),
      subscribeFirestoreDoc<CompanySettings>(tenantId, 'settings', 'company', (docVal) => {
        if (docVal) setCompanySettings(docVal);
      }, onErr),
      subscribeExceptionPolicies(tenantId, (docVal) => {
        if (docVal) {
          setExceptionPolicySettings({
            ...docVal,
            policies: normalizeExceptionPolicies(docVal.policies)
          });
        }
      }, onErr),
      subscribePlatformConfig(setPlatformConfig, onErr),
      subscribeCurrentTenantOrg(tenantId, setCurrentTenantOrg, onErr),
      subscribeOwnTenantSupportTickets(tenantId, setMySupportTickets, onErr)
    ];

    const isFieldRole = user.role === 'sales_rep' || user.role === 'delivery_exec';
    const isSalesRepRole = user.role === 'sales_rep';
    const isDeliveryRole = user.role === 'delivery_exec';
    const isPrincipalRole = user.role === 'principal_admin';
    const fosSeeAll = Boolean(companySettings.fosCanSeeAllCustomers);

    if (isSalesRepRole && !fosSeeAll) {
      unsubs.push(
        subscribeFirestoreCollectionWhereLimited<Retailer>(tenantId, 'retailers', 'assignedFosUid', user.uid, recordLimit, setRetailers, onErr)
      );
    } else if (!isRetailerRole && !isPrincipalRole) {
      unsubs.push(subscribeFirestoreCollection<Retailer>(tenantId, 'retailers', setRetailers, onErr));
    } else if (isRetailerRole && user.retailerId) {
      unsubs.push(
        subscribeFirestoreDoc<Retailer>(tenantId, 'retailers', user.retailerId, (r) => {
          setRetailers(r ? [r] : []);
        }, onErr),
        subscribeFirestoreCollectionWhere<SalesOrder>(tenantId, 'sales_orders', 'retailerId', user.retailerId, (items) => {
          setSalesOrders([...items].sort((a, b) => b.orderDate.localeCompare(a.orderDate)));
        }, onErr),
        subscribeFirestoreCollectionWhere<GSTInvoice>(tenantId, 'invoices', 'retailerId', user.retailerId, (items) => {
          setInvoices([...items].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate)));
        }, onErr),
        subscribeFirestoreCollectionWhere<CreditNote>(tenantId, 'credit_notes', 'retailerId', user.retailerId, (items) => {
          setCreditNotes([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr),
        subscribeFirestoreCollectionWhere<PaymentReceipt>(tenantId, 'payments', 'retailerId', user.retailerId, (items) => {
          setPayments([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr)
      );
    }

    if (needSalesBilling && !isRetailerRole && !isDeliveryRole && !isPrincipalRole) {
      unsubs.push(
        subscribeFirestoreCollection<SalesOrder>(tenantId, 'sales_orders', (items) => {
          setSalesOrders([...items].sort((a, b) => b.orderDate.localeCompare(a.orderDate)));
        }, onErr),
        subscribeFirestoreCollection<EstimateChallan>(tenantId, 'estimates', (items) => {
          setEstimates([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }, onErr),
        isSalesRepRole && !fosSeeAll
          ? subscribeFirestoreCollectionWhereLimited<GSTInvoice>(tenantId, 'invoices', 'salespersonUid', user.uid, recordLimit, (items) => {
              setInvoices([...items].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate)));
            }, onErr)
          : subscribeFirestoreCollectionSince<GSTInvoice>(tenantId, 'invoices', 'invoiceDate', historyCutoffDate, recordLimit, setInvoices, onErr)
      );
    }

    if (canReadExpenses) {
      // Management / Accountant / Sales Manager: full payments & credit notes
      unsubs.push(
        subscribeFirestoreCollection<CreditNote>(tenantId, 'credit_notes', (items) => {
          setCreditNotes([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr),
        subscribeFirestoreCollectionSince<PaymentReceipt>(tenantId, 'payments', 'date', historyCutoffDate, recordLimit, setPayments, onErr)
      );
    } else if (isSalesRepRole && fosSeeAll) {
      unsubs.push(
        subscribeFirestoreCollectionSince<PaymentReceipt>(tenantId, 'payments', 'date', historyCutoffDate, recordLimit, setPayments, onErr)
      );
    } else if (isFieldRole) {
      unsubs.push(
        subscribeFirestoreCollectionWhereLimited<PaymentReceipt>(tenantId, 'payments', 'collectedByUid', user.uid, recordLimit, (items) => {
          setPayments([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr)
      );
    }

    if (needProcurement && canReadProcurementAndPrincipals) {
      unsubs.push(
        subscribeFirestoreCollectionSince<StockMovement>(tenantId, 'stock_movements', 'createdAt', historyCutoffIso, recordLimit, setStockMovements, onErr)
      );
    }

    if ((canReadAuditAndBooks || user.role === 'warehouse_manager') && canEnt('STOCK_AUDIT')) {
      unsubs.push(
        subscribeFirestoreCollection<StockAdjustmentRequest>(tenantId, 'stock_adjustments', (items) => {
          setStockAdjustments([...items].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
        }, onOptionalModuleErr)
      );
    }

    const historyCutoffMonth = historyCutoffDate ? historyCutoffDate.slice(0, 7) : null;
    if ((needFieldForce || needReports) && (isSuperAdmin || user.role === 'distributor_owner' || user.role === 'owner_accountant' || user.role === 'sales_manager' || user.role === 'sales_rep' || user.role === 'accountant')) {
      if (canEnt('SFA_MOBILE') && canEnt('FIELD_FORCE')) {
        unsubs.push(
          subscribeFirestoreCollection<BeatPlan>(tenantId, 'beats', setBeats, onOptionalModuleErr),
          subscribeFirestoreCollectionSince<SalesTarget>(tenantId, 'targets', 'month', historyCutoffMonth, recordLimit, setTargets, onOptionalModuleErr),
          isSalesRepRole && !fosSeeAll
            ? subscribeFirestoreCollectionWhereLimited<FieldVisit>(tenantId, 'visits', 'salespersonUid', user.uid, recordLimit, (items) => {
                setVisits([...items].sort((a, b) => b.date.localeCompare(a.date)));
              }, onOptionalModuleErr)
            : subscribeFirestoreCollectionSince<FieldVisit>(tenantId, 'visits', 'date', historyCutoffDate, recordLimit, setVisits, onOptionalModuleErr),
          subscribeFirestoreCollectionSince<FosAttendanceRecord>(tenantId, 'attendance', 'date', historyCutoffDate, recordLimit, setAttendance, onOptionalModuleErr)
        );
      }
      if (canEnt('REPORTS_HUB')) {
        unsubs.push(subscribeFirestoreCollection<CustomReportDefinition>(tenantId, 'custom_reports', setCustomReports, onOptionalModuleErr));
      }
    }

    if (canEnt('DELIVERY_POD')) {
      if (isSuperAdmin || canReadProcurementAndPrincipals || user.role === 'sales_rep') {
        unsubs.push(subscribeFirestoreCollection<DeliveryAssignment>(tenantId, 'deliveries', setDeliveries, onOptionalModuleErr));
      } else if (isDeliveryRole) {
        unsubs.push(
          subscribeFirestoreCollectionWhere<DeliveryAssignment>(tenantId, 'deliveries', 'assignedUid', user.uid, setDeliveries, onOptionalModuleErr)
        );
      }
    }

    if (canReadPrincipals) {
      unsubs.push(
        subscribeFirestoreCollection<PrincipalCompany>(tenantId, 'principals', setPrincipals, onErr),
        subscribeFirestoreCollection<ProductSKU>(tenantId, 'products', setProducts, onErr),
        subscribeFirestoreCollection<InventoryBatch>(tenantId, 'inventory_batches', setBatches, onErr)
      );
    } else {
      unsubs.push(
        subscribeFirestoreCollection<ProductCatalogItem>(tenantId, 'product_catalog', (items) => {
          setProducts(items.map((c) => ({ ...c, purchasePrice: 0 })));
        }, onErr),
        subscribeFirestoreCollection<StockAvailabilityItem>(tenantId, 'stock_availability', (items) => {
          setBatches(items.map((s) => ({ ...s, purchasePrice: 0 })));
        }, onErr)
      );
    }

    if ((needFieldForce || needReports) && canReadClaims && canEnt('PRINCIPAL_PORTAL') && canEnt('CLAIMS_MANAGEMENT')) {
      unsubs.push(
        subscribeFirestoreCollectionSince<PrincipalClaim>(tenantId, 'principal_claims', 'date', historyCutoffDate, recordLimit, setClaims, onOptionalModuleErr)
      );
    }

    if (needProcurement && canReadProcurementAndPrincipals) {
      unsubs.push(
        subscribeFirestoreCollection<PurchaseOrder>(tenantId, 'purchase_orders', (items) => {
          setPurchaseOrders([...items].sort((a, b) => b.orderDate.localeCompare(a.orderDate)));
        }, onErr),
        subscribeFirestoreCollection<PurchaseInvoice>(tenantId, 'purchase_invoices', (items) => {
          setPurchaseInvoices([...items].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate)));
        }, onErr),
        subscribeFirestoreCollection<DebitNote>(tenantId, 'debit_notes', (items) => {
          setDebitNotes([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr)
      );
    }

    if (canReadAuditAndBooks) {
      unsubs.push(
        subscribeFirestoreCollection<SupplierPayment>(tenantId, 'supplier_payments', (items) => {
          setSupplierPayments([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onErr)
      );
    }

    if (canReadExpenses && canEnt('CASHBOOK_PNL')) {
      unsubs.push(
        subscribeFirestoreCollection<OperatingExpense>(tenantId, 'expenses', (items) => {
          setExpenses([...items].sort((a, b) => b.date.localeCompare(a.date)));
        }, onOptionalModuleErr)
      );
    }

    if (canReadProcurementAndPrincipals) {
      unsubs.push(
        subscribeFirestoreCollectionSince<ExceptionRecord>(tenantId, 'exceptions', 'createdAt', historyCutoffIso, recordLimit, setExceptions, onErr)
      );
    } else if (isFieldRole) {
      unsubs.push(
        subscribeFirestoreCollectionWhere<ExceptionRecord>(tenantId, 'exceptions', 'requestedByUid', user.uid, (items) => {
          setExceptions([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }, onErr)
      );
    }

    if (canReadAuditAndBooks) {
      unsubs.push(
        subscribeFirestoreCollectionSince<AuditLog>(tenantId, 'audit_logs', 'createdAt', historyCutoffIso, recordLimit, setAuditLogs, onErr),
        ...(canEnt('CASHBOOK_PNL')
          ? [
              subscribeFirestoreCollection<JournalEntry>(tenantId, 'journal_entries', (items) => {
                setManualJournals([...items].sort((a, b) => b.date.localeCompare(a.date)));
              }, onOptionalModuleErr),
              subscribeFirestoreCollection<BankReconciliationRecord>(tenantId, 'bank_reconciliations', setBankReconciliations, onOptionalModuleErr),
              subscribeFirestoreCollection<DayCloseRecord>(tenantId, 'day_closes', (items) => {
                setDayCloses([...items].sort((a, b) => b.date.localeCompare(a.date)));
              }, onOptionalModuleErr)
            ]
          : [])
      );
    }

    if (user.role === 'distributor_owner' || isSuperAdmin) {
      unsubs.push(subscribeTenantInvites(tenantId, setInvites, onErr));
    }

    if (isSuperAdmin) {
      unsubs.push(
        subscribeAllTenants(setOrganisations, onErr),
        subscribeLicenseKeys(setLicenseKeys, onErr),
        subscribeSaasBillingInvoices(setSaasBillingInvoices, onErr),
        subscribeVendorLeads(setVendorLeads, onErr),
        subscribeVendorTickets(setVendorTickets, onErr),
        subscribeVendorTeam(setVendorTeam, onErr),
        subscribeVendorChangeLogs(setVendorChangeLogs, onErr),
        subscribeVendorPrivateConfig((priv) => {
          if (priv) {
            setPlatformConfig((cur) => mergePublicAndPrivateVendorConfig(cur, priv));
          }
        }, onErr)
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, tenantId, liveCloud, fallbackCompanyName, isSuperAdmin, recordLimit, historyWindowDays, practiceMode, companySettings.fosCanSeeAllCustomers, activeTab]);

  // Persist Demo Mode changes to localStorage
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_branches`, branches); }, [user, liveCloud, tenantId, branches]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_principals`, principals); }, [user, liveCloud, tenantId, principals]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_retailers`, retailers); }, [user, liveCloud, tenantId, retailers]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_products`, products); }, [user, liveCloud, tenantId, products]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_inventory_batches`, batches); }, [user, liveCloud, tenantId, batches]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_schemes`, schemes); }, [user, liveCloud, tenantId, schemes]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_stock_movements`, stockMovements); }, [user, liveCloud, tenantId, stockMovements]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_stock_adjustments`, stockAdjustments); }, [user, liveCloud, tenantId, stockAdjustments]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_purchase_orders`, purchaseOrders); }, [user, liveCloud, tenantId, purchaseOrders]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_sales_orders`, salesOrders); }, [user, liveCloud, tenantId, salesOrders]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_estimates`, estimates); }, [user, liveCloud, tenantId, estimates]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_invoices`, invoices); }, [user, liveCloud, tenantId, invoices]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_credit_notes`, creditNotes); }, [user, liveCloud, tenantId, creditNotes]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_payments`, payments); }, [user, liveCloud, tenantId, payments]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_purchase_invoices`, purchaseInvoices); }, [user, liveCloud, tenantId, purchaseInvoices]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_debit_notes`, debitNotes); }, [user, liveCloud, tenantId, debitNotes]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_supplier_payments`, supplierPayments); }, [user, liveCloud, tenantId, supplierPayments]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_expenses`, expenses); }, [user, liveCloud, tenantId, expenses]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_journal_entries`, manualJournals); }, [user, liveCloud, tenantId, manualJournals]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_bank_reconciliations`, bankReconciliations); }, [user, liveCloud, tenantId, bankReconciliations]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_day_closes`, dayCloses); }, [user, liveCloud, tenantId, dayCloses]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_targets`, targets); }, [user, liveCloud, tenantId, targets]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_visits`, visits); }, [user, liveCloud, tenantId, visits]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_deliveries`, deliveries); }, [user, liveCloud, tenantId, deliveries]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_claims`, claims); }, [user, liveCloud, tenantId, claims]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_principal_auth_requests`, principalAuthRequests); }, [user, liveCloud, tenantId, principalAuthRequests]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_audit_logs`, auditLogs); }, [user, liveCloud, tenantId, auditLogs]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_exceptions`, exceptions); }, [user, liveCloud, tenantId, exceptions]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_exception_policies`, exceptionPolicySettings); }, [user, liveCloud, tenantId, exceptionPolicySettings]);
  useEffect(() => { if (user && !liveCloud && isSuperAdmin && organisations.length > 0) saveLocalState(`${tenantId}_organisations`, organisations); }, [user, liveCloud, isSuperAdmin, tenantId, organisations]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_license_keys`, licenseKeys); }, [user, liveCloud, tenantId, licenseKeys]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_saas_invoices`, saasBillingInvoices); }, [user, liveCloud, tenantId, saasBillingInvoices]);
  useEffect(() => { if (user && !liveCloud && isSuperAdmin && vendorLeads.length > 0) saveLocalState('vendor_org_leads', vendorLeads); }, [user, liveCloud, isSuperAdmin, vendorLeads]);
  useEffect(() => { if (user && !liveCloud && isSuperAdmin && vendorTickets.length > 0) saveLocalState('vendor_org_tickets', vendorTickets); }, [user, liveCloud, isSuperAdmin, vendorTickets]);
  useEffect(() => { if (user && !liveCloud && isSuperAdmin && vendorTeam.length > 0) saveLocalState('vendor_org_team', vendorTeam); }, [user, liveCloud, isSuperAdmin, vendorTeam]);
  useEffect(() => { if (user && !liveCloud && isSuperAdmin && vendorChangeLogs.length > 0) saveLocalState('vendor_org_change_logs', vendorChangeLogs); }, [user, liveCloud, isSuperAdmin, vendorChangeLogs]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_my_support_tickets`, mySupportTickets); }, [user, liveCloud, tenantId, mySupportTickets]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState('platform_commercial_config', platformConfig); }, [user, liveCloud, platformConfig]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_invites`, invites); }, [user, liveCloud, tenantId, invites]);
  useEffect(() => { if (user && !liveCloud && !urlDemoMode) saveLocalState(`${tenantId}_company_settings`, companySettings); }, [user, liveCloud, tenantId, companySettings]);

  const queueFailedOperations = (ops: AtomicWriteOperation[], errMsg: string) => {
    setSyncError(`Pending cloud sync (${ops.length} record(s)): ${errMsg}`);
    if (!errMsg.toLowerCase().includes('offline')) {
      recordAppError({
        source: 'SAVE_FAILURE',
        message: `Cloud save failed (${ops.map((o) => o.collectionName).join(', ')}): ${errMsg}`
      });
    }
    setSyncStatus(isOnline ? 'SYNC_ERROR' : 'OFFLINE_QUEUED');
    setPendingSyncs((prev) => {
      const next = enqueuePendingSyncItems(prev, ops, errMsg);
      savePendingSyncQueue(tenantId, next);
      return next;
    });
  };

  const commitAtomic = (operations: AtomicWriteOperation[]) => {
    if (!liveCloud || operations.length === 0) return;
    if (!isOnline) {
      queueFailedOperations(operations, 'Offline — queued safely for auto-sync');
      return;
    }
    void commitAtomicTenantBatch(tenantId, operations).then((res) => {
      if (!res.ok) {
        queueFailedOperations(operations, res.error || 'Atomic write rejected');
      } else {
        setSyncStatus('CLOUD_LIVE');
      }
    });
  };

  const syncAudit = (entry: AuditLog) => {
    if (!liveCloud) return;
    if (!isOnline) {
      queueFailedOperations(
        [{ collectionName: 'audit_logs', docId: entry.id, record: entry as unknown as Record<string, unknown> }],
        'Offline — audit entry queued'
      );
      return;
    }
    void writeServerStampedAuditLog(tenantId, entry).then((res) => {
      if (!res.ok) {
        queueFailedOperations(
          [{ collectionName: 'audit_logs', docId: entry.id, record: entry as unknown as Record<string, unknown> }],
          res.error || 'Audit write rejected'
        );
      }
    });
  };

  const syncDoc = <T extends { id: string }>(col: string, record: T) => {
    commitAtomic([{ collectionName: col, docId: record.id, record: record as unknown as Record<string, unknown> }]);
  };

  const syncMany = <T extends { id: string }>(col: string, records: T[]) => {
    if (!liveCloud || records.length === 0) return;
    commitAtomic(
      records.map((r) => ({
        collectionName: col,
        docId: r.id,
        record: r as unknown as Record<string, unknown>
      }))
    );
  };

  const retryPendingSyncs = async (): Promise<number> => {
    if (!liveCloud || pendingSyncs.length === 0 || isRetryingRef.current) return 0;
    isRetryingRef.current = true;
    const remaining: PendingSyncItem[] = [];
    let succeeded = 0;
    try {

    for (const item of pendingSyncs) {
      const res =
        item.collectionName === 'audit_logs'
          ? await writeServerStampedAuditLog(tenantId, item.record as unknown as AuditLog)
          : await upsertFirestoreDoc(tenantId, item.collectionName, {
              ...(item.record as Record<string, unknown>),
              id: item.docId
            });
      if (res.ok) {
        succeeded += 1;
      } else {
        remaining.push({ ...item, lastError: res.error || 'Retry failed' });
      }
    }

    setPendingSyncs(remaining);
    savePendingSyncQueue(tenantId, remaining);
    if (remaining.length === 0) {
      setSyncError(null);
      setSyncStatus('CLOUD_LIVE');
    }
    return succeeded;
    } finally {
      isRetryingRef.current = false;
    }
  };

  useEffect(() => {
    if (isOnline && liveCloud && pendingSyncs.length > 0) {
      void retryPendingSyncs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, liveCloud]);

  // Automatic 1-time Phase 19 -> Phase 20 non-cost catalog/stock projection backfill for existing workspaces
  useEffect(() => {
    if (!liveCloud || !user || typeof window === 'undefined' || !window.localStorage) return;
    const canBackfill =
      isSuperAdmin ||
      user.role === 'distributor_owner' ||
      user.role === 'accountant' ||
      user.role === 'warehouse_manager' ||
      user.role === 'sales_manager';
    if (!canBackfill || (products.length === 0 && batches.length === 0)) return;
    const flagKey = `distflow_v20_proj_backfill_${tenantId}`;
    if (window.localStorage.getItem(flagKey) === '1') return;
    window.localStorage.setItem(flagKey, '1');
    if (products.length > 0) {
      void upsertFirestoreBatch(tenantId, 'product_catalog', products.map(toProductCatalogItem));
    }
    if (batches.length > 0) {
      void upsertFirestoreBatch(tenantId, 'stock_availability', batches.map(toStockAvailabilityItem));
    }
  }, [liveCloud, user, isSuperAdmin, tenantId, products, batches]);

  const loadSampleStarterData = async () => {
    setBranches(DEMO_BRANCHES);
    setPrincipals(DEMO_PRINCIPALS);
    setRetailers(DEMO_RETAILERS);
    setProducts(DEMO_PRODUCTS);
    setBatches(DEMO_BATCHES);
    setSchemes(DEMO_SCHEMES);
    setPurchaseOrders(DEMO_PURCHASE_ORDERS);
    setSalesOrders(DEMO_SALES_ORDERS);
    setPurchaseInvoices(DEMO_PURCHASE_INVOICES);
    setExpenses(DEMO_EXPENSES);
    setTargets(DEMO_TARGETS);
    setClaims(DEMO_PRINCIPAL_CLAIMS);
    setVisits(DEMO_VISITS);
    setDeliveries(DEMO_DELIVERIES);
    if (liveCloud) {
      await Promise.all([
        upsertFirestoreBatch(tenantId, 'branches', DEMO_BRANCHES),
        upsertFirestoreBatch(tenantId, 'principals', DEMO_PRINCIPALS),
        upsertFirestoreBatch(tenantId, 'principal_claims', DEMO_PRINCIPAL_CLAIMS),
        upsertFirestoreBatch(tenantId, 'retailers', DEMO_RETAILERS),
        upsertFirestoreBatch(tenantId, 'products', DEMO_PRODUCTS),
        upsertFirestoreBatch(tenantId, 'product_catalog', DEMO_PRODUCTS.map(toProductCatalogItem)),
        upsertFirestoreBatch(tenantId, 'inventory_batches', DEMO_BATCHES),
        upsertFirestoreBatch(tenantId, 'stock_availability', DEMO_BATCHES.map(toStockAvailabilityItem)),
        upsertFirestoreBatch(tenantId, 'schemes', DEMO_SCHEMES),
        upsertFirestoreBatch(tenantId, 'purchase_orders', DEMO_PURCHASE_ORDERS),
        upsertFirestoreBatch(tenantId, 'sales_orders', DEMO_SALES_ORDERS),
        upsertFirestoreBatch(tenantId, 'purchase_invoices', DEMO_PURCHASE_INVOICES),
        upsertFirestoreBatch(tenantId, 'expenses', DEMO_EXPENSES),
        upsertFirestoreBatch(tenantId, 'targets', DEMO_TARGETS),
        upsertFirestoreBatch(tenantId, 'visits', DEMO_VISITS),
        upsertFirestoreBatch(tenantId, 'deliveries', DEMO_DELIVERIES)
      ]);
    }
  };

  const restoreFromBackupData = async (data: Record<string, unknown[]>) => {
    const writes: Array<Promise<unknown>> = [];
    const applyCol = <T extends { id: string }>(
      key: string,
      firestoreCol: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const arr = data[key];
      if (Array.isArray(arr)) {
        const typed = arr as T[];
        setter(typed);
        if (liveCloud && typed.length > 0) {
          writes.push(upsertFirestoreBatch(tenantId, firestoreCol, typed));
        }
      }
    };

    if (Array.isArray(data.companySettings) && data.companySettings[0]) {
      const cs = data.companySettings[0] as CompanySettings;
      setCompanySettings(cs);
      if (liveCloud) writes.push(upsertFirestoreDoc(tenantId, 'settings', cs));
    }

    applyCol<BranchWarehouse>('branches', 'branches', setBranches);
    applyCol<PrincipalCompany>('principals', 'principals', setPrincipals);
    applyCol<PrincipalClaim>('claims', 'principal_claims', setClaims);
    applyCol<Retailer>('retailers', 'retailers', setRetailers);
    applyCol<ProductSKU>('products', 'products', setProducts);
    if (liveCloud && Array.isArray(data.products) && data.products.length > 0) {
      writes.push(
        upsertFirestoreBatch(
          tenantId,
          'product_catalog',
          (data.products as ProductSKU[]).map(toProductCatalogItem)
        )
      );
    }
    applyCol<InventoryBatch>('batches', 'inventory_batches', setBatches);
    if (liveCloud && Array.isArray(data.batches) && data.batches.length > 0) {
      writes.push(
        upsertFirestoreBatch(
          tenantId,
          'stock_availability',
          (data.batches as InventoryBatch[]).map(toStockAvailabilityItem)
        )
      );
    }
    applyCol<TradeScheme>('schemes', 'schemes', setSchemes);
    applyCol<StockMovement>('stockMovements', 'stock_movements', setStockMovements);
    applyCol<StockAdjustmentRequest>('stockAdjustments', 'stock_adjustments', setStockAdjustments);
    applyCol<PurchaseOrder>('purchaseOrders', 'purchase_orders', setPurchaseOrders);
    applyCol<SalesOrder>('salesOrders', 'sales_orders', setSalesOrders);
    applyCol<GSTInvoice>('invoices', 'invoices', setInvoices);
    applyCol<CreditNote>('creditNotes', 'credit_notes', setCreditNotes);
    if (Array.isArray(data.payments)) {
      const normalizedPayments = (data.payments as PaymentReceipt[]).map((p) => ({
        ...p,
        collectedByUid: p.collectedByUid || user?.uid || 'restored-owner'
      }));
      setPayments(normalizedPayments);
      if (liveCloud && normalizedPayments.length > 0) {
        writes.push(upsertFirestoreBatch(tenantId, 'payments', normalizedPayments));
      }
    }
    applyCol<PurchaseInvoice>('purchaseInvoices', 'purchase_invoices', setPurchaseInvoices);
    applyCol<DebitNote>('debitNotes', 'debit_notes', setDebitNotes);
    applyCol<SupplierPayment>('supplierPayments', 'supplier_payments', setSupplierPayments);
    applyCol<OperatingExpense>('expenses', 'expenses', setExpenses);
    applyCol<JournalEntry>('journalEntries', 'journal_entries', setManualJournals);
    applyCol<BankReconciliationRecord>('bankReconciliations', 'bank_reconciliations', setBankReconciliations);
    applyCol<SalesTarget>('targets', 'targets', setTargets);
    applyCol<FieldVisit>('visits', 'visits', setVisits);
    if (Array.isArray(data.deliveries)) {
      const normalizedDeliveries = (data.deliveries as DeliveryAssignment[]).map((d) => ({
        ...d,
        assignedUid: d.assignedUid || user?.uid || 'restored-delivery'
      }));
      setDeliveries(normalizedDeliveries);
      if (liveCloud && normalizedDeliveries.length > 0) {
        writes.push(upsertFirestoreBatch(tenantId, 'deliveries', normalizedDeliveries));
      }
    }
    // Preserve immutable cloud audit trail (update local view in Demo Mode only; live restore logs a fresh server-stamped TENANT_BACKUP_RESTORED event)
    if (!liveCloud && Array.isArray(data.auditLogs)) {
      setAuditLogs(data.auditLogs as AuditLog[]);
    }
    if (Array.isArray(data.exceptions)) {
      applyCol<ExceptionRecord>('exceptions', 'exceptions', setExceptions);
    }

    if (writes.length > 0) {
      await Promise.all(writes);
    }
  };

  const saveExceptionPolicies = async (nextPolicies: ExceptionPolicyMap, updatedBy: string): Promise<{ ok: boolean; error?: string }> => {
    const nextSettings: ExceptionPolicySettings = {
      id: 'exceptions',
      policies: normalizeExceptionPolicies(nextPolicies),
      updatedAt: new Date().toISOString(),
      updatedBy
    };
    setExceptionPolicySettings(nextSettings);
    if (!liveCloud) {
      saveLocalState(`${tenantId}_exception_policies`, nextSettings);
      return { ok: true };
    }
    return saveExceptionPoliciesInFirestore(tenantId, nextSettings);
  };

  const saveExceptionRecord = async (record: ExceptionRecord): Promise<{ ok: boolean; error?: string }> => {
    setExceptions((prev) => {
      const exists = prev.some((e) => e.id === record.id);
      return exists ? prev.map((e) => (e.id === record.id ? record : e)) : [record, ...prev];
    });
    if (!liveCloud) return { ok: true };
    const res = await upsertExceptionRecordInFirestore(tenantId, record);
    if (!res.ok) {
      setSyncError(`Exception record sync error: ${res.error || 'Permission denied'}`);
    }
    return res;
  };

  const resetPracticeSampleData = () => {
    if (urlDemoMode) {
      void import('../lib/demoRecordingEngine').then(({ buildDeterministicDemoDataset }) => {
        const det = buildDeterministicDemoDataset();
        setBranches(det.branches);
        setPrincipals(det.principals);
        setRetailers(det.retailers);
        setProducts(det.products);
        setBatches(det.batches);
        setSchemes(det.schemes);
        setStockMovements([]);
        setPurchaseOrders(det.purchaseOrders);
        setSalesOrders(det.salesOrders);
        setEstimates(det.estimates);
        setInvoices(det.invoices);
        setCreditNotes([]);
        setPayments(det.payments);
        setPurchaseInvoices(det.purchaseInvoices);
        setExpenses(det.expenses);
        setExceptions(det.exceptions);
        setDayCloses(det.dayCloses);
        setDeliveries(det.deliveries);
        setStockAdjustments(det.stockAdjustments);
        setBeats(det.beats);
        setAttendance(det.attendance);
        setVisits(det.visits);
        setTargets(det.targets);
        setClaims(det.claims);
        setCustomReports(det.customReports);
        setCompanySettings(det.companySettings);
      });
      return;
    }
    const starter = buildPracticeStarterBundle();
    setBranches(starter.branches);
    setPrincipals(starter.principals);
    setRetailers(starter.retailers);
    setProducts(starter.products);
    setBatches(starter.batches);
    setSchemes(starter.schemes);
    setPurchaseOrders(starter.purchaseOrders);
    setSalesOrders(starter.salesOrders);
    setEstimates([]);
    setInvoices(starter.invoices);
    setCreditNotes([]);
    setPayments([]);
    setPurchaseInvoices(starter.purchaseInvoices);
    setDebitNotes([]);
    setSupplierPayments([]);
    setStockMovements([]);
    setStockAdjustments([]);
    setExceptions([]);
    setDayCloses([]);
    setCompanySettings(starter.companySettings);
  };

  return {
    branches, setBranches,
    principals, setPrincipals,
    retailers, setRetailers,
    products, setProducts,
    batches, setBatches,
    schemes, setSchemes,
    stockMovements, setStockMovements,
    stockAdjustments, setStockAdjustments,
    purchaseOrders, setPurchaseOrders,
    salesOrders, setSalesOrders,
    estimates, setEstimates,
    invoices, setInvoices,
    creditNotes, setCreditNotes,
    payments, setPayments,
    purchaseInvoices, setPurchaseInvoices,
    debitNotes, setDebitNotes,
    supplierPayments, setSupplierPayments,
    expenses, setExpenses,
    manualJournals, setManualJournals,
    bankReconciliations, setBankReconciliations,
    dayCloses, setDayCloses,
    beats, setBeats,
    customReports, setCustomReports,
    attendance, setAttendance,
    targets, setTargets,
    visits, setVisits,
    deliveries, setDeliveries,
    claims, setClaims,
    principalAuthRequests, setPrincipalAuthRequests,
    auditLogs, setAuditLogs,
    exceptions, setExceptions,
    exceptionPolicies: exceptionPolicySettings.policies ?? DEFAULT_EXCEPTION_POLICIES,
    exceptionPolicySettings,
    saveExceptionPolicies,
    saveExceptionRecord,
    organisations, setOrganisations,
    currentTenantOrg, setCurrentTenantOrg,
    licenseKeys, setLicenseKeys,
    saasBillingInvoices, setSaasBillingInvoices,
    vendorLeads, setVendorLeads,
    vendorTickets, setVendorTickets,
    vendorTeam, setVendorTeam,
    vendorChangeLogs, setVendorChangeLogs,
    mySupportTickets, setMySupportTickets,
    platformConfig, setPlatformConfig,
    teamMembers, setTeamMembers,
    invites, setInvites,
    companySettings, setCompanySettings,
    isOnline,
    syncStatus,
    syncError,
    setSyncError,
    pendingSyncs,
    recordLimit,
    loadMoreRecords: () => setRecordLimit((prev) => prev + 250),
    historyWindowDays,
    hasOlderHistory: historyWindowDays !== null,
    loadOlderHistory: () => {
      setHistoryWindowDays((prev) => getNextHistoryWindow(prev));
      setRecordLimit((prev) => Math.min(2000, prev + 250));
    },
    dailyReads,
    retryPendingSyncs,
    loadSampleStarterData,
    resetPracticeSampleData,
    restoreFromBackupData,
    liveCloud,
    commitAtomic,
    syncAudit,
    syncDoc,
    syncMany
  };
}
