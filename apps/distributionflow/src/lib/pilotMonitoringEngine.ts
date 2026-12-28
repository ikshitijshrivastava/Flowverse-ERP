import type {
  PaymentMode,
  PilotDataSourceMode,
  PilotDeviceHealthStatus,
  PilotOpEventType,
  PilotOperationalEvent,
  PilotPaymentSummaryMode,
  RetailBill,
  RetailCreditNote,
  RetailPurchaseBill,
  RetailStockCountSession,
  StockMovement
} from '../types/domain';
import { APP_VERSION_INFO } from './appVersion';
import { round2 } from './gstEngine';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { sanitizePilotText } from './pilotTelemetryEngine';

const PILOT_OPS_EVENTS_STORAGE_KEY = 'distflow_pilot_ops_events_v68';
const PILOT_OPS_SIM_STORAGE_KEY = 'distflow_pilot_ops_sim_v68';
const MAX_LOCAL_PILOT_OPS_EVENTS = 1200;

const memoryLiveOpsEvents = new Map<string, PilotOperationalEvent>();
const memorySimOpsEvents = new Map<string, PilotOperationalEvent>();

export interface PilotShopDescriptor {
  tenantId: string;
  shopId: string;
  shopLabel: string;
  shopLabelHi: string;
  defaultTillId: string;
  city: string;
}

export const THREE_PILOT_DEMO_SHOPS: readonly PilotShopDescriptor[] = [
  {
    tenantId: 'pilot-shop-tenant-1',
    shopId: 'SHOP-1',
    shopLabel: 'Shop 1 — Annapurna Kirana Mart',
    shopLabelHi: 'दुकान 1 — अन्नपूर्णा किराना मार्ट',
    defaultTillId: 'RF-S1-T1',
    city: 'Bengaluru'
  },
  {
    tenantId: 'pilot-shop-tenant-2',
    shopId: 'SHOP-2',
    shopLabel: 'Shop 2 — Balaji Super Bazaar',
    shopLabelHi: 'दुकान 2 — बालाजी सुपर बाज़ार',
    defaultTillId: 'RF-S2-T1',
    city: 'Pune'
  },
  {
    tenantId: 'pilot-shop-tenant-3',
    shopId: 'SHOP-3',
    shopLabel: 'Shop 3 — Lakshmi General & Medical',
    shopLabelHi: 'दुकान 3 — लक्ष्मी जनरल व मेडिकल',
    defaultTillId: 'RF-S3-T1',
    city: 'Lucknow'
  }
];

function cleanIdPart(raw: string, fallback: string, maxLen: number = 48): string {
  const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || fallback;
}

/**
 * Deterministic idempotency key guarantees identical POS events are NEVER double-counted
 * across offline retries, sync replays, or repeated taps.
 */
export function buildPilotEventIdempotencyKey(
  tenantId: string,
  shopId: string,
  eventType: PilotOpEventType,
  sourceEntityId: string
): string {
  return [
    cleanIdPart(tenantId, 'tenant', 36),
    cleanIdPart(shopId, 'shop', 24),
    cleanIdPart(eventType, 'ev', 20),
    cleanIdPart(sourceEntityId, 'ent', 48)
  ].join('__');
}

export function resolveTenantDataMode(tenantId: string, explicitMode?: PilotDataSourceMode): PilotDataSourceMode {
  if (explicitMode) return explicitMode;
  const low = (tenantId || '').toLowerCase();
  if (low.includes('sim')) return 'SIMULATED';
  if (low.includes('demo') || low.includes('practice') || low === 'tenant-kirana-demo') return 'DEMO';
  return 'LIVE';
}

export function mapPaymentModeToPilotSummary(mode?: PaymentMode | string): PilotPaymentSummaryMode {
  const up = (mode || 'CASH').toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'CARD') return 'CARD';
  if (up === 'CREDIT' || up === 'KHATA') return 'CREDIT';
  if (up === 'CHEQUE' || up === 'BANK_TRANSFER') return 'CHEQUE';
  if (up === 'SPLIT') return 'SPLIT';
  return 'CASH';
}

export function createPilotOperationalEvent(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  tillId?: string;
  deviceStatus?: PilotDeviceHealthStatus;
  dataMode?: PilotDataSourceMode;
  eventType: PilotOpEventType;
  sourceEntityId: string;
  amountINR?: number;
  taxAmountINR?: number;
  itemCount?: number;
  stockDeltaUnits?: number;
  paymentMode?: PilotPaymentSummaryMode;
  pendingTxCount?: number;
  errorMessage?: string;
  lastSyncAtIst?: string;
  dateIso?: string;
  timestampIst?: string;
}): PilotOperationalEvent {
  const tenantId = cleanIdPart(input.tenantId, 'tenant-unknown', 48);
  const shopId = cleanIdPart(input.shopId, 'SHOP-1', 32);
  const key = buildPilotEventIdempotencyKey(tenantId, shopId, input.eventType, input.sourceEntityId);
  const nowIst = input.timestampIst || getIstDateTimeIso();
  const dateIso = input.dateIso || nowIst.slice(0, 10) || getIstDateIso();
  const mode = resolveTenantDataMode(tenantId, input.dataMode);

  return {
    id: key,
    idempotencyKey: key,
    tenantId,
    shopId,
    shopLabel: sanitizePilotText(input.shopLabel || shopId, 60) || shopId,
    tillId: cleanIdPart(input.tillId || 'T1', 'T1', 24),
    deviceStatus: input.deviceStatus ?? (typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'ONLINE'),
    dataMode: mode,
    eventType: input.eventType,
    sourceEntityId: cleanIdPart(input.sourceEntityId, 'entity', 60),
    dateIso,
    timestampIst: nowIst,
    amountINR: round2(Number.isFinite(input.amountINR) ? Number(input.amountINR) : 0),
    taxAmountINR: typeof input.taxAmountINR === 'number' ? round2(input.taxAmountINR) : undefined,
    itemCount: typeof input.itemCount === 'number' ? Math.max(0, Math.round(input.itemCount)) : undefined,
    stockDeltaUnits: typeof input.stockDeltaUnits === 'number' ? round2(input.stockDeltaUnits) : undefined,
    paymentMode: input.paymentMode,
    pendingTxCount: typeof input.pendingTxCount === 'number' ? Math.max(0, Math.round(input.pendingTxCount)) : undefined,
    errorMessage: input.errorMessage ? sanitizePilotText(input.errorMessage, 180) : undefined,
    lastSyncAtIst: input.lastSyncAtIst,
    appVersion: APP_VERSION_INFO.version,
    hasPersonalData: false
  };
}

function readEventMap(storageKey: string, mem: Map<string, PilotOperationalEvent>): Map<string, PilotOperationalEvent> {
  const out = new Map<string, PilotOperationalEvent>(mem);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const arr = JSON.parse(raw) as PilotOperationalEvent[];
        if (Array.isArray(arr)) {
          for (const ev of arr) {
            if (ev && ev.idempotencyKey) out.set(ev.idempotencyKey, ev);
          }
        }
      }
    }
  } catch { /* fallback */ }
  return out;
}

function writeEventMap(storageKey: string, mem: Map<string, PilotOperationalEvent>, map: Map<string, PilotOperationalEvent>): void {
  const sorted = Array.from(map.values())
    .sort((a, b) => b.timestampIst.localeCompare(a.timestampIst))
    .slice(0, MAX_LOCAL_PILOT_OPS_EVENTS);
  mem.clear();
  for (const ev of sorted) mem.set(ev.idempotencyKey, ev);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(sorted));
    }
  } catch { /* ignore */ }
}

export function loadLocalPilotOpsEvents(bucket: 'LIVE' | 'SIMULATED' = 'LIVE'): PilotOperationalEvent[] {
  const map =
    bucket === 'SIMULATED'
      ? readEventMap(PILOT_OPS_SIM_STORAGE_KEY, memorySimOpsEvents)
      : readEventMap(PILOT_OPS_EVENTS_STORAGE_KEY, memoryLiveOpsEvents);
  return Array.from(map.values()).sort((a, b) => b.timestampIst.localeCompare(a.timestampIst));
}

export function clearPilotMonitoringStoresForTests(bucket: 'ALL' | 'LIVE' | 'SIMULATED' = 'ALL'): void {
  if (bucket === 'ALL' || bucket === 'LIVE') {
    memoryLiveOpsEvents.clear();
    try { window.localStorage.removeItem(PILOT_OPS_EVENTS_STORAGE_KEY); } catch { /* ignore */ }
  }
  if (bucket === 'ALL' || bucket === 'SIMULATED') {
    memorySimOpsEvents.clear();
    try { window.localStorage.removeItem(PILOT_OPS_SIM_STORAGE_KEY); } catch { /* ignore */ }
  }
}

/**
 * Idempotently stores an operational event locally (returns duplicate=true if already counted)
 * and best-effort syncs LIVE events to Firestore via dynamic import (zero static firestore bundle impact).
 */
export async function ingestPilotOperationalEvent(
  event: PilotOperationalEvent,
  options?: { syncCloud?: boolean }
): Promise<{ accepted: boolean; duplicate: boolean; syncedToCloud: boolean; event: PilotOperationalEvent }> {
  const isSim = event.dataMode === 'SIMULATED' || event.dataMode === 'DEMO';
  const storageKey = isSim ? PILOT_OPS_SIM_STORAGE_KEY : PILOT_OPS_EVENTS_STORAGE_KEY;
  const mem = isSim ? memorySimOpsEvents : memoryLiveOpsEvents;

  const map = readEventMap(storageKey, mem);
  if (map.has(event.idempotencyKey)) {
    return { accepted: false, duplicate: true, syncedToCloud: false, event };
  }
  map.set(event.idempotencyKey, event);
  writeEventMap(storageKey, mem, map);

  // Only LIVE events ever sync to production Firestore! SIMULATED/DEMO events stay strictly local!
  if (options?.syncCloud === false || event.dataMode !== 'LIVE') {
    return { accepted: true, duplicate: false, syncedToCloud: false, event };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { accepted: true, duplicate: false, syncedToCloud: false, event };
  }

  try {
    const mod = await import('./storageVendorRetailService');
    const res = await mod.savePilotOperationalEventInFirestore(event);
    return { accepted: true, duplicate: false, syncedToCloud: res.ok, event };
  } catch {
    return { accepted: true, duplicate: false, syncedToCloud: false, event };
  }
}

// ===== ACTUAL RETAIL POS / PURCHASE / STOCK / SYNC EVENT EMITTERS =====

export async function emitPosBillOperationalEvents(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  bill: RetailBill;
  pendingTxCount: number;
  isOnline: boolean;
  paymentModeOverride?: PilotPaymentSummaryMode;
  dataMode?: PilotDataSourceMode;
  syncCloud?: boolean;
}): Promise<PilotOperationalEvent[]> {
  const totalQty = round2(input.bill.lines.reduce((s, ln) => s + (ln.qty || 0), 0));
  const payMode = input.paymentModeOverride ?? mapPaymentModeToPilotSummary(input.bill.paymentMode);
  const deviceStatus: PilotDeviceHealthStatus = input.isOnline ? 'ONLINE' : 'OFFLINE';

  const billEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.bill.tillId,
    deviceStatus,
    dataMode: input.dataMode,
    eventType: 'POS_BILL',
    sourceEntityId: input.bill.id,
    amountINR: input.bill.grandTotal,
    taxAmountINR: round2((input.bill.totalCgst || 0) + (input.bill.totalSgst || 0) + (input.bill.totalIgst || 0)),
    itemCount: input.bill.lines.length,
    stockDeltaUnits: -totalQty,
    paymentMode: payMode,
    pendingTxCount: input.pendingTxCount,
    lastSyncAtIst: input.bill.syncedAt
  });

  const payEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.bill.tillId,
    deviceStatus,
    dataMode: input.dataMode,
    eventType: 'PAYMENT',
    sourceEntityId: `pay_${input.bill.id}`,
    amountINR: input.bill.grandTotal,
    paymentMode: payMode,
    pendingTxCount: input.pendingTxCount
  });

  const stockEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.bill.tillId,
    deviceStatus,
    dataMode: input.dataMode,
    eventType: 'STOCK_MOVEMENT',
    sourceEntityId: `stk_bill_${input.bill.id}`,
    amountINR: input.bill.grandTotal,
    itemCount: input.bill.lines.length,
    stockDeltaUnits: -totalQty
  });

  await Promise.all([
    ingestPilotOperationalEvent(billEv, { syncCloud: input.syncCloud }),
    ingestPilotOperationalEvent(payEv, { syncCloud: input.syncCloud }),
    ingestPilotOperationalEvent(stockEv, { syncCloud: input.syncCloud })
  ]);
  return [billEv, payEv, stockEv];
}

export async function emitPosReturnOperationalEvents(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  tillId?: string;
  creditNote: RetailCreditNote;
  returnedUnits: number;
  isOnline: boolean;
  dataMode?: PilotDataSourceMode;
  syncCloud?: boolean;
}): Promise<PilotOperationalEvent[]> {
  const deviceStatus: PilotDeviceHealthStatus = input.isOnline ? 'ONLINE' : 'OFFLINE';
  const retEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.tillId || 'T1',
    deviceStatus,
    dataMode: input.dataMode,
    eventType: 'POS_RETURN',
    sourceEntityId: input.creditNote.id,
    amountINR: input.creditNote.totalCreditINR,
    stockDeltaUnits: Math.abs(input.returnedUnits)
  });

  const stkEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.tillId || 'T1',
    deviceStatus,
    dataMode: input.dataMode,
    eventType: 'STOCK_MOVEMENT',
    sourceEntityId: `stk_ret_${input.creditNote.id}`,
    amountINR: input.creditNote.totalCreditINR,
    stockDeltaUnits: Math.abs(input.returnedUnits)
  });

  await Promise.all([
    ingestPilotOperationalEvent(retEv, { syncCloud: input.syncCloud }),
    ingestPilotOperationalEvent(stkEv, { syncCloud: input.syncCloud })
  ]);
  return [retEv, stkEv];
}

export async function emitPurchaseOperationalEvents(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  purchaseBill: RetailPurchaseBill;
  stockMovements?: StockMovement[];
  dataMode?: PilotDataSourceMode;
  syncCloud?: boolean;
}): Promise<PilotOperationalEvent[]> {
  const inwardQty = round2(
    (input.stockMovements ?? []).reduce((s, m) => s + Math.abs(m.quantityDelta || 0), 0) ||
      input.purchaseBill.lines.reduce((s, l) => s + (l.receivedGoodQty || l.billedQty || 0), 0)
  );
  const purchEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: 'PURCH-DESK',
    deviceStatus: 'ONLINE',
    dataMode: input.dataMode,
    eventType: 'PURCHASE',
    sourceEntityId: input.purchaseBill.id,
    amountINR: input.purchaseBill.netPayableINR,
    taxAmountINR: round2((input.purchaseBill.cgstAmount || 0) + (input.purchaseBill.sgstAmount || 0) + (input.purchaseBill.igstAmount || 0)),
    itemCount: input.purchaseBill.lines.length,
    stockDeltaUnits: inwardQty
  });

  const stkEv = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: 'PURCH-DESK',
    deviceStatus: 'ONLINE',
    dataMode: input.dataMode,
    eventType: 'STOCK_MOVEMENT',
    sourceEntityId: `stk_pur_${input.purchaseBill.id}`,
    amountINR: input.purchaseBill.netPayableINR,
    itemCount: input.purchaseBill.lines.length,
    stockDeltaUnits: inwardQty
  });

  await Promise.all([
    ingestPilotOperationalEvent(purchEv, { syncCloud: input.syncCloud }),
    ingestPilotOperationalEvent(stkEv, { syncCloud: input.syncCloud })
  ]);
  return [purchEv, stkEv];
}

export async function emitStockCountOperationalEvent(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  session: RetailStockCountSession;
  dataMode?: PilotDataSourceMode;
  syncCloud?: boolean;
}): Promise<PilotOperationalEvent> {
  const netDelta = round2(input.session.lines.reduce((s, l) => s + (l.varianceQty || 0), 0));
  const ev = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: 'STOCK-DESK',
    deviceStatus: 'ONLINE',
    dataMode: input.dataMode,
    eventType: 'STOCK_MOVEMENT',
    sourceEntityId: input.session.id,
    amountINR: Math.abs(input.session.totalVarianceValueINR || 0),
    itemCount: input.session.lines.length,
    stockDeltaUnits: netDelta
  });
  await ingestPilotOperationalEvent(ev, { syncCloud: input.syncCloud });
  return ev;
}

export async function emitSyncStatusOperationalEvent(input: {
  tenantId: string;
  shopId: string;
  shopLabel?: string;
  tillId?: string;
  syncId: string;
  ok: boolean;
  isOnline: boolean;
  pendingTxCount: number;
  lastSyncAtIst?: string;
  errorMessage?: string;
  dataMode?: PilotDataSourceMode;
  syncCloud?: boolean;
}): Promise<PilotOperationalEvent> {
  const ev = createPilotOperationalEvent({
    tenantId: input.tenantId,
    shopId: input.shopId,
    shopLabel: input.shopLabel,
    tillId: input.tillId || 'T1',
    deviceStatus: !input.isOnline ? 'OFFLINE' : input.ok ? 'ONLINE' : 'DEGRADED',
    dataMode: input.dataMode,
    eventType: input.ok ? 'SYNC_HEARTBEAT' : 'SYNC_ERROR',
    sourceEntityId: input.syncId,
    pendingTxCount: input.pendingTxCount,
    lastSyncAtIst: input.ok ? input.lastSyncAtIst || getIstDateTimeIso() : input.lastSyncAtIst,
    errorMessage: input.ok ? undefined : input.errorMessage || 'Cloud sync retry pending'
  });
  await ingestPilotOperationalEvent(ev, { syncCloud: input.syncCloud });
  return ev;
}

// ===== DEDUPLICATION, STRICT ISOLATION & CONSOLIDATED / PER-SHOP REPORTING =====

export function deduplicatePilotEvents(events: readonly PilotOperationalEvent[]): {
  uniqueEvents: PilotOperationalEvent[];
  duplicatesPreventedCount: number;
} {
  const map = new Map<string, PilotOperationalEvent>();
  let dup = 0;
  for (const ev of events) {
    if (!ev || !ev.idempotencyKey) continue;
    if (map.has(ev.idempotencyKey)) {
      dup += 1;
      continue;
    }
    map.set(ev.idempotencyKey, ev);
  }
  const uniqueEvents = Array.from(map.values()).sort((a, b) => b.timestampIst.localeCompare(a.timestampIst));
  return { uniqueEvents, duplicatesPreventedCount: dup };
}

export function filterIsolatedPilotEvents(
  events: readonly PilotOperationalEvent[],
  filter: {
    allowedModes: readonly PilotDataSourceMode[];
    tenantId?: string;
    shopId?: string;
  }
): PilotOperationalEvent[] {
  return events.filter((ev) => {
    if (!filter.allowedModes.includes(ev.dataMode)) return false;
    if (filter.tenantId && ev.tenantId !== filter.tenantId) return false;
    if (filter.shopId && ev.shopId !== filter.shopId) return false;
    return true;
  });
}

export interface PilotShopOperationalReport {
  tenantId: string;
  shopId: string;
  shopLabel: string;
  dataMode: PilotDataSourceMode;
  grossSalesINR: number;
  returnsINR: number;
  netSalesINR: number;
  taxCollectedINR: number;
  billsCount: number;
  returnsCount: number;
  purchasesCount: number;
  purchasesINR: number;
  stockMovementsCount: number;
  stockInwardUnits: number;
  stockOutwardUnits: number;
  netStockDeltaUnits: number;
  paymentTotalsINR: Record<PilotPaymentSummaryMode, number>;
  activeTills: string[];
  deviceStatus: PilotDeviceHealthStatus;
  lastSyncAtIst: string | null;
  pendingTxCount: number;
  errorsCount: number;
  recentErrors: string[];
  lastEventAtIst: string | null;
}

export interface ThreeShopPilotMonitoringReport {
  viewMode: 'LIVE' | 'SIMULATED';
  generatedAtIst: string;
  totalEventsProcessed: number;
  duplicatesPreventedCount: number;
  consolidated: {
    shopsMonitoredCount: number;
    grossSalesINR: number;
    returnsINR: number;
    netSalesINR: number;
    taxCollectedINR: number;
    billsCount: number;
    returnsCount: number;
    purchasesCount: number;
    purchasesINR: number;
    stockMovementsCount: number;
    netStockDeltaUnits: number;
    paymentTotalsINR: Record<PilotPaymentSummaryMode, number>;
    onlineDevicesCount: number;
    offlineOrDegradedCount: number;
    totalPendingTxCount: number;
    totalErrorsCount: number;
  };
  shops: PilotShopOperationalReport[];
  events: PilotOperationalEvent[];
}

function emptyPaymentTotals(): Record<PilotPaymentSummaryMode, number> {
  return { CASH: 0, UPI: 0, CARD: 0, CREDIT: 0, CHEQUE: 0, SPLIT: 0 };
}

export function computeThreeShopPilotMonitoringReport(input: {
  events: readonly PilotOperationalEvent[];
  viewMode: 'LIVE' | 'SIMULATED';
  registeredShops?: readonly PilotShopDescriptor[];
  tenantScopeId?: string;
}): ThreeShopPilotMonitoringReport {
  // CRITICAL RULE: LIVE view accepts ONLY 'LIVE' events — NEVER shows SIMULATED or DEMO data as real performance!
  const allowedModes: PilotDataSourceMode[] = input.viewMode === 'LIVE' ? ['LIVE'] : ['SIMULATED', 'DEMO'];
  const scoped = filterIsolatedPilotEvents(input.events, {
    allowedModes,
    tenantId: input.tenantScopeId
  });
  const { uniqueEvents, duplicatesPreventedCount } = deduplicatePilotEvents(scoped);

  // Strictly isolate each shop by composite key `${tenantId}::${shopId}` so two tenants with the same shopId NEVER collide!
  const shopMap = new Map<string, PilotShopOperationalReport>();
  const ensureShop = (tenantId: string, shopId: string, shopLabel: string, mode: PilotDataSourceMode): PilotShopOperationalReport => {
    const compKey = `${tenantId}::${shopId}`;
    let rec = shopMap.get(compKey);
    if (!rec) {
      rec = {
        tenantId,
        shopId,
        shopLabel,
        dataMode: mode,
        grossSalesINR: 0,
        returnsINR: 0,
        netSalesINR: 0,
        taxCollectedINR: 0,
        billsCount: 0,
        returnsCount: 0,
        purchasesCount: 0,
        purchasesINR: 0,
        stockMovementsCount: 0,
        stockInwardUnits: 0,
        stockOutwardUnits: 0,
        netStockDeltaUnits: 0,
        paymentTotalsINR: emptyPaymentTotals(),
        activeTills: [],
        deviceStatus: 'ONLINE',
        lastSyncAtIst: null,
        pendingTxCount: 0,
        errorsCount: 0,
        recentErrors: [],
        lastEventAtIst: null
      };
      shopMap.set(compKey, rec);
    }
    return rec;
  };

  if (input.registeredShops) {
    for (const sh of input.registeredShops) {
      if (input.tenantScopeId && sh.tenantId !== input.tenantScopeId) continue;
      ensureShop(sh.tenantId, sh.shopId, sh.shopLabel, input.viewMode === 'LIVE' ? 'LIVE' : 'SIMULATED');
    }
  }

  // Process chronologically oldest -> newest so latest deviceStatus, pendingTxCount, and lastSyncAtIst reflect current state!
  const chronological = [...uniqueEvents].sort((a, b) => a.timestampIst.localeCompare(b.timestampIst));
  for (const ev of chronological) {
    const sh = ensureShop(ev.tenantId, ev.shopId, ev.shopLabel, ev.dataMode);
    if (ev.tillId && !sh.activeTills.includes(ev.tillId)) sh.activeTills.push(ev.tillId);
    sh.deviceStatus = ev.deviceStatus;
    sh.lastEventAtIst = ev.timestampIst;
    if (ev.lastSyncAtIst) sh.lastSyncAtIst = ev.lastSyncAtIst;
    if (typeof ev.pendingTxCount === 'number') sh.pendingTxCount = ev.pendingTxCount;

    if (ev.eventType === 'POS_BILL') {
      sh.billsCount += 1;
      sh.grossSalesINR = round2(sh.grossSalesINR + ev.amountINR);
      sh.taxCollectedINR = round2(sh.taxCollectedINR + (ev.taxAmountINR ?? 0));
    } else if (ev.eventType === 'POS_RETURN') {
      sh.returnsCount += 1;
      sh.returnsINR = round2(sh.returnsINR + ev.amountINR);
    } else if (ev.eventType === 'PURCHASE') {
      sh.purchasesCount += 1;
      sh.purchasesINR = round2(sh.purchasesINR + ev.amountINR);
    } else if (ev.eventType === 'STOCK_MOVEMENT') {
      sh.stockMovementsCount += 1;
      const d = ev.stockDeltaUnits ?? 0;
      if (d >= 0) sh.stockInwardUnits = round2(sh.stockInwardUnits + d);
      else sh.stockOutwardUnits = round2(sh.stockOutwardUnits + Math.abs(d));
      sh.netStockDeltaUnits = round2(sh.netStockDeltaUnits + d);
    } else if (ev.eventType === 'PAYMENT') {
      const pm = ev.paymentMode ?? 'CASH';
      sh.paymentTotalsINR[pm] = round2(sh.paymentTotalsINR[pm] + ev.amountINR);
    } else if (ev.eventType === 'SYNC_ERROR') {
      sh.errorsCount += 1;
      if (ev.errorMessage && sh.recentErrors.length < 5) {
        sh.recentErrors.unshift(ev.errorMessage);
      }
    }
    sh.netSalesINR = round2(Math.max(0, sh.grossSalesINR - sh.returnsINR));
  }

  const shops = Array.from(shopMap.values()).sort((a, b) => a.shopId.localeCompare(b.shopId));
  const paySum = emptyPaymentTotals();
  for (const s of shops) {
    (Object.keys(paySum) as PilotPaymentSummaryMode[]).forEach((m) => {
      paySum[m] = round2(paySum[m] + s.paymentTotalsINR[m]);
    });
  }

  return {
    viewMode: input.viewMode,
    generatedAtIst: getIstDateTimeIso(),
    totalEventsProcessed: uniqueEvents.length,
    duplicatesPreventedCount,
    consolidated: {
      shopsMonitoredCount: shops.length,
      grossSalesINR: round2(shops.reduce((s, x) => s + x.grossSalesINR, 0)),
      returnsINR: round2(shops.reduce((s, x) => s + x.returnsINR, 0)),
      netSalesINR: round2(shops.reduce((s, x) => s + x.netSalesINR, 0)),
      taxCollectedINR: round2(shops.reduce((s, x) => s + x.taxCollectedINR, 0)),
      billsCount: shops.reduce((s, x) => s + x.billsCount, 0),
      returnsCount: shops.reduce((s, x) => s + x.returnsCount, 0),
      purchasesCount: shops.reduce((s, x) => s + x.purchasesCount, 0),
      purchasesINR: round2(shops.reduce((s, x) => s + x.purchasesINR, 0)),
      stockMovementsCount: shops.reduce((s, x) => s + x.stockMovementsCount, 0),
      netStockDeltaUnits: round2(shops.reduce((s, x) => s + x.netStockDeltaUnits, 0)),
      paymentTotalsINR: paySum,
      onlineDevicesCount: shops.filter((x) => x.deviceStatus === 'ONLINE').length,
      offlineOrDegradedCount: shops.filter((x) => x.deviceStatus !== 'ONLINE').length,
      totalPendingTxCount: shops.reduce((s, x) => s + x.pendingTxCount, 0),
      totalErrorsCount: shops.reduce((s, x) => s + x.errorsCount, 0)
    },
    shops,
    events: uniqueEvents
  };
}

// ===== REALISTIC 3-SHOP DEMO MODE TRANSACTION SIMULATOR =====

const DEMO_PAYMENT_CYCLE: readonly PilotPaymentSummaryMode[] = ['UPI', 'CASH', 'CARD', 'SPLIT', 'CREDIT', 'UPI', 'CASH'];
const DEMO_BILL_AMOUNTS = [185, 420, 650, 295, 1140, 310, 780, 525, 240];
const DEMO_ERROR_MESSAGES = [
  'Temporary Wi-Fi drop during bill batch sync — queued safely offline',
  'Cloud retry timed out on slow 3G — auto-retried on next heartbeat'
];

export function generatePilotDemoEventForShop(input: {
  shopIndex: 0 | 1 | 2;
  kind: 'BILL' | 'RETURN' | 'PURCHASE' | 'STOCK_MOVE' | 'SYNC_OK' | 'SYNC_ERROR';
  seqNumber: number;
}): PilotOperationalEvent[] {
  const shop = THREE_PILOT_DEMO_SHOPS[input.shopIndex];
  const seq = Math.max(1, Math.round(input.seqNumber));
  const nowIst = getIstDateTimeIso();
  const dateIso = nowIst.slice(0, 10);
  const payMode = DEMO_PAYMENT_CYCLE[(seq + input.shopIndex) % DEMO_PAYMENT_CYCLE.length];
  const baseAmt = DEMO_BILL_AMOUNTS[(seq + input.shopIndex * 2) % DEMO_BILL_AMOUNTS.length];
  const events: PilotOperationalEvent[] = [];

  if (input.kind === 'BILL') {
    const entId = `sim-bill-${shop.shopId}-${seq}`;
    const qty = 2 + ((seq + input.shopIndex) % 5);
    const tax = round2(baseAmt * 0.05);
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'POS_BILL', sourceEntityId: entId, amountINR: baseAmt, taxAmountINR: tax,
        itemCount: qty, stockDeltaUnits: -qty, paymentMode: payMode, pendingTxCount: 0,
        lastSyncAtIst: nowIst, dateIso, timestampIst: nowIst
      }),
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'PAYMENT', sourceEntityId: `pay-${entId}`, amountINR: baseAmt,
        paymentMode: payMode, pendingTxCount: 0, lastSyncAtIst: nowIst, dateIso, timestampIst: nowIst
      }),
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'STOCK_MOVEMENT', sourceEntityId: `stk-${entId}`, amountINR: baseAmt,
        itemCount: qty, stockDeltaUnits: -qty, dateIso, timestampIst: nowIst
      })
    );
  } else if (input.kind === 'RETURN') {
    const entId = `sim-ret-${shop.shopId}-${seq}`;
    const retAmt = round2(baseAmt * 0.35);
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'POS_RETURN', sourceEntityId: entId, amountINR: retAmt,
        stockDeltaUnits: 1, lastSyncAtIst: nowIst, dateIso, timestampIst: nowIst
      }),
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'STOCK_MOVEMENT', sourceEntityId: `stk-${entId}`, amountINR: retAmt,
        stockDeltaUnits: 1, dateIso, timestampIst: nowIst
      })
    );
  } else if (input.kind === 'PURCHASE') {
    const entId = `sim-pur-${shop.shopId}-${seq}`;
    const purAmt = round2(baseAmt * 8);
    const purQty = 24 + (input.shopIndex * 6);
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: 'PURCH-DESK', deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'PURCHASE', sourceEntityId: entId, amountINR: purAmt,
        taxAmountINR: round2(purAmt * 0.12), itemCount: 6, stockDeltaUnits: purQty,
        lastSyncAtIst: nowIst, dateIso, timestampIst: nowIst
      }),
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: 'PURCH-DESK', deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'STOCK_MOVEMENT', sourceEntityId: `stk-${entId}`, amountINR: purAmt,
        stockDeltaUnits: purQty, dateIso, timestampIst: nowIst
      })
    );
  } else if (input.kind === 'STOCK_MOVE') {
    const entId = `sim-stk-${shop.shopId}-${seq}`;
    const delta = seq % 2 === 0 ? 5 : -2;
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: 'STOCK-DESK', deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'STOCK_MOVEMENT', sourceEntityId: entId, amountINR: Math.abs(delta) * 45,
        stockDeltaUnits: delta, dateIso, timestampIst: nowIst
      })
    );
  } else if (input.kind === 'SYNC_OK') {
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'ONLINE', dataMode: 'SIMULATED',
        eventType: 'SYNC_HEARTBEAT', sourceEntityId: `sim-sync-${shop.shopId}-${seq}`,
        pendingTxCount: 0, lastSyncAtIst: nowIst, dateIso, timestampIst: nowIst
      })
    );
  } else {
    events.push(
      createPilotOperationalEvent({
        tenantId: shop.tenantId, shopId: shop.shopId, shopLabel: shop.shopLabel,
        tillId: shop.defaultTillId, deviceStatus: 'DEGRADED', dataMode: 'SIMULATED',
        eventType: 'SYNC_ERROR', sourceEntityId: `sim-err-${shop.shopId}-${seq}`,
        pendingTxCount: 2 + input.shopIndex,
        errorMessage: DEMO_ERROR_MESSAGES[seq % DEMO_ERROR_MESSAGES.length],
        dateIso, timestampIst: nowIst
      })
    );
  }

  return events;
}

export async function runThreeShopDemoSimulationCycle(cycleSeq: number): Promise<PilotOperationalEvent[]> {
  const batch: PilotOperationalEvent[] = [
    ...generatePilotDemoEventForShop({ shopIndex: 0, kind: 'BILL', seqNumber: cycleSeq * 10 + 1 }),
    ...generatePilotDemoEventForShop({ shopIndex: 0, kind: 'PURCHASE', seqNumber: cycleSeq * 10 + 2 }),
    ...generatePilotDemoEventForShop({ shopIndex: 0, kind: 'SYNC_OK', seqNumber: cycleSeq * 10 + 3 }),
    ...generatePilotDemoEventForShop({ shopIndex: 1, kind: 'BILL', seqNumber: cycleSeq * 10 + 4 }),
    ...generatePilotDemoEventForShop({ shopIndex: 1, kind: 'RETURN', seqNumber: cycleSeq * 10 + 5 }),
    ...generatePilotDemoEventForShop({ shopIndex: 1, kind: 'STOCK_MOVE', seqNumber: cycleSeq * 10 + 6 }),
    ...generatePilotDemoEventForShop({ shopIndex: 2, kind: 'BILL', seqNumber: cycleSeq * 10 + 7 }),
    ...generatePilotDemoEventForShop({ shopIndex: 2, kind: cycleSeq % 2 === 0 ? 'SYNC_OK' : 'SYNC_ERROR', seqNumber: cycleSeq * 10 + 8 })
  ];
  for (const ev of batch) {
    await ingestPilotOperationalEvent(ev, { syncCloud: false });
  }
  return batch;
}

// ===== DOWNLOADABLE CSV & JSON REPORTS (CONSOLIDATED OR INDIVIDUAL SHOP) =====

function escCsv(val: string | number | null | undefined): string {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function buildPilotMonitoringCsv(
  report: ThreeShopPilotMonitoringReport,
  selectedShopKey?: string // `${tenantId}::${shopId}` or 'ALL'
): string {
  const targetShops =
    selectedShopKey && selectedShopKey !== 'ALL'
      ? report.shops.filter((s) => `${s.tenantId}::${s.shopId}` === selectedShopKey)
      : report.shops;

  const header = [
    'Data Mode',
    'Tenant ID',
    'Shop ID',
    'Shop Name',
    'Device Status',
    'Last Sync (IST)',
    'Pending Tx',
    'Errors',
    'Bills',
    'Gross Sales (INR)',
    'Returns Count',
    'Returns (INR)',
    'Net Sales (INR)',
    'Purchases Count',
    'Purchases (INR)',
    'Stock Movements',
    'Net Stock Delta',
    'Cash (INR)',
    'UPI (INR)',
    'Card (INR)',
    'Credit (INR)',
    'Split (INR)'
  ].join(',');

  const rows = targetShops.map((s) =>
    [
      report.viewMode,
      s.tenantId,
      s.shopId,
      s.shopLabel,
      s.deviceStatus,
      s.lastSyncAtIst || 'Not synced yet',
      s.pendingTxCount,
      s.errorsCount,
      s.billsCount,
      s.grossSalesINR,
      s.returnsCount,
      s.returnsINR,
      s.netSalesINR,
      s.purchasesCount,
      s.purchasesINR,
      s.stockMovementsCount,
      s.netStockDeltaUnits,
      s.paymentTotalsINR.CASH,
      s.paymentTotalsINR.UPI,
      s.paymentTotalsINR.CARD,
      s.paymentTotalsINR.CREDIT,
      s.paymentTotalsINR.SPLIT
    ]
      .map(escCsv)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function buildPilotMonitoringJson(
  report: ThreeShopPilotMonitoringReport,
  selectedShopKey?: string
): string {
  const isIndividual = Boolean(selectedShopKey && selectedShopKey !== 'ALL');
  const shops = isIndividual
    ? report.shops.filter((s) => `${s.tenantId}::${s.shopId}` === selectedShopKey)
    : report.shops;
  const events = isIndividual
    ? report.events.filter((e) => `${e.tenantId}::${e.shopId}` === selectedShopKey)
    : report.events;

  return JSON.stringify(
    {
      schema: 'DISTRIBUTIONFLOW_THREE_SHOP_PILOT_MONITOR_V68',
      dataMode: report.viewMode,
      isRealBusinessPerformance: report.viewMode === 'LIVE',
      scope: isIndividual ? selectedShopKey : 'CONSOLIDATED_ALL_SHOPS',
      generatedAtIst: report.generatedAtIst,
      duplicatesPreventedCount: report.duplicatesPreventedCount,
      consolidated: isIndividual ? undefined : report.consolidated,
      shops,
      eventsCount: events.length,
      events
    },
    null,
    2
  );
}
