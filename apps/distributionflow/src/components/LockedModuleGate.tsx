import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Lock, Send } from 'lucide-react';
import { AppLanguage, SaasFeatureFlag } from '../types/domain';
import { getFeatureLabel, QuotaWarningItem } from '../lib/ownerConsoleEngine';

interface LockedGateProps {
  feature: SaasFeatureFlag;
  moduleTitle: string;
  lang: AppLanguage;
  onAskVendorToEnable: (feature: SaasFeatureFlag, moduleTitle: string) => Promise<void> | void;
  onGoBack?: () => void;
  onExportExistingData?: () => void;
}

export const LockedModuleGate: React.FC<LockedGateProps> = ({
  feature,
  moduleTitle,
  lang,
  onAskVendorToEnable,
  onGoBack,
  onExportExistingData
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const featureName = getFeatureLabel(feature);

  const handleRequest = async () => {
    setSending(true);
    try {
      await onAskVendorToEnable(feature, moduleTitle);
      setSent(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      data-testid={`locked-module-gate-${feature}`}
      className="mx-auto max-w-xl rounded-2xl border-2 border-amber-300 bg-white p-6 text-center shadow-sm space-y-4"
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
        <Lock className="h-7 w-7" />
      </div>
      <div className="space-y-1.5">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-900">
          {isHi ? 'मॉड्यूल बंद है (Locked)' : 'Module Locked by Plan / Vendor'}
        </span>
        <h2 className="text-lg font-extrabold text-slate-900">{moduleTitle}</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          {isHi
            ? `"${featureName}" आपके वर्तमान प्लान में बंद है। इसे चालू करवाने के लिए नीचे बटन दबाकर सीधे Vendor को अनुरोध भेजें।`
            : `"${featureName}" is turned off for your workspace. Tap below to send an activation request straight to the Vendor Console.`}
        </p>
      </div>

      {sent ? (
        <div
          data-testid="vendor-enable-request-sent"
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {isHi
              ? 'अनुरोध Vendor Console में भेज दिया गया है।'
              : 'Request sent to the Vendor Console!'}
          </span>
        </div>
      ) : (
        <button
          type="button"
          data-testid="ask-vendor-enable-btn"
          disabled={sending}
          onClick={() => void handleRequest()}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span>
            {sending
              ? isHi ? 'भेज रहे हैं...' : 'Sending request...'
              : isHi ? 'Vendor से चालू करवाएँ (Ask Vendor)' : 'Ask vendor to enable'}
          </span>
        </button>
      )}

      {onExportExistingData && (
        <button
          type="button"
          data-testid="locked-module-export-data-btn"
          onClick={onExportExistingData}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
        >
          <Download className="h-4 w-4" />
          <span>
            {isHi ? 'मेरा पुराना डेटा Export करें (डेटा सुरक्षित है)' : 'Export My Existing Data (Your data is kept safely)'}
          </span>
        </button>
      )}

      {onGoBack && (
        <button
          type="button"
          onClick={onGoBack}
          className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          {isHi ? 'पिछली स्क्रीन पर वापस जाएँ' : 'Back to Previous Screen'}
        </button>
      )}
    </div>
  );
};

interface QuotaBannerProps {
  warnings: QuotaWarningItem[];
  lang: AppLanguage;
  onOpenPlans: () => void;
}

export const QuotaWarningsBanner: React.FC<QuotaBannerProps> = ({ warnings, lang, onOpenPlans }) => {
  if (!warnings || warnings.length === 0) return null;
  const isHi = lang === 'hinglish' || lang === 'hi';
  const has100 = warnings.some((w) => w.severity === 'LIMIT_100');

  return (
    <div
      role="alert"
      data-testid="plan-quota-warnings-banner"
      className={`mb-3 rounded-2xl border-2 px-4 py-3 text-xs shadow-sm print:hidden ${
        has100
          ? 'border-rose-300 bg-rose-50 text-rose-950'
          : 'border-amber-300 bg-amber-50 text-amber-950'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${has100 ? 'text-rose-600' : 'text-amber-600'}`} />
          <div className="space-y-1">
            <p className="font-extrabold">
              {has100
                ? isHi ? 'प्लान की सीमा 100% पूरी हो गई है' : 'Plan Limit Reached (100%)'
                : isHi ? 'प्लान कोटा 80% से ऊपर पहुँच गया है' : 'Plan Quota Warning (80%+ Used)'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {warnings.map((w) => (
                <span
                  key={w.key}
                  data-testid={`quota-warning-chip-${w.key}`}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    w.severity === 'LIMIT_100'
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-200 text-amber-950'
                  }`}
                >
                  {isHi ? w.labelHinglish : w.labelEn}: {w.used}/{w.limit} ({w.percent}%)
                </span>
              ))}
            </div>
          </div>
        </div>
        <button
          type="button"
          data-testid="quota-warning-upgrade-btn"
          onClick={onOpenPlans}
          className={`min-h-[44px] shrink-0 rounded-xl px-4 py-2 text-xs font-bold text-white ${
            has100 ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'
          }`}
        >
          {isHi ? 'प्लान अपग्रेड / देखें' : 'View Plan & Limits'}
        </button>
      </div>
    </div>
  );
};
