import type {
  RetailAuditActionType,
  RetailAuditEntry,
  RetailAuditQueueItem,
  UserRole
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import {
  appendRetailAuditEntry,
  createRetailAuditEntry,
  loadRetailAuditEntries
} from './retailHardeningEngine';
import {
  computeBackoffDelayMs,
  sanitizeFirestoreDocId,
  SYNC_BATCH_SIZE,
  type AtomicWriteOp
} from './retailAtomicSyncEngine';
import {
  getAllRetailAuditQueueItems,
  putRetailAuditQueueItem
} from './retailIndexedDbStore';

const AUDIT_SEQ_PREFIX = 'distflow_retail_audit_seq_v62_';

function nextLocalAuditSeq(tenantId: string, tillId: string): number {
  const key = `${AUDIT_SEQ_PREFIX}${tenantId}_${tillId}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const cur = Number.parseInt(window.localStorage.getItem(key) || '0', 10) || 0;
      const next = cur + 1;
      window.localStorage.setItem(key, String(next));
      return next;
    }
  } catch {
    // fallback
  }
  return Date.now();
}

/**
 * Deterministic Firestore document ID for a retail audit entry:
 * Re-syncing the same queued audit entry NEVER creates duplicates!
 */
export function buildDeterministicRetailAuditId(input: {
  tillId: string;
  action: RetailAuditActionType;
  entityId: string;
  eventSeq: number;
}): string {
  const raw = `raud_${sanitizeFirestoreDocId(input.tillId || 'till-01')}_${sanitizeFirestoreDocId(input.action)}_${sanitizeFirestoreDocId(input.entityId)}_${String(input.eventSeq).padStart(6, '0')}`;
  return sanitizeFirestoreDocId(raw);
}

/**
 * Records a retail audit entry LOCALLY (for offline access) AND enqueues it
 * into the IndexedDB offline sync queue with a deterministic Firestore ID!
 */
export function recordAndQueueRetailAudit(input: {
  tenantId: string;
  outletId: string;
  tillId?: string;
  action: RetailAuditActionType;
  entityType: string;
  entityId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  reason: string;
  amountINR?: number;
  metadata?: Record<string, string | number | boolean>;
  eventSeqOverride?: number;
}): { ok: true; entry: RetailAuditEntry; queueItem: RetailAuditQueueItem } | { ok: false; error: string } {
  const base = createRetailAuditEntry(input);
  if (!base.ok) return base;

  const tillId = input.tillId || 'till-01';
  const seq = input.eventSeqOverride ?? nextLocalAuditSeq(input.tenantId, tillId);
  const deterministicId = buildDeterministicRetailAuditId({
    tillId,
    action: input.action,
    entityId: input.entityId,
    eventSeq: seq
  });

  const entry: RetailAuditEntry = {
    ...base.entry,
    id: deterministicId,
    tillId,
    idempotencyKey: deterministicId,
    syncStatus: 'LOCAL_ONLY'
  };

  // 1. Keep local copy immediately for offline visibility
  appendRetailAuditEntry(input.tenantId, entry);

  // 2. Build deterministic queue item & persist in IndexedDB offline queue
  const queueItem: RetailAuditQueueItem = {
    idempotencyKey: deterministicId,
    docId: deterministicId,
    tillId,
    outletId: entry.outletId,
    entry,
    status: 'LOCAL_ONLY',
    attempts: 0,
    nextRetryAtMs: 0,
    createdAt: entry.createdAt
  };
  void putRetailAuditQueueItem(input.tenantId, queueItem);

  return { ok: true, entry, queueItem };
}

export function auditQueueItemToAtomicOp(item: RetailAuditQueueItem): AtomicWriteOp {
  return {
    collection: 'retail_audit_logs',
    docId: item.docId,
    data: {
      ...item.entry,
      id: item.docId,
      idempotencyKey: item.idempotencyKey,
      syncStatus: 'SYNCED'
    } as unknown as Record<string, unknown>
  };
}

/**
 * Syncs queued retail audit entries to Firestore `/tenants/{tenantId}/retail_audit_logs/{docId}`
 * through the exact same atomic batch writer & backoff lifecycle as RetailFlow bills!
 */
export async function runRetailAuditQueueSyncCycle(input: {
  items: RetailAuditQueueItem[];
  isOnline: boolean;
  commitAtomicBatch: (
    ops: AtomicWriteOp[],
    item: RetailAuditQueueItem
  ) => Promise<{ ok: boolean; alreadyExists?: boolean; error?: string }>;
  batchSize?: number;
  forceRetryNow?: boolean;
  nowMs?: number;
  onItemStateChange?: (updated: RetailAuditQueueItem) => Promise<void> | void;
}): Promise<{
  updatedItems: RetailAuditQueueItem[];
  syncedCount: number;
  failedCount: number;
  remainingPendingCount: number;
}> {
  const nowMs = input.nowMs ?? Date.now();
  const ordered = [...input.items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (!input.isOnline) {
    return {
      updatedItems: ordered,
      syncedCount: 0,
      failedCount: 0,
      remainingPendingCount: ordered.filter((i) => i.status !== 'SYNCED').length
    };
  }

  const limit = Math.max(1, Math.min(SYNC_BATCH_SIZE, input.batchSize ?? SYNC_BATCH_SIZE));
  const due = ordered
    .filter((i) => i.status !== 'SYNCED' && i.status !== 'SYNCING' && (input.forceRetryNow || i.nextRetryAtMs <= nowMs))
    .slice(0, limit);

  const byKey = new Map(ordered.map((i) => [i.idempotencyKey, i]));
  let syncedCount = 0;
  let failedCount = 0;

  for (const item of due) {
    const op = auditQueueItemToAtomicOp(item);
    let res: { ok: boolean; alreadyExists?: boolean; error?: string };
    try {
      res = await input.commitAtomicBatch([op], item);
    } catch (err) {
      res = { ok: false, error: err instanceof Error ? err.message : 'Audit sync failed' };
    }

    if (res.ok || res.alreadyExists) {
      const syncedAt = getIstDateTimeIso();
      const done: RetailAuditQueueItem = {
        ...item,
        status: 'SYNCED',
        syncedAt,
        lastError: undefined,
        entry: { ...item.entry, syncStatus: 'SYNCED', syncedAt }
      };
      byKey.set(item.idempotencyKey, done);
      await input.onItemStateChange?.(done);
      syncedCount += 1;
    } else {
      const nextAttempts = item.attempts + 1;
      const failed: RetailAuditQueueItem = {
        ...item,
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAtMs: nowMs + computeBackoffDelayMs(nextAttempts),
        lastError: res.error || 'Sync failed',
        entry: { ...item.entry, syncStatus: 'FAILED' }
      };
      byKey.set(item.idempotencyKey, failed);
      await input.onItemStateChange?.(failed);
      failedCount += 1;
    }
  }

  const updatedItems = Array.from(byKey.values());
  return {
    updatedItems,
    syncedCount,
    failedCount,
    remainingPendingCount: updatedItems.filter((i) => i.status !== 'SYNCED').length
  };
}

/** Merges cloud Firestore retail_audit_logs (across all tills for Owner) with local offline copies without duplicates! */
export function mergeLocalAndCloudRetailAudits(
  tenantId: string,
  cloudEntries: RetailAuditEntry[]
): RetailAuditEntry[] {
  const byId = new Map<string, RetailAuditEntry>();
  for (const c of cloudEntries) {
    byId.set(c.id, { ...c, syncStatus: 'SYNCED' });
  }
  for (const local of loadRetailAuditEntries(tenantId)) {
    if (!byId.has(local.id)) {
      byId.set(local.id, local);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function flushRetailAuditQueueToFirestore(input: {
  tenantId: string;
  isOnline: boolean;
  commitAtomicBatch: (ops: AtomicWriteOp[]) => Promise<{ ok: boolean; alreadyExists?: boolean; error?: string }>;
}): Promise<{ syncedCount: number; remainingPendingCount: number }> {
  const items = await getAllRetailAuditQueueItems(input.tenantId);
  const res = await runRetailAuditQueueSyncCycle({
    items,
    isOnline: input.isOnline,
    forceRetryNow: true,
    commitAtomicBatch: (ops) => input.commitAtomicBatch(ops),
    onItemStateChange: (updated) => putRetailAuditQueueItem(input.tenantId, updated)
  });
  return { syncedCount: res.syncedCount, remainingPendingCount: res.remainingPendingCount };
}
