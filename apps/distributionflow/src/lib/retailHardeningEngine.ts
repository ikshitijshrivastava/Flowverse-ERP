import type {
  RetailAuditActionType,
  RetailAuditEntry,
  RetailBackupDryRunReport,
  RetailBill,
  RetailCartCrashDraft,
  RetailCustomerPrivacyExport,
  RetailDayCloseCrashDraft,
  RetailKhataCustomer,
  RetailLoyaltyAccount,
  RetailTill,
  UserRole
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { APP_VERSION_INFO } from './appVersion';
import { clearDraft, loadDraft, saveDraft } from './draftPersistenceEngine';
import {
  exportRetailIdbBackupJson,
  getAllAtomicSyncBundles,
  getAllRetailBillsFromIdb,
  loadRetailIdbMetadata,
  putRetailBillRecord,
  saveRetailIdbMetadata
} from './retailIndexedDbStore';
import { normalizeMobile10 } from './retailOffersEngine';

const RETAIL_AUDIT_PREFIX = 'distflow_retail_audit_v59_';
const BACKUP_PRE_RESTORE_PREFIX = 'distflow_retail_pre_restore_v59_';

export const FORBIDDEN_CARD_CREDENTIAL_KEYS: ReadonlyArray<string> = [
  'cardNumber',
  'fullCardNumber',
  'panNumber',
  'cvv',
  'cvc',
  'cardPin',
  'cardExpiry',
  'trackData'
] as const;

const ACTIONS_REQUIRING_REASON: ReadonlySet<RetailAuditActionType> = new Set([
  'RETAIL_DISCOUNT',
  'RETAIL_VOID',
  'RETAIL_RETURN',
  'RETAIL_PRICE_CHANGE',
  'RETAIL_STOCK_ADJUSTMENT',
  'RETAIL_EXCEPTION'
]);

export function createRetailAuditEntry(input: {
  tenantId: string;
  outletId: string;
  tillId?: string;
  action: RetailAuditActionType;
  entityType: string;
  entityId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  reason: string;
  amountINR?: number;
  metadata?: Record<string, string | number | boolean>;
}): { ok: true; entry: RetailAuditEntry } | { ok: false; error: string } {
  const cleanReason = (input.reason || '').trim();
  if (ACTIONS_REQUIRING_REASON.has(input.action) && cleanReason.length < 5) {
    return { ok: false, error: `Action ${input.action} requires an audit reason of at least 5 characters.` };
  }
  const entry: RetailAuditEntry = {
    id: generateDocumentId('raud'),
    tenantId: input.tenantId,
    outletId: input.outletId || 'shop-main-01',
    ...(input.tillId ? { tillId: input.tillId } : {}),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    actorUid: input.actorUid,
    actorName: input.actorName,
    actorRole: input.actorRole,
    reason: cleanReason || input.action,
    ...(typeof input.amountINR === 'number' ? { amountINR: input.amountINR } : {}),
    ...(input.metadata ? { metadata: input.metadata } : {}),
    createdAt: getIstDateTimeIso()
  };
  return { ok: true, entry };
}

export function loadRetailAuditEntries(tenantId: string): RetailAuditEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${RETAIL_AUDIT_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RetailAuditEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch { /* ignore */ }
  return [];
}

export function appendRetailAuditEntry(tenantId: string, entry: RetailAuditEntry): RetailAuditEntry[] {
  const existing = loadRetailAuditEntries(tenantId);
  const next = [entry, ...existing].slice(0, 500);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${RETAIL_AUDIT_PREFIX}${tenantId}`, JSON.stringify(next));
    }
  } catch { /* ignore */ }
  return next;
}

export function detectForbiddenCardCredentials(payload: unknown): string[] {
  const found: string[] = [];
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 5) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_CARD_CREDENTIAL_KEYS.includes(k) && v !== undefined && v !== null && String(v).trim() !== '') {
        found.push(k);
      }
      if (typeof v === 'string' && /\b(?:\d[ -]*?){13,19}\b/.test(v) && k.toLowerCase().includes('card')) {
        found.push(k);
      }
      walk(v, depth + 1);
    }
  };
  walk(payload, 0);
  return Array.from(new Set(found));
}

export function assertNoCardCredentials(payload: unknown): { ok: true } | { ok: false; error: string; keys: string[] } {
  const keys = detectForbiddenCardCredentials(payload);
  if (keys.length > 0) {
    return {
      ok: false,
      keys,
      error: `Card credentials (${keys.join(', ')}) are never stored in RetailFlow. Keep only the last 4 digits and approval code.`
    };
  }
  return { ok: true };
}

export function validateCustomerMobileConsent(input: {
  mobile?: string;
  consentGiven?: boolean;
}): { ok: true; normalizedMobile: string } | { ok: false; error: string } {
  const clean = normalizeMobile10(input.mobile || '');
  if (!clean) return { ok: true, normalizedMobile: '' };
  if (clean.length !== 10) return { ok: false, error: 'Enter a valid 10-digit Indian customer mobile number.' };
  if (!input.consentGiven) return { ok: false, error: 'Customer mobile consent is required before saving a mobile number.' };
  return { ok: true, normalizedMobile: clean };
}

export function exportCustomerPersonalData(input: {
  mobile: string;
  loyaltyAccounts: RetailLoyaltyAccount[];
  khataCustomers: RetailKhataCustomer[];
  bills: RetailBill[];
}): { ok: true; payload: RetailCustomerPrivacyExport; jsonText: string; filename: string } | { ok: false; error: string } {
  const mob = normalizeMobile10(input.mobile);
  if (mob.length !== 10) return { ok: false, error: 'Enter a valid 10-digit customer mobile number to export data.' };
  const loyalty = input.loyaltyAccounts.find((a) => normalizeMobile10(a.mobile) === mob) ?? null;
  const khata = input.khataCustomers.find((c) => normalizeMobile10(c.mobile) === mob) ?? null;
  const matchedBills = input.bills.filter((b) => normalizeMobile10(b.customerPhone || '') === mob);

  if (!loyalty && !khata && matchedBills.length === 0) {
    return { ok: false, error: `No customer records found for mobile ${mob}.` };
  }

  const payload: RetailCustomerPrivacyExport = {
    schema: 'RETAILFLOW_CUSTOMER_DATA_EXPORT_V59',
    exportedAtIst: getIstDateTimeIso(),
    appVersion: APP_VERSION_INFO.version,
    mobile: mob,
    customerName: khata?.name || loyalty?.customerName || matchedBills[0]?.customerName || 'Customer',
    consentGiven: Boolean(loyalty?.consentGiven || khata?.mobileConsentGiven),
    consentAt: loyalty?.consentAt || khata?.mobileConsentAt,
    loyaltyAccount: loyalty,
    khataAccount: khata,
    billsSummary: matchedBills.map((b) => ({
      billNumber: b.billNumber,
      billDate: b.billDate,
      grandTotal: b.grandTotal,
      paymentMode: b.paymentMode,
      status: b.status
    }))
  };

  return {
    ok: true,
    payload,
    jsonText: JSON.stringify(payload, null, 2),
    filename: `customer-privacy-export-${mob.slice(-4)}-${getIstDateIso()}.json`
  };
}

export function deleteCustomerPersonalDataOnRequest(input: {
  mobile: string;
  loyaltyAccounts: RetailLoyaltyAccount[];
  khataCustomers: RetailKhataCustomer[];
  bills: RetailBill[];
}):
  | {
      ok: true;
      updatedLoyaltyAccounts: RetailLoyaltyAccount[];
      updatedKhataCustomers: RetailKhataCustomer[];
      updatedBills: RetailBill[];
      redactedCount: number;
    }
  | { ok: false; error: string } {
  const mob = normalizeMobile10(input.mobile);
  if (mob.length !== 10) return { ok: false, error: 'Enter a valid 10-digit customer mobile number to erase.' };
  const nowIst = getIstDateTimeIso();
  let redactedCount = 0;

  const updatedLoyaltyAccounts = input.loyaltyAccounts.map((acc) => {
    if (normalizeMobile10(acc.mobile) !== mob) return acc;
    redactedCount += 1;
    return { ...acc, mobile: 'DELETED', customerName: 'Deleted Customer', consentGiven: false, anonymized: true, anonymizedAt: nowIst };
  });

  const updatedKhataCustomers = input.khataCustomers.map((cust) => {
    if (normalizeMobile10(cust.mobile) !== mob) return cust;
    redactedCount += 1;
    return { ...cust, name: 'Deleted Customer', mobile: 'DELETED', mobileConsentGiven: false, anonymized: true, anonymizedAt: nowIst };
  });

  const updatedBills = input.bills.map((b) => {
    if (normalizeMobile10(b.customerPhone || '') !== mob) return b;
    redactedCount += 1;
    return { ...b, customerName: 'Deleted Customer', customerPhone: undefined };
  });

  if (redactedCount === 0) return { ok: false, error: `No customer records found for mobile ${mob}.` };
  return { ok: true, updatedLoyaltyAccounts, updatedKhataCustomers, updatedBills, redactedCount };
}

export function saveRetailCartCrashDraft(tenantId: string, draft: RetailCartCrashDraft): void {
  if (draft.items.length === 0) {
    clearDraft(tenantId, 'retail_cart');
    return;
  }
  saveDraft(tenantId, 'retail_cart', draft);
}

export function loadRetailCartCrashDraft(tenantId: string): RetailCartCrashDraft | null {
  const env = loadDraft<RetailCartCrashDraft>(tenantId, 'retail_cart');
  return env?.data && env.data.items.length > 0 ? env.data : null;
}

export function clearRetailCartCrashDraft(tenantId: string): void {
  clearDraft(tenantId, 'retail_cart');
}

export function saveRetailDayCloseCrashDraft(tenantId: string, draft: RetailDayCloseCrashDraft): void {
  saveDraft(tenantId, 'retail_day_close', draft);
}

export function loadRetailDayCloseCrashDraft(tenantId: string): RetailDayCloseCrashDraft | null {
  const env = loadDraft<RetailDayCloseCrashDraft>(tenantId, 'retail_day_close');
  return env?.data ?? null;
}

export function clearRetailDayCloseCrashDraft(tenantId: string): void {
  clearDraft(tenantId, 'retail_day_close');
}

export interface UnsyncedDataSafetyGuard {
  unsyncedBillsCount: number;
  warnBeforeLogout: boolean;
  logoutWarningEn: string;
  logoutWarningHinglish: string;
  blockClearData: boolean;
  clearBlockedReasonEn: string;
  clearBlockedReasonHinglish: string;
}

export function evaluateUnsyncedBillsGuard(unsyncedBillsCount: number): UnsyncedDataSafetyGuard {
  const count = Math.max(0, Math.floor(unsyncedBillsCount));
  const hasUnsynced = count > 0;
  return {
    unsyncedBillsCount: count,
    warnBeforeLogout: hasUnsynced,
    logoutWarningEn: hasUnsynced
      ? `${count} unsynced RetailFlow bill(s) are still only on this tablet. Sync or export a backup before logging out.`
      : 'All bills are safely synced.',
    logoutWarningHinglish: hasUnsynced
      ? `${count} अनसिंक्ड RetailFlow बिल अभी सिर्फ़ इस डिवाइस पर हैं। लॉगआउट करने से पहले सिंक या बैकअप एक्सपोर्ट करें।`
      : 'सभी बिल सुरक्षित सिंक हो चुके हैं।',
    blockClearData: hasUnsynced,
    clearBlockedReasonEn: hasUnsynced
      ? `Cannot clear local data while ${count} unsynced bill(s) are pending. Sync to cloud or export a backup first.`
      : '',
    clearBlockedReasonHinglish: hasUnsynced
      ? `${count} अनसिंक्ड बिल बाकी होने के कारण लोकल डेटा साफ़ करना ब्लॉक है। पहले सिंक या बैकअप लें।`
      : ''
  };
}

function computeBackupChecksum(billsCount: number, tillsCount: number, tenantId: string): string {
  const raw = `RF59|${tenantId}|${billsCount}|${tillsCount}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `CHK-${(hash >>> 0).toString(16).padStart(8, '0').toUpperCase()}`;
}

export async function buildVerifiedRetailBackupJson(tenantId: string): Promise<{
  filename: string;
  jsonText: string;
  checksum: string;
  billCount: number;
}> {
  const base = await exportRetailIdbBackupJson(tenantId);
  const parsed = JSON.parse(base.jsonText) as Record<string, unknown>;
  const bills = Array.isArray(parsed.bills) ? (parsed.bills as RetailBill[]) : [];
  const meta = (parsed.meta ?? {}) as { tills?: RetailTill[] };
  const tillsCount = Array.isArray(meta.tills) ? meta.tills.length : 0;
  const checksum = computeBackupChecksum(bills.length, tillsCount, tenantId);
  const wrapped = { ...parsed, schema: 'RETAILFLOW_HARDENED_BACKUP_V59', checksum };
  return {
    filename: `retailflow-hardened-backup-${tenantId}-${getIstDateIso()}.json`,
    jsonText: JSON.stringify(wrapped, null, 2),
    checksum,
    billCount: bills.length
  };
}

export async function dryRunRetailBackupRestore(input: {
  tenantId: string;
  rawJsonText: string;
}): Promise<RetailBackupDryRunReport> {
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(input.rawJsonText) as Record<string, unknown>;
  } catch {
    return {
      valid: false, schema: 'UNKNOWN', backupTenantId: '', exportedAtIst: '', checksumValid: false,
      billsInBackup: 0, billsToAdd: 0, billsAlreadyPresent: 0, tillsInBackup: 0, tillsToAdd: 0,
      syncQueueItems: 0, warnings: [], errors: ['Backup file is not valid JSON.'], canApply: false
    };
  }

  const schema = typeof parsed.schema === 'string' ? parsed.schema : '';
  if (schema !== 'RETAILFLOW_HARDENED_BACKUP_V59' && schema !== 'RETAILFLOW_IDB_BACKUP_V57') {
    errors.push(`Unsupported backup schema: "${schema || 'missing'}".`);
  }

  const backupTenantId = typeof parsed.tenantId === 'string' ? parsed.tenantId : '';
  if (backupTenantId && backupTenantId !== input.tenantId) {
    warnings.push(`Backup belongs to tenant "${backupTenantId}" (current workspace is "${input.tenantId}").`);
  }

  const backupBills = Array.isArray(parsed.bills) ? (parsed.bills as RetailBill[]) : [];
  const backupMeta = (parsed.meta ?? null) as { tills?: RetailTill[] } | null;
  const backupTills = Array.isArray(backupMeta?.tills) ? backupMeta!.tills : [];
  const backupQueue = Array.isArray(parsed.syncQueue) ? parsed.syncQueue : [];

  let checksumValid = true;
  if (schema === 'RETAILFLOW_HARDENED_BACKUP_V59') {
    const expected = computeBackupChecksum(backupBills.length, backupTills.length, backupTenantId);
    if (parsed.checksum !== expected) {
      checksumValid = false;
      errors.push('Backup checksum mismatch — file may be incomplete or tampered with.');
    }
  }

  const cardCheck = assertNoCardCredentials(parsed);
  if (!cardCheck.ok) errors.push(cardCheck.error);

  const currentBills = await getAllRetailBillsFromIdb(input.tenantId);
  const currentMeta = await loadRetailIdbMetadata(input.tenantId);
  const existingKeys = new Set(currentBills.map((b) => b.idempotencyKey));
  const existingTillIds = new Set((currentMeta?.tills ?? []).map((t) => t.id));

  let billsToAdd = 0;
  let billsAlreadyPresent = 0;
  for (const b of backupBills) {
    if (!b || typeof b.idempotencyKey !== 'string') {
      errors.push('One or more bills in the backup are missing an idempotencyKey.');
      break;
    }
    if (existingKeys.has(b.idempotencyKey)) billsAlreadyPresent += 1;
    else billsToAdd += 1;
  }

  const tillsToAdd = backupTills.filter((t) => !existingTillIds.has(t.id)).length;
  const currentQueue = await getAllAtomicSyncBundles(input.tenantId);
  const currentUnsynced = currentQueue.filter((q) => q.status !== 'SYNCED').length;
  if (currentUnsynced > 0) {
    warnings.push(`${currentUnsynced} unsynced bill(s) exist on this device; restore will merge safely without deleting them.`);
  }

  const valid = errors.length === 0;
  return {
    valid, schema, backupTenantId,
    exportedAtIst: typeof parsed.exportedAtIst === 'string' ? parsed.exportedAtIst : '',
    checksumValid, billsInBackup: backupBills.length, billsToAdd, billsAlreadyPresent,
    tillsInBackup: backupTills.length, tillsToAdd, syncQueueItems: backupQueue.length,
    warnings, errors, canApply: valid && checksumValid
  };
}

export async function applyRetailBackupRestore(input: {
  tenantId: string;
  rawJsonText: string;
}): Promise<{ ok: true; addedBills: number; addedTills: number; report: RetailBackupDryRunReport } | { ok: false; error: string; report: RetailBackupDryRunReport }> {
  const report = await dryRunRetailBackupRestore(input);
  if (!report.canApply) {
    return { ok: false, error: report.errors.join(' ') || 'Dry-run validation failed.', report };
  }

  const preSnap = await exportRetailIdbBackupJson(input.tenantId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${BACKUP_PRE_RESTORE_PREFIX}${input.tenantId}`, preSnap.jsonText);
    }
  } catch { /* ignore */ }

  const parsed = JSON.parse(input.rawJsonText) as { bills?: RetailBill[]; meta?: { tills?: RetailTill[] } };
  const currentBills = await getAllRetailBillsFromIdb(input.tenantId);
  const existingKeys = new Set(currentBills.map((b) => b.idempotencyKey));
  let addedBills = 0;

  for (const b of parsed.bills ?? []) {
    if (!existingKeys.has(b.idempotencyKey)) {
      await putRetailBillRecord(input.tenantId, b);
      addedBills += 1;
    }
  }

  const currentMeta = await loadRetailIdbMetadata(input.tenantId);
  const curTills = currentMeta?.tills ?? [];
  const curTillIds = new Set(curTills.map((t) => t.id));
  const newTills = (parsed.meta?.tills ?? []).filter((t) => !curTillIds.has(t.id));
  if (newTills.length > 0) {
    const mergedTills = [...curTills, ...newTills];
    await saveRetailIdbMetadata(input.tenantId, {
      tills: mergedTills,
      activeTillId: currentMeta?.activeTillId || mergedTills[0]?.id || 'till-01',
      claimedSeriesPrefixes: Array.from(new Set([...(currentMeta?.claimedSeriesPrefixes ?? []), ...mergedTills.map((t) => t.seriesPrefix)])),
      shifts: currentMeta?.shifts ?? [],
      credentials: currentMeta?.credentials ?? [],
      heldBills: currentMeta?.heldBills ?? [],
      creditNotes: currentMeta?.creditNotes ?? [],
      missedSales: currentMeta?.missedSales ?? [],
      lockedDayCloseDates: currentMeta?.lockedDayCloseDates ?? [],
      lastSyncedAt: currentMeta?.lastSyncedAt,
      migratedFromLocalStorageAt: currentMeta?.migratedFromLocalStorageAt
    });
  }

  return { ok: true, addedBills, addedTills: newTills.length, report };
}
