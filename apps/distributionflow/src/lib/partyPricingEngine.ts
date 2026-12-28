import { CompanySettings, GSTInvoice, ProductSKU, QuickSaleDocumentType, Retailer } from '../types/domain';
import { roundMoney } from './moneyMath';

export interface PartyRateSuggestion {
  suggestedRate: number;
  source: 'PARTY_PRICE_LIST' | 'LAST_INVOICE' | 'CATALOG_DEFAULT';
  lastInvoiceNumber?: string;
  lastInvoiceDate?: string;
  defaultDiscountPercent: number;
}

/**
 * Checks whether the company is operating under Composition Scheme, Unregistered Seller,
 * or explicitly opted into Bill of Supply as default.
 */
export function isCompositionOrBillOfSupplyMode(companySettings?: CompanySettings | null): boolean {
  if (!companySettings) return false;
  return (
    companySettings.taxScheme === 'COMPOSITION' ||
    companySettings.taxScheme === 'UNREGISTERED' ||
    Boolean(companySettings.defaultBillOfSupply)
  );
}

export function getDefaultDocumentTypeForCompany(
  companySettings?: CompanySettings | null
): Exclude<QuickSaleDocumentType, 'ESTIMATE_CHALLAN'> {
  return isCompositionOrBillOfSupplyMode(companySettings) ? 'BILL_OF_SUPPLY' : 'TAX_INVOICE';
}

export function getTaxSchemeDisclaimer(companySettings?: CompanySettings | null): string | null {
  if (!companySettings) return null;
  if (companySettings.taxScheme === 'COMPOSITION') {
    return 'Composition taxable person, not eligible to collect tax on supplies (Bill of Supply — 0% GST).';
  }
  if (companySettings.taxScheme === 'UNREGISTERED') {
    return 'Unregistered supplier — Bill of Supply issued without GST.';
  }
  return null;
}

/**
 * Resolves the best rate suggestion for a (Customer, Product) pair:
 * 1. Saved "Set rate once" Party Price List (`retailer.customPrices[skuId]`)
 * 2. Last billed rate to this specific customer from invoice history
 * 3. Standard catalog `sku.sellingPrice`
 */
export function getPartyRateSuggestion(
  retailer: Retailer | undefined,
  sku: ProductSKU,
  invoices: GSTInvoice[]
): PartyRateSuggestion {
  const defaultDiscountPercent = Math.max(0, Math.min(50, Number(retailer?.defaultDiscountPercent ?? 0) || 0));

  if (retailer?.customPrices && typeof retailer.customPrices[sku.id] === 'number' && retailer.customPrices[sku.id] > 0) {
    return {
      suggestedRate: roundMoney(retailer.customPrices[sku.id]),
      source: 'PARTY_PRICE_LIST',
      defaultDiscountPercent
    };
  }

  if (retailer) {
    const customerInvoices = invoices
      .filter((inv) => inv.retailerId === retailer.id && inv.status !== 'CANCELLED' && inv.lines.length > 0)
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));

    for (const inv of customerInvoices) {
      const matchedLine = inv.lines.find((l) => l.skuId === sku.id && l.unitPrice > 0);
      if (matchedLine) {
        return {
          suggestedRate: roundMoney(matchedLine.unitPrice),
          source: 'LAST_INVOICE',
          lastInvoiceNumber: inv.invoiceNumber,
          lastInvoiceDate: inv.invoiceDate,
          defaultDiscountPercent
        };
      }
    }
  }

  return {
    suggestedRate: roundMoney(sku.sellingPrice),
    source: 'CATALOG_DEFAULT',
    defaultDiscountPercent
  };
}

/**
 * Saves a "Set rate once" custom price (and optional default discount %) onto a retailer record.
 */
export function setPartyCustomRate(
  retailer: Retailer,
  skuId: string,
  rate: number,
  defaultDiscountPercent?: number
): Retailer {
  const cleanRate = roundMoney(Math.max(0.01, rate));
  const nextCustomPrices: Record<string, number> = {
    ...(retailer.customPrices ?? {}),
    [skuId]: cleanRate
  };
  return {
    ...retailer,
    customPrices: nextCustomPrices,
    ...(typeof defaultDiscountPercent === 'number'
      ? { defaultDiscountPercent: Math.max(0, Math.min(50, defaultDiscountPercent)) }
      : {})
  };
}

export function removePartyCustomRate(retailer: Retailer, skuId: string): Retailer {
  const next = { ...(retailer.customPrices ?? {}) };
  delete next[skuId];
  return {
    ...retailer,
    customPrices: next
  };
}

export function getRecentCustomers(
  retailers: Retailer[],
  invoices: GSTInvoice[],
  limit: number = 5
): Retailer[] {
  const seen = new Set<string>();
  const ordered: Retailer[] = [];
  const sortedInvs = [...invoices].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));

  for (const inv of sortedInvs) {
    if (seen.has(inv.retailerId)) continue;
    const ret = retailers.find((r) => r.id === inv.retailerId);
    if (ret) {
      seen.add(ret.id);
      ordered.push(ret);
      if (ordered.length >= limit) break;
    }
  }

  for (const r of retailers) {
    if (ordered.length >= limit) break;
    if (!seen.has(r.id)) {
      seen.add(r.id);
      ordered.push(r);
    }
  }
  return ordered;
}

export function getRecentProducts(
  products: ProductSKU[],
  invoices: GSTInvoice[],
  limit: number = 6
): ProductSKU[] {
  const seen = new Set<string>();
  const ordered: ProductSKU[] = [];
  const sortedInvs = [...invoices].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));

  for (const inv of sortedInvs) {
    for (const line of inv.lines) {
      if (seen.has(line.skuId)) continue;
      const sku = products.find((p) => p.id === line.skuId);
      if (sku) {
        seen.add(sku.id);
        ordered.push(sku);
        if (ordered.length >= limit) return ordered;
      }
    }
  }

  for (const p of products) {
    if (ordered.length >= limit) break;
    if (!seen.has(p.id)) {
      seen.add(p.id);
      ordered.push(p);
    }
  }
  return ordered;
}
