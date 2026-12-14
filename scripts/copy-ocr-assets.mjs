import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function ensureDir(dirPath) {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
}

function copyAsset(srcRel, destRel) {
  const src = resolve(rootDir, srcRel);
  const dest = resolve(rootDir, destRel);
  if (!existsSync(src)) {
    throw new Error(`Missing OCR/QR asset: ${src}`);
  }
  ensureDir(dirname(dest));
  copyFileSync(src, dest);
}

const ocrAssets = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd.wasm.js', 'public/ocr/tesseract-core-simd.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd.wasm', 'public/ocr/tesseract-core-simd.wasm'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'public/ocr/tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm', 'public/ocr/tesseract-core-simd-lstm.wasm'],
  ['node_modules/tesseract.js-core/tesseract-core.wasm.js', 'public/ocr/tesseract-core.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core.wasm', 'public/ocr/tesseract-core.wasm'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'public/ocr/eng.traineddata.gz'],
  ['node_modules/@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz', 'public/ocr/ind.traineddata.gz'],
];

const qrAssets = [
  ['node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'public/qr/zxing_reader.wasm'],
];

for (const [src, dest] of [...ocrAssets, ...qrAssets]) {
  copyAsset(src, dest);
}

console.log(`Copied ${ocrAssets.length} OCR assets and ${qrAssets.length} QR assets to public/.`);
