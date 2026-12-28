import React, { useMemo, useRef, useState } from 'react';
import { BarChart3, Download, FileText, MessageCircle } from 'lucide-react';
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
} from '../../types/domain';
import { computeRetailReport, getPermittedRetailReports, RetailReportId } from '../../lib/retailReportsEngine';
import { downloadReportPdfWithChart, shareReportOnWhatsAppAsImage, triggerReportCsvDownload } from '../../lib/reports/reportExportEngine';
import { ReportChartRenderer } from '../reports/ReportCharts';
import { getAllowedOutletsForUser } from '../../lib/retailMultiOutletEngine';
import { rText } from '../../lib/retailFlowConfig';
import { getIstDateIso } from '../../lib/istDate';
import { loadRetailLocalState } from '../../lib/retailOfflineStore';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companyName: string;
  outlets: BranchWarehouse[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  bills?: RetailBill[];
  payments?: RetailPaymentRecord[];
  deliveries?: RetailDelivery[];
  khataCustomers?: RetailKhataCustomer[];
  offers?: RetailOffer[];
  missedSales?: RetailMissedSale[];
  purchaseBills?: RetailPurchaseBill[];
  onNotify: (msg: string) => void;
}

const EMPTY_BILLS: RetailBill[] = [];
const EMPTY_PAYMENTS: RetailPaymentRecord[] = [];
const EMPTY_DELIVERIES: RetailDelivery[] = [];
const EMPTY_KHATA: RetailKhataCustomer[] = [];
const EMPTY_OFFERS: RetailOffer[] = [];
const EMPTY_MISSED: RetailMissedSale[] = [];
const EMPTY_PURCH: RetailPurchaseBill[] = [];

export const RetailReportsPanel: React.FC<Props> = ({
  user,
  lang,
  companyName,
  outlets,
  products,
  batches,
  bills = EMPTY_BILLS,
  payments = EMPTY_PAYMENTS,
  deliveries = EMPTY_DELIVERIES,
  khataCustomers = EMPTY_KHATA,
  offers = EMPTY_OFFERS,
  missedSales = EMPTY_MISSED,
  purchaseBills = EMPTY_PURCH,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const permitted = useMemo(() => getPermittedRetailReports(user), [user]);
  const allowedOutlets = useMemo(() => getAllowedOutletsForUser(user, outlets), [user, outlets]);

  const [selectedId, setSelectedId] = useState<RetailReportId>(permitted[0]?.id ?? 'rf_daily_sales_tender');
  const [fromDate, setFromDate] = useState('2026-01-01');
  const [toDate, setToDate] = useState(getIstDateIso());
  const [outletId, setOutletId] = useState('ALL');
  const [drillKey, setDrillKey] = useState<string | null>(null);
  const chartSvgRef = useRef<SVGSVGElement>(null);

  const localPersisted = useMemo(() => {
    const posLocal = loadRetailLocalState(user.tenantId, outlets[0]?.id || 'shop-main-01', user.displayName);
    let savedKhata: RetailKhataCustomer[] = [];
    let savedPurchases: RetailPurchaseBill[] = [];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const khRaw = window.localStorage.getItem(`distflow_retail_khata_v53_${user.tenantId}`);
        if (khRaw) {
          const parsed = JSON.parse(khRaw);
          if (Array.isArray(parsed.customers)) savedKhata = parsed.customers as RetailKhataCustomer[];
        }
        const purRaw = window.localStorage.getItem(`distflow_retail_purchases_v55_${user.tenantId}`);
        if (purRaw) {
          const parsed = JSON.parse(purRaw);
          if (Array.isArray(parsed.bills)) savedPurchases = parsed.bills as RetailPurchaseBill[];
        }
      }
    } catch { /* ignore */ }
    return {
      bills: posLocal.bills,
      missedSales: posLocal.missedSales,
      khataCustomers: savedKhata,
      purchaseBills: savedPurchases
    };
  }, [user.tenantId, user.displayName, outlets]);

  const effectiveBills = bills.length > 0 ? bills : localPersisted.bills;
  const effectiveMissed = missedSales.length > 0 ? missedSales : localPersisted.missedSales;
  const effectiveKhata = khataCustomers.length > 0 ? khataCustomers : localPersisted.khataCustomers;
  const effectivePurchases = purchaseBills.length > 0 ? purchaseBills : localPersisted.purchaseBills;

  const computed = useMemo(
    () =>
      computeRetailReport(
        selectedId,
        {
          user,
          outlets,
          products,
          batches,
          bills: effectiveBills,
          payments,
          deliveries,
          khataCustomers: effectiveKhata,
          offers,
          missedSales: effectiveMissed,
          purchaseBills: effectivePurchases
        },
        { fromDate, toDate, outletId },
        lang
      ),
    [selectedId, user, outlets, products, batches, effectiveBills, payments, deliveries, effectiveKhata, offers, effectiveMissed, effectivePurchases, fromDate, toDate, outletId, lang]
  );

  const visibleRows = drillKey ? computed.rows.filter((r) => r.drillKey === drillKey) : computed.rows;

  return (
    <div data-testid="retail-reports-panel" className="space-y-4">
      <div className="rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, `RetailFlow Reports Suite (${permitted.length} Reports)`, `RetailFlow रिपोर्ट्स (${permitted.length} रिपोर्ट्स)`)}
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5 text-xs font-bold" />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5 text-xs font-bold" />
            <select value={outletId} onChange={(e) => setOutletId(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5 text-xs font-bold">
              <option value="ALL">All Permitted Outlets ({allowedOutlets.length})</option>
              {allowedOutlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {permitted.map((r) => (
            <button key={r.id} type="button" data-testid={`retail-report-pill-${r.id}`} onClick={() => { setSelectedId(r.id); setDrillKey(null); }} className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-bold ${selectedId === r.id ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
              {isHi ? r.titleHinglish : r.titleEn}
            </button>
          ))}
        </div>
      </div>

      <div data-testid="retail-report-output" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-base font-extrabold text-slate-900">{computed.title}</h4>
            <p data-testid="retail-report-data-covered" className="mt-0.5 text-[11px] font-semibold text-indigo-700">{computed.dataCovered?.summaryLine}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" data-testid="retail-report-csv-btn" onClick={() => { triggerReportCsvDownload(computed); onNotify('Exported RetailFlow report CSV.'); }} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 font-bold text-white">
              <Download className="h-4 w-4" /> CSV
            </button>
            <button type="button" data-testid="retail-report-pdf-btn" onClick={() => { void downloadReportPdfWithChart({ report: computed, companyName, mainChartSvg: chartSvgRef.current }); onNotify('Exported RetailFlow report PDF.'); }} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 font-bold text-white">
              <FileText className="h-4 w-4" /> PDF
            </button>
            <button type="button" data-testid="retail-report-wa-btn" onClick={() => { void shareReportOnWhatsAppAsImage({ report: computed, companyName, mainChartSvg: chartSvgRef.current }); }} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {computed.summaryCards.map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[10px] font-bold text-slate-500">{k.label}</p>
              <p className="mt-1 text-base font-extrabold text-slate-900">{k.value}</p>
            </div>
          ))}
        </div>

        <ReportChartRenderer
          spec={computed.mainChart}
          lang={lang}
          darkMode={false}
          activeDrillKey={drillKey}
          onSelectDrill={(k) => setDrillKey(k)}
          emptyStateMessage={computed.emptyStateMessage}
          emptyStateActionLabel={computed.emptyStateActionLabel}
          onEmptyAction={() => onNotify(computed.emptyStateMessage)}
          svgRef={chartSvgRef}
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                {computed.columns.map((c) => <th key={c.key} className={`p-2.5 ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr><td colSpan={computed.columns.length} className="p-4 text-center text-slate-500">{computed.emptyStateMessage}</td></tr>
              ) : (
                visibleRows.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    {computed.columns.map((c) => <td key={c.key} className={`p-2.5 ${c.align === 'right' ? 'text-right font-semibold' : ''}`}>{String(r.cells[c.key] ?? '')}</td>)}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {computed.whatToDo && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] font-semibold text-amber-950">
            • {computed.whatToDo}
          </div>
        )}
      </div>
    </div>
  );
};
