import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  ShieldCheck,
  Wrench
} from 'lucide-react';
import { AppLanguage, UserProfile } from '../types/domain';
import { isOwnerLevelRole } from '../lib/rbac';
import {
  DataHealthCheckId,
  DataHealthFixAction,
  DataHealthInput,
  runDataHealthCheck
} from '../lib/dataHealthEngine';
import { biText } from '../lib/reports/reportTypes';
import { formatINR } from '../lib/indianFormat';

interface Props {
  user: UserProfile;
  isSuperAdmin?: boolean;
  lang: AppLanguage;
  data: DataHealthInput;
  onApplyFix?: (action: DataHealthFixAction) => Promise<void> | void;
  onBack?: () => void;
  onNotify: (msg: string) => void;
}

export const DataHealthCheckPanel: React.FC<Props> = ({
  user,
  isSuperAdmin = false,
  lang,
  data,
  onApplyFix,
  onBack,
  onNotify
}) => {
  const [selectedCheck, setSelectedCheck] = useState<'ALL' | DataHealthCheckId>('ALL');
  const [expandedExplainIds, setExpandedExplainIds] = useState<Record<string, boolean>>({});
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [recheckTick, setRecheckTick] = useState(0);

  const canViewHealth = isSuperAdmin || isOwnerLevelRole(user.role);

  const report = useMemo(
    () => runDataHealthCheck(data, lang),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, lang, recheckTick]
  );

  if (!canViewHealth) {
    return (
      <div
        data-testid="data-health-access-denied"
        className="rounded-2xl border border-rose-200 bg-white p-6 text-xs text-rose-700 shadow-sm space-y-2"
      >
        <p className="text-sm font-extrabold">
          {biText(lang, 'Owner Access Only — Data Health Check', 'सिर्फ़ Owner के लिए — Data Health जाँच')}
        </p>
        <p>
          {biText(
            lang,
            'Reconciliation checks across invoices, retailer ledgers, stock movements, claims and GST are restricted to Distributor Owner / Owner-Accountant.',
            'Bills, Ledger, Stock मूवमेंट, Claims और GST मिलान जाँच सिर्फ़ Owner / Owner-Accountant के लिए उपलब्ध है।'
          )}
        </p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            {biText(lang, 'Back to Reports Hub', 'Reports Hub पर वापस जाएँ')}
          </button>
        )}
      </div>
    );
  }

  const visibleMismatches =
    selectedCheck === 'ALL'
      ? report.mismatches
      : report.mismatches.filter((m) => m.checkId === selectedCheck);

  const toggleExplain = (id: string) => {
    setExpandedExplainIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunFix = async (mismatchId: string, action: DataHealthFixAction, entityLabel: string) => {
    if (!onApplyFix) return;
    setFixingId(mismatchId);
    try {
      await onApplyFix(action);
      setRecheckTick((v) => v + 1);
      onNotify(
        biText(
          lang,
          `Fixed reconciliation mismatch for ${entityLabel}.`,
          `${entityLabel} का मिलान अंतर ठीक हो गया।`
        )
      );
    } finally {
      setFixingId(null);
    }
  };

  return (
    <div data-testid="data-health-check-panel" className="min-w-0 max-w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              data-testid="data-health-back-btn"
              onClick={onBack}
              aria-label="Back to Reports Hub"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-slate-900">
              {biText(lang, 'Owner Data Health Check (5 Reconciliations)', 'Owner Data Health जाँच (5 मिलान टेस्ट)')}
            </h1>
            <p className="text-xs text-slate-500">
              {biText(
                lang,
                `Last checked (IST): ${report.checkedAtIst.slice(0, 16).replace('T', ' ')} • ${report.passedChecks}/${report.totalChecks} checks clean`,
                `आख़िरी जाँच (IST): ${report.checkedAtIst.slice(0, 16).replace('T', ' ')} • ${report.passedChecks}/${report.totalChecks} सही`
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="data-health-score-badge"
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
              report.totalMismatches === 0
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-amber-100 text-amber-950'
            }`}
          >
            {report.totalMismatches === 0
              ? biText(lang, '100% Reconciled', '100% सही मिलान')
              : biText(lang, `${report.healthScorePct}% • ${report.totalMismatches} Mismatch(es)`, `${report.healthScorePct}% • ${report.totalMismatches} अंतर मिले`)}
          </span>
          <button
            type="button"
            data-testid="data-health-recheck-btn"
            onClick={() => setRecheckTick((v) => v + 1)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{biText(lang, 'Re-check Now', 'फिर से जाँचें')}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {report.checks.map((chk) => {
          const isSelected = selectedCheck === chk.checkId;
          const isPass = chk.status === 'PASS';
          return (
            <button
              key={chk.checkId}
              type="button"
              data-testid={`health-check-card-${chk.checkId}`}
              onClick={() => setSelectedCheck((prev) => (prev === chk.checkId ? 'ALL' : chk.checkId))}
              className={`flex min-h-[104px] flex-col justify-between rounded-2xl border-2 p-3.5 text-left text-xs transition ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : isPass
                    ? 'border-emerald-200 bg-white hover:bg-emerald-50/40'
                    : 'border-amber-300 bg-amber-50/50 hover:bg-amber-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-extrabold text-slate-900 leading-snug">{chk.title}</p>
                {isPass ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{chk.subtitle}</p>
              <div className="mt-2 flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-[11px] font-semibold text-slate-600">
                  {chk.checkedCount} {biText(lang, 'checked', 'जाँचे')}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    isPass ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-600 text-white'
                  }`}
                >
                  {isPass
                    ? biText(lang, 'PASS', 'सही')
                    : `${chk.mismatchCount} ${biText(lang, 'issue(s)', 'अंतर')}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm sm:grid-cols-4">
        <div>
          <p className="text-[11px] text-slate-500">{biText(lang, 'Total Claimed', 'कुल Claim')}</p>
          <p className="font-extrabold text-slate-900">{formatINR(report.claimTotals.totalClaimed)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">{biText(lang, 'Settled', 'Settled')}</p>
          <p className="font-extrabold text-emerald-700">{formatINR(report.claimTotals.settledTotal)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">{biText(lang, 'Pending', 'बकाया (Pending)')}</p>
          <p className="font-extrabold text-amber-700">{formatINR(report.claimTotals.pendingTotal)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">{biText(lang, 'Rejected', 'Rejected')}</p>
          <p className="font-extrabold text-rose-700">{formatINR(report.claimTotals.rejectedTotal)}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            {selectedCheck === 'ALL'
              ? biText(lang, `Detected Mismatches (${visibleMismatches.length})`, `मिले हुए अंतर (${visibleMismatches.length})`)
              : biText(lang, `Filtered Mismatches (${visibleMismatches.length})`, `फ़िल्टर किए गए अंतर (${visibleMismatches.length})`)}
          </h2>
          {selectedCheck !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCheck('ALL')}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              {biText(lang, 'Show All Checks', 'सभी जाँच दिखाएँ')}
            </button>
          )}
        </div>

        {visibleMismatches.length === 0 ? (
          <div
            data-testid="data-health-all-clean"
            className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-900"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              {biText(
                lang,
                'All 5 reconciliation checks passed with zero mismatches. Your reports and ledgers are in sync!',
                'सभी 5 मिलान टेस्ट पास हो गए — कोई अंतर नहीं है। आपके reports और ledgers पूरी तरह मेल खाते हैं!'
              )}
            </span>
          </div>
        ) : (
          <div data-testid="data-health-mismatches-list" className="space-y-3">
            {visibleMismatches.map((m) => {
              const explained = Boolean(expandedExplainIds[m.id]);
              return (
                <div
                  key={m.id}
                  data-testid={`health-mismatch-${m.id}`}
                  className="rounded-xl border-2 border-amber-200 bg-amber-50/40 p-3.5 text-xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${m.severity === 'HIGH' ? 'bg-rose-600 text-white' : 'bg-amber-200 text-amber-950'}`}>
                          {m.severity}
                        </span>
                        <span className="font-extrabold text-slate-900">{m.entityLabel}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{m.summary}</p>
                      <div className="flex flex-wrap gap-3 pt-0.5 text-[11px] font-mono text-slate-600">
                        <span>{biText(lang, 'Expected:', 'अपेक्षित:')} <strong className="text-emerald-800">{m.expectedLabel}</strong></span>
                        <span>{biText(lang, 'Actual:', 'मौजूदा:')} <strong className="text-rose-800">{m.actualLabel}</strong></span>
                        <span>{biText(lang, 'Diff:', 'अंतर:')} <strong>{m.differenceLabel}</strong></span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {m.fixable && m.fixAction && onApplyFix && (
                        <button
                          type="button"
                          data-testid={`health-fix-btn-${m.id}`}
                          disabled={fixingId === m.id}
                          onClick={() => void handleRunFix(m.id, m.fixAction!, m.entityLabel)}
                          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Wrench className="h-4 w-4" />
                          <span>{fixingId === m.id ? biText(lang, 'Fixing...', 'ठीक कर रहे हैं...') : (m.fixLabel || biText(lang, 'Fix', 'ठीक करें'))}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`health-explain-btn-${m.id}`}
                        onClick={() => toggleExplain(m.id)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                      >
                        <HelpCircle className="h-4 w-4" />
                        <span>{explained ? biText(lang, 'Hide', 'छुपाएँ') : biText(lang, 'Explain', 'समझें')}</span>
                      </button>
                    </div>
                  </div>

                  {explained && (
                    <div
                      data-testid={`health-explain-box-${m.id}`}
                      className="rounded-xl border border-indigo-200 bg-white p-3 text-xs leading-relaxed text-slate-700"
                    >
                      {m.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
