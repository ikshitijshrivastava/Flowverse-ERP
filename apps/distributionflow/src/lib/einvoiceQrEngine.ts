import { PurchaseInvoice } from '../types/domain';
import {
  computeGstinChecksumChar,
  isValidGSTIN,
  isValidGSTINWithChecksum
} from './indianFormat';
import { roundMoney } from './moneyMath';
import { formatIstDDMMYYYY, getIstDateIso } from './istDate';

export interface ParsedEInvoiceQr {
  sellerGstin: string;
  sellerStateCode: string;
  sellerGstinChecksumValid: boolean;
  buyerGstin: string;
  buyerGstinMismatch: boolean;
  docNo: string;
  docType: string;
  docDateIso: string; // YYYY-MM-DD
  totalInvoiceValue: number;
  itemCount: number;
  mainHsnCode: string;
  irn: string;
  irnDate?: string;
  formatDetected: 'NIC_SIGNED_JWT' | 'PLAIN_JSON';
}

export function decodeBase64UrlToUtf8(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf-8');
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(bytes);
  }
  return binary;
}

export function encodeUtf8ToBase64Url(text: string): string {
  let b64: string;
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(text, 'utf-8').toString('base64');
  } else {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    b64 = btoa(binary);
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Converts Indian GST e-Invoice DocDt ("DD/MM/YYYY", "DD-MM-YYYY", or "YYYY-MM-DD") into ISO YYYY-MM-DD.
 */
export function normalizeIndianQrDate(raw: string): string {
  const trimmed = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const ymdSlash = trimmed.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (ymdSlash) {
    return `${ymdSlash[1]}-${ymdSlash[2]}-${ymdSlash[3]}`;
  }
  return getIstDateIso();
}

function pickField(obj: Record<string, unknown>, keys: string[]): unknown {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase(), v);
  }
  for (const k of keys) {
    const found = lowerMap.get(k.toLowerCase());
    if (found !== undefined && found !== null && String(found).trim() !== '') {
      return found;
    }
  }
  return undefined;
}

/**
 * Parses an Indian GST NIC IRP e-Invoice QR payload (Signed 3-part JWT or plain JSON).
 * Runs 100% client-side with zero paid APIs.
 */
export function parseIndianEInvoiceQr(
  rawText: string,
  companyGstin?: string
): { ok: true; data: ParsedEInvoiceQr } | { ok: false; error: string } {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Empty QR code payload. Scan or upload a valid GST e-Invoice QR image.' };
  }

  if (/^upi:\/\//i.test(trimmed)) {
    return {
      ok: false,
      error: 'That is a UPI payment QR code, not a GST e-Invoice QR code. Scan the NIC e-Invoice QR printed near the top-right of the supplier tax invoice.'
    };
  }

  let parsedObj: Record<string, unknown> | null = null;
  let formatDetected: ParsedEInvoiceQr['formatDetected'] = 'PLAIN_JSON';

  // Case 1: Official NIC IRP Signed JWT (header.payload.signature)
  const parts = trimmed.split('.');
  if (parts.length === 3 && parts[0].length > 4 && parts[1].length > 10) {
    try {
      const payloadStr = decodeBase64UrlToUtf8(parts[1]);
      const outer = JSON.parse(payloadStr) as Record<string, unknown>;
      if (typeof outer.data === 'string') {
        parsedObj = JSON.parse(outer.data) as Record<string, unknown>;
      } else if (outer.data && typeof outer.data === 'object') {
        parsedObj = outer.data as Record<string, unknown>;
      } else {
        parsedObj = outer;
      }
      formatDetected = 'NIC_SIGNED_JWT';
    } catch {
      return {
        ok: false,
        error: 'Could not decode JWT inside QR code. Ensure you scanned the full GST e-Invoice QR cleanly.'
      };
    }
  } else if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    // Case 2: Plain JSON e-Invoice QR
    try {
      const outer = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof outer.data === 'string') {
        parsedObj = JSON.parse(outer.data) as Record<string, unknown>;
      } else if (outer.data && typeof outer.data === 'object') {
        parsedObj = outer.data as Record<string, unknown>;
      } else {
        parsedObj = outer;
      }
      formatDetected = 'PLAIN_JSON';
    } catch {
      return { ok: false, error: 'Invalid JSON inside QR payload.' };
    }
  } else {
    return {
      ok: false,
      error: 'Not a recognized Indian GST e-Invoice QR (expected NIC signed JWT or JSON with SellerGstin, DocNo & TotInvVal).'
    };
  }

  if (!parsedObj || typeof parsedObj !== 'object') {
    return { ok: false, error: 'Decoded e-Invoice QR payload is empty.' };
  }

  const sellerGstin = String(pickField(parsedObj, ['SellerGstin', 'SupplierGstin', 'sgstin']) ?? '').trim().toUpperCase();
  const buyerGstin = String(pickField(parsedObj, ['BuyerGstin', 'RecipientGstin', 'bgstin']) ?? '').trim().toUpperCase();
  const docNo = String(pickField(parsedObj, ['DocNo', 'InvoiceNo', 'invNo']) ?? '').trim();
  const docType = String(pickField(parsedObj, ['DocTyp', 'DocType']) ?? 'INV').trim().toUpperCase();
  const rawDate = String(pickField(parsedObj, ['DocDt', 'DocDate', 'InvoiceDate']) ?? '').trim();
  const rawTotal = pickField(parsedObj, ['TotInvVal', 'TotalInvoiceValue', 'GrandTotal']);
  const totalInvoiceValue = roundMoney(Number(rawTotal ?? 0));
  const itemCount = Math.max(1, Math.floor(Number(pickField(parsedObj, ['ItemCnt', 'ItemCount']) ?? 1) || 1));
  const mainHsnCode = String(pickField(parsedObj, ['MainHsnCode', 'HsnCode', 'HSN']) ?? '').replace(/\D/g, '').slice(0, 8);
  const irn = String(pickField(parsedObj, ['Irn', 'IRN']) ?? '').trim();
  const irnDateRaw = pickField(parsedObj, ['IrnDt', 'IrnDate']);
  const irnDate = irnDateRaw ? String(irnDateRaw).trim() : undefined;

  if (!sellerGstin || !isValidGSTIN(sellerGstin)) {
    return {
      ok: false,
      error: `Missing or invalid SellerGstin ("${sellerGstin || 'blank'}") in e-Invoice QR.`
    };
  }
  if (!docNo) {
    return { ok: false, error: 'Missing Invoice / Document Number (DocNo) in e-Invoice QR.' };
  }
  if (!Number.isFinite(totalInvoiceValue) || totalInvoiceValue <= 0) {
    return { ok: false, error: 'Missing or invalid Total Invoice Value (TotInvVal) in e-Invoice QR.' };
  }

  const cleanCompanyGstin = (companyGstin || '').trim().toUpperCase();
  const buyerGstinMismatch = Boolean(
    cleanCompanyGstin &&
      isValidGSTIN(cleanCompanyGstin) &&
      buyerGstin &&
      isValidGSTIN(buyerGstin) &&
      buyerGstin !== cleanCompanyGstin
  );

  return {
    ok: true,
    data: {
      sellerGstin,
      sellerStateCode: sellerGstin.slice(0, 2),
      sellerGstinChecksumValid: isValidGSTINWithChecksum(sellerGstin),
      buyerGstin,
      buyerGstinMismatch,
      docNo,
      docType,
      docDateIso: normalizeIndianQrDate(rawDate),
      totalInvoiceValue,
      itemCount,
      mainHsnCode,
      irn,
      irnDate,
      formatDetected
    }
  };
}

/**
 * Checks if an e-Invoice has already been uploaded (matches either 64-char IRN or Supplier Bill No).
 */
export function findDuplicateEInvoiceBill(
  existingBills: PurchaseInvoice[],
  irn: string,
  docNo: string
): PurchaseInvoice | undefined {
  const cleanIrn = irn.trim().toLowerCase();
  const cleanDoc = docNo.trim().toUpperCase();
  return existingBills.find((b) => {
    if (cleanIrn && b.irn && b.irn.trim().toLowerCase() === cleanIrn) return true;
    if (cleanDoc && b.supplierInvoiceNo.trim().toUpperCase() === cleanDoc) return true;
    return false;
  });
}

/**
 * Back-calculates a unit pre-tax purchase price from an inclusive GST e-Invoice total.
 */
export function suggestTaxableUnitPriceFromEInvoiceTotal(
  totalInvoiceValue: number,
  gstRate: number,
  qty: number = 1
): number {
  const safeQty = Math.max(1, Math.floor(qty));
  const divisor = 1 + Math.max(0, gstRate) / 100;
  return roundMoney(Math.max(0.01, totalInvoiceValue / divisor / safeQty));
}

/**
 * Builds a realistic NIC IRP 3-part Signed JWT e-Invoice QR payload for demo/QA testing.
 */
export function buildSampleEInvoiceQrJwt(overrides?: {
  sellerGstin?: string;
  buyerGstin?: string;
  docNo?: string;
  docDt?: string;
  totInvVal?: number;
  mainHsnCode?: string;
  itemCnt?: number;
  irn?: string;
}): string {
  const validSeller = overrides?.sellerGstin ?? `27AAACH1111A1Z${computeGstinChecksumChar('27AAACH1111A1Z')}`;
  const validBuyer = overrides?.buyerGstin ?? `29AABCU9603R1Z${computeGstinChecksumChar('29AABCU9603R1Z')}`;
  const todayDdMmYyyy = formatIstDDMMYYYY();

  const innerData = {
    SellerGstin: validSeller,
    BuyerGstin: validBuyer,
    DocNo: overrides?.docNo ?? `HCG/26-27/${String(Date.now()).slice(-4)}`,
    DocTyp: 'INV',
    DocDt: overrides?.docDt ?? todayDdMmYyyy,
    TotInvVal: overrides?.totInvVal ?? 14160,
    ItemCnt: overrides?.itemCnt ?? 2,
    MainHsnCode: overrides?.mainHsnCode ?? '34011190',
    Irn:
      overrides?.irn ??
      `a1b2c3d4e5f60718293a4b5c6d7e8f9011223344556677889900aabbccdd${String(Date.now()).slice(-4)}`,
    IrnDt: `${getIstDateIso()} 10:30:00`
  };

  const header = encodeUtf8ToBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = encodeUtf8ToBase64Url(
    JSON.stringify({ data: JSON.stringify(innerData), iss: 'NIC' })
  );
  const signature = encodeUtf8ToBase64Url('NIC-IRP-DEMO-SIGNATURE');
  return `${header}.${payload}.${signature}`;
}
