import type {
  BranchWarehouse,
  CompanySettings,
  InventoryBatch,
  ProductSKU,
  RetailKhataCustomer,
  RetailOffer,
  TenantOrganisation
} from '../types/domain';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { resolveTenantEntitlements } from './entitlementsEngine';

export const KIRANA_DEMO_SHOP_NAME = 'Annapurna Kirana & General Store';

export const KIRANA_DEMO_COMPANY_SETTINGS: CompanySettings = {
  id: 'company',
  legalName: KIRANA_DEMO_SHOP_NAME,
  gstin: '29AABCU9603R1ZJ',
  stateCode: '29',
  address: '27th Main, HSR Layout Sector 1',
  city: 'Bengaluru',
  pincode: '560102',
  phone: '9845011223',
  email: 'demo@annapurnakirana.in',
  invoicePrefix: 'RF-T1',
  bankName: 'State Bank of India',
  accountNumber: 'XXXX1122',
  ifscCode: 'SBIN0004012',
  upiId: 'annapurnakirana@upi',
  termsAndConditions: 'Goods once sold can be exchanged within 3 days with bill.',
  fosCanSeeAllCustomers: false
};

export const KIRANA_DEMO_OUTLETS: BranchWarehouse[] = [
  { id: 'shop-kirana-hsr', name: 'Annapurna Kirana (HSR Main)', code: 'AK-01', type: 'shop', city: 'Bengaluru', stateCode: '29', active: true },
  { id: 'shop-kirana-kor', name: 'Annapurna Mini Mart (Koramangala)', code: 'AK-02', type: 'shop', city: 'Bengaluru', stateCode: '29', active: true }
];

export function buildKiranaDemoProducts(): ProductSKU[] {
  return [
    { id: 'kir-sugar', skuCode: 'KIR-SUG', barcode: '8901001000011', name: 'Loose Sugar (Fine) 1kg', brand: 'Annapurna', category: 'Staples', principalId: 'sup-kir-1', hsnCode: '1701', gstRate: 5, cessRate: 0, uom: 'KG', mrp: 52, purchasePrice: 41, sellingPrice: 48, reorderLevel: 25, active: true, version: 1, channels: ['retail'], isLooseItem: true, looseUnit: 'KG', quickKeyFavorite: true, localNicknames: ['चीनी', 'शक्कर', 'cheeni', 'sugar'] },
    { id: 'kir-atta', skuCode: 'KIR-ATT', barcode: '8901725121112', name: 'Aashirvaad Chakki Atta 5kg', brand: 'Aashirvaad', category: 'Staples', principalId: 'sup-kir-1', hsnCode: '1101', gstRate: 5, cessRate: 0, uom: 'PCS', mrp: 265, purchasePrice: 222, sellingPrice: 252, reorderLevel: 12, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['आटा', 'atta', 'aata'] },
    { id: 'kir-dal', skuCode: 'KIR-DAL', barcode: '8901001000035', name: 'Toor Dal Premium 1kg', brand: 'Annapurna', category: 'Pulses', principalId: 'sup-kir-1', hsnCode: '0713', gstRate: 0, cessRate: 0, uom: 'KG', mrp: 168, purchasePrice: 138, sellingPrice: 158, reorderLevel: 15, active: true, version: 1, channels: ['retail'], isLooseItem: true, looseUnit: 'KG', quickKeyFavorite: true, localNicknames: ['दाल', 'तूर दाल', 'toor dal'] },
    { id: 'kir-oil', skuCode: 'KIR-OIL', barcode: '8901491101813', name: 'Fortune Sunflower Oil 1L', brand: 'Fortune', category: 'Edible Oil', principalId: 'sup-kir-1', hsnCode: '1512', gstRate: 5, cessRate: 0, uom: 'LTR', mrp: 155, purchasePrice: 131, sellingPrice: 146, reorderLevel: 20, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['तेल', 'tel', 'sunflower oil'] },
    { id: 'kir-tea', skuCode: 'KIR-TEA', barcode: '8901030705113', name: 'Red Label Tea 250g', brand: 'Brooke Bond', category: 'Beverages', principalId: 'sup-kir-2', hsnCode: '0902', gstRate: 5, cessRate: 0, uom: 'PCS', mrp: 155, purchasePrice: 126, sellingPrice: 148, reorderLevel: 12, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['चाय', 'पत्ती', 'chai'] },
    { id: 'kir-soap', skuCode: 'KIR-SOP', barcode: '8901030865213', name: 'Lux Bath Soap 100g', brand: 'Lux', category: 'Personal Care', principalId: 'sup-kir-2', hsnCode: '3401', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 42, purchasePrice: 31, sellingPrice: 40, reorderLevel: 30, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['साबुन', 'sabun', 'soap'] },
    { id: 'kir-salt', skuCode: 'KIR-SLT', barcode: '8904043901015', name: 'Tata Iodised Salt 1kg', brand: 'Tata', category: 'Staples', principalId: 'sup-kir-1', hsnCode: '2501', gstRate: 0, cessRate: 0, uom: 'PCS', mrp: 28, purchasePrice: 22, sellingPrice: 27, reorderLevel: 25, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['नमक', 'namak', 'salt'] },
    { id: 'kir-biscuit', skuCode: 'KIR-BIS', barcode: '8901719110016', name: 'Parle-G Gold Biscuits 250g', brand: 'Parle', category: 'Snacks', principalId: 'sup-kir-2', hsnCode: '1905', gstRate: 18, cessRate: 0, uom: 'PCS', mrp: 30, purchasePrice: 23, sellingPrice: 29, reorderLevel: 24, active: true, version: 1, channels: ['retail'], quickKeyFavorite: true, localNicknames: ['बिस्कुट', 'biscuit'] }
  ];
}

export function buildKiranaDemoBatches(products: ProductSKU[] = buildKiranaDemoProducts()): InventoryBatch[] {
  return products.map((p, idx) => ({
    id: `kbat-${idx + 1}`,
    skuId: p.id,
    warehouseId: 'shop-kirana-hsr',
    batchNumber: `AK26-${String(idx + 1).padStart(2, '0')}`,
    mfgDate: '2026-11-01',
    expiryDate: idx === 7 ? '2027-01-12' : '2027-09-30',
    qtyAvailable: 40 + idx * 5,
    mrp: p.mrp,
    purchasePrice: p.purchasePrice,
    sellingPrice: p.sellingPrice
  }));
}

export function buildKiranaDemoOffers(): RetailOffer[] {
  return [
    {
      id: 'kir-off-soap',
      name: 'Lux Soap Pack of 3 — 10% Off',
      type: 'QUANTITY_SLAB',
      scope: 'ITEM',
      active: true,
      startDate: '2026-12-01',
      endDate: '2027-03-31',
      overlapRule: 'BEST_OF_GROUP',
      priority: 10,
      costBearer: 'MANUFACTURER',
      skuIds: ['kir-soap'],
      slabTiers: [{ minQty: 3, discountPercent: 10 }],
      createdBy: 'Owner',
      createdAt: getIstDateTimeIso()
    },
    {
      id: 'kir-off-bill500',
      name: 'Kirana Basket ₹500+ — Flat ₹25 Off',
      type: 'BILL_VALUE',
      scope: 'BILL',
      active: true,
      startDate: '2026-12-01',
      endDate: '2027-03-31',
      overlapRule: 'STACKABLE',
      priority: 5,
      costBearer: 'SHOP',
      minBillAmountINR: 500,
      discountRupees: 25,
      createdBy: 'Owner',
      createdAt: getIstDateTimeIso()
    }
  ];
}

export function buildKiranaDemoKhataCustomers(): RetailKhataCustomer[] {
  const now = getIstDateTimeIso();
  const today = getIstDateIso();
  return [
    { id: 'kir-kh-1', name: 'Sunita Verma (Flat 204)', mobile: '9845022334', accountType: 'MONTHLY_PAY_LATER', billingDayOfMonth: 5, creditLimitINR: 5000, currentBalanceINR: 1240, unallocatedAdvanceINR: 0, oldestUnpaidDueDate: '2026-12-05', lastPaymentDate: today, active: true, version: 1, mobileConsentGiven: true, mobileConsentAt: now, createdAt: now },
    { id: 'kir-kh-2', name: 'Ramesh Nair (House 19)', mobile: '9845066778', accountType: 'STANDARD', creditLimitINR: 3000, currentBalanceINR: 480, unallocatedAdvanceINR: 0, oldestUnpaidDueDate: '2026-12-12', active: true, version: 1, mobileConsentGiven: true, mobileConsentAt: now, createdAt: now }
  ];
}

export const KIRANA_DEMO_WHATSAPP_SAMPLE = '2 kg cheeni, 1 packet atta\n500 gm चाय\n2 soap';


/**
 * Canonical TenantOrganisation for Annapurna Kirana & General Store (RetailFlow Demo):
 * Explicitly sets customerType = 'RETAILER' + planId = 'ENTERPRISE' + resolved entitlements
 * so ALL 13/13 RetailFlow modules are ACTIVE and RetailFlow is NEVER locked in Demo Mode!
 */
export function buildKiranaDemoTenantOrg(): TenantOrganisation {
  const base: TenantOrganisation = {
    tenantId: 'demo-kirana-annapurna',
    companyName: KIRANA_DEMO_COMPANY_SETTINGS.legalName,
    gstin: KIRANA_DEMO_COMPANY_SETTINGS.gstin,
    stateCode: KIRANA_DEMO_COMPANY_SETTINGS.stateCode,
    ownerUid: 'demo-rf-retail_owner',
    ownerEmail: 'retail_owner@annapurnakirana.in',
    planId: 'ENTERPRISE',
    status: 'ACTIVE',
    accessExpiresAtMs: Date.now() + 365 * 86400000,
    activeUsersCount: 4,
    warehousesCount: 2,
    monthlyInvoicesCount: 120,
    customerType: 'RETAILER',
    createdAt: '2026-12-01T09:00:00+05:30'
  };
  return {
    ...base,
    entitlements: resolveTenantEntitlements(base) ?? undefined
  };
}
