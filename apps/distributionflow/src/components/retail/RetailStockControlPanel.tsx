import React, { useMemo, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Hourglass,
  MessageCircle,
  PackageSearch,
  ShoppingBag,
  Trash2
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  InventoryBatch,
  PhysicalCountReason,
  ProductSKU,
  RetailMissedSale,
  RetailStockCountLine,
  RetailStockCountSession,
  RetailSupplier,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  analyzeRetailMissedSales,
  computeRetailExpiryBuckets,
  computeRetailStockAgeing,
  computeWastageAndShrinkageReport,
  downloadSupplierReorderPdf,
  generateSupplierReorderDrafts,
  selectDailyMiniCountItems,
  submitRetailStockCountSession
} from '../../lib/retailStockControlEngine';
import { loadRetailLocalState } from '../../lib/retailOfflineStore';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { isOwnerLevelRole } from '../../lib/rbac';
import { recordAndQueueRetailAudit } from '../../lib/retailAuditSyncEngine';
import { emitStockCountOperationalEvent } from '../../lib/pilotMonitoringEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  products: ProductSKU[];
  batches: InventoryBatch[];
  outletId: string;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onNotify: (msg: string) => void;
}

type StockSubTab = 'MINI_COUNT' | 'AGEING' | 'EXPIRY' | 'MISSED' | 'REORDER' | 'WASTAGE';

const COUNT_STORAGE_PREFIX = 'distflow_retail_counts_v55_';

function loadSessions(tenantId: string): RetailStockCountSession[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${COUNT_STORAGE_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RetailStockCountSession[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export const RetailStockControlPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  products,
  batches,
  outletId,
  onPostSharedStockMovements,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<StockSubTab>('MINI_COUNT');
  const [countMode, setCountMode] = useState<'MINI_10' | 'FULL_SHELF'>('MINI_10');
  const [shelfFilter, setShelfFilter] = useState('');
  const [sessions, setSessions] = useState<RetailStockCountSession[]>(() => loadSessions(user.tenantId));
  const [countLines, setCountLines] = useState<RetailStockCountLine[]>(() =>
    selectDailyMiniCountItems({ products, batches, limit: 10 })
  );
  const [ownerSelfApprove, setOwnerSelfApprove] = useState<boolean>(() => isOwnerLevelRole(user.role));
  const [countError, setCountError] = useState<string | null>(null);

  const persistSessions = (next: RetailStockCountSession[]) => {
    setSessions(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${COUNT_STORAGE_PREFIX}${user.tenantId}`, JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const ageing = useMemo(() => computeRetailStockAgeing({ products, batches }), [products, batches]);
  const expiryBuckets = useMemo(() => computeRetailExpiryBuckets({ products, batches }), [products, batches]);

  const missedSalesList: RetailMissedSale[] = useMemo(
    () => loadRetailLocalState(user.tenantId, outletId, user.displayName).missedSales,
    [user.tenantId, outletId, user.displayName]
  );
  const missedAnalysis = useMemo(() => analyzeRetailMissedSales(missedSalesList), [missedSalesList]);

  const reorderDrafts = useMemo(() => {
    const defaultSup: RetailSupplier = {
      id: 'sup-primary',
      name: 'Primary FMCG Supplier',
      phone: '9845055555',
      creditDays: 15,
      leadTimeDays: 2,
      active: true,
      createdAt: getIstDateTimeIso()
    };
    const avgSales: Record<string, number> = {};
    for (const p of products) avgSales[p.id] = 3;
    return generateSupplierReorderDrafts({
      shopName: companySettings.legalName,
      products,
      suppliers: [defaultSup],
      batches,
      avgDailySalesBySku: avgSales,
      lang
    });
  }, [companySettings.legalName, products, batches, lang]);

  const wastage = useMemo(
    () => computeWastageAndShrinkageReport({ countSessions: sessions, expiryDamageReturns: [] }),
    [sessions]
  );

  const handleSubmitCount = (e: React.FormEvent) => {
    e.preventDefault();
    setCountError(null);
    const filtered = shelfFilter.trim()
      ? countLines.filter((l) => l.shelfCode.toLowerCase().includes(shelfFilter.trim().toLowerCase()))
      : countLines;
    const res = submitRetailStockCountSession({
      mode: countMode,
      outletId,
      shelfFilter: shelfFilter.trim() || undefined,
      lines: filtered,
      countedByUid: user.uid,
      countedByName: user.displayName,
      countedByRole: user.role,
      ownerSelfApprove
    });
    if (!res.ok) {
      setCountError(res.error);
      return;
    }
    persistSessions([res.session, ...sessions]);
    recordAndQueueRetailAudit({
      tenantId: user.tenantId, outletId, tillId: 'till-01',
      action: 'RETAIL_STOCK_ADJUSTMENT', entityType: 'retail_stock_count', entityId: res.session.id,
      actorUid: user.uid, actorName: user.displayName, actorRole: user.role,
      reason: `Stock count (${countMode}) with ${res.session.lines.length} item(s)`,
      amountINR: res.session.totalVarianceValueINR
    });
    if (res.adjustmentMovements.length > 0) {
      onPostSharedStockMovements?.(res.adjustmentMovements);
    }
    void emitStockCountOperationalEvent({
      tenantId: user.tenantId,
      shopId: outletId,
      shopLabel: companySettings.legalName || outletId,
      session: res.session
    });
    onNotify(
      rText(
        lang,
        `Saved ${res.session.mode} count (${res.session.status}) — variance ${formatINR(res.session.totalVarianceValueINR)}.`,
        `स्टॉक गिनती सेव हो गई (${res.session.status})।`
      )
    );
  };

  return (
    <div data-testid="retail-stock-control-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        {([
          ['MINI_COUNT', rText(lang, '2-Min Mini-Count & Shelf', '2-मिनट गिनती'), ClipboardCheck],
          ['AGEING', rText(lang, 'Ageing & Dead Stock', 'एजिंग व डेड स्टॉक'), Hourglass],
          ['EXPIRY', rText(lang, 'Expiry Buckets', 'एक्सपायरी बकेट'), CalendarClock],
          ['MISSED', `${rText(lang, 'Missed Sales', 'न मिले आइटम')} (${missedAnalysis.length})`, PackageSearch],
          ['REORDER', `${rText(lang, 'Supplier Reorder', 'ऑर्डर बनाएँ')} (${reorderDrafts.length})`, ShoppingBag],
          ['WASTAGE', rText(lang, 'Wastage & Shrinkage', 'वेस्टेज रिपोर्ट'), Trash2]
        ] as const).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            data-testid={`stock-subtab-${id}`}
            onClick={() => setSubTab(id)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              subTab === id ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{lbl}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: DAILY 2-MIN MINI-COUNT (10 ITEMS) & FULL SHELF COUNT */}
      {subTab === 'MINI_COUNT' && (
        <form onSubmit={handleSubmitCount} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="stock-mode-MINI_10"
                onClick={() => {
                  setCountMode('MINI_10');
                  setCountLines(selectDailyMiniCountItems({ products, batches, limit: 10 }));
                }}
                className={`min-h-[40px] rounded-xl border-2 px-3 py-1.5 font-extrabold ${countMode === 'MINI_10' ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-slate-200'}`}
              >
                {rText(lang, 'Daily 2-Min Mini-Count (10 items)', 'दैनिक 2-मिनट गिनती (10 आइटम)')}
              </button>
              <button
                type="button"
                data-testid="stock-mode-FULL_SHELF"
                onClick={() => {
                  setCountMode('FULL_SHELF');
                  setCountLines(selectDailyMiniCountItems({ products, batches, limit: 20 }));
                }}
                className={`min-h-[40px] rounded-xl border-2 px-3 py-1.5 font-extrabold ${countMode === 'FULL_SHELF' ? 'border-indigo-600 bg-indigo-50 text-indigo-950' : 'border-slate-200'}`}
              >
                {rText(lang, 'Full Count by Shelf', 'शेल्फ अनुसार पूरी गिनती')}
              </button>
            </div>
            {countMode === 'FULL_SHELF' && (
              <input type="text" value={shelfFilter} onChange={(e) => setShelfFilter(e.target.value)} placeholder="Filter shelf/rack..." className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs" />
            )}
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {countLines.map((ln, idx) => {
              const varQty = Math.round((ln.physicalQty - ln.systemQty) * 1000) / 1000;
              return (
                <div key={ln.skuId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-slate-900">{ln.skuName}</p>
                    <p className="text-[10px] text-slate-500">Shelf: {ln.shelfCode} • System Qty: {ln.systemQty}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={ln.physicalQty}
                      onChange={(e) =>
                        setCountLines((p) => p.map((x, i) => (i === idx ? { ...x, physicalQty: Number(e.target.value) || 0 } : x)))
                      }
                      className="min-h-[40px] w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-sm font-bold"
                    />
                    {varQty !== 0 && (
                      <select
                        value={ln.reason ?? ''}
                        onChange={(e) =>
                          setCountLines((p) => p.map((x, i) => (i === idx ? { ...x, reason: e.target.value as PhysicalCountReason } : x)))
                        }
                        className="min-h-[40px] rounded-lg border border-amber-300 bg-white px-2 text-xs font-bold"
                      >
                        <option value="">{tUi(lang, 'ui_variance_reason_10cd')}</option>
                        <option value="DAMAGE">{tUi(lang, 'ui_damage_b9f2')}</option>
                        <option value="THEFT">{tUi(lang, 'ui_theft_shrinkage_7c3f')}</option>
                        <option value="COUNTING_ERROR">{tUi(lang, 'ui_counting_error_c4e8')}</option>
                        <option value="UNRECORDED_SALE">{tUi(lang, 'ui_unrecorded_sale_d267')}</option>
                        <option value="UNRECORDED_PURCHASE">{tUi(lang, 'ui_unrecorded_purchase_8689')}</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isOwnerLevelRole(user.role) && (
            <label className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <input type="checkbox" checked={ownerSelfApprove} onChange={(e) => setOwnerSelfApprove(e.target.checked)} className="h-5 w-5 rounded" />
              <span>{rText(lang, 'Owner Self-Approve & Post Adjustments Immediately', 'Owner स्वयं मंज़ूर करें और स्टॉक अपडेट करें')}</span>
            </label>
          )}

          {countError && (
            <p className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{countError}</span>
            </p>
          )}

          <button type="submit" data-testid="stock-count-submit-btn" className="flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white">
            <CheckCircle2 className="h-4 w-4" />
            <span>{rText(lang, 'Complete Stock Count', 'गिनती सेव करें')}</span>
          </button>
        </form>
      )}

      {/* TAB 2: STOCK AGEING (0-30, 31-60, 61-90, 90+) & DEAD-STOCK ACTIONS */}
      {subTab === 'AGEING' && (
        <div data-testid="stock-ageing-view" className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([
              ['0_30', '0–30 Days'],
              ['31_60', '31–60 Days'],
              ['61_90', '61–90 Days'],
              ['90_PLUS', '90+ Days (Dead Stock)']
            ] as const).map(([bk, lbl]) => (
              <div key={bk} className={`rounded-2xl border p-3 ${bk === '90_PLUS' ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-white'}`}>
                <p className="font-bold text-slate-600">{lbl}</p>
                <p className="mt-1 text-base font-extrabold text-slate-900">{formatINR(ageing.bucketTotals[bk].valueINR)}</p>
                <p className="text-[10px] text-slate-500">{ageing.bucketTotals[bk].count} batch(es)</p>
              </div>
            ))}
          </div>
          {ageing.rows.filter((r) => r.suggestedAction !== 'HOLD').map((r) => (
            <div key={r.batchId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white p-3">
              <div>
                <p className="font-extrabold text-slate-900">{r.skuName} ({r.ageDays}d old)</p>
                <p className="text-[11px] text-slate-500">Qty {r.qtyAvailable} • Value {formatINR(r.stockValueINR)}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 font-extrabold text-amber-950">
                Action: {r.suggestedAction}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: EXPIRY BUCKETS */}
      {subTab === 'EXPIRY' && (
        <div data-testid="stock-expiry-buckets-view" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {expiryBuckets.map((b) => (
            <div key={b.bucket} className={`rounded-2xl border p-3.5 ${b.bucket === 'EXPIRED' ? 'border-rose-300 bg-rose-50' : b.bucket === '0_30_DAYS' ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <p className="font-extrabold text-slate-900">{lang === 'hinglish' || lang === 'hi' ? b.labelHinglish : b.labelEn}</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{formatINR(b.totalValueINR)}</p>
              <p className="text-[11px] text-slate-600">{b.batchCount} batch(es) • {b.totalQty} units</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: MISSED-SALES ANALYSIS */}
      {subTab === 'MISSED' && (
        <div data-testid="stock-missed-sales-analysis" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs">
          <h4 className="text-sm font-extrabold text-slate-900">
            {rText(lang, 'Most Requested "Not Available" Items', 'सबसे ज़्यादा माँगे गए (उपलब्ध नहीं) आइटम')}
          </h4>
          {missedAnalysis.length === 0 ? (
            <p className="text-slate-500">{rText(lang, 'No missed sales logged yet from Counter POS.', 'काउंटर से अभी कोई Missed Sale दर्ज नहीं है।')}</p>
          ) : (
            missedAnalysis.map((m) => (
              <div key={m.itemKey} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="font-extrabold text-slate-900">{m.itemName}</span>
                <span className="font-bold text-amber-900">Asked {m.askCount}× (Qty {m.totalRequestedQty})</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: SUPPLIER REORDER GENERATOR (1-TAP WHATSAPP OR PDF) */}
      {subTab === 'REORDER' && (
        <div data-testid="stock-supplier-reorder-view" className="space-y-3 text-xs">
          {reorderDrafts.map((dr) => (
            <div key={dr.supplierId} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{dr.supplierName}</p>
                  <p className="text-[11px] text-slate-500">{dr.items.length} item(s) to reorder • Est. {formatINR(dr.totalEstimatedINR)}</p>
                </div>
                <div className="flex gap-2">
                  <a href={dr.whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white">
                    <MessageCircle className="h-4 w-4" /> {tUi(lang, 'ui_whatsapp_order_036b')}
                  </a>
                  <button
                    type="button"
                    data-testid={`reorder-pdf-btn-${dr.supplierId}`}
                    onClick={() => {
                      void downloadSupplierReorderPdf(dr, companySettings.legalName).then((fn) => onNotify(`Downloaded ${fn}`));
                    }}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white"
                  >
                    <Download className="h-4 w-4" /> PDF PO
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: WASTAGE & SHRINKAGE REPORT */}
      {subTab === 'WASTAGE' && (
        <div data-testid="stock-wastage-report-view" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {rText(lang, 'Wastage & Shrinkage Report', 'वेस्टेज और नुकसान रिपोर्ट')}
              </h4>
              <p className="text-[11px] text-rose-700 font-bold">Total Loss Value: {formatINR(wastage.totalLossValueINR)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([wastage.csvText], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `retail-wastage-shrinkage-${getIstDateIso()}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white"
            >
              <Download className="h-4 w-4" /> {tUi(lang, 'ui_export_csv_c04f')}
            </button>
          </div>
          {wastage.rows.map((r) => (
            <div key={r.reason} className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="font-bold text-slate-900">{r.reason} ({r.incidentCount} incident(s))</span>
              <span className="font-extrabold text-rose-700">{r.totalQtyLost} qty • {formatINR(r.totalLossValueINR)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
