import type {
  AppLanguage,
  CompanySettings,
  PaidMessagingAdapter,
  RetailBill
} from '../types/domain';
import { APP_VERSION_INFO } from './appVersion';
import { formatINR, normalizeIndianPhoneForLinks } from './indianFormat';
import { getRetailDocumentLabel } from './retailFlowConfig';

export type ThermalReceiptWidth = '58mm' | '80mm';

function padRight(str: string, width: number): string {
  const s = str.slice(0, width);
  return s + ' '.repeat(Math.max(0, width - s.length));
}

function padLeft(str: string, width: number): string {
  const s = str.slice(0, width);
  return ' '.repeat(Math.max(0, width - s.length)) + s;
}

function centerText(str: string, width: number): string {
  const s = str.slice(0, width);
  const pad = Math.max(0, Math.floor((width - s.length) / 2));
  return ' '.repeat(pad) + s;
}

/**
 * Formats an exact 58mm (32-char) or 80mm (48-char) monospace thermal printer receipt
 * showing Cash Memo / Bill of Supply / Tax Invoice header, MRP savings, GST split & bill hash code.
 */
export function formatThermalReceiptText(
  bill: RetailBill,
  company: Pick<CompanySettings, 'legalName' | 'gstin' | 'address' | 'phone' | 'upiId'>,
  width: ThermalReceiptWidth = '58mm'
): string {
  const cols = width === '80mm' ? 48 : 32;
  const sep = '-'.repeat(cols);
  const eq = '='.repeat(cols);
  const docTitle = getRetailDocumentLabel(bill.documentType, 'en');

  const lines: string[] = [
    centerText(company.legalName.toUpperCase(), cols),
    ...(company.address ? [centerText(company.address, cols)] : []),
    ...(company.phone ? [centerText(`Ph: ${company.phone}`, cols)] : []),
    ...(bill.gstStatus !== 'UNREGISTERED' && company.gstin ? [centerText(`GSTIN: ${company.gstin}`, cols)] : []),
    eq,
    centerText(docTitle, cols),
    ...(bill.gstStatus === 'COMPOSITION' ? [centerText('Composition Taxable Person', cols)] : []),
    sep,
    `Bill: ${bill.billNumber}`,
    `Date: ${bill.billDate}  Till: ${bill.tillId}`,
    `Cust: ${bill.customerName}`,
    sep
  ];

  const qtyW = width === '80mm' ? 8 : 6;
  const amtW = width === '80mm' ? 11 : 9;
  const nameW = cols - qtyW - amtW;
  lines.push(`${padRight('ITEM', nameW)}${padLeft('QTY', qtyW)}${padLeft('AMT', amtW)}`);
  lines.push(sep);

  for (const ln of bill.lines) {
    const qtyStr = ln.isLooseItem ? `${ln.qty}${ln.uom}` : `${ln.qty}`;
    const amtStr = ln.lineTotal.toFixed(2);
    lines.push(`${padRight(ln.skuName, nameW)}${padLeft(qtyStr, qtyW)}${padLeft(amtStr, amtW)}`);
    if (ln.slabDiscountPercent > 0) {
      lines.push(`  MRP ${ln.mrp.toFixed(2)} • ${ln.slabDiscountPercent}% slab off`);
    }
  }

  lines.push(sep);
  if (bill.totalDiscountINR > 0) {
    lines.push(`${padRight('You Saved (Discounts):', cols - 10)}${padLeft(bill.totalDiscountINR.toFixed(2), 10)}`);
  }
  if (bill.gstStatus === 'REGULAR') {
    lines.push(`${padRight('Taxable Value:', cols - 10)}${padLeft(bill.totalTaxableValue.toFixed(2), 10)}`);
    if (bill.totalCgst > 0 || bill.totalSgst > 0) {
      lines.push(`${padRight('CGST + SGST:', cols - 10)}${padLeft((bill.totalCgst + bill.totalSgst).toFixed(2), 10)}`);
    }
    if (bill.totalIgst > 0) {
      lines.push(`${padRight('IGST:', cols - 10)}${padLeft(bill.totalIgst.toFixed(2), 10)}`);
    }
  }
  if (bill.roundOff !== 0) {
    lines.push(`${padRight('Round Off:', cols - 10)}${padLeft(bill.roundOff.toFixed(2), 10)}`);
  }
  lines.push(eq);
  lines.push(`${padRight('GRAND TOTAL (INR)', cols - 11)}${padLeft(bill.grandTotal.toFixed(2), 11)}`);
  lines.push(`${padRight(`Paid (${bill.paymentMode}):`, cols - 11)}${padLeft((bill.amountTendered ?? bill.grandTotal).toFixed(2), 11)}`);
  if ((bill.changeReturned ?? 0) > 0) {
    lines.push(`${padRight('Change:', cols - 11)}${padLeft((bill.changeReturned ?? 0).toFixed(2), 11)}`);
  }
  lines.push(sep);
  lines.push(centerText(`Hash: ${bill.billHash}`, cols));
  lines.push(centerText(`RetailFlow ${APP_VERSION_INFO.shortTag}`, cols));
  lines.push(centerText('Thank you! Visit again!', cols));
  return lines.join('\n');
}

export async function buildRetailReceiptPdfBlob(
  bill: RetailBill,
  company: Pick<CompanySettings, 'legalName' | 'gstin' | 'address' | 'phone' | 'upiId'>
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: [80, 180] });
  const text = formatThermalReceiptText(bill, company, '58mm');
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  const split = text.split('\n');
  let y = 8;
  for (const line of split) {
    if (y > 170) break;
    doc.text(line, 4, y);
    y += 4;
  }
  return doc.output('blob');
}

export async function downloadRetailReceiptPdf(
  bill: RetailBill,
  company: Pick<CompanySettings, 'legalName' | 'gstin' | 'address' | 'phone' | 'upiId'>
): Promise<string> {
  const blob = await buildRetailReceiptPdfBlob(bill, company);
  const filename = `${bill.billNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  if (typeof window !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return filename;
}

export function buildRetailWhatsAppReceiptLink(input: {
  bill: RetailBill;
  companyName: string;
  upiId?: string;
  lang?: AppLanguage;
}): { url: string; messageText: string } {
  const isHi = input.lang === 'hinglish' || input.lang === 'hi';
  const docLabel = getRetailDocumentLabel(input.bill.documentType, input.lang ?? 'en');
  const itemLines = input.bill.lines
    .map((l) => `• ${l.skuName} × ${l.qty}${l.isLooseItem ? l.uom : ''} = ${formatINR(l.lineTotal)}`)
    .join('\n');
  const msg = [
    `${input.companyName} — ${docLabel}`,
    `Bill: ${input.bill.billNumber} (${input.bill.billDate})`,
    itemLines,
    isHi
      ? `कुल राशि: ${formatINR(input.bill.grandTotal)} (${input.bill.paymentMode})`
      : `Total: ${formatINR(input.bill.grandTotal)} (${input.bill.paymentMode})`,
    ...(input.bill.totalDiscountINR > 0
      ? [isHi ? `आपकी बचत: ${formatINR(input.bill.totalDiscountINR)}` : `You Saved: ${formatINR(input.bill.totalDiscountINR)}`]
      : []),
    ...(input.upiId ? [`UPI: ${input.upiId}`] : []),
    `RetailFlow ${APP_VERSION_INFO.shortTag}`
  ].join('\n');

  const phone = input.bill.customerPhone ? normalizeIndianPhoneForLinks(input.bill.customerPhone) : '';
  const encoded = encodeURIComponent(msg);
  const url = phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  return { url, messageText: msg };
}

/**
 * Clean plug-in dispatcher: uses the free 1-tap WhatsApp link by default,
 * or delegates to an optional paid WhatsApp API / SMS adapter if plugged in later!
 */
export async function sendRetailReceiptWithOptionalAdapter(input: {
  bill: RetailBill;
  companyName: string;
  upiId?: string;
  lang?: AppLanguage;
  paidAdapter?: PaidMessagingAdapter | null;
}): Promise<{ mode: 'FREE_WHATSAPP_LINK' | 'PAID_ADAPTER'; url?: string; ok: boolean; error?: string }> {
  const free = buildRetailWhatsAppReceiptLink(input);
  if (input.paidAdapter && input.bill.customerPhone) {
    const res = await input.paidAdapter.sendReceiptMessage({
      phone: input.bill.customerPhone,
      messageText: free.messageText
    });
    return { mode: 'PAID_ADAPTER', ok: res.ok, error: res.error };
  }
  return { mode: 'FREE_WHATSAPP_LINK', url: free.url, ok: true };
}
