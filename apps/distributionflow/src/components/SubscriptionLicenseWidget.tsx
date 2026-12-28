import React, { useState } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2, MessageCircle, Crown, Smartphone, Copy } from 'lucide-react';
import {
  PlatformCommercialConfig,
  SubscriptionPlanId,
  TenantOrganisation
} from '../types/domain';
import {
  buildWhatsAppRenewalRequestUrl,
  getEffectivePlans,
  LiveTenantUsage,
  TenantAccessDecision
} from '../lib/ownerConsoleEngine';
import { formatINR } from '../lib/indianFormat';
import { buildUpiPaymentLink } from '../lib/commercialGrowthEngine';

interface Props {
  org: TenantOrganisation | null;
  companyName: string;
  tenantId: string;
  usage: LiveTenantUsage;
  access: TenantAccessDecision;
  platformConfig: PlatformCommercialConfig;
  lockoutMode?: boolean;
  onRedeemKey: (keyCode: string) => Promise<{ ok: boolean; message: string }>;
  onLogout?: () => void;
}

export const SubscriptionLicenseWidget: React.FC<Props> = ({
  org,
  companyName,
  tenantId,
  usage,
  access,
  platformConfig,
  lockoutMode = false,
  onRedeemKey,
  onLogout
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [desiredPlan, setDesiredPlan] = useState<SubscriptionPlanId>('GROWTH');
  const effectivePlans = getEffectivePlans(platformConfig);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const renewalAmount = Math.round(effectivePlans[desiredPlan].monthlyPriceINR * 1.18);
  const upiPayUrl = buildUpiPaymentLink({
    upiId: platformConfig.ownerUpiId || 'Request via Support Desk',
    payeeName: platformConfig.platformBrandName,
    amountINR: renewalAmount,
    note: `${desiredPlan} Renewal (${tenantId})`
  });

  const handleSubmitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setRedeeming(true);
    setFeedback(null);
    try {
      const res = await onRedeemKey(keyInput.trim().toUpperCase());
      setFeedback(res);
      if (res.ok) setKeyInput('');
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className={lockoutMode ? 'flex min-h-[70vh] items-center justify-center p-4' : ''}>
      <div className={`w-full rounded-2xl bg-white p-6 shadow-sm space-y-5 text-xs ${lockoutMode ? 'max-w-xl border-2 border-rose-200 shadow-xl' : 'border border-slate-200'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {access.allowed ? (
              <Crown className="h-5 w-5 text-indigo-600" />
            ) : (
              <ShieldAlert className="h-6 w-6 text-rose-600" />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {access.allowed
                  ? `Active Plan: ${access.effectivePlan.name}`
                  : `Workspace Access Paused (${access.blockReason.replace('_', ' ')})`}
              </h3>
              <p className="text-slate-500">
                Tenant ID: <span className="font-mono">{tenantId}</span>
                {access.expiryDate ? ` • Valid Until: ${access.expiryDate}` : ''}
                {access.daysRemaining !== null && access.daysRemaining >= 0
                  ? ` (${access.daysRemaining} day(s) left)`
                  : ''}
              </p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 font-bold ${access.allowed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {org?.status ?? 'ACTIVE'} • {access.effectivePlan.id}
          </span>
        </div>

        {!access.allowed && access.message && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 font-medium text-rose-800">
            {access.message}
          </div>
        )}

        {/* Live Usage Meters */}
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-4">
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Users</span>
              <strong>{usage.activeUsers}/{access.limits.maxUsers}</strong>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-indigo-600" style={{ width: `${access.usagePercent.users}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Screens</span>
              <strong>{usage.activeScreens ?? 1}/{access.limits.maxConcurrentScreens}</strong>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-violet-600" style={{ width: `${access.usagePercent.screens}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Warehouses</span>
              <strong>{usage.warehouses}/{access.limits.maxWarehouses}</strong>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-emerald-600" style={{ width: `${access.usagePercent.warehouses}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Invoices/Mo</span>
              <strong>{usage.monthlyInvoices}/{access.limits.maxMonthlyInvoices}</strong>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-amber-600" style={{ width: `${access.usagePercent.invoices}%` }} />
            </div>
          </div>
        </div>

        {/* License Key Redemption Box */}
        <form onSubmit={(e) => void handleSubmitKey(e)} className="space-y-2.5">
          <label className="flex items-center gap-1.5 font-semibold text-slate-800">
            <KeyRound className="h-4 w-4 text-indigo-600" /> Activate / Upgrade with Commercial License Key
          </label>
          <div className="flex gap-2">
            <input
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
              placeholder="Enter Key (e.g. DF-GRW-8K4P-2X9M)"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 font-mono uppercase focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={redeeming || !keyInput.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {redeeming ? 'Activating...' : 'Activate Key'}
            </button>
          </div>
          {feedback && (
            <p className={`flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {feedback.ok && <CheckCircle2 className="h-3.5 w-3.5" />}
              {feedback.message}
            </p>
          )}
        </form>

        {/* Direct UPI / WhatsApp Renewal Box */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-indigo-950">Need a License Key or Plan Upgrade?</p>
              <p className="text-[11px] text-indigo-800">
                Initiate payment via UPI ID <strong className="font-mono">{platformConfig.ownerUpiId}</strong>. <strong>Note:</strong> UPI links only open your UPI app (not auto-verified) — send your 12-digit UTR on WhatsApp for verification &amp; License Key.
              </p>
            </div>
            <select
              value={desiredPlan}
              onChange={(e) => setDesiredPlan(e.target.value as SubscriptionPlanId)}
              className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <option value="STARTER">{effectivePlans.STARTER.name} ({formatINR(effectivePlans.STARTER.monthlyPriceINR)}/mo)</option>
              <option value="GROWTH">{effectivePlans.GROWTH.name} ({formatINR(effectivePlans.GROWTH.monthlyPriceINR)}/mo)</option>
              <option value="ENTERPRISE">{effectivePlans.ENTERPRISE.name} ({formatINR(effectivePlans.ENTERPRISE.monthlyPriceINR)}/mo)</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {upiPayUrl && (
                <a
                  href={upiPayUrl}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  <Smartphone className="h-4 w-4" /> Initiate {formatINR(renewalAmount)} in UPI App
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(platformConfig.ownerUpiId);
                    setCopiedUpi(true);
                  }
                }}
                className="flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 font-semibold text-indigo-700 hover:bg-indigo-50"
              >
                <Copy className="h-3.5 w-3.5" /> {copiedUpi ? 'UPI Copied!' : 'Copy UPI ID'}
              </button>
              <a
                href={buildWhatsAppRenewalRequestUrl(
                  platformConfig.ownerSupportPhone,
                  companyName,
                  tenantId,
                  desiredPlan
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp UTR for Key
              </a>
            </div>
            {lockoutMode && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="rounded-xl bg-slate-100 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-200"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
