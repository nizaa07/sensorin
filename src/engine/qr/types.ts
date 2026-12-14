import type { BoundingBox } from '@/src/shared/types';

export interface QrDetection {
  readonly text: string;
  readonly format: string;
  readonly bbox?: BoundingBox;
}

export interface QrScanner {
  readonly name: string;
  scan(imageData: ImageData): Promise<readonly QrDetection[]>;
}
