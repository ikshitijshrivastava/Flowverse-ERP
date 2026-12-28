import React from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import type { CustomChartColorTheme, CustomChartConfig, CustomChartViewType, CustomReportDefinition, CustomReportExecutionResult } from '../../lib/reports/customReportTypes';
import { COLOR_THEMES } from '../../lib/reports/customReportEngine';
import { biText } from '../../lib/reports/reportTypes';
import { NumericInput } from '../NumericInput';
import { ReportChartRenderer } from './ReportCharts';

const CHART_TYPE_CHOICES: ReadonlyArray<{ id: CustomChartViewType; en: string; hinglish: string }> = [
  { id: 'bar', en: 'Bar', hinglish: 'Bar चार्ट' },
  { id: 'horizontal_bar', en: 'Horizontal Bar', hinglish: 'Horizontal Bar' },
  { id: 'line', en: 'Line', hinglish: 'Line चार्ट' },
  { id: 'donut', en: 'Donut', hinglish: 'Donut चार्ट' },
  { id: 'progress_gauge', en: 'Progress Bar', hinglish: 'Progress बार' },
  { id: 'table', en: 'Table Only', hinglish: 'सिर्फ़ Table' }
];

interface Props {
  lang: AppLanguage;
  isHi: boolean;
  darkMode: boolean;
  inputCls: string;
  draft: CustomReportDefinition;
  activeChart: CustomChartConfig;
  activeChartIdx: number;
  setActiveChartIdx: (i: number) => void;
  handleRemoveChart: (i: number) => void;
  handleAddMiniDashboardChart: () => void;
  updateActiveChart: (patch: Partial<CustomChartConfig>) => void;
  execution: CustomReportExecutionResult;
}

export const CustomReportChartsStep: React.FC<Props> = ({
  lang,
  isHi,
  darkMode,
  inputCls,
  draft,
  activeChart,
  activeChartIdx,
  setActiveChartIdx,
  handleRemoveChart,
  handleAddMiniDashboardChart,
  updateActiveChart,
  execution
}) => (
            <div data-testid="builder-panel-CHARTS" className="space-y-4">
              {/* Mini-Dashboard Chart Slots (up to 3) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {draft.charts.map((c, idx) => (
                  <div key={c.id} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      data-testid={`builder-chart-slot-${idx}`}
                      onClick={() => setActiveChartIdx(idx)}
                      className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        activeChartIdx === idx
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {biText(lang, `Chart ${idx + 1}`, `चार्ट ${idx + 1}`)}
                    </button>
                    {draft.charts.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove Chart ${idx + 1}`}
                        onClick={() => handleRemoveChart(idx)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {draft.charts.length < 3 && (
                  <button
                    type="button"
                    data-testid="builder-add-chart-btn"
                    onClick={handleAddMiniDashboardChart}
                    className="flex min-h-[42px] items-center gap-1 rounded-xl border border-dashed border-indigo-400 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> {biText(lang, 'Add Chart', 'चार्ट जोड़ें')}
                  </button>
                )}
              </div>

              {/* 3 Small Visual "Suggested Charts" Previews */}
              <div data-testid="builder-suggested-charts" className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-700">
                  <Sparkles className="h-4 w-4" />
                  {biText(lang, 'Suggested Charts (Tap any preview)', 'सुझाए गए चार्ट (प्रीव्यू पर tap करें)')}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {execution.suggestions.map((sugg, sIdx) => (
                    <button
                      key={sugg.type}
                      type="button"
                      data-testid={`suggested-chart-card-${sIdx}`}
                      onClick={() => updateActiveChart({ type: sugg.type })}
                      className={`flex flex-col items-start rounded-xl border-2 p-2 text-left transition ${
                        activeChart.type === sugg.type
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 bg-slate-50 hover:border-indigo-300'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold text-indigo-900">
                        {isHi ? sugg.reasonHinglish : sugg.reasonEn}
                      </span>
                      <div className="pointer-events-none mt-1 w-full overflow-hidden rounded-lg opacity-90">
                        <ReportChartRenderer
                          spec={{ ...sugg.previewSpec, title: '', showValues: false }}
                          lang={lang}
                          darkMode={false}
                          compact
                          activeDrillKey={null}
                          onSelectDrill={() => {}}
                          emptyStateMessage={biText(lang, 'Preview', 'प्रीव्यू')}
                          emptyStateActionLabel=""
                          onEmptyAction={() => {}}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Switcher: Bar, Horizontal Bar, Line, Donut, Progress Bar, Table */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold">{biText(lang, 'Chart / View Type', 'चार्ट का प्रकार')}</p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {CHART_TYPE_CHOICES.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      data-testid={`builder-chart-type-${ch.id}`}
                      onClick={() => updateActiveChart({ type: ch.id })}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                        activeChart.type === ch.id
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      {isHi ? ch.hinglish : ch.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chart Options: Title, Show Values, Top N + Others, Compare Previous, Target Line, Color Theme */}
              <div className="space-y-2.5">
                <input
                  type="text"
                  data-testid="builder-chart-title-input"
                  value={activeChart.title}
                  onChange={(e) => updateActiveChart({ title: e.target.value })}
                  placeholder={biText(lang, 'Chart Title', 'चार्ट शीर्षक')}
                  className={`w-full rounded-xl border px-3 py-2 text-base ${inputCls}`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      data-testid="builder-show-values-toggle"
                      checked={activeChart.showValues}
                      onChange={(e) => updateActiveChart({ showValues: e.target.checked })}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    {biText(lang, 'Show Values', 'मान दिखाएँ')}
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      data-testid="builder-compare-prev-toggle"
                      checked={activeChart.comparePreviousPeriod}
                      onChange={(e) => updateActiveChart({ comparePreviousPeriod: e.target.checked })}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    {biText(lang, 'Compare Prev Period', 'पिछली अवधि से तुलना')}
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">{biText(lang, 'Top N + Others', 'Top N + अन्य')}</label>
                    <NumericInput
                      min={3}
                      max={20}
                      value={activeChart.topN}
                      onChange={(v) => updateActiveChart({ topN: Math.max(3, Math.min(20, v)) })}
                      className={`w-full rounded-xl border px-3 py-2 text-base font-bold ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">{biText(lang, 'Target Line (Optional)', 'Target रेखा (Optional)')}</label>
                    <NumericInput
                      min={0}
                      value={activeChart.targetLineValue ?? 0}
                      onChange={(v) => updateActiveChart({ targetLineValue: v > 0 ? v : undefined })}
                      className={`w-full rounded-xl border px-3 py-2 text-base font-bold ${inputCls}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'Colour Theme', 'रंग थीम')}</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        data-testid={`builder-theme-${th.id}`}
                        onClick={() => updateActiveChart({ colorTheme: th.id as CustomChartColorTheme })}
                        className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                          activeChart.colorTheme === th.id
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: th.swatch }} />
                        {isHi ? th.labelHinglish : th.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
);
