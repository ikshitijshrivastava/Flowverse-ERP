import type {
  B2bBooksApprovalEntry,
  B2bBusinessInvitation,
  B2bDataMode,
  B2bLinkedInvoice,
  B2bPartyRole,
  B2bPaymentSettlement,
  B2bRetailerGroup,
  B2bSharedOrder,
  InventoryBatch,
  SalesOrder
} from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import { generateDocumentId } from './idGenerator';

export function openB2bDocumentInNewTab(input: {
  title: string;
  fileName: string;
  mimeType?: string;
  dataUrl?: string;
  subtitle?: string;
}): { ok: boolean; mode: 'NEW_TAB' | 'DOWNLOAD_FALLBACK' | 'FAILED'; error?: string } {
  if (!input.dataUrl || typeof window === 'undefined') {
    return { ok: false, mode: 'FAILED', error: 'Document content is unavailable.' };
  }
  try {
    let targetUrl = input.dataUrl;
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && input.dataUrl.includes(';base64,')) {
      const [header, b64] = input.dataUrl.split(';base64,');
      const mime = header.replace('data:', '') || input.mimeType || 'application/octet-stream';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      targetUrl = URL.createObjectURL(blob);
    }

    const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
    if (win) {
      return { ok: true, mode: 'NEW_TAB' };
    }
    if (typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = targetUrl;
      a.download = input.fileName || `${input.title}.bin`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: true, mode: 'DOWNLOAD_FALLBACK' };
    }
    return { ok: false, mode: 'FAILED', error: 'Allow pop-ups to preview in a new window.' };
  } catch (err: unknown) {
    return { ok: false, mode: 'FAILED', error: err instanceof Error ? err.message : 'Preview failed.' };
  }
}

export type B2bInviteCategoryBucket = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'LAPSED';

export function classifyB2bInvitationBucket(
  inv: B2bBusinessInvitation,
  nowMs: number = Date.now()
): B2bInviteCategoryBucket {
  if (inv.status === 'APPROVED') return 'ACCEPTED';
  if (inv.status === 'REJECTED') return 'REJECTED';
  if (inv.status === 'EXPIRED' || inv.status === 'CANCELLED') return 'LAPSED';
  if (inv.status === 'PENDING_INVITEE' && inv.expiresAtMs > 0 && nowMs > inv.expiresAtMs) {
    return 'LAPSED';
  }
  return 'PENDING';
}

export function categorizeB2bInvitations(
  invitations: readonly B2bBusinessInvitation[],
  nowMs: number = Date.now()
): Record<B2bInviteCategoryBucket, B2bBusinessInvitation[]> {
  const buckets: Record<B2bInviteCategoryBucket, B2bBusinessInvitation[]> = {
    PENDING: [],
    ACCEPTED: [],
    REJECTED: [],
    LAPSED: []
  };
  const sorted = [...invitations].sort((a, b) => (b.createdAtIst || '').localeCompare(a.createdAtIst || ''));
  for (const inv of sorted) {
    buckets[classifyB2bInvitationBucket(inv, nowMs)].push(inv);
  }
  return buckets;
}

const GROUPS_KEY_PREFIX = 'distflow_b2b_retailer_groups_v88_';
const memGroups = new Map<string, B2bRetailerGroup[]>();

function groupsKey(mode: B2bDataMode, distributorTenantId: string): string {
  return `${GROUPS_KEY_PREFIX}${mode}_${distributorTenantId}`;
}

export function loadDistributorRetailerGroups(
  mode: B2bDataMode,
  distributorTenantId: string
): B2bRetailerGroup[] {
  const key = groupsKey(mode, distributorTenantId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as B2bRetailerGroup[];
        if (Array.isArray(parsed)) {
          memGroups.set(key, parsed);
          return parsed;
        }
      }
    }
  } catch {
    // fallback
  }
  return memGroups.get(key) ?? [];
}

export function saveDistributorRetailerGroups(
  mode: B2bDataMode,
  distributorTenantId: string,
  groups: readonly B2bRetailerGroup[]
): void {
  const key = groupsKey(mode, distributorTenantId);
  const copy = [...groups];
  memGroups.set(key, copy);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(copy));
    }
  } catch {
    // ignore
  }
}

export function createDistributorRetailerGroup(input: {
  distributorTenantId: string;
  name: string;
  description?: string;
  retailerTenantIds: readonly string[];
  createdBy: string;
  dataMode: B2bDataMode;
  existingGroups?: readonly B2bRetailerGroup[];
}): { ok: true; group: B2bRetailerGroup } | { ok: false; error: string } {
  const cleanName = (input.name || '').trim();
  if (cleanName.length < 2) return { ok: false, error: 'Group / category name must be at least 2 characters.' };
  const duplicate = (input.existingGroups ?? []).some(
    (g) => g.distributorTenantId === input.distributorTenantId && g.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) return { ok: false, error: `A retailer group named "${cleanName}" already exists.` };
  const nowIst = getIstDateTimeIso();
  return {
    ok: true,
    group: {
      id: generateDocumentId('b2bgrp'),
      distributorTenantId: input.distributorTenantId,
      name: cleanName,
      description: input.description?.trim() || undefined,
      retailerTenantIds: Array.from(new Set(input.retailerTenantIds.filter(Boolean))),
      createdAtIst: nowIst,
      updatedAtIst: nowIst,
      createdBy: input.createdBy || 'Owner',
      dataMode: input.dataMode
    }
  };
}

export interface SkuMultiSourceStockDemand {
  skuCode: string;
  totalWarehouseStockQty: number;
  pendingSfaOrdersQty: number;
  pendingB2bOrdersQty: number;
  totalCommittedDemandQty: number;
  netFreeStockQty: number;
  status: 'SUFFICIENT' | 'TIGHT' | 'SHORTFALL';
}

export function computeOverallStockVsMultiSourceDemand(input: {
  batches: readonly InventoryBatch[];
  skuCodeBySkuId: ReadonlyMap<string, string>;
  salesOrders: readonly SalesOrder[];
  b2bOrders: readonly B2bSharedOrder[];
}): Map<string, SkuMultiSourceStockDemand> {
  const stockBySku = new Map<string, number>();
  const sfaBySku = new Map<string, number>();
  const b2bBySku = new Map<string, number>();
  const allSkuCodes = new Set<string>();

  for (const b of input.batches) {
    const code = (input.skuCodeBySkuId.get(b.skuId) || b.skuId).toUpperCase();
    allSkuCodes.add(code);
    stockBySku.set(code, (stockBySku.get(code) ?? 0) + Math.max(0, b.qtyAvailable));
  }

  for (const so of input.salesOrders) {
    if (so.status !== 'DRAFT' && so.status !== 'APPROVED') continue;
    for (const ln of so.lines ?? []) {
      const code = (input.skuCodeBySkuId.get(ln.skuId) || ln.skuId).toUpperCase();
      allSkuCodes.add(code);
      sfaBySku.set(code, (sfaBySku.get(code) ?? 0) + Math.max(0, ln.qty));
    }
  }

  for (const ord of input.b2bOrders) {
    if (['DISPATCHED', 'DELIVERED', 'INVOICED', 'PARTIALLY_PAID', 'PAID', 'CLOSED', 'REJECTED', 'CANCELLED'].includes(ord.status)) {
      continue;
    }
    for (const ln of ord.lines ?? []) {
      const code = ln.skuCode.toUpperCase();
      allSkuCodes.add(code);
      b2bBySku.set(code, (b2bBySku.get(code) ?? 0) + Math.max(0, ln.orderedQty));
    }
  }

  const out = new Map<string, SkuMultiSourceStockDemand>();
  for (const code of allSkuCodes) {
    const totalStock = stockBySku.get(code) ?? 0;
    const sfaQty = sfaBySku.get(code) ?? 0;
    const b2bQty = b2bBySku.get(code) ?? 0;
    const totalDemand = sfaQty + b2bQty;
    const netFree = totalStock - totalDemand;
    const status: SkuMultiSourceStockDemand['status'] =
      netFree < 0 ? 'SHORTFALL' : netFree <= Math.max(5, Math.round(totalStock * 0.15)) ? 'TIGHT' : 'SUFFICIENT';
    out.set(code, {
      skuCode: code,
      totalWarehouseStockQty: totalStock,
      pendingSfaOrdersQty: sfaQty,
      pendingB2bOrdersQty: b2bQty,
      totalCommittedDemandQty: totalDemand,
      netFreeStockQty: netFree,
      status
    });
  }
  return out;
}

export type B2bCommercialLifecycleStage =
  | 'NEW_SUBMITTED'
  | 'AWAITING_RETAILER_APPROVAL'
  | 'ACCEPTED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_RECEIVED'
  | 'CANCELLED_OR_REJECTED';

export function classifyB2bOrderCommercialStage(
  order: B2bSharedOrder,
  linkedInvoice?: B2bLinkedInvoice | null
): B2bCommercialLifecycleStage {
  if (order.status === 'REJECTED' || order.status === 'CANCELLED') return 'CANCELLED_OR_REJECTED';
  if (linkedInvoice) {
    if (linkedInvoice.paymentStatus === 'PAID' || linkedInvoice.balanceDueINR <= 0.01) return 'PAYMENT_RECEIVED';
    return 'PAYMENT_PENDING';
  }
  if (order.status === 'PAID' || order.status === 'CLOSED') return 'PAYMENT_RECEIVED';
  if (order.status === 'INVOICED' || order.status === 'PARTIALLY_PAID') return 'PAYMENT_PENDING';
  if (order.status === 'DELIVERED') return 'DELIVERED';
  if (order.status === 'DISPATCHED') return 'DISPATCHED';
  if (order.status === 'ACCEPTED' || order.status === 'ALLOCATED') return 'ACCEPTED';
  if (order.modificationProposal?.status === 'PENDING_RETAILER') return 'AWAITING_RETAILER_APPROVAL';
  return 'NEW_SUBMITTED';
}

const BOOKS_QUEUE_PREFIX = 'distflow_b2b_books_approval_v88_';
const memBooks = new Map<string, B2bBooksApprovalEntry[]>();

function booksKey(mode: B2bDataMode, tenantId: string, role: B2bPartyRole): string {
  return `${BOOKS_QUEUE_PREFIX}${mode}_${role}_${tenantId}`;
}

export function loadLocalB2bBooksApprovals(
  mode: B2bDataMode,
  tenantId: string,
  role: B2bPartyRole
): B2bBooksApprovalEntry[] {
  const key = booksKey(mode, tenantId, role);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as B2bBooksApprovalEntry[];
        if (Array.isArray(parsed)) {
          memBooks.set(key, parsed);
          return parsed;
        }
      }
    }
  } catch {
    // fallback
  }
  return memBooks.get(key) ?? [];
}

export function saveLocalB2bBooksApprovals(
  mode: B2bDataMode,
  tenantId: string,
  role: B2bPartyRole,
  entries: readonly B2bBooksApprovalEntry[]
): void {
  const key = booksKey(mode, tenantId, role);
  const copy = [...entries];
  memBooks.set(key, copy);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(copy));
    }
  } catch {
    // ignore
  }
}

export function syncPendingBooksApprovalsFromB2bFinance(input: {
  tenantId: string;
  role: B2bPartyRole;
  dataMode: B2bDataMode;
  invoices: readonly B2bLinkedInvoice[];
  payments: readonly B2bPaymentSettlement[];
  existing: readonly B2bBooksApprovalEntry[];
}): B2bBooksApprovalEntry[] {
  const bySourceId = new Map(input.existing.map((e) => [`${e.sourceDocType}::${e.sourceDocId}`, e]));
  const result = [...input.existing];

  for (const inv of input.invoices) {
    const isMine =
      input.role === 'DISTRIBUTOR'
        ? inv.distributorTenantId === input.tenantId
        : inv.retailerTenantId === input.tenantId;
    if (!isMine) continue;
    const docType = input.role === 'DISTRIBUTOR' ? 'B2B_SALES_INVOICE' : 'B2B_PURCHASE_BILL';
    const key = `${docType}::${inv.id}`;
    if (!bySourceId.has(key)) {
      const entry: B2bBooksApprovalEntry = {
        id: generateDocumentId('b2bbk'),
        tenantId: input.tenantId,
        role: input.role,
        transactionRef: inv.transactionRef,
        sourceDocType: docType,
        sourceDocId: inv.id,
        sourceDocNumber: input.role === 'DISTRIBUTOR' ? inv.salesInvoiceNumber : inv.purchaseInvoiceNumber,
        counterpartyName:
          input.role === 'DISTRIBUTOR' ? inv.retailerBusinessName : inv.distributorBusinessName,
        amountINR: inv.grandTotalINR,
        taxAmountINR: inv.totalGstINR,
        debitAccountLabel:
          input.role === 'DISTRIBUTOR'
            ? `A/R — ${inv.retailerBusinessName}`
            : 'Purchases & Input GST',
        creditAccountLabel:
          input.role === 'DISTRIBUTOR'
            ? 'Sales Revenue & Output GST'
            : `A/P — ${inv.distributorBusinessName}`,
        status: 'PENDING_BOOKS_APPROVAL',
        createdAtIst: inv.createdAtIst || getIstDateTimeIso(),
        dataMode: input.dataMode
      };
      bySourceId.set(key, entry);
      result.unshift(entry);
    }
  }

  for (const pay of input.payments) {
    const isMine =
      input.role === 'DISTRIBUTOR'
        ? pay.distributorTenantId === input.tenantId
        : pay.retailerTenantId === input.tenantId;
    if (!isMine) continue;
    const docType = input.role === 'DISTRIBUTOR' ? 'B2B_PAYMENT_RECEIVED' : 'B2B_PAYMENT_PAID';
    const key = `${docType}::${pay.id}`;
    if (!bySourceId.has(key)) {
      const entry: B2bBooksApprovalEntry = {
        id: generateDocumentId('b2bbk'),
        tenantId: input.tenantId,
        role: input.role,
        transactionRef: pay.transactionRef,
        sourceDocType: docType,
        sourceDocId: pay.id,
        sourceDocNumber: pay.referenceNo || pay.id,
        counterpartyName: pay.recordedByName || pay.paymentMode,
        amountINR: pay.amountPaidINR,
        taxAmountINR: 0,
        debitAccountLabel:
          input.role === 'DISTRIBUTOR'
            ? `${pay.paymentMode} / Bank Account`
            : 'Supplier Payable (A/P)',
        creditAccountLabel:
          input.role === 'DISTRIBUTOR'
            ? 'Retailer Receivable (A/R)'
            : `${pay.paymentMode} / Bank Account`,
        status: 'PENDING_BOOKS_APPROVAL',
        createdAtIst: pay.createdAtIst || getIstDateTimeIso(),
        dataMode: input.dataMode
      };
      bySourceId.set(key, entry);
      result.unshift(entry);
    }
  }

  return result;
}

export function approveB2bBooksEntry(
  entries: readonly B2bBooksApprovalEntry[],
  entryId: string,
  approverName: string
): B2bBooksApprovalEntry[] {
  const nowIst = getIstDateTimeIso();
  return entries.map((e) =>
    e.id === entryId && e.status === 'PENDING_BOOKS_APPROVAL'
      ? { ...e, status: 'POSTED_TO_BOOKS', approvedAtIst: nowIst, approvedByName: approverName }
      : e
  );
}
