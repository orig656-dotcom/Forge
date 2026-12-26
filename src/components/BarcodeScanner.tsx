import { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, Keyboard, Loader2, X } from 'lucide-react';
import {
  BARCODE_ERROR_HE,
  createBarcodeDetector,
  isBarcodeDetectorSupported,
  isCameraSupported,
  lookupBarcode,
  type OffProduct,
} from '@/lib/barcode';

type Props = {
  /** Called with the product found (camera scan or manual barcode). The parent fills the entry form. */
  onFound: (product: OffProduct) => void;
  onClose: () => void;
};

/**
 * Barcode scanner for the food log.
 *
 * Camera path (only where the browser supports BarcodeDetector): opens the
 * rear camera, scans frames until a barcode is read, then looks it up in
 * Open Food Facts. The camera stream is always stopped on close, on success
 * and on unmount — tracks are never left running.
 *
 * Fallback path (unsupported browser, denied camera, or lookup failure):
 * manual barcode-number entry, plus a clear Hebrew message. Nothing here
 * claims any product database other than Open Food Facts.
 */
export default function BarcodeScanner({ onFound, onClose }: Props) {
  const detectorSupported = isBarcodeDetectorSupported();
  const cameraSupported = isCameraSupported();
  const [mode, setMode] = useState<'camera' | 'manual'>(detectorSupported && cameraSupported ? 'camera' : 'manual');
  const [manualBarcode, setManualBarcode] = useState('');
  const [status, setStatus] = useState<string | null>(
    !detectorSupported || !cameraSupported ? 'הדפדפן הזה לא תומך בסריקת ברקוד מהמצלמה — אפשר להזין את מספר הברקוד ידנית.' : null,
  );
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setScanning(false);
  };

  // Always stop the camera when the scanner closes or unmounts.
  useEffect(() => stopCamera, []);

  const handleLookup = async (barcode: string) => {
    if (busy || doneRef.current) return;
    setBusy(true);
    setStatus(null);
    const result = await lookupBarcode(barcode);
    setBusy(false);
    if (!result.ok) {
      setStatus(BARCODE_ERROR_HE[result.error]);
      return;
    }
    doneRef.current = true;
    stopCamera();
    onFound(result.product);
  };

  const startCamera = async () => {
    const detector = createBarcodeDetector();
    if (!detector) {
      setStatus('הדפדפן הזה לא תומך בסריקת ברקוד מהמצלמה — אפשר להזין את מספר הברקוד ידנית.');
      setMode('manual');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch {
      setStatus('לא הצלחנו לפתוח את המצלמה — בדקו שהרשאת המצלמה מאושרת, או הזינו את מספר הברקוד ידנית.');
      setMode('manual');
      return;
    }
    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) {
      stopCamera();
      return;
    }
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      stopCamera();
      setStatus('לא הצלחנו להפעיל את המצלמה. נסו הזנה ידנית של מספר הברקוד.');
      setMode('manual');
      return;
    }
    setScanning(true);
    setStatus('כוונו את המצלמה לברקוד על האריזה…');
    let lastAttempt = 0;
    const tick = async (t: number) => {
      if (doneRef.current || !streamRef.current) return;
      if (t - lastAttempt > 400 && video.readyState >= 2) {
        lastAttempt = t;
        try {
          const codes = await detector.detect(video);
          const raw = codes[0]?.rawValue;
          if (raw) {
            await handleLookup(raw);
            return;
          }
        } catch {
          /* a single failed frame must not stop the scan */
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (mode === 'camera') void startCamera();
    return stopCamera;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <div className="space-y-3 rounded-2xl border border-stone-700 bg-stone-950/60 p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold text-white">
          <Barcode className="h-4 w-4 text-emerald-300" />
          סריקת ברקוד
        </p>
        <button onClick={onClose} aria-label="סגירת הסורק" className="grid h-8 w-8 place-items-center rounded-xl text-stone-400 transition-colors hover:bg-stone-800 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {mode === 'camera' && (
        <div className="overflow-hidden rounded-2xl border border-stone-800 bg-black">
          <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
        </div>
      )}

      {status && (
        <p role="status" className="rounded-xl bg-stone-800/60 px-3 py-2.5 text-sm font-semibold text-stone-300">
          {status}
        </p>
      )}

      {scanning && (
        <p className="flex items-center gap-2 text-sm text-stone-400">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
          סורק…
        </p>
      )}

      {mode === 'camera' && (
        <button
          onClick={() => {
            stopCamera();
            setMode('manual');
          }}
          className="flex items-center gap-2 text-sm font-bold text-emerald-300 transition-colors hover:text-emerald-200"
        >
          <Keyboard className="h-4 w-4" />
          הזנת מספר ברקוד ידנית
        </button>
      )}

      {mode === 'manual' && (
        <div className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-stone-400">מספר ברקוד (8–14 ספרות)</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value.replace(/\D/g, '').slice(0, 14))}
              placeholder="7290000000000"
              className="num w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-sm text-white placeholder:text-stone-500 focus:border-emerald-400/60 focus:outline-none"
            />
          </label>
          <button
            onClick={() => void handleLookup(manualBarcode)}
            disabled={busy || manualBarcode.length < 8}
            className="w-full rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-stone-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-600"
          >
            {busy ? 'מחפש ב־Open Food Facts…' : 'חיפוש המוצר'}
          </button>
          {detectorSupported && cameraSupported && (
            <button
              onClick={() => {
                setStatus(null);
                setMode('camera');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-700 px-4 py-2.5 text-sm font-bold text-stone-300 transition-colors hover:bg-stone-800"
            >
              <Camera className="h-4 w-4" />
              חזרה לסריקה מהמצלמה
            </button>
          )}
        </div>
      )}

      <p className="text-xs text-stone-500">החיפוש נעשה במאגר החופשי Open Food Facts. אם המוצר לא נמצא שם, אפשר להוסיף אותו ידנית.</p>
    </div>
  );
}
