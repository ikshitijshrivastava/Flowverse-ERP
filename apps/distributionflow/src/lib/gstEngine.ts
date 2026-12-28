import { GSTLineItem, ProductSKU, TradeScheme } from '../types/domain';
import { addMoney, mulMoney, pctMoney, roundMoney, subMoney, sumMoney } from './moneyMath';

export function round2(val: number): number {
  return roundMoney(val);
}

export interface SchemeEvaluation {
  discountPercent: number;
  freeQty: number;
  appliedSchemeName?: string;
}

export function evaluateTradeSchemes(
  skuId: string,
  qty: number,
  schemes: TradeScheme[]
): SchemeEvaluation {
  let discountPercent = 0;
  let freeQty = 0;
  let appliedSchemeName: string | undefined;

  const matching = schemes
    .filter((s) => s.active && s.skuId === skuId && qty >= s.minQty)
    .sort((a, b) => b.minQty - a.minQty);

  for (const scheme of matching) {
    if (scheme.type === 'SLAB_DISCOUNT' && scheme.discountPercent && scheme.discountPercent > discountPercent) {
      discountPercent = scheme.discountPercent;
      appliedSchemeName = scheme.name;
    }
    if (scheme.type === 'FREE_QTY' && scheme.freeQty) {
      const multiples = Math.floor(qty / scheme.minQty);
      const earned = multiples * scheme.freeQty;
      if (earned > freeQty) {
        freeQty = earned;
        appliedSchemeName = appliedSchemeName ? `${appliedSchemeName} + ${scheme.name}` : scheme.name;
      }
    }
  }

  return { discountPercent, freeQty, appliedSchemeName };
}

export interface InvoiceCalculationResult {
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  lines: GSTLineItem[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
  exactTotal: number;
  roundOff: number;
  grandTotal: number;
}

export function calculateGSTInvoice(
  items: Array<{ sku: ProductSKU; qty: number; unitPrice?: number; manualDiscountPercent?: number }>,
  sellerStateCode: string,
  buyerStateCode: string,
  schemes: TradeScheme[] = []
): InvoiceCalculationResult {
  const isIntraState = sellerStateCode === buyerStateCode;
  const supplyType = isIntraState ? 'INTRA_STATE' : 'INTER_STATE';

  const lines: GSTLineItem[] = items.map(({ sku, qty, unitPrice, manualDiscountPercent }) => {
    const rate = unitPrice ?? sku.sellingPrice;
    const scheme = evaluateTradeSchemes(sku.id, qty, schemes);
    const discountPercent = Math.max(manualDiscountPercent ?? 0, scheme.discountPercent);
    const grossAmount = mulMoney(rate, qty);
    const discountAmount = pctMoney(grossAmount, discountPercent);
    const taxableValue = subMoney(grossAmount, discountAmount);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isIntraState) {
      cgstAmount = pctMoney(taxableValue, sku.gstRate / 2);
      sgstAmount = pctMoney(taxableValue, sku.gstRate / 2);
    } else {
      igstAmount = pctMoney(taxableValue, sku.gstRate);
    }

    const cessAmount = pctMoney(taxableValue, sku.cessRate);
    const lineTotal = sumMoney([taxableValue, cgstAmount, sgstAmount, igstAmount, cessAmount]);

    return {
      skuId: sku.id,
      skuName: sku.name,
      hsnCode: sku.hsnCode,
      qty,
      freeQty: scheme.freeQty,
      unitPrice: rate,
      discountPercent,
      discountAmount,
      taxableValue,
      gstRate: sku.gstRate,
      cessRate: sku.cessRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      cessAmount,
      lineTotal
    };
  });

  const totalTaxableValue = sumMoney(lines.map((l) => l.taxableValue));
  const totalCgst = sumMoney(lines.map((l) => l.cgstAmount));
  const totalSgst = sumMoney(lines.map((l) => l.sgstAmount));
  const totalIgst = sumMoney(lines.map((l) => l.igstAmount));
  const totalCess = sumMoney(lines.map((l) => l.cessAmount));
  const exactTotal = sumMoney([totalTaxableValue, totalCgst, totalSgst, totalIgst, totalCess]);
  const grandTotal = Math.round(exactTotal);
  const roundOff = subMoney(grandTotal, exactTotal);

  return {
    supplyType,
    lines,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    totalIgst,
    totalCess,
    exactTotal,
    roundOff,
    grandTotal
  };
}

export interface HSNSummaryRow {
  hsnCode: string;
  gstRate: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalTax: number;
}

export function summarizeHSN(lines: GSTLineItem[]): HSNSummaryRow[] {
  const map = new Map<string, HSNSummaryRow>();

  for (const line of lines) {
    const key = `${line.hsnCode}__${line.gstRate}`;
    const existing = map.get(key);
    const lineTax = sumMoney([line.cgstAmount, line.sgstAmount, line.igstAmount, line.cessAmount]);

    if (existing) {
      existing.taxableValue = addMoney(existing.taxableValue, line.taxableValue);
      existing.cgstAmount = addMoney(existing.cgstAmount, line.cgstAmount);
      existing.sgstAmount = addMoney(existing.sgstAmount, line.sgstAmount);
      existing.igstAmount = addMoney(existing.igstAmount, line.igstAmount);
      existing.cessAmount = addMoney(existing.cessAmount, line.cessAmount);
      existing.totalTax = addMoney(existing.totalTax, lineTax);
    } else {
      map.set(key, {
        hsnCode: line.hsnCode,
        gstRate: line.gstRate,
        taxableValue: line.taxableValue,
        cgstAmount: line.cgstAmount,
        sgstAmount: line.sgstAmount,
        igstAmount: line.igstAmount,
        cessAmount: line.cessAmount,
        totalTax: lineTax
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.hsnCode.localeCompare(b.hsnCode));
}
