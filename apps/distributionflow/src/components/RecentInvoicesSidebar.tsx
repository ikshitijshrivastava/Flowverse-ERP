import React, { useState } from 'react';
import {
  Ban, Download, Edit3, Eye, History, IndianRupee, MessageCircle, RotateCcw
} from 'lucide-react';
import {
  AppLanguage,
  CompanySettings,
  CreditNote,
  GSTInvoice,
  Retailer,
  UserProfile
} from '../types/domain';
import { buildWhatsAppInvoiceUrl } from '../lib/enterpriseOpsEngine';
import { EXCEPTION_META } from '../lib/exceptionEngine';
import { formatINR } from '../lib/indianFormat';
import { canSameDayEditOrCancelInvoice } from '../lib/quickSaleEngine';
import { hasPermission } from '../lib/rbac';
import { formatHistoryWindowLabel, formatLoadOlderButtonLabel } from '../lib/sparkQuotaEngine';
import { t } from '../lib/i18n';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  retailers: Retailer[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  historyWindowDays?: number | null;
  downloadingPdfId: string | null;
  canSameDayEdit: boolean;
  canCancel: boolean;
  onLoadOlderHistory?: () => void;
  onDownloadPdf: (inv: GSTInvoice) => void;
  onSharePdfWhatsApp: (inv: GSTInvoice) => void;
  onPreviewInvoice: (inv: GSTInvoice) => void;
  onOpenCreditNote: (inv: GSTInvoice) => void;
  onQuickCollect?: (retailerId: string, balanceDue: number) => void;
  onEditInvoice: (inv: GSTInvoice) => void;
  onCancelInvoice: (inv: GSTInvoice) => void;
}

export const RecentInvoicesSidebar: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  retailers,
  invoices,
  creditNotes,
  historyWindowDays = 90,
  downloadingPdfId,
  canSameDayEdit,
  canCancel,
  onLoadOlderHistory,
  onDownloadPdf,
  onSharePdfWhatsApp,
  onPreviewInvoice,
  onOpenCreditNote,
  onQuickCollect,
  onEditInvoice,
  onCancelInvoice
}) => {
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  return (
    <div className="min-w-0 max-w-full space-y-4 lg:col-span-2">
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-slate-900">Recent GST Invoices ({invoices.length})</h2>
            <p className="text-[11px] text-slate-500">Showing: {formatHistoryWindowLabel(historyWindowDays)}</p>
          </div>
          {onLoadOlderHistory && formatLoadOlderButtonLabel(historyWindowDays) && (
            <button
              type="button"
              onClick={onLoadOlderHistory}
              className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <History className="h-3.5 w-3.5" /> {formatLoadOlderButtonLabel(historyWindowDays)}
            </button>
          )}
        </div>
        <div className="space-y-2.5 max-h-[360px] overflow-y-auto">
          {invoices.length === 0 ? (
            <p className="text-xs text-slate-500">No invoices generated yet.</p>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-slate-100 p-3 text-xs space-y-1.5">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {inv.invoiceNumber}
                    {inv.documentType === 'BILL_OF_SUPPLY' && (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-700">
                        Bill of Supply
                      </span>
                    )}
                    {inv.exceptionOverride && (
                      <span
                        title={`Exception (${EXCEPTION_META[inv.exceptionOverride.type].shortLabel}): ${inv.exceptionOverride.reason}`}
                        className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900"
                      >
                        Exception
                      </span>
                    )}
                  </span>
                  <span>{formatINR(inv.grandTotal)}</span>
                </div>
                <p className="text-slate-600">{inv.retailerName}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{inv.invoiceDate} • {inv.supplyType}</span>
                  <span className={inv.status === 'PAID' ? 'font-semibold text-emerald-600' : 'font-semibold text-amber-600'}>
                    {inv.status} (Due: {formatINR(inv.balanceDue)})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={downloadingPdfId === inv.id}
                    onClick={() => onDownloadPdf(inv)}
                    className="flex items-center justify-center gap-1 rounded-lg bg-indigo-600 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" /> {downloadingPdfId === inv.id ? 'Generating...' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    data-testid={`share-pdf-wa-${inv.id}`}
                    disabled={downloadingPdfId === inv.id}
                    onClick={() => onSharePdfWhatsApp(inv)}
                    className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> {t(lang, 'qsSharePdfWhatsapp')}
                  </button>
                  <a
                    href={buildWhatsAppInvoiceUrl(
                      retailers.find((r) => r.id === inv.retailerId)?.phone ?? '',
                      inv,
                      companySettings
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Share on WhatsApp (Text + UPI Link)
                  </a>
                  <button
                    type="button"
                    onClick={() => onPreviewInvoice(inv)}
                    className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview / Print
                  </button>
                  {hasPermission(user, 'generate_gst_invoice') && inv.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => onOpenCreditNote(inv)}
                      className="flex items-center justify-center gap-1 rounded-lg bg-amber-50 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Credit Note
                    </button>
                  )}
                  {onQuickCollect && inv.balanceDue > 0 && inv.status !== 'CANCELLED' && hasPermission(user, 'record_collections') && (
                    <button
                      type="button"
                      onClick={() => onQuickCollect(inv.retailerId, inv.balanceDue)}
                      className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-indigo-50 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <IndianRupee className="h-3.5 w-3.5" /> Collect Due ({formatINR(inv.balanceDue)})
                    </button>
                  )}
                  {(() => {
                    const sameDay = canSameDayEditOrCancelInvoice(inv);
                    return (
                      <>
                        {sameDay.allowed && hasPermission(user, 'generate_gst_invoice') && canSameDayEdit && (
                          <button
                            type="button"
                            data-testid={`same-day-edit-btn-${inv.id}`}
                            onClick={() => onEditInvoice(inv)}
                            className="flex items-center justify-center gap-1 rounded-lg bg-indigo-50 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Edit3 className="h-3 w-3" /> Same-Day Edit
                          </button>
                        )}
                        {sameDay.allowed && hasPermission(user, 'cancel_gst_invoice') && canCancel && (
                          <button
                            type="button"
                            data-testid={`same-day-cancel-btn-${inv.id}`}
                            onClick={() => onCancelInvoice(inv)}
                            className="flex items-center justify-center gap-1 rounded-lg bg-rose-50 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Ban className="h-3 w-3" /> Same-Day Cancel
                          </button>
                        )}
                        {!sameDay.allowed && inv.status === 'UNPAID' && (
                          <p className="col-span-2 rounded-lg bg-slate-50 px-2 py-1 text-[10px] text-slate-500">
                            Same-day edit/cancel closed ({inv.invoiceDate}) — use <strong>Credit Note</strong>.
                          </p>
                        )}
                        {inv.editHistory && inv.editHistory.length > 0 && (
                          <div className="col-span-2 space-y-1">
                            <button
                              type="button"
                              onClick={() => setExpandedHistoryId((cur) => (cur === inv.id ? null : inv.id))}
                              className="text-[10px] font-bold text-indigo-700 underline"
                            >
                              {expandedHistoryId === inv.id
                                ? 'Hide Edit History'
                                : `View Edit History (${inv.editHistory.length} revision${inv.editHistory.length > 1 ? 's' : ''})`}
                            </button>
                            {expandedHistoryId === inv.id && (
                              <div className="space-y-1 rounded-lg border border-indigo-100 bg-indigo-50/40 p-2 text-[10px]">
                                {inv.editHistory.map((h, hIdx) => (
                                  <div key={hIdx} className="border-b border-indigo-100 pb-1 last:border-0 last:pb-0">
                                    <p className="font-semibold text-slate-800">
                                      {formatINR(h.previousGrandTotal)} → {formatINR(h.newGrandTotal)} • by {h.editedBy}
                                    </p>
                                    <p className="text-slate-600">Reason: &ldquo;{h.reason}&rdquo;</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2.5">
        <h2 className="font-semibold text-slate-900">Issued GST Credit Notes ({creditNotes.length})</h2>
        {creditNotes.length === 0 ? (
          <p className="text-xs text-slate-500">No sales return credit notes issued yet.</p>
        ) : (
          creditNotes.slice(0, 6).map((cn) => (
            <div key={cn.id} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3 text-xs space-y-0.5">
              <div className="flex justify-between font-semibold text-slate-900">
                <span>{cn.creditNoteNumber}</span>
                <span className="text-rose-700">-{formatINR(cn.totalCredit)}</span>
              </div>
              <p className="text-[11px] text-slate-600">
                Against {cn.invoiceNumber ?? cn.invoiceId} • {cn.reason} • {cn.date}
              </p>
              <p className="text-[11px] text-slate-500">
                Tax Reversal: CGST {formatINR(cn.cgstAmount)} • SGST {formatINR(cn.sgstAmount)} • IGST {formatINR(cn.igstAmount)}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
