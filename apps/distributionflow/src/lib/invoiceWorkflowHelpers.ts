import {
  BranchWarehouse,
  CompanySettings,
  GSTInvoice,
  ProductSKU,
  Retailer,
  SalesOrder,
  TradeScheme
} from '../types/domain';
import { calculateQuickSaleTotals } from './quickSaleEngine';
import { getDefaultDocumentTypeForCompany } from './partyPricingEngine';
import { generateDocumentId } from './idGenerator';
import { addDaysIst, getIstDateIso } from './istDate';

export function buildInvoiceDraftFromSalesOrder(input: {
  order: SalesOrder;
  retailer: Retailer;
  products: ProductSKU[];
  schemes: TradeScheme[];
  companySettings: CompanySettings;
  sellerBranch: BranchWarehouse;
  todayIso?: string;
}): { ok: true; draft: Omit<GSTInvoice, 'invoiceNumber'> } | { ok: false; error: string } {
  const { order, retailer, products, schemes, companySettings, sellerBranch } = input;
  const docType = getDefaultDocumentTypeForCompany(companySettings);
  const sellerState = companySettings.stateCode || sellerBranch.stateCode || '29';

  const items = order.lines
    .map((l) => {
      const sku = products.find((p) => p.id === l.skuId);
      return sku
        ? { sku, qty: l.qty, customRate: l.unitPrice, discountPercent: l.discountPercent ?? 0 }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (items.length === 0) {
    return { ok: false, error: 'No matching catalog items found in this Sales Order.' };
  }

  const calc = calculateQuickSaleTotals({
    items,
    documentType: docType,
    sellerStateCode: sellerState,
    buyerStateCode: retailer.stateCode || sellerState,
    schemes
  });

  const today = input.todayIso ?? getIstDateIso();
  const due = addDaysIst(today, 15);

  const draft: Omit<GSTInvoice, 'invoiceNumber'> = {
    id: generateDocumentId('inv-so'),
    salesOrderId: order.id,
    documentType: docType,
    retailerId: retailer.id,
    retailerName: retailer.name,
    retailerGstin: retailer.gstin,
    sellerName: companySettings.legalName,
    sellerGstin: docType === 'BILL_OF_SUPPLY' ? '' : (companySettings.gstin || sellerBranch.gstin || ''),
    sellerStateCode: sellerState,
    buyerStateCode: retailer.stateCode || sellerState,
    supplyType: calc.supplyType,
    invoiceDate: today,
    dueDate: due,
    lines: calc.lines,
    totalTaxableValue: calc.totalTaxableValue,
    totalCgst: calc.totalCgst,
    totalSgst: calc.totalSgst,
    totalIgst: calc.totalIgst,
    totalCess: calc.totalCess,
    roundOff: calc.roundOff,
    grandTotal: calc.grandTotal,
    amountPaid: 0,
    balanceDue: calc.grandTotal,
    status: 'UNPAID'
  };

  return { ok: true, draft };
}
