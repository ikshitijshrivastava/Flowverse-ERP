import { AppLanguage, FieldVisit, GSTInvoice } from '../../types/domain';
import { formatINR } from '../indianFormat';

import { round2 } from '../gstEngine';
import { calculateSalesIncentive } from '../sfaDeliveryEngine';

import {
  applyRowSort,
  biText,
  buildBeatRetailerSet,
  ChartDatum,
  collapseTop10WithOthers,
  ComputedReport,
  diffDaysIso,
  filterRetailerByMeta,
  isDateInRange,
  ReportDataset,
  ReportFilters,
  ReportId,
  ReportTableRow,
  resolveReferenceDate
} from './reportTypes';

function getFilteredVisits(dataset: ReportDataset, filters: ReportFilters): FieldVisit[] {
  const retMap = new Map(dataset.retailers.map((r) => [r.id, r]));
  const beatSet = buildBeatRetailerSet(dataset.beats, filters);
  return dataset.visits.filter((v) => {
    if (!isDateInRange(v.date, filters.fromDate, filters.toDate)) return false;
    if (filters.fosUid !== 'ALL' && v.salespersonUid !== filters.fosUid) return false;
    if (filters.beatId !== 'ALL' && v.beatId && v.beatId !== filters.beatId) return false;
    const ret = retMap.get(v.retailerId);
    if (!filterRetailerByMeta(ret, filters, beatSet)) return false;
    return true;
  });
}

function getFilteredInvoices(dataset: ReportDataset, filters: ReportFilters): GSTInvoice[] {
  const retMap = new Map(dataset.retailers.map((r) => [r.id, r]));
  const skuMap = new Map(dataset.products.map((p) => [p.id, p]));
  const beatSet = buildBeatRetailerSet(dataset.beats, filters);

  return dataset.invoices.filter((inv) => {
    if (inv.status === 'CANCELLED') return false;
    if (!isDateInRange(inv.invoiceDate, filters.fromDate, filters.toDate)) return false;
    const ret = retMap.get(inv.retailerId);
    if (!filterRetailerByMeta(ret, filters, beatSet)) return false;
    if (filters.category !== 'ALL') {
      const hasCat = inv.lines.some((ln) => skuMap.get(ln.skuId)?.category === filters.category);
      if (!hasCat) return false;
    }
    return true;
  });
}

function parseHoursBetween(startHHMM?: string, endHHMM?: string): number {
  if (!startHHMM) return 0;
  const parse = (s: string) => {
    const [hh, mm] = s.split(':').map((n) => Number(n));
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return NaN;
    return hh + mm / 60;
  };
  const st = parse(startHHMM);
  const en = endHHMM ? parse(endHHMM) : st + 7.5; // Active day estimate if Day End not logged yet
  if (!Number.isFinite(st) || !Number.isFinite(en)) return 0;
  return round2(Math.max(0.5, Math.min(16, en - st)));
}

function weekBucketLabel(dateIso: string): string {
  const d = dateIso.slice(0, 10);
  const day = Number(d.slice(8, 10)) || 1;
  const wk = Math.min(4, Math.ceil(day / 7));
  return `${d.slice(0, 7)} W${wk}`;
}

export function computeExtendedSalesReport(
  reportId: ReportId,
  dataset: ReportDataset,
  filters: ReportFilters,
  lang: AppLanguage
): ComputedReport | null {
  const refDate = resolveReferenceDate(dataset, filters);
  const visits = getFilteredVisits(dataset, filters);
  const invoices = getFilteredInvoices(dataset, filters);
  const retMap = new Map(dataset.retailers.map((r) => [r.id, r]));
  const skuMap = new Map(dataset.products.map((p) => [p.id, p]));
  const beatSet = buildBeatRetailerSet(dataset.beats, filters);

  // ===== 1. DAILY FOS SCORECARD =====
  if (reportId === 'fos_incentive_statement') {
    const filteredTargets = dataset.targets.filter((t) => filters.fosUid === 'ALL' || t.salespersonUid === filters.fosUid);
    const rows: ReportTableRow[] = filteredTargets.map((t) => {
      const inc = calculateSalesIncentive(t);
      const tone = inc.tier === 'ACCELERATOR' ? 'good' : inc.tier === 'STANDARD' ? 'info' : 'watch';
      return {
        id: t.id,
        drillKey: t.salespersonUid,
        sortValue: inc.incentiveAmount,
        sortLabel: t.salespersonName,
        tone,
        cells: {
          fos: t.salespersonName,
          month: t.month,
          achieved: formatINR(t.achievedAmount),
          achievementPct: `${inc.achievementPercent}%`,
          tier: inc.tier,
          incentive: formatINR(inc.incentiveAmount)
        }
      };
    });
    const sortedRows = applyRowSort(rows, filters.sortBy);
    const totalIncentive = round2(sortedRows.reduce((s, r) => s + r.sortValue, 0));

    return {
      id: 'fos_incentive_statement',
      number: 7,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'FOS Incentive Statement', 'FOS Incentive स्टेटमेंट'),
      subtitle: biText(lang, 'Commission earned per FOS based on 80% threshold & 100% 1.5x accelerator', '80% थ्रेशहोल्ड और 100% पर 1.5x एक्सेलरेटर के अनुसार Incentive'),
      summaryCards: [
        { label: biText(lang, 'Total Incentive Payable', 'कुल देय Incentive'), value: formatINR(totalIncentive), tone: 'good' },
        { label: biText(lang, 'Qualifying FOS', 'योग्य FOS'), value: String(sortedRows.filter((r) => r.sortValue > 0).length), tone: 'info' },
        { label: biText(lang, '1.5x Accelerator', '1.5x बोनस पाने वाले'), value: String(sortedRows.filter((r) => r.cells.tier === 'ACCELERATOR').length), tone: 'good' }
      ],
      mainChart: {
        id: 'fos-incentive-bar',
        type: 'bar',
        title: biText(lang, 'Incentive Earned per FOS (₹)', 'हर FOS का Incentive (₹)'),
        unit: 'INR',
        data: sortedRows.map((r) => ({
          id: r.id,
          label: String(r.cells.fos),
          value: r.sortValue,
          valueLabel: formatINR(r.sortValue),
          statusTag: String(r.cells.tier),
          tone: r.tone,
          drillKey: r.drillKey
        }))
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'month', label: biText(lang, 'Month', 'महीना') },
        { key: 'achieved', label: biText(lang, 'Achieved', 'हासिल Sales'), align: 'right' },
        { key: 'achievementPct', label: biText(lang, 'Ach %', 'हासिल %'), align: 'right' },
        { key: 'tier', label: biText(lang, 'Tier', 'स्लैब') },
        { key: 'incentive', label: biText(lang, 'Incentive', 'Incentive'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: biText(
        lang,
        'Share this statement with FOS mid-month so reps near 80% or 100% push to unlock the next slab.',
        'महीने के बीच में यह स्टेटमेंट FOS के साथ शेयर करें ताकि 80% या 100% के करीब वाले अगला स्लैब हासिल कर सकें।'
      ),
      howCalculated: biText(
        lang,
        'Below 80% target = ₹0. 80%–99.99% = Achieved × Base Incentive %. 100%+ = Achieved × Base Incentive % × 1.5x Accelerator.',
        '80% से कम = ₹0। 80%–99.99% = हासिल Sales × Base %। 100% या अधिक = हासिल Sales × Base % × 1.5 गुना।'
      ),
      emptyStateMessage: biText(lang, 'No FOS targets configured yet to calculate incentives.', 'Incentive गणना के लिए अभी कोई FOS Target नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Configure Targets in Field Sales (SFA) →', 'Field Sales (SFA) में Target सेट करें →'),
      emptyStateTargetTab: 'sfa',
      hasData: sortedRows.length > 0
    };
  }

  // ===== 8. ATTENDANCE AND TIME-ON-MARKET =====
  if (reportId === 'attendance_market_time') {
    const filteredAtt = dataset.attendance.filter((a) => {
      if (!isDateInRange(a.date, filters.fromDate, filters.toDate)) return false;
      if (filters.fosUid !== 'ALL' && a.salespersonUid !== filters.fosUid) return false;
      return true;
    });

    const hoursByFos = new Map<string, { name: string; totalHours: number; presentDays: number; leaveDays: number }>();
    for (const a of filteredAtt) {
      const cur = hoursByFos.get(a.salespersonUid) ?? { name: a.salespersonName, totalHours: 0, presentDays: 0, leaveDays: 0 };
      if (a.status === 'LEAVE') {
        cur.leaveDays += 1;
      } else {
        cur.presentDays += 1;
        cur.totalHours = round2(cur.totalHours + parseHoursBetween(a.dayStartTime, a.dayEndTime));
      }
      hoursByFos.set(a.salespersonUid, cur);
    }

    const barData: ChartDatum[] = Array.from(hoursByFos.entries()).map(([uid, info]) => {
      const avgHrs = info.presentDays > 0 ? round2(info.totalHours / info.presentDays) : 0;
      const tone = avgHrs >= 7 ? 'good' : avgHrs >= 4 ? 'watch' : 'bad';
      return {
        id: uid,
        label: info.name,
        value: avgHrs,
        valueLabel: `${avgHrs}h/d`,
        statusTag: info.leaveDays > 0 ? `${info.leaveDays}L` : `${info.presentDays}P`,
        tone,
        drillKey: uid,
        detailText: `${info.name}: ${info.totalHours}h total across ${info.presentDays} present day(s)`
      };
    });

    const rows: ReportTableRow[] = filteredAtt.map((a) => {
      const hrs = a.status === 'LEAVE' ? 0 : parseHoursBetween(a.dayStartTime, a.dayEndTime);
      return {
        id: a.id,
        drillKey: a.salespersonUid,
        sortValue: hrs,
        sortLabel: `${a.salespersonName} ${a.date}`,
        tone: a.status === 'LEAVE' ? 'watch' : hrs >= 7 ? 'good' : 'info',
        cells: {
          fos: a.salespersonName,
          date: a.date,
          status: a.status,
          start: a.dayStartTime ?? '—',
          end: a.dayEndTime ?? (a.status === 'PRESENT' ? biText(lang, 'Active', 'चालू') : '—'),
          hours: a.status === 'LEAVE' ? (a.leaveReason ?? 'Leave') : `${hrs}h`
        }
      };
    });

    const presentCount = filteredAtt.filter((a) => a.status === 'PRESENT').length;
    const leaveCount = filteredAtt.filter((a) => a.status === 'LEAVE').length;

    return {
      id: 'attendance_market_time',
      number: 8,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Attendance & Time-on-Market', 'Attendance और मार्केट में समय'),
      subtitle: biText(lang, 'Average market hours per FOS & daily Day Start / Day End log', 'हर FOS के मार्केट में घंटे और रोज़ का Day Start / End लॉग'),
      summaryCards: [
        { label: biText(lang, 'Present Logs', 'हाज़िर दिन'), value: String(presentCount), tone: 'good' },
        { label: biText(lang, 'Leave Days', 'छुट्टी (Leave)'), value: String(leaveCount), tone: leaveCount > 0 ? 'watch' : 'good' },
        { label: biText(lang, 'Avg Hours / Day', 'औसत घंटे / दिन'), value: `${barData.length > 0 ? round2(barData.reduce((s, d) => s + d.value, 0) / barData.length) : 0}h`, tone: 'info' }
      ],
      mainChart: {
        id: 'attendance-hours-bar',
        type: 'bar',
        title: biText(lang, 'Average Hours in Market per FOS', 'हर FOS: मार्केट में औसत घंटे'),
        unit: 'HOURS',
        data: barData
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'date', label: biText(lang, 'Date', 'तारीख') },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') },
        { key: 'start', label: biText(lang, 'Day Start', 'Start') },
        { key: 'end', label: biText(lang, 'Day End', 'End') },
        { key: 'hours', label: biText(lang, 'Hours / Reason', 'घंटे / कारण'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Ensure every FOS taps Day Start before 9:30 AM and Day End after their final shop call.',
        'सुनिश्चित करें कि हर FOS सुबह 9:30 से पहले Day Start और अंतिम दुकान के बाद Day End ज़रूर दबाए।'
      ),
      howCalculated: biText(
        lang,
        'Hours in Market = Day End Time − Day Start Time (active ongoing days estimate 7.5h until Day End is recorded). Leave days count as 0h.',
        'मार्केट घंटे = Day End समय − Day Start समय (चालू दिन के लिए 7.5 घंटे अनुमान)। Leave = 0 घंटे।'
      ),
      emptyStateMessage: biText(lang, 'No FOS attendance logs found in this date range.', 'इस अवधि के लिए कोई Attendance लॉग नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Mark Attendance in Field Sales (SFA) →', 'Field Sales (SFA) में Attendance मार्क करें →'),
      emptyStateTargetTab: 'sfa',
      hasData: filteredAtt.length > 0
    };
  }

  // ===== 9. OUTLET-WISE SALES & DROP-IN-SALES RETAILERS (DOWN >30%) =====
  if (reportId === 'outlet_sales_drop') {
    const salesByRet = new Map<string, { name: string; total: number; recent: number; earlier: number; count: number; cls: string }>();
    for (const inv of invoices) {
      const ret = retMap.get(inv.retailerId);
      const cur = salesByRet.get(inv.retailerId) ?? {
        name: inv.retailerName,
        total: 0,
        recent: 0,
        earlier: 0,
        count: 0,
        cls: ret?.outletClass ?? 'B'
      };
      cur.total = round2(cur.total + inv.grandTotal);
      cur.count += 1;
      const age = diffDaysIso(inv.invoiceDate, refDate);
      if (age <= 7) cur.recent = round2(cur.recent + inv.grandTotal);
      else cur.earlier = round2(cur.earlier + inv.grandTotal);
      salesByRet.set(inv.retailerId, cur);
    }

    const allOutletRows: ReportTableRow[] = Array.from(salesByRet.entries()).map(([rid, info]) => {
      // Compare recent half vs earlier half to identify >30% drop
      const changePct =
        info.earlier > 0
          ? round2(((info.recent - info.earlier) / info.earlier) * 100)
          : info.recent > 0
            ? 100
            : 0;
      const isDrop = info.earlier > 0 && changePct <= -30;
      return {
        id: rid,
        drillKey: rid,
        sortValue: info.total,
        sortLabel: info.name,
        tone: isDrop ? 'bad' : changePct >= 0 ? 'good' : 'watch',
        phoneForCall: retMap.get(rid)?.phone,
        cells: {
          retailer: info.name,
          outletClass: `Class ${info.cls}`,
          bills: info.count,
          totalSales: formatINR(info.total),
          changePct: `${changePct > 0 ? '+' : ''}${changePct}%`,
          status: isDrop ? biText(lang, 'Drop >30%', '30%+ गिरावट') : biText(lang, 'Stable', 'स्थिर')
        }
      };
    });

    const sortedRows = applyRowSort(allOutletRows, filters.sortBy);
    const top10Bars: ChartDatum[] = collapseTop10WithOthers(
      [...allOutletRows]
        .sort((a, b) => b.sortValue - a.sortValue)
        .map((r) => ({
          id: r.id,
          label: String(r.cells.retailer),
          value: r.sortValue,
          valueLabel: formatINR(r.sortValue),
          tone: r.tone,
          drillKey: r.drillKey
        })),
      lang,
      10
    );

    const dropBars: ChartDatum[] = allOutletRows
      .filter((r) => r.tone === 'bad')
      .map((r) => ({
        id: `drop-${r.id}`,
        label: String(r.cells.retailer),
        value: Math.abs(parseFloat(String(r.cells.changePct)) || 0),
        valueLabel: String(r.cells.changePct),
        tone: 'bad' as const,
        drillKey: r.drillKey
      }));

    return {
      id: 'outlet_sales_drop',
      number: 9,
      categoryId: 'SALES_RETAILER',
      title: biText(lang, 'Outlet-Wise Sales & Drop >30%', 'दुकान-वार Sales और 30%+ गिरावट'),
      subtitle: biText(lang, 'Top 10 retailers by billing & outlets whose sales dropped >30%', 'Top 10 दुकानें और वे दुकानें जिनकी खरीद 30% से ज़्यादा गिरी'),
      summaryCards: [
        { label: biText(lang, 'Billed Outlets', 'बिलिंग वाली दुकानें'), value: String(allOutletRows.length), tone: 'info' },
        { label: biText(lang, 'Total Sales', 'कुल Sales'), value: formatINR(round2(allOutletRows.reduce((s, r) => s + r.sortValue, 0))), tone: 'good' },
        { label: biText(lang, 'Drop >30% Outlets', '30%+ गिरावट दुकानें'), value: String(dropBars.length), tone: dropBars.length > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'outlet-top10-bar',
        type: 'horizontal_bar',
        title: biText(lang, 'Top 10 Outlets by Sales (₹)', 'Top 10 दुकानें — कुल Sales (₹)'),
        unit: 'INR',
        data: top10Bars
      },
      secondaryChart: dropBars.length > 0 ? {
        id: 'outlet-drop-bar',
        type: 'bar',
        title: biText(lang, 'Drop-in-Sales Retailers (% Drop)', '30%+ गिरावट वाली दुकानें (% गिरावट)'),
        unit: 'PCT',
        data: dropBars
      } : undefined,
      columns: [
        { key: 'retailer', label: biText(lang, 'Retailer', 'ग्राहक / दुकान') },
        { key: 'outletClass', label: biText(lang, 'Class', 'Class') },
        { key: 'bills', label: biText(lang, 'Bills', 'Bills'), align: 'right' },
        { key: 'totalSales', label: biText(lang, 'Sales', 'कुल Sales'), align: 'right' },
        { key: 'changePct', label: biText(lang, 'Change %', 'बदलाव %'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: sortedRows,
      whatToDo: dropBars.length > 0
        ? biText(lang, `Visit the ${dropBars.length} drop-in-sales outlet(s) personally this week to check competitor offers or service gaps.`, `जिन ${dropBars.length} दुकानों की खरीद 30% से ज़्यादा गिरी है, वहाँ इस हफ़्ते खुद मिलकर कारण जानें।`)
        : biText(lang, 'No major >30% sales drops detected — expand SKU width in your Top 10 outlets.', 'किसी दुकान में 30%+ गिरावट नहीं है — Top 10 दुकानों में नए SKUs बढ़ाएँ।'),
      howCalculated: biText(
        lang,
        'Outlet Sales = sum of non-cancelled GST invoice grand totals. Drop % compares recent 7-day sales against earlier period sales; flagged red when drop exceeds 30%.',
        'दुकान Sales = सभी सक्रिय GST Bills का जोड़। हाल के 7 दिन की तुलना पिछले समय से की जाती है; 30%+ गिरावट लाल निशान में दिखती है।'
      ),
      emptyStateMessage: biText(lang, 'No invoices found in this date range to compare outlet sales.', 'इस अवधि में कोई GST Bill नहीं मिला।'),
      emptyStateActionLabel: biText(lang, 'Create a GST Bill in Billing →', 'Billing में नया GST Bill बनाएँ →'),
      emptyStateTargetTab: 'billing',
      hasData: sortedRows.length > 0
    };
  }

  // ===== 10. LAPSED RETAILERS (30/60/90 DAYS) =====
  if (reportId === 'lapsed_retailers') {
    const pastSalesByRet = new Map<string, number>();
    const lastInvByRet = new Map<string, string>();
    for (const inv of dataset.invoices) {
      if (inv.status === 'CANCELLED') continue;
      pastSalesByRet.set(inv.retailerId, round2((pastSalesByRet.get(inv.retailerId) ?? 0) + inv.grandTotal));
      const curLast = lastInvByRet.get(inv.retailerId);
      if (!curLast || inv.invoiceDate > curLast) lastInvByRet.set(inv.retailerId, inv.invoiceDate);
    }

    const buckets: Record<string, number> = { '30–60d': 0, '61–90d': 0, '90+d / Never': 0, 'Active (<30d)': 0 };
    const rows: ReportTableRow[] = [];

    for (const r of dataset.retailers) {
      if (!filterRetailerByMeta(r, filters, beatSet)) continue;
      const lastOrder = lastInvByRet.get(r.id) || r.lastOrderDate;
      const gapDays = lastOrder ? Math.max(0, diffDaysIso(lastOrder, refDate)) : 95;
      const pastVal = pastSalesByRet.get(r.id) ?? r.outstandingBalance;

      let bucket = 'Active (<30d)';
      if (!lastOrder || gapDays > 90) bucket = '90+d / Never';
      else if (gapDays > 60) bucket = '61–90d';
      else if (gapDays >= 30) bucket = '30–60d';
      buckets[bucket] += 1;

      if (bucket !== 'Active (<30d)') {
        rows.push({
          id: r.id,
          drillKey: bucket,
          sortValue: pastVal,
          sortLabel: r.name,
          tone: bucket === '90+d / Never' ? 'bad' : 'watch',
          phoneForCall: r.phone,
          whatsappText: `Namaste ${r.name}, we missed your recent order at ${dataset.companySettings.legalName}. Let us know what stock you need today!`,
          cells: {
            retailer: r.name,
            outletClass: `Class ${r.outletClass ?? 'B'}`,
            lastOrder: lastOrder ?? biText(lang, 'No Order Yet', 'अभी Order नहीं'),
            bucket,
            pastValue: formatINR(pastVal)
          }
        });
      }
    }

    const donutData: ChartDatum[] = Object.entries(buckets)
      .filter(([, cnt]) => cnt > 0)
      .map(([bk, cnt]) => ({
        id: bk,
        label: bk,
        value: cnt,
        tone: bk === 'Active (<30d)' ? 'good' : bk === '90+d / Never' ? 'bad' : 'watch',
        drillKey: bk
      }));

    return {
      id: 'lapsed_retailers',
      number: 10,
      categoryId: 'SALES_RETAILER',
      title: biText(lang, 'Lapsed Retailers (30 / 60 / 90 Days)', 'रुके हुए Retailers (30 / 60 / 90 दिन)'),
      subtitle: biText(lang, 'Retailers who stopped ordering, sorted by past business value', 'जिन दुकानों से 30/60/90 दिन से Order नहीं आया — पिछले वैल्यू के क्रम में'),
      summaryCards: [
        { label: biText(lang, 'Lapsed Outlets', 'रुकी दुकानें'), value: String(rows.length), tone: rows.length > 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Active (<30d)', 'सक्रिय (<30 दिन)'), value: String(buckets['Active (<30d)']), tone: 'good' },
        { label: biText(lang, 'At-Risk Value', 'दांव पर वैल्यू'), value: formatINR(round2(rows.reduce((s, r) => s + r.sortValue, 0))), tone: 'watch' }
      ],
      mainChart: {
        id: 'lapsed-donut',
        type: 'donut',
        title: biText(lang, 'Retailers by Ordering Recency Bucket', 'Order अंतराल के अनुसार दुकानें'),
        unit: 'COUNT',
        data: donutData
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Retailer', 'दुकान') },
        { key: 'outletClass', label: biText(lang, 'Class', 'Class') },
        { key: 'lastOrder', label: biText(lang, 'Last Order', 'पिछला Order') },
        { key: 'bucket', label: biText(lang, 'Lapsed Bucket', 'अंतराल') },
        { key: 'pastValue', label: biText(lang, 'Past Value', 'पिछला वैल्यू'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: rows.length > 0
        ? biText(lang, 'Call the top 5 high-value lapsed outlets today using the 1-tap Call/WhatsApp buttons below.', 'नीचे Call/WhatsApp बटन से सबसे बड़े 5 रुके हुए Customers को आज ही फॉलो-अप करें।')
        : biText(lang, 'All tracked retailers ordered within the last 30 days!', 'सभी Retailers ने पिछले 30 दिन में Order दिया है!'),
      howCalculated: biText(
        lang,
        'Days Since Last Order = Reference Date − max(last invoice date, retailer lastOrderDate). Buckets: <30d Active, 30–60d, 61–90d, 90+d / Never.',
        'अंतराल = आज की तारीख − आखिरी Order तारीख। 30–60, 61–90 और 90+ दिन की श्रेणी में बांटा गया है।'
      ),
      emptyStateMessage: biText(lang, 'No retailers found matching your filters.', 'इस फ़िल्टर में कोई Retailer नहीं मिला।'),
      emptyStateActionLabel: biText(lang, 'Manage Retailers in Masters →', 'Masters में Retailers देखें →'),
      emptyStateTargetTab: 'masters',
      hasData: dataset.retailers.length > 0
    };
  }

  // ===== 11. PRODUCT AND BRAND-WISE SALES, FAST AND SLOW MOVERS =====
  if (reportId === 'product_brand_movers') {
    const qtyBySku = new Map<string, number>();
    const revBySku = new Map<string, number>();
    for (const inv of invoices) {
      for (const ln of inv.lines) {
        qtyBySku.set(ln.skuId, (qtyBySku.get(ln.skuId) ?? 0) + ln.qty);
        revBySku.set(ln.skuId, round2((revBySku.get(ln.skuId) ?? 0) + ln.lineTotal));
      }
    }

    const filteredProducts = dataset.products.filter((p) => filters.category === 'ALL' || p.category === filters.category);
    const rows: ReportTableRow[] = filteredProducts.map((p) => {
      const qty = qtyBySku.get(p.id) ?? 0;
      const rev = revBySku.get(p.id) ?? 0;
      const velocity = qty >= 50 ? 'FAST' : qty > 0 ? 'SLOW' : 'NO_SALE';
      const tone = velocity === 'FAST' ? 'good' : velocity === 'SLOW' ? 'watch' : 'bad';
      return {
        id: p.id,
        drillKey: p.id,
        sortValue: rev,
        sortLabel: p.name,
        tone,
        cells: {
          product: p.name,
          brand: p.brand,
          category: p.category,
          qty,
          revenue: formatINR(rev),
          velocity: velocity === 'FAST' ? biText(lang, 'Fast Mover', 'तेज़ बिकाऊ') : velocity === 'SLOW' ? biText(lang, 'Slow Mover', 'धीमा') : biText(lang, 'Zero Sale', '0 बिक्री')
        }
      };
    });

    const desc = [...rows].sort((a, b) => b.sortValue - a.sortValue);
    const top10Bars: ChartDatum[] = collapseTop10WithOthers(
      desc.filter((r) => r.sortValue > 0).map((r) => ({
        id: r.id,
        label: String(r.cells.product),
        value: r.sortValue,
        valueLabel: formatINR(r.sortValue),
        tone: 'good' as const,
        drillKey: r.drillKey
      })),
      lang,
      10
    );

    const bottom10Bars: ChartDatum[] = [...rows]
      .sort((a, b) => Number(a.cells.qty) - Number(b.cells.qty))
      .slice(0, 10)
      .map((r) => ({
        id: `slow-${r.id}`,
        label: String(r.cells.product),
        value: Number(r.cells.qty),
        valueLabel: `${r.cells.qty} qty`,
        tone: Number(r.cells.qty) === 0 ? 'bad' as const : 'watch' as const,
        drillKey: r.drillKey
      }));

    return {
      id: 'product_brand_movers',
      number: 11,
      categoryId: 'SALES_RETAILER',
      title: biText(lang, 'Product & Brand Sales (Fast & Slow Movers)', 'Product और Brand Sales (तेज़ व धीमे आइटम)'),
      subtitle: biText(lang, 'Top 10 revenue drivers and Bottom 10 slow/zero-sale products', 'Top 10 तेज़ बिकने वाले और Bottom 10 धीमे आइटम'),
      summaryCards: [
        { label: biText(lang, 'Fast Movers', 'तेज़ बिकाऊ'), value: String(rows.filter((r) => r.tone === 'good').length), tone: 'good' },
        { label: biText(lang, 'Slow Movers', 'धीमे आइटम'), value: String(rows.filter((r) => r.tone === 'watch').length), tone: 'watch' },
        { label: biText(lang, 'Zero-Sale SKUs', '0 बिक्री वाले SKUs'), value: String(rows.filter((r) => r.tone === 'bad').length), tone: 'bad' }
      ],
      mainChart: {
        id: 'products-top10-hbar',
        type: 'horizontal_bar',
        title: biText(lang, 'Top 10 Products by Sales Value (₹)', 'Top 10 Products — कुल बिक्री (₹)'),
        unit: 'INR',
        data: top10Bars
      },
      secondaryChart: {
        id: 'products-bottom10-hbar',
        type: 'horizontal_bar',
        title: biText(lang, 'Bottom 10 Slow / Zero-Sale Products (Qty)', 'Bottom 10 धीमे / 0 बिक्री आइटम'),
        unit: 'COUNT',
        data: bottom10Bars
      },
      columns: [
        { key: 'product', label: biText(lang, 'Product', 'Product') },
        { key: 'brand', label: biText(lang, 'Brand', 'Brand') },
        { key: 'category', label: biText(lang, 'Category', 'श्रेणी') },
        { key: 'qty', label: biText(lang, 'Qty Sold', 'बिकी Qty'), align: 'right' },
        { key: 'revenue', label: biText(lang, 'Sales', 'बिक्री (₹)'), align: 'right' },
        { key: 'velocity', label: biText(lang, 'Velocity', 'गति') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Keep Top 10 fast movers stocked above 15 days cover; bundle zero-sale SKUs into trade schemes before expiry.',
        'Top 10 तेज़ आइटम्स का 15 दिन का Stock हमेशा रखें; 0 बिक्री वाले SKUs को Expiry से पहले Scheme में निकालें।'
      ),
      howCalculated: biText(
        lang,
        'Sales & Qty aggregate all non-cancelled GST invoice lines per SKU. Fast Mover ≥ 50 units sold; Slow = 1–49 units; Zero Sale = 0 units.',
        'सभी सक्रिय Bills की SKU लाइन्स जोड़कर निकाला गया। Fast ≥ 50 पीस, Slow = 1–49 पीस, Zero = 0 पीस।'
      ),
      emptyStateMessage: biText(lang, 'No products in catalog for this category filter.', 'इस श्रेणी में कोई Product नहीं मिला।'),
      emptyStateActionLabel: biText(lang, 'Add Products in Masters →', 'Masters में Products जोड़ें →'),
      emptyStateTargetTab: 'masters',
      hasData: rows.length > 0
    };
  }

  // ===== 12. SCHEME-WISE SALES AND BENEFIT GIVEN =====
  if (reportId === 'scheme_sales_benefit') {
    const rows: ReportTableRow[] = dataset.schemes.map((sch) => {
      const sku = skuMap.get(sch.skuId);
      let schemeSales = 0;
      let benefitGiven = 0;
      let billCount = 0;

      for (const inv of invoices) {
        for (const ln of inv.lines) {
          if (ln.skuId !== sch.skuId) continue;
          if (ln.qty >= sch.minQty) {
            billCount += 1;
            schemeSales = round2(schemeSales + ln.lineTotal);
            const discBen = ln.discountAmount > 0 ? ln.discountAmount : round2((ln.taxableValue * (sch.discountPercent ?? 0)) / 100);
            const freeBen = sch.type === 'FREE_QTY' ? round2((ln.freeQty > 0 ? ln.freeQty : Math.floor(ln.qty / Math.max(1, sch.minQty)) * (sch.freeQty ?? 0)) * ln.unitPrice) : 0;
            benefitGiven = round2(benefitGiven + discBen + freeBen);
          }
        }
      }
      const roi = benefitGiven > 0 ? round2(schemeSales / benefitGiven) : 0;
      return {
        id: sch.id,
        drillKey: sch.id,
        sortValue: schemeSales,
        sortLabel: sch.name,
        tone: schemeSales > 0 ? 'good' : 'watch',
        cells: {
          scheme: sch.name,
          product: sku?.name ?? sch.skuId,
          bills: billCount,
          sales: formatINR(schemeSales),
          benefit: formatINR(benefitGiven),
          roi: benefitGiven > 0 ? `${roi}x` : '—'
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const barData: ChartDatum[] = sortedRows.map((r) => {
      const benNum = Number(String(r.cells.benefit).replace(/[^0-9.-]/g, '')) || 0;
      return {
        id: r.id,
        label: String(r.cells.scheme),
        value: r.sortValue,
        secondaryValue: benNum,
        valueLabel: formatINR(r.sortValue),
        tone: r.tone,
        drillKey: r.drillKey,
        segments: [
          { key: 'sales', label: biText(lang, 'Sales', 'बिक्री'), value: r.sortValue, tone: 'good', patternIndex: 0 },
          { key: 'benefit', label: biText(lang, 'Benefit', 'छूट/फ्री'), value: benNum, tone: 'watch', patternIndex: 1 }
        ]
      };
    });

    return {
      id: 'scheme_sales_benefit',
      number: 12,
      categoryId: 'SALES_RETAILER',
      title: biText(lang, 'Scheme-Wise Sales & Benefit Given', 'Scheme-वार Sales और दिया गया लाभ'),
      subtitle: biText(lang, 'Sales generated vs discount/free-qty benefit per active scheme', 'हर Scheme से हुई बिक्री बनाम दी गई छूट या फ्री माल'),
      summaryCards: [
        { label: biText(lang, 'Active Schemes', 'सक्रिय Schemes'), value: String(dataset.schemes.length), tone: 'info' },
        { label: biText(lang, 'Scheme Sales', 'Scheme से Sales'), value: formatINR(round2(rows.reduce((s, r) => s + r.sortValue, 0))), tone: 'good' },
        { label: biText(lang, 'Benefit Given', 'दिया गया लाभ'), value: formatINR(round2(barData.reduce((s, d) => s + (d.secondaryValue ?? 0), 0))), tone: 'watch' }
      ],
      mainChart: {
        id: 'scheme-sales-benefit-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Sales vs Benefit Given per Scheme (₹)', 'हर Scheme: Sales बनाम लाभ (₹)'),
        unit: 'INR',
        seriesLabels: [biText(lang, 'Sales', 'बिक्री'), biText(lang, 'Benefit', 'लाभ')],
        data: barData
      },
      columns: [
        { key: 'scheme', label: biText(lang, 'Scheme', 'Scheme') },
        { key: 'product', label: biText(lang, 'Product', 'आइटम') },
        { key: 'bills', label: biText(lang, 'Bills', 'Bills'), align: 'right' },
        { key: 'sales', label: biText(lang, 'Sales', 'बिक्री'), align: 'right' },
        { key: 'benefit', label: biText(lang, 'Benefit', 'लाभ'), align: 'right' },
        { key: 'roi', label: biText(lang, 'Sales / Benefit', 'रिटर्न'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: biText(
        lang,
        'Submit principal scheme reimbursement claims for every rupee of benefit given above so margin stays protected.',
        'ऊपर दिए गए पूरे Scheme लाभ का Principal Claim तुरंत दर्ज करें ताकि आपका मार्जिन सुरक्षित रहे।'
      ),
      howCalculated: biText(
        lang,
        'Qualifying invoice lines (qty ≥ scheme minQty) sum into Scheme Sales. Benefit = line discount ₹ + (free qty × unit rate).',
        'Scheme शर्त (minQty) पूरी करने वाली Bill लाइन्स से Sales और छूट + फ्री पीस का मूल्य निकाला गया है।'
      ),
      emptyStateMessage: biText(lang, 'No trade schemes configured yet.', 'अभी कोई Trade Scheme नहीं बनाई गई है।'),
      emptyStateActionLabel: biText(lang, 'Create Schemes in Schemes & Transfer →', 'Schemes में नई स्कीम बनाएँ →'),
      emptyStateTargetTab: 'schemes',
      hasData: dataset.schemes.length > 0
    };
  }

  // ===== 13. DISCOUNT AND BELOW-COST SALES =====
  if (reportId === 'discount_below_cost') {
    const byDate = new Map<string, { gross: number; discount: number }>();
    for (const inv of invoices) {
      const cur = byDate.get(inv.invoiceDate) ?? { gross: 0, discount: 0 };
      for (const ln of inv.lines) {
        cur.gross = round2(cur.gross + ln.qty * ln.unitPrice);
        cur.discount = round2(cur.discount + ln.discountAmount);
      }
      byDate.set(inv.invoiceDate, cur);
    }

    const lineData: ChartDatum[] = Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([dt, val]) => {
        const pct = val.gross > 0 ? round2((val.discount / val.gross) * 100) : 0;
        return {
          id: dt,
          label: dt.slice(5),
          value: pct,
          valueLabel: `${pct}%`,
          tone: pct > 8 ? 'bad' : pct > 3 ? 'watch' : 'good',
          drillKey: dt
        };
      });

    const belowCostExcs = dataset.exceptions.filter(
      (e) => e.type === 'BELOW_COST_RATE' && isDateInRange(e.date, filters.fromDate, filters.toDate)
    );

    const rows: ReportTableRow[] = belowCostExcs.map((e) => ({
      id: e.id,
      drillKey: e.date,
      sortValue: e.amountINR ?? 0,
      sortLabel: e.entityReference ?? e.title,
      tone: e.resolved ? 'good' : 'bad',
      cells: {
        date: e.date,
        ref: e.entityReference ?? e.entityId,
        summary: e.problemSummary,
        reason: e.reason,
        amount: formatINR(e.amountINR ?? 0),
        status: e.status
      }
    }));

    const totalGross = Array.from(byDate.values()).reduce((s, v) => s + v.gross, 0);
    const totalDisc = Array.from(byDate.values()).reduce((s, v) => s + v.discount, 0);
    const blendedDiscPct = totalGross > 0 ? round2((totalDisc / totalGross) * 100) : 0;

    return {
      id: 'discount_below_cost',
      number: 13,
      categoryId: 'SALES_RETAILER',
      title: biText(lang, 'Discount & Below-Cost Sales', 'Discount और लागत से कम बिक्री'),
      subtitle: biText(lang, 'Daily discount % trend & below-cost rate exceptions list', 'रोज़ का Discount % ट्रेंड और लागत से कम Rate के Exceptions'),
      summaryCards: [
        { label: biText(lang, 'Blended Discount %', 'औसत Discount %'), value: `${blendedDiscPct}%`, tone: blendedDiscPct > 6 ? 'bad' : 'good' },
        { label: biText(lang, 'Total Discount ₹', 'कुल Discount ₹'), value: formatINR(totalDisc), tone: 'watch' },
        { label: biText(lang, 'Below-Cost Alerts', 'लागत से कम Bills'), value: String(belowCostExcs.length), tone: belowCostExcs.length > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'discount-trend-line',
        type: 'line',
        title: biText(lang, 'Discount % Over Time', 'समय के साथ Discount %'),
        unit: 'PCT',
        data: lineData
      },
      columns: [
        { key: 'date', label: biText(lang, 'Date', 'तारीख') },
        { key: 'ref', label: biText(lang, 'Bill Ref', 'Bill नंबर') },
        { key: 'summary', label: biText(lang, 'Details', 'विवरण') },
        { key: 'reason', label: biText(lang, 'Reason', 'कारण') },
        { key: 'amount', label: biText(lang, 'Amount', 'रकम'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: belowCostExcs.length > 0
        ? biText(lang, 'Review every pending Below-Cost exception in the Exceptions Register — lock price overrides to Owner Approval.', 'Exceptions रजिस्टर में हर Below-Cost एंट्री की जाँच करें और बिना Owner Approval कम Rate बंद करें।')
        : biText(lang, 'Zero below-cost leaks! Margins are well protected.', 'लागत से कम कोई बिक्री नहीं हुई — आपका मार्जिन सुरक्षित है।'),
      howCalculated: biText(
        lang,
        'Discount % = (Total Line Discount ₹ ÷ Gross Line Value ₹) × 100 per date. Below-Cost list reads all BELOW_COST_RATE entries from the Exceptions Register.',
        'Discount % = (कुल छूट ÷ कुल ग्रॉस वैल्यू) × 100। लागत से कम बिक्री की सूची Exceptions रजिस्टर से ली जाती है।'
      ),
      emptyStateMessage: biText(lang, 'No invoices or below-cost exceptions in this period.', 'इस अवधि में कोई Discount या Below-Cost एंट्री नहीं मिली।'),
      emptyStateActionLabel: biText(lang, 'Review Exceptions Register →', 'Exceptions रजिस्टर खोलें →'),
      emptyStateTargetTab: 'exceptions',
      hasData: lineData.length > 0 || rows.length > 0
    };
  }

  return null;
}
