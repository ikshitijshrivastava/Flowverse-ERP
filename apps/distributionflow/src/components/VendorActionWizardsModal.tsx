import React, { useMemo, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { AlertTriangle, CheckCircle2, Eye, ShieldCheck, X } from 'lucide-react';
import type {
  AppLanguage,
  SubscriptionPlan,
  SubscriptionPlanId,
  SuiteProductId,
  TenantOrganisation
} from '../types/domain';
import {
  previewChangePlanWizard,
  previewGrantProductOrTrialWizard,
  previewSuspendOrReactivateWizard,
  vText
} from '../lib/vendorRedesignEngine';
import type { CustomerWizardKind } from './VendorCustomer360Modal';

interface Props {
  kind: CustomerWizardKind;
  org: TenantOrganisation;
  lang: AppLanguage;
  effectivePlans: Record<SubscriptionPlanId, SubscriptionPlan>;
  onClose: () => void;
  onConfirmApply: (input: {
    updatedOrg: TenantOrganisation;
    reason: string;
    changeField: string;
    oldSummary: string;
    newSummary: string;
    undoLabelEn: string;
    undoLabelHi: string;
  }) => Promise<void>;
}

export const VendorActionWizardsModal: React.FC<Props> = ({
  kind,
  org,
  lang,
  effectivePlans,
  onClose,
  onConfirmApply
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [productId, setProductId] = useState<SuiteProductId>('RETAILFLOW');
  const [trialDays, setTrialDays] = useState<number>(14);
  const [targetPlanId, setTargetPlanId] = useState<SubscriptionPlanId>(org.planId === 'GROWTH' ? 'ENTERPRISE' : 'GROWTH');
  const [reason, setReason] = useState('');
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextStatus: 'SUSPENDED' | 'ACTIVE' = org.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';

  const preview = useMemo(() => {
    if (reason.trim().length < 5) return null;
    if (kind === 'GRANT_PRODUCT_TRIAL') {
      return previewGrantProductOrTrialWizard({ org, productId, trialDays, reason });
    }
    if (kind === 'CHANGE_PLAN') {
      return previewChangePlanWizard({ org, targetPlanId, reason, effectivePlans });
    }
    return previewSuspendOrReactivateWizard({ org, nextStatus, reason });
  }, [kind, org, productId, trialDays, targetPlanId, nextStatus, reason, effectivePlans]);

  const title =
    kind === 'GRANT_PRODUCT_TRIAL'
      ? vText(lang, 'Wizard: Grant Product or Trial', 'विज़ार्ड: प्रोडक्ट या ट्रायल दें')
      : kind === 'CHANGE_PLAN'
        ? vText(lang, 'Wizard: Change Customer Plan', 'विज़ार्ड: ग्राहक का प्लान बदलें')
        : nextStatus === 'SUSPENDED'
          ? vText(lang, 'Wizard: Suspend Customer Account', 'विज़ार्ड: ग्राहक खाता निलंबित करें')
          : vText(lang, 'Wizard: Reactivate Customer Account', 'विज़ार्ड: ग्राहक खाता दोबारा चालू करें');

  const isRisky = kind === 'SUSPEND_REACTIVATE' && nextStatus === 'SUSPENDED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!preview || !preview.ok) {
      setErrorMsg(
        preview && !preview.ok
          ? preview.error
          : vText(lang, 'Enter a reason of at least 5 characters to preview and apply.', 'आगे बढ़ने के लिए कम से कम 5 अक्षरों का कारण लिखें।')
      );
      return;
    }
    if (isRisky && !riskConfirmed) {
      setErrorMsg(vText(lang, 'Please tick the risky-action confirmation box first.', 'कृपया पहले जोखिम पुष्टि बॉक्स पर टिक करें।'));
      return;
    }
    await onConfirmApply({
      updatedOrg: preview.updatedOrg,
      reason: reason.trim(),
      changeField: preview.changeField,
      oldSummary: preview.oldSummary,
      newSummary: preview.newSummary,
      undoLabelEn: `${title.replace('Wizard: ', '')} (${org.companyName})`,
      undoLabelHi: `${org.companyName} का बदलाव वापस लें`
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="vendor-action-wizard-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase text-indigo-700">{org.companyName}</p>
            <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wizard"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {kind === 'GRANT_PRODUCT_TRIAL' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">{vText(lang, 'Product to Grant', 'कौन सा प्रोडक्ट दें')}</span>
              <select
                data-testid="wizard-grant-product-select"
                value={productId}
                onChange={(e) => setProductId(e.target.value as SuiteProductId)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
              >
                <option value="RETAILFLOW">{tUi(lang, 'ui_retailflow_shop_pos_890a')}</option>
                <option value="DISTRIBUTIONFLOW">{tUi(lang, 'ui_distributionflow_wholesale_erp_9ecb')}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700">{vText(lang, 'Trial / Grant Days', 'ट्रायल / अवधि (दिन)')}</span>
              <input
                type="number"
                min={1}
                max={365}
                data-testid="wizard-grant-days-input"
                value={trialDays}
                onChange={(e) => setTrialDays(Number(e.target.value) || 14)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
              />
            </label>
          </div>
        )}

        {kind === 'CHANGE_PLAN' && (
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">{vText(lang, 'Target Subscription Plan', 'नया सब्सक्रिप्शन प्लान चुनें')}</span>
            <select
              data-testid="wizard-change-plan-select"
              value={targetPlanId}
              onChange={(e) => setTargetPlanId(e.target.value as SubscriptionPlanId)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            >
              {(['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'] as SubscriptionPlanId[]).map((pid) => (
                <option key={pid} value={pid}>
                  {effectivePlans[pid]?.name || pid} (₹{effectivePlans[pid]?.monthlyPriceINR ?? 0}/mo)
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block space-y-1">
          <span className="font-bold text-slate-800">
            {vText(lang, 'Mandatory Reason (logged to Vendor Audit)', 'ज़रूरी कारण (ऑडिट लॉग में सेव होगा)')}
          </span>
          <input
            type="text"
            required
            data-testid="wizard-reason-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={vText(lang, 'e.g. Owner requested 14-day RetailFlow trial over phone', 'जैसे: ग्राहक ने फ़ोन पर 14 दिन का ट्रायल माँगा')}
            className="min-h-[44px] w-full rounded-xl border-2 border-slate-300 px-3 text-base focus:border-indigo-600 focus:outline-none"
          />
        </label>

        {preview && preview.ok && (
          <div data-testid="wizard-customer-impact-preview" className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/60 p-3.5 space-y-1.5">
            <p className="flex items-center gap-1.5 font-extrabold text-emerald-950">
              <Eye className="h-4 w-4 text-emerald-700" />
              <span>{vText(lang, 'Preview: What Changes for This Customer', 'प्रीव्यू: ग्राहक के लिए क्या बदलेगा')}</span>
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[11px] font-semibold text-emerald-950">
              {(isHi ? preview.previewLinesHinglish : preview.previewLinesEn).map((ln, idx) => (
                <li key={idx}>{ln}</li>
              ))}
            </ul>
          </div>
        )}

        {isRisky && (
          <label className="flex min-h-[44px] items-start gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 p-3 font-bold text-rose-950">
            <input
              type="checkbox"
              data-testid="wizard-risk-confirm-checkbox"
              checked={riskConfirmed}
              onChange={(e) => setRiskConfirmed(e.target.checked)}
              className="mt-1"
            />
            <span>
              {vText(
                lang,
                `I confirm suspending ${org.companyName}. You can still undo this action for 10 minutes.`,
                `मैं ${org.companyName} को निलंबित करने की पुष्टि करता हूँ। 10 मिनट तक Undo किया जा सकता है।`
              )}
            </span>
          </label>
        )}

        {errorMsg && (
          <p role="alert" data-testid="wizard-error-msg" className="flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-300 px-3 py-2 font-bold text-rose-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            {vText(lang, '10-minute Undo available', '10-मिनट Undo उपलब्ध')}
          </span>
          <button
            type="submit"
            data-testid="wizard-confirm-apply-btn"
            className={`flex min-h-[48px] items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white ${
              isRisky ? 'bg-rose-700 hover:bg-rose-800' : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{vText(lang, 'Confirm & Apply', 'पुष्टि करें और लागू करें')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
