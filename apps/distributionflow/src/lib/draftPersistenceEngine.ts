import { getIstDateTimeIso } from './istDate';
export type DraftKind =
  | 'step_billing'
  | 'gst_billing'
  | 'quick_sale'
  | 'quick_purchase'
  | 'retail_cart'
  | 'retail_day_close';

export interface SavedDraftEnvelope<T> {
  kind: DraftKind;
  tenantId: string;
  savedAt: string;
  data: T;
}

const DRAFT_STORAGE_PREFIX = 'distflow_draft_v1_';
const memoryDraftStore = new Map<string, string>();

function makeDraftKey(tenantId: string, kind: DraftKind): string {
  return `${DRAFT_STORAGE_PREFIX}${tenantId || 'guest'}_${kind}`;
}

export function saveDraft<T>(tenantId: string, kind: DraftKind, data: T): SavedDraftEnvelope<T> {
  const envelope: SavedDraftEnvelope<T> = {
    kind,
    tenantId: tenantId || 'guest',
    savedAt: getIstDateTimeIso(),
    data
  };
  const key = makeDraftKey(tenantId, kind);
  const serialized = JSON.stringify(envelope);
  memoryDraftStore.set(key, serialized);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, serialized);
    }
  } catch {
    // ignore
  }
  return envelope;
}

export function loadDraft<T>(tenantId: string, kind: DraftKind): SavedDraftEnvelope<T> | null {
  const key = makeDraftKey(tenantId, kind);
  let raw: string | null = null;
  let usedLocalStorage = false;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      usedLocalStorage = true;
      raw = window.localStorage.getItem(key);
    }
  } catch {
    usedLocalStorage = false;
  }
  if (!usedLocalStorage) raw = memoryDraftStore.get(key) ?? null;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as SavedDraftEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(tenantId: string, kind: DraftKind): void {
  const key = makeDraftKey(tenantId, kind);
  memoryDraftStore.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function formatDraftSavedTime(savedAtIso: string, nowMs: number = Date.now()): string {
  const savedMs = new Date(savedAtIso).getTime();
  if (!Number.isFinite(savedMs)) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - savedMs) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return savedAtIso.slice(0, 10);
}

const ALL_DRAFT_KINDS: DraftKind[] = ['step_billing', 'gst_billing', 'quick_sale', 'quick_purchase', 'retail_cart', 'retail_day_close'];

export function listActiveDraftKinds(tenantId: string): DraftKind[] {
  return ALL_DRAFT_KINDS.filter((kind) => loadDraft(tenantId, kind) !== null);
}

export function hasAnyUnsavedDraft(tenantId: string): boolean {
  return listActiveDraftKinds(tenantId).length > 0;
}


const GENERIC_FORM_PREFIX = 'distflow_form_autosave_v60_';
const memoryGenericForms = new Map<string, string>();

export interface GenericFormAutoSaveEnvelope<T> {
  formId: string;
  tenantId: string;
  savedAt: string;
  data: T;
}

export function saveGenericFormDraft<T>(tenantId: string, formId: string, data: T): GenericFormAutoSaveEnvelope<T> {
  const envelope: GenericFormAutoSaveEnvelope<T> = {
    formId,
    tenantId: tenantId || 'guest',
    savedAt: getIstDateTimeIso(),
    data
  };
  const key = `${GENERIC_FORM_PREFIX}${tenantId || 'guest'}_${formId}`;
  const serialized = JSON.stringify(envelope);
  memoryGenericForms.set(key, serialized);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, serialized);
    }
  } catch { /* ignore */ }
  return envelope;
}

export function loadGenericFormDraft<T>(tenantId: string, formId: string): GenericFormAutoSaveEnvelope<T> | null {
  const key = `${GENERIC_FORM_PREFIX}${tenantId || 'guest'}_${formId}`;
  let raw: string | null = null;
  let usedLs = false;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      usedLs = true;
      raw = window.localStorage.getItem(key);
    }
  } catch {
    usedLs = false;
  }
  if (!usedLs) raw = memoryGenericForms.get(key) ?? null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GenericFormAutoSaveEnvelope<T>;
    return parsed && typeof parsed === 'object' && 'data' in parsed ? parsed : null;
  } catch {
    return null;
  }
}

export function clearGenericFormDraft(tenantId: string, formId: string): void {
  const key = `${GENERIC_FORM_PREFIX}${tenantId || 'guest'}_${formId}`;
  memoryGenericForms.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch { /* ignore */ }
}
