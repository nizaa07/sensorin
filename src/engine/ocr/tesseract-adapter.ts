import { createWorker, PSM, type Worker } from 'tesseract.js';
import { logger } from '@/src/shared/logger';
import type { OcrEngine, OcrResult, OcrWord } from './types';

export const OCR_IDLE_TIMEOUT_MS = 90_000;

/**
 * Local Tesseract.js OCR adapter.
 * - Zero CDN: loads worker, WASM core, and eng+ind traineddata from extension bundle.
 * - Singleton worker with lazy init and automatic idle termination to free RAM.
 */
export class TesseractOcrEngine implements OcrEngine {
  public readonly name = 'tesseract.js';
  private worker: Worker | null = null;
  private initPromise: Promise<Worker> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  private resetIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }
    this.idleTimer = setTimeout(() => {
      void this.terminate();
    }, OCR_IDLE_TIMEOUT_MS);
  }

  private async getOrCreateWorker(): Promise<Worker> {
    if (this.worker) {
      this.resetIdleTimer();
      return this.worker;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      const worker = await createWorker('eng', undefined, {
        workerBlobURL: false,
        workerPath: chrome.runtime.getURL('ocr/worker.min.js'),
        corePath: chrome.runtime.getURL('ocr/tesseract-core-simd.wasm.js'),
        langPath: chrome.runtime.getURL('ocr'),
        gzip: true,
        cacheMethod: 'none',
      });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      });
      this.worker = worker;
      this.resetIdleTimer();
      logger.info('OCR', 'Tesseract worker lokal siap.');
      return worker;
    })().finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  public async init(): Promise<void> {
    await this.getOrCreateWorker();
  }

  public async recognize(imageSource: HTMLCanvasElement | string): Promise<OcrResult> {
    const worker = await this.getOrCreateWorker();
    this.resetIdleTimer();

    const result = await worker.recognize(imageSource, undefined, {
      text: true,
      blocks: true,
    });

    const words: OcrWord[] = [];
    const blocks = result.data.blocks ?? [];
    for (const block of blocks) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) {
          for (const word of line.words) {
            if (!word.text.trim()) continue;
            words.push({
              text: word.text,
              confidence: Math.max(0, Math.min(1, word.confidence / 100)),
              bbox: {
                x0: word.bbox.x0,
                y0: word.bbox.y0,
                x1: word.bbox.x1,
                y1: word.bbox.y1,
              },
            });
          }
        }
      }
    }

    return {
      fullText: result.data.text ?? '',
      words,
    };
  }

  public async terminate(): Promise<void> {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    const current = this.worker;
    this.worker = null;
    if (current) {
      await current.terminate();
      logger.info('OCR', 'Tesseract worker dihentikan karena idle.');
    }
  }
}
