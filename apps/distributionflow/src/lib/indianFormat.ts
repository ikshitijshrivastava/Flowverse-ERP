import { getIstFinancialYear } from './istDate';
export const INDIAN_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab',
  '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi',
  '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram',
  '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal',
  '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra',
  '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala',
  '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh'
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

export function getIndianFinancialYear(date: Date | number | string = new Date()): string {
  return getIstFinancialYear(date);
}

export function isValidGSTIN(gstin: string): boolean {
  const cleaned = gstin.trim().toUpperCase();
  const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return regex.test(cleaned) && Boolean(INDIAN_STATE_CODES[cleaned.slice(0, 2)]);
}

const GSTIN_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Computes the official 15th check digit for an Indian GSTIN using GSTN's weighted Mod-36 algorithm.
 */
export function computeGstinChecksumChar(first14: string): string {
  const cleaned = first14.trim().toUpperCase();
  if (cleaned.length !== 14) return '';
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const val = GSTIN_CHARSET.indexOf(cleaned[i]);
    if (val === -1) return '';
    const factor = i % 2 === 0 ? 1 : 2;
    const product = val * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  const remainder = sum % 36;
  const checkCodePoint = (36 - remainder) % 36;
  return GSTIN_CHARSET[checkCodePoint] ?? '';
}

/**
 * Strict Indian GSTIN validator: checks 15-char format, valid Indian state code,
 * AND official GSTN Mod-36 checksum on the 15th character.
 */
export function isValidGSTINWithChecksum(gstin: string): boolean {
  const cleaned = gstin.trim().toUpperCase();
  if (!isValidGSTIN(cleaned)) return false;
  return computeGstinChecksumChar(cleaned.slice(0, 14)) === cleaned[14];
}

export function validateOptionalGstinWithChecksum(gstin: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = gstin.trim().toUpperCase();
  if (!normalized) return { valid: true, normalized: '' };
  if (!isValidGSTIN(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'GSTIN must be 15 characters with a valid Indian state code (e.g. 29AABCU9603R1ZJ).'
    };
  }
  const expected = computeGstinChecksumChar(normalized.slice(0, 14));
  if (normalized[14] !== expected) {
    return {
      valid: false,
      normalized,
      error: `Invalid GSTIN checksum digit (got "${normalized[14]}", expected "${expected}"). Please re-check the 15-digit GSTIN.`
    };
  }
  return { valid: true, normalized };
}


export function isValidIndianMobile(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-+]/g, '').replace(/^91/, '');
  return /^[6-9][0-9]{9}$/.test(cleaned);
}

export function normalizeIndianPhoneForLinks(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function twoDigitWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitWords(rem));
  return parts.join(' ');
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];

  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }

  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;
  if (lakh > 0) {
    parts.push(`${twoDigitWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;
  if (thousand > 0) {
    parts.push(`${twoDigitWords(thousand)} Thousand`);
  }

  if (rem > 0) {
    parts.push(threeDigitWords(rem));
  }

  return parts.join(' ');
}

/**
 * Converts an INR amount to Indian currency words (Crore, Lakh, Thousand, Paise).
 */
export function amountToIndianWords(amount: number): string {
  const abs = Math.abs(amount);
  const rupees = Math.floor(abs);
  const paise = Math.round((abs - rupees) * 100);
  const prefix = amount < 0 ? 'Minus ' : '';

  if (rupees === 0 && paise === 0) {
    return 'Rupees Zero Only';
  }

  const rupeeWords = integerToIndianWords(rupees);
  if (paise > 0) {
    const paiseWords = twoDigitWords(paise);
    return `${prefix}Rupees ${rupeeWords} and ${paiseWords} Paise Only`;
  }
  return `${prefix}Rupees ${rupeeWords} Only`;
}
