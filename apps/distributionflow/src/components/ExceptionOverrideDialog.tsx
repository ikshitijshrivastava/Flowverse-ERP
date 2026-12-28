import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Send, ShieldAlert, X } from 'lucide-react';
import { ExceptionPolicyMap, UserProfile } from '../types/domain';
import {
  DetectedExceptionPrompt,
  evaluateExceptionAccess,
  EXCEPTION_META,
  QUICK_PICK_EXCEPTION_REASONS,
  validateExceptionReason
} from '../lib/exceptionEngine';

interface Props {
  prompt: DetectedExceptionPrompt | null;
  user: UserProfile;
  policies: ExceptionPolicyMap;
  onConfirmProceed: (reason: string) => Promise<void> | void;
  onSubmitForApproval: (reason: string) => Promise<void> | void;
  initialReason?: string;
  customQuickReasons?: readonly string[];
  onClose: () => void;
}

export const ExceptionOverrideDialog: React.FC<Props> = ({
  prompt,
  user,
  policies,
  onConfirmProceed,
  onSubmitForApproval,
  initialReason = '',
  customQuickReasons,
  onClose
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setReason(initialReason || '');
    setErrorMsg(null);
    setSubmitting(false);
  }, [prompt?.entityId, prompt?.type, initialReason]);

  if (!prompt) return null;

  const meta = EXCEPTION_META[prompt.type];
  const decision = evaluateExceptionAccess(user.role, prompt.type, policies);
  const validation = validateExceptionReason(reason);

  const handleAction = async () => {
    if (submitting || decision.action === 'BLOCKED') return;
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Please provide a short reason.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (decision.canProceedImmediately) {
        await onConfirmProceed(reason.trim());
      } else if (decision.canSubmitForApproval) {
        await onSubmitForApproval(reason.trim());
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Proceed with Exception"
        data-testid="exception-override-dialog"
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                decision.action === 'BLOCKED'
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {decision.action === 'BLOCKED' ? (
                <Lock className="h-5 w-5" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </div>
            <div>
              <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Proceed with Exception • {meta.shortLabel}
              </span>
              <h3 className="mt-1 text-base font-bold text-slate-900">{prompt.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Exception Dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-slate-800 space-y-1.5">
          <p className="font-semibold text-amber-950">What happened:</p>
          <p className="leading-relaxed">{prompt.problemSummary}</p>
          {prompt.secondaryWarnings && prompt.secondaryWarnings.length > 0 && (
            <div className="mt-2 border-t border-amber-200/70 pt-2 space-y-1">
              <p className="text-[11px] font-bold text-amber-900">Additional checks noticed:</p>
              {prompt.secondaryWarnings.map((w, idx) => (
                <p key={idx} className="text-[11px] text-amber-900">• {w}</p>
              ))}
            </div>
          )}
        </div>

        <div
          className={`flex items-start gap-2 rounded-xl border p-3 text-[11px] ${
            decision.action === 'BLOCKED'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : decision.action === 'OWNER_SELF_APPROVE'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-indigo-200 bg-indigo-50 text-indigo-900'
          }`}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">
              Policy: {decision.policyMode.replace('_', ' ')}
              {user.role === 'distributor_owner' || user.role === 'owner_accountant' ? ' (Owner Self-Approval Available)' : ''}
            </p>
            <p className="mt-0.5">{decision.helperNote}</p>
          </div>
        </div>

        {decision.action !== 'BLOCKED' && (
          <div className="space-y-2.5">
            <label className="block font-semibold text-slate-700">
              Mandatory Short Reason * <span className="font-normal text-slate-400">(tap a quick reason or type below)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(customQuickReasons && customQuickReasons.length > 0 ? customQuickReasons : QUICK_PICK_EXCEPTION_REASONS).map((quick) => {
                const selected = reason === quick;
                return (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => {
                      setReason(quick);
                      setErrorMsg(null);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {quick}
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Explain briefly why you are proceeding (min 5 characters)..."
              aria-label="Exception Reason"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-400 focus:outline-none"
            />
            {errorMsg && <p className="font-semibold text-rose-600">{errorMsg}</p>}
          </div>
        )}

        <div className="mobile-sticky-save flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-200"
          >
            Cancel
          </button>

          {decision.action !== 'BLOCKED' && (
            <button
              type="button"
              data-testid="exception-confirm-btn"
              disabled={submitting || !validation.valid}
              onClick={() => void handleAction()}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-bold text-white transition disabled:opacity-50 ${
                decision.canProceedImmediately
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {decision.canProceedImmediately ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? 'Saving...' : decision.buttonLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
