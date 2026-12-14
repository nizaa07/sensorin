import * as ort from 'onnxruntime-web';
import { PaddleOcrService } from 'ppu-paddle-ocr/web';
import { logger } from '@/src/shared/logger';
import type { OcrEngine, OcrResult, OcrWord } from './types';

export const PADDLE_IDLE_TIMEOUT_MS = 90_000;

/**
 * Local ONNX Runtime Web + PaddleOCR (PP-OCRv5 mobile int8) adapter.
 * - Zero CDN: loads ORT WASM and .ort/.txt models from extension bundle.
 * - Singleton session with lazy init and automatic idle destruction to free RAM.
 */
export class OnnxPaddleOcrEngine implements OcrEngine {
  public readonly name = 'paddle-onnx';
  private service: PaddleOcrService | null = null;
  private initPromise: Promise<PaddleOcrService> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  private resetIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }
    this.idleTimer = setTimeout(() => {
      void this.terminate();
    }, PADDLE_IDLE_TIMEOUT_MS);
  }

  private async getOrCreateService(): Promise<PaddleOcrService> {
    if (this.service) {
      this.resetIdleTimer();
      return this.service;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      // Configure ORT WASM paths strictly to local extension bundle before init
      ort.env.wasm.wasmPaths = chrome.runtime.getURL('ocr/ort/');
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;

      const svc = new PaddleOcrService({
        processing: {
          engine: 'canvas-native',
        },
        session: {
          executionProviders: ['wasm'],
        },
        model: {
          detection: chrome.runtime.getURL('ocr/paddle/det.ort'),
          recognition: chrome.runtime.getURL('ocr/paddle/rec.ort'),
          charactersDictionary: chrome.runtime.getURL('ocr/paddle/dict.txt'),
        },
        detection: {
          maxSideLength: 960,
          minimumAreaThreshold: 12,
        },
      });

      await svc.initialize();
      this.service = svc;
      this.resetIdleTimer();
      logger.info('OCR', 'PaddleOCR ONNX worker lokal siap.');
      return svc;
    })().finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  public async init(): Promise<void> {
    await this.getOrCreateService();
  }

  public async recognize(imageSource: HTMLCanvasElement | string): Promise<OcrResult> {
    if (typeof imageSource === 'string') {
      throw new Error('OnnxPaddleOcrEngine membutuhkan HTMLCanvasElement.');
    }

    const svc = await this.getOrCreateService();
    this.resetIdleTimer();

    const result = await svc.recognize(imageSource, { flatten: false });

    const words: OcrWord[] = [];
    const lineTexts: string[] = [];

    for (const line of result.lines) {
      const tokens: string[] = [];
      for (const item of line) {
        const text = item.text.trim();
        if (!text) continue;
        tokens.push(text);
        words.push({
          text,
          confidence: Math.max(0, Math.min(1, item.confidence)),
          bbox: {
            x0: item.box.x,
            y0: item.box.y,
            x1: item.box.x + item.box.width,
            y1: item.box.y + item.box.height,
          },
        });
      }
      if (tokens.length > 0) {
        lineTexts.push(tokens.join(' '));
      }
    }

    return {
      fullText: lineTexts.join('\n'),
      words,
    };
  }

  public async terminate(): Promise<void> {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    const current = this.service;
    this.service = null;
    if (current) {
      await current.destroy();
      logger.info('OCR', 'PaddleOCR ONNX session dihentikan karena idle.');
    }
  }
}
