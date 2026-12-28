import { DeliveryAssignment, OfflineOrderItem, SalesTarget } from '../types/domain';
import { round2 } from './gstEngine';

export interface IncentiveResult {
  achievementPercent: number;
  tier: 'BELOW_THRESHOLD' | 'STANDARD' | 'ACCELERATOR';
  incentiveAmount: number;
}

/**
 * Calculates salesperson incentive:
 * - Below 80% of target: ₹0 (BELOW_THRESHOLD)
 * - 80% to 99.99%: baseIncentivePercent on achievedAmount (STANDARD)
 * - 100% and above: 1.5x accelerator on achievedAmount (ACCELERATOR)
 */
export function calculateSalesIncentive(target: SalesTarget): IncentiveResult {
  if (target.targetAmount <= 0 || target.achievedAmount <= 0) {
    return { achievementPercent: 0, tier: 'BELOW_THRESHOLD', incentiveAmount: 0 };
  }

  const achievementPercent = round2((target.achievedAmount / target.targetAmount) * 100);

  if (achievementPercent < 80) {
    return { achievementPercent, tier: 'BELOW_THRESHOLD', incentiveAmount: 0 };
  }

  if (achievementPercent >= 100) {
    const incentiveAmount = round2((target.achievedAmount * target.baseIncentivePercent * 1.5) / 100);
    return { achievementPercent, tier: 'ACCELERATOR', incentiveAmount };
  }

  const incentiveAmount = round2((target.achievedAmount * target.baseIncentivePercent) / 100);
  return { achievementPercent, tier: 'STANDARD', incentiveAmount };
}

export function enqueueOfflineOrder(
  queue: OfflineOrderItem[],
  item: OfflineOrderItem
): OfflineOrderItem[] {
  if (queue.some((q) => q.id === item.id)) {
    return queue; // Prevent duplicate offline submissions
  }
  return [item, ...queue];
}

export function markOfflineOrdersSynced(queue: OfflineOrderItem[]): {
  updatedQueue: OfflineOrderItem[];
  syncedCount: number;
} {
  let syncedCount = 0;
  const updatedQueue = queue.map((item) => {
    if (!item.synced) {
      syncedCount += 1;
      return { ...item, synced: true };
    }
    return item;
  });
  return { updatedQueue, syncedCount };
}

export interface DeliveryRunSummary {
  totalAssigned: number;
  deliveredCount: number;
  partialCount: number;
  failedCount: number;
  pendingCount: number;
  totalInvoiceValue: number;
  totalCashCollected: number;
}

export function reconcileDeliveryRun(assignments: DeliveryAssignment[]): DeliveryRunSummary {
  const summary: DeliveryRunSummary = {
    totalAssigned: assignments.length,
    deliveredCount: 0,
    partialCount: 0,
    failedCount: 0,
    pendingCount: 0,
    totalInvoiceValue: 0,
    totalCashCollected: 0
  };

  for (const a of assignments) {
    summary.totalInvoiceValue = round2(summary.totalInvoiceValue + a.invoiceAmount);
    summary.totalCashCollected = round2(summary.totalCashCollected + a.cashCollected);
    if (a.status === 'DELIVERED') summary.deliveredCount += 1;
    else if (a.status === 'PARTIAL') summary.partialCount += 1;
    else if (a.status === 'FAILED') summary.failedCount += 1;
    else summary.pendingCount += 1;
  }

  return summary;
}

export const MAX_POD_SIGNATURE_BYTES = 250000;

/**
 * Validates that a POD signature is either empty/undefined OR a genuine base64 PNG/JPEG data URI
 * within safe size bounds (blocks remote tracking URLs, SVG/JS URIs, and oversized payloads).
 */
export function isValidPodSignatureDataUrl(url: string | undefined | null): boolean {
  if (!url || url.trim() === '') return true;
  return (
    url.length <= MAX_POD_SIGNATURE_BYTES &&
    /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}
