import type { PaymentMode } from '../types/domain';
import { getIstDateIso, getIstDateTimeIso } from './istDate';

const SMART_DEFAULTS_PREFIX = 'distflow_smart_defaults_v60_';

export interface RepeatableLineSnapshot {
  skuId: string;
  skuName: string;
  qty: number;
  unitPriceINR: number;
}

export interface SmartDefaultsSnapshot {
  tenantId: string;
  lastCustomerId?: string;
  lastCustomerName?: string;
  lastCustomerPhone?: string;
  lastSupplierId?: string;
  lastSupplierName?: string;
  lastPaymentMode: PaymentMode;
  lastSellingRatesBySku: Record<string, number>;
  lastPurchaseRatesBySku: Record<string, number>;
  lastBillRepeat?: {
    customerName: string;
    customerPhone?: string;
    paymentMode: PaymentMode;
    items: RepeatableLineSnapshot[];
    savedAtIst: string;
  };
  lastPurchaseRepeat?: {
    supplierName: string;
    items: RepeatableLineSnapshot[];
    savedAtIst: string;
  };
  updatedAtIst: string;
}

const memorySmartDefaults = new Map<string, SmartDefaultsSnapshot>();

function storageKey(tenantId: string): string {
  return `${SMART_DEFAULTS_PREFIX}${tenantId || 'default'}`;
}

export function loadSmartDefaults(tenantId: string): SmartDefaultsSnapshot {
  const key = storageKey(tenantId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SmartDefaultsSnapshot>;
        return {
          tenantId,
          lastCustomerId: parsed.lastCustomerId,
          lastCustomerName: parsed.lastCustomerName,
          lastCustomerPhone: parsed.lastCustomerPhone,
          lastSupplierId: parsed.lastSupplierId,
          lastSupplierName: parsed.lastSupplierName,
          lastPaymentMode: parsed.lastPaymentMode ?? 'CASH',
          lastSellingRatesBySku: parsed.lastSellingRatesBySku ?? {},
          lastPurchaseRatesBySku: parsed.lastPurchaseRatesBySku ?? {},
          lastBillRepeat: parsed.lastBillRepeat,
          lastPurchaseRepeat: parsed.lastPurchaseRepeat,
          updatedAtIst: parsed.updatedAtIst ?? getIstDateTimeIso()
        };
      }
    }
  } catch { /* fallback */ }

  return (
    memorySmartDefaults.get(key) ?? {
      tenantId,
      lastPaymentMode: 'CASH',
      lastSellingRatesBySku: {},
      lastPurchaseRatesBySku: {},
      updatedAtIst: getIstDateTimeIso()
    }
  );
}

function persistSmartDefaults(snapshot: SmartDefaultsSnapshot): void {
  const key = storageKey(snapshot.tenantId);
  memorySmartDefaults.set(key, snapshot);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(snapshot));
    }
  } catch { /* ignore */ }
}

export function recordLastSaleSmartDefaults(input: {
  tenantId: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMode: PaymentMode;
  items: RepeatableLineSnapshot[];
}): SmartDefaultsSnapshot {
  const cur = loadSmartDefaults(input.tenantId);
  const nextRates = { ...cur.lastSellingRatesBySku };
  for (const it of input.items) {
    if (it.unitPriceINR > 0) nextRates[it.skuId] = it.unitPriceINR;
  }
  const nowIst = getIstDateTimeIso();
  const next: SmartDefaultsSnapshot = {
    ...cur,
    lastCustomerId: input.customerId ?? cur.lastCustomerId,
    lastCustomerName: input.customerName?.trim() || cur.lastCustomerName,
    lastCustomerPhone: input.customerPhone?.trim() || cur.lastCustomerPhone,
    lastPaymentMode: input.paymentMode,
    lastSellingRatesBySku: nextRates,
    lastBillRepeat:
      input.items.length > 0
        ? {
            customerName: input.customerName?.trim() || 'Walk-In Customer',
            customerPhone: input.customerPhone?.trim() || undefined,
            paymentMode: input.paymentMode,
            items: input.items,
            savedAtIst: nowIst
          }
        : cur.lastBillRepeat,
    updatedAtIst: nowIst
  };
  persistSmartDefaults(next);
  return next;
}

export function recordLastPurchaseSmartDefaults(input: {
  tenantId: string;
  supplierId?: string;
  supplierName: string;
  items: RepeatableLineSnapshot[];
}): SmartDefaultsSnapshot {
  const cur = loadSmartDefaults(input.tenantId);
  const nextRates = { ...cur.lastPurchaseRatesBySku };
  for (const it of input.items) {
    if (it.unitPriceINR > 0) nextRates[it.skuId] = it.unitPriceINR;
  }
  const nowIst = getIstDateTimeIso();
  const next: SmartDefaultsSnapshot = {
    ...cur,
    lastSupplierId: input.supplierId ?? cur.lastSupplierId,
    lastSupplierName: input.supplierName.trim() || cur.lastSupplierName,
    lastPurchaseRatesBySku: nextRates,
    lastPurchaseRepeat:
      input.items.length > 0
        ? {
            supplierName: input.supplierName.trim(),
            items: input.items,
            savedAtIst: nowIst
          }
        : cur.lastPurchaseRepeat,
    updatedAtIst: nowIst
  };
  persistSmartDefaults(next);
  return next;
}

export function getAutoFilledFormDefaults(tenantId: string, skuId?: string): {
  todayDateIst: string;
  customerName: string;
  customerPhone: string;
  supplierName: string;
  paymentMode: PaymentMode;
  lastSellingRateINR?: number;
  lastPurchaseRateINR?: number;
  canRepeatLastBill: boolean;
  canRepeatLastPurchase: boolean;
} {
  const snap = loadSmartDefaults(tenantId);
  return {
    todayDateIst: getIstDateIso(),
    customerName: snap.lastCustomerName || '',
    customerPhone: snap.lastCustomerPhone || '',
    supplierName: snap.lastSupplierName || '',
    paymentMode: snap.lastPaymentMode,
    lastSellingRateINR: skuId ? snap.lastSellingRatesBySku[skuId] : undefined,
    lastPurchaseRateINR: skuId ? snap.lastPurchaseRatesBySku[skuId] : undefined,
    canRepeatLastBill: Boolean(snap.lastBillRepeat && snap.lastBillRepeat.items.length > 0),
    canRepeatLastPurchase: Boolean(snap.lastPurchaseRepeat && snap.lastPurchaseRepeat.items.length > 0)
  };
}
