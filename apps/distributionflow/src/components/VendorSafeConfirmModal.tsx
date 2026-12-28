import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FlaskConical, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { AppLanguage, PlatformCommercialConfig, TenantOrganisation, VendorChangeTargetType } from '../types/domain';
import { vText } from '../lib/vendorRedesignEngine';
import {
  SENSITIVE_ACTION_QUICK_REASONS,
  validateSafeConfirmationInput
} from '../lib/vendorSystemHealthEngine';

export interface SafeConfirmRequest {
  id: string;
  titleEn: string;
  titleHinglish: string;
  impactLinesEn: string[];
  impactLinesHinglish: string[];
  severity: 'MEDIUM' | 'HIGH';
  confirmLabelEn: string;
  confirmLabelHinglish: string;
  auditTargetType: VendorChangeTargetType;
  auditTargetId: string;
  auditTargetName: string;
  auditField: string;
  auditOldValue: string;
  auditNewValue: string;
  onExecute: (reason: string) => Promise<void> | void;
}

interface Props {
  request: SafeConfirmRequest;
  demoMode: boolean;
  lang: AppLanguage;
  onClose: () => void;
  onCompleted: (reason: string) => Promise<void> | void;
}

export const VendorSafeConfirmModal: React.FC<Props> = ({
  request,
  demoMode,
  lang,
  onClose,
  onCompleted
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [reason, setReason] = useState('');
  const [doubleChecked, setDoubleChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requireDoubleCheck = request.severity === 'HIGH';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const check = validateSafeConfirmationInput({
      reason,
      requireDoubleCheck,
      doubleChecked
    });
    if (!check.ok) {
      setErrorMsg(isHi ? check.errorHinglish : check.errorEn);
      return;
    }
    setBusy(true);
    try {
      await request.onExecute(check.cleanReason);
      await onCompleted(check.cleanReason);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="vendor-safe-confirm-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-3xl"
      >
        {/* Top Environment Pill + Close */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="space-y-1.5">
            <span
              data-testid="safe-confirm-env-badge"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                demoMode ? 'bg-amber-100 text-amber-950' : 'bg-rose-100 text-rose-950'
              }`}
            >
              {demoMode ? <FlaskConical className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
              <span>
                {demoMode
                  ? vText(lang, 'DEMO DATA (SAFE PRACTICE)', 'डेमो डेटा (सुरक्षित अभ्यास)')
                  : vText(lang, 'LIVE PRODUCTION DATA', 'लाइव प्रोडक्शन डेटा')}
              </span>
            </span>
            <h3 className="text-base font-extrabold text-slate-900">
              {isHi ? request.titleHinglish : request.titleEn}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {request.auditTargetName} ({request.auditOldValue} → {request.auditNewValue})
            </p>
          </div>
          <button
            type="button"
            data-testid="safe-confirm-close-btn"
            aria-label={vText(lang, 'Close confirmation', 'पुष्टि बंद करें')}
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Plain-Language Impact Summary */}
        <div
          data-testid="safe-confirm-impact-box"
          className={`rounded-2xl border-2 p-3.5 space-y-1.5 ${
            request.severity === 'HIGH'
              ? 'border-rose-200 bg-rose-50/70 text-rose-950'
              : 'border-amber-200 bg-amber-50/70 text-amber-950'
          }`}
        >
          <p className="font-extrabold">
            {vText(lang, 'What will happen when you confirm:', 'पुष्टि करने पर क्या होगा:')}
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[11px] font-semibold">
            {(isHi ? request.impactLinesHinglish : request.impactLinesEn).map((ln, idx) => (
              <li key={idx}>{ln}</li>
            ))}
          </ul>
        </div>

        {/* 1-Tap Quick Reason Chips (Ideal for Lenovo Tab P12 touch typing!) */}
        <div className="space-y-2">
          <p className="font-extrabold text-slate-800">
            {vText(lang, 'Tap a Quick Reason or type below (Saved to Audit History):', 'नीचे से कारण चुनें या लिखें (ऑडिट इतिहास में सेव होगा):')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SENSITIVE_ACTION_QUICK_REASONS.map((chip) => {
              const label = isHi ? chip.hinglish : chip.en;
              return (
                <button
                  key={chip.id}
                  type="button"
                  data-testid={`safe-confirm-quick-reason-${chip.id}`}
                  onClick={() => {
                    setReason(label);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-left text-[11px] font-bold transition ${
                    reason === label
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            data-testid="safe-confirm-reason-input"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={vText(lang, 'Mandatory reason (minimum 5 characters)...', 'ज़रूरी कारण लिखें (कम से कम 5 अक्षर)...')}
            className="min-h-[44px] w-full rounded-xl border-2 border-slate-300 px-3 text-base focus:border-indigo-600 focus:outline-none"
          />
        </div>

        {/* Extra Safety Checkbox for High-Impact Actions */}
        {requireDoubleCheck && (
          <label className="flex min-h-[48px] cursor-pointer items-start gap-2.5 rounded-xl border-2 border-rose-300 bg-rose-50 p-3 font-bold text-rose-950">
            <input
              type="checkbox"
              data-testid="safe-confirm-double-check"
              checked={doubleChecked}
              onChange={(e) => {
                setDoubleChecked(e.target.checked);
                setErrorMsg(null);
              }}
              className="mt-1 h-4 w-4"
            />
            <span>
              {vText(
                lang,
                'I reviewed the impact above and confirm this sensitive action (recorded in Audit History).',
                'मैंने ऊपर लिखा प्रभाव पढ़ लिया है और इस संवेदनशील बदलाव की पुष्टि करता हूँ (ऑडिट लॉग में सेव होगा)।'
              )}
            </span>
          </label>
        )}

        {errorMsg && (
          <p
            role="alert"
            data-testid="safe-confirm-error"
            className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 font-bold text-rose-900"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{vText(lang, 'Logged to Audit History + 10-min Undo', 'ऑडिट इतिहास में दर्ज + 10-मिनट Undo')}</span>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700"
            >
              {vText(lang, 'Cancel', 'रद्द करें')}
            </button>
            <button
              type="submit"
              disabled={busy}
              data-testid="safe-confirm-submit-btn"
              className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-extrabold text-white disabled:opacity-60 ${
                request.severity === 'HIGH' ? 'bg-rose-700 hover:bg-rose-800' : 'bg-indigo-700 hover:bg-indigo-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isHi ? request.confirmLabelHinglish : request.confirmLabelEn}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};


export function buildSuspendConfirmRequest(
  org: TenantOrganisation,
  onRun: (nextOrg: TenantOrganisation) => Promise<void> | void
): SafeConfirmRequest {
  const suspending = org.status !== 'SUSPENDED';
  const nextStatus: TenantOrganisation['status'] = suspending ? 'SUSPENDED' : org.planId === 'TRIAL' ? 'TRIAL' : 'ACTIVE';
  return {
    id: `confirm-susp-${org.tenantId}`,
    titleEn: suspending ? `Suspend ${org.companyName}?` : `Reactivate ${org.companyName}?`,
    titleHinglish: suspending ? `${org.companyName} को निलंबित करें?` : `${org.companyName} को दोबारा चालू करें?`,
    impactLinesEn: suspending
      ? [
          `${org.companyName} users will be locked out of cloud writes immediately.`,
          'All existing bills, stock, and JSON backups stay safely preserved.'
        ]
      : [
          `${org.companyName} will regain full workspace access immediately.`,
          'Suspension lock and banner will be cleared.'
        ],
    impactLinesHinglish: suspending
      ? [
          `${org.companyName} के यूज़र का क्लाउड एक्सेस तुरंत बंद हो जाएगा।`,
          'सभी पुराने bills, स्टॉक और बैकअप पूरी तरह सुरक्षित रहेंगे।'
        ]
      : [
          `${org.companyName} को तुरंत पूरा एक्सेस वापस मिल जाएगा।`,
          'निलंबन लॉक हटा दिया जाएगा।'
        ],
    severity: suspending ? 'HIGH' : 'MEDIUM',
    confirmLabelEn: suspending ? 'Confirm Suspend' : 'Confirm Reactivate',
    confirmLabelHinglish: suspending ? 'निलंबित करें' : 'दोबारा चालू करें',
    auditTargetType: 'TENANT_STATUS',
    auditTargetId: org.tenantId,
    auditTargetName: org.companyName,
    auditField: 'status',
    auditOldValue: org.status,
    auditNewValue: nextStatus,
    onExecute: async (reason) => {
      await onRun({
        ...org,
        status: nextStatus,
        suspendedReason: suspending ? reason : '',
        lastOverrideReason: reason
      });
    }
  };
}

export function buildRevokeKeyConfirmRequest(
  keyCode: string,
  onRun: () => Promise<void>
): SafeConfirmRequest {
  return {
    id: `confirm-revoke-${keyCode}`,
    titleEn: `Revoke License Key ${keyCode}?`,
    titleHinglish: `License Key ${keyCode} को रद्द करें?`,
    impactLinesEn: [
      'This unused activation key will be permanently deactivated.',
      'No customer can redeem this key after revocation.'
    ],
    impactLinesHinglish: [
      'यह License Key हमेशा के लिए बंद हो जाएगी।',
      'रद्द होने के बाद कोई ग्राहक इसे उपयोग नहीं कर पाएगा।'
    ],
    severity: 'HIGH',
    confirmLabelEn: 'Revoke Key',
    confirmLabelHinglish: 'की रद्द करें',
    auditTargetType: 'PLAN',
    auditTargetId: keyCode,
    auditTargetName: keyCode,
    auditField: 'licenseKeyStatus',
    auditOldValue: 'ACTIVE',
    auditNewValue: 'REVOKED',
    onExecute: async () => {
      await onRun();
    }
  };
}

export function buildSavePlatformConfigConfirmRequest(
  prevCfg: PlatformCommercialConfig,
  nextCfg: PlatformCommercialConfig,
  onRun: () => Promise<void>
): SafeConfirmRequest {
  const highRisk = prevCfg.maintenanceMode !== nextCfg.maintenanceMode || prevCfg.allowPublicSignups !== nextCfg.allowPublicSignups;
  return {
    id: 'confirm-platform-cfg',
    titleEn: 'Publish Global Platform Settings?',
    titleHinglish: 'ग्लोबल प्लेटफॉर्म सेटिंग्स प्रकाशित करें?',
    impactLinesEn: [
      `Maintenance Mode: ${nextCfg.maintenanceMode ? 'ON (customer writes paused)' : 'OFF (normal operations)'}.`,
      `Public Signups: ${nextCfg.allowPublicSignups ? 'OPEN' : 'PAUSED'}.`,
      `Support UPI: ${nextCfg.ownerUpiId} • Brand: ${nextCfg.platformBrandName}.`
    ],
    impactLinesHinglish: [
      `मेंटेनेंस मोड: ${nextCfg.maintenanceMode ? 'चालू (क्लाउड बदलाव रुके)' : 'बंद (सामान्य संचालन)'}।`,
      `नए साइनअप: ${nextCfg.allowPublicSignups ? 'चालू' : 'बंद'}।`,
      `सपोर्ट UPI: ${nextCfg.ownerUpiId} • ब्रांड: ${nextCfg.platformBrandName}।`
    ],
    severity: highRisk ? 'HIGH' : 'MEDIUM',
    confirmLabelEn: 'Confirm & Publish',
    confirmLabelHinglish: 'पुष्टि करें और प्रकाशित करें',
    auditTargetType: 'MAINTENANCE',
    auditTargetId: 'global-platform-config',
    auditTargetName: nextCfg.platformBrandName || 'Platform Config',
    auditField: 'platformConfig',
    auditOldValue: `maint=${prevCfg.maintenanceMode}, signups=${prevCfg.allowPublicSignups}`,
    auditNewValue: `maint=${nextCfg.maintenanceMode}, signups=${nextCfg.allowPublicSignups}`,
    onExecute: async () => {
      await onRun();
    }
  };
}
