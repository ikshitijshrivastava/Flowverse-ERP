import type {
  B2bBusinessConnection,
  B2bCatalogItem,
  B2bClaimCategory,
  B2bClaimEvidenceAttachment,
  B2bClaimResolutionType,
  B2bConsolidatedDispatchBatch,
  B2bConsolidatedOrderSummary,
  B2bDataMode,
  B2bDigitalClaim,
  B2bIntelligenceRecommendation,
  B2bLinkedCreditNote,
  B2bLinkedInvoice,
  B2bPriceList,
  B2bSharedOrder,
  B2bSharedReconciliationRecord,
  B2bTradeScheme,
  JournalEntry,
  StockMovement
} from '../types/domain';
import type { B2bWarehouseStockPool } from './b2bOrdersFulfilmentEngine';
import { compareConnectedDistributorOffersForRetailer } from './b2bCatalogPricingEngine';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { addDaysIst, getIstDateIso, getIstDateTimeIso } from './istDate';

const LIVE_B2B_PHASE_F_KEY = 'distflow_b2b_claims_batches_live_v78';
const DEMO_B2B_PHASE_F_KEY = 'distflow_b2b_claims_batches_demo_v78';

export interface B2bLocalPhaseFStore {
  dispatchBatches: B2bConsolidatedDispatchBatch[];
  claims: B2bDigitalClaim[];
  creditNotes: B2bLinkedCreditNote[];
  journals: JournalEntry[];
  stockMovements: StockMovement[];
}

const memLiveF: B2bLocalPhaseFStore = { dispatchBatches: [], claims: [], creditNotes: [], journals: [], stockMovements: [] };
const memDemoF: B2bLocalPhaseFStore = { dispatchBatches: [], claims: [], creditNotes: [], journals: [], stockMovements: [] };

// =========================================================================
// 7C. SMART ORDER CONSOLIDATION (ROUTE / WAREHOUSE BATCHING, SPLIT & COMBINE)
// =========================================================================

function buildOrderSummary(ord: B2bSharedOrder): B2bConsolidatedOrderSummary {
  const totalUnits = ord.lines.reduce((s, l) => s + (l.allocatedQty || l.acceptedQty || l.orderedQty) + l.freeQty, 0);
  return {
    orderId: ord.id,
    transactionRef: ord.transactionRef,
    retailerTenantId: ord.retailerTenantId,
    retailerBusinessName: ord.retailerBusinessName,
    retailerPoNumber: ord.retailerPoNumber,
    distributorSoNumber: ord.distributorSoNumber,
    totalUnits,
    grandTotalINR: ord.grandTotalINR,
    individualInvoicePreserved: true
  };
}

function evaluateBatchWarehouseStock(
  orders: readonly B2bSharedOrder[],
  pool?: B2bWarehouseStockPool
): { sufficient: boolean; shortageSkus: string[] } {
  if (!pool) return { sufficient: true, shortageSkus: [] };
  const requiredBySku = new Map<string, number>();
  for (const ord of orders) {
    for (const ln of ord.lines) {
      const k = ln.skuCode.toUpperCase();
      requiredBySku.set(k, (requiredBySku.get(k) ?? 0) + (ln.allocatedQty || ln.acceptedQty || ln.orderedQty) + ln.freeQty);
    }
  }
  const shortageSkus: string[] = [];
  for (const [sku, need] of requiredBySku.entries()) {
    const avail = Number(pool.qtyBySkuCode[sku] ?? 0);
    if (avail < need) shortageSkus.push(`${sku} (need ${need}, avail ${avail})`);
  }
  return { sufficient: shortageSkus.length === 0, shortageSkus };
}

/**
 * Groups ACCEPTED/ALLOCATED distributor orders by delivery territory & primary warehouse into
 * optimized dispatch batches while strictly preserving each retailer's individual invoice & ledger!
 */
export function buildSmartOrderConsolidationSuggestions(input: {
  distributorTenantId: string;
  orders: readonly B2bSharedOrder[];
  warehousePools?: readonly B2bWarehouseStockPool[];
  actorName: string;
  scheduledDispatchIso?: string;
}): B2bConsolidatedDispatchBatch[] {
  const eligible = input.orders.filter(
    (o) =>
      o.distributorTenantId === input.distributorTenantId &&
      (o.status === 'ACCEPTED' || o.status === 'ALLOCATED')
  );
  if (eligible.length === 0) return [];

  const groups = new Map<string, { territory: string; whId: string; whName: string; orders: B2bSharedOrder[] }>();
  const defaultWh = input.warehousePools?.[0] ?? { warehouseId: 'wh-primary', warehouseName: 'Primary Warehouse', qtyBySkuCode: {} };

  for (const ord of eligible) {
    const firstAlloc = ord.lines.find((l) => l.allocations.length > 0)?.allocations[0];
    const whId = firstAlloc?.warehouseId || defaultWh.warehouseId;
    const whName = firstAlloc?.warehouseName || defaultWh.warehouseName;
    const territory = (ord.deliveryTerritory || 'Local Route').trim();
    const key = `${territory.toLowerCase()}__${whId}`;
    const existing = groups.get(key) ?? { territory, whId, whName, orders: [] };
    existing.orders.push(ord);
    groups.set(key, existing);
  }

  const nowIst = getIstDateTimeIso();
  const schedIso = input.scheduledDispatchIso || addDaysIst(getIstDateIso(), 1);
  const poolById = new Map((input.warehousePools ?? []).map((p) => [p.warehouseId, p]));

  let idx = 0;
  return Array.from(groups.values()).map((grp) => {
    idx += 1;
    const summaries = grp.orders.map(buildOrderSummary);
    const uniqueRetailers = new Set(summaries.map((s) => s.retailerTenantId)).size;
    const stockCheck = evaluateBatchWarehouseStock(grp.orders, poolById.get(grp.whId));
    return {
      id: generateDocumentId('b2bbat'),
      batchNumber: `B2B-DSP-B${String(idx).padStart(3, '0')}`,
      distributorTenantId: input.distributorTenantId,
      deliveryTerritory: grp.territory,
      warehouseId: grp.whId,
      warehouseName: grp.whName,
      scheduledDispatchIso: schedIso,
      status: 'SUGGESTED',
      orders: summaries,
      totalRetailers: uniqueRetailers,
      totalOrders: summaries.length,
      totalUnits: summaries.reduce((s, o) => s + o.totalUnits, 0),
      totalBatchValueINR: round2(summaries.reduce((s, o) => s + o.grandTotalINR, 0)),
      warehouseStockSufficient: stockCheck.sufficient,
      shortageSkus: stockCheck.shortageSkus,
      createdAtIst: nowIst,
      updatedAtIst: nowIst,
      createdBy: input.actorName || 'Distributor Owner',
      dataMode: grp.orders[0].dataMode
    };
  });
}

/** Authorized Split of one Consolidated Dispatch Batch into two batches (preserving every individual retailer order/invoice). */
export function splitConsolidatedDispatchBatch(input: {
  batch: B2bConsolidatedDispatchBatch;
  moveOrderIds: readonly string[];
  actorName: string;
}):
  | { ok: true; primaryBatch: B2bConsolidatedDispatchBatch; splitBatch: B2bConsolidatedDispatchBatch }
  | { ok: false; error: string } {
  const moveSet = new Set(input.moveOrderIds);
  const moved = input.batch.orders.filter((o) => moveSet.has(o.orderId));
  const kept = input.batch.orders.filter((o) => !moveSet.has(o.orderId));
  if (moved.length === 0 || kept.length === 0) {
    return { ok: false, error: 'Select at least one order to split off while leaving at least one order in the original batch.' };
  }
  const nowIst = getIstDateTimeIso();
  const rebuild = (base: B2bConsolidatedDispatchBatch, list: B2bConsolidatedOrderSummary[], id: string, num: string): B2bConsolidatedDispatchBatch => ({
    ...base,
    id,
    batchNumber: num,
    orders: list,
    totalRetailers: new Set(list.map((o) => o.retailerTenantId)).size,
    totalOrders: list.length,
    totalUnits: list.reduce((s, o) => s + o.totalUnits, 0),
    totalBatchValueINR: round2(list.reduce((s, o) => s + o.grandTotalINR, 0)),
    updatedAtIst: nowIst,
    createdBy: input.actorName
  });

  return {
    ok: true,
    primaryBatch: rebuild(input.batch, kept, input.batch.id, input.batch.batchNumber),
    splitBatch: rebuild(input.batch, moved, generateDocumentId('b2bbat'), `${input.batch.batchNumber}-S2`)
  };
}

/** Authorized Combine of two Consolidated Dispatch Batches of the same distributor into one route run. */
export function combineConsolidatedDispatchBatches(input: {
  batchA: B2bConsolidatedDispatchBatch;
  batchB: B2bConsolidatedDispatchBatch;
  vehicleNumber?: string;
  scheduledDispatchIso?: string;
  actorName: string;
}): { ok: true; combinedBatch: B2bConsolidatedDispatchBatch } | { ok: false; error: string } {
  if (input.batchA.distributorTenantId !== input.batchB.distributorTenantId) {
    return { ok: false, error: 'Cannot combine dispatch batches belonging to different distributors.' };
  }
  const map = new Map<string, B2bConsolidatedOrderSummary>();
  for (const o of [...input.batchA.orders, ...input.batchB.orders]) map.set(o.orderId, o);
  const merged = Array.from(map.values());
  const nowIst = getIstDateTimeIso();

  return {
    ok: true,
    combinedBatch: {
      ...input.batchA,
      id: generateDocumentId('b2bbat'),
      batchNumber: `${input.batchA.batchNumber}+`,
      deliveryTerritory:
        input.batchA.deliveryTerritory === input.batchB.deliveryTerritory
          ? input.batchA.deliveryTerritory
          : `${input.batchA.deliveryTerritory} + ${input.batchB.deliveryTerritory}`,
      scheduledDispatchIso: input.scheduledDispatchIso || input.batchA.scheduledDispatchIso,
      vehicleNumber: input.vehicleNumber?.trim() || input.batchA.vehicleNumber,
      status: 'SCHEDULED',
      orders: merged,
      totalRetailers: new Set(merged.map((o) => o.retailerTenantId)).size,
      totalOrders: merged.length,
      totalUnits: merged.reduce((s, o) => s + o.totalUnits, 0),
      totalBatchValueINR: round2(merged.reduce((s, o) => s + o.grandTotalINR, 0)),
      warehouseStockSufficient: input.batchA.warehouseStockSufficient && input.batchB.warehouseStockSufficient,
      shortageSkus: [...input.batchA.shortageSkus, ...input.batchB.shortageSkus],
      updatedAtIst: nowIst,
      createdBy: input.actorName
    }
  };
}

// =========================================================================
// 7D. DIGITAL CLAIMS & DISPUTE MANAGEMENT -> AUTO CREDIT NOTE / REPLACEMENT
// =========================================================================

/** Retailer raises a digital claim with category, affected qty, description & optional photo/document evidence. */
export function raiseB2bDigitalClaim(input: {
  order: B2bSharedOrder;
  invoice?: B2bLinkedInvoice | null;
  category: B2bClaimCategory;
  skuCode?: string;
  affectedQty: number;
  claimedAmountINR: number;
  description: string;
  attachments?: B2bClaimEvidenceAttachment[];
  actorTenantId: string;
  actorUid: string;
  actorName: string;
  idempotencyKey?: string;
  existingClaims?: readonly B2bDigitalClaim[];
}): { ok: true; claim: B2bDigitalClaim; duplicateSkipped: boolean } | { ok: false; error: string } {
  const { order } = input;
  if (input.actorTenantId !== order.retailerTenantId) {
    return { ok: false, error: 'Only the ordering Retailer can raise a B2B claim on this order.' };
  }
  const cleanDesc = (input.description || '').trim();
  if (cleanDesc.length < 5) {
    return { ok: false, error: 'Describe the issue clearly (at least 5 characters) before submitting a claim.' };
  }
  const amt = round2(Number(input.claimedAmountINR));
  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, error: 'Claimed amount must be greater than ₹0.' };
  }

  const claimId = (input.idempotencyKey || generateDocumentId('b2bclm')).trim();
  const existing = (input.existingClaims ?? []).find((c) => c.id === claimId || c.idempotencyKey === claimId);
  if (existing) {
    return { ok: true, claim: existing, duplicateSkipped: true };
  }

  const matchedLine = input.skuCode
    ? order.lines.find((l) => l.skuCode.toUpperCase() === input.skuCode!.trim().toUpperCase())
    : order.lines[0];

  const nowIst = getIstDateTimeIso();
  const seq = String((input.existingClaims?.length ?? 0) + 1).padStart(4, '0');
  const claim: B2bDigitalClaim = {
    id: claimId,
    idempotencyKey: claimId,
    claimNumber: `CLM-${order.orderDateIso.replace(/-/g, '').slice(2)}-${seq}`,
    orderId: order.id,
    invoiceId: input.invoice?.id || order.linkedSalesInvoiceId,
    transactionRef: order.transactionRef,
    distributorTenantId: order.distributorTenantId,
    distributorBusinessName: order.distributorBusinessName,
    retailerTenantId: order.retailerTenantId,
    retailerBusinessName: order.retailerBusinessName,
    category: input.category,
    skuCode: matchedLine?.skuCode || input.skuCode?.trim().toUpperCase(),
    skuName: matchedLine?.name,
    affectedQty: Math.max(0, Math.round(input.affectedQty)),
    claimedAmountINR: amt,
    gstRate: matchedLine?.priceLock.gstRate ?? 0,
    description: cleanDesc,
    attachments: input.attachments ?? [],
    status: 'SUBMITTED',
    timeline: [
      {
        id: generateDocumentId('b2bct'),
        timestampIst: nowIst,
        actorTenantId: input.actorTenantId,
        actorName: input.actorName,
        status: 'SUBMITTED',
        note: `Raised ${input.category} claim (${formatShortINR(amt)}): ${cleanDesc}`
      }
    ],
    createdAtIst: nowIst,
    updatedAtIst: nowIst,
    raisedByUid: input.actorUid,
    raisedByName: input.actorName,
    dataMode: order.dataMode
  };

  return { ok: true, claim, duplicateSkipped: false };
}

function formatShortINR(val: number): string {
  return `₹${round2(val).toFixed(2)}`;
}

/** Retailer replies to a Distributor's clarification request with extra notes/photos. */
export function retailerReplyToB2bClaimClarification(input: {
  claim: B2bDigitalClaim;
  actorTenantId: string;
  actorName: string;
  replyText: string;
  extraAttachments?: B2bClaimEvidenceAttachment[];
}): { ok: true; updatedClaim: B2bDigitalClaim } | { ok: false; error: string } {
  if (input.actorTenantId !== input.claim.retailerTenantId) {
    return { ok: false, error: 'Only the claiming Retailer can submit clarification details.' };
  }
  if (input.claim.status !== 'CLARIFICATION_REQUESTED') {
    return { ok: false, error: 'This claim is not awaiting clarification.' };
  }
  const cleanReply = (input.replyText || '').trim();
  if (cleanReply.length < 3) {
    return { ok: false, error: 'Enter clarification details before resubmitting.' };
  }
  const nowIst = getIstDateTimeIso();
  return {
    ok: true,
    updatedClaim: {
      ...input.claim,
      status: 'SUBMITTED',
      retailerClarificationReply: cleanReply,
      attachments: [...input.claim.attachments, ...(input.extraAttachments ?? [])],
      updatedAtIst: nowIst,
      timeline: [
        ...input.claim.timeline,
        {
          id: generateDocumentId('b2bct'),
          timestampIst: nowIst,
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          status: 'SUBMITTED',
          note: `Retailer clarification submitted: ${cleanReply}`
        }
      ]
    }
  };
}

/**
 * Distributor reviews a Digital Claim: APPROVE, REJECT, or REQUEST_CLARIFICATION.
 * On APPROVE:
 *  - CREDIT_NOTE / RETURN_AND_REFUND -> auto-generates B2bLinkedCreditNote, adjusts Invoice balanceDueINR,
 *    posts balanced reversing Distributor + Retailer journals, and posts Return stock movements when applicable!
 *  - REPLACEMENT_ORDER -> auto-generates a ₹0 linked Replacement Order (`parentOrderId`) for immediate dispatch!
 */
export function distributorReviewB2bClaim(input: {
  claim: B2bDigitalClaim;
  order: B2bSharedOrder;
  invoice?: B2bLinkedInvoice | null;
  decision: 'APPROVE' | 'REJECT' | 'REQUEST_CLARIFICATION';
  resolutionType?: B2bClaimResolutionType;
  approvedAmountINR?: number;
  note: string;
  actorTenantId: string;
  actorName: string;
}):
  | {
      ok: true;
      updatedClaim: B2bDigitalClaim;
      creditNote?: B2bLinkedCreditNote;
      updatedInvoice?: B2bLinkedInvoice;
      replacementOrder?: B2bSharedOrder;
      distributorJournal?: JournalEntry;
      retailerJournal?: JournalEntry;
      returnStockMovements: StockMovement[];
    }
  | { ok: false; error: string } {
  const { claim, order } = input;
  if (input.actorTenantId !== claim.distributorTenantId) {
    return { ok: false, error: 'Only the receiving Distributor can approve, reject, or query this claim.' };
  }
  if (claim.status === 'SETTLED' || claim.status === 'REJECTED') {
    return { ok: false, error: `Claim ${claim.claimNumber} is already finalized (${claim.status}).` };
  }
  const cleanNote = (input.note || '').trim();
  if (cleanNote.length < 4) {
    return { ok: false, error: 'Enter a clear review note (at least 4 characters).' };
  }

  const nowIst = getIstDateTimeIso();
  const todayIso = getIstDateIso();

  if (input.decision === 'REQUEST_CLARIFICATION') {
    return {
      ok: true,
      updatedClaim: {
        ...claim,
        status: 'CLARIFICATION_REQUESTED',
        clarificationPrompt: cleanNote,
        updatedAtIst: nowIst,
        timeline: [
          ...claim.timeline,
          {
            id: generateDocumentId('b2bct'),
            timestampIst: nowIst,
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            status: 'CLARIFICATION_REQUESTED',
            note: `Clarification requested: ${cleanNote}`
          }
        ]
      },
      returnStockMovements: []
    };
  }

  if (input.decision === 'REJECT') {
    return {
      ok: true,
      updatedClaim: {
        ...claim,
        status: 'REJECTED',
        decisionNote: cleanNote,
        updatedAtIst: nowIst,
        timeline: [
          ...claim.timeline,
          {
            id: generateDocumentId('b2bct'),
            timestampIst: nowIst,
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            status: 'REJECTED',
            note: `Claim rejected: ${cleanNote}`
          }
        ]
      },
      returnStockMovements: []
    };
  }

  // APPROVE -> Execute automatic Credit Note or Replacement workflow!
  const resType: B2bClaimResolutionType = input.resolutionType ?? 'CREDIT_NOTE';
  const approvedAmt = round2(Math.min(claim.claimedAmountINR, Math.max(0.01, Number(input.approvedAmountINR ?? claim.claimedAmountINR))));

  if (resType === 'REPLACEMENT_ORDER') {
    const repId = generateDocumentId('b2brep');
    const matchedLine = order.lines.find((l) => l.skuCode === claim.skuCode) ?? order.lines[0];
    const repQty = Math.max(1, claim.affectedQty || 1);
    const replacementOrder: B2bSharedOrder = {
      ...order,
      id: repId,
      idempotencyKey: repId,
      transactionRef: `${order.transactionRef}-REP`,
      retailerPoNumber: `${order.retailerPoNumber}-REP`,
      distributorSoNumber: `${order.distributorSoNumber}-REP`,
      status: 'ACCEPTED',
      priceLocked: true,
      parentOrderId: order.id,
      backorderIds: [],
      lines: [
        {
          ...matchedLine,
          orderedQty: repQty,
          acceptedQty: repQty,
          allocatedQty: 0,
          dispatchedQty: 0,
          deliveredQty: 0,
          shortQty: 0,
          damagedQty: 0,
          backorderQty: 0,
          freeQty: 0,
          allocations: [],
          taxableAmountINR: 0,
          gstAmountINR: 0,
          lineTotalINR: 0
        }
      ],
      subtotalTaxableINR: 0,
      totalSchemeDiscountINR: 0,
      totalGstINR: 0,
      freightChargesINR: 0,
      grandTotalINR: 0,
      notes: `Claim Replacement (${claim.claimNumber}): ${cleanNote}`,
      timeline: [
        {
          id: generateDocumentId('b2btl'),
          timestampIst: nowIst,
          state: 'ACCEPTED',
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          summary: `Auto-created ₹0 Replacement Order for approved claim ${claim.claimNumber}`
        }
      ],
      createdAtIst: nowIst,
      updatedAtIst: nowIst
    };

    return {
      ok: true,
      updatedClaim: {
        ...claim,
        status: 'SETTLED',
        resolutionType: resType,
        approvedAmountINR: approvedAmt,
        linkedReplacementOrderId: replacementOrder.id,
        decisionNote: cleanNote,
        updatedAtIst: nowIst,
        timeline: [
          ...claim.timeline,
          {
            id: generateDocumentId('b2bct'),
            timestampIst: nowIst,
            actorTenantId: input.actorTenantId,
            actorName: input.actorName,
            status: 'SETTLED',
            note: `Approved replacement order ${replacementOrder.distributorSoNumber} (${repQty} units): ${cleanNote}`
          }
        ]
      },
      replacementOrder,
      returnStockMovements: []
    };
  }

  // CREDIT_NOTE or RETURN_AND_REFUND -> Compute GST reversal, adjust invoice & post balanced reversing journals!
  const gstRate = Math.max(0, claim.gstRate || 0);
  const taxableAdj = gstRate > 0 ? round2((approvedAmt * 100) / (100 + gstRate)) : approvedAmt;
  const gstAdj = round2(approvedAmt - taxableAdj);
  const cnId = `b2bcn_${claim.id}`;
  const cnNum = `B2B-CN-${claim.claimNumber.replace(/^CLM-/, '')}`;

  const creditNote: B2bLinkedCreditNote = {
    id: cnId,
    creditNoteNumber: cnNum,
    claimId: claim.id,
    invoiceId: input.invoice?.id || claim.invoiceId || '',
    orderId: order.id,
    transactionRef: order.transactionRef,
    distributorTenantId: claim.distributorTenantId,
    retailerTenantId: claim.retailerTenantId,
    issueDateIso: todayIso,
    taxableAdjustmentINR: taxableAdj,
    gstAdjustmentINR: gstAdj,
    totalCreditINR: approvedAmt,
    reason: `${claim.category}: ${cleanNote}`,
    distributorJournalVoucher: `CNJV-DIST-${cnNum.slice(-6)}`,
    retailerJournalVoucher: `DNJV-RET-${cnNum.slice(-6)}`,
    createdAtIst: nowIst,
    createdBy: input.actorName,
    dataMode: claim.dataMode
  };

  // Distributor Credit Note Reversing Journal: Dr Sales Returns (4100) + Dr Output GST (2100) = Cr Accounts Receivable (1100)
  const distLines: JournalEntry['lines'] = [
    { accountCode: '4100', accountName: 'Sales Returns & Credit Notes (B2B Claim)', accountType: 'REVENUE', debit: taxableAdj, credit: 0 },
    { accountCode: '1100', accountName: `Accounts Receivable — ${claim.retailerBusinessName}`, accountType: 'ASSET', debit: 0, credit: approvedAmt }
  ];
  if (gstAdj > 0) {
    distLines.splice(1, 0, { accountCode: '2100', accountName: 'Output GST Payable (Claim Reversal)', accountType: 'LIABILITY', debit: gstAdj, credit: 0 });
  }
  const distributorJournal: JournalEntry = {
    id: `jrnl_dcn_${cnId}`,
    voucherNumber: creditNote.distributorJournalVoucher,
    date: todayIso,
    sourceType: 'CREDIT_NOTE',
    sourceId: cnId,
    narration: `B2B Credit Note ${cnNum} for Claim ${claim.claimNumber} (${claim.transactionRef})`,
    lines: distLines,
    totalDebit: approvedAmt,
    totalCredit: approvedAmt,
    createdBy: input.actorName
  };

  // Retailer Debit Note Reversing Journal: Dr Accounts Payable (2000) = Cr Merchandise Inventory (1200) + Cr Input GST ITC (1300)
  const retLines: JournalEntry['lines'] = [
    { accountCode: '2000', accountName: `Accounts Payable — ${claim.distributorBusinessName}`, accountType: 'LIABILITY', debit: approvedAmt, credit: 0 },
    { accountCode: '1200', accountName: 'Merchandise Inventory (Claim Return/Adjustment)', accountType: 'ASSET', debit: 0, credit: taxableAdj }
  ];
  if (gstAdj > 0) {
    retLines.push({ accountCode: '1300', accountName: 'Input GST Receivable (ITC Reversed)', accountType: 'ASSET', debit: 0, credit: gstAdj });
  }
  const retailerJournal: JournalEntry = {
    id: `jrnl_rcn_${cnId}`,
    voucherNumber: creditNote.retailerJournalVoucher,
    date: todayIso,
    sourceType: 'DEBIT_NOTE',
    sourceId: cnId,
    narration: `B2B Debit Note / Claim Settlement ${cnNum} (${claim.transactionRef})`,
    lines: retLines,
    totalDebit: approvedAmt,
    totalCredit: approvedAmt,
    createdBy: input.actorName
  };

  let updatedInvoice: B2bLinkedInvoice | undefined;
  if (input.invoice) {
    const nextCnAdj = round2(input.invoice.creditNotesAdjustedINR + approvedAmt);
    const nextBal = round2(Math.max(0, input.invoice.grandTotalINR - input.invoice.amountPaidINR - input.invoice.tdsDeductedINR - nextCnAdj));
    updatedInvoice = {
      ...input.invoice,
      creditNotesAdjustedINR: nextCnAdj,
      balanceDueINR: nextBal,
      paymentStatus: nextBal <= 0.01 ? (input.invoice.grnVerified ? 'CLOSED' : 'PAID') : input.invoice.paymentStatus,
      updatedAtIst: nowIst
    };
  }

  const returnStockMovements: StockMovement[] = [];
  if (resType === 'RETURN_AND_REFUND' && claim.affectedQty > 0 && claim.skuCode) {
    const skuId = order.lines.find((l) => l.skuCode === claim.skuCode)?.skuId || claim.skuCode.toLowerCase();
    returnStockMovements.push(
      {
        id: `${cnId}_ret_out`,
        skuId,
        batchId: `ret-claim-${claim.skuCode}`,
        warehouseId: 'shop-main-01',
        type: 'PURCHASE_RETURN_OUT',
        quantityDelta: -claim.affectedQty,
        reason: `B2B Claim Return ${cnNum} (${claim.category})`,
        createdBy: input.actorName,
        createdAt: nowIst
      },
      {
        id: `${cnId}_dist_in`,
        skuId,
        batchId: `dist-claim-${claim.skuCode}`,
        warehouseId: 'wh-primary',
        type: claim.category === 'EXPIRED' ? 'EXPIRY_WRITE_OFF' : 'SALES_RETURN_IN',
        quantityDelta: claim.category === 'EXPIRED' ? 0 : claim.affectedQty,
        reason: `B2B Claim Received ${cnNum} (${claim.category})`,
        createdBy: input.actorName,
        createdAt: nowIst
      }
    );
  }

  return {
    ok: true,
    updatedClaim: {
      ...claim,
      status: 'SETTLED',
      resolutionType: resType,
      approvedAmountINR: approvedAmt,
      linkedCreditNoteId: creditNote.id,
      decisionNote: cleanNote,
      updatedAtIst: nowIst,
      timeline: [
        ...claim.timeline,
        {
          id: generateDocumentId('b2bct'),
          timestampIst: nowIst,
          actorTenantId: input.actorTenantId,
          actorName: input.actorName,
          status: 'SETTLED',
          note: `Approved ${resType} — Issued ${cnNum} (${formatShortINR(approvedAmt)}): ${cleanNote}`
        }
      ]
    },
    creditNote,
    updatedInvoice,
    distributorJournal,
    retailerJournal,
    returnStockMovements
  };
}

// =========================================================================
// 9. EXPLAINABLE & OVERRIDABLE B2B BUSINESS INTELLIGENCE ENGINE
// =========================================================================

export function generateB2bIntelligenceRecommendations(input: {
  role: 'DISTRIBUTOR' | 'RETAILER';
  tenantId: string;
  connections: readonly B2bBusinessConnection[];
  catalogItems: readonly B2bCatalogItem[];
  priceLists: readonly B2bPriceList[];
  schemes: readonly B2bTradeScheme[];
  orders: readonly B2bSharedOrder[];
  invoices: readonly B2bLinkedInvoice[];
  reconciliations?: readonly B2bSharedReconciliationRecord[];
  retailerStockBySkuCode?: Record<string, { qty: number; reorderLevel: number }>;
  failedSyncCount?: number;
  todayIso?: string;
}): B2bIntelligenceRecommendation[] {
  const today = input.todayIso || getIstDateIso();
  const soonIso = addDaysIst(today, 5);
  const recs: B2bIntelligenceRecommendation[] = [];

  // 1. Failed Sync Alert
  if ((input.failedSyncCount ?? 0) > 0) {
    recs.push({
      id: 'bi-sync-fail',
      category: 'SYNC_FAILURE',
      severity: 'CRITICAL',
      audience: 'BOTH',
      titleEn: `${input.failedSyncCount} B2B sync record(s) pending retry`,
      titleHinglish: `${input.failedSyncCount} B2B रिकॉर्ड अभी सिंक होने बाकी हैं`,
      explanationEn: 'Keep working offline safely — tap Sync Now once internet is stable so both parties see identical status.',
      explanationHinglish: 'ऑफ़लाइन काम जारी रखें — इंटरनेट आते ही Sync दबाएँ ताकि दोनों पक्षों को एक जैसा स्टेटस दिखे।',
      overridable: true
    });
  }

  // 2. Overdue Payment & Credit Limit Alerts
  for (const inv of input.invoices) {
    const relevant =
      input.role === 'DISTRIBUTOR'
        ? inv.distributorTenantId === input.tenantId
        : inv.retailerTenantId === input.tenantId;
    if (!relevant || inv.balanceDueINR <= 0.01) continue;
    if (inv.dueDateIso < today) {
      recs.push({
        id: `bi-overdue-${inv.id}`,
        category: 'OVERDUE_OR_CREDIT',
        severity: 'CRITICAL',
        audience: 'BOTH',
        titleEn: `Overdue Payment: ${inv.transactionRef} (${formatShortINR(inv.balanceDueINR)})`,
        titleHinglish: `ओवरड्यू बकाया: ${inv.transactionRef} (${formatShortINR(inv.balanceDueINR)})`,
        explanationEn: `Invoice due date ${inv.dueDateIso} has passed. Settle or collect payment to keep credit limits open.`,
        explanationHinglish: `इनवॉइस की देय तिथि ${inv.dueDateIso} बीत चुकी है। क्रेडिट सीमा चालू रखने के लिए भुगतान निपटाएँ।`,
        relatedOrderId: inv.orderId,
        overridable: true
      });
    }
  }

  // 3. Reconciliation Mismatches
  for (const r of input.reconciliations ?? []) {
    if (!r.reconciled && r.mismatches.length > 0) {
      recs.push({
        id: `bi-recon-${r.transactionRef}`,
        category: 'RECON_MISMATCH',
        severity: 'CRITICAL',
        audience: 'BOTH',
        titleEn: `Reconciliation Attention Needed: ${r.transactionRef}`,
        titleHinglish: `मिलान जाँच ज़रूरी: ${r.transactionRef}`,
        explanationEn: r.mismatches[0].messageEn,
        explanationHinglish: r.mismatches[0].messageHinglish,
        relatedOrderId: r.orderId,
        overridable: true
      });
    }
  }

  // 4. Scheme Expiry Soon Alerts (within 5 days)
  for (const sch of input.schemes) {
    if (!sch.active) continue;
    if (sch.endDateIso >= today && sch.endDateIso <= soonIso) {
      recs.push({
        id: `bi-schexp-${sch.id}`,
        category: 'SCHEME_EXPIRY',
        severity: 'ACTION',
        audience: 'BOTH',
        titleEn: `Scheme Expiring Soon: ${sch.name}`,
        titleHinglish: `स्कीम जल्द समाप्त होगी: ${sch.name}`,
        explanationEn: `Valid only until ${sch.endDateIso}. Place or promote qualifying orders before expiry.`,
        explanationHinglish: `केवल ${sch.endDateIso} तक वैध। समाप्ति से पहले इसका लाभ उठाएँ।`,
        relatedSkuCode: sch.skuCodes[0],
        overridable: true
      });
    }
  }

  // 5. Price Change Alerts from recent versioned price lists (version >= 2)
  for (const pl of input.priceLists) {
    if (!pl.active || pl.version < 2) continue;
    const latest = pl.versionHistory[pl.versionHistory.length - 1];
    if (latest && latest.changes.length > 0) {
      const ch = latest.changes[0];
      recs.push({
        id: `bi-price-${pl.id}-v${pl.version}`,
        category: 'PRICE_CHANGE',
        severity: 'INFO',
        audience: 'BOTH',
        titleEn: `Price Updated: ${ch.skuCode} (${formatShortINR(ch.oldPriceINR)} → ${formatShortINR(ch.newPriceINR)})`,
        titleHinglish: `दाम बदला: ${ch.skuCode} (${formatShortINR(ch.oldPriceINR)} → ${formatShortINR(ch.newPriceINR)})`,
        explanationEn: `${pl.name} v${pl.version}: "${latest.reason}". Existing accepted orders remain price-protected.`,
        explanationHinglish: `${pl.name} v${pl.version}: "${latest.reason}"। पहले से मंज़ूर ऑर्डर के दाम सुरक्षित हैं।`,
        relatedSkuCode: ch.skuCode,
        overridable: true
      });
    }
  }

  if (input.role === 'RETAILER') {
    // 6. Low-Stock & Suggested Reorder + Best Distributor Selection
    const allOffers = compareConnectedDistributorOffersForRetailer({
      retailerTenantId: input.tenantId,
      connections: input.connections,
      catalogItems: input.catalogItems,
      priceLists: input.priceLists,
      schemes: input.schemes,
      asOfDateIso: today
    });

    for (const [skuCode, stock] of Object.entries(input.retailerStockBySkuCode ?? {})) {
      if (stock.qty <= stock.reorderLevel) {
        const bestOffer = allOffers.find((o) => o.catalogItem.skuCode.toUpperCase() === skuCode.toUpperCase() && o.isBestPrice);
        const rawNeed = Math.max(1, stock.reorderLevel * 2 - stock.qty);
        const mult = bestOffer?.catalogItem.orderMultiple || 1;
        const moq = bestOffer?.catalogItem.moq || 1;
        const suggestedQty = Math.max(moq, Math.ceil(rawNeed / mult) * mult);
        recs.push({
          id: `bi-reorder-${skuCode}`,
          category: 'REORDER_SUGGESTION',
          severity: stock.qty === 0 ? 'CRITICAL' : 'ACTION',
          audience: 'RETAILER',
          titleEn: `Low Stock Reorder: ${skuCode} (${stock.qty} left — Suggest ${suggestedQty})`,
          titleHinglish: `कम स्टॉक रिऑर्डर: ${skuCode} (${stock.qty} बचे — सुझाव ${suggestedQty})`,
          explanationEn: bestOffer
            ? `Best connected distributor is ${bestOffer.distributorBusinessName} at ${formatShortINR(bestOffer.profitability.effectiveUnitCostInclGstINR)}/unit (${bestOffer.paymentTermsDays}d terms, ${bestOffer.catalogItem.stockStatus}). You can edit quantity anytime.`
            : `Stock (${stock.qty}) is at/below reorder level (${stock.reorderLevel}). Suggested qty covers 2× reorder buffer.`,
          explanationHinglish: bestOffer
            ? `सबसे बेहतर डिस्ट्रीब्यूटर ${bestOffer.distributorBusinessName} है (${formatShortINR(bestOffer.profitability.effectiveUnitCostInclGstINR)}/यूनिट, ${bestOffer.paymentTermsDays} दिन अवधि)। आप मात्रा बदल सकते हैं।`
            : `स्टॉक (${stock.qty}) रिऑर्डर स्तर (${stock.reorderLevel}) से कम है।`,
          suggestedQty,
          recommendedDistributorName: bestOffer?.distributorBusinessName,
          relatedSkuCode: skuCode,
          overridable: true
        });
      }
    }

    // 7. New Product Launch Notifications
    for (const offer of allOffers.filter((o) => o.catalogItem.isNewLaunch).slice(0, 3)) {
      recs.push({
        id: `bi-new-${offer.catalogItem.id}`,
        category: 'NEW_LAUNCH',
        severity: 'INFO',
        audience: 'RETAILER',
        titleEn: `New Launch: ${offer.catalogItem.name}`,
        titleHinglish: `नया लॉन्च: ${offer.catalogItem.name}`,
        explanationEn: `Published by ${offer.distributorBusinessName} at ${formatShortINR(offer.profitability.effectiveUnitCostInclGstINR)}/unit (${offer.profitability.retailerMarginAtMrpPercent}% margin at MRP).`,
        explanationHinglish: `${offer.distributorBusinessName} का नया प्रोडक्ट — ${formatShortINR(offer.profitability.effectiveUnitCostInclGstINR)}/यूनिट (MRP पर ${offer.profitability.retailerMarginAtMrpPercent}% मार्जिन)।`,
        relatedSkuCode: offer.catalogItem.skuCode,
        recommendedDistributorName: offer.distributorBusinessName,
        overridable: true
      });
    }
  } else {
    // 8. Distributor Smart Order Consolidation Opportunity
    const batches = buildSmartOrderConsolidationSuggestions({
      distributorTenantId: input.tenantId,
      orders: input.orders,
      actorName: 'System'
    });
    for (const b of batches.filter((x) => x.totalOrders >= 2)) {
      recs.push({
        id: `bi-consol-${b.deliveryTerritory}`,
        category: 'CONSOLIDATION_OPPORTUNITY',
        severity: 'ACTION',
        audience: 'DISTRIBUTOR',
        titleEn: `Consolidate ${b.totalOrders} Orders on "${b.deliveryTerritory}" (${formatShortINR(b.totalBatchValueINR)})`,
        titleHinglish: `"${b.deliveryTerritory}" रूट के ${b.totalOrders} ऑर्डर एक साथ भेजें (${formatShortINR(b.totalBatchValueINR)})`,
        explanationEn: `${b.totalRetailers} retailer(s) on ${b.deliveryTerritory} can share one dispatch run from ${b.warehouseName} while keeping separate invoices & ledgers.`,
        explanationHinglish: `${b.warehouseName} से एक ही गाड़ी में ${b.totalRetailers} रिटेलर के ऑर्डर भेजे जा सकते हैं — हर दुकान का इनवॉइस अलग रहेगा।`,
        overridable: true
      });
    }
  }

  return recs;
}

// ===== ISOLATED LOCAL STORAGE (LIVE VS DEMO_SANDBOX!) =====

function fKey(mode: B2bDataMode): string {
  return mode === 'DEMO_SANDBOX' ? DEMO_B2B_PHASE_F_KEY : LIVE_B2B_PHASE_F_KEY;
}

function fMem(mode: B2bDataMode): B2bLocalPhaseFStore {
  return mode === 'DEMO_SANDBOX' ? memDemoF : memLiveF;
}

export function loadLocalB2bPhaseFStore(mode: B2bDataMode = 'LIVE'): B2bLocalPhaseFStore {
  const mem = fMem(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(fKey(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<B2bLocalPhaseFStore>;
        return {
          dispatchBatches: Array.isArray(parsed.dispatchBatches) ? parsed.dispatchBatches : [],
          claims: Array.isArray(parsed.claims) ? parsed.claims : [],
          creditNotes: Array.isArray(parsed.creditNotes) ? parsed.creditNotes : [],
          journals: Array.isArray(parsed.journals) ? parsed.journals : [],
          stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : []
        };
      }
    }
  } catch { /* fallback */ }
  return {
    dispatchBatches: [...mem.dispatchBatches],
    claims: [...mem.claims],
    creditNotes: [...mem.creditNotes],
    journals: [...mem.journals],
    stockMovements: [...mem.stockMovements]
  };
}

export function saveLocalB2bPhaseFStore(mode: B2bDataMode, store: B2bLocalPhaseFStore): void {
  const mem = fMem(mode);
  mem.dispatchBatches = [...store.dispatchBatches];
  mem.claims = [...store.claims];
  mem.creditNotes = [...store.creditNotes];
  mem.journals = [...store.journals];
  mem.stockMovements = [...store.stockMovements];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(fKey(mode), JSON.stringify(store));
    }
  } catch { /* ignore */ }
}

export function clearLocalB2bPhaseFStore(mode: 'ALL' | B2bDataMode = 'ALL'): void {
  const modes: B2bDataMode[] = mode === 'ALL' ? ['LIVE', 'DEMO_SANDBOX'] : [mode];
  for (const m of modes) {
    const mem = fMem(m);
    mem.dispatchBatches = [];
    mem.claims = [];
    mem.creditNotes = [];
    mem.journals = [];
    mem.stockMovements = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(fKey(m));
      }
    } catch { /* ignore */ }
  }
}
