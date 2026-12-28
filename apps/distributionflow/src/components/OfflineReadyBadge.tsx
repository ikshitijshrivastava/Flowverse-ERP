import React, { useEffect, useState } from 'react';
import { CheckCircle2, CloudDownload, HardDrive, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { AppLanguage, OfflineReadinessReport } from '../types/domain';
import { checkCashierOfflineReadiness, prepareCashierForOffline } from '../lib/offlineReadinessEngine';
import { rText } from '../lib/retailFlowConfig';

interface Props {
  lang: AppLanguage;
  readinessOverride?: OfflineReadinessReport;
  onPrepared?: (report: OfflineReadinessReport) => void;
}

export const OfflineReadyBadge: React.FC<Props> = ({
  lang,
  readinessOverride,
  onPrepared
}) => {
  const [report, setReport] = useState<OfflineReadinessReport | null>(readinessOverride ?? null);
  const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (readinessOverride) {
      setReport(readinessOverride);
      return;
    }
    let mounted = true;
    void checkCashierOfflineReadiness().then((res) => {
      if (mounted) setReport(res);
    });
    return () => { mounted = false; };
  }, [readinessOverride]);

  const isReady = report?.status === 'READY';

  const handlePrepare = async () => {
    setPreparing(true);
    try {
      const res = await prepareCashierForOffline({
        onProgress: (done, total) => setProgress({ done, total })
      });
      setReport(res);
      onPrepared?.(res);
    } finally {
      setPreparing(false);
      setProgress(null);
    }
  };

  return (
    <div className="relative inline-flex items-center gap-1.5">
      <button
        type="button"
        data-testid="offline-ready-badge"
        data-offline-ready={isReady ? 'true' : 'false'}
        data-offline-checked={report !== null ? 'true' : 'false'}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
          isReady
            ? 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
            : 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
        }`}
      >
        {isReady ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <HardDrive className="h-4 w-4 shrink-0 text-amber-700" />
        )}
        <span>
          {isReady
            ? rText(lang, 'Ready for offline', 'ऑफ़लाइन के लिए तैयार')
            : rText(
                lang,
                report === null
                  ? 'Checking offline...'
                  : report.totalCount > 0
                    ? `Offline ${report.cachedCount}/${report.totalCount}`
                    : 'Offline setup',
                report === null
                  ? 'ऑफ़लाइन जाँच...'
                  : report.totalCount > 0
                    ? `ऑफ़लाइन ${report.cachedCount}/${report.totalCount}`
                    : 'ऑफ़लाइन सेटअप'
              )}
        </span>
      </button>

      {report !== null && !isReady && (
        <button
          type="button"
          data-testid="prepare-offline-btn"
          disabled={preparing}
          onClick={() => void handlePrepare()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-60"
        >
          {preparing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CloudDownload className="h-4 w-4" />}
          <span>
            {preparing && progress
              ? `${progress.done}/${progress.total}`
              : rText(lang, 'Prepare for offline', 'ऑफ़लाइन तैयार करें')}
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          data-testid="offline-ready-popover"
          className="absolute right-0 top-12 z-50 w-80 max-w-[92vw] rounded-2xl border-2 border-slate-300 bg-white p-4 text-xs shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <p className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Offline Cashier Cache Status', 'ऑफ़लाइन कैशियर कैश स्थिति')}
            </p>
            <button
              type="button"
              aria-label="Close offline status"
              onClick={() => setOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className={`rounded-xl border p-3 space-y-1 ${isReady ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-amber-300 bg-amber-50 text-amber-950'}`}>
            <p className="flex items-center gap-1.5 font-extrabold">
              {isReady ? <CheckCircle2 className="h-4 w-4 text-emerald-700" /> : <ShieldAlert className="h-4 w-4 text-amber-700" />}
              <span>
                {isReady
                  ? rText(lang, 'All cashier files are cached — works without internet!', 'सभी कैशियर फ़ाइलें सेव हैं — बिना इंटरनेट काम करेगा!')
                  : rText(lang, 'Tap Prepare for offline once while internet is on.', 'इंटरनेट चालू होने पर एक बार ऑफ़लाइन तैयार करें दबाएँ।')}
              </span>
            </p>
            <p className="text-[11px] font-semibold">
              Cached: <strong>{report?.cachedCount ?? 0} / {report?.totalCount ?? 0}</strong> files
              {report && report.totalGzipKb > 0 ? ` (~${report.totalGzipKb} KB gz)` : ''}
            </p>
            {report?.error && <p className="text-[11px] font-bold text-rose-800">{report.error}</p>}
          </div>

          <button
            type="button"
            data-testid="popover-prepare-offline-btn"
            disabled={preparing}
            onClick={() => void handlePrepare()}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <CloudDownload className="h-4 w-4" />
            <span>
              {preparing
                ? rText(lang, 'Caching cashier files...', 'फ़ाइलें सेव हो रही हैं...')
                : rText(lang, 'Prepare / Verify Offline Now', 'अभी ऑफ़लाइन तैयार / सत्यापित करें')}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
