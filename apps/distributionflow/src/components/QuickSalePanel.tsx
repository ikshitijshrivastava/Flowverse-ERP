import React, { useEffect, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  AlertTriangle, ArrowRightLeft, BookmarkCheck, CheckCircle2, Download, Edit3, FileText,
  MessageCircle, Plus, Printer, ScanBarcode, Search, Trash2, UserCheck, Zap
} from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  DoorstepAdjustmentReasonCode,
  EstimateChallan,
  ExceptionPolicyMap,
  ExceptionRecord,
  GSTInvoice,
  InventoryBatch,
  ProductSKU,
  QuickSaleDocumentType,
  RecordExceptionFlag,
  Retailer,
  SalesOrder,
  TradeScheme,
  UserProfile
} from '../types/domain';
import {
  buildEstimateChallanRecord,
  calculateQuickSaleTotals,
  convertEstimateToInvoiceDraft,
  createWalkInCashRetailer,
  WALKIN_RETAILER_ID
} from '../lib/quickSaleEngine';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  DetectedExceptionPrompt,
  detectInvoiceExceptions,
  evaluateExceptionAccess,
  EXCEPTION_META
} from '../lib/exceptionEngine';
import { downloadGstInvoicePdf, shareGstInvoicePdfOnWhatsApp } from '../lib/invoicePdfGenerator';
import { t } from '../lib/i18n';
import {
  convertBasePriceToSelectedUomPrice,
  convertToBaseUnits,
  convertUnitPriceToBaseUnitPrice,
  formatUnitConversionBadge,
  getAvailableUnitsForSku,
  hasUnitConversion
} from '../lib/unitConversionEngine';
import { formatINR } from '../lib/indianFormat';
import { NumericInput } from './NumericInput';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { VoiceSearchButton } from './VoiceSearchButton';
import { clearDraft, formatDraftSavedTime, loadDraft, saveDraft } from '../lib/draftPersistenceEngine';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';
import { ChallanDoorstepEditModal } from './ChallanDoorstepEditModal';
import { DoorstepLineEdit } from '../lib/challanDoorstepEngine';
import {
  getDefaultDocumentTypeForCompany,
  getPartyRateSuggestion,
  setPartyCustomRate
} from '../lib/partyPricingEngine';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface QuickCartLine {
  rowId: string;
  sku: ProductSKU;
  qty: number;
  selectedUom: ProductSKU['uom'];
  customRate: number;
  discountPercent: number;
}

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  companySettings: CompanySettings;
  sellerBranch: BranchWarehouse;
  retailers: Retailer[];
  products: ProductSKU[];
  batches: InventoryBatch[];
  schemes: TradeScheme[];
  invoices: GSTInvoice[];
  estimates: EstimateChallan[];
  salesOrders?: SalesOrder[];
  exceptionPolicies?: ExceptionPolicyMap;
  onCompleteQuickSale: (params: {
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    walkInRetailer?: Retailer;
  }) => Promise<GSTInvoice | null>;
  onSaveEstimate: (estimate: EstimateChallan, walkInRetailer?: Retailer) => void;
  onConvertEstimateToInvoice: (
    estimate: EstimateChallan,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>
  ) => Promise<GSTInvoice | null>;
  onRecordException?: (record: ExceptionRecord) => void;
  onSavePartyPrice?: (updatedRetailer: Retailer) => void;
  onConvertSalesOrderToInvoice?: (order: SalesOrder) => Promise<GSTInvoice | null>;
  onDoorstepAdjustChallan?: (
    challan: EstimateChallan,
    payload: { edits: DoorstepLineEdit[]; reasonCode: DoorstepAdjustmentReasonCode; notes: string }
  ) => void;
  onPreviewInvoice?: (inv: GSTInvoice) => void;
  onNotify: (msg: string) => void;
}

export const QuickSalePanel: React.FC<Props> = ({
  user,
  lang = 'en',
  companySettings,
  sellerBranch,
  retailers,
  products,
  batches,
  schemes,
  invoices,
  estimates,
  salesOrders = [],
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onCompleteQuickSale,
  onSaveEstimate,
  onConvertEstimateToInvoice,
  onRecordException,
  onSavePartyPrice,
  onConvertSalesOrderToInvoice,
  onDoorstepAdjustChallan,
  onPreviewInvoice,
  onNotify
}) => {
  const sellerStateCode = companySettings.stateCode || sellerBranch.stateCode || '29';
  const [useWalkIn, setUseWalkIn] = useState<boolean>(true);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(retailers[0]?.id ?? '');
  const [walkInName, setWalkInName] = useState<string>('Walk-in / Cash Party');
  const [walkInPhone, setWalkInPhone] = useState<string>('');
  const [documentType, setDocumentType] = useState<QuickSaleDocumentType>(() => getDefaultDocumentTypeForCompany(companySettings));
  const [doorstepTarget, setDoorstepTarget] = useState<EstimateChallan | null>(null);
  const [estimateSubLabel, setEstimateSubLabel] = useState<'ESTIMATE' | 'DELIVERY_CHALLAN'>('ESTIMATE');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CREDIT'>('CASH');
  const [saleDate, setSaleDate] = useState<string>(() => getIstDateIso());
  const [itemSearch, setItemSearch] = useState<string>('');
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const savedQsDraft = loadDraft<{ useWalkIn: boolean; selectedRetailerId: string; walkInName: string; walkInPhone: string; documentType: QuickSaleDocumentType; paymentMode: 'CASH' | 'UPI' | 'CREDIT'; saleDate: string; cart: QuickCartLine[] }>(user.tenantId, 'quick_sale');
  const [cart, setCart] = useState<QuickCartLine[]>(() => savedQsDraft?.data.cart ?? []);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(savedQsDraft?.data.cart?.length ? savedQsDraft.savedAt : null);
  const [useManualRoundOff, setUseManualRoundOff] = useState<boolean>(false);
  const [manualRoundOff, setManualRoundOff] = useState<number>(0);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState<GSTInvoice | null>(null);
  const [pendingException, setPendingException] = useState<DetectedExceptionPrompt | null>(null);
  const [pendingDraftId, setPendingDraftId] = useState<string>('');
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);

  useEffect(() => {
    if (cart.length === 0) {
      clearDraft(user.tenantId, 'quick_sale');
      setDraftSavedAt(null);
      return;
    }
    const env = saveDraft(user.tenantId, 'quick_sale', {
      useWalkIn,
      selectedRetailerId,
      walkInName,
      walkInPhone,
      documentType,
      paymentMode,
      saleDate,
      cart
    });
    setDraftSavedAt(env.savedAt);
  }, [user.tenantId, useWalkIn, selectedRetailerId, walkInName, walkInPhone, documentType, paymentMode, saleDate, cart]);

  const existingWalkIn = retailers.find((r) => r.id === WALKIN_RETAILER_ID);
  const activeRetailer: Retailer = useWalkIn
    ? {
        ...(existingWalkIn ?? createWalkInCashRetailer(sellerStateCode)),
        name: walkInName.trim() || 'Walk-in / Cash Party',
        phone: walkInPhone.trim() || existingWalkIn?.phone || '9999999999'
      }
    : (retailers.find((r) => r.id === (selectedRetailerId || retailers[0]?.id)) ?? createWalkInCashRetailer(sellerStateCode));

  const searchResults = itemSearch.trim()
    ? products
        .filter((p) => {
          const q = itemSearch.trim().toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.skuCode.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.toLowerCase().includes(q)) ||
            p.hsnCode.toLowerCase().includes(q)
          );
        })
        .slice(0, 8)
    : products.slice(0, 6);

  const addProductToCart = (sku: ProductSKU) => {
    setCart((prev) => {
      const existing = prev.find((r) => r.sku.id === sku.id);
      if (existing) {
        return prev.map((r) => (r.rowId === existing.rowId ? { ...r, qty: r.qty + 1 } : r));
      }
      const sugg = getPartyRateSuggestion(useWalkIn ? undefined : activeRetailer, sku, invoices);
      return [
        ...prev,
        {
          rowId: generateDocumentId('qsc'),
          sku,
          qty: 1,
          selectedUom: sku.uom,
          customRate: sugg.suggestedRate,
          discountPercent: sugg.defaultDiscountPercent
        }
      ];
    });
    setItemSearch('');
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

  const finalizeSubmit = async (draftId: string, exceptionFlag?: RecordExceptionFlag) => {
    if (isSaving || cart.length === 0) return;
    setIsSaving(true);
    try {
      const effectiveDate = saleDate || getIstDateIso();
      const walkInToEnsure = useWalkIn && !existingWalkIn ? activeRetailer : undefined;

      if (documentType === 'ESTIMATE_CHALLAN') {
        const prefix = estimateSubLabel === 'ESTIMATE' ? 'EST/26-27/' : 'DC/26-27/';
        const estNo = `${prefix}${String(estimates.length + 1).padStart(3, '0')}`;
        const estRecord = buildEstimateChallanRecord({
          estimateNumber: estNo,
          documentLabel: estimateSubLabel,
          retailer: activeRetailer,
          sellerStateCode,
          warehouseId: sellerBranch.id,
          date: effectiveDate,
          totals,
          createdBy: user.displayName,
          exceptionOverride: exceptionFlag
        });
        onSaveEstimate(estRecord, walkInToEnsure);
        clearDraft(user.tenantId, 'quick_sale');
        setDraftSavedAt(null);
        setCart([]);
        onNotify(`Saved ${estimateSubLabel === 'ESTIMATE' ? 'Estimate' : 'Delivery Challan'} ${estNo} (${formatINR(estRecord.grandTotal)}). Tap "Convert to Invoice" anytime.`);
        return;
      }

      const dueDate = addDaysIst(effectiveDate, paymentMode === 'CREDIT' ? 15 : 0);

      const draftInv: Omit<GSTInvoice, 'invoiceNumber'> = {
        id: draftId,
        salesOrderId: `qs-${Date.now()}`,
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
        invoiceDate: effectiveDate,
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
      clearDraft(user.tenantId, 'quick_sale');
      setDraftSavedAt(null);
      setLastCreatedInvoice(created);
      setCart([]);
      setUseManualRoundOff(false);
      setManualRoundOff(0);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrimarySubmit = async () => {
    if (cart.length === 0 || isSaving) return;
    const draftId = generateDocumentId('inv-qs');
    const effectiveDate = saleDate || getIstDateIso();
    const todayIso = getIstDateIso();

    // Check Below-Cost Rate or Backdated Entry on Estimates too!
    if (documentType === 'ESTIMATE_CHALLAN') {
      if (totals.belowCostAlerts.length > 0) {
        const b = totals.belowCostAlerts[0];
        setPendingDraftId(draftId);
        setPendingException({
          type: 'BELOW_COST_RATE',
          title: 'Selling Below Purchase Cost',
          problemSummary: `${b.skuName} edited rate (${formatINR(b.enteredRate)}) is below purchase cost (${formatINR(b.purchasePrice)}).`,
          entityType: 'invoice',
          entityId: draftId,
          entityReference: `${activeRetailer.name} (${formatINR(totals.grandTotal)})`,
          amountINR: totals.grandTotal
        });
        return;
      }
      if (effectiveDate < todayIso) {
        setPendingDraftId(draftId);
        setPendingException({
          type: 'BACKDATED_ENTRY',
          title: 'Backdated Estimate / Challan',
          problemSummary: `Document date (${effectiveDate}) is earlier than today (${todayIso}).`,
          entityType: 'invoice',
          entityId: draftId,
          entityReference: activeRetailer.name,
          amountINR: totals.grandTotal
        });
        return;
      }
      await finalizeSubmit(draftId);
      return;
    }

    // Full exception detection for Tax Invoice / Bill of Supply (skip MISSING_GSTIN for Bill of Supply since it is for composition/unregistered sellers!)
    const effectiveCompanyForCheck: CompanySettings =
      documentType === 'BILL_OF_SUPPLY'
        ? { ...companySettings, gstin: companySettings.gstin || '29AABCU9603R1ZM' }
        : companySettings;

    const detected = detectInvoiceExceptions({
      invoiceId: draftId,
      invoiceDate: effectiveDate,
      todayIso,
      retailer: paymentMode === 'CREDIT' ? activeRetailer : { ...activeRetailer, creditLimit: 0 },
      companySettings: effectiveCompanyForCheck,
      warehouseId: sellerBranch.id,
      batches,
      products,
      lines: totals.lines,
      grandTotal: totals.grandTotal,
      existingInvoices: invoices
    });

    if (detected) {
      setPendingDraftId(draftId);
      setPendingException(detected);
      return;
    }

    await finalizeSubmit(draftId);
  };

  const handleConfirmException = async (reason: string) => {
    if (!pendingException) return;
    const decision = evaluateExceptionAccess(user.role, pendingException.type, exceptionPolicies);
    const { record, flag } = buildExceptionRecordAndFlag({
      prompt: pendingException,
      reason,
      user,
      decision
    });
    const draftId = pendingDraftId;
    setPendingException(null);
    onRecordException?.(record);
    await finalizeSubmit(draftId, flag);
  };

  const handleSubmitExceptionForApproval = (reason: string) => {
    if (!pendingException) return;
    const decision = evaluateExceptionAccess(user.role, pendingException.type, exceptionPolicies);
    const { record } = buildExceptionRecordAndFlag({
      prompt: pendingException,
      reason,
      user,
      decision
    });
    onRecordException?.(record);
    setPendingException(null);
    onNotify(`Sent "${EXCEPTION_META[record.type].shortLabel}" request to Owner for 1-tap approval in Exceptions Register.`);
  };

  const handleConvertEstimate = async (est: EstimateChallan) => {
    const draft = convertEstimateToInvoiceDraft({
      estimate: est,
      companySettings,
      products,
      schemes
    });
    const created = await onConvertEstimateToInvoice(est, draft);
    if (created) {
      setLastCreatedInvoice(created);
    }
  };

  const handleDownloadLastPdf = async (inv: GSTInvoice) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const targetRet = retailers.find((r) => r.id === inv.retailerId);
      const fname = await downloadGstInvoicePdf(inv, companySettings, targetRet);
      onNotify(`Downloaded ${inv.documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'Tax Invoice'} PDF (${fname}).`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSharePdfOnWhatsApp = async (inv: GSTInvoice) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const targetRet = retailers.find((r) => r.id === inv.retailerId) ?? {
        ...activeRetailer,
        phone: walkInPhone || activeRetailer.phone
      };
      const { filename } = await shareGstInvoicePdfOnWhatsApp(inv, companySettings, targetRet);
      onNotify(`Downloaded ${filename} and opened WhatsApp with invoice summary & UPI pay link.`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const openEstimates = estimates.filter((e) => e.status === 'OPEN');
  const activeDeliveryChallans = estimates.filter(
    (e) => e.documentLabel === 'DELIVERY_CHALLAN' && e.status !== 'CANCELLED'
  );
  const convertibleSalesOrders = salesOrders.filter((o) => o.status === 'DRAFT' || o.status === 'APPROVED');

  return (
    <div className="space-y-5 text-xs" data-testid="quick-sale-panel">
      {/* Instant Share Banner for Last Completed Quick Sale */}
      {lastCreatedInvoice && (
        <div
          data-testid="quick-sale-success-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="font-bold text-emerald-950">
                {lastCreatedInvoice.documentType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'Invoice'}{' '}
                {lastCreatedInvoice.invoiceNumber} — {formatINR(lastCreatedInvoice.grandTotal)} ({lastCreatedInvoice.status})
              </p>
              <p className="text-[11px] text-emerald-800">
                {lastCreatedInvoice.retailerName} • Mode: {lastCreatedInvoice.paymentMode ?? 'CREDIT'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadLastPdf(lastCreatedInvoice)}
              className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> {downloadingPdf ? 'Building...' : 'Download PDF'}
            </button>
            <button
              type="button"
              data-testid="qs-share-pdf-whatsapp-btn"
              disabled={downloadingPdf}
              onClick={() => void handleSharePdfOnWhatsApp(lastCreatedInvoice)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" /> {t(lang, 'qsSharePdfWhatsapp')}
            </button>
            {onPreviewInvoice && (
              <button
                type="button"
                onClick={() => onPreviewInvoice(lastCreatedInvoice)}
                className="flex items-center gap-1 rounded-xl bg-white px-3 py-2 font-bold text-slate-700 hover:bg-slate-100"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main 1-Screen Quick Sale Builder */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">{t(lang, 'qsTitle')}</h2>
                {draftSavedAt && (
                  <span data-testid="qs-draft-badge" className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {t(lang, 'draftRestoredBadge')} ({formatDraftSavedTime(draftSavedAt)})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {t(lang, 'qsSubtitle')}
              </p>
            </div>
          </div>

          {/* Document Type Switcher: Tax Invoice | Bill of Supply | Estimate / Challan */}
          <div className="flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
            {([
              ['TAX_INVOICE', t(lang, 'qsTaxInvoice')],
              ['BILL_OF_SUPPLY', t(lang, 'qsBillOfSupply')],
              ['ESTIMATE_CHALLAN', t(lang, 'qsEstimateChallan')]
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                data-testid={`qs-doctype-${val}`}
                onClick={() => setDocumentType(val)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  documentType === val ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Customer Mode: Walk-in / Cash Party OR {t(lang, 'qsExistingRetailer')} + Date */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="qs-walkin-btn"
                onClick={() => setUseWalkIn(true)}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  useWalkIn ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <UserCheck className="h-4 w-4" /> {t(lang, 'qsWalkInParty')}
              </button>
              <button
                type="button"
                onClick={() => setUseWalkIn(false)}
                disabled={retailers.length === 0}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold disabled:opacity-40 ${
                  !useWalkIn ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Existing Retailer
              </button>
            </div>
            {useWalkIn ? (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Walk-in Customer Name"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Cash Party / Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                />
                <input
                  type="tel"
                  aria-label="Walk-in Customer Phone"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="Phone (for WhatsApp)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <select
                aria-label="Quick Sale Retailer"
                value={selectedRetailerId || retailers[0]?.id || ''}
                onChange={(e) => setSelectedRetailerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
              >
                {retailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Due: {formatINR(r.outstandingBalance)})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="md:col-span-4 space-y-1.5">
            {documentType === 'ESTIMATE_CHALLAN' ? (
              <>
                <label className="block font-semibold text-slate-600">Provisional Label</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['ESTIMATE', 'DELIVERY_CHALLAN'] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setEstimateSubLabel(lbl)}
                      className={`rounded-xl border py-2 text-[11px] font-bold ${
                        estimateSubLabel === lbl
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {lbl === 'ESTIMATE' ? 'Estimate' : 'Delivery Challan'}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label className="block font-semibold text-slate-600">Payment Mode</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['CASH', 'UPI', 'CREDIT'] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      data-testid={`qs-paymode-${pm}`}
                      onClick={() => setPaymentMode(pm)}
                      className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                        paymentMode === pm
                          ? pm === 'CREDIT'
                            ? 'border-amber-600 bg-amber-600 text-white'
                            : 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pm === 'CASH' ? t(lang, 'qsCash') : pm === 'UPI' ? t(lang, 'qsUpi') : t(lang, 'qsCredit')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="block font-semibold text-slate-600">Date</label>
            <input
              type="date"
              aria-label="Quick Sale Date"
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Item Search + Scan Bar */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Quick Sale Item Search"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Search item by name, SKU, HSN, or barcode..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs"
              />
            </div>
            <VoiceSearchButton
              lang={lang}
              testId="qs-item-voice-btn"
              ariaLabel="Voice search items"
              onResult={setItemSearch}
              onError={onNotify}
            />
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <ScanBarcode className="h-4 w-4" /> Scan
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {searchResults.map((sku) => (
                <button
                  key={sku.id}
                  type="button"
                  onClick={() => addProductToCart(sku)}
                  className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50"
                >
                  <Plus className="h-3 w-3 text-indigo-600" />
                  <span>{sku.name}</span>
                  <span className="text-slate-400">({formatINR(sku.sellingPrice)})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Editable Cart Lines (Qty + Custom Rate + Below-Cost Warning + Manual Round-Off) */}
        {cart.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
            Tap any item above (or scan barcode) to start a Quick Sale.
          </div>
        ) : (
          <div className="space-y-3">
            {cart.map((row, idx) => {
              const lineCalc = totals.lines[idx];
              const isBelowCost = row.sku.purchasePrice > 0 && row.customRate < row.sku.purchasePrice;
              return (
                <div
                  key={row.rowId}
                  className={`rounded-xl border p-3 space-y-2 ${isBelowCost ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{row.sku.name}</p>
                      <p className="text-[11px] text-slate-500">
                        HSN {row.sku.hsnCode} • {totals.isTaxExemptDocument ? '0% (No GST)' : `${row.sku.gstRate}% GST`}
                        {row.sku.purchasePrice > 0 ? ` • Cost: ${formatINR(row.sku.purchasePrice)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{formatINR(lineCalc?.lineTotal ?? 0)}</span>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((x) => x.rowId !== row.rowId))}
                        aria-label={`Remove ${row.sku.name}`}
                        className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {hasUnitConversion(row.sku) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-indigo-50/70 px-3 py-1.5 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-indigo-900">Sell Unit ({formatUnitConversionBadge(row.sku)}):</span>
                        {getAvailableUnitsForSku(row.sku).map((u) => (
                          <button
                            key={u}
                            type="button"
                            data-testid={`qs-unit-${row.sku.id}-${u}`}
                            onClick={() => {
                              const nextRate =
                                u === row.selectedUom
                                  ? row.customRate
                                  : u === row.sku.purchaseUom
                                    ? convertBasePriceToSelectedUomPrice(row.customRate, u, row.sku)
                                    : convertUnitPriceToBaseUnitPrice(row.customRate, row.selectedUom, row.sku);
                              setCart((prev) =>
                                prev.map((x) =>
                                  x.rowId === row.rowId ? { ...x, selectedUom: u, customRate: nextRate } : x
                                )
                              );
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              row.selectedUom === u
                                ? 'bg-indigo-600 text-white'
                                : 'bg-white text-slate-700 hover:bg-indigo-100'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                      <span className="font-semibold text-slate-700">
                        Deducts {convertToBaseUnits(row.qty, row.selectedUom, row.sku)} {row.sku.uom}
                      </span>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Qty ({row.selectedUom})</label>
                      <NumericInput
                        min={1}
                        value={row.qty}
                        onChange={(v) => setCart((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, qty: Math.max(1, v) } : x)))}
                        ariaLabel={`Quick Sale Qty for ${row.sku.name}`}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Rate (Editable)</label>
                      <NumericInput
                        min={0.01}
                        allowDecimal
                        value={row.customRate}
                        onChange={(v) => setCart((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, customRate: v } : x)))}
                        ariaLabel={`Quick Sale Rate for ${row.sku.name}`}
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-bold ${isBelowCost ? 'border-amber-500 text-amber-900' : 'border-slate-200'}`}
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Discount %</label>
                      <NumericInput
                        min={0}
                        max={50}
                        allowDecimal
                        value={row.discountPercent}
                        onChange={(v) => setCart((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, discountPercent: v } : x)))}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                                    {!useWalkIn && onSavePartyPrice && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-compact-touch="true"
                        onClick={() => {
                          const baseRate = convertUnitPriceToBaseUnitPrice(row.customRate, row.selectedUom, row.sku);
                          onSavePartyPrice(setPartyCustomRate(activeRetailer, row.sku.id, baseRate));
                          onNotify(`Saved ${formatINR(baseRate)}/${row.sku.uom} for ${activeRetailer.name} (Set rate once).`);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        <BookmarkCheck className="h-3 w-3" /> Save Rate for {activeRetailer.name}
                      </button>
                    </div>
                  )}
                  {isBelowCost && (
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" /> Below purchase cost ({formatINR(row.sku.purchasePrice)}) — requires a short Exception Reason on save.
                    </p>
                  )}
                </div>
              );
            })}

            {/* Round-Off Control + Grand Total & Primary CTA */}
            <div className="sticky bottom-16 z-20 rounded-xl bg-slate-900 p-4 text-white shadow-lg space-y-3 md:static">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <span>
                  Subtotal: {formatINR(totals.totalTaxableValue)}
                  {!totals.isTaxExemptDocument && (
                    <> • Tax: {formatINR(totals.totalCgst + totals.totalSgst + totals.totalIgst + totals.totalCess)}</>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={useManualRoundOff}
                      onChange={(e) => {
                        setUseManualRoundOff(e.target.checked);
                        if (e.target.checked) setManualRoundOff(totals.roundOff);
                      }}
                    />
                    Edit Round-Off:
                  </label>
                  {useManualRoundOff ? (
                    <NumericInput
                      allowDecimal
                      allowNegative
                      value={manualRoundOff}
                      onChange={setManualRoundOff}
                      ariaLabel="Manual Round Off"
                      className="w-20 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-right text-xs font-bold text-white"
                    />
                  ) : (
                    <span className="font-mono">{totals.roundOff >= 0 ? `+${totals.roundOff.toFixed(2)}` : totals.roundOff.toFixed(2)}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-slate-400">
                    {documentType === 'BILL_OF_SUPPLY'
                      ? 'Bill of Supply (0% GST)'
                      : documentType === 'ESTIMATE_CHALLAN'
                        ? `${estimateSubLabel === 'ESTIMATE' ? 'Estimate' : 'Delivery Challan'} (No GST / Non-Ledger)`
                        : `GST Tax Invoice • ${paymentMode}`}
                  </p>
                  <p className="text-lg font-bold">Total: {formatINR(totals.grandTotal)}</p>
                </div>
                <button
                  type="button"
                  data-testid="qs-complete-sale-btn"
                  disabled={isSaving}
                  onClick={() => void handlePrimarySubmit()}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-400 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isSaving
                    ? 'Saving...'
                    : documentType === 'ESTIMATE_CHALLAN'
                      ? t(lang, 'qsSaveEstimate')
                      : documentType === 'BILL_OF_SUPPLY'
                        ? `${t(lang, 'qsBillOfSupply')} (${paymentMode})`
                        : `${t(lang, 'qsCompleteSale')} (${paymentMode})`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Open Estimates & Delivery Challans — One-Tap Convert to Invoice */}
      {openEstimates.length > 0 && (
        <div
          data-testid="open-estimates-list"
          className="rounded-2xl bg-white p-5 shadow-sm space-y-3"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileText className="h-4 w-4 text-indigo-600" /> Open Estimates &amp; Challans ({openEstimates.length})
          </h3>
          <div className="space-y-2">
            {openEstimates.map((est) => (
              <div
                key={est.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {est.estimateNumber} • {est.documentLabel === 'ESTIMATE' ? 'Estimate' : 'Challan'} — {est.retailerName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {est.date} • {est.lines.length} item(s) • <strong>{formatINR(est.grandTotal)}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {est.documentLabel === 'DELIVERY_CHALLAN' && onDoorstepAdjustChallan && (
                    <button
                      type="button"
                      data-testid={`doorstep-edit-challan-${est.id}`}
                      onClick={() => setDoorstepTarget(est)}
                      className="flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Doorstep Edit
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`convert-estimate-btn-${est.id}`}
                    onClick={() => void handleConvertEstimate(est)}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700"
                  >
                    <ArrowRightLeft className="h-4 w-4" /> {t(lang, 'qsConvertToInvoice')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Converted Delivery Challans — Doorstep Short / Damage Edit (Auto-Creates Credit Note) */}
      {activeDeliveryChallans.filter((c) => c.status === 'CONVERTED').length > 0 && onDoorstepAdjustChallan && (
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Edit3 className="h-4 w-4 text-amber-600" /> Dispatched Delivery Challans (Doorstep Short/Damage → Auto Credit Note)
          </h3>
          {activeDeliveryChallans
            .filter((c) => c.status === 'CONVERTED')
            .map((ch) => (
              <div key={ch.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {ch.estimateNumber} → {ch.convertedInvoiceNumber} ({ch.retailerName})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Total: {formatINR(ch.grandTotal)}
                    {ch.linkedCreditNoteNumber ? ` • Auto CN: ${ch.linkedCreditNoteNumber}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid={`doorstep-edit-challan-${ch.id}`}
                  onClick={() => setDoorstepTarget(ch)}
                  className="flex items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-2 font-bold text-white hover:bg-amber-700"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Rate / Short Qty (Auto CN)
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Open Sales Orders — One-Tap Convert to Invoice */}
      {convertibleSalesOrders.length > 0 && onConvertSalesOrderToInvoice && (
        <div
          data-testid="quick-sale-convertible-orders"
          className="rounded-2xl bg-white p-5 shadow-sm space-y-3"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileText className="h-4 w-4 text-emerald-600" /> Open Sales Orders — 1-Tap Convert to Invoice ({convertibleSalesOrders.length})
          </h3>
          <div className="space-y-2">
            {convertibleSalesOrders.slice(0, 6).map((so) => (
              <div key={so.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {so.orderNumber} — {so.retailerName ?? so.retailerId}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {so.orderDate} • {so.lines.length} item(s) • <strong>{formatINR(so.estimatedTotal)}</strong> ({so.status})
                  </p>
                </div>
                <button
                  type="button"
                  data-testid={`convert-so-1tap-${so.id}`}
                  onClick={() => {
                    void onConvertSalesOrderToInvoice(so).then((created) => {
                      if (created) setLastCreatedInvoice(created);
                    });
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  <ArrowRightLeft className="h-4 w-4" /> Convert to Invoice
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {doorstepTarget && onDoorstepAdjustChallan && (
        <ChallanDoorstepEditModal
          challan={doorstepTarget}
          linkedInvoice={
            invoices.find(
              (i) =>
                (doorstepTarget.convertedInvoiceId && i.id === doorstepTarget.convertedInvoiceId) ||
                (doorstepTarget.convertedInvoiceNumber && i.invoiceNumber === doorstepTarget.convertedInvoiceNumber) ||
                i.salesOrderId === doorstepTarget.id
            ) ?? null
          }
          onConfirmAdjustment={(payload) => {
            onDoorstepAdjustChallan(doorstepTarget, payload);
            setDoorstepTarget(null);
          }}
          onClose={() => setDoorstepTarget(null)}
        />
      )}

      <ExceptionOverrideDialog
        prompt={pendingException}
        user={user}
        policies={exceptionPolicies}
        onConfirmProceed={handleConfirmException}
        onSubmitForApproval={handleSubmitExceptionForApproval}
        onClose={() => setPendingException(null)}
      />

      {showScanner && (
        <BarcodeScannerModal
          onDetected={(code) => {
            setShowScanner(false);
            const clean = code.trim().toLowerCase();
            const matched = products.find(
              (p) => (p.barcode && p.barcode.toLowerCase() === clean) || p.skuCode.toLowerCase() === clean
            );
            if (matched) addProductToCart(matched);
            else setItemSearch(code);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
