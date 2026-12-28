import React, { useEffect, useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  MousePointerClick,
  Play,
  Square
} from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import {
  buildUsabilityReportByJourney,
  buildUsabilityReportCsv,
  FIVE_SCRIPTED_USABILITY_JOURNEYS,
  loadUsabilityRuns,
  recordUsabilityJourneyRun,
  USABILITY_MAX_SECONDS_BUDGET,
  USABILITY_MAX_TAPS_BUDGET,
  type ScriptedUsabilityJourney,
  type UsabilityFeedbackRating,
  type UsabilityJourneyRun
} from '../../lib/usabilityTestKitEngine';
import { rText } from '../../lib/retailFlowConfig';

interface Props {
  lang: AppLanguage;
  onJumpToRetailView?: (subView: string) => void;
  onNotify?: (msg: string) => void;
}

export const RetailUsabilityTestKitPanel: React.FC<Props> = ({
  lang,
  onJumpToRetailView,
  onNotify
}) => {
  const [runs, setRuns] = useState<UsabilityJourneyRun[]>(() => loadUsabilityRuns());
  const [activeJourney, setActiveJourney] = useState<ScriptedUsabilityJourney | null>(null);
  const [testerName, setTesterName] = useState('');
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [taps, setTaps] = useState(0);
  const [rating, setRating] = useState<UsabilityFeedbackRating>('EASY');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const report = useMemo(() => buildUsabilityReportByJourney(runs), [runs]);

  const handleStartJourney = (j: ScriptedUsabilityJourney) => {
    setActiveJourney(j);
    setElapsedSec(0);
    setTaps(0);
    setRating('EASY');
    setNote('');
    setRunning(true);
  };

  const handleSaveRun = () => {
    if (!activeJourney) return;
    setRunning(false);
    const saved = recordUsabilityJourneyRun({
      journeyId: activeJourney.id,
      testerName,
      taps: Math.max(1, taps),
      elapsedSeconds: Math.max(1, elapsedSec),
      feedbackRating: rating,
      feedbackNote: note
    });
    const next = loadUsabilityRuns();
    setRuns(next);
    setActiveJourney(null);
    onNotify?.(
      saved.passedBudget
        ? rText(lang, `Saved ${activeJourney.titleEn}: ${saved.taps} taps in ${saved.elapsedSeconds}s (PASS).`, `${activeJourney.titleHinglish} सेव हुआ: ${saved.taps} टैप, ${saved.elapsedSeconds} सेकंड (पास)।`)
        : rText(lang, `Flagged ${activeJourney.titleEn} (${saved.taps} taps, ${saved.elapsedSeconds}s) — over 6 taps or 90s budget.`, `${activeJourney.titleHinglish} में 6 टैप या 90 सेकंड से ज़्यादा लगे — सुधार ज़रूरी।`)
    );
  };

  const handleDownloadCsv = () => {
    const csv = buildUsabilityReportCsv(runs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retailflow-usability-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="retail-usability-test-kit" className="space-y-4 text-xs">
      <div className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-indigo-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'First-Time Shopkeeper Usability Test Kit (5 Scripted Journeys)', '5-यात्रा यूज़ेबिलिटी टेस्ट किट')}
              </h3>
              <p className="text-[11px] text-slate-600">
                {rText(
                  lang,
                  `Target per journey: <= ${USABILITY_MAX_TAPS_BUDGET} taps and <= ${USABILITY_MAX_SECONDS_BUDGET} seconds. Anything higher is flagged to simplify.`,
                  `हर काम का लक्ष्य: अधिकतम ${USABILITY_MAX_TAPS_BUDGET} टैप और ${USABILITY_MAX_SECONDS_BUDGET} सेकंड।`
                )}
              </p>
            </div>
          </div>
          {runs.length > 0 && (
            <button
              type="button"
              data-testid="usability-export-csv-btn"
              onClick={handleDownloadCsv}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
            >
              <Download className="h-4 w-4" />
              <span>{rText(lang, 'Download CSV Report', 'CSV रिपोर्ट डाउनलोड')}</span>
            </button>
          )}
        </div>

        <input
          type="text"
          data-testid="usability-tester-name-input"
          value={testerName}
          onChange={(e) => setTesterName(e.target.value)}
          placeholder={rText(lang, 'Tester name (e.g. New Cashier Ramesh)...', 'टेस्टर का नाम (जैसे नया कैशियर रमेश)...')}
          className="min-h-[44px] w-full max-w-sm rounded-xl border border-slate-300 px-3 text-base"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIVE_SCRIPTED_USABILITY_JOURNEYS.map((j) => (
          <div
            key={j.id}
            data-testid={`usability-journey-card-${j.id}`}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-900">
                  #{j.number} • {j.plannedTaps} taps • ≤{j.targetSeconds}s
                </span>
              </div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {rText(lang, j.titleEn, j.titleHinglish)}
              </h4>
              <p className="text-[11px] text-slate-600">{rText(lang, j.goalEn, j.goalHinglish)}</p>
              <ol className="list-decimal pl-4 space-y-0.5 text-[11px] text-slate-700">
                {(lang === 'hinglish' || lang === 'hi' ? j.stepsHinglish : j.stepsEn).map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                data-testid={`usability-start-${j.id}`}
                onClick={() => handleStartJourney(j)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 font-extrabold text-white hover:bg-emerald-800"
              >
                <Play className="h-4 w-4" />
                <span>{rText(lang, 'Start Test', 'टेस्ट शुरू करें')}</span>
              </button>
              {onJumpToRetailView && (
                <button
                  type="button"
                  onClick={() => onJumpToRetailView(j.targetRetailSubView)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
                >
                  {rText(lang, 'Open', 'खोलें')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {activeJourney && (
        <div
          data-testid="usability-active-runner"
          className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/60 p-4 shadow-md space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-emerald-900">
                {rText(lang, 'Live Usability Session', 'लाइव टेस्ट सत्र')}
              </p>
              <h4 className="text-base font-extrabold text-slate-900">
                {rText(lang, activeJourney.titleEn, activeJourney.titleHinglish)}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <span data-testid="usability-timer-display" className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-300 px-3 py-2 font-mono text-sm font-extrabold text-slate-900">
                <Clock className="h-4 w-4 text-indigo-700" /> {elapsedSec}s / 90s
              </span>
              <span data-testid="usability-tap-display" className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-300 px-3 py-2 font-mono text-sm font-extrabold text-slate-900">
                <MousePointerClick className="h-4 w-4 text-emerald-700" /> {taps} / 6 taps
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="usability-record-tap-btn"
              onClick={() => setTaps((t) => t + 1)}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white"
            >
              <MousePointerClick className="h-4 w-4" />
              <span>{rText(lang, '+1 Tap Recorded', '+1 टैप गिनें')}</span>
            </button>
            <button
              type="button"
              data-testid="usability-stop-timer-btn"
              onClick={() => setRunning((r) => !r)}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 font-extrabold text-slate-800"
            >
              <Square className="h-4 w-4" />
              <span>{running ? rText(lang, 'Pause Timer', 'टाइमर रोकें') : rText(lang, 'Resume Timer', 'जारी रखें')}</span>
            </button>
          </div>

          {(taps > USABILITY_MAX_TAPS_BUDGET || elapsedSec > USABILITY_MAX_SECONDS_BUDGET) && (
            <p data-testid="usability-budget-alert" className="flex items-center gap-1.5 rounded-xl bg-amber-100 border border-amber-400 px-3 py-2 font-bold text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{rText(lang, 'Over 6 taps or 90 seconds — note which step felt slow below.', '6 टैप या 90 सेकंड से ज़्यादा लगे — नीचे बताएँ कौन सा स्टेप कठिन लगा।')}</span>
            </p>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <p className="font-extrabold text-slate-900">
              {rText(lang, 'One question: Was this easy without help?', 'एक सवाल: क्या यह बिना किसी की मदद के आसान था?')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['EASY', rText(lang, 'Yes, very easy', 'हाँ, बहुत आसान')],
                ['NEEDED_HELP', rText(lang, 'Needed a hint', 'थोड़ी मदद लगी')],
                ['CONFUSING', rText(lang, 'Confusing', 'कठिन लगा')]
              ] as const).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  data-testid={`usability-feedback-${val}`}
                  onClick={() => setRating(val)}
                  className={`min-h-[44px] rounded-xl border-2 px-2 py-1.5 font-extrabold ${
                    rating === val ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="text"
              data-testid="usability-feedback-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={rText(lang, 'Optional 1-line feedback note...', 'वैकल्पिक 1-लाइन सुझाव...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <button
              type="button"
              data-testid="usability-save-run-btn"
              onClick={handleSaveRun}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-extrabold text-white hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{rText(lang, 'Save Result to Report', 'रिपोर्ट में सेव करें')}</span>
            </button>
          </div>
        </div>
      )}

      <div data-testid="usability-results-report" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
        <h4 className="text-sm font-extrabold text-slate-900">
          {rText(lang, `Usability Results Report by Journey (${report.totalRuns} run(s))`, `यात्रा अनुसार यूज़ेबिलिटी रिपोर्ट (${report.totalRuns} टेस्ट)`)}
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">{tUi(lang, 'ui_journey_375b')}</th>
                <th className="p-2">{tUi(lang, 'ui_runs_294d')}</th>
                <th className="p-2">{tUi(lang, 'ui_avg_taps_6_f2f4')}</th>
                <th className="p-2">{tUi(lang, 'ui_avg_time_90s_8e85')}</th>
                <th className="p-2">{tUi(lang, 'ui_status_ec53')}</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.journeyId} data-testid={`usability-report-row-${row.journeyId}`} className="border-t border-slate-100">
                  <td className="p-2 font-bold text-slate-900">{rText(lang, row.titleEn, row.titleHinglish)}</td>
                  <td className="p-2">{row.runsCount}</td>
                  <td className="p-2 font-mono">{row.runsCount > 0 ? row.avgTaps : `~${row.plannedTaps} (plan)`}</td>
                  <td className="p-2 font-mono">{row.runsCount > 0 ? `${row.avgSeconds}s` : '—'}</td>
                  <td className="p-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      row.status === 'PASS'
                        ? 'bg-emerald-100 text-emerald-900'
                        : row.status === 'NEEDS_FIX'
                          ? 'bg-rose-100 text-rose-900'
                          : 'bg-slate-100 text-slate-600'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
