import type { OcrWord } from '@/src/engine/ocr/types';
import type { BoundingBox } from '@/src/shared/types';

export function scaleBoundingBox(
  bbox: BoundingBox,
  scaleX: number,
  scaleY: number,
): BoundingBox {
  return {
    x0: Math.round(bbox.x0 * scaleX),
    y0: Math.round(bbox.y0 * scaleY),
    x1: Math.round(bbox.x1 * scaleX),
    y1: Math.round(bbox.y1 * scaleY),
  };
}

export function mergeBoundingBoxes(boxes: readonly BoundingBox[]): BoundingBox | undefined {
  if (boxes.length === 0) return undefined;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const b of boxes) {
    if (b.x0 < x0) x0 = b.x0;
    if (b.y0 < y0) y0 = b.y0;
    if (b.x1 > x1) x1 = b.x1;
    if (b.y1 > y1) y1 = b.y1;
  }
  return { x0, y0, x1, y1 };
}

function normalizeToken(text: string): string {
  return text.replace(/[\s\-_.:;,/\\()[\]{}"'`]+/g, '').toLowerCase();
}

/**
 * Maps a detected raw string back to the union BoundingBox of matching OCR words,
 * scaled to original image coordinates.
 */
export function mapTextToBoundingBox(
  rawValue: string,
  words: readonly OcrWord[],
  scaleX: number,
  scaleY: number,
): BoundingBox | undefined {
  if (words.length === 0) return undefined;

  const targetNorm = normalizeToken(rawValue);
  if (targetNorm.length < 3) return undefined;

  // 1. Direct single-word containment match
  for (const word of words) {
    const wordNorm = normalizeToken(word.text);
    if (wordNorm.length >= 3 && (wordNorm.includes(targetNorm) || targetNorm.includes(wordNorm))) {
      if (wordNorm === targetNorm || wordNorm.length >= Math.min(6, targetNorm.length)) {
        return scaleBoundingBox(word.bbox, scaleX, scaleY);
      }
    }
  }

  // 2. Sliding window across consecutive OCR words (e.g. spaced card numbers or seed phrases)
  const maxWindow = Math.min(26, words.length);
  for (let start = 0; start < words.length; start++) {
    let combined = '';
    const matchedBoxes: BoundingBox[] = [];
    for (let offset = 0; offset < maxWindow && start + offset < words.length; offset++) {
      const w = words[start + offset];
      if (!w) break;
      const norm = normalizeToken(w.text);
      if (!norm) continue;
      combined += norm;
      matchedBoxes.push(w.bbox);

      if (combined.includes(targetNorm)) {
        const merged = mergeBoundingBoxes(matchedBoxes);
        return merged ? scaleBoundingBox(merged, scaleX, scaleY) : undefined;
      }
      if (combined.length > targetNorm.length + 12) {
        break;
      }
    }
  }

  return undefined;
}
