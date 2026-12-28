import React from 'react';
import { CheckCircle2, Globe } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { PRIMARY_LANGUAGE_CHOICES, t } from '../lib/i18n';

interface Props {
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  onNotify?: (msg: string) => void;
}

export const LanguageSettingsCard: React.FC<Props> = ({
  lang,
  onChangeLang,
  onNotify
}) => {
  return (
    <div
      data-testid="language-settings-card"
      className="rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs sm:p-6"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <Globe className="h-5 w-5 text-indigo-600" />
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t(lang, 'languageSettingTitle')}</h2>
          <p className="text-[11px] text-slate-500">{t(lang, 'languageSettingDesc')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {PRIMARY_LANGUAGE_CHOICES.map((opt) => {
          const active = lang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              data-testid={`settings-lang-choice-${opt.code}`}
              onClick={() => {
                onChangeLang(opt.code);
                onNotify?.(`Language switched to ${opt.nativeLabel}.`);
              }}
              className={`flex min-h-[64px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition ${
                active
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-300 hover:bg-indigo-50/60'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-extrabold">{opt.nativeLabel}</span>
                {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />}
              </div>
              <span className={`mt-1 text-[11px] ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                {opt.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
