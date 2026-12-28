import React, { useState } from 'react';
import { tUi } from '../../lib/uiTextDictionary';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  QrCode,
  ScanLine,
  Sparkles
} from 'lucide-react';
import type {
  AppLanguage,
  CompanySettings,
  ExtractedPurchaseBillDraft,
  JournalEntry,
  ProductSKU,
  RetailPurchaseBill,
  RetailSupplierItemAlias,
  StockMovement,
  UserProfile
} from '../../types/domain';
import {
  checkPurchaseScanQuota,
  extractPurchaseBillWithWaterfall,
  loadSupplierItemAliases,
  rememberSupplierItemAlias,
  saveSupplierItemAliases
} from '../../lib/retailPurchaseScanEngine';
import {
  createInlineRetailSupplier,
  createRetailQuickPurchaseBill
} from '../../lib/retailPurchasesEngine';
import { rText } from '../../lib/retailFlowConfig';
import { formatINR } from '../../lib/indianFormat';

interface Props {
  user: UserProfile;
  lang: AppLanguage;
  companySettings: CompanySettings;
  products: ProductSKU[];
  outletId: string;
  monthlyScanLimit?: number;
  initialScansUsed?: number;
  onBillConfirmed?: (bill: RetailPurchaseBill) => void;
  onPostSharedStockMovements?: (movements: StockMovement[]) => void;
  onPostSharedJournal?: (entry: JournalEntry) => void;
  onNotify: (msg: string) => void;
}

export const RetailPurchaseScanPanel: React.FC<Props> = ({
  user,
  lang,
  companySettings,
  products,
  outletId,
  monthlyScanLimit = 100,
  initialScansUsed = 0,
  onBillConfirmed,
  onPostSharedStockMovements,
  onPostSharedJournal,
  onNotify
}) => {
  const [scansUsed, setScansUsed] = useState<number>(initialScansUsed);
  const [aliases, setAliases] = useState<RetailSupplierItemAlias[]>(() => loadSupplierItemAliases(user.tenantId));
  const [qrInput, setQrInput] = useState('');
  const [pastedBillText, setPastedBillText] = useState('');
  const [draft, setDraft] = useState<ExtractedPurchaseBillDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const quota = checkPurchaseScanQuota(scansUsed, monthlyScanLimit);

  const runExtraction = async (opts: {
    fileName?: string;
    mimeType?: string;
    previewDataUrl?: string;
    pdfBytes?: Uint8Array;
    imageForOcr?: File;
  }) => {
    setScanError(null);
    setBusy(true);
    try {
      const res = await extractPurchaseBillWithWaterfall({
        usedScansThisMonth: scansUsed,
        monthlyScanLimit,
        products,
        supplierAliases: aliases,
        fileName: opts.fileName,
        mimeType: opts.mimeType,
        previewDataUrl: opts.previewDataUrl,
        eInvoiceQrPayload: qrInput.trim() || undefined,
        pdfBytes: opts.pdfBytes,
        rawOcrTextOverride: pastedBillText.trim() || undefined,
        imageForOcr: opts.imageForOcr
      });
      if (!res.ok) {
        setScanError(res.error);
        return;
      }
      setScansUsed((c) => c + 1);
      setDraft(res.draft);
      onNotify(
        rText(
          lang,
          `Extracted DRAFT via ${res.draft.source}. Review side-by-side before confirming!`,
          `${res.draft.source} से ड्राफ्ट तैयार हो गया — कन्फर्म करने से पहले जाँच करें।`
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => {
        const buf = reader.result as ArrayBuffer;
        void runExtraction({
          fileName: file.name,
          mimeType: 'application/pdf',
          pdfBytes: new Uint8Array(buf)
        });
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        void runExtraction({
          fileName: file.name,
          mimeType: file.type,
          previewDataUrl: dataUrl,
          imageForOcr: file
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleConfirmDraftIntoPurchase = () => {
    if (!draft) return;
    setScanError(null);
    const supRes = createInlineRetailSupplier({
      name: draft.supplierName.value || 'Scanned Supplier',
      gstin: draft.supplierGstin.checksumValid ? draft.supplierGstin.value : undefined
    });
    if (!supRes.ok) {
      setScanError(supRes.error);
      return;
    }

    const skuById = new Map(products.map((p) => [p.id, p]));
    const matchedLineInputs = draft.lines
      .filter((l) => l.matchedSkuId && skuById.has(l.matchedSkuId))
      .map((l) => ({
        sku: skuById.get(l.matchedSkuId!)!,
        billedQty: l.qty,
        freeQty: l.freeQty,
        unitRate: l.unitRate,
        mrp: l.mrp,
        gstRate: l.gstRate,
        batchNumber: l.batchNumber,
        expiryDate: l.expiryDate
      }));

    if (matchedLineInputs.length === 0) {
      setScanError(rText(lang, 'Map at least one extracted line to a shop item before confirming.', 'कन्फर्म करने से पहले कम से कम एक आइटम का मिलान करें।'));
      return;
    }

    const billRes = createRetailQuickPurchaseBill({
      supplierInvoiceNo: draft.invoiceNo.value || `SCAN-${Date.now().toString().slice(-5)}`,
      supplier: supRes.supplier,
      outletId,
      shopStateCode: companySettings.stateCode || '29',
      invoiceDate: draft.invoiceDate.value,
      lines: matchedLineInputs,
      scanVerified: true,
      scanSource: draft.source,
      irn: draft.irn,
      createdBy: user.displayName
    });
    if (!billRes.ok) {
      setScanError(billRes.error);
      return;
    }

    onPostSharedStockMovements?.(billRes.stockMovements);
    onPostSharedJournal?.(billRes.journalEntry);
    onBillConfirmed?.(billRes.bill);
    setDraft({ ...draft, status: 'CONFIRMED' });
    onNotify(rText(lang, `Confirmed scanned purchase bill ${billRes.bill.supplierInvoiceNo}!`, `स्कैन किया बिल ${billRes.bill.supplierInvoiceNo} कन्फर्म हो गया!`));
  };

  return (
    <div data-testid="retail-purchase-scan-panel" className="space-y-4">
      {/* Header & Monthly Scan Quota Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm text-xs">
        <div className="flex items-center gap-2.5">
          <ScanLine className="h-5 w-5 text-indigo-600 shrink-0" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Scan Purchase Bill (e-Invoice QR → PDF Text → Free Tesseract OCR)', 'खरीद बिल स्कैन (e-Invoice QR → PDF → मुफ़्त OCR)')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {rText(lang, 'Stays DRAFT until a person reviews side-by-side and taps Confirm.', 'जब तक आप जाँच करके Confirm न दबाएँ, बिल ड्राफ्ट ही रहेगा।')}
            </p>
          </div>
        </div>
        <span
          data-testid="purchase-scan-quota-badge"
          className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
            quota.allowed ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'
          }`}
        >
          {quota.remaining === 'UNLIMITED'
            ? `Scans: ${scansUsed} / Unlimited`
            : `Scans: ${scansUsed} / ${monthlyScanLimit} (${quota.remaining} left)`}
        </span>
      </div>

      {/* Input Zone: Photo / PDF Upload + e-Invoice QR / Text Paste */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700">
            <Camera className="h-4 w-4" />
            <span>{rText(lang, 'Upload Bill Photo / PDF', 'बिल फोटो या PDF चुनें')}</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              disabled={!quota.allowed || busy}
              onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
          <button
            type="button"
            data-testid="scan-run-text-btn"
            disabled={!quota.allowed || busy || (!qrInput.trim() && !pastedBillText.trim())}
            onClick={() => void runExtraction({ fileName: 'pasted-bill.txt' })}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            <span>{busy ? 'Extracting...' : rText(lang, 'Extract Draft Now', 'ड्राफ्ट निकालें')}</span>
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1 font-bold text-slate-700">
              <QrCode className="h-3.5 w-3.5 text-indigo-600" /> {tUi(lang, 'ui_e_invoice_qr_payload_checked_first_ca1b')}
            </label>
            <input
              type="text"
              data-testid="scan-einvoice-qr-input"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Paste NIC e-Invoice QR string..."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base font-mono"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 font-bold text-slate-700">
              <FileText className="h-3.5 w-3.5 text-emerald-600" /> {tUi(lang, 'ui_bill_text_sample_ocr_input_0f3e')}
            </label>
            <textarea
              rows={2}
              data-testid="scan-raw-text-input"
              value={pastedBillText}
              onChange={(e) => setPastedBillText(e.target.value)}
              placeholder="Paste supplier bill text for instant test/extraction..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {scanError && (
        <p role="alert" data-testid="purchase-scan-error" className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{scanError}</span>
        </p>
      )}

      {/* SIDE-BY-SIDE REVIEW SCREEN (Image/Raw Text beside Extracted Fields with Low-Confidence Highlighting!) */}
      {draft && (
        <div data-testid="purchase-scan-review-screen" className="grid gap-4 rounded-2xl border-2 border-amber-300 bg-white p-4 shadow-sm lg:grid-cols-12">
          {/* Left: Bill Image or Raw Extracted Text */}
          <div className="space-y-2 lg:col-span-5">
            <p className="text-xs font-extrabold text-slate-900">
              {rText(lang, `Source Bill (${draft.source})`, `मूल बिल (${draft.source})`)}
            </p>
            {draft.sourcePreviewDataUrl ? (
              <img src={draft.sourcePreviewDataUrl} alt="Scanned Supplier Bill" className="max-h-96 w-full rounded-xl border border-slate-200 object-contain bg-slate-50" />
            ) : (
              <pre className="max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 whitespace-pre-wrap">
                {draft.rawExtractedText}
              </pre>
            )}
          </div>

          {/* Right: Editable Extracted Fields + Low-Confidence Highlight + Lines+Tax=Total Validation */}
          <div className="space-y-3 text-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-amber-100 px-3 py-1 font-extrabold text-amber-950">
                Status: {draft.status}
              </span>
              <span
                data-testid="scan-math-check-badge"
                className={`rounded-full px-3 py-1 font-extrabold ${
                  draft.mathValid ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {draft.mathValid
                  ? `✓ Lines + Tax = Total (${formatINR(draft.extractedGrandTotal.value)})`
                  : `⚠ Math Mismatch: diff ${formatINR(draft.mathDifferenceINR)}`}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className={`rounded-xl border-2 p-2 ${draft.supplierName.confidence === 'LOW' ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                <span className="block text-[10px] font-bold text-slate-600">Supplier Name ({draft.supplierName.confidence})</span>
                <input
                  type="text"
                  value={draft.supplierName.value}
                  onChange={(e) => setDraft({ ...draft, supplierName: { value: e.target.value, confidence: 'HIGH' } })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold"
                />
              </label>
              <label className={`rounded-xl border-2 p-2 ${!draft.supplierGstin.checksumValid ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                <span className="block text-[10px] font-bold text-slate-600">
                  GSTIN ({draft.supplierGstin.checksumValid ? 'Checksum OK' : 'Verify Checksum!'})
                </span>
                <input
                  type="text"
                  value={draft.supplierGstin.value}
                  onChange={(e) => setDraft({ ...draft, supplierGstin: { ...draft.supplierGstin, value: e.target.value.toUpperCase() } })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold uppercase"
                />
              </label>
              <label className={`rounded-xl border-2 p-2 ${draft.invoiceNo.confidence === 'LOW' ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                <span className="block text-[10px] font-bold text-slate-600">Bill Number ({draft.invoiceNo.confidence})</span>
                <input
                  type="text"
                  value={draft.invoiceNo.value}
                  onChange={(e) => setDraft({ ...draft, invoiceNo: { value: e.target.value, confidence: 'HIGH' } })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold"
                />
              </label>
              <label className={`rounded-xl border-2 p-2 ${draft.invoiceDate.confidence === 'LOW' ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                <span className="block text-[10px] font-bold text-slate-600">Bill Date ({draft.invoiceDate.confidence})</span>
                <input
                  type="date"
                  value={draft.invoiceDate.value}
                  onChange={(e) => setDraft({ ...draft, invoiceDate: { value: e.target.value, confidence: 'HIGH' } })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-bold"
                />
              </label>
            </div>

            {/* Extracted Lines + Supplier Alias Mapping */}
            <div className="space-y-1.5">
              <p className="font-bold text-slate-700">Extracted Lines ({draft.lines.length})</p>
              {draft.lines.map((ln, idx) => (
                <div
                  key={ln.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 p-2.5 ${
                    !ln.matchedSkuId || ln.confidence === 'LOW' ? 'border-amber-300 bg-amber-50/70' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900">{ln.rawDescription}</p>
                    <p className="text-[10px] text-slate-600">
                      Qty {ln.qty} × {formatINR(ln.unitRate)} • GST {ln.gstRate}% • Total {formatINR(ln.lineTotal)}
                    </p>
                  </div>
                  <select
                    value={ln.matchedSkuId ?? ''}
                    onChange={(e) => {
                      const sku = products.find((p) => p.id === e.target.value);
                      if (!sku) return;
                      const supKey = draft.supplierGstin.value || draft.supplierName.value || 'default';
                      const nextAliases = rememberSupplierItemAlias(aliases, supKey, ln.rawDescription, sku);
                      setAliases(nextAliases);
                      saveSupplierItemAliases(user.tenantId, nextAliases);
                      setDraft({
                        ...draft,
                        lines: draft.lines.map((x, i) =>
                          i === idx ? { ...x, matchedSkuId: sku.id, matchedSkuName: sku.name, matchedBy: 'SUPPLIER_ALIAS', confidence: 'HIGH' } : x
                        )
                      });
                    }}
                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold"
                  >
                    <option value="">{tUi(lang, 'ui_map_to_shop_item_32a3')}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {draft.status === 'DRAFT' && (
              <button
                type="button"
                data-testid="scan-confirm-draft-btn"
                onClick={handleConfirmDraftIntoPurchase}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{rText(lang, 'Confirm Reviewed Draft & Save Purchase Bill', 'रिव्यू कन्फर्म करें और खरीद बिल सेव करें')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
