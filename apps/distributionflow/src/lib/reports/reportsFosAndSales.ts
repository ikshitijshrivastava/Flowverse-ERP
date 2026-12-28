import { AppLanguage, FieldVisit, GSTInvoice } from '../../types/domain';
import { formatINR } from '../indianFormat';
import { computeWorkingDayPace } from '../istDate';
import { round2 } from '../gstEngine';

import { getNoOrderReasonLabel, getVisitOutcomeLabel } from '../fieldForceEngine';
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

import { computeExtendedSalesReport } from './reportsSalesExtended';

export function computeFosAndSalesReport(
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
  if (reportId === 'fos_daily_scorecard') {
    const plannedByFos = new Map<string, { name: string; planned: number; done: number; orders: number; collections: number }>();
    for (const b of dataset.beats) {
      if (!b.active) continue;
      if (filters.fosUid !== 'ALL' && b.assignedFosUid !== filters.fosUid) continue;
      if (filters.beatId !== 'ALL' && b.id !== filters.beatId) continue;
      const cur = plannedByFos.get(b.assignedFosUid) ?? { name: b.assignedFosName, planned: 0, done: 0, orders: 0, collections: 0 };
      cur.planned += b.retailerIds.length;
      plannedByFos.set(b.assignedFosUid, cur);
    }
    const outcomeCounts: Record<string, number> = {
      ORDER_TAKEN: 0,
      NO_ORDER: 0,
      PAYMENT_COLLECTED: 0,
      COMPLAINT: 0,
      NOT_VISITED: 0
    };
    for (const v of visits) {
      const fosName = v.salespersonName || v.salespersonUid;
      const cur = plannedByFos.get(v.salespersonUid) ?? { name: fosName, planned: 0, done: 0, orders: 0, collections: 0 };
      const oc = v.outcome ?? (v.status === 'ORDER_BOOKED' ? 'ORDER_TAKEN' : v.status === 'PLANNED' ? 'NOT_VISITED' : 'NO_ORDER');
      outcomeCounts[oc] = (outcomeCounts[oc] ?? 0) + 1;
      if (oc !== 'NOT_VISITED') cur.done += 1;
      if (oc === 'ORDER_TAKEN') cur.orders += 1;
      if (oc === 'PAYMENT_COLLECTED') cur.collections += 1;
      plannedByFos.set(v.salespersonUid, cur);
    }

    const totalPlanned = Array.from(plannedByFos.values()).reduce((s, x) => s + x.planned, 0);
    const totalDone = Array.from(plannedByFos.values()).reduce((s, x) => s + x.done, 0);
    const covPct = totalPlanned > 0 ? round2((totalDone / totalPlanned) * 100) : totalDone > 0 ? 100 : 0;

    const rows: ReportTableRow[] = Array.from(plannedByFos.entries()).map(([uid, info]) => {
      const pct = info.planned > 0 ? round2((info.done / info.planned) * 100) : info.done > 0 ? 100 : 0;
      const tone = pct >= 80 ? 'good' : pct >= 50 ? 'watch' : 'bad';
      return {
        id: uid,
        drillKey: uid,
        sortValue: info.done,
        sortLabel: info.name,
        tone,
        cells: {
          fos: info.name,
          planned: info.planned,
          done: info.done,
          orders: info.orders,
          collections: info.collections,
          coverage: `${pct}%`
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const barData: ChartDatum[] = sortedRows.map((r) => ({
      id: r.id,
      label: String(r.cells.fos),
      value: Number(r.cells.done),
      secondaryValue: Number(r.cells.planned),
      valueLabel: `${r.cells.done}/${r.cells.planned}`,
      statusTag: r.tone === 'good' ? biText(lang, 'Good', 'अच्छा') : r.tone === 'watch' ? biText(lang, 'Watch', 'ध्यान दें') : biText(lang, 'Low', 'कम'),
      tone: r.tone,
      drillKey: r.drillKey,
      detailText: `${r.cells.fos}: ${r.cells.done} done vs ${r.cells.planned} planned (${r.cells.coverage})`
    }));

    const donutData: ChartDatum[] = (['ORDER_TAKEN', 'NO_ORDER', 'PAYMENT_COLLECTED', 'NOT_VISITED'] as const)
      .map((oc) => ({
        id: oc,
        label: getVisitOutcomeLabel(oc, lang),
        value: outcomeCounts[oc] ?? 0,
        tone: (oc === 'ORDER_TAKEN' ? 'good' : oc === 'PAYMENT_COLLECTED' ? 'info' : oc === 'NO_ORDER' ? 'watch' : 'bad') as ChartDatum['tone'],
        drillKey: oc
      }))
      .filter((d) => d.value > 0);

    return {
      id: 'fos_daily_scorecard',
      number: 1,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Daily FOS Scorecard', 'दैनिक FOS Scorecard'),
      subtitle: biText(lang, 'Visits completed vs planned per FOS & call outcome split', 'हर FOS की पूरी बनाम तय Visits और Outcome का हिस्सा'),
      summaryCards: [
        { label: biText(lang, 'Planned Stops', 'तय दुकानें'), value: String(totalPlanned), tone: 'info' },
        { label: biText(lang, 'Visits Done', 'पूरी Visits'), value: String(totalDone), tone: 'good' },
        { label: biText(lang, 'Coverage %', 'कवरेज %'), value: `${covPct}%`, tone: covPct >= 75 ? 'good' : covPct >= 45 ? 'watch' : 'bad' },
        { label: biText(lang, 'Productive Orders', 'Order वाली Calls'), value: String(outcomeCounts.ORDER_TAKEN), tone: 'good' }
      ],
      mainChart: {
        id: 'fos-scorecard-bars',
        type: 'horizontal_bar',
        title: biText(lang, 'Visits Done vs Planned per FOS', 'हर FOS: पूरी बनाम तय Visits'),
        unit: 'COUNT',
        data: collapseTop10WithOthers(barData, lang)
      },
      secondaryChart: {
        id: 'fos-scorecard-donut',
        type: 'donut',
        title: biText(lang, 'Visit Outcomes Split', 'Visit Outcomes का बंटवारा'),
        unit: 'COUNT',
        data: donutData
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS नाम') },
        { key: 'planned', label: biText(lang, 'Planned', 'तय'), align: 'right' },
        { key: 'done', label: biText(lang, 'Done', 'पूरी'), align: 'right' },
        { key: 'orders', label: biText(lang, 'Orders', 'Orders'), align: 'right' },
        { key: 'collections', label: biText(lang, 'Collections', 'वसूली'), align: 'right' },
        { key: 'coverage', label: biText(lang, 'Coverage', 'कवरेज'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: covPct < 70
        ? biText(lang, 'Call any FOS below 70% coverage by 3 PM and reassign missed Class A outlets.', 'जिन FOS का कवरेज 70% से कम है, उन्हें दोपहर 3 बजे तक कॉल करें और छूटी Class A दुकानें पूरी कराएँ।')
        : biText(lang, 'Coverage is healthy — review No-Order visits to convert them into orders tomorrow.', 'कवरेज अच्छा है — No-Order दुकानों की समीक्षा करें ताकि कल Order मिल सके।'),
      howCalculated: biText(
        lang,
        'Planned = stops assigned in active Beat Plans per FOS. Done = logged visits where outcome is not "Not Visited". Coverage % = (Done ÷ Planned) × 100.',
        'तय (Planned) = सक्रिय Beat Plans की दुकानें। पूरी (Done) = दर्ज Visits (Not Visited छोड़कर)। कवरेज % = (पूरी ÷ तय) × 100।'
      ),
      emptyStateMessage: biText(lang, 'No beat plans or field visits logged yet for this period.', 'इस अवधि के लिए अभी कोई Beat Plan या Visit लॉग नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Open Field Sales (SFA) to log visits →', 'Visit लॉग करने के लिए Field Sales (SFA) खोलें →'),
      emptyStateTargetTab: 'sfa',
      hasData: sortedRows.length > 0 && (totalPlanned > 0 || totalDone > 0)
    };
  }

  // ===== 2. BEAT ADHERENCE AND COVERAGE =====
  if (reportId === 'beat_adherence') {
    const visitedIds = new Set(visits.filter((v) => v.outcome !== 'NOT_VISITED').map((v) => v.retailerId));
    const filteredBeats = dataset.beats.filter((b) => {
      if (!b.active) return false;
      if (filters.fosUid !== 'ALL' && b.assignedFosUid !== filters.fosUid) return false;
      if (filters.beatId !== 'ALL' && b.id !== filters.beatId) return false;
      return true;
    });

    const beatChartData: ChartDatum[] = filteredBeats.map((b) => {
      const planned = b.retailerIds.length;
      const actual = b.retailerIds.filter((rid) => visitedIds.has(rid)).length;
      const pct = planned > 0 ? round2((actual / planned) * 100) : 0;
      const tone = pct >= 80 ? 'good' : pct >= 50 ? 'watch' : 'bad';
      return {
        id: b.id,
        label: b.name,
        value: actual,
        secondaryValue: planned,
        valueLabel: `${actual}/${planned}`,
        statusTag: `${pct}%`,
        tone,
        drillKey: b.id,
        segments: [
          { key: 'planned', label: biText(lang, 'Planned', 'तय'), value: planned, tone: 'info', patternIndex: 0 },
          { key: 'actual', label: biText(lang, 'Actual', 'पूरी'), value: actual, tone: 'good', patternIndex: 1 }
        ],
        detailText: `${b.name} (${b.dayOfWeek}): ${actual} actual vs ${planned} planned`
      };
    });

    // Repeatedly missed outlets: in active beats but not visited in window
    const missedRows: ReportTableRow[] = [];
    for (const b of filteredBeats) {
      for (const rid of b.retailerIds) {
        if (!visitedIds.has(rid)) {
          const ret = retMap.get(rid);
          if (!ret || !filterRetailerByMeta(ret, filters, null)) continue;
          const daysSince = ret.lastVisitDate ? Math.max(0, diffDaysIso(ret.lastVisitDate, refDate)) : 30;
          missedRows.push({
            id: `${b.id}_${rid}`,
            drillKey: b.id,
            sortValue: daysSince,
            sortLabel: ret.name,
            tone: daysSince >= 14 ? 'bad' : 'watch',
            phoneForCall: ret.phone,
            cells: {
              retailer: ret.name,
              beat: `${b.name} (${b.dayOfWeek})`,
              fos: b.assignedFosName,
              outletClass: `Class ${ret.outletClass ?? 'B'}`,
              lastVisit: ret.lastVisitDate ?? biText(lang, 'Never', 'कभी नहीं'),
              missedDays: `${daysSince}d`
            }
          });
        }
      }
    }

    const totalPlanned = filteredBeats.reduce((s, b) => s + b.retailerIds.length, 0);
    const totalActual = beatChartData.reduce((s, d) => s + d.value, 0);
    const adherencePct = totalPlanned > 0 ? round2((totalActual / totalPlanned) * 100) : 0;

    return {
      id: 'beat_adherence',
      number: 2,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Beat Adherence & Coverage', 'Beat पालन और कवरेज'),
      subtitle: biText(lang, 'Planned vs actual visits per beat & repeatedly missed outlets', 'हर Beat में तय बनाम पूरी Visits और छूटी हुई दुकानें'),
      summaryCards: [
        { label: biText(lang, 'Active Beats', 'सक्रिय Beats'), value: String(filteredBeats.length), tone: 'info' },
        { label: biText(lang, 'Adherence %', 'Beat पालन %'), value: `${adherencePct}%`, tone: adherencePct >= 75 ? 'good' : adherencePct >= 45 ? 'watch' : 'bad' },
        { label: biText(lang, 'Missed Outlets', 'छूटी दुकानें'), value: String(missedRows.length), tone: missedRows.length > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'beat-adherence-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Planned vs Actual Visits per Beat', 'हर Beat: तय बनाम पूरी Visits'),
        unit: 'COUNT',
        seriesLabels: [biText(lang, 'Planned', 'तय'), biText(lang, 'Actual', 'पूरी')],
        data: collapseTop10WithOthers(beatChartData, lang)
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Missed Outlet', 'छूटी दुकान') },
        { key: 'beat', label: biText(lang, 'Beat', 'Beat') },
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'outletClass', label: biText(lang, 'Class', 'Class') },
        { key: 'lastVisit', label: biText(lang, 'Last Visit', 'पिछली Visit') },
        { key: 'missedDays', label: biText(lang, 'Gap', 'दिन'), align: 'right' }
      ],
      rows: applyRowSort(missedRows, filters.sortBy),
      whatToDo: missedRows.length > 0
        ? biText(lang, `Prioritize the ${missedRows.length} missed outlet(s) on tomorrow's first 2 hours of the beat.`, `कल सुबह पहले 2 घंटे में इन ${missedRows.length} छूटी दुकानों पर सबसे पहले Visit करवाएँ।`)
        : biText(lang, '100% beat outlets covered — keep the momentum going!', 'सभी Beat दुकानें कवर हो चुकी हैं — बहुत बढ़िया!'),
      howCalculated: biText(
        lang,
        'Planned = retailers listed in each active Beat Plan. Actual = distinct beat retailers with a completed visit in the selected period. Missed Outlets = beat stops with 0 completed visits.',
        'तय = Beat Plan की कुल दुकानें। पूरी = चुनी अवधि में Visit की गई दुकानें। छूटी दुकानें = जिन पर 0 Visit हुई।'
      ),
      emptyStateMessage: biText(lang, 'No active beat plans configured yet.', 'अभी कोई Beat Plan नहीं बनाया गया है।'),
      emptyStateActionLabel: biText(lang, 'Create Beat Plans in Field Sales (SFA) →', 'Field Sales (SFA) में Beat Plan बनाएँ →'),
      emptyStateTargetTab: 'sfa',
      hasData: filteredBeats.length > 0
    };
  }

  // ===== 3. TARGET VS ACHIEVEMENT =====
  if (reportId === 'target_vs_achievement') {
    const filteredTargets = dataset.targets.filter((t) => filters.fosUid === 'ALL' || t.salespersonUid === filters.fosUid);
    const totalSalesTgt = filteredTargets.reduce((s, t) => s + t.targetAmount, 0);
    const totalSalesAch = filteredTargets.reduce((s, t) => s + t.achievedAmount, 0);
    const totalCollTgt = filteredTargets.reduce((s, t) => s + (t.collectionTargetAmount ?? 0), 0);
    const totalCollAch = filteredTargets.reduce((s, t) => s + (t.collectionAchievedAmount ?? 0), 0);
    const overallPct = totalSalesTgt > 0 ? round2((totalSalesAch / totalSalesTgt) * 100) : 0;

    const progressData: ChartDatum[] = filteredTargets.map((t) => {
      const pct = t.targetAmount > 0 ? round2((t.achievedAmount / t.targetAmount) * 100) : 0;
      const tone = pct >= 90 ? 'good' : pct >= 65 ? 'watch' : 'bad';
      return {
        id: t.id,
        label: t.salespersonName,
        value: t.achievedAmount,
        maxValue: Math.max(1, t.targetAmount),
        valueLabel: `${pct}% (${formatINR(t.achievedAmount)})`,
        statusTag: tone === 'good' ? biText(lang, 'On Track', 'लक्ष्य पर') : tone === 'watch' ? biText(lang, 'Watch', 'ध्यान दें') : biText(lang, 'Behind', 'पीछे'),
        tone,
        drillKey: t.salespersonUid,
        detailText: `Sales ${formatINR(t.achievedAmount)}/${formatINR(t.targetAmount)} • Coll ${formatINR(t.collectionAchievedAmount ?? 0)}/${formatINR(t.collectionTargetAmount ?? 0)}`
      };
    });

    // Working-day target pace (excludes Sundays & Owner-listed holidays in Settings — never 4 equal weeks!)
    const activeTargetMonth = filteredTargets[0]?.month || refDate.slice(0, 7);
    const workingPace = computeWorkingDayPace(
      refDate,
      dataset.companySettings?.holidays ?? [],
      activeTargetMonth
    );
    const expectedSalesToDate =
      workingPace.totalWorkingDays > 0
        ? round2((totalSalesTgt * workingPace.workingDaysElapsed) / workingPace.totalWorkingDays)
        : 0;
    const paceDeltaPct =
      expectedSalesToDate > 0
        ? round2(((totalSalesAch - expectedSalesToDate) / expectedSalesToDate) * 100)
        : totalSalesAch > 0
          ? 100
          : 0;

    const monthInvs = invoices.filter((inv) => inv.invoiceDate.startsWith(workingPace.monthIso));
    const monthInvsTotal = round2(monthInvs.reduce((s, inv) => s + inv.grandTotal, 0));
    const wdList = workingPace.workingDates;
    const checkpointIndices = (() => {
      if (wdList.length === 0) return [] as number[];
      const rawIdx = [
        0,
        Math.floor((wdList.length - 1) * 0.25),
        Math.floor((wdList.length - 1) * 0.5),
        Math.floor((wdList.length - 1) * 0.75),
        wdList.length - 1
      ];
      return Array.from(new Set(rawIdx)).sort((a, b) => a - b);
    })();

    const paceLineData: ChartDatum[] = checkpointIndices.map((wdIdx) => {
      const wdDate = wdList[wdIdx];
      const workingDaysAtPoint = wdIdx + 1;
      const requiredPaceAtPoint =
        workingPace.totalWorkingDays > 0
          ? round2((totalSalesTgt * workingDaysAtPoint) / workingPace.totalWorkingDays)
          : 0;
      const actualFromInvs = round2(
        monthInvs.filter((inv) => inv.invoiceDate.slice(0, 10) <= wdDate).reduce((s, inv) => s + inv.grandTotal, 0)
      );
      const cumActual =
        monthInvsTotal > 0
          ? actualFromInvs
          : wdDate <= refDate && workingPace.workingDaysElapsed > 0
            ? round2((totalSalesAch * Math.min(workingDaysAtPoint, workingPace.workingDaysElapsed)) / workingPace.workingDaysElapsed)
            : totalSalesAch;
      return {
        id: `wd-${workingDaysAtPoint}`,
        label: biText(lang, `WD ${workingDaysAtPoint} (${wdDate.slice(5)})`, `दिन ${workingDaysAtPoint} (${wdDate.slice(5)})`),
        value: cumActual,
        secondaryValue: requiredPaceAtPoint,
        valueLabel: formatINR(cumActual),
        tone: cumActual >= requiredPaceAtPoint * 0.9 ? 'good' : 'watch',
        drillKey: wdDate,
        detailText: `${wdDate}: Actual ${formatINR(cumActual)} vs Working-Day Pace ${formatINR(requiredPaceAtPoint)} (${workingDaysAtPoint}/${workingPace.totalWorkingDays} WD)`
      };
    });

    const rows: ReportTableRow[] = filteredTargets.map((t) => {
      const sPct = t.targetAmount > 0 ? round2((t.achievedAmount / t.targetAmount) * 100) : 0;
      const cPct = (t.collectionTargetAmount ?? 0) > 0 ? round2(((t.collectionAchievedAmount ?? 0) / (t.collectionTargetAmount ?? 1)) * 100) : 0;
      return {
        id: t.id,
        drillKey: t.salespersonUid,
        sortValue: sPct,
        sortLabel: t.salespersonName,
        tone: sPct >= 90 ? 'good' : sPct >= 65 ? 'watch' : 'bad',
        cells: {
          fos: `${t.salespersonName} (${t.month})`,
          sales: `${formatINR(t.achievedAmount)} / ${formatINR(t.targetAmount)} (${sPct}%)`,
          collection: `${formatINR(t.collectionAchievedAmount ?? 0)} / ${formatINR(t.collectionTargetAmount ?? 0)} (${cPct}%)`,
          newOutlets: `${t.newRetailersAchieved ?? 0} / ${t.newRetailersTarget ?? 0}`,
          lpc: `${t.linesPerCallAchieved ?? 0} / ${t.linesPerCallTarget ?? 0}`
        }
      };
    });

    return {
      id: 'target_vs_achievement',
      number: 3,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Target vs Achievement', 'Target बनाम Achievement'),
      subtitle: biText(lang, 'Sales, collection & new outlets progress bars + month-end pace line', 'Sales, वसूली व नए ग्राहक Progress Bar और महीने की रफ़्तार'),
      summaryCards: [
        { label: biText(lang, 'Sales Achieved', 'कुल Sales'), value: formatINR(totalSalesAch), sublabel: `${overallPct}% of ${formatINR(totalSalesTgt)}`, tone: overallPct >= workingPace.expectedPacePct * 0.9 ? 'good' : 'watch' },
        {
          label: biText(lang, 'Working-Day Pace', 'Working-Day रफ़्तार'),
          value: `${workingPace.expectedPacePct}%`,
          sublabel: biText(
            lang,
            `${workingPace.workingDaysElapsed}/${workingPace.totalWorkingDays} working days (${formatINR(expectedSalesToDate)} expected • ${paceDeltaPct >= 0 ? '+' : ''}${paceDeltaPct}%)`,
            `${workingPace.workingDaysElapsed}/${workingPace.totalWorkingDays} Working Days (${formatINR(expectedSalesToDate)} अपेक्षित)`
          ),
          tone: totalSalesAch >= expectedSalesToDate * 0.95 ? 'good' : 'watch'
        },
        { label: biText(lang, 'Collection Achieved', 'कुल वसूली'), value: formatINR(totalCollAch), sublabel: `Target ${formatINR(totalCollTgt)}`, tone: 'info' },
        { label: biText(lang, 'Gap to Target', 'लक्ष्य से अंतर'), value: formatINR(Math.max(0, totalSalesTgt - totalSalesAch)), sublabel: biText(lang, `${workingPace.workingDaysRemaining} working days left`, `${workingPace.workingDaysRemaining} Working Days बाकी`), tone: totalSalesAch >= totalSalesTgt ? 'good' : 'watch' }
      ],
      mainChart: {
        id: 'target-progress-bars',
        type: 'progress_gauge',
        gaugeMode: false,
        title: biText(lang, 'Sales Target Progress per FOS', 'हर FOS का Sales Target प्रोग्रेस'),
        unit: 'INR',
        data: progressData
      },
      secondaryChart: {
        id: 'target-pace-line',
        type: 'line',
        title: biText(lang, 'Cumulative Sales vs Required Month-End Pace', 'कुल Sales बनाम ज़रूरी मासिक रफ़्तार'),
        unit: 'INR',
        seriesLabels: [biText(lang, 'Actual Sales', 'असली Sales'), biText(lang, 'Required Pace', 'ज़रूरी रफ़्तार')],
        data: paceLineData
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS (Month)', 'FOS (महीना)') },
        { key: 'sales', label: biText(lang, 'Sales', 'Sales'), align: 'right' },
        { key: 'collection', label: biText(lang, 'Collection', 'वसूली'), align: 'right' },
        { key: 'newOutlets', label: biText(lang, 'New Outlets', 'नए Customer'), align: 'right' },
        { key: 'lpc', label: biText(lang, 'Lines/Call', 'Lines/Call'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: overallPct < 80
        ? biText(lang, 'Focus reps below 80% on top-10 Class A accounts and run a combo scheme push this week.', '80% से नीचे वाले FOS को Top-10 Class A दुकानों पर भेजें और इस हफ़्ते Scheme ऑफर चलाएँ।')
        : biText(lang, 'Team is tracking well — lock pending collections so incentives qualify cleanly.', 'टीम बढ़िया रफ़्तार पर है — बकाया वसूली पूरी करें ताकि Incentive पक्का हो।'),
      howCalculated: biText(
        lang,
        `Working-Day Pace % = (Working Days Elapsed ÷ Total Working Days in ${workingPace.monthIso}) × 100 = (${workingPace.workingDaysElapsed} ÷ ${workingPace.totalWorkingDays}) × 100 = ${workingPace.expectedPacePct}% (excluding ${workingPace.sundaysCount} Sundays + ${workingPace.holidaysExcludedCount} Owner-listed holiday(s) in Settings). Required Pace = Monthly Target × (${workingPace.workingDaysElapsed} ÷ ${workingPace.totalWorkingDays}) = ${formatINR(expectedSalesToDate)}. Achievement % = (Achieved ÷ Monthly Target) × 100.`,
        `Working-Day रफ़्तार % = (बीते Working Days ÷ ${workingPace.monthIso} के कुल Working Days) × 100 = (${workingPace.workingDaysElapsed} ÷ ${workingPace.totalWorkingDays}) × 100 = ${workingPace.expectedPacePct}% (${workingPace.sundaysCount} रविवार और Settings की ${workingPace.holidaysExcludedCount} छुट्टी छोड़कर)। ज़रूरी Pace = मासिक Target × (${workingPace.workingDaysElapsed} ÷ ${workingPace.totalWorkingDays}) = ${formatINR(expectedSalesToDate)}। Achievement % = (हासिल ÷ मासिक Target) × 100।`
      ),
      emptyStateMessage: biText(lang, 'No monthly FOS targets have been set yet.', 'अभी कोई मासिक FOS Target सेट नहीं किया गया है।'),
      emptyStateActionLabel: biText(lang, 'Set Monthly Targets in Field Sales (SFA) →', 'Field Sales (SFA) में Monthly Target सेट करें →'),
      emptyStateTargetTab: 'sfa',
      hasData: filteredTargets.length > 0
    };
  }

  // ===== 4. STRIKE RATE AND NO-ORDER REASONS =====
  if (reportId === 'strike_rate_no_order') {
    const fosStats = new Map<string, { name: string; calls: number; orders: number; noOrders: number }>();
    const reasonCounts = new Map<string, number>();

    for (const v of visits) {
      if (v.outcome === 'NOT_VISITED') continue;
      const name = v.salespersonName || v.salespersonUid;
      const cur = fosStats.get(v.salespersonUid) ?? { name, calls: 0, orders: 0, noOrders: 0 };
      cur.calls += 1;
      if (v.outcome === 'ORDER_TAKEN' || v.status === 'ORDER_BOOKED') cur.orders += 1;
      if (v.outcome === 'NO_ORDER') {
        cur.noOrders += 1;
        const rKey = v.noOrderReason ?? 'STOCK_AVAILABLE';
        reasonCounts.set(rKey, (reasonCounts.get(rKey) ?? 0) + 1);
      }
      fosStats.set(v.salespersonUid, cur);
    }

    const totalCalls = Array.from(fosStats.values()).reduce((s, x) => s + x.calls, 0);
    const totalOrders = Array.from(fosStats.values()).reduce((s, x) => s + x.orders, 0);
    const overallStrike = totalCalls > 0 ? round2((totalOrders / totalCalls) * 100) : 0;

    const rows: ReportTableRow[] = Array.from(fosStats.entries()).map(([uid, s]) => {
      const sr = s.calls > 0 ? round2((s.orders / s.calls) * 100) : 0;
      const tone = sr >= 60 ? 'good' : sr >= 35 ? 'watch' : 'bad';
      return {
        id: uid,
        drillKey: uid,
        sortValue: sr,
        sortLabel: s.name,
        tone,
        cells: {
          fos: s.name,
          calls: s.calls,
          orders: s.orders,
          noOrders: s.noOrders,
          strikeRate: `${sr}%`
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const barData: ChartDatum[] = sortedRows.map((r) => ({
      id: r.id,
      label: String(r.cells.fos),
      value: r.sortValue,
      valueLabel: `${r.sortValue}%`,
      statusTag: r.tone === 'good' ? biText(lang, 'Strong', 'मज़बूत') : r.tone === 'watch' ? biText(lang, 'Watch', 'ध्यान दें') : biText(lang, 'Low', 'कम'),
      tone: r.tone,
      drillKey: r.drillKey
    }));

    const donutData: ChartDatum[] = Array.from(reasonCounts.entries()).map(([reason, count]) => ({
      id: reason,
      label: getNoOrderReasonLabel(reason as FieldVisit['noOrderReason'], lang),
      value: count,
      tone: reason === 'OWES_PAYMENT' || reason === 'PRICE_ISSUE' ? 'bad' : 'watch',
      drillKey: reason
    }));

    return {
      id: 'strike_rate_no_order',
      number: 4,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Strike Rate & No-Order Reasons', 'Strike Rate और No-Order कारण'),
      subtitle: biText(lang, 'Order conversion % per FOS & breakdown of why shops did not buy', 'हर FOS का Order कन्वर्ज़न % और दुकान से Order न मिलने के कारण'),
      summaryCards: [
        { label: biText(lang, 'Overall Strike Rate', 'कुल Strike Rate'), value: `${overallStrike}%`, tone: overallStrike >= 55 ? 'good' : overallStrike >= 30 ? 'watch' : 'bad' },
        { label: biText(lang, 'Total Calls', 'कुल Calls'), value: String(totalCalls), tone: 'info' },
        { label: biText(lang, 'No-Order Calls', 'बिना Order Calls'), value: String(Array.from(reasonCounts.values()).reduce((a, b) => a + b, 0)), tone: 'watch' }
      ],
      mainChart: {
        id: 'strike-rate-bar',
        type: 'bar',
        title: biText(lang, 'Strike Rate % per FOS', 'हर FOS का Strike Rate %'),
        unit: 'PCT',
        data: barData
      },
      secondaryChart: {
        id: 'no-order-reasons-donut',
        type: 'donut',
        title: biText(lang, 'No-Order Reasons', 'Order न मिलने के कारण'),
        unit: 'COUNT',
        data: donutData
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'calls', label: biText(lang, 'Total Calls', 'कुल Calls'), align: 'right' },
        { key: 'orders', label: biText(lang, 'Orders', 'Orders'), align: 'right' },
        { key: 'noOrders', label: biText(lang, 'No Order', 'No Order'), align: 'right' },
        { key: 'strikeRate', label: biText(lang, 'Strike Rate', 'Strike Rate'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: biText(
        lang,
        'If "Owes Payment" leads no-order reasons, collect partial UPI first; if "Price Issue", share active slab schemes.',
        'अगर "पुराना Payment बाकी" मुख्य कारण है तो पहले आंशिक UPI वसूली करें; "Rate मसला" हो तो सक्रिय Scheme दिखाएँ।'
      ),
      howCalculated: biText(
        lang,
        'Strike Rate % = (Visits with Order Taken ÷ Total Completed Visits) × 100. No-Order Reasons count each reason picked on No-Order calls.',
        'Strike Rate % = (Order वाली Visits ÷ कुल पूरी Visits) × 100।'
      ),
      emptyStateMessage: biText(lang, 'No completed visits recorded yet to compute strike rate.', 'Strike Rate निकालने के लिए अभी कोई Visit लॉग नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Log Visits in Field Sales (SFA) →', 'Field Sales (SFA) में Visit लॉग करें →'),
      emptyStateTargetTab: 'sfa',
      hasData: totalCalls > 0
    };
  }

  // ===== 5. CALL PRODUCTIVITY TREND =====
  if (reportId === 'call_productivity_trend') {
    const byWeek = new Map<string, { calls: number; productive: number; linesSum: number; lineOrders: number }>();
    for (const v of visits) {
      if (v.outcome === 'NOT_VISITED') continue;
      const wk = weekBucketLabel(v.date);
      const cur = byWeek.get(wk) ?? { calls: 0, productive: 0, linesSum: 0, lineOrders: 0 };
      cur.calls += 1;
      if (v.outcome === 'ORDER_TAKEN' || v.status === 'ORDER_BOOKED') {
        cur.productive += 1;
        cur.linesSum += v.linesCount ?? 2;
        cur.lineOrders += 1;
      }
      byWeek.set(wk, cur);
    }
    // Supplement with invoice lines if visits are sparse
    for (const inv of invoices) {
      const wk = weekBucketLabel(inv.invoiceDate);
      const cur = byWeek.get(wk) ?? { calls: 0, productive: 0, linesSum: 0, lineOrders: 0 };
      if (cur.calls === 0) {
        cur.calls += 1;
        cur.productive += 1;
        cur.linesSum += Math.max(1, inv.lines.length);
        cur.lineOrders += 1;
      }
      byWeek.set(wk, cur);
    }

    const weeks = Array.from(byWeek.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const rows: ReportTableRow[] = weeks.map(([wk, s]) => {
      const prodPct = s.calls > 0 ? round2((s.productive / s.calls) * 100) : 0;
      const avgLpc = s.lineOrders > 0 ? round2(s.linesSum / s.lineOrders) : 0;
      return {
        id: wk,
        drillKey: wk,
        sortValue: prodPct,
        sortLabel: wk,
        tone: prodPct >= 60 ? 'good' : 'watch',
        cells: {
          week: wk,
          calls: s.calls,
          productive: s.productive,
          productivePct: `${prodPct}%`,
          lpc: avgLpc
        }
      };
    });

    const lineData: ChartDatum[] = weeks.map(([wk, s]) => {
      const prodPct = s.calls > 0 ? round2((s.productive / s.calls) * 100) : 0;
      const avgLpc = s.lineOrders > 0 ? round2(s.linesSum / s.lineOrders) : 0;
      return {
        id: wk,
        label: wk,
        value: prodPct,
        secondaryValue: avgLpc,
        valueLabel: `${prodPct}%`,
        drillKey: wk,
        detailText: `${wk}: ${prodPct}% productive • ${avgLpc} lines/call`
      };
    });

    const avgProd = rows.length > 0 ? round2(rows.reduce((s, r) => s + r.sortValue, 0) / rows.length) : 0;
    const avgLpcAll = rows.length > 0 ? round2(rows.reduce((s, r) => s + Number(r.cells.lpc), 0) / rows.length) : 0;

    return {
      id: 'call_productivity_trend',
      number: 5,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'Call Productivity Trend', 'Call प्रोडक्टिविटी ट्रेंड'),
      subtitle: biText(lang, 'Weekly productive calls % and average lines per call', 'साप्ताहिक प्रोडक्टिव Calls % और औसत Lines per Call'),
      summaryCards: [
        { label: biText(lang, 'Avg Productive %', 'औसत प्रोडक्टिव %'), value: `${avgProd}%`, tone: avgProd >= 60 ? 'good' : 'watch' },
        { label: biText(lang, 'Avg Lines / Call', 'औसत Lines / Call'), value: String(avgLpcAll), tone: avgLpcAll >= 3 ? 'good' : 'watch' },
        { label: biText(lang, 'Weeks Tracked', 'कुल सप्ताह'), value: String(weeks.length), tone: 'info' }
      ],
      mainChart: {
        id: 'call-productivity-line',
        type: 'line',
        title: biText(lang, 'Weekly Productive Calls % & Lines per Call', 'साप्ताहिक प्रोडक्टिव Calls % और Lines/Call'),
        unit: 'PCT',
        seriesLabels: [biText(lang, 'Productive %', 'प्रोडक्टिव %'), biText(lang, 'Lines / Call', 'Lines / Call')],
        data: lineData
      },
      columns: [
        { key: 'week', label: biText(lang, 'Week', 'सप्ताह') },
        { key: 'calls', label: biText(lang, 'Calls', 'Calls'), align: 'right' },
        { key: 'productive', label: biText(lang, 'Productive', 'प्रोडक्टिव'), align: 'right' },
        { key: 'productivePct', label: biText(lang, 'Productive %', 'प्रोडक्टिव %'), align: 'right' },
        { key: 'lpc', label: biText(lang, 'Lines / Call', 'Lines / Call'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: avgLpcAll < 3.5
        ? biText(lang, 'Coach FOS to pitch 2 must-sell SKUs on every call to lift average lines per call above 4.', 'हर FOS को हर दुकान पर 2 ज़रूरी SKUs साथ में पिच करने की सलाह दें ताकि Lines/Call 4 के पार जाए।')
        : biText(lang, 'Great range selling! Keep cross-selling new launches to Class A & B outlets.', 'बढ़िया रेंज सेलिंग! Class A व B दुकानों में नए आइटम जोड़ते रहें।'),
      howCalculated: biText(
        lang,
        'Weekly Productive % = (Order Calls ÷ Total Calls) × 100 grouped by calendar week. Lines / Call = Total SKU lines ordered ÷ Order Calls.',
        'साप्ताहिक प्रोडक्टिव % = (Order Calls ÷ कुल Calls) × 100। Lines/Call = कुल आइटम लाइन्स ÷ Order Calls।'
      ),
      emptyStateMessage: biText(lang, 'No weekly visit or billing activity yet.', 'साप्ताहिक ट्रेंड के लिए अभी कोई Visit या Bill डेटा नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Log Field Visits in SFA →', 'SFA में Visit लॉग करें →'),
      emptyStateTargetTab: 'sfa',
      hasData: weeks.length > 0
    };
  }

  // ===== 6. NEW RETAILER ADDS =====
  if (reportId === 'new_retailer_adds') {
    const filteredTargets = dataset.targets.filter((t) => filters.fosUid === 'ALL' || t.salespersonUid === filters.fosUid);
    const invoicedRetailerIds = new Set(dataset.invoices.filter((i) => i.status !== 'CANCELLED').map((i) => i.retailerId));
    const filteredRetailers = dataset.retailers.filter((r) => filterRetailerByMeta(r, filters, beatSet));
    const convertedCount = filteredRetailers.filter((r) => invoicedRetailerIds.has(r.id) || Boolean(r.lastOrderDate)).length;
    const convPct = filteredRetailers.length > 0 ? round2((convertedCount / filteredRetailers.length) * 100) : 0;

    const rows: ReportTableRow[] = filteredTargets.map((t) => {
      const added = t.newRetailersAchieved ?? 0;
      const target = t.newRetailersTarget ?? 0;
      const weeklyAvg = round2(added / 4);
      const tone = target > 0 && added >= target ? 'good' : added > 0 ? 'watch' : 'bad';
      return {
        id: t.id,
        drillKey: t.salespersonUid,
        sortValue: added,
        sortLabel: t.salespersonName,
        tone,
        cells: {
          fos: t.salespersonName,
          month: t.month,
          added,
          target,
          perWeek: weeklyAvg,
          firstOrderConv: `${convPct}%`
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const barData: ChartDatum[] = sortedRows.map((r) => ({
      id: r.id,
      label: String(r.cells.fos),
      value: Number(r.cells.added),
      secondaryValue: Number(r.cells.target),
      valueLabel: `${r.cells.added} (${r.cells.perWeek}/wk)`,
      tone: r.tone,
      drillKey: r.drillKey
    }));

    return {
      id: 'new_retailer_adds',
      number: 6,
      categoryId: 'FOS_PRODUCTIVITY',
      title: biText(lang, 'New Retailer Adds & Conversion', 'नए Retailers और First-Order कन्वर्ज़न'),
      subtitle: biText(lang, 'New outlets added per FOS per week & first-order conversion %', 'हर FOS द्वारा जोड़े गए नए ग्राहक (साप्ताहिक) और पहला Order %'),
      summaryCards: [
        { label: biText(lang, 'Total New Adds', 'कुल नए Retailers'), value: String(rows.reduce((s, r) => s + Number(r.cells.added), 0)), tone: 'good' },
        { label: biText(lang, '1st-Order Conversion', '1st-Order कन्वर्ज़न'), value: `${convPct}%`, tone: convPct >= 60 ? 'good' : 'watch' },
        { label: biText(lang, 'Active Retailers', 'सक्रिय दुकानें'), value: String(filteredRetailers.length), tone: 'info' }
      ],
      mainChart: {
        id: 'new-retailers-bar',
        type: 'bar',
        title: biText(lang, 'New Retailers Added per FOS', 'हर FOS द्वारा जोड़े नए Retailers'),
        unit: 'COUNT',
        data: barData
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'month', label: biText(lang, 'Month', 'महीना') },
        { key: 'added', label: biText(lang, 'Added', 'जोड़े'), align: 'right' },
        { key: 'target', label: biText(lang, 'Target', 'लक्ष्य'), align: 'right' },
        { key: 'perWeek', label: biText(lang, 'Avg / Week', 'औसत / हफ़्ता'), align: 'right' },
        { key: 'firstOrderConv', label: biText(lang, '1st Order %', '1st Order %'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: biText(
        lang,
        'Follow up with newly added outlets that have zero invoices yet — offer a small trial pack order on the next beat.',
        'जिन नए Retailers का अभी पहला Bill नहीं बना है, उन्हें अगले Beat पर छोटा ट्रायल ऑर्डर दें।'
      ),
      howCalculated: biText(
        lang,
        'Weekly Rate = New Retailers Added ÷ 4 weeks. First-Order Conversion % = (Retailers with ≥ 1 invoice or lastOrderDate ÷ Total Active Retailers) × 100.',
        'साप्ताहिक औसत = नए Retailers ÷ 4। 1st-Order कन्वर्ज़न % = (कम से कम 1 Order वाले Retailers ÷ कुल Retailers) × 100।'
      ),
      emptyStateMessage: biText(lang, 'No FOS new-retailer targets or additions recorded yet.', 'अभी कोई नया Retailer Target या Entry दर्ज नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Add Retailers in Masters →', 'Masters में नए Retailer जोड़ें →'),
      emptyStateTargetTab: 'masters',
      hasData: sortedRows.length > 0
    };
  }

  // ===== 7. FOS INCENTIVE STATEMENT =====
  return computeExtendedSalesReport(reportId, dataset, filters, lang);
}
