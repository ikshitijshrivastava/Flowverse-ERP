import React, { useEffect, useState } from 'react';
import { generateDocumentId } from '../lib/idGenerator';
import {
  AlertTriangle, CheckCircle2, FileCheck2, Plus, QrCode, ScanBarcode, Search, Trash2, UserPlus, Zap
} from 'lucide-react';
import {
  AppLanguage,
  BranchWarehouse,
  CompanySettings,
  ExceptionPolicyMap,
  ExceptionRecord,
  InventoryBatch,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  RecordExceptionFlag,
  StockMovement,
  UserProfile
} from '../types/domain';
import {
  buildQuickPurchaseBillPayload,
  createInlineProduct,
  createInlineSupplier,
  QuickPurchaseLineInput
} from '../lib/quickPurchaseEngine';
import { formatINR, validateOptionalGstinWithChecksum } from '../lib/indianFormat';
import { t } from '../lib/i18n';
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
  DetectedExceptionPrompt,
  evaluateExceptionAccess,
  EXCEPTION_META
} from '../lib/exceptionEngine';
import { addMoney, mulMoney, pctMoney, sumMoney } from '../lib/moneyMath';
import { NumericInput } from './NumericInput';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { VoiceSearchButton } from './VoiceSearchButton';
import { clearDraft, formatDraftSavedTime, loadDraft, saveDraft } from '../lib/draftPersistenceEngine';
import { EInvoiceQrScannerModal } from './EInvoiceQrScannerModal';
import {
  findDuplicateEInvoiceBill,
  ParsedEInvoiceQr,
  suggestTaxableUnitPriceFromEInvoiceTotal
} from '../lib/einvoiceQrEngine';
import { ExceptionOverrideDialog } from './ExceptionOverrideDialog';
import { getIstDateIso } from '../lib/istDate';

interface DraftQuickLine {
  rowId: string;
  sku: ProductSKU;
  qty: number;
  purchasePrice: number;
  enteredUom: ProductSKU['uom'];
  batchNumber: string;
  expiryDate: string;
  rackLocation: string;
}

interface Props {
  user: UserProfile;
  lang?: AppLanguage;
  companySettings: CompanySettings;
  branches: BranchWarehouse[];
  principals: PrincipalCompany[];
  products: ProductSKU[];
  purchaseInvoices: PurchaseInvoice[];
  exceptionPolicies?: ExceptionPolicyMap;
  initialOpenEInvoiceScanner?: boolean;
  onSaveQuickPurchaseBill: (payload: {
    purchaseInvoice: PurchaseInvoice;
    newBatches: InventoryBatch[];
    stockMovements: StockMovement[];
    inlineSupplier?: PrincipalCompany;
    inlineProducts?: ProductSKU[];
  }) => void;
  onRecordException?: (record: ExceptionRecord) => void;
  onNotify: (msg: string) => void;
}

export const QuickPurchaseBillPanel: React.FC<Props> = ({
  user,
  lang = 'en',
  companySettings,
  branches,
  principals,
  products,
  purchaseInvoices,
  exceptionPolicies = DEFAULT_EXCEPTION_POLICIES,
  initialOpenEInvoiceScanner = false,
  onSaveQuickPurchaseBill,
  onRecordException,
  onNotify
}) => {
  const savedQpbDraft = loadDraft<{ supplierId: string; warehouseId: string; billNumber: string; billDate: string; lines: DraftQuickLine[] }>(user.tenantId, 'quick_purchase');
  const [supplierId, setSupplierId] = useState<string>(savedQpbDraft?.data.supplierId || (principals[0]?.id ?? ''));
  const [warehouseId, setWarehouseId] = useState<string>(savedQpbDraft?.data.warehouseId || (branches[0]?.id ?? 'br-hq-01'));
  const [billNumber, setBillNumber] = useState<string>(savedQpbDraft?.data.billNumber || '');
  const [billDate, setBillDate] = useState<string>(() => savedQpbDraft?.data.billDate || getIstDateIso());

  const [showNewSupplier, setShowNewSupplier] = useState<boolean>(principals.length === 0);
  const [newSupName, setNewSupName] = useState<string>('');
  const [newSupPhone, setNewSupPhone] = useState<string>('');
  const [newSupGstin, setNewSupGstin] = useState<string>('');
  const [newSupError, setNewSupError] = useState<string | null>(null);
  const [createdInlineSupplier, setCreatedInlineSupplier] = useState<PrincipalCompany | null>(null);

  const [showNewItem, setShowNewItem] = useState<boolean>(false);
  const [itemSearch, setItemSearch] = useState<string>('');
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemHsn, setNewItemHsn] = useState<string>('');
  const [newItemGst, setNewItemGst] = useState<number>(18);
  const [newItemUom, setNewItemUom] = useState<string>('PCS');
  const [newItemBuyUom, setNewItemBuyUom] = useState<ProductSKU['uom'] | ''>('');
  const [newItemConvFactor, setNewItemConvFactor] = useState<number>(12);
  const [newItemPrice, setNewItemPrice] = useState<number>(100);
  const [newItemError, setNewItemError] = useState<string | null>(null);
  const [inlineProducts, setInlineProducts] = useState<ProductSKU[]>([]);

  const [lines, setLines] = useState<DraftQuickLine[]>(() => savedQpbDraft?.data.lines ?? []);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(savedQpbDraft?.data.lines?.length ? savedQpbDraft.savedAt : null);
  const [pendingException, setPendingException] = useState<DetectedExceptionPrompt | null>(null);
  const [pendingBillId, setPendingBillId] = useState<string>('');
  const [showEInvoiceModal, setShowEInvoiceModal] = useState<boolean>(initialOpenEInvoiceScanner);
  const [linkedEInvoice, setLinkedEInvoice] = useState<ParsedEInvoiceQr | null>(null);

  useEffect(() => {
    if (lines.length === 0 && !billNumber.trim()) {
      clearDraft(user.tenantId, 'quick_purchase');
      setDraftSavedAt(null);
      return;
    }
    const env = saveDraft(user.tenantId, 'quick_purchase', {
      supplierId,
      warehouseId,
      billNumber,
      billDate,
      lines
    });
    setDraftSavedAt(env.savedAt);
  }, [user.tenantId, supplierId, warehouseId, billNumber, billDate, lines]);

  const allSuppliers = createdInlineSupplier
    ? [createdInlineSupplier, ...principals.filter((p) => p.id !== createdInlineSupplier.id)]
    : principals;
  const activeSupplier = allSuppliers.find((p) => p.id === (supplierId || allSuppliers[0]?.id)) ?? null;
  const activeWarehouseId = warehouseId || branches[0]?.id || 'br-hq-01';
  const allProducts = [...inlineProducts, ...products.filter((p) => !inlineProducts.some((ip) => ip.id === p.id))];

  const gstinLiveCheck = validateOptionalGstinWithChecksum(newSupGstin);

  const handleAddInlineSupplier = () => {
    const res = createInlineSupplier({
      name: newSupName,
      phone: newSupPhone,
      gstin: newSupGstin,
      defaultStateCode: companySettings.stateCode || '29'
    });
    if (!res.ok) {
      setNewSupError(res.error);
      return;
    }
    setNewSupError(null);
    setCreatedInlineSupplier(res.supplier);
    setSupplierId(res.supplier.id);
    setShowNewSupplier(false);
    setNewSupName('');
    setNewSupPhone('');
    setNewSupGstin('');
    onNotify(`Added supplier "${res.supplier.name}" inline for this bill.`);
  };

  const addSkuToLines = (sku: ProductSKU) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.sku.id === sku.id && !l.batchNumber);
      if (existing) {
        return prev.map((l) => (l.rowId === existing.rowId ? { ...l, qty: l.qty + 1 } : l));
      }
      const defaultBuyUom: ProductSKU['uom'] = hasUnitConversion(sku) && sku.purchaseUom ? sku.purchaseUom : sku.uom;
      const baseCost = sku.purchasePrice > 0 ? sku.purchasePrice : sku.sellingPrice || 100;
      const defaultPrice = convertBasePriceToSelectedUomPrice(baseCost, defaultBuyUom, sku);
      return [
        ...prev,
        {
          rowId: generateDocumentId('qrow'),
          sku,
          qty: hasUnitConversion(sku) ? 2 : 10,
          enteredUom: defaultBuyUom,
          purchasePrice: defaultPrice,
          batchNumber: '',
          expiryDate: '',
          rackLocation: sku.rackLocation || ''
        }
      ];
    });
    setItemSearch('');
  };

  const handleCreateInlineItem = () => {
    const res = createInlineProduct({
      name: newItemName,
      hsnCode: newItemHsn,
      gstRate: newItemGst,
      uom: newItemUom,
      price: newItemPrice,
      principalId: activeSupplier?.id ?? 'pr-direct',
      ...(newItemBuyUom && newItemBuyUom !== newItemUom && newItemConvFactor > 1
        ? { purchaseUom: newItemBuyUom, conversionFactor: newItemConvFactor }
        : {})
    });
    if (!res.ok) {
      setNewItemError(res.error);
      return;
    }
    setNewItemError(null);
    setInlineProducts((prev) => [res.product, ...prev]);
    addSkuToLines(res.product);
    setShowNewItem(false);
    setNewItemName('');
    setNewItemHsn('');
    setNewItemPrice(100);
    setNewItemBuyUom('');
    setNewItemConvFactor(12);
    onNotify(`Created item "${res.product.name}" inline and added to bill.`);
  };

  const handleBarcodeDetected = (code: string) => {
    const clean = code.trim().toLowerCase();
    const matched = allProducts.find(
      (p) => (p.barcode && p.barcode.toLowerCase() === clean) || p.skuCode.toLowerCase() === clean
    );
    if (matched) {
      addSkuToLines(matched);
      onNotify(`Scanned & added ${matched.name}.`);
    } else {
      setItemSearch(code);
      setNewItemName('');
      setShowNewItem(true);
      onNotify(`Barcode ${code} not found — create it inline below.`);
    }
  };

  const handleApplyEInvoiceQr = (parsed: ParsedEInvoiceQr) => {
    setLinkedEInvoice(parsed);
    setBillNumber(parsed.docNo);
    setBillDate(parsed.docDateIso);

    const existingSup = allSuppliers.find(
      (p) => p.gstin.trim().toUpperCase() === parsed.sellerGstin
    );
    if (existingSup) {
      setSupplierId(existingSup.id);
      setShowNewSupplier(false);
    } else {
      setShowNewSupplier(true);
      setNewSupGstin(parsed.sellerGstin);
      setNewSupName(`Supplier ${parsed.sellerGstin.slice(2, 12)}`);
      setNewSupError(null);
    }

    onNotify(
      existingSup
        ? `Loaded e-Invoice ${parsed.docNo} (${formatINR(parsed.totalInvoiceValue)}) for ${existingSup.name}.`
        : `Loaded e-Invoice ${parsed.docNo} (${formatINR(parsed.totalInvoiceValue)}). Confirm inline supplier name & tap Save & Select Supplier.`
    );
  };

  const handleAutoAddLineFromEInvoice = () => {
    if (!linkedEInvoice) return;
    const hsn = linkedEInvoice.mainHsnCode;
    const matchedSku = hsn
      ? allProducts.find((p) => p.hsnCode === hsn)
      : undefined;

    if (matchedSku) {
      const unitPrice = suggestTaxableUnitPriceFromEInvoiceTotal(
        linkedEInvoice.totalInvoiceValue,
        matchedSku.gstRate,
        1
      );
      setLines((prev) => [
        ...prev,
        {
          rowId: `qrow-einv-${Date.now()}`,
          sku: matchedSku,
          qty: 1,
          enteredUom: matchedSku.uom,
          purchasePrice: unitPrice,
          batchNumber: '',
          expiryDate: '',
          rackLocation: matchedSku.rackLocation || ''
        }
      ]);
      onNotify(`Added "${matchedSku.name}" matched by HSN ${hsn} to equal e-Invoice total ${formatINR(linkedEInvoice.totalInvoiceValue)}.`);
      return;
    }

    // No existing SKU matches MainHsnCode -> pre-fill inline item form with HSN & exact pre-tax price
    const suggestedPreTax = suggestTaxableUnitPriceFromEInvoiceTotal(linkedEInvoice.totalInvoiceValue, newItemGst, 1);
    setNewItemName(hsn ? `e-Invoice Supply (HSN ${hsn})` : `e-Invoice Supply ${linkedEInvoice.docNo}`);
    setNewItemHsn(hsn || '9999');
    setNewItemPrice(suggestedPreTax);
    setShowNewItem(true);
    onNotify(`Pre-filled new item form with HSN ${hsn || '9999'} & pre-tax amount ${formatINR(suggestedPreTax)}. Tap Create & Add to Bill.`);
  };

  const searchMatches = itemSearch.trim()
    ? allProducts
        .filter((p) => {
          const q = itemSearch.trim().toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.skuCode.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.toLowerCase().includes(q)) ||
            p.hsnCode.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : allProducts.slice(0, 5);

  const buyerState = companySettings.stateCode || '29';
  const supplierState = activeSupplier?.stateCode || buyerState;
  const isIntra = supplierState === buyerState;
  let previewTaxable = 0;
  let previewCgst = 0;
  let previewSgst = 0;
  let previewIgst = 0;
  for (const l of lines) {
    const lt = mulMoney(l.purchasePrice, Math.max(1, l.qty));
    previewTaxable = addMoney(previewTaxable, lt);
    if (isIntra) {
      previewCgst = addMoney(previewCgst, pctMoney(lt, l.sku.gstRate / 2));
      previewSgst = addMoney(previewSgst, pctMoney(lt, l.sku.gstRate / 2));
    } else {
      previewIgst = addMoney(previewIgst, pctMoney(lt, l.sku.gstRate));
    }
  }
  const previewGrandTotal = Math.round(sumMoney([previewTaxable, previewCgst, previewSgst, previewIgst]));

  const commitQuickBill = (billId: string, exceptionFlag?: RecordExceptionFlag) => {
    if (!activeSupplier || lines.length === 0) return;
    const cleanLines: QuickPurchaseLineInput[] = lines.map((l) => ({
      sku: l.sku,
      qty: Math.max(1, l.qty),
      enteredUom: l.enteredUom,
      purchasePrice: l.purchasePrice,
      batchNumber: l.batchNumber.trim() || undefined,
      expiryDate: l.expiryDate.trim() || undefined,
      rackLocation: l.rackLocation.trim() || undefined
    }));

    const built = buildQuickPurchaseBillPayload({
      billId,
      supplierInvoiceNo: billNumber.trim() || `QPB/${String(purchaseInvoices.length + 1).padStart(3, '0')}`,
      billDate,
      supplier: activeSupplier,
      warehouseId: activeWarehouseId,
      buyerStateCode: buyerState,
      lines: cleanLines,
      actorName: user.displayName,
      exceptionOverride: exceptionFlag,
      ...(linkedEInvoice
        ? {
            einvoiceMeta: {
              irn: linkedEInvoice.irn || undefined,
              mainHsnCode: linkedEInvoice.mainHsnCode || undefined,
              buyerGstin: linkedEInvoice.buyerGstin || undefined
            }
          }
        : {})
    });

    onSaveQuickPurchaseBill({
      ...built,
      inlineSupplier: createdInlineSupplier && createdInlineSupplier.id === activeSupplier.id ? createdInlineSupplier : undefined,
      inlineProducts: inlineProducts.length > 0 ? inlineProducts : undefined
    });

    clearDraft(user.tenantId, 'quick_purchase');
    setDraftSavedAt(null);
    setLines([]);
    setBillNumber('');
    setCreatedInlineSupplier(null);
    setInlineProducts([]);
    setLinkedEInvoice(null);
    onNotify(
      `Saved Quick Purchase Bill ${built.purchaseInvoice.supplierInvoiceNo} (${formatINR(built.purchaseInvoice.grandTotal)}). Stock (+${built.newBatches.reduce((s, b) => s + b.qtyAvailable, 0)} units) & Supplier Payable updated!`
    );
  };

  const handleSaveClick = () => {
    if (!activeSupplier) {
      onNotify('Select an existing supplier or create one inline first.');
      return;
    }
    if (lines.length === 0) {
      onNotify('Add at least one item to save the Quick Purchase Bill.');
      return;
    }

    const billId = generateDocumentId('pinv-qb');
    const cleanBillNo = billNumber.trim() || `QPB/${String(purchaseInvoices.length + 1).padStart(3, '0')}`;
    const todayIso = getIstDateIso();

    const dup = findDuplicateEInvoiceBill(purchaseInvoices, linkedEInvoice?.irn ?? '', cleanBillNo);
    if (dup) {
      setPendingBillId(billId);
      setPendingException({
        type: 'DUPLICATE_BILL_NUMBER',
        title: 'Duplicate Supplier Bill Number',
        problemSummary: `Supplier bill "${cleanBillNo}" already exists for ${dup.principalName} (${dup.invoiceDate}).`,
        entityType: 'purchase_invoice',
        entityId: billId,
        entityReference: `${cleanBillNo} — ${activeSupplier.name}`,
        amountINR: previewGrandTotal
      });
      return;
    }

    if (billDate < todayIso) {
      setPendingBillId(billId);
      setPendingException({
        type: 'BACKDATED_ENTRY',
        title: 'Backdated Quick Purchase Bill',
        problemSummary: `Bill date (${billDate}) is earlier than today (${todayIso}).`,
        entityType: 'purchase_invoice',
        entityId: billId,
        entityReference: `${cleanBillNo} — ${activeSupplier.name}`,
        amountINR: previewGrandTotal
      });
      return;
    }

    commitQuickBill(billId);
  };

  const handleConfirmException = (reason: string) => {
    if (!pendingException) return;
    const decision = evaluateExceptionAccess(user.role, pendingException.type, exceptionPolicies);
    const { record, flag } = buildExceptionRecordAndFlag({
      prompt: pendingException,
      reason,
      user,
      decision
    });
    const billId = pendingBillId;
    setPendingException(null);
    onRecordException?.(record);
    commitQuickBill(billId, flag);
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

  return (
    <div className="space-y-4 text-xs" data-testid="quick-purchase-bill-panel">
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">{t(lang, 'qpbTitle')}</h2>
                {draftSavedAt && (
                  <span data-testid="qpb-draft-badge" className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {t(lang, 'draftRestoredBadge')} ({formatDraftSavedTime(draftSavedAt)})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Scan a supplier GST e-Invoice QR or type items inline to auto-update both Stock and Supplier Payables.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="open-einvoice-qr-scanner-btn"
            onClick={() => setShowEInvoiceModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            <QrCode className="h-4 w-4" /> {t(lang, 'qpbScanEInvoiceQr')}
          </button>
        </div>

        {linkedEInvoice && (
          <div
            data-testid="linked-einvoice-banner"
            className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-bold text-emerald-900">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                NIC e-Invoice QR Linked • {linkedEInvoice.docNo} • Target Total: {formatINR(linkedEInvoice.totalInvoiceValue)}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="auto-add-einvoice-line-btn"
                  onClick={handleAutoAddLineFromEInvoice}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  + Auto-Fill Item (HSN {linkedEInvoice.mainHsnCode || 'Main'})
                </button>
                <button
                  type="button"
                  onClick={() => setLinkedEInvoice(null)}
                  className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Clear QR
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-700">
                Seller GSTIN: <strong className="font-mono">{linkedEInvoice.sellerGstin}</strong> • Items on e-Invoice: <strong>{linkedEInvoice.itemCount}</strong>
              </span>
              {Math.abs(previewGrandTotal - linkedEInvoice.totalInvoiceValue) <= 1 ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                  ✓ Matches e-Invoice Total
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                  Diff vs e-Invoice: {formatINR(linkedEInvoice.totalInvoiceValue - previewGrandTotal)}
                </span>
              )}
            </div>
            {linkedEInvoice.buyerGstinMismatch && (
              <p className="flex items-center gap-1 font-semibold text-amber-900 text-[11px]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Buyer GSTIN ({linkedEInvoice.buyerGstin}) differs from your Company GSTIN ({companySettings.gstin}).
              </p>
            )}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700">Supplier *</label>
              <button
                type="button"
                data-testid="toggle-inline-supplier-btn"
                onClick={() => {
                  setShowNewSupplier((v) => !v);
                  setNewSupError(null);
                }}
                className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <UserPlus className="h-3.5 w-3.5" /> {showNewSupplier ? t(lang, 'cancelBtn') : t(lang, 'qpbNewSupplier').replace(/^\+\s*/, '')}
              </button>
            </div>
            <select
              aria-label="Select Supplier"
              value={activeSupplier?.id ?? ''}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium"
            >
              {allSuppliers.length === 0 && <option value="">No suppliers yet — create inline</option>}
              {allSuppliers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.gstin ? ` (${p.gstin})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-slate-700">Supplier Bill No</label>
            <input
              type="text"
              data-testid="qpb-bill-number-input"
              aria-label="Supplier Bill Number"
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              placeholder={`Auto: QPB/${String(purchaseInvoices.length + 1).padStart(3, '0')}`}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-slate-700">Bill Date</label>
            <input
              type="date"
              aria-label="Purchase Bill Date"
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs"
            />
          </div>
        </div>

        {showNewSupplier && (
          <div
            data-testid="inline-supplier-form"
            className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5"
          >
            <p className="font-bold text-indigo-900">Create New Supplier Inline</p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                aria-label="New Supplier Name"
                value={newSupName}
                onChange={(e) => { setNewSupName(e.target.value); setNewSupError(null); }}
                placeholder="Supplier Name *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="tel"
                aria-label="New Supplier Phone"
                value={newSupPhone}
                onChange={(e) => { setNewSupPhone(e.target.value); setNewSupError(null); }}
                placeholder="10-Digit Mobile (optional)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <div>
                <input
                  type="text"
                  aria-label="New Supplier GSTIN"
                  value={newSupGstin}
                  onChange={(e) => { setNewSupGstin(e.target.value.toUpperCase()); setNewSupError(null); }}
                  placeholder="Optional 15-Char GSTIN (checksum)"
                  maxLength={15}
                  className={`w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs ${
                    newSupGstin.trim()
                      ? gstinLiveCheck.valid
                        ? 'border-emerald-400'
                        : 'border-rose-400'
                      : 'border-slate-200'
                  }`}
                />
                {newSupGstin.trim() && (
                  <p className={`mt-1 text-[10px] font-semibold ${gstinLiveCheck.valid ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {gstinLiveCheck.valid ? '✓ Valid GSTIN checksum' : gstinLiveCheck.error}
                  </p>
                )}
              </div>
            </div>
            {newSupError && <p className="font-semibold text-rose-600">{newSupError}</p>}
            <button
              type="button"
              onClick={handleAddInlineSupplier}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700"
            >
              Save &amp; Select Supplier
            </button>
          </div>
        )}

        {branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">Receive Into Warehouse:</span>
            <select
              value={activeWarehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 font-medium"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900">Add Purchase Items ({lines.length} in bill)</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <ScanBarcode className="h-3.5 w-3.5" /> Scan Barcode
            </button>
            <button
              type="button"
              data-testid="toggle-inline-item-btn"
              onClick={() => {
                setShowNewItem((v) => !v);
                setNewItemError(null);
              }}
              className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" /> {showNewItem ? t(lang, 'cancelBtn') : t(lang, 'qpbNewItem').replace(/^\+\s*/, '')}
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Search item to add to purchase bill"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Type or speak item name, SKU, HSN, or barcode..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs"
            />
          </div>
          <VoiceSearchButton
            lang={lang}
            testId="qpb-item-voice-btn"
            ariaLabel="Voice search purchase item"
            onResult={setItemSearch}
            onError={onNotify}
          />
        </div>

        {searchMatches.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {searchMatches.map((sku) => (
              <button
                key={sku.id}
                type="button"
                onClick={() => addSkuToLines(sku)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50"
              >
                <Plus className="h-3 w-3 text-indigo-600" />
                <span>{sku.name}</span>
                <span className="text-slate-400">({sku.gstRate}% • {formatINR(sku.purchasePrice || sku.sellingPrice)})</span>
              </button>
            ))}
          </div>
        )}

        {showNewItem && (
          <div
            data-testid="inline-item-form"
            className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
          >
            <p className="font-bold text-emerald-900">Create New Item Inline (5 Quick Fields)</p>
            <div className="grid gap-2.5 sm:grid-cols-5">
              <input
                type="text"
                aria-label="New Item Name"
                value={newItemName}
                onChange={(e) => { setNewItemName(e.target.value); setNewItemError(null); }}
                placeholder="Item Name *"
                className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                aria-label="New Item HSN"
                value={newItemHsn}
                onChange={(e) => { setNewItemHsn(e.target.value.replace(/\D/g, '').slice(0, 8)); setNewItemError(null); }}
                placeholder="HSN (4-8 digits) *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <select
                aria-label="New Item GST Rate"
                value={newItemGst}
                onChange={(e) => setNewItemGst(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
              >
                {[0, 5, 12, 18, 28].map((r) => (
                  <option key={r} value={r}>GST {r}%</option>
                ))}
              </select>
              <select
                aria-label="New Item Unit"
                value={newItemUom}
                onChange={(e) => setNewItemUom(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
              >
                {(['PCS', 'BOX', 'CASE', 'KG', 'LTR'] as const).map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="w-36">
                <label className="mb-1 block text-[10px] font-semibold text-slate-600">{t(lang, 'qpbBuyUnit')} (Opt.)</label>
                <select
                  aria-label="New Item Buy Unit"
                  value={newItemBuyUom}
                  onChange={(e) => setNewItemBuyUom(e.target.value as ProductSKU['uom'] | '')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="">Same ({newItemUom})</option>
                  {(['BOX', 'CASE', 'KG', 'LTR', 'PCS'] as const)
                    .filter((u) => u !== newItemUom)
                    .map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                </select>
              </div>
              {newItemBuyUom && newItemBuyUom !== newItemUom && (
                <div className="w-36">
                  <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                    1 {newItemBuyUom} = ? {newItemUom}
                  </label>
                  <NumericInput
                    min={2}
                    value={newItemConvFactor}
                    onChange={setNewItemConvFactor}
                    ariaLabel="New Item Conversion Factor"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                  />
                </div>
              )}
              <div className="w-40">
                <label className="mb-1 block text-[10px] font-semibold text-slate-600">Base Unit Cost (INR) *</label>
                <NumericInput
                  min={0.01}
                  allowDecimal
                  value={newItemPrice}
                  onChange={setNewItemPrice}
                  ariaLabel="New Item Price"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
              <button
                type="button"
                data-testid="save-inline-item-btn"
                onClick={handleCreateInlineItem}
                className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
              >
                Create &amp; Add to Bill
              </button>
            </div>
            {newItemError && <p className="font-semibold text-rose-600">{newItemError}</p>}
          </div>
        )}

        {lines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
            Search, scan, or create an item above to start your Quick Purchase Bill.
          </div>
        ) : (
          <div className="space-y-2.5">
            {lines.map((row) => {
              const lineTaxable = mulMoney(row.purchasePrice, Math.max(1, row.qty));
              return (
                <div key={row.rowId} className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{row.sku.name}</p>
                      <p className="text-[11px] text-slate-500">
                        HSN {row.sku.hsnCode} • GST {row.sku.gstRate}% • Base: {row.sku.uom}
                        {formatUnitConversionBadge(row.sku) && (
                          <span className="ml-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {formatUnitConversionBadge(row.sku)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{formatINR(lineTaxable)}</span>
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((x) => x.rowId !== row.rowId))}
                        aria-label={`Remove ${row.sku.name}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {hasUnitConversion(row.sku) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-indigo-50/70 px-3 py-1.5 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-indigo-900">Purchase Unit:</span>
                        {getAvailableUnitsForSku(row.sku).map((u) => (
                          <button
                            key={u}
                            type="button"
                            data-testid={`qpb-unit-${row.sku.id}-${u}`}
                            onClick={() => {
                              const nextPrice =
                                u === row.enteredUom
                                  ? row.purchasePrice
                                  : u === row.sku.purchaseUom
                                    ? convertBasePriceToSelectedUomPrice(row.purchasePrice, u, row.sku)
                                    : convertUnitPriceToBaseUnitPrice(row.purchasePrice, row.enteredUom, row.sku);
                              setLines((prev) =>
                                prev.map((x) =>
                                  x.rowId === row.rowId ? { ...x, enteredUom: u, purchasePrice: nextPrice } : x
                                )
                              );
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              row.enteredUom === u
                                ? 'bg-indigo-600 text-white'
                                : 'bg-white text-slate-700 hover:bg-indigo-100'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                      <span className="font-semibold text-emerald-800">
                        → Stock +{convertToBaseUnits(row.qty, row.enteredUom, row.sku)} {row.sku.uom} @{' '}
                        {formatINR(convertUnitPriceToBaseUnitPrice(row.purchasePrice, row.enteredUom, row.sku))}/{row.sku.uom}
                      </span>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-5">
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Qty ({row.enteredUom}) *</label>
                      <NumericInput
                        min={1}
                        value={row.qty}
                        onChange={(v) => setLines((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, qty: Math.max(1, v) } : x)))}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Unit Price *</label>
                      <NumericInput
                        min={0.01}
                        allowDecimal
                        value={row.purchasePrice}
                        onChange={(v) => setLines((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, purchasePrice: v } : x)))}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Batch (optional)</label>
                      <input
                        type="text"
                        value={row.batchNumber}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, batchNumber: e.target.value } : x)))}
                        placeholder="Auto if blank"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Expiry (optional)</label>
                      <input
                        type="date"
                        value={row.expiryDate}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, expiryDate: e.target.value } : x)))}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Rack (optional)</label>
                      <input
                        type="text"
                        value={row.rackLocation}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.rowId === row.rowId ? { ...x, rackLocation: e.target.value } : x)))}
                        placeholder="e.g. Rack A1"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="sticky bottom-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 p-4 text-white shadow-lg md:static">
              <div className="space-y-0.5">
                <p className="text-[11px] text-slate-300">
                  Taxable: {formatINR(previewTaxable)} •{' '}
                  {isIntra
                    ? `CGST ${formatINR(previewCgst)} + SGST ${formatINR(previewSgst)}`
                    : `IGST ${formatINR(previewIgst)}`}
                </p>
                <p className="text-base font-bold">
                  Grand Total: {formatINR(previewGrandTotal)}
                </p>
              </div>
              <button
                type="button"
                data-testid="save-quick-purchase-btn"
                onClick={handleSaveClick}
                className="flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" /> {t(lang, 'qpbSaveBill')}
              </button>
            </div>
          </div>
        )}
      </div>

      <ExceptionOverrideDialog
        prompt={pendingException}
        user={user}
        policies={exceptionPolicies}
        onConfirmProceed={handleConfirmException}
        onSubmitForApproval={handleSubmitExceptionForApproval}
        onClose={() => setPendingException(null)}
      />

      {showEInvoiceModal && (
        <EInvoiceQrScannerModal
          companyGstin={companySettings.gstin}
          principals={allSuppliers}
          existingBills={purchaseInvoices}
          onApplyEInvoice={handleApplyEInvoiceQr}
          onClose={() => setShowEInvoiceModal(false)}
        />
      )}

      {showScanner && (
        <BarcodeScannerModal
          onDetected={(code) => {
            setShowScanner(false);
            handleBarcodeDetected(code);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
