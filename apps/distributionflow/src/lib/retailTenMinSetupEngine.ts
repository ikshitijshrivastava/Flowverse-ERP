import type { AppLanguage, ProductSKU, RetailGstStatus } from '../types/domain';
import { getIstDateTimeIso } from './istDate';
import { generateDocumentId } from './idGenerator';

export interface SetupPlainFixTip {
  id: string;
  issueEn: string;
  issueHinglish: string;
  fixEn: string;
  fixHinglish: string;
}

export const PRINTER_PLAIN_FIXES: readonly SetupPlainFixTip[] = [
  {
    id: 'pfix-bt',
    issueEn: 'Bluetooth printer is not showing',
    issueHinglish: 'Bluetooth प्रिंटर नहीं दिख रहा',
    fixEn: 'Turn on the printer, pair it once in your tablet Bluetooth settings, and tap Test Print again.',
    fixHinglish: 'प्रिंटर चालू करें, टैबलेट की Bluetooth सेटिंग में एक बार पेयर करें और फिर Test Print दबाएँ।'
  },
  {
    id: 'pfix-blank',
    issueEn: 'Paper came out blank',
    issueHinglish: 'कागज़ खाली निकला',
    fixEn: 'Flip the thermal paper roll upside down so the shiny side faces the print head, then reprint.',
    fixHinglish: 'थर्मल पेपर रोल को पलटकर चमकदार हिस्सा ऊपर रखें और दोबारा प्रिंट करें।'
  },
  {
    id: 'pfix-skip',
    issueEn: 'No printer in shop right now',
    issueHinglish: 'अभी दुकान में प्रिंटर नहीं है',
    fixEn: 'Skip the printer safely and send every bill directly to your customer on WhatsApp for free.',
    fixHinglish: 'प्रिंटर को छोड़ दें और हर bill सीधे ग्राहक के WhatsApp पर मुफ़्त भेजें।'
  }
];

export const SCANNER_PLAIN_FIXES: readonly SetupPlainFixTip[] = [
  {
    id: 'sfix-usb',
    issueEn: 'USB or Bluetooth scanner beeps but does not type',
    issueHinglish: 'स्कैनर बीप करता है पर नंबर नहीं लिखता',
    fixEn: 'Tap inside the Test Box first and make sure your scanner is in Keyboard (HID) mode.',
    fixHinglish: 'पहले टेस्ट बॉक्स में टैप करें और स्कैनर को Keyboard (HID) मोड में रखें।'
  },
  {
    id: 'sfix-cam',
    issueEn: 'Tablet camera will not scan',
    issueHinglish: 'टैबलेट का कैमरा स्कैन नहीं कर रहा',
    fixEn: 'Allow Camera permission in Chrome settings and hold the barcode 15 cm away in good light.',
    fixHinglish: 'Chrome सेटिंग में कैमरा अनुमति चालू करें और barcode को अच्छी रोशनी में रखें।'
  },
  {
    id: 'sfix-skip',
    issueEn: 'No barcode scanner right now',
    issueHinglish: 'अभी स्कैनर नहीं है',
    fixEn: 'Use the 30 picture tiles or type any item name in English or Hindi to bill just as fast.',
    fixHinglish: '30 फोटो टाइल्स टैप करें या English/हिंदी में नाम लिखकर तेज़ी से bill बनाएँ।'
  }
];

export function buildPrinterTestSlip(input: {
  shopName: string;
  gstStatus: RetailGstStatus;
  width: '58mm' | '80mm';
}): string {
  const cols = input.width === '80mm' ? 42 : 32;
  const line = '-'.repeat(cols);
  const now = getIstDateTimeIso().slice(0, 16).replace('T', ' ');
  return [
    input.shopName.slice(0, cols),
    'PRINTER TEST SLIP — OK',
    line,
    `Width: ${input.width} | GST: ${input.gstStatus}`,
    `Time (IST): ${now}`,
    line,
    'Sample Item 1kg     Rs 48.00',
    'TOTAL               Rs 48.00',
    line,
    'Printer ready for RetailFlow!'
  ].join('\n');
}

export function validateScannerTestCode(rawCode: string, lang: AppLanguage = 'en'): {
  ok: boolean;
  cleanCode: string;
  message: string;
} {
  const cleanCode = (rawCode || '').trim().replace(/\s+/g, '');
  const isHi = lang === 'hinglish' || lang === 'hi';
  if (cleanCode.length < 4) {
    return {
      ok: false,
      cleanCode,
      message: isHi
        ? 'स्कैन किया गया कोड बहुत छोटा है, इसलिए barcode को दोबारा स्कैन करें या Sample Test दबाएँ।'
        : 'The scanned code is too short, so scan a product barcode again or tap Sample Barcode Test.'
    };
  }
  return {
    ok: true,
    cleanCode,
    message: isHi
      ? `स्कैनर तैयार है (${cleanCode}) — अब आप सीधे काउंटर पर स्कैन कर सकते हैं।`
      : `Scanner is working (${cleanCode}) — you are ready to scan items at the counter.`
  };
}

export interface SetupReviewItemRow {
  tempId: string;
  name: string;
  mrp: number;
  sellingPrice: number;
  gstRate: number;
  barcode: string;
  uom: string;
  source: 'CSV_EXCEL' | 'PHOTO_OCR';
  needsReview: boolean;
  reviewNote?: string;
}

export function parseItemsFromSpreadsheetText(rawText: string): SetupReviewItemRow[] {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const rows: SetupReviewItemRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const sep = rawLine.includes('\t') ? '\t' : ',';
    const cols = rawLine.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && /name|item|product/i.test(cols[0] || '') && /mrp|price|rate/i.test(cols.join(' '))) {
      continue;
    }
    const name = (cols[0] || '').trim();
    if (!name || name.length < 2) continue;
    const mrp = Math.max(0, Number.parseFloat(cols[1] || '0') || 0);
    const parsedSell = Number.parseFloat(cols[2] || '') || 0;
    const sellingPrice = parsedSell > 0 ? (mrp > 0 ? Math.min(mrp, parsedSell) : parsedSell) : mrp;
    const gstRate = [0, 5, 12, 18, 28].includes(Number(cols[3])) ? Number(cols[3]) : 5;
    const barcode = (cols[4] || '').trim() || `890${String(100000 + i)}`;
    const uom = (cols[5] || 'PCS').toUpperCase();
    const needsReview = mrp <= 0 || sellingPrice <= 0;

    rows.push({
      tempId: `imp-csv-${i + 1}`,
      name,
      mrp: mrp > 0 ? mrp : sellingPrice,
      sellingPrice,
      gstRate,
      barcode,
      uom,
      source: 'CSV_EXCEL',
      needsReview,
      reviewNote: needsReview ? 'Check missing MRP or selling price before saving.' : undefined
    });
  }
  return rows;
}

export function parseItemsFromPhotoPriceListText(rawOcrText: string): SetupReviewItemRow[] {
  const lines = (rawOcrText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const rows: SetupReviewItemRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(total|grand total|gstin|invoice|date|subtotal|thank you)/i.test(line)) continue;
    const m = line.match(/^([A-Za-z0-9\u0900-\u097F .()/%&-]{2,}?)\s*(?:-|:|\|)?\s*(?:rs\.?|₹|mrp)?\s*(\d+(?:\.\d{1,2})?)(?:\s+(?:rs\.?|₹)?\s*(\d+(?:\.\d{1,2})?))?/i);
    if (!m) continue;
    const name = m[1].trim();
    if (name.length < 2 || /^\d+$/.test(name)) continue;
    const n1 = Number.parseFloat(m[2]) || 0;
    const n2 = m[3] ? Number.parseFloat(m[3]) || 0 : 0;
    const mrp = Math.max(n1, n2);
    const sellingPrice = n2 > 0 ? Math.min(n1, n2) : n1;
    const needsReview = mrp <= 0 || n2 === 0;
    rows.push({
      tempId: `imp-ocr-${i + 1}`,
      name,
      mrp,
      sellingPrice,
      gstRate: 5,
      barcode: `890${String(200000 + i)}`,
      uom: 'PCS',
      source: 'PHOTO_OCR',
      needsReview,
      reviewNote: needsReview ? 'Photo scan guessed price — verify MRP & rate.' : undefined
    });
  }
  return rows;
}

function normalizeProductUom(raw: string): ProductSKU['uom'] {
  const up = (raw || '').trim().toUpperCase();
  if (up === 'BOX' || up === 'CASE' || up === 'KG' || up === 'LTR' || up === 'PCS') return up;
  if (up === 'L' || up === 'LITRE' || up === 'ML') return 'LTR';
  if (up === 'GM' || up === 'G' || up === 'GRAM' || up === 'BAG') return 'KG';
  return 'PCS';
}

export function convertReviewedRowsToProductSkus(rows: SetupReviewItemRow[]): ProductSKU[] {
  return rows
    .filter((r) => r.name.trim().length >= 2 && r.mrp > 0)
    .map((r, idx): ProductSKU => ({
      id: generateDocumentId(`sku-setup-${idx + 1}`),
      skuCode: `RF-${String(idx + 1).padStart(3, '0')}`,
      barcode: r.barcode || `890${String(300000 + idx)}`,
      name: r.name.trim(),
      brand: 'Shop Item',
      category: 'General',
      principalId: 'pr-local',
      hsnCode: '2106',
      gstRate: r.gstRate,
      cessRate: 0,
      uom: normalizeProductUom(r.uom),
      mrp: r.mrp,
      purchasePrice: Math.max(1, Math.round(r.sellingPrice * 0.85 * 100) / 100),
      sellingPrice: Math.min(r.mrp, r.sellingPrice > 0 ? r.sellingPrice : r.mrp),
      reorderLevel: 10,
      active: true,
      quickKeyFavorite: idx < 30,
      channels: ['retail']
    }));
}

export const SAMPLE_SETUP_CSV_TEXT = [
  'Item Name,MRP,Selling Price,GST%,Barcode,Unit',
  'Tata Salt 1kg,28,27,0,8904043901015,PKT',
  'Aashirvaad Atta 5kg,260,248,5,8901725121112,BAG',
  'Fortune Sunflower Oil 1L,155,148,5,8901491101813,LTR',
  'Lux Bath Soap 100g,38,36,18,8901030865213,PCS'
].join('\n');
