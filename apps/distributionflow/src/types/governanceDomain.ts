import type {
  CustomerType,
  GSTLineItem,
  PaymentMode,
  ProductSKU,
  SaasBillingProductLine,
  SaasFeatureFlag,
  StockAuditVariance,
  SubscriptionPlan,
  SubscriptionPlanId,
  SuiteProductId,
  TenantEntitlementQuotas,
  TenantEntitlements,
  UserRole
} from './erpDomain';

// ===== PHASE 13: SOFTWARE OWNER CONSOLE — COMMERCIAL ACCESS, LICENSING & USAGE =====

export interface LicenseKey {
  id: string; // Uppercase key code e.g. DF-GROWTH-8K4P-2X9M
  keyCode: string;
  planId: Exclude<SubscriptionPlanId, 'TRIAL'>;
  durationDays: number;
  priceINR: number;
  issuedToNote?: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
  redeemedByTenantId?: string;
  redeemedByEmail?: string;
  redeemedAt?: string;
  customerType?: CustomerType;
  entitlements?: TenantEntitlements;
}

export interface SaasBillingInvoice {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  companyName: string;
  customerGstin?: string;
  customerStateCode?: string;
  planId: SubscriptionPlanId;
  billingCycleDays: number;
  baseAmountINR: number;
  gstAmountINR: number; // 18% GST on SaaS services (SAC 998314)
  totalAmountINR: number;
  paymentMode: PaymentMode;
  referenceNo: string;
  paidDate: string;
  status: 'PAID' | 'PENDING';
  productLines?: SaasBillingProductLine[];
}

export interface PlatformCommercialConfig {
  id: string; // 'global'
  platformBrandName: string;
  ownerSupportPhone: string;
  ownerSupportEmail: string;
  ownerUpiId: string;
  defaultTrialDays: number;
  allowPublicSignups: boolean;
  maintenanceMode: boolean;
  globalAnnouncement: string;
  vendorLegalName?: string;
  vendorGstin?: string;
  vendorStateCode?: string;
  vendorAddress?: string;
  vendorBankDetails?: string;
  customPlans?: Partial<Record<SubscriptionPlanId, SubscriptionPlan>>;
  latestAppVersion?: string;
  /** Phase 94: Vendor Console master switch controlling whether customers see the "Update Available" refresh banner. */
  customerUpdatePromptEnabled?: boolean;
  customerUpdateNoticeEn?: string;
  customerUpdateNoticeHinglish?: string;
  whatsNew?: {
    version: string;
    enabled: boolean;
    titleEn: string;
    titleHinglish: string;
    highlightsEn: string[];
    highlightsHinglish: string[];
  };
  planCatalog?: CustomPlanRecord[];
  addonPacks?: AddonPackDefinition[];
  moduleRolloutLists?: Partial<Record<SaasFeatureFlag, string[]>>;
  targetedAnnouncements?: VendorTargetedAnnouncement[];
  scheduledMaintenance?: ScheduledMaintenanceNotice | null;
  pendingSecondAdminApprovals?: VendorSecondAdminApproval[];
}

export interface VendorPrivateConfig {
  id: string; // 'global'
  ownerSupportPhone: string;
  ownerSupportEmail: string;
  ownerUpiId: string;
  vendorLegalName?: string;
  vendorGstin?: string;
  vendorStateCode?: string;
  vendorAddress?: string;
  vendorBankDetails?: string;
  privatePlanCatalog?: CustomPlanRecord[];
  moduleRolloutLists?: Partial<Record<SaasFeatureFlag, string[]>>;
}

export type PlanVisibility = 'PUBLIC' | 'PRIVATE';
export type PlanLifecycleStatus = 'ACTIVE' | 'HIDDEN' | 'RETIRED';
export type ReleaseChannel = 'STABLE' | 'EARLY_ACCESS' | 'BETA';

export interface CustomPlanRecord {
  planId: string;
  basePlanId?: SubscriptionPlanId;
  name: string;
  monthlyPriceINR: number;
  yearlyPriceINR: number;
  durationDiscounts: {
    d90: number;
    d180: number;
    d365: number;
  };
  maxUsers: number;
  maxConcurrentScreens: number;
  maxWarehouses: number;
  maxMonthlyInvoices: number;
  maxSavedReports: number;
  maxScheduledReports: number;
  maxReportExportsPerMonth: number;
  maxFieldStaffUsers: number;
  extraUserPriceINR?: number;
  extraScreenPriceINR?: number;
  includedProducts?: SuiteProductId[];
  suiteQuotas?: Partial<TenantEntitlementQuotas>;
  features: SaasFeatureFlag[];
  visibility: PlanVisibility;
  status: PlanLifecycleStatus;
  planVersion: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface AddonPackDefinition {
  id: string;
  name: string;
  description: string;
  category: 'REPORTS' | 'USERS' | 'WAREHOUSES' | 'MODULES' | 'OUTLETS' | 'TILLS' | 'SCANS';
  priceMonthlyINR: number;
  priceYearlyINR: number;
  active: boolean;
  grantedFeatures?: SaasFeatureFlag[];
  quotaBoost?: {
    users?: number;
    warehouses?: number;
    savedReports?: number;
    scheduledReports?: number;
    reportExportsPerMonth?: number;
    fieldStaffUsers?: number;
    outlets?: number;
    tills?: number;
    retailUsers?: number;
    deliveryBoys?: number;
    scannedPurchaseBillsPerMonth?: number;
  };
}

export type VendorChangeTargetType =
  | 'PLAN'
  | 'ADDON'
  | 'TENANT_MODULE'
  | 'TENANT_QUOTA'
  | 'RELEASE_CHANNEL'
  | 'ROLLOUT_LIST'
  | 'BULK_APPLY'
  | 'MODULE_REQUEST'
  | 'SUPPORT_PREVIEW'
  | 'TRIAL_GRANT'
  | 'UPSELL_TRIAL'
  | 'CUSTOMER_TYPE'
  | 'BILLING_INVOICE'
  | 'FAIR_USE'
  | 'SECOND_ADMIN_APPROVAL'
  | 'ANNOUNCEMENT'
  | 'MAINTENANCE'
  | 'TENANT_STATUS';

export interface VendorChangeLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: VendorRole;
  timestamp: string;
  targetType: VendorChangeTargetType;
  targetId: string;
  targetName: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  expiryDate?: string;
}

// ===== PHASE 14: DOUBLE-ENTRY ACCOUNTING, APPROVAL WORKFLOWS & PRINCIPAL AUTH =====

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';

export type AccountCode =
  | '1000' // Cash in Hand
  | '1010' // Bank & UPI Accounts
  | '1100' // Accounts Receivable (Retailers)
  | '1200' // Merchandise Inventory
  | '1300' // Input GST Receivable (ITC)
  | '2000' // Accounts Payable (Principals)
  | '2100' // Output GST Payable
  | '3000' // Owner Capital & Opening Equity
  | '4000' // Sales Revenue (Taxable)
  | '4100' // Sales Returns & Credit Notes
  | '5000' // Cost of Goods Sold (COGS)
  | '5100'; // Operating Expenses

export interface JournalLine {
  accountCode: AccountCode;
  accountName: string;
  accountType: AccountType;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  voucherNumber: string;
  date: string;
  sourceType:
    | 'OPENING_STOCK'
    | 'GST_INVOICE'
    | 'CREDIT_NOTE'
    | 'RETAILER_PAYMENT'
    | 'PURCHASE_BILL'
    | 'DEBIT_NOTE'
    | 'SUPPLIER_PAYMENT'
    | 'OPERATING_EXPENSE'
    | 'MANUAL_JOURNAL'
    | 'REVERSAL_JOURNAL';
  sourceId: string;
  reversedEntryId?: string;
  narration: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  createdBy?: string;
  exceptionOverride?: RecordExceptionFlag;
}

export interface BankReconciliationRecord {
  id: string;
  voucherNumber: string;
  date: string;
  cleared: boolean;
  bankStatementDate?: string;
  bankRemarks?: string;
  reconciledBy?: string;
  updatedAt: string;
}

export interface StockAdjustmentRequest {
  id: string;
  warehouseId: string;
  requestedByUid: string;
  requestedByName: string;
  requestedAt: string;
  note: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  variances: StockAuditVariance[];
  netVarianceUnits: number;
  netVarianceValueINR: number;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface PrincipalAuthRequest {
  id: string; // tenantId
  tenantId: string;
  principalId: string;
  distributorName: string;
  gstin: string;
  requestedByUid: string;
  requestedByName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  approvalHistory: Array<{
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    actorName: string;
    note?: string;
    timestamp: string;
  }>;
}

// ===== PHASE 15: CROSS-DEVICE ACTIVE SESSIONS & GRN BATCH CAPTURE =====

export interface ActiveScreenSession {
  id: string;
  uid: string;
  displayName: string;
  deviceLabel: string;
  lastSeenMs: number;
}

export interface GrnLineInput {
  skuId: string;
  batchNumber: string;
  mfgDate: string;    // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  qtyReceived: number;
  purchasePrice: number;
}

// ===== PHASE 17: MULTI-ROLE PARENT COMPANY VENDOR CONSOLE =====

export type VendorRole =
  | 'vendor_super_admin'
  | 'vendor_commercial'
  | 'vendor_sales'
  | 'vendor_finance'
  | 'vendor_support';

export interface VendorMember {
  id: string;
  uid?: string;
  displayName: string;
  email: string;
  phone?: string;
  vendorRole: VendorRole;
  department: string;
  active: boolean;
  createdAt: string;
}

export type VendorLeadStage =
  | 'NEW'
  | 'DEMO_SCHEDULED'
  | 'TRIAL_ACTIVE'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export interface VendorLead {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  city: string;
  stateCode: string;
  expectedPlan: Exclude<SubscriptionPlanId, 'TRIAL'>;
  expectedUsers: number;
  expectedScreens: number;
  stage: VendorLeadStage;
  assignedTo: string;
  estimatedAnnualValueINR: number;
  nextFollowUpDate: string;
  notes?: string;
  createdAt: string;
}

export type SupportTicketCategory =
  | 'ONBOARDING'
  | 'GST_FILING'
  | 'BILLING_SYNC'
  | 'LICENSE_QUOTA'
  | 'BUG_REPORT';

export type SupportTicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface VendorSupportTicket {
  id: string;
  ticketNumber: string;
  tenantId: string;
  companyName: string;
  reporterName: string;
  reporterPhone?: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  subject: string;
  resolutionNote?: string;
  assignedTo: string;
  requestType?: 'SUPPORT' | 'MODULE_ENABLE_REQUEST';
  requestedFeature?: SaasFeatureFlag;
  requestedModuleTitle?: string;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'DECLINED';
  approvedExpiryDate?: string;
  vendorReplyMessage?: string;
  createdAt: string;
  updatedAt: string;
}

// ===== PHASE 20: NON-COST PRODUCT CATALOG & STOCK AVAILABILITY PROJECTIONS =====

export interface ProductCatalogItem {
  id: string;
  skuCode: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  principalId: string;
  hsnCode: string;
  gstRate: number;
  cessRate: number;
  uom: ProductSKU['uom'];
  mrp: number;
  sellingPrice: number;
  reorderLevel: number;
  active: boolean;
  rackLocation?: string;
  purchaseUom?: 'PCS' | 'BOX' | 'CASE' | 'KG' | 'LTR';
  conversionFactor?: number;
}

export interface StockAvailabilityItem {
  id: string;
  skuId: string;
  warehouseId: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  qtyAvailable: number;
  mrp: number;
  sellingPrice: number;
  exceptionOverride?: RecordExceptionFlag;
  rackLocation?: string;
}

// ===== PHASE 22: UNIVERSAL "PROCEED WITH EXCEPTION" GOVERNANCE =====

export type ExceptionType =
  | 'NEGATIVE_STOCK'
  | 'CREDIT_LIMIT_EXCEEDED'
  | 'BELOW_COST_RATE'
  | 'MISSING_GSTIN'
  | 'NO_PO'
  | 'BACKDATED_ENTRY'
  | 'EXPIRED_BATCH'
  | 'DUPLICATE_BILL_NUMBER'
  | 'CLOSED_DAY_LATE_BILL';

export type ExceptionPolicyMode = 'ALLOWED' | 'NEEDS_APPROVAL' | 'BLOCKED';

export type ExceptionPolicyMap = Record<ExceptionType, ExceptionPolicyMode>;

export interface ExceptionPolicySettings {
  id: 'exceptions';
  policies: ExceptionPolicyMap;
  updatedAt: string;
  updatedBy?: string;
}

export type ExceptionStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED';

export interface RecordExceptionFlag {
  exceptionId: string;
  type: ExceptionType;
  reason: string;
  status: ExceptionStatus;
  requestedBy: string;
  requestedByUid: string;
  approvedBy?: string;
  approvedByUid?: string;
  createdAt: string;
}

export type ExceptionEntityType =
  | 'invoice'
  | 'purchase_invoice'
  | 'purchase_order'
  | 'sales_order'
  | 'payment'
  | 'inventory_batch'
  | 'expense'
  | 'journal_entry';

export interface ExceptionRecord {
  id: string;
  type: ExceptionType;
  title: string;
  problemSummary: string;
  reason: string;
  entityType: ExceptionEntityType;
  entityId: string;
  entityReference?: string;
  amountINR?: number;
  status: ExceptionStatus;
  resolved: boolean;
  requestedBy: string;
  requestedByUid: string;
  requestedByRole: UserRole;
  approvedBy?: string;
  approvedByUid?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  date: string;
}

export type PhysicalCountReason =
  | 'DAMAGE'
  | 'THEFT'
  | 'COUNTING_ERROR'
  | 'UNRECORDED_PURCHASE'
  | 'UNRECORDED_SALE';

// ===== PHASE 24: QUICK SALE, BILL OF SUPPLY, ESTIMATE/CHALLAN, SAME-DAY EDIT & ENHANCED PAYMENTS =====

export type QuickSaleDocumentType = 'TAX_INVOICE' | 'BILL_OF_SUPPLY' | 'ESTIMATE_CHALLAN';

export interface InvoiceEditHistoryEntry {
  editedAt: string;
  editedBy: string;
  reason: string;
  previousGrandTotal: number;
  newGrandTotal: number;
  previousLineCount: number;
  newLineCount: number;
  previousLines: GSTLineItem[];
}

export interface EstimateChallan {
  id: string;
  estimateNumber: string;
  documentLabel: 'ESTIMATE' | 'DELIVERY_CHALLAN';
  retailerId: string;
  retailerName: string;
  retailerPhone?: string;
  retailerGstin?: string;
  sellerStateCode: string;
  buyerStateCode: string;
  warehouseId: string;
  date: string;
  lines: GSTLineItem[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  roundOff: number;
  grandTotal: number;
  notes?: string;
  status: 'OPEN' | 'CONVERTED' | 'CANCELLED';
  convertedInvoiceNumber?: string;
  convertedAt?: string;
  createdBy: string;
  createdAt: string;
  exceptionOverride?: RecordExceptionFlag;
  convertedInvoiceId?: string;
  doorstepAdjustedAt?: string;
  doorstepAdjustedBy?: string;
  doorstepAdjustmentReason?: string;
  linkedCreditNoteNumber?: string;
}

export type PaymentReceiptType = 'INVOICE_SETTLEMENT' | 'ADVANCE' | 'ON_ACCOUNT';

export type ChequeStatus = 'POST_DATED' | 'DEPOSITED' | 'CLEARED' | 'BOUNCED';

// ===== PHASE 28: COMPOSITION SCHEME, DAY CLOSE, OWNER-ACCOUNTANT & DOORSTEP CHALLAN =====

export type TaxSchemeMode = 'REGULAR_GST' | 'COMPOSITION' | 'UNREGISTERED';

export type DoorstepAdjustmentReasonCode =
  | 'SHORT_DELIVERY'
  | 'DAMAGED_AT_DOOR'
  | 'RATE_DIFFERENCE';

export interface DayCloseRecord {
  id: string; // e.g. dayclose-2026-12-17
  date: string; // YYYY-MM-DD
  systemCashINR: number;
  cashInHandINR: number;
  cashVarianceINR: number; // cashInHandINR - systemCashINR
  upiTotalINR: number;
  bankChequeTotalINR: number;
  creditGivenINR: number;
  totalSalesINR: number;
  invoiceCount: number;
  pendingExceptionsCount: number;
  locked: boolean;
  lockedAt: string;
  lockedBy: string;
  lockedByUid: string;
  ownerNote: string;
}



// ===== PHASE 64: REDESIGNED VENDOR CONSOLE (CUSTOMER 360, HEALTH, FAIR-USE, DUAL-ADMIN & SUPPORT TOOLS) =====

export interface TenantFairUseConfig {
  dailyReadLimit: number;
  dailyWriteLimit: number;
  softWarningEnabled: boolean;
  softWarningMessageEn?: string;
  softWarningMessageHinglish?: string;
  updatedAt?: string;
}

export interface TenantFairUseUsage {
  dateIso: string; // YYYY-MM-DD IST
  readsToday: number;
  writesToday: number;
}

export interface TenantSupportNote {
  id: string;
  text: string;
  authorName: string;
  authorRole?: VendorRole;
  createdAt: string; // IST
}

export type RiskyApprovalActionType = 'PRICE_CHANGE' | 'PLAN_DELETE' | 'KILL_SWITCH';

export interface VendorSecondAdminApproval {
  id: string;
  actionType: RiskyApprovalActionType;
  title: string;
  summary: string;
  targetId: string;
  targetName: string;
  reason: string;
  requestedByUid: string;
  requestedByName: string;
  requestedByRole: VendorRole;
  requestedAt: string; // IST
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  secondAdminUid?: string;
  secondAdminName?: string;
  secondAdminRole?: VendorRole;
  decidedAt?: string; // IST
  decisionNote?: string;
  payload?: Record<string, unknown>;
}

export interface VendorTargetedAnnouncement {
  id: string;
  titleEn: string;
  titleHinglish: string;
  messageEn: string;
  messageHinglish: string;
  targetTenantIds: string[]; // ['*'] for all customers, or explicit tenantIds
  createdByName: string;
  createdAt: string; // IST
  expiresAt?: string; // YYYY-MM-DD IST
}

export interface ScheduledMaintenanceNotice {
  id: string;
  startIst: string; // YYYY-MM-DDTHH:mm+05:30
  endIst: string;
  messageEn: string;
  messageHinglish: string;
  active: boolean;
  scheduledByName: string;
  updatedAt: string; // IST
}


// ===== PHASE 66: THREE-SHOP PILOT READINESS (ANONYMOUS FEEDBACK, PILOT TELEMETRY & DIAGNOSTICS) =====

export type PilotDeviceClass = 'PHONE' | 'TABLET' | 'DESKTOP';

export interface PilotFeedbackEntry {
  id: string;
  dateIso: string; // YYYY-MM-DD IST
  createdAtIst: string; // IST ISO
  rating: 1 | 2 | 3 | 4 | 5;
  confusedText: string; // PII-stripped, max 300 chars
  screen: string;
  product: 'RETAILFLOW' | 'DISTRIBUTIONFLOW';
  roleBucket: 'OWNER' | 'MANAGER' | 'CASHIER' | 'DELIVERY' | 'FIELD' | 'OTHER';
  appVersion: string;
  deviceClass: PilotDeviceClass;
  hasPersonalData: false;
}

export type PilotTelemetryEventType =
  | 'SESSION'
  | 'BILL'
  | 'ERROR'
  | 'SYNC_FAILURE'
  | 'ACTION_TIMING';

export interface PilotTelemetryEvent {
  id: string;
  dateIso: string; // YYYY-MM-DD IST
  createdAtIst: string; // IST ISO
  shopCode: string; // Anonymized shop label e.g. SHOP-1, SHOP-2, SHOP-3 (no personal data)
  tillPrefix?: string;
  eventType: PilotTelemetryEventType;
  screen: string;
  actionName?: string;
  durationMs?: number;
  count?: number;
  appVersion: string;
  hasPersonalData: false;
}


// ===== PHASE 68: LIVE THREE-SHOP PILOT OPERATIONAL MONITORING & DEMO SIMULATOR =====

export type PilotDataSourceMode = 'LIVE' | 'SIMULATED' | 'DEMO';

export type PilotOpEventType =
  | 'POS_BILL'
  | 'POS_RETURN'
  | 'PURCHASE'
  | 'STOCK_MOVEMENT'
  | 'PAYMENT'
  | 'SYNC_HEARTBEAT'
  | 'SYNC_ERROR';

export type PilotDeviceHealthStatus = 'ONLINE' | 'OFFLINE' | 'DEGRADED';

export type PilotPaymentSummaryMode = 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'CHEQUE' | 'SPLIT';

export interface PilotOperationalEvent {
  id: string; // Deterministic idempotency key (prevents duplicate counting!)
  idempotencyKey: string;
  tenantId: string;
  shopId: string;
  shopLabel: string;
  tillId: string;
  deviceStatus: PilotDeviceHealthStatus;
  dataMode: PilotDataSourceMode;
  eventType: PilotOpEventType;
  sourceEntityId: string;
  dateIso: string; // YYYY-MM-DD IST
  timestampIst: string; // IST ISO
  amountINR: number;
  taxAmountINR?: number;
  itemCount?: number;
  stockDeltaUnits?: number;
  paymentMode?: PilotPaymentSummaryMode;
  pendingTxCount?: number;
  errorMessage?: string; // PII-redacted
  lastSyncAtIst?: string;
  appVersion: string;
  hasPersonalData: false;
}
