import React, { useState } from 'react';
import { Upload, Download, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  BranchWarehouse,
  InventoryBatch,
  PrincipalCompany,
  ProductSKU,
  Retailer
} from '../types/domain';
import {
  BulkValidationError,
  parseBatchesCsv,
  parseProductsCsv,
  parseRetailersCsv,
  SAMPLE_BATCH_CSV,
  SAMPLE_PRODUCT_CSV,
  SAMPLE_RETAILER_CSV
} from '../lib/bulkOpsEngine';

export type BulkImportKind = 'retailers' | 'products' | 'batches';

interface Props {
  initialKind?: BulkImportKind;
  principals: PrincipalCompany[];
  branches: BranchWarehouse[];
  products: ProductSKU[];
  onClose: () => void;
  onImportRetailers: (items: Retailer[]) => void;
  onImportProducts: (items: ProductSKU[]) => void;
  onImportBatches: (items: InventoryBatch[]) => void;
}

export const BulkImportModal: React.FC<Props> = ({
  initialKind = 'retailers',
  principals,
  branches,
  products,
  onClose,
  onImportRetailers,
  onImportProducts,
  onImportBatches
}) => {
  const [kind, setKind] = useState<BulkImportKind>(initialKind);
  const [csvText, setCsvText] = useState<string>('');
  const [targetWarehouseId, setTargetWarehouseId] = useState<string>(branches[0]?.id ?? 'br-hq-01');
  const [targetPrincipalId, setTargetPrincipalId] = useState<string>(principals[0]?.id ?? 'pr-01');

  const sampleMap: Record<BulkImportKind, { filename: string; content: string }> = {
    retailers: { filename: 'sample-retailers-import.csv', content: SAMPLE_RETAILER_CSV },
    products: { filename: 'sample-products-import.csv', content: SAMPLE_PRODUCT_CSV },
    batches: { filename: 'sample-opening-batches-import.csv', content: SAMPLE_BATCH_CSV }
  };

  const handleDownloadTemplate = () => {
    const { filename, content } = sampleMap[kind];
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  let validCount = 0;
  let errors: BulkValidationError[] = [];
  let parsedRetailers: Retailer[] = [];
  let parsedProducts: ProductSKU[] = [];
  let parsedBatches: InventoryBatch[] = [];

  if (csvText.trim()) {
    if (kind === 'retailers') {
      const res = parseRetailersCsv(csvText);
      parsedRetailers = res.valid;
      validCount = res.valid.length;
      errors = res.errors;
    } else if (kind === 'products') {
      const res = parseProductsCsv(csvText, targetPrincipalId || principals[0]?.id || 'pr-01');
      parsedProducts = res.valid;
      validCount = res.valid.length;
      errors = res.errors;
    } else {
      const res = parseBatchesCsv(csvText, products, targetWarehouseId || branches[0]?.id || 'br-hq-01');
      parsedBatches = res.valid;
      validCount = res.valid.length;
      errors = res.errors;
    }
  }

  const handleCommit = () => {
    if (validCount === 0) return;
    if (kind === 'retailers') onImportRetailers(parsedRetailers);
    else if (kind === 'products') onImportProducts(parsedProducts);
    else onImportBatches(parsedBatches);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Bulk CSV Master Importer</h3>
              <p className="text-[11px] text-slate-500">
                Migrate Retailers, Product SKUs, or Opening FEFO Batches from Excel / Tally CSV
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Kind Switcher */}
        <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 font-semibold">
          {([
            ['retailers', '1. Retailers'],
            ['products', '2. Product SKUs'],
            ['batches', '3. Opening Batches']
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setKind(id); setCsvText(''); }}
              className={`rounded-lg py-2 transition ${kind === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Target Context Selectors */}
        {kind === 'products' && principals.length > 0 && (
          <div>
            <label className="mb-1 block font-medium text-slate-600">Default Principal / Supplier</label>
            <select
              value={targetPrincipalId || principals[0]?.id || ''}
              onChange={(e) => setTargetPrincipalId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            >
              {principals.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        {kind === 'batches' && branches.length > 0 && (
          <div>
            <label className="mb-1 block font-medium text-slate-600">Target Warehouse for Opening Stock</label>
            <select
              value={targetWarehouseId || branches[0]?.id || ''}
              onChange={(e) => setTargetWarehouseId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </select>
          </div>
        )}

        {/* Template & File Upload Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
            >
              <Download className="h-3.5 w-3.5" /> Download Sample CSV
            </button>
            <button
              type="button"
              onClick={() => setCsvText(sampleMap[kind].content)}
              className="rounded-lg bg-indigo-100 px-3 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-200"
            >
              Load Sample into Editor
            </button>
          </div>
          <label className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
            Choose .CSV File
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="Upload a .csv file above or paste CSV rows directly here..."
          className="w-full rounded-xl border border-slate-200 p-3 font-mono text-[11px] focus:border-indigo-500 focus:outline-none"
        />

        {/* Validation Preview */}
        {csvText.trim() && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> {validCount} Valid Row(s) Ready
              </span>
              {errors.length > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> {errors.length} Rejected Row(s)
                </span>
              )}
            </div>
            {errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800 space-y-1">
                {errors.map((err, i) => (
                  <p key={i}><strong>Row {err.row}:</strong> {err.message}</p>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={validCount === 0}
          onClick={handleCommit}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Import {validCount} Valid Record(s) &amp; Sync
        </button>
      </div>
    </div>
  );
};
