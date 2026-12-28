import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  Unsubscribe
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import type {
  ActiveScreenSession,
  ExceptionPolicySettings,
  ExceptionRecord,
  LicenseKey,
  PilotFeedbackEntry,
  PilotOperationalEvent,
  PilotTelemetryEvent,
  PlatformCommercialConfig,
  PrincipalAuthRequest,
  RetailAuditEntry,
  SaasBillingInvoice,
  TenantOrganisation,
  VendorChangeLog,
  VendorLead,
  VendorMember,
  VendorPrivateConfig,
  VendorSupportTicket
} from '../types/domain';
import { computeHistoryCutoffIso, DEFAULT_HISTORY_WINDOW_DAYS, recordFirestoreReads, recordFirestoreWrites } from './sparkQuotaEngine';
import {
  computeExtendedExpiry,
  DEFAULT_PLATFORM_CONFIG,
  extractPublicSaasConfig,
  extractVendorPrivateConfig,
  validateLicenseKey
} from './ownerConsoleEngine';

import { getIstDateIso, parseIstDateEndMs } from './istDate';
import { stripUndefined, subscribeFirestoreDoc } from './storageService';

// ===== SOFTWARE OWNER CONSOLE FIRESTORE SUBSCRIPTIONS & MUTATIONS =====

export function subscribePlatformConfig(
  onData: (cfg: PlatformCommercialConfig) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    doc(db, 'saas_config', 'global'),
    (snap) => {
      const safePublicBase: PlatformCommercialConfig = {
        ...DEFAULT_PLATFORM_CONFIG,
        ownerSupportPhone: '',
        ownerSupportEmail: '',
        ownerUpiId: '',
        vendorLegalName: undefined,
        vendorGstin: undefined,
        vendorStateCode: undefined,
        vendorAddress: undefined,
        vendorBankDetails: undefined,
        moduleRolloutLists: undefined
      };
      if (snap.exists()) {
        onData({ ...safePublicBase, ...(snap.data() as Partial<PlatformCommercialConfig>), id: 'global' });
      } else {
        onData(safePublicBase);
      }
    },
    (err) => onError?.(err.message)
  );
}

export function subscribeVendorPrivateConfig(
  onData: (priv: VendorPrivateConfig | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    doc(db, 'vendor_private_config', 'global'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as VendorPrivateConfig) : null);
    },
    (err) => onError?.(err.message)
  );
}

export async function savePlatformConfigInFirestore(
  cfg: PlatformCommercialConfig
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    const publicPayload = extractPublicSaasConfig(cfg);
    const privatePayload = extractVendorPrivateConfig(cfg);
    await Promise.all([
      setDoc(doc(db, 'saas_config', 'global'), stripUndefined(publicPayload)),
      setDoc(doc(db, 'vendor_private_config', 'global'), stripUndefined(privatePayload), { merge: true })
    ]);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save platform settings.' };
  }
}

export function subscribeCurrentTenantOrg(
  tenantId: string,
  onData: (org: TenantOrganisation | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    doc(db, 'tenants', tenantId),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<TenantOrganisation>;
        onData({
          tenantId: snap.id,
          id: snap.id,
          companyName: data.companyName ?? 'Workspace',
          gstin: data.gstin ?? '',
          stateCode: data.stateCode ?? '29',
          ownerEmail: data.ownerEmail ?? '',
          planId: data.planId ?? 'TRIAL',
          status: data.status ?? 'ACTIVE',
          activeUsersCount: data.activeUsersCount ?? 1,
          warehousesCount: data.warehousesCount ?? 1,
          monthlyInvoicesCount: data.monthlyInvoicesCount ?? 0,
          createdAt: data.createdAt ?? getIstDateIso(),
          ...data
        });
      } else {
        onData(null);
      }
    },
    (err) => onError?.(err.message)
  );
}

export function subscribeAllTenants(
  onData: (orgs: TenantOrganisation[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'tenants'),
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data() as Partial<TenantOrganisation>;
        return {
          tenantId: d.id,
          id: d.id,
          companyName: data.companyName ?? d.id,
          gstin: data.gstin ?? '',
          stateCode: data.stateCode ?? '29',
          ownerEmail: data.ownerEmail ?? '',
          planId: data.planId ?? 'TRIAL',
          status: data.status ?? 'ACTIVE',
          activeUsersCount: data.activeUsersCount ?? 1,
          warehousesCount: data.warehousesCount ?? 1,
          monthlyInvoicesCount: data.monthlyInvoicesCount ?? 0,
          createdAt: data.createdAt ?? '',
          ...data
        } as TenantOrganisation;
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (err) => onError?.(`Owner Console tenant sync error: ${err.message}`)
  );
}

export async function updateTenantOrganisationInFirestore(
  org: TenantOrganisation
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'tenants', org.tenantId), stripUndefined(org), { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update tenant organisation.' };
  }
}

export function subscribeLicenseKeys(
  onData: (keys: LicenseKey[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'license_keys'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as LicenseKey);
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function createLicenseKeyInFirestore(key: LicenseKey): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'license_keys', key.keyCode), stripUndefined(key));
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to create license key.' };
  }
}

export async function revokeLicenseKeyInFirestore(keyCode: string): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'license_keys', keyCode), { active: false }, { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to revoke license key.' };
  }
}

/**
 * Redeems a commercial License Key in Firestore to upgrade a tenant's plan & extend license validity.
 */
export async function redeemLicenseKeyInFirestore(
  tenantId: string,
  ownerEmail: string,
  rawKeyCode: string,
  currentExpiry?: string
): Promise<{ ok: boolean; planId?: LicenseKey['planId']; newExpiry?: string; error?: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Live Firestore is required for cloud key redemption.' };
  }
  const firestore = db;
  const code = rawKeyCode.trim().toUpperCase();
  try {
    const keyRef = doc(firestore, 'license_keys', code);
    const tenantRef = doc(firestore, 'tenants', tenantId);

    const out = await runTransaction(firestore, async (tx) => {
      const [keySnap, tenantSnap] = await Promise.all([tx.get(keyRef), tx.get(tenantRef)]);
      const key = keySnap.exists() ? (keySnap.data() as LicenseKey) : null;
      const check = validateLicenseKey(key);
      if (!check.valid || !key) {
        throw new Error(check.reason || 'Invalid license key.');
      }
      if (!tenantSnap.exists()) {
        throw new Error('Tenant workspace not found.');
      }

      const liveTenant = tenantSnap.data() as TenantOrganisation;
      const liveExpiry = liveTenant.licenseExpiresAt || liveTenant.trialEndsAt || currentExpiry;
      const newExpiry = computeExtendedExpiry(liveExpiry, key.durationDays);
      const accessExpiresAtMs = parseIstDateEndMs(newExpiry);

      const nextEntitlements = key.entitlements
        ? {
            ...key.entitlements,
            expiryDate: newExpiry,
            expiryAtMs: accessExpiresAtMs,
            resolvedAt: new Date().toISOString()
          }
        : undefined;

      tx.update(
        tenantRef,
        stripUndefined({
          planId: key.planId,
          status: 'ACTIVE',
          licenseExpiresAt: newExpiry,
          accessExpiresAtMs,
          activeLicenseKey: code,
          suspendedReason: '',
          ...(key.customerType ? { customerType: key.customerType } : {}),
          ...(nextEntitlements ? { entitlements: nextEntitlements } : {})
        })
      );
      tx.update(keyRef, {
        active: false,
        redeemedByTenantId: tenantId,
        redeemedByEmail: ownerEmail,
        redeemedAt: new Date().toISOString()
      });

      return { planId: key.planId, newExpiry };
    });

    return { ok: true, planId: out.planId, newExpiry: out.newExpiry };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'License key redemption failed.' };
  }
}

export function subscribeSaasBillingInvoices(
  onData: (items: SaasBillingInvoice[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'subscription_invoices'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as SaasBillingInvoice);
      items.sort((a, b) => b.paidDate.localeCompare(a.paidDate));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function createSaasBillingInvoiceInFirestore(
  inv: SaasBillingInvoice
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'subscription_invoices', inv.id), stripUndefined(inv));
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save SaaS invoice.' };
  }
}

/**
 * Atomic sequential GST Invoice number generator using Firestore runTransaction.
 */

// ===== CROSS-DEVICE SIMULTANEOUS SCREEN SESSIONS =====

export async function upsertActiveScreenSession(
  tenantId: string,
  session: ActiveScreenSession
): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'active_sessions', session.id),
      stripUndefined(session),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteActiveScreenSession(
  tenantId: string,
  sessionId: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'active_sessions', sessionId));
  } catch {
    // Ignore unload cleanup errors
  }
}

export function subscribeActiveScreenSessions(
  tenantId: string,
  onData: (sessions: ActiveScreenSession[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'tenants', tenantId, 'active_sessions'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as ActiveScreenSession);
      onData(items);
    },
    () => {
      // Non-fatal fallback
    }
  );
}

// ===== PRINCIPAL AUTHORIZATION GOVERNANCE FIRESTORE PERSISTENCE =====

export async function submitPrincipalAuthRequestInFirestore(
  req: PrincipalAuthRequest
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(
      doc(db, 'principals', req.principalId, 'authorization_requests', req.tenantId),
      stripUndefined(req)
    );
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to submit authorization request.' };
  }
}

export async function reviewPrincipalAuthRequestInFirestore(
  req: PrincipalAuthRequest
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'principals', req.principalId, 'authorization_requests', req.tenantId),
      stripUndefined(req),
      { merge: true }
    );
    if (req.status === 'APPROVED') {
      batch.set(
        doc(db, 'principals', req.principalId, 'authorized_distributors', req.tenantId),
        stripUndefined({
          tenantId: req.tenantId,
          principalId: req.principalId,
          distributorName: req.distributorName,
          gstin: req.gstin,
          approvedBy: req.reviewedBy || 'Principal Admin',
          approvedAt: req.reviewedAt || new Date().toISOString(),
          active: true
        }),
        { merge: true }
      );
    }
    await batch.commit();
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to review authorization request.' };
  }
}

// ===== PHASE 17: PARENT COMPANY VENDOR ORGANIZATION FIRESTORE COLLECTIONS =====

export function subscribeVendorLeads(
  onData: (items: VendorLead[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'vendor_leads'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as VendorLead);
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function upsertVendorLeadInFirestore(lead: VendorLead): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'vendor_leads', lead.id), stripUndefined(lead), { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save vendor lead.' };
  }
}

export function subscribeVendorTickets(
  onData: (items: VendorSupportTicket[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'vendor_tickets'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as VendorSupportTicket);
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function upsertVendorTicketInFirestore(ticket: VendorSupportTicket): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'vendor_tickets', ticket.id), stripUndefined(ticket), { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save support ticket.' };
  }
}

export function subscribeVendorTeam(
  onData: (items: VendorMember[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    collection(db, 'vendor_team'),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as VendorMember);
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function upsertVendorMemberInFirestore(member: VendorMember): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'vendor_team', member.id), stripUndefined(member), { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save vendor staff record.' };
  }
}

export function subscribeOwnTenantSupportTickets(
  tenantId: string,
  onData: (items: VendorSupportTicket[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId || tenantId === 'guest') return () => {};
  const q = query(collection(db, 'vendor_tickets'), where('tenantId', '==', tenantId));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as VendorSupportTicket);
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

/**
 * Role-scoped Firestore collection listener using an explicit where() clause matching firestore.rules
 * (used for Retailer own-record isolation and Field Staff own-collection isolation).
 */

// ===== PHASE 22: EXCEPTIONS REGISTER & OWNER EXCEPTION POLICIES =====

export async function saveExceptionPoliciesInFirestore(
  tenantId: string,
  settings: ExceptionPolicySettings
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'settings', 'exceptions'),
      stripUndefined(settings),
      { merge: true }
    );
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save exception policies.' };
  }
}

export function subscribeExceptionPolicies(
  tenantId: string,
  onData: (settings: ExceptionPolicySettings | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  return subscribeFirestoreDoc<ExceptionPolicySettings>(tenantId, 'settings', 'exceptions', onData, onError);
}

export async function upsertExceptionRecordInFirestore(
  tenantId: string,
  record: ExceptionRecord
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'exceptions', record.id),
      stripUndefined(record),
      { merge: true }
    );
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save exception record.' };
  }
}

// ===== PHASE 37: VENDOR CHANGE HISTORY (APPEND-ONLY, SPARK-SAFE BOUNDED QUERY) =====

export function subscribeVendorChangeLogs(
  onData: (items: VendorChangeLog[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'vendor_change_logs'), orderBy('timestamp', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as VendorChangeLog));
    },
    (err) => onError?.(err.message)
  );
}

export async function upsertVendorChangeLogInFirestore(
  log: VendorChangeLog
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'vendor_change_logs', log.id), stripUndefined(log));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to log vendor change' };
  }
}

export async function commitRetailAtomicBillBatchInFirestore(
  tenantId: string,
  ops: Array<{
    collection: 'retail_bills' | 'retail_stock_batches' | 'retail_journals' | 'retail_till_checkpoints' | 'retail_audit_logs';
    docId: string;
    data: Record<string, unknown>;
    merge?: boolean;
  }>
): Promise<{ ok: boolean; alreadyExists?: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: true };
  }
  try {
    const batch = writeBatch(db);
    for (const op of ops) {
      const ref = doc(db, 'tenants', tenantId, op.collection, op.docId);
      const cleanData = JSON.parse(JSON.stringify(op.data)) as Record<string, unknown>;
      if (op.merge) {
        batch.set(ref, cleanData, { merge: true });
      } else {
        batch.set(ref, cleanData);
      }
    }
    await batch.commit();
    recordFirestoreWrites(tenantId, ops.length);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err ?? 'Batch commit failed');
    try {
      const idempOp = ops.find((o) => o.collection === 'retail_bills' || o.collection === 'retail_audit_logs');
      if (idempOp && db) {
        const snap = await getDoc(doc(db, 'tenants', tenantId, idempOp.collection, idempOp.docId));
        if (snap.exists()) {
          return { ok: true, alreadyExists: true };
        }
      }
    } catch {
      // ignore fallback check
    }
    return { ok: false, error: msg };
  }
}

/**
 * Phase 62: Date-limited Firestore subscription for synced RetailFlow audit logs across all tills (Owner visibility).
 */
export function subscribeRetailAuditLogs(
  tenantId: string,
  onData: (entries: RetailAuditEntry[]) => void,
  windowDays: number | null = DEFAULT_HISTORY_WINDOW_DAYS
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const colRef = collection(db, 'tenants', tenantId, 'retail_audit_logs');
  const cutoffIso = computeHistoryCutoffIso(windowDays);
  const q = cutoffIso
    ? query(colRef, where('createdAt', '>=', cutoffIso), orderBy('createdAt', 'desc'), limit(250))
    : query(colRef, orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      recordFirestoreReads(tenantId, Math.max(1, snap.size));
      onData(snap.docs.map((d) => d.data() as RetailAuditEntry));
    },
    () => {
      // Ignore permission/offline listener errors — local copy remains visible offline!
    }
  );
}


// ===== PHASE 66: THREE-SHOP PILOT ANONYMOUS FEEDBACK & TELEMETRY (ZERO PERSONAL DATA) =====

export async function savePilotFeedbackInFirestore(
  entry: PilotFeedbackEntry
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'pilot_feedback', entry.id), stripUndefined(entry));
    recordFirestoreWrites('pilot', 1);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save pilot feedback.' };
  }
}

export function subscribePilotFeedback(
  onData: (rows: PilotFeedbackEntry[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'pilot_feedback'), orderBy('createdAtIst', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      recordFirestoreReads('pilot', Math.max(1, snap.size));
      onData(snap.docs.map((d) => ({ ...(d.data() as PilotFeedbackEntry), id: d.id })));
    },
    (err) => onError?.(err.message)
  );
}

export async function savePilotTelemetryInFirestore(
  event: PilotTelemetryEvent
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'pilot_telemetry', event.id), stripUndefined(event));
    recordFirestoreWrites('pilot', 1);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save pilot telemetry.' };
  }
}

export function subscribePilotTelemetry(
  onData: (rows: PilotTelemetryEvent[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'pilot_telemetry'), orderBy('createdAtIst', 'desc'), limit(400));
  return onSnapshot(
    q,
    (snap) => {
      recordFirestoreReads('pilot', Math.max(1, snap.size));
      onData(snap.docs.map((d) => ({ ...(d.data() as PilotTelemetryEvent), id: d.id })));
    },
    (err) => onError?.(err.message)
  );
}


// ===== PHASE 68: TENANT-ISOLATED THREE-SHOP PILOT OPERATIONAL EVENTS (IDEMPOTENT, ZERO PII) =====

export async function savePilotOperationalEventInFirestore(
  event: PilotOperationalEvent
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  if (event.dataMode !== 'LIVE') return { ok: true }; // Never push simulated/demo events to live Firestore
  try {
    const clean = stripUndefined(event);
    const batch = writeBatch(db);
    // 1. Strict tenant-isolated record
    batch.set(doc(db, 'tenants', event.tenantId, 'pilot_ops_events', event.idempotencyKey), clean);
    // 2. Vendor-readable zero-PII operational feed (idempotent doc ID = idempotencyKey!)
    batch.set(doc(db, 'pilot_ops_monitor', event.idempotencyKey), clean);
    await batch.commit();
    recordFirestoreWrites(event.tenantId, 2);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to sync pilot operational event.' };
  }
}

export function subscribePilotOperationalEvents(
  onData: (rows: PilotOperationalEvent[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'pilot_ops_monitor'), orderBy('timestampIst', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      recordFirestoreReads('pilot', Math.max(1, snap.size));
      onData(snap.docs.map((d) => ({ ...(d.data() as PilotOperationalEvent), id: d.id })));
    },
    (err) => onError?.(err.message)
  );
}
