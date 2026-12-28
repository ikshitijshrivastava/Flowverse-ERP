import React, { useEffect, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  Archive,
  Copy,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  Layers,
  PackagePlus,
  Plus,
  Save,
  ShieldCheck
} from 'lucide-react';
import {
  AddonPackDefinition,
  AppLanguage,
  CustomPlanRecord,
  SuiteProductId,
  TenantEntitlementQuotas,
  PlanLifecycleStatus,
  PlanVisibility,
  SaasFeatureFlag,
  UserProfile,
  VendorChangeLog,
  VendorRole
} from '../types/domain';
import { ALL_FEATURE_FLAGS } from '../lib/ownerConsoleEngine';
import { SUITE_QUOTA_DEFS, SuiteQuotaKey } from '../lib/vendorSuiteEngine';
import {
  bumpPlanVersionOnEdit,
  cloneCustomPlan,
  createVendorChangeLog,
  formatQuotaLimit,
  vText
} from '../lib/vendorUpgradeEngine';
import { formatINR } from '../lib/indianFormat';
import { generateDocumentId } from '../lib/idGenerator';
import { NumericInput } from './NumericInput';

interface Props {
  user: UserProfile;
  vendorRole: VendorRole;
  lang: AppLanguage;
  canEdit: boolean;
  plans: CustomPlanRecord[];
  addons: AddonPackDefinition[];
  onSaveCatalog: (nextPlans: CustomPlanRecord[], nextAddons: AddonPackDefinition[], log?: VendorChangeLog) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

const QUOTA_FIELDS: ReadonlyArray<{
  key: keyof Pick<
    CustomPlanRecord,
    | 'maxUsers'
    | 'maxWarehouses'
    | 'maxMonthlyInvoices'
    | 'maxSavedReports'
    | 'maxScheduledReports'
    | 'maxReportExportsPerMonth'
    | 'maxFieldStaffUsers'
  >;
  en: string;
  hinglish: string;
}> = [
  { key: 'maxUsers', en: 'Users', hinglish: 'Users' },
  { key: 'maxFieldStaffUsers', en: 'Field Staff (FOS)', hinglish: 'Field Staff (FOS)' },
  { key: 'maxWarehouses', en: 'Warehouses', hinglish: 'गोदाम (Warehouses)' },
  { key: 'maxMonthlyInvoices', en: 'Monthly Invoices', hinglish: 'मासिक Bills' },
  { key: 'maxSavedReports', en: 'Saved Reports', hinglish: 'Saved Reports' },
  { key: 'maxScheduledReports', en: 'Scheduled Reports', hinglish: 'Scheduled Reports' },
  { key: 'maxReportExportsPerMonth', en: 'Exports / Month', hinglish: 'Exports / माह' }
];

export const VendorPlanDesignerPro: React.FC<Props> = ({
  user,
  vendorRole,
  lang,
  canEdit,
  plans,
  addons,
  onSaveCatalog,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0]?.planId ?? 'GROWTH');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newPlanId, setNewPlanId] = useState('');
  const [newPlanName, setNewPlanName] = useState('');
  const [changeReason, setChangeReason] = useState('');

  const [showAddonForm, setShowAddonForm] = useState(false);
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonCat, setAddonCat] = useState<AddonPackDefinition['category']>('REPORTS');
  const [addonMonthly, setAddonMonthly] = useState(499);
  const [addonYearly, setAddonYearly] = useState(4990);

  const selectedPlan = plans.find((p) => p.planId === selectedPlanId) ?? plans[0];
  const [renameDraft, setRenameDraft] = useState<string>(selectedPlan?.name ?? '');
  useEffect(() => {
    setRenameDraft(selectedPlan?.name ?? '');
  }, [selectedPlan?.planId, selectedPlan?.name]);

  const handleCreateOrClonePlan = async (sourcePlan: CustomPlanRecord, isClone: boolean) => {
    if (!canEdit) return;
    const idVal = newPlanId.trim() || `${sourcePlan.planId}_CUSTOM_${plans.length + 1}`;
    const nameVal = newPlanName.trim() || (isClone ? `${sourcePlan.name} (Clone)` : `Custom Plan ${plans.length + 1}`);
    const created = cloneCustomPlan(sourcePlan, idVal, nameVal, user.displayName);
    const nextPlans = [...plans, created];
    const log = createVendorChangeLog({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      targetType: 'PLAN',
      targetId: created.planId,
      targetName: created.name,
      field: isClone ? 'clonePlan' : 'createPlan',
      oldValue: isClone ? sourcePlan.planId : 'NONE',
      newValue: `${created.planId} (₹${created.monthlyPriceINR}/mo)`,
      reason: changeReason.trim() || (isClone ? `Cloned from ${sourcePlan.planId}` : 'Created new custom plan')
    });
    await onSaveCatalog(nextPlans, addons, log);
    setSelectedPlanId(created.planId);
    setShowCreateForm(false);
    setNewPlanId('');
    setNewPlanName('');
    setChangeReason('');
    onNotify(vText(lang, `Created plan "${created.name}" (${created.planId}).`, `नया प्लान "${created.name}" बन गया।`));
  };

  const handleUpdateSelectedPlan = async (patch: Partial<CustomPlanRecord>, fieldLabel: string, oldVal: string, newVal: string) => {
    if (!canEdit || !selectedPlan) return;
    const reasonText = changeReason.trim() || `Updated ${fieldLabel} on ${selectedPlan.planId}`;
    const updated = bumpPlanVersionOnEdit(selectedPlan, patch, user.displayName);
    const nextPlans = plans.map((p) => (p.planId === selectedPlan.planId ? updated : p));
    const log = createVendorChangeLog({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      targetType: 'PLAN',
      targetId: updated.planId,
      targetName: updated.name,
      field: fieldLabel,
      oldValue: oldVal,
      newValue: newVal,
      reason: reasonText
    });
    await onSaveCatalog(nextPlans, addons, log);
    onNotify(
      vText(
        lang,
        `Saved ${updated.name} (v${updated.planVersion}). Existing customers keep their locked price.`,
        `${updated.name} (v${updated.planVersion}) सेव हुआ। पुराने ग्राहकों की कीमत सुरक्षित रहेगी।`
      )
    );
  };

  const handleToggleFeature = (flag: SaasFeatureFlag) => {
    if (!selectedPlan || !canEdit) return;
    const has = selectedPlan.features.includes(flag);
    const nextFeatures = has
      ? selectedPlan.features.filter((f) => f !== flag)
      : [...selectedPlan.features, flag];
    void handleUpdateSelectedPlan({ features: nextFeatures }, `module:${flag}`, has ? 'ON' : 'OFF', has ? 'OFF' : 'ON');
  };

  const handleSetStatus = (status: PlanLifecycleStatus) => {
    if (!selectedPlan || !canEdit) return;
    void handleUpdateSelectedPlan({ status }, 'status', selectedPlan.status, status);
  };

  const handleSetVisibility = (visibility: PlanVisibility) => {
    if (!selectedPlan || !canEdit) return;
    void handleUpdateSelectedPlan({ visibility }, 'visibility', selectedPlan.visibility, visibility);
  };

  const handleAddAddonPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || addonName.trim().length < 2) return;
    const pack: AddonPackDefinition = {
      id: generateDocumentId('addon'),
      name: addonName.trim(),
      description: addonDesc.trim() || 'Custom vendor add-on pack',
      category: addonCat,
      priceMonthlyINR: Math.max(0, addonMonthly),
      priceYearlyINR: Math.max(0, addonYearly),
      active: true
    };
    const nextAddons = [pack, ...addons];
    const log = createVendorChangeLog({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      targetType: 'ADDON',
      targetId: pack.id,
      targetName: pack.name,
      field: 'createAddon',
      oldValue: 'NONE',
      newValue: `₹${pack.priceMonthlyINR}/mo • ₹${pack.priceYearlyINR}/yr`,
      reason: changeReason.trim() || 'Added new commercial add-on pack'
    });
    await onSaveCatalog(plans, nextAddons, log);
    setAddonName('');
    setAddonDesc('');
    setShowAddonForm(false);
    onNotify(vText(lang, `Added Add-on Pack "${pack.name}".`, `Add-on Pack "${pack.name}" जुड़ गया।`));
  };

  const handleToggleAddonActive = async (pack: AddonPackDefinition) => {
    if (!canEdit) return;
    const nextAddons = addons.map((a) => (a.id === pack.id ? { ...a, active: !a.active } : a));
    const log = createVendorChangeLog({
      actorUid: user.uid,
      actorName: user.displayName,
      actorRole: vendorRole,
      targetType: 'ADDON',
      targetId: pack.id,
      targetName: pack.name,
      field: 'active',
      oldValue: pack.active ? 'ACTIVE' : 'HIDDEN',
      newValue: !pack.active ? 'ACTIVE' : 'HIDDEN',
      reason: changeReason.trim() || 'Toggled add-on pack availability'
    });
    await onSaveCatalog(plans, nextAddons, log);
  };

  return (
    <div data-testid="vendor-plan-designer-pro" className="space-y-5">
      <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, 'Versioned Plan Designer & Add-on Packs', 'Versioned प्लान डिज़ाइनर और Add-on Packs')}
              </h3>
              <p className="text-xs text-slate-500">
                {vText(
                  lang,
                  'Create, clone, rename, hide or retire unlimited plans. Existing customers keep their locked price until you upgrade them.',
                  'जितने चाहें प्लान बनाएँ, Clone करें, छुपाएँ या Retire करें। पुराने ग्राहकों की कीमत तब तक नहीं बदलती जब तक आप न बदलें।'
                )}
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              data-testid="plan-designer-new-btn"
              onClick={() => setShowCreateForm((v) => !v)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> {vText(lang, 'Create / Clone Plan', 'नया / Clone प्लान')}
            </button>
          )}
        </div>

        {canEdit && (
          <input
            type="text"
            data-testid="plan-change-reason-input"
            aria-label="Plan change reason"
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            placeholder={vText(lang, 'Reason note for Change History (e.g. Festive pricing v2)...', 'बदलाव का कारण लिखें (Change History के लिए)...')}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base"
          />
        )}

        {showCreateForm && canEdit && selectedPlan && (
          <div data-testid="plan-create-form" className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">{tUi(lang, 'ui_plan_id_e682')}</label>
                <input
                  type="text"
                  data-testid="new-plan-id-input"
                  value={newPlanId}
                  onChange={(e) => setNewPlanId(e.target.value)}
                  placeholder="e.g. FMCG_PRO_2027"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Plan Name *', 'प्लान का नाम *')}</label>
                <input
                  type="text"
                  data-testid="new-plan-name-input"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  placeholder={vText(lang, 'e.g. Super Distributor Pro', 'जैसे: सुपर डिस्ट्रीब्यूटर प्रो')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="confirm-clone-plan-btn"
                onClick={() => void handleCreateOrClonePlan(selectedPlan, true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                <Copy className="h-4 w-4" /> {vText(lang, `Clone from ${selectedPlan.planId}`, `${selectedPlan.planId} की कॉपी बनाएँ`)}
              </button>
              <button
                type="button"
                data-testid="confirm-create-plan-btn"
                onClick={() => void handleCreateOrClonePlan(plans[0], false)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" /> {vText(lang, 'Create Fresh Plan', 'बिल्कुल नया प्लान बनाएँ')}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {plans.map((p) => {
            const active = selectedPlan?.planId === p.planId;
            return (
              <button
                key={p.planId}
                type="button"
                data-testid={`select-plan-pill-${p.planId}`}
                onClick={() => setSelectedPlanId(p.planId)}
                className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-left text-xs font-bold transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : p.status === 'RETIRED'
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : p.status === 'HIDDEN'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <span>{p.name}</span>
                <span className="ml-1.5 rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px]">
                  v{p.planVersion} • {p.visibility === 'PRIVATE' ? 'Private' : 'Public'} • {p.status}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedPlan && (
        <div data-testid={`plan-editor-${selectedPlan.planId}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
                {selectedPlan.planId}
              </span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-800">
                Version v{selectedPlan.planVersion}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                {selectedPlan.visibility} • {selectedPlan.status}
              </span>
            </div>

            {canEdit && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-testid="plan-toggle-visibility-btn"
                  onClick={() => handleSetVisibility(selectedPlan.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC')}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {selectedPlan.visibility === 'PUBLIC' ? <Eye className="h-4 w-4 text-emerald-600" /> : <EyeOff className="h-4 w-4 text-amber-600" />}
                  {selectedPlan.visibility === 'PUBLIC' ? 'Public' : 'Private'}
                </button>
                <button
                  type="button"
                  data-testid="plan-hide-btn"
                  onClick={() => handleSetStatus(selectedPlan.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN')}
                  className="min-h-[44px] rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
                >
                  {selectedPlan.status === 'HIDDEN' ? vText(lang, 'Unhide', 'दिखाएँ') : vText(lang, 'Hide Plan', 'छुपाएँ (Hide)')}
                </button>
                <button
                  type="button"
                  data-testid="plan-retire-btn"
                  onClick={() => handleSetStatus(selectedPlan.status === 'RETIRED' ? 'ACTIVE' : 'RETIRED')}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800"
                >
                  <Archive className="h-4 w-4" />
                  {selectedPlan.status === 'RETIRED' ? vText(lang, 'Restore', 'बहाल करें') : vText(lang, 'Retire Plan', 'Retire करें')}
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Plan Display Name', 'प्लान का नाम')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  data-testid="plan-rename-input"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => {
                    const trimmed = renameDraft.trim();
                    if (canEdit && trimmed && trimmed !== selectedPlan.name) {
                      void handleUpdateSelectedPlan({ name: trimmed }, 'name', selectedPlan.name, trimmed);
                    }
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-base font-bold"
                />
                {canEdit && renameDraft.trim() && renameDraft.trim() !== selectedPlan.name && (
                  <button
                    type="button"
                    data-testid="plan-rename-save-btn"
                    onClick={() =>
                      void handleUpdateSelectedPlan({ name: renameDraft.trim() }, 'name', selectedPlan.name, renameDraft.trim())
                    }
                    className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    {vText(lang, 'Save Name', 'नाम सेव')}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Monthly Price (₹)', 'मासिक कीमत (₹)')}</label>
              <NumericInput
                min={0}
                disabled={!canEdit}
                value={selectedPlan.monthlyPriceINR}
                onChange={(val) =>
                  void handleUpdateSelectedPlan(
                    { monthlyPriceINR: val },
                    'monthlyPriceINR',
                    formatINR(selectedPlan.monthlyPriceINR),
                    formatINR(val)
                  )
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Yearly Price (₹)', 'वार्षिक कीमत (₹)')}</label>
              <NumericInput
                min={0}
                disabled={!canEdit}
                value={selectedPlan.yearlyPriceINR}
                onChange={(val) =>
                  void handleUpdateSelectedPlan(
                    { yearlyPriceINR: val },
                    'yearlyPriceINR',
                    formatINR(selectedPlan.yearlyPriceINR),
                    formatINR(val)
                  )
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-bold"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-extrabold text-slate-800">
              {vText(lang, 'Plan Quotas (Supports Unlimited ∞ & Explicit Zero 0)', 'प्लान कोटा (Unlimited ∞ या 0 चुनें)')}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {QUOTA_FIELDS.map((qf) => {
                const curVal = selectedPlan[qf.key];
                const isUnlimited = curVal < 0;
                const isZero = curVal === 0;
                return (
                  <div key={qf.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{isHi ? qf.hinglish : qf.en}</span>
                      <span data-testid={`plan-quota-val-${qf.key}`} className="text-indigo-700">
                        {formatQuotaLimit(curVal, lang)}
                      </span>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          min={0}
                          value={isUnlimited ? 0 : curVal}
                          onChange={(v) =>
                            void handleUpdateSelectedPlan(
                              { [qf.key]: Math.max(0, v) } as Partial<CustomPlanRecord>,
                              qf.key,
                              String(curVal),
                              String(Math.max(0, v))
                            )
                          }
                          className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-base font-bold"
                        />
                        <button
                          type="button"
                          data-testid={`plan-quota-unlimited-${qf.key}`}
                          onClick={() =>
                            void handleUpdateSelectedPlan(
                              { [qf.key]: -1 } as Partial<CustomPlanRecord>,
                              qf.key,
                              String(curVal),
                              'UNLIMITED'
                            )
                          }
                          className={`flex min-h-[40px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                            isUnlimited ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <InfinityIcon className="h-3.5 w-3.5" /> ∞
                        </button>
                        <button
                          type="button"
                          data-testid={`plan-quota-zero-${qf.key}`}
                          onClick={() =>
                            void handleUpdateSelectedPlan(
                              { [qf.key]: 0 } as Partial<CustomPlanRecord>,
                              qf.key,
                              String(curVal),
                              '0'
                            )
                          }
                          className={`min-h-[40px] rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                            isZero ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          0
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

                      <div data-testid="plan-designer-suite-section" className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-indigo-950">
                  {vText(lang, 'Included Suite Products', 'शामिल Suite प्रोडक्ट')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['DISTRIBUTIONFLOW', 'RETAILFLOW'] as SuiteProductId[]).map((pid) => {
                    const activeProds: SuiteProductId[] = selectedPlan.includedProducts ?? ['DISTRIBUTIONFLOW'];
                    const hasProd = activeProds.includes(pid);
                    return (
                      <button
                        key={pid}
                        type="button"
                        disabled={!canEdit}
                        data-testid={`plan-include-product-${pid}`}
                        onClick={() => {
                          const nextProds: SuiteProductId[] = hasProd
                            ? activeProds.filter((p) => p !== pid)
                            : [...activeProds, pid];
                          const safeProds: SuiteProductId[] = nextProds.length > 0 ? nextProds : [pid];
                          void handleUpdateSelectedPlan(
                            { includedProducts: safeProds },
                            'includedProducts',
                            activeProds.join(','),
                            safeProds.join(',')
                          );
                        }}
                        className={`min-h-[40px] rounded-xl border-2 px-3 py-1.5 text-xs font-bold ${
                          hasProd ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {hasProd ? '✓ ' : '+ '}{pid === 'RETAILFLOW' ? 'RetailFlow' : 'DistributionFlow'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-700">
                  {vText(lang, 'Suite & RetailFlow Quotas (-1 = Unlimited, 0 = Off)', 'Suite व RetailFlow कोटा (-1 = असीमित, 0 = बंद)')}
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {SUITE_QUOTA_DEFS.map((sq) => {
                    const curVal = selectedPlan.suiteQuotas?.[sq.key] ?? 0;
                    const updateSuiteQuota = (val: number) => {
                      const nextSq: Partial<TenantEntitlementQuotas> = {
                        ...(selectedPlan.suiteQuotas ?? {}),
                        [sq.key as SuiteQuotaKey]: val
                      };
                      void handleUpdateSelectedPlan(
                        { suiteQuotas: nextSq },
                        `suiteQuota:${sq.key}`,
                        String(curVal),
                        val < 0 ? 'UNLIMITED' : String(val)
                      );
                    };
                    return (
                      <div key={sq.key} className="rounded-xl border border-slate-200 bg-white p-2 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-slate-700 truncate">
                            {vText(lang, sq.labelEn, sq.labelHinglish)}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-indigo-700">
                            {formatQuotaLimit(curVal, lang)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            disabled={!canEdit}
                            data-testid={`plan-suite-quota-${sq.key}`}
                            value={curVal}
                            onChange={(e) => updateSuiteQuota(Number(e.target.value))}
                            className="min-h-[36px] w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold"
                          />
                          <button
                            type="button"
                            disabled={!canEdit}
                            data-testid={`plan-suite-quota-unlim-${sq.key}`}
                            onClick={() => updateSuiteQuota(-1)}
                            title="Set Unlimited (-1)"
                            className="min-h-[36px] shrink-0 rounded-lg bg-emerald-50 px-2 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            ∞
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            data-testid={`plan-suite-quota-zero-${sq.key}`}
                            onClick={() => updateSuiteQuota(0)}
                            title="Set Explicit Zero (0)"
                            className="min-h-[36px] shrink-0 rounded-lg bg-slate-100 px-2 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                          >
                            0
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

<div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              {vText(lang, `Included Modules (${selectedPlan.features.length}/${ALL_FEATURE_FLAGS.length})`, `शामिल मॉड्यूल (${selectedPlan.features.length}/${ALL_FEATURE_FLAGS.length})`)}
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_FEATURE_FLAGS.map((ff) => {
                const enabled = selectedPlan.features.includes(ff.id);
                return (
                  <button
                    key={ff.id}
                    type="button"
                    disabled={!canEdit}
                    data-testid={`plan-module-toggle-${ff.id}`}
                    onClick={() => handleToggleFeature(ff.id)}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      enabled
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <span className="truncate">{ff.label}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div data-testid="vendor-addons-studio" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {vText(lang, `Add-on Packs (${addons.length})`, `Add-on Packs (${addons.length})`)}
              </h3>
              <p className="text-xs text-slate-500">
                {vText(lang, 'Sell extra reports, users, or warehouses as standalone packs.', 'एक्स्ट्रा Reports, Users या गोदाम अलग Add-on Pack में बेचें।')}
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              data-testid="toggle-new-addon-btn"
              onClick={() => setShowAddonForm((v) => !v)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> {vText(lang, 'New Add-on Pack', 'नया Add-on Pack')}
            </button>
          )}
        </div>

        {showAddonForm && canEdit && (
          <form onSubmit={(e) => void handleAddAddonPack(e)} data-testid="new-addon-form" className="grid gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 sm:grid-cols-2">
            <input
              type="text"
              required
              data-testid="addon-name-input"
              value={addonName}
              onChange={(e) => setAddonName(e.target.value)}
              placeholder={vText(lang, 'Add-on Name (e.g. Voice + Demo Pack) *', 'Add-on नाम *')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
            />
            <select
              value={addonCat}
              onChange={(e) => setAddonCat(e.target.value as AddonPackDefinition['category'])}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
            >
              <option value="REPORTS">{tUi(lang, 'ui_reports_pack_117f')}</option>
              <option value="USERS">{tUi(lang, 'ui_extra_users_pack_014e')}</option>
              <option value="WAREHOUSES">{tUi(lang, 'ui_extra_warehouses_pack_4729')}</option>
              <option value="MODULES">{tUi(lang, 'ui_feature_module_pack_c593')}</option>
            </select>
            <input
              type="text"
              value={addonDesc}
              onChange={(e) => setAddonDesc(e.target.value)}
              placeholder={vText(lang, 'Short description...', 'संक्षिप्त विवरण...')}
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-base"
            />
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Monthly ₹', 'मासिक ₹')}</label>
              <NumericInput min={0} value={addonMonthly} onChange={setAddonMonthly} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">{vText(lang, 'Yearly ₹', 'वार्षिक ₹')}</label>
              <NumericInput min={0} value={addonYearly} onChange={setAddonYearly} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-bold" />
            </div>
            <button
              type="submit"
              data-testid="save-addon-btn"
              className="sm:col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4" /> {vText(lang, 'Save Add-on Pack', 'Add-on Pack सेव करें')}
            </button>
          </form>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {addons.map((pack) => (
            <div key={pack.id} data-testid={`addon-card-${pack.id}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="font-extrabold text-slate-900">{pack.name}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${pack.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                  {pack.active ? 'ACTIVE' : 'HIDDEN'}
                </span>
              </div>
              <p className="text-slate-600">{pack.description}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="font-extrabold text-indigo-700">
                  {formatINR(pack.priceMonthlyINR)}/mo • {formatINR(pack.priceYearlyINR)}/yr
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleToggleAddonActive(pack)}
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                  >
                    {pack.active ? vText(lang, 'Hide', 'छुपाएँ') : vText(lang, 'Activate', 'चालू करें')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
