import { OnnxPaddleOcrEngine } from '@/src/engine/ocr/paddle-onnx-adapter';
import { ScanPipeline } from '@/src/engine/pipeline';
import { ZxingQrScanner } from '@/src/engine/qr/zxing-adapter';
import { OnnxUltraFaceDetector } from '@/src/engine/vision/face-detector';
import { logger } from '@/src/shared/logger';
import {
  BridgeRequestSchema,
  OFFSCREEN_MESSAGE_TARGET,
  type BridgeResponse,
} from '@/src/shared/messaging';
import { DEFAULT_SETTINGS } from '@/src/shared/types';

const ocrEngine = new OnnxPaddleOcrEngine();
const qrScanner = new ZxingQrScanner();
const faceDetector = new OnnxUltraFaceDetector();
const scanPipeline = new ScanPipeline({ ocrEngine, qrScanner, faceDetector });

// Pre-warm Tesseract worker in the background once Offscreen Document is created
void ocrEngine.init().catch((err) => {
  logger.warn('Offscreen', 'Pre-warm OCR gagal', {
    error: err instanceof Error ? err.message : String(err),
  });
});

logger.info('Offscreen', 'Dokumen Offscreen Sensorin siap.');

chrome.runtime.onMessage.addListener(
  (
    rawMessage: unknown,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: BridgeResponse) => void,
  ): boolean => {
    if (
      typeof rawMessage !== 'object' ||
      rawMessage === null ||
      (rawMessage as Record<string, unknown>).target !== OFFSCREEN_MESSAGE_TARGET
    ) {
      return false;
    }

    const parsed = BridgeRequestSchema.safeParse(rawMessage);
    if (!parsed.success) {
      const requestId =
        typeof (rawMessage as Record<string, unknown>).requestId === 'string'
          ? ((rawMessage as Record<string, unknown>).requestId as string)
          : 'unknown';
      sendResponse({
        requestId,
        ok: false,
        action: 'PING_SCAN',
        errorCode: 'VALIDATION_ERROR',
        errorMessage: 'Payload pesan Offscreen tidak valid.',
      });
      return false;
    }

    const req = parsed.data;

    if (req.action === 'PING_SCAN') {
      logger.info('Offscreen', 'Menerima PING_SCAN', { source: req.payload.source });
      sendResponse({
        requestId: req.requestId,
        ok: true,
        action: 'PING_SCAN',
        data: {
          ok: true,
          responder: 'offscreen',
          echoSource: req.payload.source,
          roundTripTimestamp: Date.now(),
          offscreenReady: true,
        },
      });
      return false;
    }

    if (req.action === 'SCAN_IMAGE') {
      void (async () => {
        try {
          const categories =
            req.payload.enabledCategories ?? DEFAULT_SETTINGS.enabledCategories;
          const result = await scanPipeline.scanImageDataUrl(
            req.payload.imageDataUrl,
            categories,
            { detectSelfieKtp: req.payload.detectSelfieKtp ?? DEFAULT_SETTINGS.detectSelfieKtp },
          );
          sendResponse({
            requestId: req.requestId,
            ok: true,
            action: 'SCAN_IMAGE',
            data: result,
          });
        } catch (error) {
          logger.error('Offscreen', 'Gagal memindai gambar', error);
          sendResponse({
            requestId: req.requestId,
            ok: false,
            action: 'SCAN_IMAGE',
            errorCode: 'SCAN_FAILED',
            errorMessage:
              error instanceof Error
                ? error.message
                : 'Terjadi kesalahan saat memindai gambar.',
          });
        }
      })();

      return true;
    }

    return false;
  },
);
