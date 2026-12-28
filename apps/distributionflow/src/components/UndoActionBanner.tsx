import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { AppLanguage } from '../types/domain';
import {
  dismissLatestUndoAction,
  executeLastUndo,
  getLatestUndoableAction,
  subscribeUndoActionStack,
  type UndoableActionItem
} from '../lib/universalActionUndoEngine';

interface Props {
  lang: AppLanguage;
}

export const UndoActionBanner: React.FC<Props> = ({ lang }) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [latest, setLatest] = useState<UndoableActionItem | null>(() => getLatestUndoableAction());

  useEffect(() => {
    return subscribeUndoActionStack(() => {
      setLatest(getLatestUndoableAction());
    });
  }, []);

  if (!latest) return null;

  return (
    <div
      role="status"
      data-testid="universal-undo-banner"
      className="fixed bottom-20 left-1/2 z-40 flex w-[92vw] max-w-md -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border-2 border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-2xl md:bottom-5 print:hidden"
    >
      <span className="truncate">{isHi ? latest.labelHinglish : latest.labelEn}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          data-testid="universal-undo-btn"
          onClick={() => void executeLastUndo()}
          className="flex min-h-[44px] items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 font-extrabold text-slate-950 hover:bg-amber-300"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{isHi ? 'Undo (वापस लें)' : 'Undo'}</span>
        </button>
        <button
          type="button"
          aria-label="Dismiss undo"
          onClick={dismissLatestUndoAction}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
