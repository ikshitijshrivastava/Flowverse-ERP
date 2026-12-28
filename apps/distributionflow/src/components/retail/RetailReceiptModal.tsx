import React, { useState } from 'react';
import { Download, MessageCircle, Printer, X } from 'lucide-react';
import type { AppLanguage, CompanySettings, RetailBill } from '../../types/domain';
import {
  buildRetailWhatsAppReceiptLink,
  downloadRetailReceiptPdf,
  formatThermalReceiptText,
  ThermalReceiptWidth
} from '../../lib/retailReceiptEngine';
import { rText } from '../../lib/retailFlowConfig';

interface Props {
  bill: RetailBill;
  company: CompanySettings;
  lang: AppLanguage;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const RetailReceiptModal: React.FC<Props> = ({
  bill,
  company,
  lang,
  onClose,
  onNotify
}) => {
  const [width, setWidth] = useState<ThermalReceiptWidth>('58mm');
  const receiptText = formatThermalReceiptText(bill, company, width);
  const wa = buildRetailWhatsAppReceiptLink({
    bill,
    companyName: company.legalName,
    upiId: company.upiId,
    lang
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Retail Receipt Preview"
      data-testid="retail-receipt-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl space-y-3 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 print:hidden">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {bill.billNumber} • {rText(lang, 'Receipt Ready', 'रसीद तैयार है')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {bill.documentType} • {bill.syncStatus === 'SYNCED' ? 'Synced' : 'Saved on Device (Offline-Safe)'}
            </p>
          </div>
          <button
            type="button"
            data-testid="retail-receipt-close-btn"
            onClick={onClose}
            aria-label="Close receipt"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 58mm / 80mm Width Switch */}
        <div className="grid grid-cols-2 gap-2 print:hidden">
          {(['58mm', '80mm'] as const).map((w) => (
            <button
              key={w}
              type="button"
              data-testid={`retail-receipt-width-${w}`}
              onClick={() => setWidth(w)}
              className={`min-h-[44px] rounded-xl border-2 text-xs font-extrabold ${
                width === w
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {w} Thermal ({w === '58mm' ? '32 col' : '48 col'})
            </button>
          ))}
        </div>

        <pre
          data-testid="retail-thermal-preview"
          className={`mx-auto overflow-x-auto rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-tight text-slate-900 ${
            width === '58mm' ? 'max-w-[270px]' : 'max-w-[390px]'
          }`}
        >
          {receiptText}
        </pre>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 print:hidden">
          <button
            type="button"
            data-testid="retail-receipt-print-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && window.print) window.print();
            }}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white"
          >
            <Printer className="h-4 w-4" />
            <span>{rText(lang, 'Print', 'प्रिंट')}</span>
          </button>
          <button
            type="button"
            data-testid="retail-receipt-pdf-btn"
            onClick={() => {
              const fn = downloadRetailReceiptPdf(bill, company);
              onNotify(rText(lang, `Downloaded ${fn}`, `${fn} डाउनलोड हो गया`));
            }}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white"
          >
            <Download className="h-4 w-4" />
            <span>PDF</span>
          </button>
          <a
            data-testid="retail-receipt-whatsapp-link"
            href={wa.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
