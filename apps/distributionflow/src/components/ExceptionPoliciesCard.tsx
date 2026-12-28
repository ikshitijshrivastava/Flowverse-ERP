import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, ShieldAlert } from 'lucide-react';
import {
  AppLanguage,
  ExceptionPolicyMap,
  ExceptionPolicyMode,
  ExceptionType,
  UserProfile
} from '../types/domain';
import { ALL_EXCEPTION_TYPES, EXCEPTION_META } from '../lib/exceptionEngine';
import { t } from '../lib/i18n';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  policies: ExceptionPolicyMap;
  onSavePolicies: (next: ExceptionPolicyMap) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

const MODES: Array<{ value: ExceptionPolicyMode; label: string; activeCls: string }> = [
  { value: 'ALLOWED', label: 'Allowed', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'NEEDS_APPROVAL', label: 'Needs Approval', activeCls: 'bg-amber-600 text-white border-amber-600' },
  { value: 'BLOCKED', label: 'Blocked', activeCls: 'bg-rose-600 text-white border-rose-600' }
];

export const ExceptionPoliciesCard: React.FC<Props> = ({
  user,
  lang = 'en',
  policies,
  onSavePolicies,
  onNotify
}) => {
  const [draft, setDraft] = useState<ExceptionPolicyMap>(policies);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const isOwner = user.role === 'distributor_owner' || user.role === 'owner_accountant';

  useEffect(() => {
    setDraft(policies);
  }, [policies]);

  const handleSetMode = (type: ExceptionType, mode: ExceptionPolicyMode) => {
    if (!isOwner) return;
    setDraft((prev) => ({ ...prev, [type]: mode }));
    setSavedFlag(false);
  };

  const handleSave = async () => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      await onSavePolicies(draft);
      setSavedFlag(true);
      onNotify('Exception approval policies saved for all staff.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-amber-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t(lang, 'excRulesTitle')}</h2>
            <p className="text-[11px] text-slate-500">
              Switch each exception type between Allowed, Needs Approval (1-tap Owner approval), or Blocked. As Owner, you can always self-approve with a mandatory reason.
            </p>
          </div>
        </div>
        {savedFlag && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {ALL_EXCEPTION_TYPES.map((type) => {
          const meta = EXCEPTION_META[type];
          const current = draft[type];
          return (
            <div
              key={type}
              data-testid={`policy-row-${type}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900">{meta.label}</p>
                <p className="text-[11px] text-slate-500">{meta.description}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    disabled={!isOwner}
                    onClick={() => handleSetMode(type, m.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-60 ${
                      current === m.value
                        ? m.activeCls
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m.value === 'ALLOWED' ? t(lang, 'excAllowed') : m.value === 'NEEDS_APPROVAL' ? t(lang, 'excNeedsApproval') : t(lang, 'excBlocked')}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {isOwner ? (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving Rules...' : 'Save Exception Rules'}
          </button>
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
          Read-only view: Only the Distributor Owner can change Allowed / Needs Approval / Blocked exception rules.
        </p>
      )}
    </div>
  );
};
