import type React from 'react';
import type {
  BranchWarehouse,
  OfflineOrderItem,
  PaymentMode,
  Retailer,
  UserProfile
} from '../types/domain';
import type { AppTabId } from '../lib/helpIndex';
import type { useTenantData } from '../hooks/useTenantData';
import type { LiveTenantUsage, TenantAccessDecision } from '../lib/ownerConsoleEngine';
import type { SimulatedTenantStoreState } from '../lib/transactionEngine';
import type { CrudModalType } from '../components/MasterCrudModals';
import type { BulkImportKind } from '../components/BulkImportModal';
import type { NegativeStockClearanceOffer } from '../lib/selfHealingEngine';
import type { UndoDeletionEntry } from '../lib/undoDeletionEngine';

export type TenantDataBag = ReturnType<typeof useTenantData>;

export interface AppHandlerContext extends TenantDataBag {
  user: UserProfile;
  isSuperAdmin: boolean;
  sellerBranch: BranchWarehouse;
  activeCompanyTitle: string;
  tenantAccess: TenantAccessDecision;
  liveTenantUsage: LiveTenantUsage;
  effectiveOnline: boolean;
  payRetailerId: string;
  setPayRetailerId: React.Dispatch<React.SetStateAction<string>>;
  payAmount: number;
  setPayAmount: React.Dispatch<React.SetStateAction<number>>;
  payMode: PaymentMode;
  payRef: string;
  setActiveTab: React.Dispatch<React.SetStateAction<AppTabId>>;
  setStatusBanner: React.Dispatch<React.SetStateAction<string | null>>;
  setCrudModal: React.Dispatch<React.SetStateAction<CrudModalType | null>>;
  setEditingBranch: React.Dispatch<React.SetStateAction<BranchWarehouse | null>>;
  setEditingRetailer: React.Dispatch<React.SetStateAction<Retailer | null>>;
  setBulkImportKind: React.Dispatch<React.SetStateAction<BulkImportKind | null>>;
  setShowSetupWizard: React.Dispatch<React.SetStateAction<boolean>>;
  setNegativeStockOffer: React.Dispatch<React.SetStateAction<NegativeStockClearanceOffer | null>>;
  setPracticeMode: React.Dispatch<React.SetStateAction<boolean>>;
  offlineQueue: OfflineOrderItem[];
  setOfflineQueue: React.Dispatch<React.SetStateAction<OfflineOrderItem[]>>;
  recentDeletions: UndoDeletionEntry[];
  setRecentDeletions: React.Dispatch<React.SetStateAction<UndoDeletionEntry[]>>;
  setDismissedUndoId: React.Dispatch<React.SetStateAction<string | null>>;
  inFlightPaymentRef: React.MutableRefObject<boolean>;
  demoInvoiceSeqRef: React.MutableRefObject<number>;
  pushAudit: (
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
    beforeSummary?: string,
    afterSummary?: string
  ) => void;
  buildDemoSimState: () => SimulatedTenantStoreState;
}
