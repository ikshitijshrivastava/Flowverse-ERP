import React, { useEffect, useRef, useState } from 'react';
import { ScanBarcode, X, Camera, CameraOff } from 'lucide-react';

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

interface ZxingControlsLike {
  stop: () => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

export const BarcodeScannerModal: React.FC<Props> = ({ onDetected, onClose }) => {
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [scannerEngine, setScannerEngine] = useState<'NATIVE' | 'ZXING' | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const zxingControlsRef = useRef<ZxingControlsLike | null>(null);

  const hasCameraApi =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const supportsNativeDetector =
    hasCameraApi && typeof window.BarcodeDetector === 'function';

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (zxingControlsRef.current) {
      try {
        zxingControlsRef.current.stop();
      } catch {
        // ignore stop errors
      }
      zxingControlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setScannerEngine(null);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!hasCameraApi) {
      setCameraError('Camera access is not available on this browser. Use USB/Bluetooth scanner or manual barcode input below.');
      return;
    }

    // Path A: Native Chromium/Android BarcodeDetector
    if (supportsNativeDetector && window.BarcodeDetector) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        streamRef.current = stream;
        setCameraActive(true);
        setScannerEngine('NATIVE');

        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'qr_code']
        });

        const attachAndScan = () => {
          const video = videoRef.current;
          if (!video || !streamRef.current) return;
          if (video.srcObject !== streamRef.current) {
            video.srcObject = streamRef.current;
            void video.play().catch(() => {});
          }
          const tick = async () => {
            if (!videoRef.current || !streamRef.current) return;
            try {
              if (videoRef.current.readyState >= 2) {
                const hits = await detector.detect(videoRef.current);
                const val = hits[0]?.rawValue?.trim();
                if (val) {
                  stopCamera();
                  onDetected(val);
                  return;
                }
              }
            } catch {
              // ignore frame errors
            }
            rafRef.current = requestAnimationFrame(() => void tick());
          };
          rafRef.current = requestAnimationFrame(() => void tick());
        };
        setTimeout(attachAndScan, 80);
        return;
      } catch (err) {
        stopCamera();
        setCameraError(err instanceof Error ? `Camera error: ${err.message}` : 'Camera permission denied.');
        return;
      }
    }

    // Path B: Automatic ZXing-js (@zxing/browser) fallback for iOS Safari / Firefox / older tablets!
    try {
      setCameraActive(true);
      setScannerEngine('ZXING');
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        void reader
          .decodeFromConstraints(
            { video: { facingMode: { ideal: 'environment' } } },
            video,
            (result) => {
              const val = result?.getText()?.trim();
              if (val) {
                stopCamera();
                onDetected(val);
              }
            }
          )
          .then((controls) => {
            zxingControlsRef.current = controls;
          })
          .catch((err: unknown) => {
            stopCamera();
            setCameraError(err instanceof Error ? `ZXing camera fallback error: ${err.message}` : 'Camera could not start.');
          });
      }, 80);
    } catch (err) {
      stopCamera();
      setCameraError(err instanceof Error ? `ZXing fallback failed: ${err.message}` : 'Barcode scanner unavailable.');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    stopCamera();
    onDetected(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Barcode Scanner"
      data-testid="barcode-scanner-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 print:hidden"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Scan Barcode / QR</h3>
              <p className="text-[11px] text-slate-500">
                Camera (BarcodeDetector + ZXing-js) or USB/Bluetooth scanner
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close barcode scanner"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2">
          {cameraActive ? (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" />
              <span className="absolute left-2 top-2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
                {scannerEngine === 'ZXING' ? 'ZXing-js Fallback Active' : 'Native BarcodeDetector Active'}
              </span>
              <button
                type="button"
                onClick={stopCamera}
                className="absolute bottom-2 right-2 flex min-h-[44px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                <CameraOff className="h-4 w-4" /> Stop Camera
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="start-camera-barcode-btn"
              onClick={() => void startCamera()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-extrabold text-white hover:bg-indigo-700"
            >
              <Camera className="h-4 w-4" />
              <span>
                {supportsNativeDetector
                  ? 'Start Camera Scan (Native BarcodeDetector)'
                  : 'Start Camera Scan (ZXing-js Fallback)'}
              </span>
            </button>
          )}

          {cameraError && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              {cameraError}
            </p>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-2 border-t border-slate-100 pt-3">
          <label className="block text-xs font-bold text-slate-700">
            USB / Bluetooth Scanner or Type Barcode
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              data-testid="manual-barcode-input"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan or type EAN / SKU..."
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-base font-mono focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="manual-barcode-submit"
              className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
