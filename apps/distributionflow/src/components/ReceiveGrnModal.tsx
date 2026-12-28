import React, { useState } from 'react';
import { X, CheckCircle2, PackageCheck } from 'lucide-react';
import { GrnLineInput, ProductSKU, PurchaseOrder } from '../types/domain';
import { validateGrnBatchEntries } from '../lib/grnAndFieldReconciliationEngine';
import { NumericInput } from './NumericInput';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface Props {
  po: PurchaseOrder;
  principalName: string;
  products: ProductSKU[];
  onClose: () => void;
  onConfirmGrn: (po: PurchaseOrder, supplierInvoiceNo: string, lines: GrnLineInput[]) => Promise<boolean> | boolean | void;
}

export const ReceiveGrnModal: React.FC<Props> = ({
  po,
  principalName,
  products,
  onClose,
  onConfirmGrn
}) => {
  const today = getIstDateIso();
  const defaultExp = addDaysIst(today, 365);

  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState<string>(
    `SUP/${po.poNumber.replace(/^PO\//, '')}`
  );
  const [entries, setEntries] = useState<GrnLineInput[]>(() =>
    po.lines.map((l, idx) => ({
      skuId: l.skuId,
      batchNumber: `B${String(Date.now()).slice(-4)}${idx + 1}`,
      mfgDate: today,
      expiryDate: defaultExp,
      qtyReceived: l.qtyOrdered,
      purchasePrice: l.purchasePrice
    }))
  );
  const [errors, setErrors] = useState<string[]>([]);

  const updateRow = (idx: number, patch: Partial<GrnLineInput>) => {
    setEntries((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const check = validateGrnBatchEntries(entries);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors([]);
    setSubmitting(true);
    try {
      const ok = await onConfirmGrn(po, supplierInvoiceNo.trim(), entries);
      if (ok !== false) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Receive GRN &amp; Batch Details</h3>
              <p className="text-[11px] text-slate-500">
                {po.poNumber} • {principalName} • Warehouse {po.warehouseId}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close GRN Modal">
            <X className="h-5 w-5" />
          </button>
        </div>

        {errors.length > 0 && (
          <div className="rounded-xl bg-rose-50 p-3 text-rose-700 space-y-1">
            {errors.map((err, i) => (
              <p key={i}>• {err}</p>
            ))}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Supplier Tax Invoice Number *</label>
            <input
              required
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              placeholder="e.g. HCG/26-27/9921"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono font-semibold"
            />
          </div>

          <div className="space-y-3">
            {entries.map((entry, idx) => {
              const sku = products.find((p) => p.id === entry.skuId);
              return (
                <div key={`${entry.skuId}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <p className="font-bold text-slate-900">
                    {sku?.name ?? entry.skuId} ({sku?.skuCode ?? 'SKU'})
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div>
                      <label className="text-[10px] text-slate-500">Batch Number *</label>
                      <input
                        required
                        value={entry.batchNumber}
                        onChange={(e) => updateRow(idx, { batchNumber: e.target.value.toUpperCase() })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono uppercase"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500">Qty Received *</label>
                      <NumericInput
                        min={1}
                        value={entry.qtyReceived}
                        onChange={(v) => updateRow(idx, { qtyReceived: v })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500">Mfg Date *</label>
                      <input
                        type="date"
                        required
                        value={entry.mfgDate}
                        onChange={(e) => updateRow(idx, { mfgDate: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-amber-700">Expiry Date (FEFO) *</label>
                      <input
                        type="date"
                        required
                        value={entry.expiryDate}
                        onChange={(e) => updateRow(idx, { expiryDate: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-semibold"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" /> Confirm GRN, Create FEFO Batches &amp; Record ITC Bill
          </button>
        </form>
      </div>
    </div>
  );
};
