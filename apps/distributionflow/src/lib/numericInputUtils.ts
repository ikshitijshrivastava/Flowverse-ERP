/**
 * Sanitizes user keystrokes for Indian ERP numeric fields (Android/Tablet/Desktop):
 * - Strips odd non-numeric characters (spaces, currency symbols, letters)
 * - Strips accidental leading zeros (e.g., "0499" -> "499", "007" -> "7")
 * - Preserves empty string "" while typing so backspacing never traps a "0"
 * - Preserves decimal values like "0.5" or "499.50" when allowDecimal is true
 * - Preserves a single leading minus sign when allowNegative is true (e.g., round-off "-0.45")
 */
export function sanitizeNumericString(
  raw: string,
  allowDecimal: boolean = false,
  allowNegative: boolean = false
): string {
  if (!raw) return '';
  const isNeg = allowNegative && raw.trim().startsWith('-');
  const unsignedRaw = isNeg ? raw.trim().slice(1) : raw;

  let cleaned = allowDecimal
    ? unsignedRaw.replace(/[^0-9.]/g, '')
    : unsignedRaw.replace(/[^0-9]/g, '');

  if (allowDecimal) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
    if (cleaned.startsWith('.')) {
      cleaned = '0' + cleaned;
    }
  }

  if (!cleaned) return isNeg ? '-' : '';

  let formatted: string;
  if (allowDecimal && cleaned.includes('.')) {
    const [intPart, decPart] = cleaned.split('.');
    const strippedInt = intPart.replace(/^0+(?=\d)/, '') || '0';
    formatted = `${strippedInt}.${decPart}`;
  } else {
    formatted = cleaned.replace(/^0+(?=\d)/, '');
  }

  return isNeg ? `-${formatted}` : formatted;
}

export function parseSanitizedNumber(raw: string, min: number = 0, max?: number): number {
  const n = Number(raw);
  if (!raw || raw === '-' || Number.isNaN(n)) return min;
  const clampedMin = Math.max(min, n);
  return typeof max === 'number' ? Math.min(max, clampedMin) : clampedMin;
}
