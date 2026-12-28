import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Plus,
  Trash2,
  Download,
  History,
  Layers,
  Package,
  Percent,
  Sparkles,
  Tag,
  Upload
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bCatalogItem,
  B2bDataMode,
  B2bSchemeType,
  B2bTradeScheme,
  UserProfile
} from '../../types/domain';
import {
  b2bText,
  listConnectionsForTenant,
  loadLocalB2bConnectionsStore
} from '../../lib/b2bCommerceConnectionsEngine';
import {
  buildSampleB2bCatalogCsv,
  calculateB2bSchemeProfitability,
  createB2bTradeScheme,
  createOrUpdateB2bPriceList,
  loadLocalB2bCatalogStore,
  parseB2bCatalogCsv,
  saveLocalB2bCatalogStore,
  type B2bLocalCatalogStore
} from '../../lib/b2bCatalogPricingEngine';
import { formatINR } from '../../lib/indianFormat';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { B2bMarketplaceDocsPanel } from './B2bMarketplaceDocsPanel';
import { getIstDateTimeIso } from '../../lib/istDate';
import { addDaysIst, getIstDateIso } from '../../lib/istDate';

interface Props {
  user: UserProfile;
  businessName: string;
  lang: AppLanguage;
  demoMode?: boolean;
  connectionsOverride?: readonly B2bBusinessConnection[];
  onNotify: (msg: string) => void;
}

type TradeSubTab = 'CATALOG' | 'PRICE_LISTS' | 'SCHEMES_CALC';

export const DistributorTradeCatalogPanel: React.FC<Props> = ({
  user,
  businessName,
  lang,
  demoMode = false,
  connectionsOverride,
  onNotify
}) => {
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [subTab, setSubTab] = useState<TradeSubTab>('CATALOG');
  const [store, setStore] = useState<B2bLocalCatalogStore>(() => loadLocalB2bCatalogStore(dataMode));
  const [csvText, setCsvText] = useState('');
  const [visibleSkuLimit, setVisibleSkuLimit] = useState<number>(30);
  const [newSkuCode, setNewSkuCode] = useState('');
  const [newSkuName, setNewSkuName] = useState('');
  const [newSkuBrand, setNewSkuBrand] = useState('');
  const [newSkuMrp, setNewSkuMrp] = useState(150);
  const [newSkuRate, setNewSkuRate] = useState(125);
  const [newSkuGst, setNewSkuGst] = useState(5);
  const [newSkuQty, setNewSkuQty] = useState(100);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Practice catalogue isolated from LIVE.' : 'Live catalogue cloud sync active.', messageHinglish: demoMode ? 'अभ्यास कैटलॉग लाइव डेटा से अलग है।' : 'लाइव कैटलॉग क्लाउड सिंक चालू है।' }));

  // Price list form state
  const [plName, setPlName] = useState('Standard Trade Price List');
  const [plScope, setPlScope] = useState<'GENERAL' | 'RETAILER_SPECIFIC'>('GENERAL');
  const [plRetailerTenantId, setPlRetailerTenantId] = useState('');
  const [plSkuCode, setPlSkuCode] = useState('');
  const [plRate, setPlRate] = useState<number>(100);
  const [plReason, setPlReason] = useState('Quarterly trade price update');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Scheme form + Profitability Calculator state
  const [schName, setSchName] = useState('Buy 10, Get 1 Free');
  const [schType, setSchType] = useState<B2bSchemeType>('BOGO_FREE_QTY');
  const [schSkuCode, setSchSkuCode] = useState('');
  const [schBuyQty, setSchBuyQty] = useState<number>(10);
  const [schFreeQty, setSchFreeQty] = useState<number>(1);
  const [schDiscPct, setSchDiscPct] = useState<number>(5);
  const [schEndIso, setSchEndIso] = useState<string>(() => addDaysIst(getIstDateIso(), 30));

  const [calcSkuCode, setCalcSkuCode] = useState('');
  const [calcOrderQty, setCalcOrderQty] = useState<number>(10);
  const [calcSchemeId, setCalcSchemeId] = useState<string>('');

  const persistStore = (next: B2bLocalCatalogStore) => {
    setStore(next);
    saveLocalB2bCatalogStore(dataMode, next);
  };

  const myItems = useMemo(
    () => store.catalogItems.filter((i) => i.distributorTenantId === user.tenantId && i.published !== false),
    [store.catalogItems, user.tenantId]
  );

  const myPriceLists = useMemo(
    () => store.priceLists.filter((p) => p.distributorTenantId === user.tenantId && p.active !== false),
    [store.priceLists, user.tenantId]
  );

  const mySchemes = useMemo(
    () => store.schemes.filter((s) => s.distributorTenantId === user.tenantId && s.active !== false),
    [store.schemes, user.tenantId]
  );

  const connectedRetailers = useMemo(() => {
    const conns = connectionsOverride ?? loadLocalB2bConnectionsStore(dataMode).connections;
    return listConnectionsForTenant(conns, user.tenantId, 'DISTRIBUTOR').filter((c) => c.status === 'ACTIVE');
  }, [connectionsOverride, dataMode, user.tenantId]);

  const handleDownloadSampleCsv = () => {
    const csv = buildSampleB2bCatalogCsv();
    setCsvText(csv);
    if (typeof window !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'b2b-distributor-catalog-template.csv';
      a.click();
      URL.revokeObjectURL(url);
    }
    onNotify(b2bText(lang, 'Loaded sample CSV template (4 Indian FMCG SKUs).', 'सैंपल CSV टेम्पलेट लोड हो गया।'));
  };

  const handleImportCsv = async () => {
    setErrorMsg(null);
    const { items, errors } = parseB2bCatalogCsv({ csvText, distributorTenantId: user.tenantId, distributorBusinessName: businessName, actorName: user.displayName, dataMode });
    if (errors.length > 0 && items.length === 0) { setErrorMsg(errors.join(' ')); return; }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode, actionLabelEn: `Publish ${items.length} Catalogue SKU(s)`, actionLabelHinglish: `${items.length} प्रोडक्ट प्रकाशन`,
        onBannerChange: setCloudBanner,
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bCatalogItemsBatchInFirestore(items)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    } else {
      setCloudBanner({ status: 'DEMO_SANDBOX', messageEn: `Published ${items.length} SKU(s) in Demo Sandbox.`, messageHinglish: `${items.length} प्रोडक्ट डेमो सैंडबॉक्स में प्रकाशित हुए।` });
    }
    const existingMap = new Map(store.catalogItems.map((i) => [i.id, i]));
    for (const item of items) existingMap.set(item.id, item);
    persistStore({ ...store, catalogItems: Array.from(existingMap.values()) });
    setCsvText('');
    onNotify(
      b2bText(
        lang,
        `Published ${items.length} product(s) to your B2B Trade Catalogue${errors.length ? ` (${errors.length} row(s) skipped)` : ''}.`,
        `${items.length} प्रोडक्ट आपके B2B ट्रेड कैटलॉग में प्रकाशित हो गए।`
      )
    );
  };

  const toggleItemFlag = async (item: B2bCatalogItem, field: 'isNewLaunch' | 'isDiscontinued') => {
    setErrorMsg(null);
    const updated: B2bCatalogItem = { ...item, [field]: !item[field] };
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Update ${item.skuCode}`,
        actionLabelHinglish: `${item.skuCode} अपडेट`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void toggleItemFlag(item, field); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bCatalogItemsBatchInFirestore([updated])
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, catalogItems: store.catalogItems.map((i) => (i.id === item.id ? updated : i)) });
  };

  const handleAddSingleSku = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const code = newSkuCode.trim().toUpperCase();
    const name = newSkuName.trim();
    if (!code || name.length < 2 || newSkuRate <= 0) {
      setErrorMsg(b2bText(lang, 'Enter valid SKU code, product name and rate (> 0).', 'सही SKU कोड, प्रोडक्ट का नाम और रेट (> 0) भरें।'));
      return;
    }
    const nowIst = getIstDateTimeIso();
    const created: B2bCatalogItem = {
      id: `${user.tenantId}__${code}`,
      distributorTenantId: user.tenantId,
      distributorBusinessName: businessName,
      skuId: `sku_${code.toLowerCase()}`,
      skuCode: code,
      barcode: `890${Date.now().toString().slice(-10)}`,
      name,
      brand: newSkuBrand.trim() || 'General',
      category: 'General Trade',
      hsnCode: '2106',
      gstRate: Number(newSkuGst) || 5,
      uom: 'PCS',
      mrp: Math.max(Number(newSkuMrp) || 0, Number(newSkuRate)),
      baseSellingPrice: Number(newSkuRate),
      priceIncludesGst: false,
      moq: 1,
      packSize: 1,
      orderMultiple: 1,
      stockStatus: newSkuQty <= 0 ? 'OUT_OF_STOCK' : newSkuQty < 10 ? 'LOW_STOCK' : 'IN_STOCK',
      availableQty: Math.max(0, Number(newSkuQty) || 0),
      isNewLaunch: true,
      isDiscontinued: false,
      published: true,
      updatedAtIst: nowIst,
      updatedBy: user.displayName,
      dataMode
    };
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Add Product ${code}`,
        actionLabelHinglish: `प्रोडक्ट जोड़ें ${code}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bCatalogItemsBatchInFirestore([created])
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, catalogItems: [created, ...store.catalogItems.filter((i) => i.id !== created.id)] });
    setNewSkuCode('');
    setNewSkuName('');
    setNewSkuBrand('');
    onNotify(b2bText(lang, `Added product ${code} to B2B Marketplace catalogue.`, `प्रोडक्ट ${code} B2B मार्केटप्लेस कैटलॉग में जुड़ गया।`));
  };

  const handleDeleteItem = async (item: B2bCatalogItem) => {
    setErrorMsg(null);
    const archived: B2bCatalogItem = { ...item, published: false, isDiscontinued: true, updatedAtIst: getIstDateTimeIso(), updatedBy: user.displayName };
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Remove ${item.skuCode}`,
        actionLabelHinglish: `${item.skuCode} हटाएँ`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleDeleteItem(item); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bCatalogItemsBatchInFirestore([archived])
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, catalogItems: store.catalogItems.map((i) => (i.id === item.id ? archived : i)) });
    onNotify(b2bText(lang, `Removed ${item.skuCode} from active B2B catalogue.`, `${item.skuCode} सक्रिय कैटलॉग से हटा दिया गया।`));
  };

  const handleDeletePriceList = async (pl: typeof store.priceLists[number]) => {
    setErrorMsg(null);
    const archived = { ...pl, active: false, updatedAtIst: getIstDateTimeIso(), updatedBy: user.displayName };
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Delete Price List ${pl.name}`,
        actionLabelHinglish: `प्राइस लिस्ट हटाएँ ${pl.name}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleDeletePriceList(pl); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bPriceListInFirestore(archived)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, priceLists: store.priceLists.map((p) => (p.id === pl.id ? archived : p)) });
    onNotify(b2bText(lang, `Removed Price List "${pl.name}".`, `प्राइस लिस्ट "${pl.name}" हटा दी गई।`));
  };

  const handleDeleteScheme = async (sch: B2bTradeScheme) => {
    setErrorMsg(null);
    const archived: B2bTradeScheme = { ...sch, active: false };
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Delete Scheme ${sch.name}`,
        actionLabelHinglish: `स्कीम हटाएँ ${sch.name}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void handleDeleteScheme(sch); },
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bTradeSchemeInFirestore(archived)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, schemes: store.schemes.map((s) => (s.id === sch.id ? archived : s)) });
    onNotify(b2bText(lang, `Removed Scheme "${sch.name}".`, `स्कीम "${sch.name}" हटा दी गई।`));
  };

  const handleSavePriceList = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetSku = (plSkuCode || myItems[0]?.skuCode || '').trim().toUpperCase();
    if (!targetSku) {
      setErrorMsg(b2bText(lang, 'Import at least one product or enter a SKU code first.', 'पहले कम से कम एक प्रोडक्ट जोड़ें।'));
      return;
    }
    const existing = myPriceLists.find(
      (p) =>
        p.scope === plScope &&
        (plScope === 'GENERAL' || p.targetRetailerTenantId === plRetailerTenantId) &&
        p.name.toLowerCase() === plName.trim().toLowerCase()
    );
    const targetConn = connectedRetailers.find((c) => c.retailerTenantId === plRetailerTenantId);
    const mergedPrices: Record<string, number> = {
      ...(existing?.pricesBySkuCode ?? {}),
      [targetSku]: plRate
    };
    const res = createOrUpdateB2bPriceList({
      existing,
      distributorTenantId: user.tenantId,
      name: plName,
      scope: plScope,
      targetRetailerTenantId: plScope === 'RETAILER_SPECIFIC' ? plRetailerTenantId : undefined,
      targetRetailerName: targetConn?.retailerBusinessName,
      pricesBySkuCode: mergedPrices,
      actorName: user.displayName,
      changeReason: plReason,
      dataMode
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Price List ${res.priceList.name} (v${res.priceList.version})`,
        actionLabelHinglish: `प्राइस लिस्ट ${res.priceList.name} (v${res.priceList.version})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bPriceListInFirestore(res.priceList)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, priceLists: [res.priceList, ...store.priceLists.filter((p) => p.id !== res.priceList.id)] });
    onNotify(
      b2bText(
        lang,
        `Saved Price List "${res.priceList.name}" (v${res.priceList.version}) with audit history.`,
        `प्राइस लिस्ट "${res.priceList.name}" (v${res.priceList.version}) इतिहास सहित सेव हो गई।`
      )
    );
  };

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetSku = (schSkuCode || myItems[0]?.skuCode || '').trim().toUpperCase();
    const res = createB2bTradeScheme({
      distributorTenantId: user.tenantId,
      name: schName,
      type: schType,
      scope: 'ALL_RETAILERS',
      skuCodes: targetSku ? [targetSku] : [],
      minQty: schType === 'BOGO_FREE_QTY' ? schBuyQty : 10,
      buyQty: schType === 'BOGO_FREE_QTY' ? schBuyQty : undefined,
      freeQty: schType === 'BOGO_FREE_QTY' ? schFreeQty : undefined,
      discountPercent: schType === 'PERCENT_DISCOUNT' ? schDiscPct : undefined,
      slabTiers: schType === 'VOLUME_SLAB' ? [{ minQty: 10, discountPercent: 3 }, { minQty: 25, discountPercent: 6, freeQty: 1 }] : undefined,
      endDateIso: schEndIso,
      createdBy: user.displayName,
      dataMode
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (dataMode === 'LIVE') {
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Scheme ${res.scheme.name}`,
        actionLabelHinglish: `स्कीम ${res.scheme.name}`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        runCloudWrite: async () => (await import('../../lib/storageB2bCommerceService')).saveB2bTradeSchemeInFirestore(res.scheme)
      });
      if (!cloudRes.ok) { setErrorMsg(cloudRes.error); return; }
    }
    persistStore({ ...store, schemes: [res.scheme, ...store.schemes] });
    setCalcSchemeId(res.scheme.id);
    onNotify(b2bText(lang, `Published B2B scheme "${res.scheme.name}".`, `B2B स्कीम "${res.scheme.name}" प्रकाशित हो गई।`));
  };

  const activeCalcItem = myItems.find((i) => i.skuCode === calcSkuCode) ?? myItems[0] ?? null;
  const activeCalcScheme: B2bTradeScheme | null = mySchemes.find((s) => s.id === calcSchemeId) ?? mySchemes[0] ?? null;
  const calcPreview = useMemo(() => {
    if (!activeCalcItem) return null;
    return calculateB2bSchemeProfitability({
      catalogItem: activeCalcItem,
      orderQty: calcOrderQty,
      scheme: activeCalcScheme,
      includeDistributorMargin: true
    });
  }, [activeCalcItem, calcOrderQty, activeCalcScheme]);

  return (
    <div data-testid="b2b-distributor-catalog-panel" className="space-y-4 text-xs">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-white p-3.5 shadow-sm">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            {b2bText(lang, 'Distributor Trade Portal — Catalogue, Price Lists & Schemes', 'डिस्ट्रीब्यूटर ट्रेड पोर्टल — कैटलॉग, प्राइस लिस्ट व स्कीम')}
          </h3>
          <p className="text-[11px] text-slate-600">
            {b2bText(
              lang,
              `${myItems.length} published SKUs • ${myPriceLists.length} price list(s) • ${mySchemes.length} active scheme(s)`,
              `${myItems.length} प्रकाशित प्रोडक्ट • ${myPriceLists.length} प्राइस लिस्ट • ${mySchemes.length} सक्रिय स्कीम`
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['CATALOG', Package, b2bText(lang, 'Catalogue & CSV', 'कैटलॉग व CSV')],
            ['PRICE_LISTS', Tag, b2bText(lang, 'Price Lists', 'प्राइस लिस्ट')],
            ['SCHEMES_CALC', Calculator, b2bText(lang, 'Schemes & Profit Calc', 'स्कीम व मुनाफ़ा कैलकुलेटर')]
          ] as const).map(([id, Icon, lbl]) => (
            <button
              key={id}
              type="button"
              data-testid={`b2b-dist-tab-${id}`}
              onClick={() => setSubTab(id)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 font-extrabold ${
                subTab === id ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{lbl}</span>
            </button>
          ))}
        </div>
      </div>

      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />

      <B2bMarketplaceDocsPanel
        role="DISTRIBUTOR"
        user={user}
        businessName={businessName}
        connections={connectedRetailers}
        lang={lang}
        demoMode={demoMode}
        onNotify={onNotify}
      />

      <form onSubmit={(e) => void handleAddSingleSku(e)} data-testid="b2b-add-single-sku-form" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Plus className="h-4 w-4 text-emerald-700" />
          <span>{b2bText(lang, 'Add Single Product to B2B Catalogue', 'B2B कैटलॉग में नया प्रोडक्ट जोड़ें')}</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-4">
          <input type="text" data-testid="b2b-new-sku-code" value={newSkuCode} onChange={(e) => setNewSkuCode(e.target.value.toUpperCase())} placeholder="SKU (e.g. RICE-5K)" className="min-h-[42px] rounded-xl border border-slate-300 px-3 font-mono uppercase" required />
          <input type="text" data-testid="b2b-new-sku-name" value={newSkuName} onChange={(e) => setNewSkuName(e.target.value)} placeholder={b2bText(lang, 'Product Name *', 'प्रोडक्ट का नाम *')} className="min-h-[42px] rounded-xl border border-slate-300 px-3 sm:col-span-2" required />
          <input type="text" value={newSkuBrand} onChange={(e) => setNewSkuBrand(e.target.value)} placeholder={b2bText(lang, 'Brand', 'ब्रांड')} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="number" min={1} value={newSkuMrp} onChange={(e) => setNewSkuMrp(Number(e.target.value) || 0)} placeholder="MRP (₹)" className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="number" min={1} data-testid="b2b-new-sku-rate" value={newSkuRate} onChange={(e) => setNewSkuRate(Number(e.target.value) || 0)} placeholder={b2bText(lang, 'Trade Rate (₹) *', 'ट्रेड रेट (₹) *')} className="min-h-[42px] rounded-xl border border-slate-300 px-3" required />
          <input type="number" min={0} max={28} value={newSkuGst} onChange={(e) => setNewSkuGst(Number(e.target.value) || 0)} placeholder="GST %" className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
          <input type="number" min={0} value={newSkuQty} onChange={(e) => setNewSkuQty(Number(e.target.value) || 0)} placeholder={b2bText(lang, 'Stock Qty', 'स्टॉक मात्रा')} className="min-h-[42px] rounded-xl border border-slate-300 px-3" />
        </div>
        <div className="flex justify-end">
          <button type="submit" data-testid="b2b-add-single-sku-btn" className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white">
            <Plus className="h-4 w-4" />
            <span>{b2bText(lang, 'Add Product', 'प्रोडक्ट जोड़ें')}</span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <p role="alert" data-testid="b2b-dist-catalog-error" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* TAB 1: CATALOGUE & CSV UPLOAD */}
      {subTab === 'CATALOG' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <Upload className="h-4 w-4 text-indigo-700" />
                <span>{b2bText(lang, 'Bulk Upload Catalogue via Excel / CSV', 'Excel / CSV से कैटलॉग अपलोड करें')}</span>
              </h4>
              <button
                type="button"
                data-testid="b2b-load-sample-csv-btn"
                onClick={handleDownloadSampleCsv}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 font-extrabold text-indigo-950"
              >
                <Download className="h-4 w-4" />
                <span>{b2bText(lang, 'Load & Download Sample CSV', 'सैंपल CSV लोड करें')}</span>
              </button>
            </div>
            <textarea
              rows={4}
              data-testid="b2b-catalog-csv-textarea"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="skuCode,barcode,name,brand,category,hsnCode,gstRate,uom,mrp,baseSellingPrice,distributorCostPrice,moq,packSize,orderMultiple,availableQty..."
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-base"
            />
            <button
              type="button"
              data-testid="b2b-import-csv-btn"
              disabled={!csvText.trim()}
              onClick={() => void handleImportCsv()}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 font-extrabold text-white disabled:opacity-40"
            >
              <Upload className="h-4 w-4" />
              <span>{b2bText(lang, 'Publish Products to Connected Retailers', 'जुड़े रिटेलर के लिए प्रोडक्ट प्रकाशित करें')}</span>
            </button>
          </div>

          <div data-testid="b2b-dist-catalog-grid" className="grid gap-3 md:grid-cols-2">
            {myItems.slice(0, visibleSkuLimit).map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">{item.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.brand} • {item.category} • {item.skuCode} • HSN {item.hsnCode} ({item.gstRate}% GST)
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                      item.stockStatus === 'IN_STOCK'
                        ? 'bg-emerald-100 text-emerald-900'
                        : item.stockStatus === 'LOW_STOCK'
                          ? 'bg-amber-100 text-amber-950'
                          : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {item.stockStatus} ({item.availableQty})
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] font-bold text-slate-700">
                  <span>MRP: {formatINR(item.mrp)}</span>
                  <span className="text-indigo-800">{b2bText(lang, 'Trade PTR:', 'ट्रेड रेट:')} {formatINR(item.baseSellingPrice)}</span>
                  <span>{b2bText(lang, `MOQ: ${item.moq} • Pack: ${item.packSize} • ×${item.orderMultiple}`, `न्यूनतम: ${item.moq} • पैक: ${item.packSize} • ×${item.orderMultiple}`)}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleItemFlag(item, 'isNewLaunch')}
                    className={`min-h-[40px] rounded-xl border px-3 py-1 font-bold ${
                      item.isNewLaunch ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-300 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                    {item.isNewLaunch ? b2bText(lang, 'New Launch ON', 'नया लॉन्च चालू') : b2bText(lang, 'Mark New Launch', 'नया लॉन्च')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleItemFlag(item, 'isDiscontinued')}
                    className={`min-h-[40px] rounded-xl border px-3 py-1 font-bold ${
                      item.isDiscontinued ? 'border-rose-600 bg-rose-50 text-rose-900' : 'border-slate-300 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {item.isDiscontinued ? b2bText(lang, 'Discontinued', 'बंद किया गया') : b2bText(lang, 'Mark Discontinued', 'बंद करें')}
                  </button>
                  <button
                    type="button"
                    data-testid={`b2b-delete-sku-${item.skuCode}`}
                    onClick={() => void handleDeleteItem(item)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 font-bold text-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Delete', 'हटाएँ')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          {myItems.length > visibleSkuLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                data-testid="b2b-dist-sku-load-more"
                onClick={() => setVisibleSkuLimit((n) => n + 30)}
                className="min-h-[42px] rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-1.5 font-extrabold text-indigo-950"
              >
                {b2bText(lang, `Load More SKUs (${myItems.length - visibleSkuLimit} remaining)`, `और सामान देखें (${myItems.length - visibleSkuLimit} बाकी)`)}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VERSIONED GENERAL & RETAILER-SPECIFIC PRICE LISTS */}
      {subTab === 'PRICE_LISTS' && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleSavePriceList(e)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Layers className="h-4 w-4 text-indigo-700" />
              <span>{b2bText(lang, 'Create / Update Versioned Price List (Price Protection History)', 'वर्ज़न इतिहास वाली प्राइस लिस्ट बनाएँ/अपडेट करें')}</span>
            </h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <input type="text" data-testid="b2b-pl-name-input" value={plName} onChange={(e) => setPlName(e.target.value)} placeholder={b2bText(lang, 'Price list name', 'प्राइस लिस्ट नाम')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
              <select value={plScope} onChange={(e) => setPlScope(e.target.value as 'GENERAL' | 'RETAILER_SPECIFIC')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base">
                <option value="GENERAL">{b2bText(lang, 'General (All Connected Retailers)', 'सामान्य (सभी जुड़े रिटेलर)')}</option>
                <option value="RETAILER_SPECIFIC">{b2bText(lang, 'Retailer-Specific Price List', 'विशेष रिटेलर प्राइस लिस्ट')}</option>
              </select>
            </div>
            {plScope === 'RETAILER_SPECIFIC' && (
              <select value={plRetailerTenantId} onChange={(e) => setPlRetailerTenantId(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base">
                <option value="">{b2bText(lang, 'Select Connected Retailer...', 'जुड़ा हुआ रिटेलर चुनें...')}</option>
                {connectedRetailers.map((c) => (
                  <option key={c.id} value={c.retailerTenantId}>{c.retailerBusinessName}</option>
                ))}
              </select>
            )}
            <div className="grid gap-2 sm:grid-cols-3">
              <input type="text" data-testid="b2b-pl-sku-input" value={plSkuCode} onChange={(e) => setPlSkuCode(e.target.value.toUpperCase())} placeholder={myItems[0]?.skuCode || 'SKU Code'} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-base uppercase" />
              <input type="number" min={1} step="0.01" data-testid="b2b-pl-rate-input" value={plRate} onChange={(e) => setPlRate(Number(e.target.value) || 0)} placeholder="Rate ₹" className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base font-bold" />
              <input type="text" data-testid="b2b-pl-reason-input" value={plReason} onChange={(e) => setPlReason(e.target.value)} placeholder={b2bText(lang, 'Change reason', 'बदलाव का कारण')} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base" />
            </div>
            <button type="submit" data-testid="b2b-save-pl-btn" className="min-h-[48px] rounded-xl bg-indigo-700 px-5 py-2 font-extrabold text-white">
              {b2bText(lang, 'Save Versioned Price List', 'प्राइस लिस्ट सेव करें')}
            </button>
          </form>

          {myPriceLists.map((pl) => (
            <div key={pl.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{pl.name} (v{pl.version})</p>
                  <p className="text-[11px] text-slate-500">
                    {pl.scope} {pl.targetRetailerName ? `• ${pl.targetRetailerName}` : ''} • {Object.keys(pl.pricesBySkuCode).length} {b2bText(lang, 'SKUs', 'आइटम')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandedHistoryId((cur) => (cur === pl.id ? null : pl.id))}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1 font-bold text-slate-800"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, `Version History (${pl.versionHistory.length})`, `वर्ज़न इतिहास (${pl.versionHistory.length})`)}</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`b2b-delete-pl-${pl.id}`}
                    onClick={() => void handleDeletePriceList(pl)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 font-bold text-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Delete', 'हटाएँ')}</span>
                  </button>
                </div>
              </div>
              {expandedHistoryId === pl.id && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1 text-[11px]">
                  {pl.versionHistory.map((h) => (
                    <p key={h.version}>
                      <strong>v{h.version}</strong> ({h.changedAtIst.slice(0, 16).replace('T', ' ')} — {h.changedBy}): {h.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: SCHEMES & INTERACTIVE PROFITABILITY CALCULATOR */}
      {subTab === 'SCHEMES_CALC' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void handleSaveScheme(e)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Percent className="h-4 w-4 text-emerald-700" />
              <span>{b2bText(lang, 'Publish Trade Scheme (BOGO / Free Qty / Slab / Discount)', 'ट्रेड स्कीम प्रकाशित करें (BOGO / फ्री मात्रा / छूट)')}</span>
            </h4>
            <input type="text" data-testid="b2b-sch-name-input" value={schName} onChange={(e) => setSchName(e.target.value)} placeholder={b2bText(lang, 'Scheme name', 'स्कीम का नाम')} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            <div className="grid grid-cols-2 gap-2">
              <select value={schType} onChange={(e) => setSchType(e.target.value as B2bSchemeType)} className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base">
                <option value="BOGO_FREE_QTY">{b2bText(lang, 'Buy X Get Y Free', 'X खरीदें Y मुफ़्त')}</option>
                <option value="PERCENT_DISCOUNT">{b2bText(lang, 'Percent Discount %', 'प्रतिशत छूट %')}</option>
                <option value="VOLUME_SLAB">{b2bText(lang, 'Volume Slab', 'मात्रा स्लैब')}</option>
              </select>
              <input type="text" value={schSkuCode} onChange={(e) => setSchSkuCode(e.target.value.toUpperCase())} placeholder={myItems[0]?.skuCode || 'All SKUs'} className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-base uppercase" />
            </div>
            {schType === 'BOGO_FREE_QTY' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-slate-700">{b2bText(lang, 'Buy Qty', 'खरीद मात्रा')}</span>
                  <input type="number" min={1} value={schBuyQty} onChange={(e) => setSchBuyQty(Math.max(1, Number(e.target.value) || 10))} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-700">{b2bText(lang, 'Free Qty', 'मुफ़्त मात्रा')}</span>
                  <input type="number" min={1} value={schFreeQty} onChange={(e) => setSchFreeQty(Math.max(1, Number(e.target.value) || 1))} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
                </label>
              </div>
            )}
            {schType === 'PERCENT_DISCOUNT' && (
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{b2bText(lang, 'Discount %', 'छूट %')}</span>
                <input type="number" min={0.5} max={50} step="0.5" value={schDiscPct} onChange={(e) => setSchDiscPct(Number(e.target.value) || 5)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
              </label>
            )}
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">{b2bText(lang, 'Valid Until (IST)', 'अंतिम तिथि')}</span>
              <input type="date" value={schEndIso} onChange={(e) => setSchEndIso(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base" />
            </label>
            <button type="submit" data-testid="b2b-save-scheme-btn" className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white">
              {b2bText(lang, 'Publish Trade Scheme', 'ट्रेड स्कीम प्रकाशित करें')}
            </button>
          </form>

          {mySchemes.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
              <p className="font-extrabold text-slate-900">
                {b2bText(lang, `Active Trade Schemes (${mySchemes.length})`, `सक्रिय ट्रेड स्कीम (${mySchemes.length})`)}
              </p>
              {mySchemes.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2">
                  <div>
                    <p className="font-extrabold text-emerald-950">{s.name} ({s.type})</p>
                    <p className="text-[10px] text-slate-600">{s.startDateIso} → {s.endDateIso}</p>
                  </div>
                  <button
                    type="button"
                    data-testid={`b2b-delete-scheme-${s.id}`}
                    onClick={() => void handleDeleteScheme(s)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 font-bold text-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{b2bText(lang, 'Delete', 'हटाएँ')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Interactive Scheme Profitability Calculator */}
          <div data-testid="b2b-scheme-profitability-calc" className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/40 p-4 shadow-sm space-y-3">
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Calculator className="h-4 w-4 text-emerald-700" />
              <span>{b2bText(lang, 'Scheme Profitability Calculator', 'स्कीम मुनाफ़ा कैलकुलेटर')}</span>
            </h4>
            {myItems.length === 0 ? (
              <p className="rounded-xl bg-white p-3 text-slate-600">
                {b2bText(lang, 'Publish catalogue items first to simulate scheme profitability.', 'मुनाफ़ा गणना के लिए पहले कैटलॉग में प्रोडक्ट जोड़ें।')}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <select value={activeCalcItem?.skuCode ?? ''} onChange={(e) => setCalcSkuCode(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-base">
                    {myItems.map((i) => <option key={i.id} value={i.skuCode}>{i.name}</option>)}
                  </select>
                  <input type="number" min={1} data-testid="b2b-calc-qty-input" value={calcOrderQty} onChange={(e) => setCalcOrderQty(Math.max(1, Number(e.target.value) || 10))} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold" />
                </div>
                {calcPreview && (
                  <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-1.5 text-[11px]">
                    <p className="font-extrabold text-slate-900">
                      {calcPreview.orderQty} + {calcPreview.freeQty} {b2bText(lang, 'Free', 'मुफ़्त')} = <strong>{calcPreview.totalSaleableUnits} {b2bText(lang, 'Saleable Units', 'बिक्री योग्य यूनिट')}</strong>
                    </p>
                    <p>{b2bText(lang, 'Taxable Value / GST:', 'कर योग्य राशि / GST:')} <strong>{formatINR(calcPreview.taxableAmountINR)}</strong> + {formatINR(calcPreview.gstAmountINR)} ({calcPreview.gstRate}%)</p>
                    <p className="text-emerald-900 font-extrabold">
                      {b2bText(lang, 'Effective Unit Cost (incl. GST):', 'प्रति यूनिट असली लागत (GST सहित):')} {formatINR(calcPreview.effectiveUnitCostInclGstINR)} ({b2bText(lang, 'Savings:', 'बचत:')} {formatINR(calcPreview.retailerSavingsINR)})
                    </p>
                    <p>{b2bText(lang, 'Retailer Margin at MRP:', 'MRP पर रिटेलर मार्जिन:')} <strong>{calcPreview.retailerMarginAtMrpPercent}%</strong></p>
                    {typeof calcPreview.distributorGrossMarginINR === 'number' && (
                      <p className="text-indigo-900 font-bold">
                        {b2bText(lang, 'Distributor Gross Margin:', 'डिस्ट्रीब्यूटर ग्रॉस मार्जिन:')} {formatINR(calcPreview.distributorGrossMarginINR)} ({calcPreview.distributorGrossMarginPercent}%)
                      </p>
                    )}
                    <p className="text-[10px] text-slate-500">{calcPreview.gstTreatmentNote}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
