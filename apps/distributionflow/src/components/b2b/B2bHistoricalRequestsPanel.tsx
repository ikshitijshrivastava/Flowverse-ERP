import React, { useMemo, useState } from 'react';
import { Clock, FileText, History, Inbox, Send } from 'lucide-react';
import type {
  AppLanguage,
  B2bAuditLogEntry,
  B2bBusinessInvitation,
  B2bCommercialKycProfile,
  B2bInviteStatus
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';

interface Props {
  tenantId: string;
  invitations: readonly B2bBusinessInvitation[];
  auditLogs: readonly B2bAuditLogEntry[];
  lang: AppLanguage;
  onInspectKyc?: (title: string, kyc: B2bCommercialKycProfile, pendingInv?: B2bBusinessInvitation) => void;
}

type StatusFilter = 'ALL' | B2bInviteStatus;

export const B2bHistoricalRequestsPanel: React.FC<Props> = ({
  tenantId,
  invitations,
  auditLogs,
  lang,
  onInspectKyc
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const allRelevantInvites = useMemo(
    () =>
      [...invitations].sort((a, b) => (b.createdAtIst || '').localeCompare(a.createdAtIst || '')),
    [invitations]
  );

  const filteredInvites = useMemo(
    () => (statusFilter === 'ALL' ? allRelevantInvites : allRelevantInvites.filter((i) => i.status === statusFilter)),
    [allRelevantInvites, statusFilter]
  );

  const sortedAudits = useMemo(
    () => [...auditLogs].sort((a, b) => (b.timestampIst || '').localeCompare(a.timestampIst || '')),
    [auditLogs]
  );

  const statusTone = (status: B2bInviteStatus): string => {
    if (status === 'APPROVED') return 'bg-emerald-100 text-emerald-900';
    if (status === 'AWAITING_INITIATOR_APPROVAL') return 'bg-amber-100 text-amber-950';
    if (status === 'REJECTED' || status === 'CANCELLED' || status === 'EXPIRED') return 'bg-rose-100 text-rose-900';
    return 'bg-indigo-100 text-indigo-900';
  };

  return (
    <div data-testid="b2b-historical-requests-panel" className="min-w-0 max-w-full space-y-4 text-xs">
      {/* 1. All Historical Sent & Received Requests */}
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <History className="h-4 w-4 text-indigo-700 shrink-0" />
            <span>
              {b2bText(
                lang,
                `Historical Connection Requests & KYC Log (${allRelevantInvites.length})`,
                `सभी पुराने व नए कनेक्शन अनुरोध व KYC इतिहास (${allRelevantInvites.length})`
              )}
            </span>
          </h4>
          <div className="flex flex-wrap gap-1">
            {(['ALL', 'PENDING_INVITEE', 'AWAITING_INITIATOR_APPROVAL', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                data-testid={`b2b-hist-filter-${st}`}
                onClick={() => setStatusFilter(st)}
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[10px] font-extrabold transition ${
                  statusFilter === st
                    ? 'border-indigo-700 bg-indigo-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {st === 'ALL' ? b2bText(lang, 'All', 'सभी') : st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        {filteredInvites.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600">
            {b2bText(lang, 'No historical requests match this filter yet.', 'इस फ़िल्टर के लिए कोई अनुरोध इतिहास नहीं है।')}
          </p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
            {filteredInvites.map((inv) => {
              const isSentByMe = inv.initiatorTenantId === tenantId;
              return (
                <div
                  key={inv.inviteCode}
                  data-testid={`b2b-hist-row-${inv.inviteCode}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0 flex-1 space-y-1 break-words">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${isSentByMe ? 'bg-slate-200 text-slate-800' : 'bg-cyan-100 text-cyan-950'}`}>
                        {isSentByMe ? <Send className="h-3 w-3" /> : <Inbox className="h-3 w-3" />}
                        <span>{isSentByMe ? b2bText(lang, 'SENT', 'भेजा गया') : b2bText(lang, 'RECEIVED', 'प्राप्त हुआ')}</span>
                      </span>
                      <span className="font-mono font-extrabold text-slate-900">{inv.inviteCode}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusTone(inv.status)}`}>
                        {inv.status}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800">
                      {isSentByMe
                        ? `${inv.responderBusinessName || inv.targetBusinessNameHint || inv.targetEmailHint || b2bText(lang, 'Invited Business', 'आमंत्रित व्यवसाय')}`
                        : `${inv.initiatorBusinessName}`}
                      {inv.responderCity ? ` • ${inv.responderCity}` : inv.initiatorCity ? ` • ${inv.initiatorCity}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {b2bText(lang, 'Created:', 'बनाया:')} {inv.createdAtIst.slice(0, 16)} • {b2bText(lang, 'Valid till:', 'वैधता:')} {inv.expiresAtIso}
                      {inv.responderAcceptedAtIst ? ` • ${b2bText(lang, 'Accepted:', 'स्वीकार:')} ${inv.responderAcceptedAtIst.slice(0, 16)}` : ''}
                      {inv.initiatorApprovedAtIst ? ` • ${b2bText(lang, 'Approved:', 'मंज़ूर:')} ${inv.initiatorApprovedAtIst.slice(0, 16)}` : ''}
                    </p>
                    {inv.rejectionReason && (
                      <p className="text-[11px] font-bold text-rose-800">
                        {b2bText(lang, 'Reason:', 'कारण:')} {inv.rejectionReason}
                      </p>
                    )}
                  </div>
                  {inv.responderKyc && onInspectKyc && (
                    <button
                      type="button"
                      data-testid={`b2b-hist-kyc-${inv.inviteCode}`}
                      onClick={() =>
                        onInspectKyc(
                          `${inv.responderBusinessName || inv.inviteCode} — KYC`,
                          inv.responderKyc!,
                          isSentByMe && inv.status === 'AWAITING_INITIATOR_APPROVAL' ? inv : undefined
                        )
                      }
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1 font-extrabold text-indigo-900"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{b2bText(lang, `KYC (${inv.responderKyc.documents.length})`, `KYC (${inv.responderKyc.documents.length})`)}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Commercial Actions & Audit Trail */}
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Clock className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>
            {b2bText(
              lang,
              `Commercial Actions & Audit Trail (${sortedAudits.length})`,
              `कमर्शियल कार्यवाही व ऑडिट लॉग (${sortedAudits.length})`
            )}
          </span>
        </h4>
        {sortedAudits.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600">
            {b2bText(lang, 'No commercial actions recorded yet. Approvals, terms changes, invoices & settlements appear here automatically.', 'अभी कोई कमर्शियल कार्यवाही दर्ज नहीं है।')}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
            {sortedAudits.map((log) => (
              <div key={log.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 break-words">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-800">{log.action}</span>
                  <span className="text-[10px] font-semibold text-slate-500">{(log.timestampIst || '').slice(0, 16)} • {log.actorName}</span>
                </div>
                <p className="mt-1 text-[11px] font-semibold text-slate-800">{log.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
