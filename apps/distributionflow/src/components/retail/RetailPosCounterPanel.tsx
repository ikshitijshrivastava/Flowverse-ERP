import React, { useEffect, useMemo, useRef, useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  BookmarkPlus,
  Camera,
  Grid,
  CloudOff,
  Lock,
  PlayCircle,
  RefreshCw,
  ScanBarcode,
  Search,
  Settings,
  Wifi
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  JournalEntry,
  PaymentMode,
  ProductSKU,
  RetailBill,
  RetailCreditNote,
  RetailHeldBill,
  RetailMissedSale,
  RetailPinCredential,
  RetailPriceTier,
  RetailShopConfig,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  applyBillToShift,
  calculateRetailBillTotals,
  computeLooseQtyFromRupeeAmount,
  convertGramsToKg,
  createRetailPosBill,
  RetailCartInputLine,
  searchRetailCatalogue,
  verifyRetailBillHashChain
} from '../../lib/retailFlowEngine';
import { getRetailDocumentLabel, loadRetailShopConfig, rText, saveRetailShopConfig } from '../../lib/retailFlowConfig';
import {
  verifyDeviceAuthorizedForTill
} from '../../lib/retailTillRegistryEngine';
import { detectCrossSiteTillConflict } from '../../lib/siteConfig';
import { clearRetailCartCrashDraft, loadRetailCartCrashDraft, saveRetailCartCrashDraft } from '../../lib/retailHardeningEngine';
import {
  flushRetailAuditQueueToFirestore,
  recordAndQueueRetailAudit
} from '../../lib/retailAuditSyncEngine';
import {
  emitPosBillOperationalEvents,
  emitPosReturnOperationalEvents,
  emitSyncStatusOperationalEvent
} from '../../lib/pilotMonitoringEngine';
import { loadSmartDefaults, recordLastSaleSmartDefaults } from '../../lib/smartDefaultsEngine';
import { pushUndoableAction } from '../../lib/universalActionUndoEngine';
import { toFriendlyOneSentenceError } from '../../lib/friendlyErrorEngine';
import { loadRetailTilePhotos, recordRetailItemUsage, selectTop30MostUsedItems, type StoredTilePhoto } from '../../lib/retailItemPhotoStore';
import {
  applyAccessibilityAttributes,
  loadPerUserLanguageAndTextSize
} from '../../lib/accessibilitySettingsEngine';
import { LocalItemSearchIndex } from '../../lib/localSearchIndex';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import {
  migrateLegacyLocalStorageToIdb,
  putAtomicSyncBundle,
  requestPersistentRetailStorage
} from '../../lib/retailIndexedDbStore';
import {
  buildAtomicBillSyncBundle,
  runRetailAtomicSyncCycle
} from '../../lib/retailAtomicSyncEngine';
import { RetailPosMoreDrawer, RetailPosPictureTiles } from './RetailPosMoreAndTiles';
import { RetailPosCartPane, type CounterPayChoice } from './RetailPosCartPane';
import { RetailPosSubViews } from './RetailPosSubViews';
import { RetailPosLooseModal } from './RetailPosLooseModal';
import {
  countUnsyncedRetailRecords,
  loadRetailLocalState,
  recordCounterCreditInLocalKhata,
  RetailLocalState,
  saveRetailLocalState,
  syncPendingRetailRecords
} from '../../lib/retailOfflineStore';
import {
  getOrCreateLocalDeviceFingerprint,
  isTillIdleLocked
} from '../../lib/retailPinAuth';
import { generateDocumentId } from '../../lib/idGenerator';
import { getIstDateIso, getIstDateTimeIso } from '../../lib/istDate';
import { formatINR } from '../../lib/indianFormat';
import { VoiceSearchButton } from '../VoiceSearchButton';
import { RetailFlowSetupWizard } from './RetailFlowSetupWizard';
import { RetailPinLockModal } from './RetailPinLockModal';
import { RetailReceiptModal } from './RetailReceiptModal';
import { RetailReturnsVoidModal } from './RetailReturnsVoidModal';
import { RetailCashierStepBar } from './RetailCashierStepBar';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  products: ProductSKU[];
  outletId: string;
  isOnline: boolean;
  onSyncRetailDoc?: (collectionName: string, docId: string, record: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onOpenOffers?: () => void;
  requestedSubView?: 'POS' | 'BILLS' | 'MISSED' | 'TILLS';
  onImportedSetupItems?: (items: ProductSKU[]) => void;
  onNotify: (msg: string) => void;
}

type CounterSubView = 'POS' | 'BILLS' | 'MISSED' | 'TILLS';

export const RetailPosCounterPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  products,
  outletId,
  isOnline,
  onSyncRetailDoc,
  onPostSharedStockMovements,
  onPostSharedJournal,
  onOpenOffers,
  requestedSubView,
  onImportedSetupItems,
  onNotify
}) => {
  const [config, setConfig] = useState<RetailShopConfig>(() => loadRetailShopConfig(user.tenantId));
  const [showWizard, setShowWizard] = useState<boolean>(() => !loadRetailShopConfig(user.tenantId).wizardCompleted);
  const [localState, setLocalState] = useState<RetailLocalState>(() =>
    loadRetailLocalState(user.tenantId, outletId, user.displayName)
  );
  const [subView, setSubView] = useState<CounterSubView>('POS');
  const [counterMoreOpen, setCounterMoreOpen] = useState(false);
  const [showCustomerFields, setShowCustomerFields] = useState(false);
  const [showDiscountTierFields, setShowDiscountTierFields] = useState(false);
  const [showHeldListSection, setShowHeldListSection] = useState(false);
  const [photoEditMode, setPhotoEditMode] = useState(false);
  const [tilePhotos, setTilePhotos] = useState<Record<string, StoredTilePhoto>>(() => loadRetailTilePhotos(user.tenantId));
  const [usageVersion, setUsageVersion] = useState(0);
  const [manualDiscountPct, setManualDiscountPct] = useState<number>(0);

  useEffect(() => {
    if (requestedSubView) setSubView(requestedSubView);
  }, [requestedSubView]);

  // Counter POS state
  const [scanQuery, setScanQuery] = useState('');
  const [cart, setCart] = useState<RetailCartInputLine[]>([]);
  const [priceTier, setPriceTier] = useState<RetailPriceTier>('RETAIL_STANDARD');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('CASH');
  const [counterPayChoice, setCounterPayChoice] = useState<CounterPayChoice>('CASH');
  const [splitCashINR, setSplitCashINR] = useState<number>(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [activeExchangeCredit, setActiveExchangeCredit] = useState<RetailCreditNote | null>(null);
  const [posError, setPosError] = useState<string | null>(null);
  const [crashCartDraft, setCrashCartDraft] = useState(() => loadRetailCartCrashDraft(user.tenantId));

  // Loose / weighed item quick modal state
  const [looseSku, setLooseSku] = useState<ProductSKU | null>(null);
  const [looseMode, setLooseMode] = useState<'WEIGHT' | 'RUPEES'>('WEIGHT');
  const [looseInput, setLooseInput] = useState<string>('500');

  // Missed-sale quick modal state
  const [missedItemName, setMissedItemName] = useState('');
  const [missedQty, setMissedQty] = useState<number>(1);
  const [missedNote, setMissedNote] = useState('');

  // Modals & PIN Lock
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [receiptBill, setReceiptBill] = useState<RetailBill | null>(null);
  const [returnTargetBill, setReturnTargetBill] = useState<RetailBill | null>(null);
  const [pinLocked, setPinLocked] = useState(false);
  const [idleLockedReason, setIdleLockedReason] = useState(false);
  const [activeCashier, setActiveCashier] = useState<RetailPinCredential | null>(
    () => loadRetailLocalState(user.tenantId, outletId, user.displayName).credentials[0] ?? null
  );
  const [syncing, setSyncing] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const deviceFp = useMemo(() => getOrCreateLocalDeviceFingerprint(), []);

  const effectiveLang: AppLanguage = config.language === 'hinglish' ? 'hinglish' : lang;
  const activeTill = localState.tills.find((t) => t.id === localState.activeTillId) ?? localState.tills[0];
  const currentDeviceFp = useMemo(() => getOrCreateLocalDeviceFingerprint(), []);
  const crossSiteTillWarning = useMemo(() => detectCrossSiteTillConflict(activeTill), [activeTill]);
  const deviceTillCheck = useMemo(
    () =>
      verifyDeviceAuthorizedForTill({
        tills: localState.tills,
        requestedTillId: activeTill?.id,
        currentDeviceFingerprint: currentDeviceFp
      }),
    [localState.tills, activeTill?.id, currentDeviceFp]
  );

  useEffect(() => {
    if (cart.length === 0) {
      clearRetailCartCrashDraft(user.tenantId);
      return;
    }
    saveRetailCartCrashDraft(user.tenantId, {
      outletId, tillId: activeTill?.id ?? 'till-01', customerName, customerPhone, paymentMode, priceTier,
      items: cart.map((c) => ({ skuId: c.sku.id, qty: c.qty, customUnitPriceInclusive: c.customUnitPriceInclusive, mrpOverrideReason: c.mrpOverrideReason, weightGrams: c.weightGrams })),
      savedAtIst: getIstDateTimeIso()
    });
  }, [cart, customerName, customerPhone, paymentMode, priceTier, outletId, activeTill?.id, user.tenantId]);

  useEffect(() => {
    void migrateLegacyLocalStorageToIdb(user.tenantId).then(() =>
      requestPersistentRetailStorage(localState.bills.length)
    );
  }, [user.tenantId]);
  const openShift = localState.shifts.find((s) => s.tillId === activeTill?.id && s.status === 'OPEN') ?? localState.shifts[0];

  const persistState = (next: RetailLocalState) => {
    setLocalState(next);
    saveRetailLocalState(user.tenantId, next);
  };

  // Idle lock checker (locks till without clearing active cart!)
  useEffect(() => {
    if (!activeTill || pinLocked) return;
    const timer = window.setInterval(() => {
      if (isTillIdleLocked(lastActivityRef.current, activeTill.idleLockMinutes, Date.now())) {
        setIdleLockedReason(true);
        setPinLocked(true);
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [activeTill, pinLocked]);

  const touchActivity = () => {
    lastActivityRef.current = Date.now();
  };

  const debouncedScanQuery = useDebouncedValue(scanQuery, 80);
  const localPosIndex = useMemo(() => {
    const idx = new LocalItemSearchIndex();
    idx.addAll(
      products
        .filter((p) => p.active)
        .map((p) => ({
          id: p.id,
          name: p.name,
          skuCode: p.skuCode,
          barcode: p.barcode,
          brand: p.brand,
          category: p.category,
          nicknames: p.localNicknames
        }))
    );
    return idx;
  }, [products]);

  const searchResults = useMemo(() => {
    const q = debouncedScanQuery.trim();
    if (q.length >= 2) {
      const hits = localPosIndex.search(q, 40);
      if (hits.length > 0) {
        const byId = new Map(products.map((p) => [p.id, p]));
        return hits.map((h) => byId.get(h.id)).filter((p): p is ProductSKU => Boolean(p));
      }
    }
    return searchRetailCatalogue(products, debouncedScanQuery, true);
  }, [products, debouncedScanQuery, localPosIndex]);

  const quickKeys = useMemo(() => {
    void usageVersion;
    return selectTop30MostUsedItems(products, user.tenantId, 30);
  }, [products, user.tenantId, usageVersion]);

  const liveCalc = useMemo(() => {
    if (cart.length === 0) return null;
    return calculateRetailBillTotals({
      items: cart,
      gstStatus: config.gstStatus,
      priceTier,
      extraBillDiscountPercent: manualDiscountPct
    });
  }, [cart, config.gstStatus, priceTier, manualDiscountPct]);

  const unsynced = useMemo(() => countUnsyncedRetailRecords(localState), [localState]);
  const hashCheck = useMemo(
    () => verifyRetailBillHashChain(localState.bills.filter((b) => b.tillId === activeTill?.id)),
    [localState.bills, activeTill?.id]
  );

  const addSkuToCart = (sku: ProductSKU, qtyToAdd: number = 1, weightGrams?: number) => {
    touchActivity();
    setPosError(null);
    recordRetailItemUsage(user.tenantId, sku.id);
    setUsageVersion((v) => v + 1);
    const snapshotBefore = [...cart];
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.sku.id === sku.id && !sku.isLooseItem);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: Math.round((c.qty + qtyToAdd) * 1000) / 1000 } : c));
      }
      return [...prev, { sku, qty: qtyToAdd, weightGrams }];
    });
    pushUndoableAction({
      labelEn: `Added ${sku.name} to cart`,
      labelHinglish: `${sku.name} कार्ट में जोड़ा`,
      undo: () => setCart(snapshotBefore)
    });
  };

  const handleTapSku = (sku: ProductSKU) => {
    if (sku.isLooseItem && config.enabledScreens.includes('weighed_loose')) {
      setLooseSku(sku);
      setLooseMode('WEIGHT');
      setLooseInput('500');
      return;
    }
    addSkuToCart(sku, 1);
  };

  const handleBarcodeOrEnter = (codeRaw: string) => {
    const q = codeRaw.trim();
    if (!q) return;
    const hits = searchRetailCatalogue(products, q, true);
    if (hits.length > 0) {
      handleTapSku(hits[0]);
      setScanQuery('');
      onNotify(rText(effectiveLang, `Added ${hits[0].name}`, `${hits[0].name} जोड़ा गया`));
    } else {
      setMissedItemName(q);
      setPosError(rText(effectiveLang, `Item "${q}" not found — tap "Log Missed Sale" below.`, `"${q}" नहीं मिला — नीचे Missed Sale में दर्ज करें।`));
    }
  };

  const handleConfirmLooseAdd = () => {
    if (!looseSku) return;
    const num = Number(looseInput);
    if (!Number.isFinite(num) || num <= 0) return;
    const ratePerKg = looseSku.sellingPrice > 0 ? Math.min(looseSku.mrp, looseSku.sellingPrice) : looseSku.mrp;
    if (looseMode === 'WEIGHT') {
      const kg = convertGramsToKg(num);
      addSkuToCart(looseSku, kg, num);
    } else {
      const kg = computeLooseQtyFromRupeeAmount(num, ratePerKg);
      addSkuToCart(looseSku, kg, Math.round(kg * 1000));
    }
    setLooseSku(null);
  };

  const handleHoldBill = () => {
    if (cart.length === 0) return;
    const held: RetailHeldBill = {
      id: generateDocumentId('rhold'),
      heldAt: getIstDateTimeIso(),
      label: customerName.trim() || `Hold #${localState.heldBills.length + 1} (${cart.length} items)`,
      customerName: customerName.trim() || 'Walk-In Customer',
      customerPhone: customerPhone.trim() || undefined,
      priceTier,
      items: cart.map((c) => ({
        skuId: c.sku.id,
        qty: c.qty,
        customUnitPrice: c.customUnitPriceInclusive,
        mrpOverrideReason: c.mrpOverrideReason,
        weightGrams: c.weightGrams
      }))
    };
    persistState({ ...localState, heldBills: [held, ...localState.heldBills] });
    clearRetailCartCrashDraft(user.tenantId);
    setCrashCartDraft(null);
    setCart([]);
    setCustomerName('');
    setSplitCashINR(0);
    setManualDiscountPct(0);
    setCounterPayChoice('CASH');
    setCustomerPhone('');
    onNotify(rText(effectiveLang, 'Bill put on Hold — ready for next customer.', 'बिल Hold पर रखा गया — अगले ग्राहक का बिल बनाएँ।'));
  };

  const handleResumeHeldBill = (held: RetailHeldBill) => {
    const skuMap = new Map(products.map((p) => [p.id, p]));
    const restored: RetailCartInputLine[] = [];
    for (const item of held.items) {
      const sku = skuMap.get(item.skuId);
      if (sku) {
        restored.push({
          sku,
          qty: item.qty,
          customUnitPriceInclusive: item.customUnitPrice,
          mrpOverrideReason: item.mrpOverrideReason,
          weightGrams: item.weightGrams
        });
      }
    }
    setCart(restored);
    setCustomerName(held.customerName);
    setCustomerPhone(held.customerPhone || '');
    setPriceTier(held.priceTier);
    persistState({ ...localState, heldBills: localState.heldBills.filter((h) => h.id !== held.id) });
    onNotify(rText(effectiveLang, `Resumed ${held.label}`, `${held.label} वापस खोला गया`));
  };

  const handleLogMissedSale = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = missedItemName.trim();
    if (!clean) return;
    const rec: RetailMissedSale = {
      id: generateDocumentId('rmiss'),
      outletId: activeTill.outletId,
      tillId: activeTill.id,
      date: getIstDateIso(),
      createdAt: getIstDateTimeIso(),
      itemNameRequested: clean,
      requestedQty: Math.max(1, missedQty),
      customerNote: missedNote.trim() || undefined,
      loggedBy: activeCashier?.displayName || user.displayName,
      syncStatus: 'LOCAL_ONLY'
    };
    persistState({ ...localState, missedSales: [rec, ...localState.missedSales] });
    setMissedItemName('');
    setMissedQty(1);
    setMissedNote('');
    setPosError(null);
    onNotify(rText(effectiveLang, `Logged missed sale: ${clean}`, `Missed Sale दर्ज हुई: ${clean}`));
  };

  const handleCompleteBill = async () => {
    touchActivity();
    setPosError(null);
    if (!activeTill || cart.length === 0) return;
    if (!deviceTillCheck.ok) {
      setPosError(effectiveLang === 'hinglish' ? deviceTillCheck.errorHinglish : deviceTillCheck.errorEn);
      return;
    }

    const isCreditSale = counterPayChoice === 'CREDIT';
    const isSplitSale = counterPayChoice === 'SPLIT';
    if (isCreditSale && customerName.trim().length < 2) {
      setPosError(rText(effectiveLang, 'Enter customer name (min 2 chars) for Credit / Account bill.', 'उधार बिल के लिए ग्राहक का नाम लिखें।'));
      return;
    }
    const expectedGrand = liveCalc?.ok ? liveCalc.grandTotal : 0;
    if (isSplitSale && (splitCashINR <= 0 || splitCashINR >= expectedGrand)) {
      setPosError(rText(effectiveLang, 'For Split payment, enter Cash amount between ₹1 and bill total.', 'स्प्लिट पेमेंट के लिए ₹1 से बिल राशि के बीच कैश डालें।'));
      return;
    }
    const effectiveBillPayMode: PaymentMode = isCreditSale ? 'CHEQUE' : isSplitSale ? 'UPI' : paymentMode;

    const res = createRetailPosBill({
      till: activeTill,
      shiftId: openShift?.id ?? 'shift-default',
      gstStatus: config.gstStatus,
      priceTier,
      items: cart,
      paymentMode: effectiveBillPayMode,
      customerName: customerName.trim() || 'Walk-In Customer',
      customerPhone: customerPhone.trim() || undefined,
      cashierUid: activeCashier?.uid || user.uid,
      cashierName: activeCashier?.displayName || user.displayName,
      exchangeCreditNote: activeExchangeCredit,
      extraBillDiscountPercent: manualDiscountPct,
      splitCashINR: isSplitSale ? splitCashINR : undefined,
      isCreditSale
    });

    if (!res.ok) {
      setPosError(toFriendlyOneSentenceError(res.error, effectiveLang).text);
      return;
    }

    // 1. ALWAYS save locally on device FIRST — NEVER blocked by stock, network, printer or sync!
    const nextTills = localState.tills.map((t) => (t.id === res.updatedTill.id ? res.updatedTill : t));
    const nextShifts = localState.shifts.map((s) =>
      openShift && s.id === openShift.id ? applyBillToShift(s, res.bill, { splitCashINR: isSplitSale ? splitCashINR : undefined, isCreditSale }) : s
    );
    const nextCreditNotes = activeExchangeCredit
      ? localState.creditNotes.map((cn) =>
          cn.id === activeExchangeCredit.id ? { ...cn, redeemedOnBillId: res.bill.id } : cn
        )
      : localState.creditNotes;

    const savedState: RetailLocalState = {
      ...localState,
      tills: nextTills,
      shifts: nextShifts,
      bills: [res.bill, ...localState.bills],
      creditNotes: nextCreditNotes
    };
    persistState(savedState);

    // 2. Post into shared DistributionFlow/RetailFlow Stock Ledger & Accounting Journal!
    onPostSharedStockMovements?.(res.stockMovements);
    onPostSharedJournal?.(res.journalEntry);
    if (res.bill.totalDiscountINR > 0) {
      recordAndQueueRetailAudit({
        tenantId: user.tenantId, outletId, tillId: res.updatedTill.id,
        action: 'RETAIL_DISCOUNT', entityType: 'retail_bill', entityId: res.bill.id,
        actorUid: user.uid, actorName: activeCashier?.displayName || user.displayName, actorRole: user.role,
        reason: `POS discount on ${res.bill.billNumber}`, amountINR: res.bill.totalDiscountINR
      });
    }
    if (res.bill.exceptionOverride) {
      recordAndQueueRetailAudit({
        tenantId: user.tenantId, outletId, tillId: res.updatedTill.id,
        action: 'RETAIL_EXCEPTION', entityType: 'retail_bill', entityId: res.bill.id,
        actorUid: user.uid, actorName: activeCashier?.displayName || user.displayName, actorRole: user.role,
        reason: res.bill.exceptionOverride.reason, amountINR: res.bill.grandTotal
      });
    }
    const overriddenLine = cart.find((c) => typeof c.customUnitPriceInclusive === 'number');
    if (overriddenLine) {
      recordAndQueueRetailAudit({
        tenantId: user.tenantId, outletId, tillId: res.updatedTill.id,
        action: 'RETAIL_PRICE_CHANGE', entityType: 'product', entityId: overriddenLine.sku.id,
        actorUid: user.uid, actorName: activeCashier?.displayName || user.displayName, actorRole: user.role,
        reason: overriddenLine.mrpOverrideReason || `Counter rate override on ${res.bill.billNumber}`,
        amountINR: overriddenLine.customUnitPriceInclusive
      });
    }
    recordLastSaleSmartDefaults({
      tenantId: user.tenantId,
      customerName: res.bill.customerName,
      customerPhone: res.bill.customerPhone,
      paymentMode: res.bill.paymentMode,
      items: res.bill.lines.map((ln) => ({ skuId: ln.skuId, skuName: ln.skuName, qty: ln.qty, unitPriceINR: ln.unitPriceInclusive }))
    });

    if (isCreditSale) {
      recordCounterCreditInLocalKhata({
        tenantId: user.tenantId,
        customerName: res.bill.customerName,
        customerPhone: res.bill.customerPhone,
        billId: res.bill.id,
        billNumber: res.bill.billNumber,
        billDate: res.bill.billDate,
        amountINR: res.bill.grandTotal,
        recordedBy: activeCashier?.displayName || user.displayName
      });
    }
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setSplitCashINR(0);
    setManualDiscountPct(0);
    setCounterPayChoice('CASH');
    setActiveExchangeCredit(null);
    setReceiptBill(res.bill);

    // 3. Save 1 record per bill + complete atomic sync bundle into IndexedDB (bill + 1 stock doc + 1 journal + checkpoint every 10 bills)
    const skuMap = new Map(products.map((p) => [p.id, p]));
    const atomicBundle = buildAtomicBillSyncBundle({
      bill: res.bill,
      till: res.updatedTill,
      billSeq: res.updatedTill.lastBillSeq,
      productsById: skuMap,
      cumulativeTillBillsSynced: savedState.bills.filter((b) => b.tillId === res.updatedTill.id).length,
      cumulativeTillSalesSyncedINR: savedState.bills
        .filter((b) => b.tillId === res.updatedTill.id && b.status !== 'VOIDED')
        .reduce((s, b) => s + b.grandTotal, 0)
    });
    void putAtomicSyncBundle(user.tenantId, atomicBundle);
    void emitPosBillOperationalEvents({
      tenantId: user.tenantId,
      shopId: outletId,
      shopLabel: companySettings.legalName || outletId,
      bill: res.bill,
      pendingTxCount: countUnsyncedRetailRecords(savedState).totalUnsynced,
      isOnline,
      paymentModeOverride: isSplitSale ? 'SPLIT' : isCreditSale ? 'CREDIT' : undefined
    });

    // 4. Best-effort background cloud sync when online (atomic & idempotent; failure never cancels the bill!)
    if (isOnline) {
      if (onSyncRetailDoc) {
        const synced = await syncPendingRetailRecords({
          state: savedState,
          isOnline,
          writeRecord: onSyncRetailDoc
        });
        persistState(synced.nextState);
      } else {
        void import('../../lib/storageService')
          .then(({ commitRetailAtomicBillBatchInFirestore }) => {
            void runRetailAtomicSyncCycle({
              bundles: [atomicBundle],
              isOnline: true,
              commitAtomicBatch: (ops) => commitRetailAtomicBillBatchInFirestore(user.tenantId, ops),
              onBundleStateChange: (updated) => putAtomicSyncBundle(user.tenantId, updated)
            });
            void flushRetailAuditQueueToFirestore({
              tenantId: user.tenantId,
              isOnline: true,
              commitAtomicBatch: (ops) => commitRetailAtomicBillBatchInFirestore(user.tenantId, ops)
            });
          })
          .catch(() => {});
      }
    }
  };

  const handleManualSyncNow = async () => {
    if (!isOnline) {
      void emitSyncStatusOperationalEvent({
        tenantId: user.tenantId,
        shopId: outletId,
        shopLabel: companySettings.legalName || outletId,
        tillId: activeTill?.seriesPrefix || activeTill?.id,
        syncId: `sync_offline_${Date.now()}`,
        ok: false,
        isOnline: false,
        pendingTxCount: countUnsyncedRetailRecords(localState).totalUnsynced,
        errorMessage: 'Device is offline — bills stay queued locally until internet returns'
      });
      onNotify(
        rText(
          effectiveLang,
          'Still offline — bills stay safely queued on this device until internet returns.',
          'अभी इंटरनेट बंद है — सभी बिल इस डिवाइस पर सुरक्षित हैं और ऑनलाइन होते ही सिंक होंगे।'
        )
      );
      return;
    }
    if (!onSyncRetailDoc) {
      const nowIst = getIstDateTimeIso();
      persistState({
        ...localState,
        bills: localState.bills.map((b) => ({ ...b, syncStatus: 'SYNCED', syncedAt: nowIst })),
        creditNotes: localState.creditNotes.map((c) => ({ ...c, syncStatus: 'SYNCED' })),
        missedSales: localState.missedSales.map((m) => ({ ...m, syncStatus: 'SYNCED' })),
        lastSyncedAt: nowIst
      });
      onNotify(rText(effectiveLang, 'Local bills synced cleanly.', 'सभी लोकल bills सिंक हो गए।'));
      return;
    }
    setSyncing(true);
    try {
      const res = await syncPendingRetailRecords({
        state: localState,
        isOnline,
        writeRecord: onSyncRetailDoc
      });
      persistState(res.nextState);
      void emitSyncStatusOperationalEvent({
        tenantId: user.tenantId,
        shopId: outletId,
        shopLabel: companySettings.legalName || outletId,
        tillId: activeTill?.seriesPrefix || activeTill?.id,
        syncId: `sync_${Date.now()}`,
        ok: res.failedCount === 0,
        isOnline,
        pendingTxCount: countUnsyncedRetailRecords(res.nextState).totalUnsynced,
        lastSyncAtIst: res.nextState.lastSyncedAt
      });
      onNotify(
        rText(
          effectiveLang,
          `Synced ${res.syncedCount} record(s)${res.failedCount > 0 ? ` (${res.failedCount} pending retry)` : ''}.`,
          `${res.syncedCount} रिकॉर्ड सिंक हो गए।`
        )
      );
    } finally {
      setSyncing(false);
    }
  };

  if (showWizard) {
    return (
      <RetailFlowSetupWizard
        initialConfig={config}
        lang={effectiveLang}
        onComplete={(nextCfg) => {
          setConfig(nextCfg);
          saveRetailShopConfig(user.tenantId, nextCfg);
          setShowWizard(false);
          onNotify(rText(nextCfg.language, `RetailFlow configured (${nextCfg.documentType}).`, `RetailFlow सेट हो गया (${nextCfg.documentType})।`));
        }}
        onCancel={config.wizardCompleted ? () => setShowWizard(false) : undefined}
      />
    );
  }

  return (
    <div data-testid="retail-pos-counter-panel" className="space-y-3" onClick={touchActivity}>
      <RetailCashierStepBar lang={lang} cartItemCount={cart.length} hasCompletedReceipt={Boolean(receiptBill)} />
      {crossSiteTillWarning && (
        <div
          role="alert"
          data-testid="cross-site-till-warning"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950 shadow-sm"
        >
          <span>{effectiveLang === 'hinglish' ? crossSiteTillWarning.messageHinglish : crossSiteTillWarning.messageEn}</span>
          <a
            href={crossSiteTillWarning.expectedSiteOrigin}
            rel="noopener noreferrer"
            className="min-h-[40px] inline-flex items-center rounded-xl bg-amber-700 px-3.5 py-1.5 font-extrabold text-white hover:bg-amber-800"
          >
            {rText(effectiveLang, 'Open Bound Site', 'रजिस्टर्ड वेबसाइट खोलें')}
          </a>
        </div>
      )}
      {crashCartDraft && cart.length === 0 && (
        <div data-testid="retail-cart-crash-recovery-banner" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950">
          <span>
            {rText(effectiveLang, `Recovered open cart (${crashCartDraft.items.length} item(s)) from before reload.`, `पिछला अधूरा कार्ट मिला (${crashCartDraft.items.length} आइटम) — वापस लाएँ?`)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="restore-crash-cart-btn"
              onClick={() => {
                const byId = new Map(products.map((p) => [p.id, p]));
                const restored = crashCartDraft.items
                  .map((it) => {
                    const sku = byId.get(it.skuId);
                    return sku ? { sku, qty: it.qty, customUnitPriceInclusive: it.customUnitPriceInclusive, mrpOverrideReason: it.mrpOverrideReason, weightGrams: it.weightGrams } : null;
                  })
                  .filter((x): x is NonNullable<typeof x> => Boolean(x));
                setCart(restored);
                setCustomerName(crashCartDraft.customerName);
                setCustomerPhone(crashCartDraft.customerPhone);
                setPaymentMode(crashCartDraft.paymentMode);
                setCrashCartDraft(null);
              }}
              className="min-h-[40px] rounded-xl bg-amber-700 px-3 py-1.5 font-extrabold text-white"
            >
              {rText(effectiveLang, 'Restore Cart', 'कार्ट वापस लाएँ')}
            </button>
            <button type="button" onClick={() => { clearRetailCartCrashDraft(user.tenantId); setCrashCartDraft(null); }} className="min-h-[40px] rounded-xl border border-amber-400 bg-white px-3 py-1.5 font-bold text-amber-950">
              {tUi(effectiveLang, 'ui_discard_d94b')}
            </button>
          </div>
        </div>
      )}
      {/* Offline & Sync Status Bar + Till / PIN / Wizard Controls */}
      <div
        data-testid="retail-offline-sync-bar"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-xs shadow-sm ${
          !isOnline
            ? 'border-amber-300 bg-amber-50 text-amber-950'
            : unsynced.totalUnsynced > 0
              ? 'border-indigo-200 bg-indigo-50 text-indigo-950'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {isOnline ? <Wifi className="h-4 w-4 text-emerald-700" /> : <CloudOff className="h-4 w-4 text-amber-700" />}
          <span className="font-extrabold">
            {!isOnline
              ? rText(effectiveLang, `Offline Mode — Billing Active (${unsynced.totalUnsynced} saved on device)`, `Offline मोड — Billing चालू (${unsynced.totalUnsynced} डिवाइस पर सेव)`)
              : unsynced.totalUnsynced > 0
                ? rText(effectiveLang, `${unsynced.totalUnsynced} bill(s) waiting to sync`, `${unsynced.totalUnsynced} रिकॉर्ड Sync के लिए तैयार`)
                : rText(effectiveLang, `Synced • ${activeTill?.name} (${getRetailDocumentLabel(config.documentType, effectiveLang)})`, `Synced • ${activeTill?.name} (${getRetailDocumentLabel(config.documentType, effectiveLang)})`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {unsynced.totalUnsynced > 0 && isOnline && (
            <button
              type="button"
              data-testid="retail-sync-now-btn"
              disabled={syncing}
              onClick={() => void handleManualSyncNow()}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{rText(effectiveLang, 'Sync Now', 'अभी Sync करें')}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="retail-lock-till-btn"
            onClick={() => { setIdleLockedReason(false); setPinLocked(true); }}
            className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{activeCashier?.displayName.split(' ')[0] || 'PIN'}</span>
          </button>
          <button
            type="button"
            data-testid="retail-open-wizard-btn"
            onClick={() => setShowWizard(true)}
            className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{rText(effectiveLang, 'Shop Setup', 'दुकान सेटअप')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {subView !== 'POS' && (
            <button
              type="button"
              data-testid="retail-subview-POS"
              onClick={() => setSubView('POS')}
              className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm"
            >
              {rText(effectiveLang, '← Back to Counter', '← काउंटर पर वापस जाएँ')}
            </button>
          )}
          <button
            type="button"
            data-testid="retail-counter-more-btn"
            aria-expanded={counterMoreOpen}
            onClick={() => setCounterMoreOpen((v) => !v)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-4 py-2 text-xs font-extrabold ${
              counterMoreOpen
                ? 'border-indigo-700 bg-indigo-700 text-white'
                : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Grid className="h-4 w-4" />
            <span>
              {rText(
                effectiveLang,
                counterMoreOpen ? 'Hide More' : 'More (Discount, Customer, Hold, Offers, Returns)',
                counterMoreOpen ? 'More बंद करें' : 'More (छूट, ग्राहक, Hold, ऑफ़र, वापसी)'
              )}
            </span>
          </button>
        </div>
      </div>

      <RetailPosMoreDrawer
        counterMoreOpen={counterMoreOpen}
        setCounterMoreOpen={setCounterMoreOpen}
        effectiveLang={effectiveLang}
        setSubView={setSubView}
        setShowDiscountTierFields={setShowDiscountTierFields}
        setShowCustomerFields={setShowCustomerFields}
        cart={cart}
        handleHoldBill={handleHoldBill}
        setShowHeldListSection={setShowHeldListSection}
        localState={localState}
        onOpenOffers={onOpenOffers}
        onNotify={onNotify}
        photoEditMode={photoEditMode}
        setPhotoEditMode={setPhotoEditMode}
      />

      {/* VIEW 1: 15-SECOND COUNTER POS */}
      {subView === 'POS' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Scan / Search / Quick-Key Tiles */}
          <div className="space-y-3 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
              {/* Instant Scanner / Hindi+English Search + Camera + Voice */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    data-testid="retail-pos-search-input"
                    aria-label="Scan barcode or search item in English or Hindi"
                    value={scanQuery}
                    onChange={(e) => setScanQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleBarcodeOrEnter(scanQuery);
                      }
                    }}
                    placeholder={rText(effectiveLang, 'Scan barcode or type item (English / हिंदी)...', 'Barcode स्कैन करें या नाम लिखें (चीनी, तेल, soap)...')}
                    className="min-h-[48px] w-full rounded-xl border-2 border-emerald-300 bg-emerald-50/30 py-2.5 pl-10 pr-3 text-base font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  data-testid="retail-pos-camera-scan-btn"
                  onClick={() => setShowBarcodeModal(true)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>{rText(effectiveLang, 'Scan', 'स्कैन')}</span>
                </button>
                <VoiceSearchButton
                  lang={effectiveLang}
                  testId="retail-pos-voice-btn"
                  onResult={(txt) => setScanQuery(txt)}
                />
                {loadSmartDefaults(user.tenantId).lastBillRepeat && (
                  <button
                    type="button"
                    data-testid="retail-pos-repeat-last-bill-btn"
                    onClick={() => {
                      const rep = loadSmartDefaults(user.tenantId).lastBillRepeat;
                      if (!rep) return;
                      const byId = new Map(products.map((p) => [p.id, p]));
                      const prevCart = [...cart];
                      const nextLines = rep.items
                        .map((it) => {
                          const s = byId.get(it.skuId);
                          return s ? { sku: s, qty: it.qty } : null;
                        })
                        .filter((x): x is { sku: ProductSKU; qty: number } => Boolean(x));
                      if (nextLines.length > 0) {
                        setCart(nextLines);
                        setCustomerName(rep.customerName);
                        setCustomerPhone(rep.customerPhone ?? '');
                        setPaymentMode(rep.paymentMode);
                        pushUndoableAction({
                          labelEn: 'Repeated last bill',
                          labelHinglish: 'पिछला bill दोहराया गया',
                          undo: () => setCart(prevCart)
                        });
                      }
                    }}
                    className="flex min-h-[48px] items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-extrabold text-indigo-900 hover:bg-indigo-100"
                  >
                    <span>{rText(effectiveLang, 'Repeat Last', 'पिछला दोहराएँ')}</span>
                  </button>
                )}
              </div>

              <RetailPosPictureTiles
                config={config}
                scanQuery={scanQuery}
                effectiveLang={effectiveLang}
                quickKeys={quickKeys}
                tilePhotos={tilePhotos}
                setTilePhotos={setTilePhotos}
                photoEditMode={photoEditMode}
                setPhotoEditMode={setPhotoEditMode}
                handleTapSku={handleTapSku}
                tenantId={user.tenantId}
                onNotify={onNotify}
              />

              {/* Search Results */}
              {scanQuery.trim() && (
                <div data-testid="retail-search-results" className="space-y-1.5">
                  {searchResults.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <span className="font-bold text-amber-950">
                        {rText(effectiveLang, `No item matching "${scanQuery}"`, `"${scanQuery}" नहीं मिला`)}
                      </span>
                      <button
                        type="button"
                        data-testid="retail-quick-missed-sale-btn"
                        onClick={() => {
                          setMissedItemName(scanQuery.trim());
                          setSubView('MISSED');
                        }}
                        className="flex min-h-[44px] items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <BookmarkPlus className="h-4 w-4" />
                        <span>{rText(effectiveLang, 'Log "Asked, Not Available"', 'Not Available में दर्ज करें')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-60 space-y-1.5 overflow-y-auto">
                      {searchResults.slice(0, 10).map((sku) => (
                        <button
                          key={sku.id}
                          type="button"
                          data-testid={`retail-search-hit-${sku.id}`}
                          onClick={() => {
                            handleTapSku(sku);
                            setScanQuery('');
                          }}
                          className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-emerald-50"
                        >
                          <div className="min-w-0">
                            <p className="font-extrabold text-slate-900 truncate">{sku.name}</p>
                            <p className="text-[10px] text-slate-500">
                              MRP {formatINR(sku.mrp)} • {sku.skuCode} {sku.isLooseItem ? `• Loose (${sku.looseUnit ?? 'KG'})` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-emerald-100 px-2.5 py-1 font-extrabold text-emerald-900">
                            + {formatINR(sku.sellingPrice > 0 ? Math.min(sku.mrp, sku.sellingPrice) : sku.mrp)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Held Bills Bar (Resume in 1 Tap) */}
            {showHeldListSection && localState.heldBills.length > 0 && (
              <div data-testid="retail-held-bills-bar" className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 space-y-2 text-xs">
                <p className="font-extrabold text-amber-950">
                  {rText(effectiveLang, `Held Bills (${localState.heldBills.length}) — Tap to Resume`, `Hold किए Bills (${localState.heldBills.length}) — खोलें`)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {localState.heldBills.map((hb) => (
                    <button
                      key={hb.id}
                      type="button"
                      data-testid={`retail-resume-held-${hb.id}`}
                      onClick={() => handleResumeHeldBill(hb)}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
                    >
                      <PlayCircle className="h-4 w-4 text-amber-700" />
                      <span>{hb.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <RetailPosCartPane
            effectiveLang={effectiveLang}
            config={config}
            cart={cart}
            setCart={setCart}
            showHeldListSection={showHeldListSection}
            handleHoldBill={handleHoldBill}
            showCustomerFields={showCustomerFields}
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            showDiscountTierFields={showDiscountTierFields}
            priceTier={priceTier}
            setPriceTier={setPriceTier}
            manualDiscountPct={manualDiscountPct}
            setManualDiscountPct={setManualDiscountPct}
            liveCalc={liveCalc}
            activeExchangeCredit={activeExchangeCredit}
            posError={posError}
            paymentMode={paymentMode}
            setPaymentMode={setPaymentMode}
            counterPayChoice={counterPayChoice}
            setCounterPayChoice={setCounterPayChoice}
            splitCashINR={splitCashINR}
            setSplitCashINR={setSplitCashINR}
            heldBillsCount={localState.heldBills.length}
            onShowHeldBills={() => setShowHeldListSection(true)}
            receiptOpen={Boolean(receiptBill)}
            handleCompleteBill={handleCompleteBill}
          />
        </div>
      )}

      <RetailPosSubViews
        subView={subView}
        effectiveLang={effectiveLang}
        localState={localState}
        hashCheck={hashCheck}
        setReceiptBill={setReceiptBill}
        setReturnTargetBill={setReturnTargetBill}
        missedItemName={missedItemName}
        setMissedItemName={setMissedItemName}
        missedQty={missedQty}
        setMissedQty={setMissedQty}
        missedNote={missedNote}
        setMissedNote={setMissedNote}
        handleLogMissedSale={handleLogMissedSale}
      />

      <RetailPosLooseModal
        effectiveLang={effectiveLang}
        looseSku={looseSku}
        setLooseSku={setLooseSku}
        looseMode={looseMode}
        setLooseMode={setLooseMode}
        looseInput={looseInput}
        setLooseInput={setLooseInput}
        handleConfirmLooseAdd={handleConfirmLooseAdd}
        showBarcodeModal={showBarcodeModal}
        setShowBarcodeModal={setShowBarcodeModal}
        handleBarcodeOrEnter={handleBarcodeOrEnter}
      />

      {receiptBill && (
        <RetailReceiptModal
          bill={receiptBill}
          company={companySettings}
          lang={effectiveLang}
          onClose={() => setReceiptBill(null)}
          onNotify={onNotify}
        />
      )}

      {returnTargetBill && (
        <RetailReturnsVoidModal
          bill={returnTargetBill}
          credentials={localState.credentials}
          nextCreditNoteSeq={localState.creditNotes.length + 1}
          lang={effectiveLang}
          onComplete={(res) => {
            persistState({
              ...localState,
              bills: localState.bills.map((b) => (b.id === res.updatedBill.id ? res.updatedBill : b)),
              creditNotes: [res.creditNote, ...localState.creditNotes]
            });
            onPostSharedStockMovements?.(res.returnMovements);
            onPostSharedJournal?.(res.reversingJournal);
            recordAndQueueRetailAudit({
              tenantId: user.tenantId, outletId, tillId: activeTill?.id,
              action: res.creditNote.kind === 'VOID' ? 'RETAIL_VOID' : 'RETAIL_RETURN',
              entityType: 'retail_credit_note', entityId: res.creditNote.id,
              actorUid: user.uid, actorName: activeCashier?.displayName || user.displayName, actorRole: user.role,
              reason: res.creditNote.reason, amountINR: res.creditNote.totalCreditINR
            });
            void emitPosReturnOperationalEvents({
              tenantId: user.tenantId,
              shopId: outletId,
              shopLabel: companySettings.legalName || outletId,
              tillId: activeTill?.seriesPrefix || activeTill?.id,
              creditNote: res.creditNote,
              returnedUnits: res.returnMovements.reduce((s, m) => s + Math.abs(m.quantityDelta || 0), 0),
              isOnline
            });
            if (isOnline) {
              void import('../../lib/storageService')
                .then(({ commitRetailAtomicBillBatchInFirestore }) =>
                  flushRetailAuditQueueToFirestore({
                    tenantId: user.tenantId,
                    isOnline: true,
                    commitAtomicBatch: (ops) => commitRetailAtomicBillBatchInFirestore(user.tenantId, ops)
                  })
                )
                .catch(() => {});
            }
            setReturnTargetBill(null);
            if (res.startExchange) {
              setActiveExchangeCredit(res.creditNote);
              setSubView('POS');
            }
            onNotify(`Issued ${res.creditNote.creditNoteNumber} (${formatINR(res.creditNote.totalCreditINR)}).`);
          }}
          onClose={() => setReturnTargetBill(null)}
        />
      )}

      {activeTill && (
        <RetailPinLockModal
          isOpen={pinLocked}
          lang={effectiveLang}
          till={activeTill}
          currentDeviceFingerprint={deviceFp}
          credentials={localState.credentials}
          idleLockedReason={idleLockedReason}
          onUnlock={(matched, updatedCreds) => {
            setActiveCashier(matched);
            const perUser = loadPerUserLanguageAndTextSize(matched.uid, matched.role);
            applyAccessibilityAttributes(perUser.prefs);
            persistState({ ...localState, credentials: updatedCreds });
            setPinLocked(false);
            setIdleLockedReason(false);
            touchActivity();
            recordAndQueueRetailAudit({
              tenantId: user.tenantId, outletId, tillId: activeTill.id,
              action: 'RETAIL_TILL_OPEN', entityType: 'retail_till', entityId: activeTill.id,
              actorUid: matched.uid, actorName: matched.displayName, actorRole: matched.role,
              reason: `Unlocked ${activeTill.name}`
            });
          }}
          onFailedAttempt={(updatedCreds) => {
            persistState({ ...localState, credentials: updatedCreds });
            recordAndQueueRetailAudit({
              tenantId: user.tenantId, outletId, tillId: activeTill.id,
              action: 'RETAIL_PIN_FAILURE', entityType: 'retail_pin_audit', entityId: activeTill.id,
              actorUid: user.uid, actorName: user.displayName, actorRole: user.role,
              reason: `Failed PIN attempt on ${activeTill.name}`
            });
          }}
        />
      )}
    </div>
  );
};
