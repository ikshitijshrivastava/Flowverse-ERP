// FlowVerse RestaurantFlow Android-First Thermal 58mm/80mm GST Printer, ESC/POS RawBT & Table QR Engine (v25.0.0)
// Supports 3 reliable Android print modes:
//   1. In-page hidden iframe print (works cleanly on Android Chrome & Lenovo Tab P12 — zero popup blockers!)
//   2. Genuine ESC/POS binary bytes via Android RawBT Bluetooth Intent (`rawbt:base64,...`) for ₹1,500 Bluetooth printers!
//   3. Downloadable HTML receipt + WhatsApp share fallback
import { escapeHtml, formatInr } from "/firebase-config.js";
import { generateQrSvg } from "/restaurant/qr-svg.js";

/**
 * Pure ESC/POS thermal receipt builder (32 columns for 58mm, 48 columns for 80mm).
 * Unit-tested in Node 24 & encoded to base64 for Android Bluetooth RawBT printers.
 */
export function buildEscPosReceiptText(bill, settings, paperWidth = "80mm") {
  const cols = paperWidth === "58mm" ? 32 : 48;
  const line = "-".repeat(cols);
  const center = (s) => {
    const clean = String(s || "").trim().slice(0, cols);
    const pad = Math.max(0, Math.floor((cols - clean.length) / 2));
    return " ".repeat(pad) + clean;
  };
  const lr = (left, right) => {
    const l = String(left || "");
    const r = String(right || "");
    const space = Math.max(1, cols - l.length - r.length);
    return (l.slice(0, Math.max(1, cols - r.length - 1)) + " ".repeat(space) + r).slice(0, cols);
  };

  const out = [];
  out.push(center(settings.name || "FLOWVERSE RESTAURANT"));
  if (settings.address) out.push(center(settings.address));
  if (settings.phone) out.push(center(`Ph: ${settings.phone}`));
  if (settings.gstin) out.push(center(`GSTIN: ${settings.gstin}`));
  if (settings.fssai) out.push(center(`FSSAI: ${settings.fssai}`));
  out.push(line);
  out.push(lr(`Bill: ${bill.billNo || ""}`, bill.orderType || "DINE_IN"));
  out.push(lr(`Tbl: ${bill.tableLabel || "Counter"}`, bill.dateStr || ""));
  if (bill.customerName) out.push(`Guest: ${bill.customerName}`);
  if (bill.customerGstin) out.push(`Cust GSTIN: ${bill.customerGstin}`);
  out.push(line);
  out.push(lr("ITEM x QTY", "AMT"));
  out.push(line);
  for (const it of bill.items || []) {
    const amt = `Rs.${Math.round(Number(it.price || 0) * Number(it.qty || 1))}`;
    out.push(lr(`${it.name} x${it.qty}`, amt));
  }
  out.push(line);
  out.push(lr("Subtotal", `Rs.${Number(bill.subtotal || 0).toFixed(2)}`));
  if (Number(bill.discountAmt || 0) > 0) out.push(lr("Discount", `-Rs.${Number(bill.discountAmt).toFixed(2)}`));
  if (Number(bill.packagingCharge || 0) > 0) out.push(lr("Packaging", `Rs.${Number(bill.packagingCharge).toFixed(2)}`));
  if (Number(bill.gstRate || 0) > 0) {
    if (bill.isInterState) {
      out.push(lr(`IGST (${bill.gstRate}%)`, `Rs.${Number(bill.igst || 0).toFixed(2)}`));
    } else {
      out.push(lr(`CGST (${bill.gstRate / 2}%)`, `Rs.${Number(bill.cgst || 0).toFixed(2)}`));
      out.push(lr(`SGST (${bill.gstRate / 2}%)`, `Rs.${Number(bill.sgst || 0).toFixed(2)}`));
    }
  }
  if (Number(bill.roundOff || 0) !== 0) out.push(lr("Round Off", `${Number(bill.roundOff) > 0 ? "+" : ""}${Number(bill.roundOff).toFixed(2)}`));
  out.push(line);
  out.push(lr("GRAND TOTAL", `Rs.${Math.round(Number(bill.grandTotal || 0))}`));
  out.push(lr("Paid Via", `${bill.paymentMode || "CASH"}`));
  if (bill.splitNote) out.push(bill.splitNote.slice(0, cols));
  if (settings.upiId) out.push(center(`UPI: ${settings.upiId}`));
  out.push(line);
  out.push(center(settings.footer || "Thank you! Visit again."));
  out.push("\n\n\n");
  return out.join("\n");
}

export function buildEscPosRawBtUri(bill, settings, paperWidth = "80mm") {
  // ESC @ (init printer) + text + GS V 66 0 (partial cut)
  const text = buildEscPosReceiptText(bill, settings, paperWidth);
  const escInit = "\x1B\x40";
  const escCut = "\x1D\x56\x42\x00";
  const rawStr = escInit + text + escCut;
  let b64 = "";
  if (typeof btoa === "function") {
    b64 = btoa(unescape(encodeURIComponent(rawStr)));
  } else if (typeof Buffer !== "undefined") {
    b64 = Buffer.from(rawStr, "utf-8").toString("base64");
  }
  return `rawbt:base64,${b64}`;
}

/**
 * Android-first hidden iframe printer (avoids Chrome Android popup blockers cleanly!).
 * Falls back to popup or HTML file download if iframe printing is unavailable.
 */
function printHtmlAndroidFriendly(html, fallbackFileName) {
  try {
    const prev = document.getElementById("rf-hidden-print-frame");
    if (prev) prev.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "rf-hidden-print-frame";
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);
    const idoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (idoc && iframe.contentWindow) {
      idoc.open();
      idoc.write(html);
      idoc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch {
          fallbackDownloadHtml(html, fallbackFileName);
        }
      }, 260);
      return { ok: true, mode: "ANDROID_IFRAME_PRINT" };
    }
  } catch {
    // fall through
  }
  const w = window.open("", "_blank", "noopener,noreferrer");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    return { ok: true, mode: "POPUP_PRINT" };
  }
  fallbackDownloadHtml(html, fallbackFileName);
  return { ok: true, mode: "HTML_DOWNLOAD_FALLBACK" };
}

function fallbackDownloadHtml(html, fileName) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "restaurantflow-print.html";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildUpiUri(upiId, payeeName, amountInr, note) {
  const pa = String(upiId || "").trim();
  if (!pa) return "";
  const pn = encodeURIComponent(String(payeeName || "Restaurant").slice(0, 40));
  const am = Number(amountInr || 0).toFixed(2);
  const tn = encodeURIComponent(String(note || "Restaurant Bill").slice(0, 40));
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function printThermalGstBill(bill, settings, paperWidth = "80mm", useRawBt = false) {
  if (useRawBt) {
    const uri = buildEscPosRawBtUri(bill, settings, paperWidth);
    window.location.href = uri;
    return { ok: true, mode: "RAWBT_BLUETOOTH_ESCPOS" };
  }

  const is58 = paperWidth === "58mm";
  const widthCss = is58 ? "56mm" : "76mm";
  const fontPx = is58 ? "11px" : "12px";
  const upiUri = settings.upiId
    ? buildUpiUri(settings.upiId, settings.name || "Restaurant", bill.grandTotal, `Bill ${bill.billNo}`)
    : "";
  const qrHtml = upiUri
    ? `<div style="text-align:center;margin-top:8px;">
         <div>${generateQrSvg(upiUri, is58 ? 115 : 135)}</div>
         <div style="font-size:10px;margin-top:2px;">Scan &amp; Pay via UPI: ${escapeHtml(settings.upiId)}</div>
       </div>`
    : "";

  const rows = (bill.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:3px 0;text-align:left;">${escapeHtml(it.name)}${it.note ? `<br/><span style="font-size:10px;color:#475569;">(${escapeHtml(it.note)})</span>` : ""}</td>
        <td style="padding:3px 4px;text-align:center;">${Number(it.qty || 1)}</td>
        <td style="padding:3px 0;text-align:right;">${formatInr(Number(it.price || 0) * Number(it.qty || 1))}</td>
      </tr>`
    )
    .join("");

  const taxLines = Number(bill.gstRate || 0) > 0
    ? bill.isInterState
      ? `<div class="tot-row"><span>IGST (${Number(bill.gstRate)}%)</span><span>${formatInr(bill.igst)}</span></div>`
      : `<div class="tot-row"><span>CGST (${Number(bill.gstRate) / 2}%)</span><span>${formatInr(bill.cgst)}</span></div>
         <div class="tot-row"><span>SGST (${Number(bill.gstRate) / 2}%)</span><span>${formatInr(bill.sgst)}</span></div>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>GST Bill ${escapeHtml(bill.billNo)}</title>
  <style>
    @page { margin: 2mm; size: ${is58 ? "58mm auto" : "80mm auto"}; }
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: ${fontPx}; color: #000; margin: 6px auto; width: ${widthCss}; }
    .c { text-align: center; }
    .line { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px dashed #000; padding: 3px 0; font-size: 10px; text-transform: uppercase; }
    .tot-row { display: flex; justify-content: space-between; margin: 2px 0; }
    .grand { font-size: ${is58 ? "14px" : "15px"}; font-weight: 800; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 4px 0; margin: 5px 0; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="c">
    <div style="font-size:${is58 ? "14px" : "16px"};font-weight:800;">${escapeHtml(settings.name || "FlowVerse Restaurant")}</div>
    ${settings.address ? `<div style="font-size:10px;">${escapeHtml(settings.address)}</div>` : ""}
    ${settings.phone ? `<div style="font-size:10px;">Ph: ${escapeHtml(settings.phone)}</div>` : ""}
    ${settings.gstin ? `<div style="font-size:10px;font-weight:700;">GSTIN: ${escapeHtml(settings.gstin)} · SAC ${escapeHtml(settings.sacCode || "996331")}</div>` : ""}
    ${settings.fssai ? `<div style="font-size:10px;">FSSAI: ${escapeHtml(settings.fssai)}</div>` : ""}
  </div>
  <div class="line"></div>
  <div style="font-size:11px;">
    <div class="tot-row"><span>Bill: <strong>${escapeHtml(bill.billNo)}</strong></span><span>${escapeHtml(bill.orderType || "DINE_IN")}</span></div>
    <div class="tot-row"><span>Table/Ref: <strong>${escapeHtml(bill.tableLabel || "Counter")}</strong></span><span>${escapeHtml(bill.dateStr || "")}</span></div>
    ${bill.customerName ? `<div>Guest: ${escapeHtml(bill.customerName)} ${bill.customerPhone ? "(" + escapeHtml(bill.customerPhone) + ")" : ""}</div>` : ""}
    ${bill.customerGstin ? `<div>Customer GSTIN: <strong>${escapeHtml(bill.customerGstin)}</strong></div>` : ""}
  </div>
  <div class="line"></div>
  <table>
    <thead><tr><th style="text-align:left;">Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Amt</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="line"></div>
  <div class="tot-row"><span>Subtotal</span><span>${formatInr(bill.subtotal)}</span></div>
  ${Number(bill.discountAmt || 0) > 0 ? `<div class="tot-row"><span>Discount</span><span>- ${formatInr(bill.discountAmt)}</span></div>` : ""}
  ${Number(bill.packagingCharge || 0) > 0 ? `<div class="tot-row"><span>Packaging</span><span>${formatInr(bill.packagingCharge)}</span></div>` : ""}
  ${taxLines}
  ${Number(bill.roundOff || 0) !== 0 ? `<div class="tot-row"><span>Round-Off</span><span>${Number(bill.roundOff) > 0 ? "+" : ""}${Number(bill.roundOff).toFixed(2)}</span></div>` : ""}
  <div class="tot-row grand"><span>GRAND TOTAL</span><span>${formatInr(bill.grandTotal)}</span></div>
  <div class="tot-row" style="font-size:11px;"><span>Paid Via</span><strong>${escapeHtml(bill.paymentMode || "CASH")}${bill.splitNote ? " (" + escapeHtml(bill.splitNote) + ")" : ""}</strong></div>
  ${Number(bill.refundedAmountInr || 0) > 0 ? `<div class="tot-row" style="font-size:11px;font-weight:800;"><span>Refunded</span><span>- ${formatInr(bill.refundedAmountInr)}</span></div>` : ""}
  ${qrHtml}
  <div class="line"></div>
  <div class="c" style="font-size:10px;">
    <div>${escapeHtml(settings.footer || "Thank you for dining with us! Visit again.")}</div>
    <div style="margin-top:3px;">Powered by FlowVerse-ERP</div>
  </div>
</body>
</html>`;

  return printHtmlAndroidFriendly(html, `bill-${(bill.billNo || "gst").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`);
}

export function printThermalKot(kot, settings, paperWidth = "80mm") {
  const is58 = paperWidth === "58mm";
  const widthCss = is58 ? "56mm" : "76mm";
  const rows = (kot.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:4px 0;font-weight:700;font-size:${is58 ? "12px" : "13px"};">${escapeHtml(it.name)}${it.note ? `<div style="font-size:11px;font-weight:800;">★ ${escapeHtml(it.note)}</div>` : ""}</td>
        <td style="padding:4px 0;text-align:right;font-weight:800;font-size:15px;">× ${Number(it.qty || 1)}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>KOT ${escapeHtml(kot.kotNo)}</title>
  <style>
    @page { margin: 2mm; size: ${is58 ? "58mm auto" : "80mm auto"}; }
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #000; margin: 6px auto; width: ${widthCss}; }
    .c { text-align: center; }
    .line { border-top: 2px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="c">
    <div style="font-size:15px;font-weight:800;">*** KITCHEN ORDER TICKET ***</div>
    <div style="font-size:12px;">${escapeHtml(settings.name || "Restaurant")}</div>
  </div>
  <div class="line"></div>
  <div style="font-size:13px;font-weight:800;">
    <div>KOT: ${escapeHtml(kot.kotNo)} · ${escapeHtml(kot.orderType || "DINE_IN")}</div>
    <div>TABLE: ${escapeHtml(kot.tableLabel || "Counter")} · ${escapeHtml(kot.station || "Main Kitchen")}</div>
    <div style="font-size:11px;font-weight:600;">Time: ${escapeHtml(kot.timeStr || "")} · Source: ${escapeHtml(kot.source || "POS")}</div>
  </div>
  <div class="line"></div>
  <table><tbody>${rows}</tbody></table>
  <div class="line"></div>
  <div class="c" style="font-size:11px;">Total Qty: ${(kot.items || []).reduce((s, i) => s + Number(i.qty || 1), 0)}</div>
</body>
</html>`;

  return printHtmlAndroidFriendly(html, `kot-${(kot.kotNo || "kitchen").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`);
}

export function printTableQrTentCards(tables, settings, qrUrlBuilder) {
  const cards = (tables || [])
    .map((t) => {
      const url = qrUrlBuilder(t);
      return `
        <div class="qr-card">
          <div class="rest-name">${escapeHtml(settings.name || "FlowVerse Restaurant")}</div>
          <div class="tbl-pill">TABLE ${escapeHtml(t.code)}</div>
          <div class="qr-box">${generateQrSvg(url, 175)}</div>
          <div class="cta">📱 Scan With Phone Camera to Order</div>
          <div class="sub">No app download · Secure Table-Locked QR</div>
          ${settings.fssai ? `<div class="fssai">FSSAI: ${escapeHtml(settings.fssai)}</div>` : ""}
        </div>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Table QR Tent Cards — ${escapeHtml(settings.name || "RestaurantFlow")}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #fff; color: #0f172a; margin: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; }
    .qr-card { background: #fff; border: 2px solid #0f172a; border-radius: 14px; padding: 16px; text-align: center; break-inside: avoid; }
    .rest-name { font-size: 16px; font-weight: 800; margin-bottom: 6px; }
    .tbl-pill { display: inline-block; background: #e11d48; color: #fff; font-weight: 800; font-size: 14px; padding: 4px 14px; border-radius: 999px; margin-bottom: 10px; }
    .qr-box { display: flex; justify-content: center; margin: 6px 0; }
    .cta { font-size: 13px; font-weight: 800; margin-top: 8px; }
    .sub { font-size: 11px; color: #475569; margin-top: 2px; }
    .fssai { font-size: 10px; color: #64748b; margin-top: 6px; }
  </style>
</head>
<body><div class="grid">${cards}</div></body>
</html>`;

  return printHtmlAndroidFriendly(html, "restaurantflow-table-qr-cards.html");
}

export function buildWhatsappBillText(bill, settings) {
  const itemLines = (bill.items || []).map(
    (it) => `• ${it.name} × ${it.qty} = ${formatInr(Number(it.price || 0) * Number(it.qty || 1))}`
  );
  return [
    `*${settings.name || "Restaurant"} — GST Bill ${bill.billNo}*`,
    `Table/Type: ${bill.tableLabel || "Counter"} (${bill.orderType || "DINE_IN"})`,
    ...itemLines,
    `Subtotal: ${formatInr(bill.subtotal)}${Number(bill.discountAmt || 0) > 0 ? ` | Disc: -${formatInr(bill.discountAmt)}` : ""}`,
    Number(bill.gstRate || 0) > 0 ? `GST (${bill.gstRate}%): ${formatInr(Number(bill.cgst || 0) + Number(bill.sgst || 0) + Number(bill.igst || 0))}` : "",
    `*Grand Total: ${formatInr(bill.grandTotal)}* (${bill.paymentMode || "PAID"}${bill.splitNote ? " · " + bill.splitNote : ""})`,
    settings.upiId ? `UPI ID: ${settings.upiId}` : "",
    settings.footer || "Thank you for dining with us!"
  ]
    .filter(Boolean)
    .join("\n");
}
