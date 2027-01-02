// FlowVerse-ERP 1-Tap Consolidated Monthly GST Filing Pack Engine (v40.0.0)
// Zero-CDN pure-JS PKZIP builder (CRC-32 + STORE) that works offline on Lenovo Tab P12 & phones.
// Consolidates monthly GSTR-1 (B2B / B2CS / HSN), GSTR-3B, 2026 GSTN IMS Checklist & CA Notes across all active apps.
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { isValidGstin, normalizeAtoCategoryKey, ATO_BUSINESS_CATEGORY_MAP } from "/firebase-config.js";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatGstnDate(isoDate) {
  const s = String(isoDate || "").trim().slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return s || "01-Jan-2026";
  const monIdx = Math.max(0, Math.min(11, parseInt(m[2], 10) - 1));
  return `${m[3]}-${MONTHS_SHORT[monIdx]}-${m[1]}`;
}

export function csvSafeCell(val) {
  let s = val == null ? "" : String(val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rowsToCsv(headers, rows) {
  const lines = [headers.map(csvSafeCell).join(",")];
  for (const r of rows) {
    lines.push(r.map(csvSafeCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

// Standard IEEE 802.3 CRC-32 table (pure JS, zero dependencies)
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

export function computeCrc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a valid standard PKZIP (.zip) archive in memory using method 0 (STORE).
 * @param {Array<{name: string, content: string | Uint8Array}>} entries
 * @returns {Uint8Array}
 */
export function buildUncompressedZipBytes(entries = []) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(String(entry.name || "file.txt"));
    const dataBytes = entry.content instanceof Uint8Array
      ? entry.content
      : enc.encode(String(entry.content ?? ""));
    const crc = computeCrc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true); // Local header signature
    lhv.setUint16(4, 20, true);         // Version needed (2.0)
    lhv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lhv.setUint16(8, 0, true);          // Compression = STORE (0)
    lhv.setUint16(10, 0, true);         // Mod time
    lhv.setUint16(12, 0x5421, true);    // Mod date
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, size, true);
    lhv.setUint32(22, size, true);
    lhv.setUint16(26, nameBytes.length, true);
    lhv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const chv = new DataView(ch.buffer);
    chv.setUint32(0, 0x02014b50, true); // Central dir signature
    chv.setUint16(4, 20, true);         // Version made by
    chv.setUint16(6, 20, true);         // Version needed
    chv.setUint16(8, 0x0800, true);     // UTF-8 flag
    chv.setUint16(10, 0, true);         // STORE
    chv.setUint16(12, 0, true);
    chv.setUint16(14, 0x5421, true);
    chv.setUint32(16, crc, true);
    chv.setUint32(20, size, true);
    chv.setUint32(24, size, true);
    chv.setUint16(28, nameBytes.length, true);
    chv.setUint16(30, 0, true);
    chv.setUint16(32, 0, true);
    chv.setUint16(34, 0, true);
    chv.setUint16(36, 0, true);
    chv.setUint32(38, 0, true);
    chv.setUint32(42, offset, true);    // Relative offset of local header
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);          // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) { out.set(part, pos); pos += part.length; }
  for (const part of centralParts) { out.set(part, pos); pos += part.length; }
  out.set(eocd, pos);
  return out;
}

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

export function consolidateMonthlyGstData({
  monthStr = "",
  companyProfile = {},
  appSalesRecords = [],
  subscriptionInvoices = []
} = {}) {
  const cleanMonth = /^\d{4}-\d{2}$/.test(String(monthStr || ""))
    ? String(monthStr)
    : new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 7);
  const sellerState = String(companyProfile.gstStateCode || (companyProfile.gstin || "").slice(0, 2) || "29").padStart(2, "0");
  const atoKey = normalizeAtoCategoryKey(companyProfile.governance?.atoCategory || companyProfile.governance?.turnoverTier || "ATO_LT_10L");
  const atoMeta = ATO_BUSINESS_CATEGORY_MAP[atoKey];

  const b2bRows = [];
  const b2csMap = new Map();
  const hsnMap = new Map();
  const imsRows = [];
  const sourceCounts = {};

  let totalOutwardTaxable = 0;
  let totalOutwardCgst = 0;
  let totalOutwardSgst = 0;
  let totalOutwardIgst = 0;
  let totalOutwardGross = 0;

  for (const rec of Array.isArray(appSalesRecords) ? appSalesRecords : []) {
    const recDate = String(rec.dateIso || rec.invoiceDate || rec.dateStr || "").slice(0, 10);
    if (recDate && !recDate.startsWith(cleanMonth)) continue;
    const srcApp = String(rec.sourceApp || "FlowVerse").trim();
    sourceCounts[srcApp] = (sourceCounts[srcApp] || 0) + 1;

    const invNo = String(rec.invoiceNo || rec.billNo || rec.docNo || rec.id || "INV").trim();
    const partyName = String(rec.partyName || rec.customerName || "Walk-In Customer").trim();
    const partyGstin = String(rec.partyGstin || rec.customerGstin || "").trim().toUpperCase();
    const hasValidB2b = Boolean(partyGstin && isValidGstin(partyGstin));
    const rawPos = String(rec.placeOfSupply || "").replace(/\D/g, "").slice(0, 2);
    const pos = (rawPos && Number(rawPos) >= 1 && Number(rawPos) <= 97 ? rawPos.padStart(2, "0") : "") || (hasValidB2b ? partyGstin.slice(0, 2) : sellerState);
    const gstRate = Number(rec.gstRate ?? 18);
    const taxable = round2(rec.taxableInr ?? rec.taxable ?? 0);
    const isInter = pos !== sellerState;
    const explicitTax = Number(rec.totalGstInr ?? (Number(rec.cgstInr || 0) + Number(rec.sgstInr || 0) + Number(rec.igstInr || 0)));
    const taxTotal = explicitTax > 0 ? round2(explicitTax) : round2((taxable * gstRate) / 100);
    const igst = rec.igstInr != null ? round2(rec.igstInr) : (isInter ? taxTotal : 0);
    const cgst = rec.cgstInr != null ? round2(rec.cgstInr) : (isInter ? 0 : round2(taxTotal / 2));
    const sgst = rec.sgstInr != null ? round2(rec.sgstInr) : (isInter ? 0 : round2(taxTotal - cgst));
    const gross = round2(rec.grandTotalInr ?? (taxable + cgst + sgst + igst));

    totalOutwardTaxable += taxable;
    totalOutwardCgst += cgst;
    totalOutwardSgst += sgst;
    totalOutwardIgst += igst;
    totalOutwardGross += gross;

    if (hasValidB2b) {
      b2bRows.push([
        partyGstin,
        partyName,
        invNo,
        formatGstnDate(recDate || `${cleanMonth}-01`),
        gross.toFixed(2),
        pos,
        "N",
        "Regular",
        gstRate,
        taxable.toFixed(2),
        cgst.toFixed(2),
        sgst.toFixed(2),
        igst.toFixed(2),
        srcApp
      ]);
      imsRows.push([
        "OUTWARD_B2B",
        partyGstin,
        partyName,
        invNo,
        formatGstnDate(recDate || `${cleanMonth}-01`),
        taxable.toFixed(2),
        (cgst + sgst + igst).toFixed(2),
        gross.toFixed(2),
        "READY_FOR_GSTR1",
        srcApp
      ]);
    } else {
      const bKey = `${pos}|${gstRate}`;
      const cur = b2csMap.get(bKey) || { pos, rate: gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, count: 0 };
      cur.taxable += taxable;
      cur.cgst += cgst;
      cur.sgst += sgst;
      cur.igst += igst;
      cur.count += 1;
      b2csMap.set(bKey, cur);
    }

    const hsnCode = String(rec.hsnCode || rec.sacCode || "9999").trim();
    const hsnCur = hsnMap.get(hsnCode) || { hsn: hsnCode, uqc: rec.uqc || "NOS", qty: 0, gross: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0 };
    hsnCur.qty += Number(rec.qty || 1);
    hsnCur.gross += gross;
    hsnCur.taxable += taxable;
    hsnCur.igst += igst;
    hsnCur.cgst += cgst;
    hsnCur.sgst += sgst;
    hsnMap.set(hsnCode, hsnCur);
  }

  // Eligible Inward ITC from FlowVerse GST Subscription Invoices (SAC 998314) in that month
  let totalItcCgst = 0;
  let totalItcSgst = 0;
  let totalItcIgst = 0;
  let itcInvCount = 0;
  for (const inv of Array.isArray(subscriptionInvoices) ? subscriptionInvoices : []) {
    const iDate = String(inv.invoiceDate || "").slice(0, 10);
    if (iDate && !iDate.startsWith(cleanMonth)) continue;
    if (String(inv.status || "").toUpperCase() === "CANCELLED") continue;
    itcInvCount += 1;
    const cg = round2(inv.cgstInr || 0);
    const sg = round2(inv.sgstInr || 0);
    const ig = round2(inv.igstInr || 0);
    totalItcCgst += cg;
    totalItcSgst += sg;
    totalItcIgst += ig;
    imsRows.push([
      "INWARD_ITC",
      String(inv.vendorGstin || "PENDING"),
      String(inv.vendorLegalName || "FlowVerse-ERP Solutions"),
      String(inv.invoiceNo || inv.id || ""),
      formatGstnDate(iDate || `${cleanMonth}-01`),
      round2(inv.taxableInr || inv.baseInr || 0).toFixed(2),
      round2(cg + sg + ig).toFixed(2),
      round2(inv.grandTotalInr || 0).toFixed(2),
      "ACCEPT_IN_IMS",
      "FlowVerse Subscription"
    ]);
  }

  const b2csRows = [...b2csMap.values()].map((b) => [
    "OE",
    b.pos,
    b.rate,
    round2(b.taxable).toFixed(2),
    round2(b.cgst).toFixed(2),
    round2(b.sgst).toFixed(2),
    round2(b.igst).toFixed(2),
    b.count
  ]);

  const hsnRows = [...hsnMap.values()].map((h) => [
    h.hsn,
    h.uqc,
    round2(h.qty),
    round2(h.gross).toFixed(2),
    round2(h.taxable).toFixed(2),
    round2(h.igst).toFixed(2),
    round2(h.cgst).toFixed(2),
    round2(h.sgst).toFixed(2)
  ]);

  const netCgst = Math.max(0, round2(totalOutwardCgst - totalItcCgst));
  const netSgst = Math.max(0, round2(totalOutwardSgst - totalItcSgst));
  const netIgst = Math.max(0, round2(totalOutwardIgst - totalItcIgst));

  const gstr3bRows = [
    ["3.1(a) Outward Taxable Supplies", round2(totalOutwardTaxable).toFixed(2), round2(totalOutwardIgst).toFixed(2), round2(totalOutwardCgst).toFixed(2), round2(totalOutwardSgst).toFixed(2)],
    ["4(A)(5) All Other Eligible ITC (Verified Bills)", "—", round2(totalItcIgst).toFixed(2), round2(totalItcCgst).toFixed(2), round2(totalItcSgst).toFixed(2)],
    ["6.1 Estimated Net Cash Tax Payable", "—", netIgst.toFixed(2), netCgst.toFixed(2), netSgst.toFixed(2)]
  ];

  const readmeTxt = [
    `FlowVerse-ERP Consolidated Monthly GST Filing Pack (${cleanMonth})`,
    `================================================================`,
    `Business Name : ${companyProfile.companyName || "FlowVerse Business"}`,
    `GSTIN         : ${companyProfile.gstin || "Not Entered (Add in Business Profile)"}`,
    `State Code    : ${sellerState}`,
    `ATO Category  : ${atoMeta?.label || atoKey}`,
    `e-Invoice Flag: ${atoMeta?.eInvoiceMandatory ? "MANDATORY (>₹5 Cr)" : "Not Mandatory (<₹5 Cr)"}`,
    `30-Day IRP    : ${atoMeta?.irp30DayWindow ? "APPLICABLE (>₹10 Cr)" : "Not Applicable"}`,
    ``,
    `Summary for ${cleanMonth}:`,
    `- Total Outward Taxable Value : Rs ${round2(totalOutwardTaxable).toFixed(2)}`,
    `- Total Outward GST           : Rs ${round2(totalOutwardCgst + totalOutwardSgst + totalOutwardIgst).toFixed(2)} (CGST ${round2(totalOutwardCgst).toFixed(2)} / SGST ${round2(totalOutwardSgst).toFixed(2)} / IGST ${round2(totalOutwardIgst).toFixed(2)})`,
    `- Eligible Subscription ITC   : Rs ${round2(totalItcCgst + totalItcSgst + totalItcIgst).toFixed(2)} (${itcInvCount} invoice(s))`,
    `- B2B Invoices                : ${b2bRows.length}`,
    `- B2CS State/Rate Buckets     : ${b2csRows.length}`,
    `- HSN/SAC Summaries           : ${hsnRows.length}`,
    `- Source App Breakdown        : ${Object.keys(sourceCounts).length ? Object.entries(sourceCounts).map(([k, v]) => `${k}=${v}`).join(", ") : "No outward records yet for this month"}`,
    ``,
    `CA / GST Practitioner Notes (हिंदी & English):`,
    `1. Import GSTR1_B2B.csv, GSTR1_B2CS.csv & GSTR1_HSN.csv into GSTN Offline Tool / Tally / ClearTax.`,
    `2. Verify GSTR3B_Summary.csv against IMS_2026_Checklist.csv (GSTR-2B IMS Actions) before filing.`,
    `3. यह फ़ाइल आपके सभी एक्टिव FlowVerse-ERP ऐप्स का एकीकृत GST पैक है — फ़ाइल करने से पहले अपने CA से मिलान करें।`
  ].join("\r\n") + "\r\n";

  const zipEntries = [
    {
      name: `GSTR1_B2B_${cleanMonth}.csv`,
      content: rowsToCsv(
        ["GSTIN of Recipient", "Receiver Name", "Invoice Number", "Invoice Date", "Invoice Value", "Place Of Supply", "Reverse Charge", "Invoice Type", "Rate", "Taxable Value", "CGST", "SGST", "IGST", "Source App"],
        b2bRows
      )
    },
    {
      name: `GSTR1_B2CS_${cleanMonth}.csv`,
      content: rowsToCsv(["Type", "Place Of Supply", "Rate", "Taxable Value", "CGST", "SGST", "IGST", "Invoice Count"], b2csRows)
    },
    {
      name: `GSTR1_HSN_${cleanMonth}.csv`,
      content: rowsToCsv(["HSN/SAC", "UQC", "Total Quantity", "Total Value", "Taxable Value", "Integrated Tax", "Central Tax", "State/UT Tax"], hsnRows)
    },
    {
      name: `GSTR3B_Summary_${cleanMonth}.csv`,
      content: rowsToCsv(["GSTR-3B Section", "Taxable Value", "IGST", "CGST", "SGST"], gstr3bRows)
    },
    {
      name: `IMS_2026_Checklist_${cleanMonth}.csv`,
      content: rowsToCsv(["Direction", "Counterparty GSTIN", "Counterparty Name", "Invoice No", "Invoice Date", "Taxable Value", "Total GST", "Invoice Value", "Suggested IMS Action", "Source"], imsRows)
    },
    {
      name: `README_CA_FILING_NOTES_${cleanMonth}.txt`,
      content: readmeTxt
    }
  ];

  const zipBytes = buildUncompressedZipBytes(zipEntries);
  return {
    monthStr: cleanMonth,
    fileName: `FlowVerse-GST-Filing-Pack-${cleanMonth}.zip`,
    zipBytes,
    entries: zipEntries,
    summary: {
      totalOutwardTaxable: round2(totalOutwardTaxable),
      totalOutwardGst: round2(totalOutwardCgst + totalOutwardSgst + totalOutwardIgst),
      totalOutwardGross: round2(totalOutwardGross),
      totalItcGst: round2(totalItcCgst + totalItcSgst + totalItcIgst),
      netPayableGst: round2(netCgst + netSgst + netIgst),
      b2bCount: b2bRows.length,
      b2csBuckets: b2csRows.length,
      hsnCount: hsnRows.length,
      imsCount: imsRows.length,
      totalRecords: Object.values(sourceCounts).reduce((a, b) => a + b, 0),
      sourceCounts
    }
  };
}

function normalizeDateIso(val) {
  if (!val) return "";
  if (typeof val === "string") return val.slice(0, 10);
  if (typeof val?.toDate === "function") {
    const d = val.toDate();
    return new Date(d.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
  }
  return "";
}

export async function collectWorkspaceGstRecordsForMonth({ db, workspaceUid, monthStr, enabledApps = [] }) {
  const appSalesRecords = [];
  let subscriptionInvoices = [];
  if (!db || !workspaceUid) return { appSalesRecords, subscriptionInvoices };

  const apps = new Set(Array.isArray(enabledApps) ? enabledApps : []);
  const jobs = [];

  // 1. FlowVerse GST Subscription Invoices (Eligible ITC)
  jobs.push(
    getDocs(query(collection(db, "flowverse_invoices"), where("workspaceUid", "==", workspaceUid)))
      .then((snap) => {
        subscriptionInvoices = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
      .catch(() => {})
  );

  // 2. DistributionFlow / RetailFlow (`tenants/{wsUid}/invoices`)
  if (apps.has("distribution") || apps.has("retail")) {
    jobs.push(
      getDocs(collection(db, "tenants", workspaceUid, "invoices"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            if (String(x.status || "").toUpperCase() === "CANCELLED") return;
            appSalesRecords.push({
              id: d.id,
              sourceApp: x.channel === "RETAIL" || x.source === "RETAILFLOW" ? "RetailFlow POS" : "DistributionFlow-ERP",
              invoiceNo: x.invoiceNumber || x.invoiceNo || d.id,
              dateIso: normalizeDateIso(x.date || x.invoiceDate || x.createdAt),
              partyName: x.retailerName || x.customerName || "Customer",
              partyGstin: x.retailerGstin || x.customerGstin || "",
              taxableInr: Number(x.taxableAmount ?? x.subtotal ?? 0),
              cgstInr: x.cgstAmount != null ? Number(x.cgstAmount) : undefined,
              sgstInr: x.sgstAmount != null ? Number(x.sgstAmount) : undefined,
              igstInr: x.igstAmount != null ? Number(x.igstAmount) : undefined,
              grandTotalInr: Number(x.grandTotal ?? x.totalAmount ?? 0),
              gstRate: Number(x.gstRate ?? 18),
              hsnCode: x.hsnCode || "9999",
              paymentMode: String(x.paymentMode || x.payMode || x.paymentMethod || "").trim()
            });
          });
        })
        .catch(() => {})
    );
  }

  // 3. StockFlow-ERP (`sf_orgs/{wsUid}/transactions`)
  if (apps.has("stock")) {
    jobs.push(
      getDocs(collection(db, "sf_orgs", workspaceUid, "transactions"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            const typ = String(x.txnType || x.type || "").toUpperCase();
            if (!typ.includes("SALE") && !typ.includes("BILL")) return;
            if (String(x.status || "").toUpperCase() === "VOIDED") return;
            appSalesRecords.push({
              id: d.id,
              sourceApp: "StockFlow-ERP",
              invoiceNo: x.docNo || x.invoiceNo || d.id,
              dateIso: normalizeDateIso(x.dateStr || x.date || x.createdAt),
              partyName: x.partyName || "Customer",
              partyGstin: x.partyGstin || x.gstin || "",
              taxableInr: Number(x.taxableInr ?? x.subtotal ?? x.amount ?? 0),
              totalGstInr: Number(x.totalGstInr ?? x.gstAmount ?? 0),
              grandTotalInr: Number(x.grandTotal ?? x.total ?? x.amount ?? 0),
              gstRate: Number(x.gstRate ?? 18),
              hsnCode: x.hsnCode || "9999",
              paymentMode: String(x.paymentMode || x.payMode || x.paymentMethod || "").trim()
            });
          });
        })
        .catch(() => {})
    );
  }

  // 4. BuildFlow-ERP (`bf_orgs/{wsUid}/ra_bills`)
  if (apps.has("build")) {
    jobs.push(
      getDocs(collection(db, "bf_orgs", workspaceUid, "ra_bills"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            appSalesRecords.push({
              id: d.id,
              sourceApp: "BuildFlow-ERP",
              invoiceNo: x.billNo || x.raNo || d.id,
              dateIso: normalizeDateIso(x.dateStr || x.billDate || x.createdAt),
              partyName: x.clientName || x.projectName || "Project Client",
              partyGstin: x.clientGstin || "",
              taxableInr: Number(x.taxableInr ?? x.netAmount ?? x.amount ?? 0),
              totalGstInr: Number(x.gstAmount ?? 0),
              grandTotalInr: Number(x.grandTotal ?? x.amount ?? 0),
              gstRate: Number(x.gstRate ?? 18),
              hsnCode: "9954",
              paymentMode: String(x.paymentMode || x.payMode || "NEFT").trim()
            });
          });
        })
        .catch(() => {})
    );
  }

  // 5. RestaurantFlow (`rf_restaurants/{wsUid}/orders` & `bills`)
  if (apps.has("restaurant")) {
    jobs.push(
      getDocs(collection(db, "rf_restaurants", workspaceUid, "orders"))
        .then((snap) => {
          snap.docs.forEach((d) => {
            const x = d.data() || {};
            const st = String(x.status || "").toLowerCase();
            if (st === "cancelled" || st === "rejected") return;
            appSalesRecords.push({
              id: d.id,
              sourceApp: "RestaurantFlow",
              invoiceNo: x.orderNo || x.billNo || d.id.slice(0, 10),
              dateIso: normalizeDateIso(x.dateStr || x.createdAt),
              partyName: x.customerName || `Table ${x.table || "Dine-In"}`,
              partyGstin: x.customerGstin || "",
              taxableInr: Number(x.subtotal ?? x.taxable ?? x.total ?? 0),
              totalGstInr: Number(x.tax ?? x.gst ?? 0),
              grandTotalInr: Number(x.grandTotal ?? x.total ?? 0),
              gstRate: Number(x.gstRate ?? 5),
              hsnCode: "996331",
              paymentMode: String(x.paymentMode || x.payMode || x.paymentMethod || "").trim()
            });
          });
        })
        .catch(() => {})
    );
  }

  await Promise.all(jobs);
  return { appSalesRecords, subscriptionInvoices, monthStr };
}
