import * as ort from 'onnxruntime-web';
import { logger } from '@/src/shared/logger';
import type { FaceBox } from '@/src/shared/types';

export interface FaceDetector {
  readonly name: string;
  detect(canvas: HTMLCanvasElement): Promise<FaceBox[]>;
  terminate(): Promise<void>;
}

const ULTRAFACE_WIDTH = 320;
const ULTRAFACE_HEIGHT = 240;
const FACE_IDLE_TIMEOUT_MS = 90_000;
const SCORE_THRESHOLD = 0.68;
const IOU_THRESHOLD = 0.35;
const MIN_FACE_PX = 16;

function computeIoU(a: FaceBox, b: FaceBox): number {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  if (inter <= 0) return 0;

  const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
  const areaB = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
  return inter / (areaA + areaB - inter);
}

function nonMaxSuppression(boxes: FaceBox[], iouThreshold: number): FaceBox[] {
  const sorted = [...boxes].sort((a, b) => b.confidence - a.confidence);
  const kept: FaceBox[] = [];

  for (const candidate of sorted) {
    let suppressed = false;
    for (const existing of kept) {
      if (computeIoU(candidate, existing) > iouThreshold) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) {
      kept.push(candidate);
    }
  }
  return kept;
}

/**
 * Local ONNX UltraFace (version-RFB-320) detector running in Offscreen WASM.
 */
export class OnnxUltraFaceDetector implements FaceDetector {
  public readonly name = 'ultraface-320';
  private session: ort.InferenceSession | null = null;
  private initPromise: Promise<ort.InferenceSession> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  private resetIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      void this.terminate();
    }, FACE_IDLE_TIMEOUT_MS);
  }

  private async getOrCreateSession(): Promise<ort.InferenceSession> {
    if (this.session) {
      this.resetIdleTimer();
      return this.session;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      ort.env.wasm.wasmPaths = chrome.runtime.getURL('ocr/ort/');
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;

      const modelUrl = chrome.runtime.getURL('vision/face-det.onnx');
      const session = await ort.InferenceSession.create(modelUrl, {
        executionProviders: ['wasm'],
      });
      this.session = session;
      this.resetIdleTimer();
      logger.info('Vision', 'UltraFace ONNX detector lokal siap.');
      return session;
    })();

    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  public async detect(canvas: HTMLCanvasElement): Promise<FaceBox[]> {
    const session = await this.getOrCreateSession();

    const resizeCanvas = document.createElement('canvas');
    resizeCanvas.width = ULTRAFACE_WIDTH;
    resizeCanvas.height = ULTRAFACE_HEIGHT;
    const ctx = resizeCanvas.getContext('2d');
    if (!ctx) return [];

    ctx.drawImage(canvas, 0, 0, ULTRAFACE_WIDTH, ULTRAFACE_HEIGHT);
    const imgData = ctx.getImageData(0, 0, ULTRAFACE_WIDTH, ULTRAFACE_HEIGHT).data;

    const planeSize = ULTRAFACE_WIDTH * ULTRAFACE_HEIGHT;
    const inputData = new Float32Array(3 * planeSize);

    for (let i = 0; i < planeSize; i++) {
      const p = i * 4;
      inputData[i] = ((imgData[p] ?? 0) - 127.0) / 128.0;
      inputData[planeSize + i] = ((imgData[p + 1] ?? 0) - 127.0) / 128.0;
      inputData[2 * planeSize + i] = ((imgData[p + 2] ?? 0) - 127.0) / 128.0;
    }

    const inputName = session.inputNames[0] ?? 'input';
    const tensor = new ort.Tensor('float32', inputData, [
      1,
      3,
      ULTRAFACE_HEIGHT,
      ULTRAFACE_WIDTH,
    ]);

    const outputs = await session.run({ [inputName]: tensor });
    const out0 = session.outputNames[0] ?? 'scores';
    const out1 = session.outputNames[1] ?? 'boxes';
    const scoresTensor = outputs['scores'] ?? outputs[out0];
    const boxesTensor = outputs['boxes'] ?? outputs[out1];

    if (!scoresTensor || !boxesTensor) return [];

    const scores = scoresTensor.data as Float32Array;
    const boxes = boxesTensor.data as Float32Array;
    const numAnchors = Math.floor(boxes.length / 4);

    const candidates: FaceBox[] = [];
    for (let i = 0; i < numAnchors; i++) {
      const faceScore = scores[i * 2 + 1] ?? 0;
      if (faceScore < SCORE_THRESHOLD) continue;

      const bx0 = boxes[i * 4] ?? 0;
      const by0 = boxes[i * 4 + 1] ?? 0;
      const bx1 = boxes[i * 4 + 2] ?? 0;
      const by1 = boxes[i * 4 + 3] ?? 0;

      const x0 = Math.max(0, Math.min(1, bx0)) * canvas.width;
      const y0 = Math.max(0, Math.min(1, by0)) * canvas.height;
      const x1 = Math.max(0, Math.min(1, bx1)) * canvas.width;
      const y1 = Math.max(0, Math.min(1, by1)) * canvas.height;

      if (x1 - x0 < MIN_FACE_PX || y1 - y0 < MIN_FACE_PX) continue;

      candidates.push({
        x0,
        y0,
        x1,
        y1,
        confidence: faceScore,
      });
    }

    this.resetIdleTimer();
    return nonMaxSuppression(candidates, IOU_THRESHOLD);
  }

  public async terminate(): Promise<void> {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.session) {
      try {
        await this.session.release();
      } catch {
        // Ignore release errors
      }
      this.session = null;
    }
  }
}
