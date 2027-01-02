// FlowVerse DistributionFlow-ERP TallyPrime XML, SAP SD/MM CSV Pack & SHA-256 Backup Engine (v28.0.0)
// Pure zero-CDN ESM module — executes identically in Browser & Node.js 24 automated tests!

function escXml(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function escCsv(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function tallyDate(iso) {
  return String(iso || new Date().toISOString().slice(0, 10)).replace(/-/g, "").slice(0, 8);
}

export function buildDmsTallyXml({
  companyName = "FlowVerse Distributor",
  principals = [],
  retailers = [],
  primaryOrders = [],
  secondaryOrders = [],
  collections = []
}) {
  const ledgerMsgs = [
    ...(principals || []).map(
      (p) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <LEDGER NAME="${escXml(p.name)}" ACTION="Create">
          <NAME>${escXml(p.name)}</NAME>
          <PARENT>Sundry Creditors</PARENT>
          <PARTYGSTIN>${escXml(p.gstin || "")}</PARTYGSTIN>
        </LEDGER>
      </TALLYMESSAGE>`
    ),
    ...(retailers || []).map(
      (r) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <LEDGER NAME="${escXml(r.name)}" ACTION="Create">
          <NAME>${escXml(r.name)}</NAME>
          <PARENT>Sundry Debtors</PARENT>
          <PARTYGSTIN>${escXml(r.gstin || "")}</PARTYGSTIN>
        </LEDGER>
      </TALLYMESSAGE>`
    )
  ].join("\n");

  const primaryVch = (primaryOrders || [])
    .filter((o) => o.status === "RECEIVED_GRN")
    .slice(0, 80)
    .map(
      (o) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Purchase" ACTION="Create">
          <DATE>${tallyDate(o.dateStr)}</DATE>
          <VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${escXml(o.docNo || o.id)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escXml(o.principalName || "Principal")}</PARTYLEDGERNAME>
          <NARRATION>${escXml(`Primary GRN ${o.docNo} | ${o.notes || ""}`)}</NARRATION>
        </VOUCHER>
      </TALLYMESSAGE>`
    )
    .join("\n");

  const secondaryVch = (secondaryOrders || [])
    .filter((o) => o.status === "FULFILLED")
    .slice(0, 100)
    .map(
      (o) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Sales" ACTION="Create">
          <DATE>${tallyDate(o.dateStr)}</DATE>
          <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${escXml(o.docNo || o.id)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escXml(o.retailerName || "Cash Retailer")}</PARTYLEDGERNAME>
          <NARRATION>${escXml(`Secondary Sales ${o.docNo} | Beat: ${o.beatName || "-"} | Scheme: ${o.appliedSchemeSummary || "None"}`)}</NARRATION>
        </VOUCHER>
      </TALLYMESSAGE>`
    )
    .join("\n");

  const receiptVch = (collections || [])
    .slice(0, 80)
    .map(
      (c) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Receipt" ACTION="Create">
          <DATE>${tallyDate(c.dateStr)}</DATE>
          <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${escXml(c.utr || c.id)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escXml(c.retailerName || "Retailer")}</PARTYLEDGERNAME>
          <NARRATION>${escXml(`Collection ${c.mode} UTR:${c.utr} Amt:${c.amountInr}`)}</NARRATION>
        </VOUCHER>
      </TALLYMESSAGE>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        <STATICVARIABLES><SVCURRENTCOMPANY>${escXml(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${ledgerMsgs}
${primaryVch}
${secondaryVch}
${receiptVch}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export function buildDmsSapPack({ salesOrg = "IN10", plantCode = "IN01", retailers = [], primaryOrders = [], secondaryOrders = [] }) {
  const kna1Rows = [
    ["KUNNR", "NAME1", "VKORG", "BZIRK_BEAT", "STCD3_GSTIN", "KLIMK_CREDIT", "DMBTR_AR_DUE"].join(","),
    ...(retailers || []).map((r) =>
      [r.code || r.id, r.name, salesOrg, r.beatName || "", r.gstin || "", Number(r.creditLimitInr || 0).toFixed(2), Number(r.outstandingArInr || 0).toFixed(2)]
        .map(escCsv)
        .join(",")
    )
  ];

  const vbrkRows = [
    ["VBELN_DOC", "FKDAT_DATE", "VKORG", "KUNRG_RETAILER", "MATNR_SKU", "FKIMG_BILLED", "FREE_QTY", "NETWR_TAXABLE", "MWSBK_GST", "SCHEME_VAL", "GRAND_TOTAL"].join(",")
  ];
  for (const o of (secondaryOrders || []).filter((x) => x.status === "FULFILLED")) {
    for (const l of o.lines || []) {
      vbrkRows.push(
        [
          o.docNo || o.id, tallyDate(o.dateStr), salesOrg, o.retailerCode || o.retailerId, l.sku || l.itemId,
          Number(l.billedQty || l.qty || 0).toFixed(3), Number(l.freeQty || 0).toFixed(3),
          Number(l.taxableInr || 0).toFixed(2), Number(l.totalGstInr || 0).toFixed(2),
          Number(l.schemeValueInr || 0).toFixed(2), Number(l.grandTotalInr || 0).toFixed(2)
        ].map(escCsv).join(",")
      );
    }
  }

  const migoRows = [
    ["MBLNR_DOC", "BUDAT_DATE", "BWART_MVT", "WERKS", "MATNR", "MENGE_QTY", "SHKZG_DC", "SGTXT"].join(",")
  ];
  for (const p of (primaryOrders || []).filter((x) => x.status === "RECEIVED_GRN")) {
    for (const l of p.lines || []) {
      migoRows.push([p.docNo || p.id, tallyDate(p.dateStr), "101", plantCode, l.sku || l.itemId, Number(l.qty || 0).toFixed(3), "S", `Primary GRN ${p.principalName || ""}`].map(escCsv).join(","));
    }
  }
  for (const s of (secondaryOrders || []).filter((x) => x.status === "FULFILLED")) {
    for (const l of s.lines || []) {
      migoRows.push([s.docNo || s.id, tallyDate(s.dateStr), "601", plantCode, l.sku || l.itemId, Number(l.totalStockOutQty ?? l.billedQty ?? 0).toFixed(3), "H", `Secondary ${s.retailerName || ""}`].map(escCsv).join(","));
    }
  }

  return {
    kna1Csv: kna1Rows.join("\n"),
    vbrkVbrpCsv: vbrkRows.join("\n"),
    migoCsv: migoRows.join("\n"),
    counts: {
      retailers: kna1Rows.length - 1,
      billingLines: vbrkRows.length - 1,
      movements: migoRows.length - 1
    }
  };
}

export async function computeDmsSha256Hex(text) {
  const str = String(text || "");
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "fnv1a-" + (h >>> 0).toString(16).padStart(8, "0");
}

export async function createDmsBackupEnvelope(data) {
  const checksumSha256 = await computeDmsSha256Hex(JSON.stringify(data));
  return {
    schema: "DISTRIBUTIONFLOW_DMS_BACKUP_V28",
    version: "28.0.0",
    exportedAtUtc: new Date().toISOString(),
    checksumSha256,
    ...data
  };
}
