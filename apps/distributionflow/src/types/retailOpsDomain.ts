import type {
  ExpenseCategory,
  PaymentMode,
  UserRole
} from './erpDomain';
import type {
  AccountCode,
  JournalEntry,
  PhysicalCountReason
} from './governanceDomain';
import type {
  RetailBill,
  RetailKhataCustomer,
  RetailLoyaltyAccount,
  RetailPriceTier
} from './retailBaseDomain';

export type PurchaseBillExtractorSource = 'EINVOICE_QR' | 'PDF_TEXT' | 'TESSERACT_OCR' | 'PAID_ADAPTER';
export type FieldConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ExtractedFieldValue<T> {
  value: T;
  confidence: FieldConfidenceLevel;
  note?: string;
}

export interface ExtractedPurchaseLine {
  id: string;
  rawDescription: string;
  matchedSkuId?: string;
  matchedSkuName?: string;
  matchedBy?: 'SUPPLIER_ALIAS' | 'SKU_NAME' | 'UNMATCHED';
  qty: number;
  freeQty: number;
  unitRate: number;
  mrp: number;
  gstRate: number;
  lineTotal: number;
  batchNumber?: string;
  expiryDate?: string;
  confidence: FieldConfidenceLevel;
}

export interface ExtractedPurchaseBillDraft {
  draftId: string;
  status: 'DRAFT' | 'CONFIRMED';
  source: PurchaseBillExtractorSource;
  sourceFileName?: string;
  sourcePreviewDataUrl?: string;
  rawExtractedText: string;
  supplierName: ExtractedFieldValue<string>;
  supplierGstin: ExtractedFieldValue<string> & { checksumValid: boolean };
  invoiceNo: ExtractedFieldValue<string>;
  invoiceDate: ExtractedFieldValue<string>;
  lines: ExtractedPurchaseLine[];
  extractedTaxableTotal: ExtractedFieldValue<number>;
  extractedTaxTotal: ExtractedFieldValue<number>;
  extractedGrandTotal: ExtractedFieldValue<number>;
  computedLinesPlusTaxTotal: number;
  mathDifferenceINR: number;
  mathValid: boolean;
  lowConfidenceFields: string[];
  irn?: string;
  createdAt: string;
}

export interface RetailSupplierItemAlias {
  id: string;
  supplierKey: string; // supplier GSTIN or normalized supplier name
  rawDescription: string; // normalized lowercase supplier item text
  skuId: string;
  skuName: string;
  savedAt: string;
}

export interface PurchaseBillExtractorAdapter {
  providerName: string;
  extractFromInput: (input: {
    fileName?: string;
    mimeType?: string;
    rawText?: string;
    imageDataUrl?: string;
    pdfBytes?: Uint8Array;
  }) => Promise<{
    ok: boolean;
    rawText?: string;
    structured?: Partial<ExtractedPurchaseBillDraft>;
    error?: string;
  }>;
}

export type RetailStockCountMode = 'MINI_10' | 'FULL_SHELF';

export interface RetailStockCountLine {
  skuId: string;
  skuName: string;
  shelfCode: string;
  systemQty: number;
  physicalQty: number;
  varianceQty: number; // physicalQty - systemQty
  unitCostINR: number;
  varianceValueINR: number;
  reason?: PhysicalCountReason;
  note?: string;
}

export interface RetailStockCountSession {
  id: string;
  mode: RetailStockCountMode;
  outletId: string;
  shelfFilter?: string;
  date: string;
  createdAt: string;
  lines: RetailStockCountLine[];
  totalVarianceValueINR: number;
  status: 'PENDING_APPROVAL' | 'APPROVED';
  countedByUid: string;
  countedByName: string;
  approvedByName?: string;
  approvedAt?: string;
  ownerSelfApproved?: boolean;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export type RetailStockAgeingBucket = '0_30' | '31_60' | '61_90' | '90_PLUS';
export type RetailDeadStockAction = 'CLEARANCE_DISCOUNT' | 'COMBO_BUNDLE' | 'SUPPLIER_RETURN' | 'HOLD';

export interface RetailStockAgeingRow {
  batchId: string;
  skuId: string;
  skuName: string;
  batchNumber: string;
  shelfCode: string;
  qtyAvailable: number;
  ageDays: number;
  bucket: RetailStockAgeingBucket;
  stockValueINR: number;
  suggestedAction: RetailDeadStockAction;
}

export interface RetailExpiryBucketSummary {
  bucket: 'EXPIRED' | '0_30_DAYS' | '31_60_DAYS' | '61_90_DAYS' | '90_PLUS_DAYS';
  labelEn: string;
  labelHinglish: string;
  batchCount: number;
  totalQty: number;
  totalValueINR: number;
  batches: Array<{
    batchId: string;
    skuId: string;
    skuName: string;
    batchNumber: string;
    expiryDate: string;
    daysLeft: number;
    qtyAvailable: number;
    valueINR: number;
  }>;
}

export interface RetailMissedSaleSummary {
  itemKey: string;
  itemName: string;
  askCount: number;
  totalRequestedQty: number;
  lastAskedDate: string;
}

export interface RetailReorderSuggestion {
  skuId: string;
  skuName: string;
  supplierId: string;
  supplierName: string;
  avgDailySales: number;
  leadTimeDays: number;
  currentStock: number;
  pendingOrderQty: number;
  suggestedOrderQty: number;
  estimatedUnitCostINR: number;
  estimatedLineTotalINR: number;
}

export interface RetailSupplierReorderDraft {
  supplierId: string;
  supplierName: string;
  supplierPhone: string;
  items: RetailReorderSuggestion[];
  totalEstimatedINR: number;
  whatsappUrl: string;
  whatsappMessage: string;
}

export interface RetailWastageShrinkageRow {
  reason: PhysicalCountReason | 'EXPIRY_RETURN' | 'DAMAGE_RETURN';
  incidentCount: number;
  totalQtyLost: number;
  totalLossValueINR: number;
}


// ===== PHASE 56: RETAILFLOW DAY CLOSE, BANK RECONCILIATION, REPORTS, MULTI-OUTLET & DISTRIBUTOR LINK =====

export interface RetailCashDenomination {
  denomination: 500 | 200 | 100 | 50 | 20 | 10 | 5 | 2 | 1;
  count: number;
}

export interface RetailQuickExpense {
  id: string;
  outletId: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amountINR: number;
  mode: 'CASH' | 'UPI';
  recordedBy: string;
  createdAt: string;
}

export interface RetailDayCloseRecord {
  id: string;
  outletId: string;
  tillId: string;
  shiftId?: string;
  date: string;
  openingFloatINR: number;
  cashSalesINR: number;
  cashCollectionsINR: number;
  cashExpensesINR: number;
  supplierCashPaymentsINR: number;
  ownerDrawingsINR: number;
  bankDepositsINR: number;
  cashWithDeliveryBoysINR: number;
  expectedCashINR: number;
  denominations: RetailCashDenomination[];
  countedCashINR: number;
  cashVarianceINR: number;
  varianceReason?: string;
  posUpiTotalINR: number;
  soundboxUpiTotalINR: number;
  upiVarianceINR: number;
  posCardTotalINR: number;
  edcSlipCardTotalINR: number;
  cardVarianceINR: number;
  locked: boolean;
  ownerSelfApproved: boolean;
  approvedByUid: string;
  approvedByName: string;
  lockedAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export type BankStatementFileFormat = 'CSV' | 'XLSX' | 'PDF_TEXT';

export type BankNarrationCategory =
  | 'UPI'
  | 'NEFT'
  | 'IMPS'
  | 'RTGS'
  | 'CARD_SETTLEMENT'
  | 'CASH_DEPOSIT'
  | 'BANK_CHARGE'
  | 'BANK_INTEREST'
  | 'OTHER';

export interface BankColumnMapping {
  bankAccountKey: string;
  dateCol: string;
  narrationCol: string;
  referenceCol?: string;
  debitCol: string;
  creditCol: string;
  balanceCol?: string;
  savedAt: string;
}

export interface BankStatementRow {
  id: string;
  rowHash: string;
  bankAccountKey: string;
  date: string;
  narration: string;
  extractedRef?: string;
  category: BankNarrationCategory;
  debitINR: number;
  creditINR: number;
  runningBalanceINR?: number;
  matchStatus: 'UNMATCHED' | 'SUGGESTED' | 'RECONCILED';
  matchedTargetType?:
    | 'POS_UPI'
    | 'POS_CARD_GROUP'
    | 'DAY_CLOSE_DEPOSIT'
    | 'CUSTOMER_RECEIPT'
    | 'SUPPLIER_PAYMENT'
    | 'BANK_CHARGE'
    | 'BANK_INTEREST'
    | 'MANUAL_ALLOCATION';
  matchedTargetIds?: string[];
  impliedChargeINR?: number;
  locked: boolean;
  reconciledBy?: string;
  reconciledAt?: string;
  auditNote?: string;
}

export interface BankNarrationRule {
  id: string;
  containsText: string;
  direction: 'DEBIT' | 'CREDIT' | 'BOTH';
  targetAccountCode: AccountCode;
  targetCategory: 'BANK_CHARGE' | 'BANK_INTEREST' | 'MANUAL_ALLOCATION';
  label: string;
  active: boolean;
  createdAt: string;
}

export interface BankReconLearningConfig {
  learningStartDate: string;
  learningDays: number;
  autoApproveExactAfterLearning: boolean;
}

export interface RetailOutletPriceOverride {
  outletId: string;
  skuId: string;
  overrideSellingPriceINR: number;
  updatedAt: string;
  updatedBy: string;
  version?: number;
}

export type RetailOutletTransferStatus = 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED';

export interface RetailOutletTransferLine {
  skuId: string;
  skuName: string;
  sentQty: number;
  receivedQty?: number;
  unitCostINR: number;
}

export interface RetailOutletTransfer {
  id: string;
  transferNumber: string;
  fromOutletId: string;
  fromOutletName: string;
  toOutletId: string;
  toOutletName: string;
  date: string;
  lines: RetailOutletTransferLine[];
  totalValueINR: number;
  status: RetailOutletTransferStatus;
  createdBy: string;
  createdAt: string;
  confirmedBy?: string;
  confirmedAt?: string;
  discrepancyNote?: string;
  isWarehouseToShop?: boolean;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export type RetailLinkedOrderStage = 'ORDERED' | 'DELIVERED' | 'BILLED' | 'PAID';

export interface RetailDistributorLinkRecord {
  id: string;
  mode: 'SAME_TENANT_BOTH' | 'SEPARATE_DISTRIBUTOR_INVITE';
  inviteCode?: string;
  retailTenantId: string;
  retailShopName: string;
  distributorTenantId: string;
  distributorName: string;
  distributorPhone?: string;
  linkedAt: string;
  active: boolean;
}

export interface RetailLinkedDistributorOrder {
  id: string;
  linkId: string;
  salesOrderId: string;
  orderNumber: string;
  date: string;
  distributorName: string;
  itemCount: number;
  totalAmountINR: number;
  stage: RetailLinkedOrderStage;
  deliveredAt?: string;
  billedInvoiceNumber?: string;
  paidAt?: string;
}


// ===== PHASE 57: MULTI-DEVICE SAFETY (TILL REGISTRY, INDEXEDDB, ATOMIC SYNC, CHECKPOINTS & OPTIMISTIC LOCKING) =====

export interface RetailSeriesRegistryEntry {
  seriesPrefix: string;
  tillId: string;
  outletId: string;
  deviceFingerprint: string;
  claimedByUid: string;
  claimedByName: string;
  claimedAt: string;
}

export interface RetailConsolidatedStockMovementDoc {
  id: string;
  idempotencyKey: string;
  billId: string;
  billNumber: string;
  outletId: string;
  tillId: string;
  date: string;
  type: 'SALES_OUT' | 'SALES_RETURN_IN';
  lines: Array<{
    skuId: string;
    skuName: string;
    batchId: string;
    quantityDelta: number;
    unitCostINR: number;
  }>;
  totalQtyDelta: number;
  createdBy: string;
  createdAt: string;
}

export interface RetailTillCheckpoint {
  id: string;
  tillId: string;
  outletId: string;
  seriesPrefix: string;
  deviceFingerprint: string;
  lastBillSeq: number;
  lastBillNumber: string;
  lastBillDate: string;
  totalBillsSynced: number;
  totalSalesSyncedINR: number;
  reason: 'EVERY_10_BILLS' | 'SHIFT_CLOSE' | 'MANUAL_SYNC';
  updatedBy: string;
  updatedAt: string;
}

export type RetailAtomicSyncStatus = 'LOCAL_ONLY' | 'SYNCING' | 'SYNCED' | 'FAILED';

export interface RetailAtomicSyncBundle {
  idempotencyKey: string;
  tillId: string;
  outletId: string;
  billSeq: number;
  billDocId: string;
  bill: RetailBill;
  stockBatchDocId: string;
  stockBatchDoc: RetailConsolidatedStockMovementDoc;
  journalDocId: string;
  journalEntry: JournalEntry;
  checkpointDoc?: RetailTillCheckpoint;
  status: RetailAtomicSyncStatus;
  attempts: number;
  nextRetryAtMs: number;
  lastError?: string;
  createdAt: string;
  syncedAt?: string;
}

export interface RetailInMemorySummary {
  totalBillsCount: number;
  todayBillsCount: number;
  todaySalesINR: number;
  pendingSyncCount: number;
  syncingCount: number;
  failedSyncCount: number;
  syncedBillsCount: number;
  lastBillSeqByTill: Record<string, number>;
  lastUpdatedAt: string;
}

export interface RetailStorageHealth {
  engine: 'INDEXED_DB' | 'MEMORY_FALLBACK';
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
  localBillCount: number;
  warningLevel: 'OK' | 'WARN' | 'CRITICAL';
  warningMessage?: string;
}

export interface OptimisticVersionConflict<T> {
  entityType: 'PRODUCT' | 'OUTLET_PRICE' | 'RETAILER' | 'KHATA_CUSTOMER';
  entityId: string;
  entityLabel: string;
  expectedVersion: number;
  serverVersion: number;
  serverRecord: T;
  localDraft: Partial<T>;
  messageEn: string;
  messageHinglish: string;
}


// ===== PHASE 59: RETAILFLOW HARDENING (AUDIT, PRIVACY, CRASH RECOVERY, DRY-RUN RESTORE & KIRANA DEMO) =====

export type RetailAuditActionType =
  | 'RETAIL_DISCOUNT'
  | 'RETAIL_VOID'
  | 'RETAIL_RETURN'
  | 'RETAIL_PRICE_CHANGE'
  | 'RETAIL_STOCK_ADJUSTMENT'
  | 'RETAIL_TILL_OPEN'
  | 'RETAIL_TILL_CLOSE'
  | 'RETAIL_PIN_FAILURE'
  | 'RETAIL_EXCEPTION'
  | 'RETAIL_CUSTOMER_EXPORT'
  | 'RETAIL_CUSTOMER_ERASE'
  | 'RETAIL_BACKUP_RESTORE';

export interface RetailAuditEntry {
  id: string;
  tenantId: string;
  outletId: string;
  tillId?: string;
  action: RetailAuditActionType;
  entityType: string;
  entityId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  reason: string;
  amountINR?: number;
  metadata?: Record<string, string | number | boolean>;
  idempotencyKey?: string;
  syncStatus?: 'LOCAL_ONLY' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  createdAt: string;
}

export interface RetailCustomerPrivacyExport {
  schema: 'RETAILFLOW_CUSTOMER_DATA_EXPORT_V59';
  exportedAtIst: string;
  appVersion: string;
  mobile: string;
  customerName: string;
  consentGiven: boolean;
  consentAt?: string;
  loyaltyAccount: RetailLoyaltyAccount | null;
  khataAccount: RetailKhataCustomer | null;
  billsSummary: Array<{
    billNumber: string;
    billDate: string;
    grandTotal: number;
    paymentMode: PaymentMode;
    status: RetailBill['status'];
  }>;
}

export interface RetailCartCrashDraft {
  outletId: string;
  tillId: string;
  customerName: string;
  customerPhone: string;
  paymentMode: PaymentMode;
  priceTier: RetailPriceTier;
  items: Array<{
    skuId: string;
    qty: number;
    customUnitPriceInclusive?: number;
    mrpOverrideReason?: string;
    weightGrams?: number;
  }>;
  savedAtIst: string;
}

export interface RetailDayCloseCrashDraft {
  outletId: string;
  closeDate: string;
  openingFloat: number;
  cashSales: number;
  cashCollections: number;
  supplierCashPay: number;
  drawings: number;
  deposits: number;
  deliveryCash: number;
  posUpi: number;
  soundboxUpi: number;
  posCard: number;
  edcCard: number;
  denominations: RetailCashDenomination[];
  varianceReason: string;
  savedAtIst: string;
}

export interface RetailBackupDryRunReport {
  valid: boolean;
  schema: string;
  backupTenantId: string;
  exportedAtIst: string;
  checksumValid: boolean;
  billsInBackup: number;
  billsToAdd: number;
  billsAlreadyPresent: number;
  tillsInBackup: number;
  tillsToAdd: number;
  syncQueueItems: number;
  warnings: string[];
  errors: string[];
  canApply: boolean;
}


// ===== PHASE 61: DUAL-SITE TELEMETRY (DISTRIBUTIONFLOW + RETAILFLOW CLOUDFLARE PAGES SITES) =====

export type HostedSiteId = 'distributionflow' | 'retailflow';

export interface SiteUserActivityEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  lastSiteId: HostedSiteId;
  lastSiteOrigin: string;
  lastAppVersion: string;
  lastSeenAt: string;
}

export interface SiteTillActivityEntry {
  tillId: string;
  tillName: string;
  seriesPrefix: string;
  boundSiteId: HostedSiteId;
  boundSiteOrigin: string;
  lastSiteId: HostedSiteId;
  lastSiteOrigin: string;
  lastAppVersion: string;
  lastSeenAt: string;
  crossSiteConflict?: boolean;
}

export interface TenantSiteActivitySummary {
  appVersionBySite: Partial<Record<HostedSiteId, string>>;
  lastSeenAtBySite: Partial<Record<HostedSiteId, string>>;
  users: SiteUserActivityEntry[];
  tills: SiteTillActivityEntry[];
  updatedAt: string;
}


// ===== PHASE 62: OFFLINE-FIRST RETAILFLOW (PRE-CACHE MANIFEST, READINESS & SYNCED AUDIT QUEUE) =====

export interface RetailAuditQueueItem {
  idempotencyKey: string;
  docId: string;
  tillId: string;
  outletId: string;
  entry: RetailAuditEntry;
  status: 'LOCAL_ONLY' | 'SYNCING' | 'SYNCED' | 'FAILED';
  attempts: number;
  nextRetryAtMs: number;
  createdAt: string;
  syncedAt?: string;
  lastError?: string;
}

export interface OfflineCashierAssetItem {
  url: string;
  rawBytes: number;
  gzipBytes: number;
  category: 'shell' | 'counter' | 'returns' | 'receipt' | 'till' | 'dayclose' | 'sync' | 'worker' | 'i18n' | 'style' | 'asset';
}

export interface OfflineCashierManifest {
  schema: 'RETAILFLOW_OFFLINE_MANIFEST_V62';
  appVersion: string;
  buildMode: 'suite' | 'distributionflow' | 'retailflow';
  generatedAtIst: string;
  assetCount: number;
  totalRawBytes: number;
  totalGzipBytes: number;
  urls: string[];
  assets: OfflineCashierAssetItem[];
}

export interface OfflineReadinessReport {
  status: 'READY' | 'PARTIAL' | 'NOT_READY';
  cachedCount: number;
  totalCount: number;
  missingUrls: string[];
  totalGzipKb: number;
  swControlled: boolean;
  checkedAtIst: string;
  error?: string;
}


