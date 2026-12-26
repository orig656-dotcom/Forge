import { describe, expect, it } from 'vitest';
import { normalizeBarcode, parseOffProduct } from '@/lib/barcode';

describe('normalizeBarcode', () => {
  it('accepts 8–14 digit barcodes', () => {
    expect(normalizeBarcode('7290000000000')).toBe('7290000000000');
    expect(normalizeBarcode('12345678')).toBe('12345678');
  });

  it('strips spaces and dashes', () => {
    expect(normalizeBarcode('7290 0000-0000')).toBe('729000000000');
  });

  it('rejects too short / too long / non-numeric input', () => {
    expect(normalizeBarcode('1234567')).toBeNull();
    expect(normalizeBarcode('123456789012345')).toBeNull();
    expect(normalizeBarcode('abc')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
  });
});

describe('parseOffProduct', () => {
  it('parses name and per-100g macros, preferring kcal', () => {
    const p = parseOffProduct('7290000000000', {
      product_name: 'Test Product',
      nutriments: { 'energy-kcal_100g': 250, proteins_100g: 10, carbohydrates_100g: 30, fat_100g: 5 },
    });
    expect(p).toEqual({
      barcode: '7290000000000',
      name: 'Test Product',
      brand: undefined,
      per100: { kcal: 250, protein: 10, carbs: 30, fat: 5 },
    });
  });

  it('prefers the Hebrew name and converts kJ when kcal is missing', () => {
    const p = parseOffProduct('12345678', {
      product_name_he: 'מוצר בעברית',
      product_name: 'English Name',
      brands: 'Brand',
      nutriments: { energy_100g: 418.4, proteins_100g: 0 },
    });
    expect(p?.name).toBe('מוצר בעברית');
    expect(p?.brand).toBe('Brand');
    expect(p?.per100.kcal).toBe(100);
  });

  it('returns null when there is no usable name', () => {
    expect(parseOffProduct('12345678', { nutriments: {} })).toBeNull();
  });

  it('treats missing nutriments as zeros', () => {
    const p = parseOffProduct('12345678', { product_name: 'Water' });
    expect(p?.per100).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
