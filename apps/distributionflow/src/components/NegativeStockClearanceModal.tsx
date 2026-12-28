import React from 'react';
import { CheckCircle2, PackageCheck, Sparkles, X } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { NegativeStockClearanceOffer } from '../lib/selfHealingEngine';
import { t } from '../lib/i18n';

interface Props {
  offer: NegativeStockClearanceOffer | null;
  lang?: AppLanguage;
  onConfirmClear: (offer: NegativeStockClearanceOffer) => void;
  onDismiss: () => void;
}

export const NegativeStockClearanceModal: React.FC<Props> = ({
  offer,
  lang = 'en',
  onConfirmClear,
  onDismiss
}) => {
  if (!offer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clear Negative Stock"
        data-testid="negative-stock-clearance-modal"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                Self-Healing Stock • Bill {offer.billNumber}
              </span>
              <h3 className="mt-1 text-base font-bold text-slate-900">{offer.headline}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close Negative Stock Clearance Dialog"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-slate-600 leading-relaxed">
          This purchase adds stock for item(s) currently showing negative stock. Tap below to offset the negative balance automatically and mark related negative-stock exceptions as <strong>Resolved ({offer.billNumber})</strong>.
        </p>

        <div className="space-y-2">
          {offer.items.map((item) => (
            <div
              key={`${item.negativeBatchId}-${item.sourceBatchId}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5"
            >
              <div>
                <p className="font-bold text-slate-900">{item.skuName}</p>
                <p className="text-[11px] text-slate-600">
                  Negative Batch <strong>{item.negativeBatchNumber}</strong> (-{item.deficitUnits}) ← Purchase Batch{' '}
                  <strong>{item.sourceBatchNumber}</strong>
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                <PackageCheck className="h-3.5 w-3.5" /> Clear {item.clearableUnits} unit(s)
              </span>
            </div>
          ))}
        </div>

        <div className="mobile-sticky-save flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-xl bg-slate-100 px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-200"
          >
            Skip for Now
          </button>
          <button
            type="button"
            data-testid="confirm-clear-negative-stock-btn"
            onClick={() => onConfirmClear(offer)}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" /> {t(lang, 'clearNegStockBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
