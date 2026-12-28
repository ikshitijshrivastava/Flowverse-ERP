import { APP_VERSION_INFO } from './appVersion';
import { getIstDateTimeIso } from './istDate';

export type AppErrorSource =
  | 'REACT_BOUNDARY'
  | 'WINDOW_ERROR'
  | 'UNHANDLED_REJECTION'
  | 'SAVE_FAILURE'
  | 'MANUAL';

export interface AppErrorLogEntry {
  id: string;
  timestampIst: string;
  version: string;
  buildId: string;
  screen: string;
  source: AppErrorSource;
  message: string;
  stackPreview?: string;
}

export const MAX_ERROR_LOG_ENTRIES = 50;
const ERROR_LOG_STORAGE_KEY = 'distflow_in_app_error_log_v1';

let memoryErrorLog: AppErrorLogEntry[] = [];
let currentScreenTag = 'home';
let globalHandlersInstalled = false;

/** Strips emails, 10-digit Indian phone numbers, and GSTINs so error logs stay privacy-safe. */
export function sanitizeErrorMessage(raw: string): string {
  return (raw || 'Unknown error')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email-redacted]')
    .replace(/\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g, '[gstin-redacted]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[phone-redacted]')
    .slice(0, 320);
}

export function setCurrentErrorScreen(screen: string): void {
  if (screen && screen.trim()) {
    currentScreenTag = screen.trim().slice(0, 60);
  }
}

export function getCurrentErrorScreen(): string {
  if (typeof window !== 'undefined' && window.location?.hash) {
    const hashTab = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim();
    if (hashTab) return hashTab.slice(0, 60);
  }
  return currentScreenTag;
}

function readStoredLogs(): AppErrorLogEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ERROR_LOG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryErrorLog = parsed.slice(0, MAX_ERROR_LOG_ENTRIES) as AppErrorLogEntry[];
          return memoryErrorLog;
        }
      }
    }
  } catch {
    // fallback to memory store
  }
  return memoryErrorLog;
}

function persistLogs(entries: AppErrorLogEntry[]): void {
  const capped = entries.slice(0, MAX_ERROR_LOG_ENTRIES);
  memoryErrorLog = capped;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ERROR_LOG_STORAGE_KEY, JSON.stringify(capped));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function recordAppError(input: {
  source: AppErrorSource;
  message: string;
  screen?: string;
  stack?: string;
  timestampMs?: number;
}): AppErrorLogEntry {
  const entry: AppErrorLogEntry = {
    id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestampIst: getIstDateTimeIso(input.timestampMs ?? Date.now()),
    version: APP_VERSION_INFO.version,
    buildId: APP_VERSION_INFO.buildId,
    screen: (input.screen || getCurrentErrorScreen()).slice(0, 60),
    source: input.source,
    message: sanitizeErrorMessage(input.message),
    ...(input.stack
      ? {
          stackPreview: sanitizeErrorMessage(
            input.stack
              .split('\n')
              .slice(0, 3)
              .join(' | ')
          )
        }
      : {})
  };
  const next = [entry, ...readStoredLogs()].slice(0, MAX_ERROR_LOG_ENTRIES);
  persistLogs(next);
  return entry;
}

export function getAppErrorLogs(): AppErrorLogEntry[] {
  return [...readStoredLogs()];
}

export function clearAppErrorLogs(): void {
  memoryErrorLog = [];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(ERROR_LOG_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function buildShareableErrorLogText(limitCount: number = 15): string {
  const logs = getAppErrorLogs().slice(0, Math.max(1, limitCount));
  const header = [
    'DistributionFlow-ERP Error Log (No Personal Data)',
    `App Version: ${APP_VERSION_INFO.fullLabel}`,
    `Total Recorded Errors: ${getAppErrorLogs().length} (max ${MAX_ERROR_LOG_ENTRIES})`
  ];
  if (logs.length === 0) {
    return [...header, 'No errors recorded.'].join('\n');
  }
  const lines = logs.map(
    (e, idx) =>
      `${idx + 1}. [${e.timestampIst}] (${e.source} @ ${e.screen}, v${e.version}): ${e.message}`
  );
  return [...header, ...lines].join('\n');
}

export function buildErrorLogJson(): string {
  return JSON.stringify(
    {
      exportedAtIst: getIstDateTimeIso(),
      appVersion: APP_VERSION_INFO.version,
      buildDate: APP_VERSION_INFO.buildDate,
      buildId: APP_VERSION_INFO.buildId,
      privacyNote: 'No personal, customer, or financial data included.',
      entries: getAppErrorLogs()
    },
    null,
    2
  );
}

/**
 * Installs global handlers for uncaught synchronous errors and unhandled Promise rejections.
 * Returns a cleanup callback (useful in tests). Idempotent when called once at boot.
 */
export function installGlobalErrorHandlers(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (globalHandlersInstalled) return () => {};

  const onWindowError = (ev: ErrorEvent) => {
    const errObj = ev.error instanceof Error ? ev.error : undefined;
    const msg = errObj?.message || ev.message || 'Unhandled runtime error';
    recordAppError({
      source: 'WINDOW_ERROR',
      message: msg,
      stack: errObj?.stack
    });
  };

  const onUnhandledRejection = (ev: PromiseRejectionEvent) => {
    const reason = ev.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    const stack = reason instanceof Error ? reason.stack : undefined;
    recordAppError({
      source: 'UNHANDLED_REJECTION',
      message: msg,
      stack
    });
  };

  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);
  globalHandlersInstalled = true;

  return () => {
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
    globalHandlersInstalled = false;
  };
}
