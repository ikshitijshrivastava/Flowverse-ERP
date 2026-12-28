import type {
  AppLanguage,
  B2bDigitalClaim,
  B2bLinkedCreditNote,
  B2bLinkedInvoice,
  B2bPaymentSettlement,
  B2bSharedOrder
} from '../types/domain';
import { amountToIndianWords, formatINR, normalizeIndianPhoneForLinks } from './indianFormat';

function safeFileSegment(raw: string): string {
  return (raw || 'doc').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
}

function pdfAsciiINR(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  return `Rs. ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export interface B2bPdfModel {
  filename: string;
  heading: string;
  subHeading: string;
  metaRows: Array<[string, string]>;
  tableHeaders: string[];
  tableRows: string[][];
  totalsRows: Array<[string, string]>;
  footerLines: string[];
}

export function buildB2bTaxInvoicePdfModel(inv: B2bLinkedInvoice, order?: B2bSharedOrder | null): B2bPdfModel {
  const metaRows: Array<[string, string]> = [
    ['Invoice No. (Sales)', inv.salesInvoiceNumber],
    ['Linked Purchase No.', inv.purchaseInvoiceNumber],
    ['Common Tx Ref', inv.transactionRef],
    ['Invoice Date / Due', `${inv.invoiceDateIso} / Due: ${inv.dueDateIso}`],
    ['Supplier', `${inv.distributorBusinessName}${inv.distributorGstin ? ` (GSTIN: ${inv.distributorGstin})` : ''} • State ${inv.distributorStateCode}`],
    ['Buyer', `${inv.retailerBusinessName}${inv.retailerGstin ? ` (GSTIN: ${inv.retailerGstin})` : ''} • State ${inv.retailerStateCode}`],
    ['Tax Type', inv.isInterState ? 'Inter-State Supply (IGST)' : 'Intra-State Supply (CGST + SGST)'],
    ['PO / SO Reference', order ? `${order.retailerPoNumber} / ${order.distributorSoNumber}` : inv.orderId]
  ];
  const tableHeaders = ['Item / HSN', 'Qty (+Free)', 'Rate', 'Taxable', 'GST %', 'Tax Amt', 'Total'];
  const tableRows = inv.lines.map((ln) => {
    const taxAmt = ln.cgstAmountINR + ln.sgstAmountINR + ln.igstAmountINR;
    return [
      `${ln.name} (${ln.hsnCode})`,
      `${ln.billedQty}${ln.freeQty > 0 ? ` (+${ln.freeQty}F)` : ''}`,
      pdfAsciiINR(ln.agreedUnitPriceExclGstINR),
      pdfAsciiINR(ln.taxableAmountINR),
      `${ln.gstRate}%`,
      pdfAsciiINR(taxAmt),
      pdfAsciiINR(ln.lineTotalINR)
    ];
  });
  const totalsRows: Array<[string, string]> = [
    ['Subtotal (Taxable)', pdfAsciiINR(inv.subtotalTaxableINR)],
    ...(inv.isInterState
      ? [['IGST Total', pdfAsciiINR(inv.totalIgstINR)] as [string, string]]
      : [
          ['CGST Total', pdfAsciiINR(inv.totalCgstINR)] as [string, string],
          ['SGST Total', pdfAsciiINR(inv.totalSgstINR)] as [string, string]
        ]),
    ...(inv.freightChargesINR > 0 ? [['Freight Charges', pdfAsciiINR(inv.freightChargesINR)] as [string, string]] : []),
    ...(inv.tcsAmountINR > 0 ? [[`TCS (${inv.tcsRatePercent}%)`, pdfAsciiINR(inv.tcsAmountINR)] as [string, string]] : []),
    ...(inv.roundOffINR !== 0 ? [['Round Off', pdfAsciiINR(inv.roundOffINR)] as [string, string]] : []),
    ['Grand Total', pdfAsciiINR(inv.grandTotalINR)],
    ['Paid / TDS / CN Adj.', `${pdfAsciiINR(inv.amountPaidINR)} / ${pdfAsciiINR(inv.tdsDeductedINR)} / ${pdfAsciiINR(inv.creditNotesAdjustedINR)}`],
    ['Balance Due', pdfAsciiINR(inv.balanceDueINR)]
  ];
  return {
    filename: `${safeFileSegment(inv.salesInvoiceNumber)}.pdf`,
    heading: 'B2B GST TAX INVOICE',
    subHeading: inv.distributorBusinessName,
    metaRows,
    tableHeaders,
    tableRows,
    totalsRows,
    footerLines: [
      `Amount in Words: ${amountToIndianWords(inv.grandTotalINR)}`,
      `Status: ${inv.paymentStatus} | GRN Verified: ${inv.grnVerified ? 'YES' : 'PENDING'} | E-Way Required: ${inv.eWayBillRequired ? 'YES' : 'NO'}`,
      `Accounting Vouchers: ${inv.distributorJournalVoucher} (Dist) / ${inv.retailerJournalVoucher} (Ret)`,
      'Free goods carry Rs. 0.00 taxable value (CGST Sec 15(3)(a) trade scheme compliance).'
    ]
  };
}

export function buildB2bDeliveryChallanPdfModel(order: B2bSharedOrder): B2bPdfModel {
  const metaRows: Array<[string, string]> = [
    ['Challan No.', order.dispatch?.challanNumber || `DC-${order.distributorSoNumber}`],
    ['Common Tx Ref', order.transactionRef],
    ['PO / SO Reference', `${order.retailerPoNumber} / ${order.distributorSoNumber}`],
    ['Supplier', order.distributorBusinessName],
    ['Retailer', `${order.retailerBusinessName} (${order.deliveryTerritory})`],
    ['Vehicle / Transporter', `${order.dispatch?.vehicleNumber || 'TBD'} / ${order.dispatch?.transporterName || 'Own Fleet'}`],
    ['Dispatch / ETA', `${order.dispatch?.dispatchedAtIst?.slice(0, 10) || order.orderDateIso} / ETA: ${order.dispatch?.expectedDeliveryIso || 'TBD'}`],
    ['Status', order.status]
  ];
  const tableHeaders = ['SKU / Item', 'HSN', 'Ordered', 'Dispatched', 'Free', 'Delivered', 'Short/Dmg'];
  const tableRows = order.lines.map((ln) => [
    `${ln.skuCode} - ${ln.name}`,
    ln.hsnCode,
    String(ln.orderedQty),
    String(ln.dispatchedQty || ln.allocatedQty),
    String(ln.freeQty),
    String(ln.deliveredQty),
    `${ln.shortQty}/${ln.damagedQty}`
  ]);
  return {
    filename: `${safeFileSegment(order.dispatch?.challanNumber || order.distributorSoNumber)}.pdf`,
    heading: 'B2B DELIVERY CHALLAN',
    subHeading: order.distributorBusinessName,
    metaRows,
    tableHeaders,
    tableRows,
    totalsRows: [
      ['Freight Charges', pdfAsciiINR(order.freightChargesINR)],
      ['Order Value (Incl. GST)', pdfAsciiINR(order.grandTotalINR)]
    ],
    footerLines: [
      `Delivery POD Ref: ${order.deliveryPod?.podRef || 'Pending Confirmation'}`,
      'Received By (Name & Sign): __________________________    Dispatched By: __________________________'
    ]
  };
}

export function buildB2bCreditNotePdfModel(cn: B2bLinkedCreditNote, claim?: B2bDigitalClaim | null): B2bPdfModel {
  return {
    filename: `${safeFileSegment(cn.creditNoteNumber)}.pdf`,
    heading: 'B2B GST CREDIT NOTE',
    subHeading: claim?.distributorBusinessName || cn.distributorTenantId,
    metaRows: [
      ['Credit Note No.', cn.creditNoteNumber],
      ['Issue Date', cn.issueDateIso],
      ['Common Tx Ref', cn.transactionRef],
      ['Claim Ref', claim ? `${claim.claimNumber} (${claim.category})` : cn.claimId],
      ['Retailer', claim?.retailerBusinessName || cn.retailerTenantId],
      ['Reason', cn.reason]
    ],
    tableHeaders: ['Particulars', 'Qty', 'Taxable Adj.', 'GST Adj.', 'Total Credit'],
    tableRows: [
      [
        claim?.skuName || claim?.category || 'B2B Claim Settlement',
        String(claim?.affectedQty ?? 1),
        pdfAsciiINR(cn.taxableAdjustmentINR),
        pdfAsciiINR(cn.gstAdjustmentINR),
        pdfAsciiINR(cn.totalCreditINR)
      ]
    ],
    totalsRows: [['Total Credit Note Value', pdfAsciiINR(cn.totalCreditINR)]],
    footerLines: [
      `Amount in Words: ${amountToIndianWords(cn.totalCreditINR)}`,
      `Balanced Journals: ${cn.distributorJournalVoucher} (Dist) / ${cn.retailerJournalVoucher} (Ret)`
    ]
  };
}

export function buildB2bPaymentReceiptPdfModel(pay: B2bPaymentSettlement, inv: B2bLinkedInvoice): B2bPdfModel {
  return {
    filename: `${safeFileSegment(`RCPT-${pay.transactionRef}-${pay.id.slice(-5)}`)}.pdf`,
    heading: 'B2B PAYMENT RECEIPT',
    subHeading: inv.distributorBusinessName,
    metaRows: [
      ['Receipt Ref', pay.referenceNo || pay.id],
      ['Payment Date', pay.paymentDateIso],
      ['Common Tx Ref', pay.transactionRef],
      ['Against Invoice', `${inv.salesInvoiceNumber} / ${inv.purchaseInvoiceNumber}`],
      ['Received From', inv.retailerBusinessName],
      ['Payment Mode', pay.paymentMode]
    ],
    tableHeaders: ['Description', 'Amount Paid', 'TDS Deducted', 'Total Settled'],
    tableRows: [
      [
        `Settlement (${pay.paymentMode})`,
        pdfAsciiINR(pay.amountPaidINR),
        pdfAsciiINR(pay.tdsDeductedINR),
        pdfAsciiINR(pay.totalSettledINR)
      ]
    ],
    totalsRows: [
      ['Invoice Grand Total', pdfAsciiINR(inv.grandTotalINR)],
      ['Remaining Balance Due', pdfAsciiINR(inv.balanceDueINR)]
    ],
    footerLines: [
      `Amount in Words: ${amountToIndianWords(pay.totalSettledINR)}`,
      `Recorded By: ${pay.recordedByName} | Invoice Status: ${inv.paymentStatus}`
    ]
  };
}

async function renderModelToPdfDownload(model: B2bPdfModel): Promise<{ ok: boolean; filename: string; error?: string }> {
  try {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(model.heading, 14, 11);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(model.subHeading.slice(0, 70), 14, 18);

    let y = 32;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.5);
    for (const [k, v] of model.metaRows) {
      doc.setFont('helvetica', 'bold');
      doc.text(`${k}:`, 14, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(v).slice(0, 78), 56, y);
      y += 5.5;
    }

    y += 4;
    const colCount = model.tableHeaders.length;
    const colW = 182 / colCount;
    doc.setFillColor(30, 58, 95);
    doc.rect(14, y - 4, 182, 7.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    model.tableHeaders.forEach((h, i) => doc.text(h, 16 + i * colW, y + 1));
    y += 8;

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    for (const row of model.tableRows) {
      if (y > 265) { doc.addPage(); y = 20; }
      row.forEach((cell, i) => doc.text(String(cell).slice(0, 22), 16 + i * colW, y));
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 2, 196, y + 2);
      y += 6.5;
    }

    y += 4;
    doc.setFontSize(8.5);
    for (const [lbl, val] of model.totalsRows) {
      doc.setFont('helvetica', 'bold');
      doc.text(lbl, 118, y);
      doc.text(val, 194, y, { align: 'right' });
      y += 5.5;
    }

    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    for (const fl of model.footerLines) {
      doc.text(fl.slice(0, 105), 14, y);
      y += 5;
    }

    doc.save(model.filename);
    return { ok: true, filename: model.filename };
  } catch (err: unknown) {
    return { ok: false, filename: model.filename, error: err instanceof Error ? err.message : 'PDF generation failed.' };
  }
}

export function downloadB2bTaxInvoicePdf(inv: B2bLinkedInvoice, order?: B2bSharedOrder | null) {
  return renderModelToPdfDownload(buildB2bTaxInvoicePdfModel(inv, order));
}

export function downloadB2bDeliveryChallanPdf(order: B2bSharedOrder) {
  return renderModelToPdfDownload(buildB2bDeliveryChallanPdfModel(order));
}

export function downloadB2bCreditNotePdf(cn: B2bLinkedCreditNote, claim?: B2bDigitalClaim | null) {
  return renderModelToPdfDownload(buildB2bCreditNotePdfModel(cn, claim));
}

export function downloadB2bPaymentReceiptPdf(pay: B2bPaymentSettlement, inv: B2bLinkedInvoice) {
  return renderModelToPdfDownload(buildB2bPaymentReceiptPdfModel(pay, inv));
}

function makeWhatsappUrl(phone: string | undefined, message: string): string {
  const digits = phone ? normalizeIndianPhoneForLinks(phone) : '';
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildB2bOrderWhatsappUrl(order: B2bSharedOrder, lang: AppLanguage = 'en', phone?: string): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const msg = isHi
    ? `नमस्ते ${order.distributorBusinessName}, नया B2B ऑर्डर ${order.retailerPoNumber} (${order.transactionRef}) भेजा गया है। कुल राशि: ${formatINR(order.grandTotalINR)}, आइटम: ${order.lines.length}, स्थिति: ${order.status}। — ${order.retailerBusinessName}`
    : `Hello ${order.distributorBusinessName}, B2B Order ${order.retailerPoNumber} (${order.transactionRef}) from ${order.retailerBusinessName}. Total: ${formatINR(order.grandTotalINR)}, Items: ${order.lines.length}, Status: ${order.status}.`;
  return makeWhatsappUrl(phone, msg);
}

export function buildB2bDispatchWhatsappUrl(order: B2bSharedOrder, lang: AppLanguage = 'en', phone?: string): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const challan = order.dispatch?.challanNumber || order.distributorSoNumber;
  const veh = order.dispatch?.vehicleNumber || 'TBD';
  const eta = order.dispatch?.expectedDeliveryIso || 'soon';
  const msg = isHi
    ? `नमस्ते ${order.retailerBusinessName}, आपका ऑर्डर ${order.distributorSoNumber} डिस्पैच हो गया है। चालान: ${challan}, गाड़ी: ${veh}, संभावित डिलीवरी: ${eta}। कुल राशि: ${formatINR(order.grandTotalINR)}। — ${order.distributorBusinessName}`
    : `Hello ${order.retailerBusinessName}, your B2B order ${order.distributorSoNumber} is dispatched. Challan: ${challan}, Vehicle: ${veh}, ETA: ${eta}, Total: ${formatINR(order.grandTotalINR)}. — ${order.distributorBusinessName}`;
  return makeWhatsappUrl(phone, msg);
}

export function buildB2bInvoiceWhatsappUrl(inv: B2bLinkedInvoice, lang: AppLanguage = 'en', phone?: string): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const msg = isHi
    ? `नमस्ते ${inv.retailerBusinessName}, GST इनवॉइस ${inv.salesInvoiceNumber} (${inv.transactionRef}) तैयार है। कुल: ${formatINR(inv.grandTotalINR)}, बकाया: ${formatINR(inv.balanceDueINR)}, देय तिथि: ${inv.dueDateIso}। — ${inv.distributorBusinessName}`
    : `Hello ${inv.retailerBusinessName}, GST Invoice ${inv.salesInvoiceNumber} (${inv.transactionRef}) from ${inv.distributorBusinessName}. Total: ${formatINR(inv.grandTotalINR)}, Balance Due: ${formatINR(inv.balanceDueINR)}, Due Date: ${inv.dueDateIso}.`;
  return makeWhatsappUrl(phone, msg);
}

export function buildB2bClaimWhatsappUrl(claim: B2bDigitalClaim, lang: AppLanguage = 'en', phone?: string): string {
  const isHi = lang === 'hinglish' || lang === 'hi';
  const msg = isHi
    ? `B2B क्लेम अपडेट ${claim.claimNumber} (${claim.transactionRef}): श्रेणी ${claim.category}, राशि ${formatINR(claim.claimedAmountINR)}, स्थिति: ${claim.status}। — ${claim.retailerBusinessName}`
    : `B2B Claim ${claim.claimNumber} (${claim.transactionRef}): ${claim.category}, Amount: ${formatINR(claim.claimedAmountINR)}, Status: ${claim.status}.`;
  return makeWhatsappUrl(phone, msg);
}
