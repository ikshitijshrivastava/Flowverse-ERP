import type { ProductSKU } from '../types/domain';
import { LocalItemSearchIndex } from './localSearchIndex';
import { createRetailPosBill } from './retailFlowEngine';
import { registerRetailTill } from './retailPinAuth';
import { buildAtomicBillSyncBundle } from './retailAtomicSyncEngine';
import { PRODUCT_BUILD_MODE, getBuildModeBudgetKb } from './productBuildMode';
import { APP_VERSION_INFO } from './appVersion';
import { getIstDateTimeIso } from './istDate';

export const PERFORMANCE_TARGETS_MS = {
  searchIndex1000Skus: 50,
  addToCart: 100,
  billSave: 300,
  screenSwitch: 200,
  coldStart4G: 3000,
  warmStart: 1500
} as const;

export interface SpeedTestMetric {
  id: string;
  labelEn: string;
  labelHinglish: string;
  measuredMs: number;
  targetMs: number;
  pass: boolean;
}

export interface SpeedTestReport {
  ranAt: string;
  appVersion: string;
  buildMode: string;
  initialJsBudgetKb: number;
  metrics: SpeedTestMetric[];
  allPassed: boolean;
  navigationStartToInteractiveMs: number | null;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function runOnDeviceSpeedTest(sampleSkuCount: number = 1000): SpeedTestReport {
  const count = Math.max(100, Math.min(5000, sampleSkuCount));
  const syntheticSkus: ProductSKU[] = [];
  for (let i = 0; i < count; i++) {
    syntheticSkus.push({
      id: `spd-sku-${i}`,
      skuCode: `SKU-${String(i).padStart(4, '0')}`,
      barcode: `890100${String(i).padStart(6, '0')}`,
      name: i % 3 === 0 ? `Glow Bath Soap ${i}g` : i % 3 === 1 ? `Assam Tea Pack ${i}g` : `Basmati Rice ${i}kg`,
      brand: i % 2 === 0 ? 'Glow' : 'AssamGold',
      category: 'Grocery',
      principalId: 'pr-1',
      hsnCode: '3401',
      gstRate: 18,
      cessRate: 0,
      uom: 'PCS',
      mrp: 50,
      purchasePrice: 30,
      sellingPrice: 45,
      reorderLevel: 10,
      active: true,
      channels: ['retail']
    });
  }

  const index = new LocalItemSearchIndex();
  index.addAll(syntheticSkus.map((s) => ({ id: s.id, name: s.name, skuCode: s.skuCode, barcode: s.barcode, brand: s.brand, category: s.category })));
  const tSearchStart = nowMs();
  index.search('glow soap', 30);
  index.search('890100000500', 10);
  const searchMs = Math.round((nowMs() - tSearchStart) * 100) / 100;

  const tCartStart = nowMs();
  const cart: Array<{ sku: ProductSKU; qty: number }> = [];
  for (let i = 0; i < 20; i++) cart.push({ sku: syntheticSkus[i], qty: 2 });
  const cartSum = cart.reduce((s, c) => s + c.sku.sellingPrice * c.qty, 0);
  const addToCartMs = Math.round((nowMs() - tCartStart) * 100) / 100;

  const till = registerRetailTill({
    id: 'spd-till-1',
    outletId: 'shop-1',
    name: 'Speed Test Till',
    deviceFingerprint: 'SPD-DEV-001',
    seriesPrefix: 'RF-SPD',
    registeredBy: 'SpeedTest'
  });
  const tBillStart = nowMs();
  const billRes = createRetailPosBill({
    till,
    shiftId: 'sh-spd',
    gstStatus: 'REGULAR',
    priceTier: 'RETAIL_STANDARD',
    items: cart.slice(0, 10),
    paymentMode: 'CASH',
    cashierUid: 'spd-u',
    cashierName: 'Speed Tester'
  });
  if (billRes.ok) {
    buildAtomicBillSyncBundle({ bill: billRes.bill, till: billRes.updatedTill, billSeq: 1 });
  }
  const billSaveMs = Math.round((nowMs() - tBillStart) * 100) / 100;

  const tSwitchStart = nowMs();
  const filtered = syntheticSkus.filter((s) => s.active && s.sellingPrice <= 50).slice(0, 40);
  const screenSwitchMs = Math.round((nowMs() - tSwitchStart) * 100) / 100;

  if (cartSum < 0 || filtered.length < 0) throw new Error('Benchmark invariant error');

  let navInteractiveMs: number | null = null;
  try {
    if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      if (nav && nav.domInteractive > 0) navInteractiveMs = Math.round(nav.domInteractive);
    }
  } catch {
    navInteractiveMs = null;
  }

  const metrics: SpeedTestMetric[] = [
    { id: 'search_index', labelEn: `Local Search (${count} SKUs)`, labelHinglish: `लोकल आइटम सर्च (${count} आइटम)`, measuredMs: searchMs, targetMs: PERFORMANCE_TARGETS_MS.searchIndex1000Skus, pass: searchMs <= PERFORMANCE_TARGETS_MS.searchIndex1000Skus },
    { id: 'add_to_cart', labelEn: 'Add to Cart & Totals', labelHinglish: 'कार्ट में जोड़ना और कुल गणना', measuredMs: addToCartMs, targetMs: PERFORMANCE_TARGETS_MS.addToCart, pass: addToCartMs <= PERFORMANCE_TARGETS_MS.addToCart },
    { id: 'bill_save', labelEn: 'Bill Save + Atomic Bundle', labelHinglish: 'बिल सेव + Atomic बंडल', measuredMs: billSaveMs, targetMs: PERFORMANCE_TARGETS_MS.billSave, pass: billSaveMs <= PERFORMANCE_TARGETS_MS.billSave },
    { id: 'screen_switch', labelEn: 'Screen Switch Prep', labelHinglish: 'स्क्रीन बदलना', measuredMs: screenSwitchMs, targetMs: PERFORMANCE_TARGETS_MS.screenSwitch, pass: screenSwitchMs <= PERFORMANCE_TARGETS_MS.screenSwitch }
  ];

  return {
    ranAt: getIstDateTimeIso(),
    appVersion: APP_VERSION_INFO.version,
    buildMode: PRODUCT_BUILD_MODE,
    initialJsBudgetKb: getBuildModeBudgetKb(),
    metrics,
    allPassed: metrics.every((m) => m.pass),
    navigationStartToInteractiveMs: navInteractiveMs
  };
}
