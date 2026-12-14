import type { DetectionFinding } from '@/src/shared/types';

/**
 * Replaces every detected sensitive character span [startIndex, endIndex)
 * in the original text with its maskedValue, preserving surrounding
 * JSON/YAML/log formatting cleanly.
 */
export function redactTextContent(
  originalText: string,
  findings: readonly DetectionFinding[],
): string {
  const spans = findings
    .filter(
      (f): f is DetectionFinding & { startIndex: number; endIndex: number } =>
        typeof f.startIndex === 'number' &&
        typeof f.endIndex === 'number' &&
        f.endIndex > f.startIndex &&
        f.endIndex <= originalText.length,
    )
    .sort((a, b) => a.startIndex - b.startIndex);

  if (spans.length === 0) {
    return originalText;
  }

  // Merge/skip overlapping spans so indices stay consistent
  const nonOverlapping: Array<DetectionFinding & { startIndex: number; endIndex: number }> = [];
  let lastEnd = -1;
  for (const span of spans) {
    if (span.startIndex >= lastEnd) {
      nonOverlapping.push(span);
      lastEnd = span.endIndex;
    }
  }

  let result = '';
  let cursor = 0;
  for (const span of nonOverlapping) {
    result += originalText.slice(cursor, span.startIndex);
    result += span.maskedValue;
    cursor = span.endIndex;
  }
  result += originalText.slice(cursor);
  return result;
}
