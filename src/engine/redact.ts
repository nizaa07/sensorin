import type { BoundingBox } from '@/src/shared/types';

export const REDACT_PADDING_PX = 7;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Draws the original image onto a fresh Canvas via createImageBitmap
 * (immune to page img-src CSP and strips EXIF/IPTC metadata),
 * covers each detected BoundingBox (+7px safety padding) with an irreversible
 * solid graphite redaction bar, and exports a new File object.
 */
export async function redactImageFile(
  originalFile: File,
  boxes: readonly BoundingBox[],
): Promise<File> {
  const bitmap = await createImageBitmap(originalFile);

  try {
    const width = bitmap.width;
    const height = bitmap.height;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Gagal membuat konteks Canvas 2D untuk penyensoran.');
    }

    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const box of boxes) {
      const x0 = clamp(Math.floor(box.x0 - REDACT_PADDING_PX), 0, width);
      const y0 = clamp(Math.floor(box.y0 - REDACT_PADDING_PX), 0, height);
      const x1 = clamp(Math.ceil(box.x1 + REDACT_PADDING_PX), 0, width);
      const y1 = clamp(Math.ceil(box.y1 + REDACT_PADDING_PX), 0, height);
      const w = Math.max(8, x1 - x0);
      const h = Math.max(8, y1 - y0);

      // Solid dark graphite redaction bar (irreversible)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x0, y0, w, h);

      // Subtle inner border for clear visual confirmation
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
    }

    const outputMime =
      originalFile.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Gagal mengekspor gambar hasil sensor.'));
        },
        outputMime,
        outputMime === 'image/jpeg' ? 0.92 : undefined,
      );
    });

    const cleanName = originalFile.name || 'screenshot.png';
    return new File([blob], `sensorin_redacted_${cleanName}`, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}
