import type {
  RetailAtomicSyncBundle,
  RetailAuditQueueItem,
  RetailBill,
  RetailCreditNote,
  RetailHeldBill,
  RetailInMemorySummary,
  RetailMissedSale,
  RetailPinCredential,
  RetailShift,
  RetailStorageHealth,
  RetailTill
} from '../types/domain';
import { addMoney, roundMoney } from './moneyMath';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { APP_VERSION_INFO } from './appVersion';

const IDB_NAME_PREFIX = 'distflow_retail_idb_v57_';
const IDB_VERSION = 2;
const LEGACY_LS_PREFIX = 'distflow_retail_pos_store_v52_';
const ROLLBACK_LS_PREFIX = 'distflow_retail_pos_rollback_v56_';

export interface RetailIdbMetadata {
  tills: RetailTill[];
  activeTillId: string;
  claimedSeriesPrefixes: string[];
  shifts: RetailShift[];
  credentials: RetailPinCredential[];
  heldBills: RetailHeldBill[];
  creditNotes: RetailCreditNote[];
  missedSales: RetailMissedSale[];
  lockedDayCloseDates: string[];
  lastSyncedAt?: string;
  migratedFromLocalStorageAt?: string;
}

interface MemoryDbBucket {
  bills: Map<string, RetailBill>;
  syncQueue: Map<string, RetailAtomicSyncBundle>;
  auditQueue: Map<string, RetailAuditQueueItem>;
  meta: Map<string, unknown>;
}

const memoryFallbackDbs = new Map<string, MemoryDbBucket>();
const summaryCacheByTenant = new Map<string, RetailInMemorySummary>();

function getMemoryBucket(tenantId: string): MemoryDbBucket {
  let b = memoryFallbackDbs.get(tenantId);
  if (!b) {
    b = { bills: new Map(), syncQueue: new Map(), auditQueue: new Map(), meta: new Map() };
    memoryFallbackDbs.set(tenantId, b);
  }
  return b;
}

export function clearMemoryIdbFallbackForTests(): void {
  memoryFallbackDbs.clear();
  summaryCacheByTenant.clear();
}

function hasBrowserIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openRetailDb(tenantId: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(`${IDB_NAME_PREFIX}${tenantId}`, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('bills')) {
        const billStore = db.createObjectStore('bills', { keyPath: 'idempotencyKey' });
        billStore.createIndex('by_till', 'tillId', { unique: false });
        billStore.createIndex('by_date', 'billDate', { unique: false });
        billStore.createIndex('by_sync', 'syncStatus', { unique: false });
      }
      if (!db.objectStoreNames.contains('sync_queue')) {
        const qStore = db.createObjectStore('sync_queue', { keyPath: 'idempotencyKey' });
        qStore.createIndex('by_status', 'status', { unique: false });
        qStore.createIndex('by_till', 'tillId', { unique: false });
      }
      if (!db.objectStoreNames.contains('audit_queue')) {
        const aStore = db.createObjectStore('audit_queue', { keyPath: 'idempotencyKey' });
        aStore.createIndex('by_status', 'status', { unique: false });
        aStore.createIndex('by_till', 'tillId', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open RetailFlow IndexedDB'));
  });
}

function idbPut<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`IDB put failed on ${storeName}`));
  });
}

function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`IDB get failed on ${storeName}`));
  });
}

function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`IDB getAll failed on ${storeName}`));
  });
}

export function computeInMemorySummaryFromRecords(
  bills: RetailBill[],
  queue: RetailAtomicSyncBundle[],
  todayIso: string = getIstDateIso()
): RetailInMemorySummary {
  let todayBillsCount = 0;
  let todaySalesINR = 0;
  const lastBillSeqByTill: Record<string, number> = {};

  for (const b of bills) {
    if (b.billDate === todayIso && b.status !== 'VOIDED') {
      todayBillsCount += 1;
      todaySalesINR = addMoney(todaySalesINR, b.grandTotal);
    }
    const seqMatch = b.billNumber.match(/(\d+)$/);
    const seq = seqMatch ? Number.parseInt(seqMatch[1], 10) : 0;
    if (seq > (lastBillSeqByTill[b.tillId] ?? 0)) {
      lastBillSeqByTill[b.tillId] = seq;
    }
  }

  let pendingSyncCount = 0;
  let syncingCount = 0;
  let failedSyncCount = 0;
  let syncedBillsCount = 0;

  if (queue.length > 0) {
    for (const q of queue) {
      if (q.status === 'LOCAL_ONLY') pendingSyncCount += 1;
      else if (q.status === 'SYNCING') syncingCount += 1;
      else if (q.status === 'FAILED') failedSyncCount += 1;
      else if (q.status === 'SYNCED') syncedBillsCount += 1;
    }
  } else {
    for (const b of bills) {
      if (b.syncStatus === 'LOCAL_ONLY') pendingSyncCount += 1;
      else if (b.syncStatus === 'SYNCING') syncingCount += 1;
      else if (b.syncStatus === 'SYNC_ERROR') failedSyncCount += 1;
      else if (b.syncStatus === 'SYNCED') syncedBillsCount += 1;
    }
  }

  return {
    totalBillsCount: bills.length,
    todayBillsCount,
    todaySalesINR: roundMoney(todaySalesINR),
    pendingSyncCount,
    syncingCount,
    failedSyncCount,
    syncedBillsCount,
    lastBillSeqByTill,
    lastUpdatedAt: getIstDateTimeIso()
  };
}

export function getCachedRetailSummary(tenantId: string): RetailInMemorySummary | null {
  return summaryCacheByTenant.get(tenantId) ?? null;
}

export async function putRetailBillRecord(tenantId: string, bill: RetailBill): Promise<void> {
  if (!hasBrowserIndexedDb()) {
    const b = getMemoryBucket(tenantId);
    b.bills.set(bill.idempotencyKey, bill);
    summaryCacheByTenant.set(
      tenantId,
      computeInMemorySummaryFromRecords(Array.from(b.bills.values()), Array.from(b.syncQueue.values()))
    );
    return;
  }
  const db = await openRetailDb(tenantId);
  try {
    await idbPut(db, 'bills', bill);
    const allBills = await idbGetAll<RetailBill>(db, 'bills');
    const allQ = await idbGetAll<RetailAtomicSyncBundle>(db, 'sync_queue');
    summaryCacheByTenant.set(tenantId, computeInMemorySummaryFromRecords(allBills, allQ));
  } finally {
    db.close();
  }
}

export async function getAllRetailBillsFromIdb(tenantId: string): Promise<RetailBill[]> {
  if (!hasBrowserIndexedDb()) {
    return Array.from(getMemoryBucket(tenantId).bills.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  const db = await openRetailDb(tenantId);
  try {
    const rows = await idbGetAll<RetailBill>(db, 'bills');
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } finally {
    db.close();
  }
}

export async function putAtomicSyncBundle(tenantId: string, bundle: RetailAtomicSyncBundle): Promise<void> {
  if (!hasBrowserIndexedDb()) {
    const b = getMemoryBucket(tenantId);
    b.bills.set(bundle.bill.idempotencyKey, bundle.bill);
    b.syncQueue.set(bundle.idempotencyKey, bundle);
    summaryCacheByTenant.set(
      tenantId,
      computeInMemorySummaryFromRecords(Array.from(b.bills.values()), Array.from(b.syncQueue.values()))
    );
    return;
  }
  const db = await openRetailDb(tenantId);
  try {
    await idbPut(db, 'bills', bundle.bill);
    await idbPut(db, 'sync_queue', bundle);
    const allBills = await idbGetAll<RetailBill>(db, 'bills');
    const allQ = await idbGetAll<RetailAtomicSyncBundle>(db, 'sync_queue');
    summaryCacheByTenant.set(tenantId, computeInMemorySummaryFromRecords(allBills, allQ));
  } finally {
    db.close();
  }
}

export async function getAllAtomicSyncBundles(tenantId: string): Promise<RetailAtomicSyncBundle[]> {
  if (!hasBrowserIndexedDb()) {
    return Array.from(getMemoryBucket(tenantId).syncQueue.values());
  }
  const db = await openRetailDb(tenantId);
  try {
    return await idbGetAll<RetailAtomicSyncBundle>(db, 'sync_queue');
  } finally {
    db.close();
  }
}

export async function saveRetailIdbMetadata(tenantId: string, meta: RetailIdbMetadata): Promise<void> {
  if (!hasBrowserIndexedDb()) {
    getMemoryBucket(tenantId).meta.set('workspace_meta', meta);
    return;
  }
  const db = await openRetailDb(tenantId);
  try {
    await idbPut(db, 'meta', { key: 'workspace_meta', value: meta });
  } finally {
    db.close();
  }
}

export async function loadRetailIdbMetadata(tenantId: string): Promise<RetailIdbMetadata | null> {
  if (!hasBrowserIndexedDb()) {
    return (getMemoryBucket(tenantId).meta.get('workspace_meta') as RetailIdbMetadata | undefined) ?? null;
  }
  const db = await openRetailDb(tenantId);
  try {
    const rec = await idbGet<{ key: string; value: RetailIdbMetadata }>(db, 'meta', 'workspace_meta');
    return rec?.value ?? null;
  } finally {
    db.close();
  }
}

export async function migrateLegacyLocalStorageToIdb(tenantId: string): Promise<{
  migrated: boolean;
  migratedBillsCount: number;
  rollbackKey?: string;
}> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { migrated: false, migratedBillsCount: 0 };
  }
  const legacyKey = `${LEGACY_LS_PREFIX}${tenantId}`;
  const rollbackKey = `${ROLLBACK_LS_PREFIX}${tenantId}`;
  const rawLegacy = window.localStorage.getItem(legacyKey);
  if (!rawLegacy) {
    return { migrated: false, migratedBillsCount: 0 };
  }

  const existingMeta = await loadRetailIdbMetadata(tenantId);
  if (existingMeta?.migratedFromLocalStorageAt) {
    return { migrated: false, migratedBillsCount: 0, rollbackKey };
  }

  try {
    const parsed = JSON.parse(rawLegacy) as Partial<{
      tills: RetailTill[];
      activeTillId: string;
      shifts: RetailShift[];
      credentials: RetailPinCredential[];
      bills: RetailBill[];
      heldBills: RetailHeldBill[];
      creditNotes: RetailCreditNote[];
      missedSales: RetailMissedSale[];
      lastSyncedAt?: string;
    }>;

    window.localStorage.setItem(rollbackKey, rawLegacy);

    const bills = Array.isArray(parsed.bills) ? parsed.bills : [];
    for (const bill of bills) {
      await putRetailBillRecord(tenantId, bill);
    }

    const tills = Array.isArray(parsed.tills) ? parsed.tills : [];
    const meta: RetailIdbMetadata = {
      tills,
      activeTillId: parsed.activeTillId || tills[0]?.id || 'till-01',
      claimedSeriesPrefixes: tills.map((t) => t.seriesPrefix),
      shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
      creditNotes: Array.isArray(parsed.creditNotes) ? parsed.creditNotes : [],
      missedSales: Array.isArray(parsed.missedSales) ? parsed.missedSales : [],
      lockedDayCloseDates: [],
      lastSyncedAt: parsed.lastSyncedAt,
      migratedFromLocalStorageAt: getIstDateTimeIso()
    };
    await saveRetailIdbMetadata(tenantId, meta);
    return { migrated: true, migratedBillsCount: bills.length, rollbackKey };
  } catch {
    return { migrated: false, migratedBillsCount: 0 };
  }
}

export function rollbackIdbMigrationToLocalStorage(tenantId: string): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'localStorage unavailable.' };
  }
  const rollbackKey = `${ROLLBACK_LS_PREFIX}${tenantId}`;
  const snapshot = window.localStorage.getItem(rollbackKey);
  if (!snapshot) {
    return { ok: false, error: 'No pre-migration rollback snapshot found on this device.' };
  }
  window.localStorage.setItem(`${LEGACY_LS_PREFIX}${tenantId}`, snapshot);
  return { ok: true };
}

export async function requestPersistentRetailStorage(
  localBillCount: number
): Promise<RetailStorageHealth> {
  const engine: RetailStorageHealth['engine'] = hasBrowserIndexedDb() ? 'INDEXED_DB' : 'MEMORY_FALLBACK';
  let persisted = false;
  let usageBytes = localBillCount * 1600;
  let quotaBytes = 50 * 1024 * 1024;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
      if (!persisted && typeof navigator.storage.persist === 'function') {
        persisted = await navigator.storage.persist();
      }
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number') usageBytes = est.usage;
        if (typeof est.quota === 'number' && est.quota > 0) quotaBytes = est.quota;
      }
    }
  } catch {
    // ignore browser permission rejections
  }

  const usagePercent = quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 100)) : 0;
  let warningLevel: RetailStorageHealth['warningLevel'] = 'OK';
  let warningMessage: string | undefined;

  if (usagePercent >= 90 || localBillCount >= 15000) {
    warningLevel = 'CRITICAL';
    warningMessage = `Device storage is ${usagePercent}% full (${localBillCount} bills). Export backup now and sync pending bills.`;
  } else if (usagePercent >= 70 || localBillCount >= 5000) {
    warningLevel = 'WARN';
    warningMessage = `Device storage is ${usagePercent}% full (${localBillCount} bills). Consider exporting a backup soon.`;
  }

  return {
    engine,
    persisted,
    usageBytes,
    quotaBytes,
    usagePercent,
    localBillCount,
    warningLevel,
    warningMessage
  };
}

export async function exportRetailIdbBackupJson(tenantId: string): Promise<{
  filename: string;
  jsonText: string;
  billCount: number;
  queueCount: number;
}> {
  const bills = await getAllRetailBillsFromIdb(tenantId);
  const queue = await getAllAtomicSyncBundles(tenantId);
  const meta = await loadRetailIdbMetadata(tenantId);

  const payload = {
    schema: 'RETAILFLOW_IDB_BACKUP_V57',
    exportedAtIst: getIstDateTimeIso(),
    versionFooter: APP_VERSION_INFO.exportFooter,
    tenantId,
    summary: computeInMemorySummaryFromRecords(bills, queue),
    meta,
    bills,
    syncQueue: queue
  };

  const jsonText = JSON.stringify(payload, null, 2);
  const filename = `retailflow-offline-backup-${tenantId}-${getIstDateIso()}.json`;
  return { filename, jsonText, billCount: bills.length, queueCount: queue.length };
}


// ===== PHASE 62: OFFLINE AUDIT QUEUE IN INDEXEDDB (SAME LIFECYCLE AS BILLS!) =====

export async function putRetailAuditQueueItem(
  tenantId: string,
  item: RetailAuditQueueItem
): Promise<void> {
  if (!hasBrowserIndexedDb()) {
    getMemoryBucket(tenantId).auditQueue.set(item.idempotencyKey, item);
    return;
  }
  try {
    const db = await openRetailDb(tenantId);
    await idbPut(db, 'audit_queue', item);
    db.close();
  } catch {
    getMemoryBucket(tenantId).auditQueue.set(item.idempotencyKey, item);
  }
}

export async function getAllRetailAuditQueueItems(
  tenantId: string
): Promise<RetailAuditQueueItem[]> {
  if (!hasBrowserIndexedDb()) {
    return Array.from(getMemoryBucket(tenantId).auditQueue.values());
  }
  try {
    const db = await openRetailDb(tenantId);
    const items = await idbGetAll<RetailAuditQueueItem>(db, 'audit_queue');
    db.close();
    return items;
  } catch {
    return Array.from(getMemoryBucket(tenantId).auditQueue.values());
  }
}
