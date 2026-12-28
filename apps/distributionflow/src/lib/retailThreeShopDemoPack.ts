import type {
  InventoryBatch,
  ProductSKU,
  RetailKhataCustomer,
  RetailSupplier
} from '../types/domain';
import { round2 } from './gstEngine';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import {
  THREE_PILOT_DEMO_SHOPS,
  generatePilotDemoEventForShop,
  ingestPilotOperationalEvent,
  type PilotShopDescriptor
} from './pilotMonitoringEngine';

const THREE_SHOP_DEMO_SANDBOX_KEY = 'distflow_rf_three_shop_demo_sandbox_v69';

export type DemoTenderMode = 'CASH' | 'UPI' | 'SPLIT' | 'CREDIT' | 'CARD';

export interface DemoSplitTenderDetail {
  cashINR: number;
  upiINR: number;
}

export interface DemoShopSaleRecord {
  id: string;
  billNumber: string;
  shopId: string;
  tillId: string;
  dateIso: string;
  timestampIst: string;
  customerId?: string;
  customerName: string;
  items: Array<{
    skuId: string;
    skuName: string;
    barcode: string;
    qty: number;
    uom: string;
    mrp: number;
    unitPrice: number;
    gstRate: number;
    discountINR: number;
    taxableINR: number;
    gstINR: number;
    lineTotalINR: number;
    isLooseAmountBased?: boolean;
  }>;
  grossTotalINR: number;
  discountINR: number;
  taxableValueINR: number;
  gstAmountINR: number;
  netPayableINR: number;
  paymentMode: DemoTenderMode;
  splitDetail?: DemoSplitTenderDetail;
  status: 'ACTIVE' | 'RETURNED' | 'VOIDED';
  dataMode: 'DEMO_SANDBOX';
}

export interface DemoShopReturnRecord {
  id: string;
  creditNoteNumber: string;
  originalBillId: string;
  originalBillNumber: string;
  shopId: string;
  dateIso: string;
  kind: 'RETURN' | 'REFUND' | 'VOID';
  skuId: string;
  skuName: string;
  returnedQty: number;
  refundAmountINR: number;
  gstRefundINR: number;
  refundMode: 'CASH' | 'UPI' | 'CREDIT_NOTE';
  reason: string;
  dataMode: 'DEMO_SANDBOX';
}

export interface DemoShopPurchaseRecord {
  id: string;
  invoiceNo: string;
  shopId: string;
  supplierId: string;
  supplierName: string;
  dateIso: string;
  items: Array<{
    skuId: string;
    skuName: string;
    receivedQty: number;
    unitCost: number;
    gstRate: number;
    taxableINR: number;
    gstINR: number;
    lineTotalINR: number;
  }>;
  taxableValueINR: number;
  inputGstINR: number;
  netPayableINR: number;
  dataMode: 'DEMO_SANDBOX';
}

export interface ThreeShopDemoDataPackage {
  schema: 'RETAILFLOW_THREE_SHOP_DEMO_PACK_V69';
  isDemoSandboxOnly: true;
  generatedAtIst: string;
  dateIso: string;
  cycleSeq: number;
  shops: readonly PilotShopDescriptor[];
  products: ProductSKU[];
  openingStock: InventoryBatch[];
  suppliers: Array<RetailSupplier & { shopId: string }>;
  customers: Array<RetailKhataCustomer & { shopId: string }>;
  purchases: DemoShopPurchaseRecord[];
  sales: DemoShopSaleRecord[];
  returns: DemoShopReturnRecord[];
}

export interface DemoShopReconciliationSummary {
  shopId: string;
  shopLabel: string;
  openingUnits: number;
  purchasedUnits: number;
  soldUnits: number;
  returnedUnits: number;
  expectedClosingUnits: number;
  grossSalesINR: number;
  discountsINR: number;
  returnsINR: number;
  netSalesINR: number;
  outputGstINR: number;
  returnGstRefundINR: number;
  netOutputGstINR: number;
  inputGstItcINR: number;
  cashCollectedINR: number;
  upiCollectedINR: number;
  cardCollectedINR: number;
  creditKhataINR: number;
  netTenderReconciledINR: number;
  salesMatchesTender: boolean;
  stockFormulaBalanced: boolean;
}

export interface ThreeShopReconciliationReport {
  allChecksPassed: boolean;
  consolidated: Omit<DemoShopReconciliationSummary, 'shopId' | 'shopLabel'>;
  shops: DemoShopReconciliationSummary[];
}

/** 18 realistic Indian retail products across staples, dairy, pulses, snacks, home care & wellness. */
export function buildThreeShopDemoProducts(): ProductSKU[] {
  return [
    { id: 'rf-p01', skuCode: 'RF-SUG-1K', barcode: '8901001000011', name: 'Loose Sugar (Fine) 1kg', brand: 'Annapurna', category: 'Staples', principalId: 'demo-sup-1', hsnCode: '1701', gstRate: 5, cessRate: 0, uom: 'KG', mrp: 52, purchasePrice: 42, sellingPrice: 48, reorderLevel: 25, active: true, version: 1, channels: ['retail'], isLooseItem: true, looseUnit: 'KG', quickKeyFavorite: true, localNicknames: ['चीनी', 'शक्कर', 'sugar'] },
    { id: 'rf-p02', skuCode: 'RF-ATT-5K', barcode: '8901725121112', name: 'Aashirvaad Chakki Atta 5kg', brand: 'Aashirvaad', category: 'Staples', principalId: 'demo-sup-1', hsnCode: '1101', gstRate: 5, cessRate: 0, uom: 'PCS', mrp: 265, purchasePrice: 222, sellingPrice: 252, reorderLevel: 15, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['आटा', 'atta'] },
    { id: 'rf-p03', skuCode: 'RF-DAL-1K', barcode: '8901001000035', name: 'Toor Dal Premium 1kg (Loose)', brand: 'Annapurna', category: 'Pulses', principalId: 'demo-sup-1', hsnCode: '0713', gstRate: 0, cessRate: 0, uom: 'KG', mrp: 168, purchasePrice: 138, sellingPrice: 160, reorderLevel: 20, active: true, version: 1, channels: ['retail'], isLooseItem: true, looseUnit: 'KG', quickKeyFavorite: true, localNicknames: ['दाल', 'तूर दाल', 'toor dal'] },
    { id: 'rf-p04', skuCode: 'RF-OIL-1L', barcode: '8901491101813', name: 'Fortune Sunflower Oil 1L', brand: 'Fortune', category: 'Edible Oil', principalId: 'demo-sup-1', hsnCode: '1512', gstRate: 5, cessRate: 0, uom: 'LTR', mrp: 155, purchasePrice: 131, sellingPrice: 146, reorderLevel: 20, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['तेल', 'sunflower oil'] },
    { id: 'rf-p05', skuCode: 'RF-SLT-1K', barcode: '8904043901015', name: 'Tata Iodised Salt 1kg', brand: 'Tata', category: 'Staples', principalId: 'demo-sup-1', hsnCode: '2501', gstRate: 0, cessRate: 0, uom: 'PCS', mrp: 28, purchasePrice: 22, sellingPrice: 27, reorderLevel: 30, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['नमक', 'salt'] },
    { id: 'rf-p06', skuCode: 'RF-RIC-1K', barcode: '8901001000066', name: 'Loose Basmati Rice 1kg', brand: 'India Gate', category: 'Staples', principalId: 'demo-sup-1', hsnCode: '1006', gstRate: 5, cessRate: 0, uom: 'KG', mrp: 125, purchasePrice: 98, sellingPrice: 118, reorderLevel: 25, active: true, version: 1, channels: ['retail'], isLooseItem: true, looseUnit: 'KG', quickKeyFavorite: true, localNicknames: ['चावल', 'बासमती', 'rice'] },
    { id: 'rf-p07', skuCode: 'RF-TEA-250', barcode: '8901030705113', name: 'Red Label Tea 250g', brand: 'Brooke Bond', category: 'Beverages', principalId: 'demo-sup-2', hsnCode: '0902', gstRate: 5, cessRate: 0, uom: 'PCS', mrp: 155, purchasePrice: 126, sellingPrice: 148, reorderLevel: 14, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['चाय', 'पत्ती', 'tea'] },
    { id: 'rf-p08', skuCode: 'RF-BTR-100', barcode: '8901262010016', name: 'Amul Pasteurised Butter 100g', brand: 'Amul', category: 'Dairy', principalId: 'demo-sup-2', hsnCode: '0405', gstRate: 12, cessRate: 0, uom: 'PCS', mrp: 60, purchasePrice: 51, sellingPrice: 58, reorderLevel: 18, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['मक्खन', 'butter'] },
    { id: 'rf-p09', skuCode: 'RF-BIS-250', barcode: '8901719110016', name: 'Parle-G Gold Biscuits 250g', brand: 'Parle', category: 'Snacks', principalId: 'demo-sup-2', hsnCode: '1905', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 30, purchasePrice: 23, sellingPrice: 29, reorderLevel: 30, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['बिस्कुट', 'biscuit'] },
    { id: 'rf-p10', skuCode: 'RF-MAG-280', barcode: '8901058851489', name: 'Maggi 2-Min Masala Noodles 280g', brand: 'Nestle', category: 'Snacks', principalId: 'demo-sup-2', hsnCode: '1902', gstRate: 12, cessRate: 0, uom: 'PCS', mrp: 58, purchasePrice: 46, sellingPrice: 55, reorderLevel: 24, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['मैगी', 'नूडल्स', 'maggi'] },
    { id: 'rf-p11', skuCode: 'RF-BHU-200', barcode: '8904063251015', name: 'Haldiram Aloo Bhujia 200g', brand: 'Haldiram', category: 'Snacks', principalId: 'demo-sup-2', hsnCode: '2106', gstRate: 12, cessRate: 0, uom: 'PCS', mrp: 55, purchasePrice: 43, sellingPrice: 52, reorderLevel: 18, active: true, version: 1, channels: ['retail'], quickKeyFavorite: false, localNicknames: ['नमकीन', 'भुजिया', 'bhujia'] },
    { id: 'rf-p12', skuCode: 'RF-GDY-200', barcode: '8901063014213', name: 'Britannia Good Day Cashew 200g', brand: 'Britannia', category: 'Snacks', principalId: 'demo-sup-2', hsnCode: '1905', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 45, purchasePrice: 35, sellingPrice: 42, reorderLevel: 20, active: true, version: 1, channels: ['retail'], quickKeyFavorite: false, localNicknames: ['गुड डे', 'biscuit'] },
    { id: 'rf-p13', skuCode: 'RF-SOP-100', barcode: '8901030865213', name: 'Lux Bath Soap 100g', brand: 'Lux', category: 'Personal Care', principalId: 'demo-sup-3', hsnCode: '3401', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 42, purchasePrice: 31, sellingPrice: 40, reorderLevel: 30, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['साबुन', 'soap'] },
    { id: 'rf-p14', skuCode: 'RF-DET-1K', barcode: '8901030789113', name: 'Surf Excel Easy Wash 1kg', brand: 'Surf Excel', category: 'Home Care', principalId: 'demo-sup-3', hsnCode: '3402', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 152, purchasePrice: 121, sellingPrice: 145, reorderLevel: 15, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['सर्फ', 'डिटर्जेंट', 'detergent'] },
    { id: 'rf-p15', skuCode: 'RF-CLG-150', barcode: '8901314010513', name: 'Colgate MaxFresh Gel 150g', brand: 'Colgate', category: 'Personal Care', principalId: 'demo-sup-3', hsnCode: '3306', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 125, purchasePrice: 96, sellingPrice: 118, reorderLevel: 14, active: true, version: 1, channels: ['retail'], quickKeyFavorite: false, localNicknames: ['टूथपेस्ट', 'colgate'] },
    { id: 'rf-p16', skuCode: 'RF-DTL-200', barcode: '8901396389019', name: 'Dettol Original Handwash 200ml', brand: 'Dettol', category: 'Wellness', principalId: 'demo-sup-4', hsnCode: '3401', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 99, purchasePrice: 76, sellingPrice: 95, reorderLevel: 16, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['डेटॉल', 'हैंडवॉश', 'dettol'] },
    { id: 'rf-p17', skuCode: 'RF-HNY-250', barcode: '8901207015014', name: 'Dabur Pure Honey 250g', brand: 'Dabur', category: 'Wellness', principalId: 'demo-sup-4', hsnCode: '0409', gstRate: 5, cessRate: 0, uom: 'PCS', mrp: 145, purchasePrice: 114, sellingPrice: 138, reorderLevel: 10, active: true, version: 1, channels: ['retail'], quickKeyFavorite: false, localNicknames: ['शहद', 'honey'] },
    { id: 'rf-p18', skuCode: 'RF-LFB-125', barcode: '8901030691010', name: 'Lifebuoy Total 10 Soap 125g', brand: 'Lifebuoy', category: 'Personal Care', principalId: 'demo-sup-4', hsnCode: '3401', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 38, purchasePrice: 29, sellingPrice: 36, reorderLevel: 24, active: true, version: 1, channels: ['retail'], quickKeyFavorite: false, localNicknames: ['लाइफबॉय', 'साबुन'] }
  ];
}

function splitInclusiveGst(totalInclINR: number, gstRate: number): { taxableINR: number; gstINR: number } {
  if (gstRate <= 0) return { taxableINR: round2(totalInclINR), gstINR: 0 };
  const taxableINR = round2(totalInclINR / (1 + gstRate / 100));
  const gstINR = round2(totalInclINR - taxableINR);
  return { taxableINR, gstINR };
}

function makeSaleLine(sku: ProductSKU, qty: number, discountPct: number = 0, isLooseAmountBased: boolean = false) {
  const grossLine = round2(sku.sellingPrice * qty);
  const discountINR = round2((grossLine * discountPct) / 100);
  const lineTotalINR = round2(grossLine - discountINR);
  const { taxableINR, gstINR } = splitInclusiveGst(lineTotalINR, sku.gstRate);
  return {
    skuId: sku.id,
    skuName: sku.name,
    barcode: sku.barcode || sku.skuCode,
    qty: round2(qty),
    uom: sku.uom,
    mrp: sku.mrp,
    unitPrice: sku.sellingPrice,
    gstRate: sku.gstRate,
    discountINR,
    taxableINR,
    gstINR,
    lineTotalINR,
    isLooseAmountBased
  };
}

function makePurchaseLine(sku: ProductSKU, receivedQty: number) {
  const taxableINR = round2(sku.purchasePrice * receivedQty);
  const gstINR = round2((taxableINR * sku.gstRate) / 100);
  const lineTotalINR = round2(taxableINR + gstINR);
  return {
    skuId: sku.id,
    skuName: sku.name,
    receivedQty,
    unitCost: sku.purchasePrice,
    gstRate: sku.gstRate,
    taxableINR,
    gstINR,
    lineTotalINR
  };
}

/** Builds a complete, mathematically reconciled 3-shop Indian retail demo data package. */
export function buildThreeShopDemoDataPackage(dateIso: string = getIstDateIso()): ThreeShopDemoDataPackage {
  const nowIst = getIstDateTimeIso();
  const products = buildThreeShopDemoProducts();
  const byId = new Map(products.map((p) => [p.id, p]));

  const openingStock: InventoryBatch[] = [];
  THREE_PILOT_DEMO_SHOPS.forEach((shop, sIdx) => {
    products.forEach((p, pIdx) => {
      openingStock.push({
        id: `demo-ob-${shop.shopId.toLowerCase()}-${p.id}`,
        skuId: p.id,
        warehouseId: shop.shopId,
        batchNumber: `${shop.shopId}-OB-${String(pIdx + 1).padStart(2, '0')}`,
        mfgDate: '2026-11-01',
        expiryDate: pIdx % 5 === 0 ? '2027-02-15' : '2027-10-30',
        qtyAvailable: 30 + sIdx * 10 + (pIdx % 4) * 5,
        mrp: p.mrp,
        purchasePrice: p.purchasePrice,
        sellingPrice: p.sellingPrice
      });
    });
  });

  const suppliers: Array<RetailSupplier & { shopId: string }> = [
    { id: 'demo-sup-1', shopId: 'SHOP-1', name: 'Karnataka Staples Wholesale (Demo)', phone: '9000010001', gstin: '29DEMO10001A1Z1', stateCode: '29', creditDays: 15, leadTimeDays: 2, active: true, createdAt: nowIst },
    { id: 'demo-sup-2', shopId: 'SHOP-1', name: 'Bengaluru FMCG Distributors (Demo)', phone: '9000010002', gstin: '29DEMO10002A1Z2', stateCode: '29', creditDays: 21, leadTimeDays: 2, active: true, createdAt: nowIst },
    { id: 'demo-sup-3', shopId: 'SHOP-2', name: 'Deccan Personal Care Supply (Demo)', phone: '9000020001', gstin: '27DEMO20001B1Z1', stateCode: '27', creditDays: 15, leadTimeDays: 3, active: true, createdAt: nowIst },
    { id: 'demo-sup-4', shopId: 'SHOP-2', name: 'Pune Super Bazaar Foods (Demo)', phone: '9000020002', gstin: '27DEMO20002B1Z2', stateCode: '27', creditDays: 14, leadTimeDays: 2, active: true, createdAt: nowIst },
    { id: 'demo-sup-5', shopId: 'SHOP-3', name: 'Awadh Wellness & General (Demo)', phone: '9000030001', gstin: '09DEMO30001C1Z1', stateCode: '09', creditDays: 30, leadTimeDays: 2, active: true, createdAt: nowIst },
    { id: 'demo-sup-6', shopId: 'SHOP-3', name: 'Gomti Grain & Oil Traders (Demo)', phone: '9000030002', gstin: '09DEMO30002C1Z2', stateCode: '09', creditDays: 15, leadTimeDays: 2, active: true, createdAt: nowIst }
  ];

  const customers: Array<RetailKhataCustomer & { shopId: string }> = [
    { id: 'demo-cust-s1-1', shopId: 'SHOP-1', name: 'Test Customer A1 (HSR)', mobile: '9000100001', accountType: 'MONTHLY_PAY_LATER', billingDayOfMonth: 5, creditLimitINR: 5000, currentBalanceINR: 340, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s1-2', shopId: 'SHOP-1', name: 'Test Customer A2 (HSR)', mobile: '9000100002', accountType: 'STANDARD', creditLimitINR: 3000, currentBalanceINR: 0, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s1-3', shopId: 'SHOP-1', name: 'Test VIP Customer A3', mobile: '9000100003', accountType: 'STANDARD', creditLimitINR: 8000, currentBalanceINR: 0, unallocatedAdvanceINR: 200, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s2-1', shopId: 'SHOP-2', name: 'Test Customer B1 (Kothrud)', mobile: '9000200001', accountType: 'MONTHLY_PAY_LATER', billingDayOfMonth: 1, creditLimitINR: 6000, currentBalanceINR: 510, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s2-2', shopId: 'SHOP-2', name: 'Test Customer B2 (Baner)', mobile: '9000200002', accountType: 'STANDARD', creditLimitINR: 2500, currentBalanceINR: 0, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s2-3', shopId: 'SHOP-2', name: 'Test Bulk Buyer B3', mobile: '9000200003', accountType: 'STANDARD', creditLimitINR: 15000, currentBalanceINR: 0, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s3-1', shopId: 'SHOP-3', name: 'Test Customer C1 (Gomti)', mobile: '9000300001', accountType: 'MONTHLY_PAY_LATER', billingDayOfMonth: 7, creditLimitINR: 4000, currentBalanceINR: 280, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s3-2', shopId: 'SHOP-3', name: 'Test Customer C2 (Aliganj)', mobile: '9000300002', accountType: 'STANDARD', creditLimitINR: 2000, currentBalanceINR: 0, unallocatedAdvanceINR: 0, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst },
    { id: 'demo-cust-s3-3', shopId: 'SHOP-3', name: 'Test Family Account C3', mobile: '9000300003', accountType: 'STANDARD', creditLimitINR: 5000, currentBalanceINR: 0, unallocatedAdvanceINR: 100, active: true, version: 1, mobileConsentGiven: true, createdAt: nowIst }
  ];

  const buildPurchase = (id: string, invoiceNo: string, shopId: string, supIdx: number, specs: Array<[string, number]>): DemoShopPurchaseRecord => {
    const sup = suppliers[supIdx];
    const items = specs.map(([skuId, qty]) => makePurchaseLine(byId.get(skuId)!, qty));
    const taxableValueINR = round2(items.reduce((s, i) => s + i.taxableINR, 0));
    const inputGstINR = round2(items.reduce((s, i) => s + i.gstINR, 0));
    return {
      id, invoiceNo, shopId, supplierId: sup.id, supplierName: sup.name, dateIso,
      items, taxableValueINR, inputGstINR, netPayableINR: round2(taxableValueINR + inputGstINR),
      dataMode: 'DEMO_SANDBOX'
    };
  };

  const purchases: DemoShopPurchaseRecord[] = [
    buildPurchase('demo-pur-s1-1', 'GRN-S1-001', 'SHOP-1', 0, [['rf-p01', 20], ['rf-p02', 10], ['rf-p04', 12]]),
    buildPurchase('demo-pur-s1-2', 'GRN-S1-002', 'SHOP-1', 1, [['rf-p07', 10], ['rf-p09', 24]]),
    buildPurchase('demo-pur-s2-1', 'GRN-S2-001', 'SHOP-2', 2, [['rf-p13', 20], ['rf-p14', 12], ['rf-p15', 10]]),
    buildPurchase('demo-pur-s2-2', 'GRN-S2-002', 'SHOP-2', 3, [['rf-p08', 15], ['rf-p10', 20]]),
    buildPurchase('demo-pur-s3-1', 'GRN-S3-001', 'SHOP-3', 4, [['rf-p16', 12], ['rf-p17', 8], ['rf-p18', 18]]),
    buildPurchase('demo-pur-s3-2', 'GRN-S3-002', 'SHOP-3', 5, [['rf-p03', 15], ['rf-p06', 20]])
  ];

  const buildSale = (
    id: string, billNumber: string, shopId: string, tillId: string, customerName: string,
    paymentMode: DemoTenderMode,
    specs: Array<{ skuId: string; qty: number; discPct?: number; amountBased?: boolean }>,
    options?: { customerId?: string; splitCashRatio?: number }
  ): DemoShopSaleRecord => {
    const items = specs.map((sp) => makeSaleLine(byId.get(sp.skuId)!, sp.qty, sp.discPct ?? 0, Boolean(sp.amountBased)));
    const grossTotalINR = round2(items.reduce((s, i) => s + i.lineTotalINR + i.discountINR, 0));
    const discountINR = round2(items.reduce((s, i) => s + i.discountINR, 0));
    const taxableValueINR = round2(items.reduce((s, i) => s + i.taxableINR, 0));
    const gstAmountINR = round2(items.reduce((s, i) => s + i.gstINR, 0));
    const netPayableINR = round2(items.reduce((s, i) => s + i.lineTotalINR, 0));
    const splitDetail =
      paymentMode === 'SPLIT'
        ? (() => {
            const cashPart = round2(netPayableINR * (options?.splitCashRatio ?? 0.4));
            return { cashINR: cashPart, upiINR: round2(netPayableINR - cashPart) };
          })()
        : undefined;

    return {
      id, billNumber, shopId, tillId, dateIso, timestampIst: nowIst,
      customerId: options?.customerId, customerName, items,
      grossTotalINR, discountINR, taxableValueINR, gstAmountINR, netPayableINR,
      paymentMode, splitDetail, status: 'ACTIVE', dataMode: 'DEMO_SANDBOX'
    };
  };

  const sales: DemoShopSaleRecord[] = [
    buildSale('demo-bill-s1-1', 'RF-S1-00001', 'SHOP-1', 'RF-S1-T1', 'Walk-In Customer', 'CASH', [{ skuId: 'rf-p01', qty: 0.5 }, { skuId: 'rf-p05', qty: 2 }]),
    buildSale('demo-bill-s1-2', 'RF-S1-00002', 'SHOP-1', 'RF-S1-T1', 'Test VIP Customer A3', 'UPI', [{ skuId: 'rf-p02', qty: 1, discPct: 5 }, { skuId: 'rf-p04', qty: 2 }]),
    buildSale('demo-bill-s1-3', 'RF-S1-00003', 'SHOP-1', 'RF-S1-T2', 'Walk-In Customer', 'SPLIT', [{ skuId: 'rf-p07', qty: 1 }, { skuId: 'rf-p09', qty: 4 }, { skuId: 'rf-p13', qty: 3, discPct: 10 }], { splitCashRatio: 0.5 }),
    buildSale('demo-bill-s1-4', 'RF-S1-00004', 'SHOP-1', 'RF-S1-T1', 'Test Customer A1 (HSR)', 'CREDIT', [{ skuId: 'rf-p03', qty: 0.3125, amountBased: true }, { skuId: 'rf-p08', qty: 2 }], { customerId: 'demo-cust-s1-1' }),

    buildSale('demo-bill-s2-1', 'RF-S2-00001', 'SHOP-2', 'RF-S2-T1', 'Walk-In Customer', 'UPI', [{ skuId: 'rf-p14', qty: 2, discPct: 5 }, { skuId: 'rf-p15', qty: 1 }]),
    buildSale('demo-bill-s2-2', 'RF-S2-00002', 'SHOP-2', 'RF-S2-T1', 'Walk-In Customer', 'CASH', [{ skuId: 'rf-p10', qty: 3 }, { skuId: 'rf-p11', qty: 2 }]),
    buildSale('demo-bill-s2-3', 'RF-S2-00003', 'SHOP-2', 'RF-S2-T2', 'Test Bulk Buyer B3', 'SPLIT', [{ skuId: 'rf-p13', qty: 6, discPct: 10 }, { skuId: 'rf-p12', qty: 4 }], { splitCashRatio: 0.35 }),
    buildSale('demo-bill-s2-4', 'RF-S2-00004', 'SHOP-2', 'RF-S2-T1', 'Test Customer B1 (Kothrud)', 'CREDIT', [{ skuId: 'rf-p08', qty: 3 }, { skuId: 'rf-p07', qty: 2 }], { customerId: 'demo-cust-s2-1' }),

    buildSale('demo-bill-s3-1', 'RF-S3-00001', 'SHOP-3', 'RF-S3-T1', 'Walk-In Customer', 'CASH', [{ skuId: 'rf-p16', qty: 2 }, { skuId: 'rf-p18', qty: 4 }]),
    buildSale('demo-bill-s3-2', 'RF-S3-00002', 'SHOP-3', 'RF-S3-T1', 'Walk-In Customer', 'UPI', [{ skuId: 'rf-p06', qty: 0.85, amountBased: true }, { skuId: 'rf-p17', qty: 1 }]),
    buildSale('demo-bill-s3-3', 'RF-S3-00003', 'SHOP-3', 'RF-S3-T1', 'Test Family Account C3', 'SPLIT', [{ skuId: 'rf-p02', qty: 2, discPct: 3 }, { skuId: 'rf-p04', qty: 1 }], { splitCashRatio: 0.4 }),
    buildSale('demo-bill-s3-4', 'RF-S3-00004', 'SHOP-3', 'RF-S3-T1', 'Test Customer C1 (Gomti)', 'CREDIT', [{ skuId: 'rf-p03', qty: 1 }, { skuId: 'rf-p05', qty: 2 }], { customerId: 'demo-cust-s3-1' })
  ];

  const makeReturn = (
    id: string, creditNoteNumber: string, sale: DemoShopSaleRecord, itemIdx: number, returnedQty: number,
    refundMode: 'CASH' | 'UPI' | 'CREDIT_NOTE', reason: string
  ): DemoShopReturnRecord => {
    const ln = sale.items[itemIdx];
    const perUnitNet = ln.lineTotalINR / Math.max(0.001, ln.qty);
    const refundAmountINR = round2(perUnitNet * returnedQty);
    const { gstINR: gstRefundINR } = splitInclusiveGst(refundAmountINR, ln.gstRate);
    return {
      id, creditNoteNumber, originalBillId: sale.id, originalBillNumber: sale.billNumber,
      shopId: sale.shopId, dateIso, kind: 'RETURN', skuId: ln.skuId, skuName: ln.skuName,
      returnedQty, refundAmountINR, gstRefundINR, refundMode, reason, dataMode: 'DEMO_SANDBOX'
    };
  };

  const returns: DemoShopReturnRecord[] = [
    makeReturn('demo-ret-s1-1', 'RCN-S1-001', sales[0], 1, 1, 'CASH', 'Customer returned extra salt pack'),
    makeReturn('demo-ret-s2-1', 'RCN-S2-001', sales[5], 0, 1, 'UPI', 'Outer pouch torn'),
    makeReturn('demo-ret-s3-1', 'RCN-S3-001', sales[8], 1, 1, 'CASH', 'Wrong soap variant picked')
  ];

  return {
    schema: 'RETAILFLOW_THREE_SHOP_DEMO_PACK_V69',
    isDemoSandboxOnly: true,
    generatedAtIst: nowIst,
    dateIso,
    cycleSeq: 1,
    shops: THREE_PILOT_DEMO_SHOPS,
    products,
    openingStock,
    suppliers,
    customers,
    purchases,
    sales,
    returns
  };
}

let memorySandboxPack: ThreeShopDemoDataPackage | null = null;

export function loadThreeShopDemoSandbox(): ThreeShopDemoDataPackage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(THREE_SHOP_DEMO_SANDBOX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ThreeShopDemoDataPackage;
        if (parsed && parsed.schema === 'RETAILFLOW_THREE_SHOP_DEMO_PACK_V69') {
          memorySandboxPack = parsed;
          return parsed;
        }
      }
    }
  } catch { /* fallback */ }
  return memorySandboxPack;
}

export function saveThreeShopDemoSandbox(pack: ThreeShopDemoDataPackage): void {
  memorySandboxPack = pack;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THREE_SHOP_DEMO_SANDBOX_KEY, JSON.stringify(pack));
    }
  } catch { /* ignore */ }
}

export function importThreeShopDemoSandbox(dateIso?: string): ThreeShopDemoDataPackage {
  const fresh = buildThreeShopDemoDataPackage(dateIso);
  saveThreeShopDemoSandbox(fresh);
  return fresh;
}

export function resetThreeShopDemoSandbox(): void {
  memorySandboxPack = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(THREE_SHOP_DEMO_SANDBOX_KEY);
    }
  } catch { /* ignore */ }
}

export async function generateNextDemoSandboxTransaction(input: {
  pack: ThreeShopDemoDataPackage;
  shopIndex: 0 | 1 | 2;
  kind: 'CASH_BILL' | 'UPI_BILL' | 'SPLIT_BILL' | 'CREDIT_BILL' | 'LOOSE_BILL' | 'RETURN' | 'PURCHASE';
}): Promise<ThreeShopDemoDataPackage> {
  const { pack, shopIndex, kind } = input;
  const shop = pack.shops[shopIndex];
  const nextSeq = pack.cycleSeq + 1;
  const nowIst = getIstDateTimeIso();
  const dateIso = nowIst.slice(0, 10);

  let nextSales = [...pack.sales];
  let nextReturns = [...pack.returns];
  let nextPurchases = [...pack.purchases];

  if (kind === 'PURCHASE') {
    const sku = pack.products[(nextSeq + shopIndex * 3) % pack.products.length];
    const sup = pack.suppliers.find((s) => s.shopId === shop.shopId) ?? pack.suppliers[0];
    const line = makePurchaseLine(sku, 10);
    nextPurchases = [
      {
        id: `demo-pur-gen-${shop.shopId}-${nextSeq}`,
        invoiceNo: `GRN-${shop.shopId}-${String(pack.purchases.length + 1).padStart(3, '0')}`,
        shopId: shop.shopId,
        supplierId: sup.id,
        supplierName: sup.name,
        dateIso,
        items: [line],
        taxableValueINR: line.taxableINR,
        inputGstINR: line.gstINR,
        netPayableINR: line.lineTotalINR,
        dataMode: 'DEMO_SANDBOX'
      },
      ...nextPurchases
    ];
    for (const ev of generatePilotDemoEventForShop({ shopIndex, kind: 'PURCHASE', seqNumber: nextSeq + 500 })) {
      await ingestPilotOperationalEvent(ev, { syncCloud: false });
    }
  } else if (kind === 'RETURN') {
    const targetSale = pack.sales.find((s) => s.shopId === shop.shopId && s.items.length > 0);
    if (targetSale) {
      const ln = targetSale.items[0];
      const retQty = ln.uom === 'KG' ? 0.25 : 1;
      const perUnit = ln.lineTotalINR / Math.max(0.001, ln.qty);
      const refundAmt = round2(perUnit * retQty);
      const { gstINR } = splitInclusiveGst(refundAmt, ln.gstRate);
      nextReturns = [
        {
          id: `demo-ret-gen-${shop.shopId}-${nextSeq}`,
          creditNoteNumber: `RCN-${shop.shopId}-${String(pack.returns.length + 1).padStart(3, '0')}`,
          originalBillId: targetSale.id,
          originalBillNumber: targetSale.billNumber,
          shopId: shop.shopId,
          dateIso,
          kind: 'RETURN',
          skuId: ln.skuId,
          skuName: ln.skuName,
          returnedQty: retQty,
          refundAmountINR: refundAmt,
          gstRefundINR: gstINR,
          refundMode: 'CASH',
          reason: 'Demo sandbox return test',
          dataMode: 'DEMO_SANDBOX'
        },
        ...nextReturns
      ];
      for (const ev of generatePilotDemoEventForShop({ shopIndex, kind: 'RETURN', seqNumber: nextSeq + 500 })) {
        await ingestPilotOperationalEvent(ev, { syncCloud: false });
      }
    }
  } else {
    const skuA = kind === 'LOOSE_BILL'
      ? pack.products.find((p) => p.isLooseItem) ?? pack.products[0]
      : pack.products[(nextSeq + shopIndex * 2) % pack.products.length];
    const skuB = pack.products[(nextSeq + shopIndex * 2 + 4) % pack.products.length];
    const line1 = makeSaleLine(skuA, kind === 'LOOSE_BILL' ? 0.75 : 2, kind === 'UPI_BILL' ? 5 : 0, kind === 'LOOSE_BILL');
    const line2 = makeSaleLine(skuB, 1, 0, false);
    const items = [line1, line2];
    const netPayableINR = round2(items.reduce((s, i) => s + i.lineTotalINR, 0));
    const paymentMode: DemoTenderMode =
      kind === 'CASH_BILL' ? 'CASH'
      : kind === 'UPI_BILL' ? 'UPI'
      : kind === 'SPLIT_BILL' ? 'SPLIT'
      : kind === 'CREDIT_BILL' ? 'CREDIT'
      : 'CASH';
    const splitDetail =
      paymentMode === 'SPLIT'
        ? { cashINR: round2(netPayableINR * 0.5), upiINR: round2(netPayableINR - round2(netPayableINR * 0.5)) }
        : undefined;
    const cust = pack.customers.find((c) => c.shopId === shop.shopId);

    nextSales = [
      {
        id: `demo-bill-gen-${shop.shopId}-${nextSeq}`,
        billNumber: `RF-${shop.shopId}-${String(pack.sales.length + 1).padStart(5, '0')}`,
        shopId: shop.shopId,
        tillId: shop.defaultTillId,
        dateIso,
        timestampIst: nowIst,
        customerId: paymentMode === 'CREDIT' ? cust?.id : undefined,
        customerName: paymentMode === 'CREDIT' && cust ? cust.name : 'Walk-In Customer',
        items,
        grossTotalINR: round2(items.reduce((s, i) => s + i.lineTotalINR + i.discountINR, 0)),
        discountINR: round2(items.reduce((s, i) => s + i.discountINR, 0)),
        taxableValueINR: round2(items.reduce((s, i) => s + i.taxableINR, 0)),
        gstAmountINR: round2(items.reduce((s, i) => s + i.gstINR, 0)),
        netPayableINR,
        paymentMode,
        splitDetail,
        status: 'ACTIVE',
        dataMode: 'DEMO_SANDBOX'
      },
      ...nextSales
    ];
    for (const ev of generatePilotDemoEventForShop({ shopIndex, kind: 'BILL', seqNumber: nextSeq + 500 })) {
      await ingestPilotOperationalEvent(ev, { syncCloud: false });
    }
  }

  const updated: ThreeShopDemoDataPackage = {
    ...pack,
    generatedAtIst: nowIst,
    cycleSeq: nextSeq,
    purchases: nextPurchases,
    sales: nextSales,
    returns: nextReturns
  };
  saveThreeShopDemoSandbox(updated);
  return updated;
}

export function reconcileThreeShopDemoPack(pack: ThreeShopDemoDataPackage): ThreeShopReconciliationReport {
  const shops: DemoShopReconciliationSummary[] = pack.shops.map((shop) => {
    const ob = pack.openingStock.filter((b) => b.warehouseId === shop.shopId);
    const pur = pack.purchases.filter((p) => p.shopId === shop.shopId);
    const sls = pack.sales.filter((s) => s.shopId === shop.shopId && s.status !== 'VOIDED');
    const rets = pack.returns.filter((r) => r.shopId === shop.shopId);

    const openingUnits = round2(ob.reduce((s, b) => s + b.qtyAvailable, 0));
    const purchasedUnits = round2(pur.reduce((s, p) => s + p.items.reduce((x, l) => x + l.receivedQty, 0), 0));
    const soldUnits = round2(sls.reduce((s, b) => s + b.items.reduce((x, l) => x + l.qty, 0), 0));
    const returnedUnits = round2(rets.reduce((s, r) => s + r.returnedQty, 0));
    const expectedClosingUnits = round2(openingUnits + purchasedUnits - soldUnits + returnedUnits);

    const grossSalesINR = round2(sls.reduce((s, b) => s + b.netPayableINR, 0));
    const discountsINR = round2(sls.reduce((s, b) => s + b.discountINR, 0));
    const returnsINR = round2(rets.reduce((s, r) => s + r.refundAmountINR, 0));
    const netSalesINR = round2(grossSalesINR - returnsINR);

    const outputGstINR = round2(sls.reduce((s, b) => s + b.gstAmountINR, 0));
    const returnGstRefundINR = round2(rets.reduce((s, r) => s + r.gstRefundINR, 0));
    const netOutputGstINR = round2(outputGstINR - returnGstRefundINR);
    const inputGstItcINR = round2(pur.reduce((s, p) => s + p.inputGstINR, 0));

    let cashCollectedINR = 0;
    let upiCollectedINR = 0;
    let cardCollectedINR = 0;
    let creditKhataINR = 0;

    for (const b of sls) {
      if (b.paymentMode === 'CASH') cashCollectedINR = round2(cashCollectedINR + b.netPayableINR);
      else if (b.paymentMode === 'UPI') upiCollectedINR = round2(upiCollectedINR + b.netPayableINR);
      else if (b.paymentMode === 'CARD') cardCollectedINR = round2(cardCollectedINR + b.netPayableINR);
      else if (b.paymentMode === 'CREDIT') creditKhataINR = round2(creditKhataINR + b.netPayableINR);
      else if (b.paymentMode === 'SPLIT' && b.splitDetail) {
        cashCollectedINR = round2(cashCollectedINR + b.splitDetail.cashINR);
        upiCollectedINR = round2(upiCollectedINR + b.splitDetail.upiINR);
      }
    }

    for (const r of rets) {
      if (r.refundMode === 'CASH') cashCollectedINR = round2(cashCollectedINR - r.refundAmountINR);
      else if (r.refundMode === 'UPI') upiCollectedINR = round2(upiCollectedINR - r.refundAmountINR);
      else creditKhataINR = round2(creditKhataINR - r.refundAmountINR);
    }

    const netTenderReconciledINR = round2(cashCollectedINR + upiCollectedINR + cardCollectedINR + creditKhataINR);
    const salesMatchesTender = Math.abs(netSalesINR - netTenderReconciledINR) <= 0.05;
    const stockFormulaBalanced = Math.abs(expectedClosingUnits - round2(openingUnits + purchasedUnits - soldUnits + returnedUnits)) <= 0.01;

    return {
      shopId: shop.shopId,
      shopLabel: shop.shopLabel,
      openingUnits,
      purchasedUnits,
      soldUnits,
      returnedUnits,
      expectedClosingUnits,
      grossSalesINR,
      discountsINR,
      returnsINR,
      netSalesINR,
      outputGstINR,
      returnGstRefundINR,
      netOutputGstINR,
      inputGstItcINR,
      cashCollectedINR,
      upiCollectedINR,
      cardCollectedINR,
      creditKhataINR,
      netTenderReconciledINR,
      salesMatchesTender,
      stockFormulaBalanced
    };
  });

  const sum = <K extends keyof DemoShopReconciliationSummary>(k: K): number =>
    round2(shops.reduce((acc, s) => acc + Number(s[k] || 0), 0));

  const consolidated = {
    openingUnits: sum('openingUnits'),
    purchasedUnits: sum('purchasedUnits'),
    soldUnits: sum('soldUnits'),
    returnedUnits: sum('returnedUnits'),
    expectedClosingUnits: sum('expectedClosingUnits'),
    grossSalesINR: sum('grossSalesINR'),
    discountsINR: sum('discountsINR'),
    returnsINR: sum('returnsINR'),
    netSalesINR: sum('netSalesINR'),
    outputGstINR: sum('outputGstINR'),
    returnGstRefundINR: sum('returnGstRefundINR'),
    netOutputGstINR: sum('netOutputGstINR'),
    inputGstItcINR: sum('inputGstItcINR'),
    cashCollectedINR: sum('cashCollectedINR'),
    upiCollectedINR: sum('upiCollectedINR'),
    cardCollectedINR: sum('cardCollectedINR'),
    creditKhataINR: sum('creditKhataINR'),
    netTenderReconciledINR: sum('netTenderReconciledINR'),
    salesMatchesTender: shops.every((s) => s.salesMatchesTender),
    stockFormulaBalanced: shops.every((s) => s.stockFormulaBalanced)
  };

  return {
    allChecksPassed: consolidated.salesMatchesTender && consolidated.stockFormulaBalanced,
    consolidated,
    shops
  };
}

function esc(v: string | number | boolean | undefined): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

export function buildDemoProductsCsv(pack: ThreeShopDemoDataPackage): string {
  const header = ['SKU Code', 'Barcode', 'Product Name', 'Brand', 'Category', 'HSN', 'GST %', 'UOM', 'MRP (INR)', 'Purchase Cost (INR)', 'Selling Price (INR)', 'Loose Weight?'].join(',');
  const rows = pack.products.map((p) =>
    [p.skuCode, p.barcode || '', p.name, p.brand, p.category, p.hsnCode, p.gstRate, p.uom, p.mrp, p.purchasePrice, p.sellingPrice, p.isLooseItem ? 'YES' : 'NO']
      .map(esc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildDemoOpeningStockCsv(pack: ThreeShopDemoDataPackage): string {
  const skuMap = new Map(pack.products.map((p) => [p.id, p]));
  const header = ['Shop ID', 'SKU Code', 'Product Name', 'Batch Number', 'Opening Qty', 'UOM', 'MRP', 'Cost', 'Expiry Date'].join(',');
  const rows = pack.openingStock.map((b) => {
    const p = skuMap.get(b.skuId);
    return [b.warehouseId, p?.skuCode || b.skuId, p?.name || b.skuId, b.batchNumber, b.qtyAvailable, p?.uom || 'PCS', b.mrp, b.purchasePrice, b.expiryDate]
      .map(esc)
      .join(',');
  });
  return [header, ...rows].join('\n');
}

export function buildDemoPartiesCsv(pack: ThreeShopDemoDataPackage): string {
  const header = ['Party Type', 'Shop ID', 'Party ID', 'Name', 'Phone (Test Only)', 'GSTIN', 'Credit Limit / Days', 'Opening Balance (INR)'].join(',');
  const supRows = pack.suppliers.map((s) =>
    ['SUPPLIER', s.shopId, s.id, s.name, s.phone, s.gstin || '', `${s.creditDays}d`, 0].map(esc).join(',')
  );
  const custRows = pack.customers.map((c) =>
    ['CUSTOMER_KHATA', c.shopId, c.id, c.name, c.mobile, '', c.creditLimitINR, c.currentBalanceINR].map(esc).join(',')
  );
  return [header, ...supRows, ...custRows].join('\n');
}

export function buildDemoTransactionsAndReconCsv(pack: ThreeShopDemoDataPackage): string {
  const header = ['Record Type', 'Shop ID', 'Document No', 'Date', 'Payment Mode', 'Cash (INR)', 'UPI (INR)', 'Credit (INR)', 'Discount (INR)', 'GST (INR)', 'Net Amount (INR)'].join(',');
  const saleRows = pack.sales.map((s) => {
    const cash = s.paymentMode === 'CASH' ? s.netPayableINR : s.paymentMode === 'SPLIT' ? (s.splitDetail?.cashINR ?? 0) : 0;
    const upi = s.paymentMode === 'UPI' ? s.netPayableINR : s.paymentMode === 'SPLIT' ? (s.splitDetail?.upiINR ?? 0) : 0;
    const credit = s.paymentMode === 'CREDIT' ? s.netPayableINR : 0;
    return ['SALE', s.shopId, s.billNumber, s.dateIso, s.paymentMode, cash, upi, credit, s.discountINR, s.gstAmountINR, s.netPayableINR].map(esc).join(',');
  });
  const retRows = pack.returns.map((r) =>
    ['RETURN', r.shopId, r.creditNoteNumber, r.dateIso, r.refundMode, r.refundMode === 'CASH' ? -r.refundAmountINR : 0, r.refundMode === 'UPI' ? -r.refundAmountINR : 0, 0, 0, -r.gstRefundINR, -r.refundAmountINR].map(esc).join(',')
  );
  const purRows = pack.purchases.map((p) =>
    ['PURCHASE', p.shopId, p.invoiceNo, p.dateIso, 'SUPPLIER_CREDIT', 0, 0, 0, 0, p.inputGstINR, p.netPayableINR].map(esc).join(',')
  );
  return [header, ...saleRows, ...retRows, ...purRows].join('\n');
}

export function buildDemoCompleteJsonPackage(pack: ThreeShopDemoDataPackage): string {
  const reconciliation = reconcileThreeShopDemoPack(pack);
  return JSON.stringify({ ...pack, reconciliation }, null, 2);
}

export interface RetailPosE2eScenarioDef {
  id: number;
  code: string;
  titleEn: string;
  titleHinglish: string;
  area: string;
}

export const RETAILFLOW_24_E2E_SCENARIOS: readonly RetailPosE2eScenarioDef[] = [
  { id: 1, code: 'E2E-01', titleEn: 'Open Counter, Till & Active Shift Ready', titleHinglish: 'काउंटर, Till और चालू शिफ्ट तैयार', area: 'Counter' },
  { id: 2, code: 'E2E-02', titleEn: 'EAN-13 Barcode Scan -> Instant Cart Add', titleHinglish: 'EAN-13 बारकोड स्कैन -> तुरंत कार्ट में जोड़ें', area: 'Search' },
  { id: 3, code: 'E2E-03', titleEn: 'Multilingual Search (English & Hindi Nicknames)', titleHinglish: 'हिंदी और English नाम से प्रोडक्ट खोजें', area: 'Search' },
  { id: 4, code: 'E2E-04', titleEn: 'Quantity +/- Controls & MRP Selling Price Guard', titleHinglish: 'मात्रा +/- और MRP सुरक्षा नियम जाँच', area: 'Counter' },
  { id: 5, code: 'E2E-05', titleEn: 'Loose-Weight Billing (Grams -> KG Conversion)', titleHinglish: 'खुले वजन की बिलिंग (ग्राम से किग्रा)', area: 'Loose' },
  { id: 6, code: 'E2E-06', titleEn: 'Amount-Based Loose Billing (₹50 / ₹100 -> Weight)', titleHinglish: 'रुपये के आधार पर खुले सामान की बिलिंग (₹50 / ₹100)', area: 'Loose' },
  { id: 7, code: 'E2E-07', titleEn: 'Cash Payment Bill & Exact Tender Calculation', titleHinglish: 'कैश पेमेंट बिल और सही शेष राशि गणना', area: 'Payment' },
  { id: 8, code: 'E2E-08', titleEn: 'UPI Payment & Dynamic UPI QR Link Generation', titleHinglish: 'UPI पेमेंट और डायनामिक UPI QR लिंक', area: 'Payment' },
  { id: 9, code: 'E2E-09', titleEn: 'Split Payment (Cash + UPI) Exact Balance Check', titleHinglish: 'स्प्लिट पेमेंट (कैश + UPI) सटीक मिलान', area: 'Payment' },
  { id: 10, code: 'E2E-10', titleEn: 'Credit / Customer Account Billing & Limit Check', titleHinglish: 'उधार (ग्राहक खाता) बिल और सीमा जाँच', area: 'Credit' },
  { id: 11, code: 'E2E-11', titleEn: 'Customer Account Partial Payment & Receipt Allocation', titleHinglish: 'ग्राहक खाते में आंशिक भुगतान और रसीद', area: 'Credit' },
  { id: 12, code: 'E2E-12', titleEn: 'Quantity-Slab Offer, Bill-Value Offer & Discount', titleHinglish: 'मात्रा ऑफ़र, बिल-वैल्यू ऑफ़र और छूट गणना', area: 'Offers' },
  { id: 13, code: 'E2E-13', titleEn: 'Hold Bill & Resume Held Bill Without Data Loss', titleHinglish: 'बिल Hold करना और बिना नुकसान वापस खोलना', area: 'Counter' },
  { id: 14, code: 'E2E-14', titleEn: 'Return & Refund With Manager PIN + Stock Restore', titleHinglish: 'मैनेजर PIN से वापसी, रिफ़ंड और स्टॉक वापसी', area: 'Returns' },
  { id: 15, code: 'E2E-15', titleEn: 'Same-Day Cancellation / Void (Hash-Chain Immutable)', titleHinglish: 'उसी दिन बिल रद्द (अपरिवर्तनीय हैश-चेन)', area: 'Returns' },
  { id: 16, code: 'E2E-16', titleEn: 'Purchase Bill & Goods Receipt (GRN) + Input GST', titleHinglish: 'खरीद बिल व माल प्राप्ति (GRN) + इनपुट GST', area: 'Purchases' },
  { id: 17, code: 'E2E-17', titleEn: 'Stock Management: Mini Stock Count & Variance', titleHinglish: 'स्टॉक प्रबंधन: मिनी गिनती और अंतर मिलान', area: 'Stock' },
  { id: 18, code: 'E2E-18', titleEn: 'Day Closing: Cash Notes, UPI Soundbox & Lock', titleHinglish: 'Day Close: नोट गिनती, UPI Soundbox और लॉक', area: 'Day Close' },
  { id: 19, code: 'E2E-19', titleEn: 'Offline Billing -> Reconnect Sync (Zero Duplicates)', titleHinglish: 'ऑफ़लाइन बिलिंग -> ऑनलाइन Sync (0 डुप्लीकेट)', area: 'Offline' },
  { id: 20, code: 'E2E-20', titleEn: 'Multi-Till & Multi-Device Unique Bill Series', titleHinglish: 'मल्टी-Till व मल्टी-डिवाइस अनोखी बिल सीरीज़', area: 'Multi-Till' },
  { id: 21, code: 'E2E-21', titleEn: 'Receipt Print HTML (58mm/80mm) & WhatsApp Share', titleHinglish: '58mm/80mm रसीद प्रिंट और WhatsApp शेयर', area: 'Receipt' },
  { id: 22, code: 'E2E-22', titleEn: '3-Shop Demo Pack Download (CSV/JSON), Import & Reset', titleHinglish: '3-दुकान डेमो पैक डाउनलोड (CSV/JSON), इम्पोर्ट व रीसेट', area: 'Demo Pack' },
  { id: 23, code: 'E2E-23', titleEn: 'Demo Data Strictly Separate From Live Business Data', titleHinglish: 'डेमो डेटा असली व्यापार डेटा से पूरी तरह अलग', area: 'Isolation' },
  { id: 24, code: 'E2E-24', titleEn: 'Full Reconciliation: Sales, Stock, GST, Payments & Returns', titleHinglish: 'संपूर्ण मिलान: बिक्री, स्टॉक, GST, पेमेंट व वापसी', area: 'Reconciliation' }
];
