import React from 'react';
import { History } from 'lucide-react';
import { AppLanguage, AuditLog, UserProfile } from '../types/domain';
import { hasPermission } from '../lib/rbac';
import { t } from '../lib/i18n';
import { formatHistoryWindowLabel, formatLoadOlderButtonLabel } from '../lib/sparkQuotaEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  auditLogs: AuditLog[];
  liveCloud: boolean;
  recordLimit: number;
  historyWindowDays: number | null;
  onLoadMoreRecords: () => void;
  onLoadOlderHistory: () => void;
}

export const AuditTrailPanel: React.FC<Props> = ({
  user,
  lang,
  auditLogs,
  liveCloud,
  recordLimit,
  historyWindowDays,
  onLoadMoreRecords,
  onLoadOlderHistory
}) => {
  const olderLabel = formatLoadOlderButtonLabel(historyWindowDays);

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900">
            Append-Only Audit Trail ({auditLogs.length}) • {formatHistoryWindowLabel(historyWindowDays)}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">{t(lang, 'auditHonestyBanner')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {olderLabel && (
            <button
              type="button"
              onClick={onLoadOlderHistory}
              className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <History className="h-3.5 w-3.5" /> {olderLabel}
            </button>
          )}
          {liveCloud && auditLogs.length >= recordLimit && (
            <button
              type="button"
              onClick={onLoadMoreRecords}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              Load More (+250)
            </button>
          )}
        </div>
      </div>

      {!hasPermission(user, 'view_audit_logs') ? (
        <p className="text-sm text-rose-600">Access Denied: Only Distributor Owners &amp; Accountants can view audit logs.</p>
      ) : (
        auditLogs.map((log) => (
          <div key={log.id} className="rounded-xl border border-slate-100 p-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-800">
                {log.action}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                  {log.verificationSource === 'SERVER_VERIFIED' ? 'Server Verified' : 'Client Session + Server Time'}
                </span>
              </span>
              <span className="shrink-0 text-xs text-slate-400">{new Date(log.createdAt).toLocaleString('en-IN')}</span>
            </div>
            <p className="text-slate-600">{log.summary}</p>
          </div>
        ))
      )}
    </div>
  );
};
