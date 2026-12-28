import React, { useEffect, useState } from 'react';
import { tUi } from '../lib/uiTextDictionary';
import {
  IndianRupee,
  Settings,
  ShieldAlert,
  Users,
  Layers,
  Headphones,
  Shield,
  Home,
  RotateCcw,
  Search
} from 'lucide-react';
import {
  AppLanguage,
  CustomerType,
  LicenseKey,
  PaymentMode,
  PlatformCommercialConfig,
  SaasBillingInvoice,
  SaasFeatureFlag,
  SubscriptionPlan,
  SubscriptionPlanId,
  TenantOrganisation,
  UserProfile,
  VendorLead,
  VendorMember,
  VendorRole,
  VendorChangeLog,
  VendorSupportTicket
} from '../types/domain';
import {
  buildSaasRevenueCsv,
  calculatePlanPrice,
  computeExtendedExpiry,
  computeSaasRevenueMetrics,
  generateLicenseKey,
  getEffectivePlans,
  hasEffectiveFeature
} from '../lib/ownerConsoleEngine';
import {
  getAllowedVendorSections,
  getAllowedVendorTabs,
  hasVendorPermission,
  VendorSectionId,
  VendorTabId
} from '../lib/vendorConsoleEngine';
import { formatINR } from '../lib/indianFormat';

import { computeTenantHealthAndRadar } from '../lib/commercialGrowthEngine';
import { VendorDocModalState, VendorDocumentPreviewModal } from './VendorDocumentPreviewModal';
import { VendorSalesCrmView, VendorSupportDeskView, VendorTeamView } from './VendorOrgModules';

import {
  buildSuiteSubscriptionInvoice
} from '../lib/vendorSuiteEngine';
import { resolveAddonPacks, resolvePlanCatalog } from '../lib/vendorUpgradeEngine';
import {
  buildEntitlementsForLicenseKey,
  buildEntitlementsMigrationPlan,
  computeEntitlementsFromLegacyTenant,
  rollbackTenantEntitlements
} from '../lib/entitlementsEngine';
import { getIstDateIso, getIstDateTimeIso, parseIstDateEndMs } from '../lib/istDate';
import {
  computeCustomerHealthScore,
  consumeVendorUndoSnapshot,
  filterVendorOrganisationsByQuery,
  loadActiveVendorUndoRecords,
  pushVendorUndoSnapshot,
  vText,
  type VendorUndoRecord
} from '../lib/vendorRedesignEngine';

import { VendorHomeAndHealthView, VendorVirtualCustomersCard } from './VendorHomeAndHealthView';
import { VendorPilotDashboardPanel } from './VendorPilotDashboardPanel';
import { computeVendorSystemHealth } from '../lib/vendorSystemHealthEngine';
import { VendorEnvironmentBanner, VendorExecutiveHeader, VendorTabletQuickNav } from './VendorEnvironmentBanner';
import {
  buildRevokeKeyConfirmRequest,
  buildSavePlatformConfigConfirmRequest,
  buildSuspendConfirmRequest,
  VendorSafeConfirmModal,
  type SafeConfirmRequest
} from './VendorSafeConfirmModal';
import {
  VendorSystemHealthAndAuditPanel
} from './VendorSystemHealthAndAuditPanel';
import { VendorCustomer360Modal, type CustomerWizardKind } from './VendorCustomer360Modal';
import { VendorTenantsDetailSection } from './VendorTenantsDetailSection';
import { VendorPlansAndQuotesSection } from './VendorPlansAndQuotesSection';
import {
  VendorLicensesAndBillingSection
} from './VendorLicensesAndBillingSection';
import { VendorPlatformSettingsForm } from './VendorPlatformSettingsForm';
import { VendorActionWizardsModal } from './VendorActionWizardsModal';
import { VendorRenewalsAndLedgerView, VendorSafetyAndFairUsePanel, VendorSupportToolsPanel } from './VendorSupportAndFairUseTools';

interface Props {
  user: UserProfile;
  isSuperAdmin: boolean;
  vendorRole: VendorRole | null;
  demoMode: boolean;
  organisations: TenantOrganisation[];
  licenseKeys: LicenseKey[];
  saasBillingInvoices: SaasBillingInvoice[];
  platformConfig: PlatformCommercialConfig;
  vendorLeads: VendorLead[];
  vendorTickets: VendorSupportTicket[];
  lang?: AppLanguage;
  vendorTeam: VendorMember[];
  vendorChangeLogs?: VendorChangeLog[];
  onRecordVendorChangeLog?: (log: VendorChangeLog) => Promise<void> | void;
  onSwitchDemoVendorRole?: (role: VendorRole) => void;
  onLaunchCustomerDemo?: () => void;
  onUpdateTenant: (org: TenantOrganisation) => Promise<void>;
  onCreateLicenseKey: (key: LicenseKey) => Promise<void>;
  onRevokeLicenseKey: (keyCode: string) => Promise<void>;
  onRecordSaasBilling: (inv: SaasBillingInvoice) => Promise<void>;
  onSavePlatformConfig: (cfg: PlatformCommercialConfig) => Promise<void>;
  onSaveVendorLead: (lead: VendorLead) => Promise<void>;
  onSaveVendorTicket: (ticket: VendorSupportTicket) => Promise<void>;
  onSaveVendorMember: (member: VendorMember) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_CHANGE_LOGS: VendorChangeLog[] = [];

export const OwnerConsolePanel: React.FC<Props> = ({
  user,
  isSuperAdmin,
  vendorRole,
  demoMode,
  organisations,
  licenseKeys,
  saasBillingInvoices,
  platformConfig,
  vendorLeads,
  vendorTickets,
  lang = 'en',
  vendorTeam,
  vendorChangeLogs = EMPTY_CHANGE_LOGS,
  onRecordVendorChangeLog,
  onSwitchDemoVendorRole,
  onLaunchCustomerDemo,
  onUpdateTenant,
  onCreateLicenseKey,
  onRevokeLicenseKey,
  onRecordSaasBilling,
  onSavePlatformConfig,
  onSaveVendorLead,
  onSaveVendorTicket,
  onSaveVendorMember,
  onNotify
}) => {
  const effectivePlans = getEffectivePlans(platformConfig);
  const activeVendorRole: VendorRole = vendorRole ?? 'vendor_super_admin';
  const allowedTabs = getAllowedVendorTabs(activeVendorRole);
  const allowedSections = getAllowedVendorSections(activeVendorRole);

  const [activeSection, setActiveSection] = useState<VendorSectionId>('home');
  const [view, setView] = useState<VendorTabId>(allowedTabs[0] ?? 'tenants');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [customerFilter, setCustomerFilter] = useState<'ALL' | 'ATTENTION' | 'TRIALS'>('ALL');
  const [customer360TenantId, setCustomer360TenantId] = useState<string | null>(null);
  const [activeWizard, setActiveWizard] = useState<{ kind: CustomerWizardKind; org: TenantOrganisation } | null>(null);
  const [undoRecords, setUndoRecords] = useState<VendorUndoRecord[]>(() => loadActiveVendorUndoRecords());
  const [safeConfirmReq, setSafeConfirmReq] = useState<SafeConfirmRequest | null>(null);
  const [showAdvancedCustomers, setShowAdvancedCustomers] = useState(false);
  const [expandedTenantId, setExpandedTenantId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VendorDocModalState | null>(null);
  const [localChangeLogs, setLocalChangeLogs] = useState<VendorChangeLog[]>(vendorChangeLogs);
  useEffect(() => {
    setLocalChangeLogs((prev) => (prev === vendorChangeLogs ? prev : vendorChangeLogs));
  }, [vendorChangeLogs]);
  const handleRecordChangeUnified = async (log: VendorChangeLog) => {
    if (onRecordVendorChangeLog) await onRecordVendorChangeLog(log);
    else setLocalChangeLogs((prev) => [log, ...prev]);
  };
  const planCatalog = resolvePlanCatalog(platformConfig);
  const addonPacks = resolveAddonPacks(platformConfig);

  // Plan Designer State
  const [planDrafts, setPlanDrafts] = useState<Record<SubscriptionPlanId, SubscriptionPlan>>(effectivePlans);
  const [calcPlan, setCalcPlan] = useState<Exclude<SubscriptionPlanId, 'TRIAL'>>('GROWTH');
  const [calcDays, setCalcDays] = useState<number>(365);
  const [calcExtraUsers, setCalcExtraUsers] = useState<number>(0);
  const [calcExtraScreens, setCalcExtraScreens] = useState<number>(0);

  // License Key Studio State
  const [keyPlan, setKeyPlan] = useState<Exclude<SubscriptionPlanId, 'TRIAL'>>('STARTER');
  const [keyDays, setKeyDays] = useState<number>(365);
  const [keyPrice, setKeyPrice] = useState<number>(
    calculatePlanPrice(effectivePlans.STARTER, 365).netBaseINR
  );
  const [keyBuyerNote, setKeyBuyerNote] = useState<string>('');
  const [keyCustomerType, setKeyCustomerType] = useState<CustomerType>('DISTRIBUTOR');
  const [keyBuyerPhone, setKeyBuyerPhone] = useState<string>('');

  // SaaS Revenue Form State
  const [billTenantId, setBillTenantId] = useState<string>(organisations[0]?.tenantId ?? '');
  const [billPlan, setBillPlan] = useState<SubscriptionPlanId>('STARTER');
  const [billDays, setBillDays] = useState<number>(30);
  const [billBaseAmount, setBillBaseAmount] = useState<number>(effectivePlans.STARTER.monthlyPriceINR);
  const [billMode, setBillMode] = useState<PaymentMode>('UPI');
  const [billRef, setBillRef] = useState<string>('');

  // Platform Settings State
  const [cfgForm, setCfgForm] = useState<PlatformCommercialConfig>(platformConfig);

  useEffect(() => {
    setCfgForm(platformConfig);
    setPlanDrafts(getEffectivePlans(platformConfig));
  }, [platformConfig]);

  useEffect(() => {
    if (!allowedTabs.includes(view) && allowedTabs.length > 0) {
      setView(allowedTabs[0]);
    }
  }, [activeVendorRole, allowedTabs, view]);

  if (!isSuperAdmin || !vendorRole) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-2">
        <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
          <ShieldAlert className="h-5 w-5" /> {tUi(lang, 'ui_restricted_parent_company_vendor_c_2e38')}
        </div>
        <p className="text-xs text-slate-600">
          {tUi(lang, 'ui_this_internal_commercial_control_c_1aa7')}
        </p>
      </div>
    );
  }

  const canManagePlans = hasVendorPermission(activeVendorRole, 'manage_tenant_plans');
  const canSuspendTenants = hasVendorPermission(activeVendorRole, 'suspend_tenants');
  const canExtendGrace = hasVendorPermission(activeVendorRole, 'extend_trial_grace');
  const canEditPlanCatalog = hasVendorPermission(activeVendorRole, 'edit_plan_catalog');
  const canMintKeys = hasVendorPermission(activeVendorRole, 'mint_license_keys');
  const canViewRevenue = hasVendorPermission(activeVendorRole, 'view_revenue');
  const canManageRevenue = hasVendorPermission(activeVendorRole, 'manage_revenue');
  const canLaunchDemo = hasVendorPermission(activeVendorRole, 'launch_distributor_demo');

  const metrics = computeSaasRevenueMetrics(organisations, saasBillingInvoices);
  const liveQuote = calculatePlanPrice(planDrafts[calcPlan], calcDays, calcExtraUsers, calcExtraScreens);
  const radar = computeTenantHealthAndRadar(organisations, effectivePlans);
  const healthByTenant = new Map(radar.insights.map((ins) => [ins.tenantId, ins]));

  const handleCustomerTypeChange = (org: TenantOrganisation, nextType: CustomerType) => {
    if (!canManagePlans) return;
    const nextOrg: TenantOrganisation = { ...org, customerType: nextType };
    const nextEntitlements = computeEntitlementsFromLegacyTenant(nextOrg, effectivePlans);
    void onUpdateTenant({ ...nextOrg, entitlements: nextEntitlements });
    onNotify(`Updated ${org.companyName} customer type to ${nextType} and refreshed resolved entitlements.`);
  };

  const handleMigrateAllTenantEntitlements = async () => {
    if (!canManagePlans) return;
    const plan = buildEntitlementsMigrationPlan(organisations, effectivePlans);
    for (const migrated of plan.migratedTenants) {
      await onUpdateTenant(migrated);
    }
    onNotify(`Migrated ${plan.newlyMigratedCount} tenant(s) to resolved entitlements (${plan.alreadyMigratedCount} refreshed).`);
  };

  const handleRollbackTenantEntitlements = async (org: TenantOrganisation) => {
    if (!canManagePlans) return;
    await onUpdateTenant(rollbackTenantEntitlements(org));
    onNotify(`Rolled back ${org.companyName} to legacy planId + featureOverrides mode.`);
  };

  const handlePlanChange = (org: TenantOrganisation, planId: SubscriptionPlanId) => {
    if (!canManagePlans) return;
    const today = getIstDateIso();
    const nextExp =
      planId === 'TRIAL'
        ? org.trialEndsAt || computeExtendedExpiry(undefined, platformConfig.defaultTrialDays || 14, today)
        : org.licenseExpiresAt || computeExtendedExpiry(undefined, 30, today);
    const updated: TenantOrganisation = {
      ...org,
      planId,
      status: planId === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
      licenseExpiresAt: planId === 'TRIAL' ? org.licenseExpiresAt : nextExp,
      accessExpiresAtMs: parseIstDateEndMs(nextExp),
      suspendedReason: ''
    };
    const synced = { ...updated, entitlements: computeEntitlementsFromLegacyTenant(updated, effectivePlans) };
    void onUpdateTenant(synced);
    onNotify(`Updated ${org.companyName} to ${effectivePlans[planId].name} (entitlements synced).`);
  };

  const handleExtendDays = (org: TenantOrganisation, days: number) => {
    if (!canManagePlans && !(canExtendGrace && days <= 14)) return;
    const today = getIstDateIso();
    const isTrial = org.planId === 'TRIAL';
    const currentExp = isTrial ? org.trialEndsAt : org.licenseExpiresAt;
    const nextExp = computeExtendedExpiry(currentExp, days, today);
    const updated: TenantOrganisation = {
      ...org,
      status: isTrial ? 'TRIAL' : 'ACTIVE',
      trialEndsAt: isTrial ? nextExp : org.trialEndsAt,
      licenseExpiresAt: isTrial ? org.licenseExpiresAt : nextExp,
      accessExpiresAtMs: parseIstDateEndMs(nextExp),
      suspendedReason: ''
    };
    void onUpdateTenant(updated);
    onNotify(`Extended ${org.companyName} access by +${days} days (valid until ${nextExp}).`);
  };

  const handleToggleSuspend = (org: TenantOrganisation) => {
    if (!canSuspendTenants) return;
    setSafeConfirmReq(
      buildSuspendConfirmRequest(org, async (nextOrg) => {
        await handleUpdateTenantWithUndo(
          nextOrg,
          `${nextOrg.status === 'SUSPENDED' ? 'Suspended' : 'Reactivated'} ${org.companyName}`,
          `${org.companyName} की स्थिति बदली गई`
        );
        onNotify(
          nextOrg.status === 'SUSPENDED'
            ? `Suspended ${org.companyName}. Access is locked (Undo available for 10 min).`
            : `Reactivated ${org.companyName}.`
        );
      })
    );
  };

  const handleToggleFeature = (org: TenantOrganisation, feature: SaasFeatureFlag) => {
    if (!canManagePlans) return;
    const currentlyEnabled = hasEffectiveFeature(org, feature);
    const updated: TenantOrganisation = {
      ...org,
      featureOverrides: {
        ...(org.featureOverrides ?? {}),
        [feature]: !currentlyEnabled
      }
    };
    void onUpdateTenant(updated);
    onNotify(`${feature} ${!currentlyEnabled ? 'ENABLED' : 'DISABLED'} for ${org.companyName}.`);
  };

  const handleQuotaOverride = (
    org: TenantOrganisation,
    field: 'customMaxUsers' | 'customMaxConcurrentScreens' | 'customMaxWarehouses' | 'customMaxMonthlyInvoices',
    rawValue: number
  ) => {
    if (!canManagePlans) return;
    const updated: TenantOrganisation = {
      ...org,
      [field]: rawValue > 0 ? Math.floor(rawValue) : undefined
    };
    void onUpdateTenant(updated);
  };

  const updatePlanField = (
    planId: SubscriptionPlanId,
    field: keyof SubscriptionPlan,
    val: string | number
  ) => {
    setPlanDrafts((prev) => ({
      ...prev,
      [planId]: {
        ...prev[planId],
        [field]: val
      }
    }));
  };

  const updatePlanDiscount = (
    planId: SubscriptionPlanId,
    key: 'd90' | 'd180' | 'd365',
    val: number
  ) => {
    setPlanDrafts((prev) => ({
      ...prev,
      [planId]: {
        ...prev[planId],
        durationDiscounts: {
          ...(prev[planId].durationDiscounts ?? { d90: 0, d180: 0, d365: 0 }),
          [key]: Math.min(80, Math.max(0, val))
        }
      }
    }));
  };

  const handlePublishPlans = () => {
    if (!canEditPlanCatalog) return;
    const updatedCfg: PlatformCommercialConfig = {
      ...cfgForm,
      customPlans: planDrafts
    };
    void onSavePlatformConfig(updatedCfg);
    onNotify('Published updated Commercial Plans (Users, Simultaneous Screens, Prices & Duration Discounts) live.');
  };

  const handleLoadLeadIntoQuote = (lead: VendorLead) => {
    const plan = planDrafts[lead.expectedPlan];
    setCalcPlan(lead.expectedPlan);
    setCalcDays(365);
    setCalcExtraUsers(Math.max(0, lead.expectedUsers - plan.maxUsers));
    setCalcExtraScreens(Math.max(0, lead.expectedScreens - plan.maxConcurrentScreens));
    setKeyBuyerNote(lead.companyName);
    setKeyBuyerPhone(lead.phone);
    setView('plans');
    onNotify(`Loaded ${lead.companyName} (${lead.expectedPlan}, ${lead.expectedUsers} Users / ${lead.expectedScreens} Screens) into Quote Calculator.`);
  };

  const handleApplyQuoteToLicense = () => {
    if (!canMintKeys) return;
    setKeyPlan(calcPlan);
    setKeyDays(calcDays);
    setKeyPrice(liveQuote.netBaseINR);
    setKeyBuyerNote(
      `${planDrafts[calcPlan].name}${calcExtraUsers > 0 ? ` +${calcExtraUsers} Users` : ''}${calcExtraScreens > 0 ? ` +${calcExtraScreens} Screens` : ''}`
    );
    setView('licenses');
    onNotify(`Loaded ${formatINR(liveQuote.netBaseINR)} (${calcDays}d ${calcPlan}) into License Key Studio.`);
  };

  const handleApplyQuoteToBilling = () => {
    if (!canManageRevenue) return;
    setBillPlan(calcPlan);
    setBillDays(calcDays);
    setBillBaseAmount(liveQuote.netBaseINR);
    setView('revenue');
    onNotify(`Loaded ${formatINR(liveQuote.netBaseINR)} (${calcDays}d ${calcPlan}) into Subscription Payment form.`);
  };

  const handleGenerateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMintKeys) return;
    const keyCode = generateLicenseKey(keyPlan);
    const durationDays = Math.max(1, keyDays);
    const keyEntitlements = buildEntitlementsForLicenseKey({
      planId: keyPlan,
      durationDays,
      customerType: keyCustomerType,
      plansCatalog: effectivePlans
    });
    const key: LicenseKey = {
      id: keyCode,
      keyCode,
      planId: keyPlan,
      durationDays,
      priceINR: Math.max(0, keyPrice),
      issuedToNote: keyBuyerNote.trim() || undefined,
      customerType: keyCustomerType,
      entitlements: keyEntitlements,
      active: true,
      createdBy: user.displayName,
      createdAt: new Date().toISOString()
    };
    void onCreateLicenseKey(key);
    setKeyBuyerNote('');
    onNotify(`Commercial License Key ${keyCode} generated (${effectivePlans[keyPlan].name}, ${key.durationDays} days).`);
  };

  const handleCopyText = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    }
  };

  const handleRecordBilling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageRevenue) return;
    const targetOrg = organisations.find((o) => o.tenantId === (billTenantId || organisations[0]?.tenantId));
    if (!targetOrg || !billRef.trim()) {
      onNotify('Select a customer tenant and enter the UPI/NEFT UTR reference.');
      return;
    }
    if (billBaseAmount <= 0) {
      onNotify('Enter a valid Base SaaS Fee greater than ₹0.');
      return;
    }
    const hasBoth = targetOrg.customerType === 'BOTH';
    const isRetailOnly = targetOrg.customerType === 'RETAILER';
    const productLines = hasBoth
      ? [
          {
            productId: 'DISTRIBUTIONFLOW' as const,
            label: `DistributionFlow — ${billPlan} License`,
            quantity: 1,
            unitPriceINR: Math.round(billBaseAmount * 0.7),
            lineTotalINR: Math.round(billBaseAmount * 0.7)
          },
          {
            productId: 'RETAILFLOW' as const,
            label: `RetailFlow — Counter POS Add-On`,
            quantity: 1,
            unitPriceINR: Math.max(0, billBaseAmount - Math.round(billBaseAmount * 0.7)),
            lineTotalINR: Math.max(0, billBaseAmount - Math.round(billBaseAmount * 0.7))
          }
        ]
      : [
          {
            productId: isRetailOnly ? ('RETAILFLOW' as const) : ('DISTRIBUTIONFLOW' as const),
            label: `${isRetailOnly ? 'RetailFlow' : 'DistributionFlow'} — ${billPlan} Subscription License`,
            quantity: 1,
            unitPriceINR: billBaseAmount,
            lineTotalINR: billBaseAmount
          }
        ];
    const inv = buildSuiteSubscriptionInvoice({
      invoiceNumber: `DF-SUB/${String(saasBillingInvoices.length + 1).padStart(4, '0')}`,
      tenantId: targetOrg.tenantId,
      companyName: targetOrg.companyName,
      customerGstin: targetOrg.gstin || undefined,
      customerStateCode: targetOrg.stateCode || undefined,
      planId: billPlan,
      billingCycleDays: Math.max(1, billDays),
      productLines,
      paymentMode: billMode,
      referenceNo: billRef
    });
    void onRecordSaasBilling(inv);
    setBillRef('');
    onNotify(`Recorded SaaS Subscription Receipt ${inv.invoiceNumber} (${formatINR(inv.totalAmountINR)} incl. 18% GST).`);
  };

  const handleExportRevenueCsv = () => {
    const csv = buildSaasRevenueCsv(saasBillingInvoices);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `distributionflow-saas-revenue-${getIstDateIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported SaaS Revenue & GST CSV.');
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const nextCfg: PlatformCommercialConfig = { ...cfgForm, customPlans: planDrafts };
    setSafeConfirmReq(
      buildSavePlatformConfigConfirmRequest(platformConfig, nextCfg, async () => {
        pushVendorUndoSnapshot({
          labelEn: 'Published Global Platform Settings',
          labelHinglish: 'ग्लोबल प्लेटफॉर्म सेटिंग्स बदली गईं',
          targetType: 'PLATFORM_CONFIG',
          previousPlatformConfig: platformConfig
        });
        setUndoRecords(loadActiveVendorUndoRecords());
        await onSavePlatformConfig(nextCfg);
        onNotify('Global Platform Commercial Settings published (10-min Undo & Audit logged).');
      })
    );
  };

  const handleRevokeKeyGuarded = async (keyCode: string) => {
    setSafeConfirmReq(
      buildRevokeKeyConfirmRequest(keyCode, async () => {
        await onRevokeLicenseKey(keyCode);
        onNotify(`Revoked license key ${keyCode} (logged to Audit History).`);
      })
    );
  };

  const canManageSalesCrm = hasVendorPermission(activeVendorRole, 'manage_sales_crm');
  const canManageTeam = hasVendorPermission(activeVendorRole, 'manage_vendor_team');
  const canManagePlatform = hasVendorPermission(activeVendorRole, 'manage_platform_config');
  const canViewKeys = hasVendorPermission(activeVendorRole, 'view_license_keys');
  const canManageSupport = hasVendorPermission(activeVendorRole, 'manage_support_tickets');

  const sectionDefs: Array<{
    id: VendorSectionId;
    labelEn: string;
    labelHi: string;
    subHint?: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', labelEn: 'Home', labelHi: 'होम', Icon: Home },
    {
      id: 'customers',
      labelEn: 'Customers',
      labelHi: 'ग्राहक',
      subHint: canManageSalesCrm ? 'Sales CRM & Leads' : undefined,
      Icon: Users
    },
    {
      id: 'plans_revenue',
      labelEn: canViewRevenue ? 'Subscriptions & Revenue' : 'Subscriptions & Quotes',
      labelHi: canViewRevenue ? 'सदस्यता व आय' : 'सदस्यता व कोट',
      subHint: canViewRevenue ? 'Revenue & GST Ledger' : undefined,
      Icon: canViewRevenue ? IndianRupee : Layers
    },
    { id: 'support_tools', labelEn: 'Support', labelHi: 'सपोर्ट', Icon: Headphones },
    {
      id: 'settings_safety',
      labelEn: 'System Health & Safety',
      labelHi: 'सिस्टम हेल्थ व सुरक्षा',
      subHint: canManageTeam && canManagePlatform ? 'Vendor Team & Roles • Global Controls & UPI' : undefined,
      Icon: Shield
    }
  ];
  const visibleSections = sectionDefs.filter((s) => allowedSections.includes(s.id));

  const openSection = (sec: VendorSectionId, presetFilter?: 'ALL' | 'ATTENTION' | 'TRIALS') => {
    setActiveSection(sec);
    if (presetFilter) setCustomerFilter(presetFilter);
    if (sec === 'customers') setView('tenants');
    else if (sec === 'plans_revenue') setView(canViewRevenue ? 'revenue' : 'plans');
    else if (sec === 'support_tools') setView('support');
    else if (sec === 'settings_safety') setView(canManagePlatform ? 'platform' : 'vendor_team');
  };

  const handleUpdateTenantWithUndo = async (
    nextOrg: TenantOrganisation,
    undoLabelEn: string,
    undoLabelHi: string
  ) => {
    const prev = organisations.find((o) => o.tenantId === nextOrg.tenantId);
    if (prev) {
      pushVendorUndoSnapshot({
        labelEn: undoLabelEn,
        labelHinglish: undoLabelHi,
        targetType: 'TENANT',
        previousTenant: prev
      });
      setUndoRecords(loadActiveVendorUndoRecords());
    }
    await onUpdateTenant(nextOrg);
  };

  const handleTriggerUndo = async (recId: string) => {
    const popped = consumeVendorUndoSnapshot(recId);
    setUndoRecords(loadActiveVendorUndoRecords());
    if (!popped) return;
    if (popped.targetType === 'TENANT' && popped.previousTenant) {
      await onUpdateTenant(popped.previousTenant);
      onNotify(vText(lang, `Undid: ${popped.labelEn}`, `वापस लिया गया: ${popped.labelHinglish}`));
    } else if (popped.targetType === 'PLATFORM_CONFIG' && popped.previousPlatformConfig) {
      await onSavePlatformConfig(popped.previousPlatformConfig);
      onNotify(vText(lang, `Undid: ${popped.labelEn}`, `वापस लिया गया: ${popped.labelHinglish}`));
    }
  };

  const filteredDirectoryOrgs = filterVendorOrganisationsByQuery(organisations, globalSearch).filter((org) => {
    if (customerFilter === 'ATTENTION') {
      const h = computeCustomerHealthScore(org, platformConfig.latestAppVersion, saasBillingInvoices);
      return h.status === 'AT_RISK' || org.status === 'SUSPENDED' || (org.syncErrorCount ?? 0) > 0;
    }
    if (customerFilter === 'TRIALS') {
      return org.status === 'TRIAL' || org.planId === 'TRIAL';
    }
    return true;
  });

  const customer360Org = customer360TenantId
    ? organisations.find((o) => o.tenantId === customer360TenantId) ?? null
    : null;
  const systemHealth = computeVendorSystemHealth({ organisations, platformConfig, tickets: vendorTickets });

  return (
    <div className="space-y-3.5 sm:space-y-5 pb-24 md:pb-16 lg:pb-2">
      <VendorEnvironmentBanner
        demoMode={demoMode}
        lang={lang}
        healthStatus={systemHealth.overallStatus}
        onOpenSystemHealth={allowedSections.includes('settings_safety') ? () => openSection('settings_safety') : undefined}
      />

      <VendorExecutiveHeader
        lang={lang}
        demoMode={demoMode}
        activeVendorRole={activeVendorRole}
        canViewRevenue={canViewRevenue}
        canLaunchDemo={canLaunchDemo}
        metrics={metrics}
        receiptCount={saasBillingInvoices.length}
        onSwitchDemoVendorRole={onSwitchDemoVendorRole}
        onLaunchCustomerDemo={onLaunchCustomerDemo}
      />

      <div data-testid="vendor-five-sections-bar" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div data-testid="vendor-sections-scroll-strip" className="flex w-full gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap sm:pb-0 rf-independent-scroll">
            {visibleSections.map(({ id, labelEn, labelHi, subHint, Icon }) => (
              <button
                key={id}
                type="button"
                data-testid={`vendor-section-btn-${id}`}
                onClick={() => openSection(id)}
                className={`flex min-h-[44px] shrink-0 flex-col items-start justify-center rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  activeSection === id
                    ? 'bg-indigo-700 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Icon className="h-4 w-4" />
                  <span>{vText(lang, labelEn, labelHi)}</span>
                </span>
                {subHint && (
                  <span className={`text-[10px] font-semibold ${activeSection === id ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {subHint}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              data-testid="vendor-global-search-input"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder={vText(lang, 'Search customers, GSTIN, plan, tickets...', 'ग्राहक, प्लान या टिकट खोजें...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-base focus:border-indigo-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {undoRecords.length > 0 && (
          <div data-testid="vendor-undo-banner" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950">
            <span>
              {vText(lang, `Recent change: ${undoRecords[0].labelEn}`, `हाल का बदलाव: ${undoRecords[0].labelHinglish}`)}
            </span>
            <button
              type="button"
              data-testid="vendor-undo-action-btn"
              onClick={() => void handleTriggerUndo(undoRecords[0].id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-amber-800"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{vText(lang, 'Undo (10-min window)', 'Undo करें (10 मिनट)')}</span>
            </button>
          </div>
        )}
      </div>

      {activeSection === 'home' && (
        <VendorHomeAndHealthView
          lang={lang}
          organisations={organisations}
          tickets={vendorTickets}
          invoices={saasBillingInvoices}
          canViewRevenue={canViewRevenue}
          latestAppVersion={platformConfig.latestAppVersion}
          platformConfig={platformConfig}
          effectivePlans={effectivePlans}
          onJumpToSection={(sec, flt) => openSection(sec, flt)}
          onOpenCustomer360={(tid) => setCustomer360TenantId(tid)}
        />
      )}

      {activeSection === 'customers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="vendor-customers-sub-directory"
                onClick={() => setView('tenants')}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'tenants' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
              >
                {vText(lang, `Customer 360 Directory (${filteredDirectoryOrgs.length})`, `ग्राहक 360 सूची (${filteredDirectoryOrgs.length})`)}
              </button>
              {canManageSalesCrm && (
                <button
                  type="button"
                  data-testid="vendor-customers-sub-crm"
                  onClick={() => setView('sales_crm')}
                  className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'sales_crm' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
                >
                  Sales CRM &amp; Leads ({vendorLeads.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {([
                ['ALL', vText(lang, 'All', 'सभी')],
                ['ATTENTION', vText(lang, 'Needs Attention', 'ध्यान दें')],
                ['TRIALS', vText(lang, 'Trials', 'ट्रायल')]
              ] as const).map(([fId, fLbl]) => (
                <button
                  key={fId}
                  type="button"
                  data-testid={`vendor-customer-filter-${fId}`}
                  onClick={() => setCustomerFilter(fId)}
                  className={`min-h-[40px] rounded-xl border px-3 py-1 text-xs font-bold ${
                    customerFilter === fId ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {fLbl}
                </button>
              ))}
            </div>
          </div>

          {view === 'tenants' && (
            <VendorVirtualCustomersCard
              lang={lang}
              organisations={filteredDirectoryOrgs}
              invoices={saasBillingInvoices}
              latestAppVersion={platformConfig.latestAppVersion}
              onOpenCustomer360={(tid) => setCustomer360TenantId(tid)}
            />
          )}
        </div>
      )}

      {activeSection === 'plans_revenue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {canViewRevenue && (
              <button
                type="button"
                data-testid="vendor-pr-sub-revenue"
                onClick={() => setView('revenue')}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'revenue' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
              >
                {vText(lang, 'Renewals & Revenue Ledger', 'नवीनीकरण व राजस्व बही')}
              </button>
            )}
            <button
              type="button"
              data-testid="vendor-pr-sub-plans"
              onClick={() => setView('plans')}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'plans' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
            >
              {canEditPlanCatalog ? vText(lang, 'Plan Designer & Quotes', 'प्लान डिज़ाइनर') : vText(lang, 'Quote Calculator', 'कोट कैलकुलेटर')}
            </button>
            {canViewKeys && (
              <button
                type="button"
                data-testid="vendor-pr-sub-licenses"
                onClick={() => setView('licenses')}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'licenses' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
              >
                {vText(lang, 'License Key Studio', 'लाइसेंस की स्टूडियो')}
              </button>
            )}
          </div>
          {activeSection === 'plans_revenue' && view === 'revenue' && (
            <VendorRenewalsAndLedgerView
              lang={lang}
              organisations={filteredDirectoryOrgs}
              invoices={saasBillingInvoices}
              canViewRevenue={canViewRevenue}
              onOpenCustomer360={(tid) => setCustomer360TenantId(tid)}
              onExportRevenueCsv={handleExportRevenueCsv}
            />
          )}
        </div>
      )}

      {activeSection === 'support_tools' && (
        <div className="space-y-4">
          <VendorPilotDashboardPanel lang={lang} demoMode={demoMode} />
          <VendorSupportToolsPanel
          lang={lang}
          actorName={user.displayName}
          organisations={organisations}
          platformConfig={platformConfig}
          canPublishBroadcasts={canManagePlatform || canManagePlans || canManageSupport}
          onSavePlatformConfig={onSavePlatformConfig}
          onNotify={onNotify}
        />
        </div>
      )}

      {activeSection === 'settings_safety' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {canManagePlatform && (
              <button
                type="button"
                data-testid="vendor-ss-sub-platform"
                onClick={() => setView('platform')}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'platform' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
              >
                Global Controls &amp; UPI
              </button>
            )}
            {canManageTeam && (
              <button
                type="button"
                data-testid="vendor-ss-sub-team"
                onClick={() => setView('vendor_team')}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-extrabold ${view === 'vendor_team' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
              >
                Vendor Team &amp; Roles
              </button>
            )}
          </div>
          <VendorSystemHealthAndAuditPanel
            lang={lang}
            demoMode={demoMode}
            organisations={organisations}
            platformConfig={platformConfig}
            tickets={vendorTickets}
            changeLogs={localChangeLogs}
            onNotify={onNotify}
          />
          <VendorSafetyAndFairUsePanel
            lang={lang}
            actorUid={user.uid}
            actorName={user.displayName}
            actorRole={activeVendorRole}
            organisations={filteredDirectoryOrgs}
            platformConfig={platformConfig}
            onUpdateTenant={onUpdateTenant}
            onSavePlatformConfig={onSavePlatformConfig}
            onNotify={onNotify}
          />
        </div>
      )}

      {activeSection === 'customers' && view === 'tenants' && (
        <div className="space-y-3">
          <button
            type="button"
            data-testid="vendor-advanced-tenants-toggle"
            aria-expanded={showAdvancedCustomers}
            onClick={() => setShowAdvancedCustomers((v) => !v)}
            className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm hover:bg-slate-50"
          >
            <span>{vText(lang, 'Advanced Customer & Suite Controls (Optional)', 'एडवांस्ड ग्राहक और Suite कंट्रोल (वैकल्पिक)')}</span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
              {showAdvancedCustomers ? vText(lang, 'Hide', 'छिपाएँ') : vText(lang, 'Show', 'दिखाएँ')}
            </span>
          </button>
          {showAdvancedCustomers && (
            <VendorTenantsDetailSection
          user={user}
          vendorRole={vendorRole}
          activeVendorRole={activeVendorRole}
          lang={lang}
          organisations={organisations}
          platformConfig={platformConfig}
          effectivePlans={effectivePlans}
          planCatalog={planCatalog}
          vendorTickets={vendorTickets}
          localChangeLogs={localChangeLogs}
          canManagePlans={canManagePlans}
          canExtendGrace={canExtendGrace}
          canSuspendTenants={canSuspendTenants}
          keyCustomerType={keyCustomerType}
          setKeyCustomerType={setKeyCustomerType}
          expandedTenantId={expandedTenantId}
          setExpandedTenantId={setExpandedTenantId}
          radar={radar}
          healthByTenant={healthByTenant}
          handleMigrateAllTenantEntitlements={handleMigrateAllTenantEntitlements}
          handleCustomerTypeChange={handleCustomerTypeChange}
          handlePlanChange={handlePlanChange}
          handleExtendDays={handleExtendDays}
          handleToggleSuspend={handleToggleSuspend}
          handleQuotaOverride={handleQuotaOverride}
          handleToggleFeature={handleToggleFeature}
          handleRollbackTenantEntitlements={handleRollbackTenantEntitlements}
          handleRecordChangeUnified={handleRecordChangeUnified}
          onUpdateTenant={onUpdateTenant}
          onSavePlatformConfig={onSavePlatformConfig}
          onSaveVendorTicket={onSaveVendorTicket}
          onNotify={onNotify}
        />
          )}
        </div>
      )}

      {/* TAB 2: VENDOR SALES CRM & LEAD PIPELINE */}
      {activeSection === 'customers' && view === 'sales_crm' && (
        <VendorSalesCrmView
          lang={lang}
          actorName={user.displayName}
          leads={vendorLeads}
          plansCatalog={planDrafts}
          onSaveLead={onSaveVendorLead}
          onLoadLeadIntoQuote={handleLoadLeadIntoQuote}
          onNotify={onNotify}
        />
      )}

      {activeSection === 'plans_revenue' && view === 'plans' && (
        <VendorPlansAndQuotesSection
          user={user}
          vendorRole={vendorRole}
          activeVendorRole={activeVendorRole}
          lang={lang}
          platformConfig={platformConfig}
          planCatalog={planCatalog}
          addonPacks={addonPacks}
          planDrafts={planDrafts}
          canEditPlanCatalog={canEditPlanCatalog}
          canMintKeys={canMintKeys}
          canManageRevenue={canManageRevenue}
          calcPlan={calcPlan}
          setCalcPlan={setCalcPlan}
          calcDays={calcDays}
          setCalcDays={setCalcDays}
          calcExtraUsers={calcExtraUsers}
          setCalcExtraUsers={setCalcExtraUsers}
          calcExtraScreens={calcExtraScreens}
          setCalcExtraScreens={setCalcExtraScreens}
          keyBuyerNote={keyBuyerNote}
          liveQuote={liveQuote}
          updatePlanField={updatePlanField}
          updatePlanDiscount={updatePlanDiscount}
          handleApplyQuoteToLicense={handleApplyQuoteToLicense}
          handleApplyQuoteToBilling={handleApplyQuoteToBilling}
          handlePublishPlans={handlePublishPlans}
          handleRecordChangeUnified={handleRecordChangeUnified}
          setPreviewDoc={setPreviewDoc}
          onSavePlatformConfig={onSavePlatformConfig}
          onNotify={onNotify}
        />
      )}

      <VendorLicensesAndBillingSection
        lang={lang}
        activeSection={activeSection}
        view={view}
        organisations={organisations}
        licenseKeys={licenseKeys}
        saasBillingInvoices={saasBillingInvoices}
        platformConfig={platformConfig}
        effectivePlans={effectivePlans}
        canMintKeys={canMintKeys}
        canManageRevenue={canManageRevenue}
        keyPlan={keyPlan}
        setKeyPlan={setKeyPlan}
        keyDays={keyDays}
        setKeyDays={setKeyDays}
        keyPrice={keyPrice}
        setKeyPrice={setKeyPrice}
        keyBuyerNote={keyBuyerNote}
        setKeyBuyerNote={setKeyBuyerNote}
        keyBuyerPhone={keyBuyerPhone}
        setKeyBuyerPhone={setKeyBuyerPhone}
        handleGenerateKey={handleGenerateKey}
        handleCopyText={handleCopyText}
        onRevokeLicenseKey={handleRevokeKeyGuarded}
        billTenantId={billTenantId}
        setBillTenantId={setBillTenantId}
        billPlan={billPlan}
        setBillPlan={setBillPlan}
        billDays={billDays}
        setBillDays={setBillDays}
        billBaseAmount={billBaseAmount}
        setBillBaseAmount={setBillBaseAmount}
        billMode={billMode}
        setBillMode={setBillMode}
        billRef={billRef}
        setBillRef={setBillRef}
        handleRecordBilling={handleRecordBilling}
        handleExportRevenueCsv={handleExportRevenueCsv}
        setPreviewDoc={setPreviewDoc}
      />

      {/* TAB 6: CUSTOMER SUPPORT & ONBOARDING DESK */}
      {activeSection === 'support_tools' && view === 'support' && (
        <VendorSupportDeskView
          lang={lang}
          actorName={user.displayName}
          organisations={organisations}
          tickets={vendorTickets}
          onSaveTicket={onSaveVendorTicket}
          onNotify={onNotify}
        />
      )}

      {/* TAB 7: VENDOR ORGANIZATION TEAM & ROLES */}
      {activeSection === 'settings_safety' && view === 'vendor_team' && (
        <VendorTeamView
          lang={lang}
          vendorTeam={vendorTeam}
          onSaveMember={onSaveVendorMember}
          onNotify={onNotify}
        />
      )}

      {activeSection === 'settings_safety' && view === 'platform' && (
        <VendorPlatformSettingsForm
          lang={lang}
          cfgForm={cfgForm}
          setCfgForm={setCfgForm}
          handleSaveConfig={handleSaveConfig}
        />
      )}

      {customer360Org && (
        <VendorCustomer360Modal
          org={customer360Org}
          allOrganisations={organisations}
          lang={lang}
          actorName={user.displayName}
          actorRole={activeVendorRole}
          canManagePlans={canManagePlans}
          canSuspend={canSuspendTenants}
          effectivePlans={effectivePlans}
          invoices={saasBillingInvoices}
          changeLogs={localChangeLogs}
          onClose={() => setCustomer360TenantId(null)}
          onLaunchWizard={(kind, targetOrg) => setActiveWizard({ kind, org: targetOrg })}
          onUpdateTenant={handleUpdateTenantWithUndo}
          onNotify={onNotify}
        />
      )}

      {activeWizard && (
        <VendorActionWizardsModal
          kind={activeWizard.kind}
          org={activeWizard.org}
          lang={lang}
          effectivePlans={effectivePlans}
          onClose={() => setActiveWizard(null)}
          onConfirmApply={async ({ updatedOrg, reason, changeField, oldSummary, newSummary, undoLabelEn, undoLabelHi }) => {
            await handleUpdateTenantWithUndo(updatedOrg, undoLabelEn, undoLabelHi);
            await handleRecordChangeUnified({
              id: `vcl-${Date.now()}`,
              actorUid: user.uid,
              actorName: user.displayName,
              actorRole: activeVendorRole,
              timestamp: getIstDateTimeIso(),
              targetType: activeWizard.kind === 'SUSPEND_REACTIVATE' ? 'TENANT_STATUS' : 'TENANT_MODULE',
              targetId: updatedOrg.tenantId,
              targetName: updatedOrg.companyName,
              field: changeField,
              oldValue: oldSummary,
              newValue: newSummary,
              reason
            });
            onNotify(vText(lang, `Applied change to ${updatedOrg.companyName} (Undo available for 10 min).`, `${updatedOrg.companyName} पर बदलाव लागू हुआ (10 मिनट Undo उपलब्ध)।`));
          }}
        />
      )}

      {safeConfirmReq && (
        <VendorSafeConfirmModal
          request={safeConfirmReq}
          demoMode={demoMode}
          lang={lang}
          onClose={() => setSafeConfirmReq(null)}
          onCompleted={async (reason) => {
            await handleRecordChangeUnified({
              id: `vcl-${Date.now()}`,
              actorUid: user.uid,
              actorName: user.displayName,
              actorRole: activeVendorRole,
              timestamp: getIstDateTimeIso(),
              targetType: safeConfirmReq.auditTargetType,
              targetId: safeConfirmReq.auditTargetId,
              targetName: safeConfirmReq.auditTargetName,
              field: safeConfirmReq.auditField,
              oldValue: safeConfirmReq.auditOldValue,
              newValue: safeConfirmReq.auditNewValue,
              reason
            });
          }}
        />
      )}

      {previewDoc && (
        <VendorDocumentPreviewModal
          lang={lang}
          doc={previewDoc}
          platformConfig={platformConfig}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      <VendorTabletQuickNav
        lang={lang}
        activeSection={activeSection}
        allowedSections={allowedSections}
        canViewRevenue={canViewRevenue}
        onSelectSection={(sec) => openSection(sec)}
      />
    </div>
  );
};
