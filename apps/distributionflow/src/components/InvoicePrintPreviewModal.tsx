import React from 'react';
import { Copy, Download, MessageCircle, Printer, Smartphone, X } from 'lucide-react';
import { AppLanguage, CompanySettings, GSTInvoice, Retailer } from '../types/domain';
import { summarizeHSN } from '../lib/gstEngine';
import { buildUpiPaymentLink, buildWhatsAppInvoiceUrl } from '../lib/enterpriseOpsEngine';
import { amountToIndianWords, formatINR, INDIAN_STATE_CODES } from '../lib/indianFormat';
import { t } from '../lib/i18n';

interface Props {
  invoice: GSTInvoice | null;
  lang: AppLanguage;
  companySettings: CompanySettings;
  retailers: Retailer[];
  printFormat: 'A4' | 'THERMAL';
  setPrintFormat: (fmt: 'A4' | 'THERMAL') => void;
  downloadingPdfId: string | null;
  onDownloadPdf: (inv: GSTInvoice) => void;
  onSharePdfWhatsApp: (inv: GSTInvoice) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const InvoicePrintPreviewModal: React.FC<Props> = ({
  invoice,
  lang,
  companySettings,
  retailers,
  printFormat,
  setPrintFormat,
  downloadingPdfId,
  onDownloadPdf,
  onSharePdfWhatsApp,
  onNotify,
  onClose
}) => {
  if (!invoice) return null;

  const hsnRows = summarizeHSN(invoice.lines);
  const buyerRet = retailers.find((r) => r.id === invoice.retailerId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-2 sm:p-4 print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className={`print-only-container my-auto w-full rounded-2xl bg-white p-5 shadow-2xl space-y-4 sm:p-6 ${
          printFormat === 'THERMAL' ? 'print-thermal-80mm max-w-sm' : 'max-w-3xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 print:hidden">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-900">
              {invoice.documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply Preview' : 'GST Tax Invoice Preview'}
            </h3>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                data-compact-touch="true"
                onClick={() => setPrintFormat('A4')}
                className={`rounded-md px-2.5 py-1 ${printFormat === 'A4' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
              >
                A4 GST
              </button>
              <button
                type="button"
                data-compact-touch="true"
                onClick={() => setPrintFormat('THERMAL')}
                className={`rounded-md px-2.5 py-1 ${printFormat === 'THERMAL' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
              >
                80mm POS
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloadingPdfId === invoice.id}
              onClick={() => onDownloadPdf(invoice)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> {downloadingPdfId === invoice.id ? 'Generating...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <a
              href={buildWhatsAppInvoiceUrl(buyerRet?.phone ?? '', invoice, companySettings)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Share on WhatsApp
            </a>
            <button
              type="button"
              disabled={downloadingPdfId === invoice.id}
              onClick={() => onSharePdfWhatsApp(invoice)}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" /> {t(lang, 'qsSharePdfWhatsapp')}
            </button>
            {companySettings.upiId && invoice.balanceDue > 0 && (
              <a
                href={buildUpiPaymentLink(companySettings.upiId, companySettings.legalName, invoice.balanceDue, `Invoice ${invoice.invoiceNumber}`)}
                className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                title="Initiate payment via installed UPI app (confirmation must be verified manually)"
              >
                <Smartphone className="h-3.5 w-3.5" /> Initiate UPI Pay
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(`${invoice.invoiceNumber} | ${invoice.retailerName} | ${formatINR(invoice.grandTotal)}`);
                  onNotify('Invoice summary copied to clipboard.');
                }
              }}
              className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
              title="Copy Summary"
              aria-label="Copy Invoice Summary"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Print Preview"
              className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Tax Invoice / Bill of Supply Body */}
        <div className="space-y-4 rounded-xl border border-slate-300 p-4 text-xs sm:p-5">
          <div className="flex flex-wrap justify-between gap-4 border-b border-slate-300 pb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                {invoice.documentType === 'BILL_OF_SUPPLY'
                  ? 'BILL OF SUPPLY (COMPOSITION / UNREGISTERED)'
                  : 'TAX INVOICE (ORIGINAL FOR RECIPIENT)'}
              </p>
              <h2 className="mt-0.5 text-base font-extrabold text-slate-900">
                {invoice.sellerName || companySettings.legalName}
              </h2>
              <p className="text-slate-600">
                {companySettings.address}{companySettings.city ? `, ${companySettings.city}` : ''}{companySettings.pincode ? ` - ${companySettings.pincode}` : ''}
              </p>
              <p className="font-mono text-[11px] text-slate-700">
                GSTIN: <strong>{invoice.sellerGstin || companySettings.gstin || 'UNREGISTERED'}</strong> • State: {invoice.sellerStateCode} ({INDIAN_STATE_CODES[invoice.sellerStateCode] ?? ''})
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-sm font-bold text-slate-900">{invoice.invoiceNumber}</p>
              <p className="text-slate-600">Date: <strong>{invoice.invoiceDate}</strong></p>
              <p className="text-slate-600">Due Date: <strong>{invoice.dueDate}</strong></p>
              <p className="text-[11px] font-semibold text-indigo-700">{invoice.supplyType}</p>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Billed To (Buyer)</p>
            <p className="text-sm font-bold text-slate-900">{invoice.retailerName}</p>
            <p className="text-slate-600">
              {buyerRet?.address ? `${buyerRet.address}, ` : ''}{buyerRet?.city ?? ''} • State: {invoice.buyerStateCode} ({INDIAN_STATE_CODES[invoice.buyerStateCode] ?? ''})
            </p>
            {invoice.retailerGstin && (
              <p className="font-mono text-[11px] text-slate-700">Buyer GSTIN: <strong>{invoice.retailerGstin}</strong></p>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-left text-[11px]">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 p-1.5">#</th>
                  <th className="border border-slate-300 p-1.5">Description of Goods</th>
                  <th className="border border-slate-300 p-1.5">HSN</th>
                  <th className="border border-slate-300 p-1.5 text-right">Qty</th>
                  <th className="border border-slate-300 p-1.5 text-right">Rate</th>
                  <th className="border border-slate-300 p-1.5 text-right">Taxable</th>
                  <th className="border border-slate-300 p-1.5 text-right">GST%</th>
                  <th className="border border-slate-300 p-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((l, idx) => (
                  <tr key={`${l.skuId}-${idx}`}>
                    <td className="border border-slate-300 p-1.5">{idx + 1}</td>
                    <td className="border border-slate-300 p-1.5 font-medium">
                      {l.skuName}
                      {l.freeQty > 0 ? ` (+${l.freeQty} Free)` : ''}
                    </td>
                    <td className="border border-slate-300 p-1.5 font-mono">{l.hsnCode}</td>
                    <td className="border border-slate-300 p-1.5 text-right">{l.qty}</td>
                    <td className="border border-slate-300 p-1.5 text-right">{formatINR(l.unitPrice)}</td>
                    <td className="border border-slate-300 p-1.5 text-right">{formatINR(l.taxableValue)}</td>
                    <td className="border border-slate-300 p-1.5 text-right">{l.gstRate}%</td>
                    <td className="border border-slate-300 p-1.5 text-right font-semibold">{formatINR(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hsnRows.length > 0 && invoice.documentType !== 'BILL_OF_SUPPLY' && (
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase text-slate-500">HSN / SAC Tax Summary</p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-300 text-right text-[10px]">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="border border-slate-300 p-1 text-left">HSN</th>
                      <th className="border border-slate-300 p-1">Rate</th>
                      <th className="border border-slate-300 p-1">Taxable</th>
                      <th className="border border-slate-300 p-1">CGST</th>
                      <th className="border border-slate-300 p-1">SGST</th>
                      <th className="border border-slate-300 p-1">IGST</th>
                      <th className="border border-slate-300 p-1">Total Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hsnRows.map((h) => (
                      <tr key={`${h.hsnCode}-${h.gstRate}`}>
                        <td className="border border-slate-300 p-1 text-left font-mono">{h.hsnCode}</td>
                        <td className="border border-slate-300 p-1">{h.gstRate}%</td>
                        <td className="border border-slate-300 p-1">{formatINR(h.taxableValue)}</td>
                        <td className="border border-slate-300 p-1">{formatINR(h.cgstAmount)}</td>
                        <td className="border border-slate-300 p-1">{formatINR(h.sgstAmount)}</td>
                        <td className="border border-slate-300 p-1">{formatINR(h.igstAmount)}</td>
                        <td className="border border-slate-300 p-1 font-semibold">{formatINR(h.totalTax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid gap-4 border-t border-slate-300 pt-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Amount Chargeable (In Words)</p>
              <p className="font-semibold text-slate-900">{amountToIndianWords(invoice.grandTotal)}</p>
              {(companySettings.bankName || companySettings.upiId) && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px]">
                  <p className="font-bold text-slate-700">Bank &amp; UPI Payment Details</p>
                  {companySettings.bankName && (
                    <p>{companySettings.bankName} • A/C: <span className="font-mono">{companySettings.accountNumber}</span> • IFSC: <span className="font-mono">{companySettings.ifscCode}</span></p>
                  )}
                  {companySettings.upiId && (
                    <p>UPI ID: <span className="font-mono font-semibold text-indigo-700">{companySettings.upiId}</span> <span className="text-[10px] text-slate-500">(Share UTR after payment; UPI initiation is not auto-verified)</span></p>
                  )}
                </div>
              )}
              <p className="text-[10px] text-slate-500">{companySettings.termsAndConditions}</p>
            </div>
            <div className="space-y-1 text-right">
              <div className="flex justify-between"><span>Taxable Total:</span><span>{formatINR(invoice.totalTaxableValue)}</span></div>
              {invoice.supplyType === 'INTRA_STATE' ? (
                <>
                  <div className="flex justify-between"><span>CGST:</span><span>{formatINR(invoice.totalCgst)}</span></div>
                  <div className="flex justify-between"><span>SGST:</span><span>{formatINR(invoice.totalSgst)}</span></div>
                </>
              ) : (
                <div className="flex justify-between"><span>IGST:</span><span>{formatINR(invoice.totalIgst)}</span></div>
              )}
              <div className="flex justify-between"><span>Round Off:</span><span>{formatINR(invoice.roundOff)}</span></div>
              <div className="flex justify-between border-t border-slate-900 pt-1 text-sm font-bold text-slate-900">
                <span>Grand Total:</span><span>{formatINR(invoice.grandTotal)}</span>
              </div>
              <p className="pt-6 text-[11px] font-semibold">For {invoice.sellerName || companySettings.legalName}</p>
              <p className="text-[10px] text-slate-500">Authorised Signatory</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
