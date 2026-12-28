import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { formatUndoRemainingMinutes, UndoDeletionEntry } from '../lib/undoDeletionEngine';
import { t } from '../lib/i18n';

interface Props {
  latestEntry: UndoDeletionEntry | null;
  totalActiveCount: number;
  lang?: AppLanguage;
  onUndo: (undoId: string) => void;
  onDismissToast: () => void;
}

export const UndoDeletionToast: React.FC<Props> = ({
  latestEntry,
  totalActiveCount,
  lang = 'en',
  onUndo,
  onDismissToast
}) => {
  if (!latestEntry) return null;

  return (
    <div
      role="status"
      data-testid="undo-deletion-toast"
      data-recording-hide="true"
      className="fixed left-3 right-3 z-40 mx-auto flex max-w-lg flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs text-white shadow-2xl fab-safe-bottom md:left-auto md:right-6 print:hidden"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">
          Deleted {latestEntry.entityKind}: <span className="text-amber-300">{latestEntry.label}</span>
        </p>
        <p className="text-[11px] text-slate-300">
          {formatUndoRemainingMinutes(latestEntry.expiresAtMs)} to undo
          {totalActiveCount > 1 ? ` • ${totalActiveCount} recent deletions in 10-min buffer` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          data-testid="undo-deletion-btn"
          onClick={() => onUndo(latestEntry.undoId)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t(lang, 'undoDeleteBtn')}
        </button>
        <button
          type="button"
          data-compact-touch="true"
          onClick={onDismissToast}
          aria-label="Dismiss Undo Toast"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
