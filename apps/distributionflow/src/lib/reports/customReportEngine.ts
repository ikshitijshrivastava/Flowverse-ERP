import { AppLanguage, UserProfile, UserRole } from '../../types/domain';
import { formatINR } from '../indianFormat';
import { round2 } from '../gstEngine';
import { generateDocumentId } from '../idGenerator';
import {
  applyRowSort,
  biText,
  ChartDatum,
  collapseTop10WithOthers,
  ComputedReport,
  ReportChartSpec,
  ReportChartType,
  ReportDataset,
  ReportId,
  ReportTableColumn,
  ReportTableRow,
  SemanticTone
} from './reportTypes';
import {
  ConditionalColorRule,
  CustomCalculatedColumn,
  CustomChartConfig,
  CustomReportAudienceRole,
  CustomReportDataSource,
  CustomReportDefinition,
  CustomReportExecutionResult,
  DataSourceColumnDef,
  PortableCustomReportFile,
  SuggestedChartOption
} from './customReportTypes';
import { getIstDateIso, getIstWeekdayCode } from '../istDate';

// ===== 1. ROLE & COST/MARGIN PERMISSION GUARDS =====

const COST_PERMITTED_ROLES = new Set<UserRole>([
  'distributor_owner',
  'owner_accountant',
  'accountant',
  'sales_manager',
  'warehouse_manager',
  'principal_admin',
  'retail_owner',
  'retail_manager'
]);

const BUILDER_EDITOR_ROLES = new Set<UserRole>([
  'distributor_owner',
  'owner_accountant',
  'sales_manager',
  'accountant',
  'retail_owner',
  'retail_manager'
]);

export function canUserDesignCustomReports(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.active && BUILDER_EDITOR_ROLES.has(user.role));
}

export function canUserViewCostAndMargin(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.active && COST_PERMITTED_ROLES.has(user.role));
}

export function mapUserRoleToAudience(role: UserRole): CustomReportAudienceRole | null {
  if (role === 'distributor_owner' || role === 'owner_accountant' || role === 'retail_owner') return 'OWNER';
  if (role === 'sales_manager' || role === 'retail_manager') return 'MANAGER';
  if (role === 'accountant') return 'ACCOUNTANT';
  if (role === 'sales_rep') return 'FOS';
  return null;
}

export const COST_OR_MARGIN_FIELD_KEYS = new Set<string>([
  'costOfGoods',
  'grossMargin',
  'costValue',
  'itcTax',
  'balanceDue',
  'purchasePrice'
]);

export function doesCustomReportUseCostOrMargin(report: CustomReportDefinition): boolean {
  if (report.source === 'PURCHASES') return true;
  const schema = DATA_SOURCE_SCHEMAS[report.source];
  const isCostField = (fieldKey: string | undefined): boolean => {
    if (!fieldKey) return false;
    if (COST_OR_MARGIN_FIELD_KEYS.has(fieldKey)) return true;
    return Boolean(schema?.columns.find((c) => c.key === fieldKey)?.isCostOrMargin);
  };
  if (isCostField(report.metricField)) return true;
  if (isCostField(report.groupBy1) || isCostField(report.groupBy2)) return true;
  if ((report.selectedColumns ?? []).some((k) => isCostField(k))) return true;
  if (
    (report.calculatedColumns ?? []).some(
      (cc) => cc.preset === 'MARGIN_PCT' || cc.requiresCostPermission || isCostField(cc.fieldA) || isCostField(cc.fieldB)
    )
  ) {
    return true;
  }
  if ((report.charts ?? []).some((ch) => isCostField(ch.metricField))) return true;
  return false;
}

export function canUserViewCustomReport(
  user: UserProfile | null | undefined,
  report: CustomReportDefinition
): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'distributor_owner' || user.role === 'owner_accountant') return true;
  const aud = mapUserRoleToAudience(user.role);
  if (!aud) return false;
  if (!report.allowedRoles.includes(aud)) return false;
  // Decide by ACTUAL columns & source used — NEVER trust an author-supplied flag!
  if (doesCustomReportUseCostOrMargin(report) && !canUserViewCostAndMargin(user)) return false;
  return true;
}

import {
  COLOR_THEMES,
  DATA_SOURCE_SCHEMAS,
  FORMULA_PRESETS,
  getPermittedColumnsForSource,
  getPermittedSourcesForUser
} from './customReportSchemas';
import { applyCustomFilters, buildRawRowsForSource, computePreviousDateRange, type FlatRow } from './customReportRowBuilder';
export { COLOR_THEMES, DATA_SOURCE_SCHEMAS, FORMULA_PRESETS, getPermittedColumnsForSource, getPermittedSourcesForUser };

// ===== 4. SAFE NO-CODE CALCULATED COLUMN EVALUATOR =====

export function evaluateCalculatedFormula(
  col: CustomCalculatedColumn,
  valA: number,
  valB: number,
  lang: AppLanguage
): { value: number; warning?: string } {
  const a = Number.isFinite(valA) ? valA : 0;
  const b = Number.isFinite(valB) ? valB : 0;

  if (col.preset === 'RATIO_PCT') {
    if (b === 0) {
      return {
        value: 0,
        warning: biText(lang, `"${col.label}": target/divisor is 0 on some rows (shown as 0%).`, `"${col.label}": कुछ लाइन्स में नीचे का मान 0 है (0% दिखाया गया)।`)
      };
    }
    return { value: round2((a / b) * 100) };
  }
  if (col.preset === 'PER_UNIT') {
    if (b === 0) {
      return {
        value: 0,
        warning: biText(lang, `"${col.label}": divisor is 0 on some rows (shown as 0).`, `"${col.label}": कुछ लाइन्स में भाग देने वाला मान 0 है (0 दिखाया गया)।`)
      };
    }
    return { value: round2(a / b) };
  }
  if (col.preset === 'MARGIN_PCT') {
    if (a === 0) {
      return {
        value: 0,
        warning: biText(lang, `"${col.label}": base amount is 0 on some rows (shown as 0%).`, `"${col.label}": कुछ लाइन्स में बेस रकम 0 है (0% दिखाया गया)।`)
      };
    }
    return { value: round2(((a - b) / a) * 100) };
  }
  if (col.preset === 'DIFFERENCE') {
    return { value: round2(a - b) };
  }
  return { value: round2(a + b) };
}

export function evaluateConditionalTone(
  value: number,
  rule: ConditionalColorRule
): { tone: SemanticTone; statusTag?: string } {
  if (!rule.enabled || rule.targetValue <= 0) {
    return { tone: 'info' };
  }
  const pct = (value / rule.targetValue) * 100;
  if (pct < rule.redBelowPct) return { tone: 'bad', statusTag: `<${rule.redBelowPct}%` };
  if (pct <= rule.greenAbovePct) return { tone: 'watch', statusTag: `${Math.round(pct)}%` };
  return { tone: 'good', statusTag: `>${rule.greenAbovePct}%` };
}

// ===== 5. SMART CHART SUGGESTION LOGIC (3 SMALL PREVIEWS) =====

export function suggestChartsForCustomData(input: {
  groupBy1: string;
  metricField: string;
  calculatedColumns: CustomCalculatedColumn[];
  conditionalColors: ConditionalColorRule;
  chartData: ChartDatum[];
  unit: ReportChartSpec['unit'];
  title: string;
  lang: AppLanguage;
}): SuggestedChartOption[] {
  const { groupBy1, metricField, calculatedColumns, conditionalColors, chartData, unit, title, lang } = input;
  const isTimeAxis = groupBy1 === 'date' || groupBy1 === 'month';
  const hasTargetComparison =
    conditionalColors.enabled ||
    metricField === 'targetAmount' ||
    calculatedColumns.some((c) => c.preset === 'RATIO_PCT');
  const hasLongLabels = chartData.some((d) => d.label.length > 14) || chartData.length > 6;
  const allNonNegative = chartData.every((d) => d.value >= 0);

  let orderedTypes: Array<{ type: ReportChartType; reasonEn: string; reasonHinglish: string }>;

  if (isTimeAxis) {
    orderedTypes = [
      { type: 'line', reasonEn: 'Time trend → Line chart', reasonHinglish: 'समय ट्रेंड → Line चार्ट' },
      { type: 'bar', reasonEn: 'Period comparison → Bar chart', reasonHinglish: 'अवधि तुलना → Bar चार्ट' },
      { type: 'donut', reasonEn: 'Period share → Donut chart', reasonHinglish: 'हिस्सा देखें → Donut चार्ट' }
    ];
  } else if (hasTargetComparison) {
    orderedTypes = [
      { type: 'progress_gauge', reasonEn: 'Target vs actual → Progress bars', reasonHinglish: 'Target बनाम असली → Progress बार' },
      { type: 'horizontal_bar', reasonEn: 'Clear ranking → Horizontal bar', reasonHinglish: 'साफ़ रैंकिंग → Horizontal बार' },
      { type: 'donut', reasonEn: 'Parts of whole → Donut chart', reasonHinglish: 'कुल हिस्सा → Donut चार्ट' }
    ];
  } else if (hasLongLabels) {
    orderedTypes = [
      { type: 'horizontal_bar', reasonEn: 'Long names → Horizontal bar', reasonHinglish: 'लंबे नाम → Horizontal बार' },
      { type: 'bar', reasonEn: 'Categories → Vertical bar', reasonHinglish: 'श्रेणी तुलना → Bar चार्ट' },
      { type: 'donut', reasonEn: 'Share of total → Donut chart', reasonHinglish: 'कुल का हिस्सा → Donut चार्ट' }
    ];
  } else if (allNonNegative && chartData.length >= 2 && chartData.length <= 6) {
    orderedTypes = [
      { type: 'bar', reasonEn: 'Categories → Bar chart', reasonHinglish: 'श्रेणियाँ → Bar चार्ट' },
      { type: 'donut', reasonEn: 'Parts of a whole → Donut chart', reasonHinglish: 'कुल का हिस्सा → Donut चार्ट' },
      { type: 'progress_gauge', reasonEn: 'Target tracking → Progress bars', reasonHinglish: 'लक्ष्य प्रोग्रेस → Progress बार' }
    ];
  } else {
    orderedTypes = [
      { type: 'bar', reasonEn: 'Categories → Bar chart', reasonHinglish: 'श्रेणियाँ → Bar चार्ट' },
      { type: 'horizontal_bar', reasonEn: 'Easy phone reading → Horizontal bar', reasonHinglish: 'फोन पर आसान → Horizontal बार' },
      { type: 'line', reasonEn: 'Sequence trend → Line chart', reasonHinglish: 'ट्रेंड देखें → Line चार्ट' }
    ];
  }

  return orderedTypes.slice(0, 3).map((opt, idx) => ({
    type: opt.type,
    reasonEn: opt.reasonEn,
    reasonHinglish: opt.reasonHinglish,
    previewSpec: {
      id: `preview-sugg-${idx}-${opt.type}`,
      type: opt.type,
      title,
      unit,
      gaugeMode: false,
      showValues: true,
      data: chartData.slice(0, 6)
    }
  }));
}

// ===== 6. MAIN CUSTOM REPORT EXECUTION ENGINE =====

export function executeCustomReport(
  rawDef: CustomReportDefinition,
  dataset: ReportDataset,
  lang: AppLanguage
): CustomReportExecutionResult {
  const allowCost = canUserViewCostAndMargin(dataset.user);
  const fosScopedOnly = dataset.user.role === 'sales_rep';
  const friendlyWarnings: string[] = [];

  // Enforce cost/margin stripping for unauthorized roles
  const schema = DATA_SOURCE_SCHEMAS[rawDef.source] ?? DATA_SOURCE_SCHEMAS.SALES;
  const permittedCols = getPermittedColumnsForSource(rawDef.source, dataset.user);
  const permittedColMap = new Map(permittedCols.map((c) => [c.key, c]));

  let costColumnsStrippedCount = 0;
  const safeSelectedColumns = rawDef.selectedColumns.filter((k) => {
    if (!permittedColMap.has(k)) {
      const orig = schema.columns.find((c) => c.key === k);
      if (orig?.isCostOrMargin) costColumnsStrippedCount += 1;
      return false;
    }
    return true;
  });
  if (safeSelectedColumns.length === 0) {
    permittedCols.filter((c) => c.defaultSelected).forEach((c) => safeSelectedColumns.push(c.key));
  }

  const safeCalcCols = rawDef.calculatedColumns.filter((cc) => {
    const usesCostField =
      cc.requiresCostPermission ||
      cc.preset === 'MARGIN_PCT' ||
      !permittedColMap.has(cc.fieldA) ||
      !permittedColMap.has(cc.fieldB);
    if (usesCostField && !allowCost) {
      costColumnsStrippedCount += 1;
      return false;
    }
    return true;
  });

  const safeMetricField: string = permittedColMap.has(rawDef.metricField)
    ? rawDef.metricField
    : (permittedCols.find((c) => c.aggregatable)?.key ?? schema.defaultMetricField);

  // Extract & filter rows (Spark-safe bounded scan)
  const allSourceRows =
    rawDef.source === 'PURCHASES' && !allowCost
      ? []
      : buildRawRowsForSource(rawDef.source, dataset);
  const filteredRows = applyCustomFilters(allSourceRows, rawDef.filters, dataset.user);
  const totalSourceRows = allSourceRows.length;
  const rowsScanned = filteredRows.length;

  if (rawDef.source === 'PURCHASES' && !allowCost) {
    friendlyWarnings.push(
      biText(
        lang,
        'Purchase cost data is hidden for your role.',
        'खरीद और लागत का डेटा आपके रोल के लिए सुरक्षित रूप से छुपाया गया है।'
      )
    );
  }
  if (costColumnsStrippedCount > 0) {
    friendlyWarnings.push(
      biText(
        lang,
        `${costColumnsStrippedCount} cost/margin column(s) were hidden based on your role permissions.`,
        `आपकी रोल अनुमति के अनुसार ${costColumnsStrippedCount} लागत/मार्जिन कॉलम छुपाए गए हैं।`
      )
    );
  }

  // Optional Previous Period Comparison
  const prevRange = computePreviousDateRange(rawDef.filters.fromDate, rawDef.filters.toDate);
  const prevFilteredRows = prevRange
    ? applyCustomFilters(allSourceRows, rawDef.filters, dataset.user, prevRange)
    : [];

  const metricColDef = permittedColMap.get(safeMetricField);
  const metricUnit: ReportChartSpec['unit'] =
    rawDef.aggregate === 'PCT_OF_TOTAL'
      ? 'PCT'
      : rawDef.aggregate === 'COUNT'
        ? 'COUNT'
        : metricColDef?.kind === 'currency'
          ? 'INR'
          : 'COUNT';

  const formatCellVal = (val: number, kind?: DataSourceColumnDef['kind'] | ReportChartSpec['unit'] | 'NUMBER'): string | number => {
    if (kind === 'currency' || kind === 'INR') return formatINR(val);
    if (kind === 'PCT') return `${round2(val)}%`;
    return round2(val);
  };

  let columns: ReportTableColumn[] = [];
  let rows: ReportTableRow[] = [];
  const prevValueByGroup = new Map<string, number>();

  const warningSet = new Set<string>();

  if (rawDef.groupBy1 && permittedColMap.has(rawDef.groupBy1)) {
    const g1Col = permittedColMap.get(rawDef.groupBy1)!;
    const g2Col = rawDef.groupBy2 && rawDef.groupBy2 !== rawDef.groupBy1 ? permittedColMap.get(rawDef.groupBy2) : undefined;

    const groupRows = (sourceRows: FlatRow[]) => {
      const map = new Map<string, { label: string; g1: string; g2?: string; items: FlatRow[] }>();
      for (const r of sourceRows) {
        const v1 = String(r[g1Col.key] ?? 'Other');
        const v2 = g2Col ? String(r[g2Col.key] ?? 'Other') : undefined;
        const key = g2Col ? `${v1} • ${v2}` : v1;
        const cur = map.get(key) ?? { label: key, g1: v1, g2: v2, items: [] };
        cur.items.push(r);
        map.set(key, cur);
      }
      return map;
    };

    const grouped = groupRows(filteredRows);
    const prevGrouped = groupRows(prevFilteredRows);

    const calcAgg = (items: FlatRow[], field: string, agg: CustomReportDefinition['aggregate'], grandTotal: number): number => {
      if (agg === 'COUNT') return items.length;
      const sum = round2(items.reduce((s, r) => s + Number(r[field] ?? 0), 0));
      if (agg === 'AVG') return items.length > 0 ? round2(sum / items.length) : 0;
      if (agg === 'PCT_OF_TOTAL') return grandTotal > 0 ? round2((sum / grandTotal) * 100) : 0;
      return sum;
    };

    const grandMetricSum = round2(filteredRows.reduce((s, r) => s + Number(r[safeMetricField] ?? 0), 0));
    const prevGrandSum = round2(prevFilteredRows.reduce((s, r) => s + Number(r[safeMetricField] ?? 0), 0));

    prevGrouped.forEach((grp, key) => {
      prevValueByGroup.set(key, calcAgg(grp.items, safeMetricField, rawDef.aggregate, prevGrandSum));
    });

    columns = [
      { key: 'group1', label: biText(lang, g1Col.labelEn, g1Col.labelHinglish) },
      ...(g2Col ? [{ key: 'group2', label: biText(lang, g2Col.labelEn, g2Col.labelHinglish) }] : []),
      { key: 'rowCount', label: biText(lang, 'Count', 'गिनती'), align: 'right' },
      {
        key: 'metric',
        label: `${biText(lang, metricColDef?.labelEn ?? safeMetricField, metricColDef?.labelHinglish ?? safeMetricField)} (${rawDef.aggregate})`,
        align: 'right'
      },
      ...safeCalcCols.map((cc) => ({ key: cc.id, label: cc.label, align: 'right' as const }))
    ];

    rows = Array.from(grouped.entries()).map(([key, grp]) => {
      const metricVal = calcAgg(grp.items, safeMetricField, rawDef.aggregate, grandMetricSum);
      const cond = evaluateConditionalTone(metricVal, rawDef.conditionalColors);

      const cells: Record<string, string | number> = {
        group1: grp.g1,
        ...(g2Col ? { group2: grp.g2 ?? '—' } : {}),
        rowCount: grp.items.length,
        metric: formatCellVal(metricVal, metricUnit)
      };

      for (const cc of safeCalcCols) {
        const sumA = round2(grp.items.reduce((s, r) => s + Number(r[cc.fieldA] ?? 0), 0));
        const sumB = cc.fieldB === '__COUNT__'
          ? grp.items.length
          : round2(grp.items.reduce((s, r) => s + Number(r[cc.fieldB] ?? 0), 0));
        const evalRes = evaluateCalculatedFormula(cc, sumA, sumB, lang);
        if (evalRes.warning) warningSet.add(evalRes.warning);
        cells[cc.id] = formatCellVal(evalRes.value, cc.format);
      }

      return {
        id: key,
        drillKey: key,
        sortValue: metricVal,
        sortLabel: key,
        tone: cond.tone,
        cells
      };
    });
  } else {
    // Detail ungrouped mode
    columns = [
      ...safeSelectedColumns.map((k) => {
        const def = permittedColMap.get(k)!;
        return {
          key: k,
          label: biText(lang, def.labelEn, def.labelHinglish),
          align: (def.kind === 'number' || def.kind === 'currency' ? 'right' : 'left') as 'left' | 'right'
        };
      }),
      ...safeCalcCols.map((cc) => ({ key: cc.id, label: cc.label, align: 'right' as const }))
    ];

    rows = filteredRows.map((r) => {
      const metricVal = Number(r[safeMetricField] ?? 0);
      const cond = evaluateConditionalTone(metricVal, rawDef.conditionalColors);
      const cells: Record<string, string | number> = {};
      for (const k of safeSelectedColumns) {
        const def = permittedColMap.get(k)!;
        const v = r[k];
        cells[k] = def.kind === 'currency' ? formatINR(Number(v ?? 0)) : (v ?? '—');
      }
      for (const cc of safeCalcCols) {
        const vA = Number(r[cc.fieldA] ?? 0);
        const vB = cc.fieldB === '__COUNT__' ? 1 : Number(r[cc.fieldB] ?? 0);
        const evalRes = evaluateCalculatedFormula(cc, vA, vB, lang);
        if (evalRes.warning) warningSet.add(evalRes.warning);
        cells[cc.id] = formatCellVal(evalRes.value, cc.format);
      }
      const lbl = String(r[safeSelectedColumns[0]] ?? r._id);
      return {
        id: String(r._id),
        drillKey: String(r._id),
        sortValue: metricVal,
        sortLabel: lbl,
        tone: cond.tone,
        cells
      };
    });
  }

  warningSet.forEach((w) => friendlyWarnings.push(w));
  const sortedRows = applyRowSort(rows, rawDef.sortBy);

  // Build up to 3 Charts (mini-dashboard!)
  const safeCharts: CustomChartConfig[] = (rawDef.charts.length > 0 ? rawDef.charts : [{
    id: 'chart-1',
    title: rawDef.name || biText(lang, 'Custom Chart', 'कस्टम चार्ट'),
    type: 'bar' as const,
    metricField: safeMetricField,
    showValues: true,
    topN: 10,
    comparePreviousPeriod: false,
    colorTheme: 'INDIGO' as const
  }]).slice(0, 3);

  const buildDatumList = (cfg: CustomChartConfig): ChartDatum[] => {
    const rawData: ChartDatum[] = sortedRows.map((r) => {
      const cond = evaluateConditionalTone(r.sortValue, rawDef.conditionalColors);
      const prevVal = cfg.comparePreviousPeriod ? prevValueByGroup.get(r.drillKey) : undefined;
      return {
        id: r.id,
        label: r.sortLabel,
        value: r.sortValue,
        ...(typeof prevVal === 'number' ? { secondaryValue: prevVal } : {}),
        ...(rawDef.conditionalColors.enabled && rawDef.conditionalColors.targetValue > 0
          ? { maxValue: rawDef.conditionalColors.targetValue }
          : {}),
        valueLabel: metricUnit === 'INR'
          ? formatINR(r.sortValue)
          : metricUnit === 'PCT'
            ? `${round2(r.sortValue)}%`
            : String(round2(r.sortValue)),
        statusTag: cond.statusTag,
        tone: rawDef.conditionalColors.enabled ? cond.tone : r.tone,
        drillKey: r.drillKey,
        detailText: `${r.sortLabel}: ${metricUnit === 'INR' ? formatINR(r.sortValue) : r.sortValue}${typeof prevVal === 'number' ? ` (Prev: ${metricUnit === 'INR' ? formatINR(prevVal) : prevVal})` : ''}`
      };
    });
    return collapseTop10WithOthers(rawData, lang, Math.max(3, Math.min(20, cfg.topN || 10)));
  };

  const chartOutputs = safeCharts.map((cfg) => {
    const resolvedType: ReportChartType = cfg.type === 'table' ? 'bar' : cfg.type;
    const data = buildDatumList(cfg);
    const spec: ReportChartSpec = {
      id: `${rawDef.id}-${cfg.id}`,
      type: resolvedType,
      title: cfg.title || rawDef.name || biText(lang, 'Custom Chart', 'कस्टम चार्ट'),
      unit: metricUnit,
      showValues: cfg.showValues,
      colorTheme: cfg.colorTheme,
      ...(typeof cfg.targetLineValue === 'number' && cfg.targetLineValue > 0
        ? {
            referenceLineValue: cfg.targetLineValue,
            referenceLineLabel: `${biText(lang, 'Target', 'लक्ष्य')}: ${metricUnit === 'INR' ? formatINR(cfg.targetLineValue) : cfg.targetLineValue}`
          }
        : {}),
      ...(cfg.comparePreviousPeriod && prevRange
        ? { seriesLabels: [biText(lang, 'Selected Period', 'चुनी अवधि'), biText(lang, `Prev (${prevRange.label})`, `पिछली अवधि`)] as [string, string] }
        : {}),
      data
    };
    return { config: cfg, spec };
  });

  // Always compute 3 smart chart suggestions
  const suggestions = suggestChartsForCustomData({
    groupBy1: rawDef.groupBy1,
    metricField: safeMetricField,
    calculatedColumns: safeCalcCols,
    conditionalColors: rawDef.conditionalColors,
    chartData: chartOutputs[0]?.spec.data ?? [],
    unit: metricUnit,
    title: rawDef.name || biText(lang, 'Preview', 'प्रीव्यू'),
    lang
  });

  // Summary cards
  const totalVal = round2(sortedRows.reduce((s, r) => s + r.sortValue, 0));
  const avgVal = sortedRows.length > 0 ? round2(totalVal / sortedRows.length) : 0;
  const topRow = sortedRows[0];

  const summaryCards: ComputedReport['summaryCards'] = [
    {
      label: biText(lang, `Total (${rawDef.aggregate})`, `कुल (${rawDef.aggregate})`),
      value: metricUnit === 'INR' ? formatINR(totalVal) : metricUnit === 'PCT' ? `${totalVal}%` : String(totalVal),
      tone: 'info'
    },
    {
      label: biText(lang, 'Rows / Groups', 'कुल पंक्तियाँ'),
      value: String(sortedRows.length),
      sublabel: biText(lang, `${rowsScanned} scanned`, `${rowsScanned} स्कैन`),
      tone: 'neutral'
    },
    {
      label: biText(lang, 'Average', 'औसत'),
      value: metricUnit === 'INR' ? formatINR(avgVal) : metricUnit === 'PCT' ? `${avgVal}%` : String(avgVal),
      tone: 'good'
    },
    {
      label: biText(lang, 'Top Entry', 'सबसे ऊपर'),
      value: topRow ? topRow.sortLabel.slice(0, 18) : '—',
      sublabel: topRow ? String(topRow.cells.metric ?? formatINR(topRow.sortValue)) : undefined,
      tone: topRow?.tone ?? 'good'
    }
  ];

  const asComputedReport: ComputedReport = {
    id: 'owner_morning_brief',
    number: 99,
    categoryId: 'OWNER_CONTROL',
    title: rawDef.name || biText(lang, 'Custom Report', 'कस्टम रिपोर्ट'),
    subtitle: rawDef.description || biText(lang, `Custom ${schema.labelEn} report`, `कस्टम ${schema.labelHinglish} रिपोर्ट`),
    summaryCards,
    mainChart: chartOutputs[0].spec,
    secondaryChart: chartOutputs[1]?.spec,
    columns,
    rows: sortedRows,
    whatToDo: biText(
      lang,
      `Focus on top & red-flagged rows in "${rawDef.name || schema.labelEn}" and share a quick WhatsApp snapshot with your team.`,
      `"${rawDef.name || schema.labelHinglish}" में सबसे ऊपर और लाल अलर्ट वाली पंक्तियों पर ध्यान दें और टीम को WhatsApp करें।`
    ),
    howCalculated: biText(
      lang,
      `Source: ${schema.labelEn} (${rowsScanned} of ${totalSourceRows} rows scanned). Grouped by ${rawDef.groupBy1 || 'None'}${rawDef.groupBy2 ? ' → ' + rawDef.groupBy2 : ''}; Total = ${rawDef.aggregate}(${safeMetricField}).`,
      `डेटा स्रोत: ${schema.labelHinglish} (${rowsScanned}/${totalSourceRows} पंक्तियाँ स्कैन)। ग्रुप: ${rawDef.groupBy1 || 'कोई नहीं'}; कुल = ${rawDef.aggregate}(${safeMetricField})।`
    ),
    emptyStateMessage: biText(lang, 'No rows match your current filters — try widening the date range or tapping Load Older.', 'इन फ़िल्टर में कोई डेटा नहीं मिला — तारीख़ बढ़ाएँ या Load Older दबाएँ।'),
    emptyStateActionLabel: biText(lang, 'Go to Dashboard →', 'Dashboard खोलें →'),
    emptyStateTargetTab: 'dashboard',
    hasData: sortedRows.length > 0,
    dataCovered: (() => {
      const scannedDates = filteredRows
        .map((r) => String(r.date ?? '').slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      const fDate = rawDef.filters.fromDate || scannedDates[0] || getIstDateIso();
      const tDate = rawDef.filters.toDate || scannedDates[scannedDates.length - 1] || getIstDateIso();
      const rangeLbl = fDate === tDate ? fDate : `${fDate} → ${tDate}`;
      return {
        fromDate: fDate,
        toDate: tDate,
        dateRangeLabel: rangeLbl,
        recordsUsed: rowsScanned,
        recordUnitEn: rowsScanned === 1 ? 'record' : 'records',
        recordUnitHinglish: 'records',
        isPartialRange: rowsScanned < totalSourceRows,
        summaryLine: biText(
          lang,
          `Data covered: ${rangeLbl} • ${rowsScanned} of ${totalSourceRows} records used`,
          `कवर डेटा: ${rangeLbl} • ${rowsScanned} / ${totalSourceRows} records उपयोग हुए`
        )
      };
    })()
  };

  return {
    definition: {
      ...rawDef,
      selectedColumns: safeSelectedColumns,
      calculatedColumns: safeCalcCols,
      metricField: safeMetricField
    },
    columns,
    rows: sortedRows,
    charts: chartOutputs,
    suggestions,
    summaryCards,
    rowsScanned,
    totalSourceRows,
    previousPeriodLabel: prevRange?.label,
    friendlyWarnings,
    costColumnsStrippedCount,
    fosScopedOnly,
    asComputedReport
  };
}

// ===== 7. TEMPLATES FROM ALL 31 DEFAULT REPORTS =====

const TEMPLATE_SOURCE_MAP: Record<ReportId, {
  source: CustomReportDataSource;
  groupBy1: string;
  groupBy2?: string;
  metricField: string;
  chartType: CustomChartConfig['type'];
  aggregate?: CustomReportDefinition['aggregate'];
  targetLineValue?: number;
}> = {
  fos_daily_scorecard: { source: 'VISITS', groupBy1: 'fosName', metricField: 'orderAmount', chartType: 'horizontal_bar', aggregate: 'COUNT' },
  beat_adherence: { source: 'VISITS', groupBy1: 'beatName', metricField: 'orderAmount', chartType: 'bar', aggregate: 'COUNT' },
  target_vs_achievement: { source: 'SALES', groupBy1: 'fosName', metricField: 'grandTotal', chartType: 'progress_gauge' },
  strike_rate_no_order: { source: 'VISITS', groupBy1: 'noOrderReason', metricField: 'orderAmount', chartType: 'donut', aggregate: 'COUNT' },
  call_productivity_trend: { source: 'VISITS', groupBy1: 'date', metricField: 'linesCount', chartType: 'line', aggregate: 'AVG' },
  new_retailer_adds: { source: 'RETAILERS', groupBy1: 'territory', metricField: 'outstandingBalance', chartType: 'bar', aggregate: 'COUNT' },
  fos_incentive_statement: { source: 'SALES', groupBy1: 'fosName', metricField: 'grandTotal', chartType: 'bar' },
  attendance_market_time: { source: 'VISITS', groupBy1: 'fosName', groupBy2: 'date', metricField: 'linesCount', chartType: 'bar', aggregate: 'COUNT' },
  outlet_sales_drop: { source: 'SALES', groupBy1: 'retailerName', metricField: 'grandTotal', chartType: 'horizontal_bar' },
  lapsed_retailers: { source: 'RETAILERS', groupBy1: 'outletClass', metricField: 'outstandingBalance', chartType: 'donut', aggregate: 'COUNT' },
  product_brand_movers: { source: 'SALES', groupBy1: 'productName', metricField: 'grandTotal', chartType: 'horizontal_bar' },
  scheme_sales_benefit: { source: 'SALES', groupBy1: 'category', metricField: 'discountTotal', chartType: 'bar' },
  discount_below_cost: { source: 'SALES', groupBy1: 'date', metricField: 'discountTotal', chartType: 'line' },
  pending_claim_settlement: { source: 'CLAIMS', groupBy1: 'principalName', metricField: 'amount', chartType: 'bar' },
  claim_cycle_rejections: { source: 'CLAIMS', groupBy1: 'principalName', metricField: 'ageDays', chartType: 'bar', aggregate: 'AVG' },
  scheme_accrual_vs_settled: { source: 'CLAIMS', groupBy1: 'claimType', metricField: 'settledAmount', chartType: 'bar' },
  principal_net_position: { source: 'PURCHASES', groupBy1: 'principalName', metricField: 'balanceDue', chartType: 'bar' },
  outstanding_ageing: { source: 'RETAILERS', groupBy1: 'retailerName', metricField: 'outstandingBalance', chartType: 'horizontal_bar' },
  overdue_followup: { source: 'SALES', groupBy1: 'retailerName', metricField: 'grandTotal', chartType: 'bar' },
  cheque_register_report: { source: 'COLLECTIONS', groupBy1: 'status', metricField: 'amount', chartType: 'bar' },
  credit_limit_utilisation: { source: 'RETAILERS', groupBy1: 'retailerName', metricField: 'outstandingBalance', chartType: 'progress_gauge' },
  collection_efficiency_fos: { source: 'COLLECTIONS', groupBy1: 'fosName', metricField: 'amount', chartType: 'bar' },
  stock_days_of_cover: { source: 'STOCK', groupBy1: 'productName', metricField: 'qtyAvailable', chartType: 'bar', targetLineValue: 30 },
  expiry_near_expiry: { source: 'STOCK', groupBy1: 'date', metricField: 'mrpValue', chartType: 'bar' },
  fill_rate_delivery: { source: 'SALES', groupBy1: 'status', metricField: 'grandTotal', chartType: 'donut', aggregate: 'COUNT' },
  purchase_vs_sales: { source: 'PURCHASES', groupBy1: 'month', metricField: 'grandTotal', chartType: 'line' },
  stock_count_variance: { source: 'STOCK', groupBy1: 'rack', metricField: 'qtyAvailable', chartType: 'bar' },
  owner_morning_brief: { source: 'SALES', groupBy1: 'date', metricField: 'grandTotal', chartType: 'line' },
  exceptions_summary: { source: 'EXCEPTIONS', groupBy1: 'exceptionType', metricField: 'amountINR', chartType: 'bar', aggregate: 'COUNT' },
  day_close_cash_variance: { source: 'COLLECTIONS', groupBy1: 'date', metricField: 'amount', chartType: 'line' },
  gst_monthly_summary: { source: 'SALES', groupBy1: 'month', metricField: 'taxTotal', chartType: 'bar' }
};

export function createBlankCustomReport(
  user: UserProfile,
  source: CustomReportDataSource = 'SALES'
): CustomReportDefinition {
  const safeSource = source === 'PURCHASES' && !canUserViewCostAndMargin(user) ? 'SALES' : source;
  const schema = DATA_SOURCE_SCHEMAS[safeSource];
  const cols = getPermittedColumnsForSource(safeSource, user);
  const nowIso = new Date().toISOString();
  return {
    id: generateDocumentId('crpt'),
    name: '',
    description: '',
    source: safeSource,
    selectedColumns: cols.filter((c) => c.defaultSelected).map((c) => c.key),
    filters: {
      fromDate: '',
      toDate: '',
      fosUid: 'ALL',
      beatId: 'ALL',
      retailerId: 'ALL',
      productId: 'ALL',
      status: 'ALL'
    },
    groupBy1: schema.defaultGroupBy,
    groupBy2: '',
    aggregate: 'SUM',
    metricField: schema.defaultMetricField,
    sortBy: 'VALUE_DESC',
    calculatedColumns: [],
    conditionalColors: {
      enabled: false,
      targetValue: 50000,
      redBelowPct: 80,
      greenAbovePct: 100
    },
    charts: [
      {
        id: 'chart-1',
        title: `${schema.labelEn} Summary`,
        type: 'bar',
        metricField: schema.defaultMetricField,
        showValues: true,
        topN: 10,
        comparePreviousPeriod: false,
        colorTheme: 'INDIGO'
      }
    ],
    allowedRoles: ['OWNER', 'MANAGER'],
    containsCostOrMargin: Boolean(schema.requiresCostPermission),
    pinnedToHome: false,
    addedToMorningBrief: false,
    reminder: { enabled: false, frequency: 'WEEKLY', weekday: 'MON', timeHHMM: '09:00' },
    createdBy: user.displayName,
    createdByUid: user.uid,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

export function createCustomReportFromTemplate(
  templateId: ReportId,
  templateTitle: string,
  user: UserProfile
): CustomReportDefinition {
  const spec = TEMPLATE_SOURCE_MAP[templateId] ?? TEMPLATE_SOURCE_MAP.owner_morning_brief;
  const base = createBlankCustomReport(user, spec.source);
  return {
    ...base,
    name: `${templateTitle} (Custom)`,
    description: `Customized from default report template (${templateId})`,
    groupBy1: spec.groupBy1,
    groupBy2: spec.groupBy2 ?? '',
    aggregate: spec.aggregate ?? 'SUM',
    metricField: spec.metricField,
    baseTemplateId: templateId,
    charts: [
      {
        id: 'chart-1',
        title: templateTitle,
        type: spec.chartType,
        metricField: spec.metricField,
        showValues: true,
        topN: 10,
        comparePreviousPeriod: false,
        ...(spec.targetLineValue ? { targetLineValue: spec.targetLineValue } : {}),
        colorTheme: 'INDIGO'
      }
    ]
  };
}

// ===== 8. EXPORT / IMPORT PORTABLE REPORT DEFINITIONS BETWEEN BUSINESSES =====

export function exportCustomReportJson(def: CustomReportDefinition): string {
  const { id: _id, createdByUid: _uid, createdAt: _ca, updatedAt: _ua, ...portable } = def;
  const payload: PortableCustomReportFile = {
    schemaVersion: 'distributionflow_custom_report_v1',
    exportedAt: new Date().toISOString(),
    sourceApp: 'DistributionFlow-ERP',
    definition: {
      ...portable,
      // Reset tenant-specific filter IDs for clean cross-business portability
      filters: {
        ...portable.filters,
        fosUid: 'ALL',
        beatId: 'ALL',
        retailerId: 'ALL',
        productId: 'ALL'
      }
    }
  };
  return JSON.stringify(payload, null, 2);
}

export function importCustomReportJson(
  jsonText: string,
  user: UserProfile,
  lang: AppLanguage
): { ok: true; report: CustomReportDefinition } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const raw = parsed?.schemaVersion === 'distributionflow_custom_report_v1' ? parsed.definition : parsed;
    if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string' || !raw.source || !(raw.source in DATA_SOURCE_SCHEMAS)) {
      return {
        ok: false,
        error: biText(
          lang,
          'Invalid report file. Please choose a DistributionFlow-ERP custom report JSON file.',
          'अमान्य रिपोर्ट फ़ाइल। कृपया सही DistributionFlow-ERP कस्टम रिपोर्ट JSON फ़ाइल चुनें।'
        )
      };
    }
    if (raw.source === 'PURCHASES' && !canUserViewCostAndMargin(user)) {
      return {
        ok: false,
        error: biText(
          lang,
          'Your role does not have permission to import purchase cost reports.',
          'आपके रोल को खरीद लागत वाली रिपोर्ट इम्पोर्ट करने की अनुमति नहीं है।'
        )
      };
    }
    const base = createBlankCustomReport(user, raw.source as CustomReportDataSource);
    const nowIso = new Date().toISOString();
    const report: CustomReportDefinition = {
      ...base,
      name: String(raw.name).trim().slice(0, 80) || 'Imported Custom Report',
      description: typeof raw.description === 'string' ? raw.description.slice(0, 180) : '',
      selectedColumns: Array.isArray(raw.selectedColumns) && raw.selectedColumns.length > 0 ? raw.selectedColumns : base.selectedColumns,
      filters: { ...base.filters, ...(raw.filters ?? {}) },
      groupBy1: typeof raw.groupBy1 === 'string' ? raw.groupBy1 : base.groupBy1,
      groupBy2: typeof raw.groupBy2 === 'string' ? raw.groupBy2 : '',
      aggregate: ['SUM', 'COUNT', 'AVG', 'PCT_OF_TOTAL'].includes(raw.aggregate) ? raw.aggregate : 'SUM',
      metricField: typeof raw.metricField === 'string' ? raw.metricField : base.metricField,
      sortBy: ['VALUE_DESC', 'VALUE_ASC', 'LABEL_ASC'].includes(raw.sortBy) ? raw.sortBy : 'VALUE_DESC',
      calculatedColumns: Array.isArray(raw.calculatedColumns) ? raw.calculatedColumns.slice(0, 5) : [],
      conditionalColors: raw.conditionalColors ? { ...base.conditionalColors, ...raw.conditionalColors } : base.conditionalColors,
      charts: Array.isArray(raw.charts) && raw.charts.length > 0 ? raw.charts.slice(0, 3) : base.charts,
      allowedRoles: Array.isArray(raw.allowedRoles) && raw.allowedRoles.length > 0 ? raw.allowedRoles : ['OWNER', 'MANAGER'],
      pinnedToHome: Boolean(raw.pinnedToHome),
      addedToMorningBrief: Boolean(raw.addedToMorningBrief),
      reminder: raw.reminder ?? base.reminder,
      createdBy: user.displayName,
      createdByUid: user.uid,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    return { ok: true, report };
  } catch {
    return {
      ok: false,
      error: biText(
        lang,
        'Could not read JSON file. Make sure the file is not corrupted.',
        'JSON फ़ाइल पढ़ी नहीं जा सकी। कृपया जाँच करें कि फ़ाइल सही है।'
      )
    };
  }
}

// ===== 9. IN-APP REPORT REMINDERS (DAILY / WEEKLY, ZERO EMAIL/CLOUD FUNCTIONS) =====

const REMINDER_OPENED_KEY_PREFIX = 'distflow_report_rem_opened_v35_';

export function markCustomReportReminderOpened(tenantId: string, reportId: string, todayIso?: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const dt = todayIso ? todayIso.slice(0, 10) : getIstDateIso();
    window.localStorage.setItem(`${REMINDER_OPENED_KEY_PREFIX}${tenantId}_${reportId}`, dt);
  } catch {
    // ignore storage errors
  }
}

export function getCustomReportLastOpenedDate(tenantId: string, reportId: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(`${REMINDER_OPENED_KEY_PREFIX}${tenantId}_${reportId}`);
  } catch {
    return null;
  }
}

export function getDueCustomReportReminders(
  reports: CustomReportDefinition[],
  user: UserProfile,
  todayIso?: string
): CustomReportDefinition[] {
  const dt = todayIso ? todayIso.slice(0, 10) : getIstDateIso();
  const todayCode = getIstWeekdayCode(dt);

  return reports.filter((r) => {
    if (!canUserViewCustomReport(user, r)) return false;
    if (!r.reminder?.enabled) return false;
    const lastOpened = getCustomReportLastOpenedDate(user.tenantId, r.id);
    if (lastOpened === dt) return false;
    if (r.reminder.frequency === 'DAILY') return true;
    return !r.reminder.weekday || r.reminder.weekday === todayCode;
  });
}

// ===== 10. DETERMINISTIC DEMO SAMPLE CUSTOM REPORTS =====

export { DEMO_CUSTOM_REPORTS } from './demoCustomReports';
