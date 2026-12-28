import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Plus, XCircle } from 'lucide-react';
import {
  AppLanguage,
  PrincipalClaim,
  PrincipalClaimType,
  PrincipalCompany,
  UserProfile
} from '../types/domain';
import {
  calculateClaimAgeing,
  CLAIM_TYPES,
  getClaimTypeLabel,
  pickLabel,
  summarizeClaimsAgeing
} from '../lib/fieldForceEngine';
import { formatINR } from '../lib/indianFormat';
import { generateDocumentId } from '../lib/idGenerator';
import { hasPermission } from '../lib/rbac';
import { t } from '../lib/i18n';
import { NumericInput } from './NumericInput';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  activePrincipalId: string;
  principals: PrincipalCompany[];
  companyName: string;
  claims: PrincipalClaim[];
  setClaims: React.Dispatch<React.SetStateAction<PrincipalClaim[]>>;
  onSyncClaim?: (claim: PrincipalClaim) => void;
  onAudit: (action: string, entityType: string, entityId: string, summary: string) => void;
  onNotify: (msg: string) => void;
}

export const PrincipalClaimsModule: React.FC<Props> = ({
  user,
  lang,
  activePrincipalId,
  principals,
  companyName,
  claims,
  setClaims,
  onSyncClaim,
  onAudit,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const canApproveClaims = hasPermission(user, 'approve_principal_claims');
  const canRaiseClaim =
    user.role === 'distributor_owner' ||
    user.role === 'owner_accountant' ||
    user.role === 'sales_manager' ||
    user.role === 'accountant';

  const [showAllPrincipals, setShowAllPrincipals] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);

  const todayIso = getIstDateIso();
  const defaultExp = addDaysIst(todayIso, 21);

  const [claimPrincipalId, setClaimPrincipalId] = useState(activePrincipalId || principals[0]?.id || 'pr-demo-01');
  const [claimType, setClaimType] = useState<PrincipalClaimType>('SCHEME_REIMBURSEMENT');
  const [claimAmount, setClaimAmount] = useState<number>(5000);
  const [period, setPeriod] = useState<string>(todayIso.slice(0, 7));
  const [schemeRef, setSchemeRef] = useState<string>('');
  const [docNote, setDocNote] = useState<string>('');
  const [submittedDate, setSubmittedDate] = useState<string>(todayIso);
  const [expectedDate, setExpectedDate] = useState<string>(defaultExp);

  const [activeActionClaimId, setActiveActionClaimId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<'SETTLE' | 'REJECT' | null>(null);
  const [settledAmtInput, setSettledAmtInput] = useState<number>(0);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');

  const visibleClaims = showAllPrincipals
    ? claims
    : claims.filter((c) => c.principalId === activePrincipalId);

  const ageingSummary = summarizeClaimsAgeing(visibleClaims);

  const handleRaiseClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (claimAmount <= 0) return;
    const claim: PrincipalClaim = {
      id: generateDocumentId('clm'),
      claimNumber: `CLM/26-27/${String(claims.length + 1).padStart(3, '0')}`,
      principalId: claimPrincipalId || activePrincipalId || principals[0]?.id || 'pr-01',
      tenantId: user.tenantId,
      distributorName: companyName,
      type: claimType,
      amount: claimAmount,
      date: submittedDate || todayIso,
      submittedDate: submittedDate || todayIso,
      expectedDate: expectedDate || undefined,
      period: period.trim() || undefined,
      schemeReference: schemeRef.trim() || undefined,
      supportingDocNote: docNote.trim() || undefined,
      status: 'SUBMITTED',
      submittedBy: user.displayName
    };
    setClaims((prev) => [claim, ...prev]);
    onSyncClaim?.(claim);
    onAudit('CLAIM_SUBMITTED', 'principal_claim', claim.id, `Raised ${claim.claimNumber} (${getClaimTypeLabel(claim.type, 'en')}, ${formatINR(claim.amount)})`);
    setShowNewForm(false);
    setSchemeRef('');
    setDocNote('');
    onNotify(isHi ? `Claim ${claim.claimNumber} (${formatINR(claim.amount)}) दर्ज हो गया।` : `Raised claim ${claim.claimNumber} for ${formatINR(claim.amount)}.`);
  };

  const handleClaimAction = (
    claim: PrincipalClaim,
    status: 'VERIFIED' | 'APPROVED' | 'REJECTED' | 'SETTLED',
    extra?: { settledAmount?: number; rejectionReason?: string }
  ) => {
    const allowedNext: Record<string, string[]> = {
      SUBMITTED: ['VERIFIED', 'REJECTED'],
      VERIFIED: ['APPROVED', 'REJECTED'],
      APPROVED: ['SETTLED', 'REJECTED']
    };
    if (!canApproveClaims || !(allowedNext[claim.status] ?? []).includes(status)) return;
    const historyEntry = {
      status,
      actorName: user.displayName,
      actorRole: user.role,
      ...(extra?.rejectionReason ? { note: extra.rejectionReason } : {}),
      timestamp: new Date().toISOString()
    };
    const updated: PrincipalClaim = {
      ...claim,
      status,
      reviewedBy: status === 'VERIFIED' ? user.displayName : claim.reviewedBy,
      approvedBy: status === 'APPROVED' || status === 'SETTLED' ? user.displayName : claim.approvedBy,
      ...(status === 'SETTLED' && typeof extra?.settledAmount === 'number'
        ? { settledAmount: Math.min(claim.amount, Math.max(0, extra.settledAmount)) }
        : {}),
      ...(status === 'REJECTED' && extra?.rejectionReason?.trim()
        ? { rejectionReason: extra.rejectionReason.trim() }
        : {}),
      approvalHistory: [...(claim.approvalHistory ?? []), historyEntry]
    };
    setClaims((prev) => prev.map((c) => (c.id === claim.id ? updated : c)));
    onSyncClaim?.(updated);
    onAudit(
      `CLAIM_${status}`,
      'principal_claim',
      claim.id,
      `${claim.claimNumber} (${claim.distributorName}, ${formatINR(claim.amount)}) marked ${status}`
    );
    setActiveActionClaimId(null);
    setActionMode(null);
    setRejectionReasonInput('');
    onNotify(isHi ? `Claim ${claim.claimNumber} अब ${status} है।` : `Claim ${claim.claimNumber} marked ${status}.`);
  };

  return (
    <div data-testid="principal-claims-module" className="rounded-2xl bg-white p-4 shadow-sm space-y-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t(lang, 'ffClaimsTitle')} ({visibleClaims.length})</h2>
          <p className="text-xs text-slate-500">
            {isHi ? 'Scheme, Damage, Expiry, Freight व Display क्लेम और Ageing' : 'Scheme, Damage, Expiry, Freight & Display claims with live ageing'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAllPrincipals((v) => !v)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
          >
            {showAllPrincipals ? (isHi ? 'सभी Companies' : 'All Principals') : (isHi ? 'चुनी हुई Company' : 'Selected Principal')}
          </button>
          {canRaiseClaim && (
            <button
              type="button"
              data-testid="toggle-new-claim-btn"
              onClick={() => setShowNewForm((v) => !v)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> {t(lang, 'ffNewClaimBtn')}
            </button>
          )}
        </div>
      </div>

      <div data-testid="claims-ageing-summary" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5">
          <p className="text-[11px] font-semibold text-indigo-800">{isHi ? 'Open बकाया' : 'Open Claims'} ({ageingSummary.totalOpenCount})</p>
          <p className="text-sm font-extrabold text-indigo-950">{formatINR(ageingSummary.totalOpenAmount)}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5">
          <p className="text-[11px] font-semibold text-rose-800">Overdue</p>
          <p className="text-sm font-extrabold text-rose-950">{ageingSummary.overdueCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <p className="text-[11px] font-semibold text-slate-600">0–30d</p>
          <p className="text-sm font-extrabold text-slate-900">
            {formatINR(ageingSummary.buckets['0-15d'].amount + ageingSummary.buckets['16-30d'].amount)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
          <p className="text-[11px] font-semibold text-amber-800">31–60d / 60+d</p>
          <p className="text-sm font-extrabold text-amber-950">
            {formatINR(ageingSummary.buckets['31-60d'].amount + ageingSummary.buckets['60+d'].amount)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
          <p className="text-[11px] font-semibold text-emerald-800">Settled</p>
          <p className="text-sm font-extrabold text-emerald-950">{formatINR(ageingSummary.totalSettledAmount)}</p>
        </div>
      </div>

      {showNewForm && canRaiseClaim && (
        <form onSubmit={handleRaiseClaim} data-testid="new-claim-form" className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Principal Company</label>
              <select
                data-testid="claim-principal-select"
                value={claimPrincipalId}
                onChange={(e) => setClaimPrincipalId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {principals.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Claim Type *</label>
              <select
                data-testid="claim-type-select"
                aria-label="Claim Type"
                value={claimType}
                onChange={(e) => setClaimType(e.target.value as PrincipalClaimType)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
              >
                {CLAIM_TYPES.map((ct) => (
                  <option key={ct.code} value={ct.code}>{pickLabel(lang, ct)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Claim रकम (₹) *' : 'Claim Amount (₹) *'}</label>
              <NumericInput
                min={1}
                value={claimAmount}
                onChange={setClaimAmount}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'अवधि (Period)' : 'Period'}</label>
              <input
                type="text"
                data-testid="claim-period-input"
                aria-label="Claim Period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder="2026-12 / Q3"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Scheme Reference' : 'Scheme Ref'}</label>
              <input
                type="text"
                data-testid="claim-scheme-ref-input"
                aria-label="Scheme Reference"
                value={schemeRef}
                onChange={(e) => setSchemeRef(e.target.value)}
                placeholder="SCH/26-27/DEC"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Submitted तारीख' : 'Submitted Date'}</label>
              <input
                type="date"
                data-testid="claim-submitted-date-input"
                aria-label="Submitted Date"
                value={submittedDate}
                onChange={(e) => setSubmittedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{isHi ? 'Expected तारीख' : 'Expected Date'}</label>
              <input
                type="date"
                data-testid="claim-expected-date-input"
                aria-label="Expected Date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {isHi ? 'Supporting Document Note (फोटो / CN / LR नंबर)' : 'Supporting Document Note'}
            </label>
            <input
              type="text"
              data-testid="claim-doc-note-input"
              aria-label="Supporting Document Note"
              value={docNote}
              onChange={(e) => setDocNote(e.target.value)}
              placeholder={isHi ? 'जैसे: CN copy + display फोटो WhatsApp पर भेजे' : 'e.g. CN copy + shelf photos shared with ASM'}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
            />
          </div>

          <button
            type="submit"
            data-testid="submit-new-claim-btn"
            className="min-h-[48px] w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {isHi ? 'Claim Submit करें' : 'Submit Principal Claim'}
          </button>
        </form>
      )}

      {visibleClaims.length === 0 ? (
        <p className="text-xs text-slate-500">
          {isHi ? 'अभी कोई Claim दर्ज नहीं है।' : 'No claims found for this selection.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {visibleClaims.map((c) => {
            const ageing = calculateClaimAgeing(c);
            const principalName = principals.find((p) => p.id === c.principalId)?.name ?? c.principalId;
            return (
              <div
                key={c.id}
                data-testid={`claim-row-${c.id}`}
                className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">{c.claimNumber}</span>
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                        {getClaimTypeLabel(c.type, lang)}
                      </span>
                      {c.status !== 'SETTLED' && c.status !== 'REJECTED' && (
                        <span
                          data-testid={`claim-age-badge-${c.id}`}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            ageing.isOverdue
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ageing.isOverdue ? <AlertTriangle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {ageing.ageDays}d ({ageing.bucket}){ageing.isOverdue ? ` • ${ageing.overdueDays}d Overdue` : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600">
                      {principalName} {c.period ? `• ${isHi ? 'अवधि' : 'Period'}: ${c.period}` : ''} {c.schemeReference ? `• Ref: ${c.schemeReference}` : ''}
                    </p>
                    <p className="text-slate-600">
                      Submitted: {c.submittedDate ?? c.date}
                      {c.expectedDate ? ` • Expected: ${c.expectedDate}` : ''}
                      {' • '}
                      <strong>{formatINR(c.amount)}</strong>
                      {typeof c.settledAmount === 'number' ? ` • Settled: ${formatINR(c.settledAmount)}` : ''}
                    </p>
                    {c.supportingDocNote && (
                      <p className="text-[11px] text-slate-500">
                        {isHi ? 'Doc Note' : 'Supporting Note'}: {c.supportingDocNote}
                      </p>
                    )}
                    {c.rejectionReason && (
                      <p className="text-[11px] font-semibold text-rose-700">
                        {isHi ? 'Reject कारण' : 'Rejection Reason'}: {c.rejectionReason}
                      </p>
                    )}
                  </div>

                  {canApproveClaims && c.status !== 'SETTLED' && c.status !== 'REJECTED' ? (
                    <div className="flex flex-wrap gap-1.5">
                      {c.status === 'SUBMITTED' && (
                        <button
                          type="button"
                          onClick={() => handleClaimAction(c, 'VERIFIED')}
                          className="min-h-[44px] rounded-xl bg-indigo-50 px-3 py-2 font-bold text-indigo-700"
                        >
                          Verify
                        </button>
                      )}
                      {c.status === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleClaimAction(c, 'APPROVED')}
                          className="flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {c.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionClaimId(c.id);
                            setActionMode('SETTLE');
                            setSettledAmtInput(c.amount);
                          }}
                          className="min-h-[44px] rounded-xl bg-slate-900 px-3 py-2 font-bold text-white"
                        >
                          {isHi ? 'Settle करें' : 'Mark Settled'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveActionClaimId(c.id);
                          setActionMode('REJECT');
                          setRejectionReasonInput('');
                        }}
                        className="flex min-h-[44px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 font-bold text-white"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`rounded-xl px-3 py-1.5 font-bold ${
                        c.status === 'APPROVED' || c.status === 'SETTLED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {c.status}
                    </span>
                  )}
                </div>

                {activeActionClaimId === c.id && actionMode === 'SETTLE' && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
                    <NumericInput
                      min={0}
                      max={c.amount}
                      value={settledAmtInput}
                      onChange={setSettledAmtInput}
                      className="w-36 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base font-bold"
                    />
                    <button
                      type="button"
                      data-testid={`confirm-settle-claim-${c.id}`}
                      onClick={() => handleClaimAction(c, 'SETTLED', { settledAmount: settledAmtInput })}
                      className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      {isHi ? 'Settled Amount सेव करें' : 'Confirm Settled'}
                    </button>
                  </div>
                )}

                {activeActionClaimId === c.id && actionMode === 'REJECT' && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5">
                    <input
                      type="text"
                      value={rejectionReasonInput}
                      onChange={(e) => setRejectionReasonInput(e.target.value)}
                      placeholder={isHi ? 'Reject का कारण लिखें...' : 'Enter rejection reason...'}
                      className="min-w-[200px] flex-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-base"
                    />
                    <button
                      type="button"
                      data-testid={`confirm-reject-claim-${c.id}`}
                      onClick={() => handleClaimAction(c, 'REJECTED', { rejectionReason: rejectionReasonInput || 'Policy mismatch' })}
                      className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      {isHi ? 'Reject कन्फर्म करें' : 'Confirm Reject'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
