import React, { useState } from 'react';
import { Users, KeyRound, Copy, Ban, CheckCircle2, Plus, UserCheck, UserX } from 'lucide-react';
import {
  BranchWarehouse,
  StaffInviteRole,
  TenantInvite,
  UserProfile,
  UserRole
} from '../types/domain';
import { ALLOWED_STAFF_INVITE_ROLES, generateInviteCode } from '../lib/teamCompanyEngine';
import { hasPermission, ROLE_LABELS } from '../lib/rbac';
import { NumericInput } from './NumericInput';

interface Props {
  user: UserProfile;
  companyName: string;
  branches: BranchWarehouse[];
  teamMembers: UserProfile[];
  invites: TenantInvite[];
  maxUsersAllowed?: number;
  onCreateInvite: (invite: TenantInvite) => Promise<void>;
  onRevokeInvite: (code: string) => Promise<void>;
  onUpdateMember?: (member: UserProfile) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const TeamManagementPanel: React.FC<Props> = ({
  user,
  companyName,
  branches,
  teamMembers,
  invites,
  maxUsersAllowed = 50,
  onCreateInvite,
  onRevokeInvite,
  onUpdateMember,
  onNotify
}) => {
  const [role, setRole] = useState<StaffInviteRole>('sales_rep');
  const [branchId, setBranchId] = useState<string>(branches[0]?.id ?? 'br-hq-01');
  const [expiryDays, setExpiryDays] = useState<number>(7);
  const [creating, setCreating] = useState(false);
  const [confirmSuspendMember, setConfirmSuspendMember] = useState<UserProfile | null>(null);

  if (!hasPermission(user, 'manage_team')) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-rose-600 shadow-sm">
        Access Denied: Only the <strong>Distributor Owner</strong> can generate Staff Invite Codes and control team access.
      </div>
    );
  }

  const activeUsersCount = teamMembers.filter((m) => m.active).length;
  const seatLimitReached = activeUsersCount >= maxUsersAllowed;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (seatLimitReached) {
      onNotify(`User seat limit reached (${activeUsersCount}/${maxUsersAllowed}). Upgrade your subscription plan to add more staff.`);
      return;
    }
    setCreating(true);
    try {
      const code = generateInviteCode('DF');
      const now = new Date();
      const exp = new Date(now.getTime() + Math.max(1, expiryDays) * 24 * 60 * 60 * 1000);
      const invite: TenantInvite = {
        id: code,
        code,
        tenantId: user.tenantId,
        companyName,
        role,
        branchIds: [branchId || (branches[0]?.id ?? 'br-hq-01')],
        active: true,
        createdBy: user.displayName,
        createdAt: now.toISOString(),
        expiresAt: exp.toISOString(),
        expiresAtMs: exp.getTime()
      };
      await onCreateInvite(invite);
      onNotify(`Invite code ${code} created for ${ROLE_LABELS[role]}. Share it with your staff member to sign up.`);
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      onNotify(`Copied invite code ${code} to clipboard.`);
    }
  };

  const executeMemberToggle = (member: UserProfile) => {
    if (!onUpdateMember || member.uid === user.uid) return;
    const next: UserProfile = { ...member, active: !member.active };
    void onUpdateMember(next);
    onNotify(
      next.active
        ? `Reactivated ${member.displayName} (${ROLE_LABELS[member.role]}).`
        : `Suspended ${member.displayName}. Access is now blocked and can be reactivated anytime.`
    );
  };

  const handleToggleMemberActive = (member: UserProfile) => {
    if (!onUpdateMember || member.uid === user.uid) return;
    if (member.active) {
      setConfirmSuspendMember(member);
      return;
    }
    executeMemberToggle(member);
  };

  const handleRoleUpdate = (member: UserProfile, newRole: UserRole) => {
    if (!onUpdateMember || member.uid === user.uid) return;
    const next: UserProfile = { ...member, role: newRole };
    void onUpdateMember(next);
    onNotify(`Updated ${member.displayName}'s role to ${ROLE_LABELS[newRole]}.`);
  };

  return (
    <div className="space-y-6">
      {/* Generate Invite Form */}
      <form onSubmit={(e) => void handleGenerate(e)} className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Generate Role-Locked Staff Invite Code</h2>
              <p className="text-xs text-slate-500">
                Staff enter this code on Sign-Up to join <strong>{companyName}</strong> with locked permissions.
              </p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${seatLimitReached ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>
            Active Seats: {activeUsersCount} / {maxUsersAllowed}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-600">Assigned Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffInviteRole)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-medium"
            >
              {ALLOWED_STAFF_INVITE_ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-600">Assigned Branch / Warehouse</label>
            <select
              value={branchId || branches[0]?.id || ''}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            >
              {branches.length > 0 ? (
                branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))
              ) : (
                <option value="br-hq-01">Main Warehouse (HQ-01)</option>
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-600">Valid For (Days)</label>
            <NumericInput
              min={1}
              max={30}
              value={expiryDays}
              onChange={setExpiryDays}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-semibold"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={creating || seatLimitReached}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {seatLimitReached
            ? 'Seat Quota Reached — Upgrade Plan'
            : creating
              ? 'Generating...'
              : 'Create Staff Invite Code'}
        </button>
      </form>

      {/* Active & Past Invites */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="font-semibold text-slate-900">Invite Codes ({invites.length})</h2>
        {invites.length === 0 ? (
          <p className="text-xs text-slate-500">No invite codes created yet.</p>
        ) : (
          <div className="space-y-2.5">
            {invites.map((inv) => (
              <div key={inv.code} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-sm font-bold text-indigo-800">
                      {inv.code}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {ROLE_LABELS[inv.role]}
                    </span>
                    {inv.active ? (
                      <span className="flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Active
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-400">
                        {inv.usedByEmail ? `Redeemed by ${inv.usedByEmail}` : 'Revoked'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Expires: {new Date(inv.expiresAt).toLocaleDateString('en-IN')} • Created by {inv.createdBy}
                  </p>
                </div>
                {inv.active && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(inv.code)}
                      className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                    <button
                      onClick={() => void onRevokeInvite(inv.code)}
                      className="flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Ban className="h-3.5 w-3.5" /> Revoke
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Team Directory with In-App Suspend/Reactivate & Role Control */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <Users className="h-4 w-4 text-indigo-600" /> Team Access Control ({teamMembers.length})
        </h2>
        <div className="space-y-2">
          {teamMembers.map((m) => {
            const isSelf = m.uid === user.uid;
            return (
              <div key={m.uid} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{m.displayName}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${m.active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {m.active ? 'ACTIVE' : 'SUSPENDED'}
                    </span>
                  </div>
                  <p className="text-slate-500">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {isSelf || !onUpdateMember ? (
                    <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">
                      {ROLE_LABELS[m.role]} {isSelf ? '(You)' : ''}
                    </span>
                  ) : (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleUpdate(m, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700"
                      >
                        {ALLOWED_STAFF_INVITE_ROLES.map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleToggleMemberActive(m)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                          m.active
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {m.active ? <><UserX className="h-3.5 w-3.5" /> Suspend</> : <><UserCheck className="h-3.5 w-3.5" /> Reactivate</>}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {confirmSuspendMember && (
        <div role="dialog" aria-modal="true" data-testid="team-suspend-confirm-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-rose-900">Suspend {confirmSuspendMember.displayName}?</h3>
            <p className="text-sm text-slate-700">
              Their login access will be blocked immediately. You can tap <strong>Reactivate</strong> later anytime — past bills remain safely preserved.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSuspendMember(null)}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="team-suspend-confirm-btn"
                onClick={() => { executeMemberToggle(confirmSuspendMember); setConfirmSuspendMember(null); }}
                className="min-h-[48px] rounded-xl bg-rose-700 px-4 py-2 font-extrabold text-white"
              >
                Confirm Suspend
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
