import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import type { CustomFormulaPreset, CustomReportDefinition, DataSourceColumnDef } from '../../lib/reports/customReportTypes';
import { FORMULA_PRESETS } from '../../lib/reports/customReportEngine';
import { biText } from '../../lib/reports/reportTypes';
import { NumericInput } from '../NumericInput';

interface Props {
  lang: AppLanguage;
  isHi: boolean;
  inputCls: string;
  draft: CustomReportDefinition;
  setDraft: React.Dispatch<React.SetStateAction<CustomReportDefinition>>;
  permittedCols: DataSourceColumnDef[];
  numericCols: DataSourceColumnDef[];
  formulaLabel: string;
  setFormulaLabel: (v: string) => void;
  formulaPreset: CustomFormulaPreset;
  setFormulaPreset: (v: CustomFormulaPreset) => void;
  formulaFieldA: string;
  setFormulaFieldA: (v: string) => void;
  formulaFieldB: string;
  setFormulaFieldB: (v: string) => void;
  handleAddCalculatedColumn: () => void;
}

export const CustomReportFormulasStep: React.FC<Props> = ({
  lang,
  isHi,
  inputCls,
  draft,
  setDraft,
  permittedCols,
  numericCols,
  formulaLabel,
  setFormulaLabel,
  formulaPreset,
  setFormulaPreset,
  formulaFieldA,
  setFormulaFieldA,
  formulaFieldB,
  setFormulaFieldB,
  handleAddCalculatedColumn
}) => (
            <div data-testid="builder-panel-FORMULAS" className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
                <p className="text-xs font-extrabold text-indigo-950">
                  {biText(lang, 'Add Calculated Column (Pick from Menu — No Code)', 'कैलकुलेटेड कॉलम जोड़ें (मेनू से चुनें — बिना कोडिंग)')}
                </p>
                <input
                  type="text"
                  data-testid="formula-label-input"
                  aria-label="Calculated Column Name"
                  value={formulaLabel}
                  onChange={(e) => setFormulaLabel(e.target.value)}
                  placeholder={biText(lang, 'Column Name (e.g. Achievement %)', 'कॉलम नाम (जैसे: Achievement %)')}
                  className={`w-full rounded-xl border px-3 py-2 text-base ${inputCls}`}
                />
                <select
                  data-testid="formula-preset-select"
                  value={formulaPreset}
                  onChange={(e) => setFormulaPreset(e.target.value as CustomFormulaPreset)}
                  className={`w-full rounded-xl border px-3 py-2 text-base ${inputCls}`}
                >
                  {FORMULA_PRESETS.filter((fp) => !fp.requiresCostPermission || permittedCols.some((c) => c.isCostOrMargin)).map((fp) => (
                    <option key={fp.preset} value={fp.preset}>
                      {isHi ? fp.labelHinglish : fp.labelEn}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Field A</label>
                    <select
                      data-testid="formula-field-a"
                      value={formulaFieldA || numericCols[0]?.key || ''}
                      onChange={(e) => setFormulaFieldA(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2 text-base ${inputCls}`}
                    >
                      {numericCols.map((c) => (
                        <option key={c.key} value={c.key}>{isHi ? c.labelHinglish : c.labelEn}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold">Field B</label>
                    <select
                      data-testid="formula-field-b"
                      value={formulaFieldB || numericCols[1]?.key || '__COUNT__'}
                      onChange={(e) => setFormulaFieldB(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2 text-base ${inputCls}`}
                    >
                      {numericCols.map((c) => (
                        <option key={c.key} value={c.key}>{isHi ? c.labelHinglish : c.labelEn}</option>
                      ))}
                      <option value="__COUNT__">{biText(lang, 'Row Count', 'कुल गिनती')}</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="add-formula-col-btn"
                  onClick={handleAddCalculatedColumn}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" /> {biText(lang, 'Add Formula Column', 'फ़ॉर्मूला कॉलम जोड़ें')}
                </button>
              </div>

              {draft.calculatedColumns.length > 0 && (
                <div className="space-y-1.5">
                  {draft.calculatedColumns.map((cc) => (
                    <div key={cc.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-bold text-slate-800">{cc.label} ({cc.preset})</span>
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, calculatedColumns: p.calculatedColumns.filter((x) => x.id !== cc.id) }))}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Conditional Colours (Red < 80%, Amber 80-100%, Green > 100%) */}
              <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-extrabold text-emerald-950">
                  <input
                    type="checkbox"
                    data-testid="cond-color-toggle"
                    checked={draft.conditionalColors.enabled}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        conditionalColors: { ...p.conditionalColors, enabled: e.target.checked }
                      }))
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                  {biText(lang, 'Conditional Colours (Red <80%, Amber 80–100%, Green >100%)', 'रंग नियम (80% से कम लाल, 80–100% पीला, 100%+ हरा)')}
                </label>

                {draft.conditionalColors.enabled && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold">{biText(lang, 'Target Value', 'Target मान')}</label>
                      <NumericInput
                        min={1}
                        value={draft.conditionalColors.targetValue}
                        onChange={(v) => setDraft((p) => ({ ...p, conditionalColors: { ...p.conditionalColors, targetValue: v } }))}
                        className={`w-full rounded-xl border px-2.5 py-2 text-base font-bold ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold">{biText(lang, 'Red Below %', 'लाल सीमा %')}</label>
                      <NumericInput
                        min={1}
                        max={100}
                        value={draft.conditionalColors.redBelowPct}
                        onChange={(v) => setDraft((p) => ({ ...p, conditionalColors: { ...p.conditionalColors, redBelowPct: v } }))}
                        className={`w-full rounded-xl border px-2.5 py-2 text-base font-bold ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold">{biText(lang, 'Green Above %', 'हरा सीमा %')}</label>
                      <NumericInput
                        min={1}
                        max={200}
                        value={draft.conditionalColors.greenAbovePct}
                        onChange={(v) => setDraft((p) => ({ ...p, conditionalColors: { ...p.conditionalColors, greenAbovePct: v } }))}
                        className={`w-full rounded-xl border px-2.5 py-2 text-base font-bold ${inputCls}`}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
);
