import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { AppLanguage } from '../types/domain';

interface Props {
  open: boolean;
  lang: AppLanguage;
  titleEn: string;
  titleHinglish: string;
  descriptionEn?: string;
  descriptionHinglish?: string;
  reasonLabelEn?: string;
  reasonLabelHinglish?: string;
  defaultReason?: string;
  minLength?: number;
  confirmLabelEn?: string;
  confirmLabelHinglish?: string;
  tone?: 'danger' | 'primary';
  numericField?: {
    labelEn: string;
    labelHinglish: string;
    defaultValue: number;
    min?: number;
  };
  testId?: string;
  onConfirm: (reason: string, numericValue?: number) => void;
  onCancel: () => void;
}

export const InlineReasonModal: React.FC<Props> = ({
  open,
  lang,
  titleEn,
  titleHinglish,
  descriptionEn,
  descriptionHinglish,
  reasonLabelEn = 'Reason / Summary',
  reasonLabelHinglish = 'कारण / विवरण',
  defaultReason = '',
  minLength = 3,
  confirmLabelEn = 'Confirm',
  confirmLabelHinglish = 'पक्का करें',
  tone = 'primary',
  numericField,
  testId = 'inline-reason-modal',
  onConfirm,
  onCancel
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [reason, setReason] = useState(defaultReason);
  const [numVal, setNumVal] = useState<string>(String(numericField?.defaultValue ?? 0));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason(defaultReason);
      setNumVal(String(numericField?.defaultValue ?? 0));
      setError(null);
    }
  }, [open, defaultReason, numericField?.defaultValue]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < minLength) {
      setError(
        isHi
          ? `कृपया कम से कम ${minLength} अक्षरों का स्पष्ट कारण लिखें।`
          : `Please enter a clear reason (at least ${minLength} characters).`
      );
      return;
    }
    const parsedNum = numericField ? Math.max(numericField.min ?? 0, Number(numVal) || 0) : undefined;
    onConfirm(trimmed, parsedNum);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-2xl space-y-3.5 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isHi ? titleHinglish : titleEn}
            </h3>
            {(descriptionEn || descriptionHinglish) && (
              <p className="mt-1 text-[11px] font-semibold text-slate-600">
                {isHi ? (descriptionHinglish || descriptionEn) : (descriptionEn || descriptionHinglish)}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onCancel}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="font-bold text-slate-700">{isHi ? reasonLabelHinglish : reasonLabelEn}</span>
          <input
            type="text"
            data-testid={`${testId}-input`}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none"
            autoFocus
          />
        </label>

        {numericField && (
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">
              {isHi ? numericField.labelHinglish : numericField.labelEn}
            </span>
            <input
              type="number"
              min={numericField.min ?? 0}
              step="1"
              data-testid={`${testId}-num-input`}
              value={numVal}
              onChange={(e) => setNumVal(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </label>
        )}

        {error && (
          <p role="alert" data-testid={`${testId}-error`} className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid={`${testId}-cancel`}
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
          >
            {isHi ? 'रद्द करें' : 'Cancel'}
          </button>
          <button
            type="submit"
            data-testid={`${testId}-confirm`}
            className={`min-h-[44px] rounded-xl px-4 py-2 font-extrabold text-white ${
              tone === 'danger' ? 'bg-rose-700 hover:bg-rose-800' : 'bg-indigo-700 hover:bg-indigo-800'
            }`}
          >
            {isHi ? confirmLabelHinglish : confirmLabelEn}
          </button>
        </div>
      </form>
    </div>
  );
};
