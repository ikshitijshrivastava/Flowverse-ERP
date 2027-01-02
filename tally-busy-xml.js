// FlowVerse-ERP 1-Tap TallyPrime & Busy Accounting Direct XML Pack Engine (v43.0.0)
// Zero-CDN pure-JS XML generator for Indian CAs & Accountants:
//   - TallyPrime: Standard <ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST>...</ENVELOPE>
//   - Busy Accounting: Clean <BusyVouchers> XML import package with GSTIN, POS, CGST/SGST/IGST & HSN.
import { isValidGstin } from "/firebase-config.js";

export function xmlEscape(val) {
  return String(val == null ? "" : val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function toTallyDate(isoDate) {
  const s = String(isoDate || "").trim().slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[1]}${m[2]}${m[3]}` : "20261201";
}

function toBusyDate(isoDate) {
  const s = String(isoDate || "").trim().slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "01-12-2026";
}

function normalizeVoucherRecord(rec, sellerState = "29") {
  const dateIso = String(rec.dateIso || rec.invoiceDate || rec.dateStr || "2026-12-01").slice(0, 10);
  const voucherNo = String(rec.invoiceNo || rec.billNo || rec.docNo || rec.id || "INV-001").trim();
  const partyName = String(rec.partyName || rec.customerName || "Cash / Walk-In Customer").trim();
  const partyGstin = String(rec.partyGstin || rec.customerGstin || "").trim().toUpperCase();
  const validGstin = partyGstin && isValidGstin(partyGstin) ? partyGstin : "";
  const rawPos = String(rec.placeOfSupply || "").replace(/\D/g, "").slice(0, 2);
  const pos = (rawPos && Number(rawPos) >= 1 && Number(rawPos) <= 97 ? rawPos.padStart(2, "0") : "") || (validGstin ? validGstin.slice(0, 2) : sellerState);
  const isInter = pos !== String(sellerState || "29").padStart(2, "0");
  const gstRate = Number(rec.gstRate ?? 18);
  const taxable = round2(rec.taxableInr ?? rec.taxable ?? 0);
  const explicitTax = Number(rec.totalGstInr ?? (Number(rec.cgstInr || 0) + Number(rec.sgstInr || 0) + Number(rec.igstInr || 0)));
  const taxTotal = explicitTax > 0 ? round2(explicitTax) : round2((taxable * gstRate) / 100);
  const igst = rec.igstInr != null ? round2(rec.igstInr) : (isInter ? taxTotal : 0);
  const cgst = rec.cgstInr != null ? round2(rec.cgstInr) : (isInter ? 0 : round2(taxTotal / 2));
  const sgst = rec.sgstInr != null ? round2(rec.sgstInr) : (isInter ? 0 : round2(taxTotal - cgst));
  const grandTotal = round2(rec.grandTotalInr ?? (taxable + cgst + sgst + igst));
  const sourceApp = String(rec.sourceApp || "FlowVerse-ERP").trim();
  const paymentMode = String(rec.paymentMode || "").trim().toUpperCase();
  return {
    dateIso,
    voucherNo,
    partyName,
    partyGstin: validGstin,
    pos,
    isInter,
    gstRate,
    taxable,
    cgst,
    sgst,
    igst,
    grandTotal,
    sourceApp,
    paymentMode,
    hsnCode: String(rec.hsnCode || rec.sacCode || "9999").trim()
  };
}

export function buildTallyPrimeXml({
  companyName = "FlowVerse Business",
  monthStr = "",
  sellerState = "29",
  records = []
} = {}) {
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : "";
  const vouchers = [];
  const partySet = new Map();
  let totalValue = 0;
  let totalTax = 0;

  for (const raw of Array.isArray(records) ? records : []) {
    const v = normalizeVoucherRecord(raw, sellerState);
    if (cleanMonth && !v.dateIso.startsWith(cleanMonth)) continue;
    vouchers.push(v);
    totalValue += v.grandTotal;
    totalTax += v.cgst + v.sgst + v.igst;
    if (!partySet.has(v.partyName)) {
      partySet.set(v.partyName, { name: v.partyName, gstin: v.partyGstin, stateCode: v.pos });
    }
  }

  const ledgerXml = [
    `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="GST Sales" ACTION="Create"><NAME>GST Sales</NAME><PARENT>Sales Accounts</PARENT><ISGSTAPPLICABLE>Applicable</ISGSTAPPLICABLE></LEDGER></TALLYMESSAGE>`,
    `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="Output CGST" ACTION="Create"><NAME>Output CGST</NAME><PARENT>Duties &amp; Taxes</PARENT><TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>Central Tax</GSTDUTYHEAD></LEDGER></TALLYMESSAGE>`,
    `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="Output SGST" ACTION="Create"><NAME>Output SGST</NAME><PARENT>Duties &amp; Taxes</PARENT><TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>State Tax</GSTDUTYHEAD></LEDGER></TALLYMESSAGE>`,
    `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="Output IGST" ACTION="Create"><NAME>Output IGST</NAME><PARENT>Duties &amp; Taxes</PARENT><TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>Integrated Tax</GSTDUTYHEAD></LEDGER></TALLYMESSAGE>`,
    ...[...partySet.values()].map(
      (p) =>
        `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="${xmlEscape(p.name)}" ACTION="Create"><NAME>${xmlEscape(p.name)}</NAME><PARENT>Sundry Debtors</PARENT>${p.gstin ? `<PARTYGSTIN>${xmlEscape(p.gstin)}</PARTYGSTIN><GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>` : `<GSTREGISTRATIONTYPE>Unregistered</GSTREGISTRATIONTYPE>`}</LEDGER></TALLYMESSAGE>`
    )
  ].join("\n        ");

  const voucherXml = vouchers
    .map((v) => {
      const tDate = toTallyDate(v.dateIso);
      const taxEntries = [
        v.cgst > 0
          ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Output CGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${v.cgst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
          : "",
        v.sgst > 0
          ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Output SGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${v.sgst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
          : "",
        v.igst > 0
          ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>Output IGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${v.igst.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
          : ""
      ].filter(Boolean).join("\n            ");

      return `<TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <DATE>${tDate}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${xmlEscape(v.voucherNo)}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${xmlEscape(v.partyName)}</PARTYLEDGERNAME>
            ${v.partyGstin ? `<PARTYGSTIN>${xmlEscape(v.partyGstin)}</PARTYGSTIN>` : ""}
            <NARRATION>${xmlEscape(`FlowVerse-ERP (${v.sourceApp}) · HSN ${v.hsnCode}${v.paymentMode ? " · " + v.paymentMode : ""}`)}</NARRATION>
            <ALLLEDGERENTRIES.LIST><LEDGERNAME>${xmlEscape(v.partyName)}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${v.grandTotal.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST><LEDGERNAME>GST Sales</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${v.taxable.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>
            ${taxEntries}
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join("\n        ");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        ${ledgerXml}
        ${voucherXml}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
`;
  return {
    xml,
    fileName: `FlowVerse-TallyPrime-${cleanMonth || "ALL"}.xml`,
    voucherCount: vouchers.length,
    partyCount: partySet.size,
    totalValueInr: round2(totalValue),
    totalTaxInr: round2(totalTax)
  };
}

export function buildBusyAccountingXml({
  companyName = "FlowVerse Business",
  monthStr = "",
  sellerState = "29",
  records = []
} = {}) {
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || "")) ? String(monthStr) : "";
  const vouchers = [];
  let totalValue = 0;
  let totalTax = 0;

  for (const raw of Array.isArray(records) ? records : []) {
    const v = normalizeVoucherRecord(raw, sellerState);
    if (cleanMonth && !v.dateIso.startsWith(cleanMonth)) continue;
    vouchers.push(v);
    totalValue += v.grandTotal;
    totalTax += v.cgst + v.sgst + v.igst;
  }

  const vNodes = vouchers
    .map(
      (v) => `  <Sale>
    <VchSeriesName>Main</VchSeriesName>
    <Date>${toBusyDate(v.dateIso)}</Date>
    <VchNo>${xmlEscape(v.voucherNo)}</VchNo>
    <SaleType>${v.isInter ? `I/GST-${v.gstRate}%` : `L/GST-${v.gstRate}%`}</SaleType>
    <PartyName>${xmlEscape(v.partyName)}</PartyName>
    <PartyGSTIN>${xmlEscape(v.partyGstin)}</PartyGSTIN>
    <PlaceOfSupply>${xmlEscape(v.pos)}</PlaceOfSupply>
    <HSNCode>${xmlEscape(v.hsnCode)}</HSNCode>
    <TaxableAmount>${v.taxable.toFixed(2)}</TaxableAmount>
    <CGSTAmount>${v.cgst.toFixed(2)}</CGSTAmount>
    <SGSTAmount>${v.sgst.toFixed(2)}</SGSTAmount>
    <IGSTAmount>${v.igst.toFixed(2)}</IGSTAmount>
    <NetAmount>${v.grandTotal.toFixed(2)}</NetAmount>
    <Narration>${xmlEscape(`FlowVerse-ERP (${v.sourceApp})${v.paymentMode ? " · " + v.paymentMode : ""}`)}</Narration>
  </Sale>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<BusyVouchers Company="${xmlEscape(companyName)}" Month="${xmlEscape(cleanMonth || "ALL")}" Generator="FlowVerse-ERP">
${vNodes}
</BusyVouchers>
`;
  return {
    xml,
    fileName: `FlowVerse-BusyXML-${cleanMonth || "ALL"}.xml`,
    voucherCount: vouchers.length,
    totalValueInr: round2(totalValue),
    totalTaxInr: round2(totalTax)
  };
}
