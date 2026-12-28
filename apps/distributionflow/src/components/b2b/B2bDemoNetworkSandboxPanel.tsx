import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileText,
  FlaskConical,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  XCircle
} from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import { b2bText, loadLocalB2bConnectionsStore } from '../../lib/b2bCommerceConnectionsEngine';
import { loadLocalB2bCatalogStore } from '../../lib/b2bCatalogPricingEngine';
import { loadLocalB2bOrdersStore } from '../../lib/b2bOrdersFulfilmentEngine';
import { loadLocalB2bFinanceStore } from '../../lib/b2bInvoicingAccountingEngine';
import { loadLocalB2bPhaseFStore } from '../../lib/b2bConsolidationClaimsBiEngine';
import {
  buildB2bDemoCompleteJson,
  buildB2bDemoNetworkPartiesCsv,
  buildB2bDemoPriceListsAndSchemesCsv,
  buildB2bDemoProductsCsv,
  buildB2bDemoTransactionsAndReconCsv,
  buildB2bGuidedDemoReportJson,
  buildB2bGuidedDemoReportMarkdown,
  buildIsolatedB2bDemoNetworkPackage,
  generateB2bDemoSampleTransaction,
  importB2bDemoNetworkIntoSandbox,
  resetB2bDemoNetworkSandbox,
  restoreB2bDemoNetworkSandboxSnapshot,
  runGuided16StepB2bCommerceDemo,
  type B2bDemoNetworkPackage,
  type B2bDemoSampleTxKind,
  type B2bGuidedDemoExecutionReport
} from '../../lib/b2bDemoNetworkEngine';

interface Props {
  lang: AppLanguage;
  onNotify?: (msg: string) => void;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const B2bDemoNetworkSandboxPanel: React.FC<Props> = ({ lang, onNotify }) => {
  const [refreshTick, setRefreshTick] = useState(0);
  const [previewPkg, setPreviewPkg] = useState<B2bDemoNetworkPackage | null>(null);
  const [guidedReport, setGuidedReport] = useState<B2bGuidedDemoExecutionReport | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<ReturnType<typeof resetB2bDemoNetworkSandbox> | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const liveCounts = useMemo(() => {
    void refreshTick;
    const c = loadLocalB2bConnectionsStore('DEMO_SANDBOX');
    const cat = loadLocalB2bCatalogStore('DEMO_SANDBOX');
    const ord = loadLocalB2bOrdersStore('DEMO_SANDBOX');
    const fin = loadLocalB2bFinanceStore('DEMO_SANDBOX');
    const pf = loadLocalB2bPhaseFStore('DEMO_SANDBOX');
    return {
      connections: c.connections.length,
      catalogListings: cat.catalogItems.length,
      priceLists: cat.priceLists.length,
      schemes: cat.schemes.length,
      orders: ord.orders.length,
      invoices: fin.invoices.length,
      payments: fin.payments.length,
      claims: pf.claims.length,
      journals: fin.journals.length + pf.journals.length
    };
  }, [refreshTick]);

  const isImported = liveCounts.connections > 0 && liveCounts.catalogListings > 0;

  const ensurePackageForDownload = (): B2bDemoNetworkPackage => {
    if (previewPkg) return previewPkg;
    const built = buildIsolatedB2bDemoNetworkPackage();
    setPreviewPkg(built);
    return built;
  };

  const handleImportDemo = () => {
    const imported = importB2bDemoNetworkIntoSandbox();
    setPreviewPkg(imported);
    setUndoSnapshot(null);
    setRefreshTick((t) => t + 1);
    const msg = b2bText(
      lang,
      `Imported 3 Distributors × 5 Retailers × ${imported.productTemplates.length} Products (${imported.catalogItems.length} listings, ${imported.connections.length} connections) into isolated DEMO SANDBOX.`,
      `3 डिस्ट्रीब्यूटर × 5 रिटेलर × ${imported.productTemplates.length} प्रोडक्ट (${imported.connections.length} कनेक्शन) पृथक डेमो सैंडबॉक्स में इम्पोर्ट हो गए।`
    );
    setStatusNote(msg);
    onNotify?.(msg);
  };

  const handleGenerateSampleTx = (kind: B2bDemoSampleTxKind) => {
    if (!isImported) {
      handleImportDemo();
    }
    const res = generateB2bDemoSampleTransaction({ kind });
    setRefreshTick((t) => t + 1);
    if (!res.ok) {
      setStatusNote(res.error);
      return;
    }
    setStatusNote(res.summary);
    onNotify?.(res.summary);
  };

  const handleRunGuided16StepDemo = () => {
    const rep = runGuided16StepB2bCommerceDemo();
    setGuidedReport(rep);
    const msg = rep.allStepsPassed
      ? b2bText(lang, 'Guided 16-Step B2B Commerce Demo completed: 16/16 workflows PASSED.', '16-चरणीय गाइडेड B2B कॉमर्स डेमो पूरा हुआ: 16/16 चरण सफल।')
      : b2bText(lang, `Guided Demo finished: ${rep.passedSteps}/${rep.totalSteps} passed.`, `गाइडेड डेमो पूरा: ${rep.passedSteps}/${rep.totalSteps} सफल।`);
    setStatusNote(msg);
    onNotify?.(msg);
  };

  const handleResetDemo = () => {
    const snap = resetB2bDemoNetworkSandbox();
    setUndoSnapshot(snap);
    setPreviewPkg(null);
    setGuidedReport(null);
    setRefreshTick((t) => t + 1);
    const msg = b2bText(
      lang,
      'Demo Sandbox reset cleanly — your LIVE business data was never touched.',
      'डेमो सैंडबॉक्स साफ़ हो गया — आपका असली लाइव डेटा पूरी तरह सुरक्षित है।'
    );
    setStatusNote(msg);
    onNotify?.(msg);
  };

  const handleUndoReset = () => {
    if (!undoSnapshot) return;
    restoreB2bDemoNetworkSandboxSnapshot(undoSnapshot);
    setUndoSnapshot(null);
    setRefreshTick((t) => t + 1);
    onNotify?.(b2bText(lang, 'Restored previous Demo Sandbox data in 1 tap.', 'पुराना डेमो सैंडबॉक्स डेटा 1-टैप में वापस आ गया।'));
  };

  return (
    <div data-testid="b2b-demo-network-sandbox-panel" className="space-y-4 text-xs">
      {/* Unmistakable Synthetic Demo Banner */}
      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-sm space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-amber-800 shrink-0" />
            <div>
              <span className="inline-block rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-black text-slate-950">
                {b2bText(lang, 'ISOLATED DEMO ENVIRONMENT • ZERO REAL MONEY', 'पृथक डेमो वातावरण • कोई असली लेन-देन नहीं')}
              </span>
              <h3 className="mt-1 text-sm font-extrabold text-slate-900">
                {b2bText(
                  lang,
                  'B2B Commerce Demo Network (3 Distributors × 5 Retailers × 108 Indian Products)',
                  'B2B कॉमर्स डेमो नेटवर्क (3 डिस्ट्रीब्यूटर × 5 रिटेलर × 108 भारतीय प्रोडक्ट)'
                )}
              </h3>
            </div>
          </div>
          <span
            data-testid="b2b-demo-active-status"
            className={`rounded-xl px-3 py-1.5 font-extrabold ${
              isImported ? 'bg-emerald-700 text-white' : 'bg-white border border-amber-300 text-amber-950'
            }`}
          >
            {isImported
              ? b2bText(lang, `SANDBOX LOADED (${liveCounts.catalogListings} SKUs)`, `सैंडबॉक्स चालू (${liveCounts.catalogListings} आइटम)`)
              : b2bText(lang, 'SANDBOX EMPTY', 'सैंडबॉक्स खाली')}
          </span>
        </div>
        <p className="text-[11px] font-semibold text-amber-950">
          {b2bText(
            lang,
            'Runs the actual DistributionFlow + RetailFlow engines using fictional businesses and synthetic records. Strictly separated from your LIVE business database.',
            'असली इंजन पर काल्पनिक व्यापार व सैंपल डेटा से सभी 16 चरण टेस्ट करें। यह आपके असली लाइव डेटा से पूरी तरह अलग रहता है।'
          )}
        </p>
      </div>

      {statusNote && (
        <p role="status" data-testid="b2b-demo-status-note" className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 font-bold text-indigo-950">
          {statusNote}
        </p>
      )}

      {undoSnapshot && !isImported && (
        <div data-testid="b2b-demo-undo-banner" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-300 bg-indigo-50 px-4 py-3 font-bold text-indigo-950">
          <span>{b2bText(lang, 'Demo Sandbox was cleared. Restore previous demo state in 1 tap.', 'डेमो सैंडबॉक्स रीसेट हुआ। 1-टैप में वापस लाएँ।')}</span>
          <button
            type="button"
            data-testid="b2b-demo-undo-btn"
            onClick={handleUndoReset}
            className="min-h-[44px] rounded-xl bg-indigo-700 px-4 py-2 font-extrabold text-white"
          >
            {b2bText(lang, 'Restore Demo Sandbox', 'डेमो वापस लाएँ')}
          </button>
        </div>
      )}

      {/* Primary Action Controls */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          data-testid="b2b-demo-import-btn"
          onClick={handleImportDemo}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 font-extrabold text-white hover:bg-emerald-800"
        >
          <Upload className="h-4 w-4" />
          <span>{b2bText(lang, 'Import Demo Data', 'डेमो डेटा इम्पोर्ट करें')}</span>
        </button>
        <button
          type="button"
          data-testid="b2b-demo-guided-run-btn"
          onClick={handleRunGuided16StepDemo}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2.5 font-extrabold text-white hover:bg-indigo-800"
        >
          <Play className="h-4 w-4" />
          <span>{b2bText(lang, 'Run Guided Commerce Demo (16 Steps)', '16-चरण गाइडेड कॉमर्स डेमो चलाएँ')}</span>
        </button>
        <button
          type="button"
          data-testid="b2b-demo-reset-btn"
          onClick={handleResetDemo}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-2.5 font-extrabold text-rose-900"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{b2bText(lang, 'Reset Demo Environment', 'डेमो रीसेट करें')}</span>
        </button>
      </div>

      {/* Live Sandbox Telemetry Strip */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {([
          [b2bText(lang, 'Connections', 'कनेक्शन'), liveCounts.connections],
          [b2bText(lang, 'Catalog SKUs', 'कैटलॉग'), liveCounts.catalogListings],
          [b2bText(lang, 'Price/Schemes', 'रेट/स्कीम'), `${liveCounts.priceLists}/${liveCounts.schemes}`],
          [b2bText(lang, 'B2B Orders', 'B2B ऑर्डर'), liveCounts.orders],
          [b2bText(lang, 'Invoices/Pay', 'बिल/भुगतान'), `${liveCounts.invoices}/${liveCounts.payments}`],
          [b2bText(lang, 'Claims/Jrnl', 'क्लेम/जर्नल'), `${liveCounts.claims}/${liveCounts.journals}`]
        ] as const).map(([lbl, val]) => (
          <div key={lbl} className="rounded-xl border border-slate-200 bg-white p-2.5 text-center shadow-sm">
            <p className="text-[10px] font-bold text-slate-500">{lbl}</p>
            <p className="mt-0.5 text-sm font-black text-slate-900">{val}</p>
          </div>
        ))}
      </div>

      {/* Generate Real Sample Transactions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Sparkles className="h-4 w-4 text-indigo-700" />
          <span>{b2bText(lang, 'Generate Sample Transactions (Executes Real Engines)', 'सैंपल लेन-देन बनाएँ (असली इंजन पर)')}</span>
        </h4>
        <div className="flex flex-wrap gap-2">
          {([
            ['FULL_CYCLE_ORDER', b2bText(lang, 'Full Order → Paid', 'पूर्ण ऑर्डर → भुगतान')],
            ['PARTIAL_BACKORDER_DISPATCH', b2bText(lang, 'Partial + Backorder', 'आंशिक + बैकऑर्डर')],
            ['INTERSTATE_IGST_ORDER', b2bText(lang, 'Inter-State IGST', 'अंतर-राज्य IGST')],
            ['DAMAGED_CLAIM_CREDIT_NOTE', b2bText(lang, 'Damage Claim → Credit Note', 'टूट-फूट क्लेम → क्रेडिट नोट')],
            ['REPLACEMENT_CLAIM_ORDER', b2bText(lang, 'Shortage → Replacement', 'कम माल → रिप्लेसमेंट')],
            ['RENEGOTIATED_ORDER', b2bText(lang, 'Renegotiated Price Order', 'संशोधित दाम ऑर्डर')]
          ] as const).map(([kind, lbl]) => (
            <button
              key={kind}
              type="button"
              data-testid={`b2b-demo-gen-${kind}`}
              onClick={() => handleGenerateSampleTx(kind)}
              className="min-h-[44px] rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 font-extrabold text-indigo-950 hover:bg-indigo-100"
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Download Demo Data (CSV & JSON) */}
      <div data-testid="b2b-demo-downloads-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Database className="h-4 w-4 text-emerald-700" />
          <span>{b2bText(lang, 'Download Demo Data (CSV & JSON)', 'डेमो डेटा डाउनलोड करें (CSV व JSON)')}</span>
        </h4>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="b2b-dl-products-csv"
            onClick={() => triggerFileDownload('b2b-demo-108-products.csv', buildB2bDemoProductsCsv(ensurePackageForDownload()), 'text/csv;charset=utf-8;')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{b2bText(lang, '108 Products CSV', '108 प्रोडक्ट CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="b2b-dl-parties-csv"
            onClick={() => triggerFileDownload('b2b-demo-3dist-5ret-parties.csv', buildB2bDemoNetworkPartiesCsv(ensurePackageForDownload()), 'text/csv;charset=utf-8;')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{b2bText(lang, '3D×5R Parties CSV', 'पार्टियाँ CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="b2b-dl-schemes-csv"
            onClick={() => triggerFileDownload('b2b-demo-pricelists-schemes.csv', buildB2bDemoPriceListsAndSchemesCsv(ensurePackageForDownload()), 'text/csv;charset=utf-8;')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{b2bText(lang, 'Price Lists & Schemes CSV', 'प्राइस लिस्ट व स्कीम CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="b2b-dl-recon-csv"
            onClick={() => triggerFileDownload('b2b-demo-transactions-recon.csv', buildB2bDemoTransactionsAndReconCsv(ensurePackageForDownload()), 'text/csv;charset=utf-8;')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{b2bText(lang, 'Transactions & Recon CSV', 'लेन-देन व मिलान CSV')}</span>
          </button>
          <button
            type="button"
            data-testid="b2b-dl-complete-json"
            onClick={() => triggerFileDownload('b2b-demo-complete-network.json', buildB2bDemoCompleteJson(ensurePackageForDownload()), 'application/json;charset=utf-8;')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-extrabold text-white"
          >
            <Download className="h-4 w-4" />
            <span>{b2bText(lang, 'Complete Demo JSON', 'पूरा डेमो JSON')}</span>
          </button>
        </div>
      </div>

      {/* 16-Step Guided Demo Live Trace & Downloadable Test Report */}
      {guidedReport && (
        <div data-testid="b2b-guided-demo-report-card" className="rounded-2xl border-2 border-emerald-300 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {b2bText(
                  lang,
                  `16-Step Guided Commerce Demo Report (${guidedReport.passedSteps}/${guidedReport.totalSteps} PASS)`,
                  `16-चरणीय गाइडेड कॉमर्स डेमो रिपोर्ट (${guidedReport.passedSteps}/${guidedReport.totalSteps} सफल)`
                )}
              </h4>
              <p className="text-[11px] text-slate-600">{guidedReport.executedAtIst}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="b2b-dl-demo-report-md"
                onClick={() => triggerFileDownload('b2b-guided-demo-test-report.md', buildB2bGuidedDemoReportMarkdown(guidedReport), 'text/markdown;charset=utf-8;')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 font-extrabold text-white"
              >
                <FileText className="h-4 w-4" />
                <span>{b2bText(lang, 'Download Demo Test Report (.md)', 'डेमो टेस्ट रिपोर्ट डाउनलोड (.md)')}</span>
              </button>
              <button
                type="button"
                data-testid="b2b-dl-demo-report-json"
                onClick={() => triggerFileDownload('b2b-guided-demo-test-report.json', buildB2bGuidedDemoReportJson(guidedReport), 'application/json;charset=utf-8;')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-bold text-slate-800"
              >
                <Download className="h-4 w-4" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {guidedReport.steps.map((st) => (
              <div key={st.stepNumber} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-slate-900">
                    {st.stepNumber}. {st.workflowName} <span className="font-normal text-slate-500">({st.actor})</span>
                  </p>
                  <p className="text-slate-600">{st.evidence}</p>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${st.status === 'PASS' ? 'bg-emerald-700 text-white' : 'bg-rose-700 text-white'}`}>
                  {st.status === 'PASS' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  <span>{st.status}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
