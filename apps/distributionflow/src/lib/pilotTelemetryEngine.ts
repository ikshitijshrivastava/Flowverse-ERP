import type {
  AppLanguage,
  PilotDeviceClass,
  PilotFeedbackEntry,
  PilotTelemetryEvent,
  UserRole
} from '../types/domain';
import { APP_VERSION_INFO, buildPrivacySafeDiagnostics, type DiagnosticsSnapshotInput } from './appVersion';
import { getAppErrorLogs, MAX_ERROR_LOG_ENTRIES, sanitizeErrorMessage } from './errorLogEngine';
import { getIstDateIso, getIstDateTimeIso, diffDaysIst } from './istDate';
import { generateDocumentId } from './idGenerator';
import { normalizeIndianPhoneForLinks } from './indianFormat';

const PILOT_FEEDBACK_LOCAL_KEY = 'distflow_pilot_feedback_v66';
const PILOT_TELEMETRY_LOCAL_KEY = 'distflow_pilot_telemetry_v66';
const PILOT_CHECKLIST_STATE_KEY = 'distflow_pilot_checklist_v66';
const PILOT_LAST_BACKUP_KEY = 'distflow_pilot_last_backup_iso_v66';

export const FORBIDDEN_PILOT_PII_KEYS: readonly string[] = [
  'email', 'phone', 'mobile', 'name', 'displayName', 'ownerEmail',
  'ownerPhone', 'gstin', 'address', 'uid', 'ip', 'customerName', 'customerPhone'
];

const memoryFeedback: PilotFeedbackEntry[] = [];
const memoryTelemetry: PilotTelemetryEvent[] = [];

export function pText(lang: AppLanguage | undefined, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

/** Strips emails, 10-digit phones, GSTINs, and 12-digit ID numbers from free text so zero personal data is ever stored. */
export function sanitizePilotText(raw: string, maxLen: number = 300): string {
  return sanitizeErrorMessage(raw || '')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[id-redacted]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[pan-redacted]')
    .trim()
    .slice(0, maxLen);
}

export function hasZeroPersonalDataInPilotPayload(payload: Record<string, unknown>): boolean {
  for (const key of FORBIDDEN_PILOT_PII_KEYS) {
    if (key in payload && payload[key] !== undefined) return false;
  }
  const serialized = JSON.stringify(payload);
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(serialized)) return false;
  if (/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/.test(serialized)) return false;
  if (/\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/.test(serialized)) return false;
  return true;
}

export function mapRoleToAnonymousBucket(role?: UserRole): PilotFeedbackEntry['roleBucket'] {
  if (!role) return 'OTHER';
  if (role === 'retail_owner' || role === 'distributor_owner' || role === 'owner_accountant') return 'OWNER';
  if (role === 'retail_manager' || role === 'sales_manager' || role === 'warehouse_manager') return 'MANAGER';
  if (role === 'retail_cashier') return 'CASHIER';
  if (role === 'retail_delivery_boy' || role === 'delivery_exec') return 'DELIVERY';
  if (role === 'sales_rep') return 'FIELD';
  return 'OTHER';
}

export function detectPilotDeviceClass(): PilotDeviceClass {
  if (typeof window === 'undefined') return 'TABLET';
  const w = window.innerWidth || 800;
  if (w < 640) return 'PHONE';
  if (w < 1180) return 'TABLET';
  return 'DESKTOP';
}

export function createPrivacySafePilotFeedback(input: {
  rating: 1 | 2 | 3 | 4 | 5;
  confusedText: string;
  screen: string;
  product: 'RETAILFLOW' | 'DISTRIBUTIONFLOW';
  role?: UserRole;
  dateIso?: string;
}): PilotFeedbackEntry {
  const safeRating = (Math.min(5, Math.max(1, Math.round(input.rating))) as 1 | 2 | 3 | 4 | 5);
  const cleanScreen = (input.screen || 'counter').trim().replace(/[^a-zA-Z0-9_/-]/g, '').slice(0, 60) || 'counter';
  const cleanText = sanitizePilotText(input.confusedText || '', 300);

  return {
    id: generateDocumentId('pfb'),
    dateIso: input.dateIso || getIstDateIso(),
    createdAtIst: getIstDateTimeIso(),
    rating: safeRating,
    confusedText: cleanText,
    screen: cleanScreen,
    product: input.product,
    roleBucket: mapRoleToAnonymousBucket(input.role),
    appVersion: APP_VERSION_INFO.version,
    deviceClass: detectPilotDeviceClass(),
    hasPersonalData: false
  };
}

export function loadLocalPilotFeedback(): PilotFeedbackEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PILOT_FEEDBACK_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PilotFeedbackEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch { /* fallback */ }
  return [...memoryFeedback];
}

export function saveLocalPilotFeedback(entry: PilotFeedbackEntry): PilotFeedbackEntry[] {
  const next = [entry, ...loadLocalPilotFeedback()].slice(0, 200);
  memoryFeedback.length = 0;
  memoryFeedback.push(...next);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PILOT_FEEDBACK_LOCAL_KEY, JSON.stringify(next));
    }
  } catch { /* ignore */ }
  return next;
}

export async function submitPilotFeedback(
  entry: PilotFeedbackEntry,
  options?: { syncCloud?: boolean }
): Promise<{ ok: boolean; syncedToCloud: boolean; entry: PilotFeedbackEntry }> {
  saveLocalPilotFeedback(entry);
  if (options?.syncCloud === false) {
    return { ok: true, syncedToCloud: false, entry };
  }
  try {
    // Dynamic import keeps RetailFlow offline cashier boot strictly free of firebase/firestore!
    const mod = await import('./storageVendorRetailService');
    const res = await mod.savePilotFeedbackInFirestore(entry);
    return { ok: true, syncedToCloud: res.ok, entry };
  } catch {
    return { ok: true, syncedToCloud: false, entry };
  }
}

export function loadLocalPilotTelemetry(): PilotTelemetryEvent[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PILOT_TELEMETRY_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PilotTelemetryEvent[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch { /* fallback */ }
  return [...memoryTelemetry];
}

export function recordPilotTelemetryEvent(input: {
  shopCode: string;
  tillPrefix?: string;
  eventType: PilotTelemetryEvent['eventType'];
  screen: string;
  actionName?: string;
  durationMs?: number;
  count?: number;
  dateIso?: string;
}): PilotTelemetryEvent {
  const ev: PilotTelemetryEvent = {
    id: generateDocumentId('ptel'),
    dateIso: input.dateIso || getIstDateIso(),
    createdAtIst: getIstDateTimeIso(),
    shopCode: (input.shopCode || 'SHOP-1').replace(/[^A-Z0-9_-]/gi, '').slice(0, 20).toUpperCase() || 'SHOP-1',
    tillPrefix: input.tillPrefix ? input.tillPrefix.replace(/[^A-Z0-9_-]/gi, '').slice(0, 16) : undefined,
    eventType: input.eventType,
    screen: (input.screen || 'counter').replace(/[^a-zA-Z0-9_/-]/g, '').slice(0, 60),
    actionName: input.actionName ? sanitizePilotText(input.actionName, 60) : undefined,
    durationMs: typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) ? Math.max(0, Math.round(input.durationMs)) : undefined,
    count: typeof input.count === 'number' && Number.isFinite(input.count) ? Math.max(1, Math.round(input.count)) : 1,
    appVersion: APP_VERSION_INFO.version,
    hasPersonalData: false
  };
  const next = [ev, ...loadLocalPilotTelemetry()].slice(0, 500);
  memoryTelemetry.length = 0;
  memoryTelemetry.push(...next);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PILOT_TELEMETRY_LOCAL_KEY, JSON.stringify(next));
    }
  } catch { /* ignore */ }
  return ev;
}

export function clearPilotLocalStoresForTests(): void {
  memoryFeedback.length = 0;
  memoryTelemetry.length = 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(PILOT_FEEDBACK_LOCAL_KEY);
      window.localStorage.removeItem(PILOT_TELEMETRY_LOCAL_KEY);
      window.localStorage.removeItem(PILOT_CHECKLIST_STATE_KEY);
      window.localStorage.removeItem(PILOT_LAST_BACKUP_KEY);
    }
  } catch { /* ignore */ }
}

// ===== (2) VENDOR PILOT DASHBOARD AGGREGATION =====

export interface VendorPilotDashboardMetrics {
  totalSessions: number;
  sessionsPerDay: Array<{ dateIso: string; count: number }>;
  avgSessionsPerDay: number;
  billsPerTill: Array<{ tillKey: string; shopCode: string; billsCount: number }>;
  totalBills: number;
  totalErrors: number;
  totalSyncFailures: number;
  slowestActions: Array<{ actionName: string; screen: string; maxMs: number; avgMs: number; samples: number }>;
  topConfusingScreens: Array<{
    screen: string;
    reportsCount: number;
    avgRating: number;
    sampleNotes: string[];
  }>;
  avgFeedbackRating: number;
  totalFeedbackCount: number;
}

export function computeVendorPilotDashboardMetrics(input: {
  feedback: PilotFeedbackEntry[];
  telemetry: PilotTelemetryEvent[];
}): VendorPilotDashboardMetrics {
  const sessionsMap = new Map<string, number>();
  const billsMap = new Map<string, { tillKey: string; shopCode: string; billsCount: number }>();
  const actionMap = new Map<string, { actionName: string; screen: string; totalMs: number; maxMs: number; samples: number }>();

  let totalSessions = 0;
  let totalBills = 0;
  let totalErrors = 0;
  let totalSyncFailures = 0;

  for (const ev of input.telemetry) {
    const qty = Math.max(1, ev.count ?? 1);
    if (ev.eventType === 'SESSION') {
      totalSessions += qty;
      sessionsMap.set(ev.dateIso, (sessionsMap.get(ev.dateIso) ?? 0) + qty);
    } else if (ev.eventType === 'BILL') {
      totalBills += qty;
      const tillKey = `${ev.shopCode} • ${ev.tillPrefix || 'T1'}`;
      const cur = billsMap.get(tillKey) ?? { tillKey, shopCode: ev.shopCode, billsCount: 0 };
      cur.billsCount += qty;
      billsMap.set(tillKey, cur);
    } else if (ev.eventType === 'ERROR') {
      totalErrors += qty;
    } else if (ev.eventType === 'SYNC_FAILURE') {
      totalSyncFailures += qty;
    } else if (ev.eventType === 'ACTION_TIMING' && typeof ev.durationMs === 'number') {
      const aName = ev.actionName || ev.screen;
      const key = `${ev.screen}::${aName}`;
      const cur = actionMap.get(key) ?? { actionName: aName, screen: ev.screen, totalMs: 0, maxMs: 0, samples: 0 };
      cur.totalMs += ev.durationMs;
      cur.maxMs = Math.max(cur.maxMs, ev.durationMs);
      cur.samples += 1;
      actionMap.set(key, cur);
    }
  }

  const sessionsPerDay = Array.from(sessionsMap.entries())
    .map(([dateIso, count]) => ({ dateIso, count }))
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
    .slice(0, 14);
  const avgSessionsPerDay =
    sessionsPerDay.length > 0
      ? Math.round((totalSessions / sessionsPerDay.length) * 10) / 10
      : 0;

  const billsPerTill = Array.from(billsMap.values())
    .sort((a, b) => b.billsCount - a.billsCount);

  const slowestActions = Array.from(actionMap.values())
    .map((a) => ({
      actionName: a.actionName,
      screen: a.screen,
      maxMs: a.maxMs,
      avgMs: Math.round(a.totalMs / Math.max(1, a.samples)),
      samples: a.samples
    }))
    .sort((a, b) => b.maxMs - a.maxMs)
    .slice(0, 5);

  const screenMap = new Map<string, { screen: string; ratingsSum: number; count: number; notes: string[] }>();
  let ratingSumAll = 0;
  for (const fb of input.feedback) {
    ratingSumAll += fb.rating;
    const sc = fb.screen || 'counter';
    const cur = screenMap.get(sc) ?? { screen: sc, ratingsSum: 0, count: 0, notes: [] };
    cur.count += 1;
    cur.ratingsSum += fb.rating;
    if (fb.confusedText.trim() && cur.notes.length < 3) {
      cur.notes.push(fb.confusedText.trim());
    }
    screenMap.set(sc, cur);
  }

  // Rank top 5 confusing screens: most confusion reports weighted by lowest average rating
  const topConfusingScreens = Array.from(screenMap.values())
    .map((s) => ({
      screen: s.screen,
      reportsCount: s.count,
      avgRating: Math.round((s.ratingsSum / Math.max(1, s.count)) * 10) / 10,
      sampleNotes: s.notes
    }))
    .sort((a, b) => {
      const scoreA = a.reportsCount * (6 - a.avgRating);
      const scoreB = b.reportsCount * (6 - b.avgRating);
      return scoreB - scoreA;
    })
    .slice(0, 5);

  const avgFeedbackRating =
    input.feedback.length > 0 ? Math.round((ratingSumAll / input.feedback.length) * 10) / 10 : 0;

  return {
    totalSessions,
    sessionsPerDay,
    avgSessionsPerDay,
    billsPerTill,
    totalBills,
    totalErrors,
    totalSyncFailures,
    slowestActions,
    topConfusingScreens,
    avgFeedbackRating,
    totalFeedbackCount: input.feedback.length
  };
}

export function buildDemoThreeShopPilotData(todayIso: string = getIstDateIso()): {
  feedback: PilotFeedbackEntry[];
  telemetry: PilotTelemetryEvent[];
} {
  const feedback: PilotFeedbackEntry[] = [
    { id: 'pfb-d1', dateIso: todayIso, createdAtIst: `${todayIso}T10:15:00+05:30`, rating: 3, confusedText: 'Could not find Returns button until opening More menu', screen: 'retail-counter', product: 'RETAILFLOW', roleBucket: 'CASHIER', appVersion: APP_VERSION_INFO.version, deviceClass: 'TABLET', hasPersonalData: false },
    { id: 'pfb-d2', dateIso: todayIso, createdAtIst: `${todayIso}T11:20:00+05:30`, rating: 2, confusedText: 'Loose sugar weight vs rupees toggle needed 2 tries', screen: 'retail-loose-modal', product: 'RETAILFLOW', roleBucket: 'CASHIER', appVersion: APP_VERSION_INFO.version, deviceClass: 'TABLET', hasPersonalData: false },
    { id: 'pfb-d3', dateIso: todayIso, createdAtIst: `${todayIso}T12:40:00+05:30`, rating: 3, confusedText: 'Soundbox UPI mismatch reason box looked optional', screen: 'retail-day-close', product: 'RETAILFLOW', roleBucket: 'OWNER', appVersion: APP_VERSION_INFO.version, deviceClass: 'PHONE', hasPersonalData: false },
    { id: 'pfb-d4', dateIso: todayIso, createdAtIst: `${todayIso}T14:05:00+05:30`, rating: 4, confusedText: 'CSV column order for purchase import', screen: 'retail-setup-wizard', product: 'RETAILFLOW', roleBucket: 'OWNER', appVersion: APP_VERSION_INFO.version, deviceClass: 'TABLET', hasPersonalData: false },
    { id: 'pfb-d5', dateIso: todayIso, createdAtIst: `${todayIso}T15:30:00+05:30`, rating: 3, confusedText: 'Where to clear delivery boy COD handover', screen: 'retail-home-delivery', product: 'RETAILFLOW', roleBucket: 'MANAGER', appVersion: APP_VERSION_INFO.version, deviceClass: 'PHONE', hasPersonalData: false },
    { id: 'pfb-d6', dateIso: todayIso, createdAtIst: `${todayIso}T16:10:00+05:30`, rating: 5, confusedText: '30 picture tiles made rush hour very fast', screen: 'retail-counter', product: 'RETAILFLOW', roleBucket: 'CASHIER', appVersion: APP_VERSION_INFO.version, deviceClass: 'TABLET', hasPersonalData: false }
  ];

  const telemetry: PilotTelemetryEvent[] = [
    { id: 'pt-1', dateIso: todayIso, createdAtIst: `${todayIso}T09:00:00+05:30`, shopCode: 'SHOP-1', tillPrefix: 'RF-T1', eventType: 'SESSION', screen: 'retail-counter', count: 6, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-2', dateIso: todayIso, createdAtIst: `${todayIso}T09:30:00+05:30`, shopCode: 'SHOP-2', tillPrefix: 'RF-T1', eventType: 'SESSION', screen: 'retail-counter', count: 5, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-3', dateIso: todayIso, createdAtIst: `${todayIso}T10:00:00+05:30`, shopCode: 'SHOP-3', tillPrefix: 'RF-T1', eventType: 'SESSION', screen: 'retail-counter', count: 4, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-4', dateIso: todayIso, createdAtIst: `${todayIso}T18:00:00+05:30`, shopCode: 'SHOP-1', tillPrefix: 'RF-T1', eventType: 'BILL', screen: 'retail-counter', count: 68, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-5', dateIso: todayIso, createdAtIst: `${todayIso}T18:00:00+05:30`, shopCode: 'SHOP-1', tillPrefix: 'RF-T2', eventType: 'BILL', screen: 'retail-counter', count: 41, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-6', dateIso: todayIso, createdAtIst: `${todayIso}T18:00:00+05:30`, shopCode: 'SHOP-2', tillPrefix: 'RF-T1', eventType: 'BILL', screen: 'retail-counter', count: 53, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-7', dateIso: todayIso, createdAtIst: `${todayIso}T18:00:00+05:30`, shopCode: 'SHOP-3', tillPrefix: 'RF-T1', eventType: 'BILL', screen: 'retail-counter', count: 37, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-8', dateIso: todayIso, createdAtIst: `${todayIso}T13:15:00+05:30`, shopCode: 'SHOP-2', tillPrefix: 'RF-T1', eventType: 'ERROR', screen: 'retail-purchase-scan', count: 2, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-9', dateIso: todayIso, createdAtIst: `${todayIso}T15:00:00+05:30`, shopCode: 'SHOP-3', tillPrefix: 'RF-T1', eventType: 'SYNC_FAILURE', screen: 'retail-tills-sync', count: 1, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-10', dateIso: todayIso, createdAtIst: `${todayIso}T14:10:00+05:30`, shopCode: 'SHOP-2', eventType: 'ACTION_TIMING', screen: 'retail-purchase-scan', actionName: 'OCR Photo Extract', durationMs: 2450, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-11', dateIso: todayIso, createdAtIst: `${todayIso}T16:20:00+05:30`, shopCode: 'SHOP-1', eventType: 'ACTION_TIMING', screen: 'retail-reports', actionName: 'Monthly GST Report PDF', durationMs: 1380, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-12', dateIso: todayIso, createdAtIst: `${todayIso}T17:45:00+05:30`, shopCode: 'SHOP-3', eventType: 'ACTION_TIMING', screen: 'retail-day-close', actionName: 'Day Close Lock & Summary', durationMs: 620, appVersion: APP_VERSION_INFO.version, hasPersonalData: false },
    { id: 'pt-13', dateIso: todayIso, createdAtIst: `${todayIso}T12:30:00+05:30`, shopCode: 'SHOP-1', eventType: 'ACTION_TIMING', screen: 'retail-counter', actionName: 'Save Cash Bill Offline', durationMs: 95, appVersion: APP_VERSION_INFO.version, hasPersonalData: false }
  ];

  return { feedback, telemetry };
}

// ===== (3) "SEND DIAGNOSTICS" BY WHATSAPP (VERSION, PLAN, LAST SYNC, CACHE, QUOTA & LAST 50 ERRORS) =====

export interface PilotDiagnosticsPackageInput {
  diagnostics: DiagnosticsSnapshotInput;
  cacheStatusLabel: string;
  quotaReadsToday: number;
  quotaReadsLimit: number;
  quotaWritesToday?: number;
  quotaWritesLimit?: number;
  vendorSupportPhone?: string;
}

export function buildWhatsAppDiagnosticsPackage(input: PilotDiagnosticsPackageInput): {
  fullReportText: string;
  whatsappMessageText: string;
  whatsappUrl: string;
  errorCountIncluded: number;
} {
  const baseDiag = buildPrivacySafeDiagnostics(input.diagnostics);
  const errors = getAppErrorLogs().slice(0, MAX_ERROR_LOG_ENTRIES);
  const readPct = Math.round((input.quotaReadsToday * 100) / Math.max(1, input.quotaReadsLimit));
  const writeLine =
    typeof input.quotaWritesToday === 'number' && typeof input.quotaWritesLimit === 'number'
      ? ` | Writes ${input.quotaWritesToday}/${input.quotaWritesLimit} (${Math.round((input.quotaWritesToday * 100) / Math.max(1, input.quotaWritesLimit))}%)`
      : '';

  const errorLines =
    errors.length === 0
      ? ['  (No recent errors recorded)']
      : errors.map(
          (e, i) => `  ${i + 1}. [${e.timestampIst.slice(5, 16)}] (${e.screen}/${e.source}) ${sanitizePilotText(e.message, 120)}`
        );

  const fullReportText = [
    baseDiag,
    `Cache Status: ${input.cacheStatusLabel}`,
    `Daily Quota: Reads ${input.quotaReadsToday}/${input.quotaReadsLimit} (${readPct}%)${writeLine}`,
    `Last ${errors.length} Errors (max 50, no personal data):`,
    ...errorLines
  ].join('\n');

  // WhatsApp mobile URL safe length (~3200 chars pre-encoding); include all errors that fit + clear note if full copy has all 50
  const whatsappMessageText =
    fullReportText.length <= 2800
      ? fullReportText
      : `${fullReportText.slice(0, 2700)}\n... [Showing top entries of ${errors.length} errors — tap Copy Diagnostics for complete 50-error log]`;

  const phoneDigits = normalizeIndianPhoneForLinks(input.vendorSupportPhone || '');
  const baseUrl = phoneDigits ? `https://wa.me/${phoneDigits}` : 'https://wa.me/';
  const whatsappUrl = `${baseUrl}?text=${encodeURIComponent(whatsappMessageText)}`;

  return {
    fullReportText,
    whatsappMessageText,
    whatsappUrl,
    errorCountIncluded: errors.length
  };
}

// ===== (4) DAY-BY-DAY 3-SHOP PILOT CHECKLIST, ROLLBACK PLAN & BACKUP REMINDER =====

export interface PilotChecklistDay {
  day: number;
  titleEn: string;
  titleHinglish: string;
  shopkeeperTasksEn: readonly string[];
  shopkeeperTasksHinglish: readonly string[];
  vendorTasksEn: readonly string[];
  vendorTasksHinglish: readonly string[];
}

export const THREE_SHOP_PILOT_CHECKLIST: readonly PilotChecklistDay[] = [
  {
    day: 0,
    titleEn: 'Day 0 — Setup & Safety Before Opening',
    titleHinglish: 'दिन 0 — शुरू करने से पहले सेटअप और सुरक्षा',
    shopkeeperTasksEn: [
      'Install RetailFlow on the shop tablet and complete the 10-minute Shop Setup.',
      'Add photos to the 30 fastest-selling items and test the printer or WhatsApp receipt.',
      'Tap "Prepare for offline" until the badge turns green.'
    ],
    shopkeeperTasksHinglish: [
      'दुकान के टैबलेट पर RetailFlow इंस्टॉल करें और 10-मिनट सेटअप पूरा करें।',
      '30 सबसे ज़्यादा बिकने वाले आइटम की फोटो जोड़ें और प्रिंटर या WhatsApp रसीद जाँचें।',
      'हरा बैज आने तक "ऑफ़लाइन तैयार करें" दबाएँ।'
    ],
    vendorTasksEn: [
      'Confirm all 3 pilot shops have RetailFlow enabled, Fair-Use daily limits set, and WhatsApp support number saved.',
      'Verify each shop has taken a baseline JSON backup before Day 1 morning rush.'
    ],
    vendorTasksHinglish: [
      'जाँचें कि तीनों पायलट दुकानों पर RetailFlow चालू है, Fair-Use सीमा सेट है और सपोर्ट WhatsApp नंबर सेव है।',
      'दिन 1 से पहले हर दुकान का पहला JSON बैकअप सेव करवाएँ।'
    ]
  },
  {
    day: 1,
    titleEn: 'Day 1 — Live Cash & UPI Counter Billing',
    titleHinglish: 'दिन 1 — लाइव Cash और UPI काउंटर बिलिंग',
    shopkeeperTasksEn: [
      'Make at least 15 real customer bills using the 30 picture tiles or barcode scan.',
      'Tap Feedback at closing time and write one line on anything that felt slow or confusing.',
      'Download your end-of-day backup file in Safety & Backup.'
    ],
    shopkeeperTasksHinglish: [
      '30 फोटो टाइल्स या barcode स्कैन से कम से कम 15 असली ग्राहक बिल बनाएँ।',
      'दुकान बंद करते समय फ़ीडबैक दबाकर बताएँ कि कौन सा बटन कठिन या धीमा लगा।',
      'Safety & Backup में जाकर दिन का बैकअप डाउनलोड करें।'
    ],
    vendorTasksEn: [
      'Open Vendor Pilot Dashboard at 8 PM IST: check bills per till, errors, and top confusing screens across all 3 shops.',
      'Call any shop with 0 bills or > 0 sync errors within 15 minutes.'
    ],
    vendorTasksHinglish: [
      'शाम 8 बजे Vendor पायलट डैशबोर्ड में तीनों दुकानों के बिल, एरर और उलझन वाली स्क्रीन देखें।',
      'जिस दुकान में sync एरर या शून्य बिल हों, उसे 15 मिनट में कॉल करें।'
    ]
  },
  {
    day: 2,
    titleEn: 'Day 2 — Loose Items, Discounts, Hold & Returns',
    titleHinglish: 'दिन 2 — खुले आइटम, छूट, Hold और वापसी',
    shopkeeperTasksEn: [
      'Bill 3 loose items by weight or rupees (like ₹50 sugar or dal).',
      'Practice Hold Cart and one Return using Manager PIN inside the More menu.',
      'Check Owner Today Home in the evening to review Sales, Cash, and UPI.'
    ],
    shopkeeperTasksHinglish: [
      'वजन या रुपये (जैसे ₹50 चीनी या दाल) से 3 खुले आइटम का bill बनाएँ।',
      'More मेनू से Hold Cart और Manager PIN से एक वापसी (Return) करके देखें।',
      'शाम को मालिक के Today होम में बिक्री, Cash और UPI देखें।'
    ],
    vendorTasksEn: [
      'Review feedback ratings from Day 1 and Day 2; ship any wording or tap-count fixes quickly.',
      'Check Firebase Spark project-wide read/write percentage stays well below 70%.'
    ],
    vendorTasksHinglish: [
      'दिन 1 और दिन 2 की फ़ीडबैक रेटिंग देखें और किसी कठिन शब्द या स्टेप को तुरंत सुधारें।',
      'जाँचें कि Firebase Spark का कुल रीड/राइट उपयोग 70% से नीचे रहे।'
    ]
  },
  {
    day: 3,
    titleEn: 'Day 3 — Real Offline Drill & Auto-Sync',
    titleHinglish: 'दिन 3 — असली ऑफ़लाइन अभ्यास और ऑटो-सिंक',
    shopkeeperTasksEn: [
      'Turn off Wi-Fi/mobile data for 30 minutes, reload the app, and save 5 bills normally.',
      'Turn internet back on and confirm the single status dot turns green with 0 pending bills.',
      'Tap Send diagnostics on WhatsApp once if anything looks stuck.'
    ],
    shopkeeperTasksHinglish: [
      '30 मिनट के लिए इंटरनेट बंद करें, ऐप रीलोड करें और सामान्य रूप से 5 बिल सेव करें।',
      'इंटरनेट चालू करके देखें कि ऊपर का स्टेटस डॉट हरा होकर 0 बाकी बिल दिखाए।',
      'कोई दिक्कत दिखे तो एक बार WhatsApp पर Send diagnostics दबाएँ।'
    ],
    vendorTasksEn: [
      'Verify zero duplicate bill numbers and zero sync failures across all tills on the Pilot Dashboard.',
      'Inspect slowest actions and confirm Cash bill save stays fast (< 250 ms).'
    ],
    vendorTasksHinglish: [
      'पायलट डैशबोर्ड पर जाँचें कि किसी भी Till पर डुप्लीकेट बिल या sync विफलता न हो।',
      'सबसे धीमे काम देखें और पुष्टि करें कि Cash बिल सेव तेज़ (< 250 ms) रहे।'
    ]
  },
  {
    day: 4,
    titleEn: 'Day 4 — Purchases, 2-Min Stock Count & WhatsApp Orders',
    titleHinglish: 'दिन 4 — खरीद बिल, 2-मिनट स्टॉक गिनती और WhatsApp ऑर्डर',
    shopkeeperTasksEn: [
      'Enter one supplier purchase bill and complete one 2-minute Mini Stock Count.',
      'Paste one real customer WhatsApp order in Order Desk and convert it to a bill.',
      'Download your daily verified backup.'
    ],
    shopkeeperTasksHinglish: [
      'एक सप्लायर का खरीद बिल दर्ज करें और 2-मिनट स्टॉक मिनी-काउंट पूरा करें।',
      'Order Desk में एक असली WhatsApp ऑर्डर पेस्ट करके bill में बदलें।',
      'दैनिक सत्यापित बैकअप डाउनलोड करें।'
    ],
    vendorTasksEn: [
      'Check OCR / purchase entry timing on the Slowest Actions list and review any Customer 360 support notes.',
      'Verify backup reminder completion across all 3 pilot shops.'
    ],
    vendorTasksHinglish: [
      'सबसे धीमे कामों में खरीद व OCR समय जाँचें और Customer 360 सपोर्ट नोट्स देखें।',
      'तीनों दुकानों का दैनिक बैकअप पूरा होना सुनिश्चित करें।'
    ]
  },
  {
    day: 5,
    titleEn: 'Day 5 — Full Day Close & Cash/UPI Match',
    titleHinglish: 'दिन 5 — पूरा Day Close और Cash/UPI मिलान',
    shopkeeperTasksEn: [
      'Count drawer cash notes, match Soundbox UPI total, and lock Day Close.',
      'Send the daily WhatsApp summary to the shop owner.',
      'Test a Dry-Run Backup Restore check (safe preview — does not overwrite data).'
    ],
    shopkeeperTasksHinglish: [
      'दराज के नोट गिनें, Soundbox UPI मिलाएँ और Day Close लॉक करें।',
      'मालिक को दैनिक WhatsApp सारांश भेजें।',
      'Safety & Backup में Dry-Run जाँच चलाकर बैकअप फ़ाइल की शुद्धता देखें।'
    ],
    vendorTasksEn: [
      'Check Customer Health Scores and Who-to-Call list for all 3 pilot shops.',
      'Confirm no shop has outdated app versions across DistributionFlow and RetailFlow.'
    ],
    vendorTasksHinglish: [
      'तीनों दुकानों का हेल्थ स्कोर और Who-to-Call सूची जाँचें।',
      'सुनिश्चित करें कि हर दुकान नवीनतम ऐप वर्ज़न पर चल रही है।'
    ]
  },
  {
    day: 6,
    titleEn: 'Days 6–7 — Pilot Review & Go / Rollback Decision',
    titleHinglish: 'दिन 6–7 — पायलट समीक्षा और आगे बढ़ने का निर्णय',
    shopkeeperTasksEn: [
      'Run the shop completely on RetailFlow for two full days without paper backup.',
      'Share final 1–5 rating and top 1 wishlist item via the Feedback button.'
    ],
    shopkeeperTasksHinglish: [
      'दो पूरे दिन कागज़ के बिना पूरी तरह RetailFlow पर दुकान चलाएँ।',
      'फ़ीडबैक बटन से अंतिम 1–5 रेटिंग और सबसे ज़रूरी सुझाव भेजें।'
    ],
    vendorTasksEn: [
      'Review 7-day Pilot Dashboard: avg rating >= 4.0, sync failures = 0, and top 5 confusing screens resolved.',
      'Export pilot feedback & telemetry summary before expanding from 3 shops to 20 shops.'
    ],
    vendorTasksHinglish: [
      '7 दिन के पायलट डैशबोर्ड की समीक्षा करें: औसत रेटिंग >= 4.0, sync विफलता 0 और शीर्ष 5 उलझनें हल।',
      '3 से 20 दुकानों तक बढ़ने से पहले पायलट रिपोर्ट सेव करें।'
    ]
  }
];

export interface PilotRollbackStep {
  step: number;
  titleEn: string;
  titleHinglish: string;
  detailEn: string;
  detailHinglish: string;
}

export const PILOT_ROLLBACK_PLAN: readonly PilotRollbackStep[] = [
  {
    step: 1,
    titleEn: 'Protect Current Shop Data First',
    titleHinglish: 'सबसे पहले दुकान का मौजूदा डेटा सुरक्षित करें',
    detailEn: 'Ask the shopkeeper to tap Safety & Backup -> Download Verified Backup JSON before changing anything.',
    detailHinglish: 'कुछ भी बदलने से पहले दुकानदार से Safety & Backup में सत्यापित JSON बैकअप डाउनलोड करवाएँ।'
  },
  {
    step: 2,
    titleEn: 'Pause Rollout or Switch Back Release Channel',
    titleHinglish: 'नया रोलआउट रोकें या पुराना स्थिर वर्ज़न चुनें',
    detailEn: 'In Vendor Console -> Settings & Safety, switch the affected shop back to STABLE or use Cloudflare Pages "Rollback to previous deployment" (1 click, zero downtime).',
    detailHinglish: 'Vendor Console में प्रभावित दुकान को STABLE पर लाएँ या Cloudflare Pages में 1 क्लिक से पिछला स्थिर वर्ज़न वापस लाएँ।'
  },
  {
    step: 3,
    titleEn: 'Refresh Tablet Cache Safely',
    titleHinglish: 'टैबलेट का कैश सुरक्षित रूप से ताज़ा करें',
    detailEn: 'Only after unsynced bills show 0, reload the app once online so the rolled-back Service Worker activates cleanly.',
    detailHinglish: 'अनसिंक्ड बिल 0 दिखने के बाद ही ऑनलाइन रीलोड करें ताकि पिछला स्थिर वर्ज़न सक्रिय हो जाए।'
  },
  {
    step: 4,
    titleEn: 'Verify & Restore Only via Dry-Run If Needed',
    titleHinglish: 'ज़रूरत होने पर सिर्फ़ Dry-Run के बाद ही रिस्टोर करें',
    detailEn: 'If any local till data was cleared, run Dry-Run Check on the verified JSON backup first, then restore and send a WhatsApp confirmation to the shop owner.',
    detailHinglish: 'डेटा रिस्टोर ज़रूरी हो तो पहले Dry-Run से जाँच करें, फिर रिस्टोर करके मालिक को WhatsApp पर पुष्टि भेजें।'
  }
];

export function loadPilotChecklistDoneMap(): Record<string, boolean> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PILOT_CHECKLIST_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch { /* fallback */ }
  return {};
}

export function togglePilotChecklistItem(itemKey: string): Record<string, boolean> {
  const cur = loadPilotChecklistDoneMap();
  const next = { ...cur, [itemKey]: !cur[itemKey] };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PILOT_CHECKLIST_STATE_KEY, JSON.stringify(next));
    }
  } catch { /* ignore */ }
  return next;
}

export function markPilotBackupCompleted(todayIso: string = getIstDateIso()): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PILOT_LAST_BACKUP_KEY, todayIso);
    }
  } catch { /* ignore */ }
}

export function evaluatePilotBackupReminder(todayIso: string = getIstDateIso()): {
  lastBackupDate: string | null;
  daysSinceBackup: number | null;
  dueNow: boolean;
  messageEn: string;
  messageHinglish: string;
} {
  let lastBackupDate: string | null = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      lastBackupDate = window.localStorage.getItem(PILOT_LAST_BACKUP_KEY);
    }
  } catch { /* ignore */ }

  if (!lastBackupDate || !/^\d{4}-\d{2}-\d{2}$/.test(lastBackupDate)) {
    return {
      lastBackupDate: null,
      daysSinceBackup: null,
      dueNow: true,
      messageEn: 'Pilot Backup Reminder: Take a quick verified JSON backup today before closing the shop.',
      messageHinglish: 'पायलट बैकअप रिमाइंडर: दुकान बंद करने से पहले आज का सत्यापित JSON बैकअप ज़रूर डाउनलोड करें।'
    };
  }

  const daysSinceBackup = Math.max(0, diffDaysIst(lastBackupDate, todayIso));
  const dueNow = daysSinceBackup >= 1;
  return {
    lastBackupDate,
    daysSinceBackup,
    dueNow,
    messageEn: dueNow
      ? `Last backup was ${daysSinceBackup} day(s) ago (${lastBackupDate}) — take a fresh 1-tap backup today.`
      : `Today’s pilot backup is complete (${lastBackupDate}).`,
    messageHinglish: dueNow
      ? `पिछला बैकअप ${daysSinceBackup} दिन पहले (${lastBackupDate}) हुआ था — आज नया बैकअप सेव करें।`
      : `आज का पायलट बैकअप पूरा हो गया है (${lastBackupDate})।`
  };
}
