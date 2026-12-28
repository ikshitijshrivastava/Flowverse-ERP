import React from 'react';
import type { AppLanguage } from '../../types/domain';
import type { AppTabId } from '../../lib/helpIndex';
import type { CustomReportExecutionResult } from '../../lib/reports/customReportTypes';
import { biText, type ReportTableRow } from '../../lib/reports/reportTypes';
import { ReportChartRenderer } from './ReportCharts';

interface Props {
  lang: AppLanguage;
  darkMode: boolean;
  cardCls: string;
  execution: CustomReportExecutionResult;
  previewRows: ReportTableRow[];
  drillKey: string | null;
  setDrillKey: (k: string | null) => void;
  onNavigateTab: (tab: AppTabId) => void;
  mainSvgRef: React.RefObject<SVGSVGElement>;
  secondSvgRef: React.RefObject<SVGSVGElement>;
}

export const CustomReportPreviewPane: React.FC<Props> = ({
  lang,
  darkMode,
  cardCls,
  execution,
  previewRows,
  drillKey,
  setDrillKey,
  onNavigateTab,
  mainSvgRef,
  secondSvgRef
}) => (
        <div data-testid="builder-live-preview" className="min-w-0 space-y-4 lg:col-span-7">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {execution.summaryCards.map((c) => (
              <div key={c.label} className={`rounded-2xl border p-3 shadow-sm ${cardCls}`}>
                <p className="text-[11px] font-bold opacity-75">{c.label}</p>
                <p className="mt-1 truncate text-base font-extrabold">{c.value}</p>
                {c.sublabel && <p className="text-[11px] opacity-70">{c.sublabel}</p>}
              </div>
            ))}
          </div>

          {/* Live Charts (1 to 3 charts!) */}
          <div className="space-y-3">
            {execution.charts.map(({ config, spec }, idx) =>
              config.type === 'table' ? null : (
                <ReportChartRenderer
                  key={`${spec.id}-${config.type}-${config.colorTheme}`}
                  spec={spec}
                  lang={lang}
                  darkMode={darkMode}
                  compact={idx > 0}
                  activeDrillKey={drillKey}
                  onSelectDrill={(k) => setDrillKey(k)}
                  emptyStateMessage={execution.asComputedReport.emptyStateMessage}
                  emptyStateActionLabel={execution.asComputedReport.emptyStateActionLabel}
                  onEmptyAction={() => onNavigateTab('dashboard')}
                  svgRef={idx === 0 ? mainSvgRef : idx === 1 ? secondSvgRef : undefined}
                />
              )
            )}
          </div>

          {/* Live Data Preview Table (Stacked Cards on 375px Phone, Table on 768px+ Tablet) */}
          <div className={`rounded-2xl border p-4 shadow-sm space-y-2.5 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider opacity-80">
                {biText(lang, 'Live Preview Rows', 'लाइव प्रीव्यू')} ({previewRows.length})
              </h3>
              {drillKey && (
                <button
                  type="button"
                  onClick={() => setDrillKey(null)}
                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700"
                >
                  {biText(lang, 'Show All', 'सभी दिखाएँ')}
                </button>
              )}
            </div>

            {previewRows.length === 0 ? (
              <p className="text-xs opacity-70">{execution.asComputedReport.emptyStateMessage}</p>
            ) : (
              <>
                <div className="space-y-2 md:hidden">
                  {previewRows.slice(0, 12).map((row) => (
                    <div key={row.id} className={`rounded-xl border p-3 text-xs space-y-1 ${darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'}`}>
                      {execution.columns.map((col) => (
                        <div key={col.key} className="flex justify-between gap-2">
                          <span className="opacity-70">{col.label}</span>
                          <span className="font-bold text-right">{row.cells[col.key] ?? '—'}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 opacity-75">
                        {execution.columns.map((col) => (
                          <th key={col.key} className={`px-2.5 py-2 font-bold ${col.align === 'right' ? 'text-right' : 'text-left'}`}>
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewRows.slice(0, 20).map((row) => (
                        <tr key={row.id}>
                          {execution.columns.map((col) => (
                            <td key={col.key} className={`px-2.5 py-2 font-medium ${col.align === 'right' ? 'text-right' : 'text-left'}`}>
                              {row.cells[col.key] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
);
