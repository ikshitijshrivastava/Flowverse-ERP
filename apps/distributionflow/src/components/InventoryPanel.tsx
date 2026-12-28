import React, { useState } from 'react';
import { ScanBarcode, Plus, Upload, AlertTriangle } from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  UserProfile
} from '../types/domain';
import { hasPermission } from '../lib/rbac';
import { t } from '../lib/i18n';

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  branches: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onOpenScanner: () => void;
  onOpenAddSku: () => void;
  onOpenBulkImportBatches: () => void;
  onStockAdjustment: (batchId: string, delta: number, reason: string) => void;
}

export const InventoryPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  branches,
  products,
  batches,
  searchQuery,
  setSearchQuery,
  onOpenScanner,
  onOpenAddSku,
  onOpenBulkImportBatches,
  onStockAdjustment
}) => {
  const [warehouseFilter, setWarehouseFilter] = useState<string>('ALL');

  const visibleBatches = batches.filter((b) => {
    if (warehouseFilter !== 'ALL' && b.warehouseId !== warehouseFilter) return false;
    const sku = products.find((p) => p.id === b.skuId);
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      sku?.name.toLowerCase().includes(q) ||
      sku?.skuCode.toLowerCase().includes(q) ||
      sku?.barcode.includes(q) ||
      b.batchNumber.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search SKU, HSN, Batch, or Barcode..."
          className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"
        />
        {branches.length > 1 && (
          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium"
          >
            <option value="ALL">All Warehouses</option>
            {branches.map((br) => (
              <option key={br.id} value={br.id}>{br.name} ({br.code})</option>
            ))}
          </select>
        )}
        <button
          onClick={onOpenScanner}
          className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
        >
          <ScanBarcode className="h-4 w-4" /> {t(lang, 'scanBarcodeBtn')}
        </button>
        {hasPermission(user, 'manage_products') && (
          <button
            onClick={onOpenAddSku}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> {t(lang, 'addSkuBtn')}
          </button>
        )}
        {hasPermission(user, 'adjust_stock') && (
          <button
            onClick={onOpenBulkImportBatches}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Upload className="h-4 w-4" /> Bulk CSV Import
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <h2 className="font-semibold text-slate-900">{t(lang, 'inventoryHeader')}</h2>
        {visibleBatches.length === 0 ? (
          <p className="text-xs text-slate-500">
            No matching inventory batches found. Create a Purchase Order and receive a GRN to add tracked stock.
          </p>
        ) : (
          visibleBatches.map((b) => {
            const sku = products.find((p) => p.id === b.skuId);
            const wh = branches.find((w) => w.id === b.warehouseId);
            return (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
                <div>
                  <p className="font-medium text-slate-900">{sku?.name ?? b.skuId}</p>
                  <p className="text-xs text-slate-500">
                    Batch: <span className="font-mono">{b.batchNumber}</span> • {wh?.code ?? b.warehouseId} • Exp: {b.expiryDate} • HSN: {sku?.hsnCode}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
                    {b.qtyAvailable} {sku?.uom}
                  </span>
                  {hasPermission(user, 'approve_stock_adjustment') && (
                    <>
                      <button
                        onClick={() => onStockAdjustment(b.id, 10, 'Manual Receipt')}
                        className="rounded-lg bg-indigo-50 p-2 text-indigo-700"
                        title="Add +10"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onStockAdjustment(b.id, -5, 'Damage Write-off')}
                        className="rounded-lg bg-rose-50 p-2 text-rose-700"
                        title="Write-off -5"
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
