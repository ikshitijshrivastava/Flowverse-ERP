import type {
  ExtractedPurchaseBillDraft,
  ExtractedPurchaseLine,
  FieldConfidenceLevel,
  ProductSKU,
  PurchaseBillExtractorAdapter,
  PurchaseBillExtractorSource,
  RetailSupplierItemAlias
} from '../types/domain';
import { addMoney, roundMoney, sumMoney } from './moneyMath';
import { generateDocumentId } from './idGenerator';
import { getIstDateIso, getIstDateTimeIso } from './istDate';
import { isValidGSTINWithChecksum } from './indianFormat';
import { normalizeIndianQrDate, parseIndianEInvoiceQr } from './einvoiceQrEngine';

const SUPPLIER_ALIAS_PREFIX = 'distflow_retail_sup_aliases_v55_';

export function normalizeAliasKey(raw: string): string {
  return (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function loadSupplierItemAliases(tenantId: string): RetailSupplierItemAlias[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${SUPPLIER_ALIAS_PREFIX}${tenantId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RetailSupplierItemAlias[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveSupplierItemAliases(tenantId: string, aliases: RetailSupplierItemAlias[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${SUPPLIER_ALIAS_PREFIX}${tenantId}`, JSON.stringify(aliases));
    }
  } catch {
    // ignore
  }
}

export function rememberSupplierItemAlias(
  existing: RetailSupplierItemAlias[],
  supplierKey: string,
  rawDescription: string,
  sku: ProductSKU
): RetailSupplierItemAlias[] {
  const sKey = normalizeAliasKey(supplierKey) || 'default';
  const rDesc = normalizeAliasKey(rawDescription);
  if (!rDesc) return existing;
  const filtered = existing.filter((a) => !(a.supplierKey === sKey && a.rawDescription === rDesc));
  return [
    {
      id: generateDocumentId('salias'),
      supplierKey: sKey,
      rawDescription: rDesc,
      skuId: sku.id,
      skuName: sku.name,
      savedAt: getIstDateTimeIso()
    },
    ...filtered
  ].slice(0, 500);
}

/** Quota check for RETAIL_PURCHASE_SCAN (-1 = Unlimited, 0 = Explicit Off, >0 = Monthly Cap). */
export function checkPurchaseScanQuota(
  usedThisMonth: number,
  monthlyLimit: number
): { allowed: boolean; remaining: number | 'UNLIMITED'; error?: string } {
  if (monthlyLimit < 0) return { allowed: true, remaining: 'UNLIMITED' };
  if (monthlyLimit === 0) {
    return { allowed: false, remaining: 0, error: 'Purchase Bill Scan quota is 0 (Off) on your current plan. Ask vendor to add a Scan Pack.' };
  }
  const rem = Math.max(0, monthlyLimit - usedThisMonth);
  if (usedThisMonth >= monthlyLimit) {
    return {
      allowed: false,
      remaining: 0,
      error: `Monthly scan quota reached (${usedThisMonth}/${monthlyLimit}). Ask vendor for a Purchase Bill Scan Pack.`
    };
  }
  return { allowed: true, remaining: rem };
}

/** Fast on-device embedded PDF text extractor (zero paid API; falls back cleanly to OCR for scanned image-only PDFs). */
export function extractEmbeddedPdfText(pdfBytes: Uint8Array): string {
  try {
    const raw = new TextDecoder('latin1').decode(pdfBytes);
    const chunks: string[] = [];
    // Extract parenthesized PDF text literals inside BT ... ET text blocks
    const btMatches = raw.match(/BT[\s\S]*?ET/g) ?? [];
    for (const block of btMatches) {
      const litMatches = block.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([^\]]+)\]\s*TJ/g) ?? [];
      for (const m of litMatches) {
        const innerLits = m.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) ?? [];
        const line = innerLits
          .map((s) => s.slice(1, -1).replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/\\\\/g, '\\'))
          .join('');
        if (line.trim()) chunks.push(line.trim());
      }
    }
    return chunks.join('\n').trim();
  } catch {
    return '';
  }
}

/** Runs free on-device Tesseract.js OCR (English + Hindi `eng+hin`) via lazy dynamic import! */
export async function runOnDeviceTesseractOcr(imageSource: string | File | Blob): Promise<string> {
  const tesseractMod = await import('tesseract.js');
  const createWorker = tesseractMod.createWorker;
  const worker = await createWorker('eng+hin');
  try {
    const res = await worker.recognize(imageSource);
    return (res?.data?.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

function matchExtractedLineToSku(
  rawDesc: string,
  supplierKey: string,
  products: ProductSKU[],
  aliases: RetailSupplierItemAlias[]
): { sku?: ProductSKU; matchedBy: ExtractedPurchaseLine['matchedBy'] } {
  const normDesc = normalizeAliasKey(rawDesc);
  const sKey = normalizeAliasKey(supplierKey);
  const byId = new Map(products.map((p) => [p.id, p]));

  // 1. Supplier-specific remembered alias first, then global alias
  const exactSupAlias = aliases.find((a) => a.supplierKey === sKey && a.rawDescription === normDesc);
  if (exactSupAlias && byId.has(exactSupAlias.skuId)) {
    return { sku: byId.get(exactSupAlias.skuId), matchedBy: 'SUPPLIER_ALIAS' };
  }
  const anyAlias = aliases.find((a) => a.rawDescription === normDesc);
  if (anyAlias && byId.has(anyAlias.skuId)) {
    return { sku: byId.get(anyAlias.skuId), matchedBy: 'SUPPLIER_ALIAS' };
  }

  // 2. Direct SKU name / code / nickname token overlap
  const tokens = normDesc.split(/[^a-z0-9\u0900-\u097F]+/).filter((t) => t.length >= 3);
  let bestScore = 0;
  let bestSku: ProductSKU | undefined;
  for (const p of products) {
    const hay = `${p.name} ${p.skuCode} ${p.brand} ${(p.localNicknames ?? []).join(' ')}`.toLowerCase();
    let score = 0;
    if (hay.includes(normDesc) && normDesc.length >= 4) score += 40;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 10;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSku = p;
    }
  }
  if (bestSku && bestScore >= 15) {
    return { sku: bestSku, matchedBy: 'SKU_NAME' };
  }
  return { matchedBy: 'UNMATCHED' };
}

/**
 * Parses Indian supplier bill text (from PDF text, Tesseract EN+HI OCR, or sample bills)
 * into a structured `ExtractedPurchaseBillDraft` with GSTIN checksum, line extraction,
 * `lines + tax === total` math check, supplier alias matching, and per-field confidence!
 */
export function parseRawPurchaseBillTextToDraft(input: {
  rawText: string;
  source: PurchaseBillExtractorSource;
  products: ProductSKU[];
  supplierAliases?: RetailSupplierItemAlias[];
  fileName?: string;
  previewDataUrl?: string;
  qrHint?: {
    sellerGstin?: string;
    docNo?: string;
    docDateIso?: string;
    totalInvoiceValue?: number;
    irn?: string;
  };
}): ExtractedPurchaseBillDraft {
  const text = (input.rawText || '').replace(/\r\n/g, '\n');
  const linesArr = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const aliases = input.supplierAliases ?? [];

  // 1. Extract GSTIN (15-char Indian GSTIN regex) & validate checksum!
  const gstinMatch = text.match(/\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/);
  const gstinVal = (input.qrHint?.sellerGstin || gstinMatch?.[1] || '').toUpperCase();
  const gstinChecksumValid = Boolean(gstinVal && isValidGSTINWithChecksum(gstinVal));
  const gstinConf: FieldConfidenceLevel = gstinChecksumValid ? 'HIGH' : gstinVal ? 'LOW' : 'LOW';

  // 2. Supplier Name (prefer labelled line, else first non-header uppercase/title line)
  let supNameVal = '';
  let supConf: FieldConfidenceLevel = 'LOW';
  const supLabel = text.match(/(?:supplier|seller|from|m\/s\.?|vendor)\s*[:\-]\s*([^\n]{3,60})/i);
  if (supLabel) {
    supNameVal = supLabel[1].trim();
    supConf = 'HIGH';
  } else {
    const firstCandidate = linesArr.find(
      (l) => l.length >= 4 && !/^(tax invoice|invoice|gstin|bill|date|cash memo|page)/i.test(l)
    );
    if (firstCandidate) {
      supNameVal = firstCandidate.slice(0, 60);
      supConf = 'MEDIUM';
    }
  }

  // 3. Invoice Number
  const invMatch = text.match(/(?:inv(?:oice)?\s*(?:no\.?|#|number)|bill\s*(?:no\.?|#))\s*[:\-]?\s*([A-Z0-9\/_-]{3,28})/i);
  const invoiceNoVal = (input.qrHint?.docNo || invMatch?.[1] || '').trim();
  const invoiceNoConf: FieldConfidenceLevel = input.qrHint?.docNo ? 'HIGH' : invoiceNoVal ? 'HIGH' : 'LOW';

  // 4. Invoice Date (DD/MM/YYYY, DD-MM-YYYY, or YYYY-MM-DD -> IST YYYY-MM-DD)
  const dateMatch = text.match(/(?:date|dt\.?)\s*[:\-]?\s*(\d{2}[/-]\d{2}[/-]\d{4}|\d{4}-\d{2}-\d{2})/i)
    ?? text.match(/\b(\d{2}[/-]\d{2}[/-]\d{4}|\d{4}-\d{2}-\d{2})\b/);
  const invoiceDateVal = input.qrHint?.docDateIso || (dateMatch ? normalizeIndianQrDate(dateMatch[1]) : getIstDateIso());
  const invoiceDateConf: FieldConfidenceLevel = input.qrHint?.docDateIso || dateMatch ? 'HIGH' : 'LOW';

  // 5. Extract itemized lines (supports tabular formats: "Desc | Qty | Rate | MRP | GST% | Total" or whitespace-separated numbers)
  const supplierKey = gstinVal || supNameVal || 'default';
  const extractedLines: ExtractedPurchaseLine[] = [];

  for (const rawLine of linesArr) {
    if (/^(total|sub\s*total|grand\s*total|taxable|cgst|sgst|igst|gstin|invoice|bill\s*no|date|round\s*off|net\s*payable|amount\s*in\s*words)/i.test(rawLine)) {
      continue;
    }

    // Format A: pipe-delimited or structured row: "Glow Soap 100g | 10 | 32.00 | 45.00 | 18% | 320.00"
    const pipeParts = rawLine.includes('|') ? rawLine.split('|').map((p) => p.trim()).filter(Boolean) : null;
    if (pipeParts && pipeParts.length >= 4) {
      const desc = pipeParts[0].replace(/^\d+[.)]\s*/, '').trim();
      const nums = pipeParts.slice(1).map((p) => Number.parseFloat(p.replace(/[^0-9.]/g, '')));
      if (desc.length >= 2 && Number.isFinite(nums[0]) && nums[0] > 0 && Number.isFinite(nums[1])) {
        const qty = nums[0];
        const rate = roundMoney(nums[1]);
        const mrp = pipeParts.length >= 5 && Number.isFinite(nums[2]) && nums[2] >= rate ? roundMoney(nums[2]) : rate;
        const gstRate = pipeParts.length >= 6 && Number.isFinite(nums[3]) && nums[3] <= 28 ? nums[3] : 0;
        const lastNum = nums[nums.length - 1];
        const lineTotal = Number.isFinite(lastNum) && lastNum > 0 ? roundMoney(lastNum) : roundMoney(qty * rate);
        const matched = matchExtractedLineToSku(desc, supplierKey, input.products, aliases);
        extractedLines.push({
          id: generateDocumentId('exln'),
          rawDescription: desc,
          matchedSkuId: matched.sku?.id,
          matchedSkuName: matched.sku?.name,
          matchedBy: matched.matchedBy,
          qty,
          freeQty: 0,
          unitRate: rate,
          mrp,
          gstRate: gstRate || matched.sku?.gstRate || 0,
          lineTotal,
          confidence: matched.sku ? 'HIGH' : 'MEDIUM'
        });
        continue;
      }
    }

    // Format B: text + trailing numbers (e.g. "1. Glow Bath Soap 100g   10   32.00   18%   320.00")
    const mRow = rawLine.match(
      /^(?:\d+[.)]\s*)?([A-Za-z\u0900-\u097F][A-Za-z0-9\u0900-\u097F\s\-./()]{2,55}?)\s+(\d+(?:\.\d+)?)\s+(?:(?:pcs|box|kg|pkt|ltr)\s+)?(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?)%?)?(?:\s+(\d+(?:\.\d+)?))?$/i
    );
    if (mRow) {
      const desc = mRow[1].trim();
      const qty = Number.parseFloat(mRow[2]);
      const rate = roundMoney(Number.parseFloat(mRow[3]));
      const fourthRaw = mRow[4];
      const fifthRaw = mRow[5];
      let gstRate = 0;
      let lineTotal = roundMoney(qty * rate);
      if (fifthRaw !== undefined) {
        gstRate = Number.parseFloat(fourthRaw || '0');
        lineTotal = roundMoney(Number.parseFloat(fifthRaw));
      } else if (fourthRaw !== undefined) {
        const n4 = Number.parseFloat(fourthRaw);
        if (rawLine.includes('%') && n4 <= 28) gstRate = n4;
        else lineTotal = roundMoney(n4);
      }
      if (qty > 0 && rate > 0) {
        const matched = matchExtractedLineToSku(desc, supplierKey, input.products, aliases);
        extractedLines.push({
          id: generateDocumentId('exln'),
          rawDescription: desc,
          matchedSkuId: matched.sku?.id,
          matchedSkuName: matched.sku?.name,
          matchedBy: matched.matchedBy,
          qty,
          freeQty: 0,
          unitRate: rate,
          mrp: matched.sku?.mrp ?? rate,
          gstRate: gstRate || matched.sku?.gstRate || 0,
          lineTotal,
          confidence: matched.sku ? 'HIGH' : 'LOW'
        });
      }
    }
  }

  // 6. Totals Extraction (Taxable, Tax CGST/SGST/IGST, Grand Total)
  const taxableMatch = text.match(/(?:taxable\s*(?:value|amt|amount)|sub\s*total)\s*[:\-]?\s*(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);
  const cgstMatch = text.match(/cgst[^\n\d]{0,16}(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);
  const sgstMatch = text.match(/sgst[^\n\d]{0,16}(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);
  const igstMatch = text.match(/igst[^\n\d]{0,16}(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);
  const totalTaxMatch = text.match(/(?:total\s*gst|total\s*tax)\s*[:\-]?\s*(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);
  const grandMatch = text.match(/(?:grand\s*total|net\s*payable|invoice\s*total|total\s*amount)\s*[:\-]?\s*(?:₹|rs\.?)?\s*([\d,]+\.\d{1,2}|\d+)/i);

  const parseNum = (s?: string): number => (s ? roundMoney(Number.parseFloat(s.replace(/,/g, '')) || 0) : 0);

  const linesSum = sumMoney(extractedLines.map((l) => l.lineTotal));
  const extractedTaxable = taxableMatch ? parseNum(taxableMatch[1]) : linesSum;
  const sumSplitTax = roundMoney(addMoney(addMoney(parseNum(cgstMatch?.[1]), parseNum(sgstMatch?.[1])), parseNum(igstMatch?.[1])));
  const computedLinesTax = sumMoney(extractedLines.map((l) => roundMoney((l.lineTotal * l.gstRate) / 100)));
  const extractedTax = totalTaxMatch
    ? parseNum(totalTaxMatch[1])
    : sumSplitTax > 0
      ? sumSplitTax
      : computedLinesTax;
  const extractedGrand =
    typeof input.qrHint?.totalInvoiceValue === 'number' && input.qrHint.totalInvoiceValue > 0
      ? roundMoney(input.qrHint.totalInvoiceValue)
      : grandMatch
        ? parseNum(grandMatch[1])
        : roundMoney(addMoney(extractedTaxable, extractedTax));

  // Validate lines + tax === total (within ₹1 rounding tolerance)
  const baseForMath = extractedLines.length > 0 ? linesSum : extractedTaxable;
  const computedLinesPlusTaxTotal = roundMoney(addMoney(baseForMath, extractedTax));
  const mathDifferenceINR = roundMoney(extractedGrand - computedLinesPlusTaxTotal);
  const mathValid = extractedGrand > 0 && Math.abs(mathDifferenceINR) <= 1.0;

  const lowConfidenceFields: string[] = [];
  if (supConf === 'LOW') lowConfidenceFields.push('supplierName');
  if (gstinConf === 'LOW') lowConfidenceFields.push('supplierGstin');
  if (invoiceNoConf === 'LOW') lowConfidenceFields.push('invoiceNo');
  if (invoiceDateConf === 'LOW') lowConfidenceFields.push('invoiceDate');
  if (!mathValid) lowConfidenceFields.push('grandTotal');
  if (extractedLines.some((l) => !l.matchedSkuId)) lowConfidenceFields.push('unmatchedLines');

  return {
    draftId: generateDocumentId('pscan'),
    status: 'DRAFT',
    source: input.source,
    sourceFileName: input.fileName,
    sourcePreviewDataUrl: input.previewDataUrl,
    rawExtractedText: text,
    supplierName: { value: supNameVal, confidence: supConf },
    supplierGstin: { value: gstinVal, confidence: gstinConf, checksumValid: gstinChecksumValid },
    invoiceNo: { value: invoiceNoVal, confidence: invoiceNoConf },
    invoiceDate: { value: invoiceDateVal, confidence: invoiceDateConf },
    lines: extractedLines,
    extractedTaxableTotal: { value: extractedTaxable, confidence: taxableMatch || extractedLines.length > 0 ? 'HIGH' : 'LOW' },
    extractedTaxTotal: { value: extractedTax, confidence: sumSplitTax > 0 || totalTaxMatch ? 'HIGH' : 'MEDIUM' },
    extractedGrandTotal: {
      value: extractedGrand,
      confidence: mathValid ? 'HIGH' : 'LOW',
      note: mathValid ? undefined : `Lines + Tax (${computedLinesPlusTaxTotal.toFixed(2)}) differs from Total (${extractedGrand.toFixed(2)}) by ₹${mathDifferenceINR.toFixed(2)}`
    },
    computedLinesPlusTaxTotal,
    mathDifferenceINR,
    mathValid,
    lowConfidenceFields,
    irn: input.qrHint?.irn,
    createdAt: getIstDateTimeIso()
  };
}

/**
 * Full Purchase Bill Extraction Waterfall (Quota-Controlled):
 * 1. Existing e-Invoice QR FIRST (instant, 100% accurate NIC GSTIN/InvNo/Date/Total/IRN!)
 * 2. Embedded PDF text SECOND (instant on-device digital supplier PDFs)
 * 3. Pluggable Paid Extractor Adapter (if configured) OR Free On-Device Tesseract.js OCR (EN+HI) THIRD!
 * Always returns status === 'DRAFT' until a person reviews and confirms!
 */
export async function extractPurchaseBillWithWaterfall(input: {
  usedScansThisMonth: number;
  monthlyScanLimit: number;
  products: ProductSKU[];
  supplierAliases?: RetailSupplierItemAlias[];
  fileName?: string;
  mimeType?: string;
  previewDataUrl?: string;
  eInvoiceQrPayload?: string;
  pdfBytes?: Uint8Array;
  rawOcrTextOverride?: string;
  imageForOcr?: string | File | Blob;
  paidExtractor?: PurchaseBillExtractorAdapter | null;
}): Promise<{ ok: true; draft: ExtractedPurchaseBillDraft } | { ok: false; error: string }> {
  const quota = checkPurchaseScanQuota(input.usedScansThisMonth, input.monthlyScanLimit);
  if (!quota.allowed) return { ok: false, error: quota.error || 'Scan quota exceeded.' };

  // Step 1: e-Invoice QR FIRST OF ALL!
  let qrHint:
    | { sellerGstin?: string; docNo?: string; docDateIso?: string; totalInvoiceValue?: number; irn?: string }
    | undefined;
  if (input.eInvoiceQrPayload && input.eInvoiceQrPayload.trim()) {
    const parsedQr = parseIndianEInvoiceQr(input.eInvoiceQrPayload.trim());
    if (parsedQr.ok) {
      qrHint = {
        sellerGstin: parsedQr.data.sellerGstin,
        docNo: parsedQr.data.docNo,
        docDateIso: parsedQr.data.docDateIso,
        totalInvoiceValue: parsedQr.data.totalInvoiceValue,
        irn: parsedQr.data.irn
      };
      // If no text/PDF/image supplied alongside QR, return instant e-Invoice QR draft!
      if (!input.rawOcrTextOverride && !input.pdfBytes && !input.imageForOcr && !input.paidExtractor) {
        const draft = parseRawPurchaseBillTextToDraft({
          rawText: `GSTIN: ${parsedQr.data.sellerGstin}\nInvoice No: ${parsedQr.data.docNo}\nDate: ${parsedQr.data.docDateIso}\nGrand Total: ${parsedQr.data.totalInvoiceValue}`,
          source: 'EINVOICE_QR',
          products: input.products,
          supplierAliases: input.supplierAliases,
          fileName: input.fileName,
          previewDataUrl: input.previewDataUrl,
          qrHint
        });
        return { ok: true, draft };
      }
    }
  }

  // Step 2: PDF embedded text SECOND!
  if (input.pdfBytes && input.pdfBytes.length > 0) {
    const pdfText = extractEmbeddedPdfText(input.pdfBytes);
    if (pdfText.length >= 20) {
      const draft = parseRawPurchaseBillTextToDraft({
        rawText: pdfText,
        source: qrHint ? 'EINVOICE_QR' : 'PDF_TEXT',
        products: input.products,
        supplierAliases: input.supplierAliases,
        fileName: input.fileName,
        previewDataUrl: input.previewDataUrl,
        qrHint
      });
      return { ok: true, draft };
    }
  }

  // Step 3A: Pluggable Paid Extractor Adapter (optional future upgrade)
  if (input.paidExtractor) {
    const paidRes = await input.paidExtractor.extractFromInput({
      fileName: input.fileName,
      mimeType: input.mimeType,
      rawText: input.rawOcrTextOverride,
      imageDataUrl: input.previewDataUrl,
      pdfBytes: input.pdfBytes
    });
    if (paidRes.ok && paidRes.rawText) {
      const draft = parseRawPurchaseBillTextToDraft({
        rawText: paidRes.rawText,
        source: 'PAID_ADAPTER',
        products: input.products,
        supplierAliases: input.supplierAliases,
        fileName: input.fileName,
        previewDataUrl: input.previewDataUrl,
        qrHint
      });
      return { ok: true, draft };
    }
  }

  // Step 3B: Free On-Device Tesseract.js OCR (EN + HI) or supplied OCR text!
  let ocrText = (input.rawOcrTextOverride || '').trim();
  if (!ocrText && input.imageForOcr) {
    try {
      ocrText = await runOnDeviceTesseractOcr(input.imageForOcr);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `On-device OCR failed: ${err.message}` : 'On-device OCR could not read image.'
      };
    }
  }

  if (!ocrText && !qrHint) {
    return { ok: false, error: 'Could not extract text from bill. Try a clearer photo or enter lines manually.' };
  }

  const draft = parseRawPurchaseBillTextToDraft({
    rawText: ocrText,
    source: qrHint ? 'EINVOICE_QR' : 'TESSERACT_OCR',
    products: input.products,
    supplierAliases: input.supplierAliases,
    fileName: input.fileName,
    previewDataUrl: input.previewDataUrl,
    qrHint
  });
  return { ok: true, draft };
}
