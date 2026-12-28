import { BeatDayOfWeek } from '../../types/domain';
import {
  ComputedReport,
  ReportChartSpec,
  ReportChartType,
  ReportId,
  ReportSortOrder,
  ReportTableColumn,
  ReportTableRow
} from './reportTypes';

export type CustomReportDataSource =
  | 'SALES'
  | 'COLLECTIONS'
  | 'VISITS'
  | 'CLAIMS'
  | 'STOCK'
  | 'PURCHASES'
  | 'RETAILERS'
  | 'EXCEPTIONS'
  | 'POS_SALES'
  | 'POS_PAYMENTS'
  | 'POS_STOCK'
  | 'POS_DELIVERIES'
  | 'POS_CUSTOMER_CREDIT';

export type CustomReportAggregate = 'SUM' | 'COUNT' | 'AVG' | 'PCT_OF_TOTAL';

export type CustomFormulaPreset =
  | 'RATIO_PCT'     // A ÷ B × 100 (e.g. Sales ÷ Target × 100 = Achievement %)
  | 'PER_UNIT'      // A ÷ B (e.g. Sales ÷ Count = Avg Ticket)
  | 'DIFFERENCE'    // A − B (e.g. Sales − Cost = Gross Profit)
  | 'SUM_AB'        // A + B
  | 'MARGIN_PCT';   // (A − B) ÷ A × 100 (requires cost permission!)

export type CustomChartViewType = ReportChartType | 'table';

export type CustomChartColorTheme =
  | 'INDIGO'
  | 'EMERALD'
  | 'AMBER'
  | 'SLATE'
  | 'HIGH_CONTRAST';

export type CustomReportAudienceRole = 'OWNER' | 'MANAGER' | 'ACCOUNTANT' | 'FOS';

export interface CustomCalculatedColumn {
  id: string;
  label: string;
  preset: CustomFormulaPreset;
  fieldA: string;
  fieldB: string;
  format: 'INR' | 'PCT' | 'NUMBER';
  requiresCostPermission?: boolean;
}

export interface ConditionalColorRule {
  enabled: boolean;
  targetValue: number;      // e.g. 100 (for % target) or ₹50,000
  redBelowPct: number;      // default 80 -> red below 80% of target
  greenAbovePct: number;    // default 100 -> amber 80-100%, green above 100%
}

export interface CustomChartConfig {
  id: string;
  title: string;
  type: CustomChartViewType;
  metricField: string;
  showValues: boolean;
  topN: number; // e.g. 5, 10, 15 (+ Others)
  comparePreviousPeriod: boolean;
  targetLineValue?: number;
  colorTheme: CustomChartColorTheme;
}

export interface CustomReportFilterConfig {
  fromDate: string;
  toDate: string;
  fosUid: string;      // 'ALL' or salespersonUid
  beatId: string;      // 'ALL' or beatId
  retailerId: string;  // 'ALL' or retailerId
  productId: string;   // 'ALL' or skuId
  status: string;      // 'ALL' or status value
  minAmount?: number;
  maxAmount?: number;
}

export interface CustomReportReminder {
  enabled: boolean;
  frequency: 'DAILY' | 'WEEKLY';
  weekday?: BeatDayOfWeek;
  timeHHMM: string;
}

export interface CustomReportDefinition {
  id: string;
  name: string;
  description?: string;
  source: CustomReportDataSource;
  selectedColumns: string[];
  filters: CustomReportFilterConfig;
  groupBy1: string;         // '' for ungrouped detail, or column key
  groupBy2: string;         // optional 2nd level grouping (e.g. FOS then Month)
  aggregate: CustomReportAggregate;
  metricField: string;
  sortBy: ReportSortOrder;
  calculatedColumns: CustomCalculatedColumn[];
  conditionalColors: ConditionalColorRule;
  charts: CustomChartConfig[]; // 1 to 3 charts as a mini-dashboard
  allowedRoles: CustomReportAudienceRole[];
  containsCostOrMargin?: boolean;
  pinnedToHome?: boolean;
  addedToMorningBrief?: boolean;
  reminder?: CustomReportReminder;
  baseTemplateId?: ReportId;
  createdBy: string;
  createdByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DataSourceColumnDef {
  key: string;
  labelEn: string;
  labelHinglish: string;
  kind: 'text' | 'number' | 'currency' | 'date' | 'status';
  groupable?: boolean;
  aggregatable?: boolean;
  isCostOrMargin?: boolean;
  defaultSelected?: boolean;
}

export interface DataSourceSchema {
  id: CustomReportDataSource;
  labelEn: string;
  labelHinglish: string;
  requiresCostPermission?: boolean;
  dateField: string;
  defaultMetricField: string;
  defaultGroupBy: string;
  columns: DataSourceColumnDef[];
}

export interface SuggestedChartOption {
  type: ReportChartType;
  reasonEn: string;
  reasonHinglish: string;
  previewSpec: ReportChartSpec;
}

export interface CustomReportExecutionResult {
  definition: CustomReportDefinition;
  columns: ReportTableColumn[];
  rows: ReportTableRow[];
  charts: Array<{ config: CustomChartConfig; spec: ReportChartSpec }>;
  suggestions: SuggestedChartOption[];
  summaryCards: ComputedReport['summaryCards'];
  rowsScanned: number;
  totalSourceRows: number;
  previousPeriodLabel?: string;
  friendlyWarnings: string[];
  costColumnsStrippedCount: number;
  fosScopedOnly: boolean;
  asComputedReport: ComputedReport;
}

export interface PortableCustomReportFile {
  schemaVersion: 'distributionflow_custom_report_v1';
  exportedAt: string;
  sourceApp: 'DistributionFlow-ERP';
  definition: Omit<CustomReportDefinition, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'>;
}
