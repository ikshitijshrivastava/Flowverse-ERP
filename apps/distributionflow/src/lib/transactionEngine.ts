import {
  CreditNote,
  GSTInvoice,
  GrnLineInput,
  InventoryBatch,
  PaymentMode,
  PaymentReceipt,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  PurchaseOrder,
  RecordExceptionFlag,
  Retailer,
  SalesOrder,
  StockAvailabilityItem,
  StockMovement
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { allocateStockFEFO } from './fefoEngine';
import { addMoney, reconcileBalanceDue, roundMoney, subMoney, toPaise } from './moneyMath';
import { applyPaymentToInvoices, buildPaymentIdempotencyKey } from './orderToCashEngine';
import { buildBatchesFromGrn } from './grnAndFieldReconciliationEngine';
import { toStockAvailabilityItem } from './stakeholderIsolationEngine';
import { createPurchaseInvoiceFromPO } from './payablesAndGstr3bEngine';

/**
 * Abstract transactional store adapter implemented by both:
 * 1) Live Cloud Firestore `runTransaction(db, ...)`
 * 2) In-memory optimistic-concurrency store (for Demo Mode & deterministic multi-user race tests)
 */
export interface ErpTransactionContext {
  getCounterSeq: () => Promise<{ seq: number }>;
  setCounterSeq: (nextSeq: number, updatedAt: string) => void;

  getRetailer: (retailerId: string) => Promise<Retailer | null>;
  updateRetailerBalance: (retailerId: string, nextOutstandingBalance: number) => void;

  getBatch: (batchId: string) => Promise<InventoryBatch | null>;
  updateBatchQty: (batch: InventoryBatch, nextQtyAvailable: number, availabilityProjection: StockAvailabilityItem, exceptionOverride?: RecordExceptionFlag) => void;
  createBatch: (batch: InventoryBatch, availabilityProjection: StockAvailabilityItem) => void;

  getInvoice: (invoiceId: string) => Promise<GSTInvoice | null>;
  createInvoice: (invoice: GSTInvoice) => void;
  updateInvoiceSettlement: (invoiceId: string, amountPaid: number, balanceDue: number, status: GSTInvoice['status']) => void;

  getSalesOrder: (orderId: string) => Promise<SalesOrder | null>;
  updateSalesOrderInvoiced: (orderId: string, approvedBy: string, approvedAt: string, convertedInvoiceNumber: string) => void;

  getPurchaseOrder: (poId: string) => Promise<PurchaseOrder | null>;
  getPrincipal: (principalId: string) => Promise<PrincipalCompany | null>;
  updatePurchaseOrderReceived: (poId: string) => void;
  createPurchaseInvoice: (bill: PurchaseInvoice) => void;

  createCreditNote: (note: CreditNote) => void;

  hasPaymentIdempotencyKey: (idemKey: string) => Promise<boolean>;
  setPaymentIdempotencyKey: (idemKey: string, receiptId: string, receiptNumber: string, createdAt: string) => void;
  getPayment: (paymentId: string) => Promise<PaymentReceipt | null>;
  createPayment: (receipt: PaymentReceipt) => void;
  updatePaymentReconciled: (
    paymentId: string,
    allocatedInvoiceIds: string[],
    reconciledBy: string,
    reconciledAt: string
  ) => void;

  createStockMovement: (movement: StockMovement) => void;
}

// ===== 1. ATOMIC INVOICE CREATION TRANSACTION CORE =====

export interface CreateInvoiceTxParams {
  invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
  invoicePrefix: string;
  warehouseId: string;
  candidateBatchIds: string[];
  actorName: string;
  linkedSalesOrder?: SalesOrder;
  exceptionOverride?: RecordExceptionFlag;
}

export interface CreateInvoiceTxOutput {
  invoice: GSTInvoice;
  allocatedInvoiceNumber: string;
  nextSeq: number;
  changedBatches: InventoryBatch[];
  updatedRetailer: Retailer;
  movements: StockMovement[];
  updatedSalesOrder?: SalesOrder;
}

export async function executeInvoiceTransactionCore(
  tx: ErpTransactionContext,
  params: CreateInvoiceTxParams
): Promise<CreateInvoiceTxOutput> {
  const { invoiceDraft, invoicePrefix, warehouseId, candidateBatchIds, actorName, linkedSalesOrder, exceptionOverride } = params;
  const cleanPrefix = invoicePrefix.trim() || 'INV/26-27/';

  // 1. READ PHASE — All reads execute BEFORE any writes (strict Firestore runTransaction requirement)
  let counterState: { seq: number };
  try {
    counterState = await tx.getCounterSeq();
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Counter unavailable';
    throw new Error(`Invoice number allocation failed (${detail}). Invoice was NOT created.`);
  }

  if (!Number.isFinite(counterState.seq) || counterState.seq < 0) {
    throw new Error('Invoice number counter is invalid or locked. Invoice was NOT created.');
  }

  const liveRetailer = await tx.getRetailer(invoiceDraft.retailerId);
  if (!liveRetailer) {
    throw new Error(`Retailer "${invoiceDraft.retailerName}" was not found in the database. Invoice was NOT created.`);
  }

  let liveSalesOrder: SalesOrder | null = null;
  if (linkedSalesOrder) {
    liveSalesOrder = await tx.getSalesOrder(linkedSalesOrder.id);
    if (!liveSalesOrder) {
      throw new Error(`Sales Order ${linkedSalesOrder.orderNumber} no longer exists.`);
    }
    if (liveSalesOrder.status === 'INVOICED' || liveSalesOrder.status === 'CANCELLED') {
      throw new Error(`Sales Order ${linkedSalesOrder.orderNumber} is already ${liveSalesOrder.status}.`);
    }
  }

  const uniqueBatchIds = Array.from(new Set(candidateBatchIds));
  const batchSnapshots = await Promise.all(uniqueBatchIds.map((id) => tx.getBatch(id)));
  const liveBatches: InventoryBatch[] = batchSnapshots.filter(
    (b): b is InventoryBatch => b !== null
  );

  // 2. LIVE VALIDATION & FEFO DEDUCTION PHASE (uses live DB batch quantities, NOT stale local state)
  let workingBatches = liveBatches.map((b) => ({ ...b }));
  const liveQtyBefore = new Map(liveBatches.map((b) => [b.id, b.qtyAvailable]));

  const validExcReason = Boolean(exceptionOverride && exceptionOverride.reason.trim().length >= 5);
  const allowNegativeStock = validExcReason && exceptionOverride?.type === 'NEGATIVE_STOCK';
  const allowExpiredBatch = validExcReason && (exceptionOverride?.type === 'EXPIRED_BATCH' || exceptionOverride?.type === 'NEGATIVE_STOCK');

  for (const line of invoiceDraft.lines) {
    const totalNeeded = line.qty + line.freeQty;
    const effectiveRefDate = allowExpiredBatch ? '1900-01-01' : invoiceDraft.invoiceDate;
    const fefo = allocateStockFEFO(
      workingBatches,
      line.skuId,
      warehouseId,
      totalNeeded,
      effectiveRefDate
    );
    if (!fefo.fulfilled && !allowNegativeStock) {
      throw new Error(
        `Insufficient live stock for ${line.skuName}: needed ${totalNeeded}, available ${fefo.allocatedQty} (shortfall: ${fefo.shortfallQty}). Another user may have just billed this batch.`
      );
    }
    const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
    workingBatches = workingBatches.map((b) =>
      deductMap.has(b.id)
        ? { ...b, qtyAvailable: b.qtyAvailable - (deductMap.get(b.id) ?? 0) }
        : b
    );
    if (!fefo.fulfilled && allowNegativeStock) {
      const targetBatch =
        workingBatches.find((b) => b.skuId === line.skuId && b.warehouseId === warehouseId) ??
        workingBatches.find((b) => b.skuId === line.skuId);
      if (targetBatch) {
        workingBatches = workingBatches.map((b) =>
          b.id === targetBatch.id
            ? { ...b, qtyAvailable: b.qtyAvailable - fefo.shortfallQty, exceptionOverride }
            : b
        );
      }
    }
  }

  const changedBatches = workingBatches.filter(
    (b) => (liveQtyBefore.get(b.id) ?? b.qtyAvailable) !== b.qtyAvailable
  );

  const nextSeq = Math.floor(counterState.seq) + 1;
  const allocatedInvoiceNumber = `${cleanPrefix}${String(nextSeq).padStart(3, '0')}`;
  const nowIso = new Date().toISOString();
  const stamp = Date.now();

  const effectiveFlag = exceptionOverride ?? invoiceDraft.exceptionOverride;
  const finalInvoice: GSTInvoice = {
    ...invoiceDraft,
    invoiceNumber: allocatedInvoiceNumber,
    amountPaid: 0,
    balanceDue: invoiceDraft.grandTotal,
    status: 'UNPAID',
    ...(effectiveFlag ? { exceptionOverride: effectiveFlag } : {})
  };

  const nextOutstanding = addMoney(liveRetailer.outstandingBalance, finalInvoice.grandTotal);
  const updatedRetailer: Retailer = {
    ...liveRetailer,
    outstandingBalance: nextOutstanding
  };

  const movements: StockMovement[] = changedBatches.map((b, idx) => ({
    id: generateDocumentId('mov-sale'),
    skuId: b.skuId,
    batchId: b.id,
    warehouseId: b.warehouseId,
    type: 'SALES_OUT',
    quantityDelta: b.qtyAvailable - (liveQtyBefore.get(b.id) ?? b.qtyAvailable),
    reason: `Billed via ${allocatedInvoiceNumber} (${finalInvoice.retailerName})`,
    createdBy: actorName,
    createdAt: nowIso
  }));

  const updatedSalesOrder: SalesOrder | undefined = liveSalesOrder
    ? {
        ...liveSalesOrder,
        status: 'INVOICED',
        approvedBy: liveSalesOrder.approvedBy ?? actorName,
        approvedAt: liveSalesOrder.approvedAt ?? nowIso,
        convertedInvoiceNumber: allocatedInvoiceNumber
      }
    : undefined;

  // 3. ATOMIC WRITE PHASE
  tx.setCounterSeq(nextSeq, nowIso);
  tx.createInvoice(finalInvoice);
  tx.updateRetailerBalance(liveRetailer.id, nextOutstanding);

  for (const b of changedBatches) {
    const proj = {
      ...toStockAvailabilityItem(b),
      ...(b.qtyAvailable < 0 && effectiveFlag ? { exceptionOverride: effectiveFlag } : {})
    };
    tx.updateBatchQty(b, b.qtyAvailable, proj, b.qtyAvailable < 0 ? effectiveFlag : undefined);
  }
  for (const m of movements) {
    tx.createStockMovement(m);
  }
  if (updatedSalesOrder) {
    tx.updateSalesOrderInvoiced(
      updatedSalesOrder.id,
      updatedSalesOrder.approvedBy ?? actorName,
      updatedSalesOrder.approvedAt ?? nowIso,
      allocatedInvoiceNumber
    );
  }

  return {
    invoice: finalInvoice,
    allocatedInvoiceNumber,
    nextSeq,
    changedBatches,
    updatedRetailer,
    movements,
    updatedSalesOrder
  };
}

// ===== 2. ATOMIC GRN RECEIVING TRANSACTION CORE =====

export interface ReceiveGrnTxParams {
  po: PurchaseOrder;
  supplierInvoiceNo: string;
  grnLines: GrnLineInput[];
  products: ProductSKU[];
  fallbackPrincipal?: PrincipalCompany;
  buyerStateCode: string;
  actorName: string;
}

export interface ReceiveGrnTxOutput {
  updatedPo: PurchaseOrder;
  newBill: PurchaseInvoice;
  newBatches: InventoryBatch[];
  movements: StockMovement[];
}

export async function executeGrnTransactionCore(
  tx: ErpTransactionContext,
  params: ReceiveGrnTxParams
): Promise<ReceiveGrnTxOutput> {
  const { po, supplierInvoiceNo, grnLines, products, fallbackPrincipal, buyerStateCode, actorName } = params;

  // 1. READ PHASE
  const livePo = await tx.getPurchaseOrder(po.id);
  if (!livePo) {
    throw new Error(`Purchase Order ${po.poNumber} was not found.`);
  }
  if (livePo.status === 'RECEIVED') {
    throw new Error(`Purchase Order ${livePo.poNumber} has already been received.`);
  }
  const livePrincipal = (await tx.getPrincipal(livePo.principalId)) ?? fallbackPrincipal;

  // 2. COMPUTE PHASE
  const newBatches = buildBatchesFromGrn(livePo, grnLines, products);
  const receivedPo: PurchaseOrder = {
    ...livePo,
    lines: livePo.lines.map((l, idx) => ({
      ...l,
      qtyOrdered: grnLines[idx]?.qtyReceived ?? l.qtyOrdered
    }))
  };
  const newBill = createPurchaseInvoiceFromPO(
    receivedPo,
    livePrincipal,
    buyerStateCode,
    supplierInvoiceNo
  );

  const grnIso = new Date().toISOString();
  const grnTs = Date.now();
  const movements: StockMovement[] = newBatches.map((b, idx) => ({
    id: generateDocumentId('mov-grn'),
    skuId: b.skuId,
    batchId: b.id,
    warehouseId: b.warehouseId,
    type: 'PURCHASE_IN',
    quantityDelta: b.qtyAvailable,
    reason: `GRN received for ${livePo.poNumber} (Bill ${newBill.supplierInvoiceNo})`,
    createdBy: actorName,
    createdAt: grnIso
  }));

  const updatedPo: PurchaseOrder = { ...livePo, status: 'RECEIVED' };

  // 3. ATOMIC WRITE PHASE
  tx.updatePurchaseOrderReceived(livePo.id);
  tx.createPurchaseInvoice(newBill);
  for (const b of newBatches) {
    tx.createBatch(b, toStockAvailabilityItem(b));
  }
  for (const m of movements) {
    tx.createStockMovement(m);
  }

  return { updatedPo, newBill, newBatches, movements };
}

// ===== 3. ATOMIC CREDIT NOTE TRANSACTION CORE =====

export interface CreateCreditNoteTxParams {
  note: CreditNote;
  originalInvoiceId: string;
}

export interface CreateCreditNoteTxOutput {
  note: CreditNote;
  updatedInvoice: GSTInvoice;
  updatedRetailer: Retailer;
}

export async function executeCreditNoteTransactionCore(
  tx: ErpTransactionContext,
  params: CreateCreditNoteTxParams
): Promise<CreateCreditNoteTxOutput> {
  const { note, originalInvoiceId } = params;

  // 1. READ PHASE
  const liveInv = await tx.getInvoice(originalInvoiceId);
  if (!liveInv) {
    throw new Error(`Original invoice ${originalInvoiceId} was not found.`);
  }
  const liveRetailer = await tx.getRetailer(liveInv.retailerId);
  if (!liveRetailer) {
    throw new Error(`Retailer ${liveInv.retailerName} was not found.`);
  }

  // 2. LIVE VALIDATION PHASE
  if (liveInv.status === 'CANCELLED') {
    throw new Error(`Cannot issue a Credit Note against cancelled invoice ${liveInv.invoiceNumber}.`);
  }
  if (toPaise(note.totalCredit) <= 0) {
    throw new Error('Credit Note amount must be greater than ₹0.');
  }
  if (toPaise(note.totalCredit) > toPaise(liveInv.balanceDue)) {
    throw new Error(
      `Credit Note amount (₹${note.totalCredit.toFixed(2)}) exceeds current live invoice balance due (₹${liveInv.balanceDue.toFixed(2)}).`
    );
  }

  const nextBalance = Math.max(0, subMoney(liveInv.balanceDue, note.totalCredit));
  const nextPaid = reconcileBalanceDue(liveInv.grandTotal, nextBalance);
  const nextStatus: GSTInvoice['status'] = toPaise(nextBalance) <= 0 ? 'PAID' : 'PARTIAL';

  const updatedInvoice: GSTInvoice = {
    ...liveInv,
    amountPaid: nextPaid,
    balanceDue: nextBalance,
    status: nextStatus
  };

  const nextRetailerBalance = Math.max(0, subMoney(liveRetailer.outstandingBalance, note.totalCredit));
  const updatedRetailer: Retailer = {
    ...liveRetailer,
    outstandingBalance: nextRetailerBalance
  };

  // 3. ATOMIC WRITE PHASE
  tx.createCreditNote(note);
  tx.updateInvoiceSettlement(liveInv.id, nextPaid, nextBalance, nextStatus);
  tx.updateRetailerBalance(liveRetailer.id, nextRetailerBalance);

  return { note, updatedInvoice, updatedRetailer };
}

// ===== 4. ATOMIC PAYMENT RECORDING & RECONCILIATION TRANSACTION CORE =====

export interface RecordPaymentTxParams {
  receiptNumber: string;
  retailerId: string;
  preferredInvoiceId?: string;
  candidateOpenInvoiceIds: string[];
  amount: number;
  mode: PaymentMode;
  referenceNo: string;
  date: string;
  collectedBy: string;
  collectedByUid: string;
  directReconcile: boolean;
}

export interface RecordPaymentTxOutput {
  receipt: PaymentReceipt;
  allocatedInvoices: GSTInvoice[];
  updatedRetailer: Retailer | null;
}

export async function executePaymentTransactionCore(
  tx: ErpTransactionContext,
  params: RecordPaymentTxParams
): Promise<RecordPaymentTxOutput> {
  const cleanAmt = roundMoney(Math.max(0, params.amount));
  if (cleanAmt <= 0) {
    throw new Error('Payment amount must be greater than ₹0.');
  }

  const idemKey = buildPaymentIdempotencyKey(params.retailerId, cleanAmt, params.referenceNo, params.date);
  const nowIso = new Date().toISOString();

  // 1. READ PHASE
  const alreadyExists = await tx.hasPaymentIdempotencyKey(idemKey);
  if (alreadyExists) {
    throw new Error(
      `Duplicate payment blocked: a receipt for this retailer, amount (₹${cleanAmt.toFixed(2)}), reference (${params.referenceNo}), and date was already recorded.`
    );
  }

  if (!params.directReconcile) {
    const receipt: PaymentReceipt = {
      id: generateDocumentId('rcpt'),
      receiptNumber: params.receiptNumber,
      retailerId: params.retailerId,
      invoiceId: params.preferredInvoiceId,
      amount: cleanAmt,
      mode: params.mode,
      referenceNo: params.referenceNo.trim(),
      date: params.date,
      collectedBy: params.collectedBy,
      collectedByUid: params.collectedByUid,
      idempotencyKey: idemKey,
      reconciliationStatus: 'PENDING_RECONCILIATION'
    };

    tx.setPaymentIdempotencyKey(idemKey, receipt.id, receipt.receiptNumber, nowIso);
    tx.createPayment(receipt);
    return { receipt, allocatedInvoices: [], updatedRetailer: null };
  }

  const liveRetailer = await tx.getRetailer(params.retailerId);
  if (!liveRetailer) {
    throw new Error('Retailer record not found in the database.');
  }

  const uniqueInvIds = Array.from(new Set(params.candidateOpenInvoiceIds));
  const invSnapshots = await Promise.all(uniqueInvIds.map((id) => tx.getInvoice(id)));
  const liveOpenInvoices = invSnapshots.filter(
    (inv): inv is GSTInvoice => inv !== null && inv.status !== 'CANCELLED' && toPaise(inv.balanceDue) > 0
  );

  // 2. LIVE FIFO ALLOCATION PHASE
  const { updatedInvoices, allocatedInvoiceIds } = applyPaymentToInvoices(
    liveOpenInvoices,
    params.retailerId,
    cleanAmt,
    params.preferredInvoiceId
  );

  const allocatedInvoices = updatedInvoices.filter((i) => allocatedInvoiceIds.includes(i.id));
  const nextRetailerBalance = Math.max(0, subMoney(liveRetailer.outstandingBalance, cleanAmt));
  const updatedRetailer: Retailer = {
    ...liveRetailer,
    outstandingBalance: nextRetailerBalance
  };

  const receipt: PaymentReceipt = {
    id: generateDocumentId('rcpt'),
    receiptNumber: params.receiptNumber,
    retailerId: params.retailerId,
    invoiceId: allocatedInvoiceIds[0] ?? params.preferredInvoiceId,
    allocatedInvoiceIds,
    amount: cleanAmt,
    mode: params.mode,
    referenceNo: params.referenceNo.trim(),
    date: params.date,
    collectedBy: params.collectedBy,
    collectedByUid: params.collectedByUid,
    idempotencyKey: idemKey,
    reconciliationStatus: 'RECONCILED',
    reconciledBy: params.collectedBy,
    reconciledAt: nowIso
  };

  // 3. ATOMIC WRITE PHASE
  tx.setPaymentIdempotencyKey(idemKey, receipt.id, receipt.receiptNumber, nowIso);
  tx.createPayment(receipt);
  for (const inv of allocatedInvoices) {
    tx.updateInvoiceSettlement(inv.id, inv.amountPaid, inv.balanceDue, inv.status);
  }
  tx.updateRetailerBalance(liveRetailer.id, nextRetailerBalance);

  return { receipt, allocatedInvoices, updatedRetailer };
}

export interface ReconcilePendingTxParams {
  pendingReceiptId: string;
  candidateOpenInvoiceIds: string[];
  reconciledBy: string;
}

export async function executeReconcilePendingReceiptCore(
  tx: ErpTransactionContext,
  params: ReconcilePendingTxParams
): Promise<RecordPaymentTxOutput> {
  // 1. READ PHASE
  const liveReceipt = await tx.getPayment(params.pendingReceiptId);
  if (!liveReceipt) {
    throw new Error('Field collection receipt not found.');
  }
  if (liveReceipt.reconciliationStatus !== 'PENDING_RECONCILIATION') {
    throw new Error(`Receipt ${liveReceipt.receiptNumber} has already been processed (${liveReceipt.reconciliationStatus}).`);
  }

  const liveRetailer = await tx.getRetailer(liveReceipt.retailerId);
  if (!liveRetailer) {
    throw new Error('Retailer record not found.');
  }

  const uniqueInvIds = Array.from(new Set(params.candidateOpenInvoiceIds));
  const invSnapshots = await Promise.all(uniqueInvIds.map((id) => tx.getInvoice(id)));
  const liveOpenInvoices = invSnapshots.filter(
    (inv): inv is GSTInvoice => inv !== null && inv.status !== 'CANCELLED' && toPaise(inv.balanceDue) > 0
  );

  // 2. LIVE FIFO ALLOCATION PHASE
  const { updatedInvoices, allocatedInvoiceIds } = applyPaymentToInvoices(
    liveOpenInvoices,
    liveReceipt.retailerId,
    liveReceipt.amount,
    liveReceipt.invoiceId
  );
  const allocatedInvoices = updatedInvoices.filter((i) => allocatedInvoiceIds.includes(i.id));
  const nextRetailerBalance = Math.max(0, subMoney(liveRetailer.outstandingBalance, liveReceipt.amount));
  const updatedRetailer: Retailer = {
    ...liveRetailer,
    outstandingBalance: nextRetailerBalance
  };
  const nowIso = new Date().toISOString();

  const reconciledReceipt: PaymentReceipt = {
    ...liveReceipt,
    allocatedInvoiceIds,
    reconciliationStatus: 'RECONCILED',
    reconciledBy: params.reconciledBy,
    reconciledAt: nowIso
  };

  // 3. ATOMIC WRITE PHASE
  tx.updatePaymentReconciled(liveReceipt.id, allocatedInvoiceIds, params.reconciledBy, nowIso);
  for (const inv of allocatedInvoices) {
    tx.updateInvoiceSettlement(inv.id, inv.amountPaid, inv.balanceDue, inv.status);
  }
  tx.updateRetailerBalance(liveRetailer.id, nextRetailerBalance);

  return { receipt: reconciledReceipt, allocatedInvoices, updatedRetailer };
}

// ===== 5. SIMULATED OPTIMISTIC-CONCURRENCY STORE (DEMO MODE & CONCURRENT CONTENTION TESTS) =====

export interface SimulatedTenantStoreState {
  lastInvoiceSeq: number;
  simulateCounterFailure?: boolean;
  retailers: Retailer[];
  batches: InventoryBatch[];
  invoices: GSTInvoice[];
  salesOrders: SalesOrder[];
  purchaseOrders: PurchaseOrder[];
  principals: PrincipalCompany[];
  purchaseInvoices: PurchaseInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  paymentIdempotencyKeys: Set<string>;
  stockMovements: StockMovement[];
}

export async function runSimulatedTransaction<T>(
  state: SimulatedTenantStoreState,
  fn: (tx: ErpTransactionContext) => Promise<T>,
  options?: {
    onAfterReads?: () => Promise<void> | void;
    maxAttempts?: number;
  }
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const startFingerprint = JSON.stringify({
      seq: state.lastInvoiceSeq,
      batches: state.batches.map((b) => [b.id, b.qtyAvailable]),
      invoices: state.invoices.map((i) => [i.id, i.amountPaid, i.balanceDue, i.status]),
      retailers: state.retailers.map((r) => [r.id, r.outstandingBalance]),
      pos: state.purchaseOrders.map((p) => [p.id, p.status]),
      sos: state.salesOrders.map((o) => [o.id, o.status]),
      pays: state.payments.map((p) => [p.id, p.reconciliationStatus]),
      idemCount: state.paymentIdempotencyKeys.size
    });

    const pendingMutations: Array<() => void> = [];

    const tx: ErpTransactionContext = {
      getCounterSeq: async () => {
        if (state.simulateCounterFailure) {
          throw new Error('Simulated Firestore counter read failure');
        }
        return { seq: state.lastInvoiceSeq };
      },
      setCounterSeq: (nextSeq) => {
        pendingMutations.push(() => {
          state.lastInvoiceSeq = nextSeq;
        });
      },
      getRetailer: async (retailerId) => {
        const found = state.retailers.find((r) => r.id === retailerId);
        return found ? { ...found } : null;
      },
      updateRetailerBalance: (retailerId, nextOutstandingBalance) => {
        pendingMutations.push(() => {
          state.retailers = state.retailers.map((r) =>
            r.id === retailerId ? { ...r, outstandingBalance: nextOutstandingBalance } : r
          );
        });
      },
      getBatch: async (batchId) => {
        const found = state.batches.find((b) => b.id === batchId);
        return found ? { ...found } : null;
      },
      updateBatchQty: (batch, nextQtyAvailable) => {
        pendingMutations.push(() => {
          state.batches = state.batches.map((b) =>
            b.id === batch.id ? { ...b, qtyAvailable: nextQtyAvailable } : b
          );
        });
      },
      createBatch: (batch) => {
        pendingMutations.push(() => {
          state.batches = [batch, ...state.batches];
        });
      },
      getInvoice: async (invoiceId) => {
        const found = state.invoices.find((i) => i.id === invoiceId);
        return found ? { ...found } : null;
      },
      createInvoice: (invoice) => {
        pendingMutations.push(() => {
          state.invoices = [invoice, ...state.invoices];
        });
      },
      updateInvoiceSettlement: (invoiceId, amountPaid, balanceDue, status) => {
        pendingMutations.push(() => {
          state.invoices = state.invoices.map((i) =>
            i.id === invoiceId ? { ...i, amountPaid, balanceDue, status } : i
          );
        });
      },
      getSalesOrder: async (orderId) => {
        const found = state.salesOrders.find((o) => o.id === orderId);
        return found ? { ...found } : null;
      },
      updateSalesOrderInvoiced: (orderId, approvedBy, approvedAt, convertedInvoiceNumber) => {
        pendingMutations.push(() => {
          state.salesOrders = state.salesOrders.map((o) =>
            o.id === orderId
              ? { ...o, status: 'INVOICED', approvedBy, approvedAt, convertedInvoiceNumber }
              : o
          );
        });
      },
      getPurchaseOrder: async (poId) => {
        const found = state.purchaseOrders.find((p) => p.id === poId);
        return found ? { ...found } : null;
      },
      getPrincipal: async (principalId) => {
        const found = state.principals.find((p) => p.id === principalId);
        return found ? { ...found } : null;
      },
      updatePurchaseOrderReceived: (poId) => {
        pendingMutations.push(() => {
          state.purchaseOrders = state.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, status: 'RECEIVED' } : p
          );
        });
      },
      createPurchaseInvoice: (bill) => {
        pendingMutations.push(() => {
          state.purchaseInvoices = [bill, ...state.purchaseInvoices];
        });
      },
      createCreditNote: (note) => {
        pendingMutations.push(() => {
          state.creditNotes = [note, ...state.creditNotes];
        });
      },
      hasPaymentIdempotencyKey: async (idemKey) => state.paymentIdempotencyKeys.has(idemKey),
      setPaymentIdempotencyKey: (idemKey) => {
        pendingMutations.push(() => {
          state.paymentIdempotencyKeys.add(idemKey);
        });
      },
      getPayment: async (paymentId) => {
        const found = state.payments.find((p) => p.id === paymentId);
        return found ? { ...found } : null;
      },
      createPayment: (receipt) => {
        pendingMutations.push(() => {
          state.payments = [receipt, ...state.payments];
        });
      },
      updatePaymentReconciled: (paymentId, allocatedInvoiceIds, reconciledBy, reconciledAt) => {
        pendingMutations.push(() => {
          state.payments = state.payments.map((p) =>
            p.id === paymentId
              ? { ...p, allocatedInvoiceIds, reconciliationStatus: 'RECONCILED', reconciledBy, reconciledAt }
              : p
          );
        });
      },
      createStockMovement: (movement) => {
        pendingMutations.push(() => {
          state.stockMovements = [movement, ...state.stockMovements];
        });
      }
    };

    const result = await fn(tx);

    if (attempt === 1 && options?.onAfterReads) {
      await options.onAfterReads();
    }

    const currentFingerprint = JSON.stringify({
      seq: state.lastInvoiceSeq,
      batches: state.batches.map((b) => [b.id, b.qtyAvailable]),
      invoices: state.invoices.map((i) => [i.id, i.amountPaid, i.balanceDue, i.status]),
      retailers: state.retailers.map((r) => [r.id, r.outstandingBalance]),
      pos: state.purchaseOrders.map((p) => [p.id, p.status]),
      sos: state.salesOrders.map((o) => [o.id, o.status]),
      pays: state.payments.map((p) => [p.id, p.reconciliationStatus]),
      idemCount: state.paymentIdempotencyKeys.size
    });

    if (currentFingerprint !== startFingerprint) {
      if (attempt === maxAttempts) {
        throw new Error('Transaction aborted due to concurrent modification conflict.');
      }
      continue;
    }

    for (const apply of pendingMutations) {
      apply();
    }
    return result;
  }

  throw new Error('Transaction failed after maximum retries.');
}
