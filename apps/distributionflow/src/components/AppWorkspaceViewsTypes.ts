import {
  AppLanguage,
  AuditLog,
  SaasFeatureFlag,
  BankReconciliationRecord,
  BeatPlan,
  BranchWarehouse,
  CompanySettings,
  ChequeStatus,
  CreditNote,
  DayCloseRecord,
  DebitNote,
  DeliveryAssignment,
  DoorstepAdjustmentReasonCode,
  DistributorSnapshot,
  EstimateChallan,
  ExceptionPolicyMap,
  ExceptionRecord,
  FieldVisit,
  FosAttendanceRecord,
  GrnLineInput,
  GSTInvoice,
  InventoryBatch,
  JournalEntry,
  LicenseKey,
  OfflineOrderItem,
  OperatingExpense,
  PaymentMode,
  PaymentReceipt,
  PaymentReceiptType,
  PlatformCommercialConfig,
  RecordExceptionFlag,
  PrincipalAuthRequest,
  PrincipalClaim,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  Retailer,
  SaasBillingInvoice,
  SalesOrder,
  SalesTarget,
  StockAdjustmentRequest,
  StockMovement,
  SupplierPayment,
  SupportTicketCategory,
  SupportTicketPriority,
  TenantInvite,
  TenantOrganisation,
  TradeScheme,
  UserProfile,
  VendorChangeLog,
  VendorLead,
  VendorMember,
  VendorRole,
  VendorSupportTicket,
  SuiteProductId
} from '../types/domain';
import { AppTabId } from '../lib/helpIndex';

import type { CustomReportDefinition } from '../lib/reports/customReportTypes';
import { AgeingBuckets } from '../lib/orderToCashEngine';
import { Gstr3bSummary } from '../lib/payablesAndGstr3bEngine';
import { ReorderSuggestion } from '../lib/fefoEngine';
import { LiveTenantUsage, TenantAccessDecision } from '../lib/ownerConsoleEngine';
import type { CrudModalType } from './MasterCrudModals';
import type { BulkImportKind } from './BulkImportModal';
import type { DoorstepLineEdit } from '../lib/challanDoorstepEngine';
import type { UndoDeletionEntry } from '../lib/undoDeletionEngine';
import type { DiagnosticsSnapshotInput } from '../lib/appVersion';
import type { DataHealthFixAction } from '../lib/dataHealthEngine';

export interface WorkspaceViewsProps {
  activeTab: AppTabId;
  setActiveTab: (tab: AppTabId) => void;
  user: UserProfile;
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  newBillSignal?: number;
  demoMode: boolean;
  practiceMode: boolean;
  onStartPracticeMode?: () => void;
  onWipePracticeMode?: () => void;
  liveCloud: boolean;
  isOnline: boolean;
  hiddenTestOfflineUnlocked: boolean;
  testOfflineOverride: boolean;
  onToggleTestOffline: (val: boolean) => void;
  offlineQueue: OfflineOrderItem[];
  onCaptureOfflineOrder: (item: OfflineOrderItem) => void;
  onSyncOfflineOrders: (includeConflicts?: boolean) => void;
  onAdjustConflictQty: (itemId: string, newQty: number, unitPrice: number) => void;
  onDismissConflictOrder: (itemId: string) => void;
  onOpenSetupWizard?: () => void;
  isSuperAdmin: boolean;
  vendorRole: VendorRole | null;
  activeCompanyTitle: string;
  companySettings: CompanySettings;
  sellerBranch: BranchWarehouse;
  branches: BranchWarehouse[];
  principals: PrincipalCompany[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  stockMovements: StockMovement[];
  stockAdjustments: StockAdjustmentRequest[];
  purchaseOrders: PurchaseOrder[];
  salesOrders: SalesOrder[];
  estimates: EstimateChallan[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  purchaseInvoices: PurchaseInvoice[];
  debitNotes: DebitNote[];
  supplierPayments: SupplierPayment[];
  expenses: OperatingExpense[];
  manualJournals: JournalEntry[];
  bankReconciliations: BankReconciliationRecord[];
  dayCloses: DayCloseRecord[];
  beats: BeatPlan[];
  customReports: CustomReportDefinition[];
  onSaveCustomReport: (report: CustomReportDefinition) => void;
  onDeleteCustomReport: (report: CustomReportDefinition) => void;
  openCustomReportId?: string | null;
  onOpenCustomReport?: (reportId: string) => void;
  hasOlderHistory?: boolean;
  attendance: FosAttendanceRecord[];
  onSaveBeat: (beat: BeatPlan) => void;
  onDeleteBeat: (beat: BeatPlan) => void;
  onSaveAttendance: (record: FosAttendanceRecord) => void;
  onLogVisitAndUpdateRetailer: (visit: FieldVisit) => void;
  targets: SalesTarget[];
  visits: FieldVisit[];
  setVisits: React.Dispatch<React.SetStateAction<FieldVisit[]>>;
  deliveries: DeliveryAssignment[];
  setDeliveries: React.Dispatch<React.SetStateAction<DeliveryAssignment[]>>;
  claims: PrincipalClaim[];
  setClaims: React.Dispatch<React.SetStateAction<PrincipalClaim[]>>;
  principalAuthRequests: PrincipalAuthRequest[];
  livePrincipalSnapshots: DistributorSnapshot[];
  auditLogs: AuditLog[];
  exceptions: ExceptionRecord[];
  exceptionPolicies: ExceptionPolicyMap;
  onSaveExceptionPolicies: (next: ExceptionPolicyMap) => Promise<void>;
  onRecordException: (record: ExceptionRecord) => void;
  onApproveException: (record: ExceptionRecord) => void;
  onRejectException: (record: ExceptionRecord) => void;
  onToggleExceptionResolved: (record: ExceptionRecord) => void;
  onCreateDirectPurchaseBill: (bill: PurchaseInvoice) => void;
  onSaveQuickPurchaseBill: (payload: {
    purchaseInvoice: PurchaseInvoice;
    newBatches: InventoryBatch[];
    stockMovements: StockMovement[];
    inlineSupplier?: PrincipalCompany;
    inlineProducts?: ProductSKU[];
  }) => void;
  onQuickCreateRetailer: (retailer: Retailer) => void;
  onQuickCreateProduct: (product: ProductSKU) => void;
  onUpdateBatchRack: (batchId: string, rackLocation: string) => void;
  onCompleteQuickSale: (params: {
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    walkInRetailer?: Retailer;
  }) => Promise<GSTInvoice | null>;
  onSaveEstimate: (estimate: EstimateChallan, walkInRetailer?: Retailer) => void;
  onConvertEstimateToInvoice: (
    estimate: EstimateChallan,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>
  ) => Promise<GSTInvoice | null>;
  onSameDayEditInvoice: (
    invoice: GSTInvoice,
    payload: {
      editedItems: Array<{ sku: ProductSKU; qty: number; customRate: number; discountPercent: number }>;
      manualRoundOff: number | null;
      reason: string;
    }
  ) => boolean;
  onRecordEnhancedPayment: (payload: {
    retailerId: string;
    amount: number;
    settlementDiscount: number;
    receiptType: PaymentReceiptType;
    mode: PaymentMode;
    referenceNo: string;
    date: string;
    chequeDate?: string;
    chequeBankName?: string;
    chequeStatus?: ChequeStatus;
    notes?: string;
    exceptionOverride?: RecordExceptionFlag;
  }) => Promise<void>;
  onMarkChequeDeposited: (receipt: PaymentReceipt) => void;
  onMarkChequeCleared: (receipt: PaymentReceipt) => void;
  onMarkChequeBounced: (receipt: PaymentReceipt, reason: string, charges: number) => void;
  onApplyAdvanceToInvoices: (receipt: PaymentReceipt) => void;
  onLockDayClose: (record: DayCloseRecord) => void;
  onSavePartyPrice: (updatedRetailer: Retailer) => void;
  onConvertSalesOrderQuick: (order: SalesOrder) => Promise<GSTInvoice | null>;
  onDoorstepAdjustChallan: (
    challan: EstimateChallan,
    payload: { edits: DoorstepLineEdit[]; reasonCode: DoorstepAdjustmentReasonCode; notes: string }
  ) => void;
  onDownloadJsonBackup: () => void;
  onDownloadCsvBackup: () => void;
  onDeleteRetailer: (r: Retailer) => void;
  onDeleteProduct: (p: ProductSKU) => void;
  onDeleteBranch: (b: BranchWarehouse) => void;
  onDeletePrincipal: (pr: PrincipalCompany) => void;
  recentDeletions: UndoDeletionEntry[];
  onUndoDeletion: (undoId: string) => void;
  organisations: TenantOrganisation[];
  currentTenantOrg: TenantOrganisation | null;
  licenseKeys: LicenseKey[];
  saasBillingInvoices: SaasBillingInvoice[];
  vendorLeads: VendorLead[];
  vendorTickets: VendorSupportTicket[];
  vendorTeam: VendorMember[];
  vendorChangeLogs: VendorChangeLog[];
  onRecordVendorChangeLog: (log: VendorChangeLog) => Promise<void>;
  mySupportTickets: VendorSupportTicket[];
  platformConfig: PlatformCommercialConfig;
  teamMembers: UserProfile[];
  invites: TenantInvite[];
  nearExpiry: InventoryBatch[];
  reorderList: ReorderSuggestion[];
  ageing: AgeingBuckets;
  gstr3b: Gstr3bSummary;
  totalBilled: number;
  totalCollected: number;
  liveTenantUsage: LiveTenantUsage;
  tenantAccess: TenantAccessDecision;
  allowedTabsSet: Set<AppTabId>;
  diagnosticsInput?: DiagnosticsSnapshotInput;
  onOpenWhatsNew?: () => void;
  onAskVendorToEnable?: (feature: SaasFeatureFlag, moduleTitle: string) => Promise<void> | void;
  activeProduct?: SuiteProductId;
  onSelectProduct?: (productId: SuiteProductId) => void;
  onPostRetailStockMovements?: (movements: StockMovement[]) => void;
  activeHelpId: string | null;
  recordLimit: number;
  historyWindowDays: number | null;
  onLoadMoreRecords: () => void;
  onLoadOlderHistory: () => void;
  onApplyDataHealthFix?: (action: DataHealthFixAction) => Promise<void> | void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  payRetailerId: string;
  setPayRetailerId: (id: string) => void;
  payAmount: number;
  setPayAmount: (amt: number) => void;
  payMode: PaymentMode;
  setPayMode: (mode: PaymentMode) => void;
  payRef: string;
  setPayRef: (ref: string) => void;
  onSwitchDemoVendorRole: (role: VendorRole) => void;
  onLaunchCustomerDemo: () => void;
  onOwnerUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onOwnerCreateLicenseKey: (key: LicenseKey) => Promise<void>;
  onOwnerRevokeLicenseKey: (keyCode: string) => Promise<void>;
  onOwnerRecordSaasBilling: (inv: SaasBillingInvoice) => Promise<void>;
  onOwnerSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onSaveVendorLead: (lead: VendorLead) => Promise<void>;
  onSaveVendorTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onSaveVendorMember: (member: VendorMember) => Promise<void>;
  onCustomerRaiseSupportTicket: (input: {
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    subject: string;
    reporterPhone?: string;
  }) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onSaveSalesOrder: (order: SalesOrder) => void;
  onConvertOrderToInvoice: (
    order: SalesOrder,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    updatedBatches: InventoryBatch[],
    retailerId: string
  ) => Promise<GSTInvoice | null>;
  onCreateDebitNote: (dn: DebitNote, updatedBill: PurchaseInvoice) => void;
  onRecordSupplierPayment: (payment: SupplierPayment, updatedBills: PurchaseInvoice[]) => void;
  onSaveScheme: (sch: TradeScheme) => void;
  onExecuteTransfer: (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[]
  ) => void;
  onCreateInvoice: (
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    previewBatches: InventoryBatch[],
    retailerId: string
  ) => Promise<GSTInvoice | null>;
  onCreateCreditNote: (note: CreditNote, originalInvoice: GSTInvoice) => Promise<boolean>;
  onCancelInvoice: (inv: GSTInvoice, reason: string) => void;
  onQuickCollect: (retailerId: string, balanceDue: number) => void;
  onCreateInvite: (invite: TenantInvite) => Promise<void>;
  onRevokeInvite: (code: string) => Promise<void>;
  onUpdateTeamMember: (member: UserProfile) => Promise<void>;
  onRedeemLicenseKey: (keyCode: string) => Promise<{ ok: boolean; message: string }>;
  onSaveCompanySettings: (next: CompanySettings) => void;
  onSubmitPrincipalAuthRequest: (principalId: string) => void;
  onReviewPrincipalAuthRequest: (req: PrincipalAuthRequest, decision: 'APPROVED' | 'REJECTED') => void;
  onSyncClaim: (c: PrincipalClaim) => void;
  onRestoreBackup: (data: Record<string, unknown[]>) => Promise<void>;
  onSaveTarget: (target: SalesTarget) => void;
  onSyncVisit: (v: FieldVisit) => void;
  onSyncDelivery: (d: DeliveryAssignment) => void;
  onDeliveryCashCollected: (delivery: DeliveryAssignment, amount: number) => void;
  onOpenCrudModal: (type: CrudModalType) => void;
  onConfirmGrn: (po: PurchaseOrder, supplierInvoiceNo: string, lines: GrnLineInput[]) => Promise<boolean>;
  onAddManualJournal: (entry: JournalEntry) => void;
  onToggleBankCleared: (record: BankReconciliationRecord) => void;
  onRecordExpense: (expense: OperatingExpense) => void;
  onSubmitStockAdjustmentRequest: (req: StockAdjustmentRequest) => void;
  onReviewStockAdjustmentRequest: (
    req: StockAdjustmentRequest,
    decision: 'APPROVED' | 'REJECTED',
    updatedBatches?: InventoryBatch[],
    changedBatches?: InventoryBatch[],
    movements?: StockMovement[]
  ) => void;
  onApplyAuditAdjustments: (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[],
    netVarianceValueINR: number
  ) => void;
  onRecordPayment: () => Promise<void>;
  onReconcilePendingReceipt: (pending: PaymentReceipt) => Promise<void>;
  onReversePayment: (receipt: PaymentReceipt, reason: string) => void;
  onOpenScanner: () => void;
  onOpenBulkImport: (kind: BulkImportKind) => void;
  onStockAdjustment: (batchId: string, delta: number, reason: string) => void;
  onAddBranch: () => void;
  onEditBranch: (b: BranchWarehouse) => void;
  onAddRetailer: () => void;
  onEditRetailer: (r: Retailer) => void;
  onAddPrincipal: () => void;
  onEditPrincipal: (pr: PrincipalCompany) => void;
  onAddProduct: () => void;
  onEditProduct: (p: ProductSKU) => void;
  onAudit: (action: string, entityType: string, entityId: string, summary: string) => void;
  onNotify: (msg: string) => void;
}

