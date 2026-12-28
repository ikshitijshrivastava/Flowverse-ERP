import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FlaskConical,
  Play,
  RotateCcw,
  ShieldCheck,
  Store,
  Upload
} from 'lucide-react';
import type { AppLanguage, InventoryBatch, ProductSKU } from '../../types/domain';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import {
  buildDemoCompleteJsonPackage,
  buildDemoOpeningStockCsv,
  buildDemoPartiesCsv,
  buildDemoProductsCsv,
  buildDemoTransactionsAndReconCsv,
  generateNextDemoSandboxTransaction,
  importThreeShopDemoSandbox,
  loadThreeShopDemoSandbox,
  reconcileThreeShopDemoPack,
  resetThreeShopDemoSandbox,
  saveThreeShopDemoSandbox,
  RETAILFLOW_24_E2E_SCENARIOS,
  type ThreeShopDemoDataPackage
} from '../../lib/retailThreeShopDemoPack';

interface Props {
  lang: AppLanguage;
  onImportDemoCatalogIntoSession?: (products: ProductSKU[], batches: InventoryBatch[]) => void;
  onResetDemoSession?: () => void;
  onNotify?: (msg: string) => void;
}

export const RetailDemoDataPackPanel: React.FC<Props> = ({
  lang,
  onImportDemoCatalogIntoSession,
  onResetDemoSession,
  onNotify
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [pack, setPack] = useState<ThreeShopDemoDataPackage | null>(() => loadThreeShopDemoSandbox());
  const [selectedShopIdx, setSelectedShopIdx] = useState<0 | 1 | 2>(0);
  const [busyGen, setBusyGen] = useState(false);
  const [undoResetPack, setUndoResetPack] = useState<ThreeShopDemoDataPackage | null>(null);

  const recon = useMemo(() => (pack ? reconcileThreeShopDemoPack(pack) : null), [pack]);

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportDemo = () => {
    const imported = importThreeShopDemoSandbox();
    setUndoResetPack(null);
    setPack(imported);
    onImportDemoCatalogIntoSession?.(imported.products, imported.openingStock);
    onNotify?.(
      rText(
        lang,
        `Imported 3-Shop Demo Data (${imported.products.length} products, ${imported.openingStock.length} stock batches, ${imported.sales.length} bills) into isolated Demo Sandbox.`,
        `3-दुकान डेमो डेटा (${imported.products.length} प्रोडक्ट, ${imported.openingStock.length} स्टॉक बैच, ${imported.sales.length} बिल) सुरक्षित डेमो सैंडबॉक्स में इम्पोर्ट हो गया।`
      )
    );
  };

  const handleResetDemo = () => {
    if (pack) setUndoResetPack(pack);
    resetThreeShopDemoSandbox();
    setPack(null);
    onResetDemoSession?.();
    onNotify?.(
      rText(
        lang,
        'Demo Sandbox reset cleanly. Actual business data was not touched.',
        'डेमो सैंडबॉक्स पूरी तरह रीसेट हो गया। असली व्यापार डेटा पर कोई असर नहीं पड़ा।'
      )
    );
  };

  const handleGenerateTx = async (
    kind: 'CASH_BILL' | 'UPI_BILL' | 'SPLIT_BILL' | 'CREDIT_BILL' | 'LOOSE_BILL' | 'RETURN' | 'PURCHASE'
  ) => {
    setBusyGen(true);
    try {
      const basePack = pack ?? importThreeShopDemoSandbox();
      const updated = await generateNextDemoSandboxTransaction({
        pack: basePack,
        shopIndex: selectedShopIdx,
        kind
      });
      setPack(updated);
      onNotify?.(
        rText(
          lang,
          `Generated demo ${kind.replace('_', ' ')} for ${updated.shops[selectedShopIdx].shopId} (all totals reconciled).`,
          `${updated.shops[selectedShopIdx].shopId} के लिए नया डेमो लेन-देन जुड़ा और सभी मिलान सही हैं।`
        )
      );
    } finally {
      setBusyGen(false);
    }
  };

  return (
    <div data-testid="retail-demo-pack-panel" className="space-y-4 text-xs">
      <div
        data-testid="retail-demo-isolation-banner"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 shadow-sm"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-extrabold text-slate-900">
              {rText(
                lang,
                'Three-Shop Demo Data Pack & 24-Point QA Verifier (Isolated Sandbox)',
                '3-दुकान डेमो डेटा पैक और 24-बिंदु QA जाँच (अलग सुरक्षित सैंडबॉक्स)'
              )}
            </p>
            <p className="text-[11px] font-semibold">
              {rText(
                lang,
                'Demo data is strictly separate from actual business data — zero real customers, zero real payments, and instant 1-tap Demo Import or Demo Reset.',
                'डेमो डेटा असली व्यापार डेटा से पूरी तरह अलग है — न असली ग्राहक, न असली पेमेंट, और 1-टैप में इम्पोर्ट या रीसेट।'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="retail-demo-data-import-btn"
            onClick={handleImportDemo}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800"
          >
            <Upload className="h-4 w-4" />
            <span>{rText(lang, 'DEMO DATA IMPORT', 'डेमो डेटा इम्पोर्ट करें')}</span>
          </button>
          <button
            type="button"
            data-testid="retail-demo-data-reset-btn"
            onClick={handleResetDemo}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-rose-300 bg-white px-4 py-2 text-xs font-extrabold text-rose-800 hover:bg-rose-50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{rText(lang, 'DEMO RESET', 'डेमो रीसेट करें')}</span>
          </button>
        </div>
      </div>

      {undoResetPack && !pack && (
        <div
          data-testid="retail-demo-undo-reset-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-300 bg-indigo-50 px-4 py-3 text-xs font-bold text-indigo-950"
        >
          <span>
            {rText(
              lang,
              'Demo Sandbox was reset. Restore your previous demo bills & stock in 1 tap.',
              'डेमो सैंडबॉक्स रीसेट हुआ। पुराने डेमो बिल व स्टॉक 1-टैप में वापस लाएँ।'
            )}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="retail-demo-undo-reset-btn"
              onClick={() => {
                saveThreeShopDemoSandbox(undoResetPack);
                setPack(undoResetPack);
                onImportDemoCatalogIntoSession?.(undoResetPack.products, undoResetPack.openingStock);
                setUndoResetPack(null);
              }}
              className="min-h-[44px] rounded-xl bg-indigo-700 px-3.5 py-2 font-extrabold text-white"
            >
              {rText(lang, 'Restore Demo Pack', 'डेमो वापस लाएँ')}
            </button>
            <button
              type="button"
              onClick={() => setUndoResetPack(null)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-700"
            >
              {rText(lang, 'Dismiss', 'बंद करें')}
            </button>
          </div>
        </div>
      )}

      <div data-testid="retail-demo-downloads-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-indigo-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Downloadable Three-Shop Test-Data Package (CSV & JSON)', 'डाउनलोड योग्य 3-दुकान टेस्ट डेटा पैक (CSV व JSON)')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {rText(
                  lang,
                  '18 Indian retail products (barcodes, MRP, GST, UOM), 54 opening stock batches, 6 suppliers, 9 customers, purchases, sales, returns, Cash/UPI/Split & Credit.',
                  '18 भारतीय प्रोडक्ट (barcode, MRP, GST, UOM), 54 ओपनिंग स्टॉक बैच, 6 सप्लायर, 9 ग्राहक, खरीद, बिक्री, वापसी व कैश/UPI/स्प्लिट पेमेंट।'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            data-testid="demo-dl-complete-json-btn"
            onClick={() => {
              const p = pack ?? importThreeShopDemoSandbox();
              if (!pack) setPack(p);
              triggerDownload(buildDemoCompleteJsonPackage(p), 'retailflow-3shop-demo-complete.json', 'application/json;charset=utf-8;');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 font-extrabold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Complete JSON', 'पूरा JSON पैक')}</span>
          </button>
          <button
            type="button"
            data-testid="demo-dl-products-csv-btn"
            onClick={() => {
              const p = pack ?? importThreeShopDemoSandbox();
              if (!pack) setPack(p);
              triggerDownload(buildDemoProductsCsv(p), 'retailflow-demo-products-18.csv', 'text/csv;charset=utf-8;');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-900 hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Products CSV', 'प्रोडक्ट्स CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="demo-dl-stock-csv-btn"
            onClick={() => {
              const p = pack ?? importThreeShopDemoSandbox();
              if (!pack) setPack(p);
              triggerDownload(buildDemoOpeningStockCsv(p), 'retailflow-demo-3shop-opening-stock.csv', 'text/csv;charset=utf-8;');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-900 hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Opening Stock CSV', 'ओपनिंग स्टॉक CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="demo-dl-parties-csv-btn"
            onClick={() => {
              const p = pack ?? importThreeShopDemoSandbox();
              if (!pack) setPack(p);
              triggerDownload(buildDemoPartiesCsv(p), 'retailflow-demo-suppliers-customers.csv', 'text/csv;charset=utf-8;');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-900 hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Parties CSV', 'सप्लायर व ग्राहक CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="demo-dl-tx-csv-btn"
            onClick={() => {
              const p = pack ?? importThreeShopDemoSandbox();
              if (!pack) setPack(p);
              triggerDownload(buildDemoTransactionsAndReconCsv(p), 'retailflow-demo-transactions-recon.csv', 'text/csv;charset=utf-8;');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-extrabold text-indigo-950 hover:bg-indigo-100"
          >
            <Download className="h-4 w-4" />
            <span>{rText(lang, 'Transactions CSV', 'लेन-देन CSV')}</span>
          </button>
        </div>
      </div>

      {pack && recon && (
        <div data-testid="retail-demo-active-sandbox" className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <Play className="h-4 w-4 text-emerald-700" />
                <span>{rText(lang, 'Generate Realistic Changing Demo Transactions', 'जीवंत बदलते डेमो लेन-देन बनाएँ')}</span>
              </h3>
              <div className="flex gap-1">
                {pack.shops.map((sh, idx) => (
                  <button
                    key={sh.shopId}
                    type="button"
                    data-testid={`demo-gen-shop-${sh.shopId}`}
                    onClick={() => setSelectedShopIdx(idx as 0 | 1 | 2)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1 font-extrabold ${
                      selectedShopIdx === idx ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {sh.shopId}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {([
                ['CASH_BILL', rText(lang, '+ Cash Bill', '+ कैश बिल')],
                ['UPI_BILL', rText(lang, '+ UPI & Discount', '+ UPI व छूट')],
                ['SPLIT_BILL', rText(lang, '+ Split (Cash+UPI)', '+ स्प्लिट पेमेंट')],
                ['CREDIT_BILL', rText(lang, '+ Credit Bill', '+ उधार बिल')],
                ['LOOSE_BILL', rText(lang, '+ Loose Weight', '+ खुला वजन')],
                ['RETURN', rText(lang, '+ Return / Refund', '+ वापसी / रिफ़ंड')],
                ['PURCHASE', rText(lang, '+ Purchase GRN', '+ खरीद GRN')]
              ] as const).map(([kind, lbl]) => (
                <button
                  key={kind}
                  type="button"
                  disabled={busyGen}
                  data-testid={`demo-gen-btn-${kind}`}
                  onClick={() => void handleGenerateTx(kind)}
                  className="min-h-[44px] rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-extrabold text-emerald-950 hover:bg-emerald-100 disabled:opacity-50"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div data-testid="retail-demo-reconciliation-card" className="rounded-2xl border-2 border-emerald-300 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  {rText(lang, '3-Shop Live Reconciliation Check (Sales, Stock, GST, Payments & Returns)', '3-दुकान संपूर्ण मिलान जाँच (बिक्री, स्टॉक, GST, पेमेंट व वापसी)')}
                </h3>
              </div>
              <span
                data-testid="retail-demo-recon-status-badge"
                className={`rounded-full px-3 py-1 font-black ${
                  recon.allChecksPassed ? 'bg-emerald-700 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {recon.allChecksPassed
                  ? rText(lang, '100% RECONCILED', '100% सटीक मिलान')
                  : rText(lang, 'CHECK MISMATCH', 'मिलान जाँचें')}
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {recon.shops.map((sh) => (
                <div key={sh.shopId} data-testid={`demo-recon-shop-${sh.shopId}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                  <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
                    <Store className="h-4 w-4 text-indigo-700" />
                    <span className="truncate">{sh.shopLabel}</span>
                  </p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {rText(lang, 'Net Sales:', 'शुद्ध बिक्री:')} <strong>{formatINR(sh.netSalesINR)}</strong> ({rText(lang, 'Returns:', 'वापसी:')} {formatINR(sh.returnsINR)})
                  </p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {rText(lang, 'Tenders:', 'पेमेंट:')} {formatINR(sh.cashCollectedINR)} / {formatINR(sh.upiCollectedINR)} / {formatINR(sh.creditKhataINR)}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {rText(lang, 'Stock:', 'स्टॉक:')} {sh.openingUnits} + {sh.purchasedUnits} − {sh.soldUnits} + {sh.returnedUnits} = <strong>{sh.expectedClosingUnits}</strong>
                  </p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {rText(lang, 'Net GST / ITC:', 'शुद्ध GST / ITC:')} {formatINR(sh.netOutputGstINR)} / {formatINR(sh.inputGstItcINR)}
                  </p>
                  <p className="flex items-center gap-1 text-[10px] font-black text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{sh.salesMatchesTender && sh.stockFormulaBalanced ? rText(lang, 'Balanced', 'संतुलित') : rText(lang, 'Mismatch', 'अंतर')}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div data-testid="retail-24-scenarios-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <ClipboardCheck className="h-5 w-5 text-indigo-700" />
          <span>{rText(lang, '24 Repeatable End-to-End Retail POS Test Scenarios', '24 दोहराने योग्य एंड-टू-एंड रिटेल POS टेस्ट परिदृश्य')}</span>
        </h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {RETAILFLOW_24_E2E_SCENARIOS.map((sc) => (
            <div key={sc.code} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-black text-indigo-700">{sc.code}</span>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">{sc.area}</span>
              </div>
              <p className="font-bold text-slate-900">{isHi ? sc.titleHinglish : sc.titleEn}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
