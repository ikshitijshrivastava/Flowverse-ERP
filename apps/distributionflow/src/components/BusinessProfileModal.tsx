import React from 'react';
import { Building2, CheckCircle2, Eye, Store, Truck, X } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import {
  BUSINESS_PROFILES,
  BusinessProfileConfig,
  BusinessProfileId
} from '../lib/businessProfilePreset';

interface Props {
  isOpen: boolean;
  lang: AppLanguage;
  currentConfig: BusinessProfileConfig;
  onSelectProfile: (profile: BusinessProfileId) => void;
  onShowEverything: () => void;
  onClose: () => void;
}

const PROFILE_ICONS: Record<BusinessProfileId, React.ComponentType<{ className?: string }>> = {
  SMALL_SHOP: Store,
  DISTRIBUTOR_FIELD: Truck,
  MULTI_BRANCH: Building2
};

export const BusinessProfileModal: React.FC<Props> = ({
  isOpen,
  lang,
  currentConfig,
  onSelectProfile,
  onShowEverything,
  onClose
}) => {
  if (!isOpen) return null;
  const isHi = lang === 'hinglish' || lang === 'hi';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'अपना बिज़नेस प्रकार चुनें' : 'Choose your business size'}
      data-testid="business-profile-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 safe-area-top safe-area-bottom print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700">
              {isHi ? '1-टैप आसान सेटअप' : '1-Tap Simple Setup'}
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900">
              {isHi ? 'आपका बिज़नेस कैसा है?' : 'How big is your distribution setup?'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {isHi
                ? 'हम सिर्फ़ काम की screens चालू रखेंगे ताकि मेन्यू साफ़ रहे। आप कभी भी "सब कुछ दिखाएँ" दबा सकते हैं।'
                : 'We switch on only the screens you need so the app stays simple. You can tap "Show everything" anytime.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="business-profile-close-btn"
            aria-label="Close setup chooser"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {BUSINESS_PROFILES.map((meta) => {
            const Icon = PROFILE_ICONS[meta.id];
            const isSelected = currentConfig.profile === meta.id && !currentConfig.showEverything;
            return (
              <button
                key={meta.id}
                type="button"
                data-testid={`business-profile-option-${meta.id}`}
                onClick={() => onSelectProfile(meta.id)}
                className={`flex min-h-[76px] w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    isSelected ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-slate-900">
                      {isHi ? meta.titleHinglish : meta.titleEn}
                    </p>
                    {isSelected && <CheckCircle2 className="h-5 w-5 shrink-0 text-indigo-600" />}
                  </div>
                  <p className="text-xs leading-snug text-slate-600">
                    {isHi ? meta.taglineHinglish : meta.taglineEn}
                  </p>
                  <p className="text-[11px] font-bold text-indigo-700">
                    {isHi ? meta.teamHintHinglish : meta.teamHintEn} • {meta.enabledTabs.length}{' '}
                    {isHi ? 'स्क्रीन' : 'screens'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="business-profile-show-everything-btn"
          onClick={onShowEverything}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-800 bg-slate-900 px-4 py-3 text-xs font-extrabold text-white hover:bg-slate-800"
        >
          <Eye className="h-4 w-4" />
          <span>{isHi ? 'सब कुछ दिखाएँ (Show everything)' : 'Show everything (All screens)'}</span>
        </button>
      </div>
    </div>
  );
};
