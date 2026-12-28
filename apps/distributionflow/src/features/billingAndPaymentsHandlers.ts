import {
  ChequeStatus, CreditNote, DayCloseRecord, DeliveryAssignment, DoorstepAdjustmentReasonCode,
  EstimateChallan, GSTInvoice, InventoryBatch, PaymentMode, PaymentReceipt, PaymentReceiptType,
  ProductSKU, RecordExceptionFlag, Retailer, SalesOrder
} from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { isOwnerLevelRole } from '../lib/rbac';
import { reversePaymentReceipt } from '../lib/orderToCashEngine';
import { subMoney } from '../lib/moneyMath';
import {
  executeCreditNoteTransactionCore,
  executeInvoiceTransactionCore,
  executePaymentTransactionCore,
  executeReconcilePendingReceiptCore,
  runSimulatedTransaction
} from '../lib/transactionEngine';
import {
  createCreditNoteAtomicInFirestore,
  createGstInvoiceAtomicInFirestore,
  reconcilePendingReceiptAtomicInFirestore,
  recordPaymentAtomicInFirestore
} from '../lib/storageService';
import {
  buildFieldCollectionReceipt,
  canDirectlyReconcileCollections,
  restockCancelledInvoiceBatches
} from '../lib/grnAndFieldReconciliationEngine';
import { toStockAvailabilityItem } from '../lib/stakeholderIsolationEngine';
import { applySameDayInvoiceEdit } from '../lib/quickSaleEngine';
import { buildInvoiceDraftFromSalesOrder } from '../lib/invoiceWorkflowHelpers';
import { applyChallanDoorstepAdjustment, DoorstepLineEdit } from '../lib/challanDoorstepEngine';
import {
  applyAdvanceReceiptToOldestInvoices,
  buildEnhancedPaymentSettlement,
  markChequeAsBounced,
  markChequeAsCleared,
  markChequeAsDeposited
} from '../lib/enhancedPaymentsEngine';
import type { AppHandlerContext } from './appHandlerContext';
import { getIstDateIso } from '../lib/istDate';

export function createBillingAndPaymentsHandlers(ctx: AppHandlerContext) {
  const {
    user,
    isSuperAdmin,
    sellerBranch,
    tenantAccess,
    liveTenantUsage,
    payRetailerId,
    setPayRetailerId,
    payAmount,
    setPayAmount,
    payMode,
    payRef,
    setActiveTab,
    setStatusBanner,
    inFlightPaymentRef,
    demoInvoiceSeqRef,
    pushAudit,
    buildDemoSimState,
    retailers,
    setRetailers,
    products,
    batches,
    setBatches,
    schemes,
    stockMovements,
    setStockMovements,
    salesOrders,
    setSalesOrders,
    estimates,
    setEstimates,
    invoices,
    setInvoices,
    creditNotes,
    setCreditNotes,
    payments,
    setPayments,
    setDayCloses,
    companySettings,
    isOnline,
    liveCloud,
    commitAtomic,
    syncDoc
  } = ctx;

  const handleCreateInvoice = async (
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    _previewBatches: InventoryBatch[],
    retailerId: string,
    linkedSalesOrder?: SalesOrder
  ): Promise<GSTInvoice | null> => {
    if (!tenantAccess.canCreateInvoice && !isSuperAdmin) {
      setStatusBanner(
        `Monthly GST Invoice quota reached (${liveTenantUsage.monthlyInvoices}/${tenantAccess.limits.maxMonthlyInvoices}). Redeem a License Key under Company & GST to upgrade.`
      );
      return null;
    }

    const warehouseId = linkedSalesOrder?.warehouseId || sellerBranch.id;
    const neededSkuIds = new Set(invoiceDraft.lines.map((l) => l.skuId));
    const candidateBatchIds = batches
      .filter((b) => b.warehouseId === warehouseId && neededSkuIds.has(b.skuId))
      .map((b) => b.id);

    if (candidateBatchIds.length === 0) {
      setStatusBanner('Error: No matching warehouse inventory batches found. Receive GRN before billing.');
      return null;
    }

    const txParams = {
      invoiceDraft: {
        ...invoiceDraft,
        retailerId,
        ...(invoiceDraft.salespersonUid
          ? { salespersonUid: invoiceDraft.salespersonUid }
          : retailers.find((r) => r.id === retailerId)?.assignedFosUid
            ? { salespersonUid: retailers.find((r) => r.id === retailerId)?.assignedFosUid }
            : user.role === 'sales_rep'
              ? { salespersonUid: user.uid }
              : {})
      },
      invoicePrefix: companySettings.invoicePrefix,
      warehouseId,
      candidateBatchIds,
      actorName: user.displayName,
      linkedSalesOrder,
      exceptionOverride: invoiceDraft.exceptionOverride
    };

    if (liveCloud) {
      if (!isOnline) {
        setStatusBanner(
          'Cannot create GST Invoice offline: live sequential invoice number & stock check require an active cloud connection. No fallback invoice was created.'
        );
        return null;
      }
      const res = await createGstInvoiceAtomicInFirestore(user.tenantId, txParams);
      if (!res.ok) {
        setStatusBanner(`Invoice creation blocked: ${res.error}`);
        return null;
      }
      const { invoice, changedBatches, updatedRetailer, movements, updatedSalesOrder } = res.data;
      const changedMap = new Map(changedBatches.map((b) => [b.id, b]));
      setBatches((prev) => prev.map((b) => changedMap.get(b.id) ?? b));
      setInvoices((prev) => [invoice, ...prev.filter((i) => i.id !== invoice.id)]);
      setRetailers((prev) => prev.map((r) => (r.id === updatedRetailer.id ? updatedRetailer : r)));
      if (movements.length > 0) {
        setStockMovements((prev) => [...movements, ...prev]);
      }
      if (updatedSalesOrder) {
        setSalesOrders((prev) => prev.map((o) => (o.id === updatedSalesOrder.id ? updatedSalesOrder : o)));
      }
      pushAudit(
        'GST_INVOICE_CREATED',
        'invoice',
        invoice.id,
        `Atomically billed ${invoice.invoiceNumber} (${invoice.lines.length} SKU) for ${invoice.retailerName} — ${formatINR(invoice.grandTotal)}`
      );
      return invoice;
    }

    // Demo Mode: same transactional core with optimistic concurrency
    try {
      const simState = buildDemoSimState();
      const out = await runSimulatedTransaction(simState, (tx) =>
        executeInvoiceTransactionCore(tx, txParams)
      );
      demoInvoiceSeqRef.current = out.nextSeq;
      setBatches(simState.batches);
      setInvoices(simState.invoices);
      setRetailers(simState.retailers);
      setStockMovements(simState.stockMovements);
      if (out.updatedSalesOrder) {
        setSalesOrders(simState.salesOrders);
      }
      pushAudit(
        'GST_INVOICE_CREATED',
        'invoice',
        out.invoice.id,
        `Generated ${out.invoice.invoiceNumber} (${out.invoice.lines.length} SKU) for ${out.invoice.retailerName} — ${formatINR(out.invoice.grandTotal)}`
      );
      return out.invoice;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invoice transaction failed.';
      setStatusBanner(`Invoice creation blocked: ${msg}`);
      return null;
    }
  };

  const handleCreateCreditNote = async (
    note: CreditNote,
    originalInvoice: GSTInvoice
  ): Promise<boolean> => {
    const txParams = { note, originalInvoiceId: originalInvoice.id };

    if (liveCloud) {
      if (!isOnline) {
        setStatusBanner('Cannot issue Credit Note offline: live invoice balance verification requires an active connection.');
        return false;
      }
      const res = await createCreditNoteAtomicInFirestore(user.tenantId, txParams);
      if (!res.ok) {
        setStatusBanner(`Credit Note blocked: ${res.error}`);
        return false;
      }
      const { updatedInvoice, updatedRetailer } = res.data;
      setCreditNotes((prev) => [note, ...prev.filter((c) => c.id !== note.id)]);
      setInvoices((prev) => prev.map((i) => (i.id === updatedInvoice.id ? updatedInvoice : i)));
      setRetailers((prev) => prev.map((r) => (r.id === updatedRetailer.id ? updatedRetailer : r)));
      pushAudit(
        'GST_CREDIT_NOTE_ISSUED',
        'credit_note',
        note.id,
        `Atomically issued ${note.creditNoteNumber} (${formatINR(note.totalCredit)}, ${note.reason}) against ${originalInvoice.invoiceNumber}`
      );
      return true;
    }

    try {
      const simState = buildDemoSimState();
      await runSimulatedTransaction(simState, (tx) =>
        executeCreditNoteTransactionCore(tx, txParams)
      );
      setCreditNotes(simState.creditNotes);
      setInvoices(simState.invoices);
      setRetailers(simState.retailers);
      pushAudit(
        'GST_CREDIT_NOTE_ISSUED',
        'credit_note',
        note.id,
        `Issued ${note.creditNoteNumber} (${formatINR(note.totalCredit)}, ${note.reason}) against ${originalInvoice.invoiceNumber}`
      );
      return true;
    } catch (err) {
      setStatusBanner(`Credit Note blocked: ${err instanceof Error ? err.message : 'Transaction failed.'}`);
      return false;
    }
  };

  const handleConvertOrderToInvoice = (
    order: SalesOrder,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    updatedBatches: InventoryBatch[],
    retailerId: string
  ): Promise<GSTInvoice | null> => {
    // Single Firestore runTransaction: live stock check + invoice number allocation + SO -> INVOICED + retailer balance
    return handleCreateInvoice(invoiceDraft, updatedBatches, retailerId, order);
  };

  const handleCancelInvoice = (inv: GSTInvoice, reason: string) => {
    if (inv.status !== 'UNPAID') return;
    const cancelled: GSTInvoice = {
      ...inv,
      status: 'CANCELLED',
      balanceDue: 0,
      cancelledAt: new Date().toISOString(),
      cancelledBy: user.displayName,
      cancelReason: reason
    };
    const restock = restockCancelledInvoiceBatches(
      batches,
      inv,
      sellerBranch.id,
      user.displayName,
      reason
    );
    setInvoices((prev) => prev.map((i) => (i.id === inv.id ? cancelled : i)));
    if (restock.changedBatches.length > 0) {
      setBatches(restock.updatedBatches);
      setStockMovements((prev) => [...restock.movements, ...prev]);
    }
    const nextRetailers = retailers.map((r) =>
      r.id === inv.retailerId
        ? { ...r, outstandingBalance: Math.max(0, subMoney(r.outstandingBalance, inv.grandTotal)) }
        : r
    );
    setRetailers(nextRetailers);
    const updatedRet = nextRetailers.find((r) => r.id === inv.retailerId);
    commitAtomic([
      { collectionName: 'invoices', docId: cancelled.id, record: cancelled as unknown as Record<string, unknown> },
      ...restock.changedBatches.map((b) => ({
        collectionName: 'inventory_batches',
        docId: b.id,
        record: b as unknown as Record<string, unknown>
      })),
      ...restock.changedBatches.map((b) => ({
        collectionName: 'stock_availability',
        docId: b.id,
        record: toStockAvailabilityItem(b) as unknown as Record<string, unknown>
      })),
      ...restock.movements.map((m) => ({
        collectionName: 'stock_movements',
        docId: m.id,
        record: m as unknown as Record<string, unknown>
      })),
      ...(updatedRet ? [{ collectionName: 'retailers', docId: updatedRet.id, record: updatedRet as unknown as Record<string, unknown> }] : [])
    ]);
    pushAudit(
      'GST_INVOICE_CANCELLED',
      'invoice',
      inv.id,
      `Cancelled unpaid invoice ${inv.invoiceNumber} (${formatINR(inv.grandTotal)}), restocked ${restock.totalUnitsRestocked} unit(s). Reason: ${reason}`,
      `status=${inv.status},due=${inv.balanceDue}`,
      `status=CANCELLED,due=0,restocked=${restock.totalUnitsRestocked}`
    );
    setStatusBanner(`Invoice ${inv.invoiceNumber} cancelled, ${restock.totalUnitsRestocked} unit(s) restocked to FEFO inventory, and retailer balance adjusted.`);
  };

  const handleRecordPayment = async () => {
    if (inFlightPaymentRef.current) return;
    const activeRetailerId = payRetailerId || retailers[0]?.id || '';
    if (payAmount <= 0 || !activeRetailerId) return;
    const todayIso = getIstDateIso();
    const directReconcile = canDirectlyReconcileCollections(user);
    const candidateOpenInvoiceIds = invoices
      .filter((i) => i.retailerId === activeRetailerId && i.status !== 'CANCELLED' && i.balanceDue > 0)
      .map((i) => i.id);

    const txParams = {
      receiptNumber: `RCPT/26-27/${String(payments.length + 1).padStart(3, '0')}`,
      retailerId: activeRetailerId,
      candidateOpenInvoiceIds,
      amount: payAmount,
      mode: payMode,
      referenceNo: payRef,
      date: todayIso,
      collectedBy: user.displayName,
      collectedByUid: user.uid,
      directReconcile
    };

    inFlightPaymentRef.current = true;
    try {
      if (liveCloud) {
        if (!isOnline) {
          setStatusBanner('Cannot record verified payment offline: live duplicate & invoice-balance check requires an active connection.');
          return;
        }
        const res = await recordPaymentAtomicInFirestore(user.tenantId, txParams);
        if (!res.ok) {
          setStatusBanner(`Payment blocked: ${res.error}`);
          return;
        }
        const { receipt, allocatedInvoices, updatedRetailer } = res.data;
        setPayments((prev) => [receipt, ...prev.filter((p) => p.id !== receipt.id)]);
        if (allocatedInvoices.length > 0) {
          const allocMap = new Map(allocatedInvoices.map((i) => [i.id, i]));
          setInvoices((prev) => prev.map((i) => allocMap.get(i.id) ?? i));
        }
        if (updatedRetailer) {
          setRetailers((prev) => prev.map((r) => (r.id === updatedRetailer.id ? updatedRetailer : r)));
        }
        pushAudit(
          directReconcile ? 'PAYMENT_COLLECTED' : 'FIELD_PAYMENT_SUBMITTED',
          'payment',
          receipt.id,
          directReconcile
            ? `Atomically collected & reconciled ${formatINR(payAmount)} via ${payMode} (${payRef})`
            : `Field receipt ${receipt.receiptNumber} (${formatINR(payAmount)} via ${payMode}) submitted for Accounts reconciliation`
        );
        setStatusBanner(
          directReconcile
            ? `Payment ${receipt.receiptNumber} of ${formatINR(payAmount)} reconciled against live open invoices.`
            : `Field receipt ${receipt.receiptNumber} (${formatINR(payAmount)}) saved as Pending Reconciliation.`
        );
        return;
      }

      const simState = buildDemoSimState();
      const out = await runSimulatedTransaction(simState, (tx) =>
        executePaymentTransactionCore(tx, txParams)
      );
      setPayments(simState.payments);
      setInvoices(simState.invoices);
      setRetailers(simState.retailers);
      pushAudit(
        directReconcile ? 'PAYMENT_COLLECTED' : 'FIELD_PAYMENT_SUBMITTED',
        'payment',
        out.receipt.id,
        directReconcile
          ? `Collected & reconciled ${formatINR(payAmount)} via ${payMode} (${payRef})`
          : `Field receipt ${out.receipt.receiptNumber} (${formatINR(payAmount)} via ${payMode}) submitted`
      );
      setStatusBanner(
        directReconcile
          ? `Payment ${out.receipt.receiptNumber} of ${formatINR(payAmount)} reconciled against oldest open invoices.`
          : `Field receipt ${out.receipt.receiptNumber} (${formatINR(payAmount)}) saved as Pending Reconciliation.`
      );
    } catch (err) {
      setStatusBanner(`Payment blocked: ${err instanceof Error ? err.message : 'Transaction failed.'}`);
    } finally {
      window.setTimeout(() => {
        inFlightPaymentRef.current = false;
      }, 400);
    }
  };

  const handleReversePayment = (receipt: PaymentReceipt, reason: string) => {
    if (receipt.reconciliationStatus === 'REVERSED') return;
    if (!isOwnerLevelRole(user.role) && user.role !== 'accountant') return;
    const { reversedReceipt, updatedInvoices, changedInvoices, updatedRetailer } = reversePaymentReceipt(
      receipt,
      invoices,
      retailers,
      user.displayName,
      reason
    );
    setPayments((prev) => prev.map((p) => (p.id === reversedReceipt.id ? reversedReceipt : p)));
    setInvoices(updatedInvoices);
    if (updatedRetailer) {
      setRetailers((prev) => prev.map((r) => (r.id === updatedRetailer.id ? updatedRetailer : r)));
    }
    commitAtomic([
      { collectionName: 'payments', docId: reversedReceipt.id, record: reversedReceipt as unknown as Record<string, unknown> },
      ...changedInvoices.map((i) => ({
        collectionName: 'invoices',
        docId: i.id,
        record: i as unknown as Record<string, unknown>
      })),
      ...(updatedRetailer ? [{ collectionName: 'retailers', docId: updatedRetailer.id, record: updatedRetailer as unknown as Record<string, unknown> }] : [])
    ]);
    pushAudit(
      'PAYMENT_REVERSED',
      'payment',
      reversedReceipt.id,
      `Reversed ${reversedReceipt.receiptNumber} (${formatINR(reversedReceipt.amount)}). Reason: ${reason}`,
      `status=RECONCILED`,
      `status=REVERSED`
    );
    setStatusBanner(`Reversed receipt ${reversedReceipt.receiptNumber}. Invoice balances and retailer dues updated.`);
  };

  const handleDeliveryCashCollected = (delivery: DeliveryAssignment, amount: number) => {
    if (amount <= 0) return;
    const receipt = buildFieldCollectionReceipt({
      receiptNumber: `RCPT/POD/${String(payments.length + 1).padStart(3, '0')}`,
      retailerId: delivery.retailerId,
      invoiceId: delivery.invoiceId,
      amount,
      mode: 'CASH',
      referenceNo: `POD-${delivery.invoiceNumber}`,
      collectedBy: user.displayName,
      collectedByUid: user.uid,
      directReconcile: false
    });
    setPayments((prev) => [receipt, ...prev]);
    syncDoc('payments', receipt);
    pushAudit(
      'DELIVERY_CASH_PENDING',
      'payment',
      receipt.id,
      `POD cash ${formatINR(amount)} on ${delivery.invoiceNumber} recorded as Pending Reconciliation`
    );
  };

  const handleReconcilePendingReceipt = async (pending: PaymentReceipt) => {
    if (!canDirectlyReconcileCollections(user)) return;
    const candidateOpenInvoiceIds = invoices
      .filter((i) => i.retailerId === pending.retailerId && i.status !== 'CANCELLED' && i.balanceDue > 0)
      .map((i) => i.id);
    const txParams = {
      pendingReceiptId: pending.id,
      candidateOpenInvoiceIds,
      reconciledBy: user.displayName
    };

    if (liveCloud) {
      if (!isOnline) {
        setStatusBanner('Cannot reconcile field receipt offline: live invoice balance check requires an active connection.');
        return;
      }
      const res = await reconcilePendingReceiptAtomicInFirestore(user.tenantId, txParams);
      if (!res.ok) {
        setStatusBanner(`Reconciliation blocked: ${res.error}`);
        return;
      }
      const { receipt, allocatedInvoices, updatedRetailer } = res.data;
      setPayments((prev) => prev.map((p) => (p.id === receipt.id ? receipt : p)));
      if (allocatedInvoices.length > 0) {
        const allocMap = new Map(allocatedInvoices.map((i) => [i.id, i]));
        setInvoices((prev) => prev.map((i) => allocMap.get(i.id) ?? i));
      }
      if (updatedRetailer) {
        setRetailers((prev) => prev.map((r) => (r.id === updatedRetailer.id ? updatedRetailer : r)));
      }
      pushAudit(
        'FIELD_PAYMENT_RECONCILED',
        'payment',
        receipt.id,
        `Atomically reconciled field receipt ${receipt.receiptNumber} (${formatINR(receipt.amount)})`
      );
      setStatusBanner(`Reconciled field collection ${receipt.receiptNumber} (${formatINR(receipt.amount)}) against live open invoices.`);
      return;
    }

    try {
      const simState = buildDemoSimState();
      const out = await runSimulatedTransaction(simState, (tx) =>
        executeReconcilePendingReceiptCore(tx, txParams)
      );
      setPayments(simState.payments);
      setInvoices(simState.invoices);
      setRetailers(simState.retailers);
      pushAudit(
        'FIELD_PAYMENT_RECONCILED',
        'payment',
        out.receipt.id,
        `Reconciled field receipt ${out.receipt.receiptNumber} (${formatINR(out.receipt.amount)})`
      );
      setStatusBanner(`Reconciled field collection ${out.receipt.receiptNumber} (${formatINR(out.receipt.amount)}) against open invoices.`);
    } catch (err) {
      setStatusBanner(`Reconciliation blocked: ${err instanceof Error ? err.message : 'Transaction failed.'}`);
    }
  };

  const handleQuickCollect = (retailerId: string, balanceDue: number) => {
    setPayRetailerId(retailerId);
    setPayAmount(Math.max(1, Math.round(balanceDue)));
    setActiveTab('collections');
    setStatusBanner(`Pre-filled collection form (${formatINR(balanceDue)} due). Enter UTR/Ref and confirm.`);
  };

  const handleCompleteQuickSale = async (params: {
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    walkInRetailer?: Retailer;
  }): Promise<GSTInvoice | null> => {
    if (params.walkInRetailer) {
      const walkIn = params.walkInRetailer;
      setRetailers((prev) => (prev.some((r) => r.id === walkIn.id) ? prev : [walkIn, ...prev]));
      syncDoc('retailers', walkIn);
    }

    const created = await handleCreateInvoice(
      params.invoiceDraft,
      batches,
      params.invoiceDraft.retailerId
    );
    if (!created) return null;

    // For instant Cash / UPI Quick Sale, automatically post the matching receipt & mark invoice PAID!
    if (params.paymentMode === 'CASH' || params.paymentMode === 'UPI') {
      const receiptNo = `RCPT/QS/${String(payments.length + 1).padStart(3, '0')}`;
      const payRes = buildEnhancedPaymentSettlement({
        receiptNumber: receiptNo,
        retailerId: created.retailerId,
        invoices: [created, ...invoices.filter((i) => i.id !== created.id)],
        retailers: params.walkInRetailer
          ? [params.walkInRetailer, ...retailers.filter((r) => r.id !== params.walkInRetailer!.id)]
          : retailers,
        amount: created.grandTotal,
        settlementDiscount: 0,
        receiptType: 'INVOICE_SETTLEMENT',
        mode: params.paymentMode,
        referenceNo: `${params.paymentMode}-${created.invoiceNumber}`,
        date: created.invoiceDate,
        collectedBy: user.displayName,
        collectedByUid: user.uid,
        directReconcile: true
      });
      const paidInv = payRes.changedInvoices.find((i) => i.id === created.id) ?? {
        ...created,
        amountPaid: created.grandTotal,
        balanceDue: 0,
        status: 'PAID' as const
      };
      setPayments((prev) => [payRes.receipt, ...prev]);
      setInvoices((prev) => prev.map((i) => (i.id === paidInv.id ? paidInv : i)));
      if (payRes.updatedRetailer) {
        setRetailers((prev) => prev.map((r) => (r.id === payRes.updatedRetailer!.id ? payRes.updatedRetailer! : r)));
      }
      commitAtomic([
        { collectionName: 'payments', docId: payRes.receipt.id, record: payRes.receipt as unknown as Record<string, unknown> },
        { collectionName: 'invoices', docId: paidInv.id, record: paidInv as unknown as Record<string, unknown> },
        ...(payRes.updatedRetailer
          ? [{ collectionName: 'retailers', docId: payRes.updatedRetailer.id, record: payRes.updatedRetailer as unknown as Record<string, unknown> }]
          : [])
      ]);
      setStatusBanner(`Quick Sale ${paidInv.invoiceNumber} (${formatINR(paidInv.grandTotal)}) paid via ${params.paymentMode}.`);
      return paidInv;
    }

    setStatusBanner(`Quick Sale ${created.invoiceNumber} (${formatINR(created.grandTotal)}) billed on Credit.`);
    return created;
  };

  const handleSaveEstimate = (estimate: EstimateChallan, walkInRetailer?: Retailer) => {
    if (walkInRetailer) {
      setRetailers((prev) => (prev.some((r) => r.id === walkInRetailer.id) ? prev : [walkInRetailer, ...prev]));
      syncDoc('retailers', walkInRetailer);
    }
    setEstimates((prev) => [estimate, ...prev]);
    syncDoc('estimates', estimate);
    pushAudit(
      'ESTIMATE_CHALLAN_CREATED',
      'estimate',
      estimate.id,
      `Created ${estimate.documentLabel} ${estimate.estimateNumber} for ${estimate.retailerName} (${formatINR(estimate.grandTotal)})`
    );
  };

  const handleConvertEstimateToInvoice = async (
    estimate: EstimateChallan,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>
  ): Promise<GSTInvoice | null> => {
    const created = await handleCreateInvoice(invoiceDraft, batches, invoiceDraft.retailerId);
    if (!created) return null;
    const updatedEst: EstimateChallan = {
      ...estimate,
      status: 'CONVERTED',
      convertedInvoiceNumber: created.invoiceNumber,
      convertedInvoiceId: created.id,
      convertedAt: new Date().toISOString()
    };
    setEstimates((prev) => prev.map((e) => (e.id === updatedEst.id ? updatedEst : e)));
    syncDoc('estimates', updatedEst);
    pushAudit(
      'ESTIMATE_CONVERTED_TO_INVOICE',
      'estimate',
      estimate.id,
      `Converted ${estimate.estimateNumber} into ${created.invoiceNumber} (${formatINR(created.grandTotal)})`
    );
    setStatusBanner(`Converted ${estimate.estimateNumber} into ${created.invoiceNumber} (${formatINR(created.grandTotal)}).`);
    return created;
  };

  const handleSameDayEditInvoice = (
    invoice: GSTInvoice,
    payload: {
      editedItems: Array<{ sku: ProductSKU; qty: number; customRate: number; discountPercent: number }>;
      manualRoundOff: number | null;
      reason: string;
    }
  ): boolean => {
    const res = applySameDayInvoiceEdit({
      invoice,
      editedItems: payload.editedItems,
      manualRoundOff: payload.manualRoundOff,
      reason: payload.reason,
      editedBy: user.displayName,
      batches,
      retailers,
      warehouseId: sellerBranch.id,
      schemes
    });
    if (!res.ok) {
      setStatusBanner(`Same-day edit blocked: ${res.error}`);
      return false;
    }

    setInvoices((prev) => prev.map((i) => (i.id === res.updatedInvoice.id ? res.updatedInvoice : i)));
    setBatches(res.updatedBatches);
    if (res.movements.length > 0) {
      setStockMovements((prev) => [...res.movements, ...prev]);
    }
    if (res.updatedRetailer) {
      setRetailers((prev) => prev.map((r) => (r.id === res.updatedRetailer!.id ? res.updatedRetailer! : r)));
    }
    commitAtomic([
      { collectionName: 'invoices', docId: res.updatedInvoice.id, record: res.updatedInvoice as unknown as Record<string, unknown> },
      ...res.changedBatches.map((b) => ({
        collectionName: 'inventory_batches',
        docId: b.id,
        record: b as unknown as Record<string, unknown>
      })),
      ...res.changedBatches.map((b) => ({
        collectionName: 'stock_availability',
        docId: b.id,
        record: toStockAvailabilityItem(b) as unknown as Record<string, unknown>
      })),
      ...res.movements.map((m) => ({
        collectionName: 'stock_movements',
        docId: m.id,
        record: m as unknown as Record<string, unknown>
      })),
      ...(res.updatedRetailer
        ? [{ collectionName: 'retailers', docId: res.updatedRetailer.id, record: res.updatedRetailer as unknown as Record<string, unknown> }]
        : [])
    ]);
    pushAudit(
      'INVOICE_SAME_DAY_EDITED',
      'invoice',
      res.updatedInvoice.id,
      `Same-day edited ${res.updatedInvoice.invoiceNumber} (${formatINR(invoice.grandTotal)} → ${formatINR(res.updatedInvoice.grandTotal)}). Reason: ${payload.reason}`
    );
    setStatusBanner(`Edited ${res.updatedInvoice.invoiceNumber} cleanly (New Total: ${formatINR(res.updatedInvoice.grandTotal)}). Full edit history saved.`);
    return true;
  };

  const handleRecordEnhancedPayment = async (payload: {
    retailerId: string;
    amount: number;
    settlementDiscount: number;
    receiptType: PaymentReceiptType;
    mode: PaymentMode;
    referenceNo: string;
    date: string;
    chequeDate?: string;
    chequeBankName?: string;
    chequeStatus?: ChequeStatus;
    notes?: string;
    exceptionOverride?: RecordExceptionFlag;
  }) => {
    const directReconcile = canDirectlyReconcileCollections(user);
    const receiptNumber = `RCPT/26-27/${String(payments.length + 1).padStart(3, '0')}`;
    const res = buildEnhancedPaymentSettlement({
      receiptNumber,
      retailerId: payload.retailerId,
      invoices,
      retailers,
      amount: payload.amount,
      settlementDiscount: payload.settlementDiscount,
      receiptType: payload.receiptType,
      mode: payload.mode,
      referenceNo: payload.referenceNo,
      date: payload.date,
      chequeDate: payload.chequeDate,
      chequeBankName: payload.chequeBankName,
      chequeStatus: payload.chequeStatus,
      notes: payload.notes,
      collectedBy: user.displayName,
      collectedByUid: user.uid,
      directReconcile,
      exceptionOverride: payload.exceptionOverride
    });

    // Block exact duplicate receipt key
    if (payments.some((p) => p.reconciliationStatus !== 'REVERSED' && p.idempotencyKey === res.receipt.idempotencyKey)) {
      setStatusBanner(`Duplicate payment blocked: ${payload.referenceNo} for ${formatINR(payload.amount)} on ${payload.date} already exists.`);
      return;
    }

    setPayments((prev) => [res.receipt, ...prev]);
    if (res.changedInvoices.length > 0) {
      setInvoices(res.updatedInvoices);
    }
    if (res.updatedRetailer) {
      setRetailers((prev) => prev.map((r) => (r.id === res.updatedRetailer!.id ? res.updatedRetailer! : r)));
    }
    commitAtomic([
      { collectionName: 'payments', docId: res.receipt.id, record: res.receipt as unknown as Record<string, unknown> },
      ...res.changedInvoices.map((i) => ({
        collectionName: 'invoices',
        docId: i.id,
        record: i as unknown as Record<string, unknown>
      })),
      ...(res.updatedRetailer
        ? [{ collectionName: 'retailers', docId: res.updatedRetailer.id, record: res.updatedRetailer as unknown as Record<string, unknown> }]
        : [])
    ]);
    pushAudit(
      res.receipt.reconciliationStatus === 'RECONCILED' ? 'PAYMENT_COLLECTED' : 'CHEQUE_OR_FIELD_PAYMENT_PENDING',
      'payment',
      res.receipt.id,
      `Recorded ${res.receipt.receiptNumber} (${formatINR(payload.amount)}${payload.settlementDiscount > 0 ? ` + Disc ${formatINR(payload.settlementDiscount)}` : ''}, ${payload.mode}${res.receipt.chequeStatus ? `/${res.receipt.chequeStatus}` : ''}, ${payload.receiptType})`
    );
    setStatusBanner(
      res.receipt.chequeStatus === 'POST_DATED' || res.receipt.chequeStatus === 'DEPOSITED'
        ? `Saved ${res.receipt.chequeStatus} Cheque ${res.receipt.receiptNumber} (${formatINR(payload.amount)}). Mark Cleared when bank credits it.`
        : res.receipt.receiptType === 'ADVANCE'
          ? `Recorded Advance Receipt ${res.receipt.receiptNumber} (${formatINR(payload.amount)}). Tap Auto-Adjust once invoices are billed.`
          : `Recorded ${res.receipt.receiptNumber} (${formatINR(payload.amount)}${payload.settlementDiscount > 0 ? ` + ${formatINR(payload.settlementDiscount)} disc` : ''}) and auto-adjusted ${res.changedInvoices.length} oldest invoice(s).`
    );
  };

  const handleMarkChequeDeposited = (receipt: PaymentReceipt) => {
    const deposited = markChequeAsDeposited({ receipt, depositedBy: user.displayName });
    setPayments((prev) => prev.map((p) => (p.id === deposited.id ? deposited : p)));
    syncDoc('payments', deposited);
    pushAudit('CHEQUE_DEPOSITED', 'payment', deposited.id, `Marked cheque ${deposited.receiptNumber} (${formatINR(deposited.amount)}) DEPOSITED`);
    setStatusBanner(`Marked cheque ${deposited.receiptNumber} as DEPOSITED.`);
  };

  const handleMarkChequeCleared = (receipt: PaymentReceipt) => {
    const res = markChequeAsCleared({
      receipt,
      invoices,
      retailers,
      clearedBy: user.displayName
    });
    setPayments((prev) => prev.map((p) => (p.id === res.receipt.id ? res.receipt : p)));
    if (res.changedInvoices.length > 0) setInvoices(res.updatedInvoices);
    if (res.updatedRetailer) {
      setRetailers((prev) => prev.map((r) => (r.id === res.updatedRetailer!.id ? res.updatedRetailer! : r)));
    }
    commitAtomic([
      { collectionName: 'payments', docId: res.receipt.id, record: res.receipt as unknown as Record<string, unknown> },
      ...res.changedInvoices.map((i) => ({
        collectionName: 'invoices',
        docId: i.id,
        record: i as unknown as Record<string, unknown>
      })),
      ...(res.updatedRetailer
        ? [{ collectionName: 'retailers', docId: res.updatedRetailer.id, record: res.updatedRetailer as unknown as Record<string, unknown> }]
        : [])
    ]);
    pushAudit('CHEQUE_CLEARED', 'payment', res.receipt.id, `Cleared cheque ${res.receipt.receiptNumber} (${formatINR(res.receipt.amount)}) & adjusted ${res.changedInvoices.length} invoice(s)`);
    setStatusBanner(`Cheque ${res.receipt.receiptNumber} marked CLEARED & auto-adjusted against ${res.changedInvoices.length} oldest open invoice(s).`);
  };

  const handleMarkChequeBounced = (receipt: PaymentReceipt, reason: string, charges: number) => {
    const res = markChequeAsBounced({
      receipt,
      invoices,
      retailers,
      actorName: user.displayName,
      bounceReason: reason,
      bounceCharges: charges
    });
    setPayments((prev) => prev.map((p) => (p.id === res.bouncedReceipt.id ? res.bouncedReceipt : p)));
    if (res.changedInvoices.length > 0) setInvoices(res.updatedInvoices);
    if (res.updatedRetailer) {
      setRetailers((prev) => prev.map((r) => (r.id === res.updatedRetailer!.id ? res.updatedRetailer! : r)));
    }
    commitAtomic([
      { collectionName: 'payments', docId: res.bouncedReceipt.id, record: res.bouncedReceipt as unknown as Record<string, unknown> },
      ...res.changedInvoices.map((i) => ({
        collectionName: 'invoices',
        docId: i.id,
        record: i as unknown as Record<string, unknown>
      })),
      ...(res.updatedRetailer
        ? [{ collectionName: 'retailers', docId: res.updatedRetailer.id, record: res.updatedRetailer as unknown as Record<string, unknown> }]
        : [])
    ]);
    pushAudit('CHEQUE_BOUNCED', 'payment', res.bouncedReceipt.id, `Marked cheque ${receipt.receiptNumber} BOUNCED (${reason}${charges > 0 ? `, charges ${formatINR(charges)}` : ''})`);
    setStatusBanner(`Marked cheque ${receipt.receiptNumber} as BOUNCED and restored party balances.`);
  };

  const handleApplyAdvanceToInvoices = (receipt: PaymentReceipt) => {
    const res = applyAdvanceReceiptToOldestInvoices({ receipt, invoices });
    if (res.allocatedNow <= 0) {
      setStatusBanner('No open unpaid invoices found for this party to adjust against right now.');
      return;
    }
    setPayments((prev) => prev.map((p) => (p.id === res.updatedReceipt.id ? res.updatedReceipt : p)));
    setInvoices(res.updatedInvoices);
    commitAtomic([
      { collectionName: 'payments', docId: res.updatedReceipt.id, record: res.updatedReceipt as unknown as Record<string, unknown> },
      ...res.changedInvoices.map((i) => ({
        collectionName: 'invoices',
        docId: i.id,
        record: i as unknown as Record<string, unknown>
      }))
    ]);
    pushAudit('ADVANCE_AUTO_ADJUSTED', 'payment', res.updatedReceipt.id, `Auto-adjusted ${formatINR(res.allocatedNow)} from ${receipt.receiptNumber} against ${res.changedInvoices.length} oldest invoice(s)`);
    setStatusBanner(`Auto-adjusted ${formatINR(res.allocatedNow)} from ${receipt.receiptNumber} against ${res.changedInvoices.length} oldest invoice(s).`);
  };

  const handleLockDayClose = (record: DayCloseRecord) => {
    setDayCloses((prev) => [record, ...prev.filter((d) => d.date !== record.date)]);
    syncDoc('day_closes', record);
    pushAudit(
      'DAY_CLOSE_LOCKED',
      'day_close',
      record.id,
      `Locked Day Close ${record.date} (Cash in Hand ${formatINR(record.cashInHandINR)}, Variance ${formatINR(record.cashVarianceINR)}, UPI ${formatINR(record.upiTotalINR)})`
    );
  };

  const handleConvertSalesOrderQuick = async (order: SalesOrder): Promise<GSTInvoice | null> => {
    const ret = retailers.find((r) => r.id === order.retailerId);
    if (!ret) {
      setStatusBanner('Retailer not found for this Sales Order.');
      return null;
    }
    const built = buildInvoiceDraftFromSalesOrder({
      order,
      retailer: ret,
      products,
      schemes,
      companySettings,
      sellerBranch
    });
    if (!built.ok) {
      setStatusBanner(built.error);
      return null;
    }
    return handleConvertOrderToInvoice(order, built.draft, batches, ret.id);
  };

  const handleDoorstepAdjustChallan = (
    challan: EstimateChallan,
    payload: { edits: DoorstepLineEdit[]; reasonCode: DoorstepAdjustmentReasonCode; notes: string }
  ) => {
    const linkedInv =
      invoices.find(
        (i) =>
          (challan.convertedInvoiceId && i.id === challan.convertedInvoiceId) ||
          (challan.convertedInvoiceNumber && i.invoiceNumber === challan.convertedInvoiceNumber) ||
          i.salesOrderId === challan.id
      ) ?? null;

    const cnNumber = `CN/DOOR/${String(creditNotes.length + 1).padStart(3, '0')}`;
    const res = applyChallanDoorstepAdjustment({
      challan,
      edits: payload.edits,
      reasonCode: payload.reasonCode,
      notes: payload.notes,
      actorName: user.displayName,
      linkedInvoice: linkedInv,
      creditNoteNumber: cnNumber
    });
    if (!res.ok) {
      setStatusBanner(res.error);
      return;
    }

    setEstimates((prev) => prev.map((e) => (e.id === res.updatedChallan.id ? res.updatedChallan : e)));
    syncDoc('estimates', res.updatedChallan);

    if (res.autoCreditNote && linkedInv) {
      void handleCreateCreditNote(res.autoCreditNote, linkedInv);
      setStatusBanner(
        `Adjusted Challan ${challan.estimateNumber} at doorstep and auto-created Credit Note ${res.autoCreditNote.creditNoteNumber} (${formatINR(res.autoCreditNote.totalCredit)}).`
      );
    } else {
      pushAudit(
        'CHALLAN_DOORSTEP_ADJUSTED',
        'estimate',
        challan.id,
        `Doorstep adjusted ${challan.estimateNumber} (${formatINR(res.previousTotalINR)} → ${formatINR(res.newTotalINR)}): ${payload.notes}`
      );
      setStatusBanner(
        `Updated Challan ${challan.estimateNumber} (${formatINR(res.previousTotalINR)} → ${formatINR(res.newTotalINR)}).`
      );
    }
  };

  return {
    handleCreateInvoice,
    handleCreateCreditNote,
    handleConvertOrderToInvoice,
    handleCancelInvoice,
    handleRecordPayment,
    handleReversePayment,
    handleDeliveryCashCollected,
    handleReconcilePendingReceipt,
    handleQuickCollect,
    handleCompleteQuickSale,
    handleSaveEstimate,
    handleConvertEstimateToInvoice,
    handleSameDayEditInvoice,
    handleRecordEnhancedPayment,
    handleMarkChequeDeposited,
    handleMarkChequeCleared,
    handleMarkChequeBounced,
    handleApplyAdvanceToInvoices,
    handleLockDayClose,
    handleConvertSalesOrderQuick,
    handleDoorstepAdjustChallan
  };
}
