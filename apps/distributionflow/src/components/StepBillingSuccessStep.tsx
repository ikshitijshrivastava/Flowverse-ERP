import React, { useState } from 'react';
import { CheckCircle2, Download, FileText, MessageCircle, Printer } from 'lucide-react';
import type { CompanySettings, EstimateChallan, GSTInvoice, Retailer } from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { downloadGstInvoicePdf, shareGstInvoicePdfOnWhatsApp } from '../lib/invoicePdfGenerator';

interface Props {
  savedInvoice: GSTInvoice | null;
  savedEstimate: EstimateChallan | null;
  retailers: Retailer[];
  activeRetailer: Retailer;
  companySettings: CompanySettings;
  onPreviewInvoice?: (inv: GSTInvoice) => void;
  onNotify: (msg: string) => void;
  resetForNextBill: () => void;
}

export const StepBillingSuccessStep: React.FC<Props> = ({
  savedInvoice,
  savedEstimate,
  retailers,
  activeRetailer,
  companySettings,
  onPreviewInvoice,
  onNotify,
  resetForNextBill
}) => {
  const [sharingBusy, setSharingBusy] = useState(false);
  return (
        <div data-testid="step-billing-step-4" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-slate-900">
              {savedInvoice
                ? `${savedInvoice.documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'GST Invoice'} Saved!`
                : 'Estimate Saved!'}
            </h2>
            <p className="text-sm font-bold text-indigo-700">
              {savedInvoice ? savedInvoice.invoiceNumber : savedEstimate?.estimateNumber} •{' '}
              {formatINR(savedInvoice ? savedInvoice.grandTotal : (savedEstimate?.grandTotal ?? 0))}
            </p>
            <p className="text-xs text-slate-500">
              {savedInvoice ? `${savedInvoice.retailerName} • ${savedInvoice.status}` : savedEstimate?.retailerName}
            </p>
          </div>

          {savedInvoice && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                data-testid="step4-download-pdf-btn"
                disabled={sharingBusy}
                onClick={async () => {
                  setSharingBusy(true);
                  try {
                    const ret = retailers.find((r) => r.id === savedInvoice.retailerId) ?? activeRetailer;
                    const fname = await downloadGstInvoicePdf(savedInvoice, companySettings, ret);
                    onNotify(`Downloaded ${fname}.`);
                  } finally {
                    setSharingBusy(false);
                  }
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800"
              >
                <Download className="h-4 w-4" /> Download PDF
              </button>

              <button
                type="button"
                data-testid="step4-whatsapp-pdf-btn"
                disabled={sharingBusy}
                onClick={async () => {
                  setSharingBusy(true);
                  try {
                    const ret = retailers.find((r) => r.id === savedInvoice.retailerId) ?? activeRetailer;
                    const { filename } = await shareGstInvoicePdfOnWhatsApp(savedInvoice, companySettings, ret);
                    onNotify(`Downloaded ${filename} and opened WhatsApp with UPI link.`);
                  } finally {
                    setSharingBusy(false);
                  }
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Share WhatsApp
              </button>

              {onPreviewInvoice && (
                <button
                  type="button"
                  data-testid="step4-print-btn"
                  onClick={() => onPreviewInvoice(savedInvoice)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            data-testid="step4-next-bill-btn"
            onClick={resetForNextBill}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
          >
            <FileText className="h-4 w-4" /> Create Another Bill
          </button>
        </div>
  );
};
