import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, CloudOff, Copy, RefreshCw, X } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import { sanitizeErrorMessage } from '../lib/errorLogEngine';

interface Props {
  lang: AppLanguage;
  isOnline: boolean;
  syncError: string | null;
  pendingSyncCount: number;
  offlineOrderCount: number;
  onRetrySync: () => Promise<void> | void;
  onDismissError: () => void;
}

export const OfflineSyncStatusBar: React.FC<Props> = ({
  lang,
  isOnline,
  syncError,
  pendingSyncCount,
  offlineOrderCount,
  onRetrySync,
  onDismissError
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [retrying, setRetrying] = useState(false);
  const [copiedErr, setCopiedErr] = useState(false);

  const totalQueued = pendingSyncCount + offlineOrderCount;
  if (isOnline && !syncError && totalQueued === 0) {
    return null;
  }

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetrySync();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div data-testid="offline-sync-status-bar" className="mb-3 space-y-2 print:hidden">
      {/* 1. Explicit Save Failure Alert — NEVER silent! */}
      {syncError && (
        <div
          role="alert"
          data-testid="save-failure-alert"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-950 shadow-sm"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-extrabold text-rose-900">
                {isHi
                  ? 'सेव नहीं हो पाया — कृपया दोबारा कोशिश करें'
                  : 'Save failed — changes could not sync to cloud'}
              </p>
              <p data-testid="save-failure-reason" className="break-words text-[11px] font-medium text-rose-800">
                {syncError}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOnline && (
              <button
                type="button"
                data-testid="save-failure-retry-btn"
                disabled={retrying}
                onClick={() => void handleRetry()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
                <span>{retrying ? (isHi ? 'कोशिश जारी...' : 'Retrying...') : (isHi ? 'फिर से सेव करें' : 'Retry Save')}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="save-failure-copy-btn"
              onClick={() => {
                const safeMsg = sanitizeErrorMessage(syncError);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(safeMsg).catch(() => {});
                }
                setCopiedErr(true);
                window.setTimeout(() => setCopiedErr(false), 2500);
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-800"
            >
              {copiedErr ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedErr ? (isHi ? 'कॉपी हुआ' : 'Copied') : (isHi ? 'त्रुटि कॉपी' : 'Copy Error')}</span>
            </button>
            <button
              type="button"
              data-testid="save-failure-dismiss-btn"
              aria-label="Dismiss save error"
              onClick={onDismissError}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Offline / Pending Sync Queue Bar */}
      {(!isOnline || totalQueued > 0) && (
        <div
          role="status"
          data-testid="offline-queue-banner"
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-sm ${
            !isOnline
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-indigo-200 bg-indigo-50 text-indigo-950'
          }`}
        >
          <div className="flex items-center gap-2">
            {!isOnline ? (
              <CloudOff className="h-4 w-4 shrink-0 text-amber-700" />
            ) : (
              <RefreshCw className="h-4 w-4 shrink-0 text-indigo-700" />
            )}
            <span>
              {!isOnline
                ? isHi
                  ? `आप Offline हैं — आपका काम इस डिवाइस पर सुरक्षित सेव है (${totalQueued} sync बाकी)`
                  : `You are offline — your work is saved safely on this device (${totalQueued} waiting to sync)`
                : isHi
                  ? `${totalQueued} सेव किया गया डेटा क्लाउड पर Sync होने के लिए तैयार है`
                  : `${totalQueued} queued local change(s) ready to sync to cloud`}
            </span>
          </div>

          {isOnline && totalQueued > 0 && (
            <button
              type="button"
              data-testid="offline-sync-now-btn"
              disabled={retrying}
              onClick={() => void handleRetry()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
              <span>{isHi ? `अभी Sync करें (${totalQueued})` : `Sync Now (${totalQueued})`}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
