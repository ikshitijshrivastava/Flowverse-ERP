import type { CustomReportDefinition } from './customReportTypes';

export const DEMO_CUSTOM_REPORTS: CustomReportDefinition[] = [
  {
    id: 'crpt-demo-01',
    name: 'FOS Monthly Sales vs Target (Mini-Dashboard)',
    description: 'Two-chart Owner & Manager review comparing FOS sales against monthly target with Achievement %',
    source: 'SALES',
    selectedColumns: ['fosName', 'retailerName', 'date', 'grandTotal', 'targetAmount'],
    filters: {
      fromDate: '',
      toDate: '',
      fosUid: 'ALL',
      beatId: 'ALL',
      retailerId: 'ALL',
      productId: 'ALL',
      status: 'ALL'
    },
    groupBy1: 'fosName',
    groupBy2: 'month',
    aggregate: 'SUM',
    metricField: 'grandTotal',
    sortBy: 'VALUE_DESC',
    calculatedColumns: [
      {
        id: 'calc-ach-pct',
        label: 'Achievement %',
        preset: 'RATIO_PCT',
        fieldA: 'grandTotal',
        fieldB: 'targetAmount',
        format: 'PCT'
      }
    ],
    conditionalColors: {
      enabled: true,
      targetValue: 50000,
      redBelowPct: 80,
      greenAbovePct: 100
    },
    charts: [
      {
        id: 'chart-1',
        title: 'Sales by FOS & Month (₹)',
        type: 'horizontal_bar',
        metricField: 'grandTotal',
        showValues: true,
        topN: 10,
        comparePreviousPeriod: false,
        targetLineValue: 50000,
        colorTheme: 'INDIGO'
      },
      {
        id: 'chart-2',
        title: 'Share of Billing',
        type: 'donut',
        metricField: 'grandTotal',
        showValues: true,
        topN: 10,
        comparePreviousPeriod: false,
        colorTheme: 'EMERALD'
      }
    ],
    allowedRoles: ['OWNER', 'MANAGER', 'FOS'],
    containsCostOrMargin: false,
    pinnedToHome: true,
    addedToMorningBrief: true,
    reminder: { enabled: true, frequency: 'DAILY', timeHHMM: '09:00' },
    createdBy: 'Rajesh Sharma (Demo)',
    createdByUid: 'demo-rec-distributor_owner',
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-15T09:00:00.000Z'
  },
  {
    id: 'crpt-demo-02',
    name: 'Owner Margin & Purchase Cost Audit',
    description: 'Owner-only cost and gross margin check per retailer (strictly hidden from FOS)',
    source: 'SALES',
    selectedColumns: ['retailerName', 'grandTotal', 'costOfGoods', 'grossMargin'],
    filters: {
      fromDate: '',
      toDate: '',
      fosUid: 'ALL',
      beatId: 'ALL',
      retailerId: 'ALL',
      productId: 'ALL',
      status: 'ALL'
    },
    groupBy1: 'retailerName',
    groupBy2: '',
    aggregate: 'SUM',
    metricField: 'grossMargin',
    sortBy: 'VALUE_DESC',
    calculatedColumns: [
      {
        id: 'calc-margin-pct',
        label: 'Margin %',
        preset: 'MARGIN_PCT',
        fieldA: 'grandTotal',
        fieldB: 'costOfGoods',
        format: 'PCT',
        requiresCostPermission: true
      }
    ],
    conditionalColors: {
      enabled: false,
      targetValue: 10000,
      redBelowPct: 80,
      greenAbovePct: 100
    },
    charts: [
      {
        id: 'chart-1',
        title: 'Gross Margin by Retailer (₹)',
        type: 'bar',
        metricField: 'grossMargin',
        showValues: true,
        topN: 10,
        comparePreviousPeriod: false,
        colorTheme: 'EMERALD'
      }
    ],
    allowedRoles: ['OWNER', 'ACCOUNTANT'],
    containsCostOrMargin: true,
    pinnedToHome: false,
    addedToMorningBrief: false,
    reminder: { enabled: false, frequency: 'WEEKLY', weekday: 'MON', timeHHMM: '10:00' },
    createdBy: 'Rajesh Sharma (Demo)',
    createdByUid: 'demo-rec-distributor_owner',
    createdAt: '2026-12-11T09:00:00.000Z',
    updatedAt: '2026-12-15T09:00:00.000Z'
  }
];
