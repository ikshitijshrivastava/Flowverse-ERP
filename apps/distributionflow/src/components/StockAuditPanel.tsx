import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  AlertTriangle, Bell, CheckCircle2, ClipboardCheck, Clock, Layers, Package,
  ScanBarcode, Search, XCircle
} from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  ExceptionPolicyMap,
  ExceptionRecord,
  InventoryBatch,
  PhysicalCountReason,
  ProductSKU,
  StockAdjustmentRequest,
  StockMovement,
  UserProfile
} from '../types/domain';
import {
  applyStockAuditAdjustments,
  computeStockAuditVariances,
  computeWarehouseValuation
} from '../lib/cashbookAndStockAuditEngine';
import { formatINR } from '../lib/indianFormat';
import { t } from '../lib/i18n';
import { formatStockWithConversion } from '../lib/unitConversionEngine';
import { hasPermission } from '../lib/rbac';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  DetectedExceptionPrompt,
  evaluateExceptionAccess
} from '../lib/exceptionEngine';
import {
  buildRackGroups,
  computeSingleBatchPhysicalAdjustment,
  getPhysicalCountReasonMeta,
  getWeeklyStockCountReminder,
  PHYSICAL_COUNT_REASON_LABELS,
  PHYSICAL_COUNT_REASONS,
  recordPhysicalStockCountCompleted,
  resolveBatchRackLocation,
  snoozeWeeklyStockCountReminder
} from '../lib/physicalCountEngine';
import { NumericInput } from './NumericInput';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { VoiceSearchButton } from './VoiceSearchButton';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  stockAdjustments?: StockAdjustmentRequest[];
  exceptionPolicies?: ExceptionPolicyMap;
  onSubmitAdjustmentRequest?: (req: StockAdjustmentRequest) => void;
  onReviewAdjustmentRequest?: (
    req: StockAdjustmentRequest,
    decision: 'APPROVED' | 'REJECTED',
    updatedBatches?: InventoryBatch[],
    changedBatches?: InventoryBatch[],
    movements?: StockMovement[]
  ) => void;
  onApplyAuditAdjustments: (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[],
    netVarianceValueINR: number
  ) => void;
  onUpdateBatchRack?: (batchId: string, rackLocation: string) => void;
  onRecordException?: (record: ExceptionRecord) => void;
  onNotify: (msg: string) => void;
}

interface PendingTabletAdjustment {
  batch: InventoryBatch;
  product: ProductSKU | undefined;
  countedQty: number;
  reasonCode: PhysicalCountReason;
  prompt: DetectedExceptionPrompt;
  initialReasonText: string;
}

export const StockAuditPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  branches,
  products,
  batches,
  stockAdjustments = [],
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onSubmitAdjustmentRequest,
  onReviewAdjustmentRequest,
  onApplyAuditAdjustments,
  onUpdateBatchRack,
  onRecordException,
  onNotify
}) => {
  const [viewMode, setViewMode] = useState<'TABLET_COUNT' | 'BULK_SHEET'>('TABLET_COUNT');
  const [warehouseFilter, setWarehouseFilter] = useState<string>('ALL');
  const [countByRack, setCountByRack] = useState<boolean>(false);
  const [selectedRack, setSelectedRack] = useState<string>('ALL');
  const [itemSearch, setItemSearch] = useState<string>('');
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const [confirmPostAudit, setConfirmPostAudit] = useState<boolean>(false);

  const [physicalCounts, setPhysicalCounts] = useState<Record<string, number>>({});
  const [rowReasons, setRowReasons] = useState<Record<string, PhysicalCountReason>>({});
  const [editingRackBatchId, setEditingRackBatchId] = useState<string | null>(null);
  const [rackInputVal, setRackInputVal] = useState<string>('');
  const [auditNote, setAuditNote] = useState<string>('Monthly Physical Cycle Count');

  const [reminderTick, setReminderTick] = useState<number>(0);
  const weeklyReminder = getWeeklyStockCountReminder(user.tenantId);

  const [pendingAdjustment, setPendingAdjustment] = useState<PendingTabletAdjustment | null>(null);

  const canAuditStock = hasPermission(user, 'adjust_stock');
  const canApproveAdjustment = hasPermission(user, 'approve_stock_adjustment');
  const isOwner = user.role === 'distributor_owner' || user.role === 'owner_accountant';

  const valuation = computeWarehouseValuation(batches, warehouseFilter);
  const visibleBatches = batches.filter(
    (b) => warehouseFilter === 'ALL' || b.warehouseId === warehouseFilter
  );
  const rackGroups = buildRackGroups(batches, products, warehouseFilter);

  const tabletFilteredBatches = visibleBatches.filter((b) => {
    const sku = products.find((p) => p.id === b.skuId);
    if (countByRack && selectedRack !== 'ALL') {
      const rack = resolveBatchRackLocation(b, sku);
      if (rack !== selectedRack) return false;
    }
    if (itemSearch.trim()) {
      const q = itemSearch.trim().toLowerCase();
      const hay = `${sku?.name ?? ''} ${sku?.skuCode ?? ''} ${sku?.barcode ?? ''} ${b.batchNumber} ${resolveBatchRackLocation(b, sku)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const { variances, netVarianceUnits, netVarianceValueINR } = computeStockAuditVariances(
    visibleBatches,
    products,
    physicalCounts
  );

  const handleTriggerSingleAdjust = (batch: InventoryBatch) => {
    const countedQty = physicalCounts[batch.id];
    if (typeof countedQty !== 'number' || countedQty === batch.qtyAvailable) return;

    const sku = products.find((p) => p.id === batch.skuId);
    const reasonCode = rowReasons[batch.id] ?? 'COUNTING_ERROR';
    const meta = getPhysicalCountReasonMeta(reasonCode);
    const diff = countedQty - batch.qtyAvailable;

    const prompt: DetectedExceptionPrompt = {
      type: 'NEGATIVE_STOCK',
      title: `Physical Stock Count Adjustment (${meta.label})`,
      problemSummary: `${sku?.name ?? batch.skuId} (Batch ${batch.batchNumber}): System Qty is ${batch.qtyAvailable}, Physical Count is ${countedQty} (Difference: ${diff > 0 ? `+${diff}` : diff} units).`,
      entityType: 'inventory_batch',
      entityId: batch.id,
      entityReference: `${sku?.name ?? batch.skuId} • Batch ${batch.batchNumber}`,
      amountINR: Math.abs(diff * batch.purchasePrice)
    };

    setPendingAdjustment({
      batch,
      product: sku,
      countedQty,
      reasonCode,
      prompt,
      initialReasonText: meta.quickReasonText
    });
  };

  const handleSubmitSingleForOwnerApproval = (reasonText: string) => {
    if (!pendingAdjustment) return;
    const { batch, product, countedQty, reasonCode, prompt } = pendingAdjustment;
    const adj = computeSingleBatchPhysicalAdjustment({
      batch,
      product,
      countedQty,
      reasonCode,
      reasonText,
      actorName: user.displayName
    });
    const decision = evaluateExceptionAccess(user.role, prompt.type, {
      ...exceptionPolicies,
      [prompt.type]: 'NEEDS_APPROVAL'
    });
    const { record } = buildExceptionRecordAndFlag({
      prompt,
      reason: reasonText,
      user,
      decision
    });
    onRecordException?.(record);

    if (onSubmitAdjustmentRequest) {
      const req: StockAdjustmentRequest = {
        id: generateDocumentId('sadj'),
        warehouseId: batch.warehouseId,
        requestedByUid: user.uid,
        requestedByName: user.displayName,
        requestedAt: new Date().toISOString(),
        note: `${getPhysicalCountReasonMeta(reasonCode).label}: ${reasonText}`,
        status: 'PENDING',
        variances: [adj.auditVariance],
        netVarianceUnits: adj.varianceUnits,
        netVarianceValueINR: adj.varianceValueINR
      };
      onSubmitAdjustmentRequest(req);
    }

    recordPhysicalStockCountCompleted(user.tenantId);
    setReminderTick((t) => t + 1);
    setPhysicalCounts((prev) => {
      const next = { ...prev };
      delete next[batch.id];
      return next;
    });
    setPendingAdjustment(null);
    onNotify(`Routed physical count adjustment for ${product?.name ?? batch.skuId} to Owner for 1-tap approval.`);
  };

  const handleConfirmSingleException = (reasonText: string) => {
    if (!pendingAdjustment) return;
    const { batch, product, countedQty, reasonCode, prompt } = pendingAdjustment;
    const decision = evaluateExceptionAccess(user.role, prompt.type, exceptionPolicies);

    if (!isOwner) {
      handleSubmitSingleForOwnerApproval(reasonText);
      return;
    }

    const adj = computeSingleBatchPhysicalAdjustment({
      batch,
      product,
      countedQty,
      reasonCode,
      reasonText,
      actorName: user.displayName
    });

    const { record } = buildExceptionRecordAndFlag({
      prompt,
      reason: reasonText,
      user,
      decision
    });
    onRecordException?.(record);

    const updatedBatches = batches.map((b) => (b.id === batch.id ? adj.updatedBatch : b));
    onApplyAuditAdjustments(updatedBatches, [adj.updatedBatch], [adj.movement], adj.varianceValueINR);
    recordPhysicalStockCountCompleted(user.tenantId);
    setReminderTick((t) => t + 1);

    setPhysicalCounts((prev) => {
      const next = { ...prev };
      delete next[batch.id];
      return next;
    });
    setPendingAdjustment(null);
    onNotify(
      `Adjusted ${product?.name ?? batch.skuId} (${adj.varianceUnits > 0 ? `+${adj.varianceUnits}` : adj.varianceUnits} units, ${getPhysicalCountReasonMeta(reasonCode).label}). Logged in Exceptions Register.`
    );
  };

  const handleSubmitOrPost = () => {
    if (variances.length === 0) return;

    if (!canApproveAdjustment && onSubmitAdjustmentRequest) {
      const req: StockAdjustmentRequest = {
        id: generateDocumentId('sadj'),
        warehouseId: warehouseFilter,
        requestedByUid: user.uid,
        requestedByName: user.displayName,
        requestedAt: new Date().toISOString(),
        note: auditNote.trim() || 'Physical cycle count variance',
        status: 'PENDING',
        variances,
        netVarianceUnits,
        netVarianceValueINR
      };
      onSubmitAdjustmentRequest(req);
      recordPhysicalStockCountCompleted(user.tenantId);
      setReminderTick((t) => t + 1);
      setPhysicalCounts({});
      onNotify(`Submitted Stock Adjustment Request ${req.id} (${variances.length} batch(es)) for Owner/Accountant approval.`);
      return;
    }

    if (!canAuditStock && !canApproveAdjustment) return;
    setConfirmPostAudit(true);
  };

  const executeConfirmedPostAudit = () => {
    setConfirmPostAudit(false);
    const { updatedBatches, changedBatches, movements } = applyStockAuditAdjustments(
      batches,
      variances,
      user.displayName,
      auditNote.trim() || 'Physical Stock Audit'
    );
    onApplyAuditAdjustments(updatedBatches, changedBatches, movements, netVarianceValueINR);
    recordPhysicalStockCountCompleted(user.tenantId);
    setReminderTick((t) => t + 1);
    setPhysicalCounts({});
    onNotify(
      `Posted physical stock audit for ${variances.length} batch(es). Net variance: ${netVarianceUnits > 0 ? '+' : ''}${netVarianceUnits} units (${formatINR(netVarianceValueINR)}).`
    );
  };

  const handleReviewRequest = (req: StockAdjustmentRequest, decision: 'APPROVED' | 'REJECTED') => {
    if (!canApproveAdjustment || !onReviewAdjustmentRequest) return;
    if (decision === 'APPROVED') {
      const { updatedBatches, changedBatches, movements } = applyStockAuditAdjustments(
        batches,
        req.variances,
        `${user.displayName} (Approved req by ${req.requestedByName})`,
        req.note
      );
      onReviewAdjustmentRequest(req, 'APPROVED', updatedBatches, changedBatches, movements);
      onNotify(`Approved Stock Adjustment ${req.id} and reconciled ${req.variances.length} batch(es).`);
    } else {
      onReviewAdjustmentRequest(req, 'REJECTED');
      onNotify(`Rejected Stock Adjustment ${req.id}. Inventory batches remain unchanged.`);
    }
  };

  const pendingRequests = stockAdjustments.filter((r) => r.status === 'PENDING');
  void reminderTick;

  return (
    <div className="space-y-5 text-xs">
      <div
        data-testid="weekly-stock-count-banner"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
          weeklyReminder.isDue
            ? 'border-amber-200 bg-amber-50 text-amber-950'
            : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Bell className={`h-4 w-4 shrink-0 ${weeklyReminder.isDue ? 'text-amber-600' : 'text-emerald-600'}`} />
          <div>
            <p className="font-bold">{t(lang, 'pscWeeklyReminder')}</p>
            <p className="text-[11px] opacity-90">{weeklyReminder.message}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {weeklyReminder.isDue && (
            <button
              type="button"
              onClick={() => {
                const until = snoozeWeeklyStockCountReminder(user.tenantId, 7);
                setReminderTick((t) => t + 1);
                onNotify(`Snoozed weekly stock count reminder until ${until}.`);
              }}
              className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
            >
              {t(lang, 'pscRemindNextWeek')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              recordPhysicalStockCountCompleted(user.tenantId);
              setReminderTick((t) => t + 1);
              onNotify('Marked this week’s physical stock count complete!');
            }}
            className="rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
          >
            {t(lang, 'pscMarkDone')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-slate-500">Total Stock Units</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{valuation.totalUnits.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-4 shadow-sm">
          <p className="text-indigo-700">Cost Valuation</p>
          <p className="mt-1 text-xl font-bold text-indigo-900">{formatINR(valuation.purchaseCostValue)}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 shadow-sm">
          <p className="text-emerald-700">Active Racks</p>
          <p className="mt-1 text-xl font-bold text-emerald-900">{rackGroups.length}</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="text-amber-800">Pending Approvals</p>
          <p className="mt-1 text-xl font-bold text-amber-900">{pendingRequests.length}</p>
        </div>
      </div>

      {pendingRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <Clock className="h-4 w-4" /> Pending Stock Count Adjustments ({pendingRequests.length})
          </h3>
          {pendingRequests.map((req) => (
            <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5">
              <div>
                <p className="font-bold text-slate-900">
                  {req.requestedByName} • {req.variances.length} batch(es) ({req.netVarianceUnits > 0 ? `+${req.netVarianceUnits}` : req.netVarianceUnits} units, {formatINR(req.netVarianceValueINR)})
                </p>
                <p className="text-[11px] text-slate-600">{req.note}</p>
              </div>
              {canApproveAdjustment && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(req, 'APPROVED')}
                    className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve (1-Tap)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(req, 'REJECTED')}
                    className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 font-bold text-white hover:bg-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setViewMode('TABLET_COUNT')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold ${
                viewMode === 'TABLET_COUNT'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" /> {t(lang, 'pscTitle')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('BULK_SHEET')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold ${
                viewMode === 'BULK_SHEET'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Package className="h-4 w-4" /> {t(lang, 'pscBulkSheet')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Warehouse"
              value={warehouseFilter}
              onChange={(e) => {
                setWarehouseFilter(e.target.value);
                setSelectedRack('ALL');
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 font-medium"
            >
              <option value="ALL">All Warehouses</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </select>
            {viewMode === 'TABLET_COUNT' && (
              <button
                type="button"
                data-testid="toggle-count-by-rack-btn"
                onClick={() => {
                  setCountByRack((v) => !v);
                  setSelectedRack('ALL');
                }}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold transition ${
                  countByRack
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Layers className="h-3.5 w-3.5" /> {countByRack ? `${t(lang, 'pscCountByRack')}: ON` : t(lang, 'pscCountByRack')}
              </button>
            )}
          </div>
        </div>

        {viewMode === 'TABLET_COUNT' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search stock item to count"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Search item name, SKU, barcode, batch, or rack..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs"
                />
              </div>
              <VoiceSearchButton
                lang={lang}
                testId="stock-audit-voice-btn"
                ariaLabel="Voice search stock item"
                onResult={setItemSearch}
                onError={onNotify}
              />
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 font-semibold text-white hover:bg-slate-800"
              >
                <ScanBarcode className="h-4 w-4" /> Scan
              </button>
            </div>

            {countByRack && (
              <div
                data-testid="rack-filter-strip"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
              >
                <span className="mr-1 font-bold text-indigo-900">Racks:</span>
                <button
                  type="button"
                  onClick={() => setSelectedRack('ALL')}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    selectedRack === 'ALL' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-indigo-100'
                  }`}
                >
                  All ({visibleBatches.length})
                </button>
                {rackGroups.map((rg) => (
                  <button
                    key={rg.rackName}
                    type="button"
                    onClick={() => setSelectedRack(rg.rackName)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      selectedRack === rg.rackName
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 hover:bg-indigo-100'
                    }`}
                  >
                    {rg.rackName} ({rg.batches.length})
                  </button>
                ))}
              </div>
            )}

            {tabletFilteredBatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
                No warehouse batches match your search or rack filter.
              </div>
            ) : (
              <div className="space-y-3">
                {tabletFilteredBatches.map((b) => {
                  const sku = products.find((p) => p.id === b.skuId);
                  const rack = resolveBatchRackLocation(b, sku);
                  const countedVal = physicalCounts[b.id] ?? b.qtyAvailable;
                  const diff = countedVal - b.qtyAvailable;
                  const hasDiff = typeof physicalCounts[b.id] === 'number' && diff !== 0;
                  const chosenReason = rowReasons[b.id] ?? 'COUNTING_ERROR';

                  return (
                    <div
                      key={b.id}
                      data-testid={`physical-count-card-${b.id}`}
                      className={`rounded-xl border p-4 space-y-3 transition ${
                        hasDiff ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{sku?.name ?? b.skuId}</p>
                          <p className="text-[11px] text-slate-500">
                            Batch <strong>{b.batchNumber}</strong> • Exp {b.expiryDate} • Rack:{' '}
                            <strong className="text-indigo-700">{rack}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {onUpdateBatchRack && editingRackBatchId !== b.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRackBatchId(b.id);
                                setRackInputVal(b.rackLocation || sku?.rackLocation || '');
                              }}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              Set Rack
                            </button>
                          )}
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-800">
                            System: {sku ? formatStockWithConversion(b.qtyAvailable, sku) : b.qtyAvailable}
                          </span>
                        </div>
                      </div>

                      {editingRackBatchId === b.id && onUpdateBatchRack && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={rackInputVal}
                            onChange={(e) => setRackInputVal(e.target.value)}
                            placeholder="e.g. Rack A1, Bay 2"
                            className="flex-1 rounded-lg border border-indigo-300 px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateBatchRack(b.id, rackInputVal.trim());
                              setEditingRackBatchId(null);
                              onNotify(`Updated rack location for batch ${b.batchNumber}.`);
                            }}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white"
                          >
                            Save Rack
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRackBatchId(null)}
                            className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-4 items-end">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Counted Quantity
                          </label>
                          <NumericInput
                            min={0}
                            value={countedVal}
                            onChange={(val) => setPhysicalCounts((prev) => ({ ...prev, [b.id]: val }))}
                            ariaLabel={`Counted quantity for ${sku?.name ?? b.batchNumber}`}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">Difference</label>
                          <div
                            data-testid={`physical-diff-${b.id}`}
                            className={`rounded-xl px-3 py-2 text-sm font-bold ${
                              diff === 0
                                ? 'bg-slate-100 text-slate-500'
                                : diff > 0
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {diff === 0 ? '0 (Matched)' : `${diff > 0 ? `+${diff}` : diff} (${formatINR(diff * b.purchasePrice)})`}
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Adjustment Reason
                          </label>
                          <select
                            aria-label={`Adjustment reason for ${sku?.name ?? b.batchNumber}`}
                            value={chosenReason}
                            onChange={(e) =>
                              setRowReasons((prev) => ({
                                ...prev,
                                [b.id]: e.target.value as PhysicalCountReason
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                          >
                            {PHYSICAL_COUNT_REASONS.map((r) => (
                              <option key={r.code} value={r.code}>{r.label}</option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          data-testid={`adjust-batch-btn-${b.id}`}
                          disabled={!hasDiff || (!canAuditStock && !canApproveAdjustment)}
                          onClick={() => handleTriggerSingleAdjust(b)}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
                        >
                          <AlertTriangle className="h-4 w-4" /> {t(lang, 'pscAdjustBtn')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="Cycle Count Note"
                className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2"
              />
              <button
                type="button"
                disabled={variances.length === 0}
                onClick={handleSubmitOrPost}
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                {canApproveAdjustment
                  ? `Post Bulk Audit (${variances.length})`
                  : `Submit for Owner Approval (${variances.length})`}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Product &amp; Batch</th>
                    <th className="py-2 pr-3">Rack</th>
                    <th className="py-2 pr-3 text-right">System Qty</th>
                    <th className="py-2 pr-3 text-right">Physical Count</th>
                    <th className="py-2 text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleBatches.map((b) => {
                    const sku = products.find((p) => p.id === b.skuId);
                    const phys = physicalCounts[b.id] ?? b.qtyAvailable;
                    const diff = phys - b.qtyAvailable;
                    return (
                      <tr key={b.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {sku?.name ?? b.skuId} <span className="text-slate-400">({b.batchNumber})</span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{resolveBatchRackLocation(b, sku)}</td>
                        <td className="py-2.5 pr-3 text-right font-semibold">{b.qtyAvailable}</td>
                        <td className="py-2.5 pr-3 text-right">
                          <NumericInput
                            min={0}
                            value={phys}
                            onChange={(v) => setPhysicalCounts((prev) => ({ ...prev, [b.id]: v }))}
                            className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right font-bold"
                          />
                        </td>
                        <td className={`py-2.5 text-right font-bold ${diff === 0 ? 'text-slate-400' : diff > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {diff === 0 ? '0' : `${diff > 0 ? `+${diff}` : diff}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ExceptionOverrideDialog
        prompt={pendingAdjustment?.prompt ?? null}
        user={user}
        policies={
          isOwner
            ? exceptionPolicies
            : { ...exceptionPolicies, NEGATIVE_STOCK: 'NEEDS_APPROVAL' }
        }
        initialReason={pendingAdjustment?.initialReasonText}
        customQuickReasons={PHYSICAL_COUNT_REASON_LABELS}
        onConfirmProceed={handleConfirmSingleException}
        onSubmitForApproval={handleSubmitSingleForOwnerApproval}
        onClose={() => setPendingAdjustment(null)}
      />

      {confirmPostAudit && (
        <div role="dialog" aria-modal="true" data-testid="stock-audit-confirm-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-slate-900">Post Stock Adjustment?</h3>
            <p className="text-sm text-slate-700">
              Update <strong>{variances.length}</strong> batch(es) with net variance <strong>{netVarianceUnits > 0 ? '+' : ''}{netVarianceUnits} units</strong> (Cost impact: <strong>{formatINR(netVarianceValueINR)}</strong>). Every change is recorded in the Stock Ledger.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPostAudit(false)}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="stock-audit-confirm-btn"
                onClick={executeConfirmedPostAudit}
                className="min-h-[48px] rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white"
              >
                Confirm &amp; Post
              </button>
            </div>
          </div>
        </div>
      )}

      {showScanner && (
        <BarcodeScannerModal
          onDetected={(code) => {
            setShowScanner(false);
            setItemSearch(code);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
