import {
  CompanySettings,
  ExceptionEntityType,
  ExceptionPolicyMap,
  ExceptionPolicyMode,
  ExceptionPolicySettings,
  ExceptionRecord,
  ExceptionType,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  PurchaseInvoice,
  RecordExceptionFlag,
  Retailer,
  UserProfile,
  UserRole
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { allocateStockFEFO } from './fefoEngine';
import { buildCsvReport } from './principalBiEngine';
import { formatINR, isValidGSTIN } from './indianFormat';
import { checkRetailerCreditLimit } from './orderToCashEngine';
import { getIstDateIso } from './istDate';

export const MIN_EXCEPTION_REASON_LENGTH = 5;

export const ALL_EXCEPTION_TYPES: readonly ExceptionType[] = [
  'NEGATIVE_STOCK',
  'CREDIT_LIMIT_EXCEEDED',
  'BELOW_COST_RATE',
  'MISSING_GSTIN',
  'NO_PO',
  'BACKDATED_ENTRY',
  'EXPIRED_BATCH',
  'DUPLICATE_BILL_NUMBER'
] as const;

export interface ExceptionTypeMeta {
  type: ExceptionType;
  label: string;
  shortLabel: string;
  description: string;
  defaultPolicy: ExceptionPolicyMode;
}

export const EXCEPTION_META: Record<ExceptionType, ExceptionTypeMeta> = {
  NEGATIVE_STOCK: {
    type: 'NEGATIVE_STOCK',
    label: 'Negative / Insufficient Stock',
    shortLabel: 'Negative Stock',
    description: 'Bill items when live warehouse stock is short (e.g., GRN not entered yet).',
    defaultPolicy: 'NEEDS_APPROVAL'
  },
  CREDIT_LIMIT_EXCEEDED: {
    type: 'CREDIT_LIMIT_EXCEEDED',
    label: 'Credit Limit Exceeded',
    shortLabel: 'Credit Limit',
    description: 'Create an invoice or order that pushes a retailer above their credit limit.',
    defaultPolicy: 'NEEDS_APPROVAL'
  },
  BELOW_COST_RATE: {
    type: 'BELOW_COST_RATE',
    label: 'Below-Cost Selling Rate',
    shortLabel: 'Below-Cost Rate',
    description: 'Sell an item below its purchase cost price (e.g., clearance or price match).',
    defaultPolicy: 'NEEDS_APPROVAL'
  },
  MISSING_GSTIN: {
    type: 'MISSING_GSTIN',
    label: 'Missing GSTIN',
    shortLabel: 'Missing GSTIN',
    description: 'Issue a B2B GST invoice or supplier bill when GSTIN is not filled in yet.',
    defaultPolicy: 'ALLOWED'
  },
  NO_PO: {
    type: 'NO_PO',
    label: 'Purchase Without PO',
    shortLabel: 'No PO',
    description: 'Record a direct supplier purchase bill without a prior Purchase Order.',
    defaultPolicy: 'NEEDS_APPROVAL'
  },
  BACKDATED_ENTRY: {
    type: 'BACKDATED_ENTRY',
    label: 'Backdated Entry',
    shortLabel: 'Backdated Entry',
    description: 'Create an invoice or purchase bill dated earlier than today.',
    defaultPolicy: 'NEEDS_APPROVAL'
  },
  EXPIRED_BATCH: {
    type: 'EXPIRED_BATCH',
    label: 'Expired Batch Used',
    shortLabel: 'Expired Batch',
    description: 'Allocate stock from a batch whose expiry date has already passed.',
    defaultPolicy: 'BLOCKED'
  },
  DUPLICATE_BILL_NUMBER: {
    type: 'DUPLICATE_BILL_NUMBER',
    label: 'Duplicate Bill Number',
    shortLabel: 'Duplicate Bill #',
    description: 'Record a supplier bill or invoice number that already exists in your books.',
    defaultPolicy: 'BLOCKED'
  },
  CLOSED_DAY_LATE_BILL: {
    type: 'CLOSED_DAY_LATE_BILL',
    label: 'Offline Bill on Closed Day',
    shortLabel: 'Closed-Day Late Bill',
    description: 'Accept an offline RetailFlow bill from an already locked Day Close into the next open business day.',
    defaultPolicy: 'ALLOWED'
  }
};

export const DEFAULT_EXCEPTION_POLICIES: ExceptionPolicyMap = {
  NEGATIVE_STOCK: EXCEPTION_META.NEGATIVE_STOCK.defaultPolicy,
  CREDIT_LIMIT_EXCEEDED: EXCEPTION_META.CREDIT_LIMIT_EXCEEDED.defaultPolicy,
  BELOW_COST_RATE: EXCEPTION_META.BELOW_COST_RATE.defaultPolicy,
  MISSING_GSTIN: EXCEPTION_META.MISSING_GSTIN.defaultPolicy,
  NO_PO: EXCEPTION_META.NO_PO.defaultPolicy,
  BACKDATED_ENTRY: EXCEPTION_META.BACKDATED_ENTRY.defaultPolicy,
  EXPIRED_BATCH: EXCEPTION_META.EXPIRED_BATCH.defaultPolicy,
  DUPLICATE_BILL_NUMBER: EXCEPTION_META.DUPLICATE_BILL_NUMBER.defaultPolicy,
  CLOSED_DAY_LATE_BILL: EXCEPTION_META.CLOSED_DAY_LATE_BILL.defaultPolicy
};

export const DEFAULT_EXCEPTION_POLICY_SETTINGS: ExceptionPolicySettings = {
  id: 'exceptions',
  policies: { ...DEFAULT_EXCEPTION_POLICIES },
  updatedAt: '2026-12-01T00:00:00.000Z'
};

export const QUICK_PICK_EXCEPTION_REASONS: readonly string[] = [
  'Stock not entered yet',
  'Owner verbally approved',
  'Urgent customer delivery',
  'Price match / stock clearance',
  'Data entry catch-up'
] as const;

export function normalizeExceptionPolicies(
  partial?: Partial<ExceptionPolicyMap> | null
): ExceptionPolicyMap {
  const merged: ExceptionPolicyMap = { ...DEFAULT_EXCEPTION_POLICIES };
  if (!partial) return merged;
  for (const type of ALL_EXCEPTION_TYPES) {
    const val = partial[type];
    if (val === 'ALLOWED' || val === 'NEEDS_APPROVAL' || val === 'BLOCKED') {
      merged[type] = val;
    }
  }
  return merged;
}

export function validateExceptionReason(reason: string): { valid: boolean; error?: string } {
  const clean = reason.trim();
  if (clean.length < MIN_EXCEPTION_REASON_LENGTH) {
    return {
      valid: false,
      error: `Please pick a quick reason or type at least ${MIN_EXCEPTION_REASON_LENGTH} characters.`
    };
  }
  return { valid: true };
}

export type ExceptionAccessAction =
  | 'OWNER_SELF_APPROVE'
  | 'STAFF_ALLOWED'
  | 'SEND_FOR_APPROVAL'
  | 'BLOCKED';

export interface ExceptionAccessDecision {
  action: ExceptionAccessAction;
  policyMode: ExceptionPolicyMode;
  canProceedImmediately: boolean;
  canSubmitForApproval: boolean;
  buttonLabel: string;
  helperNote: string;
}

export function evaluateExceptionAccess(
  role: UserRole,
  type: ExceptionType,
  policies: ExceptionPolicyMap
): ExceptionAccessDecision {
  const policyMode = policies[type] ?? DEFAULT_EXCEPTION_POLICIES[type];

  if (role === 'distributor_owner' || role === 'owner_accountant') {
    return {
      action: 'OWNER_SELF_APPROVE',
      policyMode,
      canProceedImmediately: true,
      canSubmitForApproval: false,
      buttonLabel: 'Proceed and approve myself',
      helperNote:
        policyMode === 'BLOCKED'
          ? 'Note: This exception is currently Blocked for staff, but as Owner you may override and self-approve with a reason.'
          : 'Your approval and reason will be saved on the record and logged in the Exceptions Register.'
    };
  }

  if (policyMode === 'ALLOWED') {
    return {
      action: 'STAFF_ALLOWED',
      policyMode,
      canProceedImmediately: true,
      canSubmitForApproval: false,
      buttonLabel: 'Proceed with Exception',
      helperNote: 'Allowed by Owner policy. Your mandatory reason will be recorded in the Exceptions Register.'
    };
  }

  if (policyMode === 'NEEDS_APPROVAL') {
    return {
      action: 'SEND_FOR_APPROVAL',
      policyMode,
      canProceedImmediately: false,
      canSubmitForApproval: true,
      buttonLabel: 'Send to Owner for Approval',
      helperNote: 'Owner approval is required for this exception. Sending creates a one-tap approval request in the Exceptions Register.'
    };
  }

  return {
    action: 'BLOCKED',
    policyMode,
    canProceedImmediately: false,
    canSubmitForApproval: false,
    buttonLabel: 'Blocked by Owner Policy',
    helperNote: 'The Distributor Owner has blocked this exception in Settings. Contact your Owner to resolve or update Exception Settings.'
  };
}

export interface DetectedExceptionPrompt {
  type: ExceptionType;
  title: string;
  problemSummary: string;
  entityType: ExceptionEntityType;
  entityId: string;
  entityReference?: string;
  amountINR?: number;
  secondaryWarnings?: string[];
}

export function detectInvoiceExceptions(input: {
  invoiceId: string;
  invoiceDate: string;
  todayIso?: string;
  retailer: Retailer;
  companySettings: CompanySettings;
  warehouseId: string;
  batches: InventoryBatch[];
  products: ProductSKU[];
  lines: GSTInvoice['lines'];
  grandTotal: number;
  existingInvoices?: GSTInvoice[];
  customBillNumber?: string;
}): DetectedExceptionPrompt | null {
  const today = input.todayIso ?? getIstDateIso();
  const found: Array<{ type: ExceptionType; title: string; summary: string }> = [];

  if (input.customBillNumber?.trim() && input.existingInvoices) {
    const norm = input.customBillNumber.trim().toUpperCase();
    const dup = input.existingInvoices.find(
      (i) => i.status !== 'CANCELLED' && i.invoiceNumber.trim().toUpperCase() === norm
    );
    if (dup) {
      found.push({
        type: 'DUPLICATE_BILL_NUMBER',
        title: 'Duplicate Bill Number Detected',
        summary: `Invoice number "${input.customBillNumber.trim()}" already exists for ${dup.retailerName} (${dup.invoiceDate}).`
      });
    }
  }

  let workingBatches = input.batches.map((b) => ({ ...b }));
  for (const line of input.lines) {
    const needed = line.qty + line.freeQty;
    const fefo = allocateStockFEFO(workingBatches, line.skuId, input.warehouseId, needed, input.invoiceDate);
    if (!fefo.fulfilled) {
      const totalIncludingExpired = workingBatches
        .filter((b) => b.skuId === line.skuId && b.warehouseId === input.warehouseId && b.qtyAvailable > 0)
        .reduce((s, b) => s + b.qtyAvailable, 0);
      if (totalIncludingExpired >= needed) {
        found.push({
          type: 'EXPIRED_BATCH',
          title: 'Expired Batch Required to Fulfill Stock',
          summary: `${line.skuName}: needed ${needed} unit(s), non-expired stock is ${fefo.allocatedQty}, while expired batches hold ${totalIncludingExpired - fefo.allocatedQty} unit(s).`
        });
      } else {
        found.push({
          type: 'NEGATIVE_STOCK',
          title: 'Insufficient / Negative Warehouse Stock',
          summary: `${line.skuName}: needed ${needed} unit(s), only ${fefo.allocatedQty} non-expired unit(s) available (shortfall: ${fefo.shortfallQty}). Proceeding will record negative stock.`
        });
      }
      break;
    }
    const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
    workingBatches = workingBatches.map((b) =>
      deductMap.has(b.id) ? { ...b, qtyAvailable: Math.max(0, b.qtyAvailable - (deductMap.get(b.id) ?? 0)) } : b
    );
  }

  if (input.retailer.creditLimit > 0) {
    const credit = checkRetailerCreditLimit(input.retailer, input.grandTotal);
    if (!credit.allowed) {
      found.push({
        type: 'CREDIT_LIMIT_EXCEEDED',
        title: 'Retailer Credit Limit Exceeded',
        summary: `${input.retailer.name} will reach ${formatINR(credit.projectedOutstanding)} outstanding against credit limit ${formatINR(credit.creditLimit)} (excess: ${formatINR(credit.excessAmount)}).`
      });
    }
  }

  for (const line of input.lines) {
    const sku = input.products.find((p) => p.id === line.skuId);
    if (sku && sku.purchasePrice > 0 && line.qty > 0) {
      const effectiveNetUnitRate = line.taxableValue / line.qty;
      if (effectiveNetUnitRate < sku.purchasePrice - 0.01) {
        found.push({
          type: 'BELOW_COST_RATE',
          title: 'Selling Below Purchase Cost',
          summary: `${line.skuName} effective net rate (${formatINR(effectiveNetUnitRate)}) is lower than purchase cost (${formatINR(sku.purchasePrice)}).`
        });
        break;
      }
    }
  }

  if (input.invoiceDate && input.invoiceDate < today) {
    found.push({
      type: 'BACKDATED_ENTRY',
      title: 'Backdated GST Invoice',
      summary: `Invoice date (${input.invoiceDate}) is earlier than today (${today}).`
    });
  }

  if (!input.companySettings.gstin || !isValidGSTIN(input.companySettings.gstin)) {
    found.push({
      type: 'MISSING_GSTIN',
      title: 'Company GSTIN Missing or Incomplete',
      summary: 'Your Company 15-digit GSTIN is not configured under Company & GST Settings.'
    });
  }

  if (found.length === 0) return null;

  const primary = found[0];
  return {
    type: primary.type,
    title: primary.title,
    problemSummary: primary.summary,
    entityType: 'invoice',
    entityId: input.invoiceId,
    entityReference: `${input.retailer.name} (${formatINR(input.grandTotal)})`,
    amountINR: input.grandTotal,
    secondaryWarnings: found.slice(1).map((f) => `${f.title}: ${f.summary}`)
  };
}

export function detectDirectSupplierBillExceptions(input: {
  billId: string;
  supplierInvoiceNo: string;
  principalName: string;
  invoiceDate: string;
  grandTotal: number;
  existingBills: PurchaseInvoice[];
  todayIso?: string;
}): DetectedExceptionPrompt {
  const today = input.todayIso ?? getIstDateIso();
  const found: Array<{ type: ExceptionType; title: string; summary: string }> = [];

  const normNo = input.supplierInvoiceNo.trim().toUpperCase();
  const dup = input.existingBills.find(
    (b) => b.supplierInvoiceNo.trim().toUpperCase() === normNo
  );
  if (dup) {
    found.push({
      type: 'DUPLICATE_BILL_NUMBER',
      title: 'Duplicate Supplier Bill Number',
      summary: `Supplier bill "${input.supplierInvoiceNo.trim()}" already exists for ${dup.principalName} (${dup.invoiceDate}).`
    });
  }

  if (input.invoiceDate && input.invoiceDate < today) {
    found.push({
      type: 'BACKDATED_ENTRY',
      title: 'Backdated Supplier Purchase Bill',
      summary: `Bill date (${input.invoiceDate}) is earlier than today (${today}).`
    });
  }

  found.push({
    type: 'NO_PO',
    title: 'Direct Supplier Bill Without Purchase Order',
    summary: `Recording supplier bill ${input.supplierInvoiceNo.trim()} (${formatINR(input.grandTotal)}) from ${input.principalName} with no linked Purchase Order.`
  });

  const primary = found[0];
  return {
    type: primary.type,
    title: primary.title,
    problemSummary: primary.summary,
    entityType: 'purchase_invoice',
    entityId: input.billId,
    entityReference: `${input.supplierInvoiceNo.trim()} — ${input.principalName}`,
    amountINR: input.grandTotal,
    secondaryWarnings: found.slice(1).map((f) => `${f.title}: ${f.summary}`)
  };
}

export function buildExceptionRecordAndFlag(input: {
  prompt: DetectedExceptionPrompt;
  reason: string;
  user: UserProfile;
  decision: ExceptionAccessDecision;
  nowIso?: string;
}): { record: ExceptionRecord; flag: RecordExceptionFlag } {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const id = generateDocumentId('exc');
  const isApproved = input.decision.canProceedImmediately;
  const status = isApproved ? ('APPROVED' as const) : ('PENDING_APPROVAL' as const);
  const approvedBy =
    input.decision.action === 'OWNER_SELF_APPROVE'
      ? input.user.displayName
      : input.decision.action === 'STAFF_ALLOWED'
        ? 'Auto-Approved (Owner Policy: Allowed)'
        : undefined;
  const approvedByUid =
    input.decision.action === 'OWNER_SELF_APPROVE' ? input.user.uid : undefined;

  const record: ExceptionRecord = {
    id,
    type: input.prompt.type,
    title: input.prompt.title,
    problemSummary: input.prompt.problemSummary,
    reason: input.reason.trim(),
    entityType: input.prompt.entityType,
    entityId: input.prompt.entityId,
    entityReference: input.prompt.entityReference,
    amountINR: input.prompt.amountINR,
    status,
    resolved: false,
    requestedBy: input.user.displayName,
    requestedByUid: input.user.uid,
    requestedByRole: input.user.role,
    approvedBy,
    approvedByUid,
    reviewedAt: isApproved ? nowIso : undefined,
    createdAt: nowIso,
    date: nowIso.slice(0, 10)
  };

  const flag: RecordExceptionFlag = {
    exceptionId: id,
    type: input.prompt.type,
    reason: input.reason.trim(),
    status,
    requestedBy: input.user.displayName,
    requestedByUid: input.user.uid,
    approvedBy,
    approvedByUid,
    createdAt: nowIso
  };

  return { record, flag };
}

export interface ExceptionFilterCriteria {
  type?: ExceptionType | 'ALL';
  userQuery?: string;
  month?: string;
  fromDate?: string;
  toDate?: string;
  unresolvedOnly?: boolean;
}

export function filterExceptions(
  records: ExceptionRecord[],
  filters: ExceptionFilterCriteria
): ExceptionRecord[] {
  const uq = (filters.userQuery ?? '').trim().toLowerCase();
  return records.filter((rec) => {
    if (filters.type && filters.type !== 'ALL' && rec.type !== filters.type) return false;
    if (uq) {
      const hay = `${rec.requestedBy} ${rec.requestedByUid} ${rec.approvedBy ?? ''} ${rec.entityReference ?? ''}`.toLowerCase();
      if (!hay.includes(uq)) return false;
    }
    if (filters.month && !rec.date.startsWith(filters.month)) return false;
    if (filters.fromDate && rec.date < filters.fromDate) return false;
    if (filters.toDate && rec.date > filters.toDate) return false;
    if (filters.unresolvedOnly && rec.resolved) return false;
    return true;
  });
}

export function buildExceptionsCsv(records: ExceptionRecord[]): string {
  return buildCsvReport(
    [
      'Date',
      'Exception ID',
      'Type',
      'Status',
      'Resolved',
      'Requested By',
      'Role',
      'Approved By',
      'Entity',
      'Reference',
      'Amount (INR)',
      'Reason',
      'Problem Summary'
    ],
    records.map((r) => [
      r.date,
      r.id,
      EXCEPTION_META[r.type]?.label ?? r.type,
      r.status,
      r.resolved ? 'YES' : 'NO',
      r.requestedBy,
      r.requestedByRole,
      r.approvedBy ?? '-',
      r.entityType,
      r.entityReference ?? r.entityId,
      r.amountINR ?? 0,
      r.reason,
      r.problemSummary
    ])
  );
}
