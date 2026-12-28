import {
  CompanySettings,
  CreditNote,
  DeliveryAssignment,
  GSTInvoice,
  InventoryBatch,
  PaymentReceipt,
  ProductSKU,
  Retailer,
  RetailerSegment
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import { round2 } from './gstEngine';
import { buildCsvReport } from './principalBiEngine';
import {
  formatINR,
  INDIAN_STATE_CODES,
  isValidGSTIN,
  isValidIndianMobile,
  normalizeIndianPhoneForLinks
} from './indianFormat';
import { getIstDateIso } from './istDate';

// ===== 1. BULK CSV PARSER & VALIDATORS =====

export function parseCsvText(raw: string): string[][] {
  const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export const SAMPLE_RETAILER_CSV = [
  'name,phone,gstin,address,city,stateCode,territory,segment,creditLimit',
  '"Anapurna Super Market",9845112233,29AABCA1234F1Z2,"MG Road, Indiranagar",Bengaluru,29,BLR-East,A_KEY,200000',
  '"Balaji Kirana Stores",9900223344,,"5th Block, Jayanagar",Bengaluru,29,BLR-South,B_REGULAR,50000'
].join('\n');

export const SAMPLE_PRODUCT_CSV = [
  'skuCode,name,brand,category,hsnCode,gstRate,uom,mrp,purchasePrice,sellingPrice,reorderLevel,barcode',
  'HCG-SHMP-200,"FreshGlow Herbal Shampoo 200ml",FreshGlow,Personal Care,33051090,18,BOX,240,172,198,30,8901030998877',
  'DBV-LYCH-250,"Deccan Lychee Drink 250ml (Case 24)",Deccan,Beverages,22029920,12,CASE,520,390,445,25,8902080554433'
].join('\n');

export const SAMPLE_BATCH_CSV = [
  'skuCode,batchNumber,mfgDate,expiryDate,qtyAvailable',
  'HCG-SOAP-100,FG26D12,2026-10-01,2027-10-01,80',
  'DBV-MANGO-200,DM26E08,2026-11-01,2027-05-01,45'
].join('\n');

export interface BulkValidationError {
  row: number;
  message: string;
}

const VALID_SEGMENTS: RetailerSegment[] = ['A_KEY', 'B_REGULAR', 'C_SMALL', 'WHOLESALE'];
const VALID_GST_RATES = [0, 5, 12, 18, 28];
const VALID_UOMS: ProductSKU['uom'][] = ['PCS', 'BOX', 'CASE', 'KG', 'LTR'];

export function parseRetailersCsv(csvText: string): {
  valid: Retailer[];
  errors: BulkValidationError[];
} {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    return { valid: [], errors: [{ row: 1, message: 'CSV must include a header row and at least one data row.' }] };
  }

  const headers = rows[0].map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key.toLowerCase());
  const valid: Retailer[] = [];
  const errors: BulkValidationError[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const rowNum = i + 1;
    const get = (k: string) => {
      const pos = idx(k);
      return pos >= 0 && pos < cols.length ? cols[pos].trim() : '';
    };

    const name = get('name');
    const phone = get('phone');
    const gstin = get('gstin').toUpperCase();
    const address = get('address') || 'Main Market';
    const city = get('city') || 'Bengaluru';
    const stateCode = get('stateCode') || (gstin.length >= 2 ? gstin.slice(0, 2) : '29');
    const territory = get('territory') || 'General';
    const segRaw = (get('segment') || 'B_REGULAR').toUpperCase() as RetailerSegment;
    const creditLimit = Number(get('creditLimit') || 50000);

    if (!name) {
      errors.push({ row: rowNum, message: 'Missing retailer name.' });
      continue;
    }
    if (!isValidIndianMobile(phone)) {
      errors.push({ row: rowNum, message: `Invalid 10-digit Indian mobile (${phone}) for "${name}".` });
      continue;
    }
    if (gstin && !isValidGSTIN(gstin)) {
      errors.push({ row: rowNum, message: `Invalid 15-character GSTIN (${gstin}) for "${name}".` });
      continue;
    }
    if (!INDIAN_STATE_CODES[stateCode]) {
      errors.push({ row: rowNum, message: `Invalid Indian stateCode (${stateCode}) for "${name}".` });
      continue;
    }
    if (Number.isNaN(creditLimit) || creditLimit < 0) {
      errors.push({ row: rowNum, message: `Invalid creditLimit for "${name}".` });
      continue;
    }

    valid.push({
      id: generateDocumentId('ret-imp'),
      name,
      phone,
      gstin: gstin || undefined,
      address,
      city,
      stateCode,
      territory,
      segment: VALID_SEGMENTS.includes(segRaw) ? segRaw : 'B_REGULAR',
      creditLimit,
      outstandingBalance: 0,
      active: true
    });
  }

  return { valid, errors };
}

export function parseProductsCsv(
  csvText: string,
  defaultPrincipalId: string = 'pr-01'
): {
  valid: ProductSKU[];
  errors: BulkValidationError[];
} {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    return { valid: [], errors: [{ row: 1, message: 'CSV must include a header row and at least one SKU row.' }] };
  }

  const headers = rows[0].map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key.toLowerCase());
  const valid: ProductSKU[] = [];
  const errors: BulkValidationError[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const rowNum = i + 1;
    const get = (k: string) => {
      const pos = idx(k);
      return pos >= 0 && pos < cols.length ? cols[pos].trim() : '';
    };

    const skuCode = get('skuCode').toUpperCase();
    const name = get('name');
    const brand = get('brand') || 'General';
    const category = get('category') || 'FMCG';
    const hsnCode = get('hsnCode');
    const gstRate = Number(get('gstRate'));
    const uomRaw = (get('uom') || 'BOX').toUpperCase() as ProductSKU['uom'];
    const mrp = Number(get('mrp'));
    const purchasePrice = Number(get('purchasePrice'));
    const sellingPrice = Number(get('sellingPrice'));
    const reorderLevel = Number(get('reorderLevel') || 20);
    const barcode = get('barcode') || `890${String(Date.now() + i).slice(-10)}`;

    if (!skuCode || !name) {
      errors.push({ row: rowNum, message: 'Missing skuCode or product name.' });
      continue;
    }
    if (hsnCode.length < 4 || !/^\d+$/.test(hsnCode)) {
      errors.push({ row: rowNum, message: `Invalid HSN code (${hsnCode}) for ${skuCode}.` });
      continue;
    }
    if (!VALID_GST_RATES.includes(gstRate)) {
      errors.push({ row: rowNum, message: `Unsupported Indian GST slab (${gstRate}%) for ${skuCode}. Use 0, 5, 12, 18, or 28.` });
      continue;
    }
    if (Number.isNaN(mrp) || mrp <= 0 || Number.isNaN(purchasePrice) || purchasePrice <= 0 || Number.isNaN(sellingPrice) || sellingPrice <= 0) {
      errors.push({ row: rowNum, message: `MRP, purchasePrice, and sellingPrice must be > 0 for ${skuCode}.` });
      continue;
    }

    valid.push({
      id: generateDocumentId('sku-imp'),
      skuCode,
      barcode,
      name,
      brand,
      category,
      principalId: defaultPrincipalId,
      hsnCode,
      gstRate,
      cessRate: 0,
      uom: VALID_UOMS.includes(uomRaw) ? uomRaw : 'BOX',
      mrp,
      purchasePrice,
      sellingPrice,
      reorderLevel: Number.isNaN(reorderLevel) ? 20 : Math.max(1, reorderLevel),
      active: true
    });
  }

  return { valid, errors };
}

export function parseBatchesCsv(
  csvText: string,
  products: ProductSKU[],
  defaultWarehouseId: string
): {
  valid: InventoryBatch[];
  errors: BulkValidationError[];
} {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    return { valid: [], errors: [{ row: 1, message: 'CSV must include a header row and at least one batch row.' }] };
  }

  const headers = rows[0].map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key.toLowerCase());
  const valid: InventoryBatch[] = [];
  const errors: BulkValidationError[] = [];
  const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const rowNum = i + 1;
    const get = (k: string) => {
      const pos = idx(k);
      return pos >= 0 && pos < cols.length ? cols[pos].trim() : '';
    };

    const skuKey = get('skuCode') || get('skuId');
    const batchNumber = get('batchNumber').toUpperCase();
    const mfgDate = get('mfgDate') || getIstDateIso();
    const expiryDate = get('expiryDate');
    const qtyAvailable = Math.floor(Number(get('qtyAvailable')));

    const matchedSku = products.find(
      (p) => p.skuCode.toUpperCase() === skuKey.toUpperCase() || p.id === skuKey
    );
    if (!matchedSku) {
      errors.push({ row: rowNum, message: `SKU "${skuKey}" not found in Product Master.` });
      continue;
    }
    if (!batchNumber) {
      errors.push({ row: rowNum, message: `Missing batchNumber for ${matchedSku.skuCode}.` });
      continue;
    }
    if (!isoDateRe.test(expiryDate)) {
      errors.push({ row: rowNum, message: `Invalid expiryDate (${expiryDate}) for batch ${batchNumber}. Use YYYY-MM-DD.` });
      continue;
    }
    if (Number.isNaN(qtyAvailable) || qtyAvailable <= 0) {
      errors.push({ row: rowNum, message: `Invalid qtyAvailable for batch ${batchNumber}.` });
      continue;
    }

    valid.push({
      id: generateDocumentId('bat-imp'),
      skuId: matchedSku.id,
      warehouseId: defaultWarehouseId,
      batchNumber,
      mfgDate: isoDateRe.test(mfgDate) ? mfgDate : getIstDateIso(),
      expiryDate,
      qtyAvailable,
      mrp: matchedSku.mrp,
      purchasePrice: matchedSku.purchasePrice,
      sellingPrice: matchedSku.sellingPrice
    });
  }

  return { valid, errors };
}

// ===== 2. RETAILER PARTY LEDGER & STATEMENT ENGINE =====

export interface LedgerEntry {
  id: string;
  date: string;
  voucherType: 'GST_INVOICE' | 'PAYMENT_RECEIPT' | 'CREDIT_NOTE';
  voucherNumber: string;
  particulars: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface PartyLedgerSummary {
  retailerId: string;
  retailerName: string;
  openingBalance: number;
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

export function buildRetailerLedger(
  retailer: Retailer,
  invoices: GSTInvoice[],
  payments: PaymentReceipt[],
  creditNotes: CreditNote[],
  fromDate?: string,
  toDate?: string
): PartyLedgerSummary {
  interface RawTxn {
    id: string;
    date: string;
    orderRank: number;
    voucherType: LedgerEntry['voucherType'];
    voucherNumber: string;
    particulars: string;
    debit: number;
    credit: number;
  }

  const txns: RawTxn[] = [];

  for (const inv of invoices) {
    if (inv.retailerId !== retailer.id || inv.status === 'CANCELLED') continue;
    txns.push({
      id: `led-inv-${inv.id}`,
      date: inv.invoiceDate,
      orderRank: 1,
      voucherType: 'GST_INVOICE',
      voucherNumber: inv.invoiceNumber,
      particulars: `Sales Invoice (${inv.supplyType})`,
      debit: round2(inv.grandTotal),
      credit: 0
    });
  }

  for (const cn of creditNotes) {
    if (cn.retailerId !== retailer.id) continue;
    txns.push({
      id: `led-cn-${cn.id}`,
      date: cn.date,
      orderRank: 2,
      voucherType: 'CREDIT_NOTE',
      voucherNumber: cn.creditNoteNumber,
      particulars: `Credit Note (${cn.reason}) vs ${cn.invoiceNumber ?? cn.invoiceId}`,
      debit: 0,
      credit: round2(cn.totalCredit)
    });
  }

  for (const pay of payments) {
    if (pay.retailerId !== retailer.id || pay.reconciliationStatus === 'PENDING_RECONCILIATION' || pay.reconciliationStatus === 'REVERSED') continue;
    txns.push({
      id: `led-pay-${pay.id}`,
      date: pay.date,
      orderRank: 3,
      voucherType: 'PAYMENT_RECEIPT',
      voucherNumber: pay.receiptNumber,
      particulars: `Receipt via ${pay.mode} (Ref: ${pay.referenceNo})`,
      debit: 0,
      credit: round2(pay.amount)
    });
  }

  txns.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.orderRank - b.orderRank;
  });

  let openingBalance = 0;
  let running = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const entries: LedgerEntry[] = [];

  for (const txn of txns) {
    if (fromDate && txn.date < fromDate) {
      openingBalance = round2(openingBalance + txn.debit - txn.credit);
      running = openingBalance;
      continue;
    }
    if (toDate && txn.date > toDate) {
      continue;
    }

    running = round2(running + txn.debit - txn.credit);
    totalDebit = round2(totalDebit + txn.debit);
    totalCredit = round2(totalCredit + txn.credit);
    entries.push({
      id: txn.id,
      date: txn.date,
      voucherType: txn.voucherType,
      voucherNumber: txn.voucherNumber,
      particulars: txn.particulars,
      debit: txn.debit,
      credit: txn.credit,
      runningBalance: running
    });
  }

  return {
    retailerId: retailer.id,
    retailerName: retailer.name,
    openingBalance,
    entries,
    totalDebit,
    totalCredit,
    closingBalance: running
  };
}

export function buildLedgerCsv(ledger: PartyLedgerSummary): string {
  return buildCsvReport(
    ['Date', 'Voucher Type', 'Voucher No', 'Particulars', 'Debit (INR)', 'Credit (INR)', 'Running Balance (INR)'],
    [
      ['Opening', 'OPENING', '-', 'Opening Balance Brought Forward', 0, 0, ledger.openingBalance],
      ...ledger.entries.map((e) => [
        e.date,
        e.voucherType,
        e.voucherNumber,
        e.particulars,
        e.debit,
        e.credit,
        e.runningBalance
      ])
    ]
  );
}

export function buildWhatsAppStatementUrl(
  retailer: Retailer,
  ledger: PartyLedgerSummary,
  company: CompanySettings
): string {
  const cleanPhone = normalizeIndianPhoneForLinks(retailer.phone);
  const lines = [
    `*Account Statement — ${retailer.name}*`,
    `From: ${company.legalName}`,
    `Opening Balance: ${formatINR(ledger.openingBalance)}`,
    `Total Billed (Dr): ${formatINR(ledger.totalDebit)}`,
    `Total Paid / Credits (Cr): ${formatINR(ledger.totalCredit)}`,
    `*Net Closing Balance: ${formatINR(ledger.closingBalance)}*`
  ];
  if (company.upiId && ledger.closingBalance > 0) {
    lines.push(`Pay via UPI: ${company.upiId}`);
  }
  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

// ===== 3. INDIAN GST E-WAY BILL (v1.03) GENERATOR =====

export const EWAY_BILL_THRESHOLD_INR = 50000;

export function isEWayBillRequired(invoice: GSTInvoice): boolean {
  return invoice.grandTotal >= EWAY_BILL_THRESHOLD_INR;
}

/**
 * Validates standard Indian RTO vehicle numbers (e.g., KA01AB1234, DL01C1234) and BH-series (22BH1234AA).
 */
export function isValidIndianVehicleNumber(vehicleNo: string): boolean {
  const cleaned = vehicleNo.replace(/[\s-]/g, '').toUpperCase();
  const standardRto = /^[A-Z]{2}[0-9]{2}[A-Z]{1,3}[0-9]{4}$/;
  const bharatSeries = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
  return standardRto.test(cleaned) || bharatSeries.test(cleaned);
}

export interface EWayTransportInput {
  transMode: '1' | '2' | '3' | '4'; // 1-Road, 2-Rail, 3-Air, 4-Ship
  transDistanceKm: number;
  transporterName: string;
  transporterId?: string;
  vehicleNo: string;
  fromPincode: string;
  toPincode: string;
}

export function buildEWayBillJson(
  invoice: GSTInvoice,
  company: CompanySettings,
  transport: EWayTransportInput
): Record<string, unknown> {
  const formattedDate = invoice.invoiceDate.split('-').reverse().join('/');
  const cleanVehicle = transport.vehicleNo.replace(/[\s-]/g, '').toUpperCase();

  return {
    version: '1.0.0621',
    billLists: [
      {
        userGstin: company.gstin || '29AABCU9603R1ZM',
        supplyType: 'O', // Outward
        subSupplyType: 1, // Supply
        docType: 'INV',
        docNo: invoice.invoiceNumber,
        docDate: formattedDate,
        fromGstin: company.gstin || '29AABCU9603R1ZM',
        fromTrdName: company.legalName,
        fromAddr1: company.address || 'Central Warehouse',
        fromPlace: company.city || 'Bengaluru',
        fromPincode: Number(transport.fromPincode || company.pincode || '560001'),
        fromStateCode: Number(invoice.sellerStateCode),
        actualFromStateCode: Number(invoice.sellerStateCode),
        toGstin: invoice.retailerGstin || 'URP',
        toTrdName: invoice.retailerName,
        toAddr1: invoice.retailerName,
        toPlace: INDIAN_STATE_CODES[invoice.buyerStateCode] ?? invoice.buyerStateCode,
        toPincode: Number(transport.toPincode || '560001'),
        toStateCode: Number(invoice.buyerStateCode),
        actualToStateCode: Number(invoice.buyerStateCode),
        totalValue: invoice.totalTaxableValue,
        cgstValue: invoice.totalCgst,
        sgstValue: invoice.totalSgst,
        igstValue: invoice.totalIgst,
        cessValue: invoice.totalCess,
        totInvValue: invoice.grandTotal,
        transMode: Number(transport.transMode),
        transDistance: Math.max(1, Math.round(transport.transDistanceKm)),
        transporterName: transport.transporterName.trim(),
        transporterId: transport.transporterId?.trim().toUpperCase() || '',
        vehicleNo: cleanVehicle,
        vehicleType: 'R',
        itemList: invoice.lines.map((l, idx) => ({
          itemNo: idx + 1,
          productName: l.skuName,
          hsnCode: Number(l.hsnCode) || 3401,
          quantity: l.qty + l.freeQty,
          qtyUnit: 'BOX',
          taxableAmount: l.taxableValue,
          sgstRate: invoice.supplyType === 'INTRA_STATE' ? l.gstRate / 2 : 0,
          cgstRate: invoice.supplyType === 'INTRA_STATE' ? l.gstRate / 2 : 0,
          igstRate: invoice.supplyType === 'INTER_STATE' ? l.gstRate : 0,
          cessRate: l.cessRate
        }))
      }
    ]
  };
}

// ===== 4. VAN LOAD SHEET / SKU PICK LIST ENGINE =====

export interface VanLoadSkuRow {
  skuId: string;
  skuCode: string;
  skuName: string;
  uom: string;
  billedQty: number;
  freeQty: number;
  totalPickQty: number;
}

export interface VanLoadSheet {
  routeName: string;
  stopCount: number;
  totalInvoiceValue: number;
  totalPickUnits: number;
  skuRows: VanLoadSkuRow[];
  stops: DeliveryAssignment[];
}

export function buildVanLoadSheet(
  routeName: string,
  deliveries: DeliveryAssignment[],
  invoices: GSTInvoice[],
  products: ProductSKU[]
): VanLoadSheet {
  const stops = deliveries.filter(
    (d) => (routeName === 'ALL' || d.routeName === routeName) && d.status !== 'FAILED'
  );
  const skuMap = new Map<string, VanLoadSkuRow>();
  let totalInvoiceValue = 0;

  for (const stop of stops) {
    totalInvoiceValue = round2(totalInvoiceValue + stop.invoiceAmount);
    const inv = invoices.find((i) => i.id === stop.invoiceId || i.invoiceNumber === stop.invoiceNumber);
    if (!inv) continue;

    for (const line of inv.lines) {
      const sku = products.find((p) => p.id === line.skuId);
      const existing = skuMap.get(line.skuId);
      const pickQty = line.qty + line.freeQty;
      if (existing) {
        existing.billedQty += line.qty;
        existing.freeQty += line.freeQty;
        existing.totalPickQty += pickQty;
      } else {
        skuMap.set(line.skuId, {
          skuId: line.skuId,
          skuCode: sku?.skuCode ?? line.skuId,
          skuName: line.skuName,
          uom: sku?.uom ?? 'BOX',
          billedQty: line.qty,
          freeQty: line.freeQty,
          totalPickQty: pickQty
        });
      }
    }
  }

  const skuRows = Array.from(skuMap.values()).sort((a, b) => a.skuName.localeCompare(b.skuName));
  const totalPickUnits = skuRows.reduce((s, r) => s + r.totalPickQty, 0);

  return {
    routeName: routeName === 'ALL' ? 'All Active Delivery Routes' : routeName,
    stopCount: stops.length,
    totalInvoiceValue,
    totalPickUnits,
    skuRows,
    stops
  };
}
