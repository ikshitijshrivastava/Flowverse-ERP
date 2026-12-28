import { ProductSKU } from '../types/domain';
import { mulMoney, roundMoney } from './moneyMath';

export type UnitOfMeasure = ProductSKU['uom'];

export function getConversionFactor(sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>): number {
  const factor = Math.floor(Number(sku.conversionFactor ?? 1));
  if (!sku.purchaseUom || sku.purchaseUom === sku.uom || !Number.isFinite(factor) || factor <= 1) {
    return 1;
  }
  return factor;
}

export function hasUnitConversion(sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>): boolean {
  return getConversionFactor(sku) > 1;
}

export function getAvailableUnitsForSku(sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>): UnitOfMeasure[] {
  if (hasUnitConversion(sku) && sku.purchaseUom) {
    return [sku.uom, sku.purchaseUom];
  }
  return [sku.uom];
}

export function convertToBaseUnits(
  qty: number,
  selectedUom: UnitOfMeasure | undefined,
  sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>
): number {
  const cleanQty = Math.max(0, Math.floor(qty));
  if (selectedUom && sku.purchaseUom && selectedUom === sku.purchaseUom && hasUnitConversion(sku)) {
    return cleanQty * getConversionFactor(sku);
  }
  return cleanQty;
}

export function convertUnitPriceToBaseUnitPrice(
  pricePerSelectedUom: number,
  selectedUom: UnitOfMeasure | undefined,
  sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>
): number {
  const cleanPrice = roundMoney(Math.max(0, pricePerSelectedUom));
  if (selectedUom && sku.purchaseUom && selectedUom === sku.purchaseUom && hasUnitConversion(sku)) {
    return roundMoney(cleanPrice / getConversionFactor(sku));
  }
  return cleanPrice;
}

export function convertBasePriceToSelectedUomPrice(
  baseUnitPrice: number,
  selectedUom: UnitOfMeasure | undefined,
  sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>
): number {
  const cleanBase = roundMoney(Math.max(0, baseUnitPrice));
  if (selectedUom && sku.purchaseUom && selectedUom === sku.purchaseUom && hasUnitConversion(sku)) {
    return mulMoney(cleanBase, getConversionFactor(sku));
  }
  return cleanBase;
}

export function formatUnitConversionBadge(
  sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>
): string | null {
  if (!hasUnitConversion(sku) || !sku.purchaseUom) return null;
  return `1 ${sku.purchaseUom} = ${getConversionFactor(sku)} ${sku.uom}`;
}

export function formatStockWithConversion(
  baseQty: number,
  sku: Pick<ProductSKU, 'uom' | 'purchaseUom' | 'conversionFactor'>
): string {
  if (!hasUnitConversion(sku) || !sku.purchaseUom) {
    return `${baseQty} ${sku.uom}`;
  }
  const factor = getConversionFactor(sku);
  const abs = Math.abs(baseQty);
  const sign = baseQty < 0 ? '-' : '';
  const packs = Math.floor(abs / factor);
  const rem = abs % factor;
  if (packs === 0) return `${baseQty} ${sku.uom}`;
  if (rem === 0) return `${baseQty} ${sku.uom} (${sign}${packs} ${sku.purchaseUom})`;
  return `${baseQty} ${sku.uom} (${sign}${packs} ${sku.purchaseUom} + ${rem} ${sku.uom})`;
}
