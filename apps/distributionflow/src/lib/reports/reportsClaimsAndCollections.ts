import { AppLanguage } from '../../types/domain';
import { formatINR } from '../indianFormat';
import { round2 } from '../gstEngine';
import { calculateClaimAgeing, getClaimTypeLabel } from '../fieldForceEngine';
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

export function computeClaimsAndCollectionsReport(
  reportId: ReportId,
  dataset: ReportDataset,
  filters: ReportFilters,
  lang: AppLanguage
): ComputedReport | null {
  const refDate = resolveReferenceDate(dataset, filters);
  const principalMap = new Map(dataset.principals.map((p) => [p.id, p]));
  const retMap = new Map(dataset.retailers.map((r) => [r.id, r]));
  const beatSet = buildBeatRetailerSet(dataset.beats, filters);

  const filteredClaims = dataset.claims.filter((c) => isDateInRange(c.submittedDate || c.date, filters.fromDate, filters.toDate));
  const filteredInvoices = dataset.invoices.filter((inv) => {
    if (inv.status === 'CANCELLED') return false;
    if (!isDateInRange(inv.invoiceDate, filters.fromDate, filters.toDate)) return false;
    return filterRetailerByMeta(retMap.get(inv.retailerId), filters, beatSet);
  });
  const filteredPayments = dataset.payments.filter((p) => {
    if (p.reconciliationStatus === 'REVERSED') return false;
    if (!isDateInRange(p.date, filters.fromDate, filters.toDate)) return false;
    if (filters.fosUid !== 'ALL' && p.collectedByUid && p.collectedByUid !== filters.fosUid) return false;
    return filterRetailerByMeta(retMap.get(p.retailerId), filters, beatSet);
  });

  // ===== 14. PENDING CLAIM SETTLEMENT =====
  if (reportId === 'pending_claim_settlement') {
    const openClaims = filteredClaims.filter((c) => c.status !== 'SETTLED' && c.status !== 'REJECTED');
    const byPrincipal = new Map<string, { name: string; b0: number; b31: number; b61: number; b90: number; total: number }>();

    let oldestAge = 0;
    let oldestRef = '—';
    const rows: ReportTableRow[] = openClaims.map((c) => {
      const age = calculateClaimAgeing(c, refDate);
      if (age.ageDays >= oldestAge) {
        oldestAge = age.ageDays;
        oldestRef = `${c.claimNumber} (${age.ageDays}d)`;
      }
      const pName = principalMap.get(c.principalId)?.name ?? c.principalId;
      const cur = byPrincipal.get(c.principalId) ?? { name: pName, b0: 0, b31: 0, b61: 0, b90: 0, total: 0 };
      if (age.ageDays > 90) cur.b90 = round2(cur.b90 + age.unsettledAmount);
      else if (age.ageDays > 60) cur.b61 = round2(cur.b61 + age.unsettledAmount);
      else if (age.ageDays > 30) cur.b31 = round2(cur.b31 + age.unsettledAmount);
      else cur.b0 = round2(cur.b0 + age.unsettledAmount);
      cur.total = round2(cur.total + age.unsettledAmount);
      byPrincipal.set(c.principalId, cur);

      return {
        id: c.id,
        drillKey: c.principalId,
        sortValue: age.unsettledAmount,
        sortLabel: c.claimNumber,
        tone: age.isOverdue || age.ageDays > 60 ? 'bad' : age.ageDays > 30 ? 'watch' : 'info',
        cells: {
          claimNo: c.claimNumber,
          principal: pName,
          type: getClaimTypeLabel(c.type, lang),
          submitted: c.submittedDate ?? c.date,
          ageDays: `${age.ageDays}d`,
          amount: formatINR(age.unsettledAmount),
          status: c.status
        }
      };
    });

    const stackedBars: ChartDatum[] = Array.from(byPrincipal.entries()).map(([pid, s]) => ({
      id: pid,
      label: s.name,
      value: s.total,
      valueLabel: formatINR(s.total),
      tone: s.b90 > 0 || s.b61 > 0 ? 'bad' : s.b31 > 0 ? 'watch' : 'info',
      drillKey: pid,
      segments: [
        { key: '0-30', label: '0–30d', value: s.b0, tone: 'good', patternIndex: 0 },
        { key: '31-60', label: '31–60d', value: s.b31, tone: 'watch', patternIndex: 1 },
        { key: '61-90', label: '61–90d', value: s.b61, tone: 'bad', patternIndex: 2 },
        { key: '90+', label: '90+d', value: s.b90, tone: 'bad', patternIndex: 3 }
      ]
    }));

    const totalPending = round2(rows.reduce((s, r) => s + r.sortValue, 0));

    return {
      id: 'pending_claim_settlement',
      number: 14,
      categoryId: 'CLAIMS_PRINCIPAL',
      title: biText(lang, 'Pending Claim Settlement (Ageing)', 'बकाया Principal Claims (Ageing)'),
      subtitle: biText(lang, 'Stacked pending claim value by ageing bucket (0–30, 31–60, 61–90, 90+ days) per principal', 'हर Company के बकाया Claims (0–30, 31–60, 61–90, 90+ दिन)'),
      summaryCards: [
        { label: biText(lang, 'Total Pending Claims', 'कुल बकाया Claims'), value: formatINR(totalPending), sublabel: `${openClaims.length} open`, tone: totalPending > 0 ? 'watch' : 'good' },
        { label: biText(lang, 'Oldest Pending Claim', 'सबसे पुराना Claim'), value: oldestRef, tone: oldestAge > 45 ? 'bad' : 'watch' },
        { label: biText(lang, 'Principals With Dues', 'बकाया वाली Companies'), value: String(byPrincipal.size), tone: 'info' }
      ],
      mainChart: {
        id: 'claims-pending-stacked-bar',
        type: 'bar',
        stacked: true,
        title: biText(lang, 'Pending Claim Amount by Ageing per Principal (₹)', 'हर Principal के बकाया Claims (Ageing के अनुसार)'),
        unit: 'INR',
        data: collapseTop10WithOthers(stackedBars, lang)
      },
      columns: [
        { key: 'claimNo', label: biText(lang, 'Claim #', 'Claim नं.') },
        { key: 'principal', label: biText(lang, 'Principal', 'Company') },
        { key: 'type', label: biText(lang, 'Type', 'प्रकार') },
        { key: 'submitted', label: biText(lang, 'Submitted', 'तारीख') },
        { key: 'ageDays', label: biText(lang, 'Age', 'उम्र'), align: 'right' },
        { key: 'amount', label: biText(lang, 'Pending ₹', 'बकाया ₹'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: oldestAge > 30
        ? biText(lang, `Escalate ${oldestRef} with the Principal ASM today and attach supporting CN/photos.`, `आज ही ${oldestRef} के लिए Company ASM से फॉलो-अप करें और CN/फोटो भेजें।`)
        : biText(lang, 'All open claims are within 30 days — track expected dates weekly.', 'सभी Claims 30 दिन के भीतर हैं — Expected तारीख पर नज़र रखें।'),
      howCalculated: biText(
        lang,
        'Pending Claim Age = Reference Date − Submitted Date for non-settled, non-rejected claims. Stacked buckets: 0–30d, 31–60d, 61–90d, and 90+d.',
        'Claim उम्र = आज की तारीख − Submit तारीख। 0–30, 31–60, 61–90 व 90+ दिन की श्रेणी में बकाया रकम जोड़ी गई है।'
      ),
      emptyStateMessage: biText(lang, 'No pending principal claims in this date range.', 'इस अवधि में कोई बकाया Principal Claim नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Raise or Track Claims in Principal Portal →', 'Principal पोर्टल में Claim डालें →'),
      emptyStateTargetTab: 'principal',
      hasData: openClaims.length > 0
    };
  }

  // ===== 15. CLAIM CYCLE TIME AND REJECTIONS =====
  if (reportId === 'claim_cycle_rejections') {
    const cycleByPrincipal = new Map<string, { name: string; totalDays: number; count: number; rejected: number }>();
    const rejReasons = new Map<string, number>();

    for (const c of filteredClaims) {
      const pName = principalMap.get(c.principalId)?.name ?? c.principalId;
      const cur = cycleByPrincipal.get(c.principalId) ?? { name: pName, totalDays: 0, count: 0, rejected: 0 };
      const start = c.submittedDate || c.date;
      if (c.status === 'SETTLED') {
        const end = c.expectedDate || refDate;
        cur.totalDays += Math.max(1, Math.abs(diffDaysIso(start, end)));
        cur.count += 1;
      } else if (c.status === 'REJECTED') {
        cur.rejected += 1;
        const reason = c.rejectionReason || biText(lang, 'Policy / Documentation Issue', 'डॉक्यूमेंट / पॉलिसी कारण');
        rejReasons.set(reason, (rejReasons.get(reason) ?? 0) + 1);
      } else {
        cur.totalDays += Math.max(1, diffDaysIso(start, refDate));
        cur.count += 1;
      }
      cycleByPrincipal.set(c.principalId, cur);
    }

    const barData: ChartDatum[] = Array.from(cycleByPrincipal.entries()).map(([pid, s]) => {
      const avgDays = s.count > 0 ? round2(s.totalDays / s.count) : 0;
      return {
        id: pid,
        label: s.name,
        value: avgDays,
        valueLabel: `${avgDays}d`,
        tone: avgDays > 45 ? 'bad' : avgDays > 25 ? 'watch' : 'good',
        drillKey: pid
      };
    });

    const donutData: ChartDatum[] = Array.from(rejReasons.entries()).map(([reason, count]) => ({
      id: reason,
      label: reason,
      value: count,
      tone: 'bad',
      drillKey: reason
    }));

    const rows: ReportTableRow[] = filteredClaims.map((c) => {
      const pName = principalMap.get(c.principalId)?.name ?? c.principalId;
      const start = c.submittedDate || c.date;
      const days = c.status === 'SETTLED'
        ? Math.max(1, Math.abs(diffDaysIso(start, c.expectedDate || refDate)))
        : Math.max(0, diffDaysIso(start, refDate));
      return {
        id: c.id,
        drillKey: c.status === 'REJECTED' ? (c.rejectionReason || c.principalId) : c.principalId,
        sortValue: days,
        sortLabel: c.claimNumber,
        tone: c.status === 'REJECTED' ? 'bad' : c.status === 'SETTLED' ? 'good' : 'watch',
        cells: {
          claimNo: c.claimNumber,
          principal: pName,
          status: c.status,
          cycleDays: `${days}d`,
          amount: formatINR(c.amount),
          note: c.rejectionReason || c.supportingDocNote || '—'
        }
      };
    });

    const avgCycleAll = barData.length > 0 ? round2(barData.reduce((s, d) => s + d.value, 0) / barData.length) : 0;
    const rejectedCount = filteredClaims.filter((c) => c.status === 'REJECTED').length;

    return {
      id: 'claim_cycle_rejections',
      number: 15,
      categoryId: 'CLAIMS_PRINCIPAL',
      title: biText(lang, 'Claim Cycle Time & Rejections', 'Claim सेटलमेंट समय और Rejections'),
      subtitle: biText(lang, 'Average days submitted → settled per principal & rejection reasons', 'हर Company का औसत Claim समय और Reject होने के कारण'),
      summaryCards: [
        { label: biText(lang, 'Avg Cycle Time', 'औसत समय'), value: `${avgCycleAll}d`, tone: avgCycleAll > 35 ? 'bad' : 'good' },
        { label: biText(lang, 'Rejected Claims', 'Rejected Claims'), value: String(rejectedCount), tone: rejectedCount > 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Total Claims', 'कुल Claims'), value: String(filteredClaims.length), tone: 'info' }
      ],
      mainChart: {
        id: 'claim-cycle-bar',
        type: 'bar',
        title: biText(lang, 'Avg Claim Cycle Days per Principal', 'हर Company का औसत Claim समय (दिन)'),
        unit: 'DAYS',
        data: barData
      },
      secondaryChart: {
        id: 'claim-rejection-donut',
        type: 'donut',
        title: biText(lang, 'Rejection Reasons', 'Reject होने के कारण'),
        unit: 'COUNT',
        data: donutData
      },
      columns: [
        { key: 'claimNo', label: biText(lang, 'Claim #', 'Claim नं.') },
        { key: 'principal', label: biText(lang, 'Principal', 'Company') },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') },
        { key: 'cycleDays', label: biText(lang, 'Days', 'दिन'), align: 'right' },
        { key: 'amount', label: biText(lang, 'Amount', 'रकम'), align: 'right' },
        { key: 'note', label: biText(lang, 'Rejection / Doc Note', 'कारण / नोट') }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Submit expiry & damage claims within 15 days with clear carton photos to prevent policy-window rejections.',
        'Expiry और Damage Claims हमेशा 15 दिन के भीतर साफ़ फोटो के साथ Submit करें ताकि Rejection न हो।'
      ),
      howCalculated: biText(
        lang,
        'Cycle Days = Settlement/Reference Date − Submitted Date averaged per principal. Rejections group all REJECTED claims by rejectionReason.',
        'समय = सेटलमेंट तारीख − Submit तारीख का औसत। Reject कारण सभी REJECTED Claims से लिए गए हैं।'
      ),
      emptyStateMessage: biText(lang, 'No principal claims recorded yet.', 'अभी कोई Principal Claim दर्ज नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Open Principal Portal →', 'Principal पोर्टल खोलें →'),
      emptyStateTargetTab: 'principal',
      hasData: filteredClaims.length > 0
    };
  }

  // ===== 16. SCHEME ACCRUAL VS CLAIMED VS SETTLED =====
  if (reportId === 'scheme_accrual_vs_settled') {
    const schemeClaims = filteredClaims.filter((c) => c.type === 'SCHEME_REIMBURSEMENT' || c.type === 'DISPLAY_CLAIM');
    const groupedBars: ChartDatum[] = [];
    const rows: ReportTableRow[] = [];

    for (const sch of dataset.schemes) {
      let accrued = 0;
      for (const inv of filteredInvoices) {
        for (const ln of inv.lines) {
          if (ln.skuId !== sch.skuId || ln.qty < sch.minQty) continue;
          const disc = ln.discountAmount > 0 ? ln.discountAmount : round2((ln.taxableValue * (sch.discountPercent ?? 0)) / 100);
          const freeVal = sch.type === 'FREE_QTY' ? round2((ln.freeQty > 0 ? ln.freeQty : Math.floor(ln.qty / Math.max(1, sch.minQty)) * (sch.freeQty ?? 0)) * ln.unitPrice) : 0;
          accrued = round2(accrued + disc + freeVal);
        }
      }
      const matchingClaims = schemeClaims.filter((c) =>
        (c.schemeReference || '').toLowerCase().includes('sch') || c.type === 'SCHEME_REIMBURSEMENT'
      );
      const shareDiv = Math.max(1, dataset.schemes.length);
      const claimed = round2(matchingClaims.reduce((s, c) => s + c.amount, 0) / shareDiv);
      const settled = round2(matchingClaims.filter((c) => c.status === 'SETTLED').reduce((s, c) => s + (c.settledAmount ?? c.amount), 0) / shareDiv);
      const unclaimed = round2(Math.max(0, accrued - claimed));

      groupedBars.push({
        id: sch.id,
        label: sch.name,
        value: Math.max(accrued, claimed),
        valueLabel: formatINR(claimed),
        tone: unclaimed > 0 ? 'watch' : 'good',
        drillKey: sch.id,
        segments: [
          { key: 'accrued', label: biText(lang, 'Accrued', 'बना'), value: accrued, tone: 'info', patternIndex: 0 },
          { key: 'claimed', label: biText(lang, 'Claimed', 'क्लेम किया'), value: claimed, tone: 'watch', patternIndex: 1 },
          { key: 'settled', label: biText(lang, 'Settled', 'मिला'), value: settled, tone: 'good', patternIndex: 2 }
        ]
      });

      rows.push({
        id: sch.id,
        drillKey: sch.id,
        sortValue: Math.max(accrued, claimed),
        sortLabel: sch.name,
        tone: unclaimed > 0 ? 'watch' : 'good',
        cells: {
          scheme: sch.name,
          accrued: formatINR(accrued),
          claimed: formatINR(claimed),
          settled: formatINR(settled),
          unclaimed: formatINR(unclaimed)
        }
      });
    }

    return {
      id: 'scheme_accrual_vs_settled',
      number: 16,
      categoryId: 'CLAIMS_PRINCIPAL',
      title: biText(lang, 'Scheme Accrual vs Claimed vs Settled', 'Scheme बनाम Claimed बनाम Settled'),
      subtitle: biText(lang, 'Grouped comparison of accrued scheme value, claimed amount & settled payout', 'बना हुआ Scheme लाभ, क्लेम की गई रकम और मिली हुई रकम की तुलना'),
      summaryCards: [
        { label: biText(lang, 'Total Accrued', 'कुल बना लाभ'), value: formatINR(round2(groupedBars.reduce((s, b) => s + (b.segments?.[0]?.value ?? 0), 0))), tone: 'info' },
        { label: biText(lang, 'Total Claimed', 'कुल Claimed'), value: formatINR(round2(groupedBars.reduce((s, b) => s + (b.segments?.[1]?.value ?? 0), 0))), tone: 'watch' },
        { label: biText(lang, 'Total Settled', 'कुल Settled'), value: formatINR(round2(groupedBars.reduce((s, b) => s + (b.segments?.[2]?.value ?? 0), 0))), tone: 'good' }
      ],
      mainChart: {
        id: 'scheme-accrual-grouped-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Accrued vs Claimed vs Settled per Scheme (₹)', 'हर Scheme: बना / Claimed / Settled (₹)'),
        unit: 'INR',
        data: groupedBars
      },
      columns: [
        { key: 'scheme', label: biText(lang, 'Scheme', 'Scheme') },
        { key: 'accrued', label: biText(lang, 'Accrued', 'बना लाभ'), align: 'right' },
        { key: 'claimed', label: biText(lang, 'Claimed', 'Claimed'), align: 'right' },
        { key: 'settled', label: biText(lang, 'Settled', 'Settled'), align: 'right' },
        { key: 'unclaimed', label: biText(lang, 'Unclaimed Gap', 'बाकी अंतर'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Raise a scheme claim immediately for any Unclaimed Gap before month-end cutoff dates pass.',
        'जहाँ भी बाकी अंतर (Unclaimed Gap) है, महीने की आखिरी तारीख से पहले Claim ज़रूर डालें।'
      ),
      howCalculated: biText(
        lang,
        'Accrued = invoice scheme discounts + free-qty value. Claimed = submitted scheme claims. Settled = actual settledAmount credited by principal.',
        'बना लाभ = बिलों में दी गई छूट + फ्री पीस। Claimed = दर्ज Scheme Claims। Settled = Company से मिली रकम।'
      ),
      emptyStateMessage: biText(lang, 'No schemes or scheme claims found.', 'अभी कोई Scheme या Scheme Claim नहीं मिला।'),
      emptyStateActionLabel: biText(lang, 'Open Principal Portal →', 'Principal पोर्टल खोलें →'),
      emptyStateTargetTab: 'principal',
      hasData: groupedBars.length > 0
    };
  }

  // ===== 17. PRINCIPAL-WISE NET POSITION =====
  if (reportId === 'principal_net_position') {
    const rows: ReportTableRow[] = [];
    const barData: ChartDatum[] = [];

    for (const p of dataset.principals) {
      const payable = round2(
        dataset.purchaseInvoices
          .filter((pi) => pi.principalId === p.id && pi.status !== 'PAID')
          .reduce((s, pi) => s + pi.balanceDue, 0)
      );
      const receivable = round2(
        filteredClaims
          .filter((c) => c.principalId === p.id && c.status !== 'SETTLED' && c.status !== 'REJECTED')
          .reduce((s, c) => s + calculateClaimAgeing(c, refDate).unsettledAmount, 0)
      );
      const netPayable = round2(payable - receivable);
      const tone = netPayable > 0 ? 'watch' : 'good';

      barData.push({
        id: p.id,
        label: p.name,
        value: Math.max(payable, receivable),
        valueLabel: formatINR(Math.abs(netPayable)),
        tone,
        drillKey: p.id,
        segments: [
          { key: 'payable', label: biText(lang, 'Payable', 'देना है'), value: payable, tone: 'bad', patternIndex: 0 },
          { key: 'receivable', label: biText(lang, 'Claims Due', 'लेना है'), value: receivable, tone: 'good', patternIndex: 1 }
        ]
      });

      rows.push({
        id: p.id,
        drillKey: p.id,
        sortValue: Math.abs(netPayable),
        sortLabel: p.name,
        tone,
        cells: {
          principal: p.name,
          payable: formatINR(payable),
          receivable: formatINR(receivable),
          netPosition: netPayable >= 0 ? `${formatINR(netPayable)} Payable` : `${formatINR(Math.abs(netPayable))} Receivable`
        }
      });
    }

    const totalPay = round2(barData.reduce((s, d) => s + (d.segments?.[0]?.value ?? 0), 0));
    const totalRec = round2(barData.reduce((s, d) => s + (d.segments?.[1]?.value ?? 0), 0));

    return {
      id: 'principal_net_position',
      number: 17,
      categoryId: 'CLAIMS_PRINCIPAL',
      title: biText(lang, 'Principal-Wise Net Position', 'Principal-वार नेट हिसाब (देना बनाम लेना)'),
      subtitle: biText(lang, 'Supplier bills payable vs open claims receivable per principal company', 'हर Company का बकाया Purchase Bill (देना) बनाम बकाया Claims (लेना)'),
      summaryCards: [
        { label: biText(lang, 'Total Payable', 'कुल देना है'), value: formatINR(totalPay), tone: 'bad' },
        { label: biText(lang, 'Total Claims Receivable', 'कुल Claims लेना है'), value: formatINR(totalRec), tone: 'good' },
        { label: biText(lang, 'Net Position', 'नेट हिसाब'), value: formatINR(round2(totalPay - totalRec)), tone: totalPay > totalRec ? 'watch' : 'good' }
      ],
      mainChart: {
        id: 'principal-net-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Payable vs Receivable per Principal (₹)', 'हर Company: देना बनाम लेना (₹)'),
        unit: 'INR',
        seriesLabels: [biText(lang, 'Payable', 'देना है'), biText(lang, 'Claims Due', 'लेना है')],
        data: barData
      },
      columns: [
        { key: 'principal', label: biText(lang, 'Principal', 'Company') },
        { key: 'payable', label: biText(lang, 'Bills Payable', 'बकाया Bills'), align: 'right' },
        { key: 'receivable', label: biText(lang, 'Claims Receivable', 'बकाया Claims'), align: 'right' },
        { key: 'netPosition', label: biText(lang, 'Net Position', 'नेट स्थिति'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Ask principals to adjust pending approved claims as Credit Notes against your next purchase invoice payment.',
        'अगले Purchase Bill के भुगतान में मंजूर Claims का Credit Note एडजस्ट करवाएँ।'
      ),
      howCalculated: biText(
        lang,
        'Payable = unpaid supplier purchase invoices balanceDue. Receivable = open unsettled principal claims. Net Position = Payable − Receivable.',
        'देना = बकाया Purchase Bills। लेना = बकाया Claims। नेट स्थिति = देना − लेना।'
      ),
      emptyStateMessage: biText(lang, 'No principals found in your workspace.', 'अभी कोई Principal Company नहीं जोड़ी गई है।'),
      emptyStateActionLabel: biText(lang, 'Add Suppliers in Masters →', 'Masters में Suppliers जोड़ें →'),
      emptyStateTargetTab: 'masters',
      hasData: dataset.principals.length > 0
    };
  }

  // ===== 18. OUTSTANDING AGEING =====
  if (reportId === 'outstanding_ageing') {
    const byRet = new Map<string, { name: string; b0: number; b31: number; b61: number; b90: number; total: number }>();
    let t0 = 0; let t31 = 0; let t61 = 0; let t90 = 0;

    for (const inv of filteredInvoices) {
      if (inv.balanceDue <= 0) continue;
      const age = Math.max(0, diffDaysIso(inv.invoiceDate, refDate));
      const cur = byRet.get(inv.retailerId) ?? { name: inv.retailerName, b0: 0, b31: 0, b61: 0, b90: 0, total: 0 };
      if (age > 90) { cur.b90 = round2(cur.b90 + inv.balanceDue); t90 = round2(t90 + inv.balanceDue); }
      else if (age > 60) { cur.b61 = round2(cur.b61 + inv.balanceDue); t61 = round2(t61 + inv.balanceDue); }
      else if (age > 30) { cur.b31 = round2(cur.b31 + inv.balanceDue); t31 = round2(t31 + inv.balanceDue); }
      else { cur.b0 = round2(cur.b0 + inv.balanceDue); t0 = round2(t0 + inv.balanceDue); }
      cur.total = round2(cur.total + inv.balanceDue);
      byRet.set(inv.retailerId, cur);
    }

    const rows: ReportTableRow[] = Array.from(byRet.entries()).map(([rid, s]) => ({
      id: rid,
      drillKey: rid,
      sortValue: s.total,
      sortLabel: s.name,
      tone: s.b90 > 0 || s.b61 > 0 ? 'bad' : s.b31 > 0 ? 'watch' : 'info',
      phoneForCall: retMap.get(rid)?.phone,
      whatsappText: `Namaste ${s.name}, gentle reminder for pending balance of ${formatINR(s.total)} with ${dataset.companySettings.legalName}.`,
      cells: {
        retailer: s.name,
        b0_30: formatINR(s.b0),
        b31_60: formatINR(s.b31),
        b61_90: formatINR(s.b61),
        b90Plus: formatINR(s.b90),
        total: formatINR(s.total)
      }
    }));

    const stackedBars: ChartDatum[] = collapseTop10WithOthers(
      Array.from(byRet.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .map(([rid, s]) => ({
          id: rid,
          label: s.name,
          value: s.total,
          valueLabel: formatINR(s.total),
          tone: s.b90 > 0 || s.b61 > 0 ? 'bad' as const : s.b31 > 0 ? 'watch' as const : 'good' as const,
          drillKey: rid,
          segments: [
            { key: '0-30', label: '0–30d', value: s.b0, tone: 'good', patternIndex: 0 },
            { key: '31-60', label: '31–60d', value: s.b31, tone: 'watch', patternIndex: 1 },
            { key: '61-90', label: '61–90d', value: s.b61, tone: 'bad', patternIndex: 2 },
            { key: '90+', label: '90+d', value: s.b90, tone: 'bad', patternIndex: 3 }
          ]
        })),
      lang,
      10
    );

    const totalOut = round2(t0 + t31 + t61 + t90);

    return {
      id: 'outstanding_ageing',
      number: 18,
      categoryId: 'COLLECTIONS_CREDIT',
      title: biText(lang, 'Outstanding Ageing (0–90+ Days)', 'बकाया उधार Ageing (0–90+ दिन)'),
      subtitle: biText(lang, 'Stacked ageing buckets across top 10 overdue retailers', 'Top 10 ग्राहकों का 0–30, 31–60, 61–90 और 90+ दिन का बकाया'),
      summaryCards: [
        { label: biText(lang, 'Total Outstanding', 'कुल बकाया'), value: formatINR(totalOut), tone: totalOut > 0 ? 'watch' : 'good' },
        { label: '0–30d', value: formatINR(t0), tone: 'good' },
        { label: '31–60d', value: formatINR(t31), tone: 'watch' },
        { label: '61+d', value: formatINR(round2(t61 + t90)), tone: t61 + t90 > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'outstanding-ageing-stacked',
        type: 'bar',
        stacked: true,
        title: biText(lang, 'Top 10 Retailers — Outstanding by Ageing Bucket (₹)', 'Top 10 ग्राहक — Ageing के अनुसार बकाया (₹)'),
        unit: 'INR',
        data: stackedBars
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Retailer', 'ग्राहक') },
        { key: 'b0_30', label: '0–30d', align: 'right' },
        { key: 'b31_60', label: '31–60d', align: 'right' },
        { key: 'b61_90', label: '61–90d', align: 'right' },
        { key: 'b90Plus', label: '90+d', align: 'right' },
        { key: 'total', label: biText(lang, 'Total Due', 'कुल बकाया'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Pause fresh credit for any retailer in the 61+d bucket until at least 50% of the oldest bill is collected.',
        '61+ दिन वाले ग्राहकों को नया उधार तब तक रोकें जब तक सबसे पुराने Bill का कम से कम 50% न मिल जाए।'
      ),
      howCalculated: biText(
        lang,
        'Each unpaid/partial GST invoice balanceDue is bucketed by (Reference Date − Invoice Date) into 0–30, 31–60, 61–90, and 90+ days.',
        'हर बकाया Bill की रकम (आज की तारीख − Bill तारीख) के हिसाब से 0–30, 31–60, 61–90 व 90+ दिन में बांटी गई है।'
      ),
      emptyStateMessage: biText(lang, 'No unpaid invoices outstanding — zero dues!', 'कोई बकाया Bill नहीं है — सभी हिसाब क्लियर हैं!'),
      emptyStateActionLabel: biText(lang, 'Open Collections →', 'Collections खोलें →'),
      emptyStateTargetTab: 'collections',
      hasData: rows.length > 0
    };
  }

  // ===== 19. OVERDUE AND PROMISE-TO-PAY FOLLOW-UP =====
  if (reportId === 'overdue_followup') {
    let dueTodayAmt = 0; let dueWeekAmt = 0; let overdueAmt = 0;
    const rows: ReportTableRow[] = [];

    for (const inv of filteredInvoices) {
      if (inv.balanceDue <= 0) continue;
      const daysUntilDue = diffDaysIso(refDate, inv.dueDate);
      let bucket = 'Future';
      let tone: ReportTableRow['tone'] = 'info';
      if (daysUntilDue < 0) {
        bucket = biText(lang, 'Overdue', 'Overdue (तारीख़ बीती)');
        overdueAmt = round2(overdueAmt + inv.balanceDue);
        tone = 'bad';
      } else if (daysUntilDue === 0) {
        bucket = biText(lang, 'Due Today', 'आज देय');
        dueTodayAmt = round2(dueTodayAmt + inv.balanceDue);
        tone = 'watch';
      } else if (daysUntilDue <= 7) {
        bucket = biText(lang, 'Due This Week', 'इस हफ़्ते देय');
        dueWeekAmt = round2(dueWeekAmt + inv.balanceDue);
        tone = 'watch';
      } else {
        bucket = biText(lang, 'Upcoming', 'आगामी');
      }
      const ret = retMap.get(inv.retailerId);
      rows.push({
        id: inv.id,
        drillKey: bucket,
        sortValue: inv.balanceDue,
        sortLabel: inv.retailerName,
        tone,
        phoneForCall: ret?.phone,
        whatsappText: `Namaste ${inv.retailerName}, invoice ${inv.invoiceNumber} (${formatINR(inv.balanceDue)}) is ${daysUntilDue < 0 ? 'overdue' : 'due on ' + inv.dueDate}. UPI: ${dataset.companySettings.upiId || 'Pay on delivery'}`,
        cells: {
          retailer: inv.retailerName,
          invoiceNo: inv.invoiceNumber,
          dueDate: inv.dueDate,
          bucket,
          balanceDue: formatINR(inv.balanceDue)
        }
      });
    }

    const barData: ChartDatum[] = [
      { id: 'overdue', label: biText(lang, 'Overdue', 'Overdue'), value: overdueAmt, valueLabel: formatINR(overdueAmt), tone: 'bad', drillKey: biText(lang, 'Overdue', 'Overdue (तारीख़ बीती)') },
      { id: 'today', label: biText(lang, 'Due Today', 'आज देय'), value: dueTodayAmt, valueLabel: formatINR(dueTodayAmt), tone: 'watch', drillKey: biText(lang, 'Due Today', 'आज देय') },
      { id: 'week', label: biText(lang, 'Due This Week', 'इस हफ़्ते'), value: dueWeekAmt, valueLabel: formatINR(dueWeekAmt), tone: 'info', drillKey: biText(lang, 'Due This Week', 'इस हफ़्ते देय') }
    ];

    return {
      id: 'overdue_followup',
      number: 19,
      categoryId: 'COLLECTIONS_CREDIT',
      title: biText(lang, 'Overdue & Promise-to-Pay Follow-Up', 'Overdue और वसूली फॉलो-अप'),
      subtitle: biText(lang, 'Due today, due this week & overdue bills with 1-tap Call & WhatsApp buttons', 'आज देय, इस हफ़्ते और Overdue Bills — 1-Tap Call और WhatsApp के साथ'),
      summaryCards: [
        { label: biText(lang, 'Overdue Amount', 'Overdue रकम'), value: formatINR(overdueAmt), tone: overdueAmt > 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Due Today', 'आज देय'), value: formatINR(dueTodayAmt), tone: 'watch' },
        { label: biText(lang, 'Due This Week', 'इस हफ़्ते देय'), value: formatINR(dueWeekAmt), tone: 'info' }
      ],
      mainChart: {
        id: 'overdue-followup-bar',
        type: 'bar',
        title: biText(lang, 'Receivables by Due Urgency (₹)', 'देय समय के अनुसार बकाया (₹)'),
        unit: 'INR',
        data: barData
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Retailer', 'ग्राहक') },
        { key: 'invoiceNo', label: biText(lang, 'Invoice #', 'Bill नं.') },
        { key: 'dueDate', label: biText(lang, 'Due Date', 'देय तारीख') },
        { key: 'bucket', label: biText(lang, 'Urgency', 'स्थिति') },
        { key: 'balanceDue', label: biText(lang, 'Due ₹', 'बकाया ₹'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Send WhatsApp UPI links to every Overdue & Due-Today customer right from the action buttons below.',
        'नीचे दिए Call व WhatsApp बटन से हर Overdue और आज देय ग्राहक को तुरंत UPI रिमाइंडर भेजें।'
      ),
      howCalculated: biText(
        lang,
        'Compares each open invoice dueDate against Reference Date: < 0 days = Overdue, 0 days = Due Today, 1–7 days = Due This Week.',
        'हर बकाया Bill की Due Date की तुलना आज की तारीख से करके Overdue, आज देय व इस हफ़्ते में बांटा गया है।'
      ),
      emptyStateMessage: biText(lang, 'No open bills due or overdue!', 'कोई भी Bill Overdue या देय नहीं है!'),
      emptyStateActionLabel: biText(lang, 'Open Collections →', 'Collections खोलें →'),
      emptyStateTargetTab: 'collections',
      hasData: rows.length > 0
    };
  }

  // ===== 20. CHEQUE REGISTER REPORT =====
  if (reportId === 'cheque_register_report') {
    const cheques = filteredPayments.filter((p) => p.mode === 'CHEQUE');
    const byStatus: Record<string, number> = { POST_DATED: 0, DEPOSITED: 0, CLEARED: 0, BOUNCED: 0 };

    const rows: ReportTableRow[] = cheques.map((c) => {
      const st = c.chequeStatus ?? (c.reconciliationStatus === 'RECONCILED' ? 'CLEARED' : 'POST_DATED');
      byStatus[st] = round2((byStatus[st] ?? 0) + c.amount);
      const chqDate = c.chequeDate || c.date;
      const daysUntil = diffDaysIso(refDate, chqDate);
      const dueThisWeek = st === 'POST_DATED' && daysUntil >= 0 && daysUntil <= 7;
      const ret = retMap.get(c.retailerId);
      return {
        id: c.id,
        drillKey: st,
        sortValue: c.amount,
        sortLabel: ret?.name ?? c.retailerId,
        tone: st === 'BOUNCED' ? 'bad' : st === 'CLEARED' ? 'good' : dueThisWeek ? 'watch' : 'info',
        phoneForCall: ret?.phone,
        cells: {
          retailer: ret?.name ?? c.retailerId,
          chequeNo: c.referenceNo,
          bank: c.chequeBankName ?? '—',
          chequeDate: chqDate,
          status: dueThisWeek ? `${st} (${biText(lang, 'Due This Week', 'इस हफ़्ते')})` : st,
          amount: formatINR(c.amount)
        }
      };
    });

    const barData: ChartDatum[] = [
      { id: 'POST_DATED', label: biText(lang, 'Post-Dated', 'Post-Dated'), value: byStatus.POST_DATED, valueLabel: formatINR(byStatus.POST_DATED), tone: 'info', drillKey: 'POST_DATED' },
      { id: 'DEPOSITED', label: biText(lang, 'Deposited', 'जमा (Deposited)'), value: byStatus.DEPOSITED, valueLabel: formatINR(byStatus.DEPOSITED), tone: 'watch', drillKey: 'DEPOSITED' },
      { id: 'CLEARED', label: biText(lang, 'Cleared', 'पास (Cleared)'), value: byStatus.CLEARED, valueLabel: formatINR(byStatus.CLEARED), tone: 'good', drillKey: 'CLEARED' },
      { id: 'BOUNCED', label: biText(lang, 'Bounced', 'बाउंस (Bounced)'), value: byStatus.BOUNCED, valueLabel: formatINR(byStatus.BOUNCED), tone: 'bad', drillKey: 'BOUNCED' }
    ];

    return {
      id: 'cheque_register_report',
      number: 20,
      categoryId: 'COLLECTIONS_CREDIT',
      title: biText(lang, 'Cheque Register Report', 'Cheque रजिस्टर रिपोर्ट'),
      subtitle: biText(lang, 'Cheque value by status (Post-Dated, Deposited, Cleared, Bounced) & cheques due this week', 'स्थिति के अनुसार Cheque राशि और इस हफ़्ते जमा होने वाले Cheques'),
      summaryCards: [
        { label: biText(lang, 'Post-Dated (PDC)', 'Post-Dated'), value: formatINR(byStatus.POST_DATED), tone: 'info' },
        { label: biText(lang, 'Deposited Pending', 'जमा (बैंक में)'), value: formatINR(byStatus.DEPOSITED), tone: 'watch' },
        { label: biText(lang, 'Cleared', 'पास हुए'), value: formatINR(byStatus.CLEARED), tone: 'good' },
        { label: biText(lang, 'Bounced', 'बाउंस'), value: formatINR(byStatus.BOUNCED), tone: byStatus.BOUNCED > 0 ? 'bad' : 'good' }
      ],
      mainChart: {
        id: 'cheque-status-bar',
        type: 'bar',
        title: biText(lang, 'Cheques by Status (₹)', 'स्थिति के अनुसार Cheques (₹)'),
        unit: 'INR',
        data: barData
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Party', 'ग्राहक') },
        { key: 'chequeNo', label: biText(lang, 'Cheque #', 'Cheque नं.') },
        { key: 'bank', label: biText(lang, 'Bank', 'बैंक') },
        { key: 'chequeDate', label: biText(lang, 'Cheque Date', 'तारीख') },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') },
        { key: 'amount', label: biText(lang, 'Amount', 'रकम'), align: 'right' }
      ],
      rows: applyRowSort(rows, filters.sortBy),
      whatToDo: biText(
        lang,
        'Deposit all Post-Dated cheques falling due within 7 days and verify bank clearance on Deposited cheques.',
        'अगले 7 दिन में आने वाले सभी Post-Dated Cheques बैंक में जमा करें और Deposited का स्टेटस चेक करें।'
      ),
      howCalculated: biText(
        lang,
        'Filters all payment receipts with mode = CHEQUE, grouped by chequeStatus (POST_DATED, DEPOSITED, CLEARED, BOUNCED).',
        'सभी CHEQUE पेमेंट को Post-Dated, Deposited, Cleared और Bounced में जोड़कर दिखाया गया है।'
      ),
      emptyStateMessage: biText(lang, 'No cheque payments recorded in this period.', 'इस अवधि में कोई Cheque एंट्री नहीं मिली।'),
      emptyStateActionLabel: biText(lang, 'Open Cheque Register in Collections →', 'Collections में Cheque Register खोलें →'),
      emptyStateTargetTab: 'collections',
      hasData: cheques.length > 0
    };
  }

  // ===== 21. CREDIT LIMIT UTILISATION =====
  if (reportId === 'credit_limit_utilisation') {
    const filteredRets = dataset.retailers.filter((r) => filterRetailerByMeta(r, filters, beatSet) && r.creditLimit > 0);
    const rows: ReportTableRow[] = filteredRets.map((r) => {
      const utilPct = round2((r.outstandingBalance / Math.max(1, r.creditLimit)) * 100);
      const tone = utilPct >= 90 ? 'bad' : utilPct >= 70 ? 'watch' : 'good';
      return {
        id: r.id,
        drillKey: r.id,
        sortValue: utilPct,
        sortLabel: r.name,
        tone,
        phoneForCall: r.phone,
        whatsappText: `Namaste ${r.name}, your account balance (${formatINR(r.outstandingBalance)}) has reached ${utilPct}% of your ${formatINR(r.creditLimit)} credit limit.`,
        cells: {
          retailer: r.name,
          outletClass: `Class ${r.outletClass ?? 'B'}`,
          outstanding: formatINR(r.outstandingBalance),
          limit: formatINR(r.creditLimit),
          utilisation: `${utilPct}%`,
          status: tone === 'bad' ? biText(lang, 'Alert >90%', 'खतरा >90%') : tone === 'watch' ? biText(lang, 'Watch', 'ध्यान दें') : biText(lang, 'Safe', 'सुरक्षित')
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const gaugeData: ChartDatum[] = collapseTop10WithOthers(
      [...rows]
        .sort((a, b) => b.sortValue - a.sortValue)
        .map((r) => {
          const ret = retMap.get(r.id)!;
          return {
            id: r.id,
            label: ret.name,
            value: ret.outstandingBalance,
            maxValue: ret.creditLimit,
            valueLabel: `${r.sortValue}%`,
            statusTag: String(r.cells.status),
            tone: r.tone,
            drillKey: r.drillKey
          };
        }),
      lang,
      10
    );

    const redCount = rows.filter((r) => r.tone === 'bad').length;

    return {
      id: 'credit_limit_utilisation',
      number: 21,
      categoryId: 'COLLECTIONS_CREDIT',
      title: biText(lang, 'Credit Limit Utilisation', 'Credit Limit उपयोग'),
      subtitle: biText(lang, 'Horizontal credit-usage bars per party — highlighted red above 90%', 'हर पार्टी का उधार बनाम Credit Limit — 90% से ऊपर लाल अलर्ट'),
      summaryCards: [
        { label: biText(lang, 'Above 90% (Red)', '90% से ऊपर (लाल)'), value: String(redCount), tone: redCount > 0 ? 'bad' : 'good' },
        { label: biText(lang, 'Watch (70–90%)', 'ध्यान दें (70–90%)'), value: String(rows.filter((r) => r.tone === 'watch').length), tone: 'watch' },
        { label: biText(lang, 'Parties Monitored', 'कुल पार्टियाँ'), value: String(rows.length), tone: 'info' }
      ],
      mainChart: {
        id: 'credit-util-progress',
        type: 'progress_gauge',
        gaugeMode: false,
        title: biText(lang, 'Credit Limit Utilisation % (Red Above 90%)', 'Credit Limit उपयोग % (90% से ऊपर लाल)'),
        unit: 'INR',
        data: gaugeData
      },
      columns: [
        { key: 'retailer', label: biText(lang, 'Retailer', 'ग्राहक') },
        { key: 'outletClass', label: biText(lang, 'Class', 'Class') },
        { key: 'outstanding', label: biText(lang, 'Outstanding', 'बकाया'), align: 'right' },
        { key: 'limit', label: biText(lang, 'Credit Limit', 'Limit'), align: 'right' },
        { key: 'utilisation', label: biText(lang, 'Used %', 'उपयोग %'), align: 'right' },
        { key: 'status', label: biText(lang, 'Status', 'स्थिति') }
      ],
      rows: sortedRows,
      whatToDo: redCount > 0
        ? biText(lang, `Collect payment from the ${redCount} party/parties above 90% limit before dispatching their next order.`, `90% से ऊपर पहुँची ${redCount} पार्टी से पहले वसूली करें, फिर अगला Order भेजें।`)
        : biText(lang, 'All retailers are safely within credit limits.', 'सभी ग्राहक सुरक्षित Credit Limit के भीतर हैं।'),
      howCalculated: biText(
        lang,
        'Credit Utilisation % = (Retailer Outstanding Balance ÷ Credit Limit) × 100. Green <70%, Amber 70–89.9%, Red ≥90%.',
        'Credit उपयोग % = (बकाया उधार ÷ Credit Limit) × 100। हरा <70%, पीला 70–89.9%, लाल ≥90%।'
      ),
      emptyStateMessage: biText(lang, 'No retailers with configured credit limits found.', 'Credit Limit वाले कोई ग्राहक नहीं मिले।'),
      emptyStateActionLabel: biText(lang, 'Set Credit Limits in Masters →', 'Masters में Credit Limit सेट करें →'),
      emptyStateTargetTab: 'masters',
      hasData: rows.length > 0
    };
  }

  // ===== 22. COLLECTION EFFICIENCY BY FOS =====
  if (reportId === 'collection_efficiency_fos') {
    const filteredTargets = dataset.targets.filter((t) => filters.fosUid === 'ALL' || t.salespersonUid === filters.fosUid);
    const collByFos = new Map<string, { name: string; collected: number; target: number }>();

    for (const t of filteredTargets) {
      collByFos.set(t.salespersonUid, {
        name: t.salespersonName,
        collected: t.collectionAchievedAmount ?? 0,
        target: t.collectionTargetAmount ?? t.targetAmount
      });
    }
    const dailyMap = new Map<string, number>();
    for (const p of filteredPayments) {
      dailyMap.set(p.date, round2((dailyMap.get(p.date) ?? 0) + p.amount));
      const uid = p.collectedByUid || 'owner';
      const cur = collByFos.get(uid);
      if (cur) {
        if (cur.collected === 0) cur.collected = round2(cur.collected + p.amount);
      } else {
        collByFos.set(uid, { name: p.collectedBy || uid, collected: p.amount, target: p.amount });
      }
    }

    const rows: ReportTableRow[] = Array.from(collByFos.entries()).map(([uid, info]) => {
      const effPct = info.target > 0 ? round2((info.collected / info.target) * 100) : 100;
      const tone = effPct >= 85 ? 'good' : effPct >= 60 ? 'watch' : 'bad';
      return {
        id: uid,
        drillKey: uid,
        sortValue: effPct,
        sortLabel: info.name,
        tone,
        cells: {
          fos: info.name,
          collected: formatINR(info.collected),
          target: formatINR(info.target),
          efficiency: `${effPct}%`
        }
      };
    });

    const sortedRows = applyRowSort(rows, filters.sortBy);
    const barData: ChartDatum[] = sortedRows.map((r) => {
      const info = collByFos.get(r.id)!;
      return {
        id: r.id,
        label: info.name,
        value: info.collected,
        secondaryValue: info.target,
        valueLabel: `${r.sortValue}%`,
        tone: r.tone,
        drillKey: r.drillKey,
        segments: [
          { key: 'collected', label: biText(lang, 'Collected', 'वसूली'), value: info.collected, tone: 'good', patternIndex: 0 },
          { key: 'target', label: biText(lang, 'Target', 'लक्ष्य'), value: info.target, tone: 'info', patternIndex: 1 }
        ]
      };
    });

    const dailyLine: ChartDatum[] = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([dt, amt]) => ({
        id: dt,
        label: dt.slice(5),
        value: amt,
        valueLabel: formatINR(amt),
        tone: 'good',
        drillKey: dt
      }));

    const totalColl = round2(Array.from(collByFos.values()).reduce((s, x) => s + x.collected, 0));
    const totalTgt = round2(Array.from(collByFos.values()).reduce((s, x) => s + x.target, 0));

    return {
      id: 'collection_efficiency_fos',
      number: 22,
      categoryId: 'COLLECTIONS_CREDIT',
      title: biText(lang, 'Collection Efficiency by FOS', 'FOS के अनुसार वसूली क्षमता'),
      subtitle: biText(lang, 'Collected vs collection target per FOS + daily collection trend line', 'हर FOS की वसूली बनाम Target और दैनिक वसूली ट्रेंड'),
      summaryCards: [
        { label: biText(lang, 'Total Collected', 'कुल वसूली'), value: formatINR(totalColl), tone: 'good' },
        { label: biText(lang, 'Collection Target', 'वसूली लक्ष्य'), value: formatINR(totalTgt), tone: 'info' },
        { label: biText(lang, 'Efficiency %', 'क्षमता %'), value: `${totalTgt > 0 ? round2((totalColl / totalTgt) * 100) : 0}%`, tone: totalTgt > 0 && totalColl / totalTgt >= 0.8 ? 'good' : 'watch' }
      ],
      mainChart: {
        id: 'collection-fos-bar',
        type: 'bar',
        grouped: true,
        title: biText(lang, 'Collected vs Target per FOS (₹)', 'हर FOS: वसूली बनाम लक्ष्य (₹)'),
        unit: 'INR',
        seriesLabels: [biText(lang, 'Collected', 'वसूली'), biText(lang, 'Target', 'लक्ष्य')],
        data: barData
      },
      secondaryChart: {
        id: 'daily-collection-line',
        type: 'line',
        title: biText(lang, 'Daily Collection Trend (₹)', 'दैनिक वसूली ट्रेंड (₹)'),
        unit: 'INR',
        data: dailyLine
      },
      columns: [
        { key: 'fos', label: biText(lang, 'FOS', 'FOS') },
        { key: 'collected', label: biText(lang, 'Collected', 'वसूली'), align: 'right' },
        { key: 'target', label: biText(lang, 'Target', 'लक्ष्य'), align: 'right' },
        { key: 'efficiency', label: biText(lang, 'Efficiency %', 'क्षमता %'), align: 'right' }
      ],
      rows: sortedRows,
      whatToDo: biText(
        lang,
        'Pair low-efficiency FOS beats with overdue WhatsApp reminders one evening before their beat day.',
        'कम वसूली वाले FOS के Beat से एक शाम पहले उन दुकानों को WhatsApp रिमाइंडर भेज दें।'
      ),
      howCalculated: biText(
        lang,
        'Collection Efficiency % = (Amount Collected ÷ Monthly Collection Target) × 100 per FOS. Daily trend sums non-reversed receipts by date.',
        'वसूली क्षमता % = (कुल वसूली ÷ वसूली Target) × 100। दैनिक लाइन हर दिन की कुल वसूली जोड़ती है।'
      ),
      emptyStateMessage: biText(lang, 'No collection receipts or targets found yet.', 'अभी कोई वसूली रसीद या Target दर्ज नहीं है।'),
      emptyStateActionLabel: biText(lang, 'Record Collections →', 'Collections में वसूली दर्ज करें →'),
      emptyStateTargetTab: 'collections',
      hasData: sortedRows.length > 0 || dailyLine.length > 0
    };
  }

  return null;
}
