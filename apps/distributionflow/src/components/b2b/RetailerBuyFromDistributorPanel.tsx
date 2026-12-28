import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgePercent,
  Calculator,
  CheckCircle2,
  Package,
  Search,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  Truck
} from 'lucide-react';
import type {
  AppLanguage,
  B2bBusinessConnection,
  B2bCatalogItem,
  B2bCheckoutBatch,
  B2bDataMode,
  B2bPriceList,
  B2bRetailerOfferComparisonRow,
  B2bRepeatOrderPriceAlert,
  B2bSharedOrder,
  B2bTradeScheme,
  PaymentMode,
  UserProfile
} from '../../types/domain';
import {
  b2bText,
  listConnectionsForTenant,
  loadLocalB2bConnectionsStore
} from '../../lib/b2bCommerceConnectionsEngine';
import {
  compareConnectedDistributorOffersForRetailer,
  loadLocalB2bCatalogStore
} from '../../lib/b2bCatalogPricingEngine';
import { formatINR } from '../../lib/indianFormat';
import { getIstDateTimeIso } from '../../lib/istDate';
import {
  loadLocalB2bOrdersStore,
  prepareRepeatB2bOrderWithPriceCheck,
  saveLocalB2bOrdersStore,
  type B2bOrderCartLineInput
} from '../../lib/b2bOrdersFulfilmentEngine';
import { RetailerB2bOrdersPanel } from './RetailerB2bOrdersPanel';
import { B2bInvoicingReconciliationPanel } from './B2bInvoicingReconciliationPanel';
import { B2bClaimsAndBiPanel } from './B2bClaimsAndBiPanel';
import { B2bDemoNetworkSandboxPanel } from './B2bDemoNetworkSandboxPanel';
import type { B2bCloudBannerState } from '../../lib/b2bConcurrencyControlEngine';
import { executeStrictB2bCloudWrite } from '../../lib/b2bLiveCommitGuard';
import { B2bCloudSyncStatusBanner } from './B2bCloudSyncStatusBanner';
import { B2bMarketplaceDocsPanel } from './B2bMarketplaceDocsPanel';
import { B2bCheckoutBatchSummaryCard } from './B2bCheckoutBatchSummaryCard';
import {
  cancelCheckoutBatchEntry,
  clearActiveB2bCheckoutBatch,
  executeDemoB2bCheckoutBatchSync,
  executeDurableB2bCheckoutBatch,
  loadActiveB2bCheckoutBatch,
  prepareOrResumeB2bCheckoutBatch,
  type B2bCheckoutCloudSubmitResult
} from '../../lib/b2bCheckoutBatchEngine';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  demoMode?: boolean;
  initialSubView?: 'BROWSE' | 'MY_ORDERS' | 'FINANCE' | 'CLAIMS_BI' | 'DEMO_NET';
  connectionsOverride?: readonly B2bBusinessConnection[];
  catalogItemsOverride?: readonly B2bCatalogItem[];
  priceListsOverride?: readonly B2bPriceList[];
  schemesOverride?: readonly B2bTradeScheme[];
  onOpenConnections?: () => void;
  onSelectOfferForOrder?: (offer: B2bRetailerOfferComparisonRow) => void;
  submitOrderToCloudOverride?: (order: B2bSharedOrder) => Promise<B2bCheckoutCloudSubmitResult>;
  onNotify?: (msg: string) => void;
}

export const RetailerBuyFromDistributorPanel: React.FC<Props> = ({
  user,
  lang,
  demoMode = false,
  initialSubView = 'BROWSE',
  connectionsOverride,
  catalogItemsOverride,
  priceListsOverride,
  schemesOverride,
  onOpenConnections,
  onSelectOfferForOrder,
  submitOrderToCloudOverride,
  onNotify
}) => {
  const [activeSubView, setActiveSubView] = useState<'BROWSE' | 'MY_ORDERS' | 'FINANCE' | 'CLAIMS_BI' | 'DEMO_NET'>(initialSubView);
  useEffect(() => { setActiveSubView(initialSubView); }, [initialSubView]);
  const [cartsByDist, setCartsByDist] = useState<Record<string, B2bOrderCartLineInput[]>>(() => {
    const mode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
    const loaded = loadActiveB2bCheckoutBatch(mode, user.tenantId);
    if (!loaded || loaded.overallStatus === 'COMPLETED_ALL' || loaded.overallStatus === 'CANCELLED') return {};
    const restored: Record<string, B2bOrderCartLineInput[]> = {};
    for (const entry of loaded.entries) {
      if (entry.status !== 'CONFIRMED' && entry.status !== 'CANCELLED' && entry.itemsSnapshot.length > 0) {
        restored[entry.distributorTenantId] = entry.itemsSnapshot;
      }
    }
    return restored;
  });
  const cartEntries = useMemo(
    () => Object.entries(cartsByDist).filter(([, lines]) => lines.length > 0),
    [cartsByDist]
  );
  const totalCartItemsCount = useMemo(
    () => cartEntries.reduce((sum, [, lines]) => sum + lines.length, 0),
    [cartEntries]
  );
  const [visibleOfferGroupsLimit, setVisibleOfferGroupsLimit] = useState<number>(24);

  const [cartPayMode, setCartPayMode] = useState<PaymentMode>('UPI');
  const [cartIsCredit, setCartIsCredit] = useState<boolean>(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [submittingCheckout, setSubmittingCheckout] = useState<boolean>(false);
  const [activeCheckoutBatch, setActiveCheckoutBatch] = useState<B2bCheckoutBatch | null>(() => {
    const mode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
    const loaded = loadActiveB2bCheckoutBatch(mode, user.tenantId);
    if (!loaded || loaded.overallStatus === 'COMPLETED_ALL' || loaded.overallStatus === 'CANCELLED') return null;
    return loaded;
  });
  const [repeatAlerts, setRepeatAlerts] = useState<B2bRepeatOrderPriceAlert[]>([]);
  const [orders, setOrders] = useState<B2bSharedOrder[]>(() =>
    loadLocalB2bOrdersStore(demoMode ? 'DEMO_SANDBOX' : 'LIVE').orders
  );
  const [cloudConnections, setCloudConnections] = useState<B2bBusinessConnection[]>([]);
  const [cloudCatalog, setCloudCatalog] = useState<B2bCatalogItem[]>([]);
  const [cloudPriceLists, setCloudPriceLists] = useState<B2bPriceList[]>([]);
  const [cloudSchemes, setCloudSchemes] = useState<B2bTradeScheme[]>([]);
  const [retryCloudAction, setRetryCloudAction] = useState<(() => void) | null>(null);
  const [cloudBanner, setCloudBanner] = useState<B2bCloudBannerState>(() => ({ status: demoMode ? 'DEMO_SANDBOX' : 'IDLE', messageEn: demoMode ? 'Practice catalog isolated from LIVE.' : 'Connected to live B2B cloud.', messageHinglish: demoMode ? 'अभ्यास कैटलॉग असली लाइव डेटा से अलग है।' : 'लाइव B2B क्लाउड से जुड़ा है।' }));
  const dataMode: B2bDataMode = demoMode ? 'DEMO_SANDBOX' : 'LIVE';
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [onlyNewLaunches, setOnlyNewLaunches] = useState(false);
  const [onlyWithSchemes, setOnlyWithSchemes] = useState(false);
  const [compareQty, setCompareQty] = useState<number>(10);
  const [compareBarcode, setCompareBarcode] = useState<string | null>(null);

  useEffect(() => {
    if (dataMode !== 'LIVE' || connectionsOverride) return;
    let active = true;
    const unsubs: Array<() => void> = [];
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      const onSyncErr = (err: Error) =>
        setCloudBanner((prev) => ({
          ...prev,
          status: 'SYNC_FAILED',
          isStale: true,
          messageEn: `Marketplace sync error: ${err.message}`,
          messageHinglish: `मार्केटप्लेस सिंक त्रुटि: ${err.message}`
        }));
      unsubs.push(
        mod.subscribeB2bConnectionsForTenant(user.tenantId, 'RETAILER', (rows) => {
          setCloudConnections(rows);
          setCloudBanner({
            status: 'CLOUD_SYNCHRONISED',
            isStale: false,
            lastConfirmedAtIst: getIstDateTimeIso(),
            messageEn: `${rows.length} connected distributor(s) synced.`,
            messageHinglish: `${rows.length} जुड़े डिस्ट्रीब्यूटर सिंक हुए।`
          });
        }, onSyncErr),
        mod.subscribeB2bOrdersForTenant(user.tenantId, 'RETAILER', setOrders, onSyncErr)
      );
    });
    return () => { active = false; unsubs.forEach((u) => u()); };
  }, [dataMode, user.tenantId, connectionsOverride]);

  const connections = useMemo(() => {
    const local = loadLocalB2bConnectionsStore(dataMode).connections;
    const merged = connectionsOverride ?? (cloudConnections.length > 0 ? cloudConnections : local);
    return listConnectionsForTenant(merged, user.tenantId, 'RETAILER').filter((c) => c.status === 'ACTIVE');
  }, [connectionsOverride, cloudConnections, dataMode, user.tenantId]);

  const cartDistributorSummaries = useMemo(() => {
    return cartEntries.map(([distId, lines]) => {
      const conn = connections.find((c) => c.distributorTenantId === distId);
      const subtotal = lines.reduce((sum, cl) => sum + cl.catalogItem.baseSellingPrice * cl.qty, 0);
      const estTax = lines.reduce(
        (sum, cl) => sum + (cl.catalogItem.baseSellingPrice * cl.qty * (cl.catalogItem.gstRate || 0)) / 100,
        0
      );
      const deliveryCharge = 0;
      const estimatedTotal = Math.round((subtotal + estTax + deliveryCharge) * 100) / 100;
      const minOrder = conn?.terms.minOrderValueINR ?? 0;
      const belowMinOrder = minOrder > 0 && estimatedTotal < minOrder;
      return {
        distId,
        conn,
        lines,
        subtotal: Math.round(subtotal * 100) / 100,
        estTax: Math.round(estTax * 100) / 100,
        deliveryCharge,
        estimatedTotal,
        minOrder,
        belowMinOrder,
        paymentTermsDays: conn?.terms.paymentTermsDays ?? 0,
        creditLimitINR: conn?.terms.creditLimitINR ?? 0,
        expectedDeliveryNote: conn?.terms.deliveryScheduleNote
          || (conn?.terms.deliveryTerritory
            ? `Territory: ${conn.terms.deliveryTerritory} (1–2 days)`
            : 'Standard Dispatch (1–2 days)')
      };
    });
  }, [cartEntries, connections]);

  const combinedCartGrandTotalINR = useMemo(
    () => Math.round(cartDistributorSummaries.reduce((sum, g) => sum + g.estimatedTotal, 0) * 100) / 100,
    [cartDistributorSummaries]
  );

  const connectedDistIdsKey = useMemo(() => connections.map((c) => c.distributorTenantId).sort().join(','), [connections]);
  useEffect(() => {
    if (dataMode !== 'LIVE' || catalogItemsOverride || !connectedDistIdsKey) return;
    const distIds = connectedDistIdsKey.split(',').filter(Boolean);
    let active = true;
    const unsubs: Array<() => void> = [];
    void import('../../lib/storageB2bCommerceService').then((mod) => {
      if (!active) return;
      const onCatErr = (err: Error) =>
        setCloudBanner((prev) => ({
          ...prev,
          status: 'SYNC_FAILED',
          isStale: true,
          messageEn: `Catalogue sync failed: ${err.message}`,
          messageHinglish: `सामान व रेट सिंक विफल: ${err.message}`
        }));
      unsubs.push(
        mod.subscribeB2bCatalogForDistributors(distIds, user.tenantId, (rows) => {
          setCloudCatalog(rows);
          setCloudBanner({
            status: 'CLOUD_SYNCHRONISED',
            isStale: false,
            lastConfirmedAtIst: getIstDateTimeIso(),
            messageEn: `${rows.length} live product(s) synced.`,
            messageHinglish: `${rows.length} लाइव प्रोडक्ट सिंक हुए।`
          });
        }, onCatErr),
        mod.subscribeB2bPriceListsForDistributors(distIds, user.tenantId, setCloudPriceLists, onCatErr),
        mod.subscribeB2bSchemesForDistributors(distIds, user.tenantId, setCloudSchemes, onCatErr)
      );
    });
    return () => { active = false; unsubs.forEach((u) => u()); };
  }, [dataMode, connectedDistIdsKey, user.tenantId, catalogItemsOverride]);

  const catalogStore = useMemo(() => loadLocalB2bCatalogStore(dataMode), [dataMode]);
  const catalogItems = catalogItemsOverride ?? (cloudCatalog.length > 0 ? cloudCatalog : catalogStore.catalogItems);
  const priceLists = priceListsOverride ?? (cloudPriceLists.length > 0 ? cloudPriceLists : catalogStore.priceLists);
  const schemes = schemesOverride ?? (cloudSchemes.length > 0 ? cloudSchemes : catalogStore.schemes);

  const offers = useMemo(
    () =>
      compareConnectedDistributorOffersForRetailer({
        retailerTenantId: user.tenantId,
        connections,
        catalogItems,
        priceLists,
        schemes,
        searchQuery,
        categoryFilter,
        onlyNewLaunches,
        onlyWithSchemes,
        compareQty
      }),
    [user.tenantId, connections, catalogItems, priceLists, schemes, searchQuery, categoryFilter, onlyNewLaunches, onlyWithSchemes, compareQty]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const o of offers) set.add(o.catalogItem.category);
    return ['ALL', ...Array.from(set).sort()];
  }, [offers]);

  const offersByBarcode = useMemo(() => {
    const map = new Map<string, B2bRetailerOfferComparisonRow[]>();
    for (const o of offers) {
      const k = (o.catalogItem.barcode || o.catalogItem.skuCode).toUpperCase();
      map.set(k, [...(map.get(k) ?? []), o]);
    }
    return map;
  }, [offers]);

  const comparisonRows = compareBarcode ? (offersByBarcode.get(compareBarcode) ?? []) : [];


  const myOrders = useMemo(
    () => orders.filter((o) => o.retailerTenantId === user.tenantId),
    [orders, user.tenantId]
  );

  const persistOrder = async (nextOrder: B2bSharedOrder, alreadyCloudSynced = false) => {
    if (dataMode === 'LIVE' && !alreadyCloudSynced) {
      const prevOrd = orders.find((o) => o.id === nextOrder.id);
      const cloudRes = await executeStrictB2bCloudWrite({
        dataMode,
        actionLabelEn: `Order Update (${nextOrder.retailerPoNumber})`,
        actionLabelHinglish: `ऑर्डर अपडेट (${nextOrder.retailerPoNumber})`,
        onBannerChange: setCloudBanner,
        onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
        retryCallback: () => { void persistOrder(nextOrder, false); },
        runCloudWrite: async () =>
          (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(nextOrder, {
            expectedVersion: prevOrd?.version
          })
      });
      if (!cloudRes.ok) {
        onNotify?.(cloudRes.error);
        return false;
      }
    }
    const nextList = [nextOrder, ...orders.filter((o) => o.id !== nextOrder.id)];
    setOrders(nextList);
    saveLocalB2bOrdersStore(dataMode, { orders: nextList });
    return true;
  };

  const handleSetCartLineQty = (distId: string, skuCode: string, nextQty: number) => {
    setCartError(null);
    const cleanQty = Math.max(0, Math.round(nextQty || 0));
    setCartsByDist((prev) => {
      const existing = prev[distId] ?? [];
      const nextLines =
        cleanQty <= 0
          ? existing.filter((c) => c.catalogItem.skuCode !== skuCode)
          : existing.map((c) => (c.catalogItem.skuCode === skuCode ? { ...c, qty: cleanQty } : c));
      const copy = { ...prev };
      if (nextLines.length === 0) delete copy[distId];
      else copy[distId] = nextLines;
      return copy;
    });
  };

  const handleAddOfferToCart = (offer: B2bRetailerOfferComparisonRow) => {
    setCartError(null);
    const fullCatItem = catalogItems.find((i) => i.id === offer.catalogItem.id) ?? ({ ...offer.catalogItem } as B2bCatalogItem);
    const addQty = Math.max(fullCatItem.moq || 1, Math.round(compareQty / (fullCatItem.orderMultiple || 1)) * (fullCatItem.orderMultiple || 1));
    setCartsByDist((prev) => {
      const existing = prev[offer.distributorTenantId] ?? [];
      const idx = existing.findIndex((c) => c.catalogItem.skuCode === fullCatItem.skuCode);
      const nextDistLines =
        idx >= 0
          ? existing.map((c, i) => (i === idx ? { ...c, qty: c.qty + (fullCatItem.orderMultiple || 1) } : c))
          : [...existing, { catalogItem: fullCatItem, qty: addQty, scheme: offer.appliedScheme ?? null }];
      return { ...prev, [offer.distributorTenantId]: nextDistLines };
    });
    onSelectOfferForOrder?.(offer);
    onNotify?.(
      b2bText(
        lang,
        `Added ${fullCatItem.name} (${addQty}) from ${offer.distributorBusinessName} to Marketplace cart.`,
        `${offer.distributorBusinessName} का ${fullCatItem.name} (${addQty}) मार्केटप्लेस कार्ट में जुड़ा।`
      )
    );
  };

  const applyCheckoutBatchOutcome = (execRes: {
    batch: B2bCheckoutBatch;
    confirmedOrders: B2bSharedOrder[];
    confirmedDistributorIds: string[];
    unresolvedDistributorIds: string[];
  }) => {
      setActiveCheckoutBatch(execRes.batch);

      if (execRes.confirmedOrders.length > 0) {
        const mergedOrders = [...orders];
        for (const co of execRes.confirmedOrders) {
          const idx = mergedOrders.findIndex((o) => o.id === co.id);
          if (idx >= 0) mergedOrders[idx] = co;
          else mergedOrders.unshift(co);
        }
        setOrders(mergedOrders);
        saveLocalB2bOrdersStore(dataMode, { orders: mergedOrders });
      }

      // CRITICAL: Remove ONLY CONFIRMED distributors from cart; preserve unresolved/failed distributors!
      if (execRes.confirmedDistributorIds.length > 0) {
        setCartsByDist((prev) => {
          const next = { ...prev };
          for (const did of execRes.confirmedDistributorIds) delete next[did];
          return next;
        });
      }

      if (execRes.batch.overallStatus === 'COMPLETED_ALL') {
        setRepeatAlerts([]);
        const confirmedRefs = execRes.batch.entries
          .filter((e) => e.status === 'CONFIRMED')
          .map((e) => e.retailerPoNumber);
        if (dataMode === 'DEMO_SANDBOX') {
          setCloudBanner({
            status: 'DEMO_SANDBOX',
            messageEn: `Confirmed ${confirmedRefs.length} Demo Sandbox order(s).`,
            messageHinglish: `${confirmedRefs.length} डेमो सैंडबॉक्स ऑर्डर सेव हुए।`
          });
        }
        onNotify?.(
          b2bText(
            lang,
            `All ${confirmedRefs.length} distributor order(s) confirmed (${execRes.batch.batchRef}): ${confirmedRefs.join(', ')}.`,
            `सभी ${confirmedRefs.length} डिस्ट्रीब्यूटर ऑर्डर कन्फ़र्म हुए (${execRes.batch.batchRef}): ${confirmedRefs.join(', ')}।`
          )
        );
      } else {
        const failedNames = execRes.batch.entries
          .filter((e) => e.status === 'FAILED_RETRYABLE' || e.status === 'FAILED_FINAL')
          .map((e) => e.distributorBusinessName);
        setCartError(
          b2bText(
            lang,
            `Partial checkout (${execRes.batch.batchRef}): ${execRes.confirmedDistributorIds.length} confirmed, ${failedNames.length} failed (${failedNames.join(', ')}). Retry only the failed order(s) below — confirmed orders will NOT be duplicated.`,
            `आंशिक चेकआउट (${execRes.batch.batchRef}): ${execRes.confirmedDistributorIds.length} कन्फ़र्म, ${failedNames.length} विफल (${failedNames.join(', ')})। नीचे केवल विफल ऑर्डर फिर भेजें — कन्फ़र्म ऑर्डर दोबारा नहीं बनेंगे।`
          )
        );
      }
  };

  const executeCheckoutBatchRun = async (batchToRun: B2bCheckoutBatch, onlyDistributorId?: string) => {
    if (submittingCheckout) return;
    setCartError(null);
    if (dataMode === 'DEMO_SANDBOX') {
      const syncRes = executeDemoB2bCheckoutBatchSync({
        batch: batchToRun,
        connections,
        priceLists,
        existingOrders: orders,
        createdByUid: user.uid,
        createdByName: user.displayName,
        onlyDistributorId
      });
      applyCheckoutBatchOutcome(syncRes);
      return;
    }
    setSubmittingCheckout(true);
    try {
      const execRes = await executeDurableB2bCheckoutBatch({
        batch: batchToRun,
        connections,
        priceLists,
        existingOrders: orders,
        createdByUid: user.uid,
        createdByName: user.displayName,
        onlyDistributorId,
        onProgress: (snap) => setActiveCheckoutBatch(snap),
        submitOrderToCloud: async (orderToSave) => {
          if (submitOrderToCloudOverride) {
            return submitOrderToCloudOverride(orderToSave);
          }
          const cloudRes = await executeStrictB2bCloudWrite({
            dataMode,
            actionLabelEn: `B2B Order ${orderToSave.retailerPoNumber}`,
            actionLabelHinglish: `B2B ऑर्डर ${orderToSave.retailerPoNumber}`,
            onBannerChange: setCloudBanner,
            onRegisterRetry: (fn) => setRetryCloudAction(() => fn),
            retryCallback: () => { void handleRetryCheckoutBatch(orderToSave.distributorTenantId); },
            runCloudWrite: async () =>
              (await import('../../lib/storageB2bCommerceService')).saveB2bOrderInFirestore(orderToSave, { isCreate: true })
          });
          return cloudRes.ok
            ? { ok: true, duplicateAlreadyProcessed: cloudRes.duplicateAlreadyProcessed }
            : { ok: false, error: cloudRes.error };
        }
      });
      applyCheckoutBatchOutcome(execRes);
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handlePlaceB2bOrder = async (onlyDistributorId?: string) => {
    if (submittingCheckout) return;
    setCartError(null);
    const targetEntries = onlyDistributorId
      ? cartEntries.filter(([distId]) => distId === onlyDistributorId)
      : cartEntries;
    if (targetEntries.length === 0) return;

    const targetGroups = targetEntries
      .map(([distId, lines]) => {
        const conn = connections.find((c) => c.distributorTenantId === distId);
        if (!conn || lines.length === 0) return null;
        const effectivePayMode =
          conn.terms.allowedPaymentModes?.includes(cartPayMode)
            ? cartPayMode
            : (conn.terms.allowedPaymentModes?.[0] ?? cartPayMode);
        return { connection: conn, items: lines, paymentMode: effectivePayMode, isCreditOrder: cartIsCredit };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);

    if (targetGroups.length === 0) return;

    const batch = prepareOrResumeB2bCheckoutBatch({
      retailerTenantId: user.tenantId,
      dataMode,
      targetGroups,
      existingBatch: activeCheckoutBatch
    });
    setActiveCheckoutBatch(batch);
    await executeCheckoutBatchRun(batch, onlyDistributorId);
  };

  const handleRetryCheckoutBatch = async (onlyDistributorId?: string) => {
    if (!activeCheckoutBatch || submittingCheckout) return;
    await executeCheckoutBatchRun(activeCheckoutBatch, onlyDistributorId);
  };

  const handleRepeatOrder = (prevOrd: B2bSharedOrder) => {
    const prep = prepareRepeatB2bOrderWithPriceCheck({
      previousOrder: prevOrd,
      currentCatalogItems: catalogItems,
      currentPriceLists: priceLists,
      currentSchemes: schemes
    });
    setCartsByDist((prev) => ({ ...prev, [prevOrd.distributorTenantId]: prep.cartLines }));
    setRepeatAlerts(prep.priceAlerts);
    setActiveSubView('BROWSE');
    onNotify?.(
      prep.priceAlerts.length > 0
        ? b2bText(lang, `Loaded Repeat Order — ${prep.priceAlerts.length} price/scheme change(s) detected before confirmation.`, `रिपीट ऑर्डर लोड हुआ — पुष्टि से पहले ${prep.priceAlerts.length} दाम/स्कीम बदलाव देखें।`)
        : b2bText(lang, 'Loaded 1-Tap Repeat Order into cart with unchanged prices.', '1-टैप रिपीट ऑर्डर बिना दाम बदलाव के कार्ट में लोड हुआ।')
    );
  };

  return (
    <div data-testid="b2b-retailer-buy-panel" className="space-y-4 text-xs">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4 shadow-sm">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {b2bText(lang, 'Buy from Connected Distributors — Compare Prices & Schemes', 'जुड़े डिस्ट्रीब्यूटर से खरीदें — दाम और स्कीम तुलना करें')}
            </h3>
            <p className="text-[11px] font-semibold text-slate-700">
              {b2bText(
                lang,
                `${connections.length} connected distributor(s) • Compare effective per-unit cost after schemes & GST`,
                `${connections.length} जुड़े डिस्ट्रीब्यूटर • स्कीम व GST के बाद असली प्रति-यूनिट दाम तुलना करें`
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="b2b-ret-tab-BROWSE"
            onClick={() => setActiveSubView('BROWSE')}
            className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-extrabold ${
              activeSubView === 'BROWSE' ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {b2bText(lang, `Browse & Cart (${totalCartItemsCount})`, `खरीदारी व कार्ट (${totalCartItemsCount})`)}
          </button>
          <button
            type="button"
            data-testid="b2b-ret-tab-MY_ORDERS"
            onClick={() => setActiveSubView('MY_ORDERS')}
            className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-extrabold ${
              activeSubView === 'MY_ORDERS' ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {b2bText(lang, `My B2B Orders (${myOrders.length})`, `मेरे B2B ऑर्डर (${myOrders.length})`)}
          </button>
          <button
            type="button"
            data-testid="b2b-ret-tab-FINANCE"
            onClick={() => setActiveSubView('FINANCE')}
            className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-extrabold ${
              activeSubView === 'FINANCE' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {b2bText(lang, 'Invoices & Recon', 'इनवॉइस व मिलान')}
          </button>
          <button
            type="button"
            data-testid="b2b-ret-tab-CLAIMS_BI"
            onClick={() => setActiveSubView('CLAIMS_BI')}
            className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-extrabold ${
              activeSubView === 'CLAIMS_BI' ? 'border-rose-700 bg-rose-700 text-white' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {b2bText(lang, 'Claims & Alerts', 'क्लेम व अलर्ट')}
          </button>
          <button
            type="button"
            data-testid="b2b-ret-tab-DEMO_NET"
            onClick={() => setActiveSubView('DEMO_NET')}
            className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-extrabold ${
              activeSubView === 'DEMO_NET' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            {b2bText(lang, 'B2B Demo (3D×5R)', 'B2B डेमो (3×5)')}
          </button>
          {onOpenConnections && (
            <button
              type="button"
              data-testid="b2b-open-connections-btn"
              onClick={onOpenConnections}
              className="min-h-[44px] rounded-xl border border-indigo-300 bg-white px-3.5 py-2 font-extrabold text-indigo-900"
            >
              {b2bText(lang, 'Manage Distributors', 'डिस्ट्रीब्यूटर जोड़ें')}
            </button>
          )}
        </div>
      </div>

      <B2bCloudSyncStatusBanner dataMode={dataMode} syncState={cloudBanner} lang={lang} onRetry={retryCloudAction ?? undefined} />

      {activeSubView === 'DEMO_NET' ? (
        <B2bDemoNetworkSandboxPanel lang={lang} onNotify={(m) => onNotify?.(m)} />
      ) : activeSubView === 'CLAIMS_BI' ? (
        <B2bClaimsAndBiPanel
          role="RETAILER"
          user={user}
          lang={lang}
          demoMode={demoMode}
          ordersOverride={myOrders}
          onNotify={(m) => onNotify?.(m)}
        />
      ) : activeSubView === 'FINANCE' ? (
        <B2bInvoicingReconciliationPanel
          role="RETAILER"
          user={user}
          lang={lang}
          demoMode={demoMode}
          ordersOverride={myOrders}
          onOrderUpdated={(u, alreadySynced) => persistOrder(u, alreadySynced)}
          onNotify={(m) => onNotify?.(m)}
        />
      ) : activeSubView === 'MY_ORDERS' ? (
        <RetailerB2bOrdersPanel
          user={user}
          lang={lang}
          orders={myOrders}
          onOrderUpdated={(u) => persistOrder(u)}
          onRepeatOrder={handleRepeatOrder}
          onNotify={(m) => onNotify?.(m)}
        />
      ) : (
        <>
      {repeatAlerts.length > 0 && (
        <div data-testid="b2b-repeat-price-alerts" className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 space-y-1 text-amber-950">
          <p className="font-extrabold">
            {b2bText(lang, 'Price Protection Alert — Rate Changed Since Last Order:', 'दाम बदलाव सूचना — पिछले ऑर्डर के बाद रेट बदला है:')}
          </p>
          {repeatAlerts.map((a) => (
            <p key={a.skuCode} className="text-[11px] font-bold">
              {a.skuName}: {formatINR(a.previousUnitPriceINR)} → {formatINR(a.currentUnitPriceINR)} ({a.deltaINR >= 0 ? '+' : ''}{a.deltaINR.toFixed(2)})
            </p>
          ))}
        </div>
      )}

      {cartError && (
        <p role="alert" data-testid="b2b-cart-error" className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 font-bold text-rose-900">
          {cartError}
        </p>
      )}

      <B2bMarketplaceDocsPanel
        role="RETAILER"
        user={user}
        connections={connections}
        lang={lang}
        demoMode={demoMode}
        onNotify={onNotify}
      />

      {activeCheckoutBatch && (
        <B2bCheckoutBatchSummaryCard
          batch={activeCheckoutBatch}
          lang={lang}
          submitting={submittingCheckout}
          onRetryAllFailed={() => void handleRetryCheckoutBatch()}
          onRetryOne={(distId) => void handleRetryCheckoutBatch(distId)}
          onCancelEntry={(distId) => {
            const nextBatch = cancelCheckoutBatchEntry(activeCheckoutBatch, distId);
            setActiveCheckoutBatch(nextBatch);
            setCartsByDist((prev) => {
              const copy = { ...prev };
              delete copy[distId];
              return copy;
            });
          }}
          onDismissCompleted={() => {
            clearActiveB2bCheckoutBatch(dataMode, user.tenantId);
            setActiveCheckoutBatch(null);
            setActiveSubView('MY_ORDERS');
          }}
        />
      )}

      {totalCartItemsCount > 0 && (
        <div data-testid="b2b-retailer-cart-card" className="rounded-2xl border-2 border-indigo-300 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-950">
              <ShoppingCart className="h-4 w-4 text-indigo-700" />
              <span>
                {b2bText(
                  lang,
                  `Multi-Distributor Marketplace Cart (${totalCartItemsCount} item(s) across ${cartEntries.length} distributor(s))`,
                  `मल्टी-डिस्ट्रीब्यूटर कार्ट (${cartEntries.length} डिस्ट्रीब्यूटर • ${totalCartItemsCount} आइटम)`
                )}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 font-bold">
                <input type="checkbox" checked={cartIsCredit} onChange={(e) => setCartIsCredit(e.target.checked)} className="h-4 w-4 accent-indigo-700" />
                <span>{b2bText(lang, 'Use Credit Terms', 'क्रेडिट अवधि चुनें')}</span>
              </label>
              <select value={cartPayMode} onChange={(e) => setCartPayMode(e.target.value as PaymentMode)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5 text-base font-bold">
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">NEFT / IMPS</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
          </div>

          {cartDistributorSummaries.length > 1 && (
            <div data-testid="b2b-multi-dist-split-notice" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950">
              {b2bText(
                lang,
                `One checkout creates ${cartDistributorSummaries.length} separate distributor orders with separate GST invoices and separate payment obligations.`,
                `एक बार ऑर्डर करने से ${cartDistributorSummaries.length} डिस्ट्रीब्यूटर के अलग-अलग ऑर्डर, अलग GST बिल और अलग भुगतान बनेंगे।`
              )}
            </div>
          )}

          <div className="space-y-3">
            {cartDistributorSummaries.map((grp) => (
              <div key={grp.distId} data-testid={`b2b-cart-group-${grp.distId}`} className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-extrabold text-indigo-950">{grp.conn?.distributorBusinessName || grp.distId}</p>
                    <p className="text-[11px] font-semibold text-indigo-800">
                      {b2bText(
                        lang,
                        `Payment Terms: Net ${grp.paymentTermsDays} days • Credit Limit ${formatINR(grp.creditLimitINR)} • Min Order ${formatINR(grp.minOrder)}`,
                        `भुगतान शर्तें: ${grp.paymentTermsDays} दिन • क्रेडिट सीमा ${formatINR(grp.creditLimitINR)} • न्यूनतम ऑर्डर ${formatINR(grp.minOrder)}`
                      )}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      {b2bText(
                        lang,
                        `Delivery: ${grp.expectedDeliveryNote} • Delivery Charge: ${grp.deliveryCharge === 0 ? 'Free' : formatINR(grp.deliveryCharge)}`,
                        `डिलीवरी: ${grp.expectedDeliveryNote} • डिलीवरी शुल्क: ${grp.deliveryCharge === 0 ? 'मुफ़्त' : formatINR(grp.deliveryCharge)}`
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <p data-testid={`b2b-cart-dist-total-${grp.distId}`} className="text-sm font-black text-emerald-800">
                      {formatINR(grp.estimatedTotal)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {b2bText(lang, `Base ${formatINR(grp.subtotal)} + GST ${formatINR(grp.estTax)}`, `माल ${formatINR(grp.subtotal)} + GST ${formatINR(grp.estTax)}`)}
                    </p>
                  </div>
                </div>
                {grp.belowMinOrder && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-900">
                    {b2bText(
                      lang,
                      `Minimum order is ${formatINR(grp.minOrder)} — add ${formatINR(grp.minOrder - grp.estimatedTotal)} more for this distributor.`,
                      `न्यूनतम ऑर्डर ${formatINR(grp.minOrder)} है — ${formatINR(grp.minOrder - grp.estimatedTotal)} का सामान और जोड़ें।`
                    )}
                  </p>
                )}
                <div className="space-y-1.5">
                  {grp.lines.map((cl, idx) => (
                    <div key={`${grp.distId}-${cl.catalogItem.skuCode}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2">
                      <span className="font-bold text-slate-900">
                        {cl.catalogItem.name} ({formatINR(cl.catalogItem.baseSellingPrice * cl.qty)})
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`b2b-cart-dec-${cl.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(grp.distId, cl.catalogItem.skuCode, cl.qty - (cl.catalogItem.orderMultiple || 1))}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 font-black text-slate-800"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          data-testid={`b2b-cart-qty-${cl.catalogItem.skuCode}`}
                          value={cl.qty}
                          onChange={(e) => handleSetCartLineQty(grp.distId, cl.catalogItem.skuCode, Number(e.target.value))}
                          className="h-9 w-16 rounded-lg border border-slate-300 text-center font-extrabold text-slate-900"
                        />
                        <button
                          type="button"
                          data-testid={`b2b-cart-inc-${cl.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(grp.distId, cl.catalogItem.skuCode, cl.qty + (cl.catalogItem.orderMultiple || 1))}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-600 bg-emerald-600 font-black text-white"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          aria-label="Remove"
                          data-testid={`b2b-cart-del-${cl.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(grp.distId, cl.catalogItem.skuCode, 0)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {cartDistributorSummaries.length > 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid={`b2b-place-order-dist-${grp.distId}`}
                      disabled={submittingCheckout}
                      onClick={() => void handlePlaceB2bOrder(grp.distId)}
                      className="min-h-[38px] rounded-xl bg-indigo-700 px-3 py-1 font-extrabold text-white"
                    >
                      {b2bText(lang, 'Place Only This Distributor Order', 'सिर्फ़ इनका ऑर्डर भेजें')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div data-testid="b2b-cart-obligations-summary" className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-extrabold text-emerald-950">
              <span>{b2bText(lang, 'Combined Checkout Total (Estimated incl. GST)', 'कुल अनुमानित राशि (GST सहित)')}</span>
              <span className="text-base">{formatINR(combinedCartGrandTotalINR)}</span>
            </div>
            <p className="text-[10px] font-semibold text-emerald-900">
              {cartDistributorSummaries
                .map((g) => `${g.conn?.distributorBusinessName || g.distId}: ${formatINR(g.estimatedTotal)} (Net ${g.paymentTermsDays}d)`)
                .join(' • ')}
            </p>
          </div>

          <button
            type="button"
            data-testid="b2b-place-order-btn"
            onClick={() => void handlePlaceB2bOrder()}
            className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800"
          >
            {cartEntries.length > 1
              ? b2bText(lang, `Place All ${cartEntries.length} Distributor Orders Simultaneously`, `सभी ${cartEntries.length} डिस्ट्रीब्यूटर को एक साथ ऑर्डर भेजें`)
              : b2bText(lang, 'Place B2B Order Now', 'अभी B2B ऑर्डर भेजें')}
          </button>
        </div>
      )}

      {/* Search, Quantity & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5">
        <div className="grid gap-2 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              data-testid="b2b-buy-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={b2bText(lang, 'Search product, brand, barcode or distributor...', 'प्रोडक्ट, ब्रांड, बारकोड या डिस्ट्रीब्यूटर खोजें...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-base"
            />
          </div>
          <select
            data-testid="b2b-buy-category-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? b2bText(lang, 'All Categories', 'सभी श्रेणियाँ') : cat}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3">
            <span className="font-bold text-slate-700">{b2bText(lang, 'Qty:', 'मात्रा:')}</span>
            <input
              type="number"
              min={1}
              data-testid="b2b-compare-qty-input"
              value={compareQty}
              onChange={(e) => setCompareQty(Math.max(1, Number(e.target.value) || 10))}
              className="min-h-[40px] w-full bg-transparent text-base font-extrabold text-slate-900 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="b2b-filter-new-launches"
            onClick={() => setOnlyNewLaunches((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-1.5 font-bold ${
              onlyNewLaunches ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{b2bText(lang, 'New Launches', 'नए लॉन्च')}</span>
          </button>
          <button
            type="button"
            data-testid="b2b-filter-schemes"
            onClick={() => setOnlyWithSchemes((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-1.5 font-bold ${
              onlyWithSchemes ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-800'
            }`}
          >
            <BadgePercent className="h-3.5 w-3.5" />
            <span>{b2bText(lang, 'Special Schemes Only', 'सिर्फ़ स्कीम वाले')}</span>
          </button>
        </div>
      </div>

      {/* Product Discovery Grid */}
      {offers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-slate-800">
            {connections.length === 0
              ? b2bText(lang, 'No connected distributors yet.', 'अभी कोई डिस्ट्रीब्यूटर जुड़ा नहीं है।')
              : b2bText(lang, 'No matching distributor products found.', 'कोई मिलता हुआ प्रोडक्ट नहीं मिला।')}
          </p>
          <p className="text-slate-600">
            {b2bText(
              lang,
              'Connect with your distributor using an Invite Code or QR in Manage Distributors to see live prices & schemes.',
              'लाइव दाम और स्कीम देखने के लिए डिस्ट्रीब्यूटर जोड़ें में जाकर आमंत्रण कोड या QR से जुड़ें।'
            )}
          </p>
        </div>
      ) : (
        <div data-testid="b2b-buy-offers-grid" className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {offers.slice(0, visibleOfferGroupsLimit).map((offer) => {
            const barKey = (offer.catalogItem.barcode || offer.catalogItem.skuCode).toUpperCase();
            const competitorCount = offersByBarcode.get(barKey)?.length ?? 1;
            const p = offer.profitability;
            return (
              <div
                key={`${offer.distributorTenantId}_${offer.catalogItem.id}`}
                data-testid={`b2b-offer-card-${offer.catalogItem.skuCode}`}
                className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-4 shadow-sm space-y-3 ${
                  offer.isBestPrice ? 'border-emerald-400' : 'border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    {offer.catalogItem.photoUrl ? (
                      <img src={offer.catalogItem.photoUrl} alt={offer.catalogItem.name} className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover" />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                        <Package className="h-7 w-7" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap gap-1">
                        {offer.isBestPrice && (
                          <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-black text-white">
                            {b2bText(lang, 'BEST PRICE', 'सबसे कम दाम')}
                          </span>
                        )}
                        {offer.catalogItem.isNewLaunch && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-900">
                            {b2bText(lang, 'NEW', 'नया')}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 leading-snug">{offer.catalogItem.name}</h4>
                      <p className="text-[11px] text-slate-500">{offer.catalogItem.brand} • {offer.catalogItem.category}</p>
                    </div>
                  </div>

                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900">
                    <Store className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{offer.distributorBusinessName}</span>
                    <span className="text-slate-500">({offer.paymentTermsDays}d)</span>
                  </p>

                  {offer.appliedScheme && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-950">
                      {offer.appliedScheme.name}
                      {p.freeQty > 0 ? ` (+${p.freeQty} ${b2bText(lang, 'Free', 'मुफ़्त')})` : ''}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                    <div>
                      <span className="text-slate-500">MRP</span>
                      <p className="font-bold text-slate-800">{formatINR(offer.catalogItem.mrp)}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">{b2bText(lang, 'Trade Rate + GST', 'रेट + GST')}</span>
                      <p className="font-bold text-slate-800">{formatINR(p.retailerBasePurchasePriceINR)} (+{p.gstRate}%)</p>
                    </div>
                    <div>
                      <span className="text-slate-500">{b2bText(lang, 'Effective / Unit', 'असली प्रति यूनिट')}</span>
                      <p className="text-sm font-black text-emerald-800">{formatINR(p.effectiveUnitCostInclGstINR)}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">{b2bText(lang, 'Est. Margin', 'मार्जिन')}</span>
                      <p className="font-extrabold text-indigo-800">{p.retailerMarginAtMrpPercent}%</p>
                    </div>
                  </div>

                  <p className="text-[10px] font-semibold text-slate-600">
                    {b2bText(lang, `MOQ ${offer.catalogItem.moq} • Pack ${offer.catalogItem.packSize}`, `न्यूनतम ${offer.catalogItem.moq} • पैक ${offer.catalogItem.packSize}`)} • {offer.catalogItem.stockStatus}
                    {offer.catalogItem.expectedReplenishmentIso ? ` (${b2bText(lang, 'Restock:', 'स्टॉक:')} ${offer.catalogItem.expectedReplenishmentIso})` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {competitorCount > 1 && (
                    <button
                      type="button"
                      data-testid={`b2b-compare-btn-${offer.catalogItem.skuCode}`}
                      onClick={() => setCompareBarcode(barKey)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 font-extrabold text-indigo-950"
                    >
                      <Calculator className="h-4 w-4" />
                      <span>{b2bText(lang, `Compare (${competitorCount})`, `तुलना (${competitorCount})`)}</span>
                    </button>
                  )}
                  {(() => {
                    const inCartLine = (cartsByDist[offer.distributorTenantId] ?? []).find(
                      (c) => c.catalogItem.skuCode === offer.catalogItem.skuCode
                    );
                    if (!inCartLine) {
                      return (
                        <button
                          type="button"
                          data-testid={`b2b-add-cart-btn-${offer.catalogItem.skuCode}`}
                          onClick={() => handleAddOfferToCart(offer)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-extrabold text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{b2bText(lang, 'Add to Cart', 'कार्ट में जोड़ें')}</span>
                        </button>
                      );
                    }
                    const step = offer.catalogItem.orderMultiple || 1;
                    return (
                      <div data-testid={`b2b-card-stepper-${offer.catalogItem.skuCode}`} className="flex flex-1 items-center justify-between gap-1 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-1">
                        <button
                          type="button"
                          data-testid={`b2b-card-dec-${offer.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(offer.distributorTenantId, offer.catalogItem.skuCode, inCartLine.qty - step)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg bg-white font-black text-emerald-900 shadow-sm"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          data-testid={`b2b-card-qty-${offer.catalogItem.skuCode}`}
                          value={inCartLine.qty}
                          onChange={(e) => handleSetCartLineQty(offer.distributorTenantId, offer.catalogItem.skuCode, Number(e.target.value))}
                          className="h-10 w-16 rounded-lg border border-emerald-300 bg-white text-center text-sm font-black text-emerald-950"
                        />
                        <button
                          type="button"
                          data-testid={`b2b-card-inc-${offer.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(offer.distributorTenantId, offer.catalogItem.skuCode, inCartLine.qty + step)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-700 font-black text-white shadow-sm"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          aria-label="Remove"
                          data-testid={`b2b-card-del-${offer.catalogItem.skuCode}`}
                          onClick={() => handleSetCartLineQty(offer.distributorTenantId, offer.catalogItem.skuCode, 0)}
                          className="flex h-10 w-9 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-Distributor Price & Scheme Side-by-Side Comparison Modal */}
      {activeSubView === 'BROWSE' && offers.length > visibleOfferGroupsLimit && (
        <div className="flex justify-center">
          <button
            type="button"
            data-testid="b2b-offers-load-more"
            onClick={() => setVisibleOfferGroupsLimit((n) => n + 24)}
            className="min-h-[44px] rounded-xl border border-indigo-300 bg-indigo-50 px-5 py-2 text-xs font-extrabold text-indigo-950"
          >
            {b2bText(lang, `Load More Products (${offers.length - visibleOfferGroupsLimit} more)`, `और सामान देखें (${offers.length - visibleOfferGroupsLimit} बाकी)`)}
          </button>
        </div>
      )}

      {compareBarcode && comparisonRows.length > 0 && (
        <div role="dialog" aria-modal="true" data-testid="b2b-price-comparison-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-extrabold text-slate-900">
                {b2bText(lang, `Distributor Price Comparison — ${comparisonRows[0].catalogItem.name}`, `डिस्ट्रीब्यूटर दाम तुलना — ${comparisonRows[0].catalogItem.name}`)}
              </h4>
              <button type="button" onClick={() => setCompareBarcode(null)} className="min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-1.5 font-bold text-slate-700">
                {b2bText(lang, 'Close', 'बंद करें')}
              </button>
            </div>
            <div className="space-y-2">
              {comparisonRows.map((row) => (
                <div key={row.connectionId} className={`rounded-xl border-2 p-3 flex flex-wrap items-center justify-between gap-2 ${row.isBestPrice ? 'border-emerald-400 bg-emerald-50/60' : 'border-slate-200 bg-slate-50'}`}>
                  <div>
                    <p className="font-extrabold text-slate-900">{row.distributorBusinessName}</p>
                    <p className="text-[11px] text-slate-600">
                      {row.appliedPriceListName} (v{row.appliedPriceListVersion}) • {row.appliedScheme?.name || b2bText(lang, 'No scheme', 'कोई स्कीम नहीं')} • {row.paymentTermsDays}d
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-emerald-900">{formatINR(row.profitability.effectiveUnitCostInclGstINR)} / {b2bText(lang, 'unit', 'यूनिट')}</p>
                    <p className="text-[10px] font-bold text-slate-600">
                      {b2bText(lang, 'Savings:', 'बचत:')} {formatINR(row.profitability.retailerSavingsINR)} • {b2bText(lang, 'Margin:', 'मार्जिन:')} {row.profitability.retailerMarginAtMrpPercent}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
