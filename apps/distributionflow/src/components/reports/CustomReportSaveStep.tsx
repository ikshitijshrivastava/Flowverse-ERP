import React from 'react';
import {
  Bell,
  Copy,
  Download,
  FileText,
  Home,
  MessageCircle,
  Save,
  Shield,
  Sun,
  Trash2
} from 'lucide-react';
import type { AppLanguage, BeatDayOfWeek } from '../../types/domain';
import type { CustomReportAudienceRole, CustomReportDefinition, CustomReportExecutionResult } from '../../lib/reports/customReportTypes';
import { DATA_SOURCE_SCHEMAS } from '../../lib/reports/customReportEngine';
import { biText } from '../../lib/reports/reportTypes';
import { triggerReportCsvDownload } from '../../lib/reports/reportExportEngine';
import { BEAT_DAYS, pickLabel } from '../../lib/fieldForceEngine';

const AUDIENCE_ROLES: ReadonlyArray<{ id: CustomReportAudienceRole; en: string; hinglish: string }> = [
  { id: 'OWNER', en: 'Owner', hinglish: 'Owner (मालिक)' },
  { id: 'MANAGER', en: 'Manager', hinglish: 'Manager' },
  { id: 'ACCOUNTANT', en: 'Accountant', hinglish: 'Accountant' },
  { id: 'FOS', en: 'Salesman (FOS)', hinglish: 'Salesman (FOS)' }
];

interface Props {
  lang: AppLanguage;
  isHi: boolean;
  inputCls: string;
  draft: CustomReportDefinition;
  setDraft: React.Dispatch<React.SetStateAction<CustomReportDefinition>>;
  execution: CustomReportExecutionResult;
  busyExport: 'pdf' | 'wa' | null;
  finalizeAndSave: (asCopy: boolean) => void;
  handleExportPdf: () => Promise<void>;
  handleShareWhatsApp: () => Promise<void>;
  handleExportJsonFile: () => void;
  onDeleteReport?: (r: CustomReportDefinition) => void;
}

export const CustomReportSaveStep: React.FC<Props> = ({
  lang,
  isHi,
  inputCls,
  draft,
  setDraft,
  execution,
  busyExport,
  finalizeAndSave,
  handleExportPdf,
  handleShareWhatsApp,
  handleExportJsonFile,
  onDeleteReport
}) => (
            <div data-testid="builder-panel-SAVE" className="space-y-4">
              {/* Role Access */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <Shield className="h-4 w-4 text-indigo-600" />
                  {biText(lang, 'Who Can View This Report?', 'यह रिपोर्ट कौन देख सकता है?')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {AUDIENCE_ROLES.map((r) => {
                    const checked = draft.allowedRoles.includes(r.id);
                    const costBlocksFos =
                      r.id === 'FOS' &&
                      (draft.source === 'PURCHASES' ||
                        draft.selectedColumns.some((k) => DATA_SOURCE_SCHEMAS[draft.source].columns.find((c) => c.key === k)?.isCostOrMargin) ||
                        draft.calculatedColumns.some((cc) => cc.requiresCostPermission || cc.preset === 'MARGIN_PCT'));
                    return (
                      <label
                        key={r.id}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                          costBlocksFos
                            ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            : checked
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                              : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`builder-role-${r.id}`}
                          disabled={costBlocksFos}
                          checked={!costBlocksFos && checked}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              allowedRoles: e.target.checked
                                ? Array.from(new Set([...p.allowedRoles, r.id]))
                                : p.allowedRoles.filter((x) => x !== r.id)
                            }))
                          }
                          className="h-4 w-4 accent-indigo-600"
                        />
                        <span>{isHi ? r.hinglish : r.en}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Pin to Home & Add to Morning Brief */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-xs font-bold text-indigo-950">
                  <input
                    type="checkbox"
                    data-testid="builder-pin-home-toggle"
                    checked={Boolean(draft.pinnedToHome)}
                    onChange={(e) => setDraft((p) => ({ ...p, pinnedToHome: e.target.checked }))}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <Home className="h-4 w-4 text-indigo-600" />
                  {biText(lang, 'Pin to Home Dashboard', 'Home पर पिन करें')}
                </label>
                <label className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs font-bold text-amber-950">
                  <input
                    type="checkbox"
                    data-testid="builder-morning-brief-toggle"
                    checked={Boolean(draft.addedToMorningBrief)}
                    onChange={(e) => setDraft((p) => ({ ...p, addedToMorningBrief: e.target.checked }))}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <Sun className="h-4 w-4 text-amber-600" />
                  {biText(lang, 'Add to Morning Brief', 'Morning Brief में जोड़ें')}
                </label>
              </div>

              {/* In-App Reminder (Daily / Weekly — zero email service!) */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-extrabold text-slate-900">
                  <input
                    type="checkbox"
                    data-testid="builder-reminder-toggle"
                    checked={Boolean(draft.reminder?.enabled)}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        reminder: {
                          enabled: e.target.checked,
                          frequency: p.reminder?.frequency ?? 'WEEKLY',
                          weekday: p.reminder?.weekday ?? 'MON',
                          timeHHMM: p.reminder?.timeHHMM ?? '09:00'
                        }
                      }))
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <Bell className="h-4 w-4 text-indigo-600" />
                  {biText(lang, 'In-App Reminder to Open Report', 'ऐप में रिपोर्ट रिमाइंडर सेट करें')}
                </label>
                {draft.reminder?.enabled && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      data-testid="builder-reminder-freq"
                      value={draft.reminder.frequency}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          reminder: { ...(p.reminder!), frequency: e.target.value as 'DAILY' | 'WEEKLY' }
                        }))
                      }
                      className={`rounded-xl border px-3 py-2 text-base ${inputCls}`}
                    >
                      <option value="DAILY">{biText(lang, 'Daily', 'रोज़ाना (Daily)')}</option>
                      <option value="WEEKLY">{biText(lang, 'Weekly', 'साप्ताहिक (Weekly)')}</option>
                    </select>
                    {draft.reminder.frequency === 'WEEKLY' && (
                      <select
                        data-testid="builder-reminder-day"
                        value={draft.reminder.weekday ?? 'MON'}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            reminder: { ...(p.reminder!), weekday: e.target.value as BeatDayOfWeek }
                          }))
                        }
                        className={`rounded-xl border px-3 py-2 text-base ${inputCls}`}
                      >
                        {BEAT_DAYS.map((d) => (
                          <option key={d.code} value={d.code}>{pickLabel(lang, d)}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              {/* Save / Save as Copy / Export / Share Actions */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="builder-save-btn"
                  onClick={() => finalizeAndSave(false)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  <Save className="h-4 w-4" /> {biText(lang, 'Save Report', 'रिपोर्ट सेव करें')}
                </button>
                <button
                  type="button"
                  data-testid="builder-save-copy-btn"
                  onClick={() => finalizeAndSave(true)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-indigo-600 bg-white px-4 py-3 text-sm font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  <Copy className="h-4 w-4" /> {biText(lang, 'Save as Copy', 'कॉपी सेव करें')}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="builder-export-json-btn"
                  onClick={handleExportJsonFile}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
                >
                  <Download className="h-4 w-4" /> {biText(lang, 'Share JSON File', 'JSON फ़ाइल शेयर')}
                </button>
                <button
                  type="button"
                  data-testid="builder-export-csv-btn"
                  onClick={() => triggerReportCsvDownload(execution.asComputedReport)}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4" /> CSV
                </button>
                <button
                  type="button"
                  data-testid="builder-export-pdf-btn"
                  disabled={busyExport !== null}
                  onClick={() => void handleExportPdf()}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <FileText className="h-4 w-4" /> PDF
                </button>
                <button
                  type="button"
                  data-testid="builder-share-wa-btn"
                  disabled={busyExport !== null}
                  onClick={() => void handleShareWhatsApp()}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </button>
                {onDeleteReport && (
                  <button
                    type="button"
                    data-testid="builder-delete-btn"
                    onClick={() => onDeleteReport(draft)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" /> {biText(lang, 'Delete', 'हटाएँ')}
                  </button>
                )}
              </div>
            </div>
);
