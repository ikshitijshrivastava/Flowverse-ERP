import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { recordFirestoreDeletes, recordFirestoreReads, recordFirestoreWrites } from './sparkQuotaEngine';
import { createMultiQueryReconciler, verifyOptimisticRecordVersion } from './b2bConcurrencyControlEngine';
import type { B2bCloudCommitOutcome } from './b2bLiveCommitGuard';
import { getIstDateTimeIso } from './istDate';
import type {
  B2bAuditLogEntry,
  B2bBusinessConnection,
  B2bBusinessInvitation,
  B2bCatalogItem,
  B2bConsolidatedDispatchBatch,
  B2bDigitalClaim,
  B2bLinkedCreditNote,
  B2bLinkedInvoice,
  B2bMarketplaceDocument,
  B2bPaymentSettlement,
  B2bPriceList,
  B2bSharedOrder,
  B2bSharedReconciliationRecord,
  B2bTradeScheme
} from '../types/domain';

function forwardListenerError(label: string, onError?: (err: Error) => void): (err: unknown) => void {
  return (err: unknown) => {
    const normalized = err instanceof Error ? err : new Error(String(err || `${label} sync failed`));
    if (onError) {
      onError(normalized);
    } else if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error(`[B2B Cloud Sync:${label}]`, normalized.message);
    }
  };
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export interface B2bCloudCommitResult {
  ok: boolean;
  cloudConfirmed: boolean;
  duplicateAlreadyProcessed?: boolean;
  outcome?: B2bCloudCommitOutcome;
  skippedDemoOrUnconfigured?: boolean;
  conflict?: boolean;
  nextVersion?: number;
  error?: string;
}

function buildFinancialAuditDoc(input: {
  id: string;
  action: B2bAuditLogEntry['action'];
  actorTenantId: string;
  actorName: string;
  distributorTenantId: string;
  retailerTenantId: string;
  summary: string;
}): B2bAuditLogEntry {
  return {
    id: input.id,
    timestampIst: getIstDateTimeIso(),
    actorTenantId: input.actorTenantId,
    actorUid: input.actorTenantId,
    actorName: input.actorName,
    action: input.action,
    distributorTenantId: input.distributorTenantId,
    retailerTenantId: input.retailerTenantId,
    summary: input.summary,
    dataMode: 'LIVE'
  };
}

function ensureLiveCloudReady(dataMode: string): { ready: true } | { ready: false; result: B2bCloudCommitResult } {
  if (dataMode !== 'LIVE') {
    return {
      ready: false,
      result: { ok: true, cloudConfirmed: false, outcome: 'DEMO_LOCAL', skippedDemoOrUnconfigured: true }
    };
  }
  if (!isFirebaseConfigured || !db) {
    return {
      ready: false,
      result: {
        ok: false,
        cloudConfirmed: false,
        outcome: 'FAILED',
        error: 'Cloud database is not configured or offline — LIVE B2B changes cannot be confirmed until connected to Firebase.'
      }
    };
  }
  return { ready: true };
}

export function isB2bCloudLiveAvailable(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

// ===== 1. INVITATIONS & CONNECTIONS =====

export async function saveB2bInvitationInFirestore(invitation: B2bBusinessInvitation): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(invitation.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const outcome = await runTransaction<B2bCloudCommitOutcome>(db!, async (tx) => {
      const ref = doc(db!, 'b2b_invitations', invitation.inviteCode);
      if ((await tx.get(ref)).exists()) {
        return 'DUPLICATE_ALREADY_PROCESSED';
      }
      tx.set(ref, stripUndefined({ ...invitation, version: 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      return 'CREATED';
    });
    recordFirestoreWrites(invitation.initiatorTenantId, outcome === 'CREATED' ? 1 : 0);
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome,
      nextVersion: 1
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to save B2B invitation in cloud.' };
  }
}

export async function acceptB2bInvitationAtomicTx(updatedInvitation: B2bBusinessInvitation): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(updatedInvitation.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const invRef = doc(db!, 'b2b_invitations', updatedInvitation.inviteCode);
    const txRes = await runTransaction<{ outcome: B2bCloudCommitOutcome; finalVer: number }>(db!, async (tx) => {
      const snap = await tx.get(invRef);
      if (!snap.exists()) throw new Error(`Invitation ${updatedInvitation.inviteCode} does not exist in cloud.`);
      const cur = snap.data() as B2bBusinessInvitation;
      if (
        (cur.status === 'AWAITING_INITIATOR_APPROVAL' || cur.status === 'REJECTED') &&
        cur.status === updatedInvitation.status &&
        cur.responderTenantId === updatedInvitation.responderTenantId
      ) {
        return { outcome: 'DUPLICATE_ALREADY_PROCESSED', finalVer: cur.version ?? 2 };
      }
      if (cur.status !== 'PENDING_INVITEE') throw new Error(`Invitation ${updatedInvitation.inviteCode} was already used (${cur.status}).`);
      if (Date.now() > cur.expiresAtMs) throw new Error(`Invitation ${updatedInvitation.inviteCode} expired on ${cur.expiresAtIso}.`);
      const nextVer = (cur.version ?? 1) + 1;
      tx.set(invRef, stripUndefined({ ...updatedInvitation, version: nextVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      return { outcome: 'UPDATED', finalVer: nextVer };
    });
    recordFirestoreReads(updatedInvitation.responderTenantId || 'b2b', 1);
    if (txRes.outcome !== 'DUPLICATE_ALREADY_PROCESSED') recordFirestoreWrites(updatedInvitation.responderTenantId || 'b2b', 1);
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: txRes.outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome: txRes.outcome,
      nextVersion: txRes.finalVer
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to accept invitation atomically.' };
  }
}

export async function fetchB2bInvitationByCode(inviteCode: string): Promise<B2bBusinessInvitation | null> {
  if (!isFirebaseConfigured || !db) return null;
  const clean = inviteCode.trim().toUpperCase();
  if (!clean) return null;
  try {
    const snap = await getDoc(doc(db, 'b2b_invitations', clean));
    recordFirestoreReads('b2b', 1);
    return snap.exists() ? (snap.data() as B2bBusinessInvitation) : null;
  } catch {
    return null;
  }
}

export async function commitB2bConnectionApprovalInFirestore(input: {
  invitation: B2bBusinessInvitation;
  connection?: B2bBusinessConnection;
  auditLog: B2bAuditLogEntry;
}): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(input.invitation.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const outcome = await runTransaction<B2bCloudCommitOutcome>(db!, async (tx) => {
      const invRef = doc(db!, 'b2b_invitations', input.invitation.inviteCode);
      const connRef = input.connection ? doc(db!, 'b2b_connections', input.connection.id) : null;
      const invSnap = await tx.get(invRef);
      const connSnap = connRef ? await tx.get(connRef) : null;

      if (invSnap.exists()) {
        const curInv = invSnap.data() as B2bBusinessInvitation;
        if (curInv.status === input.invitation.status && curInv.status === 'APPROVED') {
          return 'DUPLICATE_ALREADY_PROCESSED';
        }
      }
      const curInvVer = invSnap.exists() ? ((invSnap.data() as B2bBusinessInvitation).version ?? 1) : 1;
      const curConnVer = connSnap && connSnap.exists() ? ((connSnap.data() as B2bBusinessConnection).version ?? 0) : 0;

      tx.set(invRef, stripUndefined({ ...input.invitation, version: curInvVer + 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      if (input.connection && connRef) {
        tx.set(connRef, stripUndefined({ ...input.connection, version: curConnVer + 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      }
      tx.set(doc(db!, 'b2b_audit_logs', input.auditLog.id), stripUndefined(input.auditLog));
      return 'UPDATED';
    });
    if (outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(input.auditLog.actorTenantId, input.connection ? 3 : 2);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to finalize B2B connection in cloud.' };
  }
}

export async function saveB2bConnectionUpdateInFirestore(input: {
  connection: B2bBusinessConnection;
  auditLog: B2bAuditLogEntry;
}): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(input.connection.dataMode);
  if (!gate.ready) return gate.result;
  try {
    let nextVer = (input.connection.version ?? 1) + 1;
    await runTransaction(db!, async (tx) => {
      const connRef = doc(db!, 'b2b_connections', input.connection.id);
      const snap = await tx.get(connRef);
      if (snap.exists()) {
        const cur = snap.data() as B2bBusinessConnection;
        if (cur.status === 'TERMINATED' && input.connection.status !== 'TERMINATED') {
          throw new Error('Terminated connections cannot be reactivated — send a fresh invitation.');
        }
        const curVer = cur.version ?? 1;
        const check = verifyOptimisticRecordVersion({
          currentServerVersion: curVer,
          expectedClientVersion: input.connection.version ?? curVer,
          recordLabel: `Connection ${input.connection.id}`
        });
        if (!check.ok) throw new Error(check.conflictErrorEn || 'Version conflict');
        nextVer = check.nextVersion;
      }
      tx.set(connRef, stripUndefined({ ...input.connection, version: nextVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      tx.set(doc(db!, 'b2b_audit_logs', input.auditLog.id), stripUndefined(input.auditLog));
    });
    recordFirestoreWrites(input.auditLog.actorTenantId, 2);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED', nextVersion: nextVer };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update B2B connection.';
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', conflict: msg.includes('Conflict'), error: msg };
  }
}

// ===== 2. CATALOGUES, VERSIONED PRICE LISTS & SCHEMES =====

export async function saveB2bCatalogItemsBatchInFirestore(items: B2bCatalogItem[]): Promise<B2bCloudCommitResult> {
  if (items.length === 0) return { ok: true, cloudConfirmed: true, outcome: 'UPDATED' };
  const gate = ensureLiveCloudReady(items[0].dataMode);
  if (!gate.ready) return gate.result;
  const liveItems = items.filter((i) => i.dataMode === 'LIVE');
  if (liveItems.length === 0) return { ok: true, cloudConfirmed: false, outcome: 'DEMO_LOCAL', skippedDemoOrUnconfigured: true };
  try {
    const batch = writeBatch(db!);
    for (const item of liveItems) {
      const { distributorCostPrice: _cost, ...publicItem } = item;
      void _cost;
      batch.set(doc(db!, 'b2b_catalog_items', item.id), stripUndefined({ ...publicItem, version: (item.version ?? 0) + 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
    }
    await batch.commit();
    recordFirestoreWrites(liveItems[0].distributorTenantId, liveItems.length);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED' };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to publish B2B catalog items.' };
  }
}

export async function saveB2bPriceListInFirestore(priceList: B2bPriceList): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(priceList.dataMode);
  if (!gate.ready) return gate.result;
  try {
    await setDoc(doc(db!, 'b2b_price_lists', priceList.id), stripUndefined(priceList));
    recordFirestoreWrites(priceList.distributorTenantId, 1);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED', nextVersion: priceList.version };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to save B2B price list.' };
  }
}

export async function saveB2bTradeSchemeInFirestore(scheme: B2bTradeScheme): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(scheme.dataMode);
  if (!gate.ready) return gate.result;
  try {
    await setDoc(doc(db!, 'b2b_schemes', scheme.id), stripUndefined(scheme));
    recordFirestoreWrites(scheme.distributorTenantId, 1);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED' };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to save B2B scheme.' };
  }
}

// ===== 3. ATOMIC ORDERS, STOCK ALLOCATION, INVOICES, PAYMENTS, GRN & CLAIMS =====

export async function saveB2bOrderInFirestore(
  order: B2bSharedOrder,
  options?: { expectedVersion?: number; isCreate?: boolean; backorder?: B2bSharedOrder; decrementCatalogStock?: boolean }
): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(order.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const txRes = await runTransaction<{ outcome: B2bCloudCommitOutcome; nextVer: number }>(db!, async (tx) => {
      const ordRef = doc(db!, 'b2b_orders', order.id);
      const snap = await tx.get(ordRef);
      const boRef = options?.backorder ? doc(db!, 'b2b_orders', options.backorder.id) : null;
      const boSnap = boRef ? await tx.get(boRef) : null;

      const catUpdates: Array<{ ref: ReturnType<typeof doc>; payload: B2bCatalogItem }> = [];
      if (options?.decrementCatalogStock) {
        for (const ln of order.lines) {
          const catId = `${order.distributorTenantId}__${ln.skuCode.toUpperCase()}`;
          const catRef = doc(db!, 'b2b_catalog_items', catId);
          const catSnap = await tx.get(catRef);
          if (catSnap.exists()) {
            const curCat = catSnap.data() as B2bCatalogItem;
            const deduct = ln.allocatedQty + ln.freeQty;
            if (curCat.availableQty < deduct) {
              throw new Error(`Insufficient cloud stock for ${ln.name}: available ${curCat.availableQty}, needed ${deduct}.`);
            }
            const nextQty = Math.max(0, curCat.availableQty - deduct);
            catUpdates.push({
              ref: catRef,
              payload: stripUndefined({
                ...curCat,
                availableQty: nextQty,
                stockStatus: nextQty <= 0 ? 'OUT_OF_STOCK' : nextQty < Math.max(10, (curCat.moq || 1) * 2) ? 'LOW_STOCK' : 'IN_STOCK',
                version: (curCat.version ?? 1) + 1
              })
            });
          }
        }
      }

      let resolvedVer = 1;
      let resolvedOutcome: B2bCloudCommitOutcome = 'CREATED';
      if (snap.exists()) {
        const cur = snap.data() as B2bSharedOrder;
        if (options?.isCreate) {
          return { outcome: 'DUPLICATE_ALREADY_PROCESSED', nextVer: cur.version ?? 1 };
        }
        if (['DISPATCHED', 'DELIVERED', 'INVOICED', 'PARTIALLY_PAID', 'PAID', 'CLOSED'].includes(cur.status) && order.status === 'CANCELLED') {
          throw new Error(`Conflict detected: order ${cur.transactionRef} is already ${cur.status} and cannot be cancelled.`);
        }
        if (['CANCELLED', 'REJECTED'].includes(cur.status) && ['ACCEPTED', 'ALLOCATED', 'DISPATCHED'].includes(order.status)) {
          throw new Error(`Conflict detected: order ${cur.transactionRef} was already ${cur.status}.`);
        }
        const check = verifyOptimisticRecordVersion({
          currentServerVersion: cur.version ?? 1,
          expectedClientVersion: options?.expectedVersion ?? order.version ?? cur.version ?? 1,
          recordLabel: `Order ${order.transactionRef}`
        });
        if (!check.ok) throw new Error(check.conflictErrorEn || 'Order concurrency conflict');
        resolvedVer = check.nextVersion;
        resolvedOutcome = 'UPDATED';
      }

      for (const cu of catUpdates) tx.set(cu.ref, cu.payload);
      tx.set(ordRef, stripUndefined({ ...order, version: resolvedVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      if (options?.backorder && boRef && boSnap && !boSnap.exists()) {
        tx.set(boRef, stripUndefined({ ...options.backorder, version: 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      }
      return { outcome: resolvedOutcome, nextVer: resolvedVer };
    });
    if (txRes.outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(order.distributorTenantId, options?.backorder ? 2 : 1);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: txRes.outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome: txRes.outcome,
      nextVersion: txRes.nextVer
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to sync B2B order in cloud.';
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', conflict: msg.includes('Conflict'), error: msg };
  }
}

export async function saveB2bOrdersBulkInFirestore(
  ordersToCommit: readonly B2bSharedOrder[],
  expectedVersionsById: Record<string, number | undefined>
): Promise<{
  ok: boolean;
  cloudConfirmed: boolean;
  outcome: B2bCloudCommitOutcome;
  committedIds: string[];
  failedErrors: string[];
  error?: string;
}> {
  if (ordersToCommit.length === 0) {
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED', committedIds: [], failedErrors: [] };
  }
  const gate = ensureLiveCloudReady(ordersToCommit[0].dataMode);
  if (!gate.ready) {
    return {
      ok: gate.result.ok,
      cloudConfirmed: gate.result.cloudConfirmed,
      outcome: gate.result.outcome ?? 'FAILED',
      committedIds: [],
      failedErrors: gate.result.error ? [gate.result.error] : [],
      error: gate.result.error
    };
  }
  const committedIds: string[] = [];
  const failedErrors: string[] = [];
  for (const ord of ordersToCommit) {
    const res = await saveB2bOrderInFirestore(ord, { expectedVersion: expectedVersionsById[ord.id] });
    if (res.ok) committedIds.push(ord.id);
    else failedErrors.push(`${ord.distributorSoNumber}: ${res.error || 'failed'}`);
  }
  return {
    ok: failedErrors.length === 0,
    cloudConfirmed: committedIds.length > 0 && failedErrors.length === 0,
    outcome: failedErrors.length === 0 ? 'UPDATED' : 'FAILED',
    committedIds,
    failedErrors,
    error: failedErrors.length > 0 ? failedErrors.join(' | ') : undefined
  };
}

export async function saveB2bLinkedInvoiceInFirestore(input: {
  invoice: B2bLinkedInvoice;
  updatedOrder: B2bSharedOrder;
  reconciliation?: B2bSharedReconciliationRecord;
}): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(input.invoice.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const outcome = await runTransaction<B2bCloudCommitOutcome>(db!, async (tx) => {
      const invRef = doc(db!, 'b2b_invoices', input.invoice.id);
      if ((await tx.get(invRef)).exists()) {
        return 'DUPLICATE_ALREADY_PROCESSED';
      }
      const ordRef = doc(db!, 'b2b_orders', input.updatedOrder.id);
      const ordSnap = await tx.get(ordRef);
      const nextOrdVer = ordSnap.exists() ? ((ordSnap.data() as B2bSharedOrder).version ?? 1) + 1 : 1;
      tx.set(invRef, stripUndefined({ ...input.invoice, version: 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      tx.set(ordRef, stripUndefined({ ...input.updatedOrder, version: nextOrdVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      if (input.reconciliation) {
        tx.set(doc(db!, 'b2b_reconciliation', input.reconciliation.transactionRef), stripUndefined(input.reconciliation));
      }
      const auditId = `b2baud_inv_${input.invoice.id}`;
      tx.set(
        doc(db!, 'b2b_audit_logs', auditId),
        stripUndefined(
          buildFinancialAuditDoc({
            id: auditId,
            action: 'INVOICE_POSTED',
            actorTenantId: input.invoice.distributorTenantId,
            actorName: input.invoice.createdBy,
            distributorTenantId: input.invoice.distributorTenantId,
            retailerTenantId: input.invoice.retailerTenantId,
            summary: `Posted linked GST invoice ${input.invoice.salesInvoiceNumber} (${input.invoice.transactionRef}, ₹${input.invoice.grandTotalINR.toFixed(2)})`
          })
        )
      );
      return 'CREATED';
    });
    if (outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(input.invoice.distributorTenantId, input.reconciliation ? 4 : 3);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome,
      nextVersion: 1
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to sync B2B linked invoice.' };
  }
}

export async function saveB2bGrnVerificationInFirestore(updatedInvoice: B2bLinkedInvoice): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(updatedInvoice.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const txRes = await runTransaction<{ outcome: B2bCloudCommitOutcome; nextVer: number }>(db!, async (tx) => {
      const invRef = doc(db!, 'b2b_invoices', updatedInvoice.id);
      const snap = await tx.get(invRef);
      if (!snap.exists()) throw new Error(`Invoice ${updatedInvoice.salesInvoiceNumber} not found in cloud.`);
      const cur = snap.data() as B2bLinkedInvoice;
      if (cur.grnVerified && cur.retailerStockPosted) {
        return { outcome: 'DUPLICATE_ALREADY_PROCESSED', nextVer: cur.version ?? 1 };
      }
      const nextVer = (cur.version ?? 1) + 1;
      tx.set(
        invRef,
        stripUndefined({
          ...cur,
          grnVerified: true,
          grnVerifiedAtIst: updatedInvoice.grnVerifiedAtIst,
          grnVerifiedBy: updatedInvoice.grnVerifiedBy,
          retailerStockPosted: true,
          paymentStatus: updatedInvoice.paymentStatus,
          updatedAtIst: updatedInvoice.updatedAtIst,
          version: nextVer,
          cloudSyncStatus: 'CLOUD_SYNCHRONISED'
        })
      );
      return { outcome: 'UPDATED', nextVer };
    });
    if (txRes.outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(updatedInvoice.retailerTenantId, 1);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: txRes.outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome: txRes.outcome,
      nextVersion: txRes.nextVer
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to confirm GRN in cloud.' };
  }
}

export async function saveB2bPaymentSettlementInFirestore(input: {
  payment: B2bPaymentSettlement;
  updatedInvoice: B2bLinkedInvoice;
  updatedOrder: B2bSharedOrder;
}): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(input.payment.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const outcome = await runTransaction<B2bCloudCommitOutcome>(db!, async (tx) => {
      const payRef = doc(db!, 'b2b_payments', input.payment.id);
      const invRef = doc(db!, 'b2b_invoices', input.updatedInvoice.id);
      const ordRef = doc(db!, 'b2b_orders', input.updatedOrder.id);
      const paySnap = await tx.get(payRef);
      if (paySnap.exists()) return 'DUPLICATE_ALREADY_PROCESSED';
      const invSnap = await tx.get(invRef);
      const ordSnap = await tx.get(ordRef);

      let nextInvDoc: B2bLinkedInvoice;
      if (invSnap.exists()) {
        const curInv = invSnap.data() as B2bLinkedInvoice;
        if (input.payment.totalSettledINR > curInv.balanceDueINR + 0.05) {
          throw new Error(`Payment ₹${input.payment.totalSettledINR.toFixed(2)} exceeds current cloud balance due ₹${curInv.balanceDueINR.toFixed(2)}.`);
        }
        const nextPaid = Math.round((curInv.amountPaidINR + input.payment.amountPaidINR) * 100) / 100;
        const nextTds = Math.round((curInv.tdsDeductedINR + input.payment.tdsDeductedINR) * 100) / 100;
        const nextBal = Math.round(Math.max(0, curInv.grandTotalINR - nextPaid - nextTds - curInv.creditNotesAdjustedINR) * 100) / 100;
        const nextPayStatus: B2bLinkedInvoice['paymentStatus'] =
          nextBal <= 0.01 ? (curInv.grnVerified ? 'CLOSED' : 'PAID') : 'PARTIALLY_PAID';
        nextInvDoc = stripUndefined({
          ...curInv,
          amountPaidINR: nextPaid,
          tdsDeductedINR: nextTds,
          balanceDueINR: nextBal,
          paymentStatus: nextPayStatus,
          updatedAtIst: input.updatedInvoice.updatedAtIst,
          version: (curInv.version ?? 1) + 1,
          cloudSyncStatus: 'CLOUD_SYNCHRONISED'
        });
      } else {
        nextInvDoc = stripUndefined({ ...input.updatedInvoice, version: 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' });
      }
      const nextOrdVer = ordSnap.exists() ? ((ordSnap.data() as B2bSharedOrder).version ?? 1) + 1 : 1;

      tx.set(invRef, nextInvDoc);
      tx.set(payRef, stripUndefined(input.payment));
      tx.set(ordRef, stripUndefined({ ...input.updatedOrder, version: nextOrdVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      const auditId = `b2baud_pay_${input.payment.id}`;
      tx.set(
        doc(db!, 'b2b_audit_logs', auditId),
        stripUndefined(
          buildFinancialAuditDoc({
            id: auditId,
            action: 'PAYMENT_POSTED',
            actorTenantId: input.payment.recordedByTenantId,
            actorName: input.payment.recordedByName,
            distributorTenantId: input.payment.distributorTenantId,
            retailerTenantId: input.payment.retailerTenantId,
            summary: `Posted ${input.payment.paymentMode} payment ₹${input.payment.amountPaidINR.toFixed(2)} on ${input.payment.transactionRef}`
          })
        )
      );
      return 'CREATED';
    });
    if (outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(input.payment.recordedByTenantId, 4);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome
    };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to sync B2B payment settlement.' };
  }
}

export async function saveB2bClaimInFirestore(input: {
  claim: B2bDigitalClaim;
  isCreate?: boolean;
  creditNote?: B2bLinkedCreditNote;
  updatedInvoice?: B2bLinkedInvoice;
  replacementOrder?: B2bSharedOrder;
}): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(input.claim.dataMode);
  if (!gate.ready) return gate.result;
  try {
    const txRes = await runTransaction<{ outcome: B2bCloudCommitOutcome; writes: number }>(db!, async (tx) => {
      const clmRef = doc(db!, 'b2b_claims', input.claim.id);
      const cnRef = input.creditNote ? doc(db!, 'b2b_credit_notes', input.creditNote.id) : null;
      const invRef = input.updatedInvoice ? doc(db!, 'b2b_invoices', input.updatedInvoice.id) : null;
      const repRef = input.replacementOrder ? doc(db!, 'b2b_orders', input.replacementOrder.id) : null;

      const clmSnap = await tx.get(clmRef);
      const cnSnap = cnRef ? await tx.get(cnRef) : null;
      const invSnap = invRef ? await tx.get(invRef) : null;
      const repSnap = repRef ? await tx.get(repRef) : null;

      let txWrites = 1;
      let txOutcome: B2bCloudCommitOutcome = 'UPDATED';
      let nextClmVer = 1;

      if (clmSnap.exists()) {
        const curClm = clmSnap.data() as B2bDigitalClaim;
        if (input.isCreate) return { outcome: 'DUPLICATE_ALREADY_PROCESSED', writes: 0 };
        if (curClm.status === 'SETTLED' && input.claim.status === 'SETTLED') {
          return { outcome: 'DUPLICATE_ALREADY_PROCESSED', writes: 0 };
        }
        const check = verifyOptimisticRecordVersion({
          currentServerVersion: curClm.version ?? 1,
          expectedClientVersion: input.claim.version ?? curClm.version ?? 1,
          recordLabel: `Claim ${curClm.claimNumber}`
        });
        if (!check.ok) throw new Error(check.conflictErrorEn || 'Claim concurrency conflict');
        nextClmVer = check.nextVersion;
      } else {
        txOutcome = 'CREATED';
      }

      if (input.creditNote && cnSnap && cnSnap.exists()) {
        return { outcome: 'DUPLICATE_ALREADY_PROCESSED', writes: 0 };
      }

      tx.set(clmRef, stripUndefined({ ...input.claim, version: nextClmVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
      if (input.creditNote && cnRef) {
        tx.set(cnRef, stripUndefined(input.creditNote));
        txWrites += 1;
        const auditId = `b2baud_cn_${input.creditNote.id}`;
        tx.set(
          doc(db!, 'b2b_audit_logs', auditId),
          stripUndefined(
            buildFinancialAuditDoc({
              id: auditId,
              action: 'CREDIT_NOTE_POSTED',
              actorTenantId: input.creditNote.distributorTenantId,
              actorName: input.creditNote.createdBy,
              distributorTenantId: input.creditNote.distributorTenantId,
              retailerTenantId: input.creditNote.retailerTenantId,
              summary: `Posted Credit Note ${input.creditNote.creditNoteNumber} (₹${input.creditNote.totalCreditINR.toFixed(2)}) for ${input.claim.claimNumber}`
            })
          )
        );
        txWrites += 1;
      }
      if (input.updatedInvoice && invRef) {
        const nextInvVer = invSnap && invSnap.exists() ? ((invSnap.data() as B2bLinkedInvoice).version ?? 1) + 1 : 1;
        tx.set(invRef, stripUndefined({ ...input.updatedInvoice, version: nextInvVer, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
        txWrites += 1;
      }
      if (input.replacementOrder && repRef && repSnap && !repSnap.exists()) {
        tx.set(repRef, stripUndefined({ ...input.replacementOrder, version: 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' }));
        txWrites += 1;
      }
      return { outcome: txOutcome, writes: txWrites };
    });
    if (txRes.outcome !== 'DUPLICATE_ALREADY_PROCESSED') {
      recordFirestoreWrites(input.claim.distributorTenantId, txRes.writes);
    }
    return {
      ok: true,
      cloudConfirmed: true,
      duplicateAlreadyProcessed: txRes.outcome === 'DUPLICATE_ALREADY_PROCESSED',
      outcome: txRes.outcome
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to sync B2B claim.';
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', conflict: msg.includes('Conflict'), error: msg };
  }
}

export async function saveB2bDispatchBatchInFirestore(dispatchBatch: B2bConsolidatedDispatchBatch): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(dispatchBatch.dataMode);
  if (!gate.ready) return gate.result;
  try {
    await setDoc(doc(db!, 'b2b_dispatch_batches', dispatchBatch.id), stripUndefined(dispatchBatch));
    recordFirestoreWrites(dispatchBatch.distributorTenantId, 1);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED' };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to save dispatch batch.' };
  }
}

// ===== 4. REAL-TIME CROSS-DEVICE TENANT-ISOLATED FIRESTORE SUBSCRIPTIONS =====

export function subscribeB2bInvitationsForTenant(
  tenantId: string,
  onData: (rows: B2bBusinessInvitation[]) => void,
  userEmail?: string,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const reconciler = createMultiQueryReconciler<B2bBusinessInvitation>((a, b) =>
    (b.createdAtIst || '').localeCompare(a.createdAtIst || '')
  );
  const unsubs: Unsubscribe[] = [];
  const attach = (queryKey: string, q: ReturnType<typeof query>) => {
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          recordFirestoreReads(tenantId, Math.max(1, snap.size));
          const rows = snap.docs.map((d) => ({ ...(d.data() as B2bBusinessInvitation), id: d.id }));
          onData(reconciler.applySnapshot(queryKey, rows));
        },
        forwardListenerError(`invitations:${queryKey}`, onError)
      )
    );
  };
  attach('initiator', query(collection(db, 'b2b_invitations'), where('initiatorTenantId', '==', tenantId)));
  attach('responder', query(collection(db, 'b2b_invitations'), where('responderTenantId', '==', tenantId)));
  attach('targetTenant', query(collection(db, 'b2b_invitations'), where('targetTenantIdHint', '==', tenantId)));
  const cleanEmail = (userEmail || '').trim().toLowerCase();
  if (cleanEmail) {
    attach('targetEmail', query(collection(db, 'b2b_invitations'), where('targetEmailHint', '==', cleanEmail)));
  }
  return () => { unsubs.forEach((u) => u()); };
}

export function subscribeB2bConnectionsForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bBusinessConnection[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_connections'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bBusinessConnection), id: d.id })));
  }, forwardListenerError('connections', onError));
}

export function subscribeB2bCatalogForDistributors(distributorTenantIds: readonly string[], callerTenantId: string, onData: (rows: B2bCatalogItem[]) => void, onError?: (err: Error) => void): Unsubscribe {
  const uniqueIds = Array.from(new Set(distributorTenantIds.filter(Boolean))).slice(0, 10);
  if (!isFirebaseConfigured || !db || uniqueIds.length === 0) return () => {};
  const q = uniqueIds.length === 1 ? query(collection(db, 'b2b_catalog_items'), where('distributorTenantId', '==', uniqueIds[0])) : query(collection(db, 'b2b_catalog_items'), where('distributorTenantId', 'in', uniqueIds));
  return onSnapshot(q, (snap) => {
    recordFirestoreReads(callerTenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bCatalogItem), id: d.id })));
  }, forwardListenerError('catalog', onError));
}

export function subscribeB2bPriceListsForDistributors(
  distributorTenantIds: readonly string[],
  callerTenantId: string,
  onData: (rows: B2bPriceList[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const uniqueIds = Array.from(new Set(distributorTenantIds.filter(Boolean))).slice(0, 10);
  if (!isFirebaseConfigured || !db || uniqueIds.length === 0) return () => {};
  const reconciler = createMultiQueryReconciler<B2bPriceList>((a, b) =>
    (b.updatedAtIst || '').localeCompare(a.updatedAtIst || '')
  );
  const unsubs: Unsubscribe[] = [];
  const attach = (key: string, q: ReturnType<typeof query>) => {
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          recordFirestoreReads(callerTenantId, Math.max(1, snap.size));
          onData(reconciler.applySnapshot(key, snap.docs.map((d) => ({ ...(d.data() as B2bPriceList), id: d.id }))));
        },
        forwardListenerError(`price_lists:${key}`, onError)
      )
    );
  };
  if (uniqueIds.length === 1 && uniqueIds[0] === callerTenantId) {
    attach('distOwn', query(collection(db, 'b2b_price_lists'), where('distributorTenantId', '==', callerTenantId)));
  } else {
    const qPub =
      uniqueIds.length === 1
        ? query(collection(db, 'b2b_price_lists'), where('publicDistributorTenantId', '==', uniqueIds[0]))
        : query(collection(db, 'b2b_price_lists'), where('publicDistributorTenantId', 'in', uniqueIds));
    attach('retailerPublic', qPub);
    attach('retailerPrivate', query(collection(db, 'b2b_price_lists'), where('targetRetailerTenantId', '==', callerTenantId)));
    attach('retailerGroup', query(collection(db, 'b2b_price_lists'), where('visibleToRetailerTenantIds', 'array-contains', callerTenantId)));
  }
  return () => { unsubs.forEach((u) => u()); };
}

export function subscribeB2bSchemesForDistributors(
  distributorTenantIds: readonly string[],
  callerTenantId: string,
  onData: (rows: B2bTradeScheme[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const uniqueIds = Array.from(new Set(distributorTenantIds.filter(Boolean))).slice(0, 10);
  if (!isFirebaseConfigured || !db || uniqueIds.length === 0) return () => {};
  const reconciler = createMultiQueryReconciler<B2bTradeScheme>((a, b) =>
    (b.createdAtIst || '').localeCompare(a.createdAtIst || '')
  );
  const unsubs: Unsubscribe[] = [];
  const attach = (key: string, q: ReturnType<typeof query>) => {
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          recordFirestoreReads(callerTenantId, Math.max(1, snap.size));
          onData(reconciler.applySnapshot(key, snap.docs.map((d) => ({ ...(d.data() as B2bTradeScheme), id: d.id }))));
        },
        forwardListenerError(`schemes:${key}`, onError)
      )
    );
  };
  if (uniqueIds.length === 1 && uniqueIds[0] === callerTenantId) {
    attach('distOwn', query(collection(db, 'b2b_schemes'), where('distributorTenantId', '==', callerTenantId)));
  } else {
    const qPub =
      uniqueIds.length === 1
        ? query(collection(db, 'b2b_schemes'), where('publicDistributorTenantId', '==', uniqueIds[0]))
        : query(collection(db, 'b2b_schemes'), where('publicDistributorTenantId', 'in', uniqueIds));
    attach('retailerPublic', qPub);
    attach('retailerPrivate', query(collection(db, 'b2b_schemes'), where('targetRetailerTenantId', '==', callerTenantId)));
    attach('retailerGroup', query(collection(db, 'b2b_schemes'), where('visibleToRetailerTenantIds', 'array-contains', callerTenantId)));
  }
  return () => { unsubs.forEach((u) => u()); };
}

export function subscribeB2bOrdersForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bSharedOrder[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_orders'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bSharedOrder), id: d.id })));
  }, forwardListenerError('orders', onError));
}

export function subscribeB2bInvoicesForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bLinkedInvoice[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_invoices'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bLinkedInvoice), id: d.id })));
  }, forwardListenerError('invoices', onError));
}

export function subscribeB2bPaymentsForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bPaymentSettlement[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_payments'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bPaymentSettlement), id: d.id })));
  }, forwardListenerError('payments', onError));
}

export function subscribeB2bClaimsForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bDigitalClaim[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_claims'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bDigitalClaim), id: d.id })));
  }, forwardListenerError('claims', onError));
}

export function subscribeB2bCreditNotesForTenant(tenantId: string, role: 'DISTRIBUTOR' | 'RETAILER', onData: (rows: B2bLinkedCreditNote[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_credit_notes'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bLinkedCreditNote), id: d.id })));
  }, forwardListenerError('credit_notes', onError));
}

export function subscribeB2bDispatchBatchesForDistributor(distributorTenantId: string, onData: (rows: B2bConsolidatedDispatchBatch[]) => void, onError?: (err: Error) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db || !distributorTenantId) return () => {};
  return onSnapshot(query(collection(db, 'b2b_dispatch_batches'), where('distributorTenantId', '==', distributorTenantId)), (snap) => {
    recordFirestoreReads(distributorTenantId, Math.max(1, snap.size));
    onData(snap.docs.map((d) => ({ ...(d.data() as B2bConsolidatedDispatchBatch), id: d.id })));
  }, forwardListenerError('dispatch_batches', onError));
}

export function subscribeB2bAuditLogsForTenant(
  tenantId: string,
  role: 'DISTRIBUTOR' | 'RETAILER',
  onData: (rows: B2bAuditLogEntry[]) => void, onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db || !tenantId) return () => {};
  const field = role === 'DISTRIBUTOR' ? 'distributorTenantId' : 'retailerTenantId';
  return onSnapshot(query(collection(db, 'b2b_audit_logs'), where(field, '==', tenantId)), (snap) => {
    recordFirestoreReads(tenantId, Math.max(1, snap.size));
    const rows = snap.docs
      .map((d) => ({ ...(d.data() as B2bAuditLogEntry), id: d.id }))
      .sort((a, b) => (b.timestampIst || '').localeCompare(a.timestampIst || ''));
    onData(rows);
  }, forwardListenerError('audit_logs', onError));
}

// ===== 5. MARKETPLACE DOCUMENTS (PICS, PDF & EXCEL CATALOGUES / PRICE LISTS / SCHEMES) =====

export async function saveB2bMarketplaceDocInFirestore(docItem: B2bMarketplaceDocument): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(docItem.dataMode);
  if (!gate.ready) return gate.result;
  try {
    await setDoc(
      doc(db!, 'b2b_marketplace_docs', docItem.id),
      stripUndefined({ ...docItem, cloudSyncStatus: 'CLOUD_SYNCHRONISED' })
    );
    recordFirestoreWrites(docItem.distributorTenantId, 1);
    return { ok: true, cloudConfirmed: true, outcome: 'CREATED' };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to publish marketplace file.' };
  }
}

export async function deleteB2bMarketplaceDocInFirestore(docItem: B2bMarketplaceDocument): Promise<B2bCloudCommitResult> {
  const gate = ensureLiveCloudReady(docItem.dataMode);
  if (!gate.ready) return gate.result;
  try {
    await deleteDoc(doc(db!, 'b2b_marketplace_docs', docItem.id));
    recordFirestoreDeletes(docItem.distributorTenantId, 1);
    return { ok: true, cloudConfirmed: true, outcome: 'UPDATED' };
  } catch (err: unknown) {
    return { ok: false, cloudConfirmed: false, outcome: 'FAILED', error: err instanceof Error ? err.message : 'Failed to delete marketplace file.' };
  }
}

export function subscribeB2bMarketplaceDocsForDistributors(
  distributorTenantIds: readonly string[],
  callerTenantId: string,
  onData: (rows: B2bMarketplaceDocument[]) => void,
  role: 'DISTRIBUTOR' | 'RETAILER' = 'RETAILER',
  onError?: (err: Error) => void
): Unsubscribe {
  const uniqueIds = Array.from(new Set(distributorTenantIds.filter(Boolean))).slice(0, 10);
  if (!isFirebaseConfigured || !db || uniqueIds.length === 0) return () => {};
  const reconciler = createMultiQueryReconciler<B2bMarketplaceDocument>((a, b) =>
    (b.publishedAtIst || '').localeCompare(a.publishedAtIst || '')
  );
  const unsubs: Unsubscribe[] = [];
  const attach = (queryKey: string, q: ReturnType<typeof query>) => {
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          recordFirestoreReads(callerTenantId, Math.max(1, snap.size));
          const rows = snap.docs.map((d) => ({ ...(d.data() as B2bMarketplaceDocument), id: d.id }));
          onData(reconciler.applySnapshot(queryKey, rows));
        },
        forwardListenerError(`marketplace_docs:${queryKey}`, onError)
      )
    );
  };

  if (role === 'DISTRIBUTOR') {
    attach('distOwn', query(collection(db, 'b2b_marketplace_docs'), where('distributorTenantId', '==', callerTenantId)));
  } else {
    const qPublic =
      uniqueIds.length === 1
        ? query(collection(db, 'b2b_marketplace_docs'), where('publicDistributorTenantId', '==', uniqueIds[0]))
        : query(collection(db, 'b2b_marketplace_docs'), where('publicDistributorTenantId', 'in', uniqueIds));
    attach('retailerPublic', qPublic);
    attach('retailerPrivate', query(collection(db, 'b2b_marketplace_docs'), where('targetRetailerTenantId', '==', callerTenantId)));
    attach('retailerGroup', query(collection(db, 'b2b_marketplace_docs'), where('visibleToRetailerTenantIds', 'array-contains', callerTenantId)));
  }
  return () => { unsubs.forEach((u) => u()); };
}

export async function migrateLegacyLocalLiveB2bRecordsToCloud(input: {
  connections: readonly B2bBusinessConnection[];
  orders: readonly B2bSharedOrder[];
  invoices: readonly B2bLinkedInvoice[];
}): Promise<{ migratedCount: number; alreadyPresentCount: number; failedCount: number; errors: string[] }> {
  if (!isFirebaseConfigured || !db) return { migratedCount: 0, alreadyPresentCount: 0, failedCount: 0, errors: ['Firebase is not configured.'] };
  let migratedCount = 0;
  let alreadyPresentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];
  for (const conn of input.connections.filter((c) => c.dataMode === 'LIVE')) {
    try {
      const ref = doc(db, 'b2b_connections', conn.id);
      if ((await getDoc(ref)).exists()) { alreadyPresentCount += 1; }
      else { await setDoc(ref, stripUndefined({ ...conn, version: conn.version ?? 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' })); migratedCount += 1; }
    } catch (e) { failedCount += 1; errors.push(`Connection ${conn.id}: ${e instanceof Error ? e.message : 'failed'}`); }
  }
  for (const ord of input.orders.filter((o) => o.dataMode === 'LIVE')) {
    try {
      const ref = doc(db, 'b2b_orders', ord.id);
      if ((await getDoc(ref)).exists()) { alreadyPresentCount += 1; }
      else { await setDoc(ref, stripUndefined({ ...ord, version: ord.version ?? 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' })); migratedCount += 1; }
    } catch (e) { failedCount += 1; errors.push(`Order ${ord.transactionRef}: ${e instanceof Error ? e.message : 'failed'}`); }
  }
  for (const inv of input.invoices.filter((i) => i.dataMode === 'LIVE')) {
    try {
      const ref = doc(db, 'b2b_invoices', inv.id);
      if ((await getDoc(ref)).exists()) { alreadyPresentCount += 1; }
      else { await setDoc(ref, stripUndefined({ ...inv, version: inv.version ?? 1, cloudSyncStatus: 'CLOUD_SYNCHRONISED' })); migratedCount += 1; }
    } catch (e) { failedCount += 1; errors.push(`Invoice ${inv.salesInvoiceNumber}: ${e instanceof Error ? e.message : 'failed'}`); }
  }
  return { migratedCount, alreadyPresentCount, failedCount, errors };
}
