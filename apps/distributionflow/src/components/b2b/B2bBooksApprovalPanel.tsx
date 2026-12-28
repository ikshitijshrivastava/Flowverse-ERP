import React, { useEffect, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Clock } from 'lucide-react';
import type {
  AppLanguage,
  B2bBooksApprovalEntry,
  B2bDataMode,
  B2bLinkedInvoice,
  B2bPartyRole,
  B2bPaymentSettlement,
  UserProfile
} from '../../types/domain';
import { b2bText } from '../../lib/b2bCommerceConnectionsEngine';
import {
  approveB2bBooksEntry,
  loadLocalB2bBooksApprovals,
  saveLocalB2bBooksApprovals,
  syncPendingBooksApprovalsFromB2bFinance
} from '../../lib/b2bWorkflowEnhancementsEngine';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  role: B2bPartyRole;
  user: UserProfile;
  dataMode: B2bDataMode;
  invoices: readonly B2bLinkedInvoice[];
  payments: readonly B2bPaymentSettlement[];
  lang: AppLanguage;
  onNotify: (msg: string) => void;
}

export const B2bBooksApprovalPanel: React.FC<Props> = ({
  role,
  user,
  dataMode,
  invoices,
  payments,
  lang,
  onNotify
}) => {
  const [entries, setEntries] = useState<B2bBooksApprovalEntry[]>(() =>
    loadLocalB2bBooksApprovals(dataMode, user.tenantId, role)
  );

  useEffect(() => {
    setEntries((prev) => {
      const synced = syncPendingBooksApprovalsFromB2bFinance({
        tenantId: user.tenantId,
        role,
        dataMode,
        invoices,
        payments,
        existing: prev
      });
      saveLocalB2bBooksApprovals(dataMode, user.tenantId, role, synced);
      return synced;
    });
  }, [user.tenantId, role, dataMode, invoices, payments]);

  const pendingCount = entries.filter((e) => e.status === 'PENDING_BOOKS_APPROVAL').length;
  const postedCount = entries.filter((e) => e.status === 'POSTED_TO_BOOKS').length;

  const handleApprove = (entry: B2bBooksApprovalEntry) => {
    const next = approveB2bBooksEntry(entries, entry.id, user.displayName || 'Accountant');
    setEntries(next);
    saveLocalB2bBooksApprovals(dataMode, user.tenantId, role, next);
    onNotify(
      b2bText(
        lang,
        `Approved & posted ${entry.sourceDocNumber} (${formatINR(entry.amountINR)}) to Books of Account.`,
        `${entry.sourceDocNumber} (${formatINR(entry.amountINR)}) बही-खाते में पोस्ट हो गया।`
      )
    );
  };

  return (
    <div data-testid="b2b-books-approval-panel" className="rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <BookOpenCheck className="h-4 w-4 text-amber-700" />
            <span>
              {b2bText(
                lang,
                `Quick Books-of-Account Approval (${pendingCount} Pending • ${postedCount} Posted)`,
                `बही-खाता त्वरित मंज़ूरी (${pendingCount} बाकी • ${postedCount} पोस्ट)`
              )}
            </span>
          </h4>
          <p className="text-[11px] text-slate-500">
            {b2bText(
              lang,
              'Review B2B invoices & payments and approve with 1 tap to post balanced Debit/Credit entries into your books of account.',
              'B2B बिल और भुगतान जांचें और 1 टैप में अपने बही-खाते (डेबिट/क्रेडिट) में पोस्ट करें।'
            )}
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-500">
          {b2bText(lang, 'No B2B accounting entries queued yet.', 'अभी बही-खाते में कोई B2B प्रविष्टि बाकी नहीं है।')}
        </p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {entries.map((entry) => (
            <div
              key={entry.id}
              data-testid={`b2b-books-entry-${entry.sourceDocId}`}
              data-books-status={entry.status}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                entry.status === 'POSTED_TO_BOOKS'
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-amber-200 bg-amber-50/40'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-extrabold text-slate-900">
                  {entry.sourceDocNumber} • {entry.counterpartyName} — {formatINR(entry.amountINR)}
                </p>
                <p className="text-[10px] font-semibold text-slate-600">
                  {`Dr: ${entry.debitAccountLabel}  |  Cr: ${entry.creditAccountLabel}`}
                </p>
                {entry.approvedAtIst && (
                  <p className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                    <Clock className="h-3 w-3" />
                    <span>
                      {b2bText(
                        lang,
                        `Posted by ${entry.approvedByName} (${entry.approvedAtIst.replace('T', ' ').slice(0, 16)} IST)`,
                        `${entry.approvedByName} द्वारा पोस्ट (${entry.approvedAtIst.replace('T', ' ').slice(0, 16)} IST)`
                      )}
                    </span>
                  </p>
                )}
              </div>
              {entry.status === 'PENDING_BOOKS_APPROVAL' ? (
                <button
                  type="button"
                  data-testid={`b2b-approve-books-btn-${entry.sourceDocId}`}
                  onClick={() => handleApprove(entry)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 font-extrabold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{b2bText(lang, 'Approve & Post to Books', 'मंज़ूर कर खाते में लिखें')}</span>
                </button>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-900">
                  {b2bText(lang, 'POSTED TO BOOKS', 'खाते में दर्ज')}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
