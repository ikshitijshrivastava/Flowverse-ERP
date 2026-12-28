import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Download,
  FlaskConical,
  IndianRupee,
  Package,
  Play,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Trash2,
  Wifi,
  WifiOff
} from 'lucide-react';
import type {
  AppLanguage,
  PilotOperationalEvent,
  PilotPaymentSummaryMode
} from '../types/domain';
import { formatINR } from '../lib/indianFormat';
import { pText } from '../lib/pilotTelemetryEngine';
import {
  buildPilotMonitoringCsv,
  buildPilotMonitoringJson,
  clearPilotMonitoringStoresForTests,
  computeThreeShopPilotMonitoringReport,
  generatePilotDemoEventForShop,
  ingestPilotOperationalEvent,
  loadLocalPilotOpsEvents,
  runThreeShopDemoSimulationCycle,
  THREE_PILOT_DEMO_SHOPS
} from '../lib/pilotMonitoringEngine';
import { VirtualList } from './VirtualList';

interface Props {
  lang: AppLanguage;
  demoMode: boolean;
  liveEventsOverride?: PilotOperationalEvent[];
  simulatedEventsOverride?: PilotOperationalEvent[];
  onNotify?: (msg: string) => void;
}

export const VendorPilotOpsMonitorPanel: React.FC<Props> = ({
  lang,
  demoMode,
  liveEventsOverride,
  simulatedEventsOverride,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  // Strictly separate LIVE vs SIMULATED/DEMO — never mix them!
  const [viewMode, setViewMode] = useState<'LIVE' | 'SIMULATED'>(demoMode ? 'SIMULATED' : 'LIVE');
  const [selectedShopKey, setSelectedShopKey] = useState<string>('ALL');
  const [cloudLiveEvents, setCloudLiveEvents] = useState<PilotOperationalEvent[]>([]);
  const [localLiveRev, setLocalLiveRev] = useState(0);
  const [simRev, setSimRev] = useState(0);
  const [simCycleSeq, setSimCycleSeq] = useState(1);
  const [autoPulse, setAutoPulse] = useState(false);

  // Lazy Firestore subscription ONLY for LIVE mode (zero static firestore import in vendor-console!)
  useEffect(() => {
    if (demoMode || liveEventsOverride) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void import('../lib/storageVendorRetailService').then((mod) => {
      if (!active) return;
      unsub = mod.subscribePilotOperationalEvents((rows) => {
        setCloudLiveEvents(rows);
      });
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [demoMode, liveEventsOverride]);

  // Seed 1 initial demo cycle automatically ONLY when viewing SIMULATED mode with 0 simulated events
  useEffect(() => {
    if (viewMode !== 'SIMULATED' || simulatedEventsOverride) return;
    const existing = loadLocalPilotOpsEvents('SIMULATED');
    if (existing.length === 0) {
      void runThreeShopDemoSimulationCycle(1).then(() => {
        setSimCycleSeq(2);
        setSimRev((v) => v + 1);
      });
    }
  }, [viewMode, simulatedEventsOverride]);

  // Optional Auto-Pulse live demo stream (every 4s in SIMULATED mode only)
  useEffect(() => {
    if (!autoPulse || viewMode !== 'SIMULATED') return;
    const timer = window.setInterval(() => {
      setSimCycleSeq((prev) => {
        const next = prev + 1;
        void runThreeShopDemoSimulationCycle(next).then(() => setSimRev((v) => v + 1));
        return next;
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [autoPulse, viewMode]);

  const rawEvents = useMemo(() => {
    if (viewMode === 'LIVE') {
      if (liveEventsOverride) return liveEventsOverride;
      const localLive = loadLocalPilotOpsEvents('LIVE');
      return [...cloudLiveEvents, ...localLive];
    }
    if (simulatedEventsOverride) return simulatedEventsOverride;
    return loadLocalPilotOpsEvents('SIMULATED');
  }, [viewMode, liveEventsOverride, simulatedEventsOverride, cloudLiveEvents, localLiveRev, simRev]);

  const report = useMemo(
    () =>
      computeThreeShopPilotMonitoringReport({
        events: rawEvents,
        viewMode,
        registeredShops: viewMode === 'SIMULATED' ? THREE_PILOT_DEMO_SHOPS : undefined
      }),
    [rawEvents, viewMode]
  );

  const selectedShop = useMemo(
    () =>
      selectedShopKey === 'ALL'
        ? null
        : report.shops.find((s) => `${s.tenantId}::${s.shopId}` === selectedShopKey) ?? null,
    [report.shops, selectedShopKey]
  );

  const activeStats = selectedShop
    ? {
        grossSalesINR: selectedShop.grossSalesINR,
        returnsINR: selectedShop.returnsINR,
        netSalesINR: selectedShop.netSalesINR,
        billsCount: selectedShop.billsCount,
        returnsCount: selectedShop.returnsCount,
        purchasesCount: selectedShop.purchasesCount,
        purchasesINR: selectedShop.purchasesINR,
        stockMovementsCount: selectedShop.stockMovementsCount,
        netStockDeltaUnits: selectedShop.netStockDeltaUnits,
        paymentTotalsINR: selectedShop.paymentTotalsINR,
        pendingTxCount: selectedShop.pendingTxCount,
        errorsCount: selectedShop.errorsCount
      }
    : {
        grossSalesINR: report.consolidated.grossSalesINR,
        returnsINR: report.consolidated.returnsINR,
        netSalesINR: report.consolidated.netSalesINR,
        billsCount: report.consolidated.billsCount,
        returnsCount: report.consolidated.returnsCount,
        purchasesCount: report.consolidated.purchasesCount,
        purchasesINR: report.consolidated.purchasesINR,
        stockMovementsCount: report.consolidated.stockMovementsCount,
        netStockDeltaUnits: report.consolidated.netStockDeltaUnits,
        paymentTotalsINR: report.consolidated.paymentTotalsINR,
        pendingTxCount: report.consolidated.totalPendingTxCount,
        errorsCount: report.consolidated.totalErrorsCount
      };

  const visibleEvents = useMemo(
    () =>
      selectedShopKey === 'ALL'
        ? report.events
        : report.events.filter((e) => `${e.tenantId}::${e.shopId}` === selectedShopKey),
    [report.events, selectedShopKey]
  );

  const handleSimulateCycle = async () => {
    const seq = simCycleSeq;
    setSimCycleSeq((v) => v + 1);
    await runThreeShopDemoSimulationCycle(seq);
    setSimRev((v) => v + 1);
    onNotify?.(
      pText(
        lang,
        'Simulated realistic bills, returns, purchases, stock & sync events across all 3 shops.',
        'तीनों दुकानों के लिए नए डेमो बिल, वापसी, खरीद, स्टॉक व sync इवेंट जोड़े गए।'
      )
    );
  };

  const handleSimulateSingleKind = async (kind: 'BILL' | 'RETURN' | 'PURCHASE' | 'STOCK_MOVE' | 'SYNC_OK' | 'SYNC_ERROR') => {
    const seq = simCycleSeq;
    setSimCycleSeq((v) => v + 1);
    const shopIdx = (seq % 3) as 0 | 1 | 2;
    const evs = generatePilotDemoEventForShop({ shopIndex: shopIdx, kind, seqNumber: seq * 100 });
    for (const ev of evs) {
      await ingestPilotOperationalEvent(ev, { syncCloud: false });
    }
    setSimRev((v) => v + 1);
  };

  const handleResetDemoSim = () => {
    setAutoPulse(false);
    clearPilotMonitoringStoresForTests('SIMULATED');
    setSimCycleSeq(1);
    setSimRev((v) => v + 1);
  };

  const handleDownloadCsv = () => {
    const csv = buildPilotMonitoringCsv(report, selectedShopKey);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pilot-monitor-${viewMode.toLowerCase()}-${selectedShop ? selectedShop.shopId.toLowerCase() : 'all-3-shops'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(pText(lang, 'Downloaded Pilot Monitoring CSV report.', 'पायलट मॉनिटरिंग CSV रिपोर्ट डाउनलोड हुई।'));
  };

  const handleDownloadJson = () => {
    const json = buildPilotMonitoringJson(report, selectedShopKey);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pilot-monitor-${viewMode.toLowerCase()}-${selectedShop ? selectedShop.shopId.toLowerCase() : 'all-3-shops'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(pText(lang, 'Downloaded Pilot Monitoring JSON report.', 'पायलट मॉनिटरिंग JSON रिपोर्ट डाउनलोड हुई।'));
  };

  const paymentLabels: Record<PilotPaymentSummaryMode, string> = {
    CASH: pText(lang, 'Cash', 'कैश'),
    UPI: 'UPI',
    CARD: pText(lang, 'Card', 'कार्ड'),
    CREDIT: pText(lang, 'Credit', 'उधार'),
    CHEQUE: pText(lang, 'Cheque', 'चेक'),
    SPLIT: pText(lang, 'Split', 'स्प्लिट')
  };

  return (
    <div data-testid="vendor-pilot-ops-monitor" className="space-y-4 text-xs">
      {/* Mode Distinction Banner & LIVE vs DEMO SIMULATOR Switcher */}
      <div
        data-testid="pilot-ops-mode-banner"
        data-pilot-mode={viewMode}
        className={`rounded-2xl border-2 p-4 shadow-sm space-y-3 ${
          viewMode === 'LIVE'
            ? 'border-emerald-400 bg-emerald-50/70 text-emerald-950'
            : 'border-amber-400 bg-amber-50/80 text-amber-950'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              viewMode === 'LIVE' ? 'bg-emerald-700 text-white' : 'bg-amber-500 text-slate-950'
            }`}>
              {viewMode === 'LIVE' ? <ShieldCheck className="h-5 w-5" /> : <FlaskConical className="h-5 w-5" />}
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                  viewMode === 'LIVE' ? 'bg-emerald-700 text-white' : 'bg-amber-500 text-slate-950'
                }`}>
                  {viewMode === 'LIVE'
                    ? pText(lang, 'ACTUAL LIVE SHOPS', 'असली लाइव दुकानें')
                    : pText(lang, 'SIMULATED DEMO MODE — NOT REAL REVENUE', 'डेमो सिम्युलेशन — असली कमाई नहीं')}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {pText(lang, 'Three-Shop Live Operations Monitor', 'तीन-दुकान लाइव संचालन मॉनिटर')}
                </h3>
              </div>
              <p className="text-[11px] font-semibold">
                {viewMode === 'LIVE'
                  ? pText(
                      lang,
                      'Showing strictly actual LIVE POS events from real shops. Simulated/demo figures are NEVER mixed into live business performance.',
                      'केवल असली दुकानों के वास्तविक लाइव POS लेन-देन दिख रहे हैं। डेमो या सैंपल आँकड़े कभी यहाँ नहीं जोड़े जाते।'
                    )
                  : pText(
                      lang,
                      'Interactive Demo Simulator generating realistic bills, returns, purchases, stock & sync events across 3 independent shops — zero real customers or payments.',
                      'इंटरैक्टिव डेमो सिम्युलेटर तीनों दुकानों के लिए नकली बिल, वापसी, खरीद, स्टॉक व sync इवेंट बनाता है — कोई असली ग्राहक या पेमेंट नहीं।'
                    )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="pilot-ops-mode-live-btn"
              onClick={() => {
                setAutoPulse(false);
                setViewMode('LIVE');
                setSelectedShopKey('ALL');
                setLocalLiveRev((v) => v + 1);
              }}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 font-extrabold ${
                viewMode === 'LIVE'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'border border-emerald-400 bg-white text-emerald-950'
              }`}
            >
              {pText(lang, 'Live Shops Only', 'सिर्फ़ लाइव दुकानें')}
            </button>
            <button
              type="button"
              data-testid="pilot-ops-mode-sim-btn"
              onClick={() => {
                setViewMode('SIMULATED');
                setSelectedShopKey('ALL');
              }}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 font-extrabold ${
                viewMode === 'SIMULATED'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'border border-amber-400 bg-white text-amber-950'
              }`}
            >
              {pText(lang, 'Demo Simulator', 'डेमो सिम्युलेटर')}
            </button>
          </div>
        </div>

        {/* Interactive Demo Controls (Visible ONLY in SIMULATED mode!) */}
        {viewMode === 'SIMULATED' && (
          <div data-testid="pilot-demo-simulator-controls" className="flex flex-wrap items-center gap-1.5 border-t border-amber-300/70 pt-3">
            <button
              type="button"
              data-testid="pilot-sim-cycle-btn"
              onClick={() => void handleSimulateCycle()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-extrabold text-white hover:bg-slate-800"
            >
              <Play className="h-4 w-4 text-amber-400" />
              <span>{pText(lang, 'Simulate 3-Shop Activity', '3 दुकानों का लेन-देन चलाएँ')}</span>
            </button>
            <button
              type="button"
              data-testid="pilot-sim-bill-btn"
              onClick={() => void handleSimulateSingleKind('BILL')}
              className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-slate-900"
            >
              {pText(lang, '+ Bill', '+ बिल')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-return-btn"
              onClick={() => void handleSimulateSingleKind('RETURN')}
              className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-slate-900"
            >
              {pText(lang, '+ Return', '+ वापसी')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-purchase-btn"
              onClick={() => void handleSimulateSingleKind('PURCHASE')}
              className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-slate-900"
            >
              {pText(lang, '+ Purchase', '+ खरीद')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-stock-btn"
              onClick={() => void handleSimulateSingleKind('STOCK_MOVE')}
              className="min-h-[44px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-slate-900"
            >
              {pText(lang, '+ Stock Move', '+ स्टॉक')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-sync-err-btn"
              onClick={() => void handleSimulateSingleKind('SYNC_ERROR')}
              className="min-h-[44px] rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-900"
            >
              {pText(lang, '+ Sync Error', '+ Sync एरर')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-autopulse-btn"
              onClick={() => setAutoPulse((v) => !v)}
              className={`min-h-[44px] rounded-xl border px-3 py-1.5 font-extrabold ${
                autoPulse ? 'border-emerald-600 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-800'
              }`}
            >
              {autoPulse ? pText(lang, 'Auto-Pulse: ON', 'ऑटो-पल्स: चालू') : pText(lang, 'Auto-Pulse: OFF', 'ऑटो-पल्स: बंद')}
            </button>
            <button
              type="button"
              data-testid="pilot-sim-reset-btn"
              onClick={handleResetDemoSim}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{pText(lang, 'Reset Demo', 'रीसेट')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Consolidated vs Individual Shop Selector + CSV / JSON Download Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="pilot-scope-ALL"
              onClick={() => setSelectedShopKey('ALL')}
              className={`min-h-[44px] rounded-xl px-3.5 py-2 font-extrabold ${
                selectedShopKey === 'ALL'
                  ? 'bg-indigo-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {pText(
                lang,
                `Consolidated (${report.shops.length} Shops)`,
                `समेकित रिपोर्ट (${report.shops.length} दुकानें)`
              )}
            </button>
            {report.shops.map((sh) => {
              const skey = `${sh.tenantId}::${sh.shopId}`;
              return (
                <button
                  key={skey}
                  type="button"
                  data-testid={`pilot-scope-${sh.shopId}`}
                  onClick={() => setSelectedShopKey(skey)}
                  className={`min-h-[44px] rounded-xl px-3.5 py-2 font-extrabold ${
                    selectedShopKey === skey
                      ? 'bg-indigo-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {sh.shopId}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="pilot-export-csv-btn"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-extrabold text-slate-900 hover:bg-slate-100"
            >
              <Download className="h-4 w-4" />
              <span>{pText(lang, 'CSV Report', 'CSV रिपोर्ट')}</span>
            </button>
            <button
              type="button"
              data-testid="pilot-export-json-btn"
              onClick={handleDownloadJson}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 font-extrabold text-indigo-950 hover:bg-indigo-100"
            >
              <Download className="h-4 w-4" />
              <span>{pText(lang, 'JSON Report', 'JSON रिपोर्ट')}</span>
            </button>
          </div>
        </div>

        {/* Empty Honest Live State */}
        {viewMode === 'LIVE' && report.events.length === 0 && (
          <div
            data-testid="pilot-live-empty-state"
            className="rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-4 text-center space-y-1"
          >
            <p className="font-extrabold text-emerald-950">
              {pText(
                lang,
                '0 Live POS Transactions Recorded Yet — Zero Sample Figures Shown',
                'अभी 0 असली लाइव POS बिल दर्ज हैं — कोई सैंपल आँकड़ा नहीं दिखाया जा रहा'
              )}
            </p>
            <p className="text-[11px] font-semibold text-slate-600">
              {pText(
                lang,
                'As soon as any pilot shop creates a real bill, return, purchase, or stock count in RetailFlow, real figures appear here automatically. Tap "Demo Simulator" above to preview changing operational data safely.',
                'जैसे ही कोई पायलट दुकान RetailFlow में असली बिल, वापसी, खरीद या स्टॉक दर्ज करेगी, असली आँकड़े यहाँ अपने-आप दिखेंगे। अभ्यास देखने के लिए ऊपर "डेमो सिम्युलेटर" दबाएँ।'
              )}
            </p>
          </div>
        )}

        {/* Operational KPI Grid */}
        <div data-testid="pilot-ops-kpi-grid" className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 font-bold text-emerald-800">
              <IndianRupee className="h-3.5 w-3.5" />
              <span>{pText(lang, 'Net Sales', 'शुद्ध बिक्री')}</span>
            </p>
            <p data-testid="pilot-kpi-net-sales" className="text-base font-black text-emerald-950">
              {formatINR(activeStats.netSalesINR)}
            </p>
            <p className="text-[10px] font-semibold text-emerald-800">
              {pText(lang, `Gross: ${formatINR(activeStats.grossSalesINR)}`, `कुल: ${formatINR(activeStats.grossSalesINR)}`)}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 font-bold text-indigo-800">
              <Receipt className="h-3.5 w-3.5" />
              <span>{pText(lang, 'Bills & Returns', 'बिल व वापसी')}</span>
            </p>
            <p data-testid="pilot-kpi-bills-returns" className="text-base font-black text-indigo-950">
              {activeStats.billsCount} / {activeStats.returnsCount}
            </p>
            <p className="text-[10px] font-semibold text-indigo-800">
              {pText(lang, `Returns: ${formatINR(activeStats.returnsINR)}`, `वापसी: ${formatINR(activeStats.returnsINR)}`)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-0.5">
            <p className="flex items-center gap-1 font-bold text-slate-700">
              <Package className="h-3.5 w-3.5" />
              <span>{pText(lang, 'Purchases & Stock', 'खरीद व स्टॉक')}</span>
            </p>
            <p className="text-base font-black text-slate-900">
              {activeStats.purchasesCount} • {activeStats.stockMovementsCount}
            </p>
            <p className="text-[10px] font-semibold text-slate-600">
              {pText(
                lang,
                `Delta: ${activeStats.netStockDeltaUnits >= 0 ? '+' : ''}${activeStats.netStockDeltaUnits} u`,
                `अंतर: ${activeStats.netStockDeltaUnits >= 0 ? '+' : ''}${activeStats.netStockDeltaUnits}`
              )}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-0.5">
            <p className="flex items-center gap-1 font-bold text-amber-900">
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{pText(lang, 'Pending & Errors', 'बाकी व एरर')}</span>
            </p>
            <p className="text-base font-black text-amber-950">
              {activeStats.pendingTxCount} / {activeStats.errorsCount}
            </p>
            <p className="text-[10px] font-semibold text-amber-800">
              {pText(
                lang,
                `Duplicates blocked: ${report.duplicatesPreventedCount}`,
                `डुप्लीकेट रोके गए: ${report.duplicatesPreventedCount}`
              )}
            </p>
          </div>

          <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="font-bold text-slate-700">
              {pText(lang, 'Payment Summary', 'पेमेंट सारांश')}
            </p>
            <div className="flex flex-wrap gap-1 text-[10px] font-bold">
              {(['UPI', 'CASH', 'CARD', 'CREDIT', 'SPLIT'] as PilotPaymentSummaryMode[]).map((pm) => (
                <span key={pm} className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-slate-800">
                  {paymentLabels[pm]}: {formatINR(activeStats.paymentTotalsINR[pm])}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Three Independent Shop Health Cards */}
        {report.shops.length > 0 && (
          <div data-testid="pilot-shop-cards-grid" className="grid gap-3 md:grid-cols-3">
            {report.shops.map((sh) => {
              const skey = `${sh.tenantId}::${sh.shopId}`;
              const isSelected = selectedShopKey === skey;
              const online = sh.deviceStatus === 'ONLINE';
              return (
                <div
                  key={skey}
                  data-testid={`pilot-shop-card-${sh.shopId}`}
                  className={`rounded-2xl border-2 p-3.5 space-y-2 transition ${
                    isSelected ? 'border-indigo-600 bg-indigo-50/40' : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
                        <Store className="h-4 w-4 shrink-0 text-indigo-700" />
                        <span className="truncate">{sh.shopLabel}</span>
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {sh.tenantId} • {sh.activeTills.join(', ') || sh.shopId}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                        online
                          ? 'bg-emerald-100 text-emerald-900'
                          : sh.deviceStatus === 'DEGRADED'
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                      <span>{sh.deviceStatus}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-white p-2 border border-slate-200">
                      <span className="text-slate-500">{pText(lang, 'Net Sales', 'शुद्ध बिक्री')}</span>
                      <p className="font-extrabold text-emerald-800">{formatINR(sh.netSalesINR)}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-slate-200">
                      <span className="text-slate-500">{pText(lang, 'Bills / Returns', 'बिल / वापसी')}</span>
                      <p className="font-extrabold text-slate-900">{sh.billsCount} / {sh.returnsCount}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-slate-200">
                      <span className="text-slate-500">{pText(lang, 'Purchases', 'खरीद')}</span>
                      <p className="font-extrabold text-slate-900">{formatINR(sh.purchasesINR)}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-slate-200">
                      <span className="text-slate-500">{pText(lang, 'Pending / Err', 'बाकी / एरर')}</span>
                      <p className={`font-extrabold ${sh.errorsCount > 0 || sh.pendingTxCount > 0 ? 'text-rose-700' : 'text-emerald-800'}`}>
                        {sh.pendingTxCount} / {sh.errorsCount}
                      </p>
                    </div>
                  </div>

                  <p className="text-[10px] font-semibold text-slate-600">
                    {pText(lang, 'Last Sync:', 'लास्ट Sync:')}{' '}
                    <span className="font-mono">{sh.lastSyncAtIst ? sh.lastSyncAtIst.slice(0, 16).replace('T', ' ') : '—'}</span>
                  </p>

                  {sh.recentErrors.length > 0 && (
                    <p className="flex items-start gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{sh.recentErrors[0]}</span>
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedShopKey(isSelected ? 'ALL' : skey)}
                    className="min-h-[40px] w-full rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-indigo-900 hover:bg-indigo-50"
                  >
                    {isSelected
                      ? pText(lang, 'Back to Consolidated View', 'समेकित रिपोर्ट देखें')
                      : pText(lang, 'Inspect Shop Report', 'इस दुकान की रिपोर्ट देखें')}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Deduplicated Live / Simulated Operational Event Stream */}
        {visibleEvents.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <p className="flex items-center gap-1.5 font-extrabold text-slate-800">
              <Activity className="h-4 w-4 text-indigo-700" />
              <span>
                {pText(
                  lang,
                  `Deduplicated Operational Events (${visibleEvents.length})`,
                  `डुप्लीकेट-मुक्त संचालन इवेंट (${visibleEvents.length})`
                )}
              </span>
            </p>
            <VirtualList
              testId="pilot-ops-events-virtual-list"
              items={visibleEvents}
              itemHeightPx={64}
              containerHeightPx={Math.min(260, Math.max(72, visibleEvents.length * 64))}
              getKey={(ev) => ev.idempotencyKey}
              renderItem={(ev) => (
                <div className="flex h-[58px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-slate-900">
                      {ev.shopId} • {ev.eventType} {ev.paymentMode ? `(${ev.paymentMode})` : ''}
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-500">
                      {ev.tillId} • {ev.timestampIst.slice(11, 19)} • {isHi ? (ev.dataMode === 'LIVE' ? 'लाइव' : 'डेमो') : ev.dataMode}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    {ev.amountINR > 0 && <p className="font-extrabold text-emerald-800">{formatINR(ev.amountINR)}</p>}
                    {typeof ev.stockDeltaUnits === 'number' && ev.stockDeltaUnits !== 0 && (
                      <p className="text-[10px] font-bold text-indigo-700">
                        {ev.stockDeltaUnits > 0 ? `+${ev.stockDeltaUnits}` : ev.stockDeltaUnits}
                      </p>
                    )}
                    {ev.eventType === 'SYNC_ERROR' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-rose-700">
                        <RotateCcw className="h-3 w-3" /> {ev.pendingTxCount ?? 0}
                      </span>
                    )}
                  </div>
                </div>
              )}
            />
          </div>
        )}
      </div>
    </div>
  );
};
