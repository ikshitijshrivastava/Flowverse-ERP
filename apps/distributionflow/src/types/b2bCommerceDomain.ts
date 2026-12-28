import type { PaymentMode } from './erpDomain';

export type B2bDataMode = 'LIVE' | 'DEMO_SANDBOX';

export type B2bCloudSyncRecordState = 'SAVED_LOCAL' | 'PENDING_CLOUD' | 'CLOUD_SYNCHRONISED' | 'SYNC_FAILED';

export type B2bPartyRole = 'DISTRIBUTOR' | 'RETAILER';

export type B2bInviteDirection = 'DISTRIBUTOR_TO_RETAILER' | 'RETAILER_TO_DISTRIBUTOR';

export type B2bInviteStatus =
  | 'PENDING_INVITEE'
  | 'AWAITING_INITIATOR_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED';


export type B2bEntityConstitution =
  | 'PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'PRIVATE_LIMITED'
  | 'LLP'
  | 'HUF'
  | 'OTHER';

export type B2bKycDocumentType =
  | 'PAN_CARD'
  | 'GST_CERTIFICATE'
  | 'BANK_PROOF_CHEQUE'
  | 'SHOP_TRADE_LICENCE'
  | 'FSSAI_OR_DRUG_LICENCE'
  | 'OTHER_DOCUMENT';

export interface B2bKycDocumentAttachment {
  id: string;
  docType: B2bKycDocumentType;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  uploadedAtIst: string;
}

export interface B2bKycRequirementConfig {
  requirePanDetails: boolean;
  requireGstDetailsIfRegistered: boolean;
  requireBankDetails: boolean;
  requireTradeLicence: boolean;
  additionalDocsNote?: string;
}

export interface B2bCommercialKycProfile {
  firmLegalName: string;
  tradeShopName?: string;
  entityConstitution: B2bEntityConstitution;
  ownerContactName: string;
  mobile: string;
  email: string;
  incomeTaxPan: string;
  gstRegistered: boolean;
  gstin?: string;
  tradeLicenceNumber?: string;
  billingAddress: string;
  deliveryAddress?: string;
  city: string;
  stateCode: string;
  pincode: string;
  bankAccountHolderName: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  upiId?: string;
  documents: B2bKycDocumentAttachment[];
  notes?: string;
  submittedAtIst: string;
  submittedBy: string;
}

export interface B2bBusinessInvitation {
  id: string; // Same as inviteCode (e.g. B2B-DF01-9X4K2P)
  inviteCode: string;
  secureToken: string;
  direction: B2bInviteDirection;
  initiatorTenantId: string;
  initiatorBusinessName: string;
  initiatorGstin?: string;
  initiatorCity?: string;
  initiatorPhone?: string;
  initiatorRole: B2bPartyRole;
  targetBusinessNameHint?: string;
  targetPhoneHint?: string;
  targetEmailHint?: string;
  targetTenantIdHint?: string;
  requestedKycFields?: B2bKycRequirementConfig;
  // Populated once the invited party responds & accepts
  responderTenantId?: string;
  responderBusinessName?: string;
  responderGstin?: string;
  responderCity?: string;
  responderPhone?: string;
  responderAcceptedAtIst?: string;
  responderAcceptedBy?: string;
  responderKyc?: B2bCommercialKycProfile;
  // Initiator final approval (strict two-party approval!)
  initiatorApprovedAtIst?: string;
  initiatorApprovedBy?: string;
  connectionId?: string;
  status: B2bInviteStatus;
  rejectionReason?: string;
  createdAtIst: string;
  expiresAtIso: string; // YYYY-MM-DD IST
  expiresAtMs: number;
  createdByUid: string;
  createdByName: string;
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export type B2bConnectionStatus = 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';

export interface B2bConnectionCommercialTerms {
  priceListId: string;
  priceListName: string;
  creditLimitINR: number;
  paymentTermsDays: number;
  allowedPaymentModes: PaymentMode[];
  deliveryTerritory: string;
  deliveryScheduleNote?: string;
  minOrderValueINR: number;
  allowPartialFulfilment: boolean;
  defaultDiscountPercent?: number;
  updatedAtIst: string;
  updatedBy: string;
}

export interface B2bConnectionHistoryEntry {
  id: string;
  timestampIst: string;
  actorTenantId: string;
  actorName: string;
  action:
    | 'INVITE_SENT'
    | 'INVITEE_ACCEPTED'
    | 'CONNECTION_APPROVED'
    | 'TERMS_UPDATED'
    | 'SUSPENDED'
    | 'REACTIVATED'
    | 'TERMINATED';
  summary: string;
  reason?: string;
}

export interface B2bBusinessConnection {
  id: string; // Deterministic `${distributorTenantId}__${retailerTenantId}`
  distributorTenantId: string;
  distributorBusinessName: string;
  distributorGstin?: string;
  distributorCity?: string;
  distributorPhone?: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  retailerGstin?: string;
  retailerCity?: string;
  retailerPhone?: string;
  inviteCode: string;
  retailerKyc?: B2bCommercialKycProfile;
  distributorKyc?: B2bCommercialKycProfile;
  status: B2bConnectionStatus;
  statusReason?: string;
  terms: B2bConnectionCommercialTerms;
  connectedAtIst: string;
  updatedAtIst: string;
  history: B2bConnectionHistoryEntry[];
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export type B2bOrderLifecycleState =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'ACCEPTED'
  | 'ALLOCATED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'INVOICED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'CLOSED'
  | 'REJECTED'
  | 'CANCELLED';

export type B2bClaimCategory =
  | 'DAMAGED'
  | 'EXPIRED'
  | 'SHORT_DELIVERY'
  | 'WRONG_ITEM'
  | 'MISSING_SCHEME'
  | 'INVOICE_DISCREPANCY';

export interface B2bAuditLogEntry {
  id: string;
  timestampIst: string;
  connectionId?: string;
  inviteCode?: string;
  distributorTenantId: string;
  retailerTenantId: string;
  actorTenantId: string;
  actorUid: string;
  actorName: string;
  action: string;
  summary: string;
  reason?: string;
  dataMode: B2bDataMode;
}


// ===== PHASE C: CATALOGUES, VERSIONED PRICE LISTS, SCHEMES & PROFITABILITY =====

export type B2bStockAvailabilityStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface B2bCatalogItem {
  id: string; // Deterministic `${distributorTenantId}__${skuCode}`
  distributorTenantId: string;
  distributorBusinessName: string;
  skuId: string;
  skuCode: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  description?: string;
  photoUrl?: string;
  hsnCode: string;
  gstRate: number;
  uom: string;
  mrp: number;
  baseSellingPrice: number; // Trade rate excl. GST (standard Indian B2B PTR)
  priceIncludesGst?: boolean;
  distributorCostPrice?: number; // Confidential — stripped before exposing to retailers
  moq: number;
  packSize: number;
  orderMultiple: number;
  stockStatus: B2bStockAvailabilityStatus;
  availableQty: number;
  expectedReplenishmentIso?: string;
  isNewLaunch: boolean;
  isDiscontinued: boolean;
  published: boolean;
  updatedAtIst: string;
  updatedBy: string;
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export interface B2bPriceChangeDiff {
  skuCode: string;
  oldPriceINR: number;
  newPriceINR: number;
}

export interface B2bPriceListVersionEntry {
  version: number;
  changedAtIst: string;
  changedBy: string;
  reason: string;
  changes: B2bPriceChangeDiff[];
}

export interface B2bPriceList {
  id: string;
  distributorTenantId: string;
  name: string;
  scope: 'GENERAL' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP';
  publicDistributorTenantId?: string;
  targetRetailerTenantId?: string;
  retailerGroupId?: string;
  retailerGroupName?: string;
  visibleToRetailerTenantIds?: string[];
  targetRetailerName?: string;
  version: number;
  active: boolean;
  effectiveFromIso: string;
  effectiveToIso?: string;
  pricesBySkuCode: Record<string, number>;
  versionHistory: B2bPriceListVersionEntry[];
  updatedAtIst: string;
  updatedBy: string;
  dataMode: B2bDataMode;
}

export type B2bSchemeType = 'PERCENT_DISCOUNT' | 'FLAT_DISCOUNT' | 'BOGO_FREE_QTY' | 'VOLUME_SLAB';

export interface B2bVolumeSlabTier {
  minQty: number;
  discountPercent?: number;
  freeQty?: number;
}

export interface B2bTradeScheme {
  id: string;
  distributorTenantId: string;
  name: string;
  type: B2bSchemeType;
  scope: 'ALL_RETAILERS' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP';
  publicDistributorTenantId?: string;
  targetRetailerTenantId?: string;
  retailerGroupId?: string;
  retailerGroupName?: string;
  visibleToRetailerTenantIds?: string[];
  skuCodes: string[]; // Empty array means applies to all catalog items of distributor
  minQty: number;
  discountPercent?: number;
  flatDiscountINR?: number;
  buyQty?: number;
  freeQty?: number;
  slabTiers?: B2bVolumeSlabTier[];
  startDateIso: string;
  endDateIso: string;
  active: boolean;
  version: number;
  createdAtIst: string;
  createdBy: string;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export interface B2bSchemeProfitabilityBreakdown {
  skuCode: string;
  skuName: string;
  orderQty: number;
  freeQty: number;
  totalSaleableUnits: number;
  mrpPerUnitINR: number;
  distributorSellingPriceINR: number;
  retailerBasePurchasePriceINR: number;
  schemeId?: string;
  schemeName?: string;
  schemeDiscountINR: number;
  taxableAmountINR: number;
  gstRate: number;
  gstAmountINR: number;
  totalInvoicePayableINR: number;
  effectiveUnitCostExclGstINR: number;
  effectiveUnitCostInclGstINR: number;
  retailerSavingsINR: number;
  retailerMarginAtMrpPercent: number;
  distributorCostPerUnitINR?: number;
  distributorGrossMarginINR?: number;
  distributorGrossMarginPercent?: number;
  distributorMarginImpactINR?: number;
  gstTreatmentNote: string;
}

export interface B2bRetailerOfferComparisonRow {
  catalogItem: Omit<B2bCatalogItem, 'distributorCostPrice'>;
  connectionId: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  deliveryTerritory: string;
  paymentTermsDays: number;
  creditLimitINR: number;
  appliedPriceListName: string;
  appliedPriceListVersion: number;
  appliedScheme?: B2bTradeScheme;
  profitability: B2bSchemeProfitabilityBreakdown;
  isBestPrice: boolean;
}


// ===== PHASE D: ORDERING, PRICE PROTECTION, MULTI-WAREHOUSE ALLOCATION, DISPATCH & DELIVERY POD =====

export interface B2bPriceLockSnapshot {
  agreedUnitPriceExclGstINR: number;
  priceListId: string;
  priceListName: string;
  priceListVersion: number;
  schemeId?: string;
  schemeName?: string;
  schemeVersion?: number;
  freeQty: number;
  schemeDiscountINR: number;
  gstRate: number;
  lockedAtIst: string;
  lockedBy: string;
}

export interface B2bWarehouseAllocationLine {
  warehouseId: string;
  warehouseName: string;
  batchId?: string;
  allocatedQty: number;
}

export interface B2bOrderLineItem {
  skuCode: string;
  skuId: string;
  barcode: string;
  name: string;
  brand: string;
  hsnCode: string;
  uom: string;
  mrp: number;
  orderedQty: number;
  acceptedQty: number;
  allocatedQty: number;
  dispatchedQty: number;
  deliveredQty: number;
  shortQty: number;
  damagedQty: number;
  backorderQty: number;
  freeQty: number;
  priceLock: B2bPriceLockSnapshot;
  allocations: B2bWarehouseAllocationLine[];
  taxableAmountINR: number;
  gstAmountINR: number;
  lineTotalINR: number;
}

export interface B2bOrderModificationProposal {
  id: string;
  proposedAtIst: string;
  proposedByTenantId: string;
  proposedByName: string;
  reason: string;
  lineChanges: Array<{
    skuCode: string;
    proposedQty: number;
    proposedUnitPriceExclGstINR: number;
  }>;
  status: 'PENDING_RETAILER' | 'APPROVED' | 'REJECTED';
  decidedAtIst?: string;
  decidedBy?: string;
  decisionNote?: string;
}

export interface B2bDispatchRecord {
  dispatchNumber: string;
  challanNumber: string;
  vehicleNumber?: string;
  transporterName?: string;
  dispatchedAtIst: string;
  expectedDeliveryIso: string;
  dispatchedBy: string;
  freightChargesINR: number;
  notes?: string;
}

export interface B2bDeliveryPodRecord {
  deliveredAtIst: string;
  confirmedByUid: string;
  confirmedByName: string;
  podRef: string;
  receiverNote?: string;
  hasShortageOrDamage: boolean;
}

export interface B2bOrderTimelineEntry {
  id: string;
  timestampIst: string;
  state: B2bOrderLifecycleState;
  actorTenantId: string;
  actorName: string;
  summary: string;
  reason?: string;
}

export interface B2bSharedOrder {
  id: string; // Same as idempotencyKey
  idempotencyKey: string;
  transactionRef: string; // Common reference across Retailer PO, Distributor SO, Dispatch, Invoice & Reconciliation
  retailerPoNumber: string;
  distributorSoNumber: string;
  connectionId: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  retailerCity?: string;
  deliveryTerritory: string;
  orderDateIso: string;
  paymentMode: PaymentMode;
  paymentTermsDays: number;
  isCreditOrder: boolean;
  status: B2bOrderLifecycleState;
  priceLocked: boolean;
  lines: B2bOrderLineItem[];
  subtotalTaxableINR: number;
  totalSchemeDiscountINR: number;
  totalGstINR: number;
  freightChargesINR: number;
  grandTotalINR: number;
  isPartialFulfilment: boolean;
  parentOrderId?: string;
  backorderIds: string[];
  modificationProposal?: B2bOrderModificationProposal;
  dispatch?: B2bDispatchRecord;
  deliveryPod?: B2bDeliveryPodRecord;
  linkedSalesInvoiceId?: string;
  linkedPurchaseBillId?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  notes?: string;
  timeline: B2bOrderTimelineEntry[];
  createdAtIst: string;
  updatedAtIst: string;
  createdByUid: string;
  createdByName: string;
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export interface B2bRepeatOrderPriceAlert {
  skuCode: string;
  skuName: string;
  previousUnitPriceINR: number;
  currentUnitPriceINR: number;
  deltaINR: number;
  previousSchemeName?: string;
  currentSchemeName?: string;
}


// ===== PHASE E: LINKED GST INVOICING, VERIFIED GRN STOCK, DOUBLE-ENTRY ACCOUNTING & PAYMENTS =====

export interface B2bConfigurableTaxRules {
  tcsEnabled: boolean;
  tcsRatePercent: number;
  tcsThresholdINR: number;
  tdsEnabled: boolean;
  tdsRatePercent: number;
  tdsThresholdINR: number;
  ewayBillThresholdINR: number;
  eInvoiceEnabled: boolean;
}

export interface B2bGstRateBreakupRow {
  gstRate: number;
  taxableAmountINR: number;
  cgstAmountINR: number;
  sgstAmountINR: number;
  igstAmountINR: number;
  totalTaxINR: number;
}

export interface B2bLinkedInvoiceLine {
  skuCode: string;
  skuId: string;
  name: string;
  hsnCode: string;
  uom: string;
  billedQty: number;
  freeQty: number;
  deliveredQty: number;
  shortQty: number;
  damagedQty: number;
  agreedUnitPriceExclGstINR: number;
  schemeDiscountINR: number;
  taxableAmountINR: number;
  gstRate: number;
  cgstAmountINR: number;
  sgstAmountINR: number;
  igstAmountINR: number;
  lineTotalINR: number;
}

export interface B2bLinkedInvoice {
  id: string; // Deterministic `b2binv_${orderId}` for idempotency
  idempotencyKey: string;
  orderId: string;
  transactionRef: string;
  salesInvoiceNumber: string;
  purchaseInvoiceNumber: string;
  connectionId: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  distributorGstin?: string;
  distributorStateCode: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  retailerGstin?: string;
  retailerStateCode: string;
  isInterState: boolean;
  invoiceDateIso: string;
  dueDateIso: string;
  lines: B2bLinkedInvoiceLine[];
  gstBreakup: B2bGstRateBreakupRow[];
  subtotalTaxableINR: number;
  totalSchemeDiscountINR: number;
  freightChargesINR: number;
  totalCgstINR: number;
  totalSgstINR: number;
  totalIgstINR: number;
  totalGstINR: number;
  tcsRatePercent: number;
  tcsAmountINR: number;
  roundOffINR: number;
  grandTotalINR: number;
  // Compliance & Readiness metadata (never hardcoded thresholds!)
  eInvoiceReady: boolean;
  eWayBillRequired: boolean;
  eWayBillThresholdUsedINR: number;
  // Verified GRN & Inventory Posting
  grnVerified: boolean;
  grnVerifiedAtIst?: string;
  grnVerifiedBy?: string;
  distributorStockPosted: boolean;
  retailerStockPosted: boolean;
  // Payment & Settlement
  amountPaidINR: number;
  tdsDeductedINR: number;
  creditNotesAdjustedINR: number;
  balanceDueINR: number;
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CLOSED';
  // Balanced Double-Entry Journals (AccountCode validated!)
  distributorJournalVoucher: string;
  retailerJournalVoucher: string;
  createdAtIst: string;
  updatedAtIst: string;
  createdBy: string;
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export interface B2bPaymentSettlement {
  id: string; // Same as idempotencyKey
  idempotencyKey: string;
  invoiceId: string;
  orderId: string;
  transactionRef: string;
  distributorTenantId: string;
  retailerTenantId: string;
  paymentDateIso: string;
  paymentMode: PaymentMode;
  amountPaidINR: number;
  tdsRatePercent: number;
  tdsDeductedINR: number;
  totalSettledINR: number; // amountPaidINR + tdsDeductedINR
  referenceNo?: string;
  note?: string;
  recordedByTenantId: string;
  recordedByName: string;
  createdAtIst: string;
  dataMode: B2bDataMode;
}

export interface B2bReconciliationMismatch {
  code:
    | 'ORDER_NOT_INVOICED'
    | 'GRN_PENDING'
    | 'QTY_SHORTAGE_OR_DAMAGE'
    | 'INVOICE_TOTAL_MISMATCH'
    | 'BALANCE_MATH_MISMATCH'
    | 'OVERDUE_PAYMENT';
  severity: 'WARNING' | 'CRITICAL';
  messageEn: string;
  messageHinglish: string;
}

export interface B2bSharedReconciliationRecord {
  transactionRef: string;
  orderId: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  retailerPoNumber: string;
  distributorSoNumber: string;
  dispatchChallanNumber?: string;
  deliveryPodRef?: string;
  salesInvoiceNumber?: string;
  purchaseInvoiceNumber?: string;
  orderStatus: B2bOrderLifecycleState;
  orderedTotalINR: number;
  invoicedTotalINR: number;
  totalPaidINR: number;
  tdsDeductedINR: number;
  creditNotesAdjustedINR: number;
  outstandingBalanceINR: number;
  grnVerified: boolean;
  reconciled: boolean;
  mismatches: B2bReconciliationMismatch[];
  updatedAtIst: string;
  dataMode: B2bDataMode;
}


// ===== PHASE F: SMART ORDER CONSOLIDATION, DIGITAL CLAIMS & EXPLAINABLE B2B INTELLIGENCE =====

export type B2bConsolidationBatchStatus = 'SUGGESTED' | 'SCHEDULED' | 'DISPATCHED' | 'COMPLETED';

export interface B2bConsolidatedOrderSummary {
  orderId: string;
  transactionRef: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  retailerPoNumber: string;
  distributorSoNumber: string;
  totalUnits: number;
  grandTotalINR: number;
  individualInvoicePreserved: true;
}

export interface B2bConsolidatedDispatchBatch {
  id: string;
  batchNumber: string;
  distributorTenantId: string;
  deliveryTerritory: string;
  warehouseId: string;
  warehouseName: string;
  scheduledDispatchIso: string;
  vehicleNumber?: string;
  transporterName?: string;
  status: B2bConsolidationBatchStatus;
  orders: B2bConsolidatedOrderSummary[];
  totalRetailers: number;
  totalOrders: number;
  totalUnits: number;
  totalBatchValueINR: number;
  warehouseStockSufficient: boolean;
  shortageSkus: string[];
  createdAtIst: string;
  updatedAtIst: string;
  createdBy: string;
  dataMode: B2bDataMode;
}

export type B2bClaimStatus =
  | 'SUBMITTED'
  | 'CLARIFICATION_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SETTLED';

export type B2bClaimResolutionType = 'CREDIT_NOTE' | 'REPLACEMENT_ORDER' | 'RETURN_AND_REFUND';

export interface B2bClaimEvidenceAttachment {
  id: string;
  label: string;
  kind: 'PHOTO' | 'DOCUMENT';
  dataUrlOrRef: string;
  uploadedAtIst: string;
}

export interface B2bClaimTimelineEntry {
  id: string;
  timestampIst: string;
  actorTenantId: string;
  actorName: string;
  status: B2bClaimStatus;
  note: string;
}

export interface B2bLinkedCreditNote {
  id: string;
  creditNoteNumber: string;
  claimId: string;
  invoiceId: string;
  orderId: string;
  transactionRef: string;
  distributorTenantId: string;
  retailerTenantId: string;
  issueDateIso: string;
  taxableAdjustmentINR: number;
  gstAdjustmentINR: number;
  totalCreditINR: number;
  reason: string;
  distributorJournalVoucher: string;
  retailerJournalVoucher: string;
  createdAtIst: string;
  createdBy: string;
  dataMode: B2bDataMode;
}

export interface B2bDigitalClaim {
  id: string; // Same as idempotencyKey
  idempotencyKey: string;
  claimNumber: string;
  orderId: string;
  invoiceId?: string;
  transactionRef: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  retailerTenantId: string;
  retailerBusinessName: string;
  category: B2bClaimCategory;
  skuCode?: string;
  skuName?: string;
  affectedQty: number;
  claimedAmountINR: number;
  approvedAmountINR?: number;
  gstRate: number;
  description: string;
  attachments: B2bClaimEvidenceAttachment[];
  status: B2bClaimStatus;
  resolutionType?: B2bClaimResolutionType;
  linkedCreditNoteId?: string;
  linkedReplacementOrderId?: string;
  clarificationPrompt?: string;
  retailerClarificationReply?: string;
  decisionNote?: string;
  timeline: B2bClaimTimelineEntry[];
  createdAtIst: string;
  updatedAtIst: string;
  raisedByUid: string;
  raisedByName: string;
  version?: number;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

export type B2bIntelligenceAlertCategory =
  | 'REORDER_SUGGESTION'
  | 'REPEAT_ORDER'
  | 'LOW_STOCK'
  | 'SCHEME_EXPIRY'
  | 'NEW_LAUNCH'
  | 'PRICE_CHANGE'
  | 'CONSOLIDATION_OPPORTUNITY'
  | 'BEST_DISTRIBUTOR'
  | 'OVERDUE_OR_CREDIT'
  | 'RECON_MISMATCH'
  | 'SYNC_FAILURE';

export interface B2bIntelligenceRecommendation {
  id: string;
  category: B2bIntelligenceAlertCategory;
  severity: 'INFO' | 'ACTION' | 'CRITICAL';
  audience: 'RETAILER' | 'DISTRIBUTOR' | 'BOTH';
  titleEn: string;
  titleHinglish: string;
  explanationEn: string;
  explanationHinglish: string;
  suggestedQty?: number;
  recommendedDistributorName?: string;
  relatedSkuCode?: string;
  relatedOrderId?: string;
  overridable: true;
  dismissed?: boolean;
}

export type B2bMarketplaceDocCategory = 'CATALOGUE' | 'PRICE_LIST' | 'SCHEME';
export type B2bMarketplaceDocFileKind = 'IMAGE' | 'PDF' | 'EXCEL';

export interface B2bMarketplaceDocument {
  id: string;
  distributorTenantId: string;
  distributorBusinessName: string;
  category: B2bMarketplaceDocCategory;
  title: string;
  description?: string;
  fileName: string;
  fileKind: B2bMarketplaceDocFileKind;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  scope: 'ALL_RETAILERS' | 'RETAILER_SPECIFIC' | 'RETAILER_GROUP';
  publicDistributorTenantId?: string;
  targetRetailerTenantId?: string;
  retailerGroupId?: string;
  retailerGroupName?: string;
  visibleToRetailerTenantIds?: string[];
  contentHash?: string;
  expiresAtIso?: string;
  targetRetailerName?: string;
  publishedAtIst: string;
  updatedAtIst: string;
  publishedBy: string;
  active: boolean;
  cloudSyncStatus?: B2bCloudSyncRecordState;
  dataMode: B2bDataMode;
}

// ===== PHASE 87: DURABLE MULTI-DISTRIBUTOR CHECKOUT BATCH =====

export type B2bCheckoutOrderState =
  | 'PENDING'
  | 'CONFIRMED'
  | 'FAILED_RETRYABLE'
  | 'FAILED_FINAL'
  | 'CANCELLED';

export interface B2bCheckoutBatchLineSnapshot {
  catalogItem: B2bCatalogItem;
  qty: number;
  scheme?: B2bTradeScheme | null;
}

export interface B2bCheckoutBatchEntry {
  distributorTenantId: string;
  distributorBusinessName: string;
  preGeneratedOrderId: string;
  idempotencyKey: string;
  transactionRef: string;
  retailerPoNumber: string;
  estimatedGrandTotalINR: number;
  paymentTermsDays: number;
  paymentMode: PaymentMode;
  isCreditOrder: boolean;
  itemsSnapshot: B2bCheckoutBatchLineSnapshot[];
  orderSnapshot?: B2bSharedOrder;
  status: B2bCheckoutOrderState;
  attemptCount: number;
  lastError?: string;
  confirmedAtIst?: string;
  cloudOutcome?: 'CREATED' | 'DUPLICATE_ALREADY_PROCESSED' | 'DEMO_SAVED';
}

export interface B2bCheckoutBatch {
  batchId: string;
  batchRef: string;
  retailerTenantId: string;
  dataMode: B2bDataMode;
  createdAtIst: string;
  updatedAtIst: string;
  entries: B2bCheckoutBatchEntry[];
  overallStatus: 'IN_PROGRESS' | 'COMPLETED_ALL' | 'PARTIAL_FAILURE' | 'FAILED_ALL' | 'CANCELLED';
}

// ===== PHASE 88: RETAILER GROUPS, DIGITAL REPOSITORY & BOOKS APPROVAL QUEUE =====

export interface B2bRetailerGroup {
  id: string;
  distributorTenantId: string;
  name: string;
  description?: string;
  retailerTenantIds: string[];
  createdAtIst: string;
  updatedAtIst: string;
  createdBy: string;
  dataMode: B2bDataMode;
}

export type B2bAccountingApprovalStatus = 'PENDING_BOOKS_APPROVAL' | 'POSTED_TO_BOOKS' | 'REJECTED';

export interface B2bBooksApprovalEntry {
  id: string;
  tenantId: string;
  role: B2bPartyRole;
  transactionRef: string;
  sourceDocType: 'B2B_SALES_INVOICE' | 'B2B_PURCHASE_BILL' | 'B2B_PAYMENT_RECEIVED' | 'B2B_PAYMENT_PAID' | 'B2B_CREDIT_NOTE';
  sourceDocId: string;
  sourceDocNumber: string;
  counterpartyName: string;
  amountINR: number;
  taxAmountINR: number;
  debitAccountLabel: string;
  creditAccountLabel: string;
  status: B2bAccountingApprovalStatus;
  createdAtIst: string;
  approvedAtIst?: string;
  approvedByName?: string;
  rejectionNote?: string;
  dataMode: B2bDataMode;
}
