import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, Shield, X } from 'lucide-react';
import type { AppLanguage } from '../types/domain';
import type { DiagnosticsSnapshotInput } from '../lib/appVersion';
import { getDailyFirestoreReads, SPARK_DAILY_READ_LIMIT } from '../lib/sparkQuotaEngine';
import { checkCashierOfflineReadiness } from '../lib/offlineReadinessEngine';
import {
  buildWhatsAppDiagnosticsPackage,
  pText
} from '../lib/pilotTelemetryEngine';

interface Props {
  lang: AppLanguage;
  tenantId?: string;
  diagnosticsInput?: DiagnosticsSnapshotInput;
  vendorSupportPhone?: string;
  compact?: boolean;
}

export const SendDiagnosticsWhatsAppButton: React.FC<Props> = ({
  lang,
  tenantId = 'default',
  diagnosticsInput,
  vendorSupportPhone,
  compact = false
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cacheStatusLabel, setCacheStatusLabel] = useState<string>('Checking offline cache...');

  useEffect(() => {
    if (!open) return;
    let active = true;
    void checkCashierOfflineReadiness()
      .then((rep) => {
        if (!active) return;
        if (rep.status === 'READY') {
          setCacheStatusLabel(`Offline Ready (${rep.cachedCount}/${rep.totalCount} assets)`);
        } else if (rep.status === 'PARTIAL') {
          setCacheStatusLabel(`Partial Cache (${rep.cachedCount}/${rep.totalCount} assets)`);
        } else {
          setCacheStatusLabel(`Not Prepared (${rep.cachedCount}/${rep.totalCount} assets)`);
        }
      })
      .catch(() => {
        if (active) setCacheStatusLabel('Cache check unavailable in this browser');
      });
    return () => { active = false; };
  }, [open]);

  const pkg = useMemo(() => {
    const readsSnap = getDailyFirestoreReads(tenantId);
    return buildWhatsAppDiagnosticsPackage({
      diagnostics: diagnosticsInput ?? {
        activeProduct: 'RETAILFLOW',
        enabledProducts: ['RETAILFLOW'],
        planId: 'DEMO',
        planStatus: 'ACTIVE',
        enabledModules: [],
        lockedModules: [],
        offlineQueueSize: 0,
        isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        lang
      },
      cacheStatusLabel,
      quotaReadsToday: readsSnap.reads,
      quotaReadsLimit: readsSnap.limit || SPARK_DAILY_READ_LIMIT,
      vendorSupportPhone
    });
  }, [tenantId, diagnosticsInput, vendorSupportPhone, lang, cacheStatusLabel, open]);

  const handleCopyFull = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(pkg.fullReportText).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 3000);
  };

  return (
    <>
      <button
        type="button"
        data-testid="send-diagnostics-btn"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-700 font-extrabold text-white hover:bg-emerald-800 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
        }`}
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>{pText(lang, 'Send diagnostics', 'डायग्नोस्टिक्स भेजें')}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="send-diagnostics-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-emerald-300 bg-white p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-emerald-700 shrink-0" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {pText(lang, 'Send Support Diagnostics by WhatsApp', 'WhatsApp पर सपोर्ट डायग्नोस्टिक्स भेजें')}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    {pText(
                      lang,
                      `Includes version, plan, last sync, cache status, daily quota & last ${pkg.errorCountIncluded}/50 errors — zero personal data.`,
                      `इसमें वर्ज़न, प्लान, लास्ट sync, कैश, कोटा और पिछले ${pkg.errorCountIncluded}/50 एरर शामिल हैं — कोई निजी डेटा नहीं।`
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close diagnostics"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <pre
              data-testid="send-diagnostics-preview"
              className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap"
            >
              {pkg.fullReportText}
            </pre>

            <div className="flex flex-wrap gap-2">
              <a
                href={pkg.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="send-diagnostics-whatsapp-link"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{pText(lang, 'Send by WhatsApp', 'WhatsApp पर भेजें')}</span>
              </a>
              <button
                type="button"
                data-testid="send-diagnostics-copy-btn"
                onClick={handleCopyFull}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-slate-100"
              >
                {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? pText(lang, 'Copied!', 'कॉपी हो गया!') : pText(lang, 'Copy All', 'पूरा कॉपी करें')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
