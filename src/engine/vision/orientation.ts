import type { BoundingBox } from '@/src/shared/types';

export type RotationAngle = 0 | 90 | 180 | 270;

export function rotateCanvas(
  source: HTMLCanvasElement,
  angle: RotationAngle,
): HTMLCanvasElement {
  if (angle === 0) return source;

  const out = document.createElement('canvas');
  const w = source.width;
  const h = source.height;

  if (angle === 180) {
    out.width = w;
    out.height = h;
  } else {
    out.width = h;
    out.height = w;
  }

  const ctx = out.getContext('2d');
  if (!ctx) return source;

  if (angle === 90) {
    ctx.translate(h, 0);
    ctx.rotate(Math.PI / 2);
  } else if (angle === 180) {
    ctx.translate(w, h);
    ctx.rotate(Math.PI);
  } else if (angle === 270) {
    ctx.translate(0, w);
    ctx.rotate(-Math.PI / 2);
  }

  ctx.drawImage(source, 0, 0);
  return out;
}

/**
 * Maps a BoundingBox from a clockwise-rotated canvas (by `angle`)
 * back into the original unrotated canvas coordinate system.
 */
export function mapRotatedBboxToOriginal(
  box: BoundingBox,
  angle: RotationAngle,
  originalWidth: number,
  originalHeight: number,
): BoundingBox {
  if (angle === 0) return box;

  if (angle === 180) {
    return {
      x0: originalWidth - box.x1,
      y0: originalHeight - box.y1,
      x1: originalWidth - box.x0,
      y1: originalHeight - box.y0,
    };
  }

  if (angle === 90) {
    return {
      x0: box.y0,
      y0: originalHeight - box.x1,
      x1: box.y1,
      y1: originalHeight - box.x0,
    };
  }

  // angle === 270
  return {
    x0: originalWidth - box.y1,
    y0: box.x0,
    x1: originalWidth - box.y0,
    y1: box.x1,
  };
}
