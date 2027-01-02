// FlowVerse RetailFlow Zero-CDN Android Barcode Scanner (Camera BarcodeDetector + USB/BT Wedge) & Thermal Print Engine (v29.0.0)
import { escapeHtml, formatInr } from "/firebase-config.js";
import { generateQrSvg } from "/restaurant/qr-svg.js";
import { buildUpiUri } from "/restaurant/thermal-print.js";

/**
 * Crisp Web Audio POS scanner beep (zero external MP3 files!).
 */
export function playScanBeep(ok = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? "sine" : "sawtooth";
    osc.frequency.value = ok ? 1480 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.09 : 0.22));
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // ignore audio autoplay restriction
  }
}

/**
 * Android Chrome Native Camera Barcode Scanner (supports EAN-13, EAN-8, UPC-A, Code-128, Code-39, QR).
 * Gracefully reports unsupported browsers so cashier can use USB/BT Hardware Wedge or manual scan input!
 */
export function createAndroidCameraScanner({ videoEl, onDetect, onError }) {
  let stream = null;
  let running = false;
  let lastCode = "";
  let lastTime = 0;

  async function start() {
    if (running) return { ok: true, mode: "ALREADY_RUNNING" };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = "Camera API unavailable on this browser. Use a USB/Bluetooth barcode scanner or type/paste barcode.";
      onError?.(msg);
      return { ok: false, error: msg };
    }
    const hasNativeDetector = typeof window.BarcodeDetector === "function";
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      if (videoEl) {
        videoEl.srcObject = stream;
        await videoEl.play();
      }
      running = true;

      if (!hasNativeDetector) {
        onError?.("Camera opened, but this browser lacks native BarcodeDetector. Use Chrome on Android (v88+) or plug in a USB/Bluetooth barcode scanner.");
        return { ok: true, mode: "CAMERA_PREVIEW_ONLY" };
      }

      const detector = new window.BarcodeDetector({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"]
      });

      const scanLoop = async () => {
        if (!running || !videoEl) return;
        try {
          if (videoEl.readyState >= 2) {
            const codes = await detector.detect(videoEl);
            if (codes && codes.length > 0) {
              const raw = String(codes[0].rawValue || "").trim();
              const now = Date.now();
              if (raw && (raw !== lastCode || now - lastTime > 1400)) {
                lastCode = raw;
                lastTime = now;
                playScanBeep(true);
                onDetect?.(raw, codes[0].format || "barcode");
              }
            }
          }
        } catch {
          // continue scanning
        }
        if (running) requestAnimationFrame(scanLoop);
      };
      requestAnimationFrame(scanLoop);
      return { ok: true, mode: "ANDROID_BARCODE_DETECTOR" };
    } catch (err) {
      const msg = err?.name === "NotAllowedError"
        ? "Camera permission denied. Allow camera access in Chrome site settings or use USB/Bluetooth barcode wedge."
        : `Camera error: ${err?.message || err}`;
      onError?.(msg);
      return { ok: false, error: msg };
    }
  }

  function stop() {
    running = false;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (videoEl) videoEl.srcObject = null;
  }

  return { start, stop, isRunning: () => running };
}

/**
 * Android-First Retail Thermal GST Receipt Printer (58mm/80mm hidden iframe + RawBT Bluetooth ESC/POS!).
 */
export function buildRetailEscPosRawBtUri(bill, storeCfg, paperWidth = "58mm") {
  const cols = paperWidth === "58mm" ? 32 : 48;
  const sep = "-".repeat(cols);
  const center = (s) => {
    const clean = String(s || "").trim().slice(0, cols);
    return " ".repeat(Math.max(0, Math.floor((cols - clean.length) / 2))) + clean;
  };
  const lr = (l, r) => {
    const L = String(l || "");
    const R = String(r || "");
    return (L.slice(0, Math.max(1, cols - R.length - 1)) + " ".repeat(Math.max(1, cols - L.length - R.length)) + R).slice(0, cols);
  };
  const out = [
    center(storeCfg.name || "FLOWVERSE RETAIL"),
    storeCfg.address ? center(storeCfg.address) : "",
    storeCfg.gstin ? center(`GSTIN: ${storeCfg.gstin}`) : "",
    sep,
    lr(`Bill: ${bill.billNo}`, bill.dateStr || ""),
    lr(`Store: ${bill.storeId || "MAIN"}`, bill.paymentMode || "CASH"),
    bill.customerName ? `Cust: ${bill.customerName} ${bill.customerPhone || ""}` : "",
    sep,
    lr("ITEM x QTY", "AMT"),
    sep,
    ...(bill.lines || []).map((l) => lr(`${l.name} x${l.qty}${l.freeQty ? `+${l.freeQty}F` : ""}`, `Rs.${Math.round(l.lineTotalInr || 0)}`)),
    sep,
    lr("Taxable", `Rs.${Number(bill.taxableInr || 0).toFixed(2)}`),
    bill.totalGstInr > 0 ? lr("Total GST", `Rs.${Number(bill.totalGstInr || 0).toFixed(2)}`) : "",
    bill.totalDiscountInr > 0 ? lr("Total Savings", `-Rs.${Number(bill.totalDiscountInr || 0).toFixed(2)}`) : "",
    sep,
    lr("GRAND TOTAL", `Rs.${Math.round(bill.grandTotal || 0)}`),
    bill.splitNote ? bill.splitNote.slice(0, cols) : "",
    bill.changeDueInr > 0 ? lr("Change Returned", `Rs.${bill.changeDueInr}`) : "",
    bill.loyaltyPointsEarned > 0 ? center(`Earned ${bill.loyaltyPointsEarned} Loyalty Pts!`) : "",
    sep,
    center(storeCfg.footer || "Thank you for shopping with us!"),
    "\n\n\n"
  ].filter(Boolean).join("\n");

  const raw = "\x1B\x40" + out + "\x1D\x56\x42\x00";
  const b64 = typeof btoa === "function" ? btoa(unescape(encodeURIComponent(raw))) : Buffer.from(raw, "utf-8").toString("base64");
  return `rawbt:base64,${b64}`;
}

export function printRetailThermalReceipt(bill, storeCfg, paperWidth = "58mm", useRawBt = false) {
  if (useRawBt) {
    window.location.href = buildRetailEscPosRawBtUri(bill, storeCfg, paperWidth);
    return { ok: true, mode: "RAWBT_BLUETOOTH_ESCPOS" };
  }
  const is58 = paperWidth === "58mm";
  const upiUri = storeCfg.upiId ? buildUpiUri(storeCfg.upiId, storeCfg.name || "Retail Store", bill.grandTotal, `Bill ${bill.billNo}`) : "";
  const qrHtml = upiUri ? `<div style="text-align:center;margin-top:6px;">${generateQrSvg(upiUri, is58 ? 110 : 130)}<div style="font-size:10px;">Scan UPI: ${escapeHtml(storeCfg.upiId)}</div></div>` : "";
  const rows = (bill.lines || []).map((l) => `<tr><td style="padding:3px 0;">${escapeHtml(l.name)}${l.freeQty ? ` (+${l.freeQty} FREE)` : ""}<br/><span style="font-size:9px;color:#475569;">${escapeHtml(l.sku)} · GST ${l.gstRate}%</span></td><td style="text-align:center;">${l.qty}</td><td style="text-align:right;">${formatInr(l.lineTotalInr)}</td></tr>`).join("");

  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><title>Receipt ${escapeHtml(bill.billNo)}</title><style>@page{margin:2mm;size:${is58 ? "58mm auto" : "80mm auto"};}body{font-family:ui-monospace,Consolas,monospace;font-size:${is58 ? "11px" : "12px"};width:${is58 ? "56mm" : "76mm"};margin:4px auto;color:#000;}.c{text-align:center;}.ln{border-top:1px dashed #000;margin:5px 0;}table{width:100%;border-collapse:collapse;}.r{display:flex;justify-content:space-between;margin:2px 0;}.g{font-size:14px;font-weight:800;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:4px 0;margin:5px 0;}</style></head><body>
    <div class="c"><div style="font-size:14px;font-weight:800;">${escapeHtml(storeCfg.name || "FlowVerse Retail")}</div>${storeCfg.address ? `<div style="font-size:10px;">${escapeHtml(storeCfg.address)}</div>` : ""}${storeCfg.gstin ? `<div style="font-size:10px;font-weight:700;">GSTIN: ${escapeHtml(storeCfg.gstin)}</div>` : ""}</div>
    <div class="ln"></div>
    <div class="r"><span>Bill: <strong>${escapeHtml(bill.billNo)}</strong></span><span>${escapeHtml(bill.dateStr || "")}</span></div>
    <div class="r"><span>Store: ${escapeHtml(bill.storeId || "MAIN")}</span><span>${escapeHtml(bill.paymentMode || "CASH")}</span></div>
    ${bill.customerName ? `<div>Customer: ${escapeHtml(bill.customerName)} ${bill.customerPhone ? "(" + escapeHtml(bill.customerPhone) + ")" : ""}</div>` : ""}
    ${bill.customerGstin ? `<div>Customer GSTIN: <strong>${escapeHtml(bill.customerGstin)}</strong></div>` : ""}
    <div class="ln"></div>
    <table><thead><tr><th style="text-align:left;">Item</th><th>Qty</th><th style="text-align:right;">Amt</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="ln"></div>
    <div class="r"><span>Taxable Value</span><span>${formatInr(bill.taxableInr)}</span></div>
    ${bill.isInterState ? `<div class="r"><span>IGST</span><span>${formatInr(bill.igstInr)}</span></div>` : `<div class="r"><span>CGST + SGST</span><span>${formatInr((bill.cgstInr || 0) + (bill.sgstInr || 0))}</span></div>`}
    ${bill.totalDiscountInr > 0 ? `<div class="r"><span>Total Savings</span><span>- ${formatInr(bill.totalDiscountInr)}</span></div>` : ""}
    <div class="r g"><span>GRAND TOTAL</span><span>${formatInr(bill.grandTotal)}</span></div>
    ${bill.splitNote ? `<div style="font-size:10px;">Split: ${escapeHtml(bill.splitNote)}</div>` : ""}
    ${bill.changeDueInr > 0 ? `<div class="r"><span>Change Returned</span><span>${formatInr(bill.changeDueInr)}</span></div>` : ""}
    ${qrHtml}
    <div class="ln"></div>
    <div class="c" style="font-size:10px;"><div>${escapeHtml(storeCfg.footer || "Thank you for shopping with us!")}</div><div>Powered by FlowVerse-ERP</div></div>
  </body></html>`;

  try {
    const prev = document.getElementById("rt-hidden-print-frame");
    if (prev) prev.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "rt-hidden-print-frame";
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);
    const idoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (idoc && iframe.contentWindow) {
      idoc.open();
      idoc.write(html);
      idoc.close();
      setTimeout(() => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } catch {}
      }, 240);
      return { ok: true, mode: "ANDROID_IFRAME_PRINT" };
    }
  } catch {}
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = `retail-bill-${(bill.billNo || "pos").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(u);
  return { ok: true, mode: "HTML_DOWNLOAD_FALLBACK" };
}
