import { buildCsvReport } from './principalBiEngine';
import { buildTenantBackupPayload } from './saasEngine';
import { addDaysIst, diffDaysIst, getIstDateIso } from './istDate';

export const WEEKLY_BACKUP_INTERVAL_DAYS = 7;
const LAST_BACKUP_PREFIX = 'distflow_last_backup_v1_';
const SNOOZE_BACKUP_PREFIX = 'distflow_snooze_backup_v1_';
const memoryLastBackup = new Map<string, string>();
const memorySnoozeBackup = new Map<string, string>();

export interface WeeklyBackupReminderState {
  lastBackupDate: string | null;
  daysSinceLastBackup: number | null;
  snoozedUntilDate: string | null;
  isDue: boolean;
  message: string;
}

function readStr(key: string, mem: Map<string, string>): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // fallback to memory store when localStorage is unavailable
  }
  return mem.get(key) ?? null;
}

function writeStr(key: string, val: string, mem: Map<string, string>): void {
  mem.set(key, val);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // ignore
  }
}

export function recordLocalBackupCompleted(
  tenantId: string,
  dateIso: string = getIstDateIso()
): void {
  writeStr(`${LAST_BACKUP_PREFIX}${tenantId}`, dateIso.slice(0, 10), memoryLastBackup);
}

export function snoozeWeeklyBackupReminder(
  tenantId: string,
  days: number = WEEKLY_BACKUP_INTERVAL_DAYS,
  referenceDate: string = getIstDateIso()
): string {
  const until = addDaysIst(referenceDate.slice(0, 10), Math.max(1, days));
  writeStr(`${SNOOZE_BACKUP_PREFIX}${tenantId}`, until, memorySnoozeBackup);
  return until;
}

export function getWeeklyBackupReminder(
  tenantId: string,
  referenceDate: string = getIstDateIso()
): WeeklyBackupReminderState {
  const today = referenceDate.slice(0, 10);
  const lastBackupDate = readStr(`${LAST_BACKUP_PREFIX}${tenantId}`, memoryLastBackup);
  const snoozedUntilDate = readStr(`${SNOOZE_BACKUP_PREFIX}${tenantId}`, memorySnoozeBackup);
  const isSnoozed = Boolean(snoozedUntilDate && snoozedUntilDate > today);

  if (!lastBackupDate) {
    return {
      lastBackupDate: null,
      daysSinceLastBackup: null,
      snoozedUntilDate,
      isDue: !isSnoozed,
      message: 'Weekly Backup Reminder: Save a local JSON or CSV copy of your books to Downloads.'
    };
  }

  const daysSinceLastBackup = Math.max(0, diffDaysIst(lastBackupDate, today));
  const isDue = !isSnoozed && daysSinceLastBackup >= WEEKLY_BACKUP_INTERVAL_DAYS;

  return {
    lastBackupDate,
    daysSinceLastBackup,
    snoozedUntilDate,
    isDue,
    message: isDue
      ? `Back up now: Last local backup was ${daysSinceLastBackup} day(s) ago (${lastBackupDate}).`
      : `Last backup saved ${daysSinceLastBackup === 0 ? 'today' : `${daysSinceLastBackup} day(s) ago`} (${lastBackupDate}).`
  };
}

export function resetWeeklyBackupReminderStore(): void {
  memoryLastBackup.clear();
  memorySnoozeBackup.clear();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rm: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(LAST_BACKUP_PREFIX) || k.startsWith(SNOOZE_BACKUP_PREFIX))) {
          rm.push(k);
        }
      }
      rm.forEach((k) => window.localStorage.removeItem(k));
    }
  } catch {
    // ignore
  }
}

export function buildWorkspaceCsvBackup(
  tenantId: string,
  collections: Record<string, unknown[]>
): string {
  const rows: Array<Array<string | number>> = [];

  for (const [collectionName, items] of Object.entries(collections)) {
    if (!Array.isArray(items)) continue;
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const id = String(obj.id ?? '');
      const ref = String(
        obj.invoiceNumber ??
          obj.receiptNumber ??
          obj.supplierInvoiceNo ??
          obj.estimateNumber ??
          obj.skuCode ??
          obj.batchNumber ??
          obj.name ??
          obj.title ??
          id
      );
      const party = String(
        obj.retailerName ?? obj.principalName ?? obj.name ?? obj.requestedBy ?? obj.payeeName ?? ''
      );
      const date = String(
        obj.invoiceDate ?? obj.date ?? obj.orderDate ?? obj.expiryDate ?? obj.createdAt ?? ''
      ).slice(0, 10);
      const amount = Number(
        obj.grandTotal ?? obj.amount ?? obj.outstandingBalance ?? obj.sellingPrice ?? obj.totalAmount ?? obj.cashInHandINR ?? 0
      );
      const status = String(
        obj.status ?? obj.reconciliationStatus ?? (obj.active === false ? 'INACTIVE' : 'ACTIVE')
      );
      rows.push([tenantId, collectionName, id, ref, party, date, Number.isFinite(amount) ? amount : 0, status]);
    }
  }

  return buildCsvReport(
    ['Tenant ID', 'Collection', 'Record ID', 'Reference / Name', 'Party / User', 'Date', 'Amount / Value (INR)', 'Status'],
    rows
  );
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadLocalJsonBackup(
  tenantId: string,
  collections: Record<string, unknown[]>,
  todayIso: string = getIstDateIso()
): string {
  const json = buildTenantBackupPayload(tenantId, collections);
  const filename = `distributionflow-backup-${tenantId}-${todayIso}.json`;
  triggerFileDownload(json, filename, 'application/json;charset=utf-8;');
  recordLocalBackupCompleted(tenantId, todayIso);
  return filename;
}

export function downloadLocalCsvBackup(
  tenantId: string,
  collections: Record<string, unknown[]>,
  todayIso: string = getIstDateIso()
): string {
  const csv = buildWorkspaceCsvBackup(tenantId, collections);
  const filename = `distributionflow-backup-${tenantId}-${todayIso}.csv`;
  triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
  recordLocalBackupCompleted(tenantId, todayIso);
  return filename;
}
