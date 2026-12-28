import React from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  Activity,
  Ban,
  Calendar,
  CheckCircle2,
  MessageCircle,
  Sliders
} from 'lucide-react';
import type {
  AppLanguage,
  CustomerType,
  CustomPlanRecord,
  PlatformCommercialConfig,
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  UserProfile,
  VendorChangeLog,
  VendorRole,
  VendorSupportTicket
} from '../types/domain';
import { ALL_FEATURE_FLAGS, hasEffectiveFeature } from '../lib/ownerConsoleEngine';
import {
  buildWhatsAppRenewalNudgeUrl,
  type computeTenantHealthAndRadar,
  type TenantHealthInsight
} from '../lib/commercialGrowthEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { VendorSuiteControlsPanel } from './VendorSuiteControlsPanel';
import { VendorReleaseControlsHub } from './VendorReleaseControlsHub';

interface Props {
  user: UserProfile;
  vendorRole: VendorRole | null;
  activeVendorRole: VendorRole;
  lang: AppLanguage;
  organisations: TenantOrganisation[];
  platformConfig: PlatformCommercialConfig;
  effectivePlans: Record<SubscriptionPlanId, SubscriptionPlan>;
  planCatalog: CustomPlanRecord[];
  vendorTickets: VendorSupportTicket[];
  localChangeLogs: VendorChangeLog[];
  canManagePlans: boolean;
  canExtendGrace: boolean;
  canSuspendTenants: boolean;
  keyCustomerType: CustomerType;
  setKeyCustomerType: (ct: CustomerType) => void;
  expandedTenantId: string | null;
  setExpandedTenantId: React.Dispatch<React.SetStateAction<string | null>>;
  radar: ReturnType<typeof computeTenantHealthAndRadar>;
  healthByTenant: Map<string, TenantHealthInsight>;
  handleMigrateAllTenantEntitlements: () => Promise<void>;
  handleCustomerTypeChange: (org: TenantOrganisation, nextType: CustomerType) => void;
  handlePlanChange: (org: TenantOrganisation, planId: SubscriptionPlanId) => void;
  handleExtendDays: (org: TenantOrganisation, days: number) => void;
  handleToggleSuspend: (org: TenantOrganisation) => void;
  handleQuotaOverride: (org: TenantOrganisation, field: 'customMaxUsers' | 'customMaxConcurrentScreens' | 'customMaxWarehouses' | 'customMaxMonthlyInvoices', rawValue: number) => void;
  handleToggleFeature: (org: TenantOrganisation, feature: SaasFeatureFlag) => void;
  handleRollbackTenantEntitlements: (org: TenantOrganisation) => Promise<void>;
  handleRecordChangeUnified: (log: VendorChangeLog) => Promise<void>;
  onUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onSaveVendorTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const VendorTenantsDetailSection: React.FC<Props> = ({
  user,
  vendorRole,
  activeVendorRole,
  lang,
  organisations,
  platformConfig,
  effectivePlans,
  planCatalog,
  vendorTickets,
  localChangeLogs,
  canManagePlans,
  canExtendGrace,
  canSuspendTenants,
  keyCustomerType,
  setKeyCustomerType,
  expandedTenantId,
  setExpandedTenantId,
  radar,
  healthByTenant,
  handleMigrateAllTenantEntitlements,
  handleCustomerTypeChange,
  handlePlanChange,
  handleExtendDays,
  handleToggleSuspend,
  handleQuotaOverride,
  handleToggleFeature,
  handleRollbackTenantEntitlements,
  handleRecordChangeUnified,
  onUpdateTenant,
  onSavePlatformConfig,
  onSaveVendorTicket,
  onNotify
}) => (
        <div className="space-y-4">
          {canManagePlans && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
              <span className="font-bold text-indigo-950">Suite Entitlements &amp; Migration Controls</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="vendor-migrate-entitlements-btn"
                  onClick={() => void handleMigrateAllTenantEntitlements()}
                  className="min-h-[44px] rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  {tUi(lang, 'ui_migrate_sync_all_tenant_entitlemen_a314')}
                </button>
                <select
                  aria-label="Default License Key Customer Type"
                  data-testid="vendor-key-customer-type-select"
                  value={keyCustomerType}
                  onChange={(e) => setKeyCustomerType(e.target.value as CustomerType)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="DISTRIBUTOR">{tUi(lang, 'ui_key_mode_distributor_only_0358')}</option>
                  <option value="RETAILER">{tUi(lang, 'ui_key_mode_retailer_only_5292')}</option>
                  <option value="BOTH">{tUi(lang, 'ui_key_mode_both_products_5635')}</option>
                </select>
              </div>
            </div>
          )}
          <VendorSuiteControlsPanel
            user={user}
            vendorRole={activeVendorRole}
            lang={lang}
            organisations={organisations}
            planCatalog={planCatalog}
            vendorTickets={vendorTickets}
            changeLogs={localChangeLogs}
            onUpdateTenant={onUpdateTenant}
            onSaveVendorTicket={onSaveVendorTicket}
            onRecordChangeLog={handleRecordChangeUnified}
            onNotify={onNotify}
          />
          <VendorReleaseControlsHub
            user={user}
            vendorRole={activeVendorRole}
            lang={lang}
            canManageReleases={canManagePlans}
            organisations={organisations}
            planCatalog={planCatalog}
            platformConfig={platformConfig}
            vendorTickets={vendorTickets}
            changeLogs={localChangeLogs}
            onUpdateTenant={onUpdateTenant}
            onSavePlatformConfig={onSavePlatformConfig}
            onSaveVendorTicket={onSaveVendorTicket}
            onRecordChangeLog={handleRecordChangeUnified}
            onNotify={onNotify}
          />
          {organisations.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 rounded-2xl border border-indigo-100 bg-white p-3.5 sm:p-4 shadow-sm text-xs">
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-amber-700">{tUi(lang, 'ui_renewal_expiring_7d_8903')}</p>
                <p className="mt-0.5 text-lg font-bold text-amber-900">{radar.expiringSoonCount}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-emerald-700">{tUi(lang, 'ui_upsell_ready_85_quota_29b6')}</p>
                <p className="mt-0.5 text-lg font-bold text-emerald-900">{radar.upsellReadyCount}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-rose-700">{tUi(lang, 'ui_at_risk_suspended_9d13')}</p>
                <p className="mt-0.5 text-lg font-bold text-rose-900">{radar.atRiskCount}</p>
              </div>
            </div>
          )}
          {organisations.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-xs text-slate-500 shadow-sm">
              {tUi(lang, 'ui_no_customer_organisations_register_d54d')}
            </div>
          ) : (
            organisations.map((org) => {
              const plan = effectivePlans[org.planId] ?? effectivePlans.TRIAL;
              const maxUsers = org.customMaxUsers ?? plan.maxUsers;
              const maxScreens = org.customMaxConcurrentScreens ?? plan.maxConcurrentScreens;
              const maxWh = org.customMaxWarehouses ?? plan.maxWarehouses;
              const maxInv = org.customMaxMonthlyInvoices ?? plan.maxMonthlyInvoices;
              const isExpanded = expandedTenantId === org.tenantId;
              const expiry = org.planId === 'TRIAL' ? org.trialEndsAt : org.licenseExpiresAt;

              return (
                <div key={org.tenantId} className="rounded-2xl bg-white p-5 shadow-sm space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{org.companyName}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            org.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : org.status === 'SUSPENDED'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {org.status}
                        </span>
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                          {org.planId}
                        </span>
                        {(() => {
                          const ins = healthByTenant.get(org.tenantId);
                          if (!ins) return null;
                          const badgeColor =
                            ins.healthScore >= 80
                              ? 'bg-emerald-50 text-emerald-700'
                              : ins.healthScore >= 50
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-rose-700';
                          return (
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
                              <Activity className="h-3 w-3" /> Health {ins.healthScore}/100
                            </span>
                          );
                        })()}
                      </div>
                      {healthByTenant.get(org.tenantId) && (
                        <p className="mt-0.5 text-[11px] font-medium text-indigo-700">
                          {healthByTenant.get(org.tenantId)?.recommendedAction}
                        </p>
                      )}
                      <p className="mt-0.5 text-slate-500">
                        {tUi(lang, 'ui_tenant_id_21ad')} <span className="font-mono">{org.tenantId}</span> • Owner: {org.ownerEmail}
                        {expiry ? ` • Valid Until: ${expiry}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canManagePlans && (
                        <>
                          <select
                            value={org.planId}
                            onChange={(e) => handlePlanChange(org, e.target.value as SubscriptionPlanId)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-indigo-700"
                          >
                            {Object.values(effectivePlans).map((p) => (
                              <option key={p.id} value={p.id}>{p.name} ({formatINR(p.monthlyPriceINR)}/mo)</option>
                            ))}
                          </select>
                        <select
                          aria-label={`Customer type for ${org.companyName}`}
                          data-testid={`vendor-tenant-ctype-${org.tenantId}`}
                          value={org.customerType ?? 'DISTRIBUTOR'}
                          disabled={!canManagePlans}
                          onChange={(e) => handleCustomerTypeChange(org, e.target.value as CustomerType)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                        >
                          <option value="DISTRIBUTOR">{tUi(lang, 'ui_distributor_7274')}</option>
                          <option value="RETAILER">{tUi(lang, 'ui_retailer_bad0')}</option>
                          <option value="BOTH">{tUi(lang, 'ui_both_suite_6b1c')}</option>
                        </select>
                        {org.entitlements && canManagePlans && (
                          <button
                            type="button"
                            data-testid={`vendor-rollback-entitlements-${org.tenantId}`}
                            onClick={() => void handleRollbackTenantEntitlements(org)}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                          >
                            {tUi(lang, 'ui_rollback_entitlements_a4b2')}
                          </button>
                        )}
                          <button
                            onClick={() => handleExtendDays(org, 30)}
                            className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Calendar className="h-3.5 w-3.5" /> +30d
                          </button>
                          <button
                            onClick={() => handleExtendDays(org, 365)}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            +1 Yr
                          </button>
                        </>
                      )}
                      {!canManagePlans && canExtendGrace && org.planId === 'TRIAL' && (
                        <button
                          onClick={() => handleExtendDays(org, 7)}
                          className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <Calendar className="h-3.5 w-3.5" /> {tUi(lang, 'ui_7d_trial_grace_905d')}
                        </button>
                      )}
                      {canSuspendTenants && (
                        <button
                          onClick={() => handleToggleSuspend(org)}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                            org.status === 'SUSPENDED'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {org.status === 'SUSPENDED' ? (
                            <><CheckCircle2 className="h-3.5 w-3.5" /> {tUi(lang, 'ui_reactivate_8e88')}</>
                          ) : (
                            <><Ban className="h-3.5 w-3.5" /> {tUi(lang, 'ui_suspend_b383')}</>
                          )}
                        </button>
                      )}
                      {healthByTenant.get(org.tenantId) && (
                        <a
                          href={buildWhatsAppRenewalNudgeUrl(
                            healthByTenant.get(org.tenantId)!,
                            platformConfig.platformBrandName,
                            platformConfig.ownerUpiId,
                            plan.monthlyPriceINR
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> {tUi(lang, 'ui_nudge_bcd7')}
                        </a>
                      )}
                      {canManagePlans && (
                        <button
                          onClick={() => setExpandedTenantId(isExpanded ? null : org.tenantId)}
                          className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          <Sliders className="h-3.5 w-3.5" /> {isExpanded ? 'Hide Controls' : 'Quotas & Modules'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Usage Meters */}
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 md:grid-cols-4">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>{tUi(lang, 'ui_named_users_d841')}</span><strong>{org.activeUsersCount} / {maxUsers}</strong>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-indigo-600" style={{ width: `${Math.min(100, (org.activeUsersCount / Math.max(1, maxUsers)) * 100)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>{tUi(lang, 'ui_simultaneous_screens_966c')}</span><strong>{org.activeScreensCount ?? 1} / {maxScreens}</strong>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-violet-600" style={{ width: `${Math.min(100, ((org.activeScreensCount ?? 1) / Math.max(1, maxScreens)) * 100)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>{tUi(lang, 'ui_warehouses_3020')}</span><strong>{org.warehousesCount} / {maxWh}</strong>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-emerald-600" style={{ width: `${Math.min(100, (org.warehousesCount / Math.max(1, maxWh)) * 100)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>{tUi(lang, 'ui_monthly_invoices_8ca6')}</span><strong>{org.monthlyInvoicesCount} / {maxInv}</strong>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-amber-600" style={{ width: `${Math.min(100, (org.monthlyInvoicesCount / Math.max(1, maxInv)) * 100)}%` }} />
                      </div>
                    </div>
                  </div>

                  {isExpanded && canManagePlans && (
                    <div className="border-t border-slate-100 pt-3 space-y-4">
                      <div>
                        <p className="mb-2 font-bold text-slate-700">{tUi(lang, 'ui_custom_quota_overrides_leave_0_for_ffee')}</p>
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_custom_max_users_fdfe')}</label>
                            <NumericInput
                              min={0}
                              value={org.customMaxUsers ?? 0}
                              onChange={(v) => handleQuotaOverride(org, 'customMaxUsers', v)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_custom_simultaneous_screens_08cd')}</label>
                            <NumericInput
                              min={0}
                              value={org.customMaxConcurrentScreens ?? 0}
                              onChange={(v) => handleQuotaOverride(org, 'customMaxConcurrentScreens', v)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_custom_max_warehouses_d7ba')}</label>
                            <NumericInput
                              min={0}
                              value={org.customMaxWarehouses ?? 0}
                              onChange={(v) => handleQuotaOverride(org, 'customMaxWarehouses', v)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500">{tUi(lang, 'ui_custom_max_invoices_mo_427d')}</label>
                            <NumericInput
                              min={0}
                              value={org.customMaxMonthlyInvoices ?? 0}
                              onChange={(v) => handleQuotaOverride(org, 'customMaxMonthlyInvoices', v)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 font-bold text-slate-700">{tUi(lang, 'ui_module_access_control_feature_flag_de6a')}</p>
                        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                          {ALL_FEATURE_FLAGS.map((f) => {
                            const enabled = hasEffectiveFeature(org, f.id);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => handleToggleFeature(org, f.id)}
                                className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                                  enabled
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-slate-50 text-slate-400 line-through'
                                }`}
                              >
                                {enabled ? '✓ ' : '✕ '}
                                {f.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
);
