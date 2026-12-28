import { round2 } from '../gstEngine';
import { addDaysIst, getIstDateIso } from '../istDate';
import { diffDaysIso, isDateInRange, type ReportDataset } from './reportTypes';
import type { UserProfile } from '../../types/domain';
import type { CustomReportDataSource, CustomReportFilterConfig } from './customReportTypes';

// ===== 3. ROW EXTRACTION + SPARK-SAFE DATE FILTERING + FOS OWN-DATA SCOPING =====

export type FlatRow = Record<string, string | number>;

export function buildRawRowsForSource(
  source: CustomReportDataSource,
  dataset: ReportDataset
): FlatRow[] {
  const retMap = new Map(dataset.retailers.map((r) => [r.id, r]));
  const skuMap = new Map(dataset.products.map((p) => [p.id, p]));
  const prinMap = new Map(dataset.principals.map((p) => [p.id, p]));

  // Map retailer -> beat + assigned FOS for clean cross-linking
  const retToBeat = new Map<string, { beatId: string; beatName: string; fosUid: string; fosName: string }>();
  for (const b of dataset.beats) {
    if (!b.active) continue;
    for (const rid of b.retailerIds) {
      if (!retToBeat.has(rid)) {
        retToBeat.set(rid, {
          beatId: b.id,
          beatName: b.name,
          fosUid: b.assignedFosUid,
          fosName: b.assignedFosName
        });
      }
    }
  }
  const fosTargetMap = new Map<string, { sales: number; coll: number }>();
  for (const t of dataset.targets) {
    fosTargetMap.set(t.salespersonUid, {
      sales: t.targetAmount,
      coll: t.collectionTargetAmount ?? t.targetAmount
    });
  }

  if (source === 'SALES') {
    return dataset.invoices
      .filter((i) => i.status !== 'CANCELLED')
      .map((inv) => {
        const ret = retMap.get(inv.retailerId);
        const beat = retToBeat.get(inv.retailerId);
        const firstLine = inv.lines[0];
        const firstSku = firstLine ? skuMap.get(firstLine.skuId) : undefined;
        const qty = inv.lines.reduce((s, l) => s + l.qty, 0);
        const disc = round2(inv.lines.reduce((s, l) => s + l.discountAmount, 0));
        const cogs = round2(
          inv.lines.reduce((s, l) => s + l.qty * (skuMap.get(l.skuId)?.purchasePrice ?? 0), 0)
        );
        const margin = round2(inv.totalTaxableValue - cogs);
        const tgt = beat ? (fosTargetMap.get(beat.fosUid)?.sales ?? 0) : 0;
        return {
          _id: inv.id,
          _fosUid: beat?.fosUid ?? 'owner',
          _beatId: beat?.beatId ?? '',
          _retailerId: inv.retailerId,
          _productId: firstLine?.skuId ?? '',
          _amount: inv.grandTotal,
          invoiceNumber: inv.invoiceNumber,
          date: inv.invoiceDate,
          month: inv.invoiceDate.slice(0, 7),
          fosName: beat?.fosName ?? 'Counter / Owner',
          beatName: beat?.beatName ?? 'Direct Counter',
          retailerName: inv.retailerName,
          outletClass: `Class ${ret?.outletClass ?? 'B'}`,
          productName: firstSku?.name ?? firstLine?.skuName ?? 'Mixed',
          category: firstSku?.category ?? 'General',
          status: inv.status,
          qty,
          grandTotal: inv.grandTotal,
          taxTotal: round2(inv.totalCgst + inv.totalSgst + inv.totalIgst + inv.totalCess),
          discountTotal: disc,
          targetAmount: tgt,
          costOfGoods: cogs,
          grossMargin: margin
        };
      });
  }

  if (source === 'COLLECTIONS') {
    return dataset.payments
      .filter((p) => p.reconciliationStatus !== 'REVERSED')
      .map((p) => {
        const ret = retMap.get(p.retailerId);
        const beat = retToBeat.get(p.retailerId);
        const fosUid = p.collectedByUid || beat?.fosUid || 'owner';
        return {
          _id: p.id,
          _fosUid: fosUid,
          _beatId: beat?.beatId ?? '',
          _retailerId: p.retailerId,
          _productId: '',
          _amount: p.amount,
          referenceNo: p.referenceNo,
          date: p.date,
          month: p.date.slice(0, 7),
          fosName: p.collectedBy || beat?.fosName || 'Owner',
          beatName: beat?.beatName ?? 'Direct',
          retailerName: ret?.name ?? p.retailerId,
          mode: p.mode,
          status: (p.mode === 'CHEQUE' ? (p.chequeStatus ?? p.reconciliationStatus) : p.reconciliationStatus) ?? 'RECONCILED',
          amount: p.amount,
          targetAmount: fosTargetMap.get(fosUid)?.coll ?? 0
        };
      });
  }

  if (source === 'VISITS') {
    return dataset.visits.map((v) => ({
      _id: v.id,
      _fosUid: v.salespersonUid,
      _beatId: v.beatId ?? '',
      _retailerId: v.retailerId,
      _productId: '',
      _amount: v.orderAmount ?? v.collectionAmount ?? 0,
      date: v.date,
      month: v.date.slice(0, 7),
      fosName: v.salespersonName || v.salespersonUid,
      beatName: v.beatName || 'Unassigned Beat',
      retailerName: v.retailerName,
      status: v.outcome ?? v.status,
      noOrderReason: v.noOrderReason ?? '—',
      orderAmount: v.orderAmount ?? 0,
      collectionAmount: v.collectionAmount ?? 0,
      linesCount: v.linesCount ?? 0
    }));
  }

  if (source === 'CLAIMS') {
    const todayIso = getIstDateIso();
    return dataset.claims.map((c) => {
      const dt = c.submittedDate || c.date;
      const age = c.status === 'SETTLED' || c.status === 'REJECTED' ? 0 : Math.max(0, diffDaysIso(dt, todayIso));
      return {
        _id: c.id,
        _fosUid: 'owner',
        _beatId: '',
        _retailerId: '',
        _productId: '',
        _amount: c.amount,
        claimNumber: c.claimNumber,
        date: dt,
        month: dt.slice(0, 7),
        principalName: prinMap.get(c.principalId)?.name ?? c.principalId,
        claimType: c.type,
        status: c.status,
        amount: c.amount,
        settledAmount: c.settledAmount ?? (c.status === 'SETTLED' ? c.amount : 0),
        ageDays: age
      };
    });
  }

  if (source === 'STOCK') {
    return dataset.batches.map((b) => {
      const sku = skuMap.get(b.skuId);
      const status = b.qtyAvailable <= 0 ? 'ZERO_OR_NEG' : b.qtyAvailable <= (sku?.reorderLevel ?? 10) ? 'LOW' : 'OK';
      return {
        _id: b.id,
        _fosUid: 'owner',
        _beatId: '',
        _retailerId: '',
        _productId: b.skuId,
        _amount: round2(b.qtyAvailable * (b.sellingPrice || sku?.sellingPrice || 0)),
        productName: sku?.name ?? b.skuId,
        brand: sku?.brand ?? 'General',
        category: sku?.category ?? 'General',
        rack: b.rackLocation ?? sku?.rackLocation ?? 'Unassigned',
        batchNumber: b.batchNumber,
        date: b.expiryDate,
        status,
        qtyAvailable: b.qtyAvailable,
        mrpValue: round2(b.qtyAvailable * (b.sellingPrice || sku?.sellingPrice || 0)),
        costValue: round2(b.qtyAvailable * (b.purchasePrice || sku?.purchasePrice || 0))
      };
    });
  }

  if (source === 'PURCHASES') {
    return dataset.purchaseInvoices.map((pi) => ({
      _id: pi.id,
      _fosUid: 'owner',
      _beatId: '',
      _retailerId: '',
      _productId: '',
      _amount: pi.grandTotal,
      invoiceNumber: pi.supplierInvoiceNo,
      date: pi.invoiceDate,
      month: pi.invoiceDate.slice(0, 7),
      principalName: pi.principalName,
      status: pi.status,
      grandTotal: pi.grandTotal,
      itcTax: round2(pi.cgstAmount + pi.sgstAmount + pi.igstAmount),
      balanceDue: pi.balanceDue
    }));
  }

  if (source === 'RETAILERS') {
    return dataset.retailers.map((r) => {
      const beat = retToBeat.get(r.id);
      const pct = r.creditLimit > 0 ? (r.outstandingBalance / r.creditLimit) * 100 : 0;
      const status = pct >= 90 ? 'OVER_90_PCT' : pct >= 70 ? 'WATCH' : 'SAFE';
      return {
        _id: r.id,
        _fosUid: beat?.fosUid ?? 'owner',
        _beatId: beat?.beatId ?? '',
        _retailerId: r.id,
        _productId: '',
        _amount: r.outstandingBalance,
        retailerName: r.name,
        territory: r.territory,
        beatName: beat?.beatName ?? 'Unassigned',
        outletClass: `Class ${r.outletClass ?? 'B'}`,
        channel: r.channel ?? 'KIRANA',
        date: r.lastVisitDate ?? '',
        status,
        outstandingBalance: r.outstandingBalance,
        creditLimit: r.creditLimit
      };
    });
  }

  if (source === 'POS_SALES') {
    return (dataset.retailBills ?? []).map((b) => {
      const cogs = round2(b.lines.reduce((s, ln) => s + (skuMap.get(ln.skuId)?.purchasePrice ?? 0) * ln.qty, 0));
      return {
        _id: b.id, _fosUid: b.cashierUid, _beatId: b.outletId, _retailerId: b.customerId ?? '', _productId: b.lines[0]?.skuId ?? '',
        _amount: b.grandTotal, billNumber: b.billNumber, date: b.billDate, outletId: b.outletId, cashierName: b.cashierName,
        paymentMode: b.paymentMode, status: b.status, discountTotal: b.totalDiscountINR, grandTotal: b.grandTotal,
        costOfGoods: cogs, grossMargin: round2(b.grandTotal - cogs)
      };
    });
  }

  if (source === 'POS_PAYMENTS') {
    const out: FlatRow[] = [];
    for (const p of dataset.retailPayments ?? []) {
      for (const t of p.tenders) {
        out.push({
          _id: `${p.id}_${t.id}`, _fosUid: p.cashierUid, _beatId: p.outletId, _retailerId: p.customerMobile ?? '', _productId: '',
          _amount: t.amountINR, date: p.date, billNumber: p.billNumber ?? p.id, mode: t.mode,
          bankMatchStatus: t.bankMatchStatus ?? 'MATCHED', amountINR: t.amountINR
        });
      }
    }
    return out;
  }

  if (source === 'POS_STOCK') {
    return dataset.batches.map((b) => {
      const sku = skuMap.get(b.skuId);
      const costVal = round2((b.purchasePrice > 0 ? b.purchasePrice : (sku?.purchasePrice ?? 0)) * b.qtyAvailable);
      return {
        _id: b.id, _fosUid: '', _beatId: b.warehouseId, _retailerId: '', _productId: b.skuId,
        _amount: costVal, skuName: sku?.name ?? b.skuId, warehouseId: b.warehouseId, expiryDate: b.expiryDate,
        date: b.expiryDate, qtyAvailable: b.qtyAvailable, costValue: costVal
      };
    });
  }

  if (source === 'POS_DELIVERIES') {
    return (dataset.retailDeliveries ?? []).map((d) => ({
      _id: d.id, _fosUid: d.assignedBoyUid, _beatId: d.outletId, _retailerId: d.customerPhone, _productId: '',
      _amount: d.collectedAmountINR, deliveryNumber: d.deliveryNumber, date: d.date,
      assignedBoyName: d.assignedBoyName, status: d.status, collectedAmountINR: d.collectedAmountINR
    }));
  }

  if (source === 'POS_CUSTOMER_CREDIT') {
    return (dataset.retailKhataCustomers ?? []).map((c) => ({
      _id: c.id, _fosUid: '', _beatId: '', _retailerId: c.id, _productId: '',
      _amount: c.currentBalanceINR, customerName: c.name, mobile: c.mobile, accountType: c.accountType,
      date: c.lastPaymentDate ?? c.createdAt.slice(0, 10), currentBalanceINR: c.currentBalanceINR, creditLimitINR: c.creditLimitINR
    }));
  }

  // EXCEPTIONS
  return dataset.exceptions.map((e) => ({
    _id: e.id,
    _fosUid: e.requestedByUid,
    _beatId: '',
    _retailerId: '',
    _productId: '',
    _amount: e.amountINR ?? 0,
    date: e.date,
    month: e.date.slice(0, 7),
    exceptionType: e.type,
    fosName: e.requestedBy,
    status: e.resolved ? 'RESOLVED' : e.status,
    reason: e.reason,
    amountINR: e.amountINR ?? 0
  }));
}

export function applyCustomFilters(
  rawRows: FlatRow[],
  filters: CustomReportFilterConfig,
  user: UserProfile,
  overrideDateRange?: { fromDate: string; toDate: string }
): FlatRow[] {
  const fromDate = overrideDateRange ? overrideDateRange.fromDate : filters.fromDate;
  const toDate = overrideDateRange ? overrideDateRange.toDate : filters.toDate;
  const isFosOnly = user.role === 'sales_rep';

  return rawRows.filter((row) => {
    // Role isolation: FOS sees ONLY own data!
    if (isFosOnly && String(row._fosUid) !== user.uid) {
      return false;
    }
    if ((fromDate || toDate) && row.date) {
      if (!isDateInRange(String(row.date), fromDate, toDate)) return false;
    }
    if (!isFosOnly && filters.fosUid && filters.fosUid !== 'ALL' && String(row._fosUid) !== filters.fosUid) {
      return false;
    }
    if (filters.beatId && filters.beatId !== 'ALL' && String(row._beatId) !== filters.beatId) {
      return false;
    }
    if (filters.retailerId && filters.retailerId !== 'ALL' && String(row._retailerId) !== filters.retailerId) {
      return false;
    }
    if (filters.productId && filters.productId !== 'ALL' && String(row._productId) !== filters.productId) {
      return false;
    }
    if (filters.status && filters.status !== 'ALL' && String(row.status) !== filters.status) {
      return false;
    }
    const amt = Number(row._amount ?? 0);
    if (typeof filters.minAmount === 'number' && Number.isFinite(filters.minAmount) && amt < filters.minAmount) {
      return false;
    }
    if (typeof filters.maxAmount === 'number' && Number.isFinite(filters.maxAmount) && filters.maxAmount > 0 && amt > filters.maxAmount) {
      return false;
    }
    return true;
  });
}

export function computePreviousDateRange(fromDate: string, toDate: string): { fromDate: string; toDate: string; label: string } | null {
  if (!fromDate || !toDate) return null;
  const spanDays = Math.max(1, diffDaysIso(fromDate, toDate) + 1);
  const pTo = addDaysIst(fromDate, -1);
  const pFrom = addDaysIst(pTo, -(spanDays - 1));
  return { fromDate: pFrom, toDate: pTo, label: `${pFrom}..${pTo}` };
}

