import {
  AuditLog,
  BeatPlan,
  BranchWarehouse,
  CompanySettings,
  DayCloseRecord,
  DeliveryAssignment,
  EstimateChallan,
  ExceptionRecord,
  FieldVisit,
  FosAttendanceRecord,
  GSTInvoice,
  InventoryBatch,
  OperatingExpense,
  PaymentReceipt,
  PrincipalClaim,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  Retailer,
  RetailerChannel,
  RetailerOutletClass,
  SalesOrder,
  SalesTarget,
  StockAdjustmentRequest,
  TradeScheme,
} from '../types/domain';
import { DEFAULT_DEMO_COMPANY_SETTINGS } from './teamCompanyEngine';
import { DEMO_CUSTOM_REPORTS } from './reports/demoCustomReports';
import type { CustomReportDefinition } from './reports/customReportTypes';
import {
  DEMO_ATTENDANCE,
  DEMO_BEATS,
  DEMO_EXTENDED_CLAIMS,
  DEMO_FIELD_VISITS_P33,
  DEMO_MULTI_KPI_TARGETS
} from './fieldForceEngine';

import {
  DEMO_PRACTICE_TENANT_ID,
  parseDemoUrlParams,
  buildDemoPracticeUser,
  type DemoUrlConfig
} from './demoUrlLight';
export { DEMO_PRACTICE_TENANT_ID, parseDemoUrlParams, buildDemoPracticeUser, type DemoUrlConfig };

export const DEMO_FIXED_DATE = '2026-12-15';
export const DEMO_FIXED_TIMESTAMP = '2026-12-15T09:30:00.000Z';

export interface DeterministicDemoDataset {
  fixedDate: string;
  tenantId: string;
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  principals: PrincipalCompany[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  purchaseOrders: PurchaseOrder[];
  salesOrders: SalesOrder[];
  estimates: EstimateChallan[];
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  purchaseInvoices: PurchaseInvoice[];
  expenses: OperatingExpense[];
  exceptions: ExceptionRecord[];
  auditLogs: AuditLog[];
  beats: BeatPlan[];
  attendance: FosAttendanceRecord[];
  visits: FieldVisit[];
  targets: SalesTarget[];
  claims: PrincipalClaim[];
  deliveries: DeliveryAssignment[];
  dayCloses: DayCloseRecord[];
  stockAdjustments: StockAdjustmentRequest[];
  customReports: CustomReportDefinition[];
}

interface DemoSkuSeed {
  idx: number;
  code: string;
  name: string;
  brand: string;
  category: string;
  principalIdx: number;
  hsn: string;
  gst: number;
  mrp: number;
  buy: number;
  sell: number;
  purchaseUom?: 'BOX' | 'CASE';
  conv?: number;
  rack: string;
  qty: number;
  expiry: string;
}

const DEMO_SKU_SEEDS: readonly DemoSkuSeed[] = [
  { idx: 1, code: 'DEMO-01', name: 'FreshGlow Bath Soap 100g (Pack of 4)', brand: 'FreshGlow', category: 'Personal Care', principalIdx: 0, hsn: '34011190', gst: 18, mrp: 150, buy: 108, sell: 126, purchaseUom: 'BOX', conv: 12, rack: 'Rack A1', qty: 180, expiry: '2027-09-30' },
  { idx: 2, code: 'DEMO-02', name: 'SilkShine Anti-Dandruff Shampoo 180ml', brand: 'SilkShine', category: 'Personal Care', principalIdx: 0, hsn: '33051090', gst: 18, mrp: 195, buy: 140, sell: 164, purchaseUom: 'BOX', conv: 12, rack: 'Rack A2', qty: 96, expiry: '2027-08-15' },
  { idx: 3, code: 'DEMO-03', name: 'SparkleMint Herbal Toothpaste 150g', brand: 'SparkleMint', category: 'Oral Care', principalIdx: 0, hsn: '33061020', gst: 18, mrp: 110, buy: 78, sell: 92, purchaseUom: 'BOX', conv: 24, rack: 'Rack A3', qty: 144, expiry: '2027-11-30' },
  { idx: 4, code: 'DEMO-04', name: 'PureTouch Handwash Refill Pouch 750ml', brand: 'PureTouch', category: 'Personal Care', principalIdx: 0, hsn: '34013011', gst: 18, mrp: 125, buy: 88, sell: 104, purchaseUom: 'CASE', conv: 12, rack: 'Rack A4', qty: 72, expiry: '2027-07-31' },
  { idx: 5, code: 'DEMO-05', name: 'CoolBreeze Talcum Powder 300g', brand: 'CoolBreeze', category: 'Personal Care', principalIdx: 0, hsn: '33049120', gst: 18, mrp: 165, buy: 118, sell: 138, purchaseUom: 'BOX', conv: 12, rack: 'Rack A5', qty: 60, expiry: '2027-10-31' },
  { idx: 6, code: 'DEMO-06', name: 'Kaveri Gold Assam Tea 500g', brand: 'Kaveri Gold', category: 'Beverages', principalIdx: 1, hsn: '09024020', gst: 5, mrp: 280, buy: 215, sell: 246, purchaseUom: 'CASE', conv: 20, rack: 'Rack B1', qty: 120, expiry: '2027-06-30' },
  { idx: 7, code: 'DEMO-07', name: 'Kaveri Filter Coffee Powder 250g', brand: 'Kaveri Gold', category: 'Beverages', principalIdx: 1, hsn: '09012110', gst: 5, mrp: 160, buy: 122, sell: 142, purchaseUom: 'BOX', conv: 12, rack: 'Rack B2', qty: 84, expiry: '2027-01-25' },
  { idx: 8, code: 'DEMO-08', name: 'CrispBite Butter Cookies 200g', brand: 'CrispBite', category: 'Biscuits', principalIdx: 1, hsn: '19053100', gst: 18, mrp: 60, buy: 42, sell: 50, purchaseUom: 'CASE', conv: 24, rack: 'Rack B3', qty: 240, expiry: '2027-05-15' },
  { idx: 9, code: 'DEMO-09', name: 'CrispBite Marie Gold Family Pack 300g', brand: 'CrispBite', category: 'Biscuits', principalIdx: 1, hsn: '19053100', gst: 18, mrp: 50, buy: 36, sell: 42, purchaseUom: 'CASE', conv: 24, rack: 'Rack B4', qty: 192, expiry: '2027-06-20' },
  { idx: 10, code: 'DEMO-10', name: 'SunDrop Refined Sunflower Oil 1L Pouch', brand: 'SunDrop', category: 'Edible Oil', principalIdx: 1, hsn: '15121910', gst: 5, mrp: 145, buy: 118, sell: 132, purchaseUom: 'BOX', conv: 10, rack: 'Rack B5', qty: 150, expiry: '2027-04-30' },
  { idx: 11, code: 'DEMO-11', name: 'Chakki Fresh Whole Wheat Atta 5kg', brand: 'Annapurna', category: 'Staples', principalIdx: 1, hsn: '11010000', gst: 5, mrp: 275, buy: 224, sell: 248, rack: 'Rack C1', qty: 65, expiry: '2027-03-31' },
  { idx: 12, code: 'DEMO-12', name: 'SpiceKing Turmeric Powder 200g', brand: 'SpiceKing', category: 'Spices', principalIdx: 1, hsn: '09103030', gst: 5, mrp: 72, buy: 52, sell: 62, purchaseUom: 'BOX', conv: 20, rack: 'Rack C2', qty: 110, expiry: '2027-09-15' },
  { idx: 13, code: 'DEMO-13', name: 'SpiceKing Kashmiri Chilli Powder 200g', brand: 'SpiceKing', category: 'Spices', principalIdx: 1, hsn: '09042211', gst: 5, mrp: 128, buy: 94, sell: 110, purchaseUom: 'BOX', conv: 20, rack: 'Rack C3', qty: 90, expiry: '2027-09-20' },
  { idx: 14, code: 'DEMO-14', name: 'BrightWash Detergent Powder 1kg', brand: 'BrightWash', category: 'Home Care', principalIdx: 2, hsn: '34029011', gst: 18, mrp: 135, buy: 96, sell: 114, purchaseUom: 'CASE', conv: 12, rack: 'Rack C4', qty: 132, expiry: '2028-01-31' },
  { idx: 15, code: 'DEMO-15', name: 'BrightWash Liquid Detergent 1L', brand: 'BrightWash', category: 'Home Care', principalIdx: 2, hsn: '34029019', gst: 18, mrp: 210, buy: 152, sell: 178, purchaseUom: 'BOX', conv: 12, rack: 'Rack C5', qty: 78, expiry: '2027-12-31' },
  { idx: 16, code: 'DEMO-16', name: 'LemonSpark Dishwash Gel 500ml', brand: 'LemonSpark', category: 'Home Care', principalIdx: 2, hsn: '34022010', gst: 18, mrp: 115, buy: 82, sell: 98, purchaseUom: 'BOX', conv: 12, rack: 'Rack D1', qty: 108, expiry: '2027-10-15' },
  { idx: 17, code: 'DEMO-17', name: 'CleanFloor Pine Disinfectant 1L', brand: 'CleanFloor', category: 'Home Care', principalIdx: 2, hsn: '38089400', gst: 18, mrp: 185, buy: 134, sell: 158, purchaseUom: 'CASE', conv: 12, rack: 'Rack D2', qty: 64, expiry: '2027-11-15' },
  { idx: 18, code: 'DEMO-18', name: 'SafeHome Mosquito Liquid Refill 45ml', brand: 'SafeHome', category: 'Home Care', principalIdx: 2, hsn: '38089191', gst: 18, mrp: 85, buy: 62, sell: 74, purchaseUom: 'BOX', conv: 24, rack: 'Rack D3', qty: 140, expiry: '2027-08-31' },
  { idx: 19, code: 'DEMO-19', name: 'AquaPure Mineral Water 1L (Pack)', brand: 'AquaPure', category: 'Beverages', principalIdx: 2, hsn: '22011010', gst: 18, mrp: 20, buy: 13, sell: 16, purchaseUom: 'CASE', conv: 12, rack: 'Rack D4', qty: 300, expiry: '2027-05-31' },
  { idx: 20, code: 'DEMO-20', name: 'Sahyadri Pure Cow Ghee 500ml Jar', brand: 'Sahyadri', category: 'Dairy', principalIdx: 3, hsn: '04059020', gst: 12, mrp: 360, buy: 292, sell: 325, purchaseUom: 'BOX', conv: 12, rack: 'Rack D5', qty: 54, expiry: '2027-01-20' },
  { idx: 21, code: 'DEMO-21', name: 'Sahyadri UHT Toned Milk 1L Tetra', brand: 'Sahyadri', category: 'Dairy', principalIdx: 3, hsn: '04012000', gst: 0, mrp: 72, buy: 60, sell: 66, purchaseUom: 'CASE', conv: 12, rack: 'Rack E1', qty: 120, expiry: '2027-03-15' },
  { idx: 22, code: 'DEMO-22', name: 'QuickYum Masala Noodles 280g (4-Pack)', brand: 'QuickYum', category: 'Instant Food', principalIdx: 3, hsn: '19023010', gst: 12, mrp: 58, buy: 44, sell: 50, purchaseUom: 'CASE', conv: 24, rack: 'Rack E2', qty: 216, expiry: '2027-07-15' },
  { idx: 23, code: 'DEMO-23', name: 'CrunchyMix Navratan Namkeen 200g', brand: 'CrunchyMix', category: 'Snacks', principalIdx: 3, hsn: '21069099', gst: 12, mrp: 55, buy: 40, sell: 47, purchaseUom: 'BOX', conv: 20, rack: 'Rack E3', qty: 160, expiry: '2027-04-15' },
  { idx: 24, code: 'DEMO-24', name: 'MangoBlast Fruit Drink 200ml Tetra', brand: 'MangoBlast', category: 'Beverages', principalIdx: 3, hsn: '22029920', gst: 12, mrp: 20, buy: 14, sell: 17, purchaseUom: 'CASE', conv: 24, rack: 'Rack E4', qty: 288, expiry: '2027-06-10' },
  // Item #25: Zero-stock item for immediate reorder & negative-stock demos!
  { idx: 25, code: 'DEMO-25', name: 'Saffron Gold Basmati Rice 5kg', brand: 'Saffron Gold', category: 'Staples', principalIdx: 3, hsn: '10063020', gst: 5, mrp: 680, buy: 540, sell: 605, rack: 'Rack E5', qty: 0, expiry: '2027-12-15' }
];

const DEMO_CUSTOMER_SEEDS: ReadonlyArray<{
  idx: number;
  name: string;
  phone: string;
  city: string;
  territory: string;
  segment: Retailer['segment'];
  creditLimit: number;
  outstandingBalance: number;
  gstin?: string;
  detailsPending?: boolean;
  customPrices?: Record<string, number>;
  defaultDiscountPercent?: number;
}> = [
  // Customer #1: Near Credit Limit (₹94,500 / ₹1,00,000 = 94.5% used!)
  { idx: 1, name: 'Sri Lakshmi Super Mart', phone: '9845011001', city: 'Bengaluru', territory: 'BLR-East', segment: 'A_KEY', creditLimit: 100000, outstandingBalance: 94500, gstin: '29AAACL1001A1Z5' },
  { idx: 2, name: 'Annapurna Kirana Stores', phone: '9845011002', city: 'Bengaluru', territory: 'BLR-East', segment: 'A_KEY', creditLimit: 150000, outstandingBalance: 18500, gstin: '29AAACA1002B1Z3', customPrices: { 'sku-demo-01': 122, 'sku-demo-06': 240 }, defaultDiscountPercent: 2 },
  { idx: 3, name: 'Balaji Provision & General', phone: '9845011003', city: 'Bengaluru', territory: 'BLR-South', segment: 'B_REGULAR', creditLimit: 80000, outstandingBalance: 12600, gstin: '29AAACB1003C1Z1' },
  { idx: 4, name: 'Namma Bazaar Hypermarket', phone: '9845011004', city: 'Bengaluru', territory: 'BLR-South', segment: 'WHOLESALE', creditLimit: 250000, outstandingBalance: 42000, gstin: '29AAACN1004D1Z9' },
  { idx: 5, name: 'Ganesh Wholesale Traders', phone: '9845011005', city: 'Bengaluru', territory: 'BLR-North', segment: 'WHOLESALE', creditLimit: 200000, outstandingBalance: 31000, gstin: '29AAACG1005E1Z7' },
  { idx: 6, name: 'Shanti Departmental Store', phone: '9845011006', city: 'Bengaluru', territory: 'BLR-North', segment: 'B_REGULAR', creditLimit: 75000, outstandingBalance: 9200 },
  { idx: 7, name: 'Kaveri Family Mart', phone: '9845011007', city: 'Bengaluru', territory: 'BLR-West', segment: 'A_KEY', creditLimit: 120000, outstandingBalance: 15400, gstin: '29AAACK1007G1Z3' },
  { idx: 8, name: 'Om Sai Daily Needs', phone: '9845011008', city: 'Bengaluru', territory: 'BLR-West', segment: 'C_SMALL', creditLimit: 40000, outstandingBalance: 4800 },
  { idx: 9, name: 'Metro Fresh Supermarket', phone: '9845011009', city: 'Bengaluru', territory: 'BLR-East', segment: 'A_KEY', creditLimit: 180000, outstandingBalance: 22000, gstin: '29AAACM1009I1Z9' },
  { idx: 10, name: 'Royal Palace Provisions', phone: '9845011010', city: 'Mysuru', territory: 'Mysuru', segment: 'B_REGULAR', creditLimit: 90000, outstandingBalance: 14000, gstin: '29AAACR1010J1Z7' },
  { idx: 11, name: 'Chamundi Mart Mysuru', phone: '9845011011', city: 'Mysuru', territory: 'Mysuru', segment: 'A_KEY', creditLimit: 130000, outstandingBalance: 19500, gstin: '29AAACC1011K1Z5' },
  { idx: 12, name: 'Surya Mini Superstore', phone: '9845011012', city: 'Bengaluru', territory: 'BLR-South', segment: 'B_REGULAR', creditLimit: 60000, outstandingBalance: 6500 },
  { idx: 13, name: 'Gupta & Sons Kirana', phone: '9845011013', city: 'Bengaluru', territory: 'BLR-North', segment: 'C_SMALL', creditLimit: 50000, outstandingBalance: 3200 },
  { idx: 14, name: 'Deccan Cash & Carry', phone: '9845011014', city: 'Bengaluru', territory: 'BLR-West', segment: 'WHOLESALE', creditLimit: 220000, outstandingBalance: 28000, gstin: '29AAACD1014N1Z9' },
  // Customer #15: Pending Details (surfaces on Dashboard "To Fix" card!)
  { idx: 15, name: 'Quick Mart Express', phone: '9845011015', city: 'Bengaluru', territory: 'BLR-East', segment: 'C_SMALL', creditLimit: 35000, outstandingBalance: 0, detailsPending: true }
];

/**
 * Returns an identical, deterministic sample dataset on every single call
 * (fixed dates, fixed invoice numbers, 100% deterministic across every reload).
 */
export function buildDeterministicDemoDataset(): DeterministicDemoDataset {
  const companySettings: CompanySettings = {
    ...DEFAULT_DEMO_COMPANY_SETTINGS,
    legalName: 'Apex FMCG Distributors (Demo)',
    gstin: '29AABCU9603R1ZM',
    stateCode: '29',
    address: '42 Industrial Estate, Outer Ring Road, Haralur',
    city: 'Bengaluru',
    pincode: '560102',
    phone: '9845000001',
    email: 'demo@apexfmcg.in',
    invoicePrefix: 'DEMO/26-27/',
    upiId: 'apexfmcg@okhdfcbank',
    taxScheme: 'REGULAR_GST',
    defaultBillOfSupply: false
  };

  const branches: BranchWarehouse[] = [
    { id: 'br-demo-01', name: 'Bengaluru Central Hub', code: 'BLR-HQ', type: 'both', city: 'Bengaluru', stateCode: '29', gstin: '29AABCU9603R1ZM', active: true },
    { id: 'br-demo-02', name: 'Mysuru Regional Depot', code: 'MYS-02', type: 'warehouse', city: 'Mysuru', stateCode: '29', gstin: '29AABCU9603R1ZM', active: true }
  ];

  const principals: PrincipalCompany[] = [
    { id: 'pr-demo-01', name: 'Hindustan Care & Hygiene Ltd', gstin: '27AAACH1234A1Z5', stateCode: '27', contactName: 'Vikram Mehta', phone: '9820100001', paymentTermsDays: 30, active: true },
    { id: 'pr-demo-02', name: 'Kaveri Foods & Beverages Pvt Ltd', gstin: '29AABCK5678B1Z2', stateCode: '29', contactName: 'Nandini Rao', phone: '9845200002', paymentTermsDays: 21, active: true },
    { id: 'pr-demo-03', name: 'Deccan Home Essentials LLP', gstin: '29AABCD9012C1Z8', stateCode: '29', contactName: 'Suresh Kulkarni', phone: '9845300003', paymentTermsDays: 30, active: true },
    { id: 'pr-demo-04', name: 'Sahyadri Dairy & Snacks Co', gstin: '33AABCS3456D1Z1', stateCode: '33', contactName: 'Karthik Subramanian', phone: '9840400004', paymentTermsDays: 15, active: true }
  ];

  const products: ProductSKU[] = DEMO_SKU_SEEDS.map((s) => ({
    id: `sku-demo-${String(s.idx).padStart(2, '0')}`,
    skuCode: s.code,
    barcode: `8901234560${String(s.idx).padStart(3, '0')}`,
    name: s.name,
    brand: s.brand,
    category: s.category,
    principalId: principals[s.principalIdx].id,
    hsnCode: s.hsn,
    gstRate: s.gst,
    cessRate: 0,
    uom: 'PCS',
    ...(s.purchaseUom ? { purchaseUom: s.purchaseUom, conversionFactor: s.conv } : {}),
    mrp: s.mrp,
    purchasePrice: s.buy,
    sellingPrice: s.sell,
    reorderLevel: 20,
    rackLocation: s.rack,
    active: true
  }));

  const batches: InventoryBatch[] = DEMO_SKU_SEEDS.map((s) => ({
    id: `bat-demo-${String(s.idx).padStart(2, '0')}`,
    skuId: `sku-demo-${String(s.idx).padStart(2, '0')}`,
    warehouseId: 'br-demo-01',
    batchNumber: `D26-${String(s.idx).padStart(3, '0')}`,
    mfgDate: '2026-09-01',
    expiryDate: s.expiry,
    qtyAvailable: s.qty,
    purchasePrice: s.buy,
    sellingPrice: s.sell,
    mrp: s.mrp,
    rackLocation: s.rack
  }));

  const retailers: Retailer[] = DEMO_CUSTOMER_SEEDS.map((c) => ({
    id: `ret-demo-${String(c.idx).padStart(2, '0')}`,
    name: c.name,
    ...(c.gstin ? { gstin: c.gstin } : {}),
    phone: c.phone,
    address: c.detailsPending ? '' : `${10 + c.idx} Main Bazaar Road, ${c.territory}`,
    city: c.city,
    stateCode: '29',
    territory: c.territory,
    segment: c.segment,
    creditLimit: c.creditLimit,
    outstandingBalance: c.outstandingBalance,
    active: true,
    ...(c.detailsPending ? { detailsPending: true } : {}),
    ...(c.customPrices ? { customPrices: { ...c.customPrices } } : {}),
    ...(typeof c.defaultDiscountPercent === 'number' ? { defaultDiscountPercent: c.defaultDiscountPercent } : {}),
    outletClass: (c.segment === 'A_KEY' || c.segment === 'WHOLESALE' ? 'A' : c.segment === 'B_REGULAR' ? 'B' : 'C') as RetailerOutletClass,
    channel: (c.segment === 'WHOLESALE' ? 'WHOLESALE' : c.name.includes('Super') || c.name.includes('Mart') || c.name.includes('Hyper') ? 'SUPERMARKET' : c.name.includes('Kirana') ? 'KIRANA' : 'GENERAL_STORE') as RetailerChannel,
    lastVisitDate: c.idx <= 6 ? '2026-12-15' : '2026-12-12',
    ...(c.idx <= 10 ? { lastOrderDate: c.idx <= 3 ? '2026-12-15' : '2026-12-10' } : {})
  }));

  const schemes: TradeScheme[] = [
    {
      id: 'sch-demo-01',
      name: 'FreshGlow 12+1 Free Box Offer',
      skuId: 'sku-demo-01',
      type: 'FREE_QTY',
      minQty: 12,
      freeQty: 1,
      active: true
    },
    {
      id: 'sch-demo-02',
      name: 'Kaveri Tea 5% Wholesale Slab',
      skuId: 'sku-demo-06',
      type: 'SLAB_DISCOUNT',
      minQty: 20,
      discountPercent: 5,
      active: true
    }
  ];

  const invoices: GSTInvoice[] = [
    {
      id: 'inv-demo-01',
      invoiceNumber: 'DEMO/26-27/001',
      salesOrderId: 'so-demo-hist-01',
      documentType: 'TAX_INVOICE',
      paymentMode: 'CREDIT',
      retailerId: 'ret-demo-01',
      retailerName: 'Sri Lakshmi Super Mart',
      retailerGstin: '29AAACL1001A1Z5',
      sellerName: companySettings.legalName,
      sellerGstin: companySettings.gstin,
      sellerStateCode: '29',
      buyerStateCode: '29',
      supplyType: 'INTRA_STATE',
      invoiceDate: '2026-12-01',
      dueDate: '2026-12-10',
      lines: [
        {
          skuId: 'sku-demo-01', skuName: DEMO_SKU_SEEDS[0].name, hsnCode: '34011190',
          qty: 300, freeQty: 0, unitPrice: 126, discountPercent: 0, discountAmount: 0,
          taxableValue: 37800, gstRate: 18, cessRate: 0, cgstAmount: 3402, sgstAmount: 3402, igstAmount: 0, cessAmount: 0, lineTotal: 44604
        }
      ],
      totalTaxableValue: 37800, totalCgst: 3402, totalSgst: 3402, totalIgst: 0, totalCess: 0,
      roundOff: 0, grandTotal: 44604, amountPaid: 0, balanceDue: 44604, status: 'UNPAID'
    },
    {
      id: 'inv-demo-02',
      invoiceNumber: 'DEMO/26-27/002',
      salesOrderId: 'so-demo-hist-02',
      documentType: 'TAX_INVOICE',
      paymentMode: 'CREDIT',
      retailerId: 'ret-demo-01',
      retailerName: 'Sri Lakshmi Super Mart',
      retailerGstin: '29AAACL1001A1Z5',
      sellerName: companySettings.legalName,
      sellerGstin: companySettings.gstin,
      sellerStateCode: '29',
      buyerStateCode: '29',
      supplyType: 'INTRA_STATE',
      invoiceDate: '2026-12-08',
      dueDate: '2026-12-23',
      lines: [
        {
          skuId: 'sku-demo-06', skuName: DEMO_SKU_SEEDS[5].name, hsnCode: '09024020',
          qty: 200, freeQty: 0, unitPrice: 246, discountPercent: 0, discountAmount: 0,
          taxableValue: 49200, gstRate: 5, cessRate: 0, cgstAmount: 1230, sgstAmount: 1230, igstAmount: 0, cessAmount: 0, lineTotal: 51660
        }
      ],
      totalTaxableValue: 49200, totalCgst: 1230, totalSgst: 1230, totalIgst: 0, totalCess: 0,
      roundOff: 0, grandTotal: 51660, amountPaid: 1764, balanceDue: 49896, status: 'PARTIAL'
    },
    {
      id: 'inv-demo-03',
      invoiceNumber: 'DEMO/26-27/003',
      salesOrderId: 'so-demo-hist-03',
      documentType: 'TAX_INVOICE',
      paymentMode: 'UPI',
      retailerId: 'ret-demo-02',
      retailerName: 'Annapurna Kirana Stores',
      retailerGstin: '29AAACA1002B1Z3',
      sellerName: companySettings.legalName,
      sellerGstin: companySettings.gstin,
      sellerStateCode: '29',
      buyerStateCode: '29',
      supplyType: 'INTRA_STATE',
      invoiceDate: '2026-12-12',
      dueDate: '2026-12-12',
      lines: [
        {
          skuId: 'sku-demo-10', skuName: DEMO_SKU_SEEDS[9].name, hsnCode: '15121910',
          qty: 100, freeQty: 0, unitPrice: 132, discountPercent: 0, discountAmount: 0,
          taxableValue: 13200, gstRate: 5, cessRate: 0, cgstAmount: 330, sgstAmount: 330, igstAmount: 0, cessAmount: 0, lineTotal: 13860
        }
      ],
      totalTaxableValue: 13200, totalCgst: 330, totalSgst: 330, totalIgst: 0, totalCess: 0,
      roundOff: 0, grandTotal: 13860, amountPaid: 13860, balanceDue: 0, status: 'PAID'
    },
    {
      id: 'inv-demo-04',
      invoiceNumber: 'DEMO/26-27/004',
      salesOrderId: 'so-demo-hist-04',
      documentType: 'TAX_INVOICE',
      paymentMode: 'CREDIT',
      retailerId: 'ret-demo-03',
      retailerName: 'Balaji Provision & General',
      retailerGstin: '29AAACB1003C1Z1',
      sellerName: companySettings.legalName,
      sellerGstin: companySettings.gstin,
      sellerStateCode: '29',
      buyerStateCode: '29',
      supplyType: 'INTRA_STATE',
      invoiceDate: '2026-12-14',
      dueDate: '2026-12-29',
      lines: [
        {
          skuId: 'sku-demo-14', skuName: DEMO_SKU_SEEDS[13].name, hsnCode: '34029011',
          qty: 80, freeQty: 0, unitPrice: 114, discountPercent: 0, discountAmount: 0,
          taxableValue: 9120, gstRate: 18, cessRate: 0, cgstAmount: 820.8, sgstAmount: 820.8, igstAmount: 0, cessAmount: 0, lineTotal: 10761.6
        }
      ],
      totalTaxableValue: 9120, totalCgst: 820.8, totalSgst: 820.8, totalIgst: 0, totalCess: 0,
      roundOff: 0.4, grandTotal: 10762, amountPaid: 0, balanceDue: 10762, status: 'UNPAID'
    }
  ];

  const payments: PaymentReceipt[] = [
    // Cheque #1: Post-Dated Cheque (PDC)
    {
      id: 'pay-demo-chq-01',
      receiptNumber: 'RCPT/DEMO/001',
      retailerId: 'ret-demo-01',
      invoiceId: 'inv-demo-01',
      amount: 25000,
      mode: 'CHEQUE',
      referenceNo: 'CHQ-441021',
      date: '2026-12-14',
      chequeDate: '2026-12-22',
      chequeBankName: 'HDFC Bank Koramangala',
      chequeStatus: 'POST_DATED',
      collectedBy: 'Rajesh Sharma (Demo)',
      collectedByUid: 'demo-rec-distributor_owner',
      reconciliationStatus: 'PENDING_RECONCILIATION',
      notes: 'PDC received against DEMO/26-27/001'
    },
    // Cheque #2: Deposited Cheque awaiting clearance
    {
      id: 'pay-demo-chq-02',
      receiptNumber: 'RCPT/DEMO/002',
      retailerId: 'ret-demo-04',
      amount: 15000,
      mode: 'CHEQUE',
      referenceNo: 'CHQ-882914',
      date: '2026-12-13',
      chequeDate: '2026-12-14',
      chequeBankName: 'SBI Indiranagar',
      chequeStatus: 'DEPOSITED',
      collectedBy: 'Rajesh Sharma (Demo)',
      collectedByUid: 'demo-rec-distributor_owner',
      reconciliationStatus: 'PENDING_RECONCILIATION',
      notes: 'Deposited on 2026-12-14'
    },
    // Reconciled UPI payment
    {
      id: 'pay-demo-upi-01',
      receiptNumber: 'RCPT/DEMO/003',
      retailerId: 'ret-demo-02',
      invoiceId: 'inv-demo-03',
      amount: 13860,
      mode: 'UPI',
      referenceNo: 'UPI634912840123',
      date: '2026-12-15',
      collectedBy: 'Rajesh Sharma (Demo)',
      collectedByUid: 'demo-rec-distributor_owner',
      reconciliationStatus: 'RECONCILED'
    },
    // Reconciled Cash payment for Day Close demo
    {
      id: 'pay-demo-cash-01',
      receiptNumber: 'RCPT/DEMO/004',
      retailerId: 'ret-demo-06',
      amount: 6400,
      mode: 'CASH',
      referenceNo: 'CASH-261215',
      date: '2026-12-15',
      collectedBy: 'Rajesh Sharma (Demo)',
      collectedByUid: 'demo-rec-distributor_owner',
      reconciliationStatus: 'RECONCILED'
    }
  ];

  const purchaseOrders: PurchaseOrder[] = [
    {
      id: 'po-demo-01',
      poNumber: 'PO/DEMO/001',
      principalId: 'pr-demo-04',
      warehouseId: 'br-demo-01',
      orderDate: '2026-12-14',
      status: 'ORDERED',
      lines: [{ skuId: 'sku-demo-25', qtyOrdered: 40, purchasePrice: 540, gstRate: 5 }],
      totalAmount: 22680
    },
    {
      id: 'po-demo-02',
      poNumber: 'PO/DEMO/002',
      principalId: 'pr-demo-01',
      warehouseId: 'br-demo-01',
      orderDate: '2026-12-10',
      status: 'RECEIVED',
      lines: [{ skuId: 'sku-demo-01', qtyOrdered: 120, purchasePrice: 108, gstRate: 18 }],
      totalAmount: 15293
    }
  ];

  const purchaseInvoices: PurchaseInvoice[] = [
    {
      id: 'pinv-demo-01',
      supplierInvoiceNo: 'HCH/26-27/9041',
      poId: 'po-demo-02',
      poNumber: 'PO/DEMO/002',
      principalId: 'pr-demo-01',
      principalName: principals[0].name,
      principalGstin: principals[0].gstin,
      supplyType: 'INTER_STATE',
      invoiceDate: '2026-12-11',
      dueDate: '2027-01-10',
      taxableValue: 12960,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 2332.8,
      grandTotal: 15293,
      amountPaid: 0,
      balanceDue: 15293,
      status: 'UNPAID',
      mainHsnCode: '34011190'
    }
  ];

  const salesOrders: SalesOrder[] = [
    {
      id: 'so-demo-01',
      orderNumber: 'SO/DEMO/001',
      retailerId: 'ret-demo-02',
      retailerName: 'Annapurna Kirana Stores',
      source: 'SFA_FIELD',
      createdBy: 'Rajesh Sharma (Demo)',
      warehouseId: 'br-demo-01',
      orderDate: '2026-12-15',
      status: 'APPROVED',
      lines: [
        { skuId: 'sku-demo-01', qty: 24, unitPrice: 122, discountPercent: 2 },
        { skuId: 'sku-demo-06', qty: 10, unitPrice: 240, discountPercent: 0 }
      ],
      estimatedTotal: 5790,
      notes: 'Urgent morning delivery requested'
    }
  ];

  const estimates: EstimateChallan[] = [
    {
      id: 'est-demo-01',
      estimateNumber: 'DC/DEMO/001',
      documentLabel: 'DELIVERY_CHALLAN',
      retailerId: 'ret-demo-03',
      retailerName: 'Balaji Provision & General',
      sellerStateCode: '29',
      buyerStateCode: '29',
      warehouseId: 'br-demo-01',
      date: '2026-12-15',
      lines: [
        {
          skuId: 'sku-demo-08', skuName: DEMO_SKU_SEEDS[7].name, hsnCode: '19053100',
          qty: 24, freeQty: 0, unitPrice: 50, discountPercent: 0, discountAmount: 0,
          taxableValue: 1200, gstRate: 18, cessRate: 0, cgstAmount: 108, sgstAmount: 108, igstAmount: 0, cessAmount: 0, lineTotal: 1416
        }
      ],
      totalTaxableValue: 1200, totalCgst: 108, totalSgst: 108, totalIgst: 0, totalCess: 0,
      roundOff: 0, grandTotal: 1416, status: 'OPEN', createdBy: 'Rajesh Sharma (Demo)', createdAt: DEMO_FIXED_TIMESTAMP
    }
  ];

  const expenses: OperatingExpense[] = [
    {
      id: 'exp-demo-01',
      voucherNumber: 'EXP/DEMO/001',
      category: 'FUEL_FREIGHT',
      description: 'Tempo diesel for BLR-East delivery route',
      payeeName: 'IndianOil Fuel Point',
      amount: 1200,
      mode: 'CASH',
      referenceNo: 'FUEL-1512',
      date: '2026-12-15',
      recordedBy: 'Rajesh Sharma (Demo)'
    }
  ];

  const exceptions: ExceptionRecord[] = [
    {
      id: 'exc-demo-01',
      type: 'NEGATIVE_STOCK',
      title: 'Zero / Negative Stock Dispatch',
      problemSummary: 'Saffron Gold Basmati Rice 5kg (DEMO-25) had 0 units on hand during urgent counter request.',
      reason: 'Stock not entered yet',
      entityType: 'invoice',
      entityId: 'inv-demo-01',
      entityReference: 'DEMO/26-27/001',
      amountINR: 6050,
      status: 'PENDING_APPROVAL',
      resolved: false,
      requestedBy: 'Karthik Sales Rep',
      requestedByUid: 'demo-sales-rep',
      requestedByRole: 'sales_rep',
      createdAt: '2026-12-10T11:15:00.000Z',
      date: '2026-12-10'
    },
    {
      id: 'exc-demo-02',
      type: 'CREDIT_LIMIT_EXCEEDED',
      title: 'Customer Near / Over Credit Limit',
      problemSummary: 'Sri Lakshmi Super Mart reached ₹94,500 of ₹1,00,000 credit limit (94.5%).',
      reason: 'Owner verbally approved',
      entityType: 'invoice',
      entityId: 'inv-demo-02',
      entityReference: 'DEMO/26-27/002',
      amountINR: 51660,
      status: 'APPROVED',
      resolved: false,
      requestedBy: 'Meena Billing',
      requestedByUid: 'demo-accountant',
      requestedByRole: 'accountant',
      approvedBy: 'Rajesh Sharma (Demo)',
      approvedByUid: 'demo-rec-distributor_owner',
      createdAt: '2026-12-12T14:20:00.000Z',
      date: '2026-12-12'
    },
    {
      id: 'exc-demo-03',
      type: 'BELOW_COST_RATE',
      title: 'Special Clearance Rate Below Purchase Cost',
      problemSummary: 'Kaveri Filter Coffee Powder 250g near-expiry clearance requested at ₹115 (cost ₹122).',
      reason: 'Urgent customer delivery',
      entityType: 'invoice',
      entityId: 'inv-demo-04',
      entityReference: 'DEMO/26-27/004',
      amountINR: 2300,
      status: 'PENDING_APPROVAL',
      resolved: false,
      requestedBy: 'Karthik Sales Rep',
      requestedByUid: 'demo-sales-rep',
      requestedByRole: 'sales_rep',
      createdAt: '2026-12-14T16:40:00.000Z',
      date: '2026-12-14'
    }
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-demo-01',
      tenantId: DEMO_PRACTICE_TENANT_ID,
      actorUid: 'demo-rec-distributor_owner',
      actorName: 'Rajesh Sharma (Demo)',
      actorRole: 'distributor_owner',
      action: 'DEMO_SESSION_STARTED',
      entityType: 'tenant',
      entityId: DEMO_PRACTICE_TENANT_ID,
      summary: 'Loaded fixed deterministic Practice Demo dataset (25 items, 15 customers, 4 suppliers)',
      createdAt: DEMO_FIXED_TIMESTAMP
    }
  ];

  const deliveries: DeliveryAssignment[] = [
    {
      id: 'del-demo-01',
      invoiceId: 'inv-demo-01',
      invoiceNumber: 'DEMO/26-27/001',
      retailerId: 'ret-demo-01',
      retailerName: 'Sri Lakshmi Super Mart',
      routeName: 'Indiranagar Morning Van',
      assignedTo: 'Ramesh Delivery',
      assignedUid: 'demo-delivery_exec',
      invoiceAmount: 44604,
      status: 'DELIVERED',
      podReceiverName: 'Venkatesh (Store Mgr)',
      cashCollected: 0,
      updatedAt: '2026-12-02T14:20:00.000Z'
    },
    {
      id: 'del-demo-02',
      invoiceId: 'inv-demo-02',
      invoiceNumber: 'DEMO/26-27/002',
      retailerId: 'ret-demo-01',
      retailerName: 'Sri Lakshmi Super Mart',
      routeName: 'Indiranagar Morning Van',
      assignedTo: 'Ramesh Delivery',
      assignedUid: 'demo-delivery_exec',
      invoiceAmount: 51660,
      status: 'PARTIAL',
      podReceiverName: 'Venkatesh (Store Mgr)',
      failureReason: '2 cartons short loaded',
      cashCollected: 1764,
      updatedAt: '2026-12-09T15:10:00.000Z'
    },
    {
      id: 'del-demo-03',
      invoiceId: 'inv-demo-03',
      invoiceNumber: 'DEMO/26-27/003',
      retailerId: 'ret-demo-02',
      retailerName: 'Annapurna Kirana Stores',
      routeName: 'East Express Tempo',
      assignedTo: 'Ramesh Delivery',
      assignedUid: 'demo-delivery_exec',
      invoiceAmount: 13860,
      status: 'DELIVERED',
      podReceiverName: 'Prakash Owner',
      cashCollected: 0,
      updatedAt: '2026-12-12T17:00:00.000Z'
    },
    {
      id: 'del-demo-04',
      invoiceId: 'inv-demo-04',
      invoiceNumber: 'DEMO/26-27/004',
      retailerId: 'ret-demo-03',
      retailerName: 'Balaji Provision & General',
      routeName: 'South Van Route',
      assignedTo: 'Suresh Van Driver',
      assignedUid: 'demo-delivery_exec',
      invoiceAmount: 10762,
      status: 'FAILED',
      failureReason: 'Damaged outer carton returned at shop',
      cashCollected: 0,
      updatedAt: '2026-12-14T18:10:00.000Z'
    }
  ];

  const dayCloses: DayCloseRecord[] = [
    {
      id: 'dayclose-2026-12-12',
      date: '2026-12-12',
      systemCashINR: 8200,
      cashInHandINR: 8200,
      cashVarianceINR: 0,
      upiTotalINR: 13860,
      bankChequeTotalINR: 0,
      creditGivenINR: 0,
      totalSalesINR: 13860,
      invoiceCount: 1,
      pendingExceptionsCount: 1,
      locked: true,
      lockedAt: '2026-12-12T20:15:00.000Z',
      lockedBy: 'Rajesh Sharma (Demo)',
      lockedByUid: 'demo-rec-distributor_owner',
      ownerNote: 'Exact cash match'
    },
    {
      id: 'dayclose-2026-12-13',
      date: '2026-12-13',
      systemCashINR: 5600,
      cashInHandINR: 5450,
      cashVarianceINR: -150,
      upiTotalINR: 4200,
      bankChequeTotalINR: 15000,
      creditGivenINR: 0,
      totalSalesINR: 9800,
      invoiceCount: 1,
      pendingExceptionsCount: 2,
      locked: true,
      lockedAt: '2026-12-13T20:10:00.000Z',
      lockedBy: 'Rajesh Sharma (Demo)',
      lockedByUid: 'demo-rec-distributor_owner',
      ownerNote: 'Minor loading tea petty cash unentered'
    },
    {
      id: 'dayclose-2026-12-14',
      date: '2026-12-14',
      systemCashINR: 7100,
      cashInHandINR: 7180,
      cashVarianceINR: 80,
      upiTotalINR: 6400,
      bankChequeTotalINR: 25000,
      creditGivenINR: 10762,
      totalSalesINR: 10762,
      invoiceCount: 1,
      pendingExceptionsCount: 3,
      locked: true,
      lockedAt: '2026-12-14T20:20:00.000Z',
      lockedBy: 'Rajesh Sharma (Demo)',
      lockedByUid: 'demo-rec-distributor_owner',
      ownerNote: 'Verified evening cash box'
    }
  ];

  const stockAdjustments: StockAdjustmentRequest[] = [
    {
      id: 'sadj-demo-01',
      warehouseId: 'br-demo-01',
      requestedByUid: 'demo-rec-distributor_owner',
      requestedByName: 'Rajesh Sharma (Demo)',
      requestedAt: '2026-12-13T16:30:00.000Z',
      note: 'Weekly physical rack count adjustment',
      status: 'APPROVED',
      variances: [
        {
          batchId: 'bat-demo-01',
          skuId: 'sku-demo-01',
          skuCode: 'DEMO-01',
          skuName: DEMO_SKU_SEEDS[0].name,
          warehouseId: 'br-demo-01',
          batchNumber: 'D26-001',
          systemQty: 185,
          physicalQty: 180,
          varianceQty: -5,
          unitCost: 108,
          varianceValueINR: -540
        },
        {
          batchId: 'bat-demo-06',
          skuId: 'sku-demo-06',
          skuCode: 'DEMO-06',
          skuName: DEMO_SKU_SEEDS[5].name,
          warehouseId: 'br-demo-01',
          batchNumber: 'D26-006',
          systemQty: 118,
          physicalQty: 120,
          varianceQty: 2,
          unitCost: 215,
          varianceValueINR: 430
        },
        {
          batchId: 'bat-demo-14',
          skuId: 'sku-demo-14',
          skuCode: 'DEMO-14',
          skuName: DEMO_SKU_SEEDS[13].name,
          warehouseId: 'br-demo-01',
          batchNumber: 'D26-014',
          systemQty: 136,
          physicalQty: 132,
          varianceQty: -4,
          unitCost: 96,
          varianceValueINR: -384
        }
      ],
      netVarianceUnits: -7,
      netVarianceValueINR: -494,
      reviewedByName: 'Rajesh Sharma (Demo)',
      reviewedAt: '2026-12-13T17:00:00.000Z'
    }
  ];

  return {
    fixedDate: DEMO_FIXED_DATE,
    tenantId: DEMO_PRACTICE_TENANT_ID,
    companySettings,
    branches,
    principals,
    retailers,
    products,
    batches,
    schemes,
    purchaseOrders,
    salesOrders,
    estimates,
    invoices,
    payments,
    purchaseInvoices,
    expenses,
    exceptions,
    auditLogs,
    beats: DEMO_BEATS.map((b) => ({ ...b, retailerIds: [...b.retailerIds] })),
    attendance: DEMO_ATTENDANCE.map((a) => ({ ...a })),
    visits: DEMO_FIELD_VISITS_P33.map((v) => ({ ...v })),
    targets: DEMO_MULTI_KPI_TARGETS.map((t) => ({ ...t })),
    claims: DEMO_EXTENDED_CLAIMS.map((c) => ({ ...c })),
    deliveries,
    dayCloses,
    stockAdjustments,
    customReports: DEMO_CUSTOM_REPORTS.map((r) => ({ ...r, charts: r.charts.map((c) => ({ ...c })) }))
  };
}
