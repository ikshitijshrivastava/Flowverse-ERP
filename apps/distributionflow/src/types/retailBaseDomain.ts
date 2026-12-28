import type {
  BeatDayOfWeek,
  PaymentMode
} from './erpDomain';
import type {
  ChequeStatus,
  RecordExceptionFlag
} from './governanceDomain';
import type {
  PurchaseBillExtractorSource
} from './retailOpsDomain';

// ===== PHASE 52: RETAILFLOW BASE (SETUP WIZARD, TILLS, SHIFTS, HASH-CHAIN BILLS, PIN AUTH, RETURNS & MISSED SALES) =====

export type RetailShopType =
  | 'GENERAL_KIRANA'
  | 'GARMENTS_FOOTWEAR'
  | 'MOBILE_ELECTRONICS'
  | 'HARDWARE_ELECTRICAL';

export type RetailShopSize = 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE';

export type RetailGstStatus = 'UNREGISTERED' | 'COMPOSITION' | 'REGULAR';

export type RetailDocumentType = 'CASH_MEMO' | 'BILL_OF_SUPPLY' | 'TAX_INVOICE';

export type RetailPriceTier = 'RETAIL_STANDARD' | 'VIP_REGULAR' | 'WHOLESALE_BULK';

export type RetailScreenKey =
  | 'counter_pos'
  | 'quick_keys'
  | 'weighed_loose'
  | 'serial_imei'
  | 'size_color_tags'
  | 'hold_resume'
  | 'returns_voids'
  | 'missed_sales'
  | 'shifts_tills'
  | 'thermal_receipts'
  | 'customer_tiers';

export interface RetailShopConfig {
  shopType: RetailShopType;
  shopSize: RetailShopSize;
  gstStatus: RetailGstStatus;
  language: 'en' | 'hinglish';
  documentType: RetailDocumentType;
  enabledScreens: RetailScreenKey[];
  wizardCompleted: boolean;
  updatedAt: string;
}

export interface RetailTill {
  id: string;
  outletId: string;
  name: string;
  deviceFingerprint: string;
  seriesPrefix: string; // e.g. RF-T1
  lastBillSeq: number;
  lastBillHash: string;
  idleLockMinutes: number;
  active: boolean;
  registeredAt: string;
  registeredBy: string;
  boundSiteId?: 'distributionflow' | 'retailflow';
  boundSiteOrigin?: string;
  lastUsedSiteId?: 'distributionflow' | 'retailflow';
  lastUsedSiteOrigin?: string;
  lastUsedAppVersion?: string;
}

export interface RetailPinCredential {
  uid: string;
  displayName: string;
  role: 'retail_owner' | 'retail_manager' | 'retail_cashier' | 'retail_delivery_boy';
  pinSalt: string;
  pinHash: string;
  allowedTillIds: string[]; // empty or ['*'] = any registered till
  failedAttempts: number;
  lockedUntilMs?: number;
  active: boolean;
}

export interface RetailShift {
  id: string;
  outletId: string;
  tillId: string;
  cashierUid: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  openingFloatINR: number;
  cashSalesINR: number;
  upiSalesINR: number;
  cardSalesINR: number;
  creditSalesINR: number;
  returnsINR: number;
  billsCount: number;
  closingCashINR?: number;
  varianceINR?: number;
  status: 'OPEN' | 'CLOSED';
}

export interface RetailBillLine {
  skuId: string;
  skuCode: string;
  barcode: string;
  skuName: string;
  hsnCode: string;
  qty: number;
  uom: string;
  isLooseItem?: boolean;
  weightGrams?: number;
  mrp: number;
  unitPriceInclusive: number; // shelf/applied MRP-inclusive price per unit
  slabDiscountPercent: number;
  lineDiscountINR: number;
  taxableValue: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  mrpOverrideReason?: string;
}

export interface RetailBill {
  id: string;
  idempotencyKey: string;
  billNumber: string; // Never repeats per till, e.g. RF-T1-00001
  billSeq: number;
  outletId: string;
  tillId: string;
  shiftId: string;
  documentType: RetailDocumentType;
  gstStatus: RetailGstStatus;
  billDate: string; // YYYY-MM-DD IST
  createdAt: string; // IST timestamp
  cashierUid: string;
  cashierName: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  priceTier: RetailPriceTier;
  lines: RetailBillLine[];
  subtotalInclusive: number;
  totalDiscountINR: number;
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  roundOff: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  splitCashINR?: number;
  splitUpiINR?: number;
  isCreditSale?: boolean;
  returnedQtyBySkuId?: Record<string, number>;
  amountTendered?: number;
  changeReturned?: number;
  previousBillHash: string;
  billHash: string;
  status: 'ACTIVE' | 'VOIDED' | 'PARTIAL_RETURN' | 'RETURNED';
  voidReason?: string;
  voidedByManager?: string;
  voidedAt?: string;
  linkedCreditNoteIds?: string[];
  exchangeCreditNoteId?: string;
  exchangeCreditAppliedINR?: number;
  exceptionOverride?: RecordExceptionFlag;
  syncStatus: 'LOCAL_ONLY' | 'SYNCING' | 'SYNCED' | 'SYNC_ERROR';
  originalOfflineBillDate?: string;
  rolledFromClosedDay?: boolean;
  syncAttempts?: number;
  nextSyncRetryAtMs?: number;
  syncedAt?: string;
  syncError?: string;
}

export interface RetailHeldBill {
  id: string;
  heldAt: string;
  label: string;
  customerName: string;
  customerPhone?: string;
  priceTier: RetailPriceTier;
  items: Array<{
    skuId: string;
    qty: number;
    customUnitPrice?: number;
    mrpOverrideReason?: string;
    weightGrams?: number;
  }>;
}

export interface RetailCreditNote {
  id: string;
  creditNoteNumber: string;
  originalBillId: string;
  originalBillNumber: string;
  outletId: string;
  tillId: string;
  kind: 'RETURN' | 'EXCHANGE' | 'VOID';
  date: string;
  createdAt: string;
  reason: string;
  approvedByManagerUid: string;
  approvedByManagerName: string;
  returnedLines: RetailBillLine[];
  taxableRefund: number;
  gstRefund: number;
  totalCreditINR: number;
  redeemedOnBillId?: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailMissedSale {
  id: string;
  outletId: string;
  tillId: string;
  date: string;
  createdAt: string;
  itemNameRequested: string;
  requestedQty: number;
  customerNote?: string;
  loggedBy: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface PaidMessagingAdapter {
  providerName: string;
  sendReceiptMessage: (input: {
    phone: string;
    messageText: string;
    pdfBase64?: string;
  }) => Promise<{ ok: boolean; externalId?: string; error?: string }>;
}


// ===== PHASE 53: RETAILFLOW OFFERS, LOYALTY, VOUCHERS, SPLIT TENDER & CONSUMER KHATA =====

export type RetailOfferType =
  | 'PERCENT_OFF'
  | 'RUPEE_OFF'
  | 'BUY_X_GET_Y'
  | 'COMBO'
  | 'BILL_VALUE'
  | 'QUANTITY_SLAB'
  | 'TIME_BASED'
  | 'CUSTOMER_GROUP'
  | 'SCHEME_FREE_GOODS';

export type RetailOfferScope = 'ITEM' | 'BRAND' | 'CATEGORY' | 'BILL';
export type RetailOfferOverlapRule = 'EXCLUSIVE' | 'STACKABLE' | 'BEST_OF_GROUP';
export type RetailOfferCostBearer = 'SHOP' | 'DISTRIBUTOR' | 'MANUFACTURER';
export type RetailCustomerGroup = 'ALL' | 'WALKIN' | 'VIP_REGULAR' | 'WHOLESALE_BULK' | 'MONTHLY_ACCOUNT';

export interface RetailOffer {
  id: string;
  name: string;
  nameHinglish?: string;
  type: RetailOfferType;
  scope: RetailOfferScope;
  overlapRule: RetailOfferOverlapRule;
  priority: number; // Higher wins for EXCLUSIVE or tie-breaks
  costBearer: RetailOfferCostBearer;
  active: boolean;
  // Scope targets
  skuIds?: string[];
  brands?: string[];
  categories?: string[];
  comboSkuIds?: string[];
  // Discount / Scheme params
  discountPercent?: number;
  discountRupees?: number;
  comboFixedPriceINR?: number;
  buyQty?: number;
  getFreeQty?: number;
  freeSkuId?: string;
  minBillAmountINR?: number;
  slabTiers?: Array<{ minQty: number; discountPercent: number }>;
  // Time & Customer targeting (IST)
  startDate?: string;        // YYYY-MM-DD
  endDate?: string;          // YYYY-MM-DD
  validDaysOfWeek?: BeatDayOfWeek[];
  startTimeHHMM?: string;    // e.g. '14:00'
  endTimeHHMM?: string;      // e.g. '17:00'
  customerGroups?: RetailCustomerGroup[];
  createdAt: string;
  createdBy: string;
}

export interface RetailVoucher {
  id: string;
  code: string;
  kind: 'COUPON' | 'GIFT_VOUCHER' | 'STORE_CREDIT';
  initialValueINR: number;
  balanceINR: number;
  minBillAmountINR?: number;
  expiryDate: string; // YYYY-MM-DD IST
  customerMobile?: string;
  status: 'ACTIVE' | 'REDEEMED' | 'EXPIRED';
  issuedAt: string;
  issuedBy: string;
  redemptions: Array<{
    billId: string;
    billNumber: string;
    amountUsedINR: number;
    date: string;
  }>;
}

export interface RetailLoyaltyPointLot {
  id: string;
  earnedDate: string;  // YYYY-MM-DD IST
  expiryDate: string;  // YYYY-MM-DD IST
  pointsEarned: number;
  pointsRemaining: number;
  billId?: string;
}

export interface RetailLoyaltyAccount {
  id: string; // Normalized 10-digit mobile
  mobile: string;
  customerName: string;
  consentGiven: boolean;
  anonymized?: boolean;
  anonymizedAt?: string;
  consentAt?: string;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeBurned: number;
  lots: RetailLoyaltyPointLot[];
  updatedAt: string;
}

export interface AppliedOfferLineDetail {
  offerId: string;
  offerName: string;
  offerType: RetailOfferType;
  costBearer: RetailOfferCostBearer;
  discountINR: number;
  freeQty?: number;
  freeSkuId?: string;
  affectedSkuIds: string[];
}

export interface RetailMarginGuardWarning {
  skuId: string;
  skuName: string;
  purchasePrice: number;
  netUnitPrice: number;
  effectiveUnitAfterSubsidy: number;
  marginPercent: number;
  belowCost: boolean;
  message: string;
}

export interface OfferPerformanceSummary {
  offerId: string;
  offerName: string;
  offerType: RetailOfferType;
  costBearer: RetailOfferCostBearer;
  billsCount: number;
  salesDrivenINR: number;
  totalDiscountINR: number;
  shopBorneCostINR: number;
  partnerBorneCostINR: number;
  roiRatio: number;
}

export type RetailTenderMode =
  | 'CASH'
  | 'UPI'
  | 'CARD'
  | 'WALLET'
  | 'VOUCHER'
  | 'CHEQUE'
  | 'ADVANCE'
  | 'KHATA';

export interface RetailTenderLine {
  id: string;
  mode: RetailTenderMode;
  amountINR: number;
  // CASH
  cashTenderedINR?: number;
  cashChangeINR?: number;
  // UPI (Cashier confirms "Received" -> stays UNCONFIRMED until matched with bank statement!)
  upiType?: 'SHOP_QR' | 'BILL_QR';
  upiCashierConfirmed?: boolean;
  bankMatchStatus?: 'UNCONFIRMED' | 'MATCHED';
  upiRef?: string;
  // CARD (Shop's own EDC machine: ONLY amount, approvalCode & last 4 digits — NEVER full card # or CVV!)
  cardApprovalCode?: string;
  cardLast4Digits?: string;
  // WALLET / CHEQUE / VOUCHER / ADVANCE
  walletProvider?: string;
  referenceNo?: string;
  voucherCode?: string;
  chequeNumber?: string;
  chequeBankName?: string;
  chequeDate?: string;
  chequeStatus?: ChequeStatus;
}

export interface RetailPaymentRecord {
  id: string;
  billId?: string;
  billNumber?: string;
  outletId: string;
  tillId: string;
  date: string;
  createdAt: string;
  customerMobile?: string;
  customerName: string;
  totalBillAmountINR: number;
  tenders: RetailTenderLine[];
  totalPaidNowINR: number;
  khataCreditAddedINR: number;
  cashChangeReturnedINR: number;
  cashierUid: string;
  cashierName: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailKhataCustomer {
  id: string; // Normalized mobile or generated ID
  mobile: string;
  name: string;
  accountType: 'STANDARD' | 'MONTHLY_PAY_LATER';
  billingDayOfMonth?: number; // e.g. 1 or 5 for monthly pay-later accounts
  creditLimitINR: number;
  currentBalanceINR: number;
  unallocatedAdvanceINR: number;
  lastPaymentDate?: string;
  oldestUnpaidDueDate?: string;
  active: boolean;
  mobileConsentGiven?: boolean;
  mobileConsentAt?: string;
  anonymized?: boolean;
  anonymizedAt?: string;
  version?: number;
  createdAt: string;
}

export interface RetailKhataBillItem {
  billId: string;
  billNumber: string;
  date: string;
  dueDate: string;
  originalAmountINR: number;
  paidAmountINR: number;
  balanceDueINR: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID' | 'WRITTEN_OFF';
}

export interface RetailKhataLedgerEntry {
  id: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  date: string;
  createdAt: string;
  kind: 'CREDIT_BILL' | 'PAYMENT' | 'ADVANCE_BOOKING' | 'SETTLEMENT_DISCOUNT' | 'WRITE_OFF';
  amountINR: number;
  paymentMode?: RetailTenderMode;
  referenceNo?: string;
  allocatedBillIds?: string[];
  unallocatedAmountINR?: number;
  settlementDiscountINR?: number;
  exceptionNote?: string;
  runningBalanceINR: number;
  recordedBy: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}


// ===== PHASE 54: RETAILFLOW ORDER DESK & HOME DELIVERY =====

export type RetailOrderStatus =
  | 'RECEIVED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'CANCELLED';

export type RetailOrderSource =
  | 'WHATSAPP_PASTE'
  | 'ANDROID_SHARE'
  | 'CATALOGUE_LINK'
  | 'PHONE_CALL'
  | 'REPEAT_ORDER';

export interface RetailOrderLineItem {
  skuId: string;
  skuName: string;
  qty: number;
  unit: string;
  unitPriceINR: number;
  lineTotalINR: number;
  status: 'OK' | 'OUT_OF_STOCK' | 'SUBSTITUTED';
  substituteSkuId?: string;
  substituteSkuName?: string;
  substituteUnitPriceINR?: number;
  note?: string;
  rawParsedLine?: string;
}

export interface RetailOrderAttachment {
  id: string;
  kind: 'PHOTO' | 'VOICE_NOTE';
  label: string;
  mimeType: string;
  dataUrl: string;
  createdAt: string;
}

export interface RetailOrder {
  id: string;
  orderNumber: string;
  outletId: string;
  date: string; // YYYY-MM-DD IST
  createdAt: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  areaName?: string;
  timeSlot?: string;
  source: RetailOrderSource;
  rawMessage?: string;
  lines: RetailOrderLineItem[];
  unmatchedLines: string[];
  subtotalINR: number;
  deliveryChargeINR: number;
  grandTotalINR: number;
  status: RetailOrderStatus;
  attachments: RetailOrderAttachment[];
  linkedBillId?: string;
  linkedBillNumber?: string;
  linkedDeliveryId?: string;
  notes?: string;
  createdBy: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailParserCorrection {
  phrase: string; // normalized lowercase customer phrase
  skuId: string;
  skuName: string;
  savedAt: string;
}

export interface RetailPublicCatalogueItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  priceINR: number;
  mrpINR: number;
}

export interface RetailPublicCataloguePayload {
  shopName: string;
  whatsappPhone: string;
  minOrderINR: number;
  items: RetailPublicCatalogueItem[];
}

export interface RetailDeliveryAreaRule {
  id: string;
  areaName: string;
  minOrderINR: number;
  chargeINR: number;
  freeDeliveryAboveINR: number;
}

export interface RetailDeliveryTimeSlot {
  id: string;
  label: string;
  startHHMM: string;
  endHHMM: string;
}

export interface RetailDeliveryLineOutcome {
  skuId: string;
  skuName: string;
  orderedQty: number;
  deliveredQty: number;
  rejectedQty: number;
  unitPriceINR: number;
  rejectionReason?: string;
}

export type RetailDeliveryStatus =
  | 'ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'PARTIAL_DELIVERED'
  | 'FAILED'
  | 'CANCELLED';

export type RetailDeliveryReconciliationStatus =
  | 'PENDING'
  | 'MATCHED_BILL_AND_PAYMENT'
  | 'SHORT_PAID'
  | 'CASH_HANDED_OVER';

export interface RetailDelivery {
  id: string;
  deliveryNumber: string;
  outletId: string;
  orderId: string;
  orderNumber: string;
  billId: string;
  billNumber: string;
  paymentId?: string;
  sequenceNo: number;
  date: string;
  timeSlot: string;
  areaName: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  assignedBoyUid: string;
  assignedBoyName: string;
  lines: RetailDeliveryLineOutcome[];
  originalBillAmountINR: number;
  deliveryChargeINR: number;
  adjustedPayableINR: number;
  collectedAmountINR: number;
  paymentMode?: 'CASH' | 'UPI' | 'KHATA';
  upiBankMatchStatus?: 'UNCONFIRMED' | 'MATCHED';
  status: RetailDeliveryStatus;
  podPhotoDataUrl?: string;
  podSignatureDataUrl?: string;
  failureReason?: string;
  reconciliationStatus: RetailDeliveryReconciliationStatus;
  handoverId?: string;
  updatedAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailDeliveryCashHandover {
  id: string;
  date: string;
  createdAt: string;
  deliveryBoyUid: string;
  deliveryBoyName: string;
  deliveryIds: string[];
  expectedCashINR: number;
  handedOverCashINR: number;
  varianceINR: number;
  receivedByManager: string;
  note?: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}


// ===== PHASE 55: RETAILFLOW PURCHASES, SCAN PURCHASE BILL (OCR) & STOCK CONTROL =====

export interface RetailSupplier {
  id: string;
  name: string;
  phone: string;
  gstin?: string;
  stateCode?: string;
  creditDays: number;
  leadTimeDays: number;
  address?: string;
  active: boolean;
  createdAt: string;
}

export interface RetailPurchaseLine {
  skuId: string;
  skuName: string;
  hsnCode: string;
  billedQty: number;
  freeQty: number; // Free goods / scheme qty
  receivedGoodQty: number;
  shortQty: number;
  damagedQty: number;
  unitRate: number; // Purchase rate before trade discount
  tradeDiscountPercent: number;
  gstRate: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  mrp: number;
  previousPurchaseRate?: number;
  rateChangeINR?: number;
  rateChangePercent?: number;
  previousMrp?: number;
  mrpChanged?: boolean;
  currentSellingPrice?: number;
  marginOnCurrentPricePercent?: number;
  suggestedNewSellingPrice?: number;
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
  shelfCode?: string;
}

export interface RetailPurchaseBill {
  id: string;
  supplierInvoiceNo: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  outletId: string;
  invoiceDate: string; // YYYY-MM-DD IST
  dueDate: string;     // YYYY-MM-DD IST
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  lines: RetailPurchaseLine[];
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  grandTotal: number;
  debitNoteDeductionINR: number;
  netPayableINR: number;
  amountPaidINR: number;
  balanceDueINR: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  scanVerified?: boolean;
  scanSource?: PurchaseBillExtractorSource;
  irn?: string;
  linkedDebitNoteId?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailPurchaseDebitNote {
  id: string;
  debitNoteNumber: string;
  purchaseBillId: string;
  supplierInvoiceNo: string;
  supplierId: string;
  supplierName: string;
  date: string;
  reason: 'SHORT_RECEIPT' | 'DAMAGED_ON_ARRIVAL' | 'RATE_DIFFERENCE';
  items: Array<{
    skuId: string;
    skuName: string;
    shortQty: number;
    damagedQty: number;
    unitRate: number;
    taxableAmount: number;
    gstAmount: number;
    totalAmount: number;
  }>;
  totalDebitINR: number;
  notes?: string;
  createdBy: string;
  createdAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailExpiryDamageReturn {
  id: string;
  returnNumber: string;
  supplierId: string;
  supplierName: string;
  outletId: string;
  date: string;
  kind: 'EXPIRY' | 'DAMAGE';
  items: Array<{
    skuId: string;
    skuName: string;
    batchNumber?: string;
    expiryDate?: string;
    qty: number;
    unitCostINR: number;
    totalValueINR: number;
  }>;
  totalReturnValueINR: number;
  creditNoteStatus: 'PENDING_CN' | 'CN_RECEIVED' | 'ADJUSTED';
  supplierCreditNoteNo?: string;
  creditNoteAmountINR?: number;
  receivedDate?: string;
  createdBy: string;
  createdAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailSupplierPayment {
  id: string;
  voucherNumber: string;
  supplierId: string;
  supplierName: string;
  date: string;
  amountINR: number;
  mode: 'CASH' | 'UPI' | 'CHEQUE';
  referenceNo?: string;
  chequeNumber?: string;
  chequeDate?: string;
  matchedBillIds: string[];
  unallocatedINR: number;
  recordedBy: string;
  createdAt: string;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED';
}

export interface RetailSupplierPriceHistoryPoint {
  date: string;
  supplierId: string;
  supplierName: string;
  invoiceNo: string;
  skuId: string;
  skuName: string;
  unitRate: number;
  tradeDiscountPercent: number;
  effectiveUnitCost: number;
  mrp: number;
}

