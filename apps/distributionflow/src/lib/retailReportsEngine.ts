import type {
  AppLanguage,
  BranchWarehouse,
  InventoryBatch,
  ProductSKU,
  RetailBill,
  RetailDelivery,
  RetailKhataCustomer,
  RetailMissedSale,
  RetailOffer,
  RetailPaymentRecord,
  RetailPurchaseBill,
  UserProfile
} from '../types/domain';
import type {
  ChartDatum,
  ComputedReport,
  ReportChartSpec,
  ReportSummaryCard,
  ReportTableColumn,
  ReportTableRow
} from './reports/reportTypes';
import { addMoney, mulMoney, roundMoney, subMoney, sumMoney } from './moneyMath';
import { diffDaysIst, getIstDateIso } from './istDate';
import { formatINR } from './indianFormat';
import { isOwnerLevelRole } from './rbac';
import { canUserAccessOutlet } from './retailMultiOutletEngine';
import { computeRetailExpiryBuckets, computeRetailStockAgeing, analyzeRetailMissedSales } from './retailStockControlEngine';
import { rText } from './retailFlowConfig';

export type RetailReportId =
  | 'rf_daily_sales_tender'
  | 'rf_hourly_sales'
  | 'rf_cashier_sales'
  | 'rf_item_brand_category'
  | 'rf_top_slow_movers'
  | 'rf_margin_owner_only'
  | 'rf_discounts_voids_returns'
  | 'rf_offer_performance'
  | 'rf_customer_credit_ageing'
  | 'rf_supplier_dues'
  | 'rf_delivery_cod'
  | 'rf_stock_ageing'
  | 'rf_expiry_buckets'
  | 'rf_missed_sales'
  | 'rf_shop_comparison'
  | 'rf_owner_morning_brief'
  | 'rf_b2c_gst_hsn'
  | 'rf_composition_filing';

export interface RetailReportMeta {
  id: RetailReportId;
  number: number;
  category: 'SALES' | 'MARGIN_AUDIT' | 'PARTIES_DELIVERY' | 'STOCK' | 'GST_COMPLIANCE';
  titleEn: string;
  titleHinglish: string;
  summaryEn: string;
  summaryHinglish: string;
  ownerOnly?: boolean;
  accountantCheckNote?: boolean;
}

export const ACCOUNTANT_CHECK_NOTE_EN =
  'Accountant-Check Note: Verify GST rate slabs, HSN codes, credit notes & turnover totals with your CA/accountant before uploading to the GST portal.';
export const ACCOUNTANT_CHECK_NOTE_HI =
  'CA / अकाउंटेंट जाँच नोट: GST पोर्टल पर अपलोड करने से पहले कृपया अपने CA या अकाउंटेंट से टैक्स दरें, HSN कोड और कुल बिक्री की जाँच करवा लें।';

export const RETAIL_REPORT_CATALOG: readonly RetailReportMeta[] = [
  { id: 'rf_owner_morning_brief', number: 32, category: 'SALES', titleEn: 'Owner Morning Brief', titleHinglish: 'मालिक का सुबह का सारांश (Morning Brief)', summaryEn: 'Yesterday sales, cash/UPI split, low stock, expiring & overdue khata at a glance.', summaryHinglish: 'कल की बिक्री, कैश/UPI, कम स्टॉक, एक्सपायरी और उधार का त्वरित सारांश।', ownerOnly: true },
  { id: 'rf_daily_sales_tender', number: 33, category: 'SALES', titleEn: 'Daily Sales & Tender Split', titleHinglish: 'दैनिक बिक्री और भुगतान प्रकार', summaryEn: 'Day-wise bills, net sales, Cash, UPI, Card & Khata totals.', summaryHinglish: 'रोज़ाना बिल, कुल बिक्री, कैश, UPI, कार्ड और खाता विभाजन।' },
  { id: 'rf_hourly_sales', number: 34, category: 'SALES', titleEn: 'Hourly Rush Sales (IST)', titleHinglish: 'घंटे के अनुसार बिक्री (IST)', summaryEn: 'India-time hourly counter billing volume to plan till staffing.', summaryHinglish: 'हर घंटे की भीड़ और बिक्री देखकर काउंटर स्टाफ़ तय करें।' },
  { id: 'rf_cashier_sales', number: 35, category: 'SALES', titleEn: 'Cashier-Wise Performance', titleHinglish: 'कैशियर के अनुसार बिक्री', summaryEn: 'Bills, sales, average ticket & voids per cashier.', summaryHinglish: 'हर कैशियर के बिल, कुल बिक्री, औसत बिल और रद्द (Void) गिनती।' },
  { id: 'rf_item_brand_category', number: 36, category: 'SALES', titleEn: 'Item, Brand & Category Sales', titleHinglish: 'आइटम, ब्रांड व श्रेणी बिक्री', summaryEn: 'Units sold and revenue grouped by SKU, brand & category.', summaryHinglish: 'आइटम, ब्रांड और श्रेणी के अनुसार बिकी मात्रा और राशि।' },
  { id: 'rf_top_slow_movers', number: 37, category: 'SALES', titleEn: 'Top & Slow Movers', titleHinglish: 'सबसे तेज़ व धीमे बिकने वाले आइटम', summaryEn: 'Best sellers vs slow-moving shelf items needing attention.', summaryHinglish: 'सबसे ज़्यादा बिकने वाले और धीमे आइटम की सूची।' },
  { id: 'rf_margin_owner_only', number: 38, category: 'MARGIN_AUDIT', titleEn: 'Item & Bill Margin (Owner Only)', titleHinglish: 'मार्जिन और मुनाफ़ा (सिर्फ़ मालिक)', summaryEn: 'Net sales vs purchase cost & gross margin %. Strictly hidden from staff.', summaryHinglish: 'बिक्री बनाम खरीद लागत और मुनाफ़ा % — स्टाफ़ से पूरी तरह छिपा।', ownerOnly: true },
  { id: 'rf_discounts_voids_returns', number: 39, category: 'MARGIN_AUDIT', titleEn: 'Discounts, Voids & Returns Audit', titleHinglish: 'छूट, Void और वापसी ऑडिट', summaryEn: 'Every discount, voided bill, return & manager approval trail.', summaryHinglish: 'सभी छूट, रद्द बिल और वापसी का पूरा ऑडिट।' },
  { id: 'rf_offer_performance', number: 40, category: 'MARGIN_AUDIT', titleEn: 'Offer & Scheme Performance', titleHinglish: 'ऑफ़र और स्कीम प्रदर्शन', summaryEn: 'Active offers with cost bearer (Shop vs Distributor/Brand).', summaryHinglish: 'ऑफ़र का असर और खर्च वहन (दुकान बनाम कंपनी)।' },
  { id: 'rf_customer_credit_ageing', number: 41, category: 'PARTIES_DELIVERY', titleEn: 'Customer Credit (Khata) Ageing', titleHinglish: 'ग्राहक उधार (खाता) एजिंग', summaryEn: 'Consumer khata dues grouped by 0-15, 16-30, 31-60 & 60+ days.', summaryHinglish: 'ग्राहक खाते का बकाया दिन के अनुसार (0-15, 16-30, 31-60, 60+)।' },
  { id: 'rf_supplier_dues', number: 42, category: 'PARTIES_DELIVERY', titleEn: 'Supplier Dues & Overdue Bills', titleHinglish: 'सप्लायर बकाया और देय बिल', summaryEn: 'Unpaid purchase bills by supplier with overdue highlights.', summaryHinglish: 'हर सप्लायर के बकाया और ओवरड्यू खरीद बिल।' },
  { id: 'rf_delivery_cod', number: 43, category: 'PARTIES_DELIVERY', titleEn: 'Home Delivery & COD Summary', titleHinglish: 'होम डिलीवरी व कैश (COD) रिपोर्ट', summaryEn: 'Stops delivered, partial rejections, COD collected & handover status.', summaryHinglish: 'डिलीवरी, आंशिक वापसी, कैश कलेक्शन और हैंडओवर स्थिति।' },
  { id: 'rf_stock_ageing', number: 44, category: 'STOCK', titleEn: 'Stock Ageing (0–30 / 31–60 / 61–90 / 90+)', titleHinglish: 'स्टॉक एजिंग और डेड स्टॉक', summaryEn: 'Shelf stock value across ageing buckets & dead-stock actions.', summaryHinglish: 'स्टॉक की उम्र के अनुसार बकेट और डेड-स्टॉक सुझाव।' },
  { id: 'rf_expiry_buckets', number: 45, category: 'STOCK', titleEn: 'Expiry Buckets', titleHinglish: 'एक्सपायरी बकेट रिपोर्ट', summaryEn: 'Expired & near-expiry stock grouped by 0-30, 31-60, 61-90 & 90+ days.', summaryHinglish: 'एक्सपायर और जल्द एक्सपायर होने वाले बैच की सूची।' },
  { id: 'rf_missed_sales', number: 46, category: 'STOCK', titleEn: 'Missed Sales ("Not Available")', titleHinglish: 'मिस्ड सेल (उपलब्ध नहीं आइटम)', summaryEn: 'Customer requests missed due to stock-out, ranked by frequency.', summaryHinglish: 'ग्राहकों द्वारा माँगे गए लेकिन स्टॉक में न मिले आइटम।' },
  { id: 'rf_shop_comparison', number: 47, category: 'SALES', titleEn: 'Multi-Outlet Shop Comparison', titleHinglish: 'सभी दुकानों की तुलना (Multi-Outlet)', summaryEn: 'Outlet-by-outlet bills, sales & average ticket comparison.', summaryHinglish: 'हर आउटलेट की बिक्री, बिल संख्या और औसत बिल तुलना।' },
  { id: 'rf_b2c_gst_hsn', number: 48, category: 'GST_COMPLIANCE', titleEn: 'B2C GST Rate & HSN Summary', titleHinglish: 'B2C GST दर व HSN सारांश', summaryEn: 'GSTR-1 Table 7 B2C rate-wise GST + HSN summary with CA check note.', summaryHinglish: 'दर अनुसार B2C GST और HSN सारांश (CA जाँच नोट सहित)।', accountantCheckNote: true },
  { id: 'rf_composition_filing', number: 49, category: 'GST_COMPLIANCE', titleEn: 'Composition Turnover & Filing Export', titleHinglish: 'Composition बिक्री व फाइलिंग एक्सपोर्ट', summaryEn: 'CMP-08 quarterly/period taxable turnover & 1% composition summary.', summaryHinglish: 'Composition डीलर की कुल बिक्री और 1% टैक्स अनुमान (CA जाँच नोट सहित)।', accountantCheckNote: true }
] as const;

export interface RetailReportDataset {
  user: UserProfile;
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  bills: RetailBill[];
  payments: RetailPaymentRecord[];
  deliveries: RetailDelivery[];
  khataCustomers: RetailKhataCustomer[];
  offers: RetailOffer[];
  missedSales: RetailMissedSale[];
  purchaseBills: RetailPurchaseBill[];
}

export interface RetailReportFilters {
  fromDate?: string;
  toDate?: string;
  outletId?: string;
}

export function getPermittedRetailReports(user: UserProfile): RetailReportMeta[] {
  const isOwner = isOwnerLevelRole(user.role);
  return RETAIL_REPORT_CATALOG.filter((r) => !r.ownerOnly || isOwner);
}

function makeRow(id: string, cells: Record<string, string | number>, sortValue: number, sortLabel?: string): ReportTableRow {
  return {
    id,
    drillKey: id,
    cells,
    sortValue,
    sortLabel: sortLabel ?? String(Object.values(cells)[0] ?? id)
  };
}

function makeBarChart(id: string, title: string, items: Array<{ label: string; value: number }>): ReportChartSpec {
  const data: ChartDatum[] = items.map((it, idx) => ({
    id: `${id}_${idx}`,
    label: it.label,
    value: it.value,
    valueLabel: formatINR(it.value),
    drillKey: it.label
  }));
  return {
    id,
    type: 'bar',
    title,
    unit: 'INR',
    showValues: true,
    colorTheme: 'EMERALD',
    data
  };
}

function makeReportShell(input: {
  meta: RetailReportMeta;
  lang: AppLanguage;
  fromDate: string;
  toDate: string;
  outletLabel: string;
  recordsUsed: number;
  summaryCards: ReportSummaryCard[];
  columns: ReportTableColumn[];
  rows: ReportTableRow[];
  mainChart?: ReportChartSpec;
  whatToDo: string;
}): ComputedReport {
  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  const periodLabel = `${input.fromDate} → ${input.toDate}`;
  const dataCoveredSummary = `Data covered: ${periodLabel} (IST) • Outlet: ${input.outletLabel} • ${input.recordsUsed} record(s) scanned`;
  const finalWhatToDo = input.meta.accountantCheckNote
    ? `${input.whatToDo} ${isHi ? ACCOUNTANT_CHECK_NOTE_HI : ACCOUNTANT_CHECK_NOTE_EN}`
    : input.whatToDo;

  const fallbackChart: ReportChartSpec = input.mainChart ?? {
    id: `chart_${input.meta.id}`,
    type: 'bar',
    title: isHi ? input.meta.titleHinglish : input.meta.titleEn,
    unit: 'INR',
    showValues: true,
    colorTheme: 'EMERALD',
    data: input.rows.slice(0, 8).map((r) => ({
      id: r.id,
      label: r.sortLabel.slice(0, 12),
      value: Math.max(0, r.sortValue),
      drillKey: r.drillKey
    }))
  };

  return {
    id: 'owner_morning_brief',
    number: input.meta.number,
    categoryId: 'OWNER_CONTROL',
    title: isHi ? input.meta.titleHinglish : input.meta.titleEn,
    subtitle: isHi ? input.meta.summaryHinglish : input.meta.summaryEn,
    summaryCards: input.summaryCards,
    mainChart: fallbackChart,
    columns: input.columns,
    rows: input.rows,
    whatToDo: finalWhatToDo,
    howCalculated: dataCoveredSummary,
    emptyStateMessage: rText(input.lang, 'No retail records in this period/outlet.', 'इस अवधि में कोई रिकॉर्ड नहीं मिला।'),
    emptyStateActionLabel: rText(input.lang, 'Open RetailFlow Counter', 'RetailFlow काउंटर खोलें'),
    emptyStateTargetTab: 'retail',
    hasData: input.rows.length > 0,
    dataCovered: {
      fromDate: input.fromDate,
      toDate: input.toDate,
      dateRangeLabel: periodLabel,
      recordsUsed: input.recordsUsed,
      recordUnitEn: 'records',
      recordUnitHinglish: 'रिकॉर्ड्स',
      isPartialRange: false,
      historyWindowDays: null,
      summaryLine: dataCoveredSummary
    }
  };
}

export function computeRetailReport(
  reportId: RetailReportId,
  ds: RetailReportDataset,
  filters: RetailReportFilters = {},
  lang: AppLanguage = 'en'
): ComputedReport {
  const meta = RETAIL_REPORT_CATALOG.find((r) => r.id === reportId) ?? RETAIL_REPORT_CATALOG[0];
  const today = getIstDateIso();
  const fromDate = filters.fromDate || '2000-01-01';
  const toDate = filters.toDate || today;

  if (meta.ownerOnly && !isOwnerLevelRole(ds.user.role)) {
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel: 'Restricted', recordsUsed: 0,
      summaryCards: [{ label: 'Access', value: 'Owner Only', tone: 'bad' }],
      columns: [{ key: 'note', label: 'Permission' }],
      rows: [makeRow('denied', { note: 'Margin and Owner Brief reports are visible to Shop Owner only.' }, 0, 'Restricted')],
      whatToDo: 'Role guard active: cost and margin figures are never exposed to counter staff.'
    });
  }

  const reqOutlet = filters.outletId && filters.outletId !== 'ALL' ? filters.outletId : 'ALL';
  const outletAllowed = (oid: string): boolean => {
    if (!canUserAccessOutlet(ds.user, oid)) return false;
    if (reqOutlet !== 'ALL' && oid !== reqOutlet) return false;
    return true;
  };
  const outletLabel =
    reqOutlet === 'ALL'
      ? (isOwnerLevelRole(ds.user.role) ? 'All Outlets' : `Assigned Outlets (${ds.user.branchIds.length})`)
      : (ds.outlets.find((o) => o.id === reqOutlet)?.name ?? reqOutlet);

  const inRange = (d: string) => (!fromDate || d >= fromDate) && (!toDate || d <= toDate);

  const scopedBills = ds.bills.filter((b) => outletAllowed(b.outletId) && inRange(b.billDate));
  const activeBills = scopedBills.filter((b) => b.status !== 'VOIDED');
  const scopedBatches = ds.batches.filter((b) => outletAllowed(b.warehouseId));
  const scopedDeliveries = ds.deliveries.filter((d) => outletAllowed(d.outletId) && inRange(d.date));
  const scopedMissed = ds.missedSales.filter((m) => outletAllowed(m.outletId) && inRange(m.date));
  const scopedPurchases = ds.purchaseBills.filter((p) => outletAllowed(p.outletId) && inRange(p.invoiceDate));
  const skuMap = new Map(ds.products.map((p) => [p.id, p]));
  const outletNameMap = new Map(ds.outlets.map((o) => [o.id, o.name]));

  if (reportId === 'rf_daily_sales_tender') {
    const byDate = new Map<string, { bills: number; total: number; cash: number; upi: number; card: number; credit: number }>();
    for (const b of activeBills) {
      const cur = byDate.get(b.billDate) ?? { bills: 0, total: 0, cash: 0, upi: 0, card: 0, credit: 0 };
      cur.bills += 1;
      cur.total = addMoney(cur.total, b.grandTotal);
      if (b.isCreditSale || b.paymentMode === 'CHEQUE') {
        cur.credit = addMoney(cur.credit, b.grandTotal);
      } else if (typeof b.splitCashINR === 'number' && b.splitCashINR > 0 && typeof b.splitUpiINR === 'number') {
        cur.cash = addMoney(cur.cash, b.splitCashINR);
        cur.upi = addMoney(cur.upi, b.splitUpiINR);
      } else if (b.paymentMode === 'CASH') {
        cur.cash = addMoney(cur.cash, b.grandTotal);
      } else if (b.paymentMode === 'UPI') {
        cur.upi = addMoney(cur.upi, b.grandTotal);
      } else if (b.paymentMode === 'BANK_TRANSFER') {
        cur.card = addMoney(cur.card, b.grandTotal);
      }
      byDate.set(b.billDate, cur);
    }
    const entries = Array.from(byDate.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    const totalSales = sumMoney(entries.map(([, v]) => v.total));
    const totalCash = sumMoney(entries.map(([, v]) => v.cash));
    const totalUpi = sumMoney(entries.map(([, v]) => v.upi));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [
        { label: 'Total Sales', value: formatINR(totalSales), tone: 'good' },
        { label: 'Bills', value: String(activeBills.length), tone: 'info' },
        { label: 'Cash', value: formatINR(totalCash), tone: 'neutral' },
        { label: 'UPI', value: formatINR(totalUpi), tone: 'info' }
      ],
      columns: [
        { key: 'date', label: 'Date (IST)' }, { key: 'bills', label: 'Bills', align: 'right' },
        { key: 'cash', label: 'Cash', align: 'right' }, { key: 'upi', label: 'UPI', align: 'right' },
        { key: 'card', label: 'Card', align: 'right' }, { key: 'credit', label: 'Credit', align: 'right' },
        { key: 'total', label: 'Net Sales', align: 'right' }
      ],
      rows: entries.map(([dt, v]) => makeRow(dt, { date: dt, bills: v.bills, cash: formatINR(v.cash), upi: formatINR(v.upi), card: formatINR(v.card), credit: formatINR(v.credit), total: formatINR(v.total) }, v.total, dt)),
      mainChart: makeBarChart('c_daily', 'Daily Retail Sales (₹)', entries.slice(0, 14).reverse().map(([dt, v]) => ({ label: dt.slice(5), value: v.total }))),
      whatToDo: `Average bill value: ${formatINR(activeBills.length > 0 ? roundMoney(totalSales / activeBills.length) : 0)}.`
    });
  }

  if (reportId === 'rf_hourly_sales') {
    const byHour = new Map<string, { bills: number; total: number }>();
    for (const b of activeBills) {
      const mHr = b.createdAt.match(/T(\d{2}):/);
      const hr = mHr ? `${mHr[1]}:00` : '12:00';
      const cur = byHour.get(hr) ?? { bills: 0, total: 0 };
      cur.bills += 1;
      cur.total = addMoney(cur.total, b.grandTotal);
      byHour.set(hr, cur);
    }
    const sorted = Array.from(byHour.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [
        { label: 'Active Hours', value: String(sorted.length), tone: 'info' },
        { label: 'Peak Hour', value: sorted.slice().sort((a, b) => b[1].total - a[1].total)[0]?.[0] ?? '-', tone: 'good' }
      ],
      columns: [{ key: 'hour', label: 'IST Hour' }, { key: 'bills', label: 'Bills', align: 'right' }, { key: 'sales', label: 'Sales', align: 'right' }],
      rows: sorted.map(([hr, v]) => makeRow(hr, { hour: hr, bills: v.bills, sales: formatINR(v.total) }, v.total, hr)),
      mainChart: makeBarChart('c_hourly', 'Hourly Sales (IST)', sorted.map(([hr, v]) => ({ label: hr, value: v.total }))),
      whatToDo: 'Use peak IST hours to open a second billing till during rush windows.'
    });
  }

  if (reportId === 'rf_cashier_sales') {
    const map = new Map<string, { name: string; bills: number; voids: number; sales: number }>();
    for (const b of scopedBills) {
      const cur = map.get(b.cashierUid) ?? { name: b.cashierName, bills: 0, voids: 0, sales: 0 };
      if (b.status === 'VOIDED') cur.voids += 1;
      else { cur.bills += 1; cur.sales = addMoney(cur.sales, b.grandTotal); }
      map.set(b.cashierUid, cur);
    }
    const arr = Array.from(map.values()).sort((a, b) => b.sales - a.sales);
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedBills.length,
      summaryCards: [{ label: 'Cashiers', value: String(arr.length), tone: 'info' }, { label: 'Total Sales', value: formatINR(sumMoney(arr.map((x) => x.sales))), tone: 'good' }],
      columns: [
        { key: 'name', label: 'Cashier' }, { key: 'bills', label: 'Bills', align: 'right' },
        { key: 'avg', label: 'Avg Bill', align: 'right' }, { key: 'voids', label: 'Voids', align: 'right' }, { key: 'sales', label: 'Net Sales', align: 'right' }
      ],
      rows: arr.map((x, i) => makeRow(String(i), { name: x.name, bills: x.bills, avg: formatINR(x.bills > 0 ? roundMoney(x.sales / x.bills) : 0), voids: x.voids, sales: formatINR(x.sales) }, x.sales, x.name)),
      mainChart: makeBarChart('c_cashier', 'Sales by Cashier (₹)', arr.map((x) => ({ label: x.name.slice(0, 12), value: x.sales }))),
      whatToDo: 'Review any cashier with unusually high void count.'
    });
  }

  if (reportId === 'rf_item_brand_category' || reportId === 'rf_top_slow_movers') {
    const bySku = new Map<string, { name: string; brand: string; category: string; qty: number; sales: number }>();
    for (const b of activeBills) {
      for (const ln of b.lines) {
        const sku = skuMap.get(ln.skuId);
        const cur = bySku.get(ln.skuId) ?? { name: ln.skuName, brand: sku?.brand ?? '-', category: sku?.category ?? '-', qty: 0, sales: 0 };
        cur.qty = roundMoney(cur.qty + ln.qty);
        cur.sales = addMoney(cur.sales, ln.lineTotal);
        bySku.set(ln.skuId, cur);
      }
    }
    if (reportId === 'rf_top_slow_movers') {
      for (const p of ds.products.filter((x) => x.active)) {
        if (!bySku.has(p.id)) bySku.set(p.id, { name: p.name, brand: p.brand, category: p.category, qty: 0, sales: 0 });
      }
    }
    const arr = Array.from(bySku.entries()).sort((a, b) => b[1].sales - a[1].sales);
    const slowCount = arr.filter(([, v]) => v.qty <= 1).length;
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [
        { label: 'Items Tracked', value: String(arr.length), tone: 'info' },
        { label: 'Top Seller', value: arr[0]?.[1].name.slice(0, 18) ?? '-', tone: 'good' },
        { label: 'Slow / Zero Movers', value: String(slowCount), tone: slowCount > 0 ? 'watch' : 'neutral' }
      ],
      columns: [
        { key: 'name', label: 'Item' }, { key: 'brand', label: 'Brand' }, { key: 'category', label: 'Category' },
        { key: 'qty', label: 'Qty', align: 'right' }, { key: 'sales', label: 'Sales', align: 'right' }
      ],
      rows: arr.map(([id, v]) => makeRow(id, { name: v.name, brand: v.brand, category: v.category, qty: v.qty, sales: formatINR(v.sales) }, v.sales, v.name)),
      mainChart: makeBarChart('c_items', 'Top Items by Sales (₹)', arr.slice(0, 8).map(([, v]) => ({ label: v.name.slice(0, 10), value: v.sales }))),
      whatToDo: `${slowCount} item(s) had 0–1 units sold in this period.`
    });
  }

  if (reportId === 'rf_margin_owner_only') {
    const bySku = new Map<string, { name: string; sales: number; cost: number; margin: number }>();
    for (const b of activeBills) {
      for (const ln of b.lines) {
        const sku = skuMap.get(ln.skuId);
        const lineCost = mulMoney(sku?.purchasePrice ?? 0, ln.qty);
        const cur = bySku.get(ln.skuId) ?? { name: ln.skuName, sales: 0, cost: 0, margin: 0 };
        cur.sales = addMoney(cur.sales, ln.lineTotal);
        cur.cost = addMoney(cur.cost, lineCost);
        cur.margin = roundMoney(subMoney(cur.sales, cur.cost));
        bySku.set(ln.skuId, cur);
      }
    }
    const arr = Array.from(bySku.entries()).sort((a, b) => b[1].margin - a[1].margin);
    const totSales = sumMoney(arr.map(([, v]) => v.sales));
    const totCost = sumMoney(arr.map(([, v]) => v.cost));
    const totMargin = roundMoney(subMoney(totSales, totCost));
    const pct = totSales > 0 ? roundMoney((totMargin / totSales) * 100) : 0;
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [
        { label: 'Net Sales', value: formatINR(totSales), tone: 'info' },
        { label: 'Purchase Cost', value: formatINR(totCost), tone: 'neutral' },
        { label: 'Gross Profit', value: formatINR(totMargin), tone: totMargin >= 0 ? 'good' : 'bad' },
        { label: 'Margin %', value: `${pct}%`, tone: pct >= 12 ? 'good' : 'watch' }
      ],
      columns: [
        { key: 'name', label: 'Item' }, { key: 'sales', label: 'Sales', align: 'right' },
        { key: 'cost', label: 'Cost', align: 'right' }, { key: 'margin', label: 'Margin ₹', align: 'right' }, { key: 'pct', label: 'Margin %', align: 'right' }
      ],
      rows: arr.map(([id, v]) => makeRow(id, { name: v.name, sales: formatINR(v.sales), cost: formatINR(v.cost), margin: formatINR(v.margin), pct: `${v.sales > 0 ? roundMoney((v.margin / v.sales) * 100) : 0}%` }, v.margin, v.name)),
      mainChart: makeBarChart('c_margin', 'Gross Margin by Item (₹)', arr.slice(0, 8).map(([, v]) => ({ label: v.name.slice(0, 10), value: v.margin }))),
      whatToDo: `Overall shop gross margin is ${pct}% (${formatINR(totMargin)}).`
    });
  }

  if (reportId === 'rf_discounts_voids_returns') {
    const flagged = scopedBills.filter((b) => b.totalDiscountINR > 0 || b.status !== 'ACTIVE');
    const totalDisc = sumMoney(scopedBills.map((b) => b.totalDiscountINR));
    const voidCount = scopedBills.filter((b) => b.status === 'VOIDED').length;
    const retCount = scopedBills.filter((b) => b.status === 'RETURNED' || b.status === 'PARTIAL_RETURN').length;
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedBills.length,
      summaryCards: [
        { label: 'Total Discounts', value: formatINR(totalDisc), tone: 'watch' },
        { label: 'Voided Bills', value: String(voidCount), tone: voidCount > 0 ? 'bad' : 'good' },
        { label: 'Returns', value: String(retCount), tone: 'info' }
      ],
      columns: [
        { key: 'billNo', label: 'Bill #' }, { key: 'date', label: 'Date' },
        { key: 'status', label: 'Status' }, { key: 'disc', label: 'Discount', align: 'right' }, { key: 'reason', label: 'Reason / Manager' }
      ],
      rows: flagged.map((b) => makeRow(b.id, { billNo: b.billNumber, date: b.billDate, status: b.status, disc: formatINR(b.totalDiscountINR), reason: b.voidReason || b.voidedByManager || '-' }, b.grandTotal, b.billNumber)),
      whatToDo: 'All voided bills remain immutable in the register with manager PIN trail.'
    });
  }

  if (reportId === 'rf_offer_performance') {
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: ds.offers.length,
      summaryCards: [
        { label: 'Active Offers', value: String(ds.offers.filter((o) => o.active).length), tone: 'good' },
        { label: 'Partner Funded', value: String(ds.offers.filter((o) => o.costBearer !== 'SHOP').length), tone: 'info' }
      ],
      columns: [
        { key: 'name', label: 'Offer' }, { key: 'type', label: 'Type' },
        { key: 'overlap', label: 'Overlap' }, { key: 'bearer', label: 'Cost Bearer' }, { key: 'status', label: 'Status' }
      ],
      rows: ds.offers.map((o) => makeRow(o.id, { name: o.name, type: o.type, overlap: o.overlapRule, bearer: o.costBearer, status: o.active ? 'ACTIVE' : 'PAUSED' }, o.priority, o.name)),
      whatToDo: 'Track Distributor and Manufacturer borne offers separately to claim scheme reimbursements.'
    });
  }

  if (reportId === 'rf_customer_credit_ageing') {
    const owing = ds.khataCustomers.filter((c) => c.currentBalanceINR > 0);
    const totalDue = sumMoney(owing.map((c) => c.currentBalanceINR));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: ds.khataCustomers.length,
      summaryCards: [
        { label: rText(lang, 'Total Khata Due', 'कुल खाता बकाया'), value: formatINR(totalDue), tone: totalDue > 0 ? 'bad' : 'good' },
        { label: 'Customers Owing', value: String(owing.length), tone: 'watch' }
      ],
      columns: [
        { key: 'name', label: 'Customer' }, { key: 'mobile', label: 'Mobile' },
        { key: 'days', label: 'Overdue Days', align: 'right' }, { key: 'bucket', label: 'Ageing Bucket' }, { key: 'bal', label: 'Balance Due', align: 'right' }
      ],
      rows: owing.map((c) => {
        const d = c.oldestUnpaidDueDate ? Math.max(0, diffDaysIst(c.oldestUnpaidDueDate, today)) : 0;
        const bucket = d <= 15 ? '0–15d' : d <= 30 ? '16–30d' : d <= 60 ? '31–60d' : '60+d';
        return makeRow(c.id, { name: c.name, mobile: c.mobile, days: d, bucket, bal: formatINR(c.currentBalanceINR) }, c.currentBalanceINR, c.name);
      }),
      whatToDo: 'Use the "Who to Call Today" list to clear 31+ day overdue accounts first.'
    });
  }

  if (reportId === 'rf_supplier_dues') {
    const unpaid = scopedPurchases.filter((p) => p.balanceDueINR > 0);
    const totDue = sumMoney(unpaid.map((p) => p.balanceDueINR));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedPurchases.length,
      summaryCards: [{ label: 'Total Supplier Dues', value: formatINR(totDue), tone: totDue > 0 ? 'watch' : 'good' }, { label: 'Open Bills', value: String(unpaid.length), tone: 'info' }],
      columns: [{ key: 'sup', label: 'Supplier' }, { key: 'inv', label: 'Bill #' }, { key: 'due', label: 'Due Date' }, { key: 'bal', label: 'Balance Due', align: 'right' }],
      rows: unpaid.map((p) => makeRow(p.id, { sup: p.supplierName, inv: p.supplierInvoiceNo, due: p.dueDate, bal: formatINR(p.balanceDueINR) }, p.balanceDueINR, p.supplierName)),
      whatToDo: 'Debit notes for short/damaged items are already deducted from net payable.'
    });
  }

  if (reportId === 'rf_delivery_cod') {
    const totCod = sumMoney(scopedDeliveries.filter((d) => d.paymentMode === 'CASH').map((d) => d.collectedAmountINR));
    const pendingHandover = sumMoney(scopedDeliveries.filter((d) => d.paymentMode === 'CASH' && !d.handoverId).map((d) => d.collectedAmountINR));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedDeliveries.length,
      summaryCards: [
        { label: 'Deliveries', value: String(scopedDeliveries.length), tone: 'info' },
        { label: 'Cash COD', value: formatINR(totCod), tone: 'good' },
        { label: 'Pending Handover', value: formatINR(pendingHandover), tone: pendingHandover > 0 ? 'bad' : 'good' }
      ],
      columns: [
        { key: 'del', label: 'Delivery #' }, { key: 'boy', label: 'Delivery Boy' },
        { key: 'status', label: 'Status' }, { key: 'collected', label: 'Collected', align: 'right' }, { key: 'recon', label: 'Reconciliation' }
      ],
      rows: scopedDeliveries.map((d) => makeRow(d.id, { del: d.deliveryNumber, boy: d.assignedBoyName, status: d.status, collected: formatINR(d.collectedAmountINR), recon: d.reconciliationStatus }, d.collectedAmountINR, d.deliveryNumber)),
      whatToDo: 'Clear delivery-boy cash at Day Close so drawer cash reconciles to ₹0 variance.'
    });
  }

  if (reportId === 'rf_stock_ageing') {
    const ag = computeRetailStockAgeing({ products: ds.products, batches: scopedBatches, asOfDateIso: toDate });
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedBatches.length,
      summaryCards: [
        { label: '0–30d', value: formatINR(ag.bucketTotals['0_30'].valueINR), tone: 'good' },
        { label: '31–60d', value: formatINR(ag.bucketTotals['31_60'].valueINR), tone: 'info' },
        { label: '61–90d', value: formatINR(ag.bucketTotals['61_90'].valueINR), tone: 'watch' },
        { label: '90+ Dead Stock', value: formatINR(ag.bucketTotals['90_PLUS'].valueINR), tone: 'bad' }
      ],
      columns: [
        { key: 'sku', label: 'Item' }, { key: 'age', label: 'Age (Days)', align: 'right' },
        { key: 'bucket', label: 'Bucket' }, { key: 'val', label: 'Stock Value', align: 'right' }, { key: 'act', label: 'Suggested Action' }
      ],
      rows: ag.rows.map((r) => makeRow(r.batchId, { sku: r.skuName, age: r.ageDays, bucket: r.bucket, val: formatINR(r.stockValueINR), act: r.suggestedAction }, r.stockValueINR, r.skuName)),
      mainChart: makeBarChart('c_ageing', 'Stock Value by Ageing Bucket (₹)', [
        { label: '0-30d', value: ag.bucketTotals['0_30'].valueINR },
        { label: '31-60d', value: ag.bucketTotals['31_60'].valueINR },
        { label: '61-90d', value: ag.bucketTotals['61_90'].valueINR },
        { label: '90+d', value: ag.bucketTotals['90_PLUS'].valueINR }
      ]),
      whatToDo: 'Run clearance discounts or combos on 90+ day dead stock to free up cash.'
    });
  }

  if (reportId === 'rf_expiry_buckets') {
    const exp = computeRetailExpiryBuckets({ products: ds.products, batches: scopedBatches, asOfDateIso: toDate });
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedBatches.length,
      summaryCards: exp.slice(0, 4).map((b) => ({
        label: b.bucket.replace(/_/g, ' '),
        value: formatINR(b.totalValueINR),
        tone: b.bucket === 'EXPIRED' ? 'bad' : b.bucket === '0_30_DAYS' ? 'watch' : 'neutral'
      })),
      columns: [{ key: 'bucket', label: 'Expiry Bucket' }, { key: 'batches', label: 'Batches', align: 'right' }, { key: 'qty', label: 'Units', align: 'right' }, { key: 'val', label: 'Value', align: 'right' }],
      rows: exp.map((b) => makeRow(b.bucket, { bucket: b.labelEn, batches: b.batchCount, qty: b.totalQty, val: formatINR(b.totalValueINR) }, b.totalValueINR, b.labelEn)),
      whatToDo: 'Remove expired batches from shelf immediately and log supplier Expiry Returns.'
    });
  }

  if (reportId === 'rf_missed_sales') {
    const ms = analyzeRetailMissedSales(scopedMissed);
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: scopedMissed.length,
      summaryCards: [{ label: 'Unique Items Missed', value: String(ms.length), tone: 'watch' }, { label: 'Total Requests', value: String(scopedMissed.length), tone: 'info' }],
      columns: [{ key: 'item', label: 'Requested Item' }, { key: 'asks', label: 'Times Asked', align: 'right' }, { key: 'qty', label: 'Total Qty', align: 'right' }, { key: 'last', label: 'Last Asked' }],
      rows: ms.map((m) => makeRow(m.itemKey, { item: m.itemName, asks: m.askCount, qty: m.totalRequestedQty, last: m.lastAskedDate }, m.askCount, m.itemName)),
      whatToDo: 'Stock the top 5 most-requested missed items in your next supplier order.'
    });
  }

  if (reportId === 'rf_shop_comparison') {
    const map = new Map<string, { name: string; bills: number; sales: number }>();
    for (const o of ds.outlets.filter((x) => outletAllowed(x.id))) {
      map.set(o.id, { name: o.name, bills: 0, sales: 0 });
    }
    for (const b of activeBills) {
      const cur = map.get(b.outletId) ?? { name: outletNameMap.get(b.outletId) ?? b.outletId, bills: 0, sales: 0 };
      cur.bills += 1;
      cur.sales = addMoney(cur.sales, b.grandTotal);
      map.set(b.outletId, cur);
    }
    const arr = Array.from(map.entries()).sort((a, b) => b[1].sales - a[1].sales);
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [{ label: 'Outlets Compared', value: String(arr.length), tone: 'info' }, { label: 'Combined Sales', value: formatINR(sumMoney(arr.map(([, v]) => v.sales))), tone: 'good' }],
      columns: [{ key: 'shop', label: 'Outlet / Shop' }, { key: 'bills', label: 'Bills', align: 'right' }, { key: 'avg', label: 'Avg Ticket', align: 'right' }, { key: 'sales', label: 'Total Sales', align: 'right' }],
      rows: arr.map(([id, v]) => makeRow(id, { shop: v.name, bills: v.bills, avg: formatINR(v.bills > 0 ? roundMoney(v.sales / v.bills) : 0), sales: formatINR(v.sales) }, v.sales, v.name)),
      mainChart: makeBarChart('c_shops', 'Sales by Outlet (₹)', arr.map(([, v]) => ({ label: v.name.slice(0, 12), value: v.sales }))),
      whatToDo: 'Compare average ticket size and bills/day across outlets to spot best practices.'
    });
  }

  if (reportId === 'rf_b2c_gst_hsn') {
    const byRateHsn = new Map<string, { rate: number; hsn: string; qty: number; taxable: number; cgst: number; sgst: number; igst: number; total: number }>();
    for (const b of activeBills.filter((x) => x.gstStatus === 'REGULAR')) {
      for (const ln of b.lines) {
        const key = `${ln.gstRate}%|${ln.hsnCode}`;
        const cur = byRateHsn.get(key) ?? { rate: ln.gstRate, hsn: ln.hsnCode, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
        cur.qty = roundMoney(cur.qty + ln.qty);
        cur.taxable = addMoney(cur.taxable, ln.taxableValue);
        cur.cgst = addMoney(cur.cgst, ln.cgstAmount);
        cur.sgst = addMoney(cur.sgst, ln.sgstAmount);
        cur.igst = addMoney(cur.igst, ln.igstAmount);
        cur.total = addMoney(cur.total, ln.lineTotal);
        byRateHsn.set(key, cur);
      }
    }
    const rowsArr = Array.from(byRateHsn.entries()).sort((a, b) => a[1].rate - b[1].rate || a[1].hsn.localeCompare(b[1].hsn));
    const totTaxable = sumMoney(rowsArr.map(([, v]) => v.taxable));
    const totGst = sumMoney(rowsArr.map(([, v]) => addMoney(addMoney(v.cgst, v.sgst), v.igst)));
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
      summaryCards: [
        { label: 'B2C Taxable', value: formatINR(totTaxable), tone: 'info' },
        { label: 'Output GST', value: formatINR(totGst), tone: 'good' },
        { label: 'Rate × HSN Groups', value: String(rowsArr.length), tone: 'neutral' }
      ],
      columns: [
        { key: 'rate', label: 'GST %' }, { key: 'hsn', label: 'HSN' }, { key: 'qty', label: 'Qty', align: 'right' },
        { key: 'taxable', label: 'Taxable', align: 'right' }, { key: 'cgst', label: 'CGST', align: 'right' },
        { key: 'sgst', label: 'SGST', align: 'right' }, { key: 'total', label: 'Total', align: 'right' }
      ],
      rows: rowsArr.map(([k, v]) => makeRow(k, { rate: `${v.rate}%`, hsn: v.hsn, qty: v.qty, taxable: formatINR(v.taxable), cgst: formatINR(v.cgst), sgst: formatINR(v.sgst), total: formatINR(v.total) }, v.total, `${v.rate}% ${v.hsn}`)),
      whatToDo: 'Ready for GSTR-1 Table 7 (B2C Others) & Table 12 (HSN Summary) review.'
    });
  }

  if (reportId === 'rf_composition_filing') {
    const compBills = activeBills.filter((b) => b.gstStatus === 'COMPOSITION' || b.documentType === 'BILL_OF_SUPPLY');
    const turnover = sumMoney(compBills.map((b) => b.grandTotal));
    const estCompTax = roundMoney(turnover * 0.01);
    return makeReportShell({
      meta, lang, fromDate, toDate, outletLabel, recordsUsed: compBills.length,
      summaryCards: [
        { label: 'Bill of Supply Count', value: String(compBills.length), tone: 'info' },
        { label: 'Composition Turnover', value: formatINR(turnover), tone: 'good' },
        { label: 'Est. 1% Comp. Tax', value: formatINR(estCompTax), tone: 'watch' }
      ],
      columns: [{ key: 'date', label: 'Date' }, { key: 'billNo', label: 'Bill of Supply #' }, { key: 'cust', label: 'Customer' }, { key: 'amt', label: 'Turnover', align: 'right' }],
      rows: compBills.map((b) => makeRow(b.id, { date: b.billDate, billNo: b.billNumber, cust: b.customerName, amt: formatINR(b.grandTotal) }, b.grandTotal, b.billNumber)),
      whatToDo: 'No GST is collected from customers on Composition Bills of Supply (CMP-08 review export).'
    });
  }

  const totalSales = sumMoney(activeBills.map((b) => b.grandTotal));
  const khataDue = sumMoney(ds.khataCustomers.map((c) => c.currentBalanceINR));
  const expSummary = computeRetailExpiryBuckets({ products: ds.products, batches: scopedBatches, asOfDateIso: toDate });
  const nearExpVal = addMoney(
    expSummary.find((e) => e.bucket === 'EXPIRED')?.totalValueINR ?? 0,
    expSummary.find((e) => e.bucket === '0_30_DAYS')?.totalValueINR ?? 0
  );
  return makeReportShell({
    meta, lang, fromDate, toDate, outletLabel, recordsUsed: activeBills.length,
    summaryCards: [
      { label: 'Sales', value: formatINR(totalSales), tone: 'good' },
      { label: 'Bills', value: String(activeBills.length), tone: 'info' },
      { label: rText(lang, 'Khata Dues', 'खाता बकाया'), value: formatINR(khataDue), tone: khataDue > 0 ? 'watch' : 'good' },
      { label: 'Expired / <30d', value: formatINR(nearExpVal), tone: nearExpVal > 0 ? 'bad' : 'good' }
    ],
    columns: [{ key: 'metric', label: 'Morning Check' }, { key: 'value', label: 'Status / Figure', align: 'right' }],
    rows: [
      makeRow('r1', { metric: 'Active Counter Bills', value: `${activeBills.length} (${formatINR(totalSales)})` }, totalSales, 'Sales'),
      makeRow('r2', { metric: rText(lang, 'Customer Credit (Khata) Pending', 'ग्राहक उधार (खाता) बकाया'), value: formatINR(khataDue) }, khataDue, rText(lang, 'Khata', 'खाता')),
      makeRow('r3', { metric: 'Near-Expiry / Expired Stock', value: formatINR(nearExpVal) }, nearExpVal, 'Expiry'),
      makeRow('r4', { metric: 'Missed Sales Requests Logged', value: String(scopedMissed.length) }, scopedMissed.length, 'Missed')
    ],
    whatToDo: 'Share this Morning Brief to your WhatsApp in 1 tap.'
  });
}
