import {
  BankReconciliationRecord, BeatPlan, BranchWarehouse, CompanySettings, DebitNote, FieldVisit, FosAttendanceRecord, GrnLineInput,
  InventoryBatch, JournalEntry, OperatingExpense, PrincipalCompany, ProductSKU,
  PurchaseInvoice, PurchaseOrder, Retailer, SalesOrder, SalesTarget,
  StockAdjustmentRequest, StockMovement, SupplierPayment, TradeScheme
} from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { generateDocumentId } from '../lib/idGenerator';
import { isOwnerLevelRole } from '../lib/rbac';
import { executeGrnTransactionCore, runSimulatedTransaction } from '../lib/transactionEngine';
import { deleteFirestoreDoc, receiveGrnAtomicInFirestore } from '../lib/storageService';
import { toProductCatalogItem, toStockAvailabilityItem } from '../lib/stakeholderIsolationEngine';
import { applyVisitToRetailer } from '../lib/fieldForceEngine';
import type { CustomReportDefinition } from '../lib/reports/customReportTypes';
import {
  applyNegativeStockClearance,
  detectNegativeStockClearanceCandidates,
  NegativeStockClearanceOffer
} from '../lib/selfHealingEngine';
import {
  consumeUndoDeletion,
  getActiveUndoDeletions,
  recordUndoableDeletion
} from '../lib/undoDeletionEngine';
import type { AppHandlerContext } from './appHandlerContext';

export function createInventoryAndMastersHandlers(ctx: AppHandlerContext) {
  const {
    user,
    isSuperAdmin,
    sellerBranch,
    tenantAccess,
    liveTenantUsage,
    setStatusBanner,
    setNegativeStockOffer,
    setRecentDeletions,
    setDismissedUndoId,
    pushAudit,
    buildDemoSimState,
    branches,
    setBranches,
    principals,
    setPrincipals,
    retailers,
    setRetailers,
    products,
    setProducts,
    batches,
    setBatches,
    schemes,
    setSchemes,
    stockMovements,
    setStockMovements,
    setStockAdjustments,
    purchaseOrders,
    setPurchaseOrders,
    setSalesOrders,
    purchaseInvoices,
    setPurchaseInvoices,
    setDebitNotes,
    setSupplierPayments,
    expenses,
    setExpenses,
    setManualJournals,
    setBankReconciliations,
    targets,
    setBeats,
    setCustomReports,
    setAttendance,
    setTargets,
    exceptions,
    setExceptions,
    companySettings,
    setCompanySettings,
    isOnline,
    liveCloud,
    commitAtomic,
    syncDoc,
    syncMany
  } = ctx;

  const handleConfirmGrn = async (
    po: PurchaseOrder,
    supplierInvoiceNo: string,
    grnLines: GrnLineInput[]
  ): Promise<boolean> => {
    const principal = principals.find((p) => p.id === po.principalId);
    const txParams = {
      po,
      supplierInvoiceNo,
      grnLines,
      products,
      fallbackPrincipal: principal,
      buyerStateCode: companySettings.stateCode || sellerBranch.stateCode,
      actorName: user.displayName
    };

    if (liveCloud) {
      if (!isOnline) {
        setStatusBanner('Cannot receive GRN offline: live Purchase Order verification requires an active connection.');
        return false;
      }
      const res = await receiveGrnAtomicInFirestore(user.tenantId, txParams);
      if (!res.ok) {
        setStatusBanner(`GRN blocked: ${res.error}`);
        return false;
      }
      const { updatedPo, newBill, newBatches, movements } = res.data;
      setBatches((prev) => [...newBatches, ...prev]);
      setPurchaseOrders((prev) => prev.map((p) => (p.id === updatedPo.id ? updatedPo : p)));
      setPurchaseInvoices((prev) => [newBill, ...prev]);
      setStockMovements((prev) => [...movements, ...prev]);
      pushAudit(
        'GRN_RECEIVED',
        'purchase_order',
        po.id,
        `Atomically received GRN for ${po.poNumber} (${newBatches.length} batch(es), Bill ${newBill.supplierInvoiceNo})`
      );
      const healOffer = detectNegativeStockClearanceCandidates({
        newBatches,
        existingBatches: batches,
        products,
        billNumber: newBill.supplierInvoiceNo
      });
      if (healOffer) setNegativeStockOffer(healOffer);
      setStatusBanner(`GRN received for ${po.poNumber}. Tracked FEFO batches & Supplier ITC Bill ${newBill.supplierInvoiceNo} saved.`);
      return true;
    }

    try {
      const simState = buildDemoSimState();
      const out = await runSimulatedTransaction(simState, (tx) =>
        executeGrnTransactionCore(tx, txParams)
      );
      setBatches(simState.batches);
      setPurchaseOrders(simState.purchaseOrders);
      setPurchaseInvoices(simState.purchaseInvoices);
      setStockMovements(simState.stockMovements);
      pushAudit(
        'GRN_RECEIVED',
        'purchase_order',
        po.id,
        `Received GRN for ${po.poNumber} (${out.newBatches.length} batch(es), Bill ${out.newBill.supplierInvoiceNo})`
      );
      const healOffer = detectNegativeStockClearanceCandidates({
        newBatches: out.newBatches,
        existingBatches: batches,
        products,
        billNumber: out.newBill.supplierInvoiceNo
      });
      if (healOffer) setNegativeStockOffer(healOffer);
      setStatusBanner(`GRN received for ${po.poNumber}. Tracked FEFO batches & Supplier ITC Bill ${out.newBill.supplierInvoiceNo} saved.`);
      return true;
    } catch (err) {
      setStatusBanner(`GRN blocked: ${err instanceof Error ? err.message : 'Transaction failed.'}`);
      return false;
    }
  };

  const handleSavePO = (po: PurchaseOrder) => {
    setPurchaseOrders((prev) => [po, ...prev]);
    syncDoc('purchase_orders', po);
    pushAudit('PO_CREATED', 'purchase_order', po.id, `Created ${po.poNumber} (${formatINR(po.totalAmount)})`);
    setStatusBanner(`Purchase Order ${po.poNumber} created.`);
  };

  const handleCreateDebitNote = (dn: DebitNote, updatedBill: PurchaseInvoice) => {
    setDebitNotes((prev) => [dn, ...prev]);
    setPurchaseInvoices((prev) => prev.map((b) => (b.id === updatedBill.id ? updatedBill : b)));
    commitAtomic([
      { collectionName: 'debit_notes', docId: dn.id, record: dn as unknown as Record<string, unknown> },
      { collectionName: 'purchase_invoices', docId: updatedBill.id, record: updatedBill as unknown as Record<string, unknown> }
    ]);
    pushAudit('GST_DEBIT_NOTE_ISSUED', 'debit_note', dn.id, `Issued ${dn.debitNoteNumber} (${formatINR(dn.totalDebit)}, ${dn.reason}) to ${dn.principalName}`);
  };

  const handleRecordSupplierPayment = (payment: SupplierPayment, updatedBills: PurchaseInvoice[]) => {
    const prevBillMap = new Map(purchaseInvoices.map((b) => [b.id, b]));
    const changedBills = updatedBills.filter((b) => {
      const prev = prevBillMap.get(b.id);
      return !prev || prev.amountPaid !== b.amountPaid || prev.balanceDue !== b.balanceDue || prev.status !== b.status;
    });
    setSupplierPayments((prev) => [payment, ...prev]);
    setPurchaseInvoices(updatedBills);
    commitAtomic([
      { collectionName: 'supplier_payments', docId: payment.id, record: payment as unknown as Record<string, unknown> },
      ...changedBills.map((b) => ({
        collectionName: 'purchase_invoices',
        docId: b.id,
        record: b as unknown as Record<string, unknown>
      }))
    ]);
    pushAudit('SUPPLIER_PAYMENT_RECORDED', 'supplier_payment', payment.id, `Paid ${formatINR(payment.amount)} to ${payment.principalName} via ${payment.mode} (${payment.referenceNo})`);
  };

  const handleCreateDirectPurchaseBill = (bill: PurchaseInvoice) => {
    setPurchaseInvoices((prev) => [bill, ...prev]);
    syncDoc('purchase_invoices', bill);
    pushAudit(
      'DIRECT_SUPPLIER_BILL_CREATED',
      'purchase_invoice',
      bill.id,
      `Recorded direct supplier bill ${bill.supplierInvoiceNo} (${formatINR(bill.grandTotal)}) without PO`
    );
  };

  const handleSaveQuickPurchaseBill = (payload: {
    purchaseInvoice: PurchaseInvoice;
    newBatches: InventoryBatch[];
    stockMovements: StockMovement[];
    inlineSupplier?: PrincipalCompany;
    inlineProducts?: ProductSKU[];
  }) => {
    const ops: Array<{ collectionName: string; docId: string; record: Record<string, unknown> }> = [];

    if (payload.inlineSupplier) {
      const sup = payload.inlineSupplier;
      setPrincipals((prev) => (prev.some((p) => p.id === sup.id) ? prev : [sup, ...prev]));
      ops.push({ collectionName: 'principals', docId: sup.id, record: sup as unknown as Record<string, unknown> });
    }
    if (payload.inlineProducts && payload.inlineProducts.length > 0) {
      const freshProds = payload.inlineProducts;
      setProducts((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        return [...freshProds.filter((p) => !ids.has(p.id)), ...prev];
      });
      for (const p of freshProds) {
        ops.push({ collectionName: 'products', docId: p.id, record: p as unknown as Record<string, unknown> });
        ops.push({ collectionName: 'product_catalog', docId: p.id, record: toProductCatalogItem(p) as unknown as Record<string, unknown> });
      }
    }

    setPurchaseInvoices((prev) => [payload.purchaseInvoice, ...prev]);
    setBatches((prev) => [...payload.newBatches, ...prev]);
    setStockMovements((prev) => [...payload.stockMovements, ...prev]);

    ops.push({
      collectionName: 'purchase_invoices',
      docId: payload.purchaseInvoice.id,
      record: payload.purchaseInvoice as unknown as Record<string, unknown>
    });
    for (const b of payload.newBatches) {
      ops.push({ collectionName: 'inventory_batches', docId: b.id, record: b as unknown as Record<string, unknown> });
      ops.push({ collectionName: 'stock_availability', docId: b.id, record: toStockAvailabilityItem(b) as unknown as Record<string, unknown> });
    }
    for (const m of payload.stockMovements) {
      ops.push({ collectionName: 'stock_movements', docId: m.id, record: m as unknown as Record<string, unknown> });
    }

    commitAtomic(ops);
    const allProdsForCheck = payload.inlineProducts ? [...payload.inlineProducts, ...products] : products;
    const healOffer = detectNegativeStockClearanceCandidates({
      newBatches: payload.newBatches,
      existingBatches: batches,
      products: allProdsForCheck,
      billNumber: payload.purchaseInvoice.supplierInvoiceNo
    });
    if (healOffer) setNegativeStockOffer(healOffer);

    pushAudit(
      'QUICK_PURCHASE_BILL_SAVED',
      'purchase_invoice',
      payload.purchaseInvoice.id,
      `Saved Quick Purchase Bill ${payload.purchaseInvoice.supplierInvoiceNo} (${formatINR(payload.purchaseInvoice.grandTotal)}, ${payload.newBatches.length} batch(es)) from ${payload.purchaseInvoice.principalName}`
    );
  };

  const handleStockAdjustment = (batchId: string, delta: number, reason: string) => {
    const existing = batches.find((b) => b.id === batchId);
    if (!existing) return;
    const updatedBatch: InventoryBatch = {
      ...existing,
      qtyAvailable: Math.max(0, existing.qtyAvailable + delta)
    };
    const actualDelta = updatedBatch.qtyAvailable - existing.qtyAvailable;
    const movement: StockMovement = {
      id: generateDocumentId('mov-adj'),
      skuId: updatedBatch.skuId,
      batchId: updatedBatch.id,
      warehouseId: updatedBatch.warehouseId,
      type: delta >= 0 ? 'ADJUSTMENT' : 'DAMAGE',
      quantityDelta: actualDelta,
      reason,
      createdBy: user.displayName,
      createdAt: new Date().toISOString()
    };
    setBatches((prev) => prev.map((b) => (b.id === batchId ? updatedBatch : b)));
    setStockMovements((prev) => [movement, ...prev]);
    commitAtomic([
      { collectionName: 'inventory_batches', docId: updatedBatch.id, record: updatedBatch as unknown as Record<string, unknown> },
      { collectionName: 'stock_availability', docId: updatedBatch.id, record: toStockAvailabilityItem(updatedBatch) as unknown as Record<string, unknown> },
      { collectionName: 'stock_movements', docId: movement.id, record: movement as unknown as Record<string, unknown> }
    ]);
    pushAudit(delta >= 0 ? 'STOCK_IN' : 'STOCK_ADJUST_OUT', 'inventory_batch', batchId, `${reason} (${actualDelta > 0 ? '+' : ''}${actualDelta} units)`);
  };

  const handleExecuteTransfer = (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[]
  ) => {
    setBatches(updatedBatches);
    setStockMovements((prev) => [...movements, ...prev]);
    syncMany('inventory_batches', changedBatches);
    syncMany('stock_availability', changedBatches.map(toStockAvailabilityItem));
    syncMany('stock_movements', movements);
    const outMov = movements[0];
    if (outMov) {
      pushAudit(
        'STOCK_TRANSFER',
        'stock_movement',
        outMov.id,
        `Transferred ${Math.abs(outMov.quantityDelta)} units from ${outMov.warehouseId} to ${outMov.targetWarehouseId}`
      );
    }
  };

  const handleSubmitStockAdjustmentRequest = (req: StockAdjustmentRequest) => {
    setStockAdjustments((prev) => [req, ...prev]);
    syncDoc('stock_adjustments', req);
    pushAudit('STOCK_ADJ_REQUESTED', 'stock_adjustment', req.id, `Requested adjustment for ${req.variances.length} batch(es): ${req.note}`);
  };

  const handleReviewStockAdjustmentRequest = (
    req: StockAdjustmentRequest,
    decision: 'APPROVED' | 'REJECTED',
    updatedBatches?: InventoryBatch[],
    changedBatches?: InventoryBatch[],
    movements?: StockMovement[]
  ) => {
    const reviewed: StockAdjustmentRequest = {
      ...req,
      status: decision,
      reviewedByName: user.displayName,
      reviewedAt: new Date().toISOString()
    };
    setStockAdjustments((prev) => prev.map((r) => (r.id === req.id ? reviewed : r)));

    if (decision === 'APPROVED' && updatedBatches && changedBatches && movements) {
      setBatches(updatedBatches);
      setStockMovements((prev) => [...movements, ...prev]);
      commitAtomic([
        { collectionName: 'stock_adjustments', docId: reviewed.id, record: reviewed as unknown as Record<string, unknown> },
        ...changedBatches.map((b) => ({
          collectionName: 'inventory_batches',
          docId: b.id,
          record: b as unknown as Record<string, unknown>
        })),
        ...changedBatches.map((b) => ({
          collectionName: 'stock_availability',
          docId: b.id,
          record: toStockAvailabilityItem(b) as unknown as Record<string, unknown>
        })),
        ...movements.map((m) => ({
          collectionName: 'stock_movements',
          docId: m.id,
          record: m as unknown as Record<string, unknown>
        }))
      ]);
    } else {
      syncDoc('stock_adjustments', reviewed);
    }
    pushAudit(`STOCK_ADJ_${decision}`, 'stock_adjustment', req.id, `${decision} stock adjustment request (${req.variances.length} batch(es))`);
  };

  const handleApplyAuditAdjustments = (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[],
    netVarianceValueINR: number
  ) => {
    setBatches(updatedBatches);
    setStockMovements((prev) => [...movements, ...prev]);
    syncMany('inventory_batches', changedBatches);
    syncMany('stock_availability', changedBatches.map(toStockAvailabilityItem));
    syncMany('stock_movements', movements);
    pushAudit(
      'PHYSICAL_STOCK_AUDIT',
      'inventory_batch',
      'cycle-count',
      `Reconciled ${changedBatches.length} batch(es); net cost impact ${formatINR(netVarianceValueINR)}`
    );
  };

  const handleUpdateBatchRack = (batchId: string, rackLocation: string) => {
    const existing = batches.find((b) => b.id === batchId);
    if (!existing) return;
    const updated: InventoryBatch = {
      ...existing,
      rackLocation: rackLocation || undefined
    };
    setBatches((prev) => prev.map((b) => (b.id === batchId ? updated : b)));
    commitAtomic([
      { collectionName: 'inventory_batches', docId: updated.id, record: updated as unknown as Record<string, unknown> },
      { collectionName: 'stock_availability', docId: updated.id, record: toStockAvailabilityItem(updated) as unknown as Record<string, unknown> }
    ]);
  };

  const handleConfirmClearNegativeStock = (offer: NegativeStockClearanceOffer) => {
    const res = applyNegativeStockClearance({
      offer,
      batches,
      exceptions,
      actorName: user.displayName,
      actorUid: user.uid
    });
    setBatches(res.updatedBatches);
    if (res.movements.length > 0) {
      setStockMovements((prev) => [...res.movements, ...prev]);
    }
    if (res.resolvedExceptions.length > 0) {
      setExceptions(res.updatedExceptions);
    }
    commitAtomic([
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
      ...res.resolvedExceptions.map((exc) => ({
        collectionName: 'exceptions',
        docId: exc.id,
        record: exc as unknown as Record<string, unknown>
      }))
    ]);
    pushAudit(
      'NEGATIVE_STOCK_SELF_HEALED',
      'inventory_batch',
      offer.billNumber,
      `Cleared ${res.clearedUnitsTotal} negative-stock unit(s) via Purchase Bill ${offer.billNumber} and resolved ${res.resolvedExceptions.length} exception(s)`
    );
    setNegativeStockOffer(null);
    setStatusBanner(
      `Cleared ${res.clearedUnitsTotal} negative-stock unit(s) from Bill ${offer.billNumber} and marked ${res.resolvedExceptions.length} exception(s) Resolved!`
    );
  };

  const handleSaveScheme = (sch: TradeScheme) => {
    setSchemes((prev) => {
      const exists = prev.some((x) => x.id === sch.id);
      return exists ? prev.map((x) => (x.id === sch.id ? sch : x)) : [sch, ...prev];
    });
    syncDoc('schemes', sch);
    pushAudit('SCHEME_SAVED', 'scheme', sch.id, `Saved trade scheme "${sch.name}" (${sch.active ? 'ACTIVE' : 'PAUSED'})`);
  };

  const handleSaveSalesOrder = (order: SalesOrder) => {
    setSalesOrders((prev) => {
      const exists = prev.some((x) => x.id === order.id);
      return exists ? prev.map((x) => (x.id === order.id ? order : x)) : [order, ...prev];
    });
    syncDoc('sales_orders', order);
    pushAudit('SALES_ORDER_UPDATED', 'sales_order', order.id, `Sales Order ${order.orderNumber} (${order.status}) — ${formatINR(order.estimatedTotal)}`);
  };

  const handleRecordExpense = (expense: OperatingExpense) => {
    setExpenses((prev) => [expense, ...prev]);
    syncDoc('expenses', expense);
    pushAudit('EXPENSE_RECORDED', 'expense', expense.id, `Recorded ${expense.voucherNumber}: ${expense.payeeName} (${formatINR(expense.amount)})`);
  };

  const handleSaveCustomReport = (report: CustomReportDefinition) => {
    setCustomReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
    syncDoc('custom_reports', report);
    pushAudit('CUSTOM_REPORT_SAVED', 'custom_report', report.id, `Saved custom report "${report.name}" (${report.source}, ${report.charts.length} chart(s))`);
  };

  const handleDeleteCustomReport = (report: CustomReportDefinition) => {
    setCustomReports((prev) => prev.filter((r) => r.id !== report.id));
    if (liveCloud) {
      void deleteFirestoreDoc(user.tenantId, 'custom_reports', report.id);
    }
    pushAudit('CUSTOM_REPORT_DELETED', 'custom_report', report.id, `Deleted custom report "${report.name}"`);
  };

  const handleSaveBeat = (beat: BeatPlan) => {
    setBeats((prev) => [beat, ...prev.filter((b) => b.id !== beat.id)]);
    syncDoc('beats', beat);
    const beatRetailerSet = new Set(beat.retailerIds);
    const updatedRetailers = retailers
      .filter((r) => beatRetailerSet.has(r.id) && r.assignedFosUid !== beat.assignedFosUid)
      .map((r) => ({ ...r, assignedFosUid: beat.assignedFosUid }));
    if (updatedRetailers.length > 0) {
      const updMap = new Map(updatedRetailers.map((r) => [r.id, r]));
      setRetailers((prev) => prev.map((r) => updMap.get(r.id) ?? r));
      updatedRetailers.forEach((r) => syncDoc('retailers', r));
    }
    pushAudit('BEAT_PLAN_SAVED', 'beat', beat.id, `Saved beat ${beat.name} (${beat.dayOfWeek}, ${beat.retailerIds.length} stops, FOS: ${beat.assignedFosName})`);
  };

  const handleDeleteBeat = (beat: BeatPlan) => {
    setBeats((prev) => prev.filter((b) => b.id !== beat.id));
    if (liveCloud) {
      void deleteFirestoreDoc(user.tenantId, 'beats', beat.id);
    }
    pushAudit('BEAT_PLAN_DELETED', 'beat', beat.id, `Deleted beat plan ${beat.name}`);
  };

  const handleSaveAttendance = (record: FosAttendanceRecord) => {
    setAttendance((prev) => [record, ...prev.filter((a) => a.id !== record.id)]);
    syncDoc('attendance', record);
    pushAudit('FOS_ATTENDANCE_SAVED', 'attendance', record.id, `${record.salespersonName} marked ${record.status} (${record.date})`);
  };

  const handleLogVisitAndUpdateRetailer = (visit: FieldVisit) => {
    syncDoc('visits', visit);
    const targetRetailer = retailers.find((r) => r.id === visit.retailerId);
    if (targetRetailer) {
      const updated = applyVisitToRetailer(targetRetailer, visit);
      if (updated.lastVisitDate !== targetRetailer.lastVisitDate || updated.lastOrderDate !== targetRetailer.lastOrderDate) {
        setRetailers((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        syncDoc('retailers', updated);
      }
    }
  };

  const handleSaveTarget = (target: SalesTarget) => {
    setTargets((prev) => [target, ...prev]);
    syncDoc('targets', target);
    pushAudit('SALES_TARGET_SAVED', 'target', target.id, `Set monthly target ${formatINR(target.targetAmount)} for ${target.salespersonName}`);
  };

  const handleAddManualJournal = (entry: JournalEntry) => {
    setManualJournals((prev) => [entry, ...prev]);
    syncDoc('journal_entries', entry);
    pushAudit(
      entry.sourceType === 'REVERSAL_JOURNAL' ? 'REVERSAL_JOURNAL_POSTED' : 'MANUAL_JOURNAL_POSTED',
      'journal_entry',
      entry.id,
      `Posted ${entry.voucherNumber} (${formatINR(entry.totalDebit)}): ${entry.narration}`
    );
  };

  const handleToggleBankCleared = (record: BankReconciliationRecord) => {
    setBankReconciliations((prev) => {
      const exists = prev.some((r) => r.id === record.id);
      return exists ? prev.map((r) => (r.id === record.id ? record : r)) : [record, ...prev];
    });
    syncDoc('bank_reconciliations', record);
    pushAudit('BANK_RECON_UPDATED', 'bank_reconciliation', record.id, `${record.voucherNumber} marked ${record.cleared ? 'CLEARED' : 'PENDING'}`);
  };

  const handleSaveRetailer = (r: Retailer) => {
    setRetailers((prev) => {
      const exists = prev.some((x) => x.id === r.id);
      return exists ? prev.map((x) => (x.id === r.id ? r : x)) : [r, ...prev];
    });
    syncDoc('retailers', r);
    pushAudit('RETAILER_SAVED', 'retailer', r.id, `Saved retailer ${r.name} (${r.territory})`);
    setStatusBanner(`Retailer "${r.name}" saved.`);
  };

  const handleSaveProduct = (p: ProductSKU) => {
    setProducts((prev) => {
      const exists = prev.some((x) => x.id === p.id);
      return exists ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev];
    });
    commitAtomic([
      { collectionName: 'products', docId: p.id, record: p as unknown as Record<string, unknown> },
      { collectionName: 'product_catalog', docId: p.id, record: toProductCatalogItem(p) as unknown as Record<string, unknown> }
    ]);
    pushAudit('PRODUCT_SAVED', 'product', p.id, `Saved SKU ${p.skuCode} — ${p.name}`);
    setStatusBanner(`Product SKU "${p.name}" saved.`);
  };

  const handleSavePrincipal = (pr: PrincipalCompany) => {
    setPrincipals((prev) => {
      const exists = prev.some((x) => x.id === pr.id);
      return exists ? prev.map((x) => (x.id === pr.id ? pr : x)) : [pr, ...prev];
    });
    syncDoc('principals', pr);
    pushAudit('PRINCIPAL_SAVED', 'principal', pr.id, `Saved principal ${pr.name} (${pr.gstin})`);
    setStatusBanner(`Principal "${pr.name}" saved.`);
  };

  const handleSaveBranch = (b: BranchWarehouse) => {
    const isNewBranch = !branches.some((x) => x.id === b.id);
    if (isNewBranch && !tenantAccess.canAddWarehouse && !isSuperAdmin) {
      setStatusBanner(
        `Warehouse limit reached (${liveTenantUsage.warehouses}/${tenantAccess.limits.maxWarehouses}). Upgrade your plan under Company & GST to add more branches.`
      );
      return;
    }
    setBranches((prev) => {
      const exists = prev.some((x) => x.id === b.id);
      return exists ? prev.map((x) => (x.id === b.id ? b : x)) : [b, ...prev];
    });
    syncDoc('branches', b);
    pushAudit('BRANCH_SAVED', 'branch', b.id, `Saved branch ${b.name} (${b.code})`);
    setStatusBanner(`Branch "${b.name}" saved.`);
  };

  const handleSaveCompanySettings = (next: CompanySettings) => {
    setCompanySettings(next);
    syncDoc('settings', next);
    pushAudit('COMPANY_SETTINGS_UPDATED', 'company_settings', 'company', `Updated Company Profile (${next.legalName}, State ${next.stateCode})`);
  };

  const handleBulkImportRetailers = (items: Retailer[]) => {
    setRetailers((prev) => [...items, ...prev]);
    syncMany('retailers', items);
    pushAudit('BULK_IMPORT_RETAILERS', 'retailer', 'csv-import', `Bulk imported ${items.length} retailer(s) via CSV`);
    setStatusBanner(`Imported ${items.length} retailer(s) from CSV and synced.`);
  };

  const handleBulkImportProducts = (items: ProductSKU[]) => {
    setProducts((prev) => [...items, ...prev]);
    syncMany('products', items);
    syncMany('product_catalog', items.map(toProductCatalogItem));
    pushAudit('BULK_IMPORT_PRODUCTS', 'product', 'csv-import', `Bulk imported ${items.length} product SKU(s) via CSV`);
    setStatusBanner(`Imported ${items.length} product SKU(s) from CSV and synced.`);
  };

  const handleBulkImportBatches = (items: InventoryBatch[]) => {
    setBatches((prev) => [...items, ...prev]);
    syncMany('inventory_batches', items);
    syncMany('stock_availability', items.map(toStockAvailabilityItem));
    pushAudit('BULK_IMPORT_BATCHES', 'inventory_batch', 'csv-import', `Bulk imported ${items.length} opening stock batch(es) via CSV`);
    setStatusBanner(`Imported ${items.length} opening stock batch(es) from CSV and synced.`);
  };

  const handleDeleteRetailer = (r: Retailer) => {
    if (!isOwnerLevelRole(user.role)) return;
    recordUndoableDeletion({
      tenantId: user.tenantId,
      entityKind: 'retailer',
      entityId: r.id,
      label: r.name,
      payload: r as unknown as Record<string, unknown>,
      deletedBy: user.displayName
    });
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    setDismissedUndoId(null);
    setRetailers((prev) => prev.filter((x) => x.id !== r.id));
    if (liveCloud) void deleteFirestoreDoc(user.tenantId, 'retailers', r.id);
    pushAudit('RETAILER_DELETED', 'retailer', r.id, `Deleted retailer ${r.name} (10-min undo available)`);
  };

  const handleDeleteProduct = (p: ProductSKU) => {
    if (!isOwnerLevelRole(user.role)) return;
    recordUndoableDeletion({
      tenantId: user.tenantId,
      entityKind: 'product',
      entityId: p.id,
      label: p.name,
      payload: p as unknown as Record<string, unknown>,
      deletedBy: user.displayName
    });
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    setDismissedUndoId(null);
    setProducts((prev) => prev.filter((x) => x.id !== p.id));
    if (liveCloud) {
      void deleteFirestoreDoc(user.tenantId, 'products', p.id);
      void deleteFirestoreDoc(user.tenantId, 'product_catalog', p.id);
    }
    pushAudit('PRODUCT_DELETED', 'product', p.id, `Deleted product ${p.name} (10-min undo available)`);
  };

  const handleDeleteBranch = (b: BranchWarehouse) => {
    if (!isOwnerLevelRole(user.role) || branches.length <= 1) return;
    recordUndoableDeletion({
      tenantId: user.tenantId,
      entityKind: 'branch',
      entityId: b.id,
      label: b.name,
      payload: b as unknown as Record<string, unknown>,
      deletedBy: user.displayName
    });
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    setDismissedUndoId(null);
    setBranches((prev) => prev.filter((x) => x.id !== b.id));
    if (liveCloud) void deleteFirestoreDoc(user.tenantId, 'branches', b.id);
    pushAudit('BRANCH_DELETED', 'branch', b.id, `Deleted branch ${b.name} (10-min undo available)`);
  };

  const handleDeletePrincipal = (pr: PrincipalCompany) => {
    if (!isOwnerLevelRole(user.role)) return;
    recordUndoableDeletion({
      tenantId: user.tenantId,
      entityKind: 'principal',
      entityId: pr.id,
      label: pr.name,
      payload: pr as unknown as Record<string, unknown>,
      deletedBy: user.displayName
    });
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    setDismissedUndoId(null);
    setPrincipals((prev) => prev.filter((x) => x.id !== pr.id));
    if (liveCloud) void deleteFirestoreDoc(user.tenantId, 'principals', pr.id);
    pushAudit('PRINCIPAL_DELETED', 'principal', pr.id, `Deleted principal ${pr.name} (10-min undo available)`);
  };

  const handleUndoDeletion = (undoId: string) => {
    const restored = consumeUndoDeletion(user.tenantId, undoId);
    setRecentDeletions(getActiveUndoDeletions(user.tenantId));
    if (!restored) {
      setStatusBanner('Undo window (10 minutes) has expired for this deletion.');
      return;
    }
    if (restored.entityKind === 'retailer') {
      const rec = restored.payload as unknown as Retailer;
      setRetailers((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
      syncDoc('retailers', rec);
    } else if (restored.entityKind === 'product') {
      const rec = restored.payload as unknown as ProductSKU;
      setProducts((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
      commitAtomic([
        { collectionName: 'products', docId: rec.id, record: rec as unknown as Record<string, unknown> },
        { collectionName: 'product_catalog', docId: rec.id, record: toProductCatalogItem(rec) as unknown as Record<string, unknown> }
      ]);
    } else if (restored.entityKind === 'branch') {
      const rec = restored.payload as unknown as BranchWarehouse;
      setBranches((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
      syncDoc('branches', rec);
    } else if (restored.entityKind === 'principal') {
      const rec = restored.payload as unknown as PrincipalCompany;
      setPrincipals((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
      syncDoc('principals', rec);
    }
    pushAudit('ENTITY_DELETE_UNDONE', restored.entityKind, restored.entityId, `Restored deleted ${restored.entityKind}: ${restored.label}`);
    setStatusBanner(`Restored ${restored.entityKind} "${restored.label}" cleanly.`);
  };

  return {
    handleConfirmGrn,
    handleSavePO,
    handleCreateDebitNote,
    handleRecordSupplierPayment,
    handleCreateDirectPurchaseBill,
    handleSaveQuickPurchaseBill,
    handleStockAdjustment,
    handleExecuteTransfer,
    handleSubmitStockAdjustmentRequest,
    handleReviewStockAdjustmentRequest,
    handleApplyAuditAdjustments,
    handleUpdateBatchRack,
    handleConfirmClearNegativeStock,
    handleSaveScheme,
    handleSaveSalesOrder,
    handleRecordExpense,
    handleSaveCustomReport,
    handleDeleteCustomReport,
    handleSaveBeat,
    handleDeleteBeat,
    handleSaveAttendance,
    handleLogVisitAndUpdateRetailer,
    handleSaveTarget,
    handleAddManualJournal,
    handleToggleBankCleared,
    handleSaveRetailer,
    handleSaveProduct,
    handleSavePrincipal,
    handleSaveBranch,
    handleSaveCompanySettings,
    handleBulkImportRetailers,
    handleBulkImportProducts,
    handleBulkImportBatches,
    handleDeleteRetailer,
    handleDeleteProduct,
    handleDeleteBranch,
    handleDeletePrincipal,
    handleUndoDeletion
  };
}
