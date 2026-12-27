// FlowVerse StockFlow-ERP TallyPrime XML, SAP S/4HANA CSV/JSON, CSV Bulk Import & SHA-256 Backup Engine (v26.0.0)
// Pure zero-CDN ESM module — works identically in Browser & Node.js 24 automated tests!

function escXml(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escCsv(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function toTallyDate(isoDate) {
  return String(isoDate || new Date().toISOString().slice(0, 10)).replace(/-/g, "").slice(0, 8);
}

/**
 * Generates genuine TallyPrime XML Import Envelope (Masters: Stock Items + Vouchers: Purchase/Sales/Stock Journal).
 * Ready for TallyPrime -> Gateway -> Import -> Masters / Vouchers!
 */
export function buildTallyPrimeXml({ companyName = "FlowVerse Business", items = [], transactions = [], warehouses = [] }) {
  const whById = new Map((warehouses || []).map((w) => [w.id, w.name || w.code || w.id]));

  const itemMsgs = (items || [])
    .map(
      (it) => `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <STOCKITEM NAME="${escXml(it.name)}" ACTION="Create">
          <NAME>${escXml(it.name)}</NAME>
          <BASEUNITS>${escXml(it.unit || "Pcs")}</BASEUNITS>
          <MAILINGNAME.LIST><MAILINGNAME>${escXml(it.sku || it.name)}</MAILINGNAME></MAILINGNAME.LIST>
          <HSNDETAILS.LIST><HSNCODE>${escXml(it.hsn || "")}</HSNCODE></HSNDETAILS.LIST>
          <OPENINGBALANCE>${Number(it.totalStockQty || 0)} ${escXml(it.unit || "Pcs")}</OPENINGBALANCE>
          <OPENINGRATE>${Number(it.avgUnitCost || it.purchaseRate || 0).toFixed(2)}/${escXml(it.unit || "Pcs")}</OPENINGRATE>
        </STOCKITEM>
      </TALLYMESSAGE>`
    )
    .join("\n");

  const voucherMsgs = (transactions || [])
    .filter((t) => String(t.status || "").toUpperCase() !== "REVERSED" && ["PURCHASE", "SALES", "TRANSFER", "SALES_RETURN", "PURCHASE_RETURN"].includes(t.txnType))
    .slice(0, 100)
    .map((t) => {
      const vType =
        t.txnType === "PURCHASE"
          ? "Purchase"
          : t.txnType === "SALES"
          ? "Sales"
          : t.txnType === "SALES_RETURN"
          ? "Credit Note"
          : t.txnType === "PURCHASE_RETURN"
          ? "Debit Note"
          : "Stock Journal";
      const isOut = t.txnType === "SALES" || t.txnType === "PURCHASE_RETURN";
      const invEntries = (t.lines || [])
        .map(
          (l) => `          <ALLINVENTORYENTRIES.LIST>
            <STOCKITEMNAME>${escXml(l.name || l.sku)}</STOCKITEMNAME>
            <ISDEEMEDPOSITIVE>${isOut ? "No" : "Yes"}</ISDEEMEDPOSITIVE>
            <RATE>${Number(l.unitRate || 0).toFixed(2)}/${escXml(l.unit || "Pcs")}</RATE>
            <AMOUNT>${isOut ? Number(l.taxableInr || 0).toFixed(2) : (-Number(l.taxableInr || 0)).toFixed(2)}</AMOUNT>
            <ACTUALQTY>${Number(l.qty || 0)} ${escXml(l.unit || "Pcs")}</ACTUALQTY>
            <BILLEDQTY>${Number(l.qty || 0)} ${escXml(l.unit || "Pcs")}</BILLEDQTY>
            <BATCHALLOCATIONS.LIST>
              <GODOWNNAME>${escXml(whById.get(t.warehouseId) || "Main Location")}</GODOWNNAME>
              <BATCHNAME>${escXml(l.batchNo || "Primary Batch")}</BATCHNAME>
              <AMOUNT>${isOut ? Number(l.taxableInr || 0).toFixed(2) : (-Number(l.taxableInr || 0)).toFixed(2)}</AMOUNT>
            </BATCHALLOCATIONS.LIST>
          </ALLINVENTORYENTRIES.LIST>`
        )
        .join("\n");

      return `      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="${vType}" ACTION="Create">
          <DATE>${toTallyDate(t.dateStr)}</DATE>
          <VOUCHERTYPENAME>${vType}</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${escXml(t.docNo || t.id)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escXml(t.partyName || "Cash / Internal")}</PARTYLEDGERNAME>
          <NARRATION>${escXml(t.notes || `Synced from FlowVerse StockFlow-ERP (${t.docNo})`)}</NARRATION>
${invEntries}
        </VOUCHER>
      </TALLYMESSAGE>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${itemMsgs}
${voucherMsgs}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * Generates SAP S/4HANA / ECC Ready Material Master (MARA/MARD) & MIGO Goods Movement CSVs.
 * Standard SAP Movement Types: 101=GR Purchase, 601=GI Sales, 311=Plant Transfer, 551=Scrap/Damage, 261=Project Issue (BuildFlow), 122=Purchase Return, 651=Sales Return.
 */
export function buildSapExportPack({ plantCode = "IN01", items = [], ledgerEntries = [], warehouses = [] }) {
  const whCode = new Map((warehouses || []).map((w) => [w.id, w.code || w.id]));
  const sapMvtMap = {
    PURCHASE: "101",
    SALES: "601",
    DIST_SYNC: "601",
    RETAIL_SYNC: "601",
    TRANSFER: "311",
    DAMAGE: "551",
    BUILDFLOW_ISSUE: "261",
    PURCHASE_RETURN: "122",
    SALES_RETURN: "651",
    CLAIM: "551",
    ADJUSTMENT: "701",
    REVERSAL: "102"
  };

  const maraHeader = ["MATNR", "MAKTX", "WERKS", "LGORT", "MEINS", "STEUC_HSN", "LABST_QTY", "VERPR_WAC", "SALK3_VAL", "XCHPF_BATCH"];
  const maraRows = [maraHeader.join(",")];
  for (const it of items || []) {
    const whMap = it.warehouseStock || {};
    const whIds = Object.keys(whMap).length ? Object.keys(whMap) : ["WH-MAIN"];
    for (const whId of whIds) {
      const qty = Number(whMap[whId] || 0);
      const wac = Number(it.avgUnitCost ?? it.purchaseRate ?? 0);
      maraRows.push(
        [
          it.sku || it.id,
          it.name || "",
          plantCode,
          whCode.get(whId) || whId,
          String(it.unit || "EA").toUpperCase(),
          it.hsn || "",
          qty.toFixed(3),
          wac.toFixed(2),
          (qty * wac).toFixed(2),
          it.trackingMode === "BATCH_EXPIRY" ? "X" : ""
        ]
          .map(escCsv)
          .join(",")
      );
    }
  }

  const migoHeader = ["MBLNR_DOC", "BUDAT_DATE", "BWART_MVT", "MATNR", "WERKS", "LGORT", "CHARG_BATCH", "MENGE_QTY", "SHKZG_DC", "DMBTR_VAL", "SGTXT_REF"];
  const migoRows = [migoHeader.join(",")];
  for (const e of ledgerEntries || []) {
    const isIn = Number(e.qtyIn || 0) > 0;
    const qty = isIn ? Number(e.qtyIn || 0) : Number(e.qtyOut || 0);
    migoRows.push(
      [
        e.docNo || e.txnId || e.id,
        toTallyDate(e.dateStr),
        sapMvtMap[e.txnType] || "701",
        e.sku || e.itemId,
        plantCode,
        whCode.get(e.warehouseId) || e.warehouseId,
        e.batchNo || "",
        qty.toFixed(3),
        isIn ? "S" : "H",
        Math.abs(Number(e.valueDeltaInr || 0)).toFixed(2),
        e.notes || e.txnType
      ]
        .map(escCsv)
        .join(",")
    );
  }

  return {
    maraMardCsv: maraRows.join("\n"),
    migoMovementsCsv: migoRows.join("\n"),
    materialRowsCount: maraRows.length - 1,
    movementRowsCount: migoRows.length - 1
  };
}

/**
 * Simple RFC-4180 CSV parser for Bulk Item Import (handles quoted commas cleanly).
 */
export function parseItemsImportCsv(csvText) {
  const lines = String(csvText || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { ok: false, error: "CSV must contain a header row and at least 1 data row.", rows: [] };

  const splitLine = (line) => {
    const out = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
      else if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { out.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };

  const hdr = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const colIdx = (aliases) => hdr.findIndex((h) => aliases.includes(h));
  const iSku = colIdx(["sku", "code", "itemcode", "matnr"]);
  const iName = colIdx(["name", "itemname", "description", "maktx"]);
  const iHsn = colIdx(["hsn", "hsncode", "sac"]);
  const iGst = colIdx(["gst", "gstrate", "tax", "taxrate"]);
  const iUnit = colIdx(["unit", "uom", "meins"]);
  const iPur = colIdx(["purchaserate", "cost", "buyrate", "wac"]);
  const iSale = colIdx(["salerate", "mrp", "price", "sellrate"]);
  const iMin = colIdx(["minstock", "reorder", "reorderlevel"]);
  const iTrack = colIdx(["tracking", "trackingmode"]);

  if (iName === -1) return { ok: false, error: "CSV header must include a 'Name' column (e.g., SKU,Name,HSN,GST,Unit,PurchaseRate,SaleRate,MinStock).", rows: [] };

  const rows = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitLine(lines[r]);
    const name = cols[iName] || "";
    if (!name) continue;
    const sku = (iSku >= 0 ? cols[iSku] : "") || `SKU-${r}`;
    const trackRaw = String(iTrack >= 0 ? cols[iTrack] : "NONE").toUpperCase();
    rows.push({
      sku: sku.toUpperCase().replace(/[^A-Z0-9._/-]/g, ""),
      name,
      hsn: iHsn >= 0 ? cols[iHsn] || "" : "",
      gstRate: Math.max(0, Number(iGst >= 0 ? cols[iGst] : 18) || 0),
      unit: (iUnit >= 0 && cols[iUnit]) || "Pcs",
      purchaseRate: Math.max(0, Number(iPur >= 0 ? cols[iPur] : 0) || 0),
      saleRate: Math.max(0, Number(iSale >= 0 ? cols[iSale] : 0) || 0),
      minStock: Math.max(0, Number(iMin >= 0 ? cols[iMin] : 0) || 0),
      trackingMode: ["NONE", "BATCH_EXPIRY", "SERIAL"].includes(trackRaw) ? trackRaw : "NONE"
    });
  }
  return { ok: rows.length > 0, error: rows.length ? "" : "No valid item rows parsed.", rows };
}

export async function computeStockSha256Hex(text) {
  const str = String(text || "");
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "fnv1a-" + (h >>> 0).toString(16).padStart(8, "0");
}

export async function createStockBackupEnvelope({ orgId, settings, warehouses, items, batches, parties, transactions, stockLedger, partyLedger }) {
  const payload = { orgId, settings, warehouses, items, batches, parties, transactions, stockLedger, partyLedger };
  const checksumSha256 = await computeStockSha256Hex(JSON.stringify(payload));
  return {
    schema: "STOCKFLOW_FULL_BACKUP_V26",
    version: "26.0.0",
    exportedAtUtc: new Date().toISOString(),
    checksumSha256,
    ...payload
  };
}

export async function inspectStockBackupJson(rawText) {
  let parsed;
  try { parsed = JSON.parse(rawText); } catch { return { valid: false, error: "File is not valid JSON." }; }
  if (parsed?.schema !== "STOCKFLOW_FULL_BACKUP_V26") {
    return { valid: false, error: `Unsupported backup schema "${parsed?.schema || "unknown"}". Expected STOCKFLOW_FULL_BACKUP_V26.` };
  }
  const recomputed = await computeStockSha256Hex(
    JSON.stringify({
      orgId: parsed.orgId,
      settings: parsed.settings,
      warehouses: parsed.warehouses,
      items: parsed.items,
      batches: parsed.batches,
      parties: parsed.parties,
      transactions: parsed.transactions,
      stockLedger: parsed.stockLedger,
      partyLedger: parsed.partyLedger
    })
  );
  const checksumOk = recomputed === parsed.checksumSha256;
  return {
    valid: true,
    checksumOk,
    exportedAtUtc: parsed.exportedAtUtc || "",
    counts: {
      warehouses: (parsed.warehouses || []).length,
      items: (parsed.items || []).length,
      batches: (parsed.batches || []).length,
      parties: (parsed.parties || []).length,
      transactions: (parsed.transactions || []).length
    },
    data: parsed
  };
}
