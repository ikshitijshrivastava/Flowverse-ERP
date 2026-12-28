import React, { Suspense, lazy, useEffect } from 'react';
import { scheduleIdlePreload } from '../lib/modulePreloader';

import { isOwnerLevelRole } from '../lib/rbac';

import { ScreenEmptyStateGuide } from './ScreenEmptyStateGuide';
import { SuiteHomePanel } from './SuiteHomePanel';
import {
  IS_DISTRIBUTIONFLOW_INCLUDED,
  IS_RETAILFLOW_INCLUDED
} from '../lib/productBuildMode';
const RetailFlowWorkspacePanel =
  typeof __PRODUCT_BUILD_MODE__ !== 'undefined' && __PRODUCT_BUILD_MODE__ === 'distributionflow'
    ? (() => null)
    : lazy(() => import('./RetailFlowWorkspacePanel').then((m) => ({ default: m.RetailFlowWorkspacePanel })));

const OwnerConsolePanel = lazy(() => import('./OwnerConsolePanel').then((m) => ({ default: m.OwnerConsolePanel })));
const loadDashboardPanel = () => import('./DashboardPanel');
const DashboardPanel = lazy(() => loadDashboardPanel().then((m) => ({ default: m.DashboardPanel })));
const SalesOrderPortalPanel = lazy(() => import('./SalesOrderPortalPanel').then((m) => ({ default: m.SalesOrderPortalPanel })));
const loadB2bTradeHubPanel = () => import('./b2b/B2bTradeHubPanel');
const B2bTradeHubPanel = lazy(() => loadB2bTradeHubPanel().then((m) => ({ default: m.B2bTradeHubPanel })));
const SupplierPayablesPanel = lazy(() => import('./SupplierPayablesPanel').then((m) => ({ default: m.SupplierPayablesPanel })));
const SchemesAndTransferPanel = lazy(() => import('./SchemesAndTransferPanel').then((m) => ({ default: m.SchemesAndTransferPanel })));
const loadGstBillingPanel = () => import('./GstBillingPanel');
const GstBillingPanel = lazy(() => loadGstBillingPanel().then((m) => ({ default: m.GstBillingPanel })));
const TeamManagementPanel = lazy(() => import('./TeamManagementPanel').then((m) => ({ default: m.TeamManagementPanel })));
const CompanySettingsPanel = lazy(() => import('./CompanySettingsPanel').then((m) => ({ default: m.CompanySettingsPanel })));
const SubscriptionLicenseWidget = lazy(() => import('./SubscriptionLicenseWidget').then((m) => ({ default: m.SubscriptionLicenseWidget })));
const PrincipalBiPanel = lazy(() => import('./PrincipalBiPanel').then((m) => ({ default: m.PrincipalBiPanel })));
const TenantBackupPanel = lazy(() => import('./TenantBackupPanel').then((m) => ({ default: m.TenantBackupPanel })));
const ErpIntegrationPanel = lazy(() => import('./ErpIntegrationPanel').then((m) => ({ default: m.ErpIntegrationPanel })));
const SfaDeliveryPanel = lazy(() => import('./SfaDeliveryPanel').then((m) => ({ default: m.SfaDeliveryPanel })));
const ProcurementPanel = lazy(() => import('./ProcurementCollectionsPanels').then((m) => ({ default: m.ProcurementPanel })));
const CollectionsPanel = lazy(() => import('./ProcurementCollectionsPanels').then((m) => ({ default: m.CollectionsPanel })));
const AccountingPanel = lazy(() => import('./AccountingPanel').then((m) => ({ default: m.AccountingPanel })));
const CashbookPnlPanel = lazy(() => import('./CashbookPnlPanel').then((m) => ({ default: m.CashbookPnlPanel })));
const StockAuditPanel = lazy(() => import('./StockAuditPanel').then((m) => ({ default: m.StockAuditPanel })));
const PartyLedgerPanel = lazy(() => import('./PartyLedgerPanel').then((m) => ({ default: m.PartyLedgerPanel })));
const InventoryPanel = lazy(() => import('./InventoryPanel').then((m) => ({ default: m.InventoryPanel })));
const MastersPanel = lazy(() => import('./MastersPanel').then((m) => ({ default: m.MastersPanel })));
const HelpCenterPanel = lazy(() => import('./HelpCenterPanel').then((m) => ({ default: m.HelpCenterPanel })));
const AuditTrailPanel = lazy(() => import('./AuditTrailPanel').then((m) => ({ default: m.AuditTrailPanel })));
const ExceptionsRegisterPanel = lazy(() => import('./ExceptionsRegisterPanel').then((m) => ({ default: m.ExceptionsRegisterPanel })));
const ExceptionPoliciesCard = lazy(() => import('./ExceptionPoliciesCard').then((m) => ({ default: m.ExceptionPoliciesCard })));
const DayClosePanel = lazy(() => import('./DayClosePanel').then((m) => ({ default: m.DayClosePanel })));
const LanguageSettingsCard = lazy(() => import('./LanguageSettingsCard').then((m) => ({ default: m.LanguageSettingsCard })));
const ReportsHubPanel = lazy(() => import('./reports/ReportsHubPanel').then((m) => ({ default: m.ReportsHubPanel })));

const PanelLoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center rounded-2xl bg-white p-10 text-xs font-medium text-slate-500 shadow-sm">
    Loading module...
  </div>
);

import type { WorkspaceViewsProps } from './AppWorkspaceViewsTypes';
export type { WorkspaceViewsProps };

export const AppWorkspaceViews: React.FC<WorkspaceViewsProps> = ({
  activeTab,
  setActiveTab,
  user,
  lang,
  onChangeLang,
  newBillSignal = 0,
  demoMode,
  practiceMode,
  onStartPracticeMode,
  onWipePracticeMode,
  liveCloud,
  isOnline,
  hiddenTestOfflineUnlocked,
  testOfflineOverride,
  onToggleTestOffline,
  offlineQueue,
  onCaptureOfflineOrder,
  onSyncOfflineOrders,
  onAdjustConflictQty,
  onDismissConflictOrder,
  onOpenSetupWizard,
  isSuperAdmin,
  vendorRole,
  activeCompanyTitle,
  companySettings,
  sellerBranch,
  branches,
  principals,
  retailers,
  products,
  batches,
  schemes,
  stockMovements,
  stockAdjustments,
  purchaseOrders,
  salesOrders,
  estimates,
  invoices,
  creditNotes,
  payments,
  purchaseInvoices,
  debitNotes,
  supplierPayments,
  expenses,
  manualJournals,
  bankReconciliations,
  dayCloses,
  beats,
  customReports,
  onSaveCustomReport,
  onDeleteCustomReport,
  openCustomReportId = null,
  onOpenCustomReport,
  hasOlderHistory = false,
  attendance,
  onSaveBeat,
  onDeleteBeat,
  onSaveAttendance,
  onLogVisitAndUpdateRetailer,
  targets,
  visits,
  setVisits,
  deliveries,
  setDeliveries,
  claims,
  setClaims,
  principalAuthRequests,
  livePrincipalSnapshots,
  auditLogs,
  exceptions,
  exceptionPolicies,
  onSaveExceptionPolicies,
  onRecordException,
  onApproveException,
  onRejectException,
  onToggleExceptionResolved,
  onCreateDirectPurchaseBill,
  onSaveQuickPurchaseBill,
  onQuickCreateRetailer,
  onQuickCreateProduct,
  onUpdateBatchRack,
  onCompleteQuickSale,
  onSaveEstimate,
  onConvertEstimateToInvoice,
  onSameDayEditInvoice,
  onRecordEnhancedPayment,
  onMarkChequeDeposited,
  onMarkChequeCleared,
  onMarkChequeBounced,
  onApplyAdvanceToInvoices,
  onLockDayClose,
  onSavePartyPrice,
  onConvertSalesOrderQuick,
  onDoorstepAdjustChallan,
  onDownloadJsonBackup,
  onDownloadCsvBackup,
  onDeleteRetailer,
  onDeleteProduct,
  onDeleteBranch,
  onDeletePrincipal,
  recentDeletions,
  onUndoDeletion,
  organisations,
  currentTenantOrg,
  licenseKeys,
  saasBillingInvoices,
  vendorLeads,
  vendorTickets,
  vendorTeam,
  vendorChangeLogs,
  onRecordVendorChangeLog,
  mySupportTickets,
  platformConfig,
  teamMembers,
  invites,
  nearExpiry,
  reorderList,
  ageing,
  gstr3b,
  totalBilled,
  totalCollected,
  liveTenantUsage,
  tenantAccess,
  allowedTabsSet,
  diagnosticsInput,
  onOpenWhatsNew,
  onAskVendorToEnable,
  activeProduct = 'DISTRIBUTIONFLOW',
  onSelectProduct,
  onPostRetailStockMovements,
  activeHelpId,
  recordLimit,
  historyWindowDays,
  onLoadMoreRecords,
  onLoadOlderHistory,
  onApplyDataHealthFix,
  searchQuery,
  setSearchQuery,
  payRetailerId,
  setPayRetailerId,
  payAmount,
  setPayAmount,
  payMode,
  setPayMode,
  payRef,
  setPayRef,
  onSwitchDemoVendorRole,
  onLaunchCustomerDemo,
  onOwnerUpdateTenant,
  onOwnerCreateLicenseKey,
  onOwnerRevokeLicenseKey,
  onOwnerRecordSaasBilling,
  onOwnerSavePlatformConfig,
  onSaveVendorLead,
  onSaveVendorTicket,
  onSaveVendorMember,
  onCustomerRaiseSupportTicket,
  onLoadSampleData,
  onSaveSalesOrder,
  onConvertOrderToInvoice,
  onCreateDebitNote,
  onRecordSupplierPayment,
  onSaveScheme,
  onExecuteTransfer,
  onCreateInvoice,
  onCreateCreditNote,
  onCancelInvoice,
  onQuickCollect,
  onCreateInvite,
  onRevokeInvite,
  onUpdateTeamMember,
  onRedeemLicenseKey,
  onSaveCompanySettings,
  onSubmitPrincipalAuthRequest,
  onReviewPrincipalAuthRequest,
  onSyncClaim,
  onRestoreBackup,
  onSaveTarget,
  onSyncVisit,
  onSyncDelivery,
  onDeliveryCashCollected,
  onOpenCrudModal,
  onConfirmGrn,
  onAddManualJournal,
  onToggleBankCleared,
  onRecordExpense,
  onSubmitStockAdjustmentRequest,
  onReviewStockAdjustmentRequest,
  onApplyAuditAdjustments,
  onRecordPayment,
  onReconcilePendingReceipt,
  onReversePayment,
  onOpenScanner,
  onOpenBulkImport,
  onStockAdjustment,
  onAddBranch,
  onEditBranch,
  onAddRetailer,
  onEditRetailer,
  onAddPrincipal,
  onEditPrincipal,
  onAddProduct,
  onEditProduct,
  onAudit,
  onNotify
}) => {
  useEffect(() => {
    const c1 = scheduleIdlePreload('df-dashboard', loadDashboardPanel, 1200);
    const c2 = scheduleIdlePreload('df-billing', loadGstBillingPanel, 2200);
    const c3 = scheduleIdlePreload('df-b2b-hub', loadB2bTradeHubPanel, 3400);
    return () => { c1(); c2(); c3(); };
  }, []);

  return (
    <Suspense fallback={<PanelLoadingFallback />}>
      <ScreenEmptyStateGuide
        activeTab={activeTab}
        lang={lang}
        counts={{
          invoices: invoices.length,
          salesOrders: salesOrders.length,
          schemes: schemes.length,
          purchaseOrders: purchaseOrders.length,
          purchaseInvoices: purchaseInvoices.length,
          batches: batches.length,
          stockAdjustments: stockAdjustments.length,
          payments: payments.length,
          dayCloses: dayCloses.length,
          retailers: retailers.length,
          products: products.length,
          expenses: expenses.length,
          journals: manualJournals.length,
          visits: visits.length,
          deliveries: deliveries.length,
          principals: principals.length,
          claims: claims.length,
          exceptions: exceptions.length,
          teamMembers: teamMembers.length,
          invites: invites.length,
          auditLogs: auditLogs.length
        }}
        onNavigateTab={setActiveTab}
        onQuickAddRetailer={() => onOpenCrudModal('retailer')}
        onQuickAddProduct={() => onOpenCrudModal('product')}
        onQuickAddPrincipal={() => onOpenCrudModal('principal')}
        onQuickAddPO={() => onOpenCrudModal('po')}
        onLoadSampleData={isOwnerLevelRole(user.role) ? () => void onLoadSampleData() : undefined}
      />

      {activeTab === 'suiteHome' && (
        <SuiteHomePanel
          lang={lang}
          companyName={activeCompanyTitle}
          currentTenantOrg={currentTenantOrg}
          activeProduct={activeProduct}
          onSelectProduct={(pid) => onSelectProduct?.(pid)}
          onAskVendorToEnable={(feat, modTitle) => onAskVendorToEnable?.(feat, modTitle)}
        />
      )}

      {IS_RETAILFLOW_INCLUDED && activeTab === 'retail' && (
        <RetailFlowWorkspacePanel
          lang={lang}
          companyName={activeCompanyTitle}
          currentTenantOrg={currentTenantOrg}
          isSuperAdmin={isSuperAdmin}
          user={user}
          companySettings={companySettings}
          products={products}
          batches={batches}
          branches={branches}
          onSubmitLinkedB2BOrder={(so) => void onSaveSalesOrder(so)}
          outletId={branches.find((b) => b.type === 'shop')?.id ?? branches[0]?.id ?? 'shop-main-01'}
          isOnline={isOnline}
          onSyncRetailDoc={
            !demoMode && user.tenantId !== 'demo-kirana-annapurna'
              ? async (collectionName, docId, record) => {
                  const { upsertFirestoreDoc } = await import('../lib/storageService');
                  return upsertFirestoreDoc(user.tenantId, collectionName, { ...record, id: docId });
                }
              : undefined
          }
          onPostSharedStockMovements={onPostRetailStockMovements}
          onPostSharedJournal={onAddManualJournal}
          onAskVendorToEnable={(feat, modTitle) => onAskVendorToEnable?.(feat, modTitle)}
          onNavigateTab={setActiveTab}
          onExportData={() => setActiveTab('saas')}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'ownerConsole' && (
        <OwnerConsolePanel
          user={user}
          isSuperAdmin={isSuperAdmin}
          vendorRole={vendorRole}
          demoMode={demoMode}
          organisations={organisations}
          licenseKeys={licenseKeys}
          saasBillingInvoices={saasBillingInvoices}
          platformConfig={platformConfig}
          vendorLeads={vendorLeads}
          vendorTickets={vendorTickets}
          lang={lang}
          vendorTeam={vendorTeam}
          vendorChangeLogs={vendorChangeLogs}
          onRecordVendorChangeLog={onRecordVendorChangeLog}
          onSwitchDemoVendorRole={onSwitchDemoVendorRole}
          onLaunchCustomerDemo={onLaunchCustomerDemo}
          onUpdateTenant={onOwnerUpdateTenant}
          onCreateLicenseKey={onOwnerCreateLicenseKey}
          onRevokeLicenseKey={onOwnerRevokeLicenseKey}
          onRecordSaasBilling={onOwnerRecordSaasBilling}
          onSavePlatformConfig={onOwnerSavePlatformConfig}
          onSaveVendorLead={onSaveVendorLead}
          onSaveVendorTicket={onSaveVendorTicket}
          onSaveVendorMember={onSaveVendorMember}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'dashboard' && (
        <DashboardPanel
          user={user}
          lang={lang}
          demoMode={demoMode}
          companySettings={companySettings}
          branches={branches}
          retailers={retailers}
          products={products}
          batches={batches}
          purchaseOrders={purchaseOrders}
          invoices={invoices}
          creditNotes={creditNotes}
          exceptions={exceptions}
          visits={visits}
          targets={targets}
          nearExpiry={nearExpiry}
          reorderList={reorderList}
          ageing={ageing}
          gstr3b={gstr3b}
          totalBilled={totalBilled}
          totalCollected={totalCollected}
          onGoToTab={setActiveTab}
          onOpenSetupWizard={onOpenSetupWizard}
          onEditRetailer={onEditRetailer}
          practiceMode={practiceMode}
          onStartPracticeMode={onStartPracticeMode}
          onWipePracticeMode={onWipePracticeMode}
          onDownloadJsonBackup={onDownloadJsonBackup}
          onDownloadCsvBackup={onDownloadCsvBackup}
          customReports={customReports}
          onOpenCustomReport={onOpenCustomReport}
          onLoadSampleData={onLoadSampleData}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'b2bTrade' && (
        <B2bTradeHubPanel
          role={user.role.startsWith('retail') ? 'RETAILER' : 'DISTRIBUTOR'}
          user={user}
          companySettings={companySettings}
          branches={branches.length > 0 ? branches : [sellerBranch]}
          products={products}
          batches={batches}
          retailers={retailers}
          salesOrders={salesOrders}
          lang={lang}
          onQuickCreateRetailer={onQuickCreateRetailer}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'orders' && (
        <SalesOrderPortalPanel
          user={user}
          companySettings={companySettings}
          sellerBranch={sellerBranch}
          retailers={retailers}
          products={products}
          batches={batches}
          schemes={schemes}
          salesOrders={salesOrders}
          invoices={invoices}
          onSaveOrder={onSaveSalesOrder}
          onConvertToInvoice={onConvertOrderToInvoice}
          onQuickCreateRetailer={onQuickCreateRetailer}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'payables' && (
        <SupplierPayablesPanel
          user={user}
          principals={principals}
          salesInvoices={invoices}
          creditNotes={creditNotes}
          purchaseInvoices={purchaseInvoices}
          debitNotes={debitNotes}
          supplierPayments={supplierPayments}
          onCreateDebitNote={onCreateDebitNote}
          onRecordSupplierPayment={onRecordSupplierPayment}
          onCreateDirectPurchaseBill={onCreateDirectPurchaseBill}
          exceptionPolicies={exceptionPolicies}
          onRecordException={onRecordException}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'schemes' && (
        <SchemesAndTransferPanel
          user={user}
          branches={branches}
          products={products}
          batches={batches}
          schemes={schemes}
          stockMovements={stockMovements}
          onSaveScheme={onSaveScheme}
          onExecuteTransfer={onExecuteTransfer}
          historyWindowDays={historyWindowDays}
          onLoadOlderHistory={onLoadOlderHistory}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'billing' && (
        <GstBillingPanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          sellerBranch={sellerBranch}
          retailers={retailers}
          products={products}
          batches={batches}
          schemes={schemes}
          invoices={invoices}
          estimates={estimates}
          salesOrders={salesOrders}
          creditNotes={creditNotes}
          onCreateInvoice={onCreateInvoice}
          onCreateCreditNote={onCreateCreditNote}
          onCancelInvoice={onCancelInvoice}
          onQuickCollect={onQuickCollect}
          historyWindowDays={historyWindowDays}
          onLoadOlderHistory={onLoadOlderHistory}
          exceptionPolicies={exceptionPolicies}
          onRecordException={onRecordException}
          onQuickCreateRetailer={onQuickCreateRetailer}
          onQuickCreateProduct={onQuickCreateProduct}
          onEditRetailerDetails={onEditRetailer}
          onCompleteQuickSale={onCompleteQuickSale}
          onSaveEstimate={onSaveEstimate}
          onConvertEstimateToInvoice={onConvertEstimateToInvoice}
          onSavePartyPrice={onSavePartyPrice}
          onConvertSalesOrderToInvoice={onConvertSalesOrderQuick}
          onDoorstepAdjustChallan={onDoorstepAdjustChallan}
          onSameDayEditInvoice={onSameDayEditInvoice}
          newBillSignal={newBillSignal}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'team' && (
        <TeamManagementPanel
          user={user}
          companyName={activeCompanyTitle}
          branches={branches}
          teamMembers={teamMembers}
          invites={invites}
          maxUsersAllowed={tenantAccess.limits.maxUsers}
          onCreateInvite={onCreateInvite}
          onRevokeInvite={onRevokeInvite}
          onUpdateMember={onUpdateTeamMember}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6">
          <SubscriptionLicenseWidget
            org={currentTenantOrg}
            companyName={activeCompanyTitle}
            tenantId={user.tenantId}
            usage={liveTenantUsage}
            access={tenantAccess}
            platformConfig={platformConfig}
            onRedeemKey={onRedeemLicenseKey}
          />
          <LanguageSettingsCard
            lang={lang}
            onChangeLang={onChangeLang}
            onNotify={onNotify}
          />
          <CompanySettingsPanel
            user={user}
            settings={companySettings}
            onSaveSettings={onSaveCompanySettings}
            onNotify={onNotify}
          />
          <ExceptionPoliciesCard
            user={user}
            lang={lang}
            policies={exceptionPolicies}
            onSavePolicies={onSaveExceptionPolicies}
            onNotify={onNotify}
          />
        </div>
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'principal' && (
        <PrincipalBiPanel
          mode="principal"
          user={user}
          lang={lang}
          companyName={activeCompanyTitle}
          principals={principals}
          snapshots={livePrincipalSnapshots}
          claims={claims}
          setClaims={setClaims}
          authRequests={principalAuthRequests}
          onSubmitAuthRequest={onSubmitPrincipalAuthRequest}
          onReviewAuthRequest={onReviewPrincipalAuthRequest}
          onSyncClaim={onSyncClaim}
          products={products}
          batches={batches}
          invoices={invoices}
          onAudit={onAudit}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'analytics' && (
        <ReportsHubPanel
          dataset={{
            companySettings,
            user,
            teamMembers,
            principals,
            retailers,
            products,
            batches,
            schemes,
            purchaseOrders,
            purchaseInvoices,
            salesOrders,
            invoices,
            creditNotes,
            payments,
            beats,
            attendance,
            visits,
            targets,
            deliveries,
            claims,
            exceptions,
            dayCloses,
            stockMovements,
            stockAdjustments,
            branches
          }}
          lang={lang}
          companyName={activeCompanyTitle}
          customReports={customReports}
          currentTenantOrg={currentTenantOrg}
          isSuperAdmin={isSuperAdmin}
          canAddSavedReport={tenantAccess.canAddSavedReport}
          canAddScheduledReport={tenantAccess.canAddScheduledReport}
          onAskVendorToEnable={onAskVendorToEnable}
          onSaveCustomReport={onSaveCustomReport}
          onDeleteCustomReport={onDeleteCustomReport}
          historyWindowDays={historyWindowDays}
          hasOlderHistory={hasOlderHistory}
          onLoadOlderHistory={onLoadOlderHistory}
          onApplyDataHealthFix={onApplyDataHealthFix}
          initialCustomReportId={openCustomReportId}
          onNavigateTab={setActiveTab}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'saas' && (
        <TenantBackupPanel
          user={user}
          companyName={activeCompanyTitle}
          currentTenantOrg={currentTenantOrg}
          usage={liveTenantUsage}
          access={tenantAccess}
          platformConfig={platformConfig}
          backupCollections={{
            companySettings: [companySettings],
            branches,
            principals,
            retailers,
            products,
            batches,
            schemes,
            stockMovements,
            purchaseOrders,
            salesOrders,
            invoices,
            creditNotes,
            payments,
            purchaseInvoices,
            debitNotes,
            supplierPayments,
            expenses,
            journalEntries: manualJournals,
            bankReconciliations,
            stockAdjustments,
            beats,
            customReports,
            attendance,
            targets,
            visits,
            deliveries,
            claims,
            auditLogs,
            exceptions
          }}
          onRedeemKey={onRedeemLicenseKey}
          onRestoreBackup={onRestoreBackup}
          onAudit={onAudit}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'erp' && (
        <ErpIntegrationPanel
          user={user}
          companySettings={companySettings}
          invoices={invoices}
          creditNotes={creditNotes}
          payments={payments}
          retailers={retailers}
          products={products}
          onAudit={onAudit}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && (activeTab === 'sfa' || activeTab === 'delivery') && (
        <SfaDeliveryPanel
          mode={activeTab}
          user={user}
          lang={lang}
          beats={beats}
          onSaveBeat={onSaveBeat}
          onDeleteBeat={onDeleteBeat}
          attendance={attendance}
          onSaveAttendance={onSaveAttendance}
          onLogVisitAndUpdateRetailer={onLogVisitAndUpdateRetailer}
          retailers={retailers}
          products={products}
          batches={batches}
          sellerBranchId={sellerBranch.id}
          isOnline={isOnline}
          hiddenTestOfflineUnlocked={hiddenTestOfflineUnlocked}
          testOfflineOverride={testOfflineOverride}
          onToggleTestOffline={onToggleTestOffline}
          offlineQueue={offlineQueue}
          onCaptureOfflineOrder={onCaptureOfflineOrder}
          onSyncOfflineOrders={onSyncOfflineOrders}
          onAdjustConflictQty={onAdjustConflictQty}
          onDismissConflictOrder={onDismissConflictOrder}
          visits={visits}
          setVisits={setVisits}
          targets={targets}
          onSaveTarget={onSaveTarget}
          teamMembers={teamMembers}
          invoices={invoices}
          deliveries={deliveries}
          setDeliveries={setDeliveries}
          onSyncVisit={onSyncVisit}
          onSyncDelivery={onSyncDelivery}
          onDeliveryCashCollected={onDeliveryCashCollected}
          onAudit={onAudit}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'procurement' && (
        <ProcurementPanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          branches={branches}
          principals={principals}
          products={products}
          purchaseOrders={purchaseOrders}
          purchaseInvoices={purchaseInvoices}
          exceptionPolicies={exceptionPolicies}
          onOpenCreatePO={() => onOpenCrudModal('po')}
          onConfirmGrn={onConfirmGrn}
          onSaveQuickPurchaseBill={onSaveQuickPurchaseBill}
          onRecordException={onRecordException}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'accounting' && (
        <AccountingPanel
          user={user}
          lang={lang}
          principals={principals}
          retailers={retailers}
          products={products}
          invoices={invoices}
          creditNotes={creditNotes}
          payments={payments}
          purchaseInvoices={purchaseInvoices}
          debitNotes={debitNotes}
          supplierPayments={supplierPayments}
          expenses={expenses}
          manualJournals={manualJournals}
          bankReconciliations={bankReconciliations}
          onAddManualJournal={onAddManualJournal}
          onToggleBankCleared={onToggleBankCleared}
          onNotify={onNotify}
        />
      )}

      {IS_DISTRIBUTIONFLOW_INCLUDED && activeTab === 'cashbook' && (
        <CashbookPnlPanel
          user={user}
          companySettings={companySettings}
          retailers={retailers}
          products={products}
          invoices={invoices}
          creditNotes={creditNotes}
          payments={payments}
          supplierPayments={supplierPayments}
          expenses={expenses}
          onRecordExpense={onRecordExpense}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'stockAudit' && (
        <StockAuditPanel
          user={user}
          lang={lang}
          branches={branches}
          products={products}
          batches={batches}
          stockAdjustments={stockAdjustments}
          exceptionPolicies={exceptionPolicies}
          onSubmitAdjustmentRequest={onSubmitStockAdjustmentRequest}
          onReviewAdjustmentRequest={onReviewStockAdjustmentRequest}
          onApplyAuditAdjustments={onApplyAuditAdjustments}
          onUpdateBatchRack={onUpdateBatchRack}
          onRecordException={onRecordException}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'ledger' && (
        <PartyLedgerPanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          retailers={retailers}
          invoices={invoices}
          payments={payments}
          creditNotes={creditNotes}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'dayClose' && (
        <DayClosePanel
          user={user}
          lang={lang}
          invoices={invoices}
          payments={payments}
          expenses={expenses}
          exceptions={exceptions}
          dayCloses={dayCloses}
          onLockDayClose={onLockDayClose}
          onGoToExceptions={() => setActiveTab('exceptions')}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'collections' && (
        <CollectionsPanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          retailers={retailers}
          invoices={invoices}
          payments={payments}
          ageing={ageing}
          payRetailerId={payRetailerId}
          setPayRetailerId={setPayRetailerId}
          payAmount={payAmount}
          setPayAmount={setPayAmount}
          payMode={payMode}
          setPayMode={setPayMode}
          payRef={payRef}
          setPayRef={setPayRef}
          onRecordPayment={onRecordPayment}
          onReconcilePendingReceipt={onReconcilePendingReceipt}
          onReversePayment={onReversePayment}
          historyWindowDays={historyWindowDays}
          onLoadOlderHistory={onLoadOlderHistory}
          exceptionPolicies={exceptionPolicies}
          onRecordEnhancedPayment={onRecordEnhancedPayment}
          onMarkChequeDeposited={onMarkChequeDeposited}
          onMarkChequeCleared={onMarkChequeCleared}
          onMarkChequeBounced={onMarkChequeBounced}
          onApplyAdvanceToInvoices={onApplyAdvanceToInvoices}
          onRecordException={onRecordException}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'inventory' && (
        <InventoryPanel
          user={user}
          lang={lang}
          branches={branches}
          products={products}
          batches={batches}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenScanner={onOpenScanner}
          onOpenAddSku={onAddProduct}
          onOpenBulkImportBatches={() => onOpenBulkImport('batches')}
          onStockAdjustment={onStockAdjustment}
        />
      )}

      {activeTab === 'masters' && (
        <MastersPanel
          user={user}
          lang={lang}
          branches={branches}
          retailers={retailers}
          principals={principals}
          products={products}
          onOpenBulkImport={onOpenBulkImport}
          onAddBranch={onAddBranch}
          onEditBranch={onEditBranch}
          onAddRetailer={onAddRetailer}
          onEditRetailer={onEditRetailer}
          onAddPrincipal={onAddPrincipal}
          onEditPrincipal={onEditPrincipal}
          onAddProduct={onAddProduct}
          onEditProduct={onEditProduct}
          onDeleteRetailer={onDeleteRetailer}
          onDeleteProduct={onDeleteProduct}
          onDeleteBranch={onDeleteBranch}
          onDeletePrincipal={onDeletePrincipal}
          recentDeletions={recentDeletions}
          onUndoDeletion={onUndoDeletion}
        />
      )}

      {activeTab === 'help' && (
        <HelpCenterPanel
          initialArticleId={activeHelpId}
          lang={lang}
          isSuperAdmin={isSuperAdmin}
          allowedTabs={allowedTabsSet}
          mySupportTickets={mySupportTickets}
          onSubmitSupportTicket={onCustomerRaiseSupportTicket}
          onGoToTab={setActiveTab}
        />
      )}

      {activeTab === 'exceptions' && (
        <ExceptionsRegisterPanel
          user={user}
          lang={lang}
          exceptions={exceptions}
          historyWindowDays={historyWindowDays}
          onLoadOlderHistory={onLoadOlderHistory}
          onApproveException={onApproveException}
          onRejectException={onRejectException}
          onToggleResolved={onToggleExceptionResolved}
          onOpenSettings={() => setActiveTab('settings')}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'audit' && (
        <AuditTrailPanel
          user={user}
          lang={lang}
          auditLogs={auditLogs}
          liveCloud={liveCloud}
          recordLimit={recordLimit}
          historyWindowDays={historyWindowDays}
          onLoadMoreRecords={onLoadMoreRecords}
          onLoadOlderHistory={onLoadOlderHistory}
        />
      )}
    </Suspense>
  );
};
