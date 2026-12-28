import {
  AuditLog,
  BranchWarehouse,
  CompanySettings,
  CreditNote,
  GSTInvoice,
  StaffInviteRole,
  TenantInvite
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { round2 } from './gstEngine';
import { INDIAN_STATE_CODES, isValidGSTIN } from './indianFormat';
import { generateGroupedSecureCode } from './secureCodeGenerator';
import { getIstDateIso } from './istDate';

export const ALLOWED_STAFF_INVITE_ROLES: StaffInviteRole[] = [
  'owner_accountant',
  'sales_manager',
  'accountant',
  'warehouse_manager',
  'sales_rep',
  'delivery_exec'
];

export const DEFAULT_DEMO_COMPANY_SETTINGS: CompanySettings = {
  id: 'company',
  legalName: 'Sharma Distributors Pvt Ltd',
  gstin: '29AABCU9603R1ZM',
  stateCode: '29',
  address: 'Plot 42, Peenya Industrial Area Phase 2',
  city: 'Bengaluru',
  pincode: '560058',
  phone: '9845011223',
  email: 'billing@sharmadistributors.in',
  invoicePrefix: 'INV/26-27/',
  bankName: 'HDFC Bank Ltd',
  accountNumber: '50200019283746',
  ifscCode: 'HDFC0000142',
  upiId: 'sharmadist@hdfcbank',
  termsAndConditions: '1. Goods once sold will not be taken back without a valid Credit Note. 2. Interest @18% p.a. charged on overdue bills.'
};

export function createCleanCompanySettings(
  companyName: string,
  ownerEmail: string,
  stateCode: string = '29'
): CompanySettings {
  return {
    id: 'company',
    legalName: companyName.trim() || 'My Distribution Enterprise',
    gstin: '',
    stateCode,
    address: '',
    city: '',
    pincode: '',
    phone: '',
    email: ownerEmail,
    invoicePrefix: 'INV/26-27/',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    termsAndConditions: '1. Payment due within credit terms. 2. Subject to local jurisdiction.'
  };
}

export function validateCompanySettings(settings: CompanySettings): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!settings.legalName.trim()) {
    errors.push('Company Legal Name is required.');
  }
  if (settings.gstin.trim() && !isValidGSTIN(settings.gstin)) {
    errors.push('Invalid 15-character Indian GSTIN format.');
  }
  if (!INDIAN_STATE_CODES[settings.stateCode]) {
    errors.push('Invalid Indian State GST code.');
  }
  if (!settings.invoicePrefix.trim() || settings.invoicePrefix.trim().length > 16) {
    errors.push('Invoice Prefix must be 1 to 16 characters (e.g., INV/26-27/).');
  }
  return { valid: errors.length === 0, errors };
}

export function generateInviteCode(prefix: string = 'DF'): string {
  return generateGroupedSecureCode(prefix, 12, 4);
}

export function validateInviteCode(
  invite: TenantInvite | null | undefined,
  nowIso: string = new Date().toISOString()
): { valid: boolean; reason?: string } {
  if (!invite) {
    return { valid: false, reason: 'Invite code not found.' };
  }
  if (!invite.active) {
    return { valid: false, reason: 'This invite code has been revoked or deactivated.' };
  }
  if (invite.usedByUid) {
    return { valid: false, reason: 'This invite code has already been redeemed.' };
  }
  if (invite.expiresAt && invite.expiresAt < nowIso) {
    return { valid: false, reason: 'This invite code has expired.' };
  }
  if (!ALLOWED_STAFF_INVITE_ROLES.includes(invite.role)) {
    return { valid: false, reason: 'Invalid staff role assigned to invite.' };
  }
  return { valid: true };
}

/**
 * Computes GST Credit Note / Sales Return reversal amounts based on original invoice tax ratios.
 */
export function calculateGstCreditNote(
  invoice: GSTInvoice,
  requestedTaxableReturn: number,
  reason: CreditNote['reason'],
  creditNoteNumber: string,
  date: string = getIstDateIso(),
  notes?: string
): CreditNote {
  const maxTaxable = Math.max(0, invoice.totalTaxableValue);
  const taxableAmount = round2(Math.min(Math.max(0, requestedTaxableReturn), maxTaxable));
  const ratio = maxTaxable > 0 ? taxableAmount / maxTaxable : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (invoice.supplyType === 'INTRA_STATE') {
    cgstAmount = round2(invoice.totalCgst * ratio);
    sgstAmount = round2(invoice.totalSgst * ratio);
  } else {
    igstAmount = round2(invoice.totalIgst * ratio);
  }

  const rawTotal = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);
  const totalCredit = Math.min(rawTotal, invoice.grandTotal);

  return {
    id: generateDocumentId('cn'),
    creditNoteNumber,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    retailerId: invoice.retailerId,
    retailerName: invoice.retailerName,
    supplyType: invoice.supplyType,
    reason,
    date,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalCredit,
    notes
  };
}

export interface CleanTenantWorkspace {
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  auditLogs: AuditLog[];
}

/**
 * Bootstraps a clean workspace for newly registered real Firebase distributors.
 * Strictly zero Sharma Distributors demo data.
 */
export function createCleanTenantBootstrap(
  tenantId: string,
  companyName: string,
  ownerUid: string,
  ownerName: string,
  ownerEmail: string,
  stateCode: string = '29'
): CleanTenantWorkspace {
  const cleanName = companyName.trim() || `${ownerName} Distributors`;
  return {
    companySettings: createCleanCompanySettings(cleanName, ownerEmail, stateCode),
    branches: [
      {
        id: 'br-hq-01',
        name: `${cleanName} — Main Warehouse`,
        code: 'HQ-01',
        type: 'both',
        city: 'Head Office',
        stateCode,
        active: true
      }
    ],
    auditLogs: [
      {
        id: generateDocumentId('aud-init'),
        actorUid: ownerUid,
        actorName: ownerName,
        actorRole: 'distributor_owner',
        action: 'WORKSPACE_PROVISIONED',
        entityType: 'tenant',
        entityId: tenantId,
        summary: `Provisioned clean workspace for ${cleanName}`,
        createdAt: new Date().toISOString()
      }
    ]
  };
}
