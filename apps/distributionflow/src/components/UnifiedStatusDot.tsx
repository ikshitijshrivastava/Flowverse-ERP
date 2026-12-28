import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Printer, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import type { AppLanguage } from '../types/domain';

interface Props {
  lang: AppLanguage;
  isOnline: boolean;
  syncStatus: 'DEMO_LOCAL' | 'CLOUD_SYNCING' | 'CLOUD_LIVE' | 'OFFLINE_QUEUED' | 'SYNC_ERROR';
  unsyncedBillsCount: number;
  printerReady?: boolean;
  onSyncNow?: () => void;
}

export const UnifiedStatusDot: React.FC<Props> = ({
  lang,
  isOnline,
  syncStatus,
  unsyncedBillsCount,
  printerReady = true,
  onSyncNow
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [open, setOpen] = useState(false);
  const statusContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null;
      if (statusContainerRef.current && target && !statusContainerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const hasError = !isOnline || syncStatus === 'SYNC_ERROR';
  const hasAttention = unsyncedBillsCount > 0 || syncStatus === 'CLOUD_SYNCING' || syncStatus === 'OFFLINE_QUEUED' || !printerReady;

  const dotColor = hasError
    ? 'bg-rose-600'
    : hasAttention
      ? 'bg-amber-500'
      : 'bg-emerald-600';

  const summaryLabel = hasError
    ? isHi ? 'ऑफ़लाइन / जाँचें' : 'Check status'
    : hasAttention
      ? isHi ? `${unsyncedBillsCount > 0 ? `${unsyncedBillsCount} sync बाकी` : 'Sync जारी'}` : `${unsyncedBillsCount > 0 ? `${unsyncedBillsCount} waiting` : 'Syncing'}`
      : isHi ? 'सब तैयार' : 'All good';

  return (
    <div ref={statusContainerRef} className="relative">
      <button
        type="button"
        data-testid="unified-header-status-dot"
        aria-expanded={open}
        aria-label={isHi ? 'नेटवर्क, सिंक, प्रिंटर और अनसिंक्ड बिल स्थिति देखें' : 'Check internet, sync, printer and unsynced bills status'}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-sm hover:bg-slate-50 md:min-h-[38px]"
      >
        <span className={`h-3 w-3 shrink-0 rounded-full ${dotColor}`} />
        <span className="hidden sm:inline">{summaryLabel}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={isHi ? 'सिस्टम स्थिति विवरण' : 'System status details'}
          data-testid="unified-status-popover"
          className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 z-50 w-auto sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-2 border-slate-300 bg-white p-4 text-xs shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <p className="text-sm font-extrabold text-slate-900">
              {isHi ? 'दुकान सिस्टम स्थिति' : 'Shop System Status'}
            </p>
            <button
              type="button"
              aria-label="Close status"
              onClick={() => setOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            {/* 1. Network */}
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
              {isOnline ? <Wifi className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" /> : <WifiOff className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />}
              <div>
                <p className="font-extrabold text-slate-900">
                  {isHi ? 'इंटरनेट (Network)' : 'Internet (Network)'}
                </p>
                <p className="text-slate-700">
                  {isOnline
                    ? isHi ? 'इंटरनेट जुड़ा है।' : 'Connected to internet.'
                    : isHi ? 'इंटरनेट बंद है — आप बिना रुके bill बना सकते हैं।' : 'Offline right now — keep billing normally, bills save on this device.'}
                </p>
              </div>
            </div>

            {/* 2. Cloud Sync */}
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
              <Cloud className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-slate-900">{isHi ? 'क्लाउड Sync' : 'Cloud Sync'}</p>
                <p className="text-slate-700">
                  {syncStatus === 'CLOUD_LIVE'
                    ? isHi ? 'क्लाउड बैकअप ताज़ा और चालू है।' : 'Cloud backup is up to date.'
                    : syncStatus === 'DEMO_LOCAL'
                      ? isHi ? 'डेमो मोड — डेटा सिर्फ़ इस डिवाइस पर है।' : 'Demo mode — sample data stays on this device.'
                      : syncStatus === 'SYNC_ERROR'
                        ? isHi ? 'कुछ रिकॉर्ड sync नहीं हुए — नीचे Retry दबाएँ।' : 'Some items paused syncing — tap Sync Now below.'
                        : isHi ? 'बैकग्राउंड में अपने-आप sync हो रहा है।' : 'Syncing automatically in the background.'}
                </p>
              </div>
            </div>

            {/* 3. Printer */}
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
              <Printer className={`h-4 w-4 shrink-0 mt-0.5 ${printerReady ? 'text-emerald-700' : 'text-amber-700'}`} />
              <div>
                <p className="font-extrabold text-slate-900">{isHi ? 'रसीद प्रिंटर (Printer)' : 'Receipt Printer'}</p>
                <p className="text-slate-700">
                  {printerReady
                    ? isHi ? 'प्रिंट और WhatsApp रसीद के लिए तैयार।' : 'Ready for thermal print or WhatsApp receipt.'
                    : isHi ? 'प्रिंटर नहीं मिला — WhatsApp रसीद से काम जारी रखें।' : 'Printer not connected — share receipt on WhatsApp instead.'}
                </p>
              </div>
            </div>

            {/* 4. Unsynced Bills */}
            <div className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
              <div>
                <p className="font-extrabold text-slate-900">
                  {isHi ? `अनसिंक्ड बिल: ${unsyncedBillsCount}` : `Unsynced Bills: ${unsyncedBillsCount}`}
                </p>
                <p className="text-slate-700">
                  {unsyncedBillsCount === 0
                    ? isHi ? 'हर बिल सुरक्षित क्लाउड में सेव है।' : 'Every bill is safely synced to the cloud.'
                    : isHi ? `${unsyncedBillsCount} बिल अभी इस डिवाइस पर हैं और sync होंगे।` : `${unsyncedBillsCount} bill(s) are saved on this device waiting to sync.`}
                </p>
              </div>
              {unsyncedBillsCount > 0 && onSyncNow && isOnline && (
                <button
                  type="button"
                  data-testid="unified-status-sync-now-btn"
                  onClick={() => { onSyncNow(); setOpen(false); }}
                  className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-indigo-700 px-3 py-1.5 font-extrabold text-white hover:bg-indigo-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isHi ? 'Sync करें' : 'Sync Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
