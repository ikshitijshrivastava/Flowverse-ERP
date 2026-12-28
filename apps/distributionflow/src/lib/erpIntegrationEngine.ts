import { sumMoney } from './moneyMath';
import { GSTInvoice, PaymentReceipt, ProductSKU, Retailer, SapFieldMapping } from '../types/domain';
import { isValidGSTIN } from './indianFormat';

export function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatTallyDate(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

/**
 * Generates TallyPrime-compatible XML for GST Sales Vouchers.
 * File-based exchange ready for Gateway of Tally -> Import -> Vouchers.
 */
export function generateTallySalesVoucherXml(
  invoices: GSTInvoice[],
  companyName: string = 'Sharma Distributors'
): string {
  const vouchersXml = invoices
    .filter((inv) => inv.status !== 'CANCELLED')
    .map((inv) => {
      const tallyDate = formatTallyDate(inv.invoiceDate);
      const partyName = escapeXml(inv.retailerName);
      const invNo = escapeXml(inv.invoiceNumber);

      const taxEntries: string[] = [];
      if (inv.supplyType === 'INTRA_STATE') {
        if (inv.totalCgst > 0) {
          taxEntries.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output CGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.totalCgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`);
        }
        if (inv.totalSgst > 0) {
          taxEntries.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output SGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.totalSgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`);
        }
      } else if (inv.totalIgst > 0) {
        taxEntries.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output IGST</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.totalIgst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`);
      }

      if (inv.totalCess > 0) {
        taxEntries.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output GST Cess</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.totalCess.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`);
      }

      if (inv.roundOff !== 0) {
        taxEntries.push(`
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Round Off</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${inv.roundOff < 0 ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.roundOff.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`);
      }

      return `
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <DATE>${tallyDate}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${invNo}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${partyName}</PARTYLEDGERNAME>
            <PARTYGSTIN>${escapeXml(inv.retailerGstin ?? '')}</PARTYGSTIN>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${partyName}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${inv.grandTotal.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>GST Sales</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${inv.totalTaxableValue.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>${taxEntries.join('')}
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${vouchersXml}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * Generates TallyPrime-compatible Receipt Vouchers XML for collections.
 */
export function generateTallyReceiptXml(
  payments: PaymentReceipt[],
  retailers: Retailer[],
  companyName: string = 'Sharma Distributors'
): string {
  const messages = payments
    .filter((p) => p.reconciliationStatus !== 'PENDING_RECONCILIATION' && p.reconciliationStatus !== 'REVERSED')
    .map((p) => {
      const ret = retailers.find((r) => r.id === p.retailerId);
      const party = escapeXml(ret?.name ?? p.retailerId);
      const bankLedger = p.mode === 'CASH' ? 'Cash' : 'Bank Account';
      return `
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Receipt" ACTION="Create">
            <DATE>${formatTallyDate(p.date)}</DATE>
            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escapeXml(p.receiptNumber)}</VOUCHERNUMBER>
            <NARRATION>${escapeXml(`${p.mode} Ref: ${p.referenceNo}`)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${bankLedger}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${p.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${party}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${p.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES><SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>${messages}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export const DEFAULT_SAP_FIELD_MAPPINGS: SapFieldMapping[] = [
  { entity: 'INVOICE', sourceField: 'invoiceNumber', sapB1Field: 'NumAtCard', sapS4Field: 'AccountingDocument' },
  { entity: 'INVOICE', sourceField: 'retailerId', sapB1Field: 'CardCode', sapS4Field: 'Customer' },
  { entity: 'INVOICE', sourceField: 'invoiceDate', sapB1Field: 'DocDate', sapS4Field: 'BillingDocumentDate' },
  { entity: 'INVOICE', sourceField: 'grandTotal', sapB1Field: 'DocTotal', sapS4Field: 'TotalNetAmount' },
  { entity: 'CUSTOMER', sourceField: 'gstin', sapB1Field: 'FederalTaxID', sapS4Field: 'TaxNumber3' },
  { entity: 'PRODUCT', sourceField: 'skuCode', sapB1Field: 'ItemCode', sapS4Field: 'Material' }
];

/**
 * Modular SAP Business One (Service Layer) & S/4HANA (OData) payload adapter.
 * Produces structured staging payloads; live API push requires customer SAP licence & credentials.
 */
export function buildSapInvoicePayload(
  invoices: GSTInvoice[],
  target: 'SAP_B1' | 'SAP_S4HANA'
): Record<string, unknown> {
  if (target === 'SAP_B1') {
    return {
      adapter: 'SAP_BUSINESS_ONE_SERVICE_LAYER_V2',
      liveConnected: false,
      documents: invoices.map((inv) => ({
        CardCode: inv.retailerId,
        CardName: inv.retailerName,
        NumAtCard: inv.invoiceNumber,
        DocDate: inv.invoiceDate,
        DocDueDate: inv.dueDate,
        DocCurrency: 'INR',
        DocTotal: inv.grandTotal,
        TaxTotal: sumMoney([inv.totalCgst, inv.totalSgst, inv.totalIgst, inv.totalCess]),
        DocumentLines: inv.lines.map((l) => ({
          ItemCode: l.skuId,
          Quantity: l.qty,
          UnitPrice: l.unitPrice,
          DiscountPercent: l.discountPercent,
          TaxCode: inv.supplyType === 'INTRA_STATE' ? `GST${l.gstRate}_INTRA` : `IGST${l.gstRate}`
        }))
      }))
    };
  }

  return {
    adapter: 'SAP_S4HANA_ODATA_V4',
    liveConnected: false,
    A_BillingDocument: invoices.map((inv) => ({
      BillingDocument: inv.invoiceNumber,
      SoldToParty: inv.retailerId,
      BillingDocumentDate: inv.invoiceDate,
      TransactionCurrency: 'INR',
      TotalNetAmount: inv.totalTaxableValue,
      TotalTaxAmount: sumMoney([inv.totalCgst, inv.totalSgst, inv.totalIgst, inv.totalCess]),
      TotalGrossAmount: inv.grandTotal
    }))
  };
}

/**
 * Generates NIC India E-Invoice JSON (Schema v1.1) ready for IRP/GSP submission.
 */
export function buildNicEInvoiceJson(
  invoice: GSTInvoice,
  sellerGstin: string,
  sellerLegalName: string
): Record<string, unknown> {
  return {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: invoice.retailerGstin ? 'B2B' : 'B2C',
      IgstOnIntra: 'N'
    },
    DocDtls: {
      Typ: 'INV',
      No: invoice.invoiceNumber,
      Dt: invoice.invoiceDate.split('-').reverse().join('/')
    },
    SellerDtls: {
      Gstin: sellerGstin,
      LglNm: sellerLegalName,
      Stcd: invoice.sellerStateCode
    },
    BuyerDtls: {
      Gstin: invoice.retailerGstin ?? 'URP',
      LglNm: invoice.retailerName,
      Pos: invoice.buyerStateCode,
      Stcd: invoice.buyerStateCode
    },
    ValDtls: {
      AssVal: invoice.totalTaxableValue,
      CgstVal: invoice.totalCgst,
      SgstVal: invoice.totalSgst,
      IgstVal: invoice.totalIgst,
      CesVal: invoice.totalCess,
      RndOffAmt: invoice.roundOff,
      TotInvVal: invoice.grandTotal
    }
  };
}

/**
 * Pre-export reconciliation validator for Tally/SAP/GST readiness.
 */
export function validateInvoicesForErpExport(
  invoices: GSTInvoice[],
  products: ProductSKU[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenNumbers = new Set<string>();

  for (const inv of invoices) {
    if (seenNumbers.has(inv.invoiceNumber)) {
      errors.push(`Duplicate invoice number detected: ${inv.invoiceNumber}`);
    }
    seenNumbers.add(inv.invoiceNumber);

    if (inv.retailerGstin && !isValidGSTIN(inv.retailerGstin)) {
      errors.push(`Invalid buyer GSTIN on ${inv.invoiceNumber}: ${inv.retailerGstin}`);
    }

    const expectedTotal = Number(
      (inv.totalTaxableValue + inv.totalCgst + inv.totalSgst + inv.totalIgst + inv.totalCess + inv.roundOff).toFixed(2)
    );
    if (Math.abs(expectedTotal - inv.grandTotal) > 0.02) {
      errors.push(`Unbalanced voucher on ${inv.invoiceNumber}: sum ${expectedTotal} != grandTotal ${inv.grandTotal}`);
    }
  }

  for (const sku of products) {
    if (!sku.hsnCode || sku.hsnCode.length < 4) {
      errors.push(`SKU ${sku.skuCode} is missing a valid 4+ digit HSN code.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
