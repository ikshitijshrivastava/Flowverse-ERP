import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { AppLanguage, B2bCheckoutBatch, B2bCheckoutOrderState } from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  batch: B2bCheckoutBatch;
  lang: AppLanguage;
  submitting: boolean;
  onRetryAllFailed: () => void;
  onRetryOne: (distributorTenantId: string) => void;
  onCancelEntry: (distributorTenantId: string) => void;
  onDismissCompleted: () => void;
}

function statusBadge(state: B2bCheckoutOrderState, lang: AppLanguage): { label: string; cls: string } {
  if (state === 'CONFIRMED') {
    return {
      label: b2bText(lang, 'CONFIRMED', 'पुष्टि हुई'),
      cls: 'bg-emerald-100 text-emerald-950 border-emerald-300'
    };
  }
  if (state === 'FAILED_RETRYABLE') {
    return {
      label: b2bText(lang, 'FAILED — RETRYABLE', 'विफल — फिर प्रयास करें'),
      cls: 'bg-amber-100 text-amber-950 border-amber-300'
    };
  }
  if (state === 'FAILED_FINAL') {
    return {
      label: b2bText(lang, 'FAILED — ACTION NEEDED', 'विफल — सुधार ज़रूरी'),
      cls: 'bg-rose-100 text-rose-950 border-rose-300'
    };
  }
  if (state === 'CANCELLED') {
    return {
      label: b2bText(lang, 'CANCELLED', 'रद्द'),
      cls: 'bg-slate-200 text-slate-700 border-slate-300'
    };
  }
  return {
    label: b2bText(lang, 'PENDING', 'प्रतीक्षारत'),
    cls: 'bg-indigo-100 text-indigo-950 border-indigo-300'
  };
}

export const B2bCheckoutBatchSummaryCard: React.FC<Props> = ({
  batch,
  lang,
  submitting,
  onRetryAllFailed,
  onRetryOne,
  onCancelEntry,
  onDismissCompleted
}) => {
  const retryableCount = batch.entries.filter(
    (e) => e.status === 'FAILED_RETRYABLE' || e.status === 'PENDING'
  ).length;
  const confirmedCount = batch.entries.filter((e) => e.status === 'CONFIRMED').length;
  const isAllDone = batch.overallStatus === 'COMPLETED_ALL';

  return (
    <div
      data-testid="b2b-checkout-batch-summary"
      data-batch-status={batch.overallStatus}
      className={`rounded-2xl border-2 p-4 shadow-sm space-y-3 text-xs ${
        isAllDone
          ? 'border-emerald-300 bg-emerald-50/70'
          : 'border-amber-300 bg-amber-50/70'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-sm font-black text-slate-900">
            {isAllDone ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
            )}
            <span>
              {isAllDone
                ? b2bText(
                    lang,
                    `All ${confirmedCount} Distributor Order(s) Confirmed (${batch.batchRef})`,
                    `सभी ${confirmedCount} डिस्ट्रीब्यूटर ऑर्डर कन्फ़र्म हो गए (${batch.batchRef})`
                  )
                : b2bText(
                    lang,
                    `Multi-Distributor Checkout Recovery (${batch.batchRef}) — ${confirmedCount}/${batch.entries.length} Confirmed`,
                    `मल्टी-डिस्ट्रीब्यूटर ऑर्डर रिकवरी (${batch.batchRef}) — ${confirmedCount}/${batch.entries.length} कन्फ़र्म`
                  )}
            </span>
          </p>
          <p className="text-[11px] font-semibold text-slate-700">
            {isAllDone
              ? b2bText(
                  lang,
                  'Every distributor received its own separate order ID and payment terms.',
                  'हर डिस्ट्रीब्यूटर को उसका अलग ऑर्डर नंबर और भुगतान शर्तें मिल गई हैं।'
                )
              : b2bText(
                  lang,
                  'Confirmed distributor orders are safely locked and will NEVER be duplicated. Retry only unresolved orders below.',
                  'कन्फ़र्म हुए ऑर्डर सुरक्षित हैं और दोबारा नहीं बनेंगे। नीचे केवल विफल ऑर्डर फिर से भेजें।'
                )}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {retryableCount > 0 && (
            <button
              type="button"
              data-testid="b2b-batch-retry-failed-btn"
              disabled={submitting}
              onClick={onRetryAllFailed}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-1.5 font-extrabold text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${submitting ? 'animate-spin' : ''}`} />
              <span>
                {submitting
                  ? b2bText(lang, 'Retrying...', 'प्रयास जारी...')
                  : b2bText(lang, `Retry Only Failed (${retryableCount})`, `केवल विफल ऑर्डर फिर भेजें (${retryableCount})`)}
              </span>
            </button>
          )}
          {isAllDone && (
            <button
              type="button"
              data-testid="b2b-batch-dismiss-btn"
              onClick={onDismissCompleted}
              className="min-h-[42px] rounded-xl border border-emerald-300 bg-white px-3 py-1.5 font-extrabold text-emerald-900"
            >
              {b2bText(lang, 'Done', 'ठीक है')}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {batch.entries.map((entry) => {
          const badge = statusBadge(entry.status, lang);
          return (
            <div
              key={entry.preGeneratedOrderId}
              data-testid={`b2b-batch-entry-${entry.distributorTenantId}`}
              data-entry-status={entry.status}
              data-order-id={entry.preGeneratedOrderId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-slate-900">{entry.distributorBusinessName}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                <p className="font-mono text-[10px] font-semibold text-slate-600">
                  {`${entry.retailerPoNumber} • ${entry.transactionRef} • ${formatINR(entry.estimatedGrandTotalINR)} • Net ${entry.paymentTermsDays}d`}
                </p>
                {entry.lastError && (
                  <p className="text-[11px] font-bold text-rose-800 break-words">{entry.lastError}</p>
                )}
                {entry.confirmedAtIst && (
                  <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800">
                    <Clock className="h-3 w-3" />
                    <span>
                      {b2bText(
                        lang,
                        `Confirmed ${entry.confirmedAtIst.replace('T', ' ').slice(0, 16)} IST`,
                        `पुष्टि ${entry.confirmedAtIst.replace('T', ' ').slice(0, 16)} IST`
                      )}
                    </span>
                  </p>
                )}
              </div>

              {entry.status !== 'CONFIRMED' && entry.status !== 'CANCELLED' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {entry.status !== 'FAILED_FINAL' && (
                    <button
                      type="button"
                      data-testid={`b2b-batch-retry-${entry.distributorTenantId}`}
                      disabled={submitting}
                      onClick={() => onRetryOne(entry.distributorTenantId)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-indigo-700 px-3 py-1 font-extrabold text-white disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, 'Retry', 'फिर भेजें')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`b2b-batch-cancel-${entry.distributorTenantId}`}
                    disabled={submitting}
                    onClick={() => onCancelEntry(entry.distributorTenantId)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1 font-bold text-slate-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Cancel', 'रद्द करें')}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
