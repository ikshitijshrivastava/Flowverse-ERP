import React, { useEffect, useMemo, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  EstimateChallan,
  ExceptionPolicyMap,
  ExceptionRecord,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  QuickSaleDocumentType,
  RecordExceptionFlag,
  Retailer,
  TradeScheme,
  UserProfile
} from '../types/domain';
import { buildEstimateChallanRecord, calculateQuickSaleTotals, createWalkInCashRetailer, WALKIN_RETAILER_ID } from '../lib/quickSaleEngine';
import {
  getDefaultDocumentTypeForCompany,
  getPartyRateSuggestion,
  getRecentCustomers,
  getRecentProducts,
  getTaxSchemeDisclaimer,
  setPartyCustomRate
} from '../lib/partyPricingEngine';
import { createQuickInlineRetailer } from '../lib/quickPurchaseEngine';
import {
  convertBasePriceToSelectedUomPrice,
  convertToBaseUnits,
  convertUnitPriceToBaseUnitPrice,
  formatUnitConversionBadge,
  getAvailableUnitsForSku,
  hasUnitConversion
} from '../lib/unitConversionEngine';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  detectInvoiceExceptions,
  evaluateExceptionAccess,
  EXCEPTION_META,
  QUICK_PICK_EXCEPTION_REASONS,
  validateExceptionReason
} from '../lib/exceptionEngine';

import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { VoiceSearchButton } from './VoiceSearchButton';
import { clearDraft, formatDraftSavedTime, loadDraft, saveDraft } from '../lib/draftPersistenceEngine';
import { t } from '../lib/i18n';
import { addDaysIst, getIstDateIso } from '../lib/istDate';
import { StepBillingCustomerStep } from './StepBillingCustomerStep';
import { StepBillingSuccessStep } from './StepBillingSuccessStep';

interface StepCartRow {
  rowId: string;
  sku: ProductSKU;
  qty: number;
  selectedUom: ProductSKU['uom'];
  customRate: number;
  discountPercent: number;
  rateSource: 'PARTY_PRICE_LIST' | 'LAST_INVOICE' | 'CATALOG_DEFAULT';
  lastInvoiceRef?: string;
}

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  sellerBranch: BranchWarehouse;
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  invoices: GSTInvoice[];
  estimates: EstimateChallan[];
  exceptionPolicies?: ExceptionPolicyMap;
  onQuickCreateRetailer?: (retailer: Retailer) => void;
  onSavePartyPrice?: (updatedRetailer: Retailer) => void;
  onCompleteQuickSale: (params: {
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    walkInRetailer?: Retailer;
  }) => Promise<GSTInvoice | null>;
  onSaveEstimate: (estimate: EstimateChallan, walkInRetailer?: Retailer) => void;
  onRecordException?: (record: ExceptionRecord) => void;
  onPreviewInvoice?: (inv: GSTInvoice) => void;
  onNotify: (msg: string) => void;
}

export const StepBillingWizard: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  sellerBranch,
  retailers,
  products,
  batches,
  schemes,
  invoices,
  estimates,
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onQuickCreateRetailer,
  onSavePartyPrice,
  onCompleteQuickSale,
  onSaveEstimate,
  onRecordException,
  onPreviewInvoice,
  onNotify
}) => {
  const sellerStateCode = companySettings.stateCode || sellerBranch.stateCode || '29';
  const defaultDocType = getDefaultDocumentTypeForCompany(companySettings);
  const taxDisclaimer = getTaxSchemeDisclaimer(companySettings);

  interface StepDraftPayload {
    step: 1 | 2 | 3;
    useWalkIn: boolean;
    selectedRetailerId: string;
    walkInName: string;
    walkInPhone: string;
    documentType: QuickSaleDocumentType;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    billDate: string;
    cart: StepCartRow[];
  }
  const initialDraft = loadDraft<StepDraftPayload>(user.tenantId, 'step_billing');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(initialDraft?.data.cart?.length ? initialDraft.data.step : 1);
  // Step 1: Customer
  const [customerSearch, setCustomerSearch] = useState('');
  const [useWalkIn, setUseWalkIn] = useState(initialDraft ? initialDraft.data.useWalkIn : retailers.length === 0);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(initialDraft?.data.selectedRetailerId || (retailers[0]?.id ?? ''));
  const [walkInName, setWalkInName] = useState(initialDraft?.data.walkInName || 'Walk-in / Cash Party');
  const [walkInPhone, setWalkInPhone] = useState(initialDraft?.data.walkInPhone || '');
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(initialDraft?.data.cart?.length ? initialDraft.savedAt : null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustError, setNewCustError] = useState<string | null>(null);

  // Step 2: Items
  const [itemSearch, setItemSearch] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [cart, setCart] = useState<StepCartRow[]>(() => initialDraft?.data.cart ?? []);

  // Step 3: Review
  const [documentType, setDocumentType] = useState<QuickSaleDocumentType>(initialDraft?.data.documentType ?? defaultDocType);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CREDIT'>(initialDraft?.data.paymentMode ?? 'CASH');
  const [billDate, setBillDate] = useState<string>(() => initialDraft?.data.billDate || getIstDateIso());
  const [useManualRoundOff, setUseManualRoundOff] = useState(false);
  const [manualRoundOff, setManualRoundOff] = useState(0);
  const [inlineExceptionReason, setInlineExceptionReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Step 4: Save & Share
  const [savedInvoice, setSavedInvoice] = useState<GSTInvoice | null>(null);
  const [savedEstimate, setSavedEstimate] = useState<EstimateChallan | null>(null);

  const existingWalkIn = retailers.find((r) => r.id === WALKIN_RETAILER_ID);
  const activeRetailer: Retailer = useWalkIn
    ? {
        ...(existingWalkIn ?? createWalkInCashRetailer(sellerStateCode)),
        name: walkInName.trim() || 'Walk-in / Cash Party',
        phone: walkInPhone.trim() || existingWalkIn?.phone || '9999999999'
      }
    : (retailers.find((r) => r.id === (selectedRetailerId || retailers[0]?.id)) ?? createWalkInCashRetailer(sellerStateCode));

  const recentCustomers = useMemo(() => getRecentCustomers(retailers, invoices, 5), [retailers, invoices]);
  const recentProducts = useMemo(() => getRecentProducts(products, invoices, 6), [products, invoices]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return retailers.slice(0, 10);
    return retailers
      .filter((r) => r.name.toLowerCase().includes(q) || r.phone.toLowerCase().includes(q) || (r.city ?? '').toLowerCase().includes(q))
      .slice(0, 12);
  }, [retailers, customerSearch]);

  const filteredProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 10);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q) ||
          p.hsnCode.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [products, itemSearch]);

  const handleQuickCreateCustomer = () => {
    const res = createQuickInlineRetailer({
      name: newCustName,
      phone: newCustPhone,
      defaultStateCode: sellerStateCode,
      completeDetailsLater: true
    });
    if (!res.ok) {
      setNewCustError(res.error);
      return;
    }
    setNewCustError(null);
    onQuickCreateRetailer?.(res.retailer);
    setUseWalkIn(false);
    setSelectedRetailerId(res.retailer.id);
    setShowNewCustomer(false);
    setNewCustName('');
    setNewCustPhone('');
    onNotify(`Added "${res.retailer.name}" (details marked complete later).`);
    setStep(2);
  };

  const addOrIncrementSku = (sku: ProductSKU) => {
    setCart((prev) => {
      const existing = prev.find((r) => r.sku.id === sku.id);
      if (existing) {
        return prev.map((r) => (r.rowId === existing.rowId ? { ...r, qty: r.qty + 1 } : r));
      }
      const suggestion = getPartyRateSuggestion(useWalkIn ? undefined : activeRetailer, sku, invoices);
      return [
        ...prev,
        {
          rowId: generateDocumentId('sbw'),
          sku,
          qty: 1,
          selectedUom: sku.uom,
          customRate: suggestion.suggestedRate,
          discountPercent: suggestion.defaultDiscountPercent,
          rateSource: suggestion.source,
          lastInvoiceRef: suggestion.lastInvoiceNumber
            ? `${suggestion.lastInvoiceNumber} (${suggestion.lastInvoiceDate})`
            : undefined
        }
      ];
    });
  };

  const decrementSku = (skuId: string) => {
    setCart((prev) => {
      const existing = prev.find((r) => r.sku.id === skuId);
      if (!existing) return prev;
      if (existing.qty <= 1) return prev.filter((r) => r.rowId !== existing.rowId);
      return prev.map((r) => (r.rowId === existing.rowId ? { ...r, qty: r.qty - 1 } : r));
    });
  };

  const handleSaveRateOnceForParty = (row: StepCartRow) => {
    if (useWalkIn || !onSavePartyPrice) return;
    const baseRate = convertUnitPriceToBaseUnitPrice(row.customRate, row.selectedUom, row.sku);
    const updated = setPartyCustomRate(activeRetailer, row.sku.id, baseRate);
    onSavePartyPrice(updated);
    setCart((prev) =>
      prev.map((r) => (r.rowId === row.rowId ? { ...r, rateSource: 'PARTY_PRICE_LIST' } : r))
    );
    onNotify(`Saved ${formatINR(baseRate)}/${row.sku.uom} permanently for ${activeRetailer.name} (Set rate once).`);
  };

  const totals = calculateQuickSaleTotals({
    items: cart.map((c) => ({
      sku: c.sku,
      qty: c.qty,
      selectedUom: c.selectedUom,
      customRate: c.customRate,
      discountPercent: c.discountPercent
    })),
    documentType,
    sellerStateCode,
    buyerStateCode: activeRetailer.stateCode || sellerStateCode,
    schemes,
    manualRoundOff: useManualRoundOff ? manualRoundOff : null,
    includeGstOnEstimate: false
  });

  // Live inline exception check on Step 3 (Review)
  const detectedReviewException = useMemo(() => {
    if (cart.length === 0) return null;
    const todayIso = getIstDateIso();
    if (documentType === 'ESTIMATE_CHALLAN') {
      if (totals.belowCostAlerts.length > 0) {
        const b = totals.belowCostAlerts[0];
        return {
          type: 'BELOW_COST_RATE' as const,
          title: 'Selling Below Purchase Cost',
          problemSummary: `${b.skuName} rate (${formatINR(b.enteredRate)}) is below purchase cost (${formatINR(b.purchasePrice)}).`,
          entityType: 'invoice' as const,
          entityId: 'draft-est',
          entityReference: activeRetailer.name,
          amountINR: totals.grandTotal
        };
      }
      if (billDate < todayIso) {
        return {
          type: 'BACKDATED_ENTRY' as const,
          title: 'Backdated Estimate / Challan',
          problemSummary: `Date (${billDate}) is earlier than today (${todayIso}).`,
          entityType: 'invoice' as const,
          entityId: 'draft-est',
          entityReference: activeRetailer.name,
          amountINR: totals.grandTotal
        };
      }
      return null;
    }

    const effectiveCompany: CompanySettings =
      documentType === 'BILL_OF_SUPPLY'
        ? { ...companySettings, gstin: companySettings.gstin || '29AABCU9603R1ZM' }
        : companySettings;

    return detectInvoiceExceptions({
      invoiceId: 'draft-step-inv',
      invoiceDate: billDate,
      todayIso,
      retailer: paymentMode === 'CREDIT' ? activeRetailer : { ...activeRetailer, creditLimit: 0 },
      companySettings: effectiveCompany,
      warehouseId: sellerBranch.id,
      batches,
      products,
      lines: totals.lines,
      grandTotal: totals.grandTotal,
      existingInvoices: invoices
    });
  }, [cart.length, documentType, totals, billDate, companySettings, paymentMode, activeRetailer, sellerBranch.id, batches, products, invoices]);

  const exceptionDecision = detectedReviewException
    ? evaluateExceptionAccess(user.role, detectedReviewException.type, exceptionPolicies)
    : null;

  const handleSaveBill = async () => {
    if (isSaving || cart.length === 0) return;

    let exceptionFlag: RecordExceptionFlag | undefined;
    if (detectedReviewException && exceptionDecision) {
      if (exceptionDecision.action === 'BLOCKED') {
        onNotify('Blocked by Owner Exception Policy. Contact your Owner or adjust the bill.');
        return;
      }
      const reasonCheck = validateExceptionReason(inlineExceptionReason);
      if (!reasonCheck.valid) {
        onNotify(reasonCheck.error || 'Please pick or type a short exception reason before saving.');
        return;
      }
      const { record, flag } = buildExceptionRecordAndFlag({
        prompt: { ...detectedReviewException, entityId: `inv-sw-${Date.now()}` },
        reason: inlineExceptionReason.trim(),
        user,
        decision: exceptionDecision
      });
      onRecordException?.(record);

      if (!exceptionDecision.canProceedImmediately) {
        onNotify(`Sent "${EXCEPTION_META[record.type].shortLabel}" request to Owner for 1-tap approval.`);
        return;
      }
      exceptionFlag = flag;
    }

    setIsSaving(true);
    try {
      const walkInToEnsure = useWalkIn && !existingWalkIn ? activeRetailer : undefined;

      if (documentType === 'ESTIMATE_CHALLAN') {
        const estNo = `EST/26-27/${String(estimates.length + 1).padStart(3, '0')}`;
        const est = buildEstimateChallanRecord({
          estimateNumber: estNo,
          documentLabel: 'ESTIMATE',
          retailer: activeRetailer,
          sellerStateCode,
          warehouseId: sellerBranch.id,
          date: billDate,
          totals,
          createdBy: user.displayName,
          exceptionOverride: exceptionFlag
        });
        onSaveEstimate(est, walkInToEnsure);
        clearDraft(user.tenantId, 'step_billing');
        setDraftSavedAt(null);
        setSavedEstimate(est);
        setSavedInvoice(null);
        setStep(4);
        return;
      }

      const dueDate = addDaysIst(billDate, paymentMode === 'CREDIT' ? 15 : 0);

      const draftInv: Omit<GSTInvoice, 'invoiceNumber'> = {
        id: generateDocumentId('inv-sw'),
        salesOrderId: `sw-${Date.now()}`,
        documentType: documentType === 'BILL_OF_SUPPLY' ? 'BILL_OF_SUPPLY' : 'TAX_INVOICE',
        paymentMode,
        retailerId: activeRetailer.id,
        retailerName: activeRetailer.name,
        retailerGstin: activeRetailer.gstin,
        sellerName: companySettings.legalName,
        sellerGstin: documentType === 'BILL_OF_SUPPLY' ? '' : (companySettings.gstin || sellerBranch.gstin || ''),
        sellerStateCode,
        buyerStateCode: activeRetailer.stateCode || sellerStateCode,
        supplyType: totals.supplyType,
        invoiceDate: billDate,
        dueDate,
        lines: totals.lines,
        totalTaxableValue: totals.totalTaxableValue,
        totalCgst: totals.totalCgst,
        totalSgst: totals.totalSgst,
        totalIgst: totals.totalIgst,
        totalCess: totals.totalCess,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
        amountPaid: 0,
        balanceDue: totals.grandTotal,
        status: 'UNPAID',
        ...(exceptionFlag ? { exceptionOverride: exceptionFlag } : {})
      };

      const created = await onCompleteQuickSale({
        invoiceDraft: draftInv,
        paymentMode,
        walkInRetailer: walkInToEnsure
      });
      if (!created) return;
      clearDraft(user.tenantId, 'step_billing');
      setDraftSavedAt(null);
      setSavedInvoice(created);
      setSavedEstimate(null);
      setInlineExceptionReason('');
      setStep(4);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (step === 4) return;
    if (cart.length === 0) {
      clearDraft(user.tenantId, 'step_billing');
      setDraftSavedAt(null);
      return;
    }
    const env = saveDraft<StepDraftPayload>(user.tenantId, 'step_billing', {
      step: step === 1 || step === 2 || step === 3 ? step : 2,
      useWalkIn,
      selectedRetailerId,
      walkInName,
      walkInPhone,
      documentType,
      paymentMode,
      billDate,
      cart
    });
    setDraftSavedAt(env.savedAt);
  }, [user.tenantId, step, useWalkIn, selectedRetailerId, walkInName, walkInPhone, documentType, paymentMode, billDate, cart]);

  const resetForNextBill = () => {
    clearDraft(user.tenantId, 'step_billing');
    setDraftSavedAt(null);
    setCart([]);
    setSavedInvoice(null);
    setSavedEstimate(null);
    setInlineExceptionReason('');
    setUseManualRoundOff(false);
    setManualRoundOff(0);
    setStep(1);
  };

  const stepsMeta: Array<{ num: 1 | 2 | 3 | 4; label: string }> = [
    { num: 1, label: lang === 'hi' ? 'ग्राहक' : lang === 'hinglish' ? 'Party चुनें' : 'Customer' },
    { num: 2, label: lang === 'hi' ? 'आइटम' : lang === 'hinglish' ? 'Items जोड़ें' : 'Items' },
    { num: 3, label: lang === 'hi' ? 'रिव्यू' : lang === 'hinglish' ? 'Review करें' : 'Review' },
    { num: 4, label: lang === 'hi' ? 'शेयर' : lang === 'hinglish' ? 'Share करें' : 'Share' }
  ];

  return (
    <div data-testid="step-billing-wizard" className="space-y-4 text-xs">
      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-white p-2.5 shadow-sm">
        {stepsMeta.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          const canJump = s.num < 4 && (s.num === 1 || s.num === 2 || (s.num === 3 && cart.length > 0));
          return (
            <button
              key={s.num}
              type="button"
              data-compact-touch="true"
              data-testid={`step-indicator-${s.num}`}
              disabled={!canJump && !active}
              onClick={() => {
                if (canJump) setStep(s.num);
              }}
              className={`flex min-h-[42px] flex-col items-center justify-center rounded-xl px-1 py-1.5 text-[11px] font-bold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : done
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-slate-50 text-slate-400'
              }`}
            >
              <span>{done ? '✓' : s.num}. {s.label}</span>
            </button>
          );
        })}
      </div>

      {draftSavedAt && step < 4 && (
        <div
          data-testid="step-billing-draft-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-[11px] font-semibold text-emerald-900"
        >
          <span>{t(lang, 'draftRestoredBadge')} ({formatDraftSavedTime(draftSavedAt)}) — safe across calls &amp; app switches</span>
          <button
            type="button"
            data-compact-touch="true"
            onClick={resetForNextBill}
            className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
          >
            {t(lang, 'clearDraftBtn')}
          </button>
        </div>
      )}

      {/* Composition / Unregistered Tax Scheme Banner */}
      {taxDisclaimer && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-semibold text-amber-900">
          {taxDisclaimer}
        </div>
      )}

      {step === 1 && (
        <StepBillingCustomerStep
          lang={lang}
          onQuickCreateRetailer={onQuickCreateRetailer}
          showNewCustomer={showNewCustomer}
          setShowNewCustomer={setShowNewCustomer}
          newCustName={newCustName}
          setNewCustName={setNewCustName}
          newCustPhone={newCustPhone}
          setNewCustPhone={setNewCustPhone}
          newCustError={newCustError}
          setNewCustError={setNewCustError}
          handleQuickCreateCustomer={handleQuickCreateCustomer}
          useWalkIn={useWalkIn}
          setUseWalkIn={setUseWalkIn}
          walkInName={walkInName}
          setWalkInName={setWalkInName}
          walkInPhone={walkInPhone}
          setWalkInPhone={setWalkInPhone}
          recentCustomers={recentCustomers}
          selectedRetailerId={selectedRetailerId}
          setSelectedRetailerId={setSelectedRetailerId}
          customerSearch={customerSearch}
          setCustomerSearch={setCustomerSearch}
          filteredCustomers={filteredCustomers}
          setStep={setStep}
          onNotify={onNotify}
        />
      )}

      {/* ==================== STEP 2: ITEMS ==================== */}
      {step === 2 && (
        <div data-testid="step-billing-step-2" className="space-y-4">
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-indigo-700">Customer: {activeRetailer.name}</p>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi' ? '2. आइटम जोड़ें' : lang === 'hinglish' ? '2. Items जोड़ें' : '2. Add Items'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Change Party
              </button>
            </div>

            {/* Search + Scan */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="step-item-search"
                  data-testid="step-item-search-input"
                  type="text"
                  aria-label="Step search items"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Search item name, SKU, HSN, or barcode..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3"
                />
              </div>
              <VoiceSearchButton
                lang={lang}
                testId="step-item-voice-btn"
                ariaLabel="Voice search items"
                onResult={setItemSearch}
                onError={onNotify}
              />
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white"
              >
                <ScanBarcode className="h-4 w-4" /> Scan
              </button>
            </div>

            {/* Recent Items Quick Tap Strip */}
            {recentProducts.length > 0 && !itemSearch.trim() && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent Items</p>
                <div className="flex flex-wrap gap-1.5">
                  {recentProducts.map((sku) => (
                    <button
                      key={sku.id}
                      type="button"
                      data-testid={`step-recent-item-${sku.id}`}
                      onClick={() => addOrIncrementSku(sku)}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-bold text-indigo-900 hover:bg-indigo-100"
                    >
                      <Plus className="h-3.5 w-3.5 text-indigo-600" />
                      <span>{sku.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Catalog Picker List with +/- Tap Controls & Last Rate Suggestion */}
            <div className="space-y-2.5">
              {filteredProducts.map((sku) => {
                const inCart = cart.find((c) => c.sku.id === sku.id);
                const rateSugg = getPartyRateSuggestion(useWalkIn ? undefined : activeRetailer, sku, invoices);
                return (
                  <div
                    key={sku.id}
                    data-testid={`step-item-card-${sku.id}`}
                    className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                      inCart ? 'border-indigo-400 bg-indigo-50/30' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900">{sku.name}</p>
                        <p className="text-[11px] text-slate-500">
                          HSN {sku.hsnCode} • {sku.gstRate}% GST • Std: {formatINR(sku.sellingPrice)}/{sku.uom}
                          {formatUnitConversionBadge(sku) ? ` • ${formatUnitConversionBadge(sku)}` : ''}
                        </p>
                        {rateSugg.source !== 'CATALOG_DEFAULT' && (
                          <p
                            data-testid={`last-rate-suggestion-${sku.id}`}
                            className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900"
                          >
                            <Sparkles className="h-3 w-3 text-amber-600" />
                            {rateSugg.source === 'PARTY_PRICE_LIST'
                              ? `Party Rate: ${formatINR(rateSugg.suggestedRate)}/${sku.uom}`
                              : `Last rate for ${activeRetailer.name}: ${formatINR(rateSugg.suggestedRate)}/${sku.uom}`}
                          </p>
                        )}
                      </div>

                      {/* Large + / - Stepper */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {inCart ? (
                          <>
                            <button
                              type="button"
                              data-testid={`step-minus-${sku.id}`}
                              onClick={() => decrementSku(sku.id)}
                              aria-label={`Decrease ${sku.name}`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-[28px] text-center text-sm font-extrabold text-indigo-900">
                              {inCart.qty}
                            </span>
                            <button
                              type="button"
                              data-testid={`step-plus-${sku.id}`}
                              onClick={() => addOrIncrementSku(sku)}
                              aria-label={`Increase ${sku.name}`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            data-testid={`step-add-${sku.id}`}
                            onClick={() => addOrIncrementSku(sku)}
                            className="flex min-h-[44px] items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                          >
                            <Plus className="h-4 w-4" /> Add
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Active Cart Controls: Unit Chips (Box / Pcs), Editable Rate & "Set rate once" */}
                    {inCart && (
                      <div className="space-y-2 border-t border-indigo-100 pt-2.5">
                        {hasUnitConversion(sku) && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                              {getAvailableUnitsForSku(sku).map((u) => (
                                <button
                                  key={u}
                                  type="button"
                                  data-testid={`step-unit-chip-${sku.id}-${u}`}
                                  onClick={() => {
                                    const nextRate =
                                      u === inCart.selectedUom
                                        ? inCart.customRate
                                        : u === sku.purchaseUom
                                          ? convertBasePriceToSelectedUomPrice(inCart.customRate, u, sku)
                                          : convertUnitPriceToBaseUnitPrice(inCart.customRate, inCart.selectedUom, sku);
                                    setCart((prev) =>
                                      prev.map((x) =>
                                        x.rowId === inCart.rowId ? { ...x, selectedUom: u, customRate: nextRate } : x
                                      )
                                    );
                                  }}
                                  className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-bold ${
                                    inCart.selectedUom === u
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-700'
                                  }`}
                                >
                                  {u}
                                </button>
                              ))}
                            </div>
                            <span className="text-[11px] font-semibold text-slate-600">
                              = {convertToBaseUnits(inCart.qty, inCart.selectedUom, sku)} {sku.uom}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:items-end">
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Rate ({inCart.selectedUom})
                            </label>
                            <NumericInput
                              min={0.01}
                              allowDecimal
                              value={inCart.customRate}
                              onChange={(v) =>
                                setCart((prev) =>
                                  prev.map((x) => (x.rowId === inCart.rowId ? { ...x, customRate: v } : x))
                                )
                              }
                              ariaLabel={`Step Rate for ${sku.name}`}
                              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">Disc %</label>
                            <NumericInput
                              min={0}
                              max={50}
                              allowDecimal
                              value={inCart.discountPercent}
                              onChange={(v) =>
                                setCart((prev) =>
                                  prev.map((x) => (x.rowId === inCart.rowId ? { ...x, discountPercent: v } : x))
                                )
                              }
                              ariaLabel={`Step Discount for ${sku.name}`}
                              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                            />
                          </div>
                          {!useWalkIn && onSavePartyPrice && (
                            <button
                              type="button"
                              data-testid={`save-party-rate-btn-${sku.id}`}
                              onClick={() => handleSaveRateOnceForParty(inCart)}
                              className="col-span-2 flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 sm:col-span-1"
                            >
                              <BookmarkCheck className="h-3.5 w-3.5" /> Set Rate Once
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sticky Bottom Continue Bar */}
          <div className="sticky bottom-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-4 text-white shadow-xl md:static">
            <div>
              <p className="text-[11px] text-slate-300">{cart.length} item(s) selected</p>
              <p className="text-lg font-bold">{formatINR(totals.grandTotal)}</p>
            </div>
            <button
              type="button"
              data-testid="step-goto-review-btn"
              disabled={cart.length === 0}
              onClick={() => setStep(3)}
              className="flex min-h-[46px] items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-400 disabled:opacity-40"
            >
              Next: Review <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: REVIEW & INLINE EXCEPTION ==================== */}
      {step === 3 && (
        <div data-testid="step-billing-step-3" className="space-y-4">
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi' ? '3. रिव्यू और पेमेंट' : lang === 'hinglish' ? '3. Bill Review और Payment' : '3. Review & Payment'}
                </h2>
                <p className="text-[11px] text-slate-500">Party: <strong>{activeRetailer.name}</strong></p>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit Items
              </button>
            </div>

            {/* Document Type Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['TAX_INVOICE', 'Tax Invoice'],
                ['BILL_OF_SUPPLY', 'Bill of Supply'],
                ['ESTIMATE_CHALLAN', 'Estimate']
              ] as const).map(([dt, lbl]) => (
                <button
                  key={dt}
                  type="button"
                  data-testid={`step-doc-${dt}`}
                  onClick={() => setDocumentType(dt)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-bold ${
                    documentType === dt
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Payment Mode & Date */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {documentType !== 'ESTIMATE_CHALLAN' && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Payment Mode</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['CASH', 'UPI', 'CREDIT'] as const).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        data-testid={`step-paymode-${pm}`}
                        onClick={() => setPaymentMode(pm)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                          paymentMode === pm
                            ? pm === 'CREDIT'
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {pm === 'CASH' ? 'Cash' : pm === 'UPI' ? 'UPI' : 'Credit'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Bill Date</label>
                <input
                  type="date"
                  aria-label="Step Bill Date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            {/* Items Summary */}
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
              {cart.map((row, idx) => (
                <div key={row.rowId} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{row.sku.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {row.qty} {row.selectedUom} × {formatINR(row.customRate)}
                      {row.discountPercent > 0 ? ` (${row.discountPercent}% off)` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{formatINR(totals.lines[idx]?.lineTotal ?? 0)}</span>
                    <button
                      type="button"
                      data-compact-touch="true"
                      onClick={() => setCart((prev) => prev.filter((x) => x.rowId !== row.rowId))}
                      aria-label={`Remove ${row.sku.name}`}
                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals & Round-Off */}
            <div className="rounded-xl bg-slate-50 p-4 space-y-1.5">
              <div className="flex justify-between"><span>Taxable Value</span><span>{formatINR(totals.totalTaxableValue)}</span></div>
              {!totals.isTaxExemptDocument ? (
                totals.supplyType === 'INTRA_STATE' ? (
                  <>
                    <div className="flex justify-between"><span>CGST</span><span>{formatINR(totals.totalCgst)}</span></div>
                    <div className="flex justify-between"><span>SGST</span><span>{formatINR(totals.totalSgst)}</span></div>
                  </>
                ) : (
                  <div className="flex justify-between"><span>IGST</span><span>{formatINR(totals.totalIgst)}</span></div>
                )
              ) : (
                <div className="flex justify-between text-amber-800"><span>GST (Bill of Supply / Estimate)</span><strong>₹0.00</strong></div>
              )}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-slate-600">
                  <input
                    type="checkbox"
                    checked={useManualRoundOff}
                    onChange={(e) => {
                      setUseManualRoundOff(e.target.checked);
                      if (e.target.checked) setManualRoundOff(totals.roundOff);
                    }}
                  />
                  Round-Off
                </label>
                {useManualRoundOff ? (
                  <NumericInput
                    allowDecimal
                    allowNegative
                    value={manualRoundOff}
                    onChange={setManualRoundOff}
                    ariaLabel="Step Manual Round Off"
                    className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right font-bold"
                  />
                ) : (
                  <span>{formatINR(totals.roundOff)}</span>
                )}
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                <span>Grand Total</span><span>{formatINR(totals.grandTotal)}</span>
              </div>
            </div>

            {/* INLINE EXCEPTION PROMPT (Zero Popup Clutter on Phones!) */}
            {detectedReviewException && exceptionDecision && (
              <div
                data-testid="step-inline-exception-box"
                className="rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-4 space-y-3"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-extrabold text-amber-950">
                      Exception Detected: {detectedReviewException.title}
                    </p>
                    <p className="mt-0.5 text-amber-900">{detectedReviewException.problemSummary}</p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-indigo-900">
                      <ShieldAlert className="h-3.5 w-3.5" /> {exceptionDecision.helperNote}
                    </p>
                  </div>
                </div>

                {exceptionDecision.action !== 'BLOCKED' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PICK_EXCEPTION_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          data-compact-touch="true"
                          onClick={() => setInlineExceptionReason(r)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            inlineExceptionReason === r
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-amber-200 bg-white text-slate-700'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      aria-label="Inline Exception Reason"
                      value={inlineExceptionReason}
                      onChange={(e) => setInlineExceptionReason(e.target.value)}
                      placeholder="Mandatory short reason (min 5 chars)..."
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Sticky Save Button */}
            <div className="mobile-sticky-save">
              <button
                type="button"
                data-testid="step-save-bill-btn"
                disabled={
                  isSaving ||
                  cart.length === 0 ||
                  exceptionDecision?.action === 'BLOCKED' ||
                  (Boolean(detectedReviewException) && !validateExceptionReason(inlineExceptionReason).valid)
                }
                onClick={() => void handleSaveBill()}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-40"
              >
                <CheckCircle2 className="h-5 w-5" />
                {isSaving
                  ? 'Saving...'
                  : detectedReviewException && exceptionDecision
                    ? exceptionDecision.buttonLabel
                    : documentType === 'ESTIMATE_CHALLAN'
                      ? 'Save Estimate & Continue'
                      : `Save ${documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'Invoice'} (${paymentMode})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 4 && (savedInvoice || savedEstimate) && (
        <StepBillingSuccessStep
          savedInvoice={savedInvoice}
          savedEstimate={savedEstimate}
          retailers={retailers}
          activeRetailer={activeRetailer}
          companySettings={companySettings}
          onPreviewInvoice={onPreviewInvoice}
          onNotify={onNotify}
          resetForNextBill={resetForNextBill}
        />
      )}

      {showScanner && (
        <BarcodeScannerModal
          onDetected={(code) => {
            setShowScanner(false);
            const clean = code.trim().toLowerCase();
            const found = products.find(
              (p) => (p.barcode && p.barcode.toLowerCase() === clean) || p.skuCode.toLowerCase() === clean
            );
            if (found) addOrIncrementSku(found);
            else setItemSearch(code);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
