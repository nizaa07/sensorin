import type { BoundingBox } from '@/src/shared/types';

export interface OcrWord {
  readonly text: string;
  readonly confidence: number;
  readonly bbox: BoundingBox;
}

export interface OcrResult {
  readonly fullText: string;
  readonly words: readonly OcrWord[];
}

export interface OcrEngine {
  readonly name: string;
  init(): Promise<void>;
  recognize(imageSource: HTMLCanvasElement | string): Promise<OcrResult>;
  terminate(): Promise<void>;
}
