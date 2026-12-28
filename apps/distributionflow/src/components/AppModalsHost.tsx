import React, { Suspense, lazy } from 'react';
import {
  AppLanguage, BranchWarehouse, GSTInvoice, InventoryBatch,
  PrincipalCompany, ProductSKU, PurchaseOrder, Retailer, SaasFeatureFlag
} from '../types/domain';
import { AppTabId } from '../lib/helpIndex';
import { OperationalAlert } from '../lib/cashbookAndStockAuditEngine';
import { t } from '../lib/i18n';
import { SetupWizardProgress, SetupWizardStepId } from '../lib/setupWizardEngine';
import { NegativeStockClearanceOffer } from '../lib/selfHealingEngine';
import { NegativeStockClearanceModal } from './NegativeStockClearanceModal';
import type { CrudModalType } from './MasterCrudModals';
import type { BulkImportKind } from './BulkImportModal';

const GlobalSearchModal = lazy(() => import('./GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })));
const MasterCrudModals = lazy(() => import('./MasterCrudModals').then((m) => ({ default: m.MasterCrudModals })));
const BulkImportModal = lazy(() => import('./BulkImportModal').then((m) => ({ default: m.BulkImportModal })));
const SmartAlertsModal = lazy(() => import('./SmartAlertsModal').then((m) => ({ default: m.SmartAlertsModal })));
const BarcodeScannerModal = lazy(() => import('./BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal })));
const FirstLoginSetupWizard = lazy(() => import('./FirstLoginSetupWizard').then((m) => ({ default: m.FirstLoginSetupWizard })));

interface ModalsHostProps {
  lang: AppLanguage;
  showGlobalSearch: boolean;
  setShowGlobalSearch: (v: boolean) => void;
  retailers: Retailer[];
  products: ProductSKU[];
  invoices: GSTInvoice[];
  purchaseOrders: PurchaseOrder[];
  principals: PrincipalCompany[];
  branches: BranchWarehouse[];
  allowedTabsSet: Set<AppTabId>;
  lockedTabsMap?: Partial<Record<AppTabId, SaasFeatureFlag>>;
  onNavigate: (tab: AppTabId, helpId?: string) => void;
  crudModal: CrudModalType | null;
  editingRetailer: Retailer | null;
  editingProduct: ProductSKU | null;
  editingBranch: BranchWarehouse | null;
  editingPrincipal: PrincipalCompany | null;
  onCloseCrud: () => void;
  onSaveRetailer: (r: Retailer) => void;
  onSaveProduct: (p: ProductSKU) => void;
  onSaveBranch: (b: BranchWarehouse) => void;
  onSavePrincipal: (pr: PrincipalCompany) => void;
  onSavePO: (po: PurchaseOrder) => void;
  bulkImportKind: BulkImportKind | null;
  setBulkImportKind: (k: BulkImportKind | null) => void;
  onImportRetailers: (items: Retailer[]) => void;
  onImportProducts: (items: ProductSKU[]) => void;
  onImportBatches: (items: InventoryBatch[]) => void;
  showAlerts: boolean;
  setShowAlerts: (v: boolean) => void;
  operationalAlerts: OperationalAlert[];
  onJumpToTab: (tab: AppTabId) => void;
  showLogoutGuard: boolean;
  setShowLogoutGuard: (v: boolean) => void;
  pendingSyncsCount: number;
  onSyncNowAndClose: () => void;
  onConfirmLogoutAnyway: () => void;
  showScanner: boolean;
  setShowScanner: (v: boolean) => void;
  onBarcodeDetected: (code: string) => void;
  showSetupWizard: boolean;
  setupWizardCompanyName: string;
  setupWizardProgress: SetupWizardProgress;
  onSetupWizardStepAction: (stepId: SetupWizardStepId) => void;
  onCloseSetupWizard: () => void;
  negativeStockOffer?: NegativeStockClearanceOffer | null;
  onConfirmClearNegativeStock?: (offer: NegativeStockClearanceOffer) => void;
  onDismissNegativeStockOffer?: () => void;
}

export const AppModalsHost: React.FC<ModalsHostProps> = ({
  lang,
  showGlobalSearch,
  setShowGlobalSearch,
  retailers,
  products,
  invoices,
  purchaseOrders,
  principals,
  branches,
  allowedTabsSet,
  lockedTabsMap = {},
  onNavigate,
  crudModal,
  editingRetailer,
  editingProduct,
  editingBranch,
  editingPrincipal,
  onCloseCrud,
  onSaveRetailer,
  onSaveProduct,
  onSaveBranch,
  onSavePrincipal,
  onSavePO,
  bulkImportKind,
  setBulkImportKind,
  onImportRetailers,
  onImportProducts,
  onImportBatches,
  showAlerts,
  setShowAlerts,
  operationalAlerts,
  onJumpToTab,
  showLogoutGuard,
  setShowLogoutGuard,
  pendingSyncsCount,
  onSyncNowAndClose,
  onConfirmLogoutAnyway,
  showScanner,
  setShowScanner,
  onBarcodeDetected,
  showSetupWizard,
  setupWizardCompanyName,
  setupWizardProgress,
  onSetupWizardStepAction,
  onCloseSetupWizard,
  negativeStockOffer = null,
  onConfirmClearNegativeStock,
  onDismissNegativeStockOffer
}) => {
  return (
    <Suspense fallback={null}>
      {showGlobalSearch && (
        <GlobalSearchModal
          isOpen={showGlobalSearch}
          onClose={() => setShowGlobalSearch(false)}
          data={{ retailers, products, invoices, purchaseOrders }}
          lang={lang}
          allowedTabs={allowedTabsSet}
          lockedTabsMap={lockedTabsMap}
          onNavigate={onNavigate}
        />
      )}

      {crudModal && (
        <MasterCrudModals
          type={crudModal}
          lang={lang}
          editingRetailer={editingRetailer}
          editingProduct={editingProduct}
          editingBranch={editingBranch}
          editingPrincipal={editingPrincipal}
          principals={principals}
          branches={branches}
          products={products}
          onClose={onCloseCrud}
          onSaveRetailer={onSaveRetailer}
          onSaveProduct={onSaveProduct}
          onSaveBranch={onSaveBranch}
          onSavePrincipal={onSavePrincipal}
          onSavePO={onSavePO}
        />
      )}

      {bulkImportKind && (
        <BulkImportModal
          initialKind={bulkImportKind}
          principals={principals}
          branches={branches}
          products={products}
          onClose={() => setBulkImportKind(null)}
          onImportRetailers={onImportRetailers}
          onImportProducts={onImportProducts}
          onImportBatches={onImportBatches}
        />
      )}

      {showAlerts && (
        <SmartAlertsModal
          isOpen={showAlerts}
          alerts={operationalAlerts}
          onClose={() => setShowAlerts(false)}
          onJumpToTab={onJumpToTab}
        />
      )}

      {showLogoutGuard && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4"
          onClick={() => setShowLogoutGuard(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-rose-700">{t(lang, 'logoutPendingTitle')}</h3>
            <p className="text-slate-600">
              {t(lang, 'logoutPendingDesc')} (<strong>{pendingSyncsCount}</strong> record(s) queued locally).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onSyncNowAndClose}
                className="flex-1 rounded-xl bg-indigo-600 px-3.5 py-2.5 font-semibold text-white hover:bg-indigo-700"
              >
                {t(lang, 'syncNowBtn')}
              </button>
              <button
                type="button"
                onClick={onConfirmLogoutAnyway}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-700 hover:bg-rose-100"
              >
                {t(lang, 'logoutAnywayBtn')}
              </button>
              <button
                type="button"
                onClick={() => setShowLogoutGuard(false)}
                className="rounded-xl bg-slate-100 px-3.5 py-2.5 font-semibold text-slate-700"
              >
                {t(lang, 'cancelBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSetupWizard && (
        <FirstLoginSetupWizard
          isOpen={showSetupWizard}
          companyName={setupWizardCompanyName}
          progress={setupWizardProgress}
          onActionStep={onSetupWizardStepAction}
          onClose={onCloseSetupWizard}
        />
      )}

      {negativeStockOffer && onConfirmClearNegativeStock && onDismissNegativeStockOffer && (
        <NegativeStockClearanceModal
          offer={negativeStockOffer}
          lang={lang}
          onConfirmClear={onConfirmClearNegativeStock}
          onDismiss={onDismissNegativeStockOffer}
        />
      )}

      {showScanner && (
        <BarcodeScannerModal
          onDetected={onBarcodeDetected}
          onClose={() => setShowScanner(false)}
        />
      )}
    </Suspense>
  );
};
