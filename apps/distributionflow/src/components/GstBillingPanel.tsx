import React, { useEffect, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import { Plus, Trash2, FileText, Smartphone, UserPlus, Clock, Zap } from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  CreditNote,
  DoorstepAdjustmentReasonCode,
  EstimateChallan,
  ExceptionPolicyMap,
  ExceptionRecord,
  GSTInvoice,
  RecordExceptionFlag,
  InventoryBatch,
  ProductSKU,
  Retailer,
  SalesOrder,
  TradeScheme,
  UserProfile
} from '../types/domain';
import { calculateGSTInvoice } from '../lib/gstEngine';
import { allocateStockFEFO } from '../lib/fefoEngine';
import { checkRetailerCreditLimit } from '../lib/orderToCashEngine';
import { calculateGstCreditNote } from '../lib/teamCompanyEngine';
import { downloadGstInvoicePdf, shareGstInvoicePdfOnWhatsApp } from '../lib/invoicePdfGenerator';
import { formatUnitConversionBadge } from '../lib/unitConversionEngine';
import {
  buildExceptionRecordAndFlag,
  DEFAULT_EXCEPTION_POLICIES,
  DetectedExceptionPrompt,
  detectInvoiceExceptions,
  evaluateExceptionAccess,
  EXCEPTION_META
} from '../lib/exceptionEngine';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';
import { createInlineProduct, createQuickInlineRetailer, getPendingDetailsRetailers } from '../lib/quickPurchaseEngine';
import { canSameDayEditOrCancelInvoice } from '../lib/quickSaleEngine';
import { QuickSalePanel } from './QuickSalePanel';
import { StepBillingWizard } from './StepBillingWizard';
import { DoorstepLineEdit } from '../lib/challanDoorstepEngine';
import { SameDayInvoiceEditModal } from './SameDayInvoiceEditModal';
import { InlineReasonModal } from './InlineReasonModal';
import { CreditNoteModal } from './CreditNoteModal';
import { InvoicePrintPreviewModal } from './InvoicePrintPreviewModal';
import { RecentInvoicesSidebar } from './RecentInvoicesSidebar';
import { clearDraft, formatDraftSavedTime, loadDraft, saveDraft } from '../lib/draftPersistenceEngine';
import { amountToIndianWords, formatINR } from '../lib/indianFormat';
import { hasPermission } from '../lib/rbac';
import { t } from '../lib/i18n';
import { NumericInput } from './NumericInput';
import { addDaysIst, getIstDateIso } from '../lib/istDate';

interface CartRow {
  id: string;
  skuId: string;
  qty: number;
  manualDiscountPercent: number;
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
  estimates?: EstimateChallan[];
  salesOrders?: SalesOrder[];
  creditNotes: CreditNote[];
  onCreateInvoice: (
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>,
    updatedBatches: InventoryBatch[],
    retailerId: string
  ) => Promise<GSTInvoice | null> | GSTInvoice | null | void;
  onCreateCreditNote: (note: CreditNote, invoice: GSTInvoice) => Promise<boolean> | boolean | void;
  onCancelInvoice?: (invoice: GSTInvoice, reason: string) => void;
  onQuickCollect?: (retailerId: string, balanceDue: number) => void;
  historyWindowDays?: number | null;
  onLoadOlderHistory?: () => void;
  exceptionPolicies?: ExceptionPolicyMap;
  onRecordException?: (record: ExceptionRecord) => void;
  onQuickCreateRetailer?: (retailer: Retailer) => void;
  onQuickCreateProduct?: (product: ProductSKU) => void;
  onEditRetailerDetails?: (retailer: Retailer) => void;
  onCompleteQuickSale?: (params: {
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>;
    paymentMode: 'CASH' | 'UPI' | 'CREDIT';
    walkInRetailer?: Retailer;
  }) => Promise<GSTInvoice | null>;
  onSaveEstimate?: (estimate: EstimateChallan, walkInRetailer?: Retailer) => void;
  onConvertEstimateToInvoice?: (
    estimate: EstimateChallan,
    invoiceDraft: Omit<GSTInvoice, 'invoiceNumber'>
  ) => Promise<GSTInvoice | null>;
  onSavePartyPrice?: (updatedRetailer: Retailer) => void;
  onConvertSalesOrderToInvoice?: (order: SalesOrder) => Promise<GSTInvoice | null>;
  onDoorstepAdjustChallan?: (
    challan: EstimateChallan,
    payload: { edits: DoorstepLineEdit[]; reasonCode: DoorstepAdjustmentReasonCode; notes: string }
  ) => void;
  onSameDayEditInvoice?: (
    invoice: GSTInvoice,
    payload: {
      editedItems: Array<{ sku: ProductSKU; qty: number; customRate: number; discountPercent: number }>;
      manualRoundOff: number | null;
      reason: string;
    }
  ) => boolean | void;
  newBillSignal?: number;
  onNotify: (msg: string) => void;
}

export const GstBillingPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  companySettings,
  sellerBranch,
  retailers,
  products,
  batches,
  schemes,
  invoices,
  estimates = [],
  salesOrders = [],
  creditNotes,
  onCreateInvoice,
  onCreateCreditNote,
  onCancelInvoice,
  onQuickCollect,
  historyWindowDays = 90,
  onLoadOlderHistory,
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  onRecordException,
  onQuickCreateRetailer,
  onQuickCreateProduct,
  onEditRetailerDetails,
  onCompleteQuickSale,
  onSaveEstimate,
  onConvertEstimateToInvoice,
  onSavePartyPrice,
  onConvertSalesOrderToInvoice,
  onDoorstepAdjustChallan,
  onSameDayEditInvoice,
  newBillSignal = 0,
  onNotify
}) => {
  const savedGstDraft = loadDraft<{ selectedRetailerId: string; invoiceDate: string; cart: CartRow[] }>(user.tenantId, 'gst_billing');
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(
    savedGstDraft?.data.selectedRetailerId || (retailers[0]?.id ?? '')
  );
  const [addSkuId, setAddSkuId] = useState<string>(products[0]?.id ?? '');
  const [addQty, setAddQty] = useState<number>(10);
  const [addDiscount, setAddDiscount] = useState<number>(0);
  const [cart, setCart] = useState<CartRow[]>(() =>
    savedGstDraft?.data.cart && savedGstDraft.data.cart.length > 0
      ? savedGstDraft.data.cart
      : products[0]
        ? [{ id: 'row-init', skuId: products[0].id, qty: 10, manualDiscountPercent: 0 }]
        : []
  );
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(savedGstDraft?.savedAt ?? null);

  useEffect(() => {
    if (newBillSignal > 0) {
      clearDraft(user.tenantId, 'gst_billing');
      clearDraft(user.tenantId, 'step_billing');
      setCart([]);
      setDraftSavedAt(null);
      if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 768 && onCompleteQuickSale) {
        setBillingViewMode('STEP_PHONE');
      }
    }
  }, [newBillSignal, user.tenantId, onCompleteQuickSale]);
  const [invoiceDate, setInvoiceDate] = useState<string>(() => getIstDateIso());
  const [pendingExceptionPrompt, setPendingExceptionPrompt] = useState<DetectedExceptionPrompt | null>(null);
  const [pendingDraftId, setPendingDraftId] = useState<string>('');
  const [showQuickCust, setShowQuickCust] = useState<boolean>(retailers.length === 0);
  const [quickCustName, setQuickCustName] = useState<string>('');
  const [quickCustPhone, setQuickCustPhone] = useState<string>('');
  const [quickCustPendingLater, setQuickCustPendingLater] = useState<boolean>(true);
  const [quickCustError, setQuickCustError] = useState<string | null>(null);
  const [showPendingDetailsList, setShowPendingDetailsList] = useState<boolean>(false);
  const [showQuickProd, setShowQuickProd] = useState<boolean>(products.length === 0);
  const [quickProdName, setQuickProdName] = useState<string>('');
  const [quickProdHsn, setQuickProdHsn] = useState<string>('');
  const [quickProdGst, setQuickProdGst] = useState<number>(18);
  const [quickProdUom, setQuickProdUom] = useState<ProductSKU['uom']>('PCS');
  const [quickProdPrice, setQuickProdPrice] = useState<number>(100);
  const [quickProdError, setQuickProdError] = useState<string | null>(null);
  const [billingViewMode, setBillingViewMode] = useState<'STEP_PHONE' | 'STANDARD' | 'QUICK_SALE'>(() => {
    if (typeof window !== 'undefined' && Boolean(onCompleteQuickSale)) {
      const bm = new URLSearchParams(window.location.search).get('billMode');
      if (bm === 'step') return 'STEP_PHONE';
      if (bm === 'quick' && onSaveEstimate && onConvertEstimateToInvoice) return 'QUICK_SALE';
      if (window.innerWidth > 0 && window.innerWidth < 768) return 'STEP_PHONE';
    }
    return 'STANDARD';
  });
  const [editingInvoice, setEditingInvoice] = useState<GSTInvoice | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const [printInvoice, setPrintInvoice] = useState<GSTInvoice | null>(null);
  const [printFormat, setPrintFormat] = useState<'A4' | 'THERMAL'>('A4');

  // Credit Note / Sales Return Modal State
  const [cnTargetInvoice, setCnTargetInvoice] = useState<GSTInvoice | null>(null);
  const [cancelInvoiceTarget, setCancelInvoiceTarget] = useState<GSTInvoice | null>(null);
  const [cnReason, setCnReason] = useState<CreditNote['reason']>('SALES_RETURN');
  const [cnTaxableAmount, setCnTaxableAmount] = useState<number>(0);
  const [cnNotes, setCnNotes] = useState<string>('');

  const selectedRetailer = retailers.find((r) => r.id === selectedRetailerId) ?? retailers[0];
  const sellerStateCode = companySettings.stateCode || sellerBranch.stateCode || '29';

  const handleSharePdfWhatsApp = async (inv: GSTInvoice) => {
    if (downloadingPdfId) return;
    setDownloadingPdfId(inv.id);
    try {
      const targetRet = retailers.find((r) => r.id === inv.retailerId);
      const { filename } = await shareGstInvoicePdfOnWhatsApp(inv, companySettings, targetRet);
      onNotify(`Downloaded ${filename} and opened WhatsApp with invoice summary & UPI pay link.`);
    } catch (err) {
      onNotify(`Could not share PDF: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleDownloadPdf = async (inv: GSTInvoice) => {
    if (downloadingPdfId) return;
    setDownloadingPdfId(inv.id);
    try {
      const targetRet = retailers.find((r) => r.id === inv.retailerId);
      const filename = await downloadGstInvoicePdf(inv, companySettings, targetRet);
      onNotify(`Downloaded A4 GST Invoice PDF (${filename}) with HSN Summary & UPI QR.`);
    } catch (err) {
      onNotify(`PDF generation failed: ${err instanceof Error ? err.message : 'Please try again.'}`);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  useEffect(() => {
    if (cart.length === 0) {
      clearDraft(user.tenantId, 'gst_billing');
      setDraftSavedAt(null);
      return;
    }
    const env = saveDraft(user.tenantId, 'gst_billing', {
      selectedRetailerId,
      invoiceDate,
      cart
    });
    setDraftSavedAt(env.savedAt);
  }, [user.tenantId, selectedRetailerId, invoiceDate, cart]);

  const pendingDetailsRetailers = getPendingDetailsRetailers(retailers);

  const handleQuickCreateCustomer = () => {
    if (!onQuickCreateRetailer) return;
    const res = createQuickInlineRetailer({
      name: quickCustName,
      phone: quickCustPhone,
      defaultStateCode: sellerStateCode,
      completeDetailsLater: quickCustPendingLater
    });
    if (!res.ok) {
      setQuickCustError(res.error);
      return;
    }
    setQuickCustError(null);
    onQuickCreateRetailer(res.retailer);
    setSelectedRetailerId(res.retailer.id);
    setQuickCustName('');
    setQuickCustPhone('');
    setShowQuickCust(false);
    onNotify(
      res.retailer.detailsPending
        ? `Added customer "${res.retailer.name}" (marked Complete details later). Ready to bill!`
        : `Added customer "${res.retailer.name}". Ready to bill!`
    );
  };

  const handleQuickCreateItem = () => {
    if (!onQuickCreateProduct) return;
    const res = createInlineProduct({
      name: quickProdName,
      hsnCode: quickProdHsn,
      gstRate: quickProdGst,
      uom: quickProdUom,
      price: quickProdPrice,
      principalId: 'pr-direct'
    });
    if (!res.ok) {
      setQuickProdError(res.error);
      return;
    }
    setQuickProdError(null);
    onQuickCreateProduct(res.product);
    setAddSkuId(res.product.id);
    setCart((prev) => [
      ...prev,
      { id: generateDocumentId('row'), skuId: res.product.id, qty: 1, manualDiscountPercent: 0 }
    ]);
    setQuickProdName('');
    setQuickProdHsn('');
    setQuickProdPrice(100);
    setShowQuickProd(false);
    onNotify(`Created product "${res.product.name}" inline and added to invoice cart.`);
  };

  const handleAddToCart = () => {
    const sku = products.find((p) => p.id === (addSkuId || products[0]?.id));
    if (!sku) return;
    const cleanQty = Math.max(1, addQty);
    const cleanDisc = Math.max(0, Math.min(50, addDiscount));

    setCart((prev) => {
      const existing = prev.find((r) => r.skuId === sku.id);
      if (existing) {
        return prev.map((r) =>
          r.skuId === sku.id
            ? { ...r, qty: r.qty + cleanQty, manualDiscountPercent: Math.max(r.manualDiscountPercent, cleanDisc) }
            : r
        );
      }
      return [...prev, { id: generateDocumentId('row'), skuId: sku.id, qty: cleanQty, manualDiscountPercent: cleanDisc }];
    });
  };

  const handleRemoveCartRow = (rowId: string) => {
    setCart((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleUpdateCartQty = (rowId: string, qty: number) => {
    setCart((prev) => prev.map((r) => (r.id === rowId ? { ...r, qty: Math.max(1, qty) } : r)));
  };

  const validCartItems = cart
    .map((row) => {
      const sku = products.find((p) => p.id === row.skuId);
      return sku ? { sku, qty: row.qty, manualDiscountPercent: row.manualDiscountPercent, rowId: row.id } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const gstPreview = selectedRetailer && validCartItems.length > 0
    ? calculateGSTInvoice(
        validCartItems.map((i) => ({
          sku: i.sku,
          qty: i.qty,
          manualDiscountPercent: i.manualDiscountPercent
        })),
        sellerStateCode,
        selectedRetailer.stateCode,
        schemes
      )
    : null;

  const creditCheck =
    selectedRetailer && gstPreview
      ? checkRetailerCreditLimit(selectedRetailer, gstPreview.grandTotal)
      : null;

  const finalizeGenerateInvoice = async (
    forcedInvoiceId?: string,
    exceptionFlag?: RecordExceptionFlag
  ) => {
    if (isGenerating || !selectedRetailer || !gstPreview || gstPreview.lines.length === 0) return;
    setIsGenerating(true);

    try {
      const effectiveDate = invoiceDate || getIstDateIso();
      const allowNegative = exceptionFlag?.type === 'NEGATIVE_STOCK';
      const allowExpired = exceptionFlag?.type === 'EXPIRED_BATCH' || allowNegative;

      let workingBatches = batches.map((b) => ({ ...b }));
      for (const line of gstPreview.lines) {
        const totalNeeded = line.qty + line.freeQty;
        const fefo = allocateStockFEFO(
          workingBatches,
          line.skuId,
          sellerBranch.id,
          totalNeeded,
          allowExpired ? '1900-01-01' : effectiveDate
        );
        if (!fefo.fulfilled && !allowNegative) {
          onNotify(
            `Insufficient non-expired stock for ${line.skuName}! Needed ${totalNeeded}, shortfall: ${fefo.shortfallQty}.`
          );
          return;
        }
        const deductMap = new Map(fefo.allocations.map((a) => [a.batchId, a.allocatedQty]));
        workingBatches = workingBatches.map((b) =>
          deductMap.has(b.id) ? { ...b, qtyAvailable: b.qtyAvailable - (deductMap.get(b.id) ?? 0) } : b
        );
      }

      const due = addDaysIst(effectiveDate, 15);

      const draftInv: Omit<GSTInvoice, 'invoiceNumber'> = {
        id: forcedInvoiceId || generateDocumentId('inv'),
        salesOrderId: `so-${Date.now()}`,
        retailerId: selectedRetailer.id,
        retailerName: selectedRetailer.name,
        retailerGstin: selectedRetailer.gstin,
        sellerName: companySettings.legalName,
        sellerGstin: companySettings.gstin || sellerBranch.gstin || '',
        sellerStateCode,
        buyerStateCode: selectedRetailer.stateCode,
        supplyType: gstPreview.supplyType,
        invoiceDate: effectiveDate,
        dueDate: due,
        lines: gstPreview.lines,
        totalTaxableValue: gstPreview.totalTaxableValue,
        totalCgst: gstPreview.totalCgst,
        totalSgst: gstPreview.totalSgst,
        totalIgst: gstPreview.totalIgst,
        totalCess: gstPreview.totalCess,
        roundOff: gstPreview.roundOff,
        grandTotal: gstPreview.grandTotal,
        amountPaid: 0,
        balanceDue: gstPreview.grandTotal,
        status: 'UNPAID',
        ...(exceptionFlag ? { exceptionOverride: exceptionFlag } : {})
      };

      const created = await onCreateInvoice(draftInv, workingBatches, selectedRetailer.id);
      if (!created) {
        return;
      }
      setPrintInvoice(created);
      clearDraft(user.tenantId, 'gst_billing');
      setDraftSavedAt(null);
      setCart([]);
      onNotify(
        `Multi-line GST Invoice ${created.invoiceNumber} (${gstPreview.lines.length} SKU(s), ${formatINR(created.grandTotal)}) created${exceptionFlag ? ` [Exception: ${EXCEPTION_META[exceptionFlag.type].shortLabel}]` : ''}.`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (isGenerating || !selectedRetailer || !gstPreview || gstPreview.lines.length === 0) return;
    const effectiveDate = invoiceDate || getIstDateIso();
    const draftId = generateDocumentId('inv');

    const detected = detectInvoiceExceptions({
      invoiceId: draftId,
      invoiceDate: effectiveDate,
      retailer: selectedRetailer,
      companySettings,
      warehouseId: sellerBranch.id,
      batches,
      products,
      lines: gstPreview.lines,
      grandTotal: gstPreview.grandTotal,
      existingInvoices: invoices
    });

    if (detected) {
      setPendingDraftId(draftId);
      setPendingExceptionPrompt(detected);
      return;
    }

    await finalizeGenerateInvoice(draftId);
  };

  const handleConfirmInvoiceException = async (reason: string) => {
    if (!pendingExceptionPrompt) return;
    const decision = evaluateExceptionAccess(user.role, pendingExceptionPrompt.type, exceptionPolicies);
    const { record, flag } = buildExceptionRecordAndFlag({
      prompt: pendingExceptionPrompt,
      reason,
      user,
      decision
    });
    const draftId = pendingDraftId;
    setPendingExceptionPrompt(null);
    onRecordException?.(record);
    await finalizeGenerateInvoice(draftId, flag);
  };

  const handleSubmitInvoiceExceptionForApproval = (reason: string) => {
    if (!pendingExceptionPrompt) return;
    const decision = evaluateExceptionAccess(user.role, pendingExceptionPrompt.type, exceptionPolicies);
    const { record } = buildExceptionRecordAndFlag({
      prompt: pendingExceptionPrompt,
      reason,
      user,
      decision
    });
    onRecordException?.(record);
    setPendingExceptionPrompt(null);
    onNotify(
      `Sent "${EXCEPTION_META[record.type].shortLabel}" request to Distributor Owner for 1-tap approval in Exceptions Register.`
    );
  };

  const openCreditNoteModal = (inv: GSTInvoice) => {
    setCnTargetInvoice(inv);
    setCnReason('SALES_RETURN');
    setCnTaxableAmount(Math.min(inv.totalTaxableValue, Math.round(inv.totalTaxableValue * 0.25) || inv.totalTaxableValue));
    setCnNotes('');
  };

  const cnPreview = cnTargetInvoice
    ? calculateGstCreditNote(
        cnTargetInvoice,
        cnTaxableAmount,
        cnReason,
        `CN/26-27/${String(creditNotes.length + 1).padStart(3, '0')}`,
        getIstDateIso(),
        cnNotes.trim() || undefined
      )
    : null;

  const handleCancelInvoice = (inv: GSTInvoice) => {
    if (!onCancelInvoice || inv.status === 'CANCELLED') return;
    const sameDay = canSameDayEditOrCancelInvoice(inv);
    if (!sameDay.allowed) {
      onNotify(sameDay.reason || 'Same-day cancel window closed. Issue a GST Credit Note instead.');
      return;
    }
    setCancelInvoiceTarget(inv);
  };

  const handleConfirmCreditNote = async () => {
    if (!cnTargetInvoice || !cnPreview || cnPreview.totalCredit <= 0) return;
    const ok = await onCreateCreditNote(cnPreview, cnTargetInvoice);
    if (ok === false) return;
    setCnTargetInvoice(null);
    onNotify(`GST Credit Note ${cnPreview.creditNoteNumber} (${formatINR(cnPreview.totalCredit)}) issued against ${cnTargetInvoice.invoiceNumber}.`);
  };



  const openEstimatesCount = estimates.filter((e) => e.status === 'OPEN').length;

  return (
    <div className="space-y-5">
      {onCompleteQuickSale && onSaveEstimate && onConvertEstimateToInvoice && (
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            data-testid="tab-step-billing-mode"
            onClick={() => setBillingViewMode('STEP_PHONE')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              billingViewMode === 'STEP_PHONE'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-indigo-800 hover:bg-indigo-50'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> {t(lang, 'stepBillingTab')}
          </button>
          <button
            type="button"
            data-testid="tab-advanced-billing-mode"
            onClick={() => setBillingViewMode('STANDARD')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              billingViewMode === 'STANDARD'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> {t(lang, 'advancedBillingTab')} ({invoices.length})
          </button>
          <button
            type="button"
            data-testid="tab-quick-sale-mode"
            onClick={() => setBillingViewMode('QUICK_SALE')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              billingViewMode === 'QUICK_SALE'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-amber-800 hover:bg-amber-50'
            }`}
          >
            <Zap className="h-3.5 w-3.5" /> {t(lang, 'quickSaleTab')}
            {openEstimatesCount > 0 && (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{openEstimatesCount}</span>
            )}
          </button>
        </div>
      )}

      {billingViewMode === 'STEP_PHONE' && onCompleteQuickSale && onSaveEstimate ? (
        <StepBillingWizard
          key={`step-bill-${newBillSignal}`}
          user={user}
          lang={lang}
          companySettings={companySettings}
          sellerBranch={sellerBranch}
          retailers={retailers}
          products={products}
          batches={batches}
          schemes={schemes}
          invoices={invoices}
          estimates={estimates}
          exceptionPolicies={exceptionPolicies}
          onQuickCreateRetailer={onQuickCreateRetailer}
          onSavePartyPrice={onSavePartyPrice}
          onCompleteQuickSale={onCompleteQuickSale}
          onSaveEstimate={onSaveEstimate}
          onRecordException={onRecordException}
          onPreviewInvoice={(inv) => setPrintInvoice(inv)}
          onNotify={onNotify}
        />
      ) : billingViewMode === 'QUICK_SALE' && onCompleteQuickSale && onSaveEstimate && onConvertEstimateToInvoice ? (
        <QuickSalePanel
          user={user}
          lang={lang}
          companySettings={companySettings}
          sellerBranch={sellerBranch}
          retailers={retailers}
          products={products}
          batches={batches}
          schemes={schemes}
          invoices={invoices}
          estimates={estimates}
          salesOrders={salesOrders}
          exceptionPolicies={exceptionPolicies}
          onCompleteQuickSale={onCompleteQuickSale}
          onSaveEstimate={onSaveEstimate}
          onConvertEstimateToInvoice={onConvertEstimateToInvoice}
          onSavePartyPrice={onSavePartyPrice}
          onConvertSalesOrderToInvoice={onConvertSalesOrderToInvoice}
          onDoorstepAdjustChallan={onDoorstepAdjustChallan}
          onRecordException={onRecordException}
          onPreviewInvoice={(inv) => setPrintInvoice(inv)}
          onNotify={onNotify}
        />
      ) : (
      <div className="grid min-w-0 max-w-full gap-5 lg:grid-cols-5 print:hidden">
        {/* Left 3 cols: Multi-Line Invoice Builder */}
        <div className="min-w-0 max-w-full rounded-2xl bg-white p-4 shadow-sm space-y-4 sm:p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <FileText className="h-4 w-4 text-indigo-600" /> {t(lang, 'billingHeader')}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {draftSavedAt && cart.length > 0 && (
                <span
                  data-testid="gst-billing-draft-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                >
                  {t(lang, 'draftRestoredBadge')} ({formatDraftSavedTime(draftSavedAt)})
                </span>
              )}
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                {cart.length} SKU(s) in Cart
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">Retailer / Buyer</label>
                {onQuickCreateRetailer && (
                  <button
                    type="button"
                    data-testid="toggle-inline-customer-btn"
                    onClick={() => {
                      setShowQuickCust((v) => !v);
                      setQuickCustError(null);
                    }}
                    className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    <UserPlus className="h-3 w-3" /> {showQuickCust ? 'Cancel' : '+ Quick Customer'}
                  </button>
                )}
              </div>
              <select
                aria-label="Select Retailer"
                value={selectedRetailer?.id ?? ''}
                onChange={(e) => setSelectedRetailerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
              {retailers.length === 0 && (
                <option value="">No customers yet — create one inline below</option>
              )}
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (State {r.stateCode} • {r.stateCode === sellerStateCode ? 'Intra-State CGST+SGST' : 'Inter-State IGST'})
                </option>
              ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Invoice Date</label>
              <input
                type="date"
                aria-label="Invoice Date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          {(showQuickCust || retailers.length === 0) && onQuickCreateRetailer && (
            <div
              data-testid="inline-customer-form"
              className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 text-xs space-y-2.5"
            >
              <p className="font-bold text-indigo-900">Quick New Customer (Name &amp; Phone Only)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="Quick Customer Name"
                  value={quickCustName}
                  onChange={(e) => { setQuickCustName(e.target.value); setQuickCustError(null); }}
                  placeholder="Customer / Shop Name *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  aria-label="Quick Customer Phone"
                  value={quickCustPhone}
                  onChange={(e) => { setQuickCustPhone(e.target.value); setQuickCustError(null); }}
                  placeholder="10-Digit Mobile *"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={quickCustPendingLater}
                    onChange={(e) => setQuickCustPendingLater(e.target.checked)}
                  />
                  Complete details later (GSTIN / address)
                </label>
                <button
                  type="button"
                  data-testid="save-inline-customer-btn"
                  onClick={handleQuickCreateCustomer}
                  className="rounded-xl bg-indigo-600 px-3.5 py-1.5 font-bold text-white hover:bg-indigo-700"
                >
                  Save &amp; Select Customer
                </button>
              </div>
              {quickCustError && <p className="font-semibold text-rose-600">{quickCustError}</p>}
            </div>
          )}

          {pendingDetailsRetailers.length > 0 && (
            <div
              data-testid="pending-customer-details-banner"
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-amber-900">
                  <Clock className="h-3.5 w-3.5" />
                  {pendingDetailsRetailers.length} Customer(s) Pending Full Details
                </span>
                <button
                  type="button"
                  onClick={() => setShowPendingDetailsList((v) => !v)}
                  className="rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-200"
                >
                  {showPendingDetailsList ? 'Hide List' : 'View Pending List'}
                </button>
              </div>
              {showPendingDetailsList && (
                <div className="space-y-1.5 pt-1">
                  {pendingDetailsRetailers.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{r.name}</p>
                        <p className="text-[11px] text-slate-500">Ph: {r.phone} • GSTIN / Address pending</p>
                      </div>
                      {onEditRetailerDetails && (
                        <button
                          type="button"
                          onClick={() => onEditRetailerDetails(r)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          Complete Details
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">Add Product SKU to Invoice Cart</p>
              {onQuickCreateProduct && (
                <button
                  type="button"
                  data-testid="toggle-billing-inline-item-btn"
                  onClick={() => {
                    setShowQuickProd((v) => !v);
                    setQuickProdError(null);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" /> {showQuickProd ? 'Cancel' : 'Quick Item'}
                </button>
              )}
            </div>

            {(showQuickProd || products.length === 0) && onQuickCreateProduct && (
              <div
                data-testid="billing-inline-item-form"
                className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-2"
              >
                <p className="font-bold text-emerald-900">Quick New Item (Name, HSN, GST%, Unit, Price)</p>
                <div className="grid gap-2 sm:grid-cols-5">
                  <input
                    type="text"
                    aria-label="Billing Quick Item Name"
                    value={quickProdName}
                    onChange={(e) => { setQuickProdName(e.target.value); setQuickProdError(null); }}
                    placeholder="Item Name *"
                    className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    aria-label="Billing Quick Item HSN"
                    value={quickProdHsn}
                    onChange={(e) => { setQuickProdHsn(e.target.value.replace(/\D/g, '').slice(0, 8)); setQuickProdError(null); }}
                    placeholder="HSN (4-8 digits) *"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                  />
                  <select
                    aria-label="Billing Quick Item GST"
                    value={quickProdGst}
                    onChange={(e) => setQuickProdGst(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-semibold"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>GST {r}%</option>
                    ))}
                  </select>
                  <select
                    aria-label="Billing Quick Item Unit"
                    value={quickProdUom}
                    onChange={(e) => setQuickProdUom(e.target.value as ProductSKU['uom'])}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-semibold"
                  >
                    {(['PCS', 'BOX', 'CASE', 'KG', 'LTR'] as const).map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="w-36">
                    <NumericInput
                      min={0.01}
                      allowDecimal
                      value={quickProdPrice}
                      onChange={setQuickProdPrice}
                      placeholder="Price (INR)"
                      ariaLabel="Billing Quick Item Price"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="save-billing-inline-item-btn"
                    onClick={handleQuickCreateItem}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                  >
                    Create &amp; Add to Cart
                  </button>
                </div>
                {quickProdError && <p className="font-semibold text-rose-600">{quickProdError}</p>}
              </div>
            )}

            <div className="space-y-2.5">
              <div className="min-w-0">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Select Item</label>
                <select
                  aria-label="Select Product SKU"
                  value={addSkuId || products[0]?.id || ''}
                  onChange={(e) => setAddSkuId(e.target.value)}
                  disabled={products.length === 0}
                  className="w-full min-w-0 max-w-full truncate rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium disabled:bg-slate-100"
                >
                  {products.length === 0 && <option value="">No items yet — create one inline above</option>}
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatINR(p.sellingPrice)}/{p.uom} • {p.gstRate}% GST{formatUnitConversionBadge(p) ? ` • ${formatUnitConversionBadge(p)}` : ''})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Quantity</label>
                  <NumericInput
                    min={1}
                    value={addQty}
                    onChange={setAddQty}
                    placeholder="Qty"
                    ariaLabel="Item Quantity"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Discount %</label>
                  <NumericInput
                    min={0}
                    max={50}
                    allowDecimal
                    value={addDiscount}
                    onChange={setAddDiscount}
                    placeholder="0"
                    ariaLabel="Item Discount Percent"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 sm:col-span-4"
                >
                  <Plus className="h-4 w-4" /> Add to Cart
                </button>
              </div>
            </div>
          </div>

          {gstPreview && gstPreview.lines.length > 0 ? (
            <div className="space-y-3">
              {/* Mobile Stacked Cart Cards (< 640px) — Zero Cramped Columns */}
              <div data-testid="mobile-invoice-cart-cards" className="space-y-2.5 sm:hidden">
                {gstPreview.lines.map((line, idx) => {
                  const rowId = validCartItems[idx]?.rowId ?? line.skuId;
                  return (
                    <div
                      key={`mob-${rowId}`}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-2.5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900 leading-snug">{line.skuName}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            HSN {line.hsnCode} • {line.gstRate}% GST • {formatINR(line.unitPrice)}/unit
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCartRow(rowId)}
                          aria-label={`Remove ${line.skuName}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-compact-touch="true"
                            onClick={() => handleUpdateCartQty(rowId, Math.max(1, line.qty - 1))}
                            aria-label={`Decrease qty for ${line.skuName}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-base font-bold text-slate-700"
                          >
                            −
                          </button>
                          <NumericInput
                            min={1}
                            value={line.qty}
                            onChange={(v) => handleUpdateCartQty(rowId, v)}
                            ariaLabel={`Cart Qty for ${line.skuName}`}
                            className="w-16 rounded-xl border border-slate-200 px-2 py-1.5 text-center text-sm font-bold"
                          />
                          <button
                            type="button"
                            data-compact-touch="true"
                            onClick={() => handleUpdateCartQty(rowId, line.qty + 1)}
                            aria-label={`Increase qty for ${line.skuName}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-base font-bold text-slate-700"
                          >
                            +
                          </button>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-slate-500">
                            Taxable: {formatINR(line.taxableValue)}
                            {line.discountPercent > 0 ? ` (${line.discountPercent}% Off)` : ''}
                            {line.freeQty > 0 ? ` (+${line.freeQty} Free)` : ''}
                          </p>
                          <p className="text-sm font-bold text-slate-900">{formatINR(line.lineTotal)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Desktop Cart Table (sm:+) */}
              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 sm:block">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2.5">SKU / HSN</th>
                      <th className="p-2.5">Qty</th>
                      <th className="p-2.5">Scheme</th>
                      <th className="p-2.5 text-right">Taxable</th>
                      <th className="p-2.5 text-right">Total</th>
                      <th className="p-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {gstPreview.lines.map((line, idx) => {
                      const rowId = validCartItems[idx]?.rowId ?? line.skuId;
                      return (
                        <tr key={rowId} className="border-t border-slate-100">
                          <td className="p-2.5">
                            <p className="font-medium text-slate-900">{line.skuName}</p>
                            <p className="text-[11px] text-slate-500">HSN {line.hsnCode} • {line.gstRate}% GST</p>
                          </td>
                          <td className="p-2.5">
                            <NumericInput
                              min={1}
                              value={line.qty}
                              onChange={(v) => handleUpdateCartQty(rowId, v)}
                              className="w-16 rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                            />
                          </td>
                          <td className="p-2.5 text-[11px] font-medium text-emerald-700">
                            {line.discountPercent > 0 ? `${line.discountPercent}% Off ` : ''}
                            {line.freeQty > 0 ? `+${line.freeQty} Free` : line.discountPercent === 0 ? '—' : ''}
                          </td>
                          <td className="p-2.5 text-right">{formatINR(line.taxableValue)}</td>
                          <td className="p-2.5 text-right font-semibold">{formatINR(line.lineTotal)}</td>
                          <td className="p-2.5 text-right">
                            <button
                              onClick={() => handleRemoveCartRow(rowId)}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50"
                              title="Remove line"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap justify-between gap-2"><span>Supply Type:</span><strong>{gstPreview.supplyType === 'INTRA_STATE' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}</strong></div>
                <div className="flex justify-between"><span>Total Taxable Value:</span><span>{formatINR(gstPreview.totalTaxableValue)}</span></div>
                {gstPreview.supplyType === 'INTRA_STATE' ? (
                  <>
                    <div className="flex justify-between"><span>Total CGST:</span><span>{formatINR(gstPreview.totalCgst)}</span></div>
                    <div className="flex justify-between"><span>Total SGST:</span><span>{formatINR(gstPreview.totalSgst)}</span></div>
                  </>
                ) : (
                  <div className="flex justify-between"><span>Total IGST:</span><span>{formatINR(gstPreview.totalIgst)}</span></div>
                )}
                <div className="flex justify-between"><span>Round Off:</span><span>{formatINR(gstPreview.roundOff)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Grand Total:</span><span>{formatINR(gstPreview.grandTotal)}</span>
                </div>
                <p className="pt-1 text-[11px] italic text-slate-600">
                  In Words: {amountToIndianWords(gstPreview.grandTotal)}
                </p>
              </div>

              {creditCheck && !creditCheck.allowed && (
                <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  Credit Limit Warning: Exceeds limit by {formatINR(creditCheck.excessAmount)}
                </div>
              )}

              {hasPermission(user, 'generate_gst_invoice') ? (
                <button
                  disabled={isGenerating}
                  onClick={() => void handleGenerateInvoice()}
                  className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isGenerating ? 'Allocating Invoice # & FEFO Stock...' : t(lang, 'generateInvoiceBtn')}
                </button>
              ) : (
                <p className="text-xs text-rose-600">Current role ({user.role}) cannot finalize GST invoices.</p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              Cart is empty. Select a SKU above and tap <strong>Add</strong> to build a multi-line GST invoice.
            </div>
          )}
        </div>

        <RecentInvoicesSidebar
          user={user}
          lang={lang}
          companySettings={companySettings}
          retailers={retailers}
          invoices={invoices}
          creditNotes={creditNotes}
          historyWindowDays={historyWindowDays}
          downloadingPdfId={downloadingPdfId}
          canSameDayEdit={Boolean(onSameDayEditInvoice)}
          canCancel={Boolean(onCancelInvoice)}
          onLoadOlderHistory={onLoadOlderHistory}
          onDownloadPdf={(inv) => void handleDownloadPdf(inv)}
          onSharePdfWhatsApp={(inv) => void handleSharePdfWhatsApp(inv)}
          onPreviewInvoice={(inv) => setPrintInvoice(inv)}
          onOpenCreditNote={openCreditNoteModal}
          onQuickCollect={onQuickCollect}
          onEditInvoice={(inv) => setEditingInvoice(inv)}
          onCancelInvoice={handleCancelInvoice}
        />
      </div>
      )}

      <CreditNoteModal
        targetInvoice={cnTargetInvoice}
        preview={cnPreview}
        reason={cnReason}
        setReason={setCnReason}
        taxableAmount={cnTaxableAmount}
        setTaxableAmount={setCnTaxableAmount}
        notes={cnNotes}
        setNotes={setCnNotes}
        onConfirm={handleConfirmCreditNote}
        onClose={() => setCnTargetInvoice(null)}
      />

      {editingInvoice && onSameDayEditInvoice && (
        <SameDayInvoiceEditModal
          invoice={editingInvoice}
          products={products}
          onConfirmEdit={(payload) => {
            const ok = onSameDayEditInvoice(editingInvoice, payload);
            if (ok !== false) setEditingInvoice(null);
          }}
          onClose={() => setEditingInvoice(null)}
        />
      )}

      <ExceptionOverrideDialog
        prompt={pendingExceptionPrompt}
        user={user}
        policies={exceptionPolicies}
        onConfirmProceed={handleConfirmInvoiceException}
        onSubmitForApproval={handleSubmitInvoiceExceptionForApproval}
        onClose={() => setPendingExceptionPrompt(null)}
      />

      <InvoicePrintPreviewModal
        invoice={printInvoice}
        lang={lang}
        companySettings={companySettings}
        retailers={retailers}
        printFormat={printFormat}
        setPrintFormat={setPrintFormat}
        downloadingPdfId={downloadingPdfId}
        onDownloadPdf={(inv) => void handleDownloadPdf(inv)}
        onSharePdfWhatsApp={(inv) => void handleSharePdfWhatsApp(inv)}
        onNotify={onNotify}
        onClose={() => setPrintInvoice(null)}
      />
      <InlineReasonModal
        open={Boolean(cancelInvoiceTarget)}
        lang={lang}
        testId="gst-cancel-invoice-modal"
        titleEn={`Cancel Invoice ${cancelInvoiceTarget?.invoiceNumber ?? ''}`}
        titleHinglish={`बिल ${cancelInvoiceTarget?.invoiceNumber ?? ''} रद्द करें`}
        descriptionEn="Enter a mandatory GST audit reason (minimum 3 characters)."
        descriptionHinglish="GST ऑडिट के लिए स्पष्ट कारण लिखें (कम से कम 3 अक्षर)।"
        defaultReason="Wrong buyer GSTIN / Duplicate entry"
        minLength={3}
        tone="danger"
        confirmLabelEn="Confirm Cancel"
        confirmLabelHinglish="बिल रद्द करें"
        onConfirm={(reason) => {
          if (cancelInvoiceTarget && onCancelInvoice) {
            onCancelInvoice(cancelInvoiceTarget, reason);
          }
          setCancelInvoiceTarget(null);
        }}
        onCancel={() => setCancelInvoiceTarget(null)}
      />
    </div>
  );
};
