import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Camera, CameraOff, CheckCircle2, ClipboardPaste,
  FileCheck2, QrCode, Sparkles, Upload, X
} from 'lucide-react';
import { PrincipalCompany, PurchaseInvoice } from '../types/domain';
import {
  buildSampleEInvoiceQrJwt,
  findDuplicateEInvoiceBill,
  ParsedEInvoiceQr,
  parseIndianEInvoiceQr
} from '../lib/einvoiceQrEngine';
import { formatINR } from '../lib/indianFormat';

interface Props {
  companyGstin?: string;
  principals: PrincipalCompany[];
  existingBills: PurchaseInvoice[];
  onApplyEInvoice: (parsed: ParsedEInvoiceQr) => void;
  onClose: () => void;
}

interface DetectedQrCode {
  rawValue: string;
}

interface ImageBarcodeDetectorLike {
  detect: (source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement) => Promise<DetectedQrCode[]>;
}

async function decodeQrFromCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  // 1. Try native Android Chrome BarcodeDetector first (very fast on dense NIC JWT QRs)
  if (typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function') {
    try {
      const DetectorCtor = window.BarcodeDetector as unknown as new (opts?: { formats?: string[] }) => ImageBarcodeDetectorLike;
      const detector = new DetectorCtor({ formats: ['qr_code'] });
      const codes = await detector.detect(canvas);
      if (codes.length > 0 && codes[0].rawValue) {
        return codes[0].rawValue.trim();
      }
    } catch {
      // Fall through to pure-JS jsQR decoder
    }
  }

  // 2. Fallback: 100% free client-side jsQR decoder (works on every browser & PWA)
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const mod = await import('jsqr');
  const jsQR = mod.default;
  const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'attemptBoth'
  });
  return decoded?.data?.trim() || null;
}

/**
 * Attempts to decode dense NIC e-Invoice QR codes from an uploaded invoice photo or screenshot
 * by scanning the full image and high-probability corners (top-right, top-left, bottom-right).
 */
async function decodeQrFromImageElement(img: HTMLImageElement): Promise<string | null> {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) return null;

  const regions: Array<{ sx: number; sy: number; sw: number; sh: number; maxDim: number }> = [
    // Full image scaled neatly for speed
    { sx: 0, sy: 0, sw: natW, sh: natH, maxDim: 1400 },
    // Top-right quadrant (standard Indian GST e-Invoice QR position)
    { sx: Math.floor(natW * 0.45), sy: 0, sw: Math.ceil(natW * 0.55), sh: Math.ceil(natH * 0.5), maxDim: 1100 },
    // Top-left quadrant
    { sx: 0, sy: 0, sw: Math.ceil(natW * 0.55), sh: Math.ceil(natH * 0.5), maxDim: 1100 },
    // Full image higher resolution for dense 800-char JWT QRs
    { sx: 0, sy: 0, sw: natW, sh: natH, maxDim: 2200 }
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  for (const reg of regions) {
    const scale = Math.min(1, reg.maxDim / Math.max(reg.sw, reg.sh));
    canvas.width = Math.max(1, Math.round(reg.sw * scale));
    canvas.height = Math.max(1, Math.round(reg.sh * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, reg.sx, reg.sy, reg.sw, reg.sh, 0, 0, canvas.width, canvas.height);
    const hit = await decodeQrFromCanvas(canvas);
    if (hit) return hit;
  }
  return null;
}

export const EInvoiceQrScannerModal: React.FC<Props> = ({
  companyGstin,
  principals,
  existingBills,
  onApplyEInvoice,
  onClose
}) => {
  const [rawQrInput, setRawQrInput] = useState<string>('');
  const [parsed, setParsed] = useState<ParsedEInvoiceQr | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleDecodeText = (text: string) => {
    setRawQrInput(text);
    const res = parseIndianEInvoiceQr(text, companyGstin);
    if (!res.ok) {
      setParsed(null);
      setParseError(res.error);
      return;
    }
    setParseError(null);
    setParsed(res.data);
  };

  const startLiveCamera = async () => {
    setParseError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setParseError('Live camera is not available on this browser. Upload a bill photo or paste the QR text below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);

      const offscreen = document.createElement('canvas');
      const scanTick = async () => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        if (video) {
          if (video.srcObject !== stream) {
            video.srcObject = stream;
            void video.play();
          }
          if (video.readyState >= 2 && video.videoWidth > 0) {
            offscreen.width = video.videoWidth;
            offscreen.height = video.videoHeight;
            const ctx = offscreen.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
              const decoded = await decodeQrFromCanvas(offscreen);
              if (decoded) {
                stopCamera();
                handleDecodeText(decoded);
                return;
              }
            }
          }
        }
        timerRef.current = window.setTimeout(() => {
          void scanTick();
        }, 250);
      };

      timerRef.current = window.setTimeout(() => {
        void scanTick();
      }, 250);
    } catch (err: unknown) {
      stopCamera();
      setParseError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Tap "Upload Bill Photo / QR Screenshot" below instead.`
          : 'Camera unavailable. Tap "Upload Bill Photo / QR Screenshot" below instead.'
      );
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCamera();
    setParseError(null);
    setBusyMessage('Reading e-Invoice QR from photo...');

    try {
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = new Image();
        await new Promise<void>((resolveImg, rejectImg) => {
          img.onload = () => resolveImg();
          img.onerror = () => rejectImg(new Error('Could not read the selected image file.'));
          img.src = objectUrl;
        });

        const decoded = await decodeQrFromImageElement(img);
        if (!decoded) {
          setParsed(null);
          setParseError(
            'No readable QR code found in that image. Crop closer to the GST e-Invoice QR square (top-right of the bill) with good lighting, or paste the QR text below.'
          );
          return;
        }
        handleDecodeText(decoded);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to process uploaded image.');
    } finally {
      setBusyMessage(null);
    }
  };

  const matchedSupplier = parsed
    ? principals.find((p) => p.gstin.trim().toUpperCase() === parsed.sellerGstin)
    : undefined;
  const duplicateBill = parsed
    ? findDuplicateEInvoiceBill(existingBills, parsed.irn, parsed.docNo)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-950/70 p-0 sm:items-center sm:p-4 print:hidden"
      onClick={() => { stopCamera(); onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scan GST e-Invoice QR Code"
        data-testid="einvoice-qr-modal"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl space-y-4 text-xs sm:rounded-2xl sm:p-6 safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Upload Purchase via GST e-Invoice QR</h3>
              <p className="text-[11px] text-slate-500">
                Scan the NIC IRP e-Invoice QR with your tablet camera, upload a bill photo/screenshot, or paste QR text.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { stopCamera(); onClose(); }}
            aria-label="Close e-Invoice QR Scanner"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1. Camera + Photo Upload Action Row */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startLiveCamera()}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white hover:bg-indigo-700"
            >
              <Camera className="h-4 w-4" /> Scan Live with Tablet Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 font-bold text-white hover:bg-rose-700"
            >
              <CameraOff className="h-4 w-4" /> Stop Camera
            </button>
          )}

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 font-bold text-indigo-800 hover:bg-indigo-100">
            <Upload className="h-4 w-4" /> Upload Bill Photo / QR Screenshot
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleImageFileSelected(e)}
              className="hidden"
            />
          </label>
        </div>

        {cameraActive && (
          <div className="relative overflow-hidden rounded-xl bg-slate-950">
            <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-36 w-36 rounded-xl border-2 border-emerald-400/90 shadow-lg" />
            </div>
            <p className="bg-slate-900/90 py-1.5 text-center text-[11px] font-medium text-emerald-300">
              Hold the e-Invoice QR square steady inside the green frame...
            </p>
          </div>
        )}

        {busyMessage && (
          <div className="rounded-xl bg-indigo-50 px-3 py-2 font-semibold text-indigo-800">
            {busyMessage}
          </div>
        )}

        {/* 2. Paste Raw QR Text / Try Sample */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1 font-semibold text-slate-700">
              <ClipboardPaste className="h-3.5 w-3.5 text-slate-500" /> Or Paste e-Invoice QR String (JWT / JSON)
            </label>
            <button
              type="button"
              data-testid="load-sample-einvoice-qr-btn"
              onClick={() => handleDecodeText(buildSampleEInvoiceQrJwt({ buyerGstin: companyGstin || undefined }))}
              className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
            >
              <Sparkles className="h-3 w-3 text-indigo-600" /> Load Sample e-Invoice QR
            </button>
          </div>
          <div className="flex gap-2">
            <textarea
              rows={2}
              aria-label="Paste e-Invoice QR payload"
              value={rawQrInput}
              onChange={(e) => setRawQrInput(e.target.value)}
              placeholder="Paste eyJhbGciOiJSUzI1NiJ9... or JSON from any QR reader..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-[11px]"
            />
            <button
              type="button"
              data-testid="decode-einvoice-qr-btn"
              onClick={() => handleDecodeText(rawQrInput)}
              className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white hover:bg-slate-800"
            >
              Decode QR
            </button>
          </div>
        </div>

        {parseError && (
          <div
            data-testid="einvoice-qr-error"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* 3. Decoded e-Invoice Verification Preview */}
        {parsed && (
          <div
            data-testid="einvoice-qr-preview"
            className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-bold text-emerald-900">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                GST e-Invoice QR Decoded ({parsed.formatDetected === 'NIC_SIGNED_JWT' ? 'NIC Signed JWT' : 'JSON'})
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                {formatINR(parsed.totalInvoiceValue)}
              </span>
            </div>

            <div className="grid gap-1.5 sm:grid-cols-2 text-[11px]">
              <p>
                <span className="text-slate-500">Seller GSTIN:</span>{' '}
                <strong className="font-mono text-slate-900">{parsed.sellerGstin}</strong>{' '}
                {parsed.sellerGstinChecksumValid ? (
                  <span className="text-emerald-700 font-bold">✓</span>
                ) : (
                  <span className="text-amber-700 font-bold">(checksum mismatch)</span>
                )}
              </p>
              <p>
                <span className="text-slate-500">Supplier Match:</span>{' '}
                <strong className={matchedSupplier ? 'text-emerald-800' : 'text-indigo-700'}>
                  {matchedSupplier ? matchedSupplier.name : 'New supplier (will pre-fill inline)'}
                </strong>
              </p>
              <p>
                <span className="text-slate-500">Invoice No:</span>{' '}
                <strong className="text-slate-900">{parsed.docNo}</strong> ({parsed.docType})
              </p>
              <p>
                <span className="text-slate-500">Invoice Date:</span>{' '}
                <strong className="text-slate-900">{parsed.docDateIso}</strong>
              </p>
              <p>
                <span className="text-slate-500">Main HSN / Items:</span>{' '}
                <strong className="text-slate-900">{parsed.mainHsnCode || 'N/A'}</strong> ({parsed.itemCount} line(s))
              </p>
              <p>
                <span className="text-slate-500">Buyer GSTIN:</span>{' '}
                <strong className="font-mono text-slate-900">{parsed.buyerGstin || 'N/A'}</strong>
              </p>
            </div>

            {parsed.irn && (
              <p className="truncate rounded-lg bg-white/80 px-2.5 py-1 font-mono text-[10px] text-slate-600">
                IRN: {parsed.irn}
              </p>
            )}

            {parsed.buyerGstinMismatch && (
              <div className="flex items-start gap-1.5 rounded-lg bg-amber-100 p-2 text-[11px] font-semibold text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Buyer GSTIN ({parsed.buyerGstin}) does not match your Company GSTIN ({companyGstin}). Verify before claiming ITC.
                </span>
              </div>
            )}

            {duplicateBill && (
              <div className="flex items-start gap-1.5 rounded-lg bg-rose-100 p-2 text-[11px] font-semibold text-rose-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Duplicate Alert: Bill {duplicateBill.supplierInvoiceNo} ({duplicateBill.invoiceDate}) is already recorded. Saving will require a Duplicate Bill Exception.
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => { stopCamera(); onClose(); }}
                className="rounded-xl bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="apply-einvoice-qr-btn"
                onClick={() => {
                  stopCamera();
                  onApplyEInvoice(parsed);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Apply to Quick Purchase Bill
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
