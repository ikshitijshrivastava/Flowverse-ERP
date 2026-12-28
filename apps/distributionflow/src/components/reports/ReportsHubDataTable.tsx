import React from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import { normalizeIndianPhoneForLinks } from '../../lib/indianFormat';
import { biText, type ComputedReport, type ReportTableRow } from '../../lib/reports/reportTypes';

interface Props {
  lang: AppLanguage;
  darkMode: boolean;
  cardSurface: string;
  report: ComputedReport;
  displayedRows: ReportTableRow[];
}

export const ReportsHubDataTable: React.FC<Props> = ({
  lang,
  darkMode,
  cardSurface,
  report,
  displayedRows
}) => (
          <div className={`rounded-2xl border p-4 shadow-sm space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {biText(lang, 'Detailed Breakdown', 'विस्तृत विवरण')} ({displayedRows.length})
              </h3>
            </div>

            {displayedRows.length === 0 ? (
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {report.emptyStateMessage}
              </p>
            ) : (
              <>
                {/* Phone Stacked Cards (< md) */}
                <div data-testid="report-phone-cards" className="space-y-2.5 md:hidden">
                  {displayedRows.map((row) => (
                    <div
                      key={row.id}
                      className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                        darkMode ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      {report.columns.map((col, ci) => (
                        <div key={col.key} className="flex items-center justify-between gap-2">
                          <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>{col.label}</span>
                          <span className={ci === 0 ? 'font-extrabold text-right' : 'font-semibold text-right'}>
                            {row.cells[col.key] ?? '—'}
                          </span>
                        </div>
                      ))}
                      {row.phoneForCall && (
                        <div className="grid grid-cols-2 gap-2 pt-1.5">
                          <a
                            href={`tel:+${normalizeIndianPhoneForLinks(row.phoneForCall)}`}
                            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                          >
                            <Phone className="h-3.5 w-3.5" /> {biText(lang, 'Call', 'कॉल करें')}
                          </a>
                          <a
                            href={`https://wa.me/${normalizeIndianPhoneForLinks(row.phoneForCall)}?text=${encodeURIComponent(row.whatsappText || '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Tablet / Desktop Table (md:+) */}
                <div data-testid="report-desktop-table" className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className={`border-b ${darkMode ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-500'}`}>
                        {report.columns.map((col) => (
                          <th key={col.key} className={`px-3 py-2 font-bold ${col.align === 'right' ? 'text-right' : 'text-left'}`}>
                            {col.label}
                          </th>
                        ))}
                        {displayedRows.some((r) => r.phoneForCall) && (
                          <th className="px-3 py-2 text-right font-bold">{biText(lang, 'Follow-Up', 'संपर्क')}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${darkMode ? 'divide-slate-800' : 'divide-slate-100'}`}>
                      {displayedRows.map((row) => (
                        <tr key={row.id}>
                          {report.columns.map((col) => (
                            <td key={col.key} className={`px-3 py-2.5 font-medium ${col.align === 'right' ? 'text-right' : 'text-left'}`}>
                              {row.cells[col.key] ?? '—'}
                            </td>
                          ))}
                          {displayedRows.some((r) => r.phoneForCall) && (
                            <td className="px-3 py-2 text-right">
                              {row.phoneForCall && (
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={`tel:+${normalizeIndianPhoneForLinks(row.phoneForCall)}`}
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-200"
                                  >
                                    <Phone className="h-3.5 w-3.5" /> Call
                                  </a>
                                  <a
                                    href={`https://wa.me/${normalizeIndianPhoneForLinks(row.phoneForCall)}?text=${encodeURIComponent(row.whatsappText || '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                                  </a>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
);
