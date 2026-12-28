import React, { useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Download, History, Settings, ShieldAlert, XCircle
} from 'lucide-react';
import { AppLanguage, ExceptionRecord, ExceptionType, UserProfile } from '../types/domain';
import { t } from '../lib/i18n';
import {
  ALL_EXCEPTION_TYPES,
  buildExceptionsCsv,
  EXCEPTION_META,
  filterExceptions
} from '../lib/exceptionEngine';
import { formatINR } from '../lib/indianFormat';
import { formatHistoryWindowLabel, formatLoadOlderButtonLabel } from '../lib/sparkQuotaEngine';
import { computeMonthlyOwnerExceptionSummary } from '../lib/selfHealingEngine';
import { getIstMonthIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  exceptions: ExceptionRecord[];
  historyWindowDays?: number | null;
  onLoadOlderHistory?: () => void;
  onApproveException: (record: ExceptionRecord) => void;
  onRejectException: (record: ExceptionRecord) => void;
  onToggleResolved: (record: ExceptionRecord) => void;
  onOpenSettings?: () => void;
  onNotify: (msg: string) => void;
}

export const ExceptionsRegisterPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  exceptions,
  historyWindowDays = 90,
  onLoadOlderHistory,
  onApproveException,
  onRejectException,
  onToggleResolved,
  onOpenSettings,
  onNotify
}) => {
  const [filterType, setFilterType] = useState<ExceptionType | 'ALL'>('ALL');
  const [filterUser, setFilterUser] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [unresolvedOnly, setUnresolvedOnly] = useState<boolean>(false);

  const isOwner = user.role === 'distributor_owner' || user.role === 'owner_accountant';
  const filtered = filterExceptions(exceptions, {
    type: filterType,
    userQuery: filterUser,
    month: filterMonth || undefined,
    unresolvedOnly
  });

  const summaryMonth = filterMonth || getIstMonthIso();
  const monthlySummary = computeMonthlyOwnerExceptionSummary(exceptions, summaryMonth);
  const pendingApprovalCount = exceptions.filter((e) => e.status === 'PENDING_APPROVAL').length;
  const unresolvedCount = exceptions.filter((e) => !e.resolved).length;
  const approvedCount = exceptions.filter((e) => e.status === 'APPROVED').length;

  const handleExportMonthlyCsv = () => {
    const csv = buildExceptionsCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exceptions-register-${filterMonth || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filtered.length} exception record(s) to CSV (${filterMonth || 'All Months'}).`);
  };

  const olderLabel = formatLoadOlderButtonLabel(historyWindowDays);

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-slate-500">Total Exceptions</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{exceptions.length}</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="text-amber-800">Pending Owner Approval</p>
          <p className="mt-1 text-2xl font-bold text-amber-900">{pendingApprovalCount}</p>
        </div>
        <div className="rounded-2xl bg-rose-50 p-4 shadow-sm">
          <p className="text-rose-700">Unresolved Items</p>
          <p className="mt-1 text-2xl font-bold text-rose-800">{unresolvedCount}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
          <p className="text-emerald-700">Approved Overrides</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{approvedCount}</p>
        </div>
      </div>

      {/* Monthly Owner Summary: Top 5 Exception Reasons & Top 5 Users */}
      {(isOwner || user.role === 'accountant') && (
        <div
          data-testid="monthly-owner-exception-summary"
          className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {t(lang, 'monthlyOwnerSummaryTitle')} ({monthlySummary.month})
              </h2>
              <p className="text-[11px] text-slate-500">
                {monthlySummary.totalCount} exception(s) in {monthlySummary.month} • {monthlySummary.resolvedCount} resolved • {monthlySummary.unresolvedCount} unresolved
              </p>
            </div>
          </div>

          {monthlySummary.totalCount === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-slate-500">
              No exceptions recorded in {monthlySummary.month}. Change the Month filter below to inspect another month.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="font-bold text-slate-800">{t(lang, 'topReasonsHeading')}</p>
                {monthlySummary.topReasons.map((r, idx) => (
                  <div key={r.reason} className="space-y-1">
                    <div className="flex justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-slate-700">
                        {idx + 1}. {r.reason}
                      </span>
                      <span className="shrink-0 font-bold text-indigo-700">
                        {r.count} ({r.percent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(8, r.percent)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="font-bold text-slate-800">{t(lang, 'topUsersHeading')}</p>
                {monthlySummary.topUsers.map((u, idx) => (
                  <div
                    key={`${u.userName}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {idx + 1}. {u.userName}
                      </p>
                      <p className="text-[10px] text-slate-500">{u.role}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {u.count} total
                      </span>
                      {u.unresolvedCount > 0 && (
                        <span className="ml-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          {u.unresolvedCount} open
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {t(lang, 'excRegisterTitle')} ({filtered.length}) • {formatHistoryWindowLabel(historyWindowDays)}
              </h2>
              <p className="text-[11px] text-slate-500">
                Every &ldquo;Proceed with Exception&rdquo; override and Owner approval request is tracked permanently here.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onLoadOlderHistory && olderLabel && (
              <button
                type="button"
                onClick={onLoadOlderHistory}
                className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200"
              >
                <History className="h-3.5 w-3.5" /> {olderLabel}
              </button>
            )}
            {isOwner && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Settings className="h-3.5 w-3.5" /> Exception Rules
              </button>
            )}
            <button
              type="button"
              onClick={handleExportMonthlyCsv}
              className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
            >
              <Download className="h-4 w-4" /> {t(lang, 'excExportCsv')}
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block font-medium text-slate-600">Exception Type</label>
            <select
              aria-label="Filter by Exception Type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as ExceptionType | 'ALL')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-medium"
            >
              <option value="ALL">All 8 Exception Types</option>
              {ALL_EXCEPTION_TYPES.map((t) => (
                <option key={t} value={t}>{EXCEPTION_META[t].label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-600">User / Reference</label>
            <input
              type="text"
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              placeholder="Filter by staff name or party..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-600">Month (Clear for All)</label>
            <div className="flex gap-1.5">
              <input
                type="month"
                aria-label="Filter by Month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              {filterMonth && (
                <button
                  type="button"
                  onClick={() => setFilterMonth('')}
                  className="rounded-xl bg-slate-100 px-2.5 py-2 font-semibold text-slate-600 hover:bg-slate-200"
                >
                  All
                </button>
              )}
            </div>
          </div>
          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={unresolvedOnly}
                onChange={(e) => setUnresolvedOnly(e.target.checked)}
              />
              Unresolved Only
            </label>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
            No exception records match your current filters.
          </div>
        ) : (
          filtered.map((rec) => {
            const meta = EXCEPTION_META[rec.type];
            return (
              <div
                key={rec.id}
                data-testid={`exception-row-${rec.id}`}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                  rec.status === 'PENDING_APPROVAL'
                    ? 'border-amber-200 bg-amber-50/40'
                    : rec.status === 'REJECTED'
                      ? 'border-rose-200 bg-rose-50/30'
                      : 'border-slate-100'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                      <AlertTriangle className="h-3 w-3" /> {meta?.shortLabel ?? rec.type}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        rec.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : rec.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {rec.status === 'PENDING_APPROVAL' ? 'PENDING OWNER APPROVAL' : rec.status}
                    </span>
                    {rec.resolved && (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        RESOLVED
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">{rec.date}</span>
                  </div>
                  <p className="font-bold text-slate-900">
                    {rec.title}
                    {rec.entityReference ? ` — ${rec.entityReference}` : ''}
                    {typeof rec.amountINR === 'number' && rec.amountINR > 0 ? ` (${formatINR(rec.amountINR)})` : ''}
                  </p>
                  <p className="text-slate-600">{rec.problemSummary}</p>
                  <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800">
                    Reason: &ldquo;{rec.reason}&rdquo;
                  </p>
                  <p className="text-[11px] text-slate-500">
                    By <strong>{rec.requestedBy}</strong> ({rec.requestedByRole})
                    {rec.approvedBy ? ` • Approved by ${rec.approvedBy}` : ''}
                  </p>
                  {rec.reviewNote && (
                    <p className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                      Resolution: {rec.reviewNote}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {isOwner && rec.status === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onApproveException(rec)}
                        className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" /> {t(lang, 'excApprove1Tap')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectException(rec)}
                        className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 font-bold text-white hover:bg-rose-700"
                      >
                        <XCircle className="h-4 w-4" /> {t(lang, 'excReject')}
                      </button>
                    </>
                  )}
                  {(isOwner || user.role === 'accountant') && rec.status !== 'PENDING_APPROVAL' && (
                    <button
                      type="button"
                      onClick={() => onToggleResolved(rec)}
                      className={`rounded-xl border px-3 py-2 font-semibold ${
                        rec.resolved
                          ? 'border-slate-200 bg-slate-100 text-slate-700'
                          : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      }`}
                    >
                      {rec.resolved ? 'Reopen' : 'Mark Resolved'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
