import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import type { BoundingBox } from '@/src/shared/types';
import type { QrDetection, QrScanner } from './types';

let wasmConfigured = false;

function ensureLocalWasm(): void {
  if (wasmConfigured) return;
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => {
        if (path.endsWith('.wasm')) {
          return chrome.runtime.getURL(`qr/${path}`);
        }
        return `${prefix}${path}`;
      },
    },
  });
  wasmConfigured = true;
}

function positionToBbox(position: {
  topLeft: { x: number; y: number };
  topRight: { x: number; y: number };
  bottomRight: { x: number; y: number };
  bottomLeft: { x: number; y: number };
}): BoundingBox {
  const xs = [
    position.topLeft.x,
    position.topRight.x,
    position.bottomRight.x,
    position.bottomLeft.x,
  ];
  const ys = [
    position.topLeft.y,
    position.topRight.y,
    position.bottomRight.y,
    position.bottomLeft.y,
  ];
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
}

/**
 * Local QR/PDF417/Aztec scanner backed by zxing-wasm.
 */
export class ZxingQrScanner implements QrScanner {
  public readonly name = 'zxing-wasm';

  public async scan(imageData: ImageData): Promise<readonly QrDetection[]> {
    ensureLocalWasm();

    const results = await readBarcodes(imageData, {
      formats: ['QRCode', 'PDF417', 'Aztec'],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
    });

    return results
      .filter((r) => r.isValid && r.text.trim().length > 0)
      .map((r) => ({
        text: r.text,
        format: r.format,
        bbox: r.position ? positionToBbox(r.position) : undefined,
      }));
  }
}
