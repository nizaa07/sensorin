import type { OcrEngine } from '@/src/engine/ocr/types';
import {
  applyGrayscaleContrast,
  preprocessImageDataUrl,
} from '@/src/engine/preprocess';
import type { QrDetection, QrScanner } from '@/src/engine/qr/types';
import { runDetectionRules } from '@/src/engine/rules/registry';
import type { FaceDetector } from '@/src/engine/vision/face-detector';
import {
  mapRotatedBboxToOriginal,
  rotateCanvas,
  type RotationAngle,
} from '@/src/engine/vision/orientation';
import type {
  DetectionFinding,
  EnabledCategories,
  FaceBox,
  ScanResult,
} from '@/src/shared/types';

const QR_SCAN_TIMEOUT_MS = 1_500;
const FACE_SCAN_TIMEOUT_MS = 2_500;
const KTP_CONTEXT_REGEX =
  /\b(NIK|KTP|PROVINSI|KABUPATEN|KECAMATAN|KEL\/DESA|GOL\.?\s*DARAH|KEWARGANEGARAAN)\b/i;

export interface ScanPipelineDeps {
  readonly ocrEngine: OcrEngine;
  readonly qrScanner: QrScanner;
  readonly faceDetector?: FaceDetector;
}

export interface ScanImageOptions {
  readonly detectSelfieKtp?: boolean;
  readonly skipContrastFallback?: boolean;
}

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export class ScanPipeline {
  private readonly ocrEngine: OcrEngine;
  private readonly qrScanner: QrScanner;
  private readonly faceDetector?: FaceDetector;

  constructor(deps: ScanPipelineDeps) {
    this.ocrEngine = deps.ocrEngine;
    this.qrScanner = deps.qrScanner;
    this.faceDetector = deps.faceDetector;
  }

  public async scanImageDataUrl(
    imageDataUrl: string,
    enabledCategories: EnabledCategories,
    options?: ScanImageOptions,
  ): Promise<ScanResult> {
    const startMs = performance.now();
    const detectSelfieKtp = Boolean(options?.detectSelfieKtp && this.faceDetector);

    const preprocessed = await preprocessImageDataUrl(imageDataUrl, {
      enhanceContrast: this.ocrEngine.name !== 'paddle-onnx',
    });

    const [ocrResult, qrDetections, rawFaces] = await Promise.all([
      this.ocrEngine.recognize(preprocessed.ocrCanvas),
      enabledCategories.qr_code
        ? withTimeout<readonly QrDetection[]>(
            this.qrScanner.scan(preprocessed.qrImageData),
            QR_SCAN_TIMEOUT_MS,
            [],
          )
        : Promise.resolve([] as readonly QrDetection[]),
      detectSelfieKtp && this.faceDetector
        ? withTimeout<FaceBox[]>(
            this.faceDetector.detect(preprocessed.ocrCanvas),
            FACE_SCAN_TIMEOUT_MS,
            [],
          )
        : Promise.resolve([] as FaceBox[]),
    ]);

    const findings: DetectionFinding[] = runDetectionRules(
      {
        fullText: ocrResult.fullText,
        words: ocrResult.words,
        qrDetections,
        scaleX: preprocessed.scaleX,
        scaleY: preprocessed.scaleY,
      },
      enabledCategories,
    );

    let bestOcrText = ocrResult.fullText;
    let detectedOrientation: RotationAngle = 0;

    // Fallback for low-contrast / metallic / embossed cards (e.g. silver debit cards):
    // if PaddleOCR on the raw image found nothing, run one contrast-enhanced pass.
    if (
      !options?.skipContrastFallback &&
      findings.length === 0 &&
      this.ocrEngine.name === 'paddle-onnx'
    ) {
      const enhancedCanvas = document.createElement('canvas');
      enhancedCanvas.width = preprocessed.processedWidth;
      enhancedCanvas.height = preprocessed.processedHeight;
      const eCtx = enhancedCanvas.getContext('2d', { willReadFrequently: true });
      if (eCtx) {
        eCtx.drawImage(preprocessed.ocrCanvas, 0, 0);
        const imgData = eCtx.getImageData(
          0,
          0,
          enhancedCanvas.width,
          enhancedCanvas.height,
        );
        applyGrayscaleContrast(imgData, 1.45);
        eCtx.putImageData(imgData, 0, 0);

        const enhancedOcr = await this.ocrEngine.recognize(enhancedCanvas);
        const enhancedFindings = runDetectionRules(
          {
            fullText: enhancedOcr.fullText,
            words: enhancedOcr.words,
            qrDetections: [],
            scaleX: preprocessed.scaleX,
            scaleY: preprocessed.scaleY,
          },
          enabledCategories,
        );
        if (enhancedFindings.length > 0) {
          findings.push(...enhancedFindings);
          bestOcrText = `${bestOcrText}\n${enhancedOcr.fullText}`;
        }
      }
    }

    // If a face is detected (e.g., e-KYC selfie) and 0° OCR didn't find an ID/KTP,
    // check 180° (upside-down KTP) and 90°/270° rotated passes.
    if (
      detectSelfieKtp &&
      enabledCategories.id_pii &&
      rawFaces.length > 0 &&
      !findings.some((f) => f.category === 'id_pii')
    ) {
      const angles: readonly RotationAngle[] = [180, 90, 270];
      for (const angle of angles) {
        const rotatedCanvas = rotateCanvas(preprocessed.ocrCanvas, angle);
        const rotOcr = await this.ocrEngine.recognize(rotatedCanvas);
        const rotFindings = runDetectionRules(
          {
            fullText: rotOcr.fullText,
            words: rotOcr.words,
            qrDetections: [],
            scaleX: 1,
            scaleY: 1,
          },
          { ...enabledCategories, financial: false, credential: false, qr_code: false, custom: false },
        );

        if (rotFindings.length > 0) {
          detectedOrientation = angle;
          bestOcrText = `${bestOcrText}\n${rotOcr.fullText}`;
          for (const rf of rotFindings) {
            let mappedBbox = rf.bbox;
            if (mappedBbox) {
              const unrotated = mapRotatedBboxToOriginal(
                mappedBbox,
                angle,
                preprocessed.ocrCanvas.width,
                preprocessed.ocrCanvas.height,
              );
              mappedBbox = {
                x0: unrotated.x0 * preprocessed.scaleX,
                y0: unrotated.y0 * preprocessed.scaleY,
                x1: unrotated.x1 * preprocessed.scaleX,
                y1: unrotated.y1 * preprocessed.scaleY,
              };
            }
            findings.push({
              ...rf,
              bbox: mappedBbox,
            });
          }
          break;
        }
      }
    }

    const scaledFaces: FaceBox[] = rawFaces.map((f) => ({
      x0: f.x0 * preprocessed.scaleX,
      y0: f.y0 * preprocessed.scaleY,
      x1: f.x1 * preprocessed.scaleX,
      y1: f.y1 * preprocessed.scaleY,
      confidence: f.confidence,
    }));

    const hasIdFinding = findings.some((f) => f.category === 'id_pii');
    const hasKtpContextWithMultipleFaces =
      scaledFaces.length >= 2 && KTP_CONTEXT_REGEX.test(bestOcrText);

    const primaryFace = scaledFaces[0];
    if (
      detectSelfieKtp &&
      enabledCategories.id_pii &&
      primaryFace &&
      (hasIdFinding || hasKtpContextWithMultipleFaces)
    ) {
      findings.unshift({
        id: crypto.randomUUID(),
        ruleId: 'id-selfie-ktp',
        category: 'id_pii',
        label: 'Selfie dengan KTP (e-KYC)',
        severity: 'high',
        maskedValue: `${scaledFaces.length} wajah + Identitas KTP`,
        confidence: 0.94,
        bbox: {
          x0: primaryFace.x0,
          y0: primaryFace.y0,
          x1: primaryFace.x1,
          y1: primaryFace.y1,
        },
      });
    }

    const scanDurationMs = Math.max(0, Math.round(performance.now() - startMs));

    return {
      hasSensitiveData: findings.length > 0,
      findings,
      scanDurationMs,
      imageDimensions: {
        width: preprocessed.originalWidth,
        height: preprocessed.originalHeight,
      },
      faces: scaledFaces.length > 0 ? scaledFaces : undefined,
      detectedOrientation: detectedOrientation !== 0 ? detectedOrientation : undefined,
    };
  }
}
