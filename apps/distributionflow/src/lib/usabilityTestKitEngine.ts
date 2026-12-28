import { getIstDateTimeIso } from './istDate';

export const USABILITY_KIT_STORAGE_KEY = 'distflow_usability_kit_runs_v63';
export const USABILITY_MAX_TAPS_BUDGET = 6;
export const USABILITY_MAX_SECONDS_BUDGET = 90;

export type UsabilityJourneyId =
  | 'make_bill'
  | 'take_return'
  | 'close_day'
  | 'receive_purchase'
  | 'whatsapp_order';

export type UsabilityFeedbackRating = 'EASY' | 'NEEDED_HELP' | 'CONFUSING';

export interface ScriptedUsabilityJourney {
  id: UsabilityJourneyId;
  number: number;
  titleEn: string;
  titleHinglish: string;
  goalEn: string;
  goalHinglish: string;
  stepsEn: readonly string[];
  stepsHinglish: readonly string[];
  targetRetailSubView: string;
  plannedTaps: number;
  targetSeconds: number;
}

export const FIVE_SCRIPTED_USABILITY_JOURNEYS: readonly ScriptedUsabilityJourney[] = [
  {
    id: 'make_bill',
    number: 1,
    titleEn: 'Make a bill',
    titleHinglish: 'नया Bill बनाएँ',
    goalEn: 'Add 2 items and save a Cash receipt at the counter.',
    goalHinglish: 'काउंटर पर 2 आइटम जोड़ें और Cash रसीद सेव करें।',
    stepsEn: ['Tap Item 1 picture tile', 'Tap Item 2 picture tile', 'Tap Pay & Save Bill'],
    stepsHinglish: ['पहली आइटम फोटो टाइल दबाएँ', 'दूसरी आइटम फोटो टाइल दबाएँ', 'Pay & Save Bill दबाएँ'],
    targetRetailSubView: 'COUNTER',
    plannedTaps: 3,
    targetSeconds: 25
  },
  {
    id: 'take_return',
    number: 2,
    titleEn: 'Take a return',
    titleHinglish: 'वापसी (Return) करें',
    goalEn: 'Open Returns from More and issue a return slip with Manager PIN.',
    goalHinglish: 'More से Returns खोलें और Manager PIN डालकर वापसी रसीद बनाएँ।',
    stepsEn: ['Tap More on Counter', 'Tap Returns', 'Tap Return on latest bill', 'Enter reason & PIN (1234)', 'Tap Confirm Return'],
    stepsHinglish: ['काउंटर पर More दबाएँ', 'Returns दबाएँ', 'बिल पर Return दबाएँ', 'कारण और PIN (1234) डालें', 'Confirm Return दबाएँ'],
    targetRetailSubView: 'COUNTER',
    plannedTaps: 5,
    targetSeconds: 45
  },
  {
    id: 'close_day',
    number: 3,
    titleEn: 'Close the day',
    titleHinglish: 'दिन बंद (Day Close) करें',
    goalEn: 'Open Day Close, check cash & UPI, and lock the day.',
    goalHinglish: 'Day Close खोलें, कैश व UPI जाँचें और दिन लॉक करें।',
    stepsEn: ['Tap Day Close', 'Check counted cash or enter short note', 'Tap Lock Day Close'],
    stepsHinglish: ['Day Close दबाएँ', 'कैश गिनें या छोटा कारण लिखें', 'Day Close लॉक करें दबाएँ'],
    targetRetailSubView: 'DAY_CLOSE',
    plannedTaps: 3,
    targetSeconds: 50
  },
  {
    id: 'receive_purchase',
    number: 4,
    titleEn: 'Receive a purchase',
    titleHinglish: 'खरीद बिल (Purchase) दर्ज करें',
    goalEn: 'Record a supplier bill to add stock to the shop.',
    goalHinglish: 'सप्लायर का बिल दर्ज करके दुकान का स्टॉक बढ़ाएँ।',
    stepsEn: ['Tap Purchases', 'Pick or use auto-filled supplier', 'Enter bill number & item qty', 'Verify rate & GST', 'Tap Save Purchase'],
    stepsHinglish: ['Purchases दबाएँ', 'सप्लायर चुनें', 'बिल नंबर और आइटम मात्रा डालें', 'रेट और GST जाँचें', 'Save Purchase दबाएँ'],
    targetRetailSubView: 'PURCHASES',
    plannedTaps: 5,
    targetSeconds: 60
  },
  {
    id: 'whatsapp_order',
    number: 5,
    titleEn: 'Answer a WhatsApp order',
    titleHinglish: 'WhatsApp ऑर्डर का जवाब दें',
    goalEn: 'Paste a customer WhatsApp list, auto-match items, and send confirmation.',
    goalHinglish: 'ग्राहक की WhatsApp लिस्ट पेस्ट करें, आइटम मिलाएँ और जवाब भेजें।',
    stepsEn: ['Tap Order Desk', 'Paste or tap sample WhatsApp list', 'Tap Auto-Match Items', 'Tap Convert to Bill / Send WhatsApp Reply'],
    stepsHinglish: ['Order Desk दबाएँ', 'WhatsApp लिस्ट पेस्ट करें', 'Auto-Match दबाएँ', 'Bill बनाएँ या WhatsApp जवाब भेजें'],
    targetRetailSubView: 'ORDER_DESK',
    plannedTaps: 4,
    targetSeconds: 45
  }
];

export interface UsabilityJourneyRun {
  runId: string;
  journeyId: UsabilityJourneyId;
  testerName: string;
  taps: number;
  elapsedSeconds: number;
  feedbackRating: UsabilityFeedbackRating;
  feedbackNote?: string;
  exceedsTapBudget: boolean;
  exceedsTimeBudget: boolean;
  passedBudget: boolean;
  completedAtIst: string;
}

const memoryRuns: UsabilityJourneyRun[] = [];

export function loadUsabilityRuns(): UsabilityJourneyRun[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(USABILITY_KIT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UsabilityJourneyRun[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch { /* fallback */ }
  return [...memoryRuns];
}

export function recordUsabilityJourneyRun(input: {
  journeyId: UsabilityJourneyId;
  testerName?: string;
  taps: number;
  elapsedSeconds: number;
  feedbackRating: UsabilityFeedbackRating;
  feedbackNote?: string;
}): UsabilityJourneyRun {
  const cleanTaps = Math.max(1, Math.round(input.taps));
  const cleanSeconds = Math.max(1, Math.round(input.elapsedSeconds));
  const exceedsTapBudget = cleanTaps > USABILITY_MAX_TAPS_BUDGET;
  const exceedsTimeBudget = cleanSeconds > USABILITY_MAX_SECONDS_BUDGET;

  const run: UsabilityJourneyRun = {
    runId: `utest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    journeyId: input.journeyId,
    testerName: (input.testerName || '').trim() || 'Shop Tester',
    taps: cleanTaps,
    elapsedSeconds: cleanSeconds,
    feedbackRating: input.feedbackRating,
    feedbackNote: (input.feedbackNote || '').trim() || undefined,
    exceedsTapBudget,
    exceedsTimeBudget,
    passedBudget: !exceedsTapBudget && !exceedsTimeBudget,
    completedAtIst: getIstDateTimeIso()
  };

  const next = [run, ...loadUsabilityRuns()].slice(0, 100);
  memoryRuns.length = 0;
  memoryRuns.push(...next);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(USABILITY_KIT_STORAGE_KEY, JSON.stringify(next));
    }
  } catch { /* ignore */ }
  return run;
}

export function clearUsabilityRunsForTests(): void {
  memoryRuns.length = 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(USABILITY_KIT_STORAGE_KEY);
    }
  } catch { /* ignore */ }
}

export interface JourneySummaryRow {
  journeyId: UsabilityJourneyId;
  titleEn: string;
  titleHinglish: string;
  plannedTaps: number;
  runsCount: number;
  avgTaps: number;
  avgSeconds: number;
  easyCount: number;
  needsFixCount: number;
  status: 'PASS' | 'NEEDS_FIX' | 'NOT_RUN';
}

export function buildUsabilityReportByJourney(runs: UsabilityJourneyRun[]): {
  rows: JourneySummaryRow[];
  totalRuns: number;
  flaggedRunsCount: number;
  allWithinBudget: boolean;
} {
  const rows: JourneySummaryRow[] = FIVE_SCRIPTED_USABILITY_JOURNEYS.map((j) => {
    const jRuns = runs.filter((r) => r.journeyId === j.id);
    if (jRuns.length === 0) {
      return {
        journeyId: j.id,
        titleEn: j.titleEn,
        titleHinglish: j.titleHinglish,
        plannedTaps: j.plannedTaps,
        runsCount: 0,
        avgTaps: 0,
        avgSeconds: 0,
        easyCount: 0,
        needsFixCount: 0,
        status: 'NOT_RUN'
      };
    }
    const avgTaps = Math.round((jRuns.reduce((s, r) => s + r.taps, 0) / jRuns.length) * 10) / 10;
    const avgSeconds = Math.round((jRuns.reduce((s, r) => s + r.elapsedSeconds, 0) / jRuns.length) * 10) / 10;
    const easyCount = jRuns.filter((r) => r.feedbackRating === 'EASY').length;
    const needsFixCount = jRuns.filter((r) => !r.passedBudget || r.feedbackRating === 'CONFUSING').length;
    const status: JourneySummaryRow['status'] =
      avgTaps > USABILITY_MAX_TAPS_BUDGET || avgSeconds > USABILITY_MAX_SECONDS_BUDGET || needsFixCount > 0
        ? 'NEEDS_FIX'
        : 'PASS';

    return {
      journeyId: j.id,
      titleEn: j.titleEn,
      titleHinglish: j.titleHinglish,
      plannedTaps: j.plannedTaps,
      runsCount: jRuns.length,
      avgTaps,
      avgSeconds,
      easyCount,
      needsFixCount,
      status
    };
  });

  const flaggedRunsCount = runs.filter((r) => !r.passedBudget).length;
  return {
    rows,
    totalRuns: runs.length,
    flaggedRunsCount,
    allWithinBudget: flaggedRunsCount === 0
  };
}

export function buildUsabilityReportCsv(runs: UsabilityJourneyRun[]): string {
  const header = 'Journey,Tester,Taps,Seconds,Budget Status,Feedback,Note,Completed At (IST)';
  const lines = runs.map((r) =>
    [
      r.journeyId,
      `"${r.testerName.replace(/"/g, '""')}"`,
      r.taps,
      r.elapsedSeconds,
      r.passedBudget ? 'PASS (<=6 taps & <=90s)' : 'NEEDS_FIX',
      r.feedbackRating,
      `"${(r.feedbackNote || '').replace(/"/g, '""')}"`,
      r.completedAtIst
    ].join(',')
  );
  return [header, ...lines].join('\n');
}
