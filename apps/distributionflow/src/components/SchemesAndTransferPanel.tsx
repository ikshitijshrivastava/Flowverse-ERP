import React, { useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { Percent, ArrowRightLeft, Plus, ToggleLeft, ToggleRight, History } from 'lucide-react';
import {
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  SchemeType,
  StockMovement,
  TradeScheme,
  UserProfile
} from '../types/domain';
import { executeWarehouseTransfer } from '../lib/enterpriseOpsEngine';
import { hasPermission } from '../lib/rbac';
import { NumericInput } from './NumericInput';
import { formatHistoryWindowLabel, formatLoadOlderButtonLabel } from '../lib/sparkQuotaEngine';

interface Props {
  user: UserProfile;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  stockMovements: StockMovement[];
  onSaveScheme: (scheme: TradeScheme) => void;
  onExecuteTransfer: (
    updatedBatches: InventoryBatch[],
    changedBatches: InventoryBatch[],
    movements: StockMovement[]
  ) => void;
  historyWindowDays?: number | null;
  onLoadOlderHistory?: () => void;
  onNotify: (msg: string) => void;
}

export const SchemesAndTransferPanel: React.FC<Props> = ({
  user,
  branches,
  products,
  batches,
  schemes,
  stockMovements,
  onSaveScheme,
  onExecuteTransfer,
  historyWindowDays = 90,
  onLoadOlderHistory,
  onNotify
}) => {
  // Trade Scheme Form State
  const [schemeName, setSchemeName] = useState('');
  const [schemeSkuId, setSchemeSkuId] = useState(products[0]?.id ?? '');
  const [schemeType, setSchemeType] = useState<SchemeType>('SLAB_DISCOUNT');
  const [minQty, setMinQty] = useState<number>(10);
  const [discountPercent, setDiscountPercent] = useState<number>(5);
  const [freeQty, setFreeQty] = useState<number>(1);

  // Stock Transfer Form State
  const availableBatches = batches.filter((b) => b.qtyAvailable > 0);
  const [sourceBatchId, setSourceBatchId] = useState(availableBatches[0]?.id ?? '');
  const [targetWarehouseId, setTargetWarehouseId] = useState(branches[1]?.id ?? branches[0]?.id ?? '');
  const [transferQty, setTransferQty] = useState<number>(10);
  const [transferReason, setTransferReason] = useState('Depot stock balancing');

  const canManageSchemes = hasPermission(user, 'manage_products');
  const canTransferStock = hasPermission(user, 'adjust_stock');

  const handleCreateScheme = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSkuId = schemeSkuId || products[0]?.id;
    if (!targetSkuId || !schemeName.trim()) {
      onNotify('Enter a scheme name and ensure at least one Product SKU exists.');
      return;
    }

    const newScheme: TradeScheme = {
      id: generateDocumentId('sch'),
      name: schemeName.trim(),
      skuId: targetSkuId,
      type: schemeType,
      minQty: Math.max(1, minQty),
      discountPercent: schemeType === 'SLAB_DISCOUNT' ? Math.max(1, Math.min(50, discountPercent)) : undefined,
      freeQty: schemeType === 'FREE_QTY' ? Math.max(1, freeQty) : undefined,
      active: true
    };

    onSaveScheme(newScheme);
    setSchemeName('');
    onNotify(`Trade Scheme "${newScheme.name}" created and live in GST Billing.`);
  };

  const handleToggleScheme = (scheme: TradeScheme) => {
    const updated: TradeScheme = { ...scheme, active: !scheme.active };
    onSaveScheme(updated);
    onNotify(`Scheme "${scheme.name}" ${updated.active ? 'activated' : 'paused'}.`);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBatchId = sourceBatchId || availableBatches[0]?.id;
    const activeTargetWh = targetWarehouseId || branches[1]?.id || branches[0]?.id;
    if (!activeBatchId || !activeTargetWh) {
      onNotify('Select a valid source batch and target warehouse.');
      return;
    }

    const res = executeWarehouseTransfer(
      batches,
      activeBatchId,
      activeTargetWh,
      transferQty,
      user.displayName,
      transferReason.trim() || 'Inter-warehouse transfer'
    );

    if (!res.ok) {
      onNotify(res.error || 'Stock transfer failed.');
      return;
    }

    onExecuteTransfer(res.updatedBatches, res.changedBatches, res.movements);
    onNotify(`Transferred ${transferQty} units to ${branches.find((b) => b.id === activeTargetWh)?.name ?? activeTargetWh}.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Trade Schemes Manager */}
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Trade Schemes Manager</h2>
              <p className="text-xs text-slate-500">
                Active Slab Discounts &amp; Free-Qty offers auto-apply inside GST Billing.
              </p>
            </div>
          </div>

          {canManageSchemes && products.length > 0 && (
            <form onSubmit={handleCreateScheme} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs">
              <p className="font-semibold text-slate-700">Create New Trade Scheme</p>
              <input
                required
                value={schemeName}
                onChange={(e) => setSchemeName(e.target.value)}
                placeholder="Scheme Name (e.g. Festive Buy 20 Get 2 Free)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={schemeSkuId || products[0]?.id || ''}
                  onChange={(e) => setSchemeSkuId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <select
                  value={schemeType}
                  onChange={(e) => setSchemeType(e.target.value as SchemeType)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-medium"
                >
                  <option value="SLAB_DISCOUNT">Slab Discount (%)</option>
                  <option value="FREE_QTY">Free Quantity (Buy X Get Y)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500">Min Order Qty</label>
                  <NumericInput
                    min={1}
                    value={minQty}
                    onChange={setMinQty}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                  />
                </div>
                {schemeType === 'SLAB_DISCOUNT' ? (
                  <div>
                    <label className="text-[10px] text-slate-500">Discount %</label>
                    <NumericInput
                      min={1}
                      max={50}
                      allowDecimal
                      value={discountPercent}
                      onChange={setDiscountPercent}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-[10px] text-slate-500">Free Units</label>
                    <NumericInput
                      min={1}
                      value={freeQty}
                      onChange={setFreeQty}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                    />
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add Trade Scheme
              </button>
            </form>
          )}

          <div className="space-y-2">
            {schemes.length === 0 ? (
              <p className="text-xs text-slate-500">No trade schemes configured yet.</p>
            ) : (
              schemes.map((sch) => {
                const sku = products.find((p) => p.id === sch.skuId);
                return (
                  <div key={sch.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{sch.name}</p>
                      <p className="text-slate-500">
                        {sku?.name ?? sch.skuId} • Min Qty: <strong>{sch.minQty}</strong> •{' '}
                        {sch.type === 'SLAB_DISCOUNT'
                          ? `${sch.discountPercent ?? 0}% Slab Off`
                          : `+${sch.freeQty ?? 0} Free Units`}
                      </p>
                    </div>
                    {canManageSchemes ? (
                      <button
                        onClick={() => handleToggleScheme(sch)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                          sch.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {sch.active ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                        {sch.active ? 'Active' : 'Paused'}
                      </button>
                    ) : (
                      <span className="font-semibold text-slate-500">{sch.active ? 'Active' : 'Paused'}</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Inter-Warehouse FEFO Batch Transfer */}
        <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Inter-Warehouse Stock Transfer</h2>
              <p className="text-xs text-slate-500">
                Move tracked FEFO batches between branches/depots with dual movement audit trails.
              </p>
            </div>
          </div>

          {!canTransferStock ? (
            <p className="text-xs text-rose-600">
              Stock Transfers require Owner or Warehouse Manager permissions.
            </p>
          ) : branches.length < 2 ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              Add at least 2 Branches/Warehouses in <strong>Masters</strong> to enable inter-warehouse transfers.
            </p>
          ) : availableBatches.length === 0 ? (
            <p className="text-xs text-slate-500">No positive stock batches available to transfer.</p>
          ) : (
            <form onSubmit={handleTransferSubmit} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">Source Batch (Warehouse • Qty • Expiry)</label>
                <select
                  value={sourceBatchId || availableBatches[0]?.id || ''}
                  onChange={(e) => setSourceBatchId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                >
                  {availableBatches.map((b) => {
                    const sku = products.find((p) => p.id === b.skuId);
                    const wh = branches.find((w) => w.id === b.warehouseId);
                    return (
                      <option key={b.id} value={b.id}>
                        {sku?.skuCode ?? b.skuId} • {b.batchNumber} ({wh?.code ?? b.warehouseId}) — Avail: {b.qtyAvailable} • Exp {b.expiryDate}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="mb-1 block font-medium text-slate-600">Destination Warehouse</label>
                  <select
                    value={targetWarehouseId || branches[1]?.id || ''}
                    onChange={(e) => setTargetWarehouseId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  >
                    {branches.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">Transfer Qty</label>
                  <NumericInput
                    min={1}
                    value={transferQty}
                    onChange={setTransferQty}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-semibold"
                  />
                </div>
              </div>

              <input
                type="text"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Transfer Note / Challan Ref"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
              />

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Execute Batch Stock Transfer
              </button>
            </form>
          )}

          {/* Recent Stock Movements Ledger */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <History className="h-3.5 w-3.5 text-slate-500" /> Recent Stock Movements ({stockMovements.length}) • {formatHistoryWindowLabel(historyWindowDays)}
              </h3>
              {onLoadOlderHistory && formatLoadOlderButtonLabel(historyWindowDays) && (
                <button
                  type="button"
                  onClick={onLoadOlderHistory}
                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  {formatLoadOlderButtonLabel(historyWindowDays)}
                </button>
              )}
            </div>
            {stockMovements.length === 0 ? (
              <p className="text-xs text-slate-400">No inter-warehouse transfers recorded yet.</p>
            ) : (
              stockMovements.slice(0, 6).map((m) => {
                const wh = branches.find((w) => w.id === m.warehouseId);
                return (
                  <div key={m.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
                    <div>
                      <span className="font-semibold text-slate-800">{m.type}</span> • {wh?.code ?? m.warehouseId}
                      <p className="text-slate-500">{m.reason} ({m.createdBy})</p>
                    </div>
                    <span className={m.quantityDelta >= 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
