import {
  BranchWarehouse,
  CompanySettings,
  GSTInvoice,
  InventoryBatch,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  Retailer,
  SalesOrder,
  TradeScheme
} from '../types/domain';
import {
  DEMO_BATCHES,
  DEMO_BRANCHES,
  DEMO_INVOICES,
  DEMO_PRINCIPALS,
  DEMO_PRODUCTS,
  DEMO_PURCHASE_INVOICES,
  DEMO_PURCHASE_ORDERS,
  DEMO_RETAILERS,
  DEMO_SALES_ORDERS,
  DEMO_SCHEMES
} from '../data/demoData';
import { DEFAULT_DEMO_COMPANY_SETTINGS } from './teamCompanyEngine';

const PRACTICE_FLAG_PREFIX = 'distflow_practice_mode_v1_';
const memoryPracticeFlags = new Map<string, boolean>();

export function getPracticeTenantId(baseTenantId: string): string {
  const clean = (baseTenantId || 'guest').replace(/^practice_/, '');
  return `practice_${clean}`;
}

export function isPracticeModeEnabled(baseTenantId: string): boolean {
  const key = `${PRACTICE_FLAG_PREFIX}${baseTenantId || 'guest'}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key) === '1';
    }
  } catch {
    // fallback
  }
  return memoryPracticeFlags.get(key) ?? false;
}

export function setPracticeModeEnabled(baseTenantId: string, enabled: boolean): void {
  const key = `${PRACTICE_FLAG_PREFIX}${baseTenantId || 'guest'}`;
  memoryPracticeFlags.set(key, enabled);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (enabled) window.localStorage.setItem(key, '1');
      else window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function wipePracticeModeData(baseTenantId: string): number {
  const practiceTenantId = getPracticeTenantId(baseTenantId);
  setPracticeModeEnabled(baseTenantId, false);
  let removedKeys = 0;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.includes(practiceTenantId)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => {
        window.localStorage.removeItem(k);
        removedKeys += 1;
      });
    }
  } catch {
    // ignore
  }
  return removedKeys;
}

export interface PracticeStarterBundle {
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  principals: PrincipalCompany[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  purchaseOrders: PurchaseOrder[];
  salesOrders: SalesOrder[];
  invoices: GSTInvoice[];
  purchaseInvoices: PurchaseInvoice[];
}

export function buildPracticeStarterBundle(): PracticeStarterBundle {
  const products: ProductSKU[] = [
    {
      ...DEMO_PRODUCTS[0],
      uom: 'PCS',
      purchaseUom: 'BOX',
      conversionFactor: 12,
      purchasePrice: 30,
      sellingPrice: 36,
      mrp: 45,
      rackLocation: 'Rack A1'
    },
    {
      ...DEMO_PRODUCTS[1],
      uom: 'PCS',
      purchaseUom: 'CASE',
      conversionFactor: 24,
      purchasePrice: 15,
      sellingPrice: 18,
      mrp: 20,
      rackLocation: 'Rack B2'
    }
  ];

  const batches: InventoryBatch[] = [
    { ...DEMO_BATCHES[0], qtyAvailable: 120, purchasePrice: 30, sellingPrice: 36, mrp: 45, rackLocation: 'Rack A1' },
    { ...DEMO_BATCHES[1], qtyAvailable: 240, purchasePrice: 30, sellingPrice: 36, mrp: 45, rackLocation: 'Rack A1' },
    { ...DEMO_BATCHES[2], qtyAvailable: 96, purchasePrice: 15, sellingPrice: 18, mrp: 20, rackLocation: 'Rack B2' }
  ];

  return {
    companySettings: {
      ...DEFAULT_DEMO_COMPANY_SETTINGS,
      legalName: 'Practice Traders (Sample Mode)'
    },
    branches: DEMO_BRANCHES.map((b) => ({ ...b })),
    principals: DEMO_PRINCIPALS.map((p) => ({ ...p })),
    retailers: DEMO_RETAILERS.map((r) => ({ ...r })),
    products,
    batches,
    schemes: DEMO_SCHEMES.map((s) => ({ ...s })),
    purchaseOrders: DEMO_PURCHASE_ORDERS.map((po) => ({ ...po })),
    salesOrders: DEMO_SALES_ORDERS.map((so) => ({ ...so })),
    invoices: DEMO_INVOICES.map((inv) => ({ ...inv })),
    purchaseInvoices: DEMO_PURCHASE_INVOICES.map((pi) => ({ ...pi }))
  };
}
