import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Cloud, FlaskConical, RefreshCw, WifiOff } from 'lucide-react';
import type { AppLanguage, B2bDataMode } from '../../types/domain';
import { describeB2bSyncStatus, type B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';

interface Props {
  dataMode: B2bDataMode;
  syncState: B2bCloudBannerState;
  lang: AppLanguage;
  onRetry?: () => void;
}

export const B2bCloudSyncStatusBanner: React.FC<Props> = ({ dataMode, syncState, lang, onRetry }) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const info = describeB2bSyncStatus(syncState.status, dataMode, lang);
  const message = isHi ? syncState.messageHinglish : syncState.messageEn;
  const showStale = Boolean(syncState.isStale || syncState.status === 'OFFLINE' || syncState.status === 'SYNC_FAILED');
  const lastSyncLabel = syncState.lastConfirmedAtIst
    ? `${syncState.lastConfirmedAtIst.replace('T', ' ').slice(0, 16)} IST`
    : null;

  const toneCls =
    info.tone === 'demo'
      ? 'border-amber-300 bg-amber-50 text-amber-950'
      : info.tone === 'bad'
        ? 'border-rose-400 bg-rose-50 text-rose-950'
        : info.tone === 'warn'
          ? 'border-amber-400 bg-amber-50 text-amber-950'
          : 'border-emerald-300 bg-emerald-50 text-emerald-950';

  return (
    <div
      data-testid="b2b-cloud-sync-banner"
      data-sync-status={syncState.status}
      data-sync-stale={showStale ? 'true' : 'false'}
      className={`flex w-full max-w-full flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${toneCls}`}
    >
      <div className="flex items-start gap-2 min-w-0 flex-1">
        {info.tone === 'demo' ? (
          <FlaskConical className="h-4 w-4 shrink-0 mt-0.5" />
        ) : syncState.status === 'OFFLINE' ? (
          <WifiOff className="h-4 w-4 shrink-0 mt-0.5" />
        ) : info.tone === 'bad' ? (
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        ) : info.tone === 'warn' ? (
          <RefreshCw className="h-4 w-4 shrink-0 mt-0.5 animate-spin" />
        ) : syncState.status === 'CLOUD_SYNCHRONISED' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        ) : (
          <Cloud className="h-4 w-4 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="min-w-0 whitespace-normal break-words leading-snug">
            {info.label}
            {message ? ` — ${message}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold opacity-90">
            {lastSyncLabel && (
              <span data-testid="b2b-last-synced-badge" className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 shrink-0" />
                <span>{b2bText(lang, `Last synced: ${lastSyncLabel}`, `अंतिम सिंक: ${lastSyncLabel}`)}</span>
              </span>
            )}
            {showStale && dataMode === 'LIVE' && (
              <span data-testid="b2b-stale-data-warning" className="rounded bg-rose-200 px-1.5 py-0.5 font-extrabold text-rose-950">
                {b2bText(lang, 'Showing cached snapshot — reconnect before making financial decisions', 'कैश डेटा दिख रहा है — ताज़ा जानकारी के लिए इंटरनेट से जुड़ें')}
              </span>
            )}
          </div>
        </div>
      </div>
      {(syncState.status === 'SYNC_FAILED' || syncState.status === 'OFFLINE') && onRetry && (
        <button
          type="button"
          data-testid="b2b-cloud-retry-btn"
          onClick={onRetry}
          className="min-h-[40px] rounded-xl bg-rose-700 px-3 py-1 font-extrabold text-white"
        >
          {b2bText(lang, 'Retry Sync', 'फिर से सिंक करें')}
        </button>
      )}
    </div>
  );
};
