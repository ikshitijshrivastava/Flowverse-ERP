import React, { useState } from 'react';
import { CheckCircle2, MessageSquarePlus, ShieldCheck, Star, X } from 'lucide-react';
import type { AppLanguage, UserRole } from '../types/domain';
import {
  createPrivacySafePilotFeedback,
  pText,
  submitPilotFeedback
} from '../lib/pilotTelemetryEngine';

interface Props {
  lang: AppLanguage;
  screen: string;
  product: 'RETAILFLOW' | 'DISTRIBUTIONFLOW';
  role?: UserRole;
  syncCloud?: boolean;
  compact?: boolean;
  onSubmitted?: (rating: number) => void;
}

export const PilotFeedbackWidget: React.FC<Props> = ({
  lang,
  screen,
  product,
  role,
  syncCloud = true,
  compact = false,
  onSubmitted
}) => {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [confusedText, setConfusedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const entry = createPrivacySafePilotFeedback({
        rating,
        confusedText,
        screen,
        product,
        role
      });
      await submitPilotFeedback(entry, { syncCloud });
      setDoneMsg(
        pText(
          lang,
          'Thank you! Sent anonymously with zero personal data.',
          'धन्यवाद! आपका फ़ीडबैक बिना किसी निजी डेटा के सुरक्षित भेज दिया गया।'
        )
      );
      setConfusedText('');
      onSubmitted?.(rating);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="pilot-feedback-open-btn"
        data-compact-touch={compact ? 'true' : undefined}
        onClick={() => {
          setDoneMsg(null);
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 font-extrabold text-amber-950 shadow-sm hover:bg-amber-100 ${
          compact ? 'min-h-[36px] px-2.5 py-1 text-[11px]' : 'min-h-[44px] px-3.5 py-2 text-xs'
        }`}
      >
        <MessageSquarePlus className="h-4 w-4 shrink-0 text-amber-700" />
        <span>{pText(lang, 'Feedback', 'फ़ीडबैक')}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="pilot-feedback-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border-2 border-amber-300 bg-white p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {pText(lang, 'Quick Shop Feedback', 'दुकान फ़ीडबैक (1 सवाल)')}
                </h3>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {pText(
                      lang,
                      'No personal data sent (no name, phone, or bills).',
                      'कोई निजी डेटा नहीं भेजा जाता (न नाम, न फ़ोन, न बिल)।'
                    )}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close feedback"
                data-testid="pilot-feedback-close-btn"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {doneMsg ? (
              <div data-testid="pilot-feedback-done-msg" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-700" />
                <p className="font-extrabold text-emerald-950">{doneMsg}</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 font-extrabold text-white"
                >
                  {pText(lang, 'Done', 'ठीक है')}
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="font-extrabold text-slate-800">
                    {pText(lang, 'How easy was this screen? (1–5)', 'यह स्क्रीन कितनी आसान लगी? (1–5)')}
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {([1, 2, 3, 4, 5] as const).map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        data-testid={`pilot-feedback-star-${starVal}`}
                        aria-pressed={rating === starVal}
                        onClick={() => setRating(starVal)}
                        className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 font-extrabold ${
                          rating >= starVal
                            ? 'border-amber-500 bg-amber-50 text-amber-900'
                            : 'border-slate-200 bg-white text-slate-500'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${rating >= starVal ? 'fill-amber-500 text-amber-500' : ''}`} />
                        <span>{starVal}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-extrabold text-slate-800">
                    {pText(lang, 'What confused you?', 'क्या बात समझने में कठिन लगी?')}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={300}
                    data-testid="pilot-feedback-text-input"
                    value={confusedText}
                    onChange={(e) => setConfusedText(e.target.value)}
                    placeholder={pText(
                      lang,
                      'Type one short line (e.g. could not find Returns button)...',
                      'एक छोटी लाइन लिखें (जैसे: वापसी का बटन नहीं मिला)...'
                    )}
                    className="w-full rounded-xl border-2 border-slate-300 p-3 text-base focus:border-amber-500 focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  data-testid="pilot-feedback-submit-btn"
                  className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {busy
                    ? pText(lang, 'Sending...', 'भेजा जा रहा है...')
                    : pText(lang, 'Send Anonymous Feedback', 'गोपनीय फ़ीडबैक भेजें')}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
};
