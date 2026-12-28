import React, { useState } from 'react';
import { AlertTriangle, Edit3, Save, X } from 'lucide-react';
import { GSTInvoice, ProductSKU } from '../types/domain';
import { calculateQuickSaleTotals } from '../lib/quickSaleEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';

interface Props {
  invoice: GSTInvoice;
  products: ProductSKU[];
  onConfirmEdit: (payload: {
    editedItems: Array<{ sku: ProductSKU; qty: number; customRate: number; discountPercent: number }>;
    manualRoundOff: number | null;
    reason: string;
  }) => void;
  onClose: () => void;
}

export const SameDayInvoiceEditModal: React.FC<Props> = ({
  invoice,
  products,
  onConfirmEdit,
  onClose
}) => {
  const [rows, setRows] = useState(() =>
    invoice.lines.map((l, idx) => {
      const matchedSku = products.find((p) => p.id === l.skuId) ?? {
        id: l.skuId,
        skuCode: l.skuId,
        barcode: '',
        name: l.skuName,
        brand: 'General',
        category: 'General',
        principalId: 'pr-direct',
        hsnCode: l.hsnCode,
        gstRate: l.gstRate,
        cessRate: l.cessRate,
        uom: 'PCS' as const,
        mrp: l.unitPrice,
        purchasePrice: 0,
        sellingPrice: l.unitPrice,
        reorderLevel: 0,
        active: true
      };
      return {
        rowId: `edit-r-${idx}`,
        sku: matchedSku,
        qty: l.qty,
        customRate: l.unitPrice,
        discountPercent: l.discountPercent
      };
    })
  );
  const [useManualRoundOff, setUseManualRoundOff] = useState<boolean>(false);
  const [manualRoundOff, setManualRoundOff] = useState<number>(invoice.roundOff);
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const preview = calculateQuickSaleTotals({
    items: rows,
    documentType: invoice.documentType === 'BILL_OF_SUPPLY' ? 'BILL_OF_SUPPLY' : 'TAX_INVOICE',
    sellerStateCode: invoice.sellerStateCode,
    buyerStateCode: invoice.buyerStateCode,
    manualRoundOff: useManualRoundOff ? manualRoundOff : null
  });

  const handleSave = () => {
    if (reason.trim().length < 5) {
      setError('Please enter a short reason for this same-day invoice edit (min 5 characters).');
      return;
    }
    if (rows.length === 0) {
      setError('At least one line item is required.');
      return;
    }
    onConfirmEdit({
      editedItems: rows,
      manualRoundOff: useManualRoundOff ? manualRoundOff : null,
      reason: reason.trim()
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Same-Day Edit Unpaid Invoice"
        data-testid="same-day-edit-modal"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Edit3 className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Same-Day Edit — {invoice.invoiceNumber}
              </h3>
              <p className="text-[11px] text-slate-500">
                {invoice.retailerName} • Previous Total: {formatINR(invoice.grandTotal)} • Full revision history is preserved.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Same-Day Edit Modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-64 overflow-y-auto">
          {rows.map((r) => (
            <div key={r.rowId} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-5">
                <p className="font-bold text-slate-900">{r.sku.name}</p>
                <p className="text-[10px] text-slate-500">HSN {r.sku.hsnCode} • {r.sku.gstRate}% GST</p>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-0.5 block text-[10px] text-slate-500">Qty</label>
                <NumericInput
                  min={1}
                  value={r.qty}
                  onChange={(v) => setRows((prev) => prev.map((x) => (x.rowId === r.rowId ? { ...x, qty: Math.max(1, v) } : x)))}
                  ariaLabel={`Edit Qty for ${r.sku.name}`}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-bold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-0.5 block text-[10px] text-slate-500">Rate (INR)</label>
                <NumericInput
                  min={0.01}
                  allowDecimal
                  value={r.customRate}
                  onChange={(v) => setRows((prev) => prev.map((x) => (x.rowId === r.rowId ? { ...x, customRate: v } : x)))}
                  ariaLabel={`Edit Rate for ${r.sku.name}`}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-0.5 block text-[10px] text-slate-500">Disc %</label>
                <NumericInput
                  min={0}
                  max={50}
                  allowDecimal
                  value={r.discountPercent}
                  onChange={(v) => setRows((prev) => prev.map((x) => (x.rowId === r.rowId ? { ...x, discountPercent: v } : x)))}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={useManualRoundOff}
                onChange={(e) => setUseManualRoundOff(e.target.checked)}
              />
              Manual Round-Off
            </label>
            {useManualRoundOff && (
              <NumericInput
                allowDecimal
                allowNegative
                value={manualRoundOff}
                onChange={setManualRoundOff}
                className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right font-bold"
              />
            )}
          </div>
          <p className="font-bold text-slate-900">
            New Total: {formatINR(preview.grandTotal)}{' '}
            <span className="text-[11px] font-normal text-slate-500">
              (Prev: {formatINR(invoice.grandTotal)})
            </span>
          </p>
        </div>

        {preview.belowCostAlerts.length > 0 && (
          <p className="flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Below-cost rate detected ({preview.belowCostAlerts[0].skuName}); include justification in the reason below.
          </p>
        )}

        <div className="space-y-1.5">
          <label className="block font-semibold text-slate-700">Mandatory Edit Reason *</label>
          <input
            type="text"
            aria-label="Same-Day Edit Reason"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            placeholder="e.g. Customer changed quantity at counter / Rate corrected"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
          {error && <p className="font-semibold text-rose-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-same-day-edit-btn"
            onClick={handleSave}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" /> Save Edit &amp; Keep History
          </button>
        </div>
      </div>
    </div>
  );
};
