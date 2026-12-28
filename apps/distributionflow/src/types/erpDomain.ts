import type {
  ChequeStatus,
  InvoiceEditHistoryEntry,
  PaymentReceiptType,
  RecordExceptionFlag,
  ReleaseChannel,
  TaxSchemeMode,
  TenantFairUseConfig,
  TenantFairUseUsage,
  TenantSupportNote
} from './governanceDomain';
import type {
  RetailPriceTier
} from './retailBaseDomain';
import type {
  TenantSiteActivitySummary
} from './retailOpsDomain';

export type UserRole =
  | 'distributor_owner'
  | 'owner_accountant'
  | 'sales_manager'
  | 'accountant'
  | 'warehouse_manager'
  | 'sales_rep'
  | 'delivery_exec'
  | 'retailer'
  | 'principal_admin'
  | 'retail_owner'
  | 'retail_manager'
  | 'retail_cashier'
  | 'retail_delivery_boy';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  tenantId: string;
  branchIds: string[];
  territoryIds: string[];
  assignedRetailerIds?: string[];
  retailerId?: string;
  active: boolean;
}

export interface BranchWarehouse {
  id: string;
  name: string;
  code: string;
  type: 'branch' | 'warehouse' | 'both' | 'shop';
  city: string;
  stateCode: string;
  gstin?: string;
  active: boolean;
}

export interface PrincipalCompany {
  id: string;
  name: string;
  gstin: string;
  stateCode: string;
  contactName: string;
  phone: string;
  paymentTermsDays: number;
  active: boolean;
}

export type RetailerSegment = 'A_KEY' | 'B_REGULAR' | 'C_SMALL' | 'WHOLESALE';
export type RetailerOutletClass = 'A' | 'B' | 'C';
export type RetailerChannel =
  | 'KIRANA'
  | 'SUPERMARKET'
  | 'WHOLESALE'
  | 'CHEMIST'
  | 'HORECA'
  | 'GENERAL_STORE'
  | 'OTHER';

export interface Retailer {
  id: string;
  name: string;
  gstin?: string;
  phone: string;
  address: string;
  city: string;
  stateCode: string;
  territory: string;
  segment: RetailerSegment;
  creditLimit: number;
  outstandingBalance: number;
  active: boolean;
  version?: number;
  detailsPending?: boolean;
  customPrices?: Record<string, number>;
  defaultDiscountPercent?: number;
  // Phase 33: Field-force productivity retailer classification & recency
  outletClass?: RetailerOutletClass;
  channel?: RetailerChannel;
  lastVisitDate?: string;   // YYYY-MM-DD
  lastOrderDate?: string;   // YYYY-MM-DD
  assignedFosUid?: string;
  importSource?: 'MANUAL' | 'BULK_CSV';
  partyKind?: 'retailer' | 'consumer' | 'supplier';
}

export interface ProductSKU {
  id: string;
  skuCode: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  principalId: string;
  hsnCode: string;
  gstRate: number; // 0, 5, 12, 18, 28
  cessRate: number;
  uom: 'PCS' | 'BOX' | 'CASE' | 'KG' | 'LTR';
  mrp: number;
  purchasePrice: number;
  sellingPrice: number;
  reorderLevel: number;
  active: boolean;
  version?: number;
  rackLocation?: string;
  purchaseUom?: 'PCS' | 'BOX' | 'CASE' | 'KG' | 'LTR';
  conversionFactor?: number;
  importSource?: 'MANUAL' | 'BULK_CSV';
  channels?: Array<'distribution' | 'retail'>;
  // Phase 52: RetailFlow POS catalogue extensions (shared core)
  localNicknames?: string[];
  isLooseItem?: boolean;
  looseUnit?: 'KG' | 'LTR';
  quickKeyFavorite?: boolean;
  quantitySlabs?: Array<{ minQty: number; discountPercent: number }>;
  tierPrices?: Partial<Record<RetailPriceTier, number>>;
}

export interface InventoryBatch {
  id: string;
  skuId: string;
  warehouseId: string;
  batchNumber: string;
  mfgDate: string;    // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  qtyAvailable: number;
  mrp: number;
  purchasePrice: number;
  sellingPrice: number;
  exceptionOverride?: RecordExceptionFlag;
  rackLocation?: string;
  importSource?: 'MANUAL' | 'BULK_CSV';
}

export type StockMovementType =
  | 'OPENING'
  | 'PURCHASE_IN'
  | 'SALES_OUT'
  | 'SALES_RETURN_IN'
  | 'PURCHASE_RETURN_OUT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'DAMAGE'
  | 'EXPIRY_WRITE_OFF'
  | 'ADJUSTMENT';

export interface StockMovement {
  id: string;
  skuId: string;
  batchId: string;
  warehouseId: string;
  targetWarehouseId?: string;
  type: StockMovementType;
  quantityDelta: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  tenantId?: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  beforeSnapshot?: string;
  afterSnapshot?: string;
  verificationSource?: 'CLIENT_VERIFIED_SESSION' | 'SERVER_VERIFIED';
  createdAt: string;
}

// ===== PHASE 2: PROCUREMENT, SCHEMES, ORDER-TO-CASH, GST & COLLECTIONS =====

export type SchemeType = 'SLAB_DISCOUNT' | 'FREE_QTY';

export interface TradeScheme {
  id: string;
  name: string;
  skuId: string;
  type: SchemeType;
  minQty: number;
  discountPercent?: number; // For SLAB_DISCOUNT
  freeQty?: number;         // For FREE_QTY (e.g., Buy 10 Get 1 Free)
  active: boolean;
}

export interface PurchaseOrderLine {
  skuId: string;
  qtyOrdered: number;
  purchasePrice: number;
  gstRate: number;
}

export type PurchaseOrderStatus = 'DRAFT' | 'ORDERED' | 'RECEIVED' | 'CANCELLED';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  principalId: string;
  warehouseId: string;
  orderDate: string;
  status: PurchaseOrderStatus;
  lines: PurchaseOrderLine[];
  totalAmount: number;
  exceptionOverride?: RecordExceptionFlag;
}

export interface GSTLineItem {
  skuId: string;
  skuName: string;
  hsnCode: string;
  qty: number;
  freeQty: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxableValue: number;
  gstRate: number;
  cessRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  lineTotal: number;
  soldUom?: 'PCS' | 'BOX' | 'CASE' | 'KG' | 'LTR';
  soldQtyInUom?: number;
}

export type SalesOrderStatus = 'DRAFT' | 'APPROVED' | 'INVOICED' | 'CANCELLED';

export interface SalesOrder {
  id: string;
  idempotencyId?: string;
  orderNumber: string;
  retailerId: string;
  retailerName?: string;
  warehouseId: string;
  orderDate: string;
  status: SalesOrderStatus;
  source?: 'B2B_PORTAL' | 'SFA_FIELD' | 'BACKOFFICE';
  createdBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  convertedInvoiceNumber?: string;
  notes?: string;
  lines: Array<{
    skuId: string;
    qty: number;
    unitPrice: number;
    discountPercent?: number;
  }>;
  estimatedTotal: number;
  exceptionOverride?: RecordExceptionFlag;
}

export interface GSTInvoice {
  id: string;
  invoiceNumber: string;
  salesOrderId: string;
  retailerId: string;
  retailerName: string;
  retailerGstin?: string;
  sellerName?: string;
  sellerGstin?: string;
  sellerStateCode: string;
  buyerStateCode: string;
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  invoiceDate: string;
  dueDate: string;
  lines: GSTLineItem[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID' | 'CANCELLED';
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  exceptionOverride?: RecordExceptionFlag;
  documentType?: 'TAX_INVOICE' | 'BILL_OF_SUPPLY';
  paymentMode?: 'CASH' | 'UPI' | 'CREDIT';
  editHistory?: InvoiceEditHistoryEntry[];
  lastEditedAt?: string;
  lastEditedBy?: string;
  lastEditReason?: string;
  salespersonUid?: string;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  invoiceNumber?: string;
  retailerId: string;
  retailerName?: string;
  supplyType?: 'INTRA_STATE' | 'INTER_STATE';
  reason: 'SALES_RETURN' | 'RATE_DIFFERENCE' | 'DAMAGE_CLAIM';
  date: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalCredit: number;
  notes?: string;
}

export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';

export interface PaymentReceipt {
  id: string;
  receiptNumber: string;
  retailerId: string;
  invoiceId?: string;
  amount: number;
  mode: PaymentMode;
  referenceNo: string;
  date: string;
  collectedBy: string;
  collectedByUid?: string;
  allocatedInvoiceIds?: string[];
  idempotencyKey?: string;
  reconciliationStatus?: 'RECONCILED' | 'PENDING_RECONCILIATION' | 'REVERSED';
  reconciledBy?: string;
  reconciledAt?: string;
  reversedBy?: string;
  reversedAt?: string;
  reversalReason?: string;
  exceptionOverride?: RecordExceptionFlag;
  receiptType?: PaymentReceiptType;
  settlementDiscount?: number;
  unallocatedAmount?: number;
  chequeDate?: string;
  chequeBankName?: string;
  chequeStatus?: ChequeStatus;
  bounceReason?: string;
  bounceCharges?: number;
  notes?: string;
}

// ===== PHASE 3: SALES FORCE AUTOMATION (SFA) & DELIVERY =====

export type VisitStatus = 'PLANNED' | 'CHECKED_IN' | 'ORDER_BOOKED' | 'NO_ORDER';

export type BeatDayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface BeatPlan {
  id: string;
  name: string;
  dayOfWeek: BeatDayOfWeek;
  retailerIds: string[];
  assignedFosUid: string;
  assignedFosName: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type VisitOutcome =
  | 'ORDER_TAKEN'
  | 'NO_ORDER'
  | 'PAYMENT_COLLECTED'
  | 'COMPLAINT'
  | 'NOT_VISITED';

export type NoOrderReason =
  | 'STOCK_AVAILABLE'
  | 'OWES_PAYMENT'
  | 'SHOP_CLOSED'
  | 'COMPETITOR'
  | 'PRICE_ISSUE';

export interface FieldVisit {
  id: string;
  retailerId: string;
  retailerName: string;
  territory: string;
  salespersonUid: string;
  salespersonName?: string;
  beatId?: string;
  beatName?: string;
  date: string;
  status: VisitStatus;
  gpsConsent: boolean;
  gpsSkipped?: boolean;
  lat?: number;
  lng?: number;
  checkInTime?: string;
  outcome?: VisitOutcome;
  noOrderReason?: NoOrderReason;
  orderAmount?: number;
  collectionAmount?: number;
  linesCount?: number;
  complaintNote?: string;
  notes?: string;
  offlineQueued?: boolean;
  syncedAt?: string;
}

export type AttendanceStatus = 'PRESENT' | 'LEAVE';

export interface FosAttendanceRecord {
  id: string;
  salespersonUid: string;
  salespersonName: string;
  date: string;
  status: AttendanceStatus;
  dayStartTime?: string;
  dayEndTime?: string;
  gpsSkipped?: boolean;
  startLat?: number;
  startLng?: number;
  leaveReason?: string;
  offlineQueued?: boolean;
  updatedAt: string;
}

export interface SalesTarget {
  id: string;
  salespersonUid: string;
  salespersonName: string;
  month: string; // YYYY-MM
  targetAmount: number;
  achievedAmount: number;
  baseIncentivePercent: number;
  collectionTargetAmount?: number;
  collectionAchievedAmount?: number;
  newRetailersTarget?: number;
  newRetailersAchieved?: number;
  linesPerCallTarget?: number;
  linesPerCallAchieved?: number;
  updatedAt?: string;
}

export type OfflineOrderSyncStatus = 'PENDING' | 'SYNCED' | 'CONFLICT';

export interface OfflineOrderItem {
  id: string;
  idempotencyId?: string;
  retailerId: string;
  retailerName: string;
  skuId: string;
  skuName: string;
  warehouseId?: string;
  qty: number;
  estimatedTotal: number;
  createdAt: string;
  synced: boolean;
  syncStatus?: OfflineOrderSyncStatus;
  conflictReason?: string;
  availableQtyAtSync?: number;
  syncedSalesOrderId?: string;
  syncedAt?: string;
  lastAttemptAt?: string;
}

export type DeliveryStatus = 'DISPATCHED' | 'DELIVERED' | 'PARTIAL' | 'FAILED';

export interface DeliveryAssignment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  retailerId: string;
  retailerName: string;
  routeName: string;
  assignedTo: string;
  assignedUid?: string;
  invoiceAmount: number;
  status: DeliveryStatus;
  podReceiverName?: string;
  podSignatureDataUrl?: string;
  failureReason?: string;
  cashCollected: number;
  updatedAt: string;
}

// ===== PHASE 4: PRINCIPAL COMPANY PORTAL & BI ANALYTICS =====

export interface DistributorSnapshot {
  tenantId: string;
  distributorName: string;
  city: string;
  stateCode: string;
  territory: string;
  authorizedPrincipalIds: string[];
  primarySalesMTD: number;    // Principal -> Distributor
  secondarySalesMTD: number;  // Distributor -> Retailers
  monthlyTarget: number;
  closingStockValue: number;
  nearExpiryStockValue: number;
  outstandingReceivables: number;
  pendingClaimsAmount: number;
}

export type ClaimStatus = 'SUBMITTED' | 'VERIFIED' | 'APPROVED' | 'SETTLED' | 'REJECTED';

export type PrincipalClaimType =
  | 'SCHEME_REIMBURSEMENT'
  | 'DAMAGE_CLAIM'
  | 'EXPIRY_RETURN'
  | 'FREIGHT_CLAIM'
  | 'DISPLAY_CLAIM';

export interface PrincipalClaim {
  id: string;
  claimNumber: string;
  principalId: string;
  tenantId: string;
  distributorName: string;
  type: PrincipalClaimType;
  amount: number;
  date: string;
  status: ClaimStatus;
  period?: string;
  schemeReference?: string;
  supportingDocNote?: string;
  submittedDate?: string;
  expectedDate?: string;
  settledAmount?: number;
  rejectionReason?: string;
  submittedBy?: string;
  reviewedBy?: string;
  approvedBy?: string;
  approvalHistory?: Array<{
    status: ClaimStatus;
    actorName: string;
    actorRole: UserRole;
    note?: string;
    timestamp: string;
  }>;
}

export interface ProductPerformanceMetric {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  unitsSold: number;
  revenue: number;
  costOfGoods: number;
  grossMargin: number;
  marginPercent: number;
  currentStockUnits: number;
  stockClassification: 'FAST_MOVING' | 'SLOW_MOVING' | 'DEAD_STOCK';
}

// ===== PHASE 5: TALLYPRIME, SAP & NIC E-INVOICE INTEGRATIONS =====

export type ErpTargetSystem = 'TALLY_PRIME' | 'SAP_B1' | 'SAP_S4HANA' | 'NIC_EINVOICE';

export interface SapFieldMapping {
  entity: 'INVOICE' | 'CUSTOMER' | 'PRODUCT';
  sourceField: string;
  sapB1Field: string;
  sapS4Field: string;
}

export interface IntegrationLogEntry {
  id: string;
  targetSystem: ErpTargetSystem;
  direction: 'EXPORT' | 'IMPORT' | 'MOCK_SYNC';
  recordCount: number;
  status: 'SUCCESS' | 'PARTIAL_ERROR' | 'FAILED';
  errors: string[];
  createdAt: string;
}

// ===== PHASE 6: COMMERCIAL SAAS, SUBSCRIPTIONS & I18N =====

export type SubscriptionPlanId = 'TRIAL' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';

export type SuiteProductId = 'DISTRIBUTIONFLOW' | 'RETAILFLOW';

export type ProductMasterSwitch =
  | 'PRODUCT_DISTRIBUTIONFLOW'
  | 'PRODUCT_RETAILFLOW';

export type DistributionModuleId =
  | 'GST_BILLING'
  | 'FEFO_INVENTORY'
  | 'SFA_MOBILE'
  | 'DELIVERY_POD'
  | 'PRINCIPAL_PORTAL'
  | 'TALLY_XML_EXPORT'
  | 'SAP_ADAPTER'
  | 'GSTR1_FILING'
  | 'B2B_ORDERS'
  | 'CASHBOOK_PNL'
  | 'STOCK_AUDIT'
  | 'BULK_CSV_IMPORT'
  | 'REPORTS_HUB'
  | 'REPORT_CHARTS'
  | 'CUSTOM_REPORT_BUILDER'
  | 'REPORT_SCHEDULING_SHARING'
  | 'FIELD_FORCE'
  | 'CLAIMS_MANAGEMENT'
  | 'DEMO_STUDIO'
  | 'VOICE_SEARCH';

export type RetailModuleId =
  | 'RETAIL_CORE_BILLING'
  | 'RETAIL_OFFERS_LOYALTY'
  | 'RETAIL_PAYMENTS_KHATA'
  | 'RETAIL_ORDER_DESK'
  | 'RETAIL_HOME_DELIVERY'
  | 'RETAIL_PURCHASES'
  | 'RETAIL_PURCHASE_SCAN'
  | 'RETAIL_STOCK_CONTROL'
  | 'RETAIL_DAY_CLOSE'
  | 'RETAIL_BANK_RECON'
  | 'RETAIL_REPORTS'
  | 'RETAIL_MULTI_OUTLET'
  | 'RETAIL_DISTRIBUTOR_LINK';

export type SuiteModuleId = DistributionModuleId | RetailModuleId;

export type SaasFeatureFlag =
  | ProductMasterSwitch
  | DistributionModuleId
  | RetailModuleId;

export type CustomerType = 'DISTRIBUTOR' | 'RETAILER' | 'BOTH';

export interface TenantEntitlementQuotas {
  maxUsers: number;
  maxConcurrentScreens: number;
  maxWarehouses: number;
  maxMonthlyInvoices: number;
  maxSavedReports: number;
  maxScheduledReports: number;
  maxReportExportsPerMonth: number;
  maxFieldStaffUsers: number;
  // Phase 51: Suite & RetailFlow Quotas (-1 = Unlimited, 0 = Explicit Off)
  maxOutlets?: number;
  maxTills?: number;
  maxRetailUsers?: number;
  maxDeliveryBoys?: number;
  maxRetailBillsPerMonth?: number;
  maxScannedPurchaseBillsPerMonth?: number;
  maxBankStatementImportsPerMonth?: number;
  maxSavedOffers?: number;
  maxLoyaltyCustomers?: number;
}

export interface TillVersionTelemetry {
  tillId: string;
  label: string;
  appVersion: string;
  lastSyncAt: string;
  unsyncedBills: number;
}

export interface TenantSuiteUsageSnapshot {
  distributionBillsThisMonth?: number;
  retailBillsThisMonth?: number;
  scannedPurchaseBillsThisMonth?: number;
  bankStatementImportsThisMonth?: number;
  unsyncedBillsCount?: number;
  outletsUsed?: number;
  tillsUsed?: number;
  retailUsersUsed?: number;
  deliveryBoysUsed?: number;
  savedOffersUsed?: number;
  loyaltyCustomersUsed?: number;
  tillVersions?: TillVersionTelemetry[];
}

export interface SaasBillingProductLine {
  productId: SuiteProductId | 'ADDON';
  label: string;
  quantity: number;
  unitPriceINR: number;
  lineTotalINR: number;
  sacCode?: string;
}

export interface TenantEntitlements {
  schemaVersion: 1;
  products: Record<ProductMasterSwitch, boolean>;
  modules: Record<SuiteModuleId, boolean>;
  quotas: TenantEntitlementQuotas;
  startDate: string;          // YYYY-MM-DD (IST)
  expiryDate: string;         // YYYY-MM-DD (IST)
  expiryAtMs: number;
  releaseChannel: ReleaseChannel;
  resolvedAt: string;
  resolvedFromPlanId: SubscriptionPlanId;
}

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  monthlyPriceINR: number;
  maxUsers: number;
  maxConcurrentScreens: number;
  maxWarehouses: number;
  maxMonthlyInvoices: number;
  yearlyPriceINR?: number;
  maxSavedReports?: number;
  maxScheduledReports?: number;
  maxReportExportsPerMonth?: number;
  maxFieldStaffUsers?: number;
  extraUserPriceINR?: number;
  extraScreenPriceINR?: number;
  durationDiscounts?: {
    d90: number;  // Quarterly discount %
    d180: number; // Half-yearly discount %
    d365: number; // Annual discount %
  };
  features: SaasFeatureFlag[];
}

export type VendorFacilityAllocationKey =
  | 'EXTRA_COMPANY_SLOT'
  | 'CLOUD_STORAGE_100MB'
  | 'CLOUD_OPS_10K_PACK'
  | 'EXTRA_USERS_5'
  | 'EXTRA_OUTLET'
  | 'B2B_DOCS_PACK';

export interface VendorFacilityAllocation {
  id: string;
  facilityKey: VendorFacilityAllocationKey;
  label: string;
  quantity: number;
  unitMonthlyRateINR: number;
  addedAtIst: string;
  reason: string;
}

export interface TenantOrganisation {
  id?: string;
  tenantId: string;
  companyName: string;
  gstin: string;
  stateCode: string;
  ownerUid?: string;
  ownerEmail: string;
  ownerPhone?: string;
  planId: SubscriptionPlanId;
  status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED';
  trialEndsAt?: string;
  licenseExpiresAt?: string;
  accessExpiresAtMs?: number;
  activeLicenseKey?: string;
  suspendedReason?: string;
  activeUsersCount: number;
  activeScreensCount?: number;
  warehousesCount: number;
  monthlyInvoicesCount: number;
  customMaxUsers?: number;
  customMaxConcurrentScreens?: number;
  customMaxWarehouses?: number;
  customMaxMonthlyInvoices?: number;
  customMaxSavedReports?: number;
  customMaxScheduledReports?: number;
  customMaxReportExportsPerMonth?: number;
  customMaxFieldStaffUsers?: number;
  featureOverrides?: Partial<Record<SaasFeatureFlag, boolean>>;
  featureOverrideExpiries?: Partial<Record<SaasFeatureFlag, string>>;
  featureOverrideReasons?: Partial<Record<SaasFeatureFlag, string>>;
  quotaOverrideExpiries?: Record<string, string>;
  releaseChannel?: 'STABLE' | 'EARLY_ACCESS' | 'BETA';
  customPlanId?: string;
  lockedPlanVersion?: number;
  lockedMonthlyPriceINR?: number;
  lockedYearlyPriceINR?: number;
  activeAddonIds?: string[];
  appVersion?: string;
  lastActiveAt?: string;
  lastSyncAt?: string;
  lastOverrideReason?: string;
  createdAt: string;
  customerType?: CustomerType;
  entitlements?: TenantEntitlements;
  featureOverrideStarts?: Partial<Record<SaasFeatureFlag, string>>;
  productReleaseChannels?: Partial<Record<SuiteProductId, ReleaseChannel>>;
  suiteUsage?: TenantSuiteUsageSnapshot;
  siteActivity?: TenantSiteActivitySummary;
  fairUseConfig?: TenantFairUseConfig;
  fairUseUsage?: TenantFairUseUsage;
  supportNotes?: TenantSupportNote[];
  syncErrorCount?: number;
  unsyncedBillsCount?: number;
  panNumber?: string;
  maxCompaniesPerPanOrGstin?: number;
  allocatedCloudStorageMb?: number;
  usedCloudStorageMb?: number;
  allocatedDailyCloudOps?: number;
  additionalFacilityAllocations?: VendorFacilityAllocation[];
}

export type AppLanguage = 'en' | 'hi' | 'hinglish' | 'kn' | 'ta';

// ===== PHASE 8: COMMERCIAL LAUNCH, TEAM INVITES & COMPANY GST SETTINGS =====

export type StaffInviteRole =
  | 'owner_accountant'
  | 'sales_manager'
  | 'accountant'
  | 'warehouse_manager'
  | 'sales_rep'
  | 'delivery_exec'
  | 'retail_manager'
  | 'retail_cashier'
  | 'retail_delivery_boy';

export interface TenantInvite {
  id: string; // Uppercase invite code
  code: string;
  tenantId: string;
  companyName: string;
  role: StaffInviteRole;
  branchIds: string[];
  active: boolean;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  expiresAtMs?: number;
  usedByUid?: string;
  usedByEmail?: string;
  usedAt?: string;
}

export interface CompanySettings {
  id: string; // 'company'
  legalName: string;
  gstin: string;
  stateCode: string;
  address: string;
  city: string;
  pincode: string;
  phone: string;
  email: string;
  invoicePrefix: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  termsAndConditions: string;
  taxScheme?: TaxSchemeMode;
  defaultBillOfSupply?: boolean;
  fosCanSeeAllCustomers?: boolean;
  holidays?: string[]; // YYYY-MM-DD company holidays excluded from working-day target pace
}

// ===== PHASE 11: SUPPLIER PAYABLES (AP), ITC / GSTR-3B & DEBIT NOTES =====

export interface PurchaseInvoice {
  id: string;
  supplierInvoiceNo: string;
  poId?: string;
  poNumber?: string;
  principalId: string;
  principalName: string;
  principalGstin?: string;
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  invoiceDate: string;
  dueDate: string;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  exceptionOverride?: RecordExceptionFlag;
  irn?: string;
  einvoiceQrVerified?: boolean;
  mainHsnCode?: string;
  buyerGstin?: string;
}

export interface DebitNote {
  id: string;
  debitNoteNumber: string;
  purchaseInvoiceId: string;
  supplierInvoiceNo?: string;
  principalId: string;
  principalName: string;
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  reason: 'PURCHASE_RETURN' | 'EXPIRY_CLAIM' | 'RATE_DIFFERENCE';
  date: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalDebit: number;
  notes?: string;
}

export interface SupplierPayment {
  id: string;
  voucherNumber: string;
  principalId: string;
  principalName: string;
  amount: number;
  mode: PaymentMode;
  referenceNo: string;
  date: string;
  paidBy: string;
}

// ===== PHASE 12: OPERATING EXPENSES, CASHBOOK, P&L & PHYSICAL STOCK AUDIT =====

export type ExpenseCategory =
  | 'FUEL_FREIGHT'
  | 'WAREHOUSE_RENT'
  | 'STAFF_SALARY'
  | 'UTILITIES'
  | 'LOADING_HANDLING'
  | 'MARKETING_PROMO'
  | 'MISC_ADMIN';

export interface OperatingExpense {
  id: string;
  voucherNumber: string;
  category: ExpenseCategory;
  description: string;
  payeeName: string;
  amount: number;
  mode: PaymentMode;
  referenceNo: string;
  date: string;
  recordedBy: string;
  exceptionOverride?: RecordExceptionFlag;
}

export interface StockAuditVariance {
  batchId: string;
  skuId: string;
  skuCode: string;
  skuName: string;
  warehouseId: string;
  batchNumber: string;
  systemQty: number;
  physicalQty: number;
  varianceQty: number; // physicalQty - systemQty
  unitCost: number;
  varianceValueINR: number;
}

