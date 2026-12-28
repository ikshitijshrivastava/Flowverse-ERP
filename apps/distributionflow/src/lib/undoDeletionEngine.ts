import { generateDocumentId } from './idGenerator';

export const UNDO_DELETION_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const UNDO_STORAGE_PREFIX = 'distflow_undo_del_v1_';
const memoryUndoMap = new Map<string, UndoDeletionEntry[]>();

export type UndoableEntityKind =
  | 'retailer'
  | 'product'
  | 'branch'
  | 'principal'
  | 'scheme';

export interface UndoDeletionEntry {
  undoId: string;
  tenantId: string;
  entityKind: UndoableEntityKind;
  entityId: string;
  label: string;
  payload: Record<string, unknown>;
  deletedAtMs: number;
  expiresAtMs: number;
  deletedBy: string;
}

function makeUndoKey(tenantId: string): string {
  return `${UNDO_STORAGE_PREFIX}${tenantId || 'guest'}`;
}

function readUndoList(tenantId: string): UndoDeletionEntry[] {
  const key = makeUndoKey(tenantId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as UndoDeletionEntry[];
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // fallback to memory store when localStorage is unavailable
  }
  return memoryUndoMap.get(key) ?? [];
}

function writeUndoList(tenantId: string, list: UndoDeletionEntry[]): void {
  const key = makeUndoKey(tenantId);
  memoryUndoMap.set(key, list);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (list.length === 0) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(list));
    }
  } catch {
    // ignore
  }
}

export function getActiveUndoDeletions(
  tenantId: string,
  nowMs: number = Date.now()
): UndoDeletionEntry[] {
  const list = readUndoList(tenantId);
  const active = list.filter((entry) => entry.expiresAtMs > nowMs);
  if (active.length !== list.length) {
    writeUndoList(tenantId, active);
  }
  return active;
}

export function recordUndoableDeletion(input: {
  tenantId: string;
  entityKind: UndoableEntityKind;
  entityId: string;
  label: string;
  payload: Record<string, unknown>;
  deletedBy: string;
  nowMs?: number;
}): UndoDeletionEntry {
  const nowMs = input.nowMs ?? Date.now();
  const entry: UndoDeletionEntry = {
    undoId: generateDocumentId('undo'),
    tenantId: input.tenantId,
    entityKind: input.entityKind,
    entityId: input.entityId,
    label: input.label,
    payload: input.payload,
    deletedAtMs: nowMs,
    expiresAtMs: nowMs + UNDO_DELETION_WINDOW_MS,
    deletedBy: input.deletedBy
  };
  const existing = getActiveUndoDeletions(input.tenantId, nowMs).filter(
    (e) => !(e.entityKind === input.entityKind && e.entityId === input.entityId)
  );
  const next = [entry, ...existing].slice(0, 25);
  writeUndoList(input.tenantId, next);
  return entry;
}

export function consumeUndoDeletion(
  tenantId: string,
  undoId: string,
  nowMs: number = Date.now()
): UndoDeletionEntry | null {
  const active = getActiveUndoDeletions(tenantId, nowMs);
  const target = active.find((e) => e.undoId === undoId) ?? null;
  if (!target) return null;
  const remaining = active.filter((e) => e.undoId !== undoId);
  writeUndoList(tenantId, remaining);
  return target;
}

export function formatUndoRemainingMinutes(expiresAtMs: number, nowMs: number = Date.now()): string {
  const remMs = Math.max(0, expiresAtMs - nowMs);
  const mins = Math.ceil(remMs / 60000);
  if (mins <= 1) return '< 1 min left';
  return `${mins} min left`;
}

export function clearUndoDeletionStore(tenantId: string): void {
  writeUndoList(tenantId, []);
}
