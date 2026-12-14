// src/utils/ocr.ts
import { createWorker } from 'tesseract.js';

export interface OcrExtractionResult {
  numericValue: number | null;
  rawText: string;
  confidence: number;
}

/**
 * Extracts candidate totalizer numeric readings from OCR text.
 * Prefers multi-digit meter values (with optional 1-2 decimal places).
 */
export function parseTotalizerNumber(rawText: string): number | null {
  if (!rawText) return null;
  const normalized = rawText.replace(/,/g, '.').replace(/\s+/g, ' ');
  const matches = normalized.match(/\d+(?:\.\d{1,3})?/g);
  if (!matches || matches.length === 0) return null;

  const candidates = matches
    .map((token) => Number.parseFloat(token))
    .filter((num) => Number.isFinite(num) && num >= 0);

  if (candidates.length === 0) return null;
  // Totalizer displays are typically the largest / longest numeric sequence on the dial
  return candidates.reduce((best, current) => {
    const bestDigits = String(best).replace('.', '').length;
    const curDigits = String(current).replace('.', '').length;
    if (curDigits !== bestDigits) return curDigits > bestDigits ? current : best;
    return current > best ? current : best;
  }, candidates[0]);
}

export async function runMeterOcr(
  imageSource: Blob | string,
  onProgress?: (pct: number) => void
): Promise<OcrExtractionResult> {
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round((m.progress || 0) * 100));
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_char_whitelist: '0123456789., ',
    });
    const { data } = await worker.recognize(imageSource);
    const rawText = (data.text || '').trim();
    const numericValue = parseTotalizerNumber(rawText);
    return {
      numericValue,
      rawText,
      confidence: Math.round(data.confidence || 0),
    };
  } finally {
    await worker.terminate();
  }
}

