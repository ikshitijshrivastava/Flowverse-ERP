import React from 'react';
import { tUi } from '../lib/uiTextDictionary';
import { Monitor, Printer } from 'lucide-react';
import type {
  AddonPackDefinition,
  AppLanguage,
  CustomPlanRecord,
  PlatformCommercialConfig,
  SubscriptionPlan,
  SubscriptionPlanId,
  UserProfile,
  VendorChangeLog,
  VendorRole
} from '../types/domain';
import type { calculatePlanPrice } from '../lib/ownerConsoleEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { VendorSuiteCataloguePanel } from './VendorSuiteCataloguePanel';
import { VendorPlanDesignerPro } from './VendorPlanDesignerPro';
import type { VendorDocModalState } from './VendorDocumentPreviewModal';

interface Props {
  user: UserProfile;
  vendorRole: VendorRole | null;
  activeVendorRole: VendorRole;
  lang: AppLanguage;
  platformConfig: PlatformCommercialConfig;
  planCatalog: CustomPlanRecord[];
  addonPacks: AddonPackDefinition[];
  planDrafts: Record<SubscriptionPlanId, SubscriptionPlan>;
  canEditPlanCatalog: boolean;
  canMintKeys: boolean;
  canManageRevenue: boolean;
  calcPlan: Exclude<SubscriptionPlanId, 'TRIAL'>;
  setCalcPlan: (p: Exclude<SubscriptionPlanId, 'TRIAL'>) => void;
  calcDays: number;
  setCalcDays: (n: number) => void;
  calcExtraUsers: number;
  setCalcExtraUsers: (n: number) => void;
  calcExtraScreens: number;
  setCalcExtraScreens: (n: number) => void;
  keyBuyerNote: string;
  liveQuote: ReturnType<typeof calculatePlanPrice>;
  updatePlanField: (planId: SubscriptionPlanId, field: keyof SubscriptionPlan, val: string | number) => void;
  updatePlanDiscount: (planId: SubscriptionPlanId, key: 'd90' | 'd180' | 'd365', val: number) => void;
  handleApplyQuoteToLicense: () => void;
  handleApplyQuoteToBilling: () => void;
  handlePublishPlans: () => void;
  handleRecordChangeUnified: (log: VendorChangeLog) => Promise<void>;
  setPreviewDoc: (doc: VendorDocModalState | null) => void;
  onSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorPlansAndQuotesSection: React.FC<Props> = ({
  user,
  vendorRole,
  activeVendorRole,
  lang,
  platformConfig,
  planCatalog,
  addonPacks,
  planDrafts,
  canEditPlanCatalog,
  canMintKeys,
  canManageRevenue,
  calcPlan,
  setCalcPlan,
  calcDays,
  setCalcDays,
  calcExtraUsers,
  setCalcExtraUsers,
  calcExtraScreens,
  setCalcExtraScreens,
  keyBuyerNote,
  liveQuote,
  updatePlanField,
  updatePlanDiscount,
  handleApplyQuoteToLicense,
  handleApplyQuoteToBilling,
  handlePublishPlans,
  handleRecordChangeUnified,
  setPreviewDoc,
  onSavePlatformConfig,
  onNotify
}) => (
        <div className="space-y-6 text-xs">
          <VendorSuiteCataloguePanel lang={lang} />
          <VendorPlanDesignerPro
            user={user}
            vendorRole={activeVendorRole}
            lang={lang}
            canEdit={canEditPlanCatalog}
            plans={planCatalog}
            addons={addonPacks}
            onSaveCatalog={async (nextPlans: CustomPlanRecord[], nextAddons, log) => {
              await onSavePlatformConfig({
                ...platformConfig,
                planCatalog: nextPlans,
                addonPacks: nextAddons
              });
              if (log) await handleRecordChangeUnified(log);
            }}
            onNotify={onNotify}
          />
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-indigo-600" />
              <div>
                <h3 className="text-sm font-bold text-indigo-950">{tUi(lang, 'ui_commercial_plan_quote_calculator_u_35a8')}</h3>
                <p className="text-indigo-800">Price custom customer deals with automatic duration discounts &amp; 18% GST</p>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-4">
              <div>
                <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_base_plan_tier_1a3b')}</label>
                <select
                  value={calcPlan}
                  onChange={(e) => setCalcPlan(e.target.value as Exclude<SubscriptionPlanId, 'TRIAL'>)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-semibold"
                >
                  <option value="STARTER">{planDrafts.STARTER.name}</option>
                  <option value="GROWTH">{planDrafts.GROWTH.name}</option>
                  <option value="ENTERPRISE">{planDrafts.ENTERPRISE.name}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">{tUi(lang, 'ui_subscription_duration_85a8')}</label>
                <select
                  value={calcDays}
                  onChange={(e) => setCalcDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-semibold"
                >
                  <option value={30}>{tUi(lang, 'ui_30_days_monthly_0_off_0cd7')}</option>
                  <option value={90}>90 Days (Quarterly • {planDrafts[calcPlan].durationDiscounts?.d90 ?? 5}% off)</option>
                  <option value={180}>180 Days (Half-Yearly • {planDrafts[calcPlan].durationDiscounts?.d180 ?? 10}% off)</option>
                  <option value={365}>365 Days (Annual • {planDrafts[calcPlan].durationDiscounts?.d365 ?? 17}% off)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Add-On Named Users (+{formatINR(planDrafts[calcPlan].extraUserPriceINR ?? 0)}/mo)
                </label>
                <NumericInput
                  min={0}
                  value={calcExtraUsers}
                  onChange={setCalcExtraUsers}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Add-On Simultaneous Screens (+{formatINR(planDrafts[calcPlan].extraScreenPriceINR ?? 0)}/mo)
                </label>
                <NumericInput
                  min={0}
                  value={calcExtraScreens}
                  onChange={setCalcExtraScreens}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 font-semibold"
                />
              </div>
            </div>

            <div className="grid gap-3 rounded-xl bg-white p-4 md:grid-cols-4">
              <div>
                <p className="text-[11px] text-slate-500">{tUi(lang, 'ui_included_capacity_ff1e')}</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {planDrafts[calcPlan].maxUsers + calcExtraUsers} Users • {planDrafts[calcPlan].maxConcurrentScreens + calcExtraScreens} Screens
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Net Base Fee (After {liveQuote.discountPercent}% Off)</p>
                <p className="mt-0.5 text-sm font-bold text-indigo-700">{formatINR(liveQuote.netBaseINR)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">GST @18% (SAC 998314)</p>
                <p className="mt-0.5 font-bold text-slate-700">{formatINR(liveQuote.gst18INR)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">{tUi(lang, 'ui_total_customer_payable_ee82')}</p>
                <p className="mt-0.5 text-base font-bold text-emerald-700">{formatINR(liveQuote.grandTotalINR)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    kind: 'commercial_proposal',
                    prospectName: keyBuyerNote || 'Prospective Distributor',
                    plan: planDrafts[calcPlan],
                    extraUsers: calcExtraUsers,
                    extraScreens: calcExtraScreens,
                    quote: liveQuote
                  })
                }
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" /> {tUi(lang, 'ui_print_pdf_proposal_433c')}
              </button>
              {canMintKeys && (
                <button
                  type="button"
                  onClick={handleApplyQuoteToLicense}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  {tUi(lang, 'ui_load_quote_into_license_key_studio_dc30')}
                </button>
              )}
              {canManageRevenue && (
                <button
                  type="button"
                  onClick={handleApplyQuoteToBilling}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
                >
                  {tUi(lang, 'ui_load_quote_into_subscription_payme_e96b')}
                </button>
              )}
            </div>
          </div>

          {canEditPlanCatalog && (
            <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tUi(lang, 'ui_configure_commercial_plan_tiers_082a')}</h3>
                  <p className="text-slate-500">{tUi(lang, 'ui_edit_base_monthly_rates_named_user_5aa2')}</p>
                </div>
                <button
                  type="button"
                  onClick={handlePublishPlans}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  {tUi(lang, 'ui_publish_plan_catalog_to_live_app_4973')}
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {(['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'] as SubscriptionPlanId[]).map((pid) => {
                  const p = planDrafts[pid];
                  return (
                    <div key={pid} className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-700">{pid}</span>
                        <span className="font-bold text-slate-900">{formatINR(p.monthlyPriceINR)} / mo</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="col-span-2">
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_plan_display_name_6658')}</label>
                          <input
                            value={p.name}
                            onChange={(e) => updatePlanField(pid, 'name', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_monthly_price_excl_gst_cb75')}</label>
                          <NumericInput
                            min={0}
                            value={p.monthlyPriceINR}
                            onChange={(v) => updatePlanField(pid, 'monthlyPriceINR', v)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_max_named_users_7465')}</label>
                          <NumericInput
                            min={1}
                            value={p.maxUsers}
                            onChange={(v) => updatePlanField(pid, 'maxUsers', v)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-violet-700">{tUi(lang, 'ui_max_simultaneous_screens_f2d3')}</label>
                          <NumericInput
                            min={1}
                            value={p.maxConcurrentScreens}
                            onChange={(v) => updatePlanField(pid, 'maxConcurrentScreens', v)}
                            className="w-full rounded-lg border border-violet-200 bg-violet-50/40 px-2.5 py-1.5 font-bold text-violet-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_max_warehouses_5715')}</label>
                          <NumericInput
                            min={1}
                            value={p.maxWarehouses}
                            onChange={(v) => updatePlanField(pid, 'maxWarehouses', v)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_max_invoices_month_7968')}</label>
                          <NumericInput
                            min={10}
                            value={p.maxMonthlyInvoices}
                            onChange={(v) => updatePlanField(pid, 'maxMonthlyInvoices', v)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_add_on_user_screen_mo_d0e2')}</label>
                          <div className="grid grid-cols-2 gap-1.5">
                            <NumericInput
                              min={0}
                              value={p.extraUserPriceINR ?? 0}
                              onChange={(v) => updatePlanField(pid, 'extraUserPriceINR', v)}
                              placeholder="User ₹"
                              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-semibold"
                            />
                            <NumericInput
                              min={0}
                              value={p.extraScreenPriceINR ?? 0}
                              onChange={(v) => updatePlanField(pid, 'extraScreenPriceINR', v)}
                              placeholder="Scr ₹"
                              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-semibold"
                            />
                          </div>
                        </div>
                      </div>
                      {pid !== 'TRIAL' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-slate-100 pt-2">
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_90d_disc_237e')}</label>
                            <NumericInput
                              min={0}
                              max={80}
                              value={p.durationDiscounts?.d90 ?? 5}
                              onChange={(v) => updatePlanDiscount(pid, 'd90', v)}
                              className="w-full rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_180d_disc_a3eb')}</label>
                            <NumericInput
                              min={0}
                              max={80}
                              value={p.durationDiscounts?.d180 ?? 10}
                              onChange={(v) => updatePlanDiscount(pid, 'd180', v)}
                              className="w-full rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_365d_disc_2930')}</label>
                            <NumericInput
                              min={0}
                              max={80}
                              value={p.durationDiscounts?.d365 ?? 17}
                              onChange={(v) => updatePlanDiscount(pid, 'd365', v)}
                              className="w-full rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
);
