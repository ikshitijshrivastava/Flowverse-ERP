import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  ScanBarcode,
  Store,
  Trash2,
  X
} from 'lucide-react';
import type {
  AppLanguage,
  ProductSKU,
  RetailGstStatus,
  RetailShopConfig,
  RetailShopSize,
  RetailShopType
} from '../../types/domain';
import {
  buildRetailShopConfig,
  RETAIL_GST_STATUS_OPTIONS,
  RETAIL_SHOP_SIZES,
  RETAIL_SHOP_TYPES,
  resolveRetailDocumentType,
  rText
} from '../../lib/retailFlowConfig';
import {
  buildPrinterTestSlip,
  convertReviewedRowsToProductSkus,
  parseItemsFromPhotoPriceListText,
  parseItemsFromSpreadsheetText,
  PRINTER_PLAIN_FIXES,
  SAMPLE_SETUP_CSV_TEXT,
  SCANNER_PLAIN_FIXES,
  validateScannerTestCode,
  type SetupReviewItemRow
} from '../../lib/retailTenMinSetupEngine';

interface Props {
  initialConfig: RetailShopConfig;
  lang: AppLanguage;
  onComplete: (nextConfig: RetailShopConfig, importedItems?: ProductSKU[]) => void;
  onCancel?: () => void;
}

export const RetailFlowSetupWizard: React.FC<Props> = ({
  initialConfig,
  lang,
  onComplete,
  onCancel
}) => {
  const [shopType, setShopType] = useState<RetailShopType>(initialConfig.shopType);
  const [shopSize, setShopSize] = useState<RetailShopSize>(initialConfig.shopSize);
  const [gstStatus, setGstStatus] = useState<RetailGstStatus>(initialConfig.gstStatus);
  const [wizLang, setWizLang] = useState<'en' | 'hinglish'>(
    initialConfig.language === 'hinglish' || lang === 'hinglish' || lang === 'hi' ? 'hinglish' : 'en'
  );

  const [printerWidth, setPrinterWidth] = useState<'58mm' | '80mm'>('58mm');
  const [printerPreview, setPrinterPreview] = useState<string | null>(null);
  const [printerStatus, setPrinterStatus] = useState<'IDLE' | 'OK' | 'NEED_FIX'>('IDLE');
  const [scannerInput, setScannerInput] = useState('');
  const [scannerMsg, setScannerMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [importMode, setImportMode] = useState<'NONE' | 'CSV' | 'PHOTO'>('NONE');
  const [csvText, setCsvText] = useState('');
  const [photoOcrText, setPhotoOcrText] = useState('');
  const [reviewRows, setReviewRows] = useState<SetupReviewItemRow[]>([]);
  const [importedSkus, setImportedSkus] = useState<ProductSKU[]>([]);

  const isHi = wizLang === 'hinglish';
  const docType = resolveRetailDocumentType(gstStatus);

  const handleRunPrinterTest = () => {
    const slip = buildPrinterTestSlip({ shopName: 'RetailFlow Shop', gstStatus, width: printerWidth });
    setPrinterPreview(slip);
    setPrinterStatus('OK');
    try {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
    } catch {
      setPrinterStatus('NEED_FIX');
    }
  };

  const handleRunScannerCheck = (code: string) => {
    const res = validateScannerTestCode(code, wizLang);
    setScannerInput(res.cleanCode);
    setScannerMsg({ ok: res.ok, text: res.message });
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setReviewRows(parseItemsFromSpreadsheetText(text));
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const starterSample = photoOcrText.trim() || 'Tata Salt 1kg 28 27\nLux Bath Soap 38 36\nParle-G Gold 25 24';
    setPhotoOcrText(starterSample);
    setReviewRows(parseItemsFromPhotoPriceListText(starterSample));
  };

  const handleSave = () => {
    const cfg = buildRetailShopConfig({
      shopType,
      shopSize,
      gstStatus,
      language: wizLang,
      wizardCompleted: true
    });
    const finalItems =
      importedSkus.length > 0
        ? importedSkus
        : reviewRows.length > 0
          ? convertReviewedRowsToProductSkus(reviewRows)
          : undefined;
    onComplete(cfg, finalItems);
  };

  return (
    <div
      data-testid="retailflow-setup-wizard"
      className="mx-auto max-w-3xl rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm space-y-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
              {rText(wizLang, '10-Minute Shop Setup', '10-मिनट दुकान सेटअप')}
            </span>
            <h2 className="mt-0.5 text-base font-extrabold text-slate-900 sm:text-lg">
              {rText(wizLang, 'Shop type, GST, printer/scanner test & load items', 'दुकान प्रकार, GST, प्रिंटर/स्कैनर टेस्ट व आइटम लोड')}
            </h2>
          </div>
        </div>
        {onCancel && (
          <button
            type="button"
            data-testid="retail-wizard-cancel-btn"
            onClick={onCancel}
            aria-label="Close setup wizard"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* 1. Language */}
      <div className="space-y-2">
        <p className="text-xs font-extrabold text-slate-800">
          {rText(wizLang, '1. Language (भाषा)', '1. भाषा चुनें (Language)')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            ['en', 'English'],
            ['hinglish', 'हिंग्लिश (Devanagari Hinglish)']
          ] as const).map(([code, lbl]) => (
            <button
              key={code}
              type="button"
              data-testid={`retail-wiz-lang-${code}`}
              onClick={() => setWizLang(code)}
              className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold ${
                wizLang === code
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Shop Type */}
      <div className="space-y-2">
        <p className="text-xs font-extrabold text-slate-800">
          {rText(wizLang, '2. Shop Type (switches matching screens ON/OFF)', '2. दुकान का प्रकार (सही स्क्रीन अपने आप चालू होंगी)')}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {RETAIL_SHOP_TYPES.map((st) => {
            const active = shopType === st.id;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`retail-wiz-type-${st.id}`}
                onClick={() => setShopType(st.id)}
                className={`min-h-[68px] rounded-xl border-2 p-3 text-left text-xs transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <p className="font-extrabold">{isHi ? st.labelHinglish : st.labelEn}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{isHi ? st.descHinglish : st.descEn}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Shop Size */}
      <div className="space-y-2">
        <p className="text-xs font-extrabold text-slate-800">
          {rText(wizLang, '3. Shop Size', '3. दुकान का आकार (Size)')}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RETAIL_SHOP_SIZES.map((sz) => {
            const active = shopSize === sz.id;
            return (
              <button
                key={sz.id}
                type="button"
                data-testid={`retail-wiz-size-${sz.id}`}
                onClick={() => setShopSize(sz.id)}
                className={`min-h-[60px] rounded-xl border-2 p-2.5 text-left text-xs ${
                  active
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <p className="font-extrabold">{isHi ? sz.labelHinglish : sz.labelEn}</p>
                <p className="text-[10px] text-slate-500">{isHi ? sz.hintHinglish : sz.hintEn}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. GST Status */}
      <div className="space-y-2">
        <p className="text-xs font-extrabold text-slate-800">
          {rText(wizLang, '4. GST Status (auto-selects receipt document type)', '4. GST स्थिति (बिल का प्रकार अपने आप तय होगा)')}
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {RETAIL_GST_STATUS_OPTIONS.map((opt) => {
            const active = gstStatus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`retail-wiz-gst-${opt.id}`}
                onClick={() => setGstStatus(opt.id)}
                className={`min-h-[64px] rounded-xl border-2 p-3 text-left text-xs ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <p className="font-extrabold">{isHi ? opt.labelHinglish : opt.labelEn}</p>
                <p className="mt-1 inline-block rounded bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100">
                  → {isHi ? opt.docLabelHinglish : opt.docLabelEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. One-Time Printer Test Print & Scanner Test (with Plain-Word Fixes) */}
      <div data-testid="setup-hardware-test-section" className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
        <p className="font-extrabold text-slate-900">
          {rText(wizLang, '5. Optional Hardware Test: Printer & Barcode Scanner (with plain fixes)', '5. प्रिंटर और स्कैनर टेस्ट (आसान समाधान सहित)')}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <Printer className="h-4 w-4 text-emerald-700" />
                {rText(wizLang, 'Printer Test Print', 'प्रिंटर टेस्ट प्रिंट')}
              </span>
              <div className="flex gap-1">
                {(['58mm', '80mm'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    data-compact-touch="true"
                    onClick={() => setPrinterWidth(w)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold ${printerWidth === w ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              data-testid="setup-printer-test-btn"
              onClick={handleRunPrinterTest}
              className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-3 py-2 font-extrabold text-white hover:bg-emerald-800"
            >
              {rText(wizLang, 'Print Test Slip Now', 'टेस्ट स्लिप प्रिंट करें')}
            </button>
            {printerPreview && (
              <pre data-testid="setup-printer-slip-preview" className="rounded-lg bg-slate-900 p-2 font-mono text-[10px] text-emerald-200 overflow-x-auto">
                {printerPreview}
              </pre>
            )}
            {printerStatus !== 'IDLE' && (
              <div className="space-y-1 text-[11px] text-slate-700">
                {PRINTER_PLAIN_FIXES.map((tip) => (
                  <p key={tip.id} className="rounded-lg bg-slate-50 p-1.5">
                    <strong>{isHi ? tip.issueHinglish : tip.issueEn}:</strong> {isHi ? tip.fixHinglish : tip.fixEn}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <span className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <ScanBarcode className="h-4 w-4 text-indigo-700" />
              {rText(wizLang, 'Barcode Scanner Test', 'बारकोड स्कैनर टेस्ट')}
            </span>
            <input
              type="text"
              data-testid="setup-scanner-test-input"
              value={scannerInput}
              onChange={(e) => setScannerInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRunScannerCheck(scannerInput);
                }
              }}
              placeholder={rText(wizLang, 'Tap here & scan any item barcode...', 'यहाँ टैप करके barcode स्कैन करें...')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                data-testid="setup-scanner-test-btn"
                onClick={() => handleRunScannerCheck(scannerInput || '8901725121112')}
                className="min-h-[44px] flex-1 rounded-xl bg-indigo-700 px-3 py-2 font-extrabold text-white"
              >
                {rText(wizLang, 'Verify / Sample Scan', 'जाँचें / सैंपल स्कैन')}
              </button>
            </div>
            {scannerMsg && (
              <p
                data-testid="setup-scanner-result"
                className={`rounded-lg px-2.5 py-1.5 font-bold ${scannerMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}
              >
                {scannerMsg.text}
              </p>
            )}
            <div className="space-y-1 text-[11px] text-slate-700">
              {SCANNER_PLAIN_FIXES.slice(0, 2).map((tip) => (
                <p key={tip.id} className="rounded-lg bg-slate-50 p-1.5">
                  <strong>{isHi ? tip.issueHinglish : tip.issueEn}:</strong> {isHi ? tip.fixHinglish : tip.fixEn}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 6. Load Items from Excel/CSV OR Photo of Price List / Purchase Bill + Review Screen */}
      <div data-testid="setup-load-items-section" className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
        <p className="font-extrabold text-slate-900">
          {rText(wizLang, '6. Load Your Shop Items (Excel / CSV or Photo of Price List / Purchase Bill)', '6. अपने आइटम लोड करें (Excel/CSV या रेट-लिस्ट/बिल की फोटो)')}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="setup-mode-csv-btn"
            onClick={() => setImportMode('CSV')}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 font-extrabold ${
              importMode === 'CSV' ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>{rText(wizLang, 'Load Excel / CSV', 'Excel / CSV से लोड करें')}</span>
          </button>
          <button
            type="button"
            data-testid="setup-mode-photo-btn"
            onClick={() => setImportMode('PHOTO')}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 font-extrabold ${
              importMode === 'PHOTO' ? 'border-indigo-700 bg-indigo-50 text-indigo-950' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            <Camera className="h-4 w-4 text-indigo-700" />
            <span>{rText(wizLang, 'Photo of Price List / Bill', 'रेट-लिस्ट / बिल की फोटो')}</span>
          </button>
        </div>

        {importMode === 'CSV' && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept=".csv,.txt,.tsv"
                data-testid="setup-import-csv-file"
                onChange={(e) => void handleCsvFileUpload(e)}
                className="min-h-[44px] w-full text-base"
              />
              <button
                type="button"
                data-testid="setup-load-sample-csv-btn"
                onClick={() => {
                  setCsvText(SAMPLE_SETUP_CSV_TEXT);
                  setReviewRows(parseItemsFromSpreadsheetText(SAMPLE_SETUP_CSV_TEXT));
                }}
                className="min-h-[40px] rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 font-bold text-emerald-900"
              >
                {rText(wizLang, 'Try Sample Excel/CSV', 'सैंपल CSV आज़माएँ')}
              </button>
            </div>
            <textarea
              rows={3}
              data-testid="setup-import-csv-input"
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setReviewRows(parseItemsFromSpreadsheetText(e.target.value));
              }}
              placeholder="Item Name,MRP,Selling Price,GST%,Barcode,Unit"
              className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-base"
            />
          </div>
        )}

        {importMode === 'PHOTO' && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              data-testid="setup-import-photo-input"
              onChange={handlePhotoSelect}
              className="min-h-[44px] w-full text-base"
            />
            <textarea
              rows={3}
              data-testid="setup-import-photo-ocr-text"
              value={photoOcrText}
              onChange={(e) => {
                setPhotoOcrText(e.target.value);
                setReviewRows(parseItemsFromPhotoPriceListText(e.target.value));
              }}
              placeholder={rText(wizLang, 'Or paste lines from your price list (e.g. Tata Salt 1kg 28 27)', 'या रेट-लिस्ट की लाइनें लिखें (जैसे Tata Salt 1kg 28 27)')}
              className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-base"
            />
          </div>
        )}

        {reviewRows.length > 0 && (
          <div data-testid="setup-items-review-table" className="rounded-xl border-2 border-emerald-300 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold text-slate-900">
                {rText(wizLang, `Review Screen (${reviewRows.length} items ready)`, `रिव्यू स्क्रीन (${reviewRows.length} आइटम तैयार)`)}
              </p>
              <button
                type="button"
                data-testid="setup-confirm-items-btn"
                onClick={() => setImportedSkus(convertReviewedRowsToProductSkus(reviewRows))}
                className="min-h-[40px] rounded-xl bg-emerald-700 px-3.5 py-1.5 font-extrabold text-white"
              >
                {rText(wizLang, 'Confirm & Load Items', 'आइटम कन्फर्म करें')}
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {reviewRows.map((row) => (
                <div
                  key={row.tempId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                    row.needsReview ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span className="font-bold text-slate-900">{row.name}</span>
                  <div className="flex items-center gap-2 font-mono">
                    <span>MRP ₹{row.mrp}</span>
                    <span>Rate ₹{row.sellingPrice}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${row.name}`}
                      onClick={() => setReviewRows((prev) => prev.filter((x) => x.tempId !== row.tempId))}
                      className="text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {importedSkus.length > 0 && (
              <p data-testid="setup-items-confirmed-msg" className="font-bold text-emerald-800">
                {rText(wizLang, `Loaded ${importedSkus.length} item(s) cleanly into your shop!`, `${importedSkus.length} आइटम आपकी दुकान में जुड़ गए!`)}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
        <span className="font-bold text-slate-700">
          {rText(wizLang, `Auto Bill Format: ${docType} (changeable anytime later)`, `बिल प्रारूप: ${docType} (बाद में कभी भी बदलें)`)}
        </span>
        <button
          type="button"
          data-testid="retail-wizard-save-btn"
          onClick={handleSave}
          className="flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{rText(wizLang, 'Start Counter Billing', 'काउंटर Billing शुरू करें')}</span>
        </button>
      </div>
    </div>
  );
};
