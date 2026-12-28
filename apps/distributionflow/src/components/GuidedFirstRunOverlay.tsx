import React, { useState } from 'react';
import { Award, CheckCircle2, ChevronLeft, ChevronRight, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { AppLanguage, UserRole } from '../types/domain';
import {
  markCoachTourFinished,
  markFirstBillChallengeCompleted,
  resolveRoleHomePersona,
  ROLE_COACH_MARK_TOURS
} from '../lib/zeroTrainingUxEngine';
import { buildKiranaDemoProducts } from '../lib/retailKiranaDemoData';
import { formatINR } from '../lib/indianFormat';

interface Props {
  uid: string;
  role: UserRole;
  lang: AppLanguage;
  mode: 'COACH_TOUR' | 'FIRST_BILL_CHALLENGE' | null;
  onClose: () => void;
  onChallengeCompleted?: () => void;
}

export const GuidedFirstRunOverlay: React.FC<Props> = ({
  uid,
  role,
  lang,
  mode,
  onClose,
  onChallengeCompleted
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const persona = resolveRoleHomePersona(role);
  const steps = ROLE_COACH_MARK_TOURS[persona];
  const [stepIdx, setStepIdx] = useState(0);

  // First Bill Challenge sandbox state (never touches live books!)
  const sampleItems = buildKiranaDemoProducts().slice(0, 3);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [payMode, setPayMode] = useState<'CASH' | 'UPI'>('CASH');
  const [challengeDone, setChallengeDone] = useState(false);

  if (!mode) return null;

  if (mode === 'COACH_TOUR') {
    const cur = steps[stepIdx] ?? steps[0];
    const isLast = stepIdx >= steps.length - 1;
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="guided-coach-tour-modal"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      >
        <div className="w-full max-w-md rounded-2xl border-2 border-indigo-400 bg-white p-5 shadow-2xl space-y-4 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-extrabold text-indigo-900">
                <Sparkles className="h-3.5 w-3.5" />
                {isHi
                  ? `5-मिनट गाइड • स्टेप ${stepIdx + 1} / ${steps.length}`
                  : `5-Min Guide (${persona}) • Step ${stepIdx + 1} of ${steps.length}`}
              </span>
              <h3 className="mt-2 text-base font-extrabold text-slate-900">
                {isHi ? cur.titleHinglish : cur.titleEn}
              </h3>
            </div>
            <button
              type="button"
              data-testid="coach-tour-skip-btn"
              onClick={() => {
                markCoachTourFinished(uid, persona);
                onClose();
              }}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
            >
              {isHi ? 'स्किप करें' : 'Skip'}
            </button>
          </div>

          <p className="text-sm leading-relaxed font-medium text-slate-800">
            {isHi ? cur.bodyHinglish : cur.bodyEn}
          </p>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-700 transition-all"
              style={{ width: `${Math.round(((stepIdx + 1) / steps.length) * 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{isHi ? 'पिछला' : 'Back'}</span>
            </button>
            <button
              type="button"
              data-testid={isLast ? 'coach-tour-finish-btn' : 'coach-tour-next-btn'}
              onClick={() => {
                if (isLast) {
                  markCoachTourFinished(uid, persona);
                  onClose();
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-700 px-5 py-2 font-extrabold text-white hover:bg-indigo-800"
            >
              <span>{isLast ? (isHi ? 'शुरू करें!' : 'Finish Guide') : (isHi ? 'अगला' : 'Next')}</span>
              {!isLast && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Interactive First Bill Challenge with Sample Data!
  const sampleTotal = sampleItems
    .filter((it) => pickedIds.includes(it.id))
    .reduce((s, it) => s + it.sellingPrice, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="first-bill-challenge-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-emerald-400 bg-white p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-900">
              <Award className="h-3.5 w-3.5" />
              {isHi ? 'अभ्यास • Sample Data' : 'Practice • Sample Data'}
            </span>
            <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
              {isHi ? 'अपना पहला Bill बनाएँ (First Bill Challenge)' : 'First Bill Challenge (1 Minute)'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close challenge"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {challengeDone ? (
          <div data-testid="first-bill-challenge-success" className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-center space-y-2.5">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
            <p className="text-sm font-extrabold text-emerald-950">
              {isHi ? 'बधाई हो! आपका पहला सैंपल Bill तैयार हो गया!' : 'Great job! You completed your first sample bill!'}
            </p>
            <p className="text-slate-700">
              {isHi ? `कुल ${formatINR(sampleTotal)} (${payMode}) — असली दुकान का डेटा बिल्कुल सुरक्षित है।` : `Total ${formatINR(sampleTotal)} via ${payMode} — your live shop books were not changed.`}
            </p>
            <button
              type="button"
              data-testid="first-bill-challenge-done-btn"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
            >
              {isHi ? 'असली बिलिंग शुरू करें' : 'Start Real Billing'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="font-semibold text-slate-700">
              {isHi ? 'स्टेप 1: नीचे से कम से कम 2 सैंपल आइटम चुनें:' : 'Step 1: Tap at least 2 sample items below:'}
            </p>
            <div className="space-y-2">
              {sampleItems.map((it) => {
                const selected = pickedIds.includes(it.id);
                return (
                  <button
                    key={it.id}
                    type="button"
                    data-testid={`challenge-item-${it.id}`}
                    onClick={() =>
                      setPickedIds((prev) =>
                        prev.includes(it.id) ? prev.filter((x) => x !== it.id) : [...prev, it.id]
                      )
                    }
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border-2 px-3.5 py-2 text-left font-bold ${
                      selected ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ShoppingBag className="h-4 w-4 text-emerald-700" />
                      <span>{it.name}</span>
                    </span>
                    <span>{formatINR(it.sellingPrice)}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              {(['CASH', 'UPI'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`challenge-pay-${m}`}
                  onClick={() => setPayMode(m)}
                  className={`min-h-[44px] flex-1 rounded-xl border-2 font-extrabold ${
                    payMode === m ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="challenge-save-sample-bill-btn"
              disabled={pickedIds.length < 2}
              onClick={() => {
                markFirstBillChallengeCompleted(uid);
                setChallengeDone(true);
                onChallengeCompleted?.();
              }}
              className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-40"
            >
              {isHi ? `सैंपल Bill सेव करें (${formatINR(sampleTotal)})` : `Save Sample Bill (${formatINR(sampleTotal)})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
