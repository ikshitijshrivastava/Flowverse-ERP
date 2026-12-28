import {
  BranchWarehouse,
  CompanySettings,
  GSTInvoice,
  ProductSKU,
  Retailer
} from '../types/domain';
import { isValidGSTIN } from './indianFormat';

export type SetupWizardStepId =
  | 'company_gstin'
  | 'first_warehouse'
  | 'first_products'
  | 'first_retailer'
  | 'first_invoice';

export interface SetupWizardStep {
  id: SetupWizardStepId;
  stepNumber: number;
  title: string;
  description: string;
  actionLabel: string;
  completed: boolean;
}

export interface SetupWizardProgress {
  steps: SetupWizardStep[];
  completedCount: number;
  totalCount: number;
  percentComplete: number;
  isComplete: boolean;
  nextStep: SetupWizardStep | null;
}

/**
 * Evaluates the 5-step First-Login Setup Wizard progress for a new distributor:
 * 1. Company & GSTIN
 * 2. First Warehouse
 * 3. First Products (via CSV import or quick add)
 * 4. First Retailer
 * 5. First GST Invoice
 */
export function computeFirstLoginWizardProgress(input: {
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  retailers: Retailer[];
  invoices: GSTInvoice[];
}): SetupWizardProgress {
  const hasCompanyAndGstin =
    Boolean(input.companySettings.legalName.trim()) &&
    isValidGSTIN(input.companySettings.gstin || '');

  const hasWarehouse = input.branches.length > 0;
  const hasProducts = input.products.length > 0;
  const hasRetailer = input.retailers.length > 0;
  const hasInvoice = input.invoices.some((inv) => inv.status !== 'CANCELLED');

  const steps: SetupWizardStep[] = [
    {
      id: 'company_gstin',
      stepNumber: 1,
      title: 'Company & GSTIN',
      description: 'Enter your legal business name, 15-digit GSTIN, state code, and UPI ID for invoices.',
      actionLabel: 'Set Company & GSTIN',
      completed: hasCompanyAndGstin
    },
    {
      id: 'first_warehouse',
      stepNumber: 2,
      title: 'First Warehouse',
      description: 'Confirm or add your primary warehouse / godown for FEFO batch stock.',
      actionLabel: 'Add / Edit Warehouse',
      completed: hasWarehouse
    },
    {
      id: 'first_products',
      stepNumber: 3,
      title: 'First Products (CSV Import)',
      description: 'Upload your product SKU list via CSV (with HSN & GST%) in seconds, or add manually.',
      actionLabel: 'Import Products CSV',
      completed: hasProducts
    },
    {
      id: 'first_retailer',
      stepNumber: 4,
      title: 'First Retailer',
      description: 'Add your first kirana / wholesale buyer with phone number and credit limit.',
      actionLabel: 'Add First Retailer',
      completed: hasRetailer
    },
    {
      id: 'first_invoice',
      stepNumber: 5,
      title: 'First GST Invoice',
      description: 'Generate your first tax invoice, download A4 PDF with UPI QR, or share on WhatsApp.',
      actionLabel: 'Create First Invoice',
      completed: hasInvoice
    }
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);
  const nextStep = steps.find((s) => !s.completed) ?? null;

  return {
    steps,
    completedCount,
    totalCount,
    percentComplete,
    isComplete: completedCount === totalCount,
    nextStep
  };
}

const WIZARD_DISMISS_PREFIX = 'distflow_setup_wizard_dismissed_';

export function isSetupWizardDismissed(tenantId: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(`${WIZARD_DISMISS_PREFIX}${tenantId}`) === '1';
  } catch {
    return false;
  }
}

export function setSetupWizardDismissed(tenantId: string, dismissed: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const key = `${WIZARD_DISMISS_PREFIX}${tenantId}`;
    if (dismissed) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}
