import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  BarChart3,
  Bell,
  Database,
  ChevronDown,
  Plus,
  Sliders,
  ChevronUp,
  Download,
  FileText,
  Filter,
  HelpCircle,
  Lightbulb,
  Lock,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  Star,
  Sun,
  X
} from 'lucide-react';
import {
  AppLanguage,
  RetailerOutletClass,
  SaasFeatureFlag,
  SuiteProductId,
  TenantOrganisation
} from '../../types/domain';
import { AppTabId } from '../../lib/helpIndex';
import { hasPermission, isOwnerLevelRole } from '../../lib/rbac';

import {
  biText,
  loadFavoriteReports,
  REPORT_CATEGORIES,
  ReportDataset,
  ReportFilters,
  ReportId,
  ReportSortOrder,
  saveFavoriteReports,
  toggleFavoriteReport
} from '../../lib/reports/reportTypes';
import {
  computeReport,
  DEFAULT_REPORT_FILTERS,
  getReportFilterOptions,
  isReportLockedForTenant,
  REPORT_CATALOG
} from '../../lib/reports/reportsEngine';
import { hasEffectiveFeature } from '../../lib/ownerConsoleEngine';
import { LockedModuleGate } from '../LockedModuleGate';
import { DataHealthCheckPanel } from '../DataHealthCheckPanel';
import type { DataHealthFixAction } from '../../lib/dataHealthEngine';
import {
  downloadReportPdfWithChart,
  shareReportOnWhatsAppAsImage,
  triggerReportCsvDownload
} from '../../lib/reports/reportExportEngine';
import { MiniSparkline, ReportChartRenderer } from './ReportCharts';
import { CustomReportBuilder } from './CustomReportBuilder';
const RetailReportsPanel =
  typeof __PRODUCT_BUILD_MODE__ !== 'undefined' && __PRODUCT_BUILD_MODE__ === 'distributionflow'
    ? (() => null)
    : lazy(() => import('../retail/RetailReportsPanel').then((m) => ({ default: m.RetailReportsPanel })));
import {
  canUserDesignCustomReports,
  canUserViewCustomReport,
  createBlankCustomReport,
  createCustomReportFromTemplate,
  executeCustomReport,
  getDueCustomReportReminders,
  markCustomReportReminderOpened
} from '../../lib/reports/customReportEngine';
import { ReportsHubDataTable } from './ReportsHubDataTable';
import type { CustomReportDefinition } from '../../lib/reports/customReportTypes';

interface Props {
  dataset: ReportDataset;
  lang: AppLanguage;
  companyName: string;
  customReports?: CustomReportDefinition[];
  currentTenantOrg?: TenantOrganisation | null;
  isSuperAdmin?: boolean;
  canAddSavedReport?: boolean;
  canAddScheduledReport?: boolean;
  onAskVendorToEnable?: (feature: SaasFeatureFlag, moduleTitle: string) => Promise<void> | void;
  onSaveCustomReport?: (report: CustomReportDefinition) => void;
  onDeleteCustomReport?: (report: CustomReportDefinition) => void;
  historyWindowDays?: number | null;
  hasOlderHistory?: boolean;
  onLoadOlderHistory?: () => void;
  onApplyDataHealthFix?: (action: DataHealthFixAction) => Promise<void> | void;
  onNavigateTab: (tab: AppTabId) => void;
  onNotify: (msg: string) => void;
  initialReportId?: ReportId;
  initialCustomReportId?: string | null;
}

const EMPTY_CUSTOM_REPORTS: CustomReportDefinition[] = [];

export const ReportsHubPanel: React.FC<Props> = ({
  dataset,
  lang,
  companyName,
  customReports = EMPTY_CUSTOM_REPORTS,
  currentTenantOrg = null,
  isSuperAdmin = false,
  canAddSavedReport = true,
  canAddScheduledReport = true,
  onAskVendorToEnable,
  onSaveCustomReport,
  onDeleteCustomReport,
  historyWindowDays = 90,
  hasOlderHistory = false,
  onLoadOlderHistory,
  onApplyDataHealthFix,
  onNavigateTab,
  onNotify,
  initialReportId = 'owner_morning_brief',
  initialCustomReportId = null
}) => {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const [selectedReportId, setSelectedReportId] = useState<ReportId>(initialReportId);
  const [localCustomReports, setLocalCustomReports] = useState<CustomReportDefinition[]>(customReports);
  const [builderDraft, setBuilderDraft] = useState<CustomReportDefinition | null>(() => {
    if (initialCustomReportId) {
      return customReports.find((r) => r.id === initialCustomReportId) ?? null;
    }
    return null;
  });
  const [reminderRefresh, setReminderRefresh] = useState(0);

  useEffect(() => {
    setLocalCustomReports((prev) => (prev === customReports ? prev : customReports));
  }, [customReports]);

  useEffect(() => {
    if (initialCustomReportId) {
      const found = customReports.find((r) => r.id === initialCustomReportId);
      if (found) setBuilderDraft(found);
    }
  }, [initialCustomReportId, customReports]);

  const canDesignCustom = canUserDesignCustomReports(dataset.user);
  const builderFeatureUnlocked = isSuperAdmin || hasEffectiveFeature(currentTenantOrg, 'CUSTOM_REPORT_BUILDER');
  const [lockedBuilderGate, setLockedBuilderGate] = useState(false);
  const [showDataHealth, setShowDataHealth] = useState(false);
  const [showRetailReports, setShowRetailReports] = useState(false);
  const [productFilter, setProductFilter] = useState<'ALL' | SuiteProductId>('ALL');
  const canViewDataHealth = isSuperAdmin || isOwnerLevelRole(dataset.user.role);
  const visibleCustomReports = useMemo(
    () => localCustomReports.filter((r) => canUserViewCustomReport(dataset.user, r)),
    [localCustomReports, dataset.user]
  );
  const dueReminders = useMemo(
    () => getDueCustomReportReminders(visibleCustomReports, dataset.user),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleCustomReports, dataset.user, reminderRefresh]
  );
  const morningBriefCustoms = useMemo(
    () => visibleCustomReports.filter((r) => r.addedToMorningBrief),
    [visibleCustomReports]
  );

  const handleSaveCustomUnified = (rep: CustomReportDefinition) => {
    const isNew = !localCustomReports.some((r) => r.id === rep.id);
    if (isNew && !canAddSavedReport) {
      onNotify(
        biText(
          lang,
          'Saved custom report limit (100%) reached for your plan. Upgrade or delete an old report.',
          'आपके प्लान की Saved Custom Report सीमा (100%) पूरी हो गई है।'
        )
      );
      return;
    }
    const existing = localCustomReports.find((r) => r.id === rep.id);
    const enablingNewReminder = Boolean(rep.reminder?.enabled) && !existing?.reminder?.enabled;
    if (enablingNewReminder && !canAddScheduledReport) {
      onNotify(
        biText(
          lang,
          'Scheduled report reminder limit (100%) reached for your plan.',
          'आपके प्लान की Scheduled Report रिमाइंडर सीमा (100%) पूरी हो गई है।'
        )
      );
      return;
    }
    if (onSaveCustomReport) onSaveCustomReport(rep);
    else setLocalCustomReports((prev) => [rep, ...prev.filter((r) => r.id !== rep.id)]);
  };
  const handleDeleteCustomUnified = (rep: CustomReportDefinition) => {
    if (onDeleteCustomReport) onDeleteCustomReport(rep);
    else setLocalCustomReports((prev) => prev.filter((r) => r.id !== rep.id));
    setBuilderDraft(null);
  };
  const handleOpenSavedCustom = (rep: CustomReportDefinition) => {
    markCustomReportReminderOpened(dataset.user.tenantId, rep.id);
    setReminderRefresh((v) => v + 1);
    setBuilderDraft(rep);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<ReportId[]>(() => loadFavoriteReports(dataset.user.tenantId));
  const [filters, setFilters] = useState<ReportFilters>(DEFAULT_REPORT_FILTERS);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showCatalogMobile, setShowCatalogMobile] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const [drillKey, setDrillKey] = useState<string | null>(null);
  const [drillLabel, setDrillLabel] = useState<string>('');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });
  const [busyExport, setBusyExport] = useState<'pdf' | 'wa' | null>(null);

  const mainSvgRef = useRef<SVGSVGElement>(null);
  const secondarySvgRef = useRef<SVGSVGElement>(null);

  const prevTenantRef = useRef(dataset.user.tenantId);
  useEffect(() => {
    if (prevTenantRef.current !== dataset.user.tenantId) {
      prevTenantRef.current = dataset.user.tenantId;
      setFavorites(loadFavoriteReports(dataset.user.tenantId));
      return;
    }
    saveFavoriteReports(dataset.user.tenantId, favorites);
  }, [dataset.user.tenantId, favorites]);

  const filterOptions = useMemo(() => getReportFilterOptions(dataset), [dataset]);

  const report = useMemo(
    () => computeReport(selectedReportId, dataset, filters, lang, { historyWindowDays, hasOlderHistory }),
    [selectedReportId, dataset, filters, lang, historyWindowDays, hasOlderHistory]
  );

  const displayedRows = useMemo(() => {
    if (!drillKey || drillKey === '__others__') return report.rows;
    const matched = report.rows.filter((r) => r.drillKey === drillKey);
    return matched.length > 0 ? matched : report.rows;
  }, [report.rows, drillKey]);

  const RETAIL_SHARED_REPORT_IDS = new Set<ReportId>([
    'outlet_sales_drop', 'product_brand_movers', 'scheme_sales_benefit', 'discount_below_cost',
    'outstanding_ageing', 'overdue_followup', 'cheque_register_report',
    'stock_days_of_cover', 'expiry_near_expiry', 'purchase_vs_sales', 'stock_count_variance',
    'owner_morning_brief', 'exceptions_summary', 'day_close_cash_variance', 'gst_monthly_summary'
  ]);
  const filteredCatalog = useMemo(() => {
    const scopedCatalog = productFilter === 'RETAILFLOW'
      ? REPORT_CATALOG.filter((item) => RETAIL_SHARED_REPORT_IDS.has(item.id))
      : REPORT_CATALOG;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scopedCatalog;
    return scopedCatalog.filter(
      (item) =>
        item.titleEn.toLowerCase().includes(q) ||
        item.titleHinglish.toLowerCase().includes(q) ||
        String(item.number) === q ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [searchQuery, productFilter]);

  if (!hasPermission(dataset.user, 'view_bi_analytics')) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-rose-600 shadow-sm">
        {biText(
          lang,
          'Access Denied: Reports Hub requires Owner, Sales Manager, Accountant, or Principal Admin role.',
          'अनुमति नहीं: Reports Hub के लिए Owner, Sales Manager या Accountant रोल आवश्यक है।'
        )}
      </div>
    );
  }

  const handleSelectReport = (id: ReportId) => {
    setSelectedReportId(id);
    setDrillKey(null);
    setDrillLabel('');
    setShowCatalogMobile(false);
  };

  const handleToggleFav = (id: ReportId, ev?: React.MouseEvent) => {
    ev?.stopPropagation();
    setFavorites((prev) => toggleFavoriteReport(prev, id));
  };

  const handleExportCsv = () => {
    const fn = triggerReportCsvDownload(report);
    onNotify(biText(lang, `Downloaded CSV: ${fn}`, `CSV डाउनलोड हो गई: ${fn}`));
  };

  const handleExportPdf = async () => {
    setBusyExport('pdf');
    try {
      const fn = await downloadReportPdfWithChart({
        report,
        companyName,
        mainChartSvg: mainSvgRef.current,
        secondaryChartSvg: secondarySvgRef.current
      });
      onNotify(biText(lang, `Downloaded PDF with chart: ${fn}`, `Chart सहित PDF डाउनलोड हो गई: ${fn}`));
    } catch {
      onNotify(biText(lang, 'Could not generate PDF on this device.', 'PDF बनाने में दिक्कत आई।'));
    } finally {
      setBusyExport(null);
    }
  };

  const handleShareWhatsApp = async () => {
    setBusyExport('wa');
    try {
      const res = await shareReportOnWhatsAppAsImage({
        report,
        companyName,
        mainChartSvg: mainSvgRef.current
      });
      onNotify(
        res.sharedNative
          ? biText(lang, 'Shared report image via system share sheet.', 'रिपोर्ट इमेज शेयर हो गई।')
          : biText(lang, `Saved ${res.filename} & opened WhatsApp summary.`, `${res.filename} सेव हुई और WhatsApp खुला।`)
      );
    } finally {
      setBusyExport(null);
    }
  };

  if (showRetailReports) {
    const retailRepEntitled = isSuperAdmin || hasEffectiveFeature(currentTenantOrg, 'RETAIL_REPORTS');
    return (
      <div className="space-y-4">
        <button
          type="button"
          data-testid="reports-hub-back-from-retail-btn"
          onClick={() => setShowRetailReports(false)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-slate-800"
        >
          ← {biText(lang, 'Back to DistributionFlow Reports Hub', 'Reports Hub पर वापस जाएँ')}
        </button>
        {retailRepEntitled ? (
          <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">Loading RetailFlow Reports...</div>}>
          <RetailReportsPanel
            user={dataset.user}
            lang={lang}
            companyName={companyName}
            outlets={dataset.branches ?? []}
            products={dataset.products}
            batches={dataset.batches}
            bills={dataset.retailBills}
            payments={dataset.retailPayments}
            deliveries={dataset.retailDeliveries}
            khataCustomers={dataset.retailKhataCustomers}
            offers={dataset.retailOffers}
            missedSales={dataset.retailMissedSales}
            purchaseBills={dataset.retailPurchaseBills}
            onNotify={onNotify}
          />
          </Suspense>
        ) : (
          <LockedModuleGate
            feature="RETAIL_REPORTS"
            moduleTitle={biText(lang, 'RetailFlow POS & GST Reports', 'RetailFlow POS व GST रिपोर्ट्स')}
            lang={lang}
            onAskVendorToEnable={(feat, title) =>
              onAskVendorToEnable ? onAskVendorToEnable(feat, title) : onNotify(`Requested ${title}.`)
            }
            onGoBack={() => setShowRetailReports(false)}
          />
        )}
      </div>
    );
  }

  if (showDataHealth) {
    return (
      <DataHealthCheckPanel
        user={dataset.user}
        isSuperAdmin={isSuperAdmin}
        lang={lang}
        data={{
          retailers: dataset.retailers,
          invoices: dataset.invoices,
          creditNotes: dataset.creditNotes,
          payments: dataset.payments,
          batches: dataset.batches,
          stockMovements: dataset.stockMovements,
          claims: dataset.claims
        }}
        onApplyFix={onApplyDataHealthFix}
        onBack={() => setShowDataHealth(false)}
        onNotify={onNotify}
      />
    );
  }

  if (lockedBuilderGate || (builderDraft && !builderFeatureUnlocked)) {
    return (
      <LockedModuleGate
        feature="CUSTOM_REPORT_BUILDER"
        moduleTitle={biText(lang, 'No-Code Custom Report Builder', 'No-Code कस्टम रिपोर्ट बिल्डर')}
        lang={lang}
        onAskVendorToEnable={(feat, title) =>
          onAskVendorToEnable ? onAskVendorToEnable(feat, title) : onNotify(`Requested vendor to enable ${title}.`)
        }
        onGoBack={() => {
          setLockedBuilderGate(false);
          setBuilderDraft(null);
        }}
      />
    );
  }

  if (builderDraft) {
    return (
      <CustomReportBuilder
        dataset={dataset}
        lang={lang}
        companyName={companyName}
        darkMode={darkMode}
        initialDraft={builderDraft}
        historyWindowDays={historyWindowDays}
        hasOlderHistory={hasOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
        onSaveReport={handleSaveCustomUnified}
        onDeleteReport={canDesignCustom ? handleDeleteCustomUnified : undefined}
        onBack={() => setBuilderDraft(null)}
        onNavigateTab={onNavigateTab}
        onNotify={onNotify}
      />
    );
  }

  const isFav = favorites.includes(selectedReportId);
  const themeShell = darkMode ? 'bg-slate-950 text-slate-100' : 'bg-transparent text-slate-900';
  const cardSurface = darkMode ? 'border-slate-800 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900';

  const renderCatalogList = () => (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          data-testid="reports-search-input"
          aria-label="Search reports"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={biText(lang, 'Search 31 reports (GST, FOS, Beat, Ageing...)', '31 Reports में खोजें (GST, FOS, Beat, Ageing...)')}
          className={`w-full rounded-xl border py-2.5 pl-9 pr-3 text-base ${
            darkMode ? 'border-slate-700 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-900'
          }`}
        />
      </div>

      {/* Pinned Favourites Strip */}
      {favorites.length > 0 && !searchQuery.trim() && (
        <div data-testid="reports-favorites-section" className="space-y-1.5">
          <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {biText(lang, 'Pinned Favourites', 'पिन किए Reports')} ({favorites.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {favorites.map((fid) => {
              const item = REPORT_CATALOG.find((c) => c.id === fid);
              if (!item) return null;
              const active = selectedReportId === fid;
              return (
                <button
                  key={fid}
                  type="button"
                  data-testid={`fav-report-chip-${fid}`}
                  onClick={() => handleSelectReport(fid)}
                  className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-left text-xs font-bold transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : darkMode
                        ? 'border-amber-700/60 bg-amber-950/40 text-amber-200'
                        : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  ★ {item.number}. {isHi ? item.titleHinglish : item.titleEn}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Saved Custom Reports */}
      {visibleCustomReports.length > 0 && (
        <div data-testid="saved-custom-reports-list" className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
            {biText(lang, 'My Custom Reports', 'मेरी Custom Reports')} ({visibleCustomReports.length})
          </p>
          <div className="space-y-1">
            {visibleCustomReports.map((cr) => (
              <button
                key={cr.id}
                type="button"
                data-testid={`open-custom-report-${cr.id}`}
                onClick={() => handleOpenSavedCustom(cr)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                  darkMode ? 'border-emerald-800 bg-emerald-950/40 text-emerald-200' : 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100/70'
                }`}
              >
                <span className="truncate">★ {cr.name}</span>
                <span className="shrink-0 rounded bg-white/80 px-1.5 py-0.5 text-[10px] text-emerald-800">
                  {cr.charts.length}ch
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 6 Categories A-F */}
      <div className="space-y-3 max-h-[62vh] overflow-y-auto pr-1">
        {REPORT_CATEGORIES.map((cat) => {
          const items = filteredCatalog.filter((c) => c.categoryId === cat.id);
          if (items.length === 0) return null;
          return (
            <div key={cat.id} data-testid={`report-category-${cat.id}`} className="space-y-1">
              <p className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-indigo-300' : 'text-indigo-700'}`}>
                {cat.letter}. {isHi ? cat.titleHinglish : cat.titleEn} ({items.length})
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const active = selectedReportId === item.id;
                  const pinned = favorites.includes(item.id);
                  const lockedFeat = isReportLockedForTenant(item.id, currentTenantOrg, isSuperAdmin);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-1 rounded-xl border transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                          : darkMode
                            ? 'border-slate-800 bg-slate-800/60 text-slate-100 hover:border-indigo-500'
                            : 'border-slate-100 bg-slate-50/70 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`report-nav-${item.id}`}
                        onClick={() => handleSelectReport(item.id)}
                        className="flex min-h-[44px] flex-1 items-center gap-2 px-3 py-2 text-left text-xs font-bold"
                      >
                        <span className="shrink-0 opacity-75">{item.number}.</span>
                        <span className="flex-1 leading-snug">{isHi ? item.titleHinglish : item.titleEn}</span>
                        {lockedFeat && (
                          <Lock data-testid={`report-lock-${item.id}`} className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-label="Locked report" />
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid={`report-star-${item.id}`}
                        aria-label={pinned ? `Unpin ${item.titleEn}` : `Pin ${item.titleEn}`}
                        onClick={(ev) => handleToggleFav(item.id, ev)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            pinned
                              ? 'fill-amber-400 text-amber-400'
                              : active
                                ? 'text-indigo-200'
                                : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="reports-hub-panel"
      data-report-theme={darkMode ? 'dark' : 'light'}
      className={`min-w-0 max-w-full rounded-2xl p-1 transition-colors space-y-4 ${themeShell}`}
    >
      {/* Top Hub Header */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-4 shadow-sm ${cardSurface}`}>
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-6 w-6 text-indigo-600 shrink-0" />
          <div>
            <h1 className="text-base font-extrabold">
              {biText(lang, 'Reports Hub (31 FMCG Reports)', 'Reports Hub (31 FMCG Reports)')}
            </h1>
            <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {biText(lang, 'Tap any bar or slice to drill down • Export CSV, PDF (with chart) or WhatsApp Image', 'किसी भी बार पर tap करके डिटेल देखें • CSV, PDF (Chart सहित) या WhatsApp पर शेयर करें')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canDesignCustom && (
            <button
              type="button"
              data-testid="open-custom-report-builder-btn"
              onClick={() => (builderFeatureUnlocked ? setBuilderDraft(createBlankCustomReport(dataset.user, 'SALES')) : setLockedBuilderGate(true))}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              {biText(lang, 'Custom Report Builder', 'नया Custom Report बनाएँ')}
            </button>
          )}
          <button
            type="button"
            data-testid="open-retail-reports-hub-btn"
            onClick={() => setShowRetailReports(true)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>{biText(lang, 'RetailFlow Reports (18)', 'RetailFlow रिपोर्ट्स (18)')}</span>
          </button>
          {canViewDataHealth && (
            <button
              type="button"
              data-testid="open-data-health-check-btn"
              onClick={() => setShowDataHealth(true)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
            >
              <ShieldCheck className="h-4 w-4" />
              {biText(lang, 'Data Health Check', 'Data Health जाँच')}
            </button>
          )}
          <button
            type="button"
            data-testid="mobile-toggle-report-list"
            onClick={() => setShowCatalogMobile((v) => !v)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white lg:hidden"
          >
            <Search className="h-4 w-4" />
            {showCatalogMobile ? biText(lang, 'Close List', 'लिस्ट बंद करें') : biText(lang, 'All 31 Reports', 'सभी 31 Reports')}
          </button>
          <button
            type="button"
            data-testid="reports-theme-toggle"
            onClick={() => setDarkMode((v) => !v)}
            aria-label="Toggle dark/light chart screen"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
              darkMode ? 'border-slate-700 bg-slate-800 text-amber-300' : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {darkMode ? biText(lang, 'Light', 'लाइट') : biText(lang, 'Dark', 'डार्क')}
          </button>
        </div>
      </div>

      <div data-testid="reports-product-filter-bar" className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${cardSurface}`}>
        <span className="font-bold text-slate-500">{biText(lang, 'Product Filter:', 'प्रोडक्ट फ़िल्टर:')}</span>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['ALL', biText(lang, 'All Products (31)', 'सभी प्रोडक्ट (31)')],
            ['DISTRIBUTIONFLOW', 'DistributionFlow (31)'],
            ['RETAILFLOW', biText(lang, 'RetailFlow (Shop)', 'RetailFlow (दुकान)')]
          ] as const).map(([pid, lbl]) => (
            <button
              key={pid}
              type="button"
              data-testid={`reports-product-filter-${pid}`}
              onClick={() => setProductFilter(pid)}
              className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                productFilter === pid ? 'bg-indigo-600 text-white shadow-sm' : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Due In-App Report Reminders */}
      {dueReminders.length > 0 && (
        <div data-testid="reports-due-reminders-banner" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <span className="flex items-center gap-2 font-bold">
            <Bell className="h-4 w-4 text-amber-700 shrink-0" />
            {biText(lang, `Report reminder due (${dueReminders.length}):`, `रिपोर्ट देखने का रिमाइंडर (${dueReminders.length}):`)}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {dueReminders.map((rem) => (
              <button
                key={rem.id}
                type="button"
                data-testid={`open-reminder-report-${rem.id}`}
                onClick={() => handleOpenSavedCustom(rem)}
                className="min-h-[40px] rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
              >
                {rem.name} →
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile collapsible searchable catalog */}
      {showCatalogMobile && (
        <div className={`rounded-2xl border p-4 shadow-sm lg:hidden ${cardSurface}`}>
          {renderCatalogList()}
        </div>
      )}

      {/* Desktop 2-column layout (Catalog Left + Active Report Right); Full-width stacked on phones */}
      <div className="grid gap-4 lg:grid-cols-12">
        <aside className={`hidden rounded-2xl border p-4 shadow-sm lg:col-span-4 lg:block xl:col-span-3 ${cardSurface}`}>
          {renderCatalogList()}
        </aside>

        <section className="min-w-0 space-y-4 lg:col-span-8 xl:col-span-9">
          {(() => {
            const activeLockedFeat = isReportLockedForTenant(selectedReportId, currentTenantOrg, isSuperAdmin);
            if (!activeLockedFeat) return null;
            return (
              <LockedModuleGate
                feature={activeLockedFeat}
                moduleTitle={report.title}
                lang={lang}
                onAskVendorToEnable={(feat, title) =>
                  onAskVendorToEnable ? onAskVendorToEnable(feat, title) : onNotify(`Requested vendor to enable ${title}.`)
                }
              />
            );
          })()}

          {!isReportLockedForTenant(selectedReportId, currentTenantOrg, isSuperAdmin) && (
          <>
          {/* Active Report Title + Star + Export Bar */}
          <div className={`rounded-2xl border p-4 shadow-sm space-y-3 ${cardSurface}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-indigo-600 px-2 py-0.5 text-xs font-extrabold text-white">
                    #{report.number}
                  </span>
                  <h2 data-testid="active-report-title" className="text-base font-extrabold leading-snug">
                    {report.title}
                  </h2>
                </div>
                <p className={`mt-1 text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  {report.subtitle}
                </p>
              </div>
              <button
                type="button"
                data-testid="active-report-star-btn"
                onClick={() => handleToggleFav(report.id)}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                  isFav
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <Star className={`h-4 w-4 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`} />
                {isFav ? biText(lang, 'Pinned', 'पिन है') : biText(lang, 'Pin', 'पिन करें')}
              </button>
            </div>

            {/* Data Covered Line (Date Range, Record Count & Load Older Records) */}
            {report.dataCovered && (
              <div
                data-testid="report-data-covered-bar"
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800/80 text-slate-200'
                    : 'border-indigo-100 bg-indigo-50/70 text-indigo-950'
                }`}
              >
                <span data-testid="report-data-covered-text" className="flex items-center gap-1.5">
                  <Database className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{report.dataCovered.summaryLine}</span>
                </span>
                {(report.dataCovered.isPartialRange || hasOlderHistory) && onLoadOlderHistory && (
                  <button
                    type="button"
                    data-testid="report-load-older-btn"
                    onClick={onLoadOlderHistory}
                    className="min-h-[44px] rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    {biText(lang, 'Load older records', 'पुराने records लोड करें')}
                  </button>
                )}
              </div>
            )}

            {/* Export & Filter Action Strip */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="toggle-report-filters-btn"
                onClick={() => setShowFiltersMobile((v) => !v)}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold ${
                  darkMode ? 'border-slate-700 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <Filter className="h-4 w-4" />
                {biText(lang, 'Filters & Sort', 'फ़िल्टर और Sort')}
                {showFiltersMobile ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                data-testid="report-export-csv-btn"
                onClick={handleExportCsv}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Download className="h-4 w-4" /> CSV
              </button>
              <button
                type="button"
                data-testid="report-export-pdf-btn"
                disabled={busyExport !== null}
                onClick={() => void handleExportPdf()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" /> {busyExport === 'pdf' ? '...' : biText(lang, 'PDF (with Chart)', 'PDF (Chart सहित)')}
              </button>
              {canDesignCustom && (
                <button
                  type="button"
                  data-testid="customize-default-report-btn"
                  onClick={() => (builderFeatureUnlocked ? setBuilderDraft(createCustomReportFromTemplate(report.id, report.title, dataset.user)) : setLockedBuilderGate(true))}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  <Sliders className="h-4 w-4" /> {biText(lang, 'Customize in Builder', 'Builder में बदलें')}
                </button>
              )}
              <button
                type="button"
                data-testid="report-share-wa-img-btn"
                disabled={busyExport !== null}
                onClick={() => void handleShareWhatsApp()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" /> {busyExport === 'wa' ? '...' : biText(lang, 'WhatsApp Image', 'WhatsApp इमेज')}
              </button>
            </div>

            {/* Universal Filter Bar (Date, FOS, Beat, Retailer Class, Product Category, Sort) */}
            {showFiltersMobile && (
              <div data-testid="report-filters-panel" className={`grid grid-cols-1 gap-2.5 rounded-xl border p-3 sm:grid-cols-2 md:grid-cols-3 ${darkMode ? 'border-slate-700 bg-slate-800/60' : 'border-slate-200 bg-slate-50'}`}>
                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'From Date', 'शुरू तारीख')}</label>
                  <input
                    type="date"
                    data-testid="report-filter-from-date"
                    value={filters.fromDate}
                    onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'To Date', 'आखिरी तारीख')}</label>
                  <input
                    type="date"
                    data-testid="report-filter-to-date"
                    value={filters.toDate}
                    onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">FOS</label>
                  <select
                    data-testid="report-filter-fos"
                    value={filters.fosUid}
                    onChange={(e) => setFilters((f) => ({ ...f, fosUid: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    <option value="ALL">{biText(lang, 'All FOS', 'सभी FOS')}</option>
                    {filterOptions.fosOptions.map((o) => (
                      <option key={o.uid} value={o.uid}>{o.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Beat</label>
                  <select
                    data-testid="report-filter-beat"
                    value={filters.beatId}
                    onChange={(e) => setFilters((f) => ({ ...f, beatId: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    <option value="ALL">{biText(lang, 'All Beats', 'सभी Beats')}</option>
                    {filterOptions.beatOptions.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'Retailer Class', 'Retailer Class')}</label>
                  <select
                    data-testid="report-filter-class"
                    value={filters.retailerClass}
                    onChange={(e) => setFilters((f) => ({ ...f, retailerClass: e.target.value as 'ALL' | RetailerOutletClass }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    <option value="ALL">{biText(lang, 'All Classes (A/B/C)', 'सभी Class (A/B/C)')}</option>
                    <option value="A">Class A</option>
                    <option value="B">Class B</option>
                    <option value="C">Class C</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'Product Category', 'Product श्रेणी')}</label>
                  <select
                    data-testid="report-filter-category"
                    value={filters.category}
                    onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    <option value="ALL">{biText(lang, 'All Categories', 'सभी श्रेणियाँ')}</option>
                    {filterOptions.categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">{biText(lang, 'Sort Order', 'क्रम (Sort)')}</label>
                  <select
                    data-testid="report-filter-sort"
                    value={filters.sortBy}
                    onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value as ReportSortOrder }))}
                    className={`w-full rounded-xl border px-3 py-2 text-base ${darkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    <option value="VALUE_DESC">{biText(lang, 'Highest First', 'सबसे ज़्यादा पहले')}</option>
                    <option value="VALUE_ASC">{biText(lang, 'Lowest First', 'सबसे कम पहले')}</option>
                    <option value="LABEL_ASC">{biText(lang, 'Name A–Z', 'नाम A–Z')}</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    data-testid="report-filters-reset-btn"
                    onClick={() => {
                      setFilters(DEFAULT_REPORT_FILTERS);
                      setDrillKey(null);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
                  >
                    {biText(lang, 'Reset Filters', 'फ़िल्टर रीसेट करें')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Summary KPI Cards on Top */}
          <div data-testid="report-summary-cards" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {report.summaryCards.map((card) => {
              const toneBorder =
                card.tone === 'bad'
                  ? 'border-rose-300 bg-rose-50/70 text-rose-950'
                  : card.tone === 'watch'
                    ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                    : card.tone === 'good'
                      ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950'
                      : darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-200 bg-white text-slate-900';
              return (
                <div key={card.label} className={`rounded-2xl border p-3.5 shadow-sm ${darkMode && card.tone ? 'border-slate-700 bg-slate-900 text-white' : toneBorder}`}>
                  <p className="text-[11px] font-bold opacity-80">{card.label}</p>
                  <p className="mt-1 truncate text-lg font-extrabold sm:text-xl">{card.value}</p>
                  {card.sublabel && <p className="mt-0.5 text-[11px] opacity-75">{card.sublabel}</p>}
                  {card.sparkline && <MiniSparkline values={card.sparkline} darkMode={darkMode} />}
                </div>
              );
            })}
          </div>

          {/* Plain-English "What to do" Action Line */}
          <div
            data-testid="report-what-to-do"
            className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-semibold ${
              darkMode
                ? 'border-indigo-800 bg-indigo-950/60 text-indigo-100'
                : 'border-indigo-200 bg-indigo-50/80 text-indigo-950'
            }`}
          >
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <span className="font-extrabold">{biText(lang, 'What to do: ', 'क्या करें: ')}</span>
              <span>{report.whatToDo}</span>
            </div>
          </div>

          {/* Charts: Strictly Max 1 Main Chart + Optional 1 Small Chart */}
          <div className={`grid gap-4 ${report.secondaryChart ? 'md:grid-cols-12' : ''}`}>
            <div className={report.secondaryChart ? 'md:col-span-7' : ''}>
              <ReportChartRenderer
                key={report.mainChart.id}
                spec={report.mainChart}
                lang={lang}
                darkMode={darkMode}
                activeDrillKey={drillKey}
                onSelectDrill={(key, lbl) => {
                  setDrillKey(key);
                  setDrillLabel(lbl || '');
                }}
                emptyStateMessage={report.emptyStateMessage}
                emptyStateActionLabel={report.emptyStateActionLabel}
                onEmptyAction={() => onNavigateTab(report.emptyStateTargetTab)}
                svgRef={mainSvgRef}
              />
            </div>
            {report.secondaryChart && (
              <div className="md:col-span-5">
                <ReportChartRenderer
                  key={report.secondaryChart.id}
                  spec={report.secondaryChart}
                  lang={lang}
                  darkMode={darkMode}
                  compact
                  activeDrillKey={drillKey}
                  onSelectDrill={(key, lbl) => {
                    setDrillKey(key);
                    setDrillLabel(lbl || '');
                  }}
                  emptyStateMessage={report.emptyStateMessage}
                  emptyStateActionLabel={report.emptyStateActionLabel}
                  onEmptyAction={() => onNavigateTab(report.emptyStateTargetTab)}
                  svgRef={secondarySvgRef}
                />
              </div>
            )}
          </div>

          {/* Drill-Down Filter Pill */}
          {drillKey && (
            <div data-testid="report-drilldown-banner" className="flex items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-950">
              <span>
                {biText(lang, `Drill-down active: ${drillLabel || drillKey} (${displayedRows.length} row(s))`, `Drill-down चालू: ${drillLabel || drillKey} (${displayedRows.length} एंट्री)`)}
              </span>
              <button
                type="button"
                data-testid="clear-drilldown-btn"
                onClick={() => {
                  setDrillKey(null);
                  setDrillLabel('');
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-indigo-700 shadow-sm"
              >
                <X className="h-3.5 w-3.5" /> {biText(lang, 'Show All', 'सभी दिखाएँ')}
              </button>
            </div>
          )}

          <ReportsHubDataTable lang={lang} darkMode={darkMode} cardSurface={cardSurface} report={report} displayedRows={displayedRows} />

          {/* Custom Reports Added to Morning Brief (shown inside Owner Morning Brief) */}
          {report.id === 'owner_morning_brief' && morningBriefCustoms.length > 0 && (
            <div data-testid="morning-brief-custom-reports" className={`rounded-2xl border p-4 shadow-sm space-y-3 ${cardSurface}`}>
              <h3 className="text-sm font-extrabold">
                {biText(lang, 'Custom Brief Cards (Added to Morning Brief)', 'Morning Brief में जोड़ी गई Custom Reports')}
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {morningBriefCustoms.map((cr) => {
                  const res = executeCustomReport(cr, dataset, lang);
                  return (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => handleOpenSavedCustom(cr)}
                      className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-left text-xs space-y-1 hover:bg-indigo-100/60"
                    >
                      <p className="font-extrabold text-indigo-950">{cr.name}</p>
                      <p className="text-slate-700">
                        {res.summaryCards[0]?.label}: <strong>{res.summaryCards[0]?.value}</strong> • {res.rowsScanned} rows
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* "How is this calculated?" Documented Formula Note */}
          <div className={`rounded-2xl border p-4 shadow-sm ${cardSurface}`}>
            <button
              type="button"
              data-testid="report-formula-toggle"
              onClick={() => setShowFormula((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs font-bold"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                {biText(lang, 'How is this calculated?', 'यह रिपोर्ट कैसे निकाली गई?')}
              </span>
              {showFormula ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showFormula && (
              <p data-testid="report-formula-text" className={`mt-2 border-t pt-2.5 text-xs leading-relaxed ${darkMode ? 'border-slate-800 text-slate-300' : 'border-slate-100 text-slate-600'}`}>
                {report.howCalculated}
              </p>
            )}
          </div>
          </>
          )}
        </section>
      </div>
    </div>
  );
};
