export const MAX_SCAN_IMAGE_WIDTH = 1280;
export const MAX_SCAN_IMAGE_DIMENSION = 10_000;

export interface PreprocessedImage {
  readonly ocrCanvas: HTMLCanvasElement;
  readonly qrImageData: ImageData;
  readonly originalWidth: number;
  readonly originalHeight: number;
  readonly processedWidth: number;
  readonly processedHeight: number;
  /** Multiply processed coordinates by scaleX/scaleY to map back to original image coordinates. */
  readonly scaleX: number;
  readonly scaleY: number;
}

export interface PreprocessOptions {
  readonly maxWidth?: number;
  readonly enhanceContrast?: boolean;
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat data gambar untuk pemindaian.'));
    img.src = dataUrl;
  });
}

/**
 * Applies grayscale + contrast boost on ImageData in-place.
 * Automatically inverts dark-mode images (avg luminance < 110) to dark-on-light
 * so Tesseract OCR stays fast and accurate on dark UIs and dark cards.
 */
export function applyGrayscaleContrast(imageData: ImageData, contrastFactor = 1.25): void {
  const data = imageData.data;
  const pixelCount = data.length / 4;
  if (pixelCount === 0) return;

  let lumSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const isDarkMode = lumSum / pixelCount < 125;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    let lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isDarkMode) {
      lum = 255 - lum;
    }
    const boosted = Math.min(255, Math.max(0, (lum - 128) * contrastFactor + 128));
    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
  }
}

/**
 * Downscales an image Data URL proportionally if width > 1600px,
 * keeping exact scale factors to map detected bounding boxes back to original coordinates.
 */
export async function preprocessImageDataUrl(
  dataUrl: string,
  options: PreprocessOptions = {},
): Promise<PreprocessedImage> {
  const maxWidth = options.maxWidth ?? MAX_SCAN_IMAGE_WIDTH;
  const enhanceContrast = options.enhanceContrast ?? true;

  const img = await loadImageElement(dataUrl);
  const originalWidth = Math.min(img.naturalWidth || img.width, MAX_SCAN_IMAGE_DIMENSION);
  const originalHeight = Math.min(img.naturalHeight || img.height, MAX_SCAN_IMAGE_DIMENSION);

  if (originalWidth <= 0 || originalHeight <= 0) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  const ratio = originalWidth > maxWidth ? maxWidth / originalWidth : 1;
  const processedWidth = Math.max(1, Math.round(originalWidth * ratio));
  const processedHeight = Math.max(1, Math.round(originalHeight * ratio));

  // Color canvas for QR scanning
  const qrCanvas = document.createElement('canvas');
  qrCanvas.width = processedWidth;
  qrCanvas.height = processedHeight;
  const qrCtx = qrCanvas.getContext('2d', { willReadFrequently: true });
  if (!qrCtx) {
    throw new Error('Gagal membuat konteks Canvas 2D.');
  }
  qrCtx.drawImage(img, 0, 0, processedWidth, processedHeight);
  const qrImageData = qrCtx.getImageData(0, 0, processedWidth, processedHeight);

  // OCR canvas (optionally grayscale + contrast boosted)
  const ocrCanvas = document.createElement('canvas');
  ocrCanvas.width = processedWidth;
  ocrCanvas.height = processedHeight;
  const ocrCtx = ocrCanvas.getContext('2d', { willReadFrequently: true });
  if (!ocrCtx) {
    throw new Error('Gagal membuat konteks Canvas OCR.');
  }

  if (enhanceContrast) {
    const ocrImageData = new ImageData(
      new Uint8ClampedArray(qrImageData.data),
      processedWidth,
      processedHeight,
    );
    applyGrayscaleContrast(ocrImageData);
    ocrCtx.putImageData(ocrImageData, 0, 0);
  } else {
    ocrCtx.drawImage(qrCanvas, 0, 0);
  }

  return {
    ocrCanvas,
    qrImageData,
    originalWidth,
    originalHeight,
    processedWidth,
    processedHeight,
    scaleX: originalWidth / processedWidth,
    scaleY: originalHeight / processedHeight,
  };
}
