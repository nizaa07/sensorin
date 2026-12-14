const MAX_TRANSFER_WIDTH = 1280;

/**
 * Converts a File to a downscaled Base64 Data URL (max width 1280px)
 * via createImageBitmap (immune to page img-src CSP) so oversized images (>15 MB)
 * never exceed Chrome Port serialization limits.
 */
export async function fileToSafeDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);

  try {
    const natW = bitmap.width;
    const natH = bitmap.height;

    const ratio = natW > MAX_TRANSFER_WIDTH ? MAX_TRANSFER_WIDTH / natW : 1;
    const targetW = Math.max(1, Math.round(natW * ratio));
    const targetH = Math.max(1, Math.round(natH * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Gagal membuat Canvas untuk serialisasi gambar.');
    }

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const useJpeg = file.size > 4 * 1024 * 1024 && file.type === 'image/jpeg';
    return useJpeg
      ? canvas.toDataURL('image/jpeg', 0.9)
      : canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}
