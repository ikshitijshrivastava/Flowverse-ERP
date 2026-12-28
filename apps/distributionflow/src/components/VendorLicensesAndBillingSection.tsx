import React from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { Ban, Copy,
  Download,
  KeyRound,
  MessageCircle,
  Plus,
  Printer } from 'lucide-react';
import type {
  AppLanguage,
  LicenseKey,
  PaymentMode,
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation
} from '../types/domain';
import {
  buildWhatsAppLicenseDeliveryUrl,
  calculatePlanPrice
} from '../lib/ownerConsoleEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import type { VendorDocModalState } from './VendorDocumentPreviewModal';
import type { VendorSectionId, VendorTabId } from '../lib/vendorConsoleEngine';

interface Props {
  lang?: AppLanguage;
  activeSection: VendorSectionId;
  view: VendorTabId;
  organisations: TenantOrganisation[];
  licenseKeys: LicenseKey[];
  saasBillingInvoices: SaasBillingInvoice[];
  platformConfig: PlatformCommercialConfig;
  effectivePlans: Record<SubscriptionPlanId, SubscriptionPlan>;
  canMintKeys: boolean;
  canManageRevenue: boolean;
  keyPlan: Exclude<SubscriptionPlanId, 'TRIAL'>;
  setKeyPlan: (p: Exclude<SubscriptionPlanId, 'TRIAL'>) => void;
  keyDays: number;
  setKeyDays: (n: number) => void;
  keyPrice: number;
  setKeyPrice: (n: number) => void;
  keyBuyerNote: string;
  setKeyBuyerNote: (s: string) => void;
  keyBuyerPhone: string;
  setKeyBuyerPhone: (s: string) => void;
  handleGenerateKey: (e: React.FormEvent) => void;
  handleCopyText: (txt: string, label: string) => void;
  onRevokeLicenseKey: (keyCode: string) => Promise<void>;
  billTenantId: string;
  setBillTenantId: (s: string) => void;
  billPlan: SubscriptionPlanId;
  setBillPlan: (p: SubscriptionPlanId) => void;
  billDays: number;
  setBillDays: (n: number) => void;
  billBaseAmount: number;
  setBillBaseAmount: (n: number) => void;
  billMode: PaymentMode;
  setBillMode: (m: PaymentMode) => void;
  billRef: string;
  setBillRef: (s: string) => void;
  handleRecordBilling: (e: React.FormEvent) => void;
  handleExportRevenueCsv: () => void;
  setPreviewDoc: (doc: VendorDocModalState | null) => void;
}

export const VendorLicensesAndBillingSection: React.FC<Props> = ({
  lang = 'en',
  activeSection,
  view,
  organisations,
  licenseKeys,
  saasBillingInvoices,
  platformConfig,
  effectivePlans,
  canMintKeys,
  canManageRevenue,
  keyPlan,
  setKeyPlan,
  keyDays,
  setKeyDays,
  keyPrice,
  setKeyPrice,
  keyBuyerNote,
  setKeyBuyerNote,
  keyBuyerPhone,
  setKeyBuyerPhone,
  handleGenerateKey,
  handleCopyText,
  onRevokeLicenseKey,
  billTenantId,
  setBillTenantId,
  billPlan,
  setBillPlan,
  billDays,
  setBillDays,
  billBaseAmount,
  setBillBaseAmount,
  billMode,
  setBillMode,
  billRef,
  setBillRef,
  handleRecordBilling,
  handleExportRevenueCsv,
  setPreviewDoc
}) => (
  <>
      {/* TAB 4: COMMERCIAL LICENSE KEY STUDIO */}
      {activeSection === 'plans_revenue' && view === 'licenses' && (
        <div className="space-y-5">
          {canMintKeys && (
            <form onSubmit={handleGenerateKey} className="rounded-2xl bg-white p-5 shadow-sm space-y-4 text-xs">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tUi(lang, 'ui_generate_commercial_activation_lic_0ed8')}</h3>
                  <p className="text-slate-500">
                    {tUi(lang, 'ui_sell_subscriptions_via_upi_neft_0__a6d5')}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-5">
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{tUi(lang, 'ui_commercial_tier_707d')}</label>
                  <select
                    value={keyPlan}
                    onChange={(e) => {
                      const p = e.target.value as Exclude<SubscriptionPlanId, 'TRIAL'>;
                      setKeyPlan(p);
                      setKeyPrice(calculatePlanPrice(effectivePlans[p], keyDays).netBaseINR);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  >
                    <option value="STARTER">{effectivePlans.STARTER.name} ({formatINR(effectivePlans.STARTER.monthlyPriceINR)}/mo)</option>
                    <option value="GROWTH">{effectivePlans.GROWTH.name} ({formatINR(effectivePlans.GROWTH.monthlyPriceINR)}/mo)</option>
                    <option value="ENTERPRISE">{effectivePlans.ENTERPRISE.name} ({formatINR(effectivePlans.ENTERPRISE.monthlyPriceINR)}/mo)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{tUi(lang, 'ui_duration_days_5be8')}</label>
                  <select
                    value={keyDays}
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      setKeyDays(d);
                      setKeyPrice(calculatePlanPrice(effectivePlans[keyPlan], d).netBaseINR);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  >
                    <option value={30}>{tUi(lang, 'ui_30_days_monthly_53a8')}</option>
                    <option value={90}>{tUi(lang, 'ui_90_days_quarterly_b880')}</option>
                    <option value={180}>{tUi(lang, 'ui_180_days_half_yearly_4a67')}</option>
                    <option value={365}>{tUi(lang, 'ui_365_days_annual_c65d')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{tUi(lang, 'ui_sale_price_inr_968f')}</label>
                  <NumericInput
                    min={0}
                    value={keyPrice}
                    onChange={setKeyPrice}
                    placeholder="Sale Price"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{tUi(lang, 'ui_buyer_company_note_3dea')}</label>
                  <input
                    value={keyBuyerNote}
                    onChange={(e) => setKeyBuyerNote(e.target.value)}
                    placeholder="e.g. Kaveri Agencies"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{tUi(lang, 'ui_buyer_whatsapp_optional_3a80')}</label>
                  <input
                    value={keyBuyerPhone}
                    onChange={(e) => setKeyBuyerPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> {tUi(lang, 'ui_mint_commercial_license_key_a78c')}
              </button>
            </form>
          )}

          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs">
            <h3 className="font-bold text-slate-900">Issued License Keys ({licenseKeys.length})</h3>
            {licenseKeys.length === 0 ? (
              <p className="text-slate-500">{tUi(lang, 'ui_no_license_keys_generated_yet_803b')}</p>
            ) : (
              licenseKeys.map((k) => (
                <div key={k.keyCode} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-sm font-bold text-indigo-800">
                        {k.keyCode}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">{k.planId} • {k.durationDays}d</span>
                      <span className="font-semibold text-slate-700">{formatINR(k.priceINR)}</span>
                      {k.active ? (
                        <span className="font-bold text-emerald-700">{tUi(lang, 'ui_active_unused_e0c0')}</span>
                      ) : (
                        <span className="font-semibold text-slate-400">
                          {k.redeemedByTenantId ? `Redeemed by ${k.redeemedByTenantId}` : 'Revoked'}
                        </span>
                      )}
                    </div>
                    {k.issuedToNote && <p className="mt-1 text-[11px] text-slate-500">Issued for: {k.issuedToNote}</p>}
                  </div>

                  {k.active && canMintKeys && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => handleCopyText(k.keyCode, k.keyCode)}
                        className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        <Copy className="h-3.5 w-3.5" /> {tUi(lang, 'ui_copy_5fb6')}
                      </button>
                      <a
                        href={buildWhatsAppLicenseDeliveryUrl(
                          keyBuyerPhone,
                          k.issuedToNote || 'Valued Partner',
                          k,
                          platformConfig.platformBrandName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> {tUi(lang, 'ui_send_via_whatsapp_be21')}
                      </a>
                      <button
                        onClick={() => void onRevokeLicenseKey(k.keyCode)}
                        className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Ban className="h-3.5 w-3.5" /> {tUi(lang, 'ui_revoke_2131')}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SAAS REVENUE & GST LEDGER */}
      {view === 'revenue' && (
        <div className="grid gap-6 lg:grid-cols-5">
          {canManageRevenue && (
            <form onSubmit={handleRecordBilling} className="rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs lg:col-span-2">
              <h3 className="text-sm font-bold text-slate-900">{tUi(lang, 'ui_record_customer_subscription_payme_ab55')}</h3>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'ग्राहक संस्था' : 'Customer Organisation'}</span>
                <select
                  value={billTenantId || organisations[0]?.tenantId || ''}
                  onChange={(e) => setBillTenantId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {organisations.map((o) => (
                    <option key={o.tenantId} value={o.tenantId}>{o.companyName} ({o.tenantId})</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'सब्सक्रिप्शन प्लान' : 'Subscription Plan'}</span>
                  <select
                    value={billPlan}
                    onChange={(e) => {
                      const nextPlan = e.target.value as SubscriptionPlanId;
                      setBillPlan(nextPlan);
                      setBillBaseAmount(calculatePlanPrice(effectivePlans[nextPlan], billDays).netBaseINR);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  >
                    <option value="STARTER">{effectivePlans.STARTER.name}</option>
                    <option value="GROWTH">{effectivePlans.GROWTH.name}</option>
                    <option value="ENTERPRISE">{effectivePlans.ENTERPRISE.name}</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'अवधि (दिन)' : 'Billing Cycle (Days)'}</span>
                  <NumericInput
                    min={1}
                    value={billDays}
                    onChange={(d) => {
                      setBillDays(d);
                      if (d >= 1) {
                        setBillBaseAmount(calculatePlanPrice(effectivePlans[billPlan], d).netBaseINR);
                      }
                    }}
                    placeholder="Cycle Days"
                    ariaLabel="Billing Cycle Days"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'बेस शुल्क (₹, बिना GST)' : 'Base SaaS Fee (₹ excl. GST)'}</span>
                  <NumericInput
                    min={0}
                    allowDecimal
                    value={billBaseAmount}
                    onChange={setBillBaseAmount}
                    placeholder="Base Fee (Excl. 18% GST)"
                    ariaLabel="Base SaaS Fee"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'भुगतान माध्यम' : 'Payment Mode'}</span>
                  <select
                    value={billMode}
                    onChange={(e) => setBillMode(e.target.value as PaymentMode)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">NEFT / IMPS</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600">{lang === 'hinglish' || lang === 'hi' ? 'UPI UTR / बैंक रेफ़रेंस *' : 'UPI UTR / Bank Reference No *'}</span>
                <input
                  required
                  value={billRef}
                  onChange={(e) => setBillRef(e.target.value)}
                  placeholder="UPI UTR / Bank Ref No *"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                <div className="flex justify-between"><span>{tUi(lang, 'ui_base_saas_fee_72db')}</span><span>{formatINR(billBaseAmount)}</span></div>
                <div className="flex justify-between"><span>GST @18% (SAC 998314):</span><span>{formatINR(billBaseAmount * 0.18)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
                  <span>{tUi(lang, 'ui_total_receipt_9880')}</span><span>{formatINR(billBaseAmount * 1.18)}</span>
                </div>
              </div>
              <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
                {tUi(lang, 'ui_record_saas_subscription_receipt_5833')}
              </button>
            </form>
          )}

          <div className={`rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs ${canManageRevenue ? 'lg:col-span-3' : 'lg:col-span-5'}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">SaaS Billing &amp; Revenue Ledger ({saasBillingInvoices.length})</h3>
              <button
                onClick={handleExportRevenueCsv}
                className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> {tUi(lang, 'ui_export_csv_c04f')}
              </button>
            </div>
            {saasBillingInvoices.length === 0 ? (
              <p className="text-slate-500">{tUi(lang, 'ui_no_commercial_subscription_receipt_0a76')}</p>
            ) : (
              <div className="space-y-2">
                {saasBillingInvoices.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
                    <div>
                      <p className="font-bold text-slate-900">{inv.invoiceNumber} — {inv.companyName}</p>
                      <p className="text-[11px] text-slate-500">
                        {inv.paidDate} • {inv.planId} ({inv.billingCycleDays}d) • {inv.paymentMode} ({inv.referenceNo})
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-bold text-emerald-700">{formatINR(inv.totalAmountINR)}</p>
                        <p className="text-[10px] text-slate-500">Base {formatINR(inv.baseAmountINR)} + GST {formatINR(inv.gstAmountINR)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc({ kind: 'saas_invoice', invoice: inv })}
                        className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Printer className="h-3.5 w-3.5" /> {tUi(lang, 'ui_gst_invoice_f45f')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
  </>
);
