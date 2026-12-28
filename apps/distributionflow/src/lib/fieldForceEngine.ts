import {
  AppLanguage,
  BeatDayOfWeek,
  CompanySettings,
  GSTInvoice,
  PaymentReceipt,
  BeatPlan,
  FieldVisit,
  FosAttendanceRecord,
  NoOrderReason,
  PrincipalClaim,
  PrincipalClaimType,
  Retailer,
  RetailerChannel,
  RetailerOutletClass,
  SalesTarget,
  UserProfile,
  VisitOutcome
} from '../types/domain';
import { round2 } from './gstEngine';
import { generateDocumentId } from './idGenerator';
import { diffDaysIst, getIstDateIso, getIstWeekdayCode } from './istDate';

export const BEAT_DAYS: ReadonlyArray<{ code: BeatDayOfWeek; en: string; hinglish: string }> = [
  { code: 'MON', en: 'Monday', hinglish: 'सोमवार (Mon)' },
  { code: 'TUE', en: 'Tuesday', hinglish: 'मंगलवार (Tue)' },
  { code: 'WED', en: 'Wednesday', hinglish: 'बुधवार (Wed)' },
  { code: 'THU', en: 'Thursday', hinglish: 'गुरुवार (Thu)' },
  { code: 'FRI', en: 'Friday', hinglish: 'शुक्रवार (Fri)' },
  { code: 'SAT', en: 'Saturday', hinglish: 'शनिवार (Sat)' },
  { code: 'SUN', en: 'Sunday', hinglish: 'रविवार (Sun)' }
];

export const VISIT_OUTCOMES: ReadonlyArray<{ code: VisitOutcome; en: string; hinglish: string; tone: string }> = [
  { code: 'ORDER_TAKEN', en: 'Order Taken', hinglish: 'Order मिला', tone: 'emerald' },
  { code: 'NO_ORDER', en: 'No Order', hinglish: 'Order नहीं मिला', tone: 'amber' },
  { code: 'PAYMENT_COLLECTED', en: 'Payment Collected', hinglish: 'Payment वसूली हुई', tone: 'indigo' },
  { code: 'COMPLAINT', en: 'Complaint', hinglish: 'शिकायत (Complaint)', tone: 'rose' },
  { code: 'NOT_VISITED', en: 'Not Visited', hinglish: 'Visit नहीं हुई', tone: 'slate' }
];

export const NO_ORDER_REASONS: ReadonlyArray<{ code: NoOrderReason; en: string; hinglish: string }> = [
  { code: 'STOCK_AVAILABLE', en: 'Stock Available', hinglish: 'Stock पहले से है' },
  { code: 'OWES_PAYMENT', en: 'Owes Payment', hinglish: 'पुराना Payment बाकी है' },
  { code: 'SHOP_CLOSED', en: 'Shop Closed', hinglish: 'दुकान बंद थी' },
  { code: 'COMPETITOR', en: 'Competitor', hinglish: 'दूसरी Company (Competitor)' },
  { code: 'PRICE_ISSUE', en: 'Price Issue', hinglish: 'Rate / Price का मसला' }
];

export const OUTLET_CLASSES: ReadonlyArray<{ code: RetailerOutletClass; en: string; hinglish: string }> = [
  { code: 'A', en: 'Class A (High Volume)', hinglish: 'Class A (बड़ा Customer)' },
  { code: 'B', en: 'Class B (Regular)', hinglish: 'Class B (नियमित)' },
  { code: 'C', en: 'Class C (Small)', hinglish: 'Class C (छोटा)' }
];

export const RETAILER_CHANNELS: ReadonlyArray<{ code: RetailerChannel; en: string; hinglish: string }> = [
  { code: 'KIRANA', en: 'Kirana', hinglish: 'किराना (Kirana)' },
  { code: 'SUPERMARKET', en: 'Supermarket', hinglish: 'Supermarket' },
  { code: 'WHOLESALE', en: 'Wholesale', hinglish: 'थोक (Wholesale)' },
  { code: 'CHEMIST', en: 'Chemist / Pharma', hinglish: 'Chemist / मेडिकल' },
  { code: 'HORECA', en: 'HoReCa (Hotel/Cafe)', hinglish: 'Hotel / Cafe (HoReCa)' },
  { code: 'GENERAL_STORE', en: 'General Store', hinglish: 'General Store' },
  { code: 'OTHER', en: 'Other', hinglish: 'अन्य (Other)' }
];

export const LEAVE_REASONS: ReadonlyArray<{ en: string; hinglish: string }> = [
  { en: 'Personal / Family', hinglish: 'निजी / परिवार का काम' },
  { en: 'Medical / Sick Leave', hinglish: 'तबीयत खराब (Medical)' },
  { en: 'Weekly Off / Holiday', hinglish: 'साप्ताहिक छुट्टी (Holiday)' },
  { en: 'Market Closed', hinglish: 'मार्केट बंद है' }
];

export const CLAIM_TYPES: ReadonlyArray<{ code: PrincipalClaimType; en: string; hinglish: string }> = [
  { code: 'SCHEME_REIMBURSEMENT', en: 'Scheme', hinglish: 'Scheme क्लेम' },
  { code: 'DAMAGE_CLAIM', en: 'Damage', hinglish: 'Damage (टूटा माल)' },
  { code: 'EXPIRY_RETURN', en: 'Expiry', hinglish: 'Expiry वापसी' },
  { code: 'FREIGHT_CLAIM', en: 'Freight', hinglish: 'Freight (भाड़ा)' },
  { code: 'DISPLAY_CLAIM', en: 'Display', hinglish: 'Display (दुकान सजावट)' }
];

export function pickLabel(lang: AppLanguage, item: { en: string; hinglish: string }): string {
  return lang === 'hinglish' || lang === 'hi' ? item.hinglish : item.en;
}

export function getBeatDayLabel(day: BeatDayOfWeek, lang: AppLanguage): string {
  const found = BEAT_DAYS.find((d) => d.code === day);
  return found ? pickLabel(lang, found) : day;
}

export function getVisitOutcomeLabel(outcome: VisitOutcome | undefined, lang: AppLanguage): string {
  if (!outcome) return lang === 'hinglish' || lang === 'hi' ? 'Check-in हुआ' : 'Checked In';
  const found = VISIT_OUTCOMES.find((o) => o.code === outcome);
  return found ? pickLabel(lang, found) : outcome;
}

export function getNoOrderReasonLabel(reason: NoOrderReason | undefined, lang: AppLanguage): string {
  if (!reason) return '';
  const found = NO_ORDER_REASONS.find((r) => r.code === reason);
  return found ? pickLabel(lang, found) : reason;
}

export function getClaimTypeLabel(type: PrincipalClaimType, lang: AppLanguage): string {
  const found = CLAIM_TYPES.find((c) => c.code === type);
  return found ? pickLabel(lang, found) : type;
}

export function getChannelLabel(channel: RetailerChannel | undefined, lang: AppLanguage): string {
  if (!channel) return '';
  const found = RETAILER_CHANNELS.find((c) => c.code === channel);
  return found ? pickLabel(lang, found) : channel;
}

export function getTodayBeatDayOfWeek(dateIso?: string): BeatDayOfWeek {
  return getIstWeekdayCode(dateIso ? dateIso.slice(0, 10) : new Date());
}

export function reorderBeatRetailers(
  retailerIds: string[],
  index: number,
  direction: 'UP' | 'DOWN'
): string[] {
  const targetIdx = direction === 'UP' ? index - 1 : index + 1;
  if (index < 0 || index >= retailerIds.length || targetIdx < 0 || targetIdx >= retailerIds.length) {
    return [...retailerIds];
  }
  const next = [...retailerIds];
  const [moved] = next.splice(index, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function filterBeatsForView(
  beats: BeatPlan[],
  options: { fosUid?: string; dayOfWeek?: BeatDayOfWeek | 'ALL'; onlyAssigned?: boolean }
): BeatPlan[] {
  return beats.filter((b) => {
    if (!b.active) return false;
    if (options.onlyAssigned && options.fosUid && b.assignedFosUid !== options.fosUid) return false;
    if (options.dayOfWeek && options.dayOfWeek !== 'ALL' && b.dayOfWeek !== options.dayOfWeek) return false;
    return true;
  });
}

const OFFLINE_VISITS_PREFIX = 'distflow_offline_visits_v33_';
const OFFLINE_ATTENDANCE_PREFIX = 'distflow_offline_attendance_v33_';

export function loadOfflineVisitQueue(tenantId: string): FieldVisit[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(`${OFFLINE_VISITS_PREFIX}${tenantId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineVisitQueue(tenantId: string, queue: FieldVisit[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${OFFLINE_VISITS_PREFIX}${tenantId}`, JSON.stringify(queue));
  } catch {
    // ignore storage restrictions
  }
}

export function enqueueOfflineVisit(queue: FieldVisit[], visit: FieldVisit): FieldVisit[] {
  const flagged: FieldVisit = { ...visit, offlineQueued: true };
  const idx = queue.findIndex((v) => v.id === visit.id);
  if (idx >= 0) {
    const next = [...queue];
    next[idx] = flagged;
    return next;
  }
  return [flagged, ...queue];
}

export function loadOfflineAttendanceQueue(tenantId: string): FosAttendanceRecord[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(`${OFFLINE_ATTENDANCE_PREFIX}${tenantId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineAttendanceQueue(tenantId: string, queue: FosAttendanceRecord[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${OFFLINE_ATTENDANCE_PREFIX}${tenantId}`, JSON.stringify(queue));
  } catch {
    // ignore storage restrictions
  }
}

export function buildVisitLogRecord(input: {
  retailer: Retailer;
  salespersonUid: string;
  salespersonName: string;
  outcome: VisitOutcome;
  noOrderReason?: NoOrderReason;
  orderAmount?: number;
  collectionAmount?: number;
  linesCount?: number;
  complaintNote?: string;
  notes?: string;
  beatId?: string;
  beatName?: string;
  gpsSkipped: boolean;
  lat?: number;
  lng?: number;
  date?: string;
  checkInTime?: string;
  isOnline: boolean;
}): FieldVisit {
  const nowIso = new Date().toISOString();
  const date = input.date || nowIso.slice(0, 10);
  const checkInTime = input.checkInTime || nowIso.slice(11, 16);
  const status: FieldVisit['status'] =
    input.outcome === 'ORDER_TAKEN'
      ? 'ORDER_BOOKED'
      : input.outcome === 'NOT_VISITED'
        ? 'PLANNED'
        : 'CHECKED_IN';

  return {
    id: generateDocumentId('vis'),
    retailerId: input.retailer.id,
    retailerName: input.retailer.name,
    territory: input.retailer.territory,
    salespersonUid: input.salespersonUid,
    salespersonName: input.salespersonName,
    ...(input.beatId ? { beatId: input.beatId } : {}),
    ...(input.beatName ? { beatName: input.beatName } : {}),
    date,
    status,
    gpsConsent: !input.gpsSkipped,
    gpsSkipped: input.gpsSkipped,
    ...(!input.gpsSkipped && typeof input.lat === 'number' ? { lat: input.lat } : {}),
    ...(!input.gpsSkipped && typeof input.lng === 'number' ? { lng: input.lng } : {}),
    checkInTime,
    outcome: input.outcome,
    ...(input.outcome === 'NO_ORDER' && input.noOrderReason ? { noOrderReason: input.noOrderReason } : {}),
    ...(input.outcome === 'ORDER_TAKEN' && typeof input.orderAmount === 'number' ? { orderAmount: round2(Math.max(0, input.orderAmount)) } : {}),
    ...(input.outcome === 'PAYMENT_COLLECTED' && typeof input.collectionAmount === 'number' ? { collectionAmount: round2(Math.max(0, input.collectionAmount)) } : {}),
    ...(typeof input.linesCount === 'number' && input.linesCount > 0 ? { linesCount: Math.round(input.linesCount) } : {}),
    ...(input.outcome === 'COMPLAINT' && input.complaintNote?.trim() ? { complaintNote: input.complaintNote.trim() } : {}),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    offlineQueued: !input.isOnline,
    ...(input.isOnline ? { syncedAt: nowIso } : {})
  };
}

export function applyVisitToRetailer(retailer: Retailer, visit: FieldVisit): Retailer {
  if (visit.outcome === 'NOT_VISITED') return retailer;
  const nextLastVisit =
    !retailer.lastVisitDate || visit.date >= retailer.lastVisitDate
      ? visit.date
      : retailer.lastVisitDate;
  const nextLastOrder =
    visit.outcome === 'ORDER_TAKEN'
      ? (!retailer.lastOrderDate || visit.date >= retailer.lastOrderDate ? visit.date : retailer.lastOrderDate)
      : retailer.lastOrderDate;

  return {
    ...retailer,
    lastVisitDate: nextLastVisit,
    ...(nextLastOrder ? { lastOrderDate: nextLastOrder } : {})
  };
}

export function buildAttendanceId(salespersonUid: string, date: string): string {
  return `att_${salespersonUid.replace(/[^a-zA-Z0-9_-]/g, '')}_${date.slice(0, 10)}`;
}

export function buildDayStartAttendance(input: {
  existing?: FosAttendanceRecord | null;
  salespersonUid: string;
  salespersonName: string;
  date?: string;
  time?: string;
  gpsSkipped?: boolean;
  lat?: number;
  lng?: number;
  isOnline: boolean;
}): FosAttendanceRecord {
  const nowIso = new Date().toISOString();
  const date = input.date || nowIso.slice(0, 10);
  const time = input.time || nowIso.slice(11, 16);
  return {
    id: input.existing?.id || buildAttendanceId(input.salespersonUid, date),
    salespersonUid: input.salespersonUid,
    salespersonName: input.salespersonName,
    date,
    status: 'PRESENT',
    dayStartTime: input.existing?.dayStartTime || time,
    ...(input.existing?.dayEndTime ? { dayEndTime: input.existing.dayEndTime } : {}),
    gpsSkipped: Boolean(input.gpsSkipped),
    ...(!input.gpsSkipped && typeof input.lat === 'number' ? { startLat: input.lat } : {}),
    ...(!input.gpsSkipped && typeof input.lng === 'number' ? { startLng: input.lng } : {}),
    offlineQueued: !input.isOnline,
    updatedAt: nowIso
  };
}

export function buildDayEndAttendance(
  existing: FosAttendanceRecord,
  isOnline: boolean,
  time?: string
): FosAttendanceRecord {
  const nowIso = new Date().toISOString();
  return {
    ...existing,
    status: 'PRESENT',
    dayEndTime: time || nowIso.slice(11, 16),
    offlineQueued: !isOnline,
    updatedAt: nowIso
  };
}

export function buildLeaveAttendance(input: {
  salespersonUid: string;
  salespersonName: string;
  date?: string;
  leaveReason?: string;
  isOnline: boolean;
}): FosAttendanceRecord {
  const nowIso = new Date().toISOString();
  const date = input.date || nowIso.slice(0, 10);
  return {
    id: buildAttendanceId(input.salespersonUid, date),
    salespersonUid: input.salespersonUid,
    salespersonName: input.salespersonName,
    date,
    status: 'LEAVE',
    ...(input.leaveReason?.trim() ? { leaveReason: input.leaveReason.trim() } : {}),
    offlineQueued: !input.isOnline,
    updatedAt: nowIso
  };
}

export interface MultiKpiTargetSummary {
  salesPct: number;
  collectionPct: number;
  newRetailersPct: number;
  linesPerCallPct: number;
  overallScorePct: number;
}

export function calculateMultiKpiTargetProgress(target: SalesTarget): MultiKpiTargetSummary {
  const pct = (ach: number | undefined, tgt: number | undefined) => {
    const tVal = Number(tgt ?? 0);
    const aVal = Number(ach ?? 0);
    if (tVal <= 0) return 0;
    return round2((Math.max(0, aVal) / tVal) * 100);
  };

  const salesPct = pct(target.achievedAmount, target.targetAmount);
  const collectionPct = pct(target.collectionAchievedAmount, target.collectionTargetAmount);
  const newRetailersPct = pct(target.newRetailersAchieved, target.newRetailersTarget);
  const linesPerCallPct = pct(target.linesPerCallAchieved, target.linesPerCallTarget);

  const activeKpis: number[] = [];
  if ((target.targetAmount ?? 0) > 0) activeKpis.push(Math.min(150, salesPct));
  if ((target.collectionTargetAmount ?? 0) > 0) activeKpis.push(Math.min(150, collectionPct));
  if ((target.newRetailersTarget ?? 0) > 0) activeKpis.push(Math.min(150, newRetailersPct));
  if ((target.linesPerCallTarget ?? 0) > 0) activeKpis.push(Math.min(150, linesPerCallPct));

  const overallScorePct =
    activeKpis.length > 0
      ? round2(activeKpis.reduce((s, v) => s + v, 0) / activeKpis.length)
      : 0;

  return { salesPct, collectionPct, newRetailersPct, linesPerCallPct, overallScorePct };
}

export type ClaimAgeBucket = '0-15d' | '16-30d' | '31-60d' | '60+d';

export interface ClaimAgeingInfo {
  ageDays: number;
  overdueDays: number;
  isOverdue: boolean;
  bucket: ClaimAgeBucket;
  unsettledAmount: number;
}

export function calculateClaimAgeing(
  claim: PrincipalClaim,
  referenceDateIso?: string
): ClaimAgeingInfo {
  const refIso = referenceDateIso ? referenceDateIso.slice(0, 10) : getIstDateIso();
  const startIso = (claim.submittedDate || claim.date || refIso).slice(0, 10);

  const isClosed = claim.status === 'SETTLED' || claim.status === 'REJECTED';
  const rawAge = Math.max(0, diffDaysIst(startIso, refIso));
  const ageDays = isClosed ? 0 : rawAge;

  let overdueDays = 0;
  if (!isClosed && claim.expectedDate) {
    const pastDue = diffDaysIst(claim.expectedDate.slice(0, 10), refIso);
    if (pastDue > 0) overdueDays = pastDue;
  }

  let bucket: ClaimAgeBucket = '0-15d';
  if (ageDays > 60) bucket = '60+d';
  else if (ageDays > 30) bucket = '31-60d';
  else if (ageDays > 15) bucket = '16-30d';

  const settled = claim.status === 'SETTLED' ? (claim.settledAmount ?? claim.amount) : (claim.settledAmount ?? 0);
  const unsettledAmount =
    claim.status === 'REJECTED'
      ? 0
      : round2(Math.max(0, claim.amount - Math.max(0, settled)));

  return {
    ageDays,
    overdueDays,
    isOverdue: overdueDays > 0,
    bucket,
    unsettledAmount
  };
}

export interface ClaimsAgeingSummary {
  totalOpenCount: number;
  totalOpenAmount: number;
  totalSettledAmount: number;
  overdueCount: number;
  buckets: Record<ClaimAgeBucket, { count: number; amount: number }>;
}

export function summarizeClaimsAgeing(
  claims: PrincipalClaim[],
  referenceDateIso?: string
): ClaimsAgeingSummary {
  const summary: ClaimsAgeingSummary = {
    totalOpenCount: 0,
    totalOpenAmount: 0,
    totalSettledAmount: 0,
    overdueCount: 0,
    buckets: {
      '0-15d': { count: 0, amount: 0 },
      '16-30d': { count: 0, amount: 0 },
      '31-60d': { count: 0, amount: 0 },
      '60+d': { count: 0, amount: 0 }
    }
  };

  for (const c of claims) {
    const info = calculateClaimAgeing(c, referenceDateIso);
    if (c.status === 'SETTLED') {
      summary.totalSettledAmount = round2(summary.totalSettledAmount + (c.settledAmount ?? c.amount));
    } else if (c.status !== 'REJECTED') {
      summary.totalOpenCount += 1;
      summary.totalOpenAmount = round2(summary.totalOpenAmount + info.unsettledAmount);
      if (info.isOverdue) summary.overdueCount += 1;
      summary.buckets[info.bucket].count += 1;
      summary.buckets[info.bucket].amount = round2(summary.buckets[info.bucket].amount + info.unsettledAmount);
    }
  }
  return summary;
}

export const DEMO_BEATS: BeatPlan[] = [
  {
    id: 'beat-demo-01',
    name: 'Indiranagar East Route',
    dayOfWeek: 'MON',
    retailerIds: ['ret-demo-01', 'ret-demo-02', 'ret-demo-09', 'ret-demo-15'],
    assignedFosUid: 'demo-sales_rep',
    assignedFosName: 'Karthik Sales Rep',
    active: true,
    createdAt: '2026-12-01T08:00:00.000Z'
  },
  {
    id: 'beat-demo-02',
    name: 'Koramangala South Route',
    dayOfWeek: 'TUE',
    retailerIds: ['ret-demo-03', 'ret-demo-04', 'ret-demo-12'],
    assignedFosUid: 'demo-sales_rep',
    assignedFosName: 'Karthik Sales Rep',
    active: true,
    createdAt: '2026-12-01T08:15:00.000Z'
  },
  {
    id: 'beat-demo-03',
    name: 'North & West Wholesale Loop',
    dayOfWeek: 'FRI',
    retailerIds: ['ret-demo-05', 'ret-demo-06', 'ret-demo-07', 'ret-demo-14'],
    assignedFosUid: 'demo-rec-distributor_owner',
    assignedFosName: 'Rajesh Sharma (Demo)',
    active: true,
    createdAt: '2026-12-02T09:00:00.000Z'
  }
];

export const DEMO_ATTENDANCE: FosAttendanceRecord[] = [
  {
    id: 'att_demo-sales_rep_2026-12-15',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    date: '2026-12-15',
    status: 'PRESENT',
    dayStartTime: '09:10',
    gpsSkipped: false,
    startLat: 12.9716,
    startLng: 77.5946,
    updatedAt: '2026-12-15T09:10:00.000Z'
  },
  {
    id: 'att_demo-sales_rep_2026-12-14',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    date: '2026-12-14',
    status: 'PRESENT',
    dayStartTime: '09:05',
    dayEndTime: '18:20',
    gpsSkipped: false,
    updatedAt: '2026-12-14T18:20:00.000Z'
  },
  {
    id: 'att_demo-fos-02_2026-12-15',
    salespersonUid: 'demo-fos-02',
    salespersonName: 'Deepak Field Officer',
    date: '2026-12-15',
    status: 'LEAVE',
    leaveReason: 'Personal / Family',
    updatedAt: '2026-12-15T08:00:00.000Z'
  }
];

export const DEMO_FIELD_VISITS_P33: FieldVisit[] = [
  {
    id: 'vis-demo-01',
    retailerId: 'ret-demo-02',
    retailerName: 'Annapurna Kirana Stores',
    territory: 'BLR-East',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    beatId: 'beat-demo-01',
    beatName: 'Indiranagar East Route',
    date: '2026-12-15',
    status: 'ORDER_BOOKED',
    gpsConsent: true,
    gpsSkipped: false,
    lat: 12.9784,
    lng: 77.6408,
    checkInTime: '09:42',
    outcome: 'ORDER_TAKEN',
    orderAmount: 5790,
    linesCount: 4,
    notes: 'Ordered soap & Assam tea cases'
  },
  {
    id: 'vis-demo-02',
    retailerId: 'ret-demo-01',
    retailerName: 'Sri Lakshmi Super Mart',
    territory: 'BLR-East',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    beatId: 'beat-demo-01',
    beatName: 'Indiranagar East Route',
    date: '2026-12-15',
    status: 'CHECKED_IN',
    gpsConsent: false,
    gpsSkipped: true,
    checkInTime: '10:25',
    outcome: 'NO_ORDER',
    noOrderReason: 'OWES_PAYMENT',
    notes: 'Promised PDC clearance before next order'
  },
  {
    id: 'vis-demo-03',
    retailerId: 'ret-demo-06',
    retailerName: 'Shanti Departmental Store',
    territory: 'BLR-North',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    beatId: 'beat-demo-03',
    beatName: 'North & West Wholesale Loop',
    date: '2026-12-15',
    status: 'CHECKED_IN',
    gpsConsent: true,
    gpsSkipped: false,
    checkInTime: '11:15',
    outcome: 'PAYMENT_COLLECTED',
    collectionAmount: 6400,
    notes: 'Collected cash receipt RCPT/DEMO/004'
  }
];

export const DEMO_MULTI_KPI_TARGETS: SalesTarget[] = [
  {
    id: 'tgt-demo-01',
    salespersonUid: 'demo-sales_rep',
    salespersonName: 'Karthik Sales Rep',
    month: '2026-12',
    targetAmount: 350000,
    achievedAmount: 294000,
    baseIncentivePercent: 2,
    collectionTargetAmount: 300000,
    collectionAchievedAmount: 245000,
    newRetailersTarget: 8,
    newRetailersAchieved: 6,
    linesPerCallTarget: 4.5,
    linesPerCallAchieved: 4.2,
    updatedAt: '2026-12-15T09:00:00.000Z'
  },
  {
    id: 'tgt-demo-02',
    salespersonUid: 'demo-fos-02',
    salespersonName: 'Deepak Field Officer',
    month: '2026-12',
    targetAmount: 250000,
    achievedAmount: 262000,
    baseIncentivePercent: 2,
    collectionTargetAmount: 220000,
    collectionAchievedAmount: 210000,
    newRetailersTarget: 6,
    newRetailersAchieved: 7,
    linesPerCallTarget: 4.0,
    linesPerCallAchieved: 4.6,
    updatedAt: '2026-12-15T09:00:00.000Z'
  }
];

export const DEMO_EXTENDED_CLAIMS: PrincipalClaim[] = [
  {
    id: 'clm-demo-01',
    claimNumber: 'CLM/DEMO/26-27/001',
    principalId: 'pr-demo-01',
    tenantId: 'practice_demo_showcase',
    distributorName: 'Apex FMCG Distributors (Demo)',
    type: 'SCHEME_REIMBURSEMENT',
    amount: 18500,
    date: '2026-11-10',
    submittedDate: '2026-11-10',
    expectedDate: '2026-12-05',
    period: '2026-11',
    schemeReference: 'SCH/HCH/NOV-12+1',
    supportingDocNote: 'Monthly scheme sheet + 14 retailer bills emailed',
    status: 'VERIFIED',
    submittedBy: 'Rajesh Sharma (Demo)',
    reviewedBy: 'Vikram Mehta (ASM)'
  },
  {
    id: 'clm-demo-02',
    claimNumber: 'CLM/DEMO/26-27/002',
    principalId: 'pr-demo-02',
    tenantId: 'practice_demo_showcase',
    distributorName: 'Apex FMCG Distributors (Demo)',
    type: 'DAMAGE_CLAIM',
    amount: 6400,
    date: '2026-12-02',
    submittedDate: '2026-12-02',
    expectedDate: '2026-12-22',
    period: '2026-12',
    schemeReference: 'DMG/KAV/DEC-02',
    supportingDocNote: 'Damaged tea carton photos + transporter LR remark',
    status: 'SUBMITTED',
    submittedBy: 'Rajesh Sharma (Demo)'
  },
  {
    id: 'clm-demo-03',
    claimNumber: 'CLM/DEMO/26-27/003',
    principalId: 'pr-demo-03',
    tenantId: 'practice_demo_showcase',
    distributorName: 'Apex FMCG Distributors (Demo)',
    type: 'FREIGHT_CLAIM',
    amount: 9200,
    date: '2026-10-08',
    submittedDate: '2026-10-08',
    expectedDate: '2026-11-08',
    period: '2026-10',
    schemeReference: 'FRT/DEC/OCT-MYS',
    supportingDocNote: 'Mysuru depot secondary freight bills #110–118',
    status: 'APPROVED',
    submittedBy: 'Rajesh Sharma (Demo)',
    approvedBy: 'Suresh Kulkarni'
  },
  {
    id: 'clm-demo-04',
    claimNumber: 'CLM/DEMO/26-27/004',
    principalId: 'pr-demo-01',
    tenantId: 'practice_demo_showcase',
    distributorName: 'Apex FMCG Distributors (Demo)',
    type: 'DISPLAY_CLAIM',
    amount: 12000,
    settledAmount: 11200,
    date: '2026-11-01',
    submittedDate: '2026-11-01',
    expectedDate: '2026-11-25',
    period: '2026-10',
    schemeReference: 'DISP/HCH/DIWALI-26',
    supportingDocNote: 'Diwali end-cap display photos (20 Class A outlets)',
    status: 'SETTLED',
    submittedBy: 'Rajesh Sharma (Demo)',
    approvedBy: 'Vikram Mehta (ASM)'
  },
  {
    id: 'clm-demo-05',
    claimNumber: 'CLM/DEMO/26-27/005',
    principalId: 'pr-demo-04',
    tenantId: 'practice_demo_showcase',
    distributorName: 'Apex FMCG Distributors (Demo)',
    type: 'EXPIRY_RETURN',
    amount: 4300,
    date: '2026-11-20',
    submittedDate: '2026-11-20',
    expectedDate: '2026-12-10',
    period: '2026-11',
    schemeReference: 'EXP/SAH/NOV-26',
    supportingDocNote: 'Expired ghee jars return challan #EXP-19',
    status: 'REJECTED',
    rejectionReason: 'Submitted after 30-day return policy window',
    submittedBy: 'Rajesh Sharma (Demo)'
  }
];

// ===== PHASE 38: STRICT SALES REP CUSTOMER / BEAT SCOPING =====

export function getAssignedRetailerIdSetForFos(
  fosUser: UserProfile,
  retailers: Retailer[],
  beats: BeatPlan[]
): Set<string> {
  const ids = new Set<string>(fosUser.assignedRetailerIds ?? []);
  for (const b of beats) {
    if (b.active && b.assignedFosUid === fosUser.uid) {
      b.retailerIds.forEach((rid) => ids.add(rid));
    }
  }
  const terSet = new Set(fosUser.territoryIds ?? []);
  for (const r of retailers) {
    if (r.assignedFosUid === fosUser.uid || (r.territory && terSet.has(r.territory))) {
      ids.add(r.id);
    }
  }
  return ids;
}

export function filterRecordsForSalesRep(input: {
  user: UserProfile;
  companySettings?: CompanySettings | null;
  beats: BeatPlan[];
  retailers: Retailer[];
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  visits: FieldVisit[];
}): {
  retailers: Retailer[];
  invoices: GSTInvoice[];
  payments: PaymentReceipt[];
  visits: FieldVisit[];
} {
  if (input.user.role !== 'sales_rep' || input.companySettings?.fosCanSeeAllCustomers === true) {
    return {
      retailers: input.retailers,
      invoices: input.invoices,
      payments: input.payments,
      visits: input.visits
    };
  }
  const assignedIds = getAssignedRetailerIdSetForFos(input.user, input.retailers, input.beats);
  return {
    retailers: input.retailers.filter((r) => assignedIds.has(r.id)),
    invoices: input.invoices.filter(
      (inv) => inv.salespersonUid === input.user.uid || assignedIds.has(inv.retailerId)
    ),
    payments: input.payments.filter(
      (p) => p.collectedByUid === input.user.uid || assignedIds.has(p.retailerId)
    ),
    visits: input.visits.filter(
      (v) => v.salespersonUid === input.user.uid || assignedIds.has(v.retailerId)
    )
  };
}
