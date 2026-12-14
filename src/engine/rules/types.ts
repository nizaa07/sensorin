import type { OcrWord } from '@/src/engine/ocr/types';
import type { QrDetection } from '@/src/engine/qr/types';
import type { BoundingBox, DetectionCategory, Severity } from '@/src/shared/types';

export interface RuleContext {
  readonly fullText: string;
  readonly words: readonly OcrWord[];
  readonly qrDetections: readonly QrDetection[];
  readonly scaleX: number;
  readonly scaleY: number;
}

export interface RawRuleMatch {
  readonly ruleId: string;
  readonly category: DetectionCategory;
  readonly label: string;
  readonly severity: Severity;
  readonly rawValue: string;
  readonly confidence: number;
  readonly bbox?: BoundingBox;
  readonly startIndex?: number;
  readonly endIndex?: number;
}

export interface DetectionRule {
  readonly category: DetectionCategory;
  evaluate(ctx: RuleContext): readonly RawRuleMatch[];
}
