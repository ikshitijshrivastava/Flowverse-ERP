import { CompanySettings, GSTInvoice, Retailer } from '../types/domain';
import { HSNSummaryRow, summarizeHSN } from './gstEngine';
import { amountToIndianWords, formatINR, INDIAN_STATE_CODES } from './indianFormat';
import { buildUpiPaymentLink, buildWhatsAppInvoicePdfShareUrl } from './enterpriseOpsEngine';
import { APP_VERSION_INFO } from './appVersion';

export interface GstInvoicePdfModel {
  filename: string;
  sellerName: string;
  sellerAddress: string;
  sellerGstin: string;
  sellerStateLabel: string;
  sellerContact: string;
  buyerName: string;
  buyerAddress: string;
  buyerGstin: string;
  buyerStateLabel: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  supplyType: GSTInvoice['supplyType'];
  status: GSTInvoice['status'];
  lines: GSTInvoice['lines'];
  hsnRows: HSNSummaryRow[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  amountInWords: string;
  upiId: string;
  upiPayLink: string;
  bankSummary: string;
  terms: string;
}

function pdfCurrency(amount: number): string {
  return formatINR(amount).replace('₹', 'Rs. ');
}

export function buildGstInvoicePdfModel(
  invoice: GSTInvoice,
  company: CompanySettings,
  retailer?: Retailer
): GstInvoicePdfModel {
  const sellerStateCode = invoice.sellerStateCode || company.stateCode || '29';
  const buyerStateCode = invoice.buyerStateCode || retailer?.stateCode || sellerStateCode;
  const sellerStateName = INDIAN_STATE_CODES[sellerStateCode] ?? '';
  const buyerStateName = INDIAN_STATE_CODES[buyerStateCode] ?? '';

  const safeInvName = invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]+/g, '-');
  const payAmount = invoice.balanceDue > 0 ? invoice.balanceDue : invoice.grandTotal;
  const upiId = (company.upiId || '').trim();
  const upiPayLink =
    upiId && payAmount > 0
      ? buildUpiPaymentLink(upiId, company.legalName, payAmount, `Invoice ${invoice.invoiceNumber}`)
      : '';

  const addressParts = [company.address, company.city, company.pincode].filter((s) => Boolean(s && s.trim()));
  const buyerAddressParts = [retailer?.address, retailer?.city].filter((s) => Boolean(s && s.trim()));
  const bankParts = [
    company.bankName,
    company.accountNumber ? `A/C: ${company.accountNumber}` : '',
    company.ifscCode ? `IFSC: ${company.ifscCode}` : ''
  ].filter(Boolean);

  return {
    filename: `GST-Invoice-${safeInvName}.pdf`,
    sellerName: invoice.sellerName || company.legalName || 'DistributionFlow Enterprise',
    sellerAddress: addressParts.join(', '),
    sellerGstin: invoice.sellerGstin || company.gstin || 'UNREGISTERED',
    sellerStateLabel: `${sellerStateCode}${sellerStateName ? ` - ${sellerStateName}` : ''}`,
    sellerContact: [company.phone ? `Ph: ${company.phone}` : '', company.email || ''].filter(Boolean).join(' | '),
    buyerName: invoice.retailerName,
    buyerAddress: buyerAddressParts.join(', '),
    buyerGstin: invoice.retailerGstin || retailer?.gstin || 'Unregistered / B2CS',
    buyerStateLabel: `${buyerStateCode}${buyerStateName ? ` - ${buyerStateName}` : ''}`,
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: invoice.invoiceDate,
    dueDate: invoice.dueDate,
    supplyType: invoice.supplyType,
    status: invoice.status,
    lines: invoice.lines,
    hsnRows: summarizeHSN(invoice.lines),
    totalTaxableValue: invoice.totalTaxableValue,
    totalCgst: invoice.totalCgst,
    totalSgst: invoice.totalSgst,
    totalIgst: invoice.totalIgst,
    totalCess: invoice.totalCess,
    roundOff: invoice.roundOff,
    grandTotal: invoice.grandTotal,
    amountPaid: invoice.amountPaid,
    balanceDue: invoice.balanceDue,
    amountInWords: amountToIndianWords(invoice.grandTotal),
    upiId,
    upiPayLink,
    bankSummary: bankParts.join(' | '),
    terms:
      invoice.documentType === 'BILL_OF_SUPPLY' && company.taxScheme === 'COMPOSITION'
        ? 'Composition taxable person, not eligible to collect tax on supplies. ' + (company.termsAndConditions || '')
        : (company.termsAndConditions || 'Goods once sold will not be taken back without a valid Credit Note.')
  };
}

export async function generateGstInvoicePdfBlob(
  invoice: GSTInvoice,
  company: CompanySettings,
  retailer?: Retailer
): Promise<{ blob: Blob; filename: string; model: GstInvoicePdfModel }> {
  const model = buildGstInvoicePdfModel(invoice, company, retailer);
  const [{ jsPDF }, QRCode] = await Promise.all([
    import('jspdf'),
    import('qrcode')
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 282) {
      doc.addPage();
      y = 14;
    }
  };

  // Title Bar
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y - 5, contentWidth, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const docHeading = invoice.documentType === 'BILL_OF_SUPPLY' ? 'BILL OF SUPPLY (COMPOSITION / UNREGISTERED)' : 'TAX INVOICE (ORIGINAL FOR RECIPIENT)';
  doc.text(docHeading, margin + 3, y + 1.5);
  doc.setFontSize(9);
  doc.text(
    invoice.documentType === 'BILL_OF_SUPPLY' ? 'BILL OF SUPPLY (0% GST)' : (model.supplyType === 'INTRA_STATE' ? 'INTRA-STATE (CGST + SGST)' : 'INTER-STATE (IGST)'),
    pageWidth - margin - 3,
    y + 1.5,
    { align: 'right' }
  );

  y += 10;
  doc.setTextColor(15, 23, 42);

  // Seller & Invoice Meta Grid
  const colSplit = margin + contentWidth * 0.58;
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 28);
  doc.line(colSplit, y, colSplit, y + 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(model.sellerName.slice(0, 48), margin + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (model.sellerAddress) {
    doc.text(doc.splitTextToSize(model.sellerAddress, contentWidth * 0.54).slice(0, 2), margin + 3, y + 11);
  }
  doc.setFont('helvetica', 'bold');
  doc.text(`GSTIN: ${model.sellerGstin}`, margin + 3, y + 20);
  doc.setFont('helvetica', 'normal');
  doc.text(`State: ${model.sellerStateLabel}`, margin + 3, y + 24.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Invoice No: ${model.invoiceNumber}`, colSplit + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Invoice Date: ${model.invoiceDate}`, colSplit + 3, y + 11.5);
  doc.text(`Due Date: ${model.dueDate}`, colSplit + 3, y + 16.5);
  doc.text(`Status: ${model.status}`, colSplit + 3, y + 21.5);
  if (model.sellerContact) {
    doc.setFontSize(7.5);
    doc.text(model.sellerContact.slice(0, 44), colSplit + 3, y + 25.5);
  }

  y += 31;

  // Buyer Box
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 18, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('BILLED TO (BUYER)', margin + 3, y + 4.5);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(model.buyerName.slice(0, 58), margin + 3, y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Buyer GSTIN: ${model.buyerGstin}  |  Place of Supply: ${model.buyerStateLabel}`, margin + 3, y + 14.5);
  if (model.buyerAddress) {
    doc.text(model.buyerAddress.slice(0, 48), pageWidth - margin - 3, y + 9.5, { align: 'right' });
  }

  y += 22;

  // Items Table
  const drawItemsHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('#', margin + 2, y + 4.8);
    doc.text('Item Description', margin + 8, y + 4.8);
    doc.text('HSN', margin + 74, y + 4.8);
    doc.text('Qty', margin + 96, y + 4.8, { align: 'right' });
    doc.text('Rate', margin + 114, y + 4.8, { align: 'right' });
    doc.text('Disc%', margin + 126, y + 4.8, { align: 'right' });
    doc.text('Taxable', margin + 146, y + 4.8, { align: 'right' });
    doc.text('GST%', margin + 158, y + 4.8, { align: 'right' });
    doc.text('Total', pageWidth - margin - 2, y + 4.8, { align: 'right' });
    y += 7;
  };

  drawItemsHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  if (model.lines.length === 0) {
    doc.rect(margin, y, contentWidth, 7);
    doc.text('Consolidated B2B GST Supply', margin + 8, y + 4.8);
    doc.text(pdfCurrency(model.totalTaxableValue), margin + 146, y + 4.8, { align: 'right' });
    doc.text(pdfCurrency(model.grandTotal), pageWidth - margin - 2, y + 4.8, { align: 'right' });
    y += 7;
  } else {
    model.lines.forEach((line, idx) => {
      if (y + 7 > 275) {
        doc.addPage();
        y = 14;
        drawItemsHeader();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
      }
      doc.rect(margin, y, contentWidth, 7);
      const qtyLabel = line.freeQty > 0 ? `${line.qty}+${line.freeQty}F` : String(line.qty);
      doc.text(String(idx + 1), margin + 2, y + 4.8);
      doc.text(line.skuName.slice(0, 38), margin + 8, y + 4.8);
      doc.text(line.hsnCode || '-', margin + 74, y + 4.8);
      doc.text(qtyLabel, margin + 96, y + 4.8, { align: 'right' });
      doc.text(line.unitPrice.toFixed(2), margin + 114, y + 4.8, { align: 'right' });
      doc.text(`${line.discountPercent}%`, margin + 126, y + 4.8, { align: 'right' });
      doc.text(line.taxableValue.toFixed(2), margin + 146, y + 4.8, { align: 'right' });
      doc.text(`${line.gstRate}%`, margin + 158, y + 4.8, { align: 'right' });
      doc.text(line.lineTotal.toFixed(2), pageWidth - margin - 2, y + 4.8, { align: 'right' });
      y += 7;
    });
  }

  y += 5;

  // HSN Summary Table
  if (model.hsnRows.length > 0) {
    ensureSpace(14 + model.hsnRows.length * 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('HSN / SAC Tax Summary', margin, y);
    y += 2;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 6.5, 'FD');
    doc.setFontSize(7.5);
    doc.text('HSN Code', margin + 2, y + 4.5);
    doc.text('GST %', margin + 36, y + 4.5, { align: 'right' });
    doc.text('Taxable Value', margin + 68, y + 4.5, { align: 'right' });
    doc.text('CGST', margin + 96, y + 4.5, { align: 'right' });
    doc.text('SGST', margin + 122, y + 4.5, { align: 'right' });
    doc.text('IGST', margin + 148, y + 4.5, { align: 'right' });
    doc.text('Total Tax', pageWidth - margin - 2, y + 4.5, { align: 'right' });
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    for (const h of model.hsnRows) {
      ensureSpace(7);
      doc.rect(margin, y, contentWidth, 6);
      doc.text(h.hsnCode, margin + 2, y + 4.2);
      doc.text(`${h.gstRate}%`, margin + 36, y + 4.2, { align: 'right' });
      doc.text(h.taxableValue.toFixed(2), margin + 68, y + 4.2, { align: 'right' });
      doc.text(h.cgstAmount.toFixed(2), margin + 96, y + 4.2, { align: 'right' });
      doc.text(h.sgstAmount.toFixed(2), margin + 122, y + 4.2, { align: 'right' });
      doc.text(h.igstAmount.toFixed(2), margin + 148, y + 4.2, { align: 'right' });
      doc.text(h.totalTax.toFixed(2), pageWidth - margin - 2, y + 4.2, { align: 'right' });
      y += 6;
    }
    y += 5;
  }

  // Bottom Summary: Left (Amount in Words + UPI QR) | Right (Tax Split & Totals)
  ensureSpace(64);
  const summaryTop = y;
  const leftW = contentWidth * 0.56;
  const rightX = margin + leftW + 4;
  const rightW = contentWidth - leftW - 4;

  const taxRows: Array<[string, string, boolean?]> = [
    ['Taxable Value', pdfCurrency(model.totalTaxableValue)],
    ...(model.supplyType === 'INTRA_STATE'
      ? ([
          ['CGST', pdfCurrency(model.totalCgst)],
          ['SGST', pdfCurrency(model.totalSgst)]
        ] as Array<[string, string]>)
      : ([['IGST', pdfCurrency(model.totalIgst)]] as Array<[string, string]>)),
    ...(model.totalCess > 0 ? ([['GST Cess', pdfCurrency(model.totalCess)]] as Array<[string, string]>) : []),
    ['Round Off', pdfCurrency(model.roundOff)],
    ['Grand Total', pdfCurrency(model.grandTotal), true],
    ['Amount Paid', pdfCurrency(model.amountPaid)],
    ['Balance Due', pdfCurrency(model.balanceDue), true]
  ];

  const rightBoxH = Math.max(46, taxRows.length * 6 + 6);
  doc.rect(rightX, summaryTop, rightW, rightBoxH);
  let ry = summaryTop + 6;
  for (const [label, val, bold] of taxRows) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9 : 8);
    doc.text(label, rightX + 3, ry);
    doc.text(val, rightX + rightW - 3, ry, { align: 'right' });
    ry += 6;
  }

  doc.rect(margin, summaryTop, leftW, rightBoxH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Amount Chargeable (in Words):', margin + 3, summaryTop + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const wordsLines = doc.splitTextToSize(model.amountInWords, leftW - 6);
  doc.text(wordsLines.slice(0, 2), margin + 3, summaryTop + 9.5);

  const ly = summaryTop + 19;
  if (model.upiPayLink) {
    try {
      const qrDataUrl = await QRCode.toDataURL(model.upiPayLink, { width: 220, margin: 1 });
      doc.addImage(qrDataUrl, 'PNG', margin + 3, ly - 1, 24, 24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Scan to Pay via UPI', margin + 30, ly + 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`UPI ID: ${model.upiId}`, margin + 30, ly + 9);
      doc.text(
        `Payable: ${pdfCurrency(model.balanceDue > 0 ? model.balanceDue : model.grandTotal)}`,
        margin + 30,
        ly + 13.5
      );
      doc.setFontSize(6.5);
      doc.text('Note: UPI initiates payment; share UTR', margin + 30, ly + 18);
      doc.text('for receipt verification & reconciliation.', margin + 30, ly + 21.5);
    } catch {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(`UPI ID: ${model.upiId}`, margin + 3, ly + 4);
    }
  } else if (model.bankSummary) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('Bank Details:', margin + 3, ly + 2);
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(model.bankSummary, leftW - 6).slice(0, 2), margin + 3, ly + 6.5);
  }

  y = summaryTop + rightBoxH + 5;
  ensureSpace(18);
  if (model.bankSummary && model.upiPayLink) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`Bank: ${model.bankSummary}`, margin, y);
    y += 4.5;
  }
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text(`Terms: ${model.terms.slice(0, 125)}`, margin, y);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`For ${model.sellerName}`, pageWidth - margin, y + 6, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('Authorised Signatory (Computer Generated Tax Invoice)', pageWidth - margin, y + 11, { align: 'right' });
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(APP_VERSION_INFO.exportFooter, margin, 290);

  const blob = doc.output('blob');
  return { blob, filename: model.filename, model };
}

export async function downloadGstInvoicePdf(
  invoice: GSTInvoice,
  company: CompanySettings,
  retailer?: Retailer
): Promise<string> {
  const { blob, filename } = await generateGstInvoicePdfBlob(invoice, company, retailer);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}

export async function shareGstInvoicePdfOnWhatsApp(
  invoice: GSTInvoice,
  company: CompanySettings,
  retailer?: Retailer
): Promise<{ filename: string; waUrl: string }> {
  const filename = await downloadGstInvoicePdf(invoice, company, retailer);
  const waUrl = buildWhatsAppInvoicePdfShareUrl(retailer?.phone ?? '', invoice, company, filename);
  if (typeof window !== 'undefined') {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }
  return { filename, waUrl };
}
