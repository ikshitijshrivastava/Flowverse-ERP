import React from 'react';
import { AlertTriangle, RefreshCw, Save } from 'lucide-react';
import type { AppLanguage, OptimisticVersionConflict } from '../../types/domain';
import { rText } from '../../lib/retailFlowConfig';

interface Props {
  conflict: OptimisticVersionConflict<unknown>;
  lang: AppLanguage;
  onReloadLatest: () => void;
  onOverwriteWithMine?: () => void;
}

export const OptimisticConflictBanner: React.FC<Props> = ({
  conflict,
  lang,
  onReloadLatest,
  onOverwriteWithMine
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  return (
    <div
      role="alert"
      data-testid="optimistic-version-conflict-banner"
      className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs shadow-sm space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-extrabold text-amber-950">
            {rText(lang, 'Changed by another device', 'दूसरे डिवाइस पर बदल दिया गया')}
          </p>
          <p className="text-amber-900 font-semibold">
            {isHi ? conflict.messageHinglish : conflict.messageEn}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="conflict-reload-latest-btn"
          onClick={onReloadLatest}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-800"
        >
          <RefreshCw className="h-4 w-4" />
          <span>{rText(lang, 'Reload Latest Record', 'ताज़ा डेटा लोड करें')}</span>
        </button>
        {onOverwriteWithMine && (
          <button
            type="button"
            data-testid="conflict-overwrite-btn"
            onClick={onOverwriteWithMine}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
          >
            <Save className="h-4 w-4" />
            <span>{rText(lang, `Save My Changes (v${conflict.serverVersion + 1})`, `मेरा बदलाव सेव करें (v${conflict.serverVersion + 1})`)}</span>
          </button>
        )}
      </div>
    </div>
  );
};
