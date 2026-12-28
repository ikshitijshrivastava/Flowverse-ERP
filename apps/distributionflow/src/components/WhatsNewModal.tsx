import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Sparkles, X } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { APP_VERSION_INFO, RELEASE_NOTES_HISTORY, WhatsNewReleaseNotes } from '../lib/appVersion';

interface Props {
  isOpen: boolean;
  lang: AppLanguage;
  release: WhatsNewReleaseNotes;
  onDismiss: () => void;
}

export const WhatsNewModal: React.FC<Props> = ({ isOpen, lang, release, onDismiss }) => {
  const [showEarlier, setShowEarlier] = useState(false);

  if (!isOpen || !release.enabled) return null;
  const isHi = lang === 'hinglish' || lang === 'hi';
  const title = isHi ? release.titleHinglish : release.titleEn;
  const highlights = isHi ? release.highlightsHinglish : release.highlightsEn;

  const currentMajor = Number.parseInt(APP_VERSION_INFO.version.replace(/^v/i, '').split('.')[0] || '0', 10) || 0;
  const earlierReleases = RELEASE_NOTES_HISTORY.filter((r) => r.major !== currentMajor);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="whats-new-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 safe-area-top safe-area-bottom print:hidden"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700">
                {APP_VERSION_INFO.shortTag} • {APP_VERSION_INFO.buildDate}
              </span>
              <h2 data-testid="whats-new-title" className="mt-1 text-base font-extrabold text-slate-900">
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            data-testid="whats-new-close-btn"
            aria-label="Close What's New"
            onClick={onDismiss}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ul data-testid="whats-new-highlights-list" className="space-y-2.5 text-xs leading-relaxed text-slate-700">
          {highlights.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-medium">{item}</span>
            </li>
          ))}
        </ul>

        {earlierReleases.length > 0 && (
          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              data-testid="whats-new-earlier-toggle"
              onClick={() => setShowEarlier((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <span>
                {isHi
                  ? `पिछले अपडेट भी देखें (${earlierReleases.map((r) => r.tag).join(', ')})`
                  : `See earlier updates (${earlierReleases.map((r) => r.tag).join(', ')})`}
              </span>
              {showEarlier ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {showEarlier && (
              <div data-testid="whats-new-earlier-list" className="mt-2 space-y-2.5">
                {earlierReleases.map((rel) => (
                  <div key={rel.major} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5 text-xs">
                    <p className="font-extrabold text-indigo-900">
                      {isHi ? rel.titleHinglish : rel.titleEn}
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-600">
                      {(isHi ? rel.highlightsHinglish : rel.highlightsEn).map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          data-testid="whats-new-got-it-btn"
          onClick={onDismiss}
          className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
        >
          {isHi ? 'समझ गया — शुरू करें' : 'Got it — Continue'}
        </button>
      </div>
    </div>
  );
};
