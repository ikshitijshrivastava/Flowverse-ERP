import React, { useState } from 'react';
import { BookText, Download, Printer, MessageCircle } from 'lucide-react';
import {
  AppLanguage,
  CompanySettings,
  CreditNote,
  GSTInvoice,
  PaymentReceipt,
  Retailer,
  UserProfile
} from '../types/domain';
import {
  buildLedgerCsv,
  buildRetailerLedger,
  buildWhatsAppStatementUrl
} from '../lib/bulkOpsEngine';
import { formatINR } from '../lib/indianFormat';
import { t } from '../lib/i18n';
import { filterRetailersForUser } from '../lib/stakeholderIsolationEngine';

interface Props {
  user?: UserProfile;
  lang?: AppLanguage;
  companySettings: CompanySettings;
  retailers: Retailer[];
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  creditNotes: CreditNote[];
  onNotify: (msg: string) => void;
}

export const PartyLedgerPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  companySettings,
  retailers,
  invoices,
  payments,
  creditNotes,
  onNotify
}) => {
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(retailers[0]?.id ?? '');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const isRetailerRole = user?.role === 'retailer';
  const scopedRetailers = user ? filterRetailersForUser(retailers, user) : retailers;
  const retailer = isRetailerRole
    ? scopedRetailers[0]
    : scopedRetailers.find((r) => r.id === selectedRetailerId) ?? scopedRetailers[0];

  if (!retailer) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm">
        Add at least one Retailer in <strong>Masters</strong> to view Party Ledger Statements.
      </div>
    );
  }

  const ledger = buildRetailerLedger(
    retailer,
    invoices,
    payments,
    creditNotes,
    fromDate || undefined,
    toDate || undefined
  );

  const handleExportCsv = () => {
    const csv = buildLedgerCsv(ledger);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-${retailer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported Party Ledger CSV for ${retailer.name}.`);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Controls */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookText className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-slate-900">{t(lang, 'ledgerHeader')}</h2>
              <p className="text-xs text-slate-500">
                Chronological Debit / Credit running balance across GST Invoices, Credit Notes &amp; Receipts
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={buildWhatsAppStatementUrl(retailer, ledger, companySettings)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Statement
            </a>
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> {t(lang, 'exportCsvBtn')}
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" /> {t(lang, 'printPdfBtn')}
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-600">Select Retailer / Party</label>
            {isRetailerRole ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2.5 font-semibold text-indigo-900">
                {retailer.name} (My Account Statement)
              </div>
            ) : (
              <select
                value={retailer.id}
                onChange={(e) => setSelectedRetailerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-medium"
              >
                {scopedRetailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.territory})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-600">From Date (Optional)</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-600">To Date (Optional)</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          </div>
        </div>
      </div>

      {/* Printable Party Statement Sheet */}
      <div className="print-only-container rounded-2xl bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">STATEMENT OF ACCOUNT (LEDGER)</p>
            <h3 className="text-lg font-bold text-slate-900">{companySettings.legalName}</h3>
            {companySettings.gstin && <p className="text-xs text-slate-600">GSTIN: <span className="font-mono">{companySettings.gstin}</span></p>}
          </div>
          <div className="text-right text-xs">
            <p className="text-sm font-bold text-slate-900">{retailer.name}</p>
            <p className="text-slate-600">{retailer.address}, {retailer.city}</p>
            <p className="text-slate-600">Phone: {retailer.phone}{retailer.gstin ? ` • GSTIN: ${retailer.gstin}` : ''}</p>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-500">Opening Balance</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">{formatINR(ledger.openingBalance)}</p>
          </div>
          <div className="rounded-xl bg-rose-50 p-3">
            <p className="text-rose-700">Total Billed (Dr)</p>
            <p className="mt-0.5 text-base font-bold text-rose-800">{formatINR(ledger.totalDebit)}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <p className="text-emerald-700">Total Receipts / CN (Cr)</p>
            <p className="mt-0.5 text-base font-bold text-emerald-800">{formatINR(ledger.totalCredit)}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-3">
            <p className="text-indigo-700">Net Closing Balance</p>
            <p className="mt-0.5 text-base font-bold text-indigo-900">{formatINR(ledger.closingBalance)}</p>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-200 text-left text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="border border-slate-200 p-2.5">Date</th>
                <th className="border border-slate-200 p-2.5">Voucher No</th>
                <th className="border border-slate-200 p-2.5">Particulars</th>
                <th className="border border-slate-200 p-2.5 text-right">Debit (₹)</th>
                <th className="border border-slate-200 p-2.5 text-right">Credit (₹)</th>
                <th className="border border-slate-200 p-2.5 text-right">Balance (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-slate-50/70 font-medium">
                <td className="border border-slate-200 p-2.5">{fromDate || 'Start'}</td>
                <td className="border border-slate-200 p-2.5 font-mono">—</td>
                <td className="border border-slate-200 p-2.5">Opening Balance Brought Forward</td>
                <td className="border border-slate-200 p-2.5 text-right">—</td>
                <td className="border border-slate-200 p-2.5 text-right">—</td>
                <td className="border border-slate-200 p-2.5 text-right font-bold">{formatINR(ledger.openingBalance)}</td>
              </tr>
              {ledger.entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="border border-slate-200 p-5 text-center text-slate-400">
                    No transactions recorded for this retailer in the selected date range.
                  </td>
                </tr>
              ) : (
                ledger.entries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="border border-slate-200 p-2.5 whitespace-nowrap">{e.date}</td>
                    <td className="border border-slate-200 p-2.5 font-mono font-semibold">{e.voucherNumber}</td>
                    <td className="border border-slate-200 p-2.5">{e.particulars}</td>
                    <td className="border border-slate-200 p-2.5 text-right text-rose-700">
                      {e.debit > 0 ? formatINR(e.debit) : '—'}
                    </td>
                    <td className="border border-slate-200 p-2.5 text-right text-emerald-700">
                      {e.credit > 0 ? formatINR(e.credit) : '—'}
                    </td>
                    <td className="border border-slate-200 p-2.5 text-right font-semibold text-slate-900">
                      {formatINR(e.runningBalance)}
                    </td>
                  </tr>
                ))
              )}
              <tr className="bg-indigo-50 font-bold text-slate-900">
                <td colSpan={3} className="border border-slate-200 p-2.5 text-right">Closing Totals</td>
                <td className="border border-slate-200 p-2.5 text-right">{formatINR(ledger.totalDebit)}</td>
                <td className="border border-slate-200 p-2.5 text-right">{formatINR(ledger.totalCredit)}</td>
                <td className="border border-slate-200 p-2.5 text-right text-indigo-900">{formatINR(ledger.closingBalance)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
