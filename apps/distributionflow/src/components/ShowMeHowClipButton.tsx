import React, { useState } from 'react';
import { ExternalLink, PlayCircle, Volume2, X } from 'lucide-react';
import type { AppLanguage } from '../types/domain';
import type { AppTabId } from '../lib/helpIndex';
import { buildDemoClipUrl, getVideoClipForScreen } from '../lib/screenVideoClipMap';
import { speakVoiceHint } from '../lib/accessibilitySettingsEngine';

interface Props {
  tab: AppTabId;
  retailSubView?: string;
  lang: AppLanguage;
  compact?: boolean;
}

export const ShowMeHowClipButton: React.FC<Props> = ({
  tab,
  retailSubView,
  lang,
  compact = false
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [open, setOpen] = useState(false);
  const clip = getVideoClipForScreen(tab, retailSubView);
  const demoUrl = buildDemoClipUrl(clip, lang);
  const steps = isHi ? clip.stepsHinglish : clip.stepsEn;

  return (
    <>
      <button
        type="button"
        data-testid="show-me-how-video-btn"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 font-extrabold text-emerald-900 hover:bg-emerald-100 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <PlayCircle className="h-4 w-4 text-emerald-700 shrink-0" />
        <span>{isHi ? 'कैसे करें (Video)' : 'Show me how'}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="show-me-how-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-emerald-300 bg-white p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                  Demo Studio • {clip.durationSec}s • {isHi ? 'हिंग्लिश' : 'English'}
                </span>
                <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                  {isHi ? clip.titleHinglish : clip.titleEn}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close video guide"
                data-testid="show-me-how-close-btn"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="space-y-2">
              {steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[11px] font-extrabold text-white">
                    {i + 1}
                  </span>
                  <span className="font-semibold text-slate-900 pt-0.5">{step}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap gap-2">
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="show-me-how-watch-link"
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800"
              >
                <ExternalLink className="h-4 w-4" />
                <span>{isHi ? '30-सेकंड Video चलाएँ' : 'Watch 30s Clip'}</span>
              </a>
              <button
                type="button"
                data-testid="show-me-how-speak-btn"
                onClick={() => speakVoiceHint(steps.join('. '), lang, true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-extrabold text-slate-900 hover:bg-slate-100"
              >
                <Volume2 className="h-4 w-4 text-indigo-700" />
                <span>{isHi ? 'सुनें' : 'Listen'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
