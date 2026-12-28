import React, { useState } from 'react';
import {
  Sparkles, Package, MapPin, ClipboardCheck, ArrowRight, CheckCircle2,
  FileText, IndianRupee, BookText, Truck, Database
} from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  CreditNote,
  ExceptionRecord,
  FieldVisit,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  PurchaseOrder,
  Retailer,
  SalesTarget,
  UserProfile
} from '../types/domain';
import { AgeingBuckets } from '../lib/orderToCashEngine';
import { Gstr3bSummary } from '../lib/payablesAndGstr3bEngine';
import { ReorderSuggestion } from '../lib/fefoEngine';
import { AppTabId } from '../lib/helpIndex';
import { formatINR } from '../lib/indianFormat';
import { isOwnerLevelRole } from '../lib/rbac';
import { t } from '../lib/i18n';
import { VisualChartsWidget } from './VisualChartsWidget';
import { computeOnboardingChecklist } from '../lib/commercialGrowthEngine';
import { getWeeklyStockCountReminder, snoozeWeeklyStockCountReminder } from '../lib/physicalCountEngine';
import { computeDashboardToFixItems } from '../lib/selfHealingEngine';
import { getWeeklyBackupReminder, snoozeWeeklyBackupReminder } from '../lib/localBackupEngine';
import { FieldHint } from './FieldHint';
import type { CustomReportDefinition } from '../lib/reports/customReportTypes';
import { canUserViewCustomReport, getDueCustomReportReminders } from '../lib/reports/customReportEngine';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  demoMode: boolean;
  companySettings?: CompanySettings;
  branches?: BranchWarehouse[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  purchaseOrders: PurchaseOrder[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  exceptions?: ExceptionRecord[];
  visits: FieldVisit[];
  targets: SalesTarget[];
  nearExpiry: InventoryBatch[];
  reorderList: ReorderSuggestion[];
  ageing: AgeingBuckets;
  gstr3b: Gstr3bSummary;
  totalBilled: number;
  totalCollected: number;
  onGoToTab: (tab: AppTabId) => void;
  onOpenSetupWizard?: () => void;
  onEditRetailer?: (r: Retailer) => void;
  practiceMode?: boolean;
  onStartPracticeMode?: () => void;
  onWipePracticeMode?: () => void;
  onDownloadJsonBackup?: () => void;
  onDownloadCsvBackup?: () => void;
  customReports?: CustomReportDefinition[];
  onOpenCustomReport?: (reportId: string) => void;
  onLoadSampleData: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface QuickActionCard {
  tab: AppTabId;
  titleKey: string;
  descKey: string;
  accent: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export const DashboardPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  demoMode,
  companySettings,
  branches = [],
  retailers,
  products,
  batches,
  purchaseOrders,
  invoices,
  creditNotes,
  exceptions = [],
  visits,
  targets,
  nearExpiry,
  reorderList,
  ageing,
  gstr3b,
  totalBilled,
  totalCollected,
  onGoToTab,
  onOpenSetupWizard,
  onEditRetailer,
  practiceMode = false,
  onStartPracticeMode,
  onWipePracticeMode,
  onDownloadJsonBackup,
  onDownloadCsvBackup,
  customReports = [],
  onOpenCustomReport,
  onLoadSampleData,
  onNotify
}) => {
  const [reminderRefresh, setReminderRefresh] = useState<number>(0);
  void reminderRefresh;
  const weeklyCountReminder = getWeeklyStockCountReminder(user.tenantId);
  const weeklyBackupReminder = getWeeklyBackupReminder(user.tenantId);

  const WeeklyBackupBanner =
    (isOwnerLevelRole(user.role) || user.role === 'accountant') &&
    weeklyBackupReminder.isDue &&
    (onDownloadJsonBackup || onDownloadCsvBackup) ? (
      <div
        data-testid="dashboard-weekly-backup-reminder"
        data-recording-hide="true"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-950 shadow-sm"
      >
        <div>
          <p className="font-bold">{t(lang, 'backupNowTitle')}</p>
          <p className="text-[11px] text-indigo-800">{weeklyBackupReminder.message}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onDownloadJsonBackup && (
            <button
              type="button"
              data-testid="dashboard-backup-json-btn"
              onClick={() => {
                onDownloadJsonBackup();
                setReminderRefresh((n) => n + 1);
              }}
              className="min-h-[44px] rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700"
            >
              {t(lang, 'backupJsonBtn')}
            </button>
          )}
          {onDownloadCsvBackup && (
            <button
              type="button"
              data-testid="dashboard-backup-csv-btn"
              onClick={() => {
                onDownloadCsvBackup();
                setReminderRefresh((n) => n + 1);
              }}
              className="min-h-[44px] rounded-xl border border-indigo-300 bg-white px-4 py-2 font-bold text-indigo-800 hover:bg-indigo-100"
            >
              {t(lang, 'backupCsvBtn')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              snoozeWeeklyBackupReminder(user.tenantId, 7);
              setReminderRefresh((n) => n + 1);
              onNotify('Weekly backup reminder snoozed for 7 days.');
            }}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100"
          >
            {t(lang, 'pscRemindNextWeek')}
          </button>
        </div>
      </div>
    ) : null;

  const WeeklyCountBanner =
    (isOwnerLevelRole(user.role) || user.role === 'warehouse_manager') &&
    weeklyCountReminder.isDue &&
    batches.length > 0 ? (
      <div
        data-testid="dashboard-weekly-stock-reminder"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 shadow-sm"
      >
        <div>
          <p className="font-bold">{t(lang, 'pscWeeklyReminder')}</p>
          <p className="text-[11px] text-amber-800">{weeklyCountReminder.message}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onGoToTab('stockAudit')}
            className="rounded-xl bg-amber-600 px-3.5 py-2 font-bold text-white hover:bg-amber-700"
          >
            {t(lang, 'pscStartCount')}
          </button>
          <button
            type="button"
            onClick={() => {
              snoozeWeeklyStockCountReminder(user.tenantId, 7);
              setReminderRefresh((n) => n + 1);
              onNotify('Weekly stock count reminder snoozed for 7 days.');
            }}
            className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold text-amber-900 hover:bg-amber-100"
          >
            {t(lang, 'pscRemindNextWeek')}
          </button>
        </div>
      </div>
    ) : null;

  const toFixItems = computeDashboardToFixItems({
    batches,
    products,
    invoices,
    retailers,
    exceptions,
    companySettings
  });

  const ToFixCard =
    (isOwnerLevelRole(user.role) || user.role === 'accountant' || user.role === 'warehouse_manager' || user.role === 'sales_manager') &&
    toFixItems.length > 0 ? (
      <div
        data-testid="dashboard-to-fix-card"
        className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-rose-900">
              {t(lang, 'toFixTitle')} ({toFixItems.reduce((s, i) => s + i.count, 0)})
            </h2>
            <p className="text-[11px] text-slate-500">
              Tap &ldquo;{t(lang, 'fixNowBtn')}&rdquo; on any item below to resolve it immediately.
            </p>
          </div>
          <span className="rounded-full bg-rose-100 px-3 py-1 text-[11px] font-bold text-rose-700">
            {toFixItems.length} categor{toFixItems.length === 1 ? 'y' : 'ies'}
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {toFixItems.map((item) => (
            <div
              key={item.id}
              data-testid={`to-fix-row-${item.id}`}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                item.severity === 'HIGH'
                  ? 'border-rose-200 bg-rose-50/50'
                  : 'border-amber-200 bg-amber-50/50'
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900">
                  {item.title}{' '}
                  <span className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${item.severity === 'HIGH' ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'}`}>
                    {item.count}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">{item.subtitle}</p>
              </div>
              <button
                type="button"
                data-testid={`to-fix-btn-${item.id}`}
                onClick={() => {
                  if (item.id === 'PENDING_PARTY_DETAILS' && item.firstRetailerToEdit && onEditRetailer) {
                    onEditRetailer(item.firstRetailerToEdit);
                  } else {
                    onGoToTab(item.targetTab);
                  }
                }}
                className="min-h-[44px] shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                {t(lang, 'fixNowBtn')} →
              </button>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  const canViewFinanceOverview =
    isOwnerLevelRole(user.role) ||
    user.role === 'accountant' ||
    user.role === 'sales_manager';

  const getRoleQuickActions = (): QuickActionCard[] => {
    if (user.role === 'warehouse_manager') {
      return [
        { tab: 'procurement', titleKey: 'qaReceiveStock', descKey: 'qaReceiveStockDesc', accent: 'bg-emerald-600 text-white', Icon: Package },
        { tab: 'inventory', titleKey: 'qaCheckStock', descKey: 'qaCheckStockDesc', accent: 'bg-indigo-600 text-white', Icon: Package },
        { tab: 'delivery', titleKey: 'qaMyDeliveries', descKey: 'qaMyDeliveriesDesc', accent: 'bg-slate-900 text-white', Icon: Truck }
      ];
    }
    if (user.role === 'sales_rep') {
      return [
        { tab: 'sfa', titleKey: 'qaStartBeat', descKey: 'qaStartBeatDesc', accent: 'bg-indigo-600 text-white', Icon: MapPin },
        { tab: 'orders', titleKey: 'qaAddOrder', descKey: 'qaAddOrderDesc', accent: 'bg-slate-900 text-white', Icon: ClipboardCheck },
        { tab: 'collections', titleKey: 'qaCollectMoney', descKey: 'qaCollectMoneyDesc', accent: 'bg-emerald-600 text-white', Icon: IndianRupee }
      ];
    }
    if (user.role === 'accountant') {
      return [
        { tab: 'billing', titleKey: 'qaCreateBill', descKey: 'qaCreateBillDesc', accent: 'bg-indigo-600 text-white', Icon: FileText },
        { tab: 'collections', titleKey: 'qaCollectMoney', descKey: 'qaCollectMoneyDesc', accent: 'bg-emerald-600 text-white', Icon: IndianRupee },
        { tab: 'ledger', titleKey: 'qaPartyStatement', descKey: 'qaPartyStatementDesc', accent: 'bg-slate-900 text-white', Icon: BookText },
        { tab: 'erp', titleKey: 'qaFileGst', descKey: 'qaFileGstDesc', accent: 'bg-amber-600 text-white', Icon: Database }
      ];
    }
    return [
      { tab: 'billing', titleKey: 'qaCreateBill', descKey: 'qaCreateBillDesc', accent: 'bg-indigo-600 text-white', Icon: FileText },
      { tab: 'collections', titleKey: 'qaCollectMoney', descKey: 'qaCollectMoneyDesc', accent: 'bg-emerald-600 text-white', Icon: IndianRupee },
      { tab: 'procurement', titleKey: 'qaReceiveStock', descKey: 'qaReceiveStockDesc', accent: 'bg-slate-900 text-white', Icon: Package },
      { tab: 'ledger', titleKey: 'qaPartyStatement', descKey: 'qaPartyStatementDesc', accent: 'bg-amber-600 text-white', Icon: BookText }
    ];
  };

  const quickActions = getRoleQuickActions();

  const QuickActionsStrip = (
    <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
      <h2 className="text-sm font-bold text-slate-900">{t(lang, 'quickActionsTitle')}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map(({ tab, titleKey, descKey, accent, Icon }) => (
          <button
            key={tab}
            type="button"
            onClick={() => onGoToTab(tab)}
            className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 active:scale-[0.99]"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-slate-900">{t(lang, titleKey)}</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">{t(lang, descKey)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  // ===== WAREHOUSE MANAGER DASHBOARD =====
  if (user.role === 'warehouse_manager') {
    const openPos = purchaseOrders.filter((p) => p.status !== 'RECEIVED').length;
    const totalUnits = batches.reduce((s, b) => s + b.qtyAvailable, 0);

    return (
      <div className="space-y-6">
        {QuickActionsStrip}
        {ToFixCard}
        {WeeklyCountBanner}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">
              Active Stock Units
              <FieldHint term="FEFO Stock" explanation="First-Expired, First-Out: batches expiring soonest are automatically picked first during billing." />
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">{totalUnits}</p>
            <p className="text-[11px] text-slate-500">{batches.length} FEFO Batch(es)</p>
          </div>
          <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
            <p className="text-xs text-indigo-700">Pending GRNs (Open POs)</p>
            <p className="mt-1 text-xl font-bold text-indigo-900">{openPos}</p>
          </div>
          <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
            <p className="text-xs text-amber-700">{t(lang, 'nearExpiry60d')}</p>
            <p className="mt-1 text-xl font-bold text-amber-800">{nearExpiry.length}</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4 shadow-sm">
            <p className="text-xs text-rose-700">{t(lang, 'reorderAlerts')}</p>
            <p className="mt-1 text-xl font-bold text-rose-800">{reorderList.length}</p>
          </div>
        </div>

        {reorderList.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-rose-700">{t(lang, 'autoReorderTitle')}</h2>
            <div className="space-y-2">
              {reorderList.map((r) => (
                <div key={r.sku.id} className="flex items-center justify-between rounded-xl bg-rose-50/60 px-3 py-2 text-xs">
                  <span className="font-medium text-slate-800">{r.sku.name} ({r.sku.skuCode})</span>
                  <span className="text-rose-700">
                    Stock: <strong>{r.currentStock}</strong> / Min: {r.reorderLevel} → Order <strong>{r.suggestedOrderQty}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===== FIELD SALES REP DASHBOARD =====
  if (user.role === 'sales_rep') {
    const myRetailers =
      user.territoryIds.length > 0
        ? retailers.filter((r) => user.territoryIds.includes(r.territory))
        : retailers;
    const myVisits =
      user.territoryIds.length > 0
        ? visits.filter((v) => user.territoryIds.includes(v.territory))
        : visits;
    const completedVisits = myVisits.filter((v) => v.status === 'CHECKED_IN' || v.status === 'ORDER_BOOKED').length;

    return (
      <div className="space-y-6">
        {QuickActionsStrip}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">My Territory Outlets</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{myRetailers.length}</p>
            <p className="text-[11px] text-slate-500">{user.territoryIds.join(', ') || 'Assigned Beats'}</p>
          </div>
          <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
            <p className="text-xs text-indigo-700">Today&apos;s Beat Progress</p>
            <p className="mt-1 text-xl font-bold text-indigo-900">{completedVisits} / {myVisits.length}</p>
            <p className="text-[11px] text-indigo-700">Visited outlets</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
            <p className="text-xs text-emerald-700">Active Monthly Targets</p>
            <p className="mt-1 text-xl font-bold text-emerald-900">{targets.length}</p>
          </div>
        </div>
      </div>
    );
  }

  // ===== EXECUTIVE MANAGEMENT DASHBOARD (Owner / Accountant / Sales Manager) =====
  const onboarding = companySettings
    ? computeOnboardingChecklist({
        companySettings,
        branches,
        retailers,
        products,
        batches,
        invoices
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Zero-Training Primary Quick Actions */}
      {QuickActionsStrip}
      {ToFixCard}
      {WeeklyBackupBanner}
      {WeeklyCountBanner}

      {isOwnerLevelRole(user.role) && !practiceMode && onStartPracticeMode && (
        <div
          data-testid="dashboard-practice-mode-card"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs shadow-sm"
        >
          <div>
            <p className="text-sm font-bold text-indigo-950">{t(lang, 'startPracticeModeBtn')}</p>
            <p className="text-[11px] text-indigo-800">
              Try billing, unit conversions (BOX → PCS), WhatsApp reminders &amp; stock counts with sample data — wipes cleanly in 1 tap without touching your real books.
            </p>
          </div>
          <button
            type="button"
            data-testid="start-practice-mode-btn"
            onClick={onStartPracticeMode}
            className="min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            {t(lang, 'startPracticeModeBtn')}
          </button>
        </div>
      )}
      {practiceMode && onWipePracticeMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-300 bg-purple-50 p-4 text-xs shadow-sm">
          <p className="font-bold text-purple-900">{t(lang, 'practiceModeActiveBanner')}</p>
          <button
            type="button"
            onClick={onWipePracticeMode}
            className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700"
          >
            {t(lang, 'wipePracticeDataBtn')}
          </button>
        </div>
      )}

      {/* Clean New-Account Onboarding Banner (Load Sample Starter Data strictly locked to Distributor Owner) */}
      {!demoMode && isOwnerLevelRole(user.role) && retailers.length === 0 && products.length === 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-indigo-800 font-bold text-sm">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            {t(lang, 'emptyWorkspaceTitle')}
          </div>
          <p className="text-xs text-slate-600">{t(lang, 'emptyWorkspaceDesc')}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onGoToTab('settings')}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              1. {t(lang, 'settings')}
            </button>
            <button
              onClick={() => onGoToTab('masters')}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              2. {t(lang, 'masters')}
            </button>
            <button
              onClick={() =>
                void onLoadSampleData().then(() =>
                  onNotify('Loaded optional sample starter data into your workspace.')
                )
              }
              className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              Load Sample Starter Data
            </button>
          </div>
        </div>
      )}

      {/* Guided Go-Live Setup Checklist (Distributor Owner only, auto-hides at 100%) */}
      {isOwnerLevelRole(user.role) && onboarding && !onboarding.isComplete && (
        <div className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t(lang, 'goLiveTitle')}</h2>
              <p className="text-slate-500">
                {onboarding.completedCount} / {onboarding.totalCount} ({onboarding.percentComplete}%)
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onOpenSetupWizard && (
                <button
                  type="button"
                  onClick={onOpenSetupWizard}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                >
                  Open Setup Wizard
                </button>
              )}
              <span className="rounded-full bg-indigo-50 px-3 py-1 font-bold text-indigo-700">
                {onboarding.percentComplete}% {t(lang, 'goLiveReady')}
              </span>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${onboarding.percentComplete}%` }} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {onboarding.steps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onGoToTab(step.targetTab)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  step.completed
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
                }`}
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className={`h-4 w-4 shrink-0 ${step.completed ? 'text-emerald-600' : 'text-slate-300'}`} />
                  {step.label}
                </span>
                {!step.completed && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {canViewFinanceOverview && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">
                {t(lang, 'totalReceivables')}
                <FieldHint term="Receivables (Udhaar)" explanation="Total unpaid amount owed to you by all retailers across open GST invoices." />
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">{formatINR(ageing.totalOutstanding)}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">{t(lang, 'invoicesAndCns')}</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{invoices.length} / {creditNotes.length}</p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
              <p className="text-xs text-amber-700">{t(lang, 'nearExpiry60d')}</p>
              <p className="mt-1 text-xl font-bold text-amber-800">{nearExpiry.length}</p>
            </div>
            <div className="rounded-2xl bg-rose-50 p-4 shadow-sm">
              <p className="text-xs text-rose-700">{t(lang, 'reorderAlerts')}</p>
              <p className="mt-1 text-xl font-bold text-rose-800">{reorderList.length}</p>
            </div>
          </div>

          {/* Phase 35: Pinned Custom Reports & Due Report Reminders on Home */}
      {(() => {
        const pinnedHome = customReports.filter((r) => r.pinnedToHome && canUserViewCustomReport(user, r));
        const dueRem = getDueCustomReportReminders(customReports, user);
        if (pinnedHome.length === 0 && dueRem.length === 0) return null;
        return (
          <div data-testid="dashboard-pinned-custom-reports" className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                {lang === 'hinglish' || lang === 'hi' ? 'पिन की गई Custom Reports और रिमाइंडर' : 'Pinned Custom Reports & Reminders'}
              </h2>
              <button
                type="button"
                onClick={() => onGoToTab('analytics')}
                className="min-h-[38px] rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700"
              >
                {lang === 'hinglish' || lang === 'hi' ? 'सभी Reports →' : 'All Reports →'}
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {pinnedHome.map((cr) => (
                <button
                  key={cr.id}
                  type="button"
                  data-testid={`home-pinned-report-${cr.id}`}
                  onClick={() => (onOpenCustomReport ? onOpenCustomReport(cr.id) : onGoToTab('analytics'))}
                  className="flex min-h-[52px] items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 text-left text-xs font-bold text-indigo-950 hover:bg-indigo-100/70"
                >
                  <span className="truncate">★ {cr.name}</span>
                  <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[10px] text-indigo-700">
                    {cr.charts.length}ch →
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      <VisualChartsWidget
            ageing={ageing}
            gstr3b={gstr3b}
            totalBilled={totalBilled}
            totalCollected={totalCollected}
          />
        </>
      )}

      {reorderList.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-rose-700">{t(lang, 'autoReorderTitle')}</h2>
          <div className="space-y-2">
            {reorderList.map((r) => (
              <div key={r.sku.id} className="flex items-center justify-between rounded-xl bg-rose-50/60 px-3 py-2 text-xs">
                <span className="font-medium text-slate-800">{r.sku.name} ({r.sku.skuCode})</span>
                <span className="text-rose-700">
                  Stock: <strong>{r.currentStock}</strong> / Min: {r.reorderLevel} → Order <strong>{r.suggestedOrderQty}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
