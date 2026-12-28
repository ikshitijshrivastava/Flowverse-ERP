import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Transaction,
  type Unsubscribe
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import {
  AuditLog,
  CompanySettings,
  CustomerType,
  OfflineOrderItem,
  PlatformCommercialConfig,
  TenantInvite,
  UserProfile,
  GSTInvoice,
  InventoryBatch,
  PaymentReceipt,
  PrincipalCompany,
  PurchaseOrder,
  Retailer,
  SalesOrder,
  VendorRole
} from '../types/domain';
import {
  CreateCreditNoteTxOutput,
  CreateCreditNoteTxParams,
  CreateInvoiceTxOutput,
  CreateInvoiceTxParams,
  ErpTransactionContext,
  executeCreditNoteTransactionCore,
  executeGrnTransactionCore,
  executeInvoiceTransactionCore,
  executePaymentTransactionCore,
  executeReconcilePendingReceiptCore,
  ReceiveGrnTxOutput,
  ReceiveGrnTxParams,
  ReconcilePendingTxParams,
  RecordPaymentTxOutput,
  RecordPaymentTxParams
} from './transactionEngine';
import { createCleanTenantBootstrap, validateInviteCode } from './teamCompanyEngine';
import { recordFirestoreReads } from './sparkQuotaEngine';
import { recordAppError } from './errorLogEngine';
import { computeExtendedExpiry, DEFAULT_PLATFORM_CONFIG } from './ownerConsoleEngine';
import { getIstDateIso, parseIstDateEndMs } from './istDate';

const LOCAL_PREFIX = 'distflow_erp_v8';

export interface PendingSyncItem {
  id: string;
  collectionName: string;
  docId: string;
  record: Record<string, unknown>;
  lastError: string;
  failedAt: string;
}

export function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadLocalState<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(`${LOCAL_PREFIX}_${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLocalState<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${LOCAL_PREFIX}_${key}`, JSON.stringify(value));
  } catch (err) {
    recordAppError({
      source: 'SAVE_FAILURE',
      message: `Local device save failed for ${key}: ${err instanceof Error ? err.message : 'Storage full'}`
    });
  }
}

export function loadOfflineOrderQueue(tenantId: string): OfflineOrderItem[] {
  return loadLocalState<OfflineOrderItem[]>(`${tenantId}_sfa_offline_queue`, []);
}

export function saveOfflineOrderQueue(tenantId: string, queue: OfflineOrderItem[]): void {
  saveLocalState(`${tenantId}_sfa_offline_queue`, queue);
}

export function loadPendingSyncQueue(tenantId: string): PendingSyncItem[] {
  return loadLocalState<PendingSyncItem[]>(`${tenantId}_pending_cloud_sync`, []);
}

export function savePendingSyncQueue(tenantId: string, queue: PendingSyncItem[]): void {
  saveLocalState(`${tenantId}_pending_cloud_sync`, queue);
}

/**
 * Checks whether the authenticated user is registered as a Platform Software Owner (/saas_admins/{uid}).
 */
export async function resolveVendorAdminAccess(
  uid: string
): Promise<{ isAdmin: boolean; vendorRole: VendorRole | null }> {
  if (!isFirebaseConfigured || !db) return { isAdmin: false, vendorRole: null };
  try {
    const snap = await getDoc(doc(db, 'saas_admins', uid));
    if (!snap.exists()) return { isAdmin: false, vendorRole: null };
    const data = snap.data() as { active?: boolean; vendorRole?: VendorRole };
    const VALID_VENDOR_ROLES: readonly VendorRole[] = [
      'vendor_super_admin',
      'vendor_commercial',
      'vendor_sales',
      'vendor_finance',
      'vendor_support'
    ];
    if (data.active !== true || !data.vendorRole || !VALID_VENDOR_ROLES.includes(data.vendorRole)) {
      return { isAdmin: false, vendorRole: null };
    }
    return { isAdmin: true, vendorRole: data.vendorRole };
  } catch {
    return { isAdmin: false, vendorRole: null };
  }
}

export async function checkIsSaasSuperAdmin(uid: string): Promise<boolean> {
  const res = await resolveVendorAdminAccess(uid);
  return res.isAdmin;
}

/**
 * Loads global platform commercial configuration (for public signup gate & announcements).
 */
export async function loadPlatformConfigOnce(): Promise<PlatformCommercialConfig> {
  if (!isFirebaseConfigured || !db) return DEFAULT_PLATFORM_CONFIG;
  try {
    const snap = await getDoc(doc(db, 'saas_config', 'global'));
    if (snap.exists()) {
      return { ...DEFAULT_PLATFORM_CONFIG, ...(snap.data() as Partial<PlatformCommercialConfig>), id: 'global' };
    }
    return DEFAULT_PLATFORM_CONFIG;
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

/**
 * Resolves a real Firebase user's locked tenantId and role from Firestore.
 */
export async function resolveUserProfileFromFirestore(
  uid: string,
  email: string,
  displayName: string
): Promise<{ profile: UserProfile; companyName: string } | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const dirSnap = await getDoc(doc(db, 'user_directory', uid));
    if (dirSnap.exists()) {
      const dirData = dirSnap.data() as { tenantId?: string };
      if (dirData.tenantId) {
        const userSnap = await getDoc(doc(db, 'tenants', dirData.tenantId, 'users', uid));
        if (userSnap.exists()) {
          const uData = userSnap.data() as UserProfile;
          const compSnap = await getDoc(doc(db, 'tenants', dirData.tenantId, 'settings', 'company'));
          const compName = compSnap.exists()
            ? ((compSnap.data() as Partial<CompanySettings>).legalName || 'My Distribution Workspace')
            : 'My Distribution Workspace';
          return { profile: uData, companyName: compName };
        }
      }
    }

    const fallbackTenantId = `tenant-${uid.slice(0, 8)}`;
    const legacyUserSnap = await getDoc(doc(db, 'tenants', fallbackTenantId, 'users', uid));
    if (legacyUserSnap.exists()) {
      const uData = legacyUserSnap.data() as UserProfile;
      await setDoc(doc(db, 'user_directory', uid), { tenantId: fallbackTenantId, uid }, { merge: true });
      const compSnap = await getDoc(doc(db, 'tenants', fallbackTenantId, 'settings', 'company'));
      const compName = compSnap.exists()
        ? ((compSnap.data() as Partial<CompanySettings>).legalName || `${displayName} Distributors`)
        : `${displayName} Distributors`;
      return { profile: uData, companyName: compName };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Provisions a brand-new clean distributor tenant on Trial for a first-time Owner signup.
 */
export async function provisionOwnerTenantInFirestore(
  uid: string,
  email: string,
  displayName: string,
  companyName: string,
  customerType: CustomerType = 'DISTRIBUTOR'
): Promise<{ profile: UserProfile; companyName: string }> {
  const tenantId = `tenant-${uid.slice(0, 8)}`;
  const cleanCompany = companyName.trim() || `${displayName} Distributors`;
  const profile: UserProfile = {
    uid,
    email,
    displayName,
    role: 'distributor_owner',
    tenantId,
    branchIds: ['br-hq-01'],
    territoryIds: ['HQ'],
    active: true
  };

  if (!isFirebaseConfigured || !db) {
    return { profile, companyName: cleanCompany };
  }

  const platformCfg = await loadPlatformConfigOnce();
  if (!platformCfg.allowPublicSignups) {
    const isAdmin = await checkIsSaasSuperAdmin(uid);
    if (!isAdmin) {
      throw new Error(
        `Public new-company signups are currently Invite-Only. Contact ${platformCfg.ownerSupportEmail} for onboarding.`
      );
    }
  }

  const bootstrap = createCleanTenantBootstrap(tenantId, cleanCompany, uid, displayName, email, '29');
  const today = getIstDateIso();
  const trialEndsAt = computeExtendedExpiry(undefined, platformCfg.defaultTrialDays || 14, today);

  await setDoc(
    doc(db, 'tenants', tenantId),
    stripUndefined({
      id: tenantId,
      tenantId,
      companyName: cleanCompany,
      gstin: '',
      ownerUid: uid,
      ownerEmail: email,
      stateCode: '29',
      planId: 'TRIAL',
      status: 'TRIAL',
      customerType,
      trialEndsAt,
      accessExpiresAtMs: parseIstDateEndMs(trialEndsAt),
      activeUsersCount: 1,
      warehousesCount: 1,
      monthlyInvoicesCount: 0,
      createdAt: today
    }),
    { merge: true }
  );

  await setDoc(doc(db, 'tenants', tenantId, 'users', uid), stripUndefined(profile));
  await setDoc(doc(db, 'user_directory', uid), { uid, tenantId, email, role: 'distributor_owner' }, { merge: true });
  await setDoc(doc(db, 'tenants', tenantId, 'settings', 'company'), stripUndefined(bootstrap.companySettings), { merge: true });
  await setDoc(doc(db, 'tenants', tenantId, 'settings', 'counters'), { lastInvoiceSeq: 0, updatedAt: new Date().toISOString() }, { merge: true });
  await setDoc(doc(db, 'tenants', tenantId, 'branches', bootstrap.branches[0].id), stripUndefined(bootstrap.branches[0]), { merge: true });
  await setDoc(doc(db, 'tenants', tenantId, 'audit_logs', bootstrap.auditLogs[0].id), {
    ...stripUndefined(bootstrap.auditLogs[0]),
    tenantId,
    serverTimestamp: serverTimestamp()
  });

  return { profile, companyName: cleanCompany };
}

/**
 * Redeems a staff Invite Code to join an existing distributor tenant with the invite's locked role.
 */
export async function joinTenantWithInviteCode(
  uid: string,
  email: string,
  displayName: string,
  rawCode: string
): Promise<{ profile: UserProfile; companyName: string }> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Cloud Firestore is required to redeem team invite codes.');
  }
  const firestore = db;
  const code = rawCode.trim().toUpperCase();
  const inviteRef = doc(firestore, 'tenant_invites', code);

  return runTransaction(firestore, async (tx) => {
    const inviteSnap = await tx.get(inviteRef);
    const invite = inviteSnap.exists() ? (inviteSnap.data() as TenantInvite) : null;

    const check = validateInviteCode(invite);
    if (!check.valid || !invite) {
      throw new Error(check.reason || 'Invalid invite code.');
    }

    const profile: UserProfile & { inviteCode: string } = {
      uid,
      email,
      displayName,
      role: invite.role,
      tenantId: invite.tenantId,
      branchIds: invite.branchIds.length > 0 ? invite.branchIds : ['br-hq-01'],
      territoryIds: [],
      active: true,
      inviteCode: code
    };

    tx.set(doc(firestore, 'tenants', invite.tenantId, 'users', uid), stripUndefined(profile));
    tx.update(inviteRef, {
      active: false,
      usedByUid: uid,
      usedByEmail: email,
      usedAt: new Date().toISOString()
    });
    tx.set(
      doc(firestore, 'user_directory', uid),
      { uid, tenantId: invite.tenantId, email, role: invite.role },
      { merge: true }
    );

    return { profile, companyName: invite.companyName };
  });
}

export async function createTenantInviteInFirestore(invite: TenantInvite): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'tenant_invites', invite.code), stripUndefined(invite));
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to create invite.' };
  }
}

export async function revokeTenantInviteInFirestore(code: string): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'tenant_invites', code), { active: false }, { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to revoke invite.' };
  }
}

export async function updateTeamMemberInFirestore(
  tenantId: string,
  member: UserProfile
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'users', member.uid), stripUndefined(member), { merge: true });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update team member.' };
  }
}

export function subscribeTenantInvites(
  tenantId: string,
  onData: (invites: TenantInvite[]) => void,
  onError?: (err: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'tenant_invites'), where('tenantId', '==', tenantId));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as TenantInvite);
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (err) => onError?.(err.message)
  );
}

export async function allocateNextInvoiceNumber(
  tenantId: string,
  prefix: string,
  liveCloud: boolean
): Promise<string> {
  const cleanPrefix = prefix.trim() || 'INV/26-27/';
  if (!liveCloud || !isFirebaseConfigured || !db) {
    throw new Error('Cloud Firestore must be connected to allocate an official sequential invoice number.');
  }

  const counterRef = doc(db, 'tenants', tenantId, 'settings', 'counters');
  const nextNumber = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    const currentSeq = snap.exists() ? Number((snap.data() as { lastInvoiceSeq?: number }).lastInvoiceSeq ?? 0) : 0;
    const nextSeq = currentSeq + 1;
    tx.set(counterRef, { lastInvoiceSeq: nextSeq, updatedAt: new Date().toISOString() }, { merge: true });
    return nextSeq;
  });
  return `${cleanPrefix}${String(nextNumber).padStart(3, '0')}`;
}

export function subscribeFirestoreCollection<T>(
  tenantId: string,
  collectionName: string,
  onData: (items: T[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  let initialLoaded = false;
  return onSnapshot(
    collection(db, 'tenants', tenantId, collectionName),
    (snap) => {
      if (!snap.metadata.fromCache) {
        const readCount = initialLoaded ? snap.docChanges().length : Math.max(1, snap.size);
        recordFirestoreReads(tenantId, readCount);
        initialLoaded = true;
      }
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      onData(items);
    },
    (err) => {
      onError?.(`Real-time sync error (${collectionName}): ${err.message}`);
    }
  );
}

export function subscribeFirestoreDoc<T>(
  tenantId: string,
  collectionName: string,
  docId: string,
  onData: (item: T | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    doc(db, 'tenants', tenantId, collectionName, docId),
    (snap) => {
      if (!snap.metadata.fromCache) {
        recordFirestoreReads(tenantId, 1);
      }
      if (snap.exists()) {
        onData({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as T);
      } else {
        onData(null);
      }
    },
    (err) => {
      onError?.(`Real-time settings sync error: ${err.message}`);
    }
  );
}

export async function loadFirestoreCollection<T>(
  tenantId: string,
  collectionName: string
): Promise<T[] | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDocs(collection(db, 'tenants', tenantId, collectionName));
    if (snap.empty) return [];
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch {
    return null;
  }
}

export async function upsertFirestoreDoc<T extends { id: string }>(
  tenantId: string,
  collectionName: string,
  record: T
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, collectionName, record.id),
      stripUndefined(record),
      { merge: true }
    );
    return { ok: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Cloud write failed.';
    return { ok: false, error: msg };
  }
}

export async function upsertFirestoreBatch<T extends { id: string }>(
  tenantId: string,
  collectionName: string,
  records: T[]
): Promise<{ ok: boolean; errors: string[] }> {
  if (!isFirebaseConfigured || !db || records.length === 0) return { ok: true, errors: [] };
  const results = await Promise.all(records.map((r) => upsertFirestoreDoc(tenantId, collectionName, r)));
  const errors = results.filter((r) => !r.ok).map((r) => r.error || 'Write error');
  return { ok: errors.length === 0, errors };
}

export interface AtomicWriteOperation {
  collectionName: string;
  docId: string;
  record: Record<string, unknown>;
}

/**
 * Deduplicates and enqueues failed or offline writes into the durable Pending Sync Queue.
 */
export function enqueuePendingSyncItems(
  existing: PendingSyncItem[],
  incoming: AtomicWriteOperation[],
  errorMessage: string
): PendingSyncItem[] {
  const map = new Map<string, PendingSyncItem>(existing.map((i) => [i.id, i]));
  const nowIso = new Date().toISOString();
  for (const op of incoming) {
    const idempotencyKey = `${op.collectionName}__${op.docId}`;
    map.set(idempotencyKey, {
      id: idempotencyKey,
      collectionName: op.collectionName,
      docId: op.docId,
      record: stripUndefined(op.record),
      lastError: errorMessage,
      failedAt: nowIso
    });
  }
  return Array.from(map.values()).sort((a, b) => b.failedAt.localeCompare(a.failedAt));
}

/**
 * Commits multiple interdependent tenant document updates atomically via Firestore writeBatch.
 */
export async function commitAtomicTenantBatch(
  tenantId: string,
  operations: AtomicWriteOperation[]
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db || operations.length === 0) return { ok: true };
  try {
    // Respect Firestore's hard 500-operation per-batch limit via safe 400-op chunks
    const CHUNK_SIZE = 400;
    for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
      const chunk = operations.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, 'tenants', tenantId, op.collectionName, op.docId);
        batch.set(ref, stripUndefined(op.record), { merge: true });
      }
      await batch.commit();
    }
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Atomic Firestore batch commit failed.' };
  }
}

/**
 * Writes an immutable AuditLog stamped with Firestore serverTimestamp() verified by firestore.rules.
 */
export async function writeServerStampedAuditLog(
  tenantId: string,
  entry: AuditLog
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    const payload = {
      ...stripUndefined(entry),
      tenantId,
      serverTimestamp: serverTimestamp()
    };
    await setDoc(doc(db, 'tenants', tenantId, 'audit_logs', entry.id), payload);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Audit log write failed.' };
  }
}

/**
 * Spark Free-Tier Optimized Listener: subscribes with orderBy + limit() so high-volume collections
 * (invoices, audit_logs, stock_movements, payments) never burn through 50,000 reads/day.
 */
export function subscribeFirestoreCollectionLimited<T>(
  tenantId: string,
  collectionName: string,
  orderField: string,
  maxDocs: number,
  onData: (items: T[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  let initialLoaded = false;
  const q = query(
    collection(db, 'tenants', tenantId, collectionName),
    orderBy(orderField, 'desc'),
    limit(Math.max(25, maxDocs))
  );
  return onSnapshot(
    q,
    (snap) => {
      if (!snap.metadata.fromCache) {
        const readCount = initialLoaded ? snap.docChanges().length : Math.max(1, snap.size);
        recordFirestoreReads(tenantId, readCount);
        initialLoaded = true;
      }
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      onData(items);
    },
    (err) => {
      onError?.(`Real-time paginated sync error (${collectionName}): ${err.message}`);
    }
  );
}

/**
 * Spark Free-Tier Date-Limited Listener: queries only records on or after cutoffValue (e.g. last 90 days)
 * using Firestore's built-in automatic single-field index (zero composite index needed).
 */
export function subscribeFirestoreCollectionSince<T>(
  tenantId: string,
  collectionName: string,
  dateField: string,
  cutoffValue: string | null,
  maxDocs: number,
  onData: (items: T[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  let initialLoaded = false;
  const colRef = collection(db, 'tenants', tenantId, collectionName);
  const q = cutoffValue
    ? query(colRef, where(dateField, '>=', cutoffValue), orderBy(dateField, 'desc'), limit(Math.max(25, maxDocs)))
    : query(colRef, orderBy(dateField, 'desc'), limit(Math.max(25, maxDocs)));

  return onSnapshot(
    q,
    (snap) => {
      if (!snap.metadata.fromCache) {
        const readCount = initialLoaded ? snap.docChanges().length : Math.max(1, snap.size);
        recordFirestoreReads(tenantId, readCount);
        initialLoaded = true;
      }
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      onData(items);
    },
    (err) => {
      onError?.(`Date-scoped sync error (${collectionName}): ${err.message}`);
    }
  );
}

export function subscribeFirestoreCollectionWhere<T>(
  tenantId: string,
  collectionName: string,
  field: string,
  value: string,
  onData: (items: T[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !value) return () => {};
  const q = query(
    collection(db, 'tenants', tenantId, collectionName),
    where(field, '==', value)
  );
  let initialLoaded = false;
  return onSnapshot(
    q,
    (snap) => {
      if (!snap.metadata.fromCache) {
        const readCount = initialLoaded ? snap.docChanges().length : Math.max(1, snap.size);
        recordFirestoreReads(tenantId, readCount);
        initialLoaded = true;
      }
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      onData(items);
    },
    (err) => {
      onError?.(`Scoped sync error (${collectionName}): ${err.message}`);
    }
  );
}

// ===== PHASE 21: FIRESTORE RUNTRANSACTION ADAPTER & ATOMIC ERP TRANSACTIONS =====

export function buildFirestoreTxAdapter(
  tenantId: string,
  tx: Transaction,
  firestoreInstance?: typeof db
): ErpTransactionContext {
  const firestore = firestoreInstance ?? db;
  if (!firestore) {
    throw new Error('Firestore database is not initialized.');
  }

  return {
    getCounterSeq: async () => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'settings', 'counters'));
      recordFirestoreReads(tenantId, 1);
      const seq = snap.exists()
        ? Number((snap.data() as { lastInvoiceSeq?: number }).lastInvoiceSeq ?? 0)
        : 0;
      return { seq };
    },
    setCounterSeq: (nextSeq, updatedAt) => {
      tx.set(
        doc(firestore, 'tenants', tenantId, 'settings', 'counters'),
        { lastInvoiceSeq: nextSeq, updatedAt },
        { merge: true }
      );
    },

    getRetailer: async (retailerId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'retailers', retailerId));
      recordFirestoreReads(tenantId, 1);
      return snap.exists() ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as Retailer) : null;
    },
    updateRetailerBalance: (retailerId, nextOutstandingBalance) => {
      tx.update(doc(firestore, 'tenants', tenantId, 'retailers', retailerId), {
        outstandingBalance: nextOutstandingBalance
      });
    },

    getBatch: async (batchId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'inventory_batches', batchId));
      recordFirestoreReads(tenantId, 1);
      return snap.exists()
        ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as InventoryBatch)
        : null;
    },
    updateBatchQty: (batch, nextQtyAvailable, availabilityProjection, exceptionOverride) => {
      tx.update(
        doc(firestore, 'tenants', tenantId, 'inventory_batches', batch.id),
        stripUndefined({
          qtyAvailable: nextQtyAvailable,
          ...(exceptionOverride ? { exceptionOverride } : {})
        })
      );
      tx.set(
        doc(firestore, 'tenants', tenantId, 'stock_availability', batch.id),
        stripUndefined(availabilityProjection),
        { merge: true }
      );
    },
    createBatch: (batch, availabilityProjection) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'inventory_batches', batch.id), stripUndefined(batch));
      tx.set(
        doc(firestore, 'tenants', tenantId, 'stock_availability', batch.id),
        stripUndefined(availabilityProjection)
      );
    },

    getInvoice: async (invoiceId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'invoices', invoiceId));
      recordFirestoreReads(tenantId, 1);
      return snap.exists() ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as GSTInvoice) : null;
    },
    createInvoice: (invoice) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'invoices', invoice.id), stripUndefined(invoice));
    },
    updateInvoiceSettlement: (invoiceId, amountPaid, balanceDue, status) => {
      tx.update(doc(firestore, 'tenants', tenantId, 'invoices', invoiceId), {
        amountPaid,
        balanceDue,
        status
      });
    },

    getSalesOrder: async (orderId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'sales_orders', orderId));
      return snap.exists() ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as SalesOrder) : null;
    },
    updateSalesOrderInvoiced: (orderId, approvedBy, approvedAt, convertedInvoiceNumber) => {
      tx.update(doc(firestore, 'tenants', tenantId, 'sales_orders', orderId), {
        status: 'INVOICED',
        approvedBy,
        approvedAt,
        convertedInvoiceNumber
      });
    },

    getPurchaseOrder: async (poId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'purchase_orders', poId));
      return snap.exists()
        ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as PurchaseOrder)
        : null;
    },
    getPrincipal: async (principalId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'principals', principalId));
      return snap.exists()
        ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as PrincipalCompany)
        : null;
    },
    updatePurchaseOrderReceived: (poId) => {
      tx.update(doc(firestore, 'tenants', tenantId, 'purchase_orders', poId), {
        status: 'RECEIVED'
      });
    },
    createPurchaseInvoice: (bill) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'purchase_invoices', bill.id), stripUndefined(bill));
    },

    createCreditNote: (note) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'credit_notes', note.id), stripUndefined(note));
    },

    hasPaymentIdempotencyKey: async (idemKey) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'payment_idempotency', idemKey));
      return snap.exists();
    },
    setPaymentIdempotencyKey: (idemKey, receiptId, receiptNumber, createdAt) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'payment_idempotency', idemKey), {
        id: idemKey,
        receiptId,
        receiptNumber,
        createdAt
      });
    },
    getPayment: async (paymentId) => {
      const snap = await tx.get(doc(firestore, 'tenants', tenantId, 'payments', paymentId));
      return snap.exists()
        ? ({ id: snap.id, ...(snap.data() as Record<string, unknown>) } as PaymentReceipt)
        : null;
    },
    createPayment: (receipt) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'payments', receipt.id), stripUndefined(receipt));
    },
    updatePaymentReconciled: (paymentId, allocatedInvoiceIds, reconciledBy, reconciledAt) => {
      tx.update(doc(firestore, 'tenants', tenantId, 'payments', paymentId), {
        reconciliationStatus: 'RECONCILED',
        reconciledBy,
        reconciledAt,
        allocatedInvoiceIds
      });
    },

    createStockMovement: (movement) => {
      tx.set(doc(firestore, 'tenants', tenantId, 'stock_movements', movement.id), stripUndefined(movement));
    }
  };
}

export async function createGstInvoiceAtomicInFirestore(
  tenantId: string,
  params: CreateInvoiceTxParams
): Promise<{ ok: true; data: CreateInvoiceTxOutput } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Cloud Firestore is not connected. Invoice number cannot be allocated and invoice was NOT created.' };
  }
  try {
    const data = await runTransaction(db, (tx) =>
      executeInvoiceTransactionCore(buildFirestoreTxAdapter(tenantId, tx), params)
    );
    return { ok: true, data };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Atomic GST invoice transaction failed.'
    };
  }
}

export async function receiveGrnAtomicInFirestore(
  tenantId: string,
  params: ReceiveGrnTxParams
): Promise<{ ok: true; data: ReceiveGrnTxOutput } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Cloud Firestore is not connected. GRN transaction aborted.' };
  }
  try {
    const data = await runTransaction(db, (tx) =>
      executeGrnTransactionCore(buildFirestoreTxAdapter(tenantId, tx), params)
    );
    return { ok: true, data };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Atomic GRN transaction failed.'
    };
  }
}

export async function createCreditNoteAtomicInFirestore(
  tenantId: string,
  params: CreateCreditNoteTxParams
): Promise<{ ok: true; data: CreateCreditNoteTxOutput } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Cloud Firestore is not connected. Credit Note transaction aborted.' };
  }
  try {
    const data = await runTransaction(db, (tx) =>
      executeCreditNoteTransactionCore(buildFirestoreTxAdapter(tenantId, tx), params)
    );
    return { ok: true, data };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Atomic Credit Note transaction failed.'
    };
  }
}

export async function recordPaymentAtomicInFirestore(
  tenantId: string,
  params: RecordPaymentTxParams
): Promise<{ ok: true; data: RecordPaymentTxOutput } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Cloud Firestore is not connected. Payment transaction aborted.' };
  }
  try {
    const data = await runTransaction(db, (tx) =>
      executePaymentTransactionCore(buildFirestoreTxAdapter(tenantId, tx), params)
    );
    return { ok: true, data };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Atomic Payment transaction failed.'
    };
  }
}

export async function reconcilePendingReceiptAtomicInFirestore(
  tenantId: string,
  params: ReconcilePendingTxParams
): Promise<{ ok: true; data: RecordPaymentTxOutput } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Cloud Firestore is not connected. Reconciliation transaction aborted.' };
  }
  try {
    const data = await runTransaction(db, (tx) =>
      executeReconcilePendingReceiptCore(buildFirestoreTxAdapter(tenantId, tx), params)
    );
    return { ok: true, data };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Atomic Receipt Reconciliation transaction failed.'
    };
  }
}

export async function deleteFirestoreDoc(
  tenantId: string,
  collectionName: string,
  docId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: true };
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, collectionName, docId));
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Delete blocked by Firestore rules.'
    };
  }
}

export function subscribeFirestoreCollectionWhereLimited<T>(
  tenantId: string,
  collectionName: string,
  field: string,
  value: string,
  maxDocs: number,
  onData: (items: T[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) return () => {};
  let initialLoaded = false;
  const q = query(
    collection(db, 'tenants', tenantId, collectionName),
    where(field, '==', value),
    limit(Math.max(25, maxDocs))
  );
  return onSnapshot(
    q,
    (snap) => {
      if (!snap.metadata.fromCache) {
        const readCount = initialLoaded ? snap.docChanges().length : Math.max(1, snap.size);
        if (readCount > 0) recordFirestoreReads(tenantId, readCount);
      }
      initialLoaded = true;
      onData(snap.docs.map((d) => d.data() as T));
    },
    (err) => onError?.(err.message)
  );
}

export * from './storageVendorRetailService';
