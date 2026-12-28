import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Truck, X } from 'lucide-react';
import { DoorstepAdjustmentReasonCode, EstimateChallan, GSTInvoice } from '../types/domain';
import { DoorstepLineEdit } from '../lib/challanDoorstepEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';

interface Props {
  challan: EstimateChallan;
  linkedInvoice?: GSTInvoice | null;
  onConfirmAdjustment: (payload: {
    edits: DoorstepLineEdit[];
    reasonCode: DoorstepAdjustmentReasonCode;
    notes: string;
  }) => void;
  onClose: () => void;
}

export const ChallanDoorstepEditModal: React.FC<Props> = ({
  challan,
  linkedInvoice,
  onConfirmAdjustment,
  onClose
}) => {
  const [edits, setEdits] = useState<DoorstepLineEdit[]>(() =>
    challan.lines.map((l) => ({
      skuId: l.skuId,
      deliveredQty: l.qty,
      adjustedRate: l.unitPrice
    }))
  );
  const [reasonCode, setReasonCode] = useState<DoorstepAdjustmentReasonCode>('SHORT_DELIVERY');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    if (notes.trim().length < 5) {
      setError('Enter a short reason for the doorstep adjustment (min 5 characters).');
      return;
    }
    onConfirmAdjustment({ edits, reasonCode, notes: notes.trim() });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Delivery Challan Doorstep Adjustment"
        data-testid="challan-doorstep-modal"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Doorstep Short / Damage Edit — {challan.estimateNumber}
              </h3>
              <p className="text-[11px] text-slate-500">
                {challan.retailerName} • Original Total: {formatINR(challan.grandTotal)}
                {linkedInvoice ? ` • Linked Invoice ${linkedInvoice.invoiceNumber} (Auto-creates Credit Note)` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Doorstep Edit Modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {challan.lines.map((line, idx) => {
            const ed = edits[idx];
            const shortQty = Math.max(0, line.qty - (ed?.deliveredQty ?? line.qty));
            return (
              <div key={line.skuId} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-slate-900">{line.skuName}</p>
                  <span className="text-[11px] text-slate-500">Dispatched: {line.qty} @ {formatINR(line.unitPrice)}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                      Actual Delivered Qty {shortQty > 0 && <span className="text-rose-600">(-{shortQty} short)</span>}
                    </label>
                    <NumericInput
                      min={0}
                      max={line.qty}
                      value={ed?.deliveredQty ?? line.qty}
                      onChange={(v) =>
                        setEdits((prev) => prev.map((x, i) => (i === idx ? { ...x, deliveredQty: v } : x)))
                      }
                      ariaLabel={`Delivered Qty for ${line.skuName}`}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">Adjusted Rate (INR)</label>
                    <NumericInput
                      min={0.01}
                      allowDecimal
                      value={ed?.adjustedRate ?? line.unitPrice}
                      onChange={(v) =>
                        setEdits((prev) => prev.map((x, i) => (i === idx ? { ...x, adjustedRate: v } : x)))
                      }
                      ariaLabel={`Adjusted Rate for ${line.skuName}`}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          <label className="block font-semibold text-slate-700">Reason Type</label>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['SHORT_DELIVERY', 'Short Delivery'],
              ['DAMAGED_AT_DOOR', 'Damaged at Door'],
              ['RATE_DIFFERENCE', 'Rate Difference']
            ] as const).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                onClick={() => setReasonCode(code)}
                className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                  reasonCode === code
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <input
            type="text"
            aria-label="Doorstep Adjustment Reason"
            value={notes}
            onChange={(e) => { setNotes(e.target.value); setError(null); }}
            placeholder="e.g. 2 boxes crushed in transit / Customer returned damaged pack"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
          />
          {error && <p className="font-semibold text-rose-600">{error}</p>}
        </div>

        {linkedInvoice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Saving will automatically issue a GST Credit Note against <strong>{linkedInvoice.invoiceNumber}</strong> and adjust the party’s due balance.
            </span>
          </div>
        )}

        <div className="mobile-sticky-save flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-slate-100 px-4 py-2.5 font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-challan-doorstep-btn"
            onClick={handleSave}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 font-bold text-white hover:bg-indigo-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            {linkedInvoice ? 'Save & Auto-Create Credit Note' : 'Save Challan Adjustment'}
          </button>
        </div>
      </div>
    </div>
  );
};
