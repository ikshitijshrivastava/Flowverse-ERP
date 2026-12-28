import {
  AppLanguage,
  BeatPlan,
  CompanySettings,
  CreditNote,
  DayCloseRecord,
  DeliveryAssignment,
  ExceptionRecord,
  FieldVisit,
  FosAttendanceRecord,
  GSTInvoice,
  InventoryBatch,
  PaymentReceipt,
  PrincipalClaim,
  PrincipalCompany,
  BranchWarehouse,
  ProductSKU,
  PurchaseInvoice,
  RetailBill,
  RetailDayCloseRecord,
  RetailDelivery,
  RetailKhataCustomer,
  RetailMissedSale,
  RetailOffer,
  RetailPaymentRecord,
  RetailPurchaseBill,
  PurchaseOrder,
  Retailer,
  RetailerOutletClass,
  SalesOrder,
  SalesTarget,
  StockAdjustmentRequest,
  StockMovement,
  TradeScheme,
  UserProfile
} from '../../types/domain';
import { AppTabId } from '../helpIndex';
import { round2 } from '../gstEngine';
import { diffDaysIst, getIstDateIso } from '../istDate';

export type ReportCategoryId =
  | 'FOS_PRODUCTIVITY'
  | 'SALES_RETAILER'
  | 'CLAIMS_PRINCIPAL'
  | 'COLLECTIONS_CREDIT'
  | 'STOCK_SUPPLY'
  | 'OWNER_CONTROL';

export type ReportId =
  // A. FOS productivity (1-8)
  | 'fos_daily_scorecard'
  | 'beat_adherence'
  | 'target_vs_achievement'
  | 'strike_rate_no_order'
  | 'call_productivity_trend'
  | 'new_retailer_adds'
  | 'fos_incentive_statement'
  | 'attendance_market_time'
  // B. Sales and retailer (9-13)
  | 'outlet_sales_drop'
  | 'lapsed_retailers'
  | 'product_brand_movers'
  | 'scheme_sales_benefit'
  | 'discount_below_cost'
  // C. Claims and principal management (14-17)
  | 'pending_claim_settlement'
  | 'claim_cycle_rejections'
  | 'scheme_accrual_vs_settled'
  | 'principal_net_position'
  // D. Collections and credit (18-22)
  | 'outstanding_ageing'
  | 'overdue_followup'
  | 'cheque_register_report'
  | 'credit_limit_utilisation'
  | 'collection_efficiency_fos'
  // E. Stock and supply (23-27)
  | 'stock_days_of_cover'
  | 'expiry_near_expiry'
  | 'fill_rate_delivery'
  | 'purchase_vs_sales'
  | 'stock_count_variance'
  // F. Owner and control (28-31)
  | 'owner_morning_brief'
  | 'exceptions_summary'
  | 'day_close_cash_variance'
  | 'gst_monthly_summary';

/**
 * Strictly ONLY 5 allowed chart types across the entire Reports Hub:
 * bar, horizontal_bar, line, donut, progress_gauge.
 */
export type ReportChartType = 'bar' | 'horizontal_bar' | 'line' | 'donut' | 'progress_gauge';

export type SemanticTone = 'neutral' | 'good' | 'watch' | 'bad' | 'info';

export type ReportSortOrder = 'VALUE_DESC' | 'VALUE_ASC' | 'LABEL_ASC';

export interface ReportFilters {
  fromDate: string; // YYYY-MM-DD or ''
  toDate: string;   // YYYY-MM-DD or ''
  fosUid: string;   // 'ALL' or salespersonUid
  beatId: string;   // 'ALL' or beatId
  retailerClass: 'ALL' | RetailerOutletClass;
  category: string; // 'ALL' or ProductSKU.category
  sortBy: ReportSortOrder;
  referenceDate?: string; // Optional deterministic anchor date (defaults to max data date or today)
}

export interface ReportDataset {
  companySettings: CompanySettings;
  user: UserProfile;
  teamMembers: UserProfile[];
  principals: PrincipalCompany[];
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  purchaseOrders: PurchaseOrder[];
  purchaseInvoices: PurchaseInvoice[];
  salesOrders: SalesOrder[];
  invoices: GSTInvoice[];
  creditNotes: CreditNote[];
  payments: PaymentReceipt[];
  beats: BeatPlan[];
  attendance: FosAttendanceRecord[];
  visits: FieldVisit[];
  targets: SalesTarget[];
  deliveries: DeliveryAssignment[];
  claims: PrincipalClaim[];
  exceptions: ExceptionRecord[];
  dayCloses: DayCloseRecord[];
  stockMovements: StockMovement[];
  stockAdjustments: StockAdjustmentRequest[];
  branches?: BranchWarehouse[];
  retailBills?: RetailBill[];
  retailPayments?: RetailPaymentRecord[];
  retailDeliveries?: RetailDelivery[];
  retailKhataCustomers?: RetailKhataCustomer[];
  retailOffers?: RetailOffer[];
  retailMissedSales?: RetailMissedSale[];
  retailPurchaseBills?: RetailPurchaseBill[];
  retailDayCloses?: RetailDayCloseRecord[];
}

export interface ReportSummaryCard {
  label: string;
  value: string;
  sublabel?: string;
  tone?: SemanticTone;
  sparkline?: number[]; // Optional tiny trend sparkline (used in Owner Morning Brief)
}

export interface ChartSeriesSegment {
  key: string;
  label: string;
  value: number;
  tone?: SemanticTone;
  patternIndex?: number; // Non-color visual distinction pattern (0..4)
}

export interface ChartDatum {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  maxValue?: number;        // Used for progress_gauge (e.g. target or credit limit)
  valueLabel?: string;      // Formatted value printed directly on bar/point
  statusTag?: string;       // Non-color text label (Good / Watch / Bad)
  tone?: SemanticTone;
  drillKey?: string;        // Matches ReportTableRow.drillKey when user taps bar/slice/point
  segments?: ChartSeriesSegment[]; // For stacked / grouped bars
  detailText?: string;      // Shown on tap tooltip
}

export interface ReportChartSpec {
  id: string;
  type: ReportChartType;
  title: string;
  subtitle?: string;
  unit?: 'INR' | 'PCT' | 'COUNT' | 'DAYS' | 'HOURS';
  stacked?: boolean;
  grouped?: boolean;
  gaugeMode?: boolean;      // For progress_gauge: true = semicircular gauge, false = horizontal progress bars
  referenceLineValue?: number;
  referenceLineLabel?: string;
  seriesLabels?: [string, string]; // For 2-line or grouped bar legends
  showValues?: boolean;            // Default true; user can toggle in Custom Report Builder
  colorTheme?: 'INDIGO' | 'EMERALD' | 'AMBER' | 'SLATE' | 'HIGH_CONTRAST';
  data: ChartDatum[];
}

export interface ReportTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export interface ReportTableRow {
  id: string;
  drillKey: string;
  cells: Record<string, string | number>;
  sortValue: number;
  sortLabel: string;
  tone?: SemanticTone;
  phoneForCall?: string;
  whatsappText?: string;
}

export interface ReportDataCoverage {
  fromDate: string;
  toDate: string;
  dateRangeLabel: string;
  recordsUsed: number;
  recordUnitEn: string;
  recordUnitHinglish: string;
  isPartialRange: boolean;
  historyWindowDays?: number | null;
  summaryLine: string;
}

export interface ComputedReport {
  id: ReportId;
  number: number;
  categoryId: ReportCategoryId;
  title: string;
  subtitle: string;
  summaryCards: ReportSummaryCard[];
  mainChart: ReportChartSpec;
  secondaryChart?: ReportChartSpec;
  columns: ReportTableColumn[];
  rows: ReportTableRow[];
  whatToDo: string;
  howCalculated: string;
  emptyStateMessage: string;
  emptyStateActionLabel: string;
  emptyStateTargetTab: AppTabId;
  hasData: boolean;
  dataCovered?: ReportDataCoverage;
}

export interface ReportCatalogItem {
  id: ReportId;
  number: number;
  categoryId: ReportCategoryId;
  titleEn: string;
  titleHinglish: string;
  keywords: string[];
  emptyTargetTab: AppTabId;
}

export interface ReportCategoryMeta {
  id: ReportCategoryId;
  letter: string;
  titleEn: string;
  titleHinglish: string;
}

export const REPORT_CATEGORIES: readonly ReportCategoryMeta[] = [
  { id: 'FOS_PRODUCTIVITY', letter: 'A', titleEn: 'FOS Productivity', titleHinglish: 'FOS प्रोडक्टिविटी' },
  { id: 'SALES_RETAILER', letter: 'B', titleEn: 'Sales & Retailer', titleHinglish: 'Sales और Retailer' },
  { id: 'CLAIMS_PRINCIPAL', letter: 'C', titleEn: 'Claims & Principal Management', titleHinglish: 'Claims और Principal मैनेजमेंट' },
  { id: 'COLLECTIONS_CREDIT', letter: 'D', titleEn: 'Collections & Credit', titleHinglish: 'Payment वसूली और Credit' },
  { id: 'STOCK_SUPPLY', letter: 'E', titleEn: 'Stock & Supply', titleHinglish: 'Stock और सप्लाई' },
  { id: 'OWNER_CONTROL', letter: 'F', titleEn: 'Owner & Control', titleHinglish: 'Owner और कंट्रोल' }
] as const;

export function biText(lang: AppLanguage, en: string, hinglish: string): string {
  return lang === 'hinglish' || lang === 'hi' ? hinglish : en;
}

export function isDateInRange(dateStr: string | undefined, fromDate: string, toDate: string): boolean {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  return diffDaysIst(fromIso, toIso);
}

export function resolveReferenceDate(dataset: ReportDataset, filters: ReportFilters): string {
  if (filters.referenceDate) return filters.referenceDate.slice(0, 10);
  if (filters.toDate) return filters.toDate.slice(0, 10);
  // If demo dataset dates are present, anchor to max date across invoices/visits/payments so reports never look empty on any future date
  const allDates: string[] = [];
  dataset.invoices.forEach((i) => i.invoiceDate && allDates.push(i.invoiceDate.slice(0, 10)));
  dataset.visits.forEach((v) => v.date && allDates.push(v.date.slice(0, 10)));
  dataset.payments.forEach((p) => p.date && allDates.push(p.date.slice(0, 10)));
  dataset.attendance.forEach((a) => a.date && allDates.push(a.date.slice(0, 10)));
  if (allDates.length > 0) {
    allDates.sort();
    return allDates[allDates.length - 1];
  }
  return getIstDateIso();
}

export function collapseTop10WithOthers(items: ChartDatum[], lang: AppLanguage, maxVisible = 10): ChartDatum[] {
  if (items.length <= maxVisible) return items;
  const top = items.slice(0, maxVisible);
  const rest = items.slice(maxVisible);
  const othersVal = round2(rest.reduce((sum, item) => sum + item.value, 0));
  return [
    ...top,
    {
      id: '__others__',
      label: biText(lang, `Others (${rest.length})`, `अन्य (${rest.length})`),
      value: othersVal,
      tone: 'neutral',
      drillKey: '__others__',
      detailText: biText(lang, `${rest.length} additional rows combined`, `${rest.length} अन्य आइटम जुड़े हुए`)
    }
  ];
}

export function applyRowSort(rows: ReportTableRow[], sortBy: ReportSortOrder): ReportTableRow[] {
  const copy = [...rows];
  if (sortBy === 'VALUE_ASC') {
    copy.sort((a, b) => a.sortValue - b.sortValue);
  } else if (sortBy === 'LABEL_ASC') {
    copy.sort((a, b) => a.sortLabel.localeCompare(b.sortLabel));
  } else {
    copy.sort((a, b) => b.sortValue - a.sortValue);
  }
  return copy;
}

export function filterRetailerByMeta(
  retailer: Retailer | undefined,
  filters: ReportFilters,
  beatRetailerSet: Set<string> | null
): boolean {
  if (!retailer) return true;
  if (filters.retailerClass !== 'ALL' && (retailer.outletClass ?? 'B') !== filters.retailerClass) {
    return false;
  }
  if (beatRetailerSet && !beatRetailerSet.has(retailer.id)) {
    return false;
  }
  return true;
}

export function buildBeatRetailerSet(beats: BeatPlan[], filters: ReportFilters): Set<string> | null {
  if (filters.beatId !== 'ALL') {
    const beat = beats.find((b) => b.id === filters.beatId);
    return new Set(beat ? beat.retailerIds : []);
  }
  if (filters.fosUid !== 'ALL') {
    const fosBeats = beats.filter((b) => b.assignedFosUid === filters.fosUid);
    if (fosBeats.length > 0) {
      return new Set(fosBeats.flatMap((b) => b.retailerIds));
    }
  }
  return null;
}

// ===== PINNED FAVOURITE REPORTS (LOCALSTORAGE PERSISTED) =====

const FAV_STORAGE_PREFIX = 'distflow_report_favs_v34_';

export function loadFavoriteReports(tenantId: string): ReportId[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return ['owner_morning_brief', 'fos_daily_scorecard'];
    const raw = window.localStorage.getItem(`${FAV_STORAGE_PREFIX}${tenantId}`);
    if (!raw) return ['owner_morning_brief', 'fos_daily_scorecard'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReportId[]) : [];
  } catch {
    return ['owner_morning_brief', 'fos_daily_scorecard'];
  }
}

export function saveFavoriteReports(tenantId: string, favs: ReportId[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${FAV_STORAGE_PREFIX}${tenantId}`, JSON.stringify(Array.from(new Set(favs))));
  } catch {
    // ignore storage errors
  }
}

export function toggleFavoriteReport(current: ReportId[], reportId: ReportId): ReportId[] {
  return current.includes(reportId)
    ? current.filter((id) => id !== reportId)
    : [reportId, ...current];
}
