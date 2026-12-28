import React from 'react';
import { X } from 'lucide-react';
import { CreditNote, GSTInvoice } from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';

interface Props {
  targetInvoice: GSTInvoice | null;
  preview: CreditNote | null;
  reason: CreditNote['reason'];
  setReason: (r: CreditNote['reason']) => void;
  taxableAmount: number;
  setTaxableAmount: (v: number) => void;
  notes: string;
  setNotes: (v: string) => void;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export const CreditNoteModal: React.FC<Props> = ({
  targetInvoice,
  preview,
  reason,
  setReason,
  taxableAmount,
  setTaxableAmount,
  notes,
  setNotes,
  onConfirm,
  onClose
}) => {
  if (!targetInvoice || !preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Issue GST Credit Note"
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Issue GST Credit Note</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Credit Note Modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-slate-600">
          Original Invoice: <strong>{targetInvoice.invoiceNumber}</strong> ({targetInvoice.retailerName}) • Max Taxable:{' '}
          <strong>{formatINR(targetInvoice.totalTaxableValue)}</strong>
        </p>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block font-medium text-slate-700">Credit Note Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as CreditNote['reason'])}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            >
              <option value="SALES_RETURN">Sales Return (Goods Returned)</option>
              <option value="RATE_DIFFERENCE">Rate / Scheme Difference</option>
              <option value="DAMAGE_CLAIM">Transit / Expiry Damage Claim</option>
            </select>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-medium text-slate-700">Return Taxable Value (INR)</label>
              <button
                type="button"
                data-compact-touch="true"
                onClick={() => setTaxableAmount(targetInvoice.totalTaxableValue)}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Full Invoice
              </button>
            </div>
            <NumericInput
              min={1}
              max={targetInvoice.totalTaxableValue}
              allowDecimal
              value={taxableAmount}
              onChange={setTaxableAmount}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-700">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., 2 damaged cartons returned by delivery van"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="rounded-xl bg-amber-50 p-3 space-y-1 text-amber-900">
            <div className="flex justify-between"><span>Taxable Reversal:</span><strong>{formatINR(preview.taxableAmount)}</strong></div>
            {preview.supplyType === 'INTRA_STATE' ? (
              <>
                <div className="flex justify-between"><span>CGST Reversal:</span><span>{formatINR(preview.cgstAmount)}</span></div>
                <div className="flex justify-between"><span>SGST Reversal:</span><span>{formatINR(preview.sgstAmount)}</span></div>
              </>
            ) : (
              <div className="flex justify-between"><span>IGST Reversal:</span><span>{formatINR(preview.igstAmount)}</span></div>
            )}
            <div className="flex justify-between border-t border-amber-200 pt-1 text-sm font-bold">
              <span>Total Credit Note:</span><span>{formatINR(preview.totalCredit)}</span>
            </div>
          </div>
        </div>
        <div className="mobile-sticky-save flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            className="rounded-xl bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
          >
            Issue Credit Note ({preview.creditNoteNumber})
          </button>
        </div>
      </div>
    </div>
  );
};
