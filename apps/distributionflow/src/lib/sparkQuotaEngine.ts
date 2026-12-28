import { addDaysIst, getIstDateIso } from './istDate';
export const SPARK_DAILY_READ_LIMIT = 50000;
export const DEFAULT_HISTORY_WINDOW_DAYS = 90;
export const HISTORY_WINDOW_STEPS: Array<number | null> = [90, 180, 365, null];

const READS_STORAGE_PREFIX = 'distflow_spark_reads_v1_';
const readListeners = new Set<() => void>();
const memoryReadStore = new Map<string, number>();

export interface DailyReadsSnapshot {
  date: string;
  reads: number;
  limit: number;
  percentUsed: number;
  status: 'SAFE' | 'MODERATE' | 'HIGH';
}

export function getTodayIsoDate(referenceDate?: string): string {
  if (referenceDate && /^\d{4}-\d{2}-\d{2}/.test(referenceDate)) {
    return referenceDate.slice(0, 10);
  }
  return getIstDateIso();
}

/**
 * Computes YYYY-MM-DD cutoff date for date-limited Firestore queries (default: last 90 days).
 * Returns null when windowDays is null (all history).
 */
export function computeHistoryCutoffDate(
  windowDays: number | null,
  referenceDate?: string
): string | null {
  if (windowDays === null || windowDays <= 0) return null;
  const baseStr = getTodayIsoDate(referenceDate);
  return addDaysIst(baseStr, -windowDays);
}

/**
 * Computes ISO-8601 timestamp cutoff for createdAt fields (stock_movements, audit_logs).
 */
export function computeHistoryCutoffIso(
  windowDays: number | null,
  referenceDate?: string
): string | null {
  const dateStr = computeHistoryCutoffDate(windowDays, referenceDate);
  return dateStr ? `${dateStr}T00:00:00.000Z` : null;
}

/**
 * Advances the history window step-by-step: 90d -> 180d -> 365d -> All history (null).
 */
export function getNextHistoryWindow(currentDays: number | null): number | null {
  if (currentDays === null) return null;
  const idx = HISTORY_WINDOW_STEPS.findIndex((s) => s === currentDays);
  if (idx === -1) return 180;
  return HISTORY_WINDOW_STEPS[Math.min(idx + 1, HISTORY_WINDOW_STEPS.length - 1)] ?? null;
}

export function formatHistoryWindowLabel(windowDays: number | null): string {
  if (windowDays === null) return 'All History';
  return `Last ${windowDays} Days`;
}

export function formatLoadOlderButtonLabel(windowDays: number | null): string | null {
  const next = getNextHistoryWindow(windowDays);
  if (windowDays === null) return null;
  if (next === null) return 'Load Older (All History)';
  return `Load Older (${next}d)`;
}

function getStorageKey(tenantId: string, date: string): string {
  return `${READS_STORAGE_PREFIX}${tenantId || 'default'}_${date}`;
}

function readStoredCount(key: string): number {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
      }
    }
  } catch {
    // Fallback to in-memory counter
  }
  return memoryReadStore.get(key) ?? 0;
}

function writeStoredCount(key: string, value: number): void {
  const safeVal = Math.max(0, Math.floor(value));
  memoryReadStore.set(key, safeVal);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(safeVal));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function recordFirestoreReads(
  tenantId: string,
  count: number,
  referenceDate?: string
): number {
  const delta = Math.max(0, Math.floor(count));
  const date = getTodayIsoDate(referenceDate);
  const key = getStorageKey(tenantId, date);
  const current = readStoredCount(key);
  if (delta === 0) return current;
  const next = current + delta;
  writeStoredCount(key, next);
  readListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  });
  return next;
}

export function getDailyFirestoreReads(
  tenantId: string,
  referenceDate?: string
): DailyReadsSnapshot {
  const date = getTodayIsoDate(referenceDate);
  const key = getStorageKey(tenantId, date);
  const reads = readStoredCount(key);
  const percentUsed = Math.min(100, Number(((reads / SPARK_DAILY_READ_LIMIT) * 100).toFixed(1)));
  const status: DailyReadsSnapshot['status'] =
    percentUsed >= 80 ? 'HIGH' : percentUsed >= 50 ? 'MODERATE' : 'SAFE';
  return {
    date,
    reads,
    limit: SPARK_DAILY_READ_LIMIT,
    percentUsed,
    status
  };
}

export function subscribeDailyReads(listener: () => void): () => void {
  readListeners.add(listener);
  return () => {
    readListeners.delete(listener);
  };
}

export function resetDailyReadsStore(): void {
  memoryReadStore.clear();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(READS_STORAGE_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    }
  } catch {
    // Ignore
  }
}


// ===== PHASE 59: FIRESTORE WRITES TRACKER + COMBINED SPARK QUOTA MONITOR (80% WARNING & PLAIN NEAR-LIMIT MESSAGE) =====

export const SPARK_DAILY_WRITE_LIMIT = 20000;
export const SPARK_WARNING_THRESHOLD_PCT = 80;
export const SPARK_NEAR_LIMIT_THRESHOLD_PCT = 90;

const WRITES_STORAGE_PREFIX = 'distflow_spark_writes_v1_';
const writeListeners = new Set<() => void>();
const memoryWriteStore = new Map<string, number>();

export interface DailyWritesSnapshot {
  date: string;
  writes: number;
  limit: number;
  percentUsed: number;
  status: 'SAFE' | 'MODERATE' | 'HIGH';
}

export const SPARK_DAILY_DELETE_LIMIT = 20_000;
export const SPARK_STORAGE_LIMIT_MIB = 1024;

export interface DailyDeletesSnapshot {
  date: string;
  deletes: number;
  limit: number;
  percentUsed: number;
  status: 'SAFE' | 'MODERATE' | 'HIGH';
}

export interface StorageUsageSnapshot {
  estimatedMiB: number;
  limitMiB: number;
  percentUsed: number;
  status: 'SAFE' | 'MODERATE' | 'HIGH';
}

export interface SparkQuotaMonitorReport {
  date: string;
  reads: DailyReadsSnapshot;
  writes: DailyWritesSnapshot;
  deletes: DailyDeletesSnapshot;
  storage: StorageUsageSnapshot;
  highestPercentUsed: number;
  warningAt80Percent: boolean;
  nearFreeLimit: boolean;
  severity: 'SAFE' | 'WARN_80' | 'NEAR_LIMIT';
  plainMessageEn: string;
  plainMessageHinglish: string;
}

function getWriteStorageKey(tenantId: string, date: string): string {
  return `${WRITES_STORAGE_PREFIX}${tenantId || 'default'}_${date}`;
}

function readStoredWriteCount(key: string): number {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
      }
    }
  } catch {
    // fallback
  }
  return memoryWriteStore.get(key) ?? 0;
}

function writeStoredWriteCount(key: string, value: number): void {
  const safeVal = Math.max(0, Math.floor(value));
  memoryWriteStore.set(key, safeVal);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(safeVal));
    }
  } catch {
    // ignore
  }
}

export function recordFirestoreWrites(tenantId: string, count: number, referenceDate?: string): number {
  const delta = Math.max(0, Math.floor(count));
  const date = getTodayIsoDate(referenceDate);
  const key = getWriteStorageKey(tenantId, date);
  const current = readStoredWriteCount(key);
  if (delta === 0) return current;
  const next = current + delta;
  writeStoredWriteCount(key, next);
  writeListeners.forEach((fn) => {
    try { fn(); } catch { /* ignore */ }
  });
  return next;
}

export function getDailyFirestoreWrites(tenantId: string, referenceDate?: string): DailyWritesSnapshot {
  const date = getTodayIsoDate(referenceDate);
  const key = getWriteStorageKey(tenantId, date);
  const writes = readStoredWriteCount(key);
  const percentUsed = Math.min(100, Number(((writes / SPARK_DAILY_WRITE_LIMIT) * 100).toFixed(1)));
  const status: DailyWritesSnapshot['status'] =
    percentUsed >= SPARK_WARNING_THRESHOLD_PCT ? 'HIGH' : percentUsed >= 50 ? 'MODERATE' : 'SAFE';
  return { date, writes, limit: SPARK_DAILY_WRITE_LIMIT, percentUsed, status };
}

export function subscribeDailyWrites(listener: () => void): () => void {
  writeListeners.add(listener);
  return () => { writeListeners.delete(listener); };
}

export function resetDailyWritesStore(): void {
  memoryWriteStore.clear();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(WRITES_STORAGE_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    }
  } catch {
    // ignore
  }
}


const memoryDeleteStore = new Map<string, number>();
const memoryStorageStore = new Map<string, number>();

export function recordFirestoreDeletes(tenantId: string, count: number, referenceDate?: string): number {
  const delta = Math.max(0, Math.floor(count));
  const date = getTodayIsoDate(referenceDate);
  const key = `${tenantId || 'default'}::${date}`;
  const prev = memoryDeleteStore.get(key) ?? 0;
  const next = prev + delta;
  memoryDeleteStore.set(key, next);
  return next;
}

export function getDailyFirestoreDeletes(tenantId: string, referenceDate?: string): DailyDeletesSnapshot {
  const date = getTodayIsoDate(referenceDate);
  const key = `${tenantId || 'default'}::${date}`;
  const deletes = memoryDeleteStore.get(key) ?? 0;
  const percentUsed = Math.min(100, Number(((deletes / SPARK_DAILY_DELETE_LIMIT) * 100).toFixed(1)));
  const status: DailyDeletesSnapshot['status'] =
    percentUsed >= SPARK_WARNING_THRESHOLD_PCT ? 'HIGH' : percentUsed >= 50 ? 'MODERATE' : 'SAFE';
  return { date, deletes, limit: SPARK_DAILY_DELETE_LIMIT, percentUsed, status };
}

export function recordEstimatedFirestoreStorageMiB(tenantId: string, estimatedMiB: number): number {
  const clean = Math.max(0, Math.round(estimatedMiB * 10) / 10);
  memoryStorageStore.set(tenantId || 'default', clean);
  return clean;
}

export function getEstimatedFirestoreStorage(tenantId: string): StorageUsageSnapshot {
  const estimatedMiB = memoryStorageStore.get(tenantId || 'default') ?? 0;
  const percentUsed = Math.min(100, Number(((estimatedMiB / SPARK_STORAGE_LIMIT_MIB) * 100).toFixed(1)));
  const status: StorageUsageSnapshot['status'] =
    percentUsed >= SPARK_WARNING_THRESHOLD_PCT ? 'HIGH' : percentUsed >= 50 ? 'MODERATE' : 'SAFE';
  return { estimatedMiB, limitMiB: SPARK_STORAGE_LIMIT_MIB, percentUsed, status };
}

export function resetDailyDeletesAndStorageStore(): void {
  memoryDeleteStore.clear();
  memoryStorageStore.clear();
}

export function getSparkQuotaMonitorReport(tenantId: string, referenceDate?: string): SparkQuotaMonitorReport {
  const reads = getDailyFirestoreReads(tenantId, referenceDate);
  const writes = getDailyFirestoreWrites(tenantId, referenceDate);
  const deletes = getDailyFirestoreDeletes(tenantId, referenceDate);
  const storage = getEstimatedFirestoreStorage(tenantId);
  const highestPercentUsed = Math.max(reads.percentUsed, writes.percentUsed, deletes.percentUsed, storage.percentUsed);
  const warningAt80Percent = highestPercentUsed >= SPARK_WARNING_THRESHOLD_PCT;
  const nearFreeLimit = highestPercentUsed >= SPARK_NEAR_LIMIT_THRESHOLD_PCT;
  const severity: SparkQuotaMonitorReport['severity'] = nearFreeLimit
    ? 'NEAR_LIMIT'
    : warningAt80Percent
      ? 'WARN_80'
      : 'SAFE';

  let plainMessageEn = `Free daily cloud quota is healthy (${reads.reads.toLocaleString('en-IN')}/${reads.limit.toLocaleString('en-IN')} reads, ${writes.writes.toLocaleString('en-IN')}/${writes.limit.toLocaleString('en-IN')} writes).`;
  let plainMessageHinglish = `आज का मुफ़्त क्लाउड कोटा सुरक्षित है (${reads.reads}/${reads.limit} रीड्स, ${writes.writes}/${writes.limit} राइट्स)।`;

  if (nearFreeLimit) {
    plainMessageEn = `Today's free cloud limit is nearly full (${highestPercentUsed}% used). Do not worry — keep billing normally! Bills stay saved on this tablet and will sync automatically when the daily limit resets.`;
    plainMessageHinglish = `आज की मुफ़्त क्लाउड लिमिट लगभग पूरी हो गई है (${highestPercentUsed}% उपयोग)। घबराएँ नहीं — बिलिंग जारी रखें! सभी बिल इस डिवाइस पर सुरक्षित रहेंगे और कोटा रीसेट होते ही अपने-आप सिंक हो जाएँगे।`;
  } else if (warningAt80Percent) {
    plainMessageEn = `Heads up: You have used ${highestPercentUsed}% of today's free Firestore quota (80% warning). Avoid loading "All History" repeatedly; counter billing remains unaffected.`;
    plainMessageHinglish = `सावधान: आज के मुफ़्त Firestore कोटा का ${highestPercentUsed}% उपयोग हो चुका है (80% चेतावनी)। बार-बार पूरा इतिहास न खोलें; काउंटर बिलिंग बिना रुके चलती रहेगी।`;
  }

  return {
    date: reads.date,
    reads,
    writes,
    deletes,
    storage,
    highestPercentUsed,
    warningAt80Percent,
    nearFreeLimit,
    severity,
    plainMessageEn,
    plainMessageHinglish
  };
}
