import type { Macros } from '@/lib/food';

/**
 * Barcode lookup — Open Food Facts only.
 *
 * The free Open Food Facts API (https://world.openfoodfacts.org) is the only
 * product database used here. No other database is claimed or queried: when
 * a barcode is not in Open Food Facts, the user is told so and falls back to
 * manual entry. Everything is best-effort and never throws — the caller gets
 * a typed result and shows a Hebrew message.
 */

export type OffProduct = {
  barcode: string;
  /** Hebrew name when available, otherwise the product's own name. */
  name: string;
  brand?: string;
  /** Macros per 100 g, as reported by Open Food Facts. */
  per100: Macros;
};

export type BarcodeLookupResult =
  | { ok: true; product: OffProduct }
  | { ok: false; error: 'invalid' | 'not-found' | 'offline' };

export const BARCODE_ERROR_HE: Record<'invalid' | 'not-found' | 'offline', string> = {
  invalid: 'מספר הברקוד לא תקין — ברקוד תקין מכיל 8 עד 14 ספרות.',
  'not-found': 'המוצר לא נמצא ב־Open Food Facts. אפשר להוסיף אותו ידנית.',
  offline: 'אין חיבור לאינטרנט כרגע — נסו שוב כשהחיבור יחזור, או הוסיפו ידנית.',
};

/** True for EAN-8 / EAN-13 / UPC style barcodes (8–14 digits). */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : null;
}

type OffNutriments = {
  'energy-kcal_100g'?: number;
  energy_100g?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
};

type OffResponse = {
  status?: number;
  product?: {
    product_name_he?: string;
    product_name?: string;
    generic_name?: string;
    brands?: string;
    nutriments?: OffNutriments;
  };
};

function num(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Parse an Open Food Facts product payload into per-100g macros. Exported for tests. */
export function parseOffProduct(barcode: string, product: NonNullable<OffResponse['product']>): OffProduct | null {
  const name = product.product_name_he?.trim() || product.product_name?.trim() || product.generic_name?.trim();
  if (!name) return null;
  const n = product.nutriments ?? {};
  // Prefer kcal directly; fall back to kJ converted to kcal (÷ 4.184).
  const kcal = n['energy-kcal_100g'] != null ? num(n['energy-kcal_100g']) : num(n.energy_100g) / 4.184;
  return {
    barcode,
    name,
    brand: product.brands?.trim() || undefined,
    per100: {
      kcal: Math.round(kcal),
      protein: Math.round(num(n.proteins_100g) * 10) / 10,
      carbs: Math.round(num(n.carbohydrates_100g) * 10) / 10,
      fat: Math.round(num(n.fat_100g) * 10) / 10,
    },
  };
}

/** Look a barcode up in Open Food Facts. Never throws. */
export async function lookupBarcode(rawBarcode: string): Promise<BarcodeLookupResult> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!barcode) return { ok: false, error: 'invalid' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, error: 'offline' };
  let res: Response;
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  if (!res.ok) return { ok: false, error: 'not-found' };
  let data: OffResponse;
  try {
    data = (await res.json()) as OffResponse;
  } catch {
    return { ok: false, error: 'not-found' };
  }
  if (data.status !== 1 || !data.product) return { ok: false, error: 'not-found' };
  const product = parseOffProduct(barcode, data.product);
  if (!product) return { ok: false, error: 'not-found' };
  return { ok: true, product };
}

// ------------------------------------------------------- camera detection

/** Minimal shape of the BarcodeDetector API (not in every browser / TS lib). */
export interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

/** True when this browser can detect barcodes from a camera frame. */
export function isBarcodeDetectorSupported(): boolean {
  return getBarcodeDetectorCtor() !== null;
}

/** True when the browser can open a camera at all. */
export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/** Create a BarcodeDetector for the common retail formats, or null when unsupported. */
export function createBarcodeDetector(): BarcodeDetectorLike | null {
  const Ctor = getBarcodeDetectorCtor();
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] });
  } catch {
    return null;
  }
}
