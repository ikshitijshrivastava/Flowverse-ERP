import type { CustomChartColorTheme, CustomFormulaPreset, CustomReportDataSource, DataSourceColumnDef, DataSourceSchema } from './customReportTypes';
import type { UserProfile } from '../../types/domain';
import { canUserViewCostAndMargin } from './customReportEngine';

// ===== 2. ALL 8 DATA SOURCE SCHEMAS =====

export const DATA_SOURCE_SCHEMAS: Record<CustomReportDataSource, DataSourceSchema> = {
  SALES: {
    id: 'SALES',
    labelEn: 'Sales (GST Invoices)',
    labelHinglish: 'Sales (GST Bills)',
    dateField: 'date',
    defaultMetricField: 'grandTotal',
    defaultGroupBy: 'retailerName',
    columns: [
      { key: 'invoiceNumber', labelEn: 'Invoice #', labelHinglish: 'Bill नंबर', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'fosName', labelEn: 'FOS', labelHinglish: 'FOS', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'beatName', labelEn: 'Beat', labelHinglish: 'Beat', kind: 'text', groupable: true },
      { key: 'retailerName', labelEn: 'Retailer', labelHinglish: 'ग्राहक', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'outletClass', labelEn: 'Outlet Class', labelHinglish: 'Outlet Class', kind: 'text', groupable: true },
      { key: 'productName', labelEn: 'Primary Product', labelHinglish: 'मुख्य आइटम', kind: 'text', groupable: true },
      { key: 'category', labelEn: 'Category', labelHinglish: 'श्रेणी', kind: 'text', groupable: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'qty', labelEn: 'Qty Sold', labelHinglish: 'बिकी Qty', kind: 'number', aggregatable: true },
      { key: 'grandTotal', labelEn: 'Sales Amount', labelHinglish: 'Sales रकम', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'taxTotal', labelEn: 'GST Amount', labelHinglish: 'GST रकम', kind: 'currency', aggregatable: true },
      { key: 'discountTotal', labelEn: 'Discount', labelHinglish: 'छूट (Discount)', kind: 'currency', aggregatable: true },
      { key: 'targetAmount', labelEn: 'Monthly Target', labelHinglish: 'मासिक Target', kind: 'currency', aggregatable: true },
      { key: 'costOfGoods', labelEn: 'Cost (COGS)', labelHinglish: 'लागत (Cost)', kind: 'currency', aggregatable: true, isCostOrMargin: true },
      { key: 'grossMargin', labelEn: 'Gross Margin', labelHinglish: 'मुनाफा (Margin)', kind: 'currency', aggregatable: true, isCostOrMargin: true }
    ]
  },
  COLLECTIONS: {
    id: 'COLLECTIONS',
    labelEn: 'Collections & Cheques',
    labelHinglish: 'Payment वसूली और Cheques',
    dateField: 'date',
    defaultMetricField: 'amount',
    defaultGroupBy: 'mode',
    columns: [
      { key: 'referenceNo', labelEn: 'Receipt / Ref #', labelHinglish: 'रसीद नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'fosName', labelEn: 'Collected By (FOS)', labelHinglish: 'वसूली FOS', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'beatName', labelEn: 'Beat', labelHinglish: 'Beat', kind: 'text', groupable: true },
      { key: 'retailerName', labelEn: 'Retailer', labelHinglish: 'ग्राहक', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'mode', labelEn: 'Payment Mode', labelHinglish: 'माध्यम (Mode)', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'amount', labelEn: 'Collected Amount', labelHinglish: 'वसूली रकम', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'targetAmount', labelEn: 'Collection Target', labelHinglish: 'वसूली Target', kind: 'currency', aggregatable: true }
    ]
  },
  VISITS: {
    id: 'VISITS',
    labelEn: 'Field Visits & Outcomes',
    labelHinglish: 'Field Visits और Outcomes',
    dateField: 'date',
    defaultMetricField: 'orderAmount',
    defaultGroupBy: 'fosName',
    columns: [
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'fosName', labelEn: 'FOS', labelHinglish: 'FOS', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'beatName', labelEn: 'Beat', labelHinglish: 'Beat', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'retailerName', labelEn: 'Retailer', labelHinglish: 'दुकान', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Outcome', labelHinglish: 'Outcome', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'noOrderReason', labelEn: 'No-Order Reason', labelHinglish: 'No-Order कारण', kind: 'text', groupable: true },
      { key: 'orderAmount', labelEn: 'Order Value', labelHinglish: 'Order रकम', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'collectionAmount', labelEn: 'Collection ₹', labelHinglish: 'वसूली ₹', kind: 'currency', aggregatable: true },
      { key: 'linesCount', labelEn: 'Lines Ordered', labelHinglish: 'आइटम Lines', kind: 'number', aggregatable: true }
    ]
  },
  CLAIMS: {
    id: 'CLAIMS',
    labelEn: 'Principal Claims',
    labelHinglish: 'Principal Claims',
    dateField: 'date',
    defaultMetricField: 'amount',
    defaultGroupBy: 'principalName',
    columns: [
      { key: 'claimNumber', labelEn: 'Claim #', labelHinglish: 'Claim नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Submitted Date', labelHinglish: 'Submit तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'principalName', labelEn: 'Principal', labelHinglish: 'Company', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'claimType', labelEn: 'Claim Type', labelHinglish: 'Claim प्रकार', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'amount', labelEn: 'Claimed Amount', labelHinglish: 'Claim रकम', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'settledAmount', labelEn: 'Settled Amount', labelHinglish: 'Settled रकम', kind: 'currency', aggregatable: true },
      { key: 'ageDays', labelEn: 'Age (Days)', labelHinglish: 'उम्र (दिन)', kind: 'number', aggregatable: true }
    ]
  },
  STOCK: {
    id: 'STOCK',
    labelEn: 'Stock & Batches',
    labelHinglish: 'Stock और Batches',
    dateField: 'date',
    defaultMetricField: 'qtyAvailable',
    defaultGroupBy: 'category',
    columns: [
      { key: 'productName', labelEn: 'Product', labelHinglish: 'आइटम', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'brand', labelEn: 'Brand', labelHinglish: 'Brand', kind: 'text', groupable: true },
      { key: 'category', labelEn: 'Category', labelHinglish: 'श्रेणी', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'rack', labelEn: 'Rack', labelHinglish: 'Rack', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'batchNumber', labelEn: 'Batch #', labelHinglish: 'Batch नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Expiry Date', labelHinglish: 'Expiry तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Stock Health', labelHinglish: 'Stock स्थिति', kind: 'status', groupable: true },
      { key: 'qtyAvailable', labelEn: 'Qty On Hand', labelHinglish: 'मौजूदा Qty', kind: 'number', aggregatable: true, defaultSelected: true },
      { key: 'mrpValue', labelEn: 'Selling Value', labelHinglish: 'बिक्री मूल्य', kind: 'currency', aggregatable: true },
      { key: 'costValue', labelEn: 'Purchase Cost Value', labelHinglish: 'खरीद लागत मूल्य', kind: 'currency', aggregatable: true, isCostOrMargin: true }
    ]
  },
  PURCHASES: {
    id: 'PURCHASES',
    labelEn: 'Purchases & Supplier Bills',
    labelHinglish: 'खरीद और Supplier Bills',
    requiresCostPermission: true,
    dateField: 'date',
    defaultMetricField: 'grandTotal',
    defaultGroupBy: 'principalName',
    columns: [
      { key: 'invoiceNumber', labelEn: 'Supplier Bill #', labelHinglish: 'Supplier Bill नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Bill Date', labelHinglish: 'Bill तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'principalName', labelEn: 'Supplier', labelHinglish: 'Supplier', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Payment Status', labelHinglish: 'भुगतान स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'grandTotal', labelEn: 'Purchase Total', labelHinglish: 'खरीद रकम', kind: 'currency', aggregatable: true, isCostOrMargin: true, defaultSelected: true },
      { key: 'itcTax', labelEn: 'Input GST (ITC)', labelHinglish: 'Input GST (ITC)', kind: 'currency', aggregatable: true, isCostOrMargin: true },
      { key: 'balanceDue', labelEn: 'Balance Payable', labelHinglish: 'बकाया देय', kind: 'currency', aggregatable: true, isCostOrMargin: true }
    ]
  },
  RETAILERS: {
    id: 'RETAILERS',
    labelEn: 'Retailers & Credit',
    labelHinglish: 'Retailers और उधार Limit',
    dateField: 'date',
    defaultMetricField: 'outstandingBalance',
    defaultGroupBy: 'outletClass',
    columns: [
      { key: 'retailerName', labelEn: 'Retailer', labelHinglish: 'ग्राहक / दुकान', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'territory', labelEn: 'Territory', labelHinglish: 'एरिया', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'beatName', labelEn: 'Beat', labelHinglish: 'Beat', kind: 'text', groupable: true },
      { key: 'outletClass', labelEn: 'Outlet Class', labelHinglish: 'Outlet Class', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'channel', labelEn: 'Channel', labelHinglish: 'Channel', kind: 'text', groupable: true },
      { key: 'date', labelEn: 'Last Visit Date', labelHinglish: 'पिछली Visit', kind: 'date', groupable: true },
      { key: 'status', labelEn: 'Credit Health', labelHinglish: 'उधार स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'outstandingBalance', labelEn: 'Outstanding ₹', labelHinglish: 'बकाया उधार ₹', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'creditLimit', labelEn: 'Credit Limit ₹', labelHinglish: 'Credit Limit ₹', kind: 'currency', aggregatable: true, defaultSelected: true }
    ]
  },
  EXCEPTIONS: {
    id: 'EXCEPTIONS',
    labelEn: 'Exceptions & Overrides',
    labelHinglish: 'Exceptions और Overrides',
    dateField: 'date',
    defaultMetricField: 'amountINR',
    defaultGroupBy: 'exceptionType',
    columns: [
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'month', labelEn: 'Month', labelHinglish: 'महीना', kind: 'text', groupable: true },
      { key: 'exceptionType', labelEn: 'Exception Type', labelHinglish: 'Exception प्रकार', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'fosName', labelEn: 'Requested By', labelHinglish: 'स्टाफ नाम', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'reason', labelEn: 'Reason', labelHinglish: 'कारण', kind: 'text', defaultSelected: true },
      { key: 'amountINR', labelEn: 'Amount Flagged', labelHinglish: 'रकम ₹', kind: 'currency', aggregatable: true, defaultSelected: true }
    ]
  },
  POS_SALES: {
    id: 'POS_SALES',
    labelEn: 'POS Sales (RetailFlow Bills)',
    labelHinglish: 'POS Sales (RetailFlow Bills)',
    dateField: 'date',
    defaultMetricField: 'grandTotal',
    defaultGroupBy: 'paymentMode',
    columns: [
      { key: 'billNumber', labelEn: 'Bill #', labelHinglish: 'Bill नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख़', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'outletId', labelEn: 'Outlet', labelHinglish: 'आउटलेट', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'cashierName', labelEn: 'Cashier', labelHinglish: 'कैशियर', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'paymentMode', labelEn: 'Tender Mode', labelHinglish: 'भुगतान प्रकार', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true },
      { key: 'discountTotal', labelEn: 'Discount', labelHinglish: 'छूट', kind: 'currency', aggregatable: true },
      { key: 'grandTotal', labelEn: 'Bill Total', labelHinglish: 'कुल बिल ₹', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'costOfGoods', labelEn: 'Cost (COGS)', labelHinglish: 'लागत (Cost)', kind: 'currency', aggregatable: true, isCostOrMargin: true },
      { key: 'grossMargin', labelEn: 'Gross Margin', labelHinglish: 'मुनाफ़ा (Margin)', kind: 'currency', aggregatable: true, isCostOrMargin: true }
    ]
  },
  POS_PAYMENTS: {
    id: 'POS_PAYMENTS',
    labelEn: 'POS Payments (Split Tenders)',
    labelHinglish: 'POS Payments (भुगतान)',
    dateField: 'date',
    defaultMetricField: 'amountINR',
    defaultGroupBy: 'mode',
    columns: [
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख़', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'billNumber', labelEn: 'Bill #', labelHinglish: 'Bill नं.', kind: 'text', defaultSelected: true },
      { key: 'mode', labelEn: 'Tender Mode', labelHinglish: 'भुगतान माध्यम', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'bankMatchStatus', labelEn: 'Bank Match', labelHinglish: 'बैंक मिलान', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'amountINR', labelEn: 'Amount', labelHinglish: 'राशि ₹', kind: 'currency', aggregatable: true, defaultSelected: true }
    ]
  },
  POS_STOCK: {
    id: 'POS_STOCK',
    labelEn: 'POS Stock (Outlet Inventory)',
    labelHinglish: 'POS Stock (दुकान स्टॉक)',
    dateField: 'expiryDate',
    defaultMetricField: 'qtyAvailable',
    defaultGroupBy: 'warehouseId',
    columns: [
      { key: 'skuName', labelEn: 'Item', labelHinglish: 'आइटम', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'warehouseId', labelEn: 'Outlet / Shelf', labelHinglish: 'आउटलेट / शेल्फ', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'expiryDate', labelEn: 'Expiry Date', labelHinglish: 'एक्सपायरी', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'qtyAvailable', labelEn: 'Stock Qty', labelHinglish: 'स्टॉक मात्रा', kind: 'number', aggregatable: true, defaultSelected: true },
      { key: 'costValue', labelEn: 'Stock Cost Value', labelHinglish: 'स्टॉक लागत ₹', kind: 'currency', aggregatable: true, isCostOrMargin: true }
    ]
  },
  POS_DELIVERIES: {
    id: 'POS_DELIVERIES',
    labelEn: 'POS Home Deliveries',
    labelHinglish: 'POS होम डिलीवरी',
    dateField: 'date',
    defaultMetricField: 'collectedAmountINR',
    defaultGroupBy: 'assignedBoyName',
    columns: [
      { key: 'deliveryNumber', labelEn: 'Delivery #', labelHinglish: 'डिलीवरी नं.', kind: 'text', defaultSelected: true },
      { key: 'date', labelEn: 'Date', labelHinglish: 'तारीख़', kind: 'date', groupable: true, defaultSelected: true },
      { key: 'assignedBoyName', labelEn: 'Delivery Boy', labelHinglish: 'डिलीवरी बॉय', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'status', labelEn: 'Status', labelHinglish: 'स्थिति', kind: 'status', groupable: true, defaultSelected: true },
      { key: 'collectedAmountINR', labelEn: 'Collected ₹', labelHinglish: 'वसूली ₹', kind: 'currency', aggregatable: true, defaultSelected: true }
    ]
  },
  POS_CUSTOMER_CREDIT: {
    id: 'POS_CUSTOMER_CREDIT',
    labelEn: 'POS Customer Credit (Khata)',
    labelHinglish: 'POS ग्राहक उधार (खाता)',
    dateField: 'date',
    defaultMetricField: 'currentBalanceINR',
    defaultGroupBy: 'accountType',
    columns: [
      { key: 'customerName', labelEn: 'Customer', labelHinglish: 'ग्राहक', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'mobile', labelEn: 'Mobile', labelHinglish: 'मोबाइल', kind: 'text', defaultSelected: true },
      { key: 'accountType', labelEn: 'Account Type', labelHinglish: 'खाता प्रकार', kind: 'text', groupable: true, defaultSelected: true },
      { key: 'currentBalanceINR', labelEn: 'Balance Due', labelHinglish: 'बकाया ₹', kind: 'currency', aggregatable: true, defaultSelected: true },
      { key: 'creditLimitINR', labelEn: 'Credit Limit', labelHinglish: 'क्रेडिट लिमिट', kind: 'currency', aggregatable: true }
    ]
  }
};

export const FORMULA_PRESETS: ReadonlyArray<{
  preset: CustomFormulaPreset;
  labelEn: string;
  labelHinglish: string;
  exampleEn: string;
  format: 'INR' | 'PCT' | 'NUMBER';
  requiresCostPermission?: boolean;
}> = [
  { preset: 'RATIO_PCT', labelEn: 'A ÷ B × 100 (Achievement / %)', labelHinglish: 'A ÷ B × 100 (Achievement %)', exampleEn: 'Sales ÷ Target × 100', format: 'PCT' },
  { preset: 'PER_UNIT', labelEn: 'A ÷ B (Average / Ratio)', labelHinglish: 'A ÷ B (औसत / प्रति यूनिट)', exampleEn: 'Sales ÷ Qty', format: 'INR' },
  { preset: 'DIFFERENCE', labelEn: 'A − B (Gap / Net Difference)', labelHinglish: 'A − B (अंतर / नेट)', exampleEn: 'Claimed − Settled', format: 'INR' },
  { preset: 'SUM_AB', labelEn: 'A + B (Combined Total)', labelHinglish: 'A + B (कुल जोड़)', exampleEn: 'Sales + GST', format: 'INR' },
  { preset: 'MARGIN_PCT', labelEn: '(A − B) ÷ A × 100 (Margin %)', labelHinglish: '(A − B) ÷ A × 100 (Margin %)', exampleEn: '(Sales − Cost) ÷ Sales × 100', format: 'PCT', requiresCostPermission: true }
];

export const COLOR_THEMES: ReadonlyArray<{ id: CustomChartColorTheme; labelEn: string; labelHinglish: string; swatch: string }> = [
  { id: 'INDIGO', labelEn: 'Classic Indigo', labelHinglish: 'इंडिगो (नीला)', swatch: '#4f46e5' },
  { id: 'EMERALD', labelEn: 'Growth Emerald', labelHinglish: 'हरा (Emerald)', swatch: '#059669' },
  { id: 'AMBER', labelEn: 'Warm Amber', labelHinglish: 'सुनहरा (Amber)', swatch: '#d97706' },
  { id: 'SLATE', labelEn: 'Executive Slate', labelHinglish: 'स्लेट (Executive)', swatch: '#334155' },
  { id: 'HIGH_CONTRAST', labelEn: 'High Contrast (Print/B&W)', labelHinglish: 'हाई कॉन्ट्रास्ट (प्रिंट)', swatch: '#0f172a' }
];

export function getPermittedSourcesForUser(user: UserProfile | null | undefined): DataSourceSchema[] {
  const allowCost = canUserViewCostAndMargin(user);
  return Object.values(DATA_SOURCE_SCHEMAS).filter((s) => !s.requiresCostPermission || allowCost);
}

export function getPermittedColumnsForSource(
  source: CustomReportDataSource,
  user: UserProfile | null | undefined
): DataSourceColumnDef[] {
  const allowCost = canUserViewCostAndMargin(user);
  const schema = DATA_SOURCE_SCHEMAS[source] ?? DATA_SOURCE_SCHEMAS.SALES;
  return schema.columns.filter((c) => !c.isCostOrMargin || allowCost);
}

