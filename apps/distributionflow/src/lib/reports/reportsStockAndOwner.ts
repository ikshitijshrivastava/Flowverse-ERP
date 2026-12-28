import { AppLanguage } from '../../types/domain';
import { formatINR } from '../indianFormat';
import { round2 } from '../gstEngine';
import { EXCEPTION_META } from '../exceptionEngine';
import { calculateClaimAgeing } from '../fieldForceEngine';
import {
  applyRowSort,
  biText,
  ChartDatum,
  collapseTop10WithOthers,
  ComputedReport,
  diffDaysIso,
  isDateInRange,
  ReportDataset,
  ReportFilters,
  ReportId,
  ReportTableRow,
  resolveReferenceDate
} from './reportTypes';

export function computeStockAndOwnerReport(
  reportId: ReportId,
  dataset: ReportDataset,
  filters: ReportFilters,
  lang: AppLanguage
): ComputedReport | null {
  const refDate = resolveReferenceDate(dataset, filters);
  const skuMap = new Map(dataset.products.map((p) => [p.id, p]));
  const principalMap = new Map(dataset.principals.map((p) => [p.id, p]));
  const filteredProducts = dataset.products.filter((p) => filters.category === 'ALL' || p.category === filters.category);
  const filteredSkuIds = new Set(filteredProducts.map((p) => p.id));

  // ===== 23. STOCK STATUS AND DAYS OF COVER =====
  if (reportId === 'stock_days_of_cover') {
    const soldQtyBySku = new Map<string, number>();
    for (const inv of dataset.invoices) {
      if (inv.status === 'CANCELLED') continue;
      for (const ln of inv.lines) {
        soldQtyBySku.set(ln.skuId, (soldQtyBySku.get(ln.skuId) ?? 0) + ln.qty);
      }
    }
    const stockBySku = new Map<string, number>();
    for (const b of dataset.batches) {
      stockBySku.set(b.skuId, (stockBySku.get(b.skuId) ?? 0) + b.qtyAvailable);
    }

    const rows: ReportTableRow[] = filteredProducts.map((p) => {
      const onHand = stockBySku.get(p.id) ?? 0;
      const sold30 = soldQtyBySku.get(p.id) ?? 0;
      const dailyRunRate = sold30 > 0 ? sold30 / 30 : Math.max(0.5, p.reorderLevel / 10);
      const coverDays = onHand <= 0 ? 0 : Math.min(180, round2(onHand / dailyRunRate));
      const tone = onHand <= 0 ? 'bad' : onHand <= p.reorderLevel || coverDays < 7 ? 'bad' : coverDays < 15 ? 'watch' : 'good';
      return {
        id: p.id,
        drillKey: p.id,
        sortValue: coverDays,
        sortLabel: p.name,
        tone,
        cells: {
          product: p.name,
          rack: p.rackLocation ?? '—',
          onHand,
          reorderLevel: p.reorderLevel,
          coverDays: `${coverDays}d`,
          status: onHand <= 0 ? biText(lang, 'Zero / Negative', '0 / Negative') : onHand <= p.reorderLevel ? biText(lang, 'Reorder Now', 'तुरंत ऑर्डर करें') : biText(lang, 'Healthy', 'ठीक है')
        }
      };
    });

    const lowestFirst = [...rows].sort((a, b) => a.sortValue - b.sortValue);
    const barData: ChartDatum[] = collapseTop10WithOthers(
      lowestFirst.map((r) => ({
        id: r.id,
        label: String(r.cells.product),
        value: r.sortValue,
        valueLabel: `${r.sortValue}d`,
        tone: r.tone,
        drillKey: r.drillKey
      })),
      lang,
      10
    );

    const zeroOrNeg = rows.filter((r) => Number(r.cells.onHand) <= 0).length;
    const lowStock = rows.filter((r) => Number(r.cells.onHand) > 0 && Number(r.cells.onHand) <= Number(r.cells.reorderLevel)).length;

    return {
      id: 'stock_days_of_cover',
      number: 23,
      categoryId: 'STOCK_SUPPLY',
      title: biText(lang, 'Stock Status & Days of Cover', 'Stock स्थिति और Days of Cover'),
      subtitle: biText(lang, 'Estimated days of stock per item with red alert line at 7-day reorder threshold', 'हर आइटम का Stock कितने दिन चलेगा (7 दिन की लाल रेखा के साथ)'),
      summaryCards: [
        { label: biText(lang, 'Zero / Negative SKUs', '0 / Negative SKUs'), value: String(zeroOrNeg), tone: zeroOrNeg > 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Below Reorder', 'Reorder से नीचे'), value: String(lowStock), tone: lowStock > 0 ? 'watch' : 'good' },
        { label: biText(lang, 'Total SKUs', 'कुल SKUs'), value: String(rows.length), tone: 'info' }
      ],
      mainChart: {
        id: 'stock-cover-bar',
        type: 'bar',
        title: biText(lang, 'Days of Cover per Item (Red Line = 7d Reorder)', 'हर आइटम के Days of Cover (लाल रेखा = 7 दिन)'),
        unit: 'DAYS',
        referenceLineValue: 7,
        referenceLineLabel: biText(lang, 'Reorder Line (7d)', 'Reorder (7 दिन)'),
        data: barData
      },
      columns: [
        { key: 'product', label: biText(lang, 'Item', 'आइटम') },
        { key: 'rack', label: biText(lang, 'Rack', 'Rack') },
        { key: 'onHand', label: biText(lang, 'On Hand', 'मौजूदा Stock'), align: 'right' },
        { key: 'reorderLevel', label: biText(lang, 'Reorder', 'Reorder'), align: 'right' },
        { key: 'coverDays', label: biText(lang, 'Cover', 'दिन चलेंगे'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: applyRowSort(rows, filters.sortBy === 'VALUE_DESC' ? 'VALUE_ASC' : filters.sortBy),
      whatToDo: zeroOrNeg > 0
        ? biText(lang, `Raise a Purchase Order immediately for the ${zeroOrNeg} zero/negative stock item(s) to avoid lost sales.`, `इन ${zeroOrNeg} ज़ीरो/निगेटिव Stock आइटम्स का तुरंत Purchase Order बनाएँ।`)
        : biText(lang, 'Stock cover looks healthy across your catalog.', 'पूरे कैटलॉग में Stock कवर अच्छा है।'),
      howCalculated: biText(
        lang,
        'Days of Cover = Current Batch Qty ÷ Daily Sales Rate (30-day average, or Reorder Level ÷ 10 baseline when newly stocked). Red threshold line sits at 7 days.',
        'Days of Cover = मौजूदा Stock ÷ दैनिक औसत बिक्री। 7 दिन पर लाल Reorder रेखा दिखाई गई है।'
      ),
      emptyStateMessage: biText(lang, 'No products or stock batches in this category.', 'इस श्रेणी में कोई Stock Batch नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Add Stock in Purchase / Inventory →', 'Purchase / Stock में माल जोड़ें →'),
      emptyStateTargetTab: 'inventory',
      hasData: rows.length > 0
    };
  }

  // ===== 24. EXPIRY AND NEAR-EXPIRY =====
  if (reportId === 'expiry_near_expiry') {
    let valLt1 = 0; let val1to3 = 0; let val3to6 = 0; let valSafe = 0;
    const rows: ReportTableRow[] = [];

    for (const b of dataset.batches) {
      if (!filteredSkuIds.has(b.skuId) || b.qtyAvailable <= 0) continue;
      const sku = skuMap.get(b.skuId);
      const daysLeft = diffDaysIso(refDate, b.expiryDate);
      const val = round2(b.qtyAvailable * (b.purchasePrice || sku?.purchasePrice || 0));

      let bucket = '6+m';
      let tone: ReportTableRow['tone'] = 'good';
      if (daysLeft <= 30) { bucket = '<1m'; valLt1 = round2(valLt1 + val); tone = 'bad'; }
      else if (daysLeft <= 90) { bucket = '1–3m'; val1to3 = round2(val1to3 + val); tone = 'watch'; }
      else if (daysLeft <= 180) { bucket = '3–6m'; val3to6 = round2(val3to6 + val); tone = 'info'; }
      else { valSafe = round2(valSafe + val); }

      if (daysLeft <= 180) {
        rows.push({
          id: b.id,
          drillKey: bucket,
          sortValue: daysLeft,
          sortLabel: sku?.name ?? b.skuId,
          tone,
          cells: {
            product: sku?.name ?? b.skuId,
            batch: b.batchNumber,
            rack: b.rackLocation ?? sku?.rackLocation ?? '—',
            expiry: b.expiryDate,
            bucket,
            qty: b.qtyAvailable,
            value: formatINR(val)
          }
        });
      }
    }

    const totalNear = round2(valLt1 + val1to3 + val3to6);
    const stackedBar: ChartDatum[] = totalNear > 0 ? [
      {
        id: 'near-expiry-stack',
        label: biText(lang, 'Near-Expiry Value', 'जल्दी Expire Stock'),
        value: totalNear,
        valueLabel: formatINR(totalNear),
        tone: valLt1 > 0 ? 'bad' : val1to3 > 0 ? 'watch' : 'good',
        drillKey: '<1m',
        segments: [
          { key: '<1m', label: '<1m', value: valLt1, tone: 'bad', patternIndex: 0 },
          { key: '1–3m', label: '1–3m', value: val1to3, tone: 'watch', patternIndex: 1 },
          { key: '3–6m', label: '3–6m', value: val3to6, tone: 'info', patternIndex: 2 }
        ]
      }
    ] : [];

    return {
      id: 'expiry_near_expiry',
      number: 24,
      categoryId: 'STOCK_SUPPLY',
      title: biText(lang, 'Expiry & Near-Expiry Stock', 'Expiry और जल्दी Expire होने वाला Stock'),
      subtitle: biText(lang, 'Stock value expiring in <1, 1–3, and 3–6 months with FEFO batch list', '<1, 1–3 और 3–6 महीने में Expire होने वाले Stock का मूल्य और Batch सूची'),
      summaryCards: [
        { label: '<1m (Critical)', value: formatINR(valLt1), tone: valLt1 > 0 ? 'bad' : 'good' },
        { label: '1–3m (Watch)', value: formatINR(val1to3), tone: val1to3 > 0 ? 'watch' : 'good' },
        { label: '3–6m (Plan)', value: formatINR(val3to6), tone: 'info' },
        { label: biText(lang, '6+m Safe Stock', '6+ माह सुरक्षित'), value: formatINR(valSafe), tone: 'good' }
      ],
      mainChart: {
        id: 'expiry-stacked-bar',
        type: 'bar',
        stacked: true,
        title: biText(lang, 'Stock Value by Months-to-Expiry (₹)', 'Expiry माह के अनुसार Stock वैल्यू (₹)'),
        unit: 'INR',
        data: stackedBar
      },
      columns: [
        { key: 'product', label: biText(lang, 'Product', 'आइटम') },
        { key: 'batch', label: biText(lang, 'Batch #', 'Batch नं.') },
        { key: 'rack', label: biText(lang, 'Rack', 'Rack') },
        { key: 'expiry', label: biText(lang, 'Expiry', 'Expiry') },
        { key: 'bucket', label: biText(lang, 'Bucket', 'अवधि') },
        { key: 'qty', label: biText(lang, 'Qty', 'Qty'), align: 'right' },
        { key: 'value', label: biText(lang, 'Value ₹', 'मूल्य ₹'), align: 'right' }
      ],
      rows: applyRowSort(rows, 'VALUE_ASC'),
      whatToDo: valLt1 + val1to3 > 0
        ? biText(lang, 'Push 1–3m batches on priority FEFO billing and initiate principal expiry return for <1m stock.', '1–3 महीने वाले बैच प्राथमिकता से बेचें और <1 महीने वाले Stock की Expiry वापसी डालें।')
        : biText(lang, 'No critical near-expiry risk within 90 days!', 'अगले 90 दिन में कोई बड़ा Expiry खतरा नहीं है!'),
      howCalculated: biText(
        lang,
        'Months-to-Expiry = (Batch Expiry Date − Reference Date) in days: ≤30d (<1m), 31–90d (1–3m), 91–180d (3–6m). Value = Qty × Purchase Cost.',
        'शेष दिन = Batch Expiry − आज की तारीख (≤30 दिन = <1m, 31–90 = 1–3m, 91–180 = 3–6m)। मूल्य = Qty × खरीद रेट।'
      ),
      emptyStateMessage: biText(lang, 'No batches expiring within the next 6 months.', 'अगले 6 महीने में कोई Batch Expire नहीं हो रहा है।'),
      emptyStateActionLabel: biText(lang, 'Inspect FEFO Batches in Stock →', 'Stock में FEFO Batches देखें →'),
      emptyStateTargetTab: 'inventory',
      hasData: rows.length > 0 || valSafe > 0
    };
  }

  // ===== 25. FILL RATE AND DELIVERY PERFORMANCE =====
  if (reportId === 'fill_rate_delivery') {
    const delivs = dataset.deliveries;
    let delivered = 0; let partial = 0; let returned = 0; let damaged = 0;

    const rows: ReportTableRow[] = delivs.map((d) => {
      const reasonLower = (d.failureReason ?? '').toLowerCase();
      let bucket = 'Delivered';
      let tone: ReportTableRow['tone'] = 'good';
      if (d.status === 'DELIVERED') { delivered += 1; bucket = biText(lang, 'Delivered', 'डिलीवर हुआ'); tone = 'good'; }
      else if (d.status === 'PARTIAL') { partial += 1; bucket = biText(lang, 'Partial', 'आंशिक (Partial)'); tone = 'watch'; }
      else if (reasonLower.includes('damag')) { damaged += 1; bucket = biText(lang, 'Damaged', 'टूटा (Damaged)'); tone = 'bad'; }
      else { returned += 1; bucket = biText(lang, 'Returned / Failed', 'वापसी / Failed'); tone = 'bad'; }

      return {
        id: d.id,
        drillKey: bucket,
        sortValue: d.invoiceAmount,
        sortLabel: d.retailerName,
        tone,
        cells: {
          invoiceNo: d.invoiceNumber,
          retailer: d.retailerName,
          route: d.routeName,
          driver: d.assignedTo,
          status: bucket,
          amount: formatINR(d.invoiceAmount)
        }
      };
    });

    const totalDel = delivs.length;
    const fillRatePct = totalDel > 0 ? round2(((delivered + partial * 0.5) / totalDel) * 100) : 0;

    const gaugeData: ChartDatum[] = totalDel > 0 ? [
      {
        id: 'fill-rate',
        label: biText(lang, 'Delivery Fill Rate', 'डिलीवरी Fill Rate'),
        value: fillRatePct,
        maxValue: 100,
        valueLabel: `${fillRatePct}%`,
        statusTag: fillRatePct >= 85 ? biText(lang, 'Good', 'अच्छा') : fillRatePct >= 65 ? biText(lang, 'Watch', 'ध्यान दें') : biText(lang, 'Low', 'कम'),
        tone: fillRatePct >= 85 ? 'good' : fillRatePct >= 65 ? 'watch' : 'bad',
        drillKey: biText(lang, 'Delivered', 'डिलीवर हुआ')
      }
    ] : [];

    const donutData: ChartDatum[] = [
      { id: 'del', label: biText(lang, 'Delivered', 'डिलीवर हुआ'), value: delivered, tone: 'good' as const, drillKey: biText(lang, 'Delivered', 'डिलीवर हुआ') },
      { id: 'part', label: biText(lang, 'Partial', 'आंशिक (Partial)'), value: partial, tone: 'watch' as const, drillKey: biText(lang, 'Partial', 'आंशिक (Partial)') },
      { id: 'ret', label: biText(lang, 'Returned / Failed', 'वापसी / Failed'), value: returned, tone: 'bad' as const, drillKey: biText(lang, 'Returned / Failed', 'वापसी / Failed') },
      { id: 'dmg', label: biText(lang, 'Damaged', 'टूटा (Damaged)'), value: damaged, tone: 'bad' as const, drillKey: biText(lang, 'Damaged', 'टूटा (Damaged)') }
    ].filter((d) => d.value > 0);

    return {
      id: 'fill_rate_delivery',
      number: 25,
      categoryId: 'STOCK_SUPPLY',
      title: biText(lang, 'Fill Rate & Delivery Performance', 'Fill Rate और डिलीवरी प्रदर्शन'),
      subtitle: biText(lang, 'Order fill-rate gauge & breakdown of delivered, partial, returned & damaged stops', 'Fill Rate गेज और डिलीवर, आंशिक, वापसी व टूटे माल का बंटवारा'),
      summaryCards: [
        { label: biText(lang, 'Fill Rate %', 'Fill Rate %'), value: `${fillRatePct}%`, tone: fillRatePct >= 85 ? 'good' : fillRatePct >= 65 ? 'watch' : 'bad' },
        { label: biText(lang, 'Delivered', 'डिलीवर'), value: String(delivered), tone: 'good' },
        { label: biText(lang, 'Partial / Issues', 'आंशिक / वापसी'), value: String(partial + returned + damaged), tone: partial + returned + damaged > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'fill-rate-gauge',
        type: 'progress_gauge',
        gaugeMode: true,
        title: biText(lang, 'Delivery Fill Rate Gauge (%)', 'डिलीवरी Fill Rate गेज (%)'),
        unit: 'PCT',
        data: gaugeData
      },
      secondaryChart: {
        id: 'delivery-status-donut',
        type: 'donut',
        title: biText(lang, 'Delivery Outcomes', 'डिलीवरी परिणाम'),
        unit: 'COUNT',
        data: donutData
      },
      columns: [
        { key: 'invoiceNo', label: biText(lang, 'Invoice #', 'Bill नं.') },
        { key: 'retailer', label: biText(lang, 'Retailer', 'ग्राहक') },
        { key: 'route', label: biText(lang, 'Van Route', 'वैन रूट') },
        { key: 'driver', label: biText(lang, 'Driver', 'ड्राइवर') },
        { key: 'status', label: biText(lang, 'Outcome', 'परिणाम') },
        { key: 'amount', label: biText(lang, 'Amount', 'रकम'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Print the Van Load Pick Sheet before dispatch so partial loads and transit carton damages drop to zero.',
        'वैन निकलने से पहले Van Load Pick Sheet प्रिंट करें ताकि कम माल और टूटे कार्टन की समस्या खत्म हो।'
      ),
      howCalculated: biText(
        lang,
        'Fill Rate % = ((Delivered + 0.5 × Partial) ÷ Total Dispatched Deliveries) × 100. Failed drops mentioning damage are grouped under Damaged.',
        'Fill Rate % = ((पूर्ण डिलीवरी + 0.5 × आंशिक) ÷ कुल डिस्पैच) × 100।'
      ),
      emptyStateMessage: biText(lang, 'No delivery van assignments dispatched yet.', 'अभी कोई वैन डिलीवरी डिस्पैच नहीं हुई है।'),
      emptyStateActionLabel: biText(lang, 'Dispatch Deliveries in Delivery & POD →', 'Delivery & POD में डिस्पैच करें →'),
      emptyStateTargetTab: 'delivery',
      hasData: totalDel > 0
    };
  }

  // ===== 26. PURCHASE VS SALES =====
  if (reportId === 'purchase_vs_sales') {
    const byMonth = new Map<string, { sales: number; purchases: number }>();
    for (const inv of dataset.invoices) {
      if (inv.status === 'CANCELLED' || !isDateInRange(inv.invoiceDate, filters.fromDate, filters.toDate)) continue;
      const m = inv.invoiceDate.slice(0, 7);
      const cur = byMonth.get(m) ?? { sales: 0, purchases: 0 };
      cur.sales = round2(cur.sales + inv.grandTotal);
      byMonth.set(m, cur);
    }
    const bySupplier = new Map<string, { name: string; amount: number }>();
    for (const pi of dataset.purchaseInvoices) {
      if (!isDateInRange(pi.invoiceDate, filters.fromDate, filters.toDate)) continue;
      const m = pi.invoiceDate.slice(0, 7);
      const cur = byMonth.get(m) ?? { sales: 0, purchases: 0 };
      cur.purchases = round2(cur.purchases + pi.grandTotal);
      byMonth.set(m, cur);

      const sup = bySupplier.get(pi.principalId) ?? { name: pi.principalName, amount: 0 };
      sup.amount = round2(sup.amount + pi.grandTotal);
      bySupplier.set(pi.principalId, sup);
    }

    const lineData: ChartDatum[] = Array.from(byMonth.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([m, v]) => ({
        id: m,
        label: m,
        value: v.sales,
        secondaryValue: v.purchases,
        valueLabel: formatINR(v.sales),
        drillKey: m,
        detailText: `${m}: Sales ${formatINR(v.sales)} vs Purchase ${formatINR(v.purchases)}`
      }));

    const supplierBars: ChartDatum[] = Array.from(bySupplier.entries()).map(([pid, s]) => ({
      id: pid,
      label: s.name,
      value: s.amount,
      valueLabel: formatINR(s.amount),
      tone: 'info',
      drillKey: pid
    }));

    // Pending GRN list (Purchase Orders not yet RECEIVED or CANCELLED)
    const pendingPos = dataset.purchaseOrders.filter((po) => po.status === 'ORDERED' || po.status === 'DRAFT');
    const rows: ReportTableRow[] = pendingPos.map((po) => ({
      id: po.id,
      drillKey: po.principalId,
      sortValue: po.totalAmount,
      sortLabel: po.poNumber,
      tone: 'watch',
      cells: {
        poNo: po.poNumber,
        supplier: principalMap.get(po.principalId)?.name ?? po.principalId,
        orderDate: po.orderDate,
        lines: po.lines.length,
        amount: formatINR(po.totalAmount),
        status: po.status
      }
    }));

    const totSales = round2(Array.from(byMonth.values()).reduce((s, v) => s + v.sales, 0));
    const totPurch = round2(Array.from(byMonth.values()).reduce((s, v) => s + v.purchases, 0));

    return {
      id: 'purchase_vs_sales',
      number: 26,
      categoryId: 'STOCK_SUPPLY',
      title: biText(lang, 'Purchase vs Sales & Pending GRNs', 'खरीद बनाम बिक्री और बकाया GRN'),
      subtitle: biText(lang, 'Monthly purchases vs sales line, supplier-wise purchases & pending GRN orders', 'महीने के अनुसार खरीद बनाम बिक्री, सप्लायर खरीद और पेंडिंग GRN'),
      summaryCards: [
        { label: biText(lang, 'Total Sales', 'कुल बिक्री'), value: formatINR(totSales), tone: 'good' },
        { label: biText(lang, 'Total Purchases', 'कुल खरीद'), value: formatINR(totPurch), tone: 'info' },
        { label: biText(lang, 'Pending GRN POs', 'पेंडिंग GRN POs'), value: String(pendingPos.length), tone: pendingPos.length > 0 ? 'watch' : 'good' }
      ],
      mainChart: {
        id: 'purchase-vs-sales-line',
        type: 'line',
        title: biText(lang, 'Monthly Sales vs Purchases (₹)', 'मासिक बिक्री बनाम खरीद (₹)'),
        unit: 'INR',
        seriesLabels: [biText(lang, 'Sales', 'बिक्री'), biText(lang, 'Purchases', 'खरीद')],
        data: lineData
      },
      secondaryChart: {
        id: 'supplier-purchases-bar',
        type: 'bar',
        title: biText(lang, 'Supplier-Wise Purchases (₹)', 'सप्लायर के अनुसार खरीद (₹)'),
        unit: 'INR',
        data: supplierBars
      },
      columns: [
        { key: 'poNo', label: biText(lang, 'Pending PO #', 'पेंडिंग PO नं.') },
        { key: 'supplier', label: biText(lang, 'Supplier', 'सप्लायर') },
        { key: 'orderDate', label: biText(lang, 'Order Date', 'तारीख') },
        { key: 'lines', label: biText(lang, 'Items', 'आइटम'), align: 'right' },
        { key: 'amount', label: biText(lang, 'PO Value', 'रकम'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: pendingPos.length > 0
        ? biText(lang, `Receive GRN for ${pendingPos.length} pending PO(s) as soon as the truck arrives so stock stays live.`, `माल आते ही इन ${pendingPos.length} पेंडिंग PO की GRN एंट्री करें ताकि Stock तुरंत अपडेट हो।`)
        : biText(lang, 'All purchase orders received cleanly — monitor sales-to-purchase ratio monthly.', 'सभी PO रिसीव हो चुके हैं — हर महीने बिक्री व खरीद का संतुलन देखें।'),
      howCalculated: biText(
        lang,
        'Monthly Sales = sum of active GST invoices. Monthly Purchases = sum of supplier purchase invoices. Table lists open POs awaiting GRN receipt.',
        'मासिक बिक्री = सक्रिय GST Bills। मासिक खरीद = Supplier Purchase Bills। नीचे की सूची में पेंडिंग GRN POs हैं।'
      ),
      emptyStateMessage: biText(lang, 'No purchase or sales bills recorded in this period.', 'इस अवधि में कोई खरीद या बिक्री बिल नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Record Purchase / GRN →', 'Purchase & GRN खोलें →'),
      emptyStateTargetTab: 'procurement',
      hasData: lineData.length > 0 || rows.length > 0
    };
  }

  // ===== 27. STOCK COUNT VARIANCE =====
  if (reportId === 'stock_count_variance') {
    const byRack = new Map<string, { val: number; units: number }>();
    const rows: ReportTableRow[] = [];

    for (const adj of dataset.stockAdjustments) {
      if (!isDateInRange(adj.requestedAt.slice(0, 10), filters.fromDate, filters.toDate)) continue;
      for (const v of adj.variances) {
        const sku = skuMap.get(v.skuId);
        if (filters.category !== 'ALL' && sku?.category !== filters.category) continue;
        const rack = sku?.rackLocation || sku?.category || 'General';
        const cur = byRack.get(rack) ?? { val: 0, units: 0 };
        cur.val = round2(cur.val + v.varianceValueINR);
        cur.units += v.varianceQty;
        byRack.set(rack, cur);

        rows.push({
          id: `${adj.id}_${v.batchId}`,
          drillKey: rack,
          sortValue: Math.abs(v.varianceValueINR),
          sortLabel: v.skuName,
          tone: v.varianceValueINR < 0 ? 'bad' : v.varianceValueINR > 0 ? 'good' : 'neutral',
          cells: {
            rack,
            product: v.skuName,
            batch: v.batchNumber,
            systemQty: v.systemQty,
            physicalQty: v.physicalQty,
            varianceQty: v.varianceQty > 0 ? `+${v.varianceQty}` : String(v.varianceQty),
            varianceVal: formatINR(v.varianceValueINR)
          }
        });
      }
    }

    const barData: ChartDatum[] = Array.from(byRack.entries()).map(([rack, info]) => ({
      id: rack,
      label: rack,
      value: Math.abs(info.val),
      valueLabel: `${info.val >= 0 ? '+' : '-'}${formatINR(Math.abs(info.val))}`,
      tone: info.val < 0 ? 'bad' : 'good',
      drillKey: rack
    }));

    const netVar = round2(Array.from(byRack.values()).reduce((s, x) => s + x.val, 0));

    return {
      id: 'stock_count_variance',
      number: 27,
      categoryId: 'STOCK_SUPPLY',
      title: biText(lang, 'Stock Count Variance (by Rack)', 'Stock गिनती का अंतर (Rack के अनुसार)'),
      subtitle: biText(lang, 'Shortage and excess variance value by godown rack or category', 'गोदाम के हर Rack में कम या ज़्यादा मिले Stock का मूल्य'),
      summaryCards: [
        { label: biText(lang, 'Net Variance ₹', 'कुल अंतर ₹'), value: `${netVar >= 0 ? '+' : '-'}${formatINR(Math.abs(netVar))}`, tone: netVar < 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Racks Audited', 'चेक किए Racks'), value: String(byRack.size), tone: 'info' },
        { label: biText(lang, 'Variance Lines', 'अंतर वाले आइटम'), value: String(rows.length), tone: 'watch' }
      ],
      mainChart: {
        id: 'stock-variance-bar',
        type: 'bar',
        title: biText(lang, 'Variance Value by Rack (₹)', 'हर Rack का Stock अंतर (₹)'),
        unit: 'INR',
        data: barData
      },
      columns: [
        { key: 'rack', label: biText(lang, 'Rack', 'Rack') },
        { key: 'product', label: biText(lang, 'Item', 'आइटम') },
        { key: 'batch', label: biText(lang, 'Batch', 'Batch') },
        { key: 'systemQty', label: biText(lang, 'System', 'सिस्टम'), align: 'right' },
        { key: 'physicalQty', label: biText(lang, 'Physical', 'असली'), align: 'right' },
        { key: 'varianceQty', label: biText(lang, 'Diff', 'अंतर'), align: 'right' },
        { key: 'varianceVal', label: biText(lang, 'Value ₹', 'रकम ₹'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: netVar < 0
        ? biText(lang, 'Inspect racks with negative shortage immediately — verify unbilled counter dispatches or broken cartons.', 'जिन Racks में Stock कम मिला है, वहाँ बिना बिल निकले माल या टूटे कार्टन की तुरंत जाँच करें।')
        : biText(lang, 'Stock count variance is under control — continue weekly rack counts.', 'Stock गिनती नियंत्रण में है — साप्ताहिक Rack गिनती जारी रखें।'),
      howCalculated: biText(
        lang,
        'Variance Qty = Physical Count − System Qty. Variance Value ₹ = Variance Qty × Batch Unit Cost, grouped by Rack Location.',
        'अंतर Qty = असली गिनती − सिस्टम Qty। अंतर मूल्य = अंतर Qty × खरीद रेट (Rack के अनुसार)।'
      ),
      emptyStateMessage: biText(lang, 'No physical stock count adjustments recorded yet.', 'अभी कोई Physical Stock गिनती दर्ज नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Start Rack Count in Stock Audit →', 'Stock Audit में Rack गिनती शुरू करें →'),
      emptyStateTargetTab: 'stockAudit',
      hasData: rows.length > 0
    };
  }

  // ===== 28. OWNER MORNING BRIEF =====
  if (reportId === 'owner_morning_brief') {
    const sortedInvs = [...dataset.invoices].filter((i) => i.status !== 'CANCELLED').sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));
    const latestSalesDate = sortedInvs[0]?.invoiceDate ?? refDate;
    const yestSales = round2(sortedInvs.filter((i) => i.invoiceDate === latestSalesDate).reduce((s, i) => s + i.grandTotal, 0));
    const latestPayDate = [...dataset.payments].sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? refDate;
    const yestColl = round2(dataset.payments.filter((p) => p.date === latestPayDate && p.reconciliationStatus !== 'REVERSED').reduce((s, p) => s + p.amount, 0));

    const sortedTargets = [...dataset.targets].sort((a, b) => (b.achievedAmount / Math.max(1, b.targetAmount)) - (a.achievedAmount / Math.max(1, a.targetAmount)));
    const topFos = sortedTargets[0]?.salespersonName ?? '—';
    const bottomFos = sortedTargets[sortedTargets.length - 1]?.salespersonName ?? '—';

    const claimsDue = round2(dataset.claims.filter((c) => c.status !== 'SETTLED' && c.status !== 'REJECTED').reduce((s, c) => s + calculateClaimAgeing(c, refDate).unsettledAmount, 0));
    const openExcs = dataset.exceptions.filter((e) => !e.resolved).length;

    const salesSpark = sortedInvs.slice(0, 5).reverse().map((i) => i.grandTotal);
    const collSpark = dataset.payments.slice(0, 5).map((p) => p.amount);

    const briefLineData: ChartDatum[] = sortedInvs
      .slice(0, 7)
      .reverse()
      .map((inv) => ({
        id: inv.id,
        label: inv.invoiceDate.slice(5),
        value: inv.grandTotal,
        valueLabel: formatINR(inv.grandTotal),
        tone: 'good',
        drillKey: inv.invoiceDate
      }));

    const rows: ReportTableRow[] = [
      { id: 'b-sales', drillKey: latestSalesDate, sortValue: yestSales, sortLabel: 'Sales', tone: 'good', cells: { metric: biText(lang, `Latest Day Sales (${latestSalesDate})`, `ताज़ा Sales (${latestSalesDate})`), value: formatINR(yestSales), action: biText(lang, 'Review top billing parties', 'बड़े ग्राहकों की समीक्षा करें') } },
      { id: 'b-coll', drillKey: latestPayDate, sortValue: yestColl, sortLabel: 'Collection', tone: 'info', cells: { metric: biText(lang, `Latest Collection (${latestPayDate})`, `ताज़ा वसूली (${latestPayDate})`), value: formatINR(yestColl), action: biText(lang, 'Match UPI & cash in Day Close', 'Day Close में UPI व Cash मिलाएँ') } },
      { id: 'b-fos', drillKey: 'fos', sortValue: sortedTargets.length, sortLabel: 'FOS', tone: 'good', cells: { metric: biText(lang, 'Top / Bottom FOS', 'Top / Bottom FOS'), value: `${topFos} / ${bottomFos}`, action: biText(lang, 'Coach bottom FOS on beat coverage', 'पीछे वाले FOS को Beat पर गाइड करें') } },
      { id: 'b-claims', drillKey: 'claims', sortValue: claimsDue, sortLabel: 'Claims', tone: claimsDue > 0 ? 'watch' : 'good', cells: { metric: biText(lang, 'Principal Claims Due', 'बकाया Principal Claims'), value: formatINR(claimsDue), action: biText(lang, 'Follow up with Principal ASM', 'Company ASM से फॉलो-अप करें') } },
      { id: 'b-exc', drillKey: 'exceptions', sortValue: openExcs, sortLabel: 'Exceptions', tone: openExcs > 0 ? 'bad' : 'good', cells: { metric: biText(lang, 'Open Exceptions', 'पेंडिंग Exceptions'), value: String(openExcs), action: biText(lang, 'Approve or resolve in Exceptions Register', 'Exceptions रजिस्टर में तुरंत निपटाएँ') } }
    ];

    return {
      id: 'owner_morning_brief',
      number: 28,
      categoryId: 'OWNER_CONTROL',
      title: biText(lang, 'Owner Morning Brief', 'Owner मॉर्निंग ब्रीफ़'),
      subtitle: biText(lang, '5 executive cards with mini trend lines — your 60-second daily business pulse', '5 मुख्य कार्ड्स और ट्रेंड लाइन — सुबह 60 सेकंड में पूरा बिज़नेस हाल'),
      summaryCards: [
        { label: biText(lang, "Yesterday's / Latest Sales", 'ताज़ा Sales'), value: formatINR(yestSales), tone: 'good', sparkline: salesSpark },
        { label: biText(lang, 'Collection', 'वसूली'), value: formatINR(yestColl), tone: 'info', sparkline: collSpark },
        { label: biText(lang, 'Top / Bottom FOS', 'Top / Bottom FOS'), value: topFos, sublabel: `Watch: ${bottomFos}`, tone: 'good' },
        { label: biText(lang, 'Claims Due', 'बकाया Claims'), value: formatINR(claimsDue), tone: claimsDue > 0 ? 'watch' : 'good' },
        { label: biText(lang, 'Open Exceptions', 'पेंडिंग Exceptions'), value: String(openExcs), tone: openExcs > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'owner-brief-trend-line',
        type: 'line',
        title: biText(lang, 'Recent Daily Billing Pulse (₹)', 'हाल के बिलों का ट्रेंड (₹)'),
        unit: 'INR',
        data: briefLineData
      },
      columns: [
        { key: 'metric', label: biText(lang, 'Morning Check', 'सुबह का चेक') },
        { key: 'value', label: biText(lang, 'Figure', 'आंकड़ा'), align: 'right' },
        { key: 'action', label: biText(lang, 'Next Step', 'अगला कदम') }
      ],
      rows,
      whatToDo: openExcs > 0
        ? biText(lang, `Clear the ${openExcs} open exception(s) and follow up on ${formatINR(claimsDue)} in pending claims before noon.`, `दोपहर से पहले ${openExcs} पेंडिंग Exceptions निपटाएँ और ${formatINR(claimsDue)} के बकाया Claims का फॉलो-अप करें।`)
        : biText(lang, 'Operations are clean this morning — focus on beat coverage and collections!', 'आज सुबह पूरा सिस्टम साफ़ है — Beat कवरेज और वसूली पर फोकस करें!'),
      howCalculated: biText(
        lang,
        'Aggregates latest billing day sales, latest collection receipts, top & bottom FOS by % target achievement, total open principal claims, and unresolved exceptions.',
        'ताज़ा दिन की Sales, वसूली, Target % के हिसाब से Top/Bottom FOS, बकाया Claims और पेंडिंग Exceptions को एक जगह जोड़ा गया है।'
      ),
      emptyStateMessage: biText(lang, 'Start billing or open Demo Mode to populate your morning brief.', 'मॉर्निंग ब्रीफ़ देखने के लिए पहला Bill बनाएँ या Demo Mode खोलें।'),
      emptyStateActionLabel: biText(lang, 'Go to Dashboard →', 'Dashboard खोलें →'),
      emptyStateTargetTab: 'dashboard',
      hasData: sortedInvs.length > 0 || dataset.payments.length > 0 || dataset.exceptions.length > 0
    };
  }

  // ===== 29. EXCEPTIONS SUMMARY =====
  if (reportId === 'exceptions_summary') {
    const excs = dataset.exceptions.filter((e) => isDateInRange(e.date, filters.fromDate, filters.toDate));
    const byType = new Map<string, number>();
    const byUser = new Map<string, number>();

    const rows: ReportTableRow[] = excs.map((e) => {
      const tLabel = EXCEPTION_META[e.type]?.shortLabel ?? e.type;
      byType.set(tLabel, (byType.get(tLabel) ?? 0) + 1);
      byUser.set(e.requestedBy, (byUser.get(e.requestedBy) ?? 0) + 1);
      return {
        id: e.id,
        drillKey: tLabel,
        sortValue: e.amountINR ?? 0,
        sortLabel: tLabel,
        tone: e.resolved ? 'good' : e.status === 'PENDING_APPROVAL' ? 'bad' : 'watch',
        cells: {
          date: e.date,
          type: tLabel,
          user: e.requestedBy,
          reason: e.reason,
          amount: formatINR(e.amountINR ?? 0),
          status: e.resolved ? 'RESOLVED' : e.status
        }
      };
    });

    const typeBars: ChartDatum[] = Array.from(byType.entries()).map(([lbl, cnt]) => ({
      id: lbl,
      label: lbl,
      value: cnt,
      valueLabel: String(cnt),
      tone: 'bad',
      drillKey: lbl
    }));

    const userBars: ChartDatum[] = Array.from(byUser.entries()).map(([u, cnt]) => ({
      id: u,
      label: u,
      value: cnt,
      valueLabel: String(cnt),
      tone: 'watch',
      drillKey: u
    }));

    return {
      id: 'exceptions_summary',
      number: 29,
      categoryId: 'OWNER_CONTROL',
      title: biText(lang, 'Exceptions Summary (by Type & User)', 'Exceptions सारांश (प्रकार और स्टाफ के अनुसार)'),
      subtitle: biText(lang, 'Count of Proceed-with-Exception overrides grouped by type and staff member', 'Proceed-with-Exception एंट्रीज़ का प्रकार और स्टाफ के अनुसार ब्यौरा'),
      summaryCards: [
        { label: biText(lang, 'Total Exceptions', 'कुल Exceptions'), value: String(excs.length), tone: 'watch' },
        { label: biText(lang, 'Unresolved', 'पेंडिंग'), value: String(excs.filter((e) => !e.resolved).length), tone: excs.some((e) => !e.resolved) ? 'bad' : 'good' },
        { label: biText(lang, 'Value Flagged', 'कुल रकम'), value: formatINR(round2(excs.reduce((s, e) => s + (e.amountINR ?? 0), 0))), tone: 'info' }
      ],
      mainChart: {
        id: 'exceptions-by-type-bar',
        type: 'bar',
        title: biText(lang, 'Exceptions by Type', 'प्रकार के अनुसार Exceptions'),
        unit: 'COUNT',
        data: typeBars
      },
      secondaryChart: {
        id: 'exceptions-by-user-bar',
        type: 'bar',
        title: biText(lang, 'Exceptions by User', 'स्टाफ के अनुसार Exceptions'),
        unit: 'COUNT',
        data: userBars
      },
      columns: [
        { key: 'date', label: biText(lang, 'Date', 'तारीख') },
        { key: 'type', label: biText(lang, 'Type', 'प्रकार') },
        { key: 'user', label: biText(lang, 'Staff', 'स्टाफ') },
        { key: 'reason', label: biText(lang, 'Reason', 'कारण') },
        { key: 'amount', label: biText(lang, 'Amount', 'रकम'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Review any staff member with repeated overrides and tighten Owner Exception Rules in Settings if needed.',
        'अगर किसी एक स्टाफ के बार-बार Exceptions आ रहे हैं, तो Settings में Exception Rules सख़्त करें।'
      ),
      howCalculated: biText(
        lang,
        'Counts all Exception Register records in the date window grouped by Exception Type and Requested By User.',
        'चुनी अवधि के सभी Exceptions को प्रकार और स्टाफ नाम के अनुसार गिना गया है।'
      ),
      emptyStateMessage: biText(lang, 'Zero exceptions logged in this period — spotless discipline!', 'इस अवधि में कोई Exception नहीं है — बढ़िया अनुशासन!'),
      emptyStateActionLabel: biText(lang, 'Open Exceptions Register →', 'Exceptions रजिस्टर खोलें →'),
      emptyStateTargetTab: 'exceptions',
      hasData: excs.length > 0
    };
  }

  // ===== 30. DAY CLOSE HISTORY AND CASH VARIANCE =====
  if (reportId === 'day_close_cash_variance') {
    const closes = dataset.dayCloses
      .filter((dc) => isDateInRange(dc.date, filters.fromDate, filters.toDate))
      .sort((a, b) => a.date.localeCompare(b.date));

    const lineData: ChartDatum[] = closes.map((dc) => ({
      id: dc.id,
      label: dc.date.slice(5),
      value: dc.cashVarianceINR,
      valueLabel: `${dc.cashVarianceINR >= 0 ? '+' : '-'}${formatINR(Math.abs(dc.cashVarianceINR))}`,
      tone: dc.cashVarianceINR < 0 ? 'bad' : dc.cashVarianceINR === 0 ? 'good' : 'watch',
      drillKey: dc.date
    }));

    const rows: ReportTableRow[] = closes.map((dc) => ({
      id: dc.id,
      drillKey: dc.date,
      sortValue: Math.abs(dc.cashVarianceINR),
      sortLabel: dc.date,
      tone: dc.cashVarianceINR < 0 ? 'bad' : dc.cashVarianceINR === 0 ? 'good' : 'watch',
      cells: {
        date: dc.date,
        systemCash: formatINR(dc.systemCashINR),
        cashInHand: formatINR(dc.cashInHandINR),
        variance: `${dc.cashVarianceINR >= 0 ? '+' : '-'}${formatINR(Math.abs(dc.cashVarianceINR))}`,
        upi: formatINR(dc.upiTotalINR),
        note: dc.ownerNote || '—'
      }
    }));

    const netVar = round2(closes.reduce((s, d) => s + d.cashVarianceINR, 0));

    return {
      id: 'day_close_cash_variance',
      number: 30,
      categoryId: 'OWNER_CONTROL',
      title: biText(lang, 'Day Close History & Cash Variance', 'Day Close इतिहास और Cash अंतर'),
      subtitle: biText(lang, 'Daily cash-in-hand vs system cash variance trend & locked closing audit', 'रोज़ के हाथ में Cash बनाम सिस्टम Cash का अंतर और लॉक रिकॉर्ड'),
      summaryCards: [
        { label: biText(lang, 'Days Locked', 'लॉक हुए दिन'), value: String(closes.length), tone: 'info' },
        { label: biText(lang, 'Net Cash Variance', 'कुल Cash अंतर'), value: `${netVar >= 0 ? '+' : '-'}${formatINR(Math.abs(netVar))}`, tone: netVar < 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Exact Match Days', 'सटीक मिलान दिन'), value: String(closes.filter((c) => c.cashVarianceINR === 0).length), tone: 'good' }
      ],
      mainChart: {
        id: 'dayclose-variance-line',
        type: 'line',
        title: biText(lang, 'Daily Cash Variance (₹)', 'रोज़ का Cash अंतर (₹)'),
        unit: 'INR',
        referenceLineValue: 0,
        referenceLineLabel: biText(lang, 'Exact ₹0 Match', 'सटीक ₹0'),
        data: lineData
      },
      columns: [
        { key: 'date', label: biText(lang, 'Date', 'तारीख') },
        { key: 'systemCash', label: biText(lang, 'System Cash', 'सिस्टम Cash'), align: 'right' },
        { key: 'cashInHand', label: biText(lang, 'Cash in Hand', 'गल्ले का Cash'), align: 'right' },
        { key: 'variance', label: biText(lang, 'Variance', 'अंतर'), align: 'right' },
        { key: 'upi', label: biText(lang, 'UPI Total', 'UPI टोटल'), align: 'right' },
        { key: 'note', label: biText(lang, 'Owner Note', 'नोट') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: netVar < 0
        ? biText(lang, 'Record small petty expenses (tea, loading, fuel) in Cashbook before locking Day Close so cash variance stays ₹0.', 'Day Close लॉक करने से पहले छोटे खर्च (चाय, लोडिंग, डीज़ल) Cashbook में डालें ताकि अंतर ₹0 रहे।')
        : biText(lang, 'Cash drawer reconciliation is tight — keep locking Day Close every evening!', 'Cash मिलान बढ़िया है — हर शाम Day Close लॉक करते रहें!'),
      howCalculated: biText(
        lang,
        'Cash Variance ₹ = Cash in Hand − System Cash on each locked Day Close record. Negative means shortage; ₹0 means exact match.',
        'Cash अंतर = गल्ले का Cash − सिस्टम Cash। माइनस का मतलब कमी और ₹0 मतलब सटीक मिलान।'
      ),
      emptyStateMessage: biText(lang, 'No locked Day Close records yet.', 'अभी कोई Day Close लॉक नहीं किया गया है।'),
      emptyStateActionLabel: biText(lang, 'Lock Today in Day Close →', 'Day Close में आज का दिन लॉक करें →'),
      emptyStateTargetTab: 'dayClose',
      hasData: closes.length > 0
    };
  }

  // ===== 31. GST MONTHLY SUMMARY =====
  if (reportId === 'gst_monthly_summary') {
    const byMonth = new Map<string, { salesGst: number; purchaseGst: number }>();

    for (const inv of dataset.invoices) {
      if (inv.status === 'CANCELLED' || !isDateInRange(inv.invoiceDate, filters.fromDate, filters.toDate)) continue;
      const m = inv.invoiceDate.slice(0, 7);
      const cur = byMonth.get(m) ?? { salesGst: 0, purchaseGst: 0 };
      cur.salesGst = round2(cur.salesGst + inv.totalCgst + inv.totalSgst + inv.totalIgst + inv.totalCess);
      byMonth.set(m, cur);
    }
    for (const cn of dataset.creditNotes) {
      if (!isDateInRange(cn.date, filters.fromDate, filters.toDate)) continue;
      const m = cn.date.slice(0, 7);
      const cur = byMonth.get(m) ?? { salesGst: 0, purchaseGst: 0 };
      cur.salesGst = round2(Math.max(0, cur.salesGst - (cn.cgstAmount + cn.sgstAmount + cn.igstAmount)));
      byMonth.set(m, cur);
    }
    for (const pi of dataset.purchaseInvoices) {
      if (!isDateInRange(pi.invoiceDate, filters.fromDate, filters.toDate)) continue;
      const m = pi.invoiceDate.slice(0, 7);
      const cur = byMonth.get(m) ?? { salesGst: 0, purchaseGst: 0 };
      cur.purchaseGst = round2(cur.purchaseGst + pi.cgstAmount + pi.sgstAmount + pi.igstAmount);
      byMonth.set(m, cur);
    }

    const months = Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const groupedBars: ChartDatum[] = [];
    const rows: ReportTableRow[] = [];

    let totSalesGst = 0; let totPurchGst = 0;
    for (const [m, v] of months) {
      const netPayable = round2(Math.max(0, v.salesGst - v.purchaseGst));
      totSalesGst = round2(totSalesGst + v.salesGst);
      totPurchGst = round2(totPurchGst + v.purchaseGst);
      groupedBars.push({
        id: m,
        label: m,
        value: Math.max(v.salesGst, v.purchaseGst),
        valueLabel: formatINR(netPayable),
        tone: netPayable > 0 ? 'watch' : 'good',
        drillKey: m,
        segments: [
          { key: 'salesGst', label: biText(lang, 'Sales GST', 'Sales GST'), value: v.salesGst, tone: 'bad', patternIndex: 0 },
          { key: 'purchaseGst', label: biText(lang, 'Input ITC', 'Purchase ITC'), value: v.purchaseGst, tone: 'good', patternIndex: 1 },
          { key: 'netPayable', label: biText(lang, 'Net Payable', 'देय GST'), value: netPayable, tone: 'watch', patternIndex: 2 }
        ]
      });
      rows.push({
        id: m,
        drillKey: m,
        sortValue: netPayable,
        sortLabel: m,
        tone: netPayable > 0 ? 'watch' : 'good',
        cells: {
          month: m,
          salesGst: formatINR(v.salesGst),
          purchaseItc: formatINR(v.purchaseGst),
          netPayable: formatINR(netPayable)
        }
      });
    }

    const totalNet = round2(Math.max(0, totSalesGst - totPurchGst));

    return {
      id: 'gst_monthly_summary',
      number: 31,
      categoryId: 'OWNER_CONTROL',
      title: biText(lang, 'GST Monthly Summary (Output vs ITC)', 'मासिक GST सारांश (Sales GST बनाम ITC)'),
      subtitle: biText(lang, 'Sales GST, eligible Purchase GST (ITC) & Net Cash GST Payable by month', 'हर महीने का Sales GST, Purchase ITC और नेट देय GST'),
      summaryCards: [
        { label: biText(lang, 'Output Sales GST', 'Sales GST'), value: formatINR(totSalesGst), tone: 'info' },
        { label: biText(lang, 'Eligible Purchase ITC', 'Purchase ITC'), value: formatINR(totPurchGst), tone: 'good' },
        { label: biText(lang, 'Net GST Payable', 'नेट देय GST'), value: formatINR(totalNet), tone: totalNet > 0 ? 'watch' : 'good' }
      ],
      mainChart: {
        id: 'gst-monthly-grouped-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Sales GST vs Purchase ITC vs Net Payable by Month (₹)', 'मासिक Sales GST / Purchase ITC / नेट देय (₹)'),
        unit: 'INR',
        data: groupedBars
      },
      columns: [
        { key: 'month', label: biText(lang, 'Month', 'महीना') },
        { key: 'salesGst', label: biText(lang, 'Sales GST', 'Sales GST'), align: 'right' },
        { key: 'purchaseItc', label: biText(lang, 'Purchase ITC', 'Purchase ITC'), align: 'right' },
        { key: 'netPayable', label: biText(lang, 'Net Payable', 'नेट देय'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Enter all supplier purchase bills with valid GSTIN before the 11th/20th so you claim 100% ITC and export GSTR-1 for your CA.',
        'महीने की 11 व 20 तारीख से पहले सभी Purchase Bills दर्ज करें ताकि पूरा ITC मिले, फिर CA के लिए GSTR-1 Export करें।'
      ),
      howCalculated: biText(
        lang,
        'Sales GST = Output CGST + SGST + IGST + Cess − Credit Note tax reversals. Purchase ITC = Input CGST + SGST + IGST. Net Payable = max(0, Sales GST − Purchase ITC).',
        'Sales GST = बिलों का कुल टैक्स − Credit Note टैक्स। Purchase ITC = खरीद बिलों का टैक्स। नेट देय = Sales GST − Purchase ITC।'
      ),
      emptyStateMessage: biText(lang, 'No GST sales or purchase invoices recorded yet.', 'अभी कोई GST बिक्री या खरीद बिल नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Open Tally / GSTR-1 Export →', 'Tally / GSTR-1 Export खोलें →'),
      emptyStateTargetTab: 'erp',
      hasData: months.length > 0
    };
  }

  return null;
}
