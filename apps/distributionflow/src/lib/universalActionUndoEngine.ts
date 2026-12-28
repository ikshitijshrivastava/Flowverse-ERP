import { getIstDateTimeIso } from './istDate';

export type ActionConfirmKind =
  | 'ADD_CART_ITEM'
  | 'REMOVE_CART_ITEM'
  | 'HOLD_BILL'
  | 'CHANGE_TAB'
  | 'TOGGLE_EASY_MODE'
  | 'APPLY_SMART_REPEAT'
  | 'VOID_BILL'
  | 'LOCK_DAY_CLOSE'
  | 'DELETE_CUSTOMER_PII'
  | 'RESTORE_BACKUP'
  | 'CLEAR_CACHE'
  | 'LOGOUT_WITH_UNSYNCED'
  | 'DEACTIVATE_TILL';

const RISKY_ACTIONS_REQUIRING_CONFIRM: ReadonlySet<ActionConfirmKind> = new Set<ActionConfirmKind>([
  'VOID_BILL',
  'LOCK_DAY_CLOSE',
  'DELETE_CUSTOMER_PII',
  'RESTORE_BACKUP',
  'CLEAR_CACHE',
  'LOGOUT_WITH_UNSYNCED',
  'DEACTIVATE_TILL'
]);

/** Only truly risky/irreversible actions show a confirmation modal; routine reversible actions use 1-tap Undo! */
export function isRiskyActionRequiringConfirm(action: ActionConfirmKind): boolean {
  return RISKY_ACTIONS_REQUIRING_CONFIRM.has(action);
}

export interface UndoableActionItem {
  id: string;
  labelEn: string;
  labelHinglish: string;
  createdAtIst: string;
  undo: () => void | Promise<void>;
}

const MAX_UNDO_HISTORY = 15;
let undoStack: UndoableActionItem[] = [];
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => {
    try { fn(); } catch { /* ignore */ }
  });
}

export function pushUndoableAction(input: {
  labelEn: string;
  labelHinglish: string;
  undo: () => void | Promise<void>;
}): UndoableActionItem {
  const item: UndoableActionItem = {
    id: `uact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    labelEn: input.labelEn,
    labelHinglish: input.labelHinglish,
    createdAtIst: getIstDateTimeIso(),
    undo: input.undo
  };
  undoStack = [item, ...undoStack].slice(0, MAX_UNDO_HISTORY);
  notify();
  return item;
}

export function getLatestUndoableAction(): UndoableActionItem | null {
  return undoStack[0] ?? null;
}

export function getUndoStackDepth(): number {
  return undoStack.length;
}

export async function executeLastUndo(): Promise<{ ok: boolean; undone?: UndoableActionItem }> {
  const top = undoStack[0];
  if (!top) return { ok: false };
  undoStack = undoStack.slice(1);
  notify();
  await top.undo();
  return { ok: true, undone: top };
}

export function dismissLatestUndoAction(): void {
  if (undoStack.length === 0) return;
  undoStack = undoStack.slice(1);
  notify();
}

export function clearUndoActionStackForTests(): void {
  undoStack = [];
  notify();
}

export function subscribeUndoActionStack(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
