import {
  InventoryBatch,
  PrincipalCompany,
  ProductSKU,
  PurchaseInvoice,
  RecordExceptionFlag,
  Retailer,
  StockMovement
} from '../types/domain';
import { generateDocumentId } from './idGenerator';
import {
  isValidIndianMobile,
  validateOptionalGstinWithChecksum
} from './indianFormat';
import { addMoney, mulMoney, pctMoney, roundMoney, sumMoney } from './moneyMath';
import {
  convertToBaseUnits,
  convertUnitPriceToBaseUnitPrice,
  hasUnitConversion
} from './unitConversionEngine';
import { addDaysIst, getIstDateIso } from './istDate';

export interface InlineSupplierInput {
  name: string;
  phone: string;
  gstin?: string;
  defaultStateCode?: string;
}

export function createInlineSupplier(input: InlineSupplierInput): {
  ok: true;
  supplier: PrincipalCompany;
} | {
  ok: false;
  error: string;
} {
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (name.length < 2) {
    return { ok: false, error: 'Supplier name must be at least 2 characters.' };
  }
  if (phone && !isValidIndianMobile(phone)) {
    return { ok: false, error: 'Enter a valid 10-digit Indian mobile number (or leave phone blank).' };
  }
  const gstCheck = validateOptionalGstinWithChecksum(input.gstin ?? '');
  if (!gstCheck.valid) {
    return { ok: false, error: gstCheck.error || 'Invalid GSTIN checksum.' };
  }

  const stateCode = gstCheck.normalized ? gstCheck.normalized.slice(0, 2) : (input.defaultStateCode || '29');
  const supplier: PrincipalCompany = {
    id: generateDocumentId('pr-q'),
    name,
    gstin: gstCheck.normalized,
    stateCode,
    contactName: name,
    phone,
    paymentTermsDays: 15,
    active: true
  };
  return { ok: true, supplier };
}

export interface InlineProductInput {
  name: string;
  hsnCode: string;
  gstRate: number;
  uom: string;
  price: number;
  principalId: string;
  barcode?: string;
  rackLocation?: string;
  purchaseUom?: ProductSKU['uom'];
  conversionFactor?: number;
}

export function createInlineProduct(input: InlineProductInput): {
  ok: true;
  product: ProductSKU;
} | {
  ok: false;
  error: string;
} {
  const name = input.name.trim();
  const hsnCode = input.hsnCode.trim();
  const rawUom = input.uom.trim().toUpperCase();
  const VALID_UOMS: ReadonlyArray<ProductSKU['uom']> = ['PCS', 'BOX', 'CASE', 'KG', 'LTR'];
  const uom: ProductSKU['uom'] = VALID_UOMS.includes(rawUom as ProductSKU['uom'])
    ? (rawUom as ProductSKU['uom'])
    : 'PCS';
  const purchasePrice = roundMoney(Number(input.price));
  const gstRate = Number(input.gstRate);

  if (name.length < 2) {
    return { ok: false, error: 'Item name is required (min 2 characters).' };
  }
  if (!/^[0-9]{4,8}$/.test(hsnCode)) {
    return { ok: false, error: 'HSN code must be 4 to 8 digits (e.g. 3401 or 34011190).' };
  }
  if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 28) {
    return { ok: false, error: 'GST % must be between 0 and 28.' };
  }
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) {
    return { ok: false, error: 'Item purchase price must be greater than ₹0.' };
  }

  const slug = name
    .replace(/[^A-Za-z0-9]+/g, '')
    .toUpperCase()
    .slice(0, 6) || 'ITEM';
  const skuCode = `QSKU-${slug}-${String(Date.now()).slice(-4)}`;
  const sellingPrice = roundMoney(purchasePrice * 1.15);
  const mrp = roundMoney(purchasePrice * 1.25);

  const product: ProductSKU = {
    id: generateDocumentId('sku-q'),
    skuCode,
    barcode: input.barcode?.trim() || '',
    name,
    brand: 'General',
    category: 'General',
    principalId: input.principalId || 'pr-direct',
    hsnCode,
    gstRate,
    cessRate: 0,
    uom,
    mrp,
    purchasePrice,
    sellingPrice,
    reorderLevel: 10,
    active: true,
    ...(input.rackLocation?.trim() ? { rackLocation: input.rackLocation.trim() } : {}),
    ...(input.purchaseUom && input.purchaseUom !== uom && (input.conversionFactor ?? 1) > 1
      ? { purchaseUom: input.purchaseUom, conversionFactor: Math.floor(input.conversionFactor!) }
      : {})
  };
  return { ok: true, product };
}

export interface QuickPurchaseLineInput {
  sku: ProductSKU;
  qty: number;
  purchasePrice: number;
  enteredUom?: ProductSKU['uom'];
  batchNumber?: string;
  expiryDate?: string;
  rackLocation?: string;
}

export interface QuickPurchaseBillPayload {
  purchaseInvoice: PurchaseInvoice;
  newBatches: InventoryBatch[];
  stockMovements: StockMovement[];
}

export function defaultOptionalExpiryDate(billDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test((billDate || '').trim())) return '2028-12-31';
  return addDaysIst(billDate, 730);
}

export function buildQuickPurchaseBillPayload(input: {
  billId?: string;
  supplierInvoiceNo: string;
  billDate: string;
  supplier: PrincipalCompany;
  warehouseId: string;
  buyerStateCode: string;
  lines: QuickPurchaseLineInput[];
  actorName: string;
  exceptionOverride?: RecordExceptionFlag;
  einvoiceMeta?: {
    irn?: string;
    mainHsnCode?: string;
    buyerGstin?: string;
  };
}): QuickPurchaseBillPayload {
  const buyerState = input.buyerStateCode || '29';
  const supplierState = input.supplier.stateCode || buyerState;
  const isIntra = supplierState === buyerState;
  const cleanBillNo = input.supplierInvoiceNo.trim() || `QPB/${Date.now().toString().slice(-5)}`;
  const billDate = input.billDate || getIstDateIso();
  const ts = Date.now();
  const nowIso = new Date().toISOString();
  const dateCompact = billDate.replace(/-/g, '').slice(2);

  let taxableValue = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  const newBatches: InventoryBatch[] = [];
  const stockMovements: StockMovement[] = [];

  input.lines.forEach((line, idx) => {
    const cleanQty = Math.max(1, Math.floor(line.qty));
    const selectedUom = line.enteredUom ?? line.sku.uom;
    const enteredUnitCost = roundMoney(Math.max(0.01, line.purchasePrice));
    const lineTaxable = mulMoney(enteredUnitCost, cleanQty);
    taxableValue = addMoney(taxableValue, lineTaxable);

    if (isIntra) {
      cgstAmount = addMoney(cgstAmount, pctMoney(lineTaxable, line.sku.gstRate / 2));
      sgstAmount = addMoney(sgstAmount, pctMoney(lineTaxable, line.sku.gstRate / 2));
    } else {
      igstAmount = addMoney(igstAmount, pctMoney(lineTaxable, line.sku.gstRate));
    }

    const baseQtyToAdd = convertToBaseUnits(cleanQty, selectedUom, line.sku);
    const baseUnitCost = convertUnitPriceToBaseUnitPrice(enteredUnitCost, selectedUom, line.sku);
    const convertedNote =
      hasUnitConversion(line.sku) && selectedUom === line.sku.purchaseUom
        ? ` [${cleanQty} ${selectedUom} = ${baseQtyToAdd} ${line.sku.uom}]`
        : '';

    const batchId = generateDocumentId('bat-qb');
    const batchNumber = line.batchNumber?.trim() || `QB-${dateCompact}-${String(idx + 1).padStart(2, '0')}`;
    const expiryDate = line.expiryDate?.trim() || defaultOptionalExpiryDate(billDate);
    const rackLocation = line.rackLocation?.trim() || line.sku.rackLocation;

    const batch: InventoryBatch = {
      id: batchId,
      skuId: line.sku.id,
      warehouseId: input.warehouseId,
      batchNumber,
      mfgDate: billDate,
      expiryDate,
      qtyAvailable: baseQtyToAdd,
      mrp: Math.max(line.sku.mrp, roundMoney(baseUnitCost * 1.2)),
      purchasePrice: baseUnitCost,
      sellingPrice: line.sku.sellingPrice > 0 ? line.sku.sellingPrice : roundMoney(baseUnitCost * 1.15),
      ...(rackLocation ? { rackLocation } : {})
    };
    newBatches.push(batch);

    stockMovements.push({
      id: generateDocumentId('mov-qb'),
      skuId: line.sku.id,
      batchId,
      warehouseId: input.warehouseId,
      type: 'PURCHASE_IN',
      quantityDelta: baseQtyToAdd,
      reason: `Quick Purchase Bill ${cleanBillNo} (${input.supplier.name})${convertedNote}`,
      createdBy: input.actorName,
      createdAt: nowIso
    });
  });

  const grandTotal = Math.round(sumMoney([taxableValue, cgstAmount, sgstAmount, igstAmount]));
  const terms = input.supplier.paymentTermsDays || 15;
  const dueDate = addDaysIst(billDate, terms);

  const purchaseInvoice: PurchaseInvoice = {
    id: input.billId || generateDocumentId('pinv-qb'),
    supplierInvoiceNo: cleanBillNo,
    poId: 'QUICK-NO-PO',
    poNumber: 'QUICK BILL (NO PO)',
    principalId: input.supplier.id,
    principalName: input.supplier.name,
    principalGstin: input.supplier.gstin || '',
    supplyType: isIntra ? 'INTRA_STATE' : 'INTER_STATE',
    invoiceDate: billDate,
    dueDate,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal,
    amountPaid: 0,
    balanceDue: grandTotal,
    status: 'UNPAID',
    ...(input.exceptionOverride ? { exceptionOverride: input.exceptionOverride } : {}),
    ...(input.einvoiceMeta
      ? {
          einvoiceQrVerified: true,
          ...(input.einvoiceMeta.irn ? { irn: input.einvoiceMeta.irn } : {}),
          ...(input.einvoiceMeta.mainHsnCode ? { mainHsnCode: input.einvoiceMeta.mainHsnCode } : {}),
          ...(input.einvoiceMeta.buyerGstin ? { buyerGstin: input.einvoiceMeta.buyerGstin } : {})
        }
      : {})
  };

  return { purchaseInvoice, newBatches, stockMovements };
}

export function createQuickInlineRetailer(input: {
  name: string;
  phone: string;
  defaultStateCode?: string;
  completeDetailsLater?: boolean;
}): { ok: true; retailer: Retailer } | { ok: false; error: string } {
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (name.length < 2) {
    return { ok: false, error: 'Customer name must be at least 2 characters.' };
  }
  if (!isValidIndianMobile(phone)) {
    return { ok: false, error: 'Enter a valid 10-digit Indian mobile number.' };
  }

  const retailer: Retailer = {
    id: generateDocumentId('ret-q'),
    name,
    phone,
    address: '',
    city: '',
    stateCode: input.defaultStateCode || '29',
    territory: 'General',
    segment: 'B_REGULAR',
    creditLimit: 0,
    outstandingBalance: 0,
    active: true,
    detailsPending: input.completeDetailsLater ?? true
  };
  return { ok: true, retailer };
}

export function getPendingDetailsRetailers(retailers: Retailer[]): Retailer[] {
  return retailers.filter((r) => Boolean(r.detailsPending));
}
