import React from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { t } from '../lib/i18n';

interface Props {
  visible: boolean;
  lang: AppLanguage;
  recordingMode?: boolean;
  onResetDemo?: () => void;
}

export const DemoSampleRibbon: React.FC<Props> = ({
  visible,
  lang,
  recordingMode = false,
  onResetDemo
}) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      data-testid="demo-sample-ribbon"
      className="flex w-full flex-wrap items-center justify-between gap-2 bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-sm sm:px-5 print:hidden"
    >
      <span className="flex items-center gap-1.5">
        <Sparkles className="h-4 w-4 shrink-0" />
        <span>{t(lang, 'demoSampleRibbon')}</span>
        <span className="hidden font-medium text-slate-900/90 sm:inline">
          — {t(lang, 'demoSampleSub')}
        </span>
      </span>
      {!recordingMode && onResetDemo && (
        <button
          type="button"
          data-testid="demo-ribbon-reset-btn"
          data-compact-touch="true"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-950/15 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-slate-950/25"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t(lang, 'resetPracticeDataBtn')}
        </button>
      )}
    </div>
  );
};
